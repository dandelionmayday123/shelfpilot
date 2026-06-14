"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { ArrowRight, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { isTextChatHistoryEntry } from "@/components/sidebar-history";
import {
  formatChatRelativeTime,
  homeJsonFetcher,
  type HomeChatHistory,
  isHomeUnauthorized,
} from "./home-api";
import {
  homeSectionLinkClass,
  homeSectionTitleClass,
  homeSurfaceCardClass,
} from "./home-styles";

function RecentChatsSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, index) => (
        <li key={index}>
          <div className="flex w-full gap-3.5 px-5 py-4">
            <Skeleton className="size-10 shrink-0 rounded-[10px] bg-zinc-800" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <Skeleton className="h-4 w-40 bg-zinc-800" />
                <Skeleton className="h-4 w-12 bg-zinc-800" />
              </div>
            </div>
          </div>
        </li>
      ))}
    </>
  );
}

export function HomeRecentChats() {
  const router = useRouter();
  const { data, error, isLoading } = useSWR<HomeChatHistory>(
    "/api/history?limit=3",
    homeJsonFetcher
  );

  const unauthorized = isHomeUnauthorized(error);
  const hasError = !unauthorized && Boolean(error);
  const chats =
    data?.chats.filter((chat) => isTextChatHistoryEntry(chat)).slice(0, 3) ??
    [];

  let listContent: ReactNode;

  if (isLoading) {
    listContent = <RecentChatsSkeleton />;
  } else if (unauthorized) {
    listContent = (
      <li className="px-5 py-10 text-center text-[14px] text-zinc-500">
        登录后查看最近对话
      </li>
    );
  } else if (hasError) {
    listContent = (
      <li className="px-5 py-10 text-center text-[14px] text-zinc-500">
        最近对话加载失败
      </li>
    );
  } else if (chats.length === 0) {
    listContent = (
      <li className="px-5 py-10 text-center text-[14px] text-zinc-500">
        暂无最近对话
      </li>
    );
  } else {
    listContent = chats.map((chat) => (
      <li key={chat.id}>
        <button
          className="flex w-full gap-3.5 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]"
          onClick={() => router.push(`/chat/${chat.id}`)}
          type="button"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-violet-500/15 text-violet-400">
            <MessageSquare className="size-[18px]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate font-medium text-[15px] text-white">
                {chat.title}
              </p>
              <span className="shrink-0 text-[13px] text-zinc-500">
                {formatChatRelativeTime(chat.createdAt)}
              </span>
            </div>
          </div>
        </button>
      </li>
    ));
  }

  return (
    <section className="flex h-full flex-col lg:col-span-1">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className={homeSectionTitleClass}>最近对话</h2>
        <button
          className={homeSectionLinkClass}
          onClick={() => router.push("/chat")}
          type="button"
        >
          查看全部
          <ArrowRight className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
      <div className={cn(homeSurfaceCardClass, "flex flex-1 flex-col")}>
        <ul className="divide-y divide-white/[0.06]">{listContent}</ul>
        <div className="border-white/[0.06] border-t p-4">
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] py-3 font-medium text-[14px] text-zinc-300 transition-colors hover:bg-white/[0.03]"
            onClick={() => router.push("/chat")}
            type="button"
          >
            查看全部对话
            <ArrowRight className="size-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </section>
  );
}
