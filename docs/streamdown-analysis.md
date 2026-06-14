# Streamdown Bundle Analysis

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Build:** Phase 1 后（commit `446f85e8` 同机 `pnpm build`）  
**Route:** `/chat/[id]`  
**对应计划项:** P12 Phase 2 / Task 7D

> **仅分析，未改代码、未提交。**

---

## Executive Summary

| 问题 | 答案 |
|------|------|
| **`f506...` 1776 kB 是谁？** | **几乎 100% 为 `streamdown` 及其传递依赖**（无 chat/artifact/prosemirror 字符串） |
| **最大单项** | **shiki ~767 kB（~43%）** |
| **第二项** | **katex ~310 kB（~17%）** |
| **第三项** | **remark/micromark/mdast 管道 ~270 kB（~15%）** |
| **mermaid** | **0 kB 进首包**（Streamdown 运行时 CDN `import()`） |
| **gzip 传输** | **~338 kB**（raw 1776 kB） |

Phase 1 后 `/chat/[id]` First Load **3314 kB**，其中 **`f506` 占 Route JS ~64%**。要继续压首包，**拆 `Response` → `streamdown` 树** 是最高 ROI。

---

## 度量对象

| 指标 | 值 |
|------|-----|
| Chunk | `f506c5750ffe2cb0.js` |
| Raw | **1,818,471 B（≈1776 kB）** |
| Gzip（本地 `gzipSync`） | **≈338 kB** |
| 在 `/chat/[id]` 首包？ | **是**（Phase 1 后仍为最大 chunk） |
| 占 After Route JS（2792 kB） | **≈64%** |

---

## 1. 依赖链（Import Path）

### 1.1 主路径（每条 assistant 消息）

```mermaid
flowchart TD
  page["app/(chat)/chat/[id]/page.tsx"]
  chat["components/chat.tsx"]
  messages["components/messages.tsx"]
  message["components/message.tsx"]
  response["components/elements/response.tsx"]
  streamdown["streamdown / chunk-4PGIZLGZ.js"]

  page --> chat
  chat --> messages
  messages --> message
  message -->|"part.type === text"| response
  response --> streamdown

  subgraph streamdownTree [streamdown 传递依赖]
    SDcore[Streamdown UI + marked + remend]
    RM[remark-gfm / remark-math / remark-parse / remark-rehype]
    RH[rehype-katex / rehype-raw / rehype-sanitize / rehype-harden]
    UN[unified + micromark + mdast + hast 工具链]
    SH[shiki core + 15 langs + github themes + JS regex engine]
    KT[katex]
    CB[code-block lazy chunk]
    MM[mermaid CDN loader only]
  end

  streamdown --> streamdownTree
```

### 1.2 次要路径（reasoning 折叠块）

```
chat.tsx → messages.tsx → message.tsx → message-reasoning.tsx
  → elements/reasoning.tsx → Response → streamdown
```

### 1.3 不在 `f506` 内的 Streamdown 引用

| 文件 | 状态 |
|------|------|
| [`components/diffview.tsx`](../components/diffview.tsx) | 在 **Artifact 懒加载 chunk**（`artifacts/text/client`），非首包 |
| [`components/ai-elements/message.tsx`](../components/ai-elements/message.tsx) | **未**进入 chat 消息主路径（仅 model-selector 等引用 ai-elements 其他导出） |
| [`components/ai-elements/reasoning.tsx`](../components/ai-elements/reasoning.tsx) | 未使用；chat 用 `elements/reasoning.tsx` |
| [`components/data-stream-handler.tsx`](../components/data-stream-handler.tsx) | Phase 1 后走 `artifact-definitions.ts`，**不**拉 streamdown |

### 1.4 `f506` 纯度验证

对 chunk 全文搜索应用代码特征：

| 字符串 | 命中 |
|--------|------|
| `streamdown` / `data-streamdown` | **是** |
| `ChatbotError` / `useChat` / `artifact` / `prosemirror` / `codemirror` | **否** |

**结论：`f506` ≈ 纯 Streamdown 生态 chunk。**

---

## 2. `1776 kB` 构成估算

### 2.1 方法

