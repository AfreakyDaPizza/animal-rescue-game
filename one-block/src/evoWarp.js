// 🧬 v48d EVO body warps (kid, Issue #41: "make them have longer arms, or longer legs a long long neck that twists you know
// not EVERY MONSTER will DO THAT"). On top of each monster's own EVO form (evoFormsA/B/C.js), about half of the monsters
// also get their body stretched when evolved:
//   · arms: every arm bone gets longer (the hands / claws stay normal size) until the hands hang down near the ground,
//   · legs: tall stilt legs (the feet stay normal size) and the whole body is lifted so the feet still touch the ground,
//   · neck: the head rises on a long segmented neck that slowly twists and sways (slow, never a strobe); the head still
//     looks at you (lookYaw / lookPitch are set by the model on model.head as before).
// applyWarp(model, id) is called by applyEvo for EVERY copy (warps change pivot transforms). The first copy of a type works out
// the numbers (chains, axes, stretch, lift, neck length) in its rest pose; later copies reuse them (CACHE).
// How a bone is stretched without breaking the animation: the bone's own meshes go into a little group that scales along the
// bone's axis (R → C), and its child bones / evo parts go into offset groups pushed out along that axis. Nothing the model's
// update() writes (rotations, positions of its own pivots) is touched, so walking / attacks keep working.
// model.evo.setReveal(k) also grows the warps (Monster Journal evolve animation). model.height grows with the lift + neck.
import * as THREE from 'three';
import { EVO_KIT } from './evoParts.js';

const Q = 'quad'; /* neck leaning forward + up (four-legged ones) */
// id → { arms: true | { max }, legs: stretch, neck: length (× height) | { len, dir: 'quad' | [x,y,z], r } }
// paths = child-index paths from model.group (see dev/evoDumpC.html), arm / leg ROOT bones; the chain below is followed.
export const EVO_WARP = {
  fogwalker: { arms: ['0.0.2.0', '0.0.2.1'], neck: 0.3 },
  grinToon: { arms: ['0.0.2.4', '0.0.2.5'], legs: ['0.0.0', '0.0.1'], legK: 1.6, armMax: 2.4 },
  hollowDweller: { neck: 0.22 }, /* v49: the new model already has long legs */
  knocker: { neck: { len: 0.4, dir: [0, 0.75, 0.66] } },
  antlerfiend: { legs: ['0.0', '0.1'], legK: 1.65, neck: 0.3 },
  watcher: { arms: ['0.0.2.1', '0.0.2.2'], legs: ['0.0.0', '0.0.1'], legK: 1.7, neck: 0.26 },
  hornedHowler: { arms: ['0.2.3', '0.2.4'], legs: ['0.0', '0.1'], legK: 1.55, neck: 0.25 },
  trailkeeper: { legs: ['0.0', '0.1'], legK: 1.8 },
  listener: { legs: ['0.0', '0.1'], legK: 1.6, neck: { len: 0.26, dir: [0, 0.7, 0.72] } }, /* v49B: crooked legs + a vulture neck reaching forward */
  unlit: { arms: ['0.0.2.8', '0.0.2.9'], legs: ['0.0.0', '0.0.1'], legK: 1.7, neck: 0.3 },
  /* windowWatcher: no warp since v49C, the new base model already has stretchy 3-bone arms + a long 2-bone neck, and it crouches at windows (a stilt-leg lift would break that) */
  breathBehind: { arms: ['0.2.2', '0.2.3'] }, /* v54d: no neck warp, the new model already has a long 2-part neck bending over you */
  echoSkin: { legs: ['0.0', '0.1'], legK: 1.75 },
  parroted: { neck: { len: 0.18, dir: [0, 0.85, 0.5] } }, /* v49: already a 5 m giant on long legs */
  timberStalker: { neck: 0.24 },
  toonHound: { legs: ['0.0.0', '0.0.1', '0.0.2', '0.0.3'], legK: 1.6, neck: { len: 0.35, dir: Q } }, /* v49: on all 4s */
  whistler: { legs: ['0.0.0', '0.0.1'], legK: 1.6, neck: 0.18 }, /* v49B: it already has a long neck */
  harvester: { legs: ['0.0.0', '0.0.1'], legK: 1.6, neck: 0.28 },
  maskStalker: { legs: ['0.0.0', '0.0.1'], legK: 1.6, neck: { len: 0.32, dir: [0, 0.9, 0.4] } },
  grinningReed: { legs: ['0.0.0', '0.0.1'], legK: 1.5, neck: 0.4 },
  redStilt: { neck: 0.35 },
  stiltRam: { neck: { len: 0.32, dir: Q } },
  christmasHound: { legs: ['0.0.8', '0.0.9', '0.0.10', '0.0.11'], legK: 1.9, neck: { len: 0.5, dir: Q } },
  santaKrampus: { legs: ['0.0.0', '0.0.1'], legK: 1.5, neck: { len: 0.24, dir: [0, 0.85, 0.5] } },
  mawSpinner: { neck: 0.22 },
  gravemaw: { neck: { len: 0.3, dir: [0, 0.75, 0.66] } },
  crimsonHush: { neck: { len: 0.26, dir: [0, 0.8, 0.6] } },
  tallGrin: { neck: 0.25 },
  clipClop: { legs: ['0.0.1', '0.0.2', '0.0.3', '0.0.4'], legK: 1.9 },
  rotwalker: { arms: ['0.2.2', '0.2.3'], armMax: 1.8, neck: 0.3 },
  bonebow: { legs: ['0.0', '0.1'], legK: 1.8 },
  treeper: { legs: ['0.0', '0.1', '0.2', '0.3'], legK: 2.8 },
  charhog: { legs: ['0.0.1', '0.0.2', '0.0.3', '0.0.4'], legK: 2.0, neck: { len: 0.45, dir: Q } },
  bloodGiant: { arms: ['0.2.4', '0.2.5'], legs: ['0.0', '0.1'], legK: 1.4, neck: 0.18 },
};
export const warpKinds = (id) => { const c = EVO_WARP[id]; return c ? ['arms', 'legs', 'neck'].filter((k) => c[k]) : []; };

