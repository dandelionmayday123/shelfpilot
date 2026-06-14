# Chat Bundle Analysis

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Commit:** `a42c7326`  
**Route:** `/chat/[id]`  
**Build ID:** `qgHGUYHEZddjMPD7ZnDnn`

> 仅分析，未修改代码。对应计划项 **P12 / Task 6**。

---

## Executive Summary

| 指标 | 值 |
|------|-----|
| **First Load JS** | **4399 kB** |
| **Route JS** | **3877 kB** |
| **Shared JS**（全站） | 522 kB |
| **页面 chunks 数** | 18 |
| **Mega-chunks** | 2 个，合计 **3303 kB**（占 Route JS **85%**） |

**用户只发一句话，却下载 ~4.4MB JS 的原因：**

聊天页把 **完整 Artifact 工作台**（代码/文档/表格/图片编辑器）和 **Streamdown 富文本渲染栈**（含 Shiki 语法高亮 + KaTeX + remark/rehype）在首屏**静态打包**进同一个路由。两条入口（`chat.tsx` + `DataStreamHandler`）都指向这棵树。

**不在聊天 bundle 内：** `@xyflow/react`、Image Studio workspace、`react-syntax-highlighter` 直接引用、Queue 工作流。

---

## Bundle 拓扑

```mermaid
flowchart TD
  subgraph page [app/chat/id/page.tsx]
    Chat[components/chat.tsx]
    DSH[DataStreamHandler]
  end

  subgraph mega1 ["f506...js 1776kB"]
    SD[streamdown]
    Shiki[shiki]
    Katex[katex]
    Remark[remark/rehype]
  end

  subgraph mega2 ["168d01...js 1527kB"]
    Art[artifact.tsx + 4 artifacts]
    PM[prosemirror stack]
    CM[codemirror]
    FM[framer-motion]
    RDG[react-data-grid]
  end

  subgraph other [Other route chunks 573kB]
    Layout[chat layout shell]
    I18n[i18n provider]
    SideHist[sidebar-history]
  end

  Chat --> mega1
  Chat --> mega2
  DSH --> mega2
  Chat --> Messages --> Response --> mega1
  Chat --> Artifact --> mega2
  Chat --> DocumentPreview --> mega2
  page --> Shared[Shared JS 522kB]
```

---

## Mega-Chunk 分工（字符串 + import 树交叉验证）

| Chunk | 体积 | 主要内容 | 入口模块 |
|-------|------|----------|----------|
| `f506c5750ffe2cb0.js` | **1776 kB** | **streamdown** + **shiki** + **katex** + remark/rehype 生态 | `chat.tsx`、`data-stream-handler.tsx` |
| `168d01e2ef2bdbe4.js` | **1527 kB** | **prosemirror** + **codemirror** + **framer-motion** + **react-data-grid** + Artifact 子系统 | `chat.tsx`、`data-stream-handler.tsx` |

**关键发现：** Turbopack 将依赖树拆成两个 mega-chunk，而非按「是否打开 Artifact」拆分。  
- **Markdown 渲染路径**（每条消息都用 `elements/response.tsx` → `streamdown`）独占 **~1.8MB**  
- **编辑器 / Artifact 路径**独占 **~1.5MB**

---

## `components/chat.tsx` 完整 Import 树

### 第 1 层 — `chat.tsx` 直接 import

| Import | 类型 | 备注 |
|--------|------|------|
| `@ai-sdk/react` / `ai` | npm | 聊天核心，体量中等 |
| `next/navigation` | framework | 小 |
| `swr` / `swr/infinite` | npm | 小 |
| `@/lib/i18n/provider` | app | 含 zh+en 字典 |
| `./artifact` | **app 重型** | 拉起整个工作台 |
| `./messages` | app | → `message.tsx` → `document-preview` + `streamdown` |
| `./multimodal-input` | app | → `suggested-actions`（motion） |
| `./sidebar-history` | app | 仅为 `getChatHistoryPaginationKey`，打包整文件 |
| `./data-stream-provider` | app | 轻量 |
| UI 组件 / hooks | app | 中等 |

### 第 2 层 — 关键分支

```
chat.tsx
├── Artifact (./artifact)                          ← 静态，最大嫌疑
│   ├── framer-motion
│   ├── artifacts/code/client → CodeEditor → @codemirror/*, codemirror
│   ├── artifacts/text/client → Editor, DiffView → prosemirror-*, streamdown
│   ├── artifacts/sheet/client → SpreadsheetEditor → react-data-grid, papaparse
│   ├── artifacts/image/client → ImageEditor
│   ├── Toolbar → artifactDefinitions (循环依赖 artifact)
│   ├── ArtifactMessages → framer-motion
│   └── VersionFooter → framer-motion
│
├── Messages (./messages)
│   ├── Greeting → framer-motion
│   └── message.tsx
│       ├── elements/response.tsx → streamdown → shiki, katex, remark, rehype
│       ├── document-preview.tsx → CodeEditor + Editor + SpreadsheetEditor  ← 重复拉编辑器
│       ├── message-reasoning.tsx → elements/reasoning → Response → streamdown
│       └── Weather, MessageEditor, ...
│
├── MultimodalInput
│   └── suggested-actions.tsx → framer-motion
│
└── sidebar-history.tsx (getChatHistoryPaginationKey only)
    └── motion + useSWRInfinite 整模块
```

