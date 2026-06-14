"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorLogo,
  ModelSelectorName,
  ModelSelectorTrigger,
} from "@/components/ai-elements/model-selector";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/provider";
import type { AppModel } from "@/lib/models/types";
import { borderBaseClass } from "@/lib/design/class-bundles";
import { cn } from "@/lib/utils";

export function ImageStudioModelSelector({
  options,
  selectedModelId,
  onModelChange,
  disabled,
  className,
}: {
  options: AppModel[];
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected =
    options.find((model) => model.id === selectedModelId) ?? options[0];
  const provider = selected?.id.split("/")[0] ?? "openrouter";

  if (!selected) {
    return null;
  }

  return (
    <ModelSelector onOpenChange={setOpen} open={open}>
      <ModelSelectorTrigger asChild>
        <Button
          className={cn(
            "h-8 max-w-[220px] shrink-0 justify-between gap-1.5 px-2 text-[13px] text-zinc-300",
            borderBaseClass,
            className,
          )}
          disabled={disabled}
          type="button"
          variant="outline"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <ModelSelectorLogo provider={provider} />
            <ModelSelectorName className="text-[13px]">
              {selected.label}
            </ModelSelectorName>
          </span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-zinc-500" />
        </Button>
      </ModelSelectorTrigger>
      <ModelSelectorContent title={t("studio.chat.modelSelectTitle")}>
        <ModelSelectorInput placeholder={t("input.searchModels")} />
        <ModelSelectorList>
          {options.map((model) => {
            const logoProvider = model.id.split("/")[0];
            return (
              <ModelSelectorItem
                key={model.id}
                onSelect={() => {
                  onModelChange(model.id);
                  setOpen(false);
                }}
                value={model.id}
              >
                <ModelSelectorLogo provider={logoProvider} />
                <ModelSelectorName>{model.label}</ModelSelectorName>
                {model.id === selectedModelId ? (
                  <CheckIcon className="ml-auto size-4 shrink-0" />
                ) : null}
              </ModelSelectorItem>
            );
          })}
        </ModelSelectorList>
      </ModelSelectorContent>
    </ModelSelector>
  );
}
