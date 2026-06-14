"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import { useTranslation } from "@/lib/i18n/provider";
import { ChatHeader } from "@/components/chat-header";
import { ChatSessionTitle } from "@/components/chat/chat-session-title";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useArtifactSelector } from "@/hooks/use-artifact";
import { useAutoResume } from "@/hooks/use-auto-resume";
import type { Vote } from "@/lib/db/schema";
import { ChatbotError } from "@/lib/errors";
import type { Attachment, ChatMessage } from "@/lib/types";
import { fetcher, fetchWithErrorHandlers, generateUUID, cn } from "@/lib/utils";
import {
  deriveSkillSession,
  EMPTY_SKILL_SESSION,
} from "@/lib/chat/skill-session";
import type { ChatSkill, ChatSkillId } from "@/lib/chat/skills";
import { borderBottomBaseClass } from "@/lib/design/class-bundles";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ChevronLeftIcon } from "lucide-react";
import { useDataStream } from "./data-stream-provider";
import { Messages } from "./messages";
import { MultimodalInput } from "./multimodal-input";
import { getChatHistoryPaginationKey } from "./sidebar-history";
import { toast } from "./toast";

type MeResponse = { hasActivePlan?: boolean };

const ArtifactPanel = dynamic(
  () => import("./artifact").then((mod) => mod.Artifact),
  { ssr: false }
);

