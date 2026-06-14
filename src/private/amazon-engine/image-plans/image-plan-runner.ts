import "server-only";

import { generateText } from "ai";
import { getWorkflowGenerationOptions } from "@/config/workflow/stages";
import {
  resolveReferenceImageForModel,
} from "@/lib/image-plans/image-plan-blob";
import {
  assembleImagePlanPrompt,
  type ImagePlanPromptInput,
} from "./image-plan-prompt-assembler";
import { parseListingImagePlan } from "./image-plan-parser";
import {
  getImagePlanGenerateModel,
  getImagePlanModelId,
} from "./model-resolver";

export type ImagePlanGenerationUsage = {
  promptTokens: number;
  completionTokens: number;
};

export type ImagePlanGenerationResult = {
  plan: import("@/lib/image-plans/image-plan-types").ListingImagePlan;
  raw: string;
  model: string;
  usage: ImagePlanGenerationUsage;
};

export type RunImagePlanGenerationInput = ImagePlanPromptInput;

async function callImagePlanModel(
  input: ImagePlanPromptInput
): Promise<{
  text: string;
  usage: ImagePlanGenerationUsage;
}> {
  const assembled = assembleImagePlanPrompt(input);
  const imageContent = (
    await Promise.all(
      input.referenceImages.map(async (img, index) => {
        const image = await resolveReferenceImageForModel(img.url);
        return [
          {
            type: "text" as const,
            text: `Reference image ${index + 1} (id="${img.id}")`,
          },
          { type: "image" as const, image },
        ];
      })
    )
  ).flat();

  const { text, usage } = await generateText({
    model: getImagePlanGenerateModel(),
    ...getWorkflowGenerationOptions("imagePlans"),
    system: assembled.system,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: assembled.userText }, ...imageContent],
      },
    ],
  });

  return {
    text,
    usage: {
      promptTokens: usage?.inputTokens ?? 0,
      completionTokens: usage?.outputTokens ?? 0,
    },
  };
}

export async function runImagePlanGeneration(
  input: RunImagePlanGenerationInput
): Promise<ImagePlanGenerationResult> {
  let lastError = "Unknown parse error";
  let lastRaw = "";

  const parseOptions = {
    expectedTotalCount: input.imageCount,
    validReferenceImageIds: input.referenceImages.map((img) => img.id),
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    const revisionAdvice =
      attempt === 0
        ? input.revisionAdvice
        : `Prior output failed validation: ${lastError}. Return valid JSON only.`;

    const { text, usage } = await callImagePlanModel({
      ...input,
      revisionAdvice,
    });
    lastRaw = text;
    const parsed = parseListingImagePlan(text, parseOptions);
    if (parsed.ok) {
      return {
        plan: parsed.plan,
        raw: text,
        model: getImagePlanModelId(),
        usage,
      };
    }
    lastError = parsed.error;
  }

  throw new Error(`Image plan generation failed: ${lastError}`);
}
