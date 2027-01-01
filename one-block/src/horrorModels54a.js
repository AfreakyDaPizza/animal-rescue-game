// 😱 v54a redesigns (kid, Issue #41, 2027-01-01: "make the blood expander, the stiltskull, the stilt ram, the lurking
// gargoyle ... more terrifying a whole new redesign"). Same art kit as horrorModels.js (32 px canvas textures, glowing eyes +
// halos, faint night self-glow, static parts merged per material by bake(), heads that track you with s.lookYaw / s.lookPitch).
// These builders win over the older ones in horrorModels.js / horrorModels2.js / horrorModels3.js (see buildMonster).
//  · 🩸 The Blood Expander — the KID'S OWN DRAWING: a bright red blocky humanoid covered in thin dark-red + pale vein lines,
//    small black oval eyes with a white shine, a huge tall gaping mouth that fills its whole chest (jagged white teeth and
//    strands inside), long wide arms. Near you it swells up (s.inflate), its lid-like head tips back and the mouth GAPES.
//    No blood / gore: it is just red, and it still bursts into harmless red dust (monsters.js).
//  · 🕷️ Stiltskull — a cracked, bleached giant skull (deep dark sockets with pinpoint red eyes, a hanging jaw of long
//    splintered teeth, nailed iron bands, tattered rags swaying underneath) high up on 6 spider legs of lashed black sticks
//    whose knees rise ABOVE the skull. Twitchy head, chattering jaw.
//  · 🐐 The Stilt Ram — a starved, too-tall ram: ribs and spine showing through patchy matted wool, jutting hip bones, a
//    long bare skull face, huge ridged spiral horns, forward-set glowing slit-pupil eyes that STARE, a jaw that hangs open.
//    s.charge = wind-up (head drops, eyes burn hotter, hoof scrapes).
//  · 🗿 Lurking Gargoyle — a gaunt crouching stone demon wrapped in its own wings like a cloak. Asleep (s.alert false) it is
//    a dead statue (dark cracks, dim eyes, the head only creeps round a tiny bit). Awake: the cracks all over it glow like
//    embers, eyes burn, the wings unfold, the long needle-toothed jaw opens.
// Each api also gets `rig` (named pivots) for the EVO forms (evoFormsB.js / evoFormsC.js).
import * as THREE from 'three';
import { mat, glowM, bx, pv, keep, halo, api, track, fill, dots, crack } from './horrorModels.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const jerk = (v, n = 4) => Math.round(v * n) / n; /* snap a smooth swing into twitchy steps */
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
const eyeM = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

// triangles (local space) as one mesh: wing membranes. uv = planar
function tris(parent, m, list, x = 0, y = 0, z = 0) {
  const pos = [], uv = [];
  for (const [a, b, c] of list) for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); uv.push(p[2] * 0.6 + p[0] * 0.6, p[1] * 0.6); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); parent.add(me);
  return me;
}
// thin wandering lines (veins / roots / cracks) drawn as 1 px random walks
function veins(g, s, r, cols, n, len) {
  for (let k = 0; k < n; k++) {
    g.fillStyle = cols[k % cols.length];
    let x = Math.floor(r() * s), y = Math.floor(r() * s), dx = r() < 0.5 ? 1 : -1, dy = r() < 0.5 ? 1 : 0;
    for (let i = 0; i < len; i++) {
      g.fillRect((x + s) % s, (y + s) % s, 1, 1);
      if (r() < 0.35) { dx = Math.floor(r() * 3) - 1; dy = Math.floor(r() * 3) - 1; if (!dx && !dy) dx = 1; }
      x += dx; y += dy;
    }
  }
}
// a segment box from a to b (local space), w × w thick
const UPV = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3(), tq = new THREE.Quaternion();
function seg(parent, m, a, b, w, d = w) {
  tv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = tv.length();
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, L, d), m);
  me.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  tq.setFromUnitVectors(UPV, tv.normalize()); me.quaternion.copy(tq);
  parent.add(me);
  return me;
}

