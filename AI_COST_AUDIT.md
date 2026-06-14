# AI Architecture Cost Audit

**Generated:** June 15, 2026  
**Purpose:** SaaS pricing model foundation  
**Scope:** Full platform — all AI/API calls traced from user entry point to provider

---

## Architecture Overview

All LLM and image egress is routed through **two paths**:

| Path | Provider SDK | Used For |
|------|-------------|----------|
| **Custom API Gateway** (`API_GATEWAY_URL`) | `@openrouter/ai-sdk-provider` | Chat streaming, listing pipeline, image generation, pricing |
| **Vercel AI Gateway** (`@ai-sdk/gateway`) | `ai` SDK | Artifact generation (text/code/sheet), suggestions, title |

No direct `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` in the app. All provider keys are managed by the gateway. Live pricing is fetched from `GET {API_GATEWAY_URL}/v1/models`, cached 6 hours.

**Billing markup:** 30% over raw cost, converted at 7.2 CNY/USD.

---

## Part 1 — Feature Classification

### 1. Chat

| Feature | Description | Entry Point |
|---------|-------------|-------------|
| Ordinary conversation | Free-form Q&A | `components/chat.tsx` → `POST /api/chat/send` |
| Skill intake | Structured form-style intake (no LLM) | `components/suggested-actions.tsx` → `POST /api/chat/skill/start` |
| Skill execution | LLM call with injected skill system prompt | Same as chat, `skillExecute: true` flag |
| Multi-turn conversation | Persistent sessions with history | `GET /api/chat/sessions` + session context window |
| File / image analysis | Image attachment passed as multimodal message | `POST /api/files/upload` → `/api/chat/send` (vision) |
| Output reveal (chunked) | Pre-generated output revealed in increments | `POST /api/chat/reveal-next` (billing only, no LLM) |

**4 registered skills** (`lib/chat/skills.ts`):
- `keyword-analysis` — Amazon keyword structure analysis
- `bullet-optimization` — Bullet point optimization
- `competitor-keyword-coverage` — Competitor keyword gap
- `compliance-check` — Amazon compliance risk review

### 2. Listing Content

#### Search Terms
| Feature | Route | Model | File |
|---------|-------|-------|------|
| Search term generation | `POST /api/queue/jobs/[id]/transition` | `openai/gpt-4.1-mini` | `lib/listing-queue/search-term-builder.ts` |
| Keyword relevance scoring | Same pipeline | `openai/gpt-4.1-mini` | `lib/listing-queue/search-term-relevance-builder.ts` |

#### Listing Content
| Feature | Route | Model | File |
|---------|-------|-------|------|
| Title + Bullets + Description (full listing) | `POST /api/queue/jobs/[id]/transition` | `openai/gpt-5-mini` | `src/private/amazon-engine/listing/semantic-listing-service.ts` |
| Self-eval revision pass (conditional) | Same | `openai/gpt-5-mini` | Same (2nd pass if quality check fails) |

> A+, competitive analysis beyond Review data: **not yet implemented** (no route found).

### 3. Image

| Feature | Route | Model | Billing |
|---------|-------|-------|---------|
| Image Studio generation | `POST /api/chat/[id]/generate` | `google/gemini-2.5-flash-image` (default) | Flat 1 CNY/image credit |
| Image plan generation | `POST /api/image-plans/[id]/generate` | `openai/gpt-5.5` (multimodal) | Token-based |
| Image upload (reference) | `POST /api/image-plans/upload` | None | Vercel Blob |
| Chat image upload | `POST /api/files/upload` | None | Vercel Blob |
| Image delivery proxy | `GET /api/files/delivery` | None | Vercel Blob read |

**Available image models** (`lib/ai/model-catalog.ts`):
- `google/gemini-2.5-flash-image` ← default preferred
- `openai/gpt-5.4-image-2`
- `openai/gpt-5-image-mini`
- `openai/gpt-5-image`

### 4. Product Library

