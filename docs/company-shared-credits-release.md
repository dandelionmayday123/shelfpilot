# 企业账户与共享额度（Company Shared Credits）更新说明

> 版本：2026-06-09（增补平台成员管理）  
> 分支/工作区：AIGateway 本地开发

---

## 1. 更新目标

在现有个人计费（套餐 quota / 个人 `User.balance` credit）之上，增加：

1. **企业账户**：`Company` 模型，用户绑定企业并区分角色（owner / admin / member）。
2. **共享额度池**：额度挂在 `Company.balance`（CNY），成员共用；对话时从企业池扣费。
3. **用户中心**：展示当前企业、共享池剩余、个人累计消耗。
4. **企业管理后台**：owner/admin 查看成员、调额、增删成员（仅本企业）。

### 已确认的产品规则

| 规则 | 说明 |
|------|------|
| 企业成员计费来源 | **仅**使用企业共享池，不回退个人 `User.balance` |
| 平台超管 | `platformRole = superadmin`；跨企业，负责**创建企业、给企业池充值、分配企业负责人与成员** |
| 企业 Admin 权限 | `companyRole` 为 `owner`/`admin`；限**本企业**：管成员、看额度、**给成员分配/限额**；**不能增加企业池总量** |
| 成员额度上限 | `User.companyCreditLimit`（CNY，可空）：成员从共享池累计消耗的上限；空=不限（仅受池总量约束） |
| 个人用户 | `companyId` 为空时，行为与改造前一致 |

---

## 2. 数据库变更

**迁移文件**：`prisma/migrations/20260604000000_company_shared_credits/migration.sql`

| 对象 | 变更 |
|------|------|
| 枚举 `CompanyRole` | `owner` / `admin` / `member` |
| 表 `companies` | `id`, `name`, `balance`（共享池，默认 0）, 时间戳 |
| `auth_users` | `companyId`（可空）, `companyRole`（默认 `member`） |
| `usage_ledger` | `companyId`（可空），便于按企业/成员统计 |

**Prisma 模型**：见 `prisma/schema.prisma` 中 `Company`、`User`、`UsageLedger` 增量字段。

---

## 3. 计费逻辑变更

### 3.1 鉴权优先级（`lib/services/entitlement.ts`）

```
bypass（白名单）
  → 企业成员且 company.balance > 0 → credit（creditTarget=company）
  → 有效套餐 → quota
  → 无企业且 user.balance > 0 → credit（creditTarget=user）
  → 否则 PLAN_REQUIRED / INSUFFICIENT_BALANCE
```

企业成员即使有个人余额或有效套餐，也会**优先且仅**走企业共享池（`planCode: company_shared`）。

### 3.2 扣费提交（`lib/services/usage.ts`）

- **credit + company**：原子扣减 `companies.balance`；`UsageLedger.cost` 写入实际 `creditChargeCny`（此前 credit 模式 cost 恒为 0）；`UsageLedger.companyId` 写入企业 ID。
- **credit + user**：仍扣减 `auth_users.balance`，逻辑与改造前一致。
- 接入路由：`app/(chat)/api/chat/send/route.ts`、`app/(chat)/api/chat/reveal-next/route.ts` 透传 `creditTarget`、`companyId`。

---

## 4. API 变更

### 4.1 用户侧（需登录）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/gw/auth/me` | 新增 `company: { id, name } \| null`、`companyRole` |
| GET | `/api/gw/account/summary` | 新增 `company.sharedCredits`、`personalUsage`（成员在共享池上的累计 `sum(cost)`） |

### 4.2 企业管理侧（需 `owner` 或 `admin`）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/admin/company` | 本企业概览 + 成员列表 + 每人 usage + 每人 `creditLimit` |
| POST | `/api/admin/company/members` | 按邮箱将**已注册用户**加入本企业，body: `{ email, role?: "admin" \| "member" }` |
| PATCH | `/api/admin/company/members` | **仅 owner**：改角色，body: `{ userId, role: "admin" \| "member" }` |
| DELETE | `/api/admin/company/members` | 移出成员（不可删 owner；admin 不能删 admin） |
| POST | `/api/admin/company/members/limit` | 设/清成员额度上限，body: `{ userId, creditLimit: number \| null }`（不影响池总量） |

> ⚠️ 企业 admin **不再能给企业池充值**。原 `POST /api/admin/company/balance` 已删除。

网关实现：`lib/admin/guard.ts` → `requireCompanyManager()`。

