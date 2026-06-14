import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { searchTermsRelevanceIdentityLayer } from "@/config/prompts/semantic/search-terms-relevance-identity";
import { assembleRelevancePrompt } from "@/lib/listing-queue/search-term-relevance-assembler";

describe("assembleRelevancePrompt", () => {
  it("renders sections in order with browse node when provided", () => {
    const result = assembleRelevancePrompt({
      productInfo: "Boys canvas western belt with metal buckle.",
      marketplace: "US",
      browseNode: "Women's Belts",
      candidates: ["seatbelt extender", "boys belt", "canvas belt"],
    });

    expect(result.system).toBe(searchTermsRelevanceIdentityLayer.content.trim());
    expect(result.user).toBe(
      [
        "Marketplace: US",
        "Browse Node:\nWomen's Belts",
        "Product information:\nBoys canvas western belt with metal buckle.",
        `Candidate keywords:\n${JSON.stringify(
          ["seatbelt extender", "boys belt", "canvas belt"],
          null,
          2
        )}`,
      ].join("\n\n")
    );
  });

  it("omits browse node section when not provided", () => {
    const result = assembleRelevancePrompt({
      productInfo: "Boys canvas belt",
      marketplace: "US",
      candidates: ["boys belt"],
    });

    expect(result.user).not.toContain("Browse Node:");
    expect(result.user).toContain("Marketplace: US");
    expect(result.user).toContain("Product information:\nBoys canvas belt");
    expect(result.user).toContain(
      `Candidate keywords:\n${JSON.stringify(["boys belt"], null, 2)}`
    );
  });

  it("renders empty candidate array as JSON", () => {
    const result = assembleRelevancePrompt({
      productInfo: "Test product",
      marketplace: "UK",
      candidates: [],
    });

    expect(result.user).toContain("Candidate keywords:\n[]");
  });
});
