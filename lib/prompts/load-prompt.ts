import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

const cache = new Map<string, string>();
const loadedFiles: string[] = [];

/** Relative paths loaded via `loadPrompt` (e.g. `amazon/listing/identity-v2.md`). */
export function getLoadedPromptFiles(): readonly string[] {
  return loadedFiles;
}

/**
 * Load a versioned prompt markdown file from `config/prompts/`.
 * Contents are cached after the first read.
 */
export function loadPrompt(relativePath: string): string {
  const cached = cache.get(relativePath);
  if (cached !== undefined) {
    return cached;
  }

  const absolutePath = path.join(process.cwd(), "config/prompts", relativePath);
  const content = readFileSync(absolutePath, "utf8");
  cache.set(relativePath, content);

  const displayPath = `config/prompts/${relativePath}`;
  if (!loadedFiles.includes(displayPath)) {
    loadedFiles.push(displayPath);
  }

  return content;
}
