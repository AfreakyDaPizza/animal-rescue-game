// 🔮 Ice Forge 入面（Issue #38 Rune 階段）：好似 Yeti Cave／Snow Arena 咁，其實起喺好遠嘅東北面（自己一個「房」）
// 冇 THREE：world.js（isWalkable／whereIs）同 runeForgeHall.js 都用
// 長方形大廳：x ±W，z ±D（中心 FORGE_HALL.x/z）；門喺南邊（+z），Rune Giant 喺北邊（-z）
export const FORGE_HALL = { x: 2400, z: -700, w: 19, d: 17, h: 19 }; // h 16 → 19：Rune Giant v2 舉鎚舉得好高
export const FORGE_HALL_NAME = '🔮 Ice Forge';
const H = FORGE_HALL;
export const inForgeHall = (x, z) => Math.abs(x - H.x) < H.w + 12 && Math.abs(z - H.z) < H.d + 12;
// 行得嘅範圍（牆入面少少）
export const forgeHallWalkable = (x, z, radius) => Math.abs(x - H.x) <= H.w - 1 - radius && z >= H.z - H.d + 1 + radius && z <= H.z + H.d - 1 - radius;
export const FORGE_ARRIVE = { x: H.x, z: H.z + H.d - 3.5, rotY: 0 }; // 入嚟企喺門口，望住 Rune Giant（北）
export const FORGE_EXIT = { x: H.x, z: H.z + H.d - 1.6 }; // 🚪 南牆道門：企喺度撳 E 出返去
export const GIANT = { x: H.x, z: H.z - H.d + 5.2 }; // 🗿 Rune Giant Forger（北牆前面）
export const GIANT_ANVIL = { x: H.x, z: H.z - H.d + 9.6 }; // 佢個大鐵砧（玩家企喺鐵砧前面撳 E）
export const SACRIFICE_SPOT = { x: H.x + 12, z: H.z + 2 }; // 🔨 Sacrifice Anvil（之後先做：小朋友嘅「SACRUFICE PETS TO MAKE BATS AND GEARS」）
export const GOLEM_PEDESTAL = { x: H.x - 12, z: H.z + 2 }; // 🗿 Golem 收藏台
