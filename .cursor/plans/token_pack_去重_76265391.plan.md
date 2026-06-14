---
name: Token Pack 去重
overview: Amazon Search Terms 的 token 去重/拆词应在 pack 阶段用确定性代码完成，不需要 LLM。核心目标有二：Amazon 合规（不重复词、无 stop words）+ 尽量填满 250 bytes（遍历整个 filteredKeywords 池，直到字节上限或词池耗尽）。
todos:
  - id: token-pack-algo
    content: 在 search-term-packer.ts 实现 token 拆词 + stop words + 去重 + 遍历全池填满 250-byte
    status: pending
  - id: byte-fill-metrics
    content: PackResult 增加 includedTokenCount；单测断言大池场景 byteCount 尽量接近 250
    status: pending
  - id: wire-optimizer
    content: optimizeSearchTerms 改用 token pack 模式（默认）
    status: pending
  - id: packer-tests
    content: 补充 packer 单测：女款腰带 fixture、stop word、单复数、byte 边界
    status: pending
  - id: optimizer-e2e
    content: 跑 search-term-optimizer 现有测试并更新期望值（若 packed 格式变化）
    status: pending
isProject: false
---

# Token 级 Pack：纯代码，不用 LLM

## 硬性约束（已确认）

- **Pack 阶段零 LLM**：不新增 prompt、不调用 `generateText`、不改 `WORKFLOW_MODEL_CONFIG.searchTerms`
- **填满 250 bytes**：遍历整个 `filteredKeywords`，token 去重后继续挖词直到字节上限或池耗尽
- **池不够时**：靠 Relevance / CSV 扩大上游池，**禁止** LLM 补词

LLM 仅保留在现有两层：Layer 1 Brand/IP + Layer 2 Relevance（gpt-4o-mini）。

---

## 直接回答你的两个问题

### 需要 LLM 吗？

**不需要。** Amazon pack 规则是机械、可验证的：

- 空格拆词
- 去掉 stop words（`a`, `an`, `and`, `by`, `for`, `of`, `the`, `with`）
- 字段内不重复词
- 单复数择一（启发式即可）
- UTF-8 总字节 `< 250`

这些与 Brand/IP「识别 gucci」、Relevance「是否像女款腰带」不同，**没有语义判断需求**。用 LLM 反而会：

- 多一次调用（延迟 + 成本）
- 可能编造不在 pool 里的词（你们其它层都在防幻觉）
- 同样输入每次输出可能不一致，难测

原规划里也写明 Packer 是代码职责（[`search_terms_module_75225b4e.plan.md`](.cursor/plans/search_terms_module_75225b4e.plan.md)：`Packer（代码）| Dedupe / Normalize / 250-byte packing`）。

### gpt-4o-mini 可以做吗？

**能做，但不该用它做 pack。** 当前 workflow 里 searchTerms 默认就是 4o-mini（[`config/models/workflow.ts`](config/models/workflow.ts)），它适合你们已有的：

- Layer 1：Brand/IP 分类（[`search-terms-v2.md`](config/prompts/amazon/search-terms-v2.md)）
- Layer 2：Relevance 分类（[`search-terms-relevance-v3.md`](config/prompts/amazon/search-terms-relevance-v3.md)）

Pack 换成 4o-mini **不会比 20 行确定性逻辑更准**，只会更慢、更贵、更难回归测试。

```mermaid
flowchart LR
  subgraph llm [LLM_gpt4o_mini]
    brandIp[Layer1_BrandIP]
    relevance[Layer2_Relevance]
  end
  subgraph code [Deterministic_Code]
    remove[removeBrandIpFromUniverse]
    filter[remove_irrelevant]
    tokenPack[token_pack_dedupe]
  end
  universe[KeywordUniverse] --> brandIp --> remove --> relevance --> filter --> tokenPack --> packed[packed_under_250_bytes]
```

---

## 用户关切：token 去重后词变少、没满 250 bytes 是否「亏了」？

### 关键澄清：不是「少写」，而是「不浪费在重复词上」

| 模式 | 16 条高搜索量短语 | 实际行为 |
|------|-------------------|----------|
| **整句 pack（现状）** | 约 230 bytes | `belt` 重复十几次，**后面的低搜索量词根本进不来** |
| **token pack（计划）** | 前 16 条可能只贡献 ~20 个唯一 token（~100 bytes） | **继续遍历第 17、18…N 条**，用省下的字节装入更多新词，直到 **250 或池耗尽** |

用户直觉「没满 250 就亏了」是对的——**pack 的目标之一就是尽量贴近上限**。但 token 模式填满 250 的方式不是重复 `belt`，而是从**更大的 filteredKeywords 池**里挖更多 distinct token。

