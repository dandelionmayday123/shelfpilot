import { prisma } from "@/lib/db";
import { loadCompanyMemberDTOs } from "@/lib/admin/company-member-dto";
import { requireCompanyManager } from "@/lib/admin/guard";

export interface AdminMember {
  id: string;
  email: string;
  role: "owner" | "admin" | "member";
  usage: number;
  /** Per-member spend cap (CNY) within the shared pool; null = no cap. */
  creditLimit: number | null;
  createdAt: string;
}

export interface AdminCompanyOverview {
  id: string;
  name: string;
  sharedCredits: number;
  memberCount: number;
  totalUsage: number;
  viewerRole: "owner" | "admin";
  members: AdminMember[];
}

export async function GET() {
  const guard = await requireCompanyManager();
  if (!guard.ok) return guard.response;

  const { companyId, role } = guard.ctx;

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true, balance: true },
  });
  if (!company) {
    return Response.json({ error: "Company not found" }, { status: 404 });
  }

  const memberDtos: AdminMember[] = await loadCompanyMemberDTOs(companyId);

  const overview: AdminCompanyOverview = {
    id: company.id,
    name: company.name,
    sharedCredits: company.balance,
    memberCount: memberDtos.length,
    totalUsage: memberDtos.reduce((sum, m) => sum + m.usage, 0),
    viewerRole: role as "owner" | "admin",
    members: memberDtos,
  };

  return Response.json(overview);
}
