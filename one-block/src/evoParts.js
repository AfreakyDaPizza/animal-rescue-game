// 🧬 v46 monster EVOLUTION looks (kid, Issue #41: "evo it into the first evo making it look crazy ... horns on its back
// and sharp teeth ... its face has thousands of eyes and it claws are like this picture").
// applyEvo(model, id, evo) adds the EVO parts to a freshly built monster model (from buildMonster):
//   · a GENERIC add-on that works on any model: curved horns along the back, a cluster of small glowing eyes on the face,
//     a jagged tooth row with a red-glowing mouth, and long, thin, jointed HOOKED claws on the hands (the kid's drawing:
//     3 long fingers that rise, bend sharply at a knuckle and hook down at the tips).
//     The parts are hung on the right pivots (head / torso / hands) so they move with the model's own animation.
//     Pivots are found from the model's head (api.head) and from its bone tree (bounding boxes); anything not found is skipped.
//   · a HAND-MADE form for the Pale Crawler (uses model.parts from horrorModels.js).
// No blood (game rule): the "tomato sauce" mouth the kid asked for is an eerie red inner GLOW instead.
// Parts are merged per pivot (1 solid + 1 glowing mesh) so an evolved monster costs only a few more draw calls.
// After applyEvo, model.evo = { level, setReveal(k 0..1), glow } — the Journal uses setReveal for the evolve animation.
// Evo 2 / 3 can be added later: `evo` is a number, look at EVO_STYLE below.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/* v48: every monster gets its OWN evo form (kid: "why did you do the same designs evo for all monsters"), split over 3 files */
import { EVO_FORMS_A } from './evoFormsA.js';
import { EVO_FORMS_B } from './evoFormsB.js';
import { EVO_FORMS_C } from './evoFormsC.js';
/* v48d: some EVO monsters also get long arms / long legs / a long twisting neck */
import { applyWarp } from './evoWarp.js';

