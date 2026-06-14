"use client";

import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { primaryButtonClass } from "@/lib/design/class-bundles";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-white/[0.08] bg-[#131318] px-6 py-16 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16161c] text-zinc-500">
        <Inbox className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-sm text-white">{title}</p>
        <p className="max-w-sm text-xs text-zinc-500">{description}</p>
      </div>
      {actionLabel && onAction ? (
        <Button
          className={primaryButtonClass}
          onClick={onAction}
          size="sm"
          type="button"
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
