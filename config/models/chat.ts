import type { ChatModelPolicyByUserGroup } from "@/lib/models/types";

const TRIAL_CHAT_CANDIDATES = [
  "openai/gpt-4o-mini",
  "google/gemini-2.5-flash-lite",
] as const;

const FULL_CHAT_CANDIDATES = [
  "openai/gpt-4o-mini",
  "openai/gpt-5.5",
  "anthropic/claude-sonnet-4.6",
  "anthropic/claude-haiku-4.5",
  "google/gemini-2.5-flash-lite",
  "google/gemini-2.5-pro-preview-06-05",
  "deepseek/deepseek-v3.2",
  "moonshotai/kimi-k2.5",
] as const;

/** Chat model routing by user billing segment. */
export const CHAT_MODEL_CONFIG = {
  guest: {
    candidates: [...TRIAL_CHAT_CANDIDATES],
    preferred: "openai/gpt-4o-mini",
  },
  trial: {
    candidates: [...TRIAL_CHAT_CANDIDATES],
    preferred: "openai/gpt-4o-mini",
  },
  basic: {
    candidates: [...TRIAL_CHAT_CANDIDATES],
    preferred: "openai/gpt-4o-mini",
  },
  pro: {
    candidates: [...FULL_CHAT_CANDIDATES],
    preferred: "openai/gpt-5.5",
  },
  premium: {
    candidates: [...FULL_CHAT_CANDIDATES],
    preferred: "openai/gpt-5.5",
  },
  internal: {
    candidates: [...FULL_CHAT_CANDIDATES],
    preferred: "openai/gpt-5.5",
  },
  whitelist: {
    candidates: [...FULL_CHAT_CANDIDATES],
    preferred: "openai/gpt-5.5",
  },
} as const satisfies ChatModelPolicyByUserGroup;
