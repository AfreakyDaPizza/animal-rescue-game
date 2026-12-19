// 💥 Krampus' Dimension 第 3a 部分：同 Gunner 搵 Bunker（Issue #38）—— 小朋友可以改呢度啲數字！
// 小朋友：「then theres the 2nd part bunker finding youll have to find gunner besides the house when interacting with him a cutscene starts
//   he said he built this world for people to live but krampus and dr toxin came here to destroy and dug some hidden bunkers so you'll get
//   the signal dectector and you'll have to ride the holly train (can ride anytime ) avoid the obstacles to the bunker ground ( you'll be in
//   a forest with hills and slopes the maps gigantic and each 30minutes resets all 20 bunkers) and then pull out your signal the signal will
//   tell you how close you are at ??% and at 100% a shovel will appear and you dig to see the bunker, go inside ( 20 different variations)
//   and then you'll see a lot of loot which you can smack it with your shovel to get cores and chips defeat the boss to earn a keycard and
//   follow the arrow to the secret panel get the big loot and smash the panel and you can get out and it explodes. … each boss you defeat
//   youll get one bounty points」
// 玩法喺 src/dimension/bunkerHunt/（API 見 src/dimension/API.md「第 3a 階段」）

// 🌲 BUNKER GROUNDS (the big snowy forest)
export const HUNT_BUNKERS = 20; // how many hidden bunkers
export const HUNT_RESET_MINUTES = 30; // all bunkers come back (in new places) every 30 minutes on the real clock
export const HUNT_MIN_GAP = 42; // bunkers are at least this many metres apart
export const GROUNDS_SIZE = 640; // the forest is 640 x 640 metres
export const GROUNDS_TREES = 2200; // pine trees (phones get half)

// 📡 SIGNAL DETECTOR
export const DETECTOR_RANGE = 170; // 0% at this distance (metres) from the nearest bunker (better detectors: 🛡️ Warden Trader, villageTrade.js)
export const DETECTOR_DIG_DIST = 3.2; // 100% when you are this close → DIG!
export const DIG_HITS = 5; // shovel hits to dig a bunker out (better shovels: 🛡️ Warden Trader, villageTrade.js)

// 🪏 SHOVEL + YOU
export const PLAYER_HP = 100;
export const PLAYER_REGEN = 5; // ❤️ per second after 4 seconds with no hits
export const SHOVEL = { damage: 26, reach: 3.0, cooldown: 0.4, crit: 0.15, critMul: 2 };

// 📦 LOOT you smack inside a bunker: hp = hits to break · cores ⚡ / chips 💾 = [min, max]
export const LOOT = {
  crate: { name: 'Crate', hp: 2, cores: [2, 4], chips: [0, 1] },
  barrel: { name: 'Barrel', hp: 2, cores: [1, 3], chips: [1, 2] },
  present: { name: 'Frozen Present', hp: 1, cores: [1, 3], chips: [0, 2] },
  computer: { name: 'Computer', hp: 3, cores: [0, 1], chips: [3, 5] },
  safe: { name: 'Mini Safe', hp: 4, cores: [4, 7], chips: [2, 4] },
};
export const LOOT_PER_ROOM = [3, 6]; // loot in each normal room
export const COCOA_CHANCE = 0.12; // ☕ a broken crate sometimes gives Hot Cocoa (+HP)
export const COCOA_HP = 30;

// 👾 MONSTERS + 👑 BOSS
export const MINIONS = [2, 4]; // small ice monsters guarding each bunker
export const MINION = { hp: 60, damage: 7, speed: 4.2, cores: [1, 3] };
export const BOSS_HP = 520; // × the bunker's hpMul below
export const BOSS_DAMAGE = { swing: 12, slam: 16, throw: 10 };
export const BOSS_SPEED = 3.2;
export const BOSS_CORES = [10, 18]; // ⚡ when the boss shatters
// 🎯 Bounty Points for each boss = BOUNTY_PER_BOSS in src/data/gunnerShop.js (100 points = a free Experiment pet!)

// 🗄️ SECRET VAULT (big loot) + ESCAPE
export const VAULT_LOOT = { cores: [30, 50], chips: [20, 35] };
export const PANEL_HITS = 6; // smacks to smash the secret panel
export const ESCAPE_SECONDS = 45; // get out before it blows! (if the time runs out you just get blown out, no loss)

// 🚂 HOLLY TRAIN RIDE
export const TRAIN_RIDE = {
  toGrounds: 900, // metres of track to the Bunker Grounds
  toVillage: 420, // metres back to the village (shorter)
  speed: 24, // metres per second
  hitSlow: 1.6, // seconds of going slow after you bump into something
  perfectCores: 10, // ⚡ bonus for a ride without bumping into anything
};

