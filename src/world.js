// 地圖：倒轉 T 字（⊥）
// 由上面望落去：-z 係「上」（生態區方向），+z 係「下」（Hub 底邊）。
//
//            ┌──┐  ← Biome 5（最頂）
//            │  │
//            │  │  ← Biome 1
//   ┌────────┘  └────────┐
//    \       HUB        /   ← 圓形（小朋友 2026-10-15）
//      `--------------`

import * as THREE from 'three';
import { short } from './format.js';
import { biomeFloorTexture } from './biomeArt.js';
import { buildHubGrass } from './hubFloor.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { queueStaticBatch } from './motionMerge.js'; // ⚡ lag v6：bakeStatic 焊完再用顏色／物料表焊法
import { decorateBiome } from './biomes.js';
import { buildHubPark } from './hubPark.js';
import { boost } from './events.js';
import { buildBiomeBorders } from './biomeBorders.js';
import { buildMeteorDecor } from './meteorDecor.js'; // ☄️ Issue #10：Hub 圍牆頂同生態區山丘嘅發光隕石、水晶
import { makeSign, dynamicSign, makeLabel, THEMES } from './signs.js';
import { BOSSES, BIOME_BASE_MONEY, METEOR_EVENT_ON } from './data/balance.js';
import { BIOMES, BIOME_LENGTH, BIOME_HALF_W, TUNDRA, petBiomeOf, wildPetBiomeOf, GODFALL, STARFALL, GODFALL_RECT, STARFALL_RECT, CROSSROADS, HUB_WEST_GATE, HUB_WEST_LANE, GODFALL_GATE, STARFALL_GATE, CROSSROADS_NAME, inGodfall, inStarfall, inCrossroads } from './data/biomeList.js';
import { buildCelestial } from './celestialWorld.js';
import { isXmasMap, zoneOfMap, XMAS_ZONES, FROSTWAY, FROSTWAY_NAME, GATE_BEAM_Y, inXmasWorld, xmasZoneAt, MINE_ROOMS, MINE_NAME, inXmasMine, mineFloorAt } from './data/xmasBiomes.js'; // 🐉 Issue #41：4 個聖誕生態區（好遠嘅東北面）
import { buildXmasWorldArt } from './xmasWorldArt.js'; // ⚔️🌠 Issue #38：Godfall + Starfall + 🌗 Crossroads（Hub 西面）

// ---- 地圖尺寸（想改大細就改呢度）----
import { HUB, HUB_WALL_H, XMAS_SQUARE, inXmasSquare } from './hubShape.js';
import { WINTER_EVENT_ON } from './data/winter.js'; // 🎄 Issue #33：12 月先有 Christmas Square
import { fenceMat, roundBox } from './fences.js'; // 🪵 圍牆裝飾
import { GATE_LANE, YARD, LAB_DOOR, LAB, LAB_DOOR_Z, ARENA, BEACH, BEACH_PIER, GYM, GYM_DOOR, labStatus } from './labShape.js';
import { SNOW_ARENA, SNOW_ARENA_NAME, inSnowArena } from './snowArenaShape.js'; // ☃️ Issue #31 Evil Snowman
import { YETI_CAVE, YETI_CAVE_NAME, inYetiCave } from './yetiShape.js'; // 🧊 Issue #33 Yeti 冰洞
import { MINI_FIELD, MINI_FIELD_NAME, inMiniMap } from './miniFieldShape.js'; // 🎮 Issue #33 小遊戲場（自己一個地圖）
import { FORGE_HALL_NAME, inForgeHall, forgeHallWalkable } from './runeForgeShape.js'; // 🔮 Issue #38 Ice Forge 入面（好遠嘅東北面）
import { AA_LAB_NAME, inAaLab, aaLabWalkable } from './aaLabShape.js'; // 🧪 12-13 Admin Abuse 劇本：爛咗嘅實驗室（好遠嘅東面）
import { AA20_NAME, inAa20, aa20Walkable } from './aa20Shape.js'; // 🤖 12-20 Admin Abuse：Robot Krampus 天空冰台
import { beach } from './secretBeach.js';
import { inHalloween, hwWalkable, hwZoneAt } from './halloweenShape.js'; // 🎃 Halloween 世界（好遠嘅西邊）
import { inHell } from './hellShape.js'; // 🔥 Halloween World 2
import { inRodeo } from './rodeoShape.js'; // 🤠 Catch & Tame（好遠嘅東邊，Issue #16）
export { HUB };
const HUB_TOP_HALF = Math.sqrt(HUB.r ** 2 - HUB.cz ** 2); // 頂嗰條直線有幾闊（一半）
// 生態區大細喺 src/data/biomeList.js（Issue #17 小朋友：「enlarge biome areas」→ 52×86，以前 42×62）
export { BIOME_LENGTH };
export const STEM = { minX: -BIOME_HALF_W, maxX: BIOME_HALF_W, minZ: -6 * BIOME_LENGTH, maxZ: 0 }; // 直嘅通道（小朋友 2026-10-15：生態區大啲、長啲）；Biome 7 喺閘門後面，另外計（KINGDOM）
// Biome 7 Enchanted Kingdom：Biome 6 座山頂條橋盡頭嗰道閘門後面；閘門開咗先行得入（kingdom.open，main.js 睇日期）
export const kingdom = { open: false };
// 小朋友 2026-10-17：入咗閘門之後地面要同閘門一樣高（天空王國），仲要大啲
export const KINGDOM_Y = 13; // 天空王國高度 = Biome 6 山頂（10 層 × 1.3 米）
export const KINGDOM_RECT = { minX: -75, maxX: 75, minZ: -6 * BIOME_LENGTH - 200, maxZ: -6 * BIOME_LENGTH }; // 小朋友：要好大（150 × 200 米）
// 王國野生動物出現嘅範圍（x 一半闊）：兩邊留俾魔法森林，中間冇樹，動物易睇（Issue #14，animals.js／enchanted.js 用）
export const KINGDOM_PET_HALF_X = 42;
// ❄️ Biome 8 Winter Tundra（Issue #25）：小朋友：要喺所有生態區最尾、Kingdom 後面嗰幅牆拆咗，直接行入去（同一塊地）
// → 王國後面（z -716…-896），一樣喺天空島嘅高度（KINGDOM_Y）；皇宮大門開咗做通道，兩邊都行得過
export const tundra = { open: false }; // 王國開咗 + TUNDRA_ON 先開（main.js 每格設定）
export const TUNDRA_RECT = { minX: -60, maxX: 60, minZ: KINGDOM_RECT.minZ - 180, maxZ: KINGDOM_RECT.minZ }; // 120 × 180 米
export const TUNDRA_ARRIVE = { x: 0, z: TUNDRA_RECT.maxZ - 16, rotY: 0 }; // 控制台傳送：大門後面，望住雪原
// 🧊 秘密（Issue #25 小朋友：推得郁嘅冰磚 → 秘密隧道 → 盡頭一間封住嘅房，之後做 Fusion）：喺左邊石崖入面
export const TUNDRA_TUNNEL_Z = TUNDRA_RECT.minZ + 62; // 隧道口（左邊崖）
export const TUNDRA_TUNNEL = { minX: TUNDRA_RECT.minX - 34, maxX: TUNDRA_RECT.minX + 3, minZ: TUNDRA_TUNNEL_Z - 2.3, maxZ: TUNDRA_TUNNEL_Z + 2.3 };
// 🧬 Issue #25 小朋友：「make the chamber A LOT BIGGER」→ 以前 19 × 18 米，而家 61 × 52 米嘅橢圓形大洞（Fusion 祭壇，src/fusionChamber.js）
export const TUNDRA_CHAMBER = { minX: TUNDRA_TUNNEL.minX - 57, maxX: TUNDRA_TUNNEL.minX + 4, minZ: TUNDRA_TUNNEL_Z - 26, maxZ: TUNDRA_TUNNEL_Z + 26 };
// 洞係橢圓形：行唔出洞壁（m = 離邊幾多米）
export const inTundraChamber = (x, z, m = 0) => {
  const C = TUNDRA_CHAMBER;
  const rx = (C.maxX - C.minX) / 2 - 1.5 - m;
  const rz = (C.maxZ - C.minZ) / 2 - 1.5 - m;
  return ((x - (C.minX + C.maxX) / 2) / rx) ** 2 + ((z - TUNDRA_TUNNEL_Z) / rz) ** 2 <= 1;
};
export const tundraSecret = { open: false }; // 冰磚推開咗先行得入隧道（tundraSecret.js）
const inR = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
export const inTundra = (x, z) => (x > TUNDRA_RECT.minX - 6 && x < TUNDRA_RECT.maxX + 6 && z > TUNDRA_RECT.minZ - 6 && z <= TUNDRA_RECT.maxZ) || inR(TUNDRA_TUNNEL, x, z) || inR(TUNDRA_CHAMBER, x, z);
// ⚔️🌠 Issue #38：Godfall + Starfall（Hub 西閘出去）；open = 解鎖咗（state.newBiomesOpen，main.js 每格設定）
export const celestial = { open: false };
// 🐉 Issue #41：聖誕生態區（❄️ Frostway Portal 傳送去）；open = 開咗（state.xmasBiomesClosed 控制面板可以閂）
export const xmasWorld = { open: true };
export const xmasRoot = new THREE.Group(); // 成個聖誕世界（閂咗就收埋）
// 行得嘅範圍：大道 + 4 個生態區 + 4 道閘口（生態區同大道中間有條 2 米嘅縫，淨係閘口過得）
function xmasWalkable(x, z, radius) {
  const r = radius + WALL_THICKNESS / 2;
  const inRect = (q) => x >= q.minX + r && x <= q.maxX - r && z >= q.minZ + r && z <= q.maxZ - r;
  if (inRect(FROSTWAY)) return true;
  for (const zn of XMAS_ZONES) {
    if (inRect(zn.rect)) return true;
    const g = zn.gate;
    if (x >= g.x - g.halfW + r && x <= g.x + g.halfW - r && z > g.z - 4 && z < g.z + 4) return true;
  }
  return false;
}
const GOD_DOOR = { minX: GODFALL_GATE.x - GODFALL_GATE.halfW, maxX: GODFALL_GATE.x + GODFALL_GATE.halfW, minZ: GODFALL_GATE.z - 4, maxZ: GODFALL_GATE.z + 4 };
const STAR_DOOR = { minX: STARFALL_GATE.x - STARFALL_GATE.halfW, maxX: STARFALL_GATE.x + STARFALL_GATE.halfW, minZ: STARFALL_GATE.z - 4, maxZ: STARFALL_GATE.z + 4 };
const KINGDOM_DOOR = { minX: -3.4, maxX: 3.4, minZ: -6 * BIOME_LENGTH - 4, maxZ: -6 * BIOME_LENGTH + 3 }; // 閘門個窿（接住條橋同入面嘅樓梯）

