"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n/provider";

export function AuthNavLinks({
  variant,
}: {
  variant: "login" | "register";
}) {
  const { t } = useTranslation();

  return (
    <nav
      aria-label="Auth navigation"
      className="fixed bottom-6 left-6 flex flex-col gap-2 text-sm"
    >
      <Link
        className="text-muted-foreground hover:text-foreground transition-colors"
        href="/"
      >
        {t("auth.backToHome")}
      </Link>
      {variant === "login" ? (
        <Link
          className="text-muted-foreground hover:text-foreground transition-colors"
          href="/register"
        >
          {t("auth.goToRegister")}
        </Link>
      ) : (
        <Link
          className="text-muted-foreground hover:text-foreground transition-colors"
          href="/login"
        >
          {t("auth.goToLogin")}
        </Link>
      )}
    </nav>
  );
}
