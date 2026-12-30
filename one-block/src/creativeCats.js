// 🎨 Item categories shared by the Creative inventory tab (ui.js) and the admin item grid (admin.js).
import { ITEMS } from './data/items.js';
import { BLOCK_LIST } from './data/blocks.js';
import { GUNS } from './data/balance.js';

export const CREATIVE_TABS = [['all', '🔎', 'All'], ['wood', '🪵', 'Wood & Stone'], ['ores', '⛏️', 'Ores & Materials'], ['fight', '⚔️', 'Fighting & Armour'], ['tools', '🔧', 'Tools'], ['def', '🛡️', 'Defence'], ['deco', '🎨', 'Decoration'], ['food', '🍞', 'Food'], ['eggs', '🥚', 'Spawn Eggs']];

export function creativeCat(it) {
  const b = it.block && BLOCK_LIST.find((x) => x.id === it.block);
  if (it.spawnEgg) return 'eggs';
  if (it.gun || it.ammo || it.armour || it.attach || it.shield || it.tool === 'sword') return 'fight';
  if (it.tool || it.striker || it.reinforcer || it.maxDur || it.villagerTool || it.autoMiner || it.worldmender || it.structureTool) return 'tools';
  if (it.food || it.heal || it.tonic) return 'food';
  if (b && (b.defence || b.reinforced)) return 'def';
  if (b && (b.stairs || b.low || b.cutout || b.torch || b.lamp || b.use === 'door' || b.use === 'bed' || /door|glass|brick|lamp|torch|bed|slab|stair/i.test(b.id))) return 'deco';
  return b ? 'wood' : 'ores';
}

/* a full stack of an item, ready to put in a slot (guns come loaded, tools at full durability) */
export function fullStack(id) {
  const it = ITEMS[id];
  const s = { id, n: it.gun ? 1 : it.stack || 64 };
  if (it.gun) s.loaded = GUNS[it.gun]?.mag || 0;
  if (it.maxDur) s.dur = it.maxDur;
  return s;
}
