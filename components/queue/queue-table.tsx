"use client";

import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { CopyPlus, MoreHorizontal, Trash2 } from "lucide-react";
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
import { useTranslation } from "@/lib/i18n/provider";
import { displayState } from "@/lib/queue/job-states";
import type { JobListItemDTO } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";
import { StateBadge } from "./state-badge";
import { useRetryJobAsNew } from "./use-retry-job-as-new";

type DeleteDialogMode =
  | { type: "single"; job: JobListItemDTO }
  | { type: "batch"; count: number }
  | null;

function formatCountMessage(template: string, count: number): string {
  return template.replace("{count}", String(count));
}

export function QueueTable({
  jobs,
  onJobDeleted,
}: {
  jobs: JobListItemDTO[];
  onJobDeleted: () => void;
}) {
  const { t } = useTranslation();
  const { retry, retryingId } = useRetryJobAsNew();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogMode>(null);
  const [deleting, setDeleting] = useState(false);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectedCount = selectedIds.size;
  const allSelected = jobs.length > 0 && selectedCount === jobs.length;
  const someSelected = selectedCount > 0 && selectedCount < jobs.length;

  useEffect(() => {
    setSelectedIds((prev) => {
      const visible = new Set(jobs.map((j) => j.id));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [jobs]);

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
    setSelectedIds(new Set(jobs.map((j) => j.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const deleteIds = useMemo(() => {
    if (deleteDialog?.type === "single") {
      return [deleteDialog.job.id];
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
          fetch(`/api/queue/jobs/${encodeURIComponent(id)}`, {
            method: "DELETE",
          })
        )
      );
      const failed = results.some((res) => !res.ok);
      if (failed) {
        toast.error(
          deleteIds.length === 1
            ? t("queue.job.deleteFailed")
            : t("queue.batch.deletePartialFailed")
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
        onJobDeleted();
      }
      if (!failed) {
        setDeleteDialog(null);
      }
    } catch {
      toast.error(t("queue.job.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  const dialogTitle =
    deleteDialog?.type === "batch"
      ? formatCountMessage(t("queue.batch.deleteTitle"), deleteDialog.count)
      : t("queue.job.deleteTitle");

  return (
    <>
      {selectedCount > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#16161c] px-3 py-2">
          <span className="text-xs text-zinc-500 tabular-nums">
            {formatCountMessage(t("queue.batch.selectedCount"), selectedCount)}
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
            {formatCountMessage(t("queue.batch.deleteButton"), selectedCount)}
          </Button>
          <Button
            disabled={deleting}
            onClick={clearSelection}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("queue.batch.clearSelection")}
          </Button>
        </div>
      ) : null}

      <div className={cn(surfaceCardClass, "overflow-hidden")}>
        <table className="w-full text-sm">
          <thead className={cn(tableHeadClass, "text-xs")}>
            <tr>
              <Th className="w-10">
                <RowCheckbox
                  aria-label="全选"
                  checked={allSelected}
                  onChange={toggleAll}
                  ref={selectAllRef}
                />
              </Th>
              <Th className="w-[36%]">任务</Th>
              <Th className="w-[14%]">状态</Th>
              <Th className="w-[10%]">站点</Th>
              <Th className="w-[12%]">阶段</Th>
              <Th align="right" className="w-[14%]">
                更新时间
              </Th>
              <Th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {jobs.map((j) => {
              const checked = selectedIds.has(j.id);
              return (
                <tr
                  className={cn(
                    "group hover:bg-white/[0.03]",
                    checked && "bg-white/[0.04]"
                  )}
                  key={j.id}
                >
                  <Td>
                    <RowCheckbox
                      aria-label={`选择 ${j.title}`}
                      checked={checked}
                      onChange={(value) => toggleRow(j.id, value)}
                    />
                  </Td>
                  <Td>
                    <Link
                      className="block min-w-0 truncate font-medium hover:underline"
                      href={`/queue/${encodeURIComponent(j.id)}`}
                      title={j.title}
                    >
                      {j.title}
                    </Link>
                    <p className="text-[11px] text-zinc-500">
                      {j.id.slice(0, 8)}
                    </p>
                  </Td>
                  <Td>
                    <StateBadge state={j.state} variant="bucket" />
                  </Td>
                  <Td>
                    <span className="rounded bg-[#16161c] px-1.5 py-0.5 font-medium text-[11px] text-zinc-400">
                      {j.marketplace}
                    </span>
                  </Td>
                  <Td>
                    <StagePips
                      hasListing={j.hasListing}
                      hasSearchTerms={j.hasSearchTerms}
                    />
                  </Td>
                  <Td align="right">
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {formatDistanceToNow(new Date(j.updatedAt), {
                        addSuffix: true,
                        locale: zhCN,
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
                        {displayState(j.state) === "generating" ? (
                          <DropdownMenuItem
                            disabled={retryingId === j.id}
                            onSelect={() => {
                              void retry(j);
                            }}
                          >
                            <CopyPlus className="h-4 w-4" />
                            {t("queue.action.retryAsNew")}
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() =>
                            setDeleteDialog({ type: "single", job: j })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          {t("queue.job.delete")}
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
              {t("queue.job.deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteDialog?.type === "single" ? (
            <p className="truncate text-muted-foreground text-sm">
              {deleteDialog.job.title}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t("sidebar.cancel")}
            </AlertDialogCancel>
            <Button
              disabled={deleting}
              onClick={handleDelete}
              type="button"
              variant="destructive"
            >
              {deleting ? t("misc.loading") : t("queue.job.delete")}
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
        className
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
        className
      )}
    >
      {children}
    </td>
  );
}

function StagePips({
  hasListing,
  hasSearchTerms,
}: {
  hasListing: boolean;
  hasSearchTerms: boolean;
}) {
  const pending = !hasListing && !hasSearchTerms;
  const showTerms = hasSearchTerms || pending;
  const showListing = hasListing || pending;

  return (
    <div className="flex items-center gap-1">
      {showTerms ? (
        <Pip filled={hasSearchTerms} label="词" title="Search Terms 阶段" />
      ) : null}
      {showListing ? (
        <Pip filled={hasListing} label="文" title="Listing 阶段" />
      ) : null}
    </div>
  );
}

function Pip({
  filled,
  label,
  title,
}: {
  filled: boolean;
  label: string;
  title: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded font-semibold text-[10px]",
        filled
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          : "bg-[#16161c] text-zinc-600"
      )}
      title={title}
    >
      {label}
    </span>
  );
}
