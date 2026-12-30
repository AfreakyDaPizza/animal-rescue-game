// 🌍 Wild World: our own procedural voxel world (same blocks + textures as One Block).
// Chunks are 16×16 columns made on the fly around you from a SEED, so the save is only
// the seed + the blocks you changed (world.diff). v19: 100,000 × 100,000 blocks.
//   createWild(world, seed, v) → { gen(cx, cz) → Uint8Array, heightAt, biomeAt, spawnPoint(), update(pos, dist), preload(pos, r), biomeName(x, z), H, SEA, deep }
//   v 1 = the old worlds (96 high, surface ~y 38) — kept exactly as they were so old saves never break
//   v 2 = ⛏️ v19 DEEP worlds: 192 high, surface ~y 122, very deep caves, aquifers, lava lakes, shafts, 🌿 Lush Caves, springs
import { B } from './data/blocks.js';
import { createStructures } from './structures.js';
import { settleInColumn } from './fluids.js';
import { GRAND_SPAWN_CHANCE, GRAND_VALLEY } from './data/balance.js';

export const WILD_H = 96;
export const SEA = 34;
export const DEEP_H = 192, DEEP_DY = 84, DEEP_LAVA = 12; // v19: deep worlds (lava lakes fill caves up to y 12)
export const WORLD_EDGE = 50000; // 🧱 v19: the world is 100,000 × 100,000 blocks (a glowing wall at ±50,000)

