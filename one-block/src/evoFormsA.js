// 🧬 v48 per-monster EVO forms, part A (see evoParts.js: EVO_KIT, applyEvo). id -> form(model, S, glowMat, added, clawGroups, info)
// Kid (Issue #41): "why did you do the same designs evo for all monsters". Every monster here gets its OWN evolved look that
// grows out of what it already is (its theme, silhouette and trick). Parts are authored in each pivot's LOCAL space and
// merged per pivot (1 solid + 1 glowing mesh), so they follow the animation; applyEvo caches them per monster type.
// No blood (red/amber glow only), no strobe (glowMat pulses slowly in applyEvo).
// NOTE: EVO_KIT is only touched INSIDE functions (evoParts.js imports this file, so it is not ready at load time).
import { EVO_KIT } from './evoParts.js';

export const EVO_FORMS_A = {};

// ───────── small kit on top of EVO_KIT ─────────
const kids = (o) => (o ? o.children.filter((c) => c.isGroup && !c.userData.evo) : []);
const G = (o, ...idx) => { for (const i of idx) o = kids(o)[i]; return o; };
function pal(o = {}) {
  const { col } = EVO_KIT;
  const d = {
    horn0: '#1c1118', horn1: '#5a1430', hornTip: '#ff3a6e', claw0: '#3a2830', claw1: '#b4a593', clawTip: '#f6eedc',
    tooth0: '#bfb294', tooth1: '#fffaf0', socket: '#0c0408', eyes: ['#ff2a2a', '#ff6a1e', '#ffb52a'], mouth: '#d01c10', ...o,
  };
  const S = {};
  for (const k in d) S[k] = Array.isArray(d[k]) ? d[k].map(col) : col(d[k]);
  return S;
}
// a drawer for one pivot: every primitive takes LOCAL (pivot-space) points [x, y, z] or Vector3s
function rig(model, id) {
  const { THREE, v3, relMatrix, rng, seedOf, makeBuckets, addClaw, basisOf } = EVO_KIT;
  const group = model.group, B = makeBuckets(group), r = rng(seedOf('evoA:' + id));
  const drawers = new Map(), claws = [];
  const V = (a) => (Array.isArray(a) ? v3(a[0], a[1], a[2]) : a.clone());
  const C = (c) => (c?.isColor ? c : new THREE.Color(c));
  function on(pivot) {
    if (!pivot) return null;
    let d = drawers.get(pivot);
    if (d) return d;
    const s = [], g = [], K = EVO_KIT;
    const L = (glow) => (glow ? g : s);
    d = {
      pivot, s, g, M: relMatrix(pivot, group),
      seg(a, b, r0, r1, c0, c1 = c0, sides = 4, glow = false) { K.seg(L(glow), V(a), V(b), r0, r1, C(c0), C(c1), sides); return d; },
      spike(a, b, rr, c0, c1 = c0, glow = false, sides = 4) { K.seg(L(glow), V(a), V(b), rr, 0.0004, C(c0), C(c1), sides); return d; },
      // a tapered tube through points (Catmull-Rom); tipGlow = the last bit glows in that colour
      curve(pts, r0, r1, c0, c1 = c0, { n = 8, sides = 5, glow = false, tipGlow = null, pow = 1 } = {}) {
        const cv = new THREE.CatmullRomCurve3(pts.map(V)), P = cv.getPoints(n), c0c = C(c0), c1c = C(c1);
        for (let i = 0; i < n; i++) {
          const a = i / n, b = (i + 1) / n, last = i === n - 1 && tipGlow;
          const ra = r0 + (r1 - r0) * Math.pow(a, pow), rb = r0 + (r1 - r0) * Math.pow(b, pow);
          K.seg(last ? g : L(glow), P[i], P[i + 1], Math.max(ra, 0.0005), Math.max(rb, 0.0004), last ? C(tipGlow).clone().multiplyScalar(0.6) : c0c.clone().lerp(c1c, a), last ? C(tipGlow) : c0c.clone().lerp(c1c, b), sides);
        }
        return d;
      },
      box(p, w, h, dd, c, rot = [0, 0, 0], glow = false) {
        const geo = K.paint(new THREE.BoxGeometry(w, h, dd), (tc) => tc.copy(C(c)));
        geo.applyMatrix4(new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), v3(1, 1, 1)));
        L(glow).push(geo); return d;
      },
      // a box from a to b (a beam / plank / bar)
      bar(a, b, w, h, c, glow = false) {
        const A = V(a), Bv = V(b), dir = Bv.clone().sub(A), len = dir.length(); if (len < 1e-5) return d;
        const geo = K.paint(new THREE.BoxGeometry(w, h, len), (tc) => tc.copy(C(c)));
        const z = dir.normalize(), up = Math.abs(z.y) > 0.95 ? v3(1, 0, 0) : v3(0, 1, 0), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
        geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.clone().add(Bv).multiplyScalar(0.5)));
        L(glow).push(geo); return d;
      },
      oct(p, rr, c, glow = false, sc = [1, 1, 1]) {
        const geo = K.paint(new THREE.OctahedronGeometry(rr, 0), (tc) => tc.copy(C(c)));
        geo.scale(...sc); const P = V(p); geo.translate(P.x, P.y, P.z); L(glow).push(geo); return d;
      },
      // a crystal: fat in the middle, pointed tip
      crystal(base, dir, len, w, c0, c1 = c0, glow = false, sides = 6) {
        const A = V(base), D = V(dir).normalize(), mid = A.clone().addScaledVector(D, len * 0.35), tip = A.clone().addScaledVector(D, len);
        K.seg(L(glow), A, mid, w * 0.55, w, C(c0), C(c1), sides); K.seg(L(glow), mid, tip, w, 0.0004, C(c1), C(c1).clone().lerp(new THREE.Color(1, 1, 1), 0.3), sides);
        return d;
      },
      // a thin two-sided triangle (membranes, leaves, tatters, glass)
      tri(a, b, c, col, glow = false, col2 = null) {
        const A = V(a), Bv = V(b), Cc = V(c), c0 = C(col), c1 = C(col2 || col);
        const pos = [A, Bv, Cc, A, Cc, Bv].flatMap((p) => [p.x, p.y, p.z]);
        const cs = [c0, c0, c1, c0, c1, c0].flatMap((q) => [q.r, q.g, q.b]);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
        geo.computeVertexNormals(); L(glow).push(geo); return d;
      },
      quad(a, b, c, e, col, glow = false, col2 = null) { d.tri(a, b, c, col, glow, col2); d.tri(a, c, e, col, glow, col2); return d; },
      eye(p, n, sz, S, up = [0, 1, 0]) { K.eyeAt(s, g, S, V(p), V(n), sz, r, V(up)); return d; },
      horn(base, dir, len, rr, bend, S, curl = 0.45) { K.horn(s, g, S, V(base), V(dir), len, rr, V(bend), curl); return d; },
      knob(p, rr, c, glow = false) { K.knob(L(glow), V(p), rr, C(c)); return d; },
      // a ring of short segments (gaps = every n-th piece missing)
      ring(center, normal, R, rr, n, c, glow = false, gap = 0) {
        const Cn = V(center), N = V(normal).normalize(), a = Math.abs(N.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0), X = a.clone().cross(N).normalize(), Y = N.clone().cross(X);
        const at = (k) => Cn.clone().addScaledVector(X, Math.cos(k) * R).addScaledVector(Y, Math.sin(k) * R);
        for (let i = 0; i < n; i++) { if (gap && i % gap === gap - 1) continue; const k0 = (i / n) * Math.PI * 2, k1 = ((i + 1) / n) * Math.PI * 2; K.seg(L(glow), at(k0), at(k1), rr, rr, C(c), C(c), 4); }
        return d;
      },
      // the kid's hooked claw (its own little group, curls when attacking): at + forward + up in LOCAL space
      claw(at, fwd, up, len, S) { claws.push({ pivot, at: V(at), fwd: V(fwd), up: V(up), len, S }); return d; },
      P: (x, y, z) => v3(x, y, z).applyMatrix4(d.M),
    };
    drawers.set(pivot, d);
    return d;
  }
  return {
    group, r, on, V,
    finish(glowMat, added, clawGroups) {
      for (const d of drawers.values()) {
        const b = B.get(d.pivot);
        for (const geo of d.s) { geo.applyMatrix4(d.M); b.solid.push(geo); }
        for (const geo of d.g) { geo.applyMatrix4(d.M); b.glow.push(geo); }
      }
      B.finish(glowMat, added);
      for (const c of claws) {
        const M = relMatrix(c.pivot, group), at = c.at.clone().applyMatrix4(M), f = c.fwd.clone().transformDirection(M), u = c.up.clone().transformDirection(M);
        addClaw(group, c.pivot, c.S, at, basisOf(f, u), c.len, clawGroups, added, glowMat);
      }
    },
  };
}
// points scattered over a rectangle without overlapping (eye clusters)
const spread = (r, n, w, h, minD) => EVO_KIT.scatter(r, n, w, h, minD);
const lerpN = (a, b, t) => a + (b - a) * t;

// ═════════════ 🌫️ Fogwalker → frost-bone wraith: rib cage + cold heart lantern, a broken ice halo, needle fingers ═════════════
EVO_FORMS_A.fogwalker = function fogwalker(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'fogwalker'), g = model.group;
  const root = G(g, 0), hips = G(root, 0), torso = G(hips, 2), head = model.head;
  const armA = [G(torso, 0), G(torso, 1)], armB = armA.map((a) => G(a, 0));
  const bone0 = '#59636e', bone1 = '#c9d6e2', ice = '#bfefff', iceD = '#6fb6e0';
  const S = pal({ socket: '#0a1420', eyes: ['#dff6ff', '#9fdcff', '#bfe9ff'] });
  const t = R.on(torso);
  // the rib cage pokes out of the fog: 4 pairs of curved ribs + a sternum, a glowing cold heart inside
  for (let k = 0; k < 4; k++) {
    const y = 1.18 - k * 0.2, w = 0.36 - k * 0.025;
    for (const sd of [-1, 1]) t.curve([[sd * 0.05, y, -0.24], [sd * w, y + 0.02, -0.12], [sd * (w + 0.02), y - 0.06, 0.1], [sd * 0.09, y - 0.13, 0.27]], 0.028, 0.02, bone0, bone1, { n: 6 });
  }
  t.seg([0, 1.25, 0.27], [0, 0.48, 0.25], 0.035, 0.025, bone1, bone0);
  t.oct([0, 0.86, 0.16], 0.13, ice, true, [1, 1.4, 0.7]).oct([0, 0.86, 0.16], 0.2, iceD, false, [0.6, 0.9, 0.3]);
  // icy spikes up the spine
  for (let k = 0; k < 5; k++) t.crystal([0, 1.3 - k * 0.2, -0.22], [0, 0.4, -1], 0.22 + (k === 1 ? 0.12 : 0.05 * (2 - Math.abs(k - 2))), 0.04, iceD, ice);
  // tattered fog shrouds hanging from the shoulders
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = sd * (0.22 + k * 0.08), z = -0.1 + k * 0.08, L = 0.9 - k * 0.2;
    t.tri([x - 0.07, 1.38, z], [x + 0.07, 1.38, z], [x + sd * 0.05, 1.38 - L, z - 0.12], '#a9b8c8', false, '#5d6a78');
  }
  // head: a broken halo of long ice shards, a glowing crack down the face, three pairs of stacked eyes
  const h = R.on(head);
  for (let k = 0; k < 7; k++) {
    const a = -1.15 + (k / 6) * 2.3, len = 0.42 + (k % 2 ? 0.18 : 0) + (k === 3 ? 0.25 : 0);
    if (k === 5) continue; // a missing shard: it is broken
    h.crystal([Math.sin(a) * 0.16, 0.74, -0.08], [Math.sin(a) * 1.1, Math.cos(a) * 1.2, -0.35], len, 0.045, iceD, ice);
  }
  h.ring([0, 0.62, -0.17], [0, 0.15, 1], 0.34, 0.014, 16, ice, true, 5);
  h.box([0, 0.36, 0.205], 0.022, 0.42, 0.01, ice, [0, 0, 0.08], true).box([0.03, 0.62, 0.205], 0.016, 0.12, 0.01, ice, [0, 0, -0.4], true);
  for (const [y, sz] of [[0.64, 0.032], [0.4, 0.028], [0.28, 0.022]]) for (const sd of [-1, 1]) h.eye([sd * 0.09, y, 0.215], [0, 0, 1], sz, S);
  // forearms: 4 long ice needle fingers (instead of hands)
  armB.forEach((b, i) => {
    const d = R.on(b), sd = i ? 1 : -1;
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * 0.045;
      d.curve([[x, -1.0, 0], [x * 1.6, -1.35, 0.06], [x * 2.2 + sd * 0.02, -1.7, 0.16 + Math.abs(k - 1.5) * 0.03], [x * 2.4, -1.86, 0.28]], 0.022, 0.003, bone0, bone1, { n: 6, tipGlow: ice });
    }
    for (let k = 0; k < 3; k++) d.crystal([sd * 0.08, -0.25 - k * 0.3, -0.04], [sd * 1, 0.25, -0.4], 0.16, 0.025, iceD, ice);
  });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.fogwalker.noParts = true;

