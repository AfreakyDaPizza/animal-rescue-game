// 🏪 DRAGON PLAZA SHOPS (Issue #41, kid 2027-01-02) - you can change these numbers!
// "there are shops in the dragon plaza you can restock like the pets shop, mutation shop, gear shop, and the wishing shop.
//  the wishing shop can wish you stuff that you get next week ... the mutation shop owns the random mutation pack,
//  2027 shard, fireworks shard, wishing shard, money shard, alien shard, meteoric shard and more"
// This file has NO imports (every other file can read it safely).
//
// PRICES: every item has a 💰 money price AND a ✨ Wish Stars price (buy with whichever you like).
//   money price = the BIGGER of `money` and (your money per second x `incomeSec`) -> it stays fair when you get rich.
//   stars = ✨ Wish Stars price.

// ---- ⏰ RESTOCK ----
export const RESTOCK_MINUTES = 15; // every shop gets new stock every 15 minutes (same stock for everybody at the same time)
export const RESTOCK_NOW_STARS = 15; // "Restock now" button: costs this many ✨ Wish Stars (only for you)

// ---- 🐾 PET SHOP ----
export const PET_SLOTS = 6; // how many pets are on sale at once (1 of each)
// chance weight for each rarity (bigger = more often)
export const PET_RARITY_WEIGHT = { Common: 34, Rare: 28, Epic: 20, Legendary: 11, Mythic: 5, Eternal: 1.2 };
export const PET_SPECIAL_CHANCE = 14; // % per slot: a SPECIAL pet instead (Royal Chest / Festive / magical pets)
export const PET_SPECIAL = ['Jokur', 'Darkhowl', 'Crusabull', 'Mystaroo', 'Frost Leopardess', 'Celestial Sunlion', 'Star Wisher', 'Star Longneck', 'The Golden Tyrant', 'Royal Skywhale', 'Starfrost Immortal'];
// 🎆 each pet on sale has a chance to come with a New Year mutation (% each)
export const PET_MUT_CHANCE = { y2027: 10, fireworks: 6, dragon: 3, money: 6 };
// price: money = pet's money/sec x PET_PRICE_SEC, at least the player's income x incomeSec; stars by rarity
export const PET_PRICE_SEC = { Common: 300, Rare: 400, Epic: 600, Legendary: 900, Mythic: 1200, Eternal: 1800 };
export const PET_INCOME_SEC = { Common: 60, Rare: 120, Epic: 240, Legendary: 600, Mythic: 1200, Eternal: 2400 };
export const PET_STARS = { Common: 6, Rare: 12, Epic: 22, Legendary: 45, Mythic: 90, Eternal: 220 };
export const PET_MUT_PRICE = 1.6; // a pet with a mutation costs x1.6

// ---- 🧬 MUTATION SHOP ----
// gear = the Shard (from src/data/gears.js). weight = how often it is in stock. qty = how many per restock.
// 🎲 the Random Mutation Pack is ALWAYS in stock.
export const MUTATION_PACK = { id: 'pack', emoji: '🎲', name: 'Random Mutation Pack', money: 500_000, incomeSec: 900, stars: 30, qty: 5,
  text: 'Opens right away: a random Shard! Could be 🥇 GOLD or 🌠 WISHING!' };
// what is inside the pack (weight = chance)
export const PACK_DROPS = [
  { gear: 'shard_fire', weight: 16 }, { gear: 'shard_tame', weight: 12 }, { gear: 'shard_money', weight: 14 }, { gear: 'shard_alien', weight: 12 },
  { gear: 'meteoricShard', weight: 11 }, { gear: 'shard_y2027', weight: 10 }, { gear: 'shard_eclipse', weight: 8 }, { gear: 'shard_frozen', weight: 6 },
  { gear: 'shard_fireworks', weight: 6 }, { gear: 'shard_cosmic', weight: 4 }, { gear: 'shard_dragon', weight: 3.5 }, { gear: 'astralReroll', weight: 2.5 },
  { gear: 'shard_wishing', weight: 2 }, { gear: 'shard_gold', weight: 1.2 },
];
export const MUTATION_SLOTS = 7; // + the pack
export const MUTATION_STOCK = [
  // the kid's list
  { gear: 'shard_y2027', weight: 10, qty: [2, 3], money: 2_000_000, incomeSec: 1800, stars: 60 },
  { gear: 'shard_fireworks', weight: 9, qty: [1, 3], money: 4_000_000, incomeSec: 2400, stars: 90 },
  { gear: 'shard_wishing', weight: 5, qty: [1, 2], money: 20_000_000, incomeSec: 5400, stars: 160 },
  { gear: 'shard_money', weight: 10, qty: [2, 3], money: 1_500_000, incomeSec: 1500, stars: 50 },
  { gear: 'shard_alien', weight: 9, qty: [2, 3], money: 1_000_000, incomeSec: 1200, stars: 40 },
  { gear: 'meteoricShard', weight: 9, qty: [2, 3], money: 1_200_000, incomeSec: 1200, stars: 45 },
  { gear: 'shard_gold', weight: 3, qty: [1, 1], money: 40_000_000, incomeSec: 7200, stars: 220 },
  { gear: 'shard_dragon', weight: 5, qty: [1, 2], money: 8_000_000, incomeSec: 3600, stars: 130 },
  // "and more"
  { gear: 'shard_fire', weight: 7, qty: [2, 3], money: 600_000, incomeSec: 900, stars: 25 },
  { gear: 'shard_eclipse', weight: 6, qty: [1, 3], money: 1_500_000, incomeSec: 1500, stars: 55 },
  { gear: 'shard_frozen', weight: 5, qty: [1, 2], money: 1_500_000, incomeSec: 1500, stars: 55 },
  { gear: 'shard_cosmic', weight: 4, qty: [1, 2], money: 3_000_000, incomeSec: 2100, stars: 80 },
  { gear: 'shard_starfall', weight: 3, qty: [1, 2], money: 3_000_000, incomeSec: 2100, stars: 80 },
  { gear: 'shard_time', weight: 4, qty: [1, 2], money: 1_500_000, incomeSec: 1500, stars: 55 },
  { gear: 'astralReroll', weight: 2, qty: [1, 1], money: 5_000_000, incomeSec: 3000, stars: 110 },
];

