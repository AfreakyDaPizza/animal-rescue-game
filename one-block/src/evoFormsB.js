// 🧬 v48 per-monster EVO forms, part B (see evoParts.js: EVO_KIT, applyEvo). id -> form(model, S, glowMat, added, clawGroups, info)
// Kid (Issue #41): "why did you do the same designs evo for all monsters" → every monster here grows its OWN evolved look
// out of what it already is (a tree grows dead-branch antlers + sap cracks, a bell giant grows a cracked bell spire + chains,
// a mask thing collects a fan of masks, a snow globe grows an ice crown + brass spider legs ...).
// Each form works in the PIVOT'S OWN local space (the numbers match the model builders), then everything is merged per pivot
// (1 solid + 1 glow mesh) by EVO_KIT.makeBuckets. No blood: mouths / cracks GLOW instead. Glow pulses slowly (applyEvo).
// Note: EVO_KIT is read lazily inside the forms (evoParts.js imports this file, so it is not ready at load time).
import * as THREE from 'three';
import { EVO_KIT } from './evoParts.js';

export const EVO_FORMS_B = {};
let K = null;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (h) => new THREE.Color(h);
const UPV = new THREE.Vector3(0, 1, 0);
const gk = (o) => (o ? o.children.filter((c) => c.isGroup && !c.userData.evo) : []);
const down = (o, ...idx) => { for (const i of idx) o = gk(o)[i]; return o || null; };
const lastLink = (o) => { while (o && gk(o).length) o = gk(o)[0]; return o; };

// a palette in the shape EVO_KIT wants (horn / claw / eye / tooth colours)
function pal(o = {}) {
  const c3 = (a, d) => (a || d).map(col);
  const [h0, h1, ht] = c3(o.horn, ['#1c1118', '#5a1430', '#ff3a6e']), [c0, c1, ct] = c3(o.claw, ['#3a2830', '#b4a593', '#f6eedc']), [t0, t1] = c3(o.tooth, ['#bfb294', '#fffaf0']);
  return { horn0: h0, horn1: h1, hornTip: ht, claw0: c0, claw1: c1, clawTip: ct, tooth0: t0, tooth1: t1, socket: col(o.socket || '#0c0408'), eyes: (o.eyes || ['#ff2a2a']).map(col), mouth: col(o.mouth || '#d01c10') };
}

// ───────── local-space shape helpers (all push painted, non-indexed geometry into a list) ─────────
function box(list, p, w, h, d, c0, c1 = c0, rx = 0, ry = 0, rz = 0) {
  const g = K.paint(new THREE.BoxGeometry(w, h, d), (tc, x, y) => tc.copy(c0).lerp(c1, y / h + 0.5));
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(p));
  list.push(g);
}
const spike = (list, a, b, r, c0, c1, sides = 4) => K.seg(list, a, b, r, 0.0005, c0, c1, sides);
// a crystal: a fat 6-sided prism with a pointed glowing tip
function crystal(s, g, base, dir, len, r, cBody, cTip, allGlow = true) {
  const d = dir.clone().normalize(), mid = base.clone().addScaledVector(d, len * 0.62), tip = base.clone().addScaledVector(d, len);
  K.seg(allGlow ? g : s, base.clone().addScaledVector(d, -r * 0.4), mid, r * 0.75, r, cBody.clone().multiplyScalar(0.6), cBody, 6);
  K.seg(g, mid, tip, r, 0.0005, cBody, cTip, 6);
}
function cluster(s, g, r, base, dir, len, rad, cBody, cTip, n = 4, rock = null) {
  const d = dir.clone().normalize(), t1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? UPV : v(1, 0, 0)).normalize(), t2 = new THREE.Vector3().crossVectors(d, t1);
  crystal(s, g, base, d, len, rad, cBody, cTip);
  for (let i = 1; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI * 2 + r() * 0.6, k = 0.35 + r() * 0.45;
    const dd = d.clone().addScaledVector(t1, Math.cos(a) * 0.75).addScaledVector(t2, Math.sin(a) * 0.75).normalize();
    crystal(s, g, base.clone().addScaledVector(t1, Math.cos(a) * rad).addScaledVector(t2, Math.sin(a) * rad), dd, len * k, rad * (0.45 + k * 0.4), cBody, cTip);
  }
  if (rock) K.knob(s, base, rad * 1.5, rock);
}
// a zig-zag crack line from a to b (jitter along `side`)
function crack(g, r, a, b, n, w, c0, c1, side) {
  let prev = a.clone();
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(b, t);
    if (i < n) p.addScaledVector(side, (r() - 0.5) * a.distanceTo(b) * 0.28);
    K.seg(g, prev, p, w, w * 0.8, c0.clone().lerp(c1, t), c0.clone().lerp(c1, t), 4);
    prev = p;
  }
}
// a sagging chain of little rings from a to b
function chain(list, a, b, sag, link, c) {
  const n = Math.max(2, Math.round(a.distanceTo(b) / (link * 0.85)));
  let prev = a.clone();
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t);
    const d = p.clone().sub(prev), len = d.length();
    if (len < 1e-5) continue;
    const g = K.paint(new THREE.TorusGeometry(link * 0.32, link * 0.09, 3, 6), (tc) => tc.copy(c).multiplyScalar(0.85 + (i % 2) * 0.25));
    g.scale(1, (len * 0.62) / (link * 0.32), 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UPV, (i % 2) * Math.PI / 2)));
    const m = prev.clone().add(p).multiplyScalar(0.5); g.translate(m.x, m.y, m.z);
    list.push(g); prev = p;
  }
}
// a small hanging bell (top at p, mouth down) with a glowing crack
function bell(s, g, p, r, c0, c1, inner, crackC) {
  const h = r * 1.25;
  const b = K.paint(new THREE.CylinderGeometry(r * 0.42, r, h, 8, 1), (tc, x, y) => tc.copy(c0).lerp(c1, 0.5 - y / h));
  b.translate(p.x, p.y - h / 2 - r * 0.12, p.z); s.push(b);
  const lip = K.paint(new THREE.CylinderGeometry(r * 1.08, r * 1.12, r * 0.16, 8, 1), (tc) => tc.copy(c1));
  lip.translate(p.x, p.y - h - r * 0.12, p.z); s.push(lip);
  K.knob(s, v(p.x, p.y - r * 0.06, p.z), r * 0.2, c0);
  K.plate(s, v(p.x, p.y - h - r * 0.2, p.z), r * 1.7, r * 1.7, r * 0.04, inner, v(0, -1, 0), v(0, 0, 1));
  if (crackC) { const z = p.z + r * 0.78; K.seg(g, v(p.x + r * 0.05, p.y - r * 0.4, z - r * 0.18), v(p.x - r * 0.12, p.y - h * 0.6, z), r * 0.05, r * 0.04, crackC, crackC, 4); K.seg(g, v(p.x - r * 0.12, p.y - h * 0.6, z), v(p.x + r * 0.08, p.y - h - r * 0.1, z + r * 0.25), r * 0.04, r * 0.03, crackC, crackC, 4); }
}
// a cartoon eye: black rim, white glowing oval, black pupil
function toonEye(s, g, p, n, w, h, white, black, up = UPV) {
  const nn = n.clone().normalize();
  K.plate(s, p, w * 1.25, h * 1.22, w * 0.12, black, nn, up);
  K.plate(g, p.clone().addScaledVector(nn, w * 0.07), w, h, w * 0.1, white, nn, up);
  K.plate(s, p.clone().addScaledVector(nn, w * 0.14), w * 0.36, h * 0.5, w * 0.06, black, nn, up);
}
// eye with a sideways (goat) pupil
function goatEye(s, g, p, n, sz, glowC, sock, up = UPV) {
  const nn = n.clone().normalize();
  K.plate(s, p, sz * 1.7, sz * 1.1, sz * 0.2, sock, nn, up);
  K.plate(g, p.clone().addScaledVector(nn, sz * 0.12), sz * 1.3, sz * 0.75, sz * 0.1, glowC, nn, up);
  K.plate(s, p.clone().addScaledVector(nn, sz * 0.2), sz * 0.95, sz * 0.2, sz * 0.05, sock, nn, up);
}
// a branch / antler: main beam + tines, glowing tips optional
function antler(s, g, base, pts, rad, c0, c1, tines, tipC, tipGlow = true) {
  const all = [base, ...pts];
  K.tube(s, all, all.map((_, i) => rad * (1 - (i / all.length) * 0.75)), all.map((_, i) => c0.clone().lerp(c1, i / (all.length - 1))), 5);
  const end = all[all.length - 1], before = all[all.length - 2], dEnd = end.clone().sub(before).normalize();
  if (tipC) (tipGlow ? K.seg.bind(null, g) : K.seg.bind(null, s))(end, end.clone().addScaledVector(dEnd, rad * 1.6), rad * 0.25, 0.0005, tipC.clone().multiplyScalar(0.6), tipC, 5);
  for (const [i, d, l] of tines) {
    const p = all[i], e = p.clone().addScaledVector(d.clone().normalize(), l);
    K.seg(s, p, e, rad * 0.5, rad * 0.14, c1, c1.clone().lerp(c0, 0.2), 4);
    if (tipC) (tipGlow ? K.seg.bind(null, g) : K.seg.bind(null, s))(e, e.clone().addScaledVector(d.clone().normalize(), rad * 1.1), rad * 0.14, 0.0005, tipC.clone().multiplyScalar(0.6), tipC, 4);
  }
}
const flame = (g, p, h, r) => { K.seg(g, p, p.clone().add(v(0, h * 0.45, 0)), r * 0.6, r, col('#ff6a10'), col('#ffa030'), 5); K.seg(g, p.clone().add(v(0, h * 0.45, 0)), p.clone().add(v(0, h, 0)), r, 0.0005, col('#ffa030'), col('#fff0a0'), 5); };

// the shared evo solid material has a faint purple self-light (so parts read at night): take most of it back out of the
// vertex colours so wood looks like wood and stone like stone in daylight (pure blacks go in the unlit glow list instead)
const TINT = [0.07 * 0.75, 0.025 * 0.75, 0.05 * 0.75];
function untint(g) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) for (let k = 0; k < 3; k++) c.array[i * 3 + k] = Math.max(0, c.array[i * 3 + k] - TINT[k]); c.needsUpdate = true; return g; }

// ───────── per-form context: build in a pivot's local space, then merge per pivot ─────────
function begin(model, id, glowMat, added, clawGroups) {
  K = EVO_KIT;
  const group = model.group, B = K.makeBuckets(group), r = K.rng(K.seedOf('evoB:' + id));
  const on = (pivot, fn) => {
    if (!pivot) return;
    const s = [], g = []; fn(s, g);
    const m = K.relMatrix(pivot, group), b = B.get(pivot);
    for (const x of s) b.solid.push(untint(x.applyMatrix4(m)));
    for (const x of g) b.glow.push(x.applyMatrix4(m));
  };
  // the kid's hooked claw on `pivot`: at / forward / up in the pivot's local space; L in model units
  const claw = (pivot, P, at, fwd, up, L) => {
    if (!pivot) return;
    const m = K.relMatrix(pivot, group);
    K.addClaw(group, pivot, P, at.clone().applyMatrix4(m), K.basisOf(fwd.clone().transformDirection(m), up.clone().transformDirection(m)), L, clawGroups, added, glowMat);
  };
  const finish = () => B.finish(glowMat, added);
  return { group, r, on, claw, finish };
}
const hangDir = (sd) => [v(sd * 0.18, -0.95, 0.55), v(0, 0.3, 1)]; // a claw on a hanging hand
const form = (id, fn) => { const f = (model, S, glowMat, added, clawGroups, info) => { const X = begin(model, id, glowMat, added, clawGroups); fn(model, X, info); X.finish(); info.form = id; }; f.noParts = true; EVO_FORMS_B[id] = f; };