// ───────── textures ─────────
const T = {
  // 🩸 Blood Expander (kid's drawing): bright red, thin dark-red + pale vein lines all over
  beSkin: () => mat('h54beSkin', 32, (g, s, r) => { fill(g, s, ['#d81616', '#cc1212', '#e21c1c', '#d01414'], r, 2); dots(g, s, ['#b00c0c', '#e83030'], 18, r, 2, 2); veins(g, s, r, ['#6a0406', '#7a0608', '#f29a9a', '#ffc4c4'], 7, 26); }, { glowAmt: 0.26 }),
  beSkinDark: () => mat('h54beSkinD', 32, (g, s, r) => { fill(g, s, ['#a80c0c', '#9a0a0a', '#b21010'], r, 2); veins(g, s, r, ['#4a0204', '#e07a7a'], 5, 22); }, { glowAmt: 0.2 }),
  beMouth: () => mat('h54beMouth', 32, (g, s, r) => {
    fill(g, s, ['#5a080c', '#4e060a', '#620a0e', '#48060a'], r, 2);
    g.fillStyle = '#f4ecec'; /* the kid's jagged white lines inside the mouth */
    for (let k = 0; k < 3; k++) { let x = 5 + k * 10 + Math.floor(r() * 3); for (let y = 1; y < s - 1; y++) { g.fillRect(x, y, 1, 1); if (y % 3 === 0) x += r() < 0.5 ? 1 : -1; if (r() < 0.08) { g.fillRect(x + 1, y, 2, 1); } } }
    veins(g, s, r, ['#2a0204', '#8a1418'], 5, 18);
  }, { glowAmt: 0.42 }),
  beLip: () => mat('h54beLip', 16, (g, s, r) => { fill(g, s, ['#6a0a0c', '#5a080a', '#7a0c10'], r); }, { glowAmt: 0.2 }),
  tooth: () => mat('h54tooth', 16, (g, s, r) => { fill(g, s, ['#f6f0e6', '#ece4d4', '#fffaf2'], r); g.fillStyle = '#c8bca4'; g.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.5 }),
  // 🕷️ Stiltskull
  bone: () => mat('h54bone', 32, (g, s, r) => { fill(g, s, ['#d8ceb4', '#cfc4a8', '#e0d7bf', '#c6ba9c'], r, 2); for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(120,100,70,0.18)'; g.fillRect(0, y + Math.floor(r() * 2), s, 1); } crack(g, s, '#5a4a36', r, 3); dots(g, s, ['#a89878', '#8a7a5e'], 14, r, 1, 2); }, { glowAmt: 0.3 }),
  boneDark: () => mat('h54boneD', 32, (g, s, r) => { fill(g, s, ['#a89a7c', '#9a8c6e', '#b2a486'], r, 2); crack(g, s, '#3a3024', r, 3); dots(g, s, ['#6a5c44'], 12, r, 2, 1); }, { glowAmt: 0.22 }),
  stick: () => mat('h54stick', 32, (g, s, r) => { fill(g, s, ['#1e1a18', '#24201c', '#181614', '#2a2420'], r, 2); for (let x = 0; x < s; x += 4) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, 0, 1, s); g.fillStyle = 'rgba(120,100,80,0.16)'; g.fillRect(x + 2, 0, 1, s); } dots(g, s, ['#3a322a'], 10, r, 1, 3); }, { glowAmt: 0.14 }),
  rope: () => mat('h54rope', 16, (g, s, r) => { for (let x = 0; x < s; x++) for (let y = 0; y < s; y++) { g.fillStyle = (x + y * 2) % 4 < 2 ? '#7a6644' : '#4e3e28'; g.fillRect(x, y, 1, 1); } }, { glowAmt: 0.16 }),
  iron: () => mat('h54iron', 16, (g, s, r) => { fill(g, s, ['#2a2624', '#322c28', '#24201e'], r); dots(g, s, ['#6a3a1e', '#7a4424'], 10, r, 2, 1); }, { glowAmt: 0.12 }),
  rag: () => mat('h54rag', 16, (g, s, r) => { fill(g, s, ['#1c1816', '#221e1a', '#161210'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(90,80,60,0.25)'; g.fillRect(0, y, s, 1); } g.clearRect(Math.floor(r() * s), s - 4, 3, 4); }, { glowAmt: 0.1, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  // 🐐 Stilt Ram
  wool: () => mat('h54wool', 32, (g, s, r) => { fill(g, s, ['#a8a090', '#9a9282', '#b4ac9c', '#8a8272'], r, 2); for (let i = 0; i < 30; i++) { g.fillStyle = r() < 0.5 ? '#6a6256' : '#c8c0ae'; const x = Math.floor(r() * s), y = Math.floor(r() * s); g.fillRect(x, y, 1, 3 + Math.floor(r() * 3)); } dots(g, s, ['#4a443a', '#5a5246'], 16, r, 2, 2); }, { glowAmt: 0.2 }),
  hide: () => mat('h54hide', 32, (g, s, r) => { fill(g, s, ['#8e847a', '#847a70', '#968c80', '#7c7268'], r, 2); for (let y = 2; y < s; y += 5) { g.fillStyle = 'rgba(30,24,20,0.45)'; g.fillRect(0, y, s, 2); g.fillStyle = 'rgba(210,200,180,0.2)'; g.fillRect(0, y + 2, s, 1); } dots(g, s, ['#5a5248'], 10, r, 2, 1); }, { glowAmt: 0.2 }),
  ramBone: () => mat('h54ramBone', 32, (g, s, r) => { fill(g, s, ['#d6ccb6', '#cac0a8', '#e0d8c4'], r, 2); crack(g, s, '#6a5c48', r, 2); dots(g, s, ['#9a8e76'], 10, r, 1, 1); }, { glowAmt: 0.32 }),
  horn: () => mat('h54horn', 16, (g, s, r) => { fill(g, s, ['#5e4e3a', '#54462f', '#6a5842'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#2e2418'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.14 }),
  hornLight: () => mat('h54hornL', 16, (g, s, r) => { fill(g, s, ['#8a7a5e', '#7e6e54', '#968668'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#4a3c2a'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.18 }),
  shank: () => mat('h54shank', 16, (g, s, r) => { fill(g, s, ['#8a8076', '#80766c', '#948a7e'], r); for (let x = 1; x < s; x += 4) { g.fillStyle = 'rgba(40,32,26,0.35)'; g.fillRect(x, 0, 1, s); } dots(g, s, ['#5a5248'], 5, r, 1, 2); }, { glowAmt: 0.2 }),
  hoof: () => mat('h54hoof', 16, (g, s, r) => { fill(g, s, ['#141010', '#1a1414', '#100c0c'], r); }, { glowAmt: 0.06 }),
  // 🗿 Gargoyle: weathered stone with moss + lichen
  stone: () => mat('h54stone', 32, (g, s, r) => { fill(g, s, ['#6a6862', '#625f5a', '#73706a', '#5a5853'], r, 2); dots(g, s, ['#4a4844', '#85827a'], 24, r, 2, 1); dots(g, s, ['#4a5a2e', '#56663a', '#3e4e28'], 10, r, 3, 2); dots(g, s, ['#a8a070'], 5, r, 2, 2); crack(g, s, '#2e2c28', r, 3); }, { glowAmt: 0.16 }),
  stoneDark: () => mat('h54stoneD', 32, (g, s, r) => { fill(g, s, ['#46443f', '#3e3c38', '#4c4a45'], r, 2); dots(g, s, ['#2e2c28', '#5a5852'], 16, r, 2, 1); dots(g, s, ['#3a4a26'], 6, r, 2, 2); crack(g, s, '#1e1c1a', r, 2); }, { glowAmt: 0.12 }),
  wingSkin: () => mat('h54wing', 32, (g, s, r) => { fill(g, s, ['#55534e', '#4c4a46', '#5c5a54'], r, 2); veins(g, s, r, ['#34322e', '#2a2824'], 6, 30); dots(g, s, ['#4a5a2e'], 5, r, 3, 2); }, { glowAmt: 0.12, side: THREE.DoubleSide }),
  fang: () => mat('h54fang', 16, (g, s, r) => { fill(g, s, ['#cfc8b6', '#c2baa6', '#dad4c4'], r); }, { glowAmt: 0.35 }),
};
const dark = () => glowM('h54dark', '#070505');
const black = () => glowM('h54black', '#050404');

// ═════════════ 🩸 The Blood Expander (kid's drawing) ═════════════
function bloodExpander() {
  const g = new THREE.Group();
  const skin = T.beSkin(), skinD = T.beSkinDark(), mouth = T.beMouth(), lip = T.beLip(), tooth = T.tooth(), blk = black();
  const strand = glowM('h54beStrand', '#f2e6e6');
  const veinM = new THREE.MeshBasicMaterial({ color: '#ff6a6a', toneMapped: false }); /* own copy: raised veins glow brighter as it swells */
  const eyeMat = eyeM('#ffffff'); /* the white shine in each black eye */
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.74, 0);
  bx(hips, 0.86, 0.2, 0.54, skin, 0, 0.02, 0);
  // short thick blocky legs
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.24, -0.02, 0); bx(th, 0.34, 0.4, 0.36, skin, 0, -0.18, 0);
    const kn = pv(th, 0, -0.36, 0); bx(kn, 0.3, 0.3, 0.32, skin, 0, -0.14, 0);
    const ft = pv(kn, 0, -0.3, 0); bx(ft, 0.36, 0.1, 0.5, skinD, 0, -0.03, 0.07); for (let k = 0; k < 3; k++) bx(ft, 0.09, 0.08, 0.08, skinD, (k - 1) * 0.12, -0.04, 0.34);
    return { th, kn, ft };
  });
  // the torso: a thick red frame around a mouth that fills the whole chest
  const torso = pv(hips, 0, 0.08, 0);
  bx(torso, 0.96, 0.24, 0.6, skin, 0, 0.12, 0); /* belly under the mouth */
  for (const sd of [-1, 1]) { bx(torso, 0.2, 0.72, 0.6, skin, sd * 0.38, 0.6, 0); bx(torso, 0.3, 0.24, 0.62, skin, sd * 0.5, 0.86, -0.01); } /* sides + shoulders */
  bx(torso, 0.58, 0.72, 0.3, skin, 0, 0.6, -0.15); /* back */
  bx(torso, 0.58, 0.72, 0.03, mouth, 0, 0.6, 0.015); /* the back wall of the mouth: dark red + jagged white lines */
  bx(torso, 0.56, 0.03, 0.3, mouth, 0, 0.255, 0.15); /* mouth floor */
  for (const sd of [-1, 1]) bx(torso, 0.03, 0.7, 0.3, mouth, sd * 0.275, 0.6, 0.15);
  for (const sd of [-1, 1]) bx(torso, 0.05, 0.74, 0.05, lip, sd * 0.29, 0.6, 0.3); /* the dark rim round the mouth */
  bx(torso, 0.64, 0.05, 0.05, lip, 0, 0.245, 0.3);
  // jagged white strands stretched across inside the mouth
  for (const [x, z] of [[-0.15, 0.1], [0.04, 0.16], [0.18, 0.08]]) { let y = 0.28; let xx = x; while (y < 0.9) { const ny = Math.min(0.94, y + 0.13), nx = xx + (hash(x * 9 + y) - 0.5) * 0.1; seg(torso, strand, [xx, y, z], [nx, ny, z], 0.014); y = ny; xx = nx; } }
  // little jagged teeth on the inside edges of the mouth
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) bx(torso, 0.1, 0.045, 0.05, tooth, sd * 0.24, 0.36 + k * 0.16, 0.27, 0, 0, sd * (0.3 + (k % 2) * 0.3));
  const jaw = pv(torso, 0, 0.27, 0.25); /* the lower teeth (they drop a bit when it gapes) */
  for (let k = 0; k < 6; k++) { const h = 0.1 + hash(k * 3.7) * 0.12; bx(jaw, 0.065, h, 0.05, tooth, -0.22 + k * 0.088, h / 2, 0, 0, 0, (hash(k) - 0.5) * 0.4); }
  // raised veins all over the torso (they glow brighter as it swells)
  const vein = (p, a, b) => seg(p, veinM, a, b, 0.022);
  for (const sd of [-1, 1]) { vein(torso, [sd * 0.485, 0.2, 0.1], [sd * 0.485, 0.55, -0.05]); vein(torso, [sd * 0.485, 0.55, -0.05], [sd * 0.485, 0.8, 0.12]); vein(torso, [sd * 0.485, 0.45, 0], [sd * 0.485, 0.35, 0.24]); vein(torso, [sd * 0.33, 0.3, 0.305], [sd * 0.45, 0.12, 0.305]); vein(torso, [sd * 0.42, 0.9, 0.305], [sd * 0.36, 0.7, 0.305]); }
  for (const [a, b] of [[[-0.2, 0.3, -0.305], [0.05, 0.75, -0.305]], [[0.05, 0.75, -0.305], [0.2, 0.92, -0.305]], [[0.2, 0.2, -0.305], [0.1, 0.5, -0.305]], [[-0.3, 0.8, -0.305], [-0.1, 0.95, -0.305]]]) vein(torso, a, b);
  // the head: a block with a lid-like hinge at the back (it tips back to GAPE the mouth open)
  const head = pv(torso, 0, 0.96, -0.3);
  bx(head, 0.96, 0.46, 0.62, skin, 0, 0.23, 0.3);
  bx(head, 0.86, 0.1, 0.5, skin, 0, 0.5, 0.28); /* a slightly rounded top */
  bx(head, 0.58, 0.04, 0.3, mouth, 0, 0.0, 0.45); /* roof of the mouth */
  bx(head, 0.66, 0.05, 0.05, lip, 0, 0.02, 0.61);
  for (let k = 0; k < 7; k++) { const h = 0.1 + hash(k * 5.3 + 1) * 0.14; bx(head, 0.06, h, 0.05, tooth, -0.24 + k * 0.08, -h / 2 + 0.01, 0.56, 0, 0, (hash(k + 9) - 0.5) * 0.5); }
  // small black oval eyes high on the head, each with a white shine (kid's design)
  const eyes = [];
  for (const sd of [-1, 1]) {
    bx(head, 0.12, 0.2, 0.03, blk, sd * 0.19, 0.27, 0.615); bx(head, 0.08, 0.26, 0.03, blk, sd * 0.19, 0.27, 0.612); bx(head, 0.16, 0.13, 0.03, blk, sd * 0.19, 0.27, 0.61);
    eyes.push(keep(bx(head, 0.035, 0.06, 0.02, eyeMat, sd * 0.19 - 0.025, 0.32, 0.635)));
    halo(head, '#ffd8d8', 0.14, sd * 0.19 - 0.025, 0.32, 0.64);
  }
  vein(head, [-0.485, 0.05, 0.1], [-0.485, 0.35, 0.45]); vein(head, [0.485, 0.1, 0.5], [0.485, 0.38, 0.2]); vein(head, [-0.3, 0.555, 0.1], [0.1, 0.555, 0.4]); vein(head, [0.05, 0.3, 0.615], [0.02, 0.44, 0.615]);
  // long wide arms reaching out, big blunt hands, pale vein strands dangling
  const arms = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.6, 0.86, 0); bx(sh, 0.28, 0.28, 0.3, skin, 0, 0, 0);
    const up = pv(sh, 0, 0, 0); bx(up, 0.26, 0.64, 0.28, skin, 0, -0.32, 0); vein(up, [sd * 0.135, -0.05, 0.05], [sd * 0.135, -0.55, -0.04]);
    const fo = pv(up, 0, -0.62, 0); bx(fo, 0.24, 0.66, 0.26, skin, 0, -0.33, 0); vein(fo, [0, -0.05, 0.135], [0.04, -0.6, 0.135]);
    for (const [x, z, l] of [[sd * 0.1, 0.06, 0.55], [-sd * 0.08, -0.08, 0.42]]) seg(fo, strand, [x, -0.3, z], [x + sd * 0.02, -0.3 - l, z + 0.02], 0.01);
    const hand = pv(fo, 0, -0.66, 0); bx(hand, 0.32, 0.24, 0.3, skin, 0, -0.1, 0.02);
    const fingers = pv(hand, 0, -0.2, 0.02); for (let k = 0; k < 3; k++) { bx(fingers, 0.085, 0.24, 0.1, skin, (k - 1) * 0.1, -0.12, 0.04); bx(fingers, 0.07, 0.06, 0.08, skinD, (k - 1) * 0.1, -0.26, 0.06); }
    bx(fingers, 0.085, 0.18, 0.1, skin, -sd * 0.17, -0.02, 0.1, 0, 0, -sd * 0.5); /* thumb */
    return { sh, up, fo, hand, fingers, sd };
  });
  let ph = Math.random() * 6, inf = 0, tw = 0, twT = 1 + Math.random() * 2;
  const base = new THREE.Color('#ff5a5a'), hot = new THREE.Color('#ffd0d0');
  const H0 = 2.18;
  const out = api(g, H0, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.2), atk = Math.sin(at * Math.PI);
    inf = lerp(inf, s.inflate || 0, Math.min(1, dt * 6));
    ph += dt * (2.2 + sp * 2.4);
    // a heavy, lurching waddle
    legs.forEach(({ th, kn }, i) => { const w = Math.sin(ph + i * Math.PI) * mv; th.rotation.x = w * 0.55; kn.rotation.x = Math.max(0, -w) * 0.7; });
    hips.position.y = 0.74 + Math.abs(Math.sin(ph)) * 0.05 * mv;
    // twitch: every few seconds the whole upper body snaps a little to one side
    twT -= dt; if (twT <= 0) { twT = 1.2 + hash(t) * 3; tw = (hash(t + 3) - 0.5) * 0.5; }
    tw *= Math.max(0, 1 - dt * 5);
    const k = 1 + inf * 0.55, tremble = inf > 0.4 ? Math.sin(t * 38) * 0.012 * inf : 0;
    torso.scale.set(k + tremble, 1 + inf * 0.32 - tremble, k * 0.92 + tremble);
    torso.rotation.z = Math.sin(ph) * 0.07 * mv + jerk(tw, 6) * 0.3;
    torso.rotation.x = 0.06 * mv - atk * 0.12;
    // arms: swing low and wide; when swelling they lift out to the sides; attack = both arms swing in to grab
    arms.forEach(({ up, fo, fingers, sd }, i) => {
      const sw = Math.sin(ph + (i ? 0 : Math.PI)) * mv;
      up.rotation.z = sd * (0.55 + inf * 0.6 - atk * 0.35) + Math.sin(t * 1.3 + i) * 0.04;
      up.rotation.x = sw * 0.5 - atk * 1.1 - inf * 0.2;
      fo.rotation.x = -0.25 - atk * 0.5 - inf * 0.3;
      fo.rotation.z = -sd * (0.35 + atk * 0.2);
      fingers.rotation.x = 0.2 + atk * 0.6;
    });
    // the mouth GAPES: the head tips back on its hinge and the lower teeth drop
    const gape = clamp(Math.max(atk * 0.75, inf * 0.55) + (sp < 0.2 ? Math.max(0, Math.sin(t * 0.7) - 0.85) * 0.8 : 0), 0, 0.85);
    track(head, s, dt, 0.35, 0.3, 5);
    head.rotation.x -= gape * 0.75;
    head.rotation.z = jerk(tw, 6) * 0.4;
    jaw.position.y = 0.27 - gape * 0.03;
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.6 + inf * 3));
    veinM.color.copy(base).lerp(hot, clamp(inf * 0.85 + pulse * 0.2, 0, 1));
    out.height = H0 + inf * 0.7;
  }, head);
  out.rig = { hips, torso, head, jaw, legs, arms };
  return out;
}

