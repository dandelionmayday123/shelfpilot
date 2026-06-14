# Pyodide Audit

**Date:** 2026-06-10  
**Branch:** `features/latency_improvements`  
**Commit:** `a42c7326`  
**对应计划项:** **P03 / Task 8**

> 仅验证与分析，未修改代码、未提交。

---

## Executive Summary

| 结论 | 详情 |
|------|------|
| **是否进入关键路径？** | **是** — 所有 `app/(chat)/` 路由在首屏 HTML 中注入 Pyodide bootstrap |
| **加载策略** | 仅 `beforeInteractive`（无 `afterInteractive` / `lazyOnload`） |
| **实际消费者** | 仅 `artifacts/code/client.tsx` 的 **Run** 按钮 |
| **首屏代价** | CDN `pyodide.js` **~7 kB gzip** + preload 抢占带宽 + `next/script` 运行时 |
| **运行时代价** | 点击 Run 后额外 **~5.2 MB gzip / ~19 MB 解压**（wasm + stdlib） |
| **误伤范围** | 首页、Studio、Queue、Image Plans、Products 等 **从不执行 Python** 的页面 |

**核心问题：** Pyodide 被当作全站 `(chat)` 布局的「关键脚本」预加载，但功能仅在聊天 Code Artifact 的 Run 动作中使用。绝大多数页面访问是 **零收益、有成本**。

---

## 1. 引用定位

### 1.1 全局加载（唯一入口）

```13:16:app/(chat)/layout.tsx
      <Script
        src="https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js"
        strategy="beforeInteractive"
      />
```

| 属性 | 值 |
|------|-----|
| 文件 | `app/(chat)/layout.tsx` |
| 组件 | `next/script` `<Script />` |
| CDN | `https://cdn.jsdelivr.net/pyodide/v0.23.4/full/` |
| 版本 | **v0.23.4** |

### 1.2 运行时消费（唯一调用点）

```136:139:artifacts/code/client.tsx
          // @ts-expect-error - loadPyodide is not defined
          const currentPyodideInstance = await globalThis.loadPyodide({
            indexURL: "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/",
          });
```

| 属性 | 值 |
|------|-----|
| 文件 | `artifacts/code/client.tsx` |
| 触发 | Artifact 工具栏 **Run**（`onClick`） |
| API | `globalThis.loadPyodide()`（由 `pyodide.js` bootstrap 暴露） |
| 后续 | `loadPackagesFromImports` → `runPythonAsync`（含 matplotlib handler） |

### 1.3 间接依赖链（不直接加载 Pyodide，但关联 Code Artifact）

```
components/artifact.tsx
  └── import { codeArtifact } from "@/artifacts/code/client"
components/data-stream-handler.tsx
  └── import { artifactDefinitions } from "./artifact"  ← 静态引用 codeArtifact
components/document-preview.tsx
  └── kind === "code" 时渲染 CodeEditor（仅编辑，不执行 Python）
```

> **注意：** `codeArtifact` 的 JS 模块会随聊天 bundle 静态打包（见 [`chat-bundle-analysis.md`](chat-bundle-analysis.md)），但 **Pyodide CDN 资源** 仅由 layout `Script` 与 Run 时的 `loadPyodide()` 触发。

### 1.4 全库搜索结果

| 模式 | 命中 |
|------|------|
| `pyodide` / `Pyodide` / `loadPyodide` | **2 个源文件**（`layout.tsx`、`artifacts/code/client.tsx`） |
| `next/script` + `strategy=` | **仅** `app/(chat)/layout.tsx` |
| `afterInteractive` / `lazyOnload` + pyodide | **0** |
| `package.json` pyodide 依赖 | **0**（纯 CDN，无 npm 包） |

---

## 2. Script Strategy 实际行为

### 2.1 三种策略在本项目中的使用情况

| Strategy | Pyodide 使用 | 说明 |
|----------|--------------|------|
| **`beforeInteractive`** | **是（layout）** | 服务端 HTML 注入；`preload` + `__next_s` 队列；在 Next.js 首方代码之前获取 |
| **`afterInteractive`** | 否 | — |
| **`lazyOnload`** | 否 | — |

### 2.2 `beforeInteractive` 在构建 HTML 中的证据

对 `pnpm build` 产物抽检，`(chat)` 路由 HTML **均包含**：

```html
<link rel="preload" href="https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js" as="script"/>
<script>(self.__next_s=self.__next_s||[]).push(["https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js",{}])</script>
```

| 构建 HTML | 含 Pyodide |
|-----------|------------|
| `.next/server/app/index.html` (`/`) | **是** |
| `.next/server/app/chat.html` | **是** |
| `.next/server/app/queue.html` | **是** |
| `.next/server/app/pricing.html` | **否** |
| `.next/server/app/login.html` | **否** |
| `.next/server/app/account.html` | **否** |

### 2.3 两阶段加载模型

