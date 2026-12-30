// 🏗️ v49E Creative Structure Tool (kid, Issue #41: "next add a structure tool only creative can unlock which can summon villages dungeons and more")
// Only in 🎨 Creative (it is in the Creative / admin item grid, never crafted or found). In survival it does nothing: "Creative only".
// Hold it → right-click (or E) = pick a structure → a see-through box shows where it goes (on the block you aim at)
// → R = turn it 90° → click = build it. Right-click / Esc = cancel the box.
// It builds the very same structures the worlds make (structures.js: villages, the Grand Valley town, dungeons, mineshafts,
// watchtowers, desert ruins, snow huts, bog shacks, shipwrecks; cinder.js: Cinder Fortress + its hall).
// Blocks go through world.set (One Block: run.world; Wild World / Cinderdeep: the column diff), so they are saved like your own blocks.
// Parts in Wild World columns that aren't loaded are written straight into the save (world.patchDiff), so huge ones are whole.
// Big ones are written over a few frames (STRUCTURE_TOOL.blocksPerFrame) so the game never freezes. Chests get their normal loot,
// villages get villagers + animals + a Gunsteel Golem, dungeons / fortresses get working spawners (main.js updatePlacedStructures).
// A placed structure is remembered in run.placedStructs (only its people / spawners / chest spots; the blocks are in the world save).
//   createStructureTool({ scene, world, game, ui, audio, fx, input, keyOf, fillLoot, keys })
//     → { frame(eye, dir), update(dt), hint(), openPicker(), cancel(), picking(), busy(), finishNow(), near(P, r), clear(), dev }
import * as THREE from 'three';
import { STRUCTURE_TOOL as T } from './data/balance.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { stampStructure } from './structures.js';
import { wildIDs } from './wild.js';
import { cinderFortressStamp } from './cinder.js';
import { colKey } from './world.js';
import { textSprite } from './hub.js';

const CYAN = 0x4ad8ff, RED = 0xff4a4a;
export const STAMPS = T.stamps;
export const stampById = (id) => T.stamps.find((s) => s.id === id) || null;

// turn a local (x, z) by r quarter turns
function rot(x, z, r) { return r === 1 ? [-z, x] : r === 2 ? [-x, -z] : r === 3 ? [z, -x] : [x, z]; }

