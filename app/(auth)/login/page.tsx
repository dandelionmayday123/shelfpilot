"use client";

import Link from "next/link";
import { useActionState, useEffect, useCallback, useState } from "react";

import { AuthForm } from "@/components/auth-form";
import { AuthNavLinks } from "@/components/auth-nav-links";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SubmitButton } from "@/components/submit-button";
import type { TranslationKey } from "@/lib/i18n/zh";
import { useTranslation } from "@/lib/i18n/provider";
import { type LoginActionState, login } from "../actions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(formData: FormData): { valid: boolean; error: string | null } {
  const email = (formData.get("email") as string)?.trim() ?? "";
  const password = (formData.get("password") as string) ?? "";
  if (!email) return { valid: false, error: "fill_required" };
  if (!EMAIL_RE.test(email)) return { valid: false, error: "email_invalid" };
  if (!password) return { valid: false, error: "fill_required" };
  return { valid: true, error: null };
}

function getLoginErrorMessage(
  state: LoginActionState,
  t: (key: TranslationKey) => string
): string | null {
  if (state.status === "failed" || state.status === "invalid_data") {
    const code = state.errorCode;
    if (code === "fill_required") return t("auth.fillEmailAndPassword");
    if (code === "email_or_password_wrong") return t("auth.emailOrPasswordWrong");
    if (code === "login_failed") return t("auth.loginFailed");
    return t("auth.emailOrPasswordWrong");
  }
  return null;
}

function getLoginValidationMessage(
  error: string,
  t: (key: TranslationKey) => string
): string {
  if (error === "fill_required") return t("auth.fillEmailAndPassword");
  if (error === "email_invalid") return t("auth.emailInvalid");
  return t("auth.fillEmailAndPassword");
}

export default function Page() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [isSuccessful, setIsSuccessful] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [state, formAction] = useActionState<LoginActionState, FormData>(
    login,
    { status: "idle" }
  );

  const clearFormError = useCallback(() => setFormError(null), []);

  useEffect(() => {
    if (state.status === "success") {
      setIsSuccessful(true);
      window.location.href = "/";
    } else if (state.status === "failed" || state.status === "invalid_data") {
      setFormError(getLoginErrorMessage(state, t));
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
      const { valid, error } = validateLogin(formData);
      if (!valid) {
        e.preventDefault();
        setFormError(getLoginValidationMessage(error!, t));
        return;
      }
      setFormError(null);
    },
    [t]
  );

  const displayError = formError;

  return (
    <div className="relative flex h-dvh w-screen items-start justify-center bg-background pt-12 md:items-center md:pt-0">
      <AuthNavLinks variant="login" />

      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <div className="flex w-full max-w-md flex-col gap-12 overflow-hidden rounded-2xl">
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center sm:px-16">
          <h3 className="font-semibold text-xl dark:text-zinc-50">
            {t("auth.signInTitle")}
          </h3>
          <p className="text-gray-500 text-sm dark:text-zinc-400">
            {t("auth.signInDesc")}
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
          >
            <SubmitButton isSuccessful={isSuccessful}>
              {t("auth.signIn")}
            </SubmitButton>
            <p className="mt-4 text-center text-gray-600 text-sm dark:text-zinc-400">
              {t("auth.noAccount")}
              <Link
                className="font-semibold text-gray-800 hover:underline dark:text-zinc-200"
                href="/register"
              >
                {t("auth.signUpLink")}
              </Link>
              {t("auth.signUpFree")}
            </p>
          </AuthForm>
        </div>
      </div>
    </div>
  );
}
