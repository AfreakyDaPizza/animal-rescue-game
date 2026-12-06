// ❄️ SNOWY BUNKER（Issue #33，小朋友 2026-12-05；家長 2026-12-05 批咗寫實槍）
// 冇 THREE、冇 import：world.js（isWalkable／whereIs）、bunker.js、city.js 都用
//
// 地圖（-z 係「上」）：
//   🏠 Bunker 大堂 BUNKER_LOBBY（x 6000）：Jolly Train 由 Hub 載你嚟；Frozen Shop、Class Stall、3 個難度台、返程火車站
//   🏙️ 結冰城市 CITY（x 8000）：由 z = 0 向 -z 一路跑，終點 Safe Zone 喺 z = -km × 1000
//      條路（城市走廊）闊 CITY.halfW × 2；兩邊係大廈、店舖，入得去搜物資
//      地圖分段（CHUNK 米一段），跑到邊起到邊（city.js）

// 2026-12-06 小朋友（Issue #33）：「MAKE THE BUNKER SMALLER WITH A ROOF」→ 室內碉堡大堂（長方形，有天花）
//   闊 halfW × 2（x），深 halfD × 2（z），天花高 ceil；r = 大約外圍半徑（舊版係 46 米圓形露天廣場）
export const BUNKER_LOBBY = { x: 6000, z: 0, r: 30, halfW: 24, halfD: 22, ceil: 9.5 };
export const BUNKER_NAME = '❄️ Snowy Bunker';
export const inBunkerLobby = (x, z) => Math.hypot(x - BUNKER_LOBBY.x, z - BUNKER_LOBBY.z) < BUNKER_LOBBY.r + 30;

// 大堂入面嘅位（相對 BUNKER_LOBBY，世界座標）
const L = BUNKER_LOBBY;
export const LOBBY_ARRIVE = { x: L.x, z: L.z + 7, rotY: 0 }; // 落車企喺南面，望住北面 3 個難度台
export const LOBBY_TRAIN = { x: L.x, z: L.z + 13.5, trackX0: L.x - 34, trackX1: L.x + 34 }; // 🚂 返程月台（南面，路軌東西行，兩頭入隧道）
export const LOBBY_PADS = [ // 3 個難度台（北面一排，後面係大閘）
  { mode: 'easy', x: L.x - 12, z: L.z - 13 },
  { mode: 'medium', x: L.x, z: L.z - 15 },
  { mode: 'hard', x: L.x + 12, z: L.z - 13 },
];
export const LOBBY_SHOP = { x: L.x - 19, z: L.z + 1 }; // 🧊 Frozen Shop（西面，面向 +x）
export const LOBBY_CLASSES = { x: L.x + 19, z: L.z + 1 }; // 🎭 Class Stall（東面，面向 -x）

export const CITY = { x: 8000, z0: 0, halfW: 70 };
export const CITY_NAME = '🏙️ Frozen City';
export const CHUNK = 60; // 一段幾長（米）
// 🎚️ 2026-12-06 Issue #33「kinda too hard」：玩家嗰邊嘅難度喺度調（冰怪嗰邊喺 src/data/iceMonsters.js 嘅 MONSTER_MODE_RULES）
//   hpBonus：開局多幾多血（加落職業血度）；hungerMul：肚餓快慢（1 = 原本，0.6 = 慢 40%）
//   ammoMags：開局槍多送幾多個彈匣；startBonus：開局多送嘅嘢（id 見 src/bunker/items.js）
export const RUN_MODES = {
  easy: { km: 1, name: 'Easy', emoji: '🟢', color: '#43a047', monsterMul: 1, levelMul: 1, hpBonus: 40, hungerMul: 0.6, ammoMags: 3, startBonus: [{ id: 'bandage', n: 3 }, { id: 'medkit', n: 1 }, { id: 'beans', n: 2 }] },
  medium: { km: 5, name: 'Medium', emoji: '🟡', color: '#fbc02d', monsterMul: 1.5, levelMul: 1.6, hpBonus: 20, hungerMul: 0.8, ammoMags: 2, startBonus: [{ id: 'bandage', n: 2 }, { id: 'beans', n: 1 }] },
  hard: { km: 10, name: 'Hard', emoji: '🔴', color: '#e53935', monsterMul: 2.2, levelMul: 2.4, hpBonus: 0, hungerMul: 1, ammoMags: 0, startBonus: [] },
};
export const RUN_MODE_ORDER = ['easy', 'medium', 'hard'];
export const finishZ = (mode) => CITY.z0 - RUN_MODES[mode].km * 1000;
export const inCity = (x, z) => Math.abs(x - CITY.x) < CITY.halfW + 40 && z < CITY.z0 + 80 && z > CITY.z0 - 10200;
