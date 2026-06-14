"use client";

import { SidebarToggle } from "@/components/sidebar-toggle";
import { useSidebar } from "@/components/ui/sidebar";

export function SidebarCollapsedTrigger() {
  const { open, isMobile } = useSidebar();

  if (!isMobile && open) {
    return null;
  }

  return (
    <div className="sticky top-0 z-20 flex h-11 shrink-0 items-center border-b border-border/40 bg-background px-2 md:px-3">
      <SidebarToggle />
    </div>
  );
}
