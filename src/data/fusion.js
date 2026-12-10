// 🧬 FUSION（Issue #25 小朋友，2026-11-29）：Winter Tundra 秘密冰隧道盡頭嘅大洞 → FUSION ALTAR
// 放 1 隻 ❄️ Glaciernorath + 1 隻 🐋 Royal Skywhale → 溶埋變 1 隻 🧬 XENOARCH REX（兩隻都會用咗）
// 小朋友：要勁過 🌌 Cosmic Arcadragon（每隻 $500M–$1B/秒）
// 數字可以喺呢度改 ↓

export const XENOARCH_REX = 'Xenoarch Rex';

// 💰 每隻 Xenoarch Rex 自己有一個隨機 $/秒（溶出嚟嗰陣抽，之後唔變），喺呢兩個數字之間：
// $1.5B–$2B = Cosmic Arcadragon 最多（$1B）嘅 1.5–2 倍
export const XENOARCH_MONEY = [4000000000, 5000000000]; // Issue #38 (kid: "FUSION PET STRONGER", must beat the easy Eternals): was $1.5B–$2B

// 🧪 食譜：要邊兩隻寵物（順序 = 祭壇上面兩個石座：北邊冰座、南邊青苔座）
export const FUSION_RECIPE = ['Glaciernorath', 'Royal Skywhale'];

// 🧬🗝️ ULTIMATE FUSION（Issue #38 小朋友 2026-12-10：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW,
//   THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」）
// 😈 Krampus' Dimension → Gunner 屋後面嘅秘密門（要 🗝️ Secret Christmas Key）→ 秘密 Fusion 房（src/dimension/fuseVault.js + secretFusion.js）
// 👇 名暫時叫 Yule Leviathan Rex，小朋友揀咗最後個名就喺呢度改（成個遊戲都用呢個常數）
export const ULTIMATE_PET = 'Yule Leviathan Rex';
// 💰 每隻自己有一個隨機 $/秒（溶出嚟嗰陣抽，之後唔變）：$15B–$20B（Xenoarch Rex 嘅 3–4 倍）
export const ULTIMATE_MONEY = [15000000000, 20000000000];
// 🧪 食譜：3 隻（順序 = 房入面三個石座：北、東南、西南）
//   Glaciernorath 本身一定係 Eternal（同 Xenoarch Rex 一樣，淨係睇名）
export const ULTIMATE_RECIPE = ['Abyssal Icejaw', 'Glaciernorath', 'Grand Yule Mammoth'];

// 🧬 Fusion 先有嘅寵物（唔喺生態區、寶箱、蛋出）。biome 10 = 同 Winter Tundra 寵物一樣（Index 新品種獎金 $8M）
export const FUSION_ALTAR_PETS = [
  { name: XENOARCH_REX, rarity: 'Eternal', kg: [12000, 20000], emoji: '🦖', fusion: true, status: 'Magical (not a real animal!)',
    fact: 'A FUSION of the ice T-rex Glaciernorath and the Royal Skywhale, with tiny mossy, icy islands floating around it! Not real - but scientists learn about real dinosaurs from fossils, and real whales like the Blue Whale came back from near extinction after people stopped hunting them.' },
  { name: ULTIMATE_PET, rarity: 'Eternal', kg: [25000, 40000], emoji: '🐲', fusion: true, ultimate: true, status: 'Magical (not a real animal!)',
    fact: 'The ULTIMATE secret fusion: the Abyssal Icejaw, the Glaciernorath and the Grand Yule Mammoth all in one! Not real - but real woolly mammoths went extinct, so let\'s protect elephants and the cold oceans where real ice animals live.' },
].map((p) => ({ ...p, biome: 10, magical: true }));
