// 😱 v39: 5 GIGANTIC monsters (kid, Issue #41: "GIGANTIC monsters ... they look weak in the inside crazy in the outside").
// Our OWN designs and names (not copies of anyone's characters). Same art kit as horrorModels.js (v15): 32 px canvas
// textures, glowing eyes + halo, faint night self-glow, static parts merged per material (bake), heads that track you.
// The models are built at about 3.5–5.3 m and monsters.js scales them up with def.size (2.5–3.3) → 10–14 m tall.
// Each builder returns { group, height, radius, eyes, head, hand, setEyeColor, update(dt, s) }.
//   hand = the pivot of the hand that GRABS (monsters.js hangs a grabbed villager under it).
// Extra update inputs (monsters.js): s.gReach 0..1 (reaching out to grab), s.gHold 0..1 (holding + shaking a villager),
// s.slam (Gravemaw: hands just hit the ground). Lights and eyes glow steadily — nothing strobes or flashes. No gore.
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, stitch } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...opts }); // giants' eyes shine through the fog
const glowHalo = (...a) => { const h = halo(...a); h.material.fog = false; return h; };
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = new THREE.Vector3(0, 1, 0);

// ───────── helpers ─────────
// a box running from point a to point b (bones, claws, ribs)
function seg(parent, a, b, w, d, m) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  const me = bx(parent, w, len, d, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  me.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / len, dy / len, dz / len));
  return me;
}
// a pivot that never moves on its own: hand its boxes to its parent (keeping where they are), so bake() can merge them
function flatten(p) {
  p.updateMatrix();
  const parent = p.parent;
  for (const c of [...p.children]) { c.updateMatrix(); c.matrix.premultiply(p.matrix); c.matrix.decompose(c.position, c.quaternion, c.scale); parent.add(c); }
  parent.remove(p);
}
function streaks(g, s, cols, n, r, maxLen = 10) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 2 + Math.floor(r() * maxLen)); } }
function rivets(g, s, col, dark, step = 8) { for (let x = 3; x < s; x += step) for (let y = 3; y < s; y += step) { g.fillStyle = col; g.fillRect(x, y, 2, 2); g.fillStyle = dark; g.fillRect(x + 1, y + 1, 1, 1); } }
// drifting flecks (smoke / dust) round a model: a tiny Points cloud, updated in place
function flecks(parent, n, color, size, rad, hgt, opacity = 0.85) {
  const pos = new Float32Array(n * 3), a = new Float32Array(n), r = new Float32Array(n), y = new Float32Array(n), sp = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = Math.random() * 6.28; r[i] = rad * (0.4 + Math.random() * 0.8); y[i] = Math.random() * hgt; sp[i] = 0.25 + Math.random() * 0.4; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
  pts.frustumCulled = false; pts.userData.keep = true; parent.add(pts);
  return (dt) => {
    for (let i = 0; i < n; i++) { y[i] += dt * sp[i]; a[i] += dt * 0.3 * (i % 2 ? 1 : -1); if (y[i] > hgt) { y[i] = hgt * 0.15 * Math.random(); r[i] = rad * (0.4 + Math.random() * 0.8); } pos[i * 3] = Math.cos(a[i]) * r[i]; pos[i * 3 + 1] = y[i]; pos[i * 3 + 2] = Math.sin(a[i]) * r[i]; }
    geo.attributes.position.needsUpdate = true;
  };
}

