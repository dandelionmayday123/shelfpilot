/** Structured observability for the keyword import → planning pipeline. */
export function logKeywordPipeline(message: string): void {
  console.log(`[KeywordPipeline] ${message}`);
}

/** Structured observability for listing generation validation. */
export function logListingValidation(message: string): void {
  console.log(`[ListingValidation] ${message}`);
}

/** Structured observability for keyword planning stage internals. */
export function logKeywordPlanning(message: string): void {
  console.log(`[KeywordPlanning] ${message}`);
}
