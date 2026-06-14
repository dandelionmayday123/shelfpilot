"use client";

import type { ImagePlanState } from "@/lib/image-plans/image-plan-types";
import { mapImagePlanState } from "@/lib/workflow/generation-status";
import { GenerationStatusBadge } from "@/components/workflow/generation-status-badge";

export function ImagePlanStateBadge({
  state,
  className,
  size,
}: {
  state: ImagePlanState;
  className?: string;
  size?: "xs" | "sm";
}) {
  return (
    <GenerationStatusBadge
      className={className}
      size={size}
      status={mapImagePlanState(state)}
    />
  );
}
