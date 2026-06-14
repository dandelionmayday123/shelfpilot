import { STUDIO_CHAT_TITLE } from "@/lib/image-studio/constants";

export const MAX_DERIVED_TITLE_LENGTH = 120;

/** Asset fields needed to derive a display title. */
export type StudioTitleAsset = {
  kind: string;
  url: string;
  prompt?: string | null;
};

export type StudioSessionIdentity = {
  title: string;
  assetCount: number;
  messageCount: number;
};

export function stripFileExtension(name: string): string {
  return name.replace(/\.[a-z0-9]+$/i, "");
}

export function normalizeDerivedTitle(raw: string): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  return collapsed.length > MAX_DERIVED_TITLE_LENGTH
    ? collapsed.slice(0, MAX_DERIVED_TITLE_LENGTH)
    : collapsed;
}

/**
 * Derive a display title for a studio session.
 *
 * Priority:
 * 1. Non-default DB title (user/upload already named it).
 * 2. First uploaded asset prompt (file name, extension stripped).
 * 3. First generated asset prompt.
 * 4. null — caller localizes an "untitled" fallback.
 *
 * `assets` is expected in ascending `createdAt` order.
 */
export function deriveStudioDisplayTitle(
  title: string,
  assets: StudioTitleAsset[]
): string | null {
  const trimmedTitle = title.trim();
  if (trimmedTitle && trimmedTitle !== STUDIO_CHAT_TITLE) {
    return trimmedTitle;
  }

  const firstUpload = assets.find(
    (a) => a.kind === "uploaded" && a.prompt && a.prompt.trim()
  );
  if (firstUpload?.prompt) {
    const derived = normalizeDerivedTitle(
      stripFileExtension(firstUpload.prompt)
    );
    if (derived) {
      return derived;
    }
  }

  const firstGenerated = assets.find(
    (a) => a.kind === "generated" && a.prompt && a.prompt.trim()
  );
  if (firstGenerated?.prompt) {
    const derived = normalizeDerivedTitle(firstGenerated.prompt);
    if (derived) {
      return derived;
    }
  }

  return null;
}

/**
 * Whether an AppChat row represents an Image Studio session (not a text chat).
 *
 * Studio sessions use the default studio title, have assets, and/or were created
 * without persisting messages (text chats always get a message on create).
 */
export function isStudioSession(chat: StudioSessionIdentity): boolean {
  return (
    chat.title === STUDIO_CHAT_TITLE ||
    chat.assetCount > 0 ||
    chat.messageCount === 0
  );
}
