import type { TranslationKey } from "@/lib/i18n";

export type ProviderErrorCode =
  | "model_unavailable"
  | "rate_limited"
  | "invalid_api_key"
  | "timeout"
  | "unavailable"
  | "unknown";

export const ERROR_MESSAGE_KEYS: Record<ProviderErrorCode, TranslationKey> = {
  model_unavailable: "errors.modelUnavailable",
  rate_limited: "errors.rateLimited",
  invalid_api_key: "errors.invalidApiKey",
  timeout: "errors.upstreamTimeout",
  unavailable: "errors.upstreamUnavailable",
  unknown: "errors.unknownUpstream",
};

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly provider: string;
  readonly httpStatus?: number;
  readonly rawBody: string;

  constructor(opts: {
    code: ProviderErrorCode;
    provider: string;
    httpStatus?: number;
    rawBody: string;
    message?: string;
  }) {
    super(opts.message ?? `Provider error: ${opts.code}`);
    this.name = "ProviderError";
    this.code = opts.code;
    this.provider = opts.provider;
    this.httpStatus = opts.httpStatus;
    this.rawBody = opts.rawBody;
  }
}
