"use client";

import { useTranslation } from "@/lib/i18n/provider";
import { Button } from "./ui/button";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation();

  return (
    <Button
      className="h-8 px-2 text-xs md:h-fit md:px-2"
      onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
      variant="outline"
    >
      {t("lang.switch")}
    </Button>
  );
}
