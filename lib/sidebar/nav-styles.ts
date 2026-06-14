export const sidebarNavButtonClass =
  "h-12 gap-4 rounded-lg border border-transparent px-4 text-[17px] leading-snug font-semibold text-sidebar-foreground/90 transition-colors [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-sidebar-foreground/90 [&>svg]:transition-colors hover:border-white/[0.12] hover:bg-white/[0.03] hover:text-white hover:[&>svg]:text-white data-[active=true]:border-violet-500/40 data-[active=true]:bg-violet-500/15 data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:[&>svg]:text-white";

export const sidebarGroupLabelClass =
  "px-4 pb-3 pt-10 text-[13px] font-semibold tracking-wide text-sidebar-foreground/55";

export const sidebarMenuClass = "gap-2";

export const sidebarGroupClass = "px-3 py-0";

/** Aligns with nav icon column: group px-3 + item pl-4 */
export const sidebarNavIconInsetClass = "pl-7";

export const sidebarLogoClass =
  "font-bold text-[21px] text-sidebar-foreground leading-none tracking-tight";

export const sidebarHeaderClass = `${sidebarNavIconInsetClass} pr-3 pb-6 pt-5`;

/** Badge on an inactive nav row (purple pill, matches 对话历史 design). */
export const sidebarNavBadgeClass =
  "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-sidebar-accent px-1.5 text-[11px] font-semibold leading-none tabular-nums text-white";

/** Badge when the nav row is selected — matches queue filter chip count style. */
export const sidebarNavBadgeActiveClass =
  "ml-auto flex h-5 min-w-5 items-center justify-center rounded px-1.5 text-[11px] font-semibold leading-none tabular-nums bg-white/[0.12] text-white";
