// 😱 v26: 7 new horror monsters (the kid's ideas, our OWN designs — not copies of anyone's characters).
// Same art kit as horrorModels.js (v15): 32 px canvas textures, glowing eyes + halo, faint night self-glow,
// static parts merged per material (bake), head tracking (s.lookYaw / s.lookPitch).
// Each builder returns { group, height, radius, eyes, head, setEyeColor, update(dt, s) }.
// Extra update inputs (monsters.js): s.grab 0..1 (Smudgegrin reach), s.reach (m, model units), s.charge 0..1 (Stilt Ram wind-up),
// s.sprint (Grinning Reed), s.crawl (Red Stilt on all fours).
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, stitch } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

// ───────── painters ─────────
function streaks(g, s, cols, n, r, maxLen = 10) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const x = Math.floor(r() * s), y = Math.floor(r() * s), l = 2 + Math.floor(r() * maxLen); g.fillRect(x, y, 1, l); } }
function grainH(g, s, col, r, step = 3) { g.fillStyle = col; for (let y = 0; y < s; y += step) { let x = 0; while (x < s) { const l = 3 + Math.floor(r() * 9); if (r() < 0.75) g.fillRect(x, y + (r() < 0.3 ? 1 : 0), l, 1); x += l + 1 + Math.floor(r() * 3); } } }

