// 😈 Krampus' Dimension 地圖位置（Issue #38）—— 自己一個 scene，座標同 Hub 冇關係
// -z = 向前（Lab 入口 → 出口 → 村）。玩家腳 y = 0 係地面。
//
//   z +12 ………… Lab 起點房（你由傳送門跌落嚟）
//   z   0 → -300  ❄️ Frozen Lab 長走廊（闊 LAB.hw × 2），4 段：Cryo Hall、Laser Lab、Generator Core、Escape Hall
//   z -300        出口大閘（升上去）→ 雪地小路
//   z -344.5      🏮 村口結界（冰怪過唔到）
//   z -346 → -418 🏘️ Snowy Village（2026-12-10 v2 縮細：Issue #38 12:08「MAKE THE DESTINATIONS TO THE PARTS CLOSER」
//                  → 入到村口／返嚟嘅傳送門一望就見晒：左邊 🌊 Rud 碼頭、右邊 💥 Gunner、右後 🚂 月台、正前面 🌲 Wilderness 閘，
//                  全部 15–60 米內，每個都有 🧭 路牌 + 發光光柱）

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
  x0: -62, x1: 52, // 村範圍
  z0: -346, z1: -420,
  square: { x: 0, z: -385, r: 9 }, // 廣場 + 矮矮嘅結冰噴水池 + 🧭 大路牌（唔再擋住後面嘅 Wilderness 閘）
  shoreX: -22, // 海岸（x 細過呢度係結冰嘅海）
};

// 🧍 NPC 同地方（第 1 階段淨係企喺度 + coming soon；之後嘅階段由度開始）
export const PIER = { x0: -42, x1: -20, z: -371, hw: 2.2 }; // 木碼頭（沿 x 伸出海）；村口入嚟左前面 ~20 米
export const RUD = { x: PIER.x1 + 0.4, z: PIER.z - 4.2, rotY: Math.PI / 2 }; // 🌊 碼頭頭（面向 +x = 村）
export const GUNNER_HOUSE = { x: 17, z: -369 }; // 💥 村口入嚟右前面第一間
export const GUNNER = { x: GUNNER_HOUSE.x - 6.3, z: GUNNER_HOUSE.z - 7.2, rotY: -Math.PI / 2 }; // 企喺自己屋側邊（面向 -x = 大街）
export const STATION = { x: 26, z: -398 }; // 🚂 Holly Train 月台（右邊，廣場後面）
export const WILDERNESS = { x: 0, z: -418 }; // 🌲 去 The Wilderness 嘅閘（大街盡頭，正前面）
export const FORGE_PLOT = { x: 36, z: -383 }; // 🔨 以前留俾 Forger 嘅空地 → Issue #41 變咗 🛒 Village Trade 市集（MARKET）
// 🛒 Issue #41：Village Trade 市集（每個鐘 :05–:20，trade/trade.js）：4 個攤位沿 x = MARKET.stallX 排，面向 -x（大街嗰邊）
export const MARKET = { x: 38, z: -381, x0: 29, x1: 48, z0: -394, z1: -367, stallX: 43.5, stallZ: [-390, -384, -378, -372], signX: 31.5 };
export const RETURN_PORTAL = { x: -8.5, z: -351.5, rotY: Math.PI }; // ⬅ 返 Hub 傳送門（村口入咗少少，門面向 -z = 村入面）
export const VILLAGE_ARRIVE = { x: -8.5, z: -356.5, rotY: -0.1 }; // 由 Hub 嚟（做完 Lab 之後）企喺傳送門前面，望住廣場（-z）：Rud／Gunner／月台／閘全部喺畫面入面
export const LAB_AGAIN = { x: 0, z: -304 };
// ❄️ Issue #41 v2（小朋友 2026-12-20：「the frostway portal should be in the krampus dimension」）：
//   Frostway Portal 喺村口入嚟左手邊（返 Hub 傳送門隔籬、Rud 碼頭前面），門面向 +x（大街）。
//   行入去 / 撳 E → 出場動畫 → 主 scene 嘅 🎄 Frostway（4 個聖誕生態區）；Frostway 西頭嘅門 → 返嚟企喺 FROSTWAY_BACK
export const FROSTWAY_PORTAL = { x: -16.5, z: -359.5, rotY: Math.PI / 2 };
export const FROSTWAY_BACK = { x: -11.5, z: -359.5, rotY: -Math.PI / 2 }; // 背住道門，望住大街（+x） // 喺出口大閘外面撳 E：再跑一次 Frozen Lab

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

// 🗝️ Issue #38（小朋友 2026-12-10：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE」）：Gunner 屋後牆（x+ 面）貼住地有道斜斜嘅地窖門
//   → 要 Secret Christmas Key（潛水搵到）先開 → 落樓梯 = Gunner 屋地底嘅秘密 Fusion 房（擺喺好遠，村睇唔到）。美術 fuseVault.js，玩法 secretFusion.js
export const SECRET_DOOR = { x: GUNNER_HOUSE.x + 4.5, z: GUNNER_HOUSE.z, len: 2.6, hw: 1.25 }; // 地窖門：由屋後牆（x = 21.5）向 +x 斜落地，長 len、半闊 hw
export const SECRET_DOOR_USE = { x: SECRET_DOOR.x + SECRET_DOOR.len + 1.4, z: SECRET_DOOR.z }; // 企喺度撳 E
export const SECRET_DOOR_BACK = { x: SECRET_DOOR.x + SECRET_DOOR.len + 2.6, z: SECRET_DOOR.z, rotY: -Math.PI / 2 }; // 由秘密房上返嚟：背住地窖門，望住 +x
export const FUSE_VAULT = { x: 400, z: -1400 }; // 秘密房中心（世界座標）；本地 (0, 0) = Fusion 祭壇
export const VAULT_R = 13; // 房（圓）內半徑
export const VAULT_ARRIVE = { x: 0, z: 10, rotY: 0 }; // 本地：落完樓梯企喺度，望住祭壇（-z）
export const VAULT_EXIT = { x: 0, z: 12.2 }; // 本地：樓梯底：撳 E 返上村
export const VAULT_PEDS = [-90, 30, 150].map((deg) => ({ x: Math.cos((deg * Math.PI) / 180) * 6.8, z: Math.sin((deg * Math.PI) / 180) * 6.8 })); // 3 個石座（北、東南、西南）= ULTIMATE_RECIPE 順序