| Feature | Route | Provider | Notes |
|---------|-------|----------|-------|
| Product lookup (preview) | `POST /api/products/lookup` | **Rainforest API** | 1 credit/call, no persist |
| Save product to catalog | `POST /api/products` | Rainforest API | DB-cached after first call |
| Competitor resolution | `POST /api/products/resolve` | Rainforest API | DB-first cache |

> **No embedding, vector DB, Pinecone, Supabase pgvector, Tavily, Firecrawl, Exa, or SerpAPI** found in the codebase.  
> Product knowledge base / embedding features are **not yet implemented**.

---

## Part 2 — Call Chain Analysis

### Chat Message

```
User types message
        ↓
components/chat.tsx  (useChat hook, /api/chat/send)
        ↓
POST /api/chat/send/route.ts
  → Auth check (NextAuth)
  → Entitlement gate (/api/gw/auth/me)
  → Model routing (plan tier → defaultChatModel)
  → lib/ai/gateway-client.ts :: streamChatCompletion()
        ↓
API_GATEWAY_URL/v1/chat/completions  (OpenRouter-compatible)
        ↓
Provider: OpenAI / Anthropic / Google / DeepSeek (per selected model)
        ↓
Stream back → persist to DB → commitUsage (billing ledger)
```

### Skill Execution

```
User selects Skill from SuggestedActions
        ↓
components/suggested-actions.tsx
        ↓
POST /api/chat/skill/start/route.ts   ← NO LLM, writes starter message to DB
        ↓
User fills in skill form fields
        ↓
components/chat.tsx  (skillExecute: true flag)
        ↓
POST /api/chat/send/route.ts
  → Injects skill system prompt from config/prompts/chat-skills.ts
  → Same gateway call as normal chat
        ↓
API_GATEWAY_URL/v1/chat/completions
```

### Listing Generation (Queue Job)

```
User creates queue job (product ASIN + targets: listing + searchTerms)
        ↓
POST /api/queue/jobs/route.ts  (creates job record)
        ↓
POST /api/queue/jobs/[id]/transition  (event: "generate")
        ↓
lib/queue/job-service.ts :: runJobGeneration()
  ├─ Step 1: lib/listing-queue/search-term-builder.ts
  │     → API_GATEWAY_URL/v1/chat/completions
  │     → openai/gpt-4.1-mini  [~1000 in / 500 out tokens]
  │
  ├─ Step 2: lib/listing-queue/search-term-relevance-builder.ts
  │     → API_GATEWAY_URL/v1/chat/completions
  │     → openai/gpt-4.1-mini  [~500 in / 300 out tokens]
  │
  └─ Step 3: src/private/amazon-engine/listing/semantic-listing-service.ts
        → API_GATEWAY_URL/v1/chat/completions
        → openai/gpt-5-mini  [~3000 in / up to 24576 out tokens]
        → Optional revision pass if self-eval fails  (4th call)
```

### Image Studio Generation

```
User clicks Generate in Image Studio
        ↓
POST /api/chat/[id]/generate/route.ts
        ↓
lib/ai/image-client.ts :: generateImage()
  → POST API_GATEWAY_URL/v1/chat/completions
  → modalities: ["image", "text"]
  → Model: google/gemini-2.5-flash-image (default)
        ↓
Generated image URL → stored to Vercel Blob
        ↓
lib/image-studio/billing.ts :: IMAGE_GENERATE_CREDIT_CNY = 1
  → Flat 1 CNY credit charged (≈ $0.14 at 7.2 rate)
```

### Image Plan Generation

```
User creates image plan with reference product + images
        ↓
POST /api/image-plans/upload  (reference image → Vercel Blob)
        ↓
POST /api/image-plans/[id]/generate/route.ts
        ↓
src/private/amazon-engine/image-plans/image-plan-runner.ts
  → POST API_GATEWAY_URL/v1/chat/completions
  → Model: openai/gpt-5.5  (multimodal, vision input)
  → Up to 2 attempts
  → maxOutputTokens: 8192
```

### Artifact Generation (Text / Code / Sheet)

```
User requests a document artifact in chat
        ↓
components/chat.tsx  (artifact tool call detected)
        ↓
artifacts/text/server.ts  (or code/, sheet/)
        ↓
lib/ai/providers.ts :: getArtifactModel()  → anthropic/claude-haiku-4.5
        ↓
Vercel AI Gateway → Anthropic Claude Haiku 4.5
```

