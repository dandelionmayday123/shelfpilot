import "server-only";

import type { WorkflowStage } from "@/config/workflow/stages";
import { getWorkflowStageConfig } from "@/config/workflow/stages";
import { gatewayLanguageModel } from "@/lib/ai/gateway-client";
import { getArtifactModel } from "@/lib/ai/providers";
import { isTestEnvironment } from "@/lib/constants";
import { getModelForSurface } from "@/lib/models/getModel";
import { logModelRoutingDebug } from "@/lib/models/resolve-model-policy";

export function getWorkflowGenerateModel(stage: WorkflowStage) {
  if (isTestEnvironment) {
    return getArtifactModel();
  }
  const { surface } = getWorkflowStageConfig(stage);
  const modelId = getModelForSurface({ surface });
  logModelRoutingDebug({
    surface,
    preferred: modelId,
    chosen: modelId,
  });
  return gatewayLanguageModel(modelId);
}
