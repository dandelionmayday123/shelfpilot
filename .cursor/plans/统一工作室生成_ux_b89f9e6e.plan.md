---
name: Unified Generation System
overview: 分 6 个独立 PR 渐进统一 AI 任务交互。先做展示层（Status Mapper → Badge → 详情 Polling），再做文案 Generating UX（内联改 job-state-panel，不抽 useGenerateJob）。列表 Polling 与 Generate Hook 延后，避免抽象过度与不必要的 API 成本。
todos:
  - id: pr-ugs-1
    content: "PR-UGS-1：lib/workflow/generation-status.ts — WorkGenerationStatus + mapQueue/mapImagePlan + workflow.* i18n + 单测"
    status: completed
  - id: pr-ugs-2
    content: "PR-UGS-2：GenerationStatusBadge — 替换列表/详情中的 StateBadge / ImagePlanStateBadge"
    status: completed
  - id: pr-ugs-3
    content: "PR-UGS-3：useGenerationPolling — 仅接入图需详情 + 文案详情（不接列表 shell）"
    status: completed
  - id: pr-ugs-4
    content: "PR-UGS-4：文案 Generating UX — 直接改 job-state-panel.tsx（乐观 generating + badge，不抽 useGenerateJob）"
    status: completed
  - id: pr-ugs-5
    content: "PR-UGS-5（可选）：列表 Polling — image-plans-shell / queue-shell，评估 API 成本后再做"
    status: pending
  - id: pr-ugs-6
    content: "PR-UGS-6（未来）：useGenerateJob — 仅当三工作室生成交互模式重复度足够高时再抽"
    status: pending
isProject: false
---

# Unified Generation System

## 目标

文案 / 图需 / 未来图片工作室共享 **AI 任务感知**：

```
Draft → Generating → Completed / Failed
```

对标 Cursor、Lovable、Bolt：点击 Generate → **Generating Badge** → 结果出现（不是按钮一直 Loading）。

## 硬性约束

| 做 | 不做 |
|----|------|
| 统一 **展示层** 状态与视觉 | 修改 `job-service` / `image-plan-service` 生成逻辑 |
| 详情页轮询 + 文案乐观 Generating UX | 引入 Worker / 消息队列 / 202 异步 API |
| 分 PR 独立验证、独立回滚 | 改 Prisma、新增 JobState、改 transition 表 |
| 复用现有 API | 过早抽象 `useGenerateJob` |

---

## 最大风险：过早抽象 `useGenerateJob`

三个工作室都叫 Generate，但 **不宜 early 统一**：

| 差异维度 | 文案 | 图需 | 未来图片 |
|----------|------|------|----------|
| 参数 | `event`, `generationTargets` | `clientRequestId`, body | TBD |
| 返回值 | `{ job: JobDTO }` | `{ job: ImagePlanJobDTO }` | TBD |
| 跳转 | `/queue` 列表 | `/image-plans/:id` 详情 | TBD |
| 错误处理 | transition 409 / toast | billing 402 / failed 态 | TBD |

**结论**：`useGenerateJob` 放到 **PR-UGS-6（未来）**，等三个工作室落地后，确认重复模式再抽。PR-UGS-4 直接在 [`job-state-panel.tsx`](components/queue/job-state-panel.tsx) 内联改交互。

---

## qa_review 的处理（两个维度）

**Generating** 回答：系统还在工作吗？

**QA Review** 回答：用户下一步要做什么？

这是两个维度，不应共用 Generating badge。

**统一 UI 规则（已确认）**：`qa_review` 映射为 **Completed**。审核 / 重新生成是 Completed 状态下的操作，不单独展示 Content Review badge。

映射见 `mapQueueJobState()`：`qa_review | completed | exported` → `completed`。

---

## PR 路线图

```mermaid
flowchart LR
  UGS1["PR-UGS-1\nStatus Mapper"]
  UGS2["PR-UGS-2\nGeneration Badge"]
  UGS3["PR-UGS-3\nDetail Polling"]
  UGS4["PR-UGS-4\nCopy Studio UX"]
  UGS5["PR-UGS-5\nList Polling\n可选"]
  UGS6["PR-UGS-6\nGenerate Hook\n未来"]

  UGS1 --> UGS2 --> UGS3 --> UGS4 --> UGS5
  UGS4 -.-> UGS6
```

每步可独立 merge、独立回滚。**Phase 1（UGS-1～3）** 完成后即可验证详情页体验；对用户可见价值在 **UGS-4**。

---

## PR-UGS-1：Status Mapper

**核心**，整个系统的基础。

新建 [`lib/workflow/generation-status.ts`](lib/workflow/generation-status.ts)：

```ts
export type WorkGenerationStatus =
  | "draft"
  | "generating"
  | "completed"
  | "failed";

export function mapImagePlanState(s: ImagePlanState): WorkGenerationStatus;
export function mapQueueJobState(s: JobState): WorkGenerationStatus;
export function isGeneratingStatus(s: WorkGenerationStatus): boolean;
```

- **图需**：1:1
- **文案**：running 内部态 → `generating`；`qa_review` 及终态 → `completed`
- **文案 failed**：服务端无 failed 态；不在 mapper 伪造，API 错误由组件层 toast + refetch

i18n：`workflow.status.draft | generating | completed | failed`

测试：[`tests/unit/generation-status.test.ts`](tests/unit/generation-status.test.ts)

**本 PR 无 UI 行为变化**，纯基础设施。

---

## PR-UGS-2：GenerationStatusBadge

