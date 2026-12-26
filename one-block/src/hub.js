// 🏠 The Hub: a spooky-cozy floating island.
// v31 (kid, Issue #41: "the monster cages are soo cramped", "make a shooting range", "put the portals … all sideways",
// "make the class thing better"):
//   north  — 🌀 all 4 portals side by side in ONE row facing the spawn (One Block Easy / Hard, Wild Easy / Hard)
//   west   — 👾 Monster Gallery wing: 8 roomy cages along a red-carpet aisle + a big end cage, name boards + plaques
//   east   — 🎯 Shooting Range wing (range.js does the targets, guns and the score board)
//   south-east — 🧢 Class Stall: a striped shop with mannequins that model the class jackets
//   plaza  — the gem shrine; south-west the little graveyard + dead tree
// Every block is a voxel (the world bakes them into one mesh per chunk), the only extra meshes are the caged monsters,
// the mannequins, sprites and boards — so the bigger Hub costs about the same as the old one.
import * as THREE from 'three';
import { B } from './data/blocks.js';
import { buildMonster } from './monsterModels.js';
import { buildCharacter } from './character.js';
import { MONSTERS } from './data/monsters.js';
import { CLASSES } from './data/balance.js';

export function textSprite(text, color = '#fff', size = 64, bg = 'rgba(10,8,20,0.75)') {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `700 ${size}px Fredoka, Trebuchet MS, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + size;
  c.width = w; c.height = size * 1.6;
  ctx.font = `700 ${size}px Fredoka, Trebuchet MS, sans-serif`;
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(0, 0, w, c.height, size * 0.4); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
  s.scale.set(w / c.height * 0.8, 0.8, 1);
  return s;
}

// a flat board (a plane with a canvas picture) — for name boards and plaques that should NOT turn with the camera
export function boardMesh(w, h, draw, px = 128) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }));
  m.userData.canvas = c;
  return m;
}

const PORTAL_Z = -15;
export const HUB = {
  spawn: [0.5, 1, 6.5],
  // 🌀 v31: one row, left → right: One Block Easy · One Block Hard · Wild Easy · Wild Hard (centres at x + 0.5)
  portals: { easy: [-14, 1, PORTAL_Z], hard: [-5, 1, PORTAL_Z], wildEasy: [4, 1, PORTAL_Z], wildHard: [13, 1, PORTAL_Z] },
  stall: [6, 1, 8], // where you stand to talk to the Class Stall (the counter is at x 8)
  secret: [-20.5, -10.5], // 🤫 the strange button: behind the first monster cage (x, z of the block centre)
  range: { x0: 16, x1: 62, z0: -12, z1: 12 }, // 🎯 the Shooting Range wing (range.js)
  gallery: { x0: -52, x1: -14, z0: -12, z1: 12 },
};

// 👾 the gallery line-up: 4 cages on each side of the aisle + the big one at the end
const GALLERY_N = ['knocker', 'hollowDweller', 'grinToon', 'paleCrawler'];
const GALLERY_S = ['antlerfiend', 'gargoyle', 'toonHound', 'stiltskull'];
const GALLERY_END = 'bloodGiant';
const CAGE_X = [-20, -26, -32, -38]; // cage centres along the aisle

export function buildHub(world, scene) {
  const set = (x, y, z, id) => world.set(x, y, z, B(id));
  const get = (x, y, z) => world.get(x, y, z);
  const extras = [];
  const add = (o) => { scene.add(o); extras.push(o); return o; };
  const statues = []; // the caged monsters (hidden while you're far away on the east side: fewer draw calls)

  // ---- the island: a round middle + a portal terrace (north) + two wings (west gallery, east range) ----
  const R = HUB.range, G = HUB.gallery;
  const inside = (x, z) => Math.hypot(x, z) <= 19.2
    || (x >= -20 && x <= 21 && z >= PORTAL_Z - 5 && z <= PORTAL_Z + 9)
    || (x >= G.x0 && x <= G.x1 && z >= G.z0 - 1 && z <= G.z1 + 1)
    || (x >= R.x0 - 2 && x <= R.x1 && z >= R.z0 - 1 && z <= R.z1 + 1);
  const X0 = -54, X1 = 64, Z0 = -26, Z1 = 22;
  // distance to the edge (for a thick middle that tapers down to a point)
  const W = X1 - X0 + 1, Hh = Z1 - Z0 + 1, dist = new Int16Array(W * Hh).fill(-1);
  const q = [];
  for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    if (!inside(x, z)) continue;
    if (!inside(x + 1, z) || !inside(x - 1, z) || !inside(x, z + 1) || !inside(x, z - 1)) { dist[(x - X0) * Hh + z - Z0] = 0; q.push([x, z]); }
  }
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i], d = dist[(x - X0) * Hh + z - Z0];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, nz = z + b;
      if (nx < X0 || nx > X1 || nz < Z0 || nz > Z1 || !inside(nx, nz)) continue;
      const k = (nx - X0) * Hh + nz - Z0;
      if (dist[k] < 0) { dist[k] = d + 1; q.push([nx, nz]); }
    }
  }
  for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    const d = dist[(x - X0) * Hh + z - Z0];
    if (d < 0) continue;
    set(x, 0, z, d === 0 ? 'stoneBrick' : 'mossyTurf');
    const depth = Math.min(11, Math.floor(d * 0.75)) + 1 + ((x * 7 + z * 13) & 1);
    for (let y = -1; y >= -depth; y--) set(x, y, z, y > -2 ? 'loam' : y < -depth + 2 ? 'deepstone' : 'hubStone');
    if (d === 0 && (x + z) % 3 !== 0) set(x, 1, z, 'cobbleSlab'); // a low stone fence around the edge
  }
  const floor = (x0, x1, z0, z1, f) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) set(x, 0, z, typeof f === 'function' ? f(x, z) : f); };
  function lantern(x, z, h = 3) { for (let y = 1; y < h; y++) set(x, y, z, 'duskLog'); set(x, h, z, 'torch'); }

  // ---- stone plaza + paths (north to the portals, west to the gallery, east to the range, south-east to the stall) ----
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const d = Math.hypot(x, z); if (d <= 7.2) set(x, 0, z, d > 6.3 ? 'cobble' : (x + z) % 2 ? 'stoneBrick' : 'hubStone'); }
    floor(-17, -7, -1, 1, (x, z) => (z === 0 ? 'stoneBrick' : 'cobble'));
  floor(7, 17, -1, 1, (x, z) => (z === 0 ? 'stoneBrick' : 'cobble'));
  floor(4, 6, 6, 10, 'cobble');
  floor(-1, 1, 7, 14, (x) => (x === 0 ? 'stoneBrick' : 'cobble'));
  for (const z of [12]) { lantern(-2, z); lantern(2, z); }
  for (const x of [-11, 11]) { lantern(x, -2); lantern(x, 2); }

  // ---- gem shrine in the middle: stairs up to a glowing gem on a pillar ----
  for (const [x, z, d] of [[0, -1, 0], [1, 0, 3], [0, 1, 2], [-1, 0, 1]]) { set(x, 1, z, 'stoneStairs'); world.setFacing(x, 1, z, d); }
  set(0, 1, 0, 'stoneBrick'); set(0, 2, 0, 'stoneBrick'); set(0, 3, 0, 'hubGem');

  // ---- 🌀 portal terrace: one long row of portals facing the spawn ----
  floor(-19, 14, PORTAL_Z + 2, PORTAL_Z + 7, (x, z) => (z === PORTAL_Z + 2 ? 'cobble' : (x + z) % 2 ? 'stoneBrick' : 'hubStone'));
  floor(-19, 20, PORTAL_Z - 4, PORTAL_Z + 1, 'hubStone');
  for (let x = -19; x <= 20; x++) for (let y = 1; y <= 3; y++) set(x, y, PORTAL_Z - 3, y === 3 ? 'stoneSlab' : 'stoneBrick'); // a low wall behind the row
  for (const x of [-18, 13]) lantern(x, PORTAL_Z + 6);
  for (const [kind, [px, , pz]] of Object.entries(HUB.portals)) {
    const wildP = kind.startsWith('wild');
    const easy = kind === 'easy' || kind === 'wildEasy';
    for (let x = -2; x <= 2; x++) for (let y = 1; y <= 5; y++) {
      const edge = Math.abs(x) === 2 || y === 1 || y === 5;
      set(px + x, y, pz, edge ? (wildP ? (Math.abs(x) === 2 ? 'duskLog' : 'mossyTurf') : 'stoneBrick') : easy ? 'portalEasy' : 'portalHard');
    }
    for (let x = -3; x <= 3; x++) set(px + x, 6, pz, wildP ? 'duskLeaves' : 'stoneSlab');
    set(px - 2, 6, pz, 'glowshroom'); set(px + 2, 6, pz, 'glowshroom');
    for (const s of [-3, 3]) { set(px + s, 1, pz, 'stoneBrick'); set(px + s, 2, pz, 'torch'); }
    // a "welcome mat" path into each portal, green or red edged
    for (let z = pz + 1; z <= pz + 3; z++) { set(px - 1, 0, z, easy ? 'mossyTurf' : 'cinderBrick'); set(px, 0, z, 'stoneBrick'); set(px + 1, 0, z, easy ? 'mossyTurf' : 'cinderBrick'); }
    const col = easy ? 0x4dff9a : 0xff4d4d;
    const L = new THREE.PointLight(col, 2.2, 9, 1.6); L.position.set(px + 0.5, 3, pz + 1.5); add(L);
    // the sign: what it is, then Easy / Hard underneath
    const sign = boardMesh(5.4, 1.8, (g, w, h) => {
      g.fillStyle = 'rgba(12,8,22,0.88)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
      g.lineWidth = 8; g.strokeStyle = easy ? '#4dff9a' : '#ff5a5a'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.font = '700 70px Fredoka, Trebuchet MS, sans-serif'; g.fillText(wildP ? '🌍 WILD WORLD' : '🧱 ONE BLOCK', w / 2, h * 0.36);
      g.fillStyle = easy ? '#7dffad' : '#ff8080'; g.font = '700 64px Fredoka, Trebuchet MS, sans-serif'; g.fillText(easy ? 'EASY' : 'HARD', w / 2, h * 0.73);
    });
    sign.position.set(px + 0.5, 7.7, pz + 0.55);
    add(sign);
  }
  const title = textSprite('ONE BLOCK HORROR but GUNS', '#ffffff', 72, 'rgba(60,10,20,0.8)');
  title.position.set(0.5, 11.2, PORTAL_Z - 2);
  title.scale.multiplyScalar(2.2);
  add(title);

  // ---- 👾 Monster Gallery (west wing) ----
  floor(G.x0 + 1, G.x1, -2, 2, 'stoneBrick');
  for (let x = G.x0 + 1; x <= -16; x++) set(x, 1, 0, 'carpetRed'), set(x, 0, 0, 'stoneBrick'); // a red carpet runner down the aisle
  for (let x = G.x0 + 1; x <= -16; x++) for (const z of [-11, 11]) set(x, 0, z, 'cobble'); // the narrow path behind the cages
  const cage = (cx, side, id, i) => {
    // side -1 = north row (front faces +z), +1 = south row (front faces -z)
    const front = 3 * side, back = 10 * side;
    const zs = side < 0 ? [back, front] : [front, back];
    for (let x = cx - 3; x <= cx + 3; x++) for (let z = Math.min(...zs); z <= Math.max(...zs); z++) {
      const wallX = Math.abs(x - cx) === 3, wallZ = z === back, frontZ = z === front;
      if (!wallX && !wallZ && !frontZ) set(x, 0, z, (x + z) % 3 ? 'deepstone' : 'bonebrick'); // the cage floor
      for (let y = 1; y <= 6; y++) {
        if (wallX || wallZ) set(x, y, z, (wallX && (z === back || z === front)) || y === 6 ? 'stoneBrick' : wallZ ? (y + x) % 4 === 0 ? 'mossyCobble' : 'hubStone' : 'stoneBrick');
        else if (frontZ && (y === 6 || y === 1)) set(x, y, z, y === 6 ? 'stoneBrick' : 'cobbleSlab'); // an open front: a low ledge + a lintel
      }
      if (wallX || wallZ || frontZ) set(x, 7, z, 'stoneSlab'); // a rim on top (the middle stays open to the sky = well lit)
    }
    set(cx, 6, back - side, 'glowshroom'); // a glowing cap high on the back wall
    set(cx - 2, 1, back - side, 'glowshroom'); set(cx + 2, 1, back - side, 'glowshroom');
    // the monster: scaled to fit the cage, turned to face the aisle
    const m = buildMonster(id);
    const s = Math.min(1.15, 4.2 / (m.height || 2));
    m.group.scale.setScalar(s);
    m.group.position.set(cx + 0.5, 1, (front + back) / 2 + 0.5);
    m.group.rotation.y = side < 0 ? 0 : Math.PI;
    brighten(m.group);
    add(m.group); statues.push(m.group);
    extras.push({ gallery: true, update: (dt, t) => m.update(dt, { speed: 0, attack: 0, time: t + i * 1.7, reveal: 1, alert: false }) });
    nameBoard(id, cx + 0.5, 6.5, front + (side < 0 ? 1.02 : -0.02), side < 0 ? 0 : Math.PI, 5);
    // a plaque on a little stone stand in the aisle
    set(cx + 2, 1, front - side * 1, 'stoneBrick');
    plaque(id, cx + 2.5, 2.32, front - side * 1 + 0.5, side < 0 ? 0 : Math.PI);
  };
  // the statues get their own copies of their materials with a soft glow, so they're easy to see in the dusk
  // (copies: the real monsters in a run keep their normal look)
  function brighten(g) {
    g.traverse((o) => {
      if (!o.material) return;
      const one = (mt) => { const c = mt.clone(); if (c.emissive) { const base = c.color || new THREE.Color(1, 1, 1); c.emissive.copy(base).multiplyScalar(0.42).add(mt.emissive); if (c.map && !c.emissiveMap) c.emissiveMap = c.map; } return c; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  }
  function nameBoard(id, x, y, z, ry, w) {
    const b = boardMesh(w, 0.9, (g, cw, ch) => {
      g.fillStyle = '#120c1e'; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = '#c9a6ff'; g.lineWidth = 6; g.strokeRect(6, 6, cw - 12, ch - 12);
      g.fillStyle = '#efe4ff'; g.font = '700 70px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(MONSTERS[id].name, cw / 2, ch / 2 + 3, cw - 40);
    });
    b.position.set(x, y, z); b.rotation.y = ry; add(b);
  }
  function plaque(id, x, y, z, ry) {
    const M = MONSTERS[id];
    const b = boardMesh(1.3, 0.8, (g, w, h) => {
      g.fillStyle = '#d9c89a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#7a6331'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#2a1d0c'; g.textAlign = 'center';
      g.font = '700 22px Fredoka, Trebuchet MS, sans-serif'; g.fillText(M.name, w / 2, 30, w - 20);
      g.font = '15px Trebuchet MS, sans-serif';
      const words = String(M.info || '').split(' '); let line = '', yy = 54;
      for (const wd of words) { if (g.measureText(line + ' ' + wd).width > w - 26) { g.fillText(line, w / 2, yy); line = wd; yy += 18; if (yy > h - 8) break; } else line = (line + ' ' + wd).trim(); }
      if (yy <= h - 8) g.fillText(line, w / 2, yy);
    }, 128);
    b.position.set(x, y, z); b.rotation.set(-0.5, ry, 0, 'YXZ'); add(b);
  }
  GALLERY_N.forEach((id, i) => cage(CAGE_X[i], -1, id, i));
  GALLERY_S.forEach((id, i) => cage(CAGE_X[i], 1, id, i + 4));
  // the big end cage (x -51 … -43, across the aisle)
  {
    const fx = -43, bx = -51;
    for (let x = bx; x <= fx; x++) for (let z = -6; z <= 6; z++) {
      const wall = x === bx || Math.abs(z) === 6, fr = x === fx;
      if (!wall && !fr) set(x, 0, z, (x + z) % 2 ? 'cinderBrick' : 'deepstone');
      for (let y = 1; y <= 9; y++) {
        if (wall) set(x, y, z, y === 9 || Math.abs(z) === 6 && (x === bx || x === fx) ? 'stoneBrick' : (x + y + z) % 5 === 0 ? 'cinderBrick' : 'hubStone');
        else if (fr && (y === 9 || y === 1 || (Math.abs(z) === 3 && y < 9))) set(x, y, z, y === 9 || y > 1 ? 'stoneBrick' : 'cobbleSlab');
      }
      if (wall || fr) set(x, 10, z, 'stoneSlab');
    }
    for (const z of [-4, 4]) { set(bx + 1, 1, z, 'glowshroom'); set(bx + 1, 8, z, 'glowshroom'); }
    const m = buildMonster(GALLERY_END);
    const s = Math.min(1, 7.6 / (m.height || 2));
    m.group.scale.setScalar(s);
    m.group.position.set(-46.5, 1, 0.5);
    m.group.rotation.y = Math.PI / 2;
    brighten(m.group);
    add(m.group); statues.push(m.group);
    extras.push({ gallery: true, update: (dt, t) => m.update(dt, { speed: 0, attack: 0, time: t, reveal: 1, alert: false }) });
    nameBoard(GALLERY_END, fx + 1.02, 9.5, 0.5, Math.PI / 2, 7);
  }
  // arches over the aisle + hanging lights; the entrance arch with its sign
  for (const ax of [-17, -23, -29, -35, -41]) {
    for (let z = -2; z <= 2; z++) set(ax, 7, z, Math.abs(z) === 2 ? 'stoneBrick' : 'stoneSlab');
  }
  for (let y = 1; y <= 8; y++) for (const z of [-3, 3]) set(-15, y, z, 'stoneBrick');
  for (let z = -3; z <= 3; z++) set(-15, 8, z, 'stoneBrick');
  for (let z = -2; z <= 2; z++) set(-15, 9, z, 'stoneSlab');
  set(-15, 7, -2, 'glowshroom'); set(-15, 7, 2, 'glowshroom');
  const galSign = boardMesh(6.4, 1.5, (g, w, h) => {
    g.fillStyle = 'rgba(22,10,34,0.92)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 24); g.fill();
    g.strokeStyle = '#c9a6ff'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#f0e6ff'; g.font = '700 84px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('👾 MONSTER GALLERY', w / 2, h / 2 + 4, w - 40);
  });
  galSign.position.set(-14.45, 10.1, 0.5); galSign.rotation.y = Math.PI / 2; add(galSign);
  for (const [x, z] of [[-23, 0], [-35, 0]]) { const L = new THREE.PointLight(0xd8c0ff, 2.4, 22, 1.4); L.position.set(x + 0.5, 6, z + 0.5); add(L); }
  // 🤫 a strange little button, hidden behind the first monster cage (on the narrow path behind the north row)
  set(Math.floor(HUB.secret[0]), 1, Math.floor(HUB.secret[1]), 'hubButton');

  // ---- 🧢 Class Stall (south-east): a striped shop, a long counter, mannequins wearing class jackets ----
  {
    const x0 = 7, x1 = 12, z0 = 4, z1 = 12, zc = 8;
    floor(x0, x1, z0, z1, 'hubPlanks');
    for (let z = z0; z <= z1; z++) set(x0, 1, z, z === zc ? 'workbench' : 'palePlanks'); // the counter (faces the plaza)
    for (let z = z0; z <= z1; z++) for (let y = 1; y <= 4; y++) set(x1, y, z, y === 4 ? 'duskPlanks' : z % 2 ? 'duskPlanks' : 'bookshelf'); // back wall
    for (let x = x0 + 1; x <= x1; x++) for (const z of [z0, z1]) for (let y = 1; y <= 4; y++) set(x, y, z, 'duskPlanks'); // side walls
    for (const z of [z0, z1]) for (let y = 2; y <= 4; y++) set(x0, y, z, 'duskLog'); // front posts
    for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = z0 - 1; z <= z1 + 1; z++) set(x, 5, z, (z - z0 + 9) % 2 ? 'brick' : 'palePlanks'); // red + white striped roof
    for (let z = z0 - 1; z <= z1 + 1; z++) set(x0 - 1, 4, z, (z - z0 + 9) % 2 ? 'brick' : 'palePlanks'); // a striped awning edge
    for (let z = z0 + 1; z <= z1 - 1; z++) set(x0 + 3, 1, z, 'stoneSlab'); // a low stand for the mannequins
    set(x1 - 1, 4, z0 + 1, 'glowshroom'); set(x1 - 1, 4, z1 - 1, 'glowshroom');
    for (const z of [z0 - 1, z1 + 1]) lantern(x0 - 2, z);
    // mannequins: 4 characters behind the counter; each one keeps changing between its own few class jackets
    const mans = [0, 1, 2, 3].map((i) => {
      const holder = new THREE.Group();
      holder.position.set(x0 + 3.5, 1.5, z0 + 1.5 + i * 2);
      holder.scale.setScalar(1.15);
      add(holder);
      return { holder, i, list: CLASSES.filter((_, j) => j % 4 === i), cache: {}, shown: -1 };
    });
    const dress = (m, step) => {
      const k = step % m.list.length;
      if (k === m.shown) return;
      m.shown = k;
      const c = m.list[k];
      const g = (m.cache[c.id] ||= buildCharacter(c.color).group);
      m.holder.clear(); m.holder.add(g);
    };
    for (const m of mans) dress(m, 0);
    const sign = boardMesh(5.6, 1.4, (g, w, h) => {
      g.fillStyle = '#2a1846'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 22); g.fill();
      g.strokeStyle = '#ffd54a'; g.lineWidth = 8; g.stroke();
      g.fillStyle = '#ffe08a'; g.font = '700 78px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🧢 CLASS STALL', w / 2, h / 2 + 4, w - 30);
    });
    sign.position.set(x0 - 1.1, 6.75, zc + 0.5); sign.rotation.y = -Math.PI / 2; add(sign);
    const stallL = new THREE.PointLight(0xffd090, 3.2, 12, 1.4); stallL.position.set(x0 + 0.5, 4.2, zc + 0.5); add(stallL);
    let tt = 0;
    extras.push({ update: (dt) => {
      tt += dt;
      const step = Math.floor(tt / 3);
      for (const m of mans) { dress(m, step + m.i); m.holder.rotation.y = -Math.PI / 2 + Math.sin(tt * 0.6 + m.i) * 0.5; }
    } });
  }

  // ---- 🎯 Shooting Range wing (blocks only; range.js adds targets, the board and the guns) ----
  {
    const { x0, x1, z0, z1 } = R;
    floor(x0, 23, z0 + 1, z1 - 1, (x, z) => ((x + z) % 2 ? 'hubPlanks' : 'pinePlanks')); // the shooting booth
    floor(24, x1 - 3, z0 + 1, z1 - 1, (x, z) => (z % 6 === 0 ? 'cobble' : (x * 3 + z * 5) % 7 === 0 ? 'gravel' : 'dirtPath')); // the lanes
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) for (let y = 1; y <= 4; y++) set(x, y, z, y === 4 ? 'stoneSlab' : x % 6 === 0 ? 'stoneBrick' : 'nightstone'); // side walls
    for (let z = z0; z <= z1; z++) for (let y = 1; y <= 8; y++) for (let x = x1 - 2; x <= x1; x++) set(x, y, z, x === x1 - 2 ? (y > 6 ? 'air' : 'loam') : y > 7 ? 'mossyTurf' : 'loam'); // the back earth wall
    for (let z = z0; z <= z1; z++) set(x1 - 2, 7, z, 'mossyTurf');
    for (let z = z0 + 1; z <= z1 - 1; z++) set(23, 1, z, 'stoneSlab'); // the counter (a half block — you can hop over)
    for (const z of [-6, 0, 6]) for (let x = 24; x <= 30; x++) set(x, 1, z, 'cobbleSlab'); // lane dividers (short, so moving targets can cross)
    for (const z of [z0 + 1, z1 - 1]) for (let y = 1; y <= 5; y++) set(23, y, z, 'duskLog'); // booth posts (only at the sides: nothing in your way)
    for (let z = z0; z <= z1; z++) set(31, 10, z, 'stoneBrick'); // a gantry across the range: the score board hangs from it
    for (const z of [z0, z1]) for (let y = 5; y <= 9; y++) set(31, y, z, 'stoneBrick');
    for (let x = x0; x <= 23; x++) for (let z = z0; z <= z1; z++) set(x, 6, z, (x + z) % 2 ? 'pineSlab' : 'duskSlab'); // booth roof
    // a wall on the plaza side with a gate in the middle
    for (let z = z0; z <= z1; z++) if (Math.abs(z) > 1) for (let y = 1; y <= 4; y++) set(15, y, z, y === 4 ? 'stoneSlab' : 'stoneBrick');
    for (let y = 1; y <= 5; y++) { set(15, y, -2, 'stoneBrick'); set(15, y, 2, 'stoneBrick'); }
    for (let z = -2; z <= 2; z++) set(15, 6, z, 'stoneBrick');
    set(15, 5, -1, 'glowshroom'); set(15, 5, 1, 'glowshroom');
    for (const [x, z] of [[17, 11], [22, -11], [22, 11]]) set(x, 1, z, 'ammoBox');
    set(18, 1, -10, 'lectern'); // the ⏱ challenge console (range.js CONSOLE)
    void get;
  }

  // ---- a dead, twisted tree + a little graveyard (south-west) ----
  const tree = [[0, 1, 0], [0, 2, 0], [1, 3, 0], [1, 4, 0], [1, 5, 1], [2, 6, 1], [0, 5, -1], [-1, 6, -1], [-2, 6, -1], [2, 4, 0], [3, 5, 0], [1, 6, 2], [-1, 4, 0], [-2, 5, 0]];
  for (const [x, y, z] of tree) set(-4 + x, y, 12 + z, 'duskLog');
  for (const [x, z] of [[-12, 7], [-10, 7], [-8, 7], [-12, 10], [-10, 10], [-8, 10]]) { set(x, 1, z, 'stoneBrick'); set(x, 2, z, 'cobbleSlab'); }
  for (let x = -13; x <= -7; x++) for (const z of [5, 12]) set(x, 1, z, 'cobbleSlab');
  for (const z of [6, 7, 8, 9, 10, 11]) { set(-13, 1, z, 'cobbleSlab'); set(-7, 1, z, 'cobbleSlab'); }
  set(-11, 1, 8, 'pumpkin'); set(-9, 1, 11, 'pumpkin'); set(-6, 1, 14, 'pumpkin');
  const grave = new THREE.PointLight(0x9a7aff, 1.4, 9, 1.6); grave.position.set(-9.5, 3, 8.5); add(grave);
  // a couple of trees still alive
  for (const [x, z] of [[5, 16], [-15, 7]]) {
    if (get(x, 0, z) === 0) continue;
    for (let y = 1; y <= 4; y++) set(x, y, z, 'pineLog');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 4; y <= 5; y++) if (!(a === 0 && b === 0 && y === 4)) set(x + a, y, z + b, 'pineLeaves');
    set(x, 6, z, 'pineLeaves');
  }

  // ---- warm + eerie lights ----
  const shrine = new THREE.PointLight(0x5ff0ff, 2.5, 10, 1.6); shrine.position.set(0.5, 4, 0.5); add(shrine);
  // ---- drifting embers / fireflies (over the middle of the island) ----
  const N = 160, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([Math.random() * 44 - 22, Math.random() * 8 + 0.5, Math.random() * 40 - 22, Math.random() * 6]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false;
  add(pts);
  extras.push({ update: (dt, t) => { for (let i = 0; i < N; i++) { const [x, y, z, ph] = seeds[i]; pos[i * 3] = x + Math.sin(t * 0.3 + ph) * 1.2; pos[i * 3 + 1] = y + Math.sin(t * 0.5 + ph * 2) * 0.6; pos[i * 3 + 2] = z + Math.cos(t * 0.27 + ph) * 1.2; } geo.attributes.position.needsUpdate = true; } });
  return {
    extras,
    // the caged monsters only animate while you're in (or near) the gallery wing
    update(dt, t, p) {
      const nearG = !p || p.x < G.x1 + 6;
      // the 8 side cages only show once you're at the gallery door (they face the aisle, you can't see them from the
      // plaza anyway); the big end cage shows from the whole west half (you can see it down the aisle)
      const near = !p || p.x < -10, far = !p || p.x < 4;
      statues.forEach((g, i) => { g.visible = i === statues.length - 1 ? far : near; });
      for (const e of extras) if (e.update && (!e.gallery || nearG)) e.update(dt, t);
    },
    dispose() { for (const e of extras) if (e.isObject3D) scene.remove(e); },
  };
}