```mermaid
sequenceDiagram
  participant User
  participant Layout as (chat) layout
  participant CDN
  participant CodeArtifact as code artifact Run

  User->>Layout: 打开任意 (chat) 页面
  Layout->>CDN: beforeInteractive 加载 pyodide.js (~7kB gzip)
  Note over Layout,CDN: 所有 (chat) 路由都会执行

  User->>CodeArtifact: 打开 Code Artifact + 点击 Run
  CodeArtifact->>CDN: loadPyodide() 拉取 wasm/stdlib (~5.2MB gzip)
  Note over CodeArtifact,CDN: 仅此时需要，但 bootstrap 已全局预载
```

| 阶段 | 触发 | 资源 | 何时 |
|------|------|------|------|
| **A — Bootstrap** | layout `beforeInteractive` | `pyodide.js` | 每个 `(chat)` 页面首屏 |
| **B — Runtime** | `loadPyodide()` on Run | `pyodide.asm.wasm`, `pyodide.asm.js`, `python_stdlib.zip`, micropackages | 仅 Code Artifact Run |

---

## 3. Trigger Route — 哪些页面会加载

### 3.1 会加载 Pyodide bootstrap（`beforeInteractive`）

所有挂载 `app/(chat)/layout.tsx` 的页面：

| URL | 页面文件 | 是否使用 Python |
|-----|----------|-----------------|
| `/` | `app/(chat)/page.tsx` | **否** |
| `/chat` | `app/(chat)/chat/page.tsx` | 否（列表页，无 Artifact） |
| `/chat/new` | `app/(chat)/chat/new/page.tsx` | 可能（新聊天） |
| `/chat/[id]` | `app/(chat)/chat/[id]/page.tsx` | **仅当打开 Code Artifact 并 Run** |
| `/studio` | `app/(chat)/studio/page.tsx` | **否** |
| `/studio/new` | `app/(chat)/studio/new/page.tsx` | **否** |
| `/studio/[id]` | `app/(chat)/studio/[id]/page.tsx` | **否** |
| `/queue` | `app/(chat)/queue/page.tsx` | **否** |
| `/queue/new` | `app/(chat)/queue/new/page.tsx` | **否** |
| `/queue/[id]` | `app/(chat)/queue/[id]/page.tsx` | **否** |
| `/products` | `app/(chat)/products/page.tsx` | **否** |
| `/image-plans` | `app/(chat)/image-plans/page.tsx` | **否** |
| `/image-plans/new` | `app/(chat)/image-plans/new/page.tsx` | **否** |
| `/image-plans/[id]` | `app/(chat)/image-plans/[id]/page.tsx` | **否** |

**合计：14 个页面路由**，全部共享 `(chat)` layout → **全部预加载 Pyodide bootstrap**。

### 3.2 不会加载 Pyodide

| 路由组 | 示例 URL | Layout |
|--------|----------|--------|
| `(portal)` | `/pricing`, `/account`, `/orders`, `/admin`, `/platform`, `/billing/*` | `app/(portal)/layout.tsx`（无 Script） |
| `(auth)` | `/login`, `/register` | 无专属 layout，仅 `app/layout.tsx` |
| API routes | `/api/*` | 无 HTML |

### 3.3 布局树

```
app/layout.tsx                    ← 根：Theme、Session、I18n（无 Pyodide）
├── app/(chat)/layout.tsx         ← ★ Pyodide beforeInteractive
│   ├── /                         ← 首页也受影响
│   ├── /chat/*
│   ├── /studio/*
│   ├── /queue/*
│   ├── /products
│   └── /image-plans/*
├── app/(portal)/layout.tsx       ← 无 Pyodide
└── app/(auth)/*                  ← 无 Pyodide
```

---

## 4. Estimated Cost

### 4.1 首屏成本（每个 `(chat)` 页面访问）

| 项目 | Raw | Gzip 传输 | 影响 |
|------|-----|-----------|------|
| `pyodide.js` bootstrap | 21 kB | **~7 kB** | CDN 请求 + 解析执行 |
| `<link rel="preload" as="script">` | — | — | 与 CSS/JS 争用早期带宽 |
| `next/script` 客户端逻辑 | — | ~19–37 kB（layout chunks 分布） | 见 [`perf-build-report.md`](perf-build-report.md) |
| **wasm/stdlib（首屏）** | — | **0** | layout **不**预载；仅 Run 时拉取 |

> Next.js 文档：`beforeInteractive` 脚本在首方代码之前 **preload + fetch**，设计上用于「全站关键脚本」。对本项目而言，该脚本 **不满足**「全站关键」条件。

### 4.2 运行时成本（Code Artifact → Run）

| CDN 资源 | Raw | Gzip 传输 |
|----------|-----|-----------|
| `pyodide.asm.wasm` | 8.97 MB | ~2.96 MB |
| `python_stdlib.zip` | 8.87 MB | ~2.03 MB |
| `pyodide.asm.js` | 1.27 MB | ~207 kB |
| **小计（固定）** | **~19.1 MB** | **~5.2 MB** |
| micropackages（如 `matplotlib`, `numpy`） | 按需 | 按需，可能 +数 MB |

### 4.3 成本归因

| 场景 | Bootstrap (A) | Runtime (B) | 是否合理 |
|------|---------------|-------------|----------|
| 首页 `/` 浏览 | **有** | 无 | **不合理** |
| Studio / Queue 工作流 | **有** | 无 | **不合理** |
| 聊天但不生成代码 | **有** | 无 | **不合理** |
| 聊天 + Code Artifact + Run | 有 | **有** | **合理** |

