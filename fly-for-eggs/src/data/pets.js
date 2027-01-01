// 🐾 蛋會孵出邊隻寵物（借用 Animal Rescue 嘅寵物模型，名一定要同 Animal Rescue 一樣）
// Which pets hatch from each egg. Names must match Animal Rescue pets (src/data/animals.js),
// or the original dragon pets in fly-for-eggs/src/dragonPets.js (peaks / midas).
// PETS[生態區 id][稀有度] = 名單（隨機揀一隻）
export const PETS = {
  forest: {
    Common: ['Giant Panda', 'Slow Loris', 'Andean Bear', 'Takin'],
    Uncommon: ['Red Panda', 'Pangolin', 'Volcano Rabbit', 'Himalayan Musk Deer'],
    Rare: ['Okapi', 'Mountain Gorilla', 'Sumatran Orangutan', 'Pyrenean Desman'],
    Epic: ['Sumatran Tiger', 'Golden Snub-nosed Monkey', 'Bornean Orangutan'],
  },
  // 🏜️ 沙漠動物（Animal Rescue Catch & Tame 嗰批）
  dunes: {
    Common: ['Meerkat', 'Roadrunner', 'Dromedary'],
    Uncommon: ['Fennec Fox', 'Sand Cat', 'Warthog'],
    Rare: ['Desert Tortoise', 'Gila Monster', 'Ostrich'],
    Epic: ['Arabian Oryx', 'Giraffe', 'California Condor'],
    Legendary: ['Camel', 'Addax', 'Cheetah'],
  },
  // 🍄 森林深處（Catch & Tame taiga + 魔法王國寵物）
  hollow: {
    Common: ['Snowshoe Hare', 'Red Fox', 'Reindeer'],
    Uncommon: ['Lynx', 'Grey Wolf', 'Wolverine'],
    Rare: ['Moose', 'Brown Bear', 'Citadel Snail'],
    Epic: ['Bison', 'Uncoiled Armadillo', 'Gem Dragon'],
    Legendary: ['Siberian Tiger', 'Kitsune Of Runes', 'Dreadscale'],
  },
  // 🌊 海洋動物
  abyss: {
    Common: ['Sea Turtle', 'Dugong', 'Ringed Seal'],
    Uncommon: ['Manta Ray', 'Atlantic Puffin', 'Beluga Whale'],
    Rare: ['Narwhal', 'Puffaball', 'Dunkleosteus'],
    Epic: ['Whale Shark', 'Blue Whale'],
    Legendary: ['Scalloped Hammerhead Shark', 'Vaquita', 'Walrus'],
  },
  // 🏔️ 冰雪動物（Animal Rescue 北極 + Winter Tundra）
  frosty: {
    Common: ['Arctic Fox', 'Emperor Penguin', 'Flurry Hare'],
    Uncommon: ['Snowy Owl', 'Caribou', 'Frostwing Owl'],
    Rare: ['Tundra Ox', 'Mammoth'],
    Epic: ['Snowy Wyvern', 'Polar Bear'],
    Legendary: ['Glacierhorn Rhino', 'Frost Leopardess', 'Snow Leopard'],
    Mythic: ['Glacier Emperor', 'Glaciernorath'],
  },
  // 🌋 火／隕石寵物
  molten: {
    Common: ['Imp', 'Volcano Rabbit', 'Toro'],
    Uncommon: ['Lava Bloom', 'Meteoric Soul'],
    Rare: ['Lava Cerberus', 'Meteor Elephant'],
    Epic: ['Skeleton Horseman', 'Meteor Golem Bros', 'Meteoric Walrus'],
    Legendary: ['Meteor Dragon', 'Demonic Whale'],
    Mythic: ['Cosmic Arcadragon', 'The Golden Tyrant'],
  },
  // ☢️ 變種怪獸（Animal Rescue Halloween + Fuse 寵物）
  toxic: {
    Common: ['Toadstool', 'Hooded Gerbil', 'Whiskers'],
    Uncommon: ['Patchwork Imp', 'Hollow Bat', 'Scarecrow'],
    Rare: ['Haunted Scorpio', 'Crowshade', 'Rhinoblade'],
    Epic: ['Graveyard Brute', 'Mimic Chest', 'Pumpkin Golem'],
    Legendary: ['Ghost Reaper', 'Spirit Knight', 'Soul Phantom'],
    Mythic: ['Endangered Combination', 'Hexed Pumpkin'],
    Eternal: ['Xenoarch Rex', 'Yule Leviathan Rex'],
  },
  // 🐉 Dragon Peaks（2027-01-01，原創寵物，模型喺 fly-for-eggs/src/dragonPets.js）
  peaks: {
    Common: ['Pebble Drakeling', 'Crag Lizard'],
    Uncommon: ['Windscale Whelp', 'Peak Griffling'],
    Rare: ['Stormhorn Drake', 'Boulder Wyrmling'],
    Epic: ['Skyridge Wyvern', 'Thunderclaw Griffin'],
    Legendary: ['Crystalspine Drake', 'Cloudsplitter Serpent'],
    Mythic: ['Peakfire Elder', 'Aurora Wyvern'],
    Eternal: ['Summit Sovereign'],
    Divine: ['Celestial Skywyrm'],
  },
  // 🪙 Dragon Midas（金龍寶藏世界）
  midas: {
    Common: ['Coin Beetle', 'Gilded Gecko'],
    Uncommon: ['Goldleaf Drakeling', 'Nugget Golem'],
    Rare: ['Jewel Serpent', 'Crown Griffin'],
    Epic: ['Hoard Wyvern', 'Chalice Golem'],
    Legendary: ['Gilded Drake', 'Ruby-Eye Wyrm'],
    Mythic: ['Sovereign Goldwing', 'Treasure Titan'],
    Eternal: ['Aurum Elder Dragon'],
    Divine: ['Divine Midas Dragon', 'Halo Goldwyrm'],
  },
};

