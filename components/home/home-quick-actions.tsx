import {
  FileText,
  ImageIcon,
  LayoutTemplate,
  MoreHorizontal,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MOCK_QUICK_ACTIONS } from "./home-mock-data";
import { homeQuickActionPillClass } from "./home-styles";

const ACTION_ICONS = [ImageIcon, FileText, Star, LayoutTemplate, MoreHorizontal];

const ACTION_ICON_COLORS = [
  "text-emerald-400",
  "text-sky-400",
  "text-amber-400",
  "text-violet-400",
  "text-zinc-500",
];

export function HomeQuickActions() {
  return (
    <div className="flex flex-wrap gap-3">
      {MOCK_QUICK_ACTIONS.map((action, index) => {
        const Icon = ACTION_ICONS[index] ?? MoreHorizontal;
        const isMore = action.id === "5";
        return (
          <button className={homeQuickActionPillClass} key={action.id} type="button">
            {isMore ? (
              <MoreHorizontal className="size-4 text-zinc-500" />
            ) : (
              <Icon
                className={cn("size-4", ACTION_ICON_COLORS[index])}
                strokeWidth={2}
              />
            )}
            <span>{action.label}</span>
          </button>
        );
      })}
    </div>
  );
}