### 4.3 平台超管侧（需 `platformRole = superadmin`）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/platform/companies` | 所有企业列表（成员数、共享额度、累计消耗） |
| POST | `/api/platform/companies` | 新建企业，body: `{ name, initialBalance?: number }` |
| POST | `/api/platform/companies/[id]/balance` | 给指定企业池充值/扣减，body: `{ delta: number, note?: string }`，记 `admin_adjust` 审计 |
| GET | `/api/platform/companies/[id]/members` | 指定企业的成员列表（邮箱、角色、usage） |
| POST | `/api/platform/companies/[id]/members` | 按邮箱将**已注册用户**加入指定企业，body: `{ email, role?: "owner" \| "admin" \| "member" }` |
| PATCH | `/api/platform/companies/[id]/members` | 修改成员角色，body: `{ userId, role: "owner" \| "admin" \| "member" }`；设为 `owner` 时原 owner 自动降为 `admin` |
| DELETE | `/api/platform/companies/[id]/members` | 移出成员，body: `{ userId }`；清空 `companyId` 与 `companyCreditLimit` |

**Owner 转移**：平台侧指定新 `owner` 时，同企业内原有 `owner` 会自动降为 `admin`（单企业仅保留一位 owner）。

**与 `/admin` 的区别**：平台超管以**平台视角**管理任意企业，**无需**把自己的账号绑到目标企业，也**无**「切换当前企业」概念；企业 owner/admin 的 `/admin` 仍只能操作登录用户自身 `companyId` 对应的企业。

网关实现：`lib/admin/platform-guard.ts` → `requirePlatformAdmin()`；成员写操作：`lib/admin/platform-company-members.ts`。

---

## 5. 前端页面

| 路径 | 变更 |
|------|------|
| `/account` | 企业成员显示「企业账户」区块：当前企业、共享额度剩余、我的使用量；owner/admin 显示「管理后台」链接 |
| `/admin` | 企业概览（额度只读）、成员表（增删、升降 admin、**设/清成员额度上限**）；**已去掉池充值入口** |
| `/platform` | 平台超管页 —— 创建企业、企业列表、充值/扣减共享池；展开 **成员管理** 分配 owner/admin/member |
| 门户顶栏 | owner/admin 显示「管理」，superadmin 显示「平台」（`app/(portal)/layout.tsx`） |

---

## 6. 其它工程改动（本地运行相关）

| 文件 | 说明 |
|------|------|
| `.npmrc` | `manage-package-manager-versions=false`，避免 pnpm 卡在下载 9.12.3 |
| `package.json` → `pnpm.onlyBuiltDependencies` | 允许 Prisma / sharp / esbuild 等 postinstall |
| `next.config.ts` | `turbopack.root` 指向项目目录，避免父级 `package-lock.json` 导致根目录错乱 |

---

## 7. 涉及文件清单

```
prisma/schema.prisma
prisma/migrations/20260604000000_company_shared_credits/migration.sql
prisma/migrations/20260604010000_platform_admin_and_member_limits/migration.sql
lib/services/entitlement.ts
lib/services/usage.ts
lib/auth.ts
lib/admin/guard.ts
lib/admin/platform-guard.ts
app/(chat)/api/chat/send/route.ts
app/(chat)/api/chat/reveal-next/route.ts
app/(chat)/api/gw/auth/me/route.ts
app/(chat)/api/gw/account/summary/route.ts
app/(chat)/api/admin/company/route.ts
app/(chat)/api/admin/company/members/route.ts
app/(chat)/api/admin/company/members/limit/route.ts   # 新增：成员额度上限
app/(chat)/api/platform/companies/route.ts            # 平台 企业列表/创建
app/(chat)/api/platform/companies/[id]/balance/route.ts # 平台 企业充值
app/(chat)/api/platform/companies/[id]/members/route.ts # 平台 企业成员管理
lib/admin/platform-company-members.ts                 # 成员绑定/角色/owner 转移
lib/admin/company-member-dto.ts                       # 成员列表 DTO 复用
components/platform/company-members-panel.tsx         # 平台页成员管理 UI
app/(portal)/account/page.tsx
app/(portal)/admin/page.tsx
app/(portal)/platform/page.tsx                        # 新增：平台超管页
app/(portal)/layout.tsx
next.config.ts
package.json
.npmrc
```
（已删除 `app/(chat)/api/admin/company/balance/route.ts`）