**浪费比例（静态推断）：** 14 个 `(chat)` 路由中，**13+ 个** 正常使用路径不需要 Pyodide；仅 `/chat/[id]` 的子路径「Code Artifact → Run」需要。

---

## 5. Safe Refactor Plan

> 以下为实施建议，**本文档不执行**。与 P03 / Task 7 协同。

### 5.1 目标

1. **零 Pyodide** 于 `(chat)` layout 首屏路径  
2. **保留** Code Artifact Run 能力  
3. **不破坏** `DataStreamHandler` 对 code artifact 流式更新的处理  

### 5.2 推荐步骤

| Step | 动作 | 风险 | 预期收益 |
|------|------|------|----------|
| **1** | 从 `app/(chat)/layout.tsx` **删除** `<Script strategy="beforeInteractive" />` | 低 | 14 个路由首屏不再请求 Pyodide CDN |
| **2** | 新增 `lib/pyodide/ensure-pyodide-loaded.ts`：`loadPyodideBootstrap()` — 动态插入 `<script src="...pyodide.js">`，Promise 单例缓存 | 低 | 可复用、可测试 |
| **3** | 在 `artifacts/code/client.tsx` Run `onClick` **开头**调用 `await ensurePyodideBootstrap()`，再 `globalThis.loadPyodide(...)` | 低 | 行为等价，延迟到用户意图 |
| **4（可选 UX）** | Code Artifact **面板可见时** `requestIdleCallback` 预加载 bootstrap（非 wasm） | 低 | Run 首次点击更快，仍不影响非聊天页 |
| **5（协同 Task 7）** | `artifactDefinitions` 抽到轻量模块；`DataStreamHandler` 不静态 import `artifact.tsx` | 中 | 减少聊天 JS bundle，与 Pyodide 解耦 |

### 5.3 建议的 `ensurePyodideBootstrap` 伪代码

```typescript
// lib/pyodide/ensure-pyodide-loaded.ts（建议新增，未实施）
const PYODIDE_JS =
  "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js";
const PYODIDE_INDEX =
  "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/";

let bootstrapPromise: Promise<void> | null = null;

export function ensurePyodideBootstrap(): Promise<void> {
  if (typeof globalThis.loadPyodide === "function") {
    return Promise.resolve();
  }
  if (!bootstrapPromise) {
    bootstrapPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PYODIDE_JS;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Pyodide"));
      document.head.appendChild(script);
    });
  }
  return bootstrapPromise;
}

export { PYODIDE_INDEX };
```

### 5.4 不建议的做法

| 做法 | 原因 |
|------|------|
| 改用 `afterInteractive` 仍放在 layout | 仍污染全部 14 个 `(chat)` 路由 |
| 改用 `lazyOnload` 放在 layout | 同上；只是更晚，仍无收益 |
| 将 Pyodide 移到 `app/layout.tsx` | 会扩大到 portal/auth 页面 |
| npm 安装 `pyodide` 并静态 import | 会大幅增加 JS bundle，与目标相反 |

### 5.5 验证清单（实施后）

- [ ] 硬刷新 `/` — Network 面板 **无** `pyodide.js` 请求  
- [ ] 硬刷新 `/queue` — **无** `pyodide.js`  
- [ ] `/chat/[id]` 生成 Python 代码 → 打开 Artifact → Run — **有** bootstrap + wasm 请求，输出正常  
- [ ] matplotlib 代码 Run — 图片输出正常  
- [ ] `pnpm build` — 构建 HTML 中 `(chat)` 页面 **无** pyodide preload 标签  

---

## 6. 与 Chat Bundle 的关系

| 维度 | Pyodide (P03) | Chat Bundle (P12) |
|------|---------------|-------------------|
| 类型 | **CDN 外链脚本** | **打包 JS**（~4.4MB） |
| 入口 | `(chat)/layout.tsx` | `chat.tsx` → `artifact` / `streamdown` |
| 首页影响 | bootstrap ~7kB gzip + 带宽抢占 | layout chunks ~380kB（无 mega-chunk） |
| 优化手段 | layout 移除 + 按需 bootstrap | `next/dynamic` 拆 Artifact / Streamdown |

两者独立优化，可并行；P03 改动面小、风险低，适合在 Task 7 之前或并行落地。

---

## 7. 分析方法记录

1. 全库 `rg pyodide|loadPyodide|next/script`  
2. 阅读 `app/(chat)/layout.tsx`、`artifacts/code/client.tsx`  
3. 枚举 `app/**/page.tsx` 与 route group layout  
4. `curl -sI` 测量 CDN 资源 `content-length`（raw + gzip）  
5. `pnpm build` 后检查 `.next/server/app/*.html` 是否含 pyodide preload / `__next_s`  
6. 对比 portal/auth HTML 确认隔离  

**相关文档：** [`perf-build-report.md`](perf-build-report.md)、[`chat-bundle-analysis.md`](chat-bundle-analysis.md)
