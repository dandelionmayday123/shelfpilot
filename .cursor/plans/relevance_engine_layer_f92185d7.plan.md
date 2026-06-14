---
name: Relevance Engine Layer
overview: 在现有 Brand/IP Detection → Optimizer 管道中插入 Layer 2 Relevance Engine：第二次 LLM 调用基于 productInfo 从 Brand/IP 移除后的候选池中识别 irrelevant 关键词，代码层移除后再 pack。复用 validatePoolKeywords 防幻觉，SearchTermsStage 通过 excludedTerms reason=irrelevant 展示。
todos:
  - id: types-relevance
    content: 新增 RelevanceDetectionResult；扩展 SearchTermOptimizeResult.excludedByRelevance
    status: pending
  - id: prompt-relevance-v1
    content: 新建 search-terms-relevance-v1.md + identity loader + prompt-version 路径
    status: pending
  - id: assembler-relevance
    content: 新建 search-term-relevance-assembler.ts（productInfo + candidates）
    status: pending
  - id: builder-parser-relevance
    content: 新建 runRelevanceDetection + parseRelevanceDetectionOutput（复用 validatePoolKeywords）
    status: pending
  - id: optimizer-relevance-removal
    content: 扩展 optimizeSearchTerms 支持 relevance 移除 + 单元测试
    status: pending
  - id: wire-job-service
    content: "job-service: brand/ip → relevance LLM → optimizeSearchTerms → SearchTermsStage excludedTerms irrelevant"
    status: pending
  - id: tests-relevance
    content: relevance parser/builder 单元测试 + optimizer 混合移除测试
    status: pending
isProject: false
---

# Layer 2: Relevance Engine 实现计划

## 背景

当前管道（[`job-service.ts`](lib/queue/job-service.ts)）：

```mermaid
flowchart LR
  universe[KeywordUniverse]
  L1[runBrandIpDetection LLM]
  opt[optimizeSearchTerms code]
  pack[packSearchTerms]
  stage[SearchTermsStage]

  universe --> L1
  L1 --> opt
  opt --> pack
  pack --> stage
```

Brand/IP 已移除，但 `filteredKeywords` 仍可能含与产品无关的词（如 product: `boys belt`，candidate: `seatbelt extender`）。这类判断需要 **productInfo 语义理解**，适合第二次 LLM classifier call（与 [`search-terms-v2.md`](config/prompts/amazon/search-terms-v2.md) 刻意不做 relevance 的设计一致）。

用户确认：**Relevance LLM 在 Brand/IP 移除之后运行**。

---

## 目标管道

```mermaid
flowchart LR
  universe[KeywordUniverse]
  L1[Layer1 BrandIP LLM]
  remove1[BrandIP Removal code]
  L2[Layer2 Relevance LLM]
  remove2[Relevance Removal code]
  pack[packSearchTerms]
  stage[SearchTermsStage]

  universe --> L1 --> remove1 --> L2 --> remove2 --> pack --> stage
```

| 层 | 执行者 | 输入 | 输出 |
|----|--------|------|------|
| 1 | LLM | Universe + productInfo | `detectedBrands`, `detectedIPTerms` |
| — | Code | Universe + detection | 移除 brand/ip |
| 2 | LLM | **productInfo + post-brand/ip candidates** | `irrelevantKeywords` |
| — | Code | candidates + relevance | 移除 irrelevant → pack |

---

## 1. 类型：[`search-term-types.ts`](lib/listing-queue/search-term-types.ts)

新增 Layer 2 LLM 结果类型（与 `BrandIpDetectionResult` 对称）：

```ts
export type RelevanceDetectionResult = {
  irrelevantKeywords: string[];
  warnings?: string[];
};
```

扩展 optimizer 结果（不改 `SearchTermsStage` 顶层 shape）：

```ts
export type SearchTermOptimizeResult = {
  filteredKeywords: string[];
  excludedByBrand: string[];
  excludedByIp: string[];
  excludedByRelevance: string[];  // 新增
  packResult: SearchTermPackResult;
};
```