const col = (h) => new THREE.Color(h);
// palette per evo level (only Evo 1 so far)
const EVO_STYLE = {
  1: {
    horn0: col('#1c1118'), horn1: col('#5a1430'), hornTip: col('#ff3a6e'),
    claw0: col('#3a2830'), claw1: col('#b4a593'), clawTip: col('#f6eedc'),
    tooth0: col('#bfb294'), tooth1: col('#fffaf0'),
    socket: col('#0c0408'), eyes: ['#ff2a2a', '#ff3a1e', '#ff6a1e', '#ffb52a', '#ffd84a', '#ff2a5a'].map(col),
    mouth: col('#d01c10'),
  },
};
let solidMat = null;
const getSolid = () => (solidMat ||= new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(0.07, 0.025, 0.05) }));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ───────── geometry kit (every piece: non-indexed, position + normal + color, flat shaded) ─────────
function paint(g, fn) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const p = g.attributes.position, c = new Float32Array(p.count * 3), tc = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(tc, p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = tc.r; c[i * 3 + 1] = tc.g; c[i * 3 + 2] = tc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
// a tapered square tube from a to b (r0 at a, r1 at b), colour fading c0 → c1
function seg(out, a, b, r0, r1, c0, c1, sides = 4) {
  const d = b.clone().sub(a), len = d.length();
  if (len < 1e-5) return;
  const g = paint(new THREE.CylinderGeometry(Math.max(r1, 0.0004), Math.max(r0, 0.0004), len, sides, 1), (tc, x, y) => tc.copy(c0).lerp(c1, y / len + 0.5));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  out.push(g);
}
function tube(out, pts, radii, cols, sides = 4) { for (let i = 0; i < pts.length - 1; i++) seg(out, pts[i], pts[i + 1], radii[i], radii[i + 1], cols[i], cols[i + 1], sides); }
function knob(out, p, r, c) { const g = paint(new THREE.OctahedronGeometry(r, 0), (tc) => tc.copy(c)); g.translate(p.x, p.y, p.z); out.push(g); }
// a flat box facing `normal` (eyes, mouth slits)
function plate(out, p, w, h, d, c, normal = v3(0, 0, 1), up = UP) {
  const g = paint(new THREE.BoxGeometry(w, h, d), (tc) => tc.copy(c));
  const z = normal.clone().normalize(), x = up.clone().cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
  const y = z.clone().cross(x);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p));
  out.push(g);
}
// a curved horn: from base along dir, bending toward `bend`; colour dark root → red → glowing tip (tip goes in `glow`)
function horn(solid, glow, S, base, dir, len, r, bend, curl = 0.45) {
  dir = dir.clone().normalize(); bend = bend.clone().normalize();
  const N = 4, pts = [], rad = [], cs = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    pts.push(base.clone().addScaledVector(dir, len * s).addScaledVector(bend, len * curl * s * s));
    rad.push(r * Math.pow(1 - s, 0.85) + 0.0005);
    cs.push(S.horn0.clone().lerp(S.horn1, s));
  }
  tube(solid, pts.slice(0, N), rad.slice(0, N), cs.slice(0, N), 5);
  seg(glow, pts[N - 1], pts[N], rad[N - 1], 0.0004, S.hornTip.clone().multiplyScalar(0.55), S.hornTip, 5); // the tip glows a little
  knob(solid, base, r * 1.15, S.horn0);
}
// 🦴 the kid's claw: a small palm + 3 long fingers. Each finger rises, bends sharply at a knuckle, then hooks down.
// Built in "claw space": forward = +z, up = +y, palm at the origin. L = finger length.
function claw(solid, glow, S, L, r = L * 0.05) {
  const palm = paint(new THREE.BoxGeometry(L * 0.42, r * 2.6, L * 0.22), (tc, x, y, z) => tc.copy(S.claw0).lerp(S.claw1, 0.15 + (z / (L * 0.22) + 0.5) * 0.15));
  palm.translate(0, 0, L * 0.05); solid.push(palm);
  for (const k of [-1, 0, 1]) {
    const m = k === 0 ? 1.12 : 0.9, l = L * m, yaw = k * 0.28;
    const sx = Math.sin(yaw), cz = Math.cos(yaw);
    const P = (f, up) => v3(k * L * 0.15 + sx * f * l, up * l, L * 0.1 + cz * f * l);
    const pts = [P(0, 0), P(0.3, 0.42), P(0.78, 0.36), P(0.98, 0.1), P(0.93, -0.06)]; // base → knuckle (sharp bend) → long reach → hook down → hooked tip
    const rad = [r, r * 0.95, r * 0.7, r * 0.42, 0.0004];
    const cs = [S.claw0, S.claw0.clone().lerp(S.claw1, 0.3), S.claw1, S.claw1.clone().lerp(S.clawTip, 0.6), S.clawTip];
    tube(solid, pts.slice(0, 4), rad.slice(0, 4), cs.slice(0, 4));
    seg(solid, pts[3], pts[4], rad[3], rad[4], cs[3], cs[4]);
    knob(solid, pts[1], r * 1.55, S.claw0.clone().lerp(S.claw1, 0.2)); // knuckle
    knob(solid, pts[2], r * 1.25, S.claw1); // second joint
  }
}
function eyeAt(solid, glow, S, p, n, s, r, up = UP) {
  plate(solid, p, s * 1.6, s * 1.25, s * 0.25, S.socket, n, up);
  const c = S.eyes[Math.floor(r() * S.eyes.length)].clone().multiplyScalar(0.8 + r() * 0.4), nn = n.clone().normalize(), ih = s * (0.6 + r() * 0.3);
  plate(glow, p.clone().addScaledVector(nn, s * 0.14), s, ih, s * 0.12, c, n, up);
  plate(solid, p.clone().addScaledVector(nn, s * 0.22), s * 0.2, ih * 0.85, s * 0.06, S.socket, n, up); // a slit pupil (it reads as an EYE, not a dot)
}
// scatter points over a rectangle with a minimum distance (so the eyes don't overlap)
function scatter(r, n, w, h, minD, tries = 40) {
  const out = [];
  for (let i = 0; i < n * tries && out.length < n; i++) {
    const x = (r() - 0.5) * w, y = (r() - 0.5) * h, s = 0.55 + r() * 0.75;
    if (out.every((o) => Math.hypot(o.x - x, o.y - y) > minD * (o.s + s) * 0.62)) out.push({ x, y, s });
  }
  return out;
}

