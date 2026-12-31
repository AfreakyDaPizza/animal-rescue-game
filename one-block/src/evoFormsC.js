// 🧬 v48 per-monster EVO forms, part C (see evoParts.js: EVO_KIT, applyEvo). id -> form(model, S, glowMat, added, clawGroups, info)
// Kid (Issue #41): "why did you do the same designs evo for all monsters". Every monster here gets its OWN evolved look that
// grows out of what it already is (theme, silhouette, gimmick). Parts are built in each pivot's LOCAL space and merged
// per pivot (1 solid + 1 glow mesh), so they move with the model's own animation; applyEvo caches them per type.
// No blood (red glow only), nothing strobes (the glow material pulses slowly in applyEvo).
// EVO_KIT is only read inside functions (it comes from evoParts.js, which imports this file: no top-level use).
import { EVO_KIT } from './evoParts.js';

export const EVO_FORMS_C = {};

// ───────── small local-space kit ─────────
let T = null; /* THREE, filled on first use */
const C = (h) => new T.Color(h);
const V = (x, y, z) => new T.Vector3(x, y, z);
/* getSolid() has a faint purple emissive (the evo glow); take it back out of the colours so dark stone stays dark stone in daylight */
const EMI = [0.028, 0.01, 0.02];
const C2 = (h) => { const c = C(h); c.r = Math.max(0, c.r - EMI[0]); c.g = Math.max(0, c.g - EMI[1]); c.b = Math.max(0, c.b - EMI[2]); return c; };
const pal = (o) => { const p = {}; for (const k in o) p[k] = Array.isArray(o[k]) ? o[k].map(C2) : C2(o[k]); return p; };
// per-pivot buckets, geometry in the pivot's own space
function rigOf(model, glowMat, added) {
  const K = EVO_KIT; T = K.THREE;
  const map = new Map(), group = model.group;
  const at = (pv) => { if (!pv) return null; let b = map.get(pv); if (!b) { b = { s: [], g: [] }; map.set(pv, b); } return b; };
  const byPath = (...path) => { let o = group; for (const i of path) { o = o?.children[i]; if (!o) return null; } return o; };
  const finish = () => {
    for (const [pv, b] of map) for (const [list, mat, sh] of [[b.s, K.getSolid(), true], [b.g, glowMat, false]]) {
      if (!list.length) continue;
      const geo = K.mergeGeometries(list, false); list.forEach((g) => g.dispose());
      if (!geo) continue;
      const me = new T.Mesh(geo, mat); me.castShadow = sh; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true;
      pv.add(me); added.push(me);
    }
  };
  // model-space helpers (for claws)
  const toModel = (pv, p) => p.clone().applyMatrix4(K.relMatrix(pv, group));
  const dirModel = (pv, d) => d.clone().transformDirection(K.relMatrix(pv, group));
  return { at, byPath, finish, group, toModel, dirModel };
}
// a coloured box (center, size, colour, optional euler rotation)
function box(out, c, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) {
  const g = EVO_KIT.paint(new T.BoxGeometry(sx, sy, sz), (tc) => tc.copy(col));
  if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
  g.translate(c.x, c.y, c.z); out.push(g);
}
// box with a vertical colour fade (bottom c0 → top c1)
function boxFade(out, c, sx, sy, sz, c0, c1, rx = 0, ry = 0, rz = 0) {
  const g = EVO_KIT.paint(new T.BoxGeometry(sx, sy, sz), (tc, x, y) => tc.copy(c0).lerp(c1, y / sy + 0.5));
  if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
  g.translate(c.x, c.y, c.z); out.push(g);
}
// tapered spike a → a + dir*len; root colour c0 → c1; optional glowing tip (last 30%) into glowOut
function spike(out, glowOut, a, dir, len, r, c0, c1, tip = null, sides = 4) {
  const d = dir.clone().normalize(), m = a.clone().addScaledVector(d, len * (tip ? 0.7 : 1));
  EVO_KIT.seg(out, a, m, r, tip ? r * 0.32 : 0.0004, c0, c1, sides);
  if (tip) EVO_KIT.seg(glowOut, m, a.clone().addScaledVector(d, len), r * 0.32, 0.0004, tip.clone().multiplyScalar(0.6), tip, sides);
}
// a bent spike (horn-like, along a quadratic bend), solid
function bentSpike(out, glowOut, a, dir, len, r, bend, curl, c0, c1, tip = null, N = 4) {
  const d = dir.clone().normalize(), bd = bend.clone().normalize(), pts = [], rad = [], cs = [];
  for (let i = 0; i <= N; i++) { const s = i / N; pts.push(a.clone().addScaledVector(d, len * s).addScaledVector(bd, len * curl * s * s)); rad.push(r * Math.pow(1 - s, 0.85) + 0.0004); cs.push(c0.clone().lerp(c1, s)); }
  EVO_KIT.tube(out, pts.slice(0, N), rad.slice(0, N), cs.slice(0, N), 5);
  if (tip) EVO_KIT.seg(glowOut, pts[N - 1], pts[N], rad[N - 1], 0.0004, tip.clone().multiplyScalar(0.6), tip, 5);
  else EVO_KIT.seg(out, pts[N - 1], pts[N], rad[N - 1], 0.0004, cs[N - 1], c1, 5);
}
// a zig-zag line of thin glowing bars on a surface (a crack / a seam): from p, steps along dir with side wobble
function crackLine(out, p, dir, side, n, step, w, col, r) {
  let a = p.clone(); const d = dir.clone().normalize(), s = side.clone().normalize();
  for (let i = 0; i < n; i++) {
    const b = a.clone().addScaledVector(d, step).addScaledVector(s, (r() - 0.5) * step * 1.2);
    EVO_KIT.seg(out, a, b, w, w * 0.8, col, col, 4); a = b;
  }
}
function ball(out, p, rad, col, detail = 0, sx = 1, sy = 1, sz = 1) { const g = EVO_KIT.paint(new T.IcosahedronGeometry(rad, detail), (tc) => tc.copy(col)); g.scale(sx, sy, sz); g.translate(p.x, p.y, p.z); out.push(g); }
function torus(out, p, R, tr, col, rx = 0, ry = 0, rz = 0, seg = 8) { const g = EVO_KIT.paint(new T.TorusGeometry(R, tr, 4, seg), (tc) => tc.copy(col)); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))); g.translate(p.x, p.y, p.z); out.push(g); }
// a wobbly tapered tendril (ink, roots, smoke)
function tendril(out, a, dir, len, r, c0, c1, wob, side, ph = 0, N = 6, sides = 5) {
  const d = dir.clone().normalize(), s = side.clone().normalize(), pts = [], rad = [], cs = [];
  for (let i = 0; i <= N; i++) { const k = i / N; pts.push(a.clone().addScaledVector(d, len * k).addScaledVector(s, Math.sin(k * 5 + ph) * wob * k)); rad.push(r * (1 - k * 0.92)); cs.push(c0.clone().lerp(c1, k)); }
  EVO_KIT.tube(out, pts, rad, cs, sides);
}
// glowing eyes scattered on a flat face (center, facing normal n, up u); uses S.socket / S.eyes
function eyePatch(b, S, center, n, u, w, h, count, size, r, minD = 1.5) {
  const x = u.clone().cross(n).normalize(), y = u.clone().normalize();
  for (const e of EVO_KIT.scatter(r, count, w, h, size * minD)) EVO_KIT.eyeAt(b.s, b.g, S, center.clone().addScaledVector(x, e.x).addScaledVector(y, e.y), n, size * e.s, r, u);
}
// a row of fangs along a line (a → b), pointing `down`
function fangRow(out, a, bpt, n, len, w, down, c0, c1, alt = 0.55) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0.5 : i / (n - 1), p = a.clone().lerp(bpt, k), l = len * (i % 2 ? alt : 1);
    EVO_KIT.seg(out, p, p.clone().addScaledVector(down, l), w, 0.0004, c0, c1, 4);
  }
}
// the kid's hooked claw on `pv` at local point p; forward f + up u in the pivot's space; L = finger length (model units)
function clawOn(R, pv, S, p, f, u, L, clawGroups, added, glowMat) {
  if (!pv) return;
  const K = EVO_KIT;
  K.addClaw(R.group, pv, S, R.toModel(pv, p), K.basisOf(R.dirModel(pv, f), R.dirModel(pv, u)), L, clawGroups, added, glowMat);
}
// colours shared by a few forms
const P0 = () => pal({ socket: '#0c0408', eyes: ['#ff2a2a', '#ff3a1e', '#ff6a1e', '#ffb52a', '#ffd84a', '#ff2a5a'], tooth0: '#bfb294', tooth1: '#fffaf0', claw0: '#3a2830', claw1: '#b4a593', clawTip: '#f6eedc', horn0: '#1c1118', horn1: '#5a1430', hornTip: '#ff3a6e', mouth: '#d01c10' });
const mk = (fn) => { fn.noParts = true; return fn; };
// pivots: child groups (that hold meshes) of pv, in order
const kids = (pv) => (pv?.children ? pv.children.filter((c) => c.isGroup && !c.userData.evo) : []);
// the mirror twin of a pivot (same parent, x flipped)
const twin = (pv) => kids(pv?.parent).find((c) => c !== pv && Math.abs(c.position.x + pv.position.x) < 0.02 && Math.abs(c.position.y - pv.position.y) < 0.02 && Math.abs(c.position.z - pv.position.z) < 0.02) || null;
const up = (pv, n) => { for (let i = 0; i < n && pv; i++) pv = pv.parent; return pv; };
// a toothed disc (saw blade) in the plane ⟂ axis 'x' | 'z'
function sawDisc(b, c, R, th, n, steel, edge, axis = 'x') {
  const g = EVO_KIT.paint(new T.CylinderGeometry(R, R, th, 14), (tc, x, y, z) => tc.copy(steel).lerp(edge, Math.min(1, Math.hypot(x, z) / R) ** 3 * 0.6));
  g.rotateZ(axis === 'x' ? Math.PI / 2 : 0); if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(c.x, c.y, c.z); b.s.push(g);
  ball(b.s, c, R * 0.22, steel.clone().multiplyScalar(0.6));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = axis === 'x' ? V(0, Math.cos(a), Math.sin(a)) : V(Math.cos(a), Math.sin(a), 0);
    const t = axis === 'x' ? V(0, -Math.sin(a), Math.cos(a)) : V(-Math.sin(a), Math.cos(a), 0);
    const p = c.clone().addScaledVector(d, R * 0.96);
    EVO_KIT.seg(b.g, p, p.clone().addScaledVector(d, R * 0.16).addScaledVector(t, R * 0.1), th * 0.7, 0.0004, edge.clone().multiplyScalar(0.7), edge, 3);
  }
}