1. **`esbuild --metafile`** 从 `streamdown` 包入口 [`node_modules/.../streamdown/dist/index.js`](../node_modules/.pnpm/streamdown@2.0.1_@types+mdast@4.0.4_micromark-util-types@2.0.2_micromark@4.0.2_react@19.0.1/node_modules/streamdown/dist/index.js) 单点 bundle（external: react），得 **3127 kB** 未压缩树。
2. 按占比 **缩放至 `f506` 1776 kB**（比例 **0.567**）。与 Next/Turbopack  minify 后体积对齐（`f506 / esbuild ≈ 0.55`）。
3. 用 chunk 内关键字密度交叉验证（`katex` / `shiki` / `remark` 等集中于 chunk 末段）。

### 2.2 分解表（回答「谁占多少」）

| Dependency | Est. Size (kB) | 占 f506 | Import Path | 首包 | 可 Lazy | 备注 |
|------------|----------------|---------|-------------|------|---------|------|
| **shiki**（core + JS engine + textmate/onig + **语法表**） | **~767** | **~43%** | `streamdown` → `code-block` + `chunk-4PGIZLGZ` 静态 `shiki/langs/*`（15 种） | 是 | 是 | 最大头；另支持 CDN 拉更多 lang |
| **katex** + **rehype-katex** | **~310** | **~17%** | `rehype-katex` ← `defaultRehypePlugins` | 是 | 是 | CSS 亦可通过 CDN 注入 |
| **micromark / remark / mdast / hast** 管道 | **~270** | **~15%** | `remark-gfm`, `remark-math`, `remark-parse`, `remark-rehype`, CJK 插件等 | 是 | 部分 | 含 GFM、数学 AST、中日韩友好 |
| **parse5** + **rehype-raw** + **tailwind-merge** 等 | **~353** | **~20%** | `rehype-raw`（`allowDangerousHtml`）、Streamdown UI 样式工具 | 是 | 部分 | parse5 主要为 raw HTML |
| **marked** + **remend**（流式补全） | **~32** | **~2%** | `streamdown` 内 `Lexer` / `remend` | 是 | 是 | 流式 markdown 分块 |
| **unified** | **~14** | **~1%** | remark/rehype 胶水 | 是 | 随管道 | 小 |
| **rehype** 插件本体（sanitize/harden 等） | **~5** | **<1%** | `defaultRehypePlugins` | 是 | 配置级 | 小 |
| **remark** 插件注册 | **~2** | **<1%** | `defaultRemarkPlugins` | 是 | 配置级 | 小 |
| **streamdown React UI**（组件/memo/控件） | **~40**（含在上表「管道/other」） | **~2%** | `chunk-4PGIZLGZ.js` ~48 kB 源码级 | 是 | 是 | 相对 shiki/katex 很小 |
| **mermaid** 运行时 | **~0** | **0%** | `lazy(() => import('./mermaid-*.js'))` → **CDN** `mermaid.esm.min.mjs` | **否** | 已是 lazy | chunk 内仅 loader 字符串 |

**合计：~1753 kB（与 1776 kB 差 ~23 kB，为 Turbopack 运行时/哈希误差）。**

### 2.3 直观对比（纠正旧猜测）

| 依赖 | 旧直觉 | 实测估算 |
|------|--------|----------|
| streamdown UI | 200 kB? | **~40 kB 级** |
| shiki | 800 kB? | **~767 kB ✓** |
| katex | 150 kB? | **~310 kB**（比直觉更大） |
| remark/rehype/unified | 100 kB? | **~270 kB + 插件**（管道比直觉更大） |
| mermaid | 在首包？ | **不在首包**（CDN） |

### 2.4 Streamdown 默认启用的插件（源码）

来自 [`chunk-4PGIZLGZ.js`](../node_modules/.pnpm/streamdown@2.0.1_@types+mdast@4.0.4_micromark-util-types@2.0.2_micromark@4.0.2_react@19.0.1/node_modules/streamdown/dist/chunk-4PGIZLGZ.js)：

**remarkPlugins：** `remark-gfm`, `remark-cjk-friendly`, `remark-cjk-friendly-gfm-strikethrough`, `remark-math`, CJK autolink  
**rehypePlugins：** `rehype-raw`, `rehype-sanitize`, `rehype-katex`, `rehype-harden`

