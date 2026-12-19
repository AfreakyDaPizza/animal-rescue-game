// 🛒 VILLAGE TRADE（Issue #41「dragon update」第 1 部分）—— 小朋友可以喺 GitHub 網頁改呢度啲數字！
// 小朋友：「you can trade with different types of villagers like the golem villager that trades new golems like rex of ruins,
//   sky emperor, shadow swight, and more with different types of variation and a new rune called rune of the wild it makes the
//   golems look like buffed and having different types of rune combined, the warden trader which trades new gears to help with
//   the bunkers like better signaler or a better shovel, the pet seller sells pets, and idk」
// 呢個檔淨係數字同清單（冇 THREE；淨係 import bunkerHunt.js 嘅普通工具數字）。邏輯：src/dimension/trade/（村入面嘅攤位 + 面板），Golem 模型 src/golemModels.js
//
// Currencies (what things cost):
//   cores ⚡ / chips 💾  = from bunkers (💥 Gunner's Bunker Hunt)
//   canes 🍭             = Candy Canes (diving with Rud, Santa…)
//   wood 🪵 copper 🟠 iron ⚙️ clay 🧱 icy 🧊 = runes from the 🌌 Rune Sky
//   wild 🌿              = 🌿 Rune of the Wild (NEW: buy it from the 🗿 Golem Villager, or very rarely in the Rune Sky)
import { DETECTOR_RANGE, DETECTOR_DIG_DIST, DIG_HITS } from './bunkerHunt.js'; // 普通 📡／🪏（Lv 0）

// ============================================================================================
// ⏰ WHEN (real clock, every hour)
//   Santa Parade :00/:30 · Bunkers reset :00/:30 · Jolly Train :25–:50 · Reaper :30 · Rune Sky :50 → :05–:20 is free!
// ============================================================================================
export const TRADE_START_MINUTE = 5; // the traders arrive at :05 every hour
export const TRADE_MINUTES = 15; // and stay 15 minutes (until :20)
export const TRADE_WALK_SECONDS = 9; // how long the walk in / walk out takes

// ============================================================================================
// 🌿 RUNE OF THE WILD
// ============================================================================================
export const WILD_RUNE = { id: 'wild', emoji: '🌿', name: 'Rune of the Wild', color: '#4caf50', glow: '#76ff03' };
export const WILD_SKY_CHANCE = 3; // % chance a rune you pick up in the 🌌 Rune Sky gives a 🌿 Rune of the Wild too
export const WILD_BOOST_MULT = 1.75; // a WILD golem's boost × this (10% → 17.5%)
export const WILD_SIZE = 1.22; // and it is this much bigger
// cost to make a golem WILD: wild runes + some of the golem's own main rune
export const WILD_BUFF_WILD = 3;
export const WILD_BUFF_MAIN = 6;