const P = {
  // ⚙️ Maw Spinner: dark blued steel plates with rivets and rust, a wolf skull of black iron
  steel: () => mat('h39steel', 32, (g, s, r) => { fill(g, s, ['#23262c', '#1e2126', '#282c33', '#1a1c21'], r, 2); streaks(g, s, ['#343943', '#14161a'], 14, r, 12); dots(g, s, ['#5a2e1c', '#6a3a22'], 10, r, 2, 1); for (let y = 0; y < s; y += 10) { g.fillStyle = '#121418'; g.fillRect(0, y, s, 1); g.fillStyle = '#3a404a'; g.fillRect(0, y + 1, s, 1); } }, { glowAmt: 0.12 }),
  plate: () => mat('h39plate', 32, (g, s, r) => { fill(g, s, ['#2a2e35', '#252930', '#30353d'], r, 2); rivets(g, s, '#6a707a', '#101216', 8); streaks(g, s, ['#5a2e1c', '#7a3e22'], 8, r, 9); g.fillStyle = '#14161a'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); g.fillStyle = '#454b56'; g.fillRect(0, s - 1, s, 1); }, { glowAmt: 0.13 }),
  wolfSkull: () => mat('h39wolfSkull', 32, (g, s, r) => { fill(g, s, ['#2c2f36', '#262930', '#33373f'], r, 2); streaks(g, s, ['#3e434d', '#16181c'], 10, r, 8); crack(g, s, '#0c0d10', r, 2); dots(g, s, ['#6a3a22'], 6, r, 1, 1); }, { glowAmt: 0.13 }),
  wolfFace: () => mat('h39wolfFace', 32, (g, s, r) => {
    fill(g, s, ['#2c2f36', '#262930', '#33373f'], r, 2);
    g.fillStyle = '#16181c'; g.fillRect(2, 7, 28, 3); // heavy brow plate
    for (const cx of [8, 24]) { g.fillStyle = '#08090b'; g.fillRect(cx - 5, 11, 10, 7); g.fillStyle = '#3a0606'; g.fillRect(cx - 4, 12, 8, 5); } // deep sockets, red-lit
    g.fillStyle = '#16181c'; g.fillRect(15, 10, 2, 14); // a ridge down the middle
    crack(g, s, '#0c0d10', r, 2); rivets(g, s, '#5a606a', '#0c0d10', 14);
  }, { glowAmt: 0.14 }),
  fang: () => mat('h39fang', 16, (g, s, r) => { fill(g, s, ['#ece8dc', '#e0dacb', '#f4f0e6'], r); g.fillStyle = '#a8a08a'; g.fillRect(0, 0, 1, s); g.fillRect(0, 0, s, 2); }, { glowAmt: 0.4 }),
  chain: () => mat('h39chain', 16, (g, s, r) => { fill(g, s, ['#2a2c30', '#202226'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = '#6a6e76'; g.fillRect(4, y, 8, 1); g.fillRect(4, y + 2, 1, 2); g.fillRect(11, y + 2, 1, 2); } dots(g, s, ['#7a3e22'], 6, r, 1, 1); }, { glowAmt: 0.14 }),
  joint: () => mat('h39joint', 16, (g, s, r) => { fill(g, s, ['#3a3f48', '#30343c'], r); g.fillStyle = '#7a808a'; g.fillRect(6, 6, 4, 4); g.fillStyle = '#101216'; g.fillRect(7, 7, 2, 2); }, { glowAmt: 0.14 }),
  mawRed: () => glowM('h39mawRed', '#ff3a20'),
  mawDeep: () => glowM('h39mawDeep', '#4a0604'),
  // 🧤 Mitt Mangler: ink-black stick body, huge puffy white gloves, a cracked porcelain mask
  stick: () => mat('h39stick', 32, (g, s, r) => { fill(g, s, ['#0c0c10', '#101016', '#08080c', '#14141a'], r, 2); streaks(g, s, ['#22222c', '#1c1c24'], 10, r, 14); for (let y = 4; y < s; y += 9) { g.fillStyle = '#2a2a36'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.07 }),
  mitt: () => mat('h39mitt', 32, (g, s, r) => { fill(g, s, ['#f2efe8', '#e8e4da', '#faf8f2', '#e2ddd2'], r, 2); for (const x of [10, 16, 22]) stitch(g, x, 4, x, 20, '#3a3640'); dots(g, s, ['#c8c2b4', '#d4cfc2'], 12, r, 2, 1); dots(g, s, ['#8a8478'], 5, r, 1, 1); g.fillStyle = 'rgba(40,36,44,0.25)'; g.fillRect(0, s - 4, s, 4); }, { glowAmt: 0.42 }),
  mittCuff: () => mat('h39mittCuff', 16, (g, s, r) => { fill(g, s, ['#f4f1ea', '#eae6dc'], r); for (let y = 2; y < s; y += 5) { g.fillStyle = '#c8c2b4'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.42 }),
  porcelain: () => mat('h39porcelain', 64, (g, s, r) => {
    // a sphere map: 64 px around = 360°, 64 px down = 180°. The face is centred at u = 0.25 (x = 16), the +Z side.
    // A creepy old PORCELAIN DOLL face: big painted eyes with lashes, rosy cheeks, a wide red-lipped toothy grin, cracks.
    fill(g, s, ['#efe9df', '#e8e1d5', '#f4efe7', '#e2dbcd'], r, 2);
    dots(g, s, ['#d8d0c0', '#cfc6b4'], 26, r, 2, 1);
    g.fillStyle = 'rgba(110,90,80,0.22)'; g.fillRect(0, 52, s, 12); // grubby underneath
    const ell = (cx, cy, rx, ry, col) => { g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) * (y / ry)))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
    for (const cx of [11, 21]) {
      ell(cx, 23, 4, 3, '#2a1e1e'); // painted outline
      ell(cx, 23, 3, 2, '#f8f6f2'); // white of the eye
      ell(cx, 23, 2, 2, '#3a8a9c'); // a big pale-teal painted iris
      g.fillStyle = '#0a0606'; g.fillRect(cx - 1, 22, 2, 2); // the pupil
      g.fillStyle = '#1a1010'; for (const k of [-3, -1, 1, 3]) g.fillRect(cx + k, 18 + (Math.abs(k) > 2 ? 1 : 0), 1, 2); // painted lashes
      g.fillRect(cx - 4, 20, 9, 1);
      g.fillStyle = '#6a4a40'; g.fillRect(cx - 3, 16, 7, 1); // thin painted brows, arched high
    }
    ell(7, 31, 2, 2, 'rgba(230,110,120,0.55)'); ell(25, 31, 2, 2, 'rgba(230,110,120,0.55)'); // rosy cheeks
    // the wide grin: red lips, black inside, square white teeth top and bottom, the corners curling up
    for (let x = 6; x <= 26; x++) {
      const k = (x - 16) / 10, lift = Math.round(k * k * 4), top = 34 - lift, bot = 40 - Math.round(lift * 0.6) + Math.round((1 - k * k) * 1.5);
      g.fillStyle = '#7a141c'; g.fillRect(x, top - 1, 1, bot - top + 3);
      g.fillStyle = '#050304'; g.fillRect(x, top, 1, Math.max(1, bot - top + 1));
      if (Math.abs(k) < 0.95) { g.fillStyle = x % 2 ? '#f6f2e8' : '#dcd6c8'; g.fillRect(x, top, 1, 2); g.fillRect(x, bot - 1, 1, 2); }
    }
    // cracks: one big one from the top of the head down through the right eye to the cheek, a chip missing
    g.fillStyle = '#3e3430';
    let x = 22, y = 0; for (let i = 0; i < 34; i++) { g.fillRect(x, y, 1, 1); y += 1; if (i % 3 === 0) x += r() < 0.5 ? 1 : -1; if (i === 12) { let x2 = x, y2 = y; for (let j = 0; j < 7; j++) { g.fillRect(x2, y2, 1, 1); x2 += 1; y2 += r() < 0.5 ? 1 : 0; } } }
    g.fillStyle = '#2a2220'; g.fillRect(13, 9, 3, 2); g.fillRect(14, 11, 1, 1); // a chipped-off bit
    x = 9; y = 36; for (let i = 0; i < 10; i++) { g.fillRect(x, y, 1, 1); x -= r() < 0.5 ? 1 : 0; y += 1; }
    crack(g, s, '#8a7e74', r, 3);
  }, { glowAmt: 0.34 }),
  dollJoint: () => mat('h39dollJoint', 16, (g, s, r) => { fill(g, s, ['#e8e1d5', '#ded6c8', '#f0eae0'], r); crack(g, s, '#6a5e54', r, 2); g.fillStyle = 'rgba(90,70,60,0.3)'; g.fillRect(0, 12, s, 4); }, { glowAmt: 0.3 }),
  ruff: () => mat('h39ruff', 16, (g, s, r) => { fill(g, s, ['#4a0c14', '#3a0a10', '#5a1018', '#2e080c'], r); for (let x = 0; x < s; x += 2) { const l = Math.floor(r() * 6); g.clearRect(x, s - l, 2, l); } }, { glowAmt: 0.08, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  // 💀 Gravemaw Colossus: brown old bone, cracked, with moss growing on it
  bone: () => mat('h39bone', 32, (g, s, r) => { fill(g, s, ['#7a6448', '#6e5a40', '#86704f', '#665238'], r, 2); streaks(g, s, ['#5a4630', '#94805e'], 14, r, 8); crack(g, s, '#2e2418', r, 4); for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 26); g.fillStyle = ['#3e5a24', '#4a6a2a', '#35501e'][i % 3]; g.fillRect(x, y, 4 + Math.floor(r() * 5), 2 + Math.floor(r() * 3)); } dots(g, s, ['#5a7a30', '#2e4418'], 14, r, 1, 1); }, { glowAmt: 0.14 }),
  skullTop: () => mat('h39skullTop', 32, (g, s, r) => { fill(g, s, ['#7a6448', '#6e5a40', '#86704f'], r, 2); for (let i = 0; i < 9; i++) { const x = Math.floor(r() * 26), y = Math.floor(r() * 26); g.fillStyle = ['#3e5a24', '#4a6a2a', '#35501e', '#56782e'][i % 4]; g.fillRect(x, y, 5 + Math.floor(r() * 6), 3 + Math.floor(r() * 4)); } crack(g, s, '#2e2418', r, 5); dots(g, s, ['#6a8a36'], 10, r, 1, 1); }, { glowAmt: 0.14 }),
  graveFace: () => mat('h39graveFace', 32, (g, s, r) => {
    fill(g, s, ['#7a6448', '#6e5a40', '#86704f'], r, 2);
    for (const cx of [9, 23]) { g.fillStyle = '#3a2c1c'; g.fillRect(cx - 6, 8, 12, 11); g.fillStyle = '#020202'; g.fillRect(cx - 5, 9, 10, 9); } // huge hollow black eye holes
    g.fillStyle = '#020202'; g.fillRect(14, 19, 4, 5); g.fillRect(15, 24, 2, 1); // the nose hole
    crack(g, s, '#2e2418', r, 4);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#3e5a24'; g.fillRect(Math.floor(r() * 28), Math.floor(r() * 5), 4, 2); }
  }, { glowAmt: 0.16 }),
  moss: () => mat('h39moss', 16, (g, s, r) => { fill(g, s, ['#3e5a24', '#4a6a2a', '#35501e', '#56782e'], r); dots(g, s, ['#6a8a36', '#2a3e16'], 14, r, 1, 1); for (let x = 0; x < s; x += 2) { const l = Math.floor(r() * 5); g.clearRect(x, s - l, 2, l); } }, { glowAmt: 0.12, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  boneTooth: () => mat('h39boneTooth', 16, (g, s, r) => { fill(g, s, ['#c8b892', '#bcaa82', '#d2c4a0'], r); g.fillStyle = '#6a5a3e'; g.fillRect(0, 0, 1, s); g.fillRect(0, s - 2, s, 2); }, { glowAmt: 0.25 }),
  socket: () => glowM('h39socket', '#020202'),
  // 🟥 Crimson Hush: shaggy ink-black brush strokes, a cracked red mask
  shag: () => mat('h39shag', 32, (g, s, r) => {
    g.clearRect(0, 0, s, s);
    // long vertical brush strokes, ragged at the bottom, with gaps between them
    for (let x = 0; x < s; x += 2) { if (r() < 0.18) continue; const top = Math.floor(r() * 4), len = s - top - Math.floor(r() * 12); g.fillStyle = ['#060608', '#0c0c10', '#101016', '#08080a'][Math.floor(r() * 4)]; g.fillRect(x, top, 2, len); if (r() < 0.4) { g.fillStyle = '#1e1e26'; g.fillRect(x, top + Math.floor(r() * len), 1, 3 + Math.floor(r() * 6)); } }
  }, { glowAmt: 0.06, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide }),
  inkBody: () => mat('h39inkBody', 32, (g, s, r) => { fill(g, s, ['#07070a', '#0b0b0f', '#050507', '#101015'], r, 2); streaks(g, s, ['#1c1c24', '#16161c'], 16, r, 14); }, { glowAmt: 0.05 }),
  redMask: () => mat('h39redMask', 32, (g, s, r) => {
    fill(g, s, ['#8a1414', '#7a1010', '#961a18', '#6e0c0c'], r, 2);
    dots(g, s, ['#a82a24', '#5a0808'], 18, r, 2, 1);
    // two deep black eye holes (a little lopsided), and a small closed slit of a mouth
    g.fillStyle = '#3a0404'; g.fillRect(4, 9, 10, 9); g.fillRect(18, 10, 10, 9);
    g.fillStyle = '#000000'; g.fillRect(5, 10, 8, 7); g.fillRect(19, 11, 8, 7);
    g.fillStyle = '#2a0202'; g.fillRect(12, 25, 8, 1);
    // cracks running across the mask
    g.fillStyle = '#2a0404';
    let x = 14, y = 0; for (let i = 0; i < 30; i++) { g.fillRect(x, y, 1, 1); y += 1; x += r() < 0.35 ? (r() < 0.5 ? -1 : 1) : 0; if (y > 31) break; }
    x = 0; y = 20; for (let i = 0; i < 12; i++) { g.fillRect(x, y, 1, 1); x += 1; y += r() < 0.5 ? -1 : 0; }
    crack(g, s, '#3a0606', r, 3);
  }, { glowAmt: 0.34 }),
  redMaskSide: () => mat('h39redMaskSide', 16, (g, s, r) => { fill(g, s, ['#6e0c0c', '#5a0808', '#7a1010'], r); crack(g, s, '#2a0404', r, 2); }, { glowAmt: 0.18 }),
  // 👤 The Tall Grin: pure black, with a soft smoky edge
  shadow: () => mat('h39shadow', 32, (g, s, r) => { fill(g, s, ['#030304', '#050507', '#020203', '#070709'], r, 2); dots(g, s, ['#111116', '#0c0c10'], 20, r, 1, 2); }, { glowAmt: 0.02 }),
  claw: () => mat('h39claw', 16, (g, s, r) => { fill(g, s, ['#050506', '#0a0a0c'], r); g.fillStyle = '#26262e'; g.fillRect(0, 0, 1, s); }, { glowAmt: 0.06 }),
  grinWhite: () => glowM('h39grinWhite', '#f4f6ff', { fog: false }),
};

// ════════════════════ ⚙️ Maw Spinner ════════════════════
// A giant of dark steel: a wolf-like blocky iron skull with red eyes, a tall torso that splits open down the front
// into a huge VERTICAL MAW lined with white teeth (a red glow inside), and 6 long jointed spider arms ending in big
// flat block hands: 4 walk, 2 grab. Rusty chains hang off it and sway.
function mawSpinner() {
  const g = new THREE.Group();
  const steel = P.steel(), plate = P.plate(), skull = P.wolfSkull(), face = P.wolfFace(), fang = P.fang(), chain = P.chain(), joint = P.joint(), red = P.mawRed(), deep = P.mawDeep();
  const eyeMat = eyeM('#ff2a20');
  const root = pv(g, 0, 0, 0);
  const body = pv(root, 0, 2.5, 0);
  // pelvis + spine
  bx(body, 0.8, 0.36, 0.6, plate, 0, 0.0, -0.05); bx(body, 0.34, 0.3, 0.34, joint, 0, 0.3, -0.1);
  // the chest: a back shell + two front "doors" that open into the maw
  bx(body, 1.12, 1.42, 0.5, steel, 0, 1.0, -0.2);
  bx(body, 1.16, 0.12, 0.8, plate, 0, 0.32, 0.02); bx(body, 1.16, 0.12, 0.8, plate, 0, 1.68, 0.02); // top + bottom rims of the maw
  // inside: dark red flesh-coloured metal (not flesh: a furnace glow), a bright core, rows of teeth top and bottom
  bx(body, 1.0, 1.26, 0.06, deep, 0, 1.0, 0.07);
  const core = keep(bx(body, 0.18, 0.7, 0.04, red, 0, 1.0, 0.11));
  const coreHalo = glowHalo(body, '#ff3a20', 1.6, 0, 1.0, 0.16);
  for (let k = 0; k < 7; k++) { bx(body, 0.07, 0.16, 0.07, fang, -0.42 + k * 0.14, 1.55, 0.3); bx(body, 0.07, 0.16, 0.07, fang, -0.35 + k * 0.12, 0.45, 0.3); } // inner teeth rows
  const doors = [-1, 1].map((sd) => {
    const d = pv(body, sd * 0.56, 1.0, 0.36);
    bx(d, 0.54, 1.3, 0.12, plate, -sd * 0.27, 0, 0);
    bx(d, 0.12, 1.36, 0.16, steel, -sd * 0.04, 0, -0.02); // hinge rib
    for (let k = 0; k < 9; k++) { const l = 0.1 + (k % 3) * 0.05; bx(d, l, 0.07, 0.07, fang, -sd * (0.54 + l / 2 - 0.03), -0.56 + k * 0.14, 0.02); } // teeth along the opening edge
    return d;
  });
  // shoulders: a heavy yoke
  bx(body, 1.6, 0.3, 0.76, plate, 0, 1.86, -0.08);
  for (const sd of [-1, 1]) { bx(body, 0.36, 0.42, 0.6, steel, sd * 0.78, 1.84, -0.08); bx(body, 0.06, 0.5, 0.06, steel, sd * 0.78, 2.12, -0.3, 0.4); } // pauldrons with a spike
  // ⛓️ chains hanging off the yoke and the pelvis (each link a pivot so they sway)
  const chains = [];
  for (const [x, y, z, n] of [[-0.62, 1.7, 0.3, 5], [0.62, 1.7, 0.3, 4], [-0.3, -0.12, 0.25, 4], [0.36, -0.12, 0.22, 3]]) {
    let c = pv(body, x, y, z); const list = [];
    for (let k = 0; k < n; k++) { bx(c, 0.08, 0.16, 0.06, chain, 0, -0.08, 0, 0, k % 2 ? 1.57 : 0, 0); list.push(c); c = pv(c, 0, -0.16, 0); }
    keep(bx(list[list.length - 1], 0.14, 0.14, 0.14, joint, 0, -0.22, 0)); // a heavy shackle at the end
    chains.push(list);
  }
  // head: a wolf-like blocky iron skull on a thick neck
  const neck = pv(body, 0, 2.0, 0.02); bx(neck, 0.34, 0.3, 0.34, joint, 0, 0.1, 0);
  const head = pv(neck, 0, 0.26, 0.05);
  head.scale.setScalar(1.35); // a big wolf skull
  bx(head, 0.62, 0.5, 0.6, fronted(skull, face), 0, 0.18, 0);
  bx(head, 0.36, 0.22, 0.5, skull, 0, 0.0, 0.52); // the long snout
  bx(head, 0.28, 0.05, 0.4, plate, 0, 0.13, 0.5); // snout ridge
  bx(head, 0.14, 0.08, 0.06, glowM('h39nose', '#050506'), 0, 0.12, 0.79);
  bx(head, 0.7, 0.1, 0.16, steel, 0, 0.4, 0.26); // brow
  for (const sd of [-1, 1]) { const e = pv(head, sd * 0.22, 0.42, -0.12); bx(e, 0.16, 0.24, 0.1, skull, 0, 0.12, 0, 0, 0, sd * -0.2); bx(e, 0.08, 0.14, 0.06, skull, sd * -0.02, 0.28, 0, 0, 0, sd * -0.35); flatten(e); } // pointed ears
  for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) bx(head, 0.05, 0.12, 0.05, fang, sd * (0.15 - k * 0.025), -0.14, 0.32 + k * 0.12); // upper fangs
  const jaw = pv(head, 0, -0.1, 0.18); bx(jaw, 0.32, 0.1, 0.56, skull, 0, -0.04, 0.26);
  for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) bx(jaw, 0.05, 0.1, 0.05, fang, sd * (0.12 - k * 0.02), 0.06, 0.14 + k * 0.12);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.13, 0.07, 0.01, eyeMat, sd * 0.155, 0.16, 0.306)));
  for (const sd of [-1, 1]) glowHalo(head, '#ff2a20', 0.42, sd * 0.155, 0.16, 0.32);
  // 🕷️ 6 long jointed arms. 4 walk (spider legs): up and out to a high elbow, then down to a big flat hand on the ground.
  const L1 = 1.4, UPA = 0.72, OUT2 = 0.17;
  const walkers = [[-1, 0.72, 0.12, 0.65, 0], [1, 0.72, 0.12, 0.65, Math.PI], [-1, 0.32, -0.16, -0.7, Math.PI], [1, 0.32, -0.16, -0.7, 0]].map(([sd, sy, sz, fan, phase]) => {
    const a = pv(body, sd * 0.56, sy, sz);
    const shY = 2.5 + sy, L2 = (shY + L1 * Math.sin(UPA)) / Math.cos(OUT2);
    a.userData.z0 = sd * (Math.PI / 2 + UPA); a.userData.y0 = -sd * fan;
    a.rotation.z = a.userData.z0; a.rotation.y = a.userData.y0;
    bx(a, 0.2, L1, 0.2, steel, 0, -L1 / 2, 0); bx(a, 0.26, 0.4, 0.26, plate, 0, -L1 * 0.3, 0);
    const b = pv(a, 0, -L1, 0); b.rotation.z = sd * OUT2 - a.rotation.z;
    bx(b, 0.24, 0.24, 0.24, joint, 0, 0, 0);
    bx(b, 0.15, L2, 0.15, steel, 0, -L2 / 2, 0); bx(b, 0.2, 0.5, 0.2, plate, 0, -L2 * 0.35, 0);
    const hnd = pv(b, 0, -L2, 0);
    bx(hnd, 0.46, 0.1, 0.56, plate, 0, 0.05, 0.06); for (let k = 0; k < 3; k++) bx(hnd, 0.12, 0.08, 0.22, steel, (k - 1) * 0.15, 0.04, 0.42);
    return { a, b, hnd, sd, phase, L2 };
  });
  // the 2 GRABBING arms come from high on the shoulders and hang forward, hands open
  const grabbers = [-1, 1].map((sd) => {
    const a = pv(body, sd * 0.86, 1.72, 0.12);
    bx(a, 0.2, 1.5, 0.2, steel, 0, -0.75, 0); bx(a, 0.28, 0.4, 0.28, plate, 0, -0.35, 0);
    const b = pv(a, 0, -1.5, 0); bx(b, 0.24, 0.24, 0.24, joint, 0, 0, 0); bx(b, 0.16, 1.6, 0.16, steel, 0, -0.8, 0); bx(b, 0.22, 0.4, 0.22, plate, 0, -0.5, 0);
    const hnd = pv(b, 0, -1.6, 0);
    bx(hnd, 0.5, 0.5, 0.14, plate, 0, -0.25, 0); // a big flat block hand (palm faces in)
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hnd, (k - 1.5) * 0.12, -0.5, 0); bx(f, 0.1, 0.36, 0.12, steel, 0, -0.18, 0); bx(f, 0.08, 0.1, 0.1, fang, 0, -0.38, 0.02); fingers.push(f); } // iron fingers, pale tips
    const th = pv(hnd, -sd * 0.26, -0.2, 0.06); bx(th, 0.1, 0.3, 0.1, steel, 0, -0.15, 0); fingers.push(th);
    return { a, b, hnd, fingers, sd };
  });
  let ph = Math.random() * 6;
  const api0 = api(g, 5.3, 0.82, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2), rc = s.gReach || 0, hd = s.gHold || 0;
    ph += dt * (0.6 + sp * 0.32);
    // spider gait: diagonal pairs step together; a lifted arm swings forward
    for (const w of walkers) {
      const c = Math.sin(ph + w.phase), lift = Math.max(0, Math.cos(ph + w.phase)) * mv;
      w.a.rotation.y = w.a.userData.y0 + c * 0.28 * mv * -w.sd;
      w.a.rotation.z = w.a.userData.z0 + w.sd * lift * 0.22;
      w.hnd.rotation.z = -(w.a.rotation.z + w.b.rotation.z);
      w.hnd.rotation.y = -w.a.rotation.y + w.a.userData.y0 * 0.5;
    }
    body.position.y = 2.5 + Math.sin(ph * 2) * 0.05 * mv + Math.sin(t * 0.9) * 0.03;
    body.rotation.z = Math.sin(ph) * 0.03 * mv;
    // the maw: breathes open a crack; opens wide to roar (attack / holding someone)
    const open = Math.max(0.06 + Math.sin(t * 0.8) * 0.04, at > 0 ? Math.sin(at * Math.PI) * 0.9 : 0, hd > 0 ? 0.75 + Math.sin(t * 6) * 0.08 : 0, rc * 0.4);
    doors[0].rotation.y = -open * 1.05; doors[1].rotation.y = open * 1.05;
    core.scale.y = 0.8 + open * 0.5; coreHalo.material.opacity = 0.45 + open * 0.5;
    jaw.rotation.x = 0.08 + Math.max(open * 0.5, at > 0 ? Math.sin(at * Math.PI) * 0.6 : 0);
    // grabbing arms: hang forward and sway; REACH = straight out, fingers open; HOLD = right hand lifted high, shaking
    grabbers.forEach(({ a, b, fingers, sd }, i) => {
      const main = i === 1;
      let ax = -2.0 + Math.sin(t * 0.9 + i) * 0.06 - mv * 0.1, az = sd * 0.42, bxr = 1.75 + Math.sin(t * 1.1 + i) * 0.08; /* mantis pose: elbows up high, forearms folded down */
      if (main && rc > 0) { ax = lerp(ax, -1.45, rc); bxr = lerp(bxr, -0.15, rc); az = lerp(az, sd * 0.25, rc); }
      if (main && hd > 0) { ax = -2.5 + Math.sin(t * 26) * 0.12; bxr = -0.55; az = sd * 0.35 + Math.cos(t * 23) * 0.1; }
      if (!main && (rc > 0 || hd > 0)) { ax = -2.3; bxr = 1.2; }
      if (at > 0 && !hd) { const k = Math.sin(at * Math.PI); ax = lerp(ax, -1.6, k); bxr = lerp(bxr, -0.1, k); }
      a.rotation.set(ax, 0, az); b.rotation.x = bxr;
      const curl = main && hd > 0 ? 1.3 : main && rc > 0 ? -0.3 * rc : 0.35;
      fingers.forEach((f, k) => { f.rotation.x = k < 4 ? curl : 0; f.rotation.z = k === 4 ? -sd * (0.3 + curl * 0.5) : 0; });
    });
    chains.forEach((list, i) => list.forEach((c, k) => { c.rotation.x = Math.sin(t * 1.4 + i + k * 0.5) * 0.12 + mv * 0.15 * Math.sin(ph + k); c.rotation.z = Math.cos(t * 1.1 + i * 2 + k) * 0.08; }));
    track(head, s, dt, 0.8, 0.5, 3);
  }, head);
  api0.hand = grabbers[1].hnd;
  api0.maw = pv(body, 0, 1.0, 0.42); /* 🗻 v41: the middle of the open maw (someone it puts inside sits here; the saws hang here) */
  return api0;
}

