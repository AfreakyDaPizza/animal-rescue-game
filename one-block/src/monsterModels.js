// 👻 One Block Horror but Guns — monster + farm animal models (original designs, own pixel textures).
// Blocky box parts, canvas-drawn 16px textures, glowing eyes. Spooky, not gory.
// Units = metres, +Y up, feet at y = 0, every model FACES +Z.
//
// API
//   buildMonster(id) -> { group, height, radius, eyes, setEyeColor(hex), update(dt, s) }
//     s = { speed, attack (0..1, 0 = none), time, reveal (mimic: 0 cow .. 1 monster), alert }
//   buildAnimal(id)  -> { group, height, radius, update(dt, { speed, time }) }
// Geometries, textures and body materials are cached and shared between instances;
// each monster instance owns only its eye material (so setEyeColor is per monster).
import { applyEvo } from './evoParts.js'; /* 🧬 v46 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCharacter } from './character.js';
import { NEW_BUILDERS } from './monsterModels2.js';
import { V14_MONSTER_BUILDERS } from './v14Models.js';
import { HORROR_BUILDERS, CINDER_BUILDERS } from './horrorModels.js'; // 😱 v15 art overhaul: these replace the old models
import { HORROR2_BUILDERS } from './horrorModels2.js'; // 😱 v26: 7 more horror monsters
import { HORROR3_BUILDERS } from './horrorModels3.js'; // 😱 v28: Christmas Hound, Santa Krampus, Death Globe, Blood Expander
import { HORROR4_BUILDERS } from './horrorModels4.js'; // 😱 v39: 5 GIGANTIC monsters
import { HORROR6_BUILDERS } from './horrorModels6.js'; // 😱 v49A: Hollow Dweller, Parroted, Toon Hound redesigns
import { HORROR5_BUILDERS } from './horrorModels5.js'; /* 🎬 v43: 5 cartoon monsters */

export const MONSTER_MODEL_IDS = ['fogwalker', 'hollowDweller', 'watcher', 'knocker', 'mimic', 'antlerfiend', 'paleCrawler', 'hornedHowler', 'staticTower', 'grinToon', 'listener', 'anomaly', 'glitch', 'trailkeeper', 'copycat', 'hanger', 'unlit', 'bloodGiant'];
export const NEW_MONSTER_IDS = ['listener', 'anomaly', 'glitch', 'trailkeeper', 'copycat', 'hanger', 'unlit', 'bloodGiant'];
export const ANIMAL_MODEL_IDS = ['cow', 'sheep', 'hen', 'pig'];

// ───────────────────────── caches + tiny kit ─────────────────────────
const texCache = new Map();
const matCache = new Map();
const geoCache = new Map();

function hashStr(k) {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function canvasTex(key, w, h, draw) {
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h, rng(hashStr(key)));
  t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function speckle(g, w, h, r, colors) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.fillRect(x, y, 1, 1);
  }
}

function M(key, make) {
  let m = matCache.get(key);
  if (!m) { m = make(); matCache.set(key, m); }
  return m;
}

/** Lambert material with a speckled 16×16 pixel texture (+ optional extra drawing). */
function texMat(key, colors, extra, opts = {}) {
  return M(key, () => new THREE.MeshLambertMaterial({
    map: canvasTex(key, 16, 16, (g, w, h, r) => { speckle(g, w, h, r, colors); if (extra) extra(g, w, h, r); }),
    ...opts,
  }));
}
function flat(key, color, opts = {}) {
  return M(key, () => new THREE.MeshLambertMaterial({ color, ...opts }));
}
function glow(key, color, opts = {}) {
  return M(key, () => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts }));
}
/** 6-face material array where the +Z face (front) gets its own material. */
function fronted(side, front) { return [side, side, side, side, front, side]; }

function box(w, h, d) {
  const k = `${w}|${h}|${d}`;
  let g = geoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); }
  return g;
}

function part(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(box(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
/** Limb hanging DOWN from a pivot (pivot = shoulder / hip). Returns the pivot. */
function limb(parent, x, y, z, w, h, d, mat) {
  const p = pivot(parent, x, y, z);
  part(p, w, h, d, mat, 0, -h / 2, 0);
  return p;
}

function eyeMaterial(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
}

function finish(group) {
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return group;
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Shared walk helper: advances a phase by speed and returns swing amount. */
function stepper(rate) {
  let ph = Math.random() * 6.28;
  return (dt, speed) => {
    ph += dt * (0.6 + speed) * rate;
    const amt = Math.min(1, speed / 2.5);
    return { ph, amt, sw: Math.sin(ph) * amt };
  };
}

// ───────────────────────── textures (own palette) ─────────────────────────
const T = {
  fog: () => texMat('fogBody', ['#8f979c', '#9aa2a6', '#858d93', '#a5acaf'], (g, w, h, r) => {
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(220,228,232,0.5)'; g.fillRect(r() * w | 0, r() * h | 0, 3, 1); }
  }, { transparent: true, opacity: 0.55, depthWrite: false }),
  fogVeil: () => M('fogVeil', () => new THREE.MeshLambertMaterial({ color: '#c3cace', transparent: true, opacity: 0.18, depthWrite: false })),
  cave: () => texMat('caveSkin', ['#1b1820', '#221d28', '#16131a', '#2a2431'], (g, w, h, r) => {
    for (let i = 0; i < 6; i++) { g.fillStyle = '#3a3044'; g.fillRect(r() * w | 0, r() * h | 0, 1, 2); }
  }),
  coat: () => texMat('watchCoat', ['#141619', '#181b1f', '#111316', '#1d2024'], (g) => {
    g.fillStyle = '#0b0c0e'; g.fillRect(7, 0, 2, 16); // seam
    g.fillStyle = '#2b2f35'; g.fillRect(6, 3, 1, 1); g.fillRect(6, 8, 1, 1); g.fillRect(6, 13, 1, 1); // buttons
  }),
  pale: () => texMat('paleSkin', ['#d9d6cc', '#cfccc1', '#e2dfd6', '#c8c4b8']),
  paleFace: () => M('watchFace', () => new THREE.MeshLambertMaterial({
    map: canvasTex('watchFace', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#d9d6cc', '#d3d0c5', '#dedbd2']);
      g.fillStyle = '#9e9a8e'; g.fillRect(4, 5, 3, 3); g.fillRect(9, 5, 3, 3); // sunken sockets
      g.fillStyle = '#bdb9ad'; g.fillRect(6, 12, 4, 1); // faint line of a mouth
    }),
  })),
  knock: () => texMat('knockHide', ['#4f463c', '#5a5045', '#463e35', '#61574b'], (g, w, h, r) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = '#3a332b'; g.fillRect(r() * w | 0, r() * h | 0, 2, 1); }
  }),
  stone: () => texMat('knockStone', ['#77787a', '#6c6d70', '#828386', '#5f6063'], (g) => {
    g.fillStyle = '#4b4c4f';
    g.fillRect(0, 4, 16, 1); g.fillRect(0, 10, 16, 1); g.fillRect(5, 0, 1, 4); g.fillRect(11, 4, 1, 6); g.fillRect(3, 10, 1, 6);
    g.fillStyle = '#9a9b9e'; g.fillRect(1, 1, 3, 1); g.fillRect(7, 6, 3, 1); g.fillRect(12, 12, 3, 1);
  }),
  bark: () => texMat('fiendBark', ['#3a2a1e', '#2f2218', '#45331f', '#271c13'], (g, w, h, r) => {
    g.fillStyle = '#1c140e';
    for (let x = 1; x < w; x += 3 + (r() * 2 | 0)) g.fillRect(x, 0, 1, h);
    g.fillStyle = '#4f5f2a'; g.fillRect(r() * w | 0, r() * h | 0, 2, 2);
  }),
  antler: () => texMat('fiendAntler', ['#b9ad94', '#a99d84', '#c6bba3']),
  bone: () => texMat('fiendSkull', ['#cfc6b2', '#c2b9a4', '#d9d1be'], (g) => {
    g.fillStyle = '#2a2219'; g.fillRect(3, 6, 3, 3); g.fillRect(10, 6, 3, 3);
  }),
  crawl: () => texMat('crawlSkin', ['#e6e7e3', '#dcded9', '#eff0ec', '#d2d6d4'], (g, w, h, r) => {
    for (let i = 0; i < 5; i++) { g.fillStyle = '#b8c0c4'; g.fillRect(r() * w | 0, r() * h | 0, 1, 3); }
  }),
  howl: () => texMat('howlFur', ['#2d2622', '#352c27', '#251f1b', '#3e332c'], (g, w, h, r) => {
    g.fillStyle = '#1a1512';
    for (let i = 0; i < 14; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 3);
  }),
  horn: () => texMat('howlHorn', ['#5b5348', '#4e473d', '#696155'], (g) => {
    g.fillStyle = '#3b352d'; g.fillRect(0, 3, 16, 1); g.fillRect(0, 8, 16, 1); g.fillRect(0, 13, 16, 1);
  }),
  mouth: () => flat('voidMouth', '#07060a'),
  pole: () => texMat('towerPole', ['#3b3f44', '#33373b', '#43474c'], (g) => {
    g.fillStyle = '#25282b'; g.fillRect(0, 5, 16, 1); g.fillRect(0, 11, 16, 1);
  }),
  wood: () => texMat('radioWood', ['#5b3d24', '#4f3420', '#66462a'], (g) => {
    g.fillStyle = '#3d2817'; g.fillRect(0, 4, 16, 1); g.fillRect(0, 9, 16, 1); g.fillRect(0, 14, 16, 1);
  }),
  ink: () => texMat('toonInk', ['#151515', '#1a1a1a', '#121212', '#1f1f1f']),
  inkGrey: () => texMat('toonGrey', ['#8a8a8a', '#828282', '#939393']),
  glove: () => texMat('toonGlove', ['#f2f2f2', '#ebebeb', '#fafafa'], (g) => {
    g.fillStyle = '#9b9b9b'; g.fillRect(4, 0, 1, 7); g.fillRect(8, 0, 1, 7); g.fillRect(12, 0, 1, 7);
  }),
};

// ───────────────────────── 🐄 shared cow (animal + mimic disguise) ─────────────────────────
function cowMats() {
  const hide = texMat('cowHide', ['#e6dfcb', '#ece6d3', '#ded6c0', '#e6dfcb'], (g, w, h, r) => {
    const cols = ['#5c6a33', '#6b4a2c', '#4f5d2b'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cols[i % 3]; g.fillRect(r() * 12 | 0, r() * 12 | 0, 3 + (r() * 3 | 0), 2 + (r() * 3 | 0)); }
  });
  const leg = texMat('cowLeg', ['#ddd5bf', '#d2c9b1'], (g) => { g.fillStyle = '#3b2f25'; g.fillRect(0, 12, 16, 4); });
  const head = M('cowHead', () => new THREE.MeshLambertMaterial({
    map: canvasTex('cowHeadFront', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#e6dfcb', '#ece6d3', '#ded6c0']);
      g.fillStyle = '#6b4a2c'; g.fillRect(0, 0, 5, 4); g.fillRect(12, 2, 4, 3);
    }),
  }));
  const snout = texMat('cowSnout', ['#e2a9a0', '#d99d94', '#e9b4ab'], (g) => { g.fillStyle = '#7b4b47'; g.fillRect(3, 6, 2, 3); g.fillRect(11, 6, 2, 3); });
  const horn = texMat('cowHorn', ['#d9cfa8', '#cbc099']);
  const moss = texMat('cowMoss', ['#4f6b2e', '#5d7a35', '#43602a', '#6a8a3c']);
  return { hide, leg, head, snout, horn, moss };
}

