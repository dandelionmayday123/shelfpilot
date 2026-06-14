import { searchTermsRelevanceIdentityLayer } from "@/config/prompts/semantic/search-terms-relevance-identity";

export type RelevancePromptInput = {
  productInfo: string;
  marketplace: string;
  browseNode?: string;
  candidates: string[];
};

export type AssembledRelevancePrompt = {
  system: string;
  user: string;
};

export function formatCandidateKeywordsForLlm(candidates: string[]): string {
  return JSON.stringify(candidates, null, 2);
}

export function assembleRelevancePrompt(
  input: RelevancePromptInput
): AssembledRelevancePrompt {
  const sections: string[] = [];

  sections.push(`Marketplace: ${input.marketplace.trim()}`);

  const browseNode = input.browseNode?.trim();
  if (browseNode) {
    sections.push(`Browse Node:\n${browseNode}`);
  }

  sections.push(`Product information:\n${input.productInfo.trim()}`);

  sections.push(
    `Candidate keywords:\n${formatCandidateKeywordsForLlm(input.candidates)}`
  );

  return {
    system: searchTermsRelevanceIdentityLayer.content.trim(),
    user: sections.join("\n\n"),
  };
}
