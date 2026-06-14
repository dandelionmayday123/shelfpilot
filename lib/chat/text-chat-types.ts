/** A single text chat as shown in the chat history list view. */
export type TextChatListItem = {
  id: string;
  /**
   * Display title from DB.
   * `null` when the title is still the default placeholder so the UI can localize
   * an "untitled" label.
   */
  title: string | null;
  messageCount: number;
  updatedAt: string;
};
