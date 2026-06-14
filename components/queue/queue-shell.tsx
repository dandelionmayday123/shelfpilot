"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  primaryButtonClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { JobListItemDTO, JobState } from "@/lib/queue/job-types";
import {
  jobMatchesQueueFilter,
  type QueueFilterBucket,
} from "@/lib/queue/queue-filters";
import { cn, fetcher } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import { QueueTable } from "./queue-table";
import { StateFilter } from "./state-filter";

type JobsResponse = { jobs: JobListItemDTO[] };

export function QueueShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const [filter, setFilter] = useState<QueueFilterBucket>("all");

  const swrKey = status === "authenticated" ? "/api/queue/jobs" : null;
  const { data, isLoading, mutate } = useSWR<JobsResponse>(swrKey, fetcher, {
    revalidateOnFocus: false,
  });

  const jobs = data?.jobs ?? [];
  const counts = useMemo(() => {
    const acc: Partial<Record<JobState, number>> = {};
    for (const j of jobs) {
      acc[j.state] = (acc[j.state] ?? 0) + 1;
    }
    return acc;
  }, [jobs]);

  const filtered = useMemo(
    () => jobs.filter((j) => jobMatchesQueueFilter(j.state, filter)),
    [filter, jobs]
  );

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("misc.loading")}
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("queue.loginRequired")}
        </p>
        <Link className="text-primary text-sm underline" href="/login">
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <header
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 px-6 py-4",
          borderBottomBaseClass
        )}
      >
        <div className="min-w-0">
          <h1 className="font-bold text-[22px] text-white tracking-tight">
            {t("queue.title")}
          </h1>
          <p className="text-[13px] text-zinc-500">{t("queue.subtitle")}</p>
        </div>
        <Button
          className={primaryButtonClass}
          onClick={() => router.push("/queue/new")}
          size="sm"
          type="button"
        >
          {t("queue.sidebar.newJob")}
        </Button>
      </header>

      <div
        className={cn(
          "flex shrink-0 items-center gap-3 px-6 py-3",
          borderBottomBaseClass
        )}
      >
        <StateFilter
          active={filter}
          counts={counts}
          onChange={setFilter}
          total={jobs.length}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {isLoading && jobs.length === 0 ? (
          <SkeletonTable />
        ) : filtered.length === 0 ? (
          jobs.length === 0 ? (
            <EmptyState
              actionLabel={t("queue.empty.action")}
              description={t("queue.empty.description")}
              onAction={() => router.push("/queue/new")}
              title={t("queue.empty.title")}
            />
          ) : (
            <EmptyState
              description={t("queue.empty.filterDescription")}
              title={t("queue.empty.filterTitle")}
            />
          )
        ) : (
          <QueueTable
            jobs={filtered}
            onJobDeleted={() => void mutate()}
          />
        )}
      </div>
    </div>
  );
}

function SkeletonTable() {
  return (
    <div className="space-y-2">
      {[0, 1, 2, 3].map((i) => (
        <div
          className="h-12 animate-pulse rounded-xl border border-white/[0.08] bg-[#16161c]"
          key={i}
        />
      ))}
    </div>
  );
}
