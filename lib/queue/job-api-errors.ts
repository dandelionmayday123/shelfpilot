import { Prisma } from "@prisma/client";

export function jobApiErrorResponse(error: unknown): {
  error: string;
  status: number;
} {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2021") {
      return {
        error: "database_not_ready",
        status: 503,
      };
    }
  }
  console.error("[queue/jobs]", error);
  return { error: "internal_error", status: 500 };
}
