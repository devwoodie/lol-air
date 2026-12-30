// 가짜 롤 클라이언트용 게임 데이터 만들기. CommunityDragon 한국어(ko_kr) perkstyles.json·perks.json 에서
// 필요한 필드만 뽑아 data/ 에 쓴다. mock 은 이 파일만 읽고 실행 중에는 네트워크를 쓰지 않는다.
// 실행: node scripts/mock-lcu/fetch-game-data.mjs (패치로 룬이 바뀌었을 때만)
import { mkdir, writeFile } from "node:fs/promises";

const SOURCE =
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/ko_kr/v1";
const OUT = new URL("./data/", import.meta.url);

async function download(name) {
  const response = await fetch(`${SOURCE}/${name}`);
  if (!response.ok) throw new Error(`${name} 받기 실패: ${response.status}`);
  return response.json();
}

async function main() {
  const [styles, perks] = await Promise.all([download("perkstyles.json"), download("perks.json")]);
  const slim = {
    schemaVersion: styles.schemaVersion,
    styles: styles.styles.map(({ id, name, iconPath, slots }) => ({
      id,
      name,
      iconPath,
      slots: slots.map(({ type, perks: ids }) => ({ type, perks: ids })),
    })),
  };
  const usedIds = new Set(
    slim.styles.flatMap((style) => style.slots.flatMap((slot) => slot.perks)),
  );
  const slimPerks = perks
    .filter((perk) => usedIds.has(perk.id))
    .map(({ id, name, iconPath }) => ({ id, name, iconPath }));

  await mkdir(OUT, { recursive: true });
  await writeFile(new URL("perkstyles.json", OUT), `${JSON.stringify(slim, null, 2)}\n`);
  await writeFile(new URL("perks.json", OUT), `${JSON.stringify(slimPerks, null, 2)}\n`);
  process.stdout.write(
    `스타일 ${slim.styles.length}개, 룬 ${slimPerks.length}개를 data/ 에 썼습니다.\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