const WALL_HEIGHT = HUB_WALL_H; // 小朋友 2026-10-22：「Hub 圍牆高啲」→ 3.5 → 7 米（數值喺 hubShape.js）
const WALL_THICKNESS = 1;

export { BIOMES }; // 名同顏色喺 src/data/biomeList.js（Discord bot 都用）

// 每個生態區嘅範圍（i = 0 係 Biome 1）
export function biomeRect(i) {
  if (i === 6) return KINGDOM_RECT; // Biome 7 王國：另外一塊（闊啲、長啲、高 KINGDOM_Y）
  if (i === TUNDRA) return TUNDRA_RECT; // ❄️ Biome 8 雪原：好遠嘅北邊另一塊
  if (i === GODFALL) return GODFALL_RECT; // ⚔️ Issue #38：Hub 西北
  if (i === STARFALL) return STARFALL_RECT; // 🌠 Issue #38：Hub 西南
  if (isXmasMap(i)) return zoneOfMap(i).rect; // 🐉 Issue #41：聖誕生態區（好遠嘅東北面）
  const maxZ = STEM.maxZ - i * BIOME_LENGTH;
  return { minX: STEM.minX, maxX: STEM.maxX, minZ: maxZ - BIOME_LENGTH, maxZ };
}

// 玩家而家喺邊？（Hub 或者第幾個生態區）
export function whereIs(x, z) {
  if (inRodeo(x)) return 'Catch & Tame'; // 🤠 無限地圖（src/rodeo.js）
  if (inSnowArena(x, z)) return SNOW_ARENA_NAME; // ☃️ Issue #31
  if (inYetiCave(x, z)) return YETI_CAVE_NAME; // 🧊 Issue #33
  if (inMiniMap(x, z)) return MINI_FIELD_NAME; // 🎮 Issue #33
  if (inForgeHall(x, z)) return FORGE_HALL_NAME; // 🔮 Issue #38
  if (inAaLab(x, z)) return AA_LAB_NAME; // 🧪 12-13 Admin Abuse
  if (inAa20(x, z)) return AA20_NAME; // 🤖 12-20 Admin Abuse
  if (inXmasMine(x, z)) return `${MINE_NAME} · Floor ${mineFloorAt(x) + 1}`; // ⛏️ Issue #41
  if (inXmasWorld(x, z)) { // 🐉 Issue #41
    const zn = xmasZoneAt(x, z);
    return zn ? BIOMES[zn.map].name : FROSTWAY_NAME;
  }
  if (inGodfall(x, z)) return BIOMES[GODFALL].name; // ⚔️ Issue #38
  if (inStarfall(x, z)) return BIOMES[STARFALL].name; // 🌠 Issue #38
  if (inCrossroads(x, z) && Math.hypot(x - HUB.cx, z - HUB.cz) > HUB.r - 0.3) return CROSSROADS_NAME; // 🌗 兩個生態區中間條大道
  if (inHalloween(x, z)) return hwZoneAt(x, z); // 🎃 Halloween 世界：'🎃 Spawn Ruins'、'Pumpkin Graveyard'…（halloweenShape.js）
  // Hub 大門外面（Issue #2）：前院、實驗室、圓形 Boss Arena（好遠，經傳送門去）
  if (z > ARENA.z - ARENA.r - 5) return 'Boss Arena';
  if (labStatus.gone && x >= GYM.minX && x <= GYM.maxX && z >= GYM.minZ && z <= GYM.maxZ) return 'Gym'; // 實驗室爆咗：原位係 Gym
  if (z > LAB_DOOR_Z + 0.5 && !labStatus.gone) return 'Laboratory';
  if (x > BEACH.minX && z > BEACH.minZ && z < BEACH.maxZ) return 'Secret Beach';
  if (WINTER_EVENT_ON && inXmasSquare(x, z, -0.5)) return 'Hub'; // 🎄 Christmas Square 都算 Hub（Issue #33）
  if (z > STEM.maxZ && Math.hypot(x - HUB.cx, z - HUB.cz) > HUB.r - 0.3) return 'Outside the Park';
  if (z > STEM.maxZ) return 'Hub';
  if (inTundra(x, z)) return BIOMES[TUNDRA].name; // ❄️ Issue #25（連秘密隧道）
  const i = Math.min(6, Math.floor((STEM.maxZ - z) / BIOME_LENGTH)); // 王國（Biome 7）後半段都係王國（唔好變咗雪原）
  return BIOMES[i].name;
}

