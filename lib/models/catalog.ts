import {
  type ChatModel,
  MODEL_CATALOG,
  TRIAL_BASIC_MODEL_IDS,
} from "@/lib/ai/model-catalog";
import { MODEL_CONFIG } from "./config";
import type { AppModel, AppModelId, ModelCapability } from "./types";

const listingSurfaceIds = new Set<string>([
  ...MODEL_CONFIG["semantic-listing"].candidates,
  ...MODEL_CONFIG["amazon-search-terms"].candidates,
  ...MODEL_CONFIG["image-plans"].candidates,
  ...MODEL_CONFIG["image-studio"].candidates,
]);

const appModelById = new Map<AppModelId, AppModel>();

function inferCapabilities(model: ChatModel): ModelCapability[] {
  const caps: ModelCapability[] = ["chat", "balanced"];
  const id = model.id;
  if (id.includes(":free")) {
    caps.push("cheap", "fast");
  }
  if ((TRIAL_BASIC_MODEL_IDS as readonly string[]).includes(id)) {
    caps.push("cheap");
  }
  if (
    id.includes("opus") ||
    id.includes("gpt-4.1") ||
    id.includes("2.5-pro") ||
    id === "anthropic/claude-sonnet-4" ||
    id === "anthropic/claude-sonnet-4.6"
  ) {
    caps.push("premium");
  }
  if (
    id.includes("reason") ||
    id.includes("thinking") ||
    id.includes("grok")
  ) {
    caps.push("reasoning");
  }
  if (id.includes("gemini") || id.includes("kimi") || id.includes("glm")) {
    caps.push("translation");
  }
  if (listingSurfaceIds.has(id)) {
    caps.push("listing");
  }
  return caps;
}

function buildCatalog(): AppModel[] {
  const list: AppModel[] = [];
  for (const m of MODEL_CATALOG) {
    const row: AppModel = {
      id: m.id,
      label: m.name,
      provider: m.provider,
      capabilities: inferCapabilities(m),
      enabled: true,
    };
    list.push(row);
    appModelById.set(m.id, row);
  }
  return list;
}

const APP_MODELS = buildCatalog();

export function getAppModels(): AppModel[] {
  return APP_MODELS;
}

export function getEnabledModels(): AppModel[] {
  return APP_MODELS.filter((m) => m.enabled);
}

export function getModelById(id: AppModelId): AppModel | undefined {
  return appModelById.get(id);
}
