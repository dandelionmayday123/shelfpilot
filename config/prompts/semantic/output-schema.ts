import type { PromptLayer } from "@/lib/queue/job-types";

/**
 * Listing-only output schema. The model reasons internally but outputs
 * nothing except the final listing.
 */
export function buildOutputSchemaLayer(input: {
  bulletCount: number;
  outputLanguageName: string;
}): PromptLayer {
  const content = `Return JSON structured output following the schema below.

Use all available information internally. Respect all User Directives. Generate the strongest possible Amazon listing.

Do NOT explain your reasoning. Do NOT output planning information. Output only the final listing.

Schema:
{
  "title": "<single Amazon title string>",
  "bullets": ["<bullet 1>", "<bullet 2>", "..."],
  "description": "<optional short description, may be empty string>"
}

Constraints:
- Produce exactly ${input.bulletCount} bullet strings inside bullets.
- Title and every bullet must be written in ${input.outputLanguageName}.
- Plain JSON — no markdown fences, no preamble, no trailing prose.`;
  return {
    id: "output-schema",
    priority: 70,
    content,
  };
}
