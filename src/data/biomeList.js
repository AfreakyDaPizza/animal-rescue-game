// 8 個生態區嘅名同地板顏色（純資料，冇 THREE；world.js 同 Discord bot 都用）
import { XMAS_BIOME_INFO, XMAS_MAP, XMAS_PET } from './xmasBiomes.js';
export const BIOMES = [
  { name: 'Biome 1 - Deforestation Site', short: 'Deforestation Site', floor: 0x5f8a2e },
  { name: 'Biome 2 - Polluted Ocean', short: 'Polluted Ocean', floor: 0xd9c38f },
  { name: 'Biome 3 - Bird Poaching Site', short: 'Bird Poaching Site', floor: 0x3f6b2a },
  { name: 'Biome 4 - Arctic Meltdown', short: 'Arctic Meltdown', floor: 0xeef6fa },
  { name: "Biome 5 - Smuggler's Compound", short: "Smuggler's Compound", floor: 0x4a4550 },
  { name: 'Biome 6 - Mining Mountain', short: 'Mining Mountain', floor: 0x8a7f72 },
  { name: 'Biome 7 - Enchanted Kingdom', short: 'Enchanted Kingdom', floor: 0x9fa8da },
  { name: 'Biome 8 - Winter Tundra', short: 'Winter Tundra', floor: 0xeef4fb }, // ❄️ Issue #25（2026-11-29）
  { name: 'Biome 9 - Godfall', short: 'Godfall', floor: 0xf3ead2 }, // ⚔️ Issue #38（2026-12-11）
  { name: 'Biome 10 - Starfall', short: 'Starfall', floor: 0x1a2350 }, // 🌠 Issue #38（2026-12-11）
  ...XMAS_BIOME_INFO.map(({ name, short, floor }) => ({ name, short, floor })), // 🐉 Issue #41：4 個聖誕生態區（地圖 10–13，寵物 13–16；src/data/xmasBiomes.js）
];

// ❄️ Biome 8 Winter Tundra（Issue #25）：地圖上係 BIOMES[7]，但寵物嘅 biome 數字 7、8、9 已經俾咗 🎃 Halloween
// （BIOME_BASE_MONEY、REPRODUCE_SECONDS、圖鑑獎勵都係跟寵物嘅 biome 數字）→ 雪原寵物用 10
export const TUNDRA = 7; // 地圖（BIOMES、BOSSES、障礙物）用嘅號碼
export const TUNDRA_PET_BIOME = 10; // 寵物資料（animal.biome、錢、繁殖時間）用嘅號碼
// ⚔️🌠 Issue #38：Godfall 地圖 8 → 寵物 11；Starfall 地圖 9 → 寵物 12
export const GODFALL = 8;
export const STARFALL = 9;
export const GODFALL_PET_BIOME = 11;
export const STARFALL_PET_BIOME = 12;
const MAP_TO_PET = { [TUNDRA]: TUNDRA_PET_BIOME, [GODFALL]: GODFALL_PET_BIOME, [STARFALL]: STARFALL_PET_BIOME };
const PET_TO_MAP = { [TUNDRA_PET_BIOME]: TUNDRA, [GODFALL_PET_BIOME]: GODFALL, [STARFALL_PET_BIOME]: STARFALL };
XMAS_MAP.forEach((m, i) => { MAP_TO_PET[m] = XMAS_PET[i]; PET_TO_MAP[XMAS_PET[i]] = m; }); // 🐉 Issue #41：聖誕生態區 地圖 10–13 ↔ 寵物 13–16
export const petBiomeOf = (b) => MAP_TO_PET[b] ?? b; // 地圖號碼 → 寵物號碼
export const mapBiomeOf = (b) => PET_TO_MAP[b] ?? b; // 寵物號碼 → 地圖號碼
// 🗑️ Issue #39（2026-12-13 小朋友：「delete the godfall and starfall pets」）：Godfall／Starfall 自己嘅 12 隻寵物刪咗。
// 等小朋友揀新寵物之前，野生動物借用其他生態區嘅寵物（寵物號碼 → 借邊個生態區嘅寵物）：
//   ⚔️ Godfall（11）→ 👑 Enchanted Kingdom 嘅魔法動物（6）；🌠 Starfall（12）→ ❄️ Winter Tundra 嘅冰雪動物（10）
// 寵物本身唔變（仍然係 Kingdom／Tundra 寵物，錢、圖鑑都跟返佢自己嘅生態區）
export const WILD_POOL_ALIAS = { [GODFALL_PET_BIOME]: 6, [STARFALL_PET_BIOME]: TUNDRA_PET_BIOME };
export const wildPetBiomeOf = (mapB) => { const b = petBiomeOf(mapB); return WILD_POOL_ALIAS[b] ?? b; }; // 地圖號碼 → 野生動物用邊個寵物號碼嘅寵物