// ════════════════════ 🧤 Mitt Mangler ════════════════════
// Tall, black and stick-thin, with arms that hang down past its knees and HUGE puffy white cartoon gloves (4 fingers).
// Its head is a round cracked porcelain mask with big painted eyes and a wide toothy painted grin. (It is not a cat:
// no ears, no whiskers, no nose.) A ragged dark-red ruff round its neck, porcelain ball joints like an old doll.
function mittMangler() {
  const g = new THREE.Group();
  const stick = P.stick(), mitt = P.mitt(), cuff = P.mittCuff(), mask = P.porcelain(), ruff = P.ruff();
  const eyeMat = eyeM('#fff2c8');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 2.3, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.13, 0, 0); bx(a, 0.12, 1.15, 0.12, stick, 0, -0.575, 0);
    const b = pv(a, 0, -1.15, 0); bx(b, 0.2, 0.2, 0.2, P.dollJoint(), 0, 0, 0); bx(b, 0.1, 1.1, 0.1, stick, 0, -0.55, 0); // porcelain ball-joint knee (like an old doll)
    const f = pv(b, 0, -1.1, 0); bx(f, 0.14, 0.1, 0.3, stick, 0, -0.03, 0.08); bx(f, 0.08, 0.07, 0.2, stick, 0, -0.04, 0.3); // long pointy feet
    return { a, b, f };
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.3, 0.2, 0.18, stick, 0, 0.05, 0); bx(torso, 0.14, 0.45, 0.12, stick, 0, 0.35, 0);
  const chest = pv(torso, 0, 0.55, 0);
  bx(chest, 0.38, 0.5, 0.2, stick, 0, 0.25, 0); bx(chest, 0.66, 0.1, 0.18, stick, 0, 0.5, 0);
  for (let k = 0; k < 3; k++) bx(chest, 0.42 - k * 0.04, 0.025, 0.21, glowM('h39rib', '#1c1c26'), 0, 0.12 + k * 0.11, 0.005); // thin ribs showing
  // a ragged black ruff round the neck
  for (let k = 0; k < 10; k++) { const ang = (k / 10) * Math.PI * 2, p = pv(chest, Math.sin(ang) * 0.2, 0.56, Math.cos(ang) * 0.14); p.rotation.y = ang; p.rotation.x = 0.5; bx(p, 0.16, 0.22, 0.02, ruff, 0, -0.08, 0); flatten(p); }
  const neck = pv(chest, 0, 0.55, 0); bx(neck, 0.07, 0.4, 0.07, stick, 0, 0.18, 0);
  const head = pv(neck, 0, 0.66, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), mask); ball.scale.set(1, 1.08, 0.94); head.add(ball);
  // a point on the mask from its texture pixel (so the glowing pupils sit exactly on the painted eyes)
  const onBall = (px, py, out = 1.03) => { const ph = (px / 64) * Math.PI * 2, th = (py / 64) * Math.PI, R = 0.42 * out; return [-Math.cos(ph) * Math.sin(th) * R, Math.cos(th) * R * 1.08, Math.sin(ph) * Math.sin(th) * R * 0.94]; };
  const eyes = [11, 21].map((px) => { const e = keep(bx(head, 0.04, 0.04, 0.02, eyeMat, ...onBall(px, 23))); e.lookAt(e.position.clone().multiplyScalar(2)); return e; }); // glowing pinprick pupils in the painted eyes
  for (const px of [11, 21]) glowHalo(head, '#d8fff8', 0.16, ...onBall(px, 23, 1.06));
  // arms + the HUGE gloves
  const arms = [-1, 1].map((sd) => {
    const a = pv(chest, sd * 0.33, 0.5, 0); bx(a, 0.09, 1.25, 0.09, stick, 0, -0.62, 0);
    bx(a, 0.18, 0.18, 0.18, P.dollJoint(), 0, 0, 0); // ball-joint shoulder
    const b = pv(a, 0, -1.25, 0); bx(b, 0.16, 0.16, 0.16, P.dollJoint(), 0, 0, 0); bx(b, 0.08, 1.2, 0.08, stick, 0, -0.6, 0);
    const hnd = pv(b, 0, -1.2, 0);
    bx(hnd, 0.44, 0.16, 0.42, cuff, 0, -0.02, 0); bx(hnd, 0.4, 0.08, 0.38, cuff, 0, 0.08, 0); // a rolled puffy cuff
    bx(hnd, 0.5, 0.46, 0.28, mitt, 0, -0.32, 0); bx(hnd, 0.44, 0.36, 0.34, mitt, 0, -0.32, 0); // the round puffy palm
    const fingers = [];
    for (let k = 0; k < 3; k++) { const f = pv(hnd, (k - 1) * 0.15, -0.52, 0); bx(f, 0.15, 0.32, 0.17, mitt, 0, -0.14, 0); bx(f, 0.13, 0.1, 0.15, mitt, 0, -0.32, 0); fingers.push(f); }
    const th = pv(hnd, -sd * 0.26, -0.26, 0.06); bx(th, 0.14, 0.26, 0.15, mitt, 0, -0.12, 0); fingers.push(th);
    return { a, b, hnd, fingers, sd };
  });
  let ph = Math.random() * 6;
  const api0 = api(g, 4.3, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.2), rc = s.gReach || 0, hd = s.gHold || 0;
    ph += dt * (0.7 + sp * 0.4);
    const w = Math.sin(ph) * mv;
    legs.forEach(({ a, b, f }, i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.5; b.rotation.x = Math.max(0, -ww) * 0.9 + 0.05; f.rotation.x = -Math.max(0, ww) * 0.3; });
    hips.position.y = 2.3 + Math.abs(Math.cos(ph)) * 0.08 * mv - 0.04;
    // a bouncy, jerky cartoon walk: shoulders roll, the chest leans in
    chest.rotation.x = 0.18 + mv * 0.1; chest.rotation.z = Math.sin(ph) * 0.08 * mv; torso.rotation.y = Math.sin(ph) * 0.12 * mv;
    arms.forEach(({ a, b, fingers, sd }, i) => {
      const main = i === 1;
      let ax = -w * (i ? -0.45 : 0.45) * 1 - 0.1 + Math.sin(t * 1.3 + i) * 0.05, az = sd * 0.12, bxr = -0.25;
      if (main && rc > 0) { ax = lerp(ax, -1.5, rc); bxr = lerp(bxr, -0.05, rc); az = lerp(az, sd * 0.05, rc); }
      if (main && hd > 0) { ax = -2.75 + Math.sin(t * 24) * 0.14; bxr = -0.4; az = sd * 0.2 + Math.cos(t * 21) * 0.1; }
      if (!main && hd > 0) { ax = -0.8; bxr = -1.2; az = sd * 0.3; } // the other hand claps its cheek in glee
      if (at > 0 && !hd) { const k = Math.sin(at * Math.PI); ax = lerp(ax, -1.7, k); bxr = lerp(bxr, 0, k); }
      a.rotation.set(ax, 0, az); b.rotation.x = bxr;
      const curl = main && hd > 0 ? 1.2 : main && rc > 0 ? -0.35 * rc : 0.25 + Math.sin(t * 2 + i) * 0.08;
      fingers.forEach((f, k) => { if (k < 3) f.rotation.x = curl * (1 + (k - 1) * 0.15); else f.rotation.z = -sd * (0.25 + Math.max(0, curl) * 0.4); });
    });
    track(head, s, dt, 1.0, 0.5, 4);
    head.rotation.z += Math.sin(t * 0.7) * 0.18 + (hd > 0 ? Math.sin(t * 9) * 0.12 : 0); // a long, crooked head tilt (and a giggle-shake while it holds someone)
  }, head);
  api0.hand = arms[1].hnd;
  return api0;
}

