---
name: 全站 Latency 排查与优化
overview: 系统性排查并逐项验证、解决全站 latency 问题。最高优先级为 UI 改版回归对比（P00）与 React 渲染审计（P15），再覆盖图片、Pyodide、API 瀑布、Chat 流式、队列异步、bundle、基础设施等。每个问题先度量再修复。
todos:
  - id: p00-ui-regression
    content: "P00 最高优先：UI 改版前后 build diff + Profiler 对比 HomeDashboard/Sidebar/Workspace"
    status: pending
  - id: p00-sub-audits
    content: "P00.1–P00.5：Framer Motion / Resize Panel / Client 化 / Tailwind cn / backdrop-blur 专项 grep+Profiler"
    status: pending
  - id: p15-render-audit
    content: "P15：why-did-you-render + memo/useMemo 修复 Sidebar/RecentProjects/StatsRow/Workspace 无效重渲染"
    status: pending
  - id: setup-baseline
    content: "Phase 0：建立网络层基线——Network TTFB/LCP/传输量，区分国内/海外"
    status: pending
  - id: p01-cover-images
    content: "P01 验证+修复：首页默认封面 PNG 4.5MB → WebP + next/image"
    status: pending
  - id: p02-blob-covers
    content: "P02 验证+修复：Studio 生成图封面走 next/image 远程优化"
    status: pending
  - id: p03-pyodide
    content: "P03 验证+修复：Pyodide 从 chat layout 移除，code artifact 按需加载"
    status: pending
  - id: p04-home-api-waterfall
    content: "P04 验证+修复：首页 API 合并为 /api/home/dashboard + SSR 首屏数据"
    status: pending
  - id: p05-usage-overfetch
    content: "P05 验证+修复：首页 usage 仅拉 month count"
    status: pending
  - id: p06-sidebar-queue-defer
    content: "P06 验证+修复：首页跳过 /api/queue/jobs"
    status: pending
  - id: p08-chat-buffering
    content: "P08 验证+修复：Chat send 边流边显示"
    status: pending
  - id: p09-chat-preflight
    content: "P09 验证+修复：Chat pre-flight 并行化"
    status: pending
  - id: p10-queue-blocking
    content: "P10 验证+修复：Listing transition 异步化"
    status: pending
  - id: p07-i18n-bundle
    content: "P07 验证+修复：i18n 按 locale 动态 import"
    status: pending
  - id: p12-bundle-split
    content: "P12 验证+修复：重依赖 next/dynamic 懒加载"
    status: pending
  - id: p11-queue-pagination
    content: "P11 验证+修复：队列列表分页"
    status: pending
  - id: p13-infra-geo
    content: "P13 验证+记录：Vercel / DB / Gateway 地理链路"
    status: pending
  - id: p14-swr-dedup
    content: "P14 验证+修复：统一 useMe SWR"
    status: pending
  - id: final-regression
    content: "Phase 末：Lighthouse + Profiler + 功能回归 + 单元测试"
    status: pending
isProject: false
---

# 全站 Latency 排查与优化计划

## 核心判断

若症状是 **「换了一套 UI 后立刻变慢」**，且表现为：

- 点击卡顿、切页卡顿、输入卡顿（而不只是首屏图片慢）

则 **~70% 概率问题在前端渲染层**（Hydration / Motion / 无效 Re-render / Client 化），而非后端 API 或图片 LCP。

| 症状类型 | 更可能原因 |
|----------|------------|
| 首屏白很久、图片晚出现 | P01 图片、P03 Pyodide、网络 |
| 点击/拖动/输入卡 | **P00、P15**、P00.1 Motion、P00.2 Resize、P00.5 blur |
| 发消息后久无字 | P08 Chat 缓冲、P09 pre-flight、P13 链路 |
| 生成 Listing 转圈久 | P10 队列阻塞、P13 链路 |

本计划对**网络层**和**React 渲染层**均做完整排查；渲染层（P00、P15）为**最高优先级**，排在 Phase 0 之前。

```mermaid
flowchart LR
  subgraph verify [每个问题统一流程]
    H[假设] --> M[度量验证]
    M --> D{成立?}
    D -->|是| F[修复]
    D -->|否| S[记录并跳过]
    F --> R[回归验证]
  end
```

---

## P00 — UI Regression Diff（最高优先级，Phase 0 之前）

**假设**：最近 UI 改版（`feature/UI_V2` 等）引入了大量 Client Component、动画、重渲染或 hydration 开销，导致交互卡顿；**图片主要影响 LCP，不解释点击/切页/输入卡顿**。

