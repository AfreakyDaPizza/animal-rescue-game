// 🔩 v47 Reinforcer helper (kid, Issue #41: "add a new guard called the reinforcer they reinforce every single block and you choose like pick a block to reinforce").
// A hired worker. Its job list (h.rq = [[x, y, z], ...]) is filled by you (🪄 Villager Tool: pick blocks / a box / everything near here)
// or by itself (🤖 Auto: every block you built near where it works). It walks to each block and rivets it: the block becomes monster-proof,
// exactly like the 🔩 Reinforcer item (world.setReinforced). Free but slow; a Reinforcer item in its main hand = faster + uses durability.
// helpers.js calls: dressReinforcer(model), createReinforceJob(...).step(h, dt) while it works, .update(dt) every frame.
import * as THREE from 'three';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { ITEMS } from './data/items.js';
import { HIRE, REINFORCER as R } from './data/balance.js';
import { audio } from './audio.js';

const key = (x, y, z) => `${x},${y},${z}`;

/* ---------- 👷 the look (original): hi-vis vest, tool belt with pouches + wrench, welding goggles, rivet canister on the back, a Rivet Driver ---------- */
const mats = {};
function mat(name) {
  if (mats[name]) return mats[name];
  const M = {
    vest: () => new THREE.MeshLambertMaterial({ color: 0xff8a1f }),
    strip: () => new THREE.MeshStandardMaterial({ color: 0xdfe6ea, emissive: 0x6a7378, roughness: 0.35, metalness: 0.3 }),
    leather: () => new THREE.MeshLambertMaterial({ color: 0x5a3a22 }),
    pouch: () => new THREE.MeshLambertMaterial({ color: 0x7a5232 }),
    brass: () => new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 0.3, roughness: 0.4 }),
    steel: () => new THREE.MeshStandardMaterial({ color: 0xaab6c2, metalness: 0.25, roughness: 0.45 }),
    dark: () => new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.2, roughness: 0.6 }),
    blue: () => new THREE.MeshStandardMaterial({ color: 0x3f7cc4, metalness: 0.2, roughness: 0.5 }),
    glow: () => new THREE.MeshBasicMaterial({ color: 0x7fe6ff }),
    lens: () => new THREE.MeshStandardMaterial({ color: 0x2fb8c8, emissive: 0x0d4a52, metalness: 0.2, roughness: 0.1 }),
  };
  return (mats[name] = M[name]());
}
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(m)); o.position.set(x, y, z); parent.add(o); return o; };

/* the Rivet Driver (held in the right hand; points forward, the glowing tip is where the rivets come out) */
function buildDriver() {
  const g = new THREE.Group();
  box(0.08, 0.17, 0.09, 'dark', 0, -0.04, 0, g); // grip
  box(0.11, 0.12, 0.32, 'blue', 0, 0.08, 0.07, g); // body
  box(0.115, 0.03, 0.2, 'vest', 0, 0.08, 0.08, g); // orange stripe
  box(0.05, 0.05, 0.17, 'steel', 0, 0.165, 0.05, g); // rivet strip on top
  for (let i = 0; i < 4; i++) box(0.035, 0.03, 0.03, 'brass', 0, 0.2, -0.01 + i * 0.04, g); // rivet heads
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), mat('steel'));
  noz.rotation.x = Math.PI / 2; noz.position.set(0, 0.08, 0.28); g.add(noz);
  const tip = box(0.045, 0.045, 0.03, 'glow', 0, 0.08, 0.35, g);
  g.userData.tip = tip;
  return g;
}

