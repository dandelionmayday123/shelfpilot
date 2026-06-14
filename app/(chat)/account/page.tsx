"use client";

import Link from "next/link";
import useSWR from "swr";
import { chatModels } from "@/lib/ai/models";
import { useTranslation } from "@/lib/i18n/provider";
import {
  plans,
  plansConfig,
  type PlanId,
  DEFAULT_PLAN,
} from "@/lib/plans";

type MeResponse = {
  email: string;
  balance: number;
  planId: string;
  isBypassBilling?: boolean;
};
type UsageEntry = {
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  ts: string;
};
type UsageResponse = {
  entries: UsageEntry[];
  spendToday: number;
  spendMonth: number;
  totalSpend: number;
  requestCount: number;
};
type AccountSummary = {
  planName: string;
  planId: string;
  status: "active" | "expired" | "none";
  expiresAt: string | null;
  remainingQuota: number | null;
  totalQuota: number | null;
  quotaUnit: "daily" | "monthly";
  upgradeHref: string;
  isBypassBilling?: boolean;
  company: {
    id: string;
    name: string;
    role: "owner" | "admin" | "member";
    sharedCredits: number;
  } | null;
  personalUsage: number | null;
};

const ROLE_LABELS: Record<string, { zh: string; en: string }> = {
  owner: { zh: "企业管理员", en: "Owner" },
  admin: { zh: "管理员", en: "Admin" },
  member: { zh: "成员", en: "Member" },
};

const PLAN_LABELS: Record<string, { zh: string; en: string }> = {
  free: { zh: "体验日卡", en: "Trial" },
  trial: { zh: "体验日卡", en: "Trial Day Pass" },
  basic: { zh: "基础版", en: "Basic" },
  pro: { zh: "专业版", en: "Pro" },
  premium: { zh: "专业版", en: "Pro" },
  enterprise: { zh: "专业版", en: "Pro" },
  bypass: { zh: "白名单账户", en: "Bypass Account" },
};

const MODEL_NAME_MAP = Object.fromEntries(
  chatModels.map((m) => [m.id, m.name]),
);

const swrFetcher = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : null));