function buildCowBody(root, eyeMat) {
  const m = cowMats();
  const body = pivot(root, 0, 0, 0);
  const lower = part(body, 0.72, 0.36, 1.2, m.hide, 0, 0.78, 0);
  const jaw = pivot(body, 0, 0.96, -0.6); // hinge at the back-top of the lower half (mimic opens here)
  part(jaw, 0.72, 0.36, 1.2, m.hide, 0, 0.18, 0.6);
  const head = pivot(jaw, 0, 0.14, 1.36); HEAD.v = head;
  part(head, 0.48, 0.46, 0.42, m.head, 0, 0, 0);
  part(head, 0.34, 0.2, 0.1, m.snout, 0, -0.1, 0.25);
  part(head, 0.08, 0.16, 0.08, m.horn, -0.21, 0.29, -0.04, 0, 0, 0.25);
  part(head, 0.08, 0.16, 0.08, m.horn, 0.21, 0.29, -0.04, 0, 0, -0.25);
  const eyes = [
    part(head, 0.07, 0.08, 0.02, eyeMat, -0.14, 0.07, 0.215),
    part(head, 0.07, 0.08, 0.02, eyeMat, 0.14, 0.07, 0.215),
  ];
  part(jaw, 0.42, 0.07, 0.56, m.moss, 0, 0.385, 0.5); // the mossy saddle patch
  const legs = [];
  for (const [x, z] of [[-0.24, 0.42], [0.24, 0.42], [-0.24, -0.42], [0.24, -0.42]]) {
    legs.push(limb(body, x, 0.6, z, 0.2, 0.6, 0.2, m.leg));
  }
  return { body, lower, jaw, head, eyes, legs };
}

// ───────────────────────── monsters ─────────────────────────
const HEAD = { v: null }; // the head pivot of the model being built (for head twitches / tilts in monsters.js)
function makeApi(group, height, radius, eyes, eyeMat, update) {
  return {
    group: finish(group), height, radius, eyes, head: HEAD.v,
    setEyeColor(hex) { eyeMat.color.set(hex); },
    update,
  };
}

// 1 🌫️ The Fogwalker — tall thin see-through shape drifting in the fog
function fogwalker() {
  const g = new THREE.Group();
  const body = T.fog();
  const veil = T.fogVeil();
  const eyeMat = eyeMaterial('#cfe6ff', { transparent: true, opacity: 0.8 });
  const root = pivot(g, 0, 0, 0);
  const hipL = limb(root, -0.13, 2.1, 0, 0.16, 2.1, 0.16, body);
  const hipR = limb(root, 0.13, 2.1, 0, 0.16, 2.1, 0.16, body);
  const torso = pivot(root, 0, 2.1, 0);
  part(torso, 0.5, 1.3, 0.28, body, 0, 0.65, 0);
  part(torso, 0.62, 0.16, 0.3, body, 0, 1.25, 0); // bony shoulders
  const head = pivot(torso, 0, 1.4, 0.02); HEAD.v = head;
  part(head, 0.1, 0.25, 0.1, body, 0, 0.1, 0);
  part(head, 0.38, 0.6, 0.34, body, 0, 0.5, 0);
  const eyes = [
    part(head, 0.08, 0.05, 0.02, eyeMat, -0.09, 0.55, 0.18),
    part(head, 0.08, 0.05, 0.02, eyeMat, 0.09, 0.55, 0.18),
  ];
  const armL = limb(torso, -0.34, 1.22, 0, 0.12, 2.0, 0.12, body);
  const armR = limb(torso, 0.34, 1.22, 0, 0.12, 2.0, 0.12, body);
  part(root, 0.9, 1.6, 0.9, veil, 0, 0.8, 0); // fog clinging to the legs
  part(root, 0.7, 1.0, 0.7, veil, 0, 2.6, 0);
  g.traverse((o) => { if (o.isMesh) o.renderOrder = 2; });
  const fogApiFix = (api) => { api.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return api; };
  const step = stepper(2.2);
  return fogApiFix(makeApi(g, 4.3, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    hipL.rotation.x = sw * 0.35; hipR.rotation.x = -sw * 0.35;
    root.position.y = Math.sin(t * 1.3) * 0.08 + 0.05;
    torso.rotation.z = Math.sin(t * 0.7) * 0.06;
    head.rotation.z = Math.sin(t * 0.5 + 1) * 0.12;
    const reach = (s.attack || 0) > 0 ? Math.sin(s.attack * Math.PI) * 1.4 : 0;
    armL.rotation.x = Math.sin(t * 0.9) * 0.25 - reach; armL.rotation.z = -0.12 + Math.sin(t * 0.6) * 0.1;
    armR.rotation.x = Math.sin(t * 0.9 + 2) * 0.25 - reach; armR.rotation.z = 0.12 - Math.sin(t * 0.6 + 1) * 0.1;
    eyeMat.opacity = 0.55 + Math.sin(t * 2.3) * 0.25;
  }));
}

// 2 🕳️ Hollow Dweller — tiny dark body, enormous thin arms, pin-prick eyes, peeks
function hollowDweller() {
  const g = new THREE.Group();
  const skin = T.cave();
  const eyeMat = eyeMaterial('#ffffff');
  const root = pivot(g, 0, 0, 0);
  // crouched legs
  const legs = [];
  for (const x of [-0.16, 0.16]) {
    const hip = pivot(root, x, 0.95, -0.1);
    part(hip, 0.12, 0.6, 0.12, skin, 0, -0.25, 0.18, -0.6);
    const knee = pivot(hip, 0, -0.5, 0.33);
    part(knee, 0.1, 0.62, 0.1, skin, 0, -0.27, -0.1, 0.35);
    legs.push(hip);
  }
  const torso = pivot(root, 0, 0.95, -0.1);
  torso.rotation.x = 0.55; // hunched forward
  part(torso, 0.38, 0.55, 0.26, skin, 0, 0.28, 0);
  part(torso, 0.08, 0.14, 0.08, skin, 0, 0.5, -0.14); // knobbly spine
  const head = pivot(torso, 0, 0.6, 0.05); HEAD.v = head;
  part(head, 0.3, 0.3, 0.3, skin, 0, 0.12, 0.04);
  const eyes = [
    part(head, 0.035, 0.035, 0.02, eyeMat, -0.07, 0.15, 0.2),
    part(head, 0.035, 0.035, 0.02, eyeMat, 0.07, 0.15, 0.2),
  ];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.22, 0.5, 0);
    part(sh, 0.09, 1.05, 0.09, skin, 0, -0.5, 0);
    const el = pivot(sh, 0, -1.0, 0);
    part(el, 0.08, 1.1, 0.08, skin, 0, -0.55, 0);
    const hand = pivot(el, 0, -1.1, 0);
    for (const f of [-0.05, 0, 0.05]) part(hand, 0.025, 0.32, 0.025, skin, f, -0.14, 0.04, 0.25, 0, f * 2);
    arms.push({ sh, el });
  }
  const step = stepper(3.0);
  return makeApi(g, 1.9, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    // knuckle-walk: arms swing opposite to legs
    arms[0].sh.rotation.x = -0.75 - sw * 0.45; arms[1].sh.rotation.x = -0.75 + sw * 0.45;
    arms[0].sh.rotation.z = -0.25; arms[1].sh.rotation.z = 0.25;
    arms[0].el.rotation.x = 0.35 + Math.max(0, sw) * 0.3; arms[1].el.rotation.x = 0.35 + Math.max(0, -sw) * 0.3;
    legs[0].rotation.x = sw * 0.4; legs[1].rotation.x = -sw * 0.4;
    root.position.y = Math.abs(sw) * 0.05;
    // peek: slow tilt, sharp twitches; alert = head snaps forward and still
    if (s.alert) { head.rotation.z = lerp(head.rotation.z, 0, dt * 10); head.rotation.x = lerp(head.rotation.x, -0.35, dt * 8); }
    else {
      const twitch = Math.sin(t * 7.3) > 0.97 ? 0.35 : 0;
      head.rotation.z = Math.sin(t * 0.8) * 0.55 + twitch;
      head.rotation.x = -0.1 + Math.sin(t * 0.37) * 0.15;
    }
    const a = s.attack || 0;
    if (a > 0) { // both arms sweep in a grab
      const k = Math.sin(a * Math.PI);
      arms[0].sh.rotation.x -= k * 1.3; arms[1].sh.rotation.x -= k * 1.3;
      arms[0].sh.rotation.z += k * 0.5; arms[1].sh.rotation.z -= k * 0.5;
    }
    torso.rotation.x = 0.55 + amt * 0.15;
  });
}

// 3 👁️ The Watcher — tall, still, long dark coat, blank pale face
function watcher() {
  const g = new THREE.Group();
  const coat = T.coat();
  const pale = T.pale();
  const face = fronted(pale, T.paleFace());
  const eyeMat = eyeMaterial('#a9b3a0');
  const root = pivot(g, 0, 0, 0);
  const legL = limb(root, -0.14, 0.5, 0, 0.16, 0.5, 0.18, flat('watchBoot', '#0d0e10'));
  const legR = limb(root, 0.14, 0.5, 0, 0.16, 0.5, 0.18, flat('watchBoot', '#0d0e10'));
  const torso = pivot(root, 0, 0.35, 0);
  part(torso, 0.78, 0.9, 0.48, coat, 0, 0.45, 0); // flared hem
  part(torso, 0.68, 1.0, 0.42, coat, 0, 1.4, 0);
  part(torso, 0.84, 0.3, 0.46, coat, 0, 2.0, 0); // square shoulders
  part(torso, 0.5, 0.22, 0.5, coat, 0, 2.2, 0); // high collar
  const head = pivot(torso, 0, 2.2, 0); HEAD.v = head;
  part(head, 0.13, 0.2, 0.13, pale, 0, 0.08, 0);
  part(head, 0.4, 0.56, 0.38, face, 0, 0.45, 0);
  const eyes = [
    part(head, 0.05, 0.05, 0.02, eyeMat, -0.09, 0.53, 0.2),
    part(head, 0.05, 0.05, 0.02, eyeMat, 0.09, 0.53, 0.2),
  ];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.48, 2.05, 0);
    part(sh, 0.2, 1.35, 0.22, coat, 0, -0.65, 0);
    part(sh, 0.13, 0.32, 0.1, pale, 0, -1.45, 0); // long pale fingers
    arms.push(sh);
  }
  const step = stepper(2.0);
  return makeApi(g, 3.05, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legL.rotation.x = sw * 0.3; legR.rotation.x = -sw * 0.3;
    arms[0].rotation.x = -sw * 0.08; arms[1].rotation.x = sw * 0.08;
    arms[0].rotation.z = -0.04; arms[1].rotation.z = 0.04;
    // still… except a slow, unsettling head tilt
    head.rotation.z = Math.sin(t * 0.25) * 0.22;
    head.rotation.y = s.alert ? 0 : Math.sin(t * 0.13) * 0.2;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.5; arms[1].rotation.x -= k * 1.5; }
    eyeMat.opacity = 1;
  });
}

