import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionUserId } from "@/lib/queue/job-service";

const MAX_BYTES = 5 * 1024 * 1024;

const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= MAX_BYTES, {
      message: "File size should be less than 5MB",
    })
    .refine((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type), {
      message: "File type should be JPEG, PNG, or WebP",
    }),
});

export async function POST(request: Request) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.body === null) {
    return NextResponse.json({ error: "Request body is empty" }, { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob | null;
    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const validated = FileSchema.safeParse({ file });
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const filename = (formData.get("file") as File).name;
    const buffer = await file.arrayBuffer();
    const data = await put(
      `catalog/${authd.userId}/${Date.now()}-${filename}`,
      buffer,
      { access: "public", contentType: file.type }
    );

    return NextResponse.json({ url: data.url, pathname: data.pathname });
  } catch (error) {
    console.error("[catalog/upload]", error);
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
