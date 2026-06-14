import { NextResponse } from "next/server";
import {
  removeAsinProductFromCatalog,
  resolveProductCatalogScope,
} from "@/lib/asin/asin-catalog";
import { requireSessionUserId } from "@/lib/queue/job-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const scope = await resolveProductCatalogScope(authd.userId);
  const removed = await removeAsinProductFromCatalog(scope, id);
  if (!removed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