// 4 ✊ The Knocker — hunched, huge stony knuckles that knock
function knocker() {
  const g = new THREE.Group();
  const hide = T.knock();
  const stone = T.stone();
  const eyeMat = eyeMaterial('#ffb648');
  const root = pivot(g, 0, 0, 0);
  const legL = limb(root, -0.25, 0.7, -0.1, 0.3, 0.7, 0.32, hide);
  const legR = limb(root, 0.25, 0.7, -0.1, 0.3, 0.7, 0.32, hide);
  const torso = pivot(root, 0, 0.7, -0.1);
  torso.rotation.x = 0.6;
  part(torso, 0.95, 0.95, 0.75, hide, 0, 0.5, 0);
  part(torso, 0.26, 0.26, 0.26, stone, -0.2, 0.95, -0.32, 0.4, 0.3);
  part(torso, 0.3, 0.3, 0.3, stone, 0.15, 1.0, -0.2, 0.2, -0.4);
  part(torso, 0.22, 0.22, 0.22, stone, 0.05, 0.65, -0.42, 0.7, 0.2);
  const head = pivot(torso, 0, 0.95, 0.35); HEAD.v = head;
  part(head, 0.48, 0.42, 0.46, hide, 0, 0.05, 0.12);
  part(head, 0.52, 0.1, 0.12, stone, 0, 0.22, 0.32); // heavy stone brow
  const eyes = [
    part(head, 0.07, 0.05, 0.02, eyeMat, -0.12, 0.12, 0.36),
    part(head, 0.07, 0.05, 0.02, eyeMat, 0.12, 0.12, 0.36),
  ];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.55, 0.85, 0.1);
    part(sh, 0.24, 0.75, 0.24, hide, 0, -0.35, 0);
    const el = pivot(sh, 0, -0.72, 0);
    part(el, 0.28, 0.6, 0.28, hide, 0, -0.28, 0);
    part(el, 0.6, 0.56, 0.6, stone, 0, -0.82, 0); // the big knuckle fist
    part(el, 0.62, 0.12, 0.16, stone, 0, -0.6, 0.24); // knuckle ridge
    arms.push({ sh, el });
  }
  const step = stepper(2.6);
  return makeApi(g, 2.2, 0.75, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    legL.rotation.x = sw * 0.5; legR.rotation.x = -sw * 0.5;
    root.position.y = Math.abs(sw) * 0.06;
    torso.rotation.z = sw * 0.06;
    // fists drag forward, swaying
    const base = -0.95;
    arms[0].sh.rotation.x = base + sw * 0.3; arms[1].sh.rotation.x = base - sw * 0.3;
    arms[0].sh.rotation.z = -0.15; arms[1].sh.rotation.z = 0.15;
    arms[0].el.rotation.x = 0.1; arms[1].el.rotation.x = 0.1;
    head.rotation.y = Math.sin(t * 0.6) * 0.25 * (1 - amt);
    const a = s.attack || 0;
    if (a > 0) { // knock-knock-knock: alternating fist raises and slams
      const k = Math.sin(a * Math.PI * 6);
      arms[0].sh.rotation.x = base - 0.9 * Math.max(0, k);
      arms[1].sh.rotation.x = base - 0.9 * Math.max(0, -k);
      arms[0].el.rotation.x = -0.8 * Math.max(0, k); arms[1].el.rotation.x = -0.8 * Math.max(0, -k);
    }
  });
}

// 5 🐄 Mimic — a perfect Mossy Moo… until it opens up
function mimic() {
  const g = new THREE.Group();
  const eyeMat = eyeMaterial('#000000');
  // eyes start as plain black cow eyes; real glow colour is stored separately
  const glowCol = new THREE.Color('#9dff6a');
  const black = new THREE.Color('#141010');
  const cow = buildCowBody(g, eyeMat);
  const dark = flat('mimicInside', '#16121a');
  const toothMat = texMat('mimicTooth', ['#a7a39a', '#9a968c', '#b4b0a6']);
  // inside linings (hidden inside the closed body)
  part(cow.body, 0.62, 0.02, 1.1, dark, 0, 0.975, 0);
  part(cow.jaw, 0.62, 0.02, 1.1, dark, 0, -0.015, 0.6);
  // stone teeth around the rim, merged into 1 mesh per jaw
  const teethGeo = (down) => {
    const geos = [];
    const add = (x, z, h) => {
      const b = new THREE.BoxGeometry(0.07, h, 0.07);
      b.rotateY(Math.PI / 4);
      b.translate(x, down ? -h / 2 : h / 2, z);
      geos.push(b);
    };
    for (let i = 0; i < 5; i++) add(-0.26 + i * 0.13, 0.52, 0.12 + (i % 2) * 0.05);
    for (let i = 0; i < 4; i++) { add(-0.29, 0.3 - i * 0.25, 0.1 + (i % 2) * 0.04); add(0.29, 0.3 - i * 0.25, 0.1 + ((i + 1) % 2) * 0.04); }
    return mergeGeometries(geos);
  };
  let upGeo = geoCache.get('mimicTeethUp'); if (!upGeo) { upGeo = teethGeo(false); geoCache.set('mimicTeethUp', upGeo); }
  let dnGeo = geoCache.get('mimicTeethDn'); if (!dnGeo) { dnGeo = teethGeo(true); geoCache.set('mimicTeethDn', dnGeo); }
  const lowerTeeth = new THREE.Mesh(upGeo, toothMat); lowerTeeth.position.set(0, 0.97, 0); cow.body.add(lowerTeeth);
  const upperTeeth = new THREE.Mesh(dnGeo, toothMat); upperTeeth.position.set(0, -0.01, 0.6); cow.jaw.add(upperTeeth);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#9dff6a', toneMapped: false });
  const core = part(cow.body, 0.18, 0.18, 0.18, coreMat, 0, 1.08, -0.05);
  // the many little eyes
  const dots = [];
  for (const [x, y] of [[-0.18, 0.17], [0.18, 0.17], [-0.06, 0.16], [0.06, 0.16], [0, 0.0], [-0.17, -0.02]]) {
    dots.push(part(cow.head, 0.04, 0.04, 0.02, eyeMat, x, y, 0.215));
  }
  const eyes = [...cow.eyes, ...dots];
  const step = stepper(3.0);
  const api = makeApi(g, 1.4, 0.55, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const r = clamp01(s.reveal || 0);
    const { sw } = step(dt, s.speed || 0);
    const legScale = 1 + 2.0 * r;
    cow.legs.forEach((l, i) => {
      l.scale.set(1 - 0.35 * r, legScale, 1 - 0.35 * r);
      const swing = (i === 0 || i === 3 ? sw : -sw) * (0.45 - 0.2 * r);
      if (r >= 1) {
        // 🦴 broken-joint walk: legs snap between angles and bend the wrong way
        const jj = Math.round(swing * 5) / 5;
        l.rotation.x = jj * 1.6 + (i < 2 ? -0.25 : 0.35);
        l.rotation.z = (i % 2 ? 1 : -1) * (0.15 + Math.max(0, Math.sin(t * 3.1 + i * 1.7)) * 0.35);
      } else { l.rotation.x = swing; l.rotation.z = 0; }
    });
    cow.body.position.y = 0.6 * (legScale - 1) + Math.abs(sw) * 0.03;
    const a = s.attack || 0;
    const chomp = a > 0 ? Math.abs(Math.sin(a * Math.PI * 2)) * 0.5 : 0;
    cow.jaw.rotation.x = -(r * 1.05 + Math.sin(t * 3) * 0.05 * r) - chomp * r;
    cow.head.rotation.x = r * 0.5;
    cow.head.rotation.z = r * (Math.sin(t * 4.1) * 0.15 + (Math.sin(t * 1.3) > 0.85 ? 1.2 : 0)); // sudden sideways head snap
    cow.body.rotation.z = r >= 1 ? Math.round(sw * 3) / 3 * 0.12 : 0;
    cow.head.rotation.y = (1 - r) * Math.sin(t * 0.5) * 0.15;
    dots.forEach((d) => { d.visible = r > 0.25; });
    eyeMat.color.copy(black).lerp(glowCol, r);
    coreMat.color.copy(glowCol).multiplyScalar(0.6 + 0.4 * Math.sin(t * 5));
    core.scale.setScalar(0.8 + 0.2 * Math.sin(t * 5));
    api.height = lerp(1.4, 2.9, r);
  });
  api.setEyeColor = (hex) => { glowCol.set(hex); };
  return api;
}

// 6 🦌 Antlerfiend — lean bark-skinned stalker with glowing moss antlers
function antlerfiend() {
  const g = new THREE.Group();
  const bark = T.bark();
  const antler = T.antler();
  const skull = fronted(T.antler(), T.bone());
  const mossGlow = glow('fiendMoss', '#7dff8a');
  const eyeMat = eyeMaterial('#d8f7ff');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.17, 1.55, -0.05);
    part(hip, 0.16, 0.75, 0.18, bark, 0, -0.33, 0.12, -0.35); // thigh forward
    const knee = pivot(hip, 0, -0.66, 0.26);
    part(knee, 0.12, 0.7, 0.12, bark, 0, -0.3, -0.12, 0.42); // shin back (digitigrade)
    const ankle = pivot(knee, 0, -0.62, -0.26);
    part(ankle, 0.1, 0.32, 0.1, bark, 0, -0.14, 0.02, -0.15);
    part(ankle, 0.16, 0.06, 0.26, antler, 0, -0.3, 0.08); // hoof-claw
    legs.push({ hip, knee });
  }
  const torso = pivot(root, 0, 1.55, -0.05);
  torso.rotation.x = 0.35;
  part(torso, 0.42, 0.95, 0.3, bark, 0, 0.47, 0);
  part(torso, 0.5, 0.2, 0.34, bark, 0, 0.9, 0);
  const head = pivot(torso, 0, 1.0, 0.05); HEAD.v = head;
  head.rotation.x = -0.25;
  part(head, 0.1, 0.25, 0.1, bark, 0, 0.1, 0.05, 0.4);
  part(head, 0.28, 0.32, 0.5, skull, 0, 0.32, 0.2);
  const eyes = [
    part(head, 0.05, 0.04, 0.02, eyeMat, -0.075, 0.355, 0.455),
    part(head, 0.05, 0.04, 0.02, eyeMat, 0.075, 0.355, 0.455),
  ];
  for (const side of [-1, 1]) {
    const base = pivot(head, side * 0.1, 0.48, 0.1);
    base.rotation.z = -side * 0.5;
    part(base, 0.06, 0.75, 0.06, antler, 0, 0.36, 0);
    part(base, 0.05, 0.4, 0.05, antler, side * 0.12, 0.42, 0.04, 0, 0, -side * 0.9);
    part(base, 0.05, 0.4, 0.05, antler, -side * 0.06, 0.7, 0.0, 0.3, 0, side * 0.7);
    part(base, 0.07, 0.07, 0.07, mossGlow, 0, 0.75, 0);
    part(base, 0.06, 0.06, 0.06, mossGlow, side * 0.27, 0.53, 0.04);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.27, 0.85, 0);
    part(sh, 0.1, 0.75, 0.1, bark, 0, -0.36, 0);
    const el = pivot(sh, 0, -0.72, 0);
    part(el, 0.08, 0.7, 0.08, bark, 0, -0.34, 0);
    part(el, 0.14, 0.24, 0.06, antler, 0, -0.78, 0.03); // long twig claws
    arms.push({ sh, el });
  }
  const step = stepper(3.4);
  let crawl = 0;
  return makeApi(g, 3.2, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const sp = s.speed || 0;
    const { sw, amt } = step(dt, sp);
    crawl = lerp(crawl, s.crawl ? 1 : 0, Math.min(1, dt * (s.crawl ? 6 : 3)));
    legs[0].hip.rotation.x = sw * 0.7; legs[1].hip.rotation.x = -sw * 0.7;
    legs[0].knee.rotation.x = Math.max(0, -sw) * 0.5; legs[1].knee.rotation.x = Math.max(0, sw) * 0.5;
    root.position.y = Math.abs(sw) * 0.1;
    torso.rotation.x = 0.35 + amt * 0.35; // leans into a sprint
    arms[0].sh.rotation.x = -sw * 0.6 - amt * 0.4; arms[1].sh.rotation.x = sw * 0.6 - amt * 0.4;
    arms[0].el.rotation.x = -0.3; arms[1].el.rotation.x = -0.3;
    head.rotation.z = (1 - amt) * Math.sin(t * 0.9) * 0.2 + (Math.sin(t * 5.1) > 0.95 ? 0.25 : 0);
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].sh.rotation.x -= k * 1.6; arms[1].sh.rotation.x -= k * 1.2; head.rotation.x = -0.25 + k * 0.4; }
    else head.rotation.x = -0.25;
    if (crawl > 0.01) {
      // 🐾 on all fours: body flat, arms become front legs, head up looking at you, jerky gallop
      const j = Math.round(sw * 3) / 3;
      torso.rotation.x = lerp(torso.rotation.x, 1.35, crawl);
      root.position.y = lerp(root.position.y, -0.55 + Math.abs(j) * 0.12, crawl);
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -1.25 + j * 0.9, crawl);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, -1.25 - j * 0.9, crawl);
      arms[0].el.rotation.x = lerp(-0.3, 0.5 + Math.max(0, -j) * 0.6, crawl);
      arms[1].el.rotation.x = lerp(-0.3, 0.5 + Math.max(0, j) * 0.6, crawl);
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, -0.9 - j * 0.6, crawl);
      legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, -0.9 + j * 0.6, crawl);
      legs[0].knee.rotation.x = lerp(legs[0].knee.rotation.x, 1.2, crawl); legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, 1.2, crawl);
      head.rotation.x = lerp(head.rotation.x, -1.2, crawl);
    }
  });
}