// ═════════════ 🌳 Timber-Stalker: dead-branch antlers, sap cracks, bramble, bracket fungus, root claws ═════════════
form('timberStalker', (model, { on, claw, r }) => {
  const head = model.head, torso = head.parent, root = torso.parent;
  const arms = gk(torso).filter((o) => o !== head), legs = gk(root).filter((o) => o !== torso);
  const bark0 = col('#2a1d14'), bark1 = col('#5a4632'), dead = col('#8a7a66'), sap = col('#ffb43a'), sapD = col('#ff6a10'), vine = col('#2e4a1c'), thorn = col('#c8b890'), fung = col('#d8c49a'), fungU = col('#c86a2a');
  const P = pal({ claw: ['#24180f', '#6a543c', '#e0d0b0'], eyes: ['#ffb02e', '#ff9a1e', '#ffd04a', '#ff7a10'], socket: '#120a04' });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) {
      antler(s, g, v(sd * 0.28, 1.05, -0.1), [v(sd * 0.55, 1.6, -0.2), v(sd * 0.95, 2.1, -0.32), v(sd * 1.12, 2.65, -0.28)], 0.12, bark0, dead,
        [[1, v(sd * 0.15, 1, 0.55), 0.55], [2, v(-sd * 0.3, 1, 0.2), 0.5], [2, v(sd, 0.45, -0.2), 0.5], [1, v(sd * 0.7, 0.6, -0.7), 0.42]], sap);
    }
    for (const [x, y, sz] of [[-0.24, 0.6, 0.05], [0.25, 0.58, 0.045], [-0.27, 0.3, 0.04], [0.26, 0.34, 0.05], [-0.13, 0.7, 0.035], [0.12, 0.71, 0.04], [0, 0.63, 0.03]]) K.eyeAt(s, g, P, v(x, y, 0.302), v(0, 0, 1), sz, r);
    box(g, v(0, 0.1, 0.302), 0.42, 0.09, 0.01, sapD); // a glowing splintered mouth
    for (let i = 0; i < 7; i++) { const x = -0.18 + i * 0.06, l = 0.07 + (i % 2) * 0.05; spike(s, v(x, 0.16, 0.31), v(x + (r() - 0.5) * 0.02, 0.16 - l, 0.33), 0.018, dead, fung); spike(s, v(x + 0.03, 0.04, 0.31), v(x + 0.03, 0.04 + l * 0.8, 0.33), 0.016, dead, fung); }
  });
  on(torso, (s, g) => {
    crack(g, r, v(-0.22, 1.45, 0.352), v(0.12, 0.15, 0.352), 7, 0.028, sap, sapD, v(1, 0, 0));
    crack(g, r, v(0.3, 1.2, 0.352), v(0.18, 0.55, 0.352), 4, 0.022, sap, sapD, v(1, 0, 0));
    for (const sd of [-1, 1]) crack(g, r, v(sd * 0.502, 1.3, 0.1), v(sd * 0.502, 0.3, -0.15), 5, 0.022, sap, sapD, v(0, 0, 1));
    // bracket fungus shelves on the sides
    for (const [sd, y, z, rad] of [[-1, 0.9, 0.1, 0.24], [-1, 0.6, -0.1, 0.17], [1, 1.05, -0.05, 0.2], [1, 0.45, 0.12, 0.26], [1, 0.75, 0.15, 0.14]]) {
      const sh = K.paint(new THREE.CylinderGeometry(rad, rad * 0.85, 0.06, 8, 1, false, sd > 0 ? 0 : Math.PI, Math.PI), (tc, x, yy) => tc.copy(yy > 0 ? fung : fungU));
      sh.translate(sd * 0.49, y, z); s.push(sh);
    }
    // a thorny bramble vine winding round the trunk
    const pts = [];
    for (let i = 0; i <= 18; i++) { const a = i * 0.55, c = Math.cos(a), sn = Math.sin(a); pts.push(v(0.56 * Math.sign(c) * Math.sqrt(Math.abs(c)), 0.12 + i * 0.075, 0.4 * Math.sign(sn) * Math.sqrt(Math.abs(sn)))); }
    K.tube(s, pts, pts.map(() => 0.035), pts.map((_, i) => vine.clone().multiplyScalar(0.8 + (i % 3) * 0.15)), 4);
    pts.forEach((p, i) => { if (i % 2) return; const o = v(p.x, 0, p.z).normalize(); spike(s, p, p.clone().addScaledVector(o, 0.14).add(v(0, 0.05, 0)), 0.025, vine, thorn); });
    // broken branch stubs out of its back
    for (const [x, y, l] of [[-0.25, 1.25, 0.6], [0.2, 0.9, 0.5], [-0.1, 0.5, 0.4]]) { const a = v(x, y, -0.33), b = a.clone().add(v(x * 0.8, l * 0.6, -l)); K.seg(s, a, b, 0.07, 0.03, bark0, dead, 5); K.seg(g, b, b.clone().add(v(0, 0.05, -0.08)), 0.03, 0.0005, sapD, sap, 4); }
  });
  arms.forEach((sh, i) => {
    const sd = i ? 1 : -1;
    on(sh, (s) => { for (let k = 0; k < 4; k++) { const y = -0.25 - k * 0.3, a = v(sd * 0.12, y, (k % 2 ? 0.08 : -0.08)); spike(s, a, a.clone().add(v(sd * 0.22, 0.1, (k % 2 ? 0.1 : -0.1))), 0.035, bark1, thorn); } });
    const el = gk(sh)[0];
    claw(el, P, v(0, -1.5, 0.05), ...hangDir(sd), 0.95);
  });
  legs.forEach((hip) => on(gk(hip)[0], (s) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.4, o = v(Math.cos(a), 0, Math.sin(a)); const b0 = v(0, -1.08, 0.08).addScaledVector(o, 0.2); K.tube(s, [b0, b0.clone().addScaledVector(o, 0.3).add(v(0, -0.07, 0)), b0.clone().addScaledVector(o, 0.55).add(v(0, -0.14, 0))], [0.07, 0.045, 0.015], [bark0, bark1, dead], 4); } }));
});

// ═════════════ 🪨 Stone-Lurker: glowing geode crystals bursting out of its back, magma cracks, stalactite teeth, obsidian talons ═════════════
form('stoneLurker', (model, { on, claw, r }) => {
  const head = model.head, torso = head.parent;
  const arms = gk(torso).filter((o) => o !== head);
  const basalt = col('#24201e'), basalt1 = col('#4a4440'), amber = col('#ff8a1e'), amberT = col('#ffe08a'), magma = col('#ff5a10'), stoneT = col('#d8ccb8');
  const P = pal({ claw: ['#141014', '#3a3036', '#6a5a66'], eyes: ['#ff9a3a', '#ff7a1a', '#ffc04a'], socket: '#100604' });
  on(torso, (s, g) => {
    for (const [x, y, len, rad, n] of [[-0.45, 1.55, 1.0, 0.17, 5], [0.45, 1.05, 0.8, 0.14, 4], [0.0, 0.45, 0.65, 0.12, 4], [-0.55, 0.6, 0.5, 0.1, 3]]) cluster(s, g, r, v(x, y, -0.72), v(x * 0.4, 0.35, -1), len, rad, amber, amberT, n, basalt);
    cluster(s, g, r, v(0.3, 2.25, -0.25), v(0.1, 1, -0.5), 0.7, 0.13, amber, amberT, 4, basalt); // out of the hump
    for (let k = 0; k < 5; k++) spike(s, v(-0.2 + k * 0.12, 2.05, 0.35 - k * 0.12), v(-0.25 + k * 0.13, 2.45 - (k % 2) * 0.1, 0.15 - k * 0.16), 0.08, basalt, basalt1, 5);
    for (const sd of [-1, 1]) { crack(g, r, v(sd * 1.002, 1.8, 0.45), v(sd * 1.002, 0.2, -0.35), 7, 0.035, amberT, magma, v(0, 1, 1)); crack(g, r, v(sd * 1.002, 1.4, -0.5), v(sd * 1.002, 0.6, 0.3), 4, 0.025, amberT, magma, v(0, 1, 0)); }
    crack(g, r, v(0.1, 1.9, 0.752), v(-0.15, 0.25, 0.752), 6, 0.03, amberT, magma, v(1, 0, 0));
  });
  on(head, (s, g) => {
    for (let k = 0; k < 5; k++) { const x = -0.34 + k * 0.17, l = 0.3 + (k % 2) * 0.15 + (k === 2 ? 0.15 : 0); spike(s, v(x, 0.42, 0.15), v(x * 1.3, 0.42 + l, -0.05 - l * 0.4), 0.075, basalt, basalt1, 5); }
    for (const sd of [-1, 1]) crystal(s, g, v(sd * 0.38, 0.38, 0.3), v(sd * 0.7, 1, 0.1), 0.55, 0.09, amber, amberT);
    box(g, v(0, -0.08, 0.655), 0.56, 0.16, 0.01, magma);
    for (let i = 0; i < 8; i++) { const x = -0.26 + i * 0.075, l = i % 2 ? 0.11 : 0.18; spike(s, v(x, 0.0, 0.67), v(x, -l, 0.7), 0.03, basalt1, stoneT); if (i % 2 === 0) spike(s, v(x + 0.035, -0.2, 0.67), v(x + 0.035, -0.2 + l * 0.7, 0.7), 0.026, basalt1, stoneT); }
    for (const [x, y] of [[-0.38, 0.36], [0.38, 0.36], [-0.07, 0.36], [0.08, 0.32], [-0.36, 0.14], [0.36, 0.15]]) K.eyeAt(s, g, P, v(x, y, 0.652), v(0, 0, 1), 0.05, r);
  });
  arms.forEach((sh, i) => {
    const sd = i ? 1 : -1;
    on(sh, (s, g) => { cluster(s, g, r, v(sd * 0.28, -0.15, 0), v(sd, 0.6, -0.3), 0.55, 0.1, amber, amberT, 3, basalt); });
    claw(gk(sh)[0], P, v(0, -1.35, 0.12), ...hangDir(sd), 1.05);
  });
});

