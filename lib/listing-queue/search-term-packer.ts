const DEFAULT_MAX_BYTES = 250;

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "by",
  "for",
  "of",
  "the",
  "with",
]);

export type SearchTermPackResult = {
  packed: string;
  byteCount: number;
  includedCount: number;
  excludedCount: number;
  includedTokenCount: number;
  includedKeywords: string[];
  excludedKeywords: string[];
};

function utf8ByteLength(value: string): number {
  return Buffer.byteLength(value, "utf8");
}

function tokenizeKeyword(keyword: string): string[] {
  return keyword
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .map((part) => part.toLowerCase());
}

function isStopWord(token: string): boolean {
  return STOP_WORDS.has(token);
}

/**
 * Skip if already seen, or singular/plural variant of a seen token (first-seen wins).
 */
function shouldSkipToken(token: string, seenTokens: Set<string>): boolean {
  if (seenTokens.has(token)) {
    return true;
  }

  if (token.endsWith("s") && token.length > 1) {
    const singular = token.slice(0, -1);
    if (seenTokens.has(singular)) {
      return true;
    }
  }

  if (seenTokens.has(`${token}s`)) {
    return true;
  }

  return false;
}

function tryAppendToken(
  packed: string,
  byteCount: number,
  token: string,
  maxBytes: number
): { packed: string; byteCount: number; added: boolean } {
  const separator = packed.length > 0 ? " " : "";
  const addition = `${separator}${token}`;
  const additionBytes = utf8ByteLength(addition);

  if (byteCount + additionBytes > maxBytes) {
    return { packed, byteCount, added: false };
  }

  return {
    packed: packed + addition,
    byteCount: byteCount + additionBytes,
    added: true,
  };
}

export function packSearchTerms(
  selectedKeywords: string[],
  maxBytes: number = DEFAULT_MAX_BYTES
): SearchTermPackResult {
  const includedKeywords: string[] = [];
  const excludedKeywords: string[] = [];
  const seenTokens = new Set<string>();

  let packed = "";
  let byteCount = 0;

  for (const keyword of selectedKeywords) {
    const tokens = tokenizeKeyword(keyword).filter((token) => !isStopWord(token));
    let contributed = false;

    for (const token of tokens) {
      if (shouldSkipToken(token, seenTokens)) {
        continue;
      }

      const attempt = tryAppendToken(packed, byteCount, token, maxBytes);
      if (!attempt.added) {
        continue;
      }

      packed = attempt.packed;
      byteCount = attempt.byteCount;
      seenTokens.add(token);
      contributed = true;
    }

    if (contributed) {
      includedKeywords.push(keyword);
    } else {
      excludedKeywords.push(keyword);
    }
  }

  return {
    packed,
    byteCount,
    includedCount: includedKeywords.length,
    excludedCount: excludedKeywords.length,
    includedTokenCount: seenTokens.size,
    includedKeywords,
    excludedKeywords,
  };
}