// ═════════════ 🦴 Pale Crawler → crooked spider-crawler (kid: "standing like a gorilla … its back its crooked") ═════════════
// Low body, a twisted spine arched high and bent to one side with vertebrae poking out, ribs, long spider legs with
// high knees; keeps the v46 face full of eyes, needle fangs and hooked claws. It RE-POSES the legs, so it runs per
// monster (see FORCE below) and keeps its own geometry cache.
const CRAWL = { drop: null };
EVO_FORMS_A.paleCrawler = function paleCrawler(model, S, glowMat, added, clawGroups) {
  const { body, head, jaw, hands } = model.parts;
  buildCrawler(model, body, head, jaw, hands, S, glowMat, added, clawGroups);
};
// runs for EVERY Pale Crawler (also when the parts come from the cache): re-pose the legs + hide the old body
EVO_FORMS_A.paleCrawler.prepare = function (model) {
  const { THREE } = EVO_KIT;
  const group = model.group, { body, hands } = model.parts;
  const legs = hands.map((h) => { const el = h.parent, hip = el.parent; return { el, hip, x: Math.sign(hip.position.x) || 1 }; });
  // legs rise steeply to a HIGH knee then reach far down to the ground; the body sinks low
  const base = model.update;
  let drop = CRAWL.drop ?? 0;
  const pose = () => { for (const l of legs) { l.hip.rotation.z += l.x * 0.62; l.el.rotation.z += -l.x * 0.52; } body.position.y -= drop; body.rotation.x += 0.06; };
  model.update = function (dt, s) { base.call(this, dt, s); pose(); };
  pose(); group.updateMatrixWorld(true);
  if (CRAWL.drop == null) { /* measure once how far the body must drop so the hands stand on the ground */
    const y = hands.reduce((a, h) => a + new THREE.Vector3().setFromMatrixPosition(EVO_KIT.relMatrix(h, group)).y, 0) / hands.length;
    drop = CRAWL.drop = Math.max(0, y - 0.035); body.position.y -= drop; group.updateMatrixWorld(true);
  }
  // hide the old straight table-top body (the crooked one replaces it)
  for (const c of body.children) if (c.isMesh && !c.userData.evo) c.visible = false;
};
const pathOf = (o, group) => { const p = []; for (let c = o; c && c !== group; c = c.parent) p.unshift(c.parent.children.indexOf(c)); return p; };
const byPath = (group, path) => { let o = group; for (const i of path) { o = o?.children[i]; if (!o) return null; } return o; };
function recordOwn(group, list, glowMat) {
  return list.map((o) => ({ path: pathOf(o.parent, group), claw: o.isGroup, pos: o.position.clone(), quat: o.quaternion.clone(), meshes: (o.isGroup ? o.children : [o]).map((me) => ({ geo: me.geometry, glow: me.material === glowMat, shadow: me.castShadow })) }));
}
function replayOwn(group, rec, glowMat, added, clawGroups) {
  const { THREE } = EVO_KIT;
  const pivots = rec.map((r) => byPath(group, r.path));
  if (pivots.some((p) => !p)) return false;
  rec.forEach((r, i) => {
    if (!pivots[i]) return;
    const ms = r.meshes.map((d) => { const me = new THREE.Mesh(d.geo, d.glow ? glowMat : ownSolid()); me.castShadow = d.shadow; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true; return me; });
    let o = ms[0];
    if (r.claw) { o = new THREE.Group(); o.userData.evo = true; ms.forEach((m) => o.add(m)); clawGroups.push(o); }
    o.position.copy(r.pos); o.quaternion.copy(r.quat); pivots[i].add(o); added.push(o);
  });
  return true;
}
function buildCrawler(model, body, head, jaw, hands, S, glowMat, added, clawGroups) {
  const { v3, THREE } = EVO_KIT;
  const R = rig(model, 'paleCrawler'), b = R.on(body), r = R.r;
  const pale = '#ddd5cd', mid = '#c4bab1', dark = '#8f857e', boneT = '#efe6da';
  // the crooked spine: from the pelvis up into a high, twisted hump, bent to the left, then down to the neck
  const spine = [[0, 0.06, -0.72], [0.05, 0.3, -0.5], [0.13, 0.56, -0.22], [0.16, 0.62, 0.02], [0.08, 0.48, 0.26], [-0.04, 0.24, 0.46], [0, 0.04, 0.64]].map((p) => v3(...p));
  const cv = new THREE.CatmullRomCurve3(spine), N = 14, P = cv.getPoints(N);
  for (let i = 0; i < N; i++) {
    const a = i / N, rr = 0.07 + 0.075 * Math.sin(Math.PI * Math.min(1, a * 1.15));
    b.seg(P[i], P[i + 1], rr, 0.07 + 0.075 * Math.sin(Math.PI * Math.min(1, (i + 1) / N * 1.15)), mid, pale, 6);
  }
  // vertebrae poking out of the back: knobs + crooked spikes that twist along the spine
  for (let i = 1; i < N; i++) {
    const p = P[i], tan = cv.getTangent(i / N), side = v3(1, 0, 0), up = tan.clone().cross(side).normalize().negate();
    if (up.y < 0) up.negate();
    const tw = (i / N - 0.4) * 1.4, outv = up.clone().applyAxisAngle(tan, tw).normalize();
    const rr = 0.07 + 0.075 * Math.sin(Math.PI * Math.min(1, (i / N) * 1.15));
    const at = p.clone().addScaledVector(outv, rr * 0.8);
    b.knob(at, 0.05, pale);
    const len = 0.1 + 0.16 * Math.sin(Math.PI * i / N) + (i % 3 === 0 ? 0.08 : 0);
    b.spike(at, at.clone().addScaledVector(outv, len).add(v3((r() - 0.5) * 0.06, 0, -0.06)), 0.032, mid, boneT);
    if (i % 2 === 0) for (const sd of [-1, 1]) { const q = p.clone().add(v3(sd * rr * 0.8, rr * 0.3, 0)); b.spike(q, q.clone().add(v3(sd * 0.09, 0.05, -0.05)), 0.02, mid, boneT); }
  }
  // ribs: thin curved bones hanging from the hump down to a narrow belly
  for (let k = 0; k < 6; k++) {
    const p = cv.getPoint(0.3 + k * 0.08), w = 0.17 + 0.05 * Math.sin(k);
    for (const sd of [-1, 1]) b.curve([p.clone().add(v3(sd * 0.05, -0.02, 0)), p.clone().add(v3(sd * w, -0.12, 0)), p.clone().add(v3(sd * (w - 0.04), -0.32 + k * 0.01, 0.02)), v3(p.x * 0.3 + sd * 0.04, -0.05, p.z + 0.03)], 0.022, 0.015, pale, dark, { n: 5, sides: 4 });
  }
  // pelvis + shoulder blades (where the legs join), a sagging belly
  b.box([0, 0.04, -0.6], 0.34, 0.2, 0.28, mid, [0.2, 0, 0]).box([0, 0.08, 0.45], 0.36, 0.2, 0.26, mid, [-0.25, 0.1, 0.05]);
  for (const sd of [-1, 1]) b.box([sd * 0.16, 0.24, 0.32], 0.05, 0.26, 0.24, pale, [-0.5, 0, sd * 0.45]);
  b.seg([0, -0.02, -0.45], [0, -0.06, 0.3], 0.07, 0.08, dark, mid, 6);
  // a few crooked hooked horns from the hump (kept from v46, now on the twisted back)
  for (const [i, sd] of [[0.42, 1], [0.5, -1], [0.62, 1]]) { const p = cv.getPoint(i); b.horn(p.clone().add(v3(sd * 0.08, 0.1, 0)), [sd * 0.6, 1, -0.3], 0.3, 0.035, [sd * 0.2, -0.1, -1], S, 0.7); }
  // the face full of eyes, needle fangs + red glow mouth (v46, the kid liked these)
  const h = R.on(head), j = R.on(jaw);
  for (const sd of [-1, 1]) h.horn([sd * 0.13, 0.17, 0.22], [sd * 0.55, 0.55, -1], 0.46, 0.045, [sd * 0.2, 1, 0], S, 0.55);
  const eye = (x, y, z, n, sz) => h.eye([x, y, z], n, sz, S, n[1] > 0.5 ? [0, 0, 1] : [0, 1, 0]);
  for (const e of spread(r, 44, 0.28, 0.21, 0.019)) eye(e.x, 0.045 + e.y, 0.576, [0, 0, 1], 0.016 * e.s);
  for (const sd of [-1, 1]) for (const e of spread(r, 20, 0.36, 0.2, 0.021)) eye(sd * 0.152, 0.035 + e.y, 0.38 + e.x, [sd, 0, 0], 0.017 * e.s);
  for (const e of spread(r, 18, 0.3, 0.28, 0.022)) eye(e.x, 0.192, 0.3 + e.y, [0, 1, 0], 0.017 * e.s);
  h.box([0, -0.134, 0.38], 0.25, 0.012, 0.34, S.mouth, [0, 0, 0], true);
  for (let i = 0; i < 7; i++) { const x = -0.125 + i * (0.25 / 6), tl = i % 2 === 0 ? 0.14 : 0.08; h.spike([x, -0.12, 0.555], [x * 1.1, -0.12 - tl, 0.565], i % 2 === 0 ? 0.02 : 0.014, S.tooth0, S.tooth1); }
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) h.spike([sd * 0.14, -0.12, 0.47 - i * 0.08], [sd * 0.15, -0.21 + i * 0.02, 0.47 - i * 0.08], 0.014, S.tooth0, S.tooth1);
  j.box([0, 0.012, 0.18], 0.21, 0.01, 0.34, S.mouth, [0, 0, 0], true);
  for (let i = 0; i < 6; i++) { const x = -0.105 + i * 0.042, tl = i % 2 === 1 ? 0.12 : 0.07; j.spike([x, 0, 0.37], [x * 1.1, tl, 0.375], i % 2 ? 0.018 : 0.013, S.tooth0, S.tooth1); }
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) j.spike([sd * 0.12, 0, 0.3 - i * 0.08], [sd * 0.125, 0.07 - i * 0.012, 0.3 - i * 0.08], 0.013, S.tooth0, S.tooth1);
  // legs: knobbly knees with a backward spur, thin bony ridges along the long shins
  for (const hd of hands) {
    const el = hd.parent, hip = el.parent, e = R.on(el), hp = R.on(hip);
    hp.box([0, 0.36, 0], 0.11, 0.5, 0.11, mid);
    e.knob([0, 0, 0], 0.085, pale).spike([0, 0.02, 0], [0, -0.2, -0.12], 0.04, mid, boneT);
    for (let k = 0; k < 4; k++) e.spike([0, 0.25 + k * 0.22, -0.035], [0, 0.31 + k * 0.22, -0.11], 0.018, mid, boneT);
    // the kid's claws on all four hands, digging into the ground
    const M = EVO_KIT.relMatrix(hd, model.group), at = v3(0, 0, 0.04).applyMatrix4(M);
    const f = v3(Math.sign(at.x) * 0.7, 0, Math.sign(at.z) * 0.8 + 0.25).transformDirection(M.clone().invert());
    R.on(hd).claw([0, 0.01, 0.04], f, [0, 1, 0], 0.72, S);
  }
  R.finish(glowMat, added, clawGroups);
}

// ═════════════ 🎩 Grin Toon → "Encore": a tall crooked double top hat ringed with eyes, a second grin, claws through the gloves ═════════════
EVO_FORMS_A.grinToon = function grinToon(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'grinToon'), g = model.group;
  const bounce = G(g, 0, 0), torso = G(bounce, 2), head = model.head, hat = G(head, 0);
  const hands = [G(torso, 1), G(torso, 2)].map((sh) => G(sh, 0, 0, 0, 0));
  const ink = '#141414', grey = '#6a6a6a', white = '#f2f2ee';
  const S = pal({ socket: '#050505', eyes: ['#ffffff', '#f4f4f4', '#e8e8e8'], claw0: '#1a1a1a', claw1: '#bdbdbd', clawTip: '#ffffff', tooth0: '#d8d8d0', tooth1: '#ffffff', mouth: '#f4f4f4' });
  // hat: a second, taller crown stacked crooked on top, a band of cartoon eyes, a spring with a glowing ball
  const ht = R.on(hat);
  ht.box([0.04, 0.78, 0], 0.46, 0.5, 0.42, ink, [0, 0.15, 0.18]).box([0.08, 1.04, 0], 0.62, 0.05, 0.56, ink, [0, 0.15, 0.22]).box([0.03, 0.62, 0], 0.48, 0.07, 0.44, grey, [0, 0.15, 0.18]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, x = Math.sin(a) * 0.27, z = Math.cos(a) * 0.25;
    ht.eye([x, 0.3, z], [Math.sin(a), 0, Math.cos(a)], 0.05, S);
  }
  ht.curve([[0.14, 1.06, 0], [0.24, 1.2, 0.05], [0.1, 1.32, -0.05], [0.26, 1.46, 0.03], [0.14, 1.6, 0]], 0.02, 0.018, grey, white, { n: 10 }).knob([0.14, 1.66, 0], 0.07, white, true);
  // head: two more stacked pairs of pie-cut eyes, curly ink horns, big cartoon teeth on the grin
  const h = R.on(head);
  for (const [y, s] of [[0.74, 0.62], [0.3, 0.5]]) for (const sd of [-1, 1]) {
    const x = sd * (y > 0.5 ? 0.13 : 0.34);
    h.box([x, y, 0.418], 0.14 * s / 0.62, 0.2 * s / 0.62, 0.02, white).box([x, y - 0.025, 0.43], 0.07 * s / 0.62, 0.11 * s / 0.62, 0.012, ink).box([x + 0.015, y - 0.02, 0.437], 0.02, 0.025, 0.008, '#ffffff', [0, 0, 0], true);
  }
  for (const sd of [-1, 1]) h.curve([[sd * 0.48, 0.6, 0], [sd * 0.66, 0.78, 0.02], [sd * 0.62, 1.0, 0.05], [sd * 0.5, 1.06, 0.08], [sd * 0.52, 0.96, 0.12]], 0.07, 0.006, ink, '#2c2c2c', { n: 10 });
  for (let i = 0; i < 13; i++) {
    const x = -0.56 + i * (1.12 / 12), yTop = 0.31 - Math.sin(((x + 0.62) / 1.24) * Math.PI) * 0.11, big = i % 2 === 0;
    h.spike([x, yTop, 0.44], [x, yTop - (big ? 0.11 : 0.07), 0.45], big ? 0.035 : 0.025, S.tooth0, S.tooth1);
    if (i % 2) h.spike([x, yTop - 0.17, 0.44], [x, yTop - 0.09, 0.45], 0.025, S.tooth0, S.tooth1);
  }
  // torso: a second grin stretched across the belly, glowing white inside; ink drops along the back
  const t = R.on(torso);
  t.box([0, 0.3, 0.39], 0.6, 0.12, 0.01, '#eaeaea', [0, 0, 0], true);
  for (let i = 0; i < 9; i++) { const x = -0.27 + i * 0.0675; t.spike([x, 0.36, 0.395], [x, 0.28, 0.4], 0.024, S.tooth0, S.tooth1).spike([x + 0.03, 0.24, 0.395], [x + 0.03, 0.31, 0.4], 0.02, S.tooth0, S.tooth1); }
  for (const sd of [-1, 1]) t.box([sd * 0.31, 0.3, 0.392], 0.04, 0.16, 0.01, ink, [0, 0, sd * 0.6]);
  for (let k = 0; k < 5; k++) t.oct([(k - 2) * 0.12, 1.02 - Math.abs(k - 2) * 0.03, -0.3], 0.07, ink, false, [0.8, 1.6, 0.8]);
  // gloves: the kid's hooked claws burst out of the fingers
  hands.forEach((hd, i) => { if (hd) R.on(hd).claw([0, -0.2, 0.02], [0, -1, 0.35], [0, 0, 1], 0.5, S); void i; });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.grinToon.noParts = true;

