// 🧱🔫 One Block Horror but Guns — all the numbers (kid can edit these on GitHub!)
// Change a number, save, and the game uses the new value.

// ---------- 🌗 Day / night ----------
// One full day in seconds (real time). Phases are fractions of the day.
export const DAY_SECONDS = 840; // v13: days and nights are twice as long (kid: "day night is slower")
export const PHASES = [
  { id: 'day', name: 'Day', icon: '☀️', from: 0.0 },
  { id: 'dusk', name: 'Dusk', icon: '🌇', from: 0.46 },
  { id: 'night', name: 'Night', icon: '🌙', from: 0.52 },
  { id: 'midnight', name: 'Midnight', icon: '🌑', from: 0.7 },
  { id: 'dawn', name: 'Dawn', icon: '🌅', from: 0.9 },
];
export const BLOOD_MOON_EVERY = 5; // every 5th night is a Blood Moon
export const BLOOD_MOON_MONSTER_MULT = 2; // 2x monsters on a Blood Moon

// ---------- 👾 Monsters ----------
// How many monsters can be alive at the same time (kid: "TOO MANY MONSTERS SPAWN AT ONCE")
// [from night, max]: night 1-2 = 2, night 3-4 = 4, night 5+ = 6. Blood Moon doubles it. Easy/Hard multiply it (monsterCount).
export const MONSTER_CAP = [[1, 2], [3, 4], [5, 6]];
export const MONSTER_SPAWN_MIN = 15; // seconds between two monsters spawning (one at a time, never bursts)
export const MONSTER_SPAWN_MAX = 25;
export const MAX_MONSTERS = { night: 4, midnight: 7 }; // (old, not used any more)
export const MONSTER_SPAWN_EVERY = 9; // (old, not used any more)
export const MONSTER_EXTRA_PER_NIGHT = 0.5; // (old, not used any more)
export const TORCH_SAFE_RADIUS = 5; // monsters don't spawn this close to a torch

// ---------- 🧍 Player ----------
export const PLAYER = {
  maxHp: 20,
  walkSpeed: 4.6,
  sprintSpeed: 7.4, // about 1.6x walking
  jump: 8.2,
  gravity: 24,
  reach: 5.5,
  maxHunger: 20,
  hungerDrainPerMin: 1.3, // hunger points lost per minute
  regenEvery: 3, // seconds per +1 HP while hunger is high
  starveEvery: 5, // seconds per -1 HP while hunger is 0
  voidY: -40, // fall below this = you fell into the void
};

// ---------- 🟢🔴 Difficulty ----------
export const DIFFICULTY = {
  easy: { name: 'Easy', monsterHp: 0.75, monsterDmg: 0.6, monsterCount: 0.75, keepItems: true, gemMult: 1 },
  hard: { name: 'Hard', monsterHp: 1.4, monsterDmg: 1.5, monsterCount: 1.25, keepItems: false, gemMult: 2 },
};

// ---------- 💎 Gems (you get them when you press Esc and leave the run) ----------
// 💎 v53 (kid, Issue #41: "make gems and classes harder to get"): GEM_RATE multiplies EVERY gem you earn when you
// leave a run (nights, monsters, guardians, blocks, bosses, Cinderdeep trips and the emerald cash-in). 1 = old amount,
// 0.5 = half. Gems you already have are never touched.
export const GEM_RATE = 0.5;
export const GEMS = {
  perNight: 6, // each night survived
  perMonster: 1, // each monster defeated
  perGuardian: 8, // each night-platform guardian defeated
  blocksPerGem: 12, // 1 gem for every 12 blocks broken
  perBoss: 25, // The Crimson Colossus (Blood Moon boss)
};

// ---------- 🧢 Classes (bought with gems in the Hub) ----------
// v53: prices raised ~×2.5 (cheap starter classes ×2 → top classes ×3) + 6 new top-end classes (the new goals).
export const CLASSES = [
  { id: 'survivor', name: 'Survivor', icon: '🧢', cost: 0, color: '#4f7cac', perk: 'No perk. Just you and the block.', mods: {} },
  { id: 'gunslinger', name: 'Gunslinger', icon: '🔫', cost: 85, /* v53: was 40 */ color: '#8d5a2b', perk: '+25% gun damage, reload 30% faster.', mods: { gunDmg: 1.25, reload: 0.7 } },
  { id: 'miner', name: 'Miner', icon: '⛏️', cost: 60, /* v53: was 30 */ color: '#c9a227', perk: 'Break blocks 60% faster. 25% chance of a bonus block.', mods: { breakSpeed: 1.6, bonusBlock: 0.25 } },
  { id: 'tank', name: 'Tank', icon: '🛡️', cost: 110, /* v53: was 50 */ color: '#5b6b73', perk: '+50% max health, take 20% less damage.', mods: { maxHp: 1.5, armor: 0.8 } },
  { id: 'scout', name: 'Scout', icon: '👟', cost: 100, /* v53: was 45 */ color: '#3f9b5b', perk: '+25% speed, higher jump, hunger lasts longer.', mods: { speed: 1.25, jump: 1.15, hunger: 0.6 } },
  { id: 'medic', name: 'Medic', icon: '💉', cost: 140, /* v53: was 60 */ color: '#c94b4b', perk: 'Heal twice as fast. Start every life with 2 Mend Kits.', mods: { regen: 2, startKits: 2 } },
  { id: 'nightOwl', name: 'Night Owl', icon: '🦉', cost: 205, /* v53: was 80 */ color: '#5a3f9b', perk: 'See further at night. Monsters drop double gems.', mods: { nightVision: 1, monsterGems: 2 } },
  // ---- 🆕 v27: 6 classes designed by the kid (powers in classPowers.js; [T] = Class ability key, VR: click the right stick) ----
  { id: 'demolitions', name: 'Demolitions', icon: '🧨', cost: 240, /* v53: was 90 */ color: '#b8452c', perk: 'Bullet hits splash nearby monsters. Mines hit 50% harder. Mining sometimes breaks a little cluster. Blasts can\'t hurt you.', mods: { splash: 0.35, blastDmg: 1.5, cluster: 0.35, blastProof: true } },
  { id: 'watchman', name: 'Watchman', icon: '🔦', cost: 170, /* v53: was 70 */ color: '#2f5f8a', perk: '[T] A tight, long flashlight beam. Monsters caught in it are slowed for a moment.', mods: { beam: true }, ability: 'beam' },
  { id: 'scavenger', name: 'Scavenger', icon: '🧲', cost: 240, /* v53: was 90 */ color: '#6b7a34', perk: 'Pulls drops from 2× further. Kills can refund ammo or salvage a block (30%).', mods: { magnet: 2.2, salvage: 0.3 } },
  { id: 'phantom', name: 'Phantom', icon: '👻', cost: 360, /* v53: was 120 */ color: '#7f93b0', perk: '[T] Dash + phase: monsters lose track of you for 2 s (14 s cooldown). 20% less max health.', mods: { dash: true, maxHp: 0.8 }, ability: 'dash' },
  { id: 'artificer', name: 'Artificer', icon: '🔧', cost: 320, /* v53: was 110 */ color: '#2f8a84', perk: 'Every life starts with a Sentry Turret + ammo + Barbed Fence. Reload 20% faster, turrets fire 25% faster.', mods: { kit: true, reload: 0.8, defenceRate: 1.25 } },
  { id: 'bloodhound', name: 'Bloodhound', icon: '🦇', cost: 280, /* v53: was 100 */ color: '#6e1f33', perk: 'See monsters near you through walls and darkness. +30% damage to wounded monsters (under half health).', mods: { track: 28, woundedDmg: 1.3 } },
  // ---- 🆕 v53: 6 new top-end classes (T powers in classPowers.js, numbers in CLASS_POWERS below; startKit = given at the start of every life) ----
  { id: 'pathfinder', name: 'Pathfinder', icon: '🧭', cost: 400, color: '#3f8f6f', perk: '[T] Pulse Scan: a sonar wave lights up every ore + loot chest within 36 blocks through walls for 30 s, and outlines nearby monsters (30 s cooldown). +15% speed, hunger lasts longer, pulls drops from further. Starts with 12 Torches.', mods: { power: 'pathfinder', speed: 1.15, hunger: 0.7, magnet: 1.5, startKit: [['torch', 12], ['bread', 2]] }, ability: 'pathfinder' },
  { id: 'alchemist', name: 'Alchemist', icon: '🧪', cost: 420, color: '#7a3fb0', perk: '[T] Splash Brew: throw a flask that splashes + slows monsters, and get a strong random potion for 30 s: Swiftness, Might, Iron Skin, Mending or Haste (32 s cooldown). Hunger lasts longer. Starts with a Fire Tonic + 2 Bread.', mods: { power: 'alchemist', hunger: 0.75, startKit: [['fireTonic', 1], ['bread', 2]] }, ability: 'alchemist' },
  { id: 'chronist', name: 'Chronist', icon: '🕰️', cost: 450, color: '#b08a3f', perk: '[T] Time Dome: a 20 m clock dome for 9 s: monsters inside crawl, attack slower and take +30% damage (26 s cooldown). +10% speed, reload 15% faster. Starts with 8 Torches.', mods: { power: 'chronist', speed: 1.1, reload: 0.85, startKit: [['torch', 8]] }, ability: 'chronist' },
  { id: 'beastmaster', name: 'Beastmaster', icon: '🐺', cost: 480, color: '#8a5a3a', perk: '[T] Spirit Wolf for 22 s: it hunts monsters, pounces, bites hard and keeps them busy (they forget you) (32 s cooldown). +15% max health, +25% melee damage.', mods: { power: 'beastmaster', maxHp: 1.15, meleeDmg: 1.25, startKit: [['bread', 3]] }, ability: 'beastmaster' },
  { id: 'bulwark', name: 'Bulwark', icon: '🛡️', cost: 520, color: '#2f6fb0', perk: '[T] Aegis Wall: a 10 m hexagon shield for 15 s: bashes monsters back when it goes up, zaps them when they touch it; your bullets pass through (28 s cooldown). +35% max health, take 25% less damage, 8% slower. Starts with Barbed Fence.', mods: { power: 'bulwark', maxHp: 1.35, armor: 0.75, speed: 0.92, startKit: [['barbedFence', 4]] }, ability: 'bulwark' },
  { id: 'stormcaller', name: 'Stormcaller', icon: '⚡', cost: 600, color: '#3a4f9a', perk: '[T] Thunderstrike where you aim: huge damage, chain lightning to 4 more monsters and a storm field that keeps zapping; never hurts you, animals or villagers (18 s cooldown). +15% gun damage.', mods: { power: 'stormcaller', gunDmg: 1.15, startKit: [['rounds9mm', 24]] }, ability: 'stormcaller' },
];