export function dressReinforcer(v) {
  const g = v.group;
  // hi-vis vest with silver reflective strips (front + back)
  box(0.53, 0.54, 0.32, 'vest', 0, 1.02, 0, g);
  box(0.535, 0.05, 0.325, 'strip', 0, 0.86, 0, g);
  box(0.535, 0.05, 0.325, 'strip', 0, 1.12, 0, g);
  // tool belt: leather band, brass buckle, 2 pouches with bolts, a wrench on the side
  box(0.55, 0.09, 0.35, 'leather', 0, 0.64, 0, g);
  box(0.1, 0.08, 0.03, 'brass', 0, 0.64, 0.18, g);
  for (const sx of [-1, 1]) { box(0.13, 0.15, 0.1, 'pouch', sx * 0.19, 0.57, 0.15, g); box(0.035, 0.035, 0.02, 'steel', sx * 0.19, 0.6, 0.205, g); }
  box(0.035, 0.24, 0.035, 'steel', 0.3, 0.55, -0.02, g);
  box(0.09, 0.05, 0.035, 'steel', 0.3, 0.68, -0.02, g);
  // rivet canister on the back with a glowing gauge
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 10), mat('steel'));
  can.position.set(0, 1.0, -0.25); g.add(can);
  box(0.12, 0.04, 0.12, 'dark', 0, 1.2, -0.25, g);
  box(0.06, 0.06, 0.02, 'glow', 0, 1.02, -0.355, g);
  // welding goggles on the forehead (hidden under a helmet, like the hat)
  for (const o of [box(0.5, 0.06, 0.02, 'dark', 0, 0.14, 0.245, v.head), box(0.15, 0.12, 0.04, 'brass', -0.11, 0.14, 0.255, v.head), box(0.15, 0.12, 0.04, 'brass', 0.11, 0.14, 0.255, v.head),
    box(0.11, 0.08, 0.02, 'lens', -0.11, 0.14, 0.28, v.head), box(0.11, 0.08, 0.02, 'lens', 0.11, 0.14, 0.28, v.head)]) o.userData.hat = true;
  // the Rivet Driver in the hand (the hand group is hidden while it holds a real item)
  const d = buildDriver();
  d.position.set(0, 0.04, 0.02);
  v.hand.add(d);
  v.driver = d;
  return v;
}

