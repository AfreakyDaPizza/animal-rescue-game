// 😱 v54d redesigns (kid, Issue #41, 2027-01-01: "the breathe behind is ugly as hell, the rat mimic can get some help",
// "stone lurker is ugly", "antlerfiend is soo ugly"). Same art kit as horrorModels.js / horrorModels54b.js (32 px canvas
// textures, glowing eyes + halos, faint self-light at night, static parts merged per material by bake(), s.lookYaw / lookPitch
// head tracking). These builders win over the old ones (horrorModels.js ratMimic, monsterModels.js antlerfiend,
// monsterModels2.js breathBehind / stoneLurker; kept there, no longer used).
//  · 🫁 The Breath Behind — a gaunt, too-tall, hunched grey thing. A huge barrel rib cage that HEAVES with every breath (a cold
//                           pale glow deep inside), a long two-part neck bending forward over you, a small skull with empty
//                           black sockets, and a face that is mostly one wide wet mouth (flat teeth, a long tongue, strings of
//                           spit) that breathes out puffs of fog. Long arms that hang to its knees.
//  · 🐀 Rat Mimicer       — still a little brown rat while disguised (reveal 0). The reveal stretches it into a 2.7 m rat-thing:
//                           a long bare rat skull with deep sockets + red glowing eyes and long yellow incisors, a bony spine
//                           that GROWS longer as it unfolds, too-many-jointed arms and legs, mangy fur strips, a long ringed tail.
//  · 🪨 The Stone-Lurker  — a massive craggy rock-and-root creature: tilted boulders bound by roots, moss hanging off it, glowing
//                           fissures all over, a head sunk between its shoulders with a huge glowing fissure MAW (rock-shard
//                           teeth) and eyes peering out of cracks. Rubble keeps falling off it (lots while it bursts out).
//  · 🦌 Antlerfiend       — a gaunt deer-skull creature: huge branching antlers with rags hanging off them, a bare skull with
//                           glowing eyes deep in its sockets and a jaw that drops WIDE when it screams, ragged fur over a
//                           rib cage, long thin limbs and hooves, long claws. Drops onto all fours when it chases (s.crawl).
// Each api also gets `rig` (named pivots) so the EVO forms (evoFormsA.js / evoFormsB.js) can find their bones.
// No blood or gore anywhere: mouths and cracks GLOW (cold white / amber / red eyes) instead.
import * as THREE from 'three';
import { tex, mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack } from './horrorModels.js';
import { spike, beam, tear } from './horrorModels54b.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const jerk = (v, n = 4) => Math.round(v * n) / n; /* snap a smooth swing into twitchy steps */
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
/* thin wandering lines (veins / roots / cracks) as 1 px random walks */
function veins(g, s, r, col, n, len) { g.fillStyle = col; for (let k = 0; k < n; k++) { let x = Math.floor(r() * s), y = Math.floor(r() * s); for (let i = 0; i < len; i++) { g.fillRect(x, y, 1, 1); x = (x + (r() < 0.5 ? 1 : -1) + s) % s; y = (y + (r() < 0.7 ? 1 : 0)) % s; } } }
/* a soft fog puff (normal blending, so it is grey breath and not a glow) */
function puff(parent) {
  const s = halo(parent, '#dde4e8', 0.2, 0, 0, 0);
  s.material.blending = THREE.NormalBlending; s.material.opacity = 0;
  return s;
}

// ═════════════ 🫁 The Breath Behind ═════════════
function breathMats() {
  const skin = mat('bb54skin', 32, (g, s, r) => { fill(g, s, ['#7e7a80', '#76727a', '#86828a', '#6e6a72'], r, 2); veins(g, s, r, 'rgba(60,52,78,0.55)', 5, 30); dots(g, s, ['#64606a', '#908c94'], 22, r, 1, 1); }, { glowAmt: 0.17 });
  const skinD = mat('bb54skinD', 32, (g, s, r) => { fill(g, s, ['#4a464e', '#433f47', '#524e56'], r, 2); for (let y = 2; y < s; y += 4) { g.fillStyle = 'rgba(24,20,30,0.45)'; g.fillRect(0, y, s, 1); } veins(g, s, r, 'rgba(30,26,40,0.5)', 3, 24); }, { glowAmt: 0.12 });
  const bone = mat('bb54bone', 16, (g, s, r) => { fill(g, s, ['#cfc8b6', '#c2bba8', '#d8d2c2'], r); g.fillStyle = '#8e8674'; g.fillRect(0, s - 2, s, 2); dots(g, s, ['#a8a08c'], 5, r); }, { glowAmt: 0.3 });
  const tooth = mat('bb54tooth', 16, (g, s, r) => { fill(g, s, ['#e2dcc4', '#d6ceb4', '#ece6d2'], r); g.fillStyle = '#8a826c'; g.fillRect(0, 0, s, 2); g.fillRect(s - 1, 0, 1, s); }, { glowAmt: 0.4 });
  const nail = mat('bb54nail', 16, (g, s, r) => { fill(g, s, ['#2e2a30', '#26222a'], r); g.fillStyle = '#b8b0a4'; g.fillRect(0, 0, s, 4); }, { glowAmt: 0.25 });
  /* the face: empty black sockets high up, two slit nostrils, skin stretched down into the mouth */
  const face = mat('bb54face', 32, (g, s, r) => {
    fill(g, s, ['#7e7a80', '#76727a', '#86828a'], r, 2);
    for (const cx of [9, 22]) { g.fillStyle = '#4a4650'; g.fillRect(cx - 6, 5, 13, 12); g.fillStyle = '#1a171c'; g.fillRect(cx - 5, 6, 11, 10); g.fillStyle = '#030203'; g.fillRect(cx - 4, 7, 9, 8); }
    g.fillStyle = '#2a2630'; g.fillRect(14, 19, 1, 5); g.fillRect(17, 19, 1, 5);
    for (let x = 2; x < 30; x += 3) { g.fillStyle = 'rgba(40,34,48,0.4)'; g.fillRect(x, 24, 1, 8); } /* stretched skin lines */
  }, { glowAmt: 0.2 });
  /* wet look: shiny Phong (specular highlights) for the inside of the mouth, gums and tongue. Grey-mauve, never red */
  const wet = new THREE.MeshPhongMaterial({ color: '#2c2530', specular: '#5a5664', shininess: 60, emissive: '#0c080e' });
  const gum = new THREE.MeshPhongMaterial({ color: '#8a7480', specular: '#8a8690', shininess: 80, emissive: '#1c1418' });
  const spit = new THREE.MeshPhongMaterial({ color: '#d8dce2', specular: '#ffffff', shininess: 120, transparent: true, opacity: 0.55, emissive: '#2a2c30' });
  return { skin, skinD, bone, tooth, nail, face, wet, gum, spit };
}

