// 🎒 Snowy Bunker 物品表（Issue #33）：背包（inventoryUI.js）、物資箱（city.js 個箱 + bunker.js 抽 Loot）、合成都用
//
// 一格嘢（stack）= { id, n }，槍多咗 { ammo（彈匣入面仲有幾多）, att: { scope, mag, grip, muzzle } }
//   近戰武器／盔甲可以有 { dur }（耐用度；冇 = 新）
//
// ITEMS[id] = { name, emoji, kind, stack（一格最多幾多）, rarity, desc, ... }
//   kind：'gun' | 'melee' | 'ammo' | 'heal' | 'food' | 'armour' | 'material' | 'throwable' | 'attachment' | 'tool'
//   heal：{ heal（加幾多 HP）, use（用幾耐秒）, maxTo?（最多醫到幾多 %） }；food：{ food（加幾多肚餓）, use }
//   armour：{ slot: 'head'|'chest'|'legs'|'feet', armour（擋幾多 %，四件加埋） , dur }
//   throwable：{ damage, radius, fuse }
//   樣：emoji 先；槍／近戰／配件嘅相由 gunModels.js 嘅 gunIcon(id) 畫（itemIcon 會自動揀）

import { AMMO_TYPES, GUNS, MELEES, ATTACHMENTS } from '../data/bunkerGuns.js';

