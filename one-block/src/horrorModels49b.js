// 😱 v49B redesigns (kid, Issue #41) of 3 monsters, same art kit as horrorModels.js (v15): 32 px canvas textures,
// glowing eyes + halo, faint night self-glow, static parts merged per material (bake), heads that track you.
//   👂 The Listener: "bigger having instruments on its back ... creepy 1950s old music ... crooked legs"
//      → a huge hunched, blind giant; a gramophone horn, an old valve radio, a violin, a trumpet and a spine of piano keys
//        grow out of its back; crooked, backward-bent legs (the right one bowed and kinked). While its old record plays
//        (monsters.js sets model.music 0..1) the radio dial + valves glow and it sways its head to the tune.
//   🎶 The Whistler (kid: ugly) → very tall, very thin: a long coat with a high collar, a long gaunt face with hollow eye pits
//      and tiny pin-point eyes, long pursed lips (the whistle), a crumpled stovepipe hat, hands that hang past its knees,
//      and now and then a long finger goes up to its lips ... shhh.
//   🌾 The Harvester ("shouldnt look that goofy") → a gaunt scarecrow-reaper: a tight burlap sack face with torn eye holes
//      and a sewn-shut mouth, a ragged sackcloth hood, a rope noose, a scarecrow cross-post through its shoulders with crows
//      on it, and a huge rusty scythe held upright with the blade curling over its head.
// Each builder returns { group, height, radius, eyes, head, setEyeColor, update(dt, s), rig } (rig = named pivots for the EVO forms).
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, grain, stitch } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const CYL = new Map();
// a cylinder / cone part (merges with the boxes of the same material in bake)
function cy(parent, rt, rb, h, seg, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const k = `${rt}|${rb}|${h}|${seg}`;
  let geo = CYL.get(k); if (!geo) { geo = new THREE.CylinderGeometry(rt, rb, h, seg, 1, false); CYL.set(k, geo); }
  const me = new THREE.Mesh(geo, m);
  me.position.set(x, y, z); me.rotation.set(rx, ry, rz);
  parent.add(me);
  return me;
}
const weave = (g, s, a, b, c) => { for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { g.fillStyle = (x + y) % 2 ? a : (x % 4 === 0 || y % 4 === 0 ? c : b); g.fillRect(x, y, 1, 1); } };

