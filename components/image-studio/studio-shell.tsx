"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { EmptyState } from "@/components/queue/empty-state";
import { Button } from "@/components/ui/button";
import {
  borderBottomBaseClass,
  primaryButtonClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import {
  studioSessionMatchesFilter,
  type StudioFilterBucket,
} from "@/lib/image-studio/studio-filters";
import type { StudioSessionListItem } from "@/lib/image-studio/studio-session-types";
import { cn, fetcher } from "@/lib/utils";
import { StudioSessionFilter } from "./studio-session-filter";
import { StudioSessionsTable } from "./studio-sessions-table";

type SessionsResponse = { sessions: StudioSessionListItem[] };

export function StudioShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const [filter, setFilter] = useState<StudioFilterBucket>("all");

  const swrKey = status === "authenticated" ? "/api/studio/sessions" : null;
  const { data, isLoading, mutate } = useSWR<SessionsResponse>(
    swrKey,
    fetcher,
    { revalidateOnFocus: false }
  );

  const sessions = data?.sessions ?? [];
  const filtered = useMemo(
    () => sessions.filter((session) => studioSessionMatchesFilter(session, filter)),
    [filter, sessions]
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
          {t("studio.list.loginRequired")}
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
            {t("studio.title")}
          </h1>
          <p className="text-[13px] text-zinc-500">{t("studio.subtitle")}</p>
        </div>
        <Button
          className={primaryButtonClass}
          onClick={() => router.push("/studio/new")}
          size="sm"
          type="button"
        >
          {t("studio.list.new")}
        </Button>
      </header>

      <div
        className={cn(
          "flex shrink-0 items-center gap-3 px-6 py-3",
          borderBottomBaseClass
        )}
      >
        <StudioSessionFilter
          active={filter}
          onChange={setFilter}
          sessions={sessions}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {isLoading && sessions.length === 0 ? (
          <SkeletonTable />
        ) : filtered.length === 0 ? (
          sessions.length === 0 ? (
            <EmptyState
              actionLabel={t("studio.list.new")}
              description={t("studio.list.empty.description")}
              onAction={() => router.push("/studio/new")}
              title={t("studio.list.empty.title")}
            />
          ) : (
            <EmptyState
              description={t("queue.empty.filterDescription")}
              title={t("queue.empty.filterTitle")}
            />
          )
        ) : (
          <StudioSessionsTable
            onSessionsDeleted={() => void mutate()}
            sessions={filtered}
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
