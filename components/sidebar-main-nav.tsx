"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "next-auth";
import { useMemo } from "react";
import useSWR from "swr";
import {
  Boxes,
  FileText,
  History,
  Home,
  ImageIcon,
  LayoutTemplate,
  MessageSquarePlus,
  Package,
  Settings,
  Users,
} from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  sidebarGroupClass,
  sidebarGroupLabelClass,
  sidebarMenuClass,
  sidebarNavBadgeActiveClass,
  sidebarNavBadgeClass,
  sidebarNavButtonClass,
} from "@/lib/sidebar/nav-styles";
import { useTranslation } from "@/lib/i18n/provider";
import type { JobListItemDTO } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";

type MeResponse = {
  companyRole?: "owner" | "admin" | "member";
  company?: { id: string; name: string } | null;
};

type QueueJobsResponse = { jobs: JobListItemDTO[] };

const QUEUE_JOBS_KEY = "/api/queue/jobs";

const swrFetcher = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : null));

export function SidebarMainNav({ user }: { user: User | undefined }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { data: me } = useSWR<MeResponse>(
    user ? "/api/gw/auth/me" : null,
    swrFetcher,
  );
  const { data: queueData } = useSWR<QueueJobsResponse>(
    user ? QUEUE_JOBS_KEY : null,
    swrFetcher,
    { revalidateOnFocus: true },
  );

  const contentReviewCount = useMemo(
    () =>
      (queueData?.jobs ?? []).filter((job) => job.state === "qa_review").length,
    [queueData?.jobs],
  );

  const closeMobile = () => setOpenMobile(false);

  const onHome = pathname === "/";
  const onCatalog =
    pathname === "/catalog" || pathname?.startsWith("/catalog/") === true;
  const onStudio =
    pathname === "/studio" || pathname?.startsWith("/studio/") === true;
  const onImagePlans =
    pathname === "/image-plans" ||
    pathname?.startsWith("/image-plans/") === true;
  const onQueue =
    pathname === "/queue" || pathname?.startsWith("/queue/") === true;
  const onNewChat = pathname === "/chat/new";
  const onChatHistory =
    pathname === "/chat" ||
    (pathname?.startsWith("/chat/") === true && pathname !== "/chat/new");
  const onAccount =
    pathname === "/account" || pathname?.startsWith("/account/") === true;
  const onAdmin = pathname === "/admin";

  const isManager =
    !!me?.company &&
    (me.companyRole === "owner" || me.companyRole === "admin");

  const navButtonProps = {
    className: sidebarNavButtonClass,
  };

  return (
    <>
      <SidebarGroup className={sidebarGroupClass}>
        <SidebarGroupContent>
          <SidebarMenu className={sidebarMenuClass}>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={onHome} {...navButtonProps}>
                <Link href="/" onClick={closeMobile}>
                  <Home />
                  <span>{t("sidebar.home")}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {user ? (
        <>
          <SidebarGroup className={sidebarGroupClass}>
            <SidebarGroupLabel className={sidebarGroupLabelClass}>
              {t("sidebar.workspace")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className={sidebarMenuClass}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onCatalog}
                    {...navButtonProps}
                  >
                    <Link href="/catalog" onClick={closeMobile}>
                      <Boxes />
                      <span>{t("catalog.sidebar.entry")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onQueue}
                    {...navButtonProps}
                  >
                    <Link href="/queue" onClick={closeMobile}>
                      <FileText />
                      <span className="min-w-0 flex-1 truncate">
                        {t("queue.sidebar.entry")}
                      </span>
                      {contentReviewCount > 0 ? (
                        <span
                          className={
                            onQueue
                              ? sidebarNavBadgeActiveClass
                              : sidebarNavBadgeClass
                          }
                        >
                          {contentReviewCount > 99
                            ? "99+"
                            : contentReviewCount}
                        </span>
                      ) : null}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onImagePlans}
                    {...navButtonProps}
                  >
                    <Link href="/image-plans" onClick={closeMobile}>
                      <LayoutTemplate />
                      <span>{t("imagePlans.sidebar.entry")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    className={cn(
                      sidebarNavButtonClass,
                      "font-medium text-zinc-500 [&>svg]:text-zinc-500",
                      "hover:border-white/[0.08] hover:bg-white/[0.02] hover:text-zinc-400 hover:[&>svg]:text-zinc-400",
                      "data-[active=true]:border-transparent data-[active=true]:bg-transparent data-[active=true]:text-zinc-500 data-[active=true]:[&>svg]:text-zinc-500",
                    )}
                    isActive={false}
                  >
                    <Link href="/studio" onClick={closeMobile}>
                      <ImageIcon />
                      <span>
                        {t("studio.sidebar.entry")}
                        <span className="font-normal text-zinc-600">
                          {t("sidebar.inDevelopmentSuffix")}
                        </span>
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className={sidebarGroupClass}>
            <SidebarGroupLabel className={sidebarGroupLabelClass}>
              {t("sidebar.aiAssistant")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className={sidebarMenuClass}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onNewChat}
                    {...navButtonProps}
                  >
                    <Link href="/chat/new" onClick={closeMobile}>
                      <MessageSquarePlus />
                      <span>{t("chat.newChat")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onChatHistory}
                    {...navButtonProps}
                  >
                    <Link href="/chat" onClick={closeMobile}>
                      <History />
                      <span>{t("sidebar.chatHistory")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className={sidebarGroupClass}>
            <SidebarGroupLabel className={sidebarGroupLabelClass}>
              {t("sidebar.resources")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className={sidebarMenuClass}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === "/products" || pathname?.startsWith("/products/") === true}
                    {...navButtonProps}
                  >
                    <Link href="/products" onClick={closeMobile}>
                      <Package />
                      <span>{t("products.sidebar.entry")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className={sidebarGroupClass}>
            <SidebarGroupLabel className={sidebarGroupLabelClass}>
              {t("sidebar.settings")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className={sidebarMenuClass}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={onAccount}
                    {...navButtonProps}
                  >
                    <Link href="/account" onClick={closeMobile}>
                      <Settings />
                      <span>{t("sidebar.settingsCenter")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {isManager ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={onAdmin}
                      {...navButtonProps}
                    >
                      <Link href="/admin" onClick={closeMobile}>
                        <Users />
                        <span>{t("sidebar.teamManagement")}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </>
      ) : null}
    </>
  );
}