const T = {
  // ───── 👂 Listener ─────
  lskin: () => mat('v49lskin', 32, (g, s, r) => { fill(g, s, ['#5d5f66', '#565860', '#64666e', '#4f5158'], r, 2); crack(g, s, '#3d3f47', r, 4); dots(g, s, ['#72747c', '#45474e'], 14, r, 1, 2); }),
  lskinD: () => mat('v49lskinD', 16, (g, s, r) => { fill(g, s, ['#3e4047', '#383a40', '#44464d'], r); }, { glowAmt: 0.1 }),
  lface: () => mat('v49lface', 32, (g, s, r) => {
    fill(g, s, ['#5d5f66', '#565860', '#64666e', '#4f5158'], r, 2);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(2, 7, 28, 3); // heavy brow
    for (const cx of [9, 23]) { g.fillStyle = '#6c6e76'; g.fillRect(cx - 5, 10, 10, 6); g.fillStyle = '#2e3036'; g.fillRect(cx - 4, 13, 8, 1); g.fillStyle = '#7a7c84'; g.fillRect(cx - 4, 11, 8, 1); } // skin grown over where its eyes were
    g.fillStyle = '#26272c'; g.fillRect(5, 25, 22, 1); for (let x = 6; x < 27; x += 3) g.fillRect(x, 24, 1, 3); // a long sealed mouth seam
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(3, 17, 4, 7); g.fillRect(25, 17, 4, 7); // hollow cheeks
  }),
  lear: () => mat('v49lear', 16, (g, s, r) => { fill(g, s, ['#a88a90', '#9a7e84', '#b4979c'], r, 1); g.fillStyle = '#5e444a'; for (let x = 1; x < s; x += 3) g.fillRect(x, 0, 1, s); g.fillStyle = '#d0b6ba'; g.fillRect(0, 0, s, 1); }, { glowAmt: 0.2 }),
  nail: () => mat('v49nail', 16, (g, s, r) => { fill(g, s, ['#2a2622', '#34302a', '#221e1a'], r); g.fillStyle = '#6a6258'; g.fillRect(0, 0, s, 2); }),
  brass: () => mat('v49brass', 16, (g, s, r) => { fill(g, s, ['#9a7a30', '#a8873a', '#8a6a26', '#b8963f'], r); dots(g, s, ['#4e6a52', '#5a7a5a', '#3e5a44'], 9, r, 2, 1); dots(g, s, ['#e8c878'], 5, r, 1, 1); }, { glowAmt: 0.22 }),
  throat: () => mat('v49throat', 16, (g, s, r) => { fill(g, s, ['#0c0a08', '#100c08', '#080706'], r); g.fillStyle = '#3a2a12'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); g.fillRect(s - 1, 0, 1, s); g.fillRect(0, s - 1, s, 1); }, { glowAmt: 0 }),
  walnut: () => mat('v49walnut', 32, (g, s, r) => { fill(g, s, ['#4a2c16', '#53321a', '#432812'], r, 2); for (let y = 1; y < s; y += 3) { g.fillStyle = 'rgba(20,10,4,0.4)'; g.fillRect(0, y + Math.floor(r() * 2), s, 1); } dots(g, s, ['#6a4224'], 8, r, 3, 1); }),
  radioFront: () => mat('v49radioF', 32, (g, s, r) => {
    fill(g, s, ['#4a2c16', '#53321a', '#432812'], r, 2);
    g.fillStyle = '#2a180a'; g.fillRect(5, 3, 22, 19); g.fillStyle = '#6e5a3a'; // the arched speaker cloth
    for (let y = 5; y < 21; y++) { const w = y < 9 ? 6 + (y - 5) * 3 : 18; g.fillRect(16 - w / 2, y, w, 1); }
    g.fillStyle = 'rgba(30,18,8,0.55)'; for (let x = 8; x < 25; x += 2) g.fillRect(x, 6, 1, 15); // grille bars
    g.fillStyle = '#21140a'; g.fillRect(4, 23, 24, 6); // dial window frame (the glowing dial sits on top)
    for (const x of [6, 24]) { g.fillStyle = '#16100a'; g.fillRect(x - 2, 29, 4, 3); g.fillStyle = '#8a6a3a'; g.fillRect(x - 1, 30, 1, 1); } // knobs
    grain(g, s, r, 6, 0.1);
  }),
  violin: () => mat('v49violin', 16, (g, s, r) => { fill(g, s, ['#6a2e12', '#7a3818', '#5a2610', '#82401c'], r); g.fillStyle = '#140804'; g.fillRect(4, 6, 1, 4); g.fillRect(11, 6, 1, 4); g.fillRect(3, 9, 1, 1); g.fillRect(12, 6, 1, 1); g.fillStyle = '#e8dcc0'; for (const x of [6, 7, 8, 9]) g.fillRect(x, 0, 1, s); }, { glowAmt: 0.18 }),
  ebony: () => mat('v49ebony', 16, (g, s, r) => { fill(g, s, ['#16120e', '#1c1712', '#120e0a'], r); }, { glowAmt: 0.06 }),
  keys: () => mat('v49keys', 32, (g, s) => {
    for (let y = 0; y < s; y += 4) { g.fillStyle = '#e6dcc4'; g.fillRect(0, y, s, 4); g.fillStyle = '#7a6c56'; g.fillRect(0, y + 3, s, 1); }
    let k = 0; for (let y = 0; y < s; y += 4) { if ([0, 1, 3, 4, 5].includes(k % 7)) { g.fillStyle = '#121010'; g.fillRect(0, y + 2, 19, 3); } k++; } // black keys in groups of 2 and 3
    g.fillStyle = 'rgba(120,100,60,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(22 + (i % 3) * 3, (i * 11) % s, 2, 2); // old yellowed stains
  }, { glowAmt: 0.24 }),
  leather: () => mat('v49leather', 16, (g, s, r) => { fill(g, s, ['#3a2618', '#432c1c', '#332114'], r); stitch(g, 0, 2, s, 2, '#7a5a3a'); stitch(g, 0, s - 3, s, s - 3, '#7a5a3a'); }),
  // ───── 🎶 Whistler ─────
  wcoat: () => mat('v49wcoat', 32, (g, s, r) => { fill(g, s, ['#1f2027', '#1b1c22', '#23242b', '#18191e'], r, 2); for (let x = 3; x < s; x += 7) { g.fillStyle = 'rgba(70,72,86,0.35)'; g.fillRect(x, 0, 1, s); } dots(g, s, ['#2e2f38', '#121318'], 14, r, 2, 3); crack(g, s, '#101116', r, 2); }),
  wcoatF: () => mat('v49wcoatF', 32, (g, s, r) => { fill(g, s, ['#1f2027', '#1b1c22', '#23242b'], r, 2); g.fillStyle = '#0c0c10'; g.fillRect(15, 0, 2, s); for (const y of [4, 11, 18, 25]) { g.fillStyle = '#8a826e'; g.fillRect(18, y, 2, 2); g.fillStyle = '#4a4436'; g.fillRect(18, y + 2, 2, 1); } dots(g, s, ['#2e2f38'], 8, r, 2, 3); }),
  wskin: () => mat('v49wskin', 32, (g, s, r) => { fill(g, s, ['#cfcac0', '#c4beb2', '#d8d3c9', '#bab4a8'], r, 2); crack(g, s, '#9aa0aa', r, 3); dots(g, s, ['#a8a296'], 10, r, 1, 2); }, { glowAmt: 0.26 }),
  wface: () => mat('v49wface', 32, (g, s, r) => {
    fill(g, s, ['#cfcac0', '#c4beb2', '#d8d3c9', '#bab4a8'], r, 2);
    // hollow eye pits (tall, dark, soft edges) — the tiny glowing eyes sit deep inside
    for (const cx of [9, 23]) for (let y = 4; y < 18; y++) { const w = Math.max(2, 9 - Math.abs(y - 10.5) * 1.1); g.fillStyle = '#8e887c'; g.fillRect(Math.round(cx - w / 2 - 1), y, Math.round(w + 2), 1); g.fillStyle = '#3a3430'; g.fillRect(Math.round(cx - w / 2), y, Math.round(w), 1); if (w > 4) { g.fillStyle = '#050404'; g.fillRect(Math.round(cx - w / 2 + 1), y, Math.round(w - 2), 1); } }
    g.fillStyle = '#9a9488'; g.fillRect(15, 12, 2, 9); // long nose line
    g.fillStyle = 'rgba(40,36,30,0.45)'; g.fillRect(2, 16, 5, 12); g.fillRect(25, 16, 5, 12); // sunken cheeks
    g.fillStyle = 'rgba(40,36,30,0.3)'; g.fillRect(7, 19, 1, 9); g.fillRect(24, 19, 1, 9);
    g.fillStyle = '#5a4a4a'; g.fillRect(13, 24, 6, 3); // where the pursed lips stick out
    for (let x = 6; x < 26; x += 4) { g.fillStyle = 'rgba(70,60,50,0.4)'; g.fillRect(x, 2, 2, 1); } // forehead wrinkles
  }, { glowAmt: 0.26 }),
  wlips: () => mat('v49wlips', 16, (g, s, r) => { fill(g, s, ['#9a8c88', '#8e807c', '#a49490'], r); g.fillStyle = '#6a5c5a'; for (let x = 1; x < s; x += 3) g.fillRect(x, 0, 1, s); }, { glowAmt: 0.22 }),
  whair: () => mat('v49whair', 16, (g, s, r) => { fill(g, s, ['#0c0c0e', '#141416', '#1c1c20'], r); for (let x = 0; x < s; x += 2) { g.fillStyle = '#2a2a30'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.05 }),
  what: () => mat('v49what', 32, (g, s, r) => { fill(g, s, ['#131317', '#17171c', '#0f0f12'], r, 2); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,60,70,0.35)'; g.fillRect(Math.floor(r() * s), 0, 1, s); } crack(g, s, '#25252c', r, 2); }, { glowAmt: 0.08 }),
  wband: () => mat('v49wband', 16, (g, s, r) => { fill(g, s, ['#3a2e2a', '#32282a', '#423430'], r); }, { glowAmt: 0.1 }),
  wtrou: () => mat('v49wtrou', 16, (g, s, r) => { fill(g, s, ['#141418', '#18181d', '#101013'], r); g.fillStyle = '#0a0a0c'; g.fillRect(7, 0, 1, s); }),
  wshoe: () => mat('v49wshoe', 16, (g, s, r) => { fill(g, s, ['#0e0d0c', '#151311', '#0a0908'], r); g.fillStyle = '#3a3430'; g.fillRect(0, 0, s, 1); }, { glowAmt: 0.05 }),
  // ───── 🌾 Harvester ─────
  hburlap: () => mat('v49hburlap', 32, (g, s, r) => { weave(g, s, '#5e4c34', '#6a573c', '#4a3c28'); dots(g, s, ['#2e2418', '#3a2e1e'], 22, r, 3, 2); crack(g, s, '#2a2014', r, 2); }),
  hface: () => mat('v49hface', 32, (g, s, r) => {
    weave(g, s, '#5e4c34', '#6a573c', '#4a3c28');
    dots(g, s, ['#2e2418', '#3a2e1e'], 14, r, 3, 2);
    g.fillStyle = '#2a2014'; g.fillRect(15, 0, 1, 9); for (let y = 1; y < 9; y += 2) g.fillRect(14, y, 3, 1); // the sack seam down the forehead
    // torn, ragged eye holes (slanted down toward the middle → an angry look)
    for (const [cx, dir] of [[9, 1], [23, -1]]) {
      g.fillStyle = '#0a0604';
      for (let y = 0; y < 6; y++) { const w = 7 - Math.abs(y - 2.5) * 1.2, off = dir * (y < 2 ? (2 - y) : 0); g.fillRect(Math.round(cx - w / 2 + off * 0.8), 10 + y, Math.round(w), 1); }
      g.fillStyle = '#7a6444'; for (let k = 0; k < 6; k++) g.fillRect(cx - 4 + Math.floor(r() * 9), 9 + Math.floor(r() * 8), 1, 1); // frayed threads
    }
    // the mouth: sewn shut with thick crude stitches, pulled into a flat grimace
    g.fillStyle = '#140c06'; for (let x = 6; x < 27; x++) { const y = 23 + (x < 9 ? 9 - x : x > 23 ? x - 23 : 0) * 0.6; g.fillRect(x, Math.round(y), 1, 1); }
    g.fillStyle = '#1e140a'; for (let x = 7; x < 26; x += 3) { const y = 23 + (x < 9 ? 9 - x : x > 23 ? x - 23 : 0) * 0.6; g.fillRect(x, Math.round(y) - 2, 1, 5); g.fillRect(x - 1, Math.round(y) - 2, 3, 1); }
    g.fillStyle = 'rgba(20,12,6,0.45)'; g.fillRect(5, 18, 22, 1); // a dark stain line
  }),
  hcloth: () => mat('v49hcloth', 32, (g, s, r) => { weave(g, s, '#2a241c', '#30291f', '#211c15'); dots(g, s, ['#14110c', '#0e0c09'], 16, r, 2, 3); dots(g, s, ['#3e3426'], 8, r, 4, 3); stitch(g, 4, 20, 13, 20, '#5a4a32'); }),
  hclothF: () => mat('v49hclothF', 32, (g, s, r) => { weave(g, s, '#2a241c', '#30291f', '#211c15'); dots(g, s, ['#14110c'], 14, r, 2, 3); g.fillStyle = '#100d09'; g.fillRect(15, 0, 2, s); g.fillStyle = '#3e3426'; g.fillRect(18, 6, 8, 7); stitch(g, 18, 6, 26, 6, '#6a5a3a'); stitch(g, 18, 13, 26, 13, '#6a5a3a'); }),
  hstraw: () => mat('v49hstraw', 16, (g, s, r) => { fill(g, s, ['#a08a52', '#8c7644', '#b09a5c', '#7a6638'], r); for (let x = 0; x < s; x += 2) { g.fillStyle = '#5a4a28'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.18 }),
  hwood: () => mat('v49hwood', 16, (g, s, r) => { fill(g, s, ['#4a3e30', '#55473a', '#3e3428', '#5e5040'], r); for (let x = 1; x < s; x += 4) { g.fillStyle = '#2e261c'; g.fillRect(x, 0, 1, s); } }),
  hblade: () => mat('v49hblade', 16, (g, s, r) => { fill(g, s, ['#5c5f62', '#6a6d70', '#54575a'], r); dots(g, s, ['#6a3a1e', '#7a4422', '#5a3018'], 18, r, 2, 2); g.fillStyle = '#c8ccd0'; g.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.2 }),
  hedge: () => mat('v49hedge', 16, (g, s, r) => { fill(g, s, ['#d6dade', '#c4c8cc', '#e4e6e8'], r); }, { glowAmt: 0.45 }),
  hrope: () => mat('v49hrope', 16, (g, s) => { for (let x = 0; x < s; x++) for (let y = 0; y < s; y++) { g.fillStyle = (x + y * 2) % 4 < 2 ? '#8a7048' : '#5e4a30'; g.fillRect(x, y, 1, 1); } }),
  crow: () => mat('v49crow', 16, (g, s, r) => { fill(g, s, ['#0e0e12', '#141418', '#0a0a0d'], r); dots(g, s, ['#26304a', '#1e2638'], 8, r, 2, 1); }, { glowAmt: 0.08 }),
  beak: () => mat('v49beak', 16, (g, s, r) => { fill(g, s, ['#4a4640', '#56524a', '#3e3a34'], r); }, { glowAmt: 0.1 }),
};

// ═════════════════════════ 👂 The Listener ═════════════════════════
function listener() {
  const g = new THREE.Group();
  const skin = T.lskin(), skinD = T.lskinD(), face = T.lface(), ear = T.lear(), nail = T.nail(), brass = T.brass(), throat = T.throat(), wood = T.walnut(), radioF = T.radioFront(), vio = T.violin(), ebony = T.ebony(), keys = T.keys(), leather = T.leather();
  const eyeMat = eyeM('#ff9a3c'); // no eyes: two glowing nose-slits
  const dialMat = eyeM('#ffb45a'), tubeMat = eyeM('#ff8a2a');
  const root = pv(g, 0, 0, 0);
  // crooked, backward-bent legs: thigh forward, shin sharply back, a long splayed foot
  const A1 = -0.55, A2 = 1.25, TH = 0.95, SH = 1.05, FT = 0.16;
  const HIP = TH * Math.cos(A1) + SH * Math.cos(A1 + A2) + FT;
  const legs = [-1, 1].map((sd) => {
    const hip = pv(root, sd * 0.3, HIP, 0);
    bx(hip, 0.3, TH, 0.32, skin, 0, -TH / 2, 0);
    bx(hip, 0.34, 0.08, 0.36, leather, 0, -0.18, 0); // a strap
    const knee = pv(hip, 0, -TH, 0);
    bx(knee, 0.26, 0.26, 0.28, skinD, 0, 0, 0.02); // knobbly knee
    let ax = 0;
    if (sd > 0) { bx(knee, 0.2, SH * 0.5, 0.22, skin, 0, -SH * 0.25, 0); bx(knee, 0.19, SH * 0.56, 0.21, skin, 0.075, -SH * 0.73, 0, 0, 0, 0.28); ax = 0.15; } // the crooked one kinks sideways
    else bx(knee, 0.21, SH, 0.22, skin, 0, -SH / 2, 0);
    const ankle = pv(knee, ax, -SH, 0);
    bx(ankle, 0.28, FT, 0.44, skin, 0, -FT / 2, 0.1);
    for (let k = 0; k < 3; k++) { bx(ankle, 0.07, 0.08, 0.2, skin, (k - 1) * 0.09, -FT + 0.04, 0.4, 0, (k - 1) * 0.25, 0); bx(ankle, 0.055, 0.05, 0.08, nail, (k - 1) * 0.11, -FT + 0.025, 0.53, 0, (k - 1) * 0.25, 0); }
    bx(ankle, 0.08, 0.1, 0.16, nail, 0, -0.05, -0.16, 0.5, 0, 0); // heel spur
    return { hip, knee, ankle, sd };
  });
  const torso = pv(root, 0, HIP, 0);
  bx(torso, 0.66, 0.46, 0.44, skin, 0, 0.18, 0); // pelvis
  bx(torso, 0.58, 0.46, 0.42, skin, 0, 0.6, 0.02); // a thin, gaunt waist
  bx(torso, 1.02, 0.64, 0.62, skin, 0, 1.05, 0.02); // chest
  bx(torso, 1.4, 0.3, 0.6, skin, 0, 1.38, 0); // very wide shoulders
  for (let k = 0; k < 3; k++) bx(torso, 0.78 - k * 0.1, 0.04, 0.03, skinD, 0, 0.88 + k * 0.13, 0.34); // ribs showing through
  bx(torso, 0.1, 1.5, 0.66, leather, 0.12, 0.85, 0.01, 0, 0, 0.6); // a leather strap holding everything on its back
  bx(torso, 0.1, 0.1, 0.05, brass, 0.2, 0.98, 0.34, 0, 0, 0.6); // buckle
  // the head: blind, long, ribbed ear fins
  const neck = pv(torso, 0, 1.42, 0.24);
  bx(neck, 0.26, 0.34, 0.28, skin, 0, 0.1, 0.04);
  const head = pv(neck, 0, 0.26, 0.14);
  bx(head, 0.5, 0.6, 0.52, fronted(skin, face), 0, 0.22, 0.1);
  bx(head, 0.4, 0.16, 0.42, skin, 0, -0.12, 0.13); // heavy jaw
  bx(head, 0.3, 0.1, 0.08, skinD, 0, 0.5, -0.12); // a ridge on the skull
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.035, 0.11, 0.015, eyeMat, sd * 0.06, 0.12, 0.366)));
  for (const sd of [-1, 1]) halo(head, '#ff9a3c', 0.12, sd * 0.06, 0.12, 0.38);
  const ears = [];
  for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) {
    const p = pv(head, sd * 0.25, 0.38 - k * 0.18, 0.05), L = 0.52 - k * 0.12;
    bx(p, L, 0.18 - k * 0.03, 0.05, ear, sd * (L / 2 + 0.02), 0, 0);
    ears.push({ p, sd, k, L });
  }
  // long arms that drag the huge hands near the ground
  const arms = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.74, 1.36, 0);
    bx(sh, 0.3, 0.32, 0.34, skinD, 0, 0, 0);
    bx(sh, 0.21, 1.0, 0.23, skin, 0, -0.5, 0);
    const el = pv(sh, 0, -1.0, 0);
    bx(el, 0.19, 0.95, 0.2, skin, 0, -0.47, 0);
    const hand = pv(el, 0, -0.95, 0);
    bx(hand, 0.32, 0.26, 0.16, skin, 0, -0.12, 0.02);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.075; bx(hand, 0.055, 0.32, 0.06, skin, x, -0.4, 0.04 + Math.abs(k - 1.5) * 0.01, -0.25, 0, 0); bx(hand, 0.045, 0.08, 0.07, nail, x, -0.58, 0.09, -0.4, 0, 0); }
    return { sh, el, hand, sd };
  });
  // ── the instruments growing out of its back ──
  const back = pv(torso, 0, 0.95, -0.31);
  // an old valve radio (its speaker cloth faces backwards), strapped on
  bx(back, 0.66, 0.74, 0.3, fronted(wood, radioF), 0, 0.04, -0.12, 0, Math.PI, 0);
  bx(back, 0.5, 0.14, 0.3, wood, 0, 0.47, -0.12); bx(back, 0.28, 0.08, 0.3, wood, 0, 0.58, -0.12); // the arched top
  const dial = keep(bx(back, 0.4, 0.09, 0.02, dialMat, 0, -0.2, -0.275));
  bx(back, 0.012, 0.08, 0.012, ebony, 0.06, -0.2, -0.288);
  for (const x of [-0.16, 0, 0.16]) { cy(back, 0.045, 0.045, 0.2, 6, tubeMat, x, 0.38 + (x ? 0 : 0.2), 0.08); cy(back, 0.05, 0.05, 0.05, 6, ebony, x, 0.27 + (x ? 0 : 0.2), 0.08); } // glowing valves poking out of its back
  for (const y of [0.25, -0.15]) bx(back, 0.74, 0.06, 0.36, leather, 0, y, -0.11);
  // a gramophone horn rising over its right shoulder, its bell turned forward ("listening")
  const hornP = pv(back, 0.34, 0.42, 0.02);
  cy(hornP, 0.05, 0.06, 0.55, 6, brass, 0, 0.27, 0);
  cy(hornP, 0.09, 0.09, 0.1, 8, ebony, 0, 0.02, 0); // the sound box where it joins
  const bell = pv(hornP, 0, 0.55, 0);
  let by = 0;
  for (const [r0, r1, len] of [[0.05, 0.08, 0.22], [0.08, 0.15, 0.2], [0.15, 0.26, 0.16], [0.26, 0.38, 0.11]]) { cy(bell, r1, r0, len, 8, brass, 0, by + len / 2, 0); by += len; }
  cy(bell, 0.33, 0.33, 0.02, 8, throat, 0, by + 0.006, 0);
  const bellTop = by;
  // a violin strapped diagonally across its back, with its bow stuck through the strap
  const vP = pv(back, -0.36, -0.12, -0.08);
  bx(vP, 0.34, 0.28, 0.08, vio, 0, -0.18, 0); bx(vP, 0.22, 0.12, 0.07, vio, 0, 0.0, 0); bx(vP, 0.3, 0.24, 0.08, vio, 0, 0.16, 0);
  bx(vP, 0.06, 0.44, 0.05, ebony, 0, 0.5, -0.01); bx(vP, 0.07, 0.12, 0.08, vio, 0, 0.77, 0); bx(vP, 0.16, 0.025, 0.025, ebony, 0, 0.72, 0);
  bx(vP, 0.025, 1.0, 0.025, wood, 0.08, 0.15, -0.06, 0, 0, -0.5);
  // a dented trumpet poking up behind its left shoulder
  const tP = pv(back, -0.2, 0.5, -0.06);
  cy(tP, 0.028, 0.028, 0.75, 6, brass, 0, 0.37, 0); cy(tP, 0.13, 0.035, 0.22, 8, brass, 0, 0.84, 0); cy(tP, 0.11, 0.11, 0.012, 8, throat, 0, 0.955, 0);
  for (let k = 0; k < 3; k++) bx(tP, 0.05, 0.12, 0.05, brass, 0.05, 0.22 + k * 0.08, 0);
  // its lower spine is a row of old piano keys
  bx(back, 0.2, 0.62, 0.08, keys, 0, -0.66, 0.0);
  bx(back, 0.18, 0.24, 0.08, keys, 0, -1.08, 0.04, 0.2, 0, 0);
  let ph = Math.random() * 6, flare = 0, music = 0;
  let A = null;
  A = api(g, 3.7, 0.8, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.2);
    ph += dt * (0.9 + sp * 1.25);
    const w = Math.sin(ph) * mv;
    music = lerp(music, A?.music || 0, Math.min(1, dt * 2));
    legs.forEach(({ hip, knee, ankle, sd }, i) => {
      const ww = i ? -w : w, lift = Math.max(0, i ? -Math.cos(ph) : Math.cos(ph)) * mv;
      hip.rotation.x = A1 + ww * 0.42 - lift * 0.25;
      knee.rotation.x = A2 + lift * 0.55;
      ankle.rotation.x = -(hip.rotation.x + knee.rotation.x) + lift * 0.3;
      hip.rotation.z = sd * (i ? 0.16 : 0.06); knee.rotation.z = -sd * (i ? 0.26 : 0.08); hip.rotation.y = i ? 0.28 : -0.06; ankle.rotation.y = i ? -0.2 : 0.4; // bowed, twisted, pigeon-toed
    });
    root.position.y = -Math.max(0, Math.sin(ph)) * 0.09 * mv; // it limps on the crooked leg
    root.rotation.z = Math.sin(ph) * 0.05 * mv;
    flare = lerp(flare, s.alert ? 1 : 0, Math.min(1, dt * 5));
    const hunch = 0.55 + mv * 0.08 + Math.sin(t * 0.9) * 0.015;
    torso.rotation.x = hunch;
    neck.rotation.x = -hunch + 0.05;
    ears.forEach(({ p, sd, k }) => {
      const tw = Math.sin(t * 7 + k * 1.3 + sd) > 0.92 ? 0.25 : 0;
      p.rotation.y = sd * (-0.35 + flare * 0.5 + tw);
      p.rotation.z = sd * (0.2 - k * 0.3 + flare * 0.3);
    });
    track(head, s, dt, 0.9, 0.4, 4);
    head.rotation.z += Math.sin(t * 0.6) * 0.22 * (1 - flare) + Math.sin(t * Math.PI * 0.85) * 0.14 * music; // tilting, listening ... swaying to its record
    head.rotation.x += Math.sin(t * Math.PI * 1.7) * 0.04 * music;
    hornP.rotation.set(-0.8 + Math.sin(t * 0.7) * 0.04, clamp(s.lookYaw || 0, -0.6, 0.6) * flare, -0.32);
    bell.rotation.x = 0.8 + flare * 0.2;
    // the dial + valves glow brighter while the music plays (slow, smooth — never a flicker)
    const glow = 0.35 + music * 0.65 + Math.sin(t * 1.3) * 0.06;
    dialMat.color.setRGB(1 * glow, 0.7 * glow, 0.35 * glow); tubeMat.color.setRGB(1 * glow, 0.54 * glow, 0.16 * glow);
    arms.forEach(({ sh, el }, i) => { sh.rotation.x = -hunch + (i ? w : -w) * 0.35 + 0.1; sh.rotation.z = (i ? -1 : 1) * 0.08; el.rotation.x = -0.25; });
    const a = s.attack || 0;
    if (a > 0) { // both huge hands up ... SLAM
      const up = a < 0.6 ? a / 0.6 : 1 - (a - 0.6) / 0.4 * 1.4;
      arms.forEach(({ sh, el }) => { sh.rotation.x = -hunch - 2.5 * Math.max(-0.2, up); el.rotation.x = -0.4 * Math.max(0, up); });
      torso.rotation.x = hunch + (a > 0.6 ? 0.3 : -0.12); neck.rotation.x = -torso.rotation.x + 0.05;
    }
  }, head);
  A.music = 0;
  A.rig = { root, torso, neck, head, ears: ears.map((e) => e.p), arms: arms.map((a) => a.sh), elbows: arms.map((a) => a.el), hands: arms.map((a) => a.hand), legs: legs.map((l) => l.hip), back, hornP, bell, bellTop, trumpet: tP, violin: vP, dial };
  return A;
}

