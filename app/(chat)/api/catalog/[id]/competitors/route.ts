import { NextResponse } from "next/server";
import { mapProductDetailDTO } from "@/lib/catalog/catalog-mapper";
import {
  addCompetitorLink,
  getProductDetailForUser,
  loadProductPipeline,
  removeCompetitorLink,
} from "@/lib/catalog/product-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";

type RouteContext = { params: Promise<{ id: string }> };

async function loadDetail(userId: string, id: string) {
  const row = await getProductDetailForUser(userId, id);
  if (!row) {
    return null;
  }
  const pipeline = await loadProductPipeline(userId, id);
  return mapProductDetailDTO(row, pipeline);
}

function parseAsinProductId(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const value = (body as Record<string, unknown>).asinProductId;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function POST(request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const asinProductId = parseAsinProductId(body);
  if (!asinProductId) {
    return NextResponse.json(
      { error: "asinProductId is required" },
      { status: 400 }
    );
  }

  const result = await addCompetitorLink(authd.userId, id, asinProductId);
  if (result === "not_found") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const detail = await loadDetail(authd.userId, id);
  return NextResponse.json(
    { product: detail },
    { status: result === "exists" ? 200 : 201 }
  );
}

export async function DELETE(request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const asinProductId = parseAsinProductId(body);
  if (!asinProductId) {
    return NextResponse.json(
      { error: "asinProductId is required" },
      { status: 400 }
    );
  }

  const removed = await removeCompetitorLink(authd.userId, id, asinProductId);
  if (!removed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const detail = await loadDetail(authd.userId, id);
  return NextResponse.json({ product: detail });
}
