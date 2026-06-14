import "server-only";

import { gatewayLanguageModel } from "@/lib/ai/gateway-client";
import { getArtifactModel } from "@/lib/ai/providers";
import { isTestEnvironment } from "@/lib/constants";
import { getModelForSurface } from "@/lib/models/getModel";
import { logModelRoutingDebug } from "@/lib/models/resolve-model-policy";

export function getImagePlanGenerateModel() {
  if (isTestEnvironment) {
    return getArtifactModel();
  }
  const modelId = getModelForSurface({ surface: "image-plans" });
  logModelRoutingDebug({
    surface: "image-plans",
    preferred: modelId,
    chosen: modelId,
  });
  return gatewayLanguageModel(modelId);
}

export function getImagePlanModelId(): string {
  if (isTestEnvironment) {
    return "test-model";
  }
  return getModelForSurface({ surface: "image-plans" });
}
