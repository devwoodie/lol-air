import { LoaderCircle } from "lucide-react";
import { InfoButton } from "./components/InfoButton";
import { Logo } from "./components/Logo";
import { TitleBar } from "./components/TitleBar";

function App() {
  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <main className="relative flex flex-1 flex-col items-center justify-center px-6 py-10">
        <section className="flex flex-col items-center gap-2.5">
          <h1>
            <Logo size="lg" />
          </h1>
          <p className="flex items-center gap-1.5 text-xs text-air-muted" role="status">
            <LoaderCircle className="size-3.5 animate-spin text-air-accent" aria-hidden />롤
            클라이언트를 기다리는 중
          </p>
        </section>
        <InfoButton className="absolute right-3 bottom-3" />
      </main>
    </div>
  );
}

export default App;
