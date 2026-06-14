# Chat Bundle After Phase 1

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Commit:** `446f85e8`  
**Build ID:** `CTeYNoxMwPD8cSAG17jVo`  
**Next.js:** 16.0.10 (Turbopack)  
**Route:** `/chat/[id]`

> 仅测量，未修改代码。对比基准：[`docs/chat-bundle-analysis.md`](chat-bundle-analysis.md)（commit `a42c7326`）。

---

## Phase 1 已完成的优化

| Step | 内容 |
|------|------|
| 7A | `chat.tsx` — `next/dynamic` 加载 Artifact（`isVisible` 时） |
| 7B | `artifact-definitions.ts` — DataStreamHandler 与 `artifact.tsx` 解耦 |
| 7C | `document-preview` — 移除首包编辑器；`message.tsx` dynamic 加载 preview |

---

## 核心指标对比

| Metric | Before | After | Delta |
|--------|--------|-------|-------|
| **First Load JS** | **4399 kB** | **3314 kB** | **−1085 kB (−24.7%)** |
| **Route JS** | **3877 kB** | **2792 kB** | **−1085 kB (−28.0%)** |
| **Shared JS** | **522 kB** | **522 kB** | **≈0 kB** |
| **Route chunks 数** | 18 | 19 | +1 |
| **Mega-chunk 数量（首包）** | 2（合计 3303 kB） | **1**（1776 kB） | **−1 mega / −1527 kB 级** |

### 解读

- **Shared JS 不变** — 优化集中在 `/chat/[id]` 路由专属 chunk，未动全站 runtime。
- **Route JS −28%** — 主要来自移除首包中的 **Artifact 编辑器树**（原 `168d01...` **1527 kB**）与 **document-preview 编辑器重复**（原 `d76cab...` 路径约 **1099 kB** 级）。
- **First Load 未达分析文档保守目标 2200 kB** — 剩余最大单项为 **streamdown/shiki**（`f506...` **1776 kB**），占 After Route JS 的 **64%**。

---

## Before → After：Mega-Chunk 变化

| Chunk | Before（首包） | After（首包） | 说明 |
|-------|----------------|---------------|------|
| `f506c5750ffe2cb0.js` | **1776 kB** ✓ | **1776 kB** ✓ | streamdown + shiki + katex（未动） |
| `168d01e2ef2bdbe4.js` | **1527 kB** ✓ | **已移出首包** | 原 Artifact + CM + PM + DataGrid |
| `d76cabcefd736371.js` | — | **已移出首包** | 7B 中间态；7C 后不再进首包 |
| `c54f094355c85197.js` | — | **1064 kB（lazy）** | 编辑器 + Artifact 按需 chunk |
| `16b360b58cfe79fe.js` | — | **385 kB** ✓ | chat 壳 + ai-sdk + messages（新 hash） |

---

## After：首包 Top 10 Chunks（Route entry）

| # | Chunk | 体积 | 备注 |
|---|-------|------|------|
| 1 | `f506c5750ffe2cb0.js` | **1776 kB** | streamdown / shiki / katex / remark |
| 2 | `16b360b58cfe79fe.js` | **385 kB** | chat.tsx、messages、ai-sdk、dynamic 壳 |
| 3 | `8a3772c1beb52bb7.js` | **116 kB** | 辅助 route chunk |
| 4 | `9a0bcd55cb5ab37c.js` | **87 kB** | i18n、sonner、next-auth |
| 5 | `3b0c7d9471fc2318.js` | **73 kB** | layout / sidebar 相关 |
| 6 | `1486e95e3fd6c115.js` | **43 kB** | |
| 7 | `cee36b17c2dc6eae.js` | **42 kB** | |
| 8 | `9cf7cd3e7c22bb37.js` | **37 kB** | |
| 9 | `fcf7a5072f1ba95b.js` | **30 kB** | |
| 10 | `bbb6bee7eb9b78d2.js` | **30 kB** | |

**首包 Top 10 合计：** ~2619 kB（占 Route JS **94%**）

---

## After：剩余最大的 10 个 Chunk（全库，含 lazy）

