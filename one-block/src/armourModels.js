// 🛡️ v45 armour models (kid, Issue #41: "we need better cooler designs for armours cuz its soo ugly with a villager wearing it is so goofy").
// Every tier has its own shape, not just a colour:
//   Padded    = quilted leather + stitching, cross strap, wool collar, aviator cap with brass goggles
//   Plate     = riveted iron, layered pauldrons, knee cops, knight helm with a visor slit and a comb
//   Gilded    = engraved gold with ruby gems, crimson half-cape, winged helmet with a crimson plume
//   Glimmer   = faceted crystal that softly glows, silver frame, glowing core, crystal crown + shoulder shards
//   Duskforge = obsidian with glowing ember cracks, spiked pauldrons, horned helm with burning V eyes
//   Riot      = navy tactical vest with pouches, smoked visor helmet
// One material per tier: a 8-tile pixel atlas (+ an emissive atlas for the glowing bits), so a whole worn set is merged
// into ONE mesh per body part (6 meshes for a full set). The pieces hang on the limb pivots, so they walk / swing with them.
// Fits two bodies: the player hero ('player') and villagers / guards ('villager', helmet hides the villager's hat).
// API:
//   createArmourRig(rig, fitName) → { set({ head, chest, legs, feet } tiers or null), clear() }
//   playerRig(ch) / villagerRig(v) → rig objects for buildCharacter() / buildVillager() results
//   buildArmourPiece(tier, slot) → THREE.Group of one piece on its own (icons / previews)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ───────── pixel atlas per tier ───────── */
const N = 8, TS = 16; // 8 tiles of 16 × 16
const M = 0, P = 1, D = 2, T = 3, C = 4, G = 5, X = 6, F = 7; // main, plain, dark, trim, cloth, glow, glass, fancy
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function noise(g, base, cols, r, n = 40) { R(g, 0, 0, TS, TS, base); for (let i = 0; i < n; i++) R(g, Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, cols[Math.floor(r() * cols.length)]); }
function bevel(g, light, dark, w = 1) { R(g, 0, 0, TS, w, light); R(g, 0, 0, w, TS, light); R(g, 0, TS - w, TS, w, dark); R(g, TS - w, 0, w, TS, dark); }
function rivets(g, dark, light, at = [[2, 2], [13, 2], [2, 13], [13, 13]]) { for (const [x, y] of at) { R(g, x, y, 2, 2, dark); R(g, x, y, 1, 1, light); } }
function dashH(g, y, c, x0 = 0, x1 = TS) { for (let x = x0; x < x1; x += 2) R(g, x, y, 1, 1, c); }
function dashV(g, x, c, y0 = 0, y1 = TS) { for (let y = y0; y < y1; y += 2) R(g, x, y, 1, 1, c); }
function facets(g, L, Mi, Dk, r) { /* crystal facets: each 8 × 8 quarter split on a diagonal, light / dark halves */
  for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const flip = (qx + qy) % 2, up = flip ? x + y < 8 : x > y;
    R(g, qx * 8 + x, qy * 8 + y, 1, 1, up ? (y < 3 ? L : Mi) : (x > 5 ? Dk : Mi));
  }
  for (let i = 0; i < 5; i++) R(g, Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, '#ffffff');
}
function crackPath(g, r, cols, n = 3, len = 14) {
  for (let k = 0; k < n; k++) {
    let x = Math.floor(r() * TS), y = Math.floor(r() * 4);
    for (let i = 0; i < len; i++) { R(g, x, y, 1, 1, cols[i % 3 === 0 ? 1 : 0]); x += Math.floor(r() * 3) - 1; y += r() < 0.75 ? 1 : 0; if (y >= TS || x < 0 || x >= TS) break; }
  }
}

