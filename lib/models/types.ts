export type AppModelId = string;

export type ModelCapability =
  | "chat"
  | "listing"
  | "reasoning"
  | "cheap"
  | "premium"
  | "fast"
  | "balanced"
  | "translation";

export type AppModel = {
  id: AppModelId;
  label: string;
  provider: string;
  capabilities: ModelCapability[];
  enabled: boolean;
};

export type ModelSurface =
  | "chat"
  | "semantic-listing"
  | "amazon-search-terms"
  | "image-plans"
  | "image-studio"
  | "ad-lab"
  | "keyword-lab"
  | "unknown";

export type UserGroup =
  | "guest"
  | "trial"
  | "basic"
  | "pro"
  | "premium"
  | "internal"
  | "whitelist";

export type SurfaceModelPolicy = {
  candidates: AppModelId[];
  preferred: AppModelId;
};

export type ChatModelPolicyByUserGroup = Partial<
  Record<UserGroup, SurfaceModelPolicy>
>;

export type ModelRoutingConfig = {
  chat: ChatModelPolicyByUserGroup;
  "semantic-listing": SurfaceModelPolicy;
  "amazon-search-terms": SurfaceModelPolicy;
  "image-plans": SurfaceModelPolicy;
  "image-studio": SurfaceModelPolicy;
};

export type ResolvedModelPolicy = {
  surface: ModelSurface;
  userGroup?: UserGroup;
  candidates: AppModel[];
  preferred: AppModel;
};

export type ResolveModelPolicyInput = {
  surface: ModelSurface;
  userGroup?: UserGroup;
};

export class ModelRoutingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelRoutingError";
  }
}