### 第 2 层 — 页面级并行入口（同样进入 mega-chunk）

```
app/(chat)/chat/[id]/page.tsx
└── DataStreamHandler
    ├── artifactDefinitions from ./artifact     ← 未打开 UI 也加载整棵 Artifact 树
    └── getChatHistoryPaginationKey from sidebar-history
```

**BFS 统计：** 从 `chat.tsx` + `data-stream-handler.tsx` 出发，可达 **110 个** 应用源文件。

---

## 依赖分析表

| Dependency | Import Path | Estimated Bundle Impact | Can Dynamic Import? | Priority |
|------------|-------------|-------------------------|---------------------|----------|
| **streamdown** (+ remark/rehype/unified) | `chat.tsx` → `messages.tsx` → `message.tsx` → `elements/response.tsx` → `streamdown` | **~900–1200 kB**（mega-chunk `f506` 主体） | Yes — 可按消息区域 lazy | **P0** |
| **shiki** | 随 `streamdown` 依赖打入（非直接 import）；`streamdown` 的 `dependencies.shiki` | **~400–700 kB**（含在 `f506` 内，包源码 3.7MB） | Yes — 随 streamdown 拆分 | **P0** |
| **katex** | 随 `streamdown` → `rehype-katex` 打入 | **~100–200 kB**（`f506` 内 23 处命中） | Yes — 随 streamdown | **P1** |
| **Artifact 子系统** (`artifact.tsx` + 4 artifacts) | `chat.tsx` → `./artifact`；`data-stream-handler` → `artifactDefinitions` | **~1200–1500 kB**（mega-chunk `168d01` 主体） | **Yes** — 仅打开 Artifact 时加载 | **P0** |
| **prosemirror-*** (model/state/view/schema/markdown/…) | `artifact` → `artifacts/text/client` → `text-editor`, `diffview`；`message` → `document-preview` → `Editor` | **~400–600 kB**（`168d01` 内 27 处 prosemirror 命中） | Yes — 随 Artifact / document-preview | **P0** |
| **@codemirror/* + codemirror** | `artifact` → `artifacts/code/client` → `code-editor`；`document-preview` → `CodeEditor` | **~300–500 kB**（`168d01` 内） | Yes — 随 code artifact | **P1** |
| **react-data-grid** + **papaparse** | `artifact` → `artifacts/sheet/client` → `sheet-editor`；`document-preview` → `SpreadsheetEditor` | **~150–250 kB**（在 `168d01`） | Yes — 随 sheet artifact | **P1** |
| **document-preview.tsx**（三编辑器聚合） | `messages` → `message.tsx` → `document-preview` | 重复拉取 CM + PM + RDG，**叠加在两条路径** | Yes — 消息内按需加载 preview | **P0** |
| **framer-motion** | `artifact`, `toolbar`, `artifact-messages`, `version-footer`, `greeting`, `suggested-actions`, `sidebar-history` | **~80–150 kB**（分散，非主因） | 部分可替换为 CSS transition | **P2** |
| **data-stream-handler → artifact** | `page.tsx` → `DataStreamHandler` → `artifactDefinitions` | 与 `Artifact` 共享 **168d01** chunk，即使用户从未打开 Artifact | Yes — 抽离轻量 `artifact-definitions.ts` | **P0** |
| **sidebar-history**（整模块） | `chat.tsx` 仅 import `getChatHistoryPaginationKey` | **~30–50 kB** + motion；非 mega，但在 route 内 | Yes — 抽到 `sidebar-history-keys.ts` | **P2** |
| **@ai-sdk/react** + **ai** | `chat.tsx` 直接 | **~50–100 kB**（合理必要） | 否 | **P3** |
| **lib/i18n** (zh+en) | 根 layout + chat 组件 | **~60–90 kB**（route chunk `9a0bcd55` 等） | 可按 locale 拆 | **P3** |
| **@xyflow/react** | `ai-elements/*`（canvas, node, edge…） | **0** — 不在 `/chat/[id]` manifest | N/A | — |
| **shiki**（直接 import） | 无应用层直接引用 | 仅通过 streamdown 间接进入 | — | — |
| **react-syntax-highlighter** | 无组件引用 | **0** — 未进入聊天路由 | N/A | — |
| **Image Studio workspace** | `image-studio-workspace.tsx` | **0** — 不在聊天 bundle | N/A | — |
| **remark/rehype**（直接） | 无；经 streamdown 间接 | 含在 streamdown 体积内 | 随 streamdown | **P1** |

---

## 为何是 4399 kB？分层加法

| 层级 | 体积 | 说明 |
|------|------|------|
| Shared JS | 522 kB | Next/React 运行时 + polyfill（全站） |
| Mega-chunk `f506` | 1776 kB | Streamdown / Shiki / KaTeX / markdown 栈 |
| Mega-chunk `168d01` | 1527 kB | Artifact + Prosemirror + CodeMirror + Motion + DataGrid |
| 其余 route chunks | 573 kB | Chat layout 壳、i18n、sidebar、Next 路由代码等 |
| **First Load 合计** | **4399 kB** | Shared ∪ Route 去重 |

---

## 回答：3.3 MB 到底是什么？

| 成分 | 约占比 | 说明 |
|------|--------|------|
| **Markdown 渲染（streamdown + shiki + katex）** | **~54%** of Route JS | 每条消息渲染都走 `Response` → `Streamdown` |
| **Artifact 工作台（编辑器全家桶）** | **~39%** of Route JS | 代码+文档+表格+图片 artifact，静态 import |
| **其余（layout、i18n、SWR、AI SDK）** | **~15%** | 相对合理 |

**不是主因的怀疑对象（已排除）：**

- `@xyflow/react` — 不在 `/chat/[id]` client manifest
- Image Studio / `PanelGroup` — 不在聊天路由
- `react-syntax-highlighter` — 无引用链
- 直接 `shiki` import — 无；仅 streamdown  transitive
- UI V2 Motion/Blur 首页路径 — 见 `perf-build-report.md`，与聊天 4.4MB 无关

---

## 推荐拆分顺序（供 Task 7，本文不实施）

| 顺序 | 动作 | 预期收益 |
|------|------|----------|
| 1 | `next/dynamic` 拆 `Artifact`（`ssr: false`） | Route JS **−1.5MB 级** |
| 2 | `artifactDefinitions` 抽到轻量模块，`DataStreamHandler` 断开对 `artifact.tsx` 静态依赖 | 避免无 UI 也加载 168d01 |
| 3 | `document-preview` + 三编辑器 dynamic | 消息路径不再重复拉编辑器 |
| 4 | `Streamdown` / `Response` lazy（或替换轻量 markdown） | Route JS **−1.0–1.5MB 级** |
| 5 | `getChatHistoryPaginationKey` 独立文件 | 小但简单 |
| 6 | framer-motion 局部替换 CSS | 边际 |

**保守目标：** `/chat/[id]` First Load **< 2200 kB**（−50%）

---

## 分析方法记录

1. `pnpm build`（Next.js 16.0.10 Turbopack）
2. 解析 `.next/server/app/(chat)/chat/[id]/page_client-reference-manifest.js`
3. `static/chunks/*.js` 文件体积求和
4. 从 `chat.tsx` + `data-stream-handler.tsx` BFS 静态 import 树（110 文件）
5. Mega-chunk 内字符串特征计数（shiki/prosemirror/codemirror/streamdown 等）
6. 交叉引用 [`docs/perf-build-report.md`](perf-build-report.md)

**原始数据：** `/tmp/chat-bundle-raw.json`、`/tmp/chat-import-tree.json`（本地，未提交）

---

## 附录：Route 全部 18 Chunks

| Chunk | 体积 | 备注 |
|-------|------|------|
| `f506c5750ffe2cb0.js` | 1776 kB | Mega — markdown/shiki |
| `168d01e2ef2bdbe4.js` | 1527 kB | Mega — artifact/editors |
| `6ec2bac939d71372.js` | 121 kB | 辅助（含部分 framer） |
| `9a0bcd55cb5ab37c.js` | 87 kB | 根 layout：sonner, next-auth, i18n |
| `7b6323af4c3c7fb6.js` | 49 kB | |
| `dea3750779d7362e.js` | 37 kB | chat layout |
| `1b973a24c24bf21b.js` | 36 kB | |
| `e5df4913affe684c.js` | 33 kB | |
| `bbb6bee7eb9b78d2.js` | 30 kB | |
| `02a48cd68cc79281.js` | 28 kB | |
| `d6922e91f318a62e.js` | 27 kB | Next 路由 |
| `0991d32e5e21a59c.js` | 27 kB | |
| `77d8c189c423d470.js` | 23 kB | |
| `621351ded6590aea.js` | 23 kB | |
| `80651e328ae09d3b.js` | 23 kB | |
| `6e49cb18b8f0c2a2.js` | 19 kB | |
| `830b1f7eaec54608.js` | 10 kB | |
| `412e72988fda8247.js` | 0 kB | 空占位 |