// ---- ⚔️🌠 Issue #38（2026-12-11）：Godfall + Starfall 兩個新生態區（Hub 西面）----
// 小朋友：Admin Abuse 片完「you return to hub … spawned in the godfall biome and between the starfalls biome」
// → Hub 西牆（頂嗰條路嘅西頭，z ≈ 10.5）開道閘 → 🌗 Celestial Crossroads（一條東西向大道）
//   北面 ⚔️ Godfall（白金大理石、白天），南面 🌠 Starfall（永遠夜晚）；兩道閘門面對面，你企喺中間
//
//          ┌───── ⚔️ GODFALL（z 0 … -176）─────┐
//          └──────────┐ 閘 ┌───────────────────┘
//   🌗 Crossroads      (-100, 12)  ←──────────── Hub 西閘（-36, 10.5）
//          ┌──────────┘ 閘 └───────────────────┐
//          └───── 🌠 STARFALL（z 24 … 200）────┘
// 📅 Issue #38（2026-12-12 小朋友）：「the 2 new ones arent included at sunday and its expected to release at Jan 3rd sunday」
// → Godfall + Starfall 唔喺 12-13 Admin Abuse 開；到咗呢日（本地時間）自動開。改日子改呢行就得（'YYYY-MM-DD'）
export const CELESTIAL_OPEN_DATE = '2027-01-03';
export function isCelestialDateOpen(now = new Date()) {
  const [y, m, d] = CELESTIAL_OPEN_DATE.split('-').map(Number);
  return now >= new Date(y, m - 1, d); // 當日 00:00 本地時間起
}
export const CELESTIAL_X = -100; // 兩個生態區同大道嘅中線（x）
export const CROSSROADS = { minX: -128, maxX: -38, minZ: 0, maxZ: 24 }; // 🌗 大道（東頭駁住 Hub 西閘）
export const HUB_WEST_GATE = { z: 10.5, z0: 6.6, z1: 14.4 }; // Hub 圓牆拆咗嘅一段（z0…z1）
export const HUB_WEST_LANE = { minX: -40, maxX: -31, minZ: 7.4, maxZ: 13.6 }; // 穿過 Hub 牆條路
export const GODFALL_RECT = { minX: -160, maxX: -40, minZ: -176, maxZ: 0 }; // 120 × 176 米
export const STARFALL_RECT = { minX: -160, maxX: -40, minZ: 24, maxZ: 200 }; // 120 × 176 米
export const GODFALL_GATE = { x: CELESTIAL_X, z: 0, halfW: 5 }; // 閘口（大道北邊）
export const STARFALL_GATE = { x: CELESTIAL_X, z: 24, halfW: 5 }; // 閘口（大道南邊）
// 🎬 俾 Admin Abuse 故事片用嘅位（rotY：0 = 望北 -z，π/2 = 望西 -x，π = 望南 +z）
export const BETWEEN_BIOMES_SPAWN = { x: CELESTIAL_X, z: 12, y: 0, rotY: Math.PI / 2 }; // 大道正中：左（南）Starfall 閘、右（北）Godfall 閘
export const GODFALL_BIOME_SPAWN = { x: CELESTIAL_X, z: -14, y: 0, rotY: 0 }; // 入咗閘，望住天上把聖劍同光柱
export const STARFALL_BIOME_SPAWN = { x: CELESTIAL_X, z: 38, y: 0, rotY: Math.PI }; // 入咗閘，望住流星同水晶塔
// 🏔️ Titan Peaks 活動（titan agent）：Godfall 入面一個空嘅大理石圓場（半徑 TITAN_PEAKS_SITE.r 米入面冇裝飾）
export const TITAN_PEAKS_SITE = { x: CELESTIAL_X, z: -62, r: 18, biome: GODFALL, name: 'Biome 9 - Godfall' };
export const inRectXZ = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
export const inGodfall = (x, z) => inRectXZ(GODFALL_RECT, x, z);
export const inStarfall = (x, z) => inRectXZ(STARFALL_RECT, x, z);
export const inCrossroads = (x, z) => inRectXZ(CROSSROADS, x, z) || inRectXZ({ ...HUB_WEST_LANE, maxX: -34 }, x, z);
export const CROSSROADS_NAME = '🌗 Celestial Crossroads';

// 生態區大細（Issue #17 小朋友：「enlarge biome areas」→ 42×62 → 52×86）
// 放喺呢度（冇 import）：world.js、enchanted.js、labShape.js、meteorDecor.js 都用，唔會兜圈 import
export const BIOME_LENGTH = 86; // 每個生態區有幾長（z）
export const BIOME_HALF_W = 26; // 生態區通道一半闊（x：-26…26）
