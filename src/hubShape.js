// 圓形 Hub 嘅大細（獨立一個檔，等 world.js 同 hubPark.js 都 import 得，唔會兜圈）
// 圓心 (cx, cz)、半徑 r；z < 0 嗰截切走（嗰度係生態區通道），所以頂係一條直線
// minX…maxZ 係包住成個 Hub 嘅長方形（舊代碼用）
import { WINTER_EVENT_ON } from './data/winter.js';
import { NEW_YEAR_ON } from './data/newYear.js';
import { HUB_EXPANSION_ON, RING_SPOTS } from './data/hubExpansion.js'; // 🎄 Issue #41：12 月 25 號 Hub 擴建 → 聖誕嘢搬去外面嗰圈木地板
const R = 38;
const CZ = 24;
export const HUB = { cx: 0, cz: CZ, r: R, minX: -R, maxX: R, minZ: 0, maxZ: CZ + R };
// 圍牆有幾高（小朋友 2026-10-22：「make the borders at Hub higher」→ 3.5 → 7）；world.js 起牆、meteorDecor.js 放牆頂水晶都用
export const HUB_WALL_H = 7;

// ---- 2026-11-06 Issue #16 Hub 重新排位（小朋友：「THE PLOT IN THE MIDDLE AND STALLS HAPPY MACHINE AND LIBRARY ON THE SIDES AND ON THE RIGHT WILL BE A NEW AREA」）----
// 由上面望（-z 係生態區）：
//   最上：左 🏃 Training Zone ── 入口（出世點）── 右 🛍️ Shop Street（Skin／Sell／Save）
//   中間：🐾 Animal Shelter Safety Zoo（地塊，閘口向北）；四邊一圈石路
//   左邊：😊 Happy Machines（一行 5 部，面向地塊）+ 貼住圍牆嘅 ✨ Magic Library
//   右邊：🤠 Catch & Tame 新區（木欄牧場：傳送門 + Lasso Sam + Tamer Ayden + Special's Stall；tameStalls.js）
//   最底：左 Owner's Garden（吊床）、大門
// 噴水池、遊樂場、Fuse Machine 已經冇咗

// 🐾 地塊：Hub 正中間；閘口喺北邊（minZ），對住入口條路
// Issue #17 小朋友：「make the plot into a circle」→ 圓形：圓心 (cx, cz)、半徑 r；minX…maxZ 係包住個圓嘅正方形（舊代碼用）
const PLOT_R = 8.5;
const PLOT_CZ = 23.5;
export const PLOT = { cx: 0, cz: PLOT_CZ, r: PLOT_R, minX: -PLOT_R, maxX: PLOT_R, minZ: PLOT_CZ - PLOT_R, maxZ: PLOT_CZ + PLOT_R, gateX: 0, gateZ: PLOT_CZ - PLOT_R, gateWidth: 3 };
// 喺地塊個圓入面？（m = 留幾多邊）
export const inPlotCircle = (x, z, m = 0) => Math.hypot(x - PLOT.cx, z - PLOT.cz) <= PLOT.r - m;
// 圓形圍欄喺某個 x 嘅北邊（z 細嗰邊）係幾多
export const plotNorthZ = (x) => PLOT.cz - Math.sqrt(Math.max(0, PLOT.r ** 2 - (x - PLOT.cx) ** 2));
export const PLOT_RING = 2.6; // 地塊四邊條石路有幾闊

// 😊 Happy Machines：左邊一行（x 固定），面向 +x（地塊）
export const MACHINE_ROW = { x: -17, zs: [17.5, 23, 28.5, 34, 39.5] };
export const MACHINE_SIGN = { x: -17, z: 45 }; // 繁殖機升級牌（一行機嘅尾）

// ✨ Magic Library（Issue #10：貼住圍牆）+ ☄️ Meteoric Shop（喺圖書館隔籬；METEOR_SHOP_ON 收埋咗）
// 兩間都喺 Hub 左邊、背脊貼住圍牆、面向 +x（Hub 中間）；前面有條直路連住兩個門口
export const LIBRARY = { x: -31.2, z: 21 };
export const METEOR_SHOP = { x: -31.0, z: 33.5 };
export const LUCK_MACHINE = { x: -31.0, z: 33.5, rot: Math.PI / 2 }; // 🍀 Issue #21：以前 Meteoric Shop 個位（收埋咗），面向 +x（圖書館門口條路）
export const LIBRARY_WALK_X = -25.6; // 兩間門口前面嗰條直路（x）

// 🤠 Catch & Tame 新區（Hub 右邊）：西邊木欄有入口（gateZ），東邊係圍牆
export const TAME_AREA = { minX: 14, minZ: 13.5, maxZ: 45, gateZ: 28 };
// 🐉 Issue #41（2027-01-02 小朋友：「THE DRAGON EVENT ... SHOULD BE WHERE THE CATCH AND TAME WAS」）：
// 1 月 New Year 活動（NEW_YEAR_ON）= Catch & Tame 區變做 🐉 Dragon New Year Plaza（src/dragonPlaza.js），好似 12 月變聖誕區咁；
// 12 月（WINTER_EVENT_ON）= 冬天活動區；其他月份 = 🤠 Catch & Tame（2 月返嚟）
export const NY_PLAZA_ON = NEW_YEAR_ON && !WINTER_EVENT_ON;
export const TAME_AREA_ON = !WINTER_EVENT_ON && !NY_PLAZA_ON;
export const DRAGON_PLAZA = { cx: 23, cz: 28, daisR: 3.4, daisY: 0.9, stageX: 32.7 }; // 🐉 Wisher 個圓台中心、舞台（Pavilion）喺東邊貼牆
export const TAME_PORTAL = { x: 32.4, z: 28 }; // 大傳送門（面向 -x）
export const LASSO_STALL = { x: 20, z: 18 }; // 🪢 Lasso Sam（面向 +z）
export const FLUTE_STALL = { x: 28, z: 18.6 }; // 🎵 Tamer Ayden（面向 +z）
export const SPECIAL_STALL_POS = { x: 23.5, z: 39 }; // ⭐ Special's Stall（面向 -z）
export const BUCKING_BULL = { x: 31.5, z: 36.5 }; // 🐂 機械牛（Issue #21 2026-11-13，傳送門同 Special's Stall 中間）

