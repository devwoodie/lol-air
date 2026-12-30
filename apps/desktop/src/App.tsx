import { InfoButton } from "./components/InfoButton";
import { TitleBar } from "./components/TitleBar";
import { useConnectionStore } from "./features/connection/store";
import { useConnectionSync } from "./features/connection/useConnectionSync";
import { WaitingScreen } from "./features/connection/WaitingScreen";
import { useLcuQuerySync } from "./features/summoner/queries";
import { SummonerView } from "./features/summoner/SummonerView";

function App() {
  useConnectionSync();
  useLcuQuerySync();
  const connected = useConnectionStore((state) => state.status === "connected");

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <main className="relative flex flex-1 flex-col items-center justify-center px-6 py-10">
        {connected ? <SummonerView /> : <WaitingScreen />}
        <InfoButton className="absolute right-3 bottom-3" />
      </main>
    </div>
  );
}

export default App;
