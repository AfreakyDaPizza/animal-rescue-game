// 🧱 Voxel world: block storage, chunk meshes (one merged mesh per 16³ chunk), raycast, collision.
import * as THREE from 'three';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { tileUV } from './textures.js';
import { fluidTables } from './fluids.js';

const CS = 16;
// block keys: the old small form for |x|,|z| < 512 (so old saves still read), a big form past that (v19: ±65536)
const BIG = 536870912; // 2^29: every old-style key is below this
export const enc = (x, y, z) => (x >= -512 && x < 512 && z >= -512 && z < 512 ? ((x + 512) * 1024 + (z + 512)) * 512 + (y + 128) : BIG + ((x + 65536) * 131072 + (z + 65536)) * 512 + (y + 128));
export const dec = (k) => {
  const big = k >= BIG;
  if (big) k -= BIG;
  const y = (k % 512) - 128;
  const r = Math.floor(k / 512);
  if (big) return [Math.floor(r / 131072) - 65536, y, (r % 131072) - 65536];
  return [Math.floor(r / 1024) - 512, y, (r % 1024) - 512];
};
const ckey = (cx, cy, cz) => `${cx},${cy},${cz}`;
export const colKey = (cx, cz) => cx * 8192 + cz; // 🌍 Wild World column key (v19: |cx|,|cz| < 4096 = ±65536 blocks)
// v19: old saves used cx * 4096 + cz — turn one of those keys into the new one
export const oldColKeyToNew = (k) => { const cx = Math.round(k / 4096), cz = k - cx * 4096; return colKey(cx, cz); };

// face: dir, 4 corners (unit cube), uv order
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], t: 1, s: 0.8, d: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], t: 1, s: 0.8, d: 3 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], t: 0, s: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], t: 2, s: 0.55 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], t: 1, s: 0.9, d: 0 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], t: 1, s: 0.7, d: 2 },
];

// v19: quick lookup tables by block number (built on first use)
let OPQ = null, SEE = null, LAMPT = null;
function tables() {
  if (OPQ) return;
  OPQ = new Uint8Array(256); SEE = new Uint8Array(256); LAMPT = new Uint8Array(256);
  SEE[0] = 1;
  for (let n = 1; n < BLOCK_BY_NUM.length; n++) {
    const b = BLOCK_BY_NUM[n];
    if (!b) continue;
    OPQ[n] = !b.cutout && !b.torch && !b.low && !b.fluid && !b.pad && !b.fence ? 1 : 0;
    SEE[n] = b.cutout || b.torch || b.low || b.stairs || b.fluid || b.pad || b.fence ? 1 : 0;
    LAMPT[n] = b.torch || b.lamp ? 1 : 0;
  }
}
export function isOpaqueNum(n) { tables(); return !!OPQ[n]; }

