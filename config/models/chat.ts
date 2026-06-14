import type { ChatModelPolicyByUserGroup } from "@/lib/models/types";

/** Chat model routing by user billing segment. */
export const CHAT_MODEL_CONFIG = {
  guest: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  trial: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  basic: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  pro: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  premium: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  internal: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
  whitelist: {
    candidates: [
      "openai/gpt-4o-mini",
    ],
    preferred: "openai/gpt-4o-mini",
  },
} as const satisfies ChatModelPolicyByUserGroup;
