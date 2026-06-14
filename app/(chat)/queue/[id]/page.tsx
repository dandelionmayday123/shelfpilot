import { Suspense } from "react";
import { JobDetailShell } from "@/components/queue/job-detail-shell";

type PageProps = { params: Promise<{ id: string }> };

export default async function JobDetailPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <JobDetailShell jobId={id} />
      </div>
    </Suspense>
  );
}
