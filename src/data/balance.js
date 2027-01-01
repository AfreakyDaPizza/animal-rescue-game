// 🎮 GAME NUMBERS — you can change these yourself! (see CONTRIBUTING.md)
// Only change the NUMBERS. Keep every comma , and bracket [ ] { } exactly where it is.
// Lists with 6 numbers go in order: Biome 1, Biome 2, Biome 3, Biome 4, Biome 5, Biome 6.
//
// 遊戲數值：想遊戲易啲／難啲，改呢度就得
// 每個 array 有 6 格，順序係 Biome 1 → Biome 6

// ---- Boss（原稿數值）----
// speed：原稿數值再加 10%（小朋友 2026-10-10 要求）；Biome 6 係小朋友後加
export const BOSSES = [ // 小朋友 2026-11-07（Issue #14）親自定晒 7 個 Boss 嘅 Speed／IQ
  { name: 'Lumberjack', speed: 200, iq: 100 },
  { name: 'Captain Oil Spill', speed: 2500, iq: 1500 },
  { name: 'Hunter', speed: 75000, iq: 90000 },
  { name: 'Oil Driller', speed: 550000, iq: 700000 },
  { name: 'Smuggler King', speed: 12000000, iq: 10000000 },
  { name: 'Mega Digger', speed: 450000000, iq: 500000000 },
  { name: 'Enchanted Royal Guardian', speed: 1250000000, iq: 1000000000 }, // Biome 7
  { name: 'Ice Mammoth', speed: 1000000000, iq: 1500000000 }, // ❄️ Biome 8 Winter Tundra (kid, Issue #25: 1B speed, 1.5B IQ)
  { name: 'Fallen Archon', speed: 3000000000, iq: 3500000000 }, // ⚔️ Biome 9 Godfall (Issue #38: we picked - harder than the Tundra)
  { name: 'Meteor Colossus', speed: 6000000000, iq: 7000000000 }, // 🌠 Biome 10 Starfall (Issue #38: we picked - the hardest biome)
  // 🐉 Issue #41 Dragon update: the 4 Christmas biomes (through the ❄️ Frostway Portal in the Christmas Hall). We picked these - change them!
  { name: 'Springjack', speed: 1300000000, iq: 1700000000 }, // 🪖 Biome 11 Clockwork Toyworks
  { name: 'Gumball Goliath', speed: 1800000000, iq: 2200000000 }, // 🍭 Biome 12 Gumdrop Grove
  { name: 'Grumblefrost Troll', speed: 2400000000, iq: 2800000000 }, // 🏡 Biome 13 Hearthglow Hamlet
  { name: 'Glacius the Frost Dragon', speed: 3200000000, iq: 3800000000 }, // 🏰 Biome 14 Frostspire Citadel (the ICE DRAGON)
];

// ---- 寵物每秒賺幾多錢：生態區底價 × (1 + √重量 × 0.1) × 稀有度 ----
// 越遠嘅生態區底價越高（小朋友話遠嘅要賺多啲）；重啲都賺多啲，但唔會爆錶
// 例：100 kg 熊貓 ≈ $2/秒；6,000 kg 大象 ≈ $9/秒；150,000 kg 藍鯨 ≈ $199/秒；
//     6 kg 菲律賓鷹 ≈ $31/秒；450 kg 北極熊 ≈ $468/秒；160 kg 大猩猩 ≈ $2,265/秒
// 🎃 Halloween pets (biome 7, 8, 9 = Pumpkin Graveyard, Hollow Sprites, Abandoned Manor): money per second base.
// Kid can change these! Biome 7 Enchanted Kingdom is 60000, so Halloween starts a bit higher and goes up.
export const HALLOWEEN_BASE_MONEY = [80000, 140000, 250000];
// ❄️ Winter Tundra pets (Issue #25, kid said "idk" so we picked it): pet biome number 10. Higher than Halloween and the Kingdom.
export const TUNDRA_BASE_MONEY = 1200000; // kid 2026-11-29: "not fine, make it better" → 4x (was 300000)
// ⚔️ Godfall pets (pet biome 11) and 🌠 Starfall pets (pet biome 12) (Issue #38): the newest, hardest biomes → more than the Tundra
export const GODFALL_BASE_MONEY = 2500000;
export const STARFALL_BASE_MONEY = 4000000;
// 🐉 Issue #41: the 4 Christmas biomes (pet biomes 13, 14, 15, 16 = Toyworks, Gumdrop Grove, Hearthglow Hamlet, Frostspire Citadel)
export const XMAS_BIOME_BASE_MONEY = [1600000, 2000000, 2600000, 3400000];
export const BIOME_BASE_MONEY = [1, 5, 25, 150, 1000, 6000, 60000, ...HALLOWEEN_BASE_MONEY, TUNDRA_BASE_MONEY, GODFALL_BASE_MONEY, STARFALL_BASE_MONEY, ...XMAS_BIOME_BASE_MONEY];
export const WEIGHT_BONUS = 0.1;
// 💰 All pets' money per second × this (kid, Issue #14 2026-11-07: "money per sec should be downgraded"). 1 = old amount, 0.5 = half
export const PET_MONEY_MULT = 0.5;
// Issue #33 (kid 2026-12-05: "buff the biome eternals in the furthest 2 biome"): Eternal pets from the
// Enchanted Kingdom (pet biome 6) and the Winter Tundra (pet biome 10) earn this many times more money
export const FAR_ETERNAL_MONEY = 5;
// 💰 Issue #38 economy (kid 2026-12-10):
// "MAKE BIOME PETS STRONGER" → wild biome animals (and their pets) earn this many times more money
export const BIOME_PET_BOOST = 2;
// "make the christmas commons and rares and epics pets not that OP" → Christmas/event Common, Rare and Epic pets
// (Winter Event, Santa RNG, Royal Chest, Seasonal Shop) earn this much of their old money (0.3 = 30%)
export const EVENT_LOW_RARITY_MULT = 0.3;
// "make christmas commons 300- 1k" (kid 2026-12-12) → Christmas/event COMMON pets (Winter Event, Santa RNG, Royal Chest,
// Seasonal Shop, Dive) earn a fixed $/sec between these 2 numbers
export const EVENT_COMMON_MONEY = [300, 1000];
// "FUSION PET STRONGER" → the old Fuse Machine pets (Rhinoblade … Endangered Combination) earn this many times more
export const FUSE_PET_BOOST = 3;
// "DONT MAKE MUTATIONS LIKE FIRE x4 + ECLIPSE x6 = x24 INSTEAD DO 4X + 6X = 10X" → true = stacked mutations ADD up
export const MUTATIONS_ADD_UP = true;
export const petMoney = (kg, biome, rarity = 'Common') =>
  Math.max(1, Math.round(BIOME_BASE_MONEY[biome] * (1 + Math.sqrt(kg) * WEIGHT_BONUS) * rarityInfo(rarity).money * PET_MONEY_MULT * (rarity === 'Eternal' && (biome === 6 || biome >= 10) ? FAR_ETERNAL_MONEY : 1)));

// ---- 稀有度（原稿：Mythic 2%、Legendary 15%，其餘 83% 係 Common／Rare／Epic）----
// chance：出現機會（%）；money：賺錢倍數；reproduce：繁殖時間倍數（越稀有越耐）
// Issue #21 (kid 2026-11-09): Common, Rare and Epic come MUCH more often than Legendary, Mythic is rarer,
// Eternal is the rarest. A 🍀 Luck Trail (src/data/luck.js) makes Legendary / Mythic / Eternal come more often.
export const RARITIES = [
  { name: 'Common', chance: 50, money: 1, reproduce: 1, color: '#cfd8dc' },
  { name: 'Rare', chance: 28, money: 1.5, reproduce: 1.2, color: '#42a5f5' },
  { name: 'Epic', chance: 16, money: 2.5, reproduce: 1.5, color: '#ce93d8' },
  { name: 'Legendary', chance: 4.5, money: 5, reproduce: 2, color: '#ffca28' },
  { name: 'Mythic', chance: 1.3, money: 15, reproduce: 3, color: '#ff4081' },
  // Eternal（小朋友 Issue #5）：最高級；Issue #21 起野生都有（最少機會）
  { name: 'Eternal', chance: 0.2, money: 40, reproduce: 4, color: '#18ffff' },
  // 🐉 Divine (Issue #41 New Year 2027): ABOVE Eternal. chance 0 = never in the wild; only the 🐉 Hydra Dragon (New Year Season)
  { name: 'Divine', chance: 0, money: 100, reproduce: 5, color: '#ffe27a', divine: true },
];
export const LUCKY_RARITIES = ['Legendary', 'Mythic', 'Eternal']; // 🍀 trail luck multiplies these chances
export const rarityInfo = (name) => RARITIES.find((r) => r.name === name) || RARITIES[0];
// 🍀 而家幾多運氣（luckMachine.js 喺開機／換 trail 時設定；Discord bot 冇 trail = 1）
import { aaMult, eventMult } from '../aaBoost.js'; // 📢 Admin Abuse 運氣（Issue #31）
let rarityLuck = 1;
export const setRarityLuck = (x) => (rarityLuck = Math.max(1, x || 1));
export const getRarityLuck = () => rarityLuck;
// 🍀 Issue #38 (kid: "make max 15x luck"): ALL luck multiplied together (trail x Admin Abuse x events x Rune Golem) never goes above this
export const LUCK_MAX = 15;
export const totalLuck = () => Math.min(LUCK_MAX, rarityLuck * aaMult.luck * eventMult.luck);
// 有運氣時每款稀有度嘅機會（%，加埋 = 100）
export function rarityChances(luck = totalLuck()) {
  const w = RARITIES.map((r) => r.chance * (LUCKY_RARITIES.includes(r.name) ? luck : 1));
  const total = w.reduce((a, b) => a + b, 0);
  return RARITIES.map((r, i) => ({ name: r.name, chance: (w[i] / total) * 100 }));
}
export function randomRarity(luck = totalLuck()) {
  let roll = Math.random() * 100;
  for (const r of rarityChances(luck)) {
    roll -= r.chance;
    if (roll < 0) return r.name;
  }
  return 'Common';
}

