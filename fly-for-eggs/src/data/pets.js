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
  // 第 2 階段之後嘅生態區（已經揀好，等開放）
  dunes: {
    Common: ['Hyacinth Macaw', 'Arctic Fox'],
    Uncommon: ['Sun Conure', 'Andean Cat'],
    Rare: ['Mountain Gorilla', 'Caribou'],
    Epic: ['California Condor', 'Bali Myna'],
    Legendary: ['Ethiopian Wolf', 'Philippine Eagle'],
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
};
