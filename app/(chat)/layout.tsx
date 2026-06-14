import { cookies } from "next/headers";
import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { DataStreamProvider } from "@/components/data-stream-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SidebarInsetShell } from "@/components/sidebar-inset-shell";
import { auth } from "../(auth)/auth";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DataStreamProvider>
        <Suspense fallback={<div className="flex h-dvh" />}>
          <SidebarWrapper>{children}</SidebarWrapper>
        </Suspense>
      </DataStreamProvider>
    </>
  );
}

async function SidebarWrapper({ children }: { children: React.ReactNode }) {
  const [session, cookieStore] = await Promise.all([auth(), cookies()]);
  const isCollapsed = cookieStore.get("sidebar_state")?.value !== "true";
  const widthCookie = cookieStore.get("sidebar_width")?.value;
  const defaultWidth = widthCookie ? Number.parseInt(widthCookie, 10) : undefined;

  return (
    <SidebarProvider
      defaultOpen={!isCollapsed}
      defaultWidth={
        defaultWidth && !Number.isNaN(defaultWidth) ? defaultWidth : undefined
      }
    >
      <AppSidebar user={session?.user} />
      <SidebarInset>
        <SidebarInsetShell>{children}</SidebarInsetShell>
      </SidebarInset>
    </SidebarProvider>
  );
}
