// ⛏️ v37 Voidbore Auto Miner (kid, Issue #41: "add a new auto miner tool needing the rarest materials and you can like delete a certain area")
// Hold it → click a first corner block → click a second corner block → a see-through box shows the area (size + how many blocks)
// → click again (or E → ✔ Start) = a little Voidbore drone floats over the area and deletes it layer by layer with a laser.
// Right-click cancels the selection. One job at a time; it keeps working when you hold something else.
// Items go into your bag; what doesn't fit goes into Loot Crates at the bottom corner of the area. Menu option: "Void items".
// Never touches: the One Block, Deeprock / anything unbreakable, Reinforced blocks, defences, workstations, chests, kilns, beds,
// doors, levers / buttons, rails, crops, farmland, saplings, an Obsidite portal frame. (The Hub is its own mode, so never there.)
// The job is saved on the run (run.autoMiner.job) and just carries on after a rejoin. Wild World: waits while a column is unloaded.
//   createAutoMiner({ scene, world, game, ui, audio, fx, input, keyOf, blockColors, matOf })
//     → { frame(eye, dir), update(dt), hint(), openMenu(), clear(), dev }
import * as THREE from 'three';
import { AUTO_MINER as AM, WORLDMENDER } from './data/balance.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { ITEMS } from './data/items.js';
import { textSprite } from './hub.js';

const PURPLE = 0xa66cff, RED = 0xff4a4a;
/* cell number i → (x, y, z): top layer first, rows back and forth (a sweep). Exported for 🪄 v50 Worldmender undo (it walks the same cells backwards = bottom up) */
export function minerCellOf(bx, i) {
  const sx = bx.x1 - bx.x0 + 1, sz = bx.z1 - bx.z0 + 1, per = sx * sz;
  const ly = Math.floor(i / per), r = i - ly * per, row = Math.floor(r / sx), col = r - row * sx;
  const zr = ly % 2 ? sz - 1 - row : row; /* every other layer sweeps back the other way */
  return [bx.x0 + (row % 2 ? sx - 1 - col : col), bx.y1 - ly, bx.z0 + zr];
}
/* 🪄 v50: what a job removed, as runs over the cell numbers: [blockNum, count, blockNum, count, …] (0 = nothing removed there) */
export function rlePush(rec, v) { const L = rec.length; if (L && rec[L - 2] === v) rec[L - 1]++; else rec.push(v, 1); }
export function rleDecode(rec, n) { const out = new Uint8Array(n); let i = 0; for (let k = 0; k < rec.length && i < n; k += 2) { const v = rec[k], c = rec[k + 1]; if (v) out.fill(v, i, Math.min(n, i + c)); i += c; } return out; }

