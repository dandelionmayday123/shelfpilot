import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireCompanyManager } from "@/lib/admin/guard";

const addSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member"]).default("member"),
});

const patchSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["admin", "member"]),
});

const deleteSchema = z.object({
  userId: z.string().min(1),
});

/** Add an existing user (by email) to the manager's company. */
export async function POST(request: Request) {
  const guard = await requireCompanyManager();
  if (!guard.ok) return guard.response;
  const { companyId } = guard.ctx;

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
    return Response.json(
      { error: "user_in_other_company" },
      { status: 409 },
    );
  }

  await prisma.user.update({
    where: { id: target.id },
    data: { companyId, companyRole: role },
  });

  return Response.json({ ok: true });
}

/** Change a member's role. Owner-only. Cannot target the owner. */
export async function PATCH(request: Request) {
  const guard = await requireCompanyManager();
  if (!guard.ok) return guard.response;
  const { companyId, role: actorRole } = guard.ctx;

  if (actorRole !== "owner") {
    return Response.json({ error: "owner_required" }, { status: 403 });
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { userId, role } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true, companyRole: true },
  });
  if (!target || target.companyId !== companyId) {
    return Response.json({ error: "member_not_found" }, { status: 404 });
  }
  if (target.companyRole === "owner") {
    return Response.json({ error: "cannot_modify_owner" }, { status: 403 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { companyRole: role },
  });

  return Response.json({ ok: true });
}

/** Remove a member from the company. Cannot remove the owner; admins can only
 *  remove plain members. */
export async function DELETE(request: Request) {
  const guard = await requireCompanyManager();
  if (!guard.ok) return guard.response;
  const { companyId, userId: actorId, role: actorRole } = guard.ctx;

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const { userId } = parsed.data;

  if (userId === actorId) {
    return Response.json({ error: "cannot_remove_self" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true, companyRole: true },
  });
  if (!target || target.companyId !== companyId) {
    return Response.json({ error: "member_not_found" }, { status: 404 });
  }
  if (target.companyRole === "owner") {
    return Response.json({ error: "cannot_remove_owner" }, { status: 403 });
  }
  if (actorRole === "admin" && target.companyRole === "admin") {
    return Response.json({ error: "owner_required" }, { status: 403 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { companyId: null, companyRole: "member" },
  });

  return Response.json({ ok: true });
}
