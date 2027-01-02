// 50 隻瀕危動物（原稿 30 隻 + 小朋友加嘅每區 2 隻 + Biome 6 嘅 10 隻）（原稿：docs/design-prompt.md）
// biome：0 = Biome 1 … 4 = Biome 5
// status：IUCN 紅色名錄保育狀況（2026 年資料，有啲物種係「整體唔算瀕危，但部分族群好危險」）
import { BIOME_PET_BOOST, EVENT_LOW_RARITY_MULT, EVENT_COMMON_MONEY, FUSE_PET_BOOST, MUTATIONS_ADD_UP, petMoney, FIRE_MONEY, ECLIPSE_MONEY, SPECTRAL_MONEY, PHANTOM_MONEY, METEORIC_MONEY, ASTRAL_MONEY, DEMONIC_MONEY, TIME_MONEY, TAME_MONEY, ALIEN_MONEY, PRESENT_MONEY, TUNDRA_MUTATION_MONEY, FROZEN_MONEY, COSMIC_MONEY, AURORA_MONEY, GODFALL_MONEY, WANTED_MONEY, RUNE_MONEY, STARFALL_MONEY, SNOWGLOBE_MONEY, MECHA_MONEY } from './balance.js';
import { XMAS_ANIMALS, XMAS_PET_SIZE } from './xmasBiomes.js'; // 🐉 Issue #41：4 個聖誕生態區嘅 24 隻寵物（寵物號碼 13–16）
import { HALLOWEEN_PETS } from './halloween.js'; // 🎃 Halloween 蛋寵物（唔喺 ANIMALS：唔會喺普通生態區出）
export { HALLOWEEN_PETS };
import { CHEST_PETS } from './echoChest.js'; // 🐕 Echo 嘅 Zombified Chest 寵物（淨係箱度開到）
export { CHEST_PETS };
import { METEOR_PETS, ARCADRAGON_MONEY } from './meteorShop.js'; // ☄️ Meteoric Shop 寵物（Issue #10：淨係 Meteoric Chest／直接買）
export { METEOR_PETS };
import { DEMONIC_PETS, DEMONIC_CHEST_PETS, DEMONIC_EGG_PETS } from './demonic.js'; // 😈 Witch Tower 獎品寵物（Issue #11：Demonic Chest + 2 隻蛋）
export { DEMONIC_PETS, DEMONIC_CHEST_PETS, DEMONIC_EGG_PETS };
import { TAME_ANIMALS } from './tameAnimals.js'; // 🤠 Catch & Tame 動物（Issue #16：淨係 Catch & Tame 馴服到）
export { TAME_ANIMALS };
import { LUMINOUS_DRAGON_BEST_MULT } from './tame.js'; // 🐉 Luminous God Dragon（Issue #16）
import { state } from '../state.js';
import { WINTER_PETS, ROYAL_PETS } from './winter.js'; // 🎄 Winter Event pets + 👑 Royal Chest pets（Issue #25 第 3 階段）
export { WINTER_PETS, ROYAL_PETS };
import { SEASON_PETS, LUMINOUS_CTHULHU, LUMINOUS_CTHULHU_BEST_MULT, FROSTFALL_PHOENIX, FROSTFALL_PHOENIX_BEST_MULT, OP_PET_MONEY } from './seasonPass.js';
import { AA_PETS, AA_PET_MONEY } from './adminAbuse.js'; // 📢 Admin Abuse 寵物（Issue #31）
import { MINI_PETS, MINI_PET_MONEY } from './miniGamePets.js'; // 🎮 Christmas 小遊戲寵物（Issue #33）
import { SANTA_PETS } from './santaRng.js'; // 🎰 Santa RNG Machine 新聖誕動物（Issue #33） // ❄️ Seasonal Shop 寵物（Issue #25 第 2 階段）
export { SEASON_PETS, LUMINOUS_CTHULHU };
import { FUSION_ALTAR_PETS, XENOARCH_REX, XENOARCH_MONEY, ULTIMATE_PET, ULTIMATE_MONEY } from './fusion.js'; // 🧬 Fusion Altar（Issue #25：Glaciernorath + Royal Skywhale）
export { FUSION_ALTAR_PETS, XENOARCH_REX, ULTIMATE_PET };
import { DIVE_PETS, DIVE_PET_MONEY } from './divePets.js'; // 🌊 Krampus' Dimension 潛水寵物（Part 2）
export { DIVE_PETS };
import { BOUNTY_PETS, BOUNTY_PET_MONEY } from './gunnerShop.js'; // 💥 Krampus' Dimension 第 3 部分：Gunner 嘅店 Bounty Experiments
export { BOUNTY_PETS };
import { TITAN_PETS, TITAN_PET_MONEY } from './titan.js'; // 🏔️ Titan Peaks 活動：⛰️ Mountain Titan（Issue #38）
export { TITAN_PETS };
import { FROSTWAY_EXTRA_PETS, FROSTWAY_EXTRA_MONEY } from './frostwayExtras.js'; // 🎁 Issue #41 Frostway Crate + 🐉 500k 里程碑寵物
export { FROSTWAY_EXTRA_PETS };
import { FESTIVE_PETS, FESTIVE_PET_MONEY, STARSTRUCK_MONEY } from './festiveStar.js'; // 🌟 Issue #41 Festive Star Monarch：🎁 Festive Chest 3 隻寵物 + 💫 STARSTRUCK（x0.8）
export { FESTIVE_PETS };
import { NY_PETS, HYDRA_DRAGON, HYDRA_BEST_MULT, Y2027_MONEY, FIREWORKS_MONEY, DRAGON_MUT_MONEY, WISHING_MONEY, GOLD_MUT_MONEY, MONEY_MUT_MONEY } from './newYear.js'; // 🎆 Issue #41 New Year 2027：🐉 Hydra Dragon（Divine）+ 3 個新變異
export { NY_PETS };

// 🤠 Catch & Tame 寵物（Issue #16）：淨係 ⭐ Special's Stall 用 🤠 Tame Tokens 買到（唔喺生態區、蛋、寶箱出）
// 模型喺 src/luminousDragon.js；$/秒 = 你「最勁嗰隻其他寵物」嘅 LUMINOUS_DRAGON_BEST_MULT 倍（見下面 fixedMoney）
export const LUMINOUS_DRAGON = 'Luminous God Dragon';
export const TAME_PETS = [
  { name: LUMINOUS_DRAGON, rarity: 'Eternal', kg: [6000, 9000], emoji: '🐉', bought: true,
    fact: 'A glowing god dragon made of moonlight and purple lightning! In Chinese stories, dragons bring rain and good luck. The real Chinese Alligator, the "earth dragon", is Critically Endangered.' },
].map((p) => ({ ...p, biome: 9, tame: true, status: 'Magical (not a real animal!)', magical: true }));

