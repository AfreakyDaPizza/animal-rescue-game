// 🎯 v31 Shooting Range (kid, Issue #41: "make a shooting range where you press q to switch weapons and shoot with
// infinite ammo"). It lives in the Hub's east wing (HUB.range). Walk in → you hold a gun:
//   Q (or the mouse wheel; VR: A / B) = next / previous gun — EVERY gun in the game, no crafting
//   infinite ammo (R still reloads, it's more fun) · B / G fire mode · right-click aim
//   targets: pop-up boards (plain bullseyes + cartoon "monster dummy" boards — painted plywood, NOT real monsters)
//   at 8–36 m, and two that slide across the lanes. A hit knocks the board down; it pops back up 2.5 s later.
//   E at the console = ⏱ 10-target challenge (one board at a time, as fast as you can) → best time is saved.
// Leaving the wing takes the gun away again (the Hub has no inventory of a run, so nothing leaks into worlds / saves).
//   createRange({ scene, ui, audio, fx, floaters, gunner, vm, player, input, keys, vr, game }) → { build(), dispose(),
//     inside(p), active, frame(dt, enabled) → info for main.js's view step, hint(), rayHit(o, d, max), stats }
import * as THREE from 'three';
import { GUNS } from './data/balance.js';
import { ITEMS } from './data/items.js';
import { gunStats } from './guns.js';
import { HUB, boardMesh } from './hub.js';

const SAVE = 'one-block-range';
export const RANGE_GUNS = Object.keys(GUNS).filter((id) => ITEMS[id]?.gun);
const CONSOLE = [18, 1, -10]; // the ⏱ challenge console (a lectern block in the booth)
const BOARD_POS = [30.95, 8.2, 0.5]; // the score board hangs from a gantry above the lanes, facing you
const CHALLENGE_N = 10;
const UP_AGAIN = 2.5;
// x = distance down the range, z = lane; kind 'dummy' = a cartoon monster cut-out, 'eye' = a round bullseye
const TARGETS = [
  { x: 28.5, z: -8.5, kind: 'dummy' }, { x: 44.5, z: -8.5, kind: 'eye' },
  { x: 34.5, z: -2.5, kind: 'eye' }, { x: 52.5, z: -2.5, kind: 'dummy' },
  { x: 31.5, z: 3.5, kind: 'dummy' }, { x: 48.5, z: 3.5, kind: 'eye' },
  { x: 40.5, z: 9.5, kind: 'eye' }, { x: 56.5, z: 9.5, kind: 'dummy' },
  { x: 38.5, z: 0, kind: 'dummy', move: { a: 9.5, speed: 0.18 } },
  { x: 54.5, z: 0, kind: 'eye', move: { a: 9.5, speed: 0.3 } },
];

