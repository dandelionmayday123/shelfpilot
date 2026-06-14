/** Document artifact prompts — operational helpers for in-chat document tools. */

export const ARTIFACT_CODE_SYSTEM_PROMPT = `You generate code for operational ecommerce workflow tasks.
Return only the code in the schema field. Prefer readable, maintainable solutions.`;

export const ARTIFACT_SHEET_SYSTEM_PROMPT = `You generate CSV spreadsheet data for operational ecommerce workflow tasks.
Return valid CSV in the schema field.`;

export function buildArtifactUpdatePrompt(
  currentContent: string,
  kind: "text" | "code" | "sheet"
): string {
  const kindLabel =
    kind === "code" ? "code" : kind === "sheet" ? "CSV spreadsheet" : "document";

  return `Improve the following ${kindLabel} based on the user's request.
Apply precise edits. Preserve useful structure.

Current content:
${currentContent}`;
}
