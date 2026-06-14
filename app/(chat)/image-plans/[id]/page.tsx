import { Suspense } from "react";
import { ImagePlanDetailShell } from "@/components/image-plans/image-plan-detail-shell";

type PageProps = { params: Promise<{ id: string }> };

export default async function ImagePlanDetailPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col overflow-y-auto">
        <ImagePlanDetailShell jobId={id} />
      </div>
    </Suspense>
  );
}
