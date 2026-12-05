// 🧊 Frozen Shop（Snowy Bunker 大堂，Issue #33：「There will be a new aurora shard and some new stuff purchases … With candy cane and iceballs in the frozen shop」）
// 價錢：ice = ❄️ Ice Balls（state.iceBalls），canes = 🍭 Candy Canes（state.candyCanes）
// kind：'gear' = 入 🎒 Gears（state.gears）；'perk' = 下一局帶入城（state.bunker.perks，最多 max 個）；'crate' = 即刻開

export const FROZEN_SHOP = [
  { id: 'auroraShard', emoji: '🌠', name: 'Aurora Shard', kind: 'gear', gear: 'shard_aurora', ice: 900, canes: 300, desc: 'NEW! Gives a pet the 🌠 AURORA mutation (x9 money): glowing northern lights above its head.' },
  { id: 'frozenShard', emoji: '🧊', name: 'Frozen Shard', kind: 'gear', gear: 'shard_frozen', ice: 500, canes: 0, desc: 'Freezes a pet in glowing ice (🧊 FROZEN mutation).' },
  { id: 'xmasCrate', emoji: '🎁', name: 'Christmas Crate', kind: 'crate', ice: 150, canes: 0, desc: 'Candy Canes, Snowy Petals, Ice Balls… and a tiny chance of an Aurora Shard!' },
  { id: 'medPack', emoji: '🩹', name: 'Med Pack', kind: 'perk', ice: 40, canes: 0, max: 3, give: [{ id: 'medkit', n: 1 }, { id: 'bandage', n: 3 }], desc: 'Start your next run with 1 med kit + 3 bandages.' },
  { id: 'ammoPack', emoji: '📦', name: 'Ammo Pack', kind: 'perk', ice: 40, canes: 0, max: 3, ammo: 2, desc: 'Start your next run with 2 extra mags of ammo for your gun.' },
  { id: 'foodPack', emoji: '🥫', name: 'Food Pack', kind: 'perk', ice: 25, canes: 0, max: 3, give: [{ id: 'beans', n: 2 }, { id: 'soup', n: 1 }], desc: 'Start your next run with 2 canned beans + 1 hot soup.' },
  { id: 'armourPack', emoji: '🦺', name: 'Armour Pack', kind: 'perk', ice: 90, canes: 0, max: 2, give: [{ id: 'scrapVest', n: 1 }, { id: 'scrapHelmet', n: 1 }], desc: 'Start your next run wearing a scrap vest + helmet.' },
  { id: 'luckyCharm', emoji: '🍀', name: 'Lucky Charm', kind: 'perk', ice: 120, canes: 50, max: 1, desc: 'Your next run: chests have more and better loot.' },
];

export const XMAS_CRATE = { canes: [80, 350], petals: [10, 60], ice: [20, 120], auroraChance: 0.03 };

// 🏁 去到 Safe Zone 嘅獎（「the rewards are very exciting and rewarding」）+ 打怪攞到嘅 ❄️ Ice Balls 全部係你嘅
//   暈低 = 冰球留返 BUNKER_KO_KEEP（一半），冇終點獎
export const RUN_REWARDS = {
  easy: { ice: 60, canes: 80, petals: 15, crates: 1, auroraChance: 0 },
  medium: { ice: 280, canes: 260, petals: 50, crates: 2, auroraChance: 0.08 },
  hard: { ice: 800, canes: 650, petals: 140, crates: 4, auroraChance: 0.3 },
};
export const BUNKER_KO_KEEP = 0.5;
export const HUNGER_DRAIN = 1 / 5.5; // 每秒（跑步 ×1.8）：大約 9 分鐘由飽到餓
export const STARVE_DAMAGE = 1.2; // 肚餓 0 嘅時候每秒扣幾多血
