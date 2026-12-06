// 🧊 Snowy Bunker 冰怪（Issue #33，小朋友：「tons of ice monsters that has abilities (no zombies) armoured ice golems ice wizards,
//   frostbites, ice skeletons and more … when you kill monsters it drops ice balls on how strong it is (40 kinds of monsters)」）
// 34 隻普通 + 6 隻 Mini-boss = 40 種；2026-12-06 加 ⛄ Evil Snowman + 😈 Krampus + 🤖 Festive Scientist Machine = 43 種（2 隻 Mini-boss 係 🧬 Icy Mutant）。模型：src/bunker/monsterModels.js（family 揀樣）；AI：src/bunker/monsters.js
//
// 欄位：
//   family：模型（golem／wizard／frostbite／skeleton／wolf／yeti／wraith／spider／elemental／knight）
//   tier：1–5（越大越勁；越遠 / 越難先出），boss：true = Mini-boss
//   hp、speed（米／秒）、damage（一下扣幾多，玩家 100 HP）、reach（近戰幾遠）、iceBalls（打死跌幾多 ❄️）
//   size（模型大細）、tint（主色）、glow（眼／核心發光色）
//   abilities：見 monsters.js 檔頭；ranged：{ proj, every, range, speed }；pack：一齊出幾多隻 [min, max]
//   weight：同 tier 入面出現機會
//   level 加成（monsters.js）：hp × (1 + 0.35 × (level − 1))、damage × (1 + 0.2 × (level − 1))、iceBalls × (1 + 0.3 × (level − 1))

