// 🪟 v49C The Window Watcher, new model (kid, Issue #41: "the window watcher should actually peek at windows or behind trees
// and when its spotted jump scares you and charges with the longest hands ever seen"). Our own design: a thin, ash-pale,
// stooped thing in grey rags with a long two-jointed neck (so its head can lean out sideways round a tree / wall edge or
// rise into your window), a tall cracked face with huge dark eyes and tiny glowing pupils, a jaw that drops open when it
// screams, and arms with THREE long bones + knobbly joints and long bony fingers. Every arm bone can stretch (s.ww.stretch),
// so when it charges the arms reach out metres; the hands / fingers keep their size.
// Same art kit as horrorModels.js (v15): 32 px canvas textures, glowing eyes + halo, faint night self-glow, static parts
// merged per material (bake), head tracking. Nothing flashes.
// Extra update input (monsters.js / windowWatcher.js): s.ww = { peek 0..1, side ±1 (lean to its right / left), kind
//   ('window' | 'door' | 'tree' | 'corner' | 'open'), headH (head height wanted, model units, 0 = standing), scare 0..1,
//   charge 0..1, stretch (arm bone × length), swipe 0..1, grab }
// model.rig = { root, hips, knees, torso, neck1, neck2, head, jaw, arms: [{ sh, el, wr, hand, segs, fingers }] } (EVO form uses it)
import * as THREE from 'three';
import { mat, glowM, fronted, bx, pv, keep, halo, api, track, fill, dots, crack } from './horrorModels.js';

const eyeM = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
function streaks(g, s, cols, n, r, maxLen = 10) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1, 2 + Math.floor(r() * maxLen)); } }

