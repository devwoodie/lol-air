// 가짜 룬 페이지 저장소. 순수 함수만. 사용자 페이지 2개 + 기본 페이지 2개로 시작.

const BASE_OWNED = 3;

export function initialPerks() {
  return {
    pages: [
      basePage(901, "정밀 (기본)"),
      basePage(902, "지배 (기본)"),
      // 사용자 페이지(실제 룬 9개). LOL.AIR 는 칸이 가득 찼을 때만 이 중 하나에 덮어써야 한다
      userPage(1, "내 미드 룬", 8200, 8300, [8214, 8226, 8210, 8237, 8304, 8347, 5008, 5008, 5001]),
      userPage(2, "정글용", 8100, 8200, [8112, 8126, 8137, 8135, 8226, 8210, 5008, 5008, 5001]),
    ],
    currentPageId: 1,
    ownedPageCount: BASE_OWNED,
    full: false,
    nextId: 100,
  };
}

function basePage(id, name) {
  return {
    id,
    name,
    isEditable: false,
    isDeletable: false,
    primaryStyleId: 8000,
    subStyleId: 8100,
    selectedPerkIds: [],
  };
}

function userPage(id, name, primaryStyleId, subStyleId, selectedPerkIds) {
  return {
    id,
    name,
    isEditable: true,
    isDeletable: true,
    primaryStyleId,
    subStyleId,
    selectedPerkIds,
  };
}

const customCount = (perks) => perks.pages.filter((page) => page.isDeletable).length;

export function pagesView(perks) {
  return perks.pages.map((page) => ({ ...page, current: page.id === perks.currentPageId }));
}

export function inventory(perks) {
  return { ownedPageCount: perks.ownedPageCount, customPageCount: customCount(perks) };
}

/** [f] 칸 가득 토글: 켜면 지금 쓰는 칸 수만큼만 가진 것으로 (새로 못 만듦) */
export function toggleFull(perks) {
  return perks.full
    ? { ...perks, full: false, ownedPageCount: BASE_OWNED }
    : { ...perks, full: true, ownedPageCount: customCount(perks) };
}

function validPage(body) {
  return (
    body &&
    typeof body.name === "string" &&
    Number.isInteger(body.primaryStyleId) &&
    Number.isInteger(body.subStyleId) &&
    Array.isArray(body.selectedPerkIds) &&
    body.selectedPerkIds.length === 9
  );
}

/** POST /lol-perks/v1/pages → { perks, status, body } */
export function createPage(perks, body) {
  if (!validPage(body)) return { perks, status: 400, body: { message: "Invalid page" } };
  if (customCount(perks) >= perks.ownedPageCount) {
    return { perks, status: 400, body: { message: "Max pages reached" } };
  }
  const page = {
    id: perks.nextId,
    name: body.name,
    isEditable: true,
    isDeletable: true,
    primaryStyleId: body.primaryStyleId,
    subStyleId: body.subStyleId,
    selectedPerkIds: body.selectedPerkIds,
  };
  return {
    perks: {
      ...perks,
      pages: [...perks.pages, page],
      currentPageId: body.current ? page.id : perks.currentPageId,
      nextId: perks.nextId + 1,
    },
    status: 200,
    body: page,
  };
}

/** PUT /lol-perks/v1/pages/{id} */
export function updatePage(perks, id, body) {
  const existing = perks.pages.find((page) => page.id === id);
  if (!existing) return { perks, status: 404, body: { message: "Page not found" } };
  if (!existing.isEditable) return { perks, status: 400, body: { message: "Page not editable" } };
  if (!validPage(body)) return { perks, status: 400, body: { message: "Invalid page" } };
  const page = {
    ...existing,
    name: body.name,
    primaryStyleId: body.primaryStyleId,
    subStyleId: body.subStyleId,
    selectedPerkIds: body.selectedPerkIds,
  };
  return {
    perks: { ...perks, pages: perks.pages.map((p) => (p.id === id ? page : p)) },
    status: 201,
    body: page,
  };
}

/** PUT /lol-perks/v1/currentpage (본문은 페이지 id) */
export function setCurrentPage(perks, id) {
  if (!perks.pages.some((page) => page.id === id)) {
    return { perks, status: 404, body: { message: "Page not found" } };
  }
  return { perks: { ...perks, currentPageId: id }, status: 204 };
}

export function describePerks(perks) {
  const names = pagesView(perks)
    .filter((page) => page.isDeletable)
    .map((page) => `${page.current ? "*" : ""}${page.name}`);
  return `룬 페이지 ${names.join(", ")} (칸 ${customCount(perks)}/${perks.ownedPageCount}${perks.full ? ", 가득 참" : ""})`;
}
