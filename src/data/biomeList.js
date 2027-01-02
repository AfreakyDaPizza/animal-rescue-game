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

// 生態區大細（Issue #17 小朋友：「enlarge biome areas」→ 42×62 → 52×86）
// 放喺呢度（冇 import）：world.js、enchanted.js、labShape.js、meteorDecor.js 都用，唔會兜圈 import
export const BIOME_LENGTH = 86; // 每個生態區有幾長（z）
export const BIOME_HALF_W = 26; // 生態區通道一半闊（x：-26…26）

// ---- ⚔️🌠 Issue #38（2026-12-11）→ Issue #41（2027-01-02）：Godfall + Starfall ----
// 以前：Hub 西閘 → 🌗 Celestial Crossroads → 北 Godfall／南 Starfall（已拆）
// 小朋友 2027-01-02：「the tundra biome at the end wall will be the starfall heights biome first then godfall」
// → 一條直路（好似其他生態區）：… 👑 Kingdom → ❄️ Winter Tundra →（雪原尾牆右邊嘅 🌠 星門）→ 星光樓梯落 13 米
//   → 🌠 Starfall Heights（永遠夜晚）→（月牙石拱 + 峽谷）→ ⚔️ Godfall（金光白天）
//
//   z -1310 ┌──── ⚔️ GODFALL（Boss 喺北面）────┐
//   z -1134 └──────────┐ 金閘 ┌────────────────┘
//                      │峽谷 │   ← BETWEEN_BIOMES_SPAWN（兩個生態區中間）
//   z -1108 ┌──────────┘月拱 └────────────────┐
//           │  🌠 STARFALL（Boss 喺北面）      │
//   z  -932 └──────────┐ 月閘 ┌────────────────┘
//                      │樓梯 │ 13 米 → 0 米
//   z  -896 ═══ ❄️ Tundra 尾牆（星門 x = 30，天空島高度 13）═══
// 📅 Issue #38（2026-12-12 小朋友）：2027-01-03 先開；到咗呢日（本地時間）自動開。改日子改呢行就得（'YYYY-MM-DD'）
export const CELESTIAL_OPEN_DATE = '2027-01-03';
export function isCelestialDateOpen(now = new Date()) {
  const [y, m, d] = CELESTIAL_OPEN_DATE.split('-').map(Number);
  return now >= new Date(y, m - 1, d); // 當日 00:00 本地時間起
}
export const CHAIN_X = 30; // 星門、樓梯、兩個生態區中線（x）：雪原尾牆右邊（左邊係結冰瀑布，中間係冰王座）
export const CELESTIAL_X = CHAIN_X; // 舊名（animals.js 用）
export const TUNDRA_END_Z = -6 * BIOME_LENGTH - 380; // = world.js TUNDRA_RECT.minZ（-896）
export const CHAIN_SKY_Y = 13; // = world.js KINGDOM_Y（雪原天空島高度）
// 🌠 星門通道（平地，穿過雪原尾崖）+ 星光樓梯（30 級，每級 0.433 米 × 0.6 米）
export const STAR_PASS = { minX: CHAIN_X - 5, maxX: CHAIN_X + 5, minZ: TUNDRA_END_Z - 16, maxZ: TUNDRA_END_Z + 4 }; // z -912 … -892（y 13）
export const STAR_STAIR = { minX: CHAIN_X - 5, maxX: CHAIN_X + 5, z0: TUNDRA_END_Z - 16, z1: TUNDRA_END_Z - 34, steps: 30 }; // z -912 → -930
export const STARFALL_GATE = { x: CHAIN_X, z: TUNDRA_END_Z - 36, halfW: 5 }; // 閘口（Starfall 南邊）
export const STARFALL_RECT = { minX: CHAIN_X - 60, maxX: CHAIN_X + 60, minZ: STARFALL_GATE.z - 176, maxZ: STARFALL_GATE.z }; // 120 × 176 米
export const GODFALL_GATE = { x: CHAIN_X, z: STARFALL_RECT.minZ - 26, halfW: 5 }; // 閘口（Godfall 南邊）
export const GODFALL_RECT = { minX: CHAIN_X - 60, maxX: CHAIN_X + 60, minZ: GODFALL_GATE.z - 176, maxZ: GODFALL_GATE.z }; // 120 × 176 米
// 🏞️ 峽谷（Starfall 北牆月拱 → Godfall 金閘）
export const CHAIN_LINK = { minX: CHAIN_X - 6, maxX: CHAIN_X + 6, minZ: GODFALL_RECT.maxZ - 4, maxZ: STARFALL_RECT.minZ + 4 };
// 🎬 俾故事片／控制台用嘅位（rotY：0 = 望北 -z，π = 望南 +z）
export const BETWEEN_BIOMES_SPAWN = { x: CHAIN_X, z: (STARFALL_RECT.minZ + GODFALL_RECT.maxZ) / 2, y: 0, rotY: 0 }; // 峽谷中間：後面 Starfall，前面 Godfall 金閘
export const GODFALL_BIOME_SPAWN = { x: CHAIN_X, z: GODFALL_RECT.maxZ - 14, y: 0, rotY: 0 }; // 入咗閘，望住天上把聖劍同光柱
export const STARFALL_BIOME_SPAWN = { x: CHAIN_X, z: STARFALL_RECT.maxZ - 14, y: 0, rotY: 0 }; // 落完樓梯入咗閘，望住流星同水晶塔
export const STARFALL_ARRIVE = { x: CHAIN_X, z: TUNDRA_END_Z + 10, y: CHAIN_SKY_Y, rotY: 0 }; // 雪原入面，星門前面
// 🏔️ Titan Peaks 活動（titan agent）：Godfall 入面一個空嘅大理石圓場（半徑 TITAN_PEAKS_SITE.r 米入面冇裝飾）
export const TITAN_PEAKS_SITE = { x: CHAIN_X, z: GODFALL_RECT.maxZ - 62, r: 18, biome: GODFALL, name: 'Biome 9 - Godfall' };
export const inRectXZ = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
export const inGodfall = (x, z) => inRectXZ(GODFALL_RECT, x, z);
export const inStarfall = (x, z) => inRectXZ(STARFALL_RECT, x, z);
export const inStarStair = (x, z) => x > STAR_PASS.minX - 1 && x < STAR_PASS.maxX + 1 && z > STAR_STAIR.z1 - 2 && z < TUNDRA_END_Z - 0.5; // 星門通道 + 樓梯（雪原尾牆外面）
export const inChainLink = (x, z) => inRectXZ({ ...CHAIN_LINK, minZ: GODFALL_RECT.maxZ, maxZ: STARFALL_RECT.minZ }, x, z, 1);
// 舊 🌗 Crossroads + 舊兩個生態區嘅位（Hub 西面；而家行唔到）：舊存檔／卡住嘅玩家送返 Hub（main.js）
export const OLD_CELESTIAL_AREA = { minX: -165, maxX: -36, minZ: -180, maxZ: 205 };
export const HUB_WEST_GATE = { z: 10.5, z0: 6.6, z1: 14.4 }; // 舊 Hub 西閘位（aaStory.js 12-13 片尾影呢度；hubWalls.js 呢截牆而家一直都係普通牆）