// ═════════════════════════ 🎶 The Whistler ═════════════════════════
function whistler() {
  const g = new THREE.Group();
  const coat = T.wcoat(), coatF = T.wcoatF(), skin = T.wskin(), face = T.wface(), lipM = T.wlips(), hair = T.whair(), hatM = T.what(), band = T.wband(), trou = T.wtrou(), shoe = T.wshoe();
  const nail = glowM('v49wnail', '#2a2622');
  const eyeMat = eyeM('#e4eeff');
  const root = pv(g, 0, 0, 0);
  const HIP = 1.62;
  const hips = pv(root, 0, HIP, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.1, 0, 0); bx(a, 0.1, 0.82, 0.1, trou, 0, -0.41, 0); const b = pv(a, 0, -0.82, 0); bx(b, 0.08, 0.74, 0.08, trou, 0, -0.37, 0); bx(b, 0.1, 0.06, 0.36, shoe, 0, -0.77, 0.1); bx(b, 0.06, 0.05, 0.08, shoe, 0, -0.775, 0.3, 0.3, 0, 0); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.28, 0.42, 0.2, coat, 0, 0.21, 0); // a very thin waist
  bx(torso, 0.4, 0.62, 0.24, fronted(coat, coatF), 0, 0.68, 0);
  bx(torso, 0.5, 0.1, 0.25, coat, 0, 1.0, 0);
  for (const sd of [-1, 1]) bx(torso, 0.14, 0.16, 0.24, coat, sd * 0.24, 1.06, 0, 0, 0, -sd * 0.35); // bony shoulders hunched up high
  // a tall stiff collar up to its jaw
  bx(torso, 0.3, 0.36, 0.04, coat, 0, 1.2, -0.12);
  for (const sd of [-1, 1]) { bx(torso, 0.04, 0.32, 0.22, coat, sd * 0.15, 1.18, 0, 0, 0, -sd * 0.14); bx(torso, 0.13, 0.3, 0.04, coat, sd * 0.085, 1.17, 0.12, -0.12, sd * 0.25, 0); }
  // the long coat skirt: 6 panels that swing (split at the front), ragged at the hem
  const tails = [];
  for (let i = 0; i < 6; i++) {
    const ang = ((i + 0.5) / 6) * Math.PI * 2, p = pv(torso, Math.sin(ang) * 0.16, 0.04, Math.cos(ang) * 0.11);
    const L = 1.1 - (i % 2) * 0.08;
    bx(p, 0.17, L, 0.035, coat, 0, -L / 2, 0, 0, ang, 0);
    bx(p, 0.06, 0.16, 0.03, coat, Math.cos(ang) * 0.04, -L - 0.06, -Math.sin(ang) * 0.04, 0, ang, 0.12);
    tails.push({ p, ang });
  }
  // arms that hang past its knees, with long two-jointed fingers
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.29, 1.0, 0); bx(a, 0.11, 0.8, 0.11, coat, 0, -0.4, 0);
    const b = pv(a, 0, -0.8, 0); bx(b, 0.09, 0.74, 0.09, coat, 0, -0.37, 0); bx(b, 0.13, 0.12, 0.13, coat, 0, -0.68, 0);
    const hand = pv(b, 0, -0.75, 0); bx(hand, 0.1, 0.16, 0.06, skin, 0, -0.07, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.026, -0.14, 0.01); bx(f, 0.02, 0.22, 0.02, skin, 0, -0.11, 0); const f2 = pv(f, 0, -0.22, 0); bx(f2, 0.017, 0.2, 0.017, skin, 0, -0.1, 0); bx(f2, 0.014, 0.05, 0.026, nail, 0, -0.2, 0.006); fingers.push([f, f2]); }
    const thumb = pv(hand, -sd * 0.055, -0.08, 0.02); bx(thumb, 0.02, 0.16, 0.02, skin, 0, -0.08, 0);
    return { a, b, hand, fingers, thumb, sd };
  });
  const neck = pv(torso, 0, 1.08, 0.02);
  bx(neck, 0.08, 0.36, 0.08, skin, 0, 0.18, 0);
  for (const sd of [-1, 1]) bx(neck, 0.018, 0.3, 0.02, skin, sd * 0.03, 0.16, 0.04, 0.12, 0, 0); // tendons
  const head = pv(neck, 0, 0.34, 0.02);
  bx(head, 0.24, 0.46, 0.26, fronted(skin, face), 0, 0.23, 0);
  bx(head, 0.16, 0.1, 0.2, skin, 0, -0.03, 0.03); // a long narrow chin
  bx(head, 0.25, 0.035, 0.05, skin, 0, 0.37, 0.125); // brow ridge
  for (const sd of [-1, 1]) bx(head, 0.03, 0.05, 0.16, skin, sd * 0.125, 0.25, 0.04); // sharp cheekbones
  bx(head, 0.028, 0.13, 0.04, skin, 0, 0.245, 0.14); // a long thin nose
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.016, 0.016, 0.01, eyeMat, sd * 0.055, 0.31, 0.133)));
  for (const sd of [-1, 1]) halo(head, '#d8e4ff', 0.07, sd * 0.055, 0.31, 0.14);
  const lips = pv(head, 0, 0.115, 0.13);
  keep(bx(lips, 0.06, 0.04, 0.04, lipM, 0, 0, 0.015)); keep(bx(lips, 0.042, 0.034, 0.13, lipM, 0, 0, 0.07)); keep(bx(lips, 0.02, 0.016, 0.01, glowM('v49whole', '#0a0606'), 0, 0, 0.136));
  for (let k = 0; k < 6; k++) { const a = -1.3 + k * 0.52, x = Math.sin(a) * 0.14, z = Math.cos(a) * 0.13 - 0.06; bx(head, 0.022, 0.26 + (k % 2) * 0.12, 0.022, hair, x, 0.33 - (k % 2) * 0.06, z - 0.02, 0, 0, Math.sin(a) * 0.08); } // thin strands of hair under the hat
  // a crumpled stovepipe hat, too tall
  bx(head, 0.44, 0.025, 0.42, hatM, 0, 0.475, 0); bx(head, 0.27, 0.44, 0.27, hatM, 0, 0.7, 0); bx(head, 0.28, 0.05, 0.28, band, 0, 0.51, 0);
  bx(head, 0.26, 0.16, 0.26, hatM, 0.02, 0.98, -0.01, 0.1, 0, -0.14);
  let ph = Math.random() * 6, shh = 0, shhT = 4 + Math.random() * 6;
  const A = api(g, 3.8, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2);
    ph += dt * (0.75 + sp * 1.3);
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.6; b.rotation.x = Math.max(0, ww) * 0.75; });
    hips.position.y = HIP + Math.abs(Math.cos(ph)) * 0.04 * mv;
    torso.rotation.x = 0.1 + mv * 0.12 + Math.sin(t * 0.8) * 0.015; // a stoop
    torso.rotation.z = Math.sin(ph) * 0.03 * mv;
    neck.rotation.x = 0.12 + mv * 0.1; // the head pokes forward
    tails.forEach(({ p, ang }, i) => { const sw = Math.sin(t * 1.3 + i) * 0.04 + mv * 0.22 * Math.sin(ph + i * 0.7); p.rotation.x = Math.cos(ang) * 0.1 + sw - mv * 0.12; p.rotation.z = -Math.sin(ang) * 0.1; });
    // now and then: one long finger up to its lips ... shhh (not while chasing)
    shhT -= dt;
    if (shhT <= 0) shhT = s.alert && mv > 0.5 ? 2 : 9 + Math.random() * 8;
    const want = shhT < 2.6 && !(s.attack > 0) && mv < 0.6 ? 1 : 0;
    shh = lerp(shh, want, Math.min(1, dt * 3));
    arms.forEach(({ a, b, fingers, thumb, sd }, i) => {
      const sway = Math.sin(t * 0.7 + i * 1.7) * 0.07 - w * (i ? -0.35 : 0.35);
      a.rotation.set(sway, 0, sd * 0.06); b.rotation.x = -0.12;
      fingers.forEach(([f, f2], k) => { const c = 0.25 + Math.sin(t * 1.7 + k + i) * 0.15; f.rotation.x = -c; f2.rotation.x = -c * 1.3; });
      thumb.rotation.z = sd * 0.3;
      if (i === 1 && shh > 0.01) { // right arm folds up, index finger straight up against the lips
        a.rotation.x = lerp(sway, -0.25, shh); a.rotation.z = lerp(sd * 0.06, 0.05, shh); /* angles found with a little IK search: fingertip at its lips */
        b.rotation.x = lerp(-0.12, -2.75, shh); b.rotation.z = lerp(0, -0.2, shh);
        fingers.forEach(([f, f2], k) => { const curl = k === 2 ? 0.05 : 1.4; f.rotation.x = lerp(f.rotation.x, -curl, shh); f2.rotation.x = lerp(f2.rotation.x, -curl * 0.9, shh); });
      }
    });
    const at = s.attack || 0;
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a, b, fingers }) => { a.rotation.x = -1.9 * k; b.rotation.x = -0.2; fingers.forEach(([f, f2]) => { f.rotation.x = 0.35 * k; f2.rotation.x = 0.5 * k; }); }); }
    track(head, s, dt, 1.2, 0.5, 2.5); // slow, smooth head turn
    head.rotation.z = Math.sin(t * 0.45) * 0.12;
    // whistling: the lips push out and in (they stop for the shhh)
    const wh = (1 - shh) * (0.5 + 0.5 * Math.sin(t * 6));
    lips.scale.set(1 + wh * 0.12, 1 + wh * 0.12, 0.75 + wh * 0.45);
  }, head);
  A.shh = () => { shhT = 2.5; }; /* test: game.dev / dev pages show the shhh pose */
  A.rig = { root, hips, torso, neck, head, lips, arms: arms.map((x) => x.a), hands: arms.map((x) => x.hand), tails: tails.map((x) => x.p) };
  return A;
}

