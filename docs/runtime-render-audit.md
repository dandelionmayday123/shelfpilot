# Runtime Render Audit (P15)

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Tooling:** `@welldone-software/why-did-you-render@10.0.1` (development only)  
**对应计划项:** P15

> 仅审计，**未**落地 `React.memo` / `useMemo` 等优化。

---

## Executive Summary

| 结论 | 详情 |
|------|------|
| **同 props 无效重渲染（wdyr）** | 自动化场景下 **未检出** 可避免的 same-props 重渲染（guest 会话） |
| **高风险静态模式** | `I18nProvider` 每次 render 新建 context value；首页 3 个 SWR 叶子各自独立更新 |
| **侧栏** | `pathname` 变化触发 `SidebarMainNav` 重渲染属预期；`/api/queue/jobs` 在首页也会拉取 |
| **ImageStudioWorkspace** | 仅 `/studio/[id]` 挂载；`/studio` 列表页 **未** 加载该组件 |
| **工具限制** | `trackHooks: true` 在 React 19 下会触发 Hooks 顺序告警，审计时已关闭 |

**建议下一步（仍属审计/度量，非本报告实施）：** 登录态下用 React DevTools Profiler 录 10–20s，重点看 SWR 返回瞬间是否「首页 3–5 轮连击 render」。

---

## 接入方式

| 文件 | 作用 |
|------|------|
| [`instrumentation-client.ts`](../instrumentation-client.ts) | Next.js 客户端 instrumentation，hydration 前加载 wdyr |
| [`lib/wdyr.ts`](../lib/wdyr.ts) | wdyr 初始化 + 6 个监控组件标记 |
| [`lib/wdyr/render-audit-registry.ts`](../lib/wdyr/render-audit-registry.ts) | 开发态计数与 `window.__RENDER_AUDIT__` |
| [`scripts/collect-render-audit.mjs`](../scripts/collect-render-audit.mjs) | Playwright 自动跑场景并写 `.runtime-audit/render-audit.json` |

**生产构建：** `instrumentation-client.ts` 仅在 `NODE_ENV === 'development'` 时 dynamic import `lib/wdyr`；`pnpm build` 通过。

复现：

```bash
pnpm dev
node scripts/collect-render-audit.mjs
```

---

## 监控组件

- `AppSidebar`
- `SidebarMainNav`
- `HomeRecentProjects`
- `HomeRecentChats`
- `HomeStatsRow`
- `ImageStudioWorkspace`

---

## 自动化场景结果

环境：本地 `pnpm dev` + Playwright Chromium headless，**未登录 guest**。

| 场景 | 说明 |
|------|------|
| `initial-load` | 首次打开 `/`，等待 3.5s |
| `home-open` | 再次打开 `/` |
| `sidebar-switch` | `/` → `/queue` → `/studio` → `/` |
| `studio-open` | `/studio` |
| `queue-open` | `/queue` |

### wdyr 检出汇总（可避免重渲染次数）

配置：`trackHooks: false`，`logOnDifferentValues: true`。

| Component | wdyr 标记次数（全场景合计） | 主要 Reason | Can Optimize |
|-----------|----------------------------|-------------|--------------|
| **AppSidebar** | 0 | — | 静态看：`useTranslation()` 随 `I18nProvider` 更新而重渲染；可优化 Provider，非本组件单点 memo |
| **SidebarMainNav** | 0 | — | `usePathname` + 2× `useSWR`；路由切换属预期；`revalidateOnFocus` 带来焦点回归重渲染 → **可优化**（首页禁用 queue jobs SWR，见 P06） |
| **HomeRecentProjects** | 0* | *`trackHooks:true` 时曾检出 `useContext` 引用变化 | 1× `useSWR`：`isLoading→data` 合法更新；登录后还有第二段 render → **可优化**（dashboard API 合并 + SSR initialData，见 P04） |
| **HomeRecentChats** | 0 | — | 同上，独立 `useSWR('/api/history?limit=3')` → **可优化**（合并 fetch） |
| **HomeStatsRow** | 0 | — | **2 路独立 SWR**（summary + usage），各自完成时各触发 1 次 render → **可优化**（合并为单次 dashboard 响应） |
| **ImageStudioWorkspace** | N/A | 本批场景未进入 `/studio/[id]` | `PanelGroup` resize + `useStudioAssets` + 多 `useState`；拖动 panel 时子树重渲染风险高 → **待登录态 Profiler 验证** |

\* 使用 `trackHooks: true` 时，`HomeRecentProjects` / `HomeRecentChats` 在控制台出现 **React Hooks 顺序错误**（wdyr 与 React 19 不兼容），故生产审计关闭 hook 跟踪。该模式下曾记录：

- `HomeRecentProjects` — `useContext` 前后引用不同（`I18nProvider` 或 Router context）

原始 JSON：`.runtime-audit/render-audit.json`（本地，未提交）。

---

## 分场景行为（静态 + 运行时推断）

### 1. 首页打开

