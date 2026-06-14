import { getCurrentUserWithAccess } from "@/lib/auth";

export async function GET() {
  const { user, hasActivePlan } = await getCurrentUserWithAccess();

  if (!user) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  return Response.json({
    id: user.id,
    email: user.email,
    balance: user.balance,
    planId: user.planId,
    hasActivePlan,
    isBypassBilling: user.isBypassBilling,
    company: user.companyId
      ? { id: user.companyId, name: user.companyName }
      : null,
    companyRole: user.companyRole,
    platformRole: user.platformRole,
  });
}