**静态 shiki langs（15）：** bash, css, go, html, javascript, json, jsx, markdown, python, shellscript, sql, toml, tsx, typescript, yaml

---

## 3. 产品功能实际使用情况

| Feature | Streamdown 默认 | 产品是否用到 | 代码/证据 | Can Remove? |
|---------|-----------------|--------------|-----------|-------------|
| **基础 Markdown**（标题/列表/链接） | 是 | **是** | 所有 `message.tsx` `Response` 文本 | 否（需保留渲染） |
| **GFM 表格** | `remark-gfm` | **可能** | Listing/运营回复偶发表格；无硬依赖 | 可配置关闭（中风险） |
| **代码高亮 shiki** | 是（``` 块） | **是** | 技术问答、prompt 示例、代码片段 | 可 lazy（低风险） |
| **数学公式 katex** | `remark-math` + `rehype-katex` | **未见需求** | chat system prompt 无 `$`/`$$` 指引；全库无业务 katex 调用 | **高剥离候选**（~310 kB） |
| **Mermaid 图** | CDN lazy | **极 unlikely** | 仅 docs/plan 写 mermaid；chat prompt 无 diagram 要求 | 已是 CDN；可关控件（低风险） |
| **GFM footnotes** | `remark-gfm` 子集 | **未见** | 无 footnote 语法使用 | 可关（低风险） |
| **Raw HTML** | `rehype-raw` + `allowDangerousHtml` | **未见必要** | 电商文案以 markdown 为主；parse5 **~140 kB 级** | **剥离候选**（中风险，需 XSS 审查） |
| **CJK 友好插件** | 是 | **是**（中文站） | `lang="zh-CN"`，跨境中文运营 | 建议保留 |
| **流式 remend** | 是 | **是** | 聊天 streaming `mode="streaming"` | 保留 |
| **Reasoning 块渲染** | 同 `Response` | **是** | `message-reasoning` → `elements/reasoning` | 随 `Response` lazy |

---

## 4. 依赖分析总表

| Dependency | Estimated Size | Feature Used | Can Remove | Can Lazy Load | Risk |
|------------|----------------|--------------|------------|---------------|------|
| **shiki** | **~767 kB** | 代码块高亮 | 否（可换轻量方案） | **是** | 低 |
| **katex + rehype-katex** | **~310 kB** | 默认开启，业务未用 | **是** | 是 | 低–中 |
| **remark-gfm + micromark 管道** | **~200 kB** | 表格/删除线/GFM | 部分 | 部分 | 中 |
| **rehype-raw + parse5** | **~140 kB** | raw HTML | **是** | 是 | 中（安全） |
| **remark-math** | （含在 katex 路径） | 未用 | **是** | — | 低 |
| **marked + remend** | **~32 kB** | 流式分块 | 否 | 是 | 低 |
| **tailwind-merge**（Streamdown 依赖） | **~97 kB** | className 合并 | 可换 `clsx` only | — | 低 |
| **rehype-sanitize / harden** | **~20 kB** | XSS 防护 | 若去掉 raw HTML 可简化 | — | 中 |
| **mermaid** | **0 首包** | 未用 | 可关 UI | 已是 CDN | 低 |
| **streamdown 本体 UI** | **~40 kB** | Markdown 渲染壳 | 可换 `react-markdown` | 是 | 中 |

---

## 5. 方案对比

### Plan A — 低风险（推荐先做）

**做法：** `next/dynamic` 拆 [`components/elements/response.tsx`](../components/elements/response.tsx)（或薄封装 `MarkdownBody`），在 [`message.tsx`](../components/message.tsx) / [`elements/reasoning.tsx`](../components/elements/reasoning.tsx) 中按需加载。

| 项 | 说明 |
|----|------|
| **预期收益** | 首包 **−~1776 kB raw（−~338 kB gzip）**；First Load **3314 → ~1538 kB 级**（粗算） |
| **功能** | **100% 保留**（含 shiki/katex/gfm） |
| **风险** | **低** — 首条消息渲染前多一次 chunk 加载；可用 `loading` skeleton |
| **改动面** | 2–3 文件 import 改为 dynamic |
| **验证** | `pnpm build` 对比 manifest；首屏无 `f506`；发消息后 lazy 加载 |

**这是「保持现有功能」下的最小风险方案。**

---

### Plan B — 中风险（功能基本保留，减首包体积）

**做法：** 在 Plan A 基础上，**Fork/配置 Streamdown 插件集** 或换 `react-markdown` + 精选插件：

1. **移除 `remark-math` + `rehype-katex`**（−~310 kB）
2. **移除 `rehype-raw`**（−~140 kB parse5）
3. **代码块：** 首屏纯 `<pre>`，**IntersectionObserver 后再 `import('shiki')`** 高亮（shiki 仍 lazy，但管道更小）
4. 保留 **GFM + CJK** + sanitize

| 项 | 说明 |
|----|------|
| **预期收益** | Lazy 后首屏 **再减 ~450 kB 级**；lazy chunk 也更小 |
| **功能损失** | 无 `$数学$`、无 raw HTML；代码块短暂无高亮 |
| **风险** | **中** — 需回归 listing 表格、中日韩排版、XSS |
| **适用** | 确认运营/chat 从不输出公式和 HTML |

---

### Plan C — 激进（最大收益）

**做法：** 替换 Streamdown，例如：

- **`react-markdown` + `remark-gfm`**（无 shiki/katex/mermaid）
- 代码：`react-syntax-highlighter` **dynamic** 或 **仅 monospace `<pre>`**
- 去掉 tailwind-merge、marked 流式栈，自建简单 streaming 拼接

| 项 | 说明 |
|----|------|
| **预期收益** | 移除 **~1500–1700 kB** 级依赖树 |
| **功能损失** | 无 Streamdown 流式 remend、无内置 mermaid 控件、无 shiki 主题双模式 |
| **风险** | **高** — 流式体验、reasoning 样式、表格控件需重写 |
| **适用** | 愿意接受 markdown 功能降级换极致 bundle |

---

## 6. 决策建议

```mermaid
flowchart TD
  Q1{要保持 Streamdown 全功能?}
  Q1 -->|是| A[Plan A: dynamic Response]
  Q1 -->|可去掉公式和 raw HTML| B[Plan B: A + 剥离 katex/raw + lazy shiki]
  Q1 -->|可换轻量 markdown| C[Plan C: 替换 streamdown]

  A --> M[pnpm build 验证 f506 移出首包]
  B --> M
  C --> M