export function Chat({
  id,
  initialMessages,
  initialChatModel,
  initialDbTitle,
  isReadonly,
  autoResume,
}: {
  id: string;
  initialMessages: ChatMessage[];
  initialChatModel: string;
  initialDbTitle?: string;
  isReadonly: boolean;
  autoResume: boolean;
}) {
  const router = useRouter();

  const { mutate } = useSWRConfig();
  const { t } = useTranslation();
  const { data: me, isLoading: meLoading } = useSWR<MeResponse | null>(
    "/api/gw/auth/me",
    (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)),
  );

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      // When user navigates back/forward, refresh to sync with URL
      router.refresh();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router]);
  const { setDataStream } = useDataStream();

  const [input, setInput] = useState<string>("");
  const [showCreditCardAlert, setShowCreditCardAlert] = useState(false);
  const [currentModelId, setCurrentModelId] = useState(initialChatModel);
  const currentModelIdRef = useRef(currentModelId);
  const [skillSession, setSkillSession] = useState(() =>
    deriveSkillSession(initialMessages),
  );
  const skillSessionRef = useRef(skillSession);
  const skillExecuteOnNextSendRef = useRef<ChatSkillId | null>(null);

  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  useEffect(() => {
    skillSessionRef.current = skillSession;
  }, [skillSession]);

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
    regenerate,
    resumeStream,
    addToolApprovalResponse,
  } = useChat<ChatMessage>({
    id,
    messages: initialMessages,
    generateId: generateUUID,
    sendAutomaticallyWhen: ({ messages: currentMessages }) => {
      const lastMessage = currentMessages.at(-1);
      const shouldContinue =
        lastMessage?.parts?.some(
          (part) =>
            "state" in part &&
            part.state === "approval-responded" &&
            "approval" in part &&
            (part.approval as { approved?: boolean })?.approved === true
        ) ?? false;
      return shouldContinue;
    },
    transport: new DefaultChatTransport({
      api: "/api/chat/send",
      fetch: fetchWithErrorHandlers,
      prepareSendMessagesRequest(request) {
        const lastMessage = request.messages.at(-1);
        const isToolApprovalContinuation =
          lastMessage?.role !== "user" ||
          request.messages.some((msg) =>
            msg.parts?.some((part) => {
              const state = (part as { state?: string }).state;
              return (
                state === "approval-responded" || state === "output-denied"
              );
            })
          );

        const pendingSkillId = skillExecuteOnNextSendRef.current;
        const shouldExecuteSkill =
          !isToolApprovalContinuation &&
          pendingSkillId !== null &&
          lastMessage?.role === "user";

        if (shouldExecuteSkill) {
          skillExecuteOnNextSendRef.current = null;
        }

        return {
          body: {
            id: request.id,
            ...(isToolApprovalContinuation
              ? { messages: request.messages }
              : { message: lastMessage }),
            selectedChatModel: currentModelIdRef.current,
            ...(shouldExecuteSkill
              ? {
                  skillExecute: true,
                  skillId: pendingSkillId,
                }
              : {}),
            ...request.body,
          },
        };
      },
    }),
    onData: (dataPart) => {
      setDataStream((ds) => (ds ? [...ds, dataPart] : []));
    },
    onFinish: () => {
      mutate(unstable_serialize(getChatHistoryPaginationKey));
    },
    onError: (error) => {
      if (
        skillSessionRef.current.waitingForSkillInput &&
        skillSessionRef.current.selectedSkillId
      ) {
        skillExecuteOnNextSendRef.current =
          skillSessionRef.current.selectedSkillId;
      }
      if (error.message?.includes("AI Gateway requires a valid credit card")) {
        setShowCreditCardAlert(true);
      } else if (error instanceof ChatbotError) {
        toast({
          type: "error",
          description: error.message,
        });
      } else {
        toast({
          type: "error",
          description: error.message || "Oops, an error occurred!",
        });
      }
    },
  });

  useEffect(() => {
    const derived = deriveSkillSession(messages);
    setSkillSession(derived);
    skillSessionRef.current = derived;
  }, [messages]);

  // Entitlement from /api/gw/auth/me only (server session); ignore useSession loading state.
  const canSend = me != null && me.hasActivePlan !== false;
  const authStillLoading = meLoading && me == null;

  // Mirror the latest auth state + sender into a ref so wrappedSendMessage can keep a
  // STABLE identity while always reading current values. This prevents memoized children
  // (MultimodalInput, SuggestedActions) that hold an older callback instance from acting
  // on a stale "still loading" snapshot and falsely showing the auth-checking toast.
  const sendStateRef = useRef({
    sendMessage,
    canSend,
    authStillLoading,
    isLoggedOut: me === null,
  });
  sendStateRef.current = {
    sendMessage,
    canSend,
    authStillLoading,
    isLoggedOut: me === null,
  };

  const wrappedSendMessage = useCallback(
    (
      message?: Parameters<typeof sendMessage>[0],
      options?: Parameters<typeof sendMessage>[1],
    ) => {
      const state = sendStateRef.current;

      if (state.canSend) {
        if (
          skillSessionRef.current.waitingForSkillInput &&
          skillSessionRef.current.selectedSkillId
        ) {
          skillExecuteOnNextSendRef.current =
            skillSessionRef.current.selectedSkillId;
        }
        return state.sendMessage(message, options);
      }

      if (state.authStillLoading) {
        toast({ type: "error", description: t("errors.authChecking") });
        return Promise.resolve();
      }

      if (state.isLoggedOut) {
        toast({ type: "error", description: t("errors.loginRequired") });
        return Promise.resolve();
      }

      toast({ type: "error", description: t("errors.planExpired") });
      return Promise.resolve();
    },
    [t],
  );

  const handleSkillSelect = useCallback(
    async (skill: ChatSkill) => {
      const state = sendStateRef.current;

      if (!state.canSend) {
        if (state.authStillLoading) {
          toast({ type: "error", description: t("errors.authChecking") });
          return;
        }
        if (state.isLoggedOut) {
          toast({ type: "error", description: t("errors.loginRequired") });
          return;
        }
        toast({ type: "error", description: t("errors.planExpired") });
        return;
      }

      try {
        const response = await fetchWithErrorHandlers("/api/chat/skill/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, skillId: skill.id }),
        });

        if (!response.ok) {
          throw new ChatbotError(
            "bad_request:api",
            t("errors.internalError"),
          );
        }

        const data = (await response.json()) as { message: ChatMessage };
        setMessages((currentMessages) => [...currentMessages, data.message]);
      } catch (error) {
        toast({
          type: "error",
          description:
            error instanceof ChatbotError
              ? error.message
              : t("chat.errorDefault"),
        });
      }
    },
    [id, setMessages, t],
  );

  const searchParams = useSearchParams();
  const query = searchParams.get("query");

  const [hasAppendedQuery, setHasAppendedQuery] = useState(false);

  useEffect(() => {
    if (!query || hasAppendedQuery || authStillLoading || !canSend) {
      return;
    }

    wrappedSendMessage({
      role: "user" as const,
      parts: [{ type: "text", text: query }],
    });

    setHasAppendedQuery(true);
    window.history.replaceState({}, "", `/chat/${id}`);
  }, [
    authStillLoading,
    canSend,
    hasAppendedQuery,
    id,
    query,
    wrappedSendMessage,
  ]);

  const { data: votes } = useSWR<Vote[]>(
    messages.length >= 2 ? `/api/vote?chatId=${id}` : null,
    fetcher
  );

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const isArtifactVisible = useArtifactSelector((state) => state.isVisible);

  useAutoResume({
    autoResume,
    initialMessages,
    resumeStream,
    setMessages,
  });

  return (
    <>
      <div className="overscroll-behavior-contain flex h-dvh min-w-0 touch-pan-y flex-col bg-background">
        {initialDbTitle !== undefined ? (
          <header
            className={cn(
              "flex shrink-0 items-center justify-between gap-3 px-6 py-4",
              borderBottomBaseClass
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Button asChild size="icon-sm" variant="ghost">
                <Link aria-label={t("chat.backToList")} href="/chat">
                  <ChevronLeftIcon className="h-4 w-4" />
                </Link>
              </Button>
              <div className="min-w-0">
                <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
                  {t("sidebar.aiAssistant")}
                </p>
                <ChatSessionTitle
                  initialDbTitle={initialDbTitle}
                  sessionId={id}
                />
                <p className="text-[13px] text-zinc-500">
                  {t("chat.list.subtitle")}
                </p>
              </div>
            </div>
          </header>
        ) : (
          <ChatHeader isReadonly={isReadonly} />
        )}

        <Messages
          addToolApprovalResponse={addToolApprovalResponse}
          chatId={id}
          isArtifactVisible={isArtifactVisible}
          isReadonly={isReadonly}
          messages={messages}
          regenerate={regenerate}
          selectedModelId={initialChatModel}
          setMessages={setMessages}
          status={status}
          votes={votes}
        />

        <div className="sticky bottom-0 z-1 mx-auto flex w-full max-w-4xl gap-2 border-t-0 bg-background px-2 pb-3 md:px-4 md:pb-4">
          {!isReadonly && (
            <MultimodalInput
              attachments={attachments}
              chatId={id}
              input={input}
              messages={messages}
              onModelChange={setCurrentModelId}
              onSkillSelect={handleSkillSelect}
              selectedModelId={currentModelId}
              sendMessage={wrappedSendMessage}
              setAttachments={setAttachments}
              setInput={setInput}
              setMessages={setMessages}
              status={status}
              stop={stop}
            />
          )}
        </div>
      </div>

      {isArtifactVisible ? (
        <ArtifactPanel
          addToolApprovalResponse={addToolApprovalResponse}
          attachments={attachments}
          chatId={id}
          input={input}
          isReadonly={isReadonly}
          messages={messages}
          regenerate={regenerate}
          selectedModelId={currentModelId}
          sendMessage={wrappedSendMessage}
          setAttachments={setAttachments}
          setInput={setInput}
          setMessages={setMessages}
          status={status}
          stop={stop}
          votes={votes}
        />
      ) : null}

      <AlertDialog
        onOpenChange={setShowCreditCardAlert}
        open={showCreditCardAlert}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate AI Gateway</AlertDialogTitle>
            <AlertDialogDescription>
              This application requires{" "}
              {process.env.NODE_ENV === "production" ? "the owner" : "you"} to
              activate Vercel AI Gateway.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                window.open(
                  "https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%3Fmodal%3Dadd-credit-card",
                  "_blank"
                );
                window.location.href = "/";
              }}
            >
              Activate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
