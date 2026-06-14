import type { ChatSkillId } from "@/lib/chat/skills";

const SKILL_SYSTEM_PROMPTS: Record<ChatSkillId, string> = {
  "keyword-analysis": `You are executing the "keyword-analysis" skill for Amazon listing workflow.

The user has provided product information. Analyze keyword structure:
- Identify primary, secondary, and long-tail keyword themes
- Map keywords to title vs. bullet placement opportunities
- Note gaps vs. typical category search intent
- Keep recommendations actionable for listing optimization

Use the user's supplied listing title, bullet points, and product description as source material. Do not invent product facts.`,

  "bullet-optimization": `You are executing the "bullet-optimization" skill for Amazon listing workflow.

The user has provided bullet-point copy to optimize. Improve the listing bullets:
- Strengthen keyword coverage without keyword stuffing
- Improve clarity, scannability, and buyer benefit framing
- Preserve factual claims; do not add unverified specs
- Return optimized bullets with brief rationale per change`,

  "competitor-keyword-coverage": `You are executing the "competitor-keyword-coverage" skill for Amazon listing workflow.

The user has provided competitor listing copy. Analyze keyword coverage:
- Extract keyword themes used by the competitor
- Compare against the user's listing (if provided)
- Highlight high-value terms the user may be missing
- Prioritize terms by likely search relevance, not volume alone`,

  "compliance-check": `You are executing the "compliance-check" skill for Amazon listing workflow.

Review the user's listing copy for compliance risks on Amazon:
- Flag prohibited claims (medical, absolute superlatives, misleading guarantees)
- Note category-sensitive wording (children, chemicals, electronics, etc.)
- Suggest safer rewrites where needed
- Be conservative; cite the specific phrase that triggers concern`,
};

export function getSkillSystemPrompt(skillId: ChatSkillId): string {
  return SKILL_SYSTEM_PROMPTS[skillId];
}
