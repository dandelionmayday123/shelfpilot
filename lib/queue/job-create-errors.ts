import type { TranslationKey } from "@/lib/i18n/zh";

const API_ERROR_KEYS: Record<string, TranslationKey> = {
  database_not_ready: "queue.draft.dbNotReady",
  internal_error: "queue.draft.internalError",
  "title is required": "queue.draft.titleRequired",
  "productInfo is required": "queue.draft.validationProduct",
  "productInfo too long": "queue.draft.productInfoTooLong",
  "keywords too long": "queue.draft.keywordsTooLong",
  "keywords must contain at least one keyword": "queue.draft.validationKeywords",
  Unauthorized: "errors.loginRequired",
};

export function queueCreateErrorMessage(
  t: (key: TranslationKey) => string,
  apiError?: string
): string {
  if (!apiError) {
    return t("queue.draft.createFailed");
  }
  const key = API_ERROR_KEYS[apiError];
  if (key) {
    return t(key);
  }
  return apiError;
}