const P = {
  // 🔔 Bellmast: rusty iron + old bronze bells
  rust: () => mat('h26rust', 32, (g, s, r) => { fill(g, s, ['#5e3420', '#6a3a22', '#56301c', '#74442a'], r, 2); dots(g, s, ['#a85a2a', '#b8682e', '#8a4a22'], 26, r, 2, 1); streaks(g, s, ['#8a4420', '#9a5228'], 10, r, 12); dots(g, s, ['#22140c'], 14, r, 1, 1); for (let y = 6; y < s; y += 12) { g.fillStyle = '#3a2418'; g.fillRect(0, y, s, 1); for (let x = 2; x < s; x += 6) { g.fillStyle = '#8a6a4a'; g.fillRect(x, y - 2, 2, 2); } } }, { glowAmt: 0.15 }),
  iron: () => mat('h26iron', 32, (g, s, r) => { fill(g, s, ['#34302e', '#2c2826', '#3c3836', '#302c2a'], r, 2); dots(g, s, ['#7a4022', '#8a4a26'], 16, r, 2, 2); dots(g, s, ['#5a5654'], 10, r, 1, 1); for (let x = 3; x < s; x += 8) for (let y = 3; y < s; y += 8) { g.fillStyle = '#5e5a56'; g.fillRect(x, y, 2, 2); g.fillStyle = '#1a1816'; g.fillRect(x + 1, y + 1, 1, 1); } }, { glowAmt: 0.14 }),
  bronze: () => mat('h26bronze', 32, (g, s, r) => { fill(g, s, ['#6e5228', '#7a5c2e', '#644a24', '#86683a'], r, 2); for (let i = 0; i < 7; i++) { g.fillStyle = ['#3e6a5a', '#4a7a66', '#365e50'][i % 3]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 3 + Math.floor(r() * 5), 2 + Math.floor(r() * 4)); } streaks(g, s, ['#4a7a66', '#8a4a22'], 8, r, 9); for (const y of [5, 13, 26]) { g.fillStyle = '#4a3618'; g.fillRect(0, y, s, 1); g.fillStyle = '#a8864a'; g.fillRect(0, y + 1, s, 1); } }, { glowAmt: 0.18 }),
  rag: () => mat('h26rag', 32, (g, s, r) => { fill(g, s, ['#2a2622', '#24201c', '#302a26', '#1e1a18'], r, 2); streaks(g, s, ['#3a342e', '#14110f'], 14, r, 12); for (let i = 0; i < 6; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * s), 2 + Math.floor(r() * 3), 2 + Math.floor(r() * 3)); for (let x = 0; x < s; x += 3) { const l = Math.floor(r() * 9); g.clearRect(x, s - l, 3, l); } }, { glowAmt: 0.1, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  chain: () => mat('h26chain', 16, (g, s, r) => { fill(g, s, ['#3a3430', '#2a2622'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = '#6a5a4a'; g.fillRect(4, y, 8, 1); g.fillRect(4, y + 2, 1, 2); g.fillRect(11, y + 2, 1, 2); } dots(g, s, ['#8a4a22'], 6, r, 1, 1); }),
  // 🖤 Smudgegrin: glossy black ink, a stitched painted grin, canvas work gloves, puppet pegs
  ink: () => mat('h26ink', 32, (g, s, r) => { fill(g, s, ['#0a0a0d', '#0e0e12', '#07070a', '#121218'], r, 2); streaks(g, s, ['#2a2a36', '#22222c', '#34344a'], 12, r, 14); dots(g, s, ['#3a3a50'], 8, r, 1, 1); }, { glowAmt: 0.08 }),
  inkFace: () => mat('h26inkFace', 32, (g, s, r) => {
    fill(g, s, ['#0a0a0d', '#0e0e12', '#07070a'], r, 2);
    // the grin: a wide, lopsided painted white smile
    for (let x = 3; x < 30; x++) {
      const k = (x - 3) / 26, top = 18 + Math.round(-Math.sin(k * Math.PI) * 1.5 + k * 1.5), bot = 23 + Math.round(Math.sin(k * Math.PI) * 4);
      g.fillStyle = '#ece6d4'; g.fillRect(x, top, 1, Math.max(1, bot - top));
      g.fillStyle = '#c8c0aa'; g.fillRect(x, bot - 1, 1, 1);
    }
    // thread stitches across the grin (little X marks) instead of teeth
    for (let x = 5; x < 29; x += 3) { g.fillStyle = '#1a1414'; const y = 19 + Math.round(Math.sin((x - 3) / 26 * Math.PI) * 2); g.fillRect(x, y, 1, 1); g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x, y + 2, 1, 1); g.fillRect(x + 1, y + 3, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y + 3, 1, 1); }
    // white paint drips running down from the grin
    for (const [x, l] of [[8, 5], [19, 7], [25, 3]]) { g.fillStyle = '#ddd6c2'; g.fillRect(x, 24, 1, l); g.fillRect(x, 24 + l, 2, 1); }
    // ink pouring down over where its eyes should be
    for (let x = 4; x < 28; x += 2) { const l = 6 + Math.floor(r() * 8); g.fillStyle = r() < 0.5 ? '#1c1c26' : '#04040a'; g.fillRect(x, 4, 1, l); }
  }, { glowAmt: 0.16 }),
  workGlove: () => mat('h26glove', 16, (g, s, r) => { fill(g, s, ['#e6e0cc', '#dcd4be', '#ece6d4'], r); stitch(g, 0, 7, s, 7, '#8a6a44'); dots(g, s, ['#a89a7a', '#bcae8e'], 8, r, 2, 1); dots(g, s, ['#0c0c10'], 6, r, 2, 2); }, { glowAmt: 0.3 }),
  peg: () => mat('h26peg', 16, (g, s, r) => { fill(g, s, ['#7a5a36', '#6a4c2c', '#86663e'], r); for (let y = 1; y < s; y += 3) { g.fillStyle = '#4a3420'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.18 }),
  // 🕷️ Stiltskull: pale carved wood head + dark blue-grey wooden legs
  paleWood: () => mat('h26paleWood', 32, (g, s, r) => { fill(g, s, ['#d6cab0', '#cdc0a4', '#ddd2b9', '#c8ba9c'], r, 2); grainH(g, s, '#b2a284', r, 3); for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 28); g.fillStyle = '#9a8a6a'; g.fillRect(x, y, 4, 3); g.fillStyle = '#6a5a40'; g.fillRect(x + 1, y + 1, 2, 1); } crack(g, s, '#6e5e44', r, 2); }, { glowAmt: 0.22 }),
  skullFace: () => mat('h26skullFace', 32, (g, s, r) => {
    fill(g, s, ['#d6cab0', '#cdc0a4', '#ddd2b9'], r, 2); grainH(g, s, '#b2a284', r, 3);
    for (const cx of [9, 23]) { g.fillStyle = '#5a4a34'; g.fillRect(cx - 5, 8, 10, 9); g.fillStyle = '#0a0604'; g.fillRect(cx - 4, 9, 8, 7); } // deep carved eye holes
    g.fillStyle = '#7a6a50'; g.fillRect(3, 6, 26, 1); // carved brow line
    g.fillStyle = '#5a4a34'; g.fillRect(14, 17, 4, 4); g.fillStyle = '#0a0604'; g.fillRect(15, 18, 2, 3); // a nose hole
    crack(g, s, '#5a4a34', r, 3);
  }, { glowAmt: 0.24 }),
  legWood: () => mat('h26legWood', 32, (g, s, r) => { fill(g, s, ['#3a4250', '#323a46', '#424a58', '#2e3440'], r, 2); for (let x = 0; x < s; x += 3) { g.fillStyle = 'rgba(15,18,24,0.5)'; g.fillRect(x, 0, 1, s); } dots(g, s, ['#5a6474'], 10, r, 1, 3); crack(g, s, '#1c2028', r, 2); }, { glowAmt: 0.14 }),
  bracket: () => mat('h26bracket', 16, (g, s, r) => { fill(g, s, ['#4a4440', '#3e3834', '#56504a'], r); dots(g, s, ['#7a4a2a'], 6, r, 2, 1); for (const x of [3, 12]) { g.fillStyle = '#8a8478'; g.fillRect(x, 3, 2, 2); g.fillRect(x, 11, 2, 2); } }, { glowAmt: 0.15 }),
  woodTooth: () => mat('h26woodTooth', 16, (g, s, r) => { fill(g, s, ['#e4dac2', '#d8ccb2', '#ece2cc'], r); g.fillStyle = '#9a8a6a'; g.fillRect(0, s - 2, s, 2); g.fillRect(0, 0, 1, s); }, { glowAmt: 0.3 }),
  // 🟢 The Grinning Reed: olive, stringy and fibrous like a dry reed
  reed: () => mat('h26reed', 32, (g, s, r) => { fill(g, s, ['#56662a', '#4c5c24', '#627230', '#5a6a2a'], r, 2); streaks(g, s, ['#3a4618', '#34401a'], 26, r, 16); streaks(g, s, ['#7a8a3e', '#86964a'], 12, r, 10); }, { glowAmt: 0.16 }),
  reedFace: () => mat('h26reedFace', 32, (g, s, r) => { fill(g, s, ['#56662a', '#4c5c24', '#627230'], r, 2); streaks(g, s, ['#3a4618'], 14, r, 10); for (const cx of [10, 22]) { g.fillStyle = '#2a3010'; g.fillRect(cx - 4, 7, 8, 6); g.fillStyle = '#0c0e04'; g.fillRect(cx - 3, 8, 6, 4); } g.fillStyle = '#3a4618'; g.fillRect(15, 12, 2, 6); }, { glowAmt: 0.18 }),
  bigTooth: () => mat('h26bigTooth', 16, (g, s, r) => { fill(g, s, ['#e8e0b4', '#ddd4a4', '#f0e8c2'], r); g.fillStyle = '#a89a6a'; g.fillRect(0, 0, 1, s); g.fillRect(s - 1, 0, 1, s); g.fillRect(0, s - 2, s, 2); dots(g, s, ['#c4b88a'], 6, r, 1, 2); }, { glowAmt: 0.35 }),
  reedGum: () => mat('h26reedGum', 16, (g, s, r) => fill(g, s, ['#2a2410', '#221c0c', '#30281a'], r)),
  reedBlade: () => mat('h26reedBlade', 16, (g, s, r) => { fill(g, s, ['#8a8a3a', '#7a7a30', '#9a9644', '#6a6a2a'], r); for (let x = 0; x < s; x += 4) { g.fillStyle = '#4a4a1a'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.2, side: THREE.DoubleSide }),
  // 🦂 Manyhand: black chitin + pale bony hands
  chitin: () => mat('h26chitin', 32, (g, s, r) => { fill(g, s, ['#0e0e11', '#121216', '#0a0a0c', '#16161b'], r, 2); for (let y = 0; y < s; y += 6) { g.fillStyle = '#050506'; g.fillRect(0, y, s, 1); g.fillStyle = 'rgba(110,110,140,0.22)'; g.fillRect(0, y + 1, s, 1); } dots(g, s, ['#2a2a34'], 10, r, 2, 1); }, { glowAmt: 0.1 }),
  boneHand: () => mat('h26bone', 16, (g, s, r) => { fill(g, s, ['#ddd6c6', '#d2cab8', '#e6e0d2'], r); for (let x = 3; x < s; x += 5) { g.fillStyle = '#a8a090'; g.fillRect(x, 0, 1, s); } g.fillStyle = '#8a8272'; g.fillRect(0, 7, s, 1); }, { glowAmt: 0.32 }),
  mawTooth: () => mat('h26mawTooth', 16, (g, s, r) => { fill(g, s, ['#f0eadc', '#e4dccb'], r); g.fillStyle = '#a8a090'; g.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.38 }),
  maw: () => glowM('h26mawIn', '#0c0408'),
  // 😈 Red Stilt: matte brick-red skin with dark bands, pale ridged horns
  redSkin: () => mat('h26redSkin', 32, (g, s, r) => { fill(g, s, ['#7a2018', '#6c1c16', '#84261c', '#72221a'], r, 2); streaks(g, s, ['#521410', '#4a120e'], 14, r, 12); dots(g, s, ['#5a1610', '#9a3226'], 20, r, 2, 1); }, { glowAmt: 0.14 }),
  redFace: () => mat('h26redFace', 32, (g, s, r) => { fill(g, s, ['#7a2018', '#6c1c16', '#84261c'], r, 2); g.fillStyle = '#3a0e0a'; g.fillRect(4, 8, 24, 2); for (const cx of [10, 22]) { g.fillStyle = '#1a0604'; g.fillRect(cx - 4, 11, 8, 4); } g.fillStyle = '#120403'; g.fillRect(6, 23, 20, 1); g.fillRect(5, 22, 1, 1); g.fillRect(26, 22, 1, 1); g.fillStyle = '#5a1610'; g.fillRect(15, 14, 2, 6); }, { glowAmt: 0.16 }),
  ivoryHorn: () => mat('h26horn', 16, (g, s, r) => { fill(g, s, ['#cbbf9e', '#bfb290', '#d6cbad'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#8a7c5a'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.25 }),
  darkClaw: () => mat('h26darkClaw', 16, (g, s, r) => { fill(g, s, ['#1e1612', '#16100c', '#261c16'], r); g.fillStyle = '#4a3a30'; g.fillRect(0, 0, 2, s); }, { glowAmt: 0.2 }),
  // 🐐 The Stilt Ram: dirty pale wool, curled ridged horns
  wool: () => mat('h26wool', 32, (g, s, r) => { fill(g, s, ['#d6d0c0', '#cdc6b4', '#e0dacb', '#c6beac'], r, 2); for (let i = 0; i < 40; i++) { const x = Math.floor(r() * s), y = Math.floor(r() * s); g.fillStyle = '#aaa290'; g.fillRect(x, y, 2, 1); g.fillRect(x + 1, y + 1, 1, 1); g.fillStyle = '#ece8dc'; g.fillRect(x, y - 1, 1, 1); } for (let x = 0; x < s; x += 2) { const l = Math.floor(r() * 6); g.fillStyle = '#8a8270'; g.fillRect(x, s - l, 2, l); } }, { glowAmt: 0.24 }),
  ramFace: () => mat('h26ramFace', 32, (g, s, r) => { fill(g, s, ['#cfc6b4', '#c6bca8', '#d8d0c0'], r, 2); dots(g, s, ['#a89e8a'], 18, r, 1, 2); g.fillStyle = '#3a3028'; g.fillRect(11, 25, 3, 3); g.fillRect(18, 25, 3, 3); g.fillStyle = '#6a5e50'; g.fillRect(15, 22, 2, 8); g.fillRect(12, 29, 8, 1); }, { glowAmt: 0.24 }),
  ramFur: () => mat('h26ramFur', 16, (g, s, r) => { fill(g, s, ['#c6bca8', '#bcb29c', '#d0c8b6'], r); for (let y = 0; y < s; y += 2) { g.fillStyle = 'rgba(90,80,60,0.25)'; g.fillRect(Math.floor(r() * s), y, 3, 1); } g.fillStyle = '#6a6050'; g.fillRect(0, s - 4, s, 4); }, { glowAmt: 0.22 }),
  ramHorn: () => mat('h26ramHorn', 16, (g, s, r) => { fill(g, s, ['#8a7a5a', '#7a6a4c', '#968664'], r); for (let y = 0; y < s; y += 2) { g.fillStyle = '#4e4230'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.2 }),
  hoof: () => mat('h26hoof', 16, (g, s, r) => { fill(g, s, ['#2a2622', '#221e1a', '#322c28'], r); g.fillStyle = '#4a423a'; g.fillRect(7, 0, 2, s); }, { glowAmt: 0.12 }),
};

// a bell built along -y (crown on top, open mouth at the bottom), mouth dark inside. Returns { p, clapper, h }
function bell(parent, size, bronze, dark, x = 0, y = 0, z = 0) {
  const p = pv(parent, x, y, z);
  const s = size, h = s * 1.1;
  bx(p, s * 0.22, s * 0.16, s * 0.22, bronze, 0, -s * 0.04, 0); // the crown loop
  const layers = [[0.5, 0.14], [0.6, 0.18], [0.7, 0.2], [0.82, 0.2]];
  let yy = -s * 0.12;
  for (const [w, hh] of layers) { bx(p, s * w, s * hh, s * w, bronze, 0, yy - s * hh / 2, 0); yy -= s * hh; }
  // the flared lip: 4 thin walls (so you can look INTO the bell)
  const lw = s * 1.0, lh = s * 0.2, th = s * 0.09;
  bx(p, lw, lh, th, bronze, 0, yy - lh / 2, lw / 2 - th / 2); bx(p, lw, lh, th, bronze, 0, yy - lh / 2, -lw / 2 + th / 2);
  bx(p, th, lh, lw, bronze, lw / 2 - th / 2, yy - lh / 2, 0); bx(p, th, lh, lw, bronze, -lw / 2 + th / 2, yy - lh / 2, 0);
  bx(p, s * 0.84, s * 0.02, s * 0.84, dark, 0, yy + s * 0.005, 0); // the dark inside
  const clapper = pv(p, 0, yy + s * 0.02, 0);
  bx(clapper, s * 0.06, s * 0.2, s * 0.06, dark, 0, -s * 0.1, 0); bx(clapper, s * 0.14, s * 0.12, s * 0.14, dark, 0, -s * 0.22, 0);
  return { p, clapper, h, mouthY: yy - lh };
}

// ───────── 🔔 The Bellmast ─────────
// a hunched rusty-iron giant (~7.6 m): stilt legs, an open lattice ribcage, long pole arms with hook claws,
// and a crown of old bells for a head. Two dim eyes glow deep inside the big front bell.
function bellmast() {
  const g = new THREE.Group();
  const rust = P.rust(), iron = P.iron(), bronze = P.bronze(), chain = P.chain(), rag = P.rag(), dark = glowM('h26bellIn', '#060403');
  const eyeMat = eyeM('#ffd89a');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 3.55, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.3, 0, 0);
    bx(a, 0.3, 0.26, 0.3, iron, 0, 0, 0); bx(a, 0.16, 1.8, 0.16, rust, 0, -0.9, 0);
    for (let k = 0; k < 3; k++) bx(a, 0.21, 0.06, 0.21, iron, 0, -0.45 - k * 0.45, 0);
    const b = pv(a, 0, -1.8, 0);
    bx(b, 0.24, 0.24, 0.24, iron, 0, 0, 0); bx(b, 0.13, 1.72, 0.13, rust, 0, -0.86, 0); bx(b, 0.04, 1.4, 0.04, iron, sd * 0.09, -0.8, 0.04); // a bent brace rod
    const f = pv(b, 0, -1.72, 0);
    bx(f, 0.3, 0.08, 0.36, iron, 0, 0.04, 0.06);
    for (let k = 0; k < 3; k++) bx(f, 0.06, 0.05, 0.32, rust, (k - 1) * 0.12, 0.03, 0.3, 0, (k - 1) * 0.3, 0); // 3 spiked toes
    return [a, b];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.6, 0.22, 0.36, iron, 0, 0.08, 0); // pelvis plate
  for (const sd of [-1, 1]) bx(torso, 0.1, 2.3, 0.1, rust, sd * 0.24, 1.2, 0.06); // two front rails
  bx(torso, 0.16, 2.5, 0.16, rust, 0, 1.25, -0.16); // the mast spine at the back
  for (let k = 0; k < 7; k++) { // an open lattice ribcage: you can see through it
    const y = 0.45 + k * 0.28, w = 0.5 + Math.sin(k / 6 * Math.PI) * 0.22;
    bx(torso, w, 0.06, 0.06, rust, 0, y, 0.12); bx(torso, w, 0.06, 0.06, rust, 0, y, -0.18);
    bx(torso, 0.06, 0.06, 0.34, rust, w / 2, y, -0.03); bx(torso, 0.06, 0.06, 0.34, rust, -w / 2, y, -0.03);
  }
  for (const sd of [-1, 1]) bx(torso, 0.05, 1.1, 0.05, iron, sd * 0.12, 1.3, 0.13, 0, 0, sd * 0.55); // cross braces
  bx(torso, 1.5, 0.16, 0.2, iron, 0, 2.42, -0.04); // the yoke shoulders
  for (const sd of [-1, 1]) bx(torso, 0.28, 0.28, 0.28, iron, sd * 0.72, 2.42, -0.04);
  // a ragged bell-ringer's mantle hanging off the yoke behind it (strips that sway)
  const mantle = [];
  for (let k = 0; k < 9; k++) { const x = -0.7 + k * 0.175, p = pv(torso, x, 2.46, -0.2 - Math.abs(x) * 0.06); const l = 1.5 + ((k * 5) % 4) * 0.35; bx(p, 0.2, l, 0.02, rag, 0, -l / 2, 0); p.rotation.set(0.18, 0, x * -0.12); mantle.push(p); }
  // a little bell under the ribs + chains hanging inside the ribcage (they sway)
  const inner = bell(torso, 0.34, bronze, dark, 0, 1.6, -0.03);
  const chains = [-0.18, 0.18].map((x, i) => { const p = pv(torso, x, 2.2, -0.02); for (let k = 0; k < 4; k++) bx(p, 0.04, 0.16, 0.04, chain, 0, -0.08 - k * 0.17, 0, 0, k * 0.8, 0); return { p, i }; });
  // long pole arms with 3 hooked prongs
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.78, 2.42, -0.04);
    bx(a, 0.12, 1.65, 0.12, rust, 0, -0.82, 0); bx(a, 0.17, 0.06, 0.17, iron, 0, -0.5, 0);
    const b = pv(a, 0, -1.65, 0); bx(b, 0.19, 0.19, 0.19, iron, 0, 0, 0); bx(b, 0.1, 1.6, 0.1, rust, 0, -0.8, 0); bx(b, 0.15, 0.06, 0.15, iron, 0, -1.1, 0);
    const hand = pv(b, 0, -1.62, 0); bx(hand, 0.2, 0.14, 0.16, iron, 0, -0.04, 0);
    const prongs = [];
    for (let k = 0; k < 3; k++) { const p = pv(hand, (k - 1) * 0.07, -0.1, 0.03); bx(p, 0.035, 0.34, 0.035, rust, 0, -0.17, 0); const q = pv(p, 0, -0.34, 0); bx(q, 0.03, 0.2, 0.03, iron, 0, -0.08, 0.04, 0.6); prongs.push([p, q]); }
    return { a, b, prongs };
  });
  // neck pole + the bell crown head
  const neck = pv(torso, 0, 2.5, -0.06); bx(neck, 0.12, 0.5, 0.12, rust, 0, 0.25, 0);
  const head = pv(neck, 0, 0.5, 0);
  bx(head, 2.0, 0.12, 0.14, iron, 0, 0.9, -0.15); bx(head, 0.12, 0.95, 0.12, iron, 0, 0.45, -0.15); // a rusty frame to hang the bells
  for (const sd of [-1, 1]) { bx(head, 0.1, 0.5, 0.1, iron, sd * 0.94, 0.66, -0.15); bx(head, 0.06, 0.7, 0.06, iron, sd * 0.45, 0.62, -0.15, 0, 0, sd * 0.5); }
  // the big front bell, mouth turned toward you: two eyes deep inside it
  const front = pv(head, 0, 0.86, 0.14); front.rotation.x = -0.5; // hangs tilted toward you: look UP into it and you see its eyes
  const big = bell(front, 1.2, bronze, dark);
  const eyes = [-1, 1].map((sd) => keep(bx(front, 0.07, 0.03, 0.07, eyeMat, sd * 0.19, big.mouthY + 0.12, 0.04)));
  for (const sd of [-1, 1]) halo(front, '#ffcc80', 0.45, sd * 0.19, big.mouthY + 0.06, 0.04);
  // smaller bells hanging around it, mouths down (they swing)
  const small = [[-0.94, 0.42, -0.15, 0.62], [0.94, 0.42, -0.15, 0.66], [-0.5, 0.86, -0.3, 0.5], [0.52, 0.86, -0.32, 0.54], [0, 1.0, -0.5, 0.6], [-0.3, 0.3, -0.55, 0.4], [0.3, 0.3, -0.55, 0.44]].map(([x, y, z, s]) => bell(head, s, bronze, dark, x, y, z));
  let ph = Math.random() * 6;
  return api(g, 7.6, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 1.6);
    ph += dt * (0.42 + sp * 0.5); // slow, long strides
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.42; b.rotation.x = Math.max(0, -ww) * 0.55 + 0.05; });
    hips.position.y = 3.55 + Math.abs(Math.cos(ph)) * 0.12 * mv - 0.06;
    torso.rotation.x = 0.26 + Math.sin(t * 0.5) * 0.03; torso.rotation.z = Math.sin(ph) * 0.06 * mv;
    arms.forEach(({ a, b, prongs }, i) => {
      a.rotation.x = -w * (i ? -0.3 : 0.3) - 0.15 + Math.sin(t * 0.7 + i) * 0.04; a.rotation.z = (i ? -1 : 1) * 0.08;
      b.rotation.x = -0.25 - Math.abs(w) * 0.15;
      prongs.forEach(([p, q], k) => { const c = 0.15 + Math.sin(t * 1.3 + k + i) * 0.12; p.rotation.x = -c; q.rotation.x = c; });
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms[1].a.rotation.x = -2.2 * k; arms[1].b.rotation.x = -0.6 * k; torso.rotation.x = 0.26 + 0.25 * k; }
    // the bells swing with every stride; clappers swing back the other way
    const sway = Math.sin(ph) * 0.35 * mv;
    small.forEach(({ p, clapper }, i) => { p.rotation.z = Math.sin(t * 1.4 + i * 1.7) * 0.1 + sway * (i % 2 ? 1 : -1); p.rotation.x = Math.cos(t * 1.1 + i) * 0.08; clapper.rotation.z = -p.rotation.z * 1.6; });
    inner.p.rotation.z = sway * 0.6; inner.clapper.rotation.z = -sway;
    chains.forEach(({ p, i }) => { p.rotation.z = Math.sin(t * 1.6 + i * 2) * 0.12 + sway * 0.4; p.rotation.x = Math.cos(t * 1.2 + i) * 0.1; });
    big.clapper.rotation.z = Math.sin(t * 2.2) * 0.12;
    mantle.forEach((p, k) => { p.rotation.x = 0.18 + Math.sin(t * 1.3 + k * 0.7) * 0.07 + mv * 0.2 * (1 + Math.sin(ph + k)); });
    track(head, s, dt, 0.7, 0.45, 2);
  }, head);
}