// 🧢 v53 numbers for the new class powers (T key). cooldown / seconds are in seconds, radius / range in blocks.
// ✨ v54c (kid: "the new classes are trash" / "looks like a F tier class"): all 6 made much stronger + new effects (powersV54.js).
export const CLASS_POWERS = {
  pathfinder: { cooldown: 30, seconds: 30, radius: 36, height: 24, max: 120, monsterPing: 8 }, // monsterPing = seconds monsters show red outlines
  alchemist: { cooldown: 32, seconds: 30, mendHeal: 10, mendEvery: 1.5, throwRange: 18, splashRadius: 5.5, splashDmg: 90, splashSlow: 3 },
  chronist: { cooldown: 26, seconds: 9, radius: 20, slowMul: 0.12, bossSlow: 0.45, dmgTaken: 1.3 }, // dmgTaken = monsters in the dome take +30% damage
  beastmaster: { cooldown: 32, seconds: 22, speed: 13, reach: 9, bite: 55, biteEvery: 0.7, hunt: 40, pounce: 85, pounceEvery: 3 },
  bulwark: { cooldown: 28, seconds: 15, width: 10, height: 4.5, dist: 4.5, bashDmg: 60, bashKnock: 4, touchDmg: 10 },
  stormcaller: { cooldown: 18, range: 60, radius: 7, dmg: 280, delay: 0.6, stun: 1.5, chain: 4, chainRange: 12, chainDmg: 140, field: 4, fieldRadius: 7, fieldDmg: 35, fieldEvery: 0.5 },
};

// ---------- 🧱 The One Block ----------
// STAGES: the One Block moves to the next stage after this many TOTAL blocks mined from it.
// Forest > The Mines (100) > Coal & Copper (200) > Gold & Iron (350) > Frostbite (500) > Dunes (700)
// > Deepdark (950) > Bonefields (1250) > Nightmare (1600) > THE END (2000, forever, any block except crafting blocks)
// ⛏️ Pickaxes: Stone + Coal need Wood pick, Copper + Iron need Stone pick, Gold + Gunmetal need Iron pick,
//    Glimmer / Voidstone / Abyss Core need Gunmetal pick (see 'tier' in blocks.js)
// weights = how likely each block is in that stage.
export const ONE_BLOCK_PHASES = [
  { name: 'Forest', at: 0, weights: { mossyTurf: 26, loam: 18, driftLog: 22, gloomleaf: 14, sapling: 5, pumpkin: 3, duneSand: 3 } },
  { name: 'The Mines', at: 100, weights: { slate: 30, cobble: 20, gravel: 12, loam: 8, clay: 6, glowshroom: 4, driftLog: 5, duneSand: 6 } },
  { name: 'Coal & Copper', at: 200, weights: { slate: 24, sootOre: 20, copperOre: 18, cobble: 12, gravel: 8, driftLog: 5 } },
  { name: 'Gold & Iron', at: 350, weights: { slate: 22, rustOre: 20, goldOre: 12, sootOre: 12, copperOre: 8, cobble: 10, driftLog: 4 } },
  { name: 'Frostbite', at: 500, weights: { frostpack: 22, rimeIce: 14, pineLog: 14, slate: 12, rustOre: 12, goldOre: 6, gunmetalOre: 6 } },
  { name: 'Dunes', at: 700, weights: { duneSand: 24, sandstone: 14, cactus: 8, clay: 10, copperOre: 10, goldOre: 10, gunmetalOre: 8, driftLog: 6 } },
  { name: 'Deepdark', at: 950, weights: { deepstone: 10, armsOre: 4, emberiteOre: 2, voidstone: 18, ashBlock: 14, gunmetalOre: 16, glimmerOre: 10, sootOre: 10, glowshroom: 8, slate: 8 } },
  { name: 'Bonefields', at: 1250, weights: { deepstone: 10, armsOre: 5, emberiteOre: 3, voidshardOre: 1, bonebrick: 22, ashBlock: 14, gunmetalOre: 14, glimmerOre: 10, glowshroom: 10, voidstone: 10, pineLog: 8 } },
  { name: 'Nightmare', at: 1600, weights: { deepstone: 8, armsOre: 6, emberiteOre: 3, voidshardOre: 2, nightstone: 20, voidstone: 18, bonebrick: 10, gunmetalOre: 14, glimmerOre: 12, abyssCore: 5, goldOre: 8 } },
  { name: 'THE END', at: 2000, weights: 'any' }, // 'any' = every natural block, equal chance (never crafting blocks)
];
// 🌱 A planted sapling grows into a tree after this many seconds
export const SAPLING_GROW_SECONDS = 60;
// 🪵 Dropped items: they wait on the ground this long (seconds) before they fade away
export const DROP_LIFETIME = 300;
export const DROP_MAGNET = 2.2; // items fly to you from this far (blocks)
export const CHEST_CHANCE = 0.03; // 3% chance (kid: "TOO MUCH LOOT BOXES") a Loot Crate pops out each time you break the One Block
export const GUARANTEED_CHEST_EVERY = 60; // ...and if you are unlucky, you always get one after 60 breaks
// Mobs that can pop out of the One Block when you break it
export const BLOCK_MOBS = {
  animal: 0.03, // a friendly farm animal (only in the first 3 stages)
  villager: 0.012, // a friendly Villager you can trade emeralds with
  monster: 0.015, // a surprise monster! (from stage 2)
};

// ---------- 🌙 Night platform ----------
// Night platforms now BREAK (kid: "After 2 days, at day 3, day one platform breaks"):
// a platform lasts this many full days, then crumbles into the void at dawn (loot + your blocks on it are lost)
export const PLATFORM_LIFETIME_DAYS = 2;
export const PLATFORM = {
  distMin: 13,
  distMax: 22,
  heightMin: 3,
  heightMax: 8,
  guardianHpMult: 6,
  guardianScale: 1.6,
  guardianDmgMult: 1.5,
};

