import { Logo } from "../../components/Logo";

/** 대기·끊김 화면 (시안 A4): 움직이는 로고 + 안내 두 줄 */
export function WaitingScreen() {
  return (
    <section className="flex flex-col items-center gap-3">
      <h1>
        <Logo size="lg" animated />
      </h1>
      <div role="status" className="flex flex-col items-center gap-1 text-center">
        <p className="text-xs font-medium text-air-text">롤 클라이언트를 기다리는 중</p>
        <p className="text-[11px] text-air-muted">League of Legends를 켜면 자동으로 연결돼요</p>
      </div>
    </section>
  );
}