export default function AccountPage() {
  const { locale, t } = useTranslation();

  const { data: me, isLoading } = useSWR<MeResponse>(
    "/api/gw/auth/me",
    swrFetcher,
  );
  const { data: usageData } = useSWR<UsageResponse>(
    "/api/gw/usage/recent",
    swrFetcher,
  );
  const { data: summary } = useSWR<AccountSummary>(
    "/api/gw/account/summary",
    swrFetcher,
  );

  if (isLoading) {
    return (
      <div className="flex h-dvh min-h-0 flex-col items-center justify-center text-muted-foreground">
        {t("misc.loading")}
      </div>
    );
  }

  if (!me) {
    return (
      <div className="flex h-dvh min-h-0 flex-col items-center justify-center text-muted-foreground">
        {t("user.loginToAccount")}
      </div>
    );
  }

  const rawPlanId = me.planId ?? DEFAULT_PLAN;
  // Bypass users get pro-level config for display purposes (full model access, no quota)
  const resolvedRawPlanId = me.isBypassBilling ? "pro" : rawPlanId;
  const planId = (
    resolvedRawPlanId === "free"
      ? "trial"
      : resolvedRawPlanId === "premium" || resolvedRawPlanId === "enterprise"
        ? "pro"
        : resolvedRawPlanId
  ) as PlanId;
  const plan = plans[planId] ?? plans[DEFAULT_PLAN];
  const config = plansConfig[planId] ?? plansConfig[DEFAULT_PLAN];
  const planLabel = me.isBypassBilling
    ? PLAN_LABELS["bypass"]?.[locale] ?? "Bypass Account"
    : PLAN_LABELS[planId]?.[locale] ??
      PLAN_LABELS[rawPlanId]?.[locale] ??
      planId;
  const usageEntries = usageData?.entries ?? [];
  const isZh = locale === "zh";
  const nLocale = locale === "zh" ? "zh-CN" : "en-US";

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
        <div className="space-y-10">
      {/* Enterprise shared-credits block (only for company members) */}
      {summary?.company && (
        <CompanyCards
          company={summary.company}
          personalUsage={summary.personalUsage}
          locale={locale}
        />
      )}

      {/* Phase 4: Plan / Expiry / Quota / Billing cards */}
      <SummaryCards summary={summary} locale={locale} t={t} />

      <div>
        <h1 className="text-2xl font-bold">{t("account.title")}</h1>
        <div className="mt-6 space-y-5">
          <Row
            label={t("account.email")}
            value={me.email}
            action={
              me.isBypassBilling ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
                  {t("account.bypassBadge")}
                </span>
              ) : undefined
            }
          />
          {me.balance > 0 && !me.isBypassBilling && (
            <Row
              label={t("account.creditBalance")}
              value={t("account.balanceUnit").replace(
                "{amount}",
                me.balance.toFixed(2),
              )}
            />
          )}
          <Row
            label={t("account.currentPlan")}
            value={planLabel}
            action={
              !me.isBypassBilling && planId === "trial" ? (
                <Link
                  href="/pricing"
                  className="rounded-md bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700"
                >
                  {t("account.upgrade")}
                </Link>
              ) : me.isBypassBilling ? undefined : (
                <span className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/pricing"
                    className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {t("account.viewPricing")}
                  </Link>
                  <Link
                    href="/orders"
                    className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {t("nav.orders")}
                  </Link>
                </span>
              )
            }
          />
        </div>
      </div>

      {/* Usage Limits */}
      <Section title={t("account.limits")}>
        {me.isBypassBilling ? (
          <p className="text-sm text-muted-foreground">
            {isZh ? "无限制（白名单账户）" : "Unlimited (bypass account)"}
          </p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            <li>
              {t("plan.maxInputChars").replace(
                "{count}",
                config.maxInputCharsPerRequest.toLocaleString(nLocale),
              )}
            </li>
            <li>
              {t("plan.maxOutputChars").replace(
                "{count}",
                config.maxOutputCharsPerChunk.toLocaleString(nLocale),
              )}
            </li>
            <li>
              {config.messageLimitPeriod === "daily"
                ? t("plan.messageLimitDaily").replace(
                    "{count}",
                    String(config.messageLimit),
                  )
                : t("plan.messageLimitMonthly").replace(
                    "{count}",
                    String(config.messageLimit),
                  )}
            </li>
            <li>
              {t("plan.requestsPerHour").replace(
                "{count}",
                String(plan.requestsPerHour),
              )}
            </li>
          </ul>
        )}
      </Section>

      {/* Allowed Models */}
      <Section title={t("account.allowedModels")}>
        <ul className="space-y-1.5 text-sm">
          {chatModels.map((model) => {
            const allowed = me.isBypassBilling || plan.models.includes(model.id);
            if (allowed) {
              return (
                <li key={model.id}>
                  <span>{model.name}</span>
                </li>
              );
            }
            return (
              <li key={model.id}>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1.5 text-muted-foreground/60 transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                >
                  <span className="line-through">{model.name}</span>
                  <span className="text-xs no-underline">({t("plan.locked")})</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>

      {/* Recent Usage */}
      <Section title={t("account.recentUsage")}>
        {usageEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("account.noUsage")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">
                    {locale === "zh" ? "模型" : "Model"}
                  </th>
                  <th className="pb-2 pr-4 font-medium">Tokens</th>
                  <th className="pb-2 font-medium">
                    {locale === "zh" ? "时间" : "Time"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {usageEntries.map((entry, i) => (
                  <tr key={`${entry.ts}-${i}`} className="border-b last:border-0">
                    <td className="py-2 pr-4">
                      {MODEL_NAME_MAP[entry.modelId] ?? entry.modelId}
                    </td>
                    <td className="py-2 pr-4 tabular-nums">
                      {entry.promptTokens + entry.completionTokens}
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {formatTime(entry.ts, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
        </div>
      </div>
    </div>
  );
}

function CompanyCards({
  company,
  personalUsage,
  locale,
}: {
  company: NonNullable<AccountSummary["company"]>;
  personalUsage: number | null;
  locale: string;
}) {
  const isZh = locale === "zh";
  const nLocale = isZh ? "zh-CN" : "en-US";
  const roleLabel = ROLE_LABELS[company.role]?.[isZh ? "zh" : "en"] ?? company.role;
  const isManager = company.role === "owner" || company.role === "admin";

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {isZh ? "企业账户" : "Enterprise Account"}
        </h2>
        {isManager && (
          <Link
            href="/admin"
            className="text-sm text-blue-600 hover:underline dark:text-blue-400"
          >
            {isZh ? "管理后台" : "Admin"}
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <InfoCard
          label={isZh ? "当前企业" : "Company"}
          value={company.name}
          sub={roleLabel}
        />
        <InfoCard
          label={isZh ? "共享额度剩余" : "Shared Credits"}
          value={`¥${company.sharedCredits.toLocaleString(nLocale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
        />
        <InfoCard
          label={isZh ? "我的使用量" : "My Usage"}
          value={`¥${(personalUsage ?? 0).toLocaleString(nLocale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
        />
      </div>
    </div>
  );
}

function SummaryCards({
  summary,
  locale,
  t,
}: {
  summary: AccountSummary | undefined;
  locale: string;
  t: (key: Parameters<ReturnType<typeof useTranslation>["t"]>[0]) => string;
}) {
  const nLocale = locale === "zh" ? "zh-CN" : "en-US";

  const isBypass = summary?.isBypassBilling === true;

  const planLabel = summary
    ? PLAN_LABELS[summary.planId]?.[locale as "zh" | "en"] ?? summary.planName
    : "—";

  const statusLabel = !summary
    ? "—"
    : summary.status === "active"
      ? t("account.statusActive")
      : t("account.statusExpired");

  const expiryLabel = isBypass
    ? (locale === "zh" ? "永久有效" : "No expiry")
    : summary?.expiresAt
      ? new Date(summary.expiresAt).toLocaleDateString(nLocale, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : t("account.notAvailable");

  const quotaLabel = isBypass
    ? (locale === "zh" ? "无限制" : "Unlimited")
    : summary?.remainingQuota != null && summary.totalQuota != null
      ? `${summary.remainingQuota.toLocaleString(nLocale)} / ${summary.totalQuota.toLocaleString(nLocale)}${locale === "zh" ? (summary.quotaUnit === "daily" ? " 条/天" : " 条/月") : summary.quotaUnit === "daily" ? " msgs/day" : " msgs/mo"}`
      : t("account.notAvailable");

  const ctaHref = summary?.upgradeHref ?? "/pricing";
  const ctaLabel =
    summary?.status === "active" && summary.planId !== "trial"
      ? t("account.viewPricing")
      : summary?.status === "active"
        ? t("account.upgrade")
        : t("account.renew");

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <InfoCard
        label={locale === "zh" ? "当前套餐" : "Plan"}
        value={planLabel}
        sub={statusLabel}
        statusDot={summary?.status}
      />
      <InfoCard
        label={locale === "zh" ? "到期时间" : "Expiry"}
        value={expiryLabel}
      />
      <InfoCard
        label={locale === "zh" ? "剩余额度" : "Remaining"}
        value={quotaLabel}
      />
      <InfoCard
        label={locale === "zh" ? "账单" : "Billing"}
        value=""
        action={
          isBypass ? (
            <span className="mt-1 inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
              {locale === "zh" ? "白名单" : "Bypass"}
            </span>
          ) : (
            <Link
              href={ctaHref}
              className="mt-1 inline-block rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              {ctaLabel}
            </Link>
          )
        }
      />
    </div>
  );
}

function InfoCard({
  label,
  value,
  sub,
  statusDot,
  action,
}: {
  label: string;
  value: string;
  sub?: string;
  statusDot?: "active" | "expired" | "none";
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 text-card-foreground">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {value && (
        <p className="mt-1 truncate text-sm font-semibold">{value}</p>
      )}
      {sub && (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          {statusDot && (
            <span
              className={`inline-block size-1.5 rounded-full ${
                statusDot === "active" ? "bg-green-500" : "bg-red-400"
              }`}
            />
          )}
          {sub}
        </p>
      )}
      {action}
    </div>
  );
}

function Row({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b pb-4">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-0.5 font-medium">{value}</p>
      </div>
      {action}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </div>
  );
}

function formatTime(iso: string, locale: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