// ───────── 🖤 Smudgegrin ─────────
// a melting puppet of black ink: a lopsided dripping head, ink pouring over its eyes, a huge stitched white grin,
// canvas work gloves, wooden puppet pegs at the joints and cut strings dangling. Its arms STRETCH to grab you.
function smudgegrin() {
  const g = new THREE.Group();
  const ink = P.ink(), face = P.inkFace(), glove = P.workGlove(), peg = P.peg(), str = glowM('h26string', '#bfb69a');
  const eyeMat = eyeM('#f4f0e6');
  const root = pv(g, 0, 0, 0);
  bx(root, 1.2, 0.02, 1.0, ink, 0, 0.012, 0); bx(root, 0.5, 0.02, 0.4, ink, 0.55, 0.01, -0.35); bx(root, 0.36, 0.02, 0.3, ink, -0.5, 0.01, 0.35); // a puddle where it stands
  const hips = pv(root, 0, 0.98, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.17, 0, 0); bx(a, 0.22, 0.48, 0.22, ink, 0, -0.24, 0);
    const b = pv(a, 0, -0.48, 0); bx(b, 0.12, 0.12, 0.26, peg, 0, 0, 0); bx(b, 0.24, 0.48, 0.24, ink, 0, -0.26, 0);
    bx(b, 0.32, 0.06, 0.4, ink, 0, -0.47, 0.05); bx(b, 0.08, 0.12, 0.05, ink, sd * 0.1, -0.44, 0.24); // feet melting into the floor
    return [a, b];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.58, 0.5, 0.42, ink, 0, 0.25, 0); bx(torso, 0.62, 0.42, 0.42, ink, 0, 0.68, 0); bx(torso, 0.74, 0.14, 0.4, ink, 0, 0.94, 0);
  bx(torso, 0.2, 0.12, 0.3, peg, 0, 0.5, 0.12); // a peg through the middle, where the puppet was jointed
  for (let k = 0; k < 9; k++) { const x = -0.32 + k * 0.08, l = 0.12 + ((k * 7) % 5) * 0.06; bx(torso, 0.05, l, 0.05, ink, x, 0.01 - l / 2, (k % 2 ? 0.2 : -0.2)); } // drips off the bottom
  for (let k = 0; k < 5; k++) bx(torso, 0.04, 0.18 + k * 0.03, 0.04, ink, -0.36 + (k % 2) * 0.72, 0.86 - k * 0.1, 0.05 * k - 0.1);
  // arms: shoulder → upper → elbow peg → a forearm that STRETCHES → glove
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.44, 0.9, 0); bx(a, 0.16, 0.48, 0.16, ink, 0, -0.24, 0);
    const fore = pv(a, 0, -0.5, 0); bx(fore, 0.12, 0.16, 0.16, peg, 0, 0, 0);
    const seg = pv(fore, 0, 0, 0); bx(seg, 0.14, 0.5, 0.14, ink, 0, -0.25, 0); bx(seg, 0.04, 0.2, 0.04, ink, sd * 0.07, -0.35, 0.05);
    const hand = pv(fore, 0, -0.5, 0);
    bx(hand, 0.26, 0.1, 0.18, glove, 0, 0.02, 0); bx(hand, 0.22, 0.18, 0.12, glove, 0, -0.1, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.052, -0.19, 0.01); bx(f, 0.045, 0.12, 0.05, glove, 0, -0.06, 0); const f2 = pv(f, 0, -0.12, 0); bx(f2, 0.04, 0.1, 0.045, glove, 0, -0.05, 0); fingers.push([f, f2]); }
    const th = pv(hand, sd * -0.12, -0.08, 0.04); bx(th, 0.05, 0.12, 0.05, glove, 0, -0.06, 0); th.rotation.z = sd * 0.6;
    // a cut puppet string dangling from the wrist
    const s1 = pv(hand, 0, 0.05, 0); bx(s1, 0.01, 0.7, 0.01, str, 0, 0.35, 0);
    return { a, fore, seg, hand, fingers, s1 };
  });
  const neck = pv(torso, 0, 1.0, 0); bx(neck, 0.18, 0.12, 0.18, ink, 0, 0.04, 0);
  const head = pv(neck, 0, 0.08, 0);
  bx(head, 0.64, 0.58, 0.56, fronted(ink, face), 0, 0.31, 0);
  bx(head, 0.44, 0.16, 0.44, ink, 0.07, 0.64, -0.02, 0, 0.1, 0.16); bx(head, 0.22, 0.12, 0.24, ink, 0.18, 0.75, 0.02, 0, 0, 0.35); // the top of its head sagging, melting
  for (let k = 0; k < 7; k++) bx(head, 0.045, 0.1 + (k % 3) * 0.08, 0.045, ink, -0.26 + k * 0.085, 0.0 - (k % 3) * 0.04, 0.27 - (k % 2) * 0.1); // drips off the chin
  for (const sd of [-1, 1]) bx(head, 0.05, 0.3, 0.05, ink, sd * 0.33, 0.24, 0.12); // drips down its cheeks
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.03, 0.03, 0.01, eyeMat, sd * 0.13, 0.43, 0.285)));
  for (const sd of [-1, 1]) halo(head, '#e8e4ff', 0.1, sd * 0.13, 0.43, 0.29);
  const hs = pv(head, -0.12, 0.66, 0); bx(hs, 0.01, 0.9, 0.01, str, 0, 0.45, 0); // a cut string on top of its head
  // 💧 falling ink drops
  const N = 26, pos = new Float32Array(N * 3), vy = new Float32Array(N);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: '#0a0a10', size: 0.07, transparent: true, opacity: 0.95, depthWrite: true });
  const drops = new THREE.Points(pg, pm); drops.frustumCulled = false; drops.userData.keep = true; root.add(drops);
  const reset = (i) => { const a = Math.random() * 6.28, r = 0.15 + Math.random() * 0.25; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.3 + Math.random() * 1.6; pos[i * 3 + 2] = Math.sin(a) * r; vy[i] = 0; };
  for (let i = 0; i < N; i++) reset(i);
  let ph = Math.random() * 6;
  return api(g, 2.5, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5), gr = s.grab || 0;
    ph += dt * (1.2 + sp * 1.6);
    const w = Math.sin(ph) * mv;
    // a sloppy puppet walk: hips drop and lurch, the body wobbles like jelly
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.6; b.rotation.x = Math.max(0, -ww) * 0.8; });
    hips.position.y = 0.98 - Math.abs(Math.sin(ph)) * 0.08 * mv + Math.sin(t * 1.6) * 0.02;
    torso.rotation.z = Math.sin(ph) * 0.12 * mv + Math.sin(t * 0.9) * 0.04;
    torso.scale.set(1 + Math.sin(t * 2.6) * 0.025, 1 - Math.sin(t * 2.6) * 0.03, 1);
    // arms: dangling loose like a puppet with cut strings... or reaching out and STRETCHING to grab
    const reach = clamp(((s.reach || 3) - 0.6) / 0.5, 1, 14);
    const out = gr < 0.55 ? 0 : Math.min(1, (gr - 0.55) / 0.25), wind = gr < 0.55 ? gr / 0.55 : 1; // snaps out at ~0.8 (when the grab lands)
    arms.forEach(({ a, fore, seg, hand, fingers, s1 }, i) => {
      const loose = Math.sin(t * 1.7 + i * 2.1) * 0.12 + (i ? -w : w) * 0.45;
      a.rotation.set(loose, 0, (i ? -1 : 1) * (0.12 + Math.sin(t * 1.3 + i) * 0.05));
      fore.rotation.x = -0.25 + Math.sin(t * 2 + i) * 0.1;
      let st = 1;
      if (gr > 0) { a.rotation.x = lerp(loose, -1.55, wind) + (1 - out) * 0.35 * wind; fore.rotation.x = lerp(-0.6, 0, out) * wind; st = 1 + (reach - 1) * out * out; }
      if (at > 0 && gr <= 0) { a.rotation.x = -1.4 * Math.sin(at * Math.PI); }
      seg.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st)); hand.position.y = -0.5 * st;
      fingers.forEach(([f, f2], k) => { const c = gr > 0 ? (out > 0.8 ? 1.1 : -0.2) : 0.3 + Math.sin(t * 2.5 + k + i) * 0.15; f.rotation.x = c; f2.rotation.x = c; });
      s1.rotation.set(-a.rotation.x - fore.rotation.x + Math.sin(t * 1.1 + i) * 0.15, 0, Math.cos(t * 0.9 + i) * 0.15); // the cut string hangs down
    });
    track(head, s, dt, 0.8, 0.4, 4);
    head.rotation.z += Math.sin(t * 0.8) * 0.18; // a slow, lopsided head roll
    hs.rotation.set(-head.rotation.x + Math.sin(t) * 0.1, 0, -head.rotation.z);
    for (let i = 0; i < N; i++) { vy[i] -= dt * 6; pos[i * 3 + 1] += vy[i] * dt; if (pos[i * 3 + 1] < 0.02) reset(i); }
    pg.attributes.position.needsUpdate = true;
  }, head);
}

