// 🎬 v43: 5 CARTOON horror monsters (kid, Issue #41: "make more cartoon monsters"). Our OWN characters, names and
// looks, in the general style of old 1930s rubber-hose cartoons gone creepy: pie-cut eyes, white gloves, noodle limbs,
// frozen grins, faded two-colour film tints and film grain. They are NOT copies of anyone's character.
// Same art kit as horrorModels.js (v15): 32 px canvas textures, glowing eyes + halo, faint night self-glow, static parts
// merged per material (bake), heads that track you (s.lookYaw / s.lookPitch). Nothing strobes or flashes.
// Each builder returns { group, height, radius, eyes, head, setEyeColor, update(dt, s) }.
// Extra update inputs (monsters.js):
//   s.neck 0..1   Clip-Clop Cornelius: how far its neck is stretched up (peeking over a wall)
//   s.pose 0..3   Mister Matinee: which stop-motion pose it is frozen in (changes every film flicker)
//   s.edge 0..1   Paperthin Pete: 1 = turned edge-on to you (nearly invisible)
//   s.throwing 0..1  Blotto the Inkpot: lobbing an ink blob
//   s.wind 0..1, s.rewind  Twistle: how wound-up it is / cranking its key back
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, grain } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ───────── painters ─────────
// a classic pie-cut cartoon eye: a black oval with a wedge of white cut out of it
function pieEye(g, x, y, w, h, white = '#f2ead6', black = '#15110e') {
  g.fillStyle = black; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = white; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.42); g.lineTo(x + w * 0.95, y + h * 0.12); g.lineTo(x + w * 0.98, y + h * 0.4); g.closePath(); g.fill();
}
// a wide cartoon grin with square teeth
function grin(g, x, y, w, h, gum = '#3a0c10', tooth = '#f4efe0', sag = 3) {
  g.fillStyle = '#15110e';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + h + sag, x + w, y); g.quadraticCurveTo(x + w / 2, y + h * 0.35, x, y); g.fill();
  g.fillStyle = gum; g.beginPath(); g.moveTo(x + 2, y + 1); g.quadraticCurveTo(x + w / 2, y + h + sag - 2, x + w - 2, y + 1); g.quadraticCurveTo(x + w / 2, y + h * 0.5, x + 2, y + 1); g.fill();
  g.fillStyle = tooth;
  for (let i = 2; i < w - 3; i += 3) { const yy = y + Math.round(Math.sin(i / w * Math.PI) * (h * 0.38)); g.fillRect(x + i, yy + 1, 2, 2); }
}
const sepia = (g, s, a = 0.08) => { g.fillStyle = `rgba(120,80,30,${a})`; g.fillRect(0, 0, s, s); };