export function createAutoMiner({ scene, world, game, ui, audio, fx, input, keyOf, blockColors, matOf }) {
  const ONE = B('oneBlock'), CRATE = B('lootCrate'), PORTAL = B('cinderPortal'), OBS = B('obsidite');
  // ---------- what it may delete ----------
  function protectedReason(x, y, z, n) {
    const b = BLOCK_BY_NUM[n];
    if (!b) return 'unknown';
    if (n === ONE || (!game.run?.wild && x === 0 && y === 0 && z === 0)) return 'oneBlock';
    if (b.fluid) return null; // water / lava in the area is voided (no item)
    if (b.hard >= 90) return 'unbreakable';
    if (world.isReinforced(x, y, z)) return 'reinforced';
    if (b.defence || b.use || b.crafting || b.rail || b.crop || b.id === 'farmland' || b.id === 'sapling') return 'kept';
    if (n === OBS) for (const [a, c, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (world.get(x + a, y + c, z + d) === PORTAL) return 'portal';
    return null;
  }
  const minable = (x, y, z, n) => n && !protectedReason(x, y, z, n);
  function itemOf(b) {
    if (b.fluid) return null;
    const id = b.id === 'mossyTurf' ? 'mossyTurf' : b.drop === undefined ? b.id : b.drop;
    return id && ITEMS[id] ? id : null;
  }

  // ---------- boxes ----------
  const boxOf = (a, b) => ({ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), z0: Math.min(a[2], b[2]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]), z1: Math.max(a[2], b[2]) });
  const dims = (bx) => [bx.x1 - bx.x0 + 1, bx.y1 - bx.y0 + 1, bx.z1 - bx.z0 + 1];
  const tooBig = (bx) => { const [sx, sy, sz] = dims(bx); return sx > AM.maxSide || sy > AM.maxSide || sz > AM.maxSide || sx * sy * sz > AM.maxBlocks; };
  function countBox(bx) {
    let n = 0, kept = 0;
    for (let y = bx.y0; y <= bx.y1; y++) for (let z = bx.z0; z <= bx.z1; z++) for (let x = bx.x0; x <= bx.x1; x++) {
      const m = world.get(x, y, z);
      if (!m) continue;
      if (protectedReason(x, y, z, m)) kept++; else n++;
    }
    return { n, kept };
  }
  const cellOf = minerCellOf;

  // ---------- 3D bits ----------
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const edgeGeo = new THREE.EdgesGeometry(unit);
  const fillMat = new THREE.MeshBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const lineMat = new THREE.LineBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.95, fog: false });
  const preview = new THREE.Group();
  const pFill = new THREE.Mesh(unit, fillMat), pEdge = new THREE.LineSegments(edgeGeo, lineMat);
  pFill.renderOrder = 5; pEdge.renderOrder = 6;
  preview.add(pFill, pEdge);
  preview.visible = false;
  const cursor = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xffe08a, fog: false }));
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
    fillMat.color.setHex(bad ? RED : PURPLE); lineMat.color.setHex(bad ? RED : PURPLE);
    preview.visible = true;
  }
  // the job: the area's outline, the Voidbore drone, its laser and a progress board
  const jobEdge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.5, fog: false }));
  jobEdge.visible = false;
  const drone = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: 0x2a2434, roughness: 0.4, metalness: 0.6, emissive: 0x2a1048 }));
    body.scale.y = 1.3;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xd8b8ff }));
    core.position.y = -0.3;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 6, 28), new THREE.MeshBasicMaterial({ color: PURPLE }));
    ring.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff7a1f }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.18;
    for (let i = 0; i < 4; i++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.3), body.material); const a = (i / 4) * Math.PI * 2; fin.position.set(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45); fin.rotation.y = -a; drone.add(fin); }
    drone.add(body, core, ring, ring2);
    drone.userData = { ring, ring2 };
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xc89aff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  beam.add(beamCore);
  const droneLight = new THREE.PointLight(0xb080ff, 0, 10, 1.6);
  drone.add(droneLight);
  drone.visible = beam.visible = false;
  scene.add(jobEdge, drone, beam);
  let jobLabel = null, jobLabelText = '';
  function setJobLabel(text) {
    if (!text) { if (jobLabel) jobLabel.visible = false; return; }
    if (text !== jobLabelText || !jobLabel) {
      if (jobLabel) { drone.remove(jobLabel); jobLabel.material.map.dispose(); jobLabel.material.dispose(); }
      jobLabel = textSprite(text, '#e8d8ff', 40); jobLabel.scale.multiplyScalar(1.8); jobLabel.position.y = 1.5; jobLabel.material.depthTest = false; jobLabel.renderOrder = 10;
      drone.add(jobLabel); jobLabelText = text;
    }
    jobLabel.visible = true;
  }

  // ---------- selection (while you hold it) ----------
  const sel = { stage: 'idle', a: null, b: null, info: null, hoverKey: '', hoverInfo: null };
  let lastRun = null, heldThisFrame = false;
  const st = () => { const r = game.run; if (!r) return null; r.autoMiner ||= { keep: true, job: null }; r.autoMiner.hist ||= []; return r.autoMiner; }; /* hist: 🪄 v50 the last few jobs, for the Worldmender's undo */
  const jobDim = () => (game.run?.wild ? game.run.dim || 'over' : 'ob');
  function resetSel() { sel.stage = 'idle'; sel.a = sel.b = sel.info = sel.hoverInfo = null; sel.hoverKey = ''; }
  const fmt = (n) => n.toLocaleString('en-US');

  function frame(eye, dir) {
    heldThisFrame = true;
    const hit = world.raycast(eye, dir, AM.reach);
    cursor.visible = !!hit && sel.stage !== 'confirm';
    if (hit) cursor.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    if (input.pressed('Mouse2')) {
      if (sel.stage !== 'idle') { resetSel(); audio.play('ui'); ui.toast('✋ Auto Miner selection cancelled'); }
      return;
    }
    if (input.pressed('Mouse0')) {
      if (sel.stage === 'idle' && hit) { sel.a = [hit.x, hit.y, hit.z]; sel.stage = 'pick2'; audio.play('click'); ui.toast('⛏️ Corner 1 set — now click the second corner', '#d8b8ff'); }
      else if (sel.stage === 'pick2' && hit) {
        const b = [hit.x, hit.y, hit.z], bx = boxOf(sel.a, b);
        if (tooBig(bx)) { audio.play('dry'); ui.toast(`❌ Too big! Max ${AM.maxSide} blocks along each side`, '#ff7a5a'); }
        else { sel.b = b; sel.info = countBox(bx); sel.stage = 'confirm'; audio.play('click'); ui.toast(`⛏️ ${dims(bx).join(' × ')} · ${fmt(sel.info.n)} blocks — click again to start (right-click = cancel)`, '#d8b8ff'); }
      } else if (sel.stage === 'confirm') start();
    }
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
      if (k !== sel.hoverKey) { sel.hoverKey = k; sel.hoverInfo = tooBig(bx) ? null : countBox(bx); } // counted only when the corner moves
      info = sel.hoverInfo;
    } else if (sel.stage === 'confirm') { bx = boxOf(sel.a, sel.b); info = sel.info; }
    if (!bx) { preview.visible = false; setLabel(null); return; }
    const bad = tooBig(bx), [sx, sy, sz] = dims(bx);
    showBox(bx, bad);
    setLabel(bad ? `${sx} × ${sy} × ${sz} — too big (max ${AM.maxSide})` : `${sx} × ${sy} × ${sz} · ${fmt(info?.n || 0)} blocks${info?.kept ? ` · ${fmt(info.kept)} kept safe` : ''}`, bad ? '#ff9a8a' : '#efe2ff', new THREE.Vector3(bx.x0 + sx / 2, bx.y1 + 1.8, bx.z0 + sz / 2));
  }

  // ---------- the job ----------
  function start() {
    const s = st();
    if (!s || !sel.a || !sel.b) return false;
    if (s.job) { audio.play('dry'); ui.toast('⛏️ The Voidbore is still busy — stop it first (E menu)', '#ff9a5a'); return false; }
    const bx = boxOf(sel.a, sel.b);
    if (tooBig(bx)) return false;
    const info = countBox(bx);
    if (!info.n) { audio.play('dry'); ui.toast('⛏️ Nothing to mine in there'); resetSel(); return false; }
    s.job = { box: bx, i: 0, total: dims(bx).reduce((a, b) => a * b, 1), blocks: info.n, done: 0, dim: jobDim(), over: {}, got: 0, rec: [] };
    resetSel();
    audio.play('levelUp');
    ui.toast(`⛏️ Voidbore deployed! Deleting ${fmt(info.n)} blocks${s.keep ? '' : ' (items voided)'}`, '#d8b8ff');
    return true;
  }
  let acc = 0, sndT = 0, paused = '', lastHit = null;
  function work(s, budget) {
    const j = s.job, bx = j.box, run = game.run;
    const tally = {}, fxAt = [];
    let scans = 0;
    paused = '';
    if (!j.rec) j.rec = j.i ? [0, j.i] : []; /* a job saved before v50: the cells already done count as "nothing recorded" */
    while (j.i < j.total && budget > 0 && scans < 24000) {
      const [x, y, z] = cellOf(bx, j.i);
      if (world.cols && !world.hasColumn(x >> 4, z >> 4)) { paused = 'far'; break; } // 🌍 wait until you're near it again
      scans++;
      const n = world.get(x, y, z);
      rlePush(j.rec, minable(x, y, z, n) ? n : 0); /* 🪄 v50: remember it for undo */
      if (minable(x, y, z, n)) {
        const b = BLOCK_BY_NUM[n];
        if (s.keep) { const id = itemOf(b); if (id) tally[id] = (tally[id] || 0) + 1; }
        world.set(x, y, z, 0);
        delete run.chests?.[keyOf(x, y, z)];
        j.done++; budget--;
        lastHit = [x, y, z, b];
        if (fxAt.length < 2 && Math.random() < 0.5) fxAt.push([x, y, z, b]);
      }
      j.i++;
    }
    // into the bag; what doesn't fit waits for the crates at the end
    for (const [id, n] of Object.entries(tally)) {
      const left = game.inv.add(id, n);
      j.got += n - left;
      if (left > 0) j.over[id] = (j.over[id] || 0) + left;
    }
    for (const [x, y, z, b] of fxAt) fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), [...blockColors(b).slice(0, 2), '#c89aff'], 6, 2, 0.08, 0.5, 6, { spread: 0.6, spreadY: 0.4 });
    if (j.i >= j.total) finish(s, true);
  }
  // put leftovers in Loot Crates at the bottom of the area (first free cells), else on the ground in one heap per item
  function finish(s, complete) {
    const j = s.job, run = game.run;
    s.job = null;
    if (j.done > 0 && j.rec) { s.hist ||= []; s.hist.unshift({ box: j.box, dim: j.dim, n: j.i, rec: j.rec, done: j.done, at: Date.now() }); s.hist.length = Math.min(s.hist.length, WORLDMENDER.undoKeep); } /* 🪄 v50 */
    const stacks = [];
    for (const [id, n0] of Object.entries(j.over)) { let n = n0; const ms = ITEMS[id]?.stack ?? 64; while (n > 0) { const k = Math.min(ms, n); stacks.push({ id, n: k }); n -= k; } }
    let crates = 0;
    if (stacks.length) {
      const bx = j.box;
      outer: for (let y = bx.y0; y <= bx.y1; y++) for (let z = bx.z0; z <= bx.z1; z++) for (let x = bx.x0; x <= bx.x1; x++) {
        if (!stacks.length) break outer;
        if (world.get(x, y, z) || (world.cols && !world.hasColumn(x >> 4, z >> 4)) || (!run.wild && x === 0 && y === 0 && z === 0)) continue;
        world.set(x, y, z, CRATE);
        const box = Array(AM.crateSlots).fill(null);
        for (let i = 0; i < AM.crateSlots && stacks.length; i++) box[i] = stacks.shift();
        run.chests[keyOf(x, y, z)] = box;
        crates++;
      }
      for (const s2 of stacks) game.give(s2.id, s2.n); // (only if there was no room at all)
    }
    const msg = `${complete ? '✅ Voidbore finished' : '⏹ Voidbore stopped'} — ${fmt(j.done)} blocks deleted${s.keep ? ` · ${fmt(j.got)} items in your bag` : ''}${crates ? ` · 📦 ${crates} crate${crates > 1 ? 's' : ''} at the bottom corner` : ''}`;
    ui.toast(msg, '#d8b8ff');
    audio.play(complete ? 'chest' : 'ui');
    jobEdge.visible = drone.visible = beam.visible = false; droneLight.intensity = 0; setJobLabel(null);
  }
  function update(dt) {
    if (game.run !== lastRun) { lastRun = game.run; resetSel(); acc = 0; }
    drawSelection();
    const s = game.mode === 'run' ? st() : null, j = s?.job;
    if (!j || j.dim !== jobDim()) { jobEdge.visible = drone.visible = beam.visible = false; droneLight.intensity = 0; setJobLabel(null); return; }
    acc += dt;
    if (acc >= AM.tick) { const budget = Math.max(1, Math.round(AM.blocksPerSec * Math.min(acc, 0.5))); acc = 0; work(s, budget); }
    if (!s.job) return;
    // visuals
    const bx = j.box, [sx, sy, sz] = dims(bx), t = performance.now() * 0.001;
    jobEdge.visible = true; jobEdge.position.set(bx.x0 + sx / 2, bx.y0 + sy / 2, bx.z0 + sz / 2); jobEdge.scale.set(sx + 0.06, sy + 0.06, sz + 0.06);
    const tgt = lastHit ? new THREE.Vector3(lastHit[0] + 0.5, lastHit[1] + 0.5, lastHit[2] + 0.5) : new THREE.Vector3(bx.x0 + sx / 2, bx.y1 + 0.5, bx.z0 + sz / 2);
    const home = new THREE.Vector3(tgt.x, bx.y1 + 3 + Math.sin(t * 1.7) * 0.15, tgt.z);
    if (!drone.visible) drone.position.copy(home);
    drone.position.lerp(home, Math.min(1, dt * 4));
    drone.visible = true; droneLight.intensity = 2.2;
    drone.userData.ring.rotation.z += dt * 2.4; drone.userData.ring2.rotation.z -= dt * 3.1;
    const pct = Math.floor((j.done / Math.max(1, j.blocks)) * 100);
    setJobLabel(paused === 'far' ? '⛏️ paused — come closer' : `⛏️ ${Math.min(99, pct)}%`);
    const on = !!lastHit && paused !== 'far';
    beam.visible = on;
    if (on) {
      const from = drone.position.clone().setY(drone.position.y - 0.35), d = tgt.clone().sub(from), len = d.length();
      beam.position.copy(from).addScaledVector(d, 0.5);
      beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      beam.material.opacity = 0.5 + Math.sin(t * 2.2) * 0.1; // a slow, soft pulse (no strobe)
      sndT -= dt;
      if (sndT <= 0) { sndT = 0.22; audio.play('dig', { mat: matOf(lastHit[3]), pos: { x: tgt.x, y: tgt.y, z: tgt.z } }); if (Math.random() < 0.6) fx.sparks(tgt); }
    }
  }

  // ---------- E menu (also how VR confirms / cancels) ----------
  function openMenu() {
    const s = st();
    if (!s) return;
    ui.openPanel('custom', {
      build(body) {
        const j = s.job, bx = sel.stage === 'confirm' ? boxOf(sel.a, sel.b) : null;
        const status = j ? `<p>⛏️ <b>Working:</b> ${fmt(j.done)} / ${fmt(j.blocks)} blocks (${Math.floor((j.done / Math.max(1, j.blocks)) * 100)}%)${j.dim !== jobDim() ? ' · ⏸ in another world' : paused === 'far' ? ' · ⏸ paused — come closer' : ''}</p>`
          : bx ? `<p>📦 <b>Selected:</b> ${dims(bx).join(' × ')} · ${fmt(sel.info.n)} blocks to delete${sel.info.kept ? ` · ${fmt(sel.info.kept)} kept safe` : ''}</p>`
          : sel.stage === 'pick2' ? '<p>👉 Corner 1 is set. Click the second corner block.</p>' : '<p>👉 Hold the Auto Miner and click the first corner block.</p>';
        body.innerHTML = `<div class="orders vtmenu"><h2>⛏️ Voidbore Auto Miner</h2>${status}
          <div class="vtbtns">
            ${bx && !j ? '<button class="btn" id="amGo">✔ Start mining</button>' : ''}
            ${sel.stage !== 'idle' ? '<button class="btn" id="amCancel">✖ Cancel selection</button>' : ''}
            ${j ? '<button class="btn" id="amStop">⏹ Stop the job</button>' : ''}
          </div>
          <p class="mute small">What happens to the blocks:</p>
          <div class="vtbtns"><button class="btn small${s.keep ? ' on' : ''}" id="amKeep">${s.keep ? '✅' : '⬜'} Keep items</button><button class="btn small${!s.keep ? ' on' : ''}" id="amVoid">${!s.keep ? '✅' : '⬜'} Void items (just delete)</button></div>
          <p class="mute small">Max ${AM.maxSide} × ${AM.maxSide} × ${AM.maxSide} (${fmt(AM.maxBlocks)} blocks). About ${AM.blocksPerSec} blocks a second. Items go in your bag; extra goes into 📦 crates at the bottom corner.<br>
          Never deletes: the One Block, Deeprock, 🔩 Reinforced blocks, 🛡️ defences, workstations, chests, beds, doors, levers, rails, crops, portal frames.<br>
          Click = corner / start · Right-click = cancel · E = this menu</p>
          <div class="vtbtns"><button class="btn small" id="amClose">✕ Close</button></div></div>`;
        const on = (id, f) => { const el = body.querySelector('#' + id); if (el) el.onclick = f; };
        on('amGo', () => { ui.closePanel(); start(); });
        on('amCancel', () => { resetSel(); audio.play('ui'); ui.closePanel(); });
        on('amStop', () => { if (s.job) finish(s, false); ui.closePanel(); });
        on('amKeep', () => { s.keep = true; audio.play('ui'); ui.closePanel(true); openMenu(); });
        on('amVoid', () => { s.keep = false; audio.play('ui'); ui.closePanel(true); openMenu(); });
        on('amClose', () => ui.closePanel());
      },
    });
  }
  function hint() {
    const j = st()?.job, busy = j ? ` <small>(working ${Math.floor((j.done / Math.max(1, j.blocks)) * 100)}%)</small>` : '';
    if (sel.stage === 'pick2') return `⛏️ <kbd>Click</kbd> the second corner · <kbd>Right</kbd> cancel${busy}`;
    if (sel.stage === 'confirm') return `⛏️ <kbd>Click</kbd> start — ${fmt(sel.info.n)} blocks · <kbd>E</kbd> menu · <kbd>Right</kbd> cancel${busy}`;
    return `⛏️ <kbd>Click</kbd> the first corner block · <kbd>E</kbd> Auto Miner menu${busy}`;
  }
  function clear() { resetSel(); preview.visible = cursor.visible = cornerA.visible = false; setLabel(null); jobEdge.visible = drone.visible = beam.visible = false; droneLight.intensity = 0; setJobLabel(null); }
  // 🧪 test hooks (game.dev.autoMiner)
  const dev = {
    select(a, b) { sel.a = a; sel.b = b; const bx = boxOf(a, b); if (tooBig(bx)) return 'too big'; sel.info = countBox(bx); sel.stage = 'confirm'; return sel.info; },
    corner(a) { sel.a = a; sel.stage = 'pick2'; sel.hoverKey = ''; },
    start, stop() { const s = st(); if (s?.job) finish(s, false); },
    get job() { return st()?.job || null; }, get sel() { return sel; },
    setKeep(v) { st().keep = !!v; },
    count: (a, b) => countBox(boxOf(a, b)),
    runAll(maxSteps = 2000) { const s = st(); let k = 0; while (s.job && k++ < maxSteps) work(s, 100000); return k; },
    protectedReason,
  };
  return { frame, update, hint, openMenu, clear, dev };
}
