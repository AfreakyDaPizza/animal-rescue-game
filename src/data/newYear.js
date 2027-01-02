// 🎆 NEW YEAR 2027 EVENT (Issue #41, kid 2027-01-01) - you can change these numbers!
// "a new resolution list event which every hour you'll have to go around riding a dragon and collecting resolution lists
//  there are 5 different kinds and the dragon wisher needs different ones everytime so you'll have to catch on faster
//  and you'll have a track to how many lists collected and then new season and a new 175% your best pet called
//  hydra dragon divine rarity and admin abuse ... and there will be the new 2027 mutation and the fireworks mutation
//  and the dragons mutation"
// This file has NO imports (every other file can read it safely).

// ---- 📅 When is the New Year event on? (the whole of January 2027) ----
export const NEW_YEAR_FIRST_DAY = '2027-01-01';
export const NEW_YEAR_LAST_DAY = '2027-01-31';
// Test it any day: Ranger Control Panel → 🎉 Events → "🎆 New Year Event" (saved in this browser),
// or in the console: localStorage.setItem('animal-rescue-newyear-force', '1') then reload ('0' = force OFF, remove = by date).
export const NEW_YEAR_FORCE_KEY = 'animal-rescue-newyear-force';
function forced() {
  try {
    const v = localStorage.getItem(NEW_YEAR_FORCE_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}
export const newYearForced = () => forced();
const dayKey = (d) => d.toLocaleDateString('en-CA');
export const isNewYearDate = (d = new Date()) => dayKey(d) >= NEW_YEAR_FIRST_DAY && dayKey(d) <= NEW_YEAR_LAST_DAY;
// Checked once when the game loads (like the Winter Event).
export const NEW_YEAR_ON = (() => forced() ?? isNewYearDate())();
// 🎆 Welcome / loading screen (kid 2027-01-02: "make the welcome to animal rescue page having fire works and 2027"):
// while the New Year event is on, the start screen + loading screen get fireworks, a big glowing 2027 and lanterns.
// false = keep the normal screens even in January.
export const NEW_YEAR_SCREENS = true;
export const NEW_YEAR_SCREENS_ON = NEW_YEAR_ON && NEW_YEAR_SCREENS;

// ---- 📜 RESOLUTION LIST EVENT (every hour) ----
// Starts at :RES_START_MINUTE and lasts RES_MINUTES minutes (10 → 20 = :10 to :20, it does not clash with the
// Jolly Train :25-:50, the Festive Star :35-:45, the Rune Sky :50 or the Pumpkin Reaper :30)
export const RES_START_MINUTE = 10;
export const RES_MINUTES = 10;
// The 5 kinds of resolution lists (kid: "there are 5 different kinds")
export const RES_KINDS = [
  { id: 'fit', emoji: '💪', name: 'Fitness', color: '#ff5252', text: 'Run, jump and play outside every day!' },
  { id: 'learn', emoji: '📚', name: 'Learning', color: '#40c4ff', text: 'Read a new book every month!' },
  { id: 'nature', emoji: '🌱', name: 'Nature', color: '#69f0ae', text: 'Plant a tree and help wild animals!' },
  { id: 'kind', emoji: '🤝', name: 'Kindness', color: '#ffd740', text: 'Do one kind thing for someone every day!' },
  { id: 'art', emoji: '🎨', name: 'Creativity', color: '#e040fb', text: 'Draw, build and make cool things!' },
];
export const RES_LISTS_IN_SKY = 30; // how many lists float around the Hub at the same time
export const RES_SKY_RADIUS = [12, 80]; // lists appear between these distances (metres) from the Hub centre
export const RES_SKY_HEIGHT = [3, 34]; // and between these heights (metres)
export const RES_PICK_RADIUS = 3.8; // fly this close to a list to grab it
export const RES_DELIVER_RADIUS = 10; // fly this close to the Wishing Master to hand in the lists
// 🧙 Wishing Master's requests: every new request is a DIFFERENT mix. Round 1 is easy, then it gets harder and quicker
// ("you'll have to catch on faster"). Time = RES_TIME_START - round * RES_TIME_STEP, never below RES_TIME_MIN (seconds)
export const RES_TIME_START = 95;
export const RES_TIME_STEP = 7;
export const RES_TIME_MIN = 35;
// How many lists the Wisher wants: round 1 = 3 lists of 2 kinds, then more (max RES_WANT_MAX lists, max 3 kinds)
export const RES_WANT_START = 3;
export const RES_WANT_MAX = 9;
// 💰 Reward for each finished request: money (grows with your income), ⭐ Season XP, ✨ Wish Stars
export const RES_REWARD_SECONDS = 90; // money = this many seconds of your $/sec (at least $5,000)
export const RES_REWARD_STARS = 3; // ✨ Wish Stars for each finished request (+1 for every 3 rounds in a row)
// 🐉 The dragon you ride: flying speed (metres / second) and boost (hold Shift… no, Space is up, C / Ctrl is down)
export const DRAGON_FLY_SPEED = 16;
export const DRAGON_FLY_MAX_R = 96; // you can't fly further than this from the Hub centre

// ---- 📜 RESOLUTION TRACK (like Santa's Track): total lists you collected this New Year ----
// at = how many lists. Reward kinds: money: N · stars: N (✨ Wish Stars) · boost + minutes · gear + n · ranger · pet · xp
export const RES_TRACK = [
  { at: 10, rewards: [{ money: 50000 }, { stars: 10 }] },
  { at: 25, rewards: [{ boost: 'money', minutes: 15 }] },
  { at: 50, rewards: [{ gear: 'shard_y2027', n: 1 }] },
  { at: 80, rewards: [{ stars: 25 }, { boost: 'speed', minutes: 20 }] },
  { at: 120, rewards: [{ gear: 'royalChest', n: 3 }] },
  { at: 170, rewards: [{ gear: 'shard_fireworks', n: 1 }, { stars: 30 }] },
  { at: 230, rewards: [{ boost: 'all', minutes: 20 }] },
  { at: 300, rewards: [{ ranger: 'ranger2027' }] },
  { at: 400, rewards: [{ gear: 'shard_dragon', n: 1 }, { stars: 50 }] },
  { at: 520, rewards: [{ gear: 'astralReroll', n: 1 }, { boost: 'all', minutes: 30 }] },
  { at: 700, rewards: [{ gear: 'shard_y2027', n: 2 }, { gear: 'shard_fireworks', n: 2 }, { gear: 'shard_dragon', n: 2 }, { stars: 100 }] },
];

// ---- 🎆 NEW YEAR SKY (soft fireworks weather: during the Resolution event and in the Admin Abuse) ----
// Wild animals that appear under it can get the new mutations (chance in %, one roll each)
export const NY_SKY_CHANCE = { y2027: 12, fireworks: 8, dragon: 4 };

// ---- 🧬 3 new mutations (x money; stacked mutations ADD up like the others) ----
export const Y2027_MONEY = 7; // 🎆 2027: a glowing golden "2027" badge + confetti
export const FIREWORKS_MONEY = 8; // 🎇 FIREWORKS: little soft fireworks pop above the pet
export const DRAGON_MUT_MONEY = 10; // 🐉 DRAGON: a tiny friendly dragon flies round the pet + dragon horns

// ---- 🐉 HYDRA DRAGON (new rarity: DIVINE, above Eternal) ----
export const HYDRA_DRAGON = 'Hydra Dragon';
export const HYDRA_BEST_MULT = 1.75; // kid: "175% your best pet"
export const NY_PETS = [
  { name: HYDRA_DRAGON, rarity: 'Divine', kg: [8000, 12000], emoji: '🐉', status: 'Magical (not a real animal!)', from: 'season', grand: true,
    fact: 'A five-headed golden dragon of the New Year! Hydras come from old Greek stories. Real animals can regrow body parts too: axolotls regrow legs and starfish regrow arms!' },
].map((p) => ({ ...p, biome: 10, season: true, magical: true, newYear: true }));

// ---- 🎆 NEW YEAR SEASON (Season Pass, after the Winter Season) ----
export const NY_SEASON_ID = '2027-NY'; // new id → its own progress (the Winter Season's is kept)
export const NY_SEASON_NAME = 'SEASON 2: DRAGON NEW YEAR';
export const NY_SEASON_XP = {
  rescue: 20, quizRight: 5, machinePet: 10, chest: 10, challenge: 100,
  resList: 4, // collect a resolution list
  resDeliver: 30, // finish a Wishing Master request
  shopBuy: 15, // 🏪 buy something in a Dragon Plaza shop (2027-01-02)
  wish: 40, // 🌠 make a wish in the Wishing Shop (2027-01-02)
};
export const NY_XP_PER_TIER = 600;
// Reward kinds: stars (✨ Wish Stars) / money / boost + minutes / gear + n / pet / ranger / trail
// 🐉 2027-01-02（小朋友：「this time the new seasonal pass needs to be good」）：每一格都有好嘢
//   pet + mut = 寵物帶住變異嚟；income = 你每秒收入 × 秒數（min $10K）；plotSkin／ranger／trail = 新外觀
export const NY_PASS_TIERS = [
  /* 1 */ [{ stars: 50 }, { income: 600 }],
  /* 2 */ [{ gear: 'royalChest', n: 2 }, { boost: 'money', minutes: 15 }],
  /* 3 */ [{ boost: 'speed', minutes: 20 }, { stars: 40 }],
  /* 4 */ [{ gear: 'shard_y2027', n: 1 }, { income: 900 }],
  /* 5 */ [{ pet: 'Celestial Sunlion', mut: 'dragon' }], // 🦁 MYTHIC + 🐉
  /* 6 */ [{ gear: 'shard_money', n: 1 }, { stars: 50 }],
  /* 7 */ [{ ranger: 'lanternKeeper' }, { stars: 40 }], // 🏮 NEW RANGER
  /* 8 */ [{ gear: 'shard_fireworks', n: 1 }, { income: 1800 }],
  /* 9 */ [{ boost: 'all', minutes: 20 }, { gear: 'festiveChest', n: 1 }],
  /* 10 */ [{ plotSkin: 'dragonTemple' }, { stars: 60 }], // 🏯 NEW PLOT SKIN
  /* 11 */ [{ stars: 80 }, { gear: 'royalChest', n: 3 }],
  /* 12 */ [{ gear: 'shard_money', n: 2 }, { income: 2700 }],
  /* 13 */ [{ pet: 'Star Wisher', mut: 'y2027' }], // 🌠 MYTHIC + 🎆
  /* 14 */ [{ income: 3600 }, { boost: 'money', minutes: 30 }],
  /* 15 */ [{ gear: 'shard_wishing', n: 1 }, { stars: 100 }],
  /* 16 */ [{ ranger: 'jadeDragon' }, { stars: 60 }], // 🐲 NEW RANGER
  /* 17 */ [{ gear: 'astralReroll', n: 1 }, { stars: 100 }],
  /* 18 */ [{ gear: 'shard_gold', n: 1 }, { income: 5400 }],
  /* 19 */ [{ pet: 'The Golden Tyrant', mut: 'gold' }], // 🦁 ETERNAL + 🥇
  /* 20 */ [{ trail: 'dragonFire' }, { stars: 80 }], // 🔥 NEW TRAIL
  /* 21 */ [{ stars: 150 }, { income: 7200 }],
  /* 22 */ [{ gear: 'shard_wishing', n: 1 }, { gear: 'shard_dragon', n: 1 }],
  /* 23 */ [{ gear: 'festiveChest', n: 3 }, { boost: 'all', minutes: 30 }],
  /* 24 */ [{ pet: 'Royal Skywhale', mut: 'fireworks' }], // 🐋 ETERNAL + 🎇
  /* 25 */ [{ gear: 'shard_wishing', n: 1 }, { gear: 'shard_gold', n: 1 }, { stars: 200 }],
  /* 26 */ [{ income: 14400 }, { gear: 'royalChest', n: 5 }],
  /* 27 */ [{ gear: 'shard_dragon', n: 2 }, { gear: 'shard_y2027', n: 2 }, { stars: 150 }],
  /* 28 */ [{ pet: 'Starfrost Immortal', mut: 'dragon+gold' }], // ❄️ ETERNAL + 🐉🥇
  /* 29 */ [{ gear: 'astralReroll', n: 2 }, { stars: 300 }, { boost: 'all', minutes: 60 }],
  /* 30 */ [{ pet: HYDRA_DRAGON, mut: 'gold' }, { title: 'Dragon Champion' }, { stars: 500 }], // 🏆 GRAND PRIZE: 🥇 GOLD Hydra Dragon (Divine, 175% of your best pet!)
];
// 🏆 大獎格（面板特別樣 + 攞嗰陣放煙花慶祝）
export const NY_GRAND_TIERS = [5, 10, 13, 16, 19, 20, 24, 28, 30];
export const NY_TITLE = 'Dragon Champion'; // 🏆 title for reaching tier 30
// 📋 Challenges (every day): the 3 old Daily Quests + NY_CHALLENGES_PER_DAY of these
export const NY_CHALLENGES_PER_DAY = 2;
export const NY_CHALLENGE_STARS = 10;
export const NY_CHALLENGES = [
  { id: 'resList', text: 'Collect {n} resolution list{s}', counts: [10, 20, 30] },
  { id: 'resDeliver', text: 'Finish {n} Wishing Master request{s}', counts: [1, 2, 3] },
  { id: 'rescue', text: 'Rescue {n} animal{s}', counts: [4, 6] },
  { id: 'chest', text: 'Open {n} chest{s}', counts: [2, 4] },
  { id: 'machinePet', text: 'Get {n} pet{s} from the Happy Machines', counts: [3, 5] },
  { id: 'shopBuy', text: 'Buy {n} thing{s} in the 🐉 Dragon Plaza shops', counts: [2, 3, 5] }, // 🏪 2027-01-02
];
// 🛒 New Year Seasonal Shop (prices in ✨ Wish Stars). once = only once.
export const NY_SHOP = [
  { id: 'nyRoyal', kind: 'gear', gear: 'royalChest', emoji: '👑', name: 'Royal Chest', cost: 4, text: 'Open it from your hotbar!' },
  { id: 'nyMoney', kind: 'boost', boost: 'money', minutes: 10, emoji: '🧧', name: 'Lucky Money Boost', cost: 25, text: '2x money for 10 minutes!' },
  { id: 'nySpeed', kind: 'boost', boost: 'speed', minutes: 10, emoji: '🚀', name: 'Rocket Speed Boost', cost: 15, text: '1.5x walk speed for 10 minutes.' },
  { id: 'nyAll', kind: 'boost', boost: 'all', minutes: 30, emoji: '🎆', name: 'Fireworks Boost Pack', cost: 75, text: 'EVERY boost for 30 minutes!' },
  { id: 'ny2027', kind: 'gear', gear: 'shard_y2027', emoji: '🎆', name: '2027 Shard', cost: 90, text: 'A pet becomes 🎆 2027 (x7)!' },
  { id: 'nyFireworks', kind: 'gear', gear: 'shard_fireworks', emoji: '🎇', name: 'Fireworks Shard', cost: 130, text: 'A pet becomes 🎇 FIREWORKS (x8)!' },
  { id: 'nyDragon', kind: 'gear', gear: 'shard_dragon', emoji: '🐉', name: 'Dragon Shard', cost: 200, text: 'A pet becomes 🐉 DRAGON (x10)!' },
  { id: 'nyRanger', kind: 'ranger', skin: 'ranger2027', emoji: '🐲', name: '2027 Dragon Ranger', cost: 350, text: 'Ranger skin: dragon horns, "2027" and fireworks!', once: true },
  { id: 'nyHydra', kind: 'pet', pet: HYDRA_DRAGON, emoji: '🐉', name: 'Hydra Dragon', cost: 1500, text: 'DIVINE! Makes 175% of your BEST pet!', once: true },
];

// ---- 🏪 DRAGON PLAZA SHOP STALL SPOTS (Issue #41, 2027-01-02) ----
// 4 empty spots kept free in the 🐉 Dragon New Year Plaza (east side of the Hub, where Catch & Tame is in other months)
// for 4 shop stalls that come later. x/z = middle of the stall, w = width (along the front), d = depth,
// rotY = which way the stall's FRONT faces (0 = faces +z / south, Math.PI = faces -z / north).
// Nothing else (poles, lanterns, trees, colliders) is built inside these boxes; each has a gold-edged floor pad.
export const DRAGON_PLAZA_STALLS = [
  { id: 'pet', name: '🐾 Pet Shop', x: 18.6, z: 20.2, w: 4, d: 3, rotY: 0 },
  { id: 'mutation', name: '🧬 Mutation Shop', x: 27.4, z: 20.2, w: 4, d: 3, rotY: 0 },
  { id: 'gear', name: '🎒 Gear Shop', x: 18.6, z: 35.8, w: 4, d: 3, rotY: Math.PI },
  { id: 'wishing', name: '✨ Wishing Shop', x: 27.4, z: 35.8, w: 4, d: 3, rotY: Math.PI },
];

// ---- ✨ GOLD EVENT + 3 more New Year mutations (Issue #41, kid 2027-01-02) ----
// "in the dragon event theres a small chance to have gold event which gets on the wishing mutation and gold mutation on pets"
// Every hourly 📜 Resolution List event has GOLD_EVENT_CHANCE % to be a ✨ GOLD event (the same for everyone in that hour).
export const GOLD_EVENT_CHANCE = 10;
// While a GOLD event is on: every wild animal (the ones already there + new ones) rolls these (% each):
export const GOLD_WILD_CHANCE = { wishing: 10, gold: 6 };
// …and pets you buy in the 🐾 Pet Shop / get from wishes while it is on roll these too (% each):
export const GOLD_SHOP_CHANCE = { wishing: 20, gold: 12 };
export const GOLD_MONEY_BONUS = 2; // Wishing Master rewards are x2 during a GOLD event
export const WISHING_MONEY = 11; // 🌠 WISHING: a glowing wish star + wish lanterns float round the pet
export const GOLD_MUT_MONEY = 14; // 🥇 GOLD: the pet turns shiny gold with golden sparkles
export const MONEY_MUT_MONEY = 6; // 💰 MONEY: gold coins orbit the pet and $ bills flutter down
