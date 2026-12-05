// 🎮 Christmas 小遊戲場地（Issue #33）：好遠嘅東面（雪人場地再過啲），圓形
// 冇 THREE：world.js（isWalkable／whereIs）同 xmasGames.js 都用
export const MINI_FIELD = { x: 3200, z: 0, r: 36 };
export const MINI_FIELD_NAME = '🎮 Mini Game';
export const inMiniField = (x, z) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r + 30;