// ───────── 🕷️ Stiltskull ─────────
// a giant carved pale-wood head (1.5 m cube, red eyes in the holes, a hinged wooden jaw) striding on 6 long creaky legs
function stiltskull() {
  const g = new THREE.Group();
  const pw = P.paleWood(), face = P.skullFace(), leg = P.legWood(), brk = P.bracket(), tooth = P.woodTooth(), dark = glowM('h26skIn', '#0a0604');
  const eyeMat = eyeM('#ff2a1a');
  const root = pv(g, 0, 0, 0);
  const hub = pv(root, 0, 2.4, 0);
  bx(hub, 0.9, 0.3, 0.9, leg, 0, -0.05, 0); bx(hub, 1.1, 0.1, 1.1, brk, 0, 0.08, 0); // the leg hub under the head
  // 6 legs: hip (turned outward) → upper leg arching up → knee → long lower leg down to a capped point
  const ANG = [0.7, 1.57, 2.45, -0.7, -1.57, -2.45]; // angle from the front (+z), radians
  const legs = ANG.map((ang, i) => {
    const hip = pv(hub, Math.sin(ang) * 0.48, 0, Math.cos(ang) * 0.48);
    hip.rotation.y = ang - Math.PI / 2; // local +x points outward
    const fe = pv(hip, 0, 0, 0); bx(fe, 1.6, 0.17, 0.17, leg, 0.8, 0, 0); bx(fe, 0.2, 0.22, 0.22, brk, 0.1, 0, 0);
    const knee = pv(fe, 1.6, 0, 0); bx(knee, 0.26, 0.26, 0.26, brk, 0, 0, 0);
    const ti = pv(knee, 0, 0, 0); bx(ti, 0.14, 3.5, 0.14, leg, 0, -1.75, 0); bx(ti, 0.18, 0.08, 0.18, brk, 0, -1.2, 0); bx(ti, 0.18, 0.08, 0.18, brk, 0, -2.4, 0);
    bx(ti, 0.1, 0.16, 0.1, brk, 0, -3.5, 0); // a capped point
    return { hip, fe, ti, baseY: hip.rotation.y, group: i % 2 };
  });
  // the head: a carved cube, upper part + a hinged jaw
  const head = pv(hub, 0, 0.12, 0);
  bx(head, 1.5, 1.1, 1.5, fronted(pw, face), 0, 0.95, 0);
  bx(head, 1.56, 0.14, 0.22, pw, 0, 1.36, 0.7); // carved brow ridge
  for (const sd of [-1, 1]) bx(head, 0.22, 0.6, 0.06, pw, sd * 0.66, 1.0, 0.76); // cheek carvings
  bx(head, 1.2, 0.06, 0.14, brk, 0, 1.52, -0.2); bx(head, 0.06, 0.06, 1.2, brk, 0.4, 1.52, 0); // iron straps nailed on top
  for (let k = 0; k < 7; k++) bx(head, 0.14, 0.18, 0.1, tooth, -0.54 + k * 0.18, 0.34, 0.7); // upper wooden teeth
  bx(head, 1.3, 0.3, 1.3, dark, 0, 0.42, -0.05); // the dark inside of the mouth
  const jaw = pv(head, 0, 0.4, -0.7);
  bx(jaw, 1.46, 0.36, 1.36, pw, 0, -0.2, 0.64); bx(jaw, 1.2, 0.04, 1.2, dark, 0, 0.01, 0.7);
  for (let k = 0; k < 6; k++) bx(jaw, 0.14, 0.16, 0.1, tooth, -0.45 + k * 0.18, 0.06, 1.38);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.16, 0.12, 0.04, eyeMat, sd * 0.33, 1.07, 0.77)));
  for (const sd of [-1, 1]) halo(head, '#ff3a20', 0.6, sd * 0.33, 1.07, 0.8);
  let ph = Math.random() * 6;
  return api(g, 4.0, 0.9, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (1 + sp * 1.5);
    // tripod gait: three legs lift + swing while the other three push
    legs.forEach(({ hip, fe, ti, baseY, group }) => {
      const p = ph + group * Math.PI, lift = Math.max(0, Math.sin(p)) * mv;
      hip.rotation.y = baseY + Math.cos(p) * 0.28 * mv;
      fe.rotation.z = 0.7 + lift * 0.35 + Math.sin(t * 1.3) * 0.02;
      ti.rotation.z = -0.45 - lift * 0.2;
    });
    hub.position.y = 2.4 + Math.abs(Math.sin(ph)) * 0.1 * mv + Math.sin(t * 1.1) * 0.03;
    hub.rotation.z = Math.sin(ph) * 0.04 * mv;
    if (at > 0) { const k = Math.sin(at * Math.PI); for (const i of [0, 3]) { legs[i].fe.rotation.z = 0.7 + 0.9 * k; legs[i].ti.rotation.z = -0.45 - 0.6 * k; } }
    jaw.rotation.x = 0.06 + Math.sin(at * Math.PI) * 0.55 + (Math.sin(t * 0.7) > 0.95 ? 0.1 : 0); // now and then the jaw clacks
    track(head, s, dt, 0.6, 0.25, 3);
    head.rotation.z = Math.sin(t * 0.6) * 0.06;
  }, head);
}

