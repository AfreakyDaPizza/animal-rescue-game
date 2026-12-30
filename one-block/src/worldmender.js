// 🪄 v50 Worldmender Wand (kid, Issue #41: "a tool that can replace the blocks like i might have accedentally broke the whole thing like the whole mountain")
// Hold it → click a first corner block → click a second corner block → a see-through TEAL box shows the area
// → click again (or E → ✔ Start) = a little mender drone floats over it and puts the blocks back, bottom layer first.
//  · 🌍 Wild World / 🔥 Cinderdeep: "Restore" rebuilds what the world generator made at each spot — but ONLY where it's now
//    air or water/lava. Anything standing there (your blocks, chests, defences, beds, rails, doors…) is never touched.
//    A restored block that matches the generator is dropped from the saved changes, so it's "natural" again (and saves smaller).
//    Generated chests are left out (their loot would come back = free loot).
//  · Everywhere (One Block too): "↩️ Undo last Auto Miner job" puts back what a Voidbore job removed (autoMiner.js keeps the
//    last few jobs in run.autoMiner.hist), skipping every spot that isn't air / fluid any more.
// Free to use. One job at a time, saved on the run (run.worldmender.job) so it carries on after a rejoin.
// It never fills the spot you're standing in: it waits for you to step out at the end.
//   createWorldmender({ scene, world, game, ui, audio, fx, input, blockColors, matOf, player })
//     → { frame(eye, dir), update(dt), hint(), openMenu(), clear(), dev }
import * as THREE from 'three';
import { WORLDMENDER as WM } from './data/balance.js';
import { BLOCK_BY_NUM } from './data/blocks.js';
import { colKey } from './world.js';
import { minerCellOf, rleDecode } from './autoMiner.js';
import { textSprite } from './hub.js';

const TEAL = 0x3fe0b0, RED = 0xff4a4a;

