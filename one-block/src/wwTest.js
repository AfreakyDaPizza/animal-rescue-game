// 🧪 v49C Window Watcher test (console / playwright): game.dev.testWW() → numbers for two scenes, built far from the island:
//   hut  — you stand in a small closed hut with ONE glass pane: it should pick the window, peek, get spotted when you look at
//          it (normal jump scare), smash the pane and reach in with stretched arms, then give up and slip away (cooldown)
//   tree — out in the open with one tree: it should hide behind the trunk, peek round it, get spotted ("Reduce jump scares"
//          on = soft fade) and charge you with stretched arms
import * as THREE from 'three';
import { B } from './data/blocks.js';
import { WINDOW_WATCHER as W } from './data/balance.js';

export function createWWTest({ world, monsters, player, game, settings, renderer, scene: world3d }) {
  const set = (x, y, z, id) => world.set(x, y, z, id ? B(id) : 0);
  const Y = 40;
  const sim = (s, each) => game.dev.simulate(s, 1 / 20, each);
  const r2 = (v) => Math.round(v * 100) / 100;
  const scareClass = () => document.getElementById('scare')?.className || '';
  function lookAt(p) { const e = player.eye(), d = new THREE.Vector3().subVectors(p, e); player.yaw = Math.atan2(-d.x, -d.z); player.pitch = Math.asin(Math.max(-1, Math.min(1, d.y / (d.length() || 1)))); }
  function headPos(m) { const h = new THREE.Vector3(); m.model.group.updateMatrixWorld(true); m.model.head.getWorldPosition(h); return h; }
  function handReach(m) { /* furthest hand from its body (m) */
    let best = 0; const h = new THREE.Vector3();
    m.model.group.updateMatrixWorld(true);
    for (const A of m.model.rig?.arms || []) { A.hand.getWorldPosition(h); best = Math.max(best, Math.hypot(h.x - m.pos.x, h.z - m.pos.z)); }
    return best;
  }
  /* 📷 a picture from `from` looking at `at` (for the review sheets): the real game scene, drawn now */
  function shot(from, at, w = 480, h = 320) {
    if (!renderer || !world3d) return null;
    const cam = new THREE.PerspectiveCamera(62, w / h, 0.05, 300); cam.position.copy(from); cam.lookAt(at);
    const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(world3d, cam);
    const url = renderer.domElement.toDataURL('image/png');
    renderer.setSize(size.x, size.y, false); renderer.setPixelRatio(pr);
    return url;
  }
  function floor(x0, x1, z0, z1) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) set(x, Y, z, 'cobble'); }

  // one scene: you at `you`, it starts at `from`; reduce = Reduce jump scares on/off
  function scene(name, you, from, reduce, extra = {}) {
    monsters.clear();
    game.run.time = 0.75; game.run.night = 8; game.noSpawn = true; game.run.hp = 1e6;
    const reduce0 = settings.reduceScares; settings.reduceScares = reduce;
    player.teleport(you.x, you.y, you.z);
    lookAt(new THREE.Vector3(you.x - 10, you.y + 1.6, you.z)); /* look away first */
    for (const k of Object.keys(monsters.ww)) delete monsters.ww[k];
    const m = monsters.spawn('windowWatcher', from.clone(), { hpMult: 50, huge: false, evo: extra.evo || 0 });
    m.ww = { st: 'seek', t: 0, cd: 0, stretch: 1, firstHide: 0.6 };
    const out = { scene: name, evo: !!extra.evo, reduce };
    // 1) it finds a spot and peeks (you are looking away)
    let t = 0;
    sim(25, () => { t += 1 / 20; if (!out.peekAt && m.ww.st === 'peek' && (m.wwPose?.peek || 0) > 0.8) out.peekAt = r2(t); });
    if (extra.pics) { const e = player.eye(), h = headPos(m); out.picPeek = shot(e, h); }
    out.spot = m.ww.spot?.kind || null;
    out.glass = m.ww.spot?.glass ? m.ww.spot.glass.join(',') : null;
    out.stateBeforeLook = m.ww.st;
    out.peek = r2(m.wwPose?.peek || 0);
    // 2) you look at its face → spotted → jump scare
    const el = document.getElementById('scare'); if (el) el.className = '';
    let scared = null, charge = null, maxStretch = 0, maxReach = 0, retreatAt = null, hideAfter = null;
    t = 0;
    sim(14, () => {
      t += 1 / 20;
      if (m.ww.st === 'peek' || m.ww.st === 'hide') { if (!scared) lookAt(headPos(m)); }
      if (!scared && m.ww.st === 'scare') scared = r2(t);
      if (scared && !out.scareClass && t > scared + 0.2) out.scareClass = scareClass(); /* the overlay a moment after the scare */
      if (!charge && m.ww.st === 'charge') charge = r2(t);
      if (m.ww.st === 'charge') { maxStretch = Math.max(maxStretch, m.wwPose.stretch); maxReach = Math.max(maxReach, handReach(m)); }
      if (extra.pics && !out.picScare && m.ww.st === 'scare' && m.wwPose.scare > 0.45) out.picScare = shot(player.eye(), headPos(m));
      if (extra.pics && !out.picCharge && m.ww.st === 'charge' && m.wwPose.stretch > (extra.evo ? 1.6 : 2.6)) { if (out.glass) { const e = player.eye(), back = new THREE.Vector3().subVectors(e, headPos(m)).setY(0).normalize(), sd = new THREE.Vector3(-back.z, 0, back.x); out.picCharge = shot(e.clone().addScaledVector(back, 1.2).addScaledVector(sd, 2.3).setY(e.y + 0.6), e.clone().lerp(headPos(m), 0.55)); } else { const mid = m.pos.clone().lerp(player.pos, 0.5); const side = new THREE.Vector3(-(player.pos.z - m.pos.z), 0, player.pos.x - m.pos.x).normalize(); out.picCharge = shot(mid.clone().addScaledVector(side, 7).setY(mid.y + 3.5), mid.clone().setY(mid.y + 1.6)); } }
      if (charge && !retreatAt && m.ww.st === 'retreat') retreatAt = r2(t);
      if (retreatAt && !hideAfter && m.ww.st === 'hide') hideAfter = r2(t);
    });
    out.spottedAfter = scared; out.chargeAfter = charge;
    out.screen = out.scareClass ? (out.scareClass.includes('soft') ? 'soft fade' : out.scareClass.includes('on') ? 'FACE' : out.scareClass) : 'none';
    out.glassBroken = out.glass ? world.get(...m.ww.spot?.glass || out.glass.split(',').map(Number)) === 0 || !m.ww.spot : null;
    out.maxStretch = r2(maxStretch); out.maxHandReach = r2(maxReach);
    out.armHits = monsters.ww.swipes || 0; out.armGrabs = monsters.ww.grabs || 0;
    out.retreatAfter = retreatAt; out.newSpotHideAfter = hideAfter;
    out.state = m.ww.st; out.cooldown = r2(m.ww.cd || 0);
    out.ok = !!(out.spot && scared && charge && maxStretch > 1.5 && (reduce ? out.screen === 'soft fade' : out.screen === 'FACE'));
    settings.reduceScares = reduce0;
    monsters.clear();
    return out;
  }

  function testWW(opts = {}) {
    for (const k of Object.keys(monsters.ww)) delete monsters.ww[k];
    const res = [];
    // 🏠 hut with one window
    {
      const x0 = 600;
      floor(x0, x0 + 34, -16, 16);
      for (let x = x0 + 10; x <= x0 + 16; x++) for (let z = -3; z <= 3; z++) for (let y = Y + 1; y <= Y + 4; y++) {
        const wall = x === x0 + 10 || x === x0 + 16 || z === -3 || z === 3;
        if (y === Y + 4) set(x, y, z, 'driftPlanks');
        else if (wall) set(x, y, z, x === x0 + 16 && z === 0 && y === Y + 2 ? 'glass' : 'driftPlanks');
        else set(x, y, z, 0);
      }
      world.flush?.();
      res.push(scene('hut window', new THREE.Vector3(x0 + 12.5, Y + 1, 0.5), new THREE.Vector3(x0 + 28.5, Y + 1, 9.5), false, opts));
    }
    // 🌳 one tree in the open
    {
      const x0 = 700;
      floor(x0, x0 + 34, -16, 16);
      for (let y = Y + 1; y <= Y + 4; y++) set(x0 + 12, y, 0, 'driftLog');
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = Y + 5; y <= Y + 6; y++) set(x0 + 12 + x, y, z, 'gloomleaf');
      world.flush?.();
      res.push(scene('tree in the open', new THREE.Vector3(x0 + 2.5, Y + 1, 0.5), new THREE.Vector3(x0 + 24.5, Y + 1, 8.5), true, opts));
    }
    return res;
  }
  return { testWW, W };
}