export const ITEMS = {
  // ---- 醫療（小朋友：「you can't regenerate by full hunger you'll need med kits bandages」）----
  bandage: { name: 'Bandage', emoji: '🩹', kind: 'heal', stack: 10, heal: 15, use: 2.5, maxTo: 75, rarity: 'Common', desc: 'Heals 15 HP (up to 75%).' },
  medkit: { name: 'Med Kit', emoji: '🧰', kind: 'heal', stack: 3, heal: 100, use: 6, rarity: 'Rare', desc: 'Heals you to full HP.' },
  painkiller: { name: 'Warm Tea', emoji: '🍵', kind: 'heal', stack: 5, heal: 0, regen: 40, use: 3, rarity: 'Uncommon', desc: 'Slowly heals 40 HP over 20 seconds.' },
  // ---- 食物（肚餓）----
  beans: { name: 'Canned Beans', emoji: '🥫', kind: 'food', stack: 8, food: 35, use: 2, rarity: 'Common', desc: '+35 food.' },
  chocolate: { name: 'Chocolate Bar', emoji: '🍫', kind: 'food', stack: 10, food: 18, use: 1, rarity: 'Common', desc: '+18 food.' },
  soup: { name: 'Hot Soup', emoji: '🍲', kind: 'food', stack: 4, food: 70, use: 3, rarity: 'Uncommon', desc: '+70 food and warms you up.' },
  cookie: { name: 'Gingerbread Cookie', emoji: '🍪', kind: 'food', stack: 12, food: 12, use: 0.8, rarity: 'Common', desc: '+12 food.' },
  // ---- 材料（合成用）----
  cloth: { name: 'Cloth', emoji: '🧵', kind: 'material', stack: 30, rarity: 'Common', desc: 'Craft bandages.' },
  herbs: { name: 'Frost Herbs', emoji: '🌿', kind: 'material', stack: 30, rarity: 'Common', desc: 'Craft med kits and tea.' },
  scrap: { name: 'Scrap', emoji: '🔩', kind: 'material', stack: 64, rarity: 'Common', desc: 'Craft armour, ammo and builder stuff.' },
  gunpowder: { name: 'Gunpowder', emoji: '🧂', kind: 'material', stack: 64, rarity: 'Uncommon', desc: 'Craft ammo and grenades.' },
  wood: { name: 'Planks', emoji: '🪵', kind: 'material', stack: 64, rarity: 'Common', desc: 'Craft arrows and barricades.' },
  iceCore: { name: 'Ice Core', emoji: '💠', kind: 'material', stack: 16, rarity: 'Epic', desc: 'Dropped by big ice monsters. Craft the best armour.' },
  // ---- 盔甲（Minecraft 款 4 格）----
  scrapHelmet: { name: 'Scrap Helmet', emoji: '⛑️', kind: 'armour', slot: 'head', armour: 8, dur: 60, stack: 1, rarity: 'Common', desc: 'Blocks 8% damage.' },
  scrapVest: { name: 'Scrap Vest', emoji: '🦺', kind: 'armour', slot: 'chest', armour: 16, dur: 90, stack: 1, rarity: 'Common', desc: 'Blocks 16% damage.' },
  scrapPants: { name: 'Scrap Pants', emoji: '👖', kind: 'armour', slot: 'legs', armour: 10, dur: 70, stack: 1, rarity: 'Common', desc: 'Blocks 10% damage.' },
  snowBoots: { name: 'Snow Boots', emoji: '🥾', kind: 'armour', slot: 'feet', armour: 6, dur: 60, speed: 0.05, stack: 1, rarity: 'Common', desc: 'Blocks 6% damage, +5% speed.' },
  tacHelmet: { name: 'Tactical Helmet', emoji: '🪖', kind: 'armour', slot: 'head', armour: 14, dur: 120, stack: 1, rarity: 'Rare', desc: 'Blocks 14% damage.' },
  tacVest: { name: 'Tactical Vest', emoji: '🥋', kind: 'armour', slot: 'chest', armour: 26, dur: 160, stack: 1, rarity: 'Rare', desc: 'Blocks 26% damage.' },
  frostHelmet: { name: 'Frostforged Helmet', emoji: '👑', kind: 'armour', slot: 'head', armour: 18, dur: 220, stack: 1, rarity: 'Legendary', desc: 'Ice Core armour. Blocks 18% damage.' },
  frostPlate: { name: 'Frostforged Plate', emoji: '🛡️', kind: 'armour', slot: 'chest', armour: 32, dur: 300, stack: 1, rarity: 'Legendary', desc: 'Ice Core armour. Blocks 32% damage.' },
  frostLegs: { name: 'Frostforged Legs', emoji: '🧊', kind: 'armour', slot: 'legs', armour: 20, dur: 250, stack: 1, rarity: 'Legendary', desc: 'Ice Core armour. Blocks 20% damage.' },
  frostBoots: { name: 'Frostforged Boots', emoji: '❄️', kind: 'armour', slot: 'feet', armour: 12, dur: 220, speed: 0.08, stack: 1, rarity: 'Legendary', desc: 'Blocks 12% damage, +8% speed.' },
  // ---- 掟嘅嘢 ----
  grenade: { name: 'Frag Grenade', emoji: '💣', kind: 'throwable', stack: 5, damage: 140, radius: 6, fuse: 2.2, rarity: 'Rare', desc: 'Throw it! Big boom after 2 seconds.' },
  flare: { name: 'Fire Flare', emoji: '🧨', kind: 'throwable', stack: 5, damage: 50, radius: 4, fuse: 1.2, burn: 4, rarity: 'Uncommon', desc: 'Melts ice monsters around it.' },
  poisonDart: { name: 'Poison Dart', emoji: '🎯', kind: 'throwable', stack: 30, damage: 18, poison: 40, radius: 0, fuse: 0, rarity: 'Uncommon', desc: 'Ninja dart: poisons a monster (40 dmg over 5 s).' },
  // ---- 工具 ----
  flashlight: { name: 'Flashlight', emoji: '🔦', kind: 'tool', stack: 1, rarity: 'Common', desc: 'Hold it in your off hand to light up dark buildings.' },
  barricade: { name: 'Barricade Kit', emoji: '🚧', kind: 'tool', stack: 5, rarity: 'Uncommon', desc: 'Builder: place a wall that blocks monsters.' },
  turretKit: { name: 'Mini Turret Kit', emoji: '🗼', kind: 'tool', stack: 2, rarity: 'Epic', desc: 'Builder: place a turret that shoots monsters for 40 s.' },
  riotShield: { name: 'Riot Shield', emoji: '🛡', kind: 'tool', stack: 1, rarity: 'Epic', desc: 'Off hand: blocks 40% of damage from the front.' },
};

