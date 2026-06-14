import { NextResponse } from "next/server";
import { mapSummaryToPreviewDTO } from "@/lib/asin/asin-mapper";
import {
  isAsinProductInCatalog,
  resolveProductCatalogScope,
} from "@/lib/asin/asin-catalog";
import { getAsinProduct } from "@/lib/asin/asin-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";
import {
  fetchAsinProduct,
  parseAsin,
  RainforestError,
} from "@/lib/rainforest/client";
import { parseAmazonDomain } from "@/lib/rainforest/domains";

/**
 * Fetches product data for an ASIN from Rainforest (for the 商品库 preview).
 * Does NOT persist; the client decides whether to save afterwards. Returns the
 * raw payload so a subsequent save can avoid a second billed lookup.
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
    const existing = await getAsinProduct(asin, amazonDomain);
    const fetched = await fetchAsinProduct({ asin, amazonDomain });
    const existsInCatalog = existing
      ? await isAsinProductInCatalog(scope, existing.id)
      : false;
    return NextResponse.json({
      product: mapSummaryToPreviewDTO(fetched.summary),
      raw: fetched.raw,
      creditsUsed: fetched.creditsUsed,
      existsInDb: existsInCatalog,
    });
  } catch (error) {
    if (error instanceof RainforestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[products/lookup]", error);
    if (error instanceof Error && error.message.includes("RAINFOREST_API_KEY")) {
      return NextResponse.json(
        { error: "Rainforest API is not configured on the server" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
}
