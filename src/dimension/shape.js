// 😈 Krampus' Dimension 地圖位置（Issue #38）—— 自己一個 scene，座標同 Hub 冇關係
// -z = 向前（Lab 入口 → 出口 → 村）。玩家腳 y = 0 係地面。
//
//   z +12 ………… Lab 起點房（你由傳送門跌落嚟）
//   z   0 → -300  ❄️ Frozen Lab 長走廊（闊 LAB.hw × 2），4 段：Cryo Hall、Laser Lab、Generator Core、Escape Hall
//   z -300        出口大閘（升上去）→ 雪地小路
//   z -344.5      🏮 村口結界（冰怪過唔到）
//   z -346 → -480 🏘️ Snowy Village

export const LAB = {
  hw: 7, // 走廊半闊（內）
  ceil: 7.5, // 天花高
  zStart: 12, // 起點房後牆
  zExit: -300, // 出口大閘
};

// 🚩 檢查點（z）；第一個 = 起點
export const CHECKPOINTS = [2, -84, -164, -244];

// 四段（HUD 顯示名）
export const SECTIONS = [
  { name: 'Cryo Hall', z0: 12, z1: -84 },
  { name: 'Laser Lab', z0: -84, z1: -164 },
  { name: 'Generator Core', z0: -164, z1: -244 },
  { name: 'Escape Hall', z0: -244, z1: -300 },
];

export const WARD_Z = -344.5; // 村口結界（冰怪喺 WARD_Z + 1.5 停）
export const VILLAGE = {
  gateZ: -346, // 村口拱門
  x0: -62, x1: 62, // 村範圍
  z0: -346, z1: -482,
  square: { x: 0, z: -405, r: 13 }, // 廣場 + 結冰噴水池
  shoreX: -40, // 海岸（x 細過呢度係結冰嘅海）
};

// 🧍 NPC 同地方（第 1 階段淨係企喺度 + coming soon；之後嘅階段由度開始）
export const RUD = { x: -37.6, z: -409.2, rotY: Math.PI / 2 }; // 🌊 碼頭頭（面向 +x = 村）
export const PIER = { x0: -64, x1: -38, z: -405, hw: 2.2 }; // 木碼頭（沿 x 伸出海）
export const GUNNER = { x: 17.2, z: -391.2, rotY: -Math.PI / 2 }; // 💥 企喺自己屋側邊（面向 -x = 大街）
export const GUNNER_HOUSE = { x: 24, z: -384 };
export const STATION = { x: 34, z: -452 }; // 🚂 Holly Train 月台（之後去 Bunker 森林）
export const WILDERNESS = { x: 0, z: -480 }; // 🌲 去 The Wilderness 嘅閘（之後開）
export const FORGE_PLOT = { x: 30, z: -418 }; // 🔨 留俾之後嘅 Forger（而家空地 + 雪堆）
export const RETURN_PORTAL = { x: -8.5, z: -351.5, rotY: Math.PI }; // ⬅ 返 Hub 傳送門（村口入咗少少，門面向 -z = 村入面）
export const VILLAGE_ARRIVE = { x: -8.5, z: -356.5, rotY: -0.17 }; // 由 Hub 嚟（做完 Lab 之後）企喺傳送門前面，望住廣場（-z）
export const LAB_AGAIN = { x: 0, z: -304 }; // 喺出口大閘外面撳 E：再跑一次 Frozen Lab

// 🌊 第 2 階段：冰下海底（src/dimension/dive/ocean.js）—— 擺喺好遠（村喺鏡頭 far 之外），本地 (0, 0, 0) = 潛水洞
export const OCEAN = { x: 1000, z: -400 };
export const DIVE_HOLE = { x: PIER.x0 - 4, z: PIER.z }; // 村入面冰面上嘅潛水洞（碼頭尾再出啲）
export const DIVE_SPOT = { x: PIER.x0 + 1.2, z: PIER.z }; // 碼頭尾跳水台：撳 E 落水
export const PIER_BACK = { x: PIER.x0 + 6.5, z: PIER.z, rotY: -Math.PI / 2 }; // 出水之後企喺碼頭尾（望住村 = +x）

// 💥 第 3a 階段：同 Gunner 搵 Bunker（src/dimension/bunkerHunt/）—— 三個地方都擺喺好遠（互相睇唔到）
export const VILLAGE_TRAIN = { x: STATION.x + 13, z: STATION.z - 5.1 }; // 🚂 村月台嘅 Holly Train 車頭（面向 +x）
export const STATION_BOARD = { x: STATION.x, z: STATION.z - 1.2 }; // 喺月台邊撳 E 上車
export const STATION_BACK = { x: STATION.x - 4, z: STATION.z + 0.2, rotY: Math.PI }; // 坐車返嚟：企喺月台（望住村 = +z）
export const GROUNDS = { x: 3000, z: -400 }; // 🌲 Bunker Grounds 中心（本地 ±320 米）
export const GROUNDS_STATION = { x: 0, z: 262 }; // 森林入面嘅月台（本地座標，南邊）
export const RIDE = { x: -3000, z: 0 }; // 🚂 火車小遊戲（路軌向 -z，一段段循環）
export const BUNKER_AT = { x: 6000, z: 0 }; // 💥 Bunker 入面（每次入去先起，出返嚟就拆）

// 🌲 第 4 階段：THE WILDERNESS（src/dimension/wilderness/）—— 擺喺好遠；本地 (0, 0) = 召喚圈（5 個雕像 + 祭壇）
export const WILD = { x: -6000, z: -3000 };
export const WILD_ENTRY = { x: 0, z: 238 }; // 本地：森林入口（Mr Survivo 營地，喺南邊）
export const WILD_GATE = { x: 0, z: 262 }; // 本地：返村嘅木拱門（行入去 = 返 Snowy Village）
export const WILD_SURVIVO = { x: 5.5, z: 236, rotY: -2.3 }; // 本地：Mr Survivo（營火隔籬，面向入口條路）
export const WILD_BACK = { x: 0, z: WILDERNESS.z + 5, rotY: Math.PI }; // 由 Wilderness 返嚟：企喺村閘裏面（望住村 = +z）