const P = {
  // 🐴 Clip-Clop Cornelius: faded cream-and-tan rubber-hose mule, ink-brush mane, a straw boater, a brick-red bow tie
  muleFur: () => mat('h43muleFur', 32, (g, s, r) => { fill(g, s, ['#b89870', '#ae8e66', '#c0a078', '#a6865e'], r, 2); dots(g, s, ['#8e704c', '#cdb08a'], 18, r, 2, 1); grain(g, s, r, 8, 0.12); sepia(g, s); }, { glowAmt: 0.2 }),
  muleCream: () => mat('h43muleCream', 32, (g, s, r) => { fill(g, s, ['#eadcc0', '#e2d2b4', '#f0e4ca'], r, 2); dots(g, s, ['#c8b694'], 12, r, 1, 1); grain(g, s, r, 6, 0.1); }, { glowAmt: 0.3 }),
  muleFace: () => mat('h43muleFace', 32, (g, s, r) => {
    fill(g, s, ['#eadcc0', '#e2d2b4', '#f0e4ca'], r, 2);
    pieEye(g, 3, 4, 11, 17); pieEye(g, 18, 4, 11, 17); // two tall pie-cut eyes, touching in the middle
    g.fillStyle = '#15110e'; g.fillRect(3, 1, 10, 2); g.fillRect(19, 2, 10, 2); // lopsided brows
    for (const cx of [8, 23]) { g.fillStyle = 'rgba(160,60,50,0.35)'; g.fillRect(cx - 3, 24, 6, 3); } // faded rosy cheeks
    grain(g, s, r, 8, 0.12);
  }, { glowAmt: 0.32 }),
  muzzleFront: () => mat('h43muzzleF', 32, (g, s, r) => {
    fill(g, s, ['#eadcc0', '#e2d2b4', '#f0e4ca'], r, 2);
    for (const cx of [9, 23]) { g.fillStyle = '#15110e'; g.beginPath(); g.ellipse(cx, 8, 3, 4, 0, 0, Math.PI * 2); g.fill(); } // big nostrils
    grin(g, 1, 16, 30, 8);
    grain(g, s, r, 6, 0.1);
  }, { glowAmt: 0.32 }),
  mane: () => mat('h43mane', 16, (g, s, r) => { fill(g, s, ['#1a1410', '#221a14', '#140f0c'], r); for (let x = 0; x < s; x += 2) { g.fillStyle = '#3a2c20'; g.fillRect(x, 0, 1, s); } for (let x = 0; x < s; x += 3) { const l = Math.floor(r() * 5); g.clearRect(x, s - l, 3, l); } }, { glowAmt: 0.12, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  glove: () => mat('h43glove', 16, (g, s, r) => { fill(g, s, ['#f2ede0', '#e8e2d2', '#faf6ea'], r); g.fillStyle = '#9a9482'; g.fillRect(0, 5, s, 1); g.fillRect(0, 10, s, 1); g.fillRect(5, 11, 1, 5); g.fillRect(10, 11, 1, 5); }, { glowAmt: 0.34 }),
  tooth: () => mat('h43tooth', 16, (g, s, r) => { fill(g, s, ['#f4efe0', '#ece4cc', '#fbf8ee'], r); g.fillStyle = '#b8ae94'; g.fillRect(7, 0, 1, s); g.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.36 }),
  straw: () => mat('h43straw', 16, (g, s, r) => { for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { g.fillStyle = (x + (y >> 1)) % 3 ? '#d6b868' : '#b8984a'; g.fillRect(x, y, 1, 1); } dots(g, s, ['#8a6a2a'], 8, r, 1, 1); }, { glowAmt: 0.24 }),
  hatBand: () => mat('h43hatBand', 16, (g, s, r) => { fill(g, s, ['#7a2a24', '#6a2420'], r); g.fillStyle = '#4a1814'; g.fillRect(0, s - 3, s, 2); }, { glowAmt: 0.18 }),
  bowtie: () => mat('h43bowtie', 16, (g, s, r) => { fill(g, s, ['#8e3a2e', '#7e3228', '#9a4234'], r); for (let i = 0; i < 6; i++) { g.fillStyle = '#e6d6b0'; g.fillRect(2 + (i % 3) * 5, 3 + Math.floor(i / 3) * 7, 2, 2); } }, { glowAmt: 0.2 }),
  ink: () => mat('h43ink', 16, (g, s, r) => { fill(g, s, ['#1a1612', '#15110e', '#201a16'], r); grain(g, s, r, 4, 0.12); }, { glowAmt: 0.12 }),

  // 🎟️ Mister Matinee: a theatre mascot in a faded teal usher's jacket and red pillbox cap, with a painted-on grin
  mascotFace: () => mat('h43mascotFace', 32, (g, s, r) => {
    fill(g, s, ['#eecaa6', '#e6c09c', '#f2d2b0'], r, 2);
    pieEye(g, 5, 4, 8, 11); pieEye(g, 19, 4, 8, 11);
    g.fillStyle = '#15110e'; g.fillRect(4, 2, 9, 1); g.fillRect(19, 2, 9, 1); // painted brows, too high
    for (const cx of [5, 27]) { g.fillStyle = 'rgba(200,70,70,0.45)'; g.beginPath(); g.arc(cx, 18, 3, 0, Math.PI * 2); g.fill(); } // painted cheeks
    grin(g, 2, 17, 28, 9, '#5a1418', '#fbf6e8', 4); // a frozen grin, ear to ear
    for (let x = 4; x < 28; x += 5) { g.fillStyle = 'rgba(90,50,30,0.3)'; g.fillRect(x, 0, 1, 2 + Math.floor(r() * 4)); } // paint cracks
    grain(g, s, r, 8, 0.12); sepia(g, s, 0.06);
  }, { glowAmt: 0.34 }),
  mascotSkin: () => mat('h43mascotSkin', 32, (g, s, r) => { fill(g, s, ['#eecaa6', '#e6c09c', '#f2d2b0'], r, 2); dots(g, s, ['#c89c78'], 10, r, 2, 1); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(90,50,30,0.3)'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 3); } grain(g, s, r, 6, 0.1); }, { glowAmt: 0.3 }),
  jacket: () => mat('h43jacket', 32, (g, s, r) => {
    fill(g, s, ['#4a7470', '#426a66', '#527c78', '#3c625e'], r, 2);
    for (let y = 0; y < s; y += 4) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, s, 1); }
    g.fillStyle = '#2a4442'; g.fillRect(15, 0, 2, s); // the button line
    for (const y of [5, 12, 19, 26]) for (const x of [10, 21]) { g.fillStyle = '#c8a050'; g.fillRect(x, y, 3, 3); g.fillStyle = '#7a5a20'; g.fillRect(x + 1, y + 1, 1, 1); } // two rows of brass buttons
    g.fillStyle = '#c8a050'; g.fillRect(0, 0, s, 1); grain(g, s, r, 8, 0.12);
  }, { glowAmt: 0.18 }),
  jacketSide: () => mat('h43jacketS', 32, (g, s, r) => { fill(g, s, ['#4a7470', '#426a66', '#527c78', '#3c625e'], r, 2); for (let y = 0; y < s; y += 4) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, s, 1); } grain(g, s, r, 6, 0.12); }, { glowAmt: 0.18 }),
  capRed: () => mat('h43capRed', 16, (g, s, r) => { fill(g, s, ['#9a3a30', '#8a322a', '#a64236'], r); g.fillStyle = '#c8a050'; g.fillRect(0, s - 3, s, 2); dots(g, s, ['#6a2018'], 5, r, 2, 1); }, { glowAmt: 0.2 }),
  brass: () => mat('h43brass', 16, (g, s, r) => { fill(g, s, ['#c8a050', '#b8903e', '#d6b060'], r); g.fillStyle = '#ffe6a0'; g.fillRect(2, 2, 4, 2); }, { glowAmt: 0.3 }),
  trousers: () => mat('h43trousers', 16, (g, s, r) => { fill(g, s, ['#2a2622', '#241f1c', '#302a26'], r); g.fillStyle = '#c8a050'; g.fillRect(7, 0, 2, s); grain(g, s, r, 3, 0.12); }, { glowAmt: 0.14 }),
  shoe: () => mat('h43shoe', 16, (g, s, r) => { fill(g, s, ['#1a1612', '#15110e'], r); g.fillStyle = '#4a4036'; g.fillRect(2, 2, 6, 2); }, { glowAmt: 0.16 }),
  ticket: () => mat('h43ticket', 64, (g, s, r) => {
    g.fillStyle = '#c84a3a'; g.fillRect(0, 12, s, 40);
    g.fillStyle = '#e8d4a8'; g.fillRect(3, 15, s - 6, 34);
    for (let x = 0; x < s; x += 6) { g.clearRect(x, 12, 3, 2); g.clearRect(x, 50, 3, 2); } // perforated edges
    g.fillStyle = '#5a1810'; g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.fillText('ADMIT', 32, 30); g.fillText('ONE', 32, 44);
    g.fillStyle = '#5a1810'; g.fillRect(6, 18, 2, 28); g.fillRect(56, 18, 2, 28);
  }, { glowAmt: 0.3, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),

  // 📄 Paperthin Pete: a flat paper cut-out (front = faded cartoon painting, back = plain cardboard + tape)
  paperEdge: () => glowM('h43paperEdge', '#efe6cc', { visible: false }),

  // 🖋️ Blotto the Inkpot: dark indigo glass, a cream label with its face, a cork hat and a quill
  bottle: () => mat('h43bottle', 32, (g, s, r) => {
    fill(g, s, ['#1c1e34', '#181a2e', '#20223a', '#14162a'], r, 2);
    g.fillStyle = 'rgba(160,180,255,0.35)'; g.fillRect(4, 2, 3, 26); g.fillRect(8, 3, 1, 14); // glassy shine
    for (let i = 0; i < 5; i++) { const x = Math.floor(r() * 30); g.fillStyle = '#0a0a16'; g.fillRect(x, 0, 2, 4 + Math.floor(r() * 18)); } // ink runs
    grain(g, s, r, 6, 0.12);
  }, { glowAmt: 0.16 }),
  label: () => mat('h43label', 32, (g, s, r) => {
    fill(g, s, ['#e8dcbc', '#e0d2b0', '#eee2c4'], r, 2);
    g.fillStyle = '#7a2a20'; g.fillRect(0, 0, s, 2); g.fillRect(0, s - 2, s, 2); // a faded red border
    pieEye(g, 5, 4, 9, 12); pieEye(g, 18, 4, 9, 12);
    g.fillStyle = '#15110e'; g.fillRect(5, 2, 8, 1); g.fillRect(19, 3, 8, 1);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,20,40,0.5)'; g.fillRect(Math.floor(r() * s), Math.floor(r() * 10), 1, 3 + Math.floor(r() * 10)); } // ink stains
    grain(g, s, r, 8, 0.14); sepia(g, s, 0.08);
  }, { glowAmt: 0.32 }),
  mouth: () => mat('h43inkMouth', 32, (g, s, r) => { g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, s, s); grin(g, 1, 6, 30, 16, '#1a1a3a', '#f4efe0', 6); grain(g, s, r, 4, 0.12); }, { glowAmt: 0.32 }),
  inkTop: () => glowM('h43inkTop', '#2a2a6a'),
  cork: () => mat('h43cork', 16, (g, s, r) => { fill(g, s, ['#a87a4a', '#9a6c3e', '#b48656'], r); dots(g, s, ['#6a4a26', '#c89a66'], 16, r, 1, 1); }, { glowAmt: 0.2 }),
  quill: () => mat('h43quill', 16, (g, s, r) => { fill(g, s, ['#eee8dc', '#e4ddce'], r); g.fillStyle = '#9a9488'; g.fillRect(7, 0, 2, s); for (let y = 0; y < s; y += 3) { g.fillStyle = '#c8c0b0'; g.fillRect(0, y, 7, 1); g.fillRect(9, y + 1, 7, 1); } for (let y = 0; y < s; y += 4) g.clearRect(r() < 0.5 ? 0 : 14, y, 2, 2); }, { glowAmt: 0.3, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  inkLimb: () => mat('h43inkLimb', 16, (g, s, r) => { fill(g, s, ['#16162a', '#1c1c32', '#121224'], r); g.fillStyle = 'rgba(140,150,255,0.25)'; g.fillRect(2, 0, 2, s); grain(g, s, r, 3, 0.12); }, { glowAmt: 0.14 }),
  spat: () => mat('h43spat', 16, (g, s, r) => { fill(g, s, ['#eee8da', '#e4ddcc'], r); g.fillStyle = '#15110e'; g.fillRect(0, s - 5, s, 5); for (const x of [3, 8, 13]) { g.fillStyle = '#8a8476'; g.fillRect(x, 3, 1, 1); } }, { glowAmt: 0.3 }),
  drip: () => glowM('h43drip', '#14143a'),

  // 🎈 Twistle the Wind-Up: faded candy balloons (dusty pink + mint), a butter-yellow balloon head, a brass key
  balloonPink: () => mat('h43balPink', 16, (g, s, r) => { fill(g, s, ['#d49aa0', '#cc9098', '#dca6aa'], r); g.fillStyle = 'rgba(255,240,240,0.55)'; g.fillRect(3, 2, 2, 9); g.fillRect(5, 2, 1, 3); grain(g, s, r, 2, 0.1); }, { glowAmt: 0.28 }),
  balloonMint: () => mat('h43balMint', 16, (g, s, r) => { fill(g, s, ['#94c4b0', '#8abaa6', '#a0ccba'], r); g.fillStyle = 'rgba(240,255,250,0.55)'; g.fillRect(3, 2, 2, 9); g.fillRect(5, 2, 1, 3); grain(g, s, r, 2, 0.1); }, { glowAmt: 0.28 }),
  knot: () => mat('h43knot', 8, (g, s, r) => { fill(g, s, ['#b07a80', '#a0707a'], r); }, { glowAmt: 0.2 }),
  balloonHead: () => mat('h43balHead', 32, (g, s, r) => { fill(g, s, ['#e6d088', '#dec67e', '#ecd894'], r, 2); g.fillStyle = 'rgba(255,255,235,0.5)'; g.fillRect(4, 3, 3, 10); g.fillRect(7, 3, 2, 3); grain(g, s, r, 5, 0.1); }, { glowAmt: 0.3 }),
  balloonFace: () => mat('h43balFace', 32, (g, s, r) => {
    fill(g, s, ['#e6d088', '#dec67e', '#ecd894'], r, 2);
    pieEye(g, 5, 5, 8, 10); pieEye(g, 19, 5, 8, 10);
    g.fillStyle = '#15110e'; g.fillRect(4, 3, 4, 1); g.fillRect(10, 2, 3, 1); g.fillRect(19, 2, 3, 1); g.fillRect(24, 3, 4, 1); // arched brows
    // a round, singing "O" mouth with a painted smile around it
    g.fillStyle = '#9a3a3a'; g.beginPath(); g.ellipse(16, 23, 9, 5, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#15110e'; g.beginPath(); g.ellipse(16, 23, 4, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(200,80,80,0.4)'; g.fillRect(2, 18, 4, 3); g.fillRect(26, 18, 4, 3);
    g.fillStyle = 'rgba(255,255,235,0.5)'; g.fillRect(3, 2, 2, 6);
    grain(g, s, r, 6, 0.12);
  }, { glowAmt: 0.32 }),
  hatStripe: () => mat('h43hatStripe', 16, (g, s, r) => { for (let x = 0; x < s; x++) { g.fillStyle = (x >> 2) % 2 ? '#e8dcc0' : '#8e3a3a'; g.fillRect(x, 0, 1, s); } grain(g, s, r, 3, 0.12); }, { glowAmt: 0.24 }),
  tin: () => mat('h43tin', 16, (g, s, r) => { fill(g, s, ['#4a7a8a', '#42707e', '#528494'], r); g.fillStyle = '#c8a050'; g.fillRect(0, 0, s, 2); g.fillRect(0, s - 2, s, 2); for (let x = 1; x < s; x += 4) { g.fillStyle = '#e8dcc0'; g.fillRect(x, 6, 2, 4); } }, { glowAmt: 0.22 }),
  keyBow: () => mat('h43keyBow', 32, (g, s) => {
    g.fillStyle = '#c8a050';
    for (const cx of [9, 23]) { g.beginPath(); g.arc(cx, 16, 8, 0, Math.PI * 2); g.fill(); }
    g.fillRect(9, 13, 14, 6);
    g.globalCompositeOperation = 'destination-out'; for (const cx of [9, 23]) { g.beginPath(); g.arc(cx, 16, 4, 0, Math.PI * 2); g.fill(); } g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffe6a0'; g.fillRect(5, 9, 3, 2); g.fillRect(19, 9, 3, 2);
    g.fillStyle = '#7a5a20'; g.fillRect(9, 22, 14, 1);
  }, { glowAmt: 0.32, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
};

// ───────── 🐴 Clip-Clop Cornelius ─────────
// a faded cream-and-tan rubber-hose mule on four noodle legs with white-gloved "hooves", an ink-brush mane, a boater hat
// and a bow tie. It bounds along in springy cartoon hops, and its neck S-T-R-E-T-C-H-E-S way up to peek over walls.
function clipClop() {
  const g = new THREE.Group();
  const fur = P.muleFur(), cream = P.muleCream(), face = P.muleFace(), muzF = P.muzzleFront(), mane = P.mane(), glove = P.glove(), tooth = P.tooth(), straw = P.straw(), band = P.hatBand(), bow = P.bowtie(), ink = P.ink();
  const eyeMat = eyeM('#fff6d8');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 1.3, 0);
  bx(body, 0.7, 0.62, 1.3, fur, 0, 0, 0);
  bx(body, 0.52, 0.1, 1.0, cream, 0, -0.32, 0.02); // cream belly
  bx(body, 0.74, 0.5, 0.5, fur, 0, 0.04, 0.5); // a deep chest
  // four noodle legs: thigh + shin + a big white glove with a cuff (a cartoon hoof)
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const a = pv(body, sx * 0.24, -0.22, sz * 0.5);
    bx(a, 0.17, 0.48, 0.17, fur, 0, -0.24, 0);
    const b = pv(a, 0, -0.48, 0);
    bx(b, 0.15, 0.44, 0.15, fur, 0, -0.22, 0);
    const c = pv(b, 0, -0.44, 0);
    bx(c, 0.26, 0.07, 0.28, glove, 0, 0.02, 0); bx(c, 0.24, 0.13, 0.32, glove, 0, -0.08, 0.04); // cuff + puffy glove
    return { a, b, c, front: sz > 0, side: sx };
  });
  // a whisk-brush tail
  const tail = pv(body, 0, 0.18, -0.66); bx(tail, 0.08, 0.08, 0.3, fur, 0, 0, -0.14); const tuft = pv(tail, 0, 0, -0.28); bx(tuft, 0.2, 0.36, 0.06, mane, 0, -0.14, -0.02);
  // the stretchy neck: 5 links that slide apart (their boxes stretch to fill the gap)
  const neckBase = pv(body, 0, 0.26, 0.62);
  bx(neckBase, 0.5, 0.12, 0.12, bow, 0, -0.04, 0.12); bx(neckBase, 0.12, 0.14, 0.08, bow, 0, -0.04, 0.2); // the bow tie
  const links = []; let lp = neckBase;
  for (let i = 0; i < 5; i++) {
    const L = pv(lp, 0, i ? 0.16 : 0.06, i ? 0.03 : 0);
    const box = keep(bx(L, 0.27 - i * 0.012, 0.26, 0.27 - i * 0.012, fur, 0, 0.12, 0));
    const tuftB = keep(bx(L, 0.08, 0.3, 0.1, mane, 0, 0.14, -0.16));
    links.push({ L, box, tuftB });
    lp = L;
  }
  const head = pv(lp, 0, 0.28, 0.02);
  bx(head, 0.46, 0.42, 0.46, fronted(fur, face), 0, 0.18, 0.02); // skull with the big eye patch on its front
  bx(head, 0.36, 0.3, 0.5, fronted(cream, muzF), 0, 0.02, 0.42); // a long muzzle with nostrils and a grin
  bx(head, 0.34, 0.3, 0.06, fronted(cream, muzF), 0, 0.02, 0.665);
  for (const sd of [-1, 1]) bx(head, 0.09, 0.13, 0.05, tooth, sd * 0.05, -0.17, 0.62); // two big buck teeth
  const jaw = pv(head, 0, -0.12, 0.22);
  bx(jaw, 0.32, 0.08, 0.44, cream, 0, -0.04, 0.2); bx(jaw, 0.26, 0.04, 0.36, glowM('h43gum', '#3a0c10'), 0, 0.01, 0.2);
  for (let i = 0; i < 5; i++) bx(jaw, 0.045, 0.06, 0.04, tooth, -0.1 + i * 0.05, 0.04, 0.39);
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.07, 0.09, 0.02, eyeMat, sd * 0.105, 0.21, 0.255)));
  for (const sd of [-1, 1]) halo(head, '#fff0c0', 0.22, sd * 0.105, 0.21, 0.28);
  // long floppy ears (2 links) poking out of the boater
  const ears = [-1, 1].map((sd) => { const a = pv(head, sd * 0.17, 0.38, -0.04); bx(a, 0.16, 0.3, 0.08, fur, sd * 0.04, 0.14, 0); const b = pv(a, sd * 0.06, 0.28, 0); bx(b, 0.14, 0.24, 0.07, fur, 0, 0.1, 0); bx(b, 0.08, 0.18, 0.075, cream, 0, 0.09, 0.004); bx(b, 0.08, 0.08, 0.06, fur, 0, 0.25, 0); return { a, b, sd }; });
  bx(head, 0.2, 0.18, 0.08, mane, 0, 0.42, 0.22, 0.3); // a forelock flopping over its brow
  const hat = pv(head, 0.06, 0.42, 0); hat.rotation.z = -0.22;
  bx(hat, 0.58, 0.04, 0.58, straw, 0, 0, 0); bx(hat, 0.36, 0.16, 0.36, straw, 0, 0.1, 0); bx(hat, 0.37, 0.05, 0.37, band, 0, 0.05, 0);
  let ph = Math.random() * 6, neckK = 0;
  return api(g, 2.6, 0.55, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 3), at = s.attack || 0;
    ph += dt * (3 + sp * 2.2);
    // a bounding gallop: front pair together, back pair together, body rocks and squashes
    const fw = Math.sin(ph) * mv, bw = Math.sin(ph + Math.PI * 0.8) * mv;
    legs.forEach(({ a, b, c, front }) => { const w = front ? fw : bw; a.rotation.x = w * 0.85; b.rotation.x = front ? Math.max(0, -w) * 1.0 + 0.05 : -Math.max(0, w) * 0.8 - 0.05; c.rotation.x = -w * 0.4; });
    const bob = Math.abs(Math.sin(ph)) * 0.16 * mv;
    body.position.y = 1.3 + bob + Math.sin(t * 2.1) * 0.02;
    body.rotation.x = Math.sin(ph + 0.6) * 0.12 * mv - (at > 0 ? Math.sin(at * Math.PI) * 0.65 : 0); // rears up to strike
    body.scale.set(1 + (0.08 - bob * 0.5) * mv, 1 - (0.08 - bob * 0.5) * mv, 1);
    tail.rotation.x = 0.4 + Math.sin(t * 5) * 0.25; tail.rotation.y = Math.sin(t * 3.3) * 0.4;
    // the neck stretches: each link slides up, its box grows to fill the gap
    neckK = lerp(neckK, clamp(s.neck || 0, 0, 1), Math.min(1, dt * 5));
    const gap = neckK * 0.95;
    links.forEach(({ L, box, tuftB }, i) => {
      if (i) { L.position.y = 0.16 + gap; box.scale.y = (0.26 + gap) / 0.26; box.position.y = 0.12 - gap / 2; } /* each link's box reaches down to fill the gap below it */
      tuftB.scale.y = box.scale.y; tuftB.position.y = box.position.y + 0.02;
      L.rotation.x = (i === 0 ? 0.55 : -0.06) * (1 - neckK * 0.85) + Math.sin(t * 1.6 + i) * 0.03 * (1 + neckK * 2) - (at > 0 ? Math.sin(at * Math.PI) * 0.1 : 0);
      L.rotation.z = Math.sin(t * 1.3 + i * 0.9) * 0.05 * neckK; /* a wobbly, rubbery sway when stretched */
    });
    // floppy ears, a jaw that never quite shuts
    ears.forEach(({ a, b, sd }) => { a.rotation.z = sd * (0.25 + Math.abs(Math.sin(ph)) * 0.3 * mv); b.rotation.z = sd * (0.3 + Math.sin(t * 4 + sd) * 0.15); a.rotation.x = -0.2 - neckK * 0.4; });
    jaw.rotation.x = 0.12 + Math.max(Math.sin(at * Math.PI) * 0.7, (Math.sin(t * 2.4) * 0.5 + 0.5) * 0.1);
    track(head, s, dt, 0.9, 0.5);
    head.rotation.x -= links.reduce((k, l) => k + l.L.rotation.x, 0) + body.rotation.x; /* keep the face level */
    head.rotation.z = Math.sin(t * 1.1) * 0.1;
  }, head);
}