// 7 🦴 Pale Crawler — fast, low, long-limbed, eyeless with one glowing slit
function paleCrawler() {
  const g = new THREE.Group();
  const skin = T.crawl();
  const eyeMat = eyeMaterial('#ff5a3c');
  const root = pivot(g, 0, 0, 0);
  const body = pivot(root, 0, 0.78, 0);
  part(body, 0.46, 0.34, 1.3, skin, 0, 0, 0);
  part(body, 0.12, 0.08, 1.0, skin, 0, 0.2, -0.05); // ridge of spine
  part(body, 0.36, 0.26, 0.4, skin, 0, -0.02, -0.8); // hips
  const head = pivot(body, 0, -0.02, 0.65); HEAD.v = head;
  part(head, 0.1, 0.12, 0.25, skin, 0, 0, 0.08);
  part(head, 0.36, 0.3, 0.38, skin, 0, -0.04, 0.35);
  const eyes = [part(head, 0.26, 0.035, 0.02, eyeMat, 0, -0.02, 0.545)];
  const legs = [];
  for (const [x, z] of [[-1, 0.5], [1, 0.5], [-1, -0.75], [1, -0.75]]) {
    const hip = pivot(body, x * 0.24, 0.05, z);
    hip.rotation.z = -x * 1.1; // upper limb goes up and out like a bent elbow
    part(hip, 0.09, 0.62, 0.09, skin, 0, 0.3, 0);
    const el = pivot(hip, 0, 0.6, 0);
    el.rotation.z = -x * 1.55; // forearm bends back down to the ground
    part(el, 0.08, 1.25, 0.08, skin, 0, 0.62, 0);
    part(el, 0.18, 0.06, 0.2, skin, 0, 1.24, 0.04); // flat long hand-foot
    legs.push({ hip, el, x });
  }
  const step = stepper(5.0);
  return makeApi(g, 1.05, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { ph, amt } = step(dt, s.speed || 0);
    legs.forEach((l, i) => {
      const off = i === 0 || i === 3 ? 0 : Math.PI;
      const sw = Math.round(Math.sin(ph * 1.7 + off + i * 0.4) * 4) / 4 * amt; // skitter: snappy, uneven steps
      l.hip.rotation.x = sw * 0.6;
      l.hip.rotation.z = -l.x * (1.1 + Math.max(0, Math.cos(ph + off)) * 0.25 * amt);
    });
    body.position.y = 0.78 + Math.abs(Math.sin(ph)) * 0.08 * amt;
    body.rotation.z = Math.sin(ph) * 0.05 * amt + (Math.sin(t * 23) > 0.8 ? 0.08 * amt : 0);
    body.position.x = (Math.sin(t * 31) > 0.7 ? 0.04 : 0) * amt; // twitchy side-skips
    head.rotation.y = (1 - amt) * Math.sin(t * 1.1) * 0.4;
    head.rotation.z = Math.sin(t * 9) > 0.96 ? 0.6 : lerp(head.rotation.z, 0, dt * 6);
    const a = s.attack || 0;
    body.rotation.x = a > 0 ? -Math.sin(a * Math.PI) * 0.4 : 0; // rears up to pounce
    eyeMat.opacity = 1;
  });
}

// 8 📢 Horned Howler — tall horned screamer, jaw drops wide
function hornedHowler() {
  const g = new THREE.Group();
  const fur = T.howl();
  const horn = T.horn();
  const mouth = T.mouth();
  const bone = texMat('howlBone', ['#cbc3b0', '#bdb5a1']);
  const eyeMat = eyeMaterial('#ff7b2e');
  const root = pivot(g, 0, 0, 0);
  const legL = limb(root, -0.24, 1.75, 0, 0.26, 1.75, 0.28, fur);
  const legR = limb(root, 0.24, 1.75, 0, 0.26, 1.75, 0.28, fur);
  const torso = pivot(root, 0, 1.75, 0);
  torso.rotation.x = 0.2;
  part(torso, 0.85, 1.25, 0.52, fur, 0, 0.62, 0);
  part(torso, 1.05, 0.38, 0.6, fur, 0, 1.2, -0.03); // shaggy hunch
  const head = pivot(torso, 0, 1.35, 0.15); HEAD.v = head;
  head.rotation.x = -0.2;
  part(head, 0.56, 0.42, 0.56, fur, 0, 0.25, 0.1);
  part(head, 0.5, 0.18, 0.2, bone, 0, 0.18, 0.38); // bony snout ridge
  const jaw = pivot(head, 0, 0.06, -0.12);
  part(jaw, 0.46, 0.14, 0.55, fur, 0, -0.07, 0.27);
  part(jaw, 0.36, 0.4, 0.4, mouth, 0, 0.12, 0.25); // dark mouth (hidden when shut)
  const eyes = [
    part(head, 0.08, 0.05, 0.02, eyeMat, -0.14, 0.33, 0.385),
    part(head, 0.08, 0.05, 0.02, eyeMat, 0.14, 0.33, 0.385),
  ];
  for (const side of [-1, 1]) {
    const h1 = pivot(head, side * 0.25, 0.42, 0.02);
    h1.rotation.z = -side * 0.9;
    part(h1, 0.13, 0.45, 0.13, horn, 0, 0.2, 0);
    const h2 = pivot(h1, 0, 0.42, 0);
    h2.rotation.z = side * 0.9; h2.rotation.x = -0.3;
    part(h2, 0.1, 0.45, 0.1, horn, 0, 0.2, 0);
    const h3 = pivot(h2, 0, 0.42, 0);
    h3.rotation.z = side * 0.6; h3.rotation.x = -0.4;
    part(h3, 0.07, 0.35, 0.07, horn, 0, 0.16, 0);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.55, 1.15, 0);
    part(sh, 0.2, 1.0, 0.2, fur, 0, -0.48, 0);
    const el = pivot(sh, 0, -0.95, 0);
    part(el, 0.17, 0.95, 0.17, fur, 0, -0.45, 0);
    part(el, 0.22, 0.28, 0.08, bone, 0, -1.0, 0.02);
    arms.push({ sh, el });
  }
  const step = stepper(2.4);
  return makeApi(g, 4.0, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legL.rotation.x = sw * 0.45; legR.rotation.x = -sw * 0.45;
    root.position.y = Math.abs(sw) * 0.08;
    arms[0].sh.rotation.x = -sw * 0.35; arms[1].sh.rotation.x = sw * 0.35;
    arms[0].sh.rotation.z = -0.12; arms[1].sh.rotation.z = 0.12;
    arms[0].el.rotation.x = -0.2; arms[1].el.rotation.x = -0.2;
    const a = s.attack || 0;
    const scream = a > 0 ? Math.sin(a * Math.PI) : 0;
    jaw.rotation.x = 0.05 + Math.max(0, Math.sin(t * 0.7)) * 0.08 + scream * 1.05;
    head.rotation.x = -0.2 - scream * 0.45;
    head.rotation.z = Math.sin(t * 0.4) * 0.08 + (scream > 0 ? Math.sin(t * 40) * 0.04 : 0);
    if (scream > 0) { arms[0].sh.rotation.z -= scream * 0.8; arms[1].sh.rotation.z += scream * 0.8; arms[0].sh.rotation.x -= scream * 0.6; arms[1].sh.rotation.x -= scream * 0.6; }
  });
}

// 9 📻 Static Tower — very tall thin figure with an old radio box on a pole for a head
function staticTower() {
  const g = new THREE.Group();
  const pole = T.pole();
  const wood = T.wood();
  const grilleFront = M('radioFront', () => new THREE.MeshLambertMaterial({
    map: canvasTex('radioFront', 32, 16, (gg, w, h, r) => {
      gg.fillStyle = '#5b3d24'; gg.fillRect(0, 0, w, h);
      gg.fillStyle = '#1c1612'; gg.fillRect(2, 2, 18, 12);
      gg.fillStyle = '#3a2e24';
      for (let y = 3; y < 14; y += 2) gg.fillRect(3, y, 16, 1);
      gg.fillStyle = '#c9b98d'; gg.fillRect(22, 3, 8, 4); // dial window
      gg.fillStyle = '#6a2b1d'; gg.fillRect(25, 3, 1, 4);
      gg.fillStyle = '#2a2018'; gg.fillRect(22, 9, 3, 3); gg.fillRect(27, 9, 3, 3); // knobs
      for (let i = 0; i < 20; i++) { gg.fillStyle = 'rgba(0,0,0,0.25)'; gg.fillRect(r() * w | 0, r() * h | 0, 1, 1); }
    }),
  }));
  const radio = fronted(wood, grilleFront);
  const limbMat = texMat('towerSkin', ['#2b2d31', '#25272a', '#303237']);
  const eyeMat = eyeMaterial('#9cff9c');
  const staticMat = new THREE.MeshBasicMaterial({ color: '#c8d0c8', toneMapped: false, transparent: true, opacity: 0.4 });
  const root = pivot(g, 0, 0, 0);
  const legL = limb(root, -0.12, 2.35, 0, 0.12, 2.35, 0.12, limbMat);
  const legR = limb(root, 0.12, 2.35, 0, 0.12, 2.35, 0.12, limbMat);
  const torso = pivot(root, 0, 2.35, 0);
  part(torso, 0.34, 1.0, 0.22, limbMat, 0, 0.5, 0);
  part(torso, 0.6, 0.1, 0.12, pole, 0, 0.96, 0); // crossbar shoulders
  const neck = pivot(torso, 0, 1.0, 0);
  part(neck, 0.09, 0.85, 0.09, pole, 0, 0.42, 0);
  const head = pivot(neck, 0, 0.85, 0); HEAD.v = head;
  part(head, 0.72, 0.42, 0.34, radio, 0, 0.21, 0.02);
  part(head, 0.42, 0.3, 0.02, staticMat, -0.1, 0.21, 0.2); // static shimmer over grille
  const ant = pivot(head, 0.28, 0.42, -0.05);
  ant.rotation.z = -0.35;
  part(ant, 0.025, 0.75, 0.025, pole, 0, 0.37, 0);
  part(ant, 0.05, 0.05, 0.05, eyeMat, 0, 0.76, 0);
  const eyes = [
    part(head, 0.05, 0.05, 0.02, eyeMat, 0.2, 0.3, 0.2),
    part(head, 0.05, 0.05, 0.02, eyeMat, 0.27, 0.3, 0.2),
    ant.children[1],
  ];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.3, 0.92, 0);
    part(sh, 0.09, 1.7, 0.09, limbMat, 0, -0.85, 0);
    part(sh, 0.06, 0.3, 0.06, pole, 0, -1.8, 0.02);
    arms.push(sh);
  }
  const base = new THREE.Color('#9cff9c');
  const step = stepper(1.8);
  const api = makeApi(g, 4.6, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legL.rotation.x = sw * 0.3; legR.rotation.x = -sw * 0.3;
    arms[0].rotation.x = -sw * 0.2; arms[1].rotation.x = sw * 0.2;
    arms[0].rotation.z = -0.05; arms[1].rotation.z = 0.05;
    // jerky radio-tuning head turns
    const tick = Math.floor(t * 1.5);
    const target = Math.sin(tick * 12.9898) * 0.6;
    head.rotation.y = lerp(head.rotation.y, s.alert ? 0 : target, dt * 12);
    neck.rotation.z = Math.sin(t * 0.6) * 0.08;
    const flicker = Math.random() < 0.15 ? 0.25 : 1;
    eyeMat.color.copy(base).multiplyScalar(flicker);
    staticMat.opacity = 0.15 + Math.random() * 0.45 + (s.attack > 0 ? 0.3 : 0);
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.4; arms[1].rotation.x -= k * 1.4; head.rotation.x = -k * 0.3; }
    else head.rotation.x = 0;
  });
  api.setEyeColor = (hex) => { base.set(hex); };
  return api;
}