**对比分支**（本仓库实际分支名，执行时确认 tag/commit）：

```bash
# 改版后（当前 UI）
git checkout feature/UI_V2   # 或 features/latency_improvements / main

pnpm build
# 记录：First Load JS / Route JS / Shared JS（Next build 输出）

# 改版前（基线）
git checkout main            # 或找到 UI_V2 之前的 merge base commit
pnpm build
# 同样记录三项 JS 指标
```

若不存在 `ui-redesign` / `before-ui-redesign` 分支，用 `git log --oneline feature/UI_V2` 找到 UI 合并点，对 **merge base vs HEAD** 做 diff。

**React DevTools Profiler 验证**（改版后分支，开发环境）：

对以下根组件各录 10–20s 典型操作：

| 组件 | 操作 | 看什么 |
|------|------|--------|
| `HomeDashboard` | 打开 `/`，等待 SWR 完成 | 是否 `render → render → render → render` 连续重渲染 |
| `AppSidebar` + `SidebarMainNav` | 展开/收起、切换 nav | 子树是否跟着整页 render |
| `ImageStudioWorkspace` / Queue 详情 | 拖动 ResizeHandle | Sidebar、Chat 是否一起 Render |

**成功标准**：

1. 产出 **UI 改版前后 bundle 对比表**（Route / Shared / First Load JS 差异最大的 3 条路由）
2. 产出 **Profiler 报告**：列出 commit 次数 Top 5 组件及触发原因（props 变 / context 变 / parent render）
3. 明确「改版引入的最大回归点」供 P15 针对性修复

**产出文件**：`docs/perf-ui-regression.md`

---

### P00.1 — Framer Motion 审计（高度怀疑）

**假设**：Dashboard 改版大量引入 `<motion.div>`、`AnimatePresence`、`layout` / `layoutId`，导致每次 state 变化触发布局动画与全树重算。

**当前代码库快照**（执行时重新 grep）：

```bash
rg "motion\.|AnimatePresence|layoutId" --glob "*.tsx"
rg "from \"framer-motion\"|from 'framer-motion'" --glob "*.tsx"
```

**已知使用点**（需对照 UI 分支 diff 看是否为新增）：

- [`components/artifact.tsx`](components/artifact.tsx) — 大量 `AnimatePresence` + `motion.div`
- [`components/toolbar.tsx`](components/toolbar.tsx)
- [`components/suggestion.tsx`](components/suggestion.tsx)
- [`components/greeting.tsx`](components/greeting.tsx)
- [`components/sidebar-history.tsx`](components/sidebar-history.tsx)
- [`components/suggested-actions.tsx`](components/suggested-actions.tsx)

**验证**：

- UI 分支 vs main：`git diff main...feature/UI_V2 --stat -- "**/*.tsx"` 过滤 motion 相关
- Profiler：打开 sidebar history / artifact 时 commit 次数是否飙升

**修复**（按验证结果）：

1. 非必要动画改为 CSS `transition`（`transform`/`opacity` only）
2. 移除首页/侧栏常驻组件上的 `layout` / `layoutId`
3. `AnimatePresence` 仅保留在真正进出场 UI（dialog、artifact 展开）
4. 侧栏列表项用 `React.memo` + 稳定 key

**成功标准**：Profiler 下典型导航 commit 总数下降 50%+。

---

### P00.2 — Resize Panel 全树重渲染

**假设**：Image Studio / Queue / Copy Studio 使用 `PanelGroup` + `PanelResizeHandle`，且整个 Workspace 为 `"use client"`；拖动一次触发 Sidebar + Chat + Workspace 一起 render。

**当前使用点**：

- [`components/image-studio/image-studio-workspace.tsx`](components/image-studio/image-studio-workspace.tsx) — `PanelGroup` / `PanelResizeHandle`

**验证**：

- Profiler：拖动 resize handle 时记录 `AppSidebar`、`Chat`、`ImageStudioWorkspace` 是否同帧 commit
- 检查 panel `onLayout` / resize state 是否放在过高层 context

**修复**：

1. Resize 状态下沉到 workspace 子树，避免 bubble 到 layout
2. `React.memo` 包裹 Sidebar、与 workspace 无关的 chat chrome
3. 评估 `autoSaveId` / defaultSize 是否导致每次 drag 写 cookie → 全树更新

**成功标准**：拖动 panel 时仅 workspace 相关子树 commit。

---

### P00.3 — Home 页面 Client 化

