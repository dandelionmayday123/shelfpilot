"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  HomeRecentProjectItem,
  HomeRecentProjectStudio,
} from "@/lib/home/recent-project-types";
import { cn } from "@/lib/utils";
import {
  formatChatRelativeTime,
  type HomeRecentProjectsResponse,
  homeJsonFetcher,
  isHomeUnauthorized,
} from "./home-api";
import {
  homeProjectBadgeClass,
  homeProjectThumbClass,
  homeProjectTimeClass,
  homeProjectTitleClass,
  homeSectionTitleClass,
  homeSurfaceCardClass,
} from "./home-styles";

const STUDIO_ORDER: HomeRecentProjectStudio[] = ["image", "copy", "imagePlan"];

const STUDIO_LABELS: Record<HomeRecentProjectStudio, string> = {
  image: "图片工作室",
  copy: "文案工作室",
  imagePlan: "图需工作室",
};

const STUDIO_BADGE_STYLES: Record<HomeRecentProjectStudio, string> = {
  image: "bg-emerald-500/15 text-emerald-400",
  copy: "bg-sky-500/15 text-sky-400",
  imagePlan: "bg-amber-500/15 text-amber-400",
};

/** Matches `home-recent-row` (2/3 width) × project grid (1 / 2 / 3 columns). */
const PROJECT_COVER_SIZES =
  "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 22vw";

function isNextImageSrc(src: string): boolean {
  return src.startsWith("/") || src.startsWith("https://");
}

function ProjectCoverImage({
  priority,
  src,
}: {
  priority: boolean;
  src: string;
}) {
  if (!isNextImageSrc(src)) {
    return (
      // biome-ignore lint/performance/noImgElement: legacy relative asset URLs
      <img
        alt=""
        className="absolute inset-0 size-full object-cover"
        loading={priority ? "eager" : "lazy"}
        src={src}
      />
    );
  }

  return (
    <Image
      alt=""
      className="object-cover"
      fill
      loading={priority ? undefined : "lazy"}
      priority={priority}
      sizes={PROJECT_COVER_SIZES}
      src={src}
    />
  );
}

function RecentProjectsSkeleton() {
  return (
    <>
      {STUDIO_ORDER.map((studio) => (
        <article
          className={cn(homeSurfaceCardClass, "overflow-hidden")}
          key={studio}
        >
          <Skeleton
            className={cn(homeProjectThumbClass, "rounded-none bg-zinc-800")}
          />
          <div className="space-y-3 p-4 pt-3.5">
            <Skeleton className="h-5 w-20 bg-zinc-800" />
            <Skeleton className="h-5 w-full bg-zinc-800" />
            <Skeleton className="h-4 w-24 bg-zinc-800" />
          </div>
        </article>
      ))}
    </>
  );
}

function ProjectCard({
  priority,
  project,
  onClick,
}: {
  priority: boolean;
  project: HomeRecentProjectItem;
  onClick: () => void;
}) {
  const title = project.empty ? "暂无项目" : (project.title ?? "未命名");

  return (
    <button
      className={cn(
        homeSurfaceCardClass,
        "overflow-hidden text-left transition-colors hover:border-white/[0.12]"
      )}
      onClick={onClick}
      type="button"
    >
      <div
        className={cn(
          homeProjectThumbClass,
          "relative overflow-hidden bg-[#16161c]"
        )}
      >
        <ProjectCoverImage priority={priority} src={project.coverUrl} />
      </div>
      <div className="p-4 pt-3.5">
        <span
          className={cn(
            homeProjectBadgeClass,
            STUDIO_BADGE_STYLES[project.studio]
          )}
        >
          {STUDIO_LABELS[project.studio]}
        </span>
        <h3 className={cn(homeProjectTitleClass, "mt-3")}>{title}</h3>
        <p className={homeProjectTimeClass}>
          {project.updatedAt ? formatChatRelativeTime(project.updatedAt) : "—"}
        </p>
      </div>
    </button>
  );
}

export function HomeRecentProjects() {
  const router = useRouter();
  const { data, error, isLoading } = useSWR<HomeRecentProjectsResponse>(
    "/api/home/recent-projects",
    homeJsonFetcher
  );

  const unauthorized = isHomeUnauthorized(error);
  const hasError = !unauthorized && Boolean(error);
  const projects = data?.projects ?? [];

  let gridContent: ReactNode;

  if (isLoading) {
    gridContent = <RecentProjectsSkeleton />;
  } else if (unauthorized) {
    gridContent = (
      <p className="col-span-full py-10 text-center text-[14px] text-zinc-500">
        登录后查看最近项目
      </p>
    );
  } else if (hasError) {
    gridContent = (
      <p className="col-span-full py-10 text-center text-[14px] text-zinc-500">
        最近项目加载失败
      </p>
    );
  } else {
    gridContent = projects.map((project, index) => (
      <ProjectCard
        key={project.studio}
        onClick={() => router.push(project.href)}
        priority={index === 0}
        project={project}
      />
    ));
  }

  return (
    <section className="flex h-full flex-col lg:col-span-2">
      <div className="mb-4">
        <h2 className={homeSectionTitleClass}>最近项目</h2>
      </div>
      <div className="grid flex-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gridContent}
      </div>
    </section>
  );
}