// ───────── 🎟️ Mister Matinee ─────────
// a theatre mascot with a huge round painted head and a grin that never changes, in a faded usher's jacket, holding
// an "ADMIT ONE" ticket out to you. It NEVER moves while you watch — only in the dark blink of a film flicker. Each
// time the film flickers, it is somewhere closer... standing in a different pose.
const POSES = [
  // [left arm, right arm, lean, head tilt, ticket held out]  (stop-motion "frames")
  { la: [0.2, 0, 0.3], ra: [-1.3, 0, -0.2], lean: 0, tilt: 0.0, el: [-0.3, -0.2] },
  { la: [-0.4, 0, 0.6], ra: [-1.6, 0, -0.5], lean: 0.12, tilt: 0.35, el: [-0.9, -0.1] },
  { la: [-2.6, 0, 0.3], ra: [-0.8, 0, -0.2], lean: -0.05, tilt: -0.3, el: [-0.2, -0.8] },
  { la: [0.3, 0, 0.15], ra: [-2.2, 0, -0.1], lean: 0.2, tilt: 0.6, el: [0, -0.4] },
];
function matinee() {
  const g = new THREE.Group();
  const face = P.mascotFace(), skin = P.mascotSkin(), jacket = P.jacket(), jside = P.jacketSide(), cap = P.capRed(), brass = P.brass(), trou = P.trousers(), shoe = P.shoe(), glove = P.glove(), ticket = P.ticket(), bow = P.bowtie();
  const eyeMat = eyeM('#ffe8b0');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.92, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.17, 0, 0); bx(a, 0.18, 0.46, 0.18, trou, 0, -0.23, 0);
    const b = pv(a, 0, -0.46, 0); bx(b, 0.16, 0.4, 0.16, trou, 0, -0.2, 0);
    bx(b, 0.26, 0.12, 0.42, shoe, 0, -0.42, 0.08); // big round shoes
    return { a, b };
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.6, 0.66, 0.4, [jside, jside, jside, jside, jacket, jside], 0, 0.34, 0);
  bx(torso, 0.64, 0.08, 0.44, brass, 0, 0.02, 0); // a brass belt
  bx(torso, 0.7, 0.1, 0.46, jside, 0, 0.66, 0); // shoulders
  for (const sd of [-1, 1]) bx(torso, 0.2, 0.05, 0.3, brass, sd * 0.28, 0.73, 0); // epaulettes
  bx(torso, 0.3, 0.1, 0.06, bow, 0, 0.62, 0.22); // a little bow tie
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.38, 0.62, 0); bx(a, 0.14, 0.36, 0.14, jside, 0, -0.18, 0); bx(a, 0.15, 0.06, 0.15, brass, 0, -0.34, 0);
    const b = pv(a, 0, -0.36, 0); bx(b, 0.12, 0.3, 0.12, skin, 0, -0.15, 0);
    const hnd = pv(b, 0, -0.32, 0); bx(hnd, 0.24, 0.07, 0.24, glove, 0, 0.05, 0); bx(hnd, 0.22, 0.16, 0.2, glove, 0, -0.06, 0.01);
    for (let k = 0; k < 3; k++) bx(hnd, 0.06, 0.1, 0.06, glove, (k - 1) * 0.07, -0.17, 0.05);
    return { a, b, hnd, sd };
  });
  const tk = pv(arms[1].hnd, 0, -0.26, 0.06); bx(tk, 0.5, 0.5, 0.01, ticket, 0, 0, 0, 1.25, 0, 0); // the ticket it holds out to you
  const neck = pv(torso, 0, 0.72, 0); bx(neck, 0.18, 0.12, 0.18, skin, 0, 0.04, 0);
  const head = pv(neck, 0, 0.1, 0);
  // a big round head: a box with its edges cut off by smaller slabs
  bx(head, 0.92, 0.72, 0.82, fronted(skin, face), 0, 0.46, 0);
  bx(head, 0.76, 0.1, 0.66, skin, 0, 0.87, 0); bx(head, 0.76, 0.08, 0.66, skin, 0, 0.06, 0);
  for (const sd of [-1, 1]) bx(head, 0.08, 0.56, 0.66, skin, sd * 0.49, 0.46, 0);
  bx(head, 0.16, 0.14, 0.12, glowM('h43nose', '#a83a32'), 0, 0.46, 0.45); // a round red nose
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.08, 0.02, eyeMat, sd * 0.22, 0.56, 0.415)));
  for (const sd of [-1, 1]) halo(head, '#ffd890', 0.2, sd * 0.22, 0.56, 0.43);
  const capP = pv(head, -0.1, 0.92, 0); capP.rotation.z = 0.2;
  bx(capP, 0.42, 0.2, 0.42, cap, 0, 0.1, 0); bx(capP, 0.1, 0.06, 0.1, brass, 0, 0.23, 0); bx(capP, 0.02, 0.5, 0.02, glowM('h43strap', '#15110e'), 0.22, -0.2, 0.2, 0, 0, 0.3);
  let pk = 0, last = -1;
  const cur = { la: [0, 0, 0], ra: [0, 0, 0], lean: 0, tilt: 0, el: [0, 0] };
  return api(g, 2.4, 0.5, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.5), at = s.attack || 0;
    // a stop-motion figure: no breathing, no sway. When the pose changes it SNAPS to it (no in-between frames)
    const pi = ((s.pose | 0) % 4 + 4) % 4;
    if (pi !== last) { last = pi; Object.assign(cur, JSON.parse(JSON.stringify(POSES[pi]))); }
    arms.forEach(({ a, b, sd }, i) => { const p = i ? cur.ra : cur.la; a.rotation.set(p[0], 0, sd * (Math.abs(p[2]) + 0.08)); b.rotation.x = cur.el[i]; });
    torso.rotation.x = cur.lean; head.rotation.z = cur.tilt;
    // (if it is ever pushed into walking — a guardian — it walks stiffly)
    pk += dt * (2 + sp * 2);
    legs.forEach(({ a, b }, i) => { const w = Math.sin(pk + i * Math.PI) * mv; a.rotation.x = w * 0.5; b.rotation.x = Math.max(0, -w) * 0.6; });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a }) => { a.rotation.x = lerp(a.rotation.x, -2.4, k); }); torso.rotation.x = lerp(cur.lean, 0.35, k); }
    // only the eyes move: they follow you, slowly
    const ly = clamp(s.lookYaw || 0, -0.6, 0.6), lpch = clamp(s.lookPitch || 0, -0.4, 0.4);
    pupils.forEach((p, i) => { p.position.x = (i ? 1 : -1) * 0.22 + ly * 0.05; p.position.y = 0.56 - lpch * 0.04; });
    void t;
  }, head);
}