### Product Lookup

```
User enters ASIN
        ↓
POST /api/products/lookup/route.ts  (or /products, /products/resolve)
        ↓
lib/rainforest/client.ts
  → GET https://api.rainforestapi.com/request?api_key=...&asin=...&type=product
        ↓
Returns product data (JSON)  → cached to DB on save
```

---

## Part 3 — Model Registry

| Module | Surface | Provider | Model | Status |
|--------|---------|----------|-------|--------|
| Chat | Chat (default Pro) | OpenAI | `openai/gpt-5.5` | ✅ Active |
| Chat | Chat (trial/basic) | OpenAI | `openai/gpt-4o-mini` | ✅ Active |
| Chat | Chat (picker) | Anthropic | `anthropic/claude-sonnet-4.6` | ✅ Active |
| Chat | Chat (picker) | Anthropic | `anthropic/claude-haiku-4.5` | ✅ Active |
| Chat | Chat (picker) | Google | `google/gemini-2.5-flash-lite` | ✅ Active |
| Chat | Chat (picker) | Google | `google/gemini-2.5-pro-preview-06-05` | ✅ Active |
| Chat | Chat (picker) | DeepSeek | `deepseek/deepseek-v3.2` | ✅ Active |
| Chat | Chat (picker) | MoonshotAI | `moonshotai/kimi-k2.5` | ✅ Active |
| Listing | Semantic listing | OpenAI | `openai/gpt-5-mini` | ✅ Active |
| Listing | Search terms | OpenAI | `openai/gpt-4.1-mini` | ✅ Active |
| Image | Image Studio (default) | Google | `google/gemini-2.5-flash-image` | ✅ Active |
| Image | Image Plans | OpenAI | `openai/gpt-5.5` (multimodal) | ✅ Active |
| Image | Image picker | OpenAI | `openai/gpt-5.4-image-2` | ✅ Available |
| Image | Image picker | OpenAI | `openai/gpt-5-image-mini` | ✅ Available |
| Image | Image picker | OpenAI | `openai/gpt-5-image` | ✅ Available |
| Artifacts | Text/Code/Sheet artifacts | Anthropic | `anthropic/claude-haiku-4.5` | ✅ Active (Vercel AI GW) |
| Auxiliary | Title generation | Google | `google/gemini-2.5-flash-lite` | ⚠️ Defined, not called |
| Workflow | (legacy) | OpenAI | `openai/gpt-5.4-mini` | ⚠️ In catalog, no active call |
| Billing | Fallback pricing ref | Anthropic | `anthropic/claude-opus-4.6` | ⚠️ Pricing only, no call |
| Billing | Fallback pricing ref | Anthropic | `anthropic/claude-sonnet-4` | ⚠️ Pricing only, no call |
| Billing | Fallback pricing ref | OpenAI | `openai/gpt-oss-120b` | ⚠️ Pricing only, no call |

---

## Part 4 — Model Pricing

Prices sourced from `lib/storage/wallet.ts` fallback table (per 1M tokens, USD). Live pricing is fetched from gateway `/v1/models`. Gateway applies **30% markup** in CNY billing.

