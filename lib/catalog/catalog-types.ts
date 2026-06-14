/**
 * Shared catalog (「我的商品」) types used across server repository, API routes,
 * and client UI. Kept framework-agnostic so both server and client can import.
 */

export type ProductAssetKind = "uploaded" | "generated" | "imported";

export type ProductAssetDTO = {
  id: string;
  productId: string;
  url: string;
  kind: ProductAssetKind;
  name: string | null;
  source: string | null;
  createdAt: string;
};

export type ProductCompetitorDTO = {
  id: string;
  asinProductId: string;
  asin: string;
  amazonDomain: string;
  title: string;
  brand: string | null;
  mainImage: string | null;
  createdAt: string;
};

/** Per-stage pipeline status derived from the latest related job/chat. */
export type PipelineStepStatus = "not_started" | "in_progress" | "completed";

export type ProductPipelineSummary = {
  copy: { status: PipelineStepStatus; jobId: string | null };
  imagePlan: { status: PipelineStepStatus; jobId: string | null };
  image: { status: PipelineStepStatus; chatId: string | null };
};

export type ProductDTO = {
  id: string;
  name: string;
  brand: string | null;
  marketplace: string;
  rawDescription: string | null;
  sellingPoints: string[];
  attributes: Record<string, string>;
  targetAudience: string | null;
  useCases: string[];
  extractionMeta: ProductExtractionMeta | null;
  coverImage: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Full detail payload — list DTO plus relations and pipeline status. */
export type ProductDetailDTO = ProductDTO & {
  assets: ProductAssetDTO[];
  competitors: ProductCompetitorDTO[];
  pipeline: ProductPipelineSummary;
};

export type ProductExtractionMeta = {
  model?: string;
  extractedAt?: string;
  confidence?: number;
  /** Maps each structured field to which input contributed it. */
  fieldSources?: Record<string, string>;
};

/** Structured draft produced by the AI extractor (pre-persist, editable). */
export type ProductExtractionDraft = {
  name: string;
  brand: string | null;
  marketplace: string | null;
  sellingPoints: string[];
  attributes: Record<string, string>;
  targetAudience: string | null;
  useCases: string[];
  confidence: number;
  fieldSources: Record<string, string>;
};

/** Payload accepted by POST /api/catalog to create a product. */
export type CreateProductInput = {
  name: string;
  brand?: string | null;
  marketplace?: string;
  rawDescription?: string | null;
  sellingPoints?: string[];
  attributes?: Record<string, string>;
  targetAudience?: string | null;
  useCases?: string[];
  extractionMeta?: ProductExtractionMeta | null;
  /** Image URLs (already uploaded to blob) to attach as `uploaded` assets. */
  assetUrls?: string[];
};

export type UpdateProductInput = Partial<
  Omit<CreateProductInput, "assetUrls">
>;