// ---- 撞嘢 ----
// 圓形障礙物（樹、箱、跑步機…），玩家行唔穿
export const colliders = [];
export function addCollider(x, z, r) {
  colliders.push({ x, z, r });
}

// 一個點（加埋公仔嘅闊度 radius）行唔行得到？
// 夜晚：生態區入口鎖住（有道閘）
export const gate = { locked: false, mesh: null };
// Hub 底大門（ANIMAL RESCUE PARK）：圖鑑有 25 隻先開（Issue #2）；開咗先行得出去前院同實驗室
export const parkGate = { open: false };
// 💪 Gym（小朋友 2026-10-18）：open = 開咗門（行得入去）；main.js 每格畫面設定
export const gymArea = { open: false };

// ---- 石台（可以跳上去企）----
// { minX, maxX, minZ, maxZ, top }：top 係台面有幾高
export const platforms = [];
// bottom（可以唔俾）：塊台有幾厚 → 例如天橋，下面夠高就可以喺下面行過（唔會當牆）
export function addPlatform(rect, top, bottom = null) {
  const p = { ...rect, top, bottom };
  platforms.push(p);
  return p;
}
// 🪵 跳得過嘅矮圍欄（Issue #17 小朋友：「Make the hub fences permeable or jumpable」）
// 唔用圓形 collider（點都擋住），改做一條薄薄嘅石台：喺地面行就好似牆咁擋住（動物、NPC 都過唔到），
// 跳起（腳高過 FENCE_TOP - STEP_UP）就跳得過，仲可以企喺圍欄頂。只可以打直／打橫（x 或 z 固定）
export const FENCE_TOP = 1.2;
export function addFenceLine(x1, z1, x2, z2, thick = 0.5) {
  return addPlatform({ minX: Math.min(x1, x2) - thick / 2, maxX: Math.max(x1, x2) + thick / 2, minZ: Math.min(z1, z2) - thick / 2, maxZ: Math.max(z1, z2) + thick / 2 }, FENCE_TOP);
}
// 圓形圍欄（Issue #17 圓形 Safety Zoo）：一個圓環，gap = 閘口（角度 gapA 左右 gapHalf 唔擋）
export function addFenceRing(cx, cz, r, gapA = -Math.PI / 2, gapHalf = 0, thick = 0.5) {
  const p = { ring: true, cx, cz, rr: r, thick, gapA, gapHalf, top: FENCE_TOP, bottom: null };
  platforms.push(p);
  return p;
}
function onRing(p, x, z, m) {
  const d = Math.hypot(x - p.cx, z - p.cz);
  if (Math.abs(d - p.rr) > p.thick / 2 + m) return false;
  if (!p.gapHalf) return true;
  let a = Math.atan2(z - p.cz, x - p.cx) - p.gapA;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) * p.rr >= p.gapHalf - m; // 閘口（gapHalf 係米：沿住個圓量）；公仔有闊度，閘口要窄返少少
}
// 🔥 圓形台（Hell 嘅轉石／石島）：{ cx, cz, r }；長方形就睇 minX…maxZ（m = 額外闊度）
const onPlat = (p, x, z, m = 0) => (p.ring ? onRing(p, x, z, m) : p.r ? (x - p.cx) ** 2 + (z - p.cz) ** 2 <= (p.r + m) ** 2 : x >= p.minX - m && x <= p.maxX + m && z >= p.minZ - m && z <= p.maxZ + m);
const HEADROOM = 2.2; // 喺天橋下面行要幾高位
const STEP_UP = 0.45; // 低過呢個高度嘅台，行過去自動踏上去（例如跑步機）

// 喺 (x, z) 腳下最高嘅台面（腳嘅高度 feetY 要夠高先企得上去）；冇台就係地面 0
export function groundAt(x, z, feetY) {
  let ground = 0;
  for (const p of platforms) {
    if (p.top <= feetY + STEP_UP && onPlat(p, x, z)) ground = Math.max(ground, p.top);
  }
  return ground;
}

