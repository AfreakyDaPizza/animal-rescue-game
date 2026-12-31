// 🎬 v52: 2 more CARTOON horror monsters (kid, Issue #41). The kid asked for two characters from a Roblox horror game;
// we did NOT copy them (not the names, not the looks, not their tricks). These are our OWN 1930s rubber-hose cartoon
// characters gone creepy, same family as the v43 five (horrorModels5.js): pie-cut / hollow eyes, white gloves, noodle
// limbs, faded film colours + grain. Same art kit as horrorModels.js (v15): 32 px canvas textures, glowing eyes + halos,
// faint night self-glow, static parts merged per material (bake), heads that track you (s.lookYaw / s.lookPitch).
//  · 🦆 Mister Puddlebill — a lanky, peeling, slate-grey cartoon duck in a soggy OLIVE oilskin raincoat + rain hat,
//    leaning on a broken black umbrella; a long rubbery neck, hollow eyes, and a bill that cracks open into a grin far too
//    wide when it HONK-LAUGHS.            extra input: s.honk 0..1 (lean back → honk)
//  · 🪞 The Understudy  — a tall jointed wooden stage mannequin with an old gilded hand-mirror for a face and a dusty plum
//    velvet drape. It copies you (moves when you move, holds up a copy of what you hold), then the mirror CRACKS.
//    extra inputs: s.mirrorStill (you stopped: it freezes mid-step), s.crouch 0..1, s.broken, s.charge, s.stumble, s.prop (item id)
// Each api also gets `rig` (named pivots) for the EVO forms (evoFormsC.js).
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack, grain } from './horrorModels.js';
import { itemIcon } from './textures.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jerk = (v, n = 4) => Math.round(v * n) / n;
const eyeM = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const sepia = (g, s, a = 0.08) => { g.fillStyle = `rgba(120,80,30,${a})`; g.fillRect(0, 0, s, s); };
// peeling paint: little patches where the paint has flaked off and the pale wood / plaster shows through
function peel(g, s, r, n, under = '#c8b08a', edge = '#3a3e48') {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * s), y = Math.floor(r() * s), w = 2 + Math.floor(r() * 4), h = 1 + Math.floor(r() * 3);
    g.fillStyle = edge; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = under; g.fillRect(x, y, w, h);
  }
}
// a round low-poly ball (mannequin joints)
const BALLS = new Map();
function ball(parent, r, m, x = 0, y = 0, z = 0) {
  let geo = BALLS.get(r); if (!geo) { geo = new THREE.IcosahedronGeometry(r, 1); BALLS.set(r, geo); }
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); parent.add(me); return me;
}

