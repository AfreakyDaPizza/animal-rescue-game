// 😱 v28: 4 new monsters (the kid's names, our OWN designs). Same art kit as horrorModels.js (v15):
// 32 px canvas textures, glowing eyes + halo, faint night self-glow, static parts merged per material (bake),
// heads that track you (s.lookYaw / s.lookPitch). Lights glow and fade SOFTLY — nothing strobes or flashes.
// Each builder returns { group, height, radius, eyes, head, setEyeColor, update(dt, s) }.
// Extra update inputs (monsters.js): s.sniff (Christmas Hound nose down), s.stomp 0..1 / s.throwing 0..1 / s.grab 0..1
// (Santa Krampus), s.inflate 0..1 (Blood Expander), s.storm 0..1 (Death Globe, how close you are).
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, stitch } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ───────── painters ─────────
function streaks(g, s, cols, n, r, maxLen = 10) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 2 + Math.floor(r() * maxLen)); } }
// a knitted look: little V stitches in rows
function knit(g, s, base, dark) { for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) { g.fillStyle = base[(x + y) % base.length]; g.fillRect(x, y, 2, 2); g.fillStyle = dark; g.fillRect(x + ((y >> 1) % 2), y + 1, 1, 1); } }

const P = {
  // 🐕 Christmas Hound: gaunt grey-black fur with ribs, a torn red knitted sweater, green zig-zags + white snowflakes
  houndFur: () => mat('h28houndFur', 32, (g, s, r) => { fill(g, s, ['#3c3c44', '#34343c', '#44444c', '#2e2e36'], r, 2); streaks(g, s, ['#50505a', '#202026'], 22, r, 6); for (let y = 6; y < 30; y += 5) { g.fillStyle = '#5a5a64'; g.fillRect(4, y, 24, 1); g.fillStyle = '#18181e'; g.fillRect(4, y + 1, 24, 1); } }, { glowAmt: 0.14 }),
  houndHead: () => mat('h28houndHead', 32, (g, s, r) => { fill(g, s, ['#3c3c44', '#34343c', '#44444c'], r, 2); streaks(g, s, ['#50505a', '#202026'], 14, r, 5); dots(g, s, ['#60606a'], 8, r, 1, 1); }, { glowAmt: 0.14 }),
  muzzle: () => mat('h28muzzle', 16, (g, s, r) => { fill(g, s, ['#6a6a72', '#5e5e66', '#74747c'], r); dots(g, s, ['#3a3a42'], 6, r, 1, 1); for (let x = 1; x < s; x += 3) { g.fillStyle = '#2a2a30'; g.fillRect(x, s - 3, 1, 1); } }, { glowAmt: 0.18 }),
  sweater: () => mat('h28sweater', 32, (g, s, r) => {
    knit(g, s, ['#a01c22', '#b02228', '#8e161c'], '#6a0e12');
    for (let x = 0; x < s; x++) { const y = 5 + (Math.floor(x / 2) % 2); g.fillStyle = '#1e6a34'; g.fillRect(x, y, 1, 2); g.fillRect(x, y + 20, 1, 2); } // green zig-zag rows
    for (const [cx, cy] of [[6, 14], [16, 14], [26, 14]]) { g.fillStyle = '#ece6d8'; g.fillRect(cx, cy - 3, 1, 7); g.fillRect(cx - 3, cy, 7, 1); g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 2, cy - 2, 1, 1); g.fillRect(cx - 2, cy + 2, 1, 1); g.fillRect(cx + 2, cy + 2, 1, 1); } // snowflakes
    for (let i = 0; i < 5; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 28), w = 2 + Math.floor(r() * 3); g.clearRect(x, y, w, w); g.fillStyle = '#4a0a0e'; g.fillRect(x - 1, y + w, w + 2, 1); } // moth-eaten holes
    for (let x = 0; x < s; x += 2) { const l = Math.floor(r() * 5); g.clearRect(x, s - l, 2, l); } // frayed hem
  }, { glowAmt: 0.16, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  cuff: () => mat('h28cuff', 16, (g, s, r) => { knit(g, s, ['#1e6a34', '#24783c', '#185a2c'], '#0e3a1c'); }, { glowAmt: 0.14 }),
  houndTooth: () => mat('h28houndTooth', 16, (g, s, r) => { fill(g, s, ['#e6e0cc', '#d8d0ba'], r); g.fillStyle = '#a89a7a'; g.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.3 }),
  wire: () => glowM('h28wire', '#173a22'),
  goldBell: () => mat('h28goldBell', 16, (g, s, r) => { fill(g, s, ['#c8a040', '#d8b050', '#b08a30'], r); g.fillStyle = '#6a4a14'; g.fillRect(0, 10, s, 1); g.fillRect(7, 11, 2, 4); }, { glowAmt: 0.3 }),
  // 🎅 Santa Krampus: a ragged red coat with dirty fur trim, black goat fur, curled horns, burlap sack, rusty chains
  coat: () => mat('h28coat', 32, (g, s, r) => { fill(g, s, ['#7a1418', '#6a1014', '#86181c', '#5e0e12'], r, 2); streaks(g, s, ['#4a0a0c', '#9a2024'], 16, r, 12); dots(g, s, ['#3a0808'], 12, r, 2, 1); for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 26); g.fillStyle = '#5a3a2a'; g.fillRect(x, y, 5, 4); stitch(g, x - 1, y - 1, x + 6, y - 1, '#c8b890'); } }, { glowAmt: 0.13 }),
  coatRag: () => mat('h28coatRag', 32, (g, s, r) => { fill(g, s, ['#7a1418', '#6a1014', '#86181c'], r, 2); streaks(g, s, ['#4a0a0c'], 12, r, 12); for (let x = 0; x < s; x += 3) { const l = 2 + Math.floor(r() * 10); g.clearRect(x, s - l, 3, l); } for (let i = 0; i < 4; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * 20), 2, 3); }, { glowAmt: 0.12, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  furTrim: () => mat('h28furTrim', 16, (g, s, r) => { fill(g, s, ['#d6d0c2', '#c8c0b0', '#e2ddd0', '#b8b0a0'], r); dots(g, s, ['#8a8272', '#9a9282'], 14, r, 1, 2); }, { glowAmt: 0.26 }),
  goatFur: () => mat('h28goatFur', 32, (g, s, r) => { fill(g, s, ['#1c1814', '#221c18', '#16120e', '#2a2420'], r, 2); streaks(g, s, ['#3a322a', '#0e0c0a'], 26, r, 9); }, { glowAmt: 0.1 }),
  krampFace: () => mat('h28krampFace', 32, (g, s, r) => {
    fill(g, s, ['#2a201a', '#221a14', '#30261e'], r, 2);
    g.fillStyle = '#120c08'; g.fillRect(4, 7, 24, 2); // a heavy brow
    for (const cx of [9, 23]) { g.fillStyle = '#0a0604'; g.fillRect(cx - 4, 9, 8, 5); } // deep-set eye sockets
    // the long grin (no tongue): a wide dark mouth, pointy pale teeth top and bottom
    g.fillStyle = '#0c0604'; g.fillRect(3, 21, 26, 4);
    for (let x = 4; x < 28; x += 3) { g.fillStyle = '#e4dcc4'; g.fillRect(x, 21, 2, 2); g.fillRect(x + 1, 23, 2, 2); }
    g.fillStyle = '#3a2a20'; g.fillRect(14, 14, 4, 5); // snout
  }, { glowAmt: 0.15 }),
  beard: () => mat('h28beard', 16, (g, s, r) => { fill(g, s, ['#d8d2c4', '#c6bfae', '#e6e0d4'], r); for (let x = 0; x < s; x += 2) { g.fillStyle = '#9a9282'; g.fillRect(x, 0, 1, s); } for (let x = 0; x < s; x += 2) { const l = Math.floor(r() * 6); g.clearRect(x, s - l, 2, l); } }, { glowAmt: 0.24, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  hat: () => mat('h28hat', 16, (g, s, r) => { fill(g, s, ['#8a161a', '#7a1216', '#961c20'], r); dots(g, s, ['#4a0a0c'], 8, r, 2, 1); g.clearRect(3, 4, 2, 2); }, { glowAmt: 0.14 }),
  horn: () => mat('h28horn', 16, (g, s, r) => { fill(g, s, ['#9a8a68', '#8a7a5a', '#a89874'], r); for (let y = 0; y < s; y += 2) { g.fillStyle = '#4e4230'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.22 }),
  sack: () => mat('h28sack', 32, (g, s, r) => { fill(g, s, ['#6e5634', '#7a6040', '#625030', '#866a46'], r, 2); for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(40,28,14,0.45)'; g.fillRect(0, y, s, 1); } for (let x = 0; x < s; x += 3) { g.fillStyle = 'rgba(40,28,14,0.3)'; g.fillRect(x, 0, 1, s); } for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 24), y = Math.floor(r() * 24); g.fillStyle = '#4a3a22'; g.fillRect(x, y, 6, 5); stitch(g, x, y - 1, x + 6, y - 1, '#c8b890'); } }, { glowAmt: 0.12 }),
  rope: () => mat('h28rope', 16, (g, s, r) => { fill(g, s, ['#a88a56', '#987a48'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#6a5430'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.16 }),
  chain: () => mat('h28chain', 16, (g, s, r) => { fill(g, s, ['#3a3430', '#2a2622'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = '#7a6a5a'; g.fillRect(4, y, 8, 1); g.fillRect(4, y + 2, 1, 2); g.fillRect(11, y + 2, 1, 2); } dots(g, s, ['#8a4a22'], 6, r, 1, 1); }, { glowAmt: 0.14 }),
  claw: () => mat('h28claw', 16, (g, s, r) => { fill(g, s, ['#1a1410', '#120e0a'], r); g.fillStyle = '#4a3c30'; g.fillRect(0, 0, 2, s); }, { glowAmt: 0.2 }),
  hoof: () => mat('h28hoof', 16, (g, s, r) => { fill(g, s, ['#141010', '#1c1616'], r); g.fillStyle = '#3a3030'; g.fillRect(7, 0, 2, s); }, { glowAmt: 0.1 }),
  coal: () => mat('h28coal', 16, (g, s, r) => { fill(g, s, ['#141416', '#1c1c20', '#0e0e10'], r); dots(g, s, ['#ff7a2a', '#ffb04a'], 6, r, 1, 1); }, { glowAmt: 0.3 }),
  belt: () => mat('h28belt', 16, (g, s, r) => { fill(g, s, ['#141210', '#1c1a16'], r); g.fillStyle = '#b8902e'; g.fillRect(5, 3, 6, 10); g.fillStyle = '#141210'; g.fillRect(7, 5, 2, 6); }, { glowAmt: 0.18 }),
  // 🔮 Death Globe: dark wood + brass base, cracked glass, a storm inside
  darkWood: () => mat('h28darkWood', 32, (g, s, r) => { fill(g, s, ['#2a1a12', '#24160e', '#301e14', '#1e120c'], r, 2); for (let y = 0; y < s; y += 3) { g.fillStyle = '#160c08'; g.fillRect(0, y, s, 1); } dots(g, s, ['#4a3020'], 8, r, 3, 1); }, { glowAmt: 0.12 }),
  brass: () => mat('h28brass', 16, (g, s, r) => { fill(g, s, ['#8a6a2a', '#9a7a34', '#7a5c22'], r); for (let x = 1; x < s; x += 4) { g.fillStyle = '#c8a050'; g.fillRect(x, 6, 2, 2); } dots(g, s, ['#3e6a5a'], 5, r, 2, 1); }, { glowAmt: 0.22 }),
  glass: () => new THREE.MeshLambertMaterial({ color: '#a8c8ff', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, emissive: new THREE.Color('#203050') }),
  crackLine: () => glowM('h28crack', '#dfe8ff', { transparent: true, opacity: 0.75 }),
  storm: () => glowM('h28storm', '#2a1e4a', { transparent: true, opacity: 0.85 }),
  stormDeep: () => glowM('h28stormDeep', '#120c26'),
  snowBit: () => glowM('h28snowBit', '#e6eeff'),
  sclera: () => glowM('h28sclera', '#d8d4e4'),
  miniPine: () => mat('h28miniPine', 16, (g, s, r) => { fill(g, s, ['#1e2a22', '#18241c', '#26322a'], r); dots(g, s, ['#e6eeff'], 10, r, 2, 1); }, { glowAmt: 0.14 }),
  miniHouse: () => mat('h28miniHouse', 16, (g, s, r) => { fill(g, s, ['#3a2a22', '#2e2018'], r); g.fillStyle = '#0a0806'; g.fillRect(4, 6, 3, 4); g.fillRect(10, 6, 3, 4); }, { glowAmt: 0.12 }),
  // 🩸 Blood Expander: a cartoonish deep-red balloon of a creature (NOT gore): shiny, lumpy, glowing veins of light
  bulb: () => mat('h28bulb', 32, (g, s, r) => { fill(g, s, ['#8a1022', '#7e0c1e', '#961428', '#70081a'], r, 2); dots(g, s, ['#b02a3e', '#a8223a'], 18, r, 3, 2); dots(g, s, ['#4a0612'], 10, r, 2, 2); g.fillStyle = 'rgba(255,180,190,0.35)'; g.fillRect(6, 5, 6, 3); g.fillRect(8, 8, 3, 2); }, { glowAmt: 0.2 }),
  bulbFace: () => mat('h28bulbFace', 32, (g, s, r) => { fill(g, s, ['#8a1022', '#7e0c1e', '#961428'], r, 2); dots(g, s, ['#b02a3e'], 10, r, 3, 2); g.fillStyle = 'rgba(255,180,190,0.35)'; g.fillRect(5, 4, 5, 2); g.fillStyle = '#2a0208'; for (let x = 8; x < 25; x++) g.fillRect(x, 21 + Math.round(Math.sin((x - 8) / 16 * Math.PI) * -2), 1, 2); }, { glowAmt: 0.2 }),
  vein: () => glowM('h28vein', '#ff4a6a'),
  knot: () => mat('h28knot', 16, (g, s, r) => { fill(g, s, ['#6a0818', '#5a0614', '#7a0c1e'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#3a0410'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.18 }),
  tendril: () => mat('h28tendril', 16, (g, s, r) => { fill(g, s, ['#5a0a18', '#4e0814', '#661020'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = '#ff5a78'; g.fillRect(7, y, 1, 2); } }, { glowAmt: 0.2 }),
};

// ───────── 🐕 Christmas Hound ─────────
// a gaunt, too-thin hound (you can see its ribs) wearing a torn festive knitted sweater, with a tangle of old fairy
// lights caught round its neck and body. The bulbs glow and fade slowly, each at its own pace (no flashing).
function christmasHound() {
  const g = new THREE.Group();
  const fur = P.houndFur(), headM = P.houndHead(), muz = P.muzzle(), sweater = P.sweater(), cuff = P.cuff(), tooth = P.houndTooth(), wire = P.wire(), gold = P.goldBell();
  const eyeMat = eyeM('#bfe6ff');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 1.02, 0);
  // a long, thin, sagging body: ribcage in front, a pinched waist, narrow hips
  bx(body, 0.44, 0.44, 0.62, fur, 0, 0.02, 0.24); bx(body, 0.3, 0.3, 0.5, fur, 0, 0.04, -0.3); bx(body, 0.36, 0.34, 0.3, fur, 0, 0.05, -0.62);
  for (let k = 0; k < 6; k++) bx(body, 0.06, 0.06, 0.06, fur, 0, 0.28, 0.36 - k * 0.18); // the spine sticks up
  // 🧶 the sweater: over the chest and shoulders, holes and a frayed hem; green knitted cuffs + roll collar
  bx(body, 0.5, 0.5, 0.66, sweater, 0, 0.03, 0.26);
  bx(body, 0.52, 0.12, 0.14, cuff, 0, 0.12, 0.6); // roll neck
  const hem = [];
  for (let k = 0; k < 6; k++) { const p = pv(body, -0.2 + k * 0.08, -0.22, -0.06); bx(p, 0.07, 0.12 + (k % 3) * 0.05, 0.02, sweater, 0, -0.06, 0); hem.push(p); } // a torn strip flapping under its belly
  // legs: long front legs (in sweater sleeves at the top), back legs bent backwards like a sighthound
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const front = sz > 0;
    const a = pv(body, sx * 0.16, -0.1, front ? 0.42 : -0.62);
    if (front) { bx(a, 0.16, 0.36, 0.16, sweater, 0, -0.12, 0); bx(a, 0.17, 0.07, 0.17, cuff, 0, -0.3, 0); bx(a, 0.1, 0.5, 0.1, fur, 0, -0.42, 0); }
    else { bx(a, 0.16, 0.42, 0.18, fur, 0, -0.18, -0.04, 0.35); }
    const b = pv(a, 0, front ? -0.66 : -0.38, front ? 0 : -0.1);
    bx(b, 0.08, front ? 0.28 : 0.46, 0.08, fur, 0, front ? -0.14 : -0.22, 0, front ? 0 : -0.4);
    const paw = pv(b, 0, front ? -0.28 : -0.42, front ? 0 : 0.16);
    bx(paw, 0.12, 0.06, 0.18, fur, 0, 0.0, 0.04);
    for (let k = 0; k < 3; k++) bx(paw, 0.025, 0.03, 0.06, tooth, (k - 1) * 0.04, -0.01, 0.15); // pale claws
    return { a, b, front, phase: [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5][i] };
  });
  // a whip tail
  let tl = pv(body, 0, 0.12, -0.78); const tail = [];
  for (let i = 0; i < 4; i++) { bx(tl, 0.05, 0.05, 0.18, fur, 0, 0, -0.09); tail.push(tl); tl = pv(tl, 0, 0, -0.17); }
  // long neck + narrow head with a long snout, tall ears (one torn), a jaw that opens
  const neck = pv(body, 0, 0.16, 0.56); bx(neck, 0.2, 0.42, 0.22, fur, 0, 0.16, 0.04, 0.6);
  const head = pv(neck, 0, 0.34, 0.2);
  bx(head, 0.28, 0.26, 0.3, headM, 0, 0.04, 0);
  bx(head, 0.18, 0.14, 0.34, muz, 0, -0.02, 0.3); // long grey snout
  for (const sd of [-1, 1]) bx(head, 0.05, 0.04, 0.12, glowM('h28brow', '#16161a'), sd * 0.09, 0.13, 0.12); // heavy brows
  bx(head, 0.08, 0.06, 0.05, glowM('h28nose', '#0a0a0c'), 0, 0.03, 0.48);
  const jaw = pv(head, 0, -0.08, 0.14); bx(jaw, 0.16, 0.05, 0.32, muz, 0, -0.02, 0.14);
  for (let k = 0; k < 5; k++) { bx(jaw, 0.022, 0.05, 0.02, tooth, -0.06 + k * 0.03, 0.03, 0.26 - (k % 2) * 0.04); bx(head, 0.022, 0.05, 0.02, tooth, -0.06 + k * 0.03, -0.1, 0.42 - (k % 2) * 0.04); } // fangs (cartoony, no gore)
  const ears = [-1, 1].map((sd) => { const e = pv(head, sd * 0.1, 0.16, -0.05); bx(e, 0.08, sd < 0 ? 0.2 : 0.28, 0.04, headM, 0, sd < 0 ? 0.1 : 0.14, 0); if (sd < 0) bx(e, 0.05, 0.04, 0.04, headM, 0.02, 0.23, 0, 0, 0, 0.6); return e; }); // the left one is torn
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.04, 0.01, eyeMat, sd * 0.09, 0.08, 0.156)));
  for (const sd of [-1, 1]) halo(head, '#9ad8ff', 0.22, sd * 0.09, 0.08, 0.16);
  // 🔔 a jingle-bell collar
  const collar = pv(neck, 0, 0.02, 0.06); bx(collar, 0.24, 0.05, 0.25, glowM('h28collar', '#3a0a0e'), 0, 0, 0);
  const bell = pv(collar, 0, -0.04, 0.13); bx(bell, 0.07, 0.07, 0.07, gold, 0, -0.04, 0);
  // 💡 tangled fairy lights: a dark green wire looping round the body + neck, with soft coloured bulbs
  const wirePts = [[-0.27, 0.12, 0.5], [0.27, 0.18, 0.4], [-0.26, -0.15, 0.18], [0.27, -0.05, -0.05], [-0.18, 0.18, -0.32], [0.2, -0.12, -0.5], [-0.2, 0.0, -0.7]];
  for (let i = 0; i < wirePts.length - 1; i++) {
    const [x0, y0, z0] = wirePts[i], [x1, y1, z1] = wirePts[i + 1];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const seg = bx(body, 0.02, 0.02, len, wire, mx, my, mz);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize()); // the wire runs from bulb to bulb
  }
  const COLS = ['#ff4a4a', '#4aff7a', '#ffd23a', '#5ab4ff', '#ff8ad8'];
  const bulbs = [];
  const bulbSpots = [...wirePts, [0, 0.24, 0.12], [0.24, 0.24, 0.2], [-0.25, 0.05, -0.15], [0.12, 0.15, 0.62], [-0.12, 0.08, 0.62]];
  bulbSpots.forEach(([x, y, z], i) => {
    const dead = i % 5 === 3; // a few bulbs are burnt out
    const c = new THREE.Color(dead ? '#3a3a3a' : COLS[i % COLS.length]);
    const m = new THREE.MeshBasicMaterial({ color: c.clone(), toneMapped: false });
    keep(bx(body, 0.07, 0.11, 0.07, m, x, y, z, 0.3 * (i % 3 - 1), 0, 0.4 * (i % 2 ? 1 : -1)));
    const h = dead ? null : halo(body, COLS[i % COLS.length], 0.3, x, y, z);
    bulbs.push({ m, c, h, dead, rate: 0.7 + (i * 0.37) % 0.9, ph: i * 1.7 });
  });
  for (const nb of [[0.08, 0.1, 0.05], [-0.06, 0.04, 0.1]]) { const m = new THREE.MeshBasicMaterial({ color: '#ffd23a', toneMapped: false }); keep(bx(neck, 0.04, 0.06, 0.04, m, ...nb)); bulbs.push({ m, c: new THREE.Color('#ffd23a'), h: halo(neck, '#ffd23a', 0.18, ...nb), rate: 1.1, ph: 2 }); }
  let ph = Math.random() * 6;
  return api(g, 1.75, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 3), fast = sp > 4.5;
    ph += dt * (1.4 + sp * (fast ? 1.25 : 1.6));
    legs.forEach(({ a, b, front, phase }) => {
      const p = ph + (fast ? (front ? 0 : Math.PI * 0.8) : phase), w = Math.sin(p) * mv;
      a.rotation.x = w * (fast ? 0.75 : 0.45);
      b.rotation.x = front ? Math.max(0, w) * 0.5 : -Math.max(0, -w) * 0.45;
    });
    body.position.y = 1.02 + Math.abs(Math.sin(ph)) * (fast ? 0.08 : 0.03) * mv + Math.sin(t * 2.4) * 0.012; // ribs heave as it pants
    body.rotation.x = fast ? Math.sin(ph * 2) * 0.05 : 0;
    tail.forEach((p, i) => { p.rotation.y = Math.sin(t * 2 + i * 0.7) * 0.18; p.rotation.x = -0.2 + i * 0.12; });
    hem.forEach((p, k) => { p.rotation.x = Math.sin(t * 3 + k) * 0.2 + mv * 0.4; });
    ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.1 + Math.sin(t * 1.3 + i) * 0.05); e.rotation.x = fast ? -0.6 : 0; });
    // sniffing: nose down to the ground, following your footprints
    const sniff = s.sniff ? 1 : 0;
    neck.rotation.x = lerp(neck.rotation.x, sniff ? 0.75 : fast ? 0.2 : 0, Math.min(1, dt * 5));
    jaw.rotation.x = at > 0 ? Math.sin(at * Math.PI) * 0.7 : (s.alert ? 0.12 + Math.sin(t * 6) * 0.05 : 0.03);
    bell.rotation.x = Math.sin(t * 5 + ph) * 0.35 * (0.3 + mv); bell.rotation.z = Math.cos(t * 4.3) * 0.2 * (0.3 + mv);
    if (!sniff) track(head, s, dt, 0.8, 0.45, 5); else head.rotation.set(0.25, Math.sin(t * 5) * 0.25, 0); // the head sweeps side to side, sniffing
    // 💡 soft glow: each bulb slowly brightens and dims on its own (about once every 4–9 s — never a flash)
    for (const b of bulbs) { if (b.dead) continue; const k = 0.55 + 0.45 * Math.sin(t * b.rate + b.ph); b.m.color.copy(b.c).multiplyScalar(0.45 + 0.55 * k); if (b.h) b.h.material.opacity = 0.35 + 0.5 * k; }
  }, head);
}

// ───────── 🎅 Santa Krampus ─────────
// a tall, hunched winter demon in a ragged red Santa coat with dirty fur trim: goat legs and hooves, black fur,
// a long white beard, a tattered red hat with huge curled goat horns pushing through it, a long toothy grin (no
// tongue), rusty chains with little bells wrapped round it, and a big burlap sack over one shoulder.
function santaKrampus() {
  const g = new THREE.Group();
  const coat = P.coat(), rag = P.coatRag(), trim = P.furTrim(), fur = P.goatFur(), face = P.krampFace(), beard = P.beard(), hatM = P.hat(), horn = P.horn(), sackM = P.sack(), rope = P.rope(), chain = P.chain(), claw = P.claw(), hoof = P.hoof(), belt = P.belt(), coal = P.coal(), gold = P.goldBell();
  const dark = glowM('h28sackIn', '#0a0604');
  const eyeMat = eyeM('#ff8a2a');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.75, 0);
  // goat legs: thigh forward, shin back, hoof
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.3, 0, 0); bx(a, 0.36, 0.8, 0.4, fur, 0, -0.36, 0.06, -0.3);
    const b = pv(a, 0, -0.74, 0.18); bx(b, 0.24, 0.62, 0.26, fur, 0, -0.28, -0.08, 0.5);
    const c = pv(b, 0, -0.56, -0.26); bx(c, 0.16, 0.5, 0.18, fur, 0, -0.22, 0, -0.2);
    const f = pv(c, 0, -0.46, 0.06); bx(f, 0.24, 0.14, 0.3, hoof, 0, -0.04, 0.04); bx(f, 0.04, 0.14, 0.3, glowM('h28hoofGap', '#000'), 0, -0.04, 0.05);
    return [a, b, c];
  });
  const torso = pv(hips, 0, 0, 0);
  // the coat: a long ragged skirt (panels that sway), fur trim at the hem
  const skirt = [];
  for (let k = 0; k < 8; k++) { const ang = (k / 8) * Math.PI * 2, p = pv(torso, Math.sin(ang) * 0.42, 0.1, Math.cos(ang) * 0.36); p.rotation.y = ang; bx(p, 0.36, 0.95, 0.06, rag, 0, -0.45, 0); bx(p, 0.36, 0.12, 0.1, trim, 0, -0.86, 0.02); skirt.push(p); }
  bx(torso, 0.9, 0.5, 0.72, coat, 0, 0.3, 0); // belly
  bx(torso, 0.94, 0.12, 0.76, belt, 0, 0.12, 0);
  const chest = pv(torso, 0, 0.55, 0); chest.rotation.x = 0.35; // hunched forward
  bx(chest, 1.0, 0.8, 0.7, coat, 0, 0.35, 0);
  bx(chest, 0.14, 0.8, 0.06, trim, 0, 0.35, 0.36); // fur trim down the front
  bx(chest, 1.36, 0.3, 0.8, coat, 0, 0.78, -0.02); bx(chest, 1.4, 0.12, 0.84, trim, 0, 0.66, -0.02); // shoulders + trim
  for (let k = 0; k < 5; k++) bx(chest, 0.1, 0.12, 0.1, fur, 0, 0.2 + k * 0.16, -0.38); // spine ridge through the coat
  // ⛓️ rusty chains wrapped across the chest, with a few little bells
  for (let k = 0; k < 9; k++) bx(chest, 0.1, 0.07, 0.07, chain, -0.5 + k * 0.125, 0.0 + k * 0.1, 0.37, 0, 0, 0.7);
  for (const [x, y] of [[-0.3, 0.21], [0.05, 0.5], [0.4, 0.8]]) bx(chest, 0.1, 0.1, 0.1, gold, x, y - 0.08, 0.42);
  // arms: long, clawed. RIGHT arm holds the sack over its shoulder, LEFT arm swings a chain
  const arms = [-1, 1].map((sd) => {
    const a = pv(chest, sd * 0.72, 0.72, 0); bx(a, 0.3, 0.7, 0.3, coat, 0, -0.33, 0); bx(a, 0.34, 0.12, 0.34, trim, 0, -0.68, 0);
    const b = pv(a, 0, -0.7, 0); bx(b, 0.22, 0.66, 0.22, fur, 0, -0.32, 0);
    const hand = pv(b, 0, -0.68, 0); bx(hand, 0.26, 0.18, 0.2, fur, 0, -0.06, 0);
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.06, -0.14, 0.04); bx(f, 0.04, 0.22, 0.05, claw, 0, -0.1, 0, 0.3); }
    return { a, b, hand };
  });
  // the swinging chain in the left hand
  const chainP = pv(arms[0].hand, 0, -0.2, 0.05); const links = [];
  let cl = chainP; for (let k = 0; k < 7; k++) { bx(cl, 0.07, 0.16, 0.07, chain, 0, -0.08, 0, 0, k * 0.8, 0); links.push(cl); cl = pv(cl, 0, -0.16, 0); }
  // 🎒 the sack over the right shoulder: lumpy burlap, tied with rope, a dark open mouth when it swings it at you
  const sackP = pv(chest, 0.6, 0.9, -0.45);
  const sack = pv(sackP, 0, 0, 0);
  bx(sack, 0.8, 0.9, 0.7, sackM, 0, 0.1, -0.2); bx(sack, 0.6, 0.4, 0.55, sackM, 0.1, 0.62, -0.15); bx(sack, 0.5, 0.5, 0.5, sackM, -0.15, -0.3, -0.25);
  for (const [x, y, z] of [[0.3, 0.3, 0.12], [-0.3, 0.0, -0.5], [0.2, -0.2, -0.55]]) bx(sack, 0.3, 0.3, 0.2, sackM, x, y, z); // lumps
  bx(sack, 0.3, 0.12, 0.3, rope, 0, 0.6, 0.18); bx(sack, 0.06, 0.5, 0.06, rope, 0.08, 0.36, 0.26, 0.3);
  const mouth = keep(bx(sack, 0.5, 0.04, 0.45, dark, 0, 0.84, 0.1)); mouth.visible = false;
  // head: dark goat-demon face, long beard, ragged hat, horns curling out through the hat
  const neck = pv(chest, 0, 0.9, 0.18); bx(neck, 0.3, 0.3, 0.3, fur, 0, 0.1, 0);
  const head = pv(neck, 0, 0.24, 0.06);
  bx(head, 0.62, 0.6, 0.56, fronted(fur, face), 0, 0.28, 0);
  bx(head, 0.3, 0.22, 0.24, fur, 0, 0.16, 0.36); // snout
  bx(head, 0.1, 0.06, 0.06, glowM('h28krNose', '#050404'), 0, 0.22, 0.48);
  // the long grin wraps round the snout (a dark mouth slit with pale pointy teeth — no tongue)
  bx(head, 0.34, 0.05, 0.02, glowM('h28mouth', '#0a0403'), 0, 0.08, 0.481);
  for (let k = 0; k < 7; k++) bx(head, 0.03, 0.05, 0.02, P.houndTooth(), -0.15 + k * 0.05, 0.11 - (k % 2) * 0.06, 0.49);
  for (let k = 0; k < 7; k++) { const l = 0.4 + ((k * 3) % 4) * 0.12; bx(head, 0.1, l, 0.06, beard, -0.24 + k * 0.08, 0.02 - l / 2, 0.3 - Math.abs(k - 3) * 0.02); } // long ragged beard
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.08, 0.04, 0.01, eyeMat, sd * 0.15, 0.4, 0.285)));
  for (const sd of [-1, 1]) halo(head, '#ff8a2a', 0.34, sd * 0.15, 0.4, 0.3);
  // 🎅 the tattered hat (flops back and to the side) + bobble
  const hat = pv(head, 0, 0.58, -0.02);
  bx(hat, 0.7, 0.14, 0.62, trim, 0, 0.02, 0);
  bx(hat, 0.56, 0.24, 0.5, hatM, 0, 0.18, -0.04); const hatTip = pv(hat, 0, 0.28, -0.1); bx(hatTip, 0.36, 0.3, 0.32, hatM, 0, 0.12, -0.06, -0.4); const hatEnd = pv(hatTip, 0, 0.22, -0.2); bx(hatEnd, 0.2, 0.3, 0.18, hatM, 0, 0.1, -0.06, -0.9); bx(hatEnd, 0.18, 0.18, 0.18, trim, 0, 0.12, -0.24);
  // 🐐 big curled goat horns through the hat
  for (const sd of [-1, 1]) { let h = pv(head, sd * 0.33, 0.5, 0.0); h.rotation.order = 'YXZ'; h.rotation.set(0.2, 0, sd * -1.15); for (let k = 0; k < 9; k++) { const w2 = 0.22 - k * 0.018; bx(h, w2, 0.18, w2, horn, 0, 0.08, 0); h = pv(h, 0, 0.16, 0); h.rotation.set(-0.3, 0, sd * 0.42); } } // sweep out sideways, then curl up and back
  // a lump of coal ready to throw (shows in the left hand during a throw)
  const lump = keep(bx(arms[0].hand, 0.2, 0.18, 0.2, coal, 0, -0.18, 0.12)); lump.visible = false;
  let ph = Math.random() * 6;
  const api0 = api(g, 4.9, 0.75, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2), st = s.stomp || 0, th = s.throwing || 0, gr = s.grab || 0;
    ph += dt * (0.7 + sp * 0.8); // slow, heavy strides
    const w = Math.sin(ph) * mv;
    legs.forEach(([a, b, c], i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.45; b.rotation.x = Math.max(0, -ww) * 0.5; c.rotation.x = -Math.max(0, ww) * 0.3; });
    hips.position.y = 1.75 + Math.abs(Math.cos(ph)) * 0.1 * mv - 0.05;
    chest.rotation.x = 0.35 + Math.sin(t * 0.7) * 0.03; chest.rotation.z = Math.sin(ph) * 0.05 * mv;
    skirt.forEach((p, k) => { p.rotation.x = Math.sin(t * 1.5 + k) * 0.06 + mv * 0.15 * Math.sin(ph + k); });
    // 🦶 stomp: one leg lifts high... and slams down
    if (st > 0) { const up = st < 0.7 ? st / 0.7 : 1 - (st - 0.7) / 0.3; legs[0][0].rotation.x = -1.1 * up; legs[0][1].rotation.x = 0.9 * up; chest.rotation.x = 0.35 - 0.15 * up; }
    // chain arm: swings the chain; THROW: winds back, then whips forward (a coal lump in its claw)
    arms[0].a.rotation.x = -w * 0.35 + Math.sin(t * 1.2) * 0.1; arms[0].a.rotation.z = 0.15; arms[0].b.rotation.x = -0.3;
    links.forEach((p, k) => { p.rotation.x = Math.sin(t * 2 + k * 0.5) * 0.15 + arms[0].a.rotation.x * -0.2; p.rotation.z = Math.cos(t * 1.7 + k) * 0.12; });
    lump.visible = th > 0 && th < 0.65;
    if (th > 0) { const k = th < 0.6 ? -(th / 0.6) * 2.4 : -2.4 + ((th - 0.6) / 0.4) * 3.4; arms[0].a.rotation.x = k; arms[0].b.rotation.x = -0.4; }
    if (at > 0) { const k = Math.sin(at * Math.PI); arms[0].a.rotation.x = -1.9 * k; arms[0].b.rotation.x = -0.6 * k; }
    // sack arm: holds it over the shoulder; GRAB: swings it round in front, mouth open
    arms[1].a.rotation.set(-2.4 + Math.sin(t * 0.8) * 0.05, 0, -0.35); arms[1].b.rotation.x = -1.1;
    const swing = gr > 0 ? Math.sin(Math.min(1, gr) * Math.PI) : 0;
    sackP.position.set(lerp(0.6, 0.2, swing), lerp(0.9, 0.4, swing), lerp(-0.45, 0.9, swing));
    sack.rotation.set(lerp(0, -1.4, swing), 0, lerp(0, 0.3, swing));
    mouth.visible = swing > 0.3;
    if (swing > 0) { arms[1].a.rotation.x = lerp(-2.4, -1.3, swing); arms[1].b.rotation.x = lerp(-1.1, -0.2, swing); }
    track(head, s, dt, 0.7, 0.4, 3);
    head.rotation.z = Math.sin(t * 0.5) * 0.08; // a slow, crooked head tilt
  }, head);
  return api0;
}

