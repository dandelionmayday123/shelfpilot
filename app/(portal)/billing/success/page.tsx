"use client";

import Link from "next/link";
import { Suspense, useMemo } from "react";
import useSWR from "swr";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/lib/i18n/provider";

type OrderStatusResponse = {
  id: string;
  status: string;
  provider: string;
  planCode: string;
  planName: string;
  amountCents: number;
  currency: string;
  paidAt: string | null;
  createdAt: string;
};

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<OrderStatusResponse>;
  });

function SuccessContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();

  // Stripe passes ?session_id=cs_xxx; Alipay return_url passes ?order_id=xxx
  const sessionId = searchParams.get("session_id");
  const orderId = searchParams.get("order_id");

  const url = useMemo(() => {
    if (sessionId) {
      return `/api/gw/billing/order-status?session_id=${encodeURIComponent(sessionId)}`;
    }
    if (orderId) {
      return `/api/gw/billing/order-status?order_id=${encodeURIComponent(orderId)}`;
    }
    return null;
  }, [sessionId, orderId]);

  const { data, error, isLoading } = useSWR<OrderStatusResponse>(
    url,
    fetcher,
    // Poll for up to 30 s while pending (Alipay notify may lag behind return_url)
    { refreshInterval: (d) => (!d || d.status === "pending" ? 3000 : 0) },
  );

  if (!url) {
    return (
      <p className="text-muted-foreground">{t("billing.successNoSession")}</p>
    );
  }

  if (isLoading) {
    return <p className="text-muted-foreground">{t("misc.loading")}</p>;
  }

  if (error || !data) {
    return (
      <p className="text-muted-foreground">{t("billing.successLoadFailed")}</p>
    );
  }

  if (data.status === "paid") {
    return (
      <div className="space-y-3">
        <p>{t("billing.successPaid")}</p>
        <p className="text-sm text-muted-foreground">
          {data.planName} · {data.planCode}
        </p>
        <Link
          href="/account"
          className="inline-block text-sm text-blue-600 hover:underline dark:text-blue-400"
        >
          {t("billing.backToAccount")}
        </Link>
      </div>
    );
  }

  if (data.status === "pending") {
    return (
      <div className="space-y-3">
        <p>{t("billing.successPending")}</p>
        <p className="text-sm text-muted-foreground">
          {t("billing.successRefresh")}
        </p>
      </div>
    );
  }

  return (
    <p className="text-muted-foreground">
      {t("billing.successState")}: {data.status}
    </p>
  );
}

export default function BillingSuccessPage() {
  const { t } = useTranslation();

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("billing.successTitle")}</h1>
      <div className="mt-6">
        <Suspense
          fallback={
            <p className="text-muted-foreground">{t("misc.loading")}</p>
          }
        >
          <SuccessContent />
        </Suspense>
      </div>
    </div>
  );
}
