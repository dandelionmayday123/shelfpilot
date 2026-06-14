import { Suspense } from "react";
import { ImagePlanDraftShell } from "@/components/image-plans/image-plan-draft-shell";

export default function NewImagePlanPage() {
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col overflow-y-auto">
        <ImagePlanDraftShell />
      </div>
    </Suspense>
  );
}
