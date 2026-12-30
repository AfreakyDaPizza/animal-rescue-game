// 🔥 v14b The Cinderdeep: a fire dimension reached through an Obsidite portal (Wild Worlds).
// Same API as wild.js so main.js can swap generators:
//   createCinder(world, seed) → { gen(cx, cz), heightAt, biomeAt, biomeName, spawnPoint, arrivalNear(x, z), preload, update, findTrunk, fortressNear(P), CEIL }
// A closed cave world: a rock ceiling, lava lakes, ash wastes, gloomsand valleys, basalt pillars,
// two glowing fungus forests (Embercap red, Gloamcap teal) and dark-brick Cinder Fortresses with spawners + chests.
import { makeNoise } from './wild.js';
import { B } from './data/blocks.js';

export const CINDER_H = 96;
export const LAVA_Y = 30; // lava lakes fill up to here
export const CINDER_BORDER = 50000; // v19: as big as the overworld
const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 144665) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

export const CINDER_BIOMES = {
  ashWastes: { name: '🌋 Ash Wastes' }, cinderFlats: { name: '🔥 Basalt Flats' }, gloomValley: { name: '🕳️ Gloomsand Valley' },
  emberForest: { name: '🍄 Embercap Forest' }, gloamForest: { name: '🍄 Gloamcap Forest' }, lavaSea: { name: '🌊 Lava Sea' },
};
const FORT_CELL = 112, HALL = 7, ARM = 34;

// what the fortress puts in this column: { fy, solid: [[y0,y1,id]], air: [y0,y1] } or null
function fortressCol(x, z, f, ID) {
  const dx = x - f.x, dz = z - f.z, ax = Math.abs(dx), az = Math.abs(dz), fy = f.y;
  const out = { solid: [], air: null, extra: [] };
  const inHall = ax <= HALL && az <= HALL;
  const inCorX = az <= 2 && ax > HALL && ax <= ARM, inCorZ = ax <= 2 && az > HALL && az <= ARM;
  // stairs going down at the corridor ends
  const stairX = az <= 1 && ax > ARM && ax <= ARM + 8, stairZ = ax <= 1 && az > ARM && az <= ARM + 8;
  if (stairX || stairZ) { const k = (stairX ? ax : az) - ARM; out.solid.push([fy - k, fy - k, ID.brick]); out.air = [fy - k + 1, fy - k + 3]; return out; }
  if (!inHall && !inCorX && !inCorZ) return null;
  const H = inHall ? 7 : 5;
  out.solid.push([fy, fy, ID.brick]); // floor
  out.solid.push([fy + H, fy + H, ID.brick]); // roof
  const wall = inHall ? (ax === HALL || az === HALL) && !((ax === HALL && az <= 1) || (az === HALL && ax <= 1)) : inCorX ? az === 2 : ax === 2;
  if (wall) {
    for (let y = fy + 1; y < fy + H; y++) {
      const along = inHall ? (ax === HALL ? dz : dx) : inCorX ? dx : dz;
      const window = (y === fy + 2 || y === fy + 3) && ((along % 5) + 5) % 5 === 0;
      out.solid.push([y, y, window ? 0 : ID.brick]);
    }
  } else out.air = [fy + 1, fy + H - 1];
  // stilts down to the ground under the walls / every 6 blocks
  const stilt = (inHall && ax === HALL && az === HALL) || ((inCorX || inCorZ) && wall && ((inCorX ? ax : az) % 6 === 0));
  if (stilt) out.extra.push('stilt');
  // spawners + chests inside the hall
  if (inHall && ax === 4 && az === 4) out.solid.push([fy + 1, fy + 1, ID.spawner]);
  if (inHall && ((dx === 0 && Math.abs(dz) === 5) || (dz === 0 && dx === 5))) out.solid.push([fy + 1, fy + 1, ID.chest]);
  if (inHall && ax === 0 && az === 0) out.solid.push([fy + 1, fy + 1, ID.gleam]);
  return out;
}
// 🏗️ v49E Creative Structure Tool: a whole Cinder Fortress (or just its hall) with its floor at y, middle at (0, 0).
// → { blocks: [[x, y, z, n, soft]], spawners, chests } — soft = stilts (only written into air / lava / water)
export function cinderFortressStamp(y, hallOnly = false) {
  const ID = { brick: B('cinderBrick'), spawner: B('cinderSpawner'), chest: B('cinderChest'), gleam: B('gleamrock') };
  const f = { x: 0, z: 0, y }, R = hallOnly ? HALL : ARM + 8, out = [], spawners = [], chests = [];
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    if (hallOnly && (Math.abs(x) > HALL || Math.abs(z) > HALL)) continue;
    const fc = fortressCol(x, z, f, ID);
    if (!fc) continue;
    if (fc.air) for (let yy = fc.air[0]; yy <= fc.air[1]; yy++) out.push([x, yy, z, 0]);
    for (const [y0, y1, n] of fc.solid) for (let yy = y0; yy <= y1; yy++) {
      out.push([x, yy, z, n]);
      if (n === ID.spawner) spawners.push([x, yy, z]);
      if (n === ID.chest) chests.push([x, yy, z]);
    }
    if (fc.extra.includes('stilt')) for (let yy = y - 1; yy >= y - 14; yy--) out.push([x, yy, z, ID.brick, true]);
  }
  return { blocks: out, spawners, chests };
}

