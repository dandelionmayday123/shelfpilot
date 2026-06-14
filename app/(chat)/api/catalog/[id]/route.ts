import { NextResponse } from "next/server";
import { mapProductDetailDTO } from "@/lib/catalog/catalog-mapper";
import { parseUpdateProductInput } from "@/lib/catalog/product-input";
import {
  deleteProductForUser,
  getProductDetailForUser,
  loadProductPipeline,
  updateProduct,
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

export async function GET(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const detail = await loadDetail(authd.userId, id);
  if (!detail) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ product: detail });
}

export async function PATCH(request: Request, context: RouteContext) {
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

  const parsed = parseUpdateProductInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await updateProduct(authd.userId, id, parsed.data);
  if (result.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const detail = await loadDetail(authd.userId, id);
  return NextResponse.json({ product: detail });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const result = await deleteProductForUser(authd.userId, id);
  if (result.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
