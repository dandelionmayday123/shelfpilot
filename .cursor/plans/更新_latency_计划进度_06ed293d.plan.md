---
name: 更新 Latency 计划进度
overview: 在 [.cursor/plans/全站 Latency 排查与优化计划.plan.md](.cursor/plans/全站 Latency 排查与优化计划.plan.md) 中同步本轮已完成工作：更新 frontmatter todo 状态、新增「已完成项与 Before/After」章节，并标注产出文档与 commit；P03/P15/P00 运行时等仍标为待办。
todos:
  - id: update-frontmatter
    content: 更新 plan frontmatter：p00/p01/p02/p03/p12 todo 状态与说明
    status: pending
  - id: add-completed-section
    content: 新增「已完成项与 Before/After」章节（P00/P01/ImageStudio/P12/P03 五张对比表）
    status: pending
  - id: annotate-p-sections
    content: 在 P01/P02/P03/P12 正文各加「本轮状态」脚注并链到 docs
    status: pending
  - id: update-order-effects
    content: 更新推荐实施顺序表与预期总效果/回归清单
    status: pending
isProject: false
---

# 更新全站 Latency 计划（附 Before/After）

## 要改的文件

主文件：[`.cursor/plans/全站 Latency 排查与优化计划.plan.md`](.cursor/plans/全站 Latency 排查与优化计划.plan.md)

关联产出（已在仓库，部分未 commit）：
- [`docs/perf-build-report.md`](docs/perf-build-report.md) — P00 静态 build 审计
- [`docs/chat-bundle-analysis.md`](docs/chat-bundle-analysis.md) — P12 分析（Before）
- [`docs/chat-bundle-after-phase1.md`](docs/chat-bundle-after-phase1.md) — P12 Phase 1 测量（After）
- [`docs/pyodide-audit.md`](docs/pyodide-audit.md) — P03 审计（未实施）

未 commit 代码改动：
- [`lib/home/recent-projects.ts`](lib/home/recent-projects.ts) — Image Studio 封面固定默认图
- [`tests/unit/home-recent-projects.test.ts`](tests/unit/home-recent-projects.test.ts)

---

## 1. 更新 frontmatter `todos` 状态

| ID | 新状态 | 说明 |
|----|--------|------|
| `p00-ui-regression` | **partial** | 静态 `pnpm build` 三版对比已完成；Profiler / `perf-ui-regression.md` 未做 |
| `p01-cover-images` | **completed** | commit `b8749e41` |
| `p02-blob-covers` | **partial** | Image Studio 卡片已改为仅用默认图（未 commit）；其余 Blob 远程优化未做 |
| `p03-pyodide` | **audit-only** | 审计文档完成；layout 移除未实施 |
| `p12-bundle-split` | **phase1-done** | 7A/7B/7C 已 commit；streamdown/shiki Phase 2 待做 |
| `setup-baseline` | pending | Phase 0 网络基线未建 |
| `p15-render-audit` | pending | wdyr + Profiler 未跑 |
| 其余 P04–P14 | pending | 未动 |

（实现时在 YAML 中用 `completed` / `pending`，对部分完成项在 `content` 后缀注明 `（部分完成）` 或拆成子 todo。）

---

## 2. 新增章节：「已完成项与 Before / After」

插在「核心判断」之后、「P00」之前，结构如下。

### 2.1 总览表

| 项 | 类型 | Commit / 状态 | 产出 |
|----|------|---------------|------|
| P00 静态 build 回归 | 度量 | `a42c7326` 基线 | `docs/perf-build-report.md` |
| P01 首页默认封面 | **已修复** | `b8749e41` | WebP + `next/image` |
| P12 Phase 1 Chat 拆包 | **已修复** | `183b8543`→`446f85e8` | 分析 + After 文档 |
| P03 Pyodide | 仅审计 | — | `docs/pyodide-audit.md` |
| Image Studio 封面策略 | **已修复（未 commit）** | 工作区改动 | 固定 `ImageStudio.webp` |

