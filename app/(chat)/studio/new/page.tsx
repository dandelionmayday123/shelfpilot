import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { createStudioChat } from "@/lib/storage/studio-chat";

export default async function StudioNewPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const chatId = await createStudioChat(session.user.id);
  redirect(`/studio/${chatId}`);
}
