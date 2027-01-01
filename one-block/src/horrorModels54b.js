// 😱 v54b redesigns (kid, Issue #41, 2027-01-01: "make ... the mimic, rafter hanger, the knocker, and the timber stalker more
// terrifying a whole new redesign"). Same art kit as horrorModels.js (32 px canvas textures, glowing eyes + halos, a faint
// self-light at night, static parts merged per material by bake(), head tracking with s.lookYaw / s.lookPitch).
// These builders win over the old ones in monsterModels.js / monsterModels2.js (kept there, no longer used).
//  · ✊ The Knocker     — a very tall, thin, hunched figure in black rags, limbs hanging past its knees, long clawed fingers;
//                         a pale cracked blocky mask-face with big hollow black sockets, a huge grin of sharp teeth and dark
//                         grime streaks (grime, not blood). Knocks with its knuckles (attack), the grin opens when it hunts.
//  · 🐄 Mimic          — still a perfect Mossy Moo while disguised (reveal 0). The reveal (0 → 1) is a transformation: glowing
//                         seams split the hide, the back opens into a huge lid-mouth whose needle teeth GROW out, eyes open
//                         inside the lid, two long pale arms unfold out of the mouth, the cow head twists upside-down and the
//                         legs stretch into snapping stilts.
//  · 🦇 Rafter Hanger  — a starved, bat-like thing hanging by hooked talons: rib cage, torn wing skin between its arms and body,
//                         an upside-down face with big glowing eyes and a needle-tooth mouth, hair hanging down to the floor,
//                         fingers brushing the ground. Its head slowly turns ... and sometimes whips right round.
//  · 🌲 Timber-Stalker — a 5.5 m gaunt dead-tree giant: root feet, an open rib cage of branches around a glowing ember heart,
//                         a hollow-log skull with knot-hole eyes and a splintered jaw glowing inside, a crown of dead branches,
//                         long branch arms with twig claws. Throws trees (attack / throwing = both arms overhead).
// Each api also gets `rig` (named pivots) so the EVO forms (evoFormsA.js / evoFormsB.js) can find their bones.
// No blood or gore anywhere: mouths and cracks GLOW (green / amber) instead.
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack } from './horrorModels.js';
import { buildCowBody } from './monsterModels.js'; /* used only INSIDE mimic() (monsterModels imports this file) */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const jerk = (v, n = 4) => Math.round(v * n) / n; // snap a smooth swing into twitchy steps
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const eyeM = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const UPV = new THREE.Vector3(0, 1, 0);

// ───────── geometry helpers ─────────
const GEO = new Map();
const q3 = (v) => Math.round(v * 1000) / 1000;
function coneGeo(r, h, n) {
  const k = `c${q3(r)}|${q3(h)}|${n}`;
  let g = GEO.get(k);
  if (!g) { g = new THREE.ConeGeometry(r, h, n, 1); g.rotateY(Math.PI / 4); g.translate(0, h / 2, 0); GEO.set(k, g); }
  return g;
}
function boxGeo(w, h, d) { const k = `b${q3(w)}|${q3(h)}|${q3(d)}`; let g = GEO.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); GEO.set(k, g); } return g; }
const V3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
// a spike (4-sided cone) from base point a to tip b
function spike(parent, a, b, r, m, n = 4) {
  const A = V3(a), B = V3(b), d = B.clone().sub(A), len = d.length();
  const me = new THREE.Mesh(coneGeo(r, len, n), m);
  me.position.copy(A); me.quaternion.setFromUnitVectors(UPV, d.normalize());
  parent.add(me);
  return me;
}
// a box beam from a to b (w × d cross-section)
function beam(parent, a, b, w, d, m) {
  const A = V3(a), B = V3(b), dir = B.clone().sub(A), len = dir.length();
  const me = new THREE.Mesh(boxGeo(w, len, d), m);
  me.position.copy(A).add(B).multiplyScalar(0.5); me.quaternion.setFromUnitVectors(UPV, dir.normalize());
  parent.add(me);
  return me;
}
// a set of triangles (local space) as one mesh: torn wing skin
function tris(parent, m, list) {
  const pos = [], uv = [];
  for (const [a, b, c] of list) for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); uv.push(p[2] * 0.7 + p[0] * 0.7 + 0.5, p[1] * 0.7 + 0.5); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); parent.add(me);
  return me;
}

// ───────── painters ─────────
// dark grime streaks running down (grime / soot / old paint, never red)
function grime(g, s, r, n, y0 = 0, col = '25,20,16', maxA = 0.7) {
  for (let k = 0; k < n; k++) {
    const x = Math.floor(r() * s), len = 3 + Math.floor(r() * (s * 0.35)), w = r() < 0.3 ? 2 : 1, ys = y0 + Math.floor(r() * 3);
    for (let y = ys; y < Math.min(s, ys + len); y++) { g.fillStyle = `rgba(${col},${(maxA * (1 - (y - ys) / len)).toFixed(2)})`; g.fillRect(x + (r() < 0.12 ? 1 : 0), y, w, 1); }
  }
}
// torn bottom edge (transparent holes) for rag / skin strips
function tear(g, s, r, minH = 2, maxH = 12, step = 3) { for (let x = 0; x < s; x += step) { const h = minH + Math.floor(r() * (maxH - minH)); g.clearRect(x, s - h, step, h); } for (let i = 0; i < 5; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * s * 0.8), 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 3)); }

