import { Suspense } from "react";
import { JobDraftShell } from "@/components/queue/job-draft-shell";

export default function NewJobPage() {
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <JobDraftShell />
      </div>
    </Suspense>
  );
}