const PAINT = {
  padded: {
    [M]: (g) => { /* quilted leather: 4 big puffs with cream stitching between */
      R(g, 0, 0, TS, TS, '#8b5a32');
      for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) { const x = cx * 8, y = cy * 8; R(g, x + 1, y + 1, 6, 2, '#a87444'); R(g, x + 1, y + 1, 2, 6, '#a87444'); R(g, x + 3, y + 3, 3, 3, '#96623a'); R(g, x + 1, y + 6, 6, 1, '#6e4526'); R(g, x + 6, y + 1, 1, 6, '#6e4526'); }
      R(g, 0, 7, TS, 2, '#5e3a20'); R(g, 7, 0, 2, TS, '#5e3a20'); R(g, 0, 0, TS, 1, '#5e3a20'); R(g, 0, 0, 1, TS, '#5e3a20');
      dashH(g, 7, '#e6c890'); dashV(g, 7, '#e6c890'); dashH(g, 0, '#e6c890', 1); dashV(g, 0, '#e6c890', 1);
    },
    [P]: (g, r) => { noise(g, '#8b5a32', ['#7c4f2c', '#9a6638'], r, 30); bevel(g, '#a46e40', '#62391f'); dashH(g, 2, '#e6c890', 1, 15); dashH(g, 13, '#e6c890', 1, 15); },
    [D]: (g, r) => { noise(g, '#4a2c18', ['#3e2414', '#553420'], r, 20); R(g, 0, 0, TS, 2, '#6a4024'); R(g, 0, 14, TS, 2, '#2e1a0e'); dashH(g, 7, '#c9a46e', 1, 15); },
    [T]: (g) => { R(g, 0, 0, TS, TS, '#d9a83a'); bevel(g, '#ffe28a', '#8a6420', 2); R(g, 5, 5, 6, 6, '#b8882a'); R(g, 6, 6, 4, 4, '#4a2c18'); },
    [C]: (g, r) => { noise(g, '#e9dcc0', ['#d6c6a4', '#fff4dc', '#cbb896'], r, 90); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#7fd8ef'); R(g, 0, 0, TS, 5, '#bff2ff'); R(g, 3, 2, 4, 2, '#ffffff'); bevel(g, '#5a4020', '#3a2a14', 2); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#7fd8ef'); R(g, 2, 2, 5, 3, '#ffffff'); },
    [F]: (g, r) => { noise(g, '#8b5a32', ['#7c4f2c', '#9a6638'], r, 30); R(g, 3, 3, 10, 10, '#a87444'); dashH(g, 3, '#e6c890', 3, 13); dashH(g, 12, '#e6c890', 3, 13); dashV(g, 3, '#e6c890', 3, 13); dashV(g, 12, '#e6c890', 3, 13); },
    glow: { [G]: 0.55, [X]: 0.4 },
  },
  plate: {
    [M]: (g) => { for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y < 5 ? '#c3cbd4' : y < 11 ? '#adb6c0' : '#98a1ab'); bevel(g, '#eef2f6', '#5e6872'); rivets(g, '#4a525c', '#e8edf2'); R(g, 5, 3, 1, 9, '#dfe5ea'); },
    [P]: (g) => { for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y < 6 ? '#c3cbd4' : '#a6afb9'); bevel(g, '#eef2f6', '#6c7680'); },
    [D]: (g, r) => { noise(g, '#4d5560', ['#444b55', '#58606b'], r, 25); bevel(g, '#6c7581', '#2e343b'); },
    [T]: (g) => { R(g, 0, 0, TS, TS, '#e2e8ee'); bevel(g, '#ffffff', '#8a949e', 2); R(g, 7, 2, 2, 12, '#ffffff'); },
    [C]: (g, r) => { noise(g, '#2f4f8f', ['#284480', '#36589c'], r, 40); R(g, 0, 13, TS, 3, '#d8c070'); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#0d1015'); R(g, 0, 0, TS, 2, '#2a3038'); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#0d1015'); },
    [F]: (g, r) => { noise(g, '#5a3a22', ['#4e321c', '#664428'], r, 20); dashH(g, 2, '#b89a6a', 1, 15); dashH(g, 13, '#b89a6a', 1, 15); R(g, 5, 5, 6, 6, '#c3cbd4'); R(g, 7, 7, 2, 2, '#5a3a22'); },
    glow: {},
  },
  gilded: {
    [M]: (g) => { /* engraved gold with scrollwork */
      for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y < 5 ? '#f5cf5a' : y < 11 ? '#e3b23c' : '#cf9c2c');
      bevel(g, '#fff2b0', '#9a6e1e');
      for (const [x, y] of [[3, 4], [4, 3], [5, 3], [6, 4], [6, 5], [5, 6], [9, 10], [10, 9], [11, 9], [12, 10], [12, 11], [11, 12], [4, 11], [5, 12], [11, 4], [10, 5]]) R(g, x, y, 1, 1, '#b07f22');
      R(g, 7, 7, 2, 2, '#fff2b0');
    },
    [P]: (g) => { for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y < 6 ? '#f5cf5a' : '#dcaa36'); bevel(g, '#fff2b0', '#9a6e1e'); },
    [D]: (g) => { R(g, 0, 0, TS, TS, '#a8761e'); bevel(g, '#d8a640', '#6e4c12'); for (let x = 2; x < TS; x += 4) R(g, x, 7, 2, 2, '#f5cf5a'); },
    [T]: (g) => { R(g, 0, 0, TS, TS, '#fff4c8'); bevel(g, '#ffffff', '#c8a860'); for (let y = 3; y < TS; y += 4) R(g, 2, y, 12, 1, '#e8d090'); },
    [C]: (g) => { R(g, 0, 0, TS, TS, '#b3203c'); for (let x = 1; x < TS; x += 4) R(g, x, 0, 1, TS, '#8e1630'); for (let x = 3; x < TS; x += 4) R(g, x, 0, 1, TS, '#cc3450'); R(g, 0, 13, TS, 3, '#e3b23c'); R(g, 0, 13, TS, 1, '#fff2b0'); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#e8203e'); R(g, 0, 0, 8, 8, '#ff5a74'); R(g, 3, 3, 3, 3, '#ffffff'); R(g, 8, 8, 8, 8, '#b0102c'); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#2a64ff'); R(g, 0, 0, 8, 8, '#6a9aff'); R(g, 3, 3, 3, 3, '#ffffff'); },
    [F]: (g) => { /* sun emblem plate */
      R(g, 0, 0, TS, TS, '#e3b23c'); bevel(g, '#fff2b0', '#9a6e1e');
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; R(g, Math.round(7.5 + Math.cos(a) * 5), Math.round(7.5 + Math.sin(a) * 5), 1, 1, '#fff2b0'); }
      R(g, 6, 6, 4, 4, '#b07f22'); R(g, 7, 7, 2, 2, '#fff2b0');
    },
    glow: { [G]: 0.6, [X]: 0.5 },
  },
  glimmer: {
    [M]: (g, r) => facets(g, '#d4fbff', '#72e2ff', '#2ca6d4', r),
    [P]: (g, r) => { facets(g, '#bff6ff', '#8aeaff', '#5ccbea', r); },
    [D]: (g, r) => facets(g, '#7fd0f0', '#2f8fc4', '#18608e', r),
    [T]: (g) => { for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y < 6 ? '#f6fbff' : '#d4e0ec'); bevel(g, '#ffffff', '#8a9cb0'); R(g, 7, 6, 2, 2, '#8af0ff'); },
    [C]: (g) => { R(g, 0, 0, TS, TS, '#eaf6ff'); bevel(g, '#ffffff', '#a8bccc'); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#a8f6ff'); R(g, 3, 3, 10, 10, '#e8fdff'); R(g, 6, 6, 4, 4, '#ffffff'); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#9ff0ff'); R(g, 2, 2, 4, 4, '#ffffff'); },
    [F]: (g, r) => { facets(g, '#d4fbff', '#72e2ff', '#2ca6d4', r); for (const [x, y] of [[7, 3], [7, 4], [7, 10], [7, 11], [3, 7], [4, 7], [10, 7], [11, 7]]) R(g, x, y, 2, 1, '#ffffff'); R(g, 6, 6, 4, 4, '#ffffff'); },
    glow: { [M]: 0.32, [P]: 0.3, [D]: 0.25, [G]: 1, [X]: 0.6, [F]: 0.4 },
  },
  duskforge: {
    [M]: (g, r) => { noise(g, '#261c2e', ['#1c1424', '#32263c', '#221828'], r, 60); bevel(g, '#45344f', '#120c18'); crackPath(g, r, ['#ff6a10', '#ffb03a'], 1, 13); R(g, 11, 4, 1, 1, '#ff7a1a'); },
    [P]: (g, r) => { noise(g, '#2a1f33', ['#1c1424', '#352840'], r, 50); bevel(g, '#45344f', '#120c18'); R(g, 4, 9, 1, 1, '#ff7a1a'); R(g, 11, 5, 1, 1, '#ff9a3a'); },
    [D]: (g, r) => { noise(g, '#17101d', ['#100a14', '#21182a'], r, 40); bevel(g, '#4a3658', '#08050a'); },
    [T]: (g) => { for (let y = 0; y < TS; y++) R(g, 0, y, TS, 1, y % 4 === 0 ? '#2a2026' : y < 8 ? '#6a5a5e' : '#4a3c42'); R(g, 0, 0, 2, TS, '#2a2026'); },
    [C]: (g, r) => { noise(g, '#ff7a1a', ['#ff9a2a', '#ffc04a', '#e85a10'], r, 60); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#ff8a1f'); R(g, 3, 3, 10, 10, '#ffc04a'); R(g, 6, 6, 4, 4, '#fff0b0'); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#ff8a1f'); },
    [F]: (g, r) => { noise(g, '#2a1f33', ['#1c1424', '#352840'], r, 50); bevel(g, '#45344f', '#120c18'); for (let i = 3; i < 13; i++) { R(g, i, i, 1, 1, '#ff7a1a'); R(g, 15 - i, i, 1, 1, '#ff7a1a'); } R(g, 7, 7, 2, 2, '#ffe080'); },
    glow: { [M]: 'cracks', [P]: 'cracks', [F]: 'cracks', [C]: 1, [G]: 1, [X]: 1 },
  },
  riot: {
    [M]: (g, r) => { noise(g, '#2b3650', ['#263048', '#313c58'], r, 40); for (let y = 3; y < TS; y += 5) { R(g, 0, y, TS, 2, '#1e263a'); for (let x = 2; x < TS; x += 5) R(g, x, y, 1, 2, '#3e4c6c'); } bevel(g, '#3e4c6c', '#141a28'); },
    [P]: (g, r) => { noise(g, '#2b3650', ['#263048', '#313c58'], r, 40); bevel(g, '#3e4c6c', '#141a28'); },
    [D]: (g, r) => { noise(g, '#15181f', ['#111318', '#1c2029'], r, 30); bevel(g, '#2c313c', '#0a0b0e'); },
    [T]: (g) => { R(g, 0, 0, TS, TS, '#c4ccd4'); R(g, 0, 0, TS, 3, '#e8eef2'); R(g, 0, 13, TS, 3, '#8a949e'); },
    [C]: (g, r) => { noise(g, '#1c2029', ['#15181f', '#232836'], r, 30); },
    [G]: (g) => { R(g, 0, 0, TS, TS, '#ff3a3a'); },
    [X]: (g) => { R(g, 0, 0, TS, TS, '#3a5a8a'); R(g, 2, 2, 6, 2, '#bcd4f0'); },
    [F]: (g, r) => { noise(g, '#2b3650', ['#263048', '#313c58'], r, 40); R(g, 4, 4, 8, 8, '#c4ccd4'); R(g, 5, 5, 6, 6, '#2b3650'); R(g, 7, 6, 2, 4, '#c4ccd4'); },
    glow: { [G]: 1 },
  },
};

