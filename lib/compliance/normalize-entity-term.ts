/** trim → lowercase → collapse internal whitespace */
export function normalizeEntityTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, " ");
}