// ---- 繁殖機要幾耐（秒）：越遠嘅生態區越耐 ----
export const REPRODUCE_SECONDS = [30, 60, 120, 240, 480, 900, 1500, 1800, 2400, 3000, 2400, 2700, 3000, 2500, 2600, 2800, 3000]; // 14th–17th = 🐉 Issue #41 Christmas biomes // 8–10th = Halloween pets, 11th = ❄️ Winter Tundra, 12th = ⚔️ Godfall, 13th = 🌠 Starfall

// Issue #21 (kid 2026-11-09): every machine upgrade costs 90% more (x1.9), every plot upgrade 75% more (x1.75),
// every Treadmill / Student Table upgrade 50% more (x1.5). Change these 3 numbers if it's too hard!
export const MACHINE_COST_UP = 1.9;
export const PLOT_COST_UP = 1.75;
export const TRAINING_COST_UP = 1.5;

// ---- 繁殖機升級（小朋友 2026-10-11）：一次升晒 5 部 ----
// timeFactor：繁殖時間 × 幾多（0.8 = 快 20%）；cost：升去呢級要幾錢
export const MACHINE_LEVELS = [
  { name: 'Basic', timeFactor: 1, cost: 0 },
  // Issue #14 (kid 2026-10-23): ALL machine upgrades cost more. Before → now:
  // Nature Growth $5.5K → $10K · Mountain Magic $75K → $250K · La Combination $1M → $4M · Dragon's Lair $15M → $75M
  { name: 'Nature Growth', timeFactor: 0.8, cost: 10000 },
  { name: 'Mountain Magic', timeFactor: 0.65, cost: 250000 }, // 加強：快 35%（本來 25%）
  // La Combination（小朋友 2026-10-11）：再快 30%（0.65 × 0.7 ≈ 快 55%）、一次放 2 隻、20% 機會寵物變大 1–10 倍
  { name: 'La Combination', timeFactor: 0.455, cost: 4000000, double: true, giantChance: 0.2 },
  // Dragon's Lair (kid 2026-10-17): 60% faster than Basic, 2 animals at a time, answer questions to speed up.
  // Issue #14: machines do NOT give the 🔥 FIRE mutation any more (pets that already have Fire keep it)
  { name: "Dragon's Lair", timeFactor: 0.4, cost: 75000000, double: true, giantChance: 0.2, quiz: true },
  // ☄️ Meteoric Dragon's Lair (Issue #14, kid 2026-10-23): the BIG end-game machine, a blue meteor-dragon cave.
  // 70% faster than Basic, 2 animals at a time, questions, 25% GIANT, and meteoricChance = chance (0 to 1)
  // that each pet comes out with the ☄️ METEORIC mutation (x METEORIC_MONEY money)
  { name: "Meteoric Dragon's Lair", timeFactor: 0.3, cost: 5000000000, double: true, giantChance: 0.25, quiz: true, meteoricChance: 0.15 },
  // 🛸 Alien Mothership (Issue #21, kid 2026-11-09): a flying mothership with a glass dome. alienChance = chance (0 to 1)
  // that each pet comes out with the 👽 ALIEN mutation (x ALIEN_MONEY money). Its cost is NOT made 90% more (MACHINE_COST_UP)
  { name: 'Alien Mothership', timeFactor: 0.25, cost: 75000000000, double: true, giantChance: 0.25, quiz: true, meteoricChance: 0.15, alienChance: 0.5, noRaise: true },
  // ⚡ Godfall (Issue #37, kid 2026-12-08): $75B, put in 3 animals at a time (triple). godfallChance = chance (0 to 1)
  // each pet comes out with the ⚡ GODFALL mutation (x GODFALL_MONEY money). No more METEORIC or ALIEN from this machine.
  { name: 'Godfall', timeFactor: 0.2, cost: 75000000000, double: true, triple: true, giantChance: 0.25, quiz: true, godfallChance: 0.5, noRaise: true },
  // ❄️ Issue #41 (kid 2026-12-24): two winter machines. 1Qa = 1,000,000,000,000,000 (one quadrillion).
  // frozenChance = chance (0 to 1) each pet comes out with the 🧊 FROZEN mutation (x FROZEN_MONEY money);
  // tundraChance = same for 🏔️ TUNDRA (x TUNDRA_MUTATION_MONEY). They still give GODFALL too.
  // 👑 Snow Lord: an ice throne, ice crown, banners and crystal pillars. 1Qa, 3 animals at a time
  { name: 'Snow Lord', timeFactor: 0.17, cost: 1e15, double: true, triple: true, giantChance: 0.28, quiz: true, godfallChance: 0.5, frozenChance: 0.3, noRaise: true },
  // 🌌 Winter Godlike: aurora ribbons, a floating ice halo, glowing runes and a light beam. 10Qa
  { name: 'Winter Godlike', timeFactor: 0.14, cost: 1e16, double: true, triple: true, giantChance: 0.3, quiz: true, godfallChance: 0.5, frozenChance: 0.4, tundraChance: 0.25, noRaise: true },
].map((lv) => ({ ...lv, cost: lv.noRaise ? lv.cost : Math.round(lv.cost * MACHINE_COST_UP) }));
export const MACHINE_QUIZ_CUT = 0.3; // Right answer: cut this much of the time that is left (0.3 = 30%)...
export const MACHINE_QUIZ_MIN_CUT = 20; // ...but always at least this many seconds
export const MACHINE_QUIZ_COOLDOWN = 10; // Seconds before the same machine can ask another question
export const FIRE_MONEY = 4; // 🔥 FIRE pets earn this many times more money
export const ECLIPSE_MONEY = 6; // 🌑 ECLIPSE pets (hit by an Eclipse laser) earn this many times more money
export const SPECTRAL_MONEY = 4; // 👻 SPECTRAL pets (from a Halloween Shard) earn this many times more money
export const PHANTOM_MONEY = 5; // 🟣 PHANTOM pets (from a Halloween Shard) earn this many times more money
export const METEORIC_MONEY = 5; // ☄️ METEORIC pets (from a Meteoric Shard) earn this many times more money
export const ASTRAL_MONEY = 8; // 🌌 ASTRAL pets earn this many times more money
export const COSMIC_MONEY = 7; // 🌌 COSMIC (Issue #31 Admin Abuse Cosmic Weather): pets earn this many times more money
export const WANTED_MONEY = 8; // 📜 WANTED (Issue #38 Gunner's Shop: Wanted Shard, a sheriff star + WANTED poster over the pet): pets earn this many times more money
export const RUNE_MONEY = 2; // 🔮 RUNE (Issue #38 Ice Forge: the 🌌 Rune Sky every hour at :50, or a Rune Shard from the Rune Giant): pets earn this many times more money (kid: "RUNE MUTATION 2X")
export const STARFALL_MONEY = 7; // 🌟 STARFALL (Issue #38, 12-13 Admin Abuse: ⭐ Starfall Heights event): pets earn this many times more money
export const STARFALL_WILD_CHANCE = 25; // ⭐ Starfall Heights event: % chance a wild animal spawns with the 🌟 STARFALL mutation
// 🌨️ SNOWGLOBE (Issue #41 Dragon update): a snow globe around the pet. Win the 🐉 Frost Dragon fight (Snowglobe Shard),
// or find a wild animal with it in the 4 Christmas biomes
export const SNOWGLOBE_MONEY = 9;
export const MECHA_MONEY = 8; // 🤖 Issue #41（12-20 Admin Abuse）：打贏 Robot Krampus 故事 → 🤖 Mecha Shard
export const SNOWGLOBE_WILD_CHANCE = 6; // % chance a wild animal in the 4 Christmas biomes spawns with 🌨️ SNOWGLOBE
export const AURORA_MONEY = 9; // 🌌 AURORA (Issue #33 Snowy Bunker Frozen Shop: Aurora Shard): pets earn this many times more money
export const COSMIC_WEATHER_CHANCE = 25; // 🌌 Cosmic Weather: % chance a wild animal spawns with the COSMIC mutation
export const DEMONIC_MONEY = 10; // 😈 DEMONIC pets (Demonic Shard / Witch Tower) earn this many times more money
export const TIME_MONEY = 6; // ⏳ TIME pets (cute googly eyes + clock halo, from a Time Shard) earn this many times more money - change it if you like!
export const GODFALL_MONEY = 12; // ⚔️ GODFALL pets (50% from the Godfall Happy Machine, Issue #37) earn this many times more money
export const ALIEN_MONEY = 4; // 👽 ALIEN pets (50% from the Alien Mothership machine, Issue #21) earn this many times more money
export const TUNDRA_MUTATION_MONEY = 4; // 🏔️ TUNDRA pets (snowy fur, from a Tundra Shard in the Seasonal Shop, Issue #25) earn this many times more money
export const FROZEN_MONEY = 6; // 🧊 FROZEN pets (frozen in glowing ice, from a Frozen Shard in the Seasonal Shop, Issue #25) earn this many times more money
export const PRESENT_MONEY = 5; // 🎁 PRESENT pets (wrapped like a Christmas gift, from a Present Shard, Issue #25) earn this many times more money
export const TAME_MONEY = 3; // 🤠 TAME pets (from a Tame Shard, Special's Stall, Issue #16) earn this many times more money
// ⏳ A Time Shard falls from the sky near you every random TIME_SHARD_MIN to TIME_SHARD_MAX minutes of play time
export const TIME_SHARD_MIN = 1; // shortest wait (minutes)
export const TIME_SHARD_MAX = 10; // longest wait (minutes)
export const TIME_SHARD_STAY = 2; // minutes before a Time Shard on the ground fades away if nobody picks it up