const matCache = {};
function tierMats(tier) {
  if (matCache[tier]) return matCache[tier];
  const paint = PAINT[tier] || PAINT.plate;
  const mk = () => { const c = document.createElement('canvas'); c.width = TS * N; c.height = TS; return c; };
  const col = mk(), emi = mk();
  const cg = col.getContext('2d', { willReadFrequently: true }), eg = emi.getContext('2d');
  R(eg, 0, 0, TS * N, TS, '#000');
  let seed = 0; for (const ch of tier) seed = seed * 31 + ch.charCodeAt(0);
  for (let i = 0; i < N; i++) {
    const r = rng(seed + i * 977);
    cg.save(); cg.translate(i * TS, 0); cg.beginPath(); cg.rect(0, 0, TS, TS); cg.clip(); (paint[i] || paint[P])(cg, r); cg.restore();
    const gl = paint.glow?.[i];
    if (!gl) continue;
    const d = cg.getImageData(i * TS, 0, TS, TS);
    for (let k = 0; k < d.data.length; k += 4) {
      const [rr, gg, bb] = [d.data[k], d.data[k + 1], d.data[k + 2]];
      if (gl === 'cracks') { const hot = rr > 200 && gg > 90 && bb < 120; d.data[k] = hot ? rr : 0; d.data[k + 1] = hot ? gg : 0; d.data[k + 2] = hot ? bb : 0; }
      else { d.data[k] = rr * gl; d.data[k + 1] = gg * gl; d.data[k + 2] = bb * gl; }
      d.data[k + 3] = 255;
    }
    eg.putImageData(d, i * TS, 0);
  }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const solid = new THREE.MeshLambertMaterial({ map: tex(col), emissiveMap: tex(emi), emissive: 0xffffff });
  /* riot visor: see-through smoked glass (only transparent part of any set) */
  const glass = tier === 'riot' ? new THREE.MeshLambertMaterial({ map: solid.map, transparent: true, opacity: 0.55, depthWrite: false }) : solid;
  return (matCache[tier] = { solid, glass });
}

/* ───────── body fits ───────── */
// head: size + eye height (local to the head mesh centre). body: size + where its centre is inside `body` parent.
// limbs: width, bottom of the arm / leg (local to the pivot), top of the hand.
const FITS = {
  player: { hs: 0.5, eyeY: -0.03, bw: 0.5, bh: 0.72, bd: 0.26, bodyY: 0, lw: 0.24, ab: -0.68, handTop: -0.54, lb: -0.68 },
  villager: { hs: 0.48, eyeY: 0.03, bw: 0.5, bh: 0.74, bd: 0.3, bodyY: 0.95, lw: 0.225, ab: -0.62, handTop: -0.5, lb: -0.62 },
};
export function playerRig(ch) { return { head: ch.head, body: ch.body, armL: ch.armL, armR: ch.armR, legL: ch.legL, legR: ch.legR, hideWithHelmet: ch.lamp ? [ch.lamp] : [] }; }
export function villagerRig(v) {
  const hats = v.head.children.filter((o) => o.userData.hat);
  return { head: v.head, body: v.group, armL: v.armL, armR: v.armR, legL: v.legL, legR: v.legR, hideWithHelmet: hats };
}