// ════════ 🎈 The Blood Expander → "Pressure Bloom": cinched by riveted iron straps, glowing blisters bulging between them,
// a hissing pressure valve on top, its mouth sewn shut with glowing stitches (it is holding it ALL in) ════════
EVO_FORMS_C.bloodExpander = mk((model, S, glowMat, added, clawGroups) => {
  const R = rigOf(model, glowMat, added), body = model.head?.parent, top = kids(body)[0], r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:bloodExpander'));
  const c = pal({ iron: '#2a2226', iron2: '#4a3a40', rivet: '#b89a6a', blis: '#ff5a7a', blis2: '#ffd0a0', rim: '#5a0c1c', stitch: '#1a0a0e', seam: '#ff3a4a', valve: '#6a5a40', steam: '#ffb0c0' });
  const b = R.at(body);
  for (const [y, rad] of [[0.36, 0.43], [-0.33, 0.41]]) {
    torus(b.s, V(0, y, 0), rad + 0.02, 0.055, c.iron2, Math.PI / 2, 0, 0, 16);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ball(b.s, V(Math.sin(a) * (rad + 0.07), y, Math.cos(a) * (rad + 0.07)), 0.03, c.rivet); }
  }
  /* a vertical strap over the top and down the back */
  for (let i = 0; i <= 8; i++) { const a = -0.35 + (i / 8) * 2.4; box(b.s, V(0, Math.cos(a) * 0.5 + 0.02, -Math.sin(a) * 0.49), 0.09, 0.03, 0.15, c.iron2, -a, 0, 0); }
  // glowing blisters bulging out between the straps (back + sides, never on the face)
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * 0.42 + (i / 18) * Math.PI * 1.16 + (r() - 0.5) * 0.25, y = -0.2 + r() * 0.48, rr = 0.5 - Math.abs(y) * 0.25, s = 0.06 + r() * 0.07;
    const p = V(Math.sin(a) * rr, y, Math.cos(a) * rr * 0.94);
    ball(b.s, p, s * 1.05, c.rim, 1, 1, 1, 1);
    ball(b.g, p.clone().multiplyScalar(1.1), s * 0.95, c.blis.clone().lerp(c.blis2, r() * 0.6), 1);
  }
  // steam vents poking out of its sides
  for (const sd of [-1, 1]) { const p = V(sd * 0.48, 0.1, -0.12); box(b.s, p.clone().add(V(sd * 0.08, 0.02, 0)), 0.18, 0.09, 0.09, c.valve, 0, 0, sd * 0.4); box(b.s, p.clone().add(V(sd * 0.17, 0.06, 0)), 0.05, 0.13, 0.13, c.iron, 0, 0, sd * 0.4); box(b.g, p.clone().add(V(sd * 0.2, 0.075, 0)), 0.02, 0.08, 0.08, c.steam, 0, 0, sd * 0.4); }
  // pressure seams: glowing zig-zag splits on the sides
  for (const sd of [-1, 1]) crackLine(b.g, V(sd * 0.47, 0.25, -0.05), V(0, -1, 0), V(0, 0, 1), 6, 0.08, 0.016, c.seam, r);
  // the mouth: a glowing slit sewn shut with dark cross-stitches
  const hb = R.at(model.head);
  box(hb.g, V(0, -0.12, 0.035), 0.3, 0.035, 0.02, c.seam);
  /* extra eyes squeezed up round the two big ones, bulging */
  for (const [x, y, s2] of [[-0.29, 0.2, 0.05], [0.3, 0.22, 0.045], [-0.06, 0.24, 0.04], [0.07, 0.27, 0.035], [-0.3, 0.02, 0.035], [0.31, 0.04, 0.04], [0, 0.07, 0.03]]) EVO_KIT.eyeAt(hb.s, hb.g, S, V(x, y, 0.04 - Math.abs(x) * 0.15), V(x * 0.8, 0.1, 1), s2, r);
  for (let i = 0; i < 7; i++) { const x = -0.13 + i * 0.043; box(hb.s, V(x, -0.12, 0.05), 0.014, 0.1, 0.014, c.stitch, 0, 0, 0.5); box(hb.s, V(x, -0.12, 0.05), 0.014, 0.1, 0.014, c.stitch, 0, 0, -0.5); }
  // a pressure valve on the knot: pipe, wheel, glowing vent
  if (top) {
    const tb = R.at(top);
    box(tb.s, V(-0.1, 0.06, 0.04), 0.2, 0.1, 0.2, c.iron);
    box(tb.s, V(-0.12, 0.2, 0.04), 0.08, 0.24, 0.08, c.valve);
    torus(tb.s, V(-0.12, 0.24, 0.04), 0.1, 0.018, c.iron2, Math.PI / 2, 0, 0, 10);
    for (let i = 0; i < 4; i++) box(tb.s, V(-0.12, 0.24, 0.04), 0.2, 0.014, 0.014, c.iron2, 0, (i * Math.PI) / 4, 0);
    box(tb.s, V(-0.12, 0.34, 0.04), 0.13, 0.05, 0.13, c.iron);
    box(tb.g, V(-0.12, 0.37, 0.04), 0.08, 0.02, 0.08, c.steam);
  }
  // little hooked toe-claws on its 4 stubby feet
  for (const leg of kids(up(body, 1)).filter((k) => k !== body)) { const foot = kids(leg)[0]; if (!foot) continue; const fb = R.at(foot); for (const x of [-0.04, 0.04]) bentSpike(fb.s, fb.g, V(x, -0.2, 0.07), V(0, 0, 1), 0.12, 0.022, V(0, -1, 0), 0.6, c.iron, C('#d8c8b0')); }
  R.finish();
});

// ════════ ⚙️ Maw Spinner → "Saw Forge": spinning-saw pauldrons, furnace stacks on its back, a crown of iron spikes and
// six red eyes on the wolf skull, saw-tooth fins on the long arms, glowing hooks on the chain ends ════════
EVO_FORMS_C.mawSpinner = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = up(head, 2), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:mawSpinner'));
  const c = pal({ steel: '#2c3038', steel2: '#4a505c', hot: '#ff4a20', ember: '#ffb040', rust: '#6a3a22', red: '#ff2a20' });
  const b = R.at(body);
  for (const sd of [-1, 1]) sawDisc(b, V(sd * 1.0, 2.0, -0.1), 0.46, 0.05, 18, c.steel2, c.hot, 'x');
  // furnace stacks on the back
  for (const sd of [-1, 1]) {
    box(b.s, V(sd * 0.3, 1.55, -0.55), 0.24, 0.9, 0.24, c.steel, 0.25, 0, 0);
    box(b.s, V(sd * 0.3, 2.02, -0.68), 0.32, 0.12, 0.32, c.steel2, 0.25, 0, 0);
    box(b.g, V(sd * 0.3, 2.08, -0.7), 0.2, 0.04, 0.2, c.hot, 0.25, 0, 0);
    for (let k = 0; k < 3; k++) box(b.g, V(sd * 0.3, 1.25 + k * 0.25, -0.42 - k * 0.07), 0.2, 0.025, 0.02, c.ember, 0.25, 0, 0); /* glowing vents */
  }
  // a saw-tooth ridge down the back
  for (let k = 0; k < 7; k++) spike(b.s, b.g, V(0, 0.45 + k * 0.2, -0.45), V(0, 0.5, -1), 0.22 + (k % 2) * 0.08, 0.05, c.steel, c.steel2, c.hot);
  // head: crown of iron spikes + 6 extra eyes
  const hb = R.at(head);
  for (let k = 0; k < 7; k++) { const x = -0.27 + k * 0.09, l = 0.22 + (1 - Math.abs(k - 3) / 3) * 0.2; spike(hb.s, hb.g, V(x, 0.44, -0.05), V(x * 0.8, 1, -0.4), l, 0.035, c.steel, c.steel2, c.red); }
  for (const [x, y] of [[0.24, 0.3], [0.08, 0.31], [0.2, 0.06], [-0.24, 0.3], [-0.08, 0.31], [-0.2, 0.06]]) { box(hb.s, V(x, y, 0.302), 0.1, 0.06, 0.01, C('#050506')); box(hb.g, V(x, y, 0.31), 0.07, 0.03, 0.01, c.red); }
  // the jaw gets a saw-edged lower plate
  const jaw = kids(head).find((k) => k.position.y < 0);
  if (jaw) { const jb = R.at(jaw); for (let k = 0; k < 6; k++) spike(jb.s, jb.g, V(-0.16 + k * 0.064, -0.09, 0.15 + k * 0.05), V(0, -1, 0.4), 0.1, 0.03, c.steel, c.steel2); }
  // arms: saw-tooth fins on the forearms + spiked elbows
  const K = kids(body); /* doors 0-1, chains 2-5, neck 6, walking arms 7-10, grabbing arms 11-12 */
  for (const a of K.slice(7, 13)) {
    const fore = kids(a)[0]; if (!fore) continue;
    const fb = R.at(fore), L = Math.abs(kids(fore)[0]?.position.y || 1.5);
    for (let k = 0; k < 4; k++) spike(fb.s, fb.g, V(0, 0, 0), V(Math.cos(k * 1.57 + 0.78), 0.5, Math.sin(k * 1.57 + 0.78)), 0.36, 0.06, c.steel, c.steel2, c.hot);
    for (let k = 1; k < 6; k++) spike(fb.s, fb.g, V(0, -L * k / 6.5, 0.07), V(0, 0.35, 1), 0.16, 0.04, c.steel, c.steel2, k % 2 ? c.hot : null);
  }
  // glowing hooks on the chain ends
  for (const ch of K.slice(2, 6)) {
    let end = ch; while (kids(end).length === 1) end = kids(end)[0];
    if (end === ch) continue;
    const eb = R.at(end);
    bentSpike(eb.s, eb.g, V(0, -0.27, 0), V(0, -1, 0), 0.24, 0.035, V(0, 0.6, 1), 0.9, c.steel2, c.rust, c.ember);
  }
  R.finish();
});
// both hands of a model whose model.hand is one of them (the other is the mirror twin, found through the arm chain)
function bothHands(model, depth = 2) {
  const h = model.hand; if (!h) return [];
  let top = h; for (let i = 0; i < depth; i++) top = top.parent;
  const t2 = twin(top); if (!t2) return [h];
  let o = t2; for (let i = 0; i < depth; i++) o = kids(o)[0]; return o ? [h, o] : [h];
}

// ════════ 🧤 Mitt Mangler → "Cut Strings": a marionette control bar hangs over its head on glowing strings, a chunk of the
// porcelain face has broken away (gold eyes peer out of the dark inside), golden cracks spread, hooked black claws rip
// through the glove fingertips, and its ruff grows into a jagged collar ════════
EVO_FORMS_C.mittMangler = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, chest = up(head, 2), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:mittMangler'));
  const c = pal({ wood: '#4a2e1c', wood2: '#6a4428', str: '#fff2c8', hole: '#060406', crack: '#ffcf5a', claw: '#0c0a0e', clawTip: '#ff5a3a', ruff: '#3a0810', ruff2: '#8a1424', gold: '#ffd84a' });
  const S2 = { ...S, eyes: [C('#ffd84a'), C('#ffe88a'), C('#ffb52a')], socket: c.hole };
  const onBall = (px, py, out = 1.0) => { const ph = (px / 64) * Math.PI * 2, th = (py / 64) * Math.PI, Rr = 0.42 * out; return V(-Math.cos(ph) * Math.sin(th) * Rr, Math.cos(th) * Rr * 1.08, Math.sin(ph) * Math.sin(th) * Rr * 0.94); };
  const hb = R.at(head);
  // the broken-away chunk (upper right of the face): a dark hollow with eyes looking out
  for (let px = 19; px <= 27; px += 1.5) for (let py = 6; py <= 15; py += 1.5) {
    if (Math.hypot((px - 23) / 4.5, (py - 10.5) / 5) > 1) continue;
    const p = onBall(px, py, 0.99), n = p.clone().normalize(); box(hb.s, p, 0.07, 0.07, 0.025, c.hole, 0, Math.atan2(n.x, n.z), 0);
  }
  for (const [px, py, s2] of [[22, 9, 0.028], [24.5, 11.5, 0.022], [21.5, 12.5, 0.018], [25, 8, 0.016]]) { const p = onBall(px, py, 1.0); EVO_KIT.eyeAt(hb.s, hb.g, S2, p, p.clone().normalize(), s2, r); }
  // golden cracks spreading over the porcelain from the hole
  for (const [a0, n] of [[0.4, 9], [2.0, 8], [3.6, 7], [5.0, 8]]) {
    let px = 23 + Math.cos(a0) * 4.5, py = 10.5 + Math.sin(a0) * 5, prev = onBall(px, py, 1.012);
    for (let i = 0; i < n; i++) { px += Math.cos(a0) * 1.6 + (r() - 0.5) * 1.6; py += Math.sin(a0) * 1.6 + (r() - 0.5) * 1.6; const p = onBall(px, py, 1.012); EVO_KIT.seg(hb.g, prev, p, 0.008, 0.006, c.crack, c.crack, 3); prev = p; }
  }
  // the marionette bar over its head, on strings
  const barY = 1.25;
  box(hb.s, V(0, barY, 0), 0.9, 0.06, 0.06, c.wood); box(hb.s, V(0, barY, 0), 0.06, 0.06, 0.6, c.wood);
  box(hb.s, V(0, barY + 0.06, 0), 0.1, 0.1, 0.1, c.wood2);
  for (const [x, z] of [[-0.43, 0], [0.43, 0], [0, 0.28], [0, -0.28]]) box(hb.s, V(x, barY, z), 0.09, 0.09, 0.09, c.wood2);
  for (const [bx0, bz, hx, hz] of [[-0.43, 0, -0.2, 0.05], [0.43, 0, 0.2, 0.05], [0, 0.28, 0, 0.22], [0, -0.28, 0, -0.2]]) {
    const hp = V(hx, 0.4, hz); hp.y = Math.sqrt(Math.max(0, 1 - (hx / 0.42) ** 2 - (hz / 0.395) ** 2)) * 0.453;
    EVO_KIT.seg(hb.g, V(bx0, barY - 0.04, bz), hp, 0.006, 0.006, c.str, c.str, 3);
  }
  // a jagged collar of dark-red spikes round the neck
  const cb = R.at(chest);
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, d = V(Math.sin(a), 0.35 + (k % 2) * 0.3, Math.cos(a) * 0.8); spike(cb.s, cb.g, V(Math.sin(a) * 0.14, 0.58, Math.cos(a) * 0.1), d, 0.26 + (k % 2) * 0.12, 0.04, c.ruff, c.ruff2); }
  // claws ripping through the glove fingertips
  for (const hnd of bothHands(model)) for (const f of kids(hnd)) {
    const fb = R.at(f), thumb = Math.abs(f.position.y) < 0.4;
    bentSpike(fb.s, fb.g, V(0, thumb ? -0.2 : -0.3, 0.07), V(0, 0.15, 1), thumb ? 0.28 : 0.42, 0.05, V(0, -1, 0), 0.75, c.claw, C('#4a3a40'), null);
    for (const sd of [-1, 1]) box(fb.s, V(sd * 0.05, thumb ? -0.2 : -0.3, 0.09), 0.04, 0.06, 0.02, C('#c8c2b4'), 0.4, 0, sd * 0.6); /* torn glove flaps */
  }
  R.finish();
});