// ════════════════════ 💀 Gravemaw Colossus ════════════════════
// A huge old skeleton of mossy, cracked brown bone that CRAWLS on its long arms (knees dragging behind). A huge skull
// with black hollow eyes and tiny white pupils, its jaw hanging open. Moss grows over it and hangs in strands.
function gravemaw() {
  const g = new THREE.Group();
  const bone = P.bone(), top = P.skullTop(), face = P.graveFace(), moss = P.moss(), tooth = P.boneTooth(), sock = P.socket();
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, -0.1);
  const body = pv(root, 0, 0, 0); // bobs as it crawls
  // the spine: from the pelvis (back, low) arching up to the shoulders (front, high); vertebrae with spikes, moss
  const P0 = [0, 1.45, -1.35], S0 = [0, 2.3, 0.45];
  const spineAt = (f) => [0, lerp(P0[1], S0[1], Math.sin(f * Math.PI / 2)) + Math.sin(f * Math.PI) * 0.2, lerp(P0[2], S0[2], f)];
  for (let k = 0; k <= 10; k++) { const [x, y, z] = spineAt(k / 10); bx(body, 0.22, 0.18, 0.2, bone, x, y, z); bx(body, 0.07, 0.2, 0.07, bone, x, y + 0.16, z - 0.03, -0.35); if (k % 3 === 1) bx(body, 0.26, 0.05, 0.3, moss, x, y + 0.11, z); }
  // pelvis
  bx(body, 0.9, 0.3, 0.5, bone, 0, P0[1], P0[2]); for (const sd of [-1, 1]) bx(body, 0.34, 0.42, 0.44, bone, sd * 0.44, P0[1] + 0.02, P0[2], 0, 0, sd * 0.45);
  // ribcage hanging under the spine: arched ribs (one broken), moss strands hanging down
  for (let k = 0; k < 6; k++) {
    const f = 0.32 + k * 0.1, [, y, z] = spineAt(f), w = 0.44 + Math.sin(k / 5 * Math.PI) * 0.2, drop = 0.5 + Math.sin(k / 5 * Math.PI) * 0.3;
    for (const sd of [-1, 1]) {
      if (k === 2 && sd > 0) { seg(body, [0, y, z], [sd * w, y - 0.18, z], 0.07, 0.08, bone); continue; } // a broken rib
      seg(body, [0, y, z], [sd * w, y - 0.12, z + 0.02], 0.08, 0.08, bone);
      seg(body, [sd * w, y - 0.12, z + 0.02], [sd * (w * 0.85), y - drop, z + 0.06], 0.08, 0.08, bone);
      seg(body, [sd * (w * 0.85), y - drop, z + 0.06], [sd * 0.12, y - drop - 0.14, z + 0.08], 0.06, 0.07, bone);
    }
    if (k % 2 === 0) bx(body, 0.06, 0.5, 0.02, moss, (k - 2) * 0.12, y - drop - 0.2, z + 0.04); // a strand of hanging moss
  }
  // legs: knees down on the ground under the belly, shins + feet dragging out behind
  const legs = [-1, 1].map((sd) => {
    const hip = [sd * 0.46, P0[1] - 0.05, P0[2]], knee = [sd * 0.62, 0.16, P0[2] + 0.55], foot = [sd * 0.5, 0.06, P0[2] - 0.7];
    const a = pv(body, ...hip);
    seg(a, [0, 0, 0], [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]], 0.18, 0.2, bone);
    const b = pv(a, knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]); bx(b, 0.28, 0.26, 0.28, bone, 0, 0, 0);
    seg(b, [0, 0, 0], [foot[0] - knee[0], foot[1] - knee[1], foot[2] - knee[2]], 0.14, 0.14, bone);
    bx(b, 0.26, 0.1, 0.42, bone, foot[0] - knee[0], foot[1] - knee[1] - 0.02, foot[2] - knee[2] - 0.16);
    return { a, b };
  });
  // shoulders + LONG bowed arms: elbows stick out sideways, big bony hands planted forward on the ground
  const shoulders = pv(body, ...S0);
  bx(shoulders, 1.6, 0.2, 0.26, bone, 0, 0, 0); bx(shoulders, 1.0, 0.08, 0.3, moss, 0.1, 0.12, 0);
  const arms = [-1, 1].map((sd) => {
    const Sh = [sd * 0.82, 0, 0], E = [sd * 1.55, -0.75, 0.35], H = [sd * 1.2, -S0[1] + 0.08, 1.15];
    const a = pv(shoulders, ...Sh);
    bx(a, 0.34, 0.34, 0.34, bone, 0, 0, 0);
    seg(a, [0, 0, 0], [E[0] - Sh[0], E[1], E[2]], 0.2, 0.22, bone); bx(a, 0.26, 0.16, 0.28, moss, (E[0] - Sh[0]) * 0.3, E[1] * 0.3 + 0.12, E[2] * 0.3);
    const b = pv(a, E[0] - Sh[0], E[1], E[2]); bx(b, 0.28, 0.28, 0.28, bone, 0, 0, 0);
    const fv = [H[0] - E[0], H[1] - E[1], H[2] - E[2]];
    seg(b, [-0.05, 0, 0], [fv[0] - 0.05, fv[1], fv[2]], 0.12, 0.13, bone); seg(b, [0.06, 0, 0], [fv[0] + 0.06, fv[1], fv[2]], 0.1, 0.11, bone); // two forearm bones
    const hnd = pv(b, ...fv);
    bx(hnd, 0.44, 0.12, 0.36, bone, 0, 0.0, 0.1);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hnd, (k - 1.5) * 0.12, 0, 0.26); seg(f, [0, 0, 0], [(k - 1.5) * 0.06, -0.02, 0.32], 0.07, 0.07, bone); seg(f, [(k - 1.5) * 0.06, -0.02, 0.32], [(k - 1.5) * 0.09, -0.06, 0.56], 0.055, 0.055, bone); fingers.push(f); } // long bony fingers, splayed
    const th = pv(hnd, -sd * 0.24, 0, 0.1); seg(th, [0, 0, 0], [-sd * 0.16, -0.03, 0.26], 0.07, 0.07, bone); fingers.push(th);
    return { a, b, hnd, fingers, sd };
  });
  // the huge skull, jutting out in front, low between the shoulders
  const neck = pv(shoulders, 0, 0, 0.1);
  for (let k = 0; k < 3; k++) bx(neck, 0.24, 0.18, 0.2, bone, 0, 0.02 - k * 0.03, 0.14 + k * 0.16);
  const head = pv(neck, 0, -0.05, 0.85);
  bx(head, 1.12, 0.72, 1.02, [top, top, top, bone, face, top], 0, 0.36, 0); // the cranium (face on the front)
  bx(head, 1.0, 0.16, 0.9, top, 0, 0.78, -0.06); // rounded crown
  bx(head, 1.2, 0.18, 0.7, bone, 0, 0.02, 0.12); // cheekbones, wider than the skull
  bx(head, 0.78, 0.26, 0.42, bone, 0, -0.12, 0.34); // the upper jaw / muzzle
  for (let k = 0; k < 8; k++) bx(head, 0.075, 0.17 + (k % 2) * 0.05, 0.08, tooth, -0.3 + k * 0.086, -0.3, 0.52);
  for (const [x, y, z, w] of [[0.2, 0.87, -0.1, 0.5], [-0.25, 0.86, 0.2, 0.42], [0.05, 0.7, -0.5, 0.6]]) bx(head, w, 0.06, w * 0.8, moss, x, y, z); // moss on its crown
  for (const [x, l] of [[-0.44, 0.5], [0.46, 0.36], [0.32, 0.62]]) bx(head, 0.05, l, 0.02, moss, x, 0.02 - l / 2, 0.48); // moss hanging off the cheeks
  // black hollow sockets set deep, with TINY white pupils inside
  for (const sd of [-1, 1]) bx(head, 0.32, 0.27, 0.06, sock, sd * 0.25, 0.42, 0.49);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.045, 0.045, 0.02, eyeMat, sd * 0.24, 0.4, 0.525)));
  for (const sd of [-1, 1]) glowHalo(head, '#e8f0ff', 0.22, sd * 0.24, 0.4, 0.54);
  const jaw = pv(head, 0, -0.22, 0.12);
  bx(jaw, 0.86, 0.14, 0.52, bone, 0, -0.06, 0.2); for (const sd of [-1, 1]) bx(jaw, 0.12, 0.32, 0.5, bone, sd * 0.43, 0.08, 0.02);
  for (let k = 0; k < 7; k++) bx(jaw, 0.075, 0.15, 0.08, tooth, -0.27 + k * 0.09, 0.05, 0.42);
  bx(jaw, 0.04, 0.55, 0.02, moss, 0.2, -0.32, 0.36); // moss dripping from the jaw
  let ph = Math.random() * 6; const lastPlant = [1, 1];
  const api0 = api(g, 3.15, 1.05, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2), rc = s.gReach || 0, hd = s.gHold || 0;
    ph += dt * (0.7 + sp * 0.4);
    api0.slam = null;
    arms.forEach(({ a, b, fingers, sd }, i) => {
      const p = ph + (i ? Math.PI : 0), c = Math.sin(p), lift = Math.max(0, Math.cos(p)) * mv;
      let ax = c * 0.28 * mv - lift * 0.3, az = sd * lift * 0.25, bxr = lift * 0.3;
      const plant = Math.cos(p) <= 0 ? 0 : 1;
      if (lastPlant[i] === 1 && plant === 0 && mv > 0.3) api0.slam = i ? 'R' : 'L'; // the hand just slammed down
      lastPlant[i] = plant;
      const main = i === 1;
      if (main && rc > 0) { ax = lerp(ax, -0.9, rc); az = lerp(az, -sd * 0.2, rc); bxr = lerp(bxr, -0.6, rc); }
      if (main && hd > 0) { ax = -2.2 + Math.sin(t * 22) * 0.14; bxr = -0.5; az = -sd * 0.25 + Math.cos(t * 19) * 0.1; }
      if (at > 0 && !hd) { const k = Math.sin(at * Math.PI); ax = lerp(ax, -1.6, k); bxr = lerp(bxr, -0.4, k); }
      a.rotation.set(ax, 0, az); b.rotation.x = bxr;
      const curl = main && hd > 0 ? 1.3 : main && rc > 0 ? -0.3 : 0.15;
      fingers.forEach((f, k) => { f.rotation.x = k < 4 ? curl : curl * 0.5; });
    });
    legs.forEach(({ a, b }, i) => { const p = ph + (i ? 0 : Math.PI); a.rotation.x = Math.sin(p) * 0.16 * mv; b.rotation.x = -Math.max(0, Math.cos(p)) * 0.15 * mv; });
    body.position.y = Math.abs(Math.sin(ph)) * 0.06 * mv + Math.sin(t * 0.8) * 0.02 - hd * 0.1;
    body.rotation.z = Math.sin(ph) * 0.04 * mv; body.rotation.x = hd > 0 ? -0.08 : 0;
    jaw.rotation.x = 0.38 + Math.sin(t * 0.6) * 0.05 + (at > 0 ? Math.sin(at * Math.PI) * 0.35 : 0) + (hd > 0 ? 0.25 + Math.sin(t * 8) * 0.06 : 0);
    track(head, s, dt, 0.7, 0.45, 3);
  }, head);
  api0.hand = arms[1].hnd;
  return api0;
}