// ---------- 🔫 Guns ----------
// dmg = per bullet, rpm = shots per minute, mag = bullets per magazine, reload = seconds
// spread = degrees, pellets = bullets per shot (shotgun), modes = fire modes (B or G to switch), zoom = aim zoom
// ammo = which calibre it uses (make more at the Ammo Table)
export const GUNS = {
  pistol: { name: 'Vex-9 Pistol', ammo: 'rounds9mm', modes: ['semi', 'burst'], cat: 'Pistols', dmg: 7, rpm: 380, mag: 12, reload: 1.4, spread: 1.6, pellets: 1, auto: false, zoom: 1.25, range: 60, recoil: 1.6 },
  revolver: { name: 'Ironhide Revolver', ammo: 'rounds357', modes: ['semi'], cat: 'Pistols', dmg: 18, rpm: 140, mag: 6, reload: 2.4, spread: 0.9, pellets: 1, auto: false, zoom: 1.35, range: 70, recoil: 4 },
  smg: { name: 'Hornet SMG', ammo: 'rounds9mm', modes: ['auto', 'burst', 'semi'], cat: 'SMGs', dmg: 5, rpm: 820, mag: 30, reload: 1.9, spread: 3.2, pellets: 1, auto: true, zoom: 1.3, range: 45, recoil: 0.9 },
  rifle: { name: 'Ranger-7 Rifle', ammo: 'rounds556', modes: ['auto', 'burst', 'semi'], cat: 'Rifles', dmg: 9, rpm: 620, mag: 30, reload: 2.2, spread: 1.8, pellets: 1, auto: true, zoom: 1.6, range: 90, recoil: 1.3 },
  shotgun: { name: 'Thunder Pump', ammo: 'shells12', modes: ['semi'], cat: 'Shotguns', perRound: true, action: 'pump', dmg: 5, rpm: 75, mag: 6, reload: 2.8, spread: 7, pellets: 9, auto: false, zoom: 1.2, range: 28, recoil: 5 },
  sniper: { name: 'Longwatch Sniper', ammo: 'rounds308', modes: ['semi'], cat: 'Snipers', dmg: 60, rpm: 45, mag: 5, reload: 3.0, spread: 0.15, pellets: 1, auto: false, zoom: 4.5, range: 160, recoil: 6, scope: true, perRound: true, action: 'bolt' },
  // ---- 🆕 more guns (kid: "ADD MORE GUNS") ----
  machinePistol: { name: 'Wasp Machine Pistol', ammo: 'rounds9mm', modes: ['auto', 'burst', 'semi'], cat: 'Pistols', dmg: 4, rpm: 1100, mag: 25, reload: 1.6, spread: 4, pellets: 1, zoom: 1.25, range: 35, recoil: 0.8 },
  doubleBarrel: { name: 'Twin Thunder', ammo: 'shells12', modes: ['semi'], cat: 'Shotguns', dmg: 7, rpm: 320, mag: 2, reload: 2.2, spread: 8, pellets: 10, zoom: 1.15, range: 22, recoil: 6, breakAction: true },
  burstRifle: { name: 'Tri-Shot Bullpup', ammo: 'rounds556', modes: ['burst', 'semi'], cat: 'Rifles', dmg: 11, rpm: 900, mag: 30, reload: 2.2, spread: 1.2, pellets: 1, zoom: 1.8, range: 100, recoil: 1.1 },
  dmr: { name: 'Sentinel DMR', ammo: 'rounds308', modes: ['semi'], cat: 'Snipers', dmg: 30, rpm: 220, mag: 20, reload: 2.6, spread: 0.4, pellets: 1, zoom: 3, range: 140, recoil: 3, scope: true },
  lmg: { name: 'Grinder LMG', ammo: 'rounds762', modes: ['auto'], cat: 'Heavy', dmg: 10, rpm: 700, mag: 100, reload: 4.2, spread: 2.6, pellets: 1, zoom: 1.3, range: 90, recoil: 1.2 },
  // 🔥 the flare flies in an arc, burns on the ground for FLARE_SECONDS and LIGHTS UP THE DARK (light-hating monsters stay away)
  flareLauncher: { name: 'Sunburst Flare Gun', ammo: 'flares', modes: ['semi'], cat: 'Special', dmg: 25, rpm: 60, mag: 1, reload: 1.8, spread: 0.5, pellets: 1, zoom: 1.2, range: 60, recoil: 3, breakAction: true, flare: true },
};
Object.assign(GUNS, {
  pdw: { name: 'Stinger PDW', ammo: 'rounds9mm', modes: ['auto', 'burst', 'semi'], cat: 'SMGs', dmg: 6, rpm: 900, mag: 40, reload: 2.0, spread: 2.6, pellets: 1, zoom: 1.4, range: 50, recoil: 0.8 },
  handCannon: { name: 'Thunderclap .50', ammo: 'rounds50', modes: ['semi'], cat: 'Pistols', dmg: 32, rpm: 110, mag: 7, reload: 1.9, spread: 1.1, pellets: 1, zoom: 1.35, range: 70, recoil: 5.5 },
});
// ---- 🆕 v9 guns (kid: "ADD MORE GUNS LIKE WILDCAT OR HANDGUN OR ANYTHING") ----
Object.assign(GUNS, {
  wildcat: { name: 'Wildcat Lever Carbine', ammo: 'rounds357', modes: ['semi'], cat: 'Rifles', dmg: 17, rpm: 110, mag: 8, reload: 3.2, spread: 0.7, pellets: 1, zoom: 1.6, range: 90, recoil: 3, perRound: true, action: 'lever' },
  serviceHandgun: { name: 'Warden 9 Compact', ammo: 'rounds9mm', modes: ['semi'], cat: 'Pistols', dmg: 6, rpm: 440, mag: 15, reload: 1.3, spread: 1.5, pellets: 1, zoom: 1.25, range: 55, recoil: 1.4 },
  heavy45: { name: 'Bulldog .45', ammo: 'rounds45', modes: ['semi'], cat: 'Pistols', dmg: 12, rpm: 260, mag: 8, reload: 1.6, spread: 1.2, pellets: 1, zoom: 1.3, range: 60, recoil: 3 },
  tacShotgun: { name: 'Breacher Auto-12', ammo: 'shells12', modes: ['semi'], cat: 'Shotguns', dmg: 5, rpm: 230, mag: 8, reload: 2.6, spread: 6.5, pellets: 8, zoom: 1.2, range: 26, recoil: 4 },
  bullpupSniper: { name: 'Hawkeye Bullpup', ammo: 'rounds308', modes: ['semi'], cat: 'Snipers', dmg: 52, rpm: 55, mag: 6, reload: 2.8, spread: 0.2, pellets: 1, zoom: 4, range: 150, recoil: 5, scope: true, action: 'bolt' },
});
// ---- 🆕 v12 guns (kid: "MORE GUNS") ----
Object.assign(GUNS, {
  battleRifle: { name: 'Bastion BR-308 Battle Rifle', ammo: 'rounds308', modes: ['semi'], cat: 'Rifles', dmg: 30, rpm: 300, mag: 20, reload: 2.6, spread: 0.6, pellets: 1, zoom: 1.7, range: 120, recoil: 3.4 },
  revolverCarbine: { name: 'Drover Revolver Carbine', ammo: 'rounds357', modes: ['semi'], cat: 'Rifles', dmg: 22, rpm: 160, mag: 8, reload: 3.0, spread: 0.6, pellets: 1, zoom: 1.6, range: 100, recoil: 3, cylinderReload: true },
  silentSmg: { name: 'Whisper SMG', ammo: 'rounds9mm', modes: ['auto', 'burst', 'semi'], cat: 'SMGs', dmg: 6, rpm: 800, mag: 30, reload: 2.0, spread: 2.4, pellets: 1, zoom: 1.35, range: 50, recoil: 0.7, quiet: true },
  heavyRifle: { name: 'Monster Breaker .50', ammo: 'rounds50', modes: ['semi'], cat: 'Snipers', dmg: 140, rpm: 35, mag: 5, reload: 3.6, spread: 0.12, pellets: 1, zoom: 5, range: 200, recoil: 9, scope: true, action: 'bolt' },
  drumShotgun: { name: 'Cyclone Drum-12', ammo: 'shells12', modes: ['auto', 'semi'], cat: 'Shotguns', dmg: 4.5, rpm: 300, mag: 20, reload: 3.4, spread: 7, pellets: 8, auto: true, zoom: 1.2, range: 24, recoil: 3.5 },
});
// ---- 🆕 v13 guns ----
Object.assign(GUNS, {
  carbine: { name: 'Scout Carbine', ammo: 'rounds556', modes: ['auto', 'burst', 'semi'], cat: 'Rifles', dmg: 8, rpm: 700, mag: 30, reload: 2.0, spread: 1.9, pellets: 1, auto: true, zoom: 1.5, range: 80, recoil: 1.1 },
  autoPistol: { name: 'Viper Auto Pistol', ammo: 'rounds9mm', modes: ['auto', 'semi'], cat: 'Pistols', dmg: 5, rpm: 950, mag: 22, reload: 1.5, spread: 3, pellets: 1, auto: true, zoom: 1.25, range: 40, recoil: 1.0 },
  slugGun: { name: 'Ironside Slug Gun', ammo: 'shells12', modes: ['semi'], cat: 'Shotguns', action: 'pump', perRound: true, dmg: 34, rpm: 120, mag: 6, reload: 2.8, spread: 0.6, pellets: 1, zoom: 1.6, range: 80, recoil: 5 },
  heavyMG: { name: 'Thunderline HMG', ammo: 'rounds50', modes: ['auto'], cat: 'LMGs', dmg: 22, rpm: 480, mag: 60, reload: 5.2, spread: 2.6, pellets: 1, auto: true, zoom: 1.4, range: 120, recoil: 2.4, moveMul: 0.75 },
  compactSniper: { name: 'Kestrel Compact Sniper', ammo: 'rounds308', modes: ['semi'], cat: 'Snipers', dmg: 48, rpm: 60, mag: 5, reload: 2.4, spread: 0.25, pellets: 1, zoom: 3.5, range: 140, recoil: 4.5, scope: true, action: 'bolt' },
});
// ---- 🆕 v27 guns (kid's Roblox screenshots: "THE GUNS ASWELL") — our own names + models ----
// spinUp = seconds the barrels need to spin before the first shot (hold fire to spin; spinMoveMul slows you while spinning)
Object.assign(GUNS, {
  holoRifle: { name: 'Vanguard AR-9 Holo', ammo: 'rounds556', modes: ['auto', 'burst', 'semi'], cat: 'Rifles', dmg: 10, rpm: 680, mag: 30, reload: 2.1, spread: 1.6, pellets: 1, auto: true, zoom: 1.55, range: 95, recoil: 1.2 },
  compactSmg: { name: 'Kitefox K5 SMG', ammo: 'rounds9mm', modes: ['auto', 'burst', 'semi'], cat: 'SMGs', dmg: 6, rpm: 860, mag: 30, reload: 1.8, spread: 2.5, pellets: 1, auto: true, zoom: 1.35, range: 50, recoil: 0.75 },
  modernBullpup: { name: 'Halcyon B-30 Bullpup', ammo: 'rounds556', modes: ['auto', 'semi'], cat: 'Rifles', dmg: 10, rpm: 760, mag: 30, reload: 2.4, spread: 1.4, pellets: 1, auto: true, zoom: 1.6, range: 100, recoil: 1.0 },
  tacticalRifle: { name: 'Longreach TR-12 Marksman', ammo: 'rounds308', modes: ['semi'], cat: 'Snipers', dmg: 40, rpm: 150, mag: 10, reload: 2.9, spread: 0.3, pellets: 1, zoom: 1.8, range: 170, recoil: 4, moveMul: 0.92 },
  minigun: { name: 'Hailstorm Rotary Cannon', ammo: 'rounds762', modes: ['auto'], cat: 'Heavy', dmg: 5, rpm: 1500, mag: 300, reload: 6.5, spread: 3.4, pellets: 1, auto: true, zoom: 1.12, range: 80, recoil: 0.55, moveMul: 0.72, spinUp: 1.1, spinMoveMul: 0.6 },
});
export const FLARE_SECONDS = 30;

// ---------- 🛡️ Defences (they only ever hit MONSTERS) ----------
export const DEFENCE = {
  barbedSlow: 0.35, barbedDps: 3, fenceDps: 4, // 🆕 v12: Barbed Wire slows + hurts monsters in it; Barbed Fence hurts monsters touching it
  infTurretEvery: 0.9, infTurretDmg: 3, infTurretRange: 14, // never needs ammo, but slower + weaker than the Sentry
  laserRange: 10, // blocks between two Laser Emitters in a straight line
  laserDps: 14, // Burning Laser damage per second
  sentryRange: 14, sentryDmg: 4, sentryEvery: 0.35, // uses 1 round per shot from its ammo box
  teslaRange: 6, teslaDmg: 9, teslaEvery: 1.4,
  mineDmg: 45, mineRadius: 3,
  motionRange: 7,
  radarRange: 22,
  doorOpenSeconds: 4,
  rareChance: 0.03, // chance the One Block gives a rare defence block (from stage Deepdark, and in THE END)
  rareFromStage: 6,
};
// Defence Bench recipes: n = how many you get
export const DEFENCE_RECIPES = {
  laserEmitter: { n: 2, cost: { ironIngot: 2, copperIngot: 2, glimmerShard: 1 } },
  laserHot: { n: 2, cost: { laserEmitter: 2, goldIngot: 2, sootLump: 2 } },
  sentry: { n: 1, cost: { ironIngot: 6, gunmetalIngot: 3, copperIngot: 4, blastPowder: 2 } },
  tesla: { n: 1, cost: { copperIngot: 8, goldIngot: 2, ironIngot: 4 } },
  mine: { n: 2, cost: { blastPowder: 3, ironIngot: 1, mossyTurf: 2 } },
  keypadDoor: { n: 1, cost: { ironIngot: 4, copperIngot: 1, driftPlanks: 2 } },
  motionLight: { n: 2, cost: { torch: 2, copperIngot: 1, ironIngot: 1 } },
  radar: { n: 1, cost: { copperIngot: 3, goldIngot: 1, ironIngot: 2 } },
  reinforcedCobble: { n: 4, cost: { cobble: 4, ironIngot: 1 } },
  reinforcedPlanks: { n: 4, cost: { driftPlanks: 4, ironIngot: 1 } },
  reinforcedBrick: { n: 4, cost: { brick: 4, ironIngot: 1 } },
  reinforcedGlass: { n: 4, cost: { glass: 4, ironIngot: 1 } },
  secCamera: { n: 2, cost: { ironIngot: 2, glass: 1, copperIngot: 2, glimmerShard: 1 } },
  camMonitor: { n: 1, cost: { ironIngot: 3, glass: 2, copperIngot: 2, goldIngot: 1 } },
  // 🆕 v12
  barbedWire: { n: 6, cost: { ironIngot: 2, stick: 2 } },
  barbedFence: { n: 4, cost: { ironIngot: 3, cobble: 2 } },
  infTurret: { n: 1, cost: { gunmetalIngot: 8, glimmerShard: 4, goldIngot: 4, copperIngot: 8 } },
};
export const FLARE_LIGHT_RADIUS = 12;

