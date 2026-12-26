// ⛏️ v19: quick check of the deep Wild World generator + flowing fluids (no browser needed).
// Run:  node one-block/tools/check-wildgen.mjs [seed]
import { createWild, isGrandSeed } from '../src/wild.js';
import { BLOCK_BY_NUM, B } from '../src/data/blocks.js';
import { flowStep } from '../src/fluids.js';

const seed = +(process.argv[2] || 424242);
const world = { hasColumn: () => false, get: () => 0, solid: () => false, loadColumn() {}, loadedColumns: () => [] };
for (const v of [1, 2]) {
  const w = createWild(world, seed, v);
  const count = new Map();
  let t = 0, n = 0;
  const spots = [[0, 0], [45000, 45000], [-49990, 0], [12345, -30000]];
  for (const [X, Z] of spots) for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
    const t0 = performance.now();
    const d = w.gen(Math.floor(X / 16) + a - 3, Math.floor(Z / 16) + b - 3);
    t += performance.now() - t0; n++;
    if (d.length !== 256 * w.H) throw new Error('bad column size');
    for (const x of d) count.set(x, (count.get(x) || 0) + 1);
  }
  const top = (ids) => ids.map((id) => `${id} ${count.get(B(id)) || 0}`).join(', ');
  console.log(`v${v}: H ${w.H}, sea ${w.SEA}, ${n} columns, ${(t / n).toFixed(2)} ms per column`);
  console.log('   ', top(['water', 'lava', 'obsidite', 'deepstone', 'caveMoss', 'glowvine', 'glowvineBerry', 'bloombush', 'droopleaf', 'clay', 'waterFall', 'waterFlow3', 'lavaFall', 'lavaFlow4']));
  console.log('    air', count.get(0), 'surface h at 45000,45000:', w.heightAt(45000, 45000), w.biomeAt(45000, 45000), ' structures near 45000:', w.structuresNear({ x: 45000, z: 45000 }, 300).length);
}
// 💧 fluid rules on a tiny test map: a source on a floor spreads 7 (water) / 3 (lava), falls off a ledge
const map = new Map(), K = (x, y, z) => `${x},${y},${z}`;
const get = (x, y, z) => (y < 0 ? B('cobble') : map.get(K(x, y, z)) || 0);
const q = [];
const set = (x, y, z, n) => { if (n) map.set(K(x, y, z), n); else map.delete(K(x, y, z)); for (const [a, b, c] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([x + a, y + b, z + c]); };
function settle() { let i = 0; while (q.length && i++ < 200000) { const [x, y, z] = q.shift(); flowStep(get, set, x, y, z); } }
for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) map.set(K(x, 4, z), B('cobble')); // a floor at y 4, open below at x > 20
set(0, 5, 0, B('water')); settle();
let far = 0; for (const [k, n] of map) if (BLOCK_BY_NUM[n].fluid === 'water') { const [x, y] = k.split(',').map(Number); if (y === 5) far = Math.max(far, Math.abs(x)); }
console.log('water spreads', far, 'blocks on a flat floor (want 7)');
set(0, 5, 0, 0); settle();
let left = 0; for (const n of map.values()) if (BLOCK_BY_NUM[n].fluid) left++;
console.log('after removing the source, fluid blocks left:', left, '(want 0)');
set(0, 5, 0, B('lava')); settle();
far = 0; for (const [k, n] of map) if (BLOCK_BY_NUM[n].fluid === 'lava') { const [x] = k.split(',').map(Number); far = Math.max(far, Math.abs(x)); }
console.log('lava spreads', far, 'blocks (want 3)');
set(3, 6, 0, B('water')); settle();
const made = [...map.values()].filter((n) => n === B('cobble') || n === B('obsidite')).length - 41 * 41;
console.log('water poured onto lava → cobble/obsidite made:', made, '(want > 0)');
// a ledge: water at the edge falls down
map.clear(); for (let x = 0; x <= 3; x++) map.set(K(x, 10, 0), B('cobble'));
set(0, 11, 0, B('water')); settle();
let fall = 0; for (const [k, n] of map) if (BLOCK_BY_NUM[n].fall) fall++;
console.log('waterfall blocks off a ledge:', fall, '(want > 5)');

