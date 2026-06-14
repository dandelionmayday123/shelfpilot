import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { ProviderError } from "@/lib/ai/provider-errors";
import {
  chatCompletionsUrl,
  gatewayApiKey,
  gatewayBaseUrl,
} from "@/lib/ai/gateway-config";

let gatewaySdk: ReturnType<typeof createOpenRouter> | null = null;
let gatewaySdkKey: string | null = null;
let gatewaySdkBaseUrl: string | null = null;

/**
 * Language model for AI SDK `generateText` / `streamText` (workflow surface).
 * Points the OpenAI-compatible client at the API Gateway (baseURL + internal
 * secret); the gateway performs the actual provider egress.
 */
export function gatewayLanguageModel(modelId: string) {
  const apiKey = gatewayApiKey();
  if (!apiKey) {
    throw new ProviderError({
      code: "invalid_api_key",
      provider: "gateway",
      rawBody: "API_GATEWAY_SECRET not set",
    });
  }
  const baseURL = gatewayBaseUrl();
  if (
    !gatewaySdk ||
    gatewaySdkKey !== apiKey ||
    gatewaySdkBaseUrl !== baseURL
  ) {
    gatewaySdk = createOpenRouter({ apiKey, baseURL });
    gatewaySdkKey = apiKey;
    gatewaySdkBaseUrl = baseURL;
  }
  return gatewaySdk(modelId);
}

export interface GatewayMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

function inferErrorCode(
  httpStatus: number,
  body: Record<string, unknown>,
): ProviderError["code"] {
  const err = body?.error as { code?: string; message?: string } | undefined;
  const code = err?.code;
  const message = err?.message ?? "";

  if (httpStatus === 401) return "invalid_api_key";
  if (httpStatus === 429) return "rate_limited";
  if (httpStatus === 408 || httpStatus === 504) return "timeout";
  if (httpStatus >= 500) return "unavailable";

  if (
    code === "model_not_found" ||
    message.toLowerCase().includes("model") ||
    message.toLowerCase().includes("not available")
  ) {
    return "model_unavailable";
  }
  if (
    code === "rate_limit" ||
    message.toLowerCase().includes("rate limit")
  ) {
    return "rate_limited";
  }

  return "unknown";
}

export async function streamChatCompletion(
  modelId: string,
  messages: GatewayMessage[],
  opts?: { maxTokens?: number },
): Promise<ReadableStream<Uint8Array>> {
  const apiKey = gatewayApiKey();
  if (!apiKey) {
    throw new ProviderError({
      code: "invalid_api_key",
      provider: "gateway",
      rawBody: "API_GATEWAY_SECRET not set",
    });
  }

  const res = await fetch(chatCompletionsUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelId,
      messages,
      stream: true,
      max_tokens: opts?.maxTokens,
    }),
  });

  if (!res.ok) {
    const rawBody = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      // keep parsed empty
    }
    throw new ProviderError({
      code: inferErrorCode(res.status, parsed),
      provider: "gateway",
      httpStatus: res.status,
      rawBody,
    });
  }

  const stream = res.body;
  if (!stream) {
    throw new ProviderError({
      code: "unavailable",
      provider: "gateway",
      httpStatus: res.status,
      rawBody: "Response body is null",
    });
  }

  return stream;
}
