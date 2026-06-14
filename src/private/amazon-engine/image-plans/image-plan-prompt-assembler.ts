import "server-only";

import type {
  ReferenceImage,
  SourceListingSnapshot,
} from "@/lib/image-plans/image-plan-types";
import { loadImagePlanIdentityPrompt } from "./load-identity";

export type ImagePlanPromptInput = {
  notes: string;
  sourceListing?: SourceListingSnapshot;
  referenceImages: ReferenceImage[];
  imageCount: number;
  revisionAdvice?: string;
};

export type AssembledImagePlanPrompt = {
  system: string;
  userText: string;
};

export function assembleImagePlanPrompt(
  input: ImagePlanPromptInput
): AssembledImagePlanPrompt {
  const system = loadImagePlanIdentityPrompt();
  const sections: string[] = [];

  sections.push(
    `Total image count (including exactly 1 hero): ${input.imageCount}`
  );

  if (input.notes.trim()) {
    sections.push(`Product notes:\n${input.notes.trim()}`);
  }

  if (input.sourceListing) {
    const listing = input.sourceListing;
    const bullets = listing.bullets.map((b, i) => `${i + 1}. ${b}`).join("\n");
    sections.push(
      [
        "Linked listing copy (use as product context):",
        `Job title: ${listing.title}`,
        ...(listing.productInfo
          ? [`Product info: ${listing.productInfo}`]
          : []),
        `Listing title: ${listing.title}`,
        `Bullets:\n${bullets}`,
        `Description: ${listing.description}`,
      ].join("\n")
    );
  }

  const refLines = input.referenceImages.map(
    (img, index) =>
      `- Image ${index + 1}: id="${img.id}" name="${img.name}"`
  );
  sections.push(
    [
      `${input.referenceImages.length} competitor reference images are attached below.`,
      "Use the exact id values in every referenceImageIds array:",
      refLines.join("\n"),
    ].join("\n")
  );

  if (input.revisionAdvice?.trim()) {
    sections.push(
      `Revision note — fix the prior output:\n${input.revisionAdvice.trim()}`
    );
  }

  sections.push(
    "Produce the Listing Image Requirements Plan as a single JSON object matching the schema in your instructions."
  );

  return {
    system,
    userText: sections.join("\n\n"),
  };
}
