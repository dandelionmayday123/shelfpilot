import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

const cache = new Map<string, string>();
const loadedFiles: string[] = [];

/** Relative paths loaded via `loadPrompt` (e.g. `listing/identity-v1.md`). */
export function getLoadedPromptFiles(): readonly string[] {
  return loadedFiles;
}

/**
 * Load a versioned prompt markdown file.
 * Contents are cached after the first read.
 */
export function loadPrompt(relativePath: string): string {
  const cached = cache.get(relativePath);
  if (cached !== undefined) {
    return cached;
  }

  const basePath = relativePath.startsWith("listing/")
    ? "src/private/prompts"
    : "config/prompts";
  const absolutePath = path.join(process.cwd(), basePath, relativePath);
  const content = readFileSync(absolutePath, "utf8");
  cache.set(relativePath, content);

  const displayPath = `${basePath}/${relativePath}`;
  if (!loadedFiles.includes(displayPath)) {
    loadedFiles.push(displayPath);
  }

  return content;
}