// 👼 Enchanted Kingdom 跳菇 Parkour 獎品（Issue #18）：彈上最高嗰個浮島先有（每個存檔一次，src/kingdomParkour.js）
// 模型喺 src/isotopeAngel.js；biome 6 = Kingdom（唔喺 ANIMALS：唔會喺生態區出）
export const ISOTOPE_ANGEL = 'Isotope Angel';
export const KINGDOM_PETS = [
  { name: ISOTOPE_ANGEL, rarity: 'Legendary', kg: [60, 95], emoji: '👼',
    fact: 'A glowing angel made of atoms! Isotopes are kinds of the same atom with a different number of neutrons. Scientists use isotopes to find out how old fossils are, and doctors use them to see inside your body.' },
].map((p) => ({ ...p, biome: 6, parkour: true, status: 'Magical (not a real animal!)', magical: true }));

// emoji：快捷欄同圖鑑用嘅小圖示（3D 模型喺 src/animalModels.js）
// kg：成年動物大約幾重 [最輕, 最重]；每隻救返嚟嘅動物會隨機有一個重量，越重賺越多錢

// 📢 Issue #33（2026-12-05 小朋友：「i need set rarities for the 6 biomes」）：生態區 1–6 每隻動物固定稀有度，跟真實保育狀態（越瀕危越稀有，每區一隻 Mythic；Eternal 淨係魔法王國／雪原）
export const ANIMALS = [
  // ---- Biome 1：Deforestation Site ----
  { name: 'Giant Panda', biome: 0, rarity: 'Common', emoji: '🐼', kg: [70, 125], status: 'Vulnerable',
    fact: 'Giant pandas spend 10 to 16 hours a day eating bamboo.' },
  { name: 'African Savanna Elephant', biome: 0, rarity: 'Rare', emoji: '🐘', kg: [3000, 6000], status: 'Endangered',
    fact: 'The largest land animal on Earth. Its big ears help it keep cool.' },
  { name: 'African Forest Elephant', biome: 0, rarity: 'Legendary', emoji: '🐘', kg: [1700, 4000], status: 'Critically Endangered',
    fact: 'Forest elephants are "gardeners": they spread seeds that grow into new trees.' },
  { name: 'Black Rhinoceros', biome: 0, rarity: 'Mythic', emoji: '🦏', kg: [800, 1400], status: 'Critically Endangered',
    fact: 'Its pointed, hook-shaped upper lip grabs leaves and twigs like a finger.' },

  { name: 'Red Panda', biome: 0, rarity: 'Rare', emoji: '🦝', kg: [3, 6.2], status: 'Endangered',
    fact: 'Red pandas wrap their big fluffy tail around themselves like a blanket to keep warm.' },
  { name: 'Okapi', biome: 0, rarity: 'Epic', emoji: '🦓', kg: [200, 350], status: 'Endangered',
    fact: 'Okapis have zebra stripes but are related to giraffes. Their tongue is long enough to lick their own ears!' },

  // ---- Biome 2：Polluted Ocean ----
  { name: 'Manta Ray', biome: 1, rarity: 'Rare', emoji: '🐟', kg: [700, 2000], status: 'Endangered',
    fact: 'Manta rays have one of the biggest brains of any fish.' },
  { name: 'Scalloped Hammerhead Shark', biome: 1, rarity: 'Legendary', emoji: '🦈', kg: [30, 150], status: 'Critically Endangered',
    fact: 'Its wide, hammer-shaped head helps it find prey hiding in the sand.' },
  { name: 'Blue Whale', biome: 1, rarity: 'Epic', emoji: '🐋', kg: [100000, 190000], status: 'Endangered',
    fact: 'The largest animal that has ever lived - even bigger than dinosaurs.' },
  { name: 'Vaquita', biome: 1, rarity: 'Mythic', emoji: '🐬', kg: [30, 55], status: 'Critically Endangered',
    fact: 'The rarest sea mammal in the world. Only about 10 are left.' },
  { name: 'Sea Turtle', biome: 1, rarity: 'Common', emoji: '🐢', kg: [70, 200], status: 'Threatened (most species)',
    fact: 'Sea turtles can mistake floating plastic bags for jellyfish.' },

  { name: 'Whale Shark', biome: 1, rarity: 'Epic', emoji: '🦈', kg: [9000, 20000], status: 'Endangered',
    fact: 'The biggest fish in the world - but it only eats tiny plankton and is gentle to divers.' },
  { name: 'Dugong', biome: 1, rarity: 'Common', emoji: '🧜', kg: [250, 400], status: 'Vulnerable',
    fact: 'Dugongs are "sea cows" that munch seagrass all day. Sailors long ago may have thought they were mermaids!' },

  // ---- Biome 3：Bird Poaching Site ----
  { name: "Spix's Macaw", biome: 2, rarity: 'Mythic', emoji: '🦜', kg: [0.25, 0.4], status: 'Extinct in the Wild (being returned)',
    fact: 'The blue parrot from the movie Rio. Scientists are releasing them back into Brazil.' },
  { name: 'Philippine Eagle', biome: 2, rarity: 'Legendary', emoji: '🦅', kg: [4.5, 8], status: 'Critically Endangered',
    fact: 'One of the largest eagles in the world and the national bird of the Philippines.' },
  { name: 'Kakapo', biome: 2, rarity: 'Legendary', emoji: '🦜', kg: [1, 4], status: 'Critically Endangered',
    fact: 'The heaviest parrot in the world - and it cannot fly!' },
  { name: 'Hyacinth Macaw', biome: 2, rarity: 'Common', emoji: '🦜', kg: [1.2, 1.7], status: 'Vulnerable',
    fact: 'The largest flying parrot. Its strong beak can crack hard nuts.' },
  { name: 'Sun Conure', biome: 2, rarity: 'Rare', emoji: '🐤', kg: [0.1, 0.13], status: 'Endangered',
    fact: 'A bright yellow and orange parrot from South America.' },

  { name: 'California Condor', biome: 2, rarity: 'Epic', emoji: '🦅', kg: [7, 12], status: 'Critically Endangered',
    fact: 'Once only 27 were left in the world! Thanks to rescuers, there are now over 500.' },
  { name: 'Bali Myna', biome: 2, rarity: 'Epic', emoji: '🐦', kg: [0.08, 0.12], status: 'Critically Endangered',
    fact: 'A snow-white bird with bright blue skin around its eyes. Poachers caught so many it almost vanished from the wild.' },

  // ---- Biome 4：Arctic Meltdown ----
  { name: 'Polar Bear', biome: 3, rarity: 'Mythic', emoji: '🐻', kg: [150, 700], status: 'Vulnerable',
    fact: 'Its fur looks white, but its skin underneath is black.' },
  { name: 'Narwhal', biome: 3, rarity: 'Common', emoji: '🐋', kg: [800, 1600], status: 'Least Concern (threatened by melting ice)',
    fact: 'Its long "tusk" is actually a tooth that can grow up to 3 metres.' },
  { name: 'Beluga Whale', biome: 3, rarity: 'Rare', emoji: '🐳', kg: [700, 1600], status: 'Least Concern (some groups Critically Endangered)',
    fact: 'Called the "canary of the sea" because it chirps and whistles.' },
  { name: 'Ringed Seal', biome: 3, rarity: 'Common', emoji: '🦭', kg: [50, 70], status: 'Least Concern (threatened by melting ice)',
    fact: 'Mother seals dig snow caves on the ice to keep their pups safe.' },
  { name: 'Emperor Penguin', biome: 3, rarity: 'Rare', emoji: '🐧', kg: [22, 45], status: 'Near Threatened',
    fact: 'The biggest penguin. Dads keep the egg warm on their feet all winter.' },
  { name: 'Arctic Fox', biome: 3, rarity: 'Common', emoji: '🦊', kg: [2.5, 6], status: 'Least Concern (threatened by melting ice)',
    fact: 'Its fur is white in winter and brown in summer.' },
  { name: 'Caribou', biome: 3, rarity: 'Epic', emoji: '🦌', kg: [70, 200], status: 'Vulnerable',
    fact: 'Both males and females grow antlers.' },
  { name: 'Snowy Owl', biome: 3, rarity: 'Epic', emoji: '🦉', kg: [1.6, 3], status: 'Vulnerable',
    fact: 'Unlike most owls, it hunts during the day in the Arctic summer.' },

  { name: 'Walrus', biome: 3, rarity: 'Legendary', emoji: '🦭', kg: [600, 1500], status: 'Vulnerable',
    fact: 'Walruses use their long tusks like ice picks to pull themselves out of the water onto the ice.' },
  { name: 'Atlantic Puffin', biome: 3, rarity: 'Rare', emoji: '🐦', kg: [0.4, 0.55], status: 'Vulnerable',
    fact: 'Puffins can carry more than 10 small fish in their colourful beak at the same time!' },

  // ---- Biome 5：Smuggler's Compound ----
  { name: 'Amur Leopard', biome: 4, rarity: 'Legendary', emoji: '🐆', kg: [25, 50], status: 'Critically Endangered',
    fact: 'Its thick fur keeps it warm in the snowy forests of Russia and China.' },
  { name: 'Sumatran Orangutan', biome: 4, rarity: 'Epic', emoji: '🦧', kg: [35, 90], status: 'Critically Endangered',
    fact: 'It spends almost its whole life up in the trees.' },
  { name: 'Bornean Orangutan', biome: 4, rarity: 'Epic', emoji: '🦧', kg: [35, 100], status: 'Critically Endangered',
    fact: 'It builds a new bed of leaves to sleep in every night.' },
  { name: 'Mountain Gorilla', biome: 4, rarity: 'Rare', emoji: '🦍', kg: [70, 220], status: 'Endangered',
    fact: 'Lives in family groups led by a big male called a silverback.' },
  { name: 'Javan Rhino', biome: 4, rarity: 'Mythic', emoji: '🦏', kg: [900, 2300], status: 'Critically Endangered',
    fact: 'Only one group is left in the world, in one park in Java, Indonesia.' },
  { name: 'Sumatran Rhino', biome: 4, rarity: 'Legendary', emoji: '🦏', kg: [500, 950], status: 'Critically Endangered',
    fact: 'The smallest rhino, and the only one covered in hair.' },
  { name: 'Saola', biome: 4, rarity: 'Legendary', emoji: '🐐', kg: [80, 100], status: 'Critically Endangered',
    fact: 'So rare and hard to find that it is called the "Asian unicorn".' },
  { name: 'Pangolin', biome: 4, rarity: 'Rare', emoji: '🦔', kg: [2, 10], status: 'Critically Endangered (some species)',
    fact: 'The only mammal covered in scales. It rolls into a ball to stay safe.' },
  { name: 'Sumatran Tiger', biome: 4, rarity: 'Epic', emoji: '🐅', kg: [75, 140], status: 'Critically Endangered',
    fact: 'The smallest tiger in the world. Only about 600 or fewer are left in the wild.' },
  { name: 'Slow Loris', biome: 4, rarity: 'Common', emoji: '🐒', kg: [0.6, 2], status: 'Endangered',
    fact: 'The only venomous primate! Sadly, many are smuggled to be sold as pets - so never buy one.' },

  // ---- Biome 6：Mining Mountain（小朋友加嘅新生態區）----
  { name: 'Snow Leopard', biome: 5, rarity: 'Mythic', emoji: '🐆', kg: [22, 55], status: 'Vulnerable',
    fact: 'Snow leopards wrap their super-long, fluffy tail around their face like a scarf to keep warm.' },
  { name: 'Andean Bear', biome: 5, rarity: 'Common', emoji: '🐻', kg: [60, 175], status: 'Vulnerable',
    fact: 'Also called the spectacled bear - the pale rings around its eyes look like glasses!' },
  { name: 'Ethiopian Wolf', biome: 5, rarity: 'Legendary', emoji: '🐺', kg: [11, 19], status: 'Endangered',
    fact: "Africa's rarest wolf lives high in the mountains of Ethiopia. Only about 500 are left." },
  { name: 'Mountain Pygmy Possum', biome: 5, rarity: 'Legendary', emoji: '🐭', kg: [0.03, 0.08], status: 'Critically Endangered',
    fact: 'A tiny possum that sleeps under the snow for up to 7 months every year!' },
  { name: 'Golden Snub-nosed Monkey', biome: 5, rarity: 'Epic', emoji: '🐒', kg: [6, 39], status: 'Endangered',
    fact: 'It has golden fur and a tiny turned-up nose. It lives in snowy mountain forests in China.' },
  { name: 'Takin', biome: 5, rarity: 'Common', emoji: '🐂', kg: [250, 350], status: 'Vulnerable',
    fact: 'A big shaggy goat-antelope. Some people think its golden coat inspired the legend of the Golden Fleece!' },
  { name: 'Pyrenean Desman', biome: 5, rarity: 'Rare', emoji: '🐀', kg: [0.05, 0.08], status: 'Endangered',
    fact: 'A tiny swimming mammal with a long bendy nose like a mini trunk. It needs clean mountain streams.' },
  { name: 'Himalayan Musk Deer', biome: 5, rarity: 'Rare', emoji: '🦌', kg: [11, 18], status: 'Endangered',
    fact: 'It has no antlers - instead, the males have long teeth that look like vampire fangs!' },
  { name: 'Andean Cat', biome: 5, rarity: 'Epic', emoji: '🐈', kg: [3.5, 5], status: 'Endangered',
    fact: 'One of the rarest wild cats in the world. It lives high in the Andes mountains and has a super-thick tail.' },
  { name: 'Volcano Rabbit', biome: 5, rarity: 'Rare', emoji: '🐇', kg: [0.4, 0.6], status: 'Endangered',
    fact: 'A tiny rabbit with round ears that lives only on the slopes of volcanoes near Mexico City!' },
];

