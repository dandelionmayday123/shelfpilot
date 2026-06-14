import type {
  AsinProduct,
  ImagePlanJob,
  ListingJob,
  Product,
  ProductAsset,
  ProductCompetitor,
} from "@prisma/client";
import type {
  PipelineStepStatus,
  ProductAssetDTO,
  ProductAssetKind,
  ProductCompetitorDTO,
  ProductDetailDTO,
  ProductDTO,
  ProductExtractionMeta,
  ProductPipelineSummary,
} from "./catalog-types";

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((v): v is string => typeof v === "string");
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "string") {
      out[k] = v;
    } else if (v != null) {
      out[k] = String(v);
    }
  }
  return out;
}

function extractionMeta(value: unknown): ProductExtractionMeta | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const r = value as Record<string, unknown>;
  return {
    ...(typeof r.model === "string" ? { model: r.model } : {}),
    ...(typeof r.extractedAt === "string"
      ? { extractedAt: r.extractedAt }
      : {}),
    ...(typeof r.confidence === "number" ? { confidence: r.confidence } : {}),
    ...(r.fieldSources && typeof r.fieldSources === "object"
      ? { fieldSources: stringRecord(r.fieldSources) }
      : {}),
  };
}

const ASSET_KINDS: ProductAssetKind[] = ["uploaded", "generated", "imported"];

function assetKind(value: string): ProductAssetKind {
  return (ASSET_KINDS as string[]).includes(value)
    ? (value as ProductAssetKind)
    : "uploaded";
}

export function mapProductAssetDTO(row: ProductAsset): ProductAssetDTO {
  return {
    id: row.id,
    productId: row.productId,
    url: row.url,
    kind: assetKind(row.kind),
    name: row.name,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapProductCompetitorDTO(
  row: ProductCompetitor & { asinProduct: AsinProduct }
): ProductCompetitorDTO {
  return {
    id: row.id,
    asinProductId: row.asinProductId,
    asin: row.asinProduct.asin,
    amazonDomain: row.asinProduct.amazonDomain,
    title: row.asinProduct.title,
    brand: row.asinProduct.brand,
    mainImage: row.asinProduct.mainImage,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Cover image: first uploaded/imported asset URL, else null. */
function coverFromAssets(assets: ProductAsset[]): string | null {
  return assets.find((a) => a.url)?.url ?? null;
}

export function mapProductDTO(
  row: Product & { assets?: ProductAsset[] }
): ProductDTO {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    marketplace: row.marketplace,
    rawDescription: row.rawDescription,
    sellingPoints: stringArray(row.sellingPointsJson),
    attributes: stringRecord(row.attributesJson),
    targetAudience: row.targetAudience,
    useCases: stringArray(row.useCasesJson),
    extractionMeta: extractionMeta(row.extractionMeta),
    coverImage: row.assets ? coverFromAssets(row.assets) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function jobStatus(state: string | undefined): PipelineStepStatus {
  if (!state || state === "draft") {
    return state === "draft" ? "in_progress" : "not_started";
  }
  if (state === "completed" || state === "done") {
    return "completed";
  }
  return "in_progress";
}

export function buildPipelineSummary(input: {
  latestListingJob?: ListingJob | null;
  latestImagePlanJob?: ImagePlanJob | null;
  latestStudioChatId?: string | null;
}): ProductPipelineSummary {
  const copyJob = input.latestListingJob ?? null;
  const planJob = input.latestImagePlanJob ?? null;
  return {
    copy: {
      status: copyJob ? jobStatus(copyJob.state) : "not_started",
      jobId: copyJob?.id ?? null,
    },
    imagePlan: {
      status: planJob ? jobStatus(planJob.state) : "not_started",
      jobId: planJob?.id ?? null,
    },
    image: {
      status: input.latestStudioChatId ? "in_progress" : "not_started",
      chatId: input.latestStudioChatId ?? null,
    },
  };
}

export function mapProductDetailDTO(
  row: Product & {
    assets: ProductAsset[];
    competitorLinks: (ProductCompetitor & { asinProduct: AsinProduct })[];
  },
  pipeline: ProductPipelineSummary
): ProductDetailDTO {
  return {
    ...mapProductDTO(row),
    assets: row.assets.map(mapProductAssetDTO),
    competitors: row.competitorLinks.map(mapProductCompetitorDTO),
    pipeline,
  };
}
