// 🍀 LUCK MACHINE + LUCK TRAILS (Issue #21, kid 2026-11-09 / 2026-11-14) — you can change these numbers!
// Buy a trail at the Luck Machine (Hub, by the wall next to the Magic Library). Equip ONE trail at a time.
// luck = how much MORE often Legendary, Mythic and Eternal wild animals appear (2 = twice as often).
// cost = 💰 money. You keep every trail you buy.
// colors = the trail's colours from the front to the back (2 or more). rainbow: true = all the colours.

// Issue #38 (kid 2026-12-12: "why does eternal garenteed spawn when i have good trail make max 15x luck trail"):
// the best trail is now x15 (all trails scaled down), and ALL luck together (trail x Admin Abuse x events x golem) is capped at LUCK_MAX in balance.js
export const TRAILS = [
  { id: 'grey', name: 'Grey Trail', luck: 2, cost: 250000, colors: ['#eceff1', '#90a4ae'] },
  { id: 'green', name: 'Green Trail', luck: 3, cost: 5000000, colors: ['#b9f6ca', '#00c853'] },
  { id: 'blue', name: 'Blue Trail', luck: 4, cost: 100000000, colors: ['#80d8ff', '#2962ff'] },
  { id: 'purple', name: 'Purple Trail', luck: 5, cost: 1000000000, colors: ['#ea80fc', '#7c4dff'] },
  { id: 'golden', name: 'Golden Trail', luck: 6, cost: 10000000000, colors: ['#fff59d', '#ffab00'] },
  { id: 'red', name: 'Red Trail', luck: 7, cost: 50000000000, colors: ['#ff8a80', '#d50000'] },
  { id: 'galaxy', name: 'Galaxy Trail', luck: 8, cost: 200000000000, colors: ['#18ffff', '#7c4dff', '#311b92', '#ea80fc'], stars: true },
  { id: 'rainbow', name: 'Rainbow Trail', luck: 9, cost: 1000000000000, colors: ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#2979ff', '#d500f9'], rainbow: true },
  // Issue #37 (kid 2026-12-08): 3 new trails. Issue #38: they look like a spinning 🧬 DNA helix (dna: a/b = the 2 strand colours,
  // rung = the steps between them, fx = what flies around: 'petals', 'halo' or 'shards'; fancyTrails.js draws it)
  { id: 'moonbloom', name: 'Moonbloom Trail', luck: 11, cost: 5000000000000, colors: ['#f8bbd0', '#e1bee7', '#b39ddb', '#c5cae9'], stars: true, dna: { a: ['#ff4fa3', '#d500f9'], b: ['#7c4dff', '#536dfe'], rung: '#f8bbd0', fx: 'petals', fxColors: ['#ff80ab', '#ea80fc', '#f48fb1', '#b388ff'] } },
  { id: 'godfall', name: 'Godfall Trail', luck: 13, cost: 7500000000000, colors: ['#ffffff', '#fff59d', '#ffd600', '#ff8f00'], stars: true, dna: { a: ['#ffd600', '#ff9100'], b: ['#fff176', '#ffc400'], rung: '#ffab00', fx: 'halo', fxColors: ['#ffc400', '#ffab00', '#fff176'], radius: 0.48, spin: 5 } },
  { id: 'titanpeaks', name: 'Titan Peaks Trail', luck: 15, cost: 15000000000000, colors: ['#eceff1', '#90a4ae', '#ffca28', '#5d4037'], stars: true, dna: { a: ['#ffb300', '#ff6f00'], b: ['#78909c', '#455a64'], rung: '#ffe082', fx: 'shards', fxColors: ['#78909c', '#ffb300', '#546e7a', '#6d4c41'], radius: 0.52, twist: 0.5 } },
  // 🎄 Winter Event (Issue #25): NOT for sale - you get it on Dec 25 in the 🎄 Christmas Calendar (event: true)
  // ❄️ Seasonal Shop (Issue #25 Stage 2): bought with 🌸 Snowy Petals, not money
  { id: 'snowflake', name: 'Snowflake Trail', luck: 7, cost: 0, event: true, where: '❄️ Seasonal Shop (200 🌸)', colors: ['#ffffff', '#e1f5fe', '#81d4fa', '#ffffff'], stars: true },
  { id: 'blizzard', name: 'Blizzard Luck Trail', luck: 10, cost: 0, event: true, where: '❄️ Seasonal Shop (600 🌸)', colors: ['#e3f2fd', '#4fc3f7', '#0288d1', '#e1f5fe', '#ffffff'], stars: true },
  { id: 'candycane', name: 'Candy Cane Trail', luck: 6, cost: 0, event: true, where: '🎄 Christmas Calendar (Dec 25)', colors: ['#ffffff', '#ff1744', '#ffffff', '#ff1744', '#ffffff', '#ff1744', '#ffffff', '#00c853'], stars: true },
  // 🐉☄️ Issue #41 (kid 2027-01-01: "new wings new trail in rescue and fly"): out on January 9th (update: true → WINGS_UPDATE_DATE in data/wingsUpdate.js).
  // comet: true = drawn by src/cometTrail.js (a shooting star: glowing head, white-gold → sky-blue → violet tail, falling stardust). Same trail as Fly for Eggs.
  { id: 'starlightComet', name: 'Starlight Comet Trail', luck: 15, cost: 20000000000000, update: true, comet: true, colors: ['#ffd77a', '#4fd8ff', '#9b5cff', '#ff5cc8'], stars: true },
  // 🐉 Issue #41（2027-01-02）：🎆 Season 2 Pass Tier 20（紅金龍火 DNA 螺旋 + 金色鱗片碎）
  { id: 'dragonFire', name: 'Dragon Fire Trail', luck: 12, cost: 0, event: true, where: '🎆 Season 2 Pass (Tier 20)', colors: ['#fff59d', '#ffc400', '#ff6d00', '#d50000'], stars: true, dna: { a: ['#ff1744', '#ff6d00'], b: ['#ffd600', '#ffab00'], rung: '#ffe082', fx: 'shards', fxColors: ['#ffc400', '#ff3d00', '#ffd600', '#1de9b6'], radius: 0.5, spin: 4 } },
  { id: 'frosty', name: 'Frosty Trail', luck: 4, cost: 0, event: true, where: '🚂 Holly Train village shops', colors: ['#ffffff', '#b3e5fc', '#4fc3f7', '#ffffff', '#81d4fa'], stars: true }, // 🎄 Issue #25：火車小遊戲村莊有得換
];

export const findTrail = (id) => TRAILS.find((t) => t.id === id) || null;
// Your luck right now (1 = no trail)
export const trailLuck = (id) => findTrail(id)?.luck || 1;