// 🎨 美術座標（godfallArt.js／starfallArt.js 照舊用舊位置起，之後成組搬去新位置）
//   Godfall：平移；Starfall：轉 180°（閘口由北面變南面，Boss 喺北面），冇鏡像 → 字、燈全部照舊
export const ART_X = -100;
export const ART_GODFALL_RECT = { minX: -160, maxX: -40, minZ: -176, maxZ: 0 };
export const ART_STARFALL_RECT = { minX: -160, maxX: -40, minZ: 24, maxZ: 200 };
export const ART_GODFALL_GATE = { x: ART_X, z: 0, halfW: 5 };
export const ART_STARFALL_GATE = { x: ART_X, z: 24, halfW: 5 };
export const ART_TITAN_SITE = { x: ART_X, z: -62, r: 18 };
// 美術座標（ax, az）→ 世界座標：rot 0 = 平移，π = 轉 180°
export const GOD_FRAME = { ax: ART_GODFALL_GATE.x, az: ART_GODFALL_GATE.z, wx: GODFALL_GATE.x, wz: GODFALL_GATE.z, rot: 0 };
export const STAR_FRAME = { ax: ART_STARFALL_GATE.x, az: ART_STARFALL_GATE.z, wx: STARFALL_GATE.x, wz: STARFALL_GATE.z, rot: Math.PI };
export const artToWorld = (f, x, z) => (f.rot ? [f.wx - (x - f.ax), f.wz - (z - f.az)] : [f.wx + (x - f.ax), f.wz + (z - f.az)]);

