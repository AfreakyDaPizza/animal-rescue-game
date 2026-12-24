// 🛤️⚡ v20: rails, minecart and Sparkdust signals on a tiny flat test world (no browser).
// Run: node one-block/tools/check-rails.mjs   (needs three: run from the repo with node_modules)
const THREE = await import('three');
const { World } = await import('../src/world.js');
const { createRails } = await import('../src/rails.js');
const { B, BLOCK_BY_NUM } = await import('../src/data/blocks.js');
const scene = new THREE.Scene();
const w = new World(scene, null);
const H = 32;
w.enableColumns(H, () => { const d = new Uint8Array(256 * H); for (let i = 0; i < 256; i++) { d[i] = B('deepRock'); d[256 + i] = B('slate'); } return d; }, B('deepRock'));
for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) w.loadColumn(a, b);
const rails = createRails({ world: w, scene, B, BLOCK_BY_NUM });
w.onChange = (x, y, z, n, old) => rails.touched(x, y, z, n, old);
const ctx = { standing: [], push: 0 };
const tick = (s, push = 0) => { for (let t = 0; t < s; t += 0.05) { ctx.push = push; rails.update(0.05, ctx); } };
// ⚡ a lever, 5 sparkdust, a lamp
w.set(0, 2, 0, B('lever'));
for (let x = 1; x <= 5; x++) w.set(x, 2, 0, B('sparkdust'));
w.set(6, 2, 0, B('sparkLamp'));
tick(0.2);
console.log('lamp before lever:', BLOCK_BY_NUM[w.get(6, 2, 0)].id);
rails.use(0, 2, 0); tick(0.2);
console.log('lamp after lever:', BLOCK_BY_NUM[w.get(6, 2, 0)].id, '| wire:', BLOCK_BY_NUM[w.get(3, 2, 0)].id);
rails.use(0, 2, 0); tick(0.2);
console.log('lamp after lever off:', BLOCK_BY_NUM[w.get(6, 2, 0)].id);
// 15-block limit
w.set(0, 2, 4, B('signalTorch'));
for (let x = 1; x <= 17; x++) w.set(x, 2, 4, B('sparkdust'));
w.set(18, 2, 4, B('sparkLamp')); tick(0.2);
console.log('wire 15 lit:', BLOCK_BY_NUM[w.get(15, 2, 4)].id, '| wire 16:', BLOCK_BY_NUM[w.get(16, 2, 4)].id, '| lamp at 18:', BLOCK_BY_NUM[w.get(18, 2, 4)].id);
// pressure plate
w.set(0, 2, 8, B('pressurePlate')); w.set(1, 2, 8, B('sparkLamp')); tick(0.1);
ctx.standing = [new THREE.Vector3(0.5, 2, 8.5)]; tick(0.2);
console.log('plate stood on → lamp:', BLOCK_BY_NUM[w.get(1, 2, 8)].id); ctx.standing = []; tick(0.2);
console.log('plate left → lamp:', BLOCK_BY_NUM[w.get(1, 2, 8)].id);
// 🛤️ track: 6 straight east, a curve, 4 south, a slope up, then flat
for (let x = 0; x <= 6; x++) w.set(x, 2, 12, B('rail'));
for (let z = 13; z <= 16; z++) w.set(6, 2, z, B('rail'));
w.set(6, 2, 17, B('slate')); w.set(6, 3, 17, B('rail')); w.set(6, 3, 18, B('rail'));
console.log('shapes: straight', JSON.stringify(rails.shape(3, 2, 12)), 'curve', JSON.stringify(rails.shape(6, 2, 12)), 'slope', JSON.stringify(rails.shape(6, 2, 16)));
const c = rails.placeCart(0, 2, 12); c.heading = 1; c.rider = {}; // someone sitting in it pushes
tick(4, 1);
console.log('cart after 4 s of pushing:', c.cell.join(','), 'speed', c.v.toFixed(2), 'pos', c.pos.toArray().map((v) => v.toFixed(2)).join(','));
// boost rail powered by a signal torch next to it
for (let x = 0; x <= 10; x++) w.set(x, 2, 20, B('rail'));
w.set(3, 2, 20, B('boostRail')); w.set(3, 2, 21, B('signalTorch')); tick(0.2);
console.log('boost rail powered:', BLOCK_BY_NUM[w.get(3, 2, 20)].id);
const c2 = rails.placeCart(1, 2, 20); c2.heading = 1; c2.v = 1;
tick(3);
console.log('cart over a boost rail → speed', c2.v.toFixed(2), 'cell', c2.cell.join(','));
