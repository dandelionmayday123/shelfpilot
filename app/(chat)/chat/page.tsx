import { Suspense } from "react";
import { ChatShell } from "@/components/chat/chat-shell";

export default function ChatIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh min-h-0 animate-pulse flex-col bg-muted/30" />
      }
    >
      <div className="flex h-dvh min-h-0 flex-col">
        <ChatShell />
      </div>
    </Suspense>
  );
}