// 10 🎩 Grin Toon — an old rubber-hose ink-blob cartoon, top hat, too-wide grin
function grinToon() {
  const g = new THREE.Group();
  const ink = T.ink();
  const grey = T.inkGrey();
  const glove = T.glove();
  const eyeWhite = M('toonEye', () => new THREE.MeshLambertMaterial({
    map: canvasTex('toonEye', 16, 24, (gg) => {
      gg.fillStyle = '#151515'; gg.fillRect(0, 0, 16, 24);
      gg.fillStyle = '#f4f4f4'; gg.beginPath(); gg.ellipse(8, 12, 7, 11, 0, 0, Math.PI * 2); gg.fill();
      gg.fillStyle = '#101010'; gg.beginPath(); gg.ellipse(8, 15, 4, 6.5, 0, 0, Math.PI * 2); gg.fill();
      gg.fillStyle = '#f4f4f4'; gg.beginPath(); gg.moveTo(8, 15); gg.lineTo(14, 9); gg.lineTo(14, 13); gg.closePath(); gg.fill(); // pie cut
    }),
  }));
  const grinMat = M('toonGrin', () => new THREE.MeshLambertMaterial({
    map: canvasTex('toonGrin', 64, 16, (gg) => {
      gg.fillStyle = '#151515'; gg.fillRect(0, 0, 64, 16);
      gg.fillStyle = '#050505'; gg.beginPath(); gg.moveTo(1, 3); gg.quadraticCurveTo(32, 22, 63, 3); gg.quadraticCurveTo(32, 13, 1, 3); gg.fill();
      gg.fillStyle = '#f0f0f0';
      for (let x = 4; x < 60; x += 4) {
        const yTop = 3 + Math.sin((x / 64) * Math.PI) * 6;
        gg.fillRect(x, yTop, 3, 3);
      }
      gg.fillStyle = '#7a7a7a'; gg.fillRect(0, 2, 2, 2); gg.fillRect(62, 2, 2, 2);
    }),
  }));
  const eyeMat = eyeMaterial('#ffffff');
  const root = pivot(g, 0, 0, 0);
  const bounce = pivot(root, 0, 0, 0);
  // noodle legs + big shoes
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(bounce, side * 0.2, 0.9, 0);
    part(hip, 0.09, 0.45, 0.09, ink, 0, -0.2, 0);
    const knee = pivot(hip, 0, -0.42, 0);
    part(knee, 0.09, 0.42, 0.09, ink, 0, -0.2, 0);
    part(knee, 0.3, 0.18, 0.46, grey, 0, -0.45, 0.1); // big round shoe
    legs.push({ hip, knee });
  }
  const torso = pivot(bounce, 0, 0.9, 0);
  part(torso, 0.85, 0.75, 0.75, ink, 0, 0.32, 0);
  part(torso, 0.68, 0.4, 0.6, ink, 0, 0.85, 0);
  part(torso, 0.5, 0.35, 0.05, grey, 0, 0.35, 0.385); // grey belly patch
  const head = pivot(torso, 0, 1.05, 0); HEAD.v = head;
  part(head, 1.0, 0.82, 0.82, ink, 0, 0.42, 0);
  part(head, 0.22, 0.32, 0.03, eyeWhite, -0.2, 0.55, 0.415);
  part(head, 0.22, 0.32, 0.03, eyeWhite, 0.2, 0.55, 0.415);
  const eyes = [
    part(head, 0.035, 0.035, 0.02, eyeMat, -0.21, 0.51, 0.435),
    part(head, 0.035, 0.035, 0.02, eyeMat, 0.19, 0.51, 0.435),
  ];
  part(head, 1.24, 0.3, 0.03, grinMat, 0, 0.2, 0.42); // grin wider than the face
  const hat = pivot(head, 0, 0.83, 0);
  hat.rotation.z = 0.12;
  part(hat, 0.82, 0.06, 0.72, ink, 0, 0.03, 0);
  part(hat, 0.52, 0.5, 0.48, ink, 0, 0.3, 0);
  part(hat, 0.54, 0.08, 0.5, grey, 0, 0.12, 0);
  // rubber-hose arms: 3 segments that curl
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.42, 0.85, 0);
    const segs = [];
    let p = sh;
    for (let i = 0; i < 3; i++) {
      const sp = pivot(p, 0, i === 0 ? 0 : -0.34, 0);
      part(sp, 0.08, 0.36, 0.08, ink, 0, -0.17, 0);
      segs.push(sp);
      p = sp;
    }
    const hand = pivot(p, 0, -0.36, 0);
    part(hand, 0.26, 0.24, 0.22, glove, 0, -0.1, 0);
    part(hand, 0.08, 0.12, 0.08, glove, side * 0.15, -0.06, 0.05);
    arms.push({ sh, segs, side });
  }
  const step = stepper(3.2);
  return makeApi(g, 3.25, 0.55, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const sp = s.speed || 0;
    const { ph, amt } = step(dt, sp);
    const bob = Math.abs(Math.sin(ph));
    // bouncy cartoon walk (always a little bounce, even idle)
    const idle = Math.abs(Math.sin(t * 3)) * 0.06;
    bounce.position.y = bob * 0.25 * amt + idle;
    bounce.scale.set(1 + (1 - bob) * 0.06 * amt, 1 - (1 - bob) * 0.08 * amt, 1);
    legs[0].hip.rotation.x = Math.sin(ph) * 0.7 * amt; legs[1].hip.rotation.x = -Math.sin(ph) * 0.7 * amt;
    legs[0].knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.6 * amt; legs[1].knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.6 * amt;
    head.rotation.z = Math.sin(t * 1.7) * 0.12;
    head.rotation.x = Math.sin(t * 3) * 0.04;
    const a = s.attack || 0;
    const k = a > 0 ? Math.sin(a * Math.PI) : 0;
    arms.forEach(({ sh, segs, side }, i) => {
      const w = Math.sin(t * 2.4 + i * Math.PI + ph * 0.5);
      sh.rotation.z = side * (0.3 + w * 0.1) - side * k * 0.15;
      sh.rotation.x = (i ? 1 : -1) * Math.sin(ph) * 0.5 * amt - k * 1.8;
      segs[1].rotation.z = side * (0.3 + w * 0.2);
      segs[2].rotation.z = -side * (0.45 + w * 0.25); // S-curve hose
    });
  });
}


// ───────────────────────── 🆕 wave 2 monsters ─────────────────────────
const T2 = {
  listener: () => texMat('listenSkin', ['#6b6f78', '#62666f', '#747882', '#5a5e66'], (g, w, h, r) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = '#4c4f57'; g.fillRect(r() * w | 0, r() * h | 0, 2, 1); }
  }),
  listenEar: () => texMat('listenEar', ['#c9a9b0', '#bb9aa2', '#d6b8be'], (g) => {
    g.fillStyle = '#7a5a62'; for (let x = 1; x < 16; x += 3) g.fillRect(x, 0, 1, 16); // ribbed flaps
    g.fillStyle = '#e8d2d6'; g.fillRect(0, 0, 16, 1);
  }),
  coreA: () => texMat('unwoundA', ['#2a1846', '#331d55', '#22123a'], (g) => {
    g.fillStyle = '#7ef9e0'; g.fillRect(1, 1, 14, 1); g.fillRect(1, 14, 14, 1); g.fillRect(1, 1, 1, 14); g.fillRect(14, 1, 1, 14);
  }),
  coreB: () => texMat('unwoundB', ['#c8ffef', '#b7f5e4', '#d9fff5'], (g) => { // "inverted" faces
    g.fillStyle = '#3a1f63'; g.fillRect(4, 4, 8, 8);
  }),
  null: () => texMat('nullBody', ['#1b1d22', '#22252b', '#17191d', '#2a2d34'], (g, w, h, r) => {
    for (let i = 0; i < 5; i++) { g.fillStyle = '#3c4250'; g.fillRect(r() * w | 0, 0, 1, 16); } // scan streaks
  }),
  checker: () => texMat('nullChecker', ['#000000'], (g) => { // our own "broken texture" checker: teal + plum
    for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? '#2fd6c8' : '#5a1f63'; g.fillRect(x, y, 4, 4); }
  }),
  leafCloak: () => texMat('trailCloak', ['#4a3a22', '#5a4628', '#3d2f1b', '#5d5a2c', '#3f4a24'], (g, w, h, r) => {
    for (let i = 0; i < 14; i++) { g.fillStyle = r() < 0.5 ? '#7a5a2a' : '#2f3a1c'; g.fillRect(r() * w | 0, r() * h | 0, 2, 1); }
  }),
  twig: () => texMat('trailTwig', ['#3b2c1e', '#45331f', '#33261a']),
  barkMask: () => M('trailMask', () => new THREE.MeshLambertMaterial({
    map: canvasTex('trailMask', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#d8cfbd', '#cbc1ad', '#e2dac8']);
      g.fillStyle = '#9d927c'; for (let y = 1; y < 16; y += 3) g.fillRect(r() * 4 | 0, y, 3 + (r() * 6 | 0), 1); // bark lines
      g.fillStyle = '#050405'; g.fillRect(3, 5, 3, 4); g.fillRect(10, 5, 3, 4); // hollow eye holes
      g.fillStyle = '#5c5240'; g.fillRect(7, 11, 2, 2);
    }),
  })),
  void: () => flat('copyVoid', '#06050a'),
  hangSkin: () => texMat('hangSkin', ['#9a9488', '#8e887c', '#a6a094'], (g, w, h, r) => {
    for (let i = 0; i < 6; i++) { g.fillStyle = '#6f6a60'; g.fillRect(r() * w | 0, r() * h | 0, 1, 2); }
  }),
  hangFace: () => M('hangFace', () => new THREE.MeshLambertMaterial({
    map: canvasTex('hangFace', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#e6e1d6', '#dcd6ca', '#efeae0']);
      g.fillStyle = '#1a1416'; g.fillRect(4, 4, 8, 2); // a long thin smile (we see it upside down)
    }),
  })),
  smoke: () => M('unlitSmoke', () => new THREE.MeshLambertMaterial({ color: '#050407', transparent: true, opacity: 0.92 })),
  smokeEdge: () => M('unlitEdge', () => new THREE.MeshLambertMaterial({ color: '#0b0a10', transparent: true, opacity: 0.35, depthWrite: false })),
  crimson: () => texMat('crimsonStone', ['#4a1010', '#3e0d0d', '#571414', '#360b0b'], (g, w, h, r) => {
    g.fillStyle = '#ff3b2a'; // glowing cracks
    let x = r() * 16 | 0;
    for (let y = 0; y < 16; y++) { g.fillRect(x, y, 1, 1); x = Math.max(0, Math.min(15, x + ((r() * 3) | 0) - 1)); }
    let yy = r() * 16 | 0;
    for (let xx = 0; xx < 16; xx += 1) { if (r() < 0.6) g.fillRect(xx, yy, 1, 1); yy = Math.max(0, Math.min(15, yy + ((r() * 3) | 0) - 1)); }
  }),
  bone: () => texMat('crimsonBone', ['#e2dccb', '#d6cfbd', '#ebe6d6']),
};

