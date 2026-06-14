# Credit System V2 — Migration Audit

**Date:** June 15, 2026  
**Status:** Pre-implementation audit — do NOT begin coding until phases are approved  
**Scope:** Full billing system replacement with Credit System V2

---

## Table of Contents

1. [Current Architecture Map](#1-current-architecture-map)
2. [All Affected Files](#2-all-affected-files)
3. [Detailed Current State](#3-detailed-current-state)
4. [Migration Plan — 8 Phases](#4-migration-plan)
5. [Risks & Mitigations](#5-risks--mitigations)
6. [Missing Infrastructure](#6-missing-infrastructure)
7. [Database Schema Changes](#7-database-schema-changes)
8. [API Changes Required](#8-api-changes-required)
9. [UI Components Affected](#9-ui-components-affected)

---

## 1. Current Architecture Map

### 1.1 Billing Mode Decision Tree

```
Request arrives at /api/chat/send (or image-generate / reveal-next)
         │
         ▼
checkEntitlementOrThrow(userId)
         │
         ├─► isBypassBilling=true     ──► billingMode: "bypass"
         │                                 No charge ever. All models.
         │
         ├─► user.companyId exists    ──► billingMode: "credit"
         │   (company member)              creditTarget: "company"
         │                                 Deduct from Company.balance (CNY)
         │
         ├─► active UserPlan found    ──► billingMode: "quota"
         │   (trial / basic / pro)         requestUsed++ with messageLimit guard
         │                                 If creditsEnabled AND balance <= 0 → BLOCK
         │
         ├─► user.balance > 0         ──► billingMode: "credit"
         │   (credit_500 top-up only)      creditTarget: "user"
         │                                 Deduct from User.balance (CNY)
         │
         └─► else                     ──► BillingError: PLAN_REQUIRED
```

### 1.2 Per-Request Cost Flow

```
Chat message sent
    │
    ├── createPendingUsage()        → usage_ledger INSERT (status=pending)
    │
    ├── streamChatCompletion()      → provider call via API gateway
    │
    ├── stream ends → tokens known
    │
    ├── computeCreditChargeCny()    → providerCostUsd × 7.2 × 1.3
    │
    └── commitUsage()
            ├─ bypass: mark committed, no deduction
            ├─ credit: mark committed, UPDATE balance -= charge (GREATEST(0,…))
            └─ quota:  UPDATE requestUsed+1 WHERE < limit (conditional), UPDATE balance-=cost
```

### 1.3 Current Balance Representation

- **Unit:** Raw CNY (Chinese Yuan)
- **Stored as:** `Float` in Prisma (`auth_users.balance`, `companies.balance`)
- **Default at signup:** `1.0 CNY` (gives minimal credit-mode access)
- **Top-up increment:** `500 CNY` per `credit_500` Stripe purchase
- **Image:** flat `1 CNY` per image (not token-based)
- **Listing / search terms / products:** **no billing** (free for all authenticated users)

### 1.4 Current Model System (8 picker models)

| Raw Model ID | Tier | Available To |
|---|---|---|
| `openai/gpt-4o-mini` | Trial | trial, basic |
| `google/gemini-2.5-flash-lite` | Trial | trial, basic |
| `openai/gpt-5.5` | Pro | pro, credit, bypass |
| `anthropic/claude-sonnet-4.6` | Pro | pro, credit, bypass |
| `anthropic/claude-haiku-4.5` | Pro | pro, credit, bypass |
| `google/gemini-2.5-pro-preview-06-05` | Pro | pro, credit, bypass |
| `deepseek/deepseek-v3.2` | Pro | pro, credit, bypass |
| `moonshotai/kimi-k2.5` | Pro | pro, credit, bypass |

Raw model IDs are currently exposed to users in the model picker UI.

---

## 2. All Affected Files

### 2.1 Core Billing Engine (replace / rewrite)

| File | Current Role | V2 Action |
|---|---|---|
| `lib/storage/wallet.ts` | USD→CNY cost computation, live pricing | Extend: add `creditMultiplier`, `costToCredits()`, per-tier min/max caps |
| `lib/services/entitlement.ts` | Billing mode + entitlement check | Extend: add pre-auth balance check per model tier |
| `lib/services/usage.ts` | Pending/commit usage ledger | Extend: support `credits` unit alongside `cost` |
| `lib/image-studio/billing.ts` | Flat 1 CNY image charge | Replace: flat 2 Credits per image |
| `lib/plans.config.ts` | Subscription plan limits | Deprecate quota concept, replace with credit-only model |
| **`lib/billing/credit-engine.ts`** | **Does not exist** | **CREATE: CreditPricingRegistry, costToCredits, assertEnoughCredits, chargeCredits, recordUsageEvent** |
| **`config/credits.ts`** | **Does not exist** | **CREATE: CREDIT_MULTIPLIER, per-tier min/max, task pricing registry** |
| **`config/models/tiers.ts`** | **Does not exist** | **CREATE: Fast/Smart/Best → model ID mapping** |

### 2.2 API Routes (billing enforcement)

| File | Current Billing | V2 Change |
|---|---|---|
| `app/(chat)/api/chat/send/route.ts` | `computeCreditChargeCny` → deduct CNY | Replace with `chargeCredits(tier, actualCostCny)` with min/max caps |
| `app/(chat)/api/chat/reveal-next/route.ts` | Same pattern as send | Same replacement |
| `app/(chat)/api/chat/[id]/generate/route.ts` | Flat 1 CNY image | Flat 2 Credits |
| `app/(chat)/api/image-plans/[id]/generate/route.ts` | `computeCreditChargeCny` token-based | Flat 3 Credits |
| `app/(chat)/api/queue/jobs/[id]/transition/route.ts` | **No billing** | **ADD: charge 1–2 Credits based on task type** |
| `app/(chat)/api/products/lookup/route.ts` | **No billing** | **ADD: charge 0.5 Credits** |
| `app/(chat)/api/products/route.ts` | **No billing** | **ADD: charge 0.5 Credits on save** |
| `app/(chat)/api/gw/billing/checkout/route.ts` | `credit_500` only | Replace with new package catalog |
| `app/(chat)/api/gw/billing/webhook/stripe/route.ts` | `balance += 500` | Replace with `balance += package.credits` |
| `app/(chat)/api/gw/auth/me/route.ts` | Returns raw CNY balance | Return `credits` (= balance in V2 units) |
| `app/(chat)/api/gw/account/summary/route.ts` | Returns plan + usage | Update to return credit balance |
| `app/(chat)/api/gw/usage/recent/route.ts` | Returns ledger (cost in CNY) | Surface `creditsCharged` column |

### 2.3 Model Configuration

| File | Current Role | V2 Change |
|---|---|---|
| `lib/ai/model-catalog.ts` | 8-model catalog + plan pools | Add tier labels Fast/Smart/Best; remove from UI picker |
| `config/models/chat.ts` | Per-plan model routing | Replace with tier→modelId mapping |
| `config/models/workflow.ts` | Listing pipeline models | No change to model IDs, only billing |
| `lib/plans.config.ts` | Subscription config | Partial: keep for legacy quota users; deprecate model lists |

### 2.4 Billing Infrastructure

| File | V2 Change |
|---|---|
| `lib/billing/fulfill.ts` | Replace `credit_500 → balance += 500` with `package.credits → balance += package.credits` |
| `lib/billing/prices.ts` | Add new Stripe price IDs for each package |
| `prisma/schema.prisma` | Add `credits` field; rename or deprecate raw `balance`; add `CreditPackage` table |

### 2.5 UI Components

| File | V2 Change |
|---|---|
| `app/(chat)/account/page.tsx` | Replace CNY balance display with Credits |
| `app/(portal)/pricing/page.tsx` | Replace 3-plan pricing with credit package cards |
| `components/purchase-plan-button.tsx` | Generalize to support package-based checkout |
| Chat model picker (in `components/multimodal-input.tsx`) | Replace raw model names with Fast / Smart / Best labels |
| **New: `components/insufficient-credits-modal.tsx`** | Pre-auth block UI when balance < minimum |

### 2.6 Localization

| File | Changes |
|---|---|
| `lib/i18n/en.ts` | Add credit package strings; replace `balance` → `credits`; add min-balance error messages |
| `lib/i18n/zh.ts` | Same |

### 2.7 Tests

| File | V2 Change |
|---|---|
| `tests/unit/billing.test.ts` | Update for credit unit; add min/max cap tests |
| `tests/unit/image-studio-billing.test.ts` | Update flat charge to 2 credits |
| **New: `tests/unit/credit-engine.test.ts`** | Full CreditEngine unit tests |

---

## 3. Detailed Current State

### 3.1 Billing Entry Points (exhaustive)

| Entry Point | File | Line(s) | Billing Type |
|---|---|---|---|
| Chat message | `api/chat/send/route.ts` | ~305, ~478 | `createPendingUsage` + `commitUsage` |
| Chat reveal chunk | `api/chat/reveal-next/route.ts` | ~87, ~193 | Same |
| Image Studio generate | `api/chat/[id]/generate/route.ts` | ~98 | `recordImageGenerateUsage` (flat 1 CNY) |
| Image plan generate | `api/image-plans/[id]/generate/route.ts` | ~93 | `commitUsage` token-based |
| Listing queue job | `api/queue/jobs/[id]/transition/route.ts` | — | **None (unmetered)** |
| Product lookup | `api/products/lookup/route.ts` | — | **None (unmetered)** |
| Product save | `api/products/route.ts` | — | **None (unmetered)** |
| Company balance adjust | `api/platform/companies/[id]/balance/route.ts` | ~31 | Admin-only direct DB write |

### 3.2 Model Selection Logic (current)

```
chat/send route:
  1. req.body.modelId (user-selected)
  2. If quota mode → isModelAllowed(planId, modelId) → 403 if denied
  3. If credit/bypass → all models allowed
  4. Workflow routes (listing, image-plans) → hardcoded model in config/models/workflow.ts
```

### 3.3 Pricing Logic (current)

```
computeCreditChargeCny(modelId, promptTokens, completionTokens):
  1. getModelPricing() → live from gateway /v1/models or fallback map
  2. usd = (promptTokens/1000 × inputPrice) + (completionTokens/1000 × outputPrice)
  3. cny = usd × 7.2 × 1.3
  4. Round to 6 decimal places
  5. Return CNY float

Image: hardcoded IMAGE_GENERATE_CREDIT_CNY = 1
Image plans: same as chat
Listing/products: 0 (not billed)
```

### 3.4 Wallet Logic (current)

```
User.balance (Float, CNY)
  - Default: 1.0 on signup
  - Top-up: +500 CNY per credit_500 Stripe purchase
  - Deduction: GREATEST(0, balance - charge) — no overdraft, no failure on zero

Company.balance (Float, CNY)
  - Admin-adjusted
  - Member per-limit: User.companyCreditLimit (cumulative ledger spend check)

Pre-flight check:
  - balance < 0.01 CNY → 402 INSUFFICIENT_BALANCE
  - No per-model minimum check
```

### 3.5 Existing Usage Tracking

```
usage_ledger table:
  - operationType: "chat_request" | "chat_continue" | "image_generate" | "image_plan_generation"
  - cost: Float (CNY in credit mode; USD in quota mode — inconsistent)
  - promptTokens, completionTokens, outputDelta
  - status: "pending" | "committed" | "failed"
  - idempotencyKey (UNIQUE)
  - metadata: JSON (includes modelId)
  - companyId (nullable, for company billing)
```

### 3.6 Current Checkout Packages

| Stripe Product | Code | Amount | What it does |
|---|---|---|---|
| Trial Day Pass | `trial_1d` | ¥8/day | Creates `UserPlan`, 20 msgs/day |
| Basic Monthly | `basic` | ¥29/mo | Creates `UserPlan`, 500 msgs/mo |
| Pro Monthly | `pro` | ¥99/mo | Creates `UserPlan`, 2000 msgs/mo |
| Credit Top-up | `credit_500` | Variable | `User.balance += 500 CNY` |

### 3.7 Hardcoded Values to Replace

| Value | Location | V2 Replacement |
|---|---|---|
| `CREDIT_USD_TO_CNY_RATE = 7.2` | `lib/storage/wallet.ts:12` | Keep (infrastructure, not user-facing) |
| `CREDIT_MARKUP = 1.3` | `lib/storage/wallet.ts:15` | Keep for cost compute; add `CREDIT_MULTIPLIER = 2.2` |
| `IMAGE_GENERATE_CREDIT_CNY = 1` | `lib/image-studio/billing.ts:8` | Move to `config/credits.ts`: `IMAGE_GENERATE_CREDITS = 2` |
| `balance: { increment: 500 }` | `lib/billing/fulfill.ts:99` | Replace with `package.creditsGranted` from DB/config |
| `balance: 1.0` (default) | `prisma/schema.prisma` | Remove gifted balance; new users start at `0` credits, get small welcome grant |
| Pre-flight `< 0.01` CNY | `chat/send/route.ts` | Replace with per-tier minimum: Fast=1, Smart=2, Best=5 credits |
| `softCreditCap: 100/500` | `lib/plans.config.ts` | Remove (unused, never enforced) |
| `hardCreditCap: 200/1000` | `lib/plans.config.ts` | Remove (unused, never enforced) |
| `credit_500` planCode | Multiple files | Replace with `credit_package_{sku}` dynamic plan codes |

---

## 4. Migration Plan

### Phase 1 — Billing Engine

**Goal:** Create `lib/billing/credit-engine.ts` as the single source of truth for all billing logic.

**Create `config/credits.ts`:**

```typescript
// Credit System V2 configuration — all billing constants live here

export const CREDIT_MULTIPLIER = 2.2; // costCny × 2.2 = credits charged

// Per-tier minimum charge (credits)
export const CHAT_MIN_CREDITS = {
  fast:  0.1,
  smart: 0.2,
  best:  0.8,
} as const;

// Per-tier maximum charge protection (credits)
export const CHAT_MAX_CREDITS = {
  fast:  1,
  smart: 3,
  best:  10,
} as const;

// Pre-authorization minimum balance (credits)
export const CHAT_PREAUTH_CREDITS = {
  fast:  1,
  smart: 2,
  best:  5,
} as const;

// Task fixed pricing (credits)
export const TASK_CREDITS: Record<string, number> = {
  search_terms:             1,
  listing:                  1,
  search_terms_and_listing: 2,
  product_lookup:           0.5,
  competitor_analysis:      2,
  review_analysis:          2,
  image_generate:           2,
  image_edit:               2,
  image_plan:               3,
};

// Credit package catalog (must match Stripe price IDs)
export const CREDIT_PACKAGES = [
  { sku: "credits_10",    rmb: 10,    credits: 10   },
  { sku: "credits_100",   rmb: 100,   credits: 110  },
  { sku: "credits_500",   rmb: 500,   credits: 575  },
  { sku: "credits_1000",  rmb: 1000,  credits: 1200 },
  { sku: "credits_3000",  rmb: 3000,  credits: 3600 },
  { sku: "credits_5000",  rmb: 5000,  credits: 6200 },
  { sku: "credits_10000", rmb: 10000, credits: 13000},
] as const;
```

**Create `config/models/tiers.ts`:**

```typescript
// User-facing model tiers — users never see raw model IDs

export type ModelTier = "fast" | "smart" | "best";

export const MODEL_TIER_CONFIG: Record<ModelTier, {
  label: string;
  description: { zh: string; en: string };
  backendModelId: string;
  preauthCredits: number;
}> = {
  fast: {
    label: "Fast",
    description: { zh: "快速响应，适合简单任务", en: "Quick responses for simple tasks" },
    backendModelId: "deepseek/deepseek-v3.2",
    preauthCredits: 1,
  },
  smart: {
    label: "Smart",
    description: { zh: "内容生成，适合日常使用", en: "Content generation for daily work" },
    backendModelId: "openai/gpt-5-mini",
    preauthCredits: 2,
  },
  best: {
    label: "Best",
    description: { zh: "深度分析与高级生成", en: "Complex reasoning and premium generation" },
    backendModelId: "openai/gpt-5.5",
    preauthCredits: 5,
  },
};

export function getTierForModelId(modelId: string): ModelTier | null {
  for (const [tier, config] of Object.entries(MODEL_TIER_CONFIG)) {
    if (config.backendModelId === modelId) return tier as ModelTier;
  }
  return null;
}
```

**Create `lib/billing/credit-engine.ts`:**

```typescript
// CreditEngine — single entry point for all billing operations

export class CreditPricingRegistry { /* see config/credits.ts */ }

export async function costToCredits(costCny: number): Promise<number>
  // credits = costCny × CREDIT_MULTIPLIER

export async function assertEnoughCredits(userId: string, requiredCredits: number): Promise<void>
  // throws BillingError("INSUFFICIENT_BALANCE") if balance < requiredCredits

export async function chargeCreditsForChat(params: {
  userId: string;
  tier: ModelTier;
  actualCostCny: number;
  // Applies formula: charge = min(max[tier], max(min[tier], costToCredits(actualCostCny)))
}): Promise<number> // returns final credits charged

export async function chargeCreditsForTask(params: {
  userId: string;
  taskType: keyof typeof TASK_CREDITS;
}): Promise<number> // returns fixed credits from TASK_CREDITS registry

export async function recordUsageEvent(params: {
  userId: string;
  operationType: string;
  creditsCharged: number;
  metadata?: Record<string, unknown>;
}): Promise<void>
```

**Deliverable:** New files only. No existing code changes in Phase 1.

---

### Phase 2 — Wallet & Ledger

**Goal:** Update DB schema and low-level wallet to support credits as the native unit.

**Schema changes:**

```sql
-- Add credits column to users (V2 balance in credits, 1 credit ≈ 1 RMB)
ALTER TABLE "auth_users" ADD COLUMN "credits" FLOAT NOT NULL DEFAULT 0;

-- Keep old balance column for historical records (DO NOT DROP in Phase 2)

-- Add credits granted to usage ledger
ALTER TABLE "usage_ledger" ADD COLUMN "creditsCharged" FLOAT;

-- Add credit package table
CREATE TABLE "credit_packages" (
  "sku"       TEXT PRIMARY KEY,
  "rmb"       INT  NOT NULL,
  "credits"   INT  NOT NULL,
  "active"    BOOLEAN NOT NULL DEFAULT TRUE,
  "stripePriceId" TEXT
);

-- Seed initial packages
INSERT INTO "credit_packages" VALUES
  ('credits_10',    10,    10,    true, NULL),
  ('credits_100',   100,   110,   true, NULL),
  ('credits_500',   500,   575,   true, NULL),
  ('credits_1000',  1000,  1200,  true, NULL),
  ('credits_3000',  3000,  3600,  true, NULL),
  ('credits_5000',  5000,  6200,  true, NULL),
  ('credits_10000', 10000, 13000, true, NULL);

-- Company pool also migrates
ALTER TABLE "companies" ADD COLUMN "credits" FLOAT NOT NULL DEFAULT 0;
```

**Prisma schema additions:**

```prisma
model User {
  credits  Float  @default(0)  // V2: credit balance (1 credit ≈ 1 RMB)
  balance  Float  @default(1)  // V1: legacy CNY balance (keep for migration period)
}

model CreditPackage {
  sku            String  @id
  rmb            Int
  credits        Int
  active         Boolean @default(true)
  stripePriceId  String?
}

model UsageLedger {
  creditsCharged Float?  // V2: credits deducted for this event
  // existing fields unchanged
}
```

**`commitUsage` extension:** Add `creditsCharged` parameter; deduct from `auth_users.credits` instead of `auth_users.balance` when V2 mode is active.

**Migration safety:**
- Run schema migration with `balance` column kept
- No data migration of old balance → credits yet (Phase 8)
- Dual-write: V2 users deduct from `credits`; legacy users deduct from `balance` until cutover

---

### Phase 3 — Chat Migration

**Goal:** Replace raw CNY cost charge in chat with credit-capped charge.

**Files to change:**

1. **`app/(chat)/api/chat/send/route.ts`**
   - Remove: `computeCreditChargeCny()` → raw CNY deduction
   - Add: `chargeCreditsForChat({ userId, tier, actualCostCny })` from credit-engine
   - Add: `assertEnoughCredits(userId, CHAT_PREAUTH_CREDITS[tier])` before streaming starts
   - Replace: model ID resolution from 8-model picker → tier→backendModelId lookup
   - Keep: `billingMode` bypass/credit/quota distinction (backward compat for quota users)

2. **`app/(chat)/api/chat/reveal-next/route.ts`**
   - Same pattern as send; use `chargeCreditsForChat` with tier derived from stored `modelId`

3. **`components/multimodal-input.tsx`** (model picker)
   - Replace 8 raw model IDs with 3 tier labels: Fast / Smart / Best
   - Emit `tier` to chat state instead of `modelId`

4. **`app/(chat)/api/chat/send/route.ts`** model routing:
   - Accept `tier: "fast" | "smart" | "best"` instead of `modelId` from client
   - Resolve `backendModelId = MODEL_TIER_CONFIG[tier].backendModelId` server-side
   - Never expose backend model ID to client

**New pre-auth flow:**

```
User selects tier (Fast/Smart/Best)
  → client reads current balance from /api/gw/auth/me
  → if balance < CHAT_PREAUTH_CREDITS[tier]: block, show InsufficientCreditsModal
  → else: allow send
```

**Charge formula (server-side):**

```typescript
const actualCostCny = await computeCreditChargeCny(backendModelId, promptTokens, completionTokens);
const rawCredits = actualCostCny * CREDIT_MULTIPLIER;
const charge = Math.min(
  CHAT_MAX_CREDITS[tier],
  Math.max(CHAT_MIN_CREDITS[tier], rawCredits)
);
```

---

### Phase 4 — Task Migration

**Goal:** Add billing to listing pipeline, product lookups, and image workflows using fixed credit prices.

**Files to change:**

1. **`app/(chat)/api/queue/jobs/[id]/transition/route.ts`**
   - On event `"generate"` with `targets.listing && targets.searchTerms`: charge 2 credits
   - On event `"generate"` with `targets.listing` only: charge 1 credit
   - On event `"generate"` with `targets.searchTerms` only: charge 1 credit
   - Pre-check: `assertEnoughCredits` before triggering pipeline
   - Use `chargeCreditsForTask({ taskType: "search_terms_and_listing" })`

2. **`app/(chat)/api/products/lookup/route.ts`**
   - Add: `chargeCreditsForTask({ taskType: "product_lookup" })` before Rainforest call
   - Add: pre-check balance ≥ 0.5 credits

3. **`app/(chat)/api/products/route.ts`** (save product)
   - Add: `chargeCreditsForTask({ taskType: "product_lookup" })` for new products only
   - Skip: if product already in DB (cache hit)

4. **`app/(chat)/api/chat/[id]/generate/route.ts`** (Image Studio)
   - Replace: flat `IMAGE_GENERATE_CREDIT_CNY = 1` → `TASK_CREDITS.image_generate = 2`

5. **`app/(chat)/api/image-plans/[id]/generate/route.ts`**
   - Replace: token-based `computeCreditChargeCny` → flat `TASK_CREDITS.image_plan = 3`

**New `operationType` values for ledger:**

```typescript
type OperationType =
  | "chat_request"
  | "chat_continue"
  | "image_generate"         // was 1 CNY flat, now 2 credits
  | "image_plan_generation"  // was token-based, now 3 credits flat
  | "listing_generation"     // NEW
  | "search_term_generation" // NEW
  | "product_lookup"         // NEW
```

---

### Phase 5 — Checkout Packages

**Goal:** Replace single `credit_500` with 7 configurable credit packages.

**Stripe setup required:**

Create 7 Stripe price objects (one-time payments in RMB):
- `STRIPE_PRICE_CREDITS_10` → ¥10
- `STRIPE_PRICE_CREDITS_100` → ¥100
- `STRIPE_PRICE_CREDITS_500` → ¥500
- `STRIPE_PRICE_CREDITS_1000` → ¥1000
- `STRIPE_PRICE_CREDITS_3000` → ¥3000
- `STRIPE_PRICE_CREDITS_5000` → ¥5000
- `STRIPE_PRICE_CREDITS_10000` → ¥10000

**Files to change:**

1. **`lib/billing/prices.ts`**
   - Remove: `STRIPE_PRICE_CREDIT_500`
   - Add: `getCreditPackagePriceId(sku: string): string` — looks up env var by sku

2. **`lib/billing/fulfill.ts`**
   - Remove: `if (order.plan.code === "credit_500") { balance += 500 }`
   - Replace with: `const pkg = await prisma.creditPackage.findUnique({ where: { sku: order.planCode } }); user.credits += pkg.credits;`

3. **`app/(chat)/api/gw/billing/checkout/route.ts`**
   - Accept `sku` instead of `planCode` for credit purchases
   - Look up `CreditPackage` from DB, resolve Stripe price ID
   - Include `creditsGranted` in Stripe metadata for webhook verification

4. **`prisma/seed.ts`**
   - Add credit package seed data
   - Remove `credit_500` plan entry (or keep for legacy)

5. **`.env.example`**
   - Remove: `STRIPE_PRICE_CREDIT_500`
   - Add: `STRIPE_PRICE_CREDITS_{sku}` for all 7 packages

**Webhook update:**

```typescript
// stripe webhook: checkout.session.completed
if (order.planCode.startsWith("credits_")) {
  const pkg = CREDIT_PACKAGES.find(p => p.sku === order.planCode);
  await tx.user.update({
    where: { id: order.userId },
    data: { credits: { increment: pkg.credits } }
  });
}
```

---

### Phase 6 — UI Migration

**Goal:** Update all user-facing billing UI to display Credits instead of CNY.

**Changes:**

1. **`app/(chat)/account/page.tsx`**
   - Replace: `User.balance (CNY)` display → `User.credits` display
   - Label: "Credits" not "余额" or raw CNY
   - Add: credit history section (ledger `creditsCharged` column)

2. **`app/(portal)/pricing/page.tsx`**
   - Replace: 3-plan subscription cards → 7 credit package cards
   - Show: package RMB price + credits granted + bonus credits highlighted
   - Remove: trial/basic/pro plan purchase buttons (or move to separate "subscription" section)

3. **`components/purchase-plan-button.tsx`**
   - Generalize: accept `sku` param for credit packages
   - Keep: plan subscription flow separate if subscriptions are retained

4. **`components/multimodal-input.tsx`** (model picker)
   - Replace model ID list with tier selector: Fast / Smart / Best
   - Show: per-tier pre-auth credit requirement badge
   - Show: estimated credit cost range per tier

5. **New: `components/insufficient-credits-modal.tsx`**
   - Triggered when: balance < CHAT_PREAUTH_CREDITS[tier]
   - Shows: current balance, required balance, top-up CTA
   - Links to: pricing/packages page

6. **`lib/i18n/en.ts` + `lib/i18n/zh.ts`**
   - Add keys: `credits.balance`, `credits.topUp`, `credits.package.*`, `credits.tier.*`
   - Update: `errors.insufficientBalance` to mention credits
   - Add: `billing.creditMultiplier`, `billing.minCharge`, `billing.maxCharge`

---

### Phase 7 — Review

**Goal:** Audit before any production deployment.

**Checklist:**

- [ ] All `computeCreditChargeCny` call sites migrated to `chargeCreditsForChat`
- [ ] All hardcoded `IMAGE_GENERATE_CREDIT_CNY = 1` removed
- [ ] All `balance += 500` removed; replaced with dynamic `credits += pkg.credits`
- [ ] All `balance < 0.01` pre-flight checks replaced with per-tier minimums
- [ ] Listing queue and product routes have billing gates
- [ ] Raw model IDs no longer sent from or to client
- [ ] CreditPricingRegistry covers all task types
- [ ] Stripe price IDs set for all 7 packages in production `.env`
- [ ] `softCreditCap` / `hardCreditCap` removed from `plans.config.ts`
- [ ] Usage ledger stores `creditsCharged` for all events
- [ ] All unit tests pass
- [ ] Migration script verified on staging DB

---

### Phase 8 — Apply

**Goal:** Data migration + cutover for existing users.

**Steps:**

1. **Balance migration script:**
   ```sql
   -- Convert existing CNY balance to Credits (1 CNY = 1 Credit in V2)
   UPDATE "auth_users" SET "credits" = "balance" WHERE "balance" > 1.0;
   -- Reset gifted default balance
   UPDATE "auth_users" SET "credits" = 5 WHERE "balance" = 1.0 AND "credits" = 0;
   ```
   - Users with `balance = 1.0` (default signup) get 5 welcome Credits
   - Users with `balance > 1.0` (paid top-up) get 1:1 credit conversion

2. **Company pool migration:**
   ```sql
   UPDATE "companies" SET "credits" = "balance";
   ```

3. **Feature flag cutover:**
   - Add `ENABLE_CREDIT_V2=true` env flag
   - Route through V2 engine when flag is set
   - Monitor: ledger anomalies, double-charge, zero-charge for 24h before full rollout

4. **Deprecation (after 30 days stable):**
   - Drop `auth_users.balance` column
   - Drop `companies.balance` column (replace with `credits`)
   - Archive old `credit_500` plan from DB

---

## 5. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **Double-charge during migration** — old CNY path and new credits path both active | HIGH | Feature flag; per-user V2 opt-in before full cutover |
| **Listing/product routes newly billable** — existing users charged for previously free operations | HIGH | Announce before Phase 4; consider grandfathering window |
| **`GREATEST(0, balance - charge)` anti-pattern** — overdraft silently allowed | MEDIUM | V2 must use `assertEnoughCredits` before every operation; add DB constraint: `credits >= 0` |
| **Rainforest `creditsUsed` name collision** — external API also returns "credits" | LOW | Rename internal field to `rainforestCreditsUsed` in product schema |
| **Quota-mode users still on old system** — active Basic/Pro subscribers mid-billing-cycle | MEDIUM | Keep `billingMode: "quota"` path active; migrate on plan expiry |
| **Pre-auth race condition** — user has enough credits at check, spends before commit | LOW | `commitUsage` uses `GREATEST(0, credits - charge)` + negative balance alert; acceptable UX tradeoff |
| **Stripe price ID drift** — 7 new price IDs require production Stripe config before webhook goes live | HIGH | Create all Stripe prices in Phase 5 before any UI or webhook changes |
| **Balance → Credits unit mismatch in existing ledger** — `cost` column stores mixed CNY/USD | MEDIUM | Add `creditsCharged` as new column; never rewrite `cost` |
| **`image_generate` billing errors swallowed** — current code logs and continues on error | MEDIUM | Phase 4: make billing failure return 500, not 201 |
| **Company member limits** — `companyCreditLimit` currently in CNY, needs Credits unit | MEDIUM | Migrate in Phase 8; add `companyCreditLimitV2` column in Phase 2 |

---

## 6. Missing Infrastructure

| Item | Required For | Effort |
|---|---|---|
| **`lib/billing/credit-engine.ts`** | All phases | Medium — new file |
| **`config/credits.ts`** | Phase 1 | Small — constants only |
| **`config/models/tiers.ts`** | Phase 3 | Small — config file |
| **`CreditPackage` DB table** | Phase 2 | Small — Prisma migration |
| **`credits` column on `auth_users`** | Phase 2 | Small — Prisma migration |
| **`creditsCharged` column on `usage_ledger`** | Phase 2 | Small — Prisma migration |
| **7 Stripe price IDs in production** | Phase 5 | External — requires Stripe admin access |
| **`components/insufficient-credits-modal.tsx`** | Phase 6 | Small — new component |
| **Feature flag system** (`ENABLE_CREDIT_V2`) | Phase 8 | Small — env var + conditional |
| **Balance migration script** | Phase 8 | Small — SQL script |
| **Monitoring: negative credits alert** | Phase 8 | Medium — alerting infra |
| **Admin panel: manual credit grant** | Post-launch | Medium — not blocking |

---

## 7. Database Schema Changes

### 7.1 New Table: `credit_packages`

```prisma
model CreditPackage {
  sku          String  @id
  rmb          Int
  credits      Int
  bonus        Int     @default(0)  // = credits - rmb (display only)
  active       Boolean @default(true)
  stripePriceId String?
  createdAt    DateTime @default(now())
}
```

### 7.2 Modified: `auth_users`

```prisma
model User {
  // NEW
  credits              Float  @default(0)
  // KEEP (migration period)
  balance              Float  @default(1.0)
  // NEW (company credit limit in Credits unit)
  companyCreditLimitV2 Float?
  // Existing fields unchanged...
}
```

### 7.3 Modified: `companies`

```prisma
model Company {
  credits  Float  @default(0)  // NEW
  balance  Float  @default(0)  // KEEP until Phase 8 cutover
}
```

### 7.4 Modified: `usage_ledger`

```prisma
model UsageLedger {
  creditsCharged Float?  // NEW: credits deducted (V2 only)
  // cost field kept for backward compat (stores CNY/USD per billing mode)
}
```

### 7.5 Modified: `orders`

```prisma
model Order {
  creditsGranted Int?  // NEW: credits from the package at time of purchase
}
```

### 7.6 No Changes Required

- `plans` table — kept for legacy quota users
- `user_plans` table — kept for legacy quota users
- `processed_webhook_events` table — no change
- `companies_members` — no change (use `companyCreditLimitV2` on User)

---

## 8. API Changes Required

### 8.1 Modified Endpoints

| Endpoint | Change |
|---|---|
| `POST /api/chat/send` | Accept `tier` instead of `modelId`; return `creditsCharged` in stream event |
| `POST /api/chat/reveal-next` | Same |
| `POST /api/chat/[id]/generate` | Charge 2 credits (flat) |
| `POST /api/image-plans/[id]/generate` | Charge 3 credits (flat) |
| `POST /api/queue/jobs/[id]/transition` | Add billing gate + charge |
| `POST /api/products/lookup` | Add 0.5 credit charge |
| `POST /api/products` | Add 0.5 credit charge on ASIN save |
| `GET /api/gw/auth/me` | Return `credits` field (remove or alias `balance`) |
| `GET /api/gw/account/summary` | Return `credits`, credit history |
| `GET /api/gw/usage/recent` | Return `creditsCharged` per ledger entry |
| `POST /api/gw/billing/checkout` | Accept `sku` param; look up `CreditPackage` |

### 8.2 New Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/gw/billing/packages` | Return active `CreditPackage` list for pricing UI |
| `GET /api/gw/billing/balance` | Lightweight balance check for pre-auth (no full user load) |

### 8.3 Response Shape Changes

```typescript
// GET /api/gw/auth/me — V2 response
{
  id: string;
  email: string;
  credits: number;        // NEW: V2 balance
  balance?: number;       // DEPRECATED: remove after Phase 8
  tier: "fast"|"smart"|"best";  // NEW: default tier
  billingMode: "bypass" | "credit" | "quota";
}

// Stream event in chat — V2 addition
{ type: "data-credits", creditsCharged: number }
```

---

## 9. UI Components Affected

| Component | Change Type | Description |
|---|---|---|
| `components/multimodal-input.tsx` | Rewrite model picker | Replace 8 model IDs with Fast/Smart/Best tier selector |
| `components/purchase-plan-button.tsx` | Extend | Support `sku` param for credit packages |
| `app/(chat)/account/page.tsx` | Rewrite billing section | Credits balance, package history, per-operation ledger |
| `app/(portal)/pricing/page.tsx` | Rewrite | 7 credit package cards; highlight bonus credits |
| `app/(portal)/billing/success/page.tsx` | Update copy | Reference credits granted, not plan name |
| `app/(portal)/orders/page.tsx` | Update | Show `creditsGranted` per order |
| **NEW** `components/insufficient-credits-modal.tsx` | Create | Pre-auth block with top-up CTA |
| **NEW** `components/credit-balance-badge.tsx` | Create | Live credit balance in header/sidebar |
| `components/chat.tsx` | Minor | Pass `tier` instead of `modelId` to send request |
| `components/sidebar-main-nav.tsx` | Minor | Replace CNY balance display with Credits badge |

---

## Summary: Current vs. V2 Side-by-Side

| Dimension | Current V1 | Target V2 |
|---|---|---|
| **Unit** | Raw CNY float | Credits (1 Credit ≈ 1 RMB) |
| **Chat billing** | `costUSD × 7.2 × 1.3` no caps | `costCNY × 2.2`, capped per tier |
| **Pre-auth check** | `balance < 0.01 CNY` | Per-tier minimum: Fast=1, Smart=2, Best=5 |
| **Model selection** | 8 raw model IDs in picker | 3 tiers: Fast/Smart/Best |
| **Listing billing** | Free (unmetered) | 1–2 Credits fixed |
| **Product lookup** | Free (unmetered) | 0.5 Credits fixed |
| **Image Studio** | 1 CNY flat | 2 Credits flat |
| **Image Plans** | Token-based CNY | 3 Credits flat |
| **Packages** | 1 package (¥500 → 500 CNY) | 7 packages with bonus credits |
| **Task pricing** | Hardcoded per feature | `CreditPricingRegistry` centralized |
| **Min/max protection** | None | Per-tier hard min/max |
| **Credit engine** | Scattered across 5+ files | Single `CreditEngine` |
| **DB unit** | `balance` Float CNY | `credits` Float (Credits) |

> **Do not implement any code changes until this audit is reviewed and all 8 phases are approved.**