// ---- 圖鑑獎勵：第一次登記一種動物、集齊一個生態區 ----
export const INDEX_NEW_SPECIES_REWARD = [20, 100, 500, 3000, 20000, 150000, 1500000, 2000000, 3000000, 5000000, 8000000, 15000000, 30000000, 6000000, 9000000, 12000000, 18000000]; // 14th–17th = 🐉 Christmas biomes (Issue #41) · 8–10th = Halloween, 11th = ❄️ Winter Tundra, 12th = ⚔️ Godfall, 13th = 🌠 Starfall
export const INDEX_BIOME_COMPLETE_REWARD = [200, 1500, 10000, 75000, 500000, 4000000, 40000000, 60000000, 90000000, 150000000, 250000000, 500000000, 1000000000, 300000000, 450000000, 600000000, 900000000]; // 14th–17th = 🐉 Christmas biomes (Issue #41) · 8–10th = Halloween, 11th = ❄️ Winter Tundra, 12th = ⚔️ Godfall, 13th = 🌠 Starfall

// ---- 跑步機／學生桌升級 ----
// 第 L 級：每秒加 5 × 2^(L-1)；升去下一級要 50 × 2.4^(L-1) 蚊（小朋友 2026-10-11 話要貴啲）
// 例：Lv1→2 $50、Lv5→6 $1,659、Lv10→11 $132,000、Lv13→14 $1,826,000
// 跑步機再慢 10%（小朋友要求）：stat = 'speed' 就 × 0.9
// 15 級，每級一個款：Basic → … → Mountain Magic（14）→ Astral（15，MAX）
export const MAX_TRAINING_LEVEL = 23; // ❄️ Issue #41: Lv22 🌨️ Snowstorm, Lv23 🐺 Winter Claws; // Issue #37: Lv20 🏔️ Titan Peaks, Lv21 🌠 Starfall Heights; // Lv17 Inferno Sanctuary（小朋友 2026-10-18）、Lv18 🛸 Alien Mothership（Issue #21）
// 小朋友 2026-10-11 加強：Lv14 Mountain Magic ×1.5、Lv15 Astral ×2
const TOP_LEVEL_BUFF = { 14: 1.5, 15: 2, 16: 6 }; // Lv16 Prehistoric Age（本來叫 Astral King's Kingdom，Issue #14 改名）: x6（小朋友 2026-10-17：再勁啲，本來 x3）
// Lv17 Inferno Sanctuary (kid 2026-10-18): gives a random amount between these 2 numbers every second
export const INFERNO_GAIN = [1000000, 1500000];
// Lv18 🛸 Alien Mothership (Issue #21): random amount between these 2 numbers every second
export const ALIEN_GAIN = [4000000, 6000000];
export const ALIEN_TRAINING_COST = 75000000000; // kid: $75B (not made 50% more)
// Lv19 💀 Shadow Realm (Issue #21, kid 2026-11-14): costs $150B, gives 6M–7M per second
export const SHADOW_GAIN = [6000000, 7000000];
export const SHADOW_TRAINING_COST = 150000000000;
// Lv20 🏔️ Titan Peaks (Issue #37, kid 2026-12-08): costs $400B, gives 10M–15M per second
export const TITAN_GAIN = [10000000, 15000000];
export const TITAN_TRAINING_COST = 400000000000;
// 🏔️ Issue #38 (kid 2026-12-09): while you train on a Titan Peaks machine, the TITAN ROARS at you every this many seconds
// and gives you a random boost for TITAN_ROAR_SECONDS seconds. (Starfall Heights has NO boosts.)
export const TITAN_ROAR_EVERY = 45;
export const TITAN_ROAR_SECONDS = 60;
// Lv21 🌠 Starfall Heights (Issue #37, kid 2026-12-08): costs $1T, gives 15M–25M per second
export const STARFALL_GAIN = [15000000, 25000000];
export const STARFALL_TRAINING_COST = 1000000000000;
// ❄️ Lv22 🌨️ Snowstorm (Issue #41, kid 2026-12-24): costs 300Qa (300 quadrillion), gives 3B–5B per second
// (kid "yeah balance it": was 25M–40M, far too little for a 300,000× price jump from Starfall)
export const SNOWSTORM_GAIN = [3000000000, 5000000000];
export const SNOWSTORM_TRAINING_COST = 300e15;
// ❄️ Lv23 🐺 Winter Claws (Issue #41, kid 2026-12-24): costs 500Qa, gives 4.5B–7.5B per second (balanced, was 40M–65M)
export const CLAWS_GAIN = [4500000000, 7500000000];
export const CLAWS_TRAINING_COST = 500e15;
export const SHADOW_PHANTOM_EVERY = 40; // 👻 a Phantom comes every this many seconds while you train on a Shadow Realm machine
export const SHADOW_PHANTOM_SECONDS = 60; // 👻 how long the Phantom's random boost lasts (seconds)
export const trainingRange = (level) => (level >= 23 ? CLAWS_GAIN : level >= 22 ? SNOWSTORM_GAIN : level >= 21 ? STARFALL_GAIN : level >= 20 ? TITAN_GAIN : level >= 19 ? SHADOW_GAIN : level >= 18 ? ALIEN_GAIN : level >= 17 ? INFERNO_GAIN : null);
export const trainingGain = (level, stat = 'iq', roll = Math.random()) =>
  trainingRange(level)
    ? Math.round(trainingRange(level)[0] + (trainingRange(level)[1] - trainingRange(level)[0]) * roll)
    : Math.round(5 * 2 ** (level - 1) * (stat === 'speed' ? 0.9 : 1) * (TOP_LEVEL_BUFF[level] ?? 1));
// 升去 Lv2–13 貴 10%（小朋友 2026-10-11），升去 Lv14／15 價錢唔變
// Lv13–16 cost 30% more (kid 2026-10-18). Lv17 Inferno Sanctuary costs INFERNO_COST.
export const LATE_LEVEL_EXTRA = 1.3;
export const INFERNO_COST = 5000000000; // Issue #14: $1B → $5B
// Issue #14 (kid 2026-10-23): Treadmill & Student Table upgrades cost MORE.
// Up to Lv COST_RAMP_FROM: same price as before (easy start). After that each level is COST_RAMP times more
// expensive than its old price, piling up, but never more than COST_RAMP_MAX times. To Lv8 x1.6, Lv10 x2.3, Lv13 x3.8, Lv15+ x5
export const COST_RAMP_FROM = 5;
export const COST_RAMP = 1.18;
export const COST_RAMP_MAX = 5;
const costRamp = (toLevel) => (toLevel <= COST_RAMP_FROM ? 1 : Math.min(COST_RAMP_MAX, COST_RAMP ** (toLevel - COST_RAMP_FROM)));
// 顯示用：Lv17 係一個範圍（例如 "1M–1.5M"）
export const trainingGainLabel = (level, stat, fmt) => (trainingRange(level) ? trainingRange(level).map(fmt).join('–') : fmt(trainingGain(level, stat)));
export const upgradeCost = (level) =>
  level + 1 >= 23 ? CLAWS_TRAINING_COST
    : level + 1 >= 22 ? SNOWSTORM_TRAINING_COST
    : level + 1 >= 21 ? STARFALL_TRAINING_COST
    : level + 1 >= 20 ? TITAN_TRAINING_COST
    : level + 1 >= 19 ? SHADOW_TRAINING_COST
    : level + 1 >= 18 ? ALIEN_TRAINING_COST
    : Math.round(TRAINING_COST_UP * (level + 1 >= 17 ? INFERNO_COST : 50 * 2.4 ** (level - 1) * (level + 1 <= 13 ? 1.1 : 1) * (level + 1 >= 13 ? LATE_LEVEL_EXTRA : 1) * costRamp(level + 1)));

