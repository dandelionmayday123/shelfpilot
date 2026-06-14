import { Suspense } from "react";
import { ProductsShell } from "@/components/products/products-shell";

export default function ProductsPage() {
  return (
    <Suspense
      fallback={<div className="bg-muted/30 flex h-dvh animate-pulse flex-col" />}
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <ProductsShell />
      </div>
    </Suspense>
  );
}
