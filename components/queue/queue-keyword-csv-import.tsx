"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { PaperclipIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { surfaceCardClass } from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { KeywordImportStats } from "@/lib/queue/job-types";
import { cn } from "@/lib/utils";
import {
  importKeywordsFromCsv,
  importKeywordsFromExcel,
  type KeywordCsvImportResult,
} from "@/src/services/keyword-signal-service";

type FileKind = "csv" | "excel";

function getFileKind(file: File): FileKind | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || file.type === "text/csv") {
    return "csv";
  }
  if (
    name.endsWith(".xlsx") ||
    name.endsWith(".xls") ||
    file.type.includes("spreadsheetml") ||
    file.type === "application/vnd.ms-excel"
  ) {
    return "excel";
  }
  return null;
}

export function QueueKeywordCsvImport({
  disabled,
  fileName,
  stats,
  onLoaded,
  onClear,
}: {
  disabled?: boolean;
  fileName: string | null;
  stats: KeywordImportStats | null;
  onLoaded: (result: KeywordCsvImportResult) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [reading, setReading] = useState(false);
  // Excel-only state for manual sheet override after auto-selection.
  const [excelData, setExcelData] = useState<ArrayBuffer | null>(null);
  const [availableSheets, setAvailableSheets] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string | undefined>(undefined);

  const resetExcelState = useCallback(() => {
    setExcelData(null);
    setAvailableSheets([]);
    setActiveSheet(undefined);
  }, []);

  const processFile = useCallback(
    (file: File) => {
      const kind = getFileKind(file);
      if (!kind) {
        toast.error("仅支持 .csv 或 Excel (.xlsx/.xls) 文件");
        return;
      }
      setReading(true);
      const reader = new FileReader();
      reader.onerror = () => {
        setReading(false);
        toast.error("无法读取该文件");
      };

      if (kind === "csv") {
        reader.onload = () => {
          setReading(false);
          resetExcelState();
          const text = typeof reader.result === "string" ? reader.result : "";
          try {
            const result = importKeywordsFromCsv(text, file.name);
            if (result.promptRows.length === 0) {
              toast.error("文件中没有可用的关键词");
              return;
            }
            onLoaded(result);
            if (inputRef.current) {
              inputRef.current.value = "";
            }
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : "无法读取文件"
            );
          }
        };
        reader.readAsText(file, "UTF-8");
        return;
      }

      reader.onload = () => {
        setReading(false);
        const buffer =
          reader.result instanceof ArrayBuffer ? reader.result : null;
        if (!buffer) {
          toast.error("无法读取该文件");
          return;
        }
        try {
          const result = importKeywordsFromExcel(buffer, file.name);
          const sheets = result.availableSheets ?? [];
          const hasKeywords = result.promptRows.length > 0;
          // Single-sheet file with no keywords behaves like CSV (fail fast).
          if (!hasKeywords && sheets.length <= 1) {
            toast.error("文件中没有可用的关键词");
            return;
          }
          setExcelData(buffer);
          setAvailableSheets(sheets);
          setActiveSheet(result.sheetName);
          onLoaded(result);
          if (inputRef.current) {
            inputRef.current.value = "";
          }
          if (!hasKeywords) {
            toast.warning("未自动识别到关键词，请在下方选择正确的工作表");
          } else if (sheets.length > 1) {
            toast.success(`已自动识别工作表「${result.sheetName}」`);
          }
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "无法读取 Excel 文件"
          );
        }
      };
      reader.readAsArrayBuffer(file);
    },
    [onLoaded, resetExcelState]
  );

  const handleSheetChange = useCallback(
    (sheet: string) => {
      if (!excelData) {
        return;
      }
      try {
        const result = importKeywordsFromExcel(
          excelData,
          fileName ?? "import.xlsx",
          sheet
        );
        setActiveSheet(result.sheetName);
        setAvailableSheets(result.availableSheets ?? []);
        onLoaded(result);
        if (result.promptRows.length === 0) {
          toast.warning("该工作表未识别到关键词");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "无法读取该工作表"
        );
      }
    },
    [excelData, fileName, onLoaded]
  );

  const handleClear = useCallback(() => {
    resetExcelState();
    onClear();
  }, [onClear, resetExcelState]);

  const openPicker = useCallback(() => {
    if (!disabled && !reading) {
      inputRef.current?.click();
    }
  }, [disabled, reading]);

  const fileBadge = fileName?.toLowerCase().match(/\.(xlsx|xls)$/)
    ? "XLSX"
    : "CSV";

  return (
    <div
      className={cn(
        surfaceCardClass,
        "p-3 transition-all duration-200",
        dragActive && "border-violet-500/60 ring-1 ring-violet-500/20"
      )}
    >
      <input
        accept=".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="sr-only"
        disabled={disabled || reading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            processFile(file);
          }
        }}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />

      {fileName && stats ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161c] text-xs text-zinc-400">
              {fileBadge}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-sm text-white">
                {fileName}
              </p>
              <p className="text-xs text-zinc-500">
                已解析 {stats.parsedKeywordCount} 个关键词
              </p>
            </div>
            {disabled ? null : (
              <Button
                disabled={reading}
                onClick={() => {
                  handleClear();
                  queueMicrotask(() => inputRef.current?.click());
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                重新上传
              </Button>
            )}
          </div>

          {availableSheets.length > 1 ? (
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-xs text-zinc-500">
                工作表
              </span>
              <Select
                disabled={disabled || reading}
                onValueChange={handleSheetChange}
                value={activeSheet}
              >
                <SelectTrigger className="h-8 flex-1 text-sm">
                  <SelectValue placeholder="选择工作表" />
                </SelectTrigger>
                <SelectContent>
                  {availableSheets.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <ImportStatsBar stats={stats} />
        </div>
      ) : (
        <button
          className={cn(
            "flex min-h-[88px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.08] bg-[#16161c] px-4 py-5 text-center transition-colors",
            dragActive && "border-violet-500/50 bg-[#1c1c24]",
            (disabled || reading) && "cursor-not-allowed opacity-60",
            !(disabled || reading) && "cursor-pointer hover:bg-[#1c1c24]"
          )}
          disabled={disabled || reading}
          onClick={openPicker}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (e.dataTransfer.types.includes("Files")) {
              setDragActive(true);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (disabled || reading) {
              return;
            }
            const file = e.dataTransfer.files?.[0];
            if (file) {
              processFile(file);
            }
          }}
          type="button"
        >
          <PaperclipIcon size={18} style={{ width: 18, height: 18 }} />
          <p className="text-sm text-zinc-400">
            {t("queue.draft.keywordsUploadHint")}
          </p>
          <span className="font-medium text-[#6339F9] text-sm underline-offset-4 hover:underline">
            {reading ? "解析中…" : "选择文件"}
          </span>
        </button>
      )}
    </div>
  );
}

export function ImportStatsBar({ stats }: { stats: KeywordImportStats }) {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#16161c] px-3 py-2 text-center text-xs">
      <div>
        <p className="font-semibold text-white tabular-nums">
          {stats.importedRowCount}
        </p>
        <p className="text-zinc-500">导入行数</p>
      </div>
      <div>
        <p className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
          {stats.parsedKeywordCount}
        </p>
        <p className="text-zinc-500">有效关键词</p>
      </div>
      <div>
        <p className="font-semibold text-white tabular-nums">
          {stats.skippedRowCount}
        </p>
        <p className="text-zinc-500">跳过行数</p>
      </div>
    </div>
  );
}