// ============================================================================================
// 🗿 NEW GOLEMS (only from the 🗿 Golem Villager)
//   Each shape comes in 3 variations (the main rune = colour + how strong). boost ids: money speed train iq luck machine runes
//   pct = TRADE_GOLEM_POWER[rune] × the shape's power (rounded)
//   cost = the shape's cost + TRADE_GOLEM_RUNES of the main rune
// ============================================================================================
export const TRADE_GOLEM_POWER = { wood: 5, copper: 7, iron: 10, clay: 13, icy: 19 };
export const TRADE_GOLEM_RUNES = { wood: 10, copper: 9, iron: 8, clay: 7, icy: 5 };
export const TRADE_GOLEM_SHAPES = [
  { id: 'rex', name: 'Rex of Ruins', emoji: '🦖', boost: 'money', power: 1.8, variants: ['clay', 'iron', 'wood'], cost: { cores: 160, chips: 90 },
    desc: 'A dino golem made of ruined temple stones. STOMP!' },
  { id: 'skyEmperor', name: 'Sky Emperor', emoji: '👑', boost: 'luck', power: 1.8, variants: ['icy', 'copper', 'iron'], cost: { cores: 180, chips: 110 },
    desc: 'Rides a little cloud, wears a golden crown and flaps big feathered wings.' },
  { id: 'swight', name: 'Shadow Swight', emoji: '👻', boost: 'speed', power: 1.7, variants: ['iron', 'icy', 'clay'], cost: { cores: 150, chips: 120 },
    desc: 'A spooky (but friendly!) hooded shadow that floats next to you.' },
  { id: 'frostWarden', name: 'Frost Warden', emoji: '🛡️', boost: 'train', power: 1.7, variants: ['icy', 'iron', 'copper'], cost: { cores: 170, chips: 90 },
    desc: 'A tall guard with a tower shield and a glowing lantern staff.' },
  { id: 'ember', name: 'Ember Colossus', emoji: '🌋', boost: 'machine', power: 1.6, variants: ['clay', 'copper', 'wood'], cost: { cores: 140, chips: 100 },
    desc: 'A mini volcano giant with lava cracks and floating rocks.' },
  { id: 'serpent', name: 'Crystal Serpent', emoji: '🐍', boost: 'runes', power: 2.2, variants: ['icy', 'copper', 'wood'], cost: { cores: 150, chips: 130 },
    desc: 'A coiled crystal snake. Finds extra runes in the Rune Sky!' },
];
const RUNE_NAMES = { wood: 'Wooden', copper: 'Copper', iron: 'Iron', clay: 'Clay', icy: 'Icy' };
// golem id = 'trade-<shape>-<rune>' (e.g. 'trade-rex-clay')
export const TRADE_GOLEMS = TRADE_GOLEM_SHAPES.flatMap((s) => s.variants.map((m) => ({
  id: `trade-${s.id}-${m}`, material: m, shape: s.id, trade: true, emoji: s.emoji,
  name: `${RUNE_NAMES[m]} ${s.name}`, boost: s.boost, pct: Math.round(TRADE_GOLEM_POWER[m] * s.power),
  cost: { ...s.cost, [m]: TRADE_GOLEM_RUNES[m] },
})));

// ============================================================================================
// 🗿 GOLEM VILLAGER stock (changes every hour)
// ============================================================================================
export const GOLEM_OFFERS_PER_HOUR = 3; // how many different new golems he brings each hour
export const GOLEM_LIMIT = 1; // you can buy each golem offer this many times per hour
export const WILD_RUNE_PRICE = { cores: 70, chips: 45, wood: 3, copper: 2 }; // 🌿 one Rune of the Wild
export const WILD_RUNE_LIMIT = 3; // per hour

// ============================================================================================
// 🛡️ WARDEN TRADER: better bunker gear (you keep it forever)
//   detector: range = metres where the signal starts (normal 170), dig = how close is 100% (normal 3.2),
//             arrow = shows an arrow to the nearest bunker, metres = shows how far it is
//   shovel:   digs = hits to dig a bunker out (normal 5), damage = × shovel damage in bunkers
// ============================================================================================
export const WARDEN_DETECTORS = [
  { lv: 0, name: 'Signal Detector', emoji: '📡', range: DETECTOR_RANGE, dig: DETECTOR_DIG_DIST, arrow: false, metres: false }, // normal one (numbers in bunkerHunt.js)
  { lv: 1, name: 'Warden Signaler', emoji: '📡', range: 240, dig: 3.6, arrow: false, metres: false, cost: { cores: 150, chips: 60 },
    desc: 'The signal starts from much further away (240 m instead of 170 m).' },
  { lv: 2, name: 'Aurora Tracker', emoji: '🧭', range: 300, dig: 4.0, arrow: true, metres: false, cost: { cores: 420, chips: 200, icy: 2 },
    desc: 'Even longer range, AND an arrow points to the nearest bunker!' },
  { lv: 3, name: "Warden's Eye", emoji: '👁️', range: 380, dig: 4.6, arrow: true, metres: true, cost: { cores: 900, chips: 450, wild: 1 },
    desc: 'The best one: huge range, an arrow AND it tells you how many metres to go.' },
];
export const WARDEN_SHOVELS = [
  { lv: 0, name: 'Shovel', emoji: '🪏', digs: DIG_HITS, damage: 1 }, // normal one (bunkerHunt.js)
  { lv: 1, name: 'Steel Spade', emoji: '🪏', digs: 4, damage: 1.25, cost: { cores: 120, chips: 80 },
    desc: 'Digs a bunker out in 4 hits (not 5) and smacks loot 25% harder.' },
  { lv: 2, name: 'Frostbite Shovel', emoji: '❄️', digs: 3, damage: 1.5, cost: { cores: 360, chips: 220, iron: 4 },
    desc: 'Digs in 3 hits and smacks 50% harder. Icy blue blade!' },
  { lv: 3, name: 'Titan Digger', emoji: '⛏️', digs: 2, damage: 2, cost: { cores: 800, chips: 500, wild: 1 },
    desc: 'Digs in just 2 hits and smacks TWICE as hard. Golden glowing blade!' },
];
export const detectorStats = (lv) => WARDEN_DETECTORS[Math.max(0, Math.min(WARDEN_DETECTORS.length - 1, lv | 0))];
export const shovelStats = (lv) => WARDEN_SHOVELS[Math.max(0, Math.min(WARDEN_SHOVELS.length - 1, lv | 0))];

