// 🎮 Christmas 小遊戲大圓場（Issue #33／#34）
// 小朋友 2026-12-05：「the hubs feeling empty and the minigame should be very big and should show in hub」
// → 喺 Hub 東半邊（以前 Holly Train 站／Catch & Tame 嗰度，12 月係空嘅）起一個好大嘅圓形雪場，就喺 Hub 入面玩
// 冇 THREE：world.js（isWalkable）同 xmasGames.js 都用。圍牆兩邊都行唔過（入場／離場靠傳送）
export const MINI_FIELD = { x: 22.5, z: 28, r: 10.5 };
export const MINI_WALL = 0.7; // 圍牆半厚
export const inMiniField = (x, z, m = 0) => Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) < MINI_FIELD.r - m;
// 撞唔撞到圍牆（圓圈附近一條帶）
export const hitsMiniWall = (x, z, radius = 0) => Math.abs(Math.hypot(x - MINI_FIELD.x, z - MINI_FIELD.z) - MINI_FIELD.r) < MINI_WALL + radius;
