// 🐉 Issue #41「Dragon update」第 2 部分：4 個原創聖誕生態區（純資料，冇 THREE）
// 小朋友要 4 個聖誕生態區 + 冰龍 Boss 戰。全部名、寵物、Boss、變異都係我哋自己諗（唔抄其他遊戲）。
// 故事：😈 Krampus 用冰咒困住咗 🎅 Santa 嘅老朋友 —— 冰龍 Glacius，仲派咗 3 個搗蛋鬼守住其他 3 區。
//
// 位置：好遠嘅東北面（x ≈ 1200, z ≈ -1200），喺主 scene；入口 = 😈 Krampus' Dimension Snowy Village 嘅 ❄️ Frostway Portal
// （Issue #41 v2：Hub／Christmas Hall 嗰道門拆咗；Dimension 嗰道門 → 出場動畫 → 傳送嚟呢度；大道西頭道門 → 返 Snowy Village）
//
//              ┌── 🪖 TOYWORKS ──┐ ┌── 🍭 GUMDROP ──┐        北（-z）
//              │   Biome 11     │ │   Biome 12     │
//              └──────┐閘┌──────┘ └──────┐閘┌──────┘
//   🌀 返村    ═══════ ❄️ FROSTWAY CROSSING（大道，中間大雪球）═══════
//              ┌──────┘閘└──────┐ ┌──────┘閘└──────┐
//              │ 🏡 HEARTHGLOW  │ │ 🏰 FROSTSPIRE  │
//              │   Biome 13     │ │ Biome 14 🐉    │        南（+z）
//              └────────────────┘ └────────────────┘
//
// 地圖號碼（BIOMES、BOSSES、障礙物）= 10、11、12、13；寵物號碼（animal.biome、錢、繁殖時間）= 13、14、15、16
// （寵物 7–9 係 🎃 Halloween、10 Tundra、11 Godfall、12 Starfall）

// 🐉 Issue #41 v3（小朋友：「the monsters and the pets there should be bigger size as base」）：Frostway 寵物（野生 + 孵出嚟）大幾倍
export const XMAS_PET_SIZE = 1.8;
export const XMAS_MONSTER_SIZE = 1.8; // 👹 Hexed monsters 大幾倍
export const XMAS_MAP = [10, 11, 12, 13]; // Toyworks、Gumdrop、Hearthglow、Frostspire（地圖號碼）
export const XMAS_PET = [13, 14, 15, 16]; // 同一次序（寵物號碼）
export const TOYWORKS = 10, GUMDROP = 11, HEARTHGLOW = 12, FROSTSPIRE = 13;

