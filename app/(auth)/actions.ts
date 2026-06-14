"use server";

import { z } from "zod";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { signIn } from "./auth";

const authFormSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

function isNextRedirectError(error: unknown): boolean {
  return (
    error != null &&
    typeof error === "object" &&
    "digest" in error &&
    typeof (error as Record<string, unknown>).digest === "string" &&
    ((error as Record<string, unknown>).digest as string).includes("NEXT_REDIRECT")
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

export type LoginActionState = {
  status: "idle" | "in_progress" | "success" | "failed" | "invalid_data";
  errorCode?: "email_or_password_wrong" | "fill_required" | "login_failed";
};

const loginSchema = authFormSchema;

export const login = async (
  _: LoginActionState,
  formData: FormData
): Promise<LoginActionState> => {
  try {
    const validatedData = loginSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    await signIn("credentials", {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    return { status: "success" };
  } catch (error) {
    if (isNextRedirectError(error)) {
      return { status: "success" };
    }
    if (error instanceof z.ZodError) {
      const hasEmail = !!formData.get("email");
      const hasPassword = !!formData.get("password");
      const errorCode =
        !hasEmail || !hasPassword ? "fill_required" : "email_or_password_wrong";
      return { status: "invalid_data", errorCode };
    }

    return { status: "failed", errorCode: "email_or_password_wrong" };
  }
};

// ---------------------------------------------------------------------------
// Register
// ---------------------------------------------------------------------------

export type RegisterErrorCode =
  | "invalid_email"
  | "password_too_short"
  | "password_mismatch"
  | "email_exists"
  | "register_success_login_failed"
  | "register_failed";

export type RegisterActionState = {
  status:
    | "idle"
    | "in_progress"
    | "success"
    | "failed"
    | "user_exists"
    | "invalid_data"
    | "register_success_login_failed";
  errorCode?: RegisterErrorCode;
};

const registerSchema = authFormSchema.extend({
  confirmPassword: z.string(),
});

export const register = async (
  _: RegisterActionState,
  formData: FormData
): Promise<RegisterActionState> => {
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (password !== confirmPassword) {
    return { status: "invalid_data", errorCode: "password_mismatch" };
  }

  try {
    const validatedData = registerSchema.parse({
      email: formData.get("email"),
      password,
      confirmPassword,
    });

    const { email } = validatedData;

    console.log("[register-server] validated, checking existing user", email);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log("[register-server] email exists", email);
      return { status: "user_exists", errorCode: "email_exists" };
    }

    console.log("[register-server] before transaction");

    const user = await prisma.$transaction(async (tx) => {
      console.log("[register-server] tx: creating user");
      const newUser = await tx.user.create({
        data: {
          email,
          passwordHash: hashPassword(password),
        },
      });
      console.log("[register-server] tx: user created", newUser.id);

      console.log("[register-server] tx: finding trial plan");
      const plan = await tx.plan.findUnique({
        where: { code: "trial_1d" },
      });
      if (!plan) {
        throw new Error("trial_1d plan not found. Run: pnpm db:seed");
      }
      console.log("[register-server] tx: trial plan found", plan.id);

      const now = new Date();
      const endsAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      console.log("[register-server] tx: creating userPlan");
      await tx.userPlan.create({
        data: {
          userId: newUser.id,
          planId: plan.id,
          status: "active",
          startsAt: now,
          endsAt,
          source: "signup_trial",
        },
      });
      console.log("[register-server] tx: userPlan created");

      return newUser;
    });

    console.log("[register-server] transaction committed, user:", user.id);

    // Auto sign-in — separate try/catch so registration is never lost
    try {
      console.log("[register-server] auto sign-in start");
      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      console.log("[register-server] auto sign-in done");
    } catch (signInErr: unknown) {
      if (isNextRedirectError(signInErr)) {
        console.log("[register-server] auto sign-in redirected (success)");
        return { status: "success" };
      }
      console.error("[register-server] auto sign-in failed", signInErr);
      return {
        status: "register_success_login_failed",
        errorCode: "register_success_login_failed",
      };
    }

    console.log("[register-server] returning success");
    return { status: "success" };
  } catch (error) {
    if (isNextRedirectError(error)) {
      return { status: "success" };
    }
    if (error instanceof z.ZodError) {
      const issues = error.flatten();
      const emailErr = issues.fieldErrors.email?.[0];
      const passwordErr = issues.fieldErrors.password?.[0];
      const code: RegisterErrorCode = emailErr
        ? "invalid_email"
        : passwordErr
          ? "password_too_short"
          : "invalid_email";
      return { status: "invalid_data", errorCode: code };
    }

    console.error("[register-server] error", error);
    return { status: "failed", errorCode: "register_failed" };
  }
};
