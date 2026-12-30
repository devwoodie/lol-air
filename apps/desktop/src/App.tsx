import type { ComponentType } from "react";
import { TitleBar } from "./components/TitleBar";
import { useConnectionSync } from "./features/connection/useConnectionSync";
import { HomePage } from "./features/home/HomePage";
import { MatchesPage } from "./features/matches/MatchesPage";
import { SideNav } from "./features/navigation/SideNav";
import { useNavigationStore, type Page } from "./features/navigation/store";
import { useLeaveHiddenPages } from "./features/navigation/useLeaveHiddenPages";
import { RunesPage } from "./features/runes/RunesPage";
import { useChampSelectSync } from "./features/runes/useChampSelect";
import { useOpenRunesOnChampSelect } from "./features/runes/useOpenRunesOnChampSelect";
import { SearchPage } from "./features/search/SearchPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { useReadyCheckSync } from "./features/matchmaking/useReadyCheckSync";
import { useSettingsSync } from "./features/settings/useSettings";
import { useLcuQuerySync } from "./features/summoner/queries";

const PAGES: Record<Page, ComponentType> = {
  home: HomePage,
  matches: MatchesPage,
  runes: RunesPage,
  search: SearchPage,
  settings: SettingsPage,
};

function App() {
  useConnectionSync();
  useLcuQuerySync();
  useSettingsSync();
  useReadyCheckSync();
  useChampSelectSync();
  useOpenRunesOnChampSelect();
  useLeaveHiddenPages();
  const page = useNavigationStore((state) => state.page);
  const CurrentPage = PAGES[page];

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <SideNav />
        <main className="min-w-0 flex-1 overflow-y-auto bg-air-bg">
          <CurrentPage />
        </main>
      </div>
    </div>
  );
}

export default App;
