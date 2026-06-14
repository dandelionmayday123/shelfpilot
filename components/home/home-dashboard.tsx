import { LanguageSwitcher } from "@/components/language-switcher";
import { HomeCommandBar } from "./home-command-bar";
import { HomeFeatureCards } from "./home-feature-cards";
import { HomeQuickActions } from "./home-quick-actions";
import { HomeRecentRow } from "./home-recent-row";
import { HomeStatsRow } from "./home-stats-row";
import { HomeWelcome } from "./home-welcome";
import {
  homeHeroStackClass,
  homePageShellClass,
  homeSectionGapClass,
} from "./home-styles";
import { cn } from "@/lib/utils";

export function HomeDashboard() {
  return (
    <div className="flex-1 overflow-y-auto bg-background">
      <div className={cn(homePageShellClass, homeSectionGapClass)}>
        <div className="flex justify-end">
          <LanguageSwitcher />
        </div>
        <HomeWelcome />
        <div className={homeHeroStackClass}>
          <HomeCommandBar />
          <HomeQuickActions />
        </div>
        <HomeFeatureCards />
        <HomeRecentRow />
        <HomeStatsRow />
      </div>
    </div>
  );
}
