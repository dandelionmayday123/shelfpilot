-- Image Studio: asset metadata (Blob URL only, no binary in DB).

CREATE TABLE "app_chat_assets" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "prompt" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_chat_assets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "app_chat_assets_chatId_kind_createdAt_idx" ON "app_chat_assets"("chatId", "kind", "createdAt");

ALTER TABLE "app_chat_assets" ADD CONSTRAINT "app_chat_assets_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "app_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;