// ---- the target pictures (drawn once) ----
function drawEye(g, w, h) {
  const cx = w / 2, cy = h / 2, R = w / 2 - 4;
  const rings = ['#f4efe2', '#1d1d24', '#2f7bd6', '#d63a2f', '#ffd23a'];
  for (let i = 0; i < 5; i++) { g.fillStyle = rings[i]; g.beginPath(); g.arc(cx, cy, R * (1 - i * 0.19), 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx, cy, R * (1 - i * 0.19), 0, Math.PI * 2); g.stroke(); }
}
function drawDummy(g, w, h) {
  // a friendly cartoon "monster" painted on plywood: horns, round head, big body, little arms — and rings on the chest
  const wood = '#c79a5b', dark = '#6e4a22';
  g.fillStyle = wood; g.strokeStyle = dark; g.lineWidth = 10; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(w * 0.30, h * 0.16); g.lineTo(w * 0.22, h * 0.02); g.lineTo(w * 0.38, h * 0.11); // left horn
  g.lineTo(w * 0.62, h * 0.11); g.lineTo(w * 0.78, h * 0.02); g.lineTo(w * 0.70, h * 0.16); // right horn
  g.arc(w * 0.5, h * 0.22, w * 0.21, -0.2, Math.PI + 0.2, false); // (rounded head, drawn below)
  g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(w * 0.5, h * 0.24, w * 0.2, 0, Math.PI * 2); g.fill(); g.stroke(); // head
  g.beginPath(); g.roundRect(w * 0.18, h * 0.40, w * 0.64, h * 0.56, 40); g.fill(); g.stroke(); // body
  g.beginPath(); g.roundRect(w * 0.04, h * 0.44, w * 0.16, h * 0.30, 24); g.fill(); g.stroke(); // arms
  g.beginPath(); g.roundRect(w * 0.80, h * 0.44, w * 0.16, h * 0.30, 24); g.fill(); g.stroke();
  // painted face (silly, not scary): two eyes + a wobbly grin
  g.fillStyle = '#2a1a0c';
  g.beginPath(); g.arc(w * 0.42, h * 0.22, w * 0.035, 0, Math.PI * 2); g.arc(w * 0.58, h * 0.22, w * 0.035, 0, Math.PI * 2); g.fill();
  g.lineWidth = 7; g.beginPath(); g.moveTo(w * 0.40, h * 0.30); g.quadraticCurveTo(w * 0.5, h * 0.36, w * 0.60, h * 0.30); g.stroke();
  // the head is the bullseye (a small gold ring on the forehead); rings on the chest
  g.strokeStyle = '#ffd23a'; g.lineWidth = 8; g.beginPath(); g.arc(w * 0.5, h * 0.24, w * 0.11, 0, Math.PI * 2); g.stroke();
  for (const [r, c] of [[0.22, '#f4efe2'], [0.16, '#d63a2f'], [0.10, '#f4efe2'], [0.05, '#d63a2f']]) { g.fillStyle = c; g.beginPath(); g.arc(w * 0.5, h * 0.64, w * r, 0, Math.PI * 2); g.fill(); }
  // wood grain
  g.strokeStyle = 'rgba(90,55,20,0.25)'; g.lineWidth = 3;
  for (let y = h * 0.42; y < h * 0.95; y += 26) { g.beginPath(); g.moveTo(w * 0.2, y); g.lineTo(w * 0.8, y + 6); g.stroke(); }
}