// ═════════════ 🧹 Sweeping Angel: a second broom wing, a cracked stone halo, many eyes peeking through the cracked veil ═════════════
form('sweepingAngel', (model, { on, claw, r }) => {
  const head = model.head, torso = head.parent, root = torso.parent;
  const kids = gk(torso), arms = [kids[1], kids[2]];
  const st0 = col('#7c7870'), st1 = col('#b4b0a6'), dark = col('#4a4842'), pale = col('#cfe0ff'), paleD = col('#7a98d8');
  const P = pal({ claw: ['#8a867c', '#c4c0b6', '#e8e4dc'], eyes: ['#d9e6ff', '#b8ccff', '#eef4ff'], socket: '#2a2a30' });
  on(torso, (s, g) => {
    // the mirror wing (static on the torso): stone arm + a fan of bristles, a few crack-glow tips
    const M = new THREE.Matrix4().makeRotationZ(0.1).setPosition(-0.2, 0.7, -0.22), tmpS = [], tmpG = [];
    box(tmpS, v(0, 0.6, 0), 0.12, 1.4, 0.12, st0, st1, 0, 0, 0.5);
    for (let i = 0; i < 11; i++) { const l = 1.1 + (i % 3) * 0.15, x = -0.55 - i * 0.07, y = 1.35 - i * 0.04, rz = 0.9 - i * 0.12; box(tmpS, v(x, y, -0.02 + (i % 2) * 0.04), 0.05, l, 0.05, st0, st1, 0, 0, rz); if (i % 3 === 1) { const tip = v(x, y, 0).add(v(-Math.sin(-rz) * l / 2, Math.cos(-rz) * l / 2, 0)); spike(tmpG, tip, tip.clone().add(v(-Math.sin(-rz) * 0.12, Math.cos(-rz) * 0.12, 0)), 0.02, paleD, pale); } }
    for (const x of tmpS) s.push(x.applyMatrix4(M)); for (const x of tmpG) g.push(x.applyMatrix4(M));
    crack(g, r, v(-0.1, 0.78, 0.192), v(0.08, 0.05, 0.192), 5, 0.012, pale, paleD, v(1, 0, 0));
  });
  on(head, (s, g) => {
    // cracked stone halo on a short stone rod behind the head (two pieces broken out)
    const c = v(0, 0.34, -0.3), R = 0.36, N = 16;
    for (let i = 0; i < N; i++) {
      if (i === 3 || i === 11) continue;
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      K.seg(s, c.clone().add(v(Math.cos(a0) * R, Math.sin(a0) * R, 0)), c.clone().add(v(Math.cos(a1) * R * (i === 2 || i === 10 ? 0.93 : 1), Math.sin(a1) * R, 0)), 0.04, 0.04, st0, st1, 4);
      if (i % 4 === 1) K.seg(g, c.clone().add(v(Math.cos(a0) * R, Math.sin(a0) * R, 0.035)), c.clone().add(v(Math.cos(a1) * R * 0.96, Math.sin(a1) * R * 0.96, 0.035)), 0.008, 0.008, pale, paleD, 4);
    }
    K.seg(s, v(0, 0.12, -0.16), v(0, -0.02, -0.3), 0.035, 0.03, st0, st0, 4);
    // eyes peeking through cracks in the veil + stone tears running down
    let n = 0;
    for (const e of K.scatter(r, 40, 0.32, 0.36, 0.07)) {
      if (n >= 11) break;
      const x = e.x, y = 0.2 + e.y;
      if (Math.abs(Math.abs(x) - 0.07) < 0.05 && Math.abs(y - 0.22) < 0.05) continue;
      K.eyeAt(s, g, P, v(x, y, 0.222), v(0, 0, 1), 0.034 * e.s, r);
      if (n % 3 === 0) box(s, v(x, y - 0.07, 0.224), 0.008, 0.1, 0.006, dark);
      n++;
    }
    crack(g, r, v(-0.18, 0.4, 0.223), v(0.15, 0.0, 0.223), 5, 0.006, pale, paleD, v(0, 1, 0));
  });
  on(root, (s, g) => {
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, o = v(Math.sin(a) * 0.36, 0, Math.cos(a) * 0.29); spike(s, o.clone().add(v(0, 0.12, 0)), o.clone().multiplyScalar(1.45).add(v(0, 0.02 + (k % 2) * 0.05, 0)), 0.05, st0, dark, 4); }
    crack(g, r, v(0.1, 1.15, 0.277), v(-0.12, 0.1, 0.277), 6, 0.012, pale, paleD, v(1, 0, 0));
  });
  arms.forEach((sh, i) => claw(gk(sh)[0], P, v(0, -0.66, 0.03), ...hangDir(i ? 1 : -1), 0.34));
});

// ═════════════ 🐶 Toon Hound (v49 adult, on all 4s): cartoon devil horns, extra pie-cut eyes, longer overhanging fangs, back spikes, spade tail, paw claws ═════════════
form('toonHound', (model, { on, claw }) => {
  const { head, torso, front, back, tail, ears } = model.rig, tailTip = tail[tail.length - 1];
  const ink = col('#121014'), ink1 = col('#2a2630'), white = col('#f6f2e8'), red = col('#d01c24'), redG = col('#ff3a3a');
  const P = pal({ horn: ['#121014', '#3a1418', '#ff3a3a'], claw: ['#2a2622', '#8a8478', '#ffffff'] });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) K.horn(s, g, P, v(sd * 0.2, 0.32, 0.02), v(sd * 0.55, 1, 0.1), 0.36, 0.06, v(sd * 0.3, -0.2, -1), 0.6);
    // pie-cut cartoon eyes crowding the top of its head and its cheeks
    for (const [x, z] of [[-0.12, 0.12], [0.12, 0.1], [0, -0.04]]) toonEye(s, g, v(x, 0.322, z), v(0, 1, 0.3), 0.08, 0.1, white, ink, v(0, 0, -1));
    for (const sd of [-1, 1]) for (const [y, z] of [[0.2, 0.1], [0.08, -0.06]]) toonEye(s, g, v(sd * 0.232, y, z), v(sd, 0, 0.2), 0.07, 0.085, white, ink);
    // longer fangs hanging over the lower lip
    for (const x of [-0.13, -0.05, 0.05, 0.13]) spike(s, v(x, -0.06, 0.55), v(x * 1.05, -0.26, 0.57), 0.022, white, col('#ffffff'));
  });
  on(torso, (_s, g) => { for (let k = 0; k < 6; k++) { const z = 0.5 - k * 0.2, l = 0.2 - Math.abs(k - 2) * 0.02; spike(g, v(0, 0.38, z), v(0, 0.38 + l, z - l * 0.6), 0.05, ink, ink1, 3); } });
  ears.forEach(([e], i) => { const sd = i ? 1 : -1; on(e, (_s, g) => { for (let k = 0; k < 2; k++) spike(g, v(sd * 0.1, 0.04 + k * 0.08, 0), v(sd * 0.22, 0.08 + k * 0.08, 0), 0.025, ink, ink1, 3); }); });
  on(tailTip, (s, g) => { box(g, v(0, 0, -0.32), 0.2, 0.03, 0.2, ink, ink1, 0, Math.PI / 4, 0); box(g, v(0, 0.018, -0.32), 0.1, 0.01, 0.1, redG, red, 0, Math.PI / 4, 0); });
  [...front, ...back].forEach(({ p }) => claw(p, P, v(0, -0.03, 0.18), v(0, -0.25, 1), v(0, 1, 0), 0.26));
});

// ═════════════ 🎶 The Whistler (v49B re-fit): bone pan-pipes fanned on its back, its stovepipe hat grows taller and crooked
// with a band of eyes, a tattered brim, claws ═════════════
form('whistler', (model, { on, claw, r }) => {
  const X = model.rig, head = X.head, torso = X.torso;
  const bone0 = col('#a89c84'), bone1 = col('#e2d8c2'), hole = col('#0e0c0a'), blue = col('#bfd8ff'), hat0 = col('#141418'), hat1 = col('#2e2a2e'), strap = col('#3a2a1a');
  const P = pal({ claw: ['#cfc8b8', '#8a8070', '#2a2622'], eyes: ['#e8f0ff', '#c8d8ff', '#a8c0ff'], socket: '#0a0a10' });
  on(torso, (s, g) => {
    for (let i = 0; i < 7; i++) {
      const k = (i - 3) / 3, len = 0.85 + (1 - Math.abs(k)) * 0.6, a = v(k * 0.17, 0.8, -0.15), d = v(k * 0.45, 1, -0.25).normalize(), b = a.clone().addScaledVector(d, len);
      K.seg(s, a, b, 0.045, 0.04, bone0, bone1, 6);
      K.plate(s, b.clone().addScaledVector(d, 0.005), 0.065, 0.065, 0.01, hole, d, v(0, 0, -1));
      for (let h = 0; h < 3; h++) K.plate(g, a.clone().addScaledVector(d, len * (0.35 + h * 0.18)).add(v(0, 0, -0.042)), 0.022, 0.022, 0.006, blue, v(0, 0, -1));
    }
    box(s, v(0, 1.0, -0.135), 0.52, 0.07, 0.04, strap); box(s, v(0, 0.82, -0.13), 0.36, 0.06, 0.04, strap);
  });
  on(head, (s, g) => {
    box(g, v(0.04, 1.18, -0.01), 0.24, 0.3, 0.24, hat0, hat1, 0, 0, -0.18); box(g, v(0.13, 1.4, 0.0), 0.17, 0.26, 0.17, hat0, hat1, 0, 0, -0.42); box(g, v(0.24, 1.56, 0.01), 0.1, 0.16, 0.1, hat0, hat1, 0, 0, -0.8);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.2, x = Math.sin(a) * 0.23, z = Math.cos(a) * 0.22, l = 0.08 + (k % 3) * 0.06; spike(g, v(x, 0.47, z), v(x * 1.08, 0.47 - l, z * 1.08), 0.04, hat1, hat0, 3); }
    for (const [x, z, n] of [[-0.075, 0.142, [0, 0, 1]], [0.0, 0.142, [0, 0, 1]], [0.075, 0.142, [0, 0, 1]], [0.142, 0.06, [1, 0, 0]], [0.142, -0.06, [1, 0, 0]], [-0.142, 0.06, [-1, 0, 0]], [-0.142, -0.06, [-1, 0, 0]]]) K.eyeAt(s, g, P, v(x, 0.62, z), v(...n), 0.034, r);
  });
  X.hands.forEach((hd, i) => claw(hd, P, v(0, -0.1, 0.02), ...hangDir(i ? 1 : -1), 0.5));
});

// ═════════════ 🌾 The Harvester (v49B re-fit): a triple-bladed scythe with glowing edges, stitched glowing eyes all over the sack +
// a glowing sewn mouth, a wheat crown on its hood, a burning lantern + ember rags on its cross-post ═════════════
form('harvester', (model, { on, claw, r }) => {
  const X = model.rig, head = X.head, torso = X.torso;
  const steel0 = col('#4a4e52'), steel1 = col('#9aa0a6'), edge = col('#ff9a2a'), edge1 = col('#ffd080'), rope = col('#8a7048'), stitch = col('#1a120a'), straw = col('#c8a858'), straw1 = col('#8a7038'), rag = col('#5a2018'), iron = col('#2a2622');
  const P = pal({ claw: ['#3a2a1a', '#6a5038', '#c8b080'], eyes: ['#ffb040', '#ff9020', '#ffd060'], socket: '#140a04' });
  on(X.scythe, (s, g) => {
    // the same curling blade as the model (5 pieces), copied smaller lower down the snath; every edge glows
    const blade = (y0, k, solid) => {
      const p = v(0, y0, 0.02); let phi = -0.3;
      for (let i = 0; i < 5; i++) {
        const len = (0.34 - i * 0.025) * k, hgt = (0.15 - i * 0.022) * k, d = v(0, -Math.sin(phi), Math.cos(phi)), c = p.clone().addScaledVector(d, len / 2), n = v(0, -Math.cos(phi), -Math.sin(phi));
        if (solid) box(s, c, 0.03, hgt, len, steel0, steel1, phi);
        box(g, c.clone().addScaledVector(n, hgt * 0.5 + 0.004), 0.022, 0.02, len * 1.02, edge, edge1, phi);
        p.addScaledVector(d, len * 0.96); phi += 0.3;
      }
      if (solid) box(s, v(0, y0, 0.0), 0.09, 0.09, 0.09, rope);
    };
    blade(1.93, 1, false); blade(1.45, 0.78, true); blade(1.02, 0.6, true);
  });
  on(head, (s, g) => {
    let n = 0;
    for (const e of K.scatter(r, 40, 0.34, 0.4, 0.06)) {
      if (n >= 8) break;
      const x = e.x, y = 0.3 + e.y;
      if (Math.abs(Math.abs(x) - 0.088) < 0.07 && Math.abs(y - 0.31) < 0.06) continue;
      if (y < 0.2 || y > 0.52) continue;
      const sz = 0.028 * e.s;
      K.eyeAt(s, g, P, v(x, y, 0.202), v(0, 0, 1), sz, r);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) box(s, v(x + dx * sz * 1.3, y + dy * sz * 1.1, 0.206), dx ? 0.006 : 0.03, dy ? 0.006 : 0.03, 0.004, stitch);
      n++;
    }
    box(g, v(0, 0.155, 0.202), 0.32, 0.03, 0.008, edge, edge1); // the sewn mouth glows from inside
    for (let k = 0; k < 7; k++) box(s, v(-0.135 + k * 0.045, 0.155, 0.208), 0.008, 0.08, 0.005, stitch);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.17 - 0.04, top = v(x * 1.6, 1.12 + (k % 3) * 0.1, z * 1.5); spike(s, v(x, 0.66, z), top, 0.018, straw1, straw, 4); for (let w = 0; w < 4; w++) K.knob(s, v(x, 0.66, z).lerp(top, 0.7 + w * 0.08), 0.032, straw); }
  });
  on(torso, (s, g) => {
    for (const x of [-0.42, -0.3, 0.32, 0.45]) box(g, v(x, 0.82, -0.2), 0.07, 0.3 + Math.abs(x) * 0.2, 0.02, rag, rag.clone().multiplyScalar(0.6), 0, 0, x * 0.3);
    // a lantern hanging off the right end of the cross-bar, burning
    box(s, v(0.68, 0.95, -0.2), 0.02, 0.1, 0.02, iron);
    box(s, v(0.68, 0.86, -0.2), 0.13, 0.03, 0.13, iron); box(s, v(0.68, 0.68, -0.2), 0.13, 0.03, 0.13, iron);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(s, v(0.68 + dx * 0.055, 0.77, -0.2 + dz * 0.055), 0.015, 0.18, 0.015, iron);
    box(g, v(0.68, 0.77, -0.2), 0.08, 0.13, 0.08, edge, edge1);
  });
  claw(X.foreL, P, v(0, -0.62, 0.02), ...hangDir(-1), 0.42);
});