// ───────── bones / boxes ─────────
const mtx = new THREE.Matrix4();
function relMatrix(o, group) { group.updateMatrixWorld(true); return mtx.copy(group.matrixWorld).invert().multiply(o.matrixWorld).clone(); }
function shown(o, stop) { for (let p = o; p && p !== stop; p = p.parent) if (!p.visible) return false; return true; }
// model-space box of the meshes under `root` (skipping sprites / particles / the `skip` subtrees / hidden parts)
function meshBox(root, group, skip = [], directOnly = false) {
  const box = new THREE.Box3(), b = new THREE.Box3(), inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), m = new THREE.Matrix4();
  const skipSet = new Set();
  for (const s of skip) s?.traverse((o) => skipSet.add(o));
  const list = directOnly ? root.children : []; if (!directOnly) root.traverse((o) => list.push(o));
  for (const o of list) {
    if (skipSet.has(o) || !o.isMesh || o.isSprite || o.isPoints || o.userData.evo || !shown(o, group)) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    box.union(b);
  }
  return box;
}
const hasMeshes = (o) => { let y = false; o.traverse((c) => { if (c !== o && c.isMesh && !c.isSprite) y = true; }); return y; };
const depthOf = (o, group) => { let d = 0; for (let p = o; p && p !== group; p = p.parent) d++; return d; };
// find the two "hands": the deepest limb pivots on each side (arms preferred over legs; front feet for four-legged ones)
function findHands(group, head, H, W) {
  const headSet = new Set(); head?.traverse((o) => headSet.add(o));
  const groups = []; group.traverse((o) => { if (o.isGroup && o !== group && !headSet.has(o) && !o.userData.evo && hasMeshes(o) && shown(o, group)) groups.push(o); });
  const isTip = (g) => !g.children.some((c) => c.isGroup && hasMeshes(c));
  let tips = groups.filter(isTip);
  // fingers: climb from a finger tip up to its hand (the first pivot that holds 2+ small, unbranched chains)
  const meshKids = (g) => g.children.filter((c) => c.isGroup && hasMeshes(c));
  const linear = (g) => { for (let k = meshKids(g); k.length; k = meshKids(k[0])) if (k.length > 1) return false; return true; };
  const small = (g) => { const b = meshBox(g, group); if (b.isEmpty()) return false; const s = b.getSize(new THREE.Vector3()); return Math.max(s.x, s.y, s.z) < H * 0.3; };
  tips = [...new Set(tips.map((t) => {
    for (let p = t.parent; p && p !== group; p = p.parent) { const k = meshKids(p); if (k.length >= 2) return k.every(linear) && small(p) ? p : t; }
    return t;
  }))];
  const info = tips.map((g) => { const box = meshBox(g, group); const c = box.isEmpty() ? null : box.getCenter(new THREE.Vector3()); return { g, box, c, depth: depthOf(g, group) }; }).filter((t) => t.c);
  const out = [];
  for (const side of [-1, 1]) {
    const cand = info.filter((t) => t.c.x * side > W * 0.18);
    if (!cand.length) continue;
    const arms = cand.filter((t) => t.box.min.y > H * 0.12); /* feet touch the ground, hands don't */
    const pick = arms.length ? arms.sort((a, b) => b.depth - a.depth || b.c.y - a.c.y)[0] : cand.sort((a, b) => b.box.max.z - a.box.max.z)[0];
    out.push({ ...pick, side, arm: arms.length > 0 });
  }
  return out;
}

