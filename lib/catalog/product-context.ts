import type { ProductDTO } from "./catalog-types";

/**
 * Assembles a Product into the free-form `productInfo` string consumed by the
 * listing/image-plan workflows during the transition period (before structured
 * Product context lands in the assemblers). Stable, human-readable layout so
 * the LLM and users both parse it the same way.
 */
export function buildProductInfo(product: {
  name: string;
  brand?: string | null;
  rawDescription?: string | null;
  sellingPoints?: string[];
  attributes?: Record<string, string>;
  targetAudience?: string | null;
  useCases?: string[];
}): string {
  const lines: string[] = [];

  lines.push(`Product: ${product.name}`);
  if (product.brand) {
    lines.push(`Brand: ${product.brand}`);
  }
  if (product.rawDescription?.trim()) {
    lines.push("", product.rawDescription.trim());
  }

  if (product.sellingPoints?.length) {
    lines.push("", "Selling points:");
    for (const point of product.sellingPoints) {
      lines.push(`- ${point}`);
    }
  }

  const attrEntries = Object.entries(product.attributes ?? {});
  if (attrEntries.length) {
    lines.push("", "Attributes:");
    for (const [key, value] of attrEntries) {
      lines.push(`- ${key}: ${value}`);
    }
  }

  if (product.targetAudience?.trim()) {
    lines.push("", `Target audience: ${product.targetAudience.trim()}`);
  }

  if (product.useCases?.length) {
    lines.push("", `Use cases: ${product.useCases.join(", ")}`);
  }

  return lines.join("\n").trim();
}

/** Convenience overload for a full ProductDTO. */
export function productDtoToProductInfo(product: ProductDTO): string {
  return buildProductInfo(product);
}