function breathBehind() {
  const g = new THREE.Group();
  const M = breathMats();
  const sock = glowM('bb54sock', '#020102');
  const coldMat = new THREE.MeshBasicMaterial({ color: '#a8d8e4', toneMapped: false }); /* per monster: the cold glow pulses with the breath */
  const eyeMat = eyeM('#b8b0a0', { transparent: true, opacity: 0.75 });
  const root = pv(g, 0, 0, 0);
  const HIP = 1.15;
  /* root children (order matters for evoWarp paths): 0 legL, 1 legR, 2 torso */
  const legs = [-1, 1].map((sd) => {
    const th = pv(root, sd * 0.13, HIP, 0);
    bx(th, 0.11, 0.62, 0.12, M.skin, 0, -0.3, 0); bx(th, 0.13, 0.12, 0.13, M.bone, 0, -0.6, 0.02);
    const kn = pv(th, 0, -0.6, 0); bx(kn, 0.085, 0.56, 0.09, M.skin, 0, -0.28, 0);
    const an = pv(kn, 0, -0.56, 0); bx(an, 0.1, 0.05, 0.3, M.skinD, 0, -0.01, 0.08);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.026; beam(an, [x, -0.02, 0.22], [x * 1.3, -0.03, 0.32], 0.018, 0.018, M.skinD); spike(an, [x * 1.3, -0.03, 0.32], [x * 1.3, -0.04, 0.37], 0.01, M.nail); }
    return { th, kn, an };
  });
  const torso = pv(root, 0, HIP + 0.04, 0);
  /* torso children: 0 chest, 1 belly, 2 shoulderL, 3 shoulderR */
  const chest = pv(torso, 0, 0.42, 0.02);
  const belly = pv(torso, 0, 0.0, 0);
  const SH = [-1, 1].map((sd) => pv(torso, sd * 0.36, 0.97, 0.17));
  bx(torso, 0.3, 0.16, 0.2, M.skinD, 0, 0.0, 0); /* pelvis */
  for (const sd of [-1, 1]) bx(torso, 0.08, 0.1, 0.1, M.bone, sd * 0.15, 0.03, 0.05); /* jutting hip bones */
  bx(belly, 0.22, 0.38, 0.16, M.skin, 0, 0.24, 0.0); /* a thin, sunken waist */
  for (let k = 0; k < 4; k++) bx(torso, 0.06, 0.06, 0.06, M.bone, 0, 0.1 + k * 0.1, -0.1); /* spine knobs */
  // 🫁 the huge barrel rib cage: dark wet hollow, bone ribs round it, a cold glow deep inside, skin over the back
  bx(chest, 0.56, 0.56, 0.4, M.wet, 0, 0.3, 0.0);
  const lungs = [-1, 1].map((sd) => keep(bx(chest, 0.18, 0.34, 0.12, coldMat, sd * 0.12, 0.32, 0.12)));
  const lungHalo = halo(chest, '#a8d8e4', 0.9, 0, 0.32, 0.2);
  bx(chest, 0.66, 0.62, 0.12, M.skin, 0, 0.3, -0.2); /* back skin */
  for (const sd of [-1, 1]) bx(chest, 0.05, 0.56, 0.3, M.skinD, sd * 0.31, 0.3, -0.06); /* skin stretched down the sides */
  for (let k = 0; k < 6; k++) {
    const y = 0.07 + k * 0.095, w = 0.36 - Math.abs(k - 2.6) * 0.03;
    for (const sd of [-1, 1]) {
      beam(chest, [sd * 0.06, y + 0.02, -0.2], [sd * w, y, -0.04], 0.04, 0.045, M.bone);
      beam(chest, [sd * w, y, -0.04], [sd * w * 0.86, y - 0.03, 0.18], 0.04, 0.045, M.bone);
      beam(chest, [sd * w * 0.86, y - 0.03, 0.18], [sd * 0.05, y - 0.07, 0.25], 0.035, 0.04, M.bone);
    }
  }
  bx(chest, 0.07, 0.5, 0.05, M.bone, 0, 0.3, 0.255); /* breastbone */
  bx(chest, 0.78, 0.13, 0.32, M.skin, 0, 0.62, -0.04); /* bony shoulders */
  for (const sd of [-1, 1]) { bx(chest, 0.14, 0.14, 0.14, M.bone, sd * 0.36, 0.62, -0.02); beam(chest, [sd * 0.05, 0.66, 0.12], [sd * 0.33, 0.62, 0.1], 0.04, 0.04, M.bone); } /* collar bones */
  for (let k = 0; k < 4; k++) bx(chest, 0.07, 0.07, 0.07, M.bone, 0, 0.1 + k * 0.15, -0.27);
  // the long neck: two segments bending forward and down over you
  const neck1 = pv(chest, 0, 0.64, 0.06);
  bx(neck1, 0.11, 0.38, 0.11, M.skin, 0, 0.18, 0); for (let k = 0; k < 3; k++) bx(neck1, 0.06, 0.06, 0.06, M.bone, 0, 0.06 + k * 0.12, -0.065);
  const neck2 = pv(neck1, 0, 0.36, 0);
  bx(neck2, 0.1, 0.32, 0.1, M.skin, 0, 0.15, 0); for (let k = 0; k < 2; k++) bx(neck2, 0.055, 0.055, 0.055, M.bone, 0, 0.08 + k * 0.13, -0.06);
  const headBase = pv(neck2, 0, 0.3, 0);
  const head = pv(headBase, 0, 0, 0);
  // the head: a small skull on top, then the WIDE, always-agape wet mouth that is most of its face
  bx(head, 0.26, 0.2, 0.28, fronted(M.skin, M.face), 0, 0.42, 0.0);
  bx(head, 0.2, 0.06, 0.24, M.skin, 0, 0.55, -0.02);
  bx(head, 0.22, 0.24, 0.08, M.skinD, 0, 0.3, -0.16); /* back of the skull */
  for (const sd of [-1, 1]) bx(head, 0.085, 0.075, 0.01, sock, sd * 0.066, 0.445, 0.142);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.016, 0.016, 0.01, eyeMat, sd * 0.066, 0.44, 0.148)));
  bx(head, 0.38, 0.08, 0.3, M.skin, 0, 0.28, 0.02); /* cheekbones, stretched WIDE */
  for (const sd of [-1, 1]) bx(head, 0.05, 0.05, 0.06, M.bone, sd * 0.18, 0.3, 0.1);
  bx(head, 0.36, 0.025, 0.02, M.gum, 0, 0.245, 0.17); /* glistening gum line */
  bx(head, 0.32, 0.03, 0.26, M.wet, 0, 0.235, 0.03); /* the roof of the mouth */
  bx(head, 0.32, 0.3, 0.03, M.wet, 0, 0.12, -0.11); /* the back of the throat */
  const throat = keep(bx(head, 0.1, 0.12, 0.02, coldMat, 0, 0.12, -0.09));
  for (let k = 0; k < 15; k++) { const x = -0.165 + k * 0.0236, l = 0.055 + (k % 3 === 1 ? 0.025 : 0) + (k % 4 === 2 ? 0.012 : 0); bx(head, 0.018, l, 0.018, M.tooth, x, 0.24 - l / 2, 0.165 - x * x * 1.6); } /* too many long flat teeth */
  const jaw = pv(head, 0, 0.24, -0.12);
  bx(jaw, 0.34, 0.07, 0.36, M.skin, 0, -0.2, 0.16); bx(jaw, 0.22, 0.05, 0.14, M.skin, 0, -0.25, 0.28); /* the long hanging jaw + chin */
  bx(jaw, 0.3, 0.02, 0.32, M.wet, 0, -0.16, 0.15);
  for (const sd of [-1, 1]) { bx(jaw, 0.02, 0.24, 0.3, M.skinD, sd * 0.168, -0.08, 0.13); bx(jaw, 0.012, 0.22, 0.26, M.wet, sd * 0.155, -0.08, 0.13); } /* stretched cheek skin down the sides */
  bx(jaw, 0.32, 0.02, 0.02, M.gum, 0, -0.155, 0.31);
  for (let k = 0; k < 14; k++) { const x = -0.155 + k * 0.0238, l = 0.045 + (k % 3 === 0 ? 0.02 : 0), z = 0.305 - x * x * 1.6; bx(jaw, 0.018, l, 0.018, M.tooth, x, -0.155 + l / 2, z); }
  const tongue = pv(jaw, 0, -0.14, 0.02);
  bx(tongue, 0.12, 0.035, 0.18, M.gum, 0, 0.01, 0.08); const tip = pv(tongue, 0, 0.005, 0.17); bx(tip, 0.09, 0.03, 0.12, M.gum, 0, 0, 0.05);
  /* strings of spit between the teeth (stretch as the jaw opens) */
  const strings = [[-0.1, 0.15], [0.03, 0.17], [0.12, 0.14]].map(([x, z]) => { const m = keep(bx(head, 0.007, 1, 0.007, M.spit, x, 0.15, z)); m.userData.z = z; return m; });
  const puffs = [0, 1, 2].map(() => puff(head));
  // long arms hanging to its knees, long fingers
  const arms = SH.map((sh, i) => {
    const sd = i ? 1 : -1;
    bx(sh, 0.13, 0.13, 0.13, M.bone, 0, 0, 0); bx(sh, 0.08, 0.66, 0.08, M.skin, 0, -0.33, 0);
    const el = pv(sh, 0, -0.66, 0); bx(el, 0.1, 0.09, 0.1, M.bone, 0, 0, 0); bx(el, 0.07, 0.62, 0.07, M.skin, 0, -0.31, 0);
    const hand = pv(el, 0, -0.62, 0); bx(hand, 0.11, 0.13, 0.045, M.skinD, 0, -0.06, 0);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const f = pv(hand, (k - 1.5) * 0.028, -0.12, 0); beam(f, [0, 0, 0], [0, -0.17, 0.01], 0.02, 0.02, M.skinD); beam(f, [0, -0.17, 0.01], [0, -0.3, 0.06], 0.017, 0.017, M.skinD); spike(f, [0, -0.3, 0.06], [0, -0.34, 0.1], 0.011, M.nail); fingers.push(f); }
    beam(hand, [-sd * 0.055, -0.07, 0.02], [-sd * 0.08, -0.18, 0.07], 0.02, 0.02, M.skinD);
    return { sh, el, hand, fingers, sd };
  });
  let ph = Math.random() * 6, bp = Math.random() * 6;
  const out = api(g, 2.4, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, al = s.alert ? 1 : 0, mv = Math.min(1, sp / 2.4);
    ph += dt * (0.8 + sp * 1.8);
    bp += dt * (al ? 3.4 : 2.2); /* heavy breathing, faster when it is close */
    const br = Math.sin(bp), exhale = Math.max(0, -Math.cos(bp)); /* br rising = in, falling = out */
    legs.forEach(({ th, kn, an }, i) => { const p = ph + i * Math.PI, w = Math.sin(p); th.rotation.x = -0.22 - w * 0.5 * mv; kn.rotation.x = 0.42 + Math.max(0, Math.cos(p)) * 0.7 * mv; an.rotation.x = -0.18 + Math.max(0, w) * 0.2 * mv; });
    torso.position.y = HIP + 0.04 + Math.abs(Math.sin(ph)) * 0.04 * mv + br * 0.015;
    torso.rotation.set(0.35 + br * 0.03, Math.sin(ph) * 0.1 * mv, Math.sin(ph) * 0.04 * mv);
    chest.rotation.x = 0.3 - br * 0.05;
    chest.scale.set(1 + br * 0.07, 1 + br * 0.04, 1 + br * 0.15);
    belly.scale.set(1 - br * 0.08, 1, 1 - br * 0.12);
    neck1.rotation.x = 0.72 + br * 0.04; neck2.rotation.x = 0.5 - br * 0.05;
    headBase.rotation.x = -1.55 + br * 0.06;
    arms.forEach(({ sh, el, hand, fingers, sd }, i) => {
      const p = ph + i * Math.PI;
      sh.rotation.x = -0.45 - Math.sin(p - 0.4) * 0.25 * mv + Math.sin(t * 0.9 + i) * 0.03;
      sh.rotation.z = sd * (0.12 + br * 0.03);
      el.rotation.x = -0.18 + Math.sin(t * 1.1 + i * 2) * 0.03; hand.rotation.x = 0.05;
      fingers.forEach((f, k) => { f.rotation.x = -(0.2 + jerk(Math.max(0, Math.sin(t * 2.1 + k * 1.7 + i * 3)), 2) * 0.35); f.rotation.z = (k - 1.5) * 0.08; });
    });
    if (at > 0) { /* reaches over you: arms up and forward, neck lunges, mouth gapes */
      const k = Math.sin(at * Math.PI);
      arms.forEach(({ sh, el, fingers }) => { sh.rotation.x = -0.45 - 1.5 * k; el.rotation.x = -0.18 - 0.4 * k; fingers.forEach((f) => { f.rotation.x = -0.1 - 0.5 * k; }); });
      neck1.rotation.x += 0.25 * k; headBase.rotation.x -= 0.2 * k;
    }
    const open = 0.06 + exhale * (0.14 + al * 0.12) + Math.sin(at * Math.PI) * 0.5;
    jaw.rotation.x = open;
    tongue.rotation.x = -0.05 + Math.sin(t * 1.7) * 0.06; tip.rotation.x = 0.15 + Math.sin(t * 2.3) * 0.1 + exhale * 0.15;
    strings.forEach((m, k) => { const z = m.userData.z + 0.12, ylo = 0.24 + (-0.12) * Math.cos(open) - z * Math.sin(open), yhi = 0.215, len = Math.max(0.01, (yhi - ylo) * (0.92 + 0.08 * Math.sin(t * 3 + k))); m.scale.y = len; m.position.y = yhi - len / 2; m.visible = open < 0.55; });
    track(head, s, dt, 0.85, 0.4);
    // 🌫️ breath: a puff of fog rolls out of the mouth on every breath out
    puffs.forEach((p, k) => {
      const c = ((bp / (Math.PI * 2)) + k / 3) % 1, life = c;
      p.position.set(Math.sin(k * 2.1 + t * 0.3) * 0.05, 0.12 - life * 0.05 + life * life * 0.15, 0.24 + life * 0.55);
      p.scale.setScalar(0.12 + life * 0.55);
      p.material.opacity = (0.5 * (1 - life)) * smooth(0, 0.08, life) * (0.35 + 0.65 * exhale + al * 0.2);
    });
    const glow = 0.45 + 0.35 * (br * 0.5 + 0.5) + al * 0.15;
    coldMat.color.setRGB(0.66 * glow, 0.85 * glow, 0.9 * glow);
    lungs.forEach((l) => l.scale.set(1 + br * 0.15, 1 + br * 0.1, 1));
    lungHalo.material.opacity = 0.25 + 0.25 * glow; throat.scale.setScalar(0.8 + exhale * 0.4);
  }, head);
  out.rig = { root, legs, torso, chest, belly, neck1, neck2, headBase, head, jaw, tongue, arms };
  return out;
}