// ---- Fuse Machine 先有嘅寵物（小朋友 2026-10-17 Issue #4）----
// 唔會喺生態區出現、唔計入 Index 嘅 50 隻；每隻固定一個稀有度
// ---- Biome 7：Enchanted Kingdom（小朋友 2026-10-17）：魔法動物（唔係真嘅！）其他動物小朋友遲啲講 ----
// rarity：呢啲動物嘅稀有度係固定嘅（小朋友 Issue #5 定），唔係隨機
export const ENCHANTED_ANIMALS = [
  { name: 'Royal Skywhale', biome: 6, emoji: '🐋', kg: [20000, 40000], rarity: 'Eternal', status: 'Magical (not a real animal!)', magical: true,
    fact: 'The Royal Skywhale is a magical creature from the Enchanted Kingdom. It is not real, but real Blue Whales are Endangered: only about 10,000-25,000 are left!' },
  { name: 'Celestial Sunlion', biome: 6, emoji: '🦁', kg: [450, 700], rarity: 'Mythic', status: 'Magical (not a real animal!)', magical: true,
    fact: 'Magical! But real lions are Vulnerable: about 23,000 are left in the wild, and they have lost over 90% of the land they used to live on.' },
  { name: 'Octophant', biome: 6, emoji: '🐘', kg: [3000, 5500], rarity: 'Legendary', status: 'Magical (not a real animal!)', magical: true,
    fact: 'Half elephant, half octopus, all magic! Real octopuses have three hearts and blue blood.' },
  { name: 'Citadel Snail', biome: 6, emoji: '🐌', kg: [40, 90], rarity: 'Epic', status: 'Magical (not a real animal!)', magical: true,
    fact: 'It carries a whole castle on its back! Real snails are important: many island snail species are Critically Endangered.' },
  { name: 'Uncoiled Armadillo', biome: 6, emoji: '🦔', kg: [60, 120], rarity: 'Epic', status: 'Magical (not a real animal!)', magical: true,
    fact: 'Its lantern tower lights the way! The real Giant Armadillo is Vulnerable and digs burrows that help many other animals.' },
  { name: 'Kitsune Of Runes', biome: 6, emoji: '🦊', kg: [8, 15], rarity: 'Rare', status: 'Magical (not a real animal!)', magical: true,
    fact: 'A kitsune is a magical fox from Japanese stories. Real Island Foxes were saved from extinction by people working together!' },
  { name: 'Gem Dragon', biome: 6, emoji: '🐉', kg: [200, 400], rarity: 'Rare', status: 'Magical (not a real animal!)', magical: true,
    fact: 'Dragons are magical, but the real Komodo Dragon is Endangered: rising seas are taking its island home.' },
  { name: 'Dreadscale', biome: 6, emoji: '🦖', kg: [150, 300], rarity: 'Common', status: 'Magical (not a real animal!)', magical: true,
    fact: 'Spiky but friendly! Real pangolins have scales too, and they are the most trafficked mammals in the world.' },
];
ANIMALS.push(...ENCHANTED_ANIMALS);

