import type { BrandConfig } from "@/lib/queue/job-types";

/** User-message block injected when a brand name is configured. */
export function formatBrandSection(brand: BrandConfig): string {
  const placementLine =
    brand.placement === "start"
      ? '- Placement: at the BEGINNING of titleListing — titleListing must START with the brand name verbatim (exact spelling and casing). Do NOT insert separators such as " - ", " | ", ":", or "—" immediately after the brand name; continue with the product title directly or after a single space.'
      : "- Placement: at the END of titleListing — titleListing must END with the brand name verbatim (exact spelling and casing).";

  return [
    "Brand name (HARD — titleListing only):",
    `- Brand: "${brand.name}"`,
    placementLine,
    "- Do not place the brand name in bullets.",
    "- The brand name counts toward the title character target T.",
  ].join("\n");
}

const START_SEPARATOR_AFTER_BRAND = /^[\s]*[-|–—:|]/;

/** Verbatim brand placement check for self-eval (case-sensitive). */
export function checkBrandTitlePlacement(
  title: string,
  brand: BrandConfig
): boolean {
  const trimmedTitle = title.trim();
  const { name, placement } = brand;

  if (placement === "start") {
    if (!trimmedTitle.startsWith(name)) {
      return false;
    }
    const after = trimmedTitle.slice(name.length);
    if (after.length === 0) {
      return true;
    }
    return !START_SEPARATOR_AFTER_BRAND.test(after);
  }

  return trimmedTitle.endsWith(name);
}
