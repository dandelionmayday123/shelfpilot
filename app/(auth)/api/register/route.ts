import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { signIn } from "@/app/(auth)/auth";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/** Error codes returned to frontend for user-friendly mapping */
export type RegisterErrorCode =
  | "invalid_email"
  | "password_too_short"
  | "email_exists"
  | "register_success_login_failed"
  | "register_failed";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_request", code: "invalid_email" as RegisterErrorCode },
      { status: 400 },
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.flatten();
    const emailErr = issues.fieldErrors.email?.[0];
    const passwordErr = issues.fieldErrors.password?.[0];
    const code: RegisterErrorCode = emailErr
      ? "invalid_email"
      : passwordErr
        ? "password_too_short"
        : "invalid_email";
    return NextResponse.json({ error: "validation_failed", code }, { status: 400 });
  }

  const { email, password } = parsed.data;

  const existing = await prisma.user.findUnique({
    where: { email },
  });
  if (existing) {
    return NextResponse.json(
      { error: "email_exists", code: "email_exists" as RegisterErrorCode },
      { status: 409 },
    );
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const ownerEmail = process.env.OWNER_EMAIL;
      const newUser = await tx.user.create({
        data: {
          email,
          passwordHash: hashPassword(password),
          // Centralized owner bootstrap: set bypass flag once at creation time
          isBypassBilling: ownerEmail ? email === ownerEmail : false,
        },
      });

      const plan = await tx.plan.findUnique({
        where: { code: "trial_1d" },
      });
      if (!plan) {
        throw new Error("trial_1d plan not found. Run: pnpm db:seed");
      }

      const now = new Date();
      const endsAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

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

      return newUser;
    });

    const signInResult = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (signInResult?.error) {
      return NextResponse.json(
        {
          error: "register_success_login_failed",
          code: "register_success_login_failed" as RegisterErrorCode,
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    console.error("[register] error", err);
    if (err instanceof Error && err.message.includes("trial_1d")) {
      return NextResponse.json(
        {
          error: "register_failed",
          code: "register_failed" as RegisterErrorCode,
        },
        { status: 500 },
      );
    }
    return NextResponse.json(
      {
        error: "register_failed",
        code: "register_failed" as RegisterErrorCode,
      },
      { status: 500 },
    );
  }
}