// ═════════════ 🐀 Rat Mimicer ═════════════
function ratMats() {
  const fur = mat('rm54fur', 32, (g, s, r) => { fill(g, s, ['#5e5248', '#54493f', '#685c51', '#4c4239'], r, 1); for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? '#3a3029' : '#7e7266'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 3); } }, { glowAmt: 0.15 });
  const furD = mat('rm54furD', 32, (g, s, r) => { fill(g, s, ['#2e2721', '#28221d', '#352d26'], r, 1); for (let i = 0; i < 40; i++) { g.fillStyle = '#1a1612'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 3); } }, { glowAmt: 0.1 });
  const mange = mat('rm54mange', 32, (g, s, r) => { fill(g, s, ['#3a3029', '#2e2721', '#463a31'], r, 1); for (let x = 0; x < s; x += 2) { g.fillStyle = 'rgba(120,108,94,0.35)'; g.fillRect(x, 0, 1, s); } tear(g, s, r, 4, 18, 2); }, { glowAmt: 0.1, alphaTest: 0.5, side: THREE.DoubleSide });
  const pink = mat('rm54pink', 16, (g, s, r) => { fill(g, s, ['#b88a86', '#ac7e7a', '#c49894'], r); for (let y = 1; y < s; y += 3) { g.fillStyle = '#8e6662'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.2 });
  const hide = mat('rm54hide', 32, (g, s, r) => { fill(g, s, ['#8e7c78', '#847270', '#988682', '#7a6a66'], r, 2); veins(g, s, r, 'rgba(70,52,60,0.5)', 4, 26); dots(g, s, ['#5e4e4c', '#a89894'], 14, r, 1, 1); }, { glowAmt: 0.18 });
  const tail = mat('rm54tail', 16, (g, s, r) => { fill(g, s, ['#a88480', '#9c7a76', '#b08e8a'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = '#6e5250'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.2 });
  const bone = mat('rm54bone', 16, (g, s, r) => { fill(g, s, ['#d6ccb4', '#c8bea6', '#e0d8c2'], r); g.fillStyle = '#8e846c'; g.fillRect(0, s - 2, s, 2); dots(g, s, ['#a89e86'], 5, r); }, { glowAmt: 0.3 });
  /* the long bare skull: big dark sockets at the back of the snout, cracks */
  const skull = mat('rm54skull', 32, (g, s, r) => { fill(g, s, ['#d6ccb4', '#cec4ac', '#ded6c0', '#c4baa2'], r, 2); crack(g, s, '#6e6450', r, 3); dots(g, s, ['#a89e86', '#8e846c'], 14, r, 1, 1); }, { glowAmt: 0.28 });
  const skullF = mat('rm54skullF', 32, (g, s, r) => {
    fill(g, s, ['#d6ccb4', '#cec4ac', '#ded6c0'], r, 2); crack(g, s, '#6e6450', r, 2);
    for (const cx of [8, 23]) { g.fillStyle = '#5e5442'; g.fillRect(cx - 6, 6, 12, 13); g.fillStyle = '#1a1612'; g.fillRect(cx - 5, 7, 10, 11); g.fillStyle = '#030202'; g.fillRect(cx - 4, 8, 8, 9); }
    g.fillStyle = '#2a241c'; g.fillRect(14, 22, 4, 6);
  }, { glowAmt: 0.28 });
  const tooth = mat('rm54tooth', 16, (g, s, r) => { fill(g, s, ['#e0b450', '#d4a440', '#ecc468'], r); g.fillStyle = '#8a6420'; g.fillRect(0, 0, s, 3); g.fillStyle = '#fff0b8'; g.fillRect(0, s - 3, s, 2); }, { glowAmt: 0.45 });
  const claw = mat('rm54claw', 16, (g, s, r) => { fill(g, s, ['#2a2420', '#221c18'], r); g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, s, 4); }, { glowAmt: 0.28 });
  const ear = mat('rm54ear', 16, (g, s, r) => { fill(g, s, ['#8a6864', '#7e5e5a', '#946e6a'], r); for (let i = 0; i < 4; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * s), 2, 2); g.clearRect(s - 4, 0, 4, 5); }, { glowAmt: 0.18, alphaTest: 0.5, side: THREE.DoubleSide });
  return { fur, furD, mange, pink, hide, tail, bone, skull, skullF, tooth, claw, ear };
}