export function createStructureTool({ scene, world, game, ui, audio, fx, input, keyOf, fillLoot, keys }) {
  const ID = wildIDs();
  const ONE = B('oneBlock'), CHESTS = new Set([B('ruinChest'), B('cinderChest'), B('lootCrate')]);
  // ---------- plans (every block of a structure in local space: floor level = 0 at the middle) ----------
  const planCache = new Map();
  function makePlan(S, seed) {
    const meta = { type: S.type || 'fortress', grand: !!S.grand, chests: [], spawners: [], jobs: [], beds: [], homes: [], pens: [], golemSpots: null };
    let raw;
    if (S.kind === 'cinder') {
      const f = cinderFortressStamp(0, !!S.hallOnly);
      raw = f.blocks; meta.spawners = f.spawners; meta.chests = f.chests.map((c) => [...c, 'cinder']);
    } else {
      const { st, blocks } = stampStructure(S.type, { seed, h: 0, ID, grand: !!S.grand });
      const under = st.yMid !== undefined, dy = under ? 1 - st.yMid : 0; // dungeon / mineshaft: their floor sits on the block you aim at
      const trim = S.type === 'desertRuin' ? -7 : -T.trimBelow; // (the desert ruin has a hidden room under it)
      raw = [];
      for (const [x, y, z, n] of blocks) {
        const yy = y + dy;
        if (!under && yy < trim) { if (n) raw.push([x, yy, z, n, 2]); continue; } // deep foundation: soft (2) = only fills gaps under it in Wild World / Cinderdeep, never in the One Block void
        raw.push([x, yy, z, S.type === 'sunkenShip' && n === ID.water ? 0 : n]); // a shipwreck on land: no water left in the hull to flood out
      }
      meta.chests = st.chests.map(([x, y, z]) => [x, y + dy, z, st.chestKinds?.[`${x},${y},${z}`] || st.type]);
      meta.spawners = st.spawners.map(([x, y, z]) => [x, y + dy, z]);
      meta.jobs = (st.jobs || []).map(([p, x, y, z]) => [p, x, y + dy, z]);
      meta.beds = (st.beds || []).map(([x, z, y]) => [x, z, y + dy]);
      meta.homes = (st.homes || []).map(([x, y, z]) => [x, y + dy, z]);
      meta.pens = (st.pens || []).map((p) => ({ ...p, y: p.y + dy }));
      meta.golemSpots = st.golemSpots || null;
    }
    // last write wins (the generators paint over themselves), then sort by 16×16 patch so each batch touches few chunks
    const map = new Map();
    for (const e of raw) map.set(((e[0] + 512) * 1024 + (e[2] + 512)) * 1024 + (e[1] + 512), e);
    const list = [...map.values()];
    list.sort((a, b) => (a[0] >> 4) - (b[0] >> 4) || (a[2] >> 4) - (b[2] >> 4) || a[1] - b[1]);
    const bb = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
    let solid = 0;
    for (const [x, y, z, n, soft] of list) {
      if (!n || soft === 2) continue;
      solid++;
      if (x < bb.x0) bb.x0 = x; if (x > bb.x1) bb.x1 = x; if (y < bb.y0) bb.y0 = y; if (y > bb.y1) bb.y1 = y; if (z < bb.z0) bb.z0 = z; if (z > bb.z1) bb.z1 = z;
    }
    return { S, seed, list, bb, solid, meta };
  }
  function planFor(id) {
    let p = planCache.get(id);
    if (!p) { p = makePlan(stampById(id), (Math.random() * 1e9) | 0); planCache.set(id, p); }
    return p;
  }
  const newSeed = (id) => planCache.delete(id); // the next one of the same kind looks a bit different

  // ---------- 3D bits: the see-through box, an arrow for "front", a label ----------
  const unit = new THREE.BoxGeometry(1, 1, 1), edgeGeo = new THREE.EdgesGeometry(unit);
  const fillMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const lineMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.95, fog: false });
  const preview = new THREE.Group();
  const pFill = new THREE.Mesh(unit, fillMat), pEdge = new THREE.LineSegments(edgeGeo, lineMat);
  pFill.renderOrder = 5; pEdge.renderOrder = 6;
  preview.add(pFill, pEdge);
  const floorMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), floorMat); // the footprint on the ground
  floor.renderOrder = 6;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  arrow.renderOrder = 7;
  scene.add(preview, floor, arrow);
  preview.visible = floor.visible = arrow.visible = false;
  let label = null, labelText = '';
  function setLabel(text, color, at) {
    if (!text) { if (label) label.visible = false; return; }
    if (text !== labelText || !label) {
      if (label) { scene.remove(label); label.material.map.dispose(); label.material.dispose(); }
      label = textSprite(text, color, 48); label.scale.multiplyScalar(2.4); label.renderOrder = 10; label.material.depthTest = false;
      scene.add(label); labelText = text;
    }
    label.visible = true; label.position.copy(at);
  }

  // ---------- state ----------
  const sel = { id: null, rot: 0, anchor: null, ok: false, why: '' };
  let job = null, heldThisFrame = false, lastRun = null, lastJob = null;
  const dimOf = () => (game.run?.wild ? game.run.dim || 'over' : 'ob');
  function cancel(quiet) { if (!sel.id) return false; sel.id = null; sel.anchor = null; if (!quiet) { audio.play('ui'); ui.toast('✋ Structure cancelled'); } return true; }

  // world box of the plan at an anchor + turn
  function worldBox(p, A, r) {
    const c = [rot(p.bb.x0, p.bb.z0, r), rot(p.bb.x1, p.bb.z1, r)];
    return { x0: A[0] + Math.min(c[0][0], c[1][0]), x1: A[0] + Math.max(c[0][0], c[1][0]), y0: A[1] + p.bb.y0, y1: A[1] + p.bb.y1, z0: A[2] + Math.min(c[0][1], c[1][1]), z1: A[2] + Math.max(c[0][1], c[1][1]) };
  }
  function check(bx) {
    if (world.cols) {
      if (bx.y1 >= world.colH - 1) return 'too high here — aim lower';
      if (bx.y0 < 1) return 'too deep here — aim higher';
    } else if (Math.abs(bx.x0) > 400 || Math.abs(bx.x1) > 400 || Math.abs(bx.z0) > 400 || Math.abs(bx.z1) > 400 || bx.y1 > 200 || bx.y0 < -60) return 'too far from the One Block';
    if (job) return 'still building the last one…';
    return '';
  }

  // ---------- holding it ----------
  function frame(eye, dir) {
    heldThisFrame = true;
    if (!game.creative) {
      if (input.pressed('Mouse0') || input.pressed('Mouse2')) { audio.play('dry'); ui.toast('🏗️ Creative only — turn on 🎨 Creative mode to use the Structure Tool', '#ff9a5a'); }
      sel.id = null; return;
    }
    if (!sel.id) {
      if (input.pressed('Mouse2')) { audio.play('ui'); openPicker(); }
      else if (input.pressed('Mouse0')) { audio.play('dry'); ui.toast('🏗️ Right-click (or E) to pick a structure first', '#9fe6ff'); }
      return;
    }
    const hit = world.raycast(eye, dir, T.reach);
    if (hit) sel.anchor = [hit.x, hit.y, hit.z];
    else { const d = 24; sel.anchor = [Math.floor(eye.x + dir.x * d), Math.floor(eye.y + dir.y * d), Math.floor(eye.z + dir.z * d)]; } // nothing there: it floats in front of you
    if (input.pressed(keys?.reload || 'KeyR')) { sel.rot = (sel.rot + 1) % 4; audio.play('click'); }
    if (input.pressed('Mouse2')) { cancel(); return; }
    if (input.pressed('Mouse0')) place();
  }
  function drawPreview() {
    const show = heldThisFrame && game.mode === 'run' && sel.id && sel.anchor && game.creative;
    heldThisFrame = false;
    if (!show) { preview.visible = floor.visible = arrow.visible = false; setLabel(null); return; }
    const p = planFor(sel.id), A = sel.anchor, bx = worldBox(p, A, sel.rot);
    sel.why = check(bx); sel.ok = !sel.why;
    const sx = bx.x1 - bx.x0 + 1, sy = bx.y1 - bx.y0 + 1, sz = bx.z1 - bx.z0 + 1;
    preview.position.set(bx.x0 + sx / 2, bx.y0 + sy / 2, bx.z0 + sz / 2);
    preview.scale.set(sx + 0.04, sy + 0.04, sz + 0.04);
    floor.position.set(bx.x0 + sx / 2, A[1] + 1.03, bx.z0 + sz / 2); floor.scale.set(sx, 1, sz);
    const col = sel.ok ? CYAN : RED;
    fillMat.color.setHex(col); lineMat.color.setHex(col); floorMat.color.setHex(col);
    const t = performance.now() * 0.001;
    floorMat.opacity = 0.22 + Math.sin(t * 2) * 0.06; // a slow, soft pulse (no strobe)
    // the arrow points at the structure's "front" (local +z), so you can see it turn
    const [fx2, fz2] = rot(0, p.bb.z1 + 3, sel.rot);
    arrow.position.set(A[0] + 0.5 + fx2, A[1] + 2.2, A[2] + 0.5 + fz2);
    arrow.rotation.set(0, Math.atan2(fx2, fz2), 0);
    preview.visible = floor.visible = arrow.visible = true;
    const S = p.S;
    setLabel(sel.ok ? `${S.icon} ${S.name} · ${sx} × ${sy} × ${sz} · R = turn` : `${S.icon} ${sel.why}`, sel.ok ? '#dff6ff' : '#ff9a8a', new THREE.Vector3(bx.x0 + sx / 2, bx.y1 + 2.5, bx.z0 + sz / 2));
  }

  // ---------- building it ----------
  function place(at = sel.anchor, r = sel.rot, id = sel.id) {
    const run = game.run;
    if (!run || !id) return false;
    if (!game.creative && !dev.allowSurvival) { ui.toast('🏗️ Creative only', '#ff9a5a'); return false; }
    const p = planFor(id), bx = worldBox(p, at, r), why = check(bx);
    if (why) { audio.play('dry'); ui.toast(`❌ ${why}`, '#ff7a5a'); return false; }
    job = { p, A: [...at], r, i: 0, dim: dimOf(), cols: new Map(), written: 0 };
    lastJob = job;
    newSeed(id);
    audio.play('levelUp');
    ui.toast(`🏗️ Building ${p.S.icon} ${p.S.name}…`, '#9fe6ff');
    fx.burst(new THREE.Vector3(at[0] + 0.5, at[1] + 1.5, at[2] + 0.5), ['#4ad8ff', '#dff6ff', '#ffffff'], 22, 4, 0.1, 0.8, 3, { spread: 2 });
    return true;
  }
  function work(budget, gens) {
    const j = job, { list, meta } = j.p, run = game.run, cols = !!world.cols, H = world.colH;
    while (j.i < list.length && budget > 0) {
      const [lx, ly, lz, n, soft] = list[j.i];
      const [rx, rz] = rot(lx, lz, j.r), x = j.A[0] + rx, y = j.A[1] + ly, z = j.A[2] + rz;
      if (cols && (y < 1 || y >= H - 1)) { j.i++; continue; }
      if (!cols && (Math.abs(x) > 400 || Math.abs(z) > 400 || y > 200 || y < -60)) { j.i++; continue; }
      let cur, gen = null;
      if (cols && !world.hasColumn(x >> 4, z >> 4)) { // 🌍 not loaded: compare with the generated column + its saved changes, write into the save
        const ck = colKey(x >> 4, z >> 4);
        gen = j.cols.get(ck);
        if (!gen) { if (gens <= 0) break; gens--; gen = world.gen(x >> 4, z >> 4); j.cols.set(ck, gen); }
        const i = ((y << 4) + (z & 15)) * 16 + (x & 15), d = world.diff.get(ck);
        cur = d && d[i] !== undefined ? d[i] : gen[i];
      } else cur = world.get(x, y, z);
      j.i++;
      const cb = BLOCK_BY_NUM[cur];
      if (cur === ONE || (cb && cb.hard >= 90 && !cb.fluid) || (!cols && x === 0 && y === 0 && z === 0)) continue; // never the One Block, Deeprock, hub / portal blocks
      if (soft === 2 && !cols) continue; // (One Block: no deep foundations hanging in the void)
      if (soft && cur && !cb?.fluid) continue; // stilts stop at the ground
      if (cur === n) continue;
      if (gen) world.patchDiff(x, y, z, n); else world.set(x, y, z, n);
      if (CHESTS.has(cur) && !CHESTS.has(n)) delete run.chests?.[keyOf(x, y, z)];
      j.written++; budget--;
    }
    if (j.i >= list.length) finish();
    void meta;
  }
  function finish() {
    const j = job, run = game.run, { meta, S } = j.p;
    job = null;
    const W = (x, y, z) => { const [rx, rz] = rot(x, z, j.r); return [j.A[0] + rx, j.A[1] + y, j.A[2] + rz]; };
    run.chests ||= {};
    for (const [x, y, z, kind] of meta.chests) { const w = W(x, y, z); run.chests[keyOf(...w)] = fillLoot(kind); } // 📦 fresh loot in every chest
    run.placedStructs ||= [];
    const n = (run.placedN = (run.placedN || 0) + 1);
    const rec = {
      id: `placed${n}@${j.A[0]},${j.A[2]}`, stamp: S.id, type: meta.type, grand: meta.grand || undefined, dim: j.dim,
      x: j.A[0], z: j.A[2], h: j.A[1],
      spawners: meta.spawners.map(([x, y, z]) => W(x, y, z)),
      jobs: meta.jobs.map(([pr, x, y, z]) => [pr, ...W(x, y, z)]),
      beds: meta.beds.map(([x, z, y]) => { const w = W(x, y, z); return [w[0], w[2], w[1]]; }),
      homes: meta.homes.map(([x, y, z]) => W(x, y, z)),
      pens: meta.pens.map((pp) => { const w = W(pp.x, pp.y, pp.z); return { kind: pp.kind, x: w[0], y: w[1], z: w[2] }; }),
    };
    if (meta.golemSpots) rec.golemSpots = meta.golemSpots.map(([gx, gz]) => { const w = W(Math.floor(gx), 0, Math.floor(gz)); return [w[0] + 0.5, w[2] + 0.5]; });
    run.placedStructs.push(rec);
    j.cols.clear();
    ui.toast(`✅ ${S.icon} ${S.name} built! ${j.written.toLocaleString('en-US')} blocks${meta.chests.length ? ` · 📦 ${meta.chests.length} chest${meta.chests.length > 1 ? 's' : ''}` : ''}${meta.jobs.length ? ' · villagers on the way' : ''}`, '#9fe6ff');
    audio.play('chest');
    game.onStructurePlaced?.(rec);
  }
  function update(dt) {
    if (game.run !== lastRun) { lastRun = game.run; sel.id = null; job = null; }
    drawPreview();
    if (job && game.mode === 'run' && job.dim === dimOf()) work(T.blocksPerFrame, T.gensPerFrame);
    void dt;
  }
  // write everything that's left right now (before saving / leaving)
  function finishNow() { let k = 0; while (job && job.dim === dimOf() && k++ < 100000) work(1e9, 1e9); }

  // ---------- the picker (right-click / E; in VR the left trigger) ----------
  function openPicker() {
    if (!game.creative) { audio.play('dry'); ui.toast('🏗️ Creative only — turn on 🎨 Creative mode to use the Structure Tool', '#ff9a5a'); return; }
    ui.openPanel('custom', {
      build(body) {
        const cards = T.stamps.map((S) => `<button class="btn sttCard${sel.id === S.id ? ' on' : ''}" data-id="${S.id}" title="${S.desc}"><span class="sttIco">${S.icon}</span><b>${S.name}</b><small>${S.desc}</small></button>`).join('');
        body.innerHTML = `<div class="orders vtmenu sttMenu"><h2>🏗️ Structure Tool <small class="mute">🎨 Creative</small></h2>
          ${job ? `<p>🔨 Building ${job.p.S.icon} ${job.p.S.name}… ${Math.floor((job.i / Math.max(1, job.p.list.length)) * 100)}%</p>` : ''}
          <p class="mute small">Pick one, then aim: a see-through box shows where it goes. <kbd>R</kbd> turn 90° · <kbd>Click</kbd> build · <kbd>Right-click</kbd> / <kbd>Esc</kbd> cancel.</p>
          <div class="sttGrid">${cards}</div>
          <div class="vtbtns">${sel.id ? '<button class="btn small" id="sttRot">↻ Turn 90°</button><button class="btn small" id="sttCancel">✖ Cancel box</button>' : ''}<button class="btn small" id="sttClose">✕ Close</button></div></div>`;
        body.querySelectorAll('.sttCard').forEach((b) => (b.onclick = () => { sel.id = b.dataset.id; planFor(sel.id); audio.play('click'); ui.closePanel(); ui.toast(`${stampById(sel.id).icon} ${stampById(sel.id).name}: aim + click to build · R turn`, '#9fe6ff'); }));
        const on = (id, f) => { const el = body.querySelector('#' + id); if (el) el.onclick = f; };
        on('sttRot', () => { sel.rot = (sel.rot + 1) % 4; audio.play('click'); ui.closePanel(); });
        on('sttCancel', () => { ui.closePanel(); cancel(); });
        on('sttClose', () => ui.closePanel());
      },
    });
  }
  function hint() {
    if (!game.creative) return '🏗️ <span class="needpick">Creative only</span>';
    const b = job ? ` <small>(building ${Math.floor((job.i / Math.max(1, job.p.list.length)) * 100)}%)</small>` : '';
    if (!sel.id) return `🏗️ <kbd>Right-click</kbd> / <kbd>E</kbd> pick a structure${b}`;
    const S = stampById(sel.id);
    return `${S.icon} <kbd>Click</kbd> build ${S.name} · <kbd>R</kbd> turn · <kbd>Right</kbd> cancel${b}`;
  }
  // placed structures near you in this world (main.js gives them villagers / golems / spawners)
  function near(P, r = 72) {
    const d = dimOf(), out = [];
    for (const s of game.run?.placedStructs || []) if (s.dim === d && Math.hypot(s.x - P.x, s.z - P.z) < r + (s.grand ? 70 : 0)) out.push(s);
    return out;
  }
  function clear() { sel.id = null; sel.anchor = null; job = null; preview.visible = floor.visible = arrow.visible = false; setLabel(null); }
  // 🧪 test hooks (game.dev.structTool / game.dev.placeStructure)
  const dev = {
    allowSurvival: false,
    stamps: () => T.stamps.map((s) => s.id),
    plan: (id) => { const p = planFor(id); return { blocks: p.list.length, solid: p.solid, bb: p.bb, chests: p.meta.chests.length, spawners: p.meta.spawners.length, jobs: p.meta.jobs.length }; },
    place(id, x, y, z, r = 0) { if (!stampById(id)) return 'no such stamp'; return place([x, y, z], r % 4, id); },
    finish: finishNow,
    get job() { return job ? { stamp: job.p.S.id, i: job.i, of: job.p.list.length, written: job.written } : null; },
    get sel() { return sel; },
    select(id) { sel.id = id; return !!stampById(id); },
    showPreview(id, at, r = 0) { sel.id = id; sel.anchor = at; sel.rot = r; heldThisFrame = true; drawPreview(); return sel.ok; }, // (for pictures)
    // how many of the last structure's blocks are really in the world now (loaded columns / One Block; skips soft stilts + protected cells)
    verifyLast(samples = 0) {
      const j = lastJob; if (!j) return null;
      let checked = 0, match = 0; const bad = [], pick = [];
      for (const [lx, ly, lz, n, soft] of j.p.list) {
        if (soft) continue;
        const [rx, rz] = rot(lx, lz, j.r), x = j.A[0] + rx, y = j.A[1] + ly, z = j.A[2] + rz;
        if (world.cols && (y < 1 || y >= world.colH - 1)) continue;
        let cur;
        if (world.cols && !world.hasColumn(x >> 4, z >> 4)) { const d = world.diff.get(colKey(x >> 4, z >> 4)), i = ((y << 4) + (z & 15)) * 16 + (x & 15); if (!d || d[i] === undefined) continue; cur = d[i]; } // (unloaded: what's in the save)
        else cur = world.get(x, y, z);
        checked++;
        if (cur === n) { match++; if (n && pick.length < samples && Math.random() < 0.05) pick.push([x, y, z, n]); } else if (bad.length < 5) bad.push([x, y, z, n, cur]);
      }
      return { stamp: j.p.S.id, A: j.A, r: j.r, checked, match, bad, pick, chests: j.p.meta.chests.map(([x, y, z]) => { const [rx, rz] = rot(x, z, j.r); return [j.A[0] + rx, j.A[1] + y, j.A[2] + rz]; }) };
    },
  };
  return { frame, update, hint, openPicker, cancel, picking: () => !!sel.id, busy: () => !!job, finishNow, near, clear, dev };
}
