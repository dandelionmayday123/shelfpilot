---
name: 商品工作流 UI 重构
overview: 在保留现有 ASIN 竞品商品库的前提下，引入「我的商品」中心实体与商品级工作流 UI，并落地素材库；与 [.cursor/plans/商品模型.md](.cursor/plans/商品模型.md) 的数据模型分阶段对齐，导航与首页从「三工作室孤岛」演进为「商品 + 资源库 + 工作室」并存。
todos:
  - id: schema-product
    content: "P0: Prisma 新增 Product / ProductCompetitor / ProductAsset；ListingJob、ImagePlanJob、AppChat 增加可选 productId"
    status: pending
  - id: catalog-routes
    content: "P1: 新增 /catalog 列表与 /catalog/[id] 详情壳、侧边栏「我的商品」入口、i18n"
    status: pending
  - id: product-ingestion
    content: "P1: 商品录入 — 白话描述 + 图片/表格上传 → AI 提取属性；保留手动填表 Tab"
    status: pending
  - id: workflow-pipeline
    content: "P2: ProductDetailShell 上架管线三 StepCard；工作室 productId 预填与 ProductContextBanner"
    status: pending
  - id: competitor-ia
    content: "P3a: 竞品库 IA 命名澄清（/products 保持逻辑）；商品详情竞品 Tab 接 AsinProduct FK"
    status: pending
  - id: assets-library
    content: "P3b: /assets 素材库 UI + ProductAsset API；启用侧边栏素材库"
    status: pending
  - id: home-integration
    content: "P4: 首页最近商品、CommandBar/QuickActions 实装；Product → prompt context 组装层"
    status: pending
isProject: false
---

# 商品工作流 UI 重构

## 背景与目标

[商品模型.md](.cursor/plans/商品模型.md) 已论证：**需要以 Product 为中心串联文案 / 图需 / 图片**，同时保留 `AsinProduct` 竞品缓存。当前 UI 与此脱节：

| 现状 | 痛点 |
|------|------|
| 侧边栏三个工作室平级 | 用户不知道「先做什么、再做什么」 |
| [`/products`](app/(chat)/products/page.tsx) 仅 ASIN 竞品库 | 自有商品只能填 [`JobDraftShell`](components/queue/job-draft-shell.tsx) 里的 `productInfo` 大段文本 |
| 素材库 disabled（[`sidebar-main-nav.tsx`](components/sidebar-main-nav.tsx) L199–210） | 图片散落在 `AppChatAsset` 与 `ImagePlanJob.referenceImages`，无法按商品浏览 |
| 首页按工作室展示最近项目（[`recent-projects.ts`](lib/home/recent-projects.ts)） | 同一商品的三类任务无法在一处查看 |

**本计划目标**：UI 层建立 **工作流（商品上架管线）** + **传统竞品商品库** + **商品关联素材库**，并与 Product 数据模型渐进对接。

---

## 待定决策（实现前需拍板）

两项入口组织方式你标为「待定」，计划采用 **推荐默认 + 可切换分支**：

| 决策 | 推荐默认 | 备选 |
|------|----------|------|
| 工作流主入口 | **Hybrid**：商品详情页主推管线，侧边栏保留三工作室 | 纯 product_hub 或纯 studio_first |
| 商品库呈现 | **分开展示**：「我的商品」+「竞品库」（现有 `/products`） | 统一 Tab 页或本阶段不改竞品库 |

若后续选定纯 `studio_first`，Phase 2 的商品详情页可降级为只读汇总，不强制从商品发起任务。

---

## 目标信息架构

```mermaid
flowchart TB
  subgraph nav [Sidebar]
    Home["/"]
    subgraph workspace [工作区]
      Catalog["我的商品 /catalog"]
      Queue["文案 /queue"]
      ImagePlans["图需 /image-plans"]
      Studio["图片 /studio"]
    end
    subgraph resources [资源]
      Competitors["竞品库 /products"]
      Assets["素材库 /assets"]
    end
  end

  Catalog --> ProductDetail["/catalog/id"]
  ProductDetail --> QueueJob["/queue/id"]
  ProductDetail --> PlanJob["/image-plans/id"]
  ProductDetail --> StudioSession["/studio/id"]
  Competitors --> AsinResolve["resolve API"]
  AsinResolve --> ProductDetail
  Assets --> ProductAssets["按 productId 筛选"]
```

**导航变更**（[`components/sidebar-main-nav.tsx`](components/sidebar-main-nav.tsx)）：

- **工作区** 顶部新增「我的商品」→ `/catalog`（在三个工作室之上，体现工作流主轴）
- **资源** 保留「竞品库」→ `/products`（文案/i18n 可改为「竞品库」以区分「我的商品」）
- **资源** 启用「素材库」→ `/assets`（替换 Coming soon）