function ratMimic() {
  const g = new THREE.Group();
  const M = ratMats();
  const eyeMat = eyeM('#141010');
  const glowCol = new THREE.Color('#ff3030'), black = new THREE.Color('#141010');
  const sock = glowM('rm54sock', '#030202'), bead = glowM('rm54bead', '#0a0606'), gum = glowM('rm54gum', '#120a0c');
  // --- the little rat (the disguise) ---
  const small = pv(g, 0, 0, 0);
  const sBody = pv(small, 0, 0.14, 0);
  bx(sBody, 0.2, 0.16, 0.32, M.fur, 0, 0, 0); bx(sBody, 0.22, 0.17, 0.14, M.fur, 0, 0.01, -0.1); bx(sBody, 0.15, 0.04, 0.28, M.furD, 0, -0.08, 0);
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { bx(sBody, 0.045, 0.09, 0.05, M.fur, a * 0.08, -0.09, b * 0.11); bx(sBody, 0.055, 0.02, 0.08, M.pink, a * 0.08, -0.135, b * 0.11 + 0.02); } /* legs baked into the body (it scurries: the body bobs) */
  const sHead = pv(sBody, 0, 0.03, 0.17);
  bx(sHead, 0.15, 0.12, 0.13, M.fur, 0, 0, 0.02); bx(sHead, 0.1, 0.08, 0.1, M.fur, 0, -0.015, 0.11); bx(sHead, 0.06, 0.05, 0.06, M.fur, 0, -0.025, 0.18); bx(sHead, 0.035, 0.03, 0.02, M.pink, 0, -0.015, 0.215);
  for (const s2 of [-1, 1]) { bx(sHead, 0.075, 0.08, 0.015, M.pink, s2 * 0.065, 0.09, -0.02, 0, 0, s2 * 0.2); bx(sHead, 0.12, 0.005, 0.005, M.furD, s2 * 0.06, -0.02, 0.17, 0, s2 * 0.4, 0); bx(sHead, 0.026, 0.026, 0.01, bead, s2 * 0.048, 0.025, 0.085); }
  const sTail = []; let st = pv(sBody, 0, 0.01, -0.17);
  for (let i = 0; i < 3; i++) { bx(st, 0.024 - i * 0.005, 0.024 - i * 0.005, 0.2, M.tail, 0, 0, -0.1); sTail.push(st); st = pv(st, 0, 0, -0.2); }
  // --- the rat-thing (2.7 m): digitigrade 3-joint legs, a bony spine that grows, a long bare skull, too-long arms, a long tail ---
  const big = pv(g, 0, 0, 0);
  const HIP = 1.18;
  const hips = pv(big, 0, HIP, -0.15);
  /* hips children: 0 legL, 1 legR, 2 spine0, 3 tail0 */
  const legs = [-1, 1].map((sd) => {
    const th = pv(hips, sd * 0.17, 0, 0); bx(th, 0.17, 0.5, 0.2, M.fur, 0, -0.22, 0.06, 0.3);
    const kn = pv(th, 0, -0.44, 0.14); bx(kn, 0.07, 0.42, 0.08, M.hide, 0, -0.2, -0.05, -0.25);
    const an = pv(kn, 0, -0.4, -0.1); bx(an, 0.05, 0.34, 0.06, M.hide, 0, -0.16, 0.03, 0.2);
    const ft = pv(an, 0, -0.32, 0.07); bx(ft, 0.1, 0.04, 0.2, M.pink, 0, -0.01, 0.08);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.028; beam(ft, [x, -0.015, 0.16], [x * 1.5, -0.02, 0.28], 0.016, 0.016, M.pink); spike(ft, [x * 1.5, -0.02, 0.28], [x * 1.5, -0.03, 0.34], 0.01, M.claw); }
    return { th, kn, an, ft };
  });
  /* the spine: 5 vertebrae going up and forward into a hunch (spacing grows while it unfolds) */
  const spine = []; let sp = hips; const SEG = 0.27;
  for (let k = 0; k < 5; k++) {
    const v = pv(sp, 0, k ? SEG : 0.04, 0); v.rotation.x = k ? 0.22 : 0.05;
    const w = 0.3 + Math.sin((k / 4) * Math.PI) * 0.1;
    bx(v, w, SEG + 0.03, 0.2, k % 2 ? M.hide : M.fur, 0, SEG / 2, 0);
    bx(v, 0.07, 0.09, 0.09, M.bone, 0, SEG / 2, -0.12); spike(v, [0, SEG / 2, -0.14], [0, SEG / 2 + 0.06, -0.24 - (k % 2) * 0.05], 0.025, M.bone);
    if (k > 0 && k < 4) for (const sd of [-1, 1]) beam(v, [sd * 0.06, SEG * 0.6, -0.1], [sd * (w / 2 + 0.02), SEG * 0.45, 0.04], 0.025, 0.025, M.bone); /* ribs poking through */
    bx(v, w + 0.04, SEG * 0.8, 0.02, M.mange, 0, SEG * 0.3, -0.11, 0.25);
    spine.push(v); sp = v;
  }
  const top = spine[4];
  /* top children: 0 neck, 1 armL, 2 armR */
  const neck = pv(top, 0, SEG, 0.04); neck.rotation.x = 0.35;
  const SHs = [-1, 1].map((sd) => pv(top, sd * 0.22, SEG * 0.8, 0.06));
  bx(top, 0.52, 0.12, 0.24, M.hide, 0, SEG * 0.85, 0.0); /* bony shoulders */
  bx(neck, 0.13, 0.3, 0.13, M.hide, 0, 0.14, 0); bx(neck, 0.06, 0.06, 0.06, M.bone, 0, 0.1, -0.08); bx(neck, 0.15, 0.24, 0.02, M.mange, 0, 0.14, -0.08, 0.2);
  const headBase = pv(neck, 0, 0.28, 0.02);
  const head = pv(headBase, 0, 0, 0);
  // the long bare rat skull
  bx(head, 0.26, 0.22, 0.28, fronted(M.skull, M.skullF), 0, 0.08, 0.0);
  bx(head, 0.2, 0.16, 0.26, M.skull, 0, 0.06, 0.25);
  bx(head, 0.14, 0.11, 0.2, M.skull, 0, 0.045, 0.47);
  bx(head, 0.07, 0.05, 0.03, M.furD, 0, 0.07, 0.585); /* the nose hole */
  bx(head, 0.28, 0.16, 0.14, M.fur, 0, 0.12, -0.14); /* mangy fur on the back of its head */
  bx(head, 0.3, 0.2, 0.02, M.mange, 0, 0.08, -0.2, 0.25);
  for (const sd of [-1, 1]) {
    bx(head, 0.01, 0.09, 0.11, sock, sd * 0.102, 0.11, 0.2); /* deep side sockets, further down the snout */
    tris(head, M.ear, [[[sd * 0.1, 0.17, -0.06], [sd * 0.3, 0.42, -0.14], [sd * 0.2, 0.19, -0.16]], [[sd * 0.1, 0.17, -0.06], [sd * 0.26, 0.3, 0.0], [sd * 0.3, 0.42, -0.14]]]);
    for (let k = 0; k < 3; k++) beam(head, [sd * 0.06, 0.03, 0.5], [sd * 0.3, 0.0 + (k - 1) * 0.05, 0.5 + k * 0.03], 0.005, 0.005, M.furD); /* whiskers */
    spike(head, [sd * 0.025, 0.0, 0.55], [sd * 0.03, -0.18, 0.58], 0.024, M.tooth); /* the two long yellow incisors */
  }
  const eyes = [[-1, 0.11, 0.2, 1], [1, 0.11, 0.2, 1], [-1, 0.09, 0.01, 0], [1, 0.09, 0.01, 0]].map(([sd, y, z, side]) => keep(side ? bx(head, 0.012, 0.045, 0.045, eyeMat, sd * 0.108, y, z) : bx(head, 0.05, 0.045, 0.012, eyeMat, sd * 0.065, y, 0.148)));
  const halos = [[-1, 0.11, 0.2], [1, 0.11, 0.2], [-0.6, 0.09, 0.16], [0.6, 0.09, 0.16]].map(([x, y, z]) => halo(head, '#ff3030', 0.16, x * 0.12, y, z));
  bx(head, 0.16, 0.03, 0.4, gum, 0, -0.025, 0.3);
  const jaw = pv(head, 0, -0.03, 0.08);
  bx(jaw, 0.16, 0.06, 0.4, M.skull, 0, -0.04, 0.2); bx(jaw, 0.12, 0.05, 0.14, M.skull, 0, -0.03, 0.42);
  for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) bx(jaw, 0.016, 0.035, 0.016, M.bone, sd * 0.06, 0.0, 0.08 + k * 0.045);
  for (const sd of [-1, 1]) spike(jaw, [sd * 0.02, -0.02, 0.47], [sd * 0.022, 0.12, 0.5], 0.02, M.tooth);
  // too-long arms: 3 bones each, long fingers
  const arms = SHs.map((sh, i) => {
    const sd = i ? 1 : -1;
    bx(sh, 0.12, 0.12, 0.12, M.bone, 0, 0, 0); bx(sh, 0.09, 0.5, 0.1, M.fur, 0, -0.25, 0); bx(sh, 0.1, 0.3, 0.02, M.mange, sd * 0.03, -0.25, -0.05);
    const el = pv(sh, 0, -0.5, 0); bx(el, 0.075, 0.08, 0.075, M.hide, 0, 0, 0); bx(el, 0.06, 0.44, 0.06, M.hide, 0, -0.22, 0);
    const wr = pv(el, 0, -0.44, 0); bx(wr, 0.065, 0.065, 0.065, M.hide, 0, 0, 0); bx(wr, 0.05, 0.3, 0.05, M.hide, 0, -0.15, 0);
    const hand = pv(wr, 0, -0.3, 0); bx(hand, 0.1, 0.09, 0.04, M.pink, 0, -0.04, 0);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.026, a = [x, -0.08, 0], b = [x * 1.3, -0.21, 0.04], c = [x * 1.5, -0.31, 0.12]; beam(hand, a, b, 0.016, 0.016, M.pink); beam(hand, b, c, 0.014, 0.014, M.pink); spike(hand, c, [x * 1.5, -0.32, 0.2], 0.01, M.claw); } /* long fingers, baked into the hand */
    return { sh, el, wr, hand, sd };
  });
  // the long ringed tail
  const tail = []; let tp = pv(hips, 0, 0.05, -0.12);
  for (let i = 0; i < 7; i++) { const w = 0.085 - i * 0.0105; bx(tp, w, w, 0.34, M.tail, 0, 0, -0.17); tail.push(tp); tp = pv(tp, 0, 0, -0.34); }
  /* hips children order check: legs (0,1), spine0 (2), tail0 (3) */
  let ph = Math.random() * 6;
  const api0 = api(g, 0.4, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, spd = s.speed || 0, at = s.attack || 0, al = s.alert ? 1 : 0;
    const r = clamp(s.reveal ?? 1, 0, 1);
    ph += dt * (2 + spd * (r > 0.5 ? 1.4 : 4));
    // 🔁 unfolding: the little rat stretches up and thins out while the rat-thing grows out of it, shuddering
    const k = smooth(0.35, 1, r), shud = r > 0.02 && r < 0.98 ? Math.sin(t * 47) * 0.05 * (1 - Math.abs(r - 0.5) * 2) : 0;
    small.visible = r < 0.85; big.visible = r > 0.15;
    small.scale.set(Math.max(0.05, 1 - r * 0.6), 1 + r * 4, Math.max(0.05, 1 - r * 0.4));
    small.rotation.z = shud * 2;
    big.scale.set(0.25 + k * 0.75 + shud, Math.max(0.05, r), 0.25 + k * 0.75);
    const w = Math.sin(ph) * Math.min(1, spd / 1.5);
    sBody.position.y = 0.14 + Math.abs(w) * 0.025; sBody.rotation.z = w * 0.06;
    sHead.rotation.set(Math.sin(t * 7) * 0.08, Math.sin(t * 1.7) * 0.3, 0);
    sTail.forEach((p, i) => { p.rotation.y = Math.sin(t * 4 + i) * 0.25; p.rotation.x = 0.08; });
    api0.height = 0.4 + r * 2.3;
    if (!big.visible) return;
    const W = Math.sin(ph) * Math.min(1, spd / 2.5), mv = Math.min(1, spd / 2.5);
    legs.forEach(({ th, kn, an }, i) => { const ww = i ? -W : W; th.rotation.x = -0.1 + ww * 0.55; kn.rotation.x = 0.1 + Math.max(0, ww) * 0.55; an.rotation.x = -0.05 - ww * 0.3; });
    hips.position.y = HIP + Math.abs(Math.cos(ph)) * 0.06 * mv + Math.sin(t * 1.3) * 0.02;
    /* the spine grows longer and hunches over as it unfolds */
    spine.forEach((v, i) => { if (i) v.position.y = SEG * (0.55 + 0.45 * k); v.rotation.x = (i ? 0.2 + 0.06 * k : 0.05) + Math.sin(t * 1.3 + i * 0.6) * 0.02 + jerk(Math.sin(t * 0.7 + i), 3) * 0.02; v.rotation.z = Math.sin(ph + i * 0.5) * 0.03 * mv; });
    neck.rotation.x = 0.3; headBase.rotation.x = -(0.05 + 0.2 * 4 + 0.24 * k + 0.3); /* cancel the hunch so the skull faces you */
    arms.forEach(({ sh, el, wr, hand, sd }, i) => {
      const unf = k, sw = i ? W : -W;
      sh.rotation.x = lerp(-1.6, -0.55, unf) + sw * 0.35 + Math.sin(t * 1.1 + i) * 0.04;
      sh.rotation.z = sd * 0.18;
      el.rotation.x = lerp(-2.2, -0.35, unf) + jerk(Math.sin(t * 1.9 + i * 2), 3) * 0.08; /* elbows unfold during the reveal */
      wr.rotation.x = lerp(2.0, 0.35, unf) + Math.sin(t * 2.3 + i) * 0.06; /* the extra joint bends the wrong way */
      hand.rotation.x = -jerk(Math.max(0, Math.sin(t * 3 + i * 2)), 2) * 0.35;
    });
    if (at > 0) { const q = Math.sin(at * Math.PI); arms.forEach(({ sh, el, wr }) => { sh.rotation.x -= q * 1.3; el.rotation.x += q * 0.2; wr.rotation.x -= q * 0.3; }); spine[4].rotation.x += q * 0.25; }
    tail.forEach((p, i) => { p.rotation.x = 0.12 - i * 0.04 + Math.sin(t * 1.7 + i * 0.5) * 0.04; p.rotation.y = Math.sin(t * 2.2 - i * 0.7) * (0.16 + mv * 0.1); });
    jaw.rotation.x = 0.12 + al * (0.12 + Math.sin(t * 2.2) * 0.06) + Math.sin(at * Math.PI) * 0.7 + (Math.sin(t * 9) > 0.7 ? 0.08 : 0); /* chattering */
    eyeMat.color.copy(black).lerp(glowCol, r);
    halos.forEach((h) => (h.visible = r > 0.4));
    if (r > 0.5) track(head, s, dt, 0.9, 0.4, 6); else head.rotation.set(0, 0, 0);
  }, head);
  api0.setEyeColor = (hex) => { glowCol.set(hex); };
  api0.rig = { small, big, hips, legs, spine, top, neck, headBase, head, jaw, arms, tail };
  return api0;
}
function tris(parent, m, list) {
  const pos = [], uv = [];
  for (const [a, b, c] of list) for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); uv.push(p[2] * 2 + 0.5, p[1] * 2 + 0.5); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const me = new THREE.Mesh(geo, m); parent.add(me);
  return me;
}