const UP = new THREE.Vector3(0, 1, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const CACHE = new Map();
const pathOf = (o, group) => { const p = []; for (let c = o; c && c !== group; c = c.parent) p.unshift(c.parent.children.indexOf(c)); return p; };
const byPath = (group, path) => { let o = group; for (const i of path) { o = o?.children[i]; if (!o) return null; } return o; };
const parsePath = (s) => s.split('.').map(Number);
const solidMesh = (c) => c.isMesh && !c.isSprite && !c.isPoints && !c.userData.evo;
const hasRealMeshes = (o) => { let y = false; o.traverse((c) => { if (c !== o && solidMesh(c) && c.visible) y = true; }); return y; };

// box of a pivot's OWN meshes in its local frame
function ownLocalBox(P) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  for (const c of P.children) {
    if (!solidMesh(c) || !c.visible) continue;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    c.updateMatrix(); b.copy(c.geometry.boundingBox).applyMatrix4(c.matrix); box.union(b);
  }
  return box;
}
// follow a limb from its root bone down to the hand / foot
function chainOf(root, group) {
  const out = [root];
  for (let cur = root; ;) {
    const kids = cur.children.filter((c) => c.isGroup && !c.userData.evo && hasRealMeshes(c));
    if (!kids.length) break;
    let next = kids[0];
    if (kids.length > 1) {
      const sz = kids.map((k) => { const b = EVO_KIT.meshBox(k, group); return b.isEmpty() ? 0 : b.getSize(v3(0, 0, 0)).length(); });
      const order = sz.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
      if (order[0][0] < order[1][0] * 2) break; /* a hand with fingers: stop here */
      next = kids[order[0][1]];
    }
    out.push(next); cur = next;
  }
  return out;
}
// the bones of one limb: [{ path, axis (local), k }] — the last bone of a long chain (hand / foot) is not stretched
function limbPlan(root, group, K) {
  const ch = chainOf(root, group), n = ch.length, plan = [];
  ch.forEach((P, i) => {
    let k = n >= 3 && i === n - 1 ? 1 : n === 2 && i === 1 ? 1 + (K - 1) * 0.75 : K;
    if (k === 1) return;
    let axis = null;
    if (i < n - 1 && ch[i + 1].position.length() > 1e-3) axis = ch[i + 1].position.clone().normalize();
    else { const b = ownLocalBox(P); if (b.isEmpty()) return; const c = b.getCenter(v3(0, 0, 0)); if (c.length() < 1e-3) c.set(0, -1, 0); axis = c.normalize(); }
    plan.push({ path: pathOf(P, group), axis, k, K });
  });
  return plan;
}