// ---- 🎣 HALLOWEEN FISHING (kid 2026-10-19; Issues #8 #9 2026-10-21): 15 rods, fish for eggs AND 🌽 Candy Corn ----
// Everybody gets the Twig Rod FREE. Better rods cost 🌽 Candy Corn (you get it by fishing) and you KEEP them (saved).
// price = 🌽 Candy Corn · bite = [fastest, slowest] seconds until a fish bites · luck = 0 to 1 (more = rarer eggs)
// eternal = 0 to 1: chance boost for the ETERNAL Voidseer Pumpkin egg (only the best rods have it!)
export const FISHING_RODS = [
  { name: 'Twig Rod', price: 0, bite: [14, 22], luck: 0, eternal: 0, color: '#8d6e63', glow: '#ffcc80' },
  { name: 'Bone Rod', price: 30, bite: [12, 19], luck: 0.05, eternal: 0, color: '#eeeeee', glow: '#fff59d' },
  { name: 'Cobweb Caster', price: 65, bite: [11, 17], luck: 0.1, eternal: 0, color: '#b0bec5', glow: '#e1f5fe' },
  { name: 'Pumpkin Pole', price: 125, bite: [10, 15], luck: 0.16, eternal: 0, color: '#ff8f00', glow: '#ffd54f' },
  { name: 'Candy Corn Rod', price: 200, bite: [9, 14], luck: 0.22, eternal: 0, color: '#ffb300', glow: '#fff176' },
  { name: 'Bat Wing Rod', price: 350, bite: [8, 13], luck: 0.29, eternal: 0, color: '#4a148c', glow: '#ce93d8' },
  { name: "Witch's Broom Rod", price: 550, bite: [7, 11], luck: 0.36, eternal: 0, color: '#6d4c41', glow: '#b9f6ca' },
  { name: 'Graveyard Reel', price: 900, bite: [6, 10], luck: 0.43, eternal: 0, color: '#546e7a', glow: '#80cbc4' },
  { name: 'Spectral Rod', price: 1500, bite: [5.5, 9], luck: 0.5, eternal: 0, color: '#80deea', glow: '#e0f7fa' },
  { name: 'Moonlight Rod', price: 2500, bite: [5, 8], luck: 0.58, eternal: 0, color: '#c5cae9', glow: '#fffde7' },
  { name: 'Cauldron Caster', price: 4000, bite: [4.5, 7], luck: 0.66, eternal: 0, color: '#2e7d32', glow: '#76ff03' },
  { name: 'Phantom Rod', price: 6000, bite: [4, 6], luck: 0.74, eternal: 0.1, color: '#311b92', glow: '#b388ff' },
  { name: 'Wraith Reaper Rod', price: 10000, bite: [3.5, 5.5], luck: 0.82, eternal: 0.25, color: '#1b5e20', glow: '#69f0ae' },
  { name: 'Bone Drake Rod', price: 15000, bite: [3, 5], luck: 0.91, eternal: 0.5, color: '#4a148c', glow: '#ea80fc' },
  { name: "Voidseer's Reel", price: 25000, bite: [2, 4], luck: 1, eternal: 1, color: '#12002b', glow: '#18ffff' },
];
// How much the best luck multiplies each rarity (Common goes DOWN, rare stuff goes UP)
export const FISHING_RARITY_BOOST = { Common: -0.85, Rare: 0, Epic: 1.5, Legendary: 4, Mythic: 10, Eternal: 60 };
// Seconds you have to press E when the bobber dips ("!")
export const FISHING_BITE_WINDOW = 2;
// 🌽 What you catch: this chance (0 to 1) is Candy Corn, the rest is an egg
export const FISHING_CANDY_CHANCE = 0.6;
// 🌽 Candy Corn per catch: base × 1.28 for every better rod (Twig Rod 5 … Voidseer's Reel 158)
export const FISHING_CANDY_BASE = 5;
export const FISHING_CANDY_GROWTH = 1.28;
// 🌽 Pile sizes: chance + how many times the base. A higher cast makes bigger piles more likely (+ bonus × power).
// big: true = plays the BIG CATCH animation
export const FISHING_CANDY_PILES = [
  { name: 'Handful', chance: 0.7, mul: [0.8, 1.3] },
  { name: 'Big Pile', chance: 0.24, mul: [2, 3], bonus: 0.12 },
  { name: 'CANDY MOUNTAIN', chance: 0.06, mul: [6, 9], bonus: 0.05, big: true },
];
// ⚡ Power bar: one trip up and down takes this many seconds
export const FISHING_POWER_PERIOD = 1.4;
// 🎯 Aiming (Issue #10): the bobber lands where you look. The power bar sets how FAR you can throw:
// empty bar = up to `min` metres, full bar = up to `max` metres (aim closer and it lands right where you look)
export const FISHING_CAST_RANGE = { min: 6, max: 22 };
// ⚡ A full power bar adds this much luck (rarer eggs) and Candy Corn ×1.4 (an empty bar ×0.6)
export const FISHING_POWER_LUCK = 0.25;
// 🎣 Reeling: the meter starts at `start`; each press adds `gain` (+5% for every better rod);
// heavy catches need more presses (FISHING_REEL_WEIGHT); it drains `drain` per second; the fish tugs back `tug` now and then.
// Meter full = caught! Meter empty = it got away.
export const FISHING_REEL = { start: 0.3, gain: 0.075, rodBonus: 0.05, drain: 0.14, tug: 0.035 };
export const FISHING_REEL_WEIGHT = { candy: 1, bigCandy: 1.5, Common: 1, Rare: 1.1, Epic: 1.25, Legendary: 1.45, Mythic: 1.7, Eternal: 2 };

// ---- 📚 Word Power: chance (0 to 1) that a quiz question is a school vocabulary question instead of an animal fact ----
export const VOCAB_CHANCE = 0.4;

// ---- 障礙物：每個生態區幾多個、郁得幾快 ----
// Kid 2026-10-18: "make obstacles harder to dodge" → +2 each, about 40% faster, sudden dashes, harder to jump over
export const HAZARD_COUNT = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 8, 9, 10, 8]; // 11th–14th = 🐉 Christmas biomes (Issue #41; v2 2026-12-20: biomes are smaller now, so a few less) // 8th = ❄️ Winter Tundra, 9th = ⚔️ Godfall, 10th = 🌠 Starfall
export const HAZARD_SPEED = [4.2, 5.6, 7, 8.4, 10.5, 12.6, 14, 15, 16, 17, 14, 15, 16, 17];
// Every few seconds an obstacle may suddenly DASH (this many times faster for a moment) or turn around
export const HAZARD_DASH_SPEED = 2.2;
export const HAZARD_DASH_SECONDS = 0.7;
export const HAZARD_SURPRISE_EVERY = [2, 5]; // seconds between surprises (random between these 2)
export const HAZARD_TURN_CHANCE = 0.35; // chance a surprise is a quick U-turn instead of a dash
// How high your feet must be to jump OVER an obstacle (bigger = harder; train Jump Power at the Gym!)
export const HAZARD_JUMP_CLEAR = 1.35; // a normal jump peaks at about 1.5, so you need good timing (was 1.0)

// ---- 地塊：一開始放到 8 隻，可以升級 10 次（每次 +1），最多 18 隻 ----
export const PLOT_START_SLOTS = 8;
// The last upgrade (number 11) is the ROYAL KINGDOM: +2 pets and x1.5 money for every pet on the plot
export const PLOT_ROYAL_LEVEL = 11; // 小朋友 2026-10-17：最後一級 +2 隻位 + 錢 x1.5
export const PLOT_ROYAL_SLOTS = 2; // Royal Kingdom gives this many extra pet slots
export const PLOT_ROYAL_MONEY = 1.5; // Royal Kingdom money multiplier for all plot pets
export const PLOT_ROYAL_COST_MULTI = 3; // Royal Kingdom costs this many times a normal upgrade
// 🛸 Upgrade 12 (Issue #21, kid 2026-11-09): FUTURISTIC plot: shiny fences, +2 more pets, x3 money (instead of Royal's x1.5)
export const PLOT_FUTURE_LEVEL = 12;
export const PLOT_FUTURE_SLOTS = 2;
export const PLOT_FUTURE_MONEY = 3;
export const PLOT_FUTURE_COST_MULTI = 6; // costs this many times a normal upgrade
// ⚡ Godfall plot (Issue #37, kid 2026-12-08): costs $75B, money x3 MORE than Futuristic (so x9 in total)
export const PLOT_GODFALL_LEVEL = 13;
export const PLOT_GODFALL_MONEY = 3; // on top of Futuristic's x3
export const PLOT_GODFALL_COST = 75000000000;
// ❄️ Issue #41 (kid 2026-12-24): 👑 Snow Lord (Lv14, 1Qa) and 🌌 Winter Godlike (Lv15, 10Qa).
// Each gives +2 pet slots and x3 MORE money on top of the levels before (Godfall x9 → Snow Lord x27 → Winter Godlike x81)
export const PLOT_SNOWLORD_LEVEL = 14;
export const PLOT_SNOWLORD_SLOTS = 2;
export const PLOT_SNOWLORD_MONEY = 3;
export const PLOT_SNOWLORD_COST = 1e15;
export const PLOT_WINTERGOD_LEVEL = 15;
export const PLOT_WINTERGOD_SLOTS = 2;
export const PLOT_WINTERGOD_MONEY = 3;
export const PLOT_WINTERGOD_COST = 1e16;
export const PLOT_MAX_UPGRADES = PLOT_WINTERGOD_LEVEL;
export const plotSlots = (plotLevel) => PLOT_START_SLOTS + Math.min(plotLevel, PLOT_ROYAL_LEVEL - 1) + (plotLevel >= PLOT_ROYAL_LEVEL ? PLOT_ROYAL_SLOTS : 0) + (plotLevel >= PLOT_FUTURE_LEVEL ? PLOT_FUTURE_SLOTS : 0) + (plotLevel >= PLOT_SNOWLORD_LEVEL ? PLOT_SNOWLORD_SLOTS : 0) + (plotLevel >= PLOT_WINTERGOD_LEVEL ? PLOT_WINTERGOD_SLOTS : 0);
export const plotMoneyMulti = (plotLevel) => (plotLevel >= PLOT_GODFALL_LEVEL ? PLOT_FUTURE_MONEY * PLOT_GODFALL_MONEY * (plotLevel >= PLOT_SNOWLORD_LEVEL ? PLOT_SNOWLORD_MONEY : 1) * (plotLevel >= PLOT_WINTERGOD_LEVEL ? PLOT_WINTERGOD_MONEY : 1) : plotLevel >= PLOT_FUTURE_LEVEL ? PLOT_FUTURE_MONEY : plotLevel >= PLOT_ROYAL_LEVEL ? PLOT_ROYAL_MONEY : 1);
export const plotUpgradeCost = (plotLevel) => plotLevel + 1 === PLOT_WINTERGOD_LEVEL ? PLOT_WINTERGOD_COST : plotLevel + 1 === PLOT_SNOWLORD_LEVEL ? PLOT_SNOWLORD_COST : plotLevel + 1 === PLOT_GODFALL_LEVEL ? PLOT_GODFALL_COST : Math.round(PLOT_COST_UP * 200 * 2.2 ** plotLevel * 1.1 * (plotLevel + 1 === PLOT_ROYAL_LEVEL ? PLOT_ROYAL_COST_MULTI : plotLevel + 1 === PLOT_FUTURE_LEVEL ? PLOT_FUTURE_COST_MULTI : 1)); // 貴 10%

// ---- 賣寵物：賣得幾錢 = 佢 1 分鐘賺到嘅錢 ----
export const SELL_SECONDS = 60;

