export type HomeRecentProjectStudio = "image" | "copy" | "imagePlan";

export type HomeRecentProjectItem = {
  studio: HomeRecentProjectStudio;
  empty: boolean;
  id: string | null;
  title: string | null;
  updatedAt: string | null;
  /** Project detail when present; otherwise the studio create/list entry. */
  href: string;
  /** Always set. Image studio may use a generated asset URL; others use defaults. */
  coverUrl: string;
};