// ═════════════ ✊ The Knocker ═════════════
const PALE = ['#d8d1c2', '#cfc7b6', '#ddd7ca', '#c6beac'];
function knockerMats() {
  const rag = mat('k54rag', 32, (g, s, r) => { fill(g, s, ['#141217', '#19161c', '#100e12', '#1d1a20'], r, 2); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(70,62,72,0.35)'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 3 + Math.floor(r() * 7)); } dots(g, s, ['#08070a', '#26222a'], 18, r, 2, 2); }, { glowAmt: 0.09 });
  const tat = mat('k54tatter', 32, (g, s, r) => { fill(g, s, ['#151318', '#1a171d', '#0f0d11'], r, 2); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,54,64,0.4)'; g.fillRect(Math.floor(r() * s), 0, 1, s); } tear(g, s, r, 3, 16, 2); }, { glowAmt: 0.08, alphaTest: 0.5, side: THREE.DoubleSide });
  const limb = mat('k54limb', 32, (g, s, r) => { fill(g, s, ['#18151a', '#1e1a20', '#131115', '#221e24'], r, 2); for (let y = 2; y < s; y += 5) { g.fillStyle = 'rgba(80,72,80,0.25)'; g.fillRect(0, y, s, 1); } grime(g, s, r, 4, 0, '4,3,5', 0.6); }, { glowAmt: 0.1 });
  const joint = mat('k54joint', 16, (g, s, r) => { fill(g, s, ['#2c282c', '#343034', '#262226'], r); dots(g, s, ['#4a444a'], 5, r); }, { glowAmt: 0.12 });
  const claw = mat('k54claw', 16, (g, s, r) => { fill(g, s, ['#3a3430', '#2e2a26', '#46403a'], r); g.fillStyle = '#c8c0b0'; g.fillRect(0, 0, s, 4); }, { glowAmt: 0.3 });
  const maskS = mat('k54maskS', 32, (g, s, r) => { fill(g, s, PALE, r, 2); dots(g, s, ['#b0a896', '#a39b88'], 26, r, 1, 1); crack(g, s, '#5a5246', r, 3); grime(g, s, r, 7); }, { glowAmt: 0.3 });
  // the mask front: hollow black sockets with grime running down out of them, cracks, and the top of the grin (corners rising)
  const maskF = mat('k54maskF', 32, (g, s, r) => {
    fill(g, s, PALE, r, 2); dots(g, s, ['#b0a896', '#a39b88'], 20, r, 1, 1);
    crack(g, s, '#4a4238', r, 2);
    grime(g, s, r, 6, 0, '30,24,18', 0.6);
    for (const cx of [8, 23]) {
      g.fillStyle = '#6a6052'; g.fillRect(cx - 7, 4, 14, 16); g.fillRect(cx - 8, 6, 16, 12);
      g.fillStyle = '#2a241e'; g.fillRect(cx - 6, 5, 12, 14); g.fillRect(cx - 7, 7, 14, 10);
      g.fillStyle = '#050404'; g.fillRect(cx - 5, 6, 10, 12); g.fillRect(cx - 6, 8, 12, 8);
      for (let k = 0; k < 5; k++) { const x = cx - 5 + Math.floor(r() * 10), len = 6 + Math.floor(r() * 9); for (let y = 18; y < Math.min(s, 18 + len); y++) { g.fillStyle = `rgba(18,14,10,${(0.9 - (y - 18) / len * 0.55).toFixed(2)})`; g.fillRect(x, y, r() < 0.3 ? 2 : 1, 1); } }
    }
    g.fillStyle = '#1a1612'; g.fillRect(14, 18, 1, 3); g.fillRect(17, 18, 1, 3); // nose slits
    for (let x = 0; x < s; x++) { const u = (x - 15.5) / 15.5, y = Math.round(31 - 15 * Math.pow(Math.abs(u), 2.2)); g.fillStyle = '#080606'; g.fillRect(x, y, 1, s - y); g.fillStyle = '#3a3026'; g.fillRect(x, y - 1, 1, 1); }
  }, { glowAmt: 0.32 });
  const maskJ = mat('k54maskJ', 16, (g, s, r) => { fill(g, s, PALE, r); crack(g, s, '#5a5246', r, 1); grime(g, s, r, 4, 0, '30,24,18', 0.55); g.fillStyle = '#080606'; g.fillRect(0, 0, s, 3); }, { glowAmt: 0.3 });
  const tooth = mat('k54tooth', 16, (g, s, r) => { fill(g, s, ['#ece6d2', '#e0d8c0', '#f4efe0'], r); g.fillStyle = '#8a8270'; g.fillRect(0, s - 4, s, 4); grime(g, s, r, 2, 8, '60,50,36', 0.5); }, { glowAmt: 0.45 });
  return { rag, tat, limb, joint, claw, maskS, maskF, maskJ, tooth };
}

function knocker() {
  const g = new THREE.Group();
  const M = knockerMats();
  const mouth = glowM('k54mouth', '#040203'), socket = glowM('k54socket', '#000000');
  const eyeMat = eyeM('#fff4d6');
  const root = pv(g, 0, 0, 0);
  const HIP = 1.2;
  const hips = pv(root, 0, HIP, 0);
  bx(hips, 0.32, 0.16, 0.2, M.rag, 0, 0.02, 0);
  // long thin legs, knobbly knees, long bony feet
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.11, -0.02, 0); bx(th, 0.105, 0.6, 0.105, M.limb, 0, -0.3, 0); bx(th, 0.13, 0.2, 0.13, M.rag, 0, -0.08, 0);
    const kn = pv(th, 0, -0.6, 0); bx(kn, 0.12, 0.1, 0.12, M.joint, 0, 0, 0.01); bx(kn, 0.08, 0.56, 0.08, M.limb, 0, -0.28, 0);
    const an = pv(kn, 0, -0.56, 0); bx(an, 0.09, 0.06, 0.26, M.limb, 0, -0.01, 0.07);
    for (let k = 0; k < 3; k++) spike(an, [(k - 1) * 0.03, -0.02, 0.19], [(k - 1) * 0.045, -0.035, 0.29], 0.016, M.claw);
    return { th, kn, an };
  });
  // ragged skirt of strips hanging from the hips (sways)
  const skirt = pv(hips, 0, 0, 0);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, l = 0.35 + hash(i + 3) * 0.3; bx(skirt, 0.11, l, 0.01, M.tat, Math.sin(a) * 0.17, -l / 2 + 0.05, Math.cos(a) * 0.12, 0.08 * Math.cos(a), a, 0.1 * Math.sin(a)); }
  // a thin, hunched body: ribby waist, then a bony chest bent further forward
  const torso = pv(hips, 0, 0.06, 0); torso.rotation.x = 0.45;
  bx(torso, 0.28, 0.5, 0.18, M.rag, 0, 0.25, 0);
  for (let k = 0; k < 4; k++) bx(torso, 0.3, 0.025, 0.19, M.joint, 0, 0.14 + k * 0.09, 0.005);
  for (let k = 0; k < 4; k++) bx(torso, 0.06, 0.06, 0.06, M.joint, 0, 0.08 + k * 0.12, -0.1);
  for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.06, l = 0.25 + hash(i + 11) * 0.2; bx(torso, 0.07, l, 0.01, M.tat, x, 0.5 - l / 2, 0.1 + (i % 2) * 0.005, -0.3, 0, (i - 2) * 0.06); }
  const chest = pv(torso, 0, 0.5, 0); chest.rotation.x = 0.4;
  bx(chest, 0.4, 0.36, 0.24, M.rag, 0, 0.16, 0);
  bx(chest, 0.56, 0.1, 0.22, M.rag, 0, 0.33, 0); // bony shoulders
  for (const sd of [-1, 1]) bx(chest, 0.12, 0.12, 0.12, M.joint, sd * 0.28, 0.34, 0);
  for (let k = 0; k < 3; k++) bx(chest, 0.07, 0.07, 0.07, M.joint, 0, 0.06 + k * 0.12, -0.13);
  // tattered rags hanging off the chest + a collar of rags round the neck
  for (let i = 0; i < 6; i++) { const x = -0.18 + i * 0.072, l = 0.3 + hash(i + 21) * 0.35; bx(chest, 0.08, l, 0.01, M.tat, x, 0.1 - l / 2 + 0.2, 0.125, -0.45, 0, (i - 2.5) * 0.05); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; bx(chest, 0.14, 0.22, 0.01, M.tat, Math.sin(a) * 0.15, 0.32, Math.cos(a) * 0.12, 0.5 * Math.cos(a), a, 0); }
  const neck = pv(chest, 0, 0.36, 0.06); neck.rotation.x = -0.55;
  bx(neck, 0.08, 0.22, 0.08, M.limb, 0, 0.1, 0);
  // THE MASK-FACE: a pale cracked block, hollow black sockets with pin-prick eyes deep inside, a huge grin of sharp teeth
  const head = pv(neck, 0, 0.2, 0.0);
  bx(head, 0.5, 0.43, 0.42, fronted(M.maskS, M.maskF), 0, 0.315, 0.02);
  bx(head, 0.44, 0.06, 0.36, M.maskS, 0, 0.55, 0.0); // tapering top
  bx(head, 0.13, 0.08, 0.1, M.maskS, 0.2, 0.53, 0.15, 0.3, 0.2, 0.45); // a chipped corner shard
  bx(head, 0.46, 0.035, 0.04, M.maskS, 0, 0.475, 0.235); // brow ridge
  for (const sd of [-1, 1]) bx(head, 0.15, 0.16, 0.01, socket, sd * 0.117, 0.375, 0.232);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.024, 0.024, 0.01, eyeMat, sd * 0.117, 0.37, 0.239)));
  for (const sd of [-1, 1]) halo(head, '#fff4d6', 0.1, sd * 0.117, 0.37, 0.245);
  bx(head, 0.54, 0.52, 0.14, M.rag, 0, 0.3, -0.22); // the dark hood of rags behind the mask
  for (let i = 0; i < 5; i++) { const x = -0.2 + i * 0.1, l = 0.4 + hash(i + 31) * 0.3; bx(head, 0.1, l, 0.01, M.tat, x, 0.1 - l / 2, -0.29, 0.15, 0, (i - 2) * 0.05); }
  bx(head, 0.44, 0.06, 0.3, mouth, 0, 0.085, 0.05); // the black inside of the grin
  // upper teeth follow the painted grin (corners rise); long and sharp
  const curve = (u) => 15 * Math.pow(Math.abs(u), 2.2) / 32 * 0.43;
  const teeth = pv(head, 0, 0, 0);
  for (let k = 0; k < 17; k++) { const u = -0.95 + (k / 16) * 1.9, x = u * 0.24, y = 0.1 + curve(u) + 0.004, l = 0.1 + (k % 2) * 0.03 - Math.abs(u) * 0.045; spike(teeth, [x, y, 0.236], [x + u * 0.008, y - l, 0.242], 0.013, M.tooth); }
  const jaw = pv(head, 0, 0.1, -0.08);
  bx(jaw, 0.46, 0.12, 0.36, fronted(M.maskS, M.maskJ), 0, -0.06, 0.1);
  bx(jaw, 0.36, 0.05, 0.3, M.maskS, 0, -0.13, 0.08); // chin
  for (let k = 0; k < 16; k++) { const u = -0.92 + (k / 15) * 1.84, x = u * 0.23, y = -0.005 + curve(u) * 0.75, l = 0.08 + ((k + 1) % 2) * 0.025 - Math.abs(u) * 0.035; spike(jaw, [x, y, 0.315], [x - u * 0.006, y + l, 0.318], 0.012, M.tooth); }
  // very long thin arms, hanging past the knees; long 2-jointed fingers with claws
  const arms = [-1, 1].map((sd) => {
    const sh = pv(chest, sd * 0.3, 0.32, 0);
    bx(sh, 0.075, 0.62, 0.075, M.limb, 0, -0.31, 0); bx(sh, 0.11, 0.16, 0.11, M.rag, 0, -0.06, 0);
    bx(sh, 0.1, 0.34, 0.01, M.tat, sd * 0.04, -0.25, 0.04, 0, sd * 0.6, 0);
    const el = pv(sh, 0, -0.62, 0); bx(el, 0.09, 0.08, 0.09, M.joint, 0, 0, 0); bx(el, 0.065, 0.6, 0.065, M.limb, 0, -0.3, 0);
    const hand = pv(el, 0, -0.6, 0); bx(hand, 0.11, 0.13, 0.045, M.limb, 0, -0.06, 0); bx(hand, 0.09, 0.04, 0.055, M.joint, 0, -0.005, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) {
      const f = pv(hand, (k - 1.5) * 0.028, -0.125, 0), L1 = 0.16 + (k === 1 || k === 2 ? 0.03 : 0), L2 = 0.12, a = 0.45;
      bx(f, 0.02, L1, 0.02, M.limb, 0, -L1 / 2, 0);
      const e2 = [0, -L1 - L2 * Math.cos(a), L2 * Math.sin(a)];
      beam(f, [0, -L1, 0], e2, 0.018, 0.018, M.limb);
      spike(f, e2, [0, e2[1] - 0.05, e2[2] + 0.06], 0.011, M.claw);
      fingers.push(f);
    }
    beam(hand, [-sd * 0.06, -0.08, 0.02], [-sd * 0.09, -0.18, 0.07], 0.02, 0.02, M.limb); spike(hand, [-sd * 0.09, -0.18, 0.07], [-sd * 0.09, -0.22, 0.12], 0.011, M.claw);
    return { sh, el, hand, fingers, sd };
  });
  let ph = Math.random() * 6;
  const out = api(g, 2.6, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (0.8 + sp * 1.6);
    legs.forEach(({ th, kn, an }, i) => {
      const p = ph + i * Math.PI, w = Math.sin(p);
      th.rotation.x = -0.15 - w * 0.55 * mv;
      kn.rotation.x = 0.3 + Math.max(0, Math.cos(p)) * 0.75 * mv;
      an.rotation.x = -0.15 + Math.max(0, w) * 0.2 * mv;
    });
    hips.position.y = HIP + Math.abs(Math.sin(ph)) * 0.05 * mv + Math.sin(t * 1.1) * 0.01;
    hips.rotation.y = Math.sin(ph) * 0.12 * mv; hips.rotation.z = Math.sin(ph) * 0.05 * mv;
    skirt.rotation.x = Math.sin(ph * 2) * 0.1 * mv + Math.sin(t * 0.8) * 0.03; skirt.rotation.z = Math.sin(ph) * 0.06 * mv;
    torso.rotation.x = 0.45 + 0.08 * mv + Math.sin(t * 1.3) * 0.015;
    chest.rotation.x = 0.4 + Math.sin(t * 1.3 + 0.5) * 0.02;
    chest.rotation.z = jerk(Math.sin(t * 0.7) * 0.07, 3) + Math.sin(ph) * 0.05 * mv;
    neck.rotation.x = -0.55;
    // arms hang and swing like heavy ropes; fingers twitch one at a time
    arms.forEach(({ sh, el, fingers, sd }, i) => {
      const p = ph + i * Math.PI;
      sh.rotation.x = -0.92 - Math.sin(p - 0.5) * 0.28 * mv + Math.sin(t * 0.9 + i) * 0.04;
      sh.rotation.z = sd * (0.12 + Math.abs(Math.sin(p)) * 0.05 * mv);
      el.rotation.x = -0.12 - 0.15 * mv + Math.sin(t * 1.1 + i * 2) * 0.03;
      fingers.forEach((f, k) => { f.rotation.x = -(0.25 + jerk(Math.max(0, Math.sin(t * 2.3 + k * 1.7 + i * 3)), 2) * 0.35); f.rotation.z = (k - 1.5) * 0.08; });
    });
    if (at > 0) { // knock-knock-knock: alternating knuckle raps, fingers balled up
      const k = Math.sin(at * Math.PI * 6);
      arms.forEach(({ sh, el, fingers }, i) => {
        const up = Math.max(0, i ? -k : k);
        sh.rotation.x = -0.95 - 1.3 * up; el.rotation.x = -0.2 - 1.0 * up;
        fingers.forEach((f) => { f.rotation.x = -1.4; });
      });
      chest.rotation.x = 0.4 + Math.sin(at * Math.PI) * 0.15;
    }
    // the grin: barely parted; opens when it hunts you, gapes wide when it strikes
    const open = 0.03 + (s.alert ? 0.1 + Math.sin(t * 2.1) * 0.04 : 0) + Math.sin(at * Math.PI) * 0.32;
    jaw.rotation.x = open;
    track(head, s, dt, 0.9, 0.45);
    // a sharp, held head tilt now and then
    const w = Math.floor(t * 0.6); if (hash(w + 7) > 0.72) head.rotation.z += (hash(w) > 0.5 ? 1 : -1) * 0.38 * Math.sin(clamp((t * 0.6 - w) * 3, 0, 1) * Math.PI);
  }, head);
  out.rig = { root, hips, legs, torso, chest, neck, head, jaw, teeth, arms, skirt };
  return out;
}

