"use client";

import { PencilIcon } from "lucide-react";
import {
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renameStudioSession } from "@/lib/image-studio/studio-client";
import {
  deriveStudioDisplayTitle,
  MAX_DERIVED_TITLE_LENGTH,
  normalizeDerivedTitle,
  type StudioTitleAsset,
} from "@/lib/image-studio/studio-title-utils";
import { useTranslation } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

type StudioSessionTitleProps = {
  sessionId: string;
  initialDbTitle: string;
  assets: StudioTitleAsset[];
};

export function StudioSessionTitle({
  sessionId,
  initialDbTitle,
  assets,
}: StudioSessionTitleProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dbTitle, setDbTitle] = useState(initialDbTitle);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDbTitle(initialDbTitle);
  }, [initialDbTitle]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const derivedTitle = deriveStudioDisplayTitle(dbTitle, assets);
  const displayTitle = derivedTitle ?? t("studio.list.untitled");

  const startEditing = () => {
    setDraft(derivedTitle ?? "");
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraft("");
    setEditing(false);
  };

  const saveTitle = async () => {
    const normalized = normalizeDerivedTitle(draft);
    if (!normalized) {
      toast.error(t("studio.rename.empty"));
      return;
    }

    const currentDerived = deriveStudioDisplayTitle(dbTitle, assets) ?? "";
    if (normalized === currentDerived) {
      cancelEditing();
      return;
    }

    setSaving(true);
    try {
      const { title } = await renameStudioSession(sessionId, normalized);
      setDbTitle(title);
      toast.success(t("studio.rename.success"));
      cancelEditing();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("studio.rename.failed")
      );
    } finally {
      setSaving(false);
    }
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      if (event.nativeEvent.isComposing) {
        return;
      }
      event.preventDefault();
      void saveTitle();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      cancelEditing();
    }
  };

  if (editing) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Input
          ref={inputRef}
          className="h-9 min-w-0 flex-1 font-bold text-base text-white"
          disabled={saving}
          maxLength={MAX_DERIVED_TITLE_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onInputKeyDown}
          placeholder={t("studio.rename.placeholder")}
          value={draft}
        />
        <Button
          disabled={saving}
          onClick={() => void saveTitle()}
          size="sm"
          type="button"
          variant="outline"
        >
          {saving ? t("studio.rename.saving") : t("studio.rename.save")}
        </Button>
        <Button
          disabled={saving}
          onClick={cancelEditing}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t("studio.rename.cancel")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <h1
        className={cn(
          "truncate font-bold text-[22px] text-white tracking-tight",
          !derivedTitle && "text-zinc-400"
        )}
        title={displayTitle}
      >
        {displayTitle}
      </h1>
      <Button
        aria-label={t("studio.rename.edit")}
        className="shrink-0"
        onClick={startEditing}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <PencilIcon className="h-4 w-4" />
      </Button>
    </div>
  );
}