/* ───────── shapes (one function per slot; parts = { bone, tile, w, h, d, x, y, z, rx, ry, rz }) ───────── */
function shapes(tier, slot, f) {
  const parts = [];
  const b = (bone, tile, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, glass = false) => parts.push({ bone, tile, w, h, d, x, y, z, rx, ry, rz, glass });
  const arms = (fn) => { fn('armL', -1); fn('armR', 1); };
  const legs = (fn) => { fn('legL', -1); fn('legR', 1); };
  const e = f.hs / 2, p = 0.035, S = f.hs + 2 * p, FZ = e + p, top = e + p, brow = f.eyeY + 0.075;
  const by = f.bodyY, hb = f.bh / 2, CD = f.bd + 0.07, CW = f.bw + 0.02, cBot = by - hb + 0.13, cTop = by + hb + 0.015, FCZ = CD / 2;
  const lw = f.lw;
  /* helmet bits */
  const crown = (tile, bottom = brow) => b('head', tile, S, top - bottom, S, 0, (top + bottom) / 2, 0);
  const rear = (tile, bottom, frontZ = e - 0.07) => b('head', tile, S, brow - bottom, frontZ + e + p, 0, (brow + bottom) / 2, (frontZ - e - p) / 2);
  const full = (tile) => b('head', tile, S, top + e + 0.02, S, 0, (top - e - 0.02) / 2, 0);
  /* chest bits */
  const shell = (tile) => b('body', tile, CW, cTop - cBot, CD, 0, (cTop + cBot) / 2, 0);
  const belt = (tile, h = 0.055) => b('body', tile, CW + 0.012, h, CD + 0.012, 0, cBot + h / 2 - 0.005, 0);
  const collar = (tile, w = f.bw * 0.72, h = 0.06) => b('body', tile, w, h, CD + 0.03, 0, cTop + h / 2 - 0.02, 0);
  const pauldron = (tile, s, bone, w = lw + 0.09, h = 0.13, y = -0.02) => b(bone, tile, w, h, w, s * 0.025, y, 0);
  const bracer = (tile, bone, h = 0.15) => b(bone, tile, lw + 0.04, h, lw + 0.04, 0, f.handTop + h / 2 + 0.005, 0);
  /* leg bits */
  const bootTop = f.lb + 0.21, LD = lw + 0.05;
  const thigh = (tile, s, bone) => b(bone, tile, lw + 0.035, 0.3, LD, s * 0.0175, -0.14, 0);
  const shin = (tile, s, bone) => b(bone, tile, lw + 0.03, -0.29 - bootTop + 0.01, LD - 0.005, s * 0.015, (-0.29 + bootTop) / 2, 0);
  const knee = (tile, bone, w = lw * 0.75, h = 0.1) => b(bone, tile, w, h, 0.05, 0, -0.3, LD / 2 + 0.02);
  const tasset = (tile, s, bone, h = 0.18) => b(bone, tile, 0.04, h, lw * 0.85, s * (lw / 2 + 0.045), -0.06, 0);
  /* boot bits */
  const BD = lw + 0.06;
  const boot = (tile, s, bone) => b(bone, tile, lw + 0.045, 0.21, BD, s * 0.02, f.lb + 0.105, 0.01);
  const toe = (tile, s, bone, h = 0.08) => b(bone, tile, lw + 0.045, h, 0.06, s * 0.02, f.lb + h / 2 + 0.01, BD / 2 + 0.04);
  const cuff = (tile, s, bone, h = 0.045) => b(bone, tile, lw + 0.065, h, BD + 0.02, s * 0.02, bootTop - h / 2 + 0.005, 0.01);
  const sole = (tile, s, bone) => b(bone, tile, lw + 0.05, 0.03, BD + 0.07, s * 0.02, f.lb + 0.015, 0.035);

  if (tier === 'padded') {
    if (slot === 'head') { /* aviator cap: quilted leather, ear flaps, wool brow, brass goggles, chin strap */
      crown(M, brow + 0.02); rear(P, -e + 0.05, e - 0.05);
      b('head', C, S + 0.02, 0.06, S + 0.02, 0, brow + 0.02, 0);
      b('head', D, 0.04, 0.03, S + 0.01, 0, top + 0.012, 0);
      for (const s of [-1, 1]) { b('head', T, 0.15, 0.12, 0.04, s * 0.1, brow + 0.1, FZ + 0.025); b('head', G, 0.1, 0.075, 0.03, s * 0.1, brow + 0.1, FZ + 0.05); }
      b('head', D, 0.06, 0.03, 0.03, 0, brow + 0.1, FZ + 0.03);
      for (const s of [-1, 1]) b('head', D, 0.03, 0.12, 0.05, s * (e + p - 0.005), -e + 0.03, e - 0.08);
      b('head', D, f.hs * 0.62, 0.03, 0.03, 0, -e + 0.0, FZ - 0.03);
    }
    if (slot === 'chest') { /* quilted jacket, wool collar, cross strap with buckle, belt with pouch, leather shoulder pads */
      shell(M); collar(C, f.bw * 0.86, 0.08); belt(D);
      b('body', D, 0.065, (cTop - cBot) * 1.08, 0.02, 0, (cTop + cBot) / 2, FCZ + 0.01, 0, 0, 0.62);
      b('body', D, 0.065, (cTop - cBot) * 1.08, 0.02, 0, (cTop + cBot) / 2, -FCZ - 0.01, 0, 0, -0.62);
      b('body', T, 0.08, 0.08, 0.03, 0, (cTop + cBot) / 2, FCZ + 0.02);
      b('body', F, 0.12, 0.1, 0.06, f.bw * 0.27, cBot + 0.0, FCZ + 0.02);
      b('body', T, 0.06, 0.05, 0.05, 0, cBot + 0.022, FCZ + 0.015);
      arms((bone, s) => { pauldron(P, s, bone, lw + 0.07, 0.12); b(bone, D, lw + 0.075, 0.03, lw + 0.075, s * 0.025, -0.09, 0); bracer(D, bone, 0.12); });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(M, s, bone); shin(P, s, bone); knee(D, bone, lw * 0.8, 0.11); b(bone, T, 0.05, 0.04, 0.02, 0, -0.3, LD / 2 + 0.05); });
    if (slot === 'feet') legs((bone, s) => { boot(P, s, bone); toe(D, s, bone); cuff(C, s, bone, 0.06); sole(D, s, bone); b(bone, D, lw + 0.05, 0.025, BD + 0.005, s * 0.02, f.lb + 0.12, 0.01); });
  }

  if (tier === 'plate') {
    if (slot === 'head') { /* knight great helm: visor with eye slit, breathing holes, comb, hinge rivets, back lip */
      full(M);
      b('head', P, S - 0.03, f.hs * 0.56, 0.04, 0, f.eyeY - 0.06, FZ + 0.015);
      b('head', G, f.hs * 0.74, 0.045, 0.02, 0, f.eyeY + 0.01, FZ + 0.04);
      b('head', T, 0.035, f.hs * 0.5, 0.02, 0, f.eyeY - 0.08, FZ + 0.04);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b('head', G, 0.025, 0.025, 0.01, s * (0.07 + i * 0.045), f.eyeY - 0.13, FZ + 0.038);
      b('head', T, 0.05, 0.07, S + 0.02, 0, top + 0.03, 0);
      for (const s of [-1, 1]) b('head', D, 0.03, 0.07, 0.07, s * (e + p + 0.012), f.eyeY + 0.01, 0.04);
      b('head', D, S + 0.02, 0.05, 0.05, 0, -e - 0.01, -e - p + 0.01);
    }
    if (slot === 'chest') { /* riveted breastplate, centre ridge, gorget, faulds, 2-layer pauldrons, steel bracers */
      shell(M); collar(D, f.bw * 0.74, 0.07); belt(F, 0.05);
      b('body', T, 0.04, (cTop - cBot) * 0.8, 0.02, 0, (cTop + cBot) / 2 + 0.02, FCZ + 0.01);
      b('body', P, CW + 0.02, 0.06, CD + 0.02, 0, cBot - 0.03, 0);
      arms((bone, s) => { pauldron(M, s, bone, lw + 0.1, 0.13, -0.01); pauldron(P, s, bone, lw + 0.075, 0.08, -0.11); b(bone, T, lw + 0.105, 0.025, lw + 0.105, s * 0.025, 0.06, 0); b(bone, P, lw + 0.035, 0.16, lw + 0.035, 0, -0.24, 0); b(bone, D, lw * 0.7, 0.07, 0.05, 0, -0.34, -(lw / 2 + 0.03)); bracer(P, bone); });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(M, s, bone); shin(P, s, bone); knee(D, bone, lw * 0.8, 0.12); b(bone, T, lw * 0.4, 0.05, 0.02, 0, -0.3, LD / 2 + 0.05); tasset(P, s, bone); });
    if (slot === 'feet') legs((bone, s) => { boot(P, s, bone); toe(M, s, bone, 0.09); b(bone, D, lw + 0.06, 0.025, BD + 0.01, s * 0.02, f.lb + 0.1, 0.01); cuff(T, s, bone, 0.035); sole(D, s, bone); });
  }

  if (tier === 'gilded') {
    if (slot === 'head') { /* winged open-face helm: brow band + ruby, nose guard, cheek plates, crimson plume crest */
      crown(M); rear(P, -e + 0.03, e - 0.06);
      b('head', D, S + 0.02, 0.06, S + 0.02, 0, brow + 0.005, 0);
      b('head', G, 0.08, 0.08, 0.03, 0, brow + 0.02, FZ + 0.02, 0, 0, Math.PI / 4);
      b('head', D, 0.05, 0.15, 0.03, 0, f.eyeY - 0.03, FZ + 0.005);
      for (const s of [-1, 1]) b('head', P, 0.05, 0.2, 0.12, s * (e + p - 0.02), f.eyeY - 0.1, e - 0.035);
      for (const s of [-1, 1]) { const x = s * (e + p + 0.02); [0.28, 0.22, 0.15].forEach((L, i) => b('head', T, 0.03, 0.055, L, x + s * i * 0.005, brow + 0.06 + i * 0.06, -0.05 - i * 0.02, 0.55 + i * 0.12, 0, 0)); b('head', D, 0.045, 0.08, 0.08, x - s * 0.005, brow + 0.04, 0.03); }
      b('head', D, 0.09, 0.05, 0.09, 0, top + 0.02, e * 0.55);
      b('head', C, 0.08, 0.12, f.hs * 0.9, 0, top + 0.08, -0.02);
      b('head', C, 0.075, 0.11, 0.12, 0, top + 0.02, -e - 0.06, 0.5, 0, 0);
      b('head', C, 0.07, 0.14, 0.08, 0, top - 0.09, -e - 0.12, 0.25, 0, 0);
    }
    if (slot === 'chest') { /* engraved breastplate, sun emblem + ruby, gold trim, crimson half-cape, big layered pauldrons with sapphires */
      shell(M); collar(D, f.bw * 0.8, 0.07); belt(D, 0.06);
      b('body', F, 0.2, 0.2, 0.02, 0, by + hb * 0.25, FCZ + 0.008, 0, 0, Math.PI / 4);
      b('body', G, 0.09, 0.09, 0.03, 0, by + hb * 0.25, FCZ + 0.02, 0, 0, Math.PI / 4);
      b('body', C, f.bw * 0.92, cTop - cBot + 0.05, 0.03, 0, (cTop + cBot) / 2 - 0.03, -FCZ - 0.02);
      for (const s of [-1, 1]) b('body', D, 0.06, 0.06, 0.04, s * f.bw * 0.4, cTop - 0.03, -FCZ - 0.02);
      b('body', T, 0.05, 0.05, 0.03, 0, cBot + 0.025, FCZ + 0.015);
      arms((bone, s) => {
        pauldron(M, s, bone, lw + 0.12, 0.14, 0.0); pauldron(P, s, bone, lw + 0.095, 0.08, -0.1); pauldron(P, s, bone, lw + 0.07, 0.06, -0.165);
        b(bone, P, lw + 0.035, 0.14, lw + 0.035, 0, -0.27, 0); b(bone, D, lw * 0.7, 0.07, 0.05, 0, -0.36, -(lw / 2 + 0.03));
        b(bone, D, lw + 0.125, 0.03, lw + 0.125, s * 0.025, 0.075, 0);
        b(bone, X, 0.03, 0.07, 0.07, s * (lw / 2 + 0.09), -0.0, 0, 0, 0, 0);
        bracer(P, bone); b(bone, D, lw + 0.05, 0.03, lw + 0.05, 0, f.handTop + 0.15, 0);
      });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(M, s, bone); shin(P, s, bone); knee(D, bone, lw * 0.85, 0.12); b(bone, G, 0.05, 0.05, 0.02, 0, -0.3, LD / 2 + 0.05, 0, 0, Math.PI / 4); tasset(M, s, bone, 0.2); });
    if (slot === 'feet') legs((bone, s) => { boot(P, s, bone); toe(M, s, bone); cuff(D, s, bone, 0.05); sole(D, s, bone); b(bone, T, 0.025, 0.05, 0.12, s * (lw / 2 + 0.055), bootTop - 0.06, -0.04, 0.6, 0, 0); b(bone, T, 0.025, 0.04, 0.08, s * (lw / 2 + 0.055), bootTop - 0.1, -0.03, 0.4, 0, 0); });
  }

  if (tier === 'glimmer') {
    if (slot === 'head') { /* crystal crown helm: silver frame, ring of crystal shards, glowing brow gem, cheek crystals */
      crown(P); rear(M, -e + 0.03, e - 0.06);
      b('head', T, S + 0.02, 0.05, S + 0.02, 0, brow + 0.0, 0);
      b('head', G, 0.08, 0.08, 0.03, 0, brow + 0.02, FZ + 0.02, 0, 0, Math.PI / 4);
      const shard = (x, z, h, lean) => { b('head', M, 0.075, h, 0.075, x, top + h / 2 - 0.02, z, lean[0], Math.PI / 4, lean[1]); b('head', X, 0.04, h * 0.35, 0.04, x - lean[1] * h * 0.5, top + h - 0.03, z + lean[0] * h * 0.5, lean[0], Math.PI / 4, lean[1]); };
      shard(0, e * 0.7, 0.2, [0.15, 0]);
      for (const s of [-1, 1]) { shard(s * e * 0.6, e * 0.55, 0.15, [0.15, -s * 0.2]); shard(s * e * 0.85, -0.02, 0.12, [0, -s * 0.3]); shard(s * e * 0.55, -e * 0.7, 0.1, [-0.2, -s * 0.2]); }
      for (const s of [-1, 1]) b('head', M, 0.05, 0.12, 0.1, s * (e + p - 0.01), f.eyeY - 0.12, e - 0.04, 0, 0, s * 0.2);
    }
    if (slot === 'chest') { /* faceted crystal plate, silver frame, glowing core, shoulder crystal shards */
      shell(M); collar(T, f.bw * 0.76, 0.06); belt(T, 0.05);
      b('body', T, 0.18, 0.18, 0.02, 0, by + hb * 0.25, FCZ + 0.008, 0, 0, Math.PI / 4);
      b('body', G, 0.11, 0.11, 0.035, 0, by + hb * 0.25, FCZ + 0.02, 0, 0, Math.PI / 4);
      for (const s of [-1, 1]) b('body', T, 0.03, cTop - cBot - 0.06, 0.02, s * f.bw * 0.33, (cTop + cBot) / 2, FCZ + 0.008);
      arms((bone, s) => {
        pauldron(T, s, bone, lw + 0.09, 0.1, -0.01); pauldron(M, s, bone, lw + 0.07, 0.08, -0.1); b(bone, P, lw + 0.03, 0.14, lw + 0.03, 0, -0.24, 0);
        b(bone, M, 0.07, 0.17, 0.07, s * 0.09, 0.1, 0.03, 0.1, Math.PI / 4, -s * 0.45); b(bone, X, 0.05, 0.12, 0.05, s * 0.06, 0.09, -0.06, -0.15, Math.PI / 4, -s * 0.25);
        bracer(M, bone); b(bone, T, lw + 0.05, 0.03, lw + 0.05, 0, f.handTop + 0.15, 0);
      });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(M, s, bone); shin(D, s, bone); knee(T, bone, lw * 0.8, 0.11); b(bone, G, 0.05, 0.05, 0.02, 0, -0.3, LD / 2 + 0.05, 0, 0, Math.PI / 4); b(bone, T, 0.03, 0.3, 0.03, s * (lw / 2 + 0.03), -0.14, LD / 2 - 0.01); });
    if (slot === 'feet') legs((bone, s) => { boot(M, s, bone); toe(D, s, bone); cuff(T, s, bone, 0.04); sole(T, s, bone); b(bone, G, 0.03, 0.06, 0.06, s * (lw / 2 + 0.04), f.lb + 0.12, 0.01, 0, 0, 0); });
  }

  if (tier === 'duskforge') {
    if (slot === 'head') { /* horned obsidian helm: face plate, burning V eyes, ember grille, crest spikes, curved horns with glowing tips */
      full(M);
      b('head', D, S - 0.02, f.hs * 0.72, 0.04, 0, f.eyeY - 0.04, FZ + 0.015);
      for (const s of [-1, 1]) b('head', G, 0.12, 0.04, 0.02, s * 0.085, f.eyeY + 0.01, FZ + 0.04, 0, 0, s * 0.3);
      for (const x of [-0.06, 0, 0.06]) b('head', C, 0.025, 0.08, 0.015, x, f.eyeY - 0.14, FZ + 0.04);
      [0.06, 0.1, 0.06].forEach((h, i) => b('head', D, 0.05, h, 0.05, 0, top + h / 2 - 0.01, 0.12 - i * 0.14, 0, Math.PI / 4, 0));
      for (const s of [-1, 1]) {
        const x0 = s * (e + p);
        b('head', T, 0.12, 0.12, 0.12, x0 + s * 0.035, brow + 0.07, 0.0, 0, 0, -s * 0.3);
        b('head', T, 0.1, 0.14, 0.1, x0 + s * 0.11, brow + 0.15, 0.01, 0, 0, -s * 0.75);
        b('head', T, 0.08, 0.13, 0.08, x0 + s * 0.17, brow + 0.25, 0.03, 0.15, 0, -s * 0.2);
        b('head', G, 0.045, 0.09, 0.045, x0 + s * 0.15, brow + 0.34, 0.05, 0.25, 0, s * 0.3);
      }
    }
    if (slot === 'chest') { /* cracked obsidian plate, ember core, collar spikes, spiked pauldrons, ember belt buckle */
      shell(M); collar(D, f.bw * 0.8, 0.07); belt(D, 0.06);
      b('body', F, 0.2, 0.2, 0.02, 0, by + hb * 0.25, FCZ + 0.008, 0, 0, Math.PI / 4);
      b('body', G, 0.09, 0.09, 0.035, 0, by + hb * 0.25, FCZ + 0.02, 0, 0, Math.PI / 4);
      b('body', G, 0.07, 0.045, 0.03, 0, cBot + 0.025, FCZ + 0.015);
      for (const s of [-1, 0, 1]) b('body', D, 0.05, 0.1, 0.05, s * 0.11, cTop + 0.04, -FCZ + 0.04, -0.2, Math.PI / 4, -s * 0.3);
      arms((bone, s) => {
        pauldron(M, s, bone, lw + 0.11, 0.14, -0.005); pauldron(D, s, bone, lw + 0.085, 0.08, -0.11); b(bone, P, lw + 0.035, 0.16, lw + 0.035, 0, -0.25, 0); b(bone, D, 0.04, 0.09, 0.04, 0, -0.34, -(lw / 2 + 0.04), -0.5, Math.PI / 4, 0);
        b(bone, D, 0.06, 0.16, 0.06, s * 0.08, 0.13, 0.04, 0, Math.PI / 4, -s * 0.5); b(bone, C, 0.03, 0.05, 0.03, s * 0.13, 0.21, 0.04, 0, Math.PI / 4, -s * 0.5);
        b(bone, D, 0.05, 0.12, 0.05, s * 0.06, 0.11, -0.07, 0, Math.PI / 4, -s * 0.35);
        bracer(M, bone); b(bone, D, 0.04, 0.1, 0.04, s * (lw / 2 + 0.04), f.handTop + 0.09, 0, 0, Math.PI / 4, -s * 0.8);
      });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(M, s, bone); shin(P, s, bone); knee(D, bone, lw * 0.8, 0.12); b(bone, D, 0.045, 0.045, 0.1, 0, -0.3, LD / 2 + 0.07, 0, 0, Math.PI / 4); b(bone, C, 0.04, 0.03, 0.02, 0, -0.26, LD / 2 + 0.05); tasset(F, s, bone, 0.2); });
    if (slot === 'feet') legs((bone, s) => { boot(M, s, bone); toe(D, s, bone); cuff(D, s, bone, 0.05); sole(D, s, bone); b(bone, C, lw + 0.05, 0.02, 0.02, s * 0.02, f.lb + 0.09, BD / 2 + 0.075); b(bone, D, 0.04, 0.04, 0.09, s * 0.02, f.lb + 0.08, -BD / 2 - 0.03, -0.4, 0, Math.PI / 4); });
  }

  if (tier === 'riot') {
    if (slot === 'head') { /* tactical helmet: shell, smoked visor, ear guards, top rail */
      crown(P, brow + 0.02); rear(M, -e + 0.04, e - 0.04);
      b('head', D, S + 0.015, 0.04, S + 0.015, 0, brow + 0.02, 0);
      b('head', X, S + 0.01, f.hs * 0.6, 0.025, 0, f.eyeY - 0.06, FZ + 0.025, 0, 0, 0, true);
      for (const s of [-1, 1]) b('head', D, 0.05, 0.16, 0.16, s * (e + p + 0.02), f.eyeY - 0.03, 0.0);
      b('head', D, 0.06, 0.03, f.hs * 0.9, 0, top + 0.012, 0);
      b('head', G, 0.03, 0.02, 0.02, 0.12, top + 0.01, -e);
    }
    if (slot === 'chest') {
      shell(M); collar(D, f.bw * 0.86, 0.07); belt(D, 0.05);
      for (const x of [-0.15, 0, 0.15]) b('body', C, 0.11, 0.12, 0.05, x, cBot + 0.1, FCZ + 0.02);
      b('body', T, CW + 0.005, 0.03, CD + 0.005, 0, by + hb * 0.25, 0);
      b('body', F, 0.12, 0.12, 0.02, -f.bw * 0.24, by + hb * 0.5, FCZ + 0.008);
      arms((bone, s) => { pauldron(D, s, bone, lw + 0.08, 0.14); bracer(D, bone); });
    }
    if (slot === 'legs') legs((bone, s) => { thigh(P, s, bone); shin(P, s, bone); knee(D, bone, lw * 0.85, 0.13); b(bone, C, 0.03, 0.12, 0.1, s * (lw / 2 + 0.03), -0.14, 0.0); });
    if (slot === 'feet') legs((bone, s) => { boot(D, s, bone); toe(D, s, bone); cuff(D, s, bone); sole(C, s, bone); for (let i = 0; i < 3; i++) b(bone, T, lw * 0.5, 0.015, 0.01, s * 0.02, f.lb + 0.07 + i * 0.045, BD / 2 + 0.015); });
  }
  return parts;
}