// 太高嘅石台就好似牆咁擋住（要跳先上到）
function platformWall(x, z, radius, feetY) {
  for (const p of platforms) {
    // 矮嘅樓梯級唔計公仔闊度（級太淺，計埋就會俾第二級擋住，踏唔上第一級）
    if (p.bottom !== null && feetY + HEADROOM < p.bottom) continue; // 喺天橋下面行過
    const m = p.top - feetY <= STEP_UP * 2.2 ? 0 : radius;
    if (feetY + STEP_UP < p.top && (p.ring ? onRing(p, x, z, m) : p.r ? (x - p.cx) ** 2 + (z - p.cz) ** 2 < (p.r + m) ** 2 : x > p.minX - m && x < p.maxX + m && z > p.minZ - m && z < p.maxZ + m)) return true;
  }
  return false;
}
// feetY：玩家腳嘅高度。太矮嘅時候，石台就好似牆咁擋住（要跳先上到）
export function isWalkable(x, z, radius, feetY = 0) {
  // 🎃 Halloween 世界：自己一套範圍（夜晚閘、普通地圖都唔理）
  // 🔥 Hell（Halloween World 2）：高過你嘅熔岩石當牆（唔係會行咗入石入面跌落熔岩）
  if (inHalloween(x, z)) return hwWalkable(x, z, radius) && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius) && (!inHell(x, z) || !platformWall(x, z, radius, feetY));
  if (inSnowArena(x, z)) return Math.hypot(x - SNOW_ARENA.x, z - SNOW_ARENA.z) <= SNOW_ARENA.r - radius; // ☃️ Snow Arena（雪人 Boss 唔擋路，佢隻手拍落嚟先危險）
  if (inYetiCave(x, z)) return Math.hypot(x - YETI_CAVE.x, z - YETI_CAVE.z) <= YETI_CAVE.r - 1.5 - radius && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius); // 🧊 Yeti 冰洞
  if (inMiniMap(x, z)) return Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) <= MINI_FIELD.r - 0.9 - radius && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius); // 🎮 小遊戲場
  if (inForgeHall(x, z)) return forgeHallWalkable(x, z, radius) && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius); // 🔮 Ice Forge 入面
  if (inAaLab(x, z)) return aaLabWalkable(x, z, radius); // 🧪 12-13 Admin Abuse：爛咗嘅實驗室
  if (inAa20(x, z)) return aa20Walkable(x, z, radius); // 🤖 12-20 Admin Abuse：天空冰台
  if (inXmasMine(x, z)) { // ⛏️ Issue #41：礦洞（圓形）
    const room = MINE_ROOMS[mineFloorAt(x)];
    return Math.hypot(x - room.x, z - room.z) <= room.r - 1.2 - radius && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius);
  }
  if (inXmasWorld(x, z)) return xmasWorld.open && xmasWalkable(x, z, radius) && !platformWall(x, z, radius, feetY) && colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius); // 🐉 Issue #41：夜晚都開
  if (gate.locked && z < 0.8 && !(x < CROSSROADS.maxX && z > GODFALL_RECT.minZ - 2)) return false; // 閘口落咗，入唔到通道（⚔️ Godfall 喺 Hub 西面，唔關）
  if (platformWall(x, z, radius, feetY)) return false;
  const r = radius + WALL_THICKNESS / 2; // 牆有一半厚度企喺地圖入面
  const inRect = (rect) =>
    x >= rect.minX + r && x <= rect.maxX - r && z >= rect.minZ + r && z <= rect.maxZ - r;
  const inHub = z >= HUB.minZ + r && Math.hypot(x - HUB.cx, z - HUB.cz) <= HUB.r - r;
  // 通道向下伸入 Hub 少少，等兩部分接得順，唔會喺接口卡住
  const stemIntoHub = { ...STEM, maxZ: 8 };
  const outside = parkGate.open && (inRect(GATE_LANE) || inRect(YARD) || (!labStatus.gone && (inRect(LAB_DOOR) || inRect(LAB))) || (beach.open && (inRect(BEACH) || inRect(BEACH_PIER))) || (gymArea.open && (inRect(GYM) || inRect(GYM_DOOR))));
  if (Math.hypot(x - ARENA.x, z - ARENA.z) <= ARENA.r - r) return colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius); // 圓形 Arena：圓形力場牆擋住
  const inKingdom = kingdom.open && (inRect(biomeRect(6)) || inRect(KINGDOM_DOOR));
  // ❄️ Biome 8：同王國駁住（maxZ 伸入王國少少，接口唔會卡）；秘密隧道推開冰磚先入得
  const inSnow = tundra.open && (inRect({ ...TUNDRA_RECT, maxZ: TUNDRA_RECT.maxZ + 4 }) || (tundraSecret.open && (inRect(TUNDRA_TUNNEL) || inTundraChamber(x, z, r))));
  const inSquare = WINTER_EVENT_ON && inXmasSquare(x, z, r); // 🎄 Issue #33：Hub 東面嘅 Christmas Square
  // ⚔️🌠 Issue #38：Hub 西閘 → 大道 → 兩道閘 → Godfall／Starfall（未解鎖：西閘關住）
  const inSky = celestial.open && (inRect(HUB_WEST_LANE) || inRect(CROSSROADS) || inRect(GOD_DOOR) || inRect(STAR_DOOR) || inRect(GODFALL_RECT) || inRect(STARFALL_RECT));
  if (!inHub && !inRect(stemIntoHub) && !outside && !inKingdom && !inSnow && !inSquare && !inSky) return false;
  return colliders.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + radius);
}

