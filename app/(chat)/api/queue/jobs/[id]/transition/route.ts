import { NextResponse } from "next/server";
import {
  applyTransition,
  requireSessionUserId,
} from "@/lib/queue/job-service";
import {
  DEFAULT_GENERATION_TARGETS,
  parseGenerationTargets,
} from "@/lib/queue/job-types";

export const maxDuration = 180;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  const event = typeof b.event === "string" ? b.event : "";
  if (!event) {
    return NextResponse.json({ error: "event is required" }, { status: 400 });
  }

  let generationTargets = DEFAULT_GENERATION_TARGETS;
  if ("generationTargets" in b) {
    const parsed = parseGenerationTargets(b.generationTargets);
    if (!parsed) {
      return NextResponse.json(
        { error: "generationTargets must enable listing and/or searchTerms" },
        { status: 400 }
      );
    }
    generationTargets = parsed;
  }

  const result = await applyTransition(
    authd.userId,
    authd.actor,
    id,
    event,
    generationTargets
  );
  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (result.error.code === "INVALID_EVENT") {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    if (result.error.code === "INVALID_TRANSITION") {
      return NextResponse.json(
        {
          error: "Invalid transition",
          from: result.error.from,
          event: result.error.event,
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ job: result.job });
}
