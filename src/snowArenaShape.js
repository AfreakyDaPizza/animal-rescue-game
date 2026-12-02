// ☃️ Evil Snowman 場地（Issue #31 Admin Abuse）：好遠嘅東面（Hub 同 Catch & Tame 中間），好大嘅圓形雪林
// 冇 THREE：world.js（isWalkable／whereIs）同 snowBoss.js 都用
export const SNOW_ARENA = { x: 2400, z: 0, r: 70 };
export const SNOW_ARENA_NAME = '☃️ Snow Arena';
export const inSnowArena = (x, z) => Math.hypot(x - SNOW_ARENA.x, z - SNOW_ARENA.z) < SNOW_ARENA.r + 40;
export const SNOW_ARRIVE = { x: SNOW_ARENA.x, z: SNOW_ARENA.z + 48, rotY: 0 }; // 南邊入場，望住北邊嘅雪人
export const SNOW_EXIT = { x: SNOW_ARENA.x, z: SNOW_ARENA.z + 64 }; // 🏠 出口（唔想打可以走）
