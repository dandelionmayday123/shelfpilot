"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/queue/empty-state";
import {
  borderBottomBaseClass,
  primaryButtonClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import {
  imagePlanMatchesFilter,
  type ImagePlanFilterBucket,
} from "@/lib/image-plans/image-plan-filters";
import type {
  ImagePlanListItemDTO,
  ImagePlanState,
} from "@/lib/image-plans/image-plan-types";
import { cn, fetcher } from "@/lib/utils";
import { ImagePlanStateFilter } from "./image-plan-state-filter";
import { ImagePlansTable } from "./image-plans-table";

type JobsResponse = { jobs: ImagePlanListItemDTO[] };

export function ImagePlansShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const [filter, setFilter] = useState<ImagePlanFilterBucket>("all");

  const swrKey = status === "authenticated" ? "/api/image-plans" : null;
  const { data, isLoading, mutate } = useSWR<JobsResponse>(swrKey, fetcher, {
    revalidateOnFocus: false,
  });

  const jobs = data?.jobs ?? [];
  const counts = useMemo(() => {
    const acc: Partial<Record<ImagePlanState, number>> = {};
    for (const job of jobs) {
      acc[job.state] = (acc[job.state] ?? 0) + 1;
    }
    return acc;
  }, [jobs]);

  const filtered = useMemo(
    () => jobs.filter((job) => imagePlanMatchesFilter(job.state, filter)),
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
          {t("imagePlans.loginRequired")}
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
            {t("imagePlans.title")}
          </h1>
          <p className="text-[13px] text-zinc-500">{t("imagePlans.subtitle")}</p>
        </div>
        <Button
          className={primaryButtonClass}
          onClick={() => router.push("/image-plans/new")}
          size="sm"
          type="button"
        >
          {t("imagePlans.sidebar.newJob")}
        </Button>
      </header>

      <div
        className={cn(
          "flex shrink-0 items-center gap-3 px-6 py-3",
          borderBottomBaseClass
        )}
      >
        <ImagePlanStateFilter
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
              actionLabel={t("imagePlans.empty.action")}
              description={t("imagePlans.empty.description")}
              onAction={() => router.push("/image-plans/new")}
              title={t("imagePlans.empty.title")}
            />
          ) : (
            <EmptyState
              description={t("imagePlans.empty.filterDescription")}
              title={t("imagePlans.empty.filterTitle")}
            />
          )
        ) : (
          <ImagePlansTable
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
