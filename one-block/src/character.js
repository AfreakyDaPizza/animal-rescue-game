// 🧍 Our own blocky hero ("Pip", a hooded survivor with a head-lamp) + pixel tools made from item pixel art.
import * as THREE from 'three';
import { itemPixels, tileUV } from './textures.js';
import { ITEMS } from './data/items.js';
import { BLOCKS } from './data/blocks.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const px = (ctx, x, y, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

function headMats(jacket) {
  const skin = '#e8b48a', skinD = '#c98f66';
  const face = canvasTex(8, 8, (c) => {
    px(c, 0, 0, jacket, 8, 8);
    px(c, 1, 2, skin, 6, 6);
    px(c, 1, 2, skinD, 6, 1);
    px(c, 2, 4, '#ffffff'); px(c, 5, 4, '#ffffff');
    px(c, 2, 4, '#1b1b2a'); px(c, 5, 4, '#1b1b2a');
    px(c, 3, 4, '#ffffff'); px(c, 4, 4, '#ffffff');
    px(c, 2, 4, '#203040'); px(c, 5, 4, '#203040');
    px(c, 3, 6, '#9a5a40', 2, 1);
    px(c, 3, 0, '#ffe680', 2, 1); // head lamp
    px(c, 2, 1, '#333', 4, 1);
  });
  const side = canvasTex(8, 8, (c) => { px(c, 0, 0, jacket, 8, 8); px(c, 0, 1, '#333', 8, 1); px(c, 5, 3, skin, 3, 5); px(c, 0, 7, 'rgba(0,0,0,0.25)', 8, 1); });
  const back = canvasTex(8, 8, (c) => { px(c, 0, 0, jacket, 8, 8); px(c, 0, 1, '#333', 8, 1); px(c, 3, 3, 'rgba(0,0,0,0.2)', 2, 4); });
  const top = canvasTex(8, 8, (c) => { px(c, 0, 0, jacket, 8, 8); px(c, 3, 0, '#333', 2, 8); });
  const L = (map) => new THREE.MeshLambertMaterial({ map });
  return [L(side), L(side), L(top), L(top), L(face), L(back)];
}
function bodyMats(jacket) {
  const front = canvasTex(8, 12, (c) => {
    px(c, 0, 0, jacket, 8, 12);
    px(c, 3, 0, '#e0e0e0', 2, 12); // zipper
    px(c, 3, 0, '#9a9a9a', 1, 12);
    px(c, 0, 9, '#3a2a1a', 8, 1); // belt
    px(c, 3, 9, '#d4a83a', 2, 1);
    px(c, 1, 5, 'rgba(0,0,0,0.25)', 2, 2); px(c, 5, 5, 'rgba(0,0,0,0.25)', 2, 2); // pockets
    px(c, 0, 10, '#3d4a5c', 8, 2);
  });
  const back = canvasTex(8, 12, (c) => {
    px(c, 0, 0, jacket, 8, 12);
    px(c, 1, 1, '#6b4a2f', 6, 7); px(c, 1, 1, '#7d5a3a', 6, 1); px(c, 2, 4, '#5a3d24', 4, 1); // backpack
    px(c, 0, 9, '#3a2a1a', 8, 1); px(c, 0, 10, '#3d4a5c', 8, 2);
  });
  const side = canvasTex(4, 12, (c) => { px(c, 0, 0, jacket, 4, 12); px(c, 3, 1, '#6b4a2f', 1, 7); px(c, 0, 9, '#3a2a1a', 4, 1); px(c, 0, 10, '#3d4a5c', 4, 2); });
  const L = (map) => new THREE.MeshLambertMaterial({ map });
  const flat = new THREE.MeshLambertMaterial({ color: jacket });
  return [L(side), L(side), flat, flat, L(front), L(back)];
}
function limbMat(top, bottom, split = 0.75) {
  const t = canvasTex(4, 12, (c) => { px(c, 0, 0, top, 4, 12); px(c, 0, Math.round(12 * split), bottom, 4, 12); px(c, 0, Math.round(12 * split) - 1, 'rgba(0,0,0,0.25)', 4, 1); });
  return new THREE.MeshLambertMaterial({ map: t });
}