// ═════════════ 🕷️ Stiltskull ═════════════
function stiltskull() {
  const g = new THREE.Group();
  const bone = T.bone(), boneD = T.boneDark(), stick = T.stick(), rope = T.rope(), iron = T.iron(), rag = T.rag(), tooth = T.tooth(), dk = dark();
  const crackM = glowM('h54skCrack', '#120c08'); /* dark cracks (no red: it must never look like blood) */
  const eyeMat = eyeM('#ff2a12');
  const root = pv(g, 0, 0, 0);
  const HUB_Y = 2.45;
  const hub = pv(root, 0, HUB_Y, 0);
  bx(hub, 0.8, 0.26, 0.8, stick, 0, -0.04, 0); bx(hub, 0.95, 0.08, 0.95, iron, 0, 0.08, 0); bx(hub, 0.5, 0.3, 0.5, rope, 0, -0.22, 0);
  // 6 legs: knees rise ABOVE the skull, long lashed-stick shins down to needle points
  const ANG = [0.62, 1.57, 2.52, -0.62, -1.57, -2.52];
  const A = 1.05, PHI = 0.33, FE = 1.75;
  const TI = (HUB_Y + FE * Math.sin(A)) / Math.cos(PHI);
  const legs = ANG.map((ang, i) => {
    const hip = pv(hub, Math.sin(ang) * 0.44, 0, Math.cos(ang) * 0.44);
    hip.rotation.y = ang - Math.PI / 2;
    const fe = pv(hip, 0, 0, 0);
    bx(fe, FE, 0.15, 0.15, stick, FE / 2, 0, 0); bx(fe, FE * 0.8, 0.08, 0.08, stick, FE * 0.45, 0.09, 0.05);
    for (const x of [0.35, 0.95, 1.45]) bx(fe, 0.09, 0.2, 0.2, rope, x, 0, 0);
    const knee = pv(fe, FE, 0, 0);
    bx(knee, 0.24, 0.24, 0.24, boneD, 0, 0, 0); bx(knee, 0.06, 0.34, 0.06, boneD, 0.04, 0.2, 0, 0, 0, -0.5); /* a bone spur sticking up off the knee */
    const ti = pv(knee, 0, 0, 0);
    bx(ti, 0.14, TI * 0.62, 0.14, stick, 0, -TI * 0.31, 0); bx(ti, 0.07, TI * 0.5, 0.07, stick, 0.06, -TI * 0.28, 0.05);
    bx(ti, 0.08, TI * 0.4, 0.08, stick, 0, -TI * 0.8, 0);
    for (const y of [0.25, 0.9, 1.6]) bx(ti, 0.2, 0.09, 0.2, rope, 0, -y, 0);
    bx(ti, 0.12, 0.1, 0.12, iron, 0, -TI * 0.6, 0); bx(ti, 0.05, 0.22, 0.05, iron, 0, -TI + 0.08, 0); /* a needle point */
    return { hip, fe, ti, knee, baseY: hip.rotation.y, group: i % 2 };
  });
  // tattered rags hanging under the skull (they sway)
  const rags = [];
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + 0.3, p = pv(hub, Math.sin(a) * 0.38, -0.2, Math.cos(a) * 0.38); p.rotation.y = a; bx(p, 0.2, 0.9 + hash(k) * 0.7, 0.01, rag, 0, -0.45 - hash(k) * 0.35, 0); rags.push(p); }
  // the skull
  const head = pv(hub, 0, 0.05, 0); head.scale.setScalar(1.18);
  bx(head, 1.24, 0.86, 1.2, bone, 0, 1.08, -0.1); /* cranium */
  bx(head, 1.08, 0.24, 1.08, bone, 0, 1.62, -0.12); bx(head, 0.78, 0.12, 0.8, bone, 0, 1.78, -0.14); /* domed top */
  bx(head, 1.34, 0.2, 0.22, bone, 0, 1.28, 0.56); /* heavy brow */
  for (const sd of [-1, 1]) {
    bx(head, 0.34, 0.32, 0.08, dk, sd * 0.3, 1.0, 0.5); /* deep dark eye sockets */
    bx(head, 0.12, 0.44, 0.2, bone, sd * 0.56, 0.98, 0.52); /* outer socket rim */
    bx(head, 0.4, 0.16, 0.24, bone, sd * 0.38, 0.76, 0.5); /* cheekbone */
    bx(head, 0.16, 0.5, 0.9, boneD, sd * 0.62, 0.62, 0.05); /* jaw muscle plate */
  }
  bx(head, 0.16, 0.42, 0.2, bone, 0, 0.96, 0.56); /* nose bridge */
  bx(head, 0.22, 0.14, 0.06, dk, 0, 0.72, 0.6); bx(head, 0.12, 0.08, 0.06, dk, 0, 0.62, 0.6); /* nasal hole */
  bx(head, 1.0, 0.2, 0.36, bone, 0, 0.52, 0.42); /* upper jaw */
  bx(head, 1.0, 0.36, 0.9, dk, 0, 0.44, -0.02); /* the dark inside of the mouth */
  for (let k = 0; k < 9; k++) { const h = 0.16 + hash(k * 2.3) * 0.2 * (k % 3 === 1 ? 0.45 : 1); bx(head, 0.09, h, 0.08, tooth, -0.42 + k * 0.105, 0.42 - h / 2, 0.55, 0, 0, (hash(k + 4) - 0.5) * 0.25); }
  bx(head, 1.0, 0.07, 0.16, iron, 0, 1.5, 0.48); bx(head, 0.07, 0.07, 1.1, iron, 0.32, 1.74, -0.12); bx(head, 0.07, 0.9, 0.07, iron, -0.66, 1.1, 0.2); /* iron bands */
  for (const [x, y, z] of [[-0.4, 1.5, 0.57], [0.4, 1.5, 0.57], [0.32, 1.8, 0.2], [0.32, 1.8, -0.5], [-0.67, 1.4, 0.24], [-0.67, 0.8, 0.24]]) bx(head, 0.06, 0.06, 0.06, rope, x, y, z);
  // deep dark cracks
  for (const [a, b] of [[[-0.12, 1.86, 0.2], [-0.2, 1.62, 0.5]], [[-0.2, 1.62, 0.5], [-0.08, 1.4, 0.67]], [[0.5, 1.6, 0.35], [0.62, 1.3, 0.3]], [[0.2, 1.38, 0.67], [0.3, 1.18, 0.6]], [[-0.62, 1.4, -0.2], [-0.62, 1.0, -0.5]]]) seg(head, crackM, a, b, 0.035);
  // pinpoint red eyes deep in the sockets
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.06, 0.06, 0.02, eyeMat, sd * 0.3, 0.98, 0.555)));
  const halos = [-1, 1].map((sd) => halo(head, '#ff2a10', 0.26, sd * 0.3, 1.0, 0.57));
  const jaw = pv(head, 0, 0.46, -0.45);
  bx(jaw, 1.1, 0.2, 0.9, bone, 0, -0.14, 0.42); bx(jaw, 0.62, 0.16, 0.16, bone, 0, -0.16, 0.92); bx(jaw, 0.9, 0.04, 0.8, dk, 0, -0.03, 0.44);
  for (const sd of [-1, 1]) bx(jaw, 0.14, 0.34, 0.22, boneD, sd * 0.55, 0.0, 0.05);
  for (let k = 0; k < 8; k++) { const h = 0.14 + hash(k * 7.1) * 0.2; bx(jaw, 0.09, h, 0.08, tooth, -0.37 + k * 0.105, -0.04 + h / 2, 0.86, 0, 0, (hash(k + 1) - 0.5) * 0.3); }
  let ph = Math.random() * 6, tw = 0, twT = 0.5;
  const out = api(g, 4.2, 0.9, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.5), alert = s.alert ? 1 : 0;
    ph += dt * (1 + sp * 1.5);
    legs.forEach(({ hip, fe, ti, baseY, group }) => {
      const p = ph + group * Math.PI, lift = Math.max(0, Math.sin(p)) * mv;
      hip.rotation.y = baseY + Math.cos(p) * 0.26 * mv;
      fe.rotation.z = A + lift * 0.3 + Math.sin(t * 1.3) * 0.02;
      ti.rotation.z = (PHI - A) - lift * 0.45;
    });
    hub.position.y = HUB_Y + Math.abs(Math.sin(ph)) * 0.1 * mv + Math.sin(t * 1.1) * 0.03;
    hub.rotation.z = Math.sin(ph) * 0.04 * mv;
    if (at > 0) { const k = Math.sin(at * Math.PI); for (const i of [0, 3]) { legs[i].fe.rotation.z = A + 0.7 * k; legs[i].ti.rotation.z = (PHI - A) - 1.0 * k; } }
    rags.forEach((p, k) => { p.rotation.x = Math.sin(t * 1.7 + k) * 0.12 + mv * 0.25; p.rotation.z = Math.sin(t * 1.1 + k * 2) * 0.08; });
    // twitchy skull: smooth tracking, then sudden little snaps
    twT -= dt; if (twT <= 0) { twT = (alert ? 0.5 : 1.5) + hash(t) * 2; tw = (hash(t + 1) - 0.5) * 0.6; }
    tw *= Math.max(0, 1 - dt * 4);
    track(head, s, dt, 0.6, 0.3, 3);
    head.rotation.z = Math.sin(t * 0.6) * 0.05 + jerk(tw, 5) * 0.35;
    head.rotation.x += jerk(tw, 5) * -0.15;
    // the jaw hangs open; near you it chatters
    const chat = alert ? (Math.sin(t * 24) > 0.3 ? 0.14 : 0) * (0.5 + 0.5 * Math.sin(t * 1.3)) : 0;
    jaw.rotation.x = 0.18 + chat + Math.sin(at * Math.PI) * 0.6;
    const fl = 0.85 + 0.15 * Math.sin(t * 2.3);
    halos.forEach((h) => h.scale.setScalar(0.26 * fl * (alert ? 1.2 : 1)));
  }, head);
  out.rig = { hub, head, jaw, legs, rags, legLen: TI };
  return out;
}

