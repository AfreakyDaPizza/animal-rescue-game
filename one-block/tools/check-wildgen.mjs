// ⛏️ v19: quick check of the deep Wild World generator + flowing fluids (no browser needed).
// Run:  node one-block/tools/check-wildgen.mjs [seed]
import { createWild } from '../src/wild.js';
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