// 🏔️ v36 Grand Valley: chance, determinism, column-order independence, seamless edge, safe spawn
{
  let n = 0; const ex = [];
  for (let s = 1; s <= 5000; s++) if (isGrandSeed(s)) { n++; if (ex.length < 8) ex.push(s); }
  console.log(`grand seeds: ${(n / 50).toFixed(1)}% of 5000 (want ~20%), e.g. ${ex.join(', ')}`);
  const gs = ex[0];
  const a = createWild(world, gs, 2, { grand: true }), b = createWild(world, gs, 2, { grand: true }), plain = createWild(world, gs, 2);
  const G = a.grand, cx = G.x >> 4, cz = G.z >> 4;
  // the same columns built in a different order by a second generator must match byte for byte
  const order = []; for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) order.push([cx + i * 2, cz + k * 2]);
  const A = new Map(order.map(([x, z]) => [`${x},${z}`, a.gen(x, z)]));
  let diff = 0; for (const [x, z] of [...order].reverse()) { const d = b.gen(x, z), e = A.get(`${x},${z}`); for (let i = 0; i < d.length; i++) if (d[i] !== e[i]) { diff++; break; } }
  console.log(`grand determinism: ${diff} different columns out of ${order.length} (want 0)`);
  // outside the ring the land is exactly the normal world; across the edge there are no cliffs
  let off = 0, jump = 0;
  for (let t = 0; t < 360; t += 3) {
    const ca = Math.cos(t * Math.PI / 180), sa = Math.sin(t * Math.PI / 180);
    for (let d = G.outer; d < G.outer + 30; d += 5) { const x = Math.round(G.x + ca * d), z = Math.round(G.z + sa * d); if (Math.hypot(x - G.x, z - G.z) >= G.outer && a.heightAt(x, z) !== plain.heightAt(x, z)) off++; }
    for (let d = G.R + 20; d < G.outer + 10; d++) { const x = Math.round(G.x + ca * d), z = Math.round(G.z + sa * d), x2 = Math.round(G.x + ca * (d + 1)), z2 = Math.round(G.z + sa * (d + 1)); if (d > G.outer - 30) jump = Math.max(jump, Math.abs(a.heightAt(x, z) - a.heightAt(x2, z2)) - Math.abs(plain.heightAt(x, z) - plain.heightAt(x2, z2))); }
  }
  console.log(`grand edge: ${off} spots outside the ring differ from the normal world (want 0), worst extra step near the edge ${jump} (want <= 3)`);
  let flat = 0; for (let x = -60; x <= 60; x += 4) for (let z = -60; z <= 60; z += 4) if (Math.hypot(x, z) < 70 && a.heightAt(G.x + x, G.z + z) !== G.Hf) flat++;
  const st = a.structuresNear({ x: G.x, z: G.z }, 10).find((s) => s.grand);
  const [sx, sy, sz] = a.spawnPoint().map(Math.floor), col = a.gen(sx >> 4, sz >> 4), I = (y) => ((y << 4) + (sz - (sz >> 4) * 16)) * 16 + (sx - (sx >> 4) * 16);
  console.log(`grand village: floor bumps ${flat} (want 0), villagers ${st.jobs.length}, beds ${st.beds.length}, pens ${st.pens.length}, golems ${st.golemSpots.length}, spawn ${[sx, sy, sz]} on ${BLOCK_BY_NUM[col[I(sy - 1)]].id} with ${col[I(sy)] === 0 && col[I(sy + 1)] === 0 ? 'air' : 'SOMETHING'} above`);
  let peak = 0; for (let t = 0; t < 360; t += 2) { const d = G.R + 30; peak = Math.max(peak, a.heightAt(Math.round(G.x + Math.cos(t * Math.PI / 180) * d), Math.round(G.z + Math.sin(t * Math.PI / 180) * d))); }
  console.log(`grand mountains: valley floor y ${G.Hf}, highest ring point y ${peak}, normal worlds unaffected: ${createWild(world, gs, 2).grand === null}`);
}