// ---- 起成個世界 ----
// 回傳一個 update(dt, time) 俾主迴圈每格畫面叫，用嚟郁水、雀、雪
export function buildWorld(scene) {
  const animators = [];

  addHubFloor(scene);
  const staticRoot = new THREE.Group(); // 唔會郁嘅裝飾先放埋呢度，最後焊埋
  animators.push(buildHubPark(staticRoot, scene));

  // ⚔️🌠 Issue #38：兩個新生態區 + 大道全部放喺 celestialRoot：未解鎖（celestial.open）成組收埋，Hub 望唔到（解鎖嗰刻「completely different」）
  const celestialRoot = new THREE.Group();
  scene.add(celestialRoot);
  BIOMES.forEach((biome, i) => {
    const rect = biomeRect(i);
    if (i === GODFALL || i === STARFALL) { // ⚔️🌠 Issue #38：地板、閘門、裝飾全部喺 celestialWorld.js；Boss 牌掛喺閘門橫樑上面
      const host = new THREE.Group();
      const g = i === GODFALL ? GODFALL_GATE : STARFALL_GATE;
      host.position.set(g.x, 0, g.z);
      host.rotation.y = i === GODFALL ? 0 : Math.PI; // 牌面向大道
      celestialRoot.add(host);
      addBossSign(host, i, 0, { scale: 1.45, beamY: 10.6 });
      return;
    }
    if (isXmasMap(i)) { // 🐉 Issue #41：閘門、地板、裝飾喺 xmasWorldArt.js；Boss 牌掛喺閘門橫樑上面，面向大道
      const zn = zoneOfMap(i);
      const host = new THREE.Group();
      host.position.set(zn.gate.x, 0, zn.gate.z);
      host.rotation.y = zn.north ? 0 : Math.PI;
      xmasRoot.add(host);
      addBossSign(host, i, 0, { scale: 1.3, beamY: GATE_BEAM_Y });
      return;
    }
    // Biome 7：成個王國喺 KINGDOM_Y 高；地板由 enchanted.js 起
    const host = i === 6 || i === TUNDRA ? kingdomHost(scene) : scene; // ❄️ 雪原同王國一樣高
    if (i !== 6 && i !== TUNDRA) addFloor(scene, rect, biome.floor, i === 3 ? 0.03 : 0.1, i); // 王國、雪原自己起地板
    const gateZ = i === 6 ? rect.maxZ - 8 : i === TUNDRA ? rect.maxZ - 12 : rect.maxZ - 0.5; // ❄️ 雪原：皇宮後面就係雪原大門
    addBanner(host, biome.name, gateZ, i);
    addBossSign(host, i, gateZ); // 掛喺大門橫樑上面（Issue #17）
    animators.push(decorateBiome(staticRoot, i, rect, scene));
  });

  // 圍牆：通道（直）+ Hub 頂嘅兩截直線 + Hub 個圓弧（大門口留個窿）
  const wallMaterial = new THREE.MeshStandardMaterial({ map: stoneTexture() });
  // 生態區兩邊同最尾：唔再係石牆，改做好高嘅山丘（每個生態區唔同樣，見 biomeBorders.js）
  // 圍牆而家放入 staticRoot 一齊焊埋（以前每幅牆一個 draw call）
  addWall(staticRoot, -HUB_TOP_HALF, 0, STEM.minX, 0, wallMaterial);
  addWall(staticRoot, STEM.maxX, 0, HUB_TOP_HALF, 0, wallMaterial);
  decorateWall(staticRoot, -HUB_TOP_HALF, 0, STEM.minX, 0, 0, 1, wallMaterial, 0);
  decorateWall(staticRoot, STEM.maxX, 0, HUB_TOP_HALF, 0, 0, 1, wallMaterial, 1);
  buildBiomeBorders(staticRoot);
  if (METEOR_EVENT_ON) animators.push(buildMeteorDecor(staticRoot, { scene, sky, bake: bakeStatic })); // 2026-10-22：仲有撞擊坑、裂縫、地標、飄浮水晶、巨型隕石、北極光
  const a0 = Math.asin(-HUB.cz / HUB.r); // 右上角（z = 0）嘅角度
  const a1 = Math.PI - a0; // 左上角
  const SEGMENTS = 60;
  const arc = (a) => [HUB.cx + Math.cos(a) * HUB.r, HUB.cz + Math.sin(a) * HUB.r];
  for (let i = 0; i < SEGMENTS; i++) {
    const [x1, z1] = arc(a0 + ((a1 - a0) * i) / SEGMENTS);
    const [x2, z2] = arc(a0 + ((a1 - a0) * (i + 1)) / SEGMENTS);
    if (Math.abs((x1 + x2) / 2) < 3.2 && z1 > HUB.cz) continue; // 大門口
    if (WINTER_EVENT_ON && (x1 + x2) / 2 > 0 && (z1 + z2) / 2 > XMAS_SQUARE.openZ0 && (z1 + z2) / 2 < XMAS_SQUARE.openZ1) continue; // 🎄 去 Christmas Square 嘅大窿
    if ((x1 + x2) / 2 < 0 && (z1 + z2) / 2 > HUB_WEST_GATE.z0 && (z1 + z2) / 2 < HUB_WEST_GATE.z1) {
      // ⚔️🌠 Issue #38：西閘（celestialWorld.js 起道門）。未開之前（小朋友：「remove this blud」）呢截係普通圍牆，開咗先收埋
      addWall(westGateFill, x1, z1, x2, z2, wallMaterial, 0.15);
      const fx = (x1 + x2) / 2, fz = (z1 + z2) / 2, fd = Math.hypot(HUB.cx - fx, HUB.cz - fz);
      decorateWall(westGateFill, x1, z1, x2, z2, (HUB.cx - fx) / fd, (HUB.cz - fz) / fd, wallMaterial, i);
      continue;
    }
    addWall(staticRoot, x1, z1, x2, z2, wallMaterial, 0.15);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const d = Math.hypot(HUB.cx - mx, HUB.cz - mz);
    decorateWall(staticRoot, x1, z1, x2, z2, (HUB.cx - mx) / d, (HUB.cz - mz) / d, wallMaterial, i);
  }

  // 🎄 Issue #33：Christmas Square 三幅牆（北、東、南）+ 雪地；西面駁住 Hub 個圓
  if (WINTER_EVENT_ON) {
    const Q = XMAS_SQUARE;
    const edgeX = (z) => HUB.cx + Math.sqrt(Math.max(0, HUB.r ** 2 - (z - HUB.cz) ** 2)) - 0.6; // 圓牆喺呢個 z 嘅 x
    const walls = [
      [edgeX(Q.minZ), Q.minZ, Q.maxX, Q.minZ, 0, 1],
      [Q.maxX, Q.minZ, Q.maxX, Q.maxZ, -1, 0],
      [Q.maxX, Q.maxZ, edgeX(Q.maxZ), Q.maxZ, 0, -1],
    ];
    for (const [x1, z1, x2, z2, nx, nz] of walls) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.ceil(len / 6);
      for (let i = 0; i < n; i++) {
        const ax = x1 + ((x2 - x1) * i) / n;
        const az = z1 + ((z2 - z1) * i) / n;
        const bx = x1 + ((x2 - x1) * (i + 1)) / n;
        const bz = z1 + ((z2 - z1) * (i + 1)) / n;
        addWall(staticRoot, ax, az, bx, bz, wallMaterial, 0.15);
        decorateWall(staticRoot, ax, az, bx, bz, nx, nz, wallMaterial, i + 7);
      }
    }
    const fw = Q.maxX - (HUB.r - 6);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(fw, 1, Q.maxZ - Q.minZ + 1), new THREE.MeshStandardMaterial({ map: noiseTexture(0xf1f6fc, 0.035, fw / 4, (Q.maxZ - Q.minZ) / 4), roughness: 0.95 }));
    floor.position.set(Q.maxX - fw / 2, -0.52, (Q.minZ + Q.maxZ) / 2);
    floor.receiveShadow = true;
    floor.userData.noSnow = true;
    scene.add(floor);
  }

  // 雲：而家喺 ambience.js（會飄、跟天空變色）
  bakeStatic(staticRoot, scene);
  scene.add(westGateFill); // ⚔️🌠 西閘未開時嘅普通圍牆（celestialWorld.js 控制 visible）
  animators.push(buildCelestial(scene, celestialRoot)); // ⚔️🌠 Issue #38：自己分區焊（離遠就成區唔畫）
  scene.add(xmasRoot); // 🐉 Issue #41：聖誕世界（xmasWorldArt.js；閂咗成組收埋）
  const xmasArt = buildXmasWorldArt(xmasRoot);
  animators.push((dt, t) => {
    xmasRoot.visible = xmasWorld.open;
    if (xmasRoot.visible) xmasArt?.(dt, t, xmasCam);
  });
  addSky(scene);
  addGate(scene);

  return (dt, time) => {
    animators.forEach((update) => update && update(dt, time));
    animateBossSigns(time);
    // 閘口慢慢升起／降落
    const target = gate.locked ? 0 : -6.5;
    gate.mesh.position.y += (target - gate.mesh.position.y) * Math.min(1, dt * 2);
  };
}

