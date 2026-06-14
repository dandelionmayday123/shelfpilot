import { Suspense } from "react";
import { QueueShell } from "@/components/queue/queue-shell";

export default function QueuePage() {
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <QueueShell />
      </div>
    </Suspense>
  );
}