**假设**：UI 重构把首页从 Server Component 改成 `"use client"`，导致 SSR↓、Hydration↑、Bundle↑。

**当前状态**（执行时复查）：

- [`app/(chat)/page.tsx`](app/(chat)/page.tsx) — **无** `"use client"`（仍是 Server Component）
- [`components/home/home-dashboard.tsx`](components/home/home-dashboard.tsx) — **无** `"use client"`（Server Component 壳）
- 但子组件均为 Client：`home-recent-projects.tsx`、`home-recent-chats.tsx`、`home-stats-row.tsx`

**验证**：

```bash
pnpm build
# 查看 / 路由标记：○ static / ● dynamic / ƒ server
# 对比 UI 分支 vs main 的 page.tsx、home-dashboard.tsx 是否新增 "use client"
```

**修复**：

1. 保持 `page.tsx` + `home-dashboard.tsx` 为 Server Component
2. 仅交互叶子（SWR、router）保留 `"use client"`
3. 静态块（`HomeWelcome`、`HomeFeatureCards`、`HomeQuickActions`）保持 Server，减少 hydration 边界

**成功标准**：`/` 路由 First Load JS 不高于改版前；hydration 节点数减少（React DevTools Components 树对比）。

---

### P00.4 — Tailwind 动态 class 累积

**假设**：大量 `className={cn(isDark && "...", isActive && "...", ...)}` 在 `cards.map(...)` 中每次 render 重新计算。

**验证**：

```bash
rg "className=\{cn\(" components/home components/sidebar components/queue --glob "*.tsx"
```

- Profiler：SWR 数据返回瞬间（`isLoading → false`）是否触发所有卡片同时 re-render

**修复**：

1. 列表项抽 `memo(ProjectCard)`，props 稳定化
2. 静态 class 提为模块级常量；仅动态部分传入
3. 避免在 map 内联创建对象/函数

**成功标准**：SWR 单次更新仅受影响叶子 commit，非整页 3–5 轮连击。

---

### P00.5 — 背景模糊 / Glass Morphism GPU 开销

**假设**：`backdrop-blur` / `blur-xl` / `blur-3xl` 在 Safari 与低端机上导致持续重绘，表现为滚动/动画卡顿。

**验证**：

```bash
rg "backdrop-blur|blur-xl|blur-3xl|blur-2xl" components app --glob "*.tsx"
```

- Chrome DevTools → Rendering → **Paint Flashing**：滚动首页/侧栏是否持续闪绿
- 对比 UI 分支新增 blur 类名数量

**当前快照**：`backdrop-blur` 主要在 portal header、message hover、weather（chat 附属）；执行时对照 UI_V2 diff 看首页/侧栏是否新增大量 glass 效果。

**修复**：

1. 首页/侧栏 sticky header：`backdrop-blur` 改 `bg-background/95` 纯色（无 blur）
2. 大面积 `blur-3xl` 装饰层改静态 PNG/WebP 背景或移除
3. `will-change` 仅用于确实动画的元素，避免滥用

**成功标准**：Paint Flashing 下滚动主路径无大面积持续闪烁；低端机滚动 FPS 可感知提升。

---

## P15 — React Render Audit（高优先级，紧接 P00）

**假设**：页面慢不是网络慢，而是 React 在疯狂 re-render（same props but rerendered）。

**验证**：