// ───────── 📄 Paperthin Pete ─────────
// a flat paper cut-out of a cheerful old cartoon fellow (newsboy cap, overalls, big shoes), its pieces joined with
// brass paper fasteners so the arms and legs swing like a paper puppet. The back is plain cardboard with tape.
// Turned edge-on to you it is just a thin line — almost invisible.
function paperPiece(key, w, h, size, shape, paint) {
  const front = mat(key + 'F', size, (g, s, r) => { shape(g, s, '#e8dcb8'); g.globalCompositeOperation = 'source-atop'; paint(g, s, r); grain(g, s, r, 6, 0.1); g.fillStyle = 'rgba(120,80,30,0.08)'; g.fillRect(0, 0, s, s); g.globalCompositeOperation = 'source-over'; }, { glowAmt: 0.3, transparent: true, alphaTest: 0.5 });
  const back = mat(key + 'B', size, (g, s, r) => { g.save(); g.translate(s, 0); g.scale(-1, 1); shape(g, s, '#8e7652'); g.restore(); g.globalCompositeOperation = 'source-atop'; dots(g, s, ['#7a6444', '#a08862'], 30, r, 2, 1); g.fillStyle = 'rgba(230,220,180,0.75)'; g.fillRect(0, Math.floor(s * 0.4), s, Math.max(2, Math.floor(s / 10))); g.globalCompositeOperation = 'source-over'; }, { glowAmt: 0.16, transparent: true, alphaTest: 0.5 });
  const edge = P.paperEdge(); /* (edges are invisible: edge-on, there is nearly nothing to see) */
  return { mats: [edge, edge, edge, edge, front, back], w, h };
}
const roundRect = (g, x, y, w, h, rr) => { g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.closePath(); };
function paperPete() {
  const g = new THREE.Group();
  const T = 0.035; // paper thickness
  const ink = '#15110e';
  const outline = (g2, fn) => { g2.strokeStyle = ink; g2.lineWidth = 2; fn(); g2.stroke(); };
  const headP = paperPiece('h43peteHead', 0.78, 0.84, 64, (c, s, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(32, 38, 26, 24, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(32, 16, 24, 11, 0, 0, Math.PI * 2); c.fill(); c.fillRect(6, 14, 52, 10); c.fillRect(32, 18, 30, 6); }, (c, s, r) => {
    c.fillStyle = '#f0d8b4'; c.fillRect(0, 22, s, 42); // skin
    outline(c, () => { c.beginPath(); c.ellipse(32, 38, 25, 23, 0, 0, Math.PI * 2); });
    c.fillStyle = '#5a6a7a'; c.beginPath(); c.ellipse(32, 15, 23, 10, 0, 0, Math.PI * 2); c.fill(); c.fillRect(6, 15, 52, 8); // a faded blue newsboy cap
    c.fillStyle = '#46545f'; c.fillRect(32, 19, 29, 5); c.fillStyle = '#3a4650'; c.fillRect(6, 21, 52, 2);
    c.fillStyle = '#8a9aaa'; c.fillRect(30, 6, 4, 3);
    pieEye(c, 16, 26, 12, 17); pieEye(c, 35, 26, 12, 17);
    c.fillStyle = ink; c.beginPath(); c.ellipse(32, 45, 5, 4, 0, 0, Math.PI * 2); c.fill(); // round nose
    c.fillStyle = '#f4e4c8'; c.fillRect(30, 43, 2, 1);
    grin(c, 12, 49, 40, 10, '#4a1418', '#f8f2e2', 4);
    c.fillStyle = '#4a1418'; c.fillRect(30, 51, 3, 3); // a missing tooth
    c.fillStyle = 'rgba(200,90,70,0.35)'; c.fillRect(10, 44, 6, 4); c.fillRect(48, 44, 6, 4);
  });
  const torsoP = paperPiece('h43peteTorso', 0.66, 0.74, 32, (c, s, col) => { c.fillStyle = col; roundRect(c, 2, 1, 28, 30, 5); c.fill(); }, (c) => {
    c.fillStyle = '#c8a060'; c.fillRect(0, 0, 32, 12); // a faded mustard shirt
    c.fillStyle = '#4e6a8a'; c.fillRect(0, 10, 32, 22); c.fillRect(8, 3, 16, 9); // overalls with a bib
    c.fillStyle = '#4e6a8a'; c.fillRect(6, 0, 3, 10); c.fillRect(23, 0, 3, 10); // straps
    c.fillStyle = '#e6d6a8'; c.fillRect(9, 7, 3, 3); c.fillRect(20, 7, 3, 3); // buttons
    c.fillStyle = '#3a5470'; c.fillRect(12, 15, 8, 6); c.fillStyle = ink; c.fillRect(12, 15, 8, 1); // a pocket
    c.fillStyle = '#3a5470'; c.fillRect(15, 24, 2, 8);
    c.strokeStyle = ink; c.lineWidth = 1; roundRect(c, 2.5, 1.5, 27, 29, 5); c.stroke();
  });
  const upperArmP = paperPiece('h43peteUArm', 0.17, 0.38, 16, (c, s, col) => { c.fillStyle = col; roundRect(c, 3, 0, 10, 16, 4); c.fill(); }, (c) => { c.fillStyle = '#c8a060'; c.fillRect(0, 0, 16, 16); c.strokeStyle = ink; c.lineWidth = 1; roundRect(c, 3.5, 0.5, 9, 15, 4); c.stroke(); });
  const foreArmP = paperPiece('h43peteFArm', 0.26, 0.5, 32, (c, s, col) => { c.fillStyle = col; c.fillRect(11, 0, 10, 18); c.beginPath(); c.ellipse(16, 23, 10, 8, 0, 0, Math.PI * 2); c.fill(); c.fillRect(4, 23, 6, 7); c.fillRect(10, 26, 5, 6); c.fillRect(16, 26, 5, 6); c.fillRect(22, 24, 5, 6); }, (c) => {
    c.fillStyle = '#f0d8b4'; c.fillRect(0, 0, 32, 14);
    c.fillStyle = '#f4efe2'; c.fillRect(0, 14, 32, 18); // a white glove
    c.fillStyle = ink; c.fillRect(11, 14, 10, 1); c.fillRect(13, 19, 1, 3); c.fillRect(16, 19, 1, 3); c.fillRect(19, 19, 1, 3);
    c.strokeStyle = ink; c.lineWidth = 1; c.beginPath(); c.ellipse(16, 23, 9.5, 7.5, 0, 0, Math.PI * 2); c.stroke();
  });
  const thighP = paperPiece('h43peteThigh', 0.22, 0.4, 16, (c, s, col) => { c.fillStyle = col; c.fillRect(2, 0, 12, 16); }, (c) => { c.fillStyle = '#4e6a8a'; c.fillRect(0, 0, 16, 16); c.fillStyle = ink; c.fillRect(2, 0, 1, 16); c.fillRect(13, 0, 1, 16); });
  const shinP = paperPiece('h43peteShin', 0.36, 0.5, 32, (c, s, col) => { c.fillStyle = col; c.fillRect(11, 0, 10, 20); c.beginPath(); c.ellipse(16, 25, 15, 7, 0, 0, Math.PI * 2); c.fill(); }, (c) => {
    c.fillStyle = '#4e6a8a'; c.fillRect(0, 0, 32, 10); c.fillStyle = '#e8dcb8'; c.fillRect(0, 10, 32, 8); c.fillStyle = ink; c.fillRect(11, 10, 1, 9); c.fillRect(20, 10, 1, 9);
    c.fillStyle = '#2a1e16'; c.fillRect(0, 18, 32, 14); // big round shoes
    c.fillStyle = '#6a5040'; c.fillRect(6, 21, 7, 2);
  });
  const brassM = P.brass();
  const eyeMat = eyeM('#fff4d0');
  const piece = (parent, pc, x, y) => { const me = new THREE.Mesh(new THREE.BoxGeometry(pc.w, pc.h, T), pc.mats); me.position.set(x, y, 0); parent.add(me); return me; };
  const brad = (parent, x, y) => bx(parent, 0.05, 0.05, T * 2.2, brassM, x, y, 0);
  const root = pv(g, 0, 0, 0);
  const fig = pv(root, 0, 0, 0); // the whole sheet (it flutters a little)
  const hips = pv(fig, 0, 1.02, 0);
  const torso = pv(hips, 0, 0, 0);
  piece(torso, torsoP, 0, 0.34);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.16, 0.04, -0.004 * sd); piece(a, thighP, 0, -0.18); brad(a, 0, 0);
    const b = pv(a, 0, -0.36, 0.002); piece(b, shinP, 0, -0.22); brad(b, 0, 0);
    return { a, b, sd };
  });
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.3, 0.6, 0.012); piece(a, upperArmP, 0, -0.15); brad(a, 0, 0);
    const b = pv(a, 0, -0.32, 0.004); piece(b, foreArmP, 0, -0.2); brad(b, 0, 0);
    return { a, b, sd };
  });
  const neck = pv(torso, 0, 0.68, 0.008); brad(neck, 0, 0);
  const head = pv(neck, 0, 0, 0);
  piece(head, headP, 0, 0.34);
  // its glowing pupils sit on the painted eyes (paper-thin too)
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.07, 0.004, eyeMat, sd * 0.1, 0.26, T / 2 + 0.003)));
  const halos = [-1, 1].map((sd) => halo(head, '#fff0c0', 0.16, sd * 0.1, 0.26, 0.04));
  let ph = Math.random() * 6, edgeK = 0;
  const a0 = api(g, 2.2, 0.45, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.5), at = s.attack || 0;
    edgeK = lerp(edgeK, clamp(s.edge || 0, 0, 1), Math.min(1, dt * 10));
    ph += dt * (3 + sp * 2.5);
    // a paper-puppet walk: limbs swing round their brass fasteners, in the paper's own plane
    legs.forEach(({ a, b, sd }) => { const w = Math.sin(ph + (sd > 0 ? Math.PI : 0)) * mv; a.rotation.z = w * 0.45 + sd * 0.04; b.rotation.z = Math.max(0, -w * sd) * 0.4 * sd; });
    arms.forEach(({ a, b, sd }) => { const w = Math.sin(ph + (sd > 0 ? 0 : Math.PI)) * (0.15 + mv); a.rotation.z = sd * (0.35 + Math.sin(t * 1.4 + sd) * 0.05) + w * 0.5; b.rotation.z = sd * (0.25 + Math.abs(w) * 0.4); });
    hips.position.y = 1.02 + Math.abs(Math.sin(ph)) * 0.1 * mv;
    torso.rotation.z = Math.sin(ph) * 0.08 * mv;
    head.rotation.z = Math.sin(t * 1.2) * 0.12 + Math.sin(ph * 2) * 0.05 * mv;
    // the sheet flutters (bends back and forth a little, like paper in a draught)
    fig.rotation.x = Math.sin(t * 2.3) * 0.05 + Math.sin(t * 5.1) * 0.02 * mv;
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a, sd }) => { a.rotation.z = lerp(a.rotation.z, sd * 2.6, k); }); head.rotation.x = -k * 0.5; fig.rotation.x -= k * 0.25; }
    // edge-on: its eye glow fades out so nothing gives it away
    for (const h of halos) h.material.opacity = 1 - edgeK;
  }, head);
  return a0;
}

