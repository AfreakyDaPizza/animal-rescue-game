// 🎄 WINTER EVENT (Issue #25 Stage 3, kid 2026-11-29) - you can change these numbers!
// From Dec 1 to Dec 31 the Hub is SNOWY, the Catch & Tame area becomes the Winter Event area,
// and there is: 🎄 Christmas Calendar (a gift every day), 🎅 Santa Parade (every :00 and :30),
// 🚂 Holly Train Station (every hour at :00), 🍭 Candy Canes, 🌸 Snowy Petals and the 👑 Royal Chest.

// ---- 📅 When is the Winter Event on? ----
export const WINTER_EVENT_MONTH = 11; // 11 = December (January is 0)
export const WINTER_EVENT_FIRST_DAY = 1;
export const WINTER_EVENT_LAST_DAY = 31;
// Test it early: Ranger Control Panel → 🎉 Events → "Winter Event" (saved in this browser),
// or in the console: localStorage.setItem('animal-rescue-winter-force', '1') then reload ('0' = force OFF, remove = by date).
export const WINTER_FORCE_KEY = 'animal-rescue-winter-force';
function forced() {
  try {
    const v = localStorage.getItem(WINTER_FORCE_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}
// Kid 2026-11-29: "turn it on NOW" -> the 2026 event starts early on Nov 29 (the Calendar doors still start on Dec 1)
export const WINTER_EARLY_START = new Date(2026, 10, 29); // 10 = November
export const isWinterEventDate = (d = new Date()) =>
  (d.getMonth() === WINTER_EVENT_MONTH && d.getDate() >= WINTER_EVENT_FIRST_DAY && d.getDate() <= WINTER_EVENT_LAST_DAY) ||
  (d >= WINTER_EARLY_START && d.getFullYear() === WINTER_EARLY_START.getFullYear() && d.getMonth() === WINTER_EARLY_START.getMonth());
// Checked once when the game loads (the snowy Hub is built at the start). The Hub changes back after a reload in January.
export const WINTER_EVENT_ON = (() => forced() ?? isWinterEventDate())();
export const winterForced = () => forced();
// 🚂 Issue #33 小朋友：「removing the train mini game」→ Holly Train 收埋（之後由 Jolly Train 取代）
export const HOLLY_TRAIN_ON = false;
// Which Calendar day is it today? (1-31). When testing early (not December) it uses today's date number.
// Before December (early start) no door is open yet - except when testing with Force ON.
export const calendarDay = (d = new Date()) => (d.getMonth() === WINTER_EVENT_MONTH || forced() ? Math.min(31, d.getDate()) : 0);
export const SEASON = 2026; // Season 1 = Christmas 2026 (claimed Calendar days + Snowy Petals reset for a new season)

// ---- 🍭 Candy Canes + 🌸 Snowy Petals ----
export const SNOWY_PETALS_MAX = 2000; // the most Snowy Petals you can get in one season (kid: "you can get 2k max petals")

// ---- 🎄 CHRISTMAS CALENDAR (one gift a day, Dec 1 - Dec 31, open it at the big Christmas tree) ----
// CALENDAR_CATCH_UP = true: you can also open the days you missed. false = only today's door opens.
export const CALENDAR_CATCH_UP = false;
// Each gift is a list of rewards. Kinds:
//   canes: N           → 🍭 Candy Canes        petals: N → 🌸 Snowy Petals
//   boost: 'speed' | 'money' | 'iq' | 'treadmill' | 'table' | 'all', minutes: N
//   gear: 'royalChest' | 'shard_present' …, n: N   → into your 🎒 Gears
//   ranger: '2026'  → a Ranger skin (ids in src/skins.js)   bossSkin: 'santa' → 🎅 Santa Boss Skin
//   trail: 'candycane' → a Luck Trail (src/data/luck.js)
export const CALENDAR = [
  /* 1 */ [{ canes: 100 }],
  /* 2 */ [{ boost: 'speed', minutes: 15 }],
  /* 3 */ [{ petals: 20 }],
  /* 4 */ [{ gear: 'royalChest', n: 1 }],
  /* 5 */ [{ canes: 150 }],
  /* 6 */ [{ boost: 'money', minutes: 15 }],
  /* 7 */ [{ boost: 'iq', minutes: 15 }],
  /* 8 */ [{ canes: 200 }],
  /* 9 */ [{ petals: 30 }],
  /* 10 */ [{ gear: 'royalChest', n: 2 }],
  /* 11 */ [{ boost: 'treadmill', minutes: 20 }],
  /* 12 */ [{ canes: 250 }],
  /* 13 */ [{ petals: 40 }],
  /* 14 */ [{ gear: 'shard_present', n: 1 }],
  /* 15 */ [{ canes: 300 }],
  /* 16 */ [{ boost: 'money', minutes: 30 }],
  /* 17 */ [{ gear: 'royalChest', n: 3 }],
  /* 18 */ [{ petals: 50 }],
  /* 19 */ [{ canes: 400 }],
  /* 20 */ [{ boost: 'all', minutes: 15 }],
  /* 21 */ [{ gear: 'shard_present', n: 1 }],
  /* 22 */ [{ canes: 500 }],
  /* 23 */ [{ gear: 'royalChest', n: 5 }],
  /* 24 */ [{ bossSkin: 'santa' }, { canes: 500 }], // 🎅 Christmas Eve
  /* 25 */ [{ trail: 'candycane' }, { canes: 1000 }, { gear: 'royalChest', n: 5 }], // 🎄 Christmas Day
  /* 26 */ [{ petals: 100 }],
  /* 27 */ [{ canes: 600 }],
  /* 28 */ [{ gear: 'royalChest', n: 5 }],
  /* 29 */ [{ gear: 'shard_present', n: 1 }, { petals: 75 }],
  /* 30 */ [{ boost: 'all', minutes: 30 }],
  /* 31 */ [{ ranger: 'ranger2026' }, { canes: 1000 }], // 🎆 New Year's Eve
];
// Big days get a bigger, glowing door
export const CALENDAR_BIG_DAYS = [24, 25, 31];

// ---- 🎅 SANTA PARADE (every 30 minutes on the real clock: 1:00, 1:30, 2:00 …) ----
export const PARADE_EVERY_MINUTES = 30;
export const PARADE_SECONDS = 120; // how long Santa flies around dropping presents
export const PARADE_PRESENTS = 26; // how many presents Santa drops in one parade
export const PRESENT_STAY_SECONDS = 240; // a present on the ground disappears after this long (4 minutes)
// What is inside a present? weight = how often (they add up to 100, so weight = % chance)
export const PRESENT_LOOT = [
  { id: 'canes', weight: 49, min: 10, max: 30 }, // 🍭 Candy Canes (the most common; 53 → 49 so the 🐭 mouse fits and Reindeer stays 5%)
  { id: 'boost', weight: 12, minutes: 5 }, // ⚡ a random boost
  { id: 'petals', weight: 12, min: 3, max: 8 }, // 🌸 Snowy Petals
  { id: 'iq', weight: 8, percent: 5, min: 500 }, // 🧠 +5% of your IQ (at least 500)
  { id: 'royalChest', weight: 6 }, // 👑 Royal Chest
  { id: 'reindeer', weight: 5 }, // 🦌 Festive Reindeer (Mythic) - kid: "very rare 5%"
  { id: 'mouse', weight: 4 }, // 🐭 Candy Cane Mouse (Rare pet, Issue #26)
  { id: 'shard', weight: 2.5 }, // 🎁 Present Shard (the new PRESENT mutation)
  { id: 'ranger', weight: 1.5, canesIfOwned: 150 }, // 🎁 Present Ranger skin (have it already = 150 Candy Canes)
];

// ---- 🎄 SANTA'S TRACK (talk to Santa at his sleigh in the Christmas area) ----
// Every present you open in the Santa Parade counts. Reach a number = claim that gift (one time per season).
// Same reward kinds as the Calendar (canes, petals, boost, gear, pet: 'Pet Name' …)
export const SANTA_TRACK = [
  { at: 5, rewards: [{ canes: 100 }] },
  { at: 10, rewards: [{ petals: 15 }] },
  { at: 15, rewards: [{ pet: 'Gingerbread Pup' }] }, // 🍪 Rare
  { at: 20, rewards: [{ boost: 'speed', minutes: 15 }] },
  { at: 25, rewards: [{ canes: 250 }] },
  { at: 30, rewards: [{ gear: 'royalChest', n: 1 }] },
  { at: 35, rewards: [{ petals: 30 }] },
  { at: 40, rewards: [{ pet: 'Elf Hamster' }] }, // 🐹 Epic
  { at: 45, rewards: [{ canes: 400 }] },
  { at: 50, rewards: [{ gear: 'shard_present', n: 1 }] },
  { at: 55, rewards: [{ boost: 'money', minutes: 30 }] },
  { at: 60, rewards: [{ gear: 'royalChest', n: 2 }] },
  { at: 65, rewards: [{ petals: 50 }] },
  { at: 70, rewards: [{ pet: 'Snow Fox' }] }, // 🦊 Legendary
  { at: 75, rewards: [{ canes: 750 }] },
  { at: 80, rewards: [{ boost: 'all', minutes: 30 }] },
  { at: 85, rewards: [{ gear: 'royalChest', n: 3 }] },
  { at: 90, rewards: [{ gear: 'shard_present', n: 2 }] },
  { at: 95, rewards: [{ canes: 1000 }] },
  { at: 100, rewards: [{ pet: 'Nutcracker Penguin' }, { canes: 1000 }] }, // 🐧 Mythic - the big one!
];

// ---- 🚂 HOLLY TRAIN STATION (every hour at :00, open for TRAIN_OPEN_MINUTES) ----
export const TRAIN_OPEN_MINUTES = 10;
// 🚂 The ride is ENDLESS: the tracks twist and turn (curves, hills, tunnels, bridges), dodge with A / D (or ◀ ▶).
// Every so often the train stops at a VILLAGE where you can TRADE Candy Canes; then keep riding or go home.
export const TRAIN_HEARTS = 3; // bump into this many obstacles = the ride is over (you keep your Candy Canes!)
export const TRAIN_DODGE_CANES = 3; // 🍭 for every row of obstacles you dodge
export const TRAIN_PICKUP_CANES = 2; // 🍭 for every floating candy cane you grab on the tracks
export const TRAIN_START_SPEED = 14; // metres per second at the start
export const TRAIN_MAX_SPEED = 32; // the fastest it gets
export const TRAIN_SPEED_UP = 0.006; // how much faster for every metre you travel (14 → 32 after about 3 km)
export const TRAIN_FIRST_VILLAGE = 650; // metres to the first village
export const TRAIN_VILLAGE_GAP = 800; // metres between villages (gets 150 m longer each time)
export const TRAIN_VILLAGE_ITEMS = 3; // how many different things each village sells (random every visit!)
export const TRAIN_VILLAGES = ['Holly Village', 'Pinecone Hollow', 'Frosty Falls', 'Candy Cane Corner', 'Snowberry Town', 'Jingle Junction', 'Mistletoe Meadow', 'Tinsel Town', 'Gumdrop Glen', 'North Pole Point'];
// 🛍️ What the villages can sell (prices in 🍭 Candy Canes). weight = how often it shows up (bigger = more often).
// kind: ranger / pet / chest / gear / speed / iq / boost / petals / trail
export const TRAIN_TRADE_POOL = [
  { id: 'elf', kind: 'ranger', skin: 'elfRanger', emoji: '🧝', name: 'Elf Ranger', cost: 1500, weight: 6, text: 'A pointy-hat Christmas elf outfit!' },
  { id: 'santa', kind: 'pet', pet: 'Santa', emoji: '🎅', name: 'Santa (Legendary pet)', cost: 3000, weight: 5, text: 'Santa himself, ho ho ho!' },
  { id: 'ginger', kind: 'pet', pet: 'Gingerbread Pup', emoji: '🍪', name: 'Gingerbread Pup (Rare pet)', cost: 600, weight: 8, text: 'A cookie puppy with icing socks!' },
  { id: 'hamster', kind: 'pet', pet: 'Elf Hamster', emoji: '🐹', name: 'Elf Hamster (Epic pet)', cost: 1400, weight: 6, text: "Santa's tiniest helper!" },
  { id: 'fox', kind: 'pet', pet: 'Snow Fox', emoji: '🦊', name: 'Snow Fox (Legendary pet)', cost: 3500, weight: 3, text: 'A snowy fox with a cosy scarf!' },
  { id: 'gingerMouse', kind: 'pet', pet: 'Gingerbread Mouse', emoji: '🐭', name: 'Gingerbread Mouse (Epic pet)', cost: 1200, weight: 7, text: 'A cookie mouse with icing! 🍪' },
  { id: 'jingleMouse', kind: 'pet', pet: 'Jingle Bell Mouse', emoji: '🐭', name: 'Jingle Bell Mouse (Legendary pet)', cost: 3200, weight: 3, text: 'Santa hat, golden bell and a lantern! 🔔' },
  { id: 'reindeer', kind: 'pet', pet: 'Festive Reindeer', emoji: '🦌', name: 'Festive Reindeer (Mythic pet)', cost: 6000, weight: 1.5, text: 'Very rare in the shops!' },
  { id: 'chest', kind: 'chest', emoji: '🎁', name: 'Random Pet Chest', cost: 300, weight: 12, text: 'A random Zombified, Meteoric, Demonic or Royal Chest!' },
  { id: 'royal', kind: 'gear', gear: 'royalChest', emoji: '👑', name: 'Royal Chest', cost: 700, weight: 8, text: 'Jokur to The Golden Tyrant!' },
  { id: 'present', kind: 'gear', gear: 'shard_present', emoji: '🎁', name: 'Present Shard', cost: 1000, weight: 6, text: '🎁 PRESENT mutation (x5 money).' },
  { id: 'eclipse', kind: 'gear', gear: 'shard_eclipse', emoji: '🌑', name: 'Eclipse Shard', cost: 1200, weight: 4, text: 'Long gone! 🌑 ECLIPSE mutation.' },
  { id: 'meteoric', kind: 'gear', gear: 'meteoricShard', emoji: '☄️', name: 'Meteoric Shard', cost: 900, weight: 4, text: 'Long gone! ☄️ METEORIC mutation.' },
  { id: 'halloween', kind: 'gear', gear: 'halloweenShard', emoji: '🔮', name: 'Halloween Shard', cost: 600, weight: 4, text: 'Long gone! 👻 SPECTRAL or 🟣 PHANTOM.' },
  { id: 'demonic', kind: 'gear', gear: 'shard_demonic', emoji: '😈', name: 'Demonic Shard', cost: 1500, weight: 4, text: 'Long gone! 😈 DEMONIC mutation.' },
  { id: 'speed', kind: 'speed', percent: 10, emoji: '⚡', name: '+10% Speed', cost: 200, weight: 10, text: 'Forever! (at least +1,000)' },
  { id: 'iqUp', kind: 'iq', percent: 10, emoji: '🧠', name: '+10% IQ', cost: 200, weight: 10, text: 'Forever! (at least +1,000)' },
  { id: 'boostMoney', kind: 'boost', boost: 'money', minutes: 10, emoji: '💰', name: 'Double Money (10 min)', cost: 120, weight: 10, text: 'All Safety Zoo pets 2x money.' },
  { id: 'boostAll', kind: 'boost', boost: 'all', minutes: 10, emoji: '🌟', name: 'ALL Boosts (10 min)', cost: 250, weight: 8, text: 'Speed, Money, IQ, Treadmill and Table!' },
  { id: 'petals', kind: 'petals', petals: 25, emoji: '🌸', name: '25 Snowy Petals', cost: 180, weight: 8, text: 'For the Seasonal Shop!' },
  { id: 'frosty', kind: 'trail', trail: 'frosty', emoji: '❄️', name: 'Frosty Trail (Luck x6)', cost: 2500, weight: 3, text: 'A sparkly icy Luck Trail!' },
];
export const TRAIN_CHEST_POOL = ['zombieChest', 'meteorChest', 'demonicChest', 'royalChest'];

// ---- 👑 ROYAL CHEST (kid's odds, Issue #25). Gear 'royalChest'; open it from your hotbar like other chests ----
export const ROYAL_CHEST_DROPS = [
  { name: 'Jokur', rarity: 'Common', chance: 39 },
  { name: 'Darkhowl', rarity: 'Rare', chance: 24 },
  { name: 'Crusabull', rarity: 'Epic', chance: 18 },
  { name: 'Mystaroo', rarity: 'Legendary', chance: 12 },
  { name: 'Frost Leopardess', rarity: 'Mythic', chance: 6.5 },
  { name: 'The Golden Tyrant', rarity: 'Eternal', chance: 0.5 },
];
export function rollRoyalChest() {
  const total = ROYAL_CHEST_DROPS.reduce((s, d) => s + d.chance, 0);
  let r = Math.random() * total;
  for (const d of ROYAL_CHEST_DROPS) if ((r -= d.chance) < 0) return { ...d };
  return { ...ROYAL_CHEST_DROPS[0] };
}

// ---- 🐾 New pets (special pets: NOT in the biomes). biome 10 = they earn like Winter Tundra pets ----
const MAGIC = 'Magical (not a real animal!)';
export const WINTER_PETS = [
  { name: 'Festive Reindeer', rarity: 'Mythic', kg: [120, 200], emoji: '🦌', from: 'parade', status: 'Vulnerable (real reindeer / caribou)',
    fact: 'A magical reindeer with a glowing red nose and golden bells! Real reindeer (caribou) are Vulnerable: warmer winters make it hard for them to dig through the snow for lichen.' },
  { name: 'Santa', rarity: 'Legendary', kg: [90, 130], emoji: '🎅', from: 'train', status: MAGIC,
    fact: 'Ho ho ho! Santa delivers presents all around the world in one night. His reindeer are real animals - caribou travel farther than any other land mammal!' },
  // 🎅 Santa's Track rewards (talk to Santa at his sleigh) - also sometimes in the Holly Train village shops
  { name: 'Gingerbread Pup', rarity: 'Rare', kg: [6, 12], emoji: '🍪', from: 'track', status: MAGIC,
    fact: 'A cookie puppy with icing socks! Real Dholes (wild dogs of Asia) are Endangered - fewer than 2,500 adults are left.' },
  { name: 'Elf Hamster', rarity: 'Epic', kg: [0.5, 1.2], emoji: '🐹', from: 'track', status: 'Critically Endangered (real European Hamster)',
    fact: 'Santa\'s tiniest helper! The real European Hamster is Critically Endangered because big farms took away its fields.' },
  { name: 'Snow Fox', rarity: 'Legendary', kg: [3, 7], emoji: '🦊', from: 'track', status: 'Least Concern (real Arctic Fox)',
    fact: 'A snowy fox with a cosy red scarf. Real Arctic Foxes turn white in winter and can hear lemmings moving under the snow!' },
  { name: 'Nutcracker Penguin', rarity: 'Mythic', kg: [20, 35], emoji: '🐧', from: 'track', status: 'Endangered (real African Penguin)',
    fact: 'A penguin soldier from the Nutcracker ballet! Real African Penguins are Endangered - overfishing took much of their food.' },
  // 🐭 Christmas mice (Issue #26)
  { name: 'Candy Cane Mouse', rarity: 'Rare', kg: [0.3, 0.6], emoji: '🐭', from: 'parade', status: 'Endangered (real Salt Marsh Harvest Mouse)',
    fact: 'A stripy candy cane mouse with a mint bow! The real Salt Marsh Harvest Mouse is Endangered - it only lives in the salty marshes around San Francisco Bay, and many of them were built over.' },
  { name: 'Gingerbread Mouse', rarity: 'Epic', kg: [0.4, 0.8], emoji: '🐭', from: 'train', status: 'Least Concern (real Harvest Mouse)',
    fact: 'A gingerbread cookie mouse with icing and gumdrop buttons! Real Harvest Mice weigh only about 6 grams and weave round nests out of grass, high up on the stalks.' },
  { name: 'Jingle Bell Mouse', rarity: 'Legendary', kg: [0.5, 1.0], emoji: '🐭', from: 'train', status: 'Least Concern (real Wood Mouse)',
    fact: 'A jolly mouse in a Santa hat with a big golden bell and a glowing lantern! Real Wood Mice hide seeds and nuts for the winter - and they can jump really high when they are scared.' },
].map((p) => ({ ...p, biome: 10, winter: true, magical: true }));
export const ROYAL_PETS = [
  { name: 'Jokur', rarity: 'Common', kg: [8, 16], emoji: '🃏', status: MAGIC,
    fact: 'A cheeky jester monkey with a bell hat! Many real monkeys, like the Golden Snub-nosed Monkey, are Endangered because their forests are cut down.' },
  { name: 'Darkhowl', rarity: 'Rare', kg: [40, 70], emoji: '🐺', status: MAGIC,
    fact: 'A wolf in dark knight armour with a red gem. Real Grey Wolves came back to Yellowstone in 1995 and helped the whole forest get healthier!' },
  { name: 'Crusabull', rarity: 'Epic', kg: [600, 1000], emoji: '🐂', status: MAGIC,
    fact: 'A shaggy white bull wearing a crusader helmet and golden armour. The real Wild Yak lives high in Tibet and is Vulnerable.' },
  { name: 'Mystaroo', rarity: 'Legendary', kg: [50, 85], emoji: '🦘', status: MAGIC,
    fact: 'A wizard kangaroo with a starry hat and a glowing magic orb! Real Tree Kangaroos live in rainforests and many kinds are Endangered.' },
  { name: 'Frost Leopardess', rarity: 'Mythic', kg: [35, 55], emoji: '🐆', status: MAGIC,
    fact: 'A snow leopard queen with an ice crown. Real Snow Leopards are Vulnerable - there are only about 4,000-6,500 left in the wild.' },
  { name: 'The Golden Tyrant', rarity: 'Eternal', kg: [220, 320], emoji: '🦁', status: MAGIC,
    fact: 'The king of the Royal Chest: a lion with a red mane, a golden crown and royal armour! Real African Lions are Vulnerable.' },
].map((p) => ({ ...p, biome: 10, royal: true, magical: true }));