// ═════════════ 🐄 Mimic → "Mimic Maw": a cow that is ALL mouth: teeth all round the lid, eye-stalks on its back, ram horns, a green throat ═════════════
EVO_FORMS_A.mimic = function mimic(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'mimic');
  const { body, jaw, head, legs } = model.rig; /* v54b: bones by name */
  const green = '#9dff6a', stone0 = '#6e6a62', stone1 = '#d8d4c8', hide = '#f1ede4', dark = '#2a2420';
  const S = pal({ socket: '#06140a', eyes: ['#9dff6a', '#c8ff7a', '#6aff8a'], horn0: '#5a5246', horn1: '#c8bfae', hornTip: '#b8ff7a', claw0: '#2a2420', claw1: '#8a8276', clawTip: '#e8e4d8', tooth0: '#a7a39a', tooth1: '#f2efe6' });
  // body rim: tall jagged stone teeth all the way round + a glowing green throat
  const b = R.on(body), j = R.on(jaw);
  b.box([0, 0.985, 0], 0.5, 0.012, 1.0, green, [0, 0, 0], true);
  for (let i = 0; i < 9; i++) { const z = -0.5 + i * 0.125; for (const sd of [-1, 1]) b.spike([sd * 0.31, 0.96, z], [sd * 0.3, 0.96 + 0.16 + (i % 2) * 0.1, z + 0.02], 0.035, S.tooth0, S.tooth1); }
  for (let i = 0; i < 5; i++) b.spike([-0.24 + i * 0.12, 0.96, 0.56], [-0.24 + i * 0.12, 1.16 + (i % 2) * 0.08, 0.57], 0.035, S.tooth0, S.tooth1);
  // lid (upper half): fangs hanging down round its rim, a ridge of bone spikes + green eye-stalks growing out of its back
  j.box([0, 0.012, 0.6], 0.5, 0.012, 1.0, green, [0, 0, 0], true);
  for (let i = 0; i < 9; i++) { const z = 0.1 + i * 0.125; for (const sd of [-1, 1]) j.spike([sd * 0.32, 0.02, z], [sd * 0.3, -0.16 - (i % 2) * 0.1, z], 0.035, S.tooth0, S.tooth1); }
  for (let k = 0; k < 6; k++) j.spike([0, 0.36, 0.1 + k * 0.18], [0, 0.56 + (k % 2) * 0.1, k * 0.18 - 0.02], 0.045, stone0, stone1);
  for (const [x, z, len, lean] of [[-0.22, 0.25, 0.75, -1], [0.2, 0.45, 0.95, 1], [-0.12, 0.8, 0.6, -0.6], [0.24, 0.95, 0.7, 0.8], [0.02, 0.6, 1.05, 0.2]]) {
    const p0 = [x, 0.34, z], p3 = [x + lean * 0.25, 0.36 + len, z - 0.15];
    j.curve([p0, [x + lean * 0.05, 0.36 + len * 0.4, z + 0.1], [x + lean * 0.2, 0.36 + len * 0.8, z - 0.05], p3], 0.05, 0.025, '#3a4a2a', '#6a8a4a', { n: 7 });
    j.knob(p3, 0.075, '#2a3a1e').eye([p3[0], p3[1], p3[2] + 0.06], [0, 0, 1], 0.05, S);
  }
  // head: long curled bone horns + a cluster of green eyes over the cow face
  const h = R.on(head);
  for (const sd of [-1, 1]) h.horn([sd * 0.21, 0.26, -0.04], [sd * 1, 0.6, -0.2], 0.55, 0.06, [sd * -0.2, -0.4, 1], S, 0.9);
  for (const e of spread(R.r, 16, 0.4, 0.2, 0.045)) if (Math.abs(e.x) > 0.06 || e.y > 0) h.eye([e.x, 0.12 + e.y * 0.6, 0.216], [0, 0, 1], 0.026 * e.s, S);
  // legs: the hooves split into hooked claws
  legs.forEach((l, i) => { if (l) R.on(l).claw([0, -0.6, 0.06], [i % 2 ? 0.3 : -0.3, 0, 1], [0, 1, 0], 0.22, S); });
  void hide; void dark;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.mimic.noParts = true;

// ═════════════ 🕳️ Hollow Dweller → "Hollow Abyss" (v49 re-fit): star-like pin-prick eyes all over, a second row of glowing needle teeth in the grin, spines between the toy blocks, elbow spurs, talons ═════════════
EVO_FORMS_A.hollowDweller = function hollowDweller(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'hollowDweller'), r = R.r;
  const { torso, chest, head, jaw, grinU, legs, arms } = model.rig;
  const sk0 = '#141820', sk1 = '#3a4452', white = '#ffffff', pale = '#d8e4ff';
  const pin = (d, p, sz) => d.box(p, sz, sz, 0.01, white, [0, 0, 0], true).box([p[0], p[1], p[2] - 0.004], sz * 2.2, sz * 2.2, 0.006, '#05070c');
  // chest + belly: eyes like stars, spines poking out between the blocks, stalactites under the belly
  const c = R.on(chest), b = R.on(torso);
  for (let i = 0; i < 16; i++) pin(c, [(r() - 0.5) * 0.5, -0.02 + r() * 0.34, 0.212], 0.014 + r() * 0.012);
  for (let i = 0; i < 10; i++) pin(b, [(r() - 0.5) * 0.3, 0.18 + r() * 0.5, 0.142], 0.012 + r() * 0.01);
  for (let k = 0; k < 5; k++) c.spike([(k - 2) * 0.12, 0.3 + (k % 2) * 0.08, -0.2], [(k - 2) * 0.22, 0.75 + (k % 2) * 0.2, -0.55], 0.03, sk0, sk1);
  for (let k = 0; k < 4; k++) b.spike([0, 0.1 + k * 0.16, -0.16], [0, 0.2 + k * 0.18, -0.48], 0.028, sk0, sk1);
  for (let k = 0; k < 4; k++) b.spike([(k - 1.5) * 0.09, -0.08, 0.04], [(k - 1.5) * 0.11, -0.34 - (k % 2) * 0.12, 0.08], 0.028, sk0, sk1);
  // head: a wide arc of pin eyes over the brow (the grin stays the star of the show)
  const h = R.on(head);
  for (let i = 0; i < 12; i++) { const a = -1 + (i / 11) * 2; pin(h, [Math.sin(a) * 0.22, 0.33 + Math.cos(a * 1.4) * 0.03 + (i % 2) * 0.02, 0.212], 0.008 + (i % 3) * 0.004); }
  for (let k = 0; k < 5; k++) h.spike([(k - 2) * 0.09, 0.37, -0.08], [(k - 2) * 0.16, 0.6 - Math.abs(k - 2) * 0.06, -0.3], 0.025, sk0, sk1);
  // the grin grows a second row of needle teeth behind the first, glowing pale
  const u = R.on(grinU), j = R.on(jaw);
  for (let k = 0; k < 13; k++) { const a = -1.25 + (k / 12) * 2.5; u.spike([Math.sin(a) * 0.27, -0.0, 0.03 + Math.cos(a) * 0.16], [Math.sin(a) * 0.26, -0.13, 0.03 + Math.cos(a) * 0.15], 0.012, '#c8ccd4', pale, true); }
  for (let k = 0; k < 12; k++) { const a = -1.2 + (k / 11) * 2.4; j.spike([Math.sin(a) * 0.25, 0.0, 0.15 + Math.cos(a) * 0.15], [Math.sin(a) * 0.24, 0.12, 0.15 + Math.cos(a) * 0.14], 0.012, '#c8ccd4', pale, true); }
  // arms: white pins on the upper arm, spurs at the elbow, a ridge of spines down the forearm, a talon on every finger
  arms.forEach(({ a, b: fb, fingers, sd }) => {
    const da = R.on(a); for (let k = 0; k < 4; k++) da.box([sd * 0.045, -0.2 - k * 0.2, (r() - 0.5) * 0.04], 0.006, 0.016, 0.016, white, [0, 0, 0], true);
    const d = R.on(fb);
    d.spike([0, 0.02, 0], [sd * 0.12, 0.4, -0.1], 0.045, sk0, sk1).spike([0, 0.02, 0], [-sd * 0.05, 0.34, -0.14], 0.032, sk0, sk1);
    for (let k = 0; k < 5; k++) d.spike([sd * 0.035, -0.15 - k * 0.15, 0], [sd * 0.14, -0.2 - k * 0.15, -0.03], 0.018, sk0, sk1);
    fingers.forEach((f) => R.on(f).curve([[0, -0.3, 0], [0, -0.38, 0.04], [0, -0.42, 0.1], [0, -0.4, 0.15]], 0.016, 0.003, '#3a4452', '#e0e8f0', { n: 5 }));
  });
  // knees: bone spurs pointing forward
  legs.forEach(({ kn }) => R.on(kn).spike([0, 0, 0.05], [0, 0.12, 0.3], 0.04, sk0, sk1));
  void S0;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.hollowDweller.noParts = true;

// ═════════════ ✊ Knocker → "The Door-Knocker" (v54b re-fit to the mask-face stalker): glowing cracks across the mask, a crown of
// black spikes, extra pin-prick eyes in the cracks, a second row of teeth, an iron knocker ring hanging from its jaw, spines
// down its back, bony spurs on the elbows, hooked claws ═════════════
EVO_FORMS_A.knocker = function knocker(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'knocker');
  const { head, jaw, chest, torso, arms, legs } = model.rig;
  const ink0 = '#0c0a0e', ink1 = '#3a343c', amber = '#ffb648', amberD = '#c06a18', iron = '#3a3a40', iron1 = '#6a6a74', pale = '#fff4d6';
  const S = pal({ socket: '#050404', eyes: ['#fff4d6', '#ffcf6a', '#ffb648'], claw0: '#18151a', claw1: '#6a6270', clawTip: '#f0e8d8', tooth0: '#cfc7b0', tooth1: '#fffaf0', horn0: '#0c0a0e', horn1: '#3a343c', hornTip: '#ffb648' });
  const h = R.on(head);
  // glowing cracks splitting the mask + tiny extra eyes peering out of them
  for (const [x0, y0, x1, y1] of [[-0.05, 0.53, -0.02, 0.45], [0.14, 0.53, 0.19, 0.44], [-0.22, 0.2, -0.16, 0.12], [0.02, 0.28, 0.05, 0.2]]) h.bar([x0, y0, 0.238], [x1, y1, 0.238], 0.012, 0.008, amber, true);
  for (const [x, y, sz] of [[-0.03, 0.47, 0.018], [0.18, 0.47, 0.016], [-0.19, 0.15, 0.014], [0.2, 0.2, 0.014], [0.0, 0.24, 0.012]]) h.eye([x, y, 0.24], [0, 0, 1], sz, S);
  // a crown of black spikes out of the top of the mask
  for (let k = 0; k < 7; k++) { const x = -0.2 + k * 0.066, l = 0.18 + (k % 2) * 0.12 + (k === 3 ? 0.12 : 0); h.spike([x, 0.57, -0.02], [x * 1.4, 0.57 + l, -0.08 - l * 0.3], 0.025, ink0, ink1); }
  // second row of glowing teeth behind the first
  for (let k = 0; k < 13; k++) { const u = -0.9 + (k / 12) * 1.8, x = u * 0.2, y = 0.1 + 15 * Math.pow(Math.abs(u), 2.2) / 32 * 0.43 * 0.9; h.spike([x, y, 0.22], [x, y - 0.07, 0.225], 0.01, '#c8a870', '#ffe0a0', true); }
  // the iron door-knocker ring hanging from its chin
  R.on(jaw).box([0, -0.15, 0.24], 0.05, 0.05, 0.05, iron1).ring([0, -0.27, 0.27], [0, 0, 1], 0.1, 0.02, 12, iron).box([0, -0.37, 0.27], 0.06, 0.04, 0.05, iron1);
  // spines down its back
  const c = R.on(chest), t = R.on(torso);
  for (let k = 0; k < 4; k++) c.spike([0, 0.05 + k * 0.1, -0.13], [0, 0.15 + k * 0.1, -0.36 - (k % 2) * 0.08], 0.03, ink0, ink1);
  for (let k = 0; k < 4; k++) t.spike([0, 0.08 + k * 0.12, -0.1], [0, 0.14 + k * 0.12, -0.3], 0.026, ink0, ink1);
  for (const sd of [-1, 1]) c.crystal([sd * 0.28, 0.38, 0], [sd * 0.5, 1, -0.3], 0.3, 0.04, amberD, amber, true);
  // elbow spurs + the kid's hooked claws on every hand
  arms.forEach(({ el, hand, sd }) => {
    R.on(el).spike([0, 0, -0.03], [sd * 0.05, 0.22, -0.2], 0.03, ink0, ink1).spike([0, -0.3, -0.03], [sd * 0.04, -0.12, -0.16], 0.022, ink0, ink1);
    R.on(hand).claw([0, -0.3, 0.05], [0, -1, 0.4], [0, 0, 1], 0.3, S);
  });
  legs.forEach(({ kn }) => R.on(kn).spike([0, 0, 0.05], [0, 0.1, 0.24], 0.03, ink0, ink1));
  void pale; void S0;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.knocker.noParts = true;