// ───────── 🖋️ Blotto the Inkpot ─────────
// a living glass ink bottle on stubby noodle legs with spats, rubber-hose arms and white gloves, a cork for a hat and a
// quill stuck in its ink. Its face is painted on the label. It leaves sticky ink puddles and lobs ink blobs at you.
function inkpot() {
  const g = new THREE.Group();
  const bottle = P.bottle(), label = P.label(), mouthM = P.mouth(), top = P.inkTop(), cork = P.cork(), quill = P.quill(), limb = P.inkLimb(), glove = P.glove(), spat = P.spat(), drip = P.drip();
  const eyeMat = eyeM('#c8d4ff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.5, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.2, 0, 0); bx(a, 0.15, 0.26, 0.15, limb, 0, -0.13, 0);
    const b = pv(a, 0, -0.26, 0); bx(b, 0.14, 0.14, 0.14, limb, 0, -0.07, 0);
    bx(b, 0.26, 0.14, 0.38, spat, 0, -0.18, 0.06); // big shoes with white spats
    return { a, b };
  });
  const body = pv(hips, 0, 0, 0);
  bx(body, 0.86, 0.84, 0.86, bottle, 0, 0.44, 0); // the square bottle
  bx(body, 0.7, 0.12, 0.7, bottle, 0, 0.92, 0); bx(body, 0.38, 0.2, 0.38, bottle, 0, 1.06, 0); bx(body, 0.46, 0.06, 0.46, bottle, 0, 1.18, 0); // shoulder, neck, lip
  bx(body, 0.34, 0.02, 0.34, top, 0, 1.2, 0); // the ink inside, glinting
  const dripsS = [[-0.43, 0.68, 0.1, 0.3], [0.43, 0.62, -0.2, 0.42], [0.2, 0.7, -0.43, 0.26], [-0.1, 0.6, 0.43, 0.18]];
  for (const [x, y, z, l] of dripsS) bx(body, Math.abs(x) > 0.4 ? 0.02 : 0.07, l, Math.abs(z) > 0.4 ? 0.02 : 0.07, drip, x * 1.02, y - l / 2 + 0.25, z * 1.02); // ink running down its sides
  // the label face: eyes up top, a mouth flap that opens
  const head = pv(body, 0, 0.62, 0.44);
  bx(head, 0.64, 0.34, 0.02, label, 0, 0.04, 0);
  const mouth = pv(head, 0, -0.13, 0.002); const mouthBox = keep(bx(mouth, 0.64, 0.26, 0.02, mouthM, 0, -0.13, 0));
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.07, 0.02, eyeMat, sd * 0.13, 0.03, 0.012)));
  for (const sd of [-1, 1]) halo(head, '#a8b8ff', 0.18, sd * 0.13, 0.03, 0.03);
  // a cork for a hat, tipped to one side, and a quill sticking out of the ink
  const hat = pv(body, 0.05, 1.22, 0); hat.rotation.z = -0.35; bx(hat, 0.3, 0.26, 0.3, cork, 0.02, 0.12, 0);
  const qp = pv(body, -0.1, 1.15, -0.05); qp.rotation.set(-0.25, 0, 0.35); bx(qp, 0.025, 0.95, 0.025, glowM('h43quillShaft', '#d8d0c0'), 0, 0.45, 0); bx(qp, 0.2, 0.7, 0.01, quill, 0.06, 0.6, 0);
  const arms = [-1, 1].map((sd) => {
    const a = pv(body, sd * 0.46, 0.6, 0); bx(a, 0.11, 0.34, 0.11, limb, 0, -0.17, 0);
    const b = pv(a, 0, -0.34, 0); bx(b, 0.1, 0.3, 0.1, limb, 0, -0.15, 0);
    const hnd = pv(b, 0, -0.32, 0); bx(hnd, 0.22, 0.07, 0.22, glove, 0, 0.05, 0); bx(hnd, 0.2, 0.16, 0.18, glove, 0, -0.06, 0.01); bx(hnd, 0.06, 0.1, 0.06, glove, sd * -0.12, -0.02, 0.05);
    return { a, b, sd };
  });
  const blob = keep(bx(arms[1].b, 0.18, 0.18, 0.18, P.drip(), 0, -0.48, 0.05)); blob.visible = false; // the ink blob it is about to throw
  let ph = Math.random() * 6;
  return api(g, 1.75, 0.5, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 2.2), at = s.attack || 0, th = s.throwing || 0;
    ph += dt * (3.5 + sp * 3);
    // a waddling, sloshing walk: the bottle rocks side to side on its little legs
    legs.forEach(({ a, b }, i) => { const w = Math.sin(ph + i * Math.PI) * mv; a.rotation.x = w * 0.8; b.rotation.x = Math.max(0, -w) * 0.8; });
    body.rotation.z = Math.sin(ph) * 0.12 * mv + Math.sin(t * 1.5) * 0.03;
    body.rotation.x = Math.sin(t * 1.1) * 0.03;
    hips.position.y = 0.5 + Math.abs(Math.sin(ph)) * 0.06 * mv;
    body.scale.set(1 + Math.sin(t * 2.4) * 0.015, 1 - Math.sin(t * 2.4) * 0.015, 1 + Math.sin(t * 2.4) * 0.015); // breathing glass
    arms.forEach(({ a, b, sd }, i) => { const w = Math.sin(ph + i * Math.PI + Math.PI) * (0.2 + mv); a.rotation.x = w * 0.7; a.rotation.z = sd * (0.3 + Math.sin(t * 1.7 + i) * 0.08); b.rotation.x = -0.5 - Math.abs(w) * 0.4; });
    // throwing: the right arm winds back, then flings
    blob.visible = th > 0 && th < 0.6;
    if (th > 0) { const k = th < 0.6 ? th / 0.6 : 1 - (th - 0.6) / 0.4; arms[1].a.rotation.x = th < 0.6 ? lerp(0, 2.2, k) : lerp(-2.6, 0, 1 - k); arms[1].b.rotation.x = -0.3; }
    if (at > 0 && !(th > 0)) { const k = Math.sin(at * Math.PI); arms.forEach(({ a }) => { a.rotation.x = -2.2 * k; }); body.rotation.x = 0.3 * k; }
    // the label mouth: a big grin that opens wide to snap
    mouthBox.scale.y = 1 + Math.max(Math.sin(at * Math.PI) * 0.6, (Math.sin(t * 2) * 0.5 + 0.5) * 0.08);
    mouth.position.y = -0.13 - (mouthBox.scale.y - 1) * 0.12;
    hat.rotation.z = -0.35 + Math.sin(ph) * 0.08 * mv;
    qp.rotation.z = 0.35 + Math.sin(t * 2.6) * 0.06;
    pupils.forEach((p, i) => { p.position.x = (i ? 1 : -1) * 0.13 + clamp(s.lookYaw || 0, -0.6, 0.6) * 0.03; });
  }, head);
}

