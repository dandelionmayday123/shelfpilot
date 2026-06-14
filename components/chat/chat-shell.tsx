"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { EmptyState } from "@/components/queue/empty-state";
import { Button } from "@/components/ui/button";
import type { TextChatListItem } from "@/lib/chat/text-chat-types";
import {
  borderBottomBaseClass,
  primaryButtonClass,
} from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import { cn, fetcher } from "@/lib/utils";
import { ChatSessionFilter } from "./chat-session-filter";
import { ChatSessionsTable } from "./chat-sessions-table";

type SessionsResponse = { sessions: TextChatListItem[] };

export function ChatShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const swrKey = status === "authenticated" ? "/api/chat/sessions" : null;
  const { data, isLoading, mutate } = useSWR<SessionsResponse>(
    swrKey,
    fetcher,
    { revalidateOnFocus: false },
  );

  const sessions = data?.sessions ?? [];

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
          {t("chat.list.loginRequired")}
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
          borderBottomBaseClass,
        )}
      >
        <div className="min-w-0">
          <h1 className="font-bold text-[22px] text-white tracking-tight">
            {t("chat.list.title")}
          </h1>
          <p className="text-[13px] text-zinc-500">{t("chat.list.subtitle")}</p>
        </div>
        <Button asChild className={primaryButtonClass} size="sm">
          <Link href="/chat/new">{t("chat.list.new")}</Link>
        </Button>
      </header>

      <div
        className={cn(
          "flex shrink-0 items-center gap-3 px-6 py-3",
          borderBottomBaseClass,
        )}
      >
        <ChatSessionFilter total={sessions.length} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {isLoading && sessions.length === 0 ? (
          <SkeletonTable />
        ) : sessions.length === 0 ? (
          <EmptyState
            actionLabel={t("chat.list.new")}
            description={t("chat.list.empty.description")}
            onAction={() => router.push("/chat/new")}
            title={t("chat.list.empty.title")}
          />
        ) : (
          <ChatSessionsTable
            onSessionsDeleted={() => void mutate()}
            sessions={sessions}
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
