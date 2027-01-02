import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hoverNextChampion,
  isMyPickCompleted,
  lockNextChampion,
  myChampionId,
  startAramChampSelect,
  startChampSelect,
} from "./champ-select.mjs";
import { recommendedPages } from "./data.mjs";
import { gameflowSession, initialState } from "./state.mjs";

describe("칼바람 챔피언 선택 (mock)", () => {
  it("[a] 칼바람 세션: 챔피언이 바로 정해지고(아리), 포지션 없음", () => {
    const session = startAramChampSelect();
    assert.equal(myChampionId(session), 103);
    const me = session.myTeam.find((m) => m.cellId === session.localPlayerCellId);
    assert.equal(me.assignedPosition, "");
    assert.ok(session.myTeam.every((m) => m.championId > 0));
  });

  it("gameflow session: 칼바람이면 큐·맵이 12/ARAM, 아니면 11/CLASSIC", () => {
    const aram = gameflowSession({
      ...initialState(),
      queue: "aram",
      champSelect: startAramChampSelect(),
    });
    assert.equal(aram.phase, "ChampSelect");
    assert.deepEqual(
      { mapId: aram.gameData.queue.mapId, gameMode: aram.gameData.queue.gameMode },
      { mapId: 12, gameMode: "ARAM" },
    );
    assert.equal(aram.map.id, 12);
    const mayhem = gameflowSession({
      ...initialState(),
      queue: "mayhem",
      champSelect: startAramChampSelect(),
    });
    assert.equal(mayhem.gameData.queue.id, 2400);
    assert.equal(mayhem.map.id, 12);
    const ranked = gameflowSession({ ...initialState(), champSelect: startChampSelect() });
    assert.equal(ranked.gameData.queue.mapId, 11);
    assert.equal(ranked.gameData.queue.gameMode, "CLASSIC");
  });

  it("추천 룬: 칼바람(맵 12)은 협곡과 다른 순서", () => {
    const rift = recommendedPages(103, "middle", 11);
    const aram = recommendedPages(103, "none", 12);
    assert.equal(aram.length, rift.length);
    assert.notEqual(aram[0].primaryPerkStyleId, rift[0].primaryPerkStyleId);
  });

  it("추천마다 스펠 두 개가 함께 온다", () => {
    const pages = recommendedPages(103, "middle", 11);
    assert.deepEqual(pages[0].summonerSpellIds, [4, 12]);
    assert.ok(pages.every((page) => page.summonerSpellIds.length === 2));
  });
});

describe("챔피언 누르기와 확정 (mock)", () => {
  it("[h] 는 눌러만 두고, [p] 는 눌러 둔 챔피언을 확정한다", () => {
    const first = hoverNextChampion(startChampSelect());
    assert.equal(myChampionId(first), 103);
    assert.equal(isMyPickCompleted(first), false);
    const second = hoverNextChampion(first);
    assert.equal(myChampionId(second), 134);
    const locked = lockNextChampion(second);
    assert.equal(myChampionId(locked), 134);
    assert.equal(isMyPickCompleted(locked), true);
    assert.equal(hoverNextChampion(locked), locked);
    assert.equal(myChampionId(lockNextChampion(locked)), 103);
  });

  it("누르지 않고 [p] 면 아리 확정, 칼바람은 [p] 로 바뀐다", () => {
    const locked = lockNextChampion(startChampSelect());
    assert.equal(myChampionId(locked), 103);
    assert.equal(isMyPickCompleted(locked), true);
    assert.equal(myChampionId(lockNextChampion(startAramChampSelect())), 134);
  });
});

describe("매칭 찾기와 게임 결과 (mock)", () => {
  it("[q] 찾는 중: search 응답의 시간이 늘고, 취소하면 null", async () => {
    const {
      startSearch,
      cancelSearch,
      searchBody,
      gameflowPhase: phase,
    } = await import("./state.mjs");
    const searching = startSearch(initialState(), 1_000);
    assert.equal(phase(searching), "Matchmaking");
    const body = searchBody(searching, 152_000);
    assert.equal(body.searchState, "Searching");
    assert.equal(body.timeInQueue, 151);
    assert.equal(body.estimatedQueueTime, 180);
    assert.equal(searchBody(cancelSearch(searching), 152_000), null);
  });

  it("게임 중 [l] 로 정한 결과가 끝날 때 LP 에 반영 (없으면 승리)", async () => {
    const { applyGameResult, setPendingResult } = await import("./state.mjs");
    const start = initialState();
    const lost = applyGameResult(setPendingResult(start, "lose"));
    assert.equal(lost.solo.leaguePoints, start.solo.leaguePoints - 16);
    assert.equal(lost.pendingResult, null);
    const won = applyGameResult(start);
    assert.equal(won.solo.leaguePoints, start.solo.leaguePoints + 18);
  });
});