`SearchTermsStage.excludedTerms` 已有 `reason: "irrelevant"`（[`job-types.ts`](lib/queue/job-types.ts) + [`job-search-terms-panel.tsx`](components/queue/job-search-terms-panel.tsx)），workflow 映射即可，**UI 无需改**。

---

## 2. Prompt：新建 `search-terms-relevance-v1.md`

风格对齐 [`search-terms-v2.md`](config/prompts/amazon/search-terms-v2.md)（短 classifier，非 generator）：

- **Role**：Product Relevance classifier
- **Input**：`Product information` + `Candidate keywords`（JSON string[]，Brand/IP 已移除）
- **Task**：找出**不描述当前产品**的关键词 → `irrelevantKeywords`
- **禁止**：brand/IP 判断、选词、排序、byte 优化、生成新词
- **硬规则**（沿用 v2 经验）：
  - 返回值必须来自 Candidate pool 原文
  - 不 normalize / 不 infer
  - `Every returned value MUST exist in the Candidate keywords`

示例（product: boys belt）：

```json
// Input candidates
["seatbelt extender", "boys belt", "canvas belt", "kids belt"]

// Output
{ "irrelevantKeywords": ["seatbelt extender"] }
```

配套文件：
- [`config/prompts/semantic/search-terms-relevance-identity.ts`](config/prompts/semantic/search-terms-relevance-identity.ts) — `loadPrompt("amazon/search-terms-relevance-v1.md")`
- [`lib/prompts/prompt-version.ts`](lib/prompts/prompt-version.ts) — 增加 `getSearchTermsRelevancePromptPath()`

---

## 3. Assembler：新建 `search-term-relevance-assembler.ts`

轻量 user message，**不复用** [`search-term-prompt-assembler.ts`](lib/listing-queue/search-term-prompt-assembler.ts)（避免 buyer hints / brand exclusion 等选词遗留文案）：

```ts
export type RelevancePromptInput = {
  productInfo: string;
  marketplace: string;
  candidates: string[];  // post-brand/ip pool
};

export function assembleRelevancePrompt(input): { system, user }
```

Sections：
1. Product information（唯一事实来源）
2. Marketplace
3. Candidate keywords（`JSON.stringify(candidates)`）

---

## 4. Parser + Builder：新建 `search-term-relevance-builder.ts`

镜像 Layer 1 模式（参考 [`search-term-builder.ts`](lib/listing-queue/search-term-builder.ts) 中 `runBrandIpDetection` / `parseBrandIpDetectionOutput`）：

```ts
export function parseRelevanceDetectionOutput(
  rawText: string,
  candidatePool: string[]
): { detection: RelevanceDetectionResult; parserWarnings: SemanticWarning[] }

export function runRelevanceDetection(
  input: RelevancePromptInput
): Promise<{ detection, warnings, rawResponse }>
```

Parser 规则：
- 安全 JSON parse
- `irrelevantKeywords` 必须 `string[]`
- 复用 [`validatePoolKeywords()`](lib/listing-queue/pool-utils.ts)（pool 校验 + case dedupe + canonical casing）
- 忽略 unknown fields / confidence / selectedKeywords

Model 调用：初期复用 `getWorkflowGenerateModel("searchTerms")` + `getWorkflowGenerationOptions("searchTerms")`（同 surface，不同 system prompt）；后续如需独立调参再拆 `WorkflowStage`。

---

## 5. Optimizer 扩展：[`search-term-optimizer.ts`](lib/listing-queue/search-term-optimizer.ts)

签名扩展（向后兼容，relevance 可选）：

```ts
export function optimizeSearchTerms(
  universe: KeywordUniverseItem[],
  detection: BrandIpDetectionResult,
  relevance?: RelevanceDetectionResult
): SearchTermOptimizeResult
```