/* ───────── baking: parts → one merged geometry per (bone, solid/glass) ───────── */
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1);
const boxCache = new Map();
function partGeo(pt) {
  const key = pt.w.toFixed(3) + ',' + pt.h.toFixed(3) + ',' + pt.d.toFixed(3) + ',' + pt.tile;
  let base = boxCache.get(key);
  if (!base) {
    base = new THREE.BoxGeometry(pt.w, pt.h, pt.d);
    const uv = base.attributes.uv, inset = 0.5 / (TS * N);
    for (let i = 0; i < uv.count; i++) uv.setX(i, (pt.tile + uv.getX(i)) / N + (uv.getX(i) ? -inset : inset));
    boxCache.set(key, base);
  }
  const g = base.clone();
  tmpM.compose(tmpV.set(pt.x, pt.y, pt.z), tmpQ.setFromEuler(tmpE.set(pt.rx, pt.ry, pt.rz)), tmpS);
  g.applyMatrix4(tmpM);
  return g;
}
const bakedCache = new Map();
function baked(fitName, tiers) {
  const key = fitName + '|' + ['head', 'chest', 'legs', 'feet'].map((s) => tiers[s] || '-').join(',');
  if (bakedCache.has(key)) return bakedCache.get(key);
  const f = FITS[fitName] || FITS.player;
  const byBone = new Map(); /* bone|tier|glass → geos */
  for (const slot of ['head', 'chest', 'legs', 'feet']) {
    const tier = tiers[slot];
    if (!tier || !PAINT[tier]) continue;
    for (const pt of shapes(tier, slot, f)) {
      const k = pt.bone + '|' + tier + '|' + (pt.glass ? 1 : 0);
      if (!byBone.has(k)) byBone.set(k, []);
      byBone.get(k).push(partGeo(pt));
    }
  }
  const out = [];
  for (const [k, geos] of byBone) {
    const [bone, tier, glass] = k.split('|');
    const geo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere();
    out.push({ bone, geo, mat: glass === '1' ? tierMats(tier).glass : tierMats(tier).solid });
  }
  bakedCache.set(key, out);
  return out;
}

