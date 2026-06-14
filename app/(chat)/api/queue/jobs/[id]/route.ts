import { NextResponse } from "next/server";
import { mapJobDTO } from "@/lib/queue/job-mapper";
import {
  JOB_KEYWORDS_MAX,
  JOB_PRODUCT_INFO_MAX,
  JOB_REVIEW_NOTES_MAX,
  JOB_TITLE_MAX,
} from "@/lib/queue/job-limits";
import {
  deleteJobForUser,
  getJobByIdForUser,
  updateJobFields,
} from "@/lib/queue/job-repository";
import { requireSessionUserId } from "@/lib/queue/job-service";
import {
  coerceGenerationConstraints,
  type StageData,
  type UpdateJobFieldsInput,
} from "@/lib/queue/job-types";
import {
  normalizeCompetitorRefs,
  parseOutputLanguage,
} from "@/lib/queue/workflow-context";
import { parseMarketplace } from "@/lib/queue/marketplaces";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const row = await getJobByIdForUser(authd.userId, id);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ job: mapJobDTO(row) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getJobByIdForUser(authd.userId, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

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
  const dto = mapJobDTO(existing);

  const patch: UpdateJobFieldsInput = {};
  let nextStageData: StageData | undefined;
  if (typeof b.title === "string") {
    const v = b.title.trim();
    if (!v || v.length > JOB_TITLE_MAX) {
      return NextResponse.json({ error: "invalid title" }, { status: 400 });
    }
    patch.title = v;
  }
  if (typeof b.marketplace === "string") {
    patch.marketplace = parseMarketplace(b.marketplace);
  }
  if (typeof b.productInfo === "string") {
    if (b.productInfo.length > JOB_PRODUCT_INFO_MAX) {
      return NextResponse.json({ error: "productInfo too long" }, {
        status: 400,
      });
    }
    patch.productInfo = b.productInfo;
  }
  if (typeof b.keywords === "string") {
    if (b.keywords.length > JOB_KEYWORDS_MAX) {
      return NextResponse.json({ error: "keywords too long" }, { status: 400 });
    }
    patch.keywords = b.keywords;
  }
  if (typeof b.reviewNotes === "string") {
    if (b.reviewNotes.length > JOB_REVIEW_NOTES_MAX) {
      return NextResponse.json({ error: "reviewNotes too long" }, {
        status: 400,
      });
    }
    patch.reviewNotes = b.reviewNotes;
  }
  if ("outputLanguage" in b) {
    nextStageData = {
      ...(nextStageData ?? dto.stageData),
      outputLanguage: parseOutputLanguage(b.outputLanguage),
    };
  }
  if ("competitorRefs" in b) {
    nextStageData = {
      ...(nextStageData ?? dto.stageData),
      competitorRefs: normalizeCompetitorRefs(b.competitorRefs) ?? [],
    };
  }
  // `generationConstraints` is only editable while the job is in draft.
  // Other states drop the patch silently — the constraints become immutable
  // once the user has clicked "Generate listing".
  if ("generationConstraints" in b && dto.state === "draft") {
    const parsed = coerceGenerationConstraints(b.generationConstraints);
    nextStageData = {
      ...(nextStageData ?? dto.stageData),
      ...(parsed ? { generationConstraints: parsed } : {}),
    };
    if (!parsed) {
      // Explicit null/empty clears the field.
      const { generationConstraints: _drop, ...rest } =
        nextStageData;
      void _drop;
      nextStageData = rest;
    }
  }
  if (nextStageData) {
    patch.stageData = nextStageData;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "no editable fields" }, { status: 400 });
  }

  await updateJobFields(authd.userId, id, patch);
  const fresh = await getJobByIdForUser(authd.userId, id);
  if (!fresh) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ job: mapJobDTO(fresh) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authd = await requireSessionUserId();
  if (!authd.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const result = await deleteJobForUser(authd.userId, id);
  if (result.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
