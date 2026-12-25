// 🥽 v23 VR mode for Meta Quest 2 (parent OK 2026-12-25). WebXR immersive-vr in the same page; nothing changes on PC.
// The "rig" carries the camera + both controllers and stands where the player's feet are. The headset turns your head freely;
// snap turn (or smooth turn) turns the body. Real steps in your room move the player too (with collisions).
// Controls (right hand = Quest "A/B", left hand = "X/Y"):
//   left stick walk · A jump · B or right-stick click crouch · left-stick click sprint on/off
//   right stick ← → turn (30° snap, or smooth in Settings) · right stick ↑ ↓ hotbar
//   right trigger mine / hit / shoot · right grip place / use / eat · left trigger = E (talk, open, use)
//   left grip near the gun = two-hand aim (steadier) · Y = bag (or close a panel) · X = pause (vrPanels.js draws the panels)
//   while a VR panel is open / the ray is on one: right trigger = click, left grip + trigger = shift-click, right grip = half a stack
//   createVR(deps) → { active, enter(), preUpdate(dt), postUpdate(dt), aimRay(), aimObj, buzz(hand, s, ms), setHeld(mesh), button(hand, i),
//                      onMenu, onPause, uiBusy (set by main.js) }
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';

export function createVR({ renderer, scene, camera, player, input, KEY, world, settings, onStart, onEnd }) {
  const rig = new THREE.Group(); rig.name = 'vrRig';
  scene.add(rig);
  const ctrl = { left: null, right: null }, grips = { left: null, right: null }, pads = { left: null, right: null };
  const factory = new XRControllerModelFactory();
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i);
    const ray = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); ray.scale.z = 6; ray.visible = false; c.add(ray);
    c.addEventListener('connected', (e) => { const h = e.data.handedness === 'left' ? 'left' : 'right'; ctrl[h] = c; grips[h] = g; pads[h] = e.data.gamepad; c.userData.ray = ray; ray.visible = h === 'right'; });
    c.addEventListener('disconnected', () => { for (const h of ['left', 'right']) if (ctrl[h] === c) { ctrl[h] = null; pads[h] = null; } });
    g.add(factory.createControllerModel(g));
    rig.add(c, g);
  }
  const aimObj = new THREE.Object3D(); scene.add(aimObj); // world pose of the right controller's ray (guns aim with this)
  // comfort vignette: a dark ring in front of your eyes while you move
  const vig = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.6, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  vig.position.z = -0.2; vig.renderOrder = 1000; vig.visible = false;
  const vr = {
    active: false, rig, aimObj, ctrl, grips, pads, yaw: 0, held: null, heldId: null, // (pads / grips exposed for tests)
    supported: false,
    async enter() {
      if (!navigator.xr) return false;
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      renderer.xr.setReferenceSpaceType('local-floor');
      try { renderer.xr.setFramebufferScaleFactor(0.85); } catch { /* only before a session */ }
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
  // ----- the item in your right hand (VR has no flat view-model) -----
  vr.setHeld = (mesh) => {
    if (vr.held) { vr.held.removeFromParent(); vr.held = null; }
    if (!mesh || !grips.right) return;
    vr.held = mesh; grips.right.add(mesh);
  };
  navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { vr.supported = ok; vr.onSupported?.(ok); }).catch(() => {});
  const head = new THREE.Vector3(), prevHead = new THREE.Vector3(), prevBtn = { left: [], right: [] };
  let turnReady = true, crouchLatch = false, sprintOn = false, firstFrame = true;
  // 📏 v23 fix ("feels like I'm sitting on the ground"): seated or short players had their real head height
  // in the game. Now your eyes are put at the game's eye height (1.62 blocks, lower when crouching) whatever
  // your real height. It measures once when VR starts, and again when you hold the Meta button to recentre.
  // Settings → "Use my real height" turns it off.
  let baseHead = null;
  const rigY = () => {
    if (settings.vrRealHeight) return player.pos.y;
    if (baseHead === null && camera.position.y > 0.2) baseHead = camera.position.y;
    return player.pos.y + (baseHead === null ? player.eyeH : player.eyeH - baseHead);
  };
  vr.recalibrate = () => { baseHead = null; };
  const eat = { trig: false, grip: false };
  vr.button = (h, i) => !!pads[h]?.buttons?.[i]?.pressed; // (VR panels read trigger / grips with this)
  renderer.xr.addEventListener('sessionstart', () => {
    vr.active = true; firstFrame = true; baseHead = null;
    try { renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { baseHead = null; }); } catch { /* fine */ }
    rig.add(camera); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    camera.add(vig); vig.visible = true;
    vr.yaw = player.yaw;
    try { renderer.xr.setFoveation(1); } catch { /* not every browser */ }
    onStart?.();
  });
  renderer.xr.addEventListener('sessionend', () => {
    vr.active = false; scene.add(camera); vig.removeFromParent(); vr.setHeld(null);
    input.move.x = input.move.y = 0; input.joySprint = false; input.aimToggle = false; input.mouse.left = input.mouse.right = false;
    for (const k of [KEY.jump, KEY.crouch]) input.keys.delete(k);
    onEnd?.();
  });
  const btn = (h, i) => !!pads[h]?.buttons?.[i]?.pressed;
  const edge = (h, i) => { const now = btn(h, i), was = !!prevBtn[h][i]; return now && !was; };
  const axes = (h) => { const a = pads[h]?.axes; if (!a) return [0, 0]; return a.length >= 4 ? [a[2], a[3]] : [a[0], a[1]]; };
  // before player.update: turn the controllers into the game's normal inputs
  vr.preUpdate = (dt) => {
    if (!vr.active) return;
    rig.position.set(player.pos.x - prevHead.x, rigY(), player.pos.z - prevHead.z); rig.rotation.set(0, vr.yaw, 0); rig.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    // head direction → the player's look (monsters that care where you look, walking direction, etc.)
    const hq = new THREE.Quaternion().setFromRotationMatrix(camera.matrixWorld), e = new THREE.Euler().setFromQuaternion(hq, 'YXZ');
    player.yaw = e.y; player.pitch = e.x;
    // real steps in your room move the player (with collisions)
    head.set(camera.position.x, 0, camera.position.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vr.yaw);
    if (!firstFrame) { const dx = head.x - prevHead.x, dz = head.z - prevHead.z; if (Math.abs(dx) + Math.abs(dz) < 1) { const v = new THREE.Vector3(dx / Math.max(dt, 1e-3), 0, dz / Math.max(dt, 1e-3)); world.moveBox(player.pos, v, dt, 0.3, 1.75, 0); } }
    prevHead.copy(head); firstFrame = false;
    const [lx, ly] = axes('left'), [rx, ry] = axes('right');
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    input.move.x = dz(lx); input.move.y = -dz(ly);
    if (edge('left', 3)) sprintOn = !sprintOn; // left stick click
    input.joySprint = sprintOn && input.move.y > 0.3;
    // turning (around your head so the world doesn't swing)
    let turn = 0;
    if (settings.vrSmoothTurn) turn = -dz(rx) * 2.2 * dt;
    else if (Math.abs(rx) > 0.6 && turnReady) { turn = -Math.sign(rx) * Math.PI / 6; turnReady = false; } else if (Math.abs(rx) < 0.3) turnReady = true;
    if (turn) {
      const before = head.clone();
      vr.yaw += turn;
      const after = new THREE.Vector3(camera.position.x, 0, camera.position.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vr.yaw);
      player.pos.x += before.x - after.x; player.pos.z += before.z - after.z; prevHead.copy(after);
    }
    // hotbar: right stick up / down
    if (Math.abs(ry) > 0.7 && vr.hotReady) { input.wheel += ry > 0 ? 1 : -1; vr.hotReady = false; } else if (Math.abs(ry) < 0.3) vr.hotReady = true;
    // buttons → keys / mouse
    const setKey = (code, on) => { if (on) { if (!input.keys.has(code)) input.press(code); input.keys.add(code); } else input.keys.delete(code); };
    setKey(KEY.jump, btn('right', 4)); // A
    if (edge('right', 3)) crouchLatch = !crouchLatch; // right stick click = crouch on/off
    setKey(KEY.crouch, btn('right', 5) || crouchLatch); // B (hold)
    const trig = btn('right', 0), grip = btn('right', 1);
    // phase 2: a press that starts on a VR panel / the wrist hotbar belongs to the panel until you let go (no mining / shooting)
    const ui = vr.uiBusy?.() || false;
    if (trig && !prevBtn.right[0] && ui) eat.trig = true; else if (!trig) eat.trig = false;
    if (grip && !prevBtn.right[1] && ui) eat.grip = true; else if (!grip) eat.grip = false;
    if (trig && !prevBtn.right[0] && !eat.trig) input.press('Mouse0');
    input.mouse.left = trig && !eat.trig;
    if (grip && !prevBtn.right[1] && !eat.grip) input.press('Mouse2');
    input.mouse.right = grip && !eat.grip && !vr.holdingGun;
    if (edge('left', 0)) input.press(KEY.inventory); // left trigger = E
    if (edge('left', 5)) vr.onMenu?.(); // Y
    if (edge('left', 4)) vr.onPause?.(); // X
    // two hands on the gun = steadier aim
    const lp = ctrl.left && grips.right ? new THREE.Vector3().setFromMatrixPosition(ctrl.left.matrixWorld).distanceTo(new THREE.Vector3().setFromMatrixPosition(grips.right.matrixWorld)) : 9;
    input.aimToggle = !!(vr.holdingGun && btn('left', 1) && lp < 0.4);
    for (const h of ['left', 'right']) prevBtn[h] = (pads[h]?.buttons || []).map((b) => b.pressed);
    // comfort vignette
    const moving = Math.hypot(input.move.x, input.move.y) > 0.1 || turn !== 0;
    vig.material.opacity += ((settings.vrVignette !== false && moving ? 0.75 : 0) - vig.material.opacity) * Math.min(1, dt * 8);
  };
  // after player.update: keep the rig on the player, put the aim object on the right controller
  vr.postUpdate = () => {
    if (!vr.active) return;
    rig.position.set(player.pos.x - head.x, rigY(), player.pos.z - head.z); rig.rotation.set(0, vr.yaw, 0); rig.updateMatrixWorld(true);
    const r = vr.aimRay(); aimObj.position.copy(r.o); aimObj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), r.d); aimObj.updateMatrixWorld(true);
  };
  return vr;
}