function addFloor(scene, rect, color, variation, i = -1) {
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(w, 1, d),
    new THREE.MeshStandardMaterial({ map: biomeFloorTexture(i, w, d) || noiseTexture(color, variation, w / 4, d / 4) }),
  );
  floor.position.set(rect.minX + w / 2, -0.5, rect.minZ + d / 2);
  floor.receiveShadow = true;
  scene.add(floor);
}

// Biome 7 嘅牌等放喺王國嘅高度
let kHost = null;
function kingdomHost(scene) {
  if (!kHost) {
    kHost = new THREE.Group();
    kHost.position.y = KINGDOM_Y;
    scene.add(kHost);
  }
  return kHost;
}

// 圓形 Hub 地板（頂嗰截 z < 0 切走）：Issue #8 重做，有紋理 + 大範圍深淺，喺 hubFloor.js
function addHubFloor(scene) {
  buildHubGrass(scene, HUB);
}

// 圍牆裝飾（小朋友 2026-10-19：要型啲）：頂邊石、城垛、每隔幾段一條粗柱（柱頂石球）、
// 向 Hub 嗰面掛旗同爬藤。(nx, nz) = 向 Hub 中間嘅方向；i = 第幾段（決定邊度起柱／掛旗）
const BANNER_COLORS = [0x2e7d32, 0xffb300, 0x1565c0, 0xc62828];
function decorateWall(root, x1, z1, x2, z2, nx, nz, stone, i) {
  const coping = fenceMat(0xd7ccc8, { roughness: 0.8 });
  const dark = fenceMat(0x8d8378, { roughness: 0.9 });
  const ivy = fenceMat(0x388e3c, { roughness: 0.9 });
  const gold = fenceMat(0xffc107, { metalness: 0.6, roughness: 0.35 });
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ry = -Math.atan2(z2 - z1, x2 - x1);
  const put = (g, m, x, y, z, rot = ry, shadow = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rot;
    mesh.castShadow = shadow;
    root.add(mesh);
    return mesh;
  };
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  // 頂邊石 + 底腳線 + 半腰一條石線（圍牆高咗，中間加條線先唔會成幅好悶）
  put(new THREE.BoxGeometry(len + 0.2, 0.28, WALL_THICKNESS + 0.3), coping, mx, WALL_HEIGHT + 0.14, mz);
  put(new THREE.BoxGeometry(len + 0.15, 0.45, WALL_THICKNESS + 0.18), dark, mx, 0.22, mz, ry, false);
  put(new THREE.BoxGeometry(len + 0.12, 0.3, WALL_THICKNESS + 0.16), dark, mx, WALL_HEIGHT * 0.5, mz, ry, false);
  // 城垛：一嚿嚿凸起
  const n = Math.max(1, Math.round(len / 1.6));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    put(roundBox(0.75, 0.55, WALL_THICKNESS + 0.1, 0.08), coping, x1 + (x2 - x1) * t, WALL_HEIGHT + 0.55, z1 + (z2 - z1) * t);
  }
  // 爬藤（隨機幾嚿，向 Hub 嗰面）
  for (let k = 0; k < 3; k++) {
    const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    const r = h - Math.floor(h);
    if (r > 0.55) continue;
    const t = 0.2 + 0.6 * ((k + r) / 3);
    const vh = (1.2 + r * 2) * (WALL_HEIGHT / 3.5) * 0.8; // 牆高咗，爬藤都長啲
    put(new THREE.BoxGeometry(0.5 + r * 0.6, vh, 0.12), ivy, x1 + (x2 - x1) * t + nx * (WALL_THICKNESS / 2 + 0.04), WALL_HEIGHT - vh / 2, z1 + (z2 - z1) * t + nz * (WALL_THICKNESS / 2 + 0.04), ry, false);
  }
  if (i % 5 !== 0) return;
  // 粗柱 + 柱頂石球
  const px = x1;
  const pz = z1;
  put(roundBox(1.6, WALL_HEIGHT + 1.3, 1.6, 0.12), stone, px, (WALL_HEIGHT + 1.3) / 2, pz);
  put(roundBox(1.9, 0.3, 1.9, 0.08), coping, px, WALL_HEIGHT + 1.45, pz);
  put(new THREE.SphereGeometry(0.5, 12, 8), coping, px, WALL_HEIGHT + 2.05, pz);
  // 旗（向 Hub）：金色棍 + 一幅布 + 白色圓形徽號
  if (nx === 0 && nz === 0) return;
  const c = BANNER_COLORS[(i / 5) % BANNER_COLORS.length | 0];
  const bx = px + nx * 0.86;
  const bz = pz + nz * 0.86;
  const fy = Math.atan2(nx, nz);
  // 牆高咗：旗都大啲、長啲
  put(new THREE.BoxGeometry(1.6, 0.1, 0.1), gold, bx, WALL_HEIGHT + 0.6, bz, fy, false);
  put(new THREE.BoxGeometry(1.4, 3.2, 0.05), fenceMat(c, { roughness: 0.9 }), bx, WALL_HEIGHT - 1.0, bz, fy, false);
  put(new THREE.ConeGeometry(0.7, 0.55, 3), fenceMat(c, { roughness: 0.9 }), bx, WALL_HEIGHT - 2.87, bz, fy, false).rotation.z = Math.PI;
  put(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16), fenceMat(0xfffde7), bx + nx * 0.04, WALL_HEIGHT - 0.7, bz + nz * 0.04, 0, false).rotation.set(Math.PI / 2, fy, 0, "YXZ");
}

// 一幅直線牆，由 (x1,z1) 去 (x2,z2)；extra = 兩頭加長幾多（轉角位唔會有窿）
function addWall(scene, x1, z1, x2, z2, material, extra = WALL_THICKNESS) {
  const length = Math.hypot(x2 - x1, z2 - z1) + extra;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(length, WALL_HEIGHT, WALL_THICKNESS), material);
  wall.position.set((x1 + x2) / 2, WALL_HEIGHT / 2, (z1 + z2) / 2);
  wall.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  wall.castShadow = true;
  wall.receiveShadow = true;
  scene.add(wall);
}

