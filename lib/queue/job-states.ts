/**
 * Declarative state machine for the Listing Queue.
 *
 * One config object describes:
 *   - all states (kept for back-compat; user-facing labels collapse them)
 *   - which events are valid in each state
 *   - the next state for each (state, event) pair
 *   - UI metadata (label, description, kind, badge tone)
 *
 * The 9 backend JobState values are preserved for persisted-row compatibility.
 * The user-facing UI collapses them into 4 buckets via `displayState()` and
 * the corresponding STATE_META labels.
 *
 * Internal naming: `processing_keywords` is the on-disk state value but new
 * code, comments and log lines refer to it as `processing_signals` via
 * `INTERNAL_STATE_ALIASES` to prevent keyword-centric thinking from creeping
 * back into the architecture.
 */

import type { JobEvent, JobState } from "./job-types";

export type StateKind =
  | "authoring" // user is editing
  | "queue" // waiting in queue, not yet picked up
  | "running" // automated work in progress
  | "review" // waiting on a human checkpoint
  | "ready" // a human-approved milestone
  | "terminal"; // end of life (or near-end)

export type StateMeta = {
  state: JobState;
  /** i18n key for the collapsed display label. Resolve with `t()` on the client. */
  labelKey: string;
  /** Fallback label for server-side / non-i18n contexts. */
  label: string;
  description: string;
  kind: StateKind;
  /**
   * Tone used by the StateBadge. Maps to a small palette so the queue table
   * stays calm and scannable (no "AI dashboard" glow).
   */
  tone: "neutral" | "blue" | "amber" | "violet" | "emerald" | "slate";
};

/**
 * The user-visible state machine has 4 stages:
 *   draft -> generating -> content_review -> completed
 *
 * The 9 backend states collapse into these 4 via `displayState()`. Use
 * DisplayState (not JobState) for any UI label / button copy / filter chip.
 */
export type DisplayState =
  | "draft"
  | "generating"
  | "content_review"
  | "completed";

export const STATE_META: Record<JobState, StateMeta> = {
  draft: {
    state: "draft",
    labelKey: "queue.state.draft",
    label: "草稿",
    description: "可编辑，尚未提交到队列。",
    kind: "authoring",
    tone: "slate",
  },
  queued: {
    state: "queued",
    labelKey: "queue.state.generating",
    label: "生成中",
    description: "AI 正在准备生成。",
    kind: "running",
    tone: "blue",
  },
  // Legacy "keyword planning" state: on-disk value stays for back-compat;
  // surface vocabulary is unified into "generating".
  processing_keywords: {
    state: "processing_keywords",
    labelKey: "queue.state.generating",
    label: "生成中",
    description: "AI 正在处理语义信号。",
    kind: "running",
    tone: "blue",
  },
  waiting_for_review: {
    state: "waiting_for_review",
    labelKey: "queue.state.generating",
    label: "生成中",
    description: "AI 正在继续生成 Listing。",
    kind: "running",
    tone: "blue",
  },
  approved: {
    state: "approved",
    labelKey: "queue.state.generating",
    label: "生成中",
    description: "AI 正在生成 Listing。",
    kind: "running",
    tone: "blue",
  },
  generating: {
    state: "generating",
    labelKey: "queue.state.generating",
    label: "生成中",
    description: "Listing 生成进行中。",
    kind: "running",
    tone: "blue",
  },
  qa_review: {
    state: "qa_review",
    labelKey: "queue.state.content_review",
    label: "内容审核",
    description: "请查看生成结果并确认或重新生成。",
    kind: "review",
    tone: "amber",
  },
  completed: {
    state: "completed",
    labelKey: "queue.state.completed",
    label: "已完成",
    description: "Listing 已就绪，可使用复制按钮取用内容。",
    kind: "terminal",
    tone: "emerald",
  },
  exported: {
    state: "exported",
    labelKey: "queue.state.completed",
    label: "已完成",
    description: "已推送到目标渠道。",
    kind: "terminal",
    tone: "emerald",
  },
};

/**
 * Internal naming alias map. The on-disk JobState value never changes; this
 * alias is used by log lines, audit notes and internal helper names so new
 * code does not reinforce keyword-centric mental models.
 */
export const INTERNAL_STATE_ALIASES = {
  processing_keywords: "processing_signals",
} as const;

/** Collapse a backend JobState into one of the 4 user-visible display states. */
export function displayState(state: JobState): DisplayState {
  switch (state) {
    case "draft":
      return "draft";
    case "qa_review":
      return "content_review";
    case "completed":
    case "exported":
      return "completed";
    default:
      // queued / processing_keywords / waiting_for_review / approved / generating
      return "generating";
  }
}

/** Ordered list of states. Useful for internal counters and progress indicators. */
export const STATE_ORDER: JobState[] = [
  "draft",
  "queued",
  "processing_keywords",
  "waiting_for_review",
  "approved",
  "generating",
  "qa_review",
  "completed",
  "exported",
];