// ═════════════ 🪨 The Stone-Lurker ═════════════
function stoneMats() {
  const rock = mat('sl54rock', 32, (g, s, r) => { fill(g, s, ['#5a544c', '#4e4840', '#645e55', '#46403a'], r, 2); crack(g, s, '#221e1a', r, 4); dots(g, s, ['#7a7468', '#3a3530'], 24, r, 2, 2); for (let i = 0; i < 3; i++) { g.fillStyle = ['#3e5228', '#4a6030', '#34461f'][i]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 3 + Math.floor(r() * 4), 2 + Math.floor(r() * 2)); } }, { glowAmt: 0.13 });
  const rockD = mat('sl54rockD', 32, (g, s, r) => { fill(g, s, ['#34302c', '#2c2824', '#3c3732', '#26221f'], r, 2); crack(g, s, '#121010', r, 4); dots(g, s, ['#4e4842'], 16, r, 2, 2); }, { glowAmt: 0.1 });
  const root = mat('sl54root', 16, (g, s, r) => { fill(g, s, ['#3a2a1c', '#2e2116', '#46331f'], r); for (let x = 0; x < s; x += 3) { g.fillStyle = '#1c140c'; g.fillRect(x, 0, 1, s); } }, { glowAmt: 0.12 });
  const moss = mat('sl54moss', 32, (g, s, r) => { fill(g, s, ['#2e4a1c', '#3a5a22', '#24401a', '#48682c'], r, 2); tear(g, s, r, 4, 22, 2); }, { glowAmt: 0.12, alphaTest: 0.5, side: THREE.DoubleSide });
  const shard = mat('sl54shard', 16, (g, s, r) => { fill(g, s, ['#8a8478', '#7a7468', '#9a9488'], r); g.fillStyle = '#3a3530'; g.fillRect(0, 0, s, 3); g.fillStyle = '#d8d0bc'; g.fillRect(0, s - 3, s, 2); }, { glowAmt: 0.3 });
  return { rock, rockD, root, moss, shard };
}

