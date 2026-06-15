import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@/app/(auth)/auth";
import { ProductContextBanner } from "@/components/catalog/product-context-banner";
import { ImageStudioWorkspace } from "@/components/image-studio/image-studio-workspace";
import { getStudioChatForUser } from "@/lib/storage/studio-chat";

export default function StudioChatPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="flex h-dvh animate-pulse bg-muted/30" />}
    >
      <StudioChatPageInner params={props.params} />
    </Suspense>
  );
}

async function StudioChatPageInner({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const chat = await getStudioChatForUser(session.user.id, id);

  if (!chat) {
    notFound();
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col">
      {chat.productId ? (
        <div className="shrink-0 px-3 pt-3">
          <ProductContextBanner productId={chat.productId} />
        </div>
      ) : null}
      <ImageStudioWorkspace chatId={chat.id} initialDbTitle={chat.title} />
    </div>
  );
}