// ---- New biome countdown (Issue #4): the wall at the end of the mountain bridge counts down to this day ----
export const NEW_BIOME_DATE = '2026-10-24';
export const KINGDOM_WILD_COUNT = 5; // 👑 How many wild animals are in the Enchanted Kingdom at the same time (Issue #23 kid: 5)
// Seeds for the extra Kingdom animals (the 1st one uses the normal biome seed)
export const kingdomExtraSeeds = (tag) => ['x', 'y', 'z', 'w', 'v', 'u', 't', 's'].slice(0, Math.max(0, KINGDOM_WILD_COUNT - 1)).map((e) => `${tag}-b6${e}`);
// ❄️ Winter look for the loading screen + start screen (Issue #25 kid: Dec 1 - Dec 31, back to normal on Jan 1).
// It starts a bit early (from WINTER_START_DAY in November) so the Christmas update looks wintery right away.
export const WINTER_START_DAY = 20; // November day when the winter look starts (31 = only December)
export const isWinterSeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 10 && d.getDate() >= WINTER_START_DAY);
export const seasonTheme = (d = new Date()) => (isWinterSeason(d) ? 'winter' : 'nature');
// ❄️ Biome 8 Winter Tundra (Issue #25): right behind the Enchanted Kingdom (the back wall is gone). false = hide it (your Tundra pets stay yours!)
export const TUNDRA_ON = true;
export const TUNDRA_WILD_COUNT = 3; // ❄️ How many wild animals are in the Winter Tundra at the same time
export const XMAS_WILD_COUNT = 3; // 🐉 Issue #41: wild animals in EACH of the 4 Christmas biomes at the same time
export const CELESTIAL_WILD_COUNT = 3; // ⚔️🌠 How many wild animals are in Godfall (and in Starfall) at the same time (Issue #38)
// Seeds for the extra Tundra animals (the 1st and 2nd use the normal biome seeds)
export const tundraExtraSeeds = (tag) => ['3', '4', '5', '6'].slice(0, Math.max(0, TUNDRA_WILD_COUNT - 2)).map((e) => `${tag}-b7-${e}`);
export const NEW_BIOME_ON = true; // 👑 Enchanted Kingdom (Biome 7) (2026-11-03 kid: hidden, the gate stays shut). true = bring it back. Your Kingdom pets stay yours!

// ---- 🧪 FUSE MACHINE (Issue #4): put in 3 pets, get 1 special fuse-only pet ----
// The day the Fuse Machine opens (year-month-day). Before this day it shows a countdown.
export const FUSE_OPEN_DATE = '2026-10-22';

// ---- ☄️ METEORIC 活動 + Meteoric Shop 開放日（小朋友 2026-10-22：同一日開）----
export const METEOR_EVENT_ON = false; // ☄️ METEORIC event + glowing meteor rocks (Issue #15: hidden). true = bring it back
export const HALLOWEEN_ON = false; // 🎃 Halloween World portal in the Hub (Issue #15: hidden, the fountain comes back). true = bring it back. Your Halloween pets & items stay yours!
export const PET_SKINS_ON = false; // 🎨 Pet skins (Issue #17: removed). true = bring the Pet Skins shop tab + looks back
export const METEOR_SHOP_ON = false; // ☄️ Meteoric Shop in the Hub (Issue #15: removed). true = bring it back. Things you already bought stay yours!
export const METEOR_OPEN_DATE = '2026-10-24';
// How good each rarity is when you put it IN (3 pets → score 0 to 12)
export const FUSE_RARITY_SCORE = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Mythic: 4 };
// Chance (%) of each result: Rhinoblade (Common), Spideron (Rare), Dunkleosteus (Epic), Puffaball (Legendary), Endangered Combination (Mythic)
// LOW = when you put in 3 Commons (score 0). HIGH = when you put in 3 Mythics (score 12). In between = a mix.
export const FUSE_CHANCES_LOW = [62, 28, 9, 1, 0];
export const FUSE_CHANCES_HIGH = [4, 10, 21, 35, 30];
// The new pet earns: (AVERAGE money/sec of the 3 pets you put in) x this number (depends on what you get)
// Nerfed (kid: "I got a 416mil/s Spideron"): it used to ADD UP all 3 pets and then multiply, so fusing again and again made pets crazy rich.
export const FUSE_MONEY_BONUS = { Common: 1, Rare: 1.2, Epic: 1.5, Legendary: 2, Mythic: 3 };

// ---- Biome 2 沙灘執垃圾：執一件有幾錢 ----
export const TRASH_REWARD = 20;

// ---- Laboratory + Mutated Scientist Poacher（小朋友 Issue #2）----
// 開實驗室：撳 Hub 入面（Magic Library 後面）嘅秘密紅色掣
// 實驗室傳送門：做到其中一樣就會開（true = 呢個方法用得；false = 唔用）
export const LAB_PORTAL_BY_PODS = true; // 方法 A：用鎚仔打爛晒啲玻璃艙
export const LAB_PODS = 4; // 有幾多個玻璃艙
export const LAB_PORTAL_BY_LEGENDARY = true; // 方法 B：交 Legendary 寵物俾傳送門（佢哋會由 Index 消失！）
export const LAB_LEGENDARY_NEEDED = 3; // 要交幾多隻 Legendary
// Boss 戰：每一輪佢會放無人機、叫腐化動物、開傳送門叫 Boss、用手拍你；之後佢會攰
// ---- Issue #4（2026-10-17）：三個 Phase，玩家唔會扣血（俾打中只係彈返起點）----
export const LAB_P1_HITS = 12; // Phase 1：用球棒打佢幾多下
export const LAB_P2_HITS = 24; // Phase 2：用球棒打佢幾多下
export const LAB_P3_CAPSULES = 1; // （舊 Phase 3，冇用咗：而家 Phase 3 係 POD BALL，睇下面 LAB_POD_CHARGE_HITS）
export const LAB_LAVA_EVERY = 5; // Phase 1：每幾秒佢腳底出一灘熔岩
export const LAB_LAVA_SECONDS = 7; // 熔岩留幾耐
export const LAB_P2_SPAWN_EVERY = 9; // Phase 2：每幾秒叫 1–2 個 Boss／動物
export const LAB_P2_MINION_SECONDS = 15; // Phase 2 叫出嚟嘅嘢追你幾耐
export const LAB_BAT_RANGE = 6.5; // 球棒：離佢幾近先打得中
export const LAB_BAT_COOLDOWN = 0.35; // 球棒：打完隔幾耐先打得再
export const LAB_LIVES = 5;

// 借動物之後 Boss 等幾多秒先追你（頭先佢企得太近，一借就捉到你）
export const BORROW_HEAD_START = 3; // 你有幾多個心（俾打中就扣 1 個；扣晒就返實驗室，可以再挑戰）
export const LAB_DRONES = 3; // 每輪幾多部炸彈無人機（之後每輪多 1 部）
export const LAB_CORRUPTED_ANIMALS = 2; // 每輪叫幾多隻腐化動物（小朋友 2026-10-17：唔好咁多，本來 4）
export const LAB_CORRUPTED_SECONDS = 30; // 腐化動物追你幾多秒，之後變灰燼
export const LAB_PORTAL_BOSSES = 2; // 傳送門出幾多個生態區 Boss
export const LAB_PORTAL_SECONDS = 60; // 傳送門 Boss 追你幾多秒，之後返入傳送門
export const LAB_SQUASH_FOLLOW = 3; // 拍手：紅框跟住你幾多秒（小朋友 2026-10-15）
export const LAB_SQUASH_WARNING = 0.6; // 紅框停低之後，再過幾多秒隻手先拍落嚟（越大越易避）
export const LAB_TIRED_SECONDS = 30; // 佢攰咗幾多秒（呢段時間要帶佢隻手拍落 Solar Energy Capsule）
export const LAB_CAPSULE_HITS = 4; // 要拍中幾多次 Capsule 先打得低佢
export const LAB_REWARD = 1000; // 打贏 Owner 俾你幾多錢
// ---- ⚡ Phase 3: POD BALL (kid's request 2026-11-03) ----
// The mech breaks apart and he curls into a big armoured POD BALL that charges at you.
// Lead it into the big Solar Capsules: each capsule zaps it with a big electric CHARGE.
export const LAB_POD_CHARGE_HITS = 3; // How many capsule CHARGES to beat the pod ball (there are 4 capsules)
export const LAB_POD_SIZE = 2.4; // Ball radius in metres (bigger = easier to hit capsules, harder to dodge)
export const LAB_POD_TRANSFORM_SECONDS = 3; // How long the "mech breaks into a ball" show lasts
export const LAB_POD_CHARGE_SPEED = 24; // How fast it CHARGES at you (metres per second)
export const LAB_POD_ROLL_SPEED = 6; // How fast it rolls after you between charges
export const LAB_POD_WINDUP = 1.3; // Warning time before a charge (red line on the ground). Bigger = easier
export const LAB_POD_CHARGE_SECONDS = 2.2; // Longest a single charge lasts
export const LAB_POD_TURN = 0.5; // How much it can steer while charging (0 = straight line only)
export const LAB_POD_REST = 1.6; // Seconds it rolls slowly after a charge, before the next warning
export const LAB_POD_STUN = 3; // Seconds it stays stunned after a capsule CHARGE zaps it

