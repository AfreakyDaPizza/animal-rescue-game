// 🧱 Voxel world: block storage, chunk meshes (one merged mesh per 16³ chunk), raycast, collision.
import * as THREE from 'three';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { tileUV } from './textures.js';

const CS = 16;
const enc = (x, y, z) => ((x + 512) * 1024 + (z + 512)) * 512 + (y + 128);
const dec = (k) => {
  const y = (k % 512) - 128;
  const r = Math.floor(k / 512);
  const z = (r % 1024) - 512;
  const x = Math.floor(r / 1024) - 512;
  return [x, y, z];
};
const ckey = (cx, cy, cz) => `${cx},${cy},${cz}`;
const colKey = (cx, cz) => cx * 4096 + cz; // 🌍 Wild World column key (|cx|,|cz| < 2048)

// face: dir, 4 corners (unit cube), uv order
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], t: 1, s: 0.8, d: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], t: 1, s: 0.8, d: 3 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], t: 0, s: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], t: 2, s: 0.55 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], t: 1, s: 0.9, d: 0 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], t: 1, s: 0.7, d: 2 },
];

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
    this.cols.set(k, { data, cx, cz });
    for (const i of torches) { const x = cx * 16 + (i & 15), z = cz * 16 + ((i >> 4) & 15), y = i >> 8; this.addTorch(x, y, z, enc(x, y, z)); }
    for (let cy = 0; cy < this.colH / CS; cy++) {
      this.chunk(cx, cy, cz).dirty = true;
      this.markDirty(cx - 1, cy, cz); this.markDirty(cx + 1, cy, cz); this.markDirty(cx, cy, cz - 1); this.markDirty(cx, cy, cz + 1);
    }
  }
  unloadColumn(cx, cz) {
    const k = colKey(cx, cz);
    if (!this.cols.has(k)) return;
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
  }
  addTorch(x, y, z, k, lamp = false) {
    const g = new THREE.Group();
    if (lamp) { g.position.set(x + 0.5, y, z + 0.5); g.userData.lamp = true; this.group.add(g); this.torches.set(k, g); return; } // 💡 a glowing block (Gleamrock): a light, no torch model
    g.add(new THREE.Mesh(this.torchGeo, this.torchMat));
    const f = new THREE.Mesh(this.flameGeo, this.flameMat);
    f.position.y = 0.66;
    g.add(f);
    g.position.set(x + 0.5, y, z + 0.5);
    g.userData.flame = f;
    this.group.add(g);
    this.torches.set(k, g);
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
  opaqueAt(x, y, z) {
    const n = this.get(x, y, z);
    if (!n) return false;
    const b = BLOCK_BY_NUM[n];
    return !b.cutout && !b.torch && !b.low;
  }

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

  rebuild(ch) {
    ch.dirty = false;
    for (const m of ch.meshes) { this.group.remove(m); m.geometry.dispose(); }
    ch.meshes = [];
    let cells = null;
    if (this.cols) {
      const c = this.cols.get(colKey(ch.cx, ch.cz));
      if (!c) return;
      cells = [];
      const y0 = ch.cy * CS, x0 = ch.cx * 16, z0 = ch.cz * 16;
      for (let ly = 0; ly < CS; ly++) { const yy = y0 + ly; if (yy >= this.colH) break; for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) { const n = c.data[((yy << 4) + lz) * 16 + lx]; if (n) cells.push(x0 + lx, yy, z0 + lz, n); } }
      if (!cells.length) return;
    } else if (!ch.keys.size) return;
    const bufs = [this.newBuf(), this.newBuf(), this.newBuf(), this.newBuf(), this.newBuf()]; // opaque, cutout, glow, water, plants
    const list = cells ? cells.length / 4 : 0;
    const keyIter = cells ? null : [...ch.keys];
    const total = cells ? list : keyIter.length;
    for (let ii = 0; ii < total; ii++) {
      let x, y, z, num, k;
      if (cells) { x = cells[ii * 4]; y = cells[ii * 4 + 1]; z = cells[ii * 4 + 2]; num = cells[ii * 4 + 3]; k = enc(x, y, z); }
      else { k = keyIter[ii]; num = this.blocks.get(k); [x, y, z] = dec(k); }
      const b = BLOCK_BY_NUM[num];
      if (b.torch) continue;
      if (cells && !b.cutout && !b.water && !b.low && this.buried(x, y, z)) continue; // fully hidden (fast skip for solid rock)
      const isOne = num === B('oneBlock');
      const buf = b.water ? bufs[3] : b.glow ? bufs[2] : b.cutout ? bufs[1] : bufs[0];
      if (b.cross) { this.pushCross(bufs[4], x, y, z, b.tiles[0]); continue; }
      if (this.reinf.size && this.reinf.has(k)) this.pushBox(bufs[1], x, y, z, [-0.004, -0.004, -0.004, 1.004, (b.low || 1) + 0.004, 1.004], 'reinfFrame'); // 🔩 metal edges
      if (b.stairs) { this.pushStairs(buf, x, y, z, b.tiles[0], this.facing.get(k) ?? 0); continue; }
      for (const f of FACES) {
        const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
        const nn = this.get(nx, ny, nz);
        if (nn) {
          const nb = BLOCK_BY_NUM[nn];
          if (!nb.cutout && !nb.torch && !nb.low && !nb.stairs) continue;
          if (b.cutout && nn === num) continue;
          if (b.water && nb.water) continue;
        }
        let tileName = isOne ? this.oneBlockTiles[f.t] || this.oneBlockTiles[0] : b.tiles[f.t] || b.tiles[0];
        if (!isOne && b.tiles[3] && f.t === 1 && f.d === (this.facing.get(k) ?? 0)) tileName = b.tiles[3]; // the front face
        this.pushFace(buf, x, y, z, f, tileName, b.cutout || b.glow || b.water, b.low);
      }
    }
    const mats = [this.matOpaque, this.matCutout, this.matGlow, this.matWater, this.matCross];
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
      m.matrixAutoUpdate = false;
      this.group.add(m);
      ch.meshes.push(m);
    });
  }
  get oneBlockTiles() { return this._obt || ['loam']; }
  setOneBlockLook(tiles) {
    this._obt = tiles;
    if (this.oneBlockPos) { const [x, y, z] = this.oneBlockPos; this.markDirty(Math.floor(x / CS), Math.floor(y / CS), Math.floor(z / CS)); }
  }

  // two crossed flat pictures (saplings)
  pushCross(buf, x, y, z, tileName) {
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
      buf.pos.push(x + c[0], y + (low ? c[1] * low : c[1]), z + c[2]); // low = a short block (beds)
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
        const s1 = this.opaqueAt(...p1) ? 1 : 0, s2 = this.opaqueAt(...p2) ? 1 : 0, s3 = this.opaqueAt(...p3) ? 1 : 0;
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
      if (n && !(skipTorch && BLOCK_BY_NUM[n].torch) && !BLOCK_BY_NUM[n].noCollide) return { x, y, z, nx, ny, nz, num: n, dist: t };
      if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  // Does an AABB (feet-centre pos, half width w, height h) overlap any solid block?
  boxHits(px, py, pz, w, h) {
    for (let x = Math.floor(px - w); x <= Math.floor(px + w - 1e-6); x++)
      for (let y = Math.floor(py); y <= Math.floor(py + h - 1e-6); y++)
        for (let z = Math.floor(pz - w); z <= Math.floor(pz + w - 1e-6); z++) {
          const n = this.get(x, y, z);
          if (!n) continue;
          const b = BLOCK_BY_NUM[n];
          if (b.noCollide || b.torch || b.passable) continue;
          if (b.low && py >= y + b.low - 1e-6) continue; // standing on top of a slab / stair / bed
          return true;
        }
    return false;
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
        const t = y + (b.low || 1);
        if (!found || t > top) { top = t; found = true; }
      }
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
  loadReinf(a) { for (const k of a || []) { const [x, y, z] = dec(k); this.setReinforced(x, y, z, true); } }
  setFacing(x, y, z, d) {
    const k = enc(x | 0, y | 0, z | 0);
    this.facing.set(k, d);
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
