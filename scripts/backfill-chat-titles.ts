import { PrismaClient } from "@prisma/client";
import { generateTitleFromUserMessage } from "../config/prompts/chat";

const DEFAULT_CHAT_TITLE = "New chat";

type MessagePart = { type: string; text?: string };

function deriveTitle(parts: unknown): string {
  const list = parts as MessagePart[];
  const text = list
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text!)
    .join("\n")
    .trim();
  if (!text) return DEFAULT_CHAT_TITLE;
  return generateTitleFromUserMessage(text);
}

async function main() {
  const prisma = new PrismaClient();

  const chats = await prisma.appChat.findMany({
    where: { title: DEFAULT_CHAT_TITLE },
    select: { id: true },
  });

  let updated = 0;
  for (const chat of chats) {
    const firstUser = await prisma.appChatMessage.findFirst({
      where: { chatId: chat.id, role: "user" },
      orderBy: { createdAt: "asc" },
      select: { parts: true },
    });
    if (!firstUser) continue;

    const title = deriveTitle(firstUser.parts);
    if (title === DEFAULT_CHAT_TITLE) continue;

    await prisma.appChat.update({
      where: { id: chat.id },
      data: { title },
    });
    updated++;
  }

  console.log(JSON.stringify({ scanned: chats.length, updated }, null, 2));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