// armour materials (one per kind, shared): our own little plate texture
const ARMOUR_COLORS = { padded: ['#a08a5e', '#7d6a45', '#c4ad7e'], plate: ['#aab3bd', '#78818b', '#dfe5ea'], gilded: ['#e0b84a', '#a8842a', '#fff0a0'], glimmer: ['#7fe6ff', '#3ab0d0', '#e0fbff'], duskforge: ['#9a5a8e', '#5a2e54', '#e0a8d8'], riot: ['#2b3650', '#1a2236', '#4f6185'] };
export { ARMOUR_COLORS };
const armourMats = {};
function armourMat(tier) {
  if (armourMats[tier]) return armourMats[tier];
  const [c, d, l] = ARMOUR_COLORS[tier] || ARMOUR_COLORS.plate;
  const t = canvasTex(8, 8, (x) => {
    px(x, 0, 0, c, 8, 8);
    px(x, 0, 7, d, 8, 1); px(x, 7, 0, d, 1, 8);
    px(x, 0, 0, l, 8, 1); px(x, 0, 0, l, 1, 8);
    px(x, 2, 2, d, 1, 1); px(x, 5, 5, d, 1, 1);
    if (tier === 'padded') { px(x, 0, 3, d, 8, 1); px(x, 3, 0, d, 1, 8); }
  });
  return (armourMats[tier] = new THREE.MeshLambertMaterial({ map: t }));
}

// Build the hero. Units: 1 = 1 block. Total height 1.8.
export function buildCharacter(jacket = '#d9822b') {
  const g = new THREE.Group();
  const skin = '#e8b48a';
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMats(jacket));
  head.position.y = 1.55;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.26), bodyMats(jacket));
  body.position.y = 1.0;
  const mkLimb = (mat, x, y, w = 0.24) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, 0.24), mat);
    m.position.y = -0.33;
    pivot.add(m);
    g.add(pivot);
    return pivot;
  };
  const armMat = limbMat(jacket, skin, 0.8);
  const legMat = limbMat('#3d4a5c', '#2a2320', 0.8);
  const armL = mkLimb(armMat, -0.37, 1.34);
  const armR = mkLimb(armMat, 0.37, 1.34);
  const legL = mkLimb(legMat, -0.125, 0.66);
  const legR = mkLimb(legMat, 0.125, 0.66);
  // head-lamp glow
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: 0xffe680 }));
  lamp.position.set(0, 1.74, 0.26);
  g.add(head, body, lamp);
  const hand = new THREE.Group();
  hand.position.set(0, -0.62, 0.05);
  armR.add(hand);
  const handL = new THREE.Group();
  handL.position.set(0, -0.62, 0.05);
  armL.add(handL);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  let walk = 0;
  // 🛡️ armour pieces: slightly bigger boxes over the body parts, tinted by kind
  const worn = { head: [], chest: [], legs: [], feet: [] };
  const wear = (slot, parent, w, hgt, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); worn[slot].push(m); };
  let offhandObj = null;
  return {
    group: g, head, body, armL, armR, legL, legR, hand, handL,
    // armor = { head, chest, legs, feet } with stacks like { id: 'plateHelmet' } (or null)
    setArmour(armor = {}) {
      for (const slot of Object.keys(worn)) { for (const m of worn[slot]) m.removeFromParent(); worn[slot] = []; }
      for (const slot of Object.keys(worn)) {
        const id = armor[slot]?.id;
        const tier = id && ITEMS[id]?.armour;
        if (!tier) continue;
        const mat = armourMat(tier);
        if (slot === 'head') { wear(slot, head, 0.56, 0.2, 0.56, 0, 0.2, 0, mat); wear(slot, head, 0.56, 0.3, 0.08, 0, 0.02, -0.25, mat); wear(slot, head, 0.08, 0.3, 0.5, 0.26, 0.02, 0, mat); wear(slot, head, 0.08, 0.3, 0.5, -0.26, 0.02, 0, mat); }
        if (slot === 'chest') { wear(slot, body, 0.56, 0.6, 0.32, 0, 0.06, 0, mat); wear(slot, armL, 0.29, 0.26, 0.29, 0, -0.1, 0, mat); wear(slot, armR, 0.29, 0.26, 0.29, 0, -0.1, 0, mat); }
        if (slot === 'legs') { wear(slot, legL, 0.28, 0.42, 0.28, 0, -0.2, 0, mat); wear(slot, legR, 0.28, 0.42, 0.28, 0, -0.2, 0, mat); }
        if (slot === 'feet') { wear(slot, legL, 0.29, 0.2, 0.32, 0, -0.6, 0.02, mat); wear(slot, legR, 0.29, 0.2, 0.32, 0, -0.6, 0.02, mat); }
      }
    },
    // a small item in the LEFT hand (off-hand slot)
    setOffhand(id) {
      if (offhandObj) offhandObj.removeFromParent();
      offhandObj = null;
      if (!id || !ITEMS[id]) return;
      offhandObj = buildHeldItem(id);
      if (!offhandObj) return;
      offhandObj.rotation.set(-Math.PI / 2, 0, 0);
      offhandObj.scale.setScalar(ITEMS[id].gun ? 1 : 0.9);
      handL.add(offhandObj);
    },
    update(dt, speed, swing = 0, aiming = false) {
      walk += dt * speed * 2.2;
      const a = Math.sin(walk) * Math.min(1, speed / 4) * 0.8;
      legL.rotation.x = a; legR.rotation.x = -a;
      armL.rotation.x = -a * 0.8;
      armR.rotation.x = aiming ? -1.45 : a * 0.8 - swing * 1.6;
      armR.rotation.z = aiming ? 0.15 : 0;
    },
  };
}

