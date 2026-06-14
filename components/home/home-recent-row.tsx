import { HomeRecentChats } from "./home-recent-chats";
import { HomeRecentProjects } from "./home-recent-projects";

export function HomeRecentRow() {
  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-3 lg:gap-8">
      <HomeRecentProjects />
      <HomeRecentChats />
    </div>
  );
}
