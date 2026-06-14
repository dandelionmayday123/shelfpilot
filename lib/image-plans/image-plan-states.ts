import type { TranslationKey } from "@/lib/i18n/zh";
import type { ImagePlanEvent, ImagePlanState } from "./image-plan-types";

export type ImagePlanStateMeta = {
  state: ImagePlanState;
  labelKey: TranslationKey;
  label: string;
  tone: "neutral" | "blue" | "emerald" | "red";
};

export const IMAGE_PLAN_STATE_META: Record<ImagePlanState, ImagePlanStateMeta> =
  {
    draft: {
      state: "draft",
      labelKey: "imagePlans.state.draft",
      label: "草稿",
      tone: "neutral",
    },
    generating: {
      state: "generating",
      labelKey: "imagePlans.state.generating",
      label: "生成中",
      tone: "blue",
    },
    completed: {
      state: "completed",
      labelKey: "imagePlans.state.completed",
      label: "已完成",
      tone: "emerald",
    },
    failed: {
      state: "failed",
      labelKey: "imagePlans.state.failed",
      label: "失败",
      tone: "red",
    },
  };

type TransitionDef = {
  event: ImagePlanEvent;
  from: ImagePlanState;
  to: ImagePlanState;
};

const TRANSITIONS: TransitionDef[] = [
  { event: "start_generation", from: "draft", to: "generating" },
  { event: "start_generation", from: "failed", to: "generating" },
  { event: "generation_done", from: "generating", to: "completed" },
  { event: "generation_failed", from: "generating", to: "failed" },
];

export function nextImagePlanState(
  current: ImagePlanState,
  event: ImagePlanEvent
): ImagePlanState | null {
  const t = TRANSITIONS.find((x) => x.from === current && x.event === event);
  return t ? t.to : null;
}

const VALID_STATES = new Set<ImagePlanState>([
  "draft",
  "generating",
  "completed",
  "failed",
]);

export function isValidImagePlanState(s: string): s is ImagePlanState {
  return VALID_STATES.has(s as ImagePlanState);
}

const VALID_EVENTS = new Set<ImagePlanEvent>([
  "start_generation",
  "generation_done",
  "generation_failed",
]);

export function isValidImagePlanEvent(e: string): e is ImagePlanEvent {
  return VALID_EVENTS.has(e as ImagePlanEvent);
}
