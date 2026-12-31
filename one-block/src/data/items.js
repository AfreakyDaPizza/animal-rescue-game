// 🎒 Items, crafting recipes, kiln recipes and loot tables.
import { BLOCK_LIST } from './blocks.js';
import { GUNS, ATTACHMENTS as ATT } from './balance.js';
import { MONSTERS } from './monsters.js';

export const ITEMS = {};
const add = (id, o) => (ITEMS[id] = { id, stack: 64, ...o });

// Block items (place them!)
const NOT_ITEMS = new Set(['woodDoorOpen', 'farmland', 'bedFoot', 'bedHead', ...['wheat', 'carrot', 'potato', 'pumpkin'].flatMap((c) => [0, 1, 2, 3].map((s) => `${c}Crop${s}`)), 'air', 'oneBlock', 'nightCache', 'hubPlanks', 'hubStone', 'hubGem', 'portalEasy', 'portalHard', 'hubButton', 'kilnLit', 'keypadDoorUp', 'keypadDoorUpOpen', 'woodDoorUp', 'woodDoorUpOpen', 'water', 'deepRock', 'boostRailOn', 'sparkdustOn', 'leverOn', 'sparkButtonOn', 'pressurePlateOn', 'sparkLampOn', 'waterFall', 'lavaFall', 'droopleafTilt', ...[1, 2, 3, 4, 5, 6, 7].map((l) => 'waterFlow' + l), ...[2, 4, 6].map((l) => 'lavaFlow' + l)]);
for (const b of BLOCK_LIST) if (!NOT_ITEMS.has(b.id)) add(b.id, { name: b.name, block: b.id });

// Materials
add('stick', { name: 'Stick', icon: 'stick' });
add('sootLump', { name: 'Coal', icon: 'lump', color: '#2b2b30', fuel: 8 });
add('rawIron', { name: 'Raw Iron', icon: 'nugget', color: '#b5714b' });
add('ironIngot', { name: 'Iron Ingot', icon: 'ingot', color: '#d8dde3' });
add('rawCopper', { name: 'Raw Copper', icon: 'nugget', color: '#d9824a' });
add('copperIngot', { name: 'Copper Ingot', icon: 'ingot', color: '#e08a4f' });
add('rawGold', { name: 'Raw Gold', icon: 'nugget', color: '#f2c94c' });
add('goldIngot', { name: 'Gold Ingot', icon: 'ingot', color: '#ffd54a' });
add('glimmerShard', { name: 'Glimmer Shard', icon: 'gem', color: '#ffd54a' });
add('gunmetalScrap', { name: 'Gunmetal Scrap', icon: 'nugget', color: '#58636d' });
add('gunmetalIngot', { name: 'Gunmetal Ingot', icon: 'ingot', color: '#5d6a78' });
// 🔩 v13: the Reinforcer — right-click any placed block to make it monster-proof (not crafted: found in loot, from villagers, 1 in your starting kit)
add('reinforcer1', { name: 'Reinforcer I', icon: 'reinforcer', color: '#8a939e', stack: 1, reinforcer: 1, maxDur: 64 });
add('reinforcer2', { name: 'Reinforcer II', icon: 'reinforcer', color: '#e0b04a', stack: 1, reinforcer: 2, maxDur: 256 });
add('reinforcer3', { name: 'Reinforcer III', icon: 'reinforcer', color: '#7fe6ff', stack: 1, reinforcer: 3, maxDur: 1024 });
// ⛏️ v13 deep ores
add('rawGunsteel', { name: 'Raw Gunsteel', icon: 'nugget', color: '#7fa6c8' });
add('gunsteelIngot', { name: 'Gunsteel Ingot', icon: 'ingot', color: '#a8c8e8' });
add('emberite', { name: 'Emberite', icon: 'gem', color: '#ff7a1f' });
add('voidShard', { name: 'Voidshard', icon: 'gem', color: '#a66cff' });
add('abyssShard', { name: 'Abyss Shard', icon: 'gem', color: '#b366ff' });
add('blastPowder', { name: 'Blast Powder', icon: 'powder', color: '#4a4a4a' });
// 🔥 v14b The Cinderdeep
add('emberStriker', { name: 'Ember Striker', icon: 'striker', color: '#ff7a2a', stack: 1, maxDur: 32, striker: true });
add('emberRod', { name: 'Ember Rod', icon: 'rod', color: '#ffb040' });
add('emberPowder', { name: 'Ember Powder', icon: 'powder', color: '#ff8a2a' });
add('fireTonic', { name: 'Fire Tonic', icon: 'bottle', color: '#ff6a1a', stack: 8, tonic: 'fireRes', tonicSeconds: 180 });
add('cindershard', { name: 'Cindershard', icon: 'gem', color: '#ff4a2a' });
add('duskforgeScrap', { name: 'Duskforge Scrap', icon: 'nugget', color: '#a87a9a' });
add('duskforgeIngot', { name: 'Duskforge Ingot', icon: 'ingot', color: '#c89ab8' });