现有三个工作室 **不删除**，作为熟练用户快捷入口与深度编辑页。

---

## 核心 UI：商品工作流

### 1. 我的商品列表 — `/catalog`

新建与 [`ProductsShell`](components/products/products-shell.tsx) 同模式的 shell：

| 文件 | 职责 |
|------|------|
| `app/(chat)/catalog/page.tsx` | 路由 |
| `components/catalog/catalog-shell.tsx` | 列表 + 搜索 +「新建商品」 |
| `components/catalog/product-ingestion-panel.tsx` | **录入主界面**（见下节） |
| `components/catalog/product-form-panel.tsx` | 手动结构化填表（备选） |
| `app/(chat)/api/catalog/route.ts` | `GET`/`POST`（依赖 Product 表） |
| `app/(chat)/api/catalog/extract/route.ts` | AI 从白话/图片/表格提取属性 |

列表卡片展示：封面（首张 referenceImage 或占位）、名称、站点、**管线进度摘要**（文案/图需/图片 三态：未开始 / 进行中 / 已完成）。

---

### 1b. 商品录入：AI 优先，填表备选（应对「模型过重」）

[商品模型.md](.cursor/plans/商品模型.md) 已标注风险：**结构化字段过多会导致填表成本变高**。录入 UX 采用 **「先丢材料，AI 填表；不满意再手改」**，而非一上来要求填完整表单。

#### 录入模式（Tab 切换）

| Tab | 用户操作 | 系统行为 |
|-----|----------|----------|
| **快速录入**（默认） | 白话描述 + 可选上传商品图 + 可选上传表格 | 调用 `POST /api/catalog/extract` → LLM 输出结构化草稿 |
| **手动填表**（保留） | 直接编辑名称、品牌、卖点、属性等字段 | 跳过 AI，等同熟练用户快捷路径 |

**快速录入** 界面三块输入（均可选，但至少需「白话描述 / 图片 / 表格」之一）：

1. **白话描述** — 大文本框，placeholder 如「这是一款 30L 户外防水背包，尼龙材质，适合徒步…」；对应 DB 字段 `rawDescription`（保留原文，供 Agent 与后续重提取）
2. **商品图片** — 拖拽上传 1–N 张；存 `ProductAsset`（kind: `uploaded`）；vision 模型参与提取外观、颜色、材质等
3. **表格** — 上传 CSV / XLSX（产品规格表、供应商报价单、关键词表等）；复用 [`QueueKeywordCsvImport`](components/queue/queue-keyword-csv-import.tsx) 的解析模式（先 CSV，XLSX 可 Phase 2）；表格列映射为 `attributes` / `sellingPoints`

#### AI 提取流程

```mermaid
flowchart TD
  Input["白话 + 图片 + 表格"]
  Extract["POST /api/catalog/extract"]
  Draft["结构化草稿预览"]
  Confirm["用户确认 / 编辑"]
  Save["POST /api/catalog"]

  Input --> Extract --> Draft --> Confirm --> Save
```

- **提取服务**：`lib/catalog/product-extractor.ts` — 组装 multimodal prompt，输出 JSON schema：
  - `name`, `brand`, `marketplace`（可猜）
  - `sellingPoints[]`
  - `attributes{}`
  - `targetAudience`, `useCases[]`（可选）
  - `confidence` / `fieldSources`（哪条输入贡献了哪个字段，便于 UI 标注）
- **预览 UI**：提取完成后展示 **可编辑草稿**（非直接落库），用户可改任意字段后点「创建商品」
- **详情页补提取**：`ProductDetailShell` 基础信息 Tab 提供「重新从材料提取」按钮，不覆盖用户已手改字段（merge 策略：仅填充空字段，或显式勾选要覆盖的字段）

#### 字段必填策略（降低心理负担）

- **创建时真正必填**：仅 `name`（AI 通常能从材料推断；推断不出则用「未命名商品」+ 强制用户补）
- **其余结构化字段**：全部可选，允许商品先以 `rawDescription` + 图片存在，进入工作流后再逐步补全
- **手动填表 Tab**：面向需要精确控制的场景，展示完整字段集

#### 数据模型补充

```prisma
model Product {
  // ...既有字段
  rawDescription   String?   // 用户白话原文
  extractionMeta   Json?     // 最近提取时间、模型、fieldSources
}
```

### 2. 商品详情 / 工作流枢纽 — `/catalog/[id]`

这是工作流的 **中心页面**（非多步 wizard，而是 **管线看板 + 跳转**）：