// ───────── attach helpers ─────────
// buckets of geometry (made in MODEL space) per pivot; at the end each bucket becomes 1 solid + 1 glow mesh on that pivot
function makeBuckets(group) {
  const B = new Map();
  return {
    get(pivot) { let b = B.get(pivot); if (!b) { b = { solid: [], glow: [] }; B.set(pivot, b); } return b; },
    finish(glowMat, added) {
      for (const [pivot, b] of B) {
        const inv = relMatrix(pivot, group).invert();
        for (const [list, mat, shadow] of [[b.solid, getSolid(), true], [b.glow, glowMat, false]]) {
          if (!list.length) continue;
          const geo = mergeGeometries(list, false); list.forEach((g) => g.dispose());
          if (!geo) continue;
          geo.applyMatrix4(inv);
          const me = new THREE.Mesh(geo, mat);
          me.castShadow = shadow; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true;
          pivot.add(me); added.push(me);
        }
      }
    },
  };
}
// a claw on its own little group (so it can curl when attacking); `basis` = model-space orientation, `at` = model-space spot
function addClaw(group, pivot, S, at, basis, L, clawGroups, added, glowMat) {
  const solid = [], glow = [];
  claw(solid, glow, S, L);
  const cg = new THREE.Group(); cg.userData.evo = true;
  const m = relMatrix(pivot, group).invert().multiply(new THREE.Matrix4().makeBasis(...basis).setPosition(at));
  m.decompose(cg.position, cg.quaternion, cg.scale);
  for (const [list, mat] of [[solid, getSolid()], [glow, glowMat]]) {
    if (!list.length) continue;
    const geo = mergeGeometries(list, false); list.forEach((g) => g.dispose());
    const me = new THREE.Mesh(geo, mat); me.castShadow = true; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true;
    cg.add(me);
  }
  pivot.add(cg); added.push(cg); clawGroups.push(cg);
  return cg;
}
// orientation: claw forward = f, claw up ≈ u (both model space)
function basisOf(f, u = UP) { const z = f.clone().normalize(), x = u.clone().cross(z).normalize(), y = z.clone().cross(x); return [x, y, z]; }