1. 开发环境安装 [@welldone-software/why-did-you-render](https://github.com/welldone-software/why-did-you-render)（**仅 dev**，不进入 production bundle）

```ts
// 例如 lib/wdyr.ts（dev-only import）
import whyDidYouRender from "@welldone-software/why-did-you-render";
import React from "react";
if (process.env.NODE_ENV === "development") {
  whyDidYouRender(React, { trackAllPureComponents: true });
}
```

2. 重点监控组件：

| 组件 | 文件 |
|------|------|
| `AppSidebar` / `SidebarMainNav` | [`components/app-sidebar.tsx`](components/app-sidebar.tsx) |
| `HomeRecentProjects` | [`components/home/home-recent-projects.tsx`](components/home/home-recent-projects.tsx) |
| `HomeRecentChats` | [`components/home/home-recent-chats.tsx`](components/home/home-recent-chats.tsx) |
| `HomeStatsRow` | [`components/home/home-stats-row.tsx`](components/home/home-stats-row.tsx) |
| `ImageStudioWorkspace` | [`components/image-studio/image-studio-workspace.tsx`](components/image-studio/image-studio-workspace.tsx) |
| `I18nProvider` | [`lib/i18n/provider.tsx`](lib/i18n/provider.tsx) — locale cookie effect 是否触发全树 |

3. 结合 React DevTools Profiler「Ranked」视图，与 wdyr 输出交叉验证。

**修复**（按 wdyr 报告逐项）：

1. `React.memo` 包裹纯展示子组件（卡片、侧栏项、stat cell）
2. Context 拆分：locale / user / data stream 勿放在同一 Provider
3. `useMemo` / `useCallback` 稳定列表 props（**仅对 wdyr 证实有效的热点**；避免过度 memo）
4. SWR：子组件改接收 props，由父级单次 fetch（配合 P04）
5. `I18nProvider`：`t` 函数用 `useMemo` 依赖 `locale`，避免每次 render 新函数导致全树消费

**成功标准**：

- wdyr 无「same props rerender」警告（或仅剩已知可接受项）
- 首页加载完成后 5s 内无连续 4+ 轮全页 commit

---

## Phase 0：建立网络层基线（P00/P15 之后）

在确认/修复渲染层问题的同时或之后，用同一套方法记录网络层「改前」数据。

### 验证场景（国内/海外各测一次）

| 场景 | 操作 | 关注指标 |
|------|------|----------|
| S1 首页冷启动 | 打开 `/`，硬刷新 | LCP、总传输量、`pyodide.js`、API 数量、**Profiler commit 总数** |
| S2 首页已登录 | 登录后打开 `/` | 同上 + 封面图体积 |
| S3 发聊天消息 | 发短消息 | 发送到首字时间 |
| S4 生成 Listing | 点生成 | pending 总时长 |
| S5 队列列表 | 打开 `/queue` | API 体积与 TTFB |
| **S6 交互卡顿** | 侧栏切换、拖动 panel、输入框聚焦 | **INP / 长 task（>50ms）** |

### 工具

- React DevTools Profiler + why-did-you-render（渲染层）
- Chrome Network + Performance（网络/长 task）
- Lighthouse（LCP/INP）
- 服务端日志（API 层）

### 产出

`docs/perf-baseline.md` — 含 **bundle 对比（P00）** + **Profiler（P15）** + **Network（Phase 0）** 三张表。

---

## 问题清单：网络与后端层（P01–P14）

> 以下各项仍遵循：验证 → 修复 → 回归。优先级见文末「推荐实施顺序」。

### P01 — 首页默认封面图过大（影响 LCP，非交互卡顿主因）

**假设**：三张默认 PNG 合计约 4.5MB，原生 `<img>` 全尺寸加载。

**关键文件**：[`lib/home/recent-project-covers.ts`](lib/home/recent-project-covers.ts)、[`components/home/home-recent-projects.tsx`](components/home/home-recent-projects.tsx)

**验证**：Network 确认单张 1–2MB；**勿与 P00 混淆**——图片慢典型表现是 LCP 差，不是点击卡。

**修复**：sharp 生成 640w WebP + `next/image`（`sizes`、`priority`/`lazy`）

**成功标准**：默认封面合计 < 300KB；LCP 下降。

---

### P02 — Studio 生成图封面未缩略

**假设**：`pickLatestGeneratedUrl` 返回 Blob 全尺寸 URL。

**修复**：`next/image` 远程优化；必要时持久化 thumbnail。

---

### P03 — Pyodide 全局阻塞首屏

**假设**：[`app/(chat)/layout.tsx`](app/(chat)/layout.tsx) `beforeInteractive` 加载 Pyodide。

**修复**：layout 移除；[`artifacts/code/client.tsx`](artifacts/code/client.tsx) 按需 `ensurePyodideLoaded()`。

---

### P04 — 首页 API 瀑布

**假设**：4+ 独立 SWR；图片在 API 后才开始下载。

**修复**：`getHomeDashboardData` + `/api/home/dashboard` + SSR `initialData`。

---

### P05 — usage/recent 过度拉取

**假设**：首页只用 month count，API 却拉 20 条 ledger。

**修复**：`getHomeUsageMonthCounts` 并入 dashboard API。

---

### P06 — Sidebar 首页拉全量队列

**修复**：非 `/queue` 路由禁用 `/api/queue/jobs` SWR key。

---

### P07 — i18n 双语言整包

**修复**：按 locale 动态 `import()`；注意与 P15 联动（`I18nProvider` 避免全树 rerender）。

---

### P08 — Chat 假流式

**假设**：[`app/(chat)/api/chat/send/route.ts`](app/(chat)/api/chat/send/route.ts) 缓冲全量后才 `text-delta`。

**修复**：边流边显示；reveal 不阻塞首 token。

---

### P09 — Chat pre-flight 串行

**修复**：并行 entitlement + usage；度量后决定是否并行 persist。

---

### P10 — Listing transition 阻塞

**修复**：异步 job + 轮询/SSE 进度。

---

### P11 — 队列列表无分页

**修复**：`limit` + cursor 分页。

---

### P12 — 主 bundle 无代码分割

**修复**：`next/dynamic` 懒加载 codemirror / prosemirror / xyflow / artifact 等。

**与 P00.1 关系**：`framer-motion` 若证实为热点，优先从侧栏/首页移除，而非仅 dynamic import。

---

### P13 — 基础设施地理距离

**验证/记录**：Vercel 区域、DB、Gateway（新加坡）RTT。

---

### P14 — SWR 重复请求

**修复**：统一 `useMe()` hook；`revalidateOnFocus: false`。

---

## 推荐实施顺序（已按「UI 改版后变慢」调整）

### 第一波（~2 小时内定位，渲染层优先）

| 顺序 | 编号 | 说明 |
|------|------|------|
| 1 | **P00** | UI 改版前后 `pnpm build` diff + Profiler 三场景 |
| 2 | **P00.1–P00.5** | Motion / Resize / Client 化 / cn / blur 专项 |
| 3 | **P15** | why-did-you-render + memo 修复热点组件 |
| 4 | P01 | 图片（LCP，仍要做但非交互卡顿主因） |
| 5 | P03 | Pyodide |

### 第二波（网络/API）

| 顺序 | 编号 |
|------|------|
| 6 | Phase 0 | 网络基线文档 |
| 7 | P04, P05, P06 | 首页 API 瀑布与 overfetch |

### 第三波（交互后端）

| 顺序 | 编号 |
|------|------|
| 8 | P08 | Chat 真流式 |
| 9 | P10 | 队列异步化 |
| 10 | P09 | Chat pre-flight（度量后） |

### 第四波（边际与基础设施）

| 顺序 | 编号 |
|------|------|
| 11 | P07, P12 | i18n + code split |
| 12 | P11, P14 | 队列分页、SWR 整理 |
| 13 | P02, P13 | Blob 缩略图、基础设施 |

```mermaid
gantt
  title 实施波次_渲染层优先
  dateFormat YYYY-MM-DD
  section 波次0_渲染层
    P00_UI回归diff    :w0, 2026-06-10, 1d
    P00.1-5专项审计    :w1, after w0, 1d
    P15_RenderAudit   :w2, after w0, 2d
  section 波次1_首屏
    P01图片           :a1, after w2, 1d
    P03_Pyodide       :a2, after w0, 1d
    Phase0网络基线    :a3, after w2, 1d
    P04-P06_API       :a4, after a3, 2d
  section 波次2_交互后端
    P08_Chat流式      :b1, after a4, 2d
    P10_队列异步      :b2, after b1, 3d
  section 波次3_边际
    P07_P12_bundle    :c1, after b1, 2d
    P11_P14_P02_P13   :c2, after c1, 2d
```

---

## 整体验证与回归（Phase 末）

1. **重复 P00 build diff** + **P15 wdyr 清零** + **Phase 0 网络场景**
2. **Lighthouse**：LCP + **INP**（交互卡顿关键指标）
3. **Chrome Performance**：长 task（>50ms）数量对比
4. **功能回归**：首页、Chat、Listing、i18n、Python artifact、Panel 拖动
5. **单元测试**：home-recent-projects、dashboard-data、chat reveal

---

## 预期总效果

| 场景 | 主要贡献项 | 预期改善 |
|------|------------|----------|
| 点击/切页/输入卡 | **P00, P15**, P00.1 Motion, P00.5 blur | INP 下降、Profiler commit 大幅减少 |
| 首页 LCP | P01, P03, P04 | 首屏视觉完成更快 |
| 聊天发消息 | P08, P09, P13 | 首字秒级出现 |
| 生成 Listing | P10, P13 | 点击后立刻有反馈 |

---

## 风险与注意

- **P00** 对比分支名以仓库实际为准（`feature/UI_V2` vs `main`），执行前 `git branch -a` 确认
- **P15** wdyr **仅 dev**，勿打入 production
- **P08** reveal 与计费协调，避免 quota 漏洞
- **P10** 异步化需处理失败态与重复点击
- 避免「只修图片」而忽略用户描述的**交互卡顿**——P00/P15 与 P01 并行，但 P00/P15 优先出结论
