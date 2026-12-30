// 🧪 Can every item actually be GOT in the game? (kid: "I CANT GET ANY GLASS")
// Walks the recipe graph from what the One Block, Loot Crates, Night Caches, monsters, animals, crops and
// villagers give you, through the Kiln, Workbench, Gun Smith, Ammo Table, Defence Bench and Attachment Table.
// Run:  node one-block/tools/check-obtainable.mjs
import { PROFESSIONS, ITEMS, RECIPES, GUNSMITH, AMMO_RECIPES, SMELT, CHEST_LOOT, NIGHT_CACHE_LOOT, TRADES, GUN_WEIGHTS, BLOOD_MOON_GUNS, CINDER_CHEST_LOOT } from '../src/data/items.js';
import { ONE_BLOCK_PHASES, DEFENCE_RECIPES, ATTACH_RECIPES } from '../src/data/balance.js';
import { BLOCKS, RARE_BLOCKS } from '../src/data/blocks.js';

const have = new Map(); // item -> where it first came from
const add = (id, why) => { if (id && ITEMS[id] && !have.has(id)) { have.set(id, why); return true; } return false; };
// what a block gives when broken (its drop, or itself)
const dropOf = (id) => { const b = BLOCKS[id]; if (!b) return id; return b.drop === undefined ? id : b.drop; };

// 1) sources
for (const ph of ONE_BLOCK_PHASES) {
  if (ph.weights === 'any') continue;
  for (const id of Object.keys(ph.weights)) add(dropOf(id), `One Block (${ph.name})`);
}
for (const id of RARE_BLOCKS) add(dropOf(id), 'One Block (rare tech block)');
for (const [id] of CHEST_LOOT) add(id, 'Loot Crate');
for (const [id] of NIGHT_CACHE_LOOT) add(id, 'Night Cache');
for (const row of GUN_WEIGHTS) for (const id of Object.keys(row)) add(id, 'Loot Crate / Night Cache gun');
for (const id of Object.keys(BLOOD_MOON_GUNS)) add(id, 'Blood Moon gun');
for (const id of ['milk', 'egg', 'truffle']) add(id, 'animals');
for (const id of ['rawChicken', 'rawMutton', 'rawBeef', 'rawPork', 'feather']) add(id, 'farm animals beaten with melee (v22)');
for (const id of ['wheatSeeds', 'carrot', 'potato', 'pumpkinSeeds', 'wheat', 'duskberry', 'sapling']) add(id, 'Forest seeds / crops / leaves');
for (const id of ['rounds9mm', 'shells12', 'rounds556', 'emerald', 'sootLump', 'blastPowder', 'gunmetalScrap', 'mendKit', 'gunmetalIngot', 'goldIngot']) add(id, 'monster drops');
// 🌍 Wild World terrain (v12)
for (const id of ['flowerRed', 'flowerYellow', 'flowerBlue', 'pineLeaves', 'paleLog', 'paleLeaves', 'duskLog', 'duskLeaves', 'bogLog', 'bogLeaves', 'driftLog', 'pineLog', 'gloomleaf', 'cobble', 'duneSand', 'gravel', 'clay', 'rimeIce', 'frostpack', 'cactus', 'sandstone']) add(dropOf(id), 'Wild World terrain');
// 🦇🧊 v14: Stalastone caves + icy biomes
for (const id of ['stalastone', 'stalactite', 'stalagmite', 'packedIce', 'glacierIce']) add(dropOf(id), 'Wild World terrain (v14)');
for (const id of ['mossyCobble', 'ruinChest', 'rail']) add(dropOf(id), 'Wild World structures (v18)');
for (const id of ['rail']) add(dropOf(id), 'Wild World mineshafts');
for (const id of ['woodFence', 'bookshelf', 'lectern', 'anvil', 'dirtPath', 'carpetRed', 'flowerPot', 'emeraldOre']) add(dropOf(id), 'Wild World villages (v20)');
add('obsidite', 'Wild World deep caves (v14b, next to lava)');
for (const id of ['caveMoss', 'glowvine', 'glowvineBerry', 'bloombush', 'bloombushFlower', 'droopleaf', 'droopleafStem']) add(dropOf(id), 'Wild World Lush Caves (v19)');
for (const id of Object.keys(ITEMS)) if (ITEMS[id].spawnEgg) add(id, 'Admin item grid / Creative (v21 spawn eggs; a few animal eggs are rare loot)');
for (const id of Object.keys(ITEMS)) if (ITEMS[id].creativeOnly) add(id, 'Creative only (admin / Creative item grid, v49E)');
add('lootCrate', 'One Block'); add('torch', 'start'); add('mossyTurf', 'One Block (Forest: mossy turf drops itself)');