// ---- ❄️ Biome 8：Winter Tundra（小朋友 Issue #25，2026-11-29）：冰雪魔法動物（唔係真嘅！）----
// biome 10（唔係 7：7–9 係 🎃 Halloween）；稀有度小朋友定；每秒賺幾多：小朋友話「idk」→ 我哋揀（TUNDRA_BASE_MONEY）
// 知識卡講真嘅極地動物（真資料），魔法動物自己就寫明唔係真嘅
const FROSTY = 'Magical (not a real animal!)';
export const TUNDRA_ANIMALS = [
  { name: 'Mammoth', emoji: '🦣', kg: [60, 140], rarity: 'Common', status: 'Extinct (a baby Ice Age mammoth!)',
    fact: 'A fluffy baby woolly mammoth! Real woolly mammoths lived in the Ice Age and are now extinct. Their cousins, Asian Elephants, are Endangered - let\'s keep them safe!' },
  { name: 'Flurry Hare', emoji: '🐇', kg: [3, 6], rarity: 'Rare', status: FROSTY,
    fact: 'A snow-white hare that leaves sparkly snowflakes when it hops! Real Arctic Hares can hop on their back legs like kangaroos and run 60 km/h.' },
  { name: 'Frostwing Owl', emoji: '🦉', kg: [1.5, 3.5], rarity: 'Rare', status: FROSTY,
    fact: 'Its feathers are tipped with ice crystals! Real Snowy Owls are Vulnerable: there are fewer of them because the Arctic is getting warmer.' },
  { name: 'Tundra Ox', emoji: '🐂', kg: [250, 420], rarity: 'Epic', status: FROSTY,
    fact: 'A shaggy ox with frosty horns. Real Musk Oxen make a circle around their babies to protect them from wolves!' },
  { name: 'Snowy Wyvern', emoji: '🐉', kg: [300, 650], rarity: 'Epic', status: FROSTY,
    fact: 'A white wyvern with icy-blue wings that flies through blizzards. Wyverns are dragons from old stories - they are not real!' },
  { name: 'Glacier Emperor', emoji: '🐧', kg: [150, 300], rarity: 'Legendary', status: FROSTY,
    fact: 'The king of all penguins, with an ice crown! Real Emperor Penguins are Near Threatened: they need sea ice to raise their chicks.' },
  { name: 'Glacierhorn Rhino', emoji: '🦏', kg: [2500, 4000], rarity: 'Mythic', status: FROSTY,
    fact: 'A rhino made of glowing blue ice with a giant crystal horn! Real Black Rhinos are Critically Endangered, but rangers have helped them come back.' },
  { name: 'Glaciernorath', emoji: '🐲', kg: [5000, 9000], rarity: 'Eternal', status: FROSTY,
    fact: 'The ice king of the Winter Tundra! When it roars, everything freezes. Not real - but real glaciers are melting fast because of climate change.' },
  // 🐋 Issue #33：放咗 Yeti 先會喺雪原出（needsYeti；state.yetiFreed）
  { name: 'Humpyeti', emoji: '🐋', kg: [900, 1600], rarity: 'Legendary', status: FROSTY, needsYeti: true,
    fact: 'Half humpback whale, half yeti - it "swims" through deep snow and sprays snowflakes! Not real - but real Humpback Whales sing songs that travel for many kilometres, and they came back after people stopped hunting them.' },
].map((p) => ({ ...p, biome: 10, magical: true, tundra: true }));
ANIMALS.push(...TUNDRA_ANIMALS);