// ============================================================================================
// 🐾 PET SELLER (changes every hour) — the pets go in your 🎒 backpack (Happy Machine first, like other new pets)
// ============================================================================================
export const PET_OFFERS_PER_HOUR = 4;
export const PET_LIMIT = 1; // each pet offer, per hour
// which pets can show up (they must be real pet names in the game). weight = how often
export const PET_POOL = [
  { name: 'Fisch', weight: 10 }, { name: 'Candy Cane Shrimp', weight: 10 }, { name: 'Jingle Jellyfish', weight: 8 },
  { name: 'Gingerbread Crab', weight: 8 }, { name: 'Elf Seal Pup', weight: 8 }, { name: 'Ornament Pufferfish', weight: 6 },
  { name: 'Snowflake Seahorse', weight: 6 }, { name: 'Present Turtle', weight: 3 }, { name: 'Wreath Octopus', weight: 3 },
  { name: 'Frosty Narwhal Calf', weight: 1.2 }, { name: 'Aurora Manta', weight: 1.2 },
  { name: 'Gingerbread Pup', weight: 6 }, { name: 'Elf Hamster', weight: 5 }, { name: 'Snow Fox', weight: 2.5 }, { name: 'Nutcracker Penguin', weight: 1 },
];
// price by rarity
export const PET_PRICES = {
  Common: { canes: 60 },
  Rare: { canes: 160 },
  Epic: { canes: 220, cores: 60 },
  Legendary: { cores: 320, chips: 160 },
  Mythic: { cores: 750, chips: 400, icy: 3 },
};

// ============================================================================================
// 🎁 MYSTERY TRADER ("idk" slot) — surprise bundles
// ============================================================================================
export const MYSTERY_OFFERS = [
  { id: 'sack', emoji: '🎁', name: 'Mystery Sack', limit: 3, cost: { canes: 150 },
    desc: 'A random bundle: ⚡ Cores, 💾 Chips, 🍭 Candy Canes or runes!' },
  { id: 'runes', emoji: '🔮', name: 'Rune Pouch', limit: 2, cost: { cores: 90, chips: 40 },
    desc: '12 random runes (and a 1 in 5 chance of a 🌿 Rune of the Wild!)' },
  { id: 'shard', emoji: '💎', name: 'Mutation Shard Box', limit: 1, cost: { cores: 260, chips: 160 },
    desc: 'A random mutation shard for one of your pets!' },
];
// 🎁 Mystery Sack: what can come out (chance = weight; n = [min, max])
export const MYSTERY_SACK = [
  { kind: 'cores', n: [40, 110], chance: 30 },
  { kind: 'chips', n: [30, 90], chance: 26 },
  { kind: 'canes', n: [150, 400], chance: 26 },
  { kind: 'runes', n: [6, 12], chance: 14 },
  { kind: 'wild', n: [1, 1], chance: 4 },
];
export const MYSTERY_SHARDS = [
  { gear: 'shard_frozen', name: 'Frozen Shard', chance: 22 },
  { gear: 'shard_tundra', name: 'Tundra Shard', chance: 24 },
  { gear: 'shard_rune', name: 'Rune Shard', chance: 22 },
  { gear: 'shard_present', name: 'Present Shard', chance: 16 },
  { gear: 'shard_aurora', name: 'Aurora Shard', chance: 12 },
  { gear: 'astralReroll', name: 'Astral Reroll', chance: 4 },
];
