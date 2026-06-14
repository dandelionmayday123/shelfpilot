import "server-only";

import { prisma } from "@/lib/db";

export type CompanyMemberDTO = {
  id: string;
  email: string;
  role: "owner" | "admin" | "member";
  usage: number;
  creditLimit: number | null;
  createdAt: string;
};

/** Loads members and per-user usage for a company. */
export async function loadCompanyMemberDTOs(
  companyId: string,
): Promise<CompanyMemberDTO[]> {
  const members = await prisma.user.findMany({
    where: { companyId },
    select: {
      id: true,
      email: true,
      companyRole: true,
      companyCreditLimit: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const usageRows = await prisma.usageLedger.groupBy({
    by: ["userId"],
    where: { companyId, status: "committed" },
    _sum: { cost: true },
  });
  const usageByUser = new Map(
    usageRows.map((r) => [r.userId, r._sum.cost ?? 0]),
  );

  return members.map((m) => ({
    id: m.id,
    email: m.email,
    role: m.companyRole,
    usage: usageByUser.get(m.id) ?? 0,
    creditLimit: m.companyCreditLimit,
    createdAt: m.createdAt.toISOString(),
  }));
}