// ═════════════ 🐄 Mimic ═════════════
function mimic() {
  const g = new THREE.Group();
  const eyeMat = eyeM('#000000');
  const glowCol = new THREE.Color('#9dff6a'), black = new THREE.Color('#141010');
  const cow = buildCowBody(g, eyeMat);
  cow.eyes.forEach(keep);
  const inside = mat('m54inside', 32, (g2, s, r) => { fill(g2, s, ['#0d0a12', '#110d16', '#0a080e', '#15101a'], r, 2); for (let i = 0; i < 18; i++) { g2.fillStyle = ['#3a6a2a', '#5a9a3a', '#2a4a1e'][i % 3]; g2.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 1); } for (let x = 0; x < s; x += 6) { g2.fillStyle = 'rgba(0,0,0,0.5)'; g2.fillRect(x, 0, 2, s); } }, { glowAmt: 0.08 });
  const tooth = mat('m54tooth', 16, (g2, s, r) => { fill(g2, s, ['#d8d4c4', '#ccc8b6', '#e4e0d2'], r); g2.fillStyle = '#6a6656'; g2.fillRect(0, s - 4, s, 4); }, { glowAmt: 0.4 });
  const arm = mat('m54arm', 32, (g2, s, r) => { fill(g2, s, ['#b4b6a4', '#a6a896', '#c0c2b0', '#9c9e8c'], r, 2); for (let y = 3; y < s; y += 6) { g2.fillStyle = 'rgba(40,44,30,0.35)'; g2.fillRect(0, y, s, 1); } dots(g2, s, ['#7a7e6a', '#5a6a44'], 14, r, 1, 2); }, { glowAmt: 0.25 });
  const joint = mat('m54joint', 16, (g2, s, r) => { fill(g2, s, ['#5a5c4e', '#4e5044', '#66685a'], r); }, { glowAmt: 0.18 });
  const claw = mat('m54claw', 16, (g2, s, r) => { fill(g2, s, ['#2a2a22', '#22221c'], r); g2.fillStyle = '#d8d8c8'; g2.fillRect(0, 0, s, 4); }, { glowAmt: 0.3 });
  // per-monster glow (the seams + throat follow the eye colour)
  const seamMat = new THREE.MeshBasicMaterial({ color: glowCol.clone(), toneMapped: false, transparent: true, opacity: 0 });
  const throatMat = new THREE.MeshBasicMaterial({ color: glowCol.clone(), toneMapped: false });
  // the inside of the back (hidden while the lid is shut)
  bx(cow.body, 0.62, 0.02, 1.1, inside, 0, 0.965, 0);
  bx(cow.jaw, 0.62, 0.02, 1.1, inside, 0, 0.005, 0.6);
  const throat = keep(bx(cow.body, 0.26, 0.02, 0.44, throatMat, 0, 0.978, 0.05));
  const throatHalo = halo(cow.body, '#9dff6a', 0.9, 0, 1.02, 0.05);
  // 🦷 needle teeth round the rim: they GROW out as it transforms (teeth pivots scale with reveal)
  const teethL = pv(cow.body, 0, 0.96, 0), teethU = pv(cow.jaw, 0, 0, 0);
  const rim = (p, yDir, side) => {
    for (let i = 0; i < 11; i++) for (const sd of [-1, 1]) { const z = side + (-0.52 + i * 0.105), l = 0.13 + hash(i * 3 + sd + yDir) * 0.12; spike(p, [sd * 0.31, 0, z], [sd * 0.27, yDir * l, z + 0.01], 0.022, tooth); if (i % 2) spike(p, [sd * 0.25, 0, z + 0.05], [sd * 0.23, yDir * l * 0.6, z + 0.05], 0.015, tooth); }
    for (let i = 0; i < 6; i++) { const x = -0.25 + i * 0.1, l = 0.15 + hash(i + yDir * 9) * 0.1; spike(p, [x, 0, side + 0.56], [x, yDir * l, side + 0.53], 0.022, tooth); }
  };
  rim(teethL, 1, 0); rim(teethU, -1, 0.6);
  // 👁️ eyes opening inside the lid (they stare at you once it is open)
  const lidEyes = pv(cow.jaw, 0, -0.02, 0);
  const sock = glowM('m54sock', '#030204'), sclera = glowM('m54sclera', '#e8e6c8');
  const lidEyeList = [];
  for (const [x, z, sz] of [[-0.16, 0.35, 0.07], [0.15, 0.42, 0.06], [0.0, 0.62, 0.1], [-0.18, 0.8, 0.05], [0.18, 0.86, 0.065], [-0.05, 0.98, 0.045], [0.1, 0.22, 0.04], [-0.07, 0.24, 0.035]]) {
    bx(lidEyes, sz * 1.7, 0.012, sz * 1.4, sock, x, 0, z);
    bx(lidEyes, sz * 1.3, 0.012, sz * 1.0, sclera, x, -0.006, z);
    lidEyeList.push(keep(bx(lidEyes, sz * 0.5, 0.012, sz * 0.5, eyeMat, x, -0.012, z)));
    bx(lidEyes, sz * 0.2, 0.012, sz * 0.36, sock, x, -0.018, z);
  }
  // 🟩 glowing seams where the hide splits open
  const seams = pv(cow.body, 0, 0, 0);
  for (const sd of [-1, 1]) {
    bx(seams, 0.012, 0.02, 1.16, seamMat, sd * 0.364, 0.955, 0);
    for (const [z, l, a] of [[-0.35, 0.28, 0.3], [0.05, 0.22, -0.4], [0.38, 0.3, 0.2]]) bx(seams, 0.012, l, 0.018, seamMat, sd * 0.364, 0.95 - l / 2, z, a, 0, 0);
  }
  bx(seams, 0.7, 0.02, 0.012, seamMat, 0, 0.955, 0.604);
  // 🦴 a ridge of bone spikes tearing up along its back
  const ridge = pv(cow.jaw, 0, 0.36, 0);
  for (let k = 0; k < 6; k++) spike(ridge, [0, 0, 0.12 + k * 0.18], [0, 0.16 + (k % 2) * 0.08, 0.06 + k * 0.18], 0.04, tooth);
  // the many little eyes on the cow face
  const dots2 = [];
  for (const [x, y] of [[-0.18, 0.17], [0.18, 0.17], [-0.06, 0.16], [0.06, 0.16], [0, 0.0], [-0.17, -0.02], [0.2, 0.0]]) dots2.push(keep(bx(cow.head, 0.04, 0.04, 0.02, eyeMat, x, y, 0.215)));
  // 🖐️ two long pale arms that unfold OUT of the mouth
  const arms = [-1, 1].map((sd) => {
    const sh = pv(cow.body, sd * 0.15, 0.95, 0.32);
    bx(sh, 0.13, 0.13, 0.13, joint, 0, 0, 0); bx(sh, 0.1, 0.8, 0.1, arm, 0, 0.4, 0);
    for (let k = 0; k < 3; k++) bx(sh, 0.12, 0.03, 0.12, joint, 0, 0.2 + k * 0.2, 0);
    const el = pv(sh, 0, 0.8, 0); bx(el, 0.12, 0.12, 0.12, joint, 0, 0, 0); bx(el, 0.085, 0.78, 0.085, arm, 0, 0.39, 0);
    const hand = pv(el, 0, 0.78, 0); bx(hand, 0.17, 0.16, 0.05, arm, 0, 0.07, 0);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.042; beam(hand, [x, 0.13, 0], [x * 1.6, 0.42, 0.06], 0.026, 0.026, arm); beam(hand, [x * 1.6, 0.42, 0.06], [x * 1.8, 0.6, 0.2], 0.022, 0.022, arm); spike(hand, [x * 1.8, 0.6, 0.2], [x * 1.9, 0.63, 0.32], 0.014, claw); }
    return { sh, el, hand, sd };
  });
  const step = { ph: 0 };
  const out = api(g, 1.4, 0.55, [...cow.eyes, ...dots2, ...lidEyeList], eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0;
    const r = clamp(s.reveal || 0, 0, 1);
    step.ph += dt * (sp > 0.05 ? 3.0 * Math.min(1.6, 0.5 + sp * 0.5) : 0);
    const sw = Math.sin(step.ph) * Math.min(1, sp / 2);
    const legScale = 1 + 2.0 * r;
    cow.legs.forEach((l, i) => {
      l.scale.set(1 - 0.45 * r, legScale, 1 - 0.45 * r);
      const swing = (i === 0 || i === 3 ? sw : -sw) * (0.45 - 0.2 * r);
      if (r >= 1) { // 🦴 broken-joint walk: legs snap between angles and bend the wrong way
        const jj = Math.round(swing * 5) / 5;
        l.rotation.x = jj * 1.6 + (i < 2 ? -0.25 : 0.35);
        l.rotation.z = (i % 2 ? 1 : -1) * (0.15 + Math.max(0, Math.sin(t * 3.1 + i * 1.7)) * 0.35);
      } else { l.rotation.x = swing; l.rotation.z = 0; }
    });
    cow.body.position.y = 0.6 * (legScale - 1) + Math.abs(sw) * 0.03;
    cow.body.rotation.z = r >= 1 ? Math.round(sw * 3) / 3 * 0.12 : Math.sin(t * 40) * 0.02 * r * (1 - r) * 4; // shudders mid-change
    // the lid-mouth: yawns open as it changes, chomps when it attacks
    const chomp = at > 0 ? Math.abs(Math.sin(at * Math.PI * 2)) * 0.45 : 0;
    cow.jaw.rotation.x = -(smooth(0.05, 0.7, r) * 1.2 + Math.sin(t * 3) * 0.05 * r) + chomp * r * 0.9 - chomp * 0.2;
    // the cow head twists round until it hangs upside-down, with sudden jerks
    const tw = smooth(0.15, 0.9, r);
    cow.head.rotation.set(tw * 0.9, (1 - r) * Math.sin(t * 0.5) * 0.15, tw * (2.75 + Math.sin(t * 4.1) * 0.12 + (Math.sin(t * 1.3) > 0.85 ? 0.5 : 0)));
    const tg = Math.max(0.001, smooth(0.08, 0.6, r));
    teethL.scale.set(1, tg, 1); teethU.scale.set(1, tg, 1);
    teethL.visible = teethU.visible = r > 0.03;
    lidEyes.visible = ridge.visible = r > 0.3; ridge.scale.set(1, Math.max(0.001, smooth(0.3, 1, r)), 1);
    seams.visible = r > 0.01; seamMat.opacity = smooth(0, 0.35, r) * (0.75 + 0.25 * Math.sin(t * 7));
    throat.visible = throatHalo.visible = r > 0.1; throatMat.color.copy(glowCol).multiplyScalar(0.55 + 0.45 * Math.sin(t * 5));
    throatHalo.material.color.copy(glowCol); throatHalo.material.opacity = 0.5 + 0.3 * Math.sin(t * 5);
    dots2.forEach((d) => { d.visible = r > 0.25; });
    eyeMat.color.copy(black).lerp(glowCol, r);
    // arms unfold out of the mouth, fingers twitching; they lunge at you when it attacks
    const ar = smooth(0.35, 1, r);
    arms.forEach(({ sh, el, hand, sd }, i) => {
      sh.visible = ar > 0.02; sh.scale.setScalar(Math.max(0.001, ar));
      const lunge = Math.sin(at * Math.PI);
      sh.rotation.x = lerp(0.2, 0.55, ar) + jerk(Math.sin(t * 2.2 + i * 2), 3) * 0.12 + lunge * 0.9;
      sh.rotation.z = -sd * (0.25 + Math.sin(t * 1.7 + i) * 0.08) * ar;
      el.rotation.x = lerp(1.6, 0.9, ar) - lunge * 0.8 + Math.sin(t * 2.9 + i) * 0.1;
      hand.rotation.x = 0.5 + jerk(Math.sin(t * 5 + i * 1.3), 2) * 0.25 - lunge * 0.4;
    });
    out.height = lerp(1.4, 2.9, r);
  }, cow.head);
  out.setEyeColor = (hex) => { glowCol.set(hex); seamMat.color.set(hex); };
  out.rig = { body: cow.body, jaw: cow.jaw, head: cow.head, legs: cow.legs, teethL, teethU, lidEyes, seams, ridge, arms };
  return out;
}