const P = {
  // 🦆 Mister Puddlebill
  feather: () => mat('h52feather', 32, (g, s, r) => { fill(g, s, ['#8a96a4', '#7e8a98', '#96a2ae', '#86929f'], r, 2); for (let y = 2; y < s; y += 5) for (let x = (y % 2) * 3; x < s; x += 6) { g.fillStyle = 'rgba(40,46,58,0.35)'; g.fillRect(x, y, 4, 1); } peel(g, s, r, 5); crack(g, s, '#4a4e58', r, 2); grain(g, s, r, 8, 0.12); sepia(g, s); }, { glowAmt: 0.24 }),
  duckFace: () => mat('h52duckFace', 32, (g, s, r) => {
    fill(g, s, ['#8a96a4', '#7e8a98', '#96a2ae'], r, 2);
    // two big HOLLOW eye sockets: deep black, a faint blue rim, no whites
    for (const cx of [9, 23]) {
      g.fillStyle = '#2a3646'; g.beginPath(); g.ellipse(cx, 13, 6, 8.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#07080c'; g.beginPath(); g.ellipse(cx, 13, 5, 7.5, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#15110e'; g.fillRect(3, 3, 9, 2); g.fillRect(20, 2, 9, 2); // sad, sloped painted brows
    peel(g, s, r, 3); crack(g, s, '#3a3e48', r, 1);
    g.fillStyle = 'rgba(30,40,60,0.45)'; g.fillRect(8, 21, 1, 7); g.fillRect(24, 21, 1, 9); // water streaks running down
    grain(g, s, r, 8, 0.12); sepia(g, s);
  }, { glowAmt: 0.3 }),
  bill: () => mat('h52bill', 16, (g, s, r) => { fill(g, s, ['#b98a52', '#ad7e48', '#c4965e'], r); g.fillStyle = '#6a4a2a'; g.fillRect(0, s - 2, s, 2); peel(g, s, r, 3, '#e0cfae', '#5a3a20'); crack(g, s, '#5a3a20', r, 1); grain(g, s, r, 3, 0.1); }, { glowAmt: 0.26 }),
  leg: () => mat('h52leg', 16, (g, s, r) => { fill(g, s, ['#b07a46', '#a4703e', '#bc8650'], r); for (let y = 1; y < s; y += 3) { g.fillStyle = 'rgba(70,40,20,0.4)'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.22 }),
  foot: () => mat('h52foot', 16, (g, s, r) => { fill(g, s, ['#b07a46', '#a4703e', '#bc8650'], r); g.fillStyle = '#6a4224'; for (const x of [3, 8, 13]) g.fillRect(x, 0, 1, s); g.fillRect(0, s - 2, s, 2); peel(g, s, r, 2, '#e0cfae', '#5a3a20'); }, { glowAmt: 0.22 }),
  coat: () => mat('h52coat', 32, (g, s, r) => { fill(g, s, ['#5e6838', '#56602f', '#687340', '#5a6434'], r, 2); for (let i = 0; i < 6; i++) { const x = Math.floor(r() * s); g.fillStyle = 'rgba(160,175,120,0.35)'; g.fillRect(x, Math.floor(r() * 10), 1, 6 + Math.floor(r() * 14)); } g.fillStyle = '#3c4220'; g.fillRect(0, 0, s, 1); dots(g, s, ['#46502a'], 10, r, 2, 1); grain(g, s, r, 6, 0.12); }, { glowAmt: 0.17 }),
  coatFront: () => mat('h52coatF', 32, (g, s, r) => {
    fill(g, s, ['#5e6838', '#56602f', '#687340', '#5a6434'], r, 2);
    g.fillStyle = '#3c4220'; g.fillRect(15, 0, 2, s); // where the coat closes
    for (const y of [6, 13, 20, 27]) { g.fillStyle = '#2a2a1a'; g.fillRect(10, y, 10, 1); g.fillStyle = '#b8903e'; g.fillRect(12, y - 1, 2, 3); g.fillRect(18, y - 1, 2, 3); } // toggle loops + brass toggles
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(160,175,120,0.35)'; g.fillRect(Math.floor(r() * s), Math.floor(r() * 8), 1, 8 + Math.floor(r() * 14)); } // shiny wet drips
    g.fillStyle = '#3a4220'; g.fillRect(2, 22, 7, 5); g.fillStyle = '#4a5228'; g.fillRect(3, 23, 5, 3); // a patched pocket
    grain(g, s, r, 8, 0.12);
  }, { glowAmt: 0.17 }),
  strap: () => mat('h52strap', 8, (g, s, r) => fill(g, s, ['#2a2a1a', '#34341e'], r), { glowAmt: 0.1 }),
  glove: () => mat('h43glove', 16, (g, s, r) => { fill(g, s, ['#f2ede0', '#e8e2d2', '#faf6ea'], r); g.fillStyle = '#9a9482'; g.fillRect(0, 5, s, 1); g.fillRect(0, 10, s, 1); g.fillRect(5, 11, 1, 5); g.fillRect(10, 11, 1, 5); }, { glowAmt: 0.34 }),
  tooth: () => mat('h52tooth', 16, (g, s, r) => { fill(g, s, ['#f0ead8', '#e6dec6', '#f8f4e8'], r); g.fillStyle = '#a8a088'; g.fillRect(0, s - 3, s, 3); g.fillRect(7, 0, 1, s); }, { glowAmt: 0.4 }),
  gum: () => mat('h52gum', 16, (g, s, r) => fill(g, s, ['#2a1018', '#321420', '#220c14'], r), { glowAmt: 0.06 }),
  canopy: () => mat('h52canopy', 16, (g, s, r) => { fill(g, s, ['#1c1c24', '#22222a', '#18181e'], r); for (let x = 0; x < s; x += 4) { g.fillStyle = '#34343e'; g.fillRect(x, 0, 1, s); } for (let i = 0; i < 4; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * s), 2, 2); }, { glowAmt: 0.1, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  rib: () => mat('h52rib', 8, (g, s, r) => fill(g, s, ['#7a7a84', '#6a6a74'], r), { glowAmt: 0.16 }),
  wood: () => mat('h52hook', 16, (g, s, r) => { fill(g, s, ['#6a4a2a', '#5e4024', '#765232'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(30,20,10,0.4)'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.14 }),

  // 🪞 The Understudy
  ash: () => mat('h52ash', 32, (g, s, r) => {
    fill(g, s, ['#cdbfa2', '#c4b598', '#d6c9ae', '#c8ba9c'], r, 2);
    for (let x = 0; x < s; x += 3) { g.fillStyle = 'rgba(120,100,70,0.28)'; let y = 0; while (y < s) { const l = 3 + Math.floor(r() * 7); g.fillRect(x + (r() < 0.3 ? 1 : 0), y, 1, l); y += l + 2; } } // wood grain
    dots(g, s, ['#8a7a5a', '#a89878'], 8, r, 2, 1); // scuffs
    grain(g, s, r, 8, 0.12); sepia(g, s, 0.07);
  }, { glowAmt: 0.24 }),
  walnut: () => mat('h52walnut', 16, (g, s, r) => { fill(g, s, ['#6a4e34', '#5e442c', '#76583c'], r); g.fillStyle = 'rgba(255,230,190,0.25)'; g.fillRect(3, 3, 3, 2); }, { glowAmt: 0.16 }),
  velvet: () => mat('h52velvet', 32, (g, s, r) => { fill(g, s, ['#5a3a5e', '#4e3252', '#64426a', '#523656'], r, 2); for (let x = 0; x < s; x += 5) { g.fillStyle = 'rgba(20,8,24,0.35)'; g.fillRect(x, 0, 2, s); } dots(g, s, ['#3a2440', '#7a5a80'], 14, r, 1, 2); grain(g, s, r, 6, 0.12); }, { glowAmt: 0.15, side: THREE.DoubleSide }),
  fringe: () => mat('h52fringe', 16, (g, s, r) => { g.fillStyle = '#c8a050'; g.fillRect(0, 0, s, 4); for (let x = 0; x < s; x += 2) { g.fillStyle = x % 4 ? '#b8903e' : '#d6b060'; g.fillRect(x, 4, 1, 8 + Math.floor(r() * 4)); } }, { glowAmt: 0.3, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  gilt: () => mat('h52gilt', 16, (g, s, r) => { fill(g, s, ['#c8a050', '#b8903e', '#d6b060', '#a8823a'], r); g.fillStyle = '#ffe6a0'; g.fillRect(2, 2, 3, 1); g.fillStyle = '#6a4a18'; g.fillRect(0, s - 2, s, 2); dots(g, s, ['#7a5a20'], 5, r, 1, 1); }, { glowAmt: 0.34 }),
  mirrorBack: () => mat('h52mBack', 16, (g, s, r) => { fill(g, s, ['#4a3420', '#3e2c1a', '#563c26'], r); for (let y = 0; y < s; y += 4) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.12 }),
};

// ═════════════ 🦆 Mister Puddlebill ═════════════
function puddlebill() {
  const g = new THREE.Group();
  const fea = P.feather(), face = P.duckFace(), billM = P.bill(), legM = P.leg(), footM = P.foot(), coat = P.coat(), coatF = P.coatFront(), strap = P.strap(), glove = P.glove(), tooth = P.tooth(), gum = P.gum(), canopy = P.canopy(), rib = P.rib(), wood = P.wood();
  const throat = glowM('h52duckThroat', '#0c0a10');
  const eyeMat = eyeM('#cfe8ff');
  const root = pv(g, 0, 0, 0);
  const H0 = 1.02;
  const hips = pv(root, 0, H0, 0);
  // long thin legs + big flat webbed feet that slap down
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.16, 0, 0); bx(th, 0.09, 0.52, 0.09, legM, 0, -0.26, 0);
    const kn = pv(th, 0, -0.52, 0); bx(kn, 0.08, 0.48, 0.08, legM, 0, -0.24, 0);
    const ft = pv(kn, 0, -0.48, 0);
    bx(ft, 0.36, 0.05, 0.42, footM, 0, -0.015, 0.14); // the webbed foot
    for (let k = 0; k < 3; k++) bx(ft, 0.06, 0.06, 0.18, legM, (k - 1) * 0.13, -0.01, 0.32, 0, (k - 1) * 0.25, 0); // 3 toes
    return { th, kn, ft, sd };
  });
  // a pear-shaped duck body inside a soggy olive oilskin raincoat
  const body = pv(hips, 0, 0, 0);
  bx(body, 0.6, 0.3, 0.48, fea, 0, 0.1, 0.0); // the round duck bottom (inside the coat skirt)
  bx(body, 0.3, 0.2, 0.18, fea, 0, 0.14, -0.33, 0.6, 0, 0); // tail feathers poking out at the back
  bx(body, 0.68, 0.62, 0.54, fronted(coat, coatF), 0, 0.5, 0); // the raincoat
  bx(body, 0.5, 0.14, 0.46, coat, 0, 0.84, -0.01); // turned-up collar
  // coat skirt flaps (swing with the waddle)
  const skirts = [-1, 1].map((sd) => { const f = pv(body, sd * 0.17, 0.2, 0); bx(f, 0.35, 0.56, 0.58, coat, 0, -0.27, 0); return f; });
  // noodle arms in raincoat sleeves, white cartoon gloves
  const arms = [-1, 1].map((sd) => {
    const a = pv(body, sd * 0.38, 0.74, 0); bx(a, 0.15, 0.44, 0.15, coat, 0, -0.2, 0);
    const b = pv(a, 0, -0.42, 0); bx(b, 0.13, 0.36, 0.13, coat, 0, -0.17, 0);
    const hnd = pv(b, 0, -0.38, 0); bx(hnd, 0.21, 0.06, 0.21, glove, 0, 0.04, 0); bx(hnd, 0.19, 0.15, 0.17, glove, 0, -0.06, 0.01);
    return { a, b, hnd, sd };
  });
  // 🌂 a broken black umbrella, closed, used as a walking cane (ribs poking out of the torn cloth)
  const umb = pv(arms[1].hnd, 0, -0.04, 0.05);
  bx(umb, 0.03, 0.98, 0.03, rib, 0, -0.5, 0); // shaft down to the ground
  bx(umb, 0.04, 0.14, 0.04, wood, 0, 0.08, 0); bx(umb, 0.15, 0.04, 0.04, wood, 0.06, 0.16, 0); bx(umb, 0.04, 0.09, 0.04, wood, 0.12, 0.12, 0); // the hook handle
  bx(umb, 0.16, 0.5, 0.16, canopy, 0, -0.5, 0, 0, 0.4, 0); // the folded cloth
  bx(umb, 0.12, 0.2, 0.12, canopy, 0, -0.84, 0, 0, 0.8, 0);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.3; bx(umb, 0.015, 0.36, 0.015, rib, Math.cos(a) * 0.1, -0.42, Math.sin(a) * 0.1, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); } // bent ribs poking out
  // the long rubbery neck: 4 links
  const links = []; let lp = body;
  for (let i = 0; i < 4; i++) {
    const L = pv(lp, 0, i ? 0.19 : 0.86, i ? 0.0 : 0.08);
    bx(L, 0.17 - i * 0.008, 0.22, 0.17 - i * 0.008, fea, 0, 0.1, 0);
    links.push(L); lp = L;
  }
  const head = pv(lp, 0, 0.19, 0.02);
  bx(head, 0.46, 0.44, 0.44, fronted(fea, face), 0, 0.2, 0);
  bx(head, 0.38, 0.12, 0.26, throat, 0, 0.04, 0.24); // the dark inside of the mouth
  for (const sd of [-1, 1]) bx(head, 0.02, 0.3, 0.02, strap, sd * 0.235, 0.18, 0.04); // the rain hat's chin straps
  // hollow eyes: just a faint pale pinprick deep in each socket
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.035, 0.045, 0.02, eyeMat, sd * 0.11, 0.25, 0.225)));
  for (const sd of [-1, 1]) halo(head, '#bfe0ff', 0.14, sd * 0.11, 0.25, 0.235);
  // the rain hat (a droopy sou'wester, olive like the coat; long brim at the back)
  const hat = pv(head, 0, 0.42, -0.02); hat.rotation.x = -0.12;
  bx(hat, 0.44, 0.2, 0.44, coat, 0, 0.09, 0);
  bx(hat, 0.6, 0.03, 0.34, coat, 0, -0.01, 0.12, 0.12, 0, 0); // short front brim
  bx(hat, 0.62, 0.03, 0.3, coat, 0, -0.06, -0.3, -0.4, 0, 0); // long back brim drooping down
  // the BILL: the upper half sits on `grinU` (stretches sideways), the lower half on the jaw; tiny square cartoon teeth inside
  const grinU = pv(head, 0, 0.09, 0.2);
  bx(grinU, 0.4, 0.1, 0.42, billM, 0, 0.03, 0.18);
  bx(grinU, 0.44, 0.07, 0.14, billM, 0, 0.02, 0.36);
  for (let k = 0; k < 9; k++) { const a = -1.2 + (k / 8) * 2.4; bx(grinU, 0.045, 0.06, 0.03, tooth, Math.sin(a) * 0.19, -0.04, 0.2 + Math.cos(a) * 0.2); }
  const jaw = pv(head, 0, 0.04, 0.2);
  bx(jaw, 0.38, 0.06, 0.42, billM, 0, -0.04, 0.18);
  bx(jaw, 0.32, 0.03, 0.36, gum, 0, 0.0, 0.18);
  for (let k = 0; k < 8; k++) { const a = -1.1 + (k / 7) * 2.2; bx(jaw, 0.045, 0.05, 0.03, tooth, Math.sin(a) * 0.17, 0.03, 0.18 + Math.cos(a) * 0.19); }
  let ph = Math.random() * 6, honkK = 0;
  const out = api(g, 2.75, 0.5, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 3), at = s.attack || 0;
    honkK = lerp(honkK, clamp(s.honk || 0, 0, 1), Math.min(1, dt * 9));
    ph += dt * (2.6 + sp * 2.4);
    // 🦆 the waddle: body rolls side to side, big flat feet slap down, coat flaps swing
    const sw = Math.sin(ph);
    legs.forEach(({ th, kn, ft }, i) => { const w = Math.sin(ph + i * Math.PI) * mv; th.rotation.x = w * 0.6; th.rotation.z = (i ? -1 : 1) * 0.08; kn.rotation.x = Math.max(0, -w) * 0.9; ft.rotation.x = -th.rotation.x - kn.rotation.x + Math.max(0, w) * 0.25; });
    hips.position.y = H0 + Math.abs(sw) * 0.06 * mv + Math.sin(t * 1.7) * 0.015 - honkK * 0.06;
    body.rotation.z = sw * 0.16 * mv + Math.sin(t * 1.3) * 0.02;
    body.rotation.x = 0.05 + mv * 0.08 - honkK * 0.32 + (at > 0 ? Math.sin(at * Math.PI) * 0.35 : 0); // leans BACK to honk, lunges forward to bite
    skirts.forEach((f, i) => { f.rotation.x = Math.sin(ph + i * Math.PI) * 0.25 * mv; f.rotation.z = (i ? -1 : 1) * (0.06 + Math.abs(sw) * 0.08 * mv); });
    arms.forEach(({ a, b, sd }, i) => {
      if (i === 1) { a.rotation.x = -0.25 + Math.sin(ph) * 0.12 * mv; a.rotation.z = -0.12; b.rotation.x = -0.35; } // leaning on the umbrella cane
      else { a.rotation.x = Math.sin(ph + Math.PI) * 0.6 * mv; a.rotation.z = sd * (0.25 + Math.abs(sw) * 0.12); b.rotation.x = -0.3 - Math.abs(Math.sin(ph)) * 0.3 * mv; }
    });
    if (honkK > 0.05) { arms[0].a.rotation.z = lerp(arms[0].a.rotation.z, -1.2, honkK); arms[0].a.rotation.x = lerp(arms[0].a.rotation.x, -0.6, honkK); } // a flappy hand goes up as it laughs
    if (at > 0) { const k = Math.sin(at * Math.PI); arms[0].a.rotation.x = -1.6 * k; }
    // the long neck: a duck head-bob while walking; pulls back... then thrusts forward with the HONK
    const bob = Math.sin(ph * 2) * 0.12 * mv;
    links.forEach((L, i) => { L.rotation.x = (i === 0 ? 0.25 : 0.05) + bob * (i === 0 ? 1 : 0.4) - honkK * (i === 0 ? 0.9 : 0.15) + Math.sin(t * 1.4 + i) * 0.03; L.rotation.z = Math.sin(t * 1.1 + i * 0.8) * 0.04; });
    // the bill cracks open into a grin far too wide (it stretches past the sides of the head)
    const open = clamp(Math.max(0.06 + (Math.sin(t * 1.9) * 0.5 + 0.5) * 0.06, honkK * 1.0, Math.sin(at * Math.PI) * 0.8), 0, 1.05);
    jaw.rotation.x = open * 0.95;
    grinU.rotation.x = -open * 0.25;
    const st = 1 + open * 0.55;
    grinU.scale.x = st; jaw.scale.x = st * 0.96;
    track(head, s, dt, 1.0, 0.45);
    head.rotation.x -= links.reduce((k, L) => k + L.rotation.x, 0) + body.rotation.x - honkK * 0.55; /* keep the face mostly level (tips up to honk) */
    head.rotation.z = Math.sin(t * 0.9) * 0.12 + honkK * Math.sin(t * 22) * 0.06; /* that slow, wrong cartoon tilt; shakes while it honks */
    hat.rotation.z = Math.sin(ph) * 0.05 * mv;
  }, head);
  out.rig = { hips, body, legs, arms, umb, links, head, hat, grinU, jaw, skirts };
  return out;
}

// ═════════════ 🪞 The Understudy ═════════════
// a mirror texture: silvery glass with a dim figure in it (your reflection...), or the same glass cracked open with a
// painted cartoon grin behind it
function mirrorTex(broken) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 88;
  const g = c.getContext('2d');
  g.save(); g.beginPath(); g.ellipse(32, 44, 31, 43, 0, 0, Math.PI * 2); g.clip();
  const gr = g.createLinearGradient(0, 0, 64, 88); gr.addColorStop(0, '#d2dce2'); gr.addColorStop(0.5, '#98a8b4'); gr.addColorStop(1, '#5c6a78'); g.fillStyle = gr; g.fillRect(0, 0, 64, 88);
  // a dim, blurry reflection: a head-and-shoulders shape
  g.fillStyle = 'rgba(40,46,56,0.45)'; g.beginPath(); g.ellipse(32, 40, 10, 12, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(32, 78, 24, 16, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(8, 30); g.lineTo(22, 12); g.lineTo(27, 14); g.lineTo(12, 34); g.closePath(); g.fill(); // a glint
  g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(14, 40); g.lineTo(30, 18); g.lineTo(32, 20); g.lineTo(16, 42); g.closePath(); g.fill();
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,50,30,${0.08 + Math.random() * 0.12})`; g.fillRect(Math.random() * 64, Math.random() * 88, 1 + Math.random() * 2, 1); } // old silvering spots
  if (broken) {
    // a dark painted grin + pie-cut eyes behind the glass
    g.fillStyle = '#0a0608'; g.fillRect(0, 0, 64, 88);
    g.fillStyle = '#1a1016'; g.beginPath(); g.ellipse(32, 44, 28, 40, 0, 0, Math.PI * 2); g.fill();
    for (const cx of [21, 43]) { g.fillStyle = '#f2ead6'; g.beginPath(); g.ellipse(cx, 34, 8, 12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#15110e'; g.beginPath(); g.ellipse(cx, 36, 6, 9, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f2ead6'; g.beginPath(); g.moveTo(cx, 33); g.lineTo(cx + 6, 28); g.lineTo(cx + 6, 33); g.closePath(); g.fill(); }
    g.fillStyle = '#f2ead6'; g.beginPath(); g.moveTo(8, 56); g.quadraticCurveTo(32, 80, 56, 56); g.quadraticCurveTo(32, 66, 8, 56); g.fill(); // a too-wide grin
    g.fillStyle = '#15110e'; for (let x = 12; x < 54; x += 5) g.fillRect(x, 58 + Math.sin((x - 8) / 48 * Math.PI) * 7, 1, 5);
    // shards of glass still hanging on round the edge, cracks running across
    g.fillStyle = 'rgba(160,176,190,0.85)';
    for (const [a, b] of [[0, 0.9], [1.6, 2.3], [3.2, 4.1], [4.8, 5.5]]) { g.beginPath(); g.moveTo(32 + Math.cos(a) * 40, 44 + Math.sin(a) * 52); g.lineTo(32 + Math.cos((a + b) / 2) * 18, 44 + Math.sin((a + b) / 2) * 24); g.lineTo(32 + Math.cos(b) * 40, 44 + Math.sin(b) * 52); g.closePath(); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 1;
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(32 + Math.cos(a) * 8, 44 + Math.sin(a) * 10); g.lineTo(32 + Math.cos(a + 0.15) * 24, 44 + Math.sin(a + 0.15) * 30); g.lineTo(32 + Math.cos(a) * 40, 44 + Math.sin(a) * 52); g.stroke(); }
  }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
let MIRROR_TEX = null;
const mirrorTexes = () => (MIRROR_TEX ||= [mirrorTex(false), mirrorTex(true)]);
const PROP_TEX = new Map();
function understudy() {
  const g = new THREE.Group();
  const ash = P.ash(), walnut = P.walnut(), velvet = P.velvet(), fringe = P.fringe(), gilt = P.gilt(), back = P.mirrorBack(), glove = P.glove();
  const eyeMat = eyeM('#fff2c8');
  const [glassOk, glassBroken] = mirrorTexes();
  const glassMat = new THREE.MeshLambertMaterial({ map: glassOk, emissiveMap: glassOk, emissive: new THREE.Color(0.38, 0.38, 0.4), transparent: true, alphaTest: 0.3 }); /* its own: the map swaps when the mirror cracks */
  const propMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false });
  const root = pv(g, 0, 0, 0);
  const H0 = 1.32;
  const hips = pv(root, 0, H0, 0);
  bx(hips, 0.34, 0.2, 0.22, ash, 0, 0, 0);
  // jointed wooden legs with ball joints
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.12, -0.08, 0); ball(th, 0.08, walnut); bx(th, 0.13, 0.54, 0.13, ash, 0, -0.32, 0);
    const kn = pv(th, 0, -0.6, 0); ball(kn, 0.07, walnut); bx(kn, 0.1, 0.52, 0.1, ash, 0, -0.3, 0);
    const an = pv(kn, 0, -0.6, 0); ball(an, 0.055, walnut); bx(an, 0.14, 0.08, 0.3, ash, 0, -0.04, 0.07);
    return { th, kn, an, sd };
  });
  const torso = pv(hips, 0, 0.1, 0);
  bx(torso, 0.07, 0.16, 0.07, walnut, 0, 0.06, 0); ball(torso, 0.08, walnut, 0, 0.13, 0);
  const chest = pv(torso, 0, 0.18, 0);
  bx(chest, 0.32, 0.18, 0.2, ash, 0, 0.06, 0); // waist
  bx(chest, 0.46, 0.42, 0.26, ash, 0, 0.32, 0); // ribcage
  bx(chest, 0.62, 0.13, 0.24, ash, 0, 0.53, 0); // shoulders
  // a dusty plum velvet stage drape: over the left shoulder, a little cape behind, gold fringe
  bx(chest, 0.2, 0.7, 0.04, velvet, -0.1, 0.27, 0.145, 0, 0, 0.55);
  bx(chest, 0.58, 0.95, 0.035, velvet, 0, 0.1, -0.15, 0.08, 0, 0);
  bx(chest, 0.58, 0.12, 0.03, fringe, 0, -0.41, -0.19, 0.08, 0, 0);
  bx(chest, 0.22, 0.12, 0.03, fringe, 0.1, -0.07, 0.17, 0, 0, 0.55);
  const arms = [-1, 1].map((sd) => {
    const a = pv(chest, sd * 0.34, 0.52, 0); ball(a, 0.075, walnut); bx(a, 0.1, 0.48, 0.1, ash, 0, -0.28, 0);
    const el = pv(a, 0, -0.55, 0); ball(el, 0.06, walnut); bx(el, 0.085, 0.44, 0.085, ash, 0, -0.26, 0);
    const hnd = pv(el, 0, -0.52, 0); bx(hnd, 0.19, 0.06, 0.19, glove, 0, 0.04, 0); bx(hnd, 0.17, 0.15, 0.15, glove, 0, -0.06, 0.01);
    return { a, el, hnd, sd };
  });
  // 🪧 the copied prop: a flat cut-out of what YOU are holding, held up in its right hand
  const prop = keep(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), propMat)); prop.position.set(0, -0.2, 0.12); prop.visible = false;
  arms[1].hnd.add(prop);
  const neck = pv(chest, 0, 0.6, 0); bx(neck, 0.06, 0.2, 0.06, walnut, 0, 0.08, 0); ball(neck, 0.06, walnut, 0, 0.19, 0);
  const head = pv(neck, 0, 0.2, 0);
  // the face: an old oval hand mirror in a gilded frame (12 frame pieces round the oval + a little crest on top)
  const RX = 0.27, RY = 0.36, CY = 0.36;
  for (let k = 0; k < 14; k++) {
    const a0 = (k / 14) * Math.PI * 2, a1 = ((k + 1) / 14) * Math.PI * 2;
    const x0 = Math.sin(a0) * RX, y0 = Math.cos(a0) * RY, x1 = Math.sin(a1) * RX, y1 = Math.cos(a1) * RY;
    const len = Math.hypot(x1 - x0, y1 - y0) + 0.03;
    bx(head, len, 0.06, 0.07, gilt, (x0 + x1) / 2, CY + (y0 + y1) / 2, 0.01, 0, 0, Math.atan2(y1 - y0, x1 - x0));
  }
  bx(head, 0.14, 0.1, 0.06, gilt, 0, CY + RY + 0.06, 0.01, 0, 0, Math.PI / 4); bx(head, 0.06, 0.06, 0.07, gilt, 0, CY + RY + 0.14, 0.01);
  bx(head, 0.1, 0.12, 0.06, gilt, 0, CY - RY - 0.03, 0.01); // where the mirror's handle would be, sitting on the neck
  const backM = new THREE.Mesh(new THREE.CircleGeometry(1, 18), back); backM.scale.set(RX, RY, 1); backM.position.set(0, CY, -0.022); backM.rotation.y = Math.PI; head.add(backM);
  const glass = keep(new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RY * 2), glassMat)); glass.position.set(0, CY, 0.03); head.add(glass);
  // pie-cut eyes behind the glass: only shine through when it is broken
  const pupils = [-1, 1].map((sd) => keep(bx(head, 0.04, 0.05, 0.01, eyeMat, sd * 0.1, CY + 0.06, 0.036)));
  const halos = [-1, 1].map((sd) => halo(head, '#ffe8a8', 0.16, sd * 0.1, CY + 0.06, 0.045));
  let ph = Math.random() * 6, broke = null, propId = undefined, crouchK = 0, chargeK = 0;
  const setBroken = (b) => { if (b === broke) return; broke = b; glassMat.map = glassMat.emissiveMap = b ? glassBroken : glassOk; glassMat.needsUpdate = true; for (const p of pupils) p.visible = b; for (const h of halos) h.visible = b; };
  setBroken(false);
  let propWait = 0;
  const setProp = (id) => {
    if (id === propId) return;
    if (!id) { propId = id; prop.visible = false; return; }
    let tex = PROP_TEX.get(id);
    if (!tex && propWait-- <= 0) { try { const url = itemIcon(id); if (url) { tex = new THREE.TextureLoader().load(url); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; PROP_TEX.set(id, tex); } } catch { /* no icon yet */ } if (!tex) propWait = 30; }
    if (!tex) { prop.visible = false; return; } /* (tries again in a moment: some icons are drawn later) */
    propId = id; propMat.map = tex; propMat.needsUpdate = true; prop.visible = true;
  };
  const out = api(g, 2.95, 0.45, pupils, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, still = !!s.mirrorStill;
    setBroken(!!s.broken);
    setProp(s.prop || null);
    crouchK = lerp(crouchK, s.crouch ? 1 : 0, Math.min(1, dt * 10));
    chargeK = lerp(chargeK, s.charge ? 1 : 0, Math.min(1, dt * 5));
    const mv = Math.min(1, sp / 3);
    if (!still) ph += dt * (2.4 + sp * 2.0) * (1 + chargeK * 0.5); /* you stopped → it stops, frozen mid-step */
    const p = chargeK > 0.5 ? jerk(ph, 3) : ph; /* charging: a jerky stop-motion run */
    // a stiff, exact mannequin walk (it mirrors yours)
    legs.forEach(({ th, kn, an }, i) => {
      const w = Math.sin(p + i * Math.PI) * mv;
      th.rotation.x = w * (0.55 + chargeK * 0.35) - crouchK * 0.9;
      kn.rotation.x = Math.max(0, -w) * (0.8 + chargeK * 0.5) + crouchK * 1.6;
      an.rotation.x = -crouchK * 0.7;
    });
    hips.position.y = H0 - crouchK * 0.4 + Math.abs(Math.sin(p)) * 0.04 * mv + (still ? 0 : Math.sin(t * 1.2) * 0.01);
    torso.rotation.x = chargeK * 0.45 + crouchK * 0.3 + (s.stumble ? 0.5 : 0);
    torso.rotation.z = s.stumble ? Math.sin(t * 3) * 0.15 : 0;
    chest.rotation.y = Math.sin(p) * 0.12 * mv;
    arms.forEach(({ a, el }, i) => {
      const w = Math.sin(p + i * Math.PI + Math.PI) * mv;
      if (i === 1 && prop.visible && !chargeK) { a.rotation.x = -1.1; a.rotation.z = -0.1; el.rotation.x = -0.6; prop.rotation.x = 1.7 + torso.rotation.x; } // holds its copy up, turned to face you
      else { a.rotation.x = w * 0.6; a.rotation.z = (i ? -1 : 1) * 0.1; el.rotation.x = -0.15 - Math.abs(w) * 0.25; }
      if (chargeK > 0.05) { a.rotation.x = lerp(a.rotation.x, -1.45 + Math.sin(p * 2 + i) * 0.2, chargeK); el.rotation.x = lerp(el.rotation.x, -0.2, chargeK); } // arms out, reaching
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ a }) => { a.rotation.x = -1.9 * k; }); }
    if (still) head.rotation.set(head.userData.lp || 0, head.userData.ly || 0, 0); else track(head, s, dt, 0.8, 0.4);
    head.rotation.z = chargeK * Math.sin(t * 9) * 0.12 + (s.stumble ? 0.4 : 0);
  }, head);
  out.rig = { hips, torso, chest, legs, arms, neck, head, glass, prop };
  out.setBroken = setBroken;
  out.setPropTexture = (tex) => { PROP_TEX.set('__test', tex); propId = undefined; setProp('__test'); }; /* dev preview */
  return out;
}

export const HORROR52_BUILDERS = { puddlebill, understudy };