逻辑顺序（保持 universe volume order）：
1. Brand/IP removal（现有逻辑）
2. **若 `relevance` 存在**：对 `filteredKeywords` 做 case-insensitive 移除 → `excludedByRelevance`
3. `packSearchTerms(remaining)`

新增测试（[`search-term-optimizer.test.ts`](tests/unit/search-term-optimizer.test.ts)）：
- `seatbelt extender` 被 relevance 移除
- brand/ip + relevance 混合移除
- 空 relevance 行为不变

---

## 6. Workflow 接线：[`job-service.ts`](lib/queue/job-service.ts)

更新 `buildSearchTermsStage`：

```ts
const brandIp = await runBrandIpDetection({ ... });

// 先做一次 brand/ip code removal 得到 relevance 输入池
const postBrandIp = applyBrandIpRemoval(universe, brandIp.detection);
// 或从 optimizeSearchTerms 拆出 intermediate helper

const relevance = await runRelevanceDetection({
  productInfo: dto.productInfo,
  marketplace: dto.marketplace,
  candidates: postBrandIp.remaining,
});

const optimization = optimizeSearchTerms(
  universe,
  brandIp.detection,
  relevance.detection
);
```

`excludedTerms` 映射扩展：

```ts
excludedTerms: [
  ...optimization.excludedByBrand.map(term => ({ term, reason: "brand" })),
  ...optimization.excludedByIp.map(term => ({ term, reason: "ip" })),
  ...optimization.excludedByRelevance.map(term => ({ term, reason: "irrelevant" })),
]
```

Warnings 合并：brand/ip detection + relevance detection + parser warnings。

**实现细节**：为避免 optimizer 被调用两次，建议从 optimizer 抽出纯函数 `removeBrandIpFromUniverse()` 供 job-service 获取 relevance 候选池，或让 `optimizeSearchTerms` 接受预计算的 relevance 结果（推荐后者，已在 §5）。

---

## 7. 测试清单

| 文件 | 覆盖 |
|------|------|
| `tests/unit/search-term-relevance-builder.test.ts` | parser：pool 校验、case dedupe、非 pool 词 warning、空检测 |
| `tests/unit/search-term-optimizer.test.ts` | relevance removal + pack |
| `tests/unit/search-term-relevance-builder.test.ts` | mocked LLM end-to-end（可选） |

---

## 8. 不在本次范围

- UI 改动（`irrelevant` reason 已支持）
- Near dedupe
- 新 Model surface / 独立 workflow stage（可 Phase 2b）
- 删除 legacy `runSearchTermSelection` / v1 prompt
- 将 `DEFAULT_SEARCH_TERMS_PROMPT_VERSION` 从 `v1` 切到 `v2`（[`search-terms-identity.ts`](config/prompts/semantic/search-terms-identity.ts) 当前仍默认 v1，属独立修复）

---

## 文件变更摘要

| 操作 | 文件 |
|------|------|
| 新建 | `config/prompts/amazon/search-terms-relevance-v1.md` |
| 新建 | `config/prompts/semantic/search-terms-relevance-identity.ts` |
| 新建 | `lib/listing-queue/search-term-relevance-assembler.ts` |
| 新建 | `lib/listing-queue/search-term-relevance-builder.ts` |
| 新建 | `tests/unit/search-term-relevance-builder.test.ts` |
| 修改 | `lib/listing-queue/search-term-types.ts` |
| 修改 | `lib/listing-queue/search-term-optimizer.ts` |
| 修改 | `lib/queue/job-service.ts` |
| 修改 | `lib/prompts/prompt-version.ts` |
| 修改 | `tests/unit/search-term-optimizer.test.ts` |

---

## 预期效果

Product: `boys western belt`

| 阶段 | 移除示例 |
|------|----------|
| Brand/IP | `nike belt`, `spiderman belt` |
| Relevance | `seatbelt extender`, `mens wallet` |
| Pack | 剩余高 volume 相关词 → 250-byte string |

两次 LLM call，职责单一，parser 复用 `validatePoolKeywords` 降低幻觉风险。