// ═════════════ 🦇 Rafter Hanger ═════════════
// Built upside-down: the talons grip at y = height (the underside of a block), the face hangs near the bottom.
function hanger() {
  const g = new THREE.Group();
  const skin = mat('h54skin', 32, (g2, s, r) => { fill(g2, s, ['#8a8090', '#81778a', '#938a9a', '#786e80'], r, 2); for (let i = 0; i < 5; i++) { let x = Math.floor(r() * s); g2.fillStyle = 'rgba(70,56,86,0.55)'; for (let y = 0; y < s; y++) { g2.fillRect(x, y, 1, 1); if (r() < 0.3) x += r() < 0.5 ? 1 : -1; } } dots(g2, s, ['#6a6076', '#a49cac'], 16, r, 1, 1); }, { glowAmt: 0.22 });
  const skinD = mat('h54skinD', 32, (g2, s, r) => { fill(g2, s, ['#4e4656', '#453e4c', '#575060'], r, 2); for (let y = 2; y < s; y += 4) { g2.fillStyle = 'rgba(30,24,36,0.4)'; g2.fillRect(0, y, s, 1); } }, { glowAmt: 0.15 });
  const bone = mat('h54bone', 16, (g2, s, r) => { fill(g2, s, ['#c4bab6', '#b8aeaa', '#cec6c2'], r); g2.fillStyle = '#8a7e7e'; g2.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.3 });
  const wing = mat('h54wing', 32, (g2, s, r) => { fill(g2, s, ['#2c2332', '#33293a', '#261e2c'], r, 2); for (let x = 0; x < s; x += 7) { g2.fillStyle = 'rgba(110,90,120,0.4)'; g2.fillRect(x, 0, 1, s); } for (let i = 0; i < 9; i++) g2.clearRect(Math.floor(r() * s), Math.floor(r() * s), 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 4)); }, { glowAmt: 0.1, alphaTest: 0.5, side: THREE.DoubleSide });
  const hair = mat('h54hair', 16, (g2, s, r) => { fill(g2, s, ['#0c0a0e', '#121016', '#08070a'], r); for (let x = 0; x < s; x += 3) { g2.fillStyle = 'rgba(80,70,90,0.35)'; g2.fillRect(x, 0, 1, s); } }, { glowAmt: 0.06 });
  const claw = mat('h54claw', 16, (g2, s, r) => { fill(g2, s, ['#2a2230', '#221c28'], r); g2.fillStyle = '#e0d4cc'; g2.fillRect(0, 0, s, 5); }, { glowAmt: 0.3 });
  const tooth = mat('h54tooth', 16, (g2, s, r) => { fill(g2, s, ['#f0ead8', '#e4dcc8'], r); g2.fillStyle = '#9a9080'; g2.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.45 });
  const face = mat('h54face', 32, (g2, s, r) => {
    fill(g2, s, ['#948a9c', '#8a8092', '#9c94a4'], r, 2);
    for (const cx of [9, 22]) { g2.fillStyle = '#3a3040'; g2.fillRect(cx - 5, 8, 11, 10); g2.fillStyle = '#140e18'; g2.fillRect(cx - 4, 9, 9, 8); } // deep sunken sockets
    g2.fillStyle = '#4a4052'; g2.fillRect(15, 17, 1, 4); g2.fillRect(17, 17, 1, 4); // slit nose
    for (let x = 4; x < 28; x += 3) { g2.fillStyle = 'rgba(50,40,60,0.45)'; g2.fillRect(x, 20, 1, 5); } // sunken cheeks
    g2.fillStyle = '#100a12'; g2.fillRect(4, 25, 24, 7); // mouth band
  }, { glowAmt: 0.24 });
  const gum = glowM('h54gum', '#0a0610'), sock = glowM('h54sock', '#020103');
  const eyeMat = eyeM('#ffe8a0');
  const H = 3.0;
  const top = pv(g, 0, H, 0);
  // feet clamped to the ceiling with long hooked talons
  for (const sd of [-1, 1]) {
    bx(top, 0.13, 0.07, 0.26, skin, sd * 0.13, -0.05, 0);
    for (let k = 0; k < 4; k++) { const x = sd * 0.13 + (k - 1.5) * 0.03; spike(top, [x, -0.05, 0.12], [x, 0.0, 0.22], 0.016, claw); }
    spike(top, [sd * 0.13, -0.05, -0.12], [sd * 0.13, 0.0, -0.2], 0.018, claw);
  }
  // everything below swings from the feet like a pendulum
  const body = pv(top, 0, -0.08, 0);
  const legs = [-1, 1].map((sd) => {
    const sh = pv(body, sd * 0.13, 0, 0); bx(sh, 0.08, 0.6, 0.08, skin, 0, -0.3, 0);
    const kn = pv(sh, 0, -0.6, 0); bx(kn, 0.11, 0.1, 0.11, bone, 0, 0, 0); beam(kn, [0, 0, 0], [-sd * 0.08, -0.36, -0.05], 0.1, 0.1, skin);
    return { sh, kn };
  });
  bx(body, 0.32, 0.18, 0.22, skinD, 0, -1.02, -0.04); // pelvis
  bx(body, 0.28, 0.72, 0.18, skin, 0, -1.45, -0.02); // starved torso (upside-down)
  for (let k = 0; k < 6; k++) bx(body, 0.32, 0.025, 0.2, bone, 0, -1.2 - k * 0.09, -0.015); // ribs
  bx(body, 0.05, 0.5, 0.03, bone, 0, -1.5, 0.08); // breastbone
  for (let k = 0; k < 6; k++) bx(body, 0.055, 0.055, 0.055, bone, 0, -1.1 - k * 0.13, -0.12); // spine knobs
  bx(body, 0.56, 0.12, 0.22, skinD, 0, -1.85, 0); // shoulders (lower end)
  for (const sd of [-1, 1]) spike(body, [sd * 0.26, -1.85, -0.05], [sd * 0.34, -1.6, -0.12], 0.04, bone); // shoulder spurs
  bx(body, 0.09, 0.14, 0.09, skin, 0, -1.95, 0.01); // neck
  // the head (tracked yaw) → an upside-down face
  const head = pv(body, 0, -2.0, 0.02);
  const skull = pv(head, 0, 0, 0); skull.rotation.z = Math.PI; // built upright, then flipped: +y in here = DOWN in the world
  bx(skull, 0.34, 0.42, 0.34, fronted(skin, face), 0, 0.22, 0);
  bx(skull, 0.3, 0.1, 0.3, skin, 0, 0.47, -0.01); // crown
  for (const sd of [-1, 1]) spike(skull, [sd * 0.16, 0.36, -0.02], [sd * 0.3, 0.6, -0.06], 0.05, skin); // pointed bat ears
  for (const sd of [-1, 1]) bx(skull, 0.1, 0.075, 0.012, sock, sd * 0.09, 0.27, 0.171);
  const eyes = [-1, 1].map((sd) => keep(bx(skull, 0.065, 0.05, 0.012, eyeMat, sd * 0.09, 0.27, 0.176)));
  eyes.push(...[-1, 1].map((sd) => keep(bx(skull, 0.025, 0.025, 0.012, eyeMat, sd * 0.055, 0.36, 0.174))));
  for (const sd of [-1, 1]) halo(skull, '#ffe8a0', 0.2, sd * 0.09, 0.27, 0.19);
  // jaw hangs (world-up) and gapes; needle teeth
  bx(skull, 0.26, 0.05, 0.22, gum, 0, 0.06, 0.05);
  for (let k = 0; k < 11; k++) { const x = -0.12 + k * 0.024; spike(skull, [x, 0.085, 0.165], [x, 0.085 - 0.05 - (k % 2) * 0.025, 0.168], 0.008, tooth); }
  const jaw = pv(skull, 0, 0.06, -0.1);
  bx(jaw, 0.28, 0.07, 0.28, skin, 0, -0.04, 0.12);
  for (let k = 0; k < 10; k++) { const x = -0.11 + k * 0.024; spike(jaw, [x, -0.01, 0.265], [x, 0.03 + (k % 2) * 0.02, 0.268], 0.008, tooth); }
  // long stringy hair hanging down to the floor, in 3 swaying clumps (world frame = head, not the flipped skull)
  const hairs = [-1, 0, 1].map((c) => {
    const p = pv(head, c * 0.1, -0.5, -0.03);
    for (let k = 0; k < 6; k++) { const x = (hash(k + c * 7 + 2) - 0.5) * 0.12, z = (hash(k + c * 5 + 9) - 0.5) * 0.28, l = 0.45 + hash(k * 3 + c) * 0.4; bx(p, 0.025, l, 0.025, hair, x, -l / 2, z); }
    return p;
  });
  // long dangling arms with torn wing skin to the body; long hooked fingers brush the floor
  const arms = [-1, 1].map((sd) => {
    const sh = pv(body, sd * 0.3, -1.82, 0);
    bx(sh, 0.1, 0.1, 0.1, bone, 0, 0, 0); bx(sh, 0.07, 0.48, 0.07, skin, 0, -0.24, 0);
    tris(sh, wing, [[[0, 0, 0], [0, -0.46, 0], [-sd * 0.16, 0.75, -0.03]], [[0, -0.46, 0], [sd * 0.2, -0.1, -0.02], [-sd * 0.16, 0.75, -0.03]], [[0, -0.46, 0], [sd * 0.3, 0.3, -0.03], [sd * 0.2, -0.1, -0.02]]]);
    const el = pv(sh, 0, -0.48, 0); bx(el, 0.08, 0.08, 0.08, bone, 0, 0, 0); bx(el, 0.055, 0.46, 0.055, skin, 0, -0.23, 0);
    tris(el, wing, [[[0, 0, 0], [0, -0.44, 0], [sd * 0.22, -0.05, -0.02]], [[0, -0.44, 0], [sd * 0.3, -0.35, -0.02], [sd * 0.22, -0.05, -0.02]]]);
    const hand = pv(el, 0, -0.46, 0); bx(hand, 0.1, 0.11, 0.035, skin, 0, -0.05, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.026, -0.1, 0); beam(f, [0, 0, 0], [(k - 1.5) * 0.02, -0.18, 0.02], 0.018, 0.018, skin); beam(f, [(k - 1.5) * 0.02, -0.18, 0.02], [(k - 1.5) * 0.03, -0.3, 0.08], 0.015, 0.015, skin); spike(f, [(k - 1.5) * 0.03, -0.3, 0.08], [(k - 1.5) * 0.03, -0.32, 0.15], 0.01, claw); fingers.push(f); }
    return { sh, el, hand, fingers, sd };
  });
  const out = api(g, H, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0, al = s.alert ? 1 : 0;
    body.rotation.z = Math.sin(t * 0.7) * 0.07; // slow pendulum sway
    body.rotation.x = Math.sin(t * 0.5) * 0.05;
    legs.forEach(({ sh, kn }, i) => { sh.rotation.x = 0.25 + Math.sin(t * 0.7 + i) * 0.03; kn.rotation.x = -0.35; });
    arms.forEach(({ sh, el, hand, fingers, sd }, i) => {
      sh.rotation.z = sd * (0.42 + Math.sin(t * 1.1 + i) * 0.05) - sd * al * 0.15;
      el.rotation.z = -sd * 0.28;
      sh.rotation.x = Math.sin(t * 0.9 + i * 2) * 0.1 - al * 0.25;
      el.rotation.x = 0.1 + Math.sin(t * 1.4 + i) * 0.06 - al * 0.3;
      hand.rotation.x = -al * 0.3;
      fingers.forEach((f, k) => { f.rotation.x = -0.1 - jerk(Math.max(0, Math.sin(t * 2.7 + k * 1.9 + i * 2)), 2) * 0.45; });
    });
    hairs.forEach((p, i) => { p.rotation.x = Math.sin(t * 0.8 + i) * 0.08; p.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.1; });
    // the head slowly turns ... and now and then whips right round like an owl
    const w = Math.floor(t / 4.5), ph = t / 4.5 - w;
    const whip = w > 0 && hash(w + 3) > 0.62 ? (hash(w) > 0.5 ? 1 : -1) * 2.7 * Math.sin(smooth(0, 0.18, ph) * Math.PI * 0.5) * (1 - smooth(0.55, 0.75, ph)) : 0;
    head.userData.ly = (head.userData.ly || 0) + (clamp(s.lookYaw || 0, -1.2, 1.2) - (head.userData.ly || 0)) * Math.min(1, dt * 5);
    head.rotation.set(0, head.userData.ly + Math.sin(t * 0.4) * 0.45 * (1 - al * 0.6) + whip, jerk(Math.sin(t * 0.9) * 0.1, 3));
    jaw.rotation.x = -(0.08 + al * (0.25 + Math.sin(t * 3) * 0.05)); // (flipped skull: negative = gape)
    if (at > 0) { // snatch forward-down then yank up, mouth wide
      const k = Math.sin(at * Math.PI);
      arms.forEach(({ sh, el, fingers }) => { sh.rotation.x = -1.4 * k; el.rotation.x = -0.7 * k; fingers.forEach((f) => { f.rotation.x = -0.9 * k; }); });
      body.rotation.x = -0.45 * k;
      jaw.rotation.x = -(0.15 + 0.55 * k);
    }
  }, head);
  out.rig = { top, body, legs, head, skull, jaw, hairs, arms };
  return out;
}

