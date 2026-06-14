import type { TranslationKey } from "@/lib/i18n";
import { getSkillSystemPrompt } from "@/config/prompts/chat-skills";

export type ChatSkillId =
  | "keyword-analysis"
  | "bullet-optimization"
  | "competitor-keyword-coverage"
  | "compliance-check";

/** Resolved skill shown in UI and persisted on intake messages. */
export type ChatSkill = {
  id: ChatSkillId;
  title: string;
  description: string;
  starterMessage: string;
};

type ChatSkillDefinition = {
  id: ChatSkillId;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  starterMessageKey: TranslationKey;
};

export const CHAT_SKILL_DEFINITIONS = [
  {
    id: "keyword-analysis",
    titleKey: "skills.keywordAnalysis.title",
    descriptionKey: "skills.keywordAnalysis.description",
    starterMessageKey: "skills.keywordAnalysis.starter",
  },
  {
    id: "bullet-optimization",
    titleKey: "skills.bulletOptimization.title",
    descriptionKey: "skills.bulletOptimization.description",
    starterMessageKey: "skills.bulletOptimization.starter",
  },
  {
    id: "competitor-keyword-coverage",
    titleKey: "skills.competitorKeywordCoverage.title",
    descriptionKey: "skills.competitorKeywordCoverage.description",
    starterMessageKey: "skills.competitorKeywordCoverage.starter",
  },
  {
    id: "compliance-check",
    titleKey: "skills.complianceCheck.title",
    descriptionKey: "skills.complianceCheck.description",
    starterMessageKey: "skills.complianceCheck.starter",
  },
] as const satisfies readonly ChatSkillDefinition[];

export function isChatSkillId(value: string): value is ChatSkillId {
  return CHAT_SKILL_DEFINITIONS.some((skill) => skill.id === value);
}

export function resolveChatSkill(
  definition: ChatSkillDefinition,
  t: (key: TranslationKey) => string,
): ChatSkill {
  const starterBody = t(definition.starterMessageKey);
  const starterFooter = t("skills.starterFooter");

  return {
    id: definition.id,
    title: t(definition.titleKey),
    description: t(definition.descriptionKey),
    starterMessage: `${starterBody}\n\n${starterFooter}`,
  };
}

export function getChatSkills(
  t: (key: TranslationKey) => string,
): ChatSkill[] {
  return CHAT_SKILL_DEFINITIONS.map((definition) =>
    resolveChatSkill(definition, t),
  );
}

export function getChatSkillById(
  skillId: string,
  t: (key: TranslationKey) => string,
): ChatSkill | undefined {
  const definition = CHAT_SKILL_DEFINITIONS.find((skill) => skill.id === skillId);
  return definition ? resolveChatSkill(definition, t) : undefined;
}

export function getChatSkillSystemPrompt(skillId: ChatSkillId): string {
  return getSkillSystemPrompt(skillId);
}
