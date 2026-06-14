export async function deleteTextChatSession(sessionId: string): Promise<void> {
  const response = await fetch(
    `/api/chat/sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(body.error ?? "Failed to delete chat");
  }
}

export async function renameTextChat(
  sessionId: string,
  title: string,
): Promise<{ title: string }> {
  const response = await fetch(
    `/api/chat/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(body.error ?? "Failed to rename chat");
  }

  return response.json() as Promise<{ title: string }>;
}