// ───── putting the stretch / offset groups in (per copy) ─────
// put `wrapper` where `child` was in its parent's list (keeps the other children's indexes), then child inside `into`
function swapIn(child, wrapper, into = wrapper) {
  const P = child.parent, i = P.children.indexOf(child);
  P.children[i] = wrapper; wrapper.parent = P; child.parent = null; into.add(child);
}
function stretchBone(P, axis) {
  const R = new THREE.Group(), C = new THREE.Group();
  R.quaternion.setFromUnitVectors(UP, axis); C.quaternion.copy(R.quaternion).invert(); R.add(C);
  R.userData.warp = C.userData.warp = true;
  const movers = [];
  let first = true;
  for (const c of [...P.children]) {
    if (c === R) continue;
    if (solidMesh(c)) {
      if (first) { swapIn(c, R, C); first = false; } else { P.remove(c); C.add(c); }
    } else {
      let along = c.position.dot(axis);
      if (c.isMesh && c.geometry) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); c.updateMatrix(); along = c.geometry.boundingBox.getCenter(v3(0, 0, 0)).applyMatrix4(c.matrix).dot(axis); }
      const O = new THREE.Group(); O.userData.warp = true; swapIn(c, O);
      movers.push({ O, along });
    }
  }
  if (first) P.add(R); /* no own meshes */
  return {
    set(k) { R.scale.set(1, k, 1); for (const m of movers) m.O.position.copy(axis).multiplyScalar((k - 1) * m.along); },
  };
}

// ───── the long twisting neck ─────
function borrowMaterial(head) {
  for (let p = head.parent; p; p = p.parent) {
    let best = null, bv = 0;
    for (const c of p.children) {
      if (!solidMesh(c) || !c.visible || Array.isArray(c.material) || !c.material?.isMaterial || c.material.isMeshBasicMaterial) continue;
      if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
      const s = c.geometry.boundingBox.getSize(v3(0, 0, 0)), v = s.x * s.y * s.z * c.scale.x * c.scale.y * c.scale.z;
      if (v > bv) { bv = v; best = c.material; }
    }
    if (best) return best;
    if (p.name?.startsWith('monster:')) break;
  }
  let any = null; head.traverse((c) => { if (!any && solidMesh(c) && !Array.isArray(c.material) && !c.material.isMeshBasicMaterial) any = c.material; });
  return any || new THREE.MeshLambertMaterial({ color: 0x2a2228 });
}
function neckGeometry(segLen, r, dir, colored) {
  const { mergeGeometries } = EVO_KIT;
  const parts = [];
  const cyl = new THREE.CylinderGeometry(r * 0.82, r, segLen * 1.12, 7, 1); cyl.translate(0, segLen * 0.5, 0); parts.push(cyl);
  const ring = new THREE.CylinderGeometry(r * 1.12, r * 1.12, segLen * 0.16, 7, 1); ring.translate(0, segLen * 0.06, 0); parts.push(ring);
  const ridge = new THREE.BoxGeometry(r * 0.36, segLen * 0.5, r * 0.7); ridge.rotateX(-0.5); ridge.translate(0, segLen * 0.45, -r * 1.05); parts.push(ridge); /* a spine ridge at the back */
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false); parts.forEach((p) => p.dispose());
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
  if (colored) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0.8); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  g.computeBoundingSphere();
  return g;
}
function buildNeck(model, plan) {
  const head = model.head, P = head.parent;
  const { dir, segs, segLen, r } = plan;
  const mat = borrowMaterial(head);
  const geo = (plan.geo ||= new Map()).get(!!mat.vertexColors) || plan.geo.set(!!mat.vertexColors, neckGeometry(segLen, r, dir, !!mat.vertexColors)).get(!!mat.vertexColors);
  const W = new THREE.Group(); W.position.copy(head.position); W.userData.warp = true;
  const P0 = head.position.clone();
  // perpendicular axes for the sideways / forward sway
  const side = Math.abs(dir.x) < 0.9 ? v3(1, 0, 0) : v3(0, 0, 1);
  const p1 = side.clone().sub(dir.clone().multiplyScalar(side.dot(dir))).normalize(), p2 = dir.clone().cross(p1).normalize();
  const segG = [], meshes = [];
  let parent = W;
  for (let i = 0; i < segs; i++) {
    const s = new THREE.Group(); s.userData.warp = true; parent.add(s); segG.push(s);
    const me = new THREE.Mesh(geo, mat); me.castShadow = true; me.frustumCulled = false; me.userData.keep = true; me.userData.evo = true; me.userData.warp = true;
    s.add(me); meshes.push(me); parent = s;
  }
  const tip = new THREE.Group(), O = new THREE.Group(); tip.userData.warp = O.userData.warp = true;
  parent.add(tip); tip.add(O); O.position.copy(P0).negate();
  P.children[P.children.indexOf(head)] = W; W.parent = P; head.parent = null; O.add(head);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  let t = Math.random() * 40, rv = 1;
  const ph = Math.random() * 6;
  const pose = () => {
    let tw = 0;
    segG.forEach((s, i) => {
      if (i > 0) s.position.copy(dir).multiplyScalar(segLen * rv);
      const a = 0.2 * Math.sin(t * 0.42 + i * 0.6 + ph), b1 = 0.11 * Math.sin(t * 0.33 + i * 0.85 + ph), b2 = 0.07 * Math.sin(t * 0.27 + i * 1.15 + 1 + ph);
      tw += a;
      s.quaternion.copy(qa.setFromAxisAngle(dir, a * rv)).multiply(qb.setFromAxisAngle(p1, b1 * rv)).multiply(qc.setFromAxisAngle(p2, b2 * rv));
    });
    tip.position.copy(dir).multiplyScalar(segLen * rv);
    /* the head turns back most of the twist (so it still faces you) and tilts slowly to one side */
    tip.quaternion.copy(qa.setFromAxisAngle(dir, -0.62 * tw * rv)).multiply(qb.setFromAxisAngle(p2, 0.32 * Math.sin(t * 0.21 + ph) * rv));
  };
  pose();
  return {
    update(dt) { t += dt || 0; pose(); },
    set(k) { rv = k; for (const m of meshes) { m.visible = k > 0.01; m.scale.setScalar(Math.max(0.001, k)); } pose(); },
  };
}

