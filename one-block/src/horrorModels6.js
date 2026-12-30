// 😱 v49A redesigns (kid, Issue #41). Same art kit as horrorModels.js (32 px canvas textures, glowing eyes + halos, static
// parts merged per material by bake(), head tracking with s.lookYaw / s.lookPitch). These builders win over the older
// versions (horrorModels.js / monsterModels2.js keep theirs but they are no longer used).
//  · 🕳️ Hollow Dweller — "longer legs, a bigger movable grin, cartoon blocks on its back, walks like a mutant running around"
//  · 🦜 The Parroted   — "a giant bird with no eyes, bat wings and a mouth so big it can fit an entire base"
//  · 🐶 Toon Hound     — "an adult version with a normal head but creepy teeth, on all 4s"
// Each api also gets `rig` (named pivots) so the EVO forms (evoFormsA.js / evoFormsB.js) can find their bones.
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, grain } from './horrorModels.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const jerk = (v, n = 4) => Math.round(v * n) / n; // snap a smooth swing into twitchy steps
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
const eyeM = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

// a set of triangles (local space) as one mesh: membranes, beak wedges. uv = planar from x/z + y
function tris(parent, m, list, x = 0, y = 0, z = 0) {
  const pos = [], uv = [];
  for (const [a, b, c] of list) for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); uv.push(p[2] * 0.5 + p[0] * 0.5, p[1] * 0.5); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); parent.add(me);
  return me;
}
// a flat-shaded cartoon toy block: bold black outline, a shine in the corner, darker bottom edge
function toyBlock(key, base, dark, light) {
  return mat('h49toy' + key, 16, (g, s, r) => {
    fill(g, s, [base, base, base, dark], r, 2);
    g.fillStyle = base; g.fillRect(2, 2, s - 4, s - 4);
    g.fillStyle = dark; g.fillRect(2, s - 5, s - 4, 3); g.fillRect(s - 5, 2, 3, s - 4);
    g.fillStyle = light; g.fillRect(3, 3, 4, 2); g.fillRect(3, 3, 2, 4);
    g.fillStyle = '#0b0a0e'; g.fillRect(0, 0, s, 2); g.fillRect(0, s - 2, s, 2); g.fillRect(0, 0, 2, s); g.fillRect(s - 2, 0, 2, s);
    dots(g, s, ['rgba(0,0,0,0.25)'], 4, r, 2, 1);
  }, { glowAmt: 0.34 });
}