// ═════════════ 🌑 The Shroud: a crown of black thorns, a swarm of pale eyes inside the hood, a ragged high collar, bone claws ═════════════
form('shroud', (model, { on, claw, r }) => {
  const hood = model.head, body = hood.parent, arms = gk(body).slice(-2);
  const c0 = col('#07060a'), c1 = col('#1c1628'), vio = col('#8a6aff'), vio1 = col('#c8b8ff');
  const P = pal({ claw: ['#9a9488', '#d8d4c8', '#f0ece0'], eyes: ['#c8d0ff', '#e8ecff', '#9aa8ff', '#b8a8ff'], socket: '#020103' });
  on(hood, (s, g) => {
    for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4, base = v(Math.sin(a) * 0.3, 0.42 + Math.cos(a) * 0.12, 0.1 - Math.abs(a) * 0.08), dir = v(Math.sin(a) * 0.7, 1, -0.25), l = 0.35 + (1 - Math.abs(a) / 1.2) * 0.35; const tip = base.clone().addScaledVector(dir.normalize(), l); spike(g, base, tip, 0.04, c0, c1, 4); spike(g, tip.clone().addScaledVector(dir, -0.06), tip.clone().addScaledVector(dir, 0.05), 0.012, vio, vio1, 4); }
    let n = 0;
    for (const e of K.scatter(r, 50, 0.26, 0.3, 0.032)) {
      if (n >= 16) break;
      const x = e.x, y = 0.07 + e.y;
      if (Math.abs(Math.abs(x) - 0.05) < 0.035 && Math.abs(y - 0.11) < 0.035) continue;
      K.eyeAt(s, g, P, v(x, y, 0.283), v(0, 0, 1), 0.016 * e.s, r); n++;
    }
  });
  on(body, (_s, g) => { const s = g;
    for (let k = 0; k < 11; k++) { const a = Math.PI * 0.5 + (k / 10) * Math.PI * 1.0 + Math.PI * 0.25, o = v(Math.cos(a), 0, Math.sin(a)); const base = v(o.x * 0.42, 0.78, o.z * 0.3 - 0.02), tip = base.clone().add(v(o.x * 0.25, 0.4 + (k % 2) * 0.22, o.z * 0.25)); spike(s, base, tip, 0.07, c0, c1, 3); }
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) spike(s, v(sd * 0.55, 0.55 - k * 0.1, 0.05 - k * 0.15), v(sd * (0.85 + k * 0.1), -0.25 - k * 0.2, 0.0 - k * 0.15), 0.06, c1, c0, 3);
  });
  arms.forEach((a, i) => claw(gk(a)[0], P, v(0, -0.08, 0.02), ...hangDir(i ? 1 : -1), 0.5));
});

// ═════════════ 🗿 Lurking Gargoyle: amethyst crystals bursting from its stone, broken spiked wings with thumb hooks, a crystal third eye, tusks ═════════════
form('gargoyle', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, tk = gk(torso);
  const tailTip = lastLink(tk[0]), arms = [tk[1], tk[2]], wings = [tk[3], tk[4]], jaw = gk(head)[0];
  const stone0 = col('#4e4e4a'), stone1 = col('#8a8a84'), bone = col('#d8d0c0'), cry = col('#a45aff'), cryT = col('#f0d0ff');
  const P = pal({ claw: ['#3a3a38', '#7a7a74', '#d8d0c0'], eyes: ['#c87aff', '#e0b0ff'], socket: '#1a1020', horn: ['#3a3a38', '#6a6a64', '#c87aff'] });
  on(torso, (s, g) => {
    for (const sd of [-1, 1]) cluster(s, g, r, v(sd * 0.32, 0.92, 0.12), v(sd * 0.6, 1, -0.2), 0.42, 0.07, cry, cryT, 4, stone0);
    cluster(s, g, r, v(0, 0.55, -0.24), v(0, 0.5, -1), 0.4, 0.07, cry, cryT, 3, stone0);
    cluster(s, g, r, v(0.1, 0.2, -0.22), v(0.3, 0.2, -1), 0.3, 0.05, cry, cryT, 3, stone0);
    crack(g, r, v(-0.15, 0.7, 0.33), v(0.12, 0.1, 0.28), 5, 0.012, cry, cryT, v(1, 0, 0));
  });
  wings.forEach((base, i) => {
    const sd = i ? -1 : 1;
    on(base, (s, g) => { for (let k = 0; k < 3; k++) { const z = -0.12 - k * 0.18; spike(s, v(0, 0.04, z), v(sd * 0.04, 0.28 - k * 0.04, z - 0.1), 0.04, stone0, stone1, 4); } crystal(s, g, v(0, 0.04, -0.35), v(0, 1, -0.4), 0.22, 0.04, cry, cryT); });
    on(gk(base)[0], (s, g) => { K.horn(s, g, P, v(0, 0.02, 0), v(0, 1, 0.3), 0.32, 0.05, v(0, 0, 1), 0.7); for (let k = 0; k < 3; k++) spike(s, v(0, -0.02, -0.05 - k * 0.08), v(sd * 0.03, -0.25 - k * 0.1, -0.1 - k * 0.12), 0.035, stone1, stone0, 3); });
  });
  on(head, (s, g) => {
    crystal(s, g, v(0, 0.28, 0.22), v(0, 0.3, 1), 0.1, 0.05, cry, cryT);
    K.eyeAt(s, g, P, v(0, 0.36, 0.261), v(0, 0, 1), 0.045, r);
    for (const sd of [-1, 1]) K.horn(s, g, P, v(sd * 0.08, 0.34, 0.12), v(sd * 0.3, 1, -0.5), 0.32, 0.04, v(0, -0.3, -1), 0.4);
    for (const sd of [-1, 1]) cluster(s, g, r, v(sd * 0.2, 0.3, -0.18), v(sd * 0.4, 0.7, -1), 0.25, 0.04, cry, cryT, 3);
  });
  on(jaw, (s) => { for (const sd of [-1, 1]) K.tube(s, [v(sd * 0.1, 0.0, 0.24), v(sd * 0.13, 0.12, 0.28), v(sd * 0.11, 0.2, 0.25)], [0.025, 0.016, 0.003], [bone, bone, col('#ffffff')], 4); });
  on(tailTip, (s, g) => { crystal(s, g, v(0, 0, -0.15), v(0, 0.2, -1), 0.32, 0.06, cry, cryT); });
  arms.forEach((a, i) => claw(gk(a)[0], P, v(0, -0.42, 0.06), ...hangDir(i ? 1 : -1), 0.42));
});

// ═════════════ 🐀 Rat Mimicer: porcupine quills, lots of beady red eyes, huge overgrown buck teeth, spiked ears, long claws ═════════════
form('ratMimic', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, tk = gk(torso), arms = [tk[1], tk[2]], jaw = gk(head)[0];
  const q0 = col('#1e1814'), q1 = col('#e8dcc8'), tooth0 = col('#d8c070'), tooth1 = col('#fff0c0'), pink = col('#b87a7a');
  const P = pal({ claw: ['#a87070', '#d8c8a0', '#fff4d8'], eyes: ['#ff3030', '#ff1a1a', '#ff5a3a'], socket: '#100404' });
  on(torso, (s) => {
    const up = v(0, Math.cos(0.5), Math.sin(0.5)), zx = v(0, -Math.sin(0.5), Math.cos(0.5)), top = v(0, 0.72, 0.18).addScaledVector(up, 0.2);
    for (let i = 0; i < 26; i++) {
      const x = (r() - 0.5) * 0.56, t = (r() - 0.5) * 0.48, base = top.clone().addScaledVector(zx, t).add(v(x, 0, 0));
      const dir = up.clone().multiplyScalar(0.8).addScaledVector(zx, -0.75).add(v(x * 1.4, 0, 0)).normalize(), l = 0.3 + r() * 0.3;
      spike(s, base, base.clone().addScaledVector(dir, l), 0.018, q0, q1, 3);
    }
    for (let i = 0; i < 8; i++) { const x = (r() - 0.5) * 0.5, y = 0.3 + r() * 0.35, base = v(x, y, -0.22); spike(s, base, base.clone().add(v(x * 0.6, 0.15, -0.3 - r() * 0.15)), 0.016, q0, q1, 3); }
  });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) {
      for (const [y, z] of [[0.05, 0.2], [0.03, 0.3], [0.06, 0.4], [-0.04, 0.26]]) K.eyeAt(s, g, P, v(sd * 0.131, y, z), v(sd, 0, 0), 0.022, r);
      for (const [x, y] of [[0.05, 0.19], [0.18, 0.19], [0.18, 0.06]]) K.eyeAt(s, g, P, v(sd * x, y, 0.212), v(0, 0, 1), 0.024, r);
      K.tube(s, [v(sd * 0.03, -0.1, 0.48), v(sd * 0.035, -0.24, 0.53), v(sd * 0.03, -0.36, 0.48), v(sd * 0.02, -0.4, 0.42)], [0.03, 0.026, 0.016, 0.004], [tooth0, tooth0, tooth1, tooth1], 4);
      spike(s, v(sd * 0.23, 0.38, -0.04), v(sd * 0.36, 0.6, -0.08), 0.03, pink, q1, 3);
      spike(s, v(sd * 0.27, 0.3, -0.04), v(sd * 0.45, 0.4, -0.1), 0.025, pink, q1, 3);
    }
  });
  on(jaw, (s) => { for (const sd of [-1, 1]) spike(s, v(sd * 0.025, 0.0, 0.26), v(sd * 0.03, 0.14, 0.31), 0.022, tooth0, tooth1, 4); });
  arms.forEach((a, i) => claw(down(a, 0, 0), P, v(0, -0.08, 0.03), ...hangDir(i ? 1 : -1), 0.42));
});