// ---------- 🛠️ pixel item meshes (extruded 16x16 pixel art) ----------
const pixelCache = {};
export function buildPixelItem(id, size = 0.5) {
  const key = id + '|' + size;
  if (pixelCache[key]) return new THREE.Mesh(pixelCache[key], pixelMat());
  const pxs = itemPixels(id);
  const pos = [], col = [], nor = [], idx = [];
  const s = size / 16, d = s * 1.1;
  const c = new THREE.Color();
  const face = (verts, n, shade) => {
    const b = pos.length / 3;
    for (const v of verts) { pos.push(...v); nor.push(...n); col.push(c.r * shade, c.g * shade, c.b * shade); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const filled = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && !!pxs[y][x];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (!pxs[y][x]) continue;
      c.set(pxs[y][x]);
      const x0 = (x - 8) * s, x1 = x0 + s, y1 = (8 - y) * s, y0 = y1 - s, z0 = -d / 2, z1 = d / 2;
      face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], 1);
      face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], 0.8);
      if (!filled(x - 1, y)) face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], 0.7);
      if (!filled(x + 1, y)) face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], 0.7);
      if (!filled(x, y - 1)) face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], 0.9);
      if (!filled(x, y + 1)) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 0.6);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  pixelCache[key] = geo;
  return new THREE.Mesh(geo, pixelMat());
}
let _pm = null;
const pixelMat = () => (_pm ||= new THREE.MeshLambertMaterial({ vertexColors: true }));

// a small textured cube for holding blocks
let atlasMat = null;
export function setHeldAtlas(atlas) { atlasMat = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 }); }
export function buildHeldBlock(blockId, size = 0.3) {
  const b = BLOCKS[blockId];
  const geo = new THREE.BoxGeometry(size, size, size);
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const order = [1, 1, 0, 2, 3, 1]; // +z shows the front (workstations)
  for (let f = 0; f < 6; f++) {
    const [u0, v0, u1, v1] = tileUV(b.tiles[order[f]] || b.tiles[order[f] === 3 ? 1 : 0] || b.tiles[0]);
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
    }
  }
  return new THREE.Mesh(geo, atlasMat);
}

export function buildHeldItem(id) {
  const it = ITEMS[id];
  if (!it) return null;
  if (it.block && !BLOCKS[it.block].torch && !BLOCKS[it.block].cross) return buildHeldBlock(it.block);
  if (it.block) return buildPixelItem(id, 0.45);
  return buildPixelItem(id, 0.5);
}