// ---- 🐉 Issue #41：Biome 11–14 聖誕生態區（寵物號碼 13–16；資料喺 data/xmasBiomes.js，樣喺 src/xmasPets*.js）----
ANIMALS.push(...XMAS_ANIMALS);

// ---- ⚔️ Biome 9 Godfall + 🌠 Biome 10 Starfall（Issue #38）：自己嘅 12 隻寵物 Issue #39（2026-12-13）小朋友叫刪咗 ----
// 野生動物暫時借 Kingdom／Tundra 寵物（WILD_POOL_ALIAS 喺 biomeList.js）；舊存檔 main.js 搬家退錢（REMOVED_CELESTIAL_PETS）
export const REMOVED_CELESTIAL_PETS = {
  'Halo Lamb': 'Common', 'Sunfeather Dove': 'Rare', 'Marble Lion': 'Epic', 'Gilded Stag': 'Legendary', 'Seraph Griffin': 'Mythic', Aurelion: 'Eternal',
  'Stardust Bunny': 'Common', 'Comet Fox': 'Rare', 'Nebula Jelly': 'Epic', 'Constellation Wolf': 'Legendary', 'Orbit Whale': 'Mythic', Astraeus: 'Eternal',
};

export const FUSE_PETS = [
  { name: 'Rhinoblade', rarity: 'Common', emoji: '🦏', kg: [900, 1500], fuse: true, biome: 5, status: 'Fuse-only',
    fact: 'A rhino with steel blade horns, made in the Fuse Machine!' },
  { name: 'Spideron', rarity: 'Rare', emoji: '🕷️', kg: [40, 90], fuse: true, biome: 5, status: 'Fuse-only',
    fact: 'A giant glowing spider with eight legs and six eyes!' },
  { name: 'Dunkleosteus', rarity: 'Epic', emoji: '🐟', kg: [1000, 3500], fuse: true, biome: 5, status: 'Fuse-only',
    fact: 'Based on a real armoured fish that lived 360 million years ago. Its jaws were sharp bony blades!' },
  { name: 'Puffaball', rarity: 'Legendary', emoji: '🐡', kg: [5, 15], fuse: true, biome: 5, status: 'Fuse-only',
    fact: 'A round puffer-fish ball that floats in the air and puffs up when it is happy!' },
  { name: 'Endangered Combination', rarity: 'Mythic', emoji: '🌟', kg: [500, 2000], fuse: true, biome: 5, status: 'Fuse-only',
    fact: 'Panda head, elephant trunk, eagle wings, turtle shell and tiger stripes - all endangered animals in one!' },
];

export const animalsInBiome = (biome) => (biome >= 7 && biome <= 9 ? HALLOWEEN_PETS : ANIMALS).filter((a) => a.biome === biome && (!a.needsYeti || state.yetiFreed)); // 🐋 Humpyeti：放咗 Yeti 先出 // 7–9 = 🎃 Halloween、10 = ❄️ Winter Tundra（寵物號碼；地圖號碼用 petBiomeOf 轉）

// 舊名（2026-10-17 小朋友改名）
const OLD_NAMES = { 'Enchanted Sunlion': 'Celestial Sunlion' };
export const findAnimal = (name) => (OLD_NAMES[name] ? findAnimal(OLD_NAMES[name]) : null) || ANIMALS.find((a) => a.name === name) || FUSE_PETS.find((a) => a.name === name) || HALLOWEEN_PETS.find((a) => a.name === name) || CHEST_PETS.find((a) => a.name === name) || METEOR_PETS.find((a) => a.name === name) || DEMONIC_PETS.find((a) => a.name === name) || TAME_ANIMALS.find((a) => a.name === name) || TAME_PETS.find((a) => a.name === name) || KINGDOM_PETS.find((a) => a.name === name) || WINTER_PETS.find((a) => a.name === name) || ROYAL_PETS.find((a) => a.name === name) || SEASON_PETS.find((a) => a.name === name) || FUSION_ALTAR_PETS.find((a) => a.name === name) || AA_PETS.find((a) => a.name === name) || SANTA_PETS.find((a) => a.name === name) || MINI_PETS.find((a) => a.name === name) || DIVE_PETS.find((a) => a.name === name) || BOUNTY_PETS.find((a) => a.name === name) || TITAN_PETS.find((a) => a.name === name) || FROSTWAY_EXTRA_PETS.find((a) => a.name === name) || FESTIVE_PETS.find((a) => a.name === name) || NY_PETS.find((a) => a.name === name);

// 隨機重量（喺真實範圍入面），小過 10 kg 留一個小數位
export function randomKg(animal) {
  const [lo, hi] = animal.kg;
  const kg = lo + Math.random() * (hi - lo);
  return kg < 10 ? Math.round(kg * 10) / 10 : Math.round(kg);
}

// 舊存檔冇重量：用中間值
export function kgOf(item) {
  if (item.kg) return item.kg;
  const [lo, hi] = findAnimal(item.name).kg;
  return (lo + hi) / 2;
}

export const formatKg = (kg) => `${kg.toLocaleString('en-US')} kg`;

