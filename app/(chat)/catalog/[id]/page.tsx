import { Suspense } from "react";
import { ProductDetailShell } from "@/components/catalog/product-detail-shell";

type PageProps = { params: Promise<{ id: string }> };

export default async function CatalogDetailPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense
      fallback={<div className="flex h-dvh animate-pulse flex-col bg-muted/30" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <ProductDetailShell productId={id} />
      </div>
    </Suspense>
  );
}