// ═════════════ 🕳️ Hollow Dweller (v49) ═════════════
// a hunched cave thing on LONG bent-back legs, arms that drag to the ground, a grin wider than its head that opens and
// STRETCHES, and a pile of chunky cartoon toy blocks stuck in its back. Runs in a frantic, lurching, limping scramble.
function hollowDweller() {
  const g = new THREE.Group();
  const skin = mat('h49cave', 32, (g2, s2, r) => { fill(g2, s2, ['#1c2026', '#20252c', '#181c22', '#252a32'], r, 2); for (let i = 0; i < 9; i++) { g2.fillStyle = 'rgba(120,140,160,0.18)'; g2.fillRect(Math.floor(r() * s2), Math.floor(r() * s2), 1, 4); } dots(g2, s2, ['#101318'], 14, r, 2, 2); crack(g2, s2, '#0c0e12', r, 2); }, { glowAmt: 0.13 });
  const bone = mat('h49caveBone', 16, (g2, s2, r) => { fill(g2, s2, ['#3a424e', '#323a45', '#434c59'], r); g2.fillStyle = '#252b33'; for (let y = 2; y < s2; y += 4) g2.fillRect(0, y, s2, 1); }, { glowAmt: 0.16 });
  const gum = mat('h49dwGum', 16, (g2, s2, r) => fill(g2, s2, ['#1a0a14', '#22101a', '#140810'], r), { glowAmt: 0.08 });
  const tooth = mat('h49dwTooth', 16, (g2, s2, r) => { fill(g2, s2, ['#e8e4d4', '#dcd6c2', '#f2eee0'], r); g2.fillStyle = '#9a9480'; g2.fillRect(0, s2 - 3, s2, 3); }, { glowAmt: 0.45 });
  const throat = glowM('h49dwThroat', '#0a0812');
  const deep = glowM('h49dwDeep', '#6a7a9a');
  const blocks = [toyBlock('mustard', '#c9a227', '#8a6c12', '#f2d878'), toyBlock('teal', '#2a8a86', '#185854', '#7ad8d0'), toyBlock('brick', '#b0402e', '#701e14', '#f08a70'), toyBlock('violet', '#7a4a9a', '#4a2a62', '#c8a0e8'), toyBlock('bone', '#d8d2c0', '#9a9482', '#ffffff')];
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const H0 = 2.02;
  const hips = pv(root, 0, H0, 0);
  // LONG digitigrade legs: thigh → knee (forward) → shin → hock (back) → long foot → 3 claw toes
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.17, 0, 0); bx(th, 0.13, 0.95, 0.13, skin, 0, -0.47, 0); bx(th, 0.17, 0.3, 0.17, skin, 0, -0.12, 0);
    const kn = pv(th, 0, -0.95, 0); bx(kn, 0.14, 0.12, 0.14, bone, 0, 0, 0.02); bx(kn, 0.09, 0.95, 0.09, skin, 0, -0.47, 0);
    const an = pv(kn, 0, -0.95, 0); bx(an, 0.11, 0.1, 0.11, bone, 0, 0, 0); bx(an, 0.08, 0.46, 0.08, skin, 0, -0.23, 0);
    const ft = pv(an, 0, -0.46, 0);
    for (let k = 0; k < 3; k++) bx(ft, 0.035, 0.035, 0.3, bone, (k - 1) * 0.05, -0.01, 0.13, 0, (k - 1) * 0.3, 0);
    bx(ft, 0.035, 0.035, 0.14, bone, 0, -0.01, -0.07);
    return { th, kn, an, ft, sd };
  });
  // body: a thin ribby belly, then a hunched chest on its own pivot (curved spine)
  const torso = pv(hips, 0, 0, 0); torso.rotation.x = 0.55;
  bx(torso, 0.42, 0.26, 0.3, skin, 0, 0.04, 0);
  bx(torso, 0.36, 0.62, 0.28, skin, 0, 0.42, 0);
  for (let k = 0; k < 4; k++) bx(torso, 0.4, 0.03, 0.3, bone, 0, 0.26 + k * 0.1, 0.01); // ribs showing through
  for (let k = 0; k < 4; k++) bx(torso, 0.07, 0.08, 0.08, bone, 0, 0.1 + k * 0.16, -0.16);
  const chest = pv(torso, 0, 0.66, 0); chest.rotation.x = 0.4;
  bx(chest, 0.58, 0.4, 0.42, skin, 0, 0.16, 0);
  bx(chest, 0.7, 0.16, 0.36, skin, 0, 0.34, 0); // bony shoulders
  for (let k = 0; k < 3; k++) bx(chest, 0.07, 0.08, 0.08, bone, 0, 0.05 + k * 0.14, -0.22);
  // 🧱 cartoon toy blocks jammed into its back (3 wobbling clusters)
  const BLK = [
    [chest, [[0.0, 0.28, -0.24, 0.42, 0, 0.3, 0.2, 0], [-0.24, 0.08, -0.2, 0.28, 1, -0.4, 0.5, 0.3], [0.22, 0.04, -0.22, 0.3, 2, 0.2, -0.3, -0.4]]],
    [chest, [[0.08, 0.5, -0.16, 0.24, 3, 0.7, 0.1, 0.5], [-0.16, 0.42, -0.12, 0.2, 4, -0.2, 0.8, -0.2]]],
    [torso, [[0.0, 0.46, -0.2, 0.32, 3, -0.3, 0.4, 0.2], [-0.16, 0.2, -0.16, 0.22, 0, 0.5, -0.2, 0.4], [0.17, 0.3, -0.17, 0.24, 1, 0.1, 0.6, -0.5]]],
  ];
  const jig = BLK.map(([par, list], i) => {
    const p = pv(par, 0, i === 1 ? 0.38 : i === 2 ? 0.3 : 0.12, -0.16); p.userData.i = i;
    for (const [x, y, z, s, m, rx, ry, rz] of list) bx(p, s, s, s, blocks[m], x, y - p.position.y, z + 0.16 - s * 0.32, rx, ry, rz);
    return p;
  });
  // ARMS: long and thin, dangling to the ground, big spidery hands
  const arms = [-1, 1].map((sd) => {
    const a = pv(chest, sd * 0.36, 0.3, 0.04); bx(a, 0.15, 0.15, 0.15, bone, 0, 0, 0); bx(a, 0.085, 1.0, 0.085, skin, 0, -0.5, 0);
    const b = pv(a, 0, -1.0, 0); bx(b, 0.1, 0.1, 0.1, bone, 0, 0, 0); bx(b, 0.07, 0.92, 0.07, skin, 0, -0.46, 0);
    const hand = pv(b, 0, -0.92, 0); bx(hand, 0.16, 0.14, 0.05, skin, 0, -0.06, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.04, -0.12, 0); bx(f, 0.022, 0.3, 0.022, skin, 0, -0.15, 0); bx(f, 0.016, 0.06, 0.03, bone, 0, -0.31, 0.01); fingers.push(f); }
    return { a, b, hand, fingers, sd };
  });
  // the head: flat and wide, two pin-prick eyes up top, and THE GRIN — wider than the head, wraps round the sides
  const neck = pv(chest, 0, 0.4, 0.12); neck.rotation.x = -0.95;
  bx(neck, 0.13, 0.3, 0.13, skin, 0, 0.12, 0);
  const head = pv(neck, 0, 0.28, 0.02); head.scale.setScalar(1.45);
  bx(head, 0.5, 0.2, 0.42, skin, 0, 0.27, 0.0); // skull top
  bx(head, 0.56, 0.12, 0.4, skin, 0, 0.13, 0.01); // upper face (holds the upper teeth)
  bx(head, 0.3, 0.06, 0.3, skin, 0, 0.39, -0.02);
  bx(head, 0.44, 0.06, 0.06, bone, 0, 0.27, 0.215); // brow ridge
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.03, 0.03, 0.01, eyeMat, sd * 0.13, 0.31, 0.215)));
  for (const sd of [-1, 1]) halo(head, '#ffffff', 0.12, sd * 0.13, 0.31, 0.23);
  bx(head, 0.5, 0.2, 0.3, throat, 0, -0.02, 0.0); // the dark inside of the mouth
  bx(head, 0.2, 0.12, 0.02, deep, 0, -0.02, -0.15); // a faint pale glow deep in the throat
  // the grin pivots stretch sideways; the upper teeth arc on `grinU`, the lower on the jaw
  const ARC = (k, n) => -1.35 + (k / (n - 1)) * 2.7;
  const grinU = pv(head, 0, 0.07, 0);
  bx(grinU, 0.64, 0.05, 0.4, gum, 0, 0.015, 0.02);
  for (let k = 0; k < 15; k++) { const a = ARC(k, 15); bx(grinU, 0.05, 0.1, 0.035, tooth, Math.sin(a) * 0.33, -0.04, 0.03 + Math.cos(a) * 0.22, 0, a, (k % 2 ? 0.08 : -0.08)); }
  const jaw = pv(head, 0, 0.05, -0.14);
  bx(jaw, 0.62, 0.07, 0.42, skin, 0, -0.06, 0.15);
  bx(jaw, 0.4, 0.06, 0.2, skin, 0, -0.1, 0.2);
  bx(jaw, 0.58, 0.04, 0.38, gum, 0, -0.02, 0.15);
  for (let k = 0; k < 14; k++) { const a = ARC(k, 14) * 0.98; bx(jaw, 0.05, 0.09, 0.035, tooth, Math.sin(a) * 0.31, 0.03, 0.15 + Math.cos(a) * 0.21, 0, a, (k % 2 ? -0.07 : 0.07)); }
  let ph = Math.random() * 6, lurch = 0;
  const out = api(g, 3.2, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 3);
    ph += dt * (1.1 + sp * 2.3);
    lurch += dt * (0.7 + sp * 0.9);
    // 🏃 the mutant run: an uneven limping stride (one leg drags), knees pumping high, the body rolling and lurching
    legs.forEach(({ th, kn, an, ft }, i) => {
      const p = ph + i * Math.PI + (i ? 0.55 : 0);
      const w = Math.sin(p) + (i ? 0.35 * Math.sin(p * 2) : 0);
      th.rotation.x = -0.55 - w * 0.8 * mv;
      th.rotation.z = (i ? -1 : 1) * (0.06 + 0.12 * mv);
      kn.rotation.x = 1.2 + Math.max(0, Math.cos(p)) * 1.0 * mv;
      an.rotation.x = -0.85 - Math.max(0, -w) * 0.35 * mv;
      ft.rotation.x = 0.2 * Math.max(0, w) * mv;
    });
    hips.position.y = H0 - 0.1 * mv + Math.abs(Math.sin(ph)) * 0.24 * mv + Math.sin(t * 1.4) * 0.02;
    hips.rotation.y = Math.sin(ph) * 0.28 * mv;
    hips.rotation.z = Math.sin(ph) * 0.1 * mv;
    const lean = 0.25 * mv + Math.sin(ph * 2) * 0.08 * mv;
    torso.rotation.x = 0.55 + lean;
    torso.rotation.z = Math.sin(ph + 0.6) * 0.32 * mv + Math.sin(lurch * 0.7) * 0.05;
    chest.rotation.x = 0.4 + Math.sin(t * 1.4) * 0.03;
    chest.rotation.z = jerk(Math.sin(lurch * 1.9 + 1) * 0.28 * mv, 3) + Math.sin(t * 0.9) * 0.03;
    chest.rotation.y = Math.sin(ph + 2) * 0.2 * mv;
    neck.rotation.x = -0.95 - lean * 0.9;
    // arms flail all over the place when it runs; hang and sway when it stands
    arms.forEach(({ a, b, fingers, sd }, i) => {
      const f1 = Math.sin(ph * 1.5 + i * 2.1), f2 = Math.abs(Math.sin(ph * 1.1 + i * 1.3));
      a.rotation.x = -0.95 - lean * 0.6 + Math.sin(t * 0.8 + i * 1.7) * 0.06 + f1 * 1.2 * mv;
      a.rotation.z = sd * (0.18 + 0.7 * mv * f2);
      b.rotation.x = -0.15 - Math.abs(Math.sin(ph * 1.7 + i)) * 1.1 * mv;
      b.rotation.z = -sd * 0.1 * mv;
      fingers.forEach((fg, k) => { fg.rotation.x = -0.25 - Math.sin(t * 3 + k + i) * 0.12 - mv * 0.3 * Math.abs(Math.sin(ph * 3 + k)); fg.rotation.z = (k - 1.5) * 0.12; });
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a, b }) => { a.rotation.x = -0.95 - 1.7 * k; b.rotation.x = -0.6 * k; }); }
    // 🧱 the blocks wobble on its back
    jig.forEach((p, i) => { p.rotation.x = Math.sin(ph * 2 + i * 1.7) * 0.12 * mv + Math.sin(t * 1.1 + i) * 0.03; p.rotation.z = Math.sin(ph * 2.3 + i) * 0.1 * mv; });
    // 😁 THE GRIN: always a little open; it gibbers while running, gapes and stretches when it attacks or spots you
    const idle = 0.1 + (Math.sin(t * 1.3) * 0.5 + 0.5) * 0.12;
    const run = mv * (0.25 + Math.abs(Math.sin(ph * 2.2)) * 0.25);
    const open = clamp(Math.max(idle, run, s.alert ? 0.32 + Math.sin(t * 2.4) * 0.06 : 0) + Math.sin(at * Math.PI) * 0.85, 0, 1.15);
    jaw.rotation.x = open;
    const st = 1 + open * 0.28 + Math.sin(t * 1.9) * 0.02;
    grinU.scale.x = st; jaw.scale.x = st;
    track(head, s, dt, 1.1, 0.5, 9);
    head.rotation.z = jerk(Math.sin(lurch * 2.7) * 0.25 * mv, 3) + (hash(Math.floor(t * 1.6)) > 0.88 ? 0.35 : 0); // twitchy head jerks
  }, head);
  out.rig = { hips, torso, chest, neck, head, jaw, grinU, legs, arms, jig };
  return out;
}

