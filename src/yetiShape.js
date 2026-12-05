// 🧊 Yeti Cave（Issue #33）：雪原大瀑布下面嘅秘密地底冰洞（其實喺好遠嘅東面，同雪人場地一樣做法）
// 冇 THREE：world.js（isWalkable／whereIs）同 yetiQuest.js 都用
export const YETI_CAVE = { x: 3000, z: 0, r: 20 };
export const YETI_CAVE_NAME = '🧊 Yeti Cave';
export const inYetiCave = (x, z) => Math.hypot(x - YETI_CAVE.x, z - YETI_CAVE.z) < YETI_CAVE.r + 20;