// ---- 變異（可以疊：🔥 Fire + 🌑 Eclipse，小朋友 2026-10-18）----
// 存法：item.mutation 係字串，'fire'、'eclipse' 或者 'fire+eclipse'（舊存檔照用得）
// 🎃 Halloween（Halloween Shard）：👻 Spectral ×4、🟣 Phantom ×5
// ☄️ Meteoric ×5（Meteoric Shard）、🌌 Astral ×8（Meteoric Chest）（小朋友 Issue #10）
// 😈 Demonic ×10（Demonic Shard，Witch Tower 獎品，小朋友 Issue #11）
// ⏳ Time ×6（Time Shard：每 1–10 分鐘由天跌落嚟，src/timeShard.js；樣：可愛大眼 + 時鐘光環，小朋友 2026-11-03）
export const MUTATIONS = ['fire', 'eclipse', 'spectral', 'phantom', 'meteoric', 'astral', 'demonic', 'time', 'tame', 'alien', 'present', 'tundra', 'frozen', 'cosmic', 'aurora', 'godfall', 'wanted', 'rune', 'starfall', 'snowglobe', 'mecha', 'y2027', 'fireworks', 'dragon', 'money', 'wishing', 'gold', 'starstruck'];
const MUTATION_INFO = {
  fire: { emoji: '🔥', name: 'FIRE', color: '#ff6d00', money: FIRE_MONEY },
  eclipse: { emoji: '🌑', name: 'ECLIPSE', color: '#ea80fc', money: ECLIPSE_MONEY },
  spectral: { emoji: '👻', name: 'SPECTRAL', color: '#84ffff', money: SPECTRAL_MONEY },
  phantom: { emoji: '🟣', name: 'PHANTOM', color: '#b388ff', money: PHANTOM_MONEY },
  meteoric: { emoji: '☄️', name: 'METEORIC', color: '#40c4ff', money: METEORIC_MONEY },
  astral: { emoji: '🌌', name: 'ASTRAL', color: '#b388ff', money: ASTRAL_MONEY },
  demonic: { emoji: '😈', name: 'DEMONIC', color: '#ff1744', money: DEMONIC_MONEY },
  time: { emoji: '⏳', name: 'TIME', color: '#ffd54f', money: TIME_MONEY },
  tame: { emoji: '🤠', name: 'TAME', color: '#ff9e40', money: TAME_MONEY }, // Issue #16：樣喺 fireAura.js BUILD.tame（Helper C）
  godfall: { emoji: '⚔️', name: 'GODFALL', color: '#ffc940', money: GODFALL_MONEY }, // ⚔️ Issue #37：Godfall 繁殖機；樣喺 fireAura.js BUILD.godfall
  alien: { emoji: '👽', name: 'ALIEN', color: '#76ff03', money: ALIEN_MONEY }, // Issue #21：🛸 Alien Mothership 繁殖機；樣喺 fireAura.js BUILD.alien
  tundra: { emoji: '🏔️', name: 'TUNDRA', color: '#b3e5fc', money: TUNDRA_MUTATION_MONEY }, // ❄️ Issue #25 Season Shop：Tundra Shard（雪毛、背脊積雪）；樣喺 fireAura.js BUILD.tundra
  frozen: { emoji: '🧊', name: 'FROZEN', color: '#4fc3f7', money: FROZEN_MONEY }, // ❄️ Issue #25 Season Shop：Frozen Shard（凍喺發光冰入面）；樣喺 fireAura.js BUILD.frozen
  cosmic: { emoji: '🌌', name: 'COSMIC', color: '#7c4dff', money: COSMIC_MONEY }, // 📢 Issue #31：Cosmic Weather（Admin Abuse）；樣喺 fireAura.js BUILD.cosmic（螺旋銀河 + 細星球）
  aurora: { emoji: '🌠', name: 'AURORA', color: '#64ffda', money: AURORA_MONEY }, // ❄️ Issue #33：Snowy Bunker Frozen Shop 嘅 Aurora Shard；樣喺 fireAura.js BUILD.aurora（頭頂北極光簾 + 綠藍閃光）
  wanted: { emoji: '📜', name: 'WANTED', color: '#ffb300', money: WANTED_MONEY }, // 💥 Issue #38 Gunner 嘅店：Wanted Shard；樣喺 fireAura.js BUILD.wanted（rewardModels.js buildWantedAura：警長星 + WANTED 海報）
  present: { emoji: '🎁', name: 'PRESENT', color: '#ff5252', money: PRESENT_MONEY }, // 🎄 Issue #25：Santa Parade 禮物 → Present Shard；樣喺 fireAura.js BUILD.present（包裝紙 + 絲帶 + 蝴蝶結）
  starfall: { emoji: '🌟', name: 'STARFALL', color: '#8fb4ff', money: STARFALL_MONEY }, // 🌟 Issue #38（12-13 Admin Abuse）：⭐ Starfall Heights 天氣；樣喺 fireAura.js BUILD.starfall（頭頂細星環 + 細流星跌落嚟）
  snowglobe: { emoji: '🌨️', name: 'SNOWGLOBE', color: '#b3e5fc', money: SNOWGLOBE_MONEY }, // 🐉 Issue #41：冰龍戰獎品 Snowglobe Shard／聖誕生態區野生；樣喺 fireAura.js BUILD.snowglobe（透明雪球 + 木底座 + 入面落雪）
  mecha: { emoji: '🤖', name: 'MECHA', color: '#ff5252', money: MECHA_MONEY }, // 🤖 Issue #41（12-20 Admin Abuse）：打贏 Robot Krampus 故事；樣喺 fireAura.js BUILD.mecha（頭頂轉緊嘅鐵齒輪 + 紅色火花）
  // 💫 Issue #41 Festive Star Monarch：天上嘅星跌落野生動物身上 → 用 ⭐ Star Remover 拎唔出 = 永遠 x0.8（debuff：喺其他變異加埋之後先乘）；樣喺 fireAura.js BUILD.starstruck（頭頂幾粒暗淡星轉圈）
  starstruck: { emoji: '💫', name: 'STARSTRUCK', color: '#b8a878', money: STARSTRUCK_MONEY, debuff: true },
  // 🎆 Issue #41 New Year 2027（data/newYear.js）：📜 Resolution List 活動／Track／Season／Admin Abuse；樣喺 fireAura.js BUILD.y2027／fireworks／dragon
  y2027: { emoji: '🎆', name: '2027', color: '#ffc940', money: Y2027_MONEY },
  fireworks: { emoji: '🎇', name: 'FIREWORKS', color: '#ff5fd2', money: FIREWORKS_MONEY },
  dragon: { emoji: '🐉', name: 'DRAGON', color: '#ff3d2e', money: DRAGON_MUT_MONEY },
  // 🐉 Issue #41（2027-01-02）：🧬 Mutation Shop 嘅 Money Shard；✨ GOLD event 野生／Pet Shop 有機會 🌠 WISHING／🥇 GOLD；樣喺 fireAura.js BUILD.money／wishing／gold
  money: { emoji: '💰', name: 'MONEY', color: '#69f0ae', money: MONEY_MUT_MONEY },
  wishing: { emoji: '🌠', name: 'WISHING', color: '#b388ff', money: WISHING_MONEY },
  gold: { emoji: '🥇', name: 'GOLD', color: '#ffd600', money: GOLD_MUT_MONEY },
  rune: { emoji: '🔮', name: 'RUNE', color: '#6e7bff', money: RUNE_MONEY }, // 🔮 Issue #38 Ice Forge：🌌 Rune Sky（每個鐘 :50）／Rune Shard（Rune Giant 打）；樣喺 fireAura.js BUILD.rune（腰圍一圈細符文 + 皮膚發光符文線，commit 04132a3）
};
export const mutationInfo = (m) => MUTATION_INFO[m];
export const mutationList = (x) => {
  const m = typeof x === 'string' ? x : x?.mutation;
  return m ? m.split('+').filter((k) => MUTATION_INFO[k]) : [];
};
export const hasMutation = (x, m) => mutationList(x).includes(m);
export const joinMutations = (list) => MUTATIONS.filter((m) => list.includes(m)).join('+') || null; // 固定次序：fire+eclipse
export const addMutation = (x, m) => joinMutations([...mutationList(x), m]);
// 俾一隻寵物加一個變異（其他檔案用：Shard、Meteoric Chest…）；replace = 清走舊變異先（reroll）
// 淨係改資料：之後記得 save()，地塊／手上嘅模型要 refresh（inventory.js 嘅 mutatePet 會幫你做晒）
export function applyMutation(pet, id, { replace = false } = {}) {
  if (!MUTATION_INFO[id]) return pet;
  pet.mutation = replace ? (hasMutation(pet, 'starstruck') && id !== 'starstruck' ? joinMutations([id, 'starstruck']) : id) : addMutation(pet, id); // 💫 STARSTRUCK 係「永遠」：reroll 都洗唔走
  return pet;
}
// Issue #38（小朋友 2026-12-10：「DONT MAKE MUTATIONS LIKE FIRE x4 + ECLIPSE x6 = x24 INSTEAD DO 4X + 6X = 10X」）：疊變異 = 加埋（MUTATIONS_ADD_UP）
export const mutationMoneyMulti = (x) => {
  const ms = mutationList(x);
  if (!ms.length) return 1;
  // 💫 debuff（STARSTRUCK x0.8）：唔加埋，喺最後乘（Fire x4 + Starstruck = x3.2，唔係 x4.8）
  const good = ms.filter((m) => !MUTATION_INFO[m].debuff);
  const bad = ms.reduce((k, m) => (MUTATION_INFO[m].debuff ? k * MUTATION_INFO[m].money : k), 1);
  if (!good.length) return bad;
  return bad * (MUTATIONS_ADD_UP ? good.reduce((k, m) => k + (MUTATION_INFO[m].money || 1), 0) : good.reduce((k, m) => k * (MUTATION_INFO[m].money || 1), 1));
};
export const mutationEmoji = (x) => mutationList(x).map((m) => MUTATION_INFO[m].emoji).join('');
export const mutationText = (x) => mutationList(x).map((m) => `${MUTATION_INFO[m].emoji} ${MUTATION_INFO[m].name}`).join(' ');