export class World {
  constructor(scene, atlas) {
    this.scene = scene;
    this.blocks = new Map();
    this.reinf = new Set(); // 🔩 v13: blocks made monster-proof with the Reinforcer (any block type)
    this.facing = new Map(); // 🧭 which way a workstation's FRONT looks (0 +z, 1 +x, 2 -z, 3 -x)
    this.chunks = new Map(); // ckey -> { keys:Set, meshes:[], dirty }
    this.group = new THREE.Group();
    scene.add(this.group);
    this.matOpaque = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
    this.matCutout = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
    this.matGlow = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5 });
    // 🌿 v13 fix (kid: "grass super duper funky"): crossed plants get their own material. Each quad is pushed twice
    // (one per side) with the normal pointing UP, so both sides are lit like the ground (DoubleSide made the back black)
    this.matCross = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide });
    this.windU = { value: 0 };
    this.matCross.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = this.windU;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat top = step(0.5, fract(position.y + 0.001));\ntransformed.x += top * sin(uWind * 1.7 + position.x * 0.7 + position.z * 0.3) * 0.07;\ntransformed.z += top * cos(uWind * 1.3 + position.z * 0.6) * 0.05;');
    };
    this.matWater = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false, side: THREE.DoubleSide });
    // 💧🌋 v19: fluid surfaces gently ripple (only the top corners that sit below a full block move)
    const ripple = (amp) => (sh) => {
      sh.uniforms.uWind = this.windU;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float fy = fract(position.y + 0.0001);
float rip = step(0.02, fy) * step(fy, 0.97);
vec2 wq = vec2(mod(modelMatrix[3].x, 256.0), mod(modelMatrix[3].z, 256.0)) + position.xz;
transformed.y += rip * (sin(uWind * 2.1 + wq.x * 1.3 + wq.y * 0.7) + cos(uWind * 1.6 + wq.y * 1.1)) * ${amp};`);
    };
    this.matWater.onBeforeCompile = ripple('0.022');
    this.matLava = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true });
    this.matLava.onBeforeCompile = ripple('0.03');
    this.cols = null; // 🌍 Wild World: Map colKey -> { data: Uint8Array(16*16*H) } (null = One Block mode)
    this.torches = new Map(); // key -> mesh
    this.torchGeo = new THREE.BoxGeometry(0.12, 0.6, 0.12);
    this.torchGeo.translate(0, 0.3, 0);
    this.torchMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xffc04a });
    this.flameGeo = new THREE.BoxGeometry(0.16, 0.18, 0.16);
    this.oneBlockPos = null;
    this.oneBlockTile = 'loam';
    this.onChange = null;
    this._ox = 0; this._oy = 0; this._oz = 0; this._og = (x, y, z) => this.opaqueAt(x, y, z);
  }

  get(x, y, z) {
    if (this.cols) {
      if (y < 0) return this.floorNum;
      if (y >= this.colH) return 0;
      const c = this.cols.get(colKey(x >> 4, z >> 4));
      return c ? c.data[((y << 4) + (z & 15)) * 16 + (x & 15)] : 0;
    }
    return this.blocks.get(enc(x, y, z)) || 0;
  }
  // ---------- 🌍 Wild World column mode ----------
  enableColumns(H, gen, floorNum) { this.clear(); this.cols = new Map(); this.colH = H; this.gen = gen; this.floorNum = floorNum; this.diff = new Map(); }
  disableColumns() { this.clear(); this.cols = null; this.gen = null; this.diff = null; }
  hasColumn(cx, cz) { return !!this.cols?.has(colKey(cx, cz)); }
  loadColumn(cx, cz) {
    const k = colKey(cx, cz);
    if (this.cols.has(k)) return;
    const data = this.gen(cx, cz);
    const d = this.diff.get(k);
    const torches = [];
    if (d) for (const [i, n] of Object.entries(d)) { data[+i] = n; if (n && (BLOCK_BY_NUM[n].torch || BLOCK_BY_NUM[n].lamp)) torches.push(+i); }
    // v19: how full each 16-high section is (empty sections and buried solid ones are skipped when meshing)
    tables();
    const S = Math.ceil(this.colH / CS), nonAir = new Uint16Array(S), opq = new Uint16Array(S);
    for (let i = 0; i < data.length; i++) { const n = data[i]; if (!n) continue; const s = i >> 12; nonAir[s]++; if (OPQ[n]) opq[s]++; else if (LAMPT[n] && !d?.[i]) torches.push(i); }
    this.cols.set(k, { data, cx, cz, sec: { nonAir, opq } });
    this.onColumn && this.onColumn(cx, cz, data); // v20: rails.js learns the signal blocks in it
    for (const i of torches) { const x = cx * 16 + (i & 15), z = cz * 16 + ((i >> 4) & 15), y = i >> 8; const kk = enc(x, y, z); if (!this.torches.has(kk)) this.addTorch(x, y, z, kk, BLOCK_BY_NUM[data[i]].lamp); }
    for (let cy = 0; cy < S; cy++) {
      this.chunk(cx, cy, cz).dirty = true;
      this.markDirty(cx - 1, cy, cz); this.markDirty(cx + 1, cy, cz); this.markDirty(cx, cy, cz - 1); this.markDirty(cx, cy, cz + 1);
    }
  }
  unloadColumn(cx, cz) {
    const k = colKey(cx, cz);
    if (!this.cols.has(k)) return;
    this.onColumnUnload && this.onColumnUnload(cx, cz); // v20: defences forget what was in it
    for (let cy = 0; cy < this.colH / CS; cy++) {
      const ck = ckey(cx, cy, cz), ch = this.chunks.get(ck);
      if (ch) { for (const m of ch.meshes) { this.group.remove(m); m.geometry.dispose(); } this.chunks.delete(ck); }
    }
    for (const [tk, t] of this.torches) { const [x, , z] = dec(tk); if (x >> 4 === cx && z >> 4 === cz) { this.group.remove(t); this.torches.delete(tk); } }
    this.cols.delete(k);
  }
  loadedColumns() { return [...this.cols.values()].map((c) => [c.cx, c.cz]); }
  // v18: change a saved block in a column that isn't loaded right now
  patchDiff(x, y, z, num) { const ck = colKey(x >> 4, z >> 4); let d = this.diff.get(ck); if (!d) { d = {}; this.diff.set(ck, d); } d[((y << 4) + (z & 15)) * 16 + (x & 15)] = num; }
  serializeDiff() { const out = {}; for (const [k, d] of this.diff) out[k] = d; return out; }
  loadDiff(o) { this.diff = new Map(Object.entries(o || {}).map(([k, d]) => [+k, d])); }
  def(x, y, z) { return BLOCK_BY_NUM[this.get(x, y, z)]; }
  has(x, y, z) { return this.blocks.has(enc(x, y, z)); }

  set(x, y, z, num) {
    x |= 0; y |= 0; z |= 0;
    if (this.cols) return this.setCol(x, y, z, num);
    const k = enc(x, y, z);
    const old = this.blocks.get(k) || 0;
    if (old === num) return;
    if (num) this.blocks.set(k, num); else { this.blocks.delete(k); this.facing.delete(k); this.reinf.delete(k); }
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS), cz = Math.floor(z / CS);
    const ch = this.chunk(cx, cy, cz);
    if (num) ch.keys.add(k); else ch.keys.delete(k);
    ch.dirty = true;
    // neighbours on chunk edges
    const lx = x - cx * CS, ly = y - cy * CS, lz = z - cz * CS;
    if (lx === 0) this.markDirty(cx - 1, cy, cz);
    if (lx === CS - 1) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz);
    if (ly === CS - 1) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1);
    if (lz === CS - 1) this.markDirty(cx, cy, cz + 1);
    // torches
    if (BLOCK_BY_NUM[old].torch || BLOCK_BY_NUM[old].lamp) { const m = this.torches.get(k); if (m) { this.group.remove(m); this.torches.delete(k); } }
    if (num && (BLOCK_BY_NUM[num].torch || BLOCK_BY_NUM[num].lamp)) this.addTorch(x, y, z, k, BLOCK_BY_NUM[num].lamp);
    this.onChange && this.onChange(x, y, z, num, old);
  }

  setCol(x, y, z, num) {
    if (y < 0 || y >= this.colH) return;
    const ck = colKey(x >> 4, z >> 4), c = this.cols.get(ck);
    if (!c) return;
    const i = ((y << 4) + (z & 15)) * 16 + (x & 15);
    const old = c.data[i];
    if (old === num) return;
    c.data[i] = num;
    if (c.sec) { const sc = i >> 12; c.sec.nonAir[sc] += (num ? 1 : 0) - (old ? 1 : 0); c.sec.opq[sc] += OPQ[num] - OPQ[old]; }
    let d = this.diff.get(ck); if (!d) { d = {}; this.diff.set(ck, d); }
    d[i] = num;
    const k = enc(x, y, z);
    if (!num) { this.facing.delete(k); this.reinf.delete(k); }
    const cx = x >> 4, cy = Math.floor(y / CS), cz = z >> 4;
    this.chunk(cx, cy, cz).dirty = true;
    const lx = x & 15, ly = y - cy * CS, lz = z & 15;
    if (lx === 0) this.markDirty(cx - 1, cy, cz);
    if (lx === CS - 1) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz);
    if (ly === CS - 1) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1);
    if (lz === CS - 1) this.markDirty(cx, cy, cz + 1);
    if (BLOCK_BY_NUM[old].torch || BLOCK_BY_NUM[old].lamp) { const m = this.torches.get(k); if (m) { this.group.remove(m); this.torches.delete(k); } }
    if (num && (BLOCK_BY_NUM[num].torch || BLOCK_BY_NUM[num].lamp)) this.addTorch(x, y, z, k, BLOCK_BY_NUM[num].lamp);
    this.onChange && this.onChange(x, y, z, num, old);
    this.onTouch && this.onTouch(x, y, z); // 💧 v19: flowing water / lava next to this block may move
  }
  addTorch(x, y, z, k, lamp = false) {
    const g = new THREE.Group();
    if (lamp) { g.position.set(x + 0.5, y, z + 0.5); g.userData.lamp = true; this.group.add(g); this.torches.set(k, g); return; } // 💡 a glowing block (Gleamrock): a light, no torch model
    g.add(new THREE.Mesh(this.torchGeo, this.torchMat));
    const f = new THREE.Mesh(this.flameGeo, this.flameMat);
    f.position.y = 0.66;
    g.add(f);
    g.userData.flame = f; g.userData.bx = x; g.userData.by = y; g.userData.bz = z;
    this.poseTorch(g, this.facing.get(k));
    this.group.add(g);
    this.torches.set(k, g);
  }
  /* 🔥 v40: facing 4..7 = a WALL torch stuck on the side of a block (4 +z, 5 +x, 6 -z, 7 -x = the way it sticks out); anything else = standing */
  poseTorch(g, d) {
    const { bx: x, by: y, bz: z } = g.userData;
    g.rotation.set(0, 0, 0);
    if (d >= 4 && d <= 7) {
      const nx = [0, 1, 0, -1][d - 4], nz = [1, 0, -1, 0][d - 4], a = 0.42;
      g.position.set(x + 0.5 - nx * 0.4, y + 0.2, z + 0.5 - nz * 0.4);
      g.rotation.x = nz * a; g.rotation.z = -nx * a; /* the top leans out, away from the wall */
    } else g.position.set(x + 0.5, y, z + 0.5);
  }

  chunk(cx, cy, cz) {
    const k = ckey(cx, cy, cz);
    let ch = this.chunks.get(k);
    if (!ch) { ch = { cx, cy, cz, keys: new Set(), meshes: [], dirty: true }; this.chunks.set(k, ch); }
    return ch;
  }
  markDirty(cx, cy, cz) { const ch = this.chunks.get(ckey(cx, cy, cz)); if (ch) ch.dirty = true; }

  solid(x, y, z) {
    const n = this.get(Math.floor(x), Math.floor(y), Math.floor(z));
    if (!n) return false;
    const b = BLOCK_BY_NUM[n];
    return !b.noCollide && !b.torch && !b.passable;
  }
  opaqueAt(x, y, z) { tables(); return OPQ[this.get(x, y, z)] === 1; }

  clear() {
    this.reinf.clear();
    this.facing.clear();
    for (const ch of this.chunks.values()) for (const m of ch.meshes) { this.group.remove(m); m.geometry.dispose(); }
    for (const t of this.torches.values()) this.group.remove(t);
    this.torches.clear();
    this.chunks.clear();
    this.blocks.clear();
    if (this.cols) this.cols.clear();
  }

  // Rebuild dirty chunks (a few per frame)
  update(maxPerFrame = 6) {
    this.windU.value = performance.now() * 0.001;
    let n = 0;
    for (const ch of this.chunks.values()) {
      if (!ch.dirty) continue;
      this.rebuild(ch);
      if (++n >= maxPerFrame) break;
    }
    // torch flicker
    const t = performance.now() * 0.001;
    for (const g of this.torches.values()) { const f = g.userData.flame; if (!f) continue; f.scale.y = 1 + Math.sin(t * 13 + g.position.x * 3) * 0.15; }
  }
  flush() { for (const ch of this.chunks.values()) if (ch.dirty) this.rebuild(ch); }

  // is a whole 16³ section solid opaque? (below the world = yes, an unloaded column = yes)
  _secFull(cx, cy, cz) {
    if (cy < 0) return true;
    if (cy >= Math.ceil(this.colH / CS)) return false;
    const c = this.cols.get(colKey(cx, cz));
    return !c || !c.sec || c.sec.opq[cy] === CS * CS * CS;
  }
  rebuild(ch) {
    tables();
    ch.dirty = false;
    for (const m of ch.meshes) { this.group.remove(m); m.geometry.dispose(); }
    ch.meshes = [];
    // v19: vertices are stored RELATIVE to the chunk corner and the mesh sits at the corner. three.js works out
    // camera × mesh in 64-bit JS numbers, so even 50,000 blocks out the GPU only sees small numbers (no wobble).
    const ox = ch.cx * CS, oy = ch.cy * CS, oz = ch.cz * CS;
    this._ox = ox; this._oy = oy; this._oz = oz;
    let cells = null, G, OG;
    if (this.cols) {
      const c = this.cols.get(colKey(ch.cx, ch.cz));
      if (!c) return;
      if (c.sec) {
        if (!c.sec.nonAir[ch.cy]) return; // empty air
        if (c.sec.opq[ch.cy] === CS * CS * CS && this._secFull(ch.cx, ch.cy - 1, ch.cz) && this._secFull(ch.cx, ch.cy + 1, ch.cz) && this._secFull(ch.cx - 1, ch.cy, ch.cz) && this._secFull(ch.cx + 1, ch.cy, ch.cz) && this._secFull(ch.cx, ch.cy, ch.cz - 1) && this._secFull(ch.cx, ch.cy, ch.cz + 1)) return; // buried rock
      }
      const nb = [];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) nb.push(this.cols.get(colKey(ch.cx + dx, ch.cz + dz))?.data || null);
      const H = this.colH, fl = this.floorNum, ccx = ch.cx - 1, ccz = ch.cz - 1;
      G = (x, y, z) => { if (y < 0) return fl; if (y >= H) return 0; const d = nb[((z >> 4) - ccz) * 3 + (x >> 4) - ccx]; return d ? d[((y << 4) + (z & 15)) * 16 + (x & 15)] : fl; }; // unloaded = solid (no walls at the edge)
      OG = (x, y, z) => OPQ[G(x, y, z)] === 1;
      cells = [];
      const data = c.data, y0 = oy;
      for (let ly = 0; ly < CS; ly++) { const yy = y0 + ly; if (yy >= H) break; const base = yy << 8; for (let j = 0; j < 256; j++) { const n = data[base + j]; if (n) cells.push(ox + (j & 15), yy, oz + (j >> 4), n); } }
      if (!cells.length) return;
    } else {
      if (!ch.keys.size) return;
      G = (x, y, z) => this.get(x, y, z);
      OG = (x, y, z) => OPQ[this.get(x, y, z)] === 1;
    }
    this._og = OG;
    const bufs = [this.newBuf(), this.newBuf(), this.newBuf(), this.newBuf(), this.newBuf(), this.newBuf()]; // opaque, cutout, glow, water, plants, lava
    const keyIter = cells ? null : [...ch.keys];
    const total = cells ? cells.length / 4 : keyIter.length;
    const ONE = B('oneBlock');
    for (let ii = 0; ii < total; ii++) {
      let x, y, z, num, k;
      if (cells) { x = cells[ii * 4]; y = cells[ii * 4 + 1]; z = cells[ii * 4 + 2]; num = cells[ii * 4 + 3]; k = -1; }
      else { k = keyIter[ii]; num = this.blocks.get(k); [x, y, z] = dec(k); }
      const b = BLOCK_BY_NUM[num];
      if (b.torch) continue;
      if (OPQ[num] && OG(x + 1, y, z) && OG(x - 1, y, z) && OG(x, y + 1, z) && OG(x, y - 1, z) && OG(x, y, z + 1) && OG(x, y, z - 1)) continue; // fully hidden (fast skip for solid rock)
      if (k < 0 && (this.reinf.size || this.facing.size)) k = enc(x, y, z);
      const isOne = num === ONE;
      const buf = b.water ? bufs[3] : b.glow ? bufs[2] : b.cutout ? bufs[1] : bufs[0];
      if (b.cross) { this.pushCross(b.glow ? bufs[2] : bufs[4], x, y, z, b.tiles[0]); continue; }
      if (b.pad) { this.pushPad(bufs[1], x, y, z, b); continue; } // 🌿 v19 Droopleaf
      if (b.rail) { this.pushRail(bufs[1], x, y, z, b, G); continue; } // 🛤️ v20 rails join up (straight / curve / slope)
      if (b.fence) { this.pushFence(b.cutout ? bufs[1] : bufs[0], x, y, z, b, G); continue; } // 🏘️ v20 fence: a post + rails to its neighbours
      if (b.fluid) { this.pushFluid(b.fluid === 'lava' ? bufs[5] : bufs[3], x, y, z, num, b, G); continue; } // 💧🌋 v19 sloped water / lava
      if (this.reinf.size && !b.noReinfFrame && this.reinf.has(k)) this.pushBox(bufs[1], x, y, z, [-0.004, -0.004, -0.004, 1.004, (b.low || 1) + 0.004, 1.004], 'reinfFrame'); // 🔩 metal edges
      if (b.stairs) { this.pushStairs(buf, x, y, z, b.tiles[0], this.facing.get(k) ?? 0); continue; }
      for (const f of FACES) {
        const nn = G(x + f.n[0], y + f.n[1], z + f.n[2]);
        if (nn) {
          if (!SEE[nn]) continue;
          if (b.cutout && nn === num) continue;
        }
        let tileName = isOne ? this.oneBlockTiles[f.t] || this.oneBlockTiles[0] : b.tiles[f.t] || b.tiles[0];
        if (!isOne && b.tiles[3] && f.t === 1 && f.d === (this.facing.get(k) ?? 0)) tileName = b.tiles[3]; // the front face
        this.pushFace(buf, x, y, z, f, tileName, b.cutout || b.glow || b.water, b.low);
      }
    }
    const mats = [this.matOpaque, this.matCutout, this.matGlow, this.matWater, this.matCross, this.matLava];
    bufs.forEach((buf, i) => {
      if (!buf.pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
      g.setIndex(buf.idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mats[i]);
      m.position.set(ox, oy, oz);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.group.add(m);
      ch.meshes.push(m);
    });
  }
  get oneBlockTiles() { return this._obt || ['loam']; }
  setOneBlockLook(tiles) {
    this._obt = tiles;
    if (this.oneBlockPos) { const [x, y, z] = this.oneBlockPos; this.markDirty(Math.floor(x / CS), Math.floor(y / CS), Math.floor(z / CS)); }
  }

  // 💧🌋 v19 a fluid block: the top is sloped (each corner = the average height of the 4 blocks around it)
  pushFluid(buf, x, y, z, num, b, G) {
    const t = fluidTables(), k = t.kind[num];
    const hOf = (dx, dz) => {
      const n = G(x + dx, y, z + dz);
      if (t.kind[n] !== k) return -1;
      if (t.kind[G(x + dx, y + 1, z + dz)] === k) return 1;
      return t.src[n] || t.fall[n] ? 0.88 : 0.1 + (t.level[n] / 8) * 0.72;
    };
    const hs = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) hs.push(hOf(dx, dz));
    const at = (dx, dz) => hs[(dz + 1) * 3 + dx + 1];
    const corner = (cx, cz) => { // cx, cz ∈ {0, 1}
      let sum = 0, cnt = 0;
      for (const dx of [cx - 1, cx]) for (const dz of [cz - 1, cz]) { const v = at(dx, dz); if (v >= 1) return 1; if (v >= 0) { sum += v; cnt++; } }
      return cnt ? sum / cnt : 0.88;
    };
    const C = [[corner(0, 0), corner(0, 1)], [corner(1, 0), corner(1, 1)]];
    const [u0, v0, u1, v1] = tileUV(b.tiles[0]);
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const ox = x - this._ox, oy = y - this._oy, oz = z - this._oz;
    const face = (f, ys) => {
      const base = buf.pos.length / 3;
      for (let i = 0; i < 4; i++) { const c = f.c[i]; buf.pos.push(ox + c[0], oy + ys(c), oz + c[2]); buf.nor.push(f.n[0], f.n[1], f.n[2]); buf.uv.push(uvs[i][0], uvs[i][1]); buf.col.push(f.s, f.s, f.s); }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const topY = (c) => (c[1] ? C[c[0]][c[2]] : 0);
    if (t.kind[G(x, y + 1, z)] !== k) face(FACES[2], topY);
    const below = G(x, y - 1, z);
    if (t.kind[below] !== k && (!below || SEE[below])) face(FACES[3], () => 0);
    for (const f of FACES) {
      if (f.n[1]) continue;
      const n = G(x + f.n[0], y, z + f.n[2]);
      if (t.kind[n] === k) continue;
      if (n && !SEE[n]) continue;
      face(f, topY);
    }
  }
  // 🌿 v19 Droopleaf: a thin round leaf on a stem; tilted = drooping down at the front
  pushPad(buf, x, y, z, b) {
    if (!b.tilt) { this.pushBox(buf, x, y, z, [0.03, 0.84, 0.03, 0.97, 0.94, 0.97], b.tiles[0]); this.pushCross(buf, x, y, z, b.tiles[1]); return; }
    this.pushCross(buf, x, y, z, b.tiles[1]);
    const [u0, v0, u1, v1] = tileUV(b.tiles[0]);
    const ox = x - this._ox, oy = y - this._oy, oz = z - this._oz;
    const P = [[0.03, 0.9, 0.03], [0.97, 0.9, 0.03], [0.97, 0.38, 0.97], [0.03, 0.38, 0.97]], uv = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
    for (const back of [false, true]) {
      const base = buf.pos.length / 3;
      for (let i = 0; i < 4; i++) { buf.pos.push(ox + P[i][0], oy + P[i][1], oz + P[i][2]); buf.nor.push(0, 1, 0); buf.uv.push(uv[i][0], uv[i][1]); buf.col.push(0.85, 0.85, 0.85); }
      if (back) buf.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); else buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  pushRail(buf, x, y, z, b, G) {
    const isR = (n) => !!BLOCK_BY_NUM[n]?.rail, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let up = -1; const has = [false, false, false, false];
    D.forEach(([dx, dz], d) => { if (isR(G(x + dx, y, z + dz)) || isR(G(x + dx, y - 1, z + dz))) has[d] = true; else if (isR(G(x + dx, y + 1, z + dz))) { has[d] = true; if (up < 0) up = d; } });
    let tile = b.tiles[0], r = 0;
    if (up >= 0) r = up % 2;
    else if ((has[1] || has[3]) && !(has[0] || has[2])) r = 1;
    else if (has[2] && has[1] && !has[0] && !has[3]) { tile = b.tiles[1]; r = 0; }
    else if (has[2] && has[3] && !has[0] && !has[1]) { tile = b.tiles[1]; r = 1; }
    else if (has[0] && has[3] && !has[2] && !has[1]) { tile = b.tiles[1]; r = 2; }
    else if (has[0] && has[1] && !has[2] && !has[3]) { tile = b.tiles[1]; r = 3; }
    const [u0, v0, u1, v1] = tileUV(tile);
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const C = [[0, 1], [1, 1], [1, 0], [0, 0]]; // SW SE NE NW
    const side = [[2, 3], [1, 2], [0, 1], [0, 3]]; // corners on the N / E / S / W edge
    const hi = up >= 0 ? side[up] : [];
    const ox = x - this._ox, oy = y - this._oy, oz = z - this._oz;
    for (const back of [false, true]) {
      const base = buf.pos.length / 3;
      for (let i = 0; i < 4; i++) { buf.pos.push(ox + C[i][0], oy + 0.03 + (hi.includes(i) ? 1 : 0), oz + C[i][1]); buf.nor.push(0, 1, 0); const uv = uvs[(i + r) % 4]; buf.uv.push(uv[0], uv[1]); buf.col.push(1, 1, 1); }
      if (back) buf.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); else buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  pushFence(buf, x, y, z, b, G) {
    const t = b.tiles[0];
    this.pushBox(buf, x, y, z, b.barbed ? [0.4, 0, 0.4, 0.6, 1, 0.6] : [0.375, 0, 0.375, 0.625, 1, 0.625], b.barbed ? b.tiles[1] : t);
    const joins = (n) => n && (BLOCK_BY_NUM[n]?.fence || OPQ[n]);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!joins(G(x + dx, y, z + dz))) continue;
      for (const [y0, y1] of b.barbed ? [[0.25, 0.32], [0.55, 0.62], [0.85, 0.92]] : [[0.38, 0.5], [0.75, 0.87]]) {
        const a = dx ? [dx > 0 ? 0.625 : 0, y0, 0.4375, dx > 0 ? 1 : 0.375, y1, 0.5625] : [0.4375, y0, dz > 0 ? 0.625 : 0, 0.5625, y1, dz > 0 ? 1 : 0.375];
        this.pushBox(buf, x, y, z, a, b.barbed ? 'anvilTop' : t); // barbed: thin metal wire strands
        if (b.barbed) for (let q = 0.15; q < 0.95; q += 0.25) { const c = dx ? [dx > 0 ? 0.6 + q * 0.4 - 0.02 : q * 0.4 - 0.02, y0 - 0.04, 0.42, dx > 0 ? 0.6 + q * 0.4 + 0.02 : q * 0.4 + 0.02, y1 + 0.04, 0.58] : [0.42, y0 - 0.04, dz > 0 ? 0.6 + q * 0.4 - 0.02 : q * 0.4 - 0.02, 0.58, y1 + 0.04, dz > 0 ? 0.6 + q * 0.4 + 0.02 : q * 0.4 + 0.02]; this.pushBox(buf, x, y, z, c, 'anvilTop'); } // the barbs
      }
    }
  }
  // two crossed flat pictures (saplings)
  pushCross(buf, x, y, z, tileName) {
    x -= this._ox || 0; y -= this._oy || 0; z -= this._oz || 0;
    const [u0, v0, u1, v1] = tileUV(tileName);
    const q = [
      [[0.15, 0, 0.15], [0.85, 0, 0.85], [0.85, 0.9, 0.85], [0.15, 0.9, 0.15]],
      [[0.85, 0, 0.15], [0.15, 0, 0.85], [0.15, 0.9, 0.85], [0.85, 0.9, 0.15]],
    ];
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const c of q) for (const back of [false, true]) {
      const base = buf.pos.length / 3;
      for (let i = 0; i < 4; i++) { buf.pos.push(x + c[i][0], y + c[i][1], z + c[i][2]); buf.nor.push(0, 1, 0); buf.uv.push(...uvs[i]); buf.col.push(0.92, 0.92, 0.92); }
      if (back) buf.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); else buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  newBuf() { return { pos: [], nor: [], uv: [], col: [], idx: [] }; }
  // a block with solid opaque blocks on all 6 sides can't be seen
  buried(x, y, z) { return this.opaqueAt(x + 1, y, z) && this.opaqueAt(x - 1, y, z) && this.opaqueAt(x, y + 1, z) && this.opaqueAt(x, y - 1, z) && this.opaqueAt(x, y, z + 1) && this.opaqueAt(x, y, z - 1); }
  // 🪜 stairs: a bottom slab + a half-high step at the back (the front faces where you placed it from)
  pushBox(buf, x, y, z, a, tileName) {
    x -= this._ox || 0; y -= this._oy || 0; z -= this._oz || 0;
    const [x0, y0, z0, x1, y1, z1] = a;
    const [u0, v0, u1, v1] = tileUV(tileName);
    const faces = [
      [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 0.8], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 0.8],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 1], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.55],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0.9], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0.7],
    ];
    for (const [n, c, s] of faces) {
      const base = buf.pos.length / 3;
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (let i = 0; i < 4; i++) { buf.pos.push(x + c[i][0], y + c[i][1], z + c[i][2]); buf.nor.push(...n); buf.uv.push(...uvs[i]); buf.col.push(s, s, s); }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  pushStairs(buf, x, y, z, tileName, d) {
    this.pushBox(buf, x, y, z, [0, 0, 0, 1, 0.5, 1], tileName);
    const back = [[0, 0.5, 0, 1, 1, 0.5], [0, 0.5, 0, 0.5, 1, 1], [0, 0.5, 0.5, 1, 1, 1], [0.5, 0.5, 0, 1, 1, 1]][d]; // front +z → step at -z, etc.
    this.pushBox(buf, x, y, z, back, tileName);
  }

  pushFace(buf, x, y, z, f, tileName, noAO, low) {
    const [u0, v0, u1, v1] = tileUV(tileName);
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const base = buf.pos.length / 3;
    const ao = [];
    for (let i = 0; i < 4; i++) {
      const c = f.c[i];
      buf.pos.push(x - this._ox + c[0], y - this._oy + (low ? c[1] * low : c[1]), z - this._oz + c[2]); // low = a short block (beds)
      buf.nor.push(f.n[0], f.n[1], f.n[2]);
      buf.uv.push(uvs[i][0], uvs[i][1]);
      let a = 1;
      if (!noAO) {
        // ambient occlusion: look at the 3 blocks around this corner, in front of the face
        const ox = x + f.n[0], oy = y + f.n[1], oz = z + f.n[2];
        const d = [c[0] * 2 - 1, c[1] * 2 - 1, c[2] * 2 - 1];
        const axes = [0, 1, 2].filter((ax) => f.n[ax] === 0);
        const p1 = [ox, oy, oz], p2 = [ox, oy, oz], p3 = [ox, oy, oz];
        p1[axes[0]] += d[axes[0]] > 0 ? 1 : -1;
        p2[axes[1]] += d[axes[1]] > 0 ? 1 : -1;
        p3[axes[0]] += d[axes[0]] > 0 ? 1 : -1;
        p3[axes[1]] += d[axes[1]] > 0 ? 1 : -1;
        const og = this._og;
        const s1 = og(p1[0], p1[1], p1[2]) ? 1 : 0, s2 = og(p2[0], p2[1], p2[2]) ? 1 : 0, s3 = og(p3[0], p3[1], p3[2]) ? 1 : 0;
        const occ = s1 && s2 ? 3 : s1 + s2 + s3;
        a = 1 - occ * 0.17;
      }
      ao.push(a);
      const s = f.s * a;
      buf.col.push(s, s, s);
    }
    if (ao[0] + ao[2] < ao[1] + ao[3]) buf.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Voxel raycast (Amanatides & Woo). Returns hit block + face normal.
  raycast(o, d, maxDist, skipTorch = false) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = sx ? Math.abs(1 / d.x) : Infinity, tdy = sy ? Math.abs(1 / d.y) : Infinity, tdz = sz ? Math.abs(1 / d.z) : Infinity;
    let tmx = sx ? (sx > 0 ? x + 1 - o.x : o.x - x) * tdx : Infinity;
    let tmy = sy ? (sy > 0 ? y + 1 - o.y : o.y - y) * tdy : Infinity;
    let tmz = sz ? (sz > 0 ? z + 1 - o.z : o.z - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 256 && t <= maxDist; i++) {
      const n = this.get(x, y, z);
      if (n && !(skipTorch && BLOCK_BY_NUM[n].torch) && (!BLOCK_BY_NUM[n].noCollide || (BLOCK_BY_NUM[n].cross && !skipTorch))) return { x, y, z, nx, ny, nz, num: n, dist: t }; // v20: grass / flowers can be hit (not by bullets / line of sight)
      if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  // Does an AABB (feet-centre pos, half width w, height h) overlap any solid block?
  boxHits(px, py, pz, w, h) {
    // 🏘️ v20: fences count as 1.5 high, so you (and animals in a pen) can't just hop over them
    for (let x = Math.floor(px - w); x <= Math.floor(px + w - 1e-6); x++) for (let z = Math.floor(pz - w); z <= Math.floor(pz + w - 1e-6); z++) {
      const yb = Math.floor(py) - 1, n = this.get(x, yb, z);
      if (n && BLOCK_BY_NUM[n].fence && py < yb + 1.5 - 1e-6) return true;
    }
    for (let x = Math.floor(px - w); x <= Math.floor(px + w - 1e-6); x++)
      for (let y = Math.floor(py); y <= Math.floor(py + h - 1e-6); y++)
        for (let z = Math.floor(pz - w); z <= Math.floor(pz + w - 1e-6); z++) {
          const n = this.get(x, y, z);
          if (!n) continue;
          const b = BLOCK_BY_NUM[n];
          if (b.noCollide || b.torch || b.passable) continue;
          if (b.stairs) { if (py >= y + 1 - 1e-6) continue; if (py >= y + 0.5 - 1e-6 && !this._stairBackHit(x, y, z, px, pz, w)) continue; return true; } /* 🪜 v38: stairs = slab + full-height back half (was only a half slab → the next stair up was a full 1-block step = stuck) */
          if (b.low && py >= y + b.low - 1e-6) continue; // standing on top of a slab / stair / bed
          return true;
        }
    return false;
  }
  // 🪜 v38: does a box (px, pz, half-width w) overlap the tall back half of the stairs at (x, y, z)? (same quadrants as pushStairs)
  _stairBackHit(x, y, z, px, pz, w) {
    const d = this.facing.get(enc(x | 0, y | 0, z | 0)) ?? 0;
    const r = [[0, 0, 1, 0.5], [0, 0, 0.5, 1], [0, 0.5, 1, 1], [0.5, 0, 1, 1]][d]; /* x0, z0, x1, z1 inside the block */
    return px + w > x + r[0] + 1e-6 && px - w < x + r[2] - 1e-6 && pz + w > z + r[1] + 1e-6 && pz - w < z + r[3] - 1e-6;
  }
  // the top of whatever you'd land on (slabs are half a block)
  landTop(px, py, pz, w) {
    let top = Math.floor(py) + 1, found = false;
    const y = Math.floor(py);
    for (let x = Math.floor(px - w); x <= Math.floor(px + w - 1e-6); x++)
      for (let z = Math.floor(pz - w); z <= Math.floor(pz + w - 1e-6); z++) {
        const n = this.get(x, y, z);
        if (!n) continue;
        const b = BLOCK_BY_NUM[n];
        if (b.noCollide || b.torch || b.passable) continue;
        const t = y + (b.fence ? 1.5 : b.stairs ? (this._stairBackHit(x, y, z, px, pz, w) ? 1 : 0.5) : b.low || 1);
        if (!found || t > top) { top = t; found = true; }
      }
    for (let x = Math.floor(px - w); x <= Math.floor(px + w - 1e-6); x++) for (let z = Math.floor(pz - w); z <= Math.floor(pz + w - 1e-6); z++) { const n = this.get(x, y - 1, z); if (n && BLOCK_BY_NUM[n].fence && (!found || y + 0.5 > top)) { top = y + 0.5; found = true; } } // standing on a fence post
    return top;
  }

  // Move a box by (dx,dy,dz) with collisions. Returns { onGround, hitX, hitZ }.
  moveBox(pos, vel, dt, w, h, stepUp = 0) {
    const res = { onGround: false, hitX: false, hitZ: false, hitY: false };
    const steps = Math.ceil(Math.max(Math.abs(vel.x), Math.abs(vel.y), Math.abs(vel.z)) * dt / 0.4) || 1;
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      // Y
      let ny = pos.y + vel.y * sdt;
      if (this.boxHits(pos.x, ny, pos.z, w, h)) {
        if (vel.y < 0) { ny = this.landTop(pos.x, ny, pos.z, w); res.onGround = true; } else ny = Math.ceil(ny + h) - h - 1;
        if (this.boxHits(pos.x, ny, pos.z, w, h)) ny = pos.y;
        vel.y = 0; res.hitY = true;
      }
      pos.y = ny;
      for (const ax of ['x', 'z']) {
        const v = vel[ax] * sdt;
        if (!v) continue;
        const np = pos[ax] + v;
        const tx = ax === 'x' ? np : pos.x, tz = ax === 'z' ? np : pos.z;
        if (!this.boxHits(tx, pos.y, tz, w, h)) pos[ax] = np;
        else if (stepUp && this._grounded(pos, w) && !this.boxHits(tx, pos.y + stepUp, tz, w, h)) {
          pos[ax] = np; pos.y += stepUp;
        } else { if (ax === 'x') res.hitX = true; else res.hitZ = true; }
      }
    }
    if (!res.onGround && vel.y <= 0 && this.boxHits(pos.x, pos.y - 0.02, pos.z, w, 0.02)) res.onGround = true;
    return res;
  }
  _grounded(pos, w) { return this.boxHits(pos.x, pos.y - 0.05, pos.z, w, 0.05); }

  // Highest solid block top at column (x,z) below y. Returns y of top surface or null.
  groundBelow(x, y, z) {
    const bx = Math.floor(x), bz = Math.floor(z);
    for (let yy = Math.floor(y); yy > -64; yy--) if (this.solid(bx, yy, bz)) return yy + 1;
    return null;
  }

  // Line of sight between two points (blocks only)
  clearLine(a, b) {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    if (len < 0.01) return true;
    d.divideScalar(len);
    const hit = this.raycast(a, d, len, true);
    return !hit || hit.dist >= len - 0.3;
  }

  isReinforced(x, y, z) { return this.reinf.has(enc(x | 0, y | 0, z | 0)); }
  setReinforced(x, y, z, on) { const k = enc(x | 0, y | 0, z | 0); if (on) this.reinf.add(k); else this.reinf.delete(k); this.markDirty(Math.floor(x / CS), Math.floor(y / CS), Math.floor(z / CS)); }
  serializeReinf() { return [...this.reinf]; }
  /* 🔩 v47: did a player / helper put this block here? (Wild World: it's in the saved changes; One Block: every block is built) */
  isPlaced(x, y, z) { const n = this.get(x, y, z); if (!n || !this.cols) return !!n; const d = this.diff.get(colKey(x >> 4, z >> 4)); return !!d && d[((y << 4) + (z & 15)) * 16 + (x & 15)] === n; }
  loadReinf(a) { for (const k of a || []) { const [x, y, z] = dec(k); this.setReinforced(x, y, z, true); } }
  setFacing(x, y, z, d) {
    const k = enc(x | 0, y | 0, z | 0);
    this.facing.set(k, d);
    const tg = this.torches.get(k); if (tg && tg.userData.flame) this.poseTorch(tg, d);
    this.markDirty(Math.floor(x / CS), Math.floor(y / CS), Math.floor(z / CS));
  }
  serializeFacing() { const out = []; for (const [k, d] of this.facing) out.push(k, d); return out; }
  loadFacing(arr) { for (let i = 0; i < (arr || []).length; i += 2) { const [x, y, z] = dec(arr[i]); this.setFacing(x, y, z, arr[i + 1]); } }
  serialize() {
    // "x,y,z,n;..." packed as numbers
    const out = [];
    for (const [k, n] of this.blocks) out.push(k, n);
    return out;
  }
  load(arr) {
    for (let i = 0; i < arr.length; i += 2) {
      const [x, y, z] = dec(arr[i]);
      this.set(x, y, z, arr[i + 1]);
    }
  }
  forEach(fn) {
    if (this.cols) { for (const c of this.cols.values()) for (let i = 0; i < c.data.length; i++) if (c.data[i]) fn(c.cx * 16 + (i & 15), i >> 8, c.cz * 16 + ((i >> 4) & 15), c.data[i]); return; }
    for (const [k, n] of this.blocks) { const [x, y, z] = dec(k); fn(x, y, z, n); }
  }
}