// ---- ⚙️ GEAR SHOP ----
// kind gear (from src/data/gears.js) or boost (boost + minutes)
export const GEAR_SLOTS = 6;
export const GEAR_STOCK = [
  { id: 'royalChest', gear: 'royalChest', weight: 10, qty: [2, 4], money: 1_000_000, incomeSec: 600, stars: 6 },
  { id: 'festiveChest', gear: 'festiveChest', weight: 5, qty: [1, 2], money: 20_000_000, incomeSec: 3600, stars: 120 },
  { id: 'meteorChest', gear: 'meteorChest', weight: 7, qty: [1, 3], money: 2_000_000, incomeSec: 900, stars: 15 },
  { id: 'demonicChest', gear: 'demonicChest', weight: 6, qty: [1, 2], money: 3_000_000, incomeSec: 1200, stars: 25 },
  { id: 'runeChest', gear: 'runeChest', weight: 5, qty: [1, 2], money: 3_000_000, incomeSec: 1200, stars: 30 },
  { id: 'astral', gear: 'astralReroll', weight: 2, qty: [1, 1], money: 5_000_000, incomeSec: 3000, stars: 110 },
  { id: 'rideShard', gear: 'rideShard', weight: 5, qty: [1, 2], money: 2_000_000, incomeSec: 900, stars: 35 },
  { id: 'leash', gear: 'leash', weight: 3, qty: [1, 1], money: 5_000_000, incomeSec: 1200, stars: 60 },
  { id: 'starLasso', gear: 'starLasso', weight: 2, qty: [1, 1], money: 25_000_000, incomeSec: 3600, stars: 150 },
  { id: 'starLantern', gear: 'starLantern', weight: 2, qty: [1, 1], money: 25_000_000, incomeSec: 3600, stars: 150 },
  { id: 'bMoney', boost: 'money', minutes: 15, emoji: '🧧', name: 'Lucky Money Boost', weight: 9, qty: [2, 3], money: 500_000, incomeSec: 450, stars: 20 },
  { id: 'bSpeed', boost: 'speed', minutes: 15, emoji: '🚀', name: 'Rocket Speed Boost', weight: 8, qty: [2, 3], money: 200_000, incomeSec: 150, stars: 10 },
  { id: 'bIq', boost: 'iq', minutes: 15, emoji: '🧠', name: 'Big Brain Boost', weight: 7, qty: [2, 3], money: 200_000, incomeSec: 150, stars: 10 },
  { id: 'bTrain', boost: 'treadmill', minutes: 15, emoji: '🏃', name: 'Treadmill Boost', weight: 6, qty: [2, 3], money: 200_000, incomeSec: 150, stars: 10 },
  { id: 'bAll', boost: 'all', minutes: 20, emoji: '🎆', name: 'Dragon Boost Pack', weight: 5, qty: [1, 2], money: 2_000_000, incomeSec: 1200, stars: 60 },
];

