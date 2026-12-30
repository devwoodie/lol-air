import { LoaderCircle } from "lucide-react";
import { Disclaimer } from "./components/Disclaimer";

function App() {
  return (
    <main className="flex h-full flex-col items-center justify-between px-6 py-10">
      <div />
      <section className="flex flex-col items-center gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">LOL.AIR</h1>
        <p className="flex items-center gap-2 text-sm text-air-muted" role="status">
          <LoaderCircle className="size-4 animate-spin text-air-accent" aria-hidden />롤
          클라이언트를 기다리는 중
        </p>
      </section>
      <Disclaimer />
    </main>
  );
}

export default App;