// ───── first copy of a type: work the numbers out ─────
function makePlan(model, id, cfg) {
  const group = model.group;
  try { model.update?.(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1, lookYaw: 0, lookPitch: 0 }); } catch { /* */ }
  if (model.head) model.head.rotation.set(0, 0, 0);
  group.updateMatrixWorld(true);
  const all0 = EVO_KIT.meshBox(group, group);
  if (all0.isEmpty()) return null;
  const H = Math.max(model.height || 0, all0.max.y - Math.min(0, all0.min.y), 0.5);
  const plan = { legs: [], arms: [], lift: 0, neck: null, h0: model.height || H, rise: 0 };
  const roots = (list) => (list || []).map((s) => byPath(group, parsePath(s))).filter(Boolean);
  const legRoots = cfg.legs ? roots(cfg.legs) : [], armRoots = cfg.arms ? roots(cfg.arms) : [];
  for (const r of legRoots) plan.legs.push(...limbPlan(r, group, cfg.legK || 1.7));
  const armPlans = armRoots.map((r) => ({ root: r, path: pathOf(r, group) }));
  if (model.head && cfg.neck) plan.neck = { path: pathOf(model.head, group) };
  // try it on this (throw-away) copy's measurements: legs first → lift
  if (plan.legs.length) {
    const tmp = plan.legs.map((b) => ({ ...b, P: byPath(group, b.path) })).filter((b) => b.P); /* resolve all first */
    tmp.forEach((b) => { b.h = stretchBone(b.P, b.axis); });
    tmp.forEach((b) => b.h.set(b.k));
    group.updateMatrixWorld(true);
    const all1 = EVO_KIT.meshBox(group, group);
    plan.lift = Math.max(0, all0.min.y - all1.min.y);
    /* the groups put in for measuring stay (they are the real ones of this copy): remember them for applyPlan */
    plan._live = tmp;
  }
  // arms: long enough that the hands hang down near the ground (after the lift)
  const target = 0.06 * (H + plan.lift);
  for (const a of armPlans) {
    const rootY = new THREE.Vector3().setFromMatrixPosition(a.root.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert()).y + plan.lift;
    const b = EVO_KIT.meshBox(a.root, group);
    if (b.isEmpty()) continue;
    const L = rootY - (b.min.y + plan.lift);
    let K = L > 0.05 ? (rootY - target) / L : 1;
    K = Math.max(1, Math.min(cfg.armMax || 2.4, K));
    if (cfg.armMax && L < H * 0.15) K = cfg.armMax; /* arms reaching forward (zombie) */
    if (K < 1.08) continue;
    plan.arms.push(...limbPlan(a.root, group, K));
  }
  if (plan.neck) {
    const nc = typeof cfg.neck === 'number' ? { len: cfg.neck } : cfg.neck;
    const P = model.head.parent;
    let dm = nc.dir === Q ? v3(0, 0.7, 0.72) : nc.dir ? v3(...nc.dir) : v3(0, 1, 0.12);
    dm.normalize();
    const inv = EVO_KIT.relMatrix(P, group).invert();
    const dir = dm.clone().transformDirection(inv);
    const hb = EVO_KIT.meshBox(model.head, group);
    const hw = hb.isEmpty() ? H * 0.1 : Math.min(hb.max.x - hb.min.x, hb.max.z - hb.min.z);
    const len = nc.len * H, segs = H > 4.5 ? 6 : 5;
    const r = nc.r || Math.max(0.035, Math.min(H * 0.045, hw * 0.24));
    Object.assign(plan.neck, { dir, segs, segLen: len / segs, r });
    plan.rise = len * dm.y;
  }
  return plan;
}
function applyPlan(model, plan, reuse) {
  const group = model.group;
  // resolve every bone BEFORE changing anything (paths are from the untouched model)
  const legs = reuse || plan.legs.map((b) => ({ ...b, P: byPath(group, b.path) })).filter((b) => b.P);
  const arms = plan.arms.map((b) => ({ ...b, P: byPath(group, b.path) })).filter((b) => b.P);
  if (!reuse) legs.forEach((b) => { b.h = stretchBone(b.P, b.axis); });
  arms.forEach((b) => { b.h = stretchBone(b.P, b.axis); });
  let neck = null;
  if (plan.neck && model.head) neck = buildNeck(model, plan.neck);
  // the lift: everything goes into one group that is raised (feet back on the ground)
  let lifter = null;
  if (plan.lift > 0.001) {
    lifter = new THREE.Group(); lifter.userData.warp = true;
    for (const c of [...group.children]) { group.remove(c); lifter.add(c); }
    group.add(lifter);
  }
  const bones = [...legs, ...arms];
  return {
    set(r) {
      for (const b of bones) b.h.set(1 + (b.k - 1) * r);
      if (lifter) lifter.position.y = plan.lift * r;
      neck?.set(r);
      model.height = plan.h0 + (plan.lift + plan.rise) * r;
      model.bodyHeight = plan.h0 + plan.lift * 0.5 * r; /* stilt legs make it a bit heavier, a neck doesn't */
    },
    update(dt) { neck?.update(dt); },
  };
}

export function applyWarp(model, id) {
  const cfg = EVO_WARP[id];
  if (!cfg || !model?.group) return;
  let plan = CACHE.get(id), live = null;
  try {
    if (!plan) {
      plan = makePlan(model, id, cfg);
      CACHE.set(id, plan);
      live = plan?._live || null;
      if (plan) delete plan._live;
    }
    if (!plan) return;
    const W = applyPlan(model, plan, live);
    W.set(1);
    const baseUpdate = model.update;
    model.update = function (dt, s) { baseUpdate?.call(this, dt, s); W.update(dt); };
    if (model.evo) {
      const sr = model.evo.setReveal;
      model.evo.setReveal = (k, fl = 0) => { sr(k, fl); W.set(Math.max(0, Math.min(1, k))); };
      model.evo.warp = warpKinds(id);
      model.evo.warpInfo = { legs: plan.legs.length, arms: plan.arms.map((b) => +b.K.toFixed(2)), lift: +plan.lift.toFixed(2), rise: +plan.rise.toFixed(2), height: +model.height.toFixed(2) };
    }
  } catch (e) { console.warn('evo warp failed for', id, e); }
}
