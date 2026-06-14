import { NextResponse } from "next/server";
import { mapProductDTO } from "@/lib/catalog/catalog-mapper";
import { parseCreateProductInput } from "@/lib/catalog/product-input";
import {
  createProduct,
  listProductsByUser,
} from "@/lib/catalog/product-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";

export async function GET(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || undefined;
  const rows = await listProductsByUser(authd.userId, q);
  return NextResponse.json({ products: rows.map(mapProductDTO) });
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

  const parsed = parseCreateProductInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const created = await createProduct(authd.userId, parsed.data);
    return NextResponse.json(
      { product: mapProductDTO(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("[catalog] create failed", error);
    return NextResponse.json(
      { error: "Failed to create product" },
      { status: 500 }
    );
  }
}
