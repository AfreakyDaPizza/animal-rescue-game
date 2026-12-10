// 🌊 Krampus' Dimension 第 2 部分：聖誕海底潛水寵物（Rud 帶你潛水）
// 模型喺 src/dimension/dive/divePets.js；寵物 biome 10（同 Winter Tundra／聖誕寵物一樣）
// 💰 The kid can change these numbers! DIVE_PET_MONEY = money per second [lowest, highest] (2e6 = $2M/s, 1.2e9 = $1.2B/s).
//    Each pet picks one number in its range the first time it is counted and keeps it.
//    For comparison: Christmas mini game Mythics $25M–$45M/s, Taiga Golem $50M–$80M/s, Xenoarch Rex $1.5B–$2B/s.
const MAGIC = 'Magical (not a real animal!)';

export const FISCH = 'Fisch';
export const ABYSSAL_ICEJAW = 'Abyssal Icejaw';

export const DIVE_PETS = [
  { name: FISCH, rarity: 'Common', kg: [0.5, 1.5], emoji: '🐟', status: MAGIC,
    fact: 'The first pet you find on your dive! A candy-cane fish in a Santa hat. Real Atlantic Cod were fished so much that some groups nearly disappeared.' },
  { name: 'Candy Cane Shrimp', rarity: 'Common', kg: [0.02, 0.06], emoji: '🦐', status: MAGIC,
    fact: 'Striped like a candy cane! Real cleaner shrimp run "car washes" on coral reefs, eating the tiny bugs off big fish.' },
  { name: 'Jingle Jellyfish', rarity: 'Rare', kg: [1, 4], emoji: '🪼', status: MAGIC,
    fact: 'It has a golden bell inside and jingles when it swims! Real jellyfish have no brain, no heart and no bones - and they have lived on Earth longer than dinosaurs.' },
  { name: 'Gingerbread Crab', rarity: 'Rare', kg: [0.5, 2], emoji: '🦀', status: MAGIC,
    fact: 'Smells like cookies, with icing on its shell! Real crabs walk sideways, and the Japanese Spider Crab can be almost 4 metres wide.' },
  { name: 'Elf Seal Pup', rarity: 'Rare', kg: [10, 25], emoji: '🦭', status: MAGIC,
    fact: 'Santa\'s littlest helper! Real Harp Seal pups are born with fluffy white fur on the sea ice - and they need that ice to grow up.' },
  { name: 'Ornament Pufferfish', rarity: 'Epic', kg: [1, 3], emoji: '🐡', status: MAGIC,
    fact: 'Puffs up into a shiny Christmas ornament! Real pufferfish fill up with water to look too big to eat.' },
  { name: 'Snowflake Seahorse', rarity: 'Epic', kg: [0.05, 0.2], emoji: '❄️', status: MAGIC,
    fact: 'Wears a glowing snowflake crown! In real seahorses the DAD carries the babies. Many seahorses are Vulnerable because their seagrass homes are disappearing.' },
  { name: 'Present Turtle', rarity: 'Legendary', kg: [80, 160], emoji: '🐢', status: MAGIC,
    fact: 'Its shell is a wrapped present! Real Hawksbill Sea Turtles are Critically Endangered, and plastic bags in the sea look like jellyfish to hungry turtles.' },
  { name: 'Wreath Octopus', rarity: 'Legendary', kg: [5, 15], emoji: '🐙', status: MAGIC,
    fact: 'Wears a twinkly Christmas wreath! Real octopuses have 3 hearts, blue blood and can change colour in a blink.' },
  { name: 'Frosty Narwhal Calf', rarity: 'Mythic', kg: [80, 150], emoji: '🐋', status: MAGIC,
    fact: 'A baby narwhal with a glowing ice tusk! A real narwhal tusk is a long tooth that can feel the water. Narwhals need cold Arctic seas.' },
  { name: 'Aurora Manta', rarity: 'Mythic', kg: [300, 900], emoji: '🌠', status: MAGIC,
    fact: 'The northern lights shine on its wings! Real Giant Manta Rays are Endangered, and they have the biggest brain of any fish.' },
  { name: ABYSSAL_ICEJAW, rarity: 'Eternal', kg: [4000, 7000], emoji: '🐉', status: MAGIC,
    fact: 'The king of the frozen deep: a dragon-eel made of living ice crystal! Just a legend - but the real deep sea is full of glowing animals, and scientists find new ones every year.' },
].map((p) => ({ ...p, biome: 10, magical: true, dive: true }));

export const DIVE_PET_MONEY = {
  // Issue #38 (kid 2026-12-10: "CANDY CANE SHRIMP COMMON THAT MAKES 5MIL DOESNT MAKE SENSE"): Commons/Rares/Epics made much smaller
  [FISCH]: [150e3, 300e3],
  'Candy Cane Shrimp': [150e3, 300e3],
  'Jingle Jellyfish': [400e3, 700e3],
  'Gingerbread Crab': [400e3, 700e3],
  'Elf Seal Pup': [400e3, 700e3],
  'Ornament Pufferfish': [0.9e6, 1.5e6],
  'Snowflake Seahorse': [0.9e6, 1.5e6],
  'Present Turtle': [30e6, 50e6],
  'Wreath Octopus': [30e6, 50e6],
  'Frosty Narwhal Calf': [90e6, 140e6],
  'Aurora Manta': [90e6, 140e6],
  [ABYSSAL_ICEJAW]: [1.2e9, 1.6e9], // 🐉 best dive pet by far
};