// 每隻寵物嘅 emoji（Index、面板用）
export const PET_EMOJI = {
  'Giant Panda': '🐼', 'Slow Loris': '🐒', 'Andean Bear': '🐻', Takin: '🐂',
  'Red Panda': '🦝', Pangolin: '🦔', 'Volcano Rabbit': '🐇', 'Himalayan Musk Deer': '🦌',
  Okapi: '🦓', 'Mountain Gorilla': '🦍', 'Sumatran Orangutan': '🦧', 'Pyrenean Desman': '🐀',
  'Sumatran Tiger': '🐅', 'Golden Snub-nosed Monkey': '🐵', 'Bornean Orangutan': '🦧',
  'Hyacinth Macaw': '🦜', 'Arctic Fox': '🦊', 'Sun Conure': '🦜', 'Andean Cat': '🐈', Caribou: '🦌',
  'California Condor': '🦅', 'Bali Myna': '🐦', 'Ethiopian Wolf': '🐺', 'Philippine Eagle': '🦅',
  Meerkat: '🦦', Roadrunner: '🐦', Dromedary: '🐪', 'Fennec Fox': '🦊', 'Sand Cat': '🐈', Warthog: '🐗',
  'Desert Tortoise': '🐢', 'Gila Monster': '🦎', Ostrich: '🪶', 'Arabian Oryx': '🦌', Giraffe: '🦒', Camel: '🐫', Addax: '🐐', Cheetah: '🐆',
  'Snowshoe Hare': '🐇', 'Red Fox': '🦊', Reindeer: '🦌', Lynx: '🐈', 'Grey Wolf': '🐺', Wolverine: '🦡', Moose: '🫎', 'Brown Bear': '🐻',
  'Sea Turtle': '🐢', Dugong: '🐄', 'Ringed Seal': '🦭', 'Manta Ray': '🐟', 'Atlantic Puffin': '🐧', 'Beluga Whale': '🐳', Narwhal: '🐋', Puffaball: '🐡', Dunkleosteus: '🐟',
  'Whale Shark': '🦈', 'Blue Whale': '🐋', 'Scalloped Hammerhead Shark': '🦈', Vaquita: '🐬', Walrus: '🦭',
  'Arctic Fox': '🦊', 'Emperor Penguin': '🐧', 'Flurry Hare': '🐇', 'Snowy Owl': '🦉', Caribou: '🦌', 'Frostwing Owl': '🦉', 'Tundra Ox': '🐂', Mammoth: '🦣',
  'Snowy Wyvern': '🐉', 'Polar Bear': '🐻‍❄️', 'Glacierhorn Rhino': '🦏', 'Frost Leopardess': '🐆', 'Snow Leopard': '🐆', 'Glacier Emperor': '🐧', Glaciernorath: '🐲',
  Imp: '😈', 'Volcano Rabbit': '🐇', Toro: '🐂', 'Lava Bloom': '🌺', 'Meteoric Soul': '☄️', 'Lava Cerberus': '🐕', 'Meteor Elephant': '🐘', 'Skeleton Horseman': '💀',
  'Meteor Golem Bros': '🗿', 'Meteoric Walrus': '🦭', 'Meteor Dragon': '🐉', 'Demonic Whale': '🐋', 'Cosmic Arcadragon': '🐲', 'The Golden Tyrant': '🦖',
  Toadstool: '🍄', 'Hooded Gerbil': '🐭', Whiskers: '🐱', 'Patchwork Imp': '👺', 'Hollow Bat': '🦇', Scarecrow: '🎃', 'Haunted Scorpio': '🦂', Crowshade: '🐦‍⬛', Rhinoblade: '🦏',
  'Graveyard Brute': '🧟', 'Mimic Chest': '📦', 'Pumpkin Golem': '🎃', 'Ghost Reaper': '👻', 'Spirit Knight': '⚔️', 'Soul Phantom': '👻', 'Endangered Combination': '🧬', 'Hexed Pumpkin': '🎃',
  'Xenoarch Rex': '🦖', 'Yule Leviathan Rex': '🐉',
  'Pebble Drakeling': '🦎', 'Crag Lizard': '🦎', 'Windscale Whelp': '🐉', 'Peak Griffling': '🦅', 'Stormhorn Drake': '🐉', 'Boulder Wyrmling': '🪨',
  'Skyridge Wyvern': '🐉', 'Thunderclaw Griffin': '🦅', 'Crystalspine Drake': '💎', 'Cloudsplitter Serpent': '🌩️', 'Peakfire Elder': '🔥', 'Aurora Wyvern': '🌌',
  'Summit Sovereign': '🏔️', 'Celestial Skywyrm': '✨',
  'Coin Beetle': '🪲', 'Gilded Gecko': '🦎', 'Goldleaf Drakeling': '🐉', 'Nugget Golem': '🗿', 'Jewel Serpent': '💍', 'Crown Griffin': '👑',
  'Hoard Wyvern': '🐉', 'Chalice Golem': '🏆', 'Gilded Drake': '🐲', 'Ruby-Eye Wyrm': '♦️', 'Sovereign Goldwing': '🪽', 'Treasure Titan': '💰',
  'Aurum Elder Dragon': '🐲', 'Divine Midas Dragon': '👼', 'Halo Goldwyrm': '😇',
  'Citadel Snail': '🐌', Bison: '🦬', 'Uncoiled Armadillo': '🦔', 'Gem Dragon': '🐉', 'Siberian Tiger': '🐅', 'Kitsune Of Runes': '🦊', Dreadscale: '🐲',
};