// ════════ 💀 Gravemaw Colossus → "Tomb Colossus": a row of tilted gravestones grows out of its spine (green runes glow
// on them), mossy bone antlers branch from the skull, green soul-eyes swarm in the hollow sockets, grave candles burn on
// its shoulders, and long hooked bone talons tip every finger ════════
EVO_FORMS_C.gravemaw = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, neck = head.parent, shoulders = neck.parent, body = shoulders.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:gravemaw'));
  const c = pal({ stone: '#6a6a66', stone2: '#8a8a82', moss: '#3e5a24', moss2: '#5a7a30', bone: '#7a6448', bone2: '#c8b892', rune: '#7aff9a', soul: '#9affc0', wax: '#d8d0b0', flame: '#8aff7a' });
  const S2 = { ...S, eyes: [C('#7aff9a'), C('#b0ffb0'), C('#4aff8a'), C('#d0ffd8')], socket: C('#020302') };
  const lerp = (a, b2, k) => a + (b2 - a) * k;
  const P0 = [0, 1.45, -1.35], S0 = [0, 2.3, 0.45];
  const spineAt = (f) => V(0, lerp(P0[1], S0[1], Math.sin(f * Math.PI / 2)) + Math.sin(f * Math.PI) * 0.2, lerp(P0[2], S0[2], f));
  const bb = R.at(body);
  [0.12, 0.34, 0.56, 0.78].forEach((f, i) => {
    const p = spineAt(f), h = 0.55 + (i % 2) * 0.15, w = 0.42, tilt = (r() - 0.5) * 0.45, lean = -0.25;
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(lean, 0, tilt)), at = (x, y, z) => V(x, y, z).applyMatrix4(m).add(p);
    const slab = EVO_KIT.paint(new T.BoxGeometry(w, h, 0.1), (tc, x, y) => tc.copy(c.stone).lerp(c.stone2, y / h + 0.5)); slab.translate(0, h / 2 + 0.05, 0); slab.applyMatrix4(m); slab.translate(p.x, p.y, p.z); bb.s.push(slab);
    const cap = EVO_KIT.paint(new T.CylinderGeometry(w / 2, w / 2, 0.1, 10, 1, false, -Math.PI / 2, Math.PI), (tc) => tc.copy(c.stone2)); cap.rotateX(Math.PI / 2); cap.translate(0, h + 0.05, 0); cap.applyMatrix4(m); cap.translate(p.x, p.y, p.z); bb.s.push(cap);
    /* a glowing rune cross carved into the back, and moss on the top */
    for (const sz of [-1, 1]) { box(bb.g, at(0, h * 0.62, sz * 0.055), 0.04, 0.24, 0.012, c.rune, lean, 0, tilt); box(bb.g, at(0, h * 0.7, sz * 0.055), 0.16, 0.04, 0.012, c.rune, lean, 0, tilt); }
    box(bb.s, at((r() - 0.5) * 0.1, h + 0.2, 0), 0.24, 0.05, 0.13, c.moss, lean, 0, tilt);
  });
  // grave candles on the shoulder bar
  const sb = R.at(shoulders);
  for (const x of [-0.65, -0.42, 0.45, 0.66]) { const hgt = 0.16 + r() * 0.14; box(sb.s, V(x, 0.1 + hgt / 2, -0.02), 0.07, hgt, 0.07, c.wax); ball(sb.g, V(x, 0.14 + hgt, -0.02), 0.04, c.flame, 0, 0.8, 1.6, 0.8); }
  // antlers of mossy bone + green soul-eyes in the sockets
  const hb = R.at(head);
  for (const sd of [-1, 1]) {
    const a = V(sd * 0.34, 0.84, -0.12), d = V(sd * 0.55, 1, -0.45).normalize(), L = 1.25;
    bentSpike(hb.s, hb.g, a, d, L, 0.1, V(sd * 0.3, 0.2, -1), 0.3, c.bone, c.bone2);
    for (const [k, td] of [[0.35, V(sd * 0.2, 1, 0.5)], [0.6, V(sd * 1, 0.7, 0.1)], [0.8, V(-sd * 0.2, 1, -0.2)]]) bentSpike(hb.s, hb.g, a.clone().addScaledVector(d, L * k).add(V(0, 0, -L * 0.3 * k * k)), td, 0.42 * (1.1 - k * 0.4), 0.05, V(0, 1, 0), 0.25, c.bone, c.bone2);
    box(hb.s, a.clone().addScaledVector(d, 0.3), 0.2, 0.07, 0.18, c.moss2);
    eyePatch(hb, S2, V(sd * 0.25, 0.42, 0.525), V(0, 0, 1), V(0, 1, 0), 0.27, 0.21, 11, 0.032, r, 1.4);
  }
  // long hooked bone talons on every finger tip
  for (const hnd of bothHands(model)) for (const f of kids(hnd)) {
    const fb = R.at(f), tipX = f.position.x * 0.75 || 0;
    if (Math.abs(f.position.z) < 0.2) { bentSpike(fb.s, fb.g, V(-Math.sign(hnd.position.x || 1) * 0.16, -0.03, 0.26), V(0, -0.2, 1), 0.3, 0.05, V(0, -1, 0), 0.8, c.bone, c.bone2, null); continue; }
    bentSpike(fb.s, fb.g, V(tipX, -0.06, 0.56), V(0, 0.1, 1), 0.5, 0.06, V(0, -1, 0), 0.85, c.bone, c.bone2, null);
  }
  R.finish();
});

// ════════ 🟥 Crimson Hush → "Three Faces": two more cracked red masks open on the sides of its head (watching every
// way), a split glows down the middle of the main mask, a fan of black brush-stroke quills spreads behind it like a dark
// halo with red-hot tips, and its long fingers end in red-tipped hooks ════════
EVO_FORMS_C.crimsonHush = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:crimsonHush'));
  const c = pal({ red: '#8a1414', red2: '#a82a24', dark: '#000000', crack: '#ff3a2a', ink: '#07070a', ink2: '#1c1c24', tip: '#ff2a2a', pupil: '#ffffff' });
  const hb = R.at(head);
  // the split down the main mask
  crackLine(hb.g, V(0.005, 0.34, 0.256), V(0, -1, 0), V(1, 0, 0), 9, 0.085, 0.012, c.crack, r);
  crackLine(hb.g, V(0.1, -0.12, 0.256), V(1, -0.6, 0), V(0, 1, 0), 3, 0.06, 0.01, c.crack, r);
  crackLine(hb.g, V(-0.06, 0.2, 0.256), V(-1, 0.4, 0), V(0, 1, 0), 3, 0.06, 0.01, c.crack, r);
  // two side masks
  for (const sd of [-1, 1]) {
    const m = new T.Matrix4().makeRotationY(sd * 1.15).setPosition(sd * 0.38, -0.06, 0.04), at = (x, y, z) => V(x, y, z).applyMatrix4(m);
    const g = EVO_KIT.paint(new T.BoxGeometry(0.36, 0.5, 0.05), (tc, x, y) => tc.copy(c.red).lerp(c.red2, (y + 0.25) * 0.8)); g.applyMatrix4(m); hb.s.push(g);
    for (const ex of [-0.08, 0.08]) { box(hb.s, at(ex, 0.06, 0.03), 0.1, 0.09, 0.02, c.dark, 0, sd * 1.15, 0); box(hb.g, at(ex, 0.06, 0.042), 0.022, 0.022, 0.01, c.pupil, 0, sd * 1.15, 0); }
    box(hb.s, at(0, -0.14, 0.03), 0.12, 0.012, 0.02, C('#2a0202'), 0, sd * 1.15, 0);
    let p = at(sd * 0.05, 0.25, 0.03); for (let i = 0; i < 5; i++) { const q = at(sd * 0.05 + (r() - 0.5) * 0.08, 0.25 - (i + 1) * 0.09, 0.03); EVO_KIT.seg(hb.g, p, q, 0.009, 0.009, c.crack, c.crack, 3); p = q; }
  }
  // the dark halo of quills behind the head
  for (let k = 0; k < 15; k++) {
    const a = -1.45 + (k / 14) * 2.9, d = V(Math.sin(a), Math.cos(a) * 1.1, -0.35), len = 0.75 + (k % 3 === 1 ? 0.35 : 0) + Math.cos(a) * 0.25;
    spike(hb.s, hb.g, V(Math.sin(a) * 0.16, 0.12 + Math.cos(a) * 0.2, -0.12), d, len, 0.05, c.ink, c.ink2, c.tip);
  }
  // red-tipped hooks on its long fingers
  for (const hnd of bothHands(model)) for (const f of kids(hnd)) { const f2 = kids(f)[0]; if (!f2) continue; const fb = R.at(f2); bentSpike(fb.s, fb.g, V(0, -0.22, 0), V(0, -1, 0.2), 0.22, 0.02, V(0, 0, 1), 0.9, c.ink, c.red, null); }
  R.finish();
});

// ════════ 😁 The Tall Grin → "Endless Grin": the grin keeps going round the sides of its head, a second upside-down grin
// opens on its forehead, a crown of needle spikes, a long vertical grin splits its chest, and black smoke trails hang
// from its arms ════════
EVO_FORMS_C.tallGrin = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, chest = up(head, 2), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:tallGrin'));
  const c = pal({ white: '#f4f6ff', gap: '#000000', sh: '#050507', sh2: '#16161c', mist: '#1a1a22' });
  const hb = R.at(head);
  const tooth = (b, p, n, along, out, s = 1) => { /* one top + bottom tooth pair centred on p, on a face with normal n */
    const up2 = V(0, 1, 0); box(b.g, p.clone().addScaledVector(up2, 0.04 * s), along.x ? 0.03 * s : 0.02, 0.07 * s, along.z ? 0.03 * s : 0.02, c.white); box(b.g, p.clone().addScaledVector(up2, -0.04 * s), along.x ? 0.03 * s : 0.02, 0.07 * s, along.z ? 0.03 * s : 0.02, c.white);
    box(b.s, p.clone().addScaledVector(n, 0.003), along.x ? 0.034 * s : 0.024, 0.012 * s, along.z ? 0.034 * s : 0.024, c.gap); void out;
  };
  // the grin wraps round onto both sides, rising toward the back
  for (const sd of [-1, 1]) for (let k = 0; k < 7; k++) { const z = 0.17 - k * 0.055, y = 0.29 + k * 0.035; tooth(hb, V(sd * 0.255, y, z), V(sd, 0, 0), V(0, 0, 1)); }
  // a second grin, upside down, on the forehead
  for (let k = 0; k < 9; k++) { const f = k / 8 - 0.5, x = f * 0.36, y = 0.6 - f * f * 0.3; tooth(hb, V(x, y, 0.205), V(0, 0, 1), V(1, 0, 0), 0, 0.75); }
  // crown of needle spikes
  for (let k = 0; k < 7; k++) { const x = -0.21 + k * 0.07, l = 0.45 + (1 - Math.abs(k - 3) / 3) * 0.5; spike(hb.s, hb.g, V(x, 0.66, -0.04 + (k % 2) * 0.06), V(x * 1.2, 1, -0.15), l, 0.03, c.sh, c.sh2, c.white); }
  // a vertical grin down the chest
  const cb = R.at(chest);
  box(cb.s, V(0, 0.3, 0.103), 0.06, 0.5, 0.01, c.gap);
  for (let k = 0; k < 9; k++) { const y = 0.08 + k * 0.055, w = 0.06 + Math.sin((k / 8) * Math.PI) * 0.05; for (const sd of [-1, 1]) box(cb.g, V(sd * (0.03 + w / 2 - 0.02), y, 0.106), w, 0.026, 0.012, c.white); }
  // black smoke trailing from the forearms
  for (const hnd of bothHands(model)) { const fore = hnd.parent, fb = R.at(fore); for (let k = 0; k < 3; k++) tendril(fb.s, V((k - 1) * 0.03, -0.35 - k * 0.3, -0.04), V(0, -1, -0.5), 0.6, 0.035, c.sh2, c.mist, 0.12, V(1, 0, 0), k * 2); }
  R.finish();
});

// ───────── 🎬 cartoon kit (1930s rubber-hose style: black ink, cream, pie-cut eyes, glossy cartoon spikes) ─────────
const TOON = () => pal({ ink: '#15110e', ink2: '#2a221c', cream: '#f2ead6', white: '#faf6ea', red: '#9a3a30', brass: '#c8a050', brass2: '#7a5a20', shine: '#fff6d8' });
// a pie-cut eye on a face (normal n, up u): a black oval with a glowing cream wedge cut out of it
function toonEye(b, p, n, u, w, h, k, sclera = false) {
  const x = u.clone().cross(n).normalize(), y = u.clone().normalize(), nn = n.clone().normalize();
  const m = new T.Matrix4().makeBasis(x, y, nn).setPosition(p);
  if (sclera) { const sg = EVO_KIT.paint(new T.CylinderGeometry(0.5, 0.5, 1, 10), (tc) => tc.copy(k.cream)); sg.rotateX(Math.PI / 2); sg.scale(w * 1.45, h * 1.3, 0.016); sg.translate(0, 0, -0.006); sg.applyMatrix4(m); b.s.push(sg); }
  const g = EVO_KIT.paint(new T.CylinderGeometry(0.5, 0.5, 1, 10), (tc) => tc.copy(k.ink)); g.rotateX(Math.PI / 2); g.scale(w, h, 0.02); g.applyMatrix4(m); b.s.push(g);
  const wg = EVO_KIT.paint(new T.BoxGeometry(w * 0.34, h * 0.12, 0.012), (tc) => tc.copy(k.shine)); wg.rotateZ(0.6); wg.translate(w * 0.18, h * 0.22, 0.012); wg.applyMatrix4(m); b.g.push(wg);
}
// glossy black cartoon claws (curved cones) coming out of a glove: n claws spread along `side`, pointing `dir`
function toonClaws(b, k, at, side, dir, n, len, r, spread, curlDir) {
  for (let i = 0; i < n; i++) { const p = at.clone().addScaledVector(side, (i - (n - 1) / 2) * spread); bentSpike(b.s, b.g, p, dir, len * (i === (n - 1) / 2 ? 1.15 : 1), r, curlDir, 0.6, k.ink, k.ink2, null); }
}
// a flat triangle of paper (thin extruded), points a b c in the pivot plane z0
function paperTri(out, a, bb, c2, col, th = 0.012, z0 = 0) {
  const sh = new T.Shape([new T.Vector2(a[0], a[1]), new T.Vector2(bb[0], bb[1]), new T.Vector2(c2[0], c2[1])]);
  const g = EVO_KIT.paint(new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }), (tc) => tc.copy(col)); g.translate(0, 0, z0 - th / 2); out.push(g);
}

