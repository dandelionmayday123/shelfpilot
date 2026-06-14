import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildImagePlanBlobDeliveryUrl } from "@/lib/image-plans/image-plan-blob";
import { requireImagePlanSessionUserId } from "@/lib/image-plans/image-plan-service";
import { REFERENCE_IMAGE_MAX_BYTES } from "@/lib/image-plans/image-plan-limits";

const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= REFERENCE_IMAGE_MAX_BYTES, {
      message: "File size should be less than 5MB",
    })
    .refine((file) => ["image/jpeg", "image/png"].includes(file.type), {
      message: "File type should be JPEG or PNG",
    }),
});

export async function POST(request: Request) {
  const authd = await requireImagePlanSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.body === null) {
    return new Response("Request body is empty", { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const validatedFile = FileSchema.safeParse({ file });
    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.errors
        .map((error) => error.message)
        .join(", ");
      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    const filename = (formData.get("file") as File).name;
    const fileBuffer = await file.arrayBuffer();
    const data = await put(`image-plans/${authd.userId}/${Date.now()}-${filename}`, fileBuffer, {
      access: "private",
      contentType: file.type,
    });

    return NextResponse.json({
      ...data,
      url: buildImagePlanBlobDeliveryUrl(data.pathname),
    });
  } catch (error) {
    console.error("[image-plans/upload]", error);
    const message =
      error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