// ═════════════ 🌲 Timber-Stalker ═════════════
function timberMats() {
  const bark = mat('t54bark', 32, (g, s, r) => { fill(g, s, ['#2e241c', '#382c22', '#261d16', '#33281f'], r, 2); for (let x = 0; x < s; x += 4 + Math.floor(r() * 3)) { g.fillStyle = '#150f0a'; for (let y = 0; y < s; y++) g.fillRect(x + (Math.sin(y * 0.5 + x) > 0.6 ? 1 : 0), y, 1, 1); g.fillStyle = 'rgba(110,90,66,0.35)'; g.fillRect(x + 2, 0, 1, s); } for (let i = 0; i < 3; i++) { g.fillStyle = ['#3e5a26', '#4a6a2c', '#34501f'][i]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 4 + Math.floor(r() * 4), 2 + Math.floor(r() * 3)); } }, { glowAmt: 0.13 });
  const dead = mat('t54dead', 16, (g, s, r) => { fill(g, s, ['#8a8070', '#7c7262', '#968c7c', '#6e6456'], r); for (let x = 1; x < s; x += 3) { g.fillStyle = 'rgba(40,34,26,0.5)'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.2 });
  const moss = mat('t54moss', 32, (g, s, r) => { fill(g, s, ['#2e4a1c', '#3a5a22', '#243c16', '#44662a'], r, 2); tear(g, s, r, 4, 20, 2); }, { glowAmt: 0.12, alphaTest: 0.5, side: THREE.DoubleSide });
  const leaves = mat('t54leaves', 32, (g, s, r) => { fill(g, s, ['#1e3216', '#28401c', '#18280f', '#34281a'], r, 2); dots(g, s, ['#6a4a1e', '#8a5a22'], 10, r, 2, 2); for (let i = 0; i < 26; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * s), 2 + Math.floor(r() * 3), 2 + Math.floor(r() * 3)); }, { glowAmt: 0.1, alphaTest: 0.5 });
  const face = mat('t54face', 32, (g, s, r) => {
    fill(g, s, ['#3a2e22', '#44362a', '#30261c'], r, 2);
    for (let x = 0; x < s; x += 5) { g.fillStyle = '#1a130c'; g.fillRect(x, 0, 1, s); }
    for (const cx of [9, 22]) { g.fillStyle = '#5a4a36'; g.fillRect(cx - 5, 8, 11, 11); g.fillStyle = '#1e160e'; g.fillRect(cx - 4, 9, 9, 9); g.fillStyle = '#060403'; g.fillRect(cx - 3, 10, 7, 7); } // knot-hole rings
    crack(g, s, '#120c07', r, 3);
    g.fillStyle = '#060403'; g.fillRect(3, 27, 26, 5); // mouth gap at the bottom
  }, { glowAmt: 0.16 });
  const splinter = mat('t54splinter', 16, (g, s, r) => { fill(g, s, ['#c8b898', '#b8a888', '#d8c8a8'], r); g.fillStyle = '#5a4a36'; g.fillRect(0, s - 4, s, 4); }, { glowAmt: 0.35 });
  const fungus = mat('t54fungus', 16, (g, s, r) => { fill(g, s, ['#d8c49a', '#c8b48a', '#e4d4aa'], r); g.fillStyle = '#8a6a3a'; g.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.3 });
  return { bark, dead, moss, leaves, face, splinter, fungus };
}

