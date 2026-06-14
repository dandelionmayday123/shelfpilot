/**
 * Pure prompt assembler for the unified semantic listing call.
 *
 * Composes a system prompt from modular `PromptLayer` blocks. Sorts by
 * priority, emits warnings on declared layer conflicts (advisory; never
 * throws), and concatenates content in priority order.
 */

import type {
  BrandConfig,
  CompetitorReference,
  GenerationConstraints,
  PromptLayer,
  RawKeywordPromptRow,
} from "@/lib/queue/job-types";
import { formatBrandSection } from "@/src/private/amazon-engine/brand-detection/brand-title";
import { formatOutputLanguageSection } from "@/src/private/amazon-engine/buyer-language/listing-languages";
import { formatKeywordPromptRowsForLlm } from "@/src/private/amazon-engine/search-terms/column-selector";
import { semanticIdentityLayer } from "@/config/prompts/semantic/semantic-identity";
import { formatOperationalTargetsSection } from "./generation-constraints";
import { logKeywordRowCounts, type SemanticWarning } from "./semantic-debug";

export type SemanticPromptInput = {
  productInfo: string;
  marketplace: string;
  outputLanguage: string;
  constraints: GenerationConstraints;
  /** Original-header CSV rows for the LLM user prompt. */
  promptRows?: RawKeywordPromptRow[];
  selectedHeaders?: string[];
  competitorRefs?: CompetitorReference[];
  brand?: BrandConfig;
  operational: {
    titleTargetCharacters: number;
    bulletTargetCharacters: number;
    bulletCount: number;
  };
  revisionAdvice?: string;
};

export type AssembledLayerInfo = {
  id: string;
  chars: number;
  priority: number;
};

export interface AssembledSemanticPrompt {
  system: string;
  user: string;
  warnings: SemanticWarning[];
  layers: AssembledLayerInfo[];
  /** System layer ids actually sent to the model (post sort). */
  systemLayerIds: string[];
  /** User section ids actually sent to the model (in order). */
  userSectionIds: string[];
}

const DEFAULT_PRIORITY = 100;

type UserMessageSection = {
  id: string;
  content: string;
};

export function assembleSemanticPrompt(
  input: SemanticPromptInput
): AssembledSemanticPrompt {
  const warnings: SemanticWarning[] = [];
  const layers: PromptLayer[] = [];

  layers.push(semanticIdentityLayer);
  // discoverabilityLayer disabled — source retained, not injected.

  detectLayerConflicts(layers, warnings);

  const ordered = [...layers].sort(
    (a, b) =>
      (a.priority ?? DEFAULT_PRIORITY) - (b.priority ?? DEFAULT_PRIORITY)
  );

  const system = ordered.map((layer) => layer.content.trim()).join("\n\n");

  const { message: user, sectionIds: userSectionIds } = buildUserMessage(input);

  logKeywordRowCounts({
    sentToModel: input.promptRows?.length ?? 0,
  });

  const layerInfos: AssembledLayerInfo[] = ordered.map((layer) => ({
    id: layer.id,
    chars: layer.content.trim().length,
    priority: layer.priority ?? DEFAULT_PRIORITY,
  }));

  return {
    system,
    user,
    warnings,
    layers: layerInfos,
    systemLayerIds: layerInfos.map((layer) => layer.id),
    userSectionIds,
  };
}

function detectLayerConflicts(
  layers: PromptLayer[],
  warnings: SemanticWarning[]
): void {
  const present = new Set(layers.map((l) => l.id));
  for (const layer of layers) {
    if (!layer.conflictsWith?.length) {
      continue;
    }
    for (const other of layer.conflictsWith) {
      if (present.has(other)) {
        warnings.push({
          source: "prompt_assembler",
          code: "layer_conflict",
          detail: { layer: layer.id, conflictsWith: other },
        });
      }
    }
  }
}

function buildUserMessage(input: SemanticPromptInput): {
  message: string;
  sectionIds: string[];
} {
  const sections: UserMessageSection[] = [];

  sections.push({
    id: "product-info",
    content: `Product information:\n${input.productInfo.trim()}`,
  });

  sections.push({
    id: "operational-targets",
    content: formatOperationalTargetsSection(input.operational),
  });

  sections.push({
    id: "output-language",
    content: formatOutputLanguageSection(input.outputLanguage),
  });

  if (input.brand) {
    sections.push({
      id: "brand-in-title",
      content: formatBrandSection(input.brand),
    });
  }

  if (input.constraints.mustInclude.length > 0) {
    sections.push({
      id: "must-include",
      content: `Must include (HARD — each term must appear in the listing):\n${input.constraints.mustInclude.map((c) => `- ${c}`).join("\n")}`,
    });
  }

  if (input.constraints.mustNotInclude.length > 0) {
    sections.push({
      id: "must-not-include",
      content: `Must not include (HARD — must not appear anywhere):\n${input.constraints.mustNotInclude.map((c) => `- ${c}`).join("\n")}`,
    });
  }

  if (input.constraints.titleRequired.length > 0) {
    sections.push({
      id: "title-required",
      content: `Title required (HARD — each term must appear in the title):\n${input.constraints.titleRequired.map((c) => `- ${c}`).join("\n")}`,
    });
  }

  const promptRows = input.promptRows ?? [];
  if (promptRows.length > 0) {
    sections.push({
      id: "raw-keyword-csv",
      content: `Keyword CSV evidence (original column headers and cell values):
${formatKeywordPromptRowsForLlm(promptRows, input.selectedHeaders ?? [])}`,
    });
  }

  const fewShotBlock = buildFewShotExamplesSection();
  if (fewShotBlock) {
    sections.push(fewShotBlock);
  }

  if (input.competitorRefs?.length) {
    sections.push({
      id: "competitor-references",
      content: `Competitor reference listings (style and discoverability inspiration only — do NOT copy verbatim):
${input.competitorRefs
  .slice(0, 5)
  .map((ref, i) => {
    const title = ref.title.trim();
    const content = ref.content.trim();
    return [
      `Reference ${i + 1}${title ? `: ${title}` : ""}`,
      content ? content.slice(0, 1200) : "",
    ]
      .filter(Boolean)
      .join("\n");
  })
  .join("\n\n")}`,
    });
  }

  if (input.revisionAdvice?.trim()) {
    sections.push({
      id: "revision-advice",
      content: `Revision note from prior pass — address before producing the final output:
${input.revisionAdvice.trim()}`,
    });
  }

  return {
    message: sections.map((section) => section.content).join("\n\n"),
    sectionIds: sections.map((section) => section.id),
  };
}

/** Returns a few-shot section when configured; otherwise null (not sent to LLM). */
function buildFewShotExamplesSection(): UserMessageSection | null {
  return null;
}
