-- Chat persistence for production (Vercel): Postgres-backed, no filesystem.

CREATE TABLE "app_chats" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_chats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "app_chat_messages" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "parts" JSONB NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "app_chat_votes" (
    "chatId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "isUpvoted" BOOLEAN NOT NULL,

    CONSTRAINT "app_chat_votes_pkey" PRIMARY KEY ("chatId","messageId")
);

CREATE INDEX "app_chats_userId_updatedAt_idx" ON "app_chats"("userId", "updatedAt" DESC);

CREATE INDEX "app_chat_messages_chatId_createdAt_idx" ON "app_chat_messages"("chatId", "createdAt" ASC);

ALTER TABLE "app_chats" ADD CONSTRAINT "app_chats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "app_chat_messages" ADD CONSTRAINT "app_chat_messages_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "app_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "app_chat_votes" ADD CONSTRAINT "app_chat_votes_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "app_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "app_chat_votes" ADD CONSTRAINT "app_chat_votes_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "app_chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
