# 对话侧边栏标题（Chat Sidebar Title）更新说明

> 版本：2026-06-09  
> 阶段：**第一阶段**（首条用户消息截断摘要；不含 LLM 语义标题）

---

## 1. 问题与目标

**问题**：左侧「最近对话」列表中，每条记录长期显示 `New chat`，未反映首轮对话内容。

**目标**：用户发送首条消息后，侧边栏显示基于该消息生成的短标题（与其他 Agent 的常见做法一致：截取首条 user 消息，而非固定占位符）。

**范围外（第二阶段，尚未实现）**：用便宜模型异步生成 3–8 词的语义化摘要标题（类似 ChatGPT）。

---

## 2. 产品规则

| 规则 | 说明 |
|------|------|
| 标题来源 | 首条 **user** 消息的文本 |
| 生成算法 | `config/prompts/chat.ts` → `generateTitleFromUserMessage`：去换行、合并空白；≤40 字原样，否则截断并加 `...` |
| 空消息 | 仍保留 `New chat` |
| 默认值常量 | `lib/storage/chat-db.ts` → `DEFAULT_CHAT_TITLE = "New chat"` |
| 侧边栏展示 | `components/sidebar-history-item.tsx` 渲染 `chat.title`（无需改 UI） |
| 列表刷新 | `components/chat.tsx` 在 `onFinish` 后 `mutate` 历史列表 |

---

## 3. 实现逻辑

### 3.1 新建对话（`appendUserMessage` 创建分支）

保存首条 user 消息时，`app_chats.title` 直接设为 `deriveChatTitleFromParts(message.parts)`，不再硬编码 `New chat`。

### 3.2 已有对话仍为默认标题（更新分支）

若 `existing.title === DEFAULT_CHAT_TITLE`：

- **尚无 user 消息**：用当前这条消息生成标题
- **已有 user 消息**（历史遗留）：从 DB 最早一条 user 消息回填标题

因此：用户再次向旧对话发消息时，也会顺带修复仍为 `New chat` 的历史记录。

### 3.3 历史数据回填

一次性脚本（部署或本地可手动执行）：

```bash
pnpm exec tsx scripts/backfill-chat-titles.ts
```

扫描 `title = 'New chat'` 的会话，按首条 user 消息更新标题。

---

## 4. 数据与 API

| 对象 | 说明 |
|------|------|
| 表 `app_chats.title` | 侧边栏显示字段；无 schema 变更 |
| `GET /api/history` | 返回 `{ chats: [{ id, title, ... }] }`，标题来自 DB |

**未接入（预留）**：

| 能力 | 状态 |
|------|------|
| `updateChatTitleById`（`lib/db/queries.ts`） | 存在，当前由 `chat-db` 内联更新 |
| 流式事件 `data-chat-title` | 类型与 `DataStreamHandler` 监听已预留，第一阶段未 emit |

---

## 5. 涉及文件

```
lib/storage/chat-db.ts              # 标题生成与写入（核心）
config/prompts/chat.ts              # generateTitleFromUserMessage
scripts/backfill-chat-titles.ts      # 历史回填
components/sidebar-history-item.tsx # 展示 chat.title（无改动）
components/chat.tsx                 # onFinish 刷新历史（无改动）
```

---

## 6. 本地验证

```bash
pnpm dev
```

| 编号 | 步骤 | 预期 |
|------|------|------|
| CT-01 | 新建对话，发送 `hi` | 侧边栏显示 `hi`，而非 `New chat` |
| CT-02 | 发送超过 40 字的消息 | 标题为前 40 字 + `...` |
| CT-03 | 刷新页面 | 标题持久化，仍正确 |
| CT-04 | 执行 `backfill-chat-titles.ts` 后刷新 | 历史 `New chat` 变为首条消息摘要 |

---

## 7. 已知说明 / 后续

- 标题是**原文截断**，不是 LLM 总结；中文长句可能不够「概括」。
- 仅 **user** 消息参与标题；纯 assistant 先导会话仍可能为 `New chat`。
- 第二阶段计划：首轮结束后异步调用小模型生成摘要标题，并通过 `data-chat-title` 即时刷新侧边栏。
