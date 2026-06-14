"use client";

import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  emptyProductForm,
  ProductFormPanel,
  type ProductFormValue,
  serializeProductForm,
} from "@/components/catalog/product-form-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/lib/i18n/provider";
import type {
  ProductDTO,
  ProductExtractionDraft,
} from "@/lib/catalog/catalog-types";

type Mode = "quick" | "manual";

type UploadedImage = { url: string; name: string };

function draftToForm(
  draft: ProductExtractionDraft,
  rawDescription: string
): ProductFormValue {
  return {
    name: draft.name,
    brand: draft.brand ?? "",
    marketplace: draft.marketplace ?? "US",
    sellingPoints: draft.sellingPoints,
    attributes: Object.entries(draft.attributes).map(([key, value]) => ({
      key,
      value,
    })),
    targetAudience: draft.targetAudience ?? "",
    useCases: draft.useCases.join(", "),
    rawDescription,
  };
}

export function ProductIngestionPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>("quick");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [tableRows, setTableRows] = useState<Record<string, string>[]>([]);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<ProductFormValue | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [extractionMeta, setExtractionMeta] = useState<
    ProductDTO["extractionMeta"] | null
  >(null);
  const [manualForm, setManualForm] = useState<ProductFormValue>(
    emptyProductForm()
  );

  const handleImageUpload = async (files: FileList | null) => {
    if (!files?.length) {
      return;
    }
    setUploading(true);
    try {
      const uploaded: UploadedImage[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/catalog/upload", {
          method: "POST",
          body: form,
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.error ?? t("catalog.errors.uploadFailed"));
          continue;
        }
        uploaded.push({ url: json.url, name: file.name });
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch {
      toast.error(t("catalog.errors.uploadFailed"));
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleCsv = (file: File | undefined) => {
    if (!file) {
      return;
    }
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        setTableRows(result.data.filter((r) => Object.keys(r).length > 0));
      },
    });
  };

  const handleExtract = async () => {
    const hasInput =
      description.trim() || images.length > 0 || tableRows.length > 0;
    if (!hasInput) {
      toast.error(t("catalog.ingestion.needInput"));
      return;
    }
    setExtracting(true);
    try {
      const res = await fetch("/api/catalog/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawDescription: description.trim() || undefined,
          imageUrls: images.map((i) => i.url),
          tableRows: tableRows.length ? tableRows : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? t("catalog.errors.extractFailed"));
        return;
      }
      const extracted = json.draft as ProductExtractionDraft;
      setDraft(draftToForm(extracted, description.trim()));
      setConfidence(extracted.confidence);
      setExtractionMeta({
        ...(json.meta ?? {}),
        confidence: extracted.confidence,
        fieldSources: extracted.fieldSources,
      });
    } catch {
      toast.error(t("catalog.errors.extractFailed"));
    } finally {
      setExtracting(false);
    }
  };

  const handleCreate = async (form: ProductFormValue, withMeta: boolean) => {
    const payload = serializeProductForm(form);
    if (!payload.name) {
      toast.error(t("catalog.errors.nameRequired"));
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          assetUrls: images.map((i) => i.url),
          ...(withMeta && extractionMeta
            ? { extractionMeta }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? t("catalog.errors.createFailed"));
        return;
      }
      toast.success(t("catalog.createSuccess"));
      router.push(`/catalog/${json.product.id}`);
    } catch {
      toast.error(t("catalog.errors.createFailed"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="inline-flex w-fit rounded-lg border bg-muted/30 p-0.5 text-sm">
        <button
          className={`rounded-md px-4 py-1.5 ${
            mode === "quick" ? "bg-background shadow-sm" : "text-muted-foreground"
          }`}
          onClick={() => setMode("quick")}
          type="button"
        >
          {t("catalog.ingestion.tabQuick")}
        </button>
        <button
          className={`rounded-md px-4 py-1.5 ${
            mode === "manual"
              ? "bg-background shadow-sm"
              : "text-muted-foreground"
          }`}
          onClick={() => setMode("manual")}
          type="button"
        >
          {t("catalog.ingestion.tabManual")}
        </button>
      </div>

      {mode === "quick" ? (
        <div className="flex flex-col gap-5">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="grid gap-1.5">
              <Label className="text-xs" htmlFor="ingestion-desc">
                {t("catalog.ingestion.descLabel")}
              </Label>
              <Textarea
                id="ingestion-desc"
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("catalog.ingestion.descPlaceholder")}
                rows={4}
                value={description}
              />
            </div>

            <div className="mt-4 grid gap-1.5">
              <Label className="text-xs">
                {t("catalog.ingestion.imagesLabel")}
              </Label>
              <p className="text-muted-foreground text-xs">
                {t("catalog.ingestion.imagesHint")}
              </p>
              <input
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                multiple
                onChange={(e) => void handleImageUpload(e.target.files)}
                ref={fileInputRef}
                type="file"
              />
              <div className="flex flex-wrap items-center gap-2">
                {images.map((img, idx) => (
                  <div
                    className="group relative h-16 w-16 overflow-hidden rounded border"
                    key={img.url}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={img.name}
                      className="h-full w-full object-cover"
                      src={img.url}
                    />
                    <button
                      className="absolute top-0 right-0 hidden bg-black/60 px-1 text-white text-xs group-hover:block"
                      onClick={() =>
                        setImages((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      type="button"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <Button
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {uploading
                    ? t("catalog.ingestion.uploading")
                    : t("catalog.ingestion.addImage")}
                </Button>
              </div>
            </div>

            <div className="mt-4 grid gap-1.5">
              <Label className="text-xs">
                {t("catalog.ingestion.tableLabel")}
              </Label>
              <p className="text-muted-foreground text-xs">
                {tableRows.length
                  ? t("catalog.ingestion.tableParsed").replace(
                      "{count}",
                      String(tableRows.length)
                    )
                  : t("catalog.ingestion.tableHint")}
              </p>
              <input
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleCsv(e.target.files?.[0])}
                ref={csvInputRef}
                type="file"
              />
              <Button
                className="w-fit"
                onClick={() => csvInputRef.current?.click()}
                size="sm"
                type="button"
                variant="outline"
              >
                CSV
              </Button>
            </div>

            <div className="mt-4">
              <Button
                disabled={extracting}
                onClick={() => void handleExtract()}
                type="button"
              >
                {extracting
                  ? t("catalog.ingestion.extracting")
                  : t("catalog.ingestion.extract")}
              </Button>
            </div>
          </div>

          {draft ? (
            <div className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-medium text-sm">
                  {t("catalog.ingestion.draftTitle")}
                </h2>
                {confidence != null ? (
                  <span className="text-muted-foreground text-xs">
                    {t("catalog.ingestion.confidence")}:{" "}
                    {Math.round(confidence * 100)}%
                  </span>
                ) : null}
              </div>
              <ProductFormPanel onChange={setDraft} value={draft} />
              <div className="mt-4">
                <Button
                  disabled={creating}
                  onClick={() => void handleCreate(draft, true)}
                  type="button"
                >
                  {creating ? t("catalog.creating") : t("catalog.create")}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <ProductFormPanel
            onChange={setManualForm}
            showRawDescription
            value={manualForm}
          />
          <div className="mt-4">
            <Button
              disabled={creating}
              onClick={() => void handleCreate(manualForm, false)}
              type="button"
            >
              {creating ? t("catalog.creating") : t("catalog.create")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