// ---- 大細（sizeMul：0.25–10；冇 = 1）----
export const sizeText = (sizeMul) => (!sizeMul || sizeMul === 1 ? '' : sizeMul < 1 ? `TINY x${sizeMul}` : `GIANT x${sizeMul}`);

const BEST_MULT = { [LUMINOUS_DRAGON]: LUMINOUS_DRAGON_BEST_MULT, [LUMINOUS_CTHULHU]: LUMINOUS_CTHULHU_BEST_MULT, [FROSTFALL_PHOENIX]: FROSTFALL_PHOENIX_BEST_MULT, [HYDRA_DRAGON]: HYDRA_BEST_MULT }; // 🐉 Hydra Dragon（Divine）× 1.75 // 「你最勁寵物 × N」嘅寵物
const LUMINOUS_DRAGON_MIN_MONEY = 1000; // 🐉 冇其他寵物嗰陣最少都有 $1000/秒
// 一隻救返嚟嘅動物／寵物每秒賺幾多（重量 × 生態區 × 稀有度）
// 💰 Issue #38 經濟：ECONOMY_VERSION 一改，舊存檔寵物記低咗嘅固定 $/秒（item.money）會按新範圍重新抽
const ECONOMY_VERSION = 3; // 3：聖誕 Common $300–$1K、Mountain Titan $800K（2026-12-12）
const LOW_RARITY = new Set(['Common', 'Rare', 'Epic']);
let EVENT_NAMES = null; // 聖誕／活動寵物（Winter Event、Santa RNG、Royal Chest、Seasonal Shop）
const isEventPet = (name) => (EVENT_NAMES ||= new Set([...WINTER_PETS, ...SANTA_PETS, ...ROYAL_PETS, ...SEASON_PETS].map((a) => a.name))).has(name);
let BIOME_NAMES = null;
const isBiomeAnimal = (name) => (BIOME_NAMES ||= new Set(ANIMALS.map((a) => a.name))).has(name);
let FUSE_NAMES = null;
const isFusePet = (name) => (FUSE_NAMES ||= new Set(FUSE_PETS.map((a) => a.name))).has(name);
let DIVE_NAMES = null;
const isChristmasCommon = (item) => item.rarity === 'Common' && (isEventPet(item.name) || (DIVE_NAMES ||= new Set(DIVE_PETS.map((a) => a.name))).has(item.name));
function econMult(item) {
  if (isBiomeAnimal(item.name)) return BIOME_PET_BOOST; // 「MAKE BIOME PETS STRONGER」
  if (isFusePet(item.name)) return FUSE_PET_BOOST; // 「FUSION PET STRONGER」
  if (LOW_RARITY.has(item.rarity) && isEventPet(item.name)) return EVENT_LOW_RARITY_MULT; // 聖誕 Common／Rare／Epic「not that OP」
  return 1;
}
export const itemMoney = (item) => {
  if (item.money != null && item.moneyV !== ECONOMY_VERSION && !BEST_MULT[item.name] && item.name !== 'Cosmic Arcadragon') {
    delete item.money; // 舊範圍抽嘅：用新範圍再抽一次
  }
  const fixed = item.money ?? fixedMoney(item);
  if (fixed != null && item.money != null) item.moneyV = ECONOMY_VERSION;
  return (fixed ?? petMoney(kgOf(item), item.biome, item.rarity) * econMult(item)) * mutationMoneyMulti(item);
};
// 🌌 Cosmic Arcadragon（Issue #10）：每隻自己有一個隨機 $/秒（5 億–10 億），第一次計就抽、存喺 item.money（之後唔變）
// 咁樣邊度整出嚟都啱（商店買、控制面板、繁殖機生出嚟）
function fixedMoney(item) {
  // 🐉 Luminous God Dragon（Issue #16）：每次計都睇返你而家最勁嗰隻「其他」寵物（唔計自己同其他 God Dragon，唔會無限循環）
  // 🐙 Luminous Cthulhu（Issue #25 Seasonal Shop）：你最勁嗰隻「其他」寵物 × 1.5；兩隻「倍數寵物」唔計對方（唔會無限循環）
  // 🦅 Frostfall Phoenix（Season Pass tier 30）× 2 —— 三隻「倍數寵物」都唔計對方
  if (BEST_MULT[item.name]) {
    let best = 0;
    for (const p of state.pets || []) if (p && !BEST_MULT[p.name]) best = Math.max(best, itemMoney(p));
    return Math.max(LUMINOUS_DRAGON_MIN_MONEY, best * BEST_MULT[item.name]);
  }
  // 🎄 聖誕 Common（小朋友 2026-12-12「make christmas commons 300- 1k」）：固定 $300–$1K/秒
  if (isChristmasCommon(item)) {
    const [lo, hi] = EVENT_COMMON_MONEY;
    item.money = Math.round((lo + Math.random() * (hi - lo)) / 10) * 10;
    return item.money;
  }
  // 💪 Penguin Chick／Arctic Fox Kit（小朋友 2026-11-30「OP」）：每隻第一次計就抽一個固定 $/秒，存喺 item.money
  if (OP_PET_MONEY[item.name] || AA_PET_MONEY[item.name] || MINI_PET_MONEY[item.name]) {
    const [lo, hi] = OP_PET_MONEY[item.name] || AA_PET_MONEY[item.name] || MINI_PET_MONEY[item.name];
    item.money = Math.round((lo + Math.random() * (hi - lo)) / 1e5) * 1e5;
    return item.money;
  }
  // 🌊 潛水寵物：每隻第一次計就抽一個固定 $/秒（data/divePets.js 嘅 DIVE_PET_MONEY）
  if (DIVE_PET_MONEY[item.name] || BOUNTY_PET_MONEY[item.name] || TITAN_PET_MONEY[item.name] || FROSTWAY_EXTRA_MONEY[item.name] || FESTIVE_PET_MONEY[item.name]) { // 💥 Bounty Experiments（data/gunnerShop.js BOUNTY_PET_MONEY）、🏔️ Mountain Titan（data/titan.js）一樣
    const [lo, hi] = DIVE_PET_MONEY[item.name] || BOUNTY_PET_MONEY[item.name] || TITAN_PET_MONEY[item.name] || FROSTWAY_EXTRA_MONEY[item.name] || FESTIVE_PET_MONEY[item.name];
    item.money = Math.round((lo + Math.random() * (hi - lo)) / 1e5) * 1e5;
    return item.money;
  }
  if (item.name !== 'Cosmic Arcadragon' && item.name !== XENOARCH_REX && item.name !== ULTIMATE_PET) return undefined;
  // 🧬 Xenoarch Rex（XENOARCH_MONEY）、🗝️ ULTIMATE Fusion 寵物（ULTIMATE_MONEY，Issue #38）—— 數字喺 data/fusion.js
  const [lo, hi] = item.name === XENOARCH_REX ? XENOARCH_MONEY : item.name === ULTIMATE_PET ? ULTIMATE_MONEY : ARCADRAGON_MONEY;
  item.money = Math.round((lo + Math.random() * (hi - lo)) / 1e6) * 1e6;
  return item.money;
} // Fuse 寵物有自己定好嘅 money；🔥 Fire ×4、🌑 Eclipse ×6（可以疊）