export function createArmourRig(rig, fitName = 'player') {
  let worn = [];
  const api = {
    /* tiers = { head, chest, legs, feet } → tier name or null */
    set(tiers = {}) {
      api.clear();
      for (const { bone, geo, mat } of baked(fitName, tiers)) {
        const parent = rig[bone];
        if (!parent) continue;
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.userData.armour = true;
        parent.add(m);
        worn.push(m);
      }
      for (const o of rig.hideWithHelmet || []) o.visible = !tiers.head;
    },
    clear() { for (const m of worn) m.removeFromParent(); worn = []; for (const o of rig.hideWithHelmet || []) o.visible = true; },
  };
  return api;
}

/* one piece on its own, laid out like on the player body (icons / previews). icon = true: chest without the bracers,
   one boot instead of two, so the little picture reads clearly */
export function buildArmourPiece(tier, slot, icon = false) {
  const g = new THREE.Group();
  const at = { head: [0, 1.55, 0], body: [0, 0, 0], armL: [-0.37, 1.34, 0], armR: [0.37, 1.34, 0], legL: [-0.125, 0.66, 0], legR: [0.125, 0.66, 0] };
  const byBone = new Map();
  for (const pt of shapes(tier, slot, { ...FITS.player, bodyY: 1.0 })) {
    if (icon && slot === 'chest' && pt.bone.startsWith('arm') && pt.y < -0.2) continue;
    if (icon && slot === 'feet' && pt.bone === 'legL') continue;
    const k = pt.bone + '|' + (pt.glass ? 1 : 0);
    if (!byBone.has(k)) byBone.set(k, []);
    byBone.get(k).push(partGeo(pt));
  }
  for (const [k, geos] of byBone) {
    const [bone, glass] = k.split('|');
    const m = new THREE.Mesh(mergeGeometries(geos, false), glass === '1' ? tierMats(tier).glass : tierMats(tier).solid);
    m.position.set(...at[bone]);
    g.add(m);
  }
  return g;
}
export const ARMOUR_TIERS = Object.keys(PAINT);