// ═════════════ 🦜 The Parroted (v49) ═════════════
// a GIANT eyeless bird (about 5 m), ragged dark feathers, leathery BAT wings folded like a cloak (the wrist claws stick up
// over its shoulders), and a mouth that splits the whole head open: it gapes so wide a house could fit inside.
function parroted() {
  const g = new THREE.Group();
  const fe = mat('h49paFeather', 32, (g2, s2, r) => { fill(g2, s2, ['#2a2d33', '#30343a', '#25282d', '#383c43'], r, 2); for (let y = 1; y < s2; y += 4) for (let x = (y % 8 ? 0 : 3); x < s2; x += 6) { g2.fillStyle = '#1a1c20'; g2.fillRect(x, y, 4, 1); g2.fillStyle = '#464a52'; g2.fillRect(x + 1, y + 1, 2, 1); } }, { glowAmt: 0.12 });
  const feD = mat('h49paFeatherD', 16, (g2, s2, r) => { fill(g2, s2, ['#1a1c20', '#202328', '#16181b'], r); g2.fillStyle = '#2e3238'; for (let x = 1; x < s2; x += 3) g2.fillRect(x, 0, 1, s2); }, { glowAmt: 0.1 });
  const skin = mat('h49paSkin', 32, (g2, s2, r) => { fill(g2, s2, ['#6a6460', '#625c58', '#726c66', '#5a5450'], r, 2); for (let i = 0; i < 16; i++) { g2.fillStyle = 'rgba(30,24,22,0.35)'; g2.fillRect(Math.floor(r() * s2), Math.floor(r() * s2), 3 + Math.floor(r() * 5), 1); } }, { glowAmt: 0.18 }); // bare wrinkled head skin (no eyes at all)
  const beak = mat('h49paBeak', 16, (g2, s2, r) => { fill(g2, s2, ['#2a2622', '#332e29', '#221f1b', '#3a342e'], r); g2.fillStyle = '#4a4238'; for (let y = 3; y < s2; y += 5) g2.fillRect(0, y, s2, 1); }, { glowAmt: 0.14 });
  const edge = mat('h49paEdge', 16, (g2, s2, r) => fill(g2, s2, ['#8a8070', '#7a7062', '#9a907e'], r), { glowAmt: 0.3 });
  const scale = mat('h49paScale', 16, (g2, s2, r) => { fill(g2, s2, ['#3a3430', '#423b36', '#332e2a'], r); g2.fillStyle = '#221e1a'; for (let y = 0; y < s2; y += 3) g2.fillRect(0, y, s2, 1); }, { glowAmt: 0.12 });
  const talon = mat('h49paTalon', 16, (g2, s2, r) => { fill(g2, s2, ['#1a1816', '#24201c'], r); g2.fillStyle = '#6a625a'; g2.fillRect(0, 0, 2, s2); }, { glowAmt: 0.2 });
  const gum = mat('h49paGum', 16, (g2, s2, r) => { fill(g2, s2, ['#3a1424', '#2e0e1c', '#46182c'], r); g2.fillStyle = '#5a2438'; for (let x = 0; x < s2; x += 4) g2.fillRect(x, 0, 1, s2); }, { glowAmt: 0.12 }); // ridged mouth lining
  const membrane = mat('h49paWing', 32, (g2, s2, r) => { fill(g2, s2, ['#2e2624', '#352c29', '#28201e', '#3a302c'], r, 2); for (let i = 0; i < 7; i++) { g2.fillStyle = 'rgba(90,60,60,0.35)'; let x = Math.floor(r() * s2), y = 0; for (; y < s2; y++) { g2.fillRect(x, y, 1, 1); if (r() < 0.3) x += r() < 0.5 ? 1 : -1; } } dots(g2, s2, ['#1a1412'], 10, r, 2, 2); }, { glowAmt: 0.12, side: THREE.DoubleSide });
  const sacM = new THREE.MeshLambertMaterial({ color: '#6a4a8a', emissive: '#3a1a5a', emissiveIntensity: 0.4 });
  const glowMat = eyeM('#9a4aff'); // no eyes: the glow lives deep in its throat (setEyeColor tints it)
  const root = pv(g, 0, 0, 0);
  const H0 = 1.9;
  // legs: feathered thighs, long scaly shins (backwards knee), 3 toes forward + 1 back, hooked talons
  const legs = [-1, 1].map((sd) => {
    const hip = pv(root, sd * 0.42, H0, -0.1);
    bx(hip, 0.34, 0.95, 0.38, fe, 0, -0.4, 0); bx(hip, 0.4, 0.35, 0.44, feD, 0, -0.68, -0.02);
    const knee = pv(hip, 0, -0.9, 0);
    bx(knee, 0.15, 1.22, 0.15, scale, 0, -0.6, 0); bx(knee, 0.2, 0.16, 0.2, scale, 0, 0, 0);
    const foot = pv(knee, 0, -1.2, 0);
    for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.45; bx(foot, 0.08, 0.07, 0.5, scale, Math.sin(a) * 0.25, -0.04, Math.cos(a) * 0.25, 0, a, 0); bx(foot, 0.05, 0.12, 0.12, talon, Math.sin(a) * 0.52, -0.07, Math.cos(a) * 0.52, 0.6, a, 0); }
    bx(foot, 0.07, 0.06, 0.3, scale, 0, -0.04, -0.15); bx(foot, 0.04, 0.1, 0.1, talon, 0, -0.07, -0.32, -0.6, 0, 0);
    return { hip, knee, foot, sd };
  });
  // the body: a huge leaning feather mass, ragged tatters hanging off it, a long ragged tail
  const torso = pv(root, 0, H0 + 0.05, -0.05); torso.rotation.x = 0.55;
  bx(torso, 1.2, 1.5, 1.0, fe, 0, 0.6, 0);
  bx(torso, 1.0, 1.1, 0.4, fe, 0, 0.7, 0.62); // breast
  bx(torso, 1.36, 0.5, 1.1, feD, 0, 1.2, -0.02); // shoulders
  for (let k = 0; k < 9; k++) { const x = -0.54 + k * 0.135, l = 0.3 + ((k * 37) % 5) * 0.08; bx(torso, 0.12, l, 0.06, feD, x, -0.1 - l * 0.4, 0.5 - (k % 2) * 0.05, 0.25, 0, (k - 4) * 0.04); } // ragged belly tatters
  const tail = pv(torso, 0, 0.05, -0.5);
  for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.22; bx(tail, 0.14, 0.05, 1.3 - Math.abs(k - 2) * 0.2, feD, Math.sin(a) * 0.3, 0, -0.6, -0.35, a, 0); }
  // neck: an S-curve of 4 links with a ragged ruff at the base and the throat sac in front
  const nk = [];
  let np = pv(torso, 0, 1.35, 0.42); np.rotation.x = -0.75;
  const NL = [0.5, 0.48, 0.46, 0.4], NR = [-0.75, -0.35, 0.35, 0.25];
  for (let i = 0; i < 4; i++) {
    const w = 0.56 - i * 0.05;
    bx(np, w, NL[i] + 0.08, w, fe, 0, NL[i] * 0.5, 0);
    nk.push(np);
    if (i < 3) { const n2 = pv(np, 0, NL[i], 0); n2.rotation.x = NR[i + 1]; np = n2; }
  }
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; bx(nk[0], 0.12, 0.5, 0.06, feD, Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3, Math.cos(a) * 0.5, a, -Math.sin(a) * 0.5); }
  const sac = keep(bx(nk[1], 0.36, 0.42, 0.24, sacM, 0, 0.2, 0.26)); // swells when it copies a sound
  // the head: bare, wrinkled, NO EYES (skin grown over where they should be), and a mouth that splits it right open
  const head = pv(nk[3], 0, NL[3], 0.02); head.scale.setScalar(1.3);
  // upper half: skull + a long heavy upper beak with a hooked tip
  bx(head, 0.9, 0.42, 0.84, skin, 0, 0.26, 0.0);
  bx(head, 0.7, 0.16, 0.6, skin, 0, 0.5, -0.06);
  for (const sd of [-1, 1]) { bx(head, 0.12, 0.14, 0.24, skin, sd * 0.42, 0.3, 0.16); bx(head, 0.04, 0.05, 0.16, glowM('h49paScar', '#1a1414'), sd * 0.475, 0.32, 0.16); } // bulges of skin where eyes should be, sealed shut
  for (let k = 0; k < 6; k++) bx(head, 0.06, 0.4 - k * 0.04, 0.06, feD, 0, 0.62, -0.32 - k * 0.07, -0.9 - k * 0.12, 0, 0); // a ragged crest
  bx(head, 1.0, 0.3, 0.62, beak, 0, 0.18, 0.7);
  bx(head, 0.84, 0.25, 0.6, beak, 0, 0.15, 1.28);
  bx(head, 0.6, 0.22, 0.52, beak, 0, 0.12, 1.82);
  bx(head, 0.34, 0.3, 0.2, beak, 0, 0.02, 2.12, 0.5, 0, 0); // hooked tip
  bx(head, 0.06, 0.05, 1.3, beak, 0, 0.32, 1.2); // ridge
  bx(head, 0.94, 0.04, 1.9, gum, 0, 0.02, 1.08); // roof of the mouth
  for (const sd of [-1, 1]) for (let k = 0; k < 11; k++) bx(head, 0.05, 0.1, 0.1, edge, sd * (0.46 - k * 0.022), -0.03, 0.42 + k * 0.155, 0, 0, sd * 0.2); // serrated edges
  // the jaw hinges at the BACK of the skull, so the gape goes right through the head
  const jaw = pv(head, 0, 0.04, -0.36);
  bx(jaw, 0.88, 0.24, 0.84, skin, 0, -0.12, 0.36);
  bx(jaw, 0.96, 0.22, 0.6, beak, 0, -0.1, 1.06);
  bx(jaw, 0.8, 0.2, 0.6, beak, 0, -0.08, 1.64);
  bx(jaw, 0.54, 0.18, 0.46, beak, 0, -0.06, 2.16);
  bx(jaw, 0.9, 0.04, 2.0, gum, 0, 0.02, 1.26); // floor of the mouth
  for (const sd of [-1, 1]) for (let k = 0; k < 10; k++) bx(jaw, 0.05, 0.09, 0.1, edge, sd * (0.44 - k * 0.022), 0.06, 0.8 + k * 0.155, 0, 0, -sd * 0.2);
  // deep in the throat: a soft purple glow (the sound it is about to copy)
  const glow = keep(bx(head, 0.5, 0.32, 0.04, glowMat, 0, 0.0, -0.3));
  const glowHalo = halo(head, '#9a4aff', 0.9, 0, 0.0, -0.26);
  // 🦇 BAT WINGS: arm bones (shoulder → elbow → wrist) + 4 long finger bones, a leathery membrane with scalloped edges.
  // Rest = folded like a cloak with the wrist claws sticking up over its shoulders; spread = a huge span.
  const wings = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.62, 1.3, 0.1);
    bx(sh, 0.24, 0.24, 0.24, fe, 0, 0, 0); bx(sh, 0.15, 1.2, 0.15, skin, 0, -0.6, 0);
    tris(sh, membrane, [[[0, -0.05, 0], [0, -1.15, 0], [0, -0.85, -0.9]], [[0, -0.05, 0], [0, -0.85, -0.9], [0, -0.1, -0.65]]]);
    const el = pv(sh, 0, -1.2, 0); bx(el, 0.18, 0.18, 0.18, skin, 0, 0, 0); bx(el, 0.11, 1.7, 0.11, skin, 0, -0.85, 0);
    tris(el, membrane, [[[0, 0, 0], [0, -1.7, 0], [0, -1.1, -1.0]], [[0, 0, 0], [0, -1.1, -1.0], [0, -0.1, -0.85]]]);
    const wr = pv(el, 0, -1.7, 0); bx(wr, 0.13, 0.13, 0.13, skin, 0, 0, 0);
    // thumb claw (points "forward" off the wrist)
    bx(wr, 0.05, 0.3, 0.05, skin, 0, 0.14, 0.04, -0.4, 0, 0); bx(wr, 0.04, 0.16, 0.08, talon, 0, 0.32, 0.12, -1.0, 0, 0);
    const F = [0.05, 0.42, 0.8, 1.2].map((a, k) => { const L = [2.7, 2.9, 2.5, 2.0][k]; return { a, L, tip: [0, -Math.cos(a) * L, -Math.sin(a) * L] }; });
    for (const f of F) { const b = bx(wr, 0.06, f.L, 0.06, skin, 0, -Math.cos(f.a) * f.L / 2, -Math.sin(f.a) * f.L / 2); b.rotation.x = f.a; }
    const mem = [];
    for (let k = 0; k < F.length - 1; k++) { const A = F[k].tip, B = F[k + 1].tip, M = [0, (A[1] + B[1]) * 0.5 * 0.78, (A[2] + B[2]) * 0.5 * 0.78]; mem.push([[0, 0, 0], A, M], [[0, 0, 0], M, B]); }
    { const A = F[3].tip, M = [0, A[1] * 0.4, A[2] * 0.75 - 0.2]; mem.push([[0, 0, 0], A, M], [[0, 0, 0], M, [0, 0.1, -0.85]]); } // back to the forearm edge
    tris(wr, membrane, mem);
    // folded / spread shoulder orientations (spread = arm straight out to the side and a bit up, the fan of fingers hanging
    // below it, so the membrane faces forward like a huge cloak held open; the torso's forward lean is undone)
    const qF = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, sd * 0.1, sd * 0.22));
    const Y = new THREE.Vector3(-sd * 0.766, -0.643, 0), Z = new THREE.Vector3(-sd * 0.643, 0.766, 0), X = new THREE.Vector3().crossVectors(Y, Z);
    const qS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.55).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)));
    return { sh, el, wr, sd, qF, qS };
  });
  const qFlap = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1);
  let ph = Math.random() * 6, spread = 0, bob = 0;
  const out = api(g, 5.2, 0.95, [glow], glowMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.5), at = s.attack || 0, sing = s.sing || 0;
    ph += dt * (0.9 + sp * 1.05);
    const w = Math.sin(ph);
    // big heavy bird stride: thighs swing, toes lift, body bobs and rolls
    legs.forEach(({ hip, knee, foot }, i) => {
      const ww = i ? -w : w, lift = Math.max(0, Math.cos(ph + i * Math.PI));
      hip.rotation.x = -0.55 + ww * 0.55 * mv;
      knee.rotation.x = 1.0 + lift * 0.7 * mv;
      foot.rotation.x = -0.45 - lift * 0.5 * mv + Math.max(0, -ww) * 0.2 * mv;
    });
    root.position.y = Math.abs(Math.cos(ph)) * 0.12 * mv - 0.06 * mv;
    torso.rotation.z = w * 0.08 * mv;
    torso.rotation.x = 0.55 + Math.sin(t * 0.8) * 0.02;
    tail.rotation.x = Math.sin(t * 1.1) * 0.06 - w * 0.05 * mv; tail.rotation.y = Math.sin(t * 0.7) * 0.1;
    // the bird head-bob: the neck pumps in jerky steps while it walks; flicks its blind head toward sounds
    bob = jerk(Math.sin(ph * 2) * 0.5 + 0.5, 2) * mv;
    nk[0].rotation.x = -0.75 + bob * 0.15;
    nk[2].rotation.x = 0.35 - bob * 0.2;
    sac.scale.setScalar(1 + sing * 0.9 * (0.7 + 0.3 * Math.sin(t * 30)));
    sacM.emissiveIntensity = 0.4 + sing * 1.4;
    // wings: folded at rest, half-open (balancing) when it walks, WIDE open when it screams or attacks
    const want = Math.max(0.15 * mv, s.alert ? 0.3 : 0, sing * 0.8, Math.min(1, Math.sin(at * Math.PI) * 1.6));
    spread += (want - spread) * Math.min(1, dt * 7);
    const flap = Math.sin(t * 2.2) * 0.12 * spread;
    wings.forEach(({ sh, el, wr, sd, qF, qS }) => {
      sh.quaternion.slerpQuaternions(qF, qS, spread).premultiply(qFlap.setFromAxisAngle(ZAX, sd * flap));
      el.rotation.set(lerp(2.75, -0.25, spread), 0, sd * lerp(-0.12, 0, spread));
      wr.rotation.set(lerp(-2.55, -0.15, spread), 0, sd * lerp(0.05, 0, spread));
    });
    // 👄 THE MOUTH: a slow hungry gape at rest, trembles open while it copies a sound, and opens ENORMOUSLY to attack
    const idle = 0.06 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.08;
    const open = clamp(Math.max(idle, sing * (0.55 + 0.15 * Math.sin(t * 25)), s.alert ? 0.22 : 0) + Math.sin(at * Math.PI) * 1.0, 0, 1.25);
    jaw.rotation.x = open;
    glowMat.opacity = 1; glowHalo.material.opacity = 0.3 + open * 0.6;
    track(head, s, dt, 0.8, 0.4, 4);
    head.rotation.x -= open * 0.3; // the top of the head tips back as the mouth gapes
    head.rotation.z = Math.sin(t * 0.9) * 0.12 + (hash(Math.floor(t * 2)) > 0.85 ? 0.45 : 0); // bird-like head flicks
  }, head);
  out.bodyHeight = 5.2;
  out.rig = { torso, tail, neck: nk, head, jaw, sac, legs, wings };
  return out;
}