// ════════ 🐴 Clip-Clop Cornelius → "Devil Mule": cartoon devil horns poke up through its boater, pie-cut eyes open all
// the way up its stretchy neck, a row of big square cartoon teeth, an arrow-tipped devil tail, and black cartoon claws
// curl out of its glove-hooves ════════
EVO_FORMS_C.clipClop = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = up(head, 7), k = TOON();
  const hb = R.at(head);
  for (const sd of [-1, 1]) bentSpike(hb.s, hb.g, V(sd * 0.13, 0.4, -0.02), V(sd * 0.5, 1, 0.1), 0.42, 0.075, V(sd * 0.3, 0, 1), 0.55, k.ink, k.red, null);
  // big square cartoon teeth hanging from the muzzle + more on the jaw
  for (let i = 0; i < 6; i++) box(hb.s, V(-0.125 + i * 0.05, -0.17 - (i % 2) * 0.02, 0.66), 0.042, 0.1 + (i % 2) * 0.04, 0.035, i % 2 ? k.cream : k.white);
  const jaw = kids(head).find((g) => g.position.z > 0.15 && g.position.y < 0);
  if (jaw) { const jb = R.at(jaw); for (let i = 0; i < 7; i++) box(jb.s, V(-0.12 + i * 0.04, 0.06, 0.4 - Math.abs(i - 3) * 0.01), 0.032, 0.08, 0.03, k.white); }
  // pie-cut eyes up the neck (alternating sides), each link carries its own
  let L = head.parent, i = 0;
  while (L && L !== body && i < 5) {
    const lb = R.at(L), sd = i % 2 ? 1 : -1;
    toonEye(lb, V(sd * 0.07, 0.13, 0.142), V(sd * 0.35, 0, 1), V(0, 1, 0), 0.09, 0.13, k, true);
    if (i % 2 === 0) toonEye(lb, V(-sd * 0.142, 0.12, 0.03), V(-sd, 0, 0.2), V(0, 1, 0), 0.08, 0.11, k, true);
    L = L.parent; i++;
  }
  // devil tail arrowhead + glove claws
  const tail = kids(body).find((g) => g.position.z < -0.5), tuft = kids(tail)[0];
  if (tuft) { const tb = R.at(tuft); box(tb.s, V(0, -0.36, -0.02), 0.2, 0.2, 0.04, k.ink, 0, 0, Math.PI / 4); box(tb.s, V(0, -0.3, -0.02), 0.12, 0.12, 0.05, k.red, 0, 0, Math.PI / 4); }
  for (const a of kids(body).filter((g) => Math.abs(g.position.y + 0.22) < 0.02)) {
    const c = kids(kids(a)[0] || {})[0]; if (!c) continue;
    toonClaws(R.at(c), k, V(0, -0.1, 0.2), V(1, 0, 0), V(0, -0.5, 1), 3, 0.16, 0.03, 0.07, V(0, -1, 0));
  }
  R.finish();
});

// ════════ 🎟️ Mister Matinee → "Final Reel": a third pie-cut eye opens on its forehead, its cap grows into a tall marquee
// hat ringed with glowing bulbs, black film strips curl out of its back like tentacles, big square buck teeth, and black
// cartoon claws poke out of the white gloves ════════
EVO_FORMS_C.matinee = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = up(head, 2), k = TOON(), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:matinee'));
  const c = pal({ capRed: '#9a3a30', capRed2: '#6a2018', bulb: '#ffe08a', film: '#15110e', sprocket: '#d8ccb0', frame: '#6a5a44' });
  const hb = R.at(head);
  toonEye(hb, V(0, 0.75, 0.42), V(0, 0, 1), V(0, 1, 0), 0.13, 0.18, k, true);
  for (let i = 0; i < 5; i++) box(hb.s, V(-0.1 + i * 0.05, 0.3, 0.43), 0.042, 0.09 + (i % 2) * 0.03, 0.03, k.white); /* square buck teeth below the painted grin */
  const capP = kids(head)[0];
  if (capP) {
    const cb = R.at(capP);
    boxFade(cb.s, V(0, 0.42, 0), 0.36, 0.5, 0.36, c.capRed, c.capRed2);
    box(cb.s, V(0, 0.69, 0), 0.44, 0.05, 0.44, k.brass);
    box(cb.s, V(0, 0.2, 0), 0.46, 0.05, 0.46, k.brass);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, p = V(Math.sin(a) * 0.19, 0.3 + (i % 2) * 0.24, Math.cos(a) * 0.19); ball(cb.g, p, 0.03, c.bulb); }
    for (const sd of [-1, 1]) spike(cb.s, cb.g, V(sd * 0.14, 0.72, 0), V(sd * 0.4, 1, 0), 0.22, 0.04, k.brass2, k.brass, c.bulb);
  }
  // film strips curling out of its back
  const tb = R.at(torso);
  for (const [x, a0, len, y0] of [[-0.2, -1.0, 1.5, 0.55], [0.2, 1.0, 1.6, 0.55], [-0.12, -0.5, 1.2, 0.25], [0.12, 0.55, 1.3, 0.3]]) {
    let p = V(x, y0, -0.2), ang = -0.4; const N = 10, step = len / N;
    for (let s = 0; s < N; s++) {
      ang += 0.28;
      const d = V(Math.sin(a0) * 0.9, Math.sin(ang) * 0.9, -Math.cos(ang) * 0.6).normalize(), q = p.clone().addScaledVector(d, step);
      const mid = p.clone().add(q).multiplyScalar(0.5), seg = EVO_KIT.paint(new T.BoxGeometry(0.16, step * 1.04, 0.012), (tc) => tc.copy(c.film));
      seg.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); seg.translate(mid.x, mid.y, mid.z); tb.s.push(seg);
      for (const sd of [-1, 1]) { const hole = EVO_KIT.paint(new T.BoxGeometry(0.025, 0.03, 0.016), (tc) => tc.copy(c.sprocket)); hole.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); hole.translate(mid.x + sd * 0.062, mid.y, mid.z); tb.s.push(hole); }
      if (s % 2) { const fr = EVO_KIT.paint(new T.BoxGeometry(0.08, step * 0.7, 0.016), (tc) => tc.copy(c.bulb).multiplyScalar(0.55 + r() * 0.2)); fr.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); fr.translate(mid.x, mid.y, mid.z); tb.g.push(fr); }
      p = q;
    }
  }
  // claws out of the gloves
  for (const a of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 0.38) < 0.02)) {
    const hnd = kids(kids(a)[0] || {})[0]; if (!hnd) continue;
    toonClaws(R.at(hnd), k, V(0, -0.2, 0.06), V(1, 0, 0), V(0, -1, 0.35), 3, 0.17, 0.028, 0.07, V(0, 0, 1));
  }
  R.finish();
});

// ════════ 📄 Paperthin Pete → "Torn Pages": layers of old torn paper fan out behind it like jagged spikes, folded
// paper horns on its cap, black ink slashes scrawled across its face with extra slit-eyes, cut-paper fangs under the grin,
// and paper-blade claws on the gloves. Still paper-thin (edge-on it nearly vanishes) ════════
EVO_FORMS_C.paperPete = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = up(head, 2), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:paperPete'));
  const c = pal({ old: '#cbb88a', old2: '#a8925e', burnt: '#5a4630', ink: '#15110e', slit: '#ff4a2a', paper: '#e8dcb8', fang: '#f8f2e2' });
  const hb = R.at(head), tb = R.at(torso);
  // jagged torn layers behind the head and the body (two layers, older paper behind)
  for (const [b, cx, cy, rx, ry, n] of [[hb, 0, 0.36, 0.5, 0.52, 15], [tb, 0, 0.36, 0.42, 0.45, 13]]) for (const [z, col, sc] of [[-0.03, c.old, 1], [-0.05, c.old2, 1.18]]) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, L = sc * (1.15 + r() * 0.35);
      paperTri(b.s, [cx + Math.sin(a0) * rx * 0.78, cy + Math.cos(a0) * ry * 0.78], [cx + Math.sin(a1) * rx * 0.78, cy + Math.cos(a1) * ry * 0.78], [cx + Math.sin(am) * rx * L, cy + Math.cos(am) * ry * L], col, 0.01, z);
    }
  }
  // folded paper horns on the cap
  for (const sd of [-1, 1]) { paperTri(hb.s, [sd * 0.14, 0.7], [sd * 0.3, 0.66], [sd * 0.4, 1.12], c.paper, 0.012, 0.012); paperTri(hb.s, [sd * 0.2, 0.69], [sd * 0.3, 0.67], [sd * 0.39, 1.06], c.burnt, 0.012, 0.022); }
  // ink slashes across the face + small glowing slit eyes scrawled round the big ones
  for (const [x, y, a, l] of [[-0.1, 0.27, 0.8, 0.26], [0.1, 0.26, -0.7, 0.24], [0.22, 0.12, 0.3, 0.14], [-0.24, 0.1, -0.4, 0.14]]) box(hb.s, V(x, y, 0.024), l, 0.02, 0.006, c.ink, 0, 0, a);
  for (const [x, y, a] of [[-0.25, 0.36, 0.3], [0.25, 0.38, -0.3], [0, 0.47, 0], [-0.3, 0.2, 0.5], [0.3, 0.22, -0.5]]) { box(hb.s, V(x, y, 0.022), 0.1, 0.035, 0.006, c.ink, 0, 0, a); box(hb.g, V(x, y, 0.027), 0.075, 0.012, 0.004, c.slit, 0, 0, a); }
  // cut-paper fangs under the grin
  for (let i = 0; i < 7; i++) { const x = -0.2 + i * 0.066, l = 0.08 + (i % 2 ? 0 : 0.05); paperTri(hb.s, [x - 0.025, 0.03], [x + 0.025, 0.03], [x, 0.03 - l], c.fang, 0.006, 0.026); }
  // paper-blade claws on the gloves
  for (const a of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 0.3) < 0.02)) {
    const b = kids(a)[0]; if (!b) continue;
    const bb = R.at(b);
    for (const x of [-0.09, -0.02, 0.05, 0.11]) paperTri(bb.s, [x - 0.025, -0.4], [x + 0.025, -0.4], [x * 1.5 + 0.04, -0.64], c.paper, 0.01, 0.014);
    for (const x of [-0.09, -0.02, 0.05, 0.11]) paperTri(bb.s, [x * 1.4 + 0.02, -0.56], [x * 1.5 + 0.06, -0.6], [x * 1.5 + 0.04, -0.64], c.ink, 0.01, 0.022);
  }
  R.finish();
});

// ════════ 🖋️ Blotto the Inkpot → "Overflow": ink boils over the lip and runs down every side in fat drips, wobbly ink
// tendrils rise out of the bottle, a fan of quills, cartoon pie-eyes open on its sides, square teeth in the mouth flap,
// and inky claws on the gloves ════════
EVO_FORMS_C.inkpot = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = head.parent, k = TOON(), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:inkpot'));
  const c = pal({ ink: '#0c0e24', ink2: '#1a1e4a', gloss: '#a8b8ff', quill: '#e8e0d0', quill2: '#5a4a8a' });
  const b = R.at(body);
  // boiling over the lip: a ring of blobs
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ball(b.s, V(Math.sin(a) * 0.24, 1.2 + r() * 0.05, Math.cos(a) * 0.24), 0.07 + r() * 0.04, c.ink, 1); }
  for (let i = 0; i < 4; i++) ball(b.g, V((r() - 0.5) * 0.3, 1.27, (r() - 0.5) * 0.3), 0.025, c.gloss);
  // fat drips down every side (never over the label face)
  for (const [x, z, nx, nz, l] of [[-0.3, 0.43, 0, 1, 0.3], [0.32, 0.43, 0, 1, 0.22], [-0.43, -0.1, -1, 0, 0.55], [-0.43, 0.25, -1, 0, 0.35], [0.43, 0.15, 1, 0, 0.6], [0.43, -0.28, 1, 0, 0.4], [-0.2, -0.43, 0, -1, 0.65], [0.15, -0.43, 0, -1, 0.45]]) {
    const xx = x * 1.02, zz = z * 1.02, y0 = 0.88;
    box(b.s, V(xx, y0 - l / 2, zz), nx ? 0.03 : 0.09, l, nz ? 0.03 : 0.09, c.ink);
    ball(b.s, V(xx + nx * 0.02, y0 - l, zz + nz * 0.02), 0.07, c.ink, 1, 1, 1.25, 1);
    ball(b.g, V(xx + nx * 0.06, y0 - l + 0.02, zz + nz * 0.06), 0.015, c.gloss);
  }
  // ink tendrils rising from the mouth of the bottle, curling
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; tendril(b.s, V(Math.sin(a) * 0.1, 1.22, Math.cos(a) * 0.1), V(Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5), 0.75, 0.06, c.ink, c.ink2, 0.12, V(Math.cos(a), 0, -Math.sin(a)), i * 1.3, 7); }
  // a fan of quills
  for (const [x, z, rz] of [[0.12, -0.08, -0.6], [0.02, 0.1, 0.1]]) { spike(b.s, b.g, V(x, 1.15, z), V(Math.sin(rz), 1, 0.2), 0.95, 0.018, c.quill, c.quill); box(b.s, V(x + Math.sin(rz) * 0.55, 1.15 + 0.6, z + 0.1), 0.2, 0.6, 0.01, c.quill2, 0, 0, -rz * 0.8); }
  // pie-eyes on both sides of the bottle
  for (const sd of [-1, 1]) for (const [y, zz, s2] of [[0.6, 0.12, 1], [0.38, -0.12, 0.8]]) toonEye(b, V(sd * 0.44, y, zz), V(sd, 0, 0), V(0, 1, 0), 0.13 * s2, 0.18 * s2, k, true);
  // square teeth in the mouth flap
  const mouth = kids(head)[0];
  if (mouth) { const mb = R.at(mouth); for (let i = 0; i < 7; i++) { box(mb.s, V(-0.24 + i * 0.08, -0.03, 0.02), 0.06, 0.08, 0.02, k.white); box(mb.s, V(-0.2 + i * 0.07, -0.24, 0.02), 0.05, 0.06, 0.02, k.cream); } }
  // inky claws on the gloves
  for (const a of kids(body).filter((g) => Math.abs(Math.abs(g.position.x) - 0.46) < 0.02)) { const hnd = kids(kids(a)[0] || {})[0]; if (hnd) toonClaws(R.at(hnd), k, V(0, -0.13, 0.08), V(1, 0, 0), V(0, -1, 0.4), 3, 0.15, 0.026, 0.065, V(0, 0, 1)); }
  R.finish();
});