// ════════════════════ 🟥 Crimson Hush ════════════════════
// Very tall and hunched, shaggy and ragged like thick strokes of black ink from a brush. A cracked red mask for a face
// with two deep black eye holes, a small white glint in each. Long thin black arms with long fingers. It makes no
// sound when it walks.
function crimsonHush() {
  const g = new THREE.Group();
  const shag = P.shag(), ink = P.inkBody(), mask = P.redMask(), maskSide = P.redMaskSide();
  const eyeMat = eyeM('#ffffff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.9, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.2, 0, 0); bx(a, 0.16, 1.0, 0.16, ink, 0, -0.5, 0);
    const b = pv(a, 0, -1.0, 0); bx(b, 0.12, 0.92, 0.12, ink, 0, -0.46, 0);
    const f = pv(b, 0, -0.92, 0); bx(f, 0.16, 0.06, 0.34, ink, 0, -0.02, 0.1);
    return { a, b };
  });
  const torso = pv(hips, 0, 0, 0); torso.rotation.x = 0.45; // hunched far forward
  bx(torso, 0.6, 1.5, 0.42, ink, 0, 0.75, 0);
  bx(torso, 0.9, 0.3, 0.5, ink, 0, 1.45, 0); // bony shoulders
  // 🖌️ shag: rings of long ragged brush-stroke strips, longer lower down (a cloak of ink to near the ground)
  const rings = [];
  for (const [y, rad, len, n] of [[1.62, 0.44, 0.8, 12], [1.2, 0.4, 1.05, 12], [0.75, 0.36, 1.3, 11], [0.3, 0.34, 1.55, 10]]) {
    const ring = pv(torso, 0, y, 0);
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + y, p = pv(ring, Math.sin(ang) * rad, 0, Math.cos(ang) * rad * 0.8);
      p.rotation.y = ang; p.rotation.x = 0.12;
      bx(p, 0.3 + (k % 3) * 0.06, len * (0.85 + ((k * 7) % 5) * 0.06), 0.02, shag, 0, -len / 2, 0); flatten(p);
    }
    rings.push(ring);
  }
  // long thin arms, shaggy at the top, long thin fingers
  const arms = [-1, 1].map((sd) => {
    const a = pv(torso, sd * 0.48, 1.42, 0.05);
    bx(a, 0.13, 1.25, 0.13, ink, 0, -0.62, 0); for (let k = 0; k < 4; k++) bx(a, 0.2, 0.7, 0.02, shag, Math.sin(k * 1.6) * 0.08, -0.4, Math.cos(k * 1.6) * 0.08, 0, k * 0.8, 0);
    const b = pv(a, 0, -1.25, 0); bx(b, 0.1, 1.2, 0.1, ink, 0, -0.6, 0);
    const hnd = pv(b, 0, -1.2, 0); bx(hnd, 0.18, 0.2, 0.08, ink, 0, -0.08, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hnd, (k - 1.5) * 0.045, -0.18, 0); bx(f, 0.03, 0.4, 0.03, ink, 0, -0.2, 0); const f2 = pv(f, 0, -0.4, 0); bx(f2, 0.025, 0.24, 0.025, ink, 0, -0.12, 0); fingers.push([f, f2]); }
    return { a, b, hnd, fingers, sd };
  });
  // the head hangs forward off the hunched shoulders: a mane of shag round a cracked red mask
  const neck = pv(torso, 0, 1.6, 0.12); bx(neck, 0.18, 0.3, 0.18, ink, 0, 0.1, 0.04, 0.5);
  const head = pv(neck, 0, 0.18, 0.22);
  bx(head, 0.46, 0.56, 0.4, ink, 0, 0.0, -0.05);
  bx(head, 0.6, 0.78, 0.1, [maskSide, maskSide, maskSide, maskSide, mask, maskSide], 0, -0.04, 0.2); // the red mask
  for (const sd of [-1, 1]) bx(head, 0.08, 0.7, 0.12, maskSide, sd * 0.32, -0.04, 0.15, 0, sd * 0.5, 0); // its edges curve back
  for (const [x, y, l, rz] of [[0.06, 0.12, 0.28, 0.2], [-0.15, -0.16, 0.2, -0.6]]) bx(head, 0.014, l, 0.012, glowM('h39redCrack', '#1a0202'), x, y, 0.235, 0, 0, rz);
  const mane = pv(head, 0, 0.1, -0.05);
  // a ragged mane: long strands falling from the top + sides of its head, down over its shoulders (a few stick up)
  for (let k = 0; k < 16; k++) { const ang = (k / 15) * Math.PI, ca = Math.cos(ang), p = pv(mane, ca * 0.34, 0.28 + Math.sin(ang) * 0.12, -0.02 - Math.sin(ang) * 0.12); p.rotation.set(-0.25 - Math.sin(ang) * 0.35, 0, ca * 0.35); const len = 1.0 + (k % 4) * 0.2 + Math.abs(ca) * 0.4; bx(p, 0.22, len, 0.02, shag, 0, -len / 2 + 0.1, 0); flatten(p); }
  for (let k = 0; k < 5; k++) { const p = pv(mane, -0.24 + k * 0.12, 0.38, -0.1); p.rotation.set(-0.5, 0, (k - 2) * 0.35); bx(p, 0.16, 0.4, 0.02, shag, 0, 0.12, 0); flatten(p); } // a few strands sticking up, ragged
  for (let k = 0; k < 6; k++) { const p = pv(mane, -0.25 + k * 0.1, -0.05, -0.2); p.rotation.x = -0.3; bx(p, 0.18, 0.9, 0.02, shag, 0, -0.35, 0); flatten(p); } // hair hanging down the back
  // two small white glints deep in the eye holes
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.04, 0.04, 0.01, eyeMat, sd * 0.14, 0.07 - (sd > 0 ? 0.02 : 0), 0.255)));
  for (const sd of [-1, 1]) glowHalo(head, '#ffffff', 0.14, sd * 0.14, 0.06, 0.26);
  let ph = Math.random() * 6;
  const api0 = api(g, 4.25, 0.7, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2), rc = s.gReach || 0, hd = s.gHold || 0;
    ph += dt * (0.55 + sp * 0.32);
    const w = Math.sin(ph) * mv;
    legs.forEach(({ a, b }, i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.42; b.rotation.x = Math.max(0, -ww) * 0.6; });
    hips.position.y = 1.9 + Math.abs(Math.cos(ph)) * 0.05 * mv - 0.03;
    torso.rotation.x = 0.45 + Math.sin(t * 0.5) * 0.03 - hd * 0.15; torso.rotation.z = Math.sin(ph) * 0.04 * mv;
    rings.forEach((r, k) => { r.rotation.x = Math.sin(t * 0.9 + k * 0.7) * 0.04 + w * 0.06; r.rotation.y = Math.sin(t * 0.4 + k) * 0.05; });
    arms.forEach(({ a, b, fingers, sd }, i) => {
      const main = i === 1;
      let ax = -0.5 - w * (i ? -0.25 : 0.25) + Math.sin(t * 0.6 + i) * 0.04, az = sd * 0.12, bxr = -0.2;
      if (main && rc > 0) { ax = lerp(ax, -1.25, rc); bxr = lerp(bxr, 0, rc); }
      if (main && hd > 0) { ax = -2.4 + Math.sin(t * 20) * 0.12; bxr = -0.5; az = sd * 0.2 + Math.cos(t * 17) * 0.08; }
      if (at > 0 && !hd) { const k = Math.sin(at * Math.PI); ax = lerp(ax, -1.4, k); bxr = lerp(bxr, 0, k); }
      a.rotation.set(ax, 0, az); b.rotation.x = bxr;
      const curl = main && hd > 0 ? 1.1 : main && rc > 0 ? -0.2 : 0.3 + Math.sin(t * 1.5 + i) * 0.1;
      fingers.forEach(([f, f2], k) => { f.rotation.x = curl + k * 0.04; f2.rotation.x = curl * 0.8; f.rotation.z = (k - 1.5) * 0.1; });
    });
    track(head, s, dt, 0.7, 0.6, 2.5);
    head.rotation.z += Math.sin(t * 0.35) * 0.12; // a slow, silent head tilt
  }, head);
  api0.hand = arms[1].hnd;
  return api0;
}