// ═════════════ 🐐 The Stilt Ram ═════════════
function stiltRam() {
  const g = new THREE.Group();
  const wool = T.wool(), hide = T.hide(), shank = T.shank(), rb = T.ramBone(), horn = T.horn(), hornL = T.hornLight(), hoof = T.hoof(), tooth = T.tooth(), dk = dark();
  const eyeMat = eyeM('#ffb43a');
  const root = pv(g, 0, 0, 0);
  const BODY_Y = 2.68;
  const body = pv(root, 0, BODY_Y, 0);
  // a starved body: hide stretched over ribs, matted wool in patches
  bx(body, 0.5, 0.52, 1.24, hide, 0, -0.02, 0);
  for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) bx(body, 0.05, 0.46, 0.06, rb, sd * 0.26, -0.04, 0.42 - k * 0.13, 0.15, 0, sd * 0.08); /* ribs */
  for (let k = 0; k < 9; k++) bx(body, 0.1, 0.1 + (k % 2) * 0.05, 0.1, rb, 0, 0.28, 0.56 - k * 0.14); /* spine */
  for (const sd of [-1, 1]) { bx(body, 0.16, 0.2, 0.2, rb, sd * 0.24, 0.18, -0.48); bx(body, 0.14, 0.26, 0.22, rb, sd * 0.24, 0.16, 0.44, -0.3, 0, 0); } /* hip bones + shoulder blades */
  for (const [x, y, z, w, h, d] of [[0.2, 0.18, 0.2, 0.34, 0.26, 0.42], [-0.22, 0.12, -0.15, 0.32, 0.3, 0.5], [0, 0.24, -0.5, 0.36, 0.2, 0.3], [0.22, -0.18, -0.35, 0.22, 0.24, 0.3], [-0.2, -0.2, 0.35, 0.24, 0.2, 0.34], [0, 0.22, 0.52, 0.42, 0.22, 0.24]]) bx(body, w, h, d, wool, x, y, z);
  for (let k = 0; k < 9; k++) bx(body, 0.05, 0.22 + hash(k) * 0.3, 0.05, wool, -0.2 + (k % 3) * 0.2, -0.38 - hash(k) * 0.1, -0.45 + Math.floor(k / 3) * 0.4); /* matted strands hanging off */
  const tail = pv(body, 0, 0.12, -0.62); bx(tail, 0.08, 0.3, 0.08, rb, 0, -0.14, -0.02); bx(tail, 0.12, 0.16, 0.1, wool, 0, -0.26, -0.03);
  // 4 far-too-long thin legs, back legs bending backwards, black cloven hooves
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const a = pv(body, sx * 0.2, -0.26, sz * 0.5); bx(a, 0.2, 0.36, 0.24, sz > 0 ? wool : hide, 0, -0.1, 0); bx(a, 0.1, 1.24, 0.1, shank, 0, -0.66, 0);
    const b = pv(a, 0, -1.26, 0); bx(b, 0.15, 0.15, 0.15, rb, 0, 0, 0); bx(b, 0.07, 1.1, 0.07, shank, 0, -0.56, 0);
    const h = pv(b, 0, -1.14, 0); for (const x of [-0.035, 0.035]) bx(h, 0.06, 0.12, 0.15, hoof, x, 0.02, 0.03); bx(h, 0.1, 0.06, 0.08, hoof, 0, 0.1, -0.03);
    return { a, b, h, front: sz > 0, phase: [0, Math.PI, Math.PI, 0][i] };
  });
  // a long neck reaching up and forward with vertebrae showing
  const neck = pv(body, 0, 0.12, 0.6);
  bx(neck, 0.18, 1.1, 0.2, shank, 0, 0.42, 0.26, 0.55); for (let k = 0; k < 7; k++) bx(neck, 0.1, 0.08, 0.1, rb, 0, 0.0 + k * 0.145, -0.08 + k * 0.08, 0.55);
  bx(neck, 0.26, 0.36, 0.3, wool, 0, 0.0, 0.0, 0.5); /* matted ruff */
  const head = pv(neck, 0, 0.92, 0.52); head.scale.setScalar(1.15);
  // a long bare skull face
  bx(head, 0.32, 0.32, 0.34, hide, 0, 0.04, 0.06);
  bx(head, 0.26, 0.22, 0.34, rb, 0, -0.01, 0.31); bx(head, 0.2, 0.17, 0.2, rb, 0, -0.05, 0.56); /* a long bare-bone muzzle, narrowing */
  for (const sd of [-1, 1]) { bx(head, 0.022, 0.05, 0.03, dk, sd * 0.05, -0.04, 0.665, 0, 0, sd * 0.5); bx(head, 0.12, 0.09, 0.04, dk, sd * 0.1, 0.08, 0.27); } /* nostrils, deep sockets (front-set, like a hunter) */
  bx(head, 0.34, 0.06, 0.16, rb, 0, 0.17, 0.22); /* brow ridge */
  for (const sd of [-1, 1]) bx(head, 0.24, 0.07, 0.11, hide, sd * 0.23, 0.02, 0.0, 0, 0.3 * sd, sd * -0.7); /* droopy ears */
  const jaw = pv(head, 0, -0.12, 0.14); bx(jaw, 0.2, 0.06, 0.44, rb, 0, -0.03, 0.2); for (let k = 0; k < 5; k++) bx(jaw, 0.035, 0.05, 0.035, tooth, (k - 2) * 0.035, 0.02, 0.38);
  for (let k = 0; k < 5; k++) bx(head, 0.035, 0.05, 0.035, tooth, (k - 2) * 0.035, -0.15, 0.52);
  for (let k = 0; k < 3; k++) bx(jaw, 0.04, 0.22 + k * 0.08, 0.04, wool, (k - 1) * 0.05, -0.18 - k * 0.03, 0.3); /* beard strands */
  // glowing eyes with horizontal slit pupils
  const eyes = [];
  for (const sd of [-1, 1]) { eyes.push(keep(bx(head, 0.085, 0.045, 0.02, eyeMat, sd * 0.1, 0.08, 0.295))); bx(head, 0.07, 0.014, 0.01, dk, sd * 0.1, 0.08, 0.307); }
  const halos = [-1, 1].map((sd) => halo(head, '#ffa030', 0.24, sd * 0.1, 0.08, 0.31));
  // huge ridged spiral horns (light + dark rings)
  for (const sd of [-1, 1]) { let h = pv(head, sd * 0.13, 0.2, 0.06); h.rotation.order = 'YXZ'; h.rotation.set(0.5, sd * 1.05, 0); for (let k = 0; k < 14; k++) { const w2 = 0.2 - k * 0.011; bx(h, w2, w2, 0.2, k % 2 ? horn : hornL, 0, 0, -0.08); h = pv(h, 0, 0, -0.16); h.rotation.set(-0.5, sd * 0.07, 0); } }
  let ph = Math.random() * 6;
  const amber = new THREE.Color('#ffb43a'), burn = new THREE.Color('#ff3a12');
  const out = api(g, 3.8, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, ch = s.charge || 0, mv = Math.min(1, sp / 2.5), fast = sp > 6 ? 1 : 0;
    ph += dt * (0.9 + sp * (fast ? 0.9 : 1.3));
    legs.forEach(({ a, b, front, phase }) => {
      const p = ph + (fast ? (front ? 0 : Math.PI * 0.6) : phase), w = Math.sin(p) * mv;
      a.rotation.x = w * (fast ? 0.7 : 0.4);
      b.rotation.x = front ? Math.max(0, -w) * -0.6 : Math.max(0, w) * 0.6;
    });
    body.position.y = BODY_Y + Math.abs(Math.sin(ph)) * (fast ? 0.22 : 0.05) * mv + Math.sin(t * 1.1) * 0.02;
    body.rotation.x = fast ? Math.sin(ph * 2) * 0.06 + 0.1 : 0;
    tail.rotation.x = Math.sin(t * 3) * 0.2;
    neck.rotation.x = lerp(-0.1 + Math.sin(t * 0.6) * 0.03, 0.75, Math.max(ch, fast)) + Math.sin(at * Math.PI) * 0.4;
    if (ch > 0) legs[0].a.rotation.x = Math.sin(t * 14) * 0.35 * ch - 0.2 * ch;
    track(head, s, dt, ch > 0 || fast ? 0.2 : 1.1, 0.5, 2.5);
    if (!(ch > 0 || fast) && hash(Math.floor(t * 0.5)) > 0.8) head.rotation.z = Math.sin(t * 0.8) * 0.35; /* now and then it tilts its head, very wrongly */
    else head.rotation.z *= 0.9;
    jaw.rotation.x = 0.12 + Math.sin(t * 0.9) * 0.04 + Math.sin(at * Math.PI) * 0.35 + ch * 0.2;
    const hotK = Math.max(ch, fast);
    eyeMat.color.copy(amber).lerp(burn, hotK);
    halos.forEach((h) => { h.material.color.copy(eyeMat.color); h.scale.setScalar(0.24 + hotK * 0.14); });
  }, head);
  out.rig = { body, neck, head, jaw, legs, tail };
  return out;
}