// 11 👂 The Listener — blind; huge ribbed ear-fins hunt by sound
function listener() {
  const g = new THREE.Group();
  const skin = T2.listener();
  const ear = T2.listenEar();
  const eyeMat = eyeMaterial('#ff9a3c'); // tiny glowing nostril-slits (it has no eyes)
  const root = pivot(g, 0, 0, 0);
  const legs = [limb(root, -0.28, 1.05, 0, 0.26, 1.05, 0.3, skin), limb(root, 0.28, 1.05, 0, 0.26, 1.05, 0.3, skin)];
  const torso = pivot(root, 0, 1.0, 0);
  torso.rotation.x = 0.35; // hunched
  part(torso, 0.8, 0.8, 0.5, skin, 0, 0.4, 0);
  part(torso, 1.25, 0.32, 0.6, skin, 0, 0.88, 0); // very wide shoulders
  const head = pivot(torso, 0, 1.05, 0.15); HEAD.v = head;
  part(head, 0.46, 0.5, 0.5, skin, 0, 0.2, 0.05); // smooth, eyeless
  const eyes = [part(head, 0.04, 0.12, 0.02, eyeMat, -0.07, 0.08, 0.31), part(head, 0.04, 0.12, 0.02, eyeMat, 0.07, 0.08, 0.31)];
  const ears = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      // big fan-shaped ear fins sticking out sideways, stacked top to bottom
      const p = pivot(head, side * 0.23, 0.38 - k * 0.13, -0.02);
      part(p, 0.62 - k * 0.12, 0.2 - k * 0.03, 0.05, ear, side * (0.31 - k * 0.06), 0, 0);
      ears.push({ p, side, k });
    }
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.66, 0.85, 0);
    part(sh, 0.24, 0.95, 0.26, skin, 0, -0.47, 0);
    const el = pivot(sh, 0, -0.92, 0);
    part(el, 0.22, 0.8, 0.24, skin, 0, -0.38, 0);
    part(el, 0.42, 0.34, 0.36, skin, 0, -0.9, 0.04); // heavy slab hands
    arms.push({ sh, el });
  }
  const step = stepper(2.4);
  let flare = 0;
  return makeApi(g, 2.6, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.55; legs[1].rotation.x = -sw * 0.55;
    root.position.y = Math.abs(sw) * 0.06;
    flare = lerp(flare, s.alert ? 1 : 0, Math.min(1, dt * 6));
    ears.forEach(({ p, side, k }) => {
      const tw = Math.sin(t * 7 + k * 1.3 + side) > 0.9 ? 0.25 : 0; // twitch toward sounds
      p.rotation.y = side * (-0.35 + flare * 0.5 + tw); // fold back when calm, swing forward when listening
      p.rotation.z = side * (0.25 - k * 0.25 + flare * 0.35);
    });
    head.rotation.y = Math.sin(t * 0.8) * 0.5 * (1 - flare) + Math.sin(t * 13) * 0.04 * flare; // tilts, listening
    head.rotation.z = Math.sin(t * 0.6) * 0.2;
    arms[0].sh.rotation.x = -sw * 0.4; arms[1].sh.rotation.x = sw * 0.4;
    arms[0].el.rotation.x = -0.25; arms[1].el.rotation.x = -0.25;
    const a = s.attack || 0;
    if (a > 0) { // both hands up... SLAM
      const up = a < 0.6 ? a / 0.6 : 1 - (a - 0.6) / 0.4 * 1.4;
      arms.forEach((ar) => { ar.sh.rotation.x = -2.6 * Math.max(-0.2, up); ar.el.rotation.x = -0.4 * Math.max(0, up); });
      torso.rotation.x = 0.35 + (a > 0.6 ? 0.35 : -0.1);
    } else torso.rotation.x = 0.35 + amt * 0.1;
  });
}

// 12 🌀 The Unwound — a floating, broken geometric core with an orbit of blocks
function anomaly() {
  const g = new THREE.Group();
  const a = T2.coreA();
  const b = T2.coreB();
  const tealGlow = glow('unwoundTeal', '#5ff5d8');
  const eyeMat = eyeMaterial('#d77bff');
  const root = pivot(g, 0, 1.6, 0);
  const frags = [];
  const fs = [[0.7, 0, 0, 0], [0.45, 0.35, 0.3, 0.2], [0.45, -0.35, -0.25, -0.15], [0.35, 0.3, -0.35, 0.35], [0.38, -0.28, 0.32, -0.3], [0.3, 0.05, 0.45, 0.4]];
  fs.forEach(([sz, x, y, z], i) => {
    const p = pivot(root, x, y, z);
    part(p, sz, sz, sz, i % 2 ? b : a);
    frags.push({ p, i, base: new THREE.Vector3(x, y, z) });
  });
  const eyes = [part(root, 0.16, 0.16, 0.16, eyeMat, 0, 0, 0.42)];
  const ring = pivot(root, 0, 0, 0);
  ring.rotation.x = 0.5;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    part(ring, 0.22, 0.22, 0.22, i % 3 === 0 ? tealGlow : i % 2 ? a : b, Math.cos(ang) * 1.15, 0, Math.sin(ang) * 1.15, ang, ang * 2, 0);
  }
  const tail = [];
  for (let i = 0; i < 4; i++) tail.push(part(root, 0.18 - i * 0.03, 0.18 - i * 0.03, 0.18 - i * 0.03, i % 2 ? a : tealGlow, 0, -0.6 - i * 0.3, 0));
  return makeApi(g, 2.8, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    root.position.y = 1.6 + Math.sin(t * 1.3) * 0.15;
    const att = s.attack ? Math.sin(s.attack * Math.PI) : 0;
    frags.forEach(({ p, i, base }) => { // never quite line up
      p.rotation.set(t * (0.3 + i * 0.11), t * (0.5 - i * 0.07), t * 0.2 * (i % 2 ? 1 : -1));
      const k = 1 + Math.sin(t * 0.9 + i) * 0.15 + att * 0.8;
      p.position.copy(base).multiplyScalar(k);
    });
    ring.rotation.y = t * 0.6;
    ring.rotation.z = Math.sin(t * 0.3) * 0.4;
    tail.forEach((m, i) => { m.position.x = Math.sin(t * 2 + i) * 0.12 * i; m.rotation.y = t + i; });
  });
}

// 13 📺 Null Shade — misaligned cube chunks that jitter, one white pixel eye
function glitch() {
  const g = new THREE.Group();
  const body = T2.null();
  const chk = T2.checker();
  const eyeMat = eyeMaterial('#ffffff');
  const root = pivot(g, 0, 0, 0);
  const legs = [limb(root, -0.17, 0.95, 0, 0.2, 0.95, 0.22, body), limb(root, 0.17, 0.95, 0, 0.2, 0.95, 0.22, chk)];
  const torso = pivot(root, 0, 0.95, 0);
  const chunks = [
    part(torso, 0.56, 0.42, 0.3, body, 0, 0.21, 0),
    part(torso, 0.5, 0.36, 0.28, chk, 0.06, 0.6, 0.02),
    part(torso, 0.22, 0.22, 0.22, body, -0.32, 0.72, 0.05),
  ];
  const head = pivot(torso, 0, 0.85, 0); HEAD.v = head;
  const headChunks = [part(head, 0.4, 0.22, 0.38, body, 0, 0.11, 0), part(head, 0.38, 0.2, 0.36, body, 0.05, 0.32, 0)];
  const eyes = [part(head, 0.06, 0.06, 0.02, eyeMat, 0.09, 0.18, 0.2)];
  const arms = [limb(torso, -0.36, 0.76, 0, 0.16, 0.8, 0.18, chk), limb(torso, 0.36, 0.76, 0, 0.16, 0.8, 0.18, body)];
  const all = [...chunks, ...headChunks];
  const home = all.map((m) => m.position.clone());
  const step = stepper(3);
  let jt = 0;
  return makeApi(g, 2.2, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.6; legs[1].rotation.x = -sw * 0.6;
    arms[0].rotation.x = -sw * 0.5; arms[1].rotation.x = sw * 0.5;
    // small, slow-ish jitter: re-rolls about 8 times a second, offsets of a few cm (no strobing)
    jt -= dt;
    if (jt <= 0) {
      jt = 0.12;
      all.forEach((m, i) => {
        const big = Math.random() < 0.08;
        m.position.set(home[i].x + (Math.random() - 0.5) * (big ? 0.18 : 0.05), home[i].y + (Math.random() - 0.5) * 0.03, home[i].z + (Math.random() - 0.5) * 0.04);
      });
      head.rotation.y = Math.random() < 0.1 ? (Math.random() - 0.5) * 0.8 : head.rotation.y * 0.5;
    }
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x = -1.6 * k; arms[1].rotation.x = -1.6 * k; arms[0].rotation.z = 0.3 * k; arms[1].rotation.z = -0.3 * k; }
    else { arms[0].rotation.z = 0.05; arms[1].rotation.z = -0.05; }
    void t;
  });
}

// 14 🍂 The Trailkeeper — tall leaf-cloaked stalker with a pale bark mask and twig fingers
function trailkeeper() {
  const g = new THREE.Group();
  const cloak = T2.leafCloak();
  const twig = T2.twig();
  const mask = T2.barkMask();
  const eyeMat = eyeMaterial('#e8ffb0', { transparent: true, opacity: 0.85 });
  const root = pivot(g, 0, 0, 0);
  const legs = [limb(root, -0.14, 1.25, 0, 0.12, 1.25, 0.12, twig), limb(root, 0.14, 1.25, 0, 0.12, 1.25, 0.12, twig)];
  const torso = pivot(root, 0, 1.2, 0);
  part(torso, 0.85, 1.1, 0.55, cloak, 0, 0.35, -0.02); // cloak bell
  part(torso, 0.6, 0.6, 0.42, cloak, 0, 1.05, 0);
  part(torso, 0.7, 0.18, 0.5, cloak, 0, 1.35, 0); // mossy hood rim
  const head = pivot(torso, 0, 1.4, 0.12); HEAD.v = head;
  part(head, 0.42, 0.42, 0.4, cloak, 0, 0.2, -0.05); // hood
  part(head, 0.34, 0.44, 0.06, fronted(twig, mask), 0, 0.12, 0.17);
  const eyes = [part(head, 0.04, 0.04, 0.02, eyeMat, -0.065, 0.2, 0.15), part(head, 0.04, 0.04, 0.02, eyeMat, 0.065, 0.2, 0.15)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.4, 1.25, 0.05);
    part(sh, 0.1, 0.9, 0.1, twig, 0, -0.45, 0);
    const el = pivot(sh, 0, -0.88, 0);
    part(el, 0.08, 0.7, 0.08, twig, 0, -0.34, 0);
    for (let f = 0; f < 3; f++) part(el, 0.025, 0.4, 0.025, twig, (f - 1) * 0.05, -0.85, 0.02, 0.15 * (f - 1), 0, (f - 1) * 0.12); // long twig fingers
    arms.push({ sh, el });
  }
  const step = stepper(2.2);
  let crouch = 0;
  return makeApi(g, 3.0, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    crouch = lerp(crouch, s.alert ? 1 : 0, Math.min(1, dt * 3));
    legs[0].rotation.x = sw * 0.45 - crouch * 0.6; legs[1].rotation.x = -sw * 0.45 - crouch * 0.6;
    root.position.y = -crouch * 0.35 + Math.abs(sw) * 0.04;
    torso.rotation.x = 0.3 + crouch * 0.55; // creeps low
    head.rotation.x = -0.2 - crouch * 0.4;
    head.rotation.z = Math.sin(t * 0.5) * 0.18 + (Math.sin(t * 3.7) > 0.97 ? 0.3 : 0); // eerie head tilt
    arms.forEach((ar, i) => {
      ar.sh.rotation.x = (i ? sw : -sw) * 0.35 - 0.3 - crouch * 0.5;
      ar.el.rotation.x = -0.5 - crouch * 0.3;
      ar.sh.rotation.z = (i ? -1 : 1) * 0.08;
    });
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms.forEach((ar) => { ar.sh.rotation.x -= k * 1.4; ar.el.rotation.x += k * 0.4; }); }
    void amt;
  });
}

