import "server-only";

import { gatewayApiKey, modelsUrl } from "@/lib/ai/gateway-config";

// ─── Credit billing constants ─────────────────────────────────────────────────

/**
 * Fixed USD→CNY conversion rate used for credit mode billing.
 * TEMPORARY ASSUMPTION: 1 USD ≈ 7.2 CNY.
 * Update this constant or replace with a live FX feed if precision is required.
 */
export const CREDIT_USD_TO_CNY_RATE = 7.2;

/** Platform markup applied on top of provider cost for credit users. */
export const CREDIT_MARKUP = 1.3;

// ─── Pricing types ────────────────────────────────────────────────────────────

type ModelPricing = {
  inputPer1KTokens: number;
  outputPer1KTokens: number;
};

// ─── Hardcoded fallback prices ────────────────────────────────────────────────
// Used when the OpenRouter live pricing fetch fails.
// Prices in USD per 1K tokens (= OpenRouter $/M ÷ 1000).

const MODEL_PRICING_FALLBACK: Record<string, ModelPricing> = {
  // ── Existing plan models ──────────────────────────────────────────────────
  "openai/gpt-5.4-mini":                 { inputPer1KTokens: 0.003,     outputPer1KTokens: 0.012    },
  "openai/gpt-4.1":                      { inputPer1KTokens: 0.015,     outputPer1KTokens: 0.06     },
  "openai/gpt-4.1-mini":                 { inputPer1KTokens: 0.0004,    outputPer1KTokens: 0.0016   },
  "openai/gpt-4o-mini":                  { inputPer1KTokens: 0.00015,   outputPer1KTokens: 0.0006   },
  "anthropic/claude-sonnet-4":           { inputPer1KTokens: 0.022,     outputPer1KTokens: 0.088    },
  "google/gemini-3-flash-preview":       { inputPer1KTokens: 0.0005,    outputPer1KTokens: 0.003    },
  "google/gemini-2.5-pro-preview-06-05": { inputPer1KTokens: 0.00125,   outputPer1KTokens: 0.005    },

  // ── Credit / bypass models ────────────────────────────────────────────────
  "deepseek/deepseek-v3.2":              { inputPer1KTokens: 0.00026,   outputPer1KTokens: 0.00038  },
  "minimax/minimax-m2.5":                { inputPer1KTokens: 0.00020,   outputPer1KTokens: 0.00110  },
  "minimax/minimax-m2.7":                { inputPer1KTokens: 0.00030,   outputPer1KTokens: 0.00120  },
  "moonshotai/kimi-k2.5":                { inputPer1KTokens: 0.00045,   outputPer1KTokens: 0.00220  },
  "google/gemini-2.5-flash-lite":        { inputPer1KTokens: 0.00010,   outputPer1KTokens: 0.00040  },
  "openai/gpt-oss-120b":                 { inputPer1KTokens: 0.000039,  outputPer1KTokens: 0.00019  },
  "anthropic/claude-sonnet-4.6":         { inputPer1KTokens: 0.003,     outputPer1KTokens: 0.015    },
  "anthropic/claude-opus-4.6":           { inputPer1KTokens: 0.005,     outputPer1KTokens: 0.025    },
  "anthropic/claude-haiku-4.5":          { inputPer1KTokens: 0.0008,    outputPer1KTokens: 0.004    },
};

const FREE_FALLBACK: ModelPricing = { inputPer1KTokens: 0, outputPer1KTokens: 0 };

// ─── Live pricing cache ────────────────────────────────────────────────────────

const PRICE_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // refresh every 6 hours
const PRICE_RETRY_MS     = 60 * 1000;           // on fetch failure, retry after 1 min

let _priceCache: { map: Record<string, ModelPricing>; expiresAt: number } | null = null;

async function fetchLivePricing(): Promise<Record<string, ModelPricing>> {
  const apiKey = gatewayApiKey();
  const headers: Record<string, string> = {};
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

  const res = await fetch(modelsUrl(), {
    headers,
    // Next.js data cache: revalidate every 4 hours across requests
    next: { revalidate: 14_400 },
  });

  if (!res.ok) throw new Error(`OpenRouter /models returned ${res.status}`);

  const body = (await res.json()) as {
    data: Array<{ id: string; pricing?: { prompt?: string; completion?: string } }>;
  };

  const result: Record<string, ModelPricing> = {};
  for (const model of body.data ?? []) {
    const input  = parseFloat(model.pricing?.prompt     ?? "");
    const output = parseFloat(model.pricing?.completion ?? "");
    if (isFinite(input) && isFinite(output)) {
      // OpenRouter pricing is per token; convert to per 1K tokens
      result[model.id] = {
        inputPer1KTokens:  input  * 1_000,
        outputPer1KTokens: output * 1_000,
      };
    }
  }
  return result;
}

async function getModelPricing(): Promise<Record<string, ModelPricing>> {
  const now = Date.now();
  if (_priceCache && now < _priceCache.expiresAt) {
    return _priceCache.map;
  }

  try {
    const map = await fetchLivePricing();
    _priceCache = { map, expiresAt: now + PRICE_CACHE_TTL_MS };
    return map;
  } catch (err) {
    console.error("[wallet] OpenRouter pricing fetch failed, using fallback", err);
    if (_priceCache) {
      _priceCache.expiresAt = now + PRICE_RETRY_MS;
      return _priceCache.map;
    }
    // Prime cache with fallback so next request doesn't hammer the API
    _priceCache = { map: MODEL_PRICING_FALLBACK, expiresAt: now + PRICE_RETRY_MS };
    return MODEL_PRICING_FALLBACK;
  }
}

// ─── Public cost helpers ──────────────────────────────────────────────────────

export async function computeModelCost(
  modelId: string,
  promptTokens: number,
  completionTokens: number,
): Promise<number> {
  const pricing = await getModelPricing();
  const p = pricing[modelId] ?? FREE_FALLBACK;
  const inputCost  = (promptTokens     / 1_000) * p.inputPer1KTokens;
  const outputCost = (completionTokens / 1_000) * p.outputPer1KTokens;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

/**
 * Compute the final charge (in CNY) deducted from a credit user's balance.
 * finalChargeCny = providerCostUsd × USD_TO_CNY_RATE × CREDIT_MARKUP
 */
export async function computeCreditChargeCny(
  modelId: string,
  promptTokens: number,
  completionTokens: number,
): Promise<number> {
  const usd = await computeModelCost(modelId, promptTokens, completionTokens);
  return Math.round(usd * CREDIT_USD_TO_CNY_RATE * CREDIT_MARKUP * 1_000_000) / 1_000_000;
}
