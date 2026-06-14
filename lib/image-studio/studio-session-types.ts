/** A single Image Studio session as shown in the studio list view. */
export type StudioSessionListItem = {
  id: string;
  /**
   * Display title: non-default DB title or one derived from assets.
   * `null` when nothing is derivable, so the UI can localize an "untitled" label.
   */
  title: string | null;
  /** Latest generated (else latest uploaded) asset url, for a list thumbnail. */
  thumbnailUrl: string | null;
  uploadedCount: number;
  generatedCount: number;
  /** Label for the model used on the latest generated image, if any. */
  latestModelLabel: string | null;
  updatedAt: string;
};