// 出世／傳送返 Hub 嘅位（入口同地塊閘口中間）；🎃 Halloween 傳送門（HALLOWEEN_ON）放喺地塊下面條路
export const HUB_SPAWN = { x: 0, z: 9 }; // 2026-11-07：退後啲，第三身鏡頭唔會撞落地塊閘口塊牌
export const HW_PORTAL_SPOT = { x: 0, z: 44 };

// ---- 🎄 Winter Event（Issue #25 第 3 階段，12 月）：🤠 Catch & Tame 區收埋，變做冬天活動區 ----
// 🎄 大聖誕樹（聖誕月曆喺樹下撳 E）；🚂 Holly Train Station（路軌沿住東邊圍牆，南北走向）
// 2026-11-29 小朋友：棵樹搬去好啲嘅位 → Safety Zoo 南面條大路中間嘅 🎄 Christmas Plaza（由出世點望過地塊閘口就見到）
// 2026-12-01 Issue #26 小朋友揀咗地圖 A：「the tree was blocking the way」→ 搬去南路東邊、火車站南面嘅雪地（唔再擋路），Santa 喺佢隔籬
// 🎄 Issue #33（2026-12-05）小朋友：「the hub was like an O and on the event side will be bigger by a lot like O=」
// → 12 月 Hub 東面（以前 Holly Train Station 嗰度）開個大窿，駁住一個好大嘅長方形 ❄️ Christmas Square（src/xmasSquare.js）
//   openZ0…openZ1 = 圓牆拆咗嘅一段；聖誕樹、Santa、🎰 Santa RNG 都搬咗入去
export const XMAS_SQUARE = { minX: 30, maxX: 112, minZ: 4, maxZ: 44, openZ0: 9, openZ1: 39 };
// 喺 Christmas Square 入面（m = 離牆幾多米）；圓牆仲喺度嗰兩截（z 4–9、39–44）要喺個圓外面先算
export const inXmasSquare = (x, z, m = 0) => {
  const S = XMAS_SQUARE;
  if (x > S.maxX - m || z < S.minZ + m || z > S.maxZ - m) return false;
  if (z > S.openZ0 + m && z < S.openZ1 - m) return x > S.minX;
  return x > S.minX && Math.hypot(x - HUB.cx, z - HUB.cz) > HUB.r + m;
};
export const WINTER_TREE = HUB_EXPANSION_ON ? RING_SPOTS.tree : { x: 70, z: 24, r: 4.6, h: 15.5, plazaR: 7.0, gateA: Math.PI }; // r = 樹腳最闊半徑，h = 連星幾高，plazaR = 圓形廣場半徑，gateA = 門口方向（向西：Hub 嗰邊）
export const HOLLY_STATION = { platformX: 29.8, trackX: 33.2, z0: 21, z1: 41, boardZ: 31 }; // 月台 x 28.4–31.2；車站細屋喺月台南面；上車位 (platformX, boardZ)
export const JOLLY_STATION = HUB_EXPANSION_ON ? RING_SPOTS.jolly : { platformX: 103, trackX: 108.6, z0: 6, z1: 42, boardZ: 24 }; // 🚂 Jolly Train（Issue #33）：Christmas Square 東邊牆，路軌南北行；上車位 (platformX, boardZ)；src/bunker/jollyStation.js
export const SEASON_BOARD = HUB_EXPANSION_ON ? RING_SPOTS.seasonBoard : { x: 40.5, z: 32 }; // ❄️ Season Pass 大牌（Santa 隔籬，Issue #34：「the season pass will also show there」）
export const SANTA_RNG = HUB_EXPANSION_ON ? RING_SPOTS.santaRng : { x: 50, z: 8.5 }; // 🎰 Santa RNG（廣場入口北邊，面向 +z）
export const PARADE_PATH = HUB_EXPANSION_ON ? RING_SPOTS.parade : { cx: 70, cz: 24, r: 12.5, y: 10.5 }; // Issue #38：Christmas Hall 有屋頂 + 牆上火車架 → 半徑 16 → 12.5（唔撞架；天花 17 米）。Issue #33：喺 Christmas Square 上面兜 // 🎅 Santa 雪橇喺 Hub 上面兜圈（2026-11-29 小朋友：飛低啲、睇得清楚；半徑細過去聖誕樹嘅距離）
// 🛷 Santa 冇 Parade 嗰陣喺度休息（雪橇 + 鹿，車頭向 -z）；撳 E 同佢講嘢 → 🎄 Santa's Track
// 2026-12-01 Issue #26：「Santa was blocking the train」→ 搬去聖誕樹廣場東邊（火車站南面）
export const SANTA_REST = HUB_EXPANSION_ON ? RING_SPOTS.santaRest : { x: 50, z: 39.5, s: 1.4 }; // Issue #34 小朋友：「make the santa bigger and put it at the start」→ 廣場入口南邊，大 1.4 倍（s） // 雪橇中心；鹿喺前面（-z）去到 z ≈ 40.5