// 💰 Issue #38（小朋友 2026-12-10：「show all money per sec base the pet makes … stabilize the economy」）
// 一種寵物嘅「基本」$/秒（冇變異、冇 boost、冇 Safety Zoo 加成）：{ lo, hi }（最輕 → 最重）；「你最勁寵物 × N」嗰啲 → { mult }
export function baseMoneyRange(a, rarity = a.rarity || 'Common') {
  if (BEST_MULT[a.name]) return { mult: BEST_MULT[a.name] };
  if (isChristmasCommon({ name: a.name, rarity })) return { lo: EVENT_COMMON_MONEY[0], hi: EVENT_COMMON_MONEY[1] };
  const t = OP_PET_MONEY[a.name] || AA_PET_MONEY[a.name] || MINI_PET_MONEY[a.name] || DIVE_PET_MONEY[a.name] || BOUNTY_PET_MONEY[a.name] || TITAN_PET_MONEY[a.name] || FROSTWAY_EXTRA_MONEY[a.name] || FESTIVE_PET_MONEY[a.name]
    || (a.name === 'Cosmic Arcadragon' ? ARCADRAGON_MONEY : a.name === XENOARCH_REX ? XENOARCH_MONEY : a.name === ULTIMATE_PET ? ULTIMATE_MONEY : null);
  if (t) return { lo: t[0], hi: t[1] };
  const [k0, k1] = a.kg || [1, 1];
  const at = (kg) => itemMoney({ name: a.name, biome: a.biome, rarity, kg });
  return { lo: at(k0), hi: at(k1) };
}
// 越重越大隻：同一種動物，最輕嗰隻 ×0.8，最重嗰隻 ×1.25（小朋友：大細要跟重量）
export function kgScale(item) {
  const a = findAnimal(item.name);
  const [lo, hi] = a.kg;
  const t = hi > lo ? Math.min(1, Math.max(0, (kgOf(item) - lo) / (hi - lo))) : 0.5;
  return (0.8 + t * 0.45) * (a.xmas || a.crate || a.milestone ? XMAS_PET_SIZE : 1); // 🐉 Issue #41 v3：Frostway 寵物大隻啲
}