```

| 决策点 | 建议 |
|--------|------|
| **dynamic import vs 替换 streamdown** | **先 A** — 零功能变更，收益接近 −64% Route JS |
| **是否保留 shiki** | **保留但 lazy**（B）；跨境运营仍可能见 ```json / python |
| **是否保留 katex** | **倾向移除**（B）— 310 kB，业务无证据 |
| **mermaid** | **维持现状**（已 CDN）；无需为首包优化 |
| **保留现状** | 仅当接受 First Load **3314 kB** 且 streamdown 占 **64%** |

---

## 7. 验证清单（实施后）

- [ ] `f506` 或后继 hash **不在** `/chat/[id]` 首包 manifest
- [ ] 首条 assistant 消息 markdown / 表格 / ```code``` 正常
- [ ] reasoning 折叠块渲染正常
- [ ] （若 Plan B）确认无回归：含 HTML 的历史消息
- [ ] First Load JS 与 [`docs/chat-bundle-after-phase1.md`](chat-bundle-after-phase1.md) 对比存档

---

## 8. 分析方法记录

```bash
# Chunk 体积
ls -lh .next/static/chunks/f506c5750ffe2cb0.js

# 关键字密度
node -e "..."  # katex/shiki/remark/mermaid counts

# 依赖树 metafile（与本报告估算同源）
pnpm exec esbuild node_modules/.../streamdown/dist/index.js \
  --bundle --metafile=/tmp/sd-meta.json --outfile=/tmp/sd-out.js \
  --platform=browser --format=esm \
  --external:react --external:react-dom --external:react/jsx-runtime

# 纯度：chunk 内无 chat/artifact 符号
```

**相关文档：**

- [`docs/chat-bundle-analysis.md`](chat-bundle-analysis.md) — Phase 0 分析（`f506` 识别）
- [`docs/chat-bundle-after-phase1.md`](chat-bundle-after-phase1.md) — Phase 1 后 `f506` 仍为 1776 kB
