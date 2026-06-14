# Build Performance Report (P00 + P15)

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Commit:** `a42c7326`  
**Next.js:** 16.0.10 (Turbopack, Cache Components)  
**Build ID:** `qgHGUYHEZddjMPD7ZnDnn`

> 本报告仅做度量与分析，**未修改任何业务代码**。

---

## Executive Summary — 真正瓶颈在哪？


| 排名  | 瓶颈                                                         | 影响面                   | 量级                                                  |
| --- | ---------------------------------------------------------- | --------------------- | --------------------------------------------------- |
| 1   | `**/chat/[id]`、`/chat/new` 路由 JS**                         | 聊天页首屏 + hydration     | **First Load ~4.4 MB**（Route JS ~3.9 MB）            |
| 2   | **巨型 chunk `f506c5750ffe2cb0.js` + `168d01e2ef2bdbe4.js`** | 仅聊天路由加载               | **1.78 MB + 1.53 MB**（来自 `components/chat.tsx` 依赖树） |
| 3   | **Chat layout 共享壳（Sidebar + i18n + Session）**              | 所有 `(chat)` 路由含首页 `/` | Shared **522 kB** + layout chunks **~380 kB**       |
| 4   | **首页默认封面 PNG**（非 JS，但影响 LCP）                               | 首页视觉完成                | **~4.5 MB 图片**（见附录）                                 |
| 5   | **Dashboard UI 改版**                                        | 首页 bundle             | **仅 +31 kB** First Load（见 P00 回归）                   |


**结论：**

- **UI 改版（dashboard + sidebar 样式）并未显著增大 JS bundle**；与 `main` 几乎相同，首页仅比 dashboard 引入前增加 ~31 kB。
- **最大 JS 瓶颈是聊天页**，不是首页 React 渲染本身。
- **Framer Motion 未进入首页关键路径**（9 个文件、53 处引用，主要在 `artifact.tsx` / `toolbar.tsx`，随聊天页加载）。
- **P15 运行时 Profiler / why-did-you-render 未在本轮执行**（需 dev 环境、不修改 production bundle）；下文为静态结构审计。

---

## P00 — UI Regression Diff

### 对比方法

在同一机器上分别 `pnpm build`，解析 `.next/server/app/**/page_client-reference-manifest.js` 与 `static/chunks/*.js` 文件大小，计算：

- **Shared JS** = `build-manifest.json` 的 `rootMainFiles` + `polyfillFiles`
- **Route JS** = 该路由 `client-reference-manifest` 中所有 client chunks 之和
- **First Load JS** = Shared JS ∪ Route JS（去重求和）

### 三版对比（关键路由）


| 路由                  | pre-dashboard `db6f5c86` | pre-ui-update `bd9b6165` | **当前** `a42c7326` | Δ 当前 vs pre-dashboard |
| ------------------- | ------------------------ | ------------------------ | ----------------- | --------------------- |
| `/`                 | 995 kB                   | 1025 kB                  | **1026 kB**       | **+31 kB**            |
| `/chat/[id]`        | 4394 kB                  | 4398 kB                  | **4399 kB**       | +5 kB                 |
| `/queue/[id]`       | 1414 kB                  | 1296 kB                  | **1296 kB**       | **−118 kB**           |
| `/studio/[id]`      | 1055 kB                  | 934 kB                   | **934 kB**        | −121 kB               |
| **Total client JS** | 5638 kB                  | 5848 kB                  | **5849 kB**       | +211 kB               |


### P00 子项静态审计


| 子项                          | 发现                                                              | 是否首页热点                                                            |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| **P00.1 Framer Motion**     | 9 个文件、53 处 `motion.` / `AnimatePresence`；**无 `layoutId`**       | 否 — 绑定 `artifact.tsx`、`toolbar.tsx` 等聊天组件                         |
| **P00.2 Resize Panel**      | 仅 `image-studio-workspace.tsx` 使用 `PanelGroup`                  | 否 — 仅 `/studio/[id]`                                              |
| **P00.3 Home Client 化**     | `app/(chat)/page.tsx`、`home-dashboard.tsx` **无** `"use client"` | 壳为 Server Component；子组件 `home-recent-*`、`home-stats-row` 为 Client |
| **P00.4 Tailwind 动态 class** | `home-*` 组件使用 `cn()`，规模小                                        | 低风险 — 需 Profiler 确认 SWR 返回后是否连击 render                            |
| **P00.5 backdrop-blur**     | 全库仅 5 处（portal header、message hover、weather）                    | 否 — 首页/侧栏无大面积 glass                                               |


### P00 结论

**「换 UI 后变慢」若指首页：**

- JS 侧 dashboard 改版贡献 **~31 kB**，不是数量级问题。
- 更可能叠加因素：**4.5 MB 封面 PNG（LCP）** + **chat layout 共享壳 ~900 kB 级 hydration** + **首页 3 个 SWR 客户端组件**。

**若指点击/输入卡：优先查 `/chat` 路由 4.4 MB 依赖树，而非 Motion。**

---

## Route Size Table（全部页面路由）

Shared JS（所有页面共用）: **522 kB**（6 chunks）