function stoneLurker() {
  const g = new THREE.Group();
  const M = stoneMats();
  const fis = new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false }); /* per monster: the fissures pulse */
  /* the maw glows brightest deep in the middle and goes dark at the rim */
  const mawTex = tex('sl54mawT', 32, (g2, S) => { const gr = g2.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S * 0.62); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(0.35, '#ffa040'); gr.addColorStop(0.7, '#a03408'); gr.addColorStop(1, '#1a0602'); g2.fillStyle = gr; g2.fillRect(0, 0, S, S); });
  const maw = new THREE.MeshBasicMaterial({ map: mawTex, color: '#ffffff', toneMapped: false });
  const slit = glowM('sl54slit', '#050302');
  const eyeMat = eyeM('#ffb040');
  const root = pv(g, 0, 0, 0);
  const HIP = 1.5;
  /* root children: 0 legL, 1 legR, 2 torso */
  const legs = [-1, 1].map((sd) => {
    const th = pv(root, sd * 0.72, HIP, -0.3);
    bx(th, 0.78, 0.8, 0.78, M.rock, 0, -0.32, 0, 0.1, 0.3 * sd, 0.08 * sd); bx(th, 0.5, 0.4, 0.5, M.rockD, sd * 0.15, -0.05, -0.2, 0.3, 0, 0);
    const kn = pv(th, 0, -0.72, 0.02); bx(kn, 0.62, 0.66, 0.62, M.rock, 0, -0.34, 0, -0.08, -0.4 * sd, 0);
    bx(kn, 0.8, 0.16, 0.86, M.rockD, 0, -0.7, 0.08, 0, 0.2, 0);
    for (let k = 0; k < 4; k++) { const a = -0.9 + k * 0.6; beam(kn, [Math.sin(a) * 0.25, -0.68, 0.1 + Math.cos(a) * 0.25], [Math.sin(a) * 0.62, -0.78, 0.1 + Math.cos(a) * 0.6], 0.09, 0.09, M.root); }
    beam(kn, [sd * 0.3, -0.1, 0.32], [sd * 0.36, -0.6, 0.36], 0.08, 0.08, M.root);
    return { th, kn };
  });
  const torso = pv(root, 0, HIP, -0.3);
  /* torso children: 0 headBase, 1 armL, 2 armR */
  const headBase = pv(torso, 0, 1.8, 0.78);
  const SHs = [-1, 1].map((sd) => pv(torso, sd * 1.18, 1.55, 0.2));
  // the body: tilted boulders stacked and bound by roots
  bx(torso, 1.9, 1.9, 1.45, M.rock, 0, 0.95, 0, 0.04, 0.06, -0.03);
  bx(torso, 1.3, 0.8, 1.1, M.rockD, 0.15, 1.95, -0.3, 0.25, 0.35, 0.18); /* the hump */
  bx(torso, 0.9, 0.6, 0.8, M.rock, -0.45, 2.15, -0.55, -0.3, 0.6, -0.25);
  bx(torso, 0.8, 1.0, 0.7, M.rock, -0.9, 0.85, 0.15, 0.2, 0.5, 0.15);
  bx(torso, 0.75, 0.9, 0.7, M.rockD, 0.92, 1.15, 0.0, -0.15, -0.4, -0.12);
  bx(torso, 1.1, 0.7, 0.5, M.rock, 0.1, 0.45, 0.62, 0.3, 0.1, 0.05); /* belly slab */
  bx(torso, 1.0, 0.55, 0.45, M.rockD, -0.15, 1.35, 0.66, -0.2, -0.15, 0.1); /* chest slab */
  for (const sd of [-1, 1]) bx(torso, 0.95, 0.7, 0.95, M.rock, sd * 1.05, 1.7, 0.1, 0.2, sd * 0.5, sd * 0.35); /* boulder shoulders */
  /* roots: wrapping over the shoulders and round the belly, dangling below */
  for (const sd of [-1, 1]) { beam(torso, [sd * 0.2, 2.3, -0.7], [sd * 0.9, 2.15, 0.2], 0.12, 0.12, M.root); beam(torso, [sd * 0.9, 2.15, 0.2], [sd * 0.75, 1.3, 0.78], 0.11, 0.11, M.root); beam(torso, [sd * 0.75, 1.3, 0.78], [sd * 0.2, 0.9, 0.86], 0.09, 0.09, M.root); }
  beam(torso, [-1.0, 0.5, 0.6], [1.0, 0.65, 0.72], 0.1, 0.1, M.root); beam(torso, [-0.95, 1.0, -0.75], [0.95, 0.5, -0.8], 0.1, 0.1, M.root);
  for (const [x, l] of [[-0.6, 0.7], [-0.2, 1.0], [0.3, 0.8], [0.7, 0.55]]) beam(torso, [x, 0.15, 0.55], [x * 1.1, 0.15 - l * 0.3, 0.55 + l * 0.9], 0.06, 0.06, M.root); /* dangling roots */
  for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3, l = 0.4 + hash(i + 5) * 0.6; bx(torso, 0.22, l, 0.01, M.moss, x, 2.0 - l / 2, 0.55 + (i % 2) * 0.03, -0.3, 0, (i - 3) * 0.05); }
  for (let i = 0; i < 5; i++) { const x = -0.8 + i * 0.4, l = 0.5 + hash(i + 15) * 0.5; bx(torso, 0.25, l, 0.01, M.moss, x, 0.3 - l / 2 + 0.2, 0.84, 0.35, 0, 0); }
  /* glowing fissures zig-zagging over the front and sides, with eyes peering out of some of them */
  const zig = (pts, w, z, face = 'z') => { for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; if (face === 'z') beam(torso, [a[0], a[1], z], [b[0], b[1], z], w, 0.02, fis); else beam(torso, [z, a[1], a[0]], [z, b[1], b[0]], 0.02, w, fis); } };
  zig([[-0.55, 1.75], [-0.35, 1.45], [-0.5, 1.1], [-0.3, 0.75], [-0.4, 0.4]], 0.06, 0.74);
  zig([[0.45, 1.8], [0.62, 1.5], [0.4, 1.25], [0.55, 0.9]], 0.05, 0.74);
  zig([[0.3, 1.7], [0.0, 1.55], [-0.1, 1.25]], 0.04, 0.9);
  for (const sd of [-1, 1]) zig([[0.4, 1.7], [0.15, 1.35], [0.3, 1.0], [0.0, 0.6]], 0.05, sd * 0.96, 'x');
  const cracksEyes = [[-0.38, 1.45, 0.75], [0.52, 1.2, 0.75], [-0.02, 1.6, 0.92]].map(([x, y, z]) => { bx(torso, 0.16, 0.07, 0.02, slit, x, y, z); return keep(bx(torso, 0.07, 0.04, 0.02, eyeMat, x, y, z + 0.01)); });
  // the head, sunk between the shoulders: a craggy brow, a huge glowing fissure MAW, eyes in cracks
  const head = pv(headBase, 0, 0, 0);
  bx(head, 1.05, 0.5, 0.85, M.rock, 0, 0.32, 0.18, 0.08, 0, 0.03);
  bx(head, 0.7, 0.35, 0.6, M.rockD, 0.12, 0.62, 0.0, 0.2, 0.3, 0.1);
  bx(head, 1.15, 0.18, 0.3, M.rock, 0, 0.42, 0.56, -0.12, 0, -0.04); /* the heavy brow */
  for (const sd of [-1, 1]) spike(head, [sd * 0.4, 0.6, 0.2], [sd * 0.7, 0.95, -0.1], 0.13, M.rockD, 5);
  bx(head, 0.85, 0.32, 0.5, maw, 0, 0.07, 0.35); /* the glowing inside of the maw */
  for (let i = 0; i < 9; i++) { const x = -0.38 + i * 0.095, l = 0.12 + hash(i + 3) * 0.14; spike(head, [x, 0.24, 0.62], [x + (hash(i) - 0.5) * 0.05, 0.24 - l, 0.64], 0.045, M.shard); }
  /* eyes in cracks under the brow: 2 big + 4 small */
  const eyes = [[-0.24, 0.41, 0.09, 0.05], [0.24, 0.41, 0.09, 0.05], [-0.45, 0.43, 0.05, 0.03], [0.46, 0.4, 0.05, 0.03], [-0.07, 0.47, 0.04, 0.025], [0.09, 0.45, 0.035, 0.022]].map(([x, y, w, h]) => { bx(head, w * 2.4, h * 2.2, 0.02, slit, x, y, 0.728); return keep(bx(head, w * 1.5, h, 0.02, eyeMat, x, y, 0.738)); });
  for (const sd of [-1, 1]) halo(head, '#ffb040', 0.5, sd * 0.24, 0.41, 0.76);
  const mawHalo = halo(head, '#ff6a18', 1.2, 0, 0.08, 0.7);
  const jaw = pv(head, 0, 0.06, -0.15);
  bx(jaw, 1.0, 0.36, 0.86, M.rock, 0, -0.2, 0.36, 0, 0, -0.03);
  bx(jaw, 0.7, 0.2, 0.5, M.rockD, 0, -0.42, 0.3);
  for (let i = 0; i < 8; i++) { const x = -0.34 + i * 0.097, l = 0.1 + hash(i + 13) * 0.14; spike(jaw, [x, -0.03, 0.75], [x, -0.03 + l, 0.77], 0.045, M.shard); }
  for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.2, l = 0.35 + hash(i + 23) * 0.3; bx(jaw, 0.18, l, 0.01, M.moss, x, -0.38 - l / 2, 0.75, 0.1, 0, 0); }
  // huge boulder arms with root bindings and rock-shard claws
  const arms = SHs.map((sh, i) => {
    const sd = i ? 1 : -1;
    bx(sh, 0.68, 1.35, 0.68, M.rock, 0, -0.62, 0, 0.05, 0.4, 0.05); bx(sh, 0.5, 0.5, 0.5, M.rockD, sd * 0.2, -0.3, -0.15, 0.4, 0.2, 0.3);
    beam(sh, [sd * 0.36, -0.2, 0.3], [-sd * 0.3, -0.9, 0.36], 0.08, 0.08, M.root);
    const el = pv(sh, 0, -1.28, 0);
    bx(el, 0.62, 1.15, 0.62, M.rock, 0, -0.52, 0, 0, -0.3, 0); bx(el, 0.82, 0.55, 0.8, M.rockD, 0, -1.15, 0.05, 0.1, 0.3, 0.1);
    beam(el, [-sd * 0.33, -0.2, 0.3], [sd * 0.34, -0.7, 0.33], 0.08, 0.08, M.root);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.19; spike(el, [x, -1.3, 0.25], [x * 1.2, -1.75, 0.48], 0.09, M.shard, 5); }
    spike(el, [-sd * 0.36, -1.15, 0.15], [-sd * 0.55, -1.5, 0.35], 0.08, M.shard, 5);
    for (let k = 0; k < 2; k++) bx(el, 0.24, 0.5, 0.01, M.moss, sd * 0.1 * k, -0.5, 0.32, 0.2, 0, 0);
    return { sh, el, sd };
  });
  // 🪨 rubble: little chunks keep crumbling off it (and pour off while it bursts out of the ground)
  const rubble = pv(g, 0, 0, 0);
  const chunks = [];
  for (let i = 0; i < 8; i++) { const m = keep(bx(rubble, 0.14 + hash(i) * 0.14, 0.12 + hash(i + 9) * 0.12, 0.14 + hash(i + 4) * 0.12, i % 2 ? M.rock : M.rockD, 0, 0, 0)); m.visible = false; chunks.push({ m, seed: hash(i + 30) * 10 }); }
  let ph = Math.random() * 6, age = 0;
  const out = api(g, 4.6, 1.2, [...eyes, ...cracksEyes], eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, mv = Math.min(1, sp / 1.8), at = s.attack || 0, al = s.alert ? 1 : 0, burst = s.burst || 0;
    ph += dt * (0.6 + sp * 1.3); age += dt;
    legs.forEach(({ th, kn }, i) => { const p = ph + i * Math.PI, w = Math.sin(p); th.rotation.x = -0.12 - w * 0.4 * mv; kn.rotation.x = 0.12 + Math.max(0, Math.cos(p)) * 0.45 * mv; });
    root.position.y = Math.abs(Math.sin(ph)) * 0.14 * mv;
    torso.rotation.set(0.68 + mv * 0.06 - burst * 0.5, Math.sin(ph) * 0.08 * mv, Math.sin(ph) * 0.05 * mv);
    headBase.rotation.x = -0.68 + burst * 0.2;
    arms.forEach(({ sh, el, sd }, i) => { const p = ph + i * Math.PI; sh.rotation.x = -1.0 - Math.sin(p) * 0.35 * mv + Math.sin(t * 0.6 + i) * 0.03; sh.rotation.z = sd * 0.1; el.rotation.x = 0.2; });
    if (burst > 0) arms.forEach(({ sh, el, sd }) => { sh.rotation.x = -1.0 - 1.9 * burst; sh.rotation.z = sd * (0.1 + 0.5 * burst); el.rotation.x = 0.2 - 0.4 * burst; });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms.forEach(({ sh }) => { sh.rotation.x -= k * 1.4; }); torso.rotation.x += k * 0.15; }
    const roar = Math.max(burst, Math.sin(at * Math.PI));
    jaw.rotation.x = 0.12 + al * (0.1 + Math.sin(t * 1.3) * 0.04) + roar * 0.5;
    track(head, s, dt, 0.7, 0.35, 3);
    if (burst > 0) head.rotation.x -= 0.5 * burst;
    const pulse = 0.7 + 0.3 * Math.sin(t * (al ? 4 : 1.8)) + roar * 0.5;
    fis.color.setRGB(1, 0.5, 0.16).multiplyScalar(pulse); maw.color.setScalar(0.6 + 0.25 * pulse + roar * 0.35);
    mawHalo.material.opacity = 0.25 + 0.3 * pulse * (0.4 + jaw.rotation.x);
    // rubble loop: chunk i falls from the body to the ground, then waits; fast + many while it bursts out
    const period = burst > 0 ? 0.7 : 3.2, fallT = burst > 0 ? 0.55 : 0.8, topY = burst > 0 ? 3.4 : 2.6;
    chunks.forEach(({ m, seed }, i) => {
      const c = ((age + seed) / period + i / chunks.length) % 1, tt = c * period;
      const on = tt < fallT && (burst > 0 || i % 2 === 0 || mv > 0.3);
      m.visible = on;
      if (!on) return;
      const f = tt / fallT, cyc = Math.floor((age + seed) / period + i / chunks.length);
      const x = (hash(cyc * 7 + i) - 0.5) * 2.2, z = (hash(cyc * 3 + i * 5) - 0.5) * 1.2 + 0.2;
      m.position.set(x * (1 + f * 0.2), Math.max(0.08, topY * (1 - f * f)), z * (1 + f * 0.3));
      m.rotation.set(f * 5 + i, f * 3, 0);
    });
  }, head);
  out.rig = { root, legs, torso, headBase, head, jaw, arms, rubble };
  return out;
}

