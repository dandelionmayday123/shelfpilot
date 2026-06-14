# 图片需求（Image Plans）功能说明

> 版本：2026-06-07  
> 路由前缀：`/image-plans`

---

## 1. 功能概述

**图片需求**是独立于 Listing 文案队列的 workflow：用户上传竞品参考图，结合产品备注和/或已生成的 Listing 文案，由多模态模型输出结构化的 **Listing 图片需求方案**。

方案按 Amazon 常见槽位组织为四类：

| 类型 | 说明 |
|------|------|
| **Hero 主图** | 固定 1 条；白底、无图内文字 |
| **Feature 卖点图** | 信息图 / 卖点幻灯片，含图内文案建议 |
| **Lifestyle 场景图** | 产品使用场景 |
| **Comparison 对比图** | 对比、尺寸等（总数较少时可省略） |

输出面向设计师/摄影师的可执行 brief，**不是**文生图 prompt。每条需求通过 `referenceImageIds` 绑定竞品参考图，不再输出「图片描述」类视觉散文。

---

## 2. 用户流程

```mermaid
flowchart LR
  A[新建任务] --> B[上传参考图]
  B --> C[填写备注 / 关联 Listing]
  C --> D[指定图片总数]
  D --> E[生成]
  E --> F[查看双语 brief + 参考图]
```

1. 侧栏进入 **图片需求** → **新建**
2. **参考图**（必填，1–10 张，JPEG/PNG，单张 ≤ 5MB）
3. **备注** 与 **关联 Listing 文案** 至少填一项
4. **图片总数（含主图）**：默认 7，范围 4–9
5. 提交后自动创建任务并触发生成；详情页可 **重新生成**（`draft` / `failed` 状态）

---

## 3. 输入规则

| 字段 | 必填 | 说明 |
|------|------|------|
| `referenceImages` | 是 | 竞品图，`id` + blob 交付 URL |
| `notes` | 二选一 | 产品卖点、材质、场景等 |
| `sourceListingJobId` | 二选一 | 关联已有 Listing 任务（需已生成 listing） |
| `imageCount` | 否 | 含 1 张主图的总数，默认 7 |
| `title` | 否 | 任务标题，默认取备注首行 |

副图在 **Feature / Lifestyle / Comparison** 之间的比例由 prompt 按 Amazon 习惯分配，用户只需指定总数。

---

## 4. 输出结构

生成结果保存在 `ImagePlanJob.stageData.listingImagePlan`，类型见 `lib/image-plans/image-plan-types.ts`。

### 4.1 双语字段

所有文本 brief 均为双语对象：

```ts
type BilingualText = { zh: string; en: string };
```

**UI 展示**：`中文（英文）`，例如 `清晰展示产品（Show product clearly）`  
**复制**：同一格式 `中文（英文）`（见 `lib/image-plans/bilingual-text.ts`）

### 4.2 JSON Schema（模型输出）

```json
{
  "hero": {
    "goal": { "zh": "...", "en": "..." },
    "coreSellingPoint": { "zh": "...", "en": "..." },
    "referenceImageIds": ["<上传图的 id>"]
  },
  "features": [
    {
      "sellingPoint": { "zh": "...", "en": "..." },
      "copySuggestion": { "zh": "...", "en": "..." },
      "referenceImageIds": ["..."]
    }
  ],
  "lifestyles": [
    {
      "scene": { "zh": "...", "en": "..." },
      "targetUser": { "zh": "...", "en": "..." },
      "referenceImageIds": ["..."]
    }
  ],
  "comparisons": [
    {
      "comparisonContent": { "zh": "...", "en": "..." },
      "comparisonFocus": { "zh": "...", "en": "..." },
      "referenceImageIds": ["..."]
    }
  ]
}
```

### 4.3 校验规则（Parser）

- `1 + len(features) + len(lifestyles) + len(comparisons) === imageCount`
- 每条必须含至少一个有效的 `referenceImageIds`（支持 id 字符串或 1-based 序号）
- 无 `description` 字段；主图无 `copySuggestion`

### 4.4 各类型字段一览

| 区块 | 双语字段 | 参考图 | 备注 |
|------|----------|--------|------|
| Hero | `goal`、`coreSellingPoint` | ✓ | 无图内文案 |
| Feature | `sellingPoint`、`copySuggestion` | ✓ | `copySuggestion` 为 overlay 文案 |
| Lifestyle | `scene`、`targetUser` | ✓ | |
| Comparison | `comparisonContent`、`comparisonFocus` | ✓ | 总数少时可为空数组 |

---

## 5. 状态机

| 状态 | 说明 |
|------|------|
| `draft` | 已创建，未生成或等待重试 |
| `generating` | 生成中（详情页 2s 轮询） |
| `completed` | 生成成功 |
| `failed` | 生成失败，`stageData.generationMeta.error` 存原因 |

允许转换：`draft|failed` → `generating` → `completed|failed`。实现见 `lib/image-plans/image-plan-states.ts`。