```mermaid
sequenceDiagram
  participant Layout as chat_layout
  participant I18n as I18nProvider
  participant Sidebar as AppSidebar
  participant Stats as HomeStatsRow
  participant Projects as HomeRecentProjects

  Layout->>Sidebar: user prop
  I18n->>Sidebar: context value 更新
  I18n->>Projects: context value 更新
  Stats->>Stats: SWR summary 完成
  Stats->>Stats: SWR usage 完成
  Projects->>Projects: SWR recent-projects 完成
```

| Component | 预估 Render 波次 | Reason | Can Optimize |
|-----------|------------------|--------|--------------|
| AppSidebar | 2–3 | 挂载 + `I18nProvider` + 可能的 session | Provider 稳定化 |
| SidebarMainNav | 2–4 | 挂载 + `usePathname` + SWR me/jobs | P06 首页跳过 queue jobs |
| HomeRecentProjects | 2–3 | 挂载 + SWR loading/data | P04 合并 API |
| HomeRecentChats | 2–3 | 挂载 + SWR loading/data | P04 合并 API |
| HomeStatsRow | 3–4 | 挂载 + **两路 SWR 先后完成** | P04/P05 单次 dashboard |
| ImageStudioWorkspace | 0 | 未挂载 | — |

### 2. Sidebar 切换（`/queue` / `/studio` / 回 `/`）

| Component | 预估 Render 波次 | Reason | Can Optimize |
|-----------|------------------|--------|--------------|
| AppSidebar | 1× 每次路由 | 子树随 layout 更新 | 低优先级 |
| SidebarMainNav | 1× 每次路由 | `usePathname` → `isActive` 重算 | 预期；nav item memo 可减子节点 |
| Home* 组件 | 0 | 离开首页后卸载 | — |
| ImageStudioWorkspace | 0 | `/studio` 为 `StudioShell`，非 Workspace | — |

### 3. Studio 打开（`/studio`）

| Component | 行为 |
|-----------|------|
| AppSidebar / SidebarMainNav | `onStudio` active 状态更新 → 1 次 render |
| ImageStudioWorkspace | **不挂载**（需 `/studio/[id]` 且登录） |

### 4. Queue 打开（`/queue`）

| Component | 行为 |
|-----------|------|
| SidebarMainNav | `onQueue` active + 可能 queue SWR 刷新 |
| 首页组件 | 已卸载 |

---

## 根因优先级（静态代码）

| 优先级 | 根因 | 影响组件 | Can Optimize |
|--------|------|----------|--------------|
| **P0** | [`I18nProvider`](../lib/i18n/provider.tsx) 每次 render 新建 `{ locale, setLocale, t }`，`t` 未 `useMemo` | 所有 `useTranslation()` 消费者（含 Sidebar、Home 叶子） | **是** — `useMemo` 稳定 context value |
| **P1** | 首页 3 个 Client 组件各跑独立 `useSWR` | `HomeRecentProjects`、`HomeRecentChats`、`HomeStatsRow` | **是** — P04 dashboard 合并 + SSR |
| **P1** | `HomeStatsRow` 双 SWR 双波次 | `HomeStatsRow` | **是** — 单 API 返回 summary+usage |
| **P2** | `SidebarMainNav` 在首页拉 `/api/queue/jobs` 且 `revalidateOnFocus: true` | `SidebarMainNav` | **是** — P06 |
| **P2** | `ImageStudioWorkspace` 整页 `"use client"` + `PanelGroup` | Workspace 拖动 | **待测** — resize 状态下沉 / memo chrome |

---

## 工具与度量限制

1. **wdyr 只报告「可避免」重渲染**（同 props / 同 state 浅比较），合法 SWR 数据更新不会记为 flag。
2. **`trackHooks: true` + React 19** 在本仓库会触发 `HomeRecentProjects` Hooks 顺序错误，已禁用。
3. **自动化用例为 guest**：首页 SWR 多为 401/空数据，登录后 render 波次会更多。
4. **Render Count 列**：自动化 JSON 中 wdyr 计数为 0；表中「预估波次」来自组件结构 + SWR 数量，需 Profiler 校准。

---

## 验证清单

- [x] wdyr 仅 development 加载（`instrumentation-client.ts`）
- [x] 6 个目标组件已 `whyDidYouRender = true`
- [x] 4 个场景 Playwright 脚本可复现
- [x] `pnpm build` 生产构建通过
- [ ] 登录态 Profiler 录屏（建议人工补测）
- [ ] `/studio/[id]` 拖动 `PanelResizeHandle` 时 commit 范围（建议人工补测）

---

## 建议优化顺序（供后续实施，本报告不修改代码）

1. **稳定 `I18nProvider` context value** — 全局收益最大  
2. **P04 首页 dashboard 单 API + SSR** — 减少 3 路 SWR 连击  
3. **P06 首页跳过 queue jobs SWR** — 减轻 `SidebarMainNav`  
4. **ImageStudioWorkspace** — Profiler 确认 resize 是否 bubble 到 Sidebar  

---

## 相关文档

- [`docs/perf-build-report.md`](perf-build-report.md) — P00 静态 bundle 审计  
- [`docs/pyodide-audit.md`](pyodide-audit.md) — P03（已完成按需加载）
