"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useTranslation } from "@/lib/i18n/provider";

const NAV_ITEMS = [
  { href: "/", labelKey: "nav.chat" as const },
  { href: "/pricing", labelKey: "nav.pricing" as const },
  { href: "/account", labelKey: "nav.account" as const },
  { href: "/orders", labelKey: "nav.orders" as const },
];

const PLAN_LABELS: Record<string, { zh: string; en: string }> = {
  free: { zh: "体验日卡", en: "Trial" },
  trial: { zh: "体验日卡", en: "Trial" },
  basic: { zh: "基础版", en: "Basic" },
  pro: { zh: "专业版", en: "Pro" },
  premium: { zh: "专业版", en: "Pro" },
  enterprise: { zh: "专业版", en: "Pro" },
};

type MeResponse = {
  planId: string;
  companyRole?: "owner" | "admin" | "member";
  company?: { id: string; name: string } | null;
  platformRole?: "none" | "superadmin";
};

const swrFetcher = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : null));

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { locale, t } = useTranslation();

  const { data: me } = useSWR<MeResponse>("/api/gw/auth/me", swrFetcher);

  const isManager =
    !!me?.company &&
    (me.companyRole === "owner" || me.companyRole === "admin");
  const isPlatformAdmin = me?.platformRole === "superadmin";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  }`}
                >
                  {t(item.labelKey)}
                </Link>
              );
            })}
            {isManager && (
              <Link
                href="/admin"
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname === "/admin"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                }`}
              >
                {locale === "zh" ? "管理" : "Admin"}
              </Link>
            )}
            {isPlatformAdmin && (
              <Link
                href="/platform"
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname === "/platform"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                }`}
              >
                {locale === "zh" ? "平台" : "Platform"}
              </Link>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {me && (
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                {PLAN_LABELS[me.planId]?.[locale] ?? me.planId}
              </span>
            )}
            <LanguageSwitcher />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}