// ───────── 🟢 The Grinning Reed ─────────
// skinny, olive-green and stringy like a dry reed, ~3.1 m, reeds growing out of its head and shoulders,
// small sunken eyes and a mouth of ENORMOUS square teeth stretched wider than its face
function grinningReed() {
  const g = new THREE.Group();
  const reed = P.reed(), face = P.reedFace(), tooth = P.bigTooth(), gum = P.reedGum(), blade = P.reedBlade(), claw = P.darkClaw();
  const eyeMat = eyeM('#e8ff9a');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.5, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.11, 0, 0); bx(a, 0.1, 0.76, 0.1, reed, 0, -0.38, 0); bx(a, 0.13, 0.12, 0.13, reed, 0, -0.74, 0); // bony knee
    const b = pv(a, 0, -0.76, 0); bx(b, 0.08, 0.72, 0.08, reed, 0, -0.36, 0);
    const f = pv(b, 0, -0.72, 0); bx(f, 0.1, 0.04, 0.32, reed, 0, 0.0, 0.1); for (let k = 0; k < 3; k++) bx(f, 0.025, 0.025, 0.1, claw, (k - 1) * 0.035, -0.005, 0.3);
    return [a, b];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.32, 0.5, 0.18, reed, 0, 0.25, 0); bx(torso, 0.4, 0.42, 0.2, reed, 0, 0.7, 0);
  for (let k = 0; k < 4; k++) bx(torso, 0.42, 0.03, 0.03, reed, 0, 0.55 + k * 0.1, 0.1); // ribs showing
  bx(torso, 0.52, 0.1, 0.2, reed, 0, 0.94, 0);
  for (let k = 0; k < 6; k++) bx(torso, 0.03, 0.3 + (k % 3) * 0.1, 0.01, blade, (k < 3 ? -1 : 1) * (0.2 + (k % 3) * 0.04), 1.1, -0.05 + (k % 2) * 0.06, 0, 0, (k < 3 ? 0.4 : -0.4) + (k % 3) * 0.1); // reeds out of the shoulders
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.3, 0.92, 0); bx(a, 0.1, 0.8, 0.1, reed, 0, -0.4, 0);
    const b = pv(a, 0, -0.8, 0); bx(b, 0.12, 0.12, 0.12, reed, 0, 0, 0); bx(b, 0.09, 0.78, 0.09, reed, 0, -0.39, 0);
    const hand = pv(b, 0, -0.8, 0); bx(hand, 0.09, 0.1, 0.06, reed, 0, -0.04, 0);
    const fingers = []; for (let k = 0; k < 3; k++) { const f = pv(hand, (k - 1) * 0.03, -0.08, 0); bx(f, 0.02, 0.28, 0.02, reed, 0, -0.14, 0); bx(f, 0.016, 0.06, 0.03, claw, 0, -0.3, 0.005); fingers.push(f); }
    return { a, b, fingers };
  });
  const neck = pv(torso, 0, 0.98, 0); bx(neck, 0.08, 0.4, 0.08, reed, 0, 0.2, 0);
  const head = pv(neck, 0, 0.38, 0.02);
  bx(head, 0.48, 0.4, 0.42, fronted(reed, face), 0, 0.42, 0);
  // the GRIN: much wider than the head, two rows of huge square teeth, lips pulled right back
  bx(head, 0.74, 0.32, 0.12, gum, 0, 0.1, 0.17); bx(head, 0.62, 0.36, 0.34, reed, 0, 0.1, -0.02);
  for (const sd of [-1, 1]) bx(head, 0.08, 0.26, 0.2, reed, sd * 0.4, 0.1, 0.12, 0, sd * 0.35, 0); // stretched cheeks
  for (let k = 0; k < 6; k++) bx(head, 0.112, 0.15, 0.06, tooth, -0.3 + k * 0.12, 0.185, 0.25 - Math.abs(k - 2.5) * 0.016);
  for (let k = 0; k < 6; k++) bx(head, 0.112, 0.13, 0.06, tooth, -0.3 + k * 0.12, 0.03, 0.245 - Math.abs(k - 2.5) * 0.016);
  bx(head, 0.78, 0.035, 0.07, reed, 0, 0.275, 0.22); bx(head, 0.78, 0.035, 0.07, reed, 0, -0.05, 0.22); // thin lips
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.03, 0.025, 0.01, eyeMat, sd * 0.09, 0.505, 0.216)));
  for (const sd of [-1, 1]) halo(head, '#d8ff8a', 0.14, sd * 0.09, 0.505, 0.22);
  const hair = [];
  for (let k = 0; k < 9; k++) { const p = pv(head, -0.18 + (k % 5) * 0.09, 0.6, -0.14 + Math.floor(k / 5) * 0.16); const l = 0.4 + ((k * 5) % 4) * 0.14; bx(p, 0.03, l, 0.012, blade, 0, l / 2, 0); p.rotation.set((k % 2 ? 0.25 : -0.2), k * 0.6, (k - 4) * 0.08); hair.push(p); }
  let ph = Math.random() * 6;
  return api(g, 3.1, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2), run = s.sprint ? 1 : 0;
    ph += dt * (0.9 + sp * (run ? 1.6 : 2.2));
    const w = Math.sin(ph) * mv;
    // creeping: high careful steps. sprinting: a long-limbed lean-forward run with arms trailing
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * (run ? 0.85 : 0.5) - (run ? 0.1 : 0); b.rotation.x = Math.max(0, -ww) * (run ? 1.2 : 0.9); });
    hips.position.y = 1.5 + Math.abs(Math.cos(ph)) * (run ? 0.1 : 0.04) * mv;
    torso.rotation.x = lerp(0.05 + mv * 0.12, 0.55, run) + Math.sin(t * 0.8) * 0.015;
    arms.forEach(({ a, b, fingers }, i) => {
      a.rotation.x = run ? 0.9 + Math.sin(ph + i * Math.PI) * 0.25 : Math.sin(t * 0.7 + i) * 0.04 - (i ? -w : w) * 0.25;
      a.rotation.z = (i ? -1 : 1) * (run ? 0.25 : 0.05); b.rotation.x = run ? 0.3 : -0.05;
      fingers.forEach((f, k) => (f.rotation.x = -0.1 + Math.sin(t * 1.5 + k + i) * 0.08));
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a, b }) => { a.rotation.x = -1.8 * k; b.rotation.x = -0.4 * k; }); }
    hair.forEach((p, k) => { p.rotation.z = (k - 4) * 0.08 + Math.sin(t * 1.8 + k) * 0.06 + mv * 0.1; });
    track(head, s, dt, 1.0, 0.5, run ? 8 : 3);
    head.rotation.z += Math.sin(t * 0.5) * 0.08 * (1 - run);
  }, head);
}

