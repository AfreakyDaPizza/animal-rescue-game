// 🏔️ TITAN PEAKS 活動 + ⛰️ Mountain Titan 寵物（Issue #38 小朋友 2026-12-11：「new event titan peaks event starts go to the specific biome
//   warned and youll see rocks break through them to get the mountain titan ( make it look good not blocky)」）
// 活動邏輯：src/titanEvent.js；模型：src/mountainTitan.js —— 小朋友可以喺 GitHub 改呢度嘅數字
const MAGIC = 'Magical (not a real animal!)';

export const MOUNTAIN_TITAN = 'Mountain Titan';
// biome 10 = 同 Winter Tundra／Fusion 寵物一樣（Index 新品種獎金 $8M、Happy Machine 時間）
export const TITAN_PETS = [
  { name: MOUNTAIN_TITAN, rarity: 'Legendary', kg: [30000, 50000], emoji: '🗿', from: 'titan', status: MAGIC,
    fact: 'A giant made of a whole mountain, with gold veins, snowy peaks on its shoulders and eagles nesting on it! Not real - but real mountains are home to endangered animals like Snow Leopards, Mountain Gorillas and Golden Eagles.' },
].map((p) => ({ ...p, biome: 10, magical: true }));

// 💰 每隻第一次計就抽一個固定 $/秒（之後唔變）：$6B–$8B
//   = 勁過 🧬 Xenoarch Rex（$4B–$5B），但唔夠 🐲 ULTIMATE Fusion（$15B–$20B）；變異照樣加上去
export const TITAN_PET_MONEY = { [MOUNTAIN_TITAN]: [800e3, 800e3] }; // 小朋友 2026-12-12：「nerf mountain titan to legendary 800k」（以前 Eternal $6B–$8B）

// ⏱️ 活動幾耐（秒）：控制面板／隨機活動用；Admin Abuse 劇本自己有 dur
export const TITAN_EVENT_SECONDS = 600;
// 🪨 要打爛幾多層石，每層要打幾多下（E 或者撳滑鼠）
export const TITAN_LAYER_HITS = [10, 14, 18];
// 📏 行到幾近石陣，石頭先由地底衝出嚟（米）
export const TITAN_RISE_DISTANCE = 55;