| Model | Input $/1M | Output $/1M | Notes |
|-------|-----------|------------|-------|
| `openai/gpt-5.5` | ~$10.00 | ~$30.00 | Flagship; live price from gateway |
| `openai/gpt-5-mini` | ~$1.00 | ~$4.00 | Listing workflow; live price from gateway |
| `openai/gpt-4.1-mini` | $0.40 | $1.60 | wallet.ts fallback |
| `openai/gpt-4o-mini` | $0.15 | $0.60 | wallet.ts fallback |
| `openai/gpt-5.4-mini` | $3.00 | $12.00 | wallet.ts fallback (legacy) |
| `anthropic/claude-sonnet-4.6` | $3.00 | $15.00 | wallet.ts fallback |
| `anthropic/claude-haiku-4.5` | $0.80 | $4.00 | wallet.ts fallback |
| `anthropic/claude-opus-4.6` | $5.00 | $25.00 | wallet.ts (no active call) |
| `google/gemini-2.5-flash-lite` | $0.10 | $0.40 | wallet.ts fallback |
| `google/gemini-2.5-pro-preview-06-05` | $1.25 | $5.00 | wallet.ts fallback |
| `deepseek/deepseek-v3.2` | $0.26 | $0.38 | wallet.ts fallback |
| `moonshotai/kimi-k2.5` | $0.45 | $2.20 | wallet.ts fallback |
| `google/gemini-2.5-flash-image` | Flat 1 CNY/image | — | `lib/image-studio/billing.ts` |
| `openai/gpt-5.5` (image plan) | ~$10.00 input + image tokens | ~$30.00 | Multimodal, estimated |
| **Rainforest API** | ~$0.005/request | — | External product data |
| **Vercel Blob** | ~$0.023/GB/mo | $0.10/GB transfer | Image/asset storage |
| **Stripe** | 2.9% + $0.30/txn | — | Payments |

> **Note on gpt-5.5 and gpt-5-mini pricing:** These are not in wallet.ts fallback. Prices are estimated from gateway live feed patterns and GPT-5 series public pricing tiers as of June 2026.

---

## Part 5 — Real Business Cost Estimates

### Chat Session (500 input + 1,000 output tokens)

| Tier | Model | Raw Cost | +30% Markup | In CNY |
|------|-------|----------|-------------|--------|
| Trial / Basic | `gpt-4o-mini` | $0.00075 | $0.00098 | ¥0.007 |
| Pro (default) | `gpt-5.5` | $0.035 | $0.0455 | ¥0.33 |
| Pro (user picks Claude) | `claude-sonnet-4.6` | $0.0165 | $0.0215 | ¥0.15 |
| Pro (user picks Gemini Flash) | `gemini-2.5-flash-lite` | $0.00045 | $0.00059 | ¥0.004 |

### Listing Generation (1 complete job: title + bullets + description + search terms)

| Step | Model | Est. Tokens In | Est. Tokens Out | Raw Cost |
|------|-------|---------------|----------------|----------|
| Search term builder | `gpt-4.1-mini` | 1,000 | 500 | $0.0012 |
| Relevance scorer | `gpt-4.1-mini` | 500 | 300 | $0.00068 |
| Semantic listing | `gpt-5-mini` | 3,000 | 4,000 | $0.019 |
| (Optional revision) | `gpt-5-mini` | 3,000 | 4,000 | +$0.019 |
| **Total (3 calls)** | | **4,500** | **4,800** | **~$0.021** |
| **Total (4 calls, revision)** | | **7,500** | **8,800** | **~$0.040** |

With 30% markup: **¥0.22 – ¥0.42 per listing job**

### Image Workflow (1 main + 4 scene images = 5 images)

| Step | Model | Billing | Cost |
|------|-------|---------|------|
| 5× Image Studio generations | `gemini-2.5-flash-image` | Flat 1 CNY/image | **¥5.00** |
| Reference image upload | Vercel Blob | ~$0.001 | Negligible |
| **Total** | | | **¥5.00 (~$0.69)** |

*If using image plans (`gpt-5.5` multimodal instead):*  
Estimated 2,000 input (incl. image tokens) + 500 output: ~$0.035/call × 2 = ~$0.07 raw → ¥0.65 with markup.

### Product Analysis (100 reviews + 10 competitors)

| Step | Provider | Unit Cost | Count | Total |
|------|----------|-----------|-------|-------|
| Competitor ASIN lookups | Rainforest API | $0.005/req | 10 | $0.05 |
| Product detail fetches | Rainforest API | $0.005/req | 10 | $0.05 |
| Review scraping (if via Rainforest) | Rainforest API | $0.005/req | ~10 pages | $0.05 |
| LLM analysis (if via Chat skill) | `gpt-5.5` | $0.035/session | N sessions | variable |
| **Minimum (data only)** | | | | **~$0.15** |

---

## Part 6 — Hidden & Infrastructure Costs