// ───────── 🦂 Manyhand ─────────
// a low black crawler on 8 legs that end in pale bony HANDS, with a round maw of teeth and six little eyes
function manyhand() {
  const g = new THREE.Group();
  const ch = P.chitin(), bone = P.boneHand(), tooth = P.mawTooth(), mawIn = P.maw(), claw = P.darkClaw();
  const eyeMat = eyeM('#cfe4ff');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 0.58, 0);
  bx(body, 0.62, 0.42, 0.56, ch, 0, 0, 0.32); bx(body, 0.74, 0.46, 0.6, ch, 0, 0.02, -0.24);
  for (let k = 0; k < 5; k++) bx(body, 0.08, 0.14, 0.12, claw, 0, 0.3, 0.45 - k * 0.24, -0.4); // spines down its back
  const tailSegs = []; let tp = pv(body, 0, 0.02, -0.54);
  for (let k = 0; k < 3; k++) { bx(tp, 0.62 - k * 0.14, 0.4 - k * 0.08, 0.36, ch, 0, 0, -0.18); bx(tp, 0.06, 0.1, 0.1, claw, 0, 0.22 - k * 0.04, -0.18, -0.4); tailSegs.push(tp); tp = pv(tp, 0, 0, -0.34); }
  // 8 legs, 4 a side, each ending in a hand flat on the ground (fingers spread)
  const legs = [];
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = 0.46 - k * 0.34;
    const hip = pv(body, side * 0.34, -0.02, z); hip.rotation.y = side > 0 ? (k - 1.5) * 0.22 : Math.PI - (k - 1.5) * 0.22; // local +x outward, front legs angled forward
    const up = pv(hip, 0, 0, 0); bx(up, 0.66, 0.09, 0.09, ch, 0.33, 0, 0);
    const kn = pv(up, 0.66, 0, 0); bx(kn, 0.12, 0.12, 0.12, ch, 0, 0, 0);
    const lo = pv(kn, 0, 0, 0); bx(lo, 0.07, 0.92, 0.07, ch, 0, -0.46, 0);
    const hand = pv(lo, 0, -0.92, 0);
    bx(hand, 0.16, 0.04, 0.16, bone, 0.04, 0.01, 0);
    const fingers = [];
    for (let f = 0; f < 4; f++) { const fp = pv(hand, 0.1, 0.01, (f - 1.5) * 0.04); fp.rotation.y = (f - 1.5) * 0.25; bx(fp, 0.14, 0.025, 0.025, bone, 0.07, 0, 0); fingers.push(fp); }
    bx(hand, 0.08, 0.025, 0.025, bone, -0.02, 0.01, side * 0.09 * (k < 2 ? 1 : -1));
    legs.push({ up, lo, hand, fingers, phase: k * 1.2 + (side > 0 ? Math.PI : 0) });
  }
  // the head: a round maw ringed with teeth, a hinged lower jaw, six eyes
  const head = pv(body, 0, 0.02, 0.6);
  bx(head, 0.5, 0.3, 0.34, ch, 0, 0.06, 0.12);
  bx(head, 0.42, 0.22, 0.06, mawIn, 0, -0.02, 0.29);
  for (let k = 0; k < 7; k++) bx(head, 0.04, 0.08, 0.04, tooth, -0.18 + k * 0.06, 0.06, 0.31);
  for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) bx(head, 0.04, 0.06, 0.04, tooth, sd * 0.22, 0.0 - k * 0.07, 0.31);
  const jaw = pv(head, 0, -0.08, 0.0);
  bx(jaw, 0.46, 0.1, 0.34, ch, 0, -0.04, 0.16); bx(jaw, 0.38, 0.02, 0.28, mawIn, 0, 0.01, 0.16);
  for (let k = 0; k < 6; k++) bx(jaw, 0.04, 0.08, 0.04, tooth, -0.15 + k * 0.06, 0.05, 0.31);
  const eyes = [];
  for (const [x, y] of [[-0.14, 0.22], [0.14, 0.22], [-0.07, 0.26], [0.07, 0.26], [-0.2, 0.16], [0.2, 0.16]]) eyes.push(keep(bx(head, 0.04, 0.03, 0.02, eyeMat, x, y, 0.29)));
  for (const sd of [-1, 1]) halo(head, '#bcd8ff', 0.22, sd * 0.11, 0.23, 0.31);
  let ph = Math.random() * 6;
  return api(g, 1.1, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5);
    ph += dt * (2 + sp * 2.8);
    legs.forEach(({ up, lo, hand, fingers, phase }) => {
      const p = ph + phase, lift = Math.max(0, Math.sin(p)) * mv;
      up.rotation.z = 0.6 + lift * 0.4 + Math.sin(t * 2 + phase) * 0.02;
      up.rotation.y = Math.cos(p) * 0.3 * mv;
      lo.rotation.z = -0.4 - lift * 0.2;
      hand.rotation.z = -(up.rotation.z + lo.rotation.z); // the hand stays flat on the ground
      fingers.forEach((f, k) => (f.rotation.z = -lift * 0.6 + Math.sin(t * 3 + k + phase) * 0.06)); // fingers drum the ground
    });
    body.position.y = 0.58 + Math.sin(ph * 2) * 0.03 * mv + Math.sin(t * 1.6) * 0.015;
    body.rotation.z = Math.sin(ph) * 0.04 * mv;
    tailSegs.forEach((p, k) => { p.rotation.y = Math.sin(t * 1.8 + k) * 0.15 + Math.sin(ph) * 0.1 * mv; p.rotation.x = 0.05 * k; });
    jaw.rotation.x = 0.15 + Math.sin(t * 2.4) * 0.06 + Math.sin(at * Math.PI) * 0.7;
    head.position.z = 0.6 + Math.sin(at * Math.PI) * 0.25;
    track(head, s, dt, 0.6, 0.3, 6);
  }, head);
}

