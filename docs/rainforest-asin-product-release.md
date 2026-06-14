# ASIN 商品库与 Rainforest 集成更新说明

> 版本：2026-06-09（增补企业目录隔离）  
> 分支：`feature/rainforest-asin-product` / 后续在 `feature/image-plans` 工作区演进

---

## 1. 更新目标

1. **商品库（工作区菜单）**：用户输入 ASIN + Amazon 站点，通过 [Rainforest API](https://www.rainforestapi.com/) 查询商品信息，预览后可保存到数据库，供本企业复用。
2. **文案队列 — 按 ASIN 添加竞品**：保留原有手动粘贴竞品标题/文案；新增输入 ASIN 的方式，优先读**全局** Rainforest 缓存，缺失时自动调 Rainforest 并回写库，再映射为 `CompetitorReference` 参与 Listing 生成。

### 已确认的产品规则

| 规则 | 说明 |
|------|------|
| Rainforest 缓存 | **全局共享**，按 `asin + amazonDomain` 去重；任意租户可复用，减少第三方 API 调用 |
| 商品目录（可见/可选） | **按企业隔离**；列表、保存、删除仅作用于当前用户所属企业的目录 |
| 个人用户（无 `companyId`） | 目录按 `createdByUserId` 过滤；删除会移除全局缓存行（仅当其创建者时） |
| 审计字段 | `createdByUserId` 记录首次入库者；`CompanyAsinProduct.addedByUserId` 记录加入企业目录的操作者 |
| 入库内容 | `rawJson` 存完整 Rainforest 响应 + 摘要字段供列表/卡片展示 |
| 竞品映射 | `title` = 商品标题；`content` = feature bullets + description（截断至竞品字段上限） |
| resolve 自动入库 | 命中或新抓取后，**同时**写入全局缓存并加入当前用户企业目录（若有企业） |
| 计费 | Rainforest credits 为外部额度，应用内暂不扣费 |

### 两层数据模型

```
asin_products          ← 全局 Rainforest 缓存（跨企业 dedup）
       ↑
company_asin_products  ← 企业目录（哪些商品在本企业「商品库」中可见）
```

---

## 2. 数据库变更

### 2.1 初始表（Rainforest 缓存）

**迁移文件**：`prisma/migrations/20260605000000_asin_products/migration.sql`

| 对象 | 说明 |
|------|------|
| 表 `asin_products` | 全局 ASIN 商品缓存 |
| 唯一约束 | `(asin, amazonDomain)` |
| 索引 | `asin`、`createdByUserId` |

### 2.2 企业目录（2026-06-09）

**迁移文件**：`prisma/migrations/20260609100000_company_asin_products/migration.sql`

| 对象 | 说明 |
|------|------|
| 表 `company_asin_products` | 企业 ↔ 商品关联 |
| 字段 | `companyId`、`asinProductId`、`addedByUserId`、`createdAt` |
| 唯一约束 | `(companyId, asinProductId)` |
| 历史数据 | 迁移时将已有 `asin_products` 全部挂到**最早创建的企业**（当前环境为测试公司） |

**Prisma 模型**：`AsinProduct`、`CompanyAsinProduct`（见 `prisma/schema.prisma`）

**部署迁移**：

```bash
pnpm prisma migrate deploy
```

---

## 3. 环境变量

在 `.env` / 部署环境中配置：

```bash
RAINFOREST_API_KEY=your_rainforest_api_key
```

示例见 `.env.example`。密钥仅服务端读取（`lib/rainforest/config.ts`），不会暴露给前端。

---

## 4. API 变更

所有接口需登录（`requireSessionUserId()`）。

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/products` | **本企业目录**商品列表（个人用户为 `createdByUserId` 过滤），可选 `?q=` 搜索 |
| POST | `/api/products` | upsert 全局缓存 + 加入本企业目录；body 可带 `raw` 避免二次 Rainforest 调用 |
| POST | `/api/products/lookup` | 预览（仍调 Rainforest）；`existsInDb` = 是否已在**本企业目录**（非全局是否存在） |
| POST | `/api/products/resolve` | 竞品解析：**先查全局缓存**（不按企业过滤）；命中或新抓取后 upsert 全局缓存并加入本企业目录 |
| DELETE | `/api/products/[id]` | 从本企业目录移除；**不删除**全局 `asin_products` 行 |

**lookup / resolve 请求体**：

```json
{
  "asin": "B073JYC4XM",
  "amazonDomain": "amazon.com"
}
```

**resolve 响应示例**：

```json
{
  "competitor": { "title": "...", "content": "..." },
  "product": { "id": "...", "asin": "...", "title": "..." },
  "source": "cache"
}
```

`source` 为 `cache`（全局缓存命中）或 `api`（本次新抓取并已写入全局缓存）。

---

## 5. 前端变更

| 位置 | 说明 |
|------|------|
| 侧边栏「工作区」 | **商品库** → `/products` |
| `components/products/products-shell.tsx` | 查询、预览、保存、**本企业**列表、从目录删除 |
| `components/queue/competitor-refs-editor.tsx` | 「通过 ASIN 添加竞品」 |

竞品数据仍写入 `ListingJob.stageData.competitorRefs`，Listing 生成链路不变。

---

## 6. 代码结构

```
lib/rainforest/
  config.ts      # RAINFOREST_API_KEY
  domains.ts     # Amazon 站点 ↔ marketplace 映射
  client.ts      # fetchAsinProduct、extractAsinSummary、summaryToCompetitorReference

lib/asin/
  asin-repository.ts   # 全局缓存 CRUD（getAsinProduct、upsertAsinProduct）
  asin-catalog.ts      # 企业/个人目录 scope、列表、关联、移除
  asin-mapper.ts       # DTO 映射

app/(chat)/api/products/   # REST 路由
app/(chat)/products/       # 商品库页面

tests/response_example.json   # Rainforest 响应样例（本地参考）
```

---

## 7. 本地验证

```bash
pnpm install
pnpm prisma migrate deploy
pnpm dev
```

### 7.1 企业目录隔离

1. 用 **企业 A** 的账号登录，打开 **商品库**，查询并保存某 ASIN。
2. 用 **企业 B** 的账号登录，打开商品库列表 → **不应**看到 A 保存的商品。
3. 企业 B 在同一 ASIN 上点 lookup / resolve → 应 **不调 Rainforest**（全局缓存命中），保存后出现在 B 的目录。

### 7.2 竞品解析

1. 打开 **文案队列** → 竞品参考 → **通过 ASIN 添加竞品**。
2. 确认自动填充标题与文案；全局已有缓存时 Network 中 resolve 的 `source` 为 `cache`。

---

## 8. 已知说明

- **lookup 每次都会调用 Rainforest**（用于预览最新数据）；保存时可传 `raw` 复用 lookup 结果，避免重复扣费。
- **resolve / getAsinProduct 查库不按企业过滤**，以便跨企业复用 Rainforest 缓存。
- **existsInDb**（lookup 响应）表示该 ASIN 是否已在**当前用户企业目录**，不是全局是否存在。
- 从商品库 **删除** 仅解除企业目录关联；全局缓存保留供其他企业 / resolve 复用。
- 商品库 API 通过 `job-service` 复用 session 鉴权；需保证 `pnpm install` 完整。