// 💥 20 BUNKER VARIATIONS: theme = look, rooms = how many rooms on the way to the boss, boss = ice monster model
//   (src/data/iceMonsters.js), bossName = the name on the health bar, hpMul = boss health × this
export const BUNKER_TYPES = [
  { id: 'storage1', name: "Krampus' Storage", emoji: '🎒', theme: 'storage', rooms: 4, boss: 'iceGolem', bossName: 'Sack Golem', hpMul: 0.8, seed: 101 },
  { id: 'lab1', name: "Dr Toxin's Lab", emoji: '🧪', theme: 'toxlab', rooms: 4, boss: 'mutantBrute', bossName: 'Toxic Brute', hpMul: 0.9, seed: 202 },
  { id: 'armoury1', name: 'Frozen Armoury', emoji: '🛡️', theme: 'armoury', rooms: 5, boss: 'crystalKnight', bossName: 'Frost Warden', hpMul: 1.0, seed: 303 },
  { id: 'candy1', name: 'Candy Factory', emoji: '🍬', theme: 'candy', rooms: 4, boss: 'evilSnowman', bossName: 'Sugar Snowman', hpMul: 0.85, seed: 404 },
  { id: 'cave1', name: 'Ice Cave Bunker', emoji: '🧊', theme: 'icecave', rooms: 5, boss: 'yetiBrute', bossName: 'Cave Yeti', hpMul: 1.0, seed: 505 },
  { id: 'gen1', name: 'Generator Room', emoji: '⚡', theme: 'generator', rooms: 4, boss: 'armouredGolem', bossName: 'Volt Golem', hpMul: 1.05, seed: 606 },
  { id: 'toys1', name: 'Broken Toy Workshop', emoji: '🧸', theme: 'toys', rooms: 5, boss: 'boneCaptain', bossName: 'Nutcracker Captain', hpMul: 0.95, seed: 707 },
  { id: 'coal1', name: 'Coal Mine', emoji: '⛏️', theme: 'coal', rooms: 5, boss: 'frostYeti', bossName: 'Coal Yeti', hpMul: 1.1, seed: 808 },
  { id: 'globe1', name: 'Snow Globe Vault', emoji: '🔮', theme: 'globes', rooms: 4, boss: 'archmageGlacius', bossName: 'Globe Keeper', hpMul: 1.0, seed: 909 },
  { id: 'server1', name: 'Server Farm', emoji: '💾', theme: 'servers', rooms: 5, boss: 'scientistMachine', bossName: 'Toxin Mech v1', hpMul: 1.15, seed: 1010 },
  { id: 'storage2', name: "Krampus' Deep Storage", emoji: '🎒', theme: 'storage', rooms: 6, boss: 'frostTitan', bossName: 'Chain Titan', hpMul: 1.3, seed: 1111 },
  { id: 'lab2', name: "Dr Toxin's Mutation Lab", emoji: '🧪', theme: 'toxlab', rooms: 6, boss: 'glacialAbomination', bossName: 'Experiment X', hpMul: 1.35, seed: 1212 },
  { id: 'armoury2', name: 'Royal Ice Armoury', emoji: '🛡️', theme: 'armoury', rooms: 6, boss: 'frostPaladin', bossName: 'Ice Paladin', hpMul: 1.3, seed: 1313 },
  { id: 'candy2', name: 'Candy Cane Refinery', emoji: '🍬', theme: 'candy', rooms: 6, boss: 'shardback', bossName: 'Peppermint Beast', hpMul: 1.25, seed: 1414 },
  { id: 'cave2', name: 'Crystal Cavern', emoji: '🧊', theme: 'icecave', rooms: 6, boss: 'crystalWidow', bossName: 'Crystal Widow', hpMul: 1.2, seed: 1515 },
  { id: 'gen2', name: 'Reactor Core', emoji: '⚡', theme: 'generator', rooms: 6, boss: 'glacierColossus', bossName: 'Reactor Colossus', hpMul: 1.45, seed: 1616 },
  { id: 'toys2', name: 'Toy Factory', emoji: '🧸', theme: 'toys', rooms: 6, boss: 'twinHead', bossName: 'Two-Headed Teddy', hpMul: 1.2, seed: 1717 },
  { id: 'coal2', name: 'Deep Coal Tunnels', emoji: '⛏️', theme: 'coal', rooms: 7, boss: 'direwolf', bossName: 'Soot Wolf', hpMul: 1.25, seed: 1818 },
  { id: 'globe2', name: 'Grand Globe Hall', emoji: '🔮', theme: 'globes', rooms: 6, boss: 'frostWarlock', bossName: 'Globe Warlock', hpMul: 1.35, seed: 1919 },
  { id: 'server2', name: 'Toxin Mainframe', emoji: '💾', theme: 'servers', rooms: 7, boss: 'cryoOverlord', bossName: 'Mainframe Overlord', hpMul: 1.5, seed: 2020 },
];

// 👾 small guards in each theme (ice monster ids)
export const THEME_MINIONS = {
  storage: ['iceSkeleton', 'snowWolf'],
  toxlab: ['sporeCrawler', 'cryoSpitter'],
  armoury: ['iceSkeleton', 'skeletonGuard'],
  candy: ['evilSnowman', 'frostbite'],
  icecave: ['frostbite', 'icicleSpider'],
  generator: ['frostWraith', 'frostbite'],
  toys: ['iceSkeleton', 'evilSnowman'],
  coal: ['snowWolf', 'frostbite'],
  globes: ['frostWraith', 'iceSkeleton'],
  servers: ['sporeCrawler', 'frostWraith'],
};