// ---------- ⚔️ Melee (tools hit monsters too) ----------
export const HEADSHOT_MULT = 1.75; // headshots = red critical numbers
export const BURST_SHOTS = 3;

// ---------- 🛡️ Armour: 4 slots (helmet, chest, legs, boots) in your bag screen ----------
// ARMOUR = how much LESS damage you take wearing the FULL set of that kind (0.4 = 40% less).
// ARMOUR_SHARE = how much of that each piece gives (they add up to 1).
// Example: Plate helmet alone = 0.4 x 0.2 = 8% less damage. Total is capped at 80%.
export const ARMOUR = { padded: 0.2, plate: 0.4, gilded: 0.5, glimmer: 0.7, duskforge: 0.8, riot: 0.6 }; // wood / iron / gold / diamond tiers (+ Riot loot set)
export const ARMOUR_SHARE = { head: 0.2, chest: 0.4, legs: 0.25, feet: 0.15 };
export const ARMOUR_MAX = 0.85; // v14b: Duskforge can go a bit higher

export const MELEE = { hand: 1, wood: 3, stone: 4, iron: 6, gunmetal: 8, swordBonus: 2.5 };
export const TOOL_SPEED = { hand: 1, wood: 2, stone: 4, iron: 6, gunmetal: 9 };

// ---------- 🧑‍🌾 Hiring Villagers (pay emeralds at a Villager: E -> Hire) ----------
// every = seconds between jobs / attacks. Guards fight monsters only and level up every 5 kills.
export const HIRE = {
  miner: { name: 'Miner', icon: '⛏️', cost: 15, hp: 30, every: 6, info: 'Breaks the One Block slowly and puts the drops in the nearest Loot Crate.' },
  lumberjack: { name: 'Lumberjack', icon: '🪓', cost: 12, hp: 30, every: 2.5, info: 'Chops trees near where you hired him and replants saplings.' },
  farmer: { name: 'Farmer', icon: '🧺', cost: 10, hp: 30, every: 4, info: 'Collects milk, eggs and truffles from your animals into the chest.' },
  builder: { name: 'Builder', icon: '🧱', cost: 18, hp: 30, every: 3, info: 'Takes blocks from the nearest Loot Crate and makes your island bigger.' },
  melee: { name: 'Blade Guard', icon: '🗡️', guard: true, cost: 10, hp: 40, dmg: 6, range: 1.9, every: 0.9, sight: 12, info: 'Fights monsters up close.' },
  shield: { name: 'Shield Guard', icon: '🛡️', guard: true, cost: 14, hp: 70, dmg: 4, range: 1.9, every: 1.1, sight: 10, info: 'Tough — blocks half the damage.' },
  bow: { name: 'Bow Guard', icon: '🏹', guard: true, cost: 16, hp: 30, dmg: 5, range: 14, every: 1.4, sight: 16, info: 'Shoots monsters from far away.' },
  reinforcer: { name: 'Reinforcer', icon: '🔩', cost: 20, hp: 35, every: 2.2, info: 'Rivets your blocks so monsters can\'t break them. Pick blocks with the 🪄 Villager Tool, or it does every block near where it works.' }, // 🔩 v47
};
// ---------- 🔩 v47 Reinforcer helper (kid, Issue #41: "a new guard called the reinforcer they reinforce every single block and you pick a block") ----------
// FREE but slow: HIRE.reinforcer.every seconds a block with its own Rivet Driver.
// Put a Reinforcer item in its main hand = faster (speed below), and each block uses 1 durability of that item.
export const REINFORCER = {
  toolSpeed: { 1: 1.6, 2: 2.4, 3: 3.5 }, // Reinforcer I / II / III in its hand: x faster
  reach: 4.5, // metres from its hands to the block
  giveUp: 15, // seconds trying to walk to a block before it skips it ("can't reach")
  nearR: 8, // "Reinforce everything near here" + Auto mode: blocks within this many blocks
  autoEvery: 4, // Auto mode: looks for new blocks every N seconds while idle
  maxQueue: 2000, // most blocks waiting in one Reinforcer's list
  maxBox: 32, // a picked box can be at most 32 blocks on each side
};

// ---------- 🏅 v44 Guard milestone perks + 🌳 skill tree (kid, Issue #41) ----------
// TOTAL GUARD LEVEL = the levels of all your hired guards (Blade + Shield + Bow / Gunner) added together.
// The HIGHEST total you ever reached counts (losing a guard never takes a perk away).
// Each milestone gives a perk to EVERY guard of that role + better armour on every guard (look + protection).
export const GUARD_MILESTONES = [10, 25, 50, 80, 120];
// free armour at each milestone (worn on the model; a better piece you gave a guard still wins, slot by slot)
export const GUARD_PERK_ARMOUR = { 10: 'padded', 25: 'plate', 50: 'gilded', 80: 'glimmer', 120: 'duskforge' };
export const GUARD_PERKS = {
  bow: [
    { lv: 10, id: 'quickDraw', icon: '🏹', name: 'Quick Draw', info: 'Shoots 25% faster.' },
    { lv: 25, id: 'flameBow', icon: '🔥', name: 'Flaming Bow', info: 'Arrows set monsters on fire.' },
    { lv: 50, id: 'doubleShot', icon: '🏹', name: 'Double Shot', info: 'Shoots 2 arrows at once (the 2nd at another monster if there is one).' },
    { lv: 80, id: 'pierce', icon: '🎯', name: 'Piercing Arrows', info: 'Arrows fly through and also hit a monster behind.' },
    { lv: 120, id: 'blastArrow', icon: '💥', name: 'Exploding Fire Arrows', info: 'Arrows burst in fire: hurts and burns monsters around (never blocks, villagers or you).' },
  ],
  gunner: [
    { lv: 10, id: 'quickHands', icon: '🔫', name: 'Quick Hands', info: 'Reloads 40% faster.' },
    { lv: 25, id: 'incendiary', icon: '🔥', name: 'Incendiary Rounds', info: 'Bullets set monsters on fire.' },
    { lv: 50, id: 'steadyAim', icon: '🎯', name: 'Steady Aim', info: 'Every bullet hits (was 80%).' },
    { lv: 80, id: 'pierce', icon: '🎯', name: 'Piercing Rounds', info: 'Bullets also hit a monster behind.' },
    { lv: 120, id: 'blastRound', icon: '💥', name: 'Explosive Tips', info: 'Every 4th shot bursts in fire: hurts and burns monsters around (never blocks, villagers or you).' },
  ],
  shield: [
    { lv: 10, id: 'thickArmour', icon: '🛡️', name: 'Thick Armour', info: '+15% protection.' },
    { lv: 25, id: 'barrier', icon: '🔵', name: 'Barrier', info: 'A glowing dome for 3 s: monsters can\'t hurt anyone inside (you + villagers). Every 20 s.' },
    { lv: 50, id: 'bigBarrier', icon: '🔵', name: 'Big Barrier', info: 'The dome is much bigger.' },
    { lv: 80, id: 'stunBash', icon: '💫', name: 'Stun Bash', info: 'Shield bashes stun monsters.' },
    { lv: 120, id: 'healBarrier', icon: '💚', name: 'Healing Barrier', info: 'The dome heals everyone inside.' },
  ],
  melee: [
    { lv: 10, id: 'sharpBlade', icon: '🗡️', name: 'Sharp Blade', info: '+25% damage.' },
    { lv: 25, id: 'spin', icon: '🌀', name: 'Spin Attack', info: 'Every 6 s: a spin that hits every monster around.' },
    { lv: 50, id: 'lifesteal', icon: '💚', name: 'Lifesteal', info: 'Heals 20% of the damage it does.' },
    { lv: 80, id: 'dash', icon: '💨', name: 'Dash Strike', info: 'Dashes at a monster up to 7 m away and hits it (every 5 s).' },
    { lv: 120, id: 'flameBlade', icon: '🔥', name: 'Flaming Blade', info: 'Hits set monsters on fire.' },
  ],
};
export const GUARD_PERK_NUM = {
  quickDraw: 0.75,        // time between arrows x this
  quickHands: 0.6,        // reload time x this
  burnT: 4, burnDps: 3,   // 🔥 fire from Flaming Bow / Incendiary / Flaming Blade (seconds, damage per second)
  pierceDmg: 0.6,         // the monster behind takes this much of the hit
  pierceReach: 6,         // how far behind the first monster (m)
  blastR: 2.6, blastDmg: 0.7, blastEvery: 4, // 💥 radius (m), share of the hit to monsters around, gunner: every Nth shot
  thickArmour: 0.15,      // + protection
  barrierT: 3, barrierCd: 20, barrierR: 3.6, bigBarrierR: 5.5, barrierTrigger: 5, // 🔵 seconds, cooldown, radius (m), radius with Big Barrier, monster this close starts it
  barrierHeal: 2,         // 💚 HP per second inside (Healing Barrier)
  stunT: 1.5,             // 💫 seconds
  spinCd: 6, spinR: 2.8, spinDmg: 0.8, // 🌀 cooldown, radius, share of a normal hit
  lifesteal: 0.2,
  dashCd: 5, dashMin: 3, dashMax: 7, dashDmg: 1.5,
};
// 🌳 Skill trees: ONE shared token pool — every level any guard gains = 1 Skill Token (guards you had before v44 bring the levels they already had).
// ONE tree per role (Blade / Shield / Bow+Gunner); a node works for EVERY guard of that role. A node costs `cost[i]` tokens and needs the one before it.
// Effects add up: hp / dmg / rate (attack speed) / range / move / def (protection) / burnDps / burnT / barrierT / barrierR / barrierCd / bashDmg / bashPush / bashCd / taunt / lifesteal / spinCd
export const GUARD_SKILL_COST = [1, 2, 3, 4];
const TOUGH = { id: 'tough', icon: '❤️', name: 'Toughness', nodes: [
  { name: 'Sturdy', fx: { hp: 0.15 }, info: '+15% health' },
  { name: 'Hardy', fx: { hp: 0.15 }, info: '+15% health' },
  { name: 'Iron Skin', fx: { def: 0.08 }, info: '+8% protection' },
  { name: 'Unbreakable', fx: { hp: 0.3 }, info: '+30% health' },
] };
const POWER = { id: 'power', icon: '⚔️', name: 'Power', nodes: [
  { name: 'Strong', fx: { dmg: 0.12 }, info: '+12% damage' },
  { name: 'Stronger', fx: { dmg: 0.12 }, info: '+12% damage' },
  { name: 'Swift', fx: { rate: 0.15 }, info: 'Attacks 15% faster' },
  { name: 'Mighty', fx: { dmg: 0.25 }, info: '+25% damage' },
] };
export const GUARD_SKILLS = {
  melee: [TOUGH, POWER, { id: 'agile', icon: '💨', name: 'Agility', nodes: [
    { name: 'Quick Feet', fx: { move: 0.12 }, info: 'Walks 12% faster' },
    { name: 'Whirlwind', fx: { spinCd: 0.3 }, info: 'Spin Attack comes 30% sooner' },
    { name: 'Vampire Edge', fx: { lifesteal: 0.1 }, info: '+10% lifesteal (heals from hits)' },
    { name: 'Blazing Edge', fx: { burnDps: 2, burnT: 2 }, info: 'Fire does +2 damage a second and lasts 2 s longer (Flaming Blade perk)' },
  ] }],
  shield: [TOUGH, { id: 'barrier', icon: '🔵', name: 'Barrier', nodes: [
    { name: 'Longer Dome', fx: { barrierT: 1 }, info: 'Barrier lasts +1 s (needs the Barrier perk)' },
    { name: 'Wider Dome', fx: { barrierR: 0.8 }, info: 'Barrier +0.8 m wider' },
    { name: 'Quick Dome', fx: { barrierCd: 0.25 }, info: 'Barrier comes 25% sooner' },
    { name: 'Lasting Dome', fx: { barrierT: 1.5 }, info: 'Barrier lasts +1.5 s' },
  ] }, { id: 'bash', icon: '💥', name: 'Bash', nodes: [
    { name: 'Heavy Bash', fx: { bashDmg: 0.3 }, info: '+30% bash damage' },
    { name: 'Big Push', fx: { bashPush: 0.4 }, info: 'Bash pushes 40% further' },
    { name: 'Quick Bash', fx: { bashCd: 0.25 }, info: 'Bashes 25% more often' },
    { name: 'Loud Taunt', fx: { taunt: 1, bashDmg: 0.3 }, info: 'Taunts 1 more monster, +30% bash damage' },
  ] }],
  bow: [TOUGH, POWER, { id: 'fire', icon: '🔥', name: 'Fire & Range', nodes: [
    { name: 'Eagle Eye', fx: { range: 0.15 }, info: '+15% range' },
    { name: 'Hot Tips', fx: { burnDps: 1.5 }, info: 'Fire does +1.5 damage a second (Flaming Bow / Incendiary perks)' },
    { name: 'Slow Burn', fx: { burnT: 2 }, info: 'Fire lasts 2 s longer' },
    { name: 'Far Sight', fx: { range: 0.2 }, info: '+20% range' },
  ] }],
};

