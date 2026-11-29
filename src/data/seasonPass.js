// ❄️ SEASON PASS + SEASONAL SHOP (Issue #25 Stage 2, kid 2026-11-29) - you can change these numbers!
// "SEASON 1": play the game to earn ⭐ Season XP → go up the Pass track (free rewards on every tier).
// The old 📜 Daily Quests live inside the Pass as Challenges while the season is on (they give Season XP too).
// 🌸 Snowy Petals (max 2,000 per season, src/data/winter.js SNOWY_PETALS_MAX) buy things in the Seasonal Shop.
// The season is on while the Winter Event is on (WINTER_EVENT_ON in src/data/winter.js).

export const SEASON_NAME = 'SEASON 1: FROSTFALL';

// ---- ⭐ Season XP: what gives XP ----
export const SEASON_XP = {
  rescue: 20, // rescue an animal (bring it to the Hub)
  quizRight: 5, // answer a quiz question right
  machinePet: 10, // get a pet from a Happy Machine
  present: 8, // open a 🎁 Santa Parade present
  trainWin: 40, // reach Holly Village on the 🚂 Holly Train
  trainLose: 15, // ride the Holly Train (didn't make it)
  calendar: 50, // open a 🎄 Christmas Calendar door
  chest: 10, // open any chest
  challenge: 100, // finish a Challenge
};
export const XP_PER_TIER = 300; // ⭐ XP for each tier (30 tiers = 9,000 XP)

// ---- 🎫 THE PASS TRACK (tier 1 … 30). Reward kinds are the same as the Christmas Calendar:
//   petals / canes / boost + minutes / gear + n (chests, shards, Astral Reroll …)
export const PASS_TIERS = [
  /* 1 */ [{ petals: 25 }],
  /* 2 */ [{ canes: 150 }],
  /* 3 */ [{ boost: 'speed', minutes: 15 }],
  /* 4 */ [{ petals: 30 }],
  /* 5 */ [{ gear: 'zombieChest', n: 2 }],
  /* 6 */ [{ canes: 250 }],
  /* 7 */ [{ boost: 'money', minutes: 20 }],
  /* 8 */ [{ petals: 40 }],
  /* 9 */ [{ gear: 'shard_fire', n: 1 }],
  /* 10 */ [{ gear: 'meteorChest', n: 2 }],
  /* 11 */ [{ petals: 50 }],
  /* 12 */ [{ boost: 'iq', minutes: 30 }],
  /* 13 */ [{ gear: 'halloweenShard', n: 1 }],
  /* 14 */ [{ canes: 400 }],
  /* 15 */ [{ gear: 'demonicChest', n: 2 }, { petals: 50 }],
  /* 16 */ [{ petals: 60 }],
  /* 17 */ [{ gear: 'shard_time', n: 1 }],
  /* 18 */ [{ boost: 'all', minutes: 20 }],
  /* 19 */ [{ gear: 'royalChest', n: 5 }],
  /* 20 */ [{ gear: 'shard_eclipse', n: 1 }, { petals: 75 }],
  /* 21 */ [{ canes: 600 }],
  /* 22 */ [{ petals: 80 }],
  /* 23 */ [{ gear: 'shard_tame', n: 1 }],
  /* 24 */ [{ boost: 'all', minutes: 30 }],
  /* 25 */ [{ gear: 'meteoricShard', n: 1 }, { petals: 100 }],
  /* 26 */ [{ gear: 'royalChest', n: 10 }],
  /* 27 */ [{ petals: 100 }],
  /* 28 */ [{ gear: 'shard_demonic', n: 1 }],
  /* 29 */ [{ gear: 'shard_alien', n: 1 }, { canes: 1000 }],
  /* 30 */ [{ gear: 'astralReroll', n: 1 }, { petals: 150 }], // 🌌 super rare (only 1% from old Meteoric Chests)
];

// ---- 📋 CHALLENGES (every day): the 3 old Daily Quests (🎟️ Skin Tokens + XP) + WINTER_CHALLENGES_PER_DAY of these ----
export const WINTER_CHALLENGES_PER_DAY = 2;
export const WINTER_CHALLENGE_PETALS = 10; // 🌸 for each winter challenge (plus SEASON_XP.challenge)
export const WINTER_CHALLENGES = [
  { id: 'present', text: 'Open {n} Santa Parade present{s}', counts: [3, 5, 8] },
  { id: 'trainWin', text: 'Reach Holly Village on the Holly Train', counts: [1] },
  { id: 'calendar', text: "Open today's Christmas Calendar gift", counts: [1], december: true },
  { id: 'chest', text: 'Open {n} chest{s}', counts: [2, 4] },
  { id: 'tundraRescue', text: 'Rescue {n} animal{s} in the Winter Tundra', counts: [1, 2] },
  { id: 'rescue', text: 'Rescue {n} animal{s}', counts: [4, 6] },
];