// 彈藥：由 AMMO_TYPES 自動整
for (const [id, a] of Object.entries(AMMO_TYPES)) {
  ITEMS[id] = { name: a.name, emoji: a.emoji, kind: 'ammo', stack: a.stack, box: a.box, rarity: 'Common', desc: 'Ammo.' };
}
// 槍／近戰／配件：由 data/bunkerGuns.js 自動整（gun 嘅資料喺嗰邊改）
export function syncWeaponItems() {
  for (const [id, g] of Object.entries(GUNS)) ITEMS[id] = { emoji: '🔫', ...g, name: g.name, kind: 'gun', stack: 1, rarity: g.rarity || 'Common', desc: g.desc || `${AMMO_TYPES[g.ammo]?.name || ''} • ${g.mag} rounds` };
  for (const [id, m] of Object.entries(MELEES)) ITEMS[id] = { emoji: '🔪', ...m, name: m.name, kind: 'melee', stack: 1, rarity: m.rarity || 'Common', desc: m.desc || `${m.damage} damage` };
  for (const [id, a] of Object.entries(ATTACHMENTS)) ITEMS[id] = { emoji: '🔧', ...a, name: a.name, kind: 'attachment', stack: 1, rarity: a.rarity || 'Uncommon', desc: a.desc || `${a.slot} attachment` };
}
syncWeaponItems();

export const itemOf = (stack) => (stack ? ITEMS[stack.id] : null);
export const maxStack = (id) => ITEMS[id]?.stack || 1;
export const BUNKER_RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

// ---- 🛠️ 合成（背包右邊 + 📖 配方書）----
// in：要咩材料；out：整到咩；class：淨係某個職業整到（冇 = 人人都得）
export const RECIPES = [
  { id: 'bandage', in: { cloth: 2 }, out: { id: 'bandage', n: 1 } },
  { id: 'medkit', in: { bandage: 2, herbs: 3 }, out: { id: 'medkit', n: 1 } },
  { id: 'painkiller', in: { herbs: 2 }, out: { id: 'painkiller', n: 1 } },
  { id: 'soup', in: { beans: 1, herbs: 1 }, out: { id: 'soup', n: 1 } },
  { id: 'pistolAmmo', in: { scrap: 1, gunpowder: 1 }, out: { id: 'pistolAmmo', n: 12 } },
  { id: 'lightAmmo', in: { scrap: 2, gunpowder: 1 }, out: { id: 'lightAmmo', n: 15 } },
  { id: 'rifleAmmo', in: { scrap: 2, gunpowder: 2 }, out: { id: 'rifleAmmo', n: 15 } },
  { id: 'shells', in: { scrap: 2, gunpowder: 2 }, out: { id: 'shells', n: 6 } },
  { id: 'sniperAmmo', in: { scrap: 3, gunpowder: 3 }, out: { id: 'sniperAmmo', n: 4 } },
  { id: 'arrows', in: { wood: 2, scrap: 1 }, out: { id: 'arrows', n: 6 } },
  { id: 'grenade', in: { scrap: 3, gunpowder: 4 }, out: { id: 'grenade', n: 1 } },
  { id: 'scrapHelmet', in: { scrap: 8 }, out: { id: 'scrapHelmet', n: 1 } },
  { id: 'scrapVest', in: { scrap: 14 }, out: { id: 'scrapVest', n: 1 } },
  { id: 'scrapPants', in: { scrap: 10 }, out: { id: 'scrapPants', n: 1 } },
  { id: 'snowBoots', in: { scrap: 5, cloth: 3 }, out: { id: 'snowBoots', n: 1 } },
  { id: 'frostHelmet', in: { iceCore: 3, scrap: 10 }, out: { id: 'frostHelmet', n: 1 } },
  { id: 'frostPlate', in: { iceCore: 5, scrap: 16 }, out: { id: 'frostPlate', n: 1 } },
  { id: 'frostLegs', in: { iceCore: 4, scrap: 12 }, out: { id: 'frostLegs', n: 1 } },
  { id: 'frostBoots', in: { iceCore: 2, scrap: 8 }, out: { id: 'frostBoots', n: 1 } },
  { id: 'barricade', in: { scrap: 6, wood: 4 }, out: { id: 'barricade', n: 1 }, class: 'builder' },
  { id: 'turretKit', in: { scrap: 20, gunpowder: 6 }, out: { id: 'turretKit', n: 1 }, class: 'builder' },
  { id: 'poisonDart', in: { herbs: 1, scrap: 1 }, out: { id: 'poisonDart', n: 4 }, class: 'ninja' },
  { id: 'medkitHealer', in: { cloth: 2, herbs: 2 }, out: { id: 'medkit', n: 1 }, class: 'healer' },
  { id: 'fuel', in: { gunpowder: 1, scrap: 1 }, out: { id: 'fuel', n: 40 }, class: 'flamethrower' },
];

