import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { productExistsForUser } from "@/lib/catalog/product-repository";
import { createStudioChat } from "@/lib/storage/studio-chat";

export default async function StudioNewPage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const { productId } = await searchParams;
  let owningProductId: string | undefined;
  if (typeof productId === "string" && productId.trim()) {
    const candidate = productId.trim();
    if (await productExistsForUser(session.user.id, candidate)) {
      owningProductId = candidate;
    }
  }

  const chatId = await createStudioChat(session.user.id, owningProductId);
  redirect(`/studio/${chatId}`);
}
