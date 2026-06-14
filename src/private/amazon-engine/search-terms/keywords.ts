/** Split keywords by newline or comma; trim, drop empties; preserve order */
export function parseKeywordsFromText(raw: string): string[] {
  const parts = raw.split(/[\n,，]+/);
  const out: string[] = [];
  for (const p of parts) {
    const k = p.trim();
    if (k) {
      out.push(k);
    }
  }
  return out;
}

export function keywordLookupKey(s: string): string {
  return s.trim().toLowerCase();
}

export function resolveSelectedKeywordsFromPool(
  modelSelected: string[],
  pool: string[]
): string[] {
  const canonByKey = new Map<string, string>();
  for (const k of pool) {
    const key = keywordLookupKey(k);
    if (key && !canonByKey.has(key)) {
      canonByKey.set(key, k.trim());
    }
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of modelSelected) {
    const key = keywordLookupKey(raw);
    if (!key) {
      continue;
    }
    const canon = canonByKey.get(key);
    if (canon && !seen.has(key)) {
      seen.add(key);
      out.push(canon);
    }
  }
  return out;
}
