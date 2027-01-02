import { useEffect, type ComponentType } from "react";
import { TitleBar } from "./components/TitleBar";
import { UpdateNotice } from "./features/update/UpdateNotice";
import { ChampionPage } from "./features/champion/ChampionPage";
import { useSelectedChampionSync } from "./features/champion/useSelectedChampionSync";
import { primeAudio } from "./lib/chime";
import { useConnectionSync } from "./features/connection/useConnectionSync";
import { HomePage } from "./features/home/HomePage";
import { MatchesPage } from "./features/matches/MatchesPage";
import { SideNav } from "./features/navigation/SideNav";
import { useNavigationStore, type Page } from "./features/navigation/store";
import { useLeaveHiddenPages } from "./features/navigation/useLeaveHiddenPages";
import { useChampSelectSync } from "./features/runes/useChampSelect";
import { SearchPage } from "./features/search/SearchPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { useReadyCheckSync } from "./features/matchmaking/useReadyCheckSync";
import { useSettingsSync } from "./features/settings/useSettings";
import { useSettingsLockSync } from "./features/settings/useSettingsLock";
import { useLcuQuerySync } from "./features/summoner/queries";

const PAGES: Record<Page, ComponentType> = {
  home: HomePage,
  matches: MatchesPage,
  champion: ChampionPage,
  search: SearchPage,
  settings: SettingsPage,
};

/** 웹뷰 자동재생 정책: 첫 클릭 때 오디오를 깨워 둔다 (효과음용) */
function usePrimeAudioOnFirstClick() {
  useEffect(() => {
    window.addEventListener("pointerdown", primeAudio, { once: true });
    return () => window.removeEventListener("pointerdown", primeAudio);
  }, []);
}

function App() {
  useConnectionSync();
  useLcuQuerySync();
  useSettingsSync();
  useSettingsLockSync();
  useReadyCheckSync();
  useChampSelectSync();
  usePrimeAudioOnFirstClick();
  useSelectedChampionSync();
  useLeaveHiddenPages();
  const page = useNavigationStore((state) => state.page);
  const CurrentPage = PAGES[page];

  return (
    <div className="flex h-full flex-col bg-air-bg bg-air-aurora">
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <SideNav />
        {/* 오로라 바탕 위에 떠 있는 본문 패널. 오른쪽·아래 8px 은 바탕이 보인다 */}
        <div className="relative mr-2 mb-2 flex min-w-0 flex-1 overflow-hidden rounded-xl bg-air-panel/65 ring-1 ring-white/[0.07] ring-inset">
          <main className="min-w-0 flex-1 overflow-y-auto">
            <CurrentPage />
          </main>
          <UpdateNotice />
        </div>
      </div>
    </div>
  );
}

export default App;