// ═════════════ 🦌 Antlerfiend → "Elder Antlerfiend" (v54d re-fit to the deer-skull model): the antlers grow on and on with
// glowing moss tips and hanging moss, four more eyes in the skull, long bone fangs, thorny bark up the spine, roots round the
// rib cage, glowing mushrooms on the shoulders, long thorny claws ═════════════
EVO_FORMS_A.antlerfiend = function antlerfiend(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'antlerfiend');
  const { torso, head, antlers, arms } = model.rig; /* v54d: bones by name */
  const ant0 = '#6a5a44', ant1 = '#cdbb98', moss = '#7dff8a', bark0 = '#2e2218', bark1 = '#6a5034';
  const S = pal({ socket: '#081010', eyes: ['#d8f7ff', '#bff0ff', '#e8fff8'], claw0: '#2e2218', claw1: '#8a7050', clawTip: '#cdbb98', tooth0: '#cdbb98', tooth1: '#f4ead4' });
  // antlers: the main beam keeps growing up and out past the old tip, more tines, glowing moss tips + hanging moss
  antlers.forEach((bp, i) => {
    const d = R.on(bp), sd = i ? 1 : -1;
    const beam = [[sd * 0.78, 1.16, -0.3], [sd * 0.95, 1.34, -0.34], [sd * 1.15, 1.5, -0.4], [sd * 1.38, 1.6, -0.44], [sd * 1.6, 1.62, -0.46]];
    d.curve(beam, 0.03, 0.014, ant0, ant1, { n: 8, tipGlow: moss });
    for (const [k, len, dx, dz] of [[0.2, 0.36, -0.1, 0.35], [0.45, 0.42, 0.2, 0.4], [0.7, 0.34, 0.35, -0.4], [0.55, 0.3, 0.5, -0.2]]) {
      const cv = new EVO_KIT.THREE.CatmullRomCurve3(beam.map((p) => R.V(p))), p = cv.getPoint(k);
      const tip = p.clone().add(R.V([sd * dx * len, len, dz * len]));
      d.curve([p, p.clone().lerp(tip, 0.5).add(R.V([0, 0.04, 0])), tip], 0.018, 0.007, ant0, ant1, { n: 4, tipGlow: moss });
    }
    for (const [x, y, z, L] of [[0.3, 0.48, -0.12, 0.34], [0.6, 1.0, -0.26, 0.4], [0.42, 0.76, -0.2, 0.3]]) d.tri([sd * x + 0.03, y, z], [sd * x - 0.03, y, z], [sd * x + sd * 0.02, y - L, z + 0.02], '#3a6a3a', false, '#1e3a20');
    for (const [x, y, z] of [[0.3, 0.48, -0.12], [0.42, 0.76, -0.2], [0.6, 1.0, -0.26]]) d.knob([sd * x, y, z], 0.035, moss, true);
  });
  // skull: four more glowing eye sockets + long bone fangs out of the snout
  const h = R.on(head);
  for (const [x, y, z, s] of [[-0.06, 0.2, 0.118, 0.018], [0.06, 0.2, 0.118, 0.018], [-0.11, 0.06, 0.168, 0.015], [0.11, 0.06, 0.168, 0.015]]) h.eye([x, y, z], [0, 0, 1], s, S);
  for (const sd of [-1, 1]) h.spike([sd * 0.05, -0.02, 0.5], [sd * 0.055, -0.17, 0.53], 0.018, S.tooth0, S.tooth1).spike([sd * 0.06, -0.02, 0.36], [sd * 0.065, -0.11, 0.38], 0.013, S.tooth0, S.tooth1);
  // torso: thorny bark up the spine, roots wrapping the rib cage, glowing mushrooms on the shoulders
  const t = R.on(torso);
  for (let k = 0; k < 6; k++) { const y = 0.22 + k * 0.13; t.curve([[0, y, -0.15], [0, y + 0.08, -0.28], [0, y + 0.2 + (k % 2) * 0.07, -0.3]], 0.035, 0.004, bark0, bark1, { n: 4 }); }
  for (let k = 0; k < 3; k++) {
    const y = 0.5 + k * 0.14, pts = [];
    for (let s2 = 0; s2 <= 8; s2++) { const a = (s2 / 8) * Math.PI * 2; pts.push([Math.sin(a) * 0.23, y + s2 * 0.02, Math.cos(a) * 0.16]); }
    t.curve(pts, 0.02, 0.016, bark0, bark1, { n: 16, sides: 4 });
  }
  for (const sd of [-1, 1]) for (const [dx, dy, s] of [[0, 0, 0.06], [0.06, -0.05, 0.045], [-0.04, -0.03, 0.035]]) {
    const p = [sd * (0.2 + dx), 1.04 + dy, 0.02];
    t.seg([p[0], p[1] - 0.06, p[2]], p, 0.013, 0.013, '#cdbb98').box([p[0], p[1] + 0.012, p[2]], s * 1.6, s * 0.45, s * 1.6, '#3a8a4a').box([p[0], p[1] - 0.004, p[2]], s * 1.4, 0.01, s * 1.4, moss, [0, 0, 0], true);
  }
  // hands: long thorny branch claws
  arms.forEach(({ hand }) => R.on(hand).claw([0, -0.12, 0.03], [0, -1, 0.45], [0, 0, 1], 0.42, S));
  void S0;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.antlerfiend.noParts = true;

// ═════════════ 👁️ Watcher → "The Onlooker": a face of huge black eyes, eyes opening all over its coat, a spiked collar, needle fingers ═════════════
EVO_FORMS_A.watcher = function watcher(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'watcher'), g = model.group;
  const hips = G(g, 0, 0), torso = G(hips, 2), head = model.head, armA = [G(torso, 0), G(torso, 1)], armB = armA.map((a) => G(a, 0)), handP = armB.map((b) => G(b, 0));
  const coat = '#1c1a20', pale = '#e2ded6', black = '#050405', glint = '#c8d0c0';
  // a black almond eye with a tiny glint (the Watcher's own kind of eye) — p on a surface facing n
  const bigEye = (d, p, w, n = [0, 0, 1], up = [0, 1, 0]) => {
    const N = R.V(n), U = R.V(up), X = U.clone().cross(N).normalize(), P0 = R.V(p);
    d.tri(P0.clone().addScaledVector(X, -w), P0.clone().addScaledVector(U, w * 0.9), P0.clone().addScaledVector(X, w), black).tri(P0.clone().addScaledVector(X, -w), P0.clone().addScaledVector(X, w), P0.clone().addScaledVector(U, -w * 0.85), black);
    d.box(P0, w * 1.1, w * 1.2, 0.003, black);
    d.box(P0.clone().addScaledVector(N, 0.004).addScaledVector(X, w * 0.25).addScaledVector(U, w * 0.2), w * 0.22, w * 0.22, 0.004, glint, [0, 0, 0], true);
  };
  // a coat eye: pale eyelids round a black eye (it OPENED in the coat)
  const coatEye = (d, p, w, n, up) => {
    const N = R.V(n), U = R.V(up), X = U.clone().cross(N).normalize(), P0 = R.V(p);
    d.tri(P0.clone().addScaledVector(X, -w * 1.3), P0.clone().addScaledVector(U, w * 1.15), P0.clone().addScaledVector(X, w * 1.3), pale).tri(P0.clone().addScaledVector(X, -w * 1.3), P0.clone().addScaledVector(X, w * 1.3), P0.clone().addScaledVector(U, -w * 1.1), pale);
    d.box(P0.clone().addScaledVector(N, 0.005), w * 1.1, w * 1.1, 0.004, '#9aa890', [0, 0, 0], true).box(P0.clone().addScaledVector(N, 0.009), w * 0.35, w * 0.8, 0.004, black);
  };
  const h = R.on(head);
  for (const [x, y, w] of [[0, 0.47, 0.055], [-0.15, 0.48, 0.04], [0.15, 0.48, 0.04], [-0.08, 0.17, 0.045], [0.08, 0.17, 0.045], [-0.17, 0.2, 0.025], [0.17, 0.2, 0.025]]) bigEye(h, [x, y, 0.193], w);
  for (const sd of [-1, 1]) for (const [y, z] of [[0.38, 0.05], [0.25, -0.08], [0.45, -0.1]]) bigEye(h, [sd * 0.203, y, z], 0.03, [sd, 0, 0]);
  // the smile stretches ear to ear, with thin needle teeth
  h.box([0, 0.06, 0.194], 0.36, 0.035, 0.005, '#140808').box([0, 0.06, 0.195], 0.3, 0.012, 0.004, '#b03838', [0, 0, 0], true);
  for (let i = 0; i < 11; i++) { const x = -0.15 + i * 0.03; h.spike([x, 0.078, 0.198], [x, 0.05, 0.2], 0.006, '#d8d4c8', '#ffffff').spike([x + 0.015, 0.042, 0.198], [x + 0.015, 0.068, 0.2], 0.005, '#d8d4c8', '#ffffff'); }
  // torso: eyes opening all over the coat, a tall ruff of black spikes behind the head
  const t = R.on(torso);
  for (const [x, y] of [[-0.16, 1.15], [0.18, 1.0], [-0.08, 0.7], [0.12, 0.45], [-0.2, 0.3], [0.05, 1.28]]) coatEye(t, [x, y, 0.205], 0.06, [0, 0, 1], [0, 1, 0]);
  for (const [x, y] of [[0.12, 1.1], [-0.14, 0.6], [0.18, 0.25]]) coatEye(t, [x, y, -0.205], 0.06, [0, 0, -1], [0, 1, 0]);
  for (let k = 0; k < 9; k++) { const a = -1.9 + (k / 8) * 3.8; t.spike([Math.sin(a) * 0.22, 1.72, Math.cos(a) * 0.2 - 0.03], [Math.sin(a) * 0.4, 2.25 + Math.cos(a * 0.7) * 0.15, Math.cos(a) * 0.3 - 0.12], 0.04, coat, '#3a3540'); }
  // sleeves get eyes too; fingers: long needle fingers
  armA.forEach((a) => coatEye(R.on(a), [0, -0.4, 0.112], 0.035, [0, 0, 1], [0, 1, 0]));
  armB.forEach((b) => coatEye(R.on(b), [0, -0.3, 0.102], 0.03, [0, 0, 1], [0, 1, 0]));
  handP.forEach((hp) => { const fingers = kids(hp); fingers.forEach((f, k) => R.on(f).seg([0, -0.26, 0], [(k - 1.5) * 0.01, -0.62, 0.05], 0.011, 0.002, pale, '#ffffff')); });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.watcher.noParts = true;

// ═════════════ 📢 Horned Howler → huge 4-horn crown, a quill mane, fangs and a glowing throat, bone chest plates ═════════════
EVO_FORMS_A.hornedHowler = function hornedHowler(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'hornedHowler'), g = model.group;
  const root = G(g, 0), torso = G(root, 2), head = model.head, jaw = G(head, 0), h3 = [G(head, 1, 0, 0), G(head, 2, 0, 0)], el = [G(torso, 1), G(torso, 2)].map((sh) => G(sh, 0));
  const fur0 = '#2a1e18', fur1 = '#5a4030', bone = '#cbc3b0', orange = '#ff7b2e';
  const S = pal({ socket: '#140400', eyes: ['#ff7b2e', '#ffa040', '#ff5a1a'], horn0: '#2a2420', horn1: '#8a7a60', hornTip: '#ff8a3a', claw0: '#3a2e24', claw1: '#bdb5a1', clawTip: '#f2ead8', tooth0: '#bdb5a1', tooth1: '#fff6e4', mouth: '#ff5a1a' });
  // the old horn tips curl on further
  h3.forEach((p, i) => { if (p) R.on(p).horn([0, 0.32, 0], [0, 1, -0.2], 0.5, 0.035, [(i ? 1 : -1) * 0.6, 0, -1], S, 0.9); });
  const h = R.on(head);
  // a second pair of horns sweeping forward like tusks from the cheeks, and a crest of short horns
  for (const sd of [-1, 1]) h.horn([sd * 0.27, 0.12, 0.2], [sd * 0.7, -0.3, 1], 0.6, 0.06, [-sd * 0.4, 1, 0.3], S, 0.7);
  for (let k = 0; k < 5; k++) h.horn([0, 0.46, 0.25 - k * 0.1], [0, 1, -0.3], 0.16 + 0.06 * (2 - Math.abs(k - 2)), 0.03, [0, 0, -1], S, 0.4);
  // more eyes: a burning row across the brow
  for (const x of [-0.2, -0.07, 0.07, 0.2]) h.eye([x, 0.4, 0.385], [0, 0, 1], 0.026, S);
  // fangs + glowing throat
  for (let i = 0; i < 7; i++) { const x = -0.2 + i * 0.066; h.spike([x, 0.07, 0.37], [x, -0.06 - (i % 2) * 0.05, 0.38], 0.025, S.tooth0, S.tooth1); }
  const j = R.on(jaw);
  j.box([0, 0.0, 0.25], 0.3, 0.012, 0.4, S.mouth, [0, 0, 0], true);
  for (let i = 0; i < 6; i++) { const x = -0.18 + i * 0.072; j.spike([x, 0.0, 0.53], [x, 0.12 + (i % 2) * 0.04, 0.54], 0.024, S.tooth0, S.tooth1); }
  // torso: a mane of long quills over the hunch, bone plates on the chest, glowing vents on the neck
  const t = R.on(torso);
  for (let k = 0; k < 14; k++) { const x = (k / 13 - 0.5) * 0.9, y = 1.38 - Math.abs(x) * 0.25; t.spike([x, y, -0.15], [x * 1.4, y + 0.4 + (k % 3) * 0.12, -0.6 - (k % 2) * 0.15], 0.035, fur0, fur1); }
  for (let k = 0; k < 3; k++) t.box([0, 1.0 - k * 0.24, 0.27], 0.5 - k * 0.08, 0.16, 0.05, bone, [0.1, 0, 0]);
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) t.box([sd * 0.3, 1.32 - k * 0.06, 0.22], 0.12, 0.018, 0.01, orange, [0, 0, 0], true);
  // hands: bone hooked claws
  el.forEach((e) => R.on(e).claw([0, -1.05, 0.03], [0, -1, 0.5], [0, 0, 1], 0.6, S));
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.hornedHowler.noParts = true;