// ════════ 🎈 Twistle the Wind-Up → "Overwound": brass clockwork gears burst out of its sides, a jack-in-the-box spring
// pops out of its head with a little grinning box on top, its wind-up key grows spikes, the music box lid is open
// showing a glowing comb, and black cartoon claws poke from the gloves ════════
EVO_FORMS_C.twistle = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = up(head, 2), k = TOON();
  const c = pal({ gear: '#c8a050', gear2: '#8a6a28', glowG: '#ffd27a', spring: '#a8a8b0', boxR: '#c04a4a', boxY: '#e8c050' });
  const tb = R.at(torso);
  for (const [x, y, z, rad] of [[0.3, 0.75, 0.05, 0.16], [0.29, 0.52, -0.1, 0.1], [-0.3, 0.7, -0.05, 0.13], [-0.26, 0.3, 0.06, 0.09]]) {
    const sd = Math.sign(x); sawDisc(tb, V(x, y, z), rad, 0.04, 10, c.gear2, c.gear, 'x');
    box(tb.g, V(x + sd * 0.025, y, z), 0.01, rad * 0.5, rad * 0.5, c.glowG);
  }
  // the music box lid flips open: glowing comb inside
  box(tb.s, V(0, 0.84, 0.3), 0.3, 0.02, 0.12, C('#8a8a92'), -1.1, 0, 0);
  for (let i = 0; i < 7; i++) box(tb.g, V(-0.11 + i * 0.037, 0.75, 0.325), 0.018, 0.1 - Math.abs(i - 3) * 0.012, 0.01, c.glowG);
  // the key grows spikes round its bow
  const key = kids(torso).find((g) => g.position.z < -0.2);
  if (key) { const kb = R.at(key); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; spike(kb.s, kb.g, V(Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.2), V(Math.cos(a), Math.sin(a), 0), 0.18, 0.035, c.gear2, c.gear, null); } }
  // jack-in-the-box spring out of the head with a grinning box on top
  const hb = R.at(head);
  for (let i = 0; i < 6; i++) torus(hb.s, V(-0.12, 0.72 + i * 0.07, -0.02), 0.09 - i * 0.004, 0.014, c.spring, Math.PI / 2, 0, 0, 10);
  box(hb.s, V(-0.12, 1.22, -0.02), 0.2, 0.2, 0.2, c.boxR); box(hb.s, V(-0.12, 1.33, -0.02), 0.22, 0.03, 0.22, c.boxY);
  for (let i = 0; i < 4; i++) box(hb.s, V(-0.18 + i * 0.04, 1.17, 0.085), 0.03, 0.04, 0.01, k.white);
  toonEye(hb, V(-0.165, 1.26, 0.085), V(0, 0, 1), V(0, 1, 0), 0.06, 0.08, k); toonEye(hb, V(-0.075, 1.26, 0.085), V(0, 0, 1), V(0, 1, 0), 0.06, 0.08, k);
  // claws
  for (const a of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 0.36) < 0.02)) { const hnd = kids(kids(a)[0] || {})[0]; if (hnd) toonClaws(R.at(hnd), k, V(0, -0.12, 0.08), V(1, 0, 0), V(0, -1, 0.4), 3, 0.15, 0.026, 0.065, V(0, 0, 1)); }
  R.finish();
});

// ════════ 🧟 Rotwalker → "Fungal Host": glowing toxic mushrooms sprout from its head and shoulders, shelf fungus grows
// up its back, spores glow on its rags, bone spurs poke from its reaching arms and its fingers end in long rotten hooks ════════
EVO_FORMS_C.rotwalker = mk((model, S, glowMat, added, clawGroups) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:rotwalker'));
  const c = pal({ stem: '#c8c8a0', cap: '#3a4a1a', cap2: '#6a8a2a', gill: '#b8ff4a', shelf: '#5a4a2a', shelf2: '#8a7a4a', spore: '#d0ff6a', bone: '#d8d0b0', moss: '#3a5a1a' });
  const S2 = { ...S, claw0: C('#3a3020'), claw1: C('#8a8060'), clawTip: C('#c8ff7a') };
  const shroom = (b, p, d, h, rad) => {
    const top = p.clone().addScaledVector(d.clone().normalize(), h);
    EVO_KIT.seg(b.s, p, top, rad * 0.22, rad * 0.16, c.stem, c.stem, 5);
    const cap = EVO_KIT.paint(new T.CylinderGeometry(rad * 0.35, rad, rad * 0.45, 7), (tc, x, y) => tc.copy(c.cap).lerp(c.cap2, y / (rad * 0.45) + 0.5));
    cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); cap.translate(top.x, top.y, top.z); b.s.push(cap);
    const gill = EVO_KIT.paint(new T.CylinderGeometry(rad * 0.95, rad * 0.95, rad * 0.06, 7), (tc) => tc.copy(c.gill));
    const gp = top.clone().addScaledVector(d.clone().normalize(), -rad * 0.24); gill.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); gill.translate(gp.x, gp.y, gp.z); b.g.push(gill);
  };
  const hb = R.at(head);
  shroom(hb, V(-0.12, 0.42, -0.04), V(-0.3, 1, -0.1), 0.18, 0.16); shroom(hb, V(0.1, 0.42, 0.08), V(0.4, 1, 0.2), 0.12, 0.1); shroom(hb, V(0.2, 0.3, -0.1), V(1, 0.5, -0.3), 0.1, 0.08);
  for (let i = 0; i < 7; i++) ball(hb.g, V((r() - 0.5) * 0.4, 0.05 + r() * 0.3, 0.213), 0.012 + r() * 0.012, c.spore);
  box(hb.s, V(-0.05, 0.43, -0.02), 0.3, 0.03, 0.3, c.moss);
  const tb = R.at(torso);
  for (const sd of [-1, 1]) { shroom(tb, V(sd * 0.2, 0.68, -0.02), V(sd * 0.5, 1, -0.3), 0.14, 0.13); shroom(tb, V(sd * 0.27, 0.6, 0.05), V(sd, 0.6, 0.2), 0.08, 0.08); }
  // shelf fungus up the back (half discs)
  for (let k = 0; k < 5; k++) {
    const y = 0.12 + k * 0.13, x = (k % 2 ? 1 : -1) * (0.08 + r() * 0.08), rad = 0.1 + r() * 0.05;
    const g = EVO_KIT.paint(new T.CylinderGeometry(rad, rad, 0.035, 8, 1, false, Math.PI / 2, Math.PI), (tc, xx, yy, zz) => tc.copy(c.shelf).lerp(c.shelf2, Math.hypot(xx, zz) / rad)); g.translate(x, y, -0.14); tb.s.push(g);
    box(tb.g, V(x, y - 0.02, -0.14 - rad * 0.85), rad * 1.4, 0.012, 0.012, c.gill);
  }
  for (let i = 0; i < 10; i++) ball(tb.g, V((r() - 0.5) * 0.48, 0.05 + r() * 0.6, 0.145), 0.014, c.spore);
  // arms: bone spurs + rotten hooked claws
  for (const arm of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 0.33) < 0.02)) {
    const ab = R.at(arm), sd = Math.sign(arm.position.x);
    for (let k = 0; k < 3; k++) spike(ab.s, ab.g, V(sd * 0.07, -0.2 - k * 0.15, 0.03), V(sd, 0.2, 0.5), 0.14, 0.03, c.bone, c.bone);
    clawOn(R, arm, S2, V(0, -0.6, 0), V(0, -1, 0), V(0, 0, 1), 0.3, clawGroups, added, glowMat);
  }
  R.finish();
});

// ════════ 🏹 Bonebow → "Bone Ballista": a cold blue soul-fire burns inside its ribcage, curled ram horns and a jagged
// jaw on the skull, a quiver of glowing arrows on its back, spikes down the spine, and its bow becomes a huge
// double-curved bone bow with barbs and a glowing string + nocked arrow ════════
EVO_FORMS_C.bonebow = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:bonebow'));
  const c = pal({ bone: '#d8d4c8', bone2: '#a8a294', dark: '#3a3630', soul: '#6ac8ff', soul2: '#c8f0ff', wood: '#4a3a2a' });
  const S2 = { ...S, eyes: [C('#6ac8ff'), C('#a8e8ff'), C('#4a9aff')], socket: C('#04060a') };
  const tb = R.at(torso);
  ball(tb.g, V(0, 0.46, 0), 0.1, c.soul, 1); ball(tb.g, V(0, 0.46, 0), 0.06, c.soul2, 1);
  for (let k = 0; k < 4; k++) spike(tb.g, tb.g, V((k - 1.5) * 0.05, 0.5, 0), V((k - 1.5) * 0.3, 1, 0), 0.16, 0.025, c.soul, c.soul2);
  for (let k = 0; k < 6; k++) spike(tb.s, tb.g, V(0, 0.1 + k * 0.1, -0.04), V(0, 0.3, -1), 0.12 + (k % 2) * 0.06, 0.022, c.bone2, c.bone, k % 2 ? c.soul : null);
  // quiver + glowing arrows
  box(tb.s, V(0.08, 0.42, -0.15), 0.13, 0.46, 0.13, c.wood, 0, 0, -0.35);
  for (let k = 0; k < 5; k++) { const p = V(0.18 + (k - 2) * 0.02, 0.68, -0.15 + (k % 2) * 0.03); EVO_KIT.seg(tb.s, p.clone().add(V(-0.06, -0.1, 0)), p, 0.008, 0.008, c.bone2, c.bone2, 3); spike(tb.g, tb.g, p, V(0.35, 1, 0), 0.06, 0.018, c.soul, c.soul2); }
  // skull: ram horns + jagged jaw teeth + extra cold eyes
  const hb = R.at(head);
  for (const sd of [-1, 1]) {
    const pts = [], rad = [], cs = []; for (let i = 0; i <= 8; i++) { const a = i * 0.62; pts.push(V(sd * (0.17 + 0.03 * i), 0.3 + Math.sin(a) * 0.1 * (1 + i * 0.06), -0.02 - Math.cos(a) * 0.1 * (1 + i * 0.06) + 0.06)); rad.push(0.05 * (1 - i / 9) + 0.006); cs.push(c.bone2.clone().lerp(c.bone, i / 8)); }
    EVO_KIT.tube(hb.s, pts, rad, cs, 5);
  }
  for (let i = 0; i < 6; i++) spike(hb.s, hb.g, V(-0.12 + i * 0.048, 0.04, 0.185), V(0, -1, 0.15), 0.07 + (i % 2) * 0.03, 0.014, c.bone2, c.bone);
  for (const [x, y] of [[-0.13, 0.28], [0.13, 0.28], [0, 0.3], [-0.14, 0.13], [0.14, 0.13]]) EVO_KIT.eyeAt(hb.s, hb.g, S2, V(x, y, 0.183), V(0, 0, 1), 0.02, r);
  // the great bow
  const armL = kids(torso).find((g) => g.position.x < -0.2), bow = kids(armL)[0];
  if (bow) {
    const bb = R.at(bow);
    for (const sd of [-1, 1]) {
      const pts = [V(0, sd * 0.33, 0.06 - 0.11), V(0, sd * 0.5, 0.02), V(0, sd * 0.66, 0.06), V(0, sd * 0.76, 0.16)];
      EVO_KIT.tube(bb.s, pts, [0.03, 0.028, 0.022, 0.006], [c.bone2, c.bone, c.bone, c.bone], 4);
      for (const k of [0.45, 0.62]) spike(bb.s, bb.g, V(0, sd * k, 0.04), V(0, sd * 0.4, 1), 0.1, 0.018, c.bone2, c.bone, c.soul);
      EVO_KIT.seg(bb.g, V(0, sd * 0.76, 0.16), V(0, 0, -0.08), 0.005, 0.005, c.soul, c.soul2, 3);
    }
    EVO_KIT.seg(bb.s, V(0, 0, -0.08), V(0, 0, 0.5), 0.01, 0.01, c.bone2, c.bone2, 3);
    spike(bb.g, bb.g, V(0, 0, 0.5), V(0, 0, 1), 0.1, 0.025, c.soul, c.soul2);
  }
  R.finish();
});

