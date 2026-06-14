"use client";

import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { MessageSquare, MoreHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  surfaceCardClass,
  tableHeadClass,
} from "@/lib/design/class-bundles";
import type { TextChatListItem } from "@/lib/chat/text-chat-types";
import { useTranslation } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

type DeleteDialogMode =
  | { type: "single"; session: TextChatListItem }
  | { type: "batch"; count: number }
  | null;

function formatCountMessage(template: string, count: number): string {
  return template.replace("{count}", String(count));
}

export function ChatSessionsTable({
  sessions,
  onSessionsDeleted,
}: {
  sessions: TextChatListItem[];
  onSessionsDeleted: () => void;
}) {
  const { t, locale } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogMode>(null);
  const [deleting, setDeleting] = useState(false);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectedCount = selectedIds.size;
  const allSelected = sessions.length > 0 && selectedCount === sessions.length;
  const someSelected = selectedCount > 0 && selectedCount < sessions.length;

  useEffect(() => {
    setSelectedIds((prev) => {
      const visible = new Set(sessions.map((session) => session.id));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [sessions]);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(sessions.map((session) => session.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const deleteIds = useMemo(() => {
    if (deleteDialog?.type === "single") {
      return [deleteDialog.session.id];
    }
    if (deleteDialog?.type === "batch") {
      return [...selectedIds];
    }
    return [];
  }, [deleteDialog, selectedIds]);

  const handleDelete = async () => {
    if (deleteIds.length === 0) {
      return;
    }
    setDeleting(true);
    try {
      const results = await Promise.all(
        deleteIds.map((id) =>
          fetch(`/api/chat/sessions/${encodeURIComponent(id)}`, {
            method: "DELETE",
          }),
        ),
      );
      const failed = results.some((res) => !res.ok);
      if (failed) {
        toast.error(
          deleteIds.length === 1
            ? t("chat.list.deleteFailed")
            : t("chat.batch.deletePartialFailed"),
        );
      }
      const succeededIds = deleteIds.filter((_, i) => results[i]?.ok);
      if (succeededIds.length > 0) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const id of succeededIds) {
            next.delete(id);
          }
          return next;
        });
        onSessionsDeleted();
      }
      if (!failed) {
        setDeleteDialog(null);
      }
    } catch {
      toast.error(t("chat.list.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  const dialogTitle =
    deleteDialog?.type === "batch"
      ? formatCountMessage(t("chat.batch.deleteTitle"), deleteDialog.count)
      : t("chat.list.deleteTitle");

  return (
    <>
      {selectedCount > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#16161c] px-3 py-2">
          <span className="text-xs text-zinc-500 tabular-nums">
            {formatCountMessage(t("chat.batch.selectedCount"), selectedCount)}
          </span>
          <Button
            disabled={deleting}
            onClick={() =>
              setDeleteDialog({ type: "batch", count: selectedCount })
            }
            size="sm"
            type="button"
            variant="destructive"
          >
            {formatCountMessage(t("chat.batch.deleteButton"), selectedCount)}
          </Button>
          <Button
            disabled={deleting}
            onClick={clearSelection}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("chat.batch.clearSelection")}
          </Button>
        </div>
      ) : null}

      <div className={cn(surfaceCardClass, "overflow-hidden")}>
        <table className="w-full text-sm">
          <thead className={cn(tableHeadClass, "text-xs")}>
            <tr>
              <Th className="w-10">
                <RowCheckbox
                  aria-label={t("chat.batch.selectAll")}
                  checked={allSelected}
                  onChange={toggleAll}
                  ref={selectAllRef}
                />
              </Th>
              <Th className="w-[44%]">{t("chat.list.table.title")}</Th>
              <Th className="w-[16%]">{t("chat.list.table.messages")}</Th>
              <Th align="right" className="w-[24%]">
                {t("chat.list.table.updated")}
              </Th>
              <Th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {sessions.map((session) => {
              const checked = selectedIds.has(session.id);
              const title = session.title ?? t("chat.list.untitled");
              return (
                <tr
                  className={cn(
                    "group hover:bg-white/[0.03]",
                    checked && "bg-white/[0.04]",
                  )}
                  key={session.id}
                >
                  <Td>
                    <RowCheckbox
                      aria-label={title}
                      checked={checked}
                      onChange={(value) => toggleRow(session.id, value)}
                    />
                  </Td>
                  <Td>
                    <Link
                      className="flex min-w-0 items-center gap-3 font-medium hover:underline"
                      href={`/chat/${session.id}`}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#16161c] text-violet-400">
                        <MessageSquare className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="truncate">{title}</span>
                    </Link>
                  </Td>
                  <Td>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {session.messageCount}
                    </span>
                  </Td>
                  <Td align="right">
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {formatDistanceToNow(new Date(session.updatedAt), {
                        addSuffix: true,
                        locale: locale === "zh" ? zhCN : undefined,
                      })}
                    </span>
                  </Td>
                  <Td>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          aria-label={t("queue.common.actions")}
                          className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100 data-[state=open]:opacity-100"
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() =>
                            setDeleteDialog({ type: "single", session })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          {t("chat.list.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteDialog(null);
          }
        }}
        open={deleteDialog !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("chat.list.deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteDialog?.type === "single" ? (
            <p className="truncate text-muted-foreground text-sm">
              {deleteDialog.session.title ?? t("chat.list.untitled")}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t("sidebar.cancel")}
            </AlertDialogCancel>
            <Button
              disabled={deleting}
              onClick={() => void handleDelete()}
              type="button"
              variant="destructive"
            >
              {deleting ? t("misc.loading") : t("chat.list.delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const RowCheckbox = forwardRef<
  HTMLInputElement,
  {
    checked: boolean;
    onChange: (checked: boolean) => void;
  } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "type">
>(function RowCheckbox({ checked, onChange, ...props }, ref) {
  return (
    <input
      {...props}
      checked={checked}
      className="size-4 rounded border border-white/[0.12] accent-[#6339F9]"
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      ref={ref}
      type="checkbox"
    />
  );
});

function Th({
  className,
  align = "left",
  children,
}: {
  className?: string;
  align?: "left" | "right";
  children?: React.ReactNode;
}) {
  return (
    <th
      className={cn(
        "px-3 py-2 font-medium",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({
  className,
  align = "left",
  children,
}: {
  className?: string;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <td
      className={cn(
        "px-3 py-2 align-middle",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      {children}
    </td>
  );
}