/* ---------- 🔧 the job ---------- */
export function createReinforceJob({ scene, world, deps }) {
  const api = { done: 0 };
  /* the same blocks the 🔩 Reinforcer item refuses (One Block, water, unbreakable, plants, already-reinforced blocks) + workstations / chests (monsters never break those anyway) */
  function canReinforce(x, y, z) {
    const n = world.get(x, y, z);
    if (!n) return false;
    const b = BLOCK_BY_NUM[n];
    if (!b || n === B('oneBlock') || b.water || b.fluid || b.hard >= 90 || b.cross || b.reinforced || b.use) return false;
    return !world.isReinforced(x, y, z);
  }
  const loaded = (x, z) => !world.cols || world.hasColumn(x >> 4, z >> 4);
  function ensure(h) {
    if (!Array.isArray(h.rq)) h.rq = [];
    if (!h.rqSet) h.rqSet = new Set(h.rq.map((c) => key(...c)));
    if (!h.rSkip) h.rSkip = new Map();
  }
  /* add blocks to a Reinforcer's list → how many were new */
  function add(h, cells) {
    ensure(h);
    let n = 0;
    for (const c of cells) {
      if (h.rq.length >= R.maxQueue) break;
      const k = key(c[0], c[1], c[2]);
      if (h.rqSet.has(k) || !canReinforce(c[0], c[1], c[2])) continue;
      h.rq.push([c[0], c[1], c[2]]); h.rqSet.add(k); h.rSkip.delete(k); n++;
    }
    return n;
  }
  function removeAt(h, i) { const c = h.rq[i]; h.rq.splice(i, 1); h.rqSet.delete(key(...c)); if (h.rCur === c) h.rCur = null; }
  /* click a block: in the list → take it out, else put it in. Returns 'added' | 'removed' | 'no' (can't be reinforced) | 'full' */
  function toggle(h, x, y, z) {
    ensure(h);
    const k = key(x, y, z);
    if (h.rqSet.has(k)) { removeAt(h, h.rq.findIndex((c) => key(...c) === k)); return 'removed'; }
    if (h.rq.length >= R.maxQueue) return 'full';
    return add(h, [[x, y, z]]) ? 'added' : 'no';
  }
  /* every block in a box (2 corners), at most R.maxBox per side */
  function addBox(h, a, b) {
    const lo = [0, 1, 2].map((i) => Math.min(a[i], b[i])), hi = [0, 1, 2].map((i) => Math.min(Math.max(a[i], b[i]), Math.min(a[i], b[i]) + R.maxBox - 1));
    const cells = [];
    for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) for (let z = lo[2]; z <= hi[2]; z++) if (canReinforce(x, y, z)) cells.push([x, y, z]);
    return { n: add(h, cells), clipped: [0, 1, 2].some((i) => Math.abs(a[i] - b[i]) + 1 > R.maxBox) };
  }
  /* every block YOU built within r blocks of P (nearest first) */
  function nearCells(P, r, h) {
    const cx = Math.floor(P.x), cy = Math.floor(P.y), cz = Math.floor(P.z), out = [];
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
      if (d2 > r * r || !loaded(x, z) || !canReinforce(x, y, z) || !world.isPlaced(x, y, z)) continue;
      if (h && h.rSkip?.has(key(x, y, z))) continue;
      out.push([x, y, z, d2]);
    }
    return out.sort((p, q) => p[3] - q[3]);
  }
  const addNear = (h, P, r = R.nearR) => add(h, nearCells(P, r, null));
  function clear(h) { h.rq = []; h.rqSet = new Set(); h.rCur = null; h.riveting = false; }

  /* speed + tool: a Reinforcer item in its main hand makes it faster */
  function tool(h) { const s = h.equip.main, it = s && ITEMS[s.id]; return it?.reinforcer ? { s, it, mul: R.toolSpeed[it.reinforcer] || 1 } : null; }
  const every = (h) => HIRE.reinforcer.every / (tool(h)?.mul || 1);

  /* ✨ a glowing frame that snaps onto the block when it's locked */
  const flashes = [];
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02));
  function flash(x, y, z) {
    const m = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 1, depthWrite: false }));
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    m.renderOrder = 6;
    scene.add(m);
    flashes.push({ m, t: 0 });
  }
  /* 🟦 your picks: see-through blue boxes on the blocks waiting in the lists (shown while you hold the Villager Tool) */
  const MAXM = 600;
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.03, 1.03, 1.03), new THREE.MeshBasicMaterial({ color: 0x4fc8ff, transparent: true, opacity: 0.28, depthWrite: false }), MAXM);
  marks.count = 0; marks.frustumCulled = false; marks.renderOrder = 5; marks.visible = false;
  scene.add(marks);
  const mtx = new THREE.Matrix4();
  let markT = 0;
  api.showMarks = false;
  function updateMarks(dt, list, P) {
    markT -= dt;
    if (!api.showMarks) { marks.visible = false; return; }
    marks.visible = true;
    if (markT > 0) return;
    markT = 0.2;
    const cells = [];
    for (const h of list) if (h.role === 'reinforcer' && h.rq) for (const c of h.rq) { const d = Math.abs(c[0] - P.x) + Math.abs(c[1] - P.y) + Math.abs(c[2] - P.z); if (d < 60) cells.push([c, d]); }
    cells.sort((a, b) => a[1] - b[1]);
    let i = 0;
    for (const [c] of cells) { if (i >= MAXM) break; mtx.makeTranslation(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5); marks.setMatrixAt(i++, mtx); }
    marks.count = i;
    marks.instanceMatrix.needsUpdate = true;
  }

  /* one Reinforcer at work → { target, near } for its walking, or null (nothing to do: go home) */
  function step(h, dt) {
    ensure(h);
    // 🤖 Auto: nothing in the list → look for blocks you built near where it works
    if (!h.rq.length && h.rAuto !== false) {
      h.rAutoT = (h.rAutoT || 0) - dt;
      if (h.rAutoT <= 0) {
        h.rAutoT = R.autoEvery;
        for (const [k, t] of h.rSkip) if (api.clock - t > 60) h.rSkip.delete(k); /* try skipped blocks again after a minute */
        add(h, nearCells(h.home, R.nearR, h));
      }
    }
    let c = h.rCur;
    if (c && (!h.rqSet.has(key(...c)) || (loaded(c[0], c[2]) && !canReinforce(c[0], c[1], c[2])))) { const i = h.rq.indexOf(c); if (i >= 0) removeAt(h, i); c = h.rCur = null; }
    if (!c) {
      h.riveting = false;
      let bi = -1, bd = 1e9;
      for (let i = h.rq.length - 1; i >= 0; i--) {
        const q = h.rq[i];
        if (!loaded(q[0], q[2])) continue; /* far away in the Wild World: keep it for later */
        if (!canReinforce(q[0], q[1], q[2])) { removeAt(h, i); bi = -1; bd = 1e9; i = h.rq.length; continue; } /* broken / already done: drop it, start the search again */
        const d = (q[0] + 0.5 - h.pos.x) ** 2 + (q[1] + 0.5 - h.pos.y - 1) ** 2 * 1.5 + (q[2] + 0.5 - h.pos.z) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
      if (bi < 0) {
        if (h.rWasBusy && !h.rq.length) { h.rWasBusy = false; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.3), '🔩 All blocks reinforced!', '#7fe6ff'); audio.play('levelUp', { pos: h.pos }); }
        return null;
      }
      c = h.rCur = h.rq[bi]; h.rTry = 0; h.rivT = 0; h.rWasBusy = true;
    }
    const bx = c[0] + 0.5, by = c[1] + 0.5, bz = c[2] + 0.5;
    const hx = h.pos.x, hy = h.pos.y + 1.2, hz = h.pos.z;
    const dist = Math.hypot(bx - hx, by - hy, bz - hz);
    if (dist <= R.reach) {
      // 🔧 riveting: face the block, aim the Rivet Driver, sparks + rattle, then the clunk
      h.riveting = true;
      h.yaw = Math.atan2(bx - hx, bz - hz);
      h.rAim = Math.atan2(by - hy, Math.hypot(bx - hx, bz - hz));
      h.rivT += dt;
      h.sparkT = (h.sparkT || 0) - dt;
      if (h.sparkT <= 0) {
        h.sparkT = 0.11;
        /* the point on the block nearest its hands */
        const p = new THREE.Vector3(Math.min(c[0] + 1.02, Math.max(c[0] - 0.02, hx)), Math.min(c[1] + 1.02, Math.max(c[1] - 0.02, hy)), Math.min(c[2] + 1.02, Math.max(c[2] - 0.02, hz)));
        deps.fx.burst(p, ['#7fe6ff', '#ffffff', '#ffd27a'], 4, 3, 0.04, 0.25, 6);
      }
      h.rattleT = (h.rattleT || 0) - dt;
      if (h.rattleT <= 0) { h.rattleT = 0.45; audio.play('rivet', { pos: { x: bx, y: by, z: bz } }); }
      if (h.rivT >= every(h)) {
        world.setReinforced(c[0], c[1], c[2], true);
        h.rDone = (h.rDone || 0) + 1; api.done++;
        removeAt(h, h.rq.indexOf(c));
        h.rCur = null; h.rivT = 0;
        flash(c[0], c[1], c[2]);
        deps.fx.burst(new THREE.Vector3(bx, by, bz), ['#7fe6ff', '#cfd8e0', '#ffffff'], 12, 2.5, 0.06, 0.5, 2, { spread: 0.55, spreadY: 0.55 });
        audio.play('rivetDone', { pos: { x: bx, y: by, z: bz } });
        if (h.rDone % 25 === 0) deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.3), `🔩 ${h.rDone} blocks reinforced!`, '#7fe6ff');
        const t = tool(h);
        if (t) {
          t.s.dur = (t.s.dur ?? t.it.maxDur) - 1;
          if (t.s.dur <= 0) { h.equip.main = null; deps.dressUp(h); audio.play('crumble', { pos: h.pos }); deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.3), `💥 My ${t.it.name} broke! Going slow now.`, '#ff9a5a'); deps.toast?.(`💥 ${h.name}'s ${t.it.name} broke — it still works, just slower`, '#ff9a5a'); }
        }
      }
      return { target: h.pos, near: 9 };
    }
    h.riveting = false; h.rivT = 0;
    h.rTry = (h.rTry || 0) + dt;
    if (h.rTry > R.giveUp) { /* can't get there: skip it */
      removeAt(h, h.rq.indexOf(c));
      h.rSkip.set(key(...c), api.clock || 0);
      h.rCur = null;
      api.skipped = (api.skipped || 0) + 1;
      deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.3), "🔩 Can't reach that one — skipped", '#ffb36b');
      return { target: h.pos, near: 9 };
    }
    return { target: new THREE.Vector3(bx, c[1] + 1, bz), near: 1.2 };
  }
  /* the arm + Rivet Driver pose (after the walk animation) */
  function pose(h, dt) {
    const m = h.model, d = m.driver;
    if (!d) return;
    h.rPose = THREE.MathUtils.damp(h.rPose || 0, h.riveting ? 1 : 0, 10, dt);
    const k = h.rPose;
    if (k > 0.01) {
      const want = -(Math.PI / 2 + (h.rAim || 0)) + Math.sin(h.t * 55) * 0.04 * k; /* arm points at the block, shaking with the rivets */
      m.armR.rotation.x = m.armR.rotation.x * (1 - k) + want * k;
    }
    d.rotation.x = -m.armR.rotation.x * (1 - k) + (Math.PI / 2) * k; /* level when walking, along the arm when riveting */
    d.userData.tip.scale.setScalar(1 + (h.riveting ? 0.6 + 0.4 * Math.sin(h.t * 40) : 0));
  }
  function update(dt, list, P) {
    api.clock = (api.clock || 0) + dt;
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.t += dt;
      const a = f.t / 0.6;
      if (a >= 1) { scene.remove(f.m); f.m.material.dispose(); flashes.splice(i, 1); continue; }
      f.m.scale.setScalar(1.35 - 0.35 * Math.min(1, a * 3));
      f.m.material.opacity = 1 - a;
    }
    updateMarks(dt, list, P);
  }
  const status = (h) => { ensure(h); const t = tool(h); return { left: h.rq.length, done: h.rDone || 0, auto: h.rAuto !== false, tool: t ? `${t.it.name} (${t.s.dur ?? t.it.maxDur} uses)` : null, every: every(h) }; };
  Object.assign(api, { canReinforce, add, addBox, addNear, toggle, clear, step, pose, update, status, ensure, nearCells, flashes, marks });
  return api;
}
