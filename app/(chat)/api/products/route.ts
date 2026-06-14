import { NextResponse } from "next/server";
import { mapAsinProductDTO } from "@/lib/asin/asin-mapper";
import {
  linkAsinProductToCatalog,
  listCatalogAsinProducts,
  resolveProductCatalogScope,
} from "@/lib/asin/asin-catalog";
import {
  upsertAsinProduct,
} from "@/lib/asin/asin-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";
import {
  type AsinProductSummary,
  extractAsinSummary,
  fetchAsinProduct,
  parseAsin,
  RainforestError,
} from "@/lib/rainforest/client";
import { parseAmazonDomain } from "@/lib/rainforest/domains";

export async function GET(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const scope = await resolveProductCatalogScope(authd.userId);
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? undefined;
  const rows = await listCatalogAsinProducts(scope, q);
  return NextResponse.json({ products: rows.map(mapAsinProductDTO) });
}

export async function POST(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const asin = parseAsin(b.asin);
  if (!asin) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }
  const amazonDomain = parseAmazonDomain(b.amazonDomain);

  try {
    const scope = await resolveProductCatalogScope(authd.userId);

    // Prefer the raw payload passed back from a prior lookup to avoid a second
    // (billed) Rainforest call; otherwise fetch fresh.
    let summary: AsinProductSummary;
    let raw: unknown;
    let creditsUsed: number | null = null;

    if (b.raw && typeof b.raw === "object") {
      raw = b.raw;
      summary = extractAsinSummary(raw, asin, amazonDomain);
      creditsUsed =
        typeof b.creditsUsed === "number" ? b.creditsUsed : null;
    } else {
      const fetched = await fetchAsinProduct({ asin, amazonDomain });
      summary = fetched.summary;
      raw = fetched.raw;
      creditsUsed = fetched.creditsUsed;
    }

    const saved = await upsertAsinProduct(
      { summary, raw, creditsUsed },
      authd.userId,
    );
    await linkAsinProductToCatalog(scope, saved.id);
    return NextResponse.json({ product: mapAsinProductDTO(saved) }, { status: 201 });
  } catch (error) {
    if (error instanceof RainforestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Failed to save product" }, { status: 500 });
  }
}
