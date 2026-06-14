import { NextResponse } from "next/server";
import { jobApiErrorResponse } from "@/lib/queue/job-api-errors";
import { requireSessionUserId, retryJobAsNew } from "@/lib/queue/job-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const result = await retryJobAsNew(authd.userId, authd.actor, id);

    if (!result.ok) {
      if (result.error.code === "NOT_FOUND") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json(
        { error: "job_not_retryable", state: result.error.state },
        { status: 409 }
      );
    }

    return NextResponse.json({ job: result.job }, { status: 201 });
  } catch (error) {
    const { error: message, status } = jobApiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