```mermaid
flowchart LR
  subgraph hub [ProductDetailShell]
    Info["基础信息 Tab"]
    Competitors["竞品 Tab"]
    Media["媒体 Tab"]
    Pipeline["上架管线"]
  end

  Pipeline --> CopyStep["文案 ListingJob"]
  Pipeline --> PlanStep["图需 ImagePlanJob"]
  Pipeline --> ImageStep["图片 Studio"]

  CopyStep --> QueueDetail["/queue/id"]
  PlanStep --> PlanDetail["/image-plans/id"]
  ImageStep --> StudioDetail["/studio/id"]
```

**[`ProductDetailShell`](components/catalog/product-detail-shell.tsx)** 分区：

1. **基础信息** — 顶部保留 `rawDescription` 可编辑区 + 结构化字段（卖点、属性、目标人群）；支持「从材料重新提取」；默认展示 AI 已填字段，空项折叠为「添加更多属性」
2. **竞品** — 复用 [`CompetitorRefsEditor`](components/queue/competitor-refs-editor.tsx) + 从竞品库挑选（`/api/products` + resolve），存 FK 到 `AsinProduct` 而非文本快照
3. **媒体** — 参考图上传；链到该商品在素材库的筛选视图
4. **上架管线**（核心工作流 UI）— 三张 **StepCard**：

| 步骤 | 状态来源 | 主操作 |
|------|----------|--------|
| 文案 | 最新 `ListingJob` where `productId` | 「创建文案任务」或「继续」→ `/queue/[id]` |
| 图需 | 最新 `ImagePlanJob` where `productId` | 「生成图需」；可默认 `sourceListingJobId` |
| 图片 | 最新 `AppChat` where `productId` | 「打开图片工作室」→ `/studio/new?productId=` |

StepCard 视觉：复用 [`JobStatePanel`](components/queue/job-state-panel.tsx) / [`job-states.ts`](lib/queue/job-states.ts) 的 display bucket 语义（draft / generating / review / completed），三工作室统一四态语言。

**创建任务时预填**：从 Product 组装 `productInfo`（过渡期）或结构化 context（Phase 2+），竞品、参考图、marketplace 自动带入，避免在 [`JobDraftShell`](components/queue/job-draft-shell.tsx) 重复填写。

### 3. 工作室页面的最小改造

不重构现有 state machine，只加 **商品上下文**：

- [`JobDraftShell`](components/queue/job-draft-shell.tsx)、[`ImagePlanDraftShell`](components/image-plans/image-plan-draft-shell.tsx)、studio 创建：支持 `?productId=` query，显示 `ProductContextBanner`（商品名 + 返回详情链接）
- 各 Job 创建 API 接受可选 `productId`；详情页显示关联商品 chip

---

## 传统商品库（竞品库）

**保持现有能力**，仅做 IA 澄清，避免与「我的商品」混淆：

| 项 | 做法 |
|----|------|
| 路由 | 继续 `/products`（或 alias `/products/competitors`，旧链保留） |
| UI | [`ProductsShell`](components/products/products-shell.tsx) 标题/副标题改为「竞品库」；ASIN 查询、保存、列表逻辑 **不变** |
| 与工作流连接 | 商品详情「竞品 Tab」内嵌「从竞品库添加」picker；[`competitor-refs-editor`](components/queue/competitor-refs-editor.tsx) 继续走 `/api/products/resolve` |
| i18n | [`lib/i18n/zh.ts`](lib/i18n/zh.ts) / `en.ts` 区分 `catalog.*` 与 `products.*`（竞品） |

---

## 素材库

目标：**商品级可浏览、可复用的媒体**，而非仅 chat 会话内资产。

### 数据层（与 UI 同步的最小模型）

```prisma
model Product {
  id, userId, companyId?, name, brand, marketplace, ...
  sellingPointsJson, attributesJson, ...
  competitorLinks ProductCompetitor[]  // → AsinProduct
  assets ProductAsset[]
  listingJobs ListingJob[]
  imagePlanJobs ImagePlanJob[]
  studioChats AppChat[]
}

model ProductAsset {
  id, productId, url, kind, name, source  // uploaded | generated | imported
  createdAt
}
```

- **Phase A**：新建 `ProductAsset` + 上传 API；图需 referenceImages、studio 生成图 **可选** 回写 `productId`
- **Phase B**：迁移/索引现有 `AppChatAsset`（`sourceChatId` 关联），素材库默认展示全量，支持按 `productId` 筛选

### UI — `/assets`

| 文件 | 职责 |
|------|------|
| `app/(chat)/assets/page.tsx` | 路由 |
| `components/assets/assets-shell.tsx` | 网格/列表、上传、筛选（全部 / 按商品 / 按类型） |
| `app/(chat)/api/assets/route.ts` | CRUD |