// ═════════════ 📻 Static Tower → "Static Broadcaster": loudspeaker horns, an antenna array, buzzing insulators, live wire hands ═════════════
EVO_FORMS_A.staticTower = function staticTower(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'staticTower'), g = model.group;
  const hips = G(g, 0, 0), torso = G(hips, 2), head = model.head;
  const armLinks = [G(torso, 0), G(torso, 1)].map((p) => { const l = []; for (let o = p; o; o = G(o, 0)) l.push(o); return l; });
  const brass0 = '#6a4a1a', brass1 = '#d8a850', metal = '#6a6e72', wood = '#4a3420', cyan = '#9af0ff', red = '#ff3020';
  const S = pal({ socket: '#0a0806', eyes: ['#c8f0ff', '#9af0ff', '#e0ffff'] });
  const h = R.on(head);
  // two old loudspeaker horns growing out of the radio, flaring wide, dark and glowing inside
  for (const sd of [-1, 1]) {
    const b0 = [sd * 0.31, 0.38, 0], tip = [sd * 0.75, 0.62, 0.35];
    h.seg(b0, [sd * 0.45, 0.45, 0.1], 0.05, 0.05, metal, brass0, 6).seg([sd * 0.45, 0.45, 0.1], tip, 0.05, 0.26, brass0, brass1, 10);
    const T = R.V(tip), dir = T.clone().sub(R.V([sd * 0.45, 0.45, 0.1])).normalize();
    h.ring(T, dir, 0.26, 0.02, 16, brass1).oct(T.clone().addScaledVector(dir, -0.04), 0.2, '#1a1410', false, [1, 1, 0.2]).oct(T.clone().addScaledVector(dir, -0.08), 0.1, cyan, true, [1, 1, 0.3]);
  }
  // an antenna array with lamps on top
  for (const [x, z, len, lean] of [[-0.22, -0.05, 0.8, -0.35], [0, -0.1, 1.1, 0.05], [-0.05, 0.08, 0.6, -0.1], [0.28, 0.06, 0.5, 0.5]]) {
    const top = [x + lean * len * 0.5, 0.63 + len, z];
    h.seg([x, 0.63, z], top, 0.015, 0.008, metal, '#9a9ea4').knob(top, 0.04, red, true);
    h.seg([x + lean * len * 0.25 - 0.06, 0.63 + len * 0.55, z], [x + lean * len * 0.25 + 0.06, 0.63 + len * 0.55, z], 0.006, 0.006, metal);
  }
  // rows of round glowing dials down the radio's sides (its many "eyes")
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) for (let m = 0; m < 2; m++) h.eye([sd * 0.312, 0.22 + k * 0.11, -0.1 + m * 0.14], [sd, 0, 0], 0.03, S);
  // torso: a third crossbar with glowing insulators and crackling arcs between them, a cable coiled round the pole
  const t = R.on(torso);
  t.box([0, 1.72, 0], 1.0, 0.1, 0.12, wood);
  const ins = [-0.45, -0.15, 0.15, 0.45];
  for (const x of ins) t.box([x, 1.82, 0], 0.08, 0.12, 0.08, cyan, [0, 0, 0], true);
  for (const y of [1.57, 1.88]) for (let i = 0; i < (y > 1.8 ? 3 : 3); i++) {
    const xs = y > 1.8 ? ins : [-0.6, -0.3, 0.3, 0.6], a = xs[i], b = xs[i + 1]; if (b === undefined || (y < 1.8 && i === 1)) continue;
    const pts = [[a, y, 0]]; for (let k = 1; k < 5; k++) pts.push([lerpN(a, b, k / 5), y + (k % 2 ? 0.07 : -0.03), 0.01]); pts.push([b, y, 0]);
    for (let k = 0; k < pts.length - 1; k++) t.seg(pts[k], pts[k + 1], 0.008, 0.008, cyan, cyan, 3, true);
  }
  const coil = []; for (let k = 0; k <= 24; k++) { const a = k * 0.8; coil.push([Math.sin(a) * 0.15, 0.1 + k * 0.055, Math.cos(a) * 0.15]); }
  t.curve(coil, 0.025, 0.025, '#141414', '#2a2a2a', { n: 30, sides: 4 });
  // the end of each cable arm: a fan of frayed live wires with glowing tips
  armLinks.forEach((links) => {
    const end = links[links.length - 1], d = R.on(end);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; d.curve([[0, 0, 0], [Math.cos(a) * 0.08, -0.15, Math.sin(a) * 0.08], [Math.cos(a) * 0.16, -0.32, Math.sin(a) * 0.16]], 0.014, 0.006, '#b06a2a', '#e09a5a', { n: 4, tipGlow: cyan }); }
    R.on(links[2]).seg([0, -0.1, 0], [0.12, -0.2, 0.05], 0.012, 0.006, '#b06a2a').knob([0.12, -0.2, 0.05], 0.025, cyan, true);
  });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.staticTower.noParts = true;

// ═════════════ 🍂 Trailkeeper → "Trail Warden": a bramble crown, a cracked mask of many eyes, layered leaf cloak, a firefly lantern ═════════════
EVO_FORMS_A.trailkeeper = function trailkeeper(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'trailkeeper'), g = model.group;
  const root = G(g, 0), torso = G(root, 2), head = model.head, el = [G(torso, 1), G(torso, 2)].map((sh) => G(sh, 0));
  const tw0 = '#2a1e12', tw1 = '#6a5236', lf0 = '#2a4a1e', lf1 = '#5a7a2e', lfB = '#6a4a22', glo = '#e8ffb0';
  const S = pal({ socket: '#0a0c04', eyes: ['#e8ffb0', '#d0ff8a', '#f4ffd0'], claw0: '#2a1e12', claw1: '#6a5236', clawTip: '#a89060' });
  const h = R.on(head), r = R.r;
  // bramble crown: thorny twigs radiating out of the hood, firefly glows at a few tips
  for (let k = 0; k < 9; k++) {
    const a = -1.4 + (k / 8) * 2.8, len = 0.45 + (k % 3) * 0.12, base = [Math.sin(a) * 0.16, 0.36, -0.06 + Math.cos(a) * 0.05], dir = R.V([Math.sin(a) * 0.9, 1, -0.35 - Math.cos(a) * 0.1]).normalize();
    const tip = R.V(base).addScaledVector(dir, len);
    h.curve([base, R.V(base).addScaledVector(dir, len * 0.5).add(R.V([0, 0.03, -0.05])), tip], 0.025, 0.004, tw0, tw1, { n: 4, tipGlow: k % 3 === 1 ? glo : null });
    for (let m = 1; m < 3; m++) { const p = R.V(base).addScaledVector(dir, len * m / 3); h.spike(p, p.clone().add(R.V([(r() - 0.5) * 0.12, 0.05, (r() - 0.5) * 0.12])), 0.01, tw0, tw1); }
  }
  // the bark mask cracks open: a glowing crack, five more eye holes, carved teeth along its bottom
  h.box([0.04, 0.16, 0.204], 0.014, 0.3, 0.005, glo, [0, 0, 0.25], true).box([-0.03, 0.26, 0.204], 0.012, 0.12, 0.005, glo, [0, 0, -0.6], true);
  for (const [x, y, s] of [[0, 0.31, 0.022], [-0.11, 0.1, 0.018], [0.11, 0.1, 0.018], [-0.12, 0.27, 0.015], [0.12, 0.27, 0.015]]) h.eye([x, y, 0.206], [0, 0, 1], s, S);
  for (let i = 0; i < 7; i++) { const x = -0.12 + i * 0.04; h.spike([x, -0.06, 0.2], [x, -0.13 - (i % 2) * 0.04, 0.21], 0.014, '#8a7050', '#d8c8a0'); }
  // cloak: shingles of leaves all over the bell, long ragged leaf tatters, thorny vines spiralling round it
  const t = R.on(torso);
  for (let row = 0; row < 4; row++) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + row * 0.3, y = 0.85 - row * 0.3, rx = 0.44 + row * 0.03, rz = 0.3 + row * 0.03;
    const p = [Math.sin(a) * rx, y, Math.cos(a) * rz - 0.02], out = [Math.sin(a), 0, Math.cos(a)];
    t.tri([p[0] - out[2] * 0.07, p[1] + 0.05, p[2] + out[0] * 0.07], [p[0] + out[2] * 0.07, p[1] + 0.05, p[2] - out[0] * 0.07], [p[0] + out[0] * 0.06, p[1] - 0.2, p[2] + out[2] * 0.06], (k + row) % 3 ? lf0 : lfB, false, (k + row) % 2 ? lf1 : lf0);
  }
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, p = [Math.sin(a) * 0.45, -0.18, Math.cos(a) * 0.3]; t.tri([p[0] - 0.05, p[1], p[2]], [p[0] + 0.05, p[1], p[2]], [p[0] * 1.1, p[1] - 0.35 - (k % 2) * 0.15, p[2] * 1.1], lfB, false, lf0); }
  const vine = []; for (let k = 0; k <= 20; k++) { const a = k * 0.62; vine.push([Math.sin(a) * (0.47 - k * 0.006), -0.15 + k * 0.075, Math.cos(a) * (0.32 - k * 0.003)]); }
  t.curve(vine, 0.018, 0.014, tw0, tw1, { n: 30, sides: 4 });
  for (let k = 1; k < 20; k += 2) { const p = R.V(vine[k]), o = p.clone().setY(0).normalize(); t.spike(p, p.clone().addScaledVector(o, 0.07).add(R.V([0, 0.03, 0])), 0.01, tw0, tw1); }
  // a firefly lantern hanging from its side
  t.seg([0.42, 0.3, 0.1], [0.46, 0.1, 0.12], 0.006, 0.006, tw0);
  t.box([0.46, 0.02, 0.12], 0.12, 0.02, 0.12, tw0).box([0.46, -0.16, 0.12], 0.12, 0.02, 0.12, tw0).oct([0.46, -0.07, 0.12], 0.05, glo, true, [1, 1.4, 1]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.seg([0.46 + dx * 0.055, 0.02, 0.12 + dz * 0.055], [0.46 + dx * 0.055, -0.16, 0.12 + dz * 0.055], 0.006, 0.006, tw1);
  // hands: long bramble claws
  el.forEach((e) => R.on(e).claw([0, -0.95, 0.03], [0, -1, 0.45], [0, 0, 1], 0.5, S));
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.trailkeeper.noParts = true;

// ═════════════ 📺 Null Shade → "Null Corruption": RGB-split ghost copies, pixel eyes, pixel stair-step horns, missing-texture chunks ═════════════
EVO_FORMS_A.glitch = function glitch(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'glitch'), g = model.group;
  const root = G(g, 0), torso = G(root, 2), head = model.head, arms = [G(torso, 1), G(torso, 2)];
  const mag = '#ff2ad8', cyan = '#2af4ff', black = '#0a0a0c', white = '#ffffff', grey = '#303036';
  // a thin glowing outline box (RGB "ghost" copies, offset to one side)
  const frame = (d, c, w, h, dd, col, off) => {
    const [x, y, z] = c, X = w / 2, Y = h / 2, Z = dd / 2, o = off;
    for (const [a, b] of [[[-X, -Y, Z], [X, -Y, Z]], [[-X, Y, Z], [X, Y, Z]], [[-X, -Y, Z], [-X, Y, Z]], [[X, -Y, Z], [X, Y, Z]], [[-X, Y, -Z], [X, Y, -Z]], [[-X, Y, -Z], [-X, Y, Z]], [[X, Y, -Z], [X, Y, Z]]])
      d.seg([x + a[0] + o, y + a[1], z + a[2]], [x + b[0] + o, y + b[1], z + b[2]], 0.008, 0.008, col, col, 4, true);
  };
  const t = R.on(torso), h = R.on(head);
  frame(t, [0, 0.21, 0], 0.56, 0.42, 0.3, mag, -0.05); frame(t, [0.06, 0.6, 0.02], 0.5, 0.36, 0.28, cyan, 0.05);
  frame(h, [0, 0.11, 0], 0.4, 0.22, 0.38, cyan, -0.045); frame(h, [0.05, 0.32, 0], 0.38, 0.2, 0.36, mag, 0.045);
  // pixel eyes: a grid of square white pixels in black sockets
  for (const [x, y] of [[-0.1, 0.12], [0.02, 0.1], [-0.05, 0.3], [0.1, 0.33], [0.16, 0.1], [-0.15, 0.36]]) h.box([x, y, 0.19], 0.06, 0.06, 0.01, black).box([x, y, 0.197], 0.03, 0.03, 0.006, white, [0, 0, 0], true);
  for (const [x, y] of [[-0.15, 0.25], [0.13, 0.45], [0.2, 0.68], [-0.05, 0.62]]) t.box([x, y, 0.16], 0.05, 0.05, 0.01, black).box([x, y, 0.167], 0.025, 0.025, 0.006, white, [0, 0, 0], true);
  // pixel stair-step horns (each step a smaller cube)
  for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) { const s = 0.09 - k * 0.014; h.box([sd * (0.14 + k * 0.05), 0.46 + k * 0.07, -0.02 - k * 0.02], s, s, s, k % 2 ? grey : black); }
  // "missing texture" chunks stuck into the shoulders at odd angles (magenta / black checker made of small cubes)
  for (const [x, y, z, rot] of [[-0.3, 0.86, -0.05, 0.6], [0.28, 0.82, 0.06, -0.4], [-0.1, 0.1, -0.18, 0.3]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
    t.box([x + (i - 0.5) * 0.08, y + (j - 0.5) * 0.08, z + (k - 0.5) * 0.08], 0.08, 0.08, 0.08, (i + j + k) % 2 ? mag : black, [rot, rot * 0.7, 0], (i + j + k) % 2 === 1);
  // glowing scanlines across the body
  for (const y of [0.05, 0.42, 0.7]) t.box([0, y, 0.155], 0.62, 0.012, 0.004, white, [0, 0, 0], true);
  // stair-step spikes down its back
  for (let k = 0; k < 4; k++) for (let m = 0; m < 3; m++) { const s = 0.08 - m * 0.022; t.box([0, 0.15 + k * 0.18, -0.16 - m * 0.05], s, s, s, m % 2 ? grey : black); }
  // pixel claws: stepped cube fingers at the end of each arm
  arms.forEach((a) => { const d = R.on(a); for (let f = 0; f < 3; f++) for (let m = 0; m < 4; m++) { const s = 0.05 - m * 0.008; d.box([(f - 1) * 0.055, -0.82 - m * 0.05, 0.02 + m * 0.035 - (m > 2 ? 0.05 : 0)], s, s, s, m === 3 ? white : black, [0, 0, 0], m === 3); } });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.glitch.noParts = true;

// ═════════════ 🦇 Rafter Hanger → "Rafter Fiend": bat wings between its arms and body, ceiling talons, an upside-down crescent of eyes ═════════════
EVO_FORMS_A.hanger = function hanger(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'hanger');
  const { top, body } = model.rig, head = model.rig.skull, sh = model.rig.arms.map((a) => a.sh), el = model.rig.arms.map((a) => a.el); /* v54b: bones by name */
  const mem0 = '#2a2030', mem1 = '#5a4060', bone = '#8a7a80', skin = '#6a5a6a';
  const S = pal({ socket: '#100a04', eyes: ['#ffe8a0', '#ffd070', '#fff0c0'], claw0: '#2a2030', claw1: '#a8989c', clawTip: '#f0e4d8', tooth0: '#c8bca8', tooth1: '#fff8e8' });
  // talons gripping the ceiling block
  const tp = R.on(top);
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const x = sd * 0.12 + (k - 1.5) * 0.04, z = 0.14 + (k % 2) * 0.03; tp.curve([[x, -0.06, z], [x, 0.0, z + 0.08], [x, -0.02, z + 0.14]], 0.018, 0.003, '#3a3040', '#e8dcd0', { n: 4 }); tp.curve([[x, -0.04, -0.14], [x, 0.02, -0.2], [x, 0.0, -0.25]], 0.016, 0.003, '#3a3040', '#e8dcd0', { n: 4 }); }
  // wings: a membrane from the shoulder down the arm to the body, then bony wing-fingers fanning out from the elbow
  sh.forEach((s, i) => {
    const d = R.on(s), sd = i ? 1 : -1;
    d.tri([0, 0, 0], [0, -0.9, 0], [-sd * 0.25, -0.25, -0.02], mem1, false, mem0).tri([0, -0.9, 0], [-sd * 0.3, -0.55, -0.03], [-sd * 0.25, -0.25, -0.02], mem0, false, mem1);
    const e = R.on(el[i]), tips = [[sd * 0.5, -0.55, -0.05], [sd * 0.35, -0.85, -0.06], [sd * 0.12, -1.0, -0.05]];
    tips.forEach((tip) => e.seg([0, 0, 0], tip, 0.022, 0.006, bone, '#d0c4c0'));
    e.tri([0, 0, 0], tips[0], tips[1], mem0, false, mem1).tri([0, 0, 0], tips[1], tips[2], mem1, false, mem0).tri([0, 0, 0], [0, -0.3, 0], [sd * 0.4, 0.1, -0.04], mem0, false, mem1);
    e.spike(tips[0], [sd * 0.6, -0.5, -0.06], 0.012, bone, '#f0e4d8');
    e.claw([0, -0.5, 0.02], [0, -1, 0.4], [0, 0, 1], 0.3, S);
  });
  // body: long ragged hair hanging down, stalactite spikes from the shoulders
  const b = R.on(body);
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) b.spike([sd * 0.14, -1.2 - k * 0.2, -0.08], [sd * (0.3 + k * 0.04), -1.05 - k * 0.2, -0.2], 0.03, skin, '#b8a8b0');
  // head (upside-down): a crescent of yellow eyes, a fanged mouth, long hair hanging to the floor
  const h = R.on(head), r = R.r;
  for (let i = 0; i < 9; i++) { const a = -1.1 + (i / 8) * 2.2; h.eye([Math.sin(a) * 0.14, 0.4 + Math.cos(a) * 0.03, 0.172], [0, 0, 1], 0.022 + (i === 4 ? 0.008 : 0), S); }
  h.box([0, 0.1, 0.172], 0.22, 0.014, 0.004, '#ffb060', [0, 0, 0], true);
  for (const sd of [-1, 1]) h.spike([sd * 0.1, 0.06, 0.17], [sd * 0.11, -0.06, 0.18], 0.014, S.tooth0, S.tooth1);
  for (let k = 0; k < 12; k++) { const x = (k / 11 - 0.5) * 0.44, z = (r() - 0.5) * 0.36; h.curve([[x * 0.7, 0.5, z * 0.8], [x * 0.9, 0.72 + r() * 0.1, z], [x, 0.9 + r() * 0.15, z * 1.1]], 0.02, 0.005, '#1a1420', '#3a2e3c', { n: 4 }); }
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.hanger.noParts = true;

