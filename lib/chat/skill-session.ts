import type { ChatSkillId } from "@/lib/chat/skills";
import { isChatSkillId } from "@/lib/chat/skills";

export type ChatSkillSession = {
  waitingForSkillInput: boolean;
  selectedSkillId: ChatSkillId | null;
};

export const EMPTY_SKILL_SESSION: ChatSkillSession = {
  waitingForSkillInput: false,
  selectedSkillId: null,
};

type SkillSessionMessage = {
  role: string;
  metadata?: {
    kind?: string;
    skillId?: string;
  };
};

function isSkillIntakeMessage(message: SkillSessionMessage): boolean {
  return (
    message.role === "assistant" &&
    message.metadata?.kind === "skill-intake" &&
    typeof message.metadata.skillId === "string" &&
    isChatSkillId(message.metadata.skillId)
  );
}

/**
 * Derives skill intake state from persisted messages.
 * Waiting when the latest skill-intake assistant message has no user reply after it.
 */
export function deriveSkillSession(
  messages: SkillSessionMessage[],
): ChatSkillSession {
  let intakeIndex = -1;
  let selectedSkillId: ChatSkillId | null = null;

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (isSkillIntakeMessage(message)) {
      intakeIndex = index;
      selectedSkillId = message.metadata!.skillId as ChatSkillId;
      break;
    }
  }

  if (intakeIndex === -1 || !selectedSkillId) {
    return EMPTY_SKILL_SESSION;
  }

  const hasUserReplyAfter = messages
    .slice(intakeIndex + 1)
    .some((message) => message.role === "user");

  if (hasUserReplyAfter) {
    return EMPTY_SKILL_SESSION;
  }

  return {
    waitingForSkillInput: true,
    selectedSkillId,
  };
}
