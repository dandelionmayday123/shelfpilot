"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useState } from "react";

import { AuthForm } from "@/components/auth-form";
import { AuthNavLinks } from "@/components/auth-nav-links";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SubmitButton } from "@/components/submit-button";
import type { TranslationKey } from "@/lib/i18n/zh";
import { useTranslation } from "@/lib/i18n/provider";
import type { RegisterActionState, RegisterErrorCode } from "../actions";
import { register } from "../actions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RegisterValidationError =
  | "invalid_email"
  | "password_too_short"
  | "confirm_empty"
  | "password_mismatch";

function validateRegister(
  formData: FormData
): { valid: boolean; error: RegisterValidationError | null } {
  const email = (formData.get("email") as string)?.trim() ?? "";
  const password = (formData.get("password") as string) ?? "";
  const confirmPassword = (formData.get("confirmPassword") as string) ?? "";
  if (!email) return { valid: false, error: "invalid_email" };
  if (!EMAIL_RE.test(email)) return { valid: false, error: "invalid_email" };
  if (password.length < 8) return { valid: false, error: "password_too_short" };
  if (!confirmPassword) return { valid: false, error: "confirm_empty" };
  if (password !== confirmPassword) return { valid: false, error: "password_mismatch" };
  return { valid: true, error: null };
}

function getRegisterErrorMessage(
  state: RegisterActionState,
  t: (key: TranslationKey) => string
): string | null {
  if (
    state.status === "failed" ||
    state.status === "invalid_data" ||
    state.status === "user_exists" ||
    state.status === "register_success_login_failed"
  ) {
    const code = state.errorCode as RegisterErrorCode | undefined;
    if (code === "invalid_email") return t("auth.emailInvalid");
    if (code === "password_too_short") return t("auth.passwordTooShort");
    if (code === "password_mismatch") return t("auth.passwordMismatch");
    if (code === "email_exists") return t("auth.accountExists");
    if (code === "register_success_login_failed")
      return t("auth.registerSuccessLoginFailed");
    if (code === "register_failed") return t("auth.createFailed");
    if (state.status === "user_exists") return t("auth.accountExists");
    if (state.status === "register_success_login_failed")
      return t("auth.registerSuccessLoginFailed");
    return t("auth.createFailed");
  }
  return null;
}

function getRegisterValidationMessage(
  error: RegisterValidationError,
  t: (key: TranslationKey) => string
): string {
  if (error === "invalid_email") return t("auth.emailInvalid");
  if (error === "password_too_short") return t("auth.passwordTooShort");
  if (error === "confirm_empty") return t("auth.confirmPasswordRequired");
  if (error === "password_mismatch") return t("auth.passwordMismatch");
  return t("auth.validationFailed");
}

export default function Page() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [isSuccessful, setIsSuccessful] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [state, formAction] = useActionState<RegisterActionState, FormData>(
    register,
    { status: "idle" }
  );

  const clearFormError = useCallback(() => setFormError(null), []);

  useEffect(() => {
    if (state.status === "success") {
      setIsSuccessful(true);
      window.location.href = "/";
    } else if (
      state.status === "failed" ||
      state.status === "invalid_data" ||
      state.status === "user_exists" ||
      state.status === "register_success_login_failed"
    ) {
      setFormError(getRegisterErrorMessage(state, t));
    }
  }, [state.status, state.errorCode, t]);

  const handleSubmit = useCallback(
    (formData: FormData) => {
      setEmail(formData.get("email") as string);
      formAction(formData);
    },
    [formAction]
  );

  const handleFormSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      const form = e.currentTarget;
      const formData = new FormData(form);
      const { valid, error } = validateRegister(formData);
      if (!valid) {
        e.preventDefault();
        setFormError(getRegisterValidationMessage(error!, t));
        return;
      }
      setFormError(null);
    },
    [t]
  );

  const displayError = formError;

  return (
    <div className="relative flex h-dvh w-screen items-start justify-center bg-background pt-12 md:items-center md:pt-0">
      <AuthNavLinks variant="register" />

      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <div className="flex w-full max-w-md flex-col gap-12 overflow-hidden rounded-2xl">
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center sm:px-16">
          <h3 className="font-semibold text-xl dark:text-zinc-50">
            {t("auth.signUpTitle")}
          </h3>
          <p className="text-gray-500 text-sm dark:text-zinc-400">
            {t("auth.signUpDesc")}
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {displayError && (
            <div
              className="mx-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 sm:mx-16"
              role="alert"
            >
              {displayError}
            </div>
          )}

          <AuthForm
            action={handleSubmit}
            defaultEmail={email}
            onFormChange={clearFormError}
            onSubmit={handleFormSubmit}
            showConfirmPassword
            showPasswordRule
          >
            <SubmitButton isSuccessful={isSuccessful}>
              {t("auth.signUp")}
            </SubmitButton>
            <p className="mt-4 text-center text-gray-600 text-sm dark:text-zinc-400">
              {t("auth.hasAccount")}
              <Link
                className="font-semibold text-gray-800 hover:underline dark:text-zinc-200"
                href="/login"
              >
                {t("auth.signInLink")}
              </Link>
              {t("auth.signInInstead")}
            </p>
          </AuthForm>
        </div>
      </div>
    </div>
  );
}
