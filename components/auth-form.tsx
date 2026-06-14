"use client";

import Form from "next/form";

import { useTranslation } from "@/lib/i18n/provider";
import { PasswordInput } from "./password-input";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function AuthForm({
  action,
  children,
  defaultEmail = "",
  showConfirmPassword = false,
  showPasswordRule = false,
  onFormChange,
  onSubmit,
}: {
  action: NonNullable<
    string | ((formData: FormData) => void | Promise<void>) | undefined
  >;
  children: React.ReactNode;
  defaultEmail?: string;
  showConfirmPassword?: boolean;
  showPasswordRule?: boolean;
  onFormChange?: () => void;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useTranslation();

  return (
    <Form
      action={action}
      className="flex flex-col gap-4 px-4 sm:px-16"
      onInput={onFormChange}
      onSubmit={onSubmit}
    >
      <div className="flex flex-col gap-2">
        <Label
          className="font-normal text-zinc-600 dark:text-zinc-400"
          htmlFor="email"
        >
          {t("auth.email")}
        </Label>

        <Input
          autoComplete="email"
          autoFocus
          className="bg-muted text-md md:text-sm"
          defaultValue={defaultEmail}
          id="email"
          name="email"
          placeholder="user@acme.com"
          required
          type="email"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label
          className="font-normal text-zinc-600 dark:text-zinc-400"
          htmlFor="password"
        >
          {t("auth.password")}
        </Label>

        <PasswordInput
          ariaLabelHide={t("auth.hidePassword")}
          ariaLabelShow={t("auth.showPassword")}
          autoComplete={showConfirmPassword ? "new-password" : "current-password"}
          className="bg-muted text-md md:text-sm"
          id="password"
          name="password"
          required
        />

        {showPasswordRule && (
          <p className="text-muted-foreground text-sm">
            {t("auth.passwordRule")}
          </p>
        )}
      </div>

      {showConfirmPassword && (
        <div className="flex flex-col gap-2">
          <Label
            className="font-normal text-zinc-600 dark:text-zinc-400"
            htmlFor="confirmPassword"
          >
            {t("auth.confirmPassword")}
          </Label>

          <PasswordInput
            ariaLabelHide={t("auth.hidePassword")}
            ariaLabelShow={t("auth.showPassword")}
            autoComplete="new-password"
            className="bg-muted text-md md:text-sm"
            id="confirmPassword"
            name="confirmPassword"
            required
          />

          <p className="text-muted-foreground text-sm">
            {t("auth.confirmPasswordHint")}
          </p>
        </div>
      )}

      {children}
    </Form>
  );
}
