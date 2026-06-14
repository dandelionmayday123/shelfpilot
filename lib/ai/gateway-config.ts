import "server-only";

/**
 * API Gateway configuration.
 *
 * All model egress (chat, workflow, pricing) goes through the standalone
 * API Gateway. The app holds no provider keys and never calls providers
 * directly — it presents API_GATEWAY_SECRET to the gateway, which swaps in
 * the real provider key and performs the egress from Singapore.
 */

function normalizeBase(url: string): string {
  let trimmed = url.trim().replace(/\/+$/, "");
  // Accept host-only values (e.g. api.example.com) — fetch requires a scheme.
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  // Accept either ".../v1" or a bare origin; always return a ".../v1" base.
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

/** Base URL (".../v1") of the API Gateway. Throws if not configured. */
export function gatewayBaseUrl(): string {
  const url = process.env.API_GATEWAY_URL;
  if (!url || !url.trim()) {
    throw new Error("API_GATEWAY_URL is not set");
  }
  return normalizeBase(url);
}

/** Internal shared secret presented to the gateway as a bearer token. */
export function gatewayApiKey(): string | undefined {
  return process.env.API_GATEWAY_SECRET;
}

export function chatCompletionsUrl(): string {
  return `${gatewayBaseUrl()}/chat/completions`;
}

export function modelsUrl(): string {
  return `${gatewayBaseUrl()}/models`;
}
