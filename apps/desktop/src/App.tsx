import { InfoButton } from "./components/InfoButton";
import { Logo } from "./components/Logo";
import { TitleBar } from "./components/TitleBar";

function App() {
  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <main className="relative flex flex-1 flex-col items-center justify-center px-6 py-10">
        <section className="flex flex-col items-center gap-3">
          <h1>
            <Logo size="lg" animated />
          </h1>
          <div role="status" className="flex flex-col items-center gap-1 text-center">
            <p className="text-xs font-medium text-air-text">롤 클라이언트를 기다리는 중</p>
            <p className="text-[11px] text-air-muted">League of Legends를 켜면 자동으로 연결돼요</p>
          </div>
        </section>
        <InfoButton className="absolute right-3 bottom-3" />
      </main>
    </div>
  );
}

export default App;
