// 가짜 롤 클라이언트용 게임 데이터 만들기. CommunityDragon 한국어(ko_kr) perkstyles.json·perks.json·champions·items 에서
// 필요한 필드만 뽑아 data/ 에 쓴다. mock 은 이 파일만 읽고 실행 중에는 네트워크를 쓰지 않는다.
// 실행: node scripts/mock-lcu/fetch-game-data.mjs (패치로 룬이 바뀌었을 때만)
import { mkdir, writeFile } from "node:fs/promises";
import { MATCH_CHAMPION_IDS, MATCH_ITEM_IDS } from "./roster.mjs";

const SOURCE =
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/ko_kr/v1";
const OUT = new URL("./data/", import.meta.url);
const GAME_FILES = "https://raw.communitydragon.org/latest/game/data/characters";
/** 아리·신드라 */
const CHAMPION_IDS = [103, 134];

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

  // 챔피언 정보(아리·신드라)와 그 챔피언들의 게임 속 추천 아이템에 나오는 아이템만
  const champions = await Promise.all(CHAMPION_IDS.map((id) => download(`champions/${id}.json`)));
  const slimChampions = champions.map(
    ({ id, name, alias, title, squarePortraitPath, passive, spells }) => ({
      id,
      name,
      alias,
      title,
      squarePortraitPath,
      passive: {
        name: passive.name,
        description: passive.description,
        abilityIconPath: passive.abilityIconPath,
      },
      spells: spells.map(({ spellKey, name: spellName, description, abilityIconPath }) => ({
        spellKey,
        name: spellName,
        description,
        abilityIconPath,
      })),
    }),
  );
  const recommendedIds = new Set();
  for (const champion of champions) {
    const alias = champion.alias.toLowerCase();
    const response = await fetch(`${GAME_FILES}/${alias}/${alias}.bin.json`);
    if (!response.ok) throw new Error(`${alias}.bin.json 받기 실패: ${response.status}`);
    const text = await response.text();
    for (const match of text.matchAll(/"Items\/(\d+)"/g)) recommendedIds.add(Number(match[1]));
  }
  // 가짜 전적에 쓰는 아이템도 (패치로 없어진 id 는 빠진다)
  const wanted = new Set([...recommendedIds, ...MATCH_ITEM_IDS]);
  const items = (await download("items.json"))
    .filter((item) => wanted.has(item.id))
    .map(({ id, name, iconPath }) => ({ id, name, iconPath }));
  const missingItems = MATCH_ITEM_IDS.filter((id) => !items.some((item) => item.id === id));

  // 챔피언 선택(아리·신드라)과 가짜 전적에 나오는 챔피언 이름
  const summaryIds = new Set([-1, ...CHAMPION_IDS, ...MATCH_CHAMPION_IDS]);
  const championSummary = (await download("champion-summary.json"))
    .filter((champion) => summaryIds.has(champion.id))
    .map(({ id, name, alias }) => ({ id, name, alias }));

  await mkdir(OUT, { recursive: true });
  await mkdir(new URL("champions/", OUT), { recursive: true });
  for (const champion of slimChampions) {
    await writeFile(
      new URL(`champions/${champion.id}.json`, OUT),
      `${JSON.stringify(champion, null, 2)}\n`,
    );
  }
  await writeFile(new URL("items.json", OUT), `${JSON.stringify(items, null, 2)}\n`);
  await writeFile(
    new URL("champion-summary.json", OUT),
    `${JSON.stringify(championSummary, null, 2)}\n`,
  );
  await writeFile(new URL("perkstyles.json", OUT), `${JSON.stringify(slim, null, 2)}\n`);
  await writeFile(new URL("perks.json", OUT), `${JSON.stringify(slimPerks, null, 2)}\n`);
  process.stdout.write(
    `스타일 ${slim.styles.length}개, 룬 ${slimPerks.length}개, 챔피언 ${slimChampions.length}개(이름 ${championSummary.length}개), 아이템 ${items.length}개를 data/ 에 썼습니다.\n`,
  );
  if (missingItems.length > 0) {
    process.stdout.write(`이번 패치에 없는 가짜 전적 아이템(빠짐): ${missingItems.join(", ")}\n`);
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
