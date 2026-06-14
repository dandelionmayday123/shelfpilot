"use client";

import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/queue/empty-state";
import { useTranslation } from "@/lib/i18n/provider";
import type { ImagePlanListItemDTO } from "@/lib/image-plans/image-plan-types";
import { fetcher } from "@/lib/utils";
import { ImagePlanStateBadge } from "./image-plan-state-badge";

type JobsResponse = { jobs: ImagePlanListItemDTO[] };

export function ImagePlansShell() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { status } = useSession();
  const swrKey = status === "authenticated" ? "/api/image-plans" : null;
  const { data, isLoading } = useSWR<JobsResponse>(swrKey, fetcher, {
    revalidateOnFocus: false,
  });

  const jobs = data?.jobs ?? [];

  if (status === "loading" || isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
        {t("misc.loading")}
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t("imagePlans.loginRequired")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-lg">{t("imagePlans.title")}</h1>
          <p className="text-muted-foreground text-sm">
            {t("imagePlans.subtitle")}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/image-plans/new">{t("imagePlans.new")}</Link>
        </Button>
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          actionLabel={t("imagePlans.new")}
          description={t("imagePlans.empty.description")}
          onAction={() => router.push("/image-plans/new")}
          title={t("imagePlans.empty.title")}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-muted-foreground text-xs">
              <tr>
                <th className="px-4 py-2 font-medium">{t("imagePlans.table.title")}</th>
                <th className="px-4 py-2 font-medium">{t("imagePlans.table.state")}</th>
                <th className="px-4 py-2 font-medium">{t("imagePlans.table.images")}</th>
                <th className="px-4 py-2 font-medium">{t("imagePlans.table.updated")}</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr className="border-t hover:bg-muted/20" key={job.id}>
                  <td className="px-4 py-3">
                    <Link
                      className="font-medium hover:underline"
                      href={`/image-plans/${job.id}`}
                    >
                      {job.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <ImagePlanStateBadge state={job.state} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {job.referenceImageCount}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDistanceToNow(new Date(job.updatedAt), {
                      addSuffix: true,
                      locale: locale === "zh" ? zhCN : undefined,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
