"use client";

import { motion } from "framer-motion";
import { memo } from "react";
import { useTranslation } from "@/lib/i18n/provider";
import { getChatSkills, type ChatSkill } from "@/lib/chat/skills";
import { Suggestion } from "./elements/suggestion";

type SuggestedActionsProps = {
  chatId: string;
  onSkillSelect: (skill: ChatSkill) => void | Promise<void>;
  disabled?: boolean;
};

function PureSuggestedActions({
  chatId,
  onSkillSelect,
  disabled = false,
}: SuggestedActionsProps) {
  const { t } = useTranslation();
  const skills = getChatSkills(t);

  return (
    <div
      className="grid w-full gap-2 sm:grid-cols-2"
      data-testid="suggested-actions"
    >
      {skills.map((skill, index) => (
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          initial={{ opacity: 0, y: 20 }}
          key={skill.id}
          transition={{ delay: 0.05 * index }}
        >
          <Suggestion
            className="h-auto w-full whitespace-normal p-3 text-left"
            disabled={disabled}
            onClick={() => {
              window.history.pushState({}, "", `/chat/${chatId}`);
              void onSkillSelect(skill);
            }}
            suggestion={skill.title}
          >
            {skill.title}
          </Suggestion>
        </motion.div>
      ))}
    </div>
  );
}

export const SuggestedActions = memo(
  PureSuggestedActions,
  (prevProps, nextProps) => {
    if (prevProps.chatId !== nextProps.chatId) {
      return false;
    }
    if (prevProps.onSkillSelect !== nextProps.onSkillSelect) {
      return false;
    }
    if (prevProps.disabled !== nextProps.disabled) {
      return false;
    }
    return true;
  },
);