export function createCinder(world, seed) {
  const N = makeNoise(seed * 13 + 5), N2 = makeNoise(seed * 29 + 77);
  const ID = {
    rock: B('cinderRock'), deep: B('deepRock'), lava: B('lava'), ash: B('ashBlock'), basalt: B('basalt'), sand: B('gloomsand'),
    eStem: B('emberStem'), eCap: B('emberCap'), gStem: B('gloamStem'), gCap: B('gloamCap'), gleam: B('gleamrock'),
    shard: B('cindershardOre'), dusk: B('duskforgeOre'), ember: B('emberiteOre'), brick: B('cinderBrick'), spawner: B('cinderSpawner'), chest: B('cinderChest'),
    obs: B('obsidite'), shroom: B('glowshroom'),
  };
  // ---------- shape (pure functions of x, z) ----------
  function column(x, z) {
    const base = N.fbm(x / 120, z / 120, 3), det = N.fbm(x / 30, z / 30, 2) * 4;
    const temp = N2.fbm(x / 260 + 40, z / 260 - 70, 2), wet = N.fbm(x / 230 - 300, z / 230 + 120, 2);
    let floor = 34 + base * 14 + det;
    let biome;
    if (floor < LAVA_Y - 1) biome = 'lavaSea';
    else if (temp > 0.25) biome = 'emberForest';
    else if (temp < -0.25) biome = 'gloamForest';
    else if (wet > 0.22) { biome = 'gloomValley'; floor = LAVA_Y + 1.5 + (floor - LAVA_Y) * 0.3; }
    else if (wet < -0.18) biome = 'cinderFlats';
    else biome = 'ashWastes';
    const ceil = 74 + N2.fbm(x / 50, z / 50, 2) * 9 - Math.max(0, N.fbm(x / 22 + 90, z / 22, 2)) * 14; // the roof, with drips hanging down
    return { floor: Math.floor(floor), ceil: Math.floor(Math.max(floor + 12, ceil)), biome };
  }
  // 🏰 fortresses: one per 112×112 cell (60% of cells), a hall + 4 long corridors on stilts
  const fortCache = new Map();
  function fortressOf(cx, cz) {
    const k = cx * 8192 + cz;
    if (fortCache.has(k)) return fortCache.get(k);
    let f = null;
    if (hash(cx, 5, cz, seed) < 0.6) {
      const x = cx * FORT_CELL + 30 + Math.floor(hash(cx, 6, cz, seed) * (FORT_CELL - 60));
      const z = cz * FORT_CELL + 30 + Math.floor(hash(cx, 7, cz, seed) * (FORT_CELL - 60));
      const fy = Math.max(LAVA_Y + 3, Math.min(52, column(x, z).floor + 1));
      f = { x, z, y: fy };
    }
    fortCache.set(k, f);
    return f;
  }
  function fortressAt(x, z) {
    const cx = Math.floor(x / FORT_CELL), cz = Math.floor(z / FORT_CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const f = fortressOf(cx + a, cz + b);
      if (f && Math.abs(x - f.x) <= ARM + 9 && Math.abs(z - f.z) <= ARM + 9) return f;
    }
    return null;
  }
  const fortressColumn = (x, z, f) => fortressCol(x, z, f, ID); // (v49E: moved out so the Structure Tool can use it)
  // 🍄 fungus trees and 🪨 basalt pillars (deterministic, like wild.js trees)
  function featureAt(x, z) {
    const hv = hash(x, 21, z, seed);
    if (hv > 0.05) return null;
    const c = column(x, z);
    if (c.floor <= LAVA_Y) return null;
    if ((c.biome === 'emberForest' || c.biome === 'gloamForest') && hv < 0.04 && hash(x >> 1, 22, z >> 1, seed) < 0.55) return { c, kind: 'fungus' };
    if (c.biome === 'cinderFlats' && hv < 0.012) return { c, kind: 'pillar' };
    return null;
  }
  function placeFeature(put, x, z, f) {
    const { c } = f, h0 = c.floor + 1, r = hash(x, 23, z, seed);
    if (f.kind === 'pillar') { const top = Math.min(c.ceil, h0 + 8 + Math.floor(r * 30)); for (let y = h0 - 1; y <= top; y++) { put(x, y, z, ID.basalt); if (r > 0.5) put(x + 1, y, z, ID.basalt); } return; }
    const red = c.biome === 'emberForest', stem = red ? ID.eStem : ID.gStem, cap = red ? ID.eCap : ID.gCap;
    const H = 5 + Math.floor(r * 6);
    for (let y = 0; y < H; y++) put(x, h0 + y, z, stem);
    const rad = H > 8 ? 3 : 2;
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) {
      const d2 = a * a + b * b; if (d2 > rad * rad + 1) continue;
      put(x + a, h0 + H, z + b, cap, true);
      if (d2 >= rad * rad - 1 && hash(x + a, 24, z + b, seed) < 0.6) put(x + a, h0 + H - 1, z + b, cap, true); // drooping edge
    }
    put(x, h0 + H + 1, z, cap, true);
  }

  function gen(cx, cz) {
    const H = CINDER_H, data = new Uint8Array(16 * 16 * H);
    const I = (lx, y, lz) => ((y << 4) + lz) * 16 + lx;
    const x0 = cx * 16, z0 = cz * 16;
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, z = z0 + lz;
      data[I(lx, 0, lz)] = ID.deep; data[I(lx, H - 1, lz)] = ID.deep;
      if (Math.abs(x) > CINDER_BORDER || Math.abs(z) > CINDER_BORDER) { for (let y = 1; y < H - 1; y++) data[I(lx, y, lz)] = ID.rock; continue; }
      const c = column(x, z), b = c.biome;
      for (let y = 1; y < H - 1; y++) {
        let n = 0;
        if (y <= c.floor) {
          n = ID.rock;
          if (y >= c.floor - 2) n = b === 'ashWastes' ? ID.ash : b === 'gloomValley' ? ID.sand : b === 'cinderFlats' && y === c.floor ? ID.basalt : ID.rock;
          if (y === c.floor && (b === 'emberForest' || b === 'gloamForest')) n = ID.rock;
          // ores
          const o = hash(x >> 1, y >> 1, z >> 1, seed + 91), o2 = hash(x, y, z, seed + 3);
          if (n === ID.rock && o2 < 0.6) {
            if (y < 22 && o < 0.008) n = ID.dusk; // ⛓️ rare, deep
            else if (o < 0.05) n = ID.shard;
            else if (o > 0.985) n = ID.ember;
          }
          // little lava pockets in the rock
          if (y < c.floor - 3 && y > 3 && N.n3(x / 14, y / 10, z / 14) > 0.55) n = y < 20 ? ID.lava : 0;
        } else if (y >= c.ceil) {
          n = ID.rock;
          if (y <= c.ceil + 1 && hash(x, y, z, seed + 11) < 0.04) n = ID.gleam; // 💡 Gleamrock glowing in the roof
          else if (hash(x >> 1, y >> 1, z >> 1, seed + 17) < 0.03) n = ID.shard;
        } else if (y <= LAVA_Y) n = ID.lava; // 🌊 lava lakes
        data[I(lx, y, lz)] = n;
      }
      // 🍄 small glowing mushrooms on the forest floor
      if (c.floor > LAVA_Y && (b === 'emberForest' || b === 'gloamForest') && hash(x, 25, z, seed) < 0.05) data[I(lx, c.floor + 1, lz)] = ID.shroom;
      // 🏰 fortress
      const f = fortressAt(x, z);
      if (f) {
        const fc = fortressColumn(x, z, f);
        if (fc) {
          if (fc.air) for (let y = fc.air[0]; y <= fc.air[1]; y++) if (y > 0 && y < H - 1) data[I(lx, y, lz)] = 0;
          for (const [y0, y1, n] of fc.solid) for (let y = y0; y <= y1; y++) if (y > 0 && y < H - 1) data[I(lx, y, lz)] = n;
          if (fc.extra.includes('stilt')) for (let y = f.y - 1; y > 1 && (data[I(lx, y, lz)] === 0 || data[I(lx, y, lz)] === ID.lava); y--) data[I(lx, y, lz)] = ID.brick;
        }
      }
    }
    const put = (x, y, z, n, soft) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 1 || y >= H - 1) return;
      const i = I(lx, y, lz);
      if (soft ? data[i] === 0 : data[i] === 0 || data[i] === ID.shroom) data[i] = n;
    };
    for (let z = z0 - 4; z < z0 + 20; z++) for (let x = x0 - 4; x < x0 + 20; x++) {
      if (Math.abs(x) > CINDER_BORDER - 4 || Math.abs(z) > CINDER_BORDER - 4 || fortressAt(x, z)) continue;
      const f = featureAt(x, z);
      if (f) placeFeature(put, x, z, f);
    }
    return data;
  }

  const api = {
    seed, gen, CEIL: 74, H: CINDER_H,
    heightAt: (x, z) => column(x, z).floor,
    ceilAt: (x, z) => column(x, z).ceil,
    biomeAt: (x, z) => column(x, z).biome,
    biomeName: (x, z) => CINDER_BIOMES[column(Math.floor(x), Math.floor(z)).biome]?.name || '',
    dripAt: () => false,
    findTrunk: () => null,
    // the nearest fortress to a point (for spawners)
    fortressNear(P) {
      const f = fortressAt(Math.floor(P.x), Math.floor(P.z));
      if (!f) return null;
      return { ...f, spawners: [[f.x + 4, f.y + 1, f.z + 4], [f.x - 4, f.y + 1, f.z + 4], [f.x + 4, f.y + 1, f.z - 4], [f.x - 4, f.y + 1, f.z - 4]] };
    },
    fortressesAround(x, z, r = 300) {
      const out = [];
      for (let a = Math.floor((x - r) / FORT_CELL); a <= Math.floor((x + r) / FORT_CELL); a++) for (let b = Math.floor((z - r) / FORT_CELL); b <= Math.floor((z + r) / FORT_CELL); b++) { const f = fortressOf(a, b); if (f) out.push(f); }
      return out.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
    },
    // a safe place to arrive near (x, z): solid ground above the lava, room to stand
    arrivalNear(x, z) {
      for (let r = 0; r < 80; r += 3) for (let a = 0; a < (r ? 12 : 1); a++) {
        const px = Math.round(x + Math.cos(a * Math.PI / 6) * r), pz = Math.round(z + Math.sin(a * Math.PI / 6) * r);
        const c = column(px, pz);
        if (c.floor > LAVA_Y + 1 && c.ceil - c.floor > 8 && !fortressAt(px, pz) && Math.abs(px) < CINDER_BORDER - 8 && Math.abs(pz) < CINDER_BORDER - 8) return [px, c.floor + 1, pz];
      }
      return [x, LAVA_Y + 3, z];
    },
    spawnPoint() { return api.arrivalNear(0, 0).map((v, i) => (i === 1 ? v : v + 0.5)); },
    preload(pos, r = 2) {
      const pcx = Math.floor(pos.x / 16), pcz = Math.floor(pos.z / 16);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) world.loadColumn(pcx + a, pcz + b);
    },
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