// ───────── 🧬 generic Evo 1 ─────────
function genericEvo(model, id, S, glowMat, added, clawGroups, info = {}) {
  const group = model.group, head = model.head || null, r = rng(seedOf('evo:' + id));
  const all = meshBox(group, group);
  if (all.isEmpty()) return;
  const size = all.getSize(new THREE.Vector3());
  const H = Math.max(model.height || size.y, 0.4), W = Math.max(size.x, 0.2);
  const buckets = makeBuckets(group);
  let torsoW = 0;
  const big = Math.max(0.6, Math.min(H, 13)); /* part sizes follow the monster's height */
  // --- torso: horns along the back ---
  let torso = head && head.parent && head.parent !== group ? head.parent : null;
  /* a neck pivot is too small for horns: climb up to the real body */
  while (torso && torso.parent && torso.parent !== group) { const b = meshBox(torso, group, [head], true); const sz = b.isEmpty() ? 0 : Math.max(...b.getSize(new THREE.Vector3()).toArray()); if (sz >= H * 0.25) break; torso = torso.parent; }
  if (!torso) { let best = 0; group.traverse((o) => { if (!o.isGroup || o === group || o === head || o.userData.evo) return; const b = meshBox(o, group, [head], true); if (b.isEmpty()) return; const s = b.getSize(new THREE.Vector3()); const v = s.x * s.y * s.z; if (v > best) { best = v; torso = o; } }); }
  if (torso) {
    let tb = meshBox(torso, group, [head], true);
    if (tb.isEmpty()) tb = meshBox(torso, group, [head]);
    if (!tb.isEmpty()) {
      const ts = tb.getSize(new THREE.Vector3()), tc = tb.getCenter(new THREE.Vector3()), b = buckets.get(torso);
      const flat = ts.z > ts.y * 1.3; /* a four-legged / crawling body: the horns stand up along the top */
      torsoW = ts.x;
      info.torso = torso.name || torso.type; info.flat = flat; info.tsize = ts.toArray().map((v) => +v.toFixed(2));
      const n = Math.max(3, Math.min(6, Math.round((flat ? ts.z : ts.y) / (H * 0.12))));
      for (let i = 0; i < n; i++) {
        const s = n === 1 ? 0.5 : i / (n - 1), mid = 1 - Math.abs(s - 0.4) * 1.1;
        const len = big * (0.12 + 0.1 * mid), rr = len * 0.16;
        if (flat) {
          const z = tb.max.z - ts.z * (0.12 + 0.76 * s);
          horn(b.solid, b.glow, S, v3(tc.x, tb.max.y - rr * 0.3, z), v3(0, 1, -0.35), len, rr, v3(0, 0.1, -1));
          if (i % 2 === 0) for (const sd of [-1, 1]) horn(b.solid, b.glow, S, v3(tc.x + sd * ts.x * 0.32, tb.max.y - rr * 0.3, z - ts.z * 0.05), v3(sd * 0.6, 1, -0.3), len * 0.55, rr * 0.7, v3(sd * 0.3, 0, -1));
        } else {
          const y = tb.max.y - ts.y * (0.08 + 0.62 * s);
          horn(b.solid, b.glow, S, v3(tc.x, y, tb.min.z + rr * 0.3), v3(0, 0.5, -1), len, rr, v3(0, 1, -0.2));
          if (i % 2 === 1 || n <= 3) for (const sd of [-1, 1]) horn(b.solid, b.glow, S, v3(tc.x + sd * ts.x * 0.3, y + ts.y * 0.04, tb.min.z + rr * 0.3), v3(sd * 0.45, 0.6, -1), len * 0.6, rr * 0.7, v3(sd * 0.2, 1, -0.2));
        }
      }
    }
  }
  // --- head: lots of small eyes + a jagged tooth row with a red-glowing mouth ---
  // Every eye / tooth is put where a ray from the front really hits the face (so nothing floats next to antlers or ears).
  const hp = head || torso;
  if (hp) {
    let hb = meshBox(hp, group, [], !head);
    if (hb.isEmpty()) hb = meshBox(hp, group);
    if (!hb.isEmpty()) {
      const hs = hb.getSize(new THREE.Vector3()), hc = hb.getCenter(new THREE.Vector3()), b = buckets.get(hp);
      const meshes = []; (head ? hp : { traverse: (f) => hp.children.forEach(f) }).traverse((o) => { if (o.isMesh && !o.isSprite && !o.isPoints && !o.userData.evo && shown(o, group)) meshes.push(o); });
      const ray = new THREE.Raycaster(), dirZ = v3(0, 0, -1);
      const hit = (x, y) => {
        ray.set(v3(x, y, hb.max.z + 1), dirZ); ray.far = 1 + hs.z * 0.6;
        const h = ray.intersectObjects(meshes, false)[0];
        if (!h || !h.face) return null;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        return n.z > 0.35 ? { p: h.point, n } : null;
      };
      // where its own eyes are (most models list them) = the middle of the face
      const own = (model.eyes || []).filter((e) => e?.isMesh).map((e) => new THREE.Box3().setFromObject(e).getCenter(new THREE.Vector3()));
      const E = own.length ? own.reduce((a, c) => a.add(c), v3(0, 0, 0)).divideScalar(own.length) : v3(hc.x, hb.max.y - hs.y * 0.3, hb.max.z);
      const spread = own.length > 1 ? Math.abs(own[0].x - own[own.length - 1].x) : 0;
      const R = Math.min(Math.max(spread * 1.3, hs.x * 0.32, 0.08), hs.x * 0.55, big * 0.18);
      const eyeS = Math.max(0.014, R * 0.13);
      let placed = 0;
      for (const e of scatter(r, 60, R * 2, R * 1.7, eyeS * 1.4)) {
        if (placed >= 34) break;
        const h = hit(E.x + e.x, E.y + R * 0.12 + e.y);
        if (!h) continue;
        eyeAt(b.solid, b.glow, S, h.p.clone().addScaledVector(h.n, eyeS * 0.06), h.n, eyeS * e.s, r);
        placed++;
      }
      // teeth + mouth, below the eyes
      const my = Math.max(hb.min.y + hs.y * 0.12, E.y - Math.max(R * 0.95, (E.y - hb.min.y) * 0.55));
      let low = my; for (let k = 1; k <= 8; k++) { const y = my - (R * 0.6 * k) / 8; if (!hit(E.x, y)) break; low = y; } /* how far down the face goes under the mouth line */
      const mw = R * 1.5, tn = Math.max(5, Math.min(9, Math.round(mw / (eyeS * 1.8)))), tw = (mw / tn) * 0.42, tl0 = Math.max(R * 0.12, Math.min(R * 0.42, (my - low) / 1.15));
      let x0 = null, x1 = null, zc = null;
      for (let i = 0; i < tn; i++) {
        const x = E.x - mw / 2 + (i + 0.5) * (mw / tn), h = hit(x, my);
        if (!h) continue;
        x0 = x0 ?? x; x1 = x; zc = Math.max(zc ?? -1e9, h.p.z);
        const long = i % 2 === 0, tl = tl0 * (long ? 1 : 0.6), base = h.p.clone().addScaledVector(h.n, tw * 0.6);
        seg(b.solid, base, base.clone().add(v3((r() - 0.5) * tw * 0.4, -tl, tw * 0.3)), tw, 0.0004, S.tooth0, S.tooth1);
        if (i % 2 === 1) { const lb = base.clone().add(v3(0, -tl0 * 1.1, 0)); seg(b.solid, lb, lb.clone().add(v3(0, tl * 1.1, tw * 0.3)), tw * 0.85, 0.0004, S.tooth0, S.tooth1); }
      }
      if (zc != null) plate(b.glow, v3((x0 + x1) / 2, my - tl0 * 0.5, zc + 0.003), (x1 - x0) + mw / tn, tl0 * 1.15, eyeS * 0.15, S.mouth);
    }
  }
  // --- hands: the kid's long jointed hooked claws ---
  const hands = findHands(group, head, H, torsoW || W); info.hands = hands.map((h) => (h.arm ? 'arm' : 'foot') + h.side);
  for (const hnd of hands) {
    const L = Math.max(0.18, Math.min(big * 0.2, 2.6)), bx = hnd.box;
    if (hnd.arm) {
      const at = v3((bx.min.x + bx.max.x) / 2, bx.min.y + L * 0.05, (bx.min.z + bx.max.z) / 2 + (bx.max.z - bx.min.z) * 0.2);
      addClaw(group, hnd.g, S, at, basisOf(v3(hnd.side * 0.18, -0.95, 0.55), v3(0, 0.3, 1)), L, clawGroups, added, glowMat);
    } else {
      const at = v3((bx.min.x + bx.max.x) / 2, bx.min.y + L * 0.03, bx.max.z);
      addClaw(group, hnd.g, S, at, basisOf(v3(hnd.side * 0.3, 0, 1)), L * 0.8, clawGroups, added, glowMat);
    }
  }
  buckets.finish(glowMat, added);
}