// ═════════════════════════ 🌾 The Harvester ═════════════════════════
function harvester() {
  const g = new THREE.Group();
  const burlap = T.hburlap(), hface = T.hface(), cloth = T.hcloth(), clothF = T.hclothF(), straw = T.hstraw(), wood = T.hwood(), blade = T.hblade(), edgeM = T.hedge(), rope = T.hrope(), crowM = T.crow(), beak = T.beak();
  const eyeMat = eyeM('#ff8a1e'), crowEye = eyeM('#ffb040');
  const root = pv(g, 0, 0, 0);
  const HIP = 1.42;
  const hips = pv(root, 0, HIP, 0);
  // ragged trouser legs on wooden stilts, straw spilling out at the knees
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.15, 0, 0);
    bx(a, 0.2, 0.72, 0.2, cloth, 0, -0.36, 0);
    bx(a, 0.08, 0.22, 0.03, cloth, sd * 0.05, -0.78, 0.09, 0, 0, sd * 0.1); // a torn flap
    for (let k = 0; k < 3; k++) bx(a, 0.025, 0.16, 0.025, straw, (k - 1) * 0.06, -0.76, (k % 2 ? 0.06 : -0.05), (k - 1) * 0.3, 0, (k - 1) * 0.4);
    const b = pv(a, 0, -0.72, 0);
    bx(b, 0.08, 0.64, 0.08, wood, 0, -0.32, 0);
    bx(b, 0.12, 0.08, 0.12, rope, 0, -0.08, 0);
    bx(b, 0.12, 0.06, 0.18, wood, 0, -0.67, 0.03);
    return [a, b];
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.5, 0.95, 0.3, fronted(cloth, clothF), 0, 0.5, 0); // a gaunt, narrow coat
  bx(torso, 0.62, 0.14, 0.34, cloth, 0, 0.94, 0); // shoulders
  bx(torso, 0.52, 0.06, 0.32, rope, 0, 0.12, 0); // rope belt
  for (let k = 0; k < 6; k++) bx(torso, 0.025, 0.2, 0.025, straw, -0.22 + k * 0.09, 0.04, (k % 2 ? 0.16 : -0.16), (k % 2 ? 0.6 : -0.6), 0, (k - 2.5) * 0.15);
  // the coat hangs in torn strips below the belt
  const strips = [];
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, p = pv(torso, Math.sin(a) * 0.22, 0.08, Math.cos(a) * 0.13); const L = 0.45 + ((k * 3) % 4) * 0.08; bx(p, 0.15, L, 0.03, cloth, 0, -L / 2, 0, 0, a, 0); strips.push({ p, a }); }
  // a scarecrow cross-post through its shoulders, sticking up behind its head
  bx(torso, 1.5, 0.11, 0.11, wood, 0, 0.98, -0.2);
  bx(torso, 0.11, 1.15, 0.11, wood, 0, 1.18, -0.24);
  bx(torso, 0.16, 0.16, 0.16, rope, 0, 0.98, -0.21);
  for (const sd of [-1, 1]) { bx(torso, 0.07, 0.3, 0.02, cloth, sd * 0.62, 0.84, -0.2, 0, 0, sd * 0.15); bx(torso, 0.06, 0.24, 0.02, cloth, sd * 0.5, 0.86, -0.2, 0, 0, -sd * 0.1); } // rags hanging off the cross-bar
  // crows: one on the end of the bar, one on top of the post
  const crows = [[-0.66, 1.035, -0.2, 0.4], [0, 1.755, -0.24, -0.2]].map(([x, y, z, ry]) => {
    const c = pv(torso, x, y, z); c.rotation.y = ry;
    bx(c, 0.12, 0.12, 0.22, crowM, 0, 0.07, 0); bx(c, 0.08, 0.03, 0.15, crowM, 0, 0.07, -0.17, 0.35, 0, 0);
    for (const sd of [-1, 1]) bx(c, 0.015, 0.06, 0.015, beak, sd * 0.03, 0.0, 0.02);
    const h = pv(c, 0, 0.15, 0.09);
    bx(h, 0.09, 0.09, 0.1, crowM, 0, 0.02, 0.02); bx(h, 0.03, 0.03, 0.09, beak, 0, 0.01, 0.11);
    for (const sd of [-1, 1]) keep(bx(h, 0.012, 0.014, 0.012, crowEye, sd * 0.046, 0.035, 0.04));
    const wings = [-1, 1].map((sd) => { const wp = pv(c, sd * 0.065, 0.11, 0.03); bx(wp, 0.02, 0.1, 0.2, crowM, sd * 0.01, -0.03, -0.03); return wp; });
    return { c, h, wings, ph: Math.random() * 6 };
  });
  // arms: long ragged sleeves, twig hands with long claw fingers
  const mkArm = (sd) => {
    const a = pv(torso, sd * 0.33, 0.9, 0);
    bx(a, 0.16, 0.66, 0.16, cloth, 0, -0.33, 0);
    bx(a, 0.06, 0.3, 0.02, cloth, sd * 0.05, -0.62, 0.07, 0, 0, sd * 0.12);
    const f = pv(a, 0, -0.66, 0);
    bx(f, 0.065, 0.55, 0.065, wood, 0, -0.27, 0);
    for (let k = 0; k < 3; k++) bx(f, 0.025, 0.16, 0.025, straw, (k - 1) * 0.04, -0.02, 0.05, 0.4, 0, (k - 1) * 0.4);
    for (let k = 0; k < 4; k++) bx(f, 0.025, 0.28, 0.025, wood, (k - 1.5) * 0.03, -0.66, 0.03, -0.2, 0, (k - 1.5) * 0.18);
    return { a, f };
  };
  const { a: armL, f: foreL } = mkArm(-1), { a: armR, f: foreR } = mkArm(1);
  // the scythe: held upright, the long rusty blade curling forward over its head
  const scythe = pv(foreR, 0, -0.55, 0.04);
  bx(scythe, 0.06, 2.55, 0.06, wood, 0, 0.68, 0);
  bx(scythe, 0.05, 0.05, 0.2, wood, 0, 0.0, 0.08); bx(scythe, 0.05, 0.05, 0.18, wood, 0, 0.95, 0.08); // grips
  bx(scythe, 0.09, 0.14, 0.09, rope, 0, 1.9, 0);
  let p = new THREE.Vector3(0, 1.93, 0.02), phi = -0.3;
  for (let k = 0; k < 5; k++) {
    const len = 0.34 - k * 0.025, hgt = 0.15 - k * 0.022, d = new THREE.Vector3(0, -Math.sin(phi), Math.cos(phi)), c = p.clone().addScaledVector(d, len / 2);
    bx(scythe, 0.03, hgt, len, blade, c.x, c.y, c.z, phi, 0, 0);
    const n = new THREE.Vector3(0, -Math.cos(phi), -Math.sin(phi)); // the inner (cutting) edge
    bx(scythe, 0.018, 0.022, len * 1.02, edgeM, c.x, c.y + n.y * hgt * 0.5, c.z + n.z * hgt * 0.5, phi, 0, 0);
    p.addScaledVector(d, len * 0.96); phi += 0.3;
  }
  // the head: a tight burlap sack with torn eye holes and a sewn mouth, a rope noose, a ragged hood
  const neck = pv(torso, 0, 0.98, 0.02);
  bx(neck, 0.22, 0.07, 0.22, rope, 0, 0.04, 0);
  bx(neck, 0.05, 0.36, 0.05, rope, 0.05, -0.14, 0.12, 0.1, 0, 0.1); bx(neck, 0.08, 0.08, 0.08, rope, 0.05, 0.02, 0.12);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; bx(neck, 0.025, 0.18, 0.025, straw, Math.cos(a) * 0.12, 0.0, Math.sin(a) * 0.12, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); }
  const head = pv(neck, 0, 0.07, 0);
  bx(head, 0.4, 0.56, 0.4, fronted(burlap, hface), 0, 0.28, 0);
  bx(head, 0.3, 0.06, 0.3, burlap, 0, 0.02, 0.02);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.035, 0.01, eyeMat, sd * 0.088, 0.31, 0.196)));
  for (const sd of [-1, 1]) halo(head, '#ff8a1e', 0.14, sd * 0.088, 0.31, 0.21);
  // the hood
  bx(head, 0.52, 0.08, 0.54, cloth, 0, 0.6, -0.03);
  for (const sd of [-1, 1]) bx(head, 0.06, 0.66, 0.52, cloth, sd * 0.25, 0.3, -0.04, 0, 0, -sd * 0.04);
  bx(head, 0.52, 0.7, 0.06, cloth, 0, 0.3, -0.27);
  bx(head, 0.5, 0.08, 0.14, cloth, 0, 0.58, 0.21, 0.3, 0, 0); // the brim shades its eyes
  bx(head, 0.22, 0.2, 0.24, cloth, 0, 0.72, -0.12, -0.35, 0, 0); // a ragged peak
  for (const sd of [-1, 1]) bx(head, 0.1, 0.34, 0.03, cloth, sd * 0.24, -0.12, 0.08, 0.2, 0, sd * 0.15); // tatters over its shoulders
  let ph = Math.random() * 6;
  const A = api(g, 3.2, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.2);
    ph += dt * (0.8 + sp * 1.5);
    const w = Math.sin(ph) * mv;
    // a stiff, lurching walk on the stilts
    legs.forEach(([a, b], i) => { a.rotation.x = (i ? -w : w) * 0.45; b.rotation.x = Math.max(0, i ? w : -w) * 0.25; });
    root.rotation.z = Math.sin(ph) * 0.07 * mv;
    hips.position.y = HIP + Math.abs(Math.cos(ph)) * 0.05 * mv;
    torso.rotation.x = 0.12 + mv * 0.08 + Math.sin(t * 1.1) * 0.02;
    strips.forEach(({ p }, i) => { p.rotation.x = Math.sin(t * 1.8 + i) * 0.12 + mv * 0.25 * Math.sin(ph + i); });
    armL.rotation.set(-w * 0.35 + Math.sin(t * 1.2) * 0.05, 0, 0.12); foreL.rotation.x = -0.2;
    const at = s.attack || 0;
    // the scythe, upright beside it; the attack winds up high and sweeps the blade down in front
    armR.rotation.set(-0.15 + w * 0.12, 0, -0.18); foreR.rotation.x = -0.75; scythe.rotation.set(0.85, -1.1, 0.1);
    if (at > 0) {
      const wind = at < 0.4 ? at / 0.4 : 1, sw = at < 0.4 ? 0 : (at - 0.4) / 0.6, e = sw * sw * (3 - 2 * sw);
      armR.rotation.set(-0.15 - 1.5 * wind + e * 1.6, -0.5 * e, -0.18 - 0.4 * wind + e * 0.5);
      foreR.rotation.x = -0.75 - 0.3 * wind + e * 0.5;
      scythe.rotation.set(0.85 - 0.5 * wind + e * 1.5, -1.1 + 1.1 * e, 0.1 - 0.4 * e);
      armL.rotation.x = -0.8 * wind + e * 0.4;
    }
    track(head, s, dt, 0.8, 0.3, 4);
    head.rotation.z += Math.sin(t * 0.5) * 0.12 + 0.14; // a slow, crooked tilt
    // the crows: little head jerks, and a flap when it lunges or runs
    crows.forEach((c, i) => {
      c.ph += dt;
      const jerk = Math.sin(c.ph * 2.3 + i * 2) > 0.85 ? 0.5 : 0;
      c.h.rotation.set(Math.max(0, Math.sin(c.ph * 1.1 + i)) * 0.5 - 0.1, Math.sin(c.ph * 0.7 + i) * 0.8 + jerk, 0);
      const flap = Math.max(at > 0 ? 1 : 0, mv > 0.7 ? 0.5 : 0) * Math.abs(Math.sin(c.ph * 14));
      c.wings.forEach((wp, k) => { wp.rotation.z = (k ? -1 : 1) * flap * 1.1; });
    });
  }, head);
  A.rig = { root, hips, torso, neck, head, armL, armR, foreL, foreR, scythe, crows: crows.map((c) => c.c) };
  return A;
}

export const HORROR49B_BUILDERS = { listener, whistler, harvester };