export const XW = { cx: 1200, cz: -1290 }; // 成個世界中心
// 🔧 Issue #41 v3（小朋友 2026-12-20：「make the biomes like the rest only | | shape not a square inside with squares」）：
//   好似主遊戲啲生態區咁：一條直通道（同 BIOME_HALF_W 26／BIOME_LENGTH 86 一樣），4 區一個接一個向北（-z）排，龍喺最尾。
//   到達 = 南面一個細廣場（❄️ Frostway Crossing：返村嘅門、Crate、進度牌），望住第 1 區嘅閘（其他區俾牆遮住，入到先見到）
//
//        🏰 Biome 14（最尾：🐉 冰龍戰場）   z -1390 … -1476
//        🏡 Biome 13（西牆 ⛏️ 礦洞）        z -1304 … -1390
//        🍭 Biome 12                       z -1218 … -1304
//        🪖 Biome 11                       z -1132 … -1218
//        ❄️ 廣場（🌀 返村門喺南面）           z -1100 … -1132
export const ZONE_HALF = 26; // 每區一半闊（同主遊戲 BIOME_HALF_W）
export const ZONE_DEPTH = 86; // 閘口行到最尾（同主遊戲 BIOME_LENGTH）
const CX = 1200;
const Z0 = -1132; // 第 1 區閘口（廣場北邊）
// ❄️ Frostway Crossing：到達廣場
export const FROSTWAY = { minX: CX - 24, maxX: CX + 24, minZ: Z0, maxZ: Z0 + 32 };
export const FROSTWAY_NAME = '❄️ Frostway Crossing';
// 4 個生態區：全部 north = true（閘喺 maxZ = 南邊，Boss 守喺 minZ 嗰頭）
const zr = (i) => ({ minX: CX - ZONE_HALF, maxX: CX + ZONE_HALF, minZ: Z0 - (i + 1) * ZONE_DEPTH, maxZ: Z0 - i * ZONE_DEPTH });
const gt = (i) => ({ x: CX, z: Z0 - i * ZONE_DEPTH, halfW: 5 });
export const XMAS_ZONES = [
  { map: TOYWORKS, pet: 13, key: 'toy', north: true, rect: zr(0), gate: gt(0) },
  { map: GUMDROP, pet: 14, key: 'candy', north: true, rect: zr(1), gate: gt(1) },
  { map: HEARTHGLOW, pet: 15, key: 'hamlet', north: true, rect: zr(2), gate: gt(2) },
  { map: FROSTSPIRE, pet: 16, key: 'citadel', north: true, rect: zr(3), gate: gt(3) },
];
export const zoneOfMap = (b) => XMAS_ZONES.find((z) => z.map === b) || null;
export const zoneOfPet = (b) => XMAS_ZONES.find((z) => z.pet === b) || null;
export const isXmasMap = (b) => b >= 10 && b <= 13;
export const isXmasPet = (b) => b >= 13 && b <= 16;
export const GATE_BEAM_Y = 9.5; // 閘門橫樑頂（Boss 牌企喺上面）
// 每區入面：兩邊 SIDE_STRIP 米係主題圍邊，中間 |lx| < MID 留空俾動物、巢、障礙物、怪物
export const SIDE_STRIP = 6;
export const MID = ZONE_HALF - SIDE_STRIP; // 20
// 從閘口量入去幾多米 → 世界 z
export const zoneZ = (zone, depth) => (zone.north ? zone.rect.maxZ - depth : zone.rect.minZ + depth);
// Boss 屋企：最尾嗰頭（閘口入去 74 米）；🐉 Frostspire：龍嘅圓形戰場中心（閘口入去 64 米，半徑 18）
export const BOSS_DEPTH = 74;
export const DRAGON_ARENA = { x: CX, z: zoneZ(XMAS_ZONES[3], 64), r: 18 };
export const CURSE_PILLAR = { x: CX, z: zoneZ(XMAS_ZONES[3], 40) }; // 😈 Krampus 冰咒水晶柱（撳 E 開戰）
// 🪹 野生動物嘅巢（本地：lx 左右、d 由閘口入去）：每區 6 個
export const NEST_SPOTS = [
  { lx: -13, d: 18 }, { lx: 12, d: 26 }, { lx: -4, d: 36 }, { lx: 14, d: 46 }, { lx: -14, d: 54 }, { lx: 3, d: 62 },
];
export const nestWorld = (zone, n) => ({ x: zone.gate.x + (zone.north ? n.lx : -n.lx), z: zoneZ(zone, n.d) });
// 🌀 Frostway Gate（廣場南面，門面向北）：返 😈 Krampus' Dimension 嘅 Snowy Village；抱住動物行入去 = 救援成功
export const RETURN_PORTAL = { x: CX, z: Z0 + 29 };
export const XMAS_ARRIVE = { x: CX, z: Z0 + 18, rotY: 0 }; // 望北（第 1 區閘口）
export const SNOWGLOBE_CENTER = { x: CX - 17, z: Z0 + 23, r: 4.2 }; // 廣場西南角嘅雪球（裝飾 + 變異展示）
export const SAFE_R = 14; // 返村傳送門附近：Boss 唔入（安全區）

const inR = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
// 喺呢個世界入面（包埋圍牆外少少）
export const inXmasWorld = (x, z) => x > 1140 && x < 1260 && z > -1490 && z < -1092;
export const xmasZoneAt = (x, z) => XMAS_ZONES.find((zn) => inR(zn.rect, x, z)) || null;
export const inFrostway = (x, z) => inR(FROSTWAY, x, z);
// ⛏️ Rimehollow Mine（Hearthglow Hamlet 下面）：3 層，每層一個圓形大洞，擺喺好遠嘅北面（傳送去）
export const MINE_ROOMS = [{ x: 1100, z: -1700, r: 40 }, { x: 1200, z: -1700, r: 40 }, { x: 1300, z: -1700, r: 40 }]; // v3：大好多（以前 r 24）
export const MINE_NAME = '⛏️ Rimehollow Mine';
export const inXmasMine = (x, z) => z < -1652 && z > -1748 && x > 1052 && x < 1348;
export const mineFloorAt = (x) => (x < 1150 ? 0 : x < 1250 ? 1 : 2);

// ---- 4 個生態區嘅名（加落 BIOMES）----
export const XMAS_BIOME_INFO = [
  { name: 'Biome 11 - Clockwork Toyworks', short: 'Clockwork Toyworks', floor: 0xd9c7a3, emoji: '🪖', color: '#ef5350' },
  { name: 'Biome 12 - Gumdrop Grove', short: 'Gumdrop Grove', floor: 0xf8bbd0, emoji: '🍭', color: '#f06292' },
  { name: 'Biome 13 - Hearthglow Hamlet', short: 'Hearthglow Hamlet', floor: 0xf1f5fb, emoji: '🏡', color: '#ffb74d' },
  { name: 'Biome 14 - Frostspire Citadel', short: 'Frostspire Citadel', floor: 0xcfe8ff, emoji: '🏰', color: '#4fc3f7' },
];

