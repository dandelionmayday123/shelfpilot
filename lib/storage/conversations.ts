import "server-only";

/**
 * Chat persistence is Postgres-only via Prisma (`lib/storage/chat-db.ts`).
 * No filesystem usage — safe for Vercel / read-only FS.
 */
export type {
  Conversation,
  ListChatsOptions,
  MessagePart,
  StoredMessage,
} from "./chat-db";
export {
  appendAssistantMessage,
  appendUserMessage,
  deleteAllChatsByUserId,
  deleteConversationById,
  getConversation,
  listChatsByUserId,
  updateAssistantMessageById,
} from "./chat-db";
