import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { semanticIdentityLayer } from "@/config/prompts/semantic/semantic-identity";
import { searchTermsIdentityLayer } from "@/config/prompts/semantic/search-terms-identity";
import { loadImagePlanIdentityPrompt } from "@/src/private/amazon-engine/image-plans/load-identity";
import { loadPrompt } from "@/lib/prompts/load-prompt";
import {
  DEFAULT_AMAZON_PROMPT_VERSION,
  DEFAULT_IMAGE_PLANS_PROMPT_VERSION,
  DEFAULT_SEARCH_TERMS_PROMPT_VERSION,
  DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION,
  getAmazonPromptPath,
  getImagePlansPromptPath,
  getSearchTermsPromptPath,
  getSearchTermsRelevancePromptPath,
} from "@/lib/prompts/prompt-version";

function expectPromptFileLoads(relativePath: string): void {
  const absolutePath = path.join(process.cwd(), "config/prompts", relativePath);
  expect(existsSync(absolutePath), absolutePath).toBe(true);
  expect(loadPrompt(relativePath).trim().length).toBeGreaterThan(0);
}

describe("amazon prompt paths", () => {
  it("registers default paths under config/prompts/amazon subdirectories", () => {
    expect(getAmazonPromptPath(DEFAULT_AMAZON_PROMPT_VERSION)).toBe(
      "amazon/listing/identity-v2.md"
    );
    expect(getSearchTermsPromptPath(DEFAULT_SEARCH_TERMS_PROMPT_VERSION)).toBe(
      "amazon/search-terms/search-terms-v2.md"
    );
    expect(
      getSearchTermsRelevancePromptPath(
        DEFAULT_SEARCH_TERMS_RELEVANCE_PROMPT_VERSION
      )
    ).toBe("amazon/search-terms/search-terms-relevance-v3.md");
    expect(getImagePlansPromptPath(DEFAULT_IMAGE_PLANS_PROMPT_VERSION)).toBe(
      "amazon/image-plans/identity-v1.md"
    );
  });

  it("loads all listing, search-term, and image-plan markdown versions", () => {
    for (const version of ["v1", "v2", "v3"]) {
      expectPromptFileLoads(getAmazonPromptPath(version));
    }
    for (const version of ["v1", "v2"]) {
      expectPromptFileLoads(getSearchTermsPromptPath(version));
    }
    for (const version of ["v1", "v2", "v3", "v4"]) {
      expectPromptFileLoads(getSearchTermsRelevancePromptPath(version));
    }
    expectPromptFileLoads(getImagePlansPromptPath("v1"));
  });

  it("wires listing and search-term identity loaders from config prompts", () => {
    expect(semanticIdentityLayer.id).toBe("semantic-identity");
    expect(semanticIdentityLayer.content.trim().length).toBeGreaterThan(100);
    expect(searchTermsIdentityLayer.content.trim().length).toBeGreaterThan(50);
    expect(loadImagePlanIdentityPrompt().trim().length).toBeGreaterThan(100);
  });
});
