/**
 * Canonical design tokens — extracted verbatim from the Homepage
 * (`components/home/home-styles.ts`), which is the single visual source of truth.
 *
 * These are RAW values for documentation, JS logic, and non-Tailwind contexts.
 * Hex values live in `appColors` below. Tailwind class literals that use those
 * hex values live ONLY in `./class-bundles.ts` (atomic `bg*` / `hover*` classes).
 *
 * No value here may be introduced that is not already present on the Homepage.
 */

/** Hex surface + brand palette used by Homepage cards, buttons, and pills. */
export const appColors = {
  /** Primary card surface. */
  surface: "#131318",
  /** Elevated surface (pills, secondary fills). */
  surfaceElevated: "#16161c",
  /** Pill hover surface. */
  surfaceHover: "#1c1c24",
  /** Disabled CTA surface. */
  surfaceDisabled: "#25252d",
  /** Brand purple. */
  brand: "#6339F9",
  /** Brand purple hover. */
  brandHover: "#542fd9",
} as const;

/** Border treatments. */
export const appBorder = {
  base: "border-white/[0.08]",
  hover: "border-white/[0.12]",
  brand: "border-violet-500/40",
} as const;

/** Border radius scale. */
export const appRadius = {
  card: "rounded-[20px]",
  button: "rounded-xl",
  input: "rounded-2xl",
  iconWrap: "rounded-2xl",
  pill: "rounded-full",
} as const;

/** Brand glow shadows. */
export const appShadow = {
  commandGlow: "shadow-[0_0_40px_-10px_rgba(99,57,249,0.55)]",
  cardHoverGlow: "shadow-[0_0_32px_-8px_rgba(99,57,249,0.45)]",
} as const;

/**
 * Typography roles (size / weight / color), mapped by semantic role.
 * Values mirror the Homepage type ladder.
 */
export const appTypography = {
  /** Page-level hero title. */
  pageTitle: { size: 36, weight: "bold", color: "white" },
  /** Card/feature hero title. */
  featureTitle: { size: 26, weight: "bold", color: "white" },
  /** Section title. */
  sectionTitle: { size: 22, weight: "bold", color: "white" },
  /** Compact card title. */
  cardTitle: { size: 17, weight: "semibold", color: "white" },
  /** Body copy. */
  body: { size: 17, weight: "normal", color: "zinc-400" },
  /** Link / "view all". */
  link: { size: 16, weight: "normal", color: "zinc-400" },
  /** Secondary text. */
  secondary: { size: 14, weight: "normal", color: "zinc-500" },
  /** Caption / label. */
  caption: { size: 13, weight: "normal", color: "zinc-500" },
} as const;

/** Spacing scale (page padding, gaps, card padding). */
export const appSpacing = {
  pageShell: "px-6 py-8 md:px-8 lg:px-10 xl:px-12",
  sectionGap: "gap-7",
  heroStackGap: "gap-4",
  featureCardPadding: "p-8",
  statCardPadding: "p-6",
  gridGap: "gap-5 lg:gap-6",
  /** Shared bottom chrome height (sidebar user nav + studio/chat input bar). */
  bottomBarHeight: "5rem",
} as const;