---

## 8. 测试前数据准备

### 8.1 推荐：平台超管页面操作（无需 SQL）

1. 将某账号设为平台超管（仅需一次）：
   ```sql
   UPDATE auth_users SET "platformRole" = 'superadmin' WHERE email = 'your@email.com';
   ```
2. 用该账号登录，打开 **`/platform`**：
   - **新建企业**（可填初始额度）
   - 展开目标企业的 **成员管理**
   - 输入已注册用户的邮箱，角色选 **负责人（owner）** → 添加
3. 被指定为 owner 的用户登录 **`/admin`**，即可继续添加 admin/member、设置成员额度上限。

### 8.2 备选：SQL 手工绑定

企业也可由 SQL 创建；成员绑定仍可用 SQL，但新建企业后更推荐走 `/platform` 成员管理。

```sql
-- 1) 创建企业并充值 100 CNY
INSERT INTO companies (id, name, balance, "createdAt", "updatedAt")
VALUES ('cmp_test_001', '测试科技有限公司', 100.0, NOW(), NOW());

-- 2) 将已有用户设为企业 owner（把邮箱改成你的 owner 账号）
UPDATE auth_users
SET "companyId" = 'cmp_test_001', "companyRole" = 'owner'
WHERE email = 'owner@example.com';

-- 3) 将另一用户设为 member（需先注册第二个账号）
UPDATE auth_users
SET "companyId" = 'cmp_test_001', "companyRole" = 'member'
WHERE email = 'member@example.com';
```

也可用 Prisma Studio：`pnpm exec prisma studio`，在 `companies` / `auth_users` 表手工编辑。

**建议准备 3 个账号**：

| 账号 | companyRole | 用途 |
|------|-------------|------|
| A | owner | 管理后台全功能 |
| B | admin | 管理后台（不可改 owner、不可 PATCH 角色） |
| C | member | 用户中心 + 聊天扣共享池 |
| D | 无 companyId | 回归：个人计费不受影响 |

---

## 9. 网页测试用例

**环境**：`pnpm dev` 启动后访问终端提示的地址（常见为 `http://localhost:3000` 或 `http://localhost:3001`）。  
**前置**：完成第 8 节数据准备；`.env` 中 `POSTGRES_URL`、`API_GATEWAY_*` 可用。

### 9.1 用户中心 `/account`

| 编号 | 步骤 | 预期结果 |
|------|------|----------|
| UC-01 | 用 **member** 登录，打开 `/account` | 出现「企业账户」区块：企业名称、角色「成员」、共享额度剩余 ≈ DB 中 `companies.balance` |
| UC-02 | 同一页面查看「我的使用量」 | 显示金额；新用户为 `¥0.00`；发过对话后应增加 |
| UC-03 | member 账号 | **不**显示顶栏「管理」、**不**显示「管理后台」链接 |
| UC-04 | 用 **owner** 登录 `/account` | 有「管理后台」链接；顶栏有「管理」 |
| UC-05 | 用 **无企业** 账号登录 `/account` | **无**「企业账户」区块；其余个人套餐/余额展示正常 |

### 9.2 管理后台 `/admin`

| 编号 | 步骤 | 预期结果 |
|------|------|----------|
| AD-01 | **owner** 打开 `/admin` | 显示企业名、共享额度、成员数、累计消耗、成员表格 |
| AD-02 | owner 打开 `/admin` | 共享额度**只读**（不可在此充值；充值走 `/platform`） |
| AD-03 | ~~调额：充值~~ | （已移除）企业池充值仅平台超管在 `/platform` 操作 |
| AD-04 | 添加成员：输入已注册但未绑定的邮箱，点「添加成员」 | 列表出现该用户，角色 `member` |
| AD-05 | owner 将某 member「设为管理员」 | 该用户 `companyRole` 变为 `admin` |
| AD-06 | owner「移除」某 member | 该用户 `companyId` 清空；对方再登录无企业区块 |
| AD-07 | **admin** 打开 `/admin` | 可看企业信息、加成员、移除 **member**、设成员额度上限 |
| AD-08 | **admin** 尝试移除另一名 **admin** | 应失败（接口 403 或页面提示） |
| AD-09 | **member** 直接访问 `/admin` | 无权限提示（或 403），不可操作 |
| AD-10 | 未登录访问 `/admin` | 401 / 跳转登录 |

### 9.3 共享池扣费（聊天）

