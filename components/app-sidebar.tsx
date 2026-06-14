"use client";

import Link from "next/link";
import type { User } from "next-auth";
import { SidebarMainNav } from "@/components/sidebar-main-nav";
import { SidebarUserNav } from "@/components/sidebar-user-nav";
import { sidebarHeaderClass, sidebarLogoClass } from "@/lib/sidebar/nav-styles";
import { appBottomBarShellClass } from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useTranslation } from "@/lib/i18n/provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

export function AppSidebar({ user }: { user: User | undefined }) {
  const { setOpenMobile } = useSidebar();
  const { t } = useTranslation();

  return (
    <Sidebar className="group-data-[side=left]:border-r-0 [&_[data-sidebar=sidebar]]:bg-sidebar">
      <SidebarHeader className={sidebarHeaderClass}>
        <SidebarMenu>
          <div className="flex flex-row items-center justify-between">
            <Link
              className="flex min-w-0 flex-row items-center"
              href="/"
              onClick={() => {
                setOpenMobile(false);
              }}
            >
              <span className={`cursor-pointer ${sidebarLogoClass}`}>
                {t("sidebar.title")}
              </span>
            </Link>
            <Tooltip>
              <TooltipTrigger asChild>
                <SidebarTrigger className="size-8 shrink-0 text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground" />
              </TooltipTrigger>
              <TooltipContent align="end" className="hidden md:block">
                {t("sidebar.toggle")}
              </TooltipContent>
            </Tooltip>
          </div>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="gap-0 px-0 pt-1">
        <SidebarMainNav user={user} />
      </SidebarContent>
      <SidebarFooter
        className={cn(
          appBottomBarShellClass,
          "flex-row gap-0 border-sidebar-border/60 p-0 px-2"
        )}
      >
        {user ? (
          <SidebarUserNav user={user} />
        ) : (
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link href="/login">{t("auth.signIn")}</Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
