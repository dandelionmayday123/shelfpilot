import type { AmazonMarketplace } from "@/lib/queue/marketplaces";

/**
 * Supported Amazon domains for Rainforest product lookups, mapped to the
 * internal marketplace codes used elsewhere (see lib/queue/marketplaces.ts).
 */
export const AMAZON_DOMAINS = [
  { domain: "amazon.com", marketplace: "US", labelZh: "美国（amazon.com）" },
  { domain: "amazon.co.uk", marketplace: "UK", labelZh: "英国（amazon.co.uk）" },
  { domain: "amazon.ca", marketplace: "CA", labelZh: "加拿大（amazon.ca）" },
  { domain: "amazon.de", marketplace: "DE", labelZh: "德国（amazon.de）" },
  { domain: "amazon.fr", marketplace: "FR", labelZh: "法国（amazon.fr）" },
  { domain: "amazon.es", marketplace: "ES", labelZh: "西班牙（amazon.es）" },
  { domain: "amazon.it", marketplace: "IT", labelZh: "意大利（amazon.it）" },
  { domain: "amazon.nl", marketplace: "NL", labelZh: "荷兰（amazon.nl）" },
  { domain: "amazon.se", marketplace: "SE", labelZh: "瑞典（amazon.se）" },
  { domain: "amazon.pl", marketplace: "PL", labelZh: "波兰（amazon.pl）" },
  { domain: "amazon.co.jp", marketplace: "JP", labelZh: "日本（amazon.co.jp）" },
  { domain: "amazon.sg", marketplace: "SG", labelZh: "新加坡（amazon.sg）" },
  { domain: "amazon.com.au", marketplace: "AU", labelZh: "澳大利亚（amazon.com.au）" },
  { domain: "amazon.ae", marketplace: "AE", labelZh: "阿联酋（amazon.ae）" },
  { domain: "amazon.sa", marketplace: "SA", labelZh: "沙特（amazon.sa）" },
  { domain: "amazon.com.mx", marketplace: "MX", labelZh: "墨西哥（amazon.com.mx）" },
  { domain: "amazon.com.br", marketplace: "BR", labelZh: "巴西（amazon.com.br）" },
  { domain: "amazon.com.tr", marketplace: "TR", labelZh: "土耳其（amazon.com.tr）" },
] as const satisfies ReadonlyArray<{
  domain: string;
  marketplace: AmazonMarketplace;
  labelZh: string;
}>;

export const DEFAULT_AMAZON_DOMAIN = "amazon.com";

const DOMAIN_SET = new Set<string>(AMAZON_DOMAINS.map((d) => d.domain));

export function isSupportedAmazonDomain(value: string): boolean {
  return DOMAIN_SET.has(value.trim().toLowerCase());
}

/** Normalizes a raw domain input; falls back to the default when unsupported. */
export function parseAmazonDomain(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase();
    if (isSupportedAmazonDomain(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_AMAZON_DOMAIN;
}

/** Maps an Amazon domain to the internal marketplace code, if known. */
export function marketplaceForDomain(domain: string): AmazonMarketplace | null {
  const match = AMAZON_DOMAINS.find((d) => d.domain === domain.toLowerCase());
  return match ? match.marketplace : null;
}