// ═════════════ 🎭 Mask Stalker: a fan of collected blocky masks on black stalks behind its head, bone spikes, long claws ═════════════
form('maskStalker', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, tk = gk(torso), arms = [tk[1], tk[2]];
  const black = col('#0c0a0c'), black1 = col('#222026'), bone0 = col('#a8a090'), bone1 = col('#e2dccf'), hole = col('#000000'), pin = col('#ffffff'), crackC = col('#2a1a14');
  const P = pal({ claw: ['#0c0a0c', '#a8a090', '#efe8da'] });
  const SKINS = ['#e8c4a0', '#a8754e', '#f0d6c0', '#6e4a32', '#c8956c', '#d8a878'], HAIR = ['#3a2618', '#1a1410', '#d8b060', '#6a3a1a', '#2a2a2a', '#8a4a20'];
  on(head, (s, g) => {
    const masks = [[-1.45, 0.42], [-0.8, 0.46], [-0.2, 0.5], [0.45, 0.47], [1.1, 0.44], [1.6, 0.36]];
    masks.forEach(([ph, R], i) => {
      const c = v(Math.sin(ph) * R, 0.18 + Math.cos(ph) * R, -0.24 - (i % 2) * 0.05), sz = 0.22 + (i % 3) * 0.03, tilt = -ph * 0.4 + (r() - 0.5) * 0.5;
      K.tube(g, [v(Math.sin(ph) * 0.08, 0.18 + Math.cos(ph) * 0.1, -0.17), v(Math.sin(ph) * R * 0.55, 0.18 + Math.cos(ph) * R * 0.55, -0.24), c.clone().add(v(0, 0, -0.03))], [0.025, 0.018, 0.014], [black, black1, black], 4);
      const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * (i % 2 ? 1 : -1), 0, tilt)).setPosition(c), ts = [], tg = [], skin = col(SKINS[i % SKINS.length]);
      box(ts, v(0, 0, 0), sz, sz, 0.05, skin.clone().multiplyScalar(0.8), skin);
      box(ts, v(0, sz * 0.42, 0.003), sz, sz * 0.18, 0.055, col(HAIR[i % HAIR.length]));
      for (const sd of [-1, 1]) { box(ts, v(sd * sz * 0.22, sz * 0.02, 0.026), sz * 0.22, sz * 0.16, 0.004, hole); K.plate(tg, v(sd * sz * 0.22, sz * 0.02, 0.03), sz * 0.04, sz * 0.04, 0.004, pin); }
      box(ts, v(0, -sz * 0.3, 0.026), sz * 0.3, sz * 0.05, 0.004, col('#5a2a24'));
      if (i === 1 || i === 4) { box(ts, v(sz * 0.1, sz * 0.05, 0.028), 0.008, sz * 0.8, 0.004, crackC, crackC, 0, 0, 0.4); box(ts, v(sz * 0.2, -sz * 0.15, 0.028), 0.008, sz * 0.35, 0.004, crackC, crackC, 0, 0, -0.5); }
      for (const x of ts) s.push(x.applyMatrix4(M)); for (const x of tg) g.push(x.applyMatrix4(M));
    });
  });
  on(torso, (s) => {
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) spike(s, v(sd * (0.3 - k * 0.1), 1.0, -0.02), v(sd * (0.5 - k * 0.12), 1.32 - k * 0.08, -0.1), 0.035, bone0, bone1, 4);
    for (let k = 0; k < 5; k++) { const y = 0.36 + k * 0.14; spike(s, v(0, y, -0.12), v(0, y + 0.1, -0.32), 0.03, bone0, bone1, 4); }
  });
  arms.forEach((a, i) => claw(down(a, 0, 0), P, v(0, -0.1, 0.02), ...hangDir(i ? 1 : -1), 0.5));
});

// ═════════════ 🕳️ The Dark: a crown of black glass shards, a glowing white grin, eyes opening all over the smoke, hooked tendril claws ═════════════
form('theDark', (model, { on, claw, r, group }) => {
  const headP = model.head, root = headP.parent, tendrils = gk(root).filter((o) => o !== headP);
  const obs0 = col('#030205'), obs1 = col('#1e1630'), vio = col('#7a4aff'), vio1 = col('#d8c8ff'), white = col('#f4f2ff');
  const P = pal({ claw: ['#050407', '#2a2238', '#8a7ab0'], eyes: ['#ffffff', '#e8e4ff', '#d8d0ff'], socket: '#000000' });
  on(headP, (_s, g) => { const s = g;
    for (let k = 0; k < 9; k++) { const a = -1.3 + k * 0.325, base = v(Math.sin(a) * 0.2, 0.12, -0.05 + Math.cos(a) * 0.05), dir = v(Math.sin(a) * 0.55, 1, -0.2).normalize(), l = 0.4 + (1 - Math.abs(a) / 1.3) * 0.55; const tip = base.clone().addScaledVector(dir, l); K.seg(s, base, tip, 0.05, 0.0005, obs0, obs1, 4); K.seg(g, base.clone().addScaledVector(dir, l * 0.55).add(v(0, 0, 0.03)), tip.clone().add(v(0, 0, 0.012)), 0.006, 0.0005, vio, vio1, 4); }
    box(g, v(0, -0.15, 0.31), 0.36, 0.035, 0.01, white, white);
    for (let i = 0; i < 9; i++) { const x = -0.16 + i * 0.04, l = i % 2 ? 0.05 : 0.08; spike(g, v(x, -0.13, 0.318), v(x, -0.13 - l, 0.32), 0.012, white, white, 3); spike(g, v(x + 0.02, -0.17, 0.318), v(x + 0.02, -0.17 + l * 0.7, 0.32), 0.01, white, white, 3); }
    for (const sd of [-1, 1]) box(g, v(sd * 0.2, -0.11, 0.31), 0.06, 0.03, 0.01, white, white, 0, 0, sd * 0.5);
  });
  // eyes opening all over the smoke: put on the blob surfaces with rays from outside
  const blobs = root.children.filter((c) => c.isMesh && !c.isPoints && !c.userData.evo);
  root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), inv = K.relMatrix(root, group).invert();
  on(root, (s, g) => {
    let n = 0;
    for (let i = 0; i < 60 && n < 20; i++) {
      const a = (r() - 0.5) * 3.6, y = 0.45 + r() * 1.7, o = v(Math.sin(a) * 3, y, Math.cos(a) * 3);
      ray.set(o, v(-Math.sin(a), 0, -Math.cos(a))); ray.far = 4;
      const h = ray.intersectObjects(blobs, false)[0];
      if (!h || !h.face) continue;
      const p = h.point.clone().applyMatrix4(inv), nrm = h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(inv);
      if (p.y > 2.15 && Math.abs(p.x) < 0.25) continue;
      K.eyeAt(s, g, P, p.addScaledVector(nrm, 0.01), nrm, 0.06 + r() * 0.035, r); n++;
    }
  });
  tendrils.forEach((t, i) => { if (i % 2) return; const links = []; for (let o = t; o && gk(o).length; o = gk(o)[0]) links.push(o); claw(links[5] || links[links.length - 1], P, v(0, 0, 0.34), v(0, 0, 1), v(0, 1, 0), 0.4); });
});

// ═════════════ 🔔 The Bellmast: a bell spire on its crown, more cracked glowing bells + chains, eyes crowding inside the big bell, iron hooks ═════════════
form('bellmast', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, front = gk(head)[0];
  const tkk = gk(torso), arms = tkk.filter((o) => o !== neck).slice(-2);
  const iron = col('#2e2a28'), iron1 = col('#4a4440'), rust = col('#6a3a22'), rust1 = col('#8a5030'), br0 = col('#6a4a20'), br1 = col('#b08a40'), dark = col('#060403'), amb = col('#ffb050'), chainC = col('#4a4440');
  const P = pal({ claw: ['#3a2a20', '#7a4a2a', '#b8a080'], eyes: ['#ffd89a', '#ffc070', '#ffe8b8'], socket: '#060403' });
  on(head, (s, g) => {
    box(s, v(0, 1.55, -0.15), 0.12, 1.3, 0.12, iron, iron1);
    box(s, v(0, 1.75, -0.15), 1.1, 0.1, 0.12, iron, iron1);
    spike(s, v(0, 2.18, -0.15), v(0, 2.7, -0.15), 0.09, iron1, rust1, 4);
    for (const sd of [-1, 1]) { spike(s, v(sd * 0.5, 1.8, -0.15), v(sd * 0.62, 2.12, -0.15), 0.05, iron1, rust1, 4); bell(s, g, v(sd * 0.42, 1.7, -0.15), 0.2, br0, br1, dark, amb); chain(s, v(sd * 0.98, 0.96, -0.15), v(sd * 0.06, 2.05, -0.15), 0.32, 0.1, chainC); }
    bell(s, g, v(0, 2.05, -0.15), 0.28, br0, br1, dark, amb);
    for (const x of [-0.72, 0.7]) bell(s, g, v(x, 0.84, -0.15), 0.2, br0, br1, dark, amb);
    for (const x of [-0.28, 0.25]) { chain(s, v(x, 0.84, -0.12), v(x, 0.25, -0.1), 0, 0.09, chainC); bell(s, g, v(x, 0.25, -0.1), 0.12, br0, br1, dark, null); }
  });
  on(front, (s, g) => {
    let n = 0;
    for (const e of K.scatter(r, 40, 0.8, 0.8, 0.09)) {
      if (n >= 10) break;
      if (Math.hypot(Math.abs(e.x) - 0.19, e.y - 0.04) < 0.1 || Math.hypot(e.x, e.y) > 0.42) continue;
      K.eyeAt(s, g, P, v(e.x, -1.02, e.y), v(0, -1, 0), 0.05 * e.s, r, v(0, 0, 1)); n++;
    }
    crack(g, r, v(0.02, -0.2, 0.31), v(0.06, -1.12, 0.61), 6, 0.02, amb, col('#ff7a20'), v(1, 0, 0));
    crack(g, r, v(-0.32, -0.55, 0.37), v(-0.4, -1.1, 0.61), 3, 0.016, amb, col('#ff7a20'), v(0, 1, 0));
  });
  on(torso, (s, g) => {
    chain(s, v(-0.7, 2.36, 0.12), v(0.28, 0.2, 0.18), 0.15, 0.1, chainC);
    chain(s, v(0.7, 2.36, 0.12), v(-0.28, 0.2, 0.18), 0.25, 0.1, chainC);
    for (const sd of [-1, 1]) { bell(s, g, v(sd * 0.72, 2.27, 0.12), 0.16, br0, br1, dark, amb); for (let k = 0; k < 3; k++) spike(s, v(sd * (0.62 + k * 0.1), 2.55, -0.04), v(sd * (0.66 + k * 0.16), 2.85 - k * 0.06, -0.08), 0.045, iron, rust1, 4); }
  });
  arms.forEach((a, i) => claw(down(a, 0, 0), P, v(0, -0.14, 0.03), ...hangDir(i ? 1 : -1), 0.8));
});