// ---- 24 隻寵物（全部原創魔法動物；知識卡講真動物）----
const MAGIC = 'Magical (not a real animal!)';
const P = (biome, list) => list.map((p) => ({ ...p, biome, magical: true, status: MAGIC, xmas: true }));
export const XMAS_ANIMALS = [
  // 🪖 Biome 11 Clockwork Toyworks（寵物 13）：發條玩具
  ...P(13, [
    { name: 'Tin Beetle', rarity: 'Common', emoji: '🪲', kg: [1, 3], move: 'Wind-up Zoom',
      fact: 'A tin wind-up beetle with a brass key! Real beetles are the biggest group of animals on Earth - but many forest beetles are losing their old trees.' },
    { name: 'Marching Penguin', rarity: 'Rare', emoji: '🐧', kg: [8, 18], move: 'Drum Roll',
      fact: 'A little drummer penguin in a toy band jacket! Real African Penguins are Endangered: fewer than 10,000 pairs are left.' },
    { name: 'Gearback Tortoise', rarity: 'Epic', emoji: '🐢', kg: [80, 160], move: 'Clockwork Spin',
      fact: 'Its shell is a ticking clock! Real Radiated Tortoises from Madagascar are Critically Endangered.' },
    { name: 'Music Box Swan', rarity: 'Legendary', emoji: '🦢', kg: [6, 12], move: 'Pirouette',
      fact: 'It twirls on a little music box stage! Real Trumpeter Swans almost disappeared, but people protected them and now there are thousands again.' },
    { name: 'Rocking Stallion', rarity: 'Mythic', emoji: '🐴', kg: [250, 450], move: 'Rocking Gallop',
      fact: 'A painted rocking horse that came alive! Real wild Przewalski\'s Horses were Extinct in the Wild, but zoos brought them back to Mongolia.' },
    { name: 'Gearmane Lion', rarity: 'Eternal', emoji: '🦁', kg: [1800, 3200], move: 'Steam Roar',
      fact: 'A giant brass lion with a mane of spinning gears! Not real - but real Asiatic Lions live in only one forest in India, and rangers keep them safe.' },
  ]),
  // 🍭 Biome 12 Gumdrop Grove（寵物 14）：糖果森林
  ...P(14, [
    { name: 'Gummy Cub', rarity: 'Common', emoji: '🐻', kg: [2, 6], move: 'Jelly Wobble',
      fact: 'A wobbly gummy bear cub! Real Sun Bears are the smallest bears and are Vulnerable because their forests are cut down.' },
    { name: 'Marshmallow Lamb', rarity: 'Rare', emoji: '🐑', kg: [20, 45], move: 'Puff Up',
      fact: 'Its wool is made of fluffy marshmallows! Real wild sheep like the Argali are Near Threatened.' },
    { name: 'Lollipop Peacock', rarity: 'Epic', emoji: '🦚', kg: [4, 7], move: 'Swirl Fan',
      fact: 'Its tail is full of swirly lollipops! Real Green Peafowl are Endangered.' },
    { name: 'Cocoa Otter', rarity: 'Legendary', emoji: '🦦', kg: [10, 30], move: 'Cocoa Float',
      fact: 'A chocolate otter that floats with a tiny mug of cocoa! Real Sea Otters are Endangered - they hold hands while they sleep so they do not drift apart.' },
    { name: 'Rock Candy Stag', rarity: 'Mythic', emoji: '🦌', kg: [150, 300], move: 'Sugar Sparkle',
      fact: 'Its antlers are glowing rock candy crystals! Real Hangul deer from Kashmir are Critically Endangered.' },
    { name: 'Toffee Phoenix', rarity: 'Eternal', emoji: '🐦‍🔥', kg: [400, 900], move: 'Sprinkle Storm',
      fact: 'A phoenix made of warm golden toffee and rainbow sprinkles! Phoenixes are from old stories - but real birds like the Kakapo were saved from almost vanishing.' },
  ]),
  // 🏡 Biome 13 Hearthglow Hamlet（寵物 15）：溫暖雪村
  ...P(15, [
    { name: 'Mitten Kitten', rarity: 'Common', emoji: '🐱', kg: [1, 4], move: 'Cozy Stretch',
      fact: 'A kitten that sleeps in a knitted mitten! Real Pallas\'s Cats live in cold mountains and have the fluffiest fur of any wild cat.' },
    { name: 'Scarf Hedgehog', rarity: 'Rare', emoji: '🦔', kg: [0.6, 1.5], move: 'Snowball Roll',
      fact: 'A hedgehog with a long striped scarf! Real European Hedgehogs are now Near Threatened in many places - leave a gap in your fence for them.' },
    { name: 'Snowshoe Lynx', rarity: 'Epic', emoji: '🐈', kg: [10, 20], move: 'Snow Pounce',
      fact: 'Its giant fluffy paws work like snowshoes! Real Iberian Lynx were down to about 100, but now there are over 2,000.' },
    { name: 'Quilted Moose', rarity: 'Legendary', emoji: '🫎', kg: [400, 700], move: 'Twinkle Antlers',
      fact: 'A moose with a cozy patchwork quilt and fairy lights on its antlers! Real moose need cold winters - warmer weather brings ticks that make them sick.' },
    { name: 'Fireside Fox', rarity: 'Mythic', emoji: '🦊', kg: [6, 12], move: 'Ember Tail',
      fact: 'Its tail glows like a warm fireplace! Real Darwin\'s Foxes from Chile are Endangered.' },
    { name: 'Hearthfire Griffin', rarity: 'Eternal', emoji: '🦅', kg: [700, 1400], move: 'Knitted Wings',
      fact: 'A griffin with warm knitted wings and a glowing ember heart! Griffins are from old stories - but real Steller\'s Sea Eagles are Vulnerable.' },
  ]),
  // 🏰 Biome 14 Frostspire Citadel（寵物 16）：冰城堡
  ...P(16, [
    { name: 'Frost Ferret', rarity: 'Common', emoji: '🦡', kg: [0.7, 1.6], move: 'Zigzag Dash',
      fact: 'A snowy ferret with icy blue tips! Real Black-footed Ferrets were thought to be extinct, but a few were found and saved.' },
    { name: 'Crystal Bat', rarity: 'Rare', emoji: '🦇', kg: [0.05, 0.2], move: 'Ice Flip',
      fact: 'Its wings are made of thin ice crystals! Real bats eat lots of insects, and many kinds are threatened by a sickness called white-nose syndrome.' },
    { name: 'Frostbloom Seahorse', rarity: 'Epic', emoji: '🌊', kg: [1, 3], move: 'Snowflake Swirl',
      fact: 'A floating seahorse made of frozen flower petals! Real seahorse dads carry the babies, and many kinds are Vulnerable.' },
    { name: 'Glacial Unicorn', rarity: 'Legendary', emoji: '🦄', kg: [300, 550], move: 'Crystal Rear',
      fact: 'Its horn is a shining ice crystal! Unicorns are not real - but the real Saola, the "Asian unicorn", is Critically Endangered.' },
    { name: 'Aurora Sabertooth', rarity: 'Mythic', emoji: '🐅', kg: [250, 400], move: 'Aurora Roar',
      fact: 'A sabertooth cat with glowing northern-lights stripes! Real sabertooth cats are extinct, but their big-cat cousins like the Amur Tiger need our help.' },
    { name: 'Rimecrown Drake', rarity: 'Eternal', emoji: '🐉', kg: [3000, 6000], move: 'Frost Breath',
      fact: 'A royal ice dragon with a crown of icicles! Dragons are not real - but real glaciers are shrinking fast, so let\'s keep our planet cool.' },
  ]),
];

// ---- 4 個 Boss（原創）：名、Speed、IQ 喺 balance.js BOSSES（小朋友可以改）----
export const XMAS_BOSS_INFO = [
  { key: 'springjack', emoji: '🎁', title: 'Springjack', desc: 'A giant jack-in-the-box on a huge spring. Krampus wound him up too tight!' },
  { key: 'gumball', emoji: '🍬', title: 'Gumball Goliath', desc: 'A walking gumball machine golem that spits sticky gumballs.' },
  { key: 'troll', emoji: '🧌', title: 'Grumblefrost Troll', desc: 'A grumpy blue snow troll with a giant snow shovel.' },
  { key: 'dragon', emoji: '🐉', title: 'Glacius the Frost Dragon', desc: "Santa's old sky friend, frozen by Krampus's curse. Free him!" },
];

// ---- 🌨️ SNOWGLOBE 變異 ----
// 樣：寵物入面一個透明雪球 + 木底座 + 金邊 + 雪花喺入面轉（fireAura.js BUILD.snowglobe）
// 攞法：1) 打贏 🐉 Glacius 冰龍戰 → 🌨️ Snowglobe Shard；2) 呢 4 區嘅野生動物有 SNOWGLOBE_WILD_CHANCE% 係 SNOWGLOBE