// ════════ 🌳 Treeper → "Bramble Bomb": glowing seed-bombs with cracked shells grow all over its leaves, thorny brambles
// coil round the stump, a crown of thorns on top, the knot face gets glowing cracks and wooden fangs, and its root legs
// spread into hooked root-talons ════════
EVO_FORMS_C.treeper = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = head.parent, bush = kids(body).find((g) => g !== head), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:treeper'));
  const c = pal({ pod: '#3a2a1a', pod2: '#5a3a1a', fuse: '#ff8a2a', fuse2: '#ffd04a', vine: '#2a1a24', thorn: '#5a4a3a', bark: '#3a2a1a', wood: '#c8b080', crack: '#ff7a2a' });
  if (bush) {
    const bb = R.at(bush);
    for (const [x, y, z] of [[0.45, 0.05, 0.2], [-0.45, -0.05, -0.15], [0.2, 0.1, 0.45], [-0.25, -0.08, 0.45], [0.1, 0.05, -0.45], [0.22, 0.53, 0.12], [-0.17, 0.53, -0.16], [-0.45, 0.12, 0.25]]) {
      const p = V(x, y, z), n = Math.abs(x) > 0.4 ? V(Math.sign(x), 0, 0) : Math.abs(z) > 0.4 ? V(0, 0, Math.sign(z)) : V(0, 1, 0);
      const q = p.clone().addScaledVector(n, 0.05);
      ball(bb.g, q, 0.1, c.fuse, 1);
      for (let k = 0; k < 4; k++) box(bb.s, q, 0.22, 0.07, 0.22, k % 2 ? c.pod : c.pod2, k * 0.8, k * 1.3, 0.4 + k * 0.5); /* a cracked dark shell, glow shows between */
      EVO_KIT.seg(bb.s, q.clone().addScaledVector(n, 0.1), q.clone().addScaledVector(n, 0.2).add(V(0, 0.05, 0)), 0.014, 0.01, c.pod2, c.pod2, 3); /* a little fuse */
      ball(bb.g, q.clone().addScaledVector(n, 0.2).add(V(0, 0.06, 0)), 0.026, c.fuse2);
    }
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; spike(bb.s, bb.g, V(Math.sin(a) * 0.22, 0.48, Math.cos(a) * 0.22), V(Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4), 0.28 + (k % 2) * 0.1, 0.035, c.vine, c.thorn, c.crack); }
  }
  // brambles coiling round the stump
  const sb = R.at(body);
  for (let i = 0; i < 26; i++) {
    const a0 = i * 0.55, a1 = (i + 1) * 0.55, p0 = V(Math.sin(a0) * 0.28, 0.02 + i * 0.016, Math.cos(a0) * 0.28), p1 = V(Math.sin(a1) * 0.28, 0.02 + (i + 1) * 0.016, Math.cos(a1) * 0.28);
    EVO_KIT.seg(sb.s, p0, p1, 0.022, 0.022, c.vine, c.vine, 4);
    if (i % 2) spike(sb.s, sb.g, p0, p0.clone().setY(0).normalize().add(V(0, 0.3, 0)), 0.08, 0.014, c.thorn, c.thorn);
  }
  // glowing cracks + wooden fangs round the knot face
  const hb = R.at(head);
  for (const [a, n] of [[0.5, 3], [2.6, 3], [4.2, 2], [5.6, 3]]) crackLine(hb.g, V(Math.cos(a) * 0.14, Math.sin(a) * 0.1, 0.005), V(Math.cos(a), Math.sin(a), 0), V(0, 0, 1).cross(V(Math.cos(a), Math.sin(a), 0)), n, 0.04, 0.008, c.crack, r);
  box(hb.g, V(0, -0.08, 0.003), 0.18, 0.04, 0.01, c.crack);
  for (let i = 0; i < 5; i++) spike(hb.s, hb.g, V(-0.08 + i * 0.04, -0.06, 0.012), V(0, -1, 0.3), 0.06 + (i % 2) * 0.03, 0.012, c.wood, c.wood);
  // root talons on every leg
  for (const leg of kids(up(body, 1)).filter((g) => g !== body)) { const lb = R.at(leg); for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.9; bentSpike(lb.s, lb.g, V(0, -0.3, 0), V(Math.sin(a), -0.2, Math.cos(a)), 0.2, 0.025, V(0, -1, 0), 0.6, c.bark, c.thorn); } }
  R.finish();
});

// ════════ 🕷️ Thicket Spider → "Thornback": its back sprouts a thicket of thorns, leaves and glowing red berries, two
// huge false eye-markings stare from its abdomen, big curved fangs and 6 more eyes on its head, thorny knees, and every
// leg ends in a hooked tip ════════
EVO_FORMS_C.thicketSpider = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:thicketSpider'));
  const c = pal({ thorn: '#2a2018', thorn2: '#6a5a3a', leaf: '#2a4a1a', leaf2: '#4a7a2a', berry: '#ff2a3a', mark: '#ff3a2a', mark2: '#3a0806', fang: '#1a1410', fang2: '#d8c8a8', hook: '#ff5a3a' });
  const b = R.at(body);
  for (let i = 0; i < 22; i++) {
    const x = (r() - 0.5) * 0.5, z = -0.1 - r() * 0.62, p = V(x, 0.26, z);
    if (i % 3 === 0) { box(b.s, p.clone().add(V(0, 0.04, 0)), 0.16, 0.03, 0.1, i % 2 ? c.leaf : c.leaf2, 0.4 * (r() - 0.5), r() * 3, 0.5 * (r() - 0.5)); continue; }
    spike(b.s, b.g, p, V(x * 1.5, 1, (r() - 0.5) * 0.6), 0.15 + r() * 0.18, 0.025, c.thorn, c.thorn2, i % 4 === 1 ? c.berry : null);
  }
  for (let i = 0; i < 6; i++) ball(b.g, V((r() - 0.5) * 0.44, 0.29, -0.2 - r() * 0.5), 0.025, c.berry);
  // false eye-markings on the back of the abdomen
  for (const sd of [-1, 1]) { box(b.s, V(sd * 0.13, 0.12, -0.735), 0.16, 0.12, 0.01, c.mark2); box(b.g, V(sd * 0.13, 0.12, -0.742), 0.1, 0.07, 0.01, c.mark); box(b.s, V(sd * 0.13, 0.12, -0.748), 0.025, 0.06, 0.006, c.mark2); }
  // fangs + 6 more eyes
  const hb = R.at(head);
  for (const sd of [-1, 1]) bentSpike(hb.s, hb.g, V(sd * 0.07, -0.08, 0.14), V(sd * 0.2, -1, 0.5), 0.22, 0.035, V(-sd * 0.5, 0, -0.3), 0.8, c.fang, c.fang2, c.hook);
  for (const [x, y] of [[-0.1, 0.11], [0.1, 0.11], [-0.03, 0.12], [0.03, 0.12], [-0.155, 0.07], [0.155, 0.07]]) EVO_KIT.eyeAt(hb.s, hb.g, S, V(x, y, 0.145), V(x, 0.5, 1), 0.022, r);
  // thorny knees + hooked leg tips
  for (const hip of kids(body).filter((g) => g !== head)) {
    const knee = kids(hip)[0]; if (!knee) continue;
    const kb = R.at(knee);
    spike(kb.s, kb.g, V(0, 0.02, 0), V(0, -0.4, 1), 0.12, 0.022, c.thorn, c.thorn2); spike(kb.s, kb.g, V(0, 0.02, 0), V(0, -0.6, -1), 0.1, 0.02, c.thorn, c.thorn2);
    for (let k = 1; k < 4; k++) spike(kb.s, kb.g, V(0, k * 0.15, 0), V(1, 0.3, 0), 0.07, 0.012, c.thorn, c.thorn2);
    bentSpike(kb.s, kb.g, V(0, 0.6, 0), V(0, 1, 0), 0.16, 0.025, V(1, 0, 0), 0.7, c.thorn, c.fang2, null);
  }
  R.finish();
});

// ════════ 🦇 Hollow Bat → "Gloom Bat": wider, tattered wings with bone spars and hooked wing-claws, tall notched ears,
// a cluster of tiny violet eyes, long needle fangs and a spiky ruff ════════
EVO_FORMS_C.hollowBat = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, body = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:hollowBat'));
  const c = pal({ mem: '#1a1220', mem2: '#2e2238', bone: '#4a3a4a', claw: '#d8c8d0', vio: '#c070ff', fur: '#0e0c12' });
  const S2 = { ...S, eyes: [C('#c070ff'), C('#e0a0ff'), C('#9a50ff'), C('#ff70e0')], socket: C('#05030a') };
  for (const wing of kids(body).filter((g) => g !== head)) {
    const sd = Math.sign(wing.position.x) || 1, wb = R.at(wing);
    for (let k = 0; k < 4; k++) {
      const x0 = sd * (0.25 + k * 0.12), len = 0.22 + (k % 2) * 0.08;
      box(wb.s, V(x0, -0.003, -0.2 - len / 2 + 0.05), 0.12, 0.012, len, k % 2 ? c.mem : c.mem2);
      paperTri(wb.s, [0, 0], [0.06, 0], [0.03, -0.08], c.mem, 0.012, 0); /* (placeholder rotated below) */
      wb.s.pop();
      const tip = EVO_KIT.paint(new T.ConeGeometry(0.04, 0.12, 4), (tc) => tc.copy(c.mem)); tip.rotateX(-Math.PI / 2); tip.translate(x0, -0.003, -0.2 - len + 0.0); wb.s.push(tip);
    }
    EVO_KIT.seg(wb.s, V(sd * 0.05, 0.005, 0.1), V(sd * 0.72, 0.005, 0.02), 0.018, 0.008, c.bone, c.bone, 4); /* leading spar */
    for (const k of [0.35, 0.6]) EVO_KIT.seg(wb.s, V(sd * k, 0.005, 0.06), V(sd * (k + 0.1), 0.005, -0.42), 0.01, 0.005, c.bone, c.bone, 3);
    bentSpike(wb.s, wb.g, V(sd * 0.36, 0.01, 0.08), V(0, 0.4, 1), 0.1, 0.018, V(0, -1, 0), 0.8, c.bone, c.claw, c.vio);
    bentSpike(wb.s, wb.g, V(sd * 0.72, 0.01, 0.02), V(sd, 0.2, 0.6), 0.12, 0.016, V(0, -1, 0), 0.8, c.bone, c.claw, c.vio);
  }
  const hb = R.at(head);
  for (const sd of [-1, 1]) { spike(hb.s, hb.g, V(sd * 0.08, 0.14, -0.01), V(sd * 0.3, 1, -0.1), 0.26, 0.04, c.fur, c.mem2, c.vio); box(hb.g, V(sd * 0.1, 0.24, 0.006), 0.012, 0.03, 0.012, c.vio); }
  eyePatch(hb, S2, V(0, 0.04, 0.115), V(0, 0, 1), V(0, 1, 0), 0.17, 0.08, 12, 0.016, r, 1.5);
  for (const sd of [-1, 1]) EVO_KIT.seg(hb.s, V(sd * 0.035, -0.07, 0.125), V(sd * 0.03, -0.16, 0.13), 0.01, 0.0005, c.claw, c.claw, 4);
  const bb = R.at(body);
  for (let k = 0; k < 9; k++) { const a = -1.2 + (k / 8) * 2.4; spike(bb.s, bb.g, V(Math.sin(a) * 0.1, 0.12, Math.cos(a) * 0.08 - 0.04), V(Math.sin(a), 0.7, -0.3), 0.1, 0.025, c.fur, c.mem2); }
  R.finish();
});

