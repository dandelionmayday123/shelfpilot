import type { ListingOutputLanguage } from "@/src/services/buyer-language-service";

export const AMAZON_MARKETPLACE_CODES = [
  "US",
  "UK",
  "CA",
  "DE",
  "FR",
  "ES",
  "IT",
  "NL",
  "SE",
  "PL",
  "JP",
  "SG",
  "AU",
  "AE",
  "SA",
  "MX",
  "BR",
  "TR",
] as const;

export type AmazonMarketplace = (typeof AMAZON_MARKETPLACE_CODES)[number];

export const AMAZON_MARKETPLACES = AMAZON_MARKETPLACE_CODES.map((value) => ({
  value,
}));

export const DEFAULT_MARKETPLACE: AmazonMarketplace = "US";

const MARKETPLACE_VALUES = new Set<string>(AMAZON_MARKETPLACE_CODES);

/** Chinese display labels for server-side / non-i18n contexts. */
const MARKETPLACE_LABELS_ZH: Record<AmazonMarketplace, string> = {
  US: "美国（US）",
  UK: "英国（UK）",
  CA: "加拿大（CA）",
  DE: "德国（DE）",
  FR: "法国（FR）",
  ES: "西班牙（ES）",
  IT: "意大利（IT）",
  NL: "荷兰（NL）",
  SE: "瑞典（SE）",
  PL: "波兰（PL）",
  JP: "日本（JP）",
  SG: "新加坡（SG）",
  AU: "澳大利亚（AU）",
  AE: "阿联酋（AE）",
  SA: "沙特（SA）",
  MX: "墨西哥（MX）",
  BR: "巴西（BR）",
  TR: "土耳其（TR）",
};

/**
 * Default listing output language per marketplace.
 * Not auto-applied in UI yet — reserved for marketplace-driven defaults.
 */
export const MARKETPLACE_DEFAULT_LANGUAGE: Record<
  AmazonMarketplace,
  ListingOutputLanguage
> = {
  US: "en",
  UK: "en",
  CA: "en",
  DE: "de",
  FR: "fr",
  ES: "es",
  IT: "it",
  NL: "nl",
  SE: "sv",
  PL: "pl",
  JP: "ja",
  SG: "en",
  AU: "en",
  AE: "ar",
  SA: "ar",
  MX: "es",
  BR: "pt",
  TR: "tr",
};

export function isAmazonMarketplace(value: string): value is AmazonMarketplace {
  return MARKETPLACE_VALUES.has(value.toUpperCase());
}

export function parseMarketplace(raw: unknown): AmazonMarketplace {
  if (typeof raw === "string" && isAmazonMarketplace(raw.trim())) {
    return raw.trim().toUpperCase() as AmazonMarketplace;
  }
  return DEFAULT_MARKETPLACE;
}

export function marketplaceLabel(value: string): string {
  const code = parseMarketplace(value);
  return MARKETPLACE_LABELS_ZH[code];
}

export function suggestedLanguageForMarketplace(
  marketplace: AmazonMarketplace
): ListingOutputLanguage {
  return MARKETPLACE_DEFAULT_LANGUAGE[marketplace];
}