// ═════════════ 🐶 Toon Hound (v49) ═════════════
// a grown-up cartoon dog on all fours: lean, long rubber-hose legs, a real dog head (long muzzle, tall pointed ears),
// narrow pie-cut eyes under angry brows — and far too many flat, human-looking teeth with long fangs in a grin it can't close.
// Still an old black-and-white cartoon (greys + film grain).
function toonHound() {
  const g = new THREE.Group();
  const fur = mat('h49ink', 32, (g2, s2, r) => { fill(g2, s2, ['#141414', '#191919', '#101010', '#1d1d1d'], r, 2); dots(g2, s2, ['#2a2a2a'], 20, r, 2, 1); grain(g2, s2, r, 8, 0.12); }, { glowAmt: 0.16 });
  const furHi = mat('h49inkHi', 16, (g2, s2, r) => { fill(g2, s2, ['#262626', '#2c2c2c', '#222222'], r); grain(g2, s2, r, 4, 0.12); }, { glowAmt: 0.18 });
  const white = mat('h49white', 32, (g2, s2, r) => { fill(g2, s2, ['#e9e6dc', '#efece2', '#e2dfd4'], r, 2); dots(g2, s2, ['#c8c4b8'], 16, r, 1, 1); grain(g2, s2, r, 6, 0.1); }, { glowAmt: 0.3 });
  const eyeW = mat('h49houndEye', 16, (g2, s2, r) => {
    g2.fillStyle = '#0c0c0c'; g2.fillRect(0, 0, s2, s2);
    g2.fillStyle = '#e9e6dc'; g2.fillRect(1, 4, s2 - 2, s2 - 5); // narrow white eye under a heavy lid
    g2.fillStyle = '#0c0c0c'; g2.fillRect(6, 5, 5, s2 - 7); g2.fillStyle = '#e9e6dc'; g2.fillRect(9, 6, 2, 3); // pie-cut pupil
    grain(g2, s2, r, 3, 0.12);
  }, { glowAmt: 0.35 });
  const gum = mat('h49houndGum', 16, (g2, s2, r) => fill(g2, s2, ['#3a0c10', '#2e080c', '#46121a'], r), { glowAmt: 0.12 });
  const tooth = mat('h49houndTooth', 16, (g2, s2, r) => { fill(g2, s2, ['#f4f0e0', '#e8e2cc', '#fbf8ee'], r); g2.fillStyle = '#b8b098'; g2.fillRect(0, s2 - 2, s2, 2); g2.fillRect(s2 - 1, 0, 1, s2); }, { glowAmt: 0.38 });
  const claw = mat('h49houndClaw', 16, (g2, s2, r) => { fill(g2, s2, ['#3a3a3a', '#2c2c2c'], r); g2.fillStyle = '#8a8a8a'; g2.fillRect(0, 0, 2, s2); }, { glowAmt: 0.2 });
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const TY = 1.06;
  const torso = pv(root, 0, TY, 0);
  // lean adult body: deep chest, tucked waist, narrow hips, a white chest blaze
  bx(torso, 0.56, 0.62, 0.62, fur, 0, 0.02, 0.34);
  bx(torso, 0.4, 0.42, 0.62, fur, 0, 0.08, -0.22);
  bx(torso, 0.48, 0.48, 0.42, fur, 0, 0.06, -0.6);
  bx(torso, 0.34, 0.44, 0.06, white, 0, -0.04, 0.66);
  bx(torso, 0.3, 0.1, 0.5, white, 0, -0.26, 0.3);
  for (let k = 0; k < 6; k++) bx(torso, 0.08, 0.06, 0.1, furHi, 0, 0.36 - (k > 2 ? 0.06 : 0), 0.5 - k * 0.2); // spine knobs
  for (let k = 0; k < 3; k++) bx(torso, 0.58, 0.03, 0.06, furHi, 0, -0.02 - k * 0.1, 0.26 - k * 0.09); // ribs under the fur
  // legs: front (shoulder → elbow → paw) and back (hip → knee → hock → paw); white socks + dark claws
  const paw = (p, sd) => { bx(p, 0.2, 0.1, 0.26, white, 0, -0.01, 0.06); for (let k = 0; k < 3; k++) bx(p, 0.03, 0.04, 0.09, claw, (k - 1) * 0.06, -0.03, 0.22, 0.3, 0, 0); void sd; };
  const front = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.25, -0.02, 0.42); bx(sh, 0.18, 0.56, 0.22, fur, 0, -0.2, 0);
    const el = pv(sh, 0, -0.5, 0); bx(el, 0.12, 0.48, 0.13, fur, 0, -0.24, 0); bx(el, 0.14, 0.14, 0.15, white, 0, -0.42, 0);
    const p = pv(el, 0, -0.5, 0); paw(p, sd);
    return { sh, el, p, sd };
  });
  const back = [-1, 1].map((sd) => {
    const hp = pv(torso, sd * 0.24, -0.02, -0.62); bx(hp, 0.2, 0.5, 0.26, fur, 0, -0.18, 0);
    const kn = pv(hp, 0, -0.44, 0); bx(kn, 0.12, 0.44, 0.13, fur, 0, -0.22, 0);
    const hk = pv(kn, 0, -0.44, 0); bx(hk, 0.1, 0.3, 0.11, fur, 0, -0.15, 0); bx(hk, 0.13, 0.12, 0.14, white, 0, -0.24, 0);
    const p = pv(hk, 0, -0.3, 0); paw(p, sd);
    return { hp, kn, hk, p, sd };
  });
  // a long thin tail, held low
  let tl = pv(torso, 0, 0.18, -0.82); const tail = [];
  for (let i = 0; i < 5; i++) { bx(tl, 0.08 - i * 0.008, 0.08 - i * 0.008, 0.2, fur, 0, 0, -0.1); tail.push(tl); tl = pv(tl, 0, 0, -0.2); }
  bx(tail[4], 0.1, 0.1, 0.12, white, 0, 0, -0.2); // white tail tip
  // neck up and forward, then a level head (hb undoes the neck angle so the head looks straight ahead)
  const neck = pv(torso, 0, 0.18, 0.6); neck.rotation.x = -0.75;
  bx(neck, 0.28, 0.5, 0.3, fur, 0, 0.2, 0); bx(neck, 0.2, 0.4, 0.06, white, 0, 0.18, 0.15);
  const hb = pv(neck, 0, 0.44, 0); hb.rotation.x = 0.75;
  const head = pv(hb, 0, 0, 0);
  bx(head, 0.46, 0.4, 0.46, fur, 0, 0.12, 0); // skull
  bx(head, 0.5, 0.08, 0.16, fur, 0, 0.28, 0.17); // heavy brow
  bx(head, 0.3, 0.16, 0.44, fur, 0, 0.07, 0.42); // upper muzzle
  bx(head, 0.26, 0.06, 0.32, white, 0, 0.16, 0.38); // white blaze down the nose
  bx(head, 0.14, 0.1, 0.08, fur, 0, 0.13, 0.65); // shiny nose
  bx(head, 0.05, 0.03, 0.02, white, -0.03, 0.17, 0.69);
  for (const sd of [-1, 1]) {
    bx(head, 0.14, 0.1, 0.02, eyeW, sd * 0.13, 0.22, 0.236, 0, 0, sd * -0.25); // narrow cartoon eyes, angled down at the middle (angry)
    bx(head, 0.16, 0.035, 0.03, fur, sd * 0.13, 0.275, 0.245, 0, 0, sd * -0.35); // brow line
  }
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.022, 0.03, 0.01, eyeMat, sd * 0.12, 0.215, 0.25)));
  for (const sd of [-1, 1]) halo(head, '#ffffff', 0.12, sd * 0.12, 0.215, 0.26);
  // tall pointed ears (2 links)
  const ears = [-1, 1].map((sd) => { const a = pv(head, sd * 0.15, 0.3, -0.08); a.rotation.z = -sd * 0.3; bx(a, 0.2, 0.16, 0.08, fur, 0, 0.08, 0); bx(a, 0.12, 0.12, 0.03, furHi, 0, 0.08, 0.04); const b = pv(a, 0, 0.16, 0); bx(b, 0.12, 0.12, 0.07, fur, 0, 0.05, 0); bx(b, 0.05, 0.08, 0.06, fur, 0, 0.14, 0); return [a, b]; });
  // the creepy part: lips pulled back to the cheeks, rows of FLAT human teeth, long fangs
  bx(head, 0.36, 0.05, 0.46, gum, 0, -0.03, 0.38); // upper gum line
  for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) bx(head, 0.03, 0.075, 0.055, tooth, sd * 0.165, -0.07, 0.2 + k * 0.065);
  for (let k = 0; k < 4; k++) bx(head, 0.055, 0.08, 0.03, tooth, (k - 1.5) * 0.06, -0.07, 0.6);
  for (const sd of [-1, 1]) bx(head, 0.035, 0.18, 0.035, tooth, sd * 0.12, -0.12, 0.56, 0.1, 0, 0); // long upper fangs
  for (const sd of [-1, 1]) bx(head, 0.08, 0.04, 0.2, gum, sd * 0.2, -0.02, 0.16, 0, sd * 0.35, 0); // gum showing all the way back
  const jaw = pv(head, 0, -0.06, 0.12);
  bx(jaw, 0.28, 0.08, 0.48, fur, 0, -0.06, 0.24);
  bx(jaw, 0.22, 0.04, 0.4, white, 0, -0.1, 0.24);
  bx(jaw, 0.26, 0.04, 0.44, gum, 0, -0.01, 0.24);
  for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) bx(jaw, 0.03, 0.07, 0.055, tooth, sd * 0.12, 0.03, 0.08 + k * 0.065);
  for (let k = 0; k < 4; k++) bx(jaw, 0.045, 0.07, 0.03, tooth, (k - 1.5) * 0.05, 0.03, 0.46);
  for (const sd of [-1, 1]) bx(jaw, 0.03, 0.14, 0.03, tooth, sd * 0.1, 0.08, 0.4, -0.1, 0, 0); // lower fangs
  bx(jaw, 0.14, 0.02, 0.24, glowM('h15tongue', '#7a1a24'), 0, 0.0, 0.24);
  let ph = Math.random() * 6;
  const out = api(g, 1.9, 0.6, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 3), at = s.attack || 0;
    ph += dt * (2.2 + sp * 1.9);
    // a loping gallop: front legs reach together-ish, back legs push together, the spine flexes, it bounds along
    const P0 = ph, flex = Math.sin(P0) * mv;
    front.forEach(({ sh, el, p }, i) => {
      const q = P0 + i * 0.45, w = Math.sin(q) * mv, lift = Math.max(0, Math.cos(q)) * mv;
      sh.rotation.x = -w * 0.75; el.rotation.x = lift * 1.2 + 0.05; p.rotation.x = -lift * 0.6 + w * 0.2;
    });
    back.forEach(({ hp, kn, hk, p }, i) => {
      const q = P0 + Math.PI + i * 0.45, w = Math.sin(q) * mv, lift = Math.max(0, Math.cos(q)) * mv;
      hp.rotation.x = -0.4 - w * 0.7; kn.rotation.x = 0.85 + lift * 0.6; hk.rotation.x = -0.45 - lift * 0.4; p.rotation.x = 0.05 + lift * 0.3;
    });
    torso.position.y = TY + Math.abs(Math.sin(P0)) * 0.16 * mv - 0.04 * mv + Math.sin(t * 2.2) * 0.012;
    torso.rotation.x = flex * 0.12 + Math.sin(t * 2.2) * 0.01;
    torso.rotation.z = Math.sin(t * 0.9) * 0.02;
    tail.forEach((tp, i) => { tp.rotation.x = (i === 0 ? -0.75 : -0.1) + mv * 0.45 * (i === 0 ? 1 : 0) + Math.sin(t * 3 + i * 0.7) * 0.06 * (1 + mv); tp.rotation.y = Math.sin(t * 2.4 + i * 0.8) * 0.18; });
    ears.forEach(([a, b], i) => { a.rotation.x = -0.1 - mv * 0.5; b.rotation.x = -mv * 0.3 + Math.sin(t * 4 + i) * 0.04; });
    neck.rotation.x = -0.75 + flex * 0.1 + (at > 0 ? Math.sin(at * Math.PI) * 0.5 : 0);
    hb.rotation.x = 0.75 - flex * 0.1 - (at > 0 ? Math.sin(at * Math.PI) * 0.3 : 0);
    // the grin never closes: slow chatter at rest, panting when running, a wide snapping bite to attack
    const idle = 0.12 + Math.max(0, Math.sin(t * 2.6)) * 0.12;
    const pant = mv * (0.25 + Math.abs(Math.sin(ph * 2)) * 0.18);
    jaw.rotation.x = clamp(Math.max(idle, pant) + Math.sin(at * Math.PI) * 0.8, 0, 1.0);
    if (at > 0) { const k = Math.sin(at * Math.PI); front.forEach(({ sh, el }) => { sh.rotation.x = -0.9 * k; el.rotation.x = 0.6 * k; }); }
    track(head, s, dt, 0.9, 0.4);
    head.rotation.z = Math.sin(t * 1.1) * 0.1; // that slow, wrong cartoon head tilt
  }, head);
  out.rig = { torso, neck, hb, head, jaw, front, back, tail, ears };
  return out;
}

export const HORROR6_BUILDERS = { hollowDweller, parroted, toonHound };