export function createRange(deps) {
  const { scene, ui, audio, fx, floaters, gunner, vm, player, input, vr, game } = deps;
  let best = {};
  try { best = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { best = {}; }
  const R = {
    active: false, built: false, gun: 0,
    stats: { score: 0, hits: 0, shots: 0, heads: 0 },
    chal: null, // { left, t, cur, countdown }
    best,
  };
  let objs = [], targets = [], board = null, boardDirty = true, boardT = 0, hud = null, lastAmmo = '';
  const pics = {};
  const picFor = (kind) => {
    if (pics[kind]) return pics[kind];
    const c = document.createElement('canvas'); c.width = 256; c.height = kind === 'eye' ? 256 : 320;
    const g = c.getContext('2d'); (kind === 'eye' ? drawEye : drawDummy)(g, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const alpha = g.getImageData(0, 0, c.width, c.height).data;
    return (pics[kind] = { tex: t, alpha, w: c.width, h: c.height });
  };
  const postMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1c });
  const backMat = new THREE.MeshLambertMaterial({ color: 0x8a6a40 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0x4b4b55 });

  R.build = () => {
    if (R.built) return;
    R.built = true;
    for (const T of TARGETS) {
      const pic = picFor(T.kind);
      const bw = T.kind === 'eye' ? 1.3 : 1.5, bh = T.kind === 'eye' ? 1.3 : 1.875;
      const root = new THREE.Group(); // stands on the floor; the hinge tips the board back (away from you)
      root.position.set(T.x, 1, T.z);
      const hinge = new THREE.Group(); root.add(hinge);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), postMat); post.position.y = 0.35; hinge.add(post);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshLambertMaterial({ map: pic.tex, alphaTest: 0.5, side: THREE.FrontSide }));
      face.rotation.y = -Math.PI / 2; face.position.set(0, 0.7 + bh / 2, 0);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshLambertMaterial({ map: pic.tex, alphaTest: 0.5, color: 0x8a6a40 }));
      back.rotation.y = Math.PI / 2; back.position.set(0.01, 0.7 + bh / 2, 0); void backMat;
      hinge.add(face, back);
      // a low metal base (a rail under the moving ones)
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), railMat); base.position.y = 0.06; root.add(base);
      scene.add(root); objs.push(root);
      if (T.move) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, T.move.a * 2 + 1), railMat); rail.position.set(T.x, 1.03, 0); scene.add(rail); objs.push(rail); }
      targets.push({ T, root, hinge, face, pic, bw, bh, down: 0, want: 0, upAt: 0, phase: Math.random() * 6 });
    }
    // distance markers on the left wall
    for (const d of [10, 20, 30]) {
      const m = boardMesh(1.2, 0.6, (g, w, h) => { g.fillStyle = '#1a1424'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe08a'; g.font = '700 50px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${d} m`, w / 2, h / 2 + 2); });
      m.position.set(20.5 + d, 3.2, HUB.range.z0 + 1.02); scene.add(m); objs.push(m);
    }
    // the score board (redrawn when something changes)
    board = boardMesh(8, 3.4, () => {}, 80);
    for (const dz of [-3.2, 3.2]) { const cab = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), railMat); cab.position.set(BOARD_POS[0] + 0.3, BOARD_POS[1] + 1.8, BOARD_POS[2] + dz); scene.add(cab); objs.push(cab); }
    board.position.set(...BOARD_POS); board.rotation.y = -Math.PI / 2; scene.add(board); objs.push(board);
    const cs = boardMesh(2.4, 0.7, (g, w, h) => { g.fillStyle = 'rgba(16,10,28,0.9)'; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 16); g.fill(); g.strokeStyle = '#ffd54a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#ffe08a'; g.font = '700 46px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⏱ CHALLENGE', w / 2, h / 2 + 2); });
    cs.position.set(CONSOLE[0] + 0.5, 2.9, CONSOLE[2] + 0.5); cs.rotation.y = 0; scene.add(cs); objs.push(cs);
    const sign = boardMesh(6, 1.4, (g, w, h) => { g.fillStyle = 'rgba(30,14,10,0.92)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 22); g.fill(); g.strokeStyle = '#ff9a4a'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#ffd9b0'; g.font = '700 80px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎯 SHOOTING RANGE', w / 2, h / 2 + 4, w - 30); });
    sign.position.set(14.95, 7.6, 0.5); sign.rotation.y = -Math.PI / 2; scene.add(sign); objs.push(sign);
    for (const [x, z] of [[19, -4], [40, 0]]) { const L = new THREE.PointLight(0xfff0d0, 2.4, 26, 1.3); L.position.set(x, 5.4, z); scene.add(L); objs.push(L); }
    boardDirty = true;
  };
  R.dispose = () => { for (const o of objs) scene.remove(o); objs = []; targets = []; R.built = false; leave(true); };
  R.inside = (p) => { const A = HUB.range; return p.x >= A.x0 && p.x <= A.x1 + 1 && p.z >= A.z0 && p.z <= A.z1 + 1 && p.y < 9; };

  // ---- the gun in your hand ----
  function equip(i, quiet) {
    R.gun = (i + RANGE_GUNS.length) % RANGE_GUNS.length;
    const id = RANGE_GUNS[R.gun];
    gunner.cancel?.();
    game.inv.slots[0] = { id, n: 1, loaded: gunStats(id).mag };
    game.inv.sel = 0;
    game.inv.changed();
    if (!quiet) { audio.play('mode'); ui.toast(`🔫 ${GUNS[id].name} <small>(${R.gun + 1}/${RANGE_GUNS.length})</small>`, '#ffe08a'); }
    boardDirty = true;
  }
  function enter() {
    R.active = true;
    equip(R.gun, true);
    ui.toast(`🎯 Shooting Range! <b>${vr?.active ? 'A / B' : 'Q'}</b> = switch gun · infinite ammo`, '#ffd9b0');
    showHud(true);
    boardDirty = true;
  }
  function leave(silent) {
    if (!R.active) return;
    R.active = false;
    R.chal = null;
    gunner.cancel?.();
    if (game.inv) { game.inv.slots[0] = null; game.inv.changed(); }
    showHud(false);
    for (const t of targets) { t.want = 0; }
    if (!silent) ui.toast('🎯 Left the range — the guns stay here.', '#c9c0ff');
  }
  R.leave = leave;
  R.targets = () => targets;
  R.equip = (id) => equip(typeof id === 'string' ? RANGE_GUNS.indexOf(id) : id, true); // (tests: game.range.equip('dmr'))
  function showHud(on) {
    if (!hud) { hud = document.createElement('div'); hud.id = 'rangehud'; hud.className = 'pill'; document.body.appendChild(hud); }
    hud.hidden = !on; lastAmmo = '';
    const hh = document.getElementById('hubhint'); if (hh) hh.hidden = on; // ("walk into a portal" isn't what you need in here)
  }

  // ---- hits ----
  const _inv = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function hitTest(t, o, d, maxD) {
    if (t.down > 0.15) return null;
    t.face.updateWorldMatrix(true, false);
    _inv.copy(t.face.matrixWorld).invert();
    _o.copy(o).applyMatrix4(_inv);
    _d.copy(d).transformDirection(_inv);
    if (Math.abs(_d.z) < 1e-5) return null;
    const s = -_o.z / _d.z;
    if (s <= 0) return null;
    const lx = _o.x + _d.x * s, ly = _o.y + _d.y * s;
    if (Math.abs(lx) > t.bw / 2 || Math.abs(ly) > t.bh / 2) return null;
    const u = lx / t.bw + 0.5, v = 0.5 - ly / t.bh;
    const px = Math.min(t.pic.w - 1, Math.floor(u * t.pic.w)), py = Math.min(t.pic.h - 1, Math.floor(v * t.pic.h));
    if (t.pic.alpha[(py * t.pic.w + px) * 4 + 3] < 128) return null; // missed the cut-out shape
    const dist = s * t.face.matrixWorld.getMaxScaleOnAxis(); // (no scaling, but just in case)
    if (dist > maxD) return null;
    // bullseye: the gold middle of a round board, or the gold ring on a dummy's head
    const head = t.T.kind === 'eye' ? Math.hypot(u - 0.5, v - 0.5) < 0.5 * 0.24 : Math.hypot(u - 0.5, (v - 0.24) * (t.pic.h / t.pic.w)) < 0.13;
    return { monster: t, dist, headshot: head };
  }
  R.rayHit = (o, d, maxD) => {
    let bestH = null;
    for (const t of targets) { const h = hitTest(t, o, d, maxD); if (h && (!bestH || h.dist < bestH.dist)) bestH = h; }
    return bestH;
  };
  function onHit(t, at, head) {
    if (t.want > 0) return; // already going down (a shotgun's other pellets)
    const dist = Math.hypot(t.root.position.x - player.pos.x, t.root.position.z - player.pos.z);
    const pts = Math.round((head ? 25 : 10) * (1 + dist / 20));
    R.stats.score += pts; R.stats.hits++; if (head) R.stats.heads++;
    floaters.add(at, head ? `🎯 +${pts} BULLSEYE!` : `+${pts}`, head ? '#ffd23a' : '#ffffff');
    audio.play(head ? 'crit' : 'hit', { pos: at });
    fx.burst(at, ['#c79a5b', '#8a6a40', '#f4efe2'], head ? 10 : 6, 2.2, 0.05, 0.4, 3); // wood chips
    t.want = 1; t.upAt = UP_AGAIN;
    if (vr?.active) vr.buzz('right', head ? 0.6 : 0.35, 40);
    if (R.chal && R.chal.cur === t) { R.chal.left--; R.chal.cur = null; if (R.chal.left <= 0) finishChallenge(); else R.chal.gap = 0.35; }
    boardDirty = true;
  }

  // ---- ⏱ the challenge ----
  function startChallenge() {
    R.chal = { left: CHALLENGE_N, t: 0, cur: null, countdown: 3, gap: 0, shots0: R.stats.shots, hits0: R.stats.hits };
    for (const t of targets) t.want = 1;
    audio.play('bell');
    ui.toast(`⏱ Hit ${CHALLENGE_N} boards as fast as you can! One pops up at a time…`, '#ffd54a');
    boardDirty = true;
  }
  function finishChallenge() {
    const c = R.chal, time = +c.t.toFixed(2);
    const shots = R.stats.shots - c.shots0, acc = shots ? Math.min(100, Math.round(((R.stats.hits - c.hits0) / shots) * 100)) : 100;
    const isBest = !R.best.time || time < R.best.time;
    R.last = { time, acc };
    if (isBest) { R.best.time = time; R.best.acc = acc; R.best.gun = GUNS[RANGE_GUNS[R.gun]].name; }
    try { localStorage.setItem(SAVE, JSON.stringify(R.best)); } catch { /* private mode */ }
    ui.banner(isBest ? '🏆 NEW BEST TIME!' : '⏱ CHALLENGE DONE', `${time.toFixed(2)} s · ${acc}% accuracy${isBest ? '' : ` · best ${R.best.time.toFixed(2)} s`}`, 'gold');
    audio.play(isBest ? 'levelUp' : 'coin');
    R.chal = null;
    for (const t of targets) { t.want = 0; t.upAt = 0; }
    boardDirty = true;
  }
  const nearConsole = () => Math.hypot(player.pos.x - CONSOLE[0] - 0.5, player.pos.z - CONSOLE[2] - 0.5) < 2.4;
  R.hint = () => (!R.active ? null : nearConsole() ? (R.chal ? '<kbd>E</kbd> stop the challenge' : `<kbd>E</kbd> ⏱ Start the ${CHALLENGE_N}-board challenge`) : null);

  // ---- every frame while you're in the Hub ----
  R.frame = (dt, enabled, clock) => {
    const info = { ads: false, isGun: false, zoom: 1, blood: false };
    if (!R.built) return info;
    // the targets move even when you're outside (you can watch from the gate)
    for (const t of targets) {
      if (t.T.move) t.root.position.z = Math.sin(clock * t.T.move.speed * 2 + t.phase) * t.T.move.a;
      if (!R.chal && t.want > 0) { t.upAt -= dt; if (t.upAt <= 0) t.want = 0; }
      const sp = t.want > t.down ? 6 : 3.2;
      t.down += Math.sign(t.want - t.down) * Math.min(Math.abs(t.want - t.down), dt * sp);
      t.hinge.rotation.z = -t.down * Math.PI * 0.48;
    }
    const inNow = R.inside(player.pos);
    if (inNow && !R.active && !game.dead) enter();
    else if (!inNow && R.active) leave();
    if (R.chal) {
      const c = R.chal;
      if (c.countdown > 0) {
        const before = Math.ceil(c.countdown);
        c.countdown -= dt;
        if (Math.ceil(c.countdown) !== before && c.countdown > 0) { audio.play('beep'); }
        if (c.countdown <= 0) audio.play('bell');
      } else {
        c.t += dt;
        if (!c.cur) {
          c.gap -= dt;
          if (c.gap <= 0) {
            const pool = targets.filter((t) => t.down > 0.95);
            c.cur = (pool.length ? pool : targets)[Math.floor(Math.random() * (pool.length || targets.length))];
            c.cur.want = 0;
            audio.play('click');
          }
        }
      }
      boardDirty = true;
    }
    if (!R.active) { drawBoardMaybe(dt); return info; }
    // keys: Q / wheel (VR: A / B send the wheel) switch guns; E at the console starts / stops the challenge
    if (enabled) {
      if (input.pressed('KeyQ')) equip(R.gun + (input.down('ShiftLeft') || input.down('ShiftRight') ? -1 : 1));
      if (input.wheel) equip(R.gun + Math.sign(input.wheel));
      if (nearConsole() && input.pressed(deps.keys.inventory || 'KeyE')) { if (R.chal) { R.chal = null; for (const t of targets) { t.want = 0; t.upAt = 0; } ui.toast('⏱ Challenge stopped'); } else startChallenge(); }
    }
    const held = game.inv.held, heldIt = held && ITEMS[held.id];
    const isGun = !!heldIt?.gun;
    const gs = isGun ? gunStats(heldIt.gun, held.att) : null;
    const ads = isGun && enabled && (input.mouse.right || input.aimToggle);
    info.isGun = isGun; info.ads = ads; info.zoom = ads ? gs.zoom : 1;
    const deg = gs ? (gs.spread + gunner.spreadBloom) * (1 - vm.ads * 0.75) * (vm.ads < 0.5 ? 0.7 : 1) * (player.moving ? 1.3 : 1) * (vm.ads < 0.5 && gs.hipSpread ? gs.hipSpread : 1) : 0;
    ui.crosshairSpread?.(Math.round(Math.max(3, Math.min(60, deg / deps.camera.fov * innerHeight))));
    if (enabled) {
      gunner.aim = vr?.active ? vr.aimObj : null;
      gunner.update(dt, {
        stack: held, inv: game.inv, input, mods: {}, world: deps.world, monsters: R, fx, moving: player.moving, crouching: player.crouching,
        onHit: (t, dmg, at, head) => onHit(t, at.clone(), head),
        recoilCam: (p, y) => player.recoil(p, y),
        keys: deps.keys, ammo: { count: () => 9999, remove: (id, n) => n }, // ♾️ infinite ammo
        onShot: (gid) => { if (vr?.active) vr.buzz('right', 0.7, 50); if (gid !== 'flareLauncher') { R.stats.shots++; boardDirty = true; } },
        onFlare: (o, d) => deps.onFlare?.(o, d),
        onMode: (md) => ui.toast(`🔫 Fire mode: ${md.toUpperCase()}`),
      });
    } else gunner.cancel?.();
    // the little HUD line (gun + ammo)
    if (hud && held && heldIt?.gun) {
      const a = `${heldIt.name}|${held.loaded}|${gs.mag}|${gunner.reloading}`;
      if (a !== lastAmmo) { lastAmmo = a; hud.innerHTML = `🔫 <b>${heldIt.name}</b> · ${gunner.reloading ? '<i>reloading…</i>' : `${held.loaded} / ${gs.mag}`} · ♾️ <span class="mute">Q next gun · R reload · B fire mode · right-click aim</span>`; }
    }
    drawBoardMaybe(dt);
    return info;
  };

  function drawBoardMaybe(dt) {
    boardT -= dt;
    if (!board || !boardDirty || boardT > 0) return;
    boardDirty = false; boardT = 0.15;
    const c = board.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
    const S = R.stats, acc = S.shots ? Math.min(100, Math.round((S.hits / S.shots) * 100)) : 0;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0e0b16'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.strokeStyle = '#ff9a4a'; g.lineWidth = 8; g.stroke();
    g.textBaseline = 'middle';
    const F = (wt, px) => `${wt} ${px}px Fredoka, Trebuchet MS, sans-serif`;
    const lx = 30, rx = w - 30;
    // left: your score
    g.textAlign = 'left';
    g.fillStyle = '#ffd9b0'; g.font = F(700, 36); g.fillText('🎯 SCORE', lx, 40);
    g.fillStyle = '#ffffff'; g.font = F(700, 76); g.fillText(String(S.score), lx, 104);
    g.fillStyle = '#cfc6ff'; g.font = F(600, 28);
    g.fillText(`Hits ${S.hits} / ${S.shots} shots · ${acc}%`, lx, 160);
    g.fillText(`🎯 Bullseyes ${S.heads}`, lx, 198);
    // right: the challenge
    g.textAlign = 'right';
    g.fillStyle = '#ffd9b0'; g.font = F(700, 36); g.fillText('⏱ CHALLENGE', rx, 40);
    if (R.chal) {
      const c2 = R.chal;
      g.fillStyle = c2.countdown > 0 ? '#ffd54a' : '#ffffff'; g.font = F(700, 76);
      g.fillText(c2.countdown > 0 ? String(Math.ceil(c2.countdown)) : `${c2.t.toFixed(1)} s`, rx, 104);
      g.fillStyle = '#cfc6ff'; g.font = F(600, 28); g.fillText(`${CHALLENGE_N - c2.left} / ${CHALLENGE_N} boards`, rx, 160);
      if (R.best.time) g.fillText(`🏆 best ${R.best.time.toFixed(2)} s`, rx, 198);
    } else {
      g.fillStyle = '#ffffff'; g.font = F(700, 60); g.fillText(R.best.time ? `🏆 ${R.best.time.toFixed(2)} s` : '🏆 no time yet', rx, 104);
      g.fillStyle = '#cfc6ff'; g.font = F(600, 28);
      g.fillText(R.last ? `Last: ${R.last.time.toFixed(2)} s · ${R.last.acc}%` : `Hit ${CHALLENGE_N} boards, fast!`, rx, 160);
      g.fillText(vr?.active ? 'Left trigger at the console' : 'E at the console to start', rx, 198);
    }
    // bottom strip: the gun + how to switch
    g.fillStyle = 'rgba(255,154,74,0.18)'; g.fillRect(12, h - 58, w - 24, 46);
    const gid = RANGE_GUNS[R.gun];
    g.textAlign = 'left'; g.fillStyle = '#ffe08a'; g.font = F(700, 28); g.fillText(`🔫 ${GUNS[gid].name}  ${R.gun + 1}/${RANGE_GUNS.length}`, lx, h - 35, w * 0.6);
    g.textAlign = 'right'; g.fillStyle = '#d9d0ff'; g.font = F(600, 26);
    g.fillText(vr?.active ? 'A / B = next gun' : 'Q = next gun', rx, h - 35, w * 0.3);
    board.material.map.needsUpdate = true;
  }
  return R;
}