// ---------- 🛡️🎓 v49D guard XP from blocking + veterans train newbies (kid, Issue #41: "each block for the guard from the shielders can gain xp and the more lvl ones let the weaker lvl ones fight they attack when the newbies are off") ----------
// A guard's level comes from XP: every monster it beats = GUARD_KILL_XP, every GUARD_XP_PER_LEVEL XP = +1 level (5 kills a level, like before).
export const GUARD_KILL_XP = 10;
export const GUARD_XP_PER_LEVEL = 50;
export const GUARD_BLOCK_XP = 3; // 🛡️ a Shield guard blocks a hit with its raised shield (or its 🔵 Barrier stops a hit / shot for someone)
export const GUARD_BLOCK_XP_CD = 0.8; // seconds: at most one block-XP gain this often per guard (a swarm can't farm it)
// 🎓 Train newbies (toggle in the 📋 roster, ON by default): a VETERAN (at least `gap` levels above another guard close by) holds back
// (stays near, blocks, doesn't take the kill) so the NEWBIE gets the fight, and steps in when the newbies are "off".
export const GUARD_TRAIN = {
  gap: 10,          // levels above a guard = veteran for that guard
  near: 16,         // newbies within this many metres count
  lowHp: 0.4,       // a newbie below 40% health is "off" (so is a knocked-out one); a veteran below 40% defends itself
  engage: 12,       // a monster with no healthy newbie this close → the veteran takes it
  outnumber: 2,     // more than 2 noticed monsters per healthy newbie → veterans help (with monsters the newbies aren't fighting)
  monsterGap: 25,   // a monster 25+ levels above the best newbie is too strong → veterans fight it (EVO / GIGANTIC / HUGE / bosses always)
  dangerR: 2.2,     // a monster this close to you (and you're below playerHp health, or no newbie is right on it), or grabbing / hitting a worker or villager → veterans step in
  playerHp: 0.6,
  selfR: 2,         // monster this close to a hurt veteran → it defends itself
};

// ---------- 🔧 Gun attachments (Attachment Table, or press Z with a gun to inspect + fit them) ----------
// zoom = aim zoom, spread / recoil = multipliers, mag = magazine multiplier, noise = how loud for The Listener
export const ATTACHMENTS = {
  redDot: { name: 'Red Dot Sight', slot: 'optic', zoom: 1.35, spread: 0.85 },
  holo: { name: 'Holo Sight', slot: 'optic', zoom: 1.6, spread: 0.85 },
  scope4x: { name: '4x Scope', slot: 'optic', zoom: 4, spread: 0.6, scope: true },
  suppressor: { name: 'Suppressor', slot: 'muzzle', noise: 0.3, dmg: 0.95 },
  laser: { name: 'Laser Sight', slot: 'side', hipSpread: 0.55 },
  foregrip: { name: 'Foregrip', slot: 'under', recoil: 0.7 },
  extMag: { name: 'Extended Mag', slot: 'mag', mag: 1.5 },
  stock: { name: 'Tactical Stock', slot: 'stock', recoil: 0.8, spread: 0.9 },
  // 🆕 v13 (kid: "make more attachments")
  acog: { name: '3x Combat Scope', slot: 'optic', zoom: 3, spread: 0.75 },
  scope6x: { name: '6x Long Scope', slot: 'optic', zoom: 6, spread: 0.55, scope: true, adsSpeed: 0.8 },
  thermal: { name: 'Thermal Scope', slot: 'optic', zoom: 2.2, spread: 0.8, thermal: true },
  angledSight: { name: 'Quick Sight', slot: 'optic', zoom: 1.2, spread: 0.9, adsSpeed: 1.5 },
  compensator: { name: 'Compensator', slot: 'muzzle', recoil: 0.72 },
  flashHider: { name: 'Flash Hider', slot: 'muzzle', recoil: 0.9, spread: 0.95, noFlash: true },
  muzzleBrake: { name: 'Muzzle Brake', slot: 'muzzle', recoil: 0.55, noise: 1.3 },
  heavyBarrel: { name: 'Heavy Barrel', slot: 'muzzle', dmg: 1.18, spread: 0.8, range: 1.25, adsSpeed: 0.8 },
  angledGrip: { name: 'Angled Grip', slot: 'under', recoil: 0.85, adsSpeed: 1.25 },
  bipod: { name: 'Bipod', slot: 'under', crouchRecoil: 0.3, crouchSpread: 0.5 },
  drumMag: { name: 'Drum Mag', slot: 'mag', mag: 2.2, reload: 1.35 },
  quickMag: { name: 'Quick-Draw Mag', slot: 'mag', reload: 0.65 },
  flashlight: { name: 'Weapon Flashlight', slot: 'side', light: true },
  lightStock: { name: 'Lightweight Stock', slot: 'stock', recoil: 0.95, moveMul: 1.12, adsSpeed: 1.2 },
  incendiaryMag: { name: 'Incendiary Mag', slot: 'mag', incendiary: true }, // 🔥 v14b: hits set monsters on fire
};
export const ATTACH_RECIPES = {
  redDot: { ironIngot: 2, glimmerShard: 1, copperIngot: 1 },
  holo: { ironIngot: 2, glimmerShard: 2, copperIngot: 2 },
  scope4x: { gunmetalIngot: 2, glimmerShard: 2, glass: 2 },
  suppressor: { gunmetalIngot: 2, ironIngot: 2 },
  laser: { copperIngot: 2, glimmerShard: 1, goldIngot: 1 },
  foregrip: { ironIngot: 2, driftPlanks: 2 },
  extMag: { ironIngot: 3, copperIngot: 2 },
  stock: { ironIngot: 2, driftPlanks: 3 },
  acog: { gunsteelIngot: 2, glass: 2, copperIngot: 2 },
  scope6x: { gunsteelIngot: 3, glass: 3, glimmerShard: 2 },
  thermal: { gunsteelIngot: 3, emberite: 3, voidShard: 1, glass: 2 },
  angledSight: { ironIngot: 2, glass: 1, copperIngot: 1 },
  compensator: { ironIngot: 3, gunmetalIngot: 1 },
  flashHider: { ironIngot: 2, gunmetalIngot: 1 },
  muzzleBrake: { gunsteelIngot: 2, ironIngot: 2 },
  heavyBarrel: { gunsteelIngot: 4, gunmetalIngot: 2 },
  angledGrip: { ironIngot: 2, driftPlanks: 1 },
  bipod: { ironIngot: 4, gunmetalIngot: 1 },
  drumMag: { gunsteelIngot: 3, ironIngot: 3, copperIngot: 2 },
  quickMag: { ironIngot: 2, copperIngot: 2, clay: 1 },
  flashlight: { emberite: 1, copperIngot: 2, glass: 1 },
  lightStock: { ironIngot: 2, palePlanks: 2 },
  incendiaryMag: { emberPowder: 4, ironIngot: 2, cindershard: 2 },
};

// ---------- 🌾 Farming + 🛏️ Beds ----------
export const CROP_STAGE_SECONDS = 35; // each of the 3 growth steps takes about this long
export const SEED_DROP_CHANCE = 0.15; // the One Block in the Forest stage (and grass / leaves) sometimes drops seeds
export const SLEEP_MONSTER_RADIUS = 14; // no sleeping with monsters this close

