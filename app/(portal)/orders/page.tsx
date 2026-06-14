"use client";

import Link from "next/link";
import useSWR from "swr";
import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";

const ORDER_STATUS_KEYS: Record<string, TranslationKey> = {
  pending: "orders.status.pending",
  paid: "orders.status.paid",
  failed: "orders.status.failed",
  canceled: "orders.status.canceled",
};

type OrderRow = {
  id: string;
  status: string;
  amountCents: number;
  currency: string;
  planCode: string;
  planName: string;
  createdAt: string;
  paidAt: string | null;
};

type OrdersResponse = { orders: OrderRow[] };

const swrFetcher = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : null));

export default function OrdersPage() {
  const { t, locale } = useTranslation();
  const { data, isLoading } = useSWR<OrdersResponse>(
    "/api/gw/billing/orders",
    swrFetcher,
  );

  if (isLoading) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {t("misc.loading")}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {t("user.loginToAccount")}
      </div>
    );
  }

  const orders = data.orders ?? [];
  const nLocale = locale === "zh" ? "zh-CN" : "en-US";

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("orders.title")}</h1>
      <p className="mt-1 text-muted-foreground">{t("orders.subtitle")}</p>

      {orders.length === 0 ? (
        <p className="mt-8 text-muted-foreground">{t("orders.empty")}</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="pb-2 pr-4 font-medium">{t("orders.colPlan")}</th>
                <th className="pb-2 pr-4 font-medium">{t("orders.colStatus")}</th>
                <th className="pb-2 pr-4 font-medium">{t("orders.colAmount")}</th>
                <th className="pb-2 font-medium">{t("orders.colDate")}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b last:border-0">
                  <td className="py-3 pr-4">{o.planName}</td>
                  <td className="py-3 pr-4">
                    {t(ORDER_STATUS_KEYS[o.status] ?? "orders.status.pending")}
                  </td>
                  <td className="py-3 pr-4 tabular-nums">
                    {o.status === "paid" && o.amountCents > 0
                      ? formatMoney(o.amountCents, o.currency, nLocale)
                      : "—"}
                  </td>
                  <td className="py-3 text-muted-foreground">
                    {formatWhen(o.paidAt ?? o.createdAt, nLocale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Link
        href="/pricing"
        className="mt-8 inline-block text-sm text-blue-600 hover:underline dark:text-blue-400"
      >
        {t("billing.backToPricing")}
      </Link>
    </div>
  );
}

function formatMoney(
  cents: number,
  currency: string,
  locale: string,
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

function formatWhen(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