新建 [`components/workflow/generation-status-badge.tsx`](components/workflow/generation-status-badge.tsx)

```tsx
<GenerationStatusBadge status={mapQueueJobState(job.state)} />
```

- 视觉：Draft / Generating（蓝，可选 pulse）/ Completed / Failed
- 替换 [`StateBadge`](components/queue/state-badge.tsx)、[`ImagePlanStateBadge`](components/image-plans/image-plan-state-badge.tsx) 在 **列表 + 详情** 的展示
- 旧 badge 可 thin-wrap 或逐步删除

**收益巨大**：以后所有工作室统一 `<GenerationStatusBadge />`。

---

## PR-UGS-3：Detail Polling

新建 [`hooks/use-generation-polling.ts`](hooks/use-generation-polling.ts)：

```ts
useGenerationPolling({
  status: WorkGenerationStatus,
  refetch: () => void | Promise<void>,
  intervalMs?: 2000,
});
```

**仅接入详情页**（本 PR 不接列表）：

- [`components/image-plans/image-plan-detail-shell.tsx`](components/image-plans/image-plan-detail-shell.tsx) — 替换内联 `refreshInterval`
- [`components/queue/job-detail-shell.tsx`](components/queue/job-detail-shell.tsx) — 新增，`status === 'generating'` 时 poll

** deliberately 不接**：

- [`image-plans-shell.tsx`](components/image-plans/image-plans-shell.tsx)
- [`queue-shell.tsx`](components/queue/queue-shell.tsx)

**原因**：列表 polling 在 50 条任务 × 2s 刷新时会产生大量不必要 DB/API/SWR 请求。用户主要时间在 **详情页等待结果**，先验证详情体验。

测试：[`tests/unit/use-generation-polling.test.ts`](tests/unit/use-generation-polling.test.ts)

---

## PR-UGS-4：Copy Studio Generating UX（价值最高）

**不改 API**，直接改 [`job-state-panel.tsx`](components/queue/job-state-panel.tsx)。

### 当前

```
Generate → 按钮 Loading → 完成
```

### 目标

```
Generate → Generating Badge → Completed
```

### 实现要点（内联，不用 hook）

1. 点击 submit / qa_fail → 乐观 `generating`（现有 `applyOptimisticQueueJobState`）
2. 跳转详情 `/queue/:id`（或保留跳列表，但详情需可见 Generating badge）
3. **不再**用 `pending ? t("misc.loading")` 作为唯一等待反馈
4. 详情页 `GenerationStatusBadge` + PR-UGS-3 轮询直到非 generating
5. transition fetch 仍在后台 `await`（业务逻辑不变），完成后 refetch

图需工作室 **本 PR 不改** generate 流程（已有较好体验）；图需 new 页阻塞问题留待 UGS-6 或单独评估。

---

## PR-UGS-5：List Polling（可选，放最后）

仅在确认需要时做：

- [`image-plans-shell.tsx`](components/image-plans/image-plans-shell.tsx)
- [`queue-shell.tsx`](components/queue/queue-shell.tsx)

条件：`jobs.some(j => map*(j.state) === 'generating')` 时才启用 interval。

**成本考量**：永久增加 API 调用与 SWR 刷新。多数用户不盯着列表看 generating 任务——**优先级低于详情页**。

---

## PR-UGS-6：Generate Hook（未来，可能不做）

仅当文案 / 图需 / 图片工作室生成交互 **重复度足够高** 时再抽 [`hooks/use-generate-job.ts`](hooks/use-generate-job.ts)。

触发条件示例：

- 三工作室都是：乐观 generating → fire API → detail poll → settled
- 参数/错误/跳转差异可用 studio-specific adapter 收敛

若始终差异大，**永远不抽**也是正确选择。

日后上 Worker：可能只需改各 studio 的 execute 层，Badge + Detail Polling + Status Mapper 不变。

---

## 共享层架构（当前范围）

```mermaid
flowchart TB
  subgraph now [PR-UGS-1～4 范围]
    Status["WorkGenerationStatus"]
    Badge["GenerationStatusBadge"]
    Poll["useGenerationPolling\n详情 only"]
    Panel["job-state-panel\n内联 Generating UX"]
  end

  subgraph later [UGS-5～6 可选]
    ListPoll["List Polling"]
    GenHook["useGenerateJob"]
  end

  Status --> Badge
  Status --> Poll
  Badge --> Panel
  Poll --> Panel
```

---

## 手动验收

| PR | 验收 |
|----|------|
| UGS-1 | 单测通过；mapper 覆盖 queue/imagePlan 各态 |
| UGS-2 | 两工作室列表/详情 badge 视觉一致 |
| UGS-3 | 图需/文案详情页 generating 时 2s 自动刷新；列表 **不** 额外请求 |
| UGS-4 | 文案点「生成 Listing」→ 立即 Generating badge → 自动 Completed（含 qa_review） |
| UGS-5 | 列表有 generating 任务时自动更新（若做） |

---

## 不在范围

- 服务端状态机 / 生成 pipeline 改动
- Worker / 消息队列
- 列表 filter Tab 重构（content_review 计数合并进 completed 可后续做）
- 图需 `image-plan-draft-shell` 新建页流程（除非 UGS-4 后单独开 PR）

---

## 推进原则

当前产品阶段：**小步 PR、独立回滚、低风险**，优于一次性完成全计划。UGS-1～3 铺基础设施；UGS-4 带来最大用户感知提升；UGS-5～6 按需再定。