// ---- 📦 物資箱 Loot（bunker.js 開箱嗰陣先抽；city.js 話個箱係咩 kind）----
// 每個表：[ [id, weight, nMin, nMax], ... ]；'@gun' / '@melee' / '@attachment' = 由 data/bunkerGuns.js 按 weight 抽一支
export const LOOT_TABLES = {
  chest: { rolls: [3, 5], table: [['@gun', 10, 1, 1], ['@melee', 7, 1, 1], ['@attachment', 6, 1, 1], ['@ammo', 22, 1, 1], ['bandage', 10, 1, 3], ['beans', 8, 1, 2], ['chocolate', 8, 1, 3], ['cloth', 8, 2, 5], ['scrap', 10, 2, 6], ['gunpowder', 6, 1, 4], ['herbs', 6, 1, 3], ['wood', 5, 2, 5], ['scrapHelmet', 2, 1, 1], ['scrapVest', 2, 1, 1], ['scrapPants', 2, 1, 1], ['snowBoots', 2, 1, 1], ['grenade', 2, 1, 1], ['flare', 3, 1, 2], ['flashlight', 2, 1, 1]] },
  ammo: { rolls: [3, 5], table: [['@ammo', 40, 1, 1], ['gunpowder', 6, 2, 5], ['scrap', 6, 2, 5], ['grenade', 3, 1, 2]] },
  med: { rolls: [2, 4], table: [['bandage', 20, 2, 4], ['medkit', 6, 1, 1], ['painkiller', 8, 1, 2], ['herbs', 10, 2, 4], ['cloth', 10, 2, 5], ['soup', 6, 1, 1]] },
  food: { rolls: [2, 4], table: [['beans', 20, 1, 3], ['chocolate', 20, 1, 4], ['cookie', 16, 2, 5], ['soup', 8, 1, 2]] },
  weapon: { rolls: [2, 3], table: [['@gun', 30, 1, 1], ['@melee', 12, 1, 1], ['@attachment', 14, 1, 1], ['@ammo', 20, 1, 1], ['tacHelmet', 3, 1, 1], ['tacVest', 3, 1, 1], ['riotShield', 1, 1, 1]] },
  boss: { rolls: [4, 6], table: [['@gun', 30, 1, 1], ['@attachment', 15, 1, 1], ['iceCore', 20, 1, 3], ['medkit', 10, 1, 2], ['tacHelmet', 5, 1, 1], ['tacVest', 5, 1, 1], ['frostHelmet', 2, 1, 1], ['frostPlate', 1, 1, 1]] },
};
