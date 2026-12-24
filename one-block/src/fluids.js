// 💧🌋 v19 flowing water + lava (Wild World + Cinderdeep). A simple cellular flow:
//  · a SOURCE block (the old 'water' / 'lava') has level 8; flowing blocks have levels below that
//  · water loses 1 level per block (spreads 7), lava loses 2 (spreads 3) and moves less often
//  · fluid falls first: open air under it becomes a FALLING block (waterfalls + lavafalls), then it spreads sideways
//  · water meets lava → lava source turns into Obsidite, flowing lava into Cobble
// The same rules run at world-gen time inside one column (springs in cave walls) and live while you play.
//   createFluids(world) → { touch(x, y, z), update(dt), clear(), busy }
import { B, BLOCK_BY_NUM } from './data/blocks.js';

export const WATER_TICK = 0.25, LAVA_TICK = 1.0;
const DROP = { water: 1, lava: 2 };
let T = null;
// lookup tables: fluid kind per block number, level, block for (kind, level)
export function fluidTables() {
  if (T) return T;
  T = { kind: new Uint8Array(256), level: new Uint8Array(256), src: new Uint8Array(256), fall: new Uint8Array(256), plant: new Uint8Array(256), blk: { 1: [], 2: [] } };
  for (let n = 1; n < BLOCK_BY_NUM.length; n++) {
    const b = BLOCK_BY_NUM[n];
    if (!b) continue;
    if (b.fluid) {
      const k = b.fluid === 'water' ? 1 : 2;
      T.kind[n] = k; T.level[n] = b.level || 8; T.src[n] = b.source ? 1 : 0; T.fall[n] = b.fall ? 1 : 0;
      if (b.source) T.blk[k][9] = n; else if (b.fall) T.blk[k][8] = n; else T.blk[k][b.level] = n;
    }
    if (b.cross || b.hang) T.plant[n] = 1; // flowing fluid washes plants away
  }
  T.obs = B('obsidite'); T.cobble = B('cobble');
  return T;
}
// one update of the fluid at (x, y, z). get(x, y, z) → num, set(x, y, z, num). Returns true if something changed.
export function flowStep(get, set, x, y, z) {
  const t = fluidTables();
  const n = get(x, y, z), k = t.kind[n];
  if (!k) return false;
  const other = k === 1 ? 2 : 1;
  // 🌋 lava next to water (sides or above) hardens
  if (k === 2) {
    for (const [dx, dy, dz] of NB5) if (t.kind[get(x + dx, y + dy, z + dz)] === 1) { set(x, y, z, t.src[n] ? t.obs : t.cobble); return true; }
  }
  const drop = k === 1 ? DROP.water : DROP.lava;
  let lvl = t.src[n] ? 8 : t.level[n];
  if (!t.src[n]) {
    // what level should this flowing block have now?
    let want;
    if (t.kind[get(x, y + 1, z)] === k) want = 9; // fed from above → falling
    else {
      let best = 0;
      for (const [dx, dz] of NB4) {
        const m = get(x + dx, y, z + dz);
        if (t.kind[m] !== k) continue;
        // a falling block only feeds sideways when it's standing on something
        const l = t.src[m] ? 8 : t.fall[m] ? (supported(get, t, x + dx, y, z + dz, k) ? 8 : 0) : t.level[m];
        if (l > best) best = l;
      }
      want = best - drop;
    }
    const cur = t.fall[n] ? 9 : t.level[n];
    if (want !== cur) { set(x, y, z, want >= 9 ? t.blk[k][8] : want > 0 ? t.blk[k][want] || t.blk[k][Math.min(7, want)] : 0); return true; } // 9 = falling
    lvl = t.fall[n] ? 8 : t.level[n];
  }
  // ⬇️ fall into the space below first
  const below = get(x, y - 1, z);
  if (y > 0 && (below === 0 || t.plant[below])) { set(x, y - 1, z, t.blk[k][8]); return true; }
  if (t.kind[below] === other) { // pouring onto the other fluid
    if (k === 1) set(x, y - 1, z, t.src[below] ? t.obs : t.cobble); else set(x, y - 1, z, t.cobble);
    return true;
  }
  if (t.kind[below] === k && !t.src[below] && !t.fall[below] && y > 0) { set(x, y - 1, z, t.blk[k][8]); return true; } // fill a thin flow underneath
  if (t.kind[below] === k && !supported(get, t, x, y, z, k)) return false; // still falling: no side spread
  const next = lvl - drop;
  if (next <= 0) return false;
  let changed = false;
  for (const [dx, dz] of NB4) {
    const nx = x + dx, nz = z + dz, m = get(nx, y, nz);
    if (m === 0 || t.plant[m]) { set(nx, y, nz, t.blk[k][next]); changed = true; }
    else if (t.kind[m] === k && !t.src[m] && !t.fall[m] && t.level[m] < next) { set(nx, y, nz, t.blk[k][next]); changed = true; }
    else if (t.kind[m] === other) {
      if (k === 1) set(nx, y, nz, t.src[m] ? t.obs : t.cobble); else set(nx, y, nz, t.cobble);
      changed = true;
    }
  }
  return changed;
}
// is the fluid at (x, y, z) resting on something (a solid block or a full / source pool)?
function supported(get, t, x, y, z, k) {
  const b = get(x, y - 1, z);
  if (b === 0 || t.plant[b]) return false;
  if (t.kind[b] === k) return !!t.src[b]; // standing on its own source pool
  return true;
}
const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NB5 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
const NB6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];

