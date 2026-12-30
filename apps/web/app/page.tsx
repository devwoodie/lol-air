import { Feather } from "lucide-react";

const DISCLAIMER_EN =
  "LOL.AIR isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.";

const DISCLAIMER_KO =
  "LOL.AIR 는 Riot Games 의 보증을 받지 않았으며, Riot Games 또는 Riot Games 자산의 제작·관리에 공식적으로 관여하는 누구의 견해나 의견도 반영하지 않습니다. Riot Games 및 관련 모든 자산은 Riot Games, Inc. 의 상표 또는 등록 상표입니다.";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between px-6 py-16">
      <section className="flex flex-col gap-4">
        <Feather className="size-8" aria-hidden />
        <h1 className="text-5xl font-semibold tracking-tight">LOL.AIR</h1>
        <p className="text-lg text-muted">
          리그 오브 레전드만을 위한 가볍고 깔끔한 데스크톱 보조 프로그램
        </p>
        <p className="text-sm text-muted">Mac · Windows 개발 중</p>
      </section>
      <footer className="flex flex-col gap-2 text-xs leading-relaxed text-muted">
        <p>{DISCLAIMER_EN}</p>
        <p>{DISCLAIMER_KO}</p>
      </footer>
    </main>
  );
}