// ════════ 🗿 The Crimson Colossus → "Crimson Titan": a tall jagged crown of bone with glowing tips, bone spires bursting
// from both shoulders, a glowing crimson heart-gem in its chest with cracks of light running out across its body,
// spiked knuckles, glowing cracks down the legs and four more eyes ════════
EVO_FORMS_C.bloodGiant = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:bloodGiant'));
  const c = pal({ bone: '#d8c8a8', bone2: '#8a7a5a', crack: '#ff2a0a', hot: '#ffb04a', gem: '#ff1a3a', gem2: '#ff8aa0', stone: '#5a0e0c' });
  const S2 = { ...S, eyes: [C('#ffdd55'), C('#ffb52a'), C('#ffe88a')] };
  const hb = R.at(head);
  for (let i = 0; i < 9; i++) { const f = (i - 4) / 4, x = f * 0.46, l = 0.6 + (1 - Math.abs(f)) * 0.9; spike(hb.s, hb.g, V(x, 0.88, -0.05 + Math.abs(f) * 0.1), V(f * 0.5, 1, -0.2), l, 0.08, c.bone2, c.bone, c.hot); }
  for (const [x, y] of [[-0.36, 0.66], [0.36, 0.66], [-0.12, 0.7], [0.12, 0.7]]) EVO_KIT.eyeAt(hb.s, hb.g, S2, V(x, y, 0.455), V(0, 0, 1), 0.07, r);
  for (let i = 0; i < 6; i++) spike(hb.s, hb.g, V(-0.3 + i * 0.12, 0.18, 0.46), V(0, -1, 0.2), 0.14 + (i % 2) * 0.07, 0.035, c.bone2, c.bone);
  box(hb.g, V(0, 0.2, 0.452), 0.7, 0.06, 0.01, c.crack);
  // chest heart-gem + light cracks
  const tb = R.at(torso);
  const gem = EVO_KIT.paint(new T.OctahedronGeometry(0.32, 0), (tc, x, y) => tc.copy(c.gem).lerp(c.gem2, (y + 0.32) * 1.2)); gem.scale(1, 1.3, 0.5); gem.translate(-0.25, 1.15, 0.68); tb.g.push(gem);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.3; crackLine(tb.g, V(-0.25 + Math.cos(a) * 0.3, 1.15 + Math.sin(a) * 0.36, 0.66), V(Math.cos(a), Math.sin(a), 0), V(0, 0, 1).cross(V(Math.cos(a), Math.sin(a), 0)), 5, 0.16, 0.04, k % 2 ? c.crack : c.hot, r); }
  // shoulder spires
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) spike(tb.s, tb.g, V(sd * (1.1 + k * 0.08), 2.4, -0.3 + k * 0.2), V(sd * (0.5 + k * 0.15), 1, -0.2), 0.9 - k * 0.15, 0.13, c.bone2, c.bone, c.hot);
  // spiked knuckles + leg cracks
  for (const sh of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 1.6) < 0.05)) {
    const el = kids(sh)[0]; if (!el) continue; const eb = R.at(el);
    for (let k = 0; k < 4; k++) spike(eb.s, eb.g, V((k - 1.5) * 0.26, -1.7, 0.6), V(0, -0.1, 1), 0.35, 0.07, c.bone2, c.bone, c.hot);
    crackLine(eb.g, V(0, -0.1, 0.38), V(0, -1, 0), V(1, 0, 0), 5, 0.22, 0.04, c.crack, r);
  }
  for (const hip of kids(up(torso, 1)).filter((g) => g !== torso)) { const knee = kids(hip)[0]; for (const pv2 of [hip, knee]) if (pv2) crackLine(R.at(pv2).g, V(0, -0.05, pv2 === knee ? 0.51 : 0.46), V(0, -1, 0), V(1, 0, 0), 5, 0.24, 0.045, c.crack, r); }
  R.finish();
});

// ════════ 🔥 Cinder Wraith → "Ember Crown": a crown of flame shards on its coal head, molten cracks across the shell, big
// swept horn-plates, and every rod of its spinning rings grows a glowing blade (the rings become wheels of shards) ════════
EVO_FORMS_C.cinderWraith = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), body = model.head, root = body.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:cinderWraith'));
  const c = pal({ coal: '#1a1210', coal2: '#3a2620', flame: '#ffb040', flame2: '#fff0a0', crack: '#ff7a1a', iron: '#3a3638' });
  const b = R.at(body);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, l = 0.35 + (k % 2) * 0.2 + (Math.cos(a) > 0.6 ? 0.15 : 0); EVO_KIT.seg(b.g, V(Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2), V(Math.sin(a) * 0.34, 0.28 + l, Math.cos(a) * 0.34), 0.06, 0.0005, c.crack, c.flame2, 4); }
  box(b.s, V(0, 0.29, 0), 0.5, 0.04, 0.5, c.coal2);
  for (const sd of [-1, 1]) bentSpike(b.s, b.g, V(sd * 0.22, 0.2, -0.05), V(sd, 0.8, -0.3), 0.55, 0.08, V(0, 1, -0.6), 0.6, c.coal, c.coal2, c.flame);
  for (const [o, d, sd2] of [[V(0.282, 0.2, 0.1), V(0, -1, 0), V(0, 0, 1)], [V(-0.282, 0.1, -0.1), V(0, -1, 0.2), V(0, 0, 1)], [V(0.1, -0.2, 0.282), V(1, -0.5, 0), V(0, 1, 0)], [V(-0.05, 0.25, -0.282), V(0.3, -1, 0), V(1, 0, 0)]]) crackLine(b.g, o, d, sd2, 5, 0.09, 0.014, c.crack, r);
  // the rings: a glowing blade on every rod, out + up/down
  kids(root).filter((g) => g !== body).forEach((ring, k) => {
    const rb = R.at(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + k * 0.6, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, out = V(Math.cos(a), 0, Math.sin(a));
      spike(rb.g, rb.g, V(x, 0.3, z), out.clone().add(V(0, 0.6, 0)), 0.32, 0.05, c.crack, c.flame2);
      spike(rb.g, rb.g, V(x, -0.3, z), out.clone().add(V(0, -0.6, 0)), 0.24, 0.04, c.crack, c.flame);
      spike(rb.s, rb.g, V(x, 0, z), out, 0.2, 0.05, c.iron, c.iron, c.flame2);
    }
  });
  R.finish();
});

// ════════ 🪨 Ash Brute → "Volcano Back": two smoking volcano cones rise from its shoulders with glowing craters and lava
// running down, obsidian spikes on its forearms, cracks of magma across its chest, a horned brow, and obsidian knuckle
// spikes on its huge fists ════════
EVO_FORMS_C.ashBrute = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = head.parent, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:ashBrute'));
  const c = pal({ rock: '#5a5850', rock2: '#7a776c', obs: '#140e18', obs2: '#3a2a4a', lava: '#ff6a10', lava2: '#ffc04a' });
  const tb = R.at(torso);
  for (const sd of [-1, 1]) {
    const base = V(sd * 0.48, 1.2, -0.15);
    for (let k = 0; k < 4; k++) box(tb.s, base.clone().add(V(0, k * 0.14, 0)), 0.56 - k * 0.11, 0.16, 0.52 - k * 0.1, k % 2 ? c.rock : c.rock2, 0, k * 0.2, 0);
    box(tb.g, base.clone().add(V(0, 0.53, 0)), 0.16, 0.04, 0.15, c.lava2);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + sd; box(tb.g, base.clone().add(V(Math.cos(a) * 0.14, 0.3 - k * 0.04, Math.sin(a) * 0.14)), 0.04, 0.34, 0.04, c.lava, 0, 0, Math.cos(a) * 0.5); }
  }
  for (const [x, y] of [[-0.3, 0.8], [0.25, 0.75], [0.0, 0.3]]) crackLine(tb.g, V(x, y, 0.405), V(0, -1, 0), V(1, 0, 0), 4, 0.1, 0.025, c.lava, r);
  const hb = R.at(head);
  for (const sd of [-1, 1]) bentSpike(hb.s, hb.g, V(sd * 0.26, 0.32, 0.22), V(sd, 0.6, 0.3), 0.36, 0.07, V(0, 1, -0.5), 0.6, c.obs, c.obs2, c.lava2);
  for (let i = 0; i < 4; i++) spike(hb.s, hb.g, V(-0.12 + i * 0.08, -0.08, 0.34), V(0, -1, 0.3), 0.08 + (i % 2) * 0.04, 0.02, c.obs2, c.rock2, c.lava);
  for (const a of kids(torso).filter((g) => Math.abs(Math.abs(g.position.x) - 0.82) < 0.02)) {
    const fore = kids(a)[0], fist = kids(fore)[0], sd = Math.sign(a.position.x);
    if (fore) { const fb = R.at(fore); for (let k = 0; k < 3; k++) spike(fb.s, fb.g, V(sd * 0.18, -0.1 - k * 0.15, -0.05), V(sd, 0.3, -0.4), 0.24, 0.05, c.obs, c.obs2, c.lava); }
    if (fist) { const xb = R.at(fist); for (let k = 0; k < 3; k++) spike(xb.s, xb.g, V((k - 1) * 0.17, -0.06, 0.3), V(0, 0, 1), 0.22, 0.05, c.obs, c.obs2, c.lava2); spike(xb.s, xb.g, V(sd * 0.28, -0.16, 0), V(sd, -0.3, 0), 0.18, 0.05, c.obs, c.obs2); }
  }
  R.finish();
});

// ════════ 🟧 Magma Hopper → "Geyser Cube": a ring of little vents on its top shoots glowing lava jets, obsidian spikes
// on all 8 corners, its crust splits with glowing seams, and a wide molten maw full of glowing fangs with a row of small
// eyes above ════════
EVO_FORMS_C.magmaHopper = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), body = model.head, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:magmaHopper'));
  const c = pal({ crust: '#2a1a14', crust2: '#4a2a1a', obs: '#140e18', obs2: '#3a2a4a', lava: '#ff7a1a', lava2: '#ffe08a', dark: '#1a0806' });
  const S2 = { ...S, eyes: [C('#ffe08a'), C('#ffb040'), C('#ffd060')] };
  const b = R.at(body);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4, p = V(Math.cos(a) * 0.28, 0.45, Math.sin(a) * 0.28);
    box(b.s, p.clone().add(V(0, 0.04, 0)), 0.12, 0.1, 0.12, c.crust2, 0, a, 0); box(b.s, p.clone().add(V(0, 0.1, 0)), 0.08, 0.06, 0.08, c.crust, 0, a, 0);
    EVO_KIT.seg(b.g, p.clone().add(V(0, 0.12, 0)), p.clone().add(V(Math.cos(a) * 0.05, 0.32 + (k % 2) * 0.16, Math.sin(a) * 0.05)), 0.035, 0.008, c.lava, c.lava2, 4);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) spike(b.s, b.g, V(x * 0.43, y * 0.4 + 0.02, z * 0.43), V(x, y * 0.8, z), 0.2, 0.05, c.obs, c.obs2, c.lava);
  for (const [o, d, sd] of [[V(0.44, 0.15, 0.2), V(0, -1, 0), V(0, 0, 1)], [V(-0.44, 0.15, -0.2), V(0, -1, 0), V(0, 0, 1)], [V(0.2, 0.2, -0.465), V(0, -1, 0), V(1, 0, 0)]]) crackLine(b.g, o, d, sd, 4, 0.08, 0.018, c.lava, r);
  box(b.s, V(0, -0.14, 0.466), 0.56, 0.16, 0.01, c.dark);
  box(b.g, V(0, -0.14, 0.468), 0.5, 0.08, 0.01, c.lava);
  for (let i = 0; i < 8; i++) { const x = -0.24 + i * 0.068; spike(b.s, b.g, V(x, -0.07, 0.47), V(0, -1, 0.1), 0.07, 0.015, c.crust2, c.lava2); spike(b.s, b.g, V(x + 0.03, -0.21, 0.47), V(0, 1, 0.1), 0.05, 0.013, c.crust2, c.lava2); }
  for (const [x, y, s2] of [[-0.33, 0.2, 0.04], [0.33, 0.2, 0.04], [-0.07, 0.23, 0.03], [0.07, 0.23, 0.03], [0, 0.17, 0.025]]) EVO_KIT.eyeAt(b.s, b.g, S2, V(x, y, 0.47), V(0, 0, 1), s2, r);
  R.finish();
});

// ════════ 🪼 Weeper → "Ember Medusa": a ring of glowing eyes all round its bell, a crown of glowing spines on top, its
// tentacles carry ember beads and end in hooked stingers, and a flame-heart burns inside ════════
EVO_FORMS_C.weeper = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), root = model.head, r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:weeper'));
  const c = pal({ spine: '#ff8a4a', spine2: '#fff0c0', bead: '#ffd080', barb: '#ffb070', heart: '#ff4a2a', heart2: '#ffe0a0' });
  const S2 = { ...S, eyes: [C('#fff4d0'), C('#ffe08a'), C('#ffb060')], socket: C('#3a0a04') };
  const b = R.at(root);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.92 && Math.cos(a) * 0 === 0 && Math.sin(a) > 0) continue; const p = V(Math.cos(a) * 1.01, 0.12, Math.sin(a) * 1.01); EVO_KIT.eyeAt(b.s, b.g, S2, p, V(Math.cos(a), 0, Math.sin(a)), 0.11, r); }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, rr = k % 2 ? 0.45 : 0.7; spike(b.g, b.g, V(Math.cos(a) * rr, k % 2 ? 1.55 : 1.38, Math.sin(a) * rr), V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), 0.4 + (k % 2) * 0.25, 0.06, c.spine, c.spine2); }
  ball(b.g, V(0, 0.45, 0), 0.32, c.heart, 1); ball(b.g, V(0, 0.5, 0), 0.18, c.heart2, 1);
  const kk = kids(root);
  for (const t0 of kk.filter((g) => Math.abs(g.position.y + 0.2) < 0.02)) {
    let L = t0;
    for (let k = 0; k < 4 && L; k++) {
      const lb = k % 2 ? R.at(L) : null; /* every other link (fewer draw calls) */
      if (lb && k === 1) { ball(lb.g, V(0, -0.15, 0), 0.07, c.bead, 0); ball(lb.g, V(0, -0.38, 0), 0.055, c.bead, 0); }
      if (k === 3) { bentSpike(lb.g, lb.g, V(0, -0.48, 0), V(0, -1, 0), 0.3, 0.04, V(1, 0, 0), 0.9, c.barb, c.spine2); bentSpike(lb.g, lb.g, V(0, -0.4, 0), V(0, -1, 0), 0.2, 0.03, V(-1, 0, 0), 0.9, c.barb, c.spine2); }
      L = kids(L)[0];
    }
  }
  R.finish();
});