// ═════════════ 🦌 Antlerfiend ═════════════
function fiendMats() {
  const fur = mat('af54fur', 32, (g, s, r) => { fill(g, s, ['#3a3028', '#332a23', '#42372e', '#2c241e'], r, 1); for (let i = 0; i < 50; i++) { g.fillStyle = r() < 0.5 ? '#221b16' : '#5a4c40'; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 2 + Math.floor(r() * 3)); } }, { glowAmt: 0.12 });
  const rag = mat('af54rag', 32, (g, s, r) => { fill(g, s, ['#2c241e', '#342b24', '#241d18'], r, 1); for (let x = 0; x < s; x += 2) { g.fillStyle = 'rgba(110,94,78,0.3)'; g.fillRect(x, 0, 1, s); } tear(g, s, r, 4, 20, 2); }, { glowAmt: 0.1, alphaTest: 0.5, side: THREE.DoubleSide });
  const hide = mat('af54hide', 32, (g, s, r) => { fill(g, s, ['#4e443e', '#463d37', '#564b44', '#3e3631'], r, 2); for (let y = 2; y < s; y += 5) { g.fillStyle = 'rgba(30,24,20,0.35)'; g.fillRect(0, y, s, 1); } veins(g, s, r, 'rgba(30,22,18,0.45)', 3, 22); }, { glowAmt: 0.13 });
  const bone = mat('af54bone', 16, (g, s, r) => { fill(g, s, ['#d8d0bc', '#ccc4ae', '#e2dac8'], r); g.fillStyle = '#8e8672'; g.fillRect(0, s - 2, s, 2); dots(g, s, ['#aaa28e'], 5, r); }, { glowAmt: 0.3 });
  const skull = mat('af54skull', 32, (g, s, r) => { fill(g, s, ['#ddd5c2', '#d2cab6', '#e6dfce', '#c8c0aa'], r, 2); crack(g, s, '#7a7260', r, 3); dots(g, s, ['#aaa28e', '#948c78'], 14, r, 1, 1); }, { glowAmt: 0.3 });
  const skullF = mat('af54skullF', 32, (g, s, r) => {
    fill(g, s, ['#ddd5c2', '#d2cab6', '#e6dfce'], r, 2); crack(g, s, '#7a7260', r, 2);
    g.fillStyle = '#4a4436'; for (let y = 14; y < 30; y++) { const w = Math.round((y - 14) * 0.45) + 2; g.fillRect(16 - w, y, w * 2, 1); } /* nasal cavity */
    g.fillStyle = '#0a0806'; for (let y = 16; y < 29; y++) { const w = Math.round((y - 16) * 0.35) + 1; g.fillRect(16 - w, y, w * 2, 1); }
  }, { glowAmt: 0.3 });
  const antler = mat('af54antler', 16, (g, s, r) => { fill(g, s, ['#6e6250', '#625646', '#7a6e5a', '#584c3e'], r); for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(30,24,18,0.45)'; g.fillRect(0, y, s, 1); } dots(g, s, ['#a89a80'], 6, r); }, { glowAmt: 0.18 });
  const tip = mat('af54tip', 16, (g, s, r) => { fill(g, s, ['#cfc4ac', '#c2b69e', '#ddd2bc'], r); g.fillStyle = '#6e6250'; g.fillRect(0, 0, s, 4); }, { glowAmt: 0.32 });
  const hoof = mat('af54hoof', 16, (g, s, r) => { fill(g, s, ['#1c1814', '#221d18', '#16120f'], r); crack(g, s, '#4a4034', r, 2); }, { glowAmt: 0.12 });
  const claw = mat('af54claw', 16, (g, s, r) => { fill(g, s, ['#2a241e', '#221c17'], r); g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, s, 4); }, { glowAmt: 0.28 });
  const tooth = mat('af54tooth', 16, (g, s, r) => { fill(g, s, ['#e8e0c8', '#dcd4ba'], r); g.fillStyle = '#8a826a'; g.fillRect(0, s - 3, s, 3); }, { glowAmt: 0.42 });
  return { fur, rag, hide, bone, skull, skullF, antler, tip, hoof, claw, tooth };
}