// ═════════════ 🖤 Smudgegrin: ink tendrils curling off its back, an ink-splash crown, white brush-slash eyes, more drips, ink claws ═════════════
form('smudgegrin', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, hips = torso.parent, root = hips.parent;
  const arms = gk(torso).filter((o) => o !== neck);
  const ink = col('#06060a'), ink1 = col('#1c1c2c'), gloss = col('#3a3a58'), white = col('#f4f0e6');
  const P = pal({ claw: ['#06060a', '#16162a', '#4a4a70'] });
  on(torso, (_s, g) => { const s = g;
    for (const [sd, y, k] of [[-1, 0.85, 1], [1, 0.82, 1], [-1, 0.42, 0.75], [1, 0.45, 0.8]]) {
      const b = v(sd * 0.16, y, -0.2), pts = [b, b.clone().add(v(sd * 0.2, 0.32, -0.22).multiplyScalar(k)), b.clone().add(v(sd * 0.45, 0.78, -0.45).multiplyScalar(k)), b.clone().add(v(sd * 0.65, 0.92, -0.25).multiplyScalar(k)), b.clone().add(v(sd * 0.78, 0.72, -0.08).multiplyScalar(k))];
      K.tube(s, pts, [0.1 * k, 0.085 * k, 0.06 * k, 0.04 * k, 0.015], [ink, ink1, ink, gloss, ink], 6);
      K.knob(s, pts[4].clone().add(v(0, -0.06, 0)), 0.035 * k, ink1); spike(s, pts[4], pts[4].clone().add(v(0, -0.2 * k, 0)), 0.018, ink, ink1);
    }
  });
  on(head, (_s, g) => { const s = g;
    for (let k = 0; k < 8; k++) { const a = -1.3 + k * 0.37, base = v(Math.sin(a) * 0.22 + 0.04, 0.62, Math.cos(a) * 0.12 - 0.04), tip = base.clone().add(v(Math.sin(a) * 0.18, 0.18 + (k % 3) * 0.1, (r() - 0.5) * 0.12)); spike(s, base, tip, 0.04, ink, gloss, 5); K.knob(s, tip, 0.025, ink1); }
    for (let k = 0; k < 9; k++) { const x = -0.28 + k * 0.07, z = 0.22 - (k % 3) * 0.08, l = 0.16 + ((k * 5) % 4) * 0.07; spike(s, v(x, 0.03, z), v(x, 0.03 - l, z), 0.025, ink, ink1, 4); K.knob(s, v(x, 0.03 - l * 0.85, z), 0.028, ink1); }
    for (const [x, y, rz, w] of [[-0.21, 0.52, 0.5, 0.12], [0.22, 0.53, -0.45, 0.11], [-0.24, 0.33, -0.3, 0.08], [0.23, 0.31, 0.4, 0.09], [0.0, 0.56, 0.1, 0.07]]) { box(g, v(x, y, 0.284), w, 0.022, 0.008, white, white, 0, 0, rz); box(s, v(x, y - 0.06, 0.283), 0.02, 0.09, 0.008, ink); }
  });
  arms.forEach((a, i) => {
    on(a, (_s, g) => { const s = g; for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.05, l = 0.12 + k * 0.05; spike(s, v(x, -0.4, 0.08), v(x, -0.4 - l, 0.09), 0.02, ink, ink1); } });
    claw(down(a, 0, 1), P, v(0, -0.26, 0.01), ...hangDir(i ? 1 : -1), 0.44);
  });
  on(root, (_s, g) => { const s = g;
    for (const [x, z, rad] of [[0.1, 0.05, 0.62], [-0.55, -0.35, 0.38], [0.6, 0.45, 0.34], [-0.4, 0.55, 0.26], [0.7, -0.4, 0.22], [-0.85, 0.1, 0.16]]) { const c = K.paint(new THREE.CylinderGeometry(rad, rad, 0.02, 9), (tc) => tc.copy(ink)); c.rotateY(rad * 7); c.translate(x, 0.014, z); s.push(c); }
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + 0.3, b = v(Math.cos(a) * 0.75, 0.02, Math.sin(a) * 0.6), h = 0.25 + (k % 3) * 0.12; K.tube(s, [b, b.clone().add(v(0, h * 0.6, 0)), b.clone().add(v(-Math.cos(a) * 0.1, h, -Math.sin(a) * 0.1))], [0.06, 0.035, 0.005], [ink, ink1, gloss], 5); }
  });
});

// ═════════════ 🕷️ Stiltskull: branching wooden antlers, melted candles on its head, more carved red eyes, iron nails, long fangs, spiked feet ═════════════
form('stiltskull', (model, { on, r }) => {
  const head = model.head, hub = head.parent, hips = gk(hub).filter((o) => o !== head), jaw = gk(head)[0];
  const w0 = col('#8a7a5e'), w1 = col('#d8c8a8'), iron = col('#2e2a28'), iron1 = col('#5a524c'), wax = col('#efe6d0'), wax1 = col('#d8ccb0'), dark = col('#0a0604'), red = col('#ff2a1a'), tooth = col('#e8dcc0');
  const P = pal({ eyes: ['#ff2a1a', '#ff4a20', '#ff1a10'], socket: '#0a0604' });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) antler(s, g, v(sd * 0.45, 1.5, -0.15), [v(sd * 0.72, 2.1, -0.3), v(sd * 1.15, 2.6, -0.36), v(sd * 1.38, 3.15, -0.2)], 0.13, w0, w1,
      [[1, v(sd * 0.1, 1, 0.6), 0.5], [2, v(-sd * 0.2, 1, 0.3), 0.55], [2, v(sd, 0.4, -0.3), 0.45], [3, v(sd * 0.2, 0.6, 0.8), 0.3]], iron1, false);
    for (const [x, z, h] of [[-0.25, 0.3, 0.3], [0.1, 0.45, 0.2], [0.35, 0.1, 0.35], [-0.5, -0.35, 0.22], [0.15, -0.45, 0.28]]) { K.seg(s, v(x, 1.5, z), v(x, 1.5 + h, z), 0.055, 0.05, wax1, wax, 6); flame(g, v(x, 1.5 + h + 0.01, z), 0.14, 0.035); box(s, v(x + 0.05, 1.5 + h * 0.4, z), 0.03, h * 0.6, 0.03, wax); }
    for (const [x, y, sz] of [[-0.58, 1.28, 0.1], [0.6, 1.25, 0.09], [0, 1.3, 0.08], [-0.6, 0.8, 0.08], [0.6, 0.85, 0.09], [0, 0.86, 0.07]]) K.eyeAt(s, g, P, v(x, y, 0.755), v(0, 0, 1), sz, r);
    for (const sd of [-1, 1]) for (const [z, y] of [[0.25, 1.1], [-0.3, 0.9]]) K.eyeAt(s, g, P, v(sd * 0.755, y, z), v(sd, 0, 0), 0.08, r);
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) spike(s, v(sd * 0.76, 0.75 + k * 0.22, 0.45 - k * 0.15), v(sd * 1.02, 0.8 + k * 0.24, 0.5 - k * 0.15), 0.035, iron, iron1, 4);
    for (let k = 0; k < 5; k++) { const x = -0.5 + k * 0.25; spike(s, v(x, 1.44, 0.8), v(x * 1.05, 1.62, 0.98), 0.03, iron, iron1, 4); }
    for (const x of [-0.45, 0.45, -0.27, 0.27]) spike(s, v(x, 0.38, 0.77), v(x, Math.abs(x) > 0.3 ? -0.05 : 0.08, 0.84), 0.05, w1, tooth, 4);
  });
  on(jaw, (s) => { for (const x of [-0.36, 0.36, -0.54, 0.54]) spike(s, v(x, 0.04, 1.36), v(x, Math.abs(x) > 0.4 ? 0.28 : 0.36, 1.46), 0.045, w1, tooth, 4); });
  hips.forEach((hip) => on(down(hip, 0, 0, 0), (s) => { for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, o = v(Math.cos(a), 0, Math.sin(a)); K.tube(s, [v(0, -3.38, 0), v(0, -3.45, 0).addScaledVector(o, 0.16), v(0, -3.57, 0).addScaledVector(o, 0.26), v(0, -3.62, 0).addScaledVector(o, 0.22)], [0.05, 0.04, 0.025, 0.004], [iron, iron1, iron1, iron], 4); } }));
});

// ═════════════ 🟢 The Grinning Reed: the grin grows even wider (a third row + teeth round the cheeks), cattail crown, more sunken eyes, reed blades ═════════════
form('grinningReed', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, torso = neck.parent, arms = gk(torso).filter((o) => o !== neck);
  const tooth0 = col('#d8cea0'), tooth1 = col('#f4eccc'), gum = col('#3a2418'), stalk = col('#4a5a22'), stalk1 = col('#7a8a3a'), cat = col('#5a3a1e'), cat1 = col('#7a5030'), fluff = col('#e8ff9a'), blade = col('#6a7a30');
  const P = pal({ claw: ['#4a5222', '#6a6a40', '#1a1a10'], eyes: ['#e8ff9a', '#c8f070', '#f4ffc0'], socket: '#0a0c04' });
  on(head, (s, g) => {
    box(s, v(0, -0.13, 0.17), 0.66, 0.16, 0.12, gum);
    for (let k = 0; k < 6; k++) box(s, v(-0.3 + k * 0.12, -0.13, 0.235 - Math.abs(k - 2.5) * 0.016), 0.105, 0.13, 0.06, tooth0, tooth1);
    for (const sd of [-1, 1]) for (const [y, hgt] of [[0.185, 0.15], [0.03, 0.13], [-0.13, 0.12]]) for (const [x, z, ry] of [[0.42, 0.17, 0.55], [0.47, 0.08, 0.9]]) box(s, v(sd * x, y, z), 0.09, hgt * 0.92, 0.05, tooth0, tooth1, 0, sd * ry, 0);
    for (const sd of [-1, 1]) box(s, v(sd * 0.45, 0.03, 0.1), 0.08, 0.5, 0.18, gum, gum, 0, sd * 0.7, 0);
    for (const [x, y] of [[-0.17, 0.53], [0.17, 0.52], [-0.05, 0.57], [0.05, 0.575], [-0.15, 0.43], [0.15, 0.44]]) K.eyeAt(s, g, P, v(x, y, 0.213), v(0, 0, 1), 0.018, r);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3, b = v(Math.cos(a) * 0.14, 0.6, Math.sin(a) * 0.12 - 0.02), top = b.clone().add(v(Math.cos(a) * 0.25, 0.65 + (k % 3) * 0.15, Math.sin(a) * 0.2)); K.seg(s, b, top, 0.018, 0.014, stalk, stalk1, 4); const ce = top.clone().add(v(Math.cos(a) * 0.03, 0.2, Math.sin(a) * 0.03)); K.seg(s, top, ce, 0.045, 0.04, cat, cat1, 6); K.seg(g, ce, ce.clone().add(v(0, 0.1, 0)), 0.012, 0.0005, fluff, fluff, 4); }
  });
  on(torso, (s) => { for (let k = 0; k < 6; k++) { const y = 0.2 + k * 0.13, sd = k % 2 ? 1 : -1; spike(s, v(sd * 0.05, y, -0.09), v(sd * 0.2, y + 0.3, -0.35), 0.035, blade, stalk1, 3); } });
  arms.forEach((a, i) => claw(down(a, 0, 0), P, v(0, -0.1, 0.01), ...hangDir(i ? 1 : -1), 0.45));
});

