import { NextResponse } from "next/server";
import { z } from "zod";
import {
  extractProductDraft,
  type ExtractProductInput,
} from "@/lib/catalog/product-extractor";
import { requireSessionUserId } from "@/lib/queue/job-service";

const bodySchema = z.object({
  rawDescription: z.string().trim().max(8000).optional(),
  imageUrls: z.array(z.string().url()).max(6).optional(),
  tableRows: z.array(z.record(z.string(), z.string())).max(200).optional(),
  marketplace: z.string().trim().max(16).optional(),
});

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

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const input = parsed.data as ExtractProductInput;
  const hasInput =
    Boolean(input.rawDescription?.trim()) ||
    Boolean(input.imageUrls?.length) ||
    Boolean(input.tableRows?.length);
  if (!hasInput) {
    return NextResponse.json(
      { error: "Provide at least a description, an image, or a table." },
      { status: 400 }
    );
  }

  try {
    const result = await extractProductDraft(input);
    return NextResponse.json({
      draft: result.draft,
      meta: { model: result.model, extractedAt: new Date().toISOString() },
    });
  } catch (error) {
    console.error("[catalog/extract] failed", error);
    return NextResponse.json(
      { error: "Extraction failed, please try again or fill the form manually." },
      { status: 502 }
    );
  }
}
