import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PLANS = [
  { code: "trial_1d", name: "1-Day Trial", durationDays: 1, isTrial: true },
  { code: "basic", name: "Basic", durationDays: 30, isTrial: false },
  { code: "pro", name: "Pro", durationDays: 30, isTrial: false },
  // credit_500: one-time wallet top-up — no UserPlan is created on fulfillment
  { code: "credit_500", name: "Credit 500", durationDays: 0, isTrial: false },
] as const;

async function main() {
  for (const p of PLANS) {
    await prisma.plan.upsert({
      where: { code: p.code },
      create: {
        code: p.code,
        name: p.name,
        durationDays: p.durationDays,
        isTrial: p.isTrial,
      },
      update: {
        name: p.name,
        durationDays: p.durationDays,
        isTrial: p.isTrial,
      },
    });
    console.log(`upserted plan: ${p.code}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