// ---------- seeded simplex noise (2D + 3D) ----------
export function makeNoise(seed) {
  const p = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const G3 = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  function n2(xin, yin) {
    const sk = (xin + yin) * F2, i = Math.floor(xin + sk), j = Math.floor(yin + sk);
    const t = (i + j) * G2, x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0; if (t0 > 0) { const g = G3[p[ii + p[jj]] % 12]; t0 *= t0; n += t0 * t0 * (g[0] * x0 + g[1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1; if (t1 > 0) { const g = G3[p[ii + i1 + p[jj + j1]] % 12]; t1 *= t1; n += t1 * t1 * (g[0] * x1 + g[1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2; if (t2 > 0) { const g = G3[p[ii + 1 + p[jj + 1]] % 12]; t2 *= t2; n += t2 * t2 * (g[0] * x2 + g[1] * y2); }
    return 70 * n;
  }
  function n3(x, y, z) {
    const F3 = 1 / 3, G3c = 1 / 6;
    const sk = (x + y + z) * F3, i = Math.floor(x + sk), j = Math.floor(y + sk), k = Math.floor(z + sk);
    const t = (i + j + k) * G3c, x0 = x - (i - t), y0 = y - (j - t), z0 = z - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const c = [[x0, y0, z0, 0, 0, 0], [x0 - i1 + G3c, y0 - j1 + G3c, z0 - k1 + G3c, i1, j1, k1], [x0 - i2 + 2 * G3c, y0 - j2 + 2 * G3c, z0 - k2 + 2 * G3c, i2, j2, k2], [x0 - 1 + 0.5, y0 - 1 + 0.5, z0 - 1 + 0.5, 1, 1, 1]];
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0;
    for (const [a, b, d, oi, oj, ok] of c) {
      let tt = 0.6 - a * a - b * b - d * d;
      if (tt < 0) continue;
      const g = G3[p[ii + oi + p[jj + oj + p[kk + ok]]] % 12];
      tt *= tt; n += tt * tt * (g[0] * a + g[1] * b + g[2] * d);
    }
    return 32 * n;
  }
  const fbm = (x, z, oct) => { let a = 0, amp = 1, f = 1, sum = 0; for (let o = 0; o < oct; o++) { a += n2(x * f, z * f) * amp; sum += amp; amp *= 0.5; f *= 2; } return a / sum; };
  return { n2, n3, fbm };
}
// cheap deterministic hash → 0..1
const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 144665) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// 🏔️ v36: is this a Grand Valley seed? (decided by the seed alone; only NEW deep worlds use it — see run.grand)
export const isGrandSeed = (seed) => hash(seed | 0, 4242, 77, 1) < GRAND_SPAWN_CHANCE;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export const BIOMES = {
  ocean: { name: '🌊 Ocean' }, beach: { name: '🏖️ Beach' }, plains: { name: '🌾 Plains' }, forest: { name: '🌳 Forest' },
  pale: { name: '🤍 Paleleaf Forest' }, dark: { name: '🌲 Dark Forest' }, desert: { name: '🏜️ Desert' }, snowy: { name: '❄️ Snowy Taiga' },
  mountains: { name: '⛰️ Mountains' }, swamp: { name: '🐸 Swamp' },
  icespikes: { name: '🧊 Ice Spikes' }, glacier: { name: '🏔️ Frozen Glacier' }, // v14
};

// 🏗️ v49E: the block numbers terrain + structures use (also used by the Creative Structure Tool)
export function wildIDs() {
  const id = (n) => B(n);
  return {
    air: 0, turf: id('mossyTurf'), loam: id('loam'), stone: id('slate'), sand: id('duneSand'), sandstone: id('sandstone'), gravel: id('gravel'), clay: id('clay'),
    snow: id('snowTurf'), frost: id('frostpack'), ice: id('rimeIce'), water: id('water'), deep: id('deepRock'), cactus: id('cactus'),
    lava: id('lava'), obs: id('obsidite'), deepstone: id('deepstone'), mossy: id('mossyCobble'), spawner: id('monsterSpawner'), chest: id('ruinChest'), rail: id('rail'),
    planks: id('driftPlanks'), roof: id('duskPlanks'), door: id('woodDoor'), doorTop: id('woodDoorUp'), glass: id('glass'), torch: id('torch'), farmland: id('farmland'), wheat3: id('wheatCrop3'),
    stoneBrick: id('stoneBrick'), snowBlock: id('frostpack'), lamp: id('gleamrock'), cobble: id('cobble'), bogPlanks: id('bogPlanks'), palePlanks: id('palePlanks'), pinePlanks: id('pinePlanks'), drip: id('stalastone'), stalactite: id('stalactite'), stalagmite: id('stalagmite'), packed: id('packedIce'), glacier: id('glacierIce'), arms: id('armsOre'), ember: id('emberiteOre'), voidOre: id('voidshardOre'),
    workbench: id('workbench'), carpet: id('carpetRed'), pot: id('flowerPot'), slab: id('driftSlab'), chair: id('driftStairs'), stairs: id('driftStairs'), emerald: id('emeraldOre'),
    oakFence: id('woodFence'), path: id('dirtPath'), bookshelf: id('bookshelf'), lectern: id('lectern'), anvil: id('anvil'), bedHead: id('bedHead'), bedFoot: id('bedFoot'), carrot3: id('carrotCrop3'), potato3: id('potatoCrop3'), stoneSlab: id('stoneSlab'), brick: id('brick'),
    moss: id('caveMoss'), vine: id('glowvine'), vineBerry: id('glowvineBerry'), bush: id('bloombush'), bushFlower: id('bloombushFlower'), leaf: id('droopleaf'), stem: id('droopleafStem'),
    coal: id('sootOre'), copper: id('copperOre'), iron: id('rustOre'), gold: id('goldOre'), glimmer: id('glimmerOre'), gunmetal: id('gunmetalOre'),
    grass: id('tallGrass'), fr: id('flowerRed'), fy: id('flowerYellow'), fb: id('flowerBlue'), pumpkin: id('pumpkin'), shroom: id('glowshroom'),
    oakLog: id('driftLog'), oakLeaf: id('gloomleaf'), pineLog: id('pineLog'), pineLeaf: id('pineLeaves'), paleLog: id('paleLog'), paleLeaf: id('paleLeaves'),
    duskLog: id('duskLog'), duskLeaf: id('duskLeaves'), bogLog: id('bogLog'), bogLeaf: id('bogLeaves'),
  };}

export function createWild(world, seed, v = 1, opts = {}) {
  const deep = v >= 2;
  const H = deep ? DEEP_H : WILD_H, DY = deep ? DEEP_DY : 0, SEAv = SEA + DY;
  const N = makeNoise(seed);
  const N2 = makeNoise(seed * 7 + 13);
  const ID = wildIDs(); // 🏗️ v49E: shared with the Structure Tool


  // ---------- terrain shape + biome (pure functions of x,z) ----------
  function baseColumn(x, z) {
    const cont = N.fbm(x / 260, z / 260, 3);
    const detail = N.fbm(x / 45, z / 45, 3) * 4.5;
    const mt = Math.max(0, N2.fbm(x / 160 + 40, z / 160 - 30, 4) - 0.18) * (cont > -0.15 ? 1 : 0.2);
    const temp = N2.fbm(x / 420 + 300, z / 420, 2), hum = N.fbm(x / 380 - 500, z / 380 + 200, 2);
    let h = 38 + DY + cont * 16 + detail + mt * 95;
    if (deep && mt > 0.12) { h += (mt - 0.12) * 150; if (mt > 0.22) h = Math.floor(h / 5) * 5 + (h % 5) * 0.35; } // ⛰️ v20: much taller mountains with stepped cliffs
    let biome;
    if (h < SEAv - 1) biome = 'ocean';
    else if (h < SEAv + 1.2 && mt < 0.05) biome = 'beach';
    else if (mt > 0.2) biome = 'mountains';
    else if (temp > 0.28 && hum < 0.05) biome = 'desert';
    else if (temp < -0.39) biome = hum > 0.02 ? 'glacier' : 'icespikes'; // 🧊 v14: the coldest places
    else if (temp < -0.3) biome = 'snowy';
    else if (hum > 0.32 && h < SEAv + 9) biome = 'swamp';
    else if (hum > 0.22) biome = 'dark';
    else if (temp < 0.02 && hum > -0.08) biome = 'pale';
    else if (hum > -0.18) biome = 'forest';
    else biome = 'plains';
    if (biome === 'swamp') h = SEAv + 0.4 + (h - SEAv) * 0.15; // swamps are flat and wet
    if (biome === 'glacier') { // 🏔️ flat frozen lakes with tall glacier ridges
      const ridge = 1 - Math.abs(N2.fbm(x / 70 - 77, z / 70 + 31, 2)) * 3;
      h = SEAv - 3 + (h - SEAv) * 0.2 + Math.max(0, ridge) * 14;
    }
    return { h: Math.min(deep ? DEEP_H - 8 : WILD_H - 6, Math.floor(h)), biome, temp, hum };
  }
  // ═════════ 🏔️ v36 GRAND VALLEY ═════════
  // A round plains valley (flat in the middle for the giant village) ringed by tall snowy mountains with
  // a couple of low passes. Everything is a pure function of (seed, x, z): the centre + sizes come from the
  // seed, the ring blends back into the normal terrain (baseColumn) at its outer edge, so there are no seams.
  const G = deep && opts.grand ? (() => {
    const gr = (k) => hash(seed | 0, 4300 + k, 11, 3);
    // the centre: the first spot near the middle of the map with land under it and land around it
    let cx = 0, cz = 0;
    search: for (let r = 0; r <= 640; r += 160) for (let a = 0; a < (r ? 8 : 1); a++) {
      const x = Math.round(Math.cos(a * Math.PI / 4 + gr(1)) * r), z = Math.round(Math.sin(a * Math.PI / 4 + gr(1)) * r);
      let land = 0;
      for (let i = 0; i < 8; i++) { const c = baseColumn(x + Math.round(Math.cos(i * 0.785) * 170), z + Math.round(Math.sin(i * 0.785) * 170)); if (c.h > SEAv + 1 && c.biome !== 'ocean') land++; }
      if (land >= 6) { cx = x; cz = z; break search; }
    }
    const R = GRAND_VALLEY.radius[0] + Math.floor(gr(2) * (GRAND_VALLEY.radius[1] - GRAND_VALLEY.radius[0]));
    const pa = []; const a0 = gr(3) * Math.PI * 2;
    for (let i = 0; i < GRAND_VALLEY.passes; i++) pa.push(a0 + (i * Math.PI * 2) / GRAND_VALLEY.passes + (gr(4 + i) - 0.5) * 0.9);
    return { x: cx, z: cz, R, W: GRAND_VALLEY.ring, flat: 74, Hf: SEAv + GRAND_VALLEY.floor, outer: R + 14 + GRAND_VALLEY.ring + 2,
      peak: GRAND_VALLEY.peak[0] + gr(9) * (GRAND_VALLEY.peak[1] - GRAND_VALLEY.peak[0]), pa };
  })() : null;
  function grandColumn(x, z) {
    const c = baseColumn(x, z);
    const dx = x - G.x, dz = z - G.z, d = Math.hypot(dx, dz);
    if (d >= G.outer) return c;
    const ang = Math.atan2(dz, dx), ca = Math.cos(ang), sa = Math.sin(ang);
    const Rv = G.R + N2.n2(ca * 1.3 + 91, sa * 1.3 - 47) * 10 + N.n2(ca * 3.1 - 12, sa * 3.1 + 5) * 4; // a wobbly (not perfectly round) valley
    // the valley floor: dead flat where the village is, gentle meadow hills further out
    const hill = smooth((d - G.flat) / Math.max(1, Rv - G.flat));
    const floorH = G.Hf + (N.fbm(x / 38 + 17, z / 38 - 9, 2) * 3.2 + 1.2) * hill + hill * hill * 2.5;
    let h, biome, peak = false;
    if (d < Rv) {
      h = floorH;
      biome = hill > 0.3 && N2.fbm(x / 46 + 70, z / 46, 2) > 0.18 ? 'forest' : 'plains'; // a few little woods at the foot of the mountains
    } else {
      const u = (d - Rv) / G.W;
      let bump = u < 0.36 ? smooth(u / 0.36) : 1 - smooth((u - 0.36) / 0.64);
      // ⛰️ low passes through the ring
      let pass = 0;
      for (const p of G.pa) { let da = Math.abs(ang - p) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da; pass = Math.max(pass, smooth(1 - da / 0.17)); }
      bump *= 1 - pass * 0.93;
      const ridge = 1 - Math.abs(N.n2(x / 30 + 300, z / 30 - 200)); // sharp ridges + pointy peaks
      const P = G.peak * (0.5 + 0.5 * ridge * ridge) + N2.fbm(x / 16, z / 16, 2) * 5;
      const s = smooth((u - 0.22) / 0.78);
      h = floorH * (1 - s) + c.h * s + P * bump;
      if (h > G.Hf + 14) h = Math.floor(h / 4) * 4 + (h % 4) * 0.35; // stepped cliffs like the other v20 mountains
      if (bump > 0.3 && h > G.Hf + 12) { biome = 'mountains'; peak = true; }
      else if (h < SEAv - 1) biome = 'ocean';
      else if (h < SEAv + 1.2) biome = 'beach';
      else if (u < 0.36 || s < 0.55 || ['ocean', 'beach', 'swamp', 'glacier', 'desert'].includes(c.biome)) biome = s > 0.9 && c.biome !== 'ocean' && c.biome !== 'beach' ? c.biome : 'snowy'; // 🌲 snowy pine foothills
      else biome = c.biome;
    }
    return { h: Math.min(DEEP_H - 8, Math.floor(h)), biome, temp: c.temp, hum: c.hum, grand: true, peak, gd: d };
  }
  function column(x, z) { return G ? grandColumn(x, z) : baseColumn(x, z); }
  const heightAt = (x, z) => column(x, z).h;
  const biomeAt = (x, z) => column(x, z).biome;

  // ---------- trees (deterministic: any column can tell where its neighbours' trees are) ----------
  const TREE_CHANCE = { forest: 0.035, pale: 0.03, dark: 0.06, snowy: 0.025, swamp: 0.02, plains: 0.004, mountains: 0.004, desert: 0, beach: 0, ocean: 0, icespikes: 0, glacier: 0 };
  // 🏔️ v18 ravines: long thin cracks (a noise line), 14–26 deep, wide at the top, narrow at the bottom
  function ravineAt(x, z, c = column(x, z)) {
    if (c.biome === 'ocean' || c.biome === 'beach' || c.h <= SEAv + 1 || c.grand) return null; // v36: never through the Grand Valley
    const v = N.n3(x / 95, 33.3, z / 95);
    const w = 0.03;
    if (Math.abs(v) > w) return null;
    if (N2.fbm(x / 140 - 222, z / 140 + 111, 2) < 0.05) return null; // only some of the lines are real ravines
    if (deep) return { v, w, bottom: Math.max(40, c.h - 30 - Math.floor((N2.fbm(x / 40, z / 40, 2) + 1) * 14)) }; // v19: much deeper cracks
    return { v, w, bottom: Math.max(6, c.h - 14 - Math.floor(N2.fbm(x / 40, z / 40, 2) * 8 + 6)) };
  }
  // 🕳️ cave mouths: in these zones tunnels may break out of the hillsides
  const mouthAt = (x, z) => N2.fbm(x / 70 + 123, z / 70 - 77, 2) > 0.28;
  const tunnelAt = (x, y, z) => (deep ? tunnelSmooth(x, y, z) : Math.abs(N.n3(x / 28, y / 18, z / 28)) < 0.075 && Math.abs(N2.n3(x / 28, y / 18, z / 28)) < 0.075);
  const groundCut = (x, z, c) => ravineAt(x, z, c) || (!c.grand && mouthAt(x, z) && (tunnelAt(x, c.h, z) || tunnelAt(x, c.h - 1, z))); // no trees on carved ground
  function treeAt(x, z) {
    const hv = hash(x, 7, z, seed);
    if (hv > 0.06) return null; // quick: most spots have no tree
    const c = column(x, z);
    const ch = TREE_CHANCE[c.biome];
    if (!ch || c.h <= SEAv || hv > ch) return null;
    if (groundCut(x, z, c)) return null;
    if (hash(x >> 1, 9, z >> 1, seed) < 0.5 && c.biome !== 'dark') return null; // spread them out a bit
    if (deep && structs.inVillage(x, z)) return null; // 🏘️ v20: villages are clear of trees
    return c;
  }
  // 🧊 ice spikes: tall pointy pillars of packed ice
  function spikeAt(x, z) {
    const hv = hash(x, 11, z, seed);
    if (hv > 0.022) return null;
    const c = column(x, z);
    return c.biome === 'icespikes' && c.h > SEAv && !groundCut(x, z, c) ? c : null;
  }
  function placeSpike(put, x, z, c) {
    const r = hash(x, 12, z, seed), H = 6 + Math.floor(r * 14), rad = H > 14 ? 2 : 1;
    for (let y = -1; y < H; y++) {
      const k = Math.max(0, rad - Math.floor((y / H) * (rad + 1)));
      for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (Math.abs(a) + Math.abs(b) <= k) put(x + a, c.h + 1 + y, z + b, ID.packed);
    }
  }
  function placeTree(put, x, z, c) {
    const h0 = c.h + 1, r = hash(x, 3, z, seed);
    const leaves = (lx, ly, lz, leaf) => put(lx, ly, lz, leaf, true);
    if (c.biome === 'snowy' || (c.biome === 'mountains' && r < 0.7)) { // 🌲 pine: tall with a cone
      const H = 6 + Math.floor(r * 4);
      for (let y = 0; y < H; y++) put(x, h0 + y, z, ID.pineLog);
      for (let y = 2; y <= H; y++) { const rad = Math.max(0, Math.round((H - y) / 2.6)); for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (Math.abs(a) + Math.abs(b) <= rad + (y % 2)) leaves(x + a, h0 + y, z + b, ID.pineLeaf); }
      leaves(x, h0 + H + 1, z, ID.pineLeaf);
    } else if (c.biome === 'pale') { // 🤍 paleleaf birch: thin, white bark
      const H = 5 + Math.floor(r * 3);
      for (let y = 0; y < H; y++) put(x, h0 + y, z, ID.paleLog);
      for (let y = H - 3; y <= H; y++) { const rad = y >= H ? 1 : 2; for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (!(Math.abs(a) === rad && Math.abs(b) === rad)) leaves(x + a, h0 + y, z + b, ID.paleLeaf); }
    } else if (c.biome === 'dark') { // 🌲 duskwood: thick 2×2 trunk, big dark canopy
      const H = 6 + Math.floor(r * 3);
      for (let y = 0; y < H; y++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + a, h0 + y, z + b, ID.duskLog);
      for (let y = H - 2; y <= H + 1; y++) { const rad = y > H ? 2 : 3; for (let a = -rad; a <= rad + 1; a++) for (let b = -rad; b <= rad + 1; b++) if (a * a + b * b <= rad * rad + 3) leaves(x + a, h0 + y, z + b, ID.duskLeaf); }
    } else if (c.biome === 'swamp') { // 🐸 bogwood: short, wide flat top with hanging leaves
      const H = 4 + Math.floor(r * 2);
      for (let y = 0; y < H; y++) put(x, h0 + y, z, ID.bogLog);
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b <= 10) { leaves(x + a, h0 + H, z + b, ID.bogLeaf); if ((a * a + b * b >= 7) && hash(x + a, 5, z + b, seed) < 0.5) { leaves(x + a, h0 + H - 1, z + b, ID.bogLeaf); leaves(x + a, h0 + H - 2, z + b, ID.bogLeaf); } }
      leaves(x, h0 + H + 1, z, ID.bogLeaf);
    } else { // 🌳 driftwood oak
      const H = 4 + Math.floor(r * 3);
      for (let y = 0; y < H; y++) put(x, h0 + y, z, ID.oakLog);
      for (let y = H - 2; y <= H + 1; y++) { const rad = y > H - 1 ? 1 : 2; for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (!(Math.abs(a) === rad && Math.abs(b) === rad && hash(x + a, y, z + b, seed) < 0.6)) leaves(x + a, h0 + y, z + b, ID.oakLeaf); }
    }
  }

  // ---------- one column (16×16×H) ----------
  function genOld(cx, cz) {
    const data = new Uint8Array(16 * 16 * H);
    const I = (lx, y, lz) => ((y << 4) + lz) * 16 + lx;
    const x0 = cx * 16, z0 = cz * 16;
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, z = z0 + lz;
      const c = column(x, z);
      const h = c.h;
      data[I(lx, 0, lz)] = ID.deep;
      const b = c.biome;
      const dripZone = N2.fbm(x / 110 + 900, z / 110 - 900, 2) > 0.22;
      const rav = ravineAt(x, z, c), mouth = mouthAt(x, z);
      const top = b === 'desert' || b === 'beach' ? ID.sand : b === 'snowy' ? ID.snow : b === 'icespikes' ? ID.frost : b === 'glacier' ? (h > SEA + 3 ? ID.glacier : ID.frost) : b === 'ocean' ? (hash(x, 1, z, seed) < 0.5 ? ID.sand : ID.gravel) : b === 'mountains' ? (h > 72 ? ID.frost : h > 60 ? ID.stone : ID.turf) : ID.turf;
      const under = b === 'glacier' && h > SEA + 3 ? ID.glacier : b === 'icespikes' ? ID.packed : b === 'ocean' ? ID.sand : b === 'mountains' && h > 60 ? ID.stone : ID.loam;
      for (let y = 1; y <= h; y++) {
        let n;
        if (y === h) n = top;
        else if (y > h - 4) n = under;
        else if (b === 'desert' && y > h - 7) n = ID.sandstone;
        else {
          // ⛏️ the dark Deepstone layer starts around y 24 (wavy edge)
          const deep = y < 22 || (y < 27 && hash(x, y, z, seed + 31) < (27 - y) / 5);
          n = deep ? ID.deepstone : ID.stone;
          if (!deep && dripZone && y < h - 6) n = ID.drip; // 🦇 Stalastone dripstone caves
          // ores by depth (in small clumps)
          const o = hash(x >> 1, y >> 1, z >> 1, seed + 99), o2 = hash(x, y, z, seed + 5);
          if (deep && o2 < 0.6) { // deep ores only grow in Deepstone
            const d = hash(x >> 1, y >> 1, z >> 1, seed + 401);
            if (y < 12 && d > 0.985) n = ID.obs; // 🟪 Obsidite: for a Cinderdeep portal
            else if (y < 9 && d < 0.006) n = ID.voidOre; // v18: about half as much ore
            else if (y < 16 && d < 0.016) n = ID.ember;
            else if (d < 0.034) n = ID.arms;
          }
          if (n === (deep ? ID.deepstone : dripZone && y < h - 6 ? ID.drip : ID.stone) && o2 < 0.55) {
            if (y < 14 && o < 0.006) n = ID.glimmer; // v18: ~45% less ore
            else if (y < 22 && o < 0.016) n = ID.gold;
            else if (y < 30 && o < 0.022) n = ID.gunmetal;
            else if (y < 46 && o < 0.039) n = ID.iron;
            else if (y < 56 && o < 0.055) n = ID.copper;
            else if (y < 72 && o < 0.072) n = ID.coal;
          }
        }
        // 🕳️ caves: winding tunnels (two noises near zero) + big open caverns deep down
        if (y > 2 && (rav !== null && y > rav.bottom && Math.abs(rav.v) < rav.w * (0.35 + 0.65 * (y - rav.bottom) / Math.max(1, h - rav.bottom)))) n = y < 8 ? ID.lava : 0; // 🏔️ v18 ravine
        else if (y > 2 && (y < h - 3 || (mouth && y <= h))) {
          const a = N.n3(x / 28, y / 18, z / 28), bb = N2.n3(x / 28, y / 18, z / 28);
          const cav = N.n3(x / 60 + 50, y / 30, z / 60);
          const small = y < h - 5 && y > 10 && N2.n3(x / 11 + 700, y / 7, z / 11) > 0.72; // little pocket caves
          if ((Math.abs(a) < 0.075 && Math.abs(bb) < 0.075) || small || (cav > 0.62 && y < Math.min(40, h - 12) && y > 4)) n = y < 8 ? (N2.fbm(x / 60 + 400, z / 60 - 400, 2) > 0.05 ? ID.lava : ID.water) : 0; // 🌋 v14b: some deep pools are lava
        }
        data[I(lx, y, lz)] = n;
      }
      // water: oceans, swamp puddles, rivers... up to sea level
      if (h < SEA) for (let y = h + 1; y <= SEA; y++) data[I(lx, y, lz)] = (b === 'snowy' || b === 'icespikes' || b === 'glacier') && y === SEA ? ID.ice : ID.water;
      // 🦇 stalactites hang from Stalastone cave roofs, stalagmites grow up from the floor
      if (dripZone) for (let y = 3; y < h - 4; y++) {
        if (data[I(lx, y, lz)] !== 0) continue;
        const above = data[I(lx, y + 1, lz)], below = data[I(lx, y - 1, lz)], hv = hash(x, y, z, seed + 77);
        if (above === ID.drip && hv < 0.2) data[I(lx, y, lz)] = ID.stalactite;
        else if (below === ID.drip && hv > 0.86) data[I(lx, y, lz)] = ID.stalagmite;
      }
      // little plants on top
      if (h >= SEA && data[I(lx, h, lz)]) {
        const r = hash(x, 2, z, seed), y = h + 1;
        if (b === 'desert') { if (r < 0.01) { const ch = 2 + Math.floor(r * 200) % 2; for (let k = 0; k < ch; k++) data[I(lx, y + k, lz)] = ID.cactus; } }
        else if (top === ID.turf) {
          if (r < (b === 'plains' ? 0.2 : 0.09)) data[I(lx, y, lz)] = ID.grass;
          else if (r < (b === 'plains' ? 0.24 : 0.105)) data[I(lx, y, lz)] = [ID.fr, ID.fy, ID.fb][Math.floor(r * 1000) % 3];
          else if (r > 0.9985) data[I(lx, y, lz)] = ID.pumpkin;
          else if (b === 'dark' && r > 0.98) data[I(lx, y, lz)] = ID.shroom;
        } else if (top === ID.snow && r < 0.03) data[I(lx, y, lz)] = ID.fb;
      }
    }
    // trees from this column and its neighbours (leaves spill across the edge)
    const put = (x, y, z, n, leaf) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 1 || y >= H) return;
      const i = I(lx, y, lz);
      if (leaf ? data[i] === 0 || data[i] === ID.grass : true) data[i] = n;
    };
    for (let z = z0 - 4; z < z0 + 20; z++) for (let x = x0 - 4; x < x0 + 20; x++) {
      const c = treeAt(x, z);
      if (c) placeTree(put, x, z, c);
      const sp = spikeAt(x, z);
      if (sp) placeSpike(put, x, z, sp);
    }
    structs.paint((x, y, z, n) => { const lx = x - x0, lz = z - z0; if (y >= 1 && y < H) data[I(lx, y, lz)] = n; }, x0, z0); // 🏘️ v18 structures
    return data;
  }

  // ═════════ ⛏️ v19 DEEP worlds ═════════
  // Cave noise is sampled every 4 blocks and blended in between (8× fewer noise calls → deep worlds still load fast)
  const LS = 4, LY = DEEP_H / LS + 1;
  const F_TUN_A = 0, F_TUN_B = 1, F_CAV = 2, F_POCKET = 3, F_DEEP = 4, NF = 5;
  function latticeVal(f, x, y, z) {
    if (f === F_TUN_A) return N.n3(x / 28, y / 18, z / 28);
    if (f === F_TUN_B) return N2.n3(x / 28, y / 18, z / 28);
    if (f === F_CAV) return N.n3(x / 60 + 50, y / 30, z / 60);
    if (f === F_POCKET) return N2.n3(x / 16 + 700, y / 10, z / 16);
    return N.n3(x / 90 - 300, y / 22, z / 90 + 300);
  }
  // smooth value of field f at any block (used outside gen, e.g. "is there a cave mouth under this tree?")
  function fieldAt(f, x, y, z) {
    const X = Math.floor(x / LS) * LS, Y = Math.floor(y / LS) * LS, Z = Math.floor(z / LS) * LS;
    const tx = (x - X) / LS, ty = (y - Y) / LS, tz = (z - Z) / LS;
    let v = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) v += latticeVal(f, X + a * LS, Y + b * LS, Z + c * LS) * (a ? tx : 1 - tx) * (b ? ty : 1 - ty) * (c ? tz : 1 - tz);
    return v;
  }
  function tunnelSmooth(x, y, z) { const t = y < 70 ? 0.09 : 0.075; return Math.abs(fieldAt(F_TUN_A, x, y, z)) < t && Math.abs(fieldAt(F_TUN_B, x, y, z)) < t; }
  // 🌿 Lush Cave areas (big zones underground), 💧 aquifers (underground lakes, each area with its own water level)
  const lushZone = (x, z) => N.fbm(x / 170 + 555, z / 170 - 444, 2) > 0.22;
  const aquifer = (x, z) => (N.fbm(x / 180 - 311, z / 180 + 97, 2) > 0.0 ? 26 + Math.floor((N2.fbm(x / 420 + 77, z / 420 - 55, 2) + 1) * 0.5 * 80) : -1);
  // 🕳️ tall vertical shafts: one maybe per 48×48 area
  function shaftOf(cx, cz) {
    if (hash(cx, 21, cz, seed) > 0.4) return null;
    const x = cx * 48 + 8 + Math.floor(hash(cx, 22, cz, seed) * 32), z = cz * 48 + 8 + Math.floor(hash(cx, 23, cz, seed) * 32);
    const c = column(x, z);
    const open = hash(cx, 24, cz, seed) < 0.45 && c.biome !== 'ocean' && c.h > SEAv + 1 && !c.grand;
    return { x, z, r: 1.6 + hash(cx, 25, cz, seed) * 1.8, y0: 6 + Math.floor(hash(cx, 26, cz, seed) * 30), y1: open ? c.h + 2 : c.h - 10 - Math.floor(hash(cx, 27, cz, seed) * 20) };
  }
  function shaftAt(x, z) {
    const out = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const s = shaftOf(Math.floor(x / 48) + a, Math.floor(z / 48) + b);
      if (s && Math.abs(s.x - x) < 8 && Math.abs(s.z - z) < 8) out.push(s);
    }
    return out;
  }
  function genDeep(cx, cz) {
    const data = new Uint8Array(16 * 16 * H);
    const I = (lx, y, lz) => ((y << 4) + lz) * 16 + lx;
    const x0 = cx * 16, z0 = cz * 16;
    // lattice: 5 × 5 points across the column, LY points up, NF fields
    const lat = new Float32Array(5 * 5 * LY * NF);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) for (let j = 0; j < LY; j++) for (let f = 0; f < NF; f++) lat[(((i * 5 + k) * LY + j) * NF) + f] = latticeVal(f, x0 + i * LS, j * LS, z0 + k * LS);
    const prof = new Float32Array(LY * NF);
    const springs = [];
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, z = z0 + lz;
      const c = column(x, z), h = c.h, b = c.biome;
      // blend the lattice across x/z for this column → one profile up the column
      const i0 = lx >> 2, k0 = lz >> 2, tx = (lx & 3) / LS, tz = (lz & 3) / LS;
      for (let j = 0; j < LY; j++) for (let f = 0; f < NF; f++) {
        const g = (i, k) => lat[(((i * 5 + k) * LY + j) * NF) + f];
        prof[j * NF + f] = (g(i0, k0) * (1 - tx) + g(i0 + 1, k0) * tx) * (1 - tz) + (g(i0, k0 + 1) * (1 - tx) + g(i0 + 1, k0 + 1) * tx) * tz;
      }
      const fv = (f, y) => { const j = y >> 2, t = (y & 3) / LS; return prof[j * NF + f] * (1 - t) + prof[(j + 1) * NF + f] * t; };
      data[I(lx, 0, lz)] = ID.deep;
      const dripZone = N2.fbm(x / 110 + 900, z / 110 - 900, 2) > 0.22;
      const rav = ravineAt(x, z, c), mouth = !c.grand && mouthAt(x, z), lush = lushZone(x, z), aq = aquifer(x, z);
      const shafts = shaftAt(x, z);
      const top = c.peak ? (h > G.Hf + 34 ? ID.frost : h > G.Hf + 10 ? ID.snow : ID.stone) : b === 'desert' || b === 'beach' ? ID.sand : b === 'snowy' ? ID.snow : b === 'icespikes' ? ID.frost : b === 'glacier' ? (h > SEAv + 3 ? ID.glacier : ID.frost) : b === 'ocean' ? (hash(x, 1, z, seed) < 0.5 ? ID.sand : ID.gravel) : b === 'mountains' ? (h > 168 ? ID.frost : h > 150 ? ID.snow : h > 132 ? ID.stone : ID.turf) : ID.turf; // ⛰️ v20: snow caps, stony slopes
      const under = c.peak ? ID.stone : b === 'glacier' && h > SEAv + 3 ? ID.glacier : b === 'icespikes' ? ID.packed : b === 'ocean' ? ID.sand : b === 'mountains' && h > 132 ? ID.stone : ID.loam;
      for (let y = 1; y <= h; y++) {
        let n;
        if (y <= 3 && hash(x, y, z, seed + 3) < (4 - y) / 4) n = ID.deep; // a rough Deeprock floor
        else if (y === h) n = top;
        else if (y > h - 4) n = under;
        else if (b === 'desert' && y > h - 7) n = ID.sandstone;
        else {
          // ⛏️ Deepstone starts around y 40 (wavy edge) — the bottom third of the world
          const dps = y < 38 || (y < 44 && hash(x, y, z, seed + 31) < (44 - y) / 6);
          n = dps ? ID.deepstone : dripZone && y < h - 6 ? ID.drip : ID.stone;
          const base = n;
          const o2 = hash(x, y, z, seed + 5);
          if (dps && o2 < 0.6) {
            const d = hash(x >> 1, y >> 1, z >> 1, seed + 401);
            if (y < 22 && d > 0.985) n = ID.obs;
            else if (y < 16 && d < 0.006) n = ID.voidOre;
            else if (y < 28 && d < 0.016) n = ID.ember;
            else if (d < 0.034) n = ID.arms;
          }
          if (n === base && o2 < 0.55) {
            const o = hash(x >> 1, y >> 1, z >> 1, seed + 99);
            if (y > 40 && y < h - 6 && hash(x, y, z, seed + 777) < (b === 'mountains' ? 0.008 : 0.0012)) n = ID.emerald; // 💚 v20 Emerald Ore: mostly under mountains
            else if (y < 28 && o < 0.006) n = ID.glimmer;
            else if (y < 46 && o < 0.016) n = ID.gold;
            else if (y < 62 && o < 0.022) n = ID.gunmetal;
            else if (y < 92 && o < 0.039) n = ID.iron;
            else if (y < 112 && o < 0.055) n = ID.copper;
            else if (y < 150 && o < 0.072) n = ID.coal;
          }
        }
        // 🕳️ carve: ravines, shafts, tunnels, caverns, pocket caves, huge deep caverns
        let cut = false;
        if (y > 3) {
          if (rav !== null && y > rav.bottom && Math.abs(rav.v) < rav.w * (0.35 + 0.65 * (y - rav.bottom) / Math.max(1, h - rav.bottom))) cut = true;
          else if (shafts.length && shafts.some((s) => y >= s.y0 && y <= s.y1 && (x - s.x - Math.sin(y / 9) * 1.5) ** 2 + (z - s.z - Math.cos(y / 11) * 1.5) ** 2 < s.r * s.r)) cut = true;
          else if (y < h - 3 || (mouth && y <= h)) {
            const t = y < 70 ? 0.09 : 0.075;
            if (Math.abs(fv(F_TUN_A, y)) < t && Math.abs(fv(F_TUN_B, y)) < t) cut = true;
            else if (fv(F_CAV, y) > (y < 60 ? 0.56 : 0.62) && y > 8 && y < h - 12) cut = true;
            else if (fv(F_POCKET, y) > 0.6 && y > 10 && y < h - 5) cut = true;
            else if (y < 44 && fv(F_DEEP, y) > 0.34 + (y / 44) * 0.22) cut = true; // 🌋 the big open caves at the bottom
          }
        }
        if (cut) n = y <= DEEP_LAVA ? ID.lava : aq > 0 && y <= aq && y > DEEP_LAVA + 2 && y < h - 10 && !(rav !== null && y > rav.bottom - 2) ? ID.water : 0; // lava lakes at the bottom, 💧 aquifers higher up
        data[I(lx, y, lz)] = n;
      }
      if (h < SEAv) for (let y = h + 1; y <= SEAv; y++) data[I(lx, y, lz)] = (b === 'snowy' || b === 'icespikes' || b === 'glacier') && y === SEAv ? ID.ice : ID.water;
      // 🦇 stalactites + stalagmites in Stalastone caves
      if (dripZone) for (let y = 3; y < h - 4; y++) {
        if (data[I(lx, y, lz)] !== 0) continue;
        const above = data[I(lx, y + 1, lz)], below = data[I(lx, y - 1, lz)], hv = hash(x, y, z, seed + 77);
        if (above === ID.drip && hv < 0.2) data[I(lx, y, lz)] = ID.stalactite;
        else if (below === ID.drip && hv > 0.86) data[I(lx, y, lz)] = ID.stalagmite;
      }
      // 🌿 Lush Caves: moss floors + roofs, glowvines with Lumiberries, Bloombushes, Droopleaf platforms, clay pools
      if (lush && !dripZone) {
        const stoneish = (n) => n === ID.stone || n === ID.deepstone || n === ID.loam || n === ID.coal || n === ID.copper || n === ID.iron;
        for (let y = 32; y < h - 14; y++) {
          const i = I(lx, y, lz), n = data[i];
          if (n === 0) {
            const bl = data[i - 256], ab = data[i + 256], r = hash(x, y, z, seed + 600);
            if (stoneish(bl)) {
              if (N2.n3(x / 9, y / 9, z / 9) > 0.35 && data[i - 512] !== 0) { data[i - 256] = ID.water; data[i - 512] = ID.clay; continue; } // a little pool in the floor
              data[i - 256] = r < 0.08 ? ID.clay : ID.moss;
              if (r < 0.05) data[i] = ID.bush;
              else if (r < 0.075) data[i] = ID.bushFlower;
              else if (r < 0.19) data[i] = ID.grass;
              else if (r < 0.215) { // Droopleaf: a stem 0–2 tall with a leaf on top
                const sh = Math.floor(hash(x, y, z, seed + 601) * 3);
                let ok = true;
                for (let k = 0; k <= sh; k++) if (data[i + k * 256] !== 0) ok = false;
                if (ok && data[i + (sh + 1) * 256] === 0) { for (let k = 0; k < sh; k++) data[i + k * 256] = ID.stem; data[i + sh * 256] = ID.leaf; }
              }
            }
            if (stoneish(ab)) {
              data[i + 256] = ID.moss;
              if (r > 0.8) { // hanging glowvine
                const len = 1 + Math.floor(hash(x, y, z, seed + 602) * 5);
                let k = 0;
                for (; k < len && data[i - k * 256] === 0 && y - k > 2; k++) data[i - k * 256] = ID.vine;
                if (k > 0 && hash(x, y, z, seed + 603) < 0.45) data[i - (k - 1) * 256] = ID.vineBerry;
              }
            }
          } else if (n === ID.water && stoneish(data[i - 256])) data[i - 256] = ID.clay; // clay at the bottom of lush pools
        }
      }
      // little plants on top
      if (h >= SEAv && data[I(lx, h, lz)] && h + 1 < H) {
        const r = hash(x, 2, z, seed), y = h + 1;
        if (b === 'desert') { if (r < 0.01) { const ch = 2 + Math.floor(r * 200) % 2; for (let k = 0; k < ch; k++) data[I(lx, y + k, lz)] = ID.cactus; } }
        else if (top === ID.turf) {
          if (r < (b === 'plains' ? 0.2 : 0.09)) data[I(lx, y, lz)] = ID.grass;
          else if (r < (b === 'plains' ? 0.24 : 0.105)) data[I(lx, y, lz)] = [ID.fr, ID.fy, ID.fb][Math.floor(r * 1000) % 3];
          else if (r > 0.9985) data[I(lx, y, lz)] = ID.pumpkin;
          else if (b === 'dark' && r > 0.98) data[I(lx, y, lz)] = ID.shroom;
        } else if (top === ID.snow && r < 0.03) data[I(lx, y, lz)] = ID.fb;
      }
      // 💧🌋 springs: now and then water (or lava, deep down) pours out of a cave wall
      if (hash(x, 31, z, seed) < 0.012) {
        const y = 14 + Math.floor(hash(x, 32, z, seed) * Math.max(1, h - 30));
        const i = I(lx, y, lz);
        if (data[i] !== 0 && data[i] !== ID.water && data[i] !== ID.lava && data[i + 256] !== 0) {
          for (const [a, bb] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = lx + a, nz = lz + bb;
            if (nx < 0 || nx > 15 || nz < 0 || nz > 15) continue;
            if (data[I(nx, y, nz)] === 0) { data[i] = y < 46 && hash(x, 33, z, seed) < 0.6 ? ID.lava : ID.water; springs.push([lx, y, lz]); break; }
          }
        }
      }
    }
    if (springs.length) settleInColumn(data, H, springs);
    // trees from this column and its neighbours (leaves spill across the edge)
    const put = (x, y, z, n, leaf) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 1 || y >= H) return;
      const i = I(lx, y, lz);
      if (leaf ? data[i] === 0 || data[i] === ID.grass : true) data[i] = n;
    };
    for (let z = z0 - 4; z < z0 + 20; z++) for (let x = x0 - 4; x < x0 + 20; x++) {
      const c = treeAt(x, z);
      if (c) placeTree(put, x, z, c);
      const sp = spikeAt(x, z);
      if (sp) placeSpike(put, x, z, sp);
    }
    structs.paint((x, y, z, n) => { const lx = x - x0, lz = z - z0; if (y >= 1 && y < H) data[I(lx, y, lz)] = n; }, x0, z0);
    return data;
  }
  const gen = deep ? genDeep : genOld;

  const structs = createStructures(seed, column, hash, ID, SEAv, deep ? 40 : 0, G);
  const api = {
    seed, gen, heightAt, biomeAt, H, SEA: SEAv, deep, v,
    grand: G ? { x: G.x, z: G.z, R: G.R, Hf: G.Hf, outer: G.outer } : null, // 🏔️ v36
    inVillage: (x, z) => structs.inVillage(Math.floor(x), Math.floor(z)),
    // 🌿 v19: are you in a Lush Cave? (deep worlds only)
    lushAt: (x, y, z) => deep && lushZone(Math.floor(x), Math.floor(z)) && y < heightAt(Math.floor(x), Math.floor(z)) - 10 && y > 30,
    ravineAt: (x, z) => !!ravineAt(x, z),
    structuresNear: (P, r) => structs.near(P, r), structureAt: (x, z) => structs.at(x, z), chestKindAt: (x, y, z) => structs.chestKind(x, y, z),
    dripAt: (x, z) => N2.fbm(x / 110 + 900, z / 110 - 900, 2) > 0.22, // 🦇 a Stalastone cave area?
    biomeName: (x, z) => BIOMES[biomeAt(Math.floor(x), Math.floor(z))]?.name || '',
    // 🌳 a tree trunk near you (for monsters to hide behind) — needs the columns loaded
    findTrunk(P, minD = 8, maxD = 26) {
      const logs = new Set([ID.oakLog, ID.pineLog, ID.paleLog, ID.duskLog, ID.bogLog]);
      for (let i = 0; i < 60; i++) {
        const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
        const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
        if (!world.hasColumn(x >> 4, z >> 4)) continue;
        for (let y = Math.floor(P.y) + 6; y > Math.floor(P.y) - 6; y--) {
          if (logs.has(world.get(x, y, z)) && logs.has(world.get(x, y + 1, z)) && !logs.has(world.get(x, y - 1, z)) && world.solid(x, y - 1, z)) return { x, y, z };
        }
      }
      return null;
    },
    // a dry, grassy place near the middle to start
    spawnPoint() {
      if (G) return [G.x + 0.5, G.Hf + 1, G.z + 9.5]; // 🏔️ v36: the plaza of the giant village (south of the fountain)
      for (let r = 0; r < 300; r += 4) for (let a = 0; a < 8; a++) {
        const x = Math.round(Math.cos(a * Math.PI / 4) * r), z = Math.round(Math.sin(a * Math.PI / 4) * r);
        const c = column(x, z);
        if (['plains', 'forest', 'pale'].includes(c.biome) && c.h > SEAv + 1 && !treeAt(x, z) && !groundCut(x, z, c)) return [x + 0.5, c.h + 1, z + 0.5];
      }
      return [0.5, heightAt(0, 0) + 2, 0.5];
    },
    // make sure the columns around a point exist (blocking; used before you spawn)
    preload(pos, r = 2) {
      const pcx = Math.floor(pos.x / 16), pcz = Math.floor(pos.z / 16);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) world.loadColumn(pcx + a, pcz + b);
    },
    // stream columns in and out around you: up to `budget` new columns per frame, nearest first
    update(pos, dist = 4, budget = 2) {
      const pcx = Math.floor(pos.x / 16), pcz = Math.floor(pos.z / 16);
      const want = [];
      for (let a = -dist; a <= dist; a++) for (let b = -dist; b <= dist; b++) if (a * a + b * b <= dist * dist + 1 && !world.hasColumn(pcx + a, pcz + b)) want.push([a * a + b * b, pcx + a, pcz + b]);
      want.sort((p, q) => p[0] - q[0]);
      for (let i = 0; i < Math.min(budget, want.length); i++) world.loadColumn(want[i][1], want[i][2]);
      for (const [cx, cz] of world.loadedColumns()) if ((cx - pcx) ** 2 + (cz - pcz) ** 2 > (dist + 2) ** 2) world.unloadColumn(cx, cz);
      return want.length;
    },
  };
  return api;
}