// ═════════════ 🦂 Manyhand: more arms rising out of its back with grasping hands, a hand-claw stinger tail, a ring of eyes, bone knee spurs ═════════════
form('manyhand', (model, { on, claw, r }) => {
  const head = model.head, body = head.parent, bk = gk(body), tailTip = lastLink(bk[0]), hips = bk.filter((o) => o !== head && o !== bk[0]);
  const ch0 = col('#0e0c12'), ch1 = col('#2a2632'), bone0 = col('#b8b0a0'), bone1 = col('#e2dacb'), nail = col('#1a1418'), tooth = col('#e8e0d0');
  const P = pal({ claw: ['#b8b0a0', '#d8d0c0', '#1a1418'], eyes: ['#cfe4ff', '#a8c8ff', '#e8f4ff'], socket: '#04040a' });
  const hand = (s, wrist, upd, out, sc) => {
    const u = upd.clone().normalize(), o = out.clone().normalize(), f = new THREE.Vector3().crossVectors(o, u).normalize();
    K.seg(s, wrist, wrist.clone().addScaledVector(u, 0.1 * sc), 0.05 * sc, 0.06 * sc, bone0, bone1, 4);
    const palm = wrist.clone().addScaledVector(u, 0.1 * sc);
    for (let k = 0; k < 4; k++) { const b = palm.clone().addScaledVector(f, (k - 1.5) * 0.04 * sc), d = u.clone().addScaledVector(f, (k - 1.5) * 0.35).normalize(), m = b.clone().addScaledVector(d, 0.14 * sc), t = m.clone().addScaledVector(d, 0.1 * sc).addScaledVector(o, -0.05 * sc); K.tube(s, [b, m, t], [0.018 * sc, 0.015 * sc, 0.01 * sc], [bone0, bone1, bone1], 4); spike(s, t, t.clone().addScaledVector(o, -0.05 * sc).addScaledVector(u, -0.03 * sc), 0.009 * sc, nail, nail, 3); }
    const tb = palm.clone().addScaledVector(f, -0.07 * sc); K.tube(s, [tb, tb.clone().addScaledVector(f, -0.07 * sc).addScaledVector(u, 0.06 * sc)], [0.018 * sc, 0.01 * sc], [bone0, bone1], 4);
  };
  on(body, (s, g) => {
    for (const [sd, z, h] of [[-1, 0.32, 1], [1, 0.3, 0.95], [-1, -0.22, 0.85], [1, -0.26, 0.9]]) {
      const b = v(sd * 0.16, 0.22, z), e = v(sd * 0.36, 0.22 + 0.42 * h, z + 0.05), w = v(sd * 0.42, 0.22 + 0.85 * h, z + 0.12);
      K.seg(g, b, e, 0.06, 0.045, ch0, ch1, 5); K.knob(g, e, 0.06, ch1); K.seg(s, e, w, 0.04, 0.035, bone0, bone1, 4);
      hand(s, w, v(sd * 0.15, 1, 0.15), v(sd, 0, 0), 1.3);
    }
  });
  on(head, (s, g) => {
    let n = 0;
    for (const e of K.scatter(r, 60, 0.5, 0.14, 0.03)) { if (n >= 10) break; const x = e.x, y = 0.22 + e.y; if ([[-0.14, 0.22], [0.14, 0.22], [-0.07, 0.26], [0.07, 0.26], [-0.2, 0.16], [0.2, 0.16]].some(([a, b]) => Math.hypot(a - x, b - y) < 0.045)) continue; K.eyeAt(s, g, P, v(x, y, 0.292), v(0, 0, 1), 0.02 * e.s, r); n++; }
    for (const sd of [-1, 1]) { for (const [y, z] of [[0.12, 0.2], [0.04, 0.12], [0.15, 0.05]]) K.eyeAt(s, g, P, v(sd * 0.251, y, z), v(sd, 0, 0), 0.022, r); K.tube(s, [v(sd * 0.2, 0.09, 0.3), v(sd * 0.21, -0.05, 0.36), v(sd * 0.14, -0.14, 0.34)], [0.025, 0.016, 0.003], [tooth, tooth, tooth], 4); }
  });
  hips.forEach((hip) => on(down(hip, 0, 0), (s) => { spike(s, v(0, 0.05, 0), v(-0.05, 0.3, 0), 0.04, bone0, bone1, 4); }));
  claw(tailTip, P, v(0, 0.02, -0.04), v(0, 0.45, -1), v(0, 1, 0.3), 0.48);
});

// ═════════════ 😈 Red Stilt: a crown of ivory horns, extra slit eyes, a row of tall back spikes, a devil tail, elbow spurs, long claws ═════════════
form('redStilt', (model, { on, claw, r }) => {
  const head = model.head, neckP = head.parent, torso = neckP.parent, arms = gk(torso).filter((o) => o !== neckP);
  const red0 = col('#5a1410'), red1 = col('#9a2a20'), iv0 = col('#a89878'), iv1 = col('#ece0c4');
  const P = pal({ horn: ['#9a8a6a', '#e8dcc0', '#ffe8a0'], claw: ['#7a1a14', '#1a1010', '#e8dcc0'], eyes: ['#ffd23a', '#ffb81a', '#ffe060'], socket: '#1a0404' });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) {
      K.horn(s, g, P, v(sd * 0.14, 0.33, -0.08), v(sd * 0.5, 0.45, -1), 0.6, 0.05, v(0, 1, -0.2), 0.55);
      K.horn(s, g, P, v(sd * 0.07, 0.38, 0.1), v(sd * 0.25, 1, 0.65), 0.2, 0.025, v(0, 0.2, 1), 0.5);
      K.horn(s, g, P, v(sd * 0.17, 0.18, -0.06), v(sd, -0.15, -0.35), 0.32, 0.035, v(0, -0.4, 1), 0.8);
      K.eyeAt(s, g, P, v(sd * 0.1, 0.165, 0.152), v(0, 0, 1), 0.022, r);
      K.eyeAt(s, g, P, v(sd * 0.035, 0.31, 0.152), v(0, 0, 1), 0.018, r);
    }
    spike(s, v(0, -0.08, 0.15), v(0, -0.22, 0.22), 0.04, red1, iv1, 4);
  });
  on(torso, (s, g) => {
    for (let k = 0; k < 5; k++) { const y = 0.3 + k * 0.15, l = 0.22 + (k > 1 && k < 4 ? 0.2 : 0.1); K.horn(s, g, P, v(0, y, -0.12), v(0, 0.45, -1), l, 0.035, v(0, 1, 0), 0.5); }
    const tp = [v(0, 0.02, -0.1), v(0, -0.28, -0.32), v(0, -0.65, -0.48), v(0.08, -0.98, -0.45), v(0.2, -1.12, -0.28)];
    K.tube(s, tp, [0.045, 0.035, 0.028, 0.02, 0.015], [red1, red0, red1, red0, red1], 5);
    box(s, v(0.24, -1.15, -0.22), 0.14, 0.14, 0.025, red0, red1, 0.9, 0.4, Math.PI / 4);
  });
  arms.forEach((a, i) => { on(gk(a)[0], (s) => spike(s, v(0, 0, -0.04), v(0, 0.08, -0.3), 0.035, iv0, iv1, 4)); claw(down(a, 0, 0), P, v(0, -0.12, 0.01), ...hangDir(i ? 1 : -1), 0.42); });
});

// ═════════════ 🐐 The Stilt Ram: a second battering-ram horn pair + a charging spike, rows of goat eyes, bone spine, knee spurs, spiked hooves ═════════════
form('stiltRam', (model, { on, r }) => {
  const head = model.head, neck = head.parent, body = neck.parent, legs = gk(body).filter((o) => o !== neck).slice(1);
  const h0 = col('#6a5a44'), h1 = col('#d8ccb0'), bone0 = col('#b8ae98'), bone1 = col('#efe6d2'), thorn0 = col('#2a1e14'), thorn1 = col('#6a5038'), amber = col('#ffb43a'), sock = col('#140a04'), hoof = col('#1a1410');
  const P = pal({ horn: ['#6a5a44', '#c8bc9c', '#ffd890'] });
  on(head, (s, g) => {
    for (const sd of [-1, 1]) {
      K.horn(s, g, P, v(sd * 0.11, 0.2, 0.22), v(sd * 0.55, 0.6, 1), 0.6, 0.075, v(0, -1, 0.2), 0.85);
      for (const [y, z, sz] of [[0.0, 0.34, 0.034], [-0.02, 0.44, 0.03], [-0.12, 0.4, 0.028], [0.11, 0.0, 0.034]]) goatEye(s, g, v(sd * (z > 0.2 ? 0.132 : 0.172), y, z), v(sd, 0, 0), sz, amber, sock);
    }
    K.horn(s, g, P, v(0, 0.13, 0.34), v(0, 0.35, 1), 0.42, 0.06, v(0, 1, 0), 0.25);
  });
  on(body, (s) => {
    for (let k = 0; k < 7; k++) { const z = 0.55 - k * 0.18, l = 0.25 + (k % 2) * 0.12; spike(s, v(0, 0.32, z), v(0, 0.32 + l, z - 0.12), 0.045, bone0, bone1, 4); }
    for (const [x, y, z] of [[0.37, 0.05, 0.3], [-0.37, -0.05, -0.2], [0.36, -0.1, -0.45], [-0.36, 0.12, 0.45]]) for (let k = 0; k < 4; k++) { const b = v(x, y + (k - 1.5) * 0.06, z + (k % 2) * 0.07); spike(s, b, b.clone().add(v(Math.sign(x) * 0.14, (k - 1.5) * 0.04, (k % 2 ? 0.05 : -0.05))), 0.02, thorn0, thorn1, 3); }
  });
  legs.forEach((a) => {
    on(gk(a)[0], (s) => spike(s, v(0, 0, -0.05), v(0, 0.12, -0.3), 0.04, bone0, bone1, 4));
    on(down(a, 0, 0), (s) => { for (const sd of [-1, 1]) spike(s, v(sd * 0.04, 0.0, 0.08), v(sd * 0.06, -0.04, 0.22), 0.03, hoof, bone0, 4); });
  });
});

