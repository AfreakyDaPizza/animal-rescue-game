import { HUB_EXPANSION_ON, RING_SPOTS } from './data/hubExpansion.js';
// 🎮 Christmas 小遊戲場（Issue #33／#34）
// 2026-12-06 小朋友：「THE MINIGAME EVENT TELEPORTS YOU TO A MAP AND PUT IT ELSEWHERE」
// → 場地搬咗去好遠嘅自己一個地圖（MINI_FIELD）；Hub 東半邊淨係留一個 🎮 傳送門（MINI_PORTAL，撳 E 傳送過去）
// 冇 THREE：world.js（isWalkable／whereIs）同 xmasGames.js 都用
export const MINI_FIELD = { x: 3200, z: -400, r: 26 }; // 2026-12-06 小朋友：「make the minigame maps even bigger」→ 14 → 26 米
export const MINI_FIELD_NAME = '🎮 Mini Game';
// 2026-12-06 小朋友：「put the minigame to another spot where the christmas tree was」→ 聖誕樹以前喺 Hub 嘅位（11, 50.5，搬入 Christmas Square 之前）
export const MINI_PORTAL = HUB_EXPANSION_ON ? RING_SPOTS.miniPortal : { x: 11, z: 50.5 }; // 🎄 Issue #41：12 月 25 號擴建之後搬去外面嗰圈木地板 // Hub 入面嘅傳送門（面向 Hub 中間）
export const inMiniMap = (x, z) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r + 60;
export const inMiniField = (x, z, m = 0) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r - m;
