"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n/provider";

export function CatalogNewHeader() {
  const { t } = useTranslation();
  return (
    <header className="shrink-0 border-b px-6 py-4">
      <Link
        className="text-muted-foreground text-xs hover:underline"
        href="/catalog"
      >
        ← {t("catalog.backToList")}
      </Link>
      <h1 className="mt-1 font-semibold text-lg tracking-tight">
        {t("catalog.ingestion.title")}
      </h1>
      <p className="text-muted-foreground text-xs">
        {t("catalog.ingestion.subtitle")}
      </p>
    </header>
  );
}
