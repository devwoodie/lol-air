import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";
import { Feather } from "lucide-react";

export default function Home() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-16">
        <section className="flex flex-col gap-4">
          <Feather className="size-8" aria-hidden />
          <h1 className="text-5xl font-semibold tracking-tight">LOL.AIR</h1>
          <p className="text-lg text-muted">
            리그 오브 레전드만을 위한 가볍고 깔끔한 데스크톱 보조 프로그램
          </p>
          <p className="text-sm text-muted">Mac · Windows 개발 중</p>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-6 pb-10 text-xs leading-relaxed text-muted">
        <p>{DISCLAIMER_KO}</p>
        <p lang="en">{DISCLAIMER_EN}</p>
      </footer>
    </>
  );
}