// ═════════════ 🎄 Christmas Hound: reindeer antlers wrapped in fairy lights, icicle spine + fangs, icy eyes along the snout, more collar bells, ice claws ═════════════
form('christmasHound', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, body = neck.parent, jaw = gk(head)[0], collar = gk(neck)[1];
  const legs = gk(body).filter((o) => o !== neck).slice(6, 8);
  const an0 = col('#4a3424'), an1 = col('#8a6a4a'), wire = col('#1a3a1a'), ice0 = col('#8ac8e8'), ice1 = col('#e8f8ff'), gold0 = col('#8a6a18'), gold1 = col('#e8c040'), dark = col('#1a1208');
  const BULBS = ['#ff4a4a', '#4aff7a', '#ffd23a', '#5ab4ff', '#ff8ad8'].map(col);
  const P = pal({ claw: ['#6aa8d0', '#bfe6ff', '#ffffff'], eyes: ['#bfe6ff', '#9ad8ff', '#e8f8ff'], socket: '#04080c' });
  on(head, (s, g) => {
    let bi = 0;
    for (const sd of [-1, 1]) {
      const beam = [v(sd * 0.06, 0.16, 0.0), v(sd * 0.16, 0.38, -0.06), v(sd * 0.3, 0.6, -0.04), v(sd * 0.38, 0.8, 0.06)];
      antler(s, g, beam[0], beam.slice(1), 0.032, an0, an1, [[1, v(sd * 0.1, 0.3, 1), 0.16], [2, v(-sd * 0.2, 1, -0.4), 0.18], [2, v(sd, 0.6, 0.2), 0.16], [3, v(sd * 0.1, 1, -0.6), 0.14]], null);
      for (let k = 0; k < 6; k++) { const t = 0.15 + k * 0.15, i = Math.min(2, Math.floor(t * 3)), p = beam[i].clone().lerp(beam[i + 1], t * 3 - i).add(v(sd * 0.03, 0, (k % 2 ? 0.03 : -0.03))); K.seg(s, p, p.clone().add(v(0, -0.05, 0)), 0.006, 0.006, wire, wire, 3); box(g, p.clone().add(v(0, -0.07, 0)), 0.035, 0.05, 0.035, BULBS[bi % 5], BULBS[bi % 5]); bi++; }
    }
    for (const sd of [-1, 1]) { spike(s, v(sd * 0.05, -0.09, 0.43), v(sd * 0.05, -0.22, 0.45), 0.016, ice0, ice1, 4); for (const z of [0.22, 0.3, 0.38]) K.eyeAt(s, g, P, v(sd * 0.091, 0.0, z), v(sd, 0, 0), 0.018, r); K.eyeAt(s, g, P, v(sd * 0.05, 0.135, 0.152), v(0, 0, 1), 0.02, r); }
  });
  on(jaw, (s) => { for (const sd of [-1, 1]) spike(s, v(sd * 0.05, 0.02, 0.26), v(sd * 0.05, 0.12, 0.27), 0.014, ice0, ice1, 4); });
  on(body, (s, g) => {
    for (let k = 0; k < 7; k++) { const z = 0.42 - k * 0.18, l = 0.12 + (k % 2) * 0.08 + (k > 1 && k < 5 ? 0.05 : 0); spike(s, v(0, 0.3, z), v(0, 0.3 + l * 0.75, z - l * 0.3), 0.028, ice0, ice1, 4); K.seg(g, v(0, 0.3 + l * 0.6, z - l * 0.24), v(0, 0.3 + l * 0.85, z - l * 0.34), 0.008, 0.0005, ice1, col('#ffffff'), 4); }
    const pts = [v(-0.26, -0.15, 0.55), v(0.27, 0.0, 0.3), v(-0.27, 0.16, 0.0), v(0.25, -0.1, -0.25), v(-0.2, -0.12, -0.55)];
    for (let i = 0; i < pts.length - 1; i++) K.seg(s, pts[i], pts[i + 1], 0.01, 0.01, wire, wire, 3);
    pts.forEach((p, i) => box(g, p, 0.06, 0.09, 0.06, BULBS[(i + 2) % 5], BULBS[(i + 2) % 5], 0.3, 0, 0.3 * (i % 2 ? 1 : -1)));
  });
  on(collar, (s, g) => { for (const [x, z] of [[-0.12, 0.05], [0.12, 0.05], [-0.09, -0.1], [0.09, -0.1]]) bell(s, g, v(x, -0.02, z), 0.035, gold0, gold1, dark, null); });
  legs.forEach((a, i) => claw(down(a, 0, 0), P, v(0, 0, 0.12), v((i ? 1 : -1) * 0.3, 0, 1), v(0, 1, 0), 0.24));
});

// ═════════════ 🎅 Santa Krampus: a bundle of birch switches on its back, chains + bells, a naughty-list scroll, spiked hat, eyes glowing in the sack ═════════════
form('santaKrampus', (model, { on, claw, r }) => {
  const head = model.head, neck = head.parent, chest = neck.parent, torso = chest.parent, ck = gk(chest), arms = [ck[0], ck[1]], sack = down(ck[2], 0), hat = gk(head)[0];
  const birch = col('#e8e4dc'), birchD = col('#2a2420'), ribbon = col('#b01c24'), ribbon1 = col('#d83038'), chainC = col('#5a5048'), gold0 = col('#8a6a18'), gold1 = col('#e8c040'), dark = col('#0a0604'), parch = col('#e8d8b0'), parch1 = col('#c8b088'), inkC = col('#3a2a1a'), seal = col('#ff3a2a'), spikeC = col('#1a1414'), spike1 = col('#4a3a3a');
  const P = pal({ claw: ['#1a1414', '#3a2e2a', '#d8ccb8'], eyes: ['#ff8a2a', '#ff6a1a', '#ffb040'], socket: '#100404' });
  on(chest, (s, g) => {
    for (let k = 0; k < 11; k++) {
      const a = (k / 10 - 0.5) * 1.1, base = v(-0.35 + Math.sin(a) * 0.05, 0.25, -0.45), tip = v(-0.35 + Math.sin(a) * 0.55, 1.75 + Math.cos(a * 2) * 0.2, -0.62 - (k % 3) * 0.05);
      for (let j = 0; j < 5; j++) { const p0 = base.clone().lerp(tip, j / 5), p1 = base.clone().lerp(tip, (j + 1) / 5), c = j % 2 ? birchD : birch; K.seg(s, p0, p1, 0.024 - j * 0.003, 0.021 - j * 0.003, c, j % 2 ? birch : birch, 4); }
      if (k % 3 === 0) { const m = base.clone().lerp(tip, 0.75); spike(s, m, m.clone().add(v(Math.sin(a) * 0.2, 0.12, -0.05)), 0.01, birch, birchD, 3); }
    }
    box(s, v(-0.35, 0.65, -0.47), 0.24, 0.1, 0.16, ribbon, ribbon1); for (const sd of [-1, 1]) box(s, v(-0.35 + sd * 0.1, 0.7, -0.56), 0.14, 0.09, 0.03, ribbon, ribbon1, 0, 0, sd * 0.6);
    bell(s, g, v(-0.35, 0.6, -0.57), 0.06, gold0, gold1, dark, null);
    chain(s, v(-0.62, 0.92, -0.3), v(0.35, 0.25, -0.38), 0.12, 0.09, chainC);
    chain(s, v(0.62, 0.92, 0.3), v(-0.4, 0.1, 0.38), 0.15, 0.09, chainC);
    for (const t of [0.3, 0.6]) { const p = v(0.62, 0.92, 0.3).lerp(v(-0.4, 0.1, 0.38), t); p.y -= 0.15 * 4 * t * (1 - t); bell(s, g, p.add(v(0, -0.02, 0.03)), 0.06, gold0, gold1, dark, null); }
    for (const [x, y] of [[-0.12, 0.55], [0.12, 0.58]]) K.eyeAt(s, g, P, v(x, y, 0.352), v(0, 0, 1), 0.03, r);
  });
  on(torso, (s, g) => {
    chain(s, v(-0.42, 0.12, 0.39), v(0.1, 0.1, 0.39), 0.45, 0.08, chainC); chain(s, v(0.15, 0.12, 0.39), v(0.45, 0.1, 0.3), 0.3, 0.08, chainC);
    bell(s, g, v(-0.16, -0.24, 0.42), 0.07, gold0, gold1, dark, null);
    // the naughty list: a long scroll hanging off the belt, a glowing wax seal at the top
    let y = 0.08;
    for (let k = 0; k < 4; k++) { const h = 0.26; box(s, v(0.3, y - h / 2, 0.41 + (k % 2) * 0.02), 0.2, h, 0.012, parch1, parch, (k % 2 ? 0.12 : -0.12)); for (let l = 0; l < 3; l++) box(s, v(0.3 - 0.02 + (l % 2) * 0.03, y - 0.06 - l * 0.07, 0.42 + (k % 2) * 0.02), 0.12 - (l % 2) * 0.04, 0.012, 0.004, inkC); y -= h; }
    K.knob(g, v(0.3, 0.06, 0.425), 0.04, seal);
  });
  on(hat, (s) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, x = Math.sin(a) * 0.34, z = Math.cos(a) * 0.3; spike(s, v(x, 0.05, z), v(x * 1.35, 0.28 + (k % 2) * 0.08, z * 1.35), 0.035, spikeC, spike1, 4); } });
  on(head, (s, g) => { for (const [x, y, sz] of [[-0.08, 0.5, 0.028], [0.08, 0.5, 0.028], [-0.22, 0.29, 0.024], [0.22, 0.29, 0.024]]) K.eyeAt(s, g, P, v(x, y, 0.283), v(0, 0, 1), sz, r); });
  on(sack, (s, g) => { for (const [p, n] of [[v(0.401, 0.25, -0.1), v(1, 0, 0)], [v(0.401, -0.05, -0.32), v(1, 0, 0)], [v(-0.05, 0.3, -0.551), v(0, 0, -1)], [v(0.18, -0.1, -0.551), v(0, 0, -1)], [v(-0.2, -0.05, -0.551), v(0, 0, -1)]]) K.eyeAt(s, g, P, p, n, 0.04, r); });
  arms.forEach((a, i) => claw(down(a, 0, 0), P, v(0, -0.2, 0.04), ...hangDir(i ? 1 : -1), 0.62));
});

// ═════════════ 🔮 Death Globe: an ice-crystal crown, brass spider legs with ice hooks, icicles under the base, eyes orbiting in the storm, glowing glass cracks ═════════════
form('deathGlobe', (model, { on, r }) => {
  const head = model.head, bob = head.parent, rings = gk(bob).filter((o) => o !== head).slice(-4);
  const br0 = col('#6a4a20'), br1 = col('#d8b060'), ice0 = col('#6ac8e8'), ice1 = col('#e8fbff'), cyan = col('#6affe0'), cyan1 = col('#d8fff8');
  const P = pal({ eyes: ['#7affe6', '#5ae8ff', '#b8fff4'], socket: '#020408' });
  const R = 0.62, cy = 0.98;
  on(bob, (s, g) => {
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, p = 0.28 + (k % 2) * 0.22, n = v(Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a)); crystal(s, g, v(0, cy, 0).addScaledVector(n, R * 0.97), n.clone().add(v(0, 0.6, 0)), 0.32 + (1 - (k % 2)) * 0.18, 0.06, ice0, ice1); }
    crystal(s, g, v(0, cy + R * 0.98, 0), v(0, 1, 0), 0.55, 0.07, ice0, ice1);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const d = v(sx, 0, sz).normalize(), at = (rr, y) => v(d.x * rr, y, d.z * rr);
      const pts = [at(0.5, 0.12), at(0.8, 0.32), at(1.05, -0.05), at(1.0, -0.25)];
      K.tube(s, pts, [0.045, 0.035, 0.025, 0.012], [br0, br1, br1, br0], 5); K.knob(s, pts[1], 0.05, br1); K.knob(s, pts[2], 0.035, br1);
      K.seg(g, pts[3], at(0.88, -0.34), 0.012, 0.0005, ice0, ice1, 4);
    }
    for (let k = 0; k < 12; k++) { const t = k / 12, side = Math.floor(t * 4), f = t * 4 - side, edge = [[v(-0.42, 0, 0.42), v(0.42, 0, 0.42)], [v(0.42, 0, 0.42), v(0.42, 0, -0.42)], [v(0.42, 0, -0.42), v(-0.42, 0, -0.42)], [v(-0.42, 0, -0.42), v(-0.42, 0, 0.42)]][side], p = edge[0].clone().lerp(edge[1], f + 0.12); spike(s, p, p.clone().add(v(0, -0.1 - (k % 3) * 0.06, 0)), 0.022, ice0, ice1, 4); }
    for (let c = 0; c < 6; c++) {
      let a = r() * Math.PI * 2, b = (r() - 0.3) * 1.0, prev = null;
      for (let k = 0; k < 7; k++) { const p = v(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(R * 1.006).add(v(0, cy, 0)); if (prev) K.seg(g, prev, p, 0.006, 0.005, cyan, cyan1, 3); prev = p; a += (r() - 0.5) * 0.35; b += (r() - 0.5) * 0.3; }
    }
  });
  rings.forEach((ring, i) => { if (i !== 1 && i !== 2) return; const rad = 0.2 + (i % 2) * 0.18 + 0.03; on(ring, (s, g) => { for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + i, n = v(Math.cos(a), 0, Math.sin(a)); K.eyeAt(s, g, P, n.clone().multiplyScalar(rad), n, 0.032, r); } }); });
});
