"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n/provider";

export default function BillingCancelPage() {
  const { t } = useTranslation();

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("billing.cancelTitle")}</h1>
      <p className="mt-4 text-muted-foreground">{t("billing.cancelDesc")}</p>
      <Link
        href="/pricing"
        className="mt-6 inline-block text-blue-600 hover:underline dark:text-blue-400"
      >
        {t("billing.backToPricing")}
      </Link>
    </div>
  );
}
