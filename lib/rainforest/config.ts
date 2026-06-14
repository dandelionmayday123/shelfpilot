import "server-only";

/**
 * Rainforest API configuration.
 *
 * Product data (ASIN lookups) is fetched from the Rainforest API. The API key
 * is provided via the RAINFOREST_API_KEY environment variable and never sent to
 * the client.
 */

export const RAINFOREST_BASE_URL = "https://api.rainforestapi.com/request";

/** Returns the configured Rainforest API key, or throws if it is missing. */
export function rainforestApiKey(): string {
  const key = process.env.RAINFOREST_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "RAINFOREST_API_KEY is not set. Add it to Vercel Project Settings → Environment Variables."
    );
  }
  return key;
}
