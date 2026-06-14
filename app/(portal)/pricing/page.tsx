"use client";

import useSWR from "swr";
import { chatModels } from "@/lib/ai/models";
import { PurchasePlanButton } from "@/components/purchase-plan-button";
import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import {
  plansConfig,
  type PlanId,
  PLAN_ORDER,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

type MeResponse = { planId: string };

function normalizePlanId(planId: string | undefined): PlanId {
  if (planId === "free") return "trial";
  if (planId === "premium" || planId === "enterprise") return "pro";
  if (planId && PLAN_ORDER.includes(planId as PlanId)) return planId as PlanId;
  return "trial";
}

function formatCount(n: number, locale: string): string {
  return n.toLocaleString(locale === "zh" ? "zh-CN" : "en-US");
}

function CreditCard({
  t,
  isZh,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  isZh: boolean;
}) {
  return (
    <div className="relative flex min-h-[320px] flex-col rounded-xl border border-border p-5">
      <h2 className="pr-16 text-lg font-semibold leading-tight">
        {t("pricing.credit.title")}
      </h2>
      <p className="mt-2 text-sm leading-snug text-muted-foreground">
        {t("pricing.credit.description")}
      </p>

      <p className="mt-4 text-2xl font-bold tabular-nums">
        {t("pricing.credit.price")}
        <span className="text-base font-normal text-muted-foreground">
          {" "}
          {t("pricing.credit.priceSuffix")}
        </span>
      </p>

      <ul className="mt-5 space-y-1.5 text-sm">
        <li className="text-muted-foreground">
          {isZh ? "全部可用模型" : "All available models"}
        </li>
        <li className="text-muted-foreground">
          {isZh ? "按实际 token 用量计费" : "Billed by actual token usage"}
        </li>
        <li className="text-muted-foreground">
          {isZh ? "余额长期有效" : "Balance never expires"}
        </li>
      </ul>

      <div className="mt-auto pt-6">
        <PurchasePlanButton
          planCode="credit_500"
          label={t("billing.purchase")}
          loadingLabel={t("billing.purchasing")}
        />
      </div>
    </div>
  );
}

export default function PricingPage() {
  const { locale, t } = useTranslation();
  const { data: me } = useSWR<MeResponse>("/api/gw/auth/me", (url: string) =>
    fetch(url).then((r) => (r.ok ? r.json() : null)),
  );

  const currentPlan = normalizePlanId(me?.planId);
  const isZh = locale === "zh";

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("pricing.title")}</h1>
      <p className="mt-1 text-muted-foreground">{t("pricing.subtitle")}</p>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Credit top-up card — separate from subscription plans */}
        <CreditCard t={t} isZh={isZh} />

        {PLAN_ORDER.map((planId) => {
          const config = plansConfig[planId];
          const isCurrent = planId === currentPlan;
          const planKey = `plan.${planId}`;
          const planName = t(planKey as TranslationKey);

          const isSecondary = config.status === "coming_soon";
          const showPriceBlock =
            typeof config.price === "number" && config.currencySymbol;

          const messageLimitText =
            config.messageLimitPeriod === "daily"
              ? t("plan.messageLimitDaily").replace(
                  "{count}",
                  String(config.messageLimit),
                )
              : t("plan.messageLimitMonthly").replace(
                  "{count}",
                  String(config.messageLimit),
                );

          const modelsForPlan = chatModels.filter((m) =>
            config.allowedModels.includes(m.id),
          );
          const showModelsSection = config.allowedModels.length > 0;

          const priceMain = (() => {
            const p = config.price;
            const sym = config.currencySymbol;
            if (typeof p !== "number" || !sym) return "";
            return `${sym}${formatCount(p, locale)}`;
          })();

          const showSuffix = Boolean(
            config.priceSuffix &&
              (config.priceSuffix.zh || config.priceSuffix.en),
          );

          return (
            <div
              key={planId}
              className={cn(
                "relative flex min-h-[320px] flex-col rounded-xl border p-5",
                isSecondary &&
                  "border-dashed border-muted-foreground/25 bg-muted/5 opacity-80",
                isCurrent && "border-muted-foreground/50",
                !isSecondary && !isCurrent && "border-border",
              )}
            >
              {isCurrent && (
                <span className="absolute right-3 top-3 text-xs text-muted-foreground">
                  {t("plan.current")}
                </span>
              )}

              <h2 className="pr-16 text-lg font-semibold leading-tight">
                {planName}
              </h2>
              <p className="mt-2 text-sm leading-snug text-muted-foreground">
                {config.description[isZh ? "zh" : "en"]}
              </p>

              {showPriceBlock ? (
                <p className="mt-4 text-2xl font-bold tabular-nums">
                  {priceMain}
                  {showSuffix && config.priceSuffix ? (
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      {config.priceSuffix[isZh ? "zh" : "en"]}
                    </span>
                  ) : null}
                </p>
              ) : null}

              <ul className="mt-5 space-y-1.5 text-sm">
                <li className="text-muted-foreground">
                  {t("plan.maxInputChars").replace(
                    "{count}",
                    formatCount(config.maxInputCharsPerRequest, locale),
                  )}
                </li>
                <li className="text-muted-foreground">
                  {t("plan.maxOutputChars").replace(
                    "{count}",
                    formatCount(config.maxOutputCharsPerChunk, locale),
                  )}
                </li>
                <li className="text-muted-foreground">{messageLimitText}</li>
                <li className="text-muted-foreground">
                  {t("plan.requestsPerHour").replace(
                    "{count}",
                    String(config.hourlyRequestLimit),
                  )}
                </li>
              </ul>

              {showModelsSection ? (
                <div className="mt-5 flex-1 border-t border-border pt-4">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("plan.models")}
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm leading-snug">
                    {modelsForPlan.map((model) => (
                      <li key={model.id}>{model.name}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="mt-6">
                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-lg border border-border bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground"
                  >
                    {t("pricing.currentBtn")}
                  </button>
                ) : planId === "trial" ? (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-lg border border-border bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground"
                  >
                    {t("pricing.trialIncluded")}
                  </button>
                ) : !isSecondary &&
                  (planId === "basic" || planId === "pro") ? (
                  <PurchasePlanButton
                    planCode={planId}
                    label={t("billing.purchase")}
                    loadingLabel={t("billing.purchasing")}
                  />
                ) : isSecondary ? (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-lg border border-dashed border-muted-foreground/40 bg-muted/20 px-4 py-2 text-sm font-medium text-muted-foreground"
                  >
                    {t("pricing.comingSoon")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-lg bg-foreground/10 px-4 py-2 text-sm font-medium text-muted-foreground"
                  >
                    {t("pricing.comingSoon")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