```mermaid
flowchart LR
  subgraph done [已完成]
    P00static[P00静态build]
    P01[P01 WebP封面]
    P12a[P12 Phase1拆包]
    ImgDefault[ImageStudio默认封面]
  end
  subgraph next [下一步]
    P03impl[P03 Pyodide按需]
    P12b[P12 Phase2 streamdown]
    P15[P15 Profiler]
  end
  P00static --> P15
  P12a --> P12b
  P03impl --> setupBaseline[Phase0网络基线]
```

---

### 2.2 P00 — UI 回归（静态部分）

**Before（pre-dashboard `db6f5c86`）→ After（`a42c7326`，优化前基线）**

| 路由 | Before | After | Δ |
|------|--------|-------|---|
| `/` First Load | 995 kB | **1026 kB** | +31 kB |
| `/chat/[id]` | 4394 kB | **4399 kB** | +5 kB |
| `/queue/[id]` | 1414 kB | **1296 kB** | −118 kB |
| `/studio/[id]` | 1055 kB | **934 kB** | −121 kB |

**结论（写入计划）：** Dashboard UI 改版对首页 JS 仅 **+31 kB**，不是数量级回归；交互卡顿更应查 `/chat` **4.4 MB** 路由与 LCP 图片。**Profiler / wdyr 仍待 P15。**

---

### 2.3 P01 — 首页默认封面

**Before → After**

| 维度 | Before | After | Δ |
|------|--------|-------|---|
| 资源格式 | 3× PNG | 3× WebP（[`public/images/`](public/images/)） | — |
| 文件体积合计 | **~4.5 MB** | **~610 KB**（324+167+105 KB） | **~−87%** |
| 渲染方式 | 原生 `<img>` 全尺寸 | `next/image` + `sizes` + 首张 `priority` | LCP 友好 |
| 关键文件 | — | [`recent-project-covers.ts`](lib/home/recent-project-covers.ts)、[`home-recent-projects.tsx`](components/home/home-recent-projects.tsx) | — |

**用户可见效果：** 首页三张默认封面加载更快；首卡 LCP 候选图优先加载；其余 lazy。

---

### 2.4 Image Studio 最近项目封面（P02 子项，未 commit）

**Before → After**

| 维度 | Before | After |
|------|--------|-------|
| `coverUrl` 逻辑 | `pickLatestGeneratedUrl(assets)` → Blob/全尺寸生成图 URL | 恒为 `HOME_STUDIO_DEFAULT_COVERS.image`（`/images/ImageStudio.webp`） |
| 有生成图时 | 可能下载 **数 MB** 单张 blob | 固定 **~324 KB** WebP，经 `next/image` 再缩略 |
| 与 Copy/ImagePlan | 不一致（后两者早已用默认图） | **三工作室统一策略** |
| 改动文件 | — | [`recent-projects.ts`](lib/home/recent-projects.ts)、单测 |

**用户可见效果：** 最近项目「图片工作室」卡片不再闪烁替换为生成图；封面与空状态一致，LCP/传输更稳定。

---

### 2.5 P12 — Chat Bundle Phase 1（7A + 7B + 7C）

**Before（`a42c7326`）→ After（`446f85e8`）— `/chat/[id]`**

| 指标 | Before | After | Δ |
|------|--------|-------|---|
| **First Load JS** | **4399 kB** | **3314 kB** | **−1085 kB (−24.7%)** |
| **Route JS** | **3877 kB** | **2792 kB** | **−1085 kB (−28.0%)** |
| **Shared JS** | 522 kB | 522 kB | ≈0 |
| 首包 mega-chunk | 2 个（3303 kB） | **1 个**（1776 kB streamdown/shiki） | Artifact 编辑器 **1527 kB 移出首包** |
| Lazy 编辑器 chunk | — | `c54f094...` **1064 kB** | 仅打开 Artifact 时加载 |