| #   | Route               | First Load JS | Route JS | Chunks | 渲染类型                |
| --- | ------------------- | ------------- | -------- | ------ | ------------------- |
| 1   | `/chat/[id]`        | **4399 kB**   | 3877 kB  | 18     | ◐ Partial Prerender |
| 2   | `/chat/new`         | **4399 kB**   | 3877 kB  | 18     | ◐                   |
| 3   | `/queue/[id]`       | 1296 kB       | 775 kB   | 16     | ◐                   |
| 4   | `/queue/new`        | 1270 kB       | 748 kB   | 15     | ◐                   |
| 5   | `**/`**             | **1026 kB**   | 504 kB   | 14     | ◐                   |
| 6   | `/studio/[id]`      | 934 kB        | 413 kB   | 15     | ◐                   |
| 7   | `/queue`            | 911 kB        | 390 kB   | 14     | ◐                   |
| 8   | `/products`         | 902 kB        | 380 kB   | 14     | ◐                   |
| 9   | `/image-plans/new`  | 901 kB        | 379 kB   | 14     | ◐                   |
| 10  | `/chat`             | 898 kB        | 376 kB   | 14     | ◐                   |
| 11  | `/studio`           | 898 kB        | 376 kB   | 14     | ◐                   |
| 12  | `/image-plans`      | 891 kB        | 369 kB   | 13     | ◐                   |
| 13  | `/image-plans/[id]` | 889 kB        | 367 kB   | 13     | ◐                   |
| 14  | `/studio/new`       | 868 kB        | 346 kB   | 12     | ◐                   |
| 15  | `/login`            | 718 kB        | 196 kB   | 7      | ○ Static            |
| 16  | `/register`         | 718 kB        | 197 kB   | 7      | ○ Static            |
| 17  | `/account`          | 708 kB        | 187 kB   | 8      | ○ Static            |
| 18  | `/platform`         | 707 kB        | 185 kB   | 8      | ○ Static            |
| 19  | `/pricing`          | 706 kB        | 184 kB   | 8      | ○ Static            |
| 20  | `/admin`            | 703 kB        | 181 kB   | 8      | ○ Static            |
| 21  | `/orders`           | 699 kB        | 177 kB   | 8      | ○ Static            |
| 22  | `/billing/success`  | 698 kB        | 177 kB   | 8      | ○ Static            |
| 23  | `/billing/cancel`   | 697 kB        | 175 kB   | 8      | ○ Static            |


**Total unique client chunks:** 57  
**Total client JS (all chunks):** 5849 kB

---

## Top 10 — First Load JS（页面）


| Rank | Route              | First Load JS |
| ---- | ------------------ | ------------- |
| 1    | `/chat/[id]`       | 4399 kB       |
| 2    | `/chat/new`        | 4399 kB       |
| 3    | `/queue/[id]`      | 1296 kB       |
| 4    | `/queue/new`       | 1270 kB       |
| 5    | `/`                | 1026 kB       |
| 6    | `/studio/[id]`     | 934 kB        |
| 7    | `/queue`           | 911 kB        |
| 8    | `/products`        | 902 kB        |
| 9    | `/image-plans/new` | 901 kB        |
| 10   | `/chat`            | 898 kB        |


---

## Top 10 — Chunks（按文件体积）


| Rank | Chunk                 | Size        | 主要归属                                        |
| ---- | --------------------- | ----------- | ------------------------------------------- |
| 1    | `f506c5750ffe2cb0.js` | **1776 kB** | `/chat/[id]` 独占；入口 `components/chat.tsx`    |
| 2    | `168d01e2ef2bdbe4.js` | **1527 kB** | `/chat/[id]` 独占；入口 `components/chat.tsx`    |
| 3    | `2ead7c9384d3a5a6.js` | 325 kB      | `/queue/[id]`                               |
| 4    | `b29c3c6f3488cc67.js` | 325 kB      | `/queue/[id]`                               |
| 5    | `9bb1654242bdb0af.js` | 197 kB      | **Shared**（全站 rootMain）                     |
| 6    | `cbbaf3456aac2788.js` | 166 kB      | 多路由                                         |
| 7    | `0c3eec71dc8ca693.js` | 121 kB      | **首页** home-recent-* + language-switcher    |
| 8    | `6ec2bac939d71372.js` | 121 kB      | `/chat/[id]`                                |
| 9    | `a6dad97d9634a72d.js` | 110 kB      | **Shared**（polyfill）                        |
| 10   | `9a0bcd55cb5ab37c.js` | 87 kB       | 根 layout：sonner、next-auth、**i18n/provider** |


---

## Shared Chunks 排序


| Rank | Chunk                           | Size       | 说明                    |
| ---- | ------------------------------- | ---------- | --------------------- |
| 1    | `9bb1654242bdb0af.js`           | 197.4 kB   | Next.js / React 运行时主包 |
| 2    | `a6dad97d9634a72d.js`           | 110.0 kB   | Polyfill              |
| 3    | `56bb487dd8b76498.js`           | 85.5 kB    | Framework             |
| 4    | `6f19e5530c6e86b0.js`           | 83.7 kB    | Framework             |
| 5    | `ff1efc361a23ec02.js`           | 35.4 kB    | Framework             |
| 6    | `turbopack-558a7ea22490c08d.js` | 9.7 kB     | Turbopack runtime     |
|      | **合计**                          | **522 kB** |                       |


