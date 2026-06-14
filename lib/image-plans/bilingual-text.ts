import type { BilingualText } from "./image-plan-types";

export function formatBilingualText({ zh, en }: BilingualText): string {
  return `${zh.trim()}（${en.trim()}）`;
}

export function copyTextFromBilingual(text: BilingualText): string {
  return formatBilingualText(text);
}