// ───────── 🎈 Twistle the Wind-Up ─────────
// a performer twisted out of faded party balloons, with a butter-yellow balloon head, a tiny striped top hat, a tin
// music box on its chest and a big brass wind-up key in its back. While wound it bounces fast and its warped tune
// plays; then it slows... stops... and has to crank its key back up (that is the moment to shoot it).
function twistle() {
  const g = new THREE.Group();
  const pink = P.balloonPink(), mint = P.balloonMint(), knot = P.knot(), headM = P.balloonHead(), face = P.balloonFace(), stripe = P.hatStripe(), tin = P.tin(), glove = P.glove(), brass = P.brass(), keyBow = P.keyBow();
  const eyeMat = eyeM('#fff0c8');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.98, 0);
  // balloon sausage limbs: two fat segments with a pinched knot between
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.17, 0, 0); bx(a, 0.2, 0.44, 0.2, mint, 0, -0.24, 0); bx(a, 0.1, 0.08, 0.1, knot, 0, -0.48, 0);
    const b = pv(a, 0, -0.5, 0); bx(b, 0.19, 0.4, 0.19, pink, 0, -0.2, 0);
    bx(b, 0.24, 0.1, 0.34, glove, 0, -0.43, 0.05); // white button shoes
    return { a, b };
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.5, 0.42, 0.4, pink, 0, 0.24, 0); bx(torso, 0.18, 0.1, 0.18, knot, 0, 0.48, 0); bx(torso, 0.56, 0.4, 0.44, mint, 0, 0.72, 0); // two fat balloons
  bx(torso, 0.3, 0.24, 0.12, tin, 0, 0.66, 0.26); // a tin music box on its chest
  const crank = pv(torso, 0.17, 0.66, 0.3); bx(crank, 0.03, 0.03, 0.06, brass, 0, 0, 0.02); bx(crank, 0.03, 0.12, 0.03, brass, 0, 0.05, 0.05); bx(crank, 0.06, 0.04, 0.06, brass, 0, 0.11, 0.06);
  // the big wind-up key in its back (turns!)
  const key = pv(torso, 0, 0.66, -0.24); bx(key, 0.06, 0.06, 0.2, brass, 0, 0, -0.08); bx(key, 0.6, 0.6, 0.02, keyBow, 0, 0, -0.2);
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.36, 0.84, 0); bx(a, 0.16, 0.38, 0.16, pink, 0, -0.2, 0); bx(a, 0.08, 0.07, 0.08, knot, 0, -0.42, 0);
    const b = pv(a, 0, -0.45, 0); bx(b, 0.15, 0.34, 0.15, mint, 0, -0.17, 0);
    const hnd = pv(b, 0, -0.36, 0); bx(hnd, 0.22, 0.06, 0.22, glove, 0, 0.04, 0); bx(hnd, 0.2, 0.15, 0.18, glove, 0, -0.06, 0.01);
    return { a, b, sd };
  });
  const neck = pv(torso, 0, 0.94, 0); bx(neck, 0.1, 0.1, 0.1, knot, 0, 0.02, 0);
  const head = pv(neck, 0, 0.06, 0);
  bx(head, 0.66, 0.6, 0.6, fronted(headM, face), 0, 0.34, 0);
  bx(head, 0.5, 0.08, 0.46, headM, 0, 0.67, 0); bx(head, 0.5, 0.06, 0.46, headM, 0, 0.02, 0);
  for (const sd of [-1, 1]) bx(head, 0.06, 0.44, 0.46, headM, sd * 0.36, 0.34, 0);
  bx(head, 0.13, 0.13, 0.1, glowM('h43balNose', '#c04a4a'), 0, 0.34, 0.33); // a squeaky red balloon nose
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.05, 0.07, 0.02, eyeMat, sd * 0.16, 0.42, 0.305)));
  for (const sd of [-1, 1]) halo(head, '#ffe8a8', 0.18, sd * 0.16, 0.42, 0.32);
  const hat = pv(head, 0.12, 0.7, 0); hat.rotation.z = -0.25;
  bx(hat, 0.34, 0.03, 0.34, stripe, 0, 0, 0); bx(hat, 0.22, 0.26, 0.22, stripe, 0, 0.14, 0); bx(hat, 0.23, 0.04, 0.23, glowM('h43hatBand2', '#2a1a14'), 0, 0.05, 0);
  let ph = Math.random() * 6, keyA = 0, windK = 1;
  return api(g, 2.35, 0.5, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0;
    windK = lerp(windK, clamp(s.wind ?? 1, 0, 1), Math.min(1, dt * 4));
    const mv = Math.min(1, sp / 3);
    const tk = 0.35 + windK * 0.65; // everything runs slower as it winds down
    ph += dt * (3.5 + sp * 2.6) * tk;
    // the key: spins while wound, slows down with it, and turns BACK in little ratchet jerks while it rewinds
    if (s.rewind) keyA -= dt * 2.2 * (Math.sin(t * 9) > 0 ? 1 : 0.1); else keyA += dt * 7 * windK;
    key.rotation.z = keyA;
    crank.rotation.z = -keyA * 0.7;
    // a bouncy, squeaky balloon walk
    const bounce = Math.abs(Math.sin(ph)) * 0.18 * mv;
    hips.position.y = 0.98 + bounce + (s.rewind ? -0.08 : 0);
    torso.scale.set(1 + (0.1 * mv - bounce) * 0.3, 1 - (0.1 * mv - bounce) * 0.3, 1);
    legs.forEach(({ a, b }, i) => { const w = Math.sin(ph + i * Math.PI) * mv; a.rotation.x = w * 0.75; b.rotation.x = Math.max(0, -w) * 0.9; a.rotation.z = (i ? -1 : 1) * 0.05; });
    arms.forEach(({ a, b, sd }, i) => {
      const w = Math.sin(ph + i * Math.PI + Math.PI) * (0.25 + mv);
      a.rotation.x = w * 0.7 * tk; a.rotation.z = sd * (0.35 + Math.sin(t * 2 * tk + i) * 0.12 * tk); b.rotation.x = -0.4 - Math.abs(w) * 0.3;
      if (windK < 0.5) { a.rotation.z = lerp(a.rotation.z, sd * 0.1, 1 - windK * 2); a.rotation.x = lerp(a.rotation.x, 0.15, 1 - windK * 2); } // arms droop as it runs down
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a }) => { a.rotation.x = -2.0 * k; }); torso.rotation.x = 0.25 * k; } else torso.rotation.x = (1 - windK) * 0.3; // slumps forward when run down
    track(head, s, dt, 0.8, 0.4);
    head.rotation.z = Math.sin(t * 3 * tk) * 0.18 * tk + (1 - windK) * 0.45; // a sing-song head bob... then a sad droop
    if (s.rewind) head.rotation.z += Math.sin(t * 9) > 0 ? 0.04 : -0.04; // jerks with each click of the key
  }, head);
}

export const HORROR5_BUILDERS = { clipClop, matinee, paperPete, inkpot, twistle };
