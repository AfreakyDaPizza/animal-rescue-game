// 🎭 Snowy Bunker 職業（Issue #33 小朋友：「there will be 10 classes … All classes costs ice balls the better the more iceballs you need」）
// 撳 F = 用職業技能（cd 秒冷卻）。數值暫定，小朋友可以改。
//   hp：最大血；speed：速度倍數；armour：天生擋傷 %；start：入城就有嘅嘢（背包）
//   regen：每秒回幾多血（淨係 Healer）；healMul：醫療嘢醫多幾多；reloadMul：換彈時間倍數；lootMul：箱多啲嘢
//   doubleJump：二段跳；ability：{ id, name, emoji, cd, desc }

export const BUNKER_CLASSES = {
  starter: {
    name: 'Starter', emoji: '🧑‍🚀', cost: 0, color: '#90caf9', hp: 120, speed: 1.08,
    desc: 'More health and more speed than a normal ranger. Free!',
    start: [{ id: 'glock', n: 1 }, { id: 'pistolAmmo', n: 34 }, { id: 'knife', n: 1 }, { id: 'bandage', n: 3 }, { id: 'chocolate', n: 2 }],
    ability: { id: 'dash', name: 'Quick Dash', emoji: '💨', cd: 10, desc: 'Dash forward really fast.' },
  },
  speedy: {
    name: 'Speedy', emoji: '⚡', cost: 60, color: '#ffeb3b', hp: 100, speed: 1.32,
    desc: 'Super fast runner. Hunger drains slower.',
    start: [{ id: 'uzi', n: 1 }, { id: 'pistolAmmo', n: 50 }, { id: 'machete', n: 1 }, { id: 'bandage', n: 3 }, { id: 'chocolate', n: 3 }],
    hungerMul: 0.7,
    ability: { id: 'sprint', name: 'Lightning Run', emoji: '⚡', cd: 25, desc: '8 seconds of double speed.' },
  },
  healer: {
    name: 'Healer', emoji: '💚', cost: 150, color: '#69f0ae', hp: 110, speed: 1.05, regen: 0.8, healMul: 1.5,
    desc: 'Slowly heals by itself. Bandages and med kits heal 50% more. Crafts med kits cheaper.',
    start: [{ id: 'mp5', n: 1 }, { id: 'pistolAmmo', n: 60 }, { id: 'knife', n: 1 }, { id: 'bandage', n: 5 }, { id: 'medkit', n: 1 }, { id: 'herbs', n: 4 }, { id: 'cloth', n: 4 }],
    ability: { id: 'heal', name: 'Healing Aura', emoji: '💚', cd: 30, desc: 'Heal 50 HP right now.' },
  },
  ninja: {
    name: 'Ninja', emoji: '🥷', cost: 250, color: '#b388ff', hp: 95, speed: 1.2, doubleJump: true,
    desc: 'Double jump! Starts with poison darts and a katana. Crafts more darts.',
    start: [{ id: 'katana', n: 1 }, { id: 'poisonDart', n: 16 }, { id: 'glock', n: 1 }, { id: 'pistolAmmo', n: 34 }, { id: 'bandage', n: 3 }],
    ability: { id: 'smoke', name: 'Smoke Bomb', emoji: '💨', cd: 22, desc: 'Monsters lose you for 5 seconds.' },
  },
  builder: {
    name: 'Builder', emoji: '🔨', cost: 350, color: '#ffb74d', hp: 115, speed: 1.0,
    desc: 'Turns scrap from chests into walls, turrets and armour.',
    start: [{ id: 'pump', n: 1 }, { id: 'shells', n: 16 }, { id: 'sledgehammer', n: 1 }, { id: 'scrap', n: 20 }, { id: 'wood', n: 8 }, { id: 'barricade', n: 2 }, { id: 'bandage', n: 2 }],
    lootMul: 1.2,
    ability: { id: 'wall', name: 'Instant Wall', emoji: '🧱', cd: 18, desc: 'Build an ice-brick wall in front of you (free).' },
  },
  gunsmith: {
    name: 'Gunsmith', emoji: '🔧', cost: 450, color: '#80cbc4', hp: 105, speed: 1.05, reloadMul: 0.6, ammoMul: 1.5,
    desc: 'Reloads 40% faster and finds 50% more ammo. Starts with an M4A1.',
    start: [{ id: 'm4a1', n: 1 }, { id: 'lightAmmo', n: 90 }, { id: 'redDot', n: 1 }, { id: 'crowbar', n: 1 }, { id: 'bandage', n: 3 }],
    ability: { id: 'overclock', name: 'Overclock', emoji: '🔥', cd: 30, desc: '8 seconds: shoot 50% faster with double damage.' },
  },
  boulder: {
    name: 'Snowy Boulder', emoji: '🪨', cost: 600, color: '#cfd8dc', hp: 140, speed: 0.95,
    desc: 'Throws a giant snow boulder that bounces 3 times before melting.',
    start: [{ id: 'doubleBarrel', n: 1 }, { id: 'shells', n: 14 }, { id: 'bat', n: 1 }, { id: 'bandage', n: 3 }],
    ability: { id: 'boulder', name: 'Snow Boulder', emoji: '🪨', cd: 9, desc: 'Throw a boulder: bounces 3 times, low damage each hit but hits LOTS of monsters.' },
  },
  golem: {
    name: 'Armoured Golem', emoji: '🗿', cost: 750, color: '#8d6e63', hp: 220, speed: 0.85, armour: 0.25,
    desc: 'Huge health and thick armour, but slow.',
    start: [{ id: 'akm', n: 1 }, { id: 'rifleAmmo', n: 60 }, { id: 'fireAxe', n: 1 }, { id: 'scrapVest', n: 1 }, { id: 'scrapHelmet', n: 1 }, { id: 'bandage', n: 3 }],
    ability: { id: 'stomp', name: 'Ground Stomp', emoji: '💥', cd: 14, desc: 'Stomp! Knocks back and hurts monsters around you.' },
  },
  necro: {
    name: 'Necronemesis', emoji: '💀', cost: 1000, color: '#9575cd', hp: 100, speed: 1.05,
    desc: 'Beaten monsters give you souls. Spend 4 souls to summon spirit wolves that fight for you.',
    start: [{ id: 'bizon', n: 1 }, { id: 'pistolAmmo', n: 70 }, { id: 'icePick', n: 1 }, { id: 'bandage', n: 3 }],
    ability: { id: 'summon', name: 'Summon Spirits', emoji: '👻', cd: 6, souls: 4, desc: 'Uses 4 souls: 2 spirit wolves fight for 25 seconds.' },
  },
  flamethrower: {
    name: 'Flamethrower', emoji: '🔥', cost: 1400, color: '#ff7043', hp: 130, speed: 1.0,
    desc: 'THE BEST CLASS. Melts ice monsters with fire, but the tank takes a long time to reload.',
    start: [{ id: 'flamethrower', n: 1 }, { id: 'fuel', n: 240 }, { id: 'glock', n: 1 }, { id: 'pistolAmmo', n: 34 }, { id: 'bandage', n: 3 }],
    ability: { id: 'inferno', name: 'Inferno Ring', emoji: '🌋', cd: 20, desc: 'A ring of fire bursts out and melts everything close.' },
  },
};
export const BUNKER_CLASS_ORDER = ['starter', 'speedy', 'healer', 'ninja', 'builder', 'gunsmith', 'boulder', 'golem', 'necro', 'flamethrower'];