// 🧱 world-gen: let a few fluid cells settle INSIDE one column's data (cells outside it count as solid)
export function settleInColumn(data, H, starts, maxSteps = 4000) {
  const t = fluidTables();
  const I = (lx, y, lz) => ((y << 4) + lz) * 16 + lx;
  const get = (lx, y, lz) => (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 ? 255 : y >= H ? 0 : data[I(lx, y, lz)]);
  const q = [], seen = new Set();
  const push = (lx, y, lz) => { if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 1 || y >= H) return; const i = I(lx, y, lz); if (!seen.has(i)) { seen.add(i); q.push(i); } };
  const set = (lx, y, lz, num) => { if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 1 || y >= H) return; data[I(lx, y, lz)] = num; push(lx, y, lz); for (const [a, b, c] of NB6) push(lx + a, y + b, lz + c); };
  for (const [lx, y, lz] of starts) push(lx, y, lz);
  let steps = 0;
  while (q.length && steps++ < maxSteps) {
    const i = q.shift(); seen.delete(i);
    const lx = i & 15, lz = (i >> 4) & 15, y = i >> 8;
    if (t.kind[data[i]]) flowStep(get, set, lx, y, lz);
  }
}

// ⏱️ live: a queue of cells to look at, processed a little at a time (water every 0.25 s, lava every 1 s)
export function createFluids(world) {
  const t = fluidTables();
  const queues = { 1: new Map(), 2: new Map() };
  const timers = { 1: 0, 2: 0 };
  const key = (x, y, z) => (x + 65536) * 33554432 + (z + 65536) * 256 + y; // y < 256
  const add = (x, y, z) => {
    const n = world.get(x, y, z), k = t.kind[n];
    if (k) queues[k].set(key(x, y, z), [x, y, z]);
  };
  const api = {
    enabled: false,
    // a block changed here: it and its 6 neighbours may need to flow
    touch(x, y, z) {
      if (!api.enabled) return;
      add(x, y, z);
      for (const [a, b, c] of NB6) add(x + a, y + b, z + c);
    },
    clear() { queues[1].clear(); queues[2].clear(); },
    get busy() { return queues[1].size + queues[2].size; },
    update(dt) {
      if (!api.enabled) return;
      for (const k of [1, 2]) {
        timers[k] += dt;
        const tick = k === 1 ? WATER_TICK : LAVA_TICK;
        if (timers[k] < tick) continue;
        timers[k] = Math.min(timers[k] - tick, tick);
        const q = queues[k];
        if (!q.size) continue;
        const batch = [...q.values()].slice(0, k === 1 ? 300 : 160); // throttled: the rest waits for the next tick
        for (const [x, y, z] of batch) q.delete(key(x, y, z));
        const get = (x, y, z) => world.get(x, y, z);
        const set = (x, y, z, n) => { if (world.hasColumn(x >> 4, z >> 4)) world.set(x, y, z, n); };
        for (const [x, y, z] of batch) flowStep(get, set, x, y, z);
      }
    },
  };
  return api;
}
