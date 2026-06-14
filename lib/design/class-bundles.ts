/**
 * Reusable Tailwind class bundles derived from the Homepage design language.
 *
 * Every string here is a LITERAL Tailwind class list (so the compiler detects it).
 * Hex values in atomic color classes MUST match `appColors` in `./tokens.ts`.
 *
 * For className usage import from here — not from `appColors` directly.
 */

import { cn } from "@/lib/utils";
import { appShadow } from "./tokens";

// ── Atomic colors (single Tailwind literal per token) ─────────────────────────
// @see appColors in ./tokens.ts

export const bgSurfaceClass = "bg-[#131318]";
export const bgSurfaceElevatedClass = "bg-[#16161c]";
export const bgSurfaceHoverClass = "bg-[#1c1c24]";
export const bgSurfaceDisabledClass = "bg-[#25252d]";
export const bgBrandClass = "bg-[#6339F9]";
export const hoverBgBrandClass = "hover:bg-[#542fd9]";
export const hoverBgBrandSameClass = "hover:bg-[#6339F9]";
export const hoverBgSurfaceHoverClass = "hover:bg-[#1c1c24]";

export const borderBaseClass = "border-white/[0.08]";
export const borderTopBaseClass = "border-t border-white/[0.08]";
export const borderBottomBaseClass = "border-b border-white/[0.08]";
export const borderLeftBaseClass = "border-l border-white/[0.08]";

/** Fixed-height bottom chrome shared by sidebar footer and studio/chat input bars. */
export const appBottomBarShellClass = cn(
  "box-border flex h-[var(--app-bottom-bar-height)] min-h-[var(--app-bottom-bar-height)] shrink-0 items-center",
  borderTopBaseClass
);

// ── Layout ───────────────────────────────────────────────────────────────────

/** Full-width vertical page shell with responsive horizontal padding. */
export const pageShellClass =
  "flex w-full min-w-0 flex-col px-6 py-8 md:px-8 lg:px-10 xl:px-12";

/** Standard vertical gap between major sections. */
export const sectionGapClass = "gap-7";

// ── Surfaces ─────────────────────────────────────────────────────────────────

/** Base card surface: 20px radius, hairline border, dark fill. */
export const surfaceCardClass = cn(
  "rounded-[20px] border",
  borderBaseClass,
  bgSurfaceClass
);

/** Interactive card: base surface + hover lift + brand glow. */
export const surfaceCardInteractiveClass = cn(
  surfaceCardClass,
  "transition-all duration-200 hover:-translate-y-1",
  "hover:border-violet-500/40 hover:shadow-[0_0_32px_-8px_rgba(99,57,249,0.45)]"
);

/** Elevated fill surface with border (pills, secondary chips). */
export const surfaceElevatedClass = cn("border", borderBaseClass, bgSurfaceElevatedClass);

/** Elevated background only (icon circles, placeholders). */
export const surfaceElevatedFillClass = bgSurfaceElevatedClass;

/** Command bar surface + glow. */
export const commandBarSurfaceClass = cn(bgSurfaceClass, appShadow.commandGlow);

// ── Typography ───────────────────────────────────────────────────────────────

/** 36px page title. */
export const pageTitleClass =
  "font-bold text-[36px] text-white leading-none tracking-tight";

/** 26px feature/card hero title. */
export const featureTitleClass =
  "font-bold text-[26px] text-white leading-[1.15] tracking-tight";

/** 22px section title. */
export const sectionTitleClass =
  "font-bold text-[22px] text-white leading-none tracking-tight";

/** 17px compact card title (no line-clamp; add per usage). */
export const cardTitleClass =
  "font-semibold text-[17px] text-white leading-snug";

/** 17px body copy. */
export const bodyTextClass = "text-[17px] text-zinc-400 leading-[1.65]";

/** 14px secondary text. */
export const secondaryTextClass = "text-[14px] text-zinc-500";

/** 13px caption / label. */
export const captionTextClass = "text-[13px] text-zinc-500";

/** 16px inline link / "view all". */
export const linkClass =
  "inline-flex items-center gap-1.5 font-normal text-[16px] text-zinc-400 transition-colors hover:text-zinc-200";

// ── Buttons ──────────────────────────────────────────────────────────────────

/** Brand purple fill + hover (compose with sizing utilities per usage). */
export const primaryButtonClass = cn(
  bgBrandClass,
  "text-white transition-colors",
  hoverBgBrandClass
);

/** Compact square brand action button (e.g. submit/send). */
export const primaryButtonCompactClass = cn(
  "flex size-11 shrink-0 items-center justify-center rounded-xl",
  primaryButtonClass
);

/** Full-width block CTA (52px tall). */
export const primaryButtonBlockClass = cn(
  "flex h-[52px] w-full items-center justify-center rounded-xl",
  bgBrandClass,
  "font-medium text-[17px] text-white transition-colors",
  hoverBgBrandClass
);

/** Disabled full-width block CTA. */
export const disabledButtonBlockClass = cn(
  "flex h-[52px] w-full cursor-not-allowed items-center justify-center rounded-xl",
  bgSurfaceDisabledClass,
  "font-medium text-[17px] text-zinc-500"
);

// ── Workspace surfaces (panels, tables, sub-cards) ────────────────────────────
// Reused by Queue / Products / Image Plans to match the Homepage card language.

/** Panel/section card surface (alias of surfaceCardClass). */
export const panelCardClass = surfaceCardClass;

/** Nested sub-card / stat tile fill (elevated, lighter than panel). */
export const subCardClass = cn(
  "rounded-xl border",
  borderBaseClass,
  bgSurfaceElevatedClass
);

/** Table header row fill + text. */
export const tableHeadClass = "bg-[#16161c] text-zinc-500";

/** Hairline divider color for divide-y / border between rows. */
export const dividerClass = "divide-white/[0.08]";

/** Row hover wash. */
export const rowHoverClass = "hover:bg-white/[0.03]";

/** 15px panel/section heading (white, semibold). */
export const panelTitleClass = "font-semibold text-[15px] text-white";

/** Eyebrow / uppercase label. */
export const eyebrowClass =
  "text-zinc-500 text-[11px] uppercase tracking-wide";

/** Rounded outline pill (secondary action). */
export const pillClass = cn(
  "inline-flex h-10 items-center gap-2.5 rounded-full border",
  borderBaseClass,
  bgSurfaceElevatedClass,
  "px-5 text-[14px] text-zinc-300 transition-colors hover:border-white/[0.12]",
  hoverBgSurfaceHoverClass
);
