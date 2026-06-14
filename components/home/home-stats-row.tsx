"use client";

import type { ReactNode } from "react";
import useSWR from "swr";
import { BarChart3, ChevronRight, Clock, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatMonthComparison,
  formatPlanLabel,
  getQuotaProgress,
  homeJsonFetcher,
  type HomeAccountSummary,
  type HomeUsageResponse,
  isHomeUnauthorized,
} from "./home-api";
import { bgBrandClass } from "@/lib/design/class-bundles";
import { homeStatCardClass, homeStatLabelClass } from "./home-styles";

function StatCard({
  icon,
  iconClassName,
  label,
  children,
  action,
}: {
  icon: ReactNode;
  iconClassName: string;
  label: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={homeStatCardClass}>
      <div
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-[12px]",
          iconClassName
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className={homeStatLabelClass}>{label}</p>
        <div className="mt-2">{children}</div>
      </div>
      {action}
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid gap-5 lg:gap-6 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div className={homeStatCardClass} key={index}>
          <Skeleton className="size-12 shrink-0 rounded-[12px] bg-zinc-800" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-4 w-24 bg-zinc-800" />
            <Skeleton className="h-7 w-40 bg-zinc-800" />
            <Skeleton className="h-4 w-28 bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function comparisonToneClass(tone: "up" | "down" | "flat") {
  if (tone === "down") {
    return "text-rose-400";
  }

  if (tone === "flat") {
    return "text-zinc-500";
  }

  return "text-emerald-400";
}

export function HomeStatsRow() {
  const {
    data: summary,
    error: summaryError,
    isLoading: summaryLoading,
  } = useSWR<HomeAccountSummary>(
    "/api/gw/account/summary",
    homeJsonFetcher
  );
  const {
    data: usage,
    error: usageError,
    isLoading: usageLoading,
  } = useSWR<HomeUsageResponse>(
    "/api/gw/usage/recent",
    homeJsonFetcher
  );

  const isLoading = summaryLoading || usageLoading;
  const unauthorized =
    isHomeUnauthorized(summaryError) || isHomeUnauthorized(usageError);
  const hasError =
    !unauthorized &&
    Boolean(summaryError || usageError || !summary || !usage);

  if (isLoading) {
    return <StatsSkeleton />;
  }

  const monthCount = usage?.requestCountMonth ?? 0;
  const comparison = usage
    ? formatMonthComparison(
        usage.requestCountMonth,
        usage.requestCountLastMonth
      )
    : null;
  const planLabel = formatPlanLabel(summary);
  const isBypass = summary?.isBypassBilling === true;
  const remaining = summary?.remainingQuota;
  const total = summary?.totalQuota;
  const progress = getQuotaProgress(remaining, total);

  return (
    <div className="grid gap-5 lg:gap-6 md:grid-cols-3">
      <StatCard
        icon={<BarChart3 className="size-6" strokeWidth={1.75} />}
        iconClassName="bg-violet-500/15 text-violet-400"
        label="本月使用统计"
      >
        {unauthorized || hasError ? (
          <>
            <p className="font-semibold text-[15px] text-zinc-500">
              {unauthorized ? "登录后查看" : "数据加载失败"}
            </p>
            <p className="mt-1 font-medium text-[13px] text-zinc-600">—</p>
          </>
        ) : (
          <>
            <p className="font-semibold text-[15px] text-white">
              生成任务 <span className="text-[22px]">{monthCount}</span> 个
            </p>
            <p
              className={cn(
                "mt-1 font-medium text-[13px]",
                comparison
                  ? comparisonToneClass(comparison.tone)
                  : "text-zinc-500"
              )}
            >
              {comparison?.text ?? "暂无历史对比"}
            </p>
          </>
        )}
      </StatCard>

      <StatCard
        icon={<Clock className="size-6" strokeWidth={1.75} />}
        iconClassName="bg-sky-500/15 text-sky-400"
        label="剩余生成次数"
      >
        {unauthorized || hasError ? (
          <>
            <p className="font-semibold text-[15px] text-zinc-500">
              {unauthorized ? "登录后查看" : "数据加载失败"}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800" />
          </>
        ) : isBypass ? (
          <>
            <p className="font-semibold text-white">
              <span className="text-[22px]">无限制</span>
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800">
              <div className={cn("h-full w-full rounded-full", bgBrandClass)} />
            </div>
          </>
        ) : remaining != null && total != null ? (
          <>
            <p className="font-semibold text-white">
              <span className="text-[22px]">
                {remaining.toLocaleString("zh-CN")}
              </span>
              <span className="text-[15px] text-zinc-500">
                {" "}
                / {total.toLocaleString("zh-CN")}
              </span>
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className={cn("h-full rounded-full", bgBrandClass)}
                style={{ width: `${progress}%` }}
              />
            </div>
          </>
        ) : (
          <>
            <p className="font-semibold text-[15px] text-zinc-500">暂无额度数据</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800" />
          </>
        )}
      </StatCard>

      <StatCard
        action={
          <ChevronRight className="size-6 shrink-0 text-zinc-600" strokeWidth={1.75} />
        }
        icon={<Crown className="size-6" strokeWidth={1.75} />}
        iconClassName="bg-amber-500/15 text-amber-400"
        label="当前套餐"
      >
        <p
          className={cn(
            "font-semibold text-[22px]",
            unauthorized || hasError ? "text-zinc-500" : "text-white"
          )}
        >
          {unauthorized
            ? "登录后查看"
            : hasError
              ? "数据加载失败"
              : planLabel}
        </p>
      </StatCard>
    </div>
  );
}