---

## 6. 数据库

**表**：`image_plan_jobs`（`ImagePlanJob`）

| 列 | 类型 | 说明 |
|----|------|------|
| `id` | TEXT | cuid |
| `userId` | TEXT | 所属用户 |
| `title` | TEXT | 任务标题 |
| `notes` | TEXT | 备注 |
| `imageCount` | INT | 图片总数（含主图），默认 7 |
| `sourceListingJobId` | TEXT? | 关联 Listing 任务 |
| `referenceImages` | JSONB | `ReferenceImage[]` |
| `state` | TEXT | 状态机 |
| `stageData` | JSONB | `sourceListing`、`listingImagePlan`、`generationMeta` |

**迁移**：

- `20260606100000_image_plan_jobs` — 建表
- `20260607100000_image_plan_image_count` — 新增 `imageCount`

---

## 7. API

均需登录（Session）。

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/image-plans` | 任务列表 |
| POST | `/api/image-plans` | 创建任务 |
| GET | `/api/image-plans/[id]` | 任务详情 |
| PATCH | `/api/image-plans/[id]` | 更新草稿（仅 `draft`） |
| DELETE | `/api/image-plans/[id]` | 删除 |
| POST | `/api/image-plans/[id]/generate` | 触发生成（计费） |
| POST | `/api/image-plans/upload` | 上传参考图至 Blob |
| GET | `/api/image-plans/blob` | 私有 Blob 图片交付 |
| GET | `/api/image-plans/listing-sources` | 可选关联的 Listing 任务列表 |

**生成请求**：支持 `x-idempotency-key` / `clientRequestId` 幂等；计费类型 `image_plan_generation`，模型 surface `image-plans`。

---

## 8. 代码结构

### 8.1 工程层（可外包维护）

| 路径 | 职责 |
|------|------|
| `app/(chat)/image-plans/**` | 列表 / 新建 / 详情页 |
| `app/(chat)/api/image-plans/**` | REST API |
| `components/image-plans/**` | UI 组件 |
| `lib/image-plans/**` | 类型、校验、仓储、服务、状态机、DTO |
| `tests/unit/image-plan-*.test.ts` | 单元测试 |

### 8.2 私有核心（Amazon workflow 资产）

| 路径 | 职责 |
|------|------|
| `src/private/amazon-engine/image-plans/**` | Prompt 组装、多模态调用、JSON 解析 |
| `config/prompts/amazon/image-plans/identity-v1.md` | 系统指令与输出 schema |
| `src/services/image-plan-service.ts` | 对外服务边界（re-export runner/parser） |

非 `src/services/**` 代码不应直接 import `src/private/**`（见 `architecture.md`）。

### 8.3 生成调用链

```mermaid
flowchart TD
  ui[Image Plans UI] --> api[API / generate]
  api --> svc[lib/image-plans/image-plan-service]
  svc --> runner[src/services/image-plan-service]
  runner --> assembler[prompt-assembler]
  runner --> model[AI SDK generateText + images]
  model --> parser[image-plan-parser]
  parser --> db[stageData.listingImagePlan]
```

模型参数：`config/workflow/stages.ts` → `imagePlans`（`maxOutputTokens: 8192`，`temperature: 0.4`）。

---

## 9. UI 组件说明

| 组件 | 说明 |
|------|------|
| `image-plans-shell.tsx` | 列表页 |
| `image-plan-draft-shell.tsx` | 新建表单（含 `imageCount`） |
| `image-plan-detail-shell.tsx` | 详情、重试、参考图只读展示 |
| `listing-image-plan-panel.tsx` | 结果面板：双语字段 + 单复制按钮 + 参考图缩略图（点击大图） |
| `reference-images-upload.tsx` | 参考图上传 |
| `listing-source-picker.tsx` | 关联 Listing 选择器 |

---

## 10. 限制常量

见 `lib/image-plans/image-plan-limits.ts`：

| 常量 | 值 |
|------|-----|
| `REFERENCE_IMAGE_MIN` / `MAX` | 1 / 10 |
| `REFERENCE_IMAGE_MAX_BYTES` | 5 MB |
| `IMAGE_COUNT_MIN` / `MAX` / `DEFAULT` | 4 / 9 / 7 |
| `IMAGE_PLAN_TITLE_MAX` | 120 |
| `IMAGE_PLAN_NOTES_MAX` | 32_000 |

---

## 11. 运维备注

### 迁移

生产环境推荐：

```bash
npx prisma migrate deploy
npx prisma generate
```

`migrate dev` 若因历史迁移漂移报错，可先用 `migrate deploy` 应用 pending 迁移。

### 旧数据兼容

在双语 schema 上线**之前**生成的任务，其 `listingImagePlan` 为旧格式（单语字符串 + `description`）。新 UI 仅支持 `BilingualText` 结构，旧任务需 **重新生成**。

### 国际化

文案 key 前缀 `imagePlans.*`，定义于 `lib/i18n/zh.ts` / `en.ts`。