// ───────── 🔮 Death Globe ─────────
// a floating, cracked snow globe. Inside, a dark blizzard swirls round a single big eye. Under the glass:
// a dead little pine and a dark little cabin on an old wood + brass base. Snow drifts round it.
function deathGlobe() {
  const g = new THREE.Group();
  const wood = P.darkWood(), brass = P.brass(), glass = P.glass(), crackM = P.crackLine(), storm = P.storm(), deep = P.stormDeep(), snow = P.snowBit(), sclera = P.sclera(), pine = P.miniPine(), house = P.miniHouse();
  const eyeMat = eyeM('#7affe6');
  const root = pv(g, 0, 0, 0);
  const bob = pv(root, 0, 0.35, 0);
  // the base: 3 stacked wooden tiers with brass bands, little claw feet
  bx(bob, 0.9, 0.12, 0.9, wood, 0, 0.06, 0); bx(bob, 0.94, 0.05, 0.94, brass, 0, 0.14, 0);
  bx(bob, 0.8, 0.22, 0.8, wood, 0, 0.27, 0); bx(bob, 0.84, 0.05, 0.84, brass, 0, 0.4, 0);
  bx(bob, 0.7, 0.06, 0.7, wood, 0, 0.45, 0);
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) bx(bob, 0.12, 0.1, 0.12, brass, x * 0.38, -0.02, z * 0.38);
  bx(bob, 0.3, 0.12, 0.02, brass, 0, 0.27, 0.41); // a little brass plate
  // the dead pine + cabin inside, on a snowy floor
  bx(bob, 0.62, 0.04, 0.62, snow, 0, 0.5, 0);
  bx(bob, 0.05, 0.5, 0.05, wood, -0.14, 0.75, -0.08); for (let k = 0; k < 4; k++) bx(bob, 0.32 - k * 0.07, 0.08, 0.32 - k * 0.07, pine, -0.14, 0.62 + k * 0.11, -0.08, 0, k * 0.4, 0);
  bx(bob, 0.18, 0.14, 0.16, house, 0.13, 0.59, 0.08); bx(bob, 0.2, 0.06, 0.18, wood, 0.13, 0.68, 0.08, 0, 0, 0.1);
  // the glass globe (with crack lines)
  const R = 0.62, cy = 0.98;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), glass); globe.position.set(0, cy, 0); globe.renderOrder = 2; keep(globe); bob.add(globe);
  for (const [a, b, l, rz] of [[0.4, 0.3, 0.38, 0.6], [2.0, -0.2, 0.3, -0.4], [3.6, 0.5, 0.42, 1.1], [5.0, 0.1, 0.26, -0.8], [1.2, -0.5, 0.3, 0.2]]) {
    const c = pv(bob, Math.sin(a) * Math.cos(b) * R, cy + Math.sin(b) * R, Math.cos(a) * Math.cos(b) * R); c.lookAt(0, cy, 0); c.rotation.z += rz;
    keep(bx(c, 0.012, l, 0.012, crackM, 0, 0, 0)); keep(bx(c, 0.01, l * 0.5, 0.01, crackM, l * 0.12, l * 0.2, 0, 0, 0, 0.7));
  }
  // 🌪️ the storm inside: rings of dark cloud bits + snow, all spinning (each ring its own speed)
  const rings = [];
  for (let r = 0; r < 4; r++) {
    const ring = pv(bob, 0, cy - 0.15 + r * 0.12, 0); ring.rotation.x = (r - 1.5) * 0.25;
    const n = 9 + r * 2, rad = 0.2 + (r % 2) * 0.18;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, sz = 0.06 + ((i * 7) % 5) * 0.02; keep(bx(ring, sz, sz * 0.7, sz, i % 3 === 0 ? deep : storm, Math.cos(a) * rad, ((i * 13) % 7 - 3) * 0.015, Math.sin(a) * rad, 0, a, 0)); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; keep(bx(ring, 0.025, 0.025, 0.025, snow, Math.cos(a) * (rad + 0.08), 0.03, Math.sin(a) * (rad + 0.08))); }
    rings.push({ ring, sp: (r % 2 ? -1 : 1) * (0.8 + r * 0.35) });
  }
  // 👁️ one big eye in the middle of the storm (it follows you)
  const head = pv(bob, 0, cy + 0.02, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), sclera); keep(ball); head.add(ball);
  const iris = keep(bx(head, 0.16, 0.16, 0.02, eyeMat, 0, 0, 0.165));
  keep(bx(head, 0.035, 0.11, 0.025, glowM('h28pupil', '#050308'), 0, 0, 0.172)); // a slit pupil
  const lid = keep(bx(head, 0.36, 0.06, 0.36, deep, 0, 0.19, 0)); // a heavy dark lid that half-closes now and then
  halo(head, '#6affe0', 0.55, 0, 0, 0.18);
  // ❄️ snow drifting round the outside
  const N = 30, pos = new Float32Array(N * 3), ang = new Float32Array(N), rr = new Float32Array(N), hy = new Float32Array(N);
  for (let i = 0; i < N; i++) { ang[i] = Math.random() * 6.28; rr[i] = 0.75 + Math.random() * 0.7; hy[i] = Math.random() * 2; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#e6eeff', size: 0.06, transparent: true, opacity: 0.9, depthWrite: false })); flakes.frustumCulled = false; flakes.userData.keep = true; root.add(flakes);
  let blinkT = 3;
  return api(g, 1.75, 0.7, [iris], eyeMat, (dt, s) => {
    const t = s.time || 0, at = s.attack || 0, stormK = s.storm || 0;
    bob.position.y = 0.35 + Math.sin(t * 1.1) * 0.12; // floats, bobbing slowly
    bob.rotation.z = Math.sin(t * 0.7) * 0.06; bob.rotation.x = Math.cos(t * 0.6) * 0.05;
    for (const { ring, sp } of rings) ring.rotation.y += dt * sp * (1 + stormK * 1.5); // the storm spins faster when you're close
    track(head, s, dt, 1.2, 0.6, 4);
    blinkT -= dt; if (blinkT < -0.25) blinkT = 3 + Math.random() * 4;
    lid.position.y = blinkT < 0 ? 0.08 : 0.19; // a slow heavy blink
    iris.scale.setScalar(1 + (at > 0 ? Math.sin(at * Math.PI) * 0.4 : 0)); // stares wider when it strikes
    const p = flakes.geometry.attributes.position;
    for (let i = 0; i < N; i++) { ang[i] += dt * (0.4 + stormK) * (i % 2 ? 1 : -1); hy[i] -= dt * 0.25; if (hy[i] < 0) hy[i] = 2; p.array[i * 3] = Math.cos(ang[i]) * rr[i]; p.array[i * 3 + 1] = hy[i]; p.array[i * 3 + 2] = Math.sin(ang[i]) * rr[i]; }
    p.needsUpdate = true;
  }, head);
}

