"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n/provider";
import { STATE_META, userTransitionsFrom } from "@/lib/queue/job-states";
import {
  DEFAULT_GENERATION_TARGETS,
  type GenerationTargets,
  type JobDTO,
} from "@/lib/queue/job-types";
import { GenerationOptionsPanel } from "./generation-options-panel";
import { StateBadge } from "./state-badge";
import { TransitionButton } from "./transition-button";

const GENERATION_EVENTS = new Set(["submit", "qa_fail"]);

export function JobStatePanel({
  job,
  onTransitioned,
}: {
  job: JobDTO;
  onTransitioned: (next: JobDTO) => void;
}) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<string | null>(null);
  const [generationTargets, setGenerationTargets] = useState<GenerationTargets>(
    DEFAULT_GENERATION_TARGETS
  );
  const transitions = userTransitionsFrom(job.state);
  const meta = STATE_META[job.state];
  const showGenerationOptions =
    job.state === "draft" || job.state === "qa_review";

  const onClick = async (event: string) => {
    setPending(event);
    try {
      const body: { event: string; generationTargets?: GenerationTargets } = {
        event,
      };
      if (GENERATION_EVENTS.has(event)) {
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
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "状态切换失败");
        return;
      }
      const data = (await res.json()) as { job: JobDTO };
      onTransitioned(data.job);
    } catch {
      toast.error("状态切换失败");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {showGenerationOptions ? (
        <GenerationOptionsPanel
          disabled={pending !== null}
          onChange={setGenerationTargets}
          value={generationTargets}
        />
      ) : null}
      <section className="rounded-lg border bg-card">
        <header className="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div className="space-y-1">
            <p className="text-muted-foreground text-xs uppercase tracking-wide">
              {t("queue.state.current")}
            </p>
            <div className="flex items-center gap-2">
              <StateBadge size="sm" state={job.state} />
              <p className="text-muted-foreground text-xs">{meta.description}</p>
            </div>
          </div>
        </header>
        <div className="flex flex-wrap gap-2 px-4 py-3">
          {transitions.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              {t("queue.state.terminal")}
            </p>
          ) : (
            transitions.map((t) => (
              <TransitionButton
                key={t.event}
                onClick={() => onClick(t.event)}
                pending={pending === t.event}
                transition={t}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
