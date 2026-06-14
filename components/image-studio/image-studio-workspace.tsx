"use client";

import { format } from "date-fns";
import {
  BarChart3Icon,
  ChevronLeftIcon,
  FrameIcon,
  ImageIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  SendIcon,
  SparklesIcon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import {
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { toast } from "sonner";
import { useImageStudioModel } from "@/hooks/use-image-studio-model";
import { useStudioAssets } from "@/hooks/use-studio-assets";
import {
  generatedAssets,
  latestGenerated,
  latestUpload,
} from "@/lib/image-studio/asset-utils";
import {
  deleteStudioAsset,
  generateStudioImage,
  registerUploadedAsset,
  type ImageSourceMode,
  type TemplateKey,
  uploadProductFile,
} from "@/lib/image-studio/studio-client";
import type { TranslationKey } from "@/lib/i18n";
import { useTranslation } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";
import {
  bgBrandClass,
  bgSurfaceClass,
  bgSurfaceElevatedClass,
  borderBaseClass,
  borderBottomBaseClass,
  borderTopBaseClass,
  captionTextClass,
  primaryButtonClass,
  surfaceCardClass,
  surfaceCardInteractiveClass,
} from "@/lib/design/class-bundles";
import { Button } from "@/components/ui/button";
import { assetsToResultItems, ImageResultsPanel } from "./image-results-panel";
import { EditTargetStatusBar } from "./edit-target-status-bar";
import { ImageStudioModelSelector } from "./image-studio-model-selector";
import { StudioSessionTitle } from "./studio-session-title";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  pending?: boolean;
};

const QUICK_GENERATE_KEYS: Array<{
  key: TemplateKey;
  icon: typeof ImageIcon;
  accent: string;
  bg: string;
  promptKey: TranslationKey;
}> = [
  {
    key: "lifestyle",
    icon: ImageIcon,
    accent: "text-emerald-500",
    bg: "bg-emerald-500/10",
    promptKey: "studio.templates.lifestyle",
  },
  {
    key: "mainImage",
    icon: FrameIcon,
    accent: "text-sky-500",
    bg: "bg-sky-500/10",
    promptKey: "studio.templates.mainImage",
  },
  {
    key: "aPlus",
    icon: LayoutTemplateIcon,
    accent: "text-orange-500",
    bg: "bg-orange-500/10",
    promptKey: "studio.templates.aPlus",
  },
  {
    key: "infographic",
    icon: BarChart3Icon,
    accent: "text-violet-500",
    bg: "bg-violet-500/10",
    promptKey: "studio.templates.infographic",
  },
];

export function ImageStudioWorkspace({
  chatId,
  initialDbTitle,
}: {
  chatId: string;
  initialDbTitle: string;
}) {
  const { t } = useTranslation();
  const { data, mutate } = useStudioAssets(chatId);
  const { modelId, setModelId, options: modelOptions } = useImageStudioModel();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generatingLockRef = useRef(false);

  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const assets = data?.assets ?? [];
  const uploadedAsset = latestUpload(assets);
  const generated = generatedAssets(assets);
  const latestGen = latestGenerated(assets);

  const resultItems = assetsToResultItems(generated, (index) =>
    t("studio.chat.editTarget.generated").replace("{n}", String(index)),
  );
  const generatedAt = latestGen
    ? format(new Date(latestGen.createdAt), "yyyy-MM-dd HH:mm")
    : undefined;

  const handleClearResults = useCallback(async () => {
    if (generated.length === 0) {
      return;
    }
    setIsClearing(true);
    try {
      const results = await Promise.allSettled(
        generated.map((asset) => deleteStudioAsset(chatId, asset.id)),
      );
      await mutate();
      const failed = results.some((result) => result.status === "rejected");
      if (failed) {
        toast.error(t("studio.results.clearFailed"));
      } else {
        toast.success(t("studio.results.clearSuccess"));
      }
    } catch {
      toast.error(t("studio.results.clearFailed"));
    } finally {
      setIsClearing(false);
    }
  }, [chatId, generated, mutate, t]);

  const runGenerate = useCallback(
    async (prompt: string, sourceMode: ImageSourceMode = "latest") => {
      const trimmed = prompt.trim();
      if (!trimmed || generatingLockRef.current) {
        return;
      }

      generatingLockRef.current = true;
      setIsGenerating(true);

      const userMessageId = crypto.randomUUID();
      const assistantMessageId = crypto.randomUUID();

      setMessages((prev) => [
        ...prev,
        { id: userMessageId, role: "user", content: trimmed },
        {
          id: assistantMessageId,
          role: "assistant",
          content: t("studio.chat.generating"),
          pending: true,
        },
      ]);
      setInput("");

      try {
        await generateStudioImage(chatId, trimmed, { sourceMode, modelId });
        await mutate();
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantMessageId
              ? {
                  ...message,
                  content: t("studio.chat.success"),
                  pending: false,
                }
              : message,
          ),
        );
      } catch {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantMessageId
              ? {
                  ...message,
                  content: t("studio.chat.errorGenerate"),
                  pending: false,
                }
              : message,
          ),
        );
        toast.error(t("studio.chat.errorGenerate"));
      } finally {
        generatingLockRef.current = false;
        setIsGenerating(false);
      }
    },
    [chatId, modelId, mutate, t],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      setIsUploading(true);
      try {
        const uploaded = await uploadProductFile(file);
        await registerUploadedAsset(chatId, {
          url: uploaded.url,
          prompt: file.name,
        });
        await mutate();
      } catch {
        toast.error(t("studio.upload.failed"));
      } finally {
        setIsUploading(false);
      }
    },
    [chatId, mutate, t],
  );

  const handleUpload = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      void uploadFile(file);
    },
    [uploadFile],
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!isGenerating && !isUploading) {
        setDragActive(true);
      }
    },
    [isGenerating, isUploading],
  );

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragActive(false);
      if (isGenerating || isUploading) {
        return;
      }
      const file = event.dataTransfer.files?.[0];
      if (file) {
        void uploadFile(file);
      }
    },
    [isGenerating, isUploading, uploadFile],
  );

  const handleSubmit = useCallback(() => {
    void runGenerate(input);
  }, [input, runGenerate]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        if (!generatingLockRef.current) {
          handleSubmit();
        }
      }
    },
    [handleSubmit],
  );

  const busy = isGenerating || isUploading;
  const generateLocked = isGenerating;

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-background">
      <header
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 px-6 py-4",
          borderBottomBaseClass
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="icon-sm" variant="ghost">
            <Link aria-label={t("studio.backToList")} href="/studio">
              <ChevronLeftIcon className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <p className="text-[11px] text-zinc-500 uppercase tracking-wide">
              {t("studio.title")}
            </p>
            <StudioSessionTitle
              assets={assets}
              initialDbTitle={initialDbTitle}
              sessionId={chatId}
            />
            <p className="text-[13px] text-zinc-500">{t("studio.subtitle")}</p>
          </div>
        </div>
      </header>

      <PanelGroup className="min-h-0 flex-1" direction="horizontal">
        <Panel defaultSize={58} minSize={40}>
          <main className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
              <section className="mb-5">
                <div
                  className={cn(
                    surfaceCardClass,
                    "border-dashed px-6 py-8 text-center transition-colors",
                    dragActive && "border-violet-500/50 bg-violet-500/5",
                  )}
                  onDragLeave={handleDragLeave}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                >
                  <div
                    className={cn(
                      "mx-auto flex size-12 items-center justify-center rounded-full",
                      bgSurfaceElevatedClass,
                    )}
                  >
                    <UploadIcon className="size-5 text-zinc-500" />
                  </div>
                  <p className="mt-3 font-medium text-[15px] text-white">
                    {t("studio.upload.title")}
                  </p>
                  <p className={cn("mt-1", captionTextClass)}>
                    {t("studio.upload.hint")}
                  </p>
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleUpload}
                    ref={fileInputRef}
                    type="file"
                  />
                  <Button
                    className={cn("mt-4 rounded-xl", primaryButtonClass)}
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    type="button"
                  >
                    {isUploading ? (
                      <>
                        <Loader2Icon className="mr-2 size-4 animate-spin" />
                        {t("studio.upload.uploading")}
                      </>
                    ) : (
                      t("studio.upload.selectFile")
                    )}
                  </Button>
                </div>

                {uploadedAsset && (
                  <div
                    className={cn(
                      surfaceCardClass,
                      "mt-3 flex items-center gap-3 px-3 py-2",
                    )}
                  >
                    <div
                      className={cn(
                        "size-10 shrink-0 overflow-hidden rounded-md",
                        bgSurfaceElevatedClass,
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt=""
                        className="size-full object-cover"
                        src={uploadedAsset.url}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[14px] text-white">
                        {uploadedAsset.prompt?.trim() || "product-image.jpg"}
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {uploadedAsset && (
                <section
                  aria-busy={generateLocked}
                  className={cn("mb-6", generateLocked && "pointer-events-none")}
                >
                  <h3 className="mb-3 font-medium text-[15px] text-white">
                    {t("studio.quickGenerate.title")}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {QUICK_GENERATE_KEYS.map(
                      ({ key, icon: Icon, accent, bg, promptKey }) => (
                        <button
                          className={cn(
                            surfaceCardInteractiveClass,
                            "p-4 text-left",
                            generateLocked && "cursor-not-allowed opacity-60",
                          )}
                          disabled={generateLocked || isUploading}
                          key={key}
                          onClick={() => void runGenerate(t(promptKey), "upload")}
                          type="button"
                        >
                          <div
                            className={cn(
                              "mb-3 flex size-9 items-center justify-center rounded-lg",
                              bg,
                            )}
                          >
                            <Icon className={cn("size-4", accent)} />
                          </div>
                          <p className="font-medium text-[15px] text-white">
                            {t(`studio.quickGenerate.${key}.title`)}
                          </p>
                          <p className={cn("mt-1 leading-relaxed", captionTextClass)}>
                            {t(`studio.quickGenerate.${key}.desc`)}
                          </p>
                        </button>
                      ),
                    )}
                  </div>
                </section>
              )}

              {messages.length > 0 && (
                <section className="space-y-4">
                  {messages.map((message) =>
                    message.role === "user" ? (
                      <div className="flex justify-end" key={message.id}>
                        <div className={cn("max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white", bgBrandClass)}>
                          {message.content}
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3" key={message.id}>
                        <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", bgSurfaceElevatedClass)}>
                          <SparklesIcon className="size-4 text-violet-500" />
                        </div>
                        <div className={cn("rounded-2xl rounded-tl-sm border px-4 py-3 text-sm text-zinc-300", borderBaseClass, bgSurfaceClass)}>
                          <p>{message.content}</p>
                          {message.pending && (
                            <div className="flex gap-1 pt-2">
                              <span className="size-1.5 animate-bounce rounded-full bg-zinc-500 [animation-delay:0ms]" />
                              <span className="size-1.5 animate-bounce rounded-full bg-zinc-500 [animation-delay:150ms]" />
                              <span className="size-1.5 animate-bounce rounded-full bg-zinc-500 [animation-delay:300ms]" />
                            </div>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </section>
              )}
            </div>

            <div
              className={cn(
                "flex w-full shrink-0 flex-col bg-background px-4 py-3 md:px-6",
                borderTopBaseClass,
              )}
            >
              <EditTargetStatusBar assets={assets} />
              <div
                aria-busy={generateLocked}
                className={cn(
                  "flex w-full items-center gap-2 rounded-2xl border p-2",
                  borderBaseClass,
                  bgSurfaceClass,
                  generateLocked && "opacity-90",
                )}
              >
                <textarea
                  className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 disabled:opacity-60"
                  disabled={generateLocked || isUploading}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t("studio.chat.inputPlaceholder")}
                  rows={1}
                  value={input}
                />
                <div className="hidden shrink-0 sm:flex">
                  <ImageStudioModelSelector
                    disabled={busy}
                    onModelChange={setModelId}
                    options={modelOptions}
                    selectedModelId={modelId}
                  />
                </div>
                <Button
                  aria-label={
                    generateLocked
                      ? t("studio.results.generatingImage")
                      : t("studio.chat.inputPlaceholder")
                  }
                  className={cn(
                    "size-9 shrink-0 rounded-xl disabled:opacity-60",
                    primaryButtonClass,
                  )}
                  disabled={generateLocked || isUploading || !input.trim()}
                  onClick={handleSubmit}
                  size="icon"
                  type="button"
                >
                  {generateLocked ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <SendIcon className="size-4" />
                  )}
                </Button>
              </div>
            </div>
          </main>
        </Panel>

        <PanelResizeHandle className="w-1 bg-white/[0.08] transition-colors hover:bg-violet-500/50" />

        <Panel defaultSize={42} minSize={28}>
          <ImageResultsPanel
            generatedAt={generatedAt}
            isClearing={isClearing}
            isGenerating={isGenerating}
            onClear={() => void handleClearResults()}
            results={resultItems}
          />
        </Panel>
      </PanelGroup>

    </div>
  );
}