function antlerfiend() {
  const g = new THREE.Group();
  const M = fiendMats();
  const sock = glowM('af54sock', '#020202');
  const throatMat = new THREE.MeshBasicMaterial({ color: '#9ee8ff', toneMapped: false }); /* per monster: brightens when it screams */
  const eyeMat = eyeM('#d8f7ff');
  const root = pv(g, 0, 0, 0);
  const HIP = 1.58;
  /* root children (evoWarp paths '0.0' '0.1' = the legs): 0 legL, 1 legR, 2 torso */
  const legs = [-1, 1].map((sd) => {
    const hip = pv(root, sd * 0.16, HIP, -0.05);
    bx(hip, 0.16, 0.7, 0.2, M.fur, 0, -0.3, 0.12, -0.38); bx(hip, 0.2, 0.3, 0.02, M.rag, 0, -0.35, -0.04, -0.2);
    const knee = pv(hip, 0, -0.62, 0.25); bx(knee, 0.1, 0.1, 0.1, M.bone, 0, 0, 0);
    bx(knee, 0.08, 0.66, 0.09, M.hide, 0, -0.29, -0.12, 0.42);
    const ankle = pv(knee, 0, -0.6, -0.26); bx(ankle, 0.08, 0.08, 0.08, M.bone, 0, 0, 0);
    bx(ankle, 0.06, 0.34, 0.07, M.hide, 0, -0.15, 0.02, -0.12);
    for (const x of [-0.03, 0.03]) bx(ankle, 0.05, 0.08, 0.12, M.hoof, x, -0.33, 0.06, 0.1, 0, 0); /* split hooves */
    return { hip, knee, ankle };
  });
  const torso = pv(root, 0, HIP, -0.05);
  /* torso children: 0 neck, 1 armL, 2 armR */
  const neck = pv(torso, 0, 0.98, 0.08);
  const SHs = [-1, 1].map((sd) => pv(torso, sd * 0.25, 0.86, 0.02));
  bx(torso, 0.34, 0.22, 0.26, M.fur, 0, 0.05, 0); /* pelvis */
  for (const sd of [-1, 1]) spike(torso, [sd * 0.12, 0.1, -0.02], [sd * 0.2, 0.2, -0.14], 0.04, M.bone); /* hip bones */
  bx(torso, 0.2, 0.36, 0.16, M.hide, 0, 0.32, 0.0); /* starved waist */
  bx(torso, 0.4, 0.44, 0.28, M.hide, 0, 0.7, 0.0); /* rib cage */
  for (let k = 0; k < 5; k++) { const y = 0.52 + k * 0.08, w = 0.22 - Math.abs(k - 2) * 0.015; for (const sd of [-1, 1]) { beam(torso, [sd * 0.05, y, -0.14], [sd * w, y - 0.02, 0.0], 0.03, 0.035, M.bone); beam(torso, [sd * w, y - 0.02, 0.0], [sd * 0.04, y - 0.06, 0.15], 0.03, 0.035, M.bone); } }
  for (let k = 0; k < 6; k++) bx(torso, 0.05, 0.06, 0.06, M.bone, 0, 0.2 + k * 0.13, -0.15); /* spine knobs */
  bx(torso, 0.56, 0.16, 0.3, M.fur, 0, 0.92, 0); /* shoulders */
  for (const sd of [-1, 1]) bx(torso, 0.16, 0.2, 0.04, M.bone, sd * 0.15, 0.82, -0.15, 0.2, 0, sd * 0.2); /* shoulder blades */
  /* the ragged fur mane: strips hanging off the shoulders and chest */
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, l = 0.3 + hash(i + 2) * 0.35; bx(torso, 0.13, l, 0.01, M.rag, Math.sin(a) * 0.2, 0.95 - l / 2, Math.cos(a) * 0.15, 0.25 * Math.cos(a), a, 0.1 * Math.sin(a)); }
  for (let i = 0; i < 5; i++) { const x = -0.14 + i * 0.07, l = 0.2 + hash(i + 12) * 0.25; bx(torso, 0.07, l, 0.01, M.rag, x, 0.55 - l / 2, 0.16, -0.2, 0, (i - 2) * 0.05); }
  // the neck and the deer skull
  bx(neck, 0.13, 0.42, 0.14, M.hide, 0, 0.2, 0); for (let k = 0; k < 3; k++) bx(neck, 0.05, 0.05, 0.05, M.bone, 0, 0.08 + k * 0.13, -0.08);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; bx(neck, 0.12, 0.3, 0.01, M.rag, Math.sin(a) * 0.08, 0.18, Math.cos(a) * 0.08, 0.2 * Math.cos(a), a, 0); }
  const headBase = pv(neck, 0, 0.4, 0.02);
  const head = pv(headBase, 0, 0, 0);
  bx(head, 0.25, 0.24, 0.26, M.skull, 0, 0.1, -0.02); /* cranium */
  bx(head, 0.18, 0.15, 0.24, M.skull, 0, 0.05, 0.22); /* long snout */
  bx(head, 0.13, 0.11, 0.22, fronted(M.skull, M.skullF), 0, 0.025, 0.44);
  for (const sd of [-1, 1]) bx(head, 0.04, 0.06, 0.16, M.skull, sd * 0.11, 0.05, 0.08); /* cheekbones */
  bx(head, 0.25, 0.05, 0.22, M.skull, 0, 0.2, 0.08, -0.3, 0, 0); /* brow sloping into the snout */
  for (const sd of [-1, 1]) {
    bx(head, 0.02, 0.1, 0.12, sock, sd * 0.13, 0.13, 0.08); bx(head, 0.08, 0.09, 0.02, sock, sd * 0.08, 0.13, 0.13);
    for (let k = 0; k < 4; k++) bx(head, 0.02, 0.04, 0.02, M.tooth, sd * 0.065, -0.065, 0.3 + k * 0.045);
  }
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.03, 0.03, 0.02, eyeMat, sd * 0.09, 0.13, 0.14)));
  for (const sd of [-1, 1]) halo(head, '#d8f7ff', 0.22, sd * 0.1, 0.13, 0.17);
  bx(head, 0.14, 0.03, 0.3, sock, 0, -0.05, 0.34); /* the dark inside of the mouth */
  const throat = keep(bx(head, 0.08, 0.05, 0.02, throatMat, 0, -0.06, 0.16));
  const jaw = pv(head, 0, -0.05, 0.02);
  bx(jaw, 0.16, 0.05, 0.48, M.skull, 0, -0.04, 0.26); bx(jaw, 0.2, 0.06, 0.12, M.skull, 0, -0.03, 0.02);
  for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) bx(jaw, 0.018, 0.04, 0.018, M.tooth, sd * 0.06, 0.0, 0.26 + k * 0.045);
  for (const sd of [-1, 1]) bx(jaw, 0.12, 0.28, 0.01, M.rag, sd * 0.08, -0.16, 0.08, 0, sd * 0.4, 0); /* hide hanging off the jaw */
  // huge branching antlers (pivots for the EVO form)
  const antlers = [-1, 1].map((sd) => {
    const a = pv(head, sd * 0.09, 0.22, -0.06);
    const P = [[0, 0, 0], [sd * 0.14, 0.22, -0.05], [sd * 0.3, 0.48, -0.12], [sd * 0.42, 0.76, -0.2], [sd * 0.6, 1.0, -0.26], [sd * 0.78, 1.16, -0.3]];
    const rad = [0.06, 0.055, 0.048, 0.04, 0.032];
    for (let k = 0; k < P.length - 1; k++) beam(a, P[k], P[k + 1], rad[k], rad[k], M.antler);
    spike(a, P[5], [sd * 0.92, 1.3, -0.3], 0.03, M.tip);
    bx(a, 0.1, 0.06, 0.1, M.bone, 0, 0.02, 0); /* burr */
    for (const [k, d, l] of [[1, [sd * -0.2, 0.5, 0.55], 0.34], [2, [sd * 0.5, 0.6, 0.35], 0.4], [3, [sd * -0.3, 0.7, 0.3], 0.42], [3, [sd * 0.6, 0.35, -0.3], 0.3], [4, [sd * 0.2, 0.8, 0.25], 0.36], [4, [sd * 0.1, 0.5, -0.6], 0.3]]) {
      const b = P[k], n = Math.hypot(...d), e = [b[0] + d[0] / n * l, b[1] + d[1] / n * l, b[2] + d[2] / n * l];
      const m = [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2, (b[2] + e[2]) / 2];
      beam(a, b, m, 0.03, 0.03, M.antler); spike(a, m, e, 0.024, M.tip);
    }
    for (const [k, l] of [[2, 0.5], [3, 0.35], [4, 0.6]]) { const p = P[k]; bx(a, 0.1, l, 0.01, M.rag, p[0], p[1] - l / 2, p[2], 0, sd * 0.5, 0); } /* rags hanging off */
    return a;
  });
  // long thin arms with long claws
  const arms = SHs.map((sh, i) => {
    const sd = i ? 1 : -1;
    bx(sh, 0.1, 0.1, 0.1, M.bone, 0, 0, 0); bx(sh, 0.08, 0.76, 0.08, M.hide, 0, -0.38, 0); bx(sh, 0.14, 0.34, 0.02, M.rag, sd * 0.03, -0.2, 0.05, 0, sd * 0.5, 0);
    const el = pv(sh, 0, -0.74, 0); bx(el, 0.08, 0.08, 0.08, M.bone, 0, 0, 0); bx(el, 0.065, 0.7, 0.065, M.hide, 0, -0.35, 0);
    const hand = pv(el, 0, -0.7, 0); bx(hand, 0.1, 0.1, 0.045, M.hide, 0, -0.05, 0);
    const fingers = [];
    for (let k = 0; k < 3; k++) { const f = pv(hand, (k - 1) * 0.033, -0.09, 0); beam(f, [0, 0, 0], [0, -0.16, 0.02], 0.02, 0.02, M.hide); spike(f, [0, -0.16, 0.02], [0, -0.36, 0.1], 0.016, M.claw); fingers.push(f); }
    return { sh, el, hand, fingers, sd };
  });
  let ph = Math.random() * 6, crawl = 0;
  const out = api(g, 3.2, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, al = s.alert ? 1 : 0;
    ph += dt * (1 + sp * 1.25);
    const amt = Math.min(1, sp / 3.4), sw = Math.sin(ph) * amt;
    crawl = lerp(crawl, s.crawl ? 1 : 0, Math.min(1, dt * (s.crawl ? 6 : 3)));
    legs.forEach(({ hip, knee, ankle }, i) => { const w = i ? -sw : sw; hip.rotation.x = w * 0.6; knee.rotation.x = Math.max(0, -w) * 0.5; ankle.rotation.x = Math.max(0, w) * 0.2; });
    root.position.y = Math.abs(sw) * 0.08;
    torso.rotation.set(0.32 + amt * 0.3 + Math.sin(t * 1.2) * 0.015, 0, Math.sin(ph) * 0.04 * amt);
    neck.rotation.x = 0.45;
    headBase.rotation.x = -(0.32 + 0.45) + 0.15;
    arms.forEach(({ sh, el, hand, fingers, sd }, i) => {
      const w = i ? sw : -sw;
      sh.rotation.x = -0.15 + w * 0.5 - amt * 0.35; sh.rotation.z = sd * 0.1;
      el.rotation.x = -0.3 + Math.sin(t * 1.3 + i) * 0.03; hand.rotation.x = 0.1;
      fingers.forEach((f, k) => { f.rotation.x = -(0.15 + jerk(Math.max(0, Math.sin(t * 2.5 + k * 1.9 + i * 3)), 2) * 0.35); f.rotation.z = (k - 1) * 0.15; });
    });
    if (at > 0) { const k = Math.sin(at * Math.PI); arms[0].sh.rotation.x -= k * 1.6; arms[1].sh.rotation.x -= k * 1.2; headBase.rotation.x += k * 0.3; }
    if (crawl > 0.01) {
      // 🐾 on all fours: body flat, arms become front legs, head up looking at you, jerky gallop
      const j = Math.round(sw * 3) / 3;
      torso.rotation.x = lerp(torso.rotation.x, 1.35, crawl);
      root.position.y = lerp(root.position.y, -0.5 + Math.abs(j) * 0.12, crawl);
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -1.2 + j * 0.5, crawl);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, -1.2 - j * 0.5, crawl);
      arms[0].el.rotation.x = lerp(arms[0].el.rotation.x, 0.45 + Math.max(0, -j) * 0.6, crawl);
      arms[1].el.rotation.x = lerp(arms[1].el.rotation.x, 0.45 + Math.max(0, j) * 0.6, crawl);
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, -0.9 - j * 0.6, crawl);
      legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, -0.9 + j * 0.6, crawl);
      legs.forEach(({ knee }) => { knee.rotation.x = lerp(knee.rotation.x, 1.2, crawl); });
      neck.rotation.x = lerp(neck.rotation.x, -0.45, crawl);
      headBase.rotation.x = lerp(headBase.rotation.x, -0.9, crawl);
    }
    // 😱 the scream: the jaw drops WIDE now and then while it hunts you, and when it strikes
    const w = Math.floor(t / 3.2), c = t / 3.2 - w;
    const scream = al && hash(w + 11) > 0.55 ? Math.sin(smooth(0, 0.15, c) * Math.PI * 0.5) * (1 - smooth(0.5, 0.7, c)) : 0;
    const open = 0.06 + al * 0.08 + Math.max(scream, Math.sin(at * Math.PI)) * 0.95 + (crawl > 0.5 ? 0.25 : 0);
    jaw.rotation.x = open + (scream ? Math.sin(t * 40) * 0.03 : 0);
    throatMat.color.setRGB(0.62, 0.9, 1).multiplyScalar(0.3 + open * 0.7);
    throat.scale.setScalar(0.6 + open);
    track(head, s, dt, 0.9, 0.45);
    if (scream > 0.2) head.rotation.x -= scream * 0.3; /* head thrown back */
    if (!al && crawl < 0.5) head.rotation.z = Math.sin(t * 0.9) * 0.2 + (Math.sin(t * 5.1) > 0.95 ? 0.25 : 0);
  }, head);
  out.rig = { root, legs, torso, neck, headBase, head, jaw, antlers, arms };
  return out;
}

export const HORROR54D_BUILDERS = { breathBehind, ratMimic, stoneLurker, antlerfiend };