// ---- 💪 GYM（小朋友 2026-10-18）：實驗室爆炸之後喺前院隔籬出現，到呢日先開門 ----
// 日子格式：'年-月-日'。想早啲試？改做今日嘅日子就得
export const GYM_OPEN_DATE = '2026-10-31';
// 4X Treadmill：每 2–4 秒加一次 Speed，每次 = 4 × 你 Hub 跑步機每秒加嘅
export const GYM_TREADMILL_MULTI = 4;
export const GYM_TREADMILL_EVERY = [2, 4]; // 最少幾秒、最多幾秒
// Trampoline：企上去自動彈，每 5 秒 +1 Jump Power（冇升級）
export const GYM_JUMP_GAIN = 1;
export const GYM_JUMP_EVERY = 5;
// Jump Power：每 1 點跳高多幾多米（普通跳大約 2 米高），最多計幾多點
export const JUMP_POWER_HEIGHT = 0.02;
export const JUMP_POWER_MAX = 300; // 300 點 = 跳高多 6 米
// Brain Bench：每 3 秒同時加 Speed 同 IQ，每次 = 2 × Hub 跑步機／學生桌每秒加嘅
export const GYM_BENCH_MULTI = 2;
export const GYM_BENCH_EVERY = 3;
// Climbing Wall of Wisdom：每 2–4 秒加一次 IQ，每次 = 4 × 你 Hub 學生桌每秒加嘅
export const GYM_WALL_MULTI = 4;
export const GYM_WALL_EVERY = [2, 4];
// 🥊 Punching Bag of Power: Speed every 1.5–2.5 sec, each = this x your Hub treadmill's per-second gain
export const GYM_BAG_MULTI = 2.5;
export const GYM_BAG_EVERY = [1.5, 2.5];
// 🚣 Rowing Machine of Wisdom: Speed + IQ every 2.5 sec, each = this x your Hub treadmill / student table per-second gain
export const GYM_ROW_MULTI = 1.5;
export const GYM_ROW_EVERY = 2.5;

// 🍕 AFREAKY'S MINI GYM (Issue #41, kid 2026-12-20): a little gym in the Hub (next to the Happy Machines).
// Smaller than the main Treadmills / Student Tables (they give 1x every 1 second).
// MULTI = how many times one main-station gain, EVERY = seconds between gains.
export const MINI_GYM_TREADMILL_MULTI = 0.5; // 🏃 Mini Treadmill: Speed
export const MINI_GYM_TREADMILL_EVERY = 2.5;
export const MINI_GYM_BAG_MULTI = 0.6; // 🥊 Punching Bag: Speed
export const MINI_GYM_BAG_EVERY = 3;
export const MINI_GYM_BENCH_MULTI = 0.5; // 🏋️ Weights Bench: IQ
export const MINI_GYM_BENCH_EVERY = 3;
export const MINI_GYM_PULLUP_MULTI = 0.3; // 💪 Pull-up Bar: Speed AND IQ
export const MINI_GYM_PULLUP_EVERY = 3;

// ---- 🤪 CRAZY PET FRENZY (kid 2026-10-18): a VERY hidden button on the Secret Beach ----
// Press it → for a while, every biome is full of crazy pets (only Legendary / Mythic, often GIANT, sometimes 🔥 Fire or 🌑 Eclipse)
export const CRAZY_FRENZY_SECONDS = 60; // how long the frenzy lasts
export const CRAZY_COOLDOWN_MINUTES = 15; // how long until you can press the button again
export const CRAZY_MYTHIC_CHANCE = 40; // % chance a crazy pet is Mythic (the rest are Legendary)
export const CRAZY_GIANT_CHANCE = 50; // % chance a crazy pet is GIANT (x3 size and kg)
export const CRAZY_MUTATION_CHANCE = 35; // % chance a crazy pet has 🔥 Fire or 🌑 Eclipse

// ---- 🎃 HALLOWEEN (Issue #6) ----
// The day the Halloween portal in the middle of the Hub opens (year-month-day). Before this day it shows a countdown.
// The Secret Ranger Control Panel can open it early.
export const HALLOWEEN_OPEN_DATE = '2026-10-21';
// 🥚 Halloween eggs + NO MERCY bosses
// How fast each Halloween boss is (Speed you need to escape). Order: Pumpkin Tyrant, Hollow Wraith, Bone Drake.
// The Enchanted Royal Guardian is 440,000,000, so these are much faster!
export const HALLOWEEN_BOSS_SPEED = [1000000000, 3000000000, 10000000000];
export const HALLOWEEN_BOSS_SIZE = 3; // how big the bosses are (3 = like the Royal Guardian)
export const HALLOWEEN_HEAD_START = 3; // seconds before the egg's boss starts chasing you
// Wild Halloween eggs in the 3 spooky biomes (kid, Issue #9): Legendary, Mythic and Eternal eggs are this many times as likely
// (0.5 = half as likely; the chance they lose goes to Common/Rare/Epic). Fishing odds don't use this.
export const HALLOWEEN_WILD_TOP_RARITY_MULT = 0.5;
export const HALLOWEEN_EGGS_PER_BIOME = 3; // how many eggs lie in each Halloween biome
export const HALLOWEEN_EGG_RESPAWN = 40; // seconds until a new egg appears after one is taken
export const HALLOWEEN_FOG_NEAR = 3; // when you carry an egg, the fog closes in to this (smaller = scarier)
export const HALLOWEEN_FOG_FAR = 22;
// The 6 souls you catch with the Ghost Vacuum.
// dust = [min, max] Soul Dust you get for catching it
// catchSeconds = how long you must hold the vacuum on it with a Lv1 vacuum (stronger souls take longer)
// weight = how often it appears (bigger = more common)
// attackEvery = seconds between its slow soul-orb attacks (0 = it never attacks). The orbs are slow, so you can dodge them!
export const HALLOWEEN_SOULS = [
  { id: 'small', name: 'Small Soul', dust: [20, 20], catchSeconds: 1.5, weight: 40, attackEvery: 0 },
  { id: 'wandering', name: 'Wandering Soul', dust: [25, 50], catchSeconds: 2.5, weight: 28, attackEvery: 0 },
  { id: 'phantom', name: 'Phantom Spirit', dust: [50, 150], catchSeconds: 4, weight: 16, attackEvery: 6 },
  { id: 'wraith', name: 'Wraith Soul', dust: [200, 300], catchSeconds: 7, weight: 9, attackEvery: 5 },
  { id: 'ghoul', name: 'Ghoul', dust: [400, 500], catchSeconds: 10, weight: 5, attackEvery: 4 },
  { id: 'poltergeist', name: 'Poltergeist Ghoul', dust: [500, 1000], catchSeconds: 14, weight: 2, attackEvery: 3.5 },
];
// Soul orb attacks: how fast they fly (smaller = easier to dodge) and how long the warning glow lasts before they fire
export const HALLOWEEN_SOUL_ORB_SPEED = 6;
export const HALLOWEEN_SOUL_ORB_WARNING = 0.9;
// ❤️ Hearts in the Ghost World (Issue #9: an orb takes a heart, NOT your Soul Dust)
// GHOST_HEARTS = how many hearts you have · a soul orb hit takes 1 heart
// GHOST_HEART_REGEN = seconds without getting hit to get 1 heart back
// GHOST_HIT_SAFE = seconds after a hit when orbs can't hit you again
// At 0 hearts you're knocked out and wake up at the Ghost World train stop with full hearts
export const GHOST_HEARTS = 5;
export const GHOST_HEART_REGEN = 10;
export const GHOST_HIT_SAFE = 1.2;
// How many ghosts float around the Ghost World at the same time
export const GHOST_MAX_SOULS = 12;

// ---- 🚂 PHANTOM EXPRESS ----
// The train comes every this many minutes (at :00 on the real clock) and waits this many minutes for you
export const PHANTOM_EXPRESS_EVERY_MINUTES = 60;
export const PHANTOM_EXPRESS_STAY_MINUTES = 30;

// ---- 🐉 PUMPKIN REAPER DRAGON (Issue #11): a boss inside the Abandoned Manor ----
// It wakes up every REAPER_EVERY_MINUTES minutes on the real clock, at REAPER_AT_MINUTE past the hour
// (30 = at :30, so it doesn't clash with the Phantom Express at :00). Everybody sees the same time.
// A red warning shows REAPER_WARNING_SECONDS before. The manor door stays open for REAPER_WINDOW_MINUTES.
export const REAPER_EVERY_MINUTES = 60;
export const REAPER_AT_MINUTE = 30;
export const REAPER_WINDOW_MINUTES = 10;
export const REAPER_WARNING_SECONDS = 60;
export const REAPER_HP = 10000; // the dragon's HP (the Soul Blaster does 100 per shot)
export const REAPER_HEAD_MULT = 1.5; // hitting its pumpkin head does this many times more damage
export const REAPER_HEARTS = 5; // your hearts in the fight (each hit takes 1)
export const REAPER_HEART_REGEN = 12; // seconds without getting hit to get 1 heart back
export const REAPER_HIT_SAFE = 1.3; // seconds after a hit when nothing can hit you again
export const REAPER_ATTACK_GAP = 2.4; // seconds between attacks (it gets faster below half HP)
export const REAPER_ENRAGE_GAP = 0.7; // below half HP: the gap is this many times as long (0.7 = 30% faster)
export const REAPER_BOMBS = 4; // pumpkin bombs per throw (+1 when angry)
export const REAPER_BOMB_RADIUS = 3.2; // how big the red circle is (metres)
export const REAPER_FISH_PER_SUMMON = 3; // ghost fish that pop out of the floor each time (+1 when angry)
export const REAPER_FISH_MAX = 6; // most ghost fish at the same time
export const REAPER_FISH_HP = 300; // a ghost fish's HP (3 Soul Blaster shots)
export const REAPER_FIRE_PUSH = 16; // how hard the fire breath flings you
export const REAPER_KEEP_DAMAGE = true; // true = if you get knocked out, the dragon keeps its lost HP (until its time ends)
export const REAPER_SOUL_CANDY = 1; // 🍬 Soul Candy for beating it