商品详情「媒体 Tab」与素材库 **同一数据源**；侧边栏素材库入口启用。

---

## 首页改造

在 [home_recent_projects 计划](.cursor/plans/home_recent_projects_94b57c38.plan.md) 已落地基础上扩展：

| 区域 | 变更 |
|------|------|
| [`HomeCommandBar`](components/home/home-command-bar.tsx) | 可搜索/跳转：我的商品、竞品 ASIN、工作室（替换 placeholder） |
| [`HomeQuickActions`](components/home/home-quick-actions.tsx) | 「新建商品」「查竞品 ASIN」链到 `/catalog/new`、`/products` |
| 最近项目 | **新增一行「最近商品」**（`getHomeRecentProducts`）；保留原三工作室行或合并为「商品卡片内嵌三任务状态」——推荐后者作为 Phase 3 优化 |
| [`HomeFeatureCards`](components/home/home-feature-cards.tsx) | 增加「我的商品」卡片 → `/catalog` |

---

## 实施分期

与 [商品模型.md](.cursor/plans/商品模型.md) 对齐，**先后端 schema 再 UI 接线**，但 UI shell 可并行：

```mermaid
flowchart TD
  P0["P0 Schema: Product + productId on jobs"]
  P1["P1 UI: /catalog 列表 + 详情壳子"]
  P2["P2 管线: StepCard + 预填创建任务"]
  P3["P3 竞品库 IA + 素材库 /assets"]
  P4["P4 首页 + prompt 结构化上下文"]
```

### P0 — 数据基础（阻塞真实数据，不阻塞静态 UI mock）

- Prisma：`Product`、`ProductCompetitor`、`ProductAsset`；`ListingJob` / `ImagePlanJob` / `AppChat` 增加可选 `productId`
- `lib/catalog/*`：repository、DTO、Product → prompt context 组装（[`workflow-context.ts`](lib/queue/workflow-context.ts) 扩展）

### P1 — 我的商品 UI 壳 + AI 录入

- 路由 `/catalog`、`/catalog/new`（录入页）、`/catalog/[id]`、侧边栏入口、i18n
- **`ProductIngestionPanel`**：快速录入（白话 + 图 + 表）+ 手动填表 Tab
- **`POST /api/catalog/extract`** + `lib/catalog/product-extractor.ts`（multimodal LLM）
- 列表/详情接口未就绪时可 mock 提取结果，但录入 UX 先定稿

### P2 — 工作流管线

- `ProductDetailShell` 上架管线三 StepCard
- 创建 Job/Session 时 `productId` 预填；各工作室 `ProductContextBanner`
- 竞品 Tab 接 `AsinProduct` FK

### P3 — 资源库

- 竞品库文案/命名澄清（不动核心逻辑）
- 素材库 `/assets` + `ProductAsset` 上传；启用侧边栏入口
- 图需/工作室产出可选「保存到商品素材」

### P4 — 首页与 Agent 上下文

- 最近商品、CommandBar 实装
- 各 assembler 逐步从 `productInfo` 字符串切到结构化 Product context

---

## 关键复用与约束

- **复用**：`ProductsShell` 布局模式、`QueueKeywordCsvImport` 表格解析、`CompetitorRefsEditor`、`JobStatePanel` 状态语义、`surfaceCardClass` 等 design bundles
- **录入原则**：默认路径是「丢材料 → AI 提取 → 确认」；手动填表永远可用，不强迫用户理解 ontology
- **不重构**：listing state machine（[`job-states.ts`](lib/queue/job-states.ts)）、amazon-engine pipeline、Rainforest 竞品查询
- **向后兼容**：`productId` 全程可选；无商品的老 Job/会话行为不变
- **废弃**：不复活 `ListingProject` 表；其「结构化 features + 竞品」概念由 `Product` 吸收

---

## 验收标准

1. 用户可用 **白话 / 图片 / 表格** 任一组合创建商品，AI 返回可编辑草稿后确认落库
2. 用户可随时切换到 **手动填表** Tab，不经过 AI 直接创建商品
3. 创建时除名称外无强制结构化字段；仅白话+图也可进入工作流
4. 用户可从 `/catalog` 进入详情页，看到文案 → 图需 → 图片 管线状态
5. 从管线发起任务后，工作室内显示关联商品且字段已预填
6. `/products` 竞品 ASIN 库功能与现网一致，且可从商品详情引用
7. `/assets` 可浏览/上传素材，并按商品筛选；侧边栏素材库可点击
8. 未关联商品的老 `/queue/[id]` 等页面仍正常工作
