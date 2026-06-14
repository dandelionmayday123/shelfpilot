"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function ResponseFallback({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse space-y-2 py-0.5", className)}
    >
      <div className="h-3 w-[85%] rounded bg-muted/60" />
      <div className="h-3 w-full rounded bg-muted/60" />
      <div className="h-3 w-[60%] rounded bg-muted/40" />
    </div>
  );
}

const DynamicResponse = dynamic(
  () =>
    import("streamdown").then(({ Streamdown }) => {
      function Response({
        className,
        children,
        ...props
      }: ComponentProps<typeof Streamdown>) {
        return (
          <Streamdown
            className={cn(
              "size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_code]:whitespace-pre-wrap [&_code]:break-words [&_pre]:max-w-full [&_pre]:overflow-x-auto",
              className
            )}
            {...props}
          >
            {children}
          </Streamdown>
        );
      }

      return Response;
    }),
  {
    ssr: false,
    loading: () => <ResponseFallback />,
  }
);

export { DynamicResponse, DynamicResponse as Response };
