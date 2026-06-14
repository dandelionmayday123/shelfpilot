import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { generateTextMock } = vi.hoisted(() => ({
  generateTextMock: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: generateTextMock,
}));

vi.mock(
  "@/src/private/amazon-engine/image-plans/model-resolver",
  () => ({
    getImagePlanGenerateModel: vi.fn(() => "mock-image-plan-model"),
    getImagePlanModelId: vi.fn(() => "openai/gpt-5.5"),
  })
);

vi.mock("@/lib/image-plans/image-plan-blob", () => ({
  resolveReferenceImageForModel: vi.fn(async (url: string) => url),
}));

import { runImagePlanGeneration } from "@/src/private/amazon-engine/image-plans/image-plan-runner";

const refIds = ["1", "2", "3", "4", "5", "6"];
const bt = (zh: string, en: string) => ({ zh, en });

const validPlan = {
  hero: {
    goal: bt("清晰展示产品", "Show product clearly"),
    coreSellingPoint: bt("优质支撑", "Premium support"),
    referenceImageIds: ["1"],
  },
  features: [
    {
      sellingPoint: bt("厚实泡棉", "Thick foam"),
      copySuggestion: bt("极致舒适", "Maximum Comfort"),
      referenceImageIds: ["2"],
    },
    {
      sellingPoint: bt("防滑底面", "Non-slip base"),
      copySuggestion: bt("稳固防滑", "Stays Put"),
      referenceImageIds: ["3"],
    },
    {
      sellingPoint: bt("易于清洁", "Easy clean"),
      copySuggestion: bt("轻松打理", "Low Maintenance"),
      referenceImageIds: ["4"],
    },
  ],
  lifestyles: [
    {
      scene: bt("办公室", "Office"),
      targetUser: bt("上班族", "Office workers"),
      referenceImageIds: ["5"],
    },
  ],
  comparisons: [
    {
      comparisonContent: bt("普通地垫 vs 我们的产品", "Generic mat vs ours"),
      comparisonFocus: bt("厚度", "Thickness"),
      referenceImageIds: ["6"],
    },
  ],
};

const baseInput = {
  notes: "Chair mat",
  imageCount: 6,
  referenceImages: refIds.map((id) => ({
    id,
    url: `https://example.com/${id}.png`,
    name: `${id}.png`,
    uploadedAt: "2026-06-06T00:00:00.000Z",
  })),
};

describe("runImagePlanGeneration", () => {
  beforeEach(() => {
    generateTextMock.mockReset();
  });

  it("calls generateText once when output is valid", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify(validPlan),
      usage: { inputTokens: 100, outputTokens: 200 },
    });

    const result = await runImagePlanGeneration(baseInput);

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result.plan.hero.goal.zh).toBe("清晰展示产品");
    expect(result.usage.promptTokens).toBe(100);
  });

  it("retries once when first output is invalid", async () => {
    generateTextMock
      .mockResolvedValueOnce({
        text: "not json",
        usage: { inputTokens: 10, outputTokens: 5 },
      })
      .mockResolvedValueOnce({
        text: JSON.stringify(validPlan),
        usage: { inputTokens: 12, outputTokens: 180 },
      });

    await runImagePlanGeneration(baseInput);

    expect(generateTextMock).toHaveBeenCalledTimes(2);
  });
});
