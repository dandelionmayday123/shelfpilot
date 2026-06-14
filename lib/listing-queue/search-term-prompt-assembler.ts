import { searchTermsIdentityLayer } from "@/config/prompts/semantic/search-terms-identity";
import type {
  BrandConfig,
  GenerationConstraints,
  RawKeywordPromptRow,
} from "@/lib/queue/job-types";
import {
  buildKeywordUniverse,
  type KeywordUniverseItem,
} from "./keyword-universe";
import { buildSearchTermCandidatePool } from "./search-term-candidate-pool";
import type { SemanticWarning } from "./semantic-debug";

export type SearchTermPromptInput = {
  productInfo: string;
  marketplace: string;
  promptRows?: RawKeywordPromptRow[];
  selectedHeaders?: string[];
  brand?: BrandConfig;
  constraints?: GenerationConstraints;
  buyerLanguageHints?: string[];
  maxCandidates?: number;
};

export type AssembledSearchTermPrompt = {
  system: string;
  user: string;
  warnings: SemanticWarning[];
  candidates: KeywordUniverseItem[];
  userSectionIds: string[];
};

function formatBrandExclusionSection(brand: BrandConfig): string {
  return [
    "Brand context (EXCLUDE from selectedKeywords):",
    `- Current brand: "${brand.name}"`,
    "- Do not include this brand, competitor brands, or registered trademark names in selectedKeywords.",
    "- Detected brand names should appear in detectedBrands or excludedTerms with reason brand.",
  ].join("\n");
}

export function formatKeywordUniverseForLlm(
  candidates: KeywordUniverseItem[]
): string {
  if (candidates.length === 0) {
    return "[]";
  }
  return JSON.stringify(candidates, null, 2);
}

export function assembleSearchTermPrompt(
  input: SearchTermPromptInput
): AssembledSearchTermPrompt {
  const warnings: SemanticWarning[] = [];
  const sections: Array<{ id: string; content: string }> = [];

  const promptRows = input.promptRows ?? [];
  const selectedHeaders = input.selectedHeaders ?? [];

  const universe = buildKeywordUniverse(promptRows, selectedHeaders);
  const pool = buildSearchTermCandidatePool({
    universe,
    maxCandidates: input.maxCandidates,
  });

  if (pool.stats.droppedCount > 0) {
    warnings.push({
      source: "prompt_assembler",
      code: "candidate_pool_trimmed",
      detail: pool.stats,
    });
  }

  sections.push({
    id: "product-info",
    content: `Product information:\n${input.productInfo.trim()}`,
  });

  sections.push({
    id: "marketplace",
    content: `Marketplace: ${input.marketplace.trim()}`,
  });

  if (input.brand) {
    sections.push({
      id: "brand-exclusion",
      content: formatBrandExclusionSection(input.brand),
    });
  }

  const constraints = input.constraints;
  if (constraints?.mustNotInclude.length) {
    sections.push({
      id: "must-not-include",
      content: `Must not include in selectedKeywords:\n${constraints.mustNotInclude.map((c) => `- ${c}`).join("\n")}`,
    });
  }

  const hints =
    input.buyerLanguageHints ??
    constraints?.mustInclude ??
    [];
  if (hints.length > 0) {
    sections.push({
      id: "buyer-language-hints",
      content: `Buyer language hints (prioritize distinct search intents):\n${hints.map((h) => `- ${h}`).join("\n")}`,
    });
  }

  sections.push({
    id: "keyword-universe",
    content: `Keyword Universe (sorted by search volume; ${pool.stats.candidateCount} candidates):
${formatKeywordUniverseForLlm(pool.candidates)}`,
  });

  return {
    system: searchTermsIdentityLayer.content.trim(),
    user: sections.map((section) => section.content).join("\n\n"),
    warnings,
    candidates: pool.candidates,
    userSectionIds: sections.map((section) => section.id),
  };
}