// ---- 🛒 SEASONAL SHOP (prices in 🌸 Snowy Petals; kid's list + 4 extra) ----
// kind: gear / boost / pet / trail / ranger / bossSkin / cosmetic / present / shardPack
// once: true = you can only buy it once (skins, trails, pets you keep)
export const SEASON_SHOP = [
  { id: 'royal', kind: 'gear', gear: 'royalChest', emoji: '👑', name: 'Royal Chest', cost: 3, text: 'Jokur … The Golden Tyrant (0.5%)!' },
  { id: 'cocoa', kind: 'boost', boost: 'money', minutes: 10, emoji: '☕', name: 'Hot Cocoa Boost', cost: 25, text: '2x money for 10 minutes. Yum!' },
  { id: 'snowball', kind: 'boost', boost: 'speed', minutes: 10, emoji: '⛄', name: 'Snowball Speed Boost', cost: 15, text: '1.5x walk speed for 10 minutes.', extra: true },
  { id: 'goldPresent', kind: 'present', emoji: '🎁', name: 'Golden Present', cost: 40, text: 'A better Santa present: chests, shards, boosts… maybe a Reindeer!', extra: true },
  { id: 'penguin', kind: 'pet', pet: 'Penguin Chick', emoji: '🐧', name: 'Penguin Chick', cost: 50, text: 'Rare pet. Only in this shop!', once: true },
  { id: 'shardPack', kind: 'shardPack', emoji: '💎', name: 'Old Shard Pack', cost: 80, text: 'A random long-gone shard (Eclipse, Meteoric, Demonic, Halloween, Time…).', extra: true },
  { id: 'tundraShard', kind: 'gear', gear: 'shard_tundra', emoji: '🏔️', name: 'Tundra Shard', cost: 100, text: 'A pet becomes 🏔️ TUNDRA (snowy fur) x4!' },
  { id: 'foxKit', kind: 'pet', pet: 'Arctic Fox Kit', emoji: '🦊', name: 'Arctic Fox Kit', cost: 120, text: 'Epic pet. A fluffy snow-white fox cub!', once: true, extra: true },
  { id: 'frozenShard', kind: 'gear', gear: 'shard_frozen', emoji: '🧊', name: 'Frozen Shard', cost: 150, text: 'A pet gets frozen in glowing ice: 🧊 FROZEN x6!' },
  { id: 'snowflakeTrail', kind: 'trail', trail: 'snowflake', emoji: '❄️', name: 'Snowflake Trail', cost: 200, text: 'Luck x12 Luck Trail with snowflakes.', once: true },
  { id: 'snowmanRanger', kind: 'ranger', skin: 'snowmanRanger', emoji: '⛄', name: 'Snowman Ranger', cost: 300, text: 'Ranger skin: be a snowman!', once: true },
  { id: 'frozenTraining', kind: 'cosmetic', key: 'frozenTraining', emoji: '🏃', name: 'Frozen Treadmill skin', cost: 350, text: 'Icy look for your Treadmill and Student Table.', once: true },
  { id: 'auroraPlot', kind: 'cosmetic', key: 'auroraPlot', emoji: '🌌', name: 'Aurora Plot skin', cost: 400, text: 'Ice floor + northern lights over your Safety Zoo.', once: true },
  { id: 'tundraBoss', kind: 'bossSkin', key: 'tundraBossSkin', emoji: '🦴', name: 'Tundra Boss Skin', cost: 500, text: 'Snowy caveman look for the Bosses.', once: true },
  { id: 'blizzardTrail', kind: 'trail', trail: 'blizzard', emoji: '🌨️', name: 'Blizzard Luck Trail', cost: 600, text: 'Luck x20! The luckiest trail.', once: true },
  { id: 'cthulhu', kind: 'pet', pet: 'Luminous Cthulhu', emoji: '🐙', name: 'Luminous Cthulhu', cost: 1000, text: 'Makes 150% of your BEST pet!', once: true },
];
export const SHARD_PACK = ['shard_eclipse', 'meteoricShard', 'shard_demonic', 'halloweenShard', 'shard_time', 'shard_fire', 'shard_tame', 'shard_alien'];
// 🎁 Golden Present: like a parade present but better (weight = % chance)
export const GOLDEN_PRESENT = [
  { kind: 'canes', weight: 25, min: 80, max: 200 },
  { kind: 'royalChest', weight: 25, n: 2 },
  { kind: 'boost', weight: 18, minutes: 20 },
  { kind: 'shard', weight: 17 }, // Present Shard
  { kind: 'oldShard', weight: 7 }, // one from SHARD_PACK
  { kind: 'reindeer', weight: 8 }, // 🦌 Festive Reindeer
];

// ---- 🐾 Seasonal Shop pets (special pets; biome 10 = earn like Winter Tundra pets) ----
export const LUMINOUS_CTHULHU = 'Luminous Cthulhu';
export const LUMINOUS_CTHULHU_BEST_MULT = 1.5; // kid: "150% your best pet"
export const SEASON_PETS = [
  { name: 'Penguin Chick', rarity: 'Rare', kg: [2, 4], emoji: '🐧', status: 'Near Threatened (Emperor Penguin)',
    fact: 'A fluffy grey penguin chick! Emperor Penguin chicks huddle together to keep warm while their parents fish. They need sea ice, which is melting.' },
  { name: 'Arctic Fox Kit', rarity: 'Epic', kg: [1.5, 3.5], emoji: '🦊', status: 'Least Concern (threatened by melting ice)',
    fact: 'A snow-white Arctic Fox cub! Its fur turns brown in summer and white in winter, and its fluffy tail is a scarf when it sleeps.' },
  { name: LUMINOUS_CTHULHU, rarity: 'Eternal', kg: [3000, 6000], emoji: '🐙', status: 'Magical (not a real animal!)',
    fact: 'A glowing sea giant from old stories, with a squid face and starry wings! Real deep-sea squids glow too: it is called bioluminescence.' },
].map((p) => ({ ...p, biome: 10, season: true, magical: true }));