// ⚔️🌠 Issue #38：Hub 西閘位嘅普通圍牆（未開 Godfall/Starfall 時見到；celestialWorld.js 開閘就收埋）
export const westGateFill = new THREE.Group();
export const xmasCam = new THREE.Vector3(); // 🐉 Issue #41：main.js 每格抄鏡頭位置（落雪跟住你）
export const BIOME_THEMES = [THEMES.green, THEMES.blue, THEMES.orange, THEMES.ice, THEMES.purple, THEMES.wood, THEMES.purple, THEMES.ice, { top: '#ffd54f', bottom: '#f9a825', border: '#8d6e00', text: '#ffffff' }, { top: '#5c6bc0', bottom: '#1a237e', border: '#0d1240', text: '#ffffff' }, THEMES.orange, THEMES.purple, THEMES.wood, THEMES.ice]; // 🐉 Issue #41 聖誕 4 區 · ⚔️🌠 Issue #38：金、星空藍
const PILLAR_COLORS = [0x6d4c41, 0x546e7a, 0x8d6e63, 0xb3e5fc, 0x4a3b52, 0x5d5d5d, 0xffd54f, 0x90caf9, 0xfff3d6, 0x283593, 0xc62828, 0xf06292, 0x8d6e63, 0x81d4fa];

// 每個生態區入口：兩條方柱 + 橫樑 + 大牌（好似一道門）
function addBanner(scene, text, z, i) {
  const pillar = new THREE.MeshStandardMaterial({ color: PILLAR_COLORS[i], roughness: 0.7 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.5 });
  for (const x of [STEM.minX + 1.2, STEM.maxX - 1.2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.5, 1.0), pillar);
    p.position.set(x, 3.25, z);
    p.castShadow = true;
    scene.add(p);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), cap);
    top.position.set(x, 6.6, z);
    scene.add(top);
    addCollider(x, z, 0.8);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(STEM.maxX - STEM.minX - 2, 0.5, 0.6), pillar);
  beam.position.set(0, 5.75, z); // Issue #17：低咗少少，上面放 Boss 牌
  scene.add(beam);
  const board = makeSign(text, STEM.maxX - STEM.minX - 6, 2.2, BIOME_THEMES[i]);
  board.position.set(0, 4.45, z);
  scene.add(board);
}

// Boss 牌（小朋友叫佢「recommended sign」）：要幾多 Speed／IQ，你夠唔夠
// Issue #17：以前細細塊企喺入口左邊，Hub 重新排位之後成日俾攤位遮住、睇唔到 →
// 而家掛喺每個生態區大門橫樑上面（高高、正中間、面向行入嚟嘅玩家），好大塊；
// 外面一圈發光框：夠晒 = 綠色「✅ READY!」，未夠 = 紅色「⚠️ TRAIN MORE」；頂上仲有個會浮嘅大字
const bossSigns = [];
const SIGN_W = 13;
const SIGN_H = 3.7;
const SIGN_Y = 8.1; // 牌中間嘅高度（大門橫樑喺 5.75；唔好太高，Hub 望過去唔好俾頂嘅 HUD 遮住）
function addBossSign(scene, i, z, { scale = 0, beamY = 0 } = {}) {
  const group = new THREE.Group();
  group.position.set(0, 0, z + 0.45); // 喺大門橫樑前面少少
  if (scale) { // ⚔️🌠 Issue #38：新閘門高啲：底座企喺 beamY
    group.scale.setScalar(scale);
    group.position.y = beamY - 6.1 * scale;
    group.position.z = z + 1.4;
  } else if (i === TUNDRA) { // ❄️ 小朋友：雪原個牌太細 → 放大 1.7 倍，底座照樣企喺橫樑上面（雪原好闊，遠遠都睇到）
    group.scale.setScalar(1.7);
    group.position.y = 5.9 - 6.1 * 1.7;
  }
  scene.add(group);
  const tilt = new THREE.Group(); // 微微向前傾，由下面望上去睇得清楚啲
  tilt.position.y = SIGN_Y;
  tilt.rotation.x = 0.12;
  group.add(tilt);
  const sign = dynamicSign(SIGN_W, SIGN_H);
  sign.mesh.position.z = 0.08;
  tilt.add(sign.mesh);
  // 發光框（Bloom 會令佢發光）+ 後面一塊深色板（由生態區入面望返出去唔會見到反轉嘅字）
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff1744, toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W + 0.7, SIGN_H + 0.7), glowMat);
  tilt.add(glow);
  const back = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.9, SIGN_H + 0.9, 0.12), new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8 }));
  back.position.z = -0.1;
  tilt.add(back);
  // 金色底座：塊牌企喺大門橫樑上面
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc107, metalness: 0.6, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 1.2, 0.3, 0.9), gold);
  base.position.y = 6.1;
  group.add(base);
  // 頂上會浮嘅大字（Sprite：點望都係正面）
  const icon = makeLabel([{ text: '⚠️ TRAIN MORE', color: '#ff8a80' }], 2.6);
  icon.position.y = SIGN_Y + SIGN_H / 2 + 1.3;
  group.add(icon);
  bossSigns.push({ i, sign, glowMat, icon, ready: null });
}

// 每格畫面：發光框一閃一閃、頂上個字上下浮（buildWorld 嘅 update 叫）
function animateBossSigns(time) {
  for (const b of bossSigns) {
    b.icon.position.y = SIGN_Y + SIGN_H / 2 + 1.3 + Math.sin(time * 2.2 + b.i) * 0.25;
    const k = 1.2 + Math.sin(time * 3 + b.i) * 0.5;
    b.glowMat.color.setHex(b.ready ? 0x00e676 : 0xff1744).multiplyScalar(k);
  }
}

const fmt = short; // K／M／B／T（src/format.js）
export function updateBossSigns(speed, iq) {
  for (const b of bossSigns) {
    const { i, sign } = b;
    const boss = BOSSES[i];
    const need = boss.speed * boost.bossSpeed; // Troll Frenzy：×1,000,000
    const speedOk = speed >= need;
    const iqOk = iq >= boss.iq;
    const ready = speedOk && iqOk;
    b.ready = ready;
    const want = [];
    if (!speedOk) want.push(`+${fmt(need - speed)} Speed`);
    if (!iqOk) want.push(`+${fmt(boss.iq - iq)} IQ`);
    sign.draw(ready ? THEMES.green : THEMES.red, [
      { text: `${boost.bossSpeed > 1 ? '🤡 TROLL ' : ''}👹 BOSS: ${boss.name.toUpperCase()}`, size: 0.15, color: '#ffeb3b' },
      { text: `RECOMMENDED: ⚡ ${fmt(need)} Speed · 🧠 ${fmt(boss.iq)} IQ`, size: 0.115 },
      { text: `You: ⚡ ${fmt(speed)} ${speedOk ? '✔' : '✘'} · 🧠 ${fmt(iq)} ${iqOk ? '✔' : '✘'}`, size: 0.1, color: ready ? '#b9f6ca' : '#ffcdd2' },
      { text: ready ? '✅ READY! Go rescue!' : `⚠️ Train more: ${want.join(' · ')}`, size: 0.12, color: ready ? '#ffffff' : '#fff59d' },
      { text: `Pets from here: $${fmt(BIOME_BASE_MONEY[wildPetBiomeOf(i)])}+/sec (heavier = more)`, size: 0.08, color: '#fff59d' },
    ]);
    b.icon.userData.setLines([ready ? { text: '✅ READY!', color: '#69f0ae' } : { text: '⚠️ TRAIN MORE', color: '#ff8a80' }]);
  }
}