---

## 首页 `/` — Route JS 构成（504 kB）

首页 Route JS 不含聊天巨型 chunk。主要模块：


| 模块                                                                          | 所在 chunk                | 约大小                  |
| --------------------------------------------------------------------------- | ----------------------- | -------------------- |
| `home-recent-projects.tsx` + `home-recent-chats.tsx` + `home-stats-row.tsx` | `0c3eec71dc8ca693.js` 等 | ~121 kB              |
| `lib/i18n/provider.tsx`（zh+en 字典）                                           | `9a0bcd55cb5ab37c.js`   | ~87 kB               |
| `app-sidebar.tsx` + `ui/sidebar.tsx`                                        | layout chunks           | ~30–37 kB × 多 chunk  |
| `next/dist/client/script.js`（**Pyodide beforeInteractive**）                 | layout chunks           | 分布于多个 19–37 kB chunk |


**首页 First Load 1026 kB ≈ Shared 522 kB + Chat Layout ~380 kB + Home Route ~124 kB**

---

## P15 — React Render Audit（静态结构，未装 wdyr）

### 规模指标


| 指标                            | 数值                                            |
| ----------------------------- | --------------------------------------------- |
| `"use client"` 文件（`.tsx`）     | **~130**                                      |
| Framer Motion 引用              | **9 文件 / 53 处**                               |
| `layoutId`                    | **0**                                         |
| `PanelGroup` / `ResizeHandle` | **1 文件**（image-studio）                        |
| `backdrop-blur` 类             | **5 处**（非首页主体）                                |
| i18n 字典源码                     | zh 30 kB + en 31 kB（打进 `9a0bcd55cb5ab37c.js`） |


### 首页渲染边界（hydration 热点）

```
app/(chat)/layout.tsx          ← Server，但挂载 Client：Sidebar、DataStream、Pyodide Script
  └─ app/(chat)/page.tsx       ← Server（HomeDashboard）
       └─ home-dashboard.tsx   ← Server
            ├─ home-recent-projects.tsx   ← Client + useSWR
            ├─ home-recent-chats.tsx      ← Client + useSWR
            └─ home-stats-row.tsx         ← Client + useSWR × 2
```

**静态推断的 re-render 风险点（需 Profiler / wdyr 确认）：**

1. `**I18nProvider`**（根 layout）— `useEffect` 读 cookie 触发二次 render；`t` 函数每次新建可能导致 Consumer 全树更新
2. `**SidebarMainNav**` — `useSWR('/api/gw/auth/me')` + `useSWR('/api/queue/jobs')`；任一返回触发侧栏 render
3. **首页 3 个 SWR 子组件** — 独立 fetch，数据返回时可能连续 3 轮 commit（非 necessarily 全页，但无 `memo`）
4. `**sidebar-history.tsx`** — 含 `motion.div` + `useSWRInfinite`；展开历史时 Motion 动画叠加

### 未执行项（下一步，仍不修改代码）

- [ ] React DevTools Profiler：录 `HomeDashboard` / `Sidebar` / `ImageStudioWorkspace` 10s，查连续 render
- [ ] Dev-only 安装 `@welldone-software/why-did-you-render`，验证 same-props rerender
- [ ] Chrome Rendering → Paint Flashing：滚动首页/侧栏

---

## 附录 A — 首页图片（非 JS，影响 LCP）


| 文件                                          | 体积          |
| ------------------------------------------- | ----------- |
| `public/images/ImageStudio.png`             | 2.2 MB      |
| `public/images/ImageRequirementsStudio.png` | 1.3 MB      |
| `public/images/ProductInfo.png`             | 964 KB      |
| **合计**                                      | **~4.5 MB** |


首页 `home-recent-projects.tsx` 用原生 `<img>` 加载以上 URL — **影响 LCP，不影响 INP/点击卡顿**。

---

## 附录 B — 度量方法

```bash
pnpm build
# 解析 .next/build-manifest.json、client-reference-manifest.js、static/chunks/*.js
# 对比 commit: db6f5c86 (pre-dashboard), bd9b6165 (pre-ui), a42c7326 (current)
```

原始 JSON 数据（本地）：`/tmp/perf-build-data.json`、`/tmp/perf-build-data-main.json`、`/tmp/perf-build-data-pre-ui.json`

---

## 建议的下一步（仍属分析，非实施）

1. **聊天路由 code-split**：`chat.tsx` → 1.78+1.53 MB 两 chunk 是最大单项；用 `next/dynamic` 拆 `artifact`、`code-editor`、`text-editor`
2. **首页**：图片 WebP + `next/image`（LCP）；合并 SWR（减少连续 render）；Pyodide 移出 layout
3. **P15 运行时**：dev 环境跑 Profiler + wdyr，验证 `I18nProvider` / `SidebarMainNav` 是否 same-props rerender

