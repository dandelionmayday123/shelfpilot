import "server-only";

import { loadPrompt } from "@/lib/prompts/load-prompt";
import { getImagePlansPromptPath } from "@/lib/prompts/prompt-version";

export function loadImagePlanIdentityPrompt(): string {
  return loadPrompt(getImagePlansPromptPath());
}