### Services Confirmed in Codebase

| Service | Purpose | Cost Model | File |
|---------|---------|------------|------|
| **Custom API Gateway** | All LLM/image routing | Pass-through + margins | `lib/ai/gateway-config.ts` |
| **Vercel AI Gateway** | Artifacts, auxiliary | Usage-based | `lib/ai/providers.ts` |
| **Rainforest API** | Amazon product data | Per-request credits | `lib/rainforest/client.ts` |
| **Vercel Blob** | Image / file storage | $0.023/GB/mo + $0.10/GB out | `lib/storage/blob-upload.ts` |
| **Stripe** | Payments & webhooks | 2.9% + $0.30/txn | `app/.../billing/checkout/route.ts` |
| **PostgreSQL** (Vercel/Neon) | App database | Usage-based | All routes |
| **Redis** (optional) | Rate limiting | Usage-based | `lib/ratelimit.ts` |
| **NextAuth** | Auth sessions | Free (self-hosted) | `app/(auth)/...` |
| **Open-Meteo** | Weather (demo tool) | Free | `lib/ai/tools/get-weather.ts` |

### Services NOT Found (not yet integrated)

| Service | Status |
|---------|--------|
| Pinecone / pgvector | Not integrated |
| Tavily / Firecrawl / Exa / SerpAPI | Not integrated |
| OpenRouter (direct) | Gateway provides this abstraction |
| Supabase | Not integrated |
| Upstash | Not integrated |

### Document Processing (Local, No API Cost)

| Format | Library | Limits |
|--------|---------|--------|
| DOCX | `mammoth` | 10 MB, 16,000 chars |
| XLSX | `xlsx` | 500 rows |
| CSV | `papaparse` | 500 rows |

> `lib/documents/extract-document.ts` is implemented but **not yet wired to any API route**.

---

## Part 7 — Pricing Simulation

### Model Assumptions

| User Type | Chat Model | Chat Tokens (in/out) |
|-----------|-----------|---------------------|
| Free | `gpt-4o-mini` | 500 / 1,000 |
| Pro | `gpt-5.5` | 800 / 1,500 |
| Agency | `gpt-5.5` | 1,500 / 3,000 |

### Free User (50 chat / 5 listing / 5 images per month)

| Feature | Count | Unit Cost | Monthly Cost |
|---------|-------|-----------|-------------|
| Chat (gpt-4o-mini) | 50 | $0.00075 | $0.04 |
| Listing (3-call pipeline) | 5 | $0.021 | $0.11 |
| Image Studio | 5 | ¥1.00 = $0.14 | $0.69 |
| Rainforest (per listing, ~3 calls) | 15 | $0.005 | $0.08 |
| **Platform raw cost** | | | **~$0.92/month** |
| **+ 30% markup** | | | **~$1.19/month** |

### Pro User (500 chat / 50 listing / 50 images per month)

| Feature | Count | Unit Cost | Monthly Cost |
|---------|-------|-----------|-------------|
| Chat (gpt-5.5) | 500 | $0.035 | $17.50 |
| Listing pipeline | 50 | $0.021 | $1.05 |
| Image Studio | 50 | $0.14 | $6.94 |
| Rainforest | 150 | $0.005 | $0.75 |
| Blob storage/transfer | — | ~$1.00 | $1.00 |
| **Platform raw cost** | | | **~$27.24/month** |
| **+ 30% markup** | | | **~$35.41/month** |

### Agency User (5,000 chat / 500 listing / 500 images per month)

| Feature | Count | Unit Cost | Monthly Cost |
|---------|-------|-----------|-------------|
| Chat (gpt-5.5) | 5,000 | $0.035 | $175.00 |
| Listing pipeline | 500 | $0.021 | $10.50 |
| Image Studio | 500 | $0.14 | $69.44 |
| Rainforest | 1,500 | $0.005 | $7.50 |
| Blob storage/transfer | — | ~$5.00 | $5.00 |
| **Platform raw cost** | | | **~$267.44/month** |
| **+ 30% markup** | | | **~$347.67/month** |

### Suggested Pricing Anchors (3–5× gross margin target)

