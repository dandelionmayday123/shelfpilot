"use client";

import { ChevronUp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { User } from "next-auth";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import useSWR from "swr";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useTranslation } from "@/lib/i18n/provider";
import { LoaderIcon } from "./icons";
import { toast } from "./toast";

type MeResponse = { planId: string; isBypassBilling?: boolean };

const PLAN_LABELS: Record<string, { zh: string; en: string }> = {
  free: { zh: "体验日卡", en: "Trial" },
  trial: { zh: "体验日卡", en: "Trial" },
  basic: { zh: "基础版", en: "Basic" },
  pro: { zh: "专业版", en: "Pro" },
  premium: { zh: "专业版", en: "Pro" },
  enterprise: { zh: "专业版", en: "Pro" },
  bypass: { zh: "白名单账户", en: "Bypass Account" },
};

export function SidebarUserNav({ user }: { user: User }) {
  const { status } = useSession();
  const { setTheme, resolvedTheme } = useTheme();
  const { locale, t } = useTranslation();

  const { data: me } = useSWR<MeResponse>("/api/gw/auth/me", (url: string) =>
    fetch(url).then((r) => (r.ok ? r.json() : null)),
  );


  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {status === "loading" ? (
              <SidebarMenuButton className="h-10 justify-between bg-background data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
                <div className="flex flex-row gap-2">
                  <div className="size-6 animate-pulse rounded-full bg-zinc-500/30" />
                  <span className="animate-pulse rounded-md bg-zinc-500/30 text-transparent">
                    Loading auth status
                  </span>
                </div>
                <div className="animate-spin text-zinc-500">
                  <LoaderIcon />
                </div>
              </SidebarMenuButton>
            ) : (
              <SidebarMenuButton
                className="h-12 rounded-lg bg-sidebar-accent/10 px-2.5 data-[state=open]:bg-sidebar-accent data-[state=open]:text-white"
                data-testid="user-nav-button"
              >
                <Image
                  alt={user.email ?? "User Avatar"}
                  className="rounded-full ring-2 ring-emerald-500/40"
                  height={28}
                  src={`https://avatar.vercel.sh/${user.email}`}
                  width={28}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span
                    className="truncate text-sm text-sidebar-foreground"
                    data-testid="user-email"
                  >
                    {user?.email}
                  </span>
                  {me && (
                    <span className="truncate text-xs text-sidebar-foreground/45">
                      {me.isBypassBilling
                        ? PLAN_LABELS["bypass"][locale]
                        : PLAN_LABELS[me.planId]?.[locale] ?? me.planId}
                    </span>
                  )}
                </div>
                <ChevronUp className="ml-auto size-4 text-sidebar-foreground/45" />
              </SidebarMenuButton>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-popper-anchor-width)"
            data-testid="user-nav-menu"
            side="top"
          >

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href="/account">{t("nav.account")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href="/pricing">{t("nav.pricing")}</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer"
              data-testid="user-nav-item-theme"
              onSelect={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              {resolvedTheme === "light" ? t("user.toggleDark") : t("user.toggleLight")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild data-testid="user-nav-item-auth">
              <button
                className="w-full cursor-pointer"
                onClick={async () => {
                  if (status === "loading") {
                    toast({
                      type: "error",
                      description: t("user.loadingAuth"),
                    });
                    return;
                  }
                  await signOut({ redirect: false });
                  window.location.href = "/";
                }}
                type="button"
              >
                {t("user.signOut")}
              </button>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