// ═════════════ 🗿 Lurking Gargoyle ═════════════
function gargoyle() {
  const g = new THREE.Group();
  const st = T.stone(), sd0 = T.stoneDark(), wing = T.wingSkin(), fang = T.fang(), dk = dark();
  const crackM = new THREE.MeshBasicMaterial({ color: '#221c18', toneMapped: false }); /* own copy: the cracks light up when it wakes */
  const eyeMat = eyeM('#3a1408');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 0.7, -0.1);
  const cr = (p, a, b, w = 0.028) => seg(p, crackM, a, b, w);
  // crouched legs: thigh forward, long shin back down, taloned feet
  const legs = [-1, 1].map((s2) => {
    const a = pv(hips, s2 * 0.27, 0, 0); bx(a, 0.26, 0.56, 0.3, st, 0, -0.08, 0.22, -1.1); cr(a, [s2 * 0.135, 0.05, 0.1], [s2 * 0.135, -0.1, 0.4]);
    const b = pv(a, 0, -0.2, 0.46); bx(b, 0.18, 0.56, 0.2, st, 0, -0.27, -0.06, 0.45); bx(b, 0.08, 0.2, 0.08, sd0, 0, 0.02, -0.14, -0.6); /* knee spike */
    const foot = pv(b, 0, -0.52, 0.02); bx(foot, 0.24, 0.1, 0.28, sd0, 0, -0.02, 0.06);
    for (let k = 0; k < 3; k++) { bx(foot, 0.05, 0.05, 0.2, sd0, (k - 1) * 0.08, -0.03, 0.26); bx(foot, 0.035, 0.08, 0.05, fang, (k - 1) * 0.08, -0.06, 0.37, 0.5); }
    bx(foot, 0.05, 0.05, 0.16, fang, 0, -0.02, -0.12, -0.4); /* back talon */
    return [a, b];
  });
  // a gaunt hunched torso with ribs and a spiked spine
  const torso = pv(hips, 0, 0.1, 0);
  bx(torso, 0.56, 0.72, 0.44, st, 0, 0.38, 0.05, 0.3);
  for (let k = 0; k < 4; k++) for (const s2 of [-1, 1]) bx(torso, 0.22, 0.035, 0.34, sd0, s2 * 0.18, 0.2 + k * 0.12, 0.13 + k * 0.03, 0.3, 0, s2 * 0.25); /* ribs, curving down from the breastbone */
  bx(torso, 0.92, 0.24, 0.46, st, 0, 0.8, 0.14, 0.3); /* bony shoulders */
  for (const s2 of [-1, 1]) bx(torso, 0.1, 0.22, 0.1, sd0, s2 * 0.44, 0.96, 0.1, 0, 0, s2 * -0.4); /* shoulder spikes */
  for (let k = 0; k < 6; k++) bx(torso, 0.07, 0.2 - k * 0.015, 0.07, sd0, 0, 0.88 - k * 0.15, -0.2 - k * 0.03, -0.7); /* spine spikes */
  cr(torso, [-0.1, 0.78, 0.36], [0.05, 0.5, 0.3]); cr(torso, [0.05, 0.5, 0.3], [-0.05, 0.2, 0.18]); cr(torso, [0.22, 0.86, 0.38], [0.3, 0.6, 0.3]); cr(torso, [-0.285, 0.55, 0.05], [-0.285, 0.25, -0.05]); cr(torso, [0.285, 0.45, 0.0], [0.285, 0.2, -0.1]);
  // tail with a barbed spade
  let tp = pv(torso, 0, 0.05, -0.26); const tail = [];
  for (let k = 0; k < 5; k++) { bx(tp, 0.12 - k * 0.018, 0.12 - k * 0.018, 0.28, st, 0, 0, -0.14); tail.push(tp); tp = pv(tp, 0, 0, -0.27); }
  bx(tp, 0.03, 0.26, 0.26, sd0, 0, 0, -0.1, 0.78); bx(tp, 0.03, 0.1, 0.2, sd0, 0, 0.1, -0.02, -0.4); bx(tp, 0.03, 0.1, 0.2, sd0, 0, -0.1, -0.02, 0.4);
  // long thin arms resting on the knees, 4 long clawed fingers
  const arms = [-1, 1].map((s2) => {
    const a = pv(torso, s2 * 0.44, 0.8, 0.22); bx(a, 0.15, 0.56, 0.16, st, 0, -0.28, 0); cr(a, [s2 * 0.08, -0.08, 0.02], [s2 * 0.08, -0.4, 0.05], 0.022);
    const b = pv(a, 0, -0.54, 0); bx(b, 0.15, 0.15, 0.15, sd0, 0, 0, -0.02); bx(b, 0.12, 0.5, 0.13, st, 0, -0.25, 0); bx(b, 0.05, 0.18, 0.05, sd0, 0, 0.0, -0.12, -0.9); /* elbow spike */
    const hand = pv(b, 0, -0.5, 0); bx(hand, 0.15, 0.1, 0.12, sd0, 0, -0.03, 0.02);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.04; bx(hand, 0.032, 0.24, 0.035, st, x, -0.18, 0.04); bx(hand, 0.025, 0.12, 0.03, fang, x, -0.34, 0.08, 0.45); }
    return [a, b, hand];
  });
  // wings: arm bone (backwards) → a fan of 4 finger bones with torn membranes between them
  const FING = [[1.45, 1.2], [0.95, 1.35], [0.45, 1.15], [-0.05, 0.9]]; /* angle in the y/-z plane (from straight back, up), length */
  const wings = [-1, 1].map((s2) => {
    const base = pv(torso, s2 * 0.3, 0.86, -0.16);
    bx(base, 0.12, 0.12, 0.7, sd0, 0, 0, -0.35); bx(base, 0.08, 0.2, 0.08, sd0, 0, 0.1, -0.02);
    const tip = pv(base, 0, 0, -0.7); bx(tip, 0.13, 0.13, 0.13, st, 0, 0, 0);
    bx(tip, 0.04, 0.16, 0.04, fang, 0, 0.14, 0.02, 0.4); /* thumb hook */
    const pts = FING.map(([a, L]) => [0, Math.sin(a) * L, -Math.cos(a) * L]);
    for (const p of pts) seg(tip, sd0, [0, 0, 0], p, 0.055);
    const mem = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const A2 = pts[k], B = pts[k + 1], m = [0, (A2[1] + B[1]) * 0.36, (A2[2] + B[2]) * 0.36]; /* scalloped (torn) edge between fingertips */
      mem.push([[0, 0, 0], A2, m], [[0, 0, 0], m, B]);
    }
    const last = pts[pts.length - 1]; mem.push([[0, 0, 0], last, [0, -0.55, 0.45]]);
    tris(tip, wing, mem);
    return { base, tip };
  });
  // the head: long and gaunt, deep sockets, a long needle-toothed jaw, swept-back horns
  const neck = pv(torso, 0, 0.92, 0.32);
  bx(neck, 0.2, 0.2, 0.24, st, 0, 0.0, 0.04);
  const head = pv(neck, 0, 0.08, 0.08);
  bx(head, 0.38, 0.3, 0.36, st, 0, 0.12, 0); /* skull */
  bx(head, 0.42, 0.09, 0.14, sd0, 0, 0.28, 0.16); /* heavy brow */
  bx(head, 0.24, 0.16, 0.34, st, 0, 0.05, 0.32); /* long snout */
  for (const s2 of [-1, 1]) { bx(head, 0.1, 0.08, 0.04, dk, s2 * 0.11, 0.19, 0.18); bx(head, 0.06, 0.18, 0.06, sd0, s2 * 0.15, 0.04, 0.3, 0, 0, s2 * 0.4); bx(head, 0.04, 0.04, 0.04, dk, s2 * 0.05, 0.1, 0.49); } /* sockets, cheek ridges, nostrils */
  for (let k = 0; k < 5; k++) for (const s2 of [-1, 1]) bx(head, 0.022, 0.09 + (k % 2) * 0.03, 0.022, fang, s2 * (0.1 - k * 0.006), -0.06, 0.2 + k * 0.065); /* upper needle teeth */
  const jaw = pv(head, 0, -0.02, 0.06);
  bx(jaw, 0.24, 0.07, 0.42, sd0, 0, -0.05, 0.2); bx(jaw, 0.1, 0.06, 0.08, sd0, 0, -0.08, 0.42);
  for (let k = 0; k < 5; k++) for (const s2 of [-1, 1]) bx(jaw, 0.02, 0.08 + (k % 2) * 0.03, 0.02, fang, s2 * (0.095 - k * 0.006), 0.02, 0.1 + k * 0.065);
  cr(head, [-0.19, 0.24, 0.0], [-0.19, 0.04, 0.12], 0.022); cr(head, [0.05, 0.325, 0.2], [0.12, 0.275, 0.05], 0.022); cr(head, [0.0, 0.135, 0.49], [0.06, 0.02, 0.49], 0.018);
  const eyes = [-1, 1].map((s2) => keep(bx(head, 0.06, 0.035, 0.02, eyeMat, s2 * 0.11, 0.19, 0.205)));
  const halos = [-1, 1].map((s2) => halo(head, '#ff6a1a', 0.22, s2 * 0.11, 0.19, 0.22));
  for (const s2 of [-1, 1]) {
    let h = pv(head, s2 * 0.16, 0.3, -0.06);
    for (let k = 0; k < 5; k++) { bx(h, 0.09 - k * 0.015, 0.22, 0.09 - k * 0.015, k > 2 ? sd0 : st, 0, 0.1, 0); h.rotation.set(k ? -0.42 : -0.8, 0, -s2 * (k ? 0.12 : 0.45)); h = pv(h, 0, 0.2, 0); }
    let h2 = pv(head, s2 * 0.12, 0.3, 0.12); for (let k = 0; k < 3; k++) { bx(h2, 0.05 - k * 0.012, 0.12, 0.05 - k * 0.012, sd0, 0, 0.06, 0); h2.rotation.set(k ? 0.35 : 0.2, 0, -s2 * 0.3); h2 = pv(h2, 0, 0.11, 0); } /* little forward horns */
    bx(head, 0.05, 0.26, 0.12, st, s2 * 0.24, 0.24, -0.06, -0.3, 0, -s2 * 0.75); /* long pointed ears */
  }
  const dim = new THREE.Color('#221c18'), ember = new THREE.Color('#ff5a14'), eyeDim = new THREE.Color('#3a1408'), eyeHot = new THREE.Color('#ff7a1a');
  let wk = 0, ph = Math.random() * 6;
  const out = api(g, 2.2, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, atk = Math.sin(at * Math.PI);
    wk = lerp(wk, s.alert ? 1 : 0, Math.min(1, dt * 3)); /* waking is quick but not instant (the stone "cracks open") */
    ph += dt * (6 + sp);
    const flap = Math.sin(ph * 1.4) * wk;
    wings.forEach(({ base, tip }, i) => {
      const sg = i ? -1 : 1;
      /* asleep: wrapped round its sides like a stone cloak; awake: spread wide and beating */
      base.rotation.set(lerp(-0.35, 0.1 + flap * 0.15, wk), sg * lerp(0.35, 1.25 + flap * 0.45, wk), sg * lerp(0.15, 0.35 + flap * 0.3, wk));
      tip.rotation.set(lerp(1.9, 0.1 - flap * 0.2, wk), sg * lerp(-0.55, 0, wk), 0);
    });
    torso.rotation.x = lerp(0.12, 0.3 + sp * 0.04, wk) + atk * 0.2;
    legs.forEach(([a, b], i) => { a.rotation.x = wk * (0.55 + Math.sin(t * 7 + i) * 0.12); b.rotation.x = -wk * 0.45; });
    tail.forEach((p, k) => { p.rotation.x = lerp(0.6, 0.25 + Math.sin(t * 4 + k) * 0.15, wk); p.rotation.y = lerp(0.3, Math.sin(t * 3 + k) * 0.25, wk); });
    arms.forEach(([a, b, hand], i) => { a.rotation.x = lerp(-0.35, -0.7 - atk * 1.3, wk); a.rotation.z = (i ? 1 : -1) * wk * 0.15; b.rotation.x = lerp(-0.85, -0.5 + atk * 0.4, wk); hand.rotation.x = lerp(0.3, 0.1 + atk * 0.5, wk); });
    jaw.rotation.x = wk * (0.22 + atk * 0.65 + Math.max(0, Math.sin(t * 1.1)) * 0.1);
    crackM.color.copy(dim).lerp(ember, wk * (0.8 + 0.2 * Math.sin(t * 2.2)));
    eyeMat.color.copy(eyeDim).lerp(eyeHot, wk);
    halos.forEach((h) => { h.visible = wk > 0.05; h.scale.setScalar(0.22 * wk); });
    if (wk > 0.5) { track(head, s, dt, 0.8, 0.5, 5); head.rotation.x -= 0.4 * wk + atk * 0.15; } /* the hunched body tips it forward: lift the face to glare at you */
    else { /* a statue... but the head creeps round, very slowly, a tiny bit */ const ty = clamp(s.lookYaw || 0, -0.3, 0.3); head.userData.ly = (head.userData.ly || 0) + (ty - (head.userData.ly || 0)) * Math.min(1, dt * 0.25); head.rotation.set(0.22, head.userData.ly, 0); }
  }, head);
  out.rig = { hips, torso, neck, head, jaw, arms, legs, wings, tail };
  return out;
}

export const HORROR54A_BUILDERS = { bloodExpander, stiltskull, stiltRam, gargoyle };
