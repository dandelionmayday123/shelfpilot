import { Suspense } from "react";
import { CatalogShell } from "@/components/catalog/catalog-shell";

export default function CatalogPage() {
  return (
    <Suspense
      fallback={<div className="flex h-dvh animate-pulse flex-col bg-muted/30" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <CatalogShell />
      </div>
    </Suspense>
  );
}
