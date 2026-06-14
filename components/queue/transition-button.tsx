"use client";

import { Button } from "@/components/ui/button";
import { primaryButtonClass } from "@/lib/design/class-bundles";
import { useTranslation } from "@/lib/i18n/provider";
import type { TranslationKey } from "@/lib/i18n/zh";
import type { TransitionDef } from "@/lib/queue/job-states";

export function TransitionButton({
  transition,
  disabled,
  pending,
  onClick,
}: {
  transition: TransitionDef;
  disabled?: boolean;
  pending?: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const variant =
    transition.intent === "primary"
      ? "default"
      : transition.intent === "danger"
        ? "destructive"
        : "outline";
  const label = transition.labelKey
    ? t(transition.labelKey as TranslationKey)
    : transition.label;
  return (
    <Button
      className={variant === "default" ? primaryButtonClass : undefined}
      disabled={disabled || pending}
      onClick={onClick}
      size="sm"
      type="button"
      variant={variant}
    >
      {pending ? t("misc.loading") : label}
    </Button>
  );
}