// ───────── 🦴 hand-made Pale Crawler EVO ─────────
function paleCrawlerEvo(model, S, glowMat, added, clawGroups) {
  const group = model.group, { body, head, jaw, hands } = model.parts, r = rng(seedOf('evo:paleCrawler'));
  const buckets = makeBuckets(group);
  const toModel = (pivot, x, y, z) => v3(x, y, z).applyMatrix4(relMatrix(pivot, group));
  const dirModel = (pivot, x, y, z) => v3(x, y, z).transformDirection(relMatrix(pivot, group));
  // horns: pairs of hooked horns up the spine, a row of small spikes between, and a big pair swept back from the skull
  const bb = buckets.get(body);
  for (let k = 0; k < 5; k++) {
    const z = 0.46 - k * 0.24, mid = 1 - Math.abs(k - 1.6) / 3.4, len = 0.26 + 0.3 * mid;
    for (const sd of [-1, 1]) horn(bb.solid, bb.glow, S, toModel(body, sd * 0.09, 0.14, z), dirModel(body, sd * 0.7, 1, -0.25), len, 0.04 + 0.02 * mid, dirModel(body, sd * 0.25, -0.1, -1), 0.75);
    if (k < 4) horn(bb.solid, bb.glow, S, toModel(body, 0, 0.17, z - 0.12), dirModel(body, 0, 1, -0.5), len * 0.4, 0.028, dirModel(body, 0, 0, -1), 0.5);
  }
  // shoulder spikes over the front legs
  for (const sd of [-1, 1]) horn(bb.solid, bb.glow, S, toModel(body, sd * 0.19, 0.1, 0.45), dirModel(body, sd * 1, 0.8, -0.3), 0.22, 0.03, dirModel(body, 0, 1, -0.4), 0.5);
  const hb = buckets.get(head);
  for (const sd of [-1, 1]) horn(hb.solid, hb.glow, S, toModel(head, sd * 0.13, 0.17, 0.22), dirModel(head, sd * 0.55, 0.55, -1), 0.46, 0.045, dirModel(head, sd * 0.2, 1, 0), 0.55);
  // a face covered in eyes: the front of the long skull, its sides and the top of the brow
  const eye = (x, y, z, n, s) => eyeAt(hb.solid, hb.glow, S, toModel(head, x, y, z), dirModel(head, ...n), s, r, dirModel(head, 0, n[1] > 0.5 ? 0 : 1, n[1] > 0.5 ? 1 : 0));
  for (const e of scatter(r, 44, 0.28, 0.21, 0.019)) eye(e.x, 0.045 + e.y, 0.576, [0, 0, 1], 0.016 * e.s);
  for (const sd of [-1, 1]) for (const e of scatter(r, 20, 0.36, 0.2, 0.021)) eye(sd * 0.152, 0.035 + e.y, 0.38 + e.x, [sd, 0, 0], 0.017 * e.s);
  for (const e of scatter(r, 18, 0.3, 0.28, 0.022)) eye(e.x, 0.192, 0.3 + e.y, [0, 1, 0], 0.017 * e.s);
  for (const e of scatter(r, 5, 0.26, 0.1, 0.03)) eye(e.x, 0.152, 0.51 + e.y * 0.5, [0, 1, 0], 0.02 * e.s);
  // big needle fangs + a red glow inside the mouth (no blood — it glows)
  plate(hb.glow, toModel(head, 0, -0.134, 0.38), 0.25, 0.34, 0.012, S.mouth, dirModel(head, 0, -1, 0), dirModel(head, 0, 0, 1));
  for (let i = 0; i < 7; i++) {
    const x = -0.125 + i * (0.25 / 6), long = i % 2 === 0, tl = long ? 0.14 : 0.08;
    seg(hb.solid, toModel(head, x, -0.12, 0.555), toModel(head, x * 1.1, -0.12 - tl, 0.565), long ? 0.02 : 0.014, 0.0004, S.tooth0, S.tooth1);
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) seg(hb.solid, toModel(head, sd * 0.14, -0.12, 0.47 - i * 0.08), toModel(head, sd * 0.15, -0.21 + i * 0.02, 0.47 - i * 0.08), 0.014, 0.0004, S.tooth0, S.tooth1);
  const jb = buckets.get(jaw);
  plate(jb.glow, toModel(jaw, 0, 0.012, 0.18), 0.21, 0.34, 0.01, S.mouth, dirModel(jaw, 0, 1, 0), dirModel(jaw, 0, 0, 1));
  for (let i = 0; i < 6; i++) {
    const x = -0.105 + i * 0.042, long = i % 2 === 1, tl = long ? 0.12 : 0.07;
    seg(jb.solid, toModel(jaw, x, 0.0, 0.37), toModel(jaw, x * 1.1, tl, 0.375), long ? 0.018 : 0.013, 0.0004, S.tooth0, S.tooth1);
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) seg(jb.solid, toModel(jaw, sd * 0.12, 0.0, 0.3 - i * 0.08), toModel(jaw, sd * 0.125, 0.07 - i * 0.012, 0.3 - i * 0.08), 0.013, 0.0004, S.tooth0, S.tooth1);
  // the kid's claws on all four hands: point out + forward (front) or out + back (back legs), standing on the ground
  for (const h of hands) {
    const at = toModel(h, 0, 0, 0.04);
    const f = v3(Math.sign(at.x) * 0.7, 0, Math.sign(at.z) * 0.8 + 0.25);
    addClaw(group, h, S, at.setY(Math.max(0.01, at.y)), basisOf(f), 0.72, clawGroups, added, glowMat);
  }
  buckets.finish(glowMat, added);
}
const SPECIAL_BASE = { paleCrawler: paleCrawlerEvo };
/* looked up at call time (the form files import EVO_KIT from here, so no top-level use) */
const specialOf = (id) => EVO_FORMS_A[id] || EVO_FORMS_B[id] || EVO_FORMS_C[id] || SPECIAL_BASE[id];

