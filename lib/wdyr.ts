/// <reference types="@welldone-software/why-did-you-render" />

import React from "react";
import whyDidYouRender from "@welldone-software/why-did-you-render";
import { AppSidebar } from "@/components/app-sidebar";
import { HomeRecentChats } from "@/components/home/home-recent-chats";
import { HomeRecentProjects } from "@/components/home/home-recent-projects";
import { HomeStatsRow } from "@/components/home/home-stats-row";
import { ImageStudioWorkspace } from "@/components/image-studio/image-studio-workspace";
import { SidebarMainNav } from "@/components/sidebar-main-nav";
import {
  attachRenderAuditToWindow,
  MONITORED_COMPONENTS,
  recordComponentRender,
  recordWdyrFlag,
  setRenderAuditScenario,
} from "@/lib/wdyr/render-audit-registry";

if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  const monitored = new Set<string>(MONITORED_COMPONENTS);

  whyDidYouRender(React, {
    trackAllPureComponents: false,
    trackHooks: false,
    logOwnerReasons: true,
    logOnDifferentValues: true,
    collapseGroups: true,
    notifier: (updateInfo) => {
      const name = updateInfo.displayName;
      if (!name || !monitored.has(name)) {
        return;
      }

      recordComponentRender(name);

      const reasonParts: string[] = [];
      if (updateInfo.reason.propsDifferences) {
        reasonParts.push("props changed");
      }
      if (updateInfo.reason.stateDifferences) {
        reasonParts.push("state changed");
      }
      for (const diff of updateInfo.reason.hookDifferences ?? []) {
        reasonParts.push(`${diff.pathString} (${diff.diffType})`);
      }
      if (updateInfo.hookName) {
        reasonParts.push(`hook:${updateInfo.hookName}`);
      }

      const reason = reasonParts.join("; ") || "unknown";

      recordWdyrFlag(name, reason);
    },
  });

  const markWdyr = (component: unknown) => {
    (component as { whyDidYouRender?: boolean }).whyDidYouRender = true;
  };

  markWdyr(AppSidebar);
  markWdyr(SidebarMainNav);
  markWdyr(HomeRecentProjects);
  markWdyr(HomeRecentChats);
  markWdyr(HomeStatsRow);
  markWdyr(ImageStudioWorkspace);

  attachRenderAuditToWindow();
  setRenderAuditScenario("bootstrap");
}
