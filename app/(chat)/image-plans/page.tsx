import { Suspense } from "react";
import { ImagePlansShell } from "@/components/image-plans/image-plans-shell";

export default function ImagePlansPage() {
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <ImagePlansShell />
      </div>
    </Suspense>
  );
}
