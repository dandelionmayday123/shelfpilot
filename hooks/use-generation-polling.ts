"use client";

import { useEffect, useRef } from "react";
import { startGenerationPolling } from "@/lib/workflow/generation-polling";
import type { WorkGenerationStatus } from "@/lib/workflow/generation-status";

export function useGenerationPolling({
  status,
  refetch,
  intervalMs = 2000,
}: {
  status: WorkGenerationStatus;
  refetch: () => void | Promise<void>;
  intervalMs?: number;
}) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  useEffect(() => {
    return startGenerationPolling({
      status,
      intervalMs,
      refetch: () => void refetchRef.current(),
    });
  }, [status, intervalMs]);
}
