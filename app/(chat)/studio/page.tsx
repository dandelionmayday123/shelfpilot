import { Suspense } from "react";
import { StudioShell } from "@/components/image-studio/studio-shell";

export default function StudioIndexPage() {
  return (
    <Suspense
      fallback={<div className="flex h-dvh min-h-0 animate-pulse flex-col bg-muted/30" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <StudioShell />
      </div>
    </Suspense>
  );
}
