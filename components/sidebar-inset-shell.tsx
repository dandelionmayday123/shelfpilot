"use client";

import type { ReactNode } from "react";
import { SidebarCollapsedTrigger } from "@/components/sidebar-collapsed-trigger";

export function SidebarInsetShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SidebarCollapsedTrigger />
      {children}
    </>
  );
}
