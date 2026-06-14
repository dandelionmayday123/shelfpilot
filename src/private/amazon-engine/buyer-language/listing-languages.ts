export const LISTING_OUTPUT_LANGUAGE_CODES = [
  "en",
  "zh",
  "de",
  "fr",
  "es",
  "it",
  "ja",
  "ar",
  "nl",
  "sv",
  "pl",
  "pt",
  "tr",
] as const;

export type ListingOutputLanguage =
  (typeof LISTING_OUTPUT_LANGUAGE_CODES)[number];

export const LISTING_OUTPUT_LANGUAGES = LISTING_OUTPUT_LANGUAGE_CODES.map(
  (value) => ({ value })
);

export const DEFAULT_OUTPUT_LANGUAGE: ListingOutputLanguage = "en";

const LANGUAGE_VALUES = new Set<string>(LISTING_OUTPUT_LANGUAGE_CODES);

/** Chinese display labels for server-side / non-i18n contexts. */
const LANGUAGE_LABELS_ZH: Record<ListingOutputLanguage, string> = {
  en: "英语",
  zh: "中文",
  de: "德语",
  fr: "法语",
  es: "西班牙语",
  it: "意大利语",
  ja: "日语",
  ar: "阿拉伯语",
  nl: "荷兰语",
  sv: "瑞典语",
  pl: "波兰语",
  pt: "葡萄牙语",
  tr: "土耳其语",
};

export function isListingOutputLanguage(
  value: string
): value is ListingOutputLanguage {
  return LANGUAGE_VALUES.has(value);
}

export function listingLanguageLabel(value: string): string {
  if (isListingOutputLanguage(value)) {
    return LANGUAGE_LABELS_ZH[value];
  }
  return LANGUAGE_LABELS_ZH.en;
}

/** Full language names for listing generation prompts. */
export const OUTPUT_LANGUAGE_PROMPT_NAMES: Record<
  ListingOutputLanguage,
  string
> = {
  en: "English",
  zh: "Simplified Chinese",
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  ja: "Japanese",
  ar: "Arabic",
  nl: "Dutch",
  sv: "Swedish",
  pl: "Polish",
  pt: "Portuguese",
  tr: "Turkish",
};

export function outputLanguagePromptName(value: string): string {
  if (isListingOutputLanguage(value)) {
    return OUTPUT_LANGUAGE_PROMPT_NAMES[value];
  }
  return OUTPUT_LANGUAGE_PROMPT_NAMES.en;
}

/** User-message block: listing language + fixed Chinese reference fields. */
export function formatOutputLanguageSection(outputLanguage: string): string {
  const name = outputLanguagePromptName(outputLanguage);
  const labelZh = listingLanguageLabel(outputLanguage);
  return [
    "Output language (listing / 上架文案):",
    `- Listing language: ${name}`,
    `- 文案语言：${labelZh}`,
    `- Write titleListing and bulletsListing in ${name} (native, marketplace-ready Amazon listing).`,
    "- Write titleZh and bulletsZh in Simplified Chinese (translation reference for internal review; required even when listing language is Chinese).",
    "- Word counts (T, W) and User Directives apply to titleListing and bulletsListing only.",
  ].join("\n");
}
