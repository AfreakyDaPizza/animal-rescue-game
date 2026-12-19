// 🐉 Issue #41 Dragon update (kid 14:35: "if its just 4 normal biomes its not fun ... add the 500k stuff aswell")
// FROSTWAY EXTRAS - you can change these numbers!
//   ⛏️ Rimehollow Mine (under Hearthglow Hamlet) -> ❄️ Rime Shards -> Old Burrowby's Exchange
//   👹 Hexed monsters in the 4 Christmas biomes -> 🔔 Hex Ornaments -> 🎁 Frostway Crate (6 pets)
//   🌟 Collect 500,000 Hex Ornaments in your whole life (spending does NOT reset it) -> 🐉 Solstice Leviathan
// All names and designs are our own (Issue #41: we do not copy the other game).

// ---- ⛏️ Rimehollow Mine ----
export const MINE_FLOORS = 3; // how many cave floors
export const MINE_ORE_PER_FLOOR = [9, 10, 11]; // ice-ore nodes on floor 1, 2, 3
export const MINE_ORE_HITS = [3, 4, 5]; // hits to break one node on floor 1, 2, 3
export const MINE_ORE_RIME = [[1, 2], [2, 4], [4, 7]]; // ❄️ Rime Shards from one node (lowest, highest) on floor 1, 2, 3
export const MINE_ORE_RESPAWN = 40; // seconds before a broken node grows back
export const ELEVATOR_BREAK_MINUTES = 30; // the elevator breaks every 30 minutes (real clock: :00 and :30)
export const ELEVATOR_REPAIR_RIME = 15; // ❄️ Rime Shards to repair it
export const MINE_CRANKS = 3; // jammed crank keys to wind in the Clockwork Toyworks before the mine opens

// 🦡 Old Burrowby's Exchange (pay with ❄️ Rime Shards)
export const MINE_EXCHANGE = [
  { id: 'snowglobe', kind: 'gear', gear: 'shard_snowglobe', cost: 250, text: 'A pet ALWAYS becomes 🌨️ SNOWGLOBE (x9)!' },
  { id: 'frozen', kind: 'gear', gear: 'shard_frozen', cost: 150, text: 'A pet becomes 🧊 FROZEN!' },
  { id: 'tundra', kind: 'gear', gear: 'shard_tundra', cost: 100, text: 'A pet becomes 🏔️ TUNDRA (snowy fur)!' },
  { id: 'hex', kind: 'hex', amount: 3000, cost: 200, text: 'Trade ore for 🔔 3,000 Hex Ornaments (one Frostway Crate!)' },
  { id: 'money', kind: 'money', amount: 500000000, cost: 60, text: '💰 $500M from the miners\' savings jar.' },
];

// ---- 👹 Hexed monsters ----
// One list per biome: Toyworks, Gumdrop Grove, Hearthglow Hamlet, Frostspire Citadel
export const MONSTERS_PER_BIOME = 4;
export const MONSTER_HP = [3, 4, 5, 6]; // bonks to beat one
export const MONSTER_SPEED = [5, 5.8, 6.6, 7.4]; // metres per second when chasing you
export const MONSTER_SEE = 12; // they chase you when you are this close (metres)
export const MONSTER_KNOCKBACK = 9; // metres they push you back toward the gate
export const MONSTER_DROP = [[40, 60], [60, 90], [90, 130], [130, 200]]; // 🔔 Hex Ornaments per monster (lowest, highest)
export const MONSTER_RESPAWN = 15; // seconds

// ---- 🎁 Frostway Crate ----
export const CRATE_COST = 3000; // 🔔 Hex Ornaments
export const MILESTONE_HEX = 500000; // 🔔 collected in your whole life -> 🐉 Solstice Leviathan (once)
const MAGIC = 'Magical (not a real animal!)';
// chance: % per crate (adds up to 100). money: $/sec range (each pet rolls its own number once)
export const CRATE_PETS = [
  { name: 'Coalback Toad', rarity: 'Common', emoji: '🐸', kg: [2, 5], chance: 45, money: [4e6, 6e6],
    fact: 'A toad of coal with glowing ember cracks! Real Golden Toads are now extinct - frogs and toads need clean, wet forests.' },
  { name: 'Wreathbound Hawk', rarity: 'Rare', emoji: '🦅', kg: [1, 2], chance: 28, money: [8e6, 12e6],
    fact: 'Its feathers are holly leaves! Real Ridgway\'s Hawks from Hispaniola are Critically Endangered.' },
  { name: 'Garland Serpent', rarity: 'Epic', emoji: '🐍', kg: [6, 14], chance: 16, money: [20e6, 30e6],
    fact: 'A snake made of an evergreen garland with glowing bulbs! Real snakes help farmers by eating rats and mice.' },
  { name: 'Sleighbreaker Boar', rarity: 'Legendary', emoji: '🐗', kg: [120, 260], chance: 8, money: [60e6, 90e6],
    fact: 'An armoured boar with sled-runner tusks! Real Visayan Warty Pigs are Critically Endangered.' },
  { name: 'Hexbane Wolf', rarity: 'Mythic', emoji: '🐺', kg: [40, 80], chance: 2.7, money: [200e6, 300e6],
    fact: 'It broke a cursed ornament and wears it as a crown! Real Red Wolves are Critically Endangered - only about 20 live in the wild.' },
  { name: 'Yuleguard Behemoth', rarity: 'Eternal', emoji: '🐻‍❄️', kg: [2500, 4500], chance: 0.3, money: [3e9, 4e9],
    fact: 'A giant ice-bear titan with a star in its chest! Not real - but real Polar Bears are Vulnerable because the sea ice is melting.' },
].map((p) => ({ ...p, biome: 16, magical: true, status: MAGIC, crate: true }));
export const MILESTONE_PET = { name: 'Solstice Leviathan', rarity: 'Eternal', emoji: '🐉', kg: [8000, 14000], money: [7e9, 9e9], biome: 16, magical: true, status: MAGIC, milestone: true,
  fact: 'A sky leviathan with northern-lights fins, the reward for 500,000 Hex Ornaments! Not real - but the real Northern Lights happen when the Sun\'s particles hit our air.' };
export const FROSTWAY_EXTRA_PETS = [...CRATE_PETS, MILESTONE_PET];
export const FROSTWAY_EXTRA_MONEY = Object.fromEntries(FROSTWAY_EXTRA_PETS.map((p) => [p.name, p.money]));
