import "server-only";

import type { CompanyRole, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

type Tx = Prisma.TransactionClient;

/** Demotes any existing owner in the company to admin before assigning a new owner. */
async function demoteExistingOwners(
  tx: Tx,
  companyId: string,
  exceptUserId?: string,
) {
  await tx.user.updateMany({
    where: {
      companyId,
      companyRole: "owner",
      ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
    },
    data: { companyRole: "admin" },
  });
}

export async function assignUserToCompany(
  companyId: string,
  userId: string,
  role: CompanyRole,
) {
  await prisma.$transaction(async (tx) => {
    if (role === "owner") {
      await demoteExistingOwners(tx, companyId, userId);
    }
    await tx.user.update({
      where: { id: userId },
      data: { companyId, companyRole: role },
    });
  });
}

export async function updateCompanyMemberRole(
  companyId: string,
  userId: string,
  role: CompanyRole,
) {
  await prisma.$transaction(async (tx) => {
    if (role === "owner") {
      await demoteExistingOwners(tx, companyId, userId);
    }
    await tx.user.update({
      where: { id: userId },
      data: { companyRole: role },
    });
  });
}

export async function removeUserFromCompany(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { companyId: null, companyRole: "member", companyCreditLimit: null },
  });
}
