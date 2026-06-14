import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import type { Chat } from "@/lib/db/schema";
import type { HomeRecentProjectItem } from "@/lib/home/recent-project-types";

export type HomeAccountSummary = {
  planName: string;
  planId: string;
  status: "active" | "expired" | "none";
  expiresAt: string | null;
  remainingQuota: number | null;
  totalQuota: number | null;
  quotaUnit: "daily" | "monthly";
  upgradeHref: string;
  isBypassBilling?: boolean;
};

export type HomeUsageResponse = {
  requestCountMonth: number;
  requestCountLastMonth: number;
};

export type HomeChatHistory = {
  chats: Chat[];
  hasMore: boolean;
};

export type HomeRecentProjectsResponse = {
  projects: HomeRecentProjectItem[];
};

const PLAN_LABELS: Record<string, string> = {
  free: "体验日卡",
  trial: "体验日卡",
  basic: "基础版",
  pro: "专业版",
  premium: "专业版",
  enterprise: "专业版",
  bypass: "白名单账户",
};

export async function homeJsonFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (response.status === 401) {
    throw new HomeApiError("unauthorized");
  }

  if (!response.ok) {
    throw new HomeApiError("request_failed");
  }

  return response.json() as Promise<T>;
}

export class HomeApiError extends Error {
  readonly code: "unauthorized" | "request_failed";

  constructor(code: "unauthorized" | "request_failed") {
    super(code);
    this.name = "HomeApiError";
    this.code = code;
  }
}

export function isHomeUnauthorized(error: unknown) {
  return error instanceof HomeApiError && error.code === "unauthorized";
}

export function formatPlanLabel(summary: HomeAccountSummary | undefined) {
  if (!summary) {
    return "—";
  }

  if (summary.isBypassBilling) {
    return PLAN_LABELS.bypass;
  }

  return PLAN_LABELS[summary.planId] ?? summary.planName ?? summary.planId;
}

export function formatMonthComparison(
  current: number,
  previous: number
): { text: string; tone: "up" | "down" | "flat" } | null {
  if (previous === 0 && current === 0) {
    return null;
  }

  if (previous === 0) {
    return { text: "较上月有新增", tone: "up" };
  }

  const change = Math.round(((current - previous) / previous) * 100);

  if (change === 0) {
    return { text: "与上月持平", tone: "flat" };
  }

  if (change > 0) {
    return { text: `较上月 ↑ ${change}%`, tone: "up" };
  }

  return { text: `较上月 ↓ ${Math.abs(change)}%`, tone: "down" };
}

export function formatChatRelativeTime(value: string | Date) {
  try {
    return formatDistanceToNow(new Date(value), {
      addSuffix: true,
      locale: zhCN,
    });
  } catch {
    return "—";
  }
}

export function getQuotaProgress(
  remaining: number | null | undefined,
  total: number | null | undefined
) {
  if (remaining == null || total == null || total <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, (remaining / total) * 100));
}