export const ICE_MONSTER_LIST = [
  // ---------- 🦷 Frostbite（細、快、咬 = 慢落嚟） ----------
  { id: 'frostbite', name: 'Frostbite', family: 'frostbite', tier: 1, hp: 40, speed: 6.2, damage: 6, reach: 1.4, iceBalls: 1, size: 0.8, tint: 0x9fe6ff, glow: 0x00e5ff, abilities: ['biteSlow'], pack: [2, 4], weight: 10, desc: 'Tiny and fast. Its bite makes you slow.' },
  { id: 'rimebite', name: 'Rimebite', family: 'frostbite', tier: 2, hp: 70, speed: 6.6, damage: 9, reach: 1.5, iceBalls: 3, size: 0.95, tint: 0x7fc8ff, glow: 0x40c4ff, abilities: ['biteSlow', 'leap'], pack: [2, 3], weight: 8, desc: 'Leaps at you from far away. Watch the red circle!' },
  { id: 'frostBomb', name: 'Frost Bomb', family: 'frostbite', tier: 2, hp: 45, speed: 7.2, damage: 28, reach: 2.4, iceBalls: 2, size: 0.9, tint: 0xc7f0ff, glow: 0xff5252, abilities: ['explode'], pack: [1, 2], weight: 6, desc: 'Runs at you and EXPLODES. Shoot it before it gets close!' },
  { id: 'frostbiteAlpha', name: 'Frostbite Alpha', family: 'frostbite', tier: 3, hp: 160, speed: 6.4, damage: 16, reach: 1.8, iceBalls: 5, size: 1.35, tint: 0x5ab3ff, glow: 0xe040fb, abilities: ['biteSlow', 'leap', 'summon'], summon: 'frostbite', pack: [1, 1], weight: 5, desc: 'The pack leader. Calls more Frostbites.' },

  // ---------- 💀 Ice Skeleton ----------
  { id: 'iceSkeleton', name: 'Ice Skeleton', family: 'skeleton', tier: 1, hp: 55, speed: 4.2, damage: 8, reach: 1.9, iceBalls: 1, size: 1.0, tint: 0xe3f6ff, glow: 0x40c4ff, weapon: 'sword', abilities: ['melee'], pack: [1, 3], weight: 10, desc: 'Rattly bones made of ice, with an icicle sword.' },
  { id: 'skeletonArcher', name: 'Skeleton Archer', family: 'skeleton', tier: 2, hp: 55, speed: 3.8, damage: 10, reach: 1.8, iceBalls: 3, size: 1.0, tint: 0xd6efff, glow: 0x00e5ff, weapon: 'bow', abilities: ['ranged'], ranged: { proj: 'arrow', every: 2.2, range: 34, speed: 34 }, pack: [1, 2], weight: 8, desc: 'Shoots ice arrows from far away. Hide behind walls!' },
  { id: 'skeletonGuard', name: 'Skeleton Guard', family: 'skeleton', tier: 2, hp: 95, speed: 3.6, damage: 12, reach: 2.0, iceBalls: 3, size: 1.05, tint: 0xcfe8f7, glow: 0x40c4ff, weapon: 'sword', abilities: ['melee', 'shield'], pack: [1, 2], weight: 7, desc: 'Its ice shield blocks bullets from the front. Hit the head or go around!' },
  { id: 'frostReaver', name: 'Frost Reaver', family: 'skeleton', tier: 3, hp: 150, speed: 5.0, damage: 18, reach: 2.1, iceBalls: 5, size: 1.15, tint: 0xa7d8ff, glow: 0x2979ff, weapon: 'dual', abilities: ['melee', 'charge'], pack: [1, 1], weight: 6, desc: 'Two blades and a fast dash. Jump out of the blue line!' },
  { id: 'boneCaptain', name: 'Bone Frost Captain', family: 'skeleton', tier: 4, hp: 280, speed: 4.0, damage: 22, reach: 2.2, iceBalls: 8, size: 1.3, tint: 0xbfe3ff, glow: 0xffd740, weapon: 'sword', abilities: ['melee', 'shield', 'summon'], summon: 'iceSkeleton', pack: [1, 1], weight: 5, desc: 'Leads the skeletons and calls more of them.' },

  // ---------- 🧙 Ice Wizard ----------
  { id: 'iceWizard', name: 'Ice Wizard', family: 'wizard', tier: 2, hp: 80, speed: 3.6, damage: 12, reach: 1.6, iceBalls: 4, size: 1.05, tint: 0x1e88e5, glow: 0x18ffff, abilities: ['ranged', 'teleport'], ranged: { proj: 'bolt', every: 2.0, range: 30, speed: 20, slow: [1.5, 0.7] }, pack: [1, 1], weight: 8, desc: 'Teleports around and throws freezing bolts.' },
  { id: 'cryomancer', name: 'Cryomancer', family: 'wizard', tier: 3, hp: 120, speed: 3.6, damage: 12, reach: 1.6, iceBalls: 5, size: 1.1, tint: 0x26a69a, glow: 0x64ffda, abilities: ['ranged', 'heal'], ranged: { proj: 'bolt', every: 2.4, range: 28, speed: 20 }, pack: [1, 1], weight: 6, desc: 'Heals other monsters with a green beam. Take it out first!' },
  { id: 'blizzardSorcerer', name: 'Blizzard Sorcerer', family: 'wizard', tier: 4, hp: 200, speed: 3.6, damage: 16, reach: 1.6, iceBalls: 8, size: 1.2, tint: 0x3949ab, glow: 0x8c9eff, abilities: ['volley', 'icepatch', 'teleport'], ranged: { proj: 'bolt', every: 2.6, range: 32, speed: 22, slow: [1.5, 0.7] }, pack: [1, 1], weight: 5, desc: 'Fires 3 bolts at once and freezes the ground under you.' },
  { id: 'frostWarlock', name: 'Frost Warlock', family: 'wizard', tier: 5, hp: 320, speed: 3.8, damage: 22, reach: 1.6, iceBalls: 12, size: 1.3, tint: 0x4a148c, glow: 0xea80fc, abilities: ['volley', 'summon', 'teleport', 'hail'], summon: 'skeletonArcher', ranged: { proj: 'bolt', every: 2.2, range: 34, speed: 24, slow: [2, 0.6] }, pack: [1, 1], weight: 5, desc: 'The strongest wizard: hail, bolts and skeleton archers.' },

  // ---------- 🗿 Ice Golem ----------
  { id: 'iceGolem', name: 'Ice Golem', family: 'golem', tier: 2, hp: 200, speed: 2.8, damage: 18, reach: 2.6, iceBalls: 4, size: 1.35, tint: 0x9ad7f5, glow: 0x00e5ff, abilities: ['melee', 'slam'], slamR: 4.5, pack: [1, 1], weight: 7, desc: 'Big and slow. Its ground slam hits everything around it.' },
  { id: 'armouredGolem', name: 'Armoured Ice Golem', family: 'golem', tier: 3, hp: 320, speed: 2.7, damage: 22, reach: 2.8, iceBalls: 6, size: 1.5, tint: 0x8fc3e0, glow: 0xff9100, armour: true, abilities: ['melee', 'slam', 'shield'], slamR: 5, pack: [1, 1], weight: 6, desc: 'Covered in steel plates. Shoot its glowing back or its head!' },
  { id: 'glacierColossus', name: 'Glacier Colossus', family: 'golem', tier: 5, hp: 600, speed: 2.6, damage: 34, reach: 3.4, iceBalls: 12, size: 2.0, tint: 0x6fb6e8, glow: 0x18ffff, armour: true, crystals: true, abilities: ['melee', 'slam', 'leap'], slamR: 6.5, pack: [1, 1], weight: 5, desc: 'A walking glacier. Its jump shakes the whole street.' },

  // ---------- 🐺 Snow Wolf ----------
  { id: 'snowWolf', name: 'Snow Wolf', family: 'wolf', tier: 1, hp: 50, speed: 7.0, damage: 7, reach: 1.7, iceBalls: 1, size: 1.0, tint: 0xf1f8ff, glow: 0x40c4ff, abilities: ['melee'], pack: [2, 4], weight: 9, desc: 'Hunts in packs. Very fast!' },
  { id: 'direwolf', name: 'Ice Direwolf', family: 'wolf', tier: 3, hp: 170, speed: 7.2, damage: 18, reach: 2.0, iceBalls: 5, size: 1.4, tint: 0x90caf9, glow: 0xff1744, abilities: ['biteSlow', 'charge'], pack: [1, 2], weight: 6, desc: 'Charges in a straight line. Jump to the side!' },
  { id: 'auroraWolf', name: 'Aurora Wolf', family: 'wolf', tier: 4, hp: 220, speed: 7.6, damage: 22, reach: 2.0, iceBalls: 8, size: 1.35, tint: 0xb2ffda, glow: 0x69f0ae, aurora: true, abilities: ['biteSlow', 'charge', 'invis'], pack: [1, 2], weight: 5, desc: 'Glows like the northern lights... when you can see it.' },

  // ---------- 🦍 Yeti ----------
  { id: 'yetiBrute', name: 'Yeti Brute', family: 'yeti', tier: 3, hp: 300, speed: 4.4, damage: 22, reach: 2.6, iceBalls: 6, size: 1.45, tint: 0xf5f9ff, glow: 0x40c4ff, abilities: ['melee', 'slam', 'leap'], slamR: 4.5, pack: [1, 1], weight: 6, desc: 'Leaps onto you and smashes the ground.' },
  { id: 'frostYeti', name: 'Frost Yeti', family: 'yeti', tier: 4, hp: 380, speed: 4.2, damage: 26, reach: 2.8, iceBalls: 8, size: 1.6, tint: 0xdcefff, glow: 0x2979ff, abilities: ['melee', 'ranged', 'leap'], ranged: { proj: 'snowball', every: 3, range: 32, speed: 22, slow: [1.5, 0.6] }, pack: [1, 1], weight: 5, desc: 'Throws huge snowballs that slow you.' },

  // ---------- 👻 Frost Wraith（飄、穿牆） ----------
  { id: 'frostWraith', name: 'Frost Wraith', family: 'wraith', tier: 2, hp: 60, speed: 4.6, damage: 10, reach: 1.7, iceBalls: 3, size: 1.0, tint: 0xb3e5fc, glow: 0x18ffff, abilities: ['melee', 'phase', 'frostTouch'], pack: [1, 2], weight: 7, desc: 'Floats through walls. Its touch is freezing cold.' },
  { id: 'shadowRime', name: 'Shadow Rime', family: 'wraith', tier: 4, hp: 170, speed: 5.4, damage: 20, reach: 1.9, iceBalls: 8, size: 1.2, tint: 0x546e7a, glow: 0x00e5ff, dark: true, abilities: ['melee', 'phase', 'invis', 'frostTouch'], pack: [1, 1], weight: 5, desc: 'Invisible until it is right next to you.' },

  // ---------- 🕷️ Icicle Spider ----------
  { id: 'icicleSpider', name: 'Icicle Spider', family: 'spider', tier: 2, hp: 70, speed: 5.4, damage: 9, reach: 1.7, iceBalls: 3, size: 1.0, tint: 0x81d4fa, glow: 0x00e5ff, abilities: ['melee', 'ranged'], ranged: { proj: 'web', every: 3.5, range: 22, speed: 16, slow: [2.5, 0.45] }, pack: [1, 3], weight: 7, desc: 'Shoots sticky ice webs that make you super slow.' },
  { id: 'crystalWidow', name: 'Crystal Widow', family: 'spider', tier: 3, hp: 150, speed: 5.6, damage: 16, reach: 2.0, iceBalls: 5, size: 1.4, tint: 0x4fc3f7, glow: 0xe040fb, crystals: true, abilities: ['melee', 'ranged', 'leap'], ranged: { proj: 'web', every: 3.5, range: 24, speed: 18, slow: [2.5, 0.45] }, pack: [1, 1], weight: 6, desc: 'Leaps onto you and shoots webs.' },

  // ---------- 🌨️ Elemental（飄住，碎冰圍住個核心） ----------
  { id: 'blizzardElemental', name: 'Blizzard Elemental', family: 'elemental', tier: 3, hp: 140, speed: 3.6, damage: 12, reach: 1.6, iceBalls: 5, size: 1.25, tint: 0xb3e5fc, glow: 0x18ffff, abilities: ['ranged', 'icepatch'], ranged: { proj: 'bolt', every: 2.6, range: 28, speed: 20, slow: [1.2, 0.7] }, pack: [1, 1], weight: 6, desc: 'Freezes the ground. Do not stand in the blue!' },
  { id: 'hailstorm', name: 'Hailstorm Elemental', family: 'elemental', tier: 4, hp: 220, speed: 3.8, damage: 20, reach: 1.6, iceBalls: 8, size: 1.45, tint: 0x90a4ae, glow: 0xffffff, abilities: ['ranged', 'hail'], ranged: { proj: 'bolt', every: 2.4, range: 30, speed: 22 }, pack: [1, 1], weight: 5, desc: 'Rains icicles from the sky. Keep moving!' },

  // ---------- 🛡️ Crystal Knight ----------
  { id: 'crystalKnight', name: 'Crystal Knight', family: 'knight', tier: 3, hp: 240, speed: 4.0, damage: 20, reach: 2.4, iceBalls: 6, size: 1.25, tint: 0x80deea, glow: 0x18ffff, abilities: ['melee', 'shield', 'charge'], pack: [1, 1], weight: 6, desc: 'Big ice shield and a charge attack.' },
  { id: 'frostPaladin', name: 'Frost Paladin', family: 'knight', tier: 5, hp: 420, speed: 4.0, damage: 28, reach: 2.6, iceBalls: 12, size: 1.45, tint: 0xfff59d, glow: 0xffd740, abilities: ['melee', 'shield', 'heal', 'slam'], slamR: 5, pack: [1, 1], weight: 5, desc: 'A golden ice knight that heals its friends.' },

  // ---------- 🧬 Icy Mutant（小朋友 2026-12-05 加：冰封變異生物；冇血，打散 = 碎冰） ----------
  { id: 'sporeCrawler', name: 'Spore-Ice Crawler', family: 'mutant', tier: 2, hp: 70, speed: 5.8, damage: 9, reach: 1.6, iceBalls: 3, size: 0.9, tint: 0x80cbc4, glow: 0x76ff03, crawler: true, abilities: ['biteSlow', 'leap', 'deathpatch'], pack: [2, 3], weight: 7, desc: 'Crawls low and leaves freezing ice spores when it breaks.' },
  { id: 'cryoSpitter', name: 'Cryo Mutant Spitter', family: 'mutant', tier: 2, hp: 75, speed: 3.8, damage: 10, reach: 1.7, iceBalls: 3, size: 1.0, tint: 0x4db6ac, glow: 0xc6ff00, sac: true, abilities: ['ranged'], ranged: { proj: 'glob', every: 2.8, range: 26, speed: 17, slow: [1.5, 0.6] }, pack: [1, 2], weight: 7, desc: 'Spits icy goo that freezes the ground.' },
  { id: 'twinHead', name: 'Twin-Head Frostbeast', family: 'mutant', tier: 3, hp: 210, speed: 4.4, damage: 18, reach: 2.2, iceBalls: 5, size: 1.25, tint: 0x5c9ead, glow: 0x18ffff, twinHead: true, abilities: ['melee', 'volley'], ranged: { proj: 'bolt', every: 3, range: 28, speed: 20, slow: [1.2, 0.7] }, pack: [1, 1], weight: 6, desc: 'Two heads, two ice bolts at once.' },
  { id: 'mutantBrute', name: 'Mutant Frost Brute', family: 'mutant', tier: 3, hp: 300, speed: 4.2, damage: 24, reach: 2.8, iceBalls: 6, size: 1.4, tint: 0x6fa8b8, glow: 0x00e5ff, bigArm: true, abilities: ['melee', 'slam', 'charge'], slamR: 5, pack: [1, 1], weight: 6, desc: 'One giant ice-crystal arm. Do not get punched!' },
  { id: 'shardback', name: 'Shardback Mutant', family: 'mutant', tier: 4, hp: 300, speed: 4.6, damage: 24, reach: 2.4, iceBalls: 8, size: 1.35, tint: 0x4f7f9c, glow: 0xe040fb, shardback: true, abilities: ['melee', 'charge', 'quills', 'shardburst'], pack: [1, 1], weight: 5, desc: 'Shoots the crystal spikes on its back in every direction.' },

  // ---------- ⛄ Evil Snowman（2026-12-06：Scientist 起嘅雪人，Krampus／Scientist Machine 會叫出嚟，城市都會見到） ----------
  { id: 'evilSnowman', name: 'Evil Snowman', family: 'snowman', tier: 2, hp: 85, speed: 3.6, damage: 10, reach: 1.7, iceBalls: 3, size: 1.0, tint: 0xf4f8fc, glow: 0xff1744, abilities: ['melee', 'ranged', 'deathpatch'], ranged: { proj: 'snowball', every: 2.6, range: 26, speed: 20, slow: [1.2, 0.7] }, pack: [1, 3], weight: 6, desc: 'Built by the Scientist. Red eyes, throws snowballs.' },

  // ---------- 👑 MINI-BOSSES ----------
  { id: 'glacialAbomination', name: 'Glacial Abomination', family: 'mutant', boss: true, tier: 3, hp: 1500, speed: 4.4, damage: 30, reach: 3.6, iceBalls: 45, size: 2.4, tint: 0x5f9fb0, glow: 0x76ff03, bigArm: true, twinHead: true, crown: true, abilities: ['melee', 'slam', 'charge', 'summon', 'ranged'], slamR: 7, summon: 'sporeCrawler', ranged: { proj: 'glob', every: 4, range: 32, speed: 18, slow: [2, 0.55] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: a giant two-headed ice mutant.' },
  { id: 'cryoOverlord', name: 'Cryo Mutant Overlord', family: 'mutant', boss: true, tier: 5, hp: 3000, speed: 4.4, damage: 36, reach: 3.4, iceBalls: 100, size: 2.5, tint: 0x3d6f8a, glow: 0xea80fc, bigArm: true, bothArms: true, shardback: true, crown: true, abilities: ['melee', 'slam', 'volley', 'quills', 'summon', 'scream'], slamR: 7, summon: 'cryoSpitter', ranged: { proj: 'glob', every: 2.4, range: 36, speed: 22, slow: [2, 0.55] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the king of the ice mutants.' },
  { id: 'broodQueen', name: 'Brood Queen', family: 'spider', boss: true, tier: 3, hp: 1200, speed: 5.0, damage: 26, reach: 3.0, iceBalls: 45, size: 2.6, tint: 0x4dd0e1, glow: 0xe040fb, crystals: true, crown: true, abilities: ['melee', 'ranged', 'leap', 'summon'], summon: 'icicleSpider', ranged: { proj: 'web', every: 3, range: 30, speed: 18, slow: [3, 0.4] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the mother of all ice spiders.' },
  { id: 'frostTitan', name: 'Frost Titan', family: 'golem', boss: true, tier: 4, hp: 2400, speed: 2.8, damage: 40, reach: 4.4, iceBalls: 70, size: 3.0, tint: 0x81d4fa, glow: 0xff3d00, armour: true, crystals: true, crown: true, abilities: ['melee', 'slam', 'ranged', 'shardburst', 'leap'], slamR: 8, ranged: { proj: 'boulder', every: 3.5, range: 40, speed: 20 }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: a golem as big as a house.' },
  { id: 'archmageGlacius', name: 'Archmage Glacius', family: 'wizard', boss: true, tier: 4, hp: 1800, speed: 3.8, damage: 30, reach: 2, iceBalls: 70, size: 2.2, tint: 0x0d47a1, glow: 0x18ffff, crown: true, abilities: ['volley', 'teleport', 'hail', 'icepatch', 'summon'], summon: 'iceWizard', ranged: { proj: 'bolt', every: 1.6, range: 40, speed: 26, slow: [1.5, 0.6] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the master of ice magic.' },
  // 😈 2026-12-06 Issue #33 小朋友：「add more monsters like krampus himself or a festive scientist machine」
  { id: 'krampus', name: 'KRAMPUS', family: 'krampus', boss: true, tier: 3, hp: 1700, speed: 5.0, damage: 30, reach: 3.0, iceBalls: 60, size: 1.5, tint: 0xc62828, glow: 0xffd600, abilities: ['melee', 'charge', 'summon', 'scream', 'ranged'], summon: 'evilSnowman', ranged: { proj: 'snowball', every: 3, range: 34, speed: 24, slow: [1.5, 0.6] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the Scientist\'s new villain! Charges at you, screams, and calls Evil Snowmen.' },
  { id: 'scientistMachine', name: 'Festive Scientist Machine', family: 'mech', boss: true, tier: 4, hp: 2600, speed: 2.9, damage: 34, reach: 3.4, iceBalls: 80, size: 1.5, tint: 0x6d7b86, glow: 0x76ff03, abilities: ['melee', 'slam', 'volley', 'hail', 'icepatch', 'summon'], slamR: 7, summon: 'evilSnowman', ranged: { proj: 'bolt', every: 2.2, range: 40, speed: 26, slow: [1.5, 0.6] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the Mutated Scientist in a giant Christmas mech with a candy-cane cannon!' },
  { id: 'frozenLich', name: 'The Frozen Lich', family: 'skeleton', boss: true, tier: 5, hp: 3200, speed: 4.2, damage: 38, reach: 3.2, iceBalls: 100, size: 2.5, tint: 0xb2ebf2, glow: 0x76ff03, weapon: 'staff', crown: true, abilities: ['melee', 'volley', 'summon', 'hail', 'scream', 'teleport'], summon: 'frostReaver', ranged: { proj: 'bolt', every: 2, range: 40, speed: 26, slow: [2, 0.55] }, pack: [1, 1], weight: 1, desc: 'MINI-BOSS: the ice king of the frozen city. Very rare!' },
];

export const ICE_MONSTERS = Object.fromEntries(ICE_MONSTER_LIST.map((m) => [m.id, m]));

// 每個難度：一開始最高 tier、去到終點最高 tier、level（血／傷害）由幾多去到幾多
// 2026-12-06 Issue #33 小朋友：「bunker games too lagyy + kinda too hard」→ 易啲（尤其 Easy），Hard 照樣難。
//   🎚️ 想調難度就改呢度（冰怪）同 src/bunker/shape.js 嘅 RUN_MODES（玩家血、肚餓、開局多送啲嘢）
//   density：每個出怪位有幾大機會出（以前 easy 0.55 / medium 0.8 / hard 1.0）
//   maxActive：同一時間最多幾多隻（Boss 唔計；以前全部 40）→ 少啲 = 易啲 + 冇咁卡
//   damageMul：冰怪打你 × 幾多；hpMul：冰怪血 × 幾多
//   attackRate：冰怪出招快慢（1 = 原本；0.75 = 每招之間等耐 33%）
//   aggroMul：幾遠會見到你（以前全部 30 米 × 1）
export const MONSTER_MODE_RULES = {
  easy: { tier0: 1, tier1: 3, boss: [3], level0: 1, level1: 1.9, density: 0.4, maxActive: 22, damageMul: 0.6, hpMul: 0.85, attackRate: 0.7, aggroMul: 0.75 },
  medium: { tier0: 2, tier1: 4, boss: [3, 4], level0: 1.1, level1: 2.9, density: 0.65, maxActive: 30, damageMul: 0.8, hpMul: 0.95, attackRate: 0.85, aggroMul: 0.9 },
  hard: { tier0: 2, tier1: 5, boss: [3, 4, 5], level0: 1.5, level1: 4.6, density: 0.9, maxActive: 36, damageMul: 1.0, hpMul: 1.0, attackRate: 1.0, aggroMul: 1.0 },
};
export const MONSTER_MAX_ACTIVE = 40; // 冇講 maxActive 嘅難度用呢個（Boss 唔計）