const REST = { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1, lookYaw: 0, lookPitch: 0 };
// The parts are worked out ONCE per monster type (bones, rays, merging take a few ms) and the geometry is shared after that:
// later monsters of that type just get the same meshes hung on the same pivots (found by their child-index path).
const CACHE = new Map();
const pathOf = (o, group) => { const p = []; for (let c = o; c && c !== group; c = c.parent) p.unshift(c.parent.children.indexOf(c)); return p; };
const byPath = (group, path) => { let o = group; for (const i of path) { o = o?.children[i]; if (!o) return null; } return o; };
function record(group, added, glowMat) {
  return added.map((o) => ({
    path: pathOf(o.parent, group), claw: o.isGroup, pos: o.position.clone(), quat: o.quaternion.clone(),
    meshes: (o.isGroup ? o.children : [o]).map((me) => ({ geo: me.geometry, glow: me.material === glowMat, shadow: me.castShadow })),
  }));
}
function replay(group, rec, glowMat, added, clawGroups) {
  // pivots first (adding meshes changes child indexes of the pivots we add to — but only AFTER their existing children)
  const pivots = rec.map((r) => byPath(group, r.path));
  if (pivots.some((p) => !p)) return false;
  rec.forEach((r, i) => {
    const holder = r.claw ? new THREE.Group() : null;
    const ms = r.meshes.map((d) => { const me = new THREE.Mesh(d.geo, d.glow ? glowMat : getSolid()); me.castShadow = d.shadow; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true; return me; });
    let o = ms[0];
    if (holder) { holder.userData.evo = true; ms.forEach((m) => holder.add(m)); o = holder; clawGroups.push(holder); }
    o.position.copy(r.pos); o.quaternion.copy(r.quat);
    pivots[i].add(o); added.push(o);
  });
  return true;
}
export function applyEvo(model, id, evo = 0) {
  if (!evo || !model?.group) return model;
  const S = EVO_STYLE[Math.min(evo, 1)] || EVO_STYLE[1];
  const group = model.group, key = id + ':' + evo;
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const added = [], clawGroups = [];
  let info = {};
  const cached = CACHE.get(key);
  if (!(cached && replay(group, cached.rec, glowMat, added, clawGroups))) {
    added.length = 0; clawGroups.length = 0;
    try { model.update?.(0.016, REST); } catch { /* some poses need more state */ }
    if (model.head) model.head.rotation.set(0, 0, 0);
    group.updateMatrixWorld(true);
    try {
      const sp = specialOf(id);
      if (sp && (model.parts || sp.noParts)) sp(model, S, glowMat, added, clawGroups, info);
      else genericEvo(model, id, S, glowMat, added, clawGroups, info);
    } catch (e) { console.warn('evo parts failed for', id, e); }
    CACHE.set(key, { rec: record(group, added, glowMat), info });
  } else info = cached.info;
  // the parts pulse softly (slow, never a strobe) and the claws curl in when it attacks
  const baseUpdate = model.update;
  let t = Math.random() * 6, reveal = 1, flare = 0;
  model.update = function (dt, s) {
    baseUpdate?.call(this, dt, s);
    t += dt || 0;
    glowMat.color.setScalar((0.82 + 0.18 * Math.sin(t * 1.6)) * (1 + flare * 1.5));
    const at = s?.attack || 0, curl = Math.sin(Math.min(1, at) * Math.PI) * 0.55 + Math.sin(t * 1.1) * 0.04;
    for (const c of clawGroups) c.rotation.x = c.userData.rx0 + curl;
  };
  for (const c of clawGroups) c.userData.rx0 = c.rotation.x;
  model.evo = {
    level: evo, glow: glowMat, parts: added, info,
    // 0 = no evo parts showing (they grow out of the body) → 1 = all there; flare = extra glow (evolve animation)
    setReveal(k, fl = 0) { reveal = Math.max(0, Math.min(1, k)); flare = fl; for (const o of added) { o.visible = reveal > 0.01; o.scale.setScalar(Math.max(0.001, reveal)); } },
  };
  applyWarp(model, id); /* v48d: after the parts (warps move pivots; runs for every copy) */
  return model;
}

/* v48: the geometry kit, for the per-monster evo forms in evoFormsA/B/C.js. A form is
   (model, S, glowMat, added, clawGroups, info) => void, same as paleCrawlerEvo above; set fn.noParts = true if it does not need model.parts. */
export const EVO_KIT = { THREE, mergeGeometries, col, getSolid, rng, seedOf, UP, v3, paint, seg, tube, knob, plate, horn, claw, eyeAt, scatter, relMatrix, shown, meshBox, hasMeshes, depthOf, findHands, makeBuckets, addClaw, basisOf, genericEvo, paleCrawlerEvo };
