import {
  isGeneratingStatus,
  type WorkGenerationStatus,
} from "@/lib/workflow/generation-status";

type IntervalScheduler = typeof globalThis.setInterval;
type IntervalClearer = typeof globalThis.clearInterval;

/** Starts a polling loop when status is generating; returns cleanup or undefined. */
export function startGenerationPolling({
  status,
  refetch,
  intervalMs = 2000,
  setIntervalFn = globalThis.setInterval.bind(globalThis),
  clearIntervalFn = globalThis.clearInterval.bind(globalThis),
}: {
  status: WorkGenerationStatus;
  refetch: () => void | Promise<void>;
  intervalMs?: number;
  setIntervalFn?: IntervalScheduler;
  clearIntervalFn?: IntervalClearer;
}): (() => void) | undefined {
  if (!isGeneratingStatus(status)) {
    return undefined;
  }

  const id = setIntervalFn(() => {
    void refetch();
  }, intervalMs);

  return () => {
    clearIntervalFn(id);
  };
}