// ════════════════════ 👤 The Tall Grin ════════════════════
// A towering, pure-black shadow figure: square glowing white eyes and a big glowing white grin, very long thin limbs,
// long curved black claws, and little black flecks of smoke drifting off it.
function tallGrin() {
  const g = new THREE.Group();
  const sh = P.shadow(), claw = P.claw(), white = P.grinWhite();
  const eyeMat = eyeM('#f4f6ff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 2.55, 0);
  const legs = [-1, 1].map((sd) => {
    const a = pv(hips, sd * 0.14, 0, 0); bx(a, 0.12, 1.3, 0.12, sh, 0, -0.65, 0);
    const b = pv(a, 0, -1.3, 0); bx(b, 0.1, 1.22, 0.1, sh, 0, -0.61, 0);
    const f = pv(b, 0, -1.22, 0); bx(f, 0.12, 0.05, 0.36, sh, 0, -0.01, 0.1);
    for (let k = 0; k < 2; k++) seg(f, [(k - 0.5) * 0.06, 0, 0.28], [(k - 0.5) * 0.07, -0.03, 0.42], 0.03, 0.03, claw);
    return { a, b };
  });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 0.28, 0.18, 0.16, sh, 0, 0.05, 0); bx(torso, 0.18, 0.6, 0.12, sh, 0, 0.4, 0);
  const chest = pv(torso, 0, 0.7, 0);
  bx(chest, 0.42, 0.6, 0.2, sh, 0, 0.3, 0); bx(chest, 0.7, 0.08, 0.16, sh, 0, 0.6, 0);
  const neck = pv(chest, 0, 0.62, 0); bx(neck, 0.08, 0.3, 0.08, sh, 0, 0.12, 0);
  const head = pv(neck, 0, 0.28, 0);
  bx(head, 0.5, 0.7, 0.4, sh, 0, 0.32, 0);
  // square glowing white eyes + a big glowing white grin (a curve of square teeth)
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.13, 0.13, 0.02, eyeMat, sd * 0.12, 0.43, 0.205)));
  for (const sd of [-1, 1]) glowHalo(head, '#f0f4ff', 0.42, sd * 0.11, 0.42, 0.22);
  const N = 13;
  for (let k = 0; k < N; k++) {
    const f = k / (N - 1) - 0.5, x = f * 0.44, y = 0.17 + f * f * 0.5;
    bx(head, 0.03, 0.07, 0.02, white, x, y + 0.04, 0.205); bx(head, 0.03, 0.07, 0.02, white, x, y - 0.04, 0.205); // top + bottom teeth
    if (k % 1 === 0) bx(head, 0.034, 0.012, 0.018, glowM('h39grinGap', '#000000'), x, y, 0.21); // the dark line between them
  }
  glowHalo(head, '#e8ecff', 0.55, 0, 0.2, 0.23);
  // very long thin arms + long curved black claws
  const arms = [-1, 1].map((sd) => {
    const a = pv(chest, sd * 0.36, 0.58, 0); bx(a, 0.09, 1.35, 0.09, sh, 0, -0.67, 0);
    const b = pv(a, 0, -1.35, 0); bx(b, 0.08, 1.3, 0.08, sh, 0, -0.65, 0);
    const hnd = pv(b, 0, -1.3, 0); bx(hnd, 0.14, 0.18, 0.08, sh, 0, -0.07, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) {
      const f = pv(hnd, (k - 1.5) * 0.04, -0.15, 0);
      seg(f, [0, 0, 0], [0, -0.26, 0.04], 0.025, 0.025, claw); seg(f, [0, -0.26, 0.04], [0, -0.46, 0.14], 0.022, 0.022, claw); seg(f, [0, -0.46, 0.14], [0, -0.56, 0.3], 0.016, 0.016, claw); // curved like a hook
      fingers.push(f);
    }
    return { a, b, hnd, fingers, sd };
  });
  // 💨 black flecks of smoke drifting up off it
  const smoke = flecks(root, 70, '#08080c', 0.16, 0.7, 5.2, 0.9);
  let ph = Math.random() * 6;
  const api0 = api(g, 4.75, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, mv = Math.min(1, sp / 2.2), rc = s.gReach || 0, hd = s.gHold || 0;
    ph += dt * (0.55 + sp * 0.33);
    const w = Math.sin(ph) * mv;
    legs.forEach(({ a, b }, i) => { const ww = i ? -w : w; a.rotation.x = ww * 0.4; b.rotation.x = Math.max(0, -ww) * 0.7; });
    hips.position.y = 2.55 + Math.abs(Math.cos(ph)) * 0.05 * mv - 0.03;
    chest.rotation.x = 0.12 + Math.sin(t * 0.6) * 0.02; torso.rotation.z = Math.sin(ph) * 0.03 * mv;
    arms.forEach(({ a, b, fingers, sd }, i) => {
      const main = i === 1;
      let ax = -w * (i ? -0.25 : 0.25) - 0.05, az = sd * 0.08, bxr = -0.12;
      if (main && rc > 0) { ax = lerp(ax, -1.5, rc); bxr = lerp(bxr, 0, rc); }
      if (main && hd > 0) { ax = -2.8 + Math.sin(t * 25) * 0.12; bxr = -0.3; az = sd * 0.15 + Math.cos(t * 22) * 0.08; }
      if (at > 0 && !hd) { const k = Math.sin(at * Math.PI); ax = lerp(ax, -1.7, k); bxr = lerp(bxr, 0, k); }
      a.rotation.set(ax, 0, az); b.rotation.x = bxr;
      const curl = main && hd > 0 ? 1.0 : main && rc > 0 ? -0.4 * rc : 0.15 + Math.sin(t * 1.1 + i) * 0.1;
      fingers.forEach((f, k) => { f.rotation.x = curl; f.rotation.z = (k - 1.5) * (0.12 + Math.max(0, -curl) * 0.3); });
    });
    track(head, s, dt, 0.9, 0.5, 4);
    head.rotation.z += Math.sin(t * 0.45) * 0.1;
    smoke(dt);
  }, head);
  api0.hand = arms[1].hnd;
  api0.maw = pv(head, 0, 0.2, 0.32); /* 🗻 v41: in front of the grin (it "eats" you here) */
  return api0;
}

export const HORROR4_BUILDERS = { mawSpinner, mittMangler, gravemaw, crimsonHush, tallGrin };
export const GIANT_IDS = Object.keys(HORROR4_BUILDERS);
void clamp;
