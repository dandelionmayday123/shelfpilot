import { z } from "zod";
import type { CreateProductInput, UpdateProductInput } from "./catalog-types";

const NAME_MAX = 200;
const RAW_DESC_MAX = 8000;
const FIELD_MAX = 500;
const LIST_MAX = 30;

const stringList = z
  .array(z.string().trim().min(1).max(FIELD_MAX))
  .max(LIST_MAX);

const attributes = z.record(
  z.string().trim().min(1).max(120),
  z.string().trim().max(FIELD_MAX)
);

const extractionMeta = z
  .object({
    model: z.string().optional(),
    extractedAt: z.string().optional(),
    confidence: z.number().optional(),
    fieldSources: z.record(z.string(), z.string()).optional(),
  })
  .nullable();

const createSchema = z.object({
  name: z.string().trim().min(1).max(NAME_MAX),
  brand: z.string().trim().max(FIELD_MAX).nullish(),
  marketplace: z.string().trim().max(16).optional(),
  rawDescription: z.string().trim().max(RAW_DESC_MAX).nullish(),
  sellingPoints: stringList.optional(),
  attributes: attributes.optional(),
  targetAudience: z.string().trim().max(FIELD_MAX).nullish(),
  useCases: stringList.optional(),
  extractionMeta: extractionMeta.optional(),
  assetUrls: z.array(z.string().url()).max(20).optional(),
});

const updateSchema = createSchema.partial().omit({ assetUrls: true });

export function parseCreateProductInput(
  body: unknown
): { ok: true; data: CreateProductInput } | { ok: false; error: string } {
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  return { ok: true, data: parsed.data as CreateProductInput };
}

export function parseUpdateProductInput(
  body: unknown
): { ok: true; data: UpdateProductInput } | { ok: false; error: string } {
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  return { ok: true, data: parsed.data as UpdateProductInput };
}
