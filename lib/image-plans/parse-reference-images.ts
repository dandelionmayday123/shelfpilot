import type { ReferenceImage } from "./image-plan-types";

export function parseReferenceImagesPayload(raw: unknown): ReferenceImage[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: ReferenceImage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const r = item as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id.trim() : "";
    const url = typeof r.url === "string" ? r.url.trim() : "";
    const name = typeof r.name === "string" ? r.name.trim() : "image";
    const uploadedAt =
      typeof r.uploadedAt === "string"
        ? r.uploadedAt
        : new Date().toISOString();
    if (id && url) {
      out.push({ id, url, name, uploadedAt });
    }
  }
  return out;
}
