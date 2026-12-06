// 🎮 Christmas 小遊戲場（Issue #33／#34）
// 2026-12-06 小朋友：「THE MINIGAME EVENT TELEPORTS YOU TO A MAP AND PUT IT ELSEWHERE」
// → 場地搬咗去好遠嘅自己一個地圖（MINI_FIELD）；Hub 東半邊淨係留一個 🎮 傳送門（MINI_PORTAL，撳 E 傳送過去）
// 冇 THREE：world.js（isWalkable／whereIs）同 xmasGames.js 都用
export const MINI_FIELD = { x: 3200, z: -400, r: 14 };
export const MINI_FIELD_NAME = '🎮 Mini Game';
export const MINI_PORTAL = { x: 22.5, z: 28 }; // Hub 入面嘅傳送門
export const inMiniMap = (x, z) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r + 60;
export const inMiniField = (x, z, m = 0) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r - m;