// ════════ 🐗 Charhog → "Inferno Tusker": two huge curling tusks, a ridge of tall obsidian blades down its back with a
// burning mane of flame shards over the hump, an armoured snout plate, and spiked hooves ════════
EVO_FORMS_C.charhog = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), head = model.head, torso = head.parent;
  const c = pal({ tusk: '#e8dcc0', tusk2: '#a89a7a', obs: '#140e18', obs2: '#3a2a4a', flame: '#ff7a1a', flame2: '#ffe08a', plate: '#3a2a24', plate2: '#6a5040' });
  const hb = R.at(head);
  for (const sd of [-1, 1]) {
    const pts = [], rad = [], cs = []; for (let i = 0; i <= 8; i++) { const a = i * 0.36; pts.push(V(sd * (0.2 + i * 0.035), -0.1 + Math.sin(a) * 0.42, 0.5 + Math.cos(a) * 0.3 - 0.3 - i * 0.02)); rad.push(0.07 * (1 - i / 9) + 0.006); cs.push(c.tusk2.clone().lerp(c.tusk, i / 8)); }
    EVO_KIT.tube(hb.s, pts, rad, cs, 5);
  }
  box(hb.s, V(0, 0.07, 0.5), 0.42, 0.1, 0.24, c.plate, 0.2, 0, 0); for (const sd of [-1, 1]) spike(hb.s, hb.g, V(sd * 0.1, 0.1, 0.58), V(sd * 0.2, 1, 0.6), 0.16, 0.035, c.plate, c.plate2, c.flame);
  box(hb.g, V(0, -0.08, 0.612), 0.2, 0.06, 0.01, c.flame2);
  const tb = R.at(torso);
  for (let i = 0; i < 6; i++) spike(tb.s, tb.g, V(0, 0.42, 0.55 - i * 0.22), V(0, 1, -0.45), 0.5 - i * 0.04, 0.09, c.obs, c.obs2, c.flame);
  for (let i = 0; i < 9; i++) { const sd = i % 2 ? 1 : -1, z = 0.65 - i * 0.07; EVO_KIT.seg(tb.g, V(sd * 0.25, 0.45, z), V(sd * 0.45, 0.85 + (i % 3) * 0.1, z - 0.2), 0.07, 0.0005, c.flame, c.flame2, 4); }
  for (const leg of kids(torso).filter((g) => g !== head && Math.abs(Math.abs(g.position.z) - 0.42) < 0.02)) { const lb = R.at(leg); for (const sd of [-1, 1]) spike(lb.s, lb.g, V(sd * 0.1, -0.5, 0.15), V(sd * 0.3, -0.2, 1), 0.12, 0.03, c.obs, c.obs2); }
  R.finish();
});

// ════════ 🦆 v52 Mister Puddlebill → "Floodbill": its bill cracks open full of long needle fangs, a ring of small glowing
// deep-water eyes opens round its hollow sockets, a fin bursts up through the rain hat, fin spines run down its neck,
// barnacles crust its coat, seaweed drips off the hat and hem, the umbrella bursts open into a spiky broken canopy,
// and black cartoon claws poke out of its gloves ════════
EVO_FORMS_C.puddlebill = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), rig = model.rig || {}, k = TOON(), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:puddlebill'));
  const c = pal({ fang: '#e8e2cc', fang2: '#fffaf0', eye: '#6afff0', eye2: '#c8fff8', fin: '#3a4656', fin2: '#6a7a8e', weed: '#2e5a2a', weed2: '#7aa84a', barn: '#cfc8b4', barn2: '#8a8474', rib: '#3a3a44', rib2: '#9a9aa8', tip: '#7affea' });
  const head = rig.head || model.head;
  if (rig.grinU) { const gb = R.at(rig.grinU); for (let i = 0; i < 11; i++) { const a = -1.25 + (i / 10) * 2.5; spike(gb.s, gb.g, V(Math.sin(a) * 0.2, -0.05, 0.2 + Math.cos(a) * 0.21), V(0, -1, 0.15), i % 2 ? 0.1 : 0.16, 0.016, c.fang, c.fang2); } }
  if (rig.jaw) { const jb = R.at(rig.jaw); for (let i = 0; i < 10; i++) { const a = -1.15 + (i / 9) * 2.3; spike(jb.s, jb.g, V(Math.sin(a) * 0.18, 0.02, 0.18 + Math.cos(a) * 0.2), V(0, 1, 0.15), i % 2 ? 0.08 : 0.13, 0.015, c.fang, c.fang2); } }
  if (head) {
    const hb = R.at(head);
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + sd; ball(hb.g, V(sd * 0.11 + Math.cos(a) * 0.075, 0.25 + Math.sin(a) * 0.1, 0.228), 0.018 + r() * 0.008, c.eye.clone().lerp(c.eye2, r())); }
    ball(hb.g, V(0, 0.36, 0.226), 0.028, c.eye2); /* a third eye up on its brow */
  }
  if (rig.hat) {
    const tb = R.at(rig.hat);
    bentSpike(tb.s, tb.g, V(0, 0.18, 0.05), V(0, 1, -0.3), 0.42, 0.11, V(0, 0, -1), 0.5, c.fin, c.fin2, c.tip); /* a fin bursting up through the crown */
    for (let i = 0; i < 7; i++) { const x = -0.27 + i * 0.09; tendril(tb.s, V(x, -0.12 - r() * 0.04, -0.42), V(0, -1, -0.1), 0.3 + r() * 0.25, 0.022, c.weed, c.weed2, 0.05, V(1, 0, 0), r() * 6, 5, 4); }
  }
  (rig.links || []).forEach((L, i) => { const lb = R.at(L); spike(lb.s, lb.g, V(0, 0.1, -0.08), V(0, 0.35, -1), 0.2 - i * 0.02, 0.04, c.fin, c.fin2, c.tip); });
  if (rig.body) {
    const bb = R.at(rig.body);
    for (let i = 0; i < 16; i++) { const sd = r() < 0.5 ? -1 : 1, p = i < 8 ? V(sd * (0.2 + r() * 0.14), 0.78 + r() * 0.08, (r() - 0.5) * 0.4) : V((r() - 0.5) * 0.6, 0.3 + r() * 0.4, -0.28); ball(bb.s, p, 0.03 + r() * 0.03, c.barn.clone().lerp(c.barn2, r()), 0, 1, 0.7, 1); }
    for (let i = 0; i < 6; i++) tendril(bb.s, V(-0.3 + i * 0.12, 0.2, 0.29), V(0, -1, 0.1), 0.25 + r() * 0.2, 0.02, c.weed, c.weed2, 0.04, V(1, 0, 0), r() * 6, 4, 4);
  }
  if (rig.umb) { /* the umbrella bursts open: torn spiky ribs fan out from near the top */
    const ub = R.at(rig.umb);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; spike(ub.s, ub.g, V(0, -0.12, 0), V(Math.cos(a), -0.55, Math.sin(a)), 0.55 + r() * 0.15, 0.022, c.rib, c.rib2, c.tip); }
    for (let i = 0; i < 8; i += 2) { const a = (i / 8 + 0.06) * Math.PI * 2; box(ub.s, V(Math.cos(a) * 0.22, -0.26, Math.sin(a) * 0.22), 0.2, 0.012, 0.18, C('#1a1a22'), 0.5, -a, 0); }
  }
  for (const a of rig.arms || []) if (a.hnd) toonClaws(R.at(a.hnd), k, V(0, -0.12, 0.08), V(1, 0, 0), V(0, -1, 0.4), 3, 0.15, 0.026, 0.065, V(0, 0, 1));
  R.finish();
});

// ════════ 🪞 v52 The Understudy → "The Leading Role": two more cracked mirrors open beside its face, a crown of glowing
// glass shards rises round the frame, it becomes a PUPPET (a wooden control bar floats over its head with glowing
// strings down to its shoulders and head), two spindly spare wooden arms unfold from its back, glowing cracks split its
// wood, and black hooked cartoon claws come out of its gloves ════════
EVO_FORMS_C.understudy = mk((model, S, glowMat, added) => {
  const R = rigOf(model, glowMat, added), rig = model.rig || {}, k = TOON(), r = EVO_KIT.rng(EVO_KIT.seedOf('evoC:understudy'));
  const c = pal({ gilt: '#c8a050', gilt2: '#7a5a20', glass: '#b8c8d4', glass2: '#e8f4ff', shard: '#9fd8ff', ash: '#cdbfa2', ash2: '#9a8a6a', walnut: '#5e442c', string: '#ffe8a8', crack: '#ffd27a' });
  const head = rig.head || model.head, CY = 0.36;
  if (head) {
    const hb = R.at(head);
    for (const sd of [-1, 1]) { /* two smaller mirrors, angled out to the sides */
      const cx = sd * 0.42, cy = CY + 0.06, ry = -sd * 0.55;
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, ry, sd * 0.12)).setPosition(cx, cy, -0.02);
      const ring = EVO_KIT.paint(new T.TorusGeometry(1, 0.13, 4, 14), (tc) => tc.copy(c.gilt)); ring.scale(0.16, 0.22, 0.4); ring.applyMatrix4(m); hb.s.push(ring);
      const disc = EVO_KIT.paint(new T.CircleGeometry(1, 14), (tc, x, y) => tc.copy(c.glass).lerp(c.glass2, Math.max(0, y) * 0.8)); disc.scale(0.15, 0.21, 1); disc.applyMatrix4(m); hb.g.push(disc);
      box(hb.s, V(cx - sd * 0.02, cy, 0.01), 0.008, 0.36, 0.01, C('#2a3440'), 0, ry, 0.4 * sd); /* a crack across it */
      box(hb.s, V((cx + sd * 0.27) / 2, cy - 0.02, -0.01), Math.abs(cx) - 0.27 + 0.06, 0.04, 0.04, c.gilt2); /* a little gilt arm holding it */
    }
    for (let i = 0; i < 9; i++) { const a = -1.25 + (i / 8) * 2.5, p = V(Math.sin(a) * 0.3, CY + Math.cos(a) * 0.4, 0.0); spike(hb.s, hb.g, p, V(Math.sin(a), Math.cos(a), 0), i % 2 ? 0.16 : 0.26, 0.035, c.glass, c.glass2, c.shard); }
  }
  if (rig.chest) {
    const cb = R.at(rig.chest);
    /* the puppet control bar floating high over its head, and glowing strings down to it */
    box(cb.s, V(0, 2.12, 0), 0.7, 0.05, 0.06, c.walnut); box(cb.s, V(0, 2.12, 0), 0.06, 0.05, 0.5, c.walnut);
    for (const [x, z] of [[-0.34, 0], [0.34, 0], [0, 0.24], [0, -0.24]]) ball(cb.s, V(x, 2.12, z), 0.04, c.gilt);
    for (const [a, b] of [[V(-0.34, 2.1, 0), V(-0.33, 0.6, 0)], [V(0.34, 2.1, 0), V(0.33, 0.6, 0)], [V(0, 2.1, 0.24), V(0, 1.66, 0.02)], [V(0, 2.1, -0.24), V(0, 0.4, -0.16)]]) EVO_KIT.seg(cb.g, a, b, 0.006, 0.006, c.string, c.string, 3);
    /* two spare spindly arms unfolding from its back, ending in hooks */
    for (const sd of [-1, 1]) {
      const p0 = V(sd * 0.16, 0.45, -0.14), p1 = V(sd * 0.55, 0.85, -0.42), p2 = V(sd * 0.85, 0.35, -0.3), p3 = V(sd * 0.92, 0.0, -0.05);
      EVO_KIT.seg(cb.s, p0, p1, 0.04, 0.032, c.ash, c.ash2, 5); EVO_KIT.seg(cb.s, p1, p2, 0.032, 0.026, c.ash, c.ash2, 5);
      ball(cb.s, p1, 0.05, c.walnut); ball(cb.s, p2, 0.042, c.walnut);
      bentSpike(cb.s, cb.g, p2, p3.clone().sub(p2), 0.4, 0.03, V(0, 0, 1), 0.6, k.ink, k.ink2, c.crack);
    }
    crackLine(cb.g, V(-0.12, 0.5, 0.132), V(0.3, -1, 0), V(1, 0, 0), 6, 0.06, 0.007, c.crack, r);
    crackLine(cb.g, V(0.15, 0.48, 0.132), V(-0.2, -1, 0), V(1, 0, 0), 5, 0.06, 0.007, c.crack, r);
  }
  for (const l of rig.legs || []) if (l.kn) { const kb = R.at(l.kn); spike(kb.s, kb.g, V(0, 0, 0.06), V(0, 0.4, 1), 0.14, 0.03, c.ash2, c.ash, c.crack); }
  for (const a of rig.arms || []) if (a.hnd) toonClaws(R.at(a.hnd), k, V(0, -0.12, 0.08), V(1, 0, 0), V(0, -1, 0.4), 3, 0.17, 0.026, 0.065, V(0, 0, 1));
  R.finish();
});
