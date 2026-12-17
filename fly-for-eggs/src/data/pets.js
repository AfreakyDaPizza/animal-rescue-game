// 🐾 蛋會孵出邊隻寵物（借用 Animal Rescue 嘅寵物模型，名一定要同 Animal Rescue 一樣）
// Which pets hatch from each egg. Names must match Animal Rescue pets (src/data/animals.js).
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
  'Citadel Snail': '🐌', Bison: '🦬', 'Uncoiled Armadillo': '🦔', 'Gem Dragon': '🐉', 'Siberian Tiger': '🐅', 'Kitsune Of Runes': '🦊', Dreadscale: '🐲',
};
