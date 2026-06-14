import "server-only";

import { generateText } from "ai";
import { gatewayLanguageModel } from "@/lib/ai/gateway-client";
import { getModelForSurface } from "@/lib/models/getModel";
import type { ProductExtractionDraft } from "./catalog-types";

export type ExtractProductInput = {
  /** Free-form description provided by the user (白话描述). */
  rawDescription?: string;
  /** Already-uploaded image URLs (blob) for vision-based attribute extraction. */
  imageUrls?: string[];
  /** Parsed tabular rows (e.g. spec sheet / keyword CSV), header-keyed. */
  tableRows?: Record<string, string>[];
  /** Optional marketplace hint to seed the draft. */
  marketplace?: string;
};

const SYSTEM_PROMPT = `You are a product cataloguing assistant for an Amazon listing workflow.
Given a free-form description, product images, and/or a spec table, extract a STRUCTURED product draft.

Return ONLY a JSON object (no markdown fences, no commentary) with this exact shape:
{
  "name": string,                       // concise product name; infer if not explicit
  "brand": string | null,
  "marketplace": string | null,         // e.g. "US", "UK", "DE"; null if unknown
  "sellingPoints": string[],            // 3-6 short benefit-oriented bullets
  "attributes": { [key: string]: string }, // material, color, size, capacity, etc.
  "targetAudience": string | null,
  "useCases": string[],
  "confidence": number,                 // 0..1 overall extraction confidence
  "fieldSources": { [field: string]: string } // "description" | "image" | "table"
}

Rules:
- Never invent a brand; use null if not stated.
- Keep strings concise and in the same language as the dominant input.
- If almost nothing is provided, still return a best-effort "name" (or "未命名商品").`;

function buildUserText(input: ExtractProductInput): string {
  const parts: string[] = [];
  if (input.marketplace) {
    parts.push(`Marketplace hint: ${input.marketplace}`);
  }
  if (input.rawDescription?.trim()) {
    parts.push(`Description:\n${input.rawDescription.trim()}`);
  }
  if (input.tableRows?.length) {
    const sample = input.tableRows.slice(0, 50);
    parts.push(`Table rows (JSON):\n${JSON.stringify(sample)}`);
  }
  if (!parts.length) {
    parts.push("(No text input provided — rely on images.)");
  }
  return parts.join("\n\n");
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function coerceStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function coerceRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v == null) {
      continue;
    }
    out[k] = typeof v === "string" ? v : String(v);
  }
  return out;
}

function parseDraft(raw: string): ProductExtractionDraft | null {
  let obj: unknown;
  try {
    obj = JSON.parse(stripFences(raw));
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object") {
    return null;
  }
  const r = obj as Record<string, unknown>;
  const name =
    typeof r.name === "string" && r.name.trim() ? r.name.trim() : "未命名商品";
  const confidence =
    typeof r.confidence === "number"
      ? Math.max(0, Math.min(1, r.confidence))
      : 0.5;
  return {
    name,
    brand: typeof r.brand === "string" && r.brand.trim() ? r.brand.trim() : null,
    marketplace:
      typeof r.marketplace === "string" && r.marketplace.trim()
        ? r.marketplace.trim()
        : null,
    sellingPoints: coerceStringArray(r.sellingPoints),
    attributes: coerceRecord(r.attributes),
    targetAudience:
      typeof r.targetAudience === "string" && r.targetAudience.trim()
        ? r.targetAudience.trim()
        : null,
    useCases: coerceStringArray(r.useCases),
    confidence,
    fieldSources: coerceRecord(r.fieldSources),
  };
}

export type ExtractProductResult = {
  draft: ProductExtractionDraft;
  model: string;
};

/**
 * Runs the multimodal extraction. Falls back to a minimal draft if the model
 * output cannot be parsed, so the録入 UX never hard-fails.
 */
export async function extractProductDraft(
  input: ExtractProductInput
): Promise<ExtractProductResult> {
  const modelId = getModelForSurface({ surface: "image-plans" });
  const imageContent = (input.imageUrls ?? [])
    .slice(0, 6)
    .map((url) => ({ type: "image" as const, image: new URL(url) }));

  const { text } = await generateText({
    model: gatewayLanguageModel(modelId),
    temperature: 0.3,
    maxOutputTokens: 2048,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          { type: "text" as const, text: buildUserText(input) },
          ...imageContent,
        ],
      },
    ],
  });

  const draft = parseDraft(text);
  if (draft) {
    return { draft, model: modelId };
  }

  return {
    model: modelId,
    draft: {
      name: input.rawDescription?.trim().slice(0, 80) || "未命名商品",
      brand: null,
      marketplace: input.marketplace ?? null,
      sellingPoints: [],
      attributes: {},
      targetAudience: null,
      useCases: [],
      confidence: 0,
      fieldSources: {},
    },
  };
}