```mermaid
flowchart TB
  pool["filteredKeywords 50到150条 按搜索量排序"]
  loop["遍历每条 keyword 拆 token"]
  skip["跳过 stop words 和已存在 token"]
  add["新 token 加入 packed 直到 byteCount 达到 250"]
  pool --> loop --> skip --> add
  add -->|"未满且还有 keyword"| loop
  add -->|"250 或池耗尽"| done[输出 packed]
```

### 为什么 token 模式通常能 **更满、更值**

1. **重复词不再占字节**：`belt` 只写 1 次（4 bytes），省下的 40+ bytes 可装 `plaid checkered fabric web utility skater` 等
2. **能吃进更多源关键词**：整句模式 16 条就接近 250；token 模式同样 250 bytes 可覆盖 **40–60+ 个唯一词**，来自几十条源短语
3. **distinct 覆盖 > 短语条数**：Amazon 索引按 token 匹配；更多唯一词 = 更多可发现入口

### 何时仍填不满 250？

若遍历**整个** `filteredKeywords` 后 `byteCount` 仍 < 250，原因是**上游池太小**，不是 pack 算法保守：

- Relevance 仍杀太多（池里剩 < 30 条）
- CSV 本身关键词少
- 大量词拆完后唯一 token 总数不足（如全是 `xxx belt` 变体）

此时应在 UI/日志里区分展示（可选）：`byteCount` 低是因为 **pool exhausted** 而非 pack 提前停止。Pack 不做 LLM 补词（避免幻觉）。

### 设计目标（写入实现与测试）

- **主目标**：`byteCount` 在池足够大时 **≥ 240**（允许最后 1–2 个短 token 放不下）
- **次目标**：`includedTokenCount` 显著高于整句模式的 distinct 词数
- **约束**：`belt` 等词仍只出现 1 次；不含 `for` 等 stop words

---

## 推荐实现：扩展 [`search-term-packer.ts`](lib/listing-queue/search-term-packer.ts)

当前实现是整句 greedy 拼接（[`packSearchTerms`](lib/listing-queue/search-term-packer.ts) L25-38)，导致 `belt` 重复十几次，且**一满 250 就停止**，低搜索量词永远进不了 packed。

### 新算法（保持 universe 搜索量顺序 + **填满字节**）

输入：`filteredKeywords: string[]`（已按 search volume 降序，来自 [`optimizeSearchTerms`](lib/listing-queue/search-term-optimizer.ts)）

1. **遍历整个列表**（不在处理完前 N 条短语后停止；与现 phrase pack 的「遇溢即 break」不同）
2. 每个 keyword **按空格拆 token**，转小写
3. **跳过**：空 token、stop words、已存在 token（case-insensitive）、单复数重复（先出现者优先）
4. **贪心加入**：每个新 token 若加入后 `byteCount <= 250` 则追加；若单个 token 本身超长则跳过该 token 继续下一个
5. **终止条件**：`byteCount` 已达 250（无法再塞入任何新 token）**或** `filteredKeywords` 全部遍历完
6. 返回结构扩展：
   - `includedKeywords`：至少贡献了 1 个新 token 的源关键词
   - `includedTokenCount`：最终 packed 中的唯一 token 数（新字段，便于 UI/调试）
   - `excludedKeywords`：未贡献任何新 token 的源词 + 因字节上限未能贡献剩余 token 的源词（语义与 phrase 模式不同，需在测试中固定）

### 用你这次结果示意（仅前 16 条 vs 全池）

**若只处理 packed 过的 16 条**（错误理解）→ 约 20 token / ~100 bytes，确实「亏了」。

**正确行为：继续从 filteredKeywords 第 17 条往后挖**，例如 `plaid belt women`、`fabric belt`、`checkered belt women`、`web belt`、`utility belt women`… 直到 250 bytes：

```
emo thin black women womens canvas cool thick ratchet checkered plaid cloth fabric web streetwear polka dot rainbow skater utility plus size ... belt
```

（示意，实际顺序由搜索量决定）

---

## API / 类型改动（最小范围）

| 文件 | 改动 |
|------|------|
| [`lib/listing-queue/search-term-packer.ts`](lib/listing-queue/search-term-packer.ts) | 新增 token pack；`SearchTermPackResult` 增加 `includedTokenCount`；可选保留 `mode: "phrases"` 供对比测试 |
| [`lib/listing-queue/search-term-optimizer.ts`](lib/listing-queue/search-term-optimizer.ts) | 调用新 pack 模式（唯一生产入口） |
| [`tests/unit/search-term-packer.test.ts`](tests/unit/search-term-packer.test.ts) | 新增：stop word 剔除、token 去重、单复数、250-byte 边界、女款腰带 fixture |
| [`lib/queue/job-service.ts`](lib/queue/job-service.ts) | 无需改 LLM 调用；`packed` / `byteCount` 自动反映新逻辑 |