export function createWorldmender({ scene, world, game, ui, audio, fx, input, blockColors, matOf, player }) {
  const fmt = (n) => n.toLocaleString('en-US');
  const isFluid = (n) => !!BLOCK_BY_NUM[n]?.fluid;
  const openSpot = (n) => !n || isFluid(n); /* only air / water / lava can be filled */
  const jobDim = () => (game.run?.wild ? game.run.dim || 'over' : 'ob');
  const canRestore = () => !!(world.cols && world.gen);
  const ci = (x, y, z) => ((y << 4) + (z & 15)) * 16 + (x & 15);

  // ---------- what the world generator made (cached columns; the cache resets when the generator changes) ----------
  const genCache = new Map();
  let genFor = null;
  function genAt(x, y, z) {
    if (!canRestore() || y < 0 || y >= world.colH) return 0;
    if (genFor !== world.gen) { genCache.clear(); genFor = world.gen; }
    const k = colKey(x >> 4, z >> 4);
    let d = genCache.get(k);
    if (!d) { d = world.gen(x >> 4, z >> 4); genCache.set(k, d); if (genCache.size > WM.genCache) genCache.delete(genCache.keys().next().value); }
    else { genCache.delete(k); genCache.set(k, d); } /* most recently used last */
    return d[ci(x, y, z)];
  }
  /* the block now matches the generator → forget the saved change (so it's natural again, isPlaced() = false) */
  function forgetIfNatural(x, y, z, n) {
    if (!canRestore() || genAt(x, y, z) !== n) return;
    const d = world.diff.get(colKey(x >> 4, z >> 4));
    if (d) delete d[ci(x, y, z)];
  }
  function restoreTarget(x, y, z) {
    const n = world.get(x, y, z);
    if (!openSpot(n)) return 0;
    const g = genAt(x, y, z);
    if (!g || g === n) return 0;
    if (BLOCK_BY_NUM[g]?.use === 'chest') return 0; /* no free loot */
    return g;
  }
  const loaded = (x, z) => !world.cols || world.hasColumn(x >> 4, z >> 4);
  /* would a block here trap you? */
  function inPlayer(x, y, z) {
    const p = player.pos;
    return x + 1 > p.x - 0.3 && x < p.x + 0.3 && z + 1 > p.z - 0.3 && z < p.z + 0.3 && y + 1 > p.y && y < p.y + 1.8;
  }

  // ---------- boxes ----------
  const boxOf = (a, b) => ({ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), z0: Math.min(a[2], b[2]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]), z1: Math.max(a[2], b[2]) });
  const dims = (bx) => [bx.x1 - bx.x0 + 1, bx.y1 - bx.y0 + 1, bx.z1 - bx.z0 + 1];
  const tooBig = (bx) => { const [sx, sy, sz] = dims(bx); return sx > WM.maxSide || sy > WM.maxSide || sz > WM.maxSide || sx * sy * sz > WM.maxBlocks; };
  function countBox(bx) {
    if (!canRestore()) return { n: 0, far: 0 };
    let n = 0, far = 0;
    for (let z = bx.z0; z <= bx.z1; z++) for (let x = bx.x0; x <= bx.x1; x++) {
      if (!loaded(x, z)) { far++; continue; }
      for (let y = bx.y0; y <= bx.y1; y++) if (restoreTarget(x, y, z)) n++;
    }
    return { n, far };
  }
  /* restore order: bottom layer first, rows back and forth */
  function cellUp(bx, i) {
    const [sx, , sz] = dims(bx), per = sx * sz;
    const ly = Math.floor(i / per), r = i - ly * per, row = Math.floor(r / sx), col = r - row * sx;
    const zr = ly % 2 ? sz - 1 - row : row;
    return [bx.x0 + (row % 2 ? sx - 1 - col : col), bx.y0 + ly, bx.z0 + zr];
  }

  // ---------- 3D bits ----------
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const edgeGeo = new THREE.EdgesGeometry(unit);
  const fillMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const lineMat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.95, fog: false });
  const preview = new THREE.Group();
  const pFill = new THREE.Mesh(unit, fillMat), pEdge = new THREE.LineSegments(edgeGeo, lineMat);
  pFill.renderOrder = 5; pEdge.renderOrder = 6;
  preview.add(pFill, pEdge);
  preview.visible = false;
  const cursor = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xbfffe8, fog: false }));
  cursor.scale.setScalar(1.04); cursor.visible = false;
  const cornerA = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xffffff, fog: false }));
  cornerA.scale.setScalar(1.06); cornerA.visible = false;
  scene.add(preview, cursor, cornerA);
  let label = null, labelText = '';
  function setLabel(text, color, at) {
    if (!text) { if (label) label.visible = false; return; }
    if (text !== labelText || !label) {
      if (label) { scene.remove(label); label.material.map.dispose(); label.material.dispose(); }
      label = textSprite(text, color, 48); label.scale.multiplyScalar(2.2); label.renderOrder = 10; label.material.depthTest = false;
      scene.add(label); labelText = text;
    }
    label.visible = true; label.position.copy(at);
  }
  function showBox(bx, bad) {
    const [sx, sy, sz] = dims(bx);
    preview.position.set(bx.x0 + sx / 2, bx.y0 + sy / 2, bx.z0 + sz / 2);
    preview.scale.set(sx + 0.04, sy + 0.04, sz + 0.04);
    fillMat.color.setHex(bad ? RED : TEAL); lineMat.color.setHex(bad ? RED : TEAL);
    preview.visible = true;
  }
  // the job: outline, the mender drone (a round body with leafy fins and a green crystal), its building beam, a ghost block
  const jobEdge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.5, fog: false }));
  jobEdge.visible = false;
  const drone = new THREE.Group();
  {
    const shell = new THREE.MeshStandardMaterial({ color: 0xe8f2ea, roughness: 0.5, metalness: 0.2, emissive: 0x0c3a2c });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 10), shell);
    body.scale.y = 0.8;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.05, 6, 24), new THREE.MeshStandardMaterial({ color: 0xffc94a, roughness: 0.4, metalness: 0.6 }));
    band.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: TEAL }));
    gem.position.y = -0.34; gem.scale.y = 1.5;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1a3a30 }));
    eye.position.set(0, 0.05, 0.33);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.04, 6, 28), new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.8 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.1;
    const leafM = new THREE.MeshLambertMaterial({ color: 0x4fb860, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) { const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), leafM); const a = (i / 4) * Math.PI * 2 + Math.PI / 4; leaf.position.set(Math.cos(a) * 0.46, 0.18, Math.sin(a) * 0.46); leaf.rotation.set(-Math.PI / 2 + 0.4, -a, 0); drone.add(leaf); }
    drone.add(body, band, gem, eye, ring);
    drone.userData = { ring, gem };
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const ghost = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xbfffe8, transparent: true, opacity: 0.9, fog: false }));
  const droneLight = new THREE.PointLight(0x7affd0, 0, 10, 1.6);
  drone.add(droneLight);
  drone.visible = beam.visible = ghost.visible = false;
  scene.add(jobEdge, drone, beam, ghost);
  let jobLabel = null, jobLabelText = '';
  function setJobLabel(text) {
    if (!text) { if (jobLabel) jobLabel.visible = false; return; }
    if (text !== jobLabelText || !jobLabel) {
      if (jobLabel) { drone.remove(jobLabel); jobLabel.material.map.dispose(); jobLabel.material.dispose(); }
      jobLabel = textSprite(text, '#d8fff0', 40); jobLabel.scale.multiplyScalar(1.8); jobLabel.position.y = 1.4; jobLabel.material.depthTest = false; jobLabel.renderOrder = 10;
      drone.add(jobLabel); jobLabelText = text;
    }
    jobLabel.visible = true;
  }
  function hideJob() { jobEdge.visible = drone.visible = beam.visible = ghost.visible = false; droneLight.intensity = 0; setJobLabel(null); }

  // ---------- selection ----------
  const sel = { stage: 'idle', a: null, b: null, info: null, hoverKey: '', hoverInfo: null };
  let lastRun = null, heldThisFrame = false;
  const st = () => { const r = game.run; if (!r) return null; r.worldmender ||= { job: null }; return r.worldmender; };
  const hist = () => game.run?.autoMiner?.hist || [];
  function resetSel() { sel.stage = 'idle'; sel.a = sel.b = sel.info = sel.hoverInfo = null; sel.hoverKey = ''; }

  function frame(eye, dir) {
    heldThisFrame = true;
    const hit = world.raycast(eye, dir, WM.reach);
    cursor.visible = !!hit && sel.stage !== 'confirm';
    if (hit) cursor.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    if (input.pressed('Mouse2')) {
      if (sel.stage !== 'idle') { resetSel(); audio.play('ui'); ui.toast('✋ Worldmender selection cancelled'); }
      return;
    }
    if (!input.pressed('Mouse0')) return;
    if (!canRestore()) { audio.play('dry'); ui.toast('🪄 Restoring needs a generated world (Wild World / Cinderdeep). Here: E → ↩️ Undo last Auto Miner job', '#ffb37a'); return; }
    if (sel.stage === 'idle' && hit) { sel.a = [hit.x, hit.y, hit.z]; sel.stage = 'pick2'; audio.play('click'); ui.toast('🪄 Corner 1 set — now click the second corner', '#bfffe8'); }
    else if (sel.stage === 'pick2' && hit) {
      const b = [hit.x, hit.y, hit.z], bx = boxOf(sel.a, b);
      if (tooBig(bx)) { audio.play('dry'); ui.toast(`❌ Too big! Max ${WM.maxSide} blocks along each side`, '#ff7a5a'); }
      else { sel.b = b; sel.info = countBox(bx); sel.stage = 'confirm'; audio.play('click'); ui.toast(`🪄 ${dims(bx).join(' × ')} · ${fmt(sel.info.n)} blocks to put back — click again to start (right-click = cancel)`, '#bfffe8'); }
    } else if (sel.stage === 'confirm') startRestore();
  }
  function drawSelection() {
    const show = heldThisFrame && game.mode === 'run';
    heldThisFrame = false;
    if (!show) { preview.visible = cursor.visible = cornerA.visible = false; setLabel(null); return; }
    cornerA.visible = !!sel.a && sel.stage !== 'idle';
    if (sel.a) cornerA.position.set(sel.a[0] + 0.5, sel.a[1] + 0.5, sel.a[2] + 0.5);
    let bx = null, info = null;
    if (sel.stage === 'pick2' && cursor.visible) {
      const b = [Math.round(cursor.position.x - 0.5), Math.round(cursor.position.y - 0.5), Math.round(cursor.position.z - 0.5)];
      bx = boxOf(sel.a, b);
      const k = b.join(',');
      if (k !== sel.hoverKey) { sel.hoverKey = k; sel.hoverInfo = tooBig(bx) ? null : countBox(bx); }
      info = sel.hoverInfo;
    } else if (sel.stage === 'confirm') { bx = boxOf(sel.a, sel.b); info = sel.info; }
    if (!bx) { preview.visible = false; setLabel(null); return; }
    const bad = tooBig(bx), [sx, sy, sz] = dims(bx);
    showBox(bx, bad);
    setLabel(bad ? `${sx} × ${sy} × ${sz} — too big (max ${WM.maxSide})` : `${sx} × ${sy} × ${sz} · ${fmt(info?.n || 0)} blocks to put back`, bad ? '#ff9a8a' : '#e2fff4', new THREE.Vector3(bx.x0 + sx / 2, bx.y1 + 1.8, bx.z0 + sz / 2));
  }

  // ---------- the jobs ----------
  function busy(s) { if (!s.job) return false; audio.play('dry'); ui.toast('🪄 The mender drone is still busy — stop it first (E menu)', '#ffb37a'); return true; }
  function begin(s, job, msg) {
    s.job = job; resetSel(); acc = 0; lastHit = null;
    audio.play('levelUp');
    ui.toast(msg, '#bfffe8');
  }
  function startRestore(a = sel.a, b = sel.b) {
    const s = st();
    if (!s || !a || !b || !canRestore() || busy(s)) return false;
    const bx = boxOf(a, b);
    if (tooBig(bx)) return false;
    const info = countBox(bx);
    if (!info.n && !info.far) { audio.play('dry'); ui.toast('🪄 Nothing to put back in there — it already looks like the world made it'); resetSel(); return false; }
    begin(s, { mode: 'restore', box: bx, i: 0, total: dims(bx).reduce((p, q) => p * q, 1), blocks: info.n, done: 0, dim: jobDim(), later: [] }, `🪄 Mender drone out! Putting back ${fmt(info.n)} blocks`);
    return true;
  }
  function startUndo() {
    const s = st(), h = hist();
    if (!s || busy(s)) return false;
    const k = h.findIndex((e) => e.dim === jobDim());
    if (k < 0) { audio.play('dry'); ui.toast(h.length ? '↩️ The Auto Miner jobs I remember are in another world' : '↩️ No Auto Miner job to undo', '#ffb37a'); return false; }
    const e = h.splice(k, 1)[0];
    begin(s, { mode: 'undo', box: e.box, i: 0, total: e.n, blocks: e.done, done: 0, dim: e.dim, later: [], src: { n: e.n, rec: e.rec } }, `↩️ Undoing an Auto Miner job — putting back up to ${fmt(e.done)} blocks`);
    return true;
  }
  let undoBuf = null, undoFor = null; /* the decoded undo record (rebuilt after a reload) */
  const undoVal = (j, k) => { if (undoFor !== j.src) { undoFor = j.src; undoBuf = rleDecode(j.src.rec, j.src.n); } return undoBuf[k]; };
  // one cell of the job → [x, y, z, block to put] or null
  function step(j) {
    if (j.mode === 'undo') {
      const k = j.total - 1 - j.i; /* the miner went top-down, so backwards = bottom up */
      const [x, y, z] = minerCellOf(j.box, k);
      return [x, y, z, undoVal(j, k)];
    }
    const [x, y, z] = cellUp(j.box, j.i);
    return [x, y, z, -1]; /* -1 = ask the generator */
  }
  function put(j, x, y, z, v) {
    world.set(x, y, z, v);
    forgetIfNatural(x, y, z, v);
    j.done++;
    lastHit = [x, y, z, BLOCK_BY_NUM[v]];
  }
  let acc = 0, sndT = 0, paused = '', lastHit = null;
  function work(s, budget) {
    const j = s.job;
    const fxAt = [];
    let scans = 0;
    paused = '';
    while (j.i < j.total && budget > 0 && scans < 24000) {
      const [x, y, z, rec] = step(j);
      if (!loaded(x, z)) { paused = 'far'; break; }
      scans++;
      j.i++;
      let v = 0;
      if (rec === -1) v = restoreTarget(x, y, z);
      else if (rec) { const n = world.get(x, y, z); if (openSpot(n) && n !== rec) v = rec; }
      if (!v) continue;
      if (inPlayer(x, y, z)) { j.later.push([x, y, z, v]); continue; }
      put(j, x, y, z, v);
      budget--;
      if (fxAt.length < 2 && Math.random() < 0.4) fxAt.push([x, y, z, BLOCK_BY_NUM[v]]);
    }
    for (const [x, y, z, b] of fxAt) fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), [...blockColors(b).slice(0, 2), '#7affd0'], 5, 1.6, 0.07, 0.45, 4, { spread: 0.5, spreadY: 0.3 });
    if (j.i < j.total) return;
    // the spots you were standing in: wait until you step out
    j.later = j.later.filter(([x, y, z, v]) => {
      if (!loaded(x, z)) return true;
      const n = world.get(x, y, z);
      if (!openSpot(n) || n === v) return false;
      if (inPlayer(x, y, z)) return true;
      put(j, x, y, z, v); return false;
    });
    if (j.later.length) { paused = 'you'; return; }
    finish(s, true);
  }
  function finish(s, complete) {
    const j = s.job;
    s.job = null;
    hideJob();
    audio.play(complete ? 'mendDone' : 'ui');
    const what = j.mode === 'undo' ? '↩️ Auto Miner job undone' : '🪄 Area restored';
    if (complete) { ui.banner(j.mode === 'undo' ? '↩️ UNDONE!' : '🪄 ALL FIXED!', `${fmt(j.done)} blocks put back`, ''); ui.toast(`✅ ${what} — ${fmt(j.done)} blocks put back`, '#bfffe8'); }
    else ui.toast(`⏹ Mender stopped — ${fmt(j.done)} blocks put back`, '#bfffe8');
  }
  function update(dt) {
    if (game.run !== lastRun) { lastRun = game.run; resetSel(); acc = 0; lastHit = null; }
    drawSelection();
    const s = game.mode === 'run' ? st() : null, j = s?.job;
    if (!j || j.dim !== jobDim()) { hideJob(); return; }
    acc += dt;
    if (acc >= WM.tick) { const budget = Math.max(1, Math.round(WM.blocksPerSec * Math.min(acc, 0.5))); acc = 0; work(s, budget); }
    if (!s.job) return;
    // visuals
    const bx = j.box, [sx, sy, sz] = dims(bx), t = performance.now() * 0.001;
    jobEdge.visible = true; jobEdge.position.set(bx.x0 + sx / 2, bx.y0 + sy / 2, bx.z0 + sz / 2); jobEdge.scale.set(sx + 0.06, sy + 0.06, sz + 0.06);
    const tgt = lastHit ? new THREE.Vector3(lastHit[0] + 0.5, lastHit[1] + 0.5, lastHit[2] + 0.5) : new THREE.Vector3(bx.x0 + sx / 2, bx.y0 + 0.5, bx.z0 + sz / 2);
    const home = new THREE.Vector3(tgt.x, tgt.y + 3.2 + Math.sin(t * 1.7) * 0.15, tgt.z);
    if (!drone.visible) drone.position.copy(home);
    drone.position.lerp(home, Math.min(1, dt * 4));
    drone.visible = true; droneLight.intensity = 2;
    drone.userData.ring.rotation.z += dt * 1.8; drone.userData.gem.rotation.y += dt * 2;
    const pct = Math.floor((j.done / Math.max(1, j.blocks)) * 100);
    setJobLabel(paused === 'far' ? '🪄 paused — come closer' : paused === 'you' ? '🪄 step out of the box!' : `🪄 ${Math.min(99, pct)}%`);
    const on = !!lastHit && !paused;
    beam.visible = ghost.visible = on;
    if (on) {
      const from = drone.position.clone().setY(drone.position.y - 0.4), d = tgt.clone().sub(from), len = d.length();
      beam.position.copy(from).addScaledVector(d, 0.5);
      beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      beam.material.opacity = 0.4 + Math.sin(t * 2) * 0.08; /* a slow, soft pulse (no strobe) */
      ghost.position.copy(tgt); ghost.scale.setScalar(1.03 + Math.sin(t * 3) * 0.02);
      sndT -= dt;
      if (sndT <= 0) { sndT = 0.2; audio.play('place', { mat: matOf(lastHit[3]), pos: { x: tgt.x, y: tgt.y, z: tgt.z } }); }
    }
  }

  // ---------- E menu ----------
  function openMenu() {
    const s = st();
    if (!s) return;
    ui.openPanel('custom', {
      build(body) {
        const j = s.job, bx = sel.stage === 'confirm' ? boxOf(sel.a, sel.b) : null, h = hist(), here = h.filter((e) => e.dim === jobDim());
        const status = j ? `<p>🪄 <b>${j.mode === 'undo' ? 'Undoing an Auto Miner job' : 'Restoring'}:</b> ${fmt(j.done)} blocks put back (${Math.min(100, Math.floor((j.done / Math.max(1, j.blocks)) * 100))}%)${j.dim !== jobDim() ? ' · ⏸ in another world' : paused === 'far' ? ' · ⏸ paused — come closer' : paused === 'you' ? ' · ⏸ step out of the box' : ''}</p>`
          : bx ? `<p>📦 <b>Selected:</b> ${dims(bx).join(' × ')} · ${fmt(sel.info.n)} blocks to put back</p>`
          : !canRestore() ? '<p>🧱 This world has no generator to copy from (One Block mode), so here the wand can only undo Auto Miner jobs.</p>'
          : sel.stage === 'pick2' ? '<p>👉 Corner 1 is set. Click the second corner block.</p>' : '<p>👉 Hold the wand and click the first corner block of the broken area.</p>';
        const last = here[0];
        const undoLine = last ? `Last job: ${dims(last.box).join(' × ')} · ${fmt(last.done)} blocks (${here.length} remembered)` : h.length ? 'The jobs I remember are in another world.' : 'No Auto Miner jobs remembered yet.';
        body.innerHTML = `<div class="orders vtmenu"><h2>🪄 Worldmender Wand</h2>${status}
          <div class="vtbtns">
            ${bx && !j ? '<button class="btn" id="wmGo">✔ Start restoring</button>' : ''}
            ${sel.stage !== 'idle' ? '<button class="btn" id="wmCancel">✖ Cancel selection</button>' : ''}
            ${j ? '<button class="btn" id="wmStop">⏹ Stop</button>' : ''}
            ${!j && last ? '<button class="btn" id="wmUndo">↩️ Undo last Auto Miner job</button>' : ''}
          </div>
          <p class="mute small">↩️ ${undoLine}</p>
          <p class="mute small">Free to use. Max ${WM.maxSide} × ${WM.maxSide} × ${WM.maxSide}. About ${WM.blocksPerSec} blocks a second, bottom layer first.<br>
          Restore puts back what the world generator made, but only into empty spots (air, water, lava). It never touches your own blocks, chests, defences, beds, workstations, rails or doors. Old chests don't come back.<br>
          Click = corner / start · Right-click = cancel · E = this menu</p>
          <div class="vtbtns"><button class="btn small" id="wmClose">✕ Close</button></div></div>`;
        const on = (id, f) => { const el = body.querySelector('#' + id); if (el) el.onclick = f; };
        on('wmGo', () => { ui.closePanel(); startRestore(); });
        on('wmCancel', () => { resetSel(); audio.play('ui'); ui.closePanel(); });
        on('wmStop', () => { if (s.job) finish(s, false); ui.closePanel(); });
        on('wmUndo', () => { ui.closePanel(); startUndo(); });
        on('wmClose', () => ui.closePanel());
      },
    });
  }
  function hint() {
    const j = st()?.job, busyTxt = j ? ` <small>(mending ${Math.min(99, Math.floor((j.done / Math.max(1, j.blocks)) * 100))}%)</small>` : '';
    if (!canRestore()) return `🪄 <kbd>E</kbd> menu → ↩️ Undo last Auto Miner job${busyTxt}`;
    if (sel.stage === 'pick2') return `🪄 <kbd>Click</kbd> the second corner · <kbd>Right</kbd> cancel${busyTxt}`;
    if (sel.stage === 'confirm') return `🪄 <kbd>Click</kbd> start — ${fmt(sel.info.n)} blocks · <kbd>E</kbd> menu · <kbd>Right</kbd> cancel${busyTxt}`;
    return `🪄 <kbd>Click</kbd> the first corner block · <kbd>E</kbd> menu${busyTxt}`;
  }
  function clear() { resetSel(); preview.visible = cursor.visible = cornerA.visible = false; setLabel(null); hideJob(); genCache.clear(); genFor = null; }
  // 🧪 test hooks (game.dev.worldmender)
  const dev = {
    restore: (a, b) => startRestore(a, b), /* start a restore job on the box a..b ([x,y,z] corners) */
    undo: () => startUndo(),
    stop() { const s = st(); if (s?.job) finish(s, false); },
    get job() { return st()?.job || null; }, get hist() { return hist(); }, get sel() { return sel; },
    count: (a, b) => countBox(boxOf(a, b)),
    genAt,
    runAll(maxSteps = 2000) { const s = st(); let k = 0; while (s.job && k++ < maxSteps) work(s, 100000); return k; },
  };
  return { frame, update, hint, openMenu, clear, dev };
}