// ---------- 😱 Horror encounters (kid: "scary noises before actually chasing you... scary sightings") ----------
// Every night monster is now an EVENT: signs -> sightings -> stalking -> chase (and it may retreat and come back).
// 🗓️ v13 monster ramp (kid): the first nights are SAFE, then it slowly gets worse
export const MONSTER_START_DAY = 3; // nights 1–2: no monsters at all
// encounters per night, by night number (index = night; the last number repeats after that)
export const ENCOUNTER_RAMP = [0, 0, 0, 1, 2, 2, 2, 3, 3, 3, 4];
export const FIRST_BLOOD_MOON_MULT = 0.5; // the first Blood Moon (night 5) is lighter
export const ENCOUNTERS = {
  perNight: [2, 4], // how many encounters a night (Blood Moon x1.5)
  gapSeconds: [20, 40], // quiet time between encounters
  signsSeconds: [12, 20], // knocks, whispers, flickering torches, scratch marks...
  sightings: 2, // times you SEE it far away before it starts stalking
  stalkSteps: 2, // closer sightings with a heartbeat
  chaseMaxSeconds: 45, // survive this long (or break line of sight) and it retreats
  loseSightSeconds: 8,
  cycles: 2, // a retreated monster can come back this many times
};

// ---------- 💥 v11: knockback + shoves (monsters can push you off the island — build walls!) ----------
export const KNOCKBACK = {
  base: 4.5, // m/s push from a normal monster hit
  maxPush: 22, // never faster than this
  up: 3.5, // little hop so you fly a bit
  crouchMul: 0.25, // crouching takes only a quarter of the push
  shoveMul: 2.4, // a SHOVE pushes this much harder (but does half damage)
  shoveEvery: [5, 8], // seconds between shoves
  bigMax: 2.6, // bigger monsters push harder (up to this many times)
};
// ---------- 🗿 v11: BIG monsters ----------
// 💪 kid: "THE MONSTERS HP IS TOO LITTLE" — every monster (bosses, guardians and HUGE ones too) has this many times its health
export const MONSTER_HP_MULT = 2.5;
/* 💪 v48 (kid, Issue #41: "make all monsters 2x more hp and dps"): on top of everything else, for EVERY monster (Wild World mobs too) */
export const MONSTER_BUFF = { hp: 2, dmg: 2 };
export const BIG = {
  hugeChance: 0.06, // chance a normal-sized monster is a HUGE one
  hugeScale: 2.1, // how much bigger
  hugeHp: 3, // and this many times the health
  stompHeight: 3.5, // monsters taller than this (m) shake the ground when they walk
  shakeRange: 26, // you feel their steps this far away
};
// ---------- 😵 v11: spotted twitch (Watcher, Window Watcher, Hollow Dweller, Copycat) ----------
export const TWITCH = { cameraMoveDeg: 9, maxSeconds: 12, cooldown: 10 };
// ---------- 😱 v26 ----------
// 🐐 The Stilt Ram: stare at it this long and it charges (windup = the stamping before the charge, rest = after)
export const RAM = { stareSeconds: 2.2, windup: 1.0, speed: 12, knock: 2.6, rest: 2.5 };
// 🖤 Smudgegrin: how long its stretchy grab takes (wind-up + snap)
export const GRAB_TIME = 0.85;
// ---------- 🪟 v49C The Window Watcher (kid: "should actually peek at windows or behind trees and when its spotted jump scares
// you and charges with the longest hands ever seen") ----------
export const WINDOW_WATCHER = {
  scanRadius: 16, // how far around you it looks for a peek spot (blocks)
  minDist: 5, maxDist: 22, // peek spots this far from you
  weights: { window: 4, door: 3, tree: 2.5, corner: 1 }, // which kind of spot it likes (glass windows best)
  walkTime: 8, // walks to its new spot this long, then slips there when you are not looking
  hideMin: 6, hideMax: 12, // after arriving (or after a retreat) it stays hidden this long before it peeks again
  peekIn: 3.2, // seconds to slowly peek out (head + long fingers round the edge)
  peekMax: 40, // nobody looked? it moves to another spot after this long
  spotDot: 0.95, // how straight you must look at its head (cos of the angle)
  spotRange: 42, // can be spotted this far away
  spotTime: 0.25, // looking at it this long = spotted
  scareTime: 1.0, // the lunge + scream before the charge
  scareScreenRange: 30, // closer than this the jump scare fills your screen (Reduce jump scares = a soft dark fade)
  chargeTime: 7, chargeSpeed: 1.35, // CHARGE! (speed × its normal speed)
  armReach: 7.5, // the longest arms ever: its hands reach this far (m)
  maxStretch: 4.2, // each arm bone stretches up to this many times its length
  swipeEvery: 1.5, swipeWindup: 0.35, swipeDmg: 1.0, // long-arm swipes (× its damage, which already has MONSTER_BUFF + levels)
  grabEvery: 3, grabDmg: 0.6, grabKnock: 1.6, // every 3rd swipe grabs you and pulls you in instead
  stuckGiveUp: 4, // can't get closer for this long = gives up
  retreatTime: 3, // backs off, arms pulling back in, then slips away to a new peek spot
  scareCooldown: [22, 36], // seconds before it can scare you again
  breaksGlass: true, // its arms smash the window pane it peeked through (not reinforced glass)
};
// ---------- 📈 v28 monster levels (kid: "the more times you kill it the monster will level up and do more damage") ----------
// kills of that monster TYPE (all your worlds together, the Monster Journal count) to reach Lv 2, 3, 4, 5, 6
export const MONSTER_LEVEL_KILLS = [10, 25, 50, 100, 200];
export const MONSTER_LEVEL_MORE_EVERY = 25; // 📈 v40: after 200 defeated, +1 level for every 25 more (Lv 100 at 2,550)
export const MONSTER_LEVEL_DMG = 0.12; // +12% damage per level above Lv 1 (up to Lv 6)
export const MONSTER_LEVEL_HP = 0.08; // +8% health per level above Lv 1 (up to Lv 6)
export const MONSTER_LEVEL_DMG_HIGH = 0.02; // 📈 v40: +2% damage per level above Lv 6
export const MONSTER_LEVEL_HP_HIGH = 0.03; // 📈 v40: +3% health per level above Lv 6
export const MONSTER_LEVEL_CAP = { easy: 100, hard: 260 }; // 📈 v40 (kid): Easy stops at Lv 100 · 🧬 v46: Hard goes on to Lv 260 (so a type can pass Lv 150 and evolve)
export const MONSTER_LEVEL_HARD_START = 10; // 📈 v40 (kid): in Hard every monster starts at Lv 10 (+ the levels it earned)
export const MONSTER_LEVEL_BLOOD = 100; // 📈 v40 (kid): on a Blood Moon every monster is Lv 100
// the level a monster type has earned from how many you have beaten (all worlds)
// 🧬 v46: earned levels keep going past 100 (Easy worlds still stop at Lv 100; Hard = earned + 9, up to Lv 260)
export const KILL_LEVEL_MAX = MONSTER_LEVEL_CAP.hard - (MONSTER_LEVEL_HARD_START - 1);
export function killLevel(kills = 0) { let lv = 1; for (const k of MONSTER_LEVEL_KILLS) if (kills >= k) lv++; const last = MONSTER_LEVEL_KILLS[MONSTER_LEVEL_KILLS.length - 1]; if (kills >= last) lv += Math.floor((kills - last) / MONSTER_LEVEL_MORE_EVERY); return Math.min(lv, KILL_LEVEL_MAX); }
export function nextLevelKills(lv) { const L = MONSTER_LEVEL_KILLS; if (lv >= KILL_LEVEL_MAX) return null; return lv - 1 < L.length ? L[lv - 1] : L[L.length - 1] + (lv - L.length) * MONSTER_LEVEL_MORE_EVERY; }
export function monsterLevel(kills = 0, diff = 'hard', blood = false) { if (blood) return MONSTER_LEVEL_BLOOD; const lv = killLevel(kills) + (diff === 'hard' ? MONSTER_LEVEL_HARD_START - 1 : 0); return Math.min(lv, MONSTER_LEVEL_CAP[diff] ?? MONSTER_LEVEL_CAP.hard); }
// 🧬 v46 the TYPE level (used for evolving) = its level in a Hard world (earned + 9), whatever world you are in
export function typeLevel(kills = 0) { return monsterLevel(kills, 'hard'); }
export function levelMult(lv = 1) { const lo = Math.min(lv, 6) - 1, hi = Math.max(0, lv - 6); return { dmg: 1 + MONSTER_LEVEL_DMG * lo + MONSTER_LEVEL_DMG_HIGH * hi, hp: 1 + MONSTER_LEVEL_HP * lo + MONSTER_LEVEL_HP_HIGH * hi }; }
// ---------- 🧬 v46 monster EVOLUTION (kid, Issue #41: "if your monster lvl is over 150 ... you can evo it") ----------
// When a monster TYPE is over Lv 150 (its Hard-world level, see typeLevel) the Monster Journal shows a 🧬 Evolve button.
// Evolving is the player's choice, saved for all worlds; from then on that type always spawns in its EVO form.
// needLevel[n] = the type level needed to go from evo n to evo n+1 (only Evo 1 exists for now; add more numbers later).
export const EVO = {
  needLevel: [151], max: 1,
  scale: 1.35, hp: 10, dmg: 15, speed: 1.12, /* Evo 1: bigger, x10 health, x15 damage (kid, Issue #41), a bit faster */
  extraScale: { paleCrawler: 1.1 }, /* the hand-made Pale Crawler EVO is a bit bigger again */
};
export function canEvolve(kills = 0, evo = 0) { return evo < EVO.max && typeLevel(kills) >= EVO.needLevel[evo]; }
export function evoMult(evo = 0, id) { if (!evo) return { scale: 1, hp: 1, dmg: 1, speed: 1 }; const k = evo; return { scale: Math.pow(EVO.scale, k) * (EVO.extraScale[id] || 1), hp: Math.pow(EVO.hp, k), dmg: Math.pow(EVO.dmg, k), speed: Math.pow(EVO.speed, k) }; }
// ---------- 😱 v28 (4 new monsters) ----------
// ---------- 🎬 v43 cartoon monsters (data/monsters.js: clipClop, matinee, paperPete, inkpot, twistle) ----------
export const CARTOON = {
  /* 🐴 Clip-Clop Cornelius: neck reach (m, before size), how long it peeks, then gallops (speed x, seconds), springy hops */
  neckStretch: 3.8, peekTime: 1.2, peekEvery: 6, gallopSpeed: 1.5, gallopTime: 4, hopEvery: 0.55, hopVel: 5.2,
  /* 🎟️ Mister Matinee: it only moves in a film flicker. Seconds between flickers (near -> far), the shortest gap between ANY two
     flickers (never a strobe), how long one flicker lasts, how dark it gets (0..1), how far it jumps each time, how near it starts */
  flickerNear: 3.2, flickerFar: 6, flickerMinGap: 3, flickerTime: 0.36, flickerDark: 0.42, flickerStep: 4.5, flickerRange: 45,
  /* 📄 Paperthin Pete: closer than this it turns face-on (m), speed x while edge-on, damage x while edge-on */
  paperFaceRange: 4.5, paperEdgeSpeed: 1.6, paperEdgeDamage: 0.4,
  /* 🖋️ Blotto the Inkpot: a puddle every N s while walking, puddle size (m), how long it stays (s), most puddles at once,
     how much it slows you (speed x), ink blob every N s, blob range (m), blob damage x */
  inkDropEvery: 1.3, inkPuddleR: 1.0, inkPuddleLife: 18, inkPuddleMax: 16, inkSlow: 0.5, inkBlobEvery: 5, inkBlobRange: [4.5, 15], inkBlobDmg: 0.4,
  /* 🎈 Twistle: seconds wound up (fast), winding down, cranking its key back (still + takes extra damage) */
  windRun: 7, windSlow: 2.5, windRewind: 3, windFast: 1.35, windRewindDamage: 2,
  /* 🦆 v52 Mister Puddlebill: a wet footprint every N s, how long prints stay (s), most at once, speed x in water / on wet prints,
     honk: seconds between honks, how near it must be (m), wind-up (s), every monster this close to YOU learns where you are (m),
     your view wobbles within this range (m) for this long (s; a gentle roll, no flashing; half with Reduce jump scares) */
  printEvery: 0.42, printLife: 14, printMax: 32, wetSpeed: 1.7,
  honkEvery: [9, 14], honkRange: 22, honkWind: 0.8, honkAlert: 40, wobbleRange: 18, wobbleTime: 1.6,
  /* 🪞 v52 The Understudy: mirrors you within this range (m); it creeps this much closer while you move (m/s); fastest copy speed;
     the mirror cracks after you have moved this long in range (s) or when you come this close (m) or hit it; then it charges
     (speed x, seconds), stumbles (still, takes extra damage) and fixes its mirror */
  mirrorRange: 30, mirrorCreep: 0.45, mirrorMaxSpeed: 7, mirrorTime: [7, 11], breakRange: 5,
  chargeSpeed: 1.7, chargeTime: 5, stumbleTime: 1.8, stumbleDamage: 2,
};
export const V28 = {
  houndSniffSpeed: 1.2, houndRunSpeed: 1.25, // 🐕 Christmas Hound: speed while following your footprints / when it sees you
  stompEvery: 5, stompRadius: 5.5, coalEvery: 4, coalDmg: 0.5, sackEvery: 10, sackPull: 2.0, // 🎅 Santa Krampus
  globeRange: 9, globeSlow: 0.45, // 🔮 Death Globe: blizzard radius (m) + how much it slows you at the middle (0..1)
  inflateRange: 4.5, inflateTime: 2.2, burstRadius: 2.2, burstKnock: 2.4, // 🩸 The Blood Expander
};

