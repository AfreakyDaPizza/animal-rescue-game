// 🏠 The Hub: a small spooky-cozy floating island with two portals (green Easy / red Hard),
// a Class Stall, a gem shrine and a little "bestiary" of caged monster statues.
import * as THREE from 'three';
import { B } from './data/blocks.js';
import { buildMonster } from './monsterModels.js';
import { MONSTERS } from './data/monsters.js';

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

export const HUB = {
  spawn: [0.5, 1, 6.5],
  portals: { easy: [-6, 1, -6], hard: [6, 1, -6], wildEasy: [-5, 1, -13], wildHard: [5, 1, -13] }, // 🌍 v12: Wild World portals behind the One Block ones
  stall: [9, 1, 4],
};

// v13 (kid: "MAKE THE HUB LOOK BETTER"): a spooky-cozy island — stone brick plaza, lanterns, a dead tree,
// a little graveyard, stone fences, nicer portals / stall / cages, glowing lights, drifting embers and fog.
export function buildHub(world, scene) {
  const set = (x, y, z, id) => world.set(x, y, z, B(id));
  const extras = [];
  // ---- island: rounded disc, turf on top, stone below tapering down; a stone brick rim ----
  for (let x = -17; x <= 17; x++)
    for (let z = -17; z <= 17; z++) {
      const d = Math.hypot(x, z * 1.05);
      if (d > 16) continue;
      set(x, 0, z, d > 15 ? 'stoneBrick' : 'mossyTurf');
      const depth = Math.floor((16 - d) * 0.65) + 1;
      for (let y = -1; y >= -depth; y--) set(x, y, z, y > -2 ? 'loam' : y < -depth + 2 ? 'deepstone' : 'hubStone');
      if (d > 15 && d <= 16 && (x + z) % 3 !== 0) set(x, 1, z, 'cobbleSlab'); // low stone fence around the edge
    }
  // ---- stone brick plaza (round) + paths ----
  for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const d = Math.hypot(x, z); if (d <= 6.2) set(x, 0, z, d > 5.3 ? 'cobble' : (x + z) % 2 ? 'stoneBrick' : 'hubStone'); }
  for (let z = -15; z <= 14; z++) for (let x = -1; x <= 1; x++) if (Math.abs(z) > 5) set(x, 0, z, x === 0 ? 'stoneBrick' : 'cobble');
  for (let x = -8; x <= 8; x++) set(x, 0, -6, 'stoneBrick');
  for (let x = -8; x <= 8; x++) set(x, 0, -13, 'stoneBrick');
  for (let x = 2; x <= 10; x++) set(x, 0, 4, 'cobble');
  // ---- gem shrine in the middle: stairs up to a glowing gem on a pillar ----
  for (const [x, z, d] of [[0, -1, 0], [1, 0, 3], [0, 1, 2], [-1, 0, 1]]) { set(x, 1, z, 'stoneStairs'); world.setFacing(x, 1, z, d); }
  set(0, 1, 0, 'stoneBrick'); set(0, 2, 0, 'stoneBrick'); set(0, 3, 0, 'hubGem');
  for (const [x, z] of [[-4, -4], [4, -4]]) lantern(x, z);
  function lantern(x, z, h = 3) { // a lamp post: dark pole + glowing cap
    for (let y = 1; y < h; y++) set(x, y, z, 'duskLog');
    set(x, h, z, 'torch'); // a small flame on top
  }
  // lanterns along the paths
  for (const z of [-10, 9, 13]) { lantern(-2, z); lantern(2, z); }
  // ---- portals: stone brick arches with glowing corners, a slab roof, a sign + a coloured light ----
  for (const [kind, [px, , pz]] of Object.entries(HUB.portals)) {
    const wildP = kind.startsWith('wild');
    for (let x = -2; x <= 2; x++) for (let y = 1; y <= 5; y++) {
      const edge = Math.abs(x) === 2 || y === 1 || y === 5;
      set(px + x, y, pz, edge ? (wildP ? (Math.abs(x) === 2 ? 'duskLog' : 'mossyTurf') : 'stoneBrick') : kind === 'easy' || kind === 'wildEasy' ? 'portalEasy' : 'portalHard');
    }
    for (let x = -3; x <= 3; x++) set(px + x, 6, pz, wildP ? 'duskLeaves' : 'stoneSlab');
    set(px - 2, 6, pz, 'glowshroom'); set(px + 2, 6, pz, 'glowshroom');
    for (const s of [-3, 3]) { set(px + s, 1, pz, 'stoneBrick'); set(px + s, 2, pz, 'torch'); }
    const col = kind === 'easy' || kind === 'wildEasy' ? 0x4dff9a : 0xff4d4d;
    const L = new THREE.PointLight(col, 2.2, 9, 1.6); L.position.set(px + 0.5, 3, pz + 1.5); scene.add(L); extras.push(L);
  }
  // ---- class stall: stone base, wooden counter, posts, a striped slab roof and a lamp ----
  const [sx, , sz] = HUB.stall;
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) set(sx + x, 1, sz + z, x === 0 && z === 0 ? 'workbench' : z === -1 ? 'palePlanks' : 'stoneBrick');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { set(sx + x, 2, sz + z, 'duskLog'); set(sx + x, 3, sz + z, 'duskLog'); }
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) set(sx + x, 4, sz + z, (x + 2) % 2 ? 'duskSlab' : 'paleSlab');
  set(sx, 1, sz, 'hubGem'); set(sx, 2, sz - 1, 'glowshroom');
  // 🤫 a strange little button hidden behind the first monster cage
  set(-13, 1, -6, 'hubButton');
  // ---- a dead, twisted tree ----
  const tree = [[0, 1, 0], [0, 2, 0], [1, 3, 0], [1, 4, 0], [1, 5, 1], [2, 6, 1], [0, 5, -1], [-1, 6, -1], [-2, 6, -1], [2, 4, 0], [3, 5, 0], [1, 6, 2], [-1, 4, 0], [-2, 5, 0]];
  for (const [x, y, z] of tree) set(-7 + x, y, 10 + z, 'duskLog');
  // ---- a little graveyard (gravestones + a stone fence + a pumpkin or two) ----
  for (const [x, z] of [[6, 8], [8, 8], [10, 8], [6, 11], [8, 11], [10, 11]]) { set(x, 1, z, 'stoneBrick'); set(x, 2, z, 'cobbleSlab'); }
  for (let x = 5; x <= 11; x++) for (const z of [6, 13]) set(x, 1, z, 'cobbleSlab');
  for (const z of [7, 8, 9, 10, 11, 12]) { set(5, 1, z, 'cobbleSlab'); set(11, 1, z, 'cobbleSlab'); }
  set(7, 1, 9, 'pumpkin'); set(9, 1, 12, 'pumpkin'); set(-4, 1, 11, 'pumpkin');
  // a couple of trees still alive
  for (const [x, z] of [[12, -4], [-12, 9]]) {
    for (let y = 1; y <= 4; y++) set(x, y, z, 'pineLog');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 4; y <= 5; y++) if (!(a === 0 && b === 0 && y === 4)) set(x + a, y, z + b, 'pineLeaves');
    set(x, 6, z, 'pineLeaves');
  }
  // ---- bestiary cages: deepstone floor, stone brick pillars, glass bars, a glowing name plate ----
  const show = ['knocker', 'hollowDweller', 'grinToon', 'paleCrawler'];
  show.forEach((id, i) => {
    const gx = -11, gz = -6 + i * 4;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) set(gx + a, 0, gz + b, 'deepstone');
    for (let y = 1; y <= 4; y++) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) set(gx + a, y, gz + b, 'stoneBrick');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) set(gx + a, 5, gz + b, a === 0 && b === 0 ? 'glowshroom' : 'stoneSlab');
    for (let y = 1; y <= 4; y++) for (const [a, b] of [[0, -1], [0, 1], [1, 0]]) set(gx + a, y, gz + b, 'barbedFence');
    const m = buildMonster(id);
    const s = Math.min(1, 3.3 / (m.height || 2));
    m.group.scale.setScalar(s);
    m.group.position.set(gx + 0.5, 1, gz + 0.5);
    m.group.rotation.y = Math.PI / 2;
    scene.add(m.group);
    const label = textSprite(MONSTERS[id].name, '#d8c8ff', 40);
    label.position.set(gx + 2.2, 2.6, gz + 0.5);
    label.scale.multiplyScalar(0.8);
    scene.add(label);
    extras.push(m.group, label);
    extras.push({ update: (dt, t) => m.update(dt, { speed: 0, attack: 0, time: t + i, reveal: 1, alert: false }) });
  });
  // ---- signs ----
  const signs = [
    [textSprite('🧱 ONE BLOCK · EASY', '#7dffad'), HUB.portals.easy, 7.0],
    [textSprite('🧱 ONE BLOCK · HARD', '#ff8080'), HUB.portals.hard, 7.0],
    [textSprite('🌍 WILD · EASY', '#7dffad'), HUB.portals.wildEasy, 7.2],
    [textSprite('🌍 WILD · HARD', '#ff8080'), HUB.portals.wildHard, 7.2],
    [textSprite('🧢 CLASSES', '#ffe08a'), HUB.stall, 5.6],
  ];
  for (const [s, p, y] of signs) { s.position.set(p[0] + 0.5, y, p[2] + 0.5); scene.add(s); extras.push(s); }
  const title = textSprite('ONE BLOCK HORROR but GUNS', '#ffffff', 72, 'rgba(60,10,20,0.8)');
  title.position.set(0.5, 10.5, -9);
  title.scale.multiplyScalar(2.2);
  scene.add(title);
  extras.push(title);
  // ---- warm + eerie lights ----
  const shrine = new THREE.PointLight(0x5ff0ff, 2.5, 10, 1.6); shrine.position.set(0.5, 4, 0.5); scene.add(shrine); extras.push(shrine);
  const stallL = new THREE.PointLight(0xffc070, 1.8, 8, 1.6); stallL.position.set(sx + 0.5, 3, sz + 0.5); scene.add(stallL); extras.push(stallL);
  const grave = new THREE.PointLight(0x9a7aff, 1.4, 9, 1.6); grave.position.set(8.5, 3, 9.5); scene.add(grave); extras.push(grave);
  // ---- drifting embers / fireflies ----
  const N = 140, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) { seeds.push([Math.random() * 32 - 16, Math.random() * 8 + 0.5, Math.random() * 32 - 16, Math.random() * 6]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(pts); extras.push(pts);
  extras.push({ update: (dt, t) => { for (let i = 0; i < N; i++) { const [x, y, z, ph] = seeds[i]; pos[i * 3] = x + Math.sin(t * 0.3 + ph) * 1.2; pos[i * 3 + 1] = y + Math.sin(t * 0.5 + ph * 2) * 0.6; pos[i * 3 + 2] = z + Math.cos(t * 0.27 + ph) * 1.2; } geo.attributes.position.needsUpdate = true; } });
  return {
    extras,
    update(dt, t) { for (const e of extras) if (e.update) e.update(dt, t); },
    dispose() { for (const e of extras) if (e.isObject3D) scene.remove(e); },
  };
}