// 將一大堆唔會郁嘅嘢「焊埋」：同一種物料嘅全部合併做一件
// 幾千件變幾十件，電腦畫得快好多，樣子完全一樣
// opts.batch = false：之後有代碼會逐件開關／換呢啲焊件（例如地塊皮膚）→ 唔好再焊（lag v6）
export function bakeStatic(root, scene, { batch = true } = {}) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const key = `${o.material.uuid}|${o.castShadow}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, castShadow: o.castShadow, geometries: [] });
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(o.matrixWorld);
    buckets.get(key).geometries.push(g);
  });
  const made = [];
  for (const { material, castShadow, geometries } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.baked = true; // 🎄 Winter Event（winterHub.js）：焊埋咗嘅靜態 mesh 先會鋪雪
    scene.add(mesh);
    made.push(mesh);
  }
  // ⚡ lag v6（Issue #39）：8 秒冇變過就再焊（顏色／物料表焊法，motionMerge.js），每隻物料一個 draw call → 幾個；樣一樣，物料一改即刻拆返
  if (batch) queueStaticBatch(made);
}

// 入口鐵閘：日頭收埋喺地底，夜晚升起
function addGate(scene) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.7, roughness: 0.4 });
  const width = STEM.maxX - STEM.minX;
  // ⚡ Issue #38：65 條鐵枝 + 3 條橫樑以前係 68 件（連影 ≈ 250 次 draw call，日頭收埋喺地底都照畫）→ 焊埋做 2 件，樣一樣
  const bars = [];
  for (let x = STEM.minX + 0.5; x <= STEM.maxX - 0.5; x += 0.8) bars.push(new THREE.BoxGeometry(0.15, 6, 0.15).translate(x, 3, 0));
  const barMesh = new THREE.Mesh(mergeGeometries(bars), metal);
  barMesh.castShadow = true;
  g.add(barMesh);
  g.add(new THREE.Mesh(mergeGeometries([1.2, 3.5, 5.8].map((y) => new THREE.BoxGeometry(width, 0.25, 0.2).translate(0, y, 0))), metal));
  const sign = makeSign([{ text: 'CLOSED AT NIGHT', size: 0.36 }, { text: 'Come back in the morning!', size: 0.24 }], 6, 1.6, THEMES.dark);
  sign.position.set(0, 2.4, 0.15);
  g.add(sign);
  g.position.set(0, -6.5, 0.3);
  scene.add(g);
  gate.mesh = g;
}

// 舊名，方便其他檔案用：一塊寫咗字嘅牌
export function makeTextPlane(text, width, height, theme = THEMES.dark) {
  return makeSign(text, width, height, theme);
}

// 天空：上面深藍、地平線淺色嘅漸變（日夜會轉色）
// 2026-10-18 靚啲：有太陽（光暈）、黃昏喺生態區方向落山、夜晚有月光；daynight.js 每格更新
export const sky = {
  uniforms: {
    top: { value: new THREE.Color(0x3d8fe0) },
    bottom: { value: new THREE.Color(0xcfeaff) },
    sunDir: { value: new THREE.Vector3(0.3, 0.6, -0.7).normalize() },
    sunColor: { value: new THREE.Color(0xfff1d6) },
    sunAmt: { value: 1 },
    moonDir: { value: new THREE.Vector3(-0.45, 0.5, -0.75).normalize() },
    moonAmt: { value: 0 },
  },
};
function addSky(scene) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(450, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: sky.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 vPos; void main() { vPos = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`, // .xyww：天空永遠喺最遠嗰層（Issue #29：低畫質縮短可視距離都唔會切走個天）
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunAmt;
        uniform vec3 moonDir; uniform float moonAmt; varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float h = clamp(d.y * 1.6, 0.0, 1.0);
          vec3 col = mix(bottom, top, pow(h, 0.7));
          // 地平線一條光帶
          col += bottom * 0.12 * (1.0 - smoothstep(0.0, 0.18, abs(d.y)));
          // 太陽：光暈 + 圓碟
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * sunAmt * (pow(s, 10.0) * 0.16 + pow(s, 90.0) * 0.45);
          float m = max(dot(d, normalize(moonDir)), 0.0);
          col += vec3(0.55, 0.65, 0.95) * moonAmt * pow(m, 24.0) * 0.4;
          // 天空本身唔好光過發光門檻（唔係成個畫面會朦晒），淨係太陽／月亮個碟會發光
          col = min(col, vec3(0.93));
          col += sunColor * sunAmt * smoothstep(0.9993, 0.9997, s) * 1.6;
          // 月亮：細細嘅白碟 + 淡藍光暈
          col += vec3(1.0, 1.0, 0.96) * moonAmt * smoothstep(0.9986, 0.9991, m) * 1.5;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  dome.onBeforeRender = (renderer, scene, camera) => dome.position.copy(camera.position);
  scene.add(dome);
}

// 有少少斑點嘅顏色紋理，等地板唔會死板一片
export function noiseTexture(color, variation, repeatX = 1, repeatY = 1) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const base = new THREE.Color(color);
  const c = new THREE.Color();
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      c.copy(base).offsetHSL(0, 0, (Math.random() - 0.5) * variation);
      ctx.fillStyle = `#${c.getHexString()}`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

// 石磚牆紋理
function stoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8a8478'; // 磚之間嘅灰
  ctx.fillRect(0, 0, 128, 128);
  const shades = ['#c9c1b0', '#bdb5a3', '#d3cbbb', '#b8af9c'];
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 ? 16 : 0;
    for (let col = -1; col < 4; col++) {
      ctx.fillStyle = shades[(row * 3 + col + 4) % shades.length];
      ctx.fillRect(col * 32 + offset + 2, row * 32 + 2, 28, 28);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, WALL_HEIGHT / 3.5); // 牆高咗：磚嘅大細唔變（多幾行磚）
  return texture;
}

