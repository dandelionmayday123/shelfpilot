/**
 * Image Plan workflow — domain types.
 */

export type ImagePlanState = "draft" | "generating" | "completed" | "failed";

export type ImagePlanEvent =
  | "start_generation"
  | "generation_done"
  | "generation_failed";

export type ReferenceImage = {
  id: string;
  url: string;
  name: string;
  uploadedAt: string;
};

export type SourceListingSnapshot = {
  jobId: string;
  title: string;
  bullets: string[];
  description: string;
  productInfo?: string;
};

/** Bilingual brief field: Chinese primary, English secondary. */
export type BilingualText = {
  en: string;
  zh: string;
};

export type HeroImagePlan = {
  goal: BilingualText;
  coreSellingPoint: BilingualText;
  referenceImageIds: string[];
};

export type FeatureImagePlan = {
  sellingPoint: BilingualText;
  copySuggestion: BilingualText;
  referenceImageIds: string[];
};

export type LifestyleImagePlan = {
  scene: BilingualText;
  targetUser: BilingualText;
  referenceImageIds: string[];
};

export type ComparisonImagePlan = {
  comparisonContent: BilingualText;
  comparisonFocus: BilingualText;
  referenceImageIds: string[];
};

export type ListingImagePlan = {
  hero: HeroImagePlan;
  features: FeatureImagePlan[];
  lifestyles: LifestyleImagePlan[];
  comparisons: ComparisonImagePlan[];
};

export type ImagePlanStageData = {
  sourceListing?: SourceListingSnapshot;
  listingImagePlan?: ListingImagePlan;
  generationMeta?: {
    model: string;
    generatedAt: string;
    raw?: string;
    error?: string;
  };
};

export type ImagePlanListItemDTO = {
  id: string;
  title: string;
  state: ImagePlanState;
  referenceImageCount: number;
  imageCount: number;
  hasPlan: boolean;
  sourceListingJobId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ImagePlanJobDTO = {
  id: string;
  title: string;
  notes: string;
  imageCount: number;
  sourceListingJobId: string | null;
  referenceImages: ReferenceImage[];
  state: ImagePlanState;
  stageData: ImagePlanStageData;
  createdAt: string;
  updatedAt: string;
};

export type CreateImagePlanInput = {
  title: string;
  notes?: string;
  imageCount?: number;
  sourceListingJobId?: string | null;
  referenceImages: ReferenceImage[];
};

export type UpdateImagePlanInput = {
  title?: string;
  notes?: string;
  imageCount?: number;
  sourceListingJobId?: string | null;
  referenceImages?: ReferenceImage[];
};

export type ListingSourceOption = {
  id: string;
  title: string;
  listingTitle: string;
  hasListing: boolean;
};