// ---------- 😱 v39: GIGANTIC monsters (kid, Issue #41: "GIGANTIC monsters ... grab villagers ... needing to rest for longer than usual") ----------
// No gore: a grabbed villager is lifted, shaken and slammed down → KNOCKED OUT (💫) for a long rest, then comes back.
export const GIGANTIC = {
  fromNight: 6, // first night they can come (also `from` in data/monsters.js)
  maxAlive: 1, // never more than this many gigantic monsters at once (pending encounters count too)
  helperRest: 150, // a hired helper it slams is knocked out this long (seconds; a normal knock-out is 60)
  villagerRest: 150, // a village Villager it slams lies low this long, then comes back
  preyRange: 30, // it goes after villagers / helpers it can see within this many blocks...
  playerFirst: 7, // ...unless you are closer than this — then it comes for you
  reach: 3.2, // how far its hand reaches past its body (m)
  reachTime: 0.9, // the hand comes down this long before it closes (you can see it coming)
  holdTime: 1.2, // it lifts + shakes the villager this long before it slams them down
  grabCooldown: 6, // seconds between grabs
  throwKnock: 2.4, // you: a grab-and-throw pushes you this hard (×KNOCKBACK.base, capped at KNOCKBACK.maxPush)
  throwDmg: 1, // you: damage of a grab-and-throw (× the monster's dmg)
  playerHoldTime: 2.2, // 🖐️ v38f (kid: "your camera moves with the hand … high view"): it lifts YOU up in its hand this long, then throws you
  slamRocks: 10, // Gravemaw: rock bits that crumble where a hand slams down
  /* 🗻 v41 (kid, Issue #41: "bosses are the same as gigantics but each gigantic monster has diff abilities"): each giant's own boss powers.
     Every power has a warning first (sound + something you can see), its own cooldown, and a gap between powers. No gore, no flashing. */
  abilities: {
    gap: 7, /* seconds between two powers of the same giant (on top of each power's own cooldown) */
    firstDelay: 1.5, /* a new giant waits this long before its first power */
    range: 36, /* powers aimed at you only start when you are this close (blocks) */
    bossBarRange: 45, /* the 🗻 boss bar shows when a gigantic is this close */
    maw: { /* ⛓️ Maw Spinner + 😁 Tall Grin "eat": into the maw, saws spin, SPAM CLICK / SPACE to get out */
      chance: { mawSpinner: 0.6, tallGrin: 0.0 }, /* share of its normal grabs that go into the maw instead of the throw */
      dps: 0.22, /* you: damage per second while inside (× the giant's dmg; difficulty + armour count) */
      maxHold: 7, /* it spits you out after this long anyway (s) */
      perPress: 0.085, /* each click / Space fills the escape bar this much (1 = free) */
      decay: 0.22, /* the bar drains this much per second */
      escapeKnock: 3.5, /* you are pushed out this fast (m/s; spat out = 2) — gentle, so you don't fly off a One Block island */
      safe: 2.5, /* no new grab for this long after you got out (s, on top of the grab cooldown) */
      helperDps: 0.5, /* a helper in the maw loses this × the giant's dmg per second (until knocked out) */
      helperHold: 6, /* ...or it spits them out knocked out after this long (s) */
    },
    toon: { /* 🧤 Mitt Mangler: turns a helper or a monster CARTOONY; it attacks you + your helpers */
      every: 16, range: 22, windup: 1.4,
      helperTime: 22, /* a toon helper turns back after this long (or when knocked out, or 3 melee bonks) */
      monsterTime: 40, /* a toon monster stays toon this long */
      helperDmg: 2, /* a toon helper's hit on you */
      helperHitHelper: 3, /* ...on another helper (only knocks out, never lost) */
      bonks: 3, /* melee clicks on a toon helper to snap it out of it */
      monsterSpeed: 1.2, /* toon monsters are a bit faster */
      infectChance: 0.55, /* a toon monster that dies may infect the place with Glitch Toon Blocks */
      infectSeeds: 3, infectRadius: 6, infectMax: 36, infectTime: 30, infectEvery: 0.5, /* blocks start, max distance, max blocks per infection, seconds it spreads, s per new block */
    },
    graves: { /* 💀 Gravemaw: graves that confuse helpers + skeletons */
      every: 20, windup: 1.3, count: 3, life: 120, /* graves crumble by themselves after this long (s) */
      confuseRange: 6, /* helpers this close to a grave get confused (wander, ignore orders) */
      skeletonsEvery: 18, skeletons: 3, maxSkeletons: 5, /* Bonebows that climb out of the ground (alive at once from one giant) */
    },
    hush: { /* 🟥 Crimson Hush: jump scare + the screen turns red */
      every: 22, windup: 1.8, range: 30,
      red: 4, fade: 2.5, /* seconds of red, then seconds to fade */
      dmg: 0.4, /* × its dmg */
    },
    grin: { /* 😁 The Tall Grin */
      smilesEvery: 17, smiles: 4, smileSpeed: 5.5, smileLife: 14, blind: 3.5, /* smiles fly at you; one that reaches you blinds you this long (shoot them to pop them) */
      smashEvery: 14, smashWindup: 1.3, smashRadius: 9, smashDmg: 0.8, smashKnock: 2, /* ground smash: a red ring shows where it lands */
      eatEvery: 19, /* it reaches for you to EAT you (the maw escape) */
      smudgeEvery: 24, smudgers: 2, maxSmudgers: 3, /* Smudgegrin minions */
    },
  },
};

// ---------- 🫣 v48 AMBUSH (kid, Issue #41: "they usually target the villagers before they even notice the monster sneaking up behind them and throwing them and smashing them") ----------
// Normal-size monsters (not GIGANTIC: they have their own grab) sometimes go after a hired villager / guard or a village villager instead of you,
// creep up BEHIND it, grab it, shake it, then THROW it or SMASH it down = 💫 knocked out (never hurt, never lost). Code: src/ambush.js.
export const AMBUSH = {
  checkEvery: 0.5, // seconds between "who do I sneak up on?" checks
  range: 22, // looks for villagers within this many blocks (and it must see them)
  playerFirst: 6, // you are closer than this → it goes for YOU instead
  maxAtOnce: 2, // monsters sneaking / grabbing at the same time
  chance: 0.1, sneakyChance: 0.3, // chance per check (stalkers, Breath Behind, Trailkeeper, Shroud … use sneakyChance)
  aloneMult: 1.6, backMult: 1.8, // more likely when the villager is alone / facing away from it
  cooldown: 16, giveUp: 22, // seconds before the same monster tries again · gives up sneaking after this long
  behindDist: 0.9, creep: 0.8, sneakyCreep: 1.0, chaseMult: 1.25, // it creeps (slower) to a spot right behind its target; seen → it runs
  grabReach: 0.9, liftTime: 0.4, shakeTime: 0.9, // grab → lift up → shake
  smashChance: 0.5, // else THROW (a throw that would land in the void becomes a smash)
  throwSpeed: 7, throwUp: 6.5, flyMax: 2.5, // throw push (× size: big monsters throw further)
  helperRest: 60, villagerRest: 60, // 💫 knocked out this long (seconds)
  minHeight: 1.0, // tiny monsters can't lift anyone
  // 👀 what a villager / guard notices
  viewDeg: 140, // view cone in front of it (degrees, full width)
  sight: 18, // sees this far inside the cone
  hearR: 12, // a monster that isn't sneaking (chasing, growling) is heard this far, any direction
  quietHearR: 0.8, // a sneaking monster is only heard when this close (less than its grab reach: a good sneak gets there)
  touchR: 0.6, // ...and always felt when it touches it
  forget: 6, // a noticed monster is remembered this long after it was last seen / heard
  shareR: 6, // a guard that notices one shouts ❗ — guards this close notice it too
  bangEvery: 4, // seconds between two ❗ over the same guard
};

