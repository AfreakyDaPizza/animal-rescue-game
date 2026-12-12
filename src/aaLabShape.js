// 🧪 12-13 Admin Abuse 劇本（Issue #38）：地圖崩塌之後你喺「Krampus 嘅秘密實驗室」醒返（爛晒、結晒冰）
// 好似 Snow Arena／Ice Forge 咁，起喺好遠嘅東面（x 5200；Catch & Tame 係 x 3600–4400，唔撞）
// 冇 THREE：world.js（isWalkable／whereIs）同 aaLab.js 都用
//
// 本地座標（lx, lz）= 世界 (AA_LAB.x + lx, AA_LAB.z + lz)；-z = 向前（醒返嗰間房 → 大堂 → 封咗嘅大門 → Krampus 圓形房）
//   醒返房      lx -9…9，   lz -14…6
//   🧱 裂牆     lz -14（中間 lx -3…3 打爛咗先過到）
//   大堂        lx -18…18， lz -58…-14（💥 Gunner 喺左邊冰籠、☢️ 5 粒輻射碎片）
//   🥷 秘密房    lx 18…30，  lz -44…-30（輻射碎片搵齊先開）
//   🚪 大閘     lz -58（中間 lx -4…4，用 Keycard 先開）
//   😈 Krampus 房：圓形，圓心 (0, -84)，半徑 22
export const AA_LAB = { x: 5200, z: 0 };
export const AA_LAB_NAME = '🧪 Ruined Lab';
export const aaLabFlags = { wall: false, side: false, door: false, fight: false }; // aaLab.js 設定（打爛牆、秘密房開咗、大閘開咗、打緊 Krampus = 關門）

export const WAKE = { x0: -9, x1: 9, z0: -14, z1: 6 };
export const HALL = { x0: -18, x1: 18, z0: -58, z1: -14 };
export const SIDE = { x0: 18, x1: 30, z0: -44, z1: -30 };
export const SIDE_DOOR = { z0: -40, z1: -34 }; // 大堂 → 秘密房（x = 18）
export const WALL_GAP = { x0: -3, x1: 3, z: -14 }; // 裂牆
export const DOOR = { x0: -4, x1: 4, z: -58 }; // 大閘
export const ARENA = { x: 0, z: -84, r: 22 };

export const WAKE_SPOT = { x: 0, z: 2, rotY: 0 }; // 醒返：望住裂牆（-z）
export const CRACK_SPOT = { x: 0, z: -12.6 }; // 企喺度撳 E 打牆
export const GUNNER_CELL = { x: -14.5, z: -27 }; // 💥 Gunner 冰籠（左邊牆）
export const RANGER_SPOT = { x: 26, z: -37 }; // 🥷 Collab Ranger + 鐵砧
export const ANVIL_SPOT = { x: 23.4, z: -37 };
export const DOOR_SPOT = { x: 0, z: -55.5 }; // 撳 E 用 Keycard
export const ARENA_IN = { x: 0, z: -68, rotY: 0 }; // 入咗大閘企喺度（望住 Krampus）；暈低都喺度重新嚟過
export const KRAMPUS_HOME = { x: 0, z: -92 };
// ☢️ 5 粒輻射碎片（有啲收喺雜物後面）
export const SHARD_SPOTS = [
  { x: -6, z: -21 }, // 大堂入口左邊（Issue #38：以前喺醒返房 (7.2, -9.5)，小朋友話攞唔到 → 搬出大堂）
  { x: -15.6, z: -50.5 }, // 大堂左上角（倒咗嘅架後面）
  { x: 15.2, z: -19 }, // 大堂右邊（漏水管下面）
  { x: 9.5, z: -48 }, // 大堂右上（爛玻璃艙之間）
  { x: -5.5, z: -36 }, // 大堂中間（倒咗嘅橫樑下面）
];

// 擋路嘅嘢（本地圓形：lx, lz, r）—— aaLab.js 起模型時對返
export const AA_LAB_BLOCKS = [
  { x: -6, z: -6, r: 1.6 }, // 醒返房：爛玻璃艙
  { x: 6.5, z: 1.5, r: 1.3 }, // 醒返房：控制台
  { x: -11, z: -45, r: 2.2 }, // 大堂：玻璃艙
  { x: 11, z: -45, r: 2.2 },
  { x: -11, z: -33, r: 2.0 },
  { x: 11, z: -30, r: 2.0 },
  { x: 2.5, z: -24, r: 1.8 }, // 碎石堆
  { x: -4, z: -48, r: 1.5 },
  { x: -12, z: -88, r: 1.6 }, // Krampus 房柱
  { x: 12, z: -88, r: 1.6 },
  { x: -15, z: -74, r: 1.6 },
  { x: 15, z: -74, r: 1.6 },
];

const L = (x, z) => ({ lx: x - AA_LAB.x, lz: z - AA_LAB.z });
export const inAaLab = (x, z) => x > AA_LAB.x - 30 && x < AA_LAB.x + 40 && z > AA_LAB.z - 115 && z < AA_LAB.z + 12;
const inBox = (b, x, z, m) => x >= b.x0 + m && x <= b.x1 - m && z >= b.z0 + m && z <= b.z1 - m;
// 行得嘅範圍
export function aaLabWalkable(x, z, radius = 0.4) {
  const { lx, lz } = L(x, z);
  const m = radius + 0.3;
  // 打爛咗裂牆：中間個窿行得過（以前兩個盒之間有條 1.4 米縫冇計，打爛咗都過唔到，Issue #38）
  const inGap = aaLabFlags.wall && lx > WALL_GAP.x0 + m && lx < WALL_GAP.x1 - m && Math.abs(lz - WALL_GAP.z) < 1.5;
  let ok = inBox(WAKE, lx, lz, m) || inBox(HALL, lx, lz, m) || inGap;
  // 裂牆：未打爛 = 一道牆（醒返房同大堂之間）
  if (ok && Math.abs(lz - WALL_GAP.z) < m && !(aaLabFlags.wall && lx > WALL_GAP.x0 + m && lx < WALL_GAP.x1 - m)) ok = false;
  // 秘密房（開咗先入得）
  if (!ok && aaLabFlags.side) ok = inBox(SIDE, lx, lz, m) || (lx > HALL.x1 - 2 && lx < SIDE.x0 + 2 && lz > SIDE_DOOR.z0 + m && lz < SIDE_DOOR.z1 - m);
  // 大閘 + 短走廊 + 圓形房（開咗先入得；打緊 Krampus 就關門，唔出得返去）
  const inArena = Math.hypot(lx - ARENA.x, lz - ARENA.z) <= ARENA.r - m;
  const inNeck = lx > DOOR.x0 + m && lx < DOOR.x1 - m && lz < DOOR.z + 2 && lz > ARENA.z + ARENA.r - 3;
  if (aaLabFlags.fight) return inArena && blocksOk(lx, lz, radius);
  if (!ok && aaLabFlags.door) ok = inArena || inNeck;
  if (ok && !aaLabFlags.door && lz < HALL.z0 + m) ok = false;
  return ok && blocksOk(lx, lz, radius);
}
function blocksOk(lx, lz, radius) {
  return AA_LAB_BLOCKS.every((b) => Math.hypot(lx - b.x, lz - b.z) >= b.r + radius);
}