**明确不做**：Layer 3 LLM、pack 阶段 gpt-4o-mini、任何「让模型选词/改写」逻辑。

---

## 边界与 v1 刻意不做的

- **多语言 stop words**：v1 仅英文（US marketplace）；DE/FR 等后续可按 `marketplace` 扩展表
- **词干提取**（`belts`→`belt` 归一化）：v1 用「先出现者优先」即可，不做 Porter stemmer
- **主观词过滤**（`cool`）：留在 Relevance 层决定进不进 pool，pack 只负责格式合规
- **短语完整性**：Amazon 文档本身就是扁平 token 风格，拆词是 feature 不是 bug

---

## 验证方式

1. **小 fixture**（16 条）：合规断言 — `belt` 只 1 次、无 `for`、`byteCount <= 250`
2. **大 fixture**（50+ 条女款腰带 filtered 词）：**`byteCount >= 240`** 且 `includedTokenCount >= 35`（阈值可按 fixture 微调）
3. **对比旧 phrase pack**：同输入下 `byteCount` 应接近或更高，`includedTokenCount` 必须显著更高
4. 跑现有 [`search-term-optimizer.test.ts`](tests/unit/search-term-optimizer.test.ts) 并更新 packed 期望值

## 若仍填不满 250：词从哪来？（非 pack / 非 LLM 补词）

Pack 只能「装盘」，不能「造菜」。`filteredKeywords` 唯一来源是 job 的 **Keyword Universe**（[`buildKeywordUniverse`](lib/listing-queue/keyword-universe.ts)），经 Brand/IP + Relevance 过滤后交给 pack。

### 现状已有入口（用户侧，零开发）

| 来源 | 路径 | 说明 |
|------|------|------|
| **关键词 CSV/Excel** | 草稿上传 → `keywordSource.promptRows` | 主渠道；你用的西柚表即此类。可换更贴合类目的表（女款腰带 / canvas / checkered） |
| **草稿关键词文本** | `dto.keywords` → [`parseKeywordsFromText`](lib/listing-queue/keywords.ts) | 无 CSV 时的 fallback，逗号/换行分隔 |
| **放宽过滤** | Relevance v3 已偏保守 | 少杀 = 池更大；检查是否仍有 boys/men 词占满 CSV |

### 外部调研（仍导入同一 CSV 入口）

- **类目/竞品工具**：西柚、Helium 10、Jungle Scout、SellerSprite — 导出「女款腰带 / canvas belt / checkered」相关搜索词 CSV 再上传
- **Amazon 后台**：Brand Analytics → Search Query Performance、ABA 热门搜索词
- **前台搜索框**：Autocomplete、Related searches、竞品 Listing 的 title/bullets 里反复出现的词（人工整理成 CSV）

### 代码可扩展词源（Phase 2，均不用 pack LLM）

| 方案 | 做法 | 复杂度 |
|------|------|--------|
| **A. 产品信息拆词** | 从 `productInfo` / 已生成 `listing.title+bullets` 确定性拆 token，**合并进 universe**（searchVolume=0 排末尾） | 低 |
| **B. mustInclude 并池** | [`generationConstraints.mustInclude`](lib/queue/job-service.ts) 现仅作 LLM hint；可改为强制并入 universe | 低 |
| **C. browseNode 种子词** | 类目节点名 + 常见搭配（`Women's Belts` → web, canvas, fabric…）并入 universe；并接入 relevance（[`job-service` 尚未传 browseNode](lib/queue/job-service.ts)） | 中 |
| **D. 竞品 ASIN 文本** | `competitorRefs` 已有商品库数据，Listing 生成在用；**Search Terms 未接入** — 可抓竞品 title/bullets 拆词入池 | 中 |
| **E. Autocomplete API** | 对 seed 词（canvas belt women）拉 Amazon 建议词 → CSV 化 | 高 |

推荐优先级：**更大更准的 CSV（零开发）→ A/B 确定性并池 → C browseNode → D 竞品**。

### 诊断：到底是「池小」还是「pack 没装满」

- `filteredKeywords.length` 很大但 `byteCount` 低 → pack 问题（token 模式应解决）
- `filteredKeywords.length` 很小（< 30）→ 上游词源或 Relevance 问题，换 CSV / 并池 / 调 relevance
- UI 可展示 `includedTokenCount` + `filteredKeywords.length` 帮助判断

---

## 总结

| 阶段 | 是否用 LLM | 推荐模型 |
|------|------------|----------|
| Brand/IP | 是 | gpt-4o-mini（现状） |
| Relevance | 是 | gpt-4o-mini（现状） |
| **Pack token 去重** | **否** | **纯 TypeScript** |

gpt-4o-mini 继续做好分类；pack 合规用代码一次到位。