// 🧟 v16 night mobs (kid: "not a lot of mobs like zombies spawn at night")
// v18 rebalance (kid: "you call this uhh normal? in one night seriously?") — fewer, spread out, and a threat budget
export const WILD_NIGHT_MOB_CAP = 6; // v20 (kid: "a LOT of mobs actually spawn"): was 9 — normal mobs (Rotwalkers, Bonebows, Spiders, Treepers) alive at once on the surface at night
export const WILD_NIGHT_MOB_CAP_EARLY = 5; // nights 1–2
export const WILD_NIGHT_SPAWN_EVERY = 7; // v20: was 4 — seconds between new groups (each group is 2–4)
export const WILD_GROUP_SPREAD = 16; // a new group never appears within this many blocks of another normal mob
// 🎯 threat budget near you (48 blocks): a normal mob costs 1, a horror monster costs WILD_THREAT_HORROR
export const WILD_THREAT_BUDGET = 10, WILD_THREAT_BUDGET_BLOOD = 14, WILD_THREAT_BUDGET_EARLY = 5, WILD_THREAT_HORROR = 4;
export const WILD_HORROR_MAX = 1, WILD_HORROR_MAX_BLOOD = 2; // horror monsters alive at once in the Wild World (they only come through encounters)
export const WILD_NIGHT_SPAWN_RANGE = [24, 64]; // how far from you they appear (blocks)
export const ONE_BLOCK_NIGHT_MOBS = 4; // One Block mode: Rotwalkers that climb up out of the void at night
export const ONE_BLOCK_NIGHT_SPAWN_EVERY = 14;
// 🏔️ v36 Grand Valley (kid, Issue #41): some NEW Wild World seeds start you in a plains valley ringed by snowy mountains, in a GIANT village
export const GRAND_SPAWN_CHANCE = 0.2; // share of seeds that get it (decided by the seed alone)
export const GRAND_VALLEY = {
  radius: [96, 116], // valley floor radius (blocks), picked by the seed
  ring: 84,          // how wide the mountain ring is (inner foot → where it meets normal land)
  peak: [50, 62],    // how high the peaks rise above the valley floor
  floor: 9,          // valley floor height above sea level
  passes: 2,         // low gaps in the ring so you can walk out
  villagers: 16,     // villagers who live there (all 6 jobs)
  pens: 5,           // animal pens (3 animals each)
};
// ⛏️ v37 Voidbore Auto Miner (kid, Issue #41: "a new auto miner tool needing the rarest materials and you can like delete a certain area")
export const AUTO_MINER = {
  maxSide: 32,          // the area can be at most this many blocks along each side…
  maxBlocks: 32768,     // …and at most this many cells in total (32 × 32 × 32)
  reach: 48,            // how far away you can click a corner (blocks)
  blocksPerSec: 420,    // how fast it deletes blocks (air cells are skipped for free)
  tick: 0.1,            // it works in small batches this often (seconds) — one mesh rebuild per batch
  crateSlots: 27,       // overflow goes into Loot Crates that appear at the bottom corner of the area
};

// 🪄 v50 Worldmender Wand (kid, Issue #41: "a tool that can replace the blocks like i might have accedentally broke the whole thing like the whole mountain")
// Hold it → click 2 corners → click again = a little mender drone rebuilds the area bottom up. Free to use.
export const WORLDMENDER = {
  maxSide: 32,          // the area can be at most this many blocks along each side…
  maxBlocks: 32768,     // …and at most this many cells (32 × 32 × 32), like the Auto Miner
  reach: 48,            // how far away you can click a corner (blocks)
  blocksPerSec: 300,    // how fast it puts blocks back (cells that need nothing are skipped for free)
  tick: 0.1,            // works in small batches this often (seconds)
  undoKeep: 3,          // how many Auto Miner jobs it remembers for "Undo last Auto Miner job"
  genCache: 24,         // how many generated columns it keeps in memory while checking an area
};

// 🎶 v49B The Listener: when it shows up it plays an old crackly 1950s-style record (audio.js playRecord, 3D from it)
export const LISTENER_RECORD = {
  range: 38,   // it starts the record when you are this close (blocks)
  gap: 45,     // then waits this long (seconds) before it can play it again
};

// 🏗️ v49E Creative Structure Tool (kid, Issue #41: "a structure tool only creative can unlock which can summon villages dungeons and more")
// Hold it in 🎨 Creative → right-click / E = pick a structure → a see-through box shows where it goes (R = turn 90°) → click = build it.
export const STRUCTURE_TOOL = {
  reach: 64,              // how far away you can aim the box (blocks); past that it floats in front of you
  blocksPerFrame: 6000,   // how many blocks it writes each frame (big ones take a second or two, the game never freezes)
  gensPerFrame: 2,        // 🌍 Wild World: parts that land in columns that aren't loaded are written into the save (this many columns a frame)
  trimBelow: 4,           // solid foundation this deep under the floor; deeper (natural villages go 12) only fills gaps in Wild World / Cinderdeep
  // the picker list: id, emoji, name, what it is, where it comes from (kind: wild = structures.js, cinder = cinder.js)
  stamps: [
    { id: 'village', kind: 'wild', type: 'village', icon: '🏘️', name: 'Village', desc: '5 houses, blacksmith, library, farms, pens, a well — villagers + a Gunsteel Golem move in' },
    { id: 'grandVillage', kind: 'wild', type: 'village', grand: true, icon: '🏔️', name: 'Grand Village', desc: 'The giant Grand Valley town: plaza, Town Hall clock tower, market, 20 houses, 16 villagers, 3 golems. HUGE (uses lots of save space)' },
    { id: 'dungeon', kind: 'wild', type: 'dungeon', icon: '🕳️', name: 'Dungeon', desc: 'A mossy room with a Monster Cage and loot chests' },
    { id: 'mineshaft', kind: 'wild', type: 'mineshaft', icon: '⛏️', name: 'Old Mineshaft', desc: 'Plank tunnels with rails, supports, torches and chests' },
    { id: 'watchtower', kind: 'wild', type: 'watchtower', icon: '🗼', name: 'Ruined Watchtower', desc: 'A broken stone tower with spiral steps and a chest on top' },
    { id: 'desertRuin', kind: 'wild', type: 'desertRuin', icon: '🏛️', name: 'Desert Ruin', desc: 'Sandstone walls + pillars with a hidden room underneath' },
    { id: 'iglooHut', kind: 'wild', type: 'iglooHut', icon: '🧊', name: 'Snow Hut', desc: 'A snow dome with a light and a chest' },
    { id: 'bogShack', kind: 'wild', type: 'bogShack', icon: '🐸', name: 'Bog Shack', desc: 'A hut on stilts with a ramp, a mushroom and a chest' },
    { id: 'sunkenShip', kind: 'wild', type: 'sunkenShip', icon: '⚓', name: 'Shipwreck', desc: 'A wrecked boat with a broken mast and 2 chests' },
    { id: 'fortress', kind: 'cinder', icon: '🏰', name: 'Cinder Fortress', desc: 'The whole fire fortress: hall + 4 long corridors on stilts, 4 spawners, 3 chests' },
    { id: 'fortressHall', kind: 'cinder', hallOnly: true, icon: '🔥', name: 'Fortress Hall', desc: 'Just the fortress hall: 4 spawners (Cinder Wraiths, Ash Brutes) + 3 chests' },
  ],
};

// 🥊 v51 Hub monster fights (kid, Issue #41: "in the hub background i want monsters fighting each other").
// Purely for show: little floating arena islands around the Hub, out of reach. hubFights.js does the fighting.
export const HUB_FIGHTS = {
  arenas: 4, lowArenas: 2,   // arenas running at once (normal / 🐢 low graphics)
  maxFighters: 8,            // never more fighters than this in total (3-way fights only when there is room)
  viewDist: 80,              // arenas further than this from you (or off screen) pause
  // island centres (x, z), floor block height y, radius r — first ones are used on low graphics
  spots: [
    { x: -17.5, z: -27.5, y: 12, r: 6, name: 'Bone Ring' },  // high up behind the portals, left of the big title (seen from the spawn)
    { x: 19.5, z: -27.5, y: 12, r: 6, name: 'Rust Ring' },   // high up behind the portals, right of the title
    { x: 0.5, z: 31.5, y: 0, r: 6, name: 'South Pit' },      // behind you at the spawn
    { x: -27.5, z: 25.5, y: 0, r: 6, name: 'Grave Ring' },   // south-west, past the graveyard
  ],
  hp: 100, evoHp: 150, giantHp: 180,   // fight health (just for the show)
  dmg: [9, 16], lungeEvery: [1.3, 2.8], hitChance: 0.75,
  knock: 4.2,                // knock-back speed (m/s) on a hit
  circleSpeed: 1.6, lungeSpeed: 7,
  victoryTime: 2.8,          // the winner's roar / pose
  nextDelay: 1.2,            // then a new challenger rises out of the ground
  maxWins: 3,                // a champion who wins this many walks off (sinks away) → a fresh pair
  threeWayChance: 0.22, evoChance: 0.1, giantChance: 0.06,
  height: [2.5, 4.4],        // normal fighters are scaled to this height range (m)
  evoHeightMul: 1.3, giantHeight: 6.2,
  tagHeight: 1.0,            // name tag + health bar size (m)
  stageShift: 2,             // the fighting circle sits this far from the island middle towards the Hub
  fogMul: 0.5,               // fighters get only this much of the Hub fog (so far arenas still read)
  skip: ['hollowBat'],       // too tiny / swarm only
};
