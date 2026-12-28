// 🥽 v23 VR mode for Meta Quest 2 (parent OK 2026-12-25). WebXR immersive-vr in the same page; nothing changes on PC.
// The "rig" carries the camera + both controllers and stands where the player's feet are. The headset turns your head freely;
// snap turn (or smooth turn) turns the body. Real steps in your room move the player too (with collisions, never off a ledge).
// v24 controls (kid's Quest test: "two buttons for crouch and jump is crazy"). Right hand = Quest "A/B", left hand = "X/Y":
//   left stick walk · left stick click sprint on/off
//   right stick ← → turn (30° snap, or smooth in Settings) · right stick ↑ flick = jump · right stick ↓ held = crouch
//   right trigger mine / hit / shoot (and click on panels) · right grip place / use / eat
//   left trigger = E (talk, open, use) · left grip = off-hand use (shield block / two hands on the gun = steadier)
//   A next hotbar slot · B previous hotbar slot · Y bag · X menu / pause
//   right stick click = class ability (v27: 👻 Phantom dash / 🔦 Watchman beam)
//   holding a gun: rest your thumb on the right stick = scope / aim (Settings "Scope by touching the right stick"), lift = un-scope
//   while a VR panel is open / the ray is on one: right trigger = click, left grip + trigger = shift-click, right grip = half a stack
// v24 also: blocky hands in your skin + class colour instead of controller models (held item in the right hand, off-hand
// torch / shield in the left), the comfort vignette is off by default (and a soft edge fade, not a ring), triggers / grips
// use their analogue value with a firm press (a finger resting on the trigger while you push the stick never mines),
// every VR input is let go when a panel opens / closes, the ray goes on / off a panel, the headset shows a system
// notification (session not "visible") or VR ends, and the real head can never put the body underground.
// v25 (kid's 2nd Quest test): eyes exactly at game height (a neck model: pitching your head never drops or slides
// the body; real ducking only lowers, never raises), the view fades to black as soon as your head gets within ~0.15 m
// of a block (no x-ray), a thick fog-free ray + a bright dot where it hits, VR auto step up / down 1 block (smooth),
// a jump buffer for the flick, a soft stick curve, optional "walk where the left controller points", swing tracking
// for melee (main.js does the hits), framebuffer 1.0.
//   createVR(deps) → { active, enter(), preUpdate(dt), postUpdate(dt), aimRay(), aimObj, buzz(hand, s, ms), setHeld(mesh),
//                      setOffhand(mesh), setJacket(color), button(hand, i), release(), onMenu, onPause, uiBusy, panelOpen,
//                      scoped (set by main.js) }
import * as THREE from 'three';

const SKIN = '#e8b48a', SKIN_D = '#c98f66';
const EYE_OFF = new THREE.Vector3(0, 0.1, -0.09); // eyes relative to the neck pivot
const PRESS = 0.6, LET_GO = 0.3; // analogue trigger / grip: firm press to start, let go below this
const STICK_ON = 0.7, STICK_OFF = 0.35;

function pixelTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// a blocky hand + forearm (same style as the character: skin hand, jacket sleeve with a dark cuff line)
function buildHand(side) {
  const g = new THREE.Group(); g.name = 'vrHand-' + side;
  const handTex = pixelTex(8, 8, (c) => { px(c, 0, 0, SKIN, 8, 8); px(c, 0, 0, SKIN_D, 8, 1); px(c, 1, 3, SKIN_D, 1, 1); px(c, 3, 3, SKIN_D, 1, 1); px(c, 5, 3, SKIN_D, 1, 1); px(c, 0, 7, 'rgba(0,0,0,0.2)', 8, 1); });
  // (in the controller's pointing space: -Z = where you point, the hand sits just behind the ray's start)
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.1), new THREE.MeshLambertMaterial({ map: handTex }));
  hand.position.set(0, -0.035, 0.07);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.055), hand.material);
  thumb.position.set(side === 'left' ? 0.045 : -0.045, -0.01, 0.045);
  const sleeveMat = new THREE.MeshLambertMaterial({ map: null });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.26), sleeveMat);
  sleeve.position.set(0, -0.06, 0.24); sleeve.rotation.x = 0.2;
  g.add(hand, thumb, sleeve);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  return { group: g, sleeveMat };
}
function sleeveTex(jacket) {
  return pixelTex(8, 12, (c) => { px(c, 0, 0, jacket, 8, 12); px(c, 0, 0, 'rgba(0,0,0,0.35)', 8, 1); px(c, 0, 1, 'rgba(255,255,255,0.18)', 8, 1); px(c, 6, 2, 'rgba(0,0,0,0.15)', 2, 10); });
}
// soft edge fade (no ring): clear in the middle, darker towards the edges
function softVignetteTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createVR({ renderer, scene, camera, player, input, KEY, world, settings, onStart, onEnd }) {
  const rig = new THREE.Group(); rig.name = 'vrRig';
  scene.add(rig);
  const ctrl = { left: null, right: null }, grips = { left: null, right: null }, pads = { left: null, right: null };
  const hands = { left: buildHand('left'), right: buildHand('right') };
  const rayGeo = new THREE.BoxGeometry(0.006, 0.006, 1).translate(0, 0, -0.5); // v25: a thick ray you can see (no fog)
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i);
    const ray = new THREE.Mesh(rayGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, fog: false, toneMapped: false, depthWrite: false })); ray.scale.z = 6; ray.visible = false; ray.renderOrder = 900; c.add(ray);
    c.addEventListener('connected', (e) => {
      const h = e.data.handedness === 'left' ? 'left' : 'right';
      ctrl[h] = c; grips[h] = g; pads[h] = e.data.gamepad; c.userData.ray = ray; ray.visible = h === 'right';
      c.add(hands[h].group); // hands + items ride on the pointing ray, so a gun's barrel lines up with where it shoots
      if (h === 'right' && vr.held) c.add(vr.held);
      if (h === 'left' && vr.offhand) c.add(vr.offhand);
      vr.release(true);
    });
    c.addEventListener('disconnected', () => { for (const h of ['left', 'right']) if (ctrl[h] === c) { ctrl[h] = null; pads[h] = null; hands[h].group.removeFromParent(); } vr.release(true); });
    rig.add(c, g);
  }
  const aimObj = new THREE.Object3D(); scene.add(aimObj); // world pose of the right controller's ray (guns aim with this)
  // comfort vignette (off by default, Settings): a soft edge fade while you move
  const vig = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: softVignetteTex(), transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  vig.position.z = -0.2; vig.renderOrder = 1000; vig.visible = false;
  // head inside a block: fade to black instead of showing the inside
  const blackout = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  blackout.renderOrder = 2000; blackout.visible = false; blackout.frustumCulled = false;
  // scoped: a small red dot where the gun points
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,60,60,1)'); gr.addColorStop(0.25, 'rgba(255,40,40,0.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  dot.renderOrder = 1500; dot.visible = false; scene.add(dot);
  // v25: a bright cursor where the right ray hits a block / monster (main.js tells us where)
  const curTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const cursor = new THREE.Sprite(new THREE.SpriteMaterial({ map: curTex, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  cursor.renderOrder = 1490; cursor.visible = false; scene.add(cursor);
  const vr = {
    active: false, rig, aimObj, ctrl, grips, pads, hands, yaw: 0, held: null, offhand: null, scoped: false, // (pads / grips exposed for tests)
    supported: false,
    async enter() {
      if (!navigator.xr) return false;
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      renderer.xr.setReferenceSpaceType('local-floor');
      try { renderer.xr.setFramebufferScaleFactor(1.0); } catch { /* only before a session */ }
      await renderer.xr.setSession(s);
      return true;
    },
    buzz(hand = 'right', s = 0.4, ms = 40) { try { pads[hand]?.hapticActuators?.[0]?.pulse?.(s, ms); } catch { /* no rumble */ } },
    // the ray from the right controller (falls back to the head)
    aimRay() {
      const c = ctrl.right;
      if (!c) return { o: player.eye(), d: player.dir() };
      const o = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(c.matrixWorld);
      return { o, d: new THREE.Vector3(0, 0, -1).applyQuaternion(q) };
    },
  };
  // ----- what's in your hands (VR has no flat view-model) -----
  vr.setHeld = (mesh) => {
    if (vr.held) { vr.held.removeFromParent(); vr.held = null; }
    if (!mesh) return;
    vr.held = mesh; ctrl.right?.add(mesh);
  };
  vr.setOffhand = (mesh) => {
    if (vr.offhand) { vr.offhand.removeFromParent(); vr.offhand = null; }
    if (!mesh) return;
    vr.offhand = mesh; ctrl.left?.add(mesh);
  };
  let jacket = null;
  vr.setJacket = (c) => {
    if (!c || c === jacket) return;
    jacket = c;
    for (const h of Object.values(hands)) { h.sleeveMat.map?.dispose(); h.sleeveMat.map = sleeveTex(c); h.sleeveMat.needsUpdate = true; }
  };
  vr.setJacket('#d9822b');
  navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { vr.supported = ok; vr.onSupported?.(ok); }).catch(() => {});

  const head = new THREE.Vector3(), prevHead = new THREE.Vector3(), prevBtn = { left: [], right: [] };
  let turnReady = true, sprintOn = false, firstFrame = true, jumpOn = false, crouchOn = false;
  // 📏 eyes at game height: your eyes are put at the game's eye height (1.62 blocks, lower when crouching) whatever
  // your real height. It measures when VR starts, on the Meta-button recentre, when the headset comes back after a
  // system screen, and when the head height jumps a lot. A measurement under 0.5 m (headset on the floor / a desk)
  // is never used. Settings → "Use my real height" turns it off.
  let baseHead = null, prevCamY = null, settleT = 0, tallT = 0, lift = 0, jumpT = 0;
  const neck = new THREE.Vector3(); // the neck pivot in rig space (camera minus the eye offset)
  const neckNow = () => neck.copy(EYE_OFF).applyQuaternion(camera.quaternion).negate().add(camera.position);
  const MIN_HEAD = 0.5;
  vr.recalibrate = () => { baseHead = null; firstFrame = true; settleT = 1.5; };
  vr.baseHead = () => baseHead; // (tests)
  // where the eyes go: never below the feet + 0.3 or far above the head, whatever the real headset does
  // measuring: for 1.5 s after a (re)start the highest plausible head height wins (you lift the headset up onto
  // your head); after that, a head that stays 0.3 m higher than measured for 1 s means you stood up → use it.
  // Lower than measured is left alone (that's you really crouching / ducking).
  const measure = (dt) => {
    const camY = neck.y;
    if (baseHead !== null && baseHead < MIN_HEAD) baseHead = null;
    if (camY < MIN_HEAD) return;
    if (baseHead === null) { baseHead = camY; return; }
    if (settleT > 0) { settleT -= dt; if (camY > baseHead) baseHead = camY; return; }
    tallT = camY > baseHead + 0.3 ? tallT + dt : 0;
    if (tallT > 1) { baseHead = camY; tallT = 0; }
  };
  // v25: eyes exactly at game height. The NECK goes to (game eye height − 0.1); pitching / turning your head moves the
  // eyes around the neck like a real head, so looking down never drops or squats you, and your real height (standing
  // tall, ducking, sitting) never changes it — crouch with the right stick. "Use my real height" = your real neck height.
  const rigY = () => {
    const ny = neck.y;
    let neckW = settings.vrRealHeight ? player.pos.y + ny : player.pos.y + player.eyeH - EYE_OFF.y; // exactly game height (crouch with the stick)
    neckW = Math.max(player.pos.y + 0.25, Math.min(player.pos.y + (settings.vrRealHeight ? 2.2 : player.eyeH), neckW));
    return neckW - ny + lift;
  };
  // ----- analogue buttons with a firm press + "let go first" latches -----
  const an = { left: [false, false], right: [false, false] }; // trigger, grip (after the press / let-go thresholds)
  const latch = { left: {}, right: {} }; // button index → wait until it's let go (also 'stick')
  const raw = (h, i) => {
    const b = pads[h]?.buttons?.[i];
    if (!b) return false;
    if (i <= 1) return an[h][i];
    return !!b.pressed;
  };
  const readAnalog = () => {
    for (const h of ['left', 'right']) for (let i = 0; i <= 1; i++) {
      const b = pads[h]?.buttons?.[i];
      const v = b ? (typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0) : 0;
      an[h][i] = an[h][i] ? v > LET_GO : v >= PRESS;
    }
  };
  vr.button = (h, i) => raw(h, i); // (VR panels read trigger / grips with this — panels ignore the latches)
  const sessionVisible = () => { const s = renderer.xr.getSession?.(); return !s || !s.visibilityState || s.visibilityState === 'visible'; };
  const setKey = (code, on) => { if (on) { if (!input.keys.has(code)) input.press(code); input.keys.add(code); } else input.keys.delete(code); };
  // let go of every VR-driven input. hard = also wait until each held trigger / grip / button / stick is let go
  // (so a frozen or still-held control can't keep walking / mining after a panel, a system notification …)
  vr.release = (hard = true) => {
    input.move.x = input.move.y = 0; input.joySprint = false; input.aimToggle = false; input.vrBlock = false;
    input.mouse.left = input.mouse.right = false;
    if (hard) {
      for (const k of [KEY.jump, KEY.crouch]) input.keys.delete(k);
      jumpOn = crouchOn = false; vr.scoped = false; sprintOn = false;
      for (const h of ['left', 'right']) {
        latch[h] = {};
        (pads[h]?.buttons || []).forEach((b, i) => { if (i <= 1 ? an[h][i] : b.pressed) latch[h][i] = true; });
        const a = pads[h]?.axes || [];
        const x = a.length >= 4 ? a[2] : a[0] || 0, y = a.length >= 4 ? a[3] : a[1] || 0;
        if (Math.hypot(x || 0, y || 0) > STICK_OFF) latch[h].stick = true;
      }
    }
  };
  let softPending = false;
  vr.softRelease = () => { if (vr.active) softPending = true; }; // toasts / hints: re-read every control from scratch next frame
  // a game input from a button: false while its latch waits for a let-go
  const live = (h, i) => { const on = raw(h, i); if (!on) { delete latch[h][i]; return false; } return !latch[h][i]; };
  const edge = (h, i) => { const now = live(h, i), was = !!prevBtn[h][i]; return now && !was; };
  const axes = (h) => {
    const a = pads[h]?.axes; if (!a) return [0, 0];
    const [x, y] = a.length >= 4 ? [a[2], a[3]] : [a[0], a[1]];
    if (latch[h].stick) { if (Math.hypot(x, y) < STICK_OFF) delete latch[h].stick; return [0, 0]; }
    return [x, y];
  };
  let lastVis = true, lastUi = false, lastPanel = false;
  renderer.xr.addEventListener('sessionstart', () => {
    vr.active = true; vr.recalibrate(); prevCamY = null; lastVis = true;
    const s = renderer.xr.getSession?.();
    try { renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { vr.recalibrate(); vr.release(true); }); } catch { /* fine */ }
    try { s?.addEventListener?.('visibilitychange', () => { vr.release(true); vr.recalibrate(); }); } catch { /* fine */ }
    try { s?.addEventListener?.('inputsourceschange', () => vr.release(true)); } catch { /* fine */ }
    rig.add(camera); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    camera.add(vig, blackout); vig.visible = false; blackout.visible = false;
    vr.yaw = player.yaw;
    try { renderer.xr.setFoveation(1); } catch { /* not every browser */ }
    onStart?.();
  });
  renderer.xr.addEventListener('sessionend', () => {
    vr.release(true);
    vr.active = false; scene.add(camera); vig.removeFromParent(); blackout.removeFromParent(); dot.visible = false; cursor.visible = false;
    player.autoStep = settings.autoStep !== false ? 1 : 0; lift = 0; /* v38: back to the PC auto step setting */
    vr.setHeld(null); vr.setOffhand(null);
    for (const h of ['left', 'right']) { an[h] = [false, false]; latch[h] = {}; prevBtn[h] = []; }
    onEnd?.();
  });
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _cw = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3();
  const W = 0.3, H = 1.75;
  // real steps: move the body sideways only (never up / down), never into a block and never off a ledge
  function roomStep(dx, dz) {
    const p = player.pos;
    if (!player.onGround || player.riding) return;
    const ok = (x, z) => !world.boxHits(x, p.y, z, W, H) && world.boxHits(x, p.y - 1.05, z, W, 1.05); // a drop of 1 block is fine, more is not
    if (dx && ok(p.x + dx, p.z)) p.x += dx;
    if (dz && ok(p.x, p.z + dz)) p.z += dz;
  }
  // before player.update: turn the controllers into the game's normal inputs
  vr.preUpdate = (dt) => {
    if (!vr.active) return;
    readAnalog();
    player.autoStep = settings.vrAutoStep !== false ? 1 : 0; // v25: walk up / down 1 block in VR (player.js)
    if (player.stepDelta) { lift = Math.max(-1.2, Math.min(1.2, lift - player.stepDelta)); player.stepDelta = 0; }
    lift *= Math.exp(-Math.max(0, dt) / 0.05); if (Math.abs(lift) < 0.002) lift = 0;
    if (softPending) { softPending = false; vr.release(false); }
    const vis = sessionVisible();
    if (vis !== lastVis) { lastVis = vis; vr.release(true); vr.recalibrate(); }
    // a panel opening / closing, or the ray going on / off a panel = let go of everything
    const uiNow = vr.uiBusy?.() || false, panelNow = vr.panelOpen?.() || false;
    if (uiNow !== lastUi || panelNow !== lastPanel) { lastUi = uiNow; lastPanel = panelNow; vr.release(true); }
    // 📏 the head height jumped (headset taken off / put on, tracking lost / found): measure again
    neckNow();
    const camY = neck.y;
    if (prevCamY !== null && Math.abs(camY - prevCamY) > 0.4) vr.recalibrate();
    prevCamY = camY;
    measure(dt);
    rig.position.set(player.pos.x - prevHead.x, rigY(), player.pos.z - prevHead.z); rig.rotation.set(0, vr.yaw, 0); rig.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    // head direction → the player's look (monsters that care where you look, walking direction, etc.)
    // (v25: the yaw comes from forward + the top of your head, so looking straight down never spins it)
    _q.setFromRotationMatrix(camera.matrixWorld);
    _f.set(0, 0, -1).applyQuaternion(_q); _u.set(0, 1, 0).applyQuaternion(_q);
    const hx = _f.x - _u.x * _f.y, hz = _f.z - _u.z * _f.y;
    player.yaw = Math.atan2(-hx, -hz); player.pitch = Math.asin(Math.max(-1, Math.min(1, _f.y)));
    // real steps in your room move the player (with collisions) — not while a system screen is up, not when the
    // headset is low (off your head / on the floor), and never more than a real walk per frame
    head.set(neck.x, 0, neck.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vr.yaw);
    const headOk = vis && camY >= MIN_HEAD && (baseHead === null || camY > baseHead * 0.45);
    if (!firstFrame && headOk) {
      let dx = head.x - prevHead.x, dz = head.z - prevHead.z;
      const d = Math.hypot(dx, dz), max = 3 * Math.max(dt, 1 / 90);
      if (d < 0.5) { if (d > max) { dx *= max / d; dz *= max / d; } roomStep(dx, dz); }
    }
    prevHead.copy(head); firstFrame = false;
    if (!vis) { vr.release(true); return; } // a Quest system screen / notification: the controllers are frozen, so do nothing
    const [lx, ly] = axes('left'), [rx, ry] = axes('right');
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    // v25: soft curve after the dead zone (small pushes = slow, full push = PC walking speed)
    const curve = (x, y) => { const m = Math.hypot(x, y); if (m < 0.15) return [0, 0]; const k = Math.min(1, ((m - 0.15) / 0.85) ** 1.25) / m; return [x * k, y * k]; };
    let [mx, my] = curve(lx, -ly);
    if (settings.vrMoveController && ctrl.left) { // walk where the left controller points
      _q.setFromRotationMatrix(ctrl.left.matrixWorld); _f.set(0, 0, -1).applyQuaternion(_q);
      if (Math.hypot(_f.x, _f.z) > 0.2) { const a = Math.atan2(-_f.x, -_f.z) - player.yaw, c = Math.cos(a), s2 = Math.sin(a); [mx, my] = [mx * c - my * s2, mx * s2 + my * c]; }
    }
    input.move.x = mx; input.move.y = my;
    if (edge('left', 3)) sprintOn = !sprintOn; // left stick click
    input.joySprint = sprintOn && input.move.y > 0.3;
    // right stick: ← → turn, ↑ flick = jump, ↓ held = crouch (whichever direction is bigger wins)
    const horiz = Math.abs(rx) > Math.abs(ry);
    let turn = 0;
    if (settings.vrSmoothTurn) turn = horiz ? -dz(rx) * 2.2 * dt : 0;
    else if (horiz && Math.abs(rx) > 0.6 && turnReady) { turn = -Math.sign(rx) * Math.PI / 6; turnReady = false; } else if (Math.abs(rx) < 0.3) turnReady = true;
    if (turn) {
      const before = head.clone();
      vr.yaw += turn;
      const after = new THREE.Vector3(neck.x, 0, neck.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vr.yaw);
      player.pos.x += before.x - after.x; player.pos.z += before.z - after.z; prevHead.copy(after);
    }
    const wasJump = jumpOn;
    jumpOn = jumpOn ? ry < -STICK_OFF && !horiz : ry < -STICK_ON && !horiz;
    crouchOn = crouchOn ? ry > STICK_OFF * 0.9 && !horiz : ry > 0.6 && !horiz;
    if (jumpOn && !wasJump) jumpT = 0.25; // v25: a quick flick still jumps when you land a moment later
    jumpT = Math.max(0, jumpT - dt);
    setKey(KEY.jump, jumpOn || (jumpT > 0 && !player.onGround) || (jumpT > 0.2));
    setKey(KEY.crouch, crouchOn);
    // hotbar: A next, B previous
    if (edge('right', 4)) input.wheel += 1;
    if (edge('right', 5)) input.wheel -= 1;
    const trig = live('right', 0), grip = live('right', 1);
    // phase 2: a press that starts on a VR panel / the wrist hotbar belongs to the panel until you let go (no mining / shooting)
    if (uiNow || panelNow) {
      input.mouse.left = input.mouse.right = false;
    } else {
      if (trig && !prevBtn.right[0]) input.press('Mouse0');
      input.mouse.left = trig;
      if (grip && !prevBtn.right[1]) input.press('Mouse2');
      input.mouse.right = grip && !vr.holdingGun;
    }
    if (edge('left', 0)) input.press(KEY.inventory); // left trigger = E
    if (edge('right', 3)) input.press(KEY.ability || 'KeyT'); // 🧢 v27: right stick CLICK = class ability (Phantom dash / Watchman beam)
    if (edge('left', 5)) vr.onMenu?.(); // Y
    if (edge('left', 4)) vr.onPause?.(); // X
    // left grip: off-hand use — shield block, or two hands on the gun = steadier aim
    const lgrip = live('left', 1);
    input.vrBlock = !!(lgrip && vr.offhandShield && !vr.holdingGun);
    const lp = ctrl.left && grips.right ? _v.setFromMatrixPosition(ctrl.left.matrixWorld).distanceTo(_cw.setFromMatrixPosition(grips.right.matrixWorld)) : 9;
    const twoHand = !!(vr.holdingGun && lgrip && lp < 0.45);
    // 🔭 scope: holding a gun, just rest your thumb on the right stick (capacitive touch, no press). Lift = un-scope.
    const touch = !!pads.right?.buttons?.[3]?.touched && !latch.right.stick;
    const wasScoped = vr.scoped;
    vr.scoped = !!(vr.holdingGun && !(uiNow || panelNow) && (twoHand || (settings.vrScopeTouch !== false && touch)));
    if (vr.scoped && !wasScoped) vr.buzz('right', 0.15, 25);
    input.aimToggle = vr.scoped;
    for (const h of ['left', 'right']) prevBtn[h] = (pads[h]?.buttons || []).map((b, i) => live(h, i));
    // comfort vignette (off unless turned on in Settings)
    const moving = Math.hypot(input.move.x, input.move.y) > 0.1 || turn !== 0;
    const want = settings.vrVignette === true && moving ? 0.85 : 0;
    vig.material.opacity += (want - vig.material.opacity) * Math.min(1, dt * 6);
    vig.visible = vig.material.opacity > 0.01;
  };
  // after player.update: keep the rig on the player, put the aim object on the right controller
  const swing = { left: { pos: new THREE.Vector3(), prev: new THREE.Vector3(), speed: 0, cd: 0, ok: false }, right: { pos: new THREE.Vector3(), prev: new THREE.Vector3(), speed: 0, cd: 0, ok: false } };
  vr.swing = swing;
  // v25: main.js says where the right ray hits (a point, or null) — a bright dot there + the ray ends there
  vr.setCursor = (pt, dist) => {
    cursor.visible = !!pt && !vr.scoped;
    if (pt) { cursor.position.copy(pt); cursor.scale.setScalar(0.035 + 0.022 * dist); }
    const ray = ctrl.right?.userData.ray;
    if (ray) ray.scale.z = pt ? Math.max(0.05, dist) : 6;
  };
  vr.postUpdate = (dt = 0.016) => {
    if (!vr.active) return;
    neckNow();
    rig.position.set(player.pos.x - head.x, rigY(), player.pos.z - head.z); rig.rotation.set(0, vr.yaw, 0); rig.updateMatrixWorld(true);
    const r = vr.aimRay(); aimObj.position.copy(r.o); aimObj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), r.d); aimObj.updateMatrixWorld(true);
    // head inside a block → fade to black
    camera.updateMatrixWorld(true);
    camera.getWorldPosition(_cw);
    // v25 no x-ray: the distance from your eyes to the nearest solid block. Closer than 0.16 m starts the fade,
    // 0.04 m (or inside) is fully black — you never see into or through a block
    let dmin = 9;
    const bx = Math.floor(_cw.x), by = Math.floor(_cw.y), bz = Math.floor(_cw.z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      if (!world.solid(bx + a, by + b, bz + c)) continue;
      const qx = Math.max(bx + a, Math.min(bx + a + 1, _cw.x)) - _cw.x, qy = Math.max(by + b, Math.min(by + b + 1, _cw.y)) - _cw.y, qz = Math.max(bz + c, Math.min(bz + c + 1, _cw.z)) - _cw.z;
      dmin = Math.min(dmin, Math.hypot(qx, qy, qz));
    }
    const inside = dmin < 0.04;
    const target = Math.max(0, Math.min(1, (0.16 - dmin) / 0.12));
    const m = blackout.material;
    m.opacity += (target - m.opacity) * Math.min(1, dt * 20);
    if (target >= 1 && m.opacity > 0.97) m.opacity = 1;
    blackout.visible = m.opacity > 0.01;
    vr.headInBlock = inside; vr.headDist = dmin;
    // v25 swing tracking (main.js turns a fast swing through a monster into a hit)
    for (const h of ['left', 'right']) {
      const c = ctrl[h], S = swing[h];
      if (!c) { S.ok = false; continue; }
      _v.setFromMatrixPosition(c.matrixWorld).addScaledVector(_f.set(0, 0, -0.12).applyQuaternion(_q.setFromRotationMatrix(c.matrixWorld)), 1); // the fist / blade tip a little ahead of the hand
      if (S.ok && dt > 0) { S.prev.copy(S.pos); const sp = _v.distanceTo(S.pos) / dt; S.speed = sp > 25 ? 0 : sp; } // a tracking jump is not a swing
      S.pos.copy(_v); S.ok = true;
      S.cd = Math.max(0, S.cd - dt);
    }
    // the red dot while scoped
    dot.visible = vr.scoped;
    if (dot.visible) {
      const hit = world.raycast(r.o, r.d, 40);
      const dist = hit ? hit.dist : 25;
      dot.position.copy(r.o).addScaledVector(r.d, dist - 0.05);
      dot.scale.setScalar(0.018 * dist + 0.02);
    }
    const ray = ctrl.right?.userData.ray;
    if (ray) ray.material.color.set(vr.scoped ? 0xff4a4a : 0xffffff);
  };
  return vr;
}
