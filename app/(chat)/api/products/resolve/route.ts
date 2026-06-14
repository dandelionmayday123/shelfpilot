import { NextResponse } from "next/server";
import { mapAsinProductDTO } from "@/lib/asin/asin-mapper";
import {
  linkAsinProductToCatalog,
  resolveProductCatalogScope,
} from "@/lib/asin/asin-catalog";
import {
  getAsinProduct,
  upsertAsinProduct,
} from "@/lib/asin/asin-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";
import {
  type AsinProductSummary,
  extractAsinSummary,
  fetchAsinProduct,
  parseAsin,
  RainforestError,
  summaryToCompetitorReference,
} from "@/lib/rainforest/client";
import { parseAmazonDomain } from "@/lib/rainforest/domains";

/**
 * Resolves an ASIN into a competitor reference for the listing queue.
 * DB-first: reuse a cached record when present; otherwise fetch from Rainforest
 * and write it back to the shared cache. Returns the competitor {title, content}
 * plus the saved product DTO.
 */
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
    const cached = await getAsinProduct(asin, amazonDomain);
    if (cached) {
      await linkAsinProductToCatalog(scope, cached.id);
      const summary = extractAsinSummary(cached.rawJson, asin, amazonDomain);
      return NextResponse.json({
        competitor: summaryToCompetitorReference(summary),
        product: mapAsinProductDTO(cached),
        source: "cache",
      });
    }

    const fetched = await fetchAsinProduct({ asin, amazonDomain });
    const saved = await upsertAsinProduct(
      {
        summary: fetched.summary as AsinProductSummary,
        raw: fetched.raw,
        creditsUsed: fetched.creditsUsed,
      },
      authd.userId
    );
    await linkAsinProductToCatalog(scope, saved.id);
    return NextResponse.json({
      competitor: summaryToCompetitorReference(fetched.summary),
      product: mapAsinProductDTO(saved),
      source: "api",
    });
  } catch (error) {
    if (error instanceof RainforestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Resolve failed" }, { status: 500 });
  }
}