function timberStalker() {
  const g = new THREE.Group();
  const M = timberMats();
  const cavity = glowM('t54cavity', '#050302');
  const emberMat = new THREE.MeshBasicMaterial({ color: '#ff9a2a', toneMapped: false }); // per monster (pulses)
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#ff7a18', toneMapped: false });
  const eyeMat = eyeM('#ffb02e');
  const root = pv(g, 0, 0, 0);
  const HIP = 2.45;
  const hips = pv(root, 0, HIP, 0);
  bx(hips, 0.86, 0.38, 0.52, M.bark, 0, 0, -0.02);
  bx(hips, 0.4, 0.2, 0.3, M.bark, 0.2, -0.15, 0.1, 0.3, 0.4, 0.2); // gnarled knot
  // legs: twisted trunks with knots, root feet spreading over the ground
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.32, -0.12, 0); bx(th, 0.3, 1.22, 0.3, M.bark, 0, -0.6, 0); bx(th, 0.38, 0.24, 0.38, M.bark, 0, -0.3, 0.02, 0, 0.5, 0);
    const kn = pv(th, 0, -1.2, 0); bx(kn, 0.34, 0.22, 0.34, M.bark, 0, 0, 0, 0, 0.3, 0); bx(kn, 0.23, 1.08, 0.23, M.bark, 0, -0.54, 0);
    const ft = pv(kn, 0, -1.08, 0); bx(ft, 0.36, 0.14, 0.42, M.bark, 0, -0.02, 0.05);
    for (let k = 0; k < 5; k++) { const a = -1.2 + (k / 4) * 2.4; const dx = Math.sin(a) * 0.55, dz = Math.cos(a) * 0.55; spike(ft, [Math.sin(a) * 0.12, -0.02, 0.05 + Math.cos(a) * 0.15], [dx, -0.08, 0.05 + dz], 0.065, M.bark, 5); }
    spike(ft, [0, -0.02, -0.15], [sd * 0.1, -0.08, -0.55], 0.06, M.bark, 5);
    return { th, kn, ft };
  });
  // torso: a spine-trunk at the back and an OPEN rib cage of branches around a glowing ember heart
  const torso = pv(hips, 0, 0.12, 0); torso.rotation.x = 0.12;
  bx(torso, 0.34, 1.9, 0.3, M.bark, 0, 0.95, -0.24);
  bx(torso, 0.78, 1.35, 0.44, cavity, 0, 0.9, 0.0);
  for (let k = 0; k < 5; k++) {
    const y = 0.3 + k * 0.29, wv = 1.35 - Math.abs(k - 2.2) * 0.12;
    for (const sd of [-1, 1]) {
      const a = [sd * 0.12, y, -0.24], b = [sd * 0.4 * wv, y - 0.02, 0.0], c = [sd * 0.36 * wv, y - 0.06, 0.3], d = [sd * 0.16, y - 0.1, 0.4];
      beam(torso, a, b, 0.11, 0.11, M.bark); beam(torso, b, c, 0.1, 0.1, M.bark); beam(torso, c, d, 0.08, 0.08, k % 2 ? M.dead : M.bark);
    }
  }
  const heart = keep(bx(torso, 0.3, 0.38, 0.26, emberMat, 0, 0.95, 0.12));
  const heartHalo = halo(torso, '#ff9a2a', 1.3, 0, 0.95, 0.12);
  bx(torso, 1.5, 0.32, 0.5, M.bark, 0, 1.85, -0.1); // shoulder yoke
  for (const sd of [-1, 1]) bx(torso, 0.55, 0.16, 0.5, M.leaves, sd * 0.55, 2.03, -0.1, 0.1, 0.3, sd * 0.2); // dead leaf clumps
  for (let i = 0; i < 8; i++) { const x = -0.65 + i * 0.185, l = 0.4 + hash(i + 41) * 0.6; bx(torso, 0.16, l, 0.01, M.moss, x, 1.7 - l / 2, 0.16 + (i % 2) * 0.02, -0.08, 0, (i - 3.5) * 0.04); } // hanging moss
  for (const [x, y, l] of [[-0.2, 1.3, 0.6], [0.18, 0.85, 0.5], [-0.05, 0.45, 0.4]]) beam(torso, [x, y, -0.36], [x * 2, y + l * 0.5, -0.36 - l], 0.1, 0.1, M.dead); // broken branches out of its back
  for (const [sd, y, z, w] of [[-1, 0.7, -0.2, 0.22], [1, 1.2, -0.3, 0.18]]) bx(torso, w, 0.05, w * 0.8, M.fungus, sd * 0.24, y, z);
  // neck + the hollow-log skull
  const neck = pv(torso, 0, 1.95, -0.05); neck.rotation.x = 0.25;
  bx(neck, 0.24, 0.36, 0.24, M.bark, 0, 0.16, 0);
  const head = pv(neck, 0, 0.3, 0.05); head.scale.setScalar(1.3);
  bx(head, 0.64, 0.6, 0.58, fronted(M.bark, M.face), 0, 0.5, 0);
  bx(head, 0.56, 0.14, 0.5, M.bark, 0, 0.86, -0.02);
  bx(head, 0.5, 0.1, 0.45, mouthMat, 0, 0.18, 0.04); // the glowing inside of the mouth
  for (const sd of [-1, 1]) bx(head, 0.13, 0.11, 0.02, cavity, sd * 0.155, 0.6, 0.292);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.04, 0.01, eyeMat, sd * 0.155, 0.6, 0.304)));
  for (const sd of [-1, 1]) halo(head, '#ffb02e', 0.28, sd * 0.155, 0.6, 0.32);
  for (let k = 0; k < 9; k++) { const x = -0.26 + k * 0.065, l = 0.1 + hash(k + 51) * 0.12; spike(head, [x, 0.22, 0.285], [x + (hash(k) - 0.5) * 0.03, 0.22 - l, 0.3], 0.025, M.splinter); }
  const jaw = pv(head, 0, 0.2, -0.22);
  bx(jaw, 0.6, 0.2, 0.56, M.bark, 0, -0.1, 0.22);
  for (let k = 0; k < 8; k++) { const x = -0.23 + k * 0.066, l = 0.09 + hash(k + 61) * 0.12; spike(jaw, [x, 0.0, 0.49], [x, l, 0.51], 0.025, M.splinter); }
  for (let i = 0; i < 6; i++) { const x = -0.22 + i * 0.09, l = 0.35 + hash(i + 71) * 0.4; bx(jaw, 0.08, l, 0.01, M.moss, x, -0.2 - l / 2, 0.45, 0.1, 0, 0); } // moss beard
  // crown of dead, forking branches (a few dead leaves left)
  const crown = [[-0.22, [-0.55, 0.9, -0.1], [-0.2, 0.45, 0.1]], [0.2, [0.6, 0.85, -0.05], [0.25, 0.5, 0.15]], [-0.05, [-0.2, 1.1, -0.3], [0.2, 0.4, -0.1]], [0.1, [0.25, 1.0, -0.35], [-0.2, 0.5, -0.2]], [0.0, [0.05, 0.8, 0.2], [0.25, 0.35, 0.15]]];
  crown.forEach(([x, d1, d2], i) => {
    const a = [x, 0.9, -0.05], b = [x + d1[0], 0.9 + d1[1], -0.05 + d1[2]], c = [b[0] + d2[0], b[1] + d2[1], b[2] + d2[2]];
    beam(head, a, b, 0.09, 0.09, i % 2 ? M.dead : M.bark); beam(head, b, c, 0.055, 0.055, M.dead);
    spike(head, c, [c[0] + d2[0] * 0.4, c[1] + 0.2, c[2] + d2[2] * 0.4], 0.03, M.dead);
    const m2 = [lerp(a[0], b[0], 0.6), lerp(a[1], b[1], 0.6), lerp(a[2], b[2], 0.6)];
    spike(head, m2, [m2[0] - d1[0] * 0.5, m2[1] + 0.35, m2[2] + 0.1], 0.03, M.dead);
    if (i % 2 === 0) bx(head, 0.3, 0.12, 0.28, M.leaves, b[0], b[1], b[2], 0.2, i, 0.1);
  });
  // very long branch arms with twig offshoots and long hooked twig claws
  const arms = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.8, 1.82, -0.08);
    bx(sh, 0.3, 0.3, 0.3, M.bark, 0, 0, 0, 0, 0.4, 0); bx(sh, 0.2, 1.45, 0.2, M.bark, 0, -0.72, 0);
    beam(sh, [sd * 0.08, -0.5, 0], [sd * 0.38, -0.2, 0.1], 0.05, 0.05, M.dead); beam(sh, [sd * 0.08, -1.0, 0], [sd * 0.3, -0.75, -0.15], 0.045, 0.045, M.bark);
    bx(sh, 0.12, 0.5, 0.01, M.moss, 0, -0.5, 0.11);
    const el = pv(sh, 0, -1.45, 0); bx(el, 0.24, 0.2, 0.24, M.bark, 0, 0, 0, 0, 0.5, 0); bx(el, 0.17, 1.35, 0.17, M.bark, 0, -0.67, 0);
    beam(el, [-sd * 0.07, -0.6, 0], [-sd * 0.3, -0.35, 0.12], 0.04, 0.04, M.dead);
    const hand = pv(el, 0, -1.35, 0); bx(hand, 0.26, 0.2, 0.15, M.bark, 0, -0.08, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) {
      const f = pv(hand, (k - 1.5) * 0.072, -0.16, 0), x = (k - 1.5) * 0.03;
      beam(f, [0, 0, 0], [x, -0.4, 0.02], 0.05, 0.05, M.bark); beam(f, [x, -0.4, 0.02], [x * 1.4, -0.72, 0.14], 0.04, 0.04, M.bark);
      spike(f, [x * 1.4, -0.72, 0.14], [x * 1.5, -0.8, 0.3], 0.028, M.dead);
      fingers.push(f);
    }
    const th = pv(hand, -sd * 0.15, -0.1, 0.05); beam(th, [0, 0, 0], [-sd * 0.12, -0.3, 0.12], 0.045, 0.045, M.bark); spike(th, [-sd * 0.12, -0.3, 0.12], [-sd * 0.13, -0.36, 0.26], 0.025, M.dead);
    return { sh, el, hand, fingers, sd };
  });
  let ph = Math.random() * 6;
  const out = api(g, 5.5, 1.0, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2), al = s.alert ? 1 : 0;
    const a = Math.max(s.attack || 0, s.throwing || 0);
    ph += dt * (0.6 + sp * 1.0);
    legs.forEach(({ th, kn, ft }, i) => {
      const p = ph + i * Math.PI, w = Math.sin(p);
      th.rotation.x = -0.1 - w * 0.5 * mv;
      kn.rotation.x = 0.2 + Math.max(0, Math.cos(p)) * 0.6 * mv;
      ft.rotation.x = -0.1 + Math.max(0, w) * 0.2 * mv;
    });
    hips.position.y = HIP + Math.abs(Math.sin(ph)) * 0.12 * mv;
    hips.rotation.y = Math.sin(ph) * 0.1 * mv;
    torso.rotation.z = jerk(Math.sin(ph) * 0.07 * mv + Math.sin(t * 0.5) * 0.035, 12); // creaks like a tree in wind
    torso.rotation.x = 0.12 + mv * 0.12;
    neck.rotation.x = 0.25;
    arms.forEach(({ sh, el, hand, fingers, sd }, i) => {
      const p = ph + i * Math.PI;
      sh.rotation.x = -0.1 - Math.sin(p) * 0.35 * mv + Math.sin(t * 0.7 + i) * 0.04;
      sh.rotation.z = sd * (0.1 + Math.sin(t * 0.6 + i * 2) * 0.03);
      el.rotation.x = -0.25 - al * 0.2;
      hand.rotation.x = -0.1;
      fingers.forEach((f, k) => { f.rotation.x = -(0.15 + jerk(Math.max(0, Math.sin(t * 1.9 + k * 1.3 + i * 2)), 2) * 0.4 + al * 0.2); f.rotation.z = (k - 1.5) * 0.1; });
    });
    if (a > 0) { // big overhead wind-up then the throw / swing
      const k = Math.sin(a * Math.PI);
      arms.forEach(({ sh, el, fingers }) => { sh.rotation.x = -2.6 * k; el.rotation.x = -0.25 - 0.5 * k; fingers.forEach((f) => { f.rotation.x = -0.9 * k; }); });
      torso.rotation.x = 0.12 - k * 0.3 + (a > 0.5 ? (a - 0.5) * 1.2 : 0);
    }
    jaw.rotation.x = 0.08 + al * (0.18 + Math.sin(t * 1.7) * 0.05) + Math.sin(a * Math.PI) * 0.45;
    track(head, s, dt, 0.8, 0.4, 3);
    head.rotation.z = Math.sin(t * 0.6) * 0.06;
    const pulse = 0.7 + 0.3 * Math.sin(t * (al ? 6 : 2.2)) + a * 0.4;
    emberMat.color.setRGB(1, 0.6, 0.16).multiplyScalar(pulse); mouthMat.color.setRGB(1, 0.48, 0.1).multiplyScalar(0.5 + 0.25 * pulse + a * 0.4);
    heartHalo.material.opacity = 0.45 + 0.35 * pulse; heart.scale.setScalar(0.9 + 0.1 * Math.sin(t * (al ? 6 : 2.2)));
  }, head);
  out.rig = { root, hips, legs, torso, neck, head, jaw, arms };
  return out;
}

export const HORROR54B_BUILDERS = { knocker, mimic, hanger, timberStalker };
export { spike, beam, tris, grime, tear }; /* v54d reuses these */
