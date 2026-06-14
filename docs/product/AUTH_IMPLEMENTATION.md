# 最小可用账户系统实现说明

## 修改/新增文件清单

### 新增文件

| 文件 | 作用 |
|------|------|
| `prisma/schema.prisma` | Prisma 数据模型：User、Plan、UserPlan |
| `prisma/seed.ts` | 种子脚本，插入 trial_1d 体验 plan |
| `prisma/migrations/20250320000000_init_auth/migration.sql` | 初始迁移 SQL |
| `lib/db.ts` | Prisma Client 单例 |
| `lib/password.ts` | 密码 hash/verify（bcrypt-ts） |
| `lib/plan.ts` | getActiveUserPlan、getUserAccessState、assignSignupTrial、planCodeToConfigId |
| `app/(auth)/api/register/route.ts` | POST /api/register 注册接口 |

### 修改文件

| 文件 | 修改内容 |
|------|----------|
| `app/(auth)/auth.ts` | 移除 guest provider，Credentials 改用 Prisma 查用户，JWT session |
| `lib/auth.ts` | 使用 getUserAccessState + Prisma，新增 getCurrentUserWithAccess |
| `app/(chat)/api/chat/send/route.ts` | 401 未登录、403 无有效 plan，使用 getCurrentUserWithAccess |
| `app/(chat)/api/gw/auth/me/route.ts` | 使用 getCurrentUserWithAccess，返回 hasActivePlan |
| `app/(auth)/actions.ts` | register 调用 /api/register，密码 min 8 |
| `lib/storage/users.ts` | 新增 ensureStoredUser，修复 verifyPassword 空 hash |
| `lib/utils.ts` | fetchWithErrorHandlers 支持 { error } 及 401/403 |
| `lib/i18n/en.ts` | 新增 errors.loginRequired、errors.planExpired |
| `lib/i18n/zh.ts` | 同上 |
| `components/chat.tsx` | 前端拦截：wrappedSendMessage 检查 session + hasActivePlan |
| `components/app-sidebar.tsx` | 未登录时显示登录入口 |
| `components/sidebar-user-nav.tsx` | 移除 guest 逻辑 |
| `app/(chat)/chat/[id]/page.tsx` | 未登录时重定向到 /login |
| `proxy.ts` | 移除 guest 重定向，未登录可访问页面 |
| `lib/ai/entitlements.ts` | 移除 guest，仅保留 regular |
| `package.json` | 新增 prisma、db:seed、prisma:generate、prisma:migrate，build 加入 prisma |

## 数据库操作

```bash
# 1. 执行 Prisma 迁移（需有效 POSTGRES_URL）
pnpm prisma migrate deploy

# 2. 执行种子（插入 trial_1d plan）
pnpm db:seed
```

## 环境变量

- `POSTGRES_URL`：PostgreSQL 连接串（Prisma 与 Drizzle 共用）
- `AUTH_SECRET` / `NEXTAUTH_SECRET`：JWT 签名密钥
- `NEXTAUTH_URL`：应用 URL（如 http://localhost:3000）

## 本地验证步骤

1. 配置 `.env.local`：`POSTGRES_URL`、`AUTH_SECRET`、`NEXTAUTH_URL`
2. `pnpm prisma migrate deploy`
3. `pnpm db:seed`
4. `pnpm dev`
5. 访问 http://localhost:3000
6. 未登录尝试发送 → 提示「请先登录」
7. 注册新用户 → 自动登录并获 1 天 trial
8. 发送消息 → 正常
9. 登出 → 再发消息被拦截

## 现有代码问题（未改动）

- `lib/db/queries.ts` 的 Drizzle User 与 Prisma auth_users 并存，chat 历史用 file storage，`chat/[id]` 仍用 Drizzle getChatById，可能与 file-storage 的 chat id 不一致
- `lib/storage/users.ts` 中 `verifyPassword` 的 `getUserForAuth` 等仍存在，但 auth 已不再使用