// ───────── 😈 Red Stilt ─────────
// a skinny brick-red horned figure with arms down past its knees. When it chases, it drops onto all fours.
function redStilt() {
  const g = new THREE.Group();
  const red = P.redSkin(), face = P.redFace(), horn = P.ivoryHorn(), claw = P.darkClaw();
  const eyeMat = eyeM('#ffd23a');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.45, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.12, 0, 0); bx(a, 0.11, 0.74, 0.11, red, 0, -0.37, 0);
    const b = pv(a, 0, -0.74, 0); bx(b, 0.13, 0.12, 0.13, red, 0, 0, 0); bx(b, 0.09, 0.7, 0.09, red, 0, -0.35, 0);
    const f = pv(b, 0, -0.7, 0); bx(f, 0.11, 0.05, 0.26, red, 0, 0.0, 0.07); for (let k = 0; k < 3; k++) bx(f, 0.025, 0.03, 0.11, claw, (k - 1) * 0.04, -0.005, 0.24);
    return [a, b];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.3, 0.45, 0.2, red, 0, 0.22, 0); bx(torso, 0.4, 0.44, 0.22, red, 0, 0.64, 0);
  for (let k = 0; k < 4; k++) bx(torso, 0.42, 0.025, 0.03, red, 0, 0.5 + k * 0.09, 0.11);
  bx(torso, 0.58, 0.12, 0.22, red, 0, 0.88, 0);
  for (let k = 0; k < 6; k++) bx(torso, 0.05, 0.06, 0.06, claw, 0, 0.84 - k * 0.14, -0.12); // spine bumps
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.33, 0.86, 0); bx(a, 0.09, 0.86, 0.09, red, 0, -0.43, 0);
    const b = pv(a, 0, -0.86, 0); bx(b, 0.11, 0.11, 0.11, red, 0, 0, 0); bx(b, 0.08, 0.86, 0.08, red, 0, -0.43, 0);
    const hand = pv(b, 0, -0.87, 0); bx(hand, 0.12, 0.1, 0.08, red, 0, -0.04, 0);
    const fingers = []; for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.03, -0.08, 0); bx(f, 0.018, 0.2, 0.018, red, 0, -0.1, 0); bx(f, 0.014, 0.07, 0.03, claw, 0, -0.22, 0.008); fingers.push(f); }
    return { a, b, fingers };
  });
  const neckP = pv(torso, 0, 0.94, 0.02); bx(neckP, 0.08, 0.16, 0.08, red, 0, 0.08, 0);
  const head = pv(neckP, 0, 0.14, 0);
  bx(head, 0.32, 0.38, 0.3, fronted(red, face), 0, 0.2, 0);
  bx(head, 0.26, 0.1, 0.12, red, 0, 0.02, 0.12); // a long pointed chin
  bx(head, 0.1, 0.08, 0.1, red, 0, -0.06, 0.12);
  for (const sd of [-1, 1]) bx(head, 0.04, 0.16, 0.12, red, sd * 0.18, 0.28, -0.02, 0, 0, -sd * 0.4); // pointed ears
  // horns: 4 links each, curving up then back
  for (const sd of [-1, 1]) { let h = pv(head, sd * 0.1, 0.38, 0.02); for (let k = 0; k < 4; k++) { bx(h, 0.08 - k * 0.014, 0.18, 0.08 - k * 0.014, horn, 0, 0.09, 0); h.rotation.set(k ? -0.35 : 0.1, 0, sd * (k ? -0.12 : -0.35)); h = pv(h, 0, 0.17, 0); } }
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.025, 0.01, eyeMat, sd * 0.06, 0.236, 0.156)));
  for (const sd of [-1, 1]) halo(head, '#ffc830', 0.14, sd * 0.06, 0.236, 0.16);
  let ph = Math.random() * 6, crawl = 0;
  const api0 = api(g, 2.9, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.2);
    crawl = lerp(crawl, s.crawl ? 1 : 0, Math.min(1, dt * (s.crawl ? 5 : 3)));
    ph += dt * (1 + sp * (crawl > 0.5 ? 1.5 : 1.8));
    const w = Math.sin(ph) * mv, c = crawl;
    // upright: a stiff tall walk. all fours: torso tips forward, long arms reach the ground, diagonal limbs move together
    hips.position.y = lerp(1.45, 1.22, c) + Math.abs(Math.cos(ph)) * 0.05 * mv;
    torso.rotation.x = lerp(0.08 + Math.sin(t * 0.8) * 0.02, 1.28, c);
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.55 - c * 0.35; b.rotation.x = Math.max(0, -ww) * 0.8 + c * 0.5; });
    arms.forEach(({ a, b, fingers }, i) => {
      const ww = i ? w : -w; // opposite to the leg on the same side
      a.rotation.x = lerp(ww * 0.3 + Math.sin(t * 0.9 + i) * 0.04, -1.28 + ww * 0.6, c);
      a.rotation.z = (i ? -1 : 1) * lerp(0.06, 0.18, c);
      b.rotation.x = lerp(-0.08, -0.35 + Math.max(0, ww) * 0.4, c);
      fingers.forEach((f, k) => (f.rotation.x = lerp(-0.2 - Math.sin(t * 2 + k + i) * 0.1, 0.9, c)));
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a }) => { a.rotation.x = lerp(-2, -1.9, c) * k + a.rotation.x * (1 - k); }); }
    neckP.rotation.x = -c * 1.15; // keep looking ahead while on all fours
    track(head, s, dt, 1.0, 0.45, 5);
    api0.height = lerp(2.9, 1.8, c);
  }, head);
  return api0;
}

