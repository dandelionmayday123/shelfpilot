import { describe, expect, it } from "vitest";
import {
  deriveSkillSession,
  EMPTY_SKILL_SESSION,
} from "@/lib/chat/skill-session";
import { getChatSkills } from "@/lib/chat/skills";
import { getTranslation } from "@/lib/i18n";

describe("chat skills", () => {
  it("exposes four skills with required schema fields", () => {
    const t = getTranslation("en");
    const skills = getChatSkills(t);

    expect(skills).toHaveLength(4);
    for (const skill of skills) {
      expect(skill.id).toBeTruthy();
      expect(skill.title).toBeTruthy();
      expect(skill.description).toBeTruthy();
      expect(skill.starterMessage).toBeTruthy();
    }
  });
});

describe("deriveSkillSession", () => {
  it("waits for input after a skill intake message", () => {
    const session = deriveSkillSession([
      {
        role: "assistant",
        metadata: { kind: "skill-intake", skillId: "keyword-analysis" },
      },
    ]);

    expect(session).toEqual({
      waitingForSkillInput: true,
      selectedSkillId: "keyword-analysis",
    });
  });

  it("clears waiting state after the user replies", () => {
    const session = deriveSkillSession([
      {
        role: "assistant",
        metadata: { kind: "skill-intake", skillId: "keyword-analysis" },
      },
      { role: "user" },
    ]);

    expect(session).toEqual(EMPTY_SKILL_SESSION);
  });

  it("uses the latest intake message when multiple exist", () => {
    const session = deriveSkillSession([
      {
        role: "assistant",
        metadata: { kind: "skill-intake", skillId: "keyword-analysis" },
      },
      { role: "user" },
      {
        role: "assistant",
        metadata: { kind: "skill-intake", skillId: "compliance-check" },
      },
    ]);

    expect(session).toEqual({
      waitingForSkillInput: true,
      selectedSkillId: "compliance-check",
    });
  });
});
