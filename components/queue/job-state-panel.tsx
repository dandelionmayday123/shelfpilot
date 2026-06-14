"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { mutate } from "swr";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  primaryButtonClass,
  surfaceCardClass,
} from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/provider";
import {
  isRunning,
  nextState,
  STATE_META,
  userTransitionsFrom,
} from "@/lib/queue/job-states";
import {
  DEFAULT_GENERATION_TARGETS,
  type GenerationTargets,
  type JobDTO,
  type JobEvent,
  type JobState,
} from "@/lib/queue/job-types";
import {
  isGeneratingStatus,
  mapQueueJobState,
} from "@/lib/workflow/generation-status";
import { GenerationOptionsPanel } from "./generation-options-panel";
import {
  QUEUE_JOBS_KEY,
  applyOptimisticQueueJobState,
  queueJobDetailKey,
} from "./queue-cache";
import { StateBadge } from "./state-badge";
import { TransitionButton } from "./transition-button";
import { useRetryJobAsNew } from "./use-retry-job-as-new";

const GENERATION_EVENTS = new Set(["submit", "qa_fail"]);

/** Queue list collapses running states to「生成中」— optimistic UI uses `generating`. */
function optimisticStateForGenerationEvent(
  current: JobState,
  event: JobEvent
): JobState {
  const target = nextState(current, event);
  if (target === "queued" || target === "generating") {
    return "generating";
  }
  return target ?? current;
}

function generationTargetsFromJob(job: JobDTO): GenerationTargets {
  if (job.state !== "qa_review") {
    return DEFAULT_GENERATION_TARGETS;
  }
  return {
    listing:
      Boolean(job.stageData.listing) || DEFAULT_GENERATION_TARGETS.listing,
    searchTerms: Boolean(job.stageData.searchTerms),
  };
}

export function JobStatePanel({
  job,
  onTransitioned,
}: {
  job: JobDTO;
  onTransitioned: (next: JobDTO) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { retry, retryingId } = useRetryJobAsNew();
  const [pending, setPending] = useState<string | null>(null);
  const [generationInFlight, setGenerationInFlight] = useState(false);
  const [generationTargets, setGenerationTargets] = useState<GenerationTargets>(
    () => generationTargetsFromJob(job)
  );
  const transitions = userTransitionsFrom(job.state);
  const meta = STATE_META[job.state];
  const generationStatus = mapQueueJobState(job.state);
  const showGenerationOptions =
    job.state === "draft" || job.state === "qa_review";

  const runTransition = async (event: string) => {
    const isGenerationStart = GENERATION_EVENTS.has(event);

    if (isGenerationStart) {
      const optimisticState = optimisticStateForGenerationEvent(
        job.state,
        event as JobEvent
      );
      setGenerationInFlight(true);
      await applyOptimisticQueueJobState(job, optimisticState);
      onTransitioned({
        ...job,
        state: optimisticState,
        updatedAt: new Date().toISOString(),
      });
      router.push(`/queue/${encodeURIComponent(job.id)}`);
    } else {
      setPending(event);
    }

    try {
      const body: { event: string; generationTargets?: GenerationTargets } = {
        event,
      };
      if (isGenerationStart) {
        body.generationTargets = generationTargets;
      }

      const res = await fetch(
        `/api/queue/jobs/${encodeURIComponent(job.id)}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(errBody.error ?? "状态切换失败");
        if (isGenerationStart) {
          void mutate(QUEUE_JOBS_KEY);
          void mutate(queueJobDetailKey(job.id));
        }
        return;
      }
      const data = (await res.json()) as { job: JobDTO };
      onTransitioned(data.job);
      if (isGenerationStart) {
        void mutate(QUEUE_JOBS_KEY);
      }
    } catch {
      toast.error("状态切换失败");
      if (isGenerationStart) {
        void mutate(QUEUE_JOBS_KEY);
        void mutate(queueJobDetailKey(job.id));
      }
    } finally {
      if (isGenerationStart) {
        setGenerationInFlight(false);
      } else {
        setPending(null);
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {showGenerationOptions ? (
        <GenerationOptionsPanel
          disabled={pending !== null || generationInFlight}
          onChange={setGenerationTargets}
          value={generationTargets}
        />
      ) : null}
      <section className={surfaceCardClass}>
        <header
          className={cn(
            "flex items-start justify-between gap-3 px-4 py-3",
            borderBottomBaseClass
          )}
        >
          <div className="space-y-1">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">
              {t("queue.state.current")}
            </p>
            <div className="flex items-center gap-2">
              <StateBadge size="sm" state={job.state} />
              <p className="text-xs text-zinc-400">
                {isGeneratingStatus(generationStatus)
                  ? t("workflow.status.generating")
                  : meta.description}
              </p>
            </div>
          </div>
        </header>
        {transitions.length > 0 ? (
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {transitions.map((transition) => {
              const isGeneration = GENERATION_EVENTS.has(transition.event);
              return (
                <TransitionButton
                  disabled={generationInFlight && isGeneration}
                  key={transition.event}
                  onClick={() => void runTransition(transition.event)}
                  pending={!isGeneration && pending === transition.event}
                  transition={transition}
                />
              );
            })}
          </div>
        ) : isRunning(job.state) ? (
          <div className="flex flex-wrap gap-2 px-4 py-3">
            <Button
              className={primaryButtonClass}
              disabled={pending !== null || retryingId === job.id}
              onClick={() => {
                void retry(job, { navigateToDraft: true });
              }}
              size="sm"
              type="button"
            >
              {retryingId === job.id
                ? t("misc.loading")
                : t("queue.action.retryAsNew")}
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
