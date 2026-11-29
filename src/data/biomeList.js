// 8 個生態區嘅名同地板顏色（純資料，冇 THREE；world.js 同 Discord bot 都用）
export const BIOMES = [
  { name: 'Biome 1 - Deforestation Site', short: 'Deforestation Site', floor: 0x5f8a2e },
  { name: 'Biome 2 - Polluted Ocean', short: 'Polluted Ocean', floor: 0xd9c38f },
  { name: 'Biome 3 - Bird Poaching Site', short: 'Bird Poaching Site', floor: 0x3f6b2a },
  { name: 'Biome 4 - Arctic Meltdown', short: 'Arctic Meltdown', floor: 0xeef6fa },
  { name: "Biome 5 - Smuggler's Compound", short: "Smuggler's Compound", floor: 0x4a4550 },
  { name: 'Biome 6 - Mining Mountain', short: 'Mining Mountain', floor: 0x8a7f72 },
  { name: 'Biome 7 - Enchanted Kingdom', short: 'Enchanted Kingdom', floor: 0x9fa8da },
  { name: 'Biome 8 - Winter Tundra', short: 'Winter Tundra', floor: 0xeef4fb }, // ❄️ Issue #25（2026-11-29）
];

// ❄️ Biome 8 Winter Tundra（Issue #25）：地圖上係 BIOMES[7]，但寵物嘅 biome 數字 7、8、9 已經俾咗 🎃 Halloween
// （BIOME_BASE_MONEY、REPRODUCE_SECONDS、圖鑑獎勵都係跟寵物嘅 biome 數字）→ 雪原寵物用 10
export const TUNDRA = 7; // 地圖（BIOMES、BOSSES、障礙物）用嘅號碼
export const TUNDRA_PET_BIOME = 10; // 寵物資料（animal.biome、錢、繁殖時間）用嘅號碼
export const petBiomeOf = (b) => (b === TUNDRA ? TUNDRA_PET_BIOME : b); // 地圖號碼 → 寵物號碼
export const mapBiomeOf = (b) => (b === TUNDRA_PET_BIOME ? TUNDRA : b); // 寵物號碼 → 地圖號碼

// 生態區大細（Issue #17 小朋友：「enlarge biome areas」→ 42×62 → 52×86）
// 放喺呢度（冇 import）：world.js、enchanted.js、labShape.js、meteorDecor.js 都用，唔會兜圈 import
export const BIOME_LENGTH = 86; // 每個生態區有幾長（z）
export const BIOME_HALF_W = 26; // 生態區通道一半闊（x：-26…26）
