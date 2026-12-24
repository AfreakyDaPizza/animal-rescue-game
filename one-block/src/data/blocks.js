// 🧱 Block types. Every texture is drawn by code in textures.js (our own pixel art).
// hard = seconds to break by hand. tool = which tool breaks it fast. drop = item id (default = same id).
// ⛏️ tool 'pick' blocks NEED a pickaxe: tier = which pickaxe (1 wood, 2 stone, 3 iron, 4 gunmetal; default 1).
//    Wrong tool = very slow and it drops nothing.
// tiles: names of painters in textures.js (top / side / bottom).

export const BLOCK_LIST = [
  { id: 'air' },
  { id: 'mossyTurf', name: 'Mossy Turf', hard: 0.7, tool: 'shovel', tiles: ['turfTop', 'turfSide', 'loam'], drop: 'loam' },
  { id: 'loam', name: 'Loam', hard: 0.6, tool: 'shovel', tiles: ['loam'] },
  { id: 'cobble', name: 'Cobble', hard: 2.2, tool: 'pick', tiles: ['cobble'] },
  { id: 'slate', name: 'Stone', hard: 2.0, tool: 'pick', tiles: ['slate'], drop: 'cobble' },
  { id: 'gravel', name: 'Gravel', hard: 0.7, tool: 'shovel', tiles: ['gravel'] },
  { id: 'sootOre', name: 'Coal Ore', hard: 2.6, tool: 'pick', tier: 1, tiles: ['sootOre'], drop: 'sootLump' },
  { id: 'rustOre', name: 'Iron Ore', hard: 3.0, tool: 'pick', tier: 2, tiles: ['rustOre'], drop: 'rawIron' },
  { id: 'glimmerOre', name: 'Glimmer Ore', hard: 3.4, tool: 'pick', tier: 4, tiles: ['glimmerOre'], drop: 'glimmerShard' },
  { id: 'gunmetalOre', name: 'Gunmetal Ore', hard: 4.0, tool: 'pick', tier: 3, tiles: ['gunmetalOre'], drop: 'gunmetalScrap' },
  { id: 'driftLog', name: 'Driftwood Log', hard: 1.6, tool: 'axe', tiles: ['driftLogTop', 'driftLogSide', 'driftLogTop'] },
  { id: 'driftPlanks', name: 'Driftwood Planks', hard: 1.4, tool: 'axe', tiles: ['driftPlanks'] },
  { id: 'pineLog', name: 'Pine Log', hard: 1.6, tool: 'axe', tiles: ['pineLogTop', 'pineLogSide', 'pineLogTop'] },
  { id: 'gloomleaf', name: 'Gloomleaf', hard: 0.3, tool: 'axe', tiles: ['gloomleaf'], cutout: true },
  { id: 'duneSand', name: 'Dune Sand', hard: 0.6, tool: 'shovel', tiles: ['duneSand'] },
  { id: 'sandstone', name: 'Sandstone', hard: 1.6, tool: 'pick', tiles: ['sandstoneTop', 'sandstoneSide', 'sandstoneTop'] },
  { id: 'clay', name: 'Riverclay', hard: 0.8, tool: 'shovel', tiles: ['clay'] },
  { id: 'cactus', name: 'Prickle Cactus', hard: 0.5, tool: 'axe', tiles: ['cactusTop', 'cactusSide', 'cactusTop'] },
  { id: 'pumpkin', name: 'Grumpkin', hard: 1.0, tool: 'axe', tiles: ['pumpkinTop', 'pumpkinFace', 'pumpkinTop'], light: 0 },
  { id: 'frostpack', name: 'Frostpack', hard: 0.6, tool: 'shovel', tiles: ['frostpack'] },
  { id: 'rimeIce', name: 'Rime Ice', hard: 1.0, tool: 'pick', tiles: ['rimeIce'], slippery: true },
  { id: 'voidstone', name: 'Voidstone', hard: 5.0, tool: 'pick', tier: 4, tiles: ['voidstone'] },
  { id: 'bonebrick', name: 'Bonebrick', hard: 2.6, tool: 'pick', tiles: ['bonebrick'] },
  { id: 'ashBlock', name: 'Ash Block', hard: 0.8, tool: 'shovel', tiles: ['ashBlock'] },
  { id: 'glowshroom', name: 'Glowshroom Cap', hard: 0.6, tool: 'axe', tiles: ['glowshroom'], glow: true },
  { id: 'abyssCore', name: 'Abyss Core', hard: 6.0, tool: 'pick', tier: 4, tiles: ['abyssCore'], glow: true, drop: 'abyssShard' },
  { id: 'glass', name: 'Clear Pane', hard: 0.4, tool: 'any', tiles: ['glass'], cutout: true, drop: null },
  { id: 'workbench', name: 'Workbench', hard: 1.6, tool: 'axe', tiles: ['benchTop', 'benchSide', 'benchBottom', 'benchFront'], use: 'craft', crafting: true },
  { id: 'gunsmithTable', name: 'Gun Smith Table', hard: 2.4, tool: 'axe', tiles: ['gunsmithTop', 'gunsmithSide', 'driftPlanks', 'gunsmithFront'], use: 'gunsmith', crafting: true },
  { id: 'ammoTable', name: 'Ammo Table', hard: 2.0, tool: 'axe', tiles: ['ammoTop', 'ammoSide', 'driftPlanks', 'ammoFront'], use: 'ammo', crafting: true },
  { id: 'kiln', name: 'Kiln', hard: 2.6, tool: 'pick', tiles: ['kilnTop', 'kilnSide', 'kilnTop', 'kilnFront'], use: 'kiln', crafting: true },
  { id: 'lootCrate', name: 'Loot Crate', hard: 1.4, tool: 'axe', tiles: ['crateTop', 'crateSide', 'crateTop', 'crateFront'], use: 'chest' },
  { id: 'nightCache', name: 'Night Cache', hard: 99, tool: 'axe', tiles: ['cacheTop', 'cacheSide', 'cacheTop'], use: 'chest', glow: true, drop: null },
  { id: 'torch', name: 'Torch', hard: 0.05, tool: 'any', tiles: ['torchIcon'], torch: true, light: 1 },
  { id: 'brick', name: 'Red Brick', hard: 2.4, tool: 'pick', tiles: ['brick'] },
  { id: 'nightstone', name: 'Nightstone', hard: 3.5, tool: 'pick', tiles: ['nightstone'], drop: 'cobble' },
  { id: 'oneBlock', name: 'The One Block', hard: 0, tiles: ['loam'] },
  // Hub-only decoration
  { id: 'hubPlanks', name: 'Lantern Planks', hard: 999, tiles: ['hubPlanks'], drop: null },
  { id: 'hubStone', name: 'Old Stone', hard: 999, tiles: ['hubStone'], drop: null },
  { id: 'hubGem', name: 'Gem Block', hard: 999, tiles: ['hubGem'], glow: true, drop: null },
  { id: 'portalEasy', name: 'Easy Portal', hard: 999, tiles: ['portalEasy'], glow: true, drop: null, noCollide: true, cutout: true },
  { id: 'portalHard', name: 'Hard Portal', hard: 999, tiles: ['portalHard'], glow: true, drop: null, noCollide: true, cutout: true },
  // added later (kept at the end so old saves keep their block numbers)
  { id: 'copperOre', name: 'Copper Ore', hard: 2.8, tool: 'pick', tier: 2, tiles: ['copperOre'], drop: 'rawCopper' },
  { id: 'goldOre', name: 'Gold Ore', hard: 3.2, tool: 'pick', tier: 3, tiles: ['goldOre'], drop: 'rawGold' },
  { id: 'sapling', name: 'Driftwood Sapling', hard: 0.1, tool: 'any', tiles: ['sapling'], cutout: true, cross: true, passable: true },
  // 🛡️ defences (made at the Defence Bench; rare drops late in the One Block). defence = monsters can't break them
  { id: 'defenceBench', name: 'Defence Bench', hard: 2.4, tool: 'pick', tiles: ['defBenchTop', 'defBenchSide', 'driftPlanks', 'defBenchFront'], use: 'defence', crafting: true, defence: true },
  { id: 'laserEmitter', name: 'Laser Emitter', hard: 2.0, tool: 'pick', tiles: ['laserTop', 'laserSide', 'laserTop'], glow: true, defence: true, rare: true },
  { id: 'laserHot', name: 'Burning Laser Emitter', hard: 2.4, tool: 'pick', tiles: ['laserTop', 'laserHotSide', 'laserTop'], glow: true, defence: true, rare: true },
  { id: 'sentry', name: 'Sentry Turret', hard: 3.0, tool: 'pick', tiles: ['sentryTop', 'sentrySide', 'sentryTop'], use: 'sentry', defence: true, rare: true },
  { id: 'tesla', name: 'Tesla Coil', hard: 3.0, tool: 'pick', tiles: ['teslaTop', 'teslaSide', 'teslaTop'], defence: true, rare: true },
  { id: 'mine', name: 'Hidden Mine', hard: 0.6, tool: 'shovel', tiles: ['turfTop', 'mineSide', 'loam'], defence: true, rare: true },
  { id: 'keypadDoor', name: 'Keypad Door', hard: 3.0, tool: 'pick', tiles: ['doorTop', 'doorSide', 'doorTop'], use: 'keypad', defence: true },
  { id: 'keypadDoorOpen', name: 'Keypad Door (open)', hard: 3.0, tool: 'pick', tiles: ['doorTop', 'doorOpen', 'doorTop'], cutout: true, passable: true, use: 'keypad', defence: true, drop: 'keypadDoor' },
  { id: 'motionLight', name: 'Motion Light', hard: 1.0, tool: 'pick', tiles: ['motionLight'], glow: true, defence: true, rare: true },
  { id: 'radar', name: 'Alarm Radar', hard: 2.0, tool: 'pick', tiles: ['radarTop', 'radarSide', 'radarTop'], defence: true, rare: true },
  { id: 'reinforcedCobble', name: 'Reinforced Cobble', hard: 4.0, tool: 'pick', tier: 2, tiles: ['rCobble'], reinforced: true, rare: true },
  { id: 'reinforcedPlanks', name: 'Reinforced Planks', hard: 3.4, tool: 'axe', tiles: ['rPlanks'], reinforced: true },
  { id: 'reinforcedBrick', name: 'Reinforced Brick', hard: 4.5, tool: 'pick', tier: 2, tiles: ['rBrick'], reinforced: true },
  { id: 'reinforcedGlass', name: 'Reinforced Glass', hard: 3.0, tool: 'pick', tier: 2, tiles: ['rGlass'], cutout: true, reinforced: true },
  { id: 'ammoBox', name: 'Ammo Box', hard: 1.4, tool: 'axe', tiles: ['ammoBoxTop', 'ammoBoxSide', 'ammoBoxTop', 'ammoBoxFront'], use: 'ammobox' },
  { id: 'hubButton', name: 'Strange Button', hard: 999, tiles: ['hubButton'], drop: null },
  { id: 'secCamera', name: 'Security Camera', hard: 1.6, tool: 'pick', tiles: ['camTop', 'camSide', 'camTop'], defence: true, rare: true },
  { id: 'camMonitor', name: 'Camera Monitor', hard: 1.6, tool: 'pick', tiles: ['monTop', 'monFront', 'monTop'], use: 'monitor', defence: true },
  { id: 'attachTable', name: 'Attachment Table', hard: 2.0, tool: 'axe', tiles: ['attTop', 'attSide', 'driftPlanks', 'attFront'], use: 'attach', crafting: true },
  // 🌾 farming (v9): farmland + 4 crops x 4 growth stages (stage 3 = ready to harvest)
  { id: 'farmland', name: 'Farmland', hard: 0.6, tool: 'shovel', tiles: ['farmTop', 'loam', 'loam'], drop: 'loam' },
  ...['wheat', 'carrot', 'potato', 'pumpkin'].flatMap((c) => [0, 1, 2, 3].map((st) => ({ id: `${c}Crop${st}`, name: { wheat: 'Wheat', carrot: 'Carrots', potato: 'Potatoes', pumpkin: 'Pumpkin Vine' }[c] + (st === 3 ? ' (ready!)' : ''), hard: 0.05, tool: 'any', tiles: [`${c}${st}`], cutout: true, cross: true, passable: true, crop: c, stage: st, drop: null }))),
  // 🛏️ bed (2 blocks long, low)
  { id: 'bedFoot', name: 'Bed', hard: 0.4, tool: 'axe', tiles: ['bedTopFoot', 'bedSide', 'driftPlanks'], use: 'bed', low: 0.56, drop: 'bed' },
  { id: 'bedHead', name: 'Bed', hard: 0.4, tool: 'axe', tiles: ['bedTopHead', 'bedSide', 'driftPlanks'], use: 'bed', low: 0.56, drop: null },
  { id: 'woodDoor', name: 'Wooden Door', hard: 1.2, tool: 'axe', tiles: ['doorWoodTop', 'doorWood', 'doorWoodTop'], use: 'door' },
  { id: 'woodDoorOpen', name: 'Wooden Door (open)', hard: 1.2, tool: 'axe', tiles: ['doorWoodTop', 'doorWoodOpen', 'doorWoodTop'], use: 'door', cutout: true, passable: true, drop: 'woodDoor' },
  // 🔥 v11: the Kiln while it is smelting (same block, glowing front)
  { id: 'kilnLit', name: 'Kiln', hard: 2.6, tool: 'pick', tiles: ['kilnTop', 'kilnSide', 'kilnTop', 'kilnFrontLit'], use: 'kiln', crafting: true, drop: 'kiln' },
  // 🚪 v12: doors are 2 blocks high — these are the TOP halves (placed together with the bottom, break together, drop one door)
  { id: 'keypadDoorUp', name: 'Keypad Door', hard: 3.0, tool: 'pick', tiles: ['doorTop', 'doorSideUp', 'doorTop'], use: 'keypad', defence: true, drop: 'keypadDoor' },
  { id: 'keypadDoorUpOpen', name: 'Keypad Door (open)', hard: 3.0, tool: 'pick', tiles: ['doorTop', 'doorOpen', 'doorTop'], cutout: true, passable: true, use: 'keypad', defence: true, drop: 'keypadDoor' },
  { id: 'woodDoorUp', name: 'Wooden Door', hard: 1.2, tool: 'axe', tiles: ['doorWoodTop', 'doorWoodUp', 'doorWoodTop'], use: 'door', drop: 'woodDoor' },
  { id: 'woodDoorUpOpen', name: 'Wooden Door (open)', hard: 1.2, tool: 'axe', tiles: ['doorWoodTop', 'doorWoodOpen', 'doorWoodTop'], use: 'door', cutout: true, passable: true, drop: 'woodDoor' },
  // 🌍 v12 Wild World blocks (appended: never reorder, saves use these numbers)
  { id: 'water', name: 'Water', hard: 99, tool: 'any', tiles: ['water'], cutout: true, water: true, passable: true, noCollide: true, drop: null, fluid: 'water', source: true, level: 8 },
  { id: 'deepRock', name: 'Deeprock', hard: 999, tool: 'pick', tiles: ['deepRock'], drop: null },
  { id: 'snowTurf', name: 'Snowy Turf', hard: 0.7, tool: 'shovel', tiles: ['snowTop', 'snowSide', 'loam'], drop: 'loam' },
  { id: 'tallGrass', name: 'Tall Grass', hard: 0.05, tool: 'any', tiles: ['tallGrass'], cross: true, cutout: true, passable: true, noCollide: true, drop: null },
  { id: 'flowerRed', name: 'Emberbloom', hard: 0.05, tool: 'any', tiles: ['flowerRed'], cross: true, cutout: true, passable: true, noCollide: true },
  { id: 'flowerYellow', name: 'Sunbutton', hard: 0.05, tool: 'any', tiles: ['flowerYellow'], cross: true, cutout: true, passable: true, noCollide: true },
  { id: 'flowerBlue', name: 'Frostbell', hard: 0.05, tool: 'any', tiles: ['flowerBlue'], cross: true, cutout: true, passable: true, noCollide: true },
  { id: 'pineLeaves', name: 'Pine Needles', hard: 0.3, tool: 'axe', tiles: ['pineLeaves'], cutout: true },
  { id: 'paleLog', name: 'Paleleaf Birch Log', hard: 1.6, tool: 'axe', tiles: ['paleLogTop', 'paleLogSide', 'paleLogTop'] },
  { id: 'paleLeaves', name: 'Paleleaf Birch Leaves', hard: 0.3, tool: 'axe', tiles: ['paleLeaves'], cutout: true },
  { id: 'duskLog', name: 'Duskwood Log', hard: 1.6, tool: 'axe', tiles: ['duskLogTop', 'duskLogSide', 'duskLogTop'] },
  { id: 'duskLeaves', name: 'Duskwood Leaves', hard: 0.3, tool: 'axe', tiles: ['duskLeaves'], cutout: true },
  { id: 'bogLog', name: 'Bogwood Log', hard: 1.6, tool: 'axe', tiles: ['bogLogTop', 'bogLogSide', 'bogLogTop'] },
  { id: 'bogLeaves', name: 'Bogwood Leaves', hard: 0.3, tool: 'axe', tiles: ['bogLeaves'], cutout: true },
  { id: 'pinePlanks', name: 'Pine Planks', hard: 1.4, tool: 'axe', tiles: ['pinePlanks'] },
  { id: 'palePlanks', name: 'Paleleaf Birch Planks', hard: 1.4, tool: 'axe', tiles: ['palePlanks'] },
  { id: 'duskPlanks', name: 'Duskwood Planks', hard: 1.4, tool: 'axe', tiles: ['duskPlanks'] },
  { id: 'bogPlanks', name: 'Bogwood Planks', hard: 1.4, tool: 'axe', tiles: ['bogPlanks'] },
  { id: 'driftSlab', name: 'Driftwood Slab', hard: 1.2, tool: 'axe', tiles: ['driftPlanks'], low: 0.5 },
  { id: 'driftStairs', name: 'Driftwood Stairs', hard: 1.4, tool: 'axe', tiles: ['driftPlanks'], stairs: true, low: 0.5 },
  { id: 'pineSlab', name: 'Pine Slab', hard: 1.2, tool: 'axe', tiles: ['pinePlanks'], low: 0.5 },
  { id: 'pineStairs', name: 'Pine Stairs', hard: 1.4, tool: 'axe', tiles: ['pinePlanks'], stairs: true, low: 0.5 },
  { id: 'paleSlab', name: 'Paleleaf Birch Slab', hard: 1.2, tool: 'axe', tiles: ['palePlanks'], low: 0.5 },
  { id: 'paleStairs', name: 'Paleleaf Birch Stairs', hard: 1.4, tool: 'axe', tiles: ['palePlanks'], stairs: true, low: 0.5 },
  { id: 'duskSlab', name: 'Duskwood Slab', hard: 1.2, tool: 'axe', tiles: ['duskPlanks'], low: 0.5 },
  { id: 'duskStairs', name: 'Duskwood Stairs', hard: 1.4, tool: 'axe', tiles: ['duskPlanks'], stairs: true, low: 0.5 },
  { id: 'bogSlab', name: 'Bogwood Slab', hard: 1.2, tool: 'axe', tiles: ['bogPlanks'], low: 0.5 },
  { id: 'bogStairs', name: 'Bogwood Stairs', hard: 1.4, tool: 'axe', tiles: ['bogPlanks'], stairs: true, low: 0.5 },
  { id: 'cobbleSlab', name: 'Cobble Slab', hard: 1.2, tool: 'pick', tiles: ['cobble'], low: 0.5 },
  { id: 'cobbleStairs', name: 'Cobble Stairs', hard: 1.4, tool: 'pick', tiles: ['cobble'], stairs: true, low: 0.5 },
  { id: 'stoneSlab', name: 'Stone Brick Slab', hard: 1.2, tool: 'pick', tiles: ['stoneBrick'], low: 0.5 },
  { id: 'stoneStairs', name: 'Stone Brick Stairs', hard: 1.4, tool: 'pick', tiles: ['stoneBrick'], stairs: true, low: 0.5 },
  { id: 'stoneBrick', name: 'Stone Bricks', hard: 2.2, tool: 'pick', tiles: ['stoneBrick'] },
  // 🛡️ v12 defences
  { id: 'barbedWire', name: 'Barbed Wire', hard: 0.8, tool: 'any', tiles: ['barbedWire'], cross: true, cutout: true, passable: true, noCollide: true, defence: true },
  { id: 'barbedFence', name: 'Barbed Fence', hard: 2.0, tool: 'pick', tiles: ['barbedFenceTop', 'barbedFence', 'barbedFenceTop'], cutout: true, defence: true },
  { id: 'infTurret', name: 'Infinite Turret', hard: 3.5, tool: 'pick', tiles: ['infTurretTop', 'infTurretSide', 'infTurretTop'], defence: true, rare: true },
  // ⛏️ v13: the deep layer + deep ores
  { id: 'deepstone', name: 'Deepstone', hard: 3.6, tool: 'pick', tier: 3, tiles: ['deepstone'] },
  { id: 'armsOre', name: 'Arms Ore', hard: 4.5, tool: 'pick', tier: 3, tiles: ['armsOre'], drop: 'rawGunsteel' },
  { id: 'emberiteOre', name: 'Emberite Ore', hard: 4.2, tool: 'pick', tier: 3, tiles: ['emberiteOre'], glow: true, drop: 'emberite' },
  { id: 'voidshardOre', name: 'Voidshard Ore', hard: 5.0, tool: 'pick', tier: 4, tiles: ['voidshardOre'], drop: 'voidShard' },
  // 🦇 v14: Stalastone dripstone caves + 🧊 icy biomes
  { id: 'stalastone', name: 'Stalastone', hard: 1.8, tool: 'pick', tiles: ['stalastone'] },
  { id: 'stalactite', name: 'Stalactite', hard: 0.4, tool: 'pick', tiles: ['stalactite'], cross: true, cutout: true, passable: true, noCollide: true },
  { id: 'stalagmite', name: 'Stalagmite', hard: 0.4, tool: 'pick', tiles: ['stalagmite'], cross: true, cutout: true, passable: true, noCollide: true, spiky: true },
  { id: 'packedIce', name: 'Packed Ice', hard: 1.2, tool: 'pick', tiles: ['packedIce'], slippery: true },
  { id: 'glacierIce', name: 'Glacier Ice', hard: 1.5, tool: 'pick', tiles: ['glacierIce'], slippery: true },
  // 🔥 v14b: The Cinderdeep (fire dimension) + its portal
  { id: 'obsidite', name: 'Obsidite', hard: 12, tool: 'pick', tier: 4, tiles: ['obsidite'] },
  { id: 'cinderPortal', name: 'Cinderdeep Portal', hard: 999, tiles: ['cinderPortal'], glow: true, cutout: true, passable: true, noCollide: true, drop: null, dim: true },
  { id: 'cinderRock', name: 'Cinderrock', hard: 1.4, tool: 'pick', tiles: ['cinderRock'] },
  { id: 'basalt', name: 'Basalt', hard: 2.2, tool: 'pick', tiles: ['basaltTop', 'basaltSide', 'basaltTop'] },
  { id: 'gloomsand', name: 'Gloomsand', hard: 0.7, tool: 'shovel', tiles: ['gloomsand'], slowWalk: 0.45 },
  { id: 'lava', name: 'Lava', hard: 999, tool: 'any', tiles: ['lava'], glow: true, lava: true, passable: true, noCollide: true, drop: null, dim: true, fluid: 'lava', source: true, level: 8 },
  { id: 'emberStem', name: 'Embercap Stem', hard: 1.4, tool: 'axe', tiles: ['emberStemTop', 'emberStem', 'emberStemTop'] },
  { id: 'emberCap', name: 'Embercap', hard: 0.6, tool: 'axe', tiles: ['emberCap'], glow: true },
  { id: 'gloamStem', name: 'Gloamcap Stem', hard: 1.4, tool: 'axe', tiles: ['gloamStemTop', 'gloamStem', 'gloamStemTop'] },
  { id: 'gloamCap', name: 'Gloamcap', hard: 0.6, tool: 'axe', tiles: ['gloamCap'], glow: true },
  { id: 'gleamrock', name: 'Gleamrock', hard: 0.9, tool: 'pick', tiles: ['gleamrock'], glow: true, lamp: true },
  { id: 'cindershardOre', name: 'Cindershard Ore', hard: 2.4, tool: 'pick', tier: 2, tiles: ['cindershardOre'], drop: 'cindershard' },
  { id: 'duskforgeOre', name: 'Duskforge Ore', hard: 8, tool: 'pick', tier: 4, tiles: ['duskforgeOreTop', 'duskforgeOre', 'duskforgeOreTop'], drop: 'duskforgeScrap' },
  { id: 'cinderBrick', name: 'Cinder Brick', hard: 3, tool: 'pick', tiles: ['cinderBrick'] },
  { id: 'cinderSpawner', name: 'Cinder Spawner', hard: 6, tool: 'pick', tier: 3, tiles: ['cinderSpawner'], cutout: true, glow: true, drop: null, dim: true },
  { id: 'cinderChest', name: 'Fortress Chest', hard: 2.2, tool: 'axe', tiles: ['cinderChestTop', 'cinderChestSide', 'cinderChestTop', 'cinderChestFront'], use: 'chest', dim: true },
  // 🏘️ v18 Wild World structures
  { id: 'mossyCobble', name: 'Mossy Cobble', hard: 2.2, tool: 'pick', tiles: ['mossyCobble'] },
  { id: 'monsterSpawner', name: 'Monster Cage', hard: 5, tool: 'pick', tier: 2, tiles: ['monsterSpawner'], cutout: true, drop: null, dim: true },
  { id: 'ruinChest', name: 'Old Chest', hard: 1.6, tool: 'axe', tiles: ['crateTop', 'crateSide', 'crateTop', 'crateFront'], use: 'chest', dim: true },
  { id: 'rail', name: 'Old Rail', hard: 0.5, tool: 'pick', tiles: ['rail'], low: 0.0625, cutout: true },
  // 💧🌋 v19 flowing water + lava (levels: water 7…1, lava 6/4/2; 'Fall' = pouring down)
  ...[1, 2, 3, 4, 5, 6, 7].map((l) => ({ id: 'waterFlow' + l, name: 'Flowing Water', hard: 99, tool: 'any', tiles: ['water'], cutout: true, water: true, passable: true, noCollide: true, drop: null, fluid: 'water', level: l, flow: true })),
  { id: 'waterFall', name: 'Waterfall', hard: 99, tool: 'any', tiles: ['water'], cutout: true, water: true, passable: true, noCollide: true, drop: null, fluid: 'water', level: 8, fall: true, flow: true },
  ...[2, 4, 6].map((l) => ({ id: 'lavaFlow' + l, name: 'Flowing Lava', hard: 999, tool: 'any', tiles: ['lava'], glow: true, lava: true, passable: true, noCollide: true, drop: null, dim: true, fluid: 'lava', level: l, flow: true })),
  { id: 'lavaFall', name: 'Lavafall', hard: 999, tool: 'any', tiles: ['lava'], glow: true, lava: true, passable: true, noCollide: true, drop: null, dim: true, fluid: 'lava', level: 8, fall: true, flow: true },
  // 🌿 v19 Lush Caves
  { id: 'caveMoss', name: 'Cave Moss', hard: 0.5, tool: 'shovel', tiles: ['caveMoss'] },
  { id: 'glowvine', name: 'Glowvine', hard: 0.1, tool: 'any', tiles: ['glowvine'], cross: true, cutout: true, passable: true, noCollide: true, hang: true },
  { id: 'glowvineBerry', name: 'Glowvine with Lumiberries', hard: 0.1, tool: 'any', tiles: ['glowvineBerry'], cross: true, cutout: true, passable: true, noCollide: true, hang: true, glow: true, lamp: true, drop: 'lumiberry' },
  { id: 'bloombush', name: 'Bloombush', hard: 0.4, tool: 'axe', tiles: ['bloombushTop', 'bloombushSide', 'bloombushSide'], cutout: true },
  { id: 'bloombushFlower', name: 'Blossoming Bloombush', hard: 0.4, tool: 'axe', tiles: ['bloombushFlowerTop', 'bloombushFlowerSide', 'bloombushSide'], cutout: true },
  { id: 'droopleaf', name: 'Droopleaf', hard: 0.3, tool: 'axe', tiles: ['droopleaf', 'droopleafStem'], pad: true, low: 0.94 },
  { id: 'droopleafTilt', name: 'Droopleaf', hard: 0.3, tool: 'axe', tiles: ['droopleaf', 'droopleafStem'], pad: true, tilt: true, passable: true, noCollide: true, drop: 'droopleaf', noEnd: true },
  { id: 'droopleafStem', name: 'Droopleaf Stem', hard: 0.2, tool: 'any', tiles: ['droopleafStem'], cross: true, cutout: true, passable: true, noCollide: true, drop: 'droopleaf' },
];

export const BLOCKS = {};
export const BLOCK_BY_NUM = [];
BLOCK_LIST.forEach((b, i) => {
  b.num = i;
  if (b.tool === 'pick' && !b.tier) b.tier = 1;
  if (b.drop === undefined) b.drop = b.id;
  BLOCKS[b.id] = b;
  BLOCK_BY_NUM[i] = b;
});
export const B = (id) => BLOCKS[id].num;
// THE END stage: every natural block can appear (no crafting blocks, no special blocks)
export const END_BLOCKS = BLOCK_LIST.filter((b) => b.hard && b.hard < 90 && !b.water && !b.dim && !b.lava && !b.fluid && !b.noEnd && !b.hang && !b.stairs && !b.cross && !b.low && !b.crafting && !b.use && !b.torch && !b.rare && !b.reinforced && !b.defence && !b.crop && b.id !== 'farmland' && b.id !== 'glass' && b.id !== 'oneBlock' && b.id !== 'sapling').map((b) => b.id);
// rare tech / defence blocks the One Block can give late in the game
export const RARE_BLOCKS = BLOCK_LIST.filter((b) => b.rare && b.id !== 'infTurret').map((b) => b.id); // the Infinite Turret is only crafted (expensive)
