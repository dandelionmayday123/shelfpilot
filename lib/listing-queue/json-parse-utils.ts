export function tryStrictParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function stripWrappers(raw: string): string {
  return raw
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/^[^\n{]*?(?=[{[])/, (m) => (/[{[]/.test(m) ? m : ""))
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

export function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString) {
      if (c === "\\") {
        escaped = true;
        continue;
      }
      if (c === '"') {
        inString = false;
      }
      continue;
    }
    if (c === '"') {
      inString = true;
      continue;
    }
    if (c === "{") {
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

export function parseJsonFromLlmText(rawText: string): unknown | null {
  const strict = tryStrictParse(rawText);
  if (strict) {
    return strict;
  }

  const stripped = stripWrappers(rawText);
  if (stripped !== rawText) {
    const layer2 = tryStrictParse(stripped);
    if (layer2) {
      return layer2;
    }
  }

  const block = extractFirstJsonObject(stripped);
  if (block) {
    return tryStrictParse(block);
  }

  return null;
}
