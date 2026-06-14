import { describe, expect, it } from "vitest";
import { IMAGE_STUDIO_MODEL_CONFIG } from "@/config/models/image-studio";
import {
  CHAT_MODELS,
  chatModels,
  DEFAULT_CHAT_MODEL,
  MODEL_CATALOG,
  PRO_MODEL_IDS,
  TRIAL_BASIC_MODEL_IDS,
} from "@/lib/ai/model-catalog";

describe("chatModels", () => {
  it("excludes Image Studio generation models from the chat picker", () => {
    for (const id of IMAGE_STUDIO_MODEL_CONFIG.candidates) {
      expect(chatModels.some((model) => model.id === id)).toBe(false);
    }
  });

  it("includes the curated chat lineup with badges", () => {
    expect(chatModels).toHaveLength(8);
    expect(chatModels.every((model) => model.badgeKey)).toBe(true);
    expect(chatModels.map((model) => model.id)).toEqual(
      CHAT_MODELS.map((model) => model.id),
    );
  });

  it("keeps trial models in the free pool", () => {
    for (const id of TRIAL_BASIC_MODEL_IDS) {
      expect(chatModels.some((model) => model.id === id)).toBe(true);
      expect(PRO_MODEL_IDS.includes(id)).toBe(true);
    }
  });

  it("uses GPT-5.5 as the default chat model", () => {
    expect(DEFAULT_CHAT_MODEL).toBe("openai/gpt-5.5");
    expect(chatModels.some((model) => model.id === DEFAULT_CHAT_MODEL)).toBe(
      true,
    );
  });

  it("retains image and workflow models in the full catalog", () => {
    for (const id of IMAGE_STUDIO_MODEL_CONFIG.candidates) {
      expect(MODEL_CATALOG.some((model) => model.id === id)).toBe(true);
    }
    expect(MODEL_CATALOG.some((model) => model.id === "openai/gpt-4.1-mini")).toBe(
      true,
    );
  });
});
