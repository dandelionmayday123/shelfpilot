import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import { getHomeRecentProjects } from "@/lib/home/recent-projects";
import type { HomeRecentProjectItem } from "@/lib/home/recent-project-types";

export type HomeRecentProjectsResponse = {
  projects: HomeRecentProjectItem[];
};

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await getHomeRecentProjects(session.user.id);
  return NextResponse.json({ projects } satisfies HomeRecentProjectsResponse);
}