// ---- 🌠 WISHING SHOP: make a wish now, it arrives NEXT WEEK ----
export const WISH_DAYS = 7; // a wish comes true after this many days (real time)
export const WISH_MAX = 6; // how many wishes can wait at the same time
export const WISH_SLOTS = 6; // wishes on offer (changes every restock)
// rewards use the same kinds as the Season Pass: pet (+ mut), gear + n, stars, boost + minutes, income (seconds of your $/sec)
// Wishes are cheaper than buying now - you just have to wait a week!
export const WISH_LIST = [
  { id: 'wTyrant', emoji: '🦁', name: 'A Golden Tyrant', rewards: [{ pet: 'The Golden Tyrant', mut: 'gold' }], stars: 180, money: 100_000_000, incomeSec: 7200, weight: 4, text: 'ETERNAL lion - arrives 🥇 GOLD!' },
  { id: 'wSkywhale', emoji: '🐋', name: 'A Royal Skywhale', rewards: [{ pet: 'Royal Skywhale', mut: 'wishing' }], stars: 200, money: 120_000_000, incomeSec: 7200, weight: 3, text: 'ETERNAL whale - arrives 🌠 WISHING!' },
  { id: 'wStarfrost', emoji: '❄️', name: 'A Starfrost Immortal', rewards: [{ pet: 'Starfrost Immortal', mut: 'dragon' }], stars: 240, money: 150_000_000, incomeSec: 9000, weight: 3, text: 'ETERNAL - arrives 🐉 DRAGON!' },
  { id: 'wSunlion', emoji: '🦁', name: 'A Celestial Sunlion', rewards: [{ pet: 'Celestial Sunlion', mut: 'y2027' }], stars: 70, money: 20_000_000, incomeSec: 2400, weight: 7, text: 'MYTHIC - arrives 🎆 2027!' },
  { id: 'wWisher', emoji: '🌠', name: 'A Star Wisher', rewards: [{ pet: 'Star Wisher', mut: 'wishing' }], stars: 90, money: 30_000_000, incomeSec: 3000, weight: 6, text: 'MYTHIC - arrives 🌠 WISHING!' },
  { id: 'wGold', emoji: '🥇', name: 'Gold Shards x2', rewards: [{ gear: 'shard_gold', n: 2 }], stars: 260, money: 60_000_000, incomeSec: 9000, weight: 4, text: 'Two 🥇 GOLD Shards (x14 each)!' },
  { id: 'wWish', emoji: '🌠', name: 'Wishing Shards x2', rewards: [{ gear: 'shard_wishing', n: 2 }], stars: 190, money: 30_000_000, incomeSec: 6000, weight: 5, text: 'Two 🌠 WISHING Shards (x11 each)!' },
  { id: 'wNew3', emoji: '🎆', name: 'New Year Shard Bundle', rewards: [{ gear: 'shard_y2027', n: 2 }, { gear: 'shard_fireworks', n: 2 }, { gear: 'shard_dragon', n: 1 }], stars: 220, money: 40_000_000, incomeSec: 6000, weight: 6, text: '2x 🎆 2027, 2x 🎇 Fireworks, 1x 🐉 Dragon!' },
  { id: 'wAstral', emoji: '🌌', name: 'Astral Rerolls x2', rewards: [{ gear: 'astralReroll', n: 2 }], stars: 150, money: 8_000_000, incomeSec: 4000, weight: 5, text: 'Two 🌌 ASTRAL Shards!' },
  { id: 'wStars', emoji: '✨', name: 'Big Wish Star Bag', rewards: [{ stars: 250 }], stars: 150, money: 50_000_000, incomeSec: 7200, weight: 6, text: 'Wish 150 ✨ now, get 250 ✨ next week!' },
  { id: 'wChests', emoji: '👑', name: 'Royal Chest Pile', rewards: [{ gear: 'royalChest', n: 12 }], stars: 50, money: 8_000_000, incomeSec: 3000, weight: 7, text: '12 👑 Royal Chests!' },
  { id: 'wFestive', emoji: '🎁', name: 'Festive Chest Trio', rewards: [{ gear: 'festiveChest', n: 3 }], stars: 240, money: 40_000_000, incomeSec: 7200, weight: 4, text: '3 🎁 Festive Chests (Mythic or ETERNAL pets)!' },
  { id: 'wBoost', emoji: '🎆', name: '2-Hour Boost Party', rewards: [{ boost: 'all', minutes: 120 }], stars: 120, money: 20_000_000, incomeSec: 5400, weight: 5, text: 'EVERY boost for 2 hours!' },
  { id: 'wIncome', emoji: '🧧', name: 'Red Envelope of Riches', rewards: [{ income: 6 * 3600 }], stars: 110, money: 0, incomeSec: 3 * 3600, weight: 6, text: '6 hours of your money, for the price of 3!' },
  { id: 'wLantern', emoji: '🏮', name: 'Lantern Keeper Ranger', rewards: [{ ranger: 'lanternKeeper' }], stars: 160, money: 0, incomeSec: 0, weight: 3, text: 'The Season 2 ranger skin (if you have it: +80 ✨)' },
];
// ⭐ Season XP for shop buys / wishes: NY_SEASON_XP.shopBuy / .wish in src/data/newYear.js

// ---- 🧑‍🍳 the 4 shopkeepers (original characters) ----
export const KEEPERS = {
  pet: { name: 'Nana Plum', say: ['Every pet here needs a loving home!', 'Fresh stock every 15 minutes, dear!', 'Look at that fluffy one!'] },
  mutation: { name: 'Professor Fizzwick', say: ['Bubbles! Sparkles! MUTATIONS!', 'Careful, that Shard is still warm...', 'Feeling lucky? Try a Random Pack!'] },
  gear: { name: 'Tinker Tao', say: ['Chests, boosts, gadgets - all tested!', 'Need a boost? I have the good stuff.', 'New crates every 15 minutes!'] },
  wishing: { name: 'Lumi', say: ['Make a wish... it comes true next week!', 'The stars are listening!', 'Wishes are cheaper - if you can wait!'] },
};