// ═════════════ 👂 Listener → "The Hearer" (v49B re-fit to the new instrument giant): giant ribbed ear-fans with glowing veins,
// sensing pits along its sealed eyes, feelers off the chin, more gramophone horns sprouting from the radio (glowing throats),
// glowing valves down the piano-key spine, ear-holes on its shoulders, hooked claws ═════════════
EVO_FORMS_A.listener = function listener(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'listener'), X = model.rig;
  const ear0 = '#c9a9b0', ear1 = '#7a5a62', rib = '#5a4248', skin = '#62666f', orange = '#ff9a3c', brass0 = '#6e5420', brass1 = '#d0a850', dark = '#140e08';
  const S = pal({ claw0: '#3a3c42', claw1: '#8a8e96', clawTip: '#d8dce4' });
  // each ear fin grows a big fan: bony ribs, membrane between them, glowing veins
  X.ears.forEach((p, i) => {
    const d = R.on(p), sd = i < 2 ? -1 : 1, k = i % 2, L = 0.52 - k * 0.12, x0 = sd * (L + 0.02);
    const tips = [[x0 + sd * 0.35, 0.25 - k * 0.05, -0.05], [x0 + sd * 0.45, 0.04, -0.1], [x0 + sd * 0.36, -0.18 + k * 0.04, -0.08]];
    const base = [sd * L * 0.55, 0, 0];
    tips.forEach((tp) => d.seg(base, tp, 0.018, 0.006, rib, ear0));
    d.tri(base, tips[0], tips[1], ear0, false, ear1).tri(base, tips[1], tips[2], ear1, false, ear0).tri(base, [sd * L * 0.7, 0.1, 0], tips[0], ear0, false, ear1);
    for (const tp of [tips[0], tips[2]]) { const T = R.V(tp); d.seg(R.V(base).lerp(T, 0.25).add(R.V([0, 0, 0.012])), R.V(base).lerp(T, 0.85).add(R.V([0, 0, 0.012])), 0.006, 0.003, orange, orange, 3, true); }
  });
  // head: still no eyes — rows of glowing sensing pits along the sealed eyelids, long feelers hanging off the jaw
  const h = R.on(X.head);
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) h.box([sd * (0.05 + k * 0.038), 0.3 - (k > 1 ? 0.025 : 0), 0.364], 0.012, 0.045, 0.006, orange, [0, 0, sd * 0.3], true).box([sd * (0.05 + k * 0.038), 0.3 - (k > 1 ? 0.025 : 0), 0.362], 0.026, 0.065, 0.006, '#2a2c30', [0, 0, sd * 0.3]);
  for (let k = 0; k < 6; k++) { const x = (k / 5 - 0.5) * 0.3; h.curve([[x, -0.18, 0.3], [x * 1.2, -0.34, 0.37], [x * 1.4, -0.52, 0.35], [x * 1.5, -0.68, 0.3]], 0.014, 0.003, skin, ear0, { n: 5, tipGlow: k % 2 ? orange : null }); }
  // the main horn's throat glows; two more horns burst out of the radio
  R.on(X.bell).ring([0, X.bellTop + 0.014, 0], [0, 1, 0], 0.27, 0.016, 12, orange, true).ring([0, X.bellTop + 0.016, 0], [0, 1, 0], 0.14, 0.012, 10, '#ffd080', true);
  const b = R.on(X.back);
  for (const [base, dir, len] of [[[-0.3, 0.3, -0.24], [-0.55, 0.75, -0.35], 0.75], [[0.33, -0.28, -0.24], [0.75, 0.25, -0.6], 0.6]]) {
    const B0 = R.V(base), D = R.V(dir).normalize(), mid = B0.clone().addScaledVector(D, len * 0.55), tip = B0.clone().addScaledVector(D, len);
    b.seg(B0, mid, 0.032, 0.045, brass0, brass1, 6).seg(mid, tip, 0.045, 0.2, brass0, brass1, 8).seg(tip.clone().addScaledVector(D, -0.01), tip, 0.17, 0.17, dark, dark, 8);
    b.ring(tip.clone().addScaledVector(D, 0.004), D, 0.15, 0.012, 10, orange, true).ring(tip.clone().addScaledVector(D, 0.006), D, 0.07, 0.01, 8, '#ffd080', true);
  }
  // glowing valves poking out down the piano-key spine
  for (let k = 0; k < 4; k++) { const x = (k % 2 ? 1 : -1) * 0.15, y = -0.45 - k * 0.2; b.seg([x, y, -0.03], [x, y + 0.03, -0.2], 0.035, 0.035, orange, '#ffd080', 6, true).seg([x, y, -0.02], [x, y, -0.06], 0.045, 0.045, '#16120e', '#16120e', 6); }
  // body: spiral ear-holes on the shoulders (a glowing ring round a dark hole)
  const t = R.on(X.torso);
  for (const sd of [-1, 1]) {
    const N = R.V([0, 1, 0]), P0 = R.V([sd * 0.45, 1.535, 0.05]);
    t.ring(P0.clone().addScaledVector(N, 0.01), N, 0.08, 0.012, 12, ear0).ring(P0.clone().addScaledVector(N, 0.012), N, 0.05, 0.006, 10, orange, true).oct(P0, 0.055, '#1a1416', false, [1, 0.3, 1]);
  }
  // the huge hands: thick hooked claws
  X.hands.forEach((hd) => R.on(hd).claw([0, -0.56, 0.09], [0, -1, 0.6], [0, 0, 1], 0.55, S));
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.listener.noParts = true;

// ═════════════ 🧍 Copycat → "Bad Copy": extra copied arms bent the wrong way, a second little face growing out of its head, a split seam ═════════════
EVO_FORMS_A.copycat = function copycat(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'copycat'), g = model.group;
  const ch = g.children[0], head = model.head, body = ch.children.find((c) => c.isMesh && Math.abs(c.position.y - 1.0) < 0.01 && c.geometry.parameters?.height > 0.6) || null;
  const arms = ch.children.filter((c) => c.isGroup && Math.abs(c.position.x) > 0.3);
  const jacket = '#4f7cac', jacketD = '#2e4a6a', skin = '#e8b48a', skinD = '#b07a58', white = '#ffffff', voidC = '#0a0810';
  const S = pal({ socket: '#05040a', eyes: ['#ffffff', '#f0f0ff', '#e0e8ff'], claw0: '#b07a58', claw1: '#e8b48a', clawTip: '#ffffff', tooth0: '#e8e4dc', tooth1: '#ffffff' });
  // white ring eyes (the Copycat's "real" eyes) — 4 little glowing bars round a dark centre
  const ringEye = (d, x, y, z, s) => { d.box([x, y, z], s * 1.4, s * 1.4, 0.006, voidC); for (const [w, h2, ox, oy] of [[s, s * 0.25, 0, s * 0.45], [s, s * 0.25, 0, -s * 0.45], [s * 0.25, s, s * 0.45, 0], [s * 0.25, s, -s * 0.45, 0]]) d.box([x + ox, y + oy, z + 0.004], w, h2, 0.006, white, [0, 0, 0], true); };
  const h = R.on(head);
  // the split seam: a dark zig-zag gash down the face full of teeth
  h.box([0, -0.02, 0.252], 0.07, 0.42, 0.006, voidC);
  for (let k = 0; k < 7; k++) { const y = 0.17 - k * 0.06; h.spike([-0.035, y, 0.256], [0.012, y - 0.015, 0.26], 0.012, S.tooth0, S.tooth1).spike([0.035, y - 0.03, 0.256], [-0.012, y - 0.045, 0.26], 0.012, S.tooth0, S.tooth1); }
  for (const [x, y, s] of [[-0.16, 0.12, 0.07], [0.16, 0.12, 0.07], [-0.15, -0.1, 0.05], [0.15, -0.1, 0.05], [0, 0.22, 0.05]]) ringEye(h, x, y, 0.255, s);
  // a second, smaller copy of the ranger face growing out of the side of its head
  h.box([0.3, 0.12, 0.02], 0.26, 0.26, 0.26, skin, [0, 0.3, -0.35]).box([0.3, 0.24, 0.0], 0.27, 0.07, 0.27, jacketD, [0, 0.3, -0.35]);
  h.box([0.33, 0.13, 0.15], 0.04, 0.04, 0.01, '#141010', [0, 0.3, -0.35]).box([0.41, 0.1, 0.11], 0.04, 0.04, 0.01, '#141010', [0, 0.3, -0.35]).box([0.38, 0.04, 0.14], 0.1, 0.02, 0.01, '#6a2a2a', [0, 0.3, -0.35]);
  // body: two copied arms sprouting from its back, bending the wrong way, long fingers
  if (body) {
    const b = R.on(body);
    for (const sd of [-1, 1]) {
      const pts = [[sd * 0.12, 0.25, -0.13], [sd * 0.35, 0.45, -0.3], [sd * 0.55, 0.2, -0.38], [sd * 0.62, -0.25, -0.2], [sd * 0.6, -0.55, 0.0]];
      b.curve(pts.slice(0, 3), 0.075, 0.065, jacket, jacketD, { n: 5, sides: 4 }).curve(pts.slice(2), 0.065, 0.05, jacketD, skin, { n: 5, sides: 4 });
      b.knob(pts[2], 0.09, jacketD);
      for (let f = 0; f < 4; f++) b.curve([pts[4], [sd * (0.6 + (f - 1.5) * 0.04), -0.75, 0.05], [sd * (0.6 + (f - 1.5) * 0.05), -0.9, 0.14]], 0.016, 0.004, skin, '#ffffff', { n: 4 });
    }
    for (const [x, y] of [[-0.12, 0.15], [0.1, -0.05], [-0.05, -0.2]]) ringEye(b, x, y, 0.135, 0.05);
  }
  // its own hands: long white-tipped fingers
  arms.forEach((a) => { const d = R.on(a); for (let f = 0; f < 4; f++) d.curve([[(f - 1.5) * 0.045, -0.66, 0.04], [(f - 1.5) * 0.05, -0.85, 0.06], [(f - 1.5) * 0.055, -1.0, 0.12]], 0.016, 0.004, skin, '#ffffff', { n: 4 }); });
  void skinD;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.copycat.noParts = true;