// 15 🧍 The Copycat — looks just like a ranger and waves... then it doesn't
function copycat() {
  const g = new THREE.Group();
  const ch = buildCharacter('#4f7cac');
  HEAD.v = ch.head;
  g.add(ch.group);
  const voidM = T2.void();
  const eyeMat = eyeMaterial('#ffffff');
  // the "real face": a split head with a dark void and white ring eyes (hidden at reveal 0)
  const split = pivot(ch.head, 0, 0, 0);
  const inner = part(split, 0.44, 0.44, 0.44, voidM, 0, 0, 0);
  const eyes = [];
  for (const x of [-0.1, 0.1]) {
    const ring = pivot(split, x, 0.02, 0.23);
    for (const [w, h, ox, oy] of [[0.1, 0.025, 0, 0.045], [0.1, 0.025, 0, -0.045], [0.025, 0.1, 0.045, 0], [0.025, 0.1, -0.045, 0]]) eyes.push(part(ring, w, h, 0.02, eyeMat, ox, oy, 0));
  }
  split.visible = false;
  // top + bottom of the head shell that open apart
  const headMesh = ch.head;
  const step = stepper(3);
  const baseArm = ch.armL.children[0].scale.y;
  let h = 1.85;
  const api = makeApi(g, 1.85, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const r = clamp01(s.reveal || 0);
    const sp = s.speed || 0;
    ch.update(dt, sp, 0, false);
    if (r < 0.05) {
      // friendly wave (right arm high, swinging)
      if (sp < 0.3) { ch.armR.rotation.x = Math.PI; ch.armR.rotation.z = -0.4 + Math.sin(t * 6) * 0.35; }
      ch.head.rotation.z = Math.sin(t * 1.2) * 0.08;
    } else {
      ch.armR.rotation.z = 0;
    }
    // stretch taller
    const st = 1 + r * 0.5;
    ch.group.scale.set(1, st, 1);
    ch.armL.scale.y = 1 + r * 0.7; ch.armR.scale.y = 1 + r * 0.7;
    void baseArm;
    // head splits: shell shrinks away, void + eyes appear
    split.visible = r > 0.3;
    headMesh.material.forEach?.((m) => { m.transparent = r > 0.3; m.opacity = 1 - clamp01((r - 0.3) * 2); });
    split.scale.set(1, 1 + r * 0.3, 1);
    inner.scale.setScalar(0.95);
    ch.head.rotation.x = r > 0.3 ? Math.sin(t * 9) * 0.06 * r : ch.head.rotation.x;
    const a = s.attack || 0;
    if (a > 0 && r >= 1) { const k = Math.sin(a * Math.PI); ch.armL.rotation.x = -2 * k; ch.armR.rotation.x = -2 * k; }
    h = 1.85 * st + r * 0.1;
    api.height = h;
  });
  return api;
}

// 16 🦇 Rafter Hanger — hangs upside-down under blocks, long arms dangling
// Built upside-down: feet grip at y = height (the underside of a block), face near the bottom.
function hanger() {
  const g = new THREE.Group();
  const skin = T2.hangSkin();
  const face = T2.hangFace();
  const dark = texMat('hangCloth', ['#4a4250', '#3e3745', '#554c5c'], (g, w, h, r) => { for (let i = 0; i < 6; i++) { g.fillStyle = '#2a2430'; g.fillRect(r() * w | 0, 12 + (r() * 4 | 0), 1, 4); } });
  const eyeMat = eyeMaterial('#ffe8a0');
  const H = 3.0;
  const top = pivot(g, 0, H, 0);
  // feet gripping the ceiling
  part(top, 0.18, 0.12, 0.34, skin, -0.12, -0.06, 0);
  part(top, 0.18, 0.12, 0.34, skin, 0.12, -0.06, 0);
  const legs = [limb(top, -0.12, -0.1, 0, 0.12, 0.7, 0.12, skin), limb(top, 0.12, -0.1, 0, 0.12, 0.7, 0.12, skin)];
  const body = pivot(top, 0, -0.75, 0);
  part(body, 0.5, 0.8, 0.3, dark, 0, -0.4, 0); // ragged body (upside-down)
  part(body, 0.6, 0.2, 0.34, dark, 0, -0.78, 0); // shoulders (lower)
  const head = pivot(body, 0, -0.9, 0.04); HEAD.v = head;
  part(head, 0.48, 0.48, 0.44, fronted(skin, face), 0, -0.24, 0);
  const eyes = [part(head, 0.05, 0.05, 0.02, eyeMat, -0.08, -0.26, 0.19), part(head, 0.05, 0.05, 0.02, eyeMat, 0.08, -0.26, 0.19)];
  head.rotation.z = Math.PI; // face reads upside-down
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(body, side * 0.32, -0.7, 0);
    sh.rotation.z = side * 0.35;
    part(sh, 0.09, 0.95, 0.09, skin, 0, -0.47, 0); // dangling down, splayed out
    const el = pivot(sh, 0, -0.92, 0);
    part(el, 0.08, 0.85, 0.08, skin, 0, -0.42, 0);
    part(el, 0.2, 0.28, 0.08, skin, 0, -0.94, 0); // long hands near the floor
    part(el, 0.03, 0.2, 0.03, skin, -0.06, -1.18, 0); part(el, 0.03, 0.2, 0.03, skin, 0.06, -1.18, 0); // fingers
    arms.push({ sh, el, side });
  }
  return makeApi(g, H, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    body.rotation.z = Math.sin(t * 0.7) * 0.08; // slow pendulum sway
    body.rotation.x = Math.sin(t * 0.5) * 0.05;
    legs[0].rotation.x = Math.sin(t * 0.7) * 0.05; legs[1].rotation.x = -legs[0].rotation.x;
    arms.forEach(({ sh, el, side }, i) => {
      sh.rotation.z = side * 0.35 + Math.sin(t * 1.1 + i) * 0.06;
      el.rotation.z = -side * 0.3;
      sh.rotation.x = Math.sin(t * 0.9 + i * 2) * 0.12;
      el.rotation.x = 0.1 + Math.sin(t * 1.4 + i) * 0.08; // fingers twitch
    });
    head.rotation.y = Math.sin(t * 0.4) * 0.5;
    const a = s.attack || 0;
    if (a > 0) { // snatch forward-down then yank up
      const k = Math.sin(a * Math.PI);
      arms.forEach(({ sh, el }) => { sh.rotation.x = -1.3 * k; el.rotation.x = -0.6 * k; });
      body.rotation.x = -0.4 * k;
    }
  });
}

// 17 🕯️ The Unlit — a smoky black shape that only moves in the dark
function unlit() {
  const g = new THREE.Group();
  const smoke = T2.smoke();
  const edge = T2.smokeEdge();
  const eyeMat = eyeMaterial('#ff6a1a');
  const root = pivot(g, 0, 0, 0);
  const coat = pivot(root, 0, 0, 0);
  part(coat, 0.7, 1.3, 0.5, smoke, 0, 0.65, 0); // long coat-like body
  part(coat, 0.95, 1.1, 0.7, edge, 0, 0.6, 0); // soft smoky edge
  part(coat, 0.55, 0.7, 0.42, smoke, 0, 1.6, 0);
  part(coat, 0.8, 0.9, 0.62, edge, 0, 1.55, 0);
  const head = pivot(root, 0, 2.0, 0.02); HEAD.v = head;
  part(head, 0.36, 0.42, 0.36, smoke, 0, 0.2, 0);
  part(head, 0.5, 0.55, 0.5, edge, 0, 0.2, 0);
  const eyes = [part(head, 0.035, 0.035, 0.02, eyeMat, -0.07, 0.24, 0.19), part(head, 0.035, 0.035, 0.02, eyeMat, 0.07, 0.24, 0.19)];
  const wisps = [];
  for (let i = 0; i < 4; i++) wisps.push(part(root, 0.3, 0.3, 0.3, edge, (i - 1.5) * 0.2, 0.15, (i % 2 ? 0.15 : -0.15)));
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(root, side * 0.38, 1.85, 0);
    part(sh, 0.14, 1.0, 0.14, smoke, 0, -0.5, 0);
    part(sh, 0.24, 1.05, 0.24, edge, 0, -0.5, 0);
    arms.push({ sh, side });
  }
  let frozen = false, fz = 0;
  const api = makeApi(g, 2.4, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    fz = lerp(fz, frozen ? 1 : 0, Math.min(1, dt * 8));
    const sway = 1 - fz;
    coat.rotation.z = Math.sin(t * 1.1) * 0.05 * sway;
    coat.position.y = Math.sin(t * 1.7) * 0.03 * sway;
    head.rotation.y = Math.sin(t * 0.6) * 0.3 * sway;
    wisps.forEach((w, i) => { w.position.y = 0.15 + ((t * 0.4 + i * 0.25) % 1) * 0.5 * sway; w.scale.setScalar(1 - ((t * 0.4 + i * 0.25) % 1) * 0.6); });
    arms.forEach(({ sh, side }, i) => {
      // frozen = hands raised up against the light
      sh.rotation.x = lerp(Math.sin(t + i) * 0.1 - (s.speed || 0) * 0.1, -2.4, fz);
      sh.rotation.z = lerp(side * 0.1, side * 0.35, fz);
    });
    const a = s.attack || 0;
    if (a > 0 && !frozen) { const k = Math.sin(a * Math.PI); arms.forEach(({ sh }) => { sh.rotation.x = -1.7 * k; }); root.position.z = 0.2 * k; } else root.position.z = 0;
  });
  api.setFrozen = (v) => { frozen = !!v; };
  return api;
}

// 18 🩸 The Crimson Colossus — Blood Moon boss, a huge cracked red-stone giant
function bloodGiant() {
  const g = new THREE.Group();
  const stone = T2.crimson();
  const bone = T2.bone();
  const crack = glow('crimsonGlow', '#ff1a0a');
  const eyeMat = eyeMaterial('#ffdd55');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.7, 2.6, 0);
    part(hip, 0.9, 1.3, 0.9, stone, 0, -0.65, 0);
    const knee = pivot(hip, 0, -1.3, 0);
    part(knee, 1.0, 1.3, 1.0, stone, 0, -0.65, 0);
    part(knee, 1.15, 0.3, 1.3, stone, 0, -1.15, 0.1); // big feet
    legs.push({ hip, knee });
  }
  const torso = pivot(root, 0, 2.6, 0);
  part(torso, 2.2, 1.6, 1.3, stone, 0, 0.8, 0);
  part(torso, 2.9, 0.9, 1.5, stone, 0, 2.0, 0); // massive shoulders
  part(torso, 0.5, 1.2, 0.05, crack, 0.2, 1.0, 0.66, 0, 0, 0.3); // glowing chest crack
  const head = pivot(torso, 0, 2.5, 0.1); HEAD.v = head;
  part(head, 1.0, 0.9, 0.9, stone, 0, 0.45, 0);
  const eyes = [part(head, 0.18, 0.1, 0.02, eyeMat, -0.22, 0.5, 0.46), part(head, 0.18, 0.1, 0.02, eyeMat, 0.22, 0.5, 0.46)];
  for (let i = 0; i < 5; i++) part(head, 0.12, 0.55 - Math.abs(i - 2) * 0.1, 0.12, bone, (i - 2) * 0.22, 1.1, -0.1, -0.15, 0, (i - 2) * 0.18); // crown of bone spikes
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 1.6, 2.1, 0);
    part(sh, 0.8, 1.5, 0.8, stone, 0, -0.75, 0);
    const el = pivot(sh, 0, -1.5, 0);
    part(el, 0.75, 1.2, 0.75, stone, 0, -0.6, 0);
    part(el, 1.1, 0.9, 1.1, stone, 0, -1.55, 0.05); // heavy fists
    arms.push({ sh, el, side });
  }
  const step = stepper(1.6);
  return makeApi(g, 7.0, 1.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].hip.rotation.x = sw * 0.4; legs[1].hip.rotation.x = -sw * 0.4;
    legs[0].knee.rotation.x = Math.max(0, -sw) * 0.3; legs[1].knee.rotation.x = Math.max(0, sw) * 0.3;
    root.position.y = Math.abs(sw) * 0.15;
    torso.rotation.z = sw * 0.05;
    torso.rotation.x = 0.1;
    head.rotation.y = Math.sin(t * 0.4) * 0.2;
    crack.color.setRGB(1, 0.04 + Math.sin(t * 2) * 0.03, 0.01); // slow pulse
    arms.forEach(({ sh, el, side }, i) => { sh.rotation.x = (i ? sw : -sw) * 0.3; sh.rotation.z = side * 0.08; el.rotation.x = -0.2; });
    const a = s.attack || 0;
    if (a > 0) { // both fists overhead, then GROUND POUND
      const up = a < 0.55 ? a / 0.55 : Math.max(-0.3, 1 - (a - 0.55) / 0.45 * 1.3);
      arms.forEach(({ sh, el }) => { sh.rotation.x = -2.9 * Math.max(0, up) + (up < 0 ? 0.4 : 0); el.rotation.x = -0.3 * Math.max(0, up); });
      torso.rotation.x = 0.1 + (up < 0.3 ? 0.35 : -0.15);
    }
  });
}

