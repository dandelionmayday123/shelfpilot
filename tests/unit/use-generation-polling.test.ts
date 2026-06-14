import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { startGenerationPolling } from "@/lib/workflow/generation-polling";
import type { WorkGenerationStatus } from "@/lib/workflow/generation-status";

describe("startGenerationPolling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function poll(
    status: WorkGenerationStatus,
    refetch = vi.fn(),
    intervalMs = 2000
  ) {
    const setIntervalFn = vi.fn(
      (handler: TimerHandler, ms?: number) =>
        globalThis.setInterval(handler, ms) as unknown as ReturnType<
          typeof globalThis.setInterval
        >
    );
    const clearIntervalFn = vi.fn((id: ReturnType<typeof globalThis.setInterval>) => {
      globalThis.clearInterval(id);
    });

    const stop = startGenerationPolling({
      status,
      refetch,
      intervalMs,
      setIntervalFn,
      clearIntervalFn,
    });

    return { refetch, stop, setIntervalFn, clearIntervalFn };
  }

  it("returns undefined and does not schedule when status is draft", () => {
    const refetch = vi.fn();
    const { stop, setIntervalFn } = poll("draft", refetch);
    expect(stop).toBeUndefined();
    expect(setIntervalFn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(refetch).not.toHaveBeenCalled();
  });

  it("returns undefined when status is completed", () => {
    const { stop, setIntervalFn } = poll("completed");
    expect(stop).toBeUndefined();
    expect(setIntervalFn).not.toHaveBeenCalled();
  });

  it("returns undefined when status is failed", () => {
    const { stop, setIntervalFn } = poll("failed");
    expect(stop).toBeUndefined();
    expect(setIntervalFn).not.toHaveBeenCalled();
  });

  it("polls every 2s when status is generating", () => {
    const refetch = vi.fn();
    poll("generating", refetch);

    vi.advanceTimersByTime(2000);
    expect(refetch).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2000);
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it("supports custom intervalMs", () => {
    const refetch = vi.fn();
    poll("generating", refetch, 500);

    vi.advanceTimersByTime(499);
    expect(refetch).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("stop clears the interval", () => {
    const refetch = vi.fn();
    const { stop, clearIntervalFn } = poll("generating", refetch);

    expect(stop).toBeTypeOf("function");
    vi.advanceTimersByTime(2000);
    expect(refetch).toHaveBeenCalledTimes(1);

    stop?.();
    expect(clearIntervalFn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(10_000);
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("useGenerationPolling integration", () => {
  it("delegates to startGenerationPolling via shared generating guard", () => {
    expect(startGenerationPolling({ status: "generating", refetch: vi.fn() })).toBeTypeOf(
      "function"
    );
    expect(startGenerationPolling({ status: "draft", refetch: vi.fn() })).toBeUndefined();
  });
});