// Food (heal hunger; Mend Kit heals health)
add('duskberry', { name: 'Duskberry', icon: 'berry', color: '#7b3fd1', food: 3 });
add('minecart', { name: 'Minecart', icon: 'ingot', color: '#6a6e76', stack: 1, minecart: true }); // 🛒 v20: right-click a rail to put it down, E to ride
// 🥚 v21 spawn eggs: one for every animal and every monster (bosses and horror monsters too). Right-click a block to hatch it there.
export const EGG_ANIMALS = { cow: 'Mossy Moo', sheep: 'Fluffback', hen: 'Pebble Hen', pig: 'Truffle Pig', villager: 'Villager', frostbear: 'Frostpaw Bear', snowfox: 'Frostfox', waddler: 'Waddlebird', axolotl: 'Axolotl' };
{
  const hue = (s, k) => { let h = 7 + k; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
  const hsl = (h, s, l) => `hsl(${h}, ${s}%, ${l}%)`;
  for (const [id, name] of Object.entries(EGG_ANIMALS)) add('egg_' + id, { name: name + ' Spawn Egg', icon: 'spawnEgg', color: hsl(hue(id, 1), 55, 62), color2: hsl(hue(id, 2), 60, 35), spawnEgg: id, animal: true, stack: 16 });
  for (const [id, m] of Object.entries(MONSTERS)) add('egg_' + id, { name: m.name + ' Spawn Egg', icon: 'spawnEgg', color: hsl(hue(id, 1), 35, 22), color2: hsl(hue(id, 2), 80, 50), spawnEgg: id, stack: 16 });
  /* 🧬 v52 EVO spawn eggs (kid: "make the spawn eggs can spawn evo version"): always hatch the EVO form. Admin / Creative item grid only, like every monster egg */
  for (const [id, m] of Object.entries(MONSTERS)) add('egg_evo_' + id, { name: m.name + ' EVO Spawn Egg', icon: 'spawnEgg', color: hsl(hue(id, 1), 45, 16), color2: '#ff2a5a', spawnEgg: id, evoEgg: true, stack: 16 });
}
add('gunDrone', { name: 'Gun Drone', icon: 'kit', color: '#ff5040', stack: 1, drone: 'gunDrone' }); // 🛸 v21: right-click to send it out, E next to it to pick it up
add('medicDrone', { name: 'Medic Drone', icon: 'kit', color: '#40ff80', stack: 1, drone: 'medicDrone' });
add('scoutDrone', { name: 'Scout Drone', icon: 'kit', color: '#40b8ff', stack: 1, drone: 'scoutDrone' });
add('villagerTool', { name: 'Villager Tool', icon: 'vtool', color: '#3fae6a', stack: 1, villagerTool: true }); // 🪄 v27: point at a hired villager + click = menu (bag, follow, hold on a block, name)
// ⛏️ v37 Voidbore Auto Miner: hold it, click 2 corner blocks, click again = it deletes everything in between (very expensive)
add('voidboreCore', { name: 'Voidbore Core', icon: 'voidcore', color: '#a66cff' });
add('autoMiner', { name: 'Voidbore Auto Miner', icon: 'voidbore', color: '#a66cff', stack: 1, autoMiner: true });
// 🏗️ v49E Structure Tool: 🎨 Creative only (admin / Creative item grid; never crafted, never in loot). Right-click = pick a structure, click = build it
add('worldmender', { name: 'Worldmender Wand', icon: 'mender', color: '#3fe0b0', stack: 1, worldmender: true }); // 🪄 v50: click 2 corners = rebuild the area the way the world made it / undo an Auto Miner job
add('structureTool', { name: 'Structure Tool', icon: 'blueprint', color: '#4ad8ff', stack: 1, structureTool: true, creativeOnly: true });
add('camTablet', { name: 'Camera Tablet', icon: 'kit', color: '#2a3a4a', stack: 1, tablet: true }); // 📷 v21: right-click (or M) = all your cameras
add('lumiberry', { name: 'Lumiberries', icon: 'berry', color: '#ffc93a', food: 2 }); // 🌿 v19 Lush Caves: glowing berries (axolotls follow you if you hold some)
add('egg', { name: 'Pebble Egg', icon: 'egg', color: '#efe6d2', food: 1, stack: 16 });
add('friedEgg', { name: 'Fried Egg', icon: 'friedEgg', food: 6 });
add('milk', { name: 'Moo Milk', icon: 'bottle', color: '#f4f4f4', food: 5, stack: 8 });
add('truffle', { name: 'Truffle', icon: 'lump', color: '#6b4a2f', food: 4 });
add('roastGrumpkin', { name: 'Roast Grumpkin', icon: 'pie', food: 9 });
// 🌾 farming: seeds go on Farmland (hoe Turf or Loam first)
add('wheatSeeds', { name: 'Wheat Seeds', icon: 'seeds', color: '#c9b26a', plant: 'wheat' });
add('pumpkinSeeds', { name: 'Pumpkin Seeds', icon: 'seeds', color: '#e8dcb0', plant: 'pumpkin' });
add('carrot', { name: 'Carrot', icon: 'carrot', color: '#f08a24', food: 3, plant: 'carrot' });
add('potato', { name: 'Potato', icon: 'lump', color: '#c9a66b', food: 1, plant: 'potato' });
add('wheat', { name: 'Wheat', icon: 'wheat', color: '#e0c25a' });
add('bread', { name: 'Bread', icon: 'bread', color: '#c98a3a', food: 6 });
// 🍗 v22 (parent OK 2026-12-25): farm animals drop meat when beaten with melee; cook it in the Kiln for much better food
add('rawChicken', { name: 'Raw Chicken', icon: 'lump', color: '#f2c9b0', food: 1 });
add('rawMutton', { name: 'Raw Mutton', icon: 'lump', color: '#d97a7a', food: 2 });
add('rawBeef', { name: 'Raw Beef', icon: 'lump', color: '#c0484a', food: 2 });
add('rawPork', { name: 'Raw Pork', icon: 'lump', color: '#f0a0a8', food: 2 });
add('roastChicken', { name: 'Roast Chicken', icon: 'lump', color: '#c98a3a', food: 6 });
add('cookedMutton', { name: 'Cooked Mutton', icon: 'lump', color: '#9a5a32', food: 7 });
add('steak', { name: 'Steak', icon: 'lump', color: '#7a4226', food: 8 });
add('cookedPork', { name: 'Cooked Pork', icon: 'lump', color: '#c9824a', food: 8 });
add('feather', { name: 'Feather', icon: 'stick', color: '#f4f4f4' });
add('bakedPotato', { name: 'Baked Potato', icon: 'lump', color: '#d9a14a', food: 6 });
add('pumpkinPie', { name: 'Grumpkin Pie', icon: 'pie', food: 9 });
add('bed', { name: 'Bed', icon: 'bed', color: '#c62f2f', stack: 1, placeBed: true });
// 🛡️ shields (off-hand): block some damage
add('woodShield', { name: 'Wooden Shield', icon: 'shieldIcon', color: '#9a7046', shield: 0.15, stack: 1 });
add('ironShield', { name: 'Iron Shield', icon: 'shieldIcon', color: '#9aa3ad', shield: 0.25, stack: 1 });
add('mendKit', { name: 'Mend Kit', icon: 'kit', heal: 10, stack: 8 });

// Tools
const TIERS = [
  ['wood', 'Driftwood', 'driftPlanks', '#a57b4f'],
  ['stone', 'Cobble', 'cobble', '#8a8f96'],
  ['iron', 'Iron', 'ironIngot', '#dfe5ea'],
  ['gunmetal', 'Gunmetal', 'gunmetalIngot', '#4f5d6c'],
];
const TIER_NUM = { wood: 1, stone: 2, iron: 3, gunmetal: 4 };
for (const [tier, label, , color] of TIERS) {
  add(tier + 'Pick', { name: label + ' Pickaxe', icon: 'pick', color, tool: 'pick', tier, tierNum: TIER_NUM[tier], stack: 1 });
  add(tier + 'Axe', { name: label + ' Axe', icon: 'axe', color, tool: 'axe', tier, tierNum: TIER_NUM[tier], stack: 1 });
  add(tier + 'Hoe', { name: label + ' Hoe', icon: 'hoe', color, tool: 'hoe', tier, tierNum: TIER_NUM[tier], stack: 1 });
  add(tier + 'Shovel', { name: label + ' Shovel', icon: 'shovel', color, tool: 'shovel', tier, tierNum: TIER_NUM[tier], stack: 1 });
  add(tier + 'Blade', { name: label + ' Blade', icon: 'sword', color, tool: 'sword', tier, tierNum: TIER_NUM[tier], stack: 1 });
}

// Guns + ammo
for (const [id, g] of Object.entries(GUNS)) add(id, { name: g.name, gun: id, stack: 1 });
// 🔧 attachment items (fit them at the Attachment Table or with Z)
for (const [aid, a] of Object.entries(ATT)) add(aid, { name: a.name, icon: 'att', attach: a.slot, color: { optic: '#ff4040', muzzle: '#3a3f46', side: '#ff3030', under: '#5d6670', mag: '#c9a227', stock: '#6b5a48' }[a.slot], stack: 4 });
// Calibres (each gun uses one — see GUNS in balance.js)
add('rounds9mm', { name: '9mm Rounds', icon: 'ammo', color: '#d9a441', ammo: true, stack: 128 });
add('rounds357', { name: '.357 Magnum Rounds', icon: 'ammo', color: '#c9c2b0', ammo: true, stack: 128 });
add('rounds556', { name: '5.56mm Rounds', icon: 'ammoLong', color: '#c47a2c', ammo: true, stack: 128 });
add('shells12', { name: '12 Gauge Shells', icon: 'shell', color: '#c62f2f', ammo: true, stack: 128 });
add('rounds308', { name: '.308 Rounds', icon: 'ammoLong', color: '#e0c060', ammo: true, stack: 128 });
add('rounds762', { name: '7.62mm Belt Rounds', icon: 'ammoLong', color: '#b8b06a', ammo: true, stack: 256 });
add('rounds50', { name: '.50 Hand Cannon Rounds', icon: 'ammo', color: '#d8b04a', ammo: true, stack: 128 });
add('rounds45', { name: '.45 ACP Rounds', icon: 'ammo', color: '#c9a14a', ammo: true, stack: 128 });
add('flares', { name: 'Flare Shells', icon: 'shell', color: '#ff7a1a', ammo: true, stack: 32 });
// 🧰 the Ammo Box is now a BLOCK you place to store ammo (see blocks.js). Ammo Packs are loot you open with F.
add('ammoPack', { name: 'Ammo Pack', icon: 'box', color: '#6b5a2a', stack: 16, use: 'ammoPack' });
// 💚 Emeralds: turned into 💎 gems when you leave the run (and Villagers trade for them)
add('emerald', { name: 'Emerald', icon: 'gem', color: '#2fd66d', stack: 256 });
// 🛡️ Armour (F or right-click to wear)
// armour = which kind (padded / plate / riot), slot = where it goes (head / chest / legs / feet)
// 4 clear tiers (kid: "diamond gold iron wood"): Padded = wood tier, Plate = iron tier, Gilded = gold tier, Glimmer = diamond tier.
// Riot is a special loot-only set.
for (const [tier, label, color, helm] of [['padded', 'Padded', '#8a7a5a', 'Cap'], ['plate', 'Plate', '#9aa3ad', 'Helmet'], ['gilded', 'Gilded', '#e0b84a', 'Helmet'], ['glimmer', 'Glimmer', '#7fe6ff', 'Helmet'], ['duskforge', 'Duskforge', '#b07aa8', 'Helm'], ['riot', 'Riot', '#2f3a4a', 'Helmet']]) {
  add(tier + 'Helmet', { name: `${label} ${helm}`, icon: 'helmet', color, armour: tier, slot: 'head', stack: 1 });
  add(tier + 'Vest', { name: `${label} Vest`, icon: 'vest', color, armour: tier, slot: 'chest', stack: 1 });
  add(tier + 'Legs', { name: `${label} ${tier === 'padded' ? 'Trousers' : 'Leggings'}`, icon: 'legs', color, armour: tier, slot: 'legs', stack: 1 });
  add(tier + 'Boots', { name: `${label} Boots`, icon: 'boots', color, armour: tier, slot: 'feet', stack: 1 });
}

// ---------- 🛠️ Crafting ----------
// shape rows (max 3x3). Bigger than 2x2 = needs a Workbench.
export const RECIPES = [
  // 🪄 v27 Villager Tool (a whistle on a little clipboard)
  { out: 'villagerTool', n: 1, shape: ['PE', 'S '], key: { P: 'driftPlanks', E: 'emerald', S: 'stick' } },
  // ⛏️ v37 Voidbore Auto Miner (end-game: Voidshard + Emberite + Duskforge + Gunsteel + Cindershard + a Gunmetal Pickaxe)
  { out: 'voidboreCore', n: 1, shape: ['VEV', 'EDE', 'VEV'], key: { V: 'voidShard', E: 'emberite', D: 'duskforgeIngot' } },
  { out: 'autoMiner', n: 1, shape: ['DCD', 'GXG', 'GPG'], key: { D: 'duskforgeIngot', C: 'cindershard', G: 'gunsteelIngot', X: 'voidboreCore', P: 'gunmetalPick' } },
  // 🪄 v50 Worldmender Wand (mid-game on purpose: it's for fixing accidents)
  { out: 'worldmender', n: 1, shape: [' G ', 'EIE', ' S '], key: { G: 'glass', E: 'emerald', I: 'goldIngot', S: 'stick' } },
  // 🛸 v21 drones + camera tablet
  { out: 'gunDrone', n: 1, shape: ['I I', 'GDG', 'I I'], key: { I: 'ironIngot', G: 'gunmetalIngot', D: 'sparkdust' } },
  { out: 'medicDrone', n: 1, shape: ['I I', 'IMI', 'I I'], key: { I: 'ironIngot', M: 'mendKit' } },
  { out: 'scoutDrone', n: 1, shape: ['I I', 'GDG', 'I I'], key: { I: 'ironIngot', G: 'glass', D: 'sparkdust' } },
  { out: 'camTablet', n: 1, shape: ['III', 'IGI', 'IDI'], key: { I: 'ironIngot', G: 'glass', D: 'sparkdust' } },
  // 🛤️⚡ v20 rails, minecart, Sparkdust
  { out: 'rail', n: 16, shape: ['I I', 'ISI', 'I I'], key: { I: 'ironIngot', S: 'stick' } },
  { out: 'boostRail', n: 6, shape: ['G G', 'GSG', 'GDG'], key: { G: 'goldIngot', S: 'stick', D: 'sparkdust' } },
  { out: 'minecart', n: 1, shape: ['I I', 'III'], key: { I: 'ironIngot' } },
  { out: 'sparkdust', n: 6, shape: ['C', 'S'], key: { C: 'copperIngot', S: 'sootLump' } },
  { out: 'lever', n: 1, shape: ['S', 'C'], key: { S: 'stick', C: 'cobble' } },
  { out: 'sparkButton', n: 1, shape: ['C'], key: { C: 'cobble' } },
  { out: 'pressurePlate', n: 1, shape: ['CC'], key: { C: 'cobble' } },
  { out: 'signalTorch', n: 1, shape: ['D', 'S'], key: { D: 'sparkdust', S: 'stick' } },
  { out: 'sparkLamp', n: 1, shape: [' D ', 'DGD', ' D '], key: { D: 'sparkdust', G: 'glass' } },
  // 🌍 v12: every wood makes planks; slabs + stairs
  { out: 'palePlanks', n: 4, shape: ['L'], key: { L: 'paleLog' } },
  { out: 'duskPlanks', n: 4, shape: ['L'], key: { L: 'duskLog' } },
  { out: 'bogPlanks', n: 4, shape: ['L'], key: { L: 'bogLog' } },
  { out: 'pinePlanks', n: 4, shape: ['L', 'L'], key: { L: 'pineLog' } },
  { out: 'driftSlab', n: 6, shape: ['MMM'], key: { M: 'driftPlanks' } },
  { out: 'driftStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'driftPlanks' } },
  { out: 'pineSlab', n: 6, shape: ['MMM'], key: { M: 'pinePlanks' } },
  { out: 'pineStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'pinePlanks' } },
  { out: 'paleSlab', n: 6, shape: ['MMM'], key: { M: 'palePlanks' } },
  { out: 'paleStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'palePlanks' } },
  { out: 'duskSlab', n: 6, shape: ['MMM'], key: { M: 'duskPlanks' } },
  { out: 'duskStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'duskPlanks' } },
  { out: 'bogSlab', n: 6, shape: ['MMM'], key: { M: 'bogPlanks' } },
  { out: 'bogStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'bogPlanks' } },
  { out: 'cobbleSlab', n: 6, shape: ['MMM'], key: { M: 'cobble' } },
  { out: 'cobbleStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'cobble' } },
  { out: 'stoneSlab', n: 6, shape: ['MMM'], key: { M: 'stoneBrick' } },
  { out: 'stoneStairs', n: 4, shape: ['M  ', 'MM ', 'MMM'], key: { M: 'stoneBrick' } },
  { out: 'stoneBrick', n: 4, shape: ['CC', 'CC'], key: { C: 'cobble' } },
  { out: 'stick', n: 4, shape: ['P', 'P'], key: { P: 'pinePlanks' } },
  { out: 'stick', n: 4, shape: ['P', 'P'], key: { P: 'palePlanks' } },
  { out: 'stick', n: 4, shape: ['P', 'P'], key: { P: 'duskPlanks' } },
  { out: 'stick', n: 4, shape: ['P', 'P'], key: { P: 'bogPlanks' } },
  { out: 'workbench', n: 1, shape: ['PP', 'PP'], key: { P: 'palePlanks' } },
  { out: 'workbench', n: 1, shape: ['PP', 'PP'], key: { P: 'duskPlanks' } },
  { out: 'driftPlanks', n: 4, shape: ['L'], key: { L: 'driftLog' } },
  { out: 'driftPlanks', n: 4, shape: ['L'], key: { L: 'pineLog' } },
  { out: 'stick', n: 4, shape: ['P', 'P'], key: { P: 'driftPlanks' } },
  { out: 'bread', n: 1, shape: ['WWW'], key: { W: 'wheat' } },
  { out: 'pumpkinPie', n: 1, shape: ['PE', 'W '], key: { P: 'pumpkin', E: 'egg', W: 'wheat' } },
  { out: 'pumpkinSeeds', n: 4, shape: ['P'], key: { P: 'pumpkin' } },
  { out: 'woodShield', n: 1, shape: ['PPP', 'PPP', ' P '], key: { P: 'driftPlanks' } },
  { out: 'ironShield', n: 1, shape: ['IPI', 'III', ' I '], key: { I: 'ironIngot', P: 'driftPlanks' } },
  { out: 'woodDoor', n: 2, shape: ['PP', 'PP', 'PP'], key: { P: 'driftPlanks' } },
  { out: 'bed', n: 1, shape: ['WWW', 'PPP'], key: { W: 'gloomleaf', P: 'driftPlanks' } },
  { out: 'workbench', n: 1, shape: ['PP', 'PP'], key: { P: 'driftPlanks' } },
  { out: 'torch', n: 4, shape: ['C', 'S'], key: { C: 'sootLump', S: 'stick' } },
  { out: 'blastPowder', n: 2, shape: ['CS'], key: { C: 'sootLump', S: 'duneSand' } },
  { out: 'blastPowder', n: 1, shape: ['CG'], key: { C: 'sootLump', G: 'gravel' } },
  { out: 'mendKit', n: 1, shape: ['LB', 'BL'], key: { L: 'gloomleaf', B: 'duskberry' } },
  { out: 'kiln', n: 1, shape: ['CCC', 'C C', 'CCC'], key: { C: 'cobble' } },
  { out: 'lootCrate', n: 1, shape: ['PPP', 'P P', 'PPP'], key: { P: 'driftPlanks' } },
  { out: 'brick', n: 4, shape: ['CC', 'CC'], key: { C: 'clay' } },
  { out: 'sandstone', n: 1, shape: ['SS', 'SS'], key: { S: 'duneSand' } },
  // 🔥 v14b The Cinderdeep
  { out: 'emberStriker', n: 1, shape: ['I ', ' E'], key: { I: 'ironIngot', E: 'emberite' } },
  { out: 'emberPowder', n: 2, shape: ['R'], key: { R: 'emberRod' } },
  { out: 'fireTonic', n: 1, shape: ['P', 'C', 'G'], key: { P: 'emberPowder', C: 'cindershard', G: 'glass' } },
  { out: 'cinderBrick', n: 4, shape: ['CC', 'CC'], key: { C: 'cinderRock' } },
  { out: 'gleamrock', n: 1, shape: ['PP', 'PP'], key: { P: 'emberPowder' } },
  { out: 'driftPlanks', n: 4, shape: ['L'], key: { L: 'emberStem' } },
  { out: 'driftPlanks', n: 4, shape: ['L'], key: { L: 'gloamStem' } },
  // Gun Smith Table + Ammo Table (make them at a Workbench, then use them to make guns and ammo)
  { out: 'attachTable', n: 1, shape: ['GIG', 'PPP'], key: { G: 'glass', I: 'ironIngot', P: 'driftPlanks' } },
  { out: 'defenceBench', n: 1, shape: ['ICI', 'PPP'], key: { I: 'ironIngot', C: 'copperIngot', P: 'driftPlanks' } },
  { out: 'reinforcedCobble', n: 8, shape: ['CCC', 'CGC', 'CCC'], key: { C: 'cobble', G: 'gunmetalIngot' } },
  { out: 'gunsmithTable', n: 1, shape: ['LLL', 'IGI', 'I I'], key: { L: 'driftLog', I: 'ironIngot', G: 'gunmetalScrap' } },
  { out: 'ammoTable', n: 1, shape: [' I ', 'BCB'], key: { I: 'ironIngot', B: 'blastPowder', C: 'lootCrate' } },
];
// armour recipes for the 4 tiers
for (const [tier, mat] of [['padded', 'driftPlanks'], ['plate', 'ironIngot'], ['gilded', 'goldIngot'], ['glimmer', 'glimmerShard'], ['duskforge', 'duskforgeIngot']]) {
  RECIPES.push({ out: tier + 'Helmet', n: 1, shape: ['MMM', 'M M'], key: { M: mat } });
  RECIPES.push({ out: tier + 'Vest', n: 1, shape: ['M M', 'MMM', 'MMM'], key: { M: mat } });
  RECIPES.push({ out: tier + 'Legs', n: 1, shape: ['MMM', 'M M', 'M M'], key: { M: mat } });
  RECIPES.push({ out: tier + 'Boots', n: 1, shape: ['M M', 'M M'], key: { M: mat } });
}
for (const [tier, , mat] of TIERS) {
  RECIPES.push({ out: tier + 'Pick', n: 1, shape: ['MMM', ' S ', ' S '], key: { M: mat, S: 'stick' } });
  RECIPES.push({ out: tier + 'Axe', n: 1, shape: ['MM', 'MS', ' S'], key: { M: mat, S: 'stick' } });
  RECIPES.push({ out: tier + 'Hoe', n: 1, shape: ['MM', ' S', ' S'], key: { M: mat, S: 'stick' } });
  RECIPES.push({ out: tier + 'Shovel', n: 1, shape: ['M', 'S', 'S'], key: { M: mat, S: 'stick' } });
  RECIPES.push({ out: tier + 'Blade', n: 1, shape: ['M', 'M', 'S'], key: { M: mat, S: 'stick' } });
}

// ---------- 🔫 Gun Smith Table: what each gun costs ----------
export const GUNSMITH = {
  pistol: { ironIngot: 4, blastPowder: 2, driftPlanks: 1 },
  revolver: { ironIngot: 4, goldIngot: 1, blastPowder: 2 },
  machinePistol: { ironIngot: 5, copperIngot: 2, blastPowder: 2 },
  doubleBarrel: { ironIngot: 4, driftPlanks: 4, blastPowder: 2 },
  flareLauncher: { copperIngot: 4, ironIngot: 2, blastPowder: 2 },
  burstRifle: { ironIngot: 6, gunmetalIngot: 4, goldIngot: 1, glimmerShard: 1 },
  dmr: { gunmetalIngot: 5, ironIngot: 4, goldIngot: 2, glimmerShard: 1, driftPlanks: 2 },
  wildcat: { ironIngot: 5, driftPlanks: 4, goldIngot: 1, blastPowder: 2 },
  serviceHandgun: { ironIngot: 3, copperIngot: 1, blastPowder: 1 },
  heavy45: { ironIngot: 5, driftPlanks: 1, blastPowder: 2 },
  tacShotgun: { ironIngot: 6, gunmetalIngot: 2, blastPowder: 3 },
  bullpupSniper: { gunmetalIngot: 6, glimmerShard: 3, goldIngot: 1, blastPowder: 4 },
  battleRifle: { gunmetalIngot: 5, ironIngot: 5, driftPlanks: 4, blastPowder: 4 },
  revolverCarbine: { ironIngot: 6, driftPlanks: 5, goldIngot: 1, blastPowder: 2 },
  silentSmg: { ironIngot: 6, gunmetalIngot: 2, copperIngot: 2, blastPowder: 3 },
  heavyRifle: { gunmetalIngot: 10, glimmerShard: 4, goldIngot: 3, blastPowder: 8 },
  drumShotgun: { gunmetalIngot: 6, ironIngot: 6, copperIngot: 2, blastPowder: 6 },
  carbine: { ironIngot: 6, gunmetalIngot: 2, copperIngot: 2, blastPowder: 3 },
  autoPistol: { ironIngot: 4, copperIngot: 2, blastPowder: 2 },
  slugGun: { ironIngot: 6, driftPlanks: 3, gunmetalIngot: 2, blastPowder: 3 },
  heavyMG: { gunsteelIngot: 8, gunmetalIngot: 6, voidShard: 2, blastPowder: 8 },
  compactSniper: { gunsteelIngot: 4, glimmerShard: 2, gunmetalIngot: 2, blastPowder: 4 },
  holoRifle: { ironIngot: 7, gunmetalIngot: 4, glimmerShard: 1, blastPowder: 4 },
  compactSmg: { ironIngot: 6, gunmetalIngot: 2, copperIngot: 2, blastPowder: 3 },
  modernBullpup: { gunmetalIngot: 6, ironIngot: 4, gunsteelIngot: 2, blastPowder: 4 },
  tacticalRifle: { gunsteelIngot: 5, gunmetalIngot: 4, glimmerShard: 2, driftPlanks: 2, blastPowder: 5 },
  minigun: { gunsteelIngot: 14, gunmetalIngot: 10, voidShard: 4, emberite: 3, blastPowder: 12 }, // 🌀 v27: very expensive on purpose
  pdw: { ironIngot: 6, copperIngot: 3, gunmetalIngot: 1, blastPowder: 3 },
  handCannon: { gunmetalIngot: 3, ironIngot: 3, goldIngot: 1, blastPowder: 3 },
  lmg: { ironIngot: 10, gunmetalIngot: 6, copperIngot: 4, blastPowder: 6 },
  smg: { ironIngot: 6, gunmetalIngot: 2, blastPowder: 3 },
  shotgun: { ironIngot: 5, driftPlanks: 4, blastPowder: 3 },
  rifle: { ironIngot: 6, gunmetalIngot: 4, blastPowder: 4, driftPlanks: 2 },
  sniper: { gunmetalIngot: 6, goldIngot: 2, glimmerShard: 2, abyssShard: 1, blastPowder: 4 },
};
// ---------- 🧰 Ammo Table: n = how many you get ----------
export const AMMO_RECIPES = {
  rounds9mm: { n: 16, cost: { copperIngot: 1, blastPowder: 1 } },
  rounds357: { n: 8, cost: { copperIngot: 1, ironIngot: 1, blastPowder: 1 } },
  rounds556: { n: 15, cost: { copperIngot: 2, ironIngot: 1, blastPowder: 2 } },
  shells12: { n: 8, cost: { copperIngot: 1, driftPlanks: 1, blastPowder: 2 } },
  rounds308: { n: 5, cost: { gunmetalIngot: 1, copperIngot: 1, blastPowder: 2 } },
  rounds762: { n: 30, cost: { copperIngot: 2, ironIngot: 1, blastPowder: 2 } },
  rounds45: { n: 12, cost: { copperIngot: 1, ironIngot: 1, blastPowder: 1 } },
  rounds50: { n: 7, cost: { gunmetalScrap: 1, copperIngot: 1, blastPowder: 2 } },
  flares: { n: 3, cost: { copperIngot: 1, sootLump: 2, blastPowder: 1 } },
  ammoBox: { n: 1, cost: { ironIngot: 2, driftPlanks: 4 } }, // storage box for ammo
};

// ---------- 🔥 Kiln ----------
export const SMELT = {
  rawIron: 'ironIngot',
  rawGunsteel: 'gunsteelIngot',
  duskforgeScrap: 'duskforgeIngot', // 🔥 v14b
  rawCopper: 'copperIngot',
  potato: 'bakedPotato',
  rawChicken: 'roastChicken', rawMutton: 'cookedMutton', rawBeef: 'steak', rawPork: 'cookedPork', // 🍗 v22
  rawGold: 'goldIngot',
  gunmetalScrap: 'gunmetalIngot',
  duneSand: 'glass',
  egg: 'friedEgg',
  pumpkin: 'roastGrumpkin',
  clay: 'brick',
  driftLog: 'sootLump',
  paleLog: 'sootLump',
  duskLog: 'sootLump',
  bogLog: 'sootLump',
  pineLog: 'sootLump',
};
export const FUEL = { sootLump: 8, driftLog: 2, pineLog: 2, paleLog: 2, duskLog: 2, bogLog: 2, pinePlanks: 1.5, palePlanks: 1.5, duskPlanks: 1.5, bogPlanks: 1.5, driftPlanks: 1.5, stick: 0.5, lootCrate: 3, workbench: 3 };
export const SMELT_SECONDS = 3;

// ---------- 🎁 Loot ----------
// [item, min, max, chance]
// Loot Crates: mostly emeralds, armour, ammo boxes and ammo packs. Sometimes a gun!
// v12 (kid: "TOO MUCH LOOT BOXES ... FILLED UP MY INVENTORY"): crates are rarer and give FEWER but BETTER things
export const CHEST_LOOT = [
  ['egg_cow', 1, 1, 0.025], ['egg_pig', 1, 1, 0.025], ['egg_sheep', 1, 1, 0.025], ['egg_hen', 1, 1, 0.025], ['egg_axolotl', 1, 1, 0.01], // 🥚 v21: rare animal eggs
  ['emerald', 4, 9, 0.9],
  ['glass', 3, 6, 0.25], // 🪟 (kid: "I CANT GET ANY GLASS")
  ['ammoPack', 1, 2, 0.5],
  ['rounds556', 30, 60, 0.3],
  ['rounds308', 10, 20, 0.2],
  ['plateVest', 1, 1, 0.14],
  ['plateHelmet', 1, 1, 0.14],
  ['plateLegs', 1, 1, 0.12],
  ['plateBoots', 1, 1, 0.14],
  ['gildedVest', 1, 1, 0.06],
  ['gildedHelmet', 1, 1, 0.06],
  ['riotVest', 1, 1, 0.05],
  ['riotHelmet', 1, 1, 0.05],
  ['mendKit', 2, 3, 0.35],
  ['ironIngot', 3, 6, 0.3],
  ['gunmetalIngot', 1, 3, 0.15],
  ['glimmerShard', 1, 2, 0.12],
  ['redDot', 1, 1, 0.1],
  ['holo', 1, 1, 0.06],
  ['suppressor', 1, 1, 0.06],
  ['foregrip', 1, 1, 0.1],
  ['laser', 1, 1, 0.08],
  ['extMag', 1, 1, 0.06],
  ['reinforcer1', 1, 1, 0.08], ['reinforcer2', 1, 1, 0.025],
  ['acog', 1, 1, 0.06], ['compensator', 1, 1, 0.08], ['angledGrip', 1, 1, 0.08], ['quickMag', 1, 1, 0.06], ['flashlight', 1, 1, 0.08], ['bipod', 1, 1, 0.05], ['angledSight', 1, 1, 0.06],
];
// Chance of a gun in a normal chest, and which guns (weights by phase index)
export const CHEST_GUN_CHANCE = 0.4; // crates are rarer now, so a gun is more likely in each one
// One line per One Block stage (Forest, Mines, Coal & Copper, Gold & Iron, Frostbite, Dunes, Deepdark, Bonefields, Nightmare, THE END).
// Bigger number = more likely. Night platforms use the line one step later.
export const GUN_WEIGHTS = [
  { pistol: 10, doubleBarrel: 4, flareLauncher: 3, serviceHandgun: 6 },
  { pistol: 8, doubleBarrel: 5, flareLauncher: 3, shotgun: 3, serviceHandgun: 5, heavy45: 2 },
  { pistol: 6, machinePistol: 4, shotgun: 5, revolver: 3, flareLauncher: 2, heavy45: 3, wildcat: 3 },
  { machinePistol: 4, shotgun: 4, revolver: 4, smg: 4, doubleBarrel: 3, wildcat: 4, heavy45: 3, revolverCarbine: 3, silentSmg: 2, autoPistol: 3, carbine: 2 },
  { smg: 5, rifle: 3, burstRifle: 2, shotgun: 3, revolver: 3, tacShotgun: 2, wildcat: 3, silentSmg: 3, revolverCarbine: 3, carbine: 3, slugGun: 2, compactSmg: 3 },
  { smg: 4, rifle: 4, burstRifle: 3, dmr: 1, doubleBarrel: 3, pdw: 3, handCannon: 2, compactSmg: 3, holoRifle: 2 },
  { rifle: 5, burstRifle: 4, dmr: 3, lmg: 1, sniper: 1, pdw: 3, handCannon: 3 },
  { rifle: 4, burstRifle: 4, dmr: 4, lmg: 2, sniper: 2, battleRifle: 3, drumShotgun: 2, compactSniper: 2, slugGun: 2 },
  { dmr: 4, lmg: 3, sniper: 3, burstRifle: 3, bullpupSniper: 2, tacShotgun: 3, battleRifle: 3, heavyRifle: 1, drumShotgun: 2 },
  { lmg: 4, sniper: 4, dmr: 4, burstRifle: 3, rifle: 3, bullpupSniper: 3, tacShotgun: 3, heavyRifle: 2, drumShotgun: 3, battleRifle: 3, heavyMG: 2, compactSniper: 3, holoRifle: 3, modernBullpup: 2, tacticalRifle: 2 },
];
// 🩸 Blood Moon night caches pick from this list instead (+ the Crimson Colossus drops one)
export const BLOOD_MOON_GUNS = { lmg: 4, dmr: 3, sniper: 3, burstRifle: 2, flareLauncher: 2, bullpupSniper: 2, tacShotgun: 2, heavyRifle: 2, drumShotgun: 2, battleRifle: 2, heavyMG: 2 };
// 🏰 v14b Cinder Fortress chests: fire stuff, the top armour metal, gems and good gear
export const CINDER_CHEST_LOOT = [
  ['emberRod', 1, 4, 0.7], ['emberPowder', 2, 6, 0.5], ['cindershard', 2, 6, 0.7], ['duskforgeScrap', 1, 3, 0.45],
  ['fireTonic', 1, 2, 0.35], ['emerald', 4, 12, 0.6], ['gunsteelIngot', 1, 3, 0.3], ['incendiaryMag', 1, 1, 0.12],
  ['goldIngot', 2, 5, 0.3], ['obsidite', 2, 6, 0.3], ['reinforcer2', 1, 1, 0.08], ['blastPowder', 2, 6, 0.3],
];
// 🏘️ v18 structure chests (each kind of place has its own loot)
export const STRUCT_LOOT = {
  smith: [['ironIngot', 2, 6, 0.7], ['goldIngot', 1, 3, 0.4], ['gunmetalIngot', 1, 3, 0.35], ['plateVest', 1, 1, 0.2], ['plateHelmet', 1, 1, 0.2], ['plateBoots', 1, 1, 0.2], ['pistol', 1, 1, 0.18], ['smg', 1, 1, 0.08], ['rounds9mm', 10, 24, 0.5], ['redDot', 1, 1, 0.15], ['extMag', 1, 1, 0.15], ['foregrip', 1, 1, 0.12], ['ironShield', 1, 1, 0.12]], // 🔨 v20 village blacksmith
  library: [['mendKit', 1, 2, 0.5], ['fireTonic', 1, 1, 0.3], ['flares', 1, 3, 0.4], ['emerald', 3, 8, 0.6], ['reinforcer1', 1, 1, 0.25], ['glass', 4, 10, 0.3], ['bookshelf', 1, 3, 0.3], ['holo', 1, 1, 0.08]], // 📚 v20 village library
  village: [['bread', 1, 4, 0.7], ['carrot', 2, 5, 0.5], ['potato', 2, 5, 0.5], ['wheatSeeds', 2, 6, 0.5], ['emerald', 2, 6, 0.6], ['ironIngot', 1, 3, 0.35], ['mendKit', 1, 1, 0.25], ['torch', 4, 10, 0.4]],
  dungeon: [['rounds9mm', 8, 20, 0.6], ['shells12', 4, 10, 0.4], ['gunmetalIngot', 1, 3, 0.4], ['goldIngot', 1, 3, 0.35], ['emerald', 3, 9, 0.6], ['extMag', 1, 1, 0.15], ['redDot', 1, 1, 0.15], ['mendKit', 1, 2, 0.35], ['revolver', 1, 1, 0.12], ['smg', 1, 1, 0.08], ['reinforcer2', 1, 1, 0.06]],
  mineshaft: [['rawIron', 2, 6, 0.6], ['rawGold', 1, 3, 0.35], ['sootLump', 3, 10, 0.6], ['rawCopper', 2, 6, 0.5], ['rawGunsteel', 1, 3, 0.25], ['torch', 4, 12, 0.6], ['rail', 4, 12, 0.5], ['bread', 1, 3, 0.4], ['blastPowder', 2, 6, 0.3]],
  watchtower: [['rounds556', 10, 24, 0.5], ['rifle', 1, 1, 0.1], ['scope4x', 1, 1, 0.12], ['ironIngot', 2, 5, 0.5], ['emerald', 2, 6, 0.5], ['flares', 1, 3, 0.3], ['bakedPotato', 1, 3, 0.4]],
  desertRuin: [['goldIngot', 2, 5, 0.6], ['emerald', 4, 10, 0.6], ['blastPowder', 3, 8, 0.5], ['glimmerShard', 1, 2, 0.25], ['rounds45', 8, 16, 0.4], ['heavy45', 1, 1, 0.1], ['holo', 1, 1, 0.12]],
  iglooHut: [['friedEgg', 1, 3, 0.5], ['emerald', 2, 6, 0.5], ['mendKit', 1, 2, 0.35], ['glimmerShard', 1, 2, 0.2], ['milk', 1, 2, 0.4], ['woodShield', 1, 1, 0.2]],
  bogShack: [['duskberry', 2, 6, 0.6], ['mendKit', 1, 2, 0.4], ['emerald', 2, 6, 0.5], ['blastPowder', 2, 5, 0.4], ['voidShard', 1, 1, 0.08], ['glowshroom', 2, 5, 0.4], ['fireTonic', 1, 1, 0.1]],
  sunkenShip: [['emerald', 5, 14, 0.7], ['goldIngot', 2, 5, 0.5], ['gunmetalIngot', 1, 3, 0.4], ['shells12', 6, 14, 0.5], ['tacShotgun', 1, 1, 0.1], ['compensator', 1, 1, 0.12], ['abyssShard', 1, 1, 0.06]],
};
export const NIGHT_CACHE_LOOT = [
  ['reinforcer2', 1, 1, 0.12],
  ['reinforcer3', 1, 1, 0.03],
  ['mendKit', 2, 4, 1],
  ['emerald', 6, 14, 1],
  ['ammoPack', 1, 3, 0.8],
  ['rounds9mm', 24, 60, 0.7],
  ['rounds556', 20, 50, 0.6],
  ['shells12', 8, 20, 0.5],
  ['rounds308', 5, 15, 0.4],
  ['plateVest', 1, 1, 0.25],
  ['plateHelmet', 1, 1, 0.25],
  ['plateLegs', 1, 1, 0.2],
  ['plateBoots', 1, 1, 0.25],
  ['riotVest', 1, 1, 0.1],
  ['riotHelmet', 1, 1, 0.08],
  ['riotLegs', 1, 1, 0.08],
  ['riotBoots', 1, 1, 0.08],
  ['ironIngot', 3, 8, 0.8],
  ['gunmetalIngot', 2, 5, 0.6],
  ['glimmerShard', 1, 4, 0.5],
  ['abyssShard', 1, 2, 0.25],
  ['ironPick', 1, 1, 0.3],
  ['gunmetalBlade', 1, 1, 0.15],
  ['holo', 1, 1, 0.2],
  ['suppressor', 1, 1, 0.2],
  ['extMag', 1, 1, 0.2],
  ['scope4x', 1, 1, 0.12],
];
// 🧑‍🌾 v20 village jobs: each has its own outfit and trades (give → get). Generic villagers use TRADES below.
export const PROFESSIONS = {
  blacksmith: { name: 'Blacksmith', icon: '🔨', coat: '#3a3a40', trim: '#c4502f', hat: '#2a2a2e', trades: [
    { give: { emerald: 4 }, get: ['ironIngot', 4] }, { give: { emerald: 6 }, get: ['goldIngot', 2] }, { give: { emerald: 10 }, get: ['gunmetalIngot', 2] },
    { give: { emerald: 9 }, get: ['plateVest', 1] }, { give: { emerald: 7 }, get: ['plateHelmet', 1] }, { give: { emerald: 8 }, get: ['plateLegs', 1] }, { give: { emerald: 6 }, get: ['plateBoots', 1] },
    { give: { emerald: 8 }, get: ['ironShield', 1] }, { give: { ironIngot: 4 }, get: ['emerald', 1] }, { give: { sootLump: 16 }, get: ['emerald', 1] }] },
  farmer: { name: 'Farmer', icon: '🌾', coat: '#6b8a3a', trim: '#e0c25a', hat: '#d9b45a', trades: [
    { give: { emerald: 1 }, get: ['bread', 3] }, { give: { emerald: 1 }, get: ['bakedPotato', 3] }, { give: { emerald: 2 }, get: ['pumpkinPie', 2] }, { give: { emerald: 2 }, get: ['roastGrumpkin', 2] },
    { give: { emerald: 1 }, get: ['wheatSeeds', 8] }, { give: { emerald: 1 }, get: ['carrot', 6] }, { give: { emerald: 1 }, get: ['potato', 6] }, { give: { emerald: 2 }, get: ['pumpkinSeeds', 4] },
    { give: { wheat: 16 }, get: ['emerald', 1] }, { give: { carrot: 16 }, get: ['emerald', 1] }] },
  librarian: { name: 'Librarian', icon: '📚', coat: '#5a3a7a', trim: '#efe4c8', hat: '#3a2a4a', trades: [
    { give: { emerald: 3 }, get: ['mendKit', 1] }, { give: { emerald: 5 }, get: ['fireTonic', 1] }, { give: { emerald: 3 }, get: ['flares', 2] }, { give: { emerald: 12 }, get: ['reinforcer1', 1] },
    { give: { emerald: 40 }, get: ['reinforcer2', 1] }, { give: { emerald: 2 }, get: ['bookshelf', 1] }, { give: { emerald: 2 }, get: ['lectern', 1] }, { give: { emerald: 1 }, get: ['glass', 6] }, { give: { emerald: 2 }, get: ['torch', 16] }] },
  rancher: { name: 'Rancher', icon: '🐄', coat: '#8a5a3a', trim: '#f4f4f4', hat: '#6b4a2f', trades: [ // animal products only — animals are never hurt
    { give: { emerald: 1 }, get: ['milk', 2] }, { give: { emerald: 1 }, get: ['egg', 6] }, { give: { emerald: 2 }, get: ['friedEgg', 4] }, { give: { emerald: 1 }, get: ['wheat', 10] },
    { give: { emerald: 3 }, get: ['woodFence', 16] }, { give: { egg: 12 }, get: ['emerald', 1] }, { give: { milk: 4 }, get: ['emerald', 1] }] },
  gunsmith: { name: 'Gunsmith', icon: '🔫', coat: '#2f4a5a', trim: '#ffd54a', hat: '#1e2e38', trades: [
    { give: { emerald: 14 }, get: ['pistol', 1] }, { give: { emerald: 24 }, get: ['smg', 1] }, { give: { emerald: 26 }, get: ['shotgun', 1] }, { give: { emerald: 30 }, get: ['rifle', 1] },
    { give: { emerald: 2 }, get: ['rounds9mm', 20] }, { give: { emerald: 3 }, get: ['shells12', 10] }, { give: { emerald: 3 }, get: ['rounds556', 20] }, { give: { emerald: 4 }, get: ['rounds308', 12] },
    { give: { emerald: 6 }, get: ['redDot', 1] }, { give: { emerald: 8 }, get: ['holo', 1] }, { give: { emerald: 8 }, get: ['suppressor', 1] }, { give: { emerald: 5 }, get: ['foregrip', 1] }, { give: { emerald: 6 }, get: ['extMag', 1] }, { give: { emerald: 14 }, get: ['scope4x', 1] }] },
  mason: { name: 'Mason', icon: '🧱', coat: '#7a7a80', trim: '#4f5054', hat: '#5a5a60', trades: [
    { give: { emerald: 1 }, get: ['stoneBrick', 16] }, { give: { emerald: 1 }, get: ['brick', 16] }, { give: { emerald: 1 }, get: ['mossyCobble', 16] }, { give: { emerald: 1 }, get: ['sandstone', 16] },
    { give: { emerald: 1 }, get: ['stoneSlab', 16] }, { give: { emerald: 1 }, get: ['cobbleSlab', 16] }, { give: { emerald: 2 }, get: ['gleamrock', 4] }, { give: { cobble: 24 }, get: ['emerald', 1] }] },
};
// 🧑‍🌾 Villager trades: give → get
export const TRADES = [
  { give: { emerald: 2 }, get: ['rounds9mm', 20] },
  { give: { emerald: 3 }, get: ['shells12', 10] },
  { give: { emerald: 3 }, get: ['rounds556', 20] },
  { give: { emerald: 3 }, get: ['mendKit', 1] },
  { give: { emerald: 2 }, get: ['roastGrumpkin', 2] },
  { give: { emerald: 5 }, get: ['ammoPack', 1] },
  { give: { emerald: 3 }, get: ['ammoBox', 1] },
  { give: { emerald: 4 }, get: ['ironIngot', 4] },
  { give: { emerald: 9 }, get: ['plateVest', 1] },
  { give: { emerald: 7 }, get: ['plateHelmet', 1] },
  { give: { emerald: 8 }, get: ['plateLegs', 1] },
  { give: { emerald: 6 }, get: ['plateBoots', 1] },
  { give: { emerald: 3 }, get: ['paddedBoots', 1] },
  { give: { emerald: 14 }, get: ['pistol', 1] },
  { give: { emerald: 30 }, get: ['rifle', 1] },
  { give: { emerald: 12 }, get: ['reinforcer1', 1] },
  { give: { emerald: 40 }, get: ['reinforcer2', 1] },
  { give: { cobble: 24 }, get: ['emerald', 1] },
  { give: { driftLog: 12 }, get: ['emerald', 1] },
  { give: { ironIngot: 4 }, get: ['emerald', 1] },
  { give: { goldIngot: 2 }, get: ['emerald', 3] },
  { give: { copperIngot: 8 }, get: ['emerald', 1] },
];