// ───────── 🐐 The Stilt Ram ─────────
// a pale, dirty ram on legs far too long and thin, big curled horns, glowing sideways eyes. It stares... then charges.
function stiltRam() {
  const g = new THREE.Group();
  const wool = P.wool(), face = P.ramFace(), fur = P.ramFur(), horn = P.ramHorn(), hoof = P.hoof();
  const eyeMat = eyeM('#ffb43a');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 2.62, 0);
  bx(body, 0.72, 0.66, 1.36, wool, 0, 0, 0);
  for (const [x, y, z, s2] of [[0.3, 0.2, 0.4, 0.3], [-0.32, 0.18, -0.3, 0.32], [0, 0.34, 0, 0.36], [0.28, -0.24, -0.4, 0.28], [-0.3, -0.22, 0.35, 0.26], [0, 0.3, -0.5, 0.3]]) bx(body, s2, s2 * 0.8, s2, wool, x, y, z); // lumpy matted wool
  for (let k = 0; k < 8; k++) bx(body, 0.08, 0.14 + (k % 3) * 0.06, 0.08, wool, -0.3 + (k % 4) * 0.2, -0.38, -0.5 + Math.floor(k / 4) * 0.9); // wool hanging off the belly
  const tail = pv(body, 0, 0.15, -0.68); bx(tail, 0.14, 0.24, 0.12, wool, 0, -0.1, -0.04);
  // 4 too-long, too-thin legs (back legs bend backwards), dark hooves
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const a = pv(body, sx * 0.24, -0.3, sz * 0.5); bx(a, 0.14, 1.24, 0.14, fur, 0, -0.62, 0); bx(a, 0.2, 0.3, 0.2, wool, 0, -0.08, 0);
    const b = pv(a, 0, -1.24, 0); bx(b, 0.13, 0.13, 0.13, fur, 0, 0, 0); bx(b, 0.09, 1.1, 0.09, fur, 0, -0.55, 0);
    const h = pv(b, 0, -1.1, 0); bx(h, 0.14, 0.12, 0.17, hoof, 0, 0.04, 0.02);
    return { a, b, h, front: sz > 0, phase: [0, Math.PI, Math.PI, 0][i] };
  });
  // the neck reaches up and forward; the head is tracked (it stares)
  const neck = pv(body, 0, 0.12, 0.62); bx(neck, 0.34, 0.6, 0.34, wool, 0, 0.2, 0.18, 0.9);
  const head = pv(neck, 0, 0.36, 0.46); head.scale.setScalar(1.2);
  bx(head, 0.34, 0.36, 0.42, fronted(fur, face), 0, 0.02, 0.14); bx(head, 0.26, 0.26, 0.24, fronted(fur, face), 0, -0.06, 0.42); // a long face
  for (const sd of [-1, 1]) bx(head, 0.2, 0.06, 0.1, fur, sd * 0.24, 0.06, 0.06, 0, 0, sd * -0.4); // sideways ears
  bx(head, 0.06, 0.16, 0.06, fur, 0, -0.26, 0.42); // a little beard tuft
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.02, 0.05, 0.09, eyeMat, sd * 0.175, 0.08, 0.2)));
  for (const sd of [-1, 1]) halo(head, '#ffa030', 0.22, sd * 0.18, 0.08, 0.22);
  // curled horns: 7 links spiralling back, down and forward round the side of the head
  for (const sd of [-1, 1]) { let h = pv(head, sd * 0.15, 0.2, 0.04); h.rotation.order = 'YXZ'; h.rotation.set(0.6, sd * 1.0, 0); for (let k = 0; k < 11; k++) { const w2 = 0.18 - k * 0.012; bx(h, w2, w2, 0.2, horn, 0, 0, -0.08); h = pv(h, 0, 0, -0.17); h.rotation.set(-0.58, sd * 0.06, 0); } }
  let ph = Math.random() * 6;
  return api(g, 3.7, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, ch = s.charge || 0, mv = Math.min(1, sp / 2.5), fast = sp > 6 ? 1 : 0;
    ph += dt * (0.9 + sp * (fast ? 0.9 : 1.3));
    // a slow stilted walk; a CHARGE is a gallop (front pair, then back pair)
    legs.forEach(({ a, b, front, phase }) => {
      const p = ph + (fast ? (front ? 0 : Math.PI * 0.6) : phase), w = Math.sin(p) * mv;
      a.rotation.x = w * (fast ? 0.7 : 0.4);
      b.rotation.x = front ? Math.max(0, -w) * -0.6 : Math.max(0, w) * 0.6;
    });
    body.position.y = 2.62 + Math.abs(Math.sin(ph)) * (fast ? 0.22 : 0.05) * mv + Math.sin(t * 1.1) * 0.02;
    body.rotation.x = fast ? Math.sin(ph * 2) * 0.06 + 0.1 : 0;
    tail.rotation.x = Math.sin(t * 3) * 0.2;
    // wind-up: head drops, horns forward, a front hoof scrapes the ground
    neck.rotation.x = lerp(-0.1 + Math.sin(t * 0.6) * 0.03, 0.75, Math.max(ch, fast)) + Math.sin(at * Math.PI) * 0.4;
    if (ch > 0) legs[0].a.rotation.x = Math.sin(t * 14) * 0.35 * ch - 0.2 * ch;
    track(head, s, dt, ch > 0 || fast ? 0.2 : 1.1, 0.5, 2.5);
  }, head);
}

export const HORROR2_BUILDERS = { bellmast, smudgegrin, stiltskull, grinningReed, manyhand, redStilt, stiltRam };