/* 🎒 inventory icons drawn from the real 3D pieces (like the gun icons). ids = armour item ids, itemsById = ITEMS.
   Returns { id: dataURL }. Uses the given renderer with its own render target, then puts everything back. */
export function renderArmourIcons(renderer, ids, itemsById) {
  const S = 64, RS = 128;
  const rt = new THREE.WebGLRenderTarget(RS, RS, { colorSpace: THREE.SRGBColorSpace });
  const scn = new THREE.Scene();
  scn.add(new THREE.HemisphereLight(0xffffff, 0x3a4050, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(2, 3, 4); scn.add(d);
  const r2 = new THREE.DirectionalLight(0xbfd4ff, 0.8); r2.position.set(-3, 1, -2); scn.add(r2);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 50);
  const buf = new Uint8Array(RS * RS * 4), out = {};
  const xr = renderer.xr.enabled, prevT = renderer.getRenderTarget(), prevA = renderer.getClearAlpha(), prevC = renderer.getClearColor(new THREE.Color());
  renderer.xr.enabled = false;
  const box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
  for (const id of ids) {
    const it = itemsById[id];
    if (!it?.armour || !PAINT[it.armour]) continue;
    const g = buildArmourPiece(it.armour, it.slot, true);
    g.rotation.y = it.slot === 'feet' ? -0.9 : it.slot === 'head' ? 0.55 : 0.4;
    g.rotation.x = it.slot === 'head' ? 0.12 : it.slot === 'feet' ? 0.15 : 0.05;
    g.updateMatrixWorld(true);
    box.setFromObject(g); box.getSize(size); box.getCenter(c);
    const rad = Math.max(size.x * 0.55, size.y * 0.55, size.z * 0.35);
    const dist = rad / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.set(c.x, c.y, c.z + dist); cam.lookAt(c); cam.updateProjectionMatrix();
    scn.add(g);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scn, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, RS, RS, buf);
    scn.remove(g);
    g.traverse((o) => o.geometry?.dispose());
    const big = document.createElement('canvas'); big.width = big.height = RS;
    const bx = big.getContext('2d'), img = bx.createImageData(RS, RS);
    for (let y = 0; y < RS; y++) img.data.set(buf.subarray((RS - 1 - y) * RS * 4, (RS - y) * RS * 4), y * RS * 4);
    bx.putImageData(img, 0, 0);
    /* dark outline so it reads on any slot colour */
    const sil = document.createElement('canvas'); sil.width = sil.height = RS;
    const sx = sil.getContext('2d'); sx.drawImage(big, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#0b0910'; sx.fillRect(0, 0, RS, RS);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = true;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) x.drawImage(sil, 2 + dx, 2 + dy, S - 4, S - 4);
    x.drawImage(big, 2, 2, S - 4, S - 4);
    out[id] = cv.toDataURL('image/png');
  }
  renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA); renderer.xr.enabled = xr;
  rt.dispose();
  return out;
}