// ═════════════ 🕯️ Unlit → "The Lightless": a black corona of smoke thorns, a cracked smile across its chest, hollow ring eyes, smoke tendrils ═════════════
EVO_FORMS_A.unlit = function unlit(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'unlit'), g = model.group;
  const hips = G(g, 0, 0), torso = G(hips, 2), tk = kids(torso), neck = tk[tk.length - 1], arms = [tk[tk.length - 3], tk[tk.length - 2]], cs = arms.map((a) => G(a, 0, 0)), head = model.head;
  const blk = '#050407', blk1 = '#1a1624', white = '#f0f0ff', violet = '#b8a8ff';
  const ringE = (d, p, n, s, up = [0, 1, 0]) => { const N = R.V(n), U = R.V(up), X = U.clone().cross(N).normalize(), P0 = R.V(p).addScaledVector(N, 0.004); for (const [ox, oy, w, h2] of [[0, s * 0.4, s, s * 0.22], [0, -s * 0.4, s, s * 0.22], [s * 0.4, 0, s * 0.22, s], [-s * 0.4, 0, s * 0.22, s]]) d.box(P0.clone().addScaledVector(X, ox).addScaledVector(U, oy), w, h2, 0.006, white, [0, 0, 0], true); };
  // head: a black corona of smoke thorns with faint violet tips
  const h = R.on(head);
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2, len = 0.35 + (k % 2) * 0.2 + (k === 0 ? 0.15 : 0);
    const b0 = [Math.sin(a) * 0.12, 0.25 + Math.cos(a) * 0.16, -0.1], dir = R.V([Math.sin(a), Math.cos(a), -0.25]).normalize();
    h.curve([b0, R.V(b0).addScaledVector(dir, len * 0.5).add(R.V([0, 0, -0.04])), R.V(b0).addScaledVector(dir, len)], 0.035, 0.003, blk, blk1, { n: 4, tipGlow: violet });
  }
  for (const [x, y, s] of [[-0.06, 0.34, 0.035], [0.06, 0.34, 0.035], [-0.12, 0.1, 0.03], [0.12, 0.1, 0.03], [0, 0.04, 0.025]]) ringE(h, [x, y, 0.152], [0, 0, 1], s);
  // torso: a huge cracked smile across the chest with needle teeth, ring eyes on its body, smoke tendrils trailing behind
  const t = R.on(torso);
  const smile = []; for (let k = 0; k <= 10; k++) { const x = -0.22 + k * 0.044; smile.push([x, 0.62 - Math.sin((k / 10) * Math.PI) * 0.1 + (k % 2 ? 0.012 : 0), 0.115]); }
  for (let k = 0; k < 10; k++) t.seg(smile[k], smile[k + 1], 0.012, 0.012, white, white, 3, true);
  for (let k = 1; k < 10; k++) t.spike([smile[k][0], smile[k][1] + 0.008, 0.118], [smile[k][0], smile[k][1] - 0.05, 0.12], 0.009, '#a8a4b8', white);
  for (const [x, y, n] of [[-0.14, 0.82, [0, 0, 1]], [0.15, 0.84, [0, 0, 1]], [0.08, 0.28, [0, 0, 1]], [-0.1, 0.4, [0, 0, 1]], [0.2, 0.72, [0, 0, -1]], [-0.15, 0.5, [0, 0, -1]]]) ringE(t, [x, y, n[2] * 0.112], n, 0.035);
  for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.1; t.curve([[x, 0.9, -0.1], [x * 1.3, 1.05, -0.35], [x * 1.6 + 0.05, 0.95, -0.65], [x * 1.8, 1.1, -0.9]], 0.04, 0.004, blk, blk1, { n: 6 }); }
  R.on(neck).spike([0, 0.05, -0.04], [0, 0.18, -0.18], 0.025, blk, blk1);
  // the third arm joint grows long black needles past the fingers, white at the tips
  cs.forEach((c) => { const d = R.on(c); for (let k = 0; k < 4; k++) d.curve([[(k - 1.5) * 0.025, -0.44, 0], [(k - 1.5) * 0.04, -0.75, 0.05], [(k - 1.5) * 0.05, -1.05, 0.14]], 0.014, 0.002, blk, blk1, { n: 5, tipGlow: white }); });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.unlit.noParts = true;

// ═════════════ 🌀 Unwound (anomaly) → "Singularity": crystal spikes out of every fragment, a cube of eyes, a broken event-horizon ring ═════════════
EVO_FORMS_A.anomaly = function anomaly(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'anomaly'), g = model.group;
  const root = G(g, 0), rk = kids(root), frags = rk.slice(0, 6), ring = rk[6];
  const purple = '#d77bff', purpleD = '#4a1e7a', teal = '#5ff5d8', tealD = '#1a6a5a';
  const S = pal({ socket: '#0a0414', eyes: ['#d77bff', '#f0a8ff', '#b05aff', '#5ff5d8'] });
  const sizes = [0.7, 0.45, 0.45, 0.35, 0.38, 0.3];
  // the core (fragment 0) is covered in eyes on all six faces; every fragment grows crystal spikes out of its corners
  const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  frags.forEach((f, i) => {
    const d = R.on(f), s = sizes[i] / 2;
    if (i === 0) for (const n of faces) {
      const up = n[1] ? [0, 0, 1] : [0, 1, 0];
      for (const e of spread(R.r, 9, 0.5, 0.5, 0.09)) {
        const p = n[0] ? [n[0] * (s + 0.004), e.y, e.x] : n[1] ? [e.x, n[1] * (s + 0.004), e.y] : [e.x, e.y, n[2] * (s + 0.004)];
        d.eye(p, n, 0.045 * e.s, S, up);
      }
    }
    const corners = i === 0 ? [[1, 1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, 1]] : [[1, 1, 1], [-1, -1, -1]];
    corners.forEach((c, k) => d.crystal([c[0] * s * 0.8, c[1] * s * 0.8, c[2] * s * 0.8], c, s * (i === 0 ? 1.1 : 1.3), s * 0.22, k % 2 ? tealD : purpleD, k % 2 ? teal : purple, true));
  });
  // ring: an outer band of broken glowing arcs + a spike on every orbiting block
  const rd = R.on(ring);
  rd.ring([0, 0, 0], [0, 1, 0], 1.5, 0.025, 28, teal, true, 4);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; rd.crystal([Math.cos(a) * 1.15, 0.1, Math.sin(a) * 1.15], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.3, 0.05, purpleD, purple, true); }
  // root: a second, upright broken ring round the core (an "event horizon"), crossing the first one
  const r0 = R.on(root);
  r0.ring([0, 0, 0], [1, 0, 0.3], 0.95, 0.03, 24, purple, true, 3).ring([0, 0, 0], [1, 0, 0.3], 1.0, 0.012, 24, purpleD, false, 5);
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.anomaly.noParts = true;

// ═════════════ 🪟 Window Watcher → "Shattered Watcher": a broken window frame on its back full of glass shards, eyes down its
// long neck, glowing cracks in its face, glass shards growing out of every knuckle of its stretchy arms, hooked claws.
// v49C: re-fitted to the new model (horrorModelsWW.js) through model.rig (named pivots, nothing found by index).
EVO_FORMS_A.windowWatcher = function windowWatcher(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'windowWatcher'), K = model.rig;
  if (!K) return;
  const wood0 = '#3a2a1a', glass0 = '#8ab8d0', glass1 = '#d8f0ff', rag = '#24252a';
  const S = pal({ socket: '#0a0a0c', eyes: ['#f2f2f2', '#e0e8f0', '#ffffff'], claw0: '#7b766c', claw1: '#c3beb7', clawTip: '#f4f0ea' });
  const t = R.on(K.torso);
  // the window frame strapped to its back: a wooden square with a cross, broken glass shards sticking out of it
  const fz = -0.16, fy = 0.48, W = 0.36;
  for (const [a, b] of [[[-W, fy - W], [W, fy - W]], [[-W, fy + W], [W, fy + W]], [[-W, fy - W], [-W, fy + W]], [[W, fy - W], [W, fy + W]], [[0, fy - W], [0, fy + W]], [[-W, fy], [W, fy]]]) t.bar([a[0], a[1], fz], [b[0], b[1], fz], 0.05, 0.05, wood0);
  for (const [x, y, len, ang] of [[-0.18, fy + 0.18, 0.42, 0.3], [0.2, fy + 0.22, 0.55, -0.2], [-0.22, fy - 0.18, 0.32, 2.6], [0.18, fy - 0.16, 0.38, -2.4], [0.04, fy + 0.3, 0.48, 0.05], [-0.33, fy + 0.04, 0.28, 1.3]]) {
    const p = [x, y, fz - 0.01], tip = [x + Math.sin(ang) * len, y + Math.cos(ang) * len, fz - 0.12], w = 0.07;
    t.tri([p[0] - w, p[1], p[2]], [p[0] + w, p[1] - 0.02, p[2]], tip, glass0, false, glass1);
    t.seg(p, tip, 0.004, 0.002, glass1, glass1, 3, true);
  }
  t.bar([-0.17, 0.68, 0.1], [-W * 0.8, fy + W, fz], 0.03, 0.01, rag).bar([0.17, 0.68, 0.1], [W * 0.8, fy + W, fz], 0.03, 0.01, rag);
  // the long neck: a column of big dark eyes down its front (both bones), vertebra spikes down its back
  [K.neck1, K.neck2].forEach((nk, j) => {
    const n = R.on(nk);
    for (let k = 0; k < 2; k++) n.box([0, 0.07 + k * 0.11, 0.04], 0.062, 0.062, 0.008, '#0a0a0c').box([0.01, 0.08 + k * 0.11, 0.046], 0.016, 0.016, 0.004, '#ffffff', [0, 0, 0], true).box([0, 0.07 + k * 0.11, 0.042], 0.08, 0.01, 0.004, '#7c776f');
    for (let k = 0; k < 2; k++) n.spike([0, 0.06 + k * 0.11, -0.035], [0, 0.1 + k * 0.11, -0.14 - j * 0.02], 0.02, '#8d8880', '#e0dbd3');
  });
  // head: the cracks in its face glow, more big round dark eyes, a crown of glass shards
  const h = R.on(K.head);
  for (const [x, y, len, a] of [[-0.11, 0.38, 0.14, 0.3], [0.12, 0.17, 0.12, -0.4], [0.03, 0.12, 0.08, 0.1]]) h.box([x, y, 0.163], 0.01, len, 0.004, '#ffffff', [0, 0, a], true);
  for (const [x, y, sz] of [[-0.1, 0.42, 0.04], [0.1, 0.43, 0.036], [-0.12, 0.17, 0.03], [0.12, 0.17, 0.03]]) h.box([x, y, 0.162], sz, sz, 0.006, '#0a0a0c').box([x + sz * 0.15, y + sz * 0.15, 0.166], sz * 0.25, sz * 0.25, 0.004, '#ffffff', [0, 0, 0], true);
  for (const [x, z, len, lean] of [[-0.12, 0.05, 0.2, -0.3], [-0.04, -0.04, 0.3, -0.1], [0.05, 0.04, 0.26, 0.15], [0.13, -0.05, 0.18, 0.35]]) h.crystal([x, 0.47, z], [lean, 1, -0.15], len, 0.035, glass0, glass1, false, 4);
  // arms: a glass shard out of every knuckle (the joints don't stretch, so the shards stay sharp), hooked claws on the hands
  for (const A of K.arms) {
    R.on(A.sh).crystal([A.sd * 0.04, 0.04, -0.02], [A.sd * 0.5, 1, -0.3], 0.22, 0.035, glass0, glass1, false, 4);
    R.on(A.el).crystal([0, 0, -0.04], [0, 0.2, -1], 0.16, 0.03, glass0, glass1, false, 4);
    R.on(A.wr).crystal([0, 0, -0.04], [0, 0.2, -1], 0.13, 0.026, glass0, glass1, true, 4);
    R.on(A.hand).claw([A.sd * 0.07, -0.08, 0.02], [A.sd * 0.4, -1, 0.35], [0, 0, 1], 0.3, S);
  }
  void S0;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.windowWatcher.noParts = true;

