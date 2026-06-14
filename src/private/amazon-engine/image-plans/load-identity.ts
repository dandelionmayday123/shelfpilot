import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

let cached: string | null = null;

export function loadImagePlanIdentityPrompt(): string {
  if (cached !== null) {
    return cached;
  }
  const absolutePath = path.join(
    process.cwd(),
    "src/private/prompts/image-plans/identity-v1.md"
  );
  cached = readFileSync(absolutePath, "utf8");
  return cached;
}
