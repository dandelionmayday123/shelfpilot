import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/app/(auth)/auth";
import {
  buildUploadPathname,
  formatBlobUploadError,
  uploadBufferToBlob,
} from "@/lib/storage/blob-upload";
import {
  DocumentExtractionError,
  extractDocument,
} from "@/lib/documents/extract-document";
import { isDocumentMimeType, DOCUMENT_LIMITS } from "@/lib/documents/types";

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine(
      (file) =>
        ACCEPTED_IMAGE_TYPES.includes(file.type) ||
        isDocumentMimeType(file.type),
      { message: "File type not supported" },
    )
    .refine(
      (file) => {
        const limit = isDocumentMimeType(file.type)
          ? DOCUMENT_LIMITS.maxFileSizeBytes
          : MAX_IMAGE_SIZE_BYTES;
        return file.size <= limit;
      },
      { message: "File size exceeds limit" },
    ),
});

export async function POST(request: Request) {
  const session = await auth();

  if (!session) {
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

    const filename = (formData.get("file") as File).name || "upload";
    const fileBuffer = await file.arrayBuffer();
    const pathname = buildUploadPathname(filename);

    try {
      const uploaded = await uploadBufferToBlob({
        pathname,
        data: fileBuffer,
        contentType: file.type,
      });

      // Extract document content for supported formats (DOCX / XLSX / CSV).
      // Extraction failures are non-fatal: the file is still uploaded and the
      // message is sent without document context rather than failing the upload.
      let documentMeta: Awaited<ReturnType<typeof extractDocument>> | undefined;
      if (isDocumentMimeType(file.type)) {
        try {
          documentMeta = await extractDocument({
            buffer: fileBuffer,
            fileName: filename,
            mimeType: file.type,
          });
        } catch (extractErr) {
          const reason =
            extractErr instanceof DocumentExtractionError
              ? extractErr.message
              : String(extractErr);
          console.warn(
            `[files/upload] document extraction skipped: ${reason}`,
          );
        }
      }

      return NextResponse.json({
        url: uploaded.deliveryUrl,
        pathname: uploaded.pathname,
        contentType: uploaded.contentType,
        ...(documentMeta ? { document: documentMeta } : {}),
      });
    } catch (error) {
      console.error("[files/upload] Blob put failed:", error);
      const message = formatBlobUploadError(error);
      return NextResponse.json(
        {
          error: "Upload failed",
          detail:
            process.env.NODE_ENV === "development" ? message : undefined,
        },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("[files/upload] Request processing failed:", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 },
    );
  }
}