// ═════════════ 🫁 Breath Behind → "The Bellows" (v54d re-fit to the rib-cage model): glowing gill vents down its sides, two
// breathing pipes over its shoulders, spines down its back, a second ring of teeth with a cold glow deep in the throat,
// more empty eyes, long hooked claws ═════════════
EVO_FORMS_A.breathBehind = function breathBehind(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'breathBehind');
  const { chest, head, jaw, arms } = model.rig; /* v54d: bones by name */
  const sk0 = '#1e1d21', sk1 = '#4a4650', mist = '#cfeaf0', pipe0 = '#3a3530', pipe1 = '#6a6058';
  const S = pal({ socket: '#0a0806', eyes: ['#cfeaf0', '#b8dce4', '#e8f6f8'], claw0: '#1e1d21', claw1: '#6a6670', clawTip: '#c8c0b0', tooth0: '#b8b0a0', tooth1: '#f0ead8' });
  // chest (it heaves with every breath): glowing gill vents on its sides, spines down its back
  const c = R.on(chest);
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) c.box([sd * 0.34, 0.48 - k * 0.11, -0.04], 0.006, 0.022, 0.24, mist, [0, 0, 0], true).box([sd * 0.343, 0.5 - k * 0.11, -0.04], 0.01, 0.018, 0.26, sk1);
  for (let k = 0; k < 4; k++) c.spike([0, 0.12 + k * 0.15, -0.28], [0, 0.18 + k * 0.15, -0.44], 0.03, sk0, sk1);
  // two breathing pipes rising from its back and curving forward over the shoulders, cold glowing mouths
  for (const sd of [-1, 1]) {
    const pts = [[sd * 0.2, 0.38, -0.28], [sd * 0.26, 0.78, -0.36], [sd * 0.3, 1.0, -0.14], [sd * 0.32, 0.96, 0.16]];
    c.curve(pts, 0.065, 0.055, pipe0, pipe1, { n: 8, sides: 6 });
    for (let k = 1; k < 4; k++) { const p = new EVO_KIT.THREE.CatmullRomCurve3(pts.map((q) => R.V(q))).getPoint(k / 4); c.knob(p, 0.075, pipe0); }
    c.ring([sd * 0.32, 0.955, 0.18], [0, -0.2, 1], 0.06, 0.016, 10, pipe1).oct([sd * 0.32, 0.955, 0.165], 0.05, mist, true, [1, 1, 0.3]);
  }
  // head: a second row of glowing teeth inside, more empty eyes
  const h = R.on(head);
  for (let k = 0; k < 11; k++) { const x = -0.13 + k * 0.026; h.spike([x, 0.235, 0.12], [x, 0.17 - (k % 2) * 0.02, 0.122], 0.009, '#a8c8d0', mist, true); }
  for (const [x, y] of [[-0.11, 0.5], [0.11, 0.5], [0, 0.49]]) h.eye([x, y, 0.142], [0, 0, 1], 0.014, S);
  const j = R.on(jaw);
  for (let k = 0; k < 10; k++) { const x = -0.12 + k * 0.027; j.spike([x, -0.15, 0.26], [x, -0.09 + (k % 2) * 0.015, 0.262], 0.009, '#a8c8d0', mist, true); }
  // hands: long dark hooked claws at the end of the dangling arms
  arms.forEach(({ hand }) => R.on(hand).claw([0, -0.13, 0.02], [0, -1, 0.45], [0, 0, 1], 0.45, S));
  void S0;
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.breathBehind.noParts = true;

// ═════════════ 🧵 Echo-Skin → "Patchwork Horror": sewn-on horns, snout and comb, a face of mismatched button eyes, a needle + thread ═════════════
EVO_FORMS_A.echoSkin = function echoSkin(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'echoSkin'), g = model.group;
  const root = G(g, 0), torso = G(root, 2), head = model.head, el = [G(torso, 1), G(torso, 2)].map((sh) => G(sh, 0));
  const cowW = '#f1ede4', cowB = '#2a2420', pink = '#e7a4a4', pinkD = '#a85a5a', wool = '#e8e1cf', comb = '#cf4a3a', thread = '#3a2a1a', silver = '#c8ccd4', gold = '#ffd36a';
  const S = pal({ horn0: '#8a7a5a', horn1: '#e8dcc0', hornTip: '#ffd36a', claw0: '#5a4a3a', claw1: '#b8a888', clawTip: '#f4ead8' });
  // a button eye: a round-ish button with 4 holes and a glowing gold pin-prick in the middle
  const button = (d, p, s, c, n = [0, 0, 1]) => { const N = R.V(n), P0 = R.V(p); d.oct(P0, s, c, false, [n[0] ? 0.25 : 1, n[1] ? 0.25 : 1, n[2] ? 0.25 : 1]); d.box(P0.clone().addScaledVector(N, s * 0.26), s * 0.35, s * 0.35, 0.004, gold, [0, 0, 0], true); };
  // an X stitch
  const xst = (d, p, s, n = [0, 0, 1]) => { const P0 = R.V(p).addScaledVector(R.V(n), 0.004); d.box(P0, s, s * 0.18, 0.005, thread, [0, 0, 0.785]).box(P0, s, s * 0.18, 0.005, thread, [0, 0, -0.785]); };
  const h = R.on(head);
  for (const sd of [-1, 1]) h.horn([sd * 0.16, 0.37, -0.02], [sd * 0.8, 0.8, -0.1], 0.42, 0.05, [sd * -0.3, 0.3, 0.8], S, 0.6);
  for (let k = 0; k < 5; k++) h.box([0, 0.42 + Math.sin((k / 4) * Math.PI) * 0.06, -0.1 + k * 0.05], 0.03, 0.08 + Math.sin((k / 4) * Math.PI) * 0.06, 0.05, comb);
  h.box([0.03, 0.08, 0.2], 0.14, 0.1, 0.06, pink).box([0, 0.08, 0.232], 0.025, 0.035, 0.005, pinkD).box([0.06, 0.08, 0.232], 0.025, 0.035, 0.005, pinkD);
  for (const [x, y, s, c] of [[-0.12, 0.3, 0.035, '#1a1612'], [0.13, 0.32, 0.03, '#3a2a5a'], [-0.03, 0.34, 0.025, '#5a2a2a'], [0.14, 0.18, 0.028, '#1a1612'], [-0.14, 0.15, 0.03, '#2a4a3a'], [0.06, 0.25, 0.02, '#5a4a2a']]) button(h, [x, y, 0.186], s, c);
  for (const [x, y] of [[-0.06, 0.02], [0.1, 0.0], [-0.16, 0.36]]) xst(h, [x, y, 0.182], 0.05);
  // torso: wool tufts on the shoulders, big X stitches along the seams, a sewing needle stuck in it with thread, hide flaps on its back
  const t = R.on(torso);
  for (const sd of [-1, 1]) for (const [dx, dy, s] of [[0, 0, 0.09], [0.07, 0.04, 0.07], [-0.05, 0.05, 0.06], [0.03, -0.05, 0.06]]) t.oct([sd * (0.24 + dx), 0.84 + dy, dx * 0.5], s, wool);
  for (let k = 0; k < 5; k++) xst(t, [-0.02, 0.85 - k * 0.12, 0.178], 0.05);
  for (let k = 0; k < 3; k++) xst(t, [0.2, 0.5 - k * 0.12, 0.178], 0.04);
  t.seg([0.1, 0.75, 0.15], [0.32, 1.15, 0.32], 0.012, 0.003, silver, '#ffffff').curve([[0.1, 0.75, 0.15], [0.05, 0.6, 0.22], [0.12, 0.45, 0.2], [0.05, 0.35, 0.18]], 0.006, 0.006, '#c84a3a', '#c84a3a', { n: 6, sides: 3 });
  for (const [x, c] of [[-0.15, cowW], [0.0, pink], [0.15, wool]]) t.tri([x - 0.1, 0.8, -0.17], [x + 0.1, 0.8, -0.17], [x + 0.02, 0.2, -0.24], c, false, x === -0.15 ? cowB : c);
  // hands: claws poking out of the hide sleeves, wrapped in thread
  el.forEach((e) => { const d = R.on(e); d.ring([0, -0.62, 0.0], [0, 1, 0], 0.06, 0.008, 8, thread); d.claw([0, -0.8, 0.03], [0, -1, 0.45], [0, 0, 1], 0.42, S); });
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.echoSkin.noParts = true;

// ═════════════ 🦜 Parroted → "Mockingbird Horror" (v49 re-fit, still NO eyes): a huge fan crest, glowing sound-slits where eyes should be, a serrated hooked beak, more vocal sacs, blade-spiked bat wings, talons ═════════════
EVO_FORMS_A.parroted = function parroted(model, S0, glowMat, added, clawGroups) {
  const R = rig(model, 'parroted');
  const { torso, neck, head, jaw, legs, wings } = model.rig;
  const fe0 = '#2f3238', fe1 = '#5a5f68', beak = '#2a2622', purple = '#c07aff', purpleD = '#3a1a5a';
  const S = pal({ socket: '#06040a', eyes: ['#c07aff'], claw0: '#221f1b', claw1: '#5a544c', clawTip: '#d8d0c0', tooth0: '#c8c0b0', tooth1: '#ffffff' });
  const h = R.on(head);
  // a huge fan crest of blade feathers, glowing purple at the tips
  for (let k = 0; k < 9; k++) { const a = -0.9 + (k / 8) * 1.8, len = 0.8 + (1 - Math.abs(a)) * 0.5; const b0 = [Math.sin(a) * 0.1, 0.55, -0.15], tip = [Math.sin(a) * len * 0.75, 0.55 + Math.cos(a) * len * 0.7, -0.25 - len * 0.5]; h.tri([b0[0] - 0.05, b0[1], b0[2]], [b0[0] + 0.05, b0[1], b0[2]], tip, fe0, false, fe1); h.seg(R.V(b0).lerp(R.V(tip), 0.8), tip, 0.016, 0.003, purple, purple, 3, true); }
  // no eyes: the sealed lumps split into glowing purple sound-slits (it "sees" by listening)
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) h.box([sd * 0.485, 0.24 + k * 0.05, 0.06 + k * 0.03], 0.012, 0.018, 0.2 - k * 0.03, purple, [0, 0, 0], true);
  // serrated fangs along the beak + a long hooked tip
  for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) { const z = 0.5 + i * 0.18, x = sd * (0.44 - i * 0.02); h.spike([x, -0.04, z], [x, -0.2, z + 0.03], 0.022, S.tooth0, S.tooth1); }
  h.curve([[0, 0.1, 2.2], [0, 0.05, 2.36], [0, -0.1, 2.42], [0, -0.26, 2.34]], 0.08, 0.008, beak, '#4a4038', { n: 5 });
  const j = R.on(jaw);
  for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) { const z = 0.85 + i * 0.18, x = sd * (0.42 - i * 0.02); j.spike([x, 0.07, z], [x, 0.22, z + 0.03], 0.02, S.tooth0, S.tooth1); }
  // the throat: two more glowing vocal sacs beside the big one, spines down the back
  const n1 = R.on(neck[1]);
  for (const sd of [-1, 1]) n1.oct([sd * 0.24, 0.22, 0.2], 0.13, purple, true, [1, 1.1, 0.9]).oct([sd * 0.24, 0.22, 0.19], 0.15, purpleD, false, [1, 1.1, 0.8]);
  const t = R.on(torso);
  for (let k = 0; k < 5; k++) t.spike([0, 0.2 + k * 0.25, -0.5], [0, 0.3 + k * 0.25, -0.85], 0.06, fe0, fe1);
  // neck ruff of spiky feathers
  const n0 = R.on(neck[0]);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; n0.spike([Math.sin(a) * 0.2, 0.3, Math.cos(a) * 0.2], [Math.sin(a) * 0.55, 0.12, Math.cos(a) * 0.5], 0.05, fe0, fe1); }
  // bat wings: bone blades along the finger tips (glowing purple ends) + a big hooked claw on each wrist
  wings.forEach(({ wr }) => {
    const d = R.on(wr);
    [0.05, 0.42, 0.8, 1.2].forEach((a, k) => { const L = [2.7, 2.9, 2.5, 2.0][k], tip = [0, -Math.cos(a) * L, -Math.sin(a) * L], end = [0, -Math.cos(a) * (L + 0.4), -Math.sin(a) * (L + 0.4)]; d.seg(tip, end, 0.04, 0.004, purple, purple, 4, true); });
    d.claw([0, 0.36, 0.16], [0, 0.4, 1], [0, 1, 0], 0.4, S);
  });
  legs.forEach(({ foot }) => R.on(foot).claw([0, -0.06, 0.55], [0, 0, 1], [0, 1, 0], 0.32, S));
  R.finish(glowMat, added, clawGroups);
};
EVO_FORMS_A.parroted.noParts = true;

// ───────── own material + own cache for every form in this file ─────────
// The shared evo material has a reddish-purple self-light that turned dark colours (ink, iron, bark, coats) purple, so these
// forms use a neutral one. To keep it on cached copies too, each form keeps its OWN per-type cache (recordOwn/replayOwn)
// and leaves a hidden marker on a pivot fresh models don't have, so applyEvo's replay misses and calls the form again
// (cheap: the form then just re-hangs the cached meshes). `prepare` (Pale Crawler) runs for every monster.
let OWN = null;
function ownSolid() { const { THREE } = EVO_KIT; return (OWN ||= new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(0.035, 0.035, 0.04) })); }
const OWN_CACHE = new Map();
for (const id of Object.keys(EVO_FORMS_A)) {
  const fn = EVO_FORMS_A[id];
  const wrapped = function (model, S, glowMat, added, clawGroups, info) {
    const { THREE, getSolid } = EVO_KIT;
    const group = model.group;
    fn.prepare?.(model);
    const rec = OWN_CACHE.get(id), start = added.length;
    if (!(rec && replayOwn(group, rec, glowMat, added, clawGroups))) {
      added.length = start; fn(model, S, glowMat, added, clawGroups, info);
      for (const o of added.slice(start)) o.traverse((m) => { if (m.isMesh && m.material === getSolid()) m.material = ownSolid(); });
      OWN_CACHE.set(id, recordOwn(group, added.slice(start), glowMat));
    }
    const mark = new THREE.Group(); mark.userData.evo = true; group.add(mark);
    const dummy = new THREE.Mesh(new THREE.BufferGeometry(), ownSolid()); dummy.userData.evo = true; dummy.userData.keep = true; mark.add(dummy); added.push(dummy);
  };
  wrapped.noParts = fn.noParts !== false;
  EVO_FORMS_A[id] = wrapped;
}