// ---- 🐾 ECHO'S QUESTLINE (kid 2026-10-22): 10 daily quests in a row at Echo's Questline stall (Spawn Ruins) ----
// The day the questline opens (year-month-day). Before this day the stall shows "Opens on 24 Oct".
// The Secret Ranger Control Panel can open it early (state.echoQuestsEarly).
export const ECHO_QUESTS_OPEN_DATE = '2026-10-24';
// One quest at a time, in this order. Every day at midnight you start again from quest 1.
// track = what counts: fishCatch (catch anything fishing) · candyFish (Candy Corn you fish up) · eggGrab (pick up a wild egg)
//   eggRescue (bring an egg back to the Spawn Ruins) · eggHatch (hatch at the Egg Graveyard) · trainRide (board the Phantom Express)
//   ghostCatch (catch a ghost with the vacuum) · shardTrade (Halloween Shards traded at the Statue of Halloween)
// target = how many · biome (only for eggRescue) = egg must come from 0 Pumpkin Graveyard, 1 Hollow Sprites, 2 Abandoned Manor
// reward: candy = 🌽 Candy Corn · dust = 💀 Soul Dust · shards = 🔮 Halloween Shards · chests = 🧟 Zombified Chests
//   tokens = 🎟️ Skin Tokens · money = $ · pet = a pet that goes straight into your backpack
export const ECHO_QUESTS = [
  { emoji: '🎣', text: 'Catch 3 things at the Fishing Lake', track: 'fishCatch', target: 3, reward: { candy: 150 } },
  { emoji: '🌽', text: 'Fish up 50 Candy Corn', track: 'candyFish', target: 50, reward: { candy: 400, tokens: 3 } },
  { emoji: '🥚', text: 'Grab a wild egg in a spooky biome', track: 'eggGrab', target: 1, reward: { chests: 1, money: 50000 } },
  { emoji: '🏃', text: 'Bring 2 eggs back to the Spawn Ruins (run from the Boss!)', track: 'eggRescue', target: 2, reward: { dust: 600, tokens: 5 } },
  { emoji: '🐣', text: 'Hatch 2 eggs at the Egg Graveyard', track: 'eggHatch', target: 2, reward: { shards: 1, candy: 800 } },
  { emoji: '🚂', text: 'Ride the Phantom Express to the Ghost World', track: 'trainRide', target: 1, reward: { chests: 2, money: 250000 } },
  { emoji: '👻', text: 'Catch 20 ghosts with your vacuum', track: 'ghostCatch', target: 20, reward: { shards: 2, candy: 1500, tokens: 10 } },
  { emoji: '🗿', text: 'Trade for 3 Halloween Shards at the Statue of Halloween', track: 'shardTrade', target: 3, reward: { chests: 3, dust: 2000, tokens: 15 } },
  { emoji: '🌫️', text: 'Escape the Hollow Wraith: bring back a Hollow Sprites egg', track: 'eggRescue', biome: 1, target: 1, reward: { chests: 5, shards: 3, money: 2000000, tokens: 20 } },
  { emoji: '🐉', text: 'Escape the Bone Drake: bring back an Abandoned Manor egg', track: 'eggRescue', biome: 2, target: 1, reward: { pet: 'Soul Phantom', chests: 10, shards: 5, candy: 5000, tokens: 50 } },
];

// ---- 🧟🐕 ZONKO'S ZOMBIFIED CHEST (kid, Issue #8; seller renamed Echo → Zonko the zombie dog 2026-10-23) ----
// How much one Zombified Chest costs (in 🍬 Candy Corn)
export const ZOMBIE_CHEST_COST = 500;
// If you win Candy Corn from the chest, you get a random amount between these 2 numbers
export const ZOMBIE_CHEST_CANDY = [250, 750];
// What can come out of the chest, and the % chance of each (they should add up to 100)
export const ZOMBIE_CHEST_DROPS = [
  { name: 'Candy Corn', rarity: 'Common', chance: 51 },
  { name: 'Hollow Bat', rarity: 'Rare', chance: 24 },
  { name: 'Scarecrow', rarity: 'Epic', chance: 18 },
  { name: 'Pumpkin Golem', rarity: 'Legendary', chance: 6 },
  { name: 'Soul Phantom', rarity: 'Mythic', chance: 1 },
];

// ---- 🧹 GHOST VACUUM (buy and upgrade at the Vacuum Shop in the Ghost World, with Soul Dust) ----
// cost = Soul Dust to buy that level · power = how fast it catches (2 = twice as fast)
// range = how far it reaches (metres) · cone = how wide the beam is (degrees)
export const GHOST_VACUUM = [
  { name: 'Rusty Ghost Grabber', cost: 0, power: 1, range: 7, cone: 25, color: 0x9e9e9e },
  { name: 'Slime Sucker', cost: 600, power: 1.6, range: 9, cone: 30, color: 0x76ff03 },
  { name: 'Frost Phantom Vac', cost: 2500, power: 2.5, range: 11, cone: 34, color: 0x40c4ff },
  { name: 'Void Vortex', cost: 9000, power: 4, range: 13, cone: 38, color: 0xb388ff },
  { name: 'Golden Soul Reaper 5000', cost: 30000, power: 6.5, range: 16, cone: 42, color: 0xffd740 },
];

// ---- 🔮 HALLOWEEN SHARDS (Statue of Halloween) ----
// One shard costs this much Soul Dust
export const HALLOWEEN_SHARD_COST = 400;
// (Not used any more: since Issue #10 the shard ALWAYS works on the pet you pick in your Inventory)
export const SHARD_HIT_CHANCE = 25;
// The pet becomes 🟣 PHANTOM this % of the time, otherwise 👻 SPECTRAL
export const SHARD_PHANTOM_CHANCE = 50;

// ---- 😈 DEMONIC CHEST (kid, Issue #11): a reward from the endless Witch Tower ----
// What can come out of the chest, and the chance of each.
// The kid's list adds up to 105 (65 + 20 + 15 + 4.5 + 0.5), so the game shares them out of 105:
// the REAL chance = chance / 105 (Imp 61.9%, Toro 19%, Demonic Whale 14.3%, Skeleton Horseman 4.3%, Lava Cerberus 0.48%)
// Want exact numbers? Make them add up to 100 and they will be exactly what you type.
export const DEMONIC_CHEST_DROPS = [
  { name: 'Imp', rarity: 'Common', chance: 65 },
  { name: 'Toro', rarity: 'Rare', chance: 20 },
  { name: 'Demonic Whale', rarity: 'Epic', chance: 15 },
  { name: 'Skeleton Horseman', rarity: 'Legendary', chance: 4.5 },
  { name: 'Lava Cerberus', rarity: 'Mythic', chance: 0.5 },
];
// 😈 Witch Tower eggs: how long they take to hatch at the 🪦 Egg Graveyard (seconds)
export const LAVA_BLOOM_HATCH = 1200; // Legendary egg (20 minutes)
export const PUMPKGRIM_HATCH = 2400; // Mythic egg (40 minutes)