const MONSTER_BUILDERS = { fogwalker, hollowDweller, watcher, knocker, mimic, antlerfiend, paleCrawler, hornedHowler, staticTower, grinToon, listener, anomaly, glitch, trailkeeper, copycat, hanger, unlit, bloodGiant };

export function buildMonster(id, opts = {}) {
  HEAD.v = null;
  const b = HORROR6_BUILDERS[id] || HORROR5_BUILDERS[id] || HORROR4_BUILDERS[id] || HORROR3_BUILDERS[id] || HORROR2_BUILDERS[id] || HORROR_BUILDERS[id] || CINDER_BUILDERS[id] || MONSTER_BUILDERS[id] || NEW_BUILDERS[id] || V14_MONSTER_BUILDERS[id];
  if (!b) throw new Error(`Unknown monster model: ${id}`);
  const api = b();
  api.group.name = `monster:${id}`;
  if (opts.evo) applyEvo(api, id, opts.evo); /* 🧬 v46: evolved form (horns, many eyes, teeth, hooked claws) */
  return api;
}

// ───────────────────────── 🐄 passive animals ─────────────────────────
function animalCow() {
  const g = new THREE.Group();
  const eyeMat = flat('animalEye', '#141010');
  const cow = buildCowBody(g, eyeMat);
  const step = stepper(3.0);
  return {
    group: finish(g), height: 1.4, radius: 0.55,
    update(dt, s) {
      const t = s.time || 0;
      const { sw } = step(dt, s.speed || 0);
      cow.legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) * 0.45; });
      cow.body.position.y = Math.abs(sw) * 0.03;
      cow.head.rotation.x = (s.speed || 0) < 0.1 ? 0.25 + Math.sin(t * 0.8) * 0.2 : Math.sin(t * 4) * 0.05; // grazes when still
      cow.head.rotation.y = Math.sin(t * 0.5) * 0.15;
    },
  };
}

function animalSheep() {
  const g = new THREE.Group();
  const wool = texMat('sheepWool', ['#e9e4ef', '#ddd6e6', '#f3f0f6', '#cfc7dc'], (gg, w, h, r) => {
    for (let i = 0; i < 12; i++) { gg.fillStyle = '#c2b8d2'; gg.fillRect(r() * w | 0, r() * h | 0, 2, 2); }
  });
  const face = M('sheepFace', () => new THREE.MeshLambertMaterial({
    map: canvasTex('sheepFace', 16, 16, (gg, w, h, r) => {
      speckle(gg, w, h, r, ['#4a4048', '#52474f', '#443b42']);
      gg.fillStyle = '#16121a'; gg.fillRect(3, 6, 3, 2); gg.fillRect(10, 6, 3, 2);
      gg.fillStyle = '#d7a3b0'; gg.fillRect(6, 11, 4, 2);
    }),
  }));
  const dark = texMat('sheepLeg', ['#4a4048', '#3f363d']);
  const body = pivot(g, 0, 0, 0);
  part(body, 0.8, 0.62, 1.05, wool, 0, 0.78, 0);
  part(body, 0.6, 0.18, 0.7, wool, 0, 1.13, -0.05); // fluffy back
  const head = pivot(body, 0, 0.98, 0.55); HEAD.v = head;
  part(head, 0.5, 0.5, 0.42, wool, 0, 0.06, 0.02);
  part(head, 0.36, 0.38, 0.12, face, 0, -0.04, 0.24);
  part(head, 0.16, 0.08, 0.1, dark, -0.29, 0.05, 0, 0, 0, 0.4);
  part(head, 0.16, 0.08, 0.1, dark, 0.29, 0.05, 0, 0, 0, -0.4);
  const legs = [];
  for (const [x, z] of [[-0.25, 0.34], [0.25, 0.34], [-0.25, -0.34], [0.25, -0.34]]) legs.push(limb(body, x, 0.5, z, 0.16, 0.5, 0.16, dark));
  const step = stepper(3.2);
  return {
    group: finish(g), height: 1.3, radius: 0.5,
    update(dt, s) {
      const t = s.time || 0;
      const { sw } = step(dt, s.speed || 0);
      legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) * 0.5; });
      body.position.y = Math.abs(sw) * 0.04;
      head.rotation.x = (s.speed || 0) < 0.1 ? 0.3 + Math.sin(t * 0.9) * 0.2 : 0;
    },
  };
}

function animalHen() {
  const g = new THREE.Group();
  const feathers = texMat('henFeather', ['#a3968a', '#b5a99c', '#8f8377', '#c4b9ab'], (gg, w, h, r) => {
    for (let i = 0; i < 10; i++) { gg.fillStyle = '#6f645a'; gg.fillRect(r() * w | 0, r() * h | 0, 1, 1); }
  });
  const beak = flat('henBeak', '#e7b33f');
  const comb = flat('henComb', '#cf4a3a');
  const legM = flat('henLeg', '#d99a2f');
  const eye = flat('animalEye', '#141010');
  const body = pivot(g, 0, 0, 0);
  part(body, 0.36, 0.34, 0.46, feathers, 0, 0.42, 0);
  part(body, 0.3, 0.26, 0.12, feathers, 0, 0.55, -0.27, -0.4); // tail
  const head = pivot(body, 0, 0.62, 0.18); HEAD.v = head;
  part(head, 0.22, 0.26, 0.2, feathers, 0, 0.08, 0.02);
  part(head, 0.08, 0.06, 0.1, beak, 0, 0.06, 0.17);
  part(head, 0.06, 0.1, 0.06, comb, 0, 0.0, 0.14);
  part(head, 0.04, 0.08, 0.14, comb, 0, 0.25, 0.02);
  part(head, 0.03, 0.03, 0.02, eye, -0.08, 0.12, 0.12);
  part(head, 0.03, 0.03, 0.02, eye, 0.08, 0.12, 0.12);
  const wingL = pivot(body, -0.19, 0.55, 0); part(wingL, 0.04, 0.22, 0.32, feathers, 0, -0.1, 0);
  const wingR = pivot(body, 0.19, 0.55, 0); part(wingR, 0.04, 0.22, 0.32, feathers, 0, -0.1, 0);
  const legs = [limb(body, -0.08, 0.26, 0, 0.04, 0.26, 0.04, legM), limb(body, 0.08, 0.26, 0, 0.04, 0.26, 0.04, legM)];
  legs.forEach((l) => part(l, 0.12, 0.02, 0.14, legM, 0, -0.26, 0.03));
  const step = stepper(6.0);
  return {
    group: finish(g), height: 0.9, radius: 0.25,
    update(dt, s) {
      const t = s.time || 0;
      const { sw } = step(dt, s.speed || 0);
      legs[0].rotation.x = sw * 0.6; legs[1].rotation.x = -sw * 0.6;
      head.position.z = 0.18 + Math.max(0, Math.sin(t * 6)) * 0.04; // head-bob
      head.rotation.x = (s.speed || 0) < 0.1 && Math.sin(t * 0.7) > 0.6 ? 0.8 : 0; // pecks
      const flap = Math.sin(t * 2.1) > 0.97 ? 0.8 : 0;
      wingL.rotation.z = -flap; wingR.rotation.z = flap;
    },
  };
}

function animalPig() {
  const g = new THREE.Group();
  const skin = texMat('pigSkin', ['#c98f7c', '#bf8471', '#d39b88', '#c98f7c'], (gg, w, h, r) => {
    for (let i = 0; i < 4; i++) { gg.fillStyle = '#7b5640'; gg.fillRect(r() * 13 | 0, r() * 13 | 0, 3, 2); } // truffle-brown mud spots
  });
  const snout = texMat('pigSnout', ['#e3a998', '#dba090'], (gg) => { gg.fillStyle = '#6e3f35'; gg.fillRect(4, 6, 2, 4); gg.fillRect(10, 6, 2, 4); });
  const hoof = texMat('pigLeg', ['#bf8471', '#b57b68'], (gg) => { gg.fillStyle = '#4a3328'; gg.fillRect(0, 12, 16, 4); });
  const eye = flat('animalEye', '#141010');
  const body = pivot(g, 0, 0, 0);
  part(body, 0.6, 0.5, 0.9, skin, 0, 0.55, 0);
  const head = pivot(body, 0, 0.6, 0.5); HEAD.v = head;
  part(head, 0.46, 0.42, 0.36, skin, 0, 0.02, 0.1);
  part(head, 0.24, 0.16, 0.08, snout, 0, -0.04, 0.31);
  part(head, 0.12, 0.12, 0.04, skin, -0.16, 0.24, 0.04, -0.4);
  part(head, 0.12, 0.12, 0.04, skin, 0.16, 0.24, 0.04, -0.4);
  part(head, 0.05, 0.05, 0.02, eye, -0.12, 0.09, 0.285);
  part(head, 0.05, 0.05, 0.02, eye, 0.12, 0.09, 0.285);
  part(body, 0.05, 0.05, 0.12, skin, 0, 0.7, -0.5, 0.6); // curly tail stub
  const legs = [];
  for (const [x, z] of [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.28], [0.18, -0.28]]) legs.push(limb(body, x, 0.3, z, 0.16, 0.3, 0.16, hoof));
  const step = stepper(4.5);
  return {
    group: finish(g), height: 0.9, radius: 0.45,
    update(dt, s) {
      const t = s.time || 0;
      const { sw } = step(dt, s.speed || 0);
      legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) * 0.5; });
      body.position.y = Math.abs(sw) * 0.03;
      head.rotation.x = (s.speed || 0) < 0.1 ? 0.2 + Math.sin(t * 1.3) * 0.15 : 0; // snuffles for truffles
      head.rotation.y = Math.sin(t * 0.7) * 0.2;
    },
  };
}

const ANIMAL_BUILDERS = { cow: animalCow, sheep: animalSheep, hen: animalHen, pig: animalPig };

export function buildAnimal(id) {
  const b = ANIMAL_BUILDERS[id];
  if (!b) throw new Error(`Unknown animal model: ${id}`);
  const api = b();
  api.group.name = `animal:${id}`;
  return api;
}

// shared helpers for monsterModels2.js (the v11 monsters)
export { texMat, flat, glow, fronted, part, pivot, limb, eyeMaterial, stepper, makeApi, canvasTex, speckle, M, lerp, clamp01 };
