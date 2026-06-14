/**
 * Chat prompts — re-exports from `/config/prompts/chat.ts` (single source of truth).
 */
export {
  buildConversationMetadata,
  chatSystemPrompt,
  chatSystemPrompt as systemPrompt,
  generateTitleFromUserMessage,
} from "@/config/prompts/chat";
