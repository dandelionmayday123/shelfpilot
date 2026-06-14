/**
 * Plan-based character slicing for gated reveal (no sentence awareness).
 */

export type OutputRevealStored = {
  /** Full model output; server / JSON only — never send to browser */
  fullContent: string;
  revealedLength: number;
  outputChunkSize: number;
  hasMore: boolean;
  modelId: string;
};

/** Safe subset exposed to the client */
export type OutputRevealClient = {
  revealedLength: number;
  outputChunkSize: number;
  hasMore: boolean;
  modelId: string;
  /** Present when hasMore — total reply length for future continue UX. */
  fullCharLength?: number;
};

export function computeInitialReveal(
  fullText: string,
  chunkChars: number,
  modelId: string,
): { visibleText: string; stored: OutputRevealStored } {
  const len = fullText.length;
  const revealedLength = Math.min(chunkChars, len);
  const visibleText = fullText.slice(0, revealedLength);
  return {
    visibleText,
    stored: {
      fullContent: fullText,
      revealedLength,
      outputChunkSize: chunkChars,
      hasMore: revealedLength < len,
      modelId,
    },
  };
}

export function computeNextReveal(
  stored: OutputRevealStored,
): { visibleText: string; stored: OutputRevealStored } | null {
  if (!stored.hasMore) return null;
  const nextLen = Math.min(
    stored.revealedLength + stored.outputChunkSize,
    stored.fullContent.length,
  );
  const visibleText = stored.fullContent.slice(0, nextLen);
  const hasMore = nextLen < stored.fullContent.length;
  return {
    visibleText,
    stored: {
      ...stored,
      revealedLength: nextLen,
      hasMore,
    },
  };
}

export function toClientReveal(
  stored: OutputRevealStored | undefined,
): OutputRevealClient | undefined {
  if (!stored) return undefined;
  const fullLen = stored.fullContent.length;
  return {
    revealedLength: stored.revealedLength,
    outputChunkSize: stored.outputChunkSize,
    hasMore: stored.hasMore,
    modelId: stored.modelId,
    fullCharLength: stored.hasMore ? fullLen : undefined,
  };
}