**实施拆分：**

| Step | Commit | 内容 |
|------|--------|------|
| 7A | `183b8543` | [`chat.tsx`](components/chat.tsx) — `next/dynamic` Artifact |
| 7B | `6d5ac790` | [`artifact-definitions.ts`](components/artifact-definitions.ts) — DataStreamHandler 解耦 |
| 7C | `446f85e8` | [`document-preview.tsx`](components/document-preview.tsx) + [`message.tsx`](components/message.tsx) — 预览轻量 + dynamic |

**用户可见效果：**
- 只浏览聊天、不打开 Artifact：**少下载 ~1.5 MB+ 首包 JS**，首屏解析/hydration 更快
- 打开 Artifact / document tool：按需 lazy 加载编辑器（功能保留）
- **未达** 分析文档保守目标 2200 kB；下一瓶颈：`f506...` streamdown/shiki **1776 kB**（Phase 2 / 7D）

---

### 2.6 P03 — Pyodide（仅审计）

**现状 Before（未改代码）：**
- [`app/(chat)/layout.tsx`](app/(chat)/layout.tsx) `beforeInteractive` 加载 Pyodide
- 误伤首页/Studio/Queue 等从不 Run Python 的页面
- 点击 Run 后额外 ~5.2 MB gzip wasm

**After（计划目标，未实施）：** layout 移除；[`artifacts/code/client.tsx`](artifacts/code/client.tsx) 按需 `ensurePyodideLoaded()`

产出：[`docs/pyodide-audit.md`](docs/pyodide-audit.md)

---

## 3. 修订计划正文中各 P 项「状态」行

在现有 P01 / P02 / P03 / P12 小节末尾各加 **「本轮状态」** 块（2–4 行），指向上述 Before/After 与文档，避免与旧「假设/修复」重复。

**P02 小节补充：** 原假设 `pickLatestGeneratedUrl` 全尺寸 Blob — Image Studio 路径已通过「仅用默认封面」规避；若未来恢复生成图缩略图，再补 `next/image` 远程优化。

**P12 小节补充：** Phase 1 ✅；Phase 2 目标 streamdown/shiki lazy（见 `chat-bundle-after-phase1.md` 建议）。

**推荐实施顺序表：** 将 P01、P12 Phase 1 标为 ✅；P03 标为「审计完成，待实施」；第一波顺序中 P00 注明「静态完成，Profiler 待 P15」。

---

## 4. 更新「预期总效果」与「整体验证」

在「预期总效果」表增加 **「已验证」** 列：

| 场景 | 已验证改善 | 待验证 |
|------|------------|--------|
| 首页 LCP | P01 −87% 默认图体积；Image Studio 固定默认封面 | Lighthouse 实测 |
| `/chat/[id]` 首包 | First Load −24.7% | Phase 2 streamdown |
| 点击/输入卡 | — | P00 Profiler、P15 |
| Pyodide 首屏 | — | P03 实施 |

「整体验证」清单勾选：home-recent-projects 单测（含默认封面用例）、chat bundle build 对比。

---

## 5. 不在此次计划文件更新范围内

- 不 commit 未提交的 `recent-projects.ts` 改动（除非用户另要求）
- 不跑新一轮 `pnpm build`（沿用已有文档数据）
- 不实施 P03 / P15 / Phase 0

---

## 执行步骤（确认后由 Agent 模式执行）

1. 编辑 plan frontmatter：更新 5 个 todo 的 status/content
2. 在「核心判断」后插入 **「已完成项与 Before/After」** 全节（含 4 张对比表 + mermaid）
3. 为 P00/P01/P02/P03/P12 各加「本轮状态」脚注
4. 更新「推荐实施顺序」与「预期总效果」表
5. （可选）在 plan 顶部 `overview` 一行摘要：*已完成 P01、P12 Phase 1、Image Studio 默认封面；Chat First Load −24.7%；首页图 −87%*
