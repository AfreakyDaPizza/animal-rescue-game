// 🎮 Christmas 小遊戲寵物（Issue #33，小朋友 2026-12-06）
// 「the 0.1 minigame pet for tree decorater is decorator santa / for the taiga if you catch 100legendaries then youll get taiga golem /
//   for the santa driver you'll get reindeero and santa / for the snow ball fight youll get the snowdilo」
// 第一名有 MINI_PET_CHANCE（0.1%）機會；Taiga Golem 要喺 Tundra Catch & Tame 累積套中 TAIGA_GOLEM_NEED 隻 ⭐ Legendary
// 小朋友可以喺呢度改數值（30e6 = $30M／秒）
const MAGIC = 'Magical (not a real animal!)';
export const MINI_PET_CHANCE = 0.001;
export const TAIGA_GOLEM_NEED = 100;
export const MINI_PETS = [
  { name: 'Decorator Santa', game: 'tree', rarity: 'Mythic', kg: [90, 140], emoji: '🎅', status: MAGIC,
    fact: 'A tiny Santa who decorates every tree he sees! Real Christmas trees are often grown on farms - and a new tree is planted for each one cut.' },
  { name: 'Reindeero and Santa', game: 'driver', rarity: 'Mythic', kg: [150, 260], emoji: '🦌', status: MAGIC,
    fact: 'Reindeero gives Santa a ride! Real reindeer (caribou) walk thousands of kilometres every year - the longest land migration on Earth.' },
  { name: 'Snowdilo', game: 'snowball', rarity: 'Mythic', kg: [8, 18], emoji: '❄️', status: MAGIC,
    fact: 'An armadillo with a snowball shell - it rolls into a ball and you can throw it! Real three-banded armadillos really can roll into a ball.' },
  { name: 'Taiga Golem', game: 'tame', rarity: 'Eternal', kg: [3000, 5000], emoji: '🌲', status: MAGIC,
    fact: 'A giant golem of rock, moss and frozen pine trees that wakes up after you catch 100 Legendaries. The real taiga is the biggest forest on Earth!' },
].map((p) => ({ ...p, biome: 10, magical: true, miniGame: true }));
export const MINI_PET_MONEY = {
  'Decorator Santa': [25e6, 45e6],
  'Reindeero and Santa': [25e6, 45e6],
  Snowdilo: [25e6, 45e6],
  'Taiga Golem': [50e6, 80e6],
};