// ───────── 🩸 The Blood Expander ─────────
// a cartoonish deep-red balloon creature (NOT gore): a shiny lumpy bulb with glowing veins of light, a twisted knot
// on top, little glowing eyes and a wobbly frown, waddling on 4 stubby tendrils. Near you it INFLATES... then bursts
// into harmless red dust.
function bloodExpander() {
  const g = new THREE.Group();
  const bulb = P.bulb(), faceM = P.bulbFace(), knot = P.knot(), tendril = P.tendril();
  const veinM = new THREE.MeshBasicMaterial({ color: '#ff4a6a', toneMapped: false }); // its own copy: the veins brighten as it swells
  const eyeMat = eyeM('#ffe25a');
  const root = pv(g, 0, 0, 0);
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz], i) => { const a = pv(root, sx * 0.26, 0.42, sz * 0.24); bx(a, 0.14, 0.24, 0.14, tendril, 0, -0.12, 0); const b = pv(a, 0, -0.24, 0); bx(b, 0.1, 0.2, 0.1, tendril, 0, -0.1, 0); bx(b, 0.16, 0.05, 0.18, tendril, 0, -0.2, 0.03); return { a, b, phase: i * Math.PI * 0.5 }; });
  const body = pv(root, 0, 0.95, 0); // the part that inflates
  // a rounded blob from stacked slabs (wider in the middle)
  const slabs = [[0.5, 0.12, -0.5], [0.78, 0.14, -0.38], [0.92, 0.18, -0.22], [0.98, 0.2, -0.03], [0.94, 0.18, 0.16], [0.82, 0.14, 0.32], [0.6, 0.12, 0.45], [0.34, 0.08, 0.54]];
  for (const [w, h, y] of slabs) bx(body, w, h, w * 0.94, fronted(bulb, y > -0.15 && y < 0.25 ? faceM : bulb), 0, y, 0);
  for (const [x, y, z, s2] of [[0.36, 0.1, 0.2, 0.3], [-0.38, -0.1, -0.1, 0.32], [0.1, 0.3, -0.34, 0.28], [-0.2, -0.32, 0.3, 0.26]]) bx(body, s2, s2, s2, bulb, x, y, z); // lumps
  // ✨ glowing veins of light branching over the surface
  const veins = [];
  const vein = (x, y, z, l, rz, ry = 0) => { const v = keep(bx(body, 0.025, l, 0.025, veinM, x, y, z, 0, ry, rz)); veins.push(v); };
  for (const sd of [-1, 1]) { vein(sd * 0.48, 0.02, 0.1, 0.5, sd * 0.25); vein(sd * 0.44, 0.2, 0.22, 0.24, sd * 0.9); vein(sd * 0.47, -0.2, 0.02, 0.22, sd * -0.8); }
  for (const [x, z] of [[0.2, -0.47], [-0.22, -0.46], [0.0, -0.48]]) { vein(x, 0.0, z, 0.55, x * 0.8); vein(x + 0.08, 0.22, z + 0.02, 0.2, 0.9); }
  vein(0.18, 0.36, 0.38, 0.26, 0.6, 0.3); vein(-0.2, 0.34, 0.36, 0.22, -0.7, -0.3); vein(0.0, -0.4, 0.4, 0.2, 0.2);
  // more branching veins all over (front, back and sides)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, y = ((i * 37) % 9 - 4) * 0.07, r0 = 0.5 - Math.abs(y) * 0.35;
    const x = Math.sin(a) * r0, z = Math.cos(a) * r0 * 0.94;
    if (z > 0.3 && Math.abs(x) < 0.25 && y > -0.1) continue; // keep its face clear
    const v = keep(bx(body, 0.022, 0.18 + (i % 3) * 0.06, 0.022, veinM, x, y, z)); v.rotation.set(0, a, (i % 2 ? 1 : -1) * (0.5 + (i % 4) * 0.25)); veins.push(v);
    const v2 = keep(bx(body, 0.018, 0.12, 0.018, veinM, x * 1.01, y + 0.08, z * 1.01)); v2.rotation.set(0, a, (i % 2 ? -1 : 1) * 0.9); veins.push(v2);
  }
  // the twisted knot on top (like a balloon's)
  const top = pv(body, 0, 0.58, 0); bx(top, 0.16, 0.1, 0.16, knot, 0, 0.02, 0); bx(top, 0.1, 0.12, 0.1, knot, 0.02, 0.12, 0, 0, 0.5, 0.3); bx(top, 0.14, 0.05, 0.06, knot, 0.06, 0.2, 0, 0, 0, 0.6);
  const head = pv(body, 0, 0.06, 0.47);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.07, 0.07, 0.02, eyeMat, sd * 0.17, 0.12, 0.01)));
  for (const sd of [-1, 1]) halo(head, '#ffd23a', 0.2, sd * 0.17, 0.12, 0.02);
  let ph = Math.random() * 6, inf = 0;
  const base = new THREE.Color('#ff4a6a'), hot = new THREE.Color('#ffc0cc');
  const api0 = api(g, 1.6, 0.55, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2);
    inf = lerp(inf, s.inflate || 0, Math.min(1, dt * 6));
    ph += dt * (2 + sp * 3);
    legs.forEach(({ a, b, phase }) => { const w = Math.sin(ph + phase) * mv; a.rotation.x = w * 0.6; a.rotation.z = Math.cos(ph + phase) * 0.2 * mv; b.rotation.x = Math.max(0, -w) * 0.6; });
    // a squishy waddle; inflating = swelling up with a tight trembling wobble
    const sq = Math.sin(ph * 2) * 0.05 * mv;
    const k = 1 + inf * 0.75, tremble = inf > 0.5 ? Math.sin(t * 40) * 0.015 * inf : 0; // a fine shiver (shape only, no light flashing)
    body.scale.set(k * (1 + sq) + tremble, k * (1 - sq) - tremble, k * (1 + sq) + tremble);
    body.position.y = 0.95 + inf * 0.45 + Math.abs(Math.sin(ph)) * 0.05 * mv;
    body.rotation.z = Math.sin(ph) * 0.08 * mv; body.rotation.x = at > 0 ? Math.sin(at * Math.PI) * 0.3 : 0;
    // veins: a slow soft pulse, steadily brighter as it swells
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.4 + inf * 2));
    veinM.color.copy(base).lerp(hot, clamp(inf * 0.8 + pulse * 0.15, 0, 1));
    for (const v of veins) v.scale.set(1 + inf * 0.6, 1, 1 + inf * 0.6);
    track(head, s, dt, 0.5, 0.3, 4);
    api0.height = 1.6 + inf * 0.9;
  }, head);
  return api0;
}

export const HORROR3_BUILDERS = { christmasHound, santaKrampus, deathGlobe, bloodExpander };
