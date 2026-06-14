/**
 * Non-secret provider settings. API keys remain in environment variables only.
 */
export const AI_PROVIDERS = {
  apiGateway: {
    id: "api-gateway",
    name: "API Gateway",
    /** All model egress (chat + workflow generation) goes through the gateway. */
    envKey: "API_GATEWAY_SECRET",
  },
  vercelGateway: {
    id: "vercel-gateway",
    name: "Vercel AI Gateway",
    /** Used by artifacts, titles, and test mocks. */
    envKey: "AI_GATEWAY_API_KEY",
  },
} as const;

export type AiProviderId = keyof typeof AI_PROVIDERS;