| # | Chunk | 体积 | 在 `/chat/[id]` 首包？ | 推测内容 |
|---|-------|------|------------------------|----------|
| 1 | `f506c5750ffe2cb0.js` | **1776 kB** | **是** | streamdown + shiki |
| 2 | `c54f094355c85197.js` | **1064 kB** | **否（lazy）** | CodeMirror + ProseMirror + DataGrid + Artifact |
| 3 | `16b360b58cfe79fe.js` | **385 kB** | **是** | chat / messages 主体 |
| 4 | `2ead7c9384d3a5a6.js` | **325 kB** | **否（lazy）** | Artifact UI 子 chunk |
| 5 | `b29c3c6f3488cc67.js` | **325 kB** | **否（lazy）** | Artifact UI 子 chunk |
| 6 | `9bb1654242bdb0af.js` | **197 kB** | Shared | Next/React 运行时 |
| 7 | `cbbaf3456aac2788.js` | **166 kB** | **否（lazy）** | 其他路由 / 异步 |
| 8 | `8a3772c1beb52bb7.js` | **116 kB** | **是** | route 辅助 |
| 9 | `a6dad97d9634a72d.js` | **110 kB** | Shared | polyfill |
| 10 | `9a0bcd55cb5ab37c.js` | **87 kB** | **是** | i18n provider |

---

## After：Lazy Top 10（不在首包 manifest）

| # | Chunk | 体积 | 触发场景 |
|---|-------|------|----------|
| 1 | `c54f094355c85197.js` | **1064 kB** | 打开 Artifact 面板 |
| 2 | `2ead7c9384d3a5a6.js` | **325 kB** | Artifact dynamic import |
| 3 | `b29c3c6f3488cc67.js` | **325 kB** | Artifact dynamic import |
| 4 | `9bb1654242bdb0af.js` | **197 kB** | Shared（亦在 rootMainFiles） |
| 5 | `cbbaf3456aac2788.js` | **166 kB** | 其他异步路由 |
| 6 | `a6dad97d9634a72d.js` | **110 kB** | Shared polyfill |
| 7 | `6f19e5530c6e86b0.js` | **84 kB** | Shared |
| 8 | `368a7a5aba0155b6.js` | **59 kB** | Shared |
| 9 | `e58cbd3182602e56.js` | **55 kB** | document-preview dynamic |
| 10 | `9119c7a40a28dade.js` | **51 kB** | 异步 |

**用户只浏览聊天、不打开 Artifact、无 document tool：** 额外下载 **0 kB** lazy 编辑器 chunk（`c54f094...` 等）。

---

## Shared JS 构成（After，521.7 kB）

| Chunk | 体积 |
|-------|------|
| `9bb1654242bdb0af.js` | 197 kB |
| `a6dad97d9634a72d.js` | 110 kB |
| `6f19e5530c6e86b0.js` | 84 kB |
| `368a7a5aba0155b6.js` | 59 kB |
| `02e2b7f6610371c6.js` | 42 kB |
| `bd98baab39aa2af4.js` | 21 kB |
| `turbopack-8c9c8706c627b8d6.js` | 10 kB |

---

## 验证结论

| 目标 | 结果 |
|------|------|
| Artifact 不进首包 | ✅ `168d01...` 消失；`c54f094...` 仅 lazy |
| DataStreamHandler 不解耦拉整树 | ✅ `artifact-definitions.ts` 轻量内联 |
| document-preview 不进首包编辑器 | ✅ `d76cab...` 类编辑器 chunk 移出首包 |
| 功能路径保留 | ✅ 打开 Artifact 时 lazy 加载 ~1064 kB 编辑器 chunk |

**Phase 1 净收益：First Load −1085 kB（−24.7%）。**

**Phase 2 建议目标：** `f506...` streamdown/shiki（**~1776 kB**）— 占 After 首包 **54%**，为下一最大单项。

---

## 度量方法

```bash
pnpm build
# Shared: .next/build-manifest.json → polyfillFiles + rootMainFiles
# Route:  .next/server/app/(chat)/chat/[id]/page_client-reference-manifest.js
#          → 所有 static/chunks/*.js 引用求和
# First Load: Shared ∪ Route chunks 去重求和
```

**对比基准 commit：** `a42c7326`（见 `chat-bundle-analysis.md`）  
**测量 commit：** `446f85e8`（7A + 7B + 7C 全部合入）