| 编号 | 步骤 | 预期结果 |
|------|------|----------|
| BL-01 | **member** 在首页 `/` 发一条对话（需 API 网关可用） | 对话成功；`companies.balance` 减少；`usage_ledger` 有记录且 `companyId` 非空、`cost` > 0 |
| BL-02 | 将企业池余额设为 `0` 后 member 再发对话 | 返回余额不足类错误（402 / 提示联系管理员） |
| BL-03 | member 有个人 `balance` > 0 但企业池为 0 | 仍不能使用个人余额发对话（企业专属池策略） |
| BL-04 | 发对话后 member 刷新 `/account` | 「我的使用量」增加；「共享额度剩余」与 DB 一致 |
| BL-05 | **无企业** 用户发对话（有个人 credit 或套餐） | 行为与改造前一致，**不**写 `usage_ledger.companyId` |

### 9.4 API 快速校验（可选，浏览器 F12 → Network）

| 编号 | 请求 | 预期 |
|------|------|------|
| API-01 | 登录后 `GET /api/gw/auth/me` | `company` 对象与 `companyRole` 正确 |
| API-02 | `GET /api/gw/account/summary` | `company.sharedCredits`、`personalUsage` 与页面一致 |
| API-03 | owner `GET /api/admin/company` | `members` 数组含各成员 `usage` |
| API-04 | member 调用 `GET /api/admin/company` | 403 |

### 9.5 平台管理 `/platform`（需 superadmin）

| 编号 | 步骤 | 预期结果 |
|------|------|----------|
| PL-01 | superadmin 打开 `/platform` | 显示新建企业、企业列表 |
| PL-02 | 创建新企业并充值 | 列表出现新企业，`companies.balance` 正确 |
| PL-03 | 展开新企业 **成员管理**，添加已注册邮箱为 **owner** | 成员列表出现该用户；其登录后 `/admin` 可见该企业 |
| PL-04 | 为同一企业再添加 **member** | 成员数 +1；member 登录 `/account` 可见企业区块 |
| PL-05 | 将某 member PATCH 为 **owner** | 原 owner 降为 admin，新用户为 owner |
| PL-06 | 移除某 member | 其 `companyId` 清空；再登录无企业区块 |
| PL-07 | 添加已在**其他企业**的用户 | 接口 409 `user_in_other_company` |
| PL-08 | 添加未注册邮箱 | 404 `user_not_found` |

### 9.6 回归

| 编号 | 步骤 | 预期 |
|------|------|------|
| RG-01 | 无企业用户登录、浏览 `/`、`/pricing`、`/orders` | 页面正常，无白屏 |
| RG-02 | `isBypassBilling=true` 用户发对话 | 仍 bypass，不扣企业池 |

---

## 10. 验收检查 SQL（可选）

```sql
-- 企业池余额
SELECT id, name, balance FROM companies WHERE id = 'cmp_test_001';

-- 成员绑定
SELECT email, "companyId", "companyRole", balance AS personal_balance
FROM auth_users WHERE "companyId" = 'cmp_test_001';

-- 成员消耗（应有 cost > 0 且 companyId 一致）
SELECT "userId", SUM(cost) AS total_cost, COUNT(*) AS requests
FROM usage_ledger
WHERE "companyId" = 'cmp_test_001' AND status = 'committed'
GROUP BY "userId";

-- 管理员调额审计
SELECT "operationType", metadata, "createdAt"
FROM usage_ledger
WHERE "operationType" = 'admin_adjust' AND "companyId" = 'cmp_test_001'
ORDER BY "createdAt" DESC;
```

---

## 11. 已知限制 / 未包含范围

- 无企业自助注册流程；企业由平台超管在 `/platform` 创建（或 SQL）。
- 平台超管身份需手动在 DB 设置：`UPDATE auth_users SET "platformRole" = 'superadmin' WHERE email = '...';`。
- 平台页**不能创建用户账号**，只能将**已注册用户**绑定到企业（邮箱添加）。
- 用户同一时间只能属于**一个企业**；无「切换当前企业」UI（平台超管通过 `/platform` 管理任意企业，无需切换身份）。
- 企业成员不走个人套餐 quota，即使仍有有效 `user_plans`。
- 充值仅改 `companies.balance`，不走 Stripe 支付流（线下/合同充值）。
- 成员额度上限为**预检软校验**（按已提交 `sum(cost)` 比对），非提交时原子强制；并发临界可能略微超限。