export type TransitionDef = {
  event: JobEvent;
  from: JobState;
  to: JobState;
  /** Label shown on the UI button. Fallback for non-i18n contexts. */
  label: string;
  /** i18n key for the user-facing button label. Resolve with `t()` on the client. */
  labelKey?: string;
  /**
   * Visibility on the detail page. "primary" gets a filled button, "secondary"
   * an outlined one, "danger" a destructive variant.
   */
  intent: "primary" | "secondary" | "danger";
  /**
   * Whether the action is performed by a user (button click) or by the system
   * (worker / runStep). System events are not exposed in the UI.
   */
  trigger: "user" | "system";
};

/**
 * The full transition table. Order matters only for UI: transitions are
 * displayed in declaration order on the job detail panel.
 *
 * User-visible transitions are intentionally minimal: from `draft` the user
 * presses "Generate listing"; the service auto-chains through the legacy
 * intermediate states until landing in `qa_review`. From there the user
 * approves or regenerates. `completed` is terminal — copy listing from the result panel.
 *
 * Legacy events (`pick_up`, `keywords_done`, `approve`, `start_generation`,
 * `generation_done`, `request_revision`) remain as system-only or in-flight
 * fallbacks so persisted rows can still advance through the machine.
 */
export const TRANSITIONS: TransitionDef[] = [
  {
    event: "submit",
    from: "draft",
    to: "queued",
    label: "生成 Listing",
    labelKey: "queue.action.submit",
    intent: "primary",
    trigger: "user",
  },
  {
    event: "pick_up",
    from: "queued",
    to: "processing_keywords",
    label: "继续生成",
    intent: "primary",
    trigger: "system",
  },
  {
    event: "keywords_done",
    from: "processing_keywords",
    to: "waiting_for_review",
    label: "处理完成",
    intent: "primary",
    trigger: "system",
  },
  {
    event: "approve",
    from: "waiting_for_review",
    to: "approved",
    label: "继续生成",
    intent: "primary",
    trigger: "system",
  },
  // request_revision retained for back-compat with persisted in-flight rows.
  // Not exposed in the new UI; users regenerate via qa_fail from qa_review.
  {
    event: "request_revision",
    from: "waiting_for_review",
    to: "draft",
    label: "回到草稿",
    intent: "secondary",
    trigger: "system",
  },
  {
    event: "start_generation",
    from: "approved",
    to: "generating",
    label: "开始生成",
    intent: "primary",
    trigger: "system",
  },
  {
    event: "generation_done",
    from: "generating",
    to: "qa_review",
    label: "生成完成",
    intent: "primary",
    trigger: "system",
  },
  {
    event: "qa_pass",
    from: "qa_review",
    to: "completed",
    label: "确认通过",
    labelKey: "queue.action.qa_pass",
    intent: "primary",
    trigger: "user",
  },
  {
    event: "qa_fail",
    from: "qa_review",
    to: "generating",
    label: "重新生成",
    labelKey: "queue.action.qa_fail",
    intent: "secondary",
    trigger: "user",
  },
  ...(
    [
      "queued",
      "processing_keywords",
      "waiting_for_review",
      "approved",
      "generating",
      "qa_review",
    ] as JobState[]
  ).map((s) => ({
    event: "cancel" as JobEvent,
    from: s,
    to: "draft" as JobState,
    label: "取消并回到草稿",
    labelKey: "queue.action.cancel",
    intent: "danger" as const,
    trigger: "user" as const,
  })),
];

/**
 * Look up the next state for a given (state, event). Returns null for invalid
 * combinations — callers should treat null as a 409 / validation error.
 */
export function nextState(
  current: JobState,
  event: JobEvent
): JobState | null {
  const t = TRANSITIONS.find((x) => x.from === current && x.event === event);
  return t ? t.to : null;
}

/** All transitions whose `from` matches the current state. */
export function transitionsFrom(current: JobState): TransitionDef[] {
  return TRANSITIONS.filter((t) => t.from === current);
}

/** User-facing transitions only — the ones we render as buttons. */
export function userTransitionsFrom(current: JobState): TransitionDef[] {
  return transitionsFrom(current).filter((t) => t.trigger === "user");
}

export function isTerminal(state: JobState): boolean {
  return STATE_META[state].kind === "terminal";
}

export function isRunning(state: JobState): boolean {
  return STATE_META[state].kind === "running";
}

const VALID_STATES = new Set<JobState>(STATE_ORDER);

export function isValidState(s: string): s is JobState {
  return VALID_STATES.has(s as JobState);
}

const VALID_EVENTS: JobEvent[] = [
  "submit",
  "pick_up",
  "keywords_done",
  "approve",
  "request_revision",
  "start_generation",
  "generation_done",
  "qa_pass",
  "qa_fail",
  "export",
  "cancel",
];

const VALID_EVENT_SET = new Set<JobEvent>(VALID_EVENTS);

export function isValidEvent(e: string): e is JobEvent {
  return VALID_EVENT_SET.has(e as JobEvent);
}