// 2) grow it: trades, kiln, all the crafting stations, until nothing new
const canPay = (cost) => Object.keys(cost).every((k) => have.has(k));
let grew = true;
while (grew) {
  grew = false;
  for (const t of TRADES) if (canPay(t.give)) grew = add(t.get[0], 'Villager trade') || grew;
  for (const P of Object.values(PROFESSIONS)) for (const t of P.trades) if (canPay(t.give)) grew = add(t.get[0], `${P.name} trade (v20)`) || grew;
  // 🔥 v14b: once you can build + light a portal (Obsidite + Ember Striker), the Cinderdeep gives all of this
  if (have.has('obsidite') && have.has('emberStriker')) {
    for (const id of ['cinderRock', 'basalt', 'gloomsand', 'emberStem', 'emberCap', 'gloamStem', 'gloamCap', 'gleamrock', 'cindershardOre', 'duskforgeOre', 'cinderBrick', 'ashBlock', 'emberiteOre', 'glowshroom', 'cinderChest']) grew = add(dropOf(id), 'The Cinderdeep (terrain)') || grew;
    for (const id of ['emberRod', 'cindershard', 'duskforgeScrap', 'emberPowder']) grew = add(id, 'The Cinderdeep (mob drops)') || grew;
    for (const [id] of CINDER_CHEST_LOOT) grew = add(id, 'Cinder Fortress chest') || grew;
  }
  for (const [a, b] of Object.entries(SMELT)) if (have.has(a)) grew = add(b, `Kiln (smelt ${a})`) || grew;
  for (const r of RECIPES) if (Object.values(r.key).every((k) => have.has(k))) grew = add(r.out, 'Workbench / crafting') || grew;
  for (const [id, cost] of Object.entries(GUNSMITH)) if (canPay(cost)) grew = add(id, 'Gun Smith') || grew;
  for (const [id, r] of Object.entries(AMMO_RECIPES)) if (canPay(r.cost)) grew = add(id, 'Ammo Table') || grew;
  for (const [id, r] of Object.entries(DEFENCE_RECIPES)) if (canPay(r.cost)) grew = add(id, 'Defence Bench') || grew;
  for (const [id, cost] of Object.entries(ATTACH_RECIPES)) if (canPay(cost)) grew = add(id, 'Attachment Table') || grew;
}

// 3) report
const skip = new Set(['oneBlock', 'nightCache', 'hubButton', 'hubStone', 'bedHead', 'keypadDoorOpen', 'woodDoorOpen', 'laserHotOn']);
// blocks that drop something else (ores → raw ore) don't need to be items, unless a recipe needs them
const needed = new Set();
for (const r of RECIPES) Object.values(r.key).forEach((k) => needed.add(k));
for (const c of [...Object.values(GUNSMITH), ...Object.values(AMMO_RECIPES).map((r) => r.cost), ...Object.values(DEFENCE_RECIPES).map((r) => r.cost), ...Object.values(ATTACH_RECIPES), ...TRADES.map((t) => t.give)]) Object.keys(c).forEach((k) => needed.add(k));
Object.keys(SMELT).forEach((k) => needed.add(k));
const dropsOther = (id) => BLOCKS[id] && BLOCKS[id].drop !== undefined && BLOCKS[id].drop !== id;
const missing = Object.keys(ITEMS).filter((id) => !have.has(id) && !skip.has(id) && !/^crop|Open$|^hub/.test(id) && (!dropsOther(id) || needed.has(id)));
console.log(`✅ obtainable: ${have.size} items`);
for (const id of ['duneSand', 'glass', 'attachTable', 'reinforcedGlass', 'scope4x', 'secCamera', 'camMonitor', 'voidboreCore', 'autoMiner', 'worldmender', 'structureTool']) console.log(`   ${id.padEnd(16)} ← ${have.get(id) || '❌ NOT OBTAINABLE'}`);
if (missing.length) { console.log(`❌ NOT obtainable (${missing.length}):`, missing.join(', ')); process.exitCode = 1; }
else console.log('🎉 every item can be got!');
