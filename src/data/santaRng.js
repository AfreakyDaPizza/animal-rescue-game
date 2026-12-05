// 🎰 SANTA RNG MACHINE（Issue #33，小朋友 2026-12-05：「use money to roll once… each 5 spins will increase the money by a little bit…
//   20 NEW Christmas animals and 15 existing animals… press e to roll, press i there to see the rng animals chances and also upgrades」）
// 名係我作嘅（小朋友：「you should make them up」）。小朋友可以喺 GitHub 改呢度嘅數字。
const MAGIC = 'Magical (not a real animal!)';

// 🎄 20 隻新聖誕動物（寵物 biome 10 = 同 Winter Tundra 寵物一樣賺錢）
export const SANTA_PETS = [
  { name: 'Jingle Pup', rarity: 'Common', kg: [6, 14], emoji: '🐶', status: MAGIC, fact: 'A happy puppy with a jingly bell collar! Real wild dogs like the African Wild Dog are Endangered.' },
  { name: 'Cocoa Kitten', rarity: 'Common', kg: [2, 5], emoji: '🐱', status: MAGIC, fact: 'Smells like hot chocolate! Real wild cats like the Iberian Lynx were saved from extinction by people.' },
  { name: 'Frosty Hamster', rarity: 'Common', kg: [0.2, 0.6], emoji: '🐹', status: MAGIC, fact: 'Wears tiny earmuffs. The real European Hamster is Critically Endangered.' },
  { name: 'Peppermint Piglet', rarity: 'Common', kg: [8, 20], emoji: '🐷', status: MAGIC, fact: 'Striped like a candy cane! The real Pygmy Hog is one of the rarest pigs in the world.' },
  { name: 'Holly Hedgehog', rarity: 'Rare', kg: [0.5, 1.2], emoji: '🦔', status: MAGIC, fact: 'Wears holly leaves on its spikes. Real hedgehogs are disappearing because of busy roads.' },
  { name: 'Mitten Bunny', rarity: 'Rare', kg: [1.5, 4], emoji: '🐰', status: MAGIC, fact: 'Fluffy paws like warm mittens! The real Volcano Rabbit is Endangered.' },
  { name: 'Ribbon Fox', rarity: 'Rare', kg: [4, 8], emoji: '🦊', status: MAGIC, fact: 'Wrapped up like a present! Arctic Foxes change colour from brown to white in winter.' },
  { name: 'Snowglobe Owl', rarity: 'Rare', kg: [1.5, 3], emoji: '🦉', status: MAGIC, fact: 'Snow swirls around it all day. Real Snowy Owls are Vulnerable.' },
  { name: 'Elf Otter', rarity: 'Epic', kg: [5, 12], emoji: '🦦', status: MAGIC, fact: 'Santa\'s best swimmer! Real Sea Otters keep kelp forests healthy by eating sea urchins.' },
  { name: 'Gingerbread Goat', rarity: 'Epic', kg: [30, 60], emoji: '🐐', status: MAGIC, fact: 'Smells like cookies. Real mountain goats can climb almost straight cliffs.' },
  { name: 'Tinsel Peacock', rarity: 'Epic', kg: [4, 6], emoji: '🦚', status: MAGIC, fact: 'Its tail sparkles like tinsel! The real Green Peafowl is Endangered.' },
  { name: 'Stocking Seal', rarity: 'Epic', kg: [60, 120], emoji: '🦭', status: MAGIC, fact: 'Wears a cosy stocking hat. Real Ringed Seals need sea ice to raise their pups.' },
  { name: 'Aurora Reindeer', rarity: 'Legendary', kg: [100, 180], emoji: '🦌', status: MAGIC, fact: 'Its antlers glow like the northern lights! Real reindeer (caribou) are Vulnerable.' },
  { name: 'Candy Cane Narwhal', rarity: 'Legendary', kg: [800, 1500], emoji: '🦄', status: MAGIC, fact: 'A striped tusk like a candy cane! Real narwhal tusks are actually a long tooth.' },
  { name: 'Nutcracker Bear', rarity: 'Legendary', kg: [200, 400], emoji: '🐻', status: MAGIC, fact: 'Stands guard like a toy soldier. Real Andean Bears are Vulnerable.' },
  { name: 'Starlight Swan', rarity: 'Legendary', kg: [8, 14], emoji: '🦢', status: MAGIC, fact: 'Glows like a Christmas star. Swans can fly thousands of kilometres every winter.' },
  { name: 'Mistletoe Moose', rarity: 'Mythic', kg: [400, 700], emoji: '🫎', status: MAGIC, fact: 'Mistletoe hangs from its giant antlers! Moose are great swimmers.' },
  { name: 'Sleigh Bell Leopard', rarity: 'Mythic', kg: [30, 55], emoji: '🐆', status: MAGIC, fact: 'Jingles as it pounces! Real Snow Leopards are Vulnerable and live high in the mountains.' },
  { name: 'North Star Phoenix', rarity: 'Mythic', kg: [10, 20], emoji: '🔥', status: MAGIC, fact: 'Rises from a warm fire on the coldest night. Just a legend - but birds of prey are real and need protecting!' },
  { name: 'Grand Yule Mammoth', rarity: 'Eternal', kg: [5000, 8000], emoji: '🦣', status: MAGIC, fact: 'Covered in Christmas lights! Real woolly mammoths went extinct - let\'s protect elephants so that never happens to them.' },
];
SANTA_PETS.forEach((p) => (p.biome = 10));

// 🐾 15 隻已經有嘅動物（固定稀有度跟 data/animals.js）
export const SANTA_OLD = ['Kakapo', 'Snow Leopard', 'Red Panda', 'Polar Bear', 'Arctic Fox', 'Emperor Penguin', 'Narwhal', 'Beluga Whale', 'Snowy Owl', 'Caribou', 'Walrus', 'Atlantic Puffin', 'Giant Panda', 'Takin', 'Ringed Seal'];

// 每隻動物嘅機會「重量」（越大越易）
export const SANTA_WEIGHT = { Common: 40, Rare: 22, Epic: 10, Legendary: 4, Mythic: 1, Eternal: 0.2 };

export const SANTA_ROLL_COST = 50000; // 💰 第一抽幾錢
export const SANTA_COST_UP = 1.08; // 每抽 5 次貴 8%（小朋友：「each 5 spins will increase the money by a little bit」）
export const SANTA_ROLL_SECONDS = 2.2; // 抽獎動畫幾耐

// ⬆️ 升級：🍀 Luck（Legendary／Mythic／Eternal 易出啲）
export const SANTA_LUCK_LEVELS = [
  { luck: 1, cost: 0 },
  { luck: 1.25, cost: 500000 },
  { luck: 1.5, cost: 2500000 },
  { luck: 2, cost: 10000000 },
  { luck: 2.5, cost: 50000000 },
  { luck: 3, cost: 250000000 },
];