const P = {
  skin: () => mat('h49wwSkin', 32, (g, s, r) => { fill(g, s, ['#b8b2a8', '#aea89e', '#c2bcb2', '#a49e94'], r, 2); streaks(g, s, ['#948e84', '#8a847a'], 10, r, 8); dots(g, s, ['#7e786e', '#cfc9bf'], 18, r, 1, 1); crack(g, s, '#7a746a', r, 2); }, { glowAmt: 0.22 }),
  knuckle: () => mat('h49wwKnuckle', 16, (g, s, r) => { fill(g, s, ['#9a948a', '#8e887e', '#a6a096'], r); g.fillStyle = '#6e685e'; g.fillRect(0, 7, s, 1); g.fillRect(4, 3, 1, 3); g.fillRect(11, 10, 1, 3); }, { glowAmt: 0.2 }),
  finger: () => mat('h49wwFinger', 16, (g, s, r) => { fill(g, s, ['#c6c0b6', '#bab4aa', '#d0cac0'], r); for (const y of [4, 9]) { g.fillStyle = '#8e887e'; g.fillRect(0, y, s, 1); } g.fillStyle = '#3a3634'; g.fillRect(0, 13, s, 3); /* dark nails at the tips */ }, { glowAmt: 0.26 }),
  face: () => mat('h49wwFace', 32, (g, s, r) => {
    fill(g, s, ['#d6d0c6', '#ccc6bc', '#e0dad0'], r, 2);
    dots(g, s, ['#b4aea4', '#c0bab0'], 14, r, 1, 1);
    for (const cx of [9, 23]) { g.fillStyle = '#4a4640'; g.fillRect(cx - 6, 7, 12, 13); g.fillStyle = '#050406'; g.fillRect(cx - 5, 8, 10, 11); g.fillStyle = '#16141a'; g.fillRect(cx - 3, 19, 6, 2); } /* huge round dark eyes (the pupils are glowing parts) */
    g.fillStyle = '#7a746a'; g.fillRect(4, 3, 1, 4); g.fillRect(5, 6, 1, 2); g.fillRect(26, 20, 1, 6); g.fillRect(25, 25, 1, 3); g.fillRect(15, 2, 1, 5); g.fillRect(16, 21, 1, 4); /* cracks */
    g.fillStyle = '#9a948a'; g.fillRect(15, 21, 2, 4); /* a thin nose ridge */
    g.fillStyle = '#1e1a18'; g.fillRect(9, 29, 14, 1); g.fillRect(7, 30, 2, 1); g.fillRect(23, 30, 2, 1); g.fillRect(6, 31, 1, 1); g.fillRect(25, 31, 1, 1); /* a long thin mouth, drooping at the ends */
    g.fillStyle = '#3a3634'; for (const x of [5, 7, 24, 26]) g.fillRect(x, 21, 1, 3 + (x % 3)); /* dark streaks under the eyes (no blood) */
  }, { glowAmt: 0.3 }),
  jaw: () => mat('h49wwJaw', 16, (g, s, r) => { fill(g, s, ['#ccc6bc', '#c2bcb2', '#d6d0c6'], r); g.fillStyle = '#2a2624'; g.fillRect(2, 0, 12, 1); for (let x = 3; x < 13; x += 2) { g.fillStyle = '#e8e2d4'; g.fillRect(x, 1, 1, 2); } dots(g, s, ['#9a948a'], 5, r, 1, 1); }, { glowAmt: 0.28 }),
  rag: () => mat('h49wwRag', 32, (g, s, r) => { fill(g, s, ['#34363c', '#2c2e34', '#3a3c42', '#26282e'], r, 2); streaks(g, s, ['#1c1e22', '#44464c'], 16, r, 12); for (let i = 0; i < 5; i++) g.clearRect(Math.floor(r() * s), Math.floor(r() * 24), 2 + Math.floor(r() * 3), 2 + Math.floor(r() * 3)); for (let x = 0; x < s; x += 3) { const l = Math.floor(r() * 10); g.clearRect(x, s - l, 3, l); } }, { glowAmt: 0.12, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
  cloth: () => mat('h49wwCloth', 32, (g, s, r) => { fill(g, s, ['#34363c', '#2c2e34', '#3a3c42', '#26282e'], r, 2); streaks(g, s, ['#1c1e22', '#44464c'], 18, r, 12); for (let y = 5; y < s; y += 9) { g.fillStyle = '#1a1c20'; g.fillRect(0, y, s, 1); } }, { glowAmt: 0.12 }),
  hair: () => mat('h49wwHair', 16, (g, s, r) => { fill(g, s, ['#16151a', '#1e1d22', '#0e0d12'], r); streaks(g, s, ['#2e2d34'], 6, r, 10); }, { glowAmt: 0.08 }),
  mouth: () => glowM('h49wwMouth', '#16100e'),
};

// ───── a little 2-bone IK (+ aim the 3rd bone) so the hands land ON the cover: round a tree / wall edge, on the window glass ─────
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _E = new THREE.Vector3();
const _S = new THREE.Vector3(), _T = new THREE.Vector3(), _H = new THREE.Vector3(), _P = new THREE.Vector3();
/* sh / el / wr quaternions that put the wrist at Wt and point bone C at Ht (all in the torso's frame), elbow bending toward pole */
function ikArm(A, Wt, Ht, pole, a, b, out, curlAxis) {
  _S.copy(A.sh.position);
  _d.subVectors(Wt, _S); let D = _d.length(); _d.divideScalar(D || 1);
  D = clamp(D, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const al = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
  _n.crossVectors(_d, pole); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0); _n.normalize();
  _u.copy(_d).applyAxisAngle(_n, al); /* the upper bone */
  _Y.copy(_u).negate(); _Z.crossVectors(_n, _Y).normalize();
  _m.makeBasis(_n, _Y, _Z); out.sh.setFromRotationMatrix(_m);
  _E.copy(_S).addScaledVector(_u, a); /* elbow */
  _f.subVectors(_S.addScaledVector(_d, D), _E).normalize(); /* the fore bone, toward the (reachable) wrist */
  const th = Math.atan2(-_f.dot(_Z), -_f.dot(_Y));
  out.el.setFromAxisAngle(_P.set(1, 0, 0), th);
  _q.copy(out.sh).multiply(out.el).invert();
  _H.subVectors(Ht, Wt).normalize().applyQuaternion(_q);
  if (!curlAxis) { out.wr.setFromUnitVectors(DOWN, _H); return; }
  /* bone C along _H, and the hand's x axis (the fingers curl round it) as close to curlAxis as it can be */
  _Y.copy(_H).negate(); _n.copy(curlAxis).applyQuaternion(_q); _n.addScaledVector(_Y, -_n.dot(_Y)).normalize(); _Z.crossVectors(_n, _Y).normalize();
  _m.makeBasis(_n, _Y, _Z); out.wr.setFromRotationMatrix(_m);
}
const IKQ = () => ({ sh: new THREE.Quaternion(), el: new THREE.Quaternion(), wr: new THREE.Quaternion() });
/* a point in the model's space → the torso's frame */
function toTorso(torso, root, v) { return v.sub(root.position).sub(torso.position).applyQuaternion(_q2.copy(torso.quaternion).invert()); }

const NONE = { peek: 0, side: 1, kind: 'corner', headH: 0, scare: 0, charge: 0, stretch: 1, swipe: 0, grab: false };
const L1 = 0.62, L2 = 0.6, L3 = 0.5; /* the three arm bones */
const THIGH = 0.56, SHIN = 0.54, HEAD_Y = 2.52;

export function windowWatcher() {
  const g = new THREE.Group();
  const skin = P.skin(), knuck = P.knuckle(), fing = P.finger(), rag = P.rag(), cloth = P.cloth(), hair = P.hair();
  const eyeMat = eyeM('#f4f4ff');
  const root = pv(g, 0, 0, 0);
  // legs first (root children 0, 1): thin, long, knobbly knees, flat feet on an ankle pivot (stay flat when it crouches)
  const legs = [-1, 1].map((sd) => {
    const hip = pv(root, sd * 0.12, THIGH + SHIN, 0);
    bx(hip, 0.1, THIGH, 0.1, skin, 0, -THIGH / 2, 0);
    const knee = pv(hip, 0, -THIGH, 0);
    bx(knee, 0.12, 0.1, 0.13, knuck, 0, 0, 0.01);
    bx(knee, 0.085, SHIN, 0.085, skin, 0, -SHIN / 2, 0);
    const ankle = pv(knee, 0, -SHIN, 0);
    bx(ankle, 0.11, 0.05, 0.28, skin, 0, 0.0, 0.07);
    return { hip, knee, ankle };
  });
  // torso: narrow stooped chest in grey cloth, spine knobs, rag tatters
  const torso = pv(root, 0, THIGH + SHIN, 0);
  bx(torso, 0.3, 0.16, 0.18, cloth, 0, 0.04, 0);
  bx(torso, 0.34, 0.6, 0.2, cloth, 0, 0.42, 0);
  bx(torso, 0.48, 0.1, 0.21, cloth, 0, 0.7, 0);
  for (let k = 0; k < 4; k++) bx(torso, 0.05, 0.05, 0.04, knuck, 0, 0.22 + k * 0.14, -0.11);
  bx(torso, 0.36, 0.5, 0.01, rag, 0, 0.0, 0.105, 0.05); /* tatters hanging at the front + back */
  bx(torso, 0.4, 0.62, 0.01, rag, 0, 0.1, -0.11, -0.06);
  bx(torso, 0.01, 0.4, 0.2, rag, 0.175, 0.15, 0, 0, 0, 0.06);
  bx(torso, 0.01, 0.4, 0.2, rag, -0.175, 0.15, 0, 0, 0, -0.06);
  // a long neck in two bones (it can bend sideways round an edge)
  const neck1 = pv(torso, 0, 0.74, 0.02);
  bx(neck1, 0.075, 0.27, 0.075, skin, 0, 0.13, 0);
  const neck2 = pv(neck1, 0, 0.26, 0);
  bx(neck2, 0.07, 0.25, 0.07, skin, 0, 0.12, 0);
  bx(neck2, 0.09, 0.04, 0.09, knuck, 0, 0.0, 0);
  // head: a tall cracked face, huge dark eyes with tiny glowing pupils, long stringy hair at the back, a jaw that drops
  const head = pv(neck2, 0, 0.24, 0);
  bx(head, 0.3, 0.36, 0.28, fronted(skin, P.face()), 0, 0.26, 0.01);
  bx(head, 0.32, 0.05, 0.26, skin, 0, 0.45, 0.0); /* a slightly flat skull top */
  bx(head, 0.32, 0.34, 0.04, hair, 0, 0.22, -0.14);
  for (const [x, l] of [[-0.12, 0.62], [0.0, 0.75], [0.12, 0.55]]) bx(head, 0.06, l, 0.02, hair, x, 0.36 - l / 2, -0.155);
  bx(head, 0.22, 0.08, 0.18, P.mouth(), 0, 0.09, 0.03); /* the dark inside of the mouth (seen when the jaw drops) */
  const jaw = pv(head, 0, 0.1, -0.09);
  bx(jaw, 0.27, 0.09, 0.25, fronted(skin, P.jaw()), 0, -0.035, 0.11);
  const eyes = [-1, 1].map((sd) => keep(bx(head, 0.026, 0.026, 0.02, eyeMat, sd * 0.07, 0.31, 0.155)));
  for (const sd of [-1, 1]) halo(head, '#c8d4ff', 0.085, sd * 0.07, 0.31, 0.17);
  // arms: shoulder → bone A → elbow → bone B → wrist → bone C → hand, 4 long two-part fingers. Each bone sits in its own
  // little group (segs) so it can stretch without stretching the knuckles, hands or anything hung on the pivots.
  const arms = [-1, 1].map((sd) => {
    const sh = pv(torso, sd * 0.26, 0.7, 0);
    bx(sh, 0.1, 0.1, 0.1, knuck, 0, 0, 0);
    const sA = pv(sh, 0, 0, 0); bx(sA, 0.07, L1, 0.07, skin, 0, -L1 / 2, 0);
    const el = pv(sh, 0, -L1, 0); bx(el, 0.1, 0.09, 0.1, knuck, 0, 0, 0);
    const sB = pv(el, 0, 0, 0); bx(sB, 0.062, L2, 0.062, skin, 0, -L2 / 2, 0);
    const wr = pv(el, 0, -L2, 0); bx(wr, 0.09, 0.08, 0.09, knuck, 0, 0, 0);
    const sC = pv(wr, 0, 0, 0); bx(sC, 0.056, L3, 0.056, skin, 0, -L3 / 2, 0);
    const hand = pv(wr, 0, -L3, 0);
    bx(hand, 0.13, 0.15, 0.05, skin, 0, -0.07, 0);
    const fingers = [-0.048, -0.016, 0.016, 0.048].map((fx, i) => {
      const f1 = pv(hand, fx, -0.14, 0); bx(f1, 0.024, 0.33, 0.026, fing, 0, -0.165, 0);
      const f2 = pv(f1, 0, -0.33, 0); const l2 = 0.28 + (i === 1 || i === 2 ? 0.04 : 0); bx(f2, 0.022, l2, 0.024, fing, 0, -l2 / 2, 0);
      return { f1, f2 };
    });
    return { sh, el, wr, hand, segs: [sA, sB, sC], fingers, sd };
  });
  let ph = Math.random() * 6, st0 = 1;
  const ik = [IKQ(), IKQ()], wT = new THREE.Vector3(), hT = new THREE.Vector3(), pole = new THREE.Vector3();
  const model = api(g, 2.74, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, sp = s.speed || 0, at = s.attack || 0, W = s.ww || NONE;
    const mv = Math.min(1, sp / 3);
    ph += dt * (2 + sp * 1.5);
    const w = Math.sin(ph) * mv;
    const pk = clamp(W.peek || 0, 0, 1), sc = clamp(W.scare || 0, 0, 1), ch = clamp(W.charge || 0, 0, 1);
    const sd = (W.side ?? 1) >= 0 ? 1 : -1, sideAmt = Math.min(1, Math.abs(W.side ?? 1) * 1.4);
    const win = W.kind === 'window';
    const lean = !win && W.kind !== 'open' ? pk * sideAmt : W.kind === 'open' ? pk * 0.6 : 0;
    const lunge = Math.sin(Math.min(1, sc * 1.6) * Math.PI * 0.5) * (1 - Math.max(0, sc - 0.75) * 2); /* a sudden lunge, eases back for the charge */
    // crouch so its face is at the window (and lower still while it is hiding under the sill)
    let crouch = 0;
    const burst = win ? Math.max(Math.min(1, sc / 0.3), ch) : 0; /* at a window: it rises so its SHOULDERS are at the glass and both arms burst through */
    if (win && W.headH > 0) crouch = clamp((HEAD_Y - W.headH - 0.7 * burst + (1 - Math.max(pk, sc, ch)) * 0.55) / 1.4, 0, 1);
    const a = crouch * 1.45;
    legs.forEach(({ hip, knee, ankle }, i) => {
      const ww = (i ? -w : w) * (1 - crouch);
      hip.rotation.x = -a + ww * 0.6 * (1 + ch * 0.4);
      knee.rotation.x = 2 * a + Math.max(0, i ? w : -w) * 0.9 * mv;
      ankle.rotation.x = -(hip.rotation.x + knee.rotation.x);
    });
    root.position.y = -(THIGH + SHIN) * (1 - Math.cos(a)) - Math.abs(Math.sin(ph)) * 0.05 * mv;
    // body: stooped; leans into a run when charging; lunges when it screams; tips sideways when it peeks round an edge
    torso.rotation.x = 0.16 + crouch * 0.75 * (1 - burst * 0.6) + (ch * 0.45 + lunge * 0.35) * (1 - burst) + Math.sin(t * 1.3) * 0.015;
    torso.rotation.z = -sd * 0.22 * lean + Math.sin(ph) * 0.05 * mv;
    torso.rotation.y = 0;
    // neck: bends out sideways (corner / tree / door) or forward (window, charge, lunge)
    neck1.rotation.set(win ? 0.35 * pk : 0.05 - ch * 0.35 + lunge * 0.4, 0, -sd * 0.8 * lean);
    neck2.rotation.set(win ? 0.2 * pk : -ch * 0.2 + lunge * 0.3, 0, -sd * 0.5 * lean);
    track(head, s, dt, 1.0, 0.5, 5);
    head.rotation.x -= neck1.rotation.x + neck2.rotation.x + torso.rotation.x - 0.12; /* the face stays on you */
    head.rotation.z = sd * 0.8 * lean + Math.sin(t * 0.5) * 0.06 * (1 - ch);
    jaw.rotation.x = 0.04 + lunge * 1.0 + ch * 0.18 + Math.max(0, Math.sin(t * 0.7)) * 0.04;
    // arms
    st0 += ((W.stretch || 1) - st0) * Math.min(1, dt * 14);
    const st = Math.max(1, st0);
    const tz = torso.rotation.x;
    arms.forEach((A, i) => {
      const side = A.sd; /* -1 left, +1 right */
      const lead = side === sd;
      let ax = -0.08 + (i ? -w : w) * 0.35, az = side * 0.07, ay = 0, ex = -0.18 + Math.sin(t * 1.1 + i) * 0.04, wx = -0.22, curl = 0.35 + Math.sin(t * 1.6 + i) * 0.08;
      // hanging arms sway (they're so long the fingertips brush the ground)
      if (lean > 0.01) { // peeking round an edge: the lead hand reaches round the cover and curls its fingers on the edge
        if (lead) { ax = lerp(ax, -2.15 - tz, lean); az = lerp(az, side * 0.42, lean); ex = lerp(ex, 1.25, lean); wx = lerp(wx, 1.05, lean); curl = lerp(curl, 1.45 + Math.sin(t * 2.2) * 0.1, lean); }
        else { ax = lerp(ax, -1.25 - tz, lean); az = lerp(az, side * 0.1, lean); ex = lerp(ex, 1.1, lean); wx = lerp(wx, 0.9, lean); curl = lerp(curl, 1.15, lean); }
      }
      if (win) { // at a window: both hands up on the wall beside the glass, long fingers spread
        const k = pk;
        ax = lerp(ax, -2.05 - tz + crouch * 0.4, k); az = lerp(az, side * 0.62, k); ex = lerp(ex, 0.95, k); wx = lerp(wx, 0.5, k); curl = lerp(curl, 0.2 + Math.sin(t * 2.6 + i * 1.7) * 0.15, k);
      }
      if (sc > 0) { // the scream: arms fling out wide, fingers splayed
        const k = Math.min(1, sc * 2.2);
        if (win) { ax = lerp(ax, -Math.PI / 2 - tz, k); az = lerp(az, side * 0.06, k); } /* at a window: both arms thrust straight through the pane at you */
        else { ax = lerp(ax, -1.35 - tz, k); az = lerp(az, side * 1.0, k); }
        ex = lerp(ex, -0.15, k); wx = lerp(wx, -0.1, k); curl = lerp(curl, -0.25, k);
      }
      if (ch > 0) { // CHARGE: both arms reach straight at you, stretching, the joints jittering
        const aim = -Math.PI / 2 - tz + (win ? 0 : clamp(s.lookPitch || 0, -0.8, 0.8) * 0.9); /* through a window: straight in */
        const sw = clamp(W.swipe || 0, 0, 1);
        let swing = side * 0.18;
        if (sw > 0) swing = W.grab ? side * lerp(0.55, -0.06, sw) : (side * (lead ? lerp(0.95, -0.55, sw) : 0.35));
        if (win) swing *= 0.25; /* reaching in through a window: the arms stay together */
        ax = lerp(ax, aim + (i ? -w : w) * 0.12, ch); az = lerp(az, swing, ch); ex = lerp(ex, Math.sin(t * 9 + i) * 0.1, ch); wx = lerp(wx, -Math.sin(t * 9 + i + 1) * 0.1, ch);
        curl = lerp(curl, W.grab && sw > 0.6 ? 1.3 : -0.15 + Math.sin(t * 5 + i) * 0.1, ch);
      }
      if (at > 0 && ch === 0) { ax -= Math.sin(at * Math.PI) * 1.2; }
      A.sh.rotation.set(ax, ay, az);
      A.el.rotation.set(ex, 0, 0);
      A.wr.rotation.set(wx, 0, 0);
      // 🖐️ peeking: the hands go ON the cover (IK), blended in with the peek
      const kIk = (win ? pk : lean) * (1 - Math.min(1, sc * 2.2)) * (1 - ch);
      if (kIk > 0.01) {
        const cz = W.coverZ || 0.5, hy = W.headH > 0 ? W.headH : HEAD_Y;
        if (win) { /* wrists under the window, long fingers flat up the glass at its bottom corners */
          wT.set(side * 0.34, hy - 0.62, cz - 0.08); hT.set(side * 0.3, hy - 0.2, cz - 0.02); pole.set(side, -0.6, -0.4);
        } else if (lead) { /* wrist out past the cover edge, bone C + fingers wrap round onto its front */
          wT.set(side * 0.57, hy - 0.78, cz + 0.36); hT.set(side * 0.57, hy - 0.78, cz + 1.5); pole.set(side, -0.4, -0.6);
        } else { /* the other hand grips the back of the cover, lower down (hidden) */
          wT.set(side * 0.1 + sd * 0.15, hy - 1.05, cz - 0.15); hT.set(sd * 0.35, hy - 0.95, cz); pole.set(side, -0.5, -0.5);
        }
        const ca = win ? null : lead ? _T.set(0, -side, 0).applyQuaternion(_q2.copy(torso.quaternion).invert()) : null; /* round the edge: fingers curl inward (toward its middle) */
        ikArm(A, toTorso(torso, root, wT), toTorso(torso, root, hT), pole, L1, L2, ik[i], ca);
        A.sh.quaternion.slerp(ik[i].sh, kIk); A.el.quaternion.slerp(ik[i].el, kIk); A.wr.quaternion.slerp(ik[i].wr, kIk);
      }
      const thin = 1 / Math.sqrt(st);
      A.segs.forEach((sg) => sg.scale.set(thin * 0.6 + 0.4, st, thin * 0.6 + 0.4));
      A.el.position.y = -L1 * st; A.wr.position.y = -L2 * st; A.hand.position.y = -L3 * st;
      A.fingers.forEach(({ f1, f2 }, k) => {
        const c = curl + (k === 0 || k === 3 ? 0.08 : 0);
        f1.rotation.set(c, 0, (k - 1.5) * (curl < 0.3 ? 0.14 : 0.05)); f2.rotation.set(c * 1.15, 0, 0);
      });
    });
  }, head);
  model.headY = HEAD_Y;
  model.armLen = L1 + L2 + L3; /* the stretchy part (the hand + fingers add ~0.5 and don't stretch) */
  model.handLen = 0.6;
  model.rig = { root, hips: legs.map((l) => l.hip), knees: legs.map((l) => l.knee), torso, neck1, neck2, head, jaw, arms };
  return model;
}
