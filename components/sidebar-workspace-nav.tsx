"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "next-auth";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useTranslation } from "@/lib/i18n/provider";

export function SidebarWorkspaceNav({ user }: { user: User | undefined }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  const onCatalog =
    pathname === "/catalog" || pathname?.startsWith("/catalog/") === true;
  const onQueue =
    pathname === "/queue" || pathname?.startsWith("/queue/") === true;
  const onProducts =
    pathname === "/products" || pathname?.startsWith("/products/") === true;
  const onImagePlans =
    pathname === "/image-plans" ||
    pathname?.startsWith("/image-plans/") === true;

  if (!user) {
    return null;
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-sidebar-foreground/60">
        {t("sidebar.workspace")}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={onCatalog}>
              <Link href="/catalog" onClick={() => setOpenMobile(false)}>
                <span>{t("catalog.sidebar.entry")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={onQueue}>
              <Link href="/queue" onClick={() => setOpenMobile(false)}>
                <span>{t("queue.sidebar.entry")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={onProducts}>
              <Link href="/products" onClick={() => setOpenMobile(false)}>
                <span>{t("products.sidebar.entry")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={onImagePlans}>
              <Link href="/image-plans" onClick={() => setOpenMobile(false)}>
                <span>{t("imagePlans.sidebar.entry")}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