// ---- 🗼 ENDLESS WITCH TOWER (kid, Issue #11): fight zombies and cure corrupted animals, floor after floor ----
// The rewards are in src/data/towerRewards.js
export const TOWER_HEARTS = 5; // your hearts in the tower (each hit takes 1)
export const TOWER_HEART_REGEN = 10; // seconds without getting hit to get 1 heart back
export const TOWER_HIT_SAFE = 1.2; // seconds after a hit when nothing can hit you again
export const TOWER_KO_KEEP = 0.5; // knocked out: you keep this much of your 🎒 tower bag (0.5 = half). Leave by the 🚪 door = keep it ALL
// How many enemies on floor N: TOWER_BASE_ENEMIES + N × TOWER_ENEMIES_PER_FLOOR (never more than TOWER_MAX_ENEMIES)
export const TOWER_BASE_ENEMIES = 3;
export const TOWER_ENEMIES_PER_FLOOR = 0.8;
export const TOWER_MAX_ENEMIES = 18;
export const TOWER_MAX_AT_ONCE = 8; // most enemies in the room at the same time (the rest come out of the portals later)
// Enemies get stronger every floor: HP × (1 + TOWER_HP_GROWTH × (N - 1)), speed × (1 + TOWER_SPEED_GROWTH × (N - 1))
export const TOWER_HP_GROWTH = 0.15;
export const TOWER_SPEED_GROWTH = 0.025;
export const TOWER_MAX_SPEED_MULT = 1.6; // but never faster than this many times
export const TOWER_DOUBLE_DAMAGE_FLOOR = 20; // from this floor, hits take 2 ❤️ instead of 1
export const TOWER_BOSS_EVERY = 5; // a MINI-BOSS every this many floors (5, 10, 15...)
// Corrupted animals: share of the enemies that are animals = TOWER_ANIMAL_SHARE + N × TOWER_ANIMAL_SHARE_GROWTH (max TOWER_ANIMAL_SHARE_MAX)
export const TOWER_ANIMAL_SHARE = 0.15;
export const TOWER_ANIMAL_SHARE_GROWTH = 0.03;
export const TOWER_ANIMAL_SHARE_MAX = 0.5;
// The enemies. hp = HP on floor 1 (the Soul Blaster does 100 per shot) · speed = metres per second · from = first floor it can show up
export const TOWER_ENEMIES = {
  walker: { name: 'Zombie', hp: 300, speed: 2.3, from: 1 }, // shambles to you and swipes
  runner: { name: 'Speedy Zombie', hp: 180, speed: 4.4, from: 4 }, // small and fast
  spitter: { name: 'Slime Zombie', hp: 260, speed: 1.9, from: 7 }, // stays back and throws green slime (red circle = where it lands)
  brute: { name: 'Big Zombie', hp: 900, speed: 1.6, from: 9 }, // big, slow and tough
  animal: { name: 'Corrupted animal', hp: 420, speed: 2.6, from: 2, dash: 15 }, // runs at you (dash = charge speed). Never hurt: at 0 HP it is CURED 💚
  // Issue #14: new zombies with cool attack skills (weight = how often it is picked, bigger = more often)
  leaper: { name: 'Leaper Zombie', hp: 240, speed: 3.0, from: 3, weight: 2 }, // crouches, then POUNCES on the red circle
  shield: { name: 'Shield Zombie', hp: 420, speed: 1.9, from: 5, weight: 1.8 }, // its shield blocks shots: hit its HEAD or BACK (explosions get round it)
  bomber: { name: 'Bomber Zombie', hp: 280, speed: 2.0, from: 6, weight: 1.8 }, // throws pumpkin bombs: run out of the red circle before BOOM
  frost: { name: 'Frost Zombie', hp: 320, speed: 2.1, from: 8, weight: 1.6, slow: 0.5, slowTime: 2.5 }, // throws ice balls: a hit makes you SLOW (slow = speed ×0.5 for slowTime seconds)
  splitter: { name: 'Splitter Zombie', hp: 520, speed: 1.8, from: 10, weight: 1.4 }, // poof it and it splits into 2 Mini Zombies
  mini: { name: 'Mini Zombie', hp: 110, speed: 3.6, from: 999 }, // only comes out of a Splitter
  necro: { name: 'Necro-Witch Zombie', hp: 380, speed: 1.7, from: 12, weight: 0.9, heal: 160 }, // heals friends with a green beam + summons Mini Zombies. Poof it first!
  // Issue #15 (kid, 25 Oct): 5 more zombies (code: src/towerZombies2.js)
  bat: { name: 'Vampire Bat', hp: 90, speed: 5.0, from: 2, weight: 0.7, pack: [2, 3], maxAlive: 5, buffRange: 6, buffTime: 10 }, // flies in a group (pack = how many, maxAlive = most bats at once) and swoops at you. Poof one and zombies within buffRange metres get FAST + hit for 2 ❤️ for buffTime seconds!
  balloon: { name: 'Zombie Balloon', hp: 320, speed: 2.2, from: 6, weight: 1.3, popAt: 0.4 }, // floats high and drops pumpkin bombs (red circle). Shoot its 4 balloons (or get it under popAt = 40% HP) and it falls down
  cannon: { name: 'Zombie Cannon', hp: 480, speed: 1.4, from: 8, weight: 1.1, blast: 3.6, reload: 5.5 }, // stays far away and fires BIG cannonballs (blast = boom size in metres, reload = seconds). It turns slowly: run round its side!
  draculo: { name: 'Draculo', hp: 450, speed: 2.4, from: 9, weight: 1.1, heal: 0.12 }, // turns into bat mist and pops up next to you (red mark), then swipes its cape. Heals (heal = 12% HP) when it hits you
  leader: { name: 'Zombie Leader', hp: 750, speed: 2.0, from: 11, weight: 0.9, rallyRange: 9, rallyTime: 6, rallySpeed: 1.3 }, // blows its war horn: zombies within rallyRange metres get rallySpeed × faster for rallyTime seconds
};
export const TOWER_CRATE_CHANCE = 0.05; // 📦 Weapon Crate: chance a poofed zombie drops one (0.05 = 5%). Pick it up = a new random weapon for this tower run
// Mini-bosses every TOWER_BOSS_EVERY floors: 👑 Zombie King (floor 5, 15, 25...) and a 😵 GIANT corrupted animal (floor 10, 20, 30...)
// HP grows by TOWER_BOSS_GROWTH every time one comes back (0.35 = +35%)
export const TOWER_BOSS_HP = { king: 5000, giant: 6000 };
export const TOWER_BOSS_GROWTH = 0.35;
// ---- Issue #15 (kid): more zombies, 5 new bosses, shields, angry spell ----
export const TOWER_SHIELD_DROP = 0.04; // 🛡️ chance ANY poofed zombie / cured animal drops a shield (0.04 = 4%). Walk over it = blocks 1 hit
export const TOWER_SHIELD_MAX = 5; // most 🛡️ shields you can carry
export const TOWER_ANGRY_DAMAGE = 150; // 😡 Angry Spell: how much an angry zombie hurts its friends per hit (grows every floor like HP)
// New MINI-BOSSES. hp = HP the first time (grows by TOWER_BOSS_GROWTH every boss) · speed = metres per second
export const TOWER_BOSSES = {
  // 🐗 Zombie Rider: a zombie on a big hog. The hog CHARGES in straight lines (red lane = move out!), then turns and charges again
  // charge = charge speed · chargeLen = how far one charge goes (metres) · chargesInARow = charges before it stops for a rest
  // chargeEvery = seconds between charge attacks · jumpOffAt = the rider jumps off at this much HP (0.5 = half) and they BOTH fight
  rider: { name: 'Zombie Rider', emoji: '🐗', color: '#ffab40', hp: 5200, speed: 2.4, intro: "Dodge the hog's charge! Get out of the red lane!",
    charge: 17, chargeLen: 24, chargesInARow: 2, chargeEvery: 5, jumpOffAt: 0.5 },
  // 🧹 Magical Witch: casts slow magic bolts, flies on her broom, makes 💨 Dustlers (hit one = your screen gets VERY dusty)
  // dustlers = how many each time · maxDustlers = most at once · summonEvery / boltEvery / flyEvery = seconds · flyTime = seconds on the broom
  // boltSpeed = how fast her magic bolt flies · dustTime = seconds of dust when you hit a Dustler
  witch: { name: 'Magical Witch', emoji: '🧹', color: '#b2ff59', hp: 4600, speed: 2.0, intro: 'Careful: hitting her DUSTLERS makes everything dusty!',
    dustlers: 3, maxDustlers: 6, summonEvery: 11, boltEvery: 3.2, boltSpeed: 8, flyEvery: 15, flyTime: 7, dustTime: 4 },
  // 🧛 Vampiro: summons bats, splashes red VAMPIRE POTION puddles (zombies in it get faster), bat-mist DASH and a big SPLASH jump
  // bats = bats each time · batEvery / potionEvery / specialEvery = seconds · puddleTime = seconds a puddle stays
  // puddleSpeed = zombies in a puddle are this many times faster · dashSpeed / dashLen = the mist dash · splashR = size of the splash circle
  vampiro: { name: 'Vampiro', emoji: '🧛', color: '#ff5252', hp: 5600, speed: 2.6, intro: 'Watch out for his bat-mist DASH and his big SPLASH jump!',
    bats: 3, batEvery: 13, potionEvery: 9, puddleTime: 10, puddleSpeed: 1.6, dashSpeed: 24, dashLen: 22, splashR: 4.5, specialEvery: 5.5 },
  // 🎃 Pumpkin Brothers: hp = the BIG brother (the little one gets littleHp × that). The big one THROWS the little one at you,
  // or carries him on his shoulders. A poofed brother bursts into smallPumpkins small pumpkins
  // throwEvery / rideEvery = seconds · rideTime = seconds of piggyback · throwR = size of the landing circle · throwWave = shockwave size
  pumpkinBros: { name: 'Pumpkin Brothers', emoji: '🎃', color: '#ff9100', hp: 4000, speed: 2.2, intro: 'The big brother THROWS the little one at you! Watch the red circle!',
    littleHp: 0.6, throwEvery: 8, rideEvery: 14, rideTime: 8, throwR: 2.8, throwWave: 8, smallPumpkins: 4 },
  // 👻 Banshee Queen: SCREAMS in a cone (get out of the red cone!), turns invisible and makes FAKE copies (one hit = poof)
  // screamEvery / trickEvery = seconds · screamLen = how far the scream goes · screamAngle = how wide (degrees) · screamWind = warning time
  // copies = fakes each time (copiesLow when she is below half HP) · copyLife = seconds before a fake fades away
  banshee: { name: 'Banshee Queen', emoji: '👻', color: '#84ffff', hp: 5400, speed: 2.4, intro: 'Get OUT of the scream cone! Only the REAL queen loses health.',
    screamEvery: 6.5, screamLen: 17, screamAngle: 70, screamWind: 1.3, copies: 2, copiesLow: 3, trickEvery: 13, copyLife: 12 },
};
// The helpers these bosses bring (from: 999 = they never show up on normal floors)
Object.assign(TOWER_ENEMIES, {
  riderZombie: { name: 'Hog Rider Zombie', hp: 900, speed: 2.7, from: 999 }, // the Zombie Rider after he jumps off his hog
  dustler: { name: 'Dustler', hp: 130, speed: 2.9, from: 999 }, // 💨 the witch's dust zombie: hit it = dusty screen
  smallPumpkin: { name: 'Small Pumpkin', hp: 110, speed: 3.6, from: 999 }, // 🎃 a poofed Pumpkin Brother bursts into these
  bansheeCopy: { name: 'Fake Banshee', hp: 1, speed: 2.2, from: 999 }, // 👻 the Banshee Queen's fake copies (one hit = poof)
});
// Which boss comes on floor 5, 10, 15... (goes round and round). 'king' = 👑 Zombie King, 'giant' = 😵 GIANT animal
export const TOWER_BOSS_ORDER = ['king', 'rider', 'giant', 'witch', 'vampiro', 'pumpkinBros', 'banshee'];

// ---- 👔 Owner helper (Issue #27): after you beat the 🔬 Laboratory boss, the Owner collects pets from your Happy Machines ----
export const OWNER_REST_SECONDS = 60; // after each pet he collects, he naps on his hammock this long (kid: "rest for 1 minute each time")
export const OWNER_WALK_SPEED = 4.5; // how fast he walks to the machines (metres per second)

// ---- 🐉 Issue #41: the Frost Dragon fight (Frostspire Citadel) - change these! ----
export const DRAGON_HEARTS = 5; // ❤️ hits you can take
export const DRAGON_SHARDS = 3; // curse crystals to smash (one each time the dragon gets tired)
export const DRAGON_TIRED_SECONDS = 7; // how long the dragon rests (run in and press E!)
export const DRAGON_COOLDOWN = 300; // seconds before you can fight again after winning
export const DRAGON_REWARD_MONEY = 2000000000; // $ for freeing the dragon
export const DRAGON_REWARD_SHARDS = 1; // 🌨️ Snowglobe Shards for freeing the dragon
