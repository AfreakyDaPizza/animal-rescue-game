// 😱 v15 monster art overhaul (kid: "this is just ugly bruv"). Blocky-horror models with:
//  · detailed canvas pixel textures (32 px per face) — grime, stitches, cracks, weave, fur, film grain
//  · strong silhouettes (tall + thin stalkers, crouched gargoyle, rubbery cartoon dog, a smoke mass)
//  · lots of parts (claws, teeth rows, tattered strips, horns), static parts merged per material
//  · glowing eyes with soft halos + a faint self-light so they read at night
//  · idle breathing / twitching, a walk cycle per body type, attack wind-ups, head tracking (s.lookYaw / s.lookPitch)
// Each builder returns the same API as monsterModels.js: { group, height, radius, eyes, head, setEyeColor, update(dt, s) }.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ───────── texture + material kit ─────────
const TEX = new Map(), MATS = new Map(), GEO = new Map();
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function tex(key, size, draw) {
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const r = rng(seedOf(key));
  draw(g, size, r);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  TEX.set(key, t);
  return t;
}
// a lit material with its own texture; `glowAmt` = a faint self-light so the shape still reads at night
function mat(key, size, draw, { glowAmt = 0.16, ...opts } = {}) {
  const k = 'm:' + key;
  if (MATS.has(k)) return MATS.get(k);
  const map = tex(key, size, draw);
  const m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new THREE.Color(glowAmt, glowAmt, glowAmt), ...opts });
  MATS.set(k, m);
  return m;
}
function glowM(key, color, opts = {}) {
  const k = 'g:' + key;
  if (MATS.has(k)) return MATS.get(k);
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
  MATS.set(k, m);
  return m;
}
const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts }); // per monster (eye colours change)
const fronted = (side, front) => [side, side, side, side, front, side];
function geo(w, h, d) { const k = `${w}|${h}|${d}`; let g = GEO.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); GEO.set(k, g); } return g; }
function bx(parent, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const me = new THREE.Mesh(geo(w, h, d), m);
  me.position.set(x, y, z); me.rotation.set(rx, ry, rz);
  parent.add(me);
  return me;
}
function pv(parent, x = 0, y = 0, z = 0) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
const keep = (m) => { m.userData.keep = true; return m; }; // animated on its own: never merged
// soft glowing halo behind an eye (reads at night)
let haloTex = null;
function halo(parent, color, size, x, y, z) {
  if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); haloTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(size); s.position.set(x, y, z); s.userData.keep = true;
  parent.add(s);
  return s;
}
// merge the static boxes under every pivot into one mesh per material (fewer draw calls)
function bake(root) {
  const groups = [];
  root.traverse((o) => { if (o.isGroup || o === root) groups.push(o); });
  for (const g of groups) {
    const buckets = new Map();
    for (const c of [...g.children]) {
      if (!c.isMesh || c.isSprite || c.userData.keep || Array.isArray(c.material) || c.children.length) continue;
      c.updateMatrix();
      const b = buckets.get(c.material) || []; b.push(c); buckets.set(c.material, b);
    }
    for (const [m, list] of buckets) {
      if (list.length < 2) continue;
      const merged = mergeGeometries(list.map((c) => { const gg = c.geometry.clone(); gg.applyMatrix4(c.matrix); return gg.index ? gg.toNonIndexed() : gg; }), false);
      if (!merged) continue;
      for (const c of list) g.remove(c);
      g.add(new THREE.Mesh(merged, m));
    }
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return root;
}
function api(group, height, radius, eyes, eyeMat, update, head) {
  return { group: bake(group), height, radius, eyes, head, setEyeColor(hex) { eyeMat.color.set(hex); }, update };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// head tracking: turn toward the player (limited), smoothly
function track(head, s, dt, maxY = 0.9, maxP = 0.4, k = 6) {
  const ty = clamp(s.lookYaw || 0, -maxY, maxY), tp = clamp(s.lookPitch || 0, -maxP, maxP);
  head.userData.ly = (head.userData.ly || 0) + (ty - (head.userData.ly || 0)) * Math.min(1, dt * k);
  head.userData.lp = (head.userData.lp || 0) + (tp - (head.userData.lp || 0)) * Math.min(1, dt * k);
  head.rotation.set(head.userData.lp, head.userData.ly, 0);
}

// ───────── painters ─────────
function fill(g, s, pal, r, px = 1) { for (let y = 0; y < s; y += px) for (let x = 0; x < s; x += px) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.fillRect(x, y, px, px); } }
function dots(g, s, cols, n, r, w = 1, h = 1) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), w, h); } }
function crack(g, s, col, r, n = 3) { g.fillStyle = col; for (let k = 0; k < n; k++) { let x = Math.floor(r() * s), y = Math.floor(r() * s); for (let i = 0; i < s * 0.7; i++) { g.fillRect(x, y, 1, 1); x += Math.floor(r() * 3) - 1; y += r() < 0.7 ? 1 : 0; if (y >= s) break; } } }
function grain(g, s, r, n = 30, a = 0.18) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`; g.fillRect(Math.floor(r() * s), 0, 1, s); } } // old-film scratches
function stitch(g, x0, y0, x1, y1, col) { g.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i += 2) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); g.fillRect(x, y - 1, 1, 3); } }

const P = {
  // 🐶 Toon Hound: old black-and-white cartoon (greys only + film grain)
  inkFur: () => mat('h15ink', 32, (g, s, r) => { fill(g, s, ['#141414', '#191919', '#101010', '#1d1d1d'], r, 2); dots(g, s, ['#2a2a2a'], 20, r, 2, 1); grain(g, s, r, 8, 0.12); }),
  inkWhite: () => mat('h15white', 32, (g, s, r) => { fill(g, s, ['#e9e6dc', '#efece2', '#e2dfd4'], r, 2); dots(g, s, ['#c8c4b8'], 16, r, 1, 1); grain(g, s, r, 6, 0.1); }, { glowAmt: 0.3 }),
  toonFace: () => mat('h15toonFace', 32, (g, s, r) => {
    fill(g, s, ['#e9e6dc', '#efece2', '#e2dfd4'], r, 2);
    for (const cx of [10, 22]) { g.fillStyle = '#0c0c0c'; g.fillRect(cx - 4, 5, 8, 11); g.fillStyle = '#e9e6dc'; g.fillRect(cx - 1, 6, 3, 4); g.fillRect(cx, 10, 2, 2); } // pie-cut eyes (a wedge cut out)
    g.fillStyle = '#0c0c0c'; g.fillRect(4, 3, 8, 1); g.fillRect(20, 3, 8, 1); // eyebrows
    grain(g, s, r, 6, 0.12);
  }, { glowAmt: 0.3 }),
  gum: () => mat('h15gum', 16, (g, s, r) => fill(g, s, ['#3a0c10', '#2e080c', '#46121a'], r)),
  tooth: () => mat('h15tooth', 16, (g, s, r) => { fill(g, s, ['#f4f0e0', '#e8e2cc', '#fbf8ee'], r); g.fillStyle = '#b8b098'; g.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.35 }),
  glove: () => mat('h15glove', 16, (g, s, r) => { fill(g, s, ['#f2efe6', '#e6e2d6'], r); g.fillStyle = '#9a968a'; g.fillRect(0, 5, s, 1); g.fillRect(0, 10, s, 1); }, { glowAmt: 0.3 }),
  // 🎶 The Whistler
  coat: () => mat('h15coat', 32, (g, s, r) => { fill(g, s, ['#1c1a20', '#211e26', '#17151a', '#252229'], r, 2); for (let y = 0; y < s; y += 4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, s, 1); } stitch(g, 15, 0, 15, s, '#3a3540'); dots(g, s, ['#4a4550'], 6, r, 2, 2); }),
  coatFront: () => mat('h15coatF', 32, (g, s, r) => { fill(g, s, ['#1c1a20', '#211e26', '#17151a'], r, 2); g.fillStyle = '#0e0d10'; g.fillRect(15, 0, 2, s); for (const y of [6, 14, 22]) { g.fillStyle = '#6a5a40'; g.fillRect(19, y, 3, 3); g.fillStyle = '#3a3020'; g.fillRect(20, y + 1, 1, 1); } g.fillStyle = '#2a262e'; g.fillRect(4, 18, 8, 6); stitch(g, 4, 18, 12, 18, '#3a3540'); }),
  pale: () => mat('h15pale', 32, (g, s, r) => { fill(g, s, ['#cfc8bd', '#c6bfb3', '#d6d0c6', '#bdb5a8'], r, 2); dots(g, s, ['#a8a094', '#9a9286'], 14, r, 1, 2); }, { glowAmt: 0.28 }),
  whistlerFace: () => mat('h15whFace', 32, (g, s, r) => {
    fill(g, s, ['#cfc8bd', '#c6bfb3', '#d6d0c6', '#bdb5a8'], r, 2);
    for (const cx of [10, 22]) { g.fillStyle = '#2a2420'; g.fillRect(cx - 4, 9, 8, 7); g.fillStyle = '#0a0808'; g.fillRect(cx - 3, 10, 6, 5); } // sunken sockets
    g.fillStyle = '#8a8276'; g.fillRect(15, 14, 2, 6); // long nose line
    g.fillStyle = '#6a3a3a'; g.fillRect(14, 23, 4, 4); g.fillStyle = '#1a0808'; g.fillRect(15, 24, 2, 2); // puckered "o"
    for (let x = 4; x < 28; x += 3) { g.fillStyle = 'rgba(80,70,60,0.35)'; g.fillRect(x, 28, 1, 3); } // gaunt cheek lines
  }, { glowAmt: 0.28 }),
  sleeve: () => mat('h15sleeve', 32, (g, s, r) => { fill(g, s, ['#2c2832', '#312d38', '#27232c'], r, 2); for (let y = 0; y < s; y += 5) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.2 }),
  hat: () => mat('h15hat', 32, (g, s, r) => { fill(g, s, ['#141216', '#18161b', '#100e12'], r, 2); g.fillStyle = '#3a2a1a'; g.fillRect(0, s - 8, s, 3); dots(g, s, ['#222026'], 12, r, 2, 1); }),
  trousers: () => mat('h15trou', 16, (g, s, r) => { fill(g, s, ['#16151a', '#1b1a1f', '#121115'], r); g.fillStyle = '#0c0b0e'; g.fillRect(7, 0, 1, s); }),
  // 🌾 Harvester
  burlap: () => mat('h15burlap', 32, (g, s, r) => { for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { g.fillStyle = (x + y) % 2 ? '#8a7650' : (x % 4 === 0 || y % 4 === 0 ? '#6e5c3c' : '#9a845a'); g.fillRect(x, y, 1, 1); } dots(g, s, ['#4a3c26', '#5a4a30'], 18, r, 2, 2); }),
  burlapFace: () => mat('h15burlapF', 32, (g, s, r) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { g.fillStyle = (x + y) % 2 ? '#8a7650' : (x % 4 === 0 || y % 4 === 0 ? '#6e5c3c' : '#9a845a'); g.fillRect(x, y, 1, 1); }
    for (const cx of [9, 22]) { g.fillStyle = '#120c06'; g.fillRect(cx - 3, 8, 7, 6); g.fillStyle = '#3a2a16'; g.fillRect(cx - 4, 7, 9, 1); } // cut-out eye holes
    // a wide stitched smile
    g.fillStyle = '#1a1008'; for (let x = 5; x < 27; x++) { const y = 21 + Math.round(Math.sin((x - 5) / 21 * Math.PI) * 3); g.fillRect(x, y, 1, 1); if (x % 3 === 0) g.fillRect(x, y - 2, 1, 5); }
    dots(g, s, ['#4a3c26'], 10, r, 2, 2);
  }),
  straw: () => mat('h15straw', 16, (g, s, r) => { fill(g, s, ['#d8b850', '#c9a640', '#e6c862', '#b8963a'], r); for (let x = 0; x < s; x += 2) { g.fillStyle = '#8a6a26'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.22 }),
  plaid: () => mat('h15plaid', 32, (g, s, r) => { fill(g, s, ['#5a2420', '#4e1e1a', '#62282a'], r, 2); for (let i = 0; i < s; i += 8) { g.fillStyle = 'rgba(20,20,20,0.45)'; g.fillRect(i, 0, 3, s); g.fillRect(0, i, s, 3); g.fillStyle = 'rgba(200,160,90,0.25)'; g.fillRect(i + 5, 0, 1, s); } stitch(g, 3, 4, 12, 4, '#c8a870'); g.fillStyle = '#3a4a3a'; g.fillRect(18, 18, 9, 8); stitch(g, 18, 18, 27, 18, '#c8a870'); stitch(g, 18, 26, 27, 26, '#c8a870'); }),
  rope: () => mat('h15rope', 16, (g, s, r) => { for (let x = 0; x < s; x++) for (let y = 0; y < s; y++) { g.fillStyle = (x + y * 2) % 4 < 2 ? '#a88a5a' : '#7a6240'; g.fillRect(x, y, 1, 1); } }),
  wood: () => mat('h15wood', 16, (g, s, r) => { fill(g, s, ['#4a3420', '#3e2c1a', '#56402a'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#2a1c10'; g.fillRect(0, y, s, 1); } }),
  blade: () => mat('h15blade', 16, (g, s, r) => { fill(g, s, ['#7a8088', '#6a7078', '#868c94'], r); dots(g, s, ['#5a3a2a', '#4a2a1e'], 10, r, 2, 1); g.fillStyle = '#c8d0d8'; g.fillRect(0, 0, s, 1); }, { glowAmt: 0.25 }),
  twig: () => mat('h15twig', 16, (g, s, r) => { fill(g, s, ['#3a2a1a', '#2e2014', '#45321f'], r); }),
  // 🌑 The Shroud
  shroudCloth: () => new THREE.MeshLambertMaterial({ map: tex('h15shroud', 32, (g, s, r) => { fill(g, s, ['#0a090c', '#0d0c10', '#08070a', '#121016'], r, 2); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,55,70,0.35)'; g.fillRect(Math.floor(r() * s), 0, 1, s); } for (let x = 0; x < s; x += 3) { const h = Math.floor(r() * 6); g.clearRect(x, s - h, 3, h); } }), transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, opacity: 0.92, depthWrite: true }),
  shroudFace: () => mat('h15shroudFace', 32, (g, s, r) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#bdb8c8'; g.fillRect(9, 5, 14, 20); g.fillRect(11, 3, 10, 24); // a faint pale oval face
    g.fillStyle = '#9a96a6'; g.fillRect(9, 20, 14, 5);
    for (const cx of [13, 19]) { g.fillStyle = '#050407'; g.fillRect(cx - 2, 10, 4, 6); } // hollow eyes
    g.fillStyle = '#050407'; g.fillRect(14, 20, 4, 4); // open mouth
  }, { glowAmt: 0.5 }),
  // 🗿 Gargoyle
  stone: () => mat('h15stone', 32, (g, s, r) => { fill(g, s, ['#6a6860', '#626058', '#727068', '#5a5850'], r, 2); dots(g, s, ['#4a4840', '#7e7c74'], 30, r, 1, 1); crack(g, s, '#3a3832', r, 3); for (let i = 0; i < 5; i++) { g.fillStyle = ['#4a6a34', '#3e5a2a', '#58783e'][i % 3]; g.fillRect(Math.floor(r() * s), Math.floor(r() * 8), 4 + Math.floor(r() * 5), 2 + Math.floor(r() * 2)); } }),
  stoneDark: () => mat('h15stoneD', 32, (g, s, r) => { fill(g, s, ['#4e4c46', '#46443e', '#56544e'], r, 2); crack(g, s, '#2a2824', r, 4); dots(g, s, ['#3a5a2a'], 6, r, 3, 2); }),
  wingSkin: () => mat('h15wing', 32, (g, s, r) => { fill(g, s, ['#5a5850', '#52504a', '#605e56'], r, 2); for (let x = 0; x < s; x += 8) { g.fillStyle = '#3a3832'; g.fillRect(x, 0, 2, s); } crack(g, s, '#34322c', r, 3); dots(g, s, ['#4a6a34'], 5, r, 3, 2); }, { side: THREE.DoubleSide }),
  horn: () => mat('h15horn', 16, (g, s, r) => { fill(g, s, ['#3a3832', '#2e2c28', '#44423c'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#22201c'; g.fillRect(0, y, s, 1); } }),
  // 🐀 Rat Mimicer
  ratFur: () => mat('h15ratFur', 32, (g, s, r) => { fill(g, s, ['#6a5e54', '#5e534a', '#74685e', '#564c44'], r, 1); for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#4a4038' : '#8a7e72'; const x = Math.floor(r() * s), y = Math.floor(r() * s); g.fillRect(x, y, 1, 3); } }),
  ratFurDark: () => mat('h15ratFurD', 32, (g, s, r) => { fill(g, s, ['#3a322c', '#342c26', '#423a32'], r, 1); for (let i = 0; i < 40; i++) { g.fillStyle = '#2a2420'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 3); } }),
  ratPink: () => mat('h15ratPink', 16, (g, s, r) => { fill(g, s, ['#d49a94', '#c88c86', '#dca8a2'], r); for (let y = 1; y < s; y += 3) { g.fillStyle = '#b07a74'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.22 }),
  // 🎭 Mask Stalker
  blackSkin: () => mat('h15black', 32, (g, s, r) => { fill(g, s, ['#0c0b0e', '#100f13', '#09080b', '#141217'], r, 2); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(90,80,110,0.18)'; g.fillRect(Math.floor(r() * s), 0, 1, s); } }, { glowAmt: 0.1 }),
  claw: () => mat('h15claw', 16, (g, s, r) => { fill(g, s, ['#2a2622', '#221e1a', '#322c28'], r); g.fillStyle = '#5a524a'; g.fillRect(0, 0, 2, s); }, { glowAmt: 0.25 }),
  // 🕳️ The Dark
  smoke: () => new THREE.MeshBasicMaterial({ color: '#050407', transparent: true, opacity: 0.78, depthWrite: false }),
  smokeSoft: () => new THREE.MeshBasicMaterial({ color: '#0a080e', transparent: true, opacity: 0.45, depthWrite: false }),
};

// ───────── 🐶 Toon Hound ─────────
function toonHound() {
  const g = new THREE.Group();
  const fur = P.inkFur(), white = P.inkWhite(), face = P.toonFace(), gum = P.gum(), tooth = P.tooth(), glove = P.glove();
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.95, 0);
  // rubber-hose legs: 3 bendy segments each + big white shoes
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.2, 0, 0); bx(a, 0.16, 0.36, 0.16, fur, 0, -0.18, 0);
    const b = pv(a, 0, -0.36, 0); bx(b, 0.15, 0.32, 0.15, fur, 0, -0.16, 0);
    const c = pv(b, 0, -0.32, 0); bx(c, 0.14, 0.2, 0.14, fur, 0, -0.1, 0);
    bx(c, 0.26, 0.14, 0.4, white, 0, -0.24, 0.08); bx(c, 0.2, 0.06, 0.34, glove, 0, -0.16, 0.08); // shoe + cuff
    return [a, b, c];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.62, 0.62, 0.48, fur, 0, 0.32, 0);
  bx(torso, 0.4, 0.42, 0.06, white, 0, 0.26, 0.25); // white belly patch
  bx(torso, 0.5, 0.14, 0.42, fur, 0, 0.68, -0.02); // shoulders
  // curly tail (4 links)
  let tl = pv(torso, 0, 0.12, -0.24); const tail = [];
  for (let i = 0; i < 4; i++) { bx(tl, 0.08, 0.08, 0.16, fur, 0, 0, -0.08); tail.push(tl); tl = pv(tl, 0, 0, -0.16); }
  // rubber-hose arms with white gloves (3 fat fingers + thumb)
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.36, 0.62, 0); bx(a, 0.13, 0.34, 0.13, fur, 0, -0.17, 0);
    const b = pv(a, 0, -0.34, 0); bx(b, 0.12, 0.3, 0.12, fur, 0, -0.15, 0);
    const hand = pv(b, 0, -0.32, 0); bx(hand, 0.24, 0.12, 0.22, glove, 0, 0, 0); bx(hand, 0.26, 0.06, 0.24, glove, 0, 0.08, 0); // glove + cuff
    for (let k = 0; k < 3; k++) bx(hand, 0.07, 0.14, 0.07, glove, (k - 1) * 0.075, -0.12, 0.06);
    bx(hand, 0.06, 0.1, 0.06, glove, sd * -0.12, -0.04, 0.08);
    return [a, b];
  });
  // the BIG head: muzzle, ears, a grin far too wide
  const neck = pv(torso, 0, 0.74, 0.02);
  const head = pv(neck, 0, 0.06, 0);
  bx(head, 0.86, 0.7, 0.7, fronted(fur, fur), 0, 0.36, 0);
  bx(head, 0.7, 0.42, 0.04, face, 0, 0.5, 0.36); // white face mask with pie-cut eyes
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.07, 0.02, eyeMat, sd * 0.19, 0.53, 0.385)));
  for (const sd of [-1, 1]) halo(head, '#ffffff', 0.18, sd * 0.19, 0.53, 0.4);
  bx(head, 0.5, 0.2, 0.3, white, 0, 0.24, 0.42); // muzzle
  bx(head, 0.16, 0.1, 0.08, fur, 0, 0.32, 0.58); // shiny black nose
  bx(head, 0.06, 0.03, 0.02, white, -0.03, 0.35, 0.62);
  // the grin: upper teeth fixed to the head, lower teeth on the jaw
  bx(head, 0.78, 0.06, 0.24, gum, 0, 0.14, 0.44);
  for (let i = 0; i < 11; i++) bx(head, 0.06, 0.11, 0.04, tooth, -0.34 + i * 0.068, 0.08, 0.57 - Math.abs(i - 5) * 0.014, 0, 0, (i - 5) * 0.03);
  for (const sd of [-1, 1]) bx(head, 0.12, 0.1, 0.1, white, sd * 0.4, 0.18, 0.42); // cheeks pushed up by the grin
  const jaw = pv(head, 0, 0.12, 0.1);
  bx(jaw, 0.74, 0.08, 0.42, white, 0, -0.06, 0.16);
  bx(jaw, 0.7, 0.04, 0.36, gum, 0, -0.01, 0.16);
  for (let i = 0; i < 10; i++) bx(jaw, 0.06, 0.1, 0.04, tooth, -0.31 + i * 0.068, 0.04, 0.35 - Math.abs(i - 4.5) * 0.014);
  bx(jaw, 0.22, 0.03, 0.2, glowM('h15tongue', '#7a1a24'), 0, 0.0, 0.2);
  // floppy ears (2 links each)
  const ears = [-1, 1].map((sd) => { const a = pv(head, sd * 0.44, 0.66, 0.0); bx(a, 0.14, 0.4, 0.3, fur, sd * 0.08, -0.16, 0); const b = pv(a, sd * 0.08, -0.36, 0); bx(b, 0.12, 0.34, 0.26, fur, 0, -0.16, 0); return [a, b]; });
  let ph = Math.random() * 6;
  return api(g, 2.4, 0.5, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (2 + sp * 2.6);
    // bouncy cartoon walk: body bobs + squashes, rubber limbs curve (each link adds a bit)
    const bob = Math.abs(Math.sin(ph)) * 0.22 * mv;
    hips.position.y = 0.95 + bob + Math.sin(t * 2) * 0.02;
    torso.scale.set(1 + (0.22 * mv - bob) * 0.3, 1 - (0.22 * mv - bob) * 0.3 + Math.sin(t * 2.2) * 0.015, 1);
    legs.forEach(([a, b, c], i) => { const w = Math.sin(ph + i * Math.PI) * mv; a.rotation.x = w * 0.7; b.rotation.x = Math.max(0, -w) * 0.9 + 0.1; c.rotation.x = -w * 0.3; });
    arms.forEach(([a, b], i) => { const w = Math.sin(ph + i * Math.PI + Math.PI) * (0.2 + mv); a.rotation.x = w * 0.8; a.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(t * 1.7 + i) * 0.08); b.rotation.x = -0.4 - Math.abs(w) * 0.5; });
    tail.forEach((p, i) => { p.rotation.x = 0.5 + Math.sin(t * 6 + i) * 0.25; p.rotation.y = Math.sin(t * 4 + i * 0.8) * 0.3; });
    ears.forEach(([a, b], i) => { a.rotation.z = (i ? 1 : -1) * (0.55 + bob * 1.5); b.rotation.z = (i ? 1 : -1) * (0.3 + Math.sin(t * 5 + i) * 0.2); });
    // grin opens wide in the attack (and a little when it giggles)
    const at = s.attack || 0;
    jaw.rotation.x = 0.32 + Math.max(Math.sin(at * Math.PI) * 0.8, (Math.sin(t * 3) * 0.5 + 0.5) * 0.12); // that grin never closes
    if (at > 0) { arms.forEach(([a]) => { a.rotation.x = -1.6 * Math.sin(at * Math.PI); }); }
    track(head, s, dt, 0.9, 0.35);
    head.rotation.z = Math.sin(t * 1.3) * 0.12; // a slow, too-happy head tilt
    pupils.forEach((p, i) => { p.position.x = (i ? 1 : -1) * 0.19 + clamp(s.lookYaw || 0, -0.5, 0.5) * 0.02; });
  }, head);
}

// ───────── 🎶 The Whistler ─────────
function whistler() {
  const g = new THREE.Group();
  const coat = P.coat(), coatF = P.coatFront(), pale = P.pale(), face = P.whistlerFace(), hat = P.hat(), trou = P.trousers(), black = P.blackSkin(), sleeve = P.sleeve();
  const eyeMat = eyeM('#e8f0ff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.55, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.13, 0, 0); bx(a, 0.13, 0.8, 0.13, trou, 0, -0.4, 0); const b = pv(a, 0, -0.8, 0); bx(b, 0.11, 0.72, 0.11, trou, 0, -0.36, 0); bx(b, 0.15, 0.08, 0.32, black, 0, -0.74, 0.07); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.5, 1.1, 0.28, fronted(coat, coatF), 0, 0.55, 0);
  bx(torso, 0.62, 0.12, 0.32, coat, 0, 1.08, 0); // bony shoulders under the coat
  bx(torso, 0.24, 0.3, 0.06, coat, -0.13, 1.0, 0.16, 0, 0, 0.25); bx(torso, 0.24, 0.3, 0.06, coat, 0.13, 1.0, 0.16, 0, 0, -0.25); // collar flaps
  // long coat tails (strips that sway)
  const tails = [];
  for (let i = 0; i < 6; i++) { const ang = (i / 6) * Math.PI * 2; const p = pv(torso, Math.sin(ang) * 0.22, 0.02, Math.cos(ang) * 0.13); bx(p, 0.18, 0.95 - (i % 2) * 0.12, 0.04, coat, 0, -0.45, 0, 0, ang, 0); tails.push(p); }
  // arms that hang past the knees, with long thin fingers
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.33, 1.04, 0); bx(a, 0.13, 0.75, 0.13, sleeve, 0, -0.37, 0);
    const b = pv(a, 0, -0.75, 0); bx(b, 0.11, 0.7, 0.11, sleeve, 0, -0.35, 0); bx(b, 0.15, 0.12, 0.15, coat, 0, -0.66, 0);
    const hand = pv(b, 0, -0.72, 0); bx(hand, 0.11, 0.17, 0.12, pale, 0, -0.07, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.03, -0.15, 0.02); bx(f, 0.022, 0.22, 0.022, pale, 0, -0.11, 0); const f2 = pv(f, 0, -0.22, 0); bx(f2, 0.019, 0.2, 0.019, pale, 0, -0.1, 0); bx(f2, 0.014, 0.05, 0.03, glowM('h15nail', '#3a3430'), 0, -0.2, 0.008); fingers.push([f, f2]); }
    return { a, b, fingers };
  });
  const neck = pv(torso, 0, 1.12, 0); bx(neck, 0.1, 0.18, 0.1, pale, 0, 0.09, 0);
  const head = pv(neck, 0, 0.18, 0);
  bx(head, 0.32, 0.44, 0.3, fronted(pale, face), 0, 0.22, 0);
  bx(head, 0.06, 0.06, 0.05, pale, 0, 0.16, 0.17); // nose tip
  const lips = keep(bx(head, 0.06, 0.06, 0.04, glowM('h15lips', '#5a2a2a'), 0, 0.075, 0.165));
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.025, 0.025, 0.01, eyeMat, sd * 0.07, 0.25, 0.157)));
  for (const sd of [-1, 1]) halo(head, '#dfe8ff', 0.1, sd * 0.07, 0.25, 0.17);
  // the hat: a wide floppy brim + a tall crown with a band
  bx(head, 0.78, 0.04, 0.72, hat, 0, 0.45, 0.02); bx(head, 0.36, 0.34, 0.34, hat, 0, 0.62, 0); bx(head, 0.37, 0.06, 0.35, glowM('h15band', '#3a2a1a'), 0, 0.5, 0);
  bx(head, 0.2, 0.03, 0.12, hat, 0.3, 0.42, 0.3, 0, 0, -0.25); // a droopy brim corner
  let ph = Math.random() * 6;
  return api(g, 3.3, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2);
    ph += dt * (0.8 + sp * 1.4);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.55; b.rotation.x = Math.max(0, ww) * 0.7; });
    hips.position.y = 1.55 + Math.abs(Math.cos(ph)) * 0.05 * mv;
    torso.rotation.x = 0.12 + Math.sin(t * 0.9) * 0.02; // slight stoop, slow breathing
    torso.scale.y = 1 + Math.sin(t * 0.9) * 0.012;
    arms.forEach(({ a, b, fingers }, i) => {
      const sway = Math.sin(t * 0.8 + i * 1.7) * 0.08 - w * (i ? -0.35 : 0.35);
      a.rotation.x = sway; a.rotation.z = (i ? -1 : 1) * 0.06; b.rotation.x = -0.1;
      fingers.forEach(([f, f2], k) => { const c = 0.2 + Math.sin(t * 2 + k + i) * 0.15; f.rotation.x = -c; f2.rotation.x = -c * 1.3; });
    });
    tails.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.4 + i) * 0.06 + mv * 0.25 * Math.sin(ph + i); });
    const at = s.attack || 0;
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a, fingers }) => { a.rotation.x = -1.9 * k; fingers.forEach(([f, f2]) => { f.rotation.x = 0.4 * k; f2.rotation.x = 0.6 * k; }); }); }
    track(head, s, dt, 1.2, 0.5, 3);
    lips.scale.setScalar(1 + (Math.sin(t * 7) * 0.5 + 0.5) * 0.35); // whistling...
  }, head);
}

// ───────── 🌾 The Harvester ─────────
function harvester() {
  const g = new THREE.Group();
  const burlap = P.burlap(), bface = P.burlapFace(), straw = P.straw(), plaid = P.plaid(), rope = P.rope(), wood = P.wood(), blade = P.blade(), twig = P.twig(), hatM = P.hat();
  const eyeMat = eyeM('#ffb040');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.3, 0);
  // stiff pole-like legs in patched trousers, straw sticking out
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.16, 0, 0); bx(a, 0.2, 0.7, 0.2, burlap, 0, -0.35, 0); const b = pv(a, 0, -0.7, 0); bx(b, 0.08, 0.6, 0.08, wood, 0, -0.3, 0); for (let k = 0; k < 4; k++) bx(b, 0.03, 0.2, 0.03, straw, (k - 1.5) * 0.04, 0.02, 0.06, 0.3 * (k - 1.5), 0, 0.4); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.62, 0.9, 0.36, plaid, 0, 0.45, 0);
  bx(torso, 0.64, 0.08, 0.38, rope, 0, 0.12, 0); // rope belt
  bx(torso, 0.06, 0.24, 0.06, rope, 0.18, -0.02, 0.2, 0, 0, 0.2);
  for (let k = 0; k < 7; k++) bx(torso, 0.03, 0.22, 0.03, straw, -0.27 + k * 0.09, -0.03, (k % 2 ? 0.17 : -0.17), (k % 2 ? 0.5 : -0.5), 0, 0); // straw out of the shirt
  // tattered shirt strips
  const strips = [];
  for (let k = 0; k < 5; k++) { const p = pv(torso, -0.24 + k * 0.12, 0.02, 0.19); bx(p, 0.1, 0.24 + (k % 2) * 0.1, 0.02, plaid, 0, -0.12, 0); strips.push(p); }
  // left arm: twig hand with long fingers
  const armL = pv(torso, -0.4, 0.84, 0); bx(armL, 0.18, 0.6, 0.18, plaid, 0, -0.3, 0);
  const foreL = pv(armL, 0, -0.6, 0); bx(foreL, 0.07, 0.5, 0.07, twig, 0, -0.25, 0);
  for (let k = 0; k < 4; k++) bx(foreL, 0.025, 0.22, 0.025, twig, (k - 1.5) * 0.03, -0.58, 0.02, 0, 0, (k - 1.5) * 0.25);
  for (let k = 0; k < 3; k++) bx(armL, 0.03, 0.18, 0.03, straw, (k - 1) * 0.05, -0.62, 0.05, 0.4, 0, (k - 1) * 0.4);
  // right arm: a long scythe
  const armR = pv(torso, 0.4, 0.84, 0); bx(armR, 0.18, 0.6, 0.18, plaid, 0, -0.3, 0);
  const foreR = pv(armR, 0, -0.6, 0); bx(foreR, 0.07, 0.4, 0.07, twig, 0, -0.2, 0);
  const scythe = pv(foreR, 0, -0.42, 0.05);
  bx(scythe, 0.06, 1.9, 0.06, wood, 0, 0.5, 0); bx(scythe, 0.05, 0.05, 0.2, wood, 0, 0.1, 0.1); // handle + grip peg
  bx(scythe, 0.04, 0.12, 0.5, blade, 0, 1.42, 0.25, -0.2); bx(scythe, 0.035, 0.1, 0.4, blade, 0, 1.34, 0.66, -0.55); bx(scythe, 0.03, 0.07, 0.28, blade, 0, 1.18, 0.92, -0.95); // curved blade (3 pieces)
  // the burlap sack head, tied at the neck, a floppy hat, straw everywhere
  const neck = pv(torso, 0, 0.9, 0);
  bx(neck, 0.24, 0.08, 0.24, rope, 0, 0.04, 0);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; bx(neck, 0.03, 0.2, 0.03, straw, Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); }
  const head = pv(neck, 0, 0.08, 0);
  bx(head, 0.5, 0.52, 0.46, fronted(burlap, bface), 0, 0.26, 0);
  bx(head, 0.3, 0.1, 0.3, burlap, 0, 0.56, 0); // gathered top
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.04, 0.01, eyeMat, sd * 0.11, 0.36, 0.235)));
  for (const sd of [-1, 1]) halo(head, '#ffb040', 0.14, sd * 0.11, 0.36, 0.245);
  bx(head, 0.9, 0.04, 0.84, hatM, 0, 0.6, 0); bx(head, 0.42, 0.26, 0.42, hatM, 0, 0.74, 0, 0, 0.2, 0.12); bx(head, 0.22, 0.14, 0.22, hatM, 0.06, 0.9, 0, 0, 0.4, 0.3);
  for (let k = 0; k < 6; k++) bx(head, 0.03, 0.18, 0.03, straw, -0.36 + k * 0.14, 0.5, 0.36 - (k % 2) * 0.72, 0.6 * (k % 2 ? -1 : 1), 0, 0);
  let ph = Math.random() * 6;
  return api(g, 2.9, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.2);
    ph += dt * (0.8 + sp * 1.5);
    const w = Math.sin(ph) * mv;
    // a stiff lurching walk: whole body rocks side to side
    legs.forEach(([a, b], i) => { a.rotation.x = (i ? -w : w) * 0.45; b.rotation.x = 0; });
    root.rotation.z = Math.sin(ph) * 0.08 * mv;
    torso.rotation.x = 0.15 + Math.sin(t * 1.1) * 0.03;
    strips.forEach((p, i) => { p.rotation.x = Math.sin(t * 2 + i) * 0.15 + mv * 0.2; });
    armL.rotation.x = -w * 0.4 + Math.sin(t * 1.3) * 0.05; armL.rotation.z = 0.15;
    const at = s.attack || 0;
    // scythe held up and back; the attack is a big sideways sweep
    armR.rotation.set(-0.5 + w * 0.15, 0, -0.25); foreR.rotation.x = -0.6; scythe.rotation.set(0, 0, 0);
    if (at > 0) { const wind = at < 0.4 ? at / 0.4 : 1, sw = at < 0.4 ? 0 : (at - 0.4) / 0.6; armR.rotation.set(-1.4 * wind + sw * 0.8, -1.2 * sw, -0.9 * wind + sw * 1.6); scythe.rotation.z = -0.4 * wind + sw * 0.6; }
    track(head, s, dt, 0.8, 0.3, 4);
    head.rotation.z = Math.sin(t * 0.7) * 0.2 + 0.1; // a broken-neck tilt
  }, head);
}

// ───────── 🌑 The Shroud ─────────
// layered, torn black cloth floating above the ground; a deep hood with a faint pale face; long bony fingers; wisps
let softTex = null;
function softDot() {
  if (softTex) return softTex;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}
function shroud() {
  const g = new THREE.Group();
  const cloth = P.shroudCloth(); cloth.emissive = new THREE.Color('#0a0712');
  const faceMat = P.shroudFace().clone(); faceMat.transparent = true;
  const bone = P.pale();
  const inner = new THREE.MeshBasicMaterial({ color: '#020103', transparent: true });
  const eyeMat = eyeM('#c8d0ff', { transparent: true });
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 1.75, 0);
  // the hood: stacked and leaning forward, with a dark opening and the face set back inside it
  const hood = pv(body, 0, 0.82, 0.02);
  bx(hood, 0.62, 0.62, 0.56, cloth, 0, 0.12, -0.04);
  bx(hood, 0.5, 0.16, 0.5, cloth, 0, 0.5, -0.08, -0.2);
  bx(hood, 0.3, 0.12, 0.3, cloth, 0, 0.62, -0.2, -0.5); // the pointed tip falling back
  bx(hood, 0.68, 0.1, 0.2, cloth, 0, 0.42, 0.22, 0.25); // the brow of the hood, hanging over the face
  for (const sd of [-1, 1]) bx(hood, 0.08, 0.56, 0.24, cloth, sd * 0.29, 0.08, 0.22);
  bx(hood, 0.46, 0.5, 0.04, inner, 0, 0.1, 0.25); // the black inside of the hood
  keep(bx(hood, 0.3, 0.36, 0.02, faceMat, 0, 0.06, 0.27));
  const eyes = [-1, 1].map((sd) => keep(bx(hood, 0.035, 0.03, 0.01, eyeMat, sd * 0.05, 0.11, 0.285)));
  const halos = [-1, 1].map((sd) => halo(hood, '#9aa8ff', 0.14, sd * 0.05, 0.11, 0.29));
  // a wide ragged cape over the shoulders, then 3 rings of strips flaring out and down
  bx(body, 1.0, 0.36, 0.62, cloth, 0, 0.62, -0.02);
  for (const sd of [-1, 1]) bx(body, 0.4, 0.7, 0.05, cloth, sd * 0.5, 0.35, 0, 0, 0, sd * 0.35);
  const strips = [];
  for (let ring = 0; ring < 3; ring++) {
    const n = 8 + ring * 2, rad = 0.3 + ring * 0.12, len = 0.8 + ring * 0.35;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.37;
      const p = pv(body, Math.sin(a) * rad, 0.5 - ring * 0.22, Math.cos(a) * rad * 0.8);
      p.rotation.order = 'YXZ'; p.rotation.y = a;
      const l = len * (0.7 + ((i * 7 + ring * 3) % 5) * 0.12), w = 0.1 + ((i * 3 + ring) % 3) * 0.05;
      bx(p, w, l, 0.025, cloth, 0, -l / 2, 0);
      strips.push({ p, i, ring, flare: 0.12 + ring * 0.14 });
    }
  }
  // long sleeves reaching forward, with bony 4-finger hands
  const arms = [-1, 1].map((sd) => {
    const a = pv(body, sd * 0.48, 0.7, 0.05);
    bx(a, 0.22, 0.9, 0.22, cloth, 0, -0.45, 0); bx(a, 0.34, 0.32, 0.04, cloth, 0, -0.86, 0.1); bx(a, 0.3, 0.2, 0.3, cloth, 0, -0.84, 0);
    const hand = pv(a, 0, -0.98, 0.06); bx(hand, 0.1, 0.1, 0.06, bone, 0, -0.03, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.026, -0.08, 0); bx(f, 0.018, 0.24, 0.018, bone, 0, -0.12, 0); const f2 = pv(f, 0, -0.24, 0); bx(f2, 0.015, 0.2, 0.015, bone, 0, -0.1, 0); fingers.push([f, f2]); }
    return { a, fingers };
  });
  // wisps: soft dark puffs drifting up off the cloth
  const N = 50, pos = new Float32Array(N * 3), life = new Float32Array(N);
  for (let i = 0; i < N; i++) life[i] = Math.random();
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: '#2a2238', size: 0.35, map: softDot(), transparent: true, opacity: 0.7, depthWrite: false });
  const wisps = new THREE.Points(pg, pm); wisps.frustumCulled = false; wisps.userData.keep = true; root.add(wisps);
  let vis = 1;
  return api(g, 3.1, 0.55, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0;
    body.position.y = 1.75 + Math.sin(t * 1.6) * 0.1; // it floats
    body.rotation.x = Math.min(0.35, sp * 0.06);
    strips.forEach(({ p, i, ring, flare }) => { p.rotation.x = flare + Math.sin(t * 2.2 + i * 0.7 + ring) * 0.14 + sp * 0.05 * (1 + ring * 0.5); p.rotation.z = Math.cos(t * 1.7 + i) * 0.08; });
    arms.forEach(({ a, fingers }, i) => {
      a.rotation.x = -0.45 + Math.sin(t * 1.2 + i * 2) * 0.1 - Math.sin(at * Math.PI) * 1.3; a.rotation.z = (i ? -1 : 1) * 0.12;
      fingers.forEach(([f, f2], k) => { const c = 0.25 + Math.sin(t * 2.5 + k + i) * 0.2; f.rotation.x = c; f2.rotation.x = c * 1.2; });
    });
    track(hood, s, dt, 0.8, 0.4, 3);
    // 🔦 light shows it; in the dark it nearly vanishes (s.lit 0..1)
    const want = 0.12 + Math.min(1, (s.lit ?? 0.3) + (at ? 0.5 : 0)) * 0.85;
    vis += (want - vis) * Math.min(1, dt * 4);
    cloth.opacity = 0.95 * vis; inner.opacity = vis; faceMat.opacity = Math.min(1, vis * 1.2); eyeMat.opacity = Math.max(0.5, vis); pm.opacity = 0.7 * vis;
    halos.forEach((h) => (h.material.opacity = 0.6 + Math.sin(t * 3) * 0.2));
    for (let i = 0; i < N; i++) {
      life[i] += dt * 0.5;
      if (life[i] > 1) { life[i] = 0; const a = Math.random() * 6.28, r = 0.25 + Math.random() * 0.5; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.4 + Math.random() * 1.6; pos[i * 3 + 2] = Math.sin(a) * r; }
      pos[i * 3 + 1] += dt * 0.45; pos[i * 3] += Math.sin(t + i) * dt * 0.12;
    }
    pg.attributes.position.needsUpdate = true;
  }, hood);
}

// ───────── 🗿 Lurking Gargoyle ─────────
function gargoyle() {
  const g = new THREE.Group();
  const st = P.stone(), sd = P.stoneDark(), wing = P.wingSkin(), horn = P.horn();
  const eyeMat = eyeM('#3a2a20');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.72, -0.1);
  // crouched legs: thigh forward, shin back, clawed feet
  const legs = [-1, 1].map((s2) => {
    const a = pv(hips, s2 * 0.26, 0, 0); bx(a, 0.26, 0.5, 0.3, st, 0, -0.1, 0.2, -1.0);
    const b = pv(a, 0, -0.2, 0.42); bx(b, 0.2, 0.5, 0.22, st, 0, -0.25, -0.05, 0.5);
    const foot = pv(b, 0, -0.5, 0.05); bx(foot, 0.26, 0.1, 0.3, sd, 0, -0.02, 0.06);
    for (let k = 0; k < 3; k++) bx(foot, 0.06, 0.06, 0.14, horn, (k - 1) * 0.08, -0.03, 0.26, 0.3);
    return [a, b];
  });
  const torso = pv(hips, 0, 0.1, 0);
  bx(torso, 0.7, 0.75, 0.55, st, 0, 0.38, 0.05, 0.25);
  bx(torso, 0.86, 0.26, 0.5, st, 0, 0.78, 0.12, 0.25); // heavy shoulders
  for (let k = 0; k < 4; k++) bx(torso, 0.1, 0.14, 0.1, horn, 0, 0.8 - k * 0.18, -0.24 - k * 0.04, -0.6); // spine ridges
  // tail with a spade end
  let tp = pv(torso, 0, 0.05, -0.28); const tail = [];
  for (let k = 0; k < 4; k++) { bx(tp, 0.12 - k * 0.02, 0.12 - k * 0.02, 0.3, st, 0, 0, -0.15); tail.push(tp); tp = pv(tp, 0, 0, -0.3); }
  bx(tp, 0.04, 0.24, 0.24, sd, 0, 0, -0.08, 0.78);
  // arms resting on the knees, big claws
  const arms = [-1, 1].map((s2) => { const a = pv(torso, s2 * 0.45, 0.78, 0.2); bx(a, 0.18, 0.5, 0.2, st, 0, -0.25, 0); const b = pv(a, 0, -0.48, 0); bx(b, 0.16, 0.42, 0.18, st, 0, -0.2, 0); for (let k = 0; k < 3; k++) bx(b, 0.04, 0.16, 0.05, horn, (k - 1) * 0.055, -0.46, 0.06, 0.5); return [a, b]; });
  // big stone wings: bone arm + 4 fingers with membrane panels
  const wings = [-1, 1].map((s2) => {
    const base = pv(torso, s2 * 0.3, 0.8, -0.2);
    bx(base, 0.1, 0.1, 0.6, sd, 0, 0, -0.3);
    const tip = pv(base, 0, 0, -0.6);
    const panels = [];
    for (let k = 0; k < 4; k++) {
      const f = pv(tip, 0, 0, 0); f.rotation.x = -0.6 + k * 0.45;
      bx(f, 0.06, 0.06, 0.9 - k * 0.1, sd, 0, 0, -(0.9 - k * 0.1) / 2);
      bx(f, 0.03, 0.42, 0.85 - k * 0.1, wing, 0, -0.2, -(0.85 - k * 0.1) / 2);
      panels.push(f);
    }
    return { base, tip, panels };
  });
  // the head: brow, snout with fangs, curled horns, pointed ears
  const neck = pv(torso, 0, 0.9, 0.3);
  const head = pv(neck, 0, 0.05, 0);
  bx(head, 0.46, 0.38, 0.44, st, 0, 0.14, 0);
  bx(head, 0.5, 0.1, 0.12, sd, 0, 0.3, 0.2); // heavy brow
  bx(head, 0.28, 0.18, 0.24, st, 0, 0.06, 0.32); // snout
  bx(head, 0.06, 0.05, 0.05, sd, -0.07, 0.12, 0.45); bx(head, 0.06, 0.05, 0.05, sd, 0.07, 0.12, 0.45); // nostrils
  const jaw = pv(head, 0, -0.04, 0.12); bx(jaw, 0.26, 0.08, 0.3, sd, 0, -0.04, 0.12);
  for (const s2 of [-1, 1]) { bx(head, 0.04, 0.1, 0.04, glowM('h15fang', '#d8d0c0'), s2 * 0.09, -0.04, 0.42); bx(jaw, 0.035, 0.08, 0.035, glowM('h15fang', '#d8d0c0'), s2 * 0.05, 0.04, 0.24); }
  const eyes = [-1, 1].map((s2) => keep(bx(head, 0.08, 0.04, 0.02, eyeMat, s2 * 0.12, 0.22, 0.225)));
  const halos = [-1, 1].map((s2) => halo(head, '#ff7a2a', 0.2, s2 * 0.12, 0.22, 0.24));
  for (const s2 of [-1, 1]) {
    let h = pv(head, s2 * 0.18, 0.32, -0.05);
    for (let k = 0; k < 4; k++) { bx(h, 0.1 - k * 0.02, 0.2, 0.1 - k * 0.02, horn, 0, 0.1, 0); h.rotation.set(k ? -0.45 : -0.3, 0, -s2 * (k ? 0.3 : 0.7)); h = pv(h, 0, 0.18, 0); }
    bx(head, 0.06, 0.2, 0.12, st, s2 * 0.26, 0.24, -0.02, 0, 0, -s2 * 0.6); // ears
  }
  return api(g, 2.2, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, awake = s.alert ? 1 : 0, sp = s.speed || 0;
    const flap = awake ? Math.sin(t * 9) : 0;
    wings.forEach(({ base, tip, panels }, i) => {
      const sgn = i ? -1 : 1;
      base.rotation.set(0.2 - awake * 0.4, sgn * (0.5 + awake * (0.6 + flap * 0.5)), sgn * (0.2 + awake * 0.3));
      tip.rotation.y = sgn * (-1.9 + awake * (1.6 + flap * 0.3)); // folded tight as a statue, spread when awake
      panels.forEach((f, k) => { f.rotation.x = -0.6 + k * (0.2 + awake * 0.3); });
    });
    torso.rotation.x = awake ? 0.35 + sp * 0.05 : 0.1;
    legs.forEach(([a, b], i) => { a.rotation.x = awake ? 0.6 + Math.sin(t * 9 + i) * 0.15 : 0; b.rotation.x = awake ? -0.4 : 0; });
    tail.forEach((p, k) => { p.rotation.x = awake ? 0.3 + Math.sin(t * 4 + k) * 0.15 : 0.5; p.rotation.y = awake ? Math.sin(t * 3 + k) * 0.2 : 0.25; });
    const at = s.attack || 0;
    arms.forEach(([a, b]) => { a.rotation.x = awake ? -0.6 - Math.sin(at * Math.PI) * 1.2 : -0.3; b.rotation.x = awake ? -0.6 : -0.9; });
    jaw.rotation.x = awake ? 0.15 + Math.sin(at * Math.PI) * 0.6 : 0;
    eyeMat.color.set(awake ? 0xff6a2a : 0x2a221c);
    halos.forEach((h) => (h.visible = !!awake));
    if (awake) track(head, s, dt, 0.8, 0.5, 5); else head.rotation.set(0.15, 0, 0);
  }, head);
}

// ───────── 🐀 Rat Mimicer ─────────
// two rigs: a cute little rat, and the tall rat-thing it UNFOLDS into (s.reveal 0→1 stretches one into the other)
function ratMimic() {
  const g = new THREE.Group();
  const fur = P.ratFur(), dark = P.ratFurDark(), pink = P.ratPink(), tooth = P.tooth(), claw = P.claw(), gum = P.gum();
  const eyeMat = eyeM('#141010');
  const glowCol = new THREE.Color('#ff3030'), black = new THREE.Color('#141010');
  // --- the little rat ---
  const small = pv(g, 0, 0, 0);
  const sBody = pv(small, 0, 0.15, 0);
  bx(sBody, 0.22, 0.17, 0.36, fur, 0, 0, 0); bx(sBody, 0.16, 0.05, 0.3, dark, 0, -0.08, 0); bx(sBody, 0.18, 0.06, 0.2, fur, 0, 0.1, -0.04);
  const sLegs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => { const p = pv(sBody, a * 0.09, -0.04, b * 0.12); bx(p, 0.05, 0.1, 0.05, fur, 0, -0.05, 0); bx(p, 0.06, 0.02, 0.08, pink, 0, -0.1, 0.02); return p; });
  const sHead = pv(sBody, 0, 0.04, 0.2);
  bx(sHead, 0.16, 0.13, 0.14, fur, 0, 0, 0.02); bx(sHead, 0.1, 0.08, 0.1, fur, 0, -0.02, 0.12); bx(sHead, 0.045, 0.04, 0.03, pink, 0, -0.01, 0.18);
  for (const s2 of [-1, 1]) { bx(sHead, 0.08, 0.08, 0.02, pink, s2 * 0.07, 0.1, -0.02); bx(sHead, 0.12, 0.006, 0.006, dark, s2 * 0.07, -0.02, 0.15, 0, s2 * 0.4, 0); bx(sHead, 0.028, 0.028, 0.01, glowM('h15ratBead', '#0a0606'), s2 * 0.05, 0.03, 0.095); }
  const sTail = []; let st = pv(sBody, 0, 0.02, -0.18);
  for (let i = 0; i < 5; i++) { bx(st, 0.025, 0.025, 0.1, pink, 0, 0, -0.05); sTail.push(st); st = pv(st, 0, 0, -0.1); }
  // --- the rat-thing (about 2.6 tall): digitigrade legs, hunched furry body, long arms with claws, big head with a hinged jaw ---
  const big = pv(g, 0, 0, 0);
  const hips = pv(big, 0, 1.2, -0.1);
  const legs = [-1, 1].map((s2) => {
    const a = pv(hips, s2 * 0.2, 0, 0); bx(a, 0.2, 0.6, 0.26, fur, 0, -0.26, 0.08, 0.35); // thick furry thigh, forward
    const b = pv(a, 0, -0.5, 0.2); bx(b, 0.12, 0.55, 0.14, fur, 0, -0.26, -0.06, -0.55); // shin, back
    const c = pv(b, 0, -0.5, -0.22); bx(c, 0.08, 0.32, 0.08, pink, 0, -0.14, 0.04, 0.3); // long rat foot
    bx(c, 0.14, 0.05, 0.22, pink, 0, -0.3, 0.12); for (let k = 0; k < 3; k++) bx(c, 0.025, 0.025, 0.1, claw, (k - 1) * 0.045, -0.31, 0.27);
    return [a, b, c];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.6, 0.62, 0.5, fur, 0, 0.3, 0.02, 0.3);
  bx(torso, 0.66, 0.42, 0.52, fur, 0, 0.72, 0.18, 0.5); // a hunched, heavy back
  bx(torso, 0.42, 0.5, 0.06, dark, 0, 0.32, 0.27, 0.3); // darker belly
  for (let k = 0; k < 5; k++) bx(torso, 0.06, 0.08, 0.08, dark, 0, 0.95 - k * 0.15, -0.05 - k * 0.07, -0.8); // bony spine bumps
  const tail = []; let tp = pv(torso, 0, 0.05, -0.24);
  for (let i = 0; i < 7; i++) { const w = 0.1 - i * 0.012; bx(tp, w, w, 0.24, pink, 0, 0, -0.12); tail.push(tp); tp = pv(tp, 0, 0, -0.24); }
  const arms = [-1, 1].map((s2) => {
    const a = pv(torso, s2 * 0.36, 0.82, 0.32); bx(a, 0.14, 0.55, 0.16, fur, 0, -0.27, 0);
    const b = pv(a, 0, -0.55, 0); bx(b, 0.11, 0.55, 0.12, fur, 0, -0.27, 0);
    const h = pv(b, 0, -0.56, 0); bx(h, 0.14, 0.1, 0.12, pink, 0, -0.03, 0);
    const cl = []; for (let k = 0; k < 4; k++) { const c = pv(h, (k - 1.5) * 0.035, -0.07, 0.03); bx(c, 0.02, 0.2, 0.02, claw, 0, -0.1, 0); c.rotation.x = -0.4; cl.push(c); }
    return { a, b, cl };
  });
  const neck = pv(torso, 0, 0.92, 0.42);
  bx(neck, 0.24, 0.3, 0.24, fur, 0, 0.1, 0.04, 0.6);
  const head = pv(neck, 0, 0.22, 0.14);
  bx(head, 0.42, 0.34, 0.38, fur, 0, 0.06, 0.02);
  bx(head, 0.26, 0.2, 0.34, fur, 0, 0.0, 0.3); // the long snout
  bx(head, 0.1, 0.08, 0.06, pink, 0, 0.04, 0.48);
  for (const s2 of [-1, 1]) { bx(head, 0.2, 0.22, 0.04, pink, s2 * 0.2, 0.3, -0.04, 0, 0, -s2 * 0.3); bx(head, 0.26, 0.008, 0.008, dark, s2 * 0.15, -0.0, 0.42, 0, s2 * 0.5, 0); }
  bx(head, 0.05, 0.08, 0.03, tooth, -0.03, -0.1, 0.47); bx(head, 0.05, 0.08, 0.03, tooth, 0.03, -0.1, 0.47); // the two big front teeth
  bx(head, 0.24, 0.04, 0.3, gum, 0, -0.08, 0.3);
  const jaw = pv(head, 0, -0.1, 0.18); bx(jaw, 0.22, 0.06, 0.3, fur, 0, -0.04, 0.12); bx(jaw, 0.2, 0.02, 0.28, gum, 0, -0.005, 0.12);
  for (let i = 0; i < 7; i++) for (const s2 of [-1, 1]) bx(jaw, 0.018, 0.05, 0.018, tooth, s2 * 0.085, 0.02, 0.0 + i * 0.04);
  const eyes = [-1, 1].map((s2) => keep(bx(head, 0.06, 0.05, 0.02, eyeMat, s2 * 0.12, 0.13, 0.215)));
  const halos = [-1, 1].map((s2) => halo(head, '#ff3030', 0.2, s2 * 0.12, 0.13, 0.23));
  let ph = Math.random() * 6;
  const api0 = api(g, 0.4, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0;
    const r = Math.max(0, Math.min(1, s.reveal ?? 1));
    ph += dt * (2 + sp * (r > 0.5 ? 1.4 : 4));
    // 🔁 unfolding: the little rat stretches up and thins out while the rat-thing grows out of it
    const k = r < 0.5 ? 0 : (r - 0.5) / 0.5;
    small.visible = r < 0.85; big.visible = r > 0.15;
    small.scale.set(1 - r * 0.6, 1 + r * 4, 1 - r * 0.4);
    big.scale.set(0.25 + k * 0.75, Math.max(0.05, r), 0.25 + k * 0.75);
    const w = Math.sin(ph) * Math.min(1, sp / 1.5);
    sLegs.forEach((p, i) => (p.rotation.x = (i % 3 ? w : -w) * 0.6));
    sHead.rotation.set(Math.sin(t * 7) * 0.08, Math.sin(t * 1.7) * 0.3, 0);
    sTail.forEach((p, i) => { p.rotation.y = Math.sin(t * 4 + i) * 0.25; p.rotation.x = 0.08; });
    const W = Math.sin(ph) * Math.min(1, sp / 2.5);
    legs.forEach(([a, b, c], i) => { const ww = i ? -W : W; a.rotation.x = ww * 0.5; b.rotation.x = Math.max(0, ww) * 0.5; c.rotation.x = -ww * 0.3; });
    hips.position.y = 1.2 + Math.abs(Math.cos(ph)) * 0.06 * Math.min(1, sp / 2.5) + Math.sin(t * 1.3) * 0.02;
    torso.rotation.x = 0.1 + Math.sin(t * 1.3) * 0.03;
    arms.forEach(({ a, b, cl }, i) => { a.rotation.x = -0.2 + (i ? W : -W) * 0.4 - Math.sin(at * Math.PI) * 1.6; b.rotation.x = -0.5; cl.forEach((c, j) => (c.rotation.x = -0.4 + Math.sin(t * 5 + j + i) * 0.15)); });
    tail.forEach((p, i) => { p.rotation.x = 0.12 - i * 0.02; p.rotation.y = Math.sin(t * 2.4 + i * 0.6) * 0.2; });
    jaw.rotation.x = 0.25 + Math.sin(t * 2.2) * 0.08 + Math.sin(at * Math.PI) * 0.7;
    eyeMat.color.copy(black).lerp(glowCol, r);
    halos.forEach((h) => (h.visible = r > 0.4));
    if (r > 0.5) track(head, s, dt, 0.9, 0.4, 6);
    api0.height = 0.4 + r * 2.3;
  }, head);
  return api0;
}

// ───────── 🎭 Mask Stalker ─────────
// a skinny black thing with very long arms and hooked claws, wearing a blocky mask of a PLAYER's face (yours)
function maskStalker() {
  const g = new THREE.Group();
  const black = P.blackSkin(), bone = mat('h15msBone', 16, (g2, s2, r) => { fill(g2, s2, ['#d8d2c4', '#cfc8b8', '#e2dccf'], r); g2.fillStyle = '#9a9282'; g2.fillRect(0, s2 - 3, s2, 3); }, { glowAmt: 0.3 });
  const maskCanvas = document.createElement('canvas'); maskCanvas.width = maskCanvas.height = 32;
  const mtex = new THREE.CanvasTexture(maskCanvas); mtex.magFilter = mtex.minFilter = THREE.NearestFilter; mtex.colorSpace = THREE.SRGBColorSpace;
  const maskMat = new THREE.MeshLambertMaterial({ map: mtex, emissiveMap: mtex, emissive: new THREE.Color(0.3, 0.3, 0.3) });
  const maskSide = new THREE.MeshLambertMaterial({ color: '#c8956c', emissive: new THREE.Color(0.1, 0.08, 0.06) });
  const hair = new THREE.MeshLambertMaterial({ color: '#3a2618', emissive: new THREE.Color(0.04, 0.03, 0.02) });
  const scarf = new THREE.MeshLambertMaterial({ color: '#4f7cac', emissive: new THREE.Color(0.05, 0.05, 0.05) });
  function paintMask(skin) {
    const c = maskCanvas.getContext('2d'), r = rng(7), base = new THREE.Color(skin);
    const px = (x, y, k) => { c.fillStyle = `rgb(${Math.min(255, base.r * 255 * k) | 0},${Math.min(255, base.g * 255 * k) | 0},${Math.min(255, base.b * 255 * k) | 0})`; c.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px(x, y, 0.92 + r() * 0.12);
    c.fillStyle = '#3a2618'; c.fillRect(0, 0, 32, 7); c.fillRect(0, 7, 4, 3); c.fillRect(28, 7, 4, 3); // a blocky player hairline
    c.fillStyle = '#000'; c.fillRect(6, 14, 7, 5); c.fillRect(19, 14, 7, 5); // empty eye holes where the player's eyes would be
    for (let x = 12; x < 20; x++) px(x, 21, 0.75); // nose shadow
    c.fillStyle = 'rgba(60,20,20,0.7)'; c.fillRect(11, 25, 10, 2); // a flat, blank mouth
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 31, 32, 1); c.fillRect(0, 0, 1, 32); c.fillRect(31, 0, 1, 32);
    mtex.needsUpdate = true;
  }
  paintMask('#c8956c');
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.3, 0);
  const legs = [-1, 1].map((s2) => { const a = pv(hips, s2 * 0.11, 0, 0); bx(a, 0.1, 0.68, 0.1, black, 0, -0.34, 0); const b = pv(a, 0, -0.68, 0); bx(b, 0.08, 0.64, 0.08, black, 0, -0.32, 0); const f = pv(b, 0, -0.64, 0); bx(f, 0.09, 0.05, 0.24, black, 0, -0.02, 0.07); for (let k = 0; k < 3; k++) bx(f, 0.022, 0.022, 0.12, bone, (k - 1) * 0.035, -0.03, 0.24); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.26, 0.46, 0.16, black, 0, 0.23, 0);
  bx(torso, 0.4, 0.46, 0.22, black, 0, 0.66, 0.02);
  bx(torso, 0.66, 0.12, 0.22, black, 0, 0.9, 0.0); // too-wide, sharp shoulders
  for (const s2 of [-1, 1]) bx(torso, 0.1, 0.16, 0.1, black, s2 * 0.32, 0.98, 0, 0, 0, s2 * 0.4);
  for (let k = 0; k < 4; k++) bx(torso, 0.07, 0.06, 0.06, black, 0, 0.36 + k * 0.14, -0.11);
  bx(torso, 0.3, 0.1, 0.26, scarf, 0, 0.98, 0.02);
  const scarfTail = pv(torso, 0.08, 0.95, -0.12); bx(scarfTail, 0.1, 0.5, 0.03, scarf, 0, -0.25, 0); bx(scarfTail, 0.08, 0.06, 0.03, scarf, 0.02, -0.53, 0);
  const arms = [-1, 1].map((s2) => {
    const a = pv(torso, s2 * 0.35, 0.92, 0); bx(a, 0.08, 0.78, 0.08, black, 0, -0.39, 0);
    const b = pv(a, 0, -0.78, 0); bx(b, 0.07, 0.74, 0.07, black, 0, -0.37, 0);
    const hand = pv(b, 0, -0.74, 0); bx(hand, 0.11, 0.12, 0.06, black, 0, -0.05, 0);
    const claws = [];
    for (let k = 0; k < 4; k++) { const c1 = pv(hand, (k - 1.5) * 0.03, -0.1, 0.01); bx(c1, 0.02, 0.24, 0.02, bone, 0, -0.12, 0); const c2 = pv(c1, 0, -0.24, 0); bx(c2, 0.016, 0.2, 0.016, bone, 0, -0.1, 0); claws.push([c1, c2]); }
    return { a, b, claws };
  });
  const neck = pv(torso, 0, 1.0, 0.02); bx(neck, 0.07, 0.16, 0.07, black, 0, 0.08, 0);
  const head = pv(neck, 0, 0.14, 0);
  bx(head, 0.3, 0.36, 0.3, black, 0, 0.18, -0.04);
  for (let k = 0; k < 6; k++) bx(head, 0.05, 0.36 + (k % 3) * 0.12, 0.03, black, -0.14 + k * 0.056, 0.0, -0.18, 0.15, 0, 0); // stringy black hair down the back
  // the mask: a thick blocky player head-front with a hair block and a strap, tilted a little
  const mask = pv(head, 0, 0.2, 0.17); mask.rotation.z = 0.07;
  bx(mask, 0.44, 0.44, 0.06, fronted(maskSide, maskMat), 0, 0, 0);
  bx(mask, 0.44, 0.07, 0.07, hair, 0, 0.2, -0.01);
  bx(mask, 0.46, 0.02, 0.02, glowM('h15strap', '#1a1410'), 0, 0.02, -0.06);
  const eyes = [-1, 1].map((s2) => keep(bx(mask, 0.016, 0.016, 0.01, eyeMat, s2 * 0.088, 0.03, 0.02))); // pinprick eyes far back in the holes
  for (const s2 of [-1, 1]) halo(mask, '#ffffff', 0.07, s2 * 0.088, 0.03, 0.03);
  let ph = Math.random() * 6, jerk = 0, jerkT = 0;
  const a0 = api(g, 2.8, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.5), at = s.attack || 0;
    ph += dt * (1 + sp * 1.7);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.6 - 0.1; b.rotation.x = 0.2 + Math.max(0, ww) * 0.8; });
    torso.rotation.x = 0.32 + Math.sin(t * 1.1) * 0.03 + mv * 0.15;
    hips.position.y = 1.3 - mv * 0.08 + Math.abs(Math.cos(ph)) * 0.04 * mv;
    jerkT -= dt; if (jerkT <= 0) { jerkT = 0.6 + Math.random() * 2.2; jerk = (Math.random() - 0.5) * 0.5; }
    arms.forEach(({ a, b, claws }, i) => {
      a.rotation.x = -w * (i ? -0.5 : 0.5) + 0.2; a.rotation.z = (i ? -1 : 1) * (0.14 + Math.sin(t * 0.9 + i) * 0.04); b.rotation.x = -0.3;
      claws.forEach(([c1, c2], k) => { c1.rotation.x = -0.15 + Math.sin(t * 3 + k + i * 2) * 0.12; c2.rotation.x = -0.55; c1.rotation.z = (k - 1.5) * 0.12; });
    });
    if (at > 0) { const wind = at < 0.35 ? at / 0.35 : 1 - (at - 0.35) / 0.65; arms.forEach(({ a, b, claws }) => { a.rotation.x = -2.4 * wind; b.rotation.x = -0.6 * wind; claws.forEach(([c1]) => { c1.rotation.x = 0.4 * wind; }); }); }
    track(head, s, dt, 1.0, 0.5, 8);
    head.rotation.z = jerk * (jerkT > 0.4 ? 1 : 0);
  }, head);
  a0.setMaskColors = (skin, jacket) => { maskSide.color.set(skin).multiplyScalar(0.85); scarf.color.set(jacket); paintMask(skin); };
  return a0;
}

// ───────── 🕳️ The Dark ─────────
// a tall wraith made of black smoke: churning puffs, a hooded top with two white eyes, long tendrils reaching out
function theDark() {
  const g = new THREE.Group();
  const smoke = P.smoke(), soft = P.smokeSoft();
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const ico = new THREE.IcosahedronGeometry(0.5, 1);
  const blobs = [];
  const prof = [[0.35, 0.5], [0.7, 0.62], [1.05, 0.7], [1.4, 0.66], [1.75, 0.55], [2.1, 0.5], [2.4, 0.44]];
  prof.forEach(([y, r], i) => { for (let k = 0; k < 2; k++) { const a = k * 2.1 + i; const m = new THREE.Mesh(ico, k ? soft : smoke); m.userData.keep = true; const base = new THREE.Vector3(Math.cos(a) * r * 0.35, y, Math.sin(a) * r * 0.25); m.position.copy(base); m.scale.setScalar(r * (0.8 + k * 0.15)); root.add(m); blobs.push({ m, base, ph: Math.random() * 6, s: m.scale.x }); } });
  const headP = pv(root, 0, 2.35, 0.05);
  const eyes = [-1, 1].map((s2) => keep(bx(headP, 0.1, 0.055, 0.02, eyeMat, s2 * 0.13, 0.02, 0.32)));
  for (const s2 of [-1, 1]) halo(headP, '#ffffff', 0.38, s2 * 0.13, 0.02, 0.34);
  const tendrils = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, y = i % 2 ? 1.0 : 1.8, up = i % 2 ? -0.5 : 0.35;
    let p = pv(root, Math.cos(a) * 0.3, y, Math.sin(a) * 0.25);
    p.rotation.order = 'YXZ'; p.rotation.set(up, Math.PI / 2 - a, 0);
    const links = [];
    for (let k = 0; k < 6; k++) { const sz = 0.28 - k * 0.035; const m = new THREE.Mesh(ico, k < 2 ? smoke : soft); m.userData.keep = true; m.scale.set(sz, sz, sz * 1.8); m.position.z = 0.18; p.add(m); links.push(p); p = pv(p, 0, 0, 0.28); }
    tendrils.push({ links, i });
  }
  const N = 90, pos = new Float32Array(N * 3), life = new Float32Array(N);
  for (let i = 0; i < N; i++) life[i] = Math.random();
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: '#050407', size: 0.7, map: softDot(), transparent: true, opacity: 0.6, depthWrite: false });
  const puffs = new THREE.Points(pg, pm); puffs.frustumCulled = false; puffs.userData.keep = true; root.add(puffs);
  let blink = 0;
  return api(g, 2.8, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0;
    root.position.y = Math.sin(t * 0.8) * 0.1;
    blobs.forEach((b) => { b.m.position.set(b.base.x + Math.sin(t * 0.9 + b.ph) * 0.1, b.base.y + Math.cos(t * 0.7 + b.ph) * 0.08, b.base.z + Math.sin(t * 1.1 + b.ph) * 0.08); b.m.scale.setScalar(b.s * (1 + Math.sin(t * 1.3 + b.ph) * 0.12)); b.m.rotation.y += dt * 0.3; });
    tendrils.forEach(({ links, i }) => links.forEach((p, k) => { if (k === 0) { p.scale.setScalar(1 + Math.sin(at * Math.PI) * 0.4); return; } p.rotation.x = Math.sin(t * 1.4 + i + k * 0.55) * 0.32; p.rotation.y = Math.cos(t * 1.1 + i * 1.3 + k * 0.45) * 0.32; }));
    blink -= dt; if (blink < -3 - Math.random() * 3) blink = 0.15;
    eyes.forEach((e) => (e.scale.y = blink > 0 ? 0.1 : 1));
    track(headP, s, dt, 0.6, 0.2, 2);
    for (let i = 0; i < N; i++) {
      life[i] += dt * 0.45;
      if (life[i] > 1) { life[i] = 0; const a = Math.random() * 6.28, r = Math.random() * 0.6; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.2 + Math.random() * 2.3; pos[i * 3 + 2] = Math.sin(a) * r; }
      pos[i * 3] *= 1 + dt * 0.5; pos[i * 3 + 2] *= 1 + dt * 0.5; pos[i * 3 + 1] += dt * 0.2;
    }
    pg.attributes.position.needsUpdate = true;
  }, headP);
}

// ───────── 🌫️ The Fogwalker (v15 redo) ─────────
// a huge thin shape made of fog: a dark bony frame inside see-through mist layers, long reaching arms, mist trailing off it
function fogwalker() {
  const g = new THREE.Group();
  const frame = mat('h15fogBone', 32, (g2, s2, r) => { fill(g2, s2, ['#3a4048', '#343a42', '#40464e'], r, 2); for (let y = 0; y < s2; y += 6) { g2.fillStyle = 'rgba(0,0,0,0.3)'; g2.fillRect(0, y, s2, 2); } }, { glowAmt: 0.12 });
  const fogTex = tex('h15fog', 32, (g2, s2, r) => { for (let y = 0; y < s2; y++) for (let x = 0; x < s2; x++) { const a = 0.35 + r() * 0.3 - (y / s2) * 0.15; g2.fillStyle = `rgba(200,214,228,${a.toFixed(2)})`; g2.fillRect(x, y, 1, 1); } for (let i = 0; i < 8; i++) { g2.clearRect(Math.floor(r() * s2), Math.floor(r() * s2), 2, 4 + Math.floor(r() * 6)); } });
  const fog = new THREE.MeshLambertMaterial({ map: fogTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: new THREE.Color(0.12, 0.13, 0.15) });
  const eyeMat = eyeM('#dff0ff', { transparent: true });
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 2.2, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.16, 0, 0); bx(a, 0.1, 1.1, 0.1, frame, 0, -0.55, 0); bx(a, 0.26, 1.1, 0.26, fog, 0, -0.55, 0); const b = pv(a, 0, -1.1, 0); bx(b, 0.08, 1.1, 0.08, frame, 0, -0.55, 0); bx(b, 0.3, 1.1, 0.3, fog, 0, -0.55, 0); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.3, 1.2, 0.16, frame, 0, 0.6, 0); bx(torso, 0.7, 0.12, 0.2, frame, 0, 1.2, 0);
  bx(torso, 0.62, 1.35, 0.4, fog, 0, 0.65, 0); bx(torso, 0.8, 0.5, 0.5, fog, 0, 1.15, 0);
  const arms = [-1, 1].map((sd) => { const a = pv(torso, sd * 0.38, 1.18, 0); bx(a, 0.08, 1.0, 0.08, frame, 0, -0.5, 0); bx(a, 0.22, 1.0, 0.22, fog, 0, -0.5, 0); const b = pv(a, 0, -1.0, 0); bx(b, 0.07, 1.0, 0.07, frame, 0, -0.5, 0); bx(b, 0.2, 1.0, 0.2, fog, 0, -0.5, 0); for (let k = 0; k < 3; k++) bx(b, 0.025, 0.3, 0.025, frame, (k - 1) * 0.04, -1.12, 0.02); return [a, b]; });
  const head = pv(torso, 0, 1.3, 0.02);
  bx(head, 0.06, 0.2, 0.06, frame, 0, 0.1, 0); bx(head, 0.28, 0.5, 0.26, frame, 0, 0.46, 0); bx(head, 0.42, 0.62, 0.4, fog, 0, 0.46, 0);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.04, 0.02, eyeMat, sd * 0.07, 0.52, 0.14)));
  const halos = [-1, 1].map((sd) => halo(head, '#cfe6ff', 0.26, sd * 0.07, 0.52, 0.16));
  // trailing mist puffs around it
  const N = 46, pos = new Float32Array(N * 3), life = new Float32Array(N);
  for (let i = 0; i < N; i++) life[i] = Math.random();
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: '#c8d6e4', size: 0.9, map: softDot(), transparent: true, opacity: 0.35, depthWrite: false });
  const mist = new THREE.Points(pgeo, pm); mist.frustumCulled = false; mist.userData.keep = true; root.add(mist);
  let ph = Math.random() * 6;
  const a0 = api(g, 4.3, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2);
    ph += dt * (0.6 + sp);
    legs.forEach(([a, b], i) => { const w = Math.sin(ph + i * Math.PI) * mv; a.rotation.x = w * 0.35; b.rotation.x = Math.max(0, -w) * 0.4; });
    root.position.y = Math.sin(t * 1.3) * 0.08 + 0.05;
    torso.rotation.set(0.08 + Math.sin(t * 0.7) * 0.03, 0, Math.sin(t * 0.7) * 0.05);
    arms.forEach(([a, b], i) => { a.rotation.x = Math.sin(t * 0.9 + i * 2) * 0.2 - Math.sin(at * Math.PI) * 1.5; a.rotation.z = (i ? -1 : 1) * (0.1 + Math.sin(t * 0.6 + i) * 0.08); b.rotation.x = -0.25; });
    track(head, s, dt, 0.7, 0.5, 2);
    eyeMat.opacity = 0.6 + Math.sin(t * 2.3) * 0.3; halos.forEach((h) => (h.material.opacity = 0.5 + Math.sin(t * 2.3) * 0.3));
    for (let i = 0; i < N; i++) {
      life[i] += dt * 0.3;
      if (life[i] > 1) { life[i] = 0; const a = Math.random() * 6.28, r = 0.3 + Math.random() * 0.6; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 3.8; pos[i * 3 + 2] = Math.sin(a) * r; }
      pos[i * 3] *= 1 + dt * 0.25; pos[i * 3 + 2] *= 1 + dt * 0.25; pos[i * 3 + 1] += dt * 0.15;
    }
    pgeo.attributes.position.needsUpdate = true;
  }, head);
  a0.group.traverse((o) => { if (o.isMesh && o.material === fog) { o.castShadow = false; o.renderOrder = 2; } });
  return a0;
}

// ───────── 👁️ The Watcher (v15 redo) ─────────
// a tall man in a long dark overcoat who just STANDS there: a too-smooth white face, huge black eyes, a thin smile, long fingers
function watcher() {
  const g = new THREE.Group();
  const coat = P.coat(), coatF = P.coatFront(), pale = P.pale(), trou = P.trousers(), black = P.blackSkin();
  const faceM = mat('h15watchFace', 32, (g2, s2, r) => {
    fill(g2, s2, ['#e8e4dc', '#e2ded6', '#ece8e0'], r, 2);
    for (const cx of [9, 23]) { g2.fillStyle = '#050405'; g2.fillRect(cx - 4, 10, 8, 9); g2.fillRect(cx - 3, 9, 6, 11); g2.fillStyle = '#2a2a2a'; g2.fillRect(cx - 2, 11, 1, 1); }
    g2.fillStyle = '#5a3a3a'; for (let x = 7; x < 25; x++) g2.fillRect(x, 23 + Math.round(Math.sin((x - 7) / 18 * Math.PI) * 2.5), 1, 1); // a thin, wide smile (corners up)
    g2.fillStyle = 'rgba(0,0,0,0.12)'; g2.fillRect(15, 14, 2, 6);
  }, { glowAmt: 0.4 });
  const eyeMat = eyeM('#c8d0c0');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.0, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.13, 0, 0); bx(a, 0.15, 0.55, 0.16, trou, 0, -0.27, 0); const b = pv(a, 0, -0.55, 0); bx(b, 0.13, 0.45, 0.14, trou, 0, -0.22, 0); bx(b, 0.16, 0.08, 0.3, black, 0, -0.46, 0.06); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.8, 0.85, 0.48, coat, 0, -0.05, 0); // flared coat hem around the legs
  bx(torso, 0.66, 1.05, 0.4, fronted(coat, coatF), 0, 0.85, 0);
  bx(torso, 0.86, 0.26, 0.44, coat, 0, 1.42, 0); // square shoulders
  bx(torso, 0.46, 0.3, 0.46, coat, 0, 1.6, -0.02); // tall upturned collar
  for (const sd of [-1, 1]) bx(torso, 0.18, 0.5, 0.06, coat, sd * 0.2, 0.9, 0.22, 0, 0, sd * 0.1); // lapels
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.47, 1.4, 0); bx(a, 0.2, 0.75, 0.22, coat, 0, -0.37, 0);
    const b = pv(a, 0, -0.75, 0); bx(b, 0.18, 0.62, 0.2, coat, 0, -0.31, 0);
    const hand = pv(b, 0, -0.64, 0); bx(hand, 0.12, 0.14, 0.08, pale, 0, -0.06, 0);
    const fingers = []; for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.028, -0.12, 0); bx(f, 0.022, 0.28, 0.022, pale, 0, -0.14, 0); fingers.push(f); }
    return { a, b, fingers };
  });
  const neck = pv(torso, 0, 1.62, 0); bx(neck, 0.13, 0.2, 0.13, pale, 0, 0.1, 0);
  const head = pv(neck, 0, 0.18, 0);
  bx(head, 0.4, 0.54, 0.38, fronted(pale, faceM), 0, 0.28, 0);
  bx(head, 0.42, 0.08, 0.4, black, 0, 0.58, -0.01); // slicked black hair
  bx(head, 0.06, 0.14, 0.06, pale, -0.21, 0.3, 0); bx(head, 0.06, 0.14, 0.06, pale, 0.21, 0.3, 0); // ears
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.025, 0.025, 0.01, eyeMat, sd * 0.11, 0.32, 0.196))); // a glint deep in the black eyes
  return api(g, 3.05, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0;
    torso.scale.y = 1 + Math.sin(t * 0.7) * 0.008; // so still... barely breathing
    arms.forEach(({ a, b, fingers }, i) => { a.rotation.x = -Math.sin(at * Math.PI) * 1.6; a.rotation.z = (i ? -1 : 1) * 0.04; b.rotation.x = -0.05; fingers.forEach((f, k) => (f.rotation.x = 0.1 + Math.sin(t * 1.5 + k + i) * 0.06)); });
    legs.forEach(([a], i) => (a.rotation.x = Math.sin((s.speed || 0) * t * 2 + i * Math.PI) * 0.2 * Math.min(1, s.speed || 0)));
    track(head, s, dt, 1.4, 0.5, 10); // it always looks right at you
  }, head);
}

// ───────── 🦴 Pale Crawler (v15 redo) ─────────
// thin and pale on all fours, elbows high above its back, a long head with a hanging jaw full of needle teeth
function paleCrawler() {
  const g = new THREE.Group();
  const skin = mat('h15crawl', 32, (g2, s2, r) => { fill(g2, s2, ['#d8d0c8', '#cfc6be', '#e0d8d0', '#c8beb6'], r, 2); for (let i = 0; i < 5; i++) { let x = Math.floor(r() * s2), y = 0; g2.fillStyle = 'rgba(120,110,140,0.35)'; while (y < s2) { g2.fillRect(x, y, 1, 1); y++; x += Math.floor(r() * 3) - 1; } } dots(g2, s2, ['#a89e96'], 12, r, 2, 1); }, { glowAmt: 0.3 });
  const tooth = P.tooth(), gum = P.gum();
  const eyeMat = eyeM('#ff4a2c');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 0.7, 0);
  bx(body, 0.38, 0.28, 0.6, skin, 0, 0, 0.3); // chest
  bx(body, 0.26, 0.22, 0.5, skin, 0, 0.02, -0.2); // thin waist
  bx(body, 0.34, 0.26, 0.3, skin, 0, 0, -0.55); // hips
  for (let k = 0; k < 7; k++) bx(body, 0.07, 0.07, 0.08, skin, 0, 0.16, 0.5 - k * 0.16); // spine knobs
  const legs = [];
  for (const [x, z] of [[-1, 0.45], [1, 0.45], [-1, -0.55], [1, -0.55]]) {
    const hip = pv(body, x * 0.2, 0.05, z);
    bx(hip, 0.08, 0.7, 0.08, skin, 0, 0.33, 0);
    const el = pv(hip, 0, 0.66, 0); bx(el, 0.1, 0.1, 0.1, skin, 0, 0, 0); // a knobbly elbow
    bx(el, 0.065, 1.25, 0.065, skin, 0, 0.6, 0);
    const hand = pv(el, 0, 1.22, 0); bx(hand, 0.16, 0.04, 0.12, skin, 0, 0, 0.03);
    for (let k = 0; k < 3; k++) bx(hand, 0.02, 0.02, 0.14, skin, (k - 1) * 0.05, 0, 0.12);
    legs.push({ hip, el, x, hand });
  }
  const head = pv(body, 0, 0.02, 0.62);
  bx(head, 0.1, 0.12, 0.25, skin, 0, 0, 0.08); // neck
  bx(head, 0.3, 0.26, 0.42, skin, 0, 0.02, 0.36); // a long skull
  bx(head, 0.34, 0.06, 0.3, skin, 0, 0.16, 0.3); // brow ridge
  bx(head, 0.3, 0.04, 0.32, gum, 0, -0.11, 0.4);
  for (let i = 0; i < 8; i++) bx(head, 0.018, 0.06, 0.018, tooth, -0.12 + i * 0.034, -0.13, 0.55);
  const jaw = pv(head, 0, -0.12, 0.2); bx(jaw, 0.26, 0.05, 0.4, skin, 0, -0.02, 0.18);
  for (let i = 0; i < 8; i++) bx(jaw, 0.016, 0.06, 0.016, tooth, -0.11 + i * 0.031, 0.03, 0.36);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.03, 0.02, eyeMat, sd * 0.09, 0.08, 0.575)));
  for (const sd of [-1, 1]) halo(head, '#ff4a2c', 0.16, sd * 0.09, 0.08, 0.59);
  let ph = Math.random() * 6;
  const out = api(g, 1.05, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, amt = Math.min(1, sp / 2.5);
    ph += dt * (0.6 + sp) * 5;
    legs.forEach((l, i) => {
      const off = i === 0 || i === 3 ? 0 : Math.PI;
      const sw = Math.round(Math.sin(ph * 1.7 + off + i * 0.4) * 4) / 4 * amt; // skitter: snappy, uneven steps
      l.hip.rotation.set(sw * 0.6, 0, -l.x * (1.1 + Math.max(0, Math.cos(ph + off)) * 0.25 * amt));
      l.el.rotation.z = -l.x * 1.55;
    });
    body.position.y = 0.7 + Math.abs(Math.sin(ph)) * 0.08 * amt + Math.sin(t * 2) * 0.02;
    body.rotation.z = Math.sin(ph) * 0.05 * amt + (Math.sin(t * 23) > 0.8 ? 0.08 * amt : 0);
    jaw.rotation.x = 0.35 + Math.sin(t * 1.7) * 0.1 + Math.sin(at * Math.PI) * 0.6; // hanging open
    track(head, s, dt, 0.8, 0.5, 8);
  }, head);
  out.parts = { body, head, jaw, hands: legs.map((l) => l.hand) }; /* 🧬 v46: the hand-made EVO form hangs its horns / eyes / claws on these */
  return out;
}

// ───────── 🔥 The Cinderdeep mobs (same art kit) ─────────
// rising embers around a model; returns an update(dt, t) function
function embers(parent, n, cols, rad, hgt, y0 = 0, size = 0.12) {
  const pos = new Float32Array(n * 3), life = new Float32Array(n);
  for (let i = 0; i < n; i++) life[i] = Math.random();
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: cols, size, map: softDot(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(gg, pm); pts.frustumCulled = false; pts.userData.keep = true; parent.add(pts);
  return (dt) => {
    for (let i = 0; i < n; i++) {
      life[i] += dt * 0.7;
      if (life[i] > 1) { life[i] = 0; const a = Math.random() * 6.28, r = Math.random() * rad; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y0 + Math.random() * hgt * 0.4; pos[i * 3 + 2] = Math.sin(a) * r; }
      pos[i * 3 + 1] += dt * 1.1; pos[i * 3] += Math.sin(life[i] * 9 + i) * dt * 0.2;
    }
    gg.attributes.position.needsUpdate = true;
  };
}
const CP = {
  // dark rock with glowing orange cracks (the cracks glow by themselves)
  hotRock: (key, base, crack) => mat(key, 32, (g, s, r) => { fill(g, s, base, r, 2); for (let k = 0; k < 4; k++) { let x = Math.floor(r() * s), y = Math.floor(r() * s); for (let i = 0; i < 26; i++) { g.fillStyle = i % 5 ? crack[0] : crack[1]; g.fillRect(x, y, 1, 1); x += Math.floor(r() * 3) - 1; y += Math.floor(r() * 3) - 1; x = (x + s) % s; y = (y + s) % s; } } dots(g, s, ['#0c0806'], 14, r, 2, 1); }, { glowAmt: 0.55 }),
  rod: () => mat('h15rod', 16, (g, s, r) => { fill(g, s, ['#ffb040', '#ffa030', '#ffc860'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = '#ff7a10'; g.fillRect(0, y, s, 1); } g.fillStyle = '#fff0b0'; g.fillRect(6, 0, 3, s); }, { glowAmt: 1.0 }),
  iron: () => mat('h15iron', 16, (g, s, r) => { fill(g, s, ['#2a2422', '#322a26', '#241e1c'], r); g.fillStyle = '#4a3a30'; g.fillRect(0, 0, s, 2); }, { glowAmt: 0.2 }),
  ashCoat: () => CP.hotRock('h15ashCoat', ['#4a4644', '#3e3a38', '#55504c', '#36322f'], ['#ff6a1a', '#ffd080']),
  coal: () => CP.hotRock('h15coal', ['#1a1616', '#141010', '#201a18'], ['#ff5a10', '#ffb050']),
  crust: () => CP.hotRock('h15crust', ['#2a1410', '#22100c', '#321812'], ['#ff7a1a', '#ffe08a']),
  hogHide: () => CP.hotRock('h15hogHide', ['#3a2a26', '#30221f', '#44322c'], ['#ff6a1a', '#ffc070']),
  horn: () => mat('h15cHorn', 16, (g, s, r) => { fill(g, s, ['#1e1816', '#28201c', '#161210'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#3a2c24'; g.fillRect(0, y, s, 1); } }),
  tusk: () => mat('h15cTusk', 16, (g, s, r) => { fill(g, s, ['#e8d8b8', '#dccaa6', '#f0e2c4'], r); g.fillStyle = '#a8946c'; g.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.3 }),
};
function cinderWraith() {
  const g = new THREE.Group();
  const shell = CP.coal(), rod = CP.rod(), iron = CP.iron();
  const core = glowM('h15wCore', '#ffd070');
  const face = mat('h15wFace', 32, (g2, s2, r) => { fill(g2, s2, ['#1a1210', '#140e0c', '#201614'], r, 2); g2.fillStyle = '#ff9a3a'; g2.fillRect(6, 10, 7, 4); g2.fillRect(19, 10, 7, 4); g2.fillStyle = '#ffe08a'; g2.fillRect(8, 11, 3, 2); g2.fillRect(21, 11, 3, 2); g2.fillStyle = '#ff7a1a'; for (let x = 9; x < 23; x++) g2.fillRect(x, 21 + (x % 2), 1, 2); }, { glowAmt: 0.7 });
  const eyeMat = eyeM('#ffe08a');
  const root = pv(g, 0, 1.1, 0);
  const body = pv(root, 0, 0.4, 0);
  bx(body, 0.56, 0.56, 0.56, fronted(shell, face), 0, 0, 0);
  bx(body, 0.4, 0.4, 0.62, core, 0, 0, 0); bx(body, 0.62, 0.4, 0.4, core, 0, 0, 0); // the core glowing through the shell
  for (const sd of [-1, 1]) bx(body, 0.12, 0.2, 0.12, shell, sd * 0.2, 0.36, -0.05, 0, 0, -sd * 0.3); // two little horn-plates
  const eyes = [-1, 1].map((sd) => keep(bx(body, 0.06, 0.03, 0.01, eyeMat, sd * 0.11, 0.08, 0.29)));
  halo(body, '#ff9a3a', 1.4, 0, 0, 0);
  const rings = [0, 1, 2].map((k) => { const r = pv(root, 0, -0.25 + k * 0.42, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k * 0.6, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; bx(r, 0.1, 0.6, 0.1, rod, x, 0, z); bx(r, 0.13, 0.08, 0.13, iron, x, 0.32, z); bx(r, 0.13, 0.08, 0.13, iron, x, -0.32, z); } return r; });
  const emb = embers(root, 30, '#ffb040', 0.7, 2.2, -0.6, 0.14);
  const a0 = api(g, 2.1, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0;
    rings.forEach((r, k) => { r.rotation.y = t * (1.6 + k * 0.5) * (k % 2 ? -1 : 1); r.position.y = -0.25 + k * 0.42 + Math.sin(t * 2 + k) * 0.05; });
    root.position.y = 1.1 + Math.sin(t * 2.2) * 0.12;
    body.scale.setScalar(1 + Math.sin(at * Math.PI) * 0.22);
    track(body, s, dt, 1.2, 0.5, 5);
    emb(dt);
  }, body);
  return a0;
}
function ashBrute() {
  const g = new THREE.Group();
  const ash = CP.ashCoat(), coal = CP.coal();
  const eyeMat = eyeM('#ff7a2a');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.85, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.34, 0, 0); bx(a, 0.42, 0.5, 0.46, ash, 0, -0.2, 0); const b = pv(a, 0, -0.42, 0); bx(b, 0.38, 0.42, 0.42, ash, 0, -0.2, 0.02); bx(b, 0.46, 0.14, 0.56, coal, 0, -0.4, 0.06); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 1.15, 0.9, 0.8, ash, 0, 0.48, 0);
  bx(torso, 1.45, 0.45, 0.95, ash, 0, 1.0, -0.05); // massive shoulders
  bx(torso, 0.7, 0.4, 0.5, coal, 0, 0.5, 0.36); // a glowing coal belly
  for (let i = 0; i < 6; i++) bx(torso, 0.2, 0.22, 0.2, coal, -0.5 + i * 0.2, 1.3 + (i % 2) * 0.1, -0.25 + (i % 3) * 0.06, 0.3 * (i % 2), 0.4 * i, 0); // coals piled on its back
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.82, 1.05, 0); bx(a, 0.4, 0.6, 0.42, ash, 0, -0.3, 0);
    const b = pv(a, 0, -0.6, 0); bx(b, 0.36, 0.5, 0.38, ash, 0, -0.25, 0);
    const fist = pv(b, 0, -0.55, 0.04); bx(fist, 0.56, 0.48, 0.56, ash, 0, -0.16, 0); for (let k = 0; k < 3; k++) bx(fist, 0.14, 0.12, 0.1, coal, (k - 1) * 0.17, -0.06, 0.29);
    return [a, b];
  });
  const head = pv(torso, 0, 1.22, 0.3);
  bx(head, 0.55, 0.44, 0.5, ash, 0, 0.1, 0.06);
  bx(head, 0.6, 0.12, 0.2, coal, 0, 0.27, 0.24); // a heavy brow
  bx(head, 0.36, 0.1, 0.06, glowM('h15abMouth', '#ff5a10'), 0, -0.05, 0.32);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.11, 0.06, 0.02, eyeMat, sd * 0.14, 0.15, 0.32)));
  for (const sd of [-1, 1]) halo(head, '#ff7a2a', 0.26, sd * 0.14, 0.15, 0.34);
  const emb = embers(torso, 26, '#ff8a2a', 0.6, 1.6, 1.0, 0.13);
  let ph = Math.random() * 6;
  return api(g, 2.6, 0.85, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (0.8 + sp * 1.1);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { a.rotation.x = (i ? -w : w) * 0.45; b.rotation.x = Math.max(0, i ? w : -w) * 0.4; });
    hips.position.y = 0.85 + Math.abs(Math.cos(ph)) * 0.05 * mv; torso.rotation.z = Math.sin(ph) * 0.06 * mv;
    torso.rotation.x = 0.18 + Math.sin(t * 1.0) * 0.03;
    arms.forEach(([a, b], i) => { a.rotation.x = (i ? w : -w) * 0.4 - 0.1; a.rotation.z = (i ? -1 : 1) * 0.12; b.rotation.x = -0.35; });
    if (at > 0) { const wind = at < 0.4 ? at / 0.4 : 1 - (at - 0.4) / 0.6; arms.forEach(([a, b]) => { a.rotation.x = -2.6 * wind; b.rotation.x = -0.4 * wind; }); torso.rotation.x = 0.18 + wind * 0.25; }
    track(head, s, dt, 0.7, 0.3, 4);
    emb(dt);
  }, head);
}
function magmaHopper() {
  const g = new THREE.Group();
  const crust = CP.crust(), core = glowM('h15mhCore', '#ff8a2a');
  const eyeMat = eyeM('#ffe08a');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 0.45, 0);
  bx(body, 0.6, 0.6, 0.6, core, 0, 0, 0); // the molten inside
  // a crust of plates with glowing gaps between them
  for (const [w, h, d, x, y, z] of [[0.86, 0.26, 0.86, 0, 0.32, 0], [0.86, 0.22, 0.86, 0, -0.34, 0], [0.9, 0.3, 0.2, 0, 0.02, 0.36], [0.9, 0.3, 0.2, 0, 0.02, -0.36], [0.2, 0.3, 0.6, 0.36, 0.02, 0], [0.2, 0.3, 0.6, -0.36, 0.02, 0]]) bx(body, w, h, d, crust, x, y, z);
  const eyes = [-1, 1].map((sd) => keep(bx(body, 0.13, 0.09, 0.02, eyeMat, sd * 0.2, 0.08, 0.47)));
  bx(body, 0.36, 0.06, 0.02, glowM('h15mhMouth', '#1a0806'), 0, -0.1, 0.465);
  halo(body, '#ff7a1a', 1.2, 0, 0, 0);
  const emb = embers(root, 16, '#ffb040', 0.4, 1, 0.3, 0.1);
  return api(g, 0.95, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, moving = (s.speed || 0) > 0.2 ? 1 : 0.3;
    const hop = Math.abs(Math.sin(t * 3.2));
    body.position.y = 0.45 + hop * 0.6 * moving;
    const sq = 1 - (1 - hop) * 0.25 * moving;
    body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    track(body, s, dt, 0.8, 0.2, 4);
    emb(dt);
  }, body);
}
function weeper() {
  const g = new THREE.Group();
  const bell = new THREE.MeshBasicMaterial({ color: '#ff7a4a', transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false });
  const bell2 = new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });
  const inner = glowM('h15wpIn', '#ffd080'), tear = glowM('h15wpTear', '#ff4a2a'), tip = glowM('h15wpTip', '#ffe0a0');
  const eyeMat = eyeM('#fff4d0');
  const root = pv(g, 0, 2.7, 0);
  bx(root, 2.0, 1.2, 2.0, bell, 0, 0.45, 0); bx(root, 1.6, 0.4, 1.6, bell, 0, 1.2, 0); bx(root, 1.0, 0.25, 1.0, bell2, 0, 1.45, 0);
  bx(root, 2.2, 0.9, 2.2, bell2, 0, 0.35, 0); // a soft outer glow layer
  bx(root, 0.9, 0.7, 0.9, inner, 0, 0.45, 0); bx(root, 0.5, 0.4, 0.5, inner, 0, 0.95, 0);
  const eyes = [-1, 1].map((sd) => keep(bx(root, 0.24, 0.07, 0.02, eyeMat, sd * 0.42, 0.55, 1.12, 0, 0, sd * -0.2))); // sad, droopy eyes
  for (const sd of [-1, 1]) { halo(root, '#fff0c0', 0.5, sd * 0.42, 0.55, 1.14); for (let k = 0; k < 3; k++) bx(root, 0.07, 0.12, 0.02, tear, sd * 0.42, 0.36 - k * 0.22, 1.12); }
  halo(root, '#ff8a3a', 3.6, 0, 0.4, 0);
  const frills = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const p = pv(root, Math.cos(a) * 0.95, -0.12, Math.sin(a) * 0.95); p.rotation.y = -a; bx(p, 0.5, 0.36, 0.03, bell, 0, -0.16, 0); frills.push(p); }
  const tents = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; let p = pv(root, Math.cos(a) * 0.55, -0.2, Math.sin(a) * 0.55); const links = []; for (let k = 0; k < 4; k++) { bx(p, 0.11 - k * 0.02, 0.5, 0.11 - k * 0.02, k < 3 ? bell : tip, 0, -0.25, 0); links.push(p); p = pv(p, 0, -0.5, 0); } tents.push(links); }
  const emb = embers(root, 30, '#ffb060', 1.0, 2.5, -2.4, 0.16);
  return api(g, 4.1, 1.1, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0;
    tents.forEach((links, i) => links.forEach((p, k) => { p.rotation.x = Math.sin(t * 1.6 + i + k * 0.7) * 0.25; p.rotation.z = Math.cos(t * 1.3 + i * 0.7 + k * 0.5) * 0.25; }));
    frills.forEach((p, i) => (p.rotation.x = 0.3 + Math.sin(t * 2.5 + i) * 0.15));
    const pulse = 1 + Math.sin(t * 2) * 0.06;
    root.scale.set(pulse, 2 - pulse, pulse);
    root.rotation.x = -Math.sin(at * Math.PI) * 0.35;
    track(root, s, dt, 0.4, 0.3, 2);
    emb(dt);
  }, root);
}
function charhog() {
  const g = new THREE.Group();
  const hide = CP.hogHide(), horn = CP.horn(), tusk = CP.tusk(), coal = CP.coal();
  const eyeMat = eyeM('#ffb040');
  const body = pv(g, 0, 0, 0);
  const torso = pv(body, 0, 0.88, 0);
  bx(torso, 0.9, 0.8, 1.3, hide, 0, 0, 0);
  bx(torso, 1.0, 0.5, 0.6, hide, 0, 0.22, 0.4); // a big hump behind the head
  for (let i = 0; i < 5; i++) { bx(torso, 0.16, 0.34 - i * 0.03, 0.16, horn, 0, 0.6, 0.45 - i * 0.24, -0.35); bx(torso, 0.2, 0.06, 0.2, coal, 0, 0.44, 0.45 - i * 0.24); } // spikes with glowing bases
  const head = pv(torso, 0, 0.05, 0.7);
  bx(head, 0.62, 0.56, 0.52, hide, 0, 0, 0.15);
  bx(head, 0.38, 0.3, 0.2, hide, 0, -0.1, 0.48); // snout
  bx(head, 0.26, 0.12, 0.04, coal, 0, -0.08, 0.59); // glowing nostrils
  for (const sd of [-1, 1]) {
    bx(head, 0.07, 0.24, 0.07, tusk, sd * 0.18, -0.02, 0.5, 0.5, 0, sd * 0.2);
    let h = pv(head, sd * 0.28, 0.26, 0.05); for (let k = 0; k < 3; k++) { bx(h, 0.12 - k * 0.025, 0.22, 0.12 - k * 0.025, horn, 0, 0.1, 0); h.rotation.set(-0.6, 0, -sd * 0.6); h = pv(h, 0, 0.2, 0); }
  }
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.08, 0.05, 0.02, eyeMat, sd * 0.17, 0.1, 0.415)));
  for (const sd of [-1, 1]) halo(head, '#ffb040', 0.18, sd * 0.17, 0.1, 0.43);
  const legs = [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]].map(([x, z]) => { const p = pv(torso, x, -0.3, z); bx(p, 0.24, 0.42, 0.26, hide, 0, -0.2, 0); bx(p, 0.26, 0.14, 0.3, horn, 0, -0.5, 0.02); return p; });
  const tail = pv(torso, 0, 0.1, -0.66); bx(tail, 0.08, 0.08, 0.3, hide, 0, 0, -0.14, 0.5); bx(tail, 0.12, 0.12, 0.12, coal, 0, -0.06, -0.3);
  const emb = embers(torso, 14, '#ff8a2a', 0.5, 1.2, 0.4, 0.1);
  let ph = Math.random() * 6;
  return api(g, 1.6, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (1 + sp * 2);
    const w = Math.sin(ph) * mv;
    legs[0].rotation.x = w * 0.7; legs[3].rotation.x = w * 0.7; legs[1].rotation.x = -w * 0.7; legs[2].rotation.x = -w * 0.7;
    torso.position.y = 0.88 + Math.abs(Math.cos(ph)) * 0.05 * mv + Math.sin(t * 1.5) * 0.015;
    tail.rotation.y = Math.sin(t * 6) * 0.4;
    track(head, s, dt, 0.6, 0.3, 4);
    head.rotation.x += at > 0 ? Math.sin(at * Math.PI) * 0.6 : 0;
    emb(dt);
  }, head);
}

// ───────── 🌑 The Unlit (v15 redo 2) ─────────
// oily absolute black, too many joints, ring eyes and a crack of a smile; edges fray into wisps. Torches freeze it (speed 0 = rigid).
function unlit() {
  const g = new THREE.Group();
  const oil = mat('h15oil', 32, (g2, s2, r) => { fill(g2, s2, ['#050407', '#07060a', '#040305', '#09080d'], r, 2); for (let i = 0; i < 9; i++) { let x = Math.floor(r() * s2), y = 0; g2.fillStyle = 'rgba(80,70,110,0.28)'; while (y < s2) { g2.fillRect(x, y, 1, 2); y += 2; x += Math.floor(r() * 3) - 1; } } }, { glowAmt: 0.07 });
  const face = mat('h15unlitFace', 32, (g2, s2, r) => {
    fill(g2, s2, ['#040305', '#060508'], r, 2);
    for (const cx of [10, 22]) { g2.fillStyle = '#e8e8f0'; g2.fillRect(cx - 3, 9, 6, 6); g2.fillStyle = '#040305'; g2.fillRect(cx - 2, 10, 4, 4); } // hollow white ring eyes
    g2.fillStyle = '#c8c4d0'; let y = 23; for (let x = 6; x < 26; x++) { g2.fillRect(x, y, 1, 1); if (r() < 0.4) y += r() < 0.5 ? 1 : -1; y = Math.max(21, Math.min(25, y)); } // a thin cracked smile
  }, { glowAmt: 0.6 });
  const wisp = new THREE.MeshBasicMaterial({ color: '#08070c', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.25, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.13, 0, 0); bx(a, 0.1, 0.62, 0.1, oil, 0, -0.31, 0); const b = pv(a, 0, -0.62, 0); bx(b, 0.08, 0.64, 0.08, oil, 0, -0.32, 0); bx(b, 0.1, 0.04, 0.26, oil, 0, -0.64, 0.08); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.3, 0.55, 0.18, oil, 0, 0.28, 0); bx(torso, 0.46, 0.4, 0.22, oil, 0, 0.72, 0); bx(torso, 0.6, 0.1, 0.22, oil, 0, 0.94, 0);
  const frays = []; for (let i = 0; i < 8; i++) { const p = pv(torso, (i % 4 - 1.5) * 0.12, 0.9 - Math.floor(i / 4) * 0.5, i % 2 ? 0.12 : -0.12); bx(p, 0.08, 0.5, 0.01, wisp, 0, -0.25, 0); frays.push(p); }
  // arms with an extra joint: 3 segments, long spike fingers
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.32, 0.95, 0); bx(a, 0.08, 0.5, 0.08, oil, 0, -0.25, 0);
    const b = pv(a, 0, -0.5, 0); bx(b, 0.07, 0.5, 0.07, oil, 0, -0.25, 0);
    const c = pv(b, 0, -0.5, 0); bx(c, 0.06, 0.45, 0.06, oil, 0, -0.22, 0);
    const fingers = []; for (let k = 0; k < 4; k++) { const f = pv(c, (k - 1.5) * 0.025, -0.46, 0); bx(f, 0.016, 0.3, 0.016, oil, 0, -0.15, 0); fingers.push(f); }
    return [a, b, c, fingers];
  });
  const neck = pv(torso, 0, 1.0, 0); bx(neck, 0.06, 0.2, 0.06, oil, 0, 0.1, 0);
  const head = pv(neck, 0, 0.18, 0);
  bx(head, 0.32, 0.42, 0.3, fronted(oil, face), 0, 0.2, 0);
  for (let k = 0; k < 5; k++) bx(head, 0.05, 0.3 + k * 0.05, 0.01, wisp, -0.12 + k * 0.06, 0.32, -0.16, -0.3, 0, 0); // wisps streaming off the back of the head
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.02, 0.02, 0.01, eyeMat, sd * 0.09, 0.24, 0.156)));
  for (const sd of [-1, 1]) halo(head, '#e0e0ff', 0.12, sd * 0.09, 0.24, 0.17);
  let ph = Math.random() * 6;
  return api(g, 2.7, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 3);
    const frozen = sp < 0.05 && !at;
    ph += dt * (1 + sp * 1.8);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.8; b.rotation.x = Math.max(0, ww) * 1.0 + 0.1; });
    torso.rotation.x = 0.15 + mv * 0.45; // runs bent forward
    arms.forEach(([a, b, c, fingers], i) => { const k = i ? -1 : 1; a.rotation.x = -w * k * 0.7 + mv * 0.4; a.rotation.z = k * 0.12; b.rotation.x = -0.3 - mv * 0.3; c.rotation.x = -0.3; fingers.forEach((f, j) => (f.rotation.x = frozen ? 0 : -0.2 + Math.sin(t * 4 + j + i) * 0.15)); });
    if (at > 0) arms.forEach(([a, b]) => { a.rotation.x = -2.5 * Math.sin(at * Math.PI); b.rotation.x = -0.2; });
    frays.forEach((p, i) => (p.rotation.x = frozen ? 0 : Math.sin(t * 3 + i) * 0.3 + mv * 0.5));
    track(head, s, dt, frozen ? 0 : 1.0, 0.4, 8);
    if (!frozen) head.rotation.z = Math.sin(t * 13) > 0.92 ? 0.3 : 0; // twitchy
  }, head);
}

// ───────── 📻 Static Tower (v15 redo 2) ─────────
// a giant made of a telephone pole: an old wooden radio for a head (live static on its screen), crossbar shoulders, hanging cable arms
function staticTower() {
  const g = new THREE.Group();
  const pole = mat('h15pole', 32, (g2, s2, r) => { fill(g2, s2, ['#4a3420', '#3e2c1a', '#56402a', '#33241a'], r, 2); for (let x = 0; x < s2; x += 3) { g2.fillStyle = 'rgba(20,10,5,0.4)'; g2.fillRect(x, 0, 1, s2); } for (let i = 0; i < 4; i++) { g2.fillStyle = '#7a7a70'; g2.fillRect(Math.floor(r() * s2), Math.floor(r() * s2), 3, 1); } });
  const wood = mat('h15radioWood', 32, (g2, s2, r) => { fill(g2, s2, ['#6b4528', '#5e3c22', '#77502f'], r, 2); for (let y = 0; y < s2; y += 4) { g2.fillStyle = 'rgba(40,20,10,0.4)'; g2.fillRect(0, y, s2, 1); } g2.fillStyle = '#3a2414'; g2.fillRect(0, 0, s2, 2); g2.fillRect(0, s2 - 2, s2, 2); });
  const metal = mat('h15metal', 16, (g2, s2, r) => { fill(g2, s2, ['#6a6e72', '#5e6266', '#767a7e'], r); dots(g2, s2, ['#8a5a3a', '#6a4028'], 8, r, 2, 1); });
  const glass = mat('h15insul', 16, (g2, s2, r) => { fill(g2, s2, ['#3a7a6a', '#2e6a5a', '#468a7a'], r); g2.fillStyle = '#9ae0d0'; g2.fillRect(3, 0, 2, s2); }, { glowAmt: 0.3 });
  const cable = mat('h15cable', 16, (g2, s2, r) => { fill(g2, s2, ['#141414', '#1a1a1a', '#101010'], r); g2.fillStyle = '#2a2a2a'; g2.fillRect(0, 0, 2, s2); });
  // the radio front: a speaker grille, a dial that glows, and a little screen of live static
  const front = document.createElement('canvas'); front.width = front.height = 32;
  const ftex = new THREE.CanvasTexture(front); ftex.magFilter = ftex.minFilter = THREE.NearestFilter; ftex.colorSpace = THREE.SRGBColorSpace;
  const frontMat = new THREE.MeshLambertMaterial({ map: ftex, emissiveMap: ftex, emissive: new THREE.Color(0.5, 0.5, 0.5) });
  const fr = rng(11);
  function paintFront() {
    const c = front.getContext('2d');
    c.fillStyle = '#5e3c22'; c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#1a1410'; c.fillRect(2, 3, 18, 26); // grille
    for (let y = 4; y < 28; y += 2) { c.fillStyle = '#3a2e24'; c.fillRect(3, y, 16, 1); }
    for (let y = 5; y < 15; y++) for (let x = 22; x < 30; x++) { const v = Math.floor(fr() * 200) + 40; c.fillStyle = `rgb(${v},${v},${v + 10})`; c.fillRect(x, y, 1, 1); } // static!
    c.fillStyle = '#ffb040'; c.fillRect(22, 19, 8, 3); c.fillStyle = '#ff3020'; c.fillRect(22 + Math.floor(fr() * 7), 18, 1, 5); // tuning dial
    c.fillStyle = '#c8a870'; c.fillRect(23, 25, 3, 3); c.fillRect(27, 25, 3, 3); // knobs
    ftex.needsUpdate = true;
  }
  paintFront();
  const eyeMat = eyeM('#e0f0ff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.55, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.16, 0, 0); bx(a, 0.14, 0.8, 0.14, pole, 0, -0.4, 0); const b = pv(a, 0, -0.8, 0); bx(b, 0.12, 0.75, 0.12, pole, 0, -0.37, 0); for (let k = 0; k < 3; k++) bx(b, 0.18, 0.03, 0.03, metal, sd * 0.05, -0.15 - k * 0.22, 0.06); bx(b, 0.18, 0.06, 0.24, metal, 0, -0.76, 0.04); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.22, 1.6, 0.22, pole, 0, 0.8, 0); // the pole body
  bx(torso, 1.3, 0.12, 0.14, pole, 0, 1.45, 0); bx(torso, 0.9, 0.1, 0.12, pole, 0, 1.15, 0); // crossbars
  for (const x of [-0.6, -0.3, 0.3, 0.6]) { bx(torso, 0.08, 0.12, 0.08, glass, x, 1.57, 0); }
  for (const x of [-0.4, 0.4]) bx(torso, 0.07, 0.1, 0.07, glass, x, 1.25, 0);
  bx(torso, 0.3, 0.3, 0.2, metal, 0, 0.9, 0.12); // a little transformer box
  // dangling cable arms with tangled wire hands
  const arms = [-1, 1].map((sd) => {
    const links = []; let p = pv(torso, sd * 0.62, 1.42, 0);
    for (let k = 0; k < 6; k++) { bx(p, 0.05, 0.3, 0.05, cable, 0, -0.15, 0); links.push(p); p = pv(p, 0, -0.3, 0); }
    for (let k = 0; k < 4; k++) bx(p, 0.025, 0.2, 0.025, cable, (k - 1.5) * 0.04, -0.1, 0, 0, 0, (k - 1.5) * 0.4);
    return links;
  });
  const head = pv(torso, 0, 1.62, 0);
  bx(head, 0.1, 0.12, 0.1, pole, 0, 0.06, 0);
  bx(head, 0.62, 0.46, 0.36, fronted(wood, frontMat), 0, 0.34, 0);
  bx(head, 0.66, 0.06, 0.4, wood, 0, 0.6, 0); // top trim
  const ant = pv(head, 0.2, 0.62, -0.05); bx(ant, 0.02, 0.6, 0.02, metal, 0, 0.3, 0, 0, 0, -0.3);
  const lamp = keep(bx(ant, 0.06, 0.06, 0.06, eyeM('#ff2010'), -0.09, 0.6, 0)); const lampHalo = halo(ant, '#ff3020', 0.3, -0.09, 0.6, 0);
  const eyes = [keep(bx(head, 0.1, 0.05, 0.01, eyeMat, 0.15, 0.48, 0.185))]; // the glowing screen counts as its "eye"
  halo(head, '#c8e0ff', 0.35, 0.15, 0.48, 0.2);
  let staticT = 0, ph = Math.random() * 6;
  return api(g, 4.3, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2);
    ph += dt * (0.7 + sp * 1.1);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { a.rotation.x = (i ? -w : w) * 0.4; b.rotation.x = Math.max(0, i ? w : -w) * 0.3; });
    torso.rotation.z = Math.sin(ph) * 0.05 * mv; torso.rotation.x = Math.sin(t * 0.6) * 0.03;
    arms.forEach((links, i) => links.forEach((p, k) => { p.rotation.x = Math.sin(t * 1.5 + k * 0.6 + i) * 0.12 - (at > 0 && k === 0 ? Math.sin(at * Math.PI) * 1.6 : 0); p.rotation.z = (i ? -1 : 1) * (k === 0 ? 0.15 : 0) + Math.cos(t * 1.1 + k) * 0.05; }));
    staticT -= dt; if (staticT <= 0) { staticT = 0.08; paintFront(); }
    lamp.visible = lampHalo.visible = Math.sin(t * 3) > 0; // slow blink (not a strobe)
    track(head, s, dt, 0.9, 0.3, 3);
    head.rotation.z = Math.sin(t * 0.8) * 0.15;
  }, head);
}

// ───────── 🕳️ Hollow Dweller (v15 redo 2) ─────────
// a tiny hunched body hanging between ENORMOUS thin arms that it walks on, huge spidery hands, two pin-prick eyes far apart
function hollowDweller() {
  const g = new THREE.Group();
  const skin = mat('h15cave', 32, (g2, s2, r) => { fill(g2, s2, ['#1c2026', '#20252c', '#181c22', '#252a32'], r, 2); for (let i = 0; i < 7; i++) { g2.fillStyle = 'rgba(120,140,160,0.18)'; g2.fillRect(Math.floor(r() * s2), Math.floor(r() * s2), 1, 4); } dots(g2, s2, ['#101318'], 14, r, 2, 2); }, { glowAmt: 0.12 });
  const face = mat('h15dwFace', 32, (g2, s2, r) => { fill(g2, s2, ['#1c2026', '#20252c', '#181c22'], r, 2); g2.fillStyle = '#05060a'; for (let x = 6; x < 26; x++) g2.fillRect(x, 22 + (x > 10 && x < 22 ? 1 : 0), 1, 1); }, { glowAmt: 0.2 });
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 1.25, 0);
  bx(body, 0.42, 0.5, 0.34, skin, 0, 0, 0, 0.5); // tiny hunched body
  for (let k = 0; k < 5; k++) bx(body, 0.06, 0.07, 0.07, skin, 0, 0.22 - k * 0.1, -0.16 - k * 0.02, 0.5);
  const legs = [-1, 1].map((sd) => { const a = pv(body, sd * 0.13, -0.24, 0); bx(a, 0.08, 0.4, 0.08, skin, 0, -0.2, 0.05, 0.4); const b = pv(a, 0, -0.38, 0.14); bx(b, 0.07, 0.45, 0.07, skin, 0, -0.22, -0.05, -0.5); return [a, b]; });
  // the enormous arms: 3 long segments + a big 5-finger hand flat on the ground
  const arms = [-1, 1].map((sd) => {
    const a = pv(body, sd * 0.26, 0.18, 0.06); bx(a, 0.09, 0.9, 0.09, skin, 0, 0.45, 0);
    const b = pv(a, 0, 0.9, 0); bx(b, 0.11, 0.11, 0.11, skin, 0, 0, 0); bx(b, 0.075, 1.75, 0.075, skin, 0, -0.87, 0);
    const hand = pv(b, 0, -1.75, 0); bx(hand, 0.18, 0.05, 0.16, skin, 0, 0, 0.04);
    const fingers = []; for (let k = 0; k < 5; k++) { const f = pv(hand, (k - 2) * 0.04, 0, 0.1); bx(f, 0.022, 0.022, 0.26, skin, 0, 0, 0.13); fingers.push(f); }
    return { a, b, hand, fingers, sd };
  });
  const head = pv(body, 0, 0.3, 0.2);
  bx(head, 0.34, 0.28, 0.3, fronted(skin, face), 0, 0.1, 0.04);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.025, 0.025, 0.01, eyeMat, sd * 0.12, 0.15, 0.195)));
  for (const sd of [-1, 1]) halo(head, '#ffffff', 0.12, sd * 0.12, 0.15, 0.21);
  let ph = Math.random() * 6;
  return api(g, 2.6, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 3);
    ph += dt * (0.8 + sp * 1.3);
    // it walks on its arms: elbows high like a spider, hands reach forward one at a time
    arms.forEach(({ a, b, fingers }, i) => {
      const w = Math.sin(ph + i * Math.PI) * mv;
      a.rotation.set(-0.3 + w * 0.4, 0, (i ? -1 : 1) * 0.9); // up and out, elbows high
      b.rotation.set(0.1 + Math.max(0, w) * 0.25, 0, (i ? 1 : -1) * 1.15); // forearms reach right down to the ground
      fingers.forEach((f, k) => (f.rotation.y = (k - 2) * 0.25 + Math.sin(t * 3 + k + i) * 0.05));
    });
    if (at > 0) arms.forEach(({ a }) => { a.rotation.x = -1.6 * Math.sin(at * Math.PI); });
    body.position.y = 1.25 + Math.abs(Math.cos(ph)) * 0.08 * mv + Math.sin(t * 1.4) * 0.03;
    body.rotation.z = Math.sin(ph) * 0.12 * mv;
    legs.forEach(([l], i) => (l.rotation.x = Math.sin(t * 1.2 + i) * 0.1)); // little legs just dangle
    track(head, s, dt, 1.1, 0.5, 9);
  }, head);
}

export const HORROR_BUILDERS = { toonHound, whistler, harvester, shroud, gargoyle, ratMimic, maskStalker, theDark, fogwalker, watcher, paleCrawler, unlit, staticTower, hollowDweller };
// 🔥 v14b: the Cinderdeep mobs (these replace the first versions in v14Models.js)
export const CINDER_BUILDERS = { cinderWraith, ashBrute, magmaHopper, weeper, charhog };
export { tex, mat, glowM, fronted, bx, pv, keep, halo, bake, api, track, fill, dots, crack, grain, stitch };
