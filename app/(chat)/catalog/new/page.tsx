import { Suspense } from "react";
import { CatalogNewHeader } from "@/components/catalog/catalog-new-header";
import { ProductIngestionPanel } from "@/components/catalog/product-ingestion-panel";

export default function CatalogNewPage() {
  return (
    <Suspense
      fallback={<div className="flex h-dvh animate-pulse flex-col bg-muted/30" />}
    >
      <div className="flex h-dvh min-h-0 flex-col bg-background">
        <CatalogNewHeader />
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <ProductIngestionPanel />
        </div>
      </div>
    </Suspense>
  );
}