| Plan | Raw Cost | Suggested Retail Price | Gross Margin |
|------|----------|----------------------|-------------|
| Free | $0.92 | $0 (loss leader) | -100% |
| Pro | $27.24 | $79–$99/month | 65–72% |
| Agency | $267.44 | $599–$799/month | 55–66% |

---

## Part 8 — Optimization Recommendations

### High-Cost Paths

| Path | Current Cost | Ranking |
|------|-------------|---------|
| Chat with `gpt-5.5` (pro default) | $0.035/session | 🔴 Highest per-call |
| Image plan generation (`gpt-5.5` multimodal) | ~$0.07/plan | 🔴 High |
| Image Studio (Gemini flash image) | ¥1/image flat | 🟡 Medium |
| Listing semantic pipeline | $0.021/job | 🟡 Medium |
| Search terms (gpt-4.1-mini) | $0.002/job | 🟢 Low |

### Model Substitution Opportunities

| Current Model | Drop-in Replacement | Est. Saving |
|--------------|---------------------|-------------|
| `openai/gpt-5.5` (chat) | `google/gemini-2.5-flash-lite` | ~97% ↓ (quality tradeoff) |
| `openai/gpt-5.5` (chat) | `anthropic/claude-haiku-4.5` | ~93% ↓ (mild quality tradeoff) |
| `openai/gpt-5.5` (chat) | `deepseek/deepseek-v3.2` | ~99% ↓ (RLHF gap risk) |
| `openai/gpt-5.5` (image plans) | `openai/gpt-5-image-mini` | ~50–70% ↓ |
| `openai/gpt-5-mini` (listing) | `openai/gpt-4.1-mini` | ~75% ↓ |
| `anthropic/claude-haiku-4.5` (artifacts) | `google/gemini-2.5-flash-lite` | ~88% ↓ |

### Structural Optimizations

| Optimization | Estimated Saving | Effort |
|-------------|-----------------|--------|
| **Tiered model routing by plan**: Free → gemini-flash-lite, Pro → gpt-5.5 only on demand | 40–60% on chat | Low |
| **Listing pipeline caching**: Cache identical ASIN+locale results for 7 days | 30–50% on listing | Medium |
| **Prompt compression**: Trim system prompts in listing pipeline (avg -20% input tokens) | 10–15% | Low |
| **Chunk billing efficiency**: Current 30% markup already ensures positive margin; can optimize reveal-chunk cadence | 5–10% | Low |
| **Rainforest caching**: Already DB-cached on save, extend TTL to 48h | 20–30% on product calls | Low |
| **Artifact model downgrade**: haiku-4.5 → gemini-2.5-flash-lite for text artifacts | 88% on artifact calls | Low |
| **Embedding + vector DB**: Pre-index product listings → reduce per-query LLM calls | 30–50% at scale | High |

### Projected Cost Reduction Scenarios

| Scenario | Change | Pro User Saving |
|----------|--------|----------------|
| **Conservative (30%)**: Add gemini-flash-lite as default for basic tasks | Free tier → flash-lite, artifacts → flash-lite | $8.17/mo |
| **Moderate (50%)**: Tiered routing + listing cache | + listing dedup 50% | $13.62/mo |
| **Aggressive (70%)**: Full smart routing, embedding search, cache | + all optimizations above | $19.07/mo |

---

## Summary: Cost Audit Findings

| Finding | Detail |
|---------|--------|
| **Most expensive feature** | Pro chat with gpt-5.5 ($17.50/mo for 500 sessions) |
| **Biggest quick win** | Artifact model: haiku-4.5 → gemini-flash-lite (-88% cost, minimal quality impact) |
| **Missing features** | Embedding, vector DB, Firecrawl/Tavily, document route — implement before scaling |
| **Pricing recommendation** | Pro at $99/mo achieves ~72% margin; Agency at $699/mo achieves ~66% margin |
| **Infrastructure gap** | No Rainforest cache invalidation strategy; stale data risk after 48h+ |
| **Billing architecture** | Credit system with 30% markup + CNY conversion is solid for China market; consider USD-native billing for global |
