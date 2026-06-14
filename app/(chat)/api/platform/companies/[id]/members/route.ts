import { z } from "zod";
import { prisma } from "@/lib/db";
import { loadCompanyMemberDTOs } from "@/lib/admin/company-member-dto";
import { requirePlatformAdmin } from "@/lib/admin/platform-guard";
import {
  assignUserToCompany,
  removeUserFromCompany,
  updateCompanyMemberRole,
} from "@/lib/admin/platform-company-members";

const addSchema = z.object({
  email: z.string().email(),
  role: z.enum(["owner", "admin", "member"]).default("member"),
});

const patchSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["owner", "admin", "member"]),
});

const deleteSchema = z.object({
  userId: z.string().min(1),
});

type RouteContext = { params: Promise<{ id: string }> };

async function requireCompany(companyId: string) {
  return prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true },
  });
}

/** List members for a company. Platform super-admin only. */
export async function GET(_request: Request, context: RouteContext) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const { id: companyId } = await context.params;
  const company = await requireCompany(companyId);
  if (!company) {
    return Response.json({ error: "company_not_found" }, { status: 404 });
  }

  const members = await loadCompanyMemberDTOs(companyId);
  return Response.json({
    company: { id: company.id, name: company.name },
    members,
  });
}

/** Add an existing user to a company, optionally as owner (transfers ownership). */
export async function POST(request: Request, context: RouteContext) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const { id: companyId } = await context.params;
  const company = await requireCompany(companyId);
  if (!company) {
    return Response.json({ error: "company_not_found" }, { status: 404 });
  }

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { email, role } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { email },
    select: { id: true, companyId: true },
  });
  if (!target) {
    return Response.json({ error: "user_not_found" }, { status: 404 });
  }
  if (target.companyId && target.companyId !== companyId) {
    return Response.json({ error: "user_in_other_company" }, { status: 409 });
  }

  await assignUserToCompany(companyId, target.id, role);
  return Response.json({ ok: true });
}

/** Change a member's role within a company. Platform admin may assign owner. */
export async function PATCH(request: Request, context: RouteContext) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const { id: companyId } = await context.params;
  const company = await requireCompany(companyId);
  if (!company) {
    return Response.json({ error: "company_not_found" }, { status: 404 });
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { userId, role } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  if (!target || target.companyId !== companyId) {
    return Response.json({ error: "member_not_found" }, { status: 404 });
  }

  await updateCompanyMemberRole(companyId, userId, role);
  return Response.json({ ok: true });
}

/** Remove a user from a company. Clears membership and per-member credit cap. */
export async function DELETE(request: Request, context: RouteContext) {
  const guard = await requirePlatformAdmin();
  if (!guard.ok) return guard.response;

  const { id: companyId } = await context.params;
  const company = await requireCompany(companyId);
  if (!company) {
    return Response.json({ error: "company_not_found" }, { status: 404 });
  }

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { userId } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  if (!target || target.companyId !== companyId) {
    return Response.json({ error: "member_not_found" }, { status: 404 });
  }

  await removeUserFromCompany(userId);
  return Response.json({ ok: true });
}
