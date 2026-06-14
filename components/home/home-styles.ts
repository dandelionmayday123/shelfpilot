import { cn } from "@/lib/utils";
import {
  commandBarSurfaceClass,
  disabledButtonBlockClass,
  primaryButtonBlockClass,
  surfaceCardClass,
  surfaceCardInteractiveClass,
} from "@/lib/design/class-bundles";

export {
  captionTextClass as homeStatLabelClass,
  featureTitleClass as homeFeatureTitleClass,
  linkClass as homeSectionLinkClass,
  pageShellClass as homePageShellClass,
  pageTitleClass as homeWelcomeTitleClass,
  pillClass as homeQuickActionPillClass,
  primaryButtonCompactClass as homeSubmitButtonClass,
  sectionGapClass as homeSectionGapClass,
  sectionTitleClass as homeSectionTitleClass,
  surfaceCardClass as homeSurfaceCardClass,
} from "@/lib/design/class-bundles";

/**
 * Homepage style tokens. Shared values are re-exported from the canonical design
 * layer (`lib/design/class-bundles`); Homepage-specific composites stay inline.
 * Resolved class strings are unchanged — Homepage renders pixel-identically.
 */

export const homeHeroStackClass = "flex flex-col gap-4";

export const homeCommandBarClass = cn(
  "flex h-14 items-center gap-3.5 rounded-2xl border border-violet-500/40 px-5",
  commandBarSurfaceClass
);

export const homeCommandInputClass =
  "min-w-0 flex-1 bg-transparent text-[16px] text-zinc-100 outline-none placeholder:text-zinc-500";

export const homeFeatureCardClass = cn(
  "flex min-h-[240px] flex-col p-8",
  surfaceCardInteractiveClass
);

export const homeFeatureHeaderClass = "flex items-start gap-6";

export const homeFeatureIconWrapClass =
  "flex size-16 shrink-0 items-center justify-center rounded-2xl";

export const homeFeatureDescClass =
  "mt-2.5 text-[17px] text-zinc-400 leading-[1.65]";

export const homeFeatureCtaClass = cn("mt-6 mt-auto", primaryButtonBlockClass);

export const homeFeatureCtaDisabledClass = cn(
  "mt-6 mt-auto",
  disabledButtonBlockClass
);

export const homeStatCardClass = cn(
  "flex items-center gap-4 p-6",
  surfaceCardClass
);

export const homeProjectThumbClass =
  "aspect-[4/3] w-full shrink-0 bg-gradient-to-br";

export const homeProjectBadgeClass =
  "rounded-md px-2.5 py-0.5 font-medium text-[13px]";

export const homeProjectTitleClass =
  "line-clamp-2 font-semibold text-[17px] text-white leading-snug";

export const homeProjectSubtitleClass = "mt-1.5 text-[14px] text-zinc-500";

export const homeProjectTimeClass = "mt-1 text-[14px] text-zinc-500";
