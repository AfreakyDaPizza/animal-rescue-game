// 🔫 First-person view model (hands + held item) and gun logic: fire, ADS, recoil, muzzle flash,
// reload with magazine drop, casings, shotgun shell-by-shell, sniper bolt, revolver cylinder.
// Bullets only hit MONSTERS (animals are skipped) and stop on blocks.
import * as THREE from 'three';
import { buildGunModel, opticAim, gunHasSlot } from './gunModels.js';
import { buildAttachment, extendMag } from './attachmentModels.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHeldItem } from './character.js';
import { GUNS, HEADSHOT_MULT, BURST_SHOTS, ATTACHMENTS } from './data/balance.js';

// 🔧 a gun's stats with its attachments fitted (stack.att = { optic, muzzle, side, under, mag, stock })
export function gunStats(gunId, att) {
  const G = { ...GUNS[gunId], noise: 1 };
  if (G.quiet) { G.noise = 0.3; G.suppressed = true; } // built-in suppressor
  for (const aid of Object.values(att || {})) {
    const A = ATTACHMENTS[aid];
    if (!A) continue;
    if (!gunHasSlot(gunId, A.slot)) continue; // v19: a part this gun has no mount for does nothing (e.g. the Sentinel DMR has its own scope and no optic rail)
    if (A.slot === 'optic') { // v19: the zoom follows the optic you fitted (a red dot on a scoped gun doesn't keep the 3× zoom)
      G.optic = aid;
      if (G.scope && !A.scope) { G.scope = false; G.zoom = A.zoom || 1; } else if (A.zoom) G.zoom = Math.max(G.zoom || 1, A.zoom);
      if (A.scope) G.scope = true;
    } else if (A.zoom) G.zoom = Math.max(G.zoom, A.zoom);
    if (A.spread) G.spread *= A.spread;
    if (A.recoil) G.recoil *= A.recoil;
    if (A.mag) G.mag = Math.round(G.mag * A.mag);
    if (A.noise) G.noise *= A.noise;
    if (A.dmg) G.dmg *= A.dmg;
    if (A.hipSpread) G.hipSpread = A.hipSpread;
    if (aid === 'suppressor') G.suppressed = true; // (other muzzle parts don't make it quiet)
    // 🆕 v13 attachment stats
    if (A.reload) G.reload *= A.reload;
    if (A.range) G.range *= A.range;
    if (A.adsSpeed) G.adsSpeed = (G.adsSpeed || 1) * A.adsSpeed;
    if (A.moveMul) G.moveMul = (G.moveMul || 1) * A.moveMul;
    if (A.crouchRecoil) { G.crouchRecoil = A.crouchRecoil; G.crouchSpread = A.crouchSpread || 1; }
    if (A.thermal) G.thermal = true;
    if (A.light) G.light = true;
    if (A.noFlash) G.noFlash = true;
    if (A.incendiary) G.incendiary = true;
  }
  return G;
}
// which attachment slots a gun model can take
// guns that load one round at a time, and guns you cycle by hand after each shot
const perRound = (id) => !!GUNS[id]?.perRound;
const actionKind = (id) => GUNS[id]?.action || null; // 'pump' | 'bolt' | 'lever'
export function gunSlots(model) {
  const s = [];
  for (const k of ['optic', 'muzzle', 'side', 'under', 'stock']) if (model?.mounts?.[k]) s.push(k);
  if (model?.mag) s.push('mag');
  return s;
}
import { ITEMS } from './data/items.js';
import { audio } from './audio.js';

const gunCache = {};
const WHITE = new THREE.Color(0xffffff);
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

export function createViewmodel(renderer, mainCamera, jacketColor) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  // 💡 the held item has its OWN studio lights (key, fill, rim) so guns keep their detail at night / in fog / on a Blood Moon.
  // Only a slight tint comes from the world light.
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.9);
  const dir = new THREE.DirectionalLight(0xfff4e6, 1.7); // key
  dir.position.set(-1, 2, 1.2);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.55);
  fill.position.set(1.5, 0.3, 0.8);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(0.5, 1, -2);
  const flashL = new THREE.PointLight(0xffb050, 0, 3, 2);
  scene.add(hemi, dir, fill, rim, flashL);
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; // small studio reflection map
    pm.dispose();
  } catch (e) { /* no env map, still fine */ }
  const root = new THREE.Group(); // sway / bob / recoil
  scene.add(root);
  const holder = new THREE.Group(); // positions held item
  root.add(holder);
  const offHolder = new THREE.Group(); // ✋ off-hand item (left)
  root.add(offHolder);

  // arms
  const sleeve = new THREE.MeshLambertMaterial({ color: new THREE.Color(jacketColor).multiplyScalar(0.45) }); // v20: softer (was a flat bright green)
  const skin = new THREE.MeshLambertMaterial({ color: 0xe8b48a });
  const glove = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
  const mkArm = () => {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.34), sleeve);
    s.position.z = 0.17;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.07, 0.09), glove);
    h.position.z = -0.02;
    g.add(s, h);
    return g;
  };
  const armR = mkArm(), armL = mkArm();
  root.add(armR, armL);

  // muzzle flash: star sprite
  const flashTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    x.fillStyle = g;
    x.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 12 : 31; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.visible = false;
  const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
  flash2.rotation.y = Math.PI / 2;
  flash2.visible = false;

  // flying casings + dropped mags (in viewmodel space, short-lived)
  const casingGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 6);
  const casingMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.3 });
  const shellCasingMat = new THREE.MeshStandardMaterial({ color: 0xb3262a, metalness: 0.2, roughness: 0.5 });
  const debris = [];

  const vm = {
    scene, cam, root, holder, model: null, gun: null, kind: 'hand', id: null,
    ads: 0, kick: 0, kickRot: 0, swingT: 0, bobT: 0, reloadT: 0, reloadDur: 0, reloadKind: null, actionT: 0, slideT: 0, equipT: 0,
    swayX: 0, swayY: 0, visible: true,
    setHeld(stack) {
      const id = stack?.id || null;
      const ak = id + JSON.stringify(stack?.att || {});
      if (ak === vm.attKey) return;
      vm.attKey = ak;
      vm.id = id;
      if (vm.model) holder.remove(vm.model.group || vm.model);
      vm.model = null; vm.gun = null;
      vm.reloadT = 0; vm.reloadKind = null; vm.equipT = 0.3;
      const it = id && ITEMS[id];
      if (it?.gun) {
        // build each gun once and keep it (they have hundreds of parts)
        let m = gunCache[it.gun];
        if (!m) {
          m = gunCache[it.gun] = buildGunModel(it.gun);
          m.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
          m.homeMag = m.mag ? m.mag.position.clone() : null;
          m.homeSlide = m.slide ? m.slide.position.clone() : null;
          m.homePump = m.pump ? m.pump.position.clone() : null;
          m.homeBolt = m.bolt ? { p: m.bolt.position.clone(), r: m.bolt.rotation.z } : null;
          m.homeCyl = m.cylinder ? m.cylinder.rotation.z : 0;
          m.homeHammer = m.hammer ? m.hammer.rotation.x : 0;
          m.homeBreak = m.breakAction ? m.breakAction.rotation.x : 0;
        }
        if (m.mag && m.homeMag) { m.mag.position.copy(m.homeMag); m.mag.visible = true; }
        holder.add(m.group);
        vm.model = m; vm.gun = it.gun; vm.kind = 'gun';
        m.muzzle.add(flash); m.muzzle.add(flash2);
        vm.fitAttachments(m, stack.att || {});
      } else if (it) {
        const mesh = buildHeldItem(id);
        const g = new THREE.Group();
        g.add(mesh);
        if (it.block && !it.tool) { mesh.rotation.set(0.3, 0.6, 0); }
        else { mesh.rotation.set(0, -Math.PI / 2 - 0.1, 0); mesh.position.set(0, 0.11, -0.03); mesh.scale.setScalar(0.62); }
        // where the hand should hold it: the bottom of the item (handle end), worked out from its size
        g.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(g);
        vm.handAt = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y + (bb.max.y - bb.min.y) * (it.block && !it.tool ? 0.3 : 0.12), (bb.min.z + bb.max.z) / 2 + 0.02);
        holder.add(g);
        vm.model = g; vm.kind = it.block ? 'block' : 'tool';
      } else { vm.kind = 'hand'; vm.handAt = new THREE.Vector3(0, 0, 0); }
    },
    swing() { vm.swingT = 0.28; },
    // ✋ the off-hand item, held low on the LEFT (a shield comes up when you block)
    offId: null, offModel: null, blocking: false, blockHit: 0,
    setOffhand(stack) {
      const id = stack?.id || null;
      if (id === vm.offId) return;
      vm.offId = id;
      if (vm.offModel) offHolder.remove(vm.offModel);
      vm.offModel = null;
      const it = id && ITEMS[id];
      if (!it || it.gun) return;
      const mesh = buildHeldItem(id);
      if (!mesh) return;
      const g = new THREE.Group();
      g.add(mesh);
      if (it.block && !it.tool) mesh.rotation.set(0.3, -0.6, 0);
      else { mesh.rotation.set(0, -Math.PI / 2 + 0.1, 0); mesh.position.set(0, 0.11, -0.03); mesh.scale.setScalar(it.shield ? 0.9 : 0.62); }
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(g);
      vm.offHandAt = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y + (bb.max.y - bb.min.y) * 0.15, (bb.min.z + bb.max.z) / 2 + 0.02);
      offHolder.add(g);
      vm.offModel = g;
    },
    // 🔧 show the fitted attachments on the 3D gun
    fitAttachments(m, att) {
      m._att ||= {};
      m.homeAim ||= m.aim.clone();
      for (const [slot, o] of Object.entries(m._att)) {
        if (att[slot] === o.id) continue;
        if (o.undo) o.undo(); else o.group.removeFromParent();
        delete m._att[slot];
      }
      for (const [slot, aid] of Object.entries(att)) {
        if (!aid || m._att[slot]) continue;
        if (slot === 'mag') {
          if (aid === 'extMag' || !m.mag) { m._att.mag = { id: aid, undo: extendMag(m) }; continue; }
          // drum / quick-draw mag: a model hung under the gun's magazine
          const a = buildAttachment(aid);
          a.group.traverse((o2) => { if (o2.isMesh) o2.frustumCulled = false; });
          m.mag.updateWorldMatrix(true, true); // v20 fix (kid's screenshot: a giant drum floating in the sky): fresh matrices first
          const bb = new THREE.Box3().setFromObject(m.mag);
          const replaces = aid === 'drumMag'; // v18 (kid: "magazines stack under each other"): a drum REPLACES the gun's own magazine
          const lp = m.mag.worldToLocal(new THREE.Vector3((bb.min.x + bb.max.x) / 2, replaces ? bb.max.y : bb.min.y, (bb.min.z + bb.max.z) / 2));
          const hidden = [];
          if (replaces) m.mag.children.forEach((c) => { if (c.visible) { c.visible = false; hidden.push(c); } });
          a.group.position.copy(lp);
          m.mag.add(a.group);
          a.group.userData.undoHide = () => hidden.forEach((c) => (c.visible = true));
          const undoExt = aid === 'quickMag' ? extendMag(m, 1.08) : () => {};
          m._att.mag = { id: aid, undo: () => { a.group.removeFromParent(); a.group.userData.undoHide?.(); undoExt(); } };
          continue;
        }
        const mount = m.mounts?.[slot];
        if (!mount) continue;
        const a = buildAttachment(aid);
        a.group.traverse((o2) => { if (o2.isMesh) o2.frustumCulled = false; });
        mount.add(a.group);
        m._att[slot] = { id: aid, group: a.group, beam: a.beam, lens: a.lens, dot: a.dot, hideAll: aid === 'acog' || aid === 'thermal' }; // v19: enclosed scopes vanish while aiming (the overlay ring takes over)
      }
      m.aim = att.optic && m._att.optic ? opticAim(m, att.optic) : m.homeAim.clone();
      vm.laser = m._att.side?.beam || null;
    },
    fireFx(gunId, noFlash) {
      const m = vm.model;
      if (!m) return;
      vm.noFlash = !!noFlash;
      const g = GUNS[gunId];
      vm.kick = Math.min(1.6, vm.kick + 0.35 + g.recoil * 0.08);
      vm.kickRot += g.recoil * 0.012;
      flash.visible = flash2.visible = !vm.noFlash;
      const sz = gunId === 'shotgun' || gunId === 'sniper' ? 0.28 : gunId === 'pistol' ? 0.12 : 0.18;
      flash.scale.setScalar(sz * (0.8 + Math.random() * 0.4));
      flash2.scale.set(sz * 1.6, sz * 0.8, 1);
      flash.material.rotation = Math.random() * 6;
      flash.position.set(0, 0, -sz * 0.4);
      flash2.position.set(0, 0, -sz * 0.6);
      vm.flashT = 0.045;
      flashL.intensity = 4;
      m.muzzle.getWorldPosition(flashL.position);
      vm.slideT = 0.09;
      if (m.hammer) vm.hammerT = 0.15;
      if (m.cylinder) m.cylinder.rotation.z += Math.PI / 3;
      // casing
      const spun = GUNS[gunId].spinUp && ((vm.shotN = (vm.shotN || 0) + 1) % 3 !== 0); // 🌀 v27 minigun: one casing every 3rd shot (it fires 25 a second)
      if (!['revolver', 'doubleBarrel', 'flareLauncher', 'revolverCarbine'].includes(gunId) && !actionKind(gunId) && !spun) vm.ejectCasing(casingMat);
    },
    ejectCasing(mat, big) {
      const m = vm.model;
      const c = new THREE.Mesh(casingGeo, mat);
      if (big) c.scale.set(2.5, 2.8, 2.5);
      m.eject.getWorldPosition(c.position);
      c.rotation.set(Math.random() * 3, 0, Math.PI / 2);
      scene.add(c);
      debris.push({ o: c, v: new THREE.Vector3(0.9 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.2), spin: 20, life: 0.7 });
      audio.play('casing');
    },
    dropMag() {
      const m = vm.model;
      if (!m?.mag) return;
      const c = m.mag.clone(true);
      m.mag.getWorldPosition(c.position);
      m.mag.getWorldQuaternion(c.quaternion);
      c.scale.copy(m.mag.getWorldScale(tmpV));
      scene.add(c);
      debris.push({ o: c, v: new THREE.Vector3(0.05, -0.4, 0.1), spin: 3, life: 0.9 });
      audio.play('magDrop');
    },
    update(dt, s) {
      // s: { moving, sprint, adsWanted, lookDX, lookDY, onGround, thirdPerson }
      const target = s.adsWanted && vm.kind === 'gun' && !vm.reloadKind ? 1 : 0;
      vm.ads += (target - vm.ads) * Math.min(1, dt * 14 * (vm.adsSpeed || 1));
      const op = vm.model?._att?.optic; if (op) { const show = vm.ads < 0.85; if (op.lens) op.lens.visible = show; if (op.dot) op.dot.visible = show; if (op.hideAll && op.group) op.group.visible = show; } // v18: the clean overlay reticle takes over
      vm.kick += (0 - vm.kick) * Math.min(1, dt * 12);
      vm.kickRot += (0 - vm.kickRot) * Math.min(1, dt * 10);
      vm.swayX += (-s.lookDX * 0.0006 * (1 - vm.ads * 0.8) - vm.swayX) * Math.min(1, dt * 8);
      vm.swayY += (s.lookDY * 0.0006 * (1 - vm.ads * 0.8) - vm.swayY) * Math.min(1, dt * 8);
      if (s.moving && s.onGround) vm.bobT += dt * (s.sprint ? 13 : 9);
      const bobA = (s.moving && s.onGround ? 1 : 0) * (1 - vm.ads * 0.9);
      vm.equipT = Math.max(0, vm.equipT - dt);
      root.visible = !s.thirdPerson && vm.visible;

      // positions
      let hip, adsPos = null;
      const m = vm.model;
      if (vm.kind === 'gun') {
        const len = m.length || 0.3;
        const long = len > 0.4;
        hip = long ? new THREE.Vector3(0.17, -0.19, -0.5 - len * 0.25) : new THREE.Vector3(0.13, -0.13, -0.34);
        const eye = vm.gun === 'sniper' ? -0.16 : vm.gun === 'pistol' || vm.gun === 'revolver' ? -0.3 : -0.27;
        adsPos = new THREE.Vector3(-m.aim.x, -m.aim.y, eye - m.aim.z);
      } else if (vm.kind === 'block') hip = new THREE.Vector3(0.28, -0.3, -0.5);
      else hip = new THREE.Vector3(0.3, -0.3, -0.55);
      const pos = adsPos ? hip.clone().lerp(adsPos, vm.ads) : hip;
      pos.x += Math.sin(vm.bobT) * 0.012 * bobA + vm.swayX;
      pos.y += Math.abs(Math.cos(vm.bobT)) * 0.012 * bobA + vm.swayY - vm.equipT * 0.6;
      pos.z += vm.kick * 0.045 * (1 - vm.ads * 0.5);
      if (s.sprint && s.moving && vm.kind === 'gun' && !vm.ads) { pos.x -= 0.03; pos.y -= 0.03; }
      holder.position.copy(pos);
      holder.rotation.set(vm.kickRot * (1 - vm.ads * 0.6) + vm.kick * 0.04, (s.sprint && s.moving && vm.kind === 'gun' ? 0.5 : 0) * (1 - vm.ads), 0);
      // tool swing
      if (vm.swingT > 0) {
        vm.swingT -= dt;
        const k = Math.sin((1 - vm.swingT / 0.28) * Math.PI);
        holder.rotation.x -= k * 0.9;
        holder.rotation.z += k * 0.3;
        holder.position.z -= k * 0.08;
      }
      if (vm.kind === 'tool' || vm.kind === 'block' || vm.kind === 'hand') holder.rotation.y += 0.15;
      // ✋ off-hand: low on the left; a raised shield comes to the middle; hidden while aiming a gun
      if (vm.offModel) {
        const up = vm.blocking ? 1 : 0;
        vm.offUp = (vm.offUp || 0) + (up - (vm.offUp || 0)) * Math.min(1, dt * 12);
        const shake = vm.blockHit > 0 ? (vm.blockHit -= dt, Math.sin(performance.now() * 0.08) * 0.01) : 0;
        offHolder.visible = vm.ads < 0.5 && !vm.inspect;
        offHolder.position.set(-0.3 + vm.offUp * 0.18 + Math.sin(vm.bobT) * 0.01 * bobA + shake, -0.3 + vm.offUp * 0.12 + Math.abs(Math.cos(vm.bobT)) * 0.01 * bobA, -0.5 + vm.offUp * 0.08);
        offHolder.rotation.set(vm.offUp * 0.2, vm.offUp * -0.5 + 0.15, 0);
      }
      // 🍖 eating: the food comes up to your mouth and wobbles
      if (vm.eatT > 0) { vm.eatT -= dt; holder.position.x -= 0.18; holder.position.y += 0.12 + Math.sin(performance.now() * 0.03) * 0.02; holder.position.z += 0.1; holder.rotation.x += 0.5; }

      // 🔍 inspect view (Z): the gun floats in the middle and turns with the mouse
      if (vm.inspect && vm.kind === 'gun') {
        holder.position.set(0, 0, -0.55 - (m.length || 0.4) * 0.35);
        holder.rotation.set(vm.inspectPitch || 0.15, (vm.inspectYaw ?? 1.2), 0);
      }
      if (vm.laser) vm.laser.visible = vm.ads < 0.5 && !vm.inspect;
      // reload animations
      if (m && vm.kind === 'gun') vm.animateGun(dt, m);

      // flash
      if (vm.flashT > 0) { vm.flashT -= dt; if (vm.flashT <= 0) { flash.visible = flash2.visible = false; flashL.intensity = 0; } }

      // arms follow
      root.updateMatrixWorld(true);
      if (vm.kind === 'gun') {
        if (armR.parent !== root) root.add(armR);
        if (armL.parent !== root) root.add(armL);
        offHolder.visible = false; // a gun needs both hands (the off-hand item still works, e.g. a torch still lights you)
        armR.visible = armL.visible = !vm.inspect;
        const gp = holder.localToWorld(tmpV.set(0, -0.035, 0.03));
        armR.position.copy(gp);
        armR.lookAt(gp.x + 0.25, gp.y - 0.35, gp.z + 0.6);
        const fz = vm.gun === 'pistol' || vm.gun === 'revolver' ? 0.0 : -(m.length || 0.5) * 0.42;
        const supportOff = vm.reloadKind && vm.reloadT < vm.reloadDur * 0.6 && m.mag ? m.mag.position.clone().add(new THREE.Vector3(0, -0.06, 0)) : m.support ? m.support.clone() : new THREE.Vector3(vm.gun === 'pistol' || vm.gun === 'revolver' ? -0.012 : 0, -0.03, fz);
        if (m.pump && vm.pumpOff) supportOff.z += vm.pumpOff;
        const lp = holder.localToWorld(tmpV2.copy(supportOff));
        armL.position.copy(lp);
        armL.lookAt(lp.x - 0.25, lp.y - 0.35, lp.z + 0.55);
      } else {
        // v13 fix ("hand animation broken"): the arm is part of the held item now, so the hand really holds the
        // pickaxe / block / food through swinging, eating and equipping (before, they drifted apart)
        if (armR.parent !== holder) holder.add(armR);
        armR.visible = true;
        const ha = vm.handAt || tmpV.set(0, 0, 0);
        armR.position.set(ha.x + 0.005, ha.y - 0.03, ha.z + 0.04);
        armR.rotation.set(0.35, 0, 0);
        if (vm.offModel && offHolder.visible) {
          if (armL.parent !== offHolder) offHolder.add(armL);
          armL.visible = true;
          const oh = vm.offHandAt || tmpV.set(0, 0, 0);
          armL.position.set(oh.x - 0.005, oh.y - 0.03, oh.z + 0.04);
          armL.rotation.set(0.35, 0, 0);
        } else armL.visible = false;
      }

      // debris
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life -= dt;
        d.v.y -= 4 * dt;
        d.o.position.addScaledVector(d.v, dt);
        d.o.rotation.x += d.spin * dt;
        if (d.life <= 0) { scene.remove(d.o); debris.splice(i, 1); }
      }
    },
    animateGun(dt, m) {
      // slide / bolt kick on fire
      if (vm.slideT > 0) vm.slideT -= dt;
      const sk = Math.max(0, vm.slideT / 0.09);
      if (m.barrels) { vm.barrelA = (vm.barrelA || 0) + (vm.spin || 0) * dt * 42; m.barrels.rotation.z = vm.barrelA; } // 🌀 v27 spinning barrels
      if (m.slide && m.homeSlide) m.slide.position.z = m.homeSlide.z + sk * (vm.gun === 'pistol' ? 0.035 : 0.05);
      if (m.hammer) { if (vm.hammerT > 0) vm.hammerT -= dt; m.hammer.rotation.x = m.homeHammer + (vm.hammerT > 0 ? 0 : 0); }
      // action (pump / bolt) after a shot
      if (vm.actionT > 0) {
        vm.actionT -= dt;
        const k = Math.sin((1 - vm.actionT / vm.actionDur) * Math.PI);
        if (m.pump && m.homePump) { m.pump.position.z = m.homePump.z + k * 0.09; vm.pumpOff = k * 0.09; }
        if (m.lever) { m.homeLever ??= m.lever.rotation.x; m.lever.rotation.x = m.homeLever + k * 0.9; }
        if (m.bolt && m.homeBolt) { m.bolt.rotation.z = m.homeBolt.r + Math.min(1, k * 2) * 1.1; m.bolt.position.z = m.homeBolt.p.z + Math.max(0, k * 2 - 1) * 0.09; }
        holder.rotation.z += k * 0.12;
        if (vm.actionT <= 0) { if (m.lever && m.homeLever !== undefined) m.lever.rotation.x = m.homeLever; vm.pumpOff = 0; if (m.pump) m.pump.position.copy(m.homePump); if (m.bolt) { m.bolt.position.copy(m.homeBolt.p); m.bolt.rotation.z = m.homeBolt.r; } }
      }
      if (!vm.reloadKind) { if (m.mag && m.homeMag) m.mag.position.copy(m.homeMag); return; }
      vm.reloadT += dt;
      const t = vm.reloadT / vm.reloadDur;
      holder.rotation.z += Math.sin(Math.min(1, t) * Math.PI) * 0.35;
      holder.rotation.x += Math.sin(Math.min(1, t) * Math.PI) * 0.18;
      if (vm.reloadKind === 'mag') {
        if (t < 0.2) m.mag.position.y = m.homeMag.y - (t / 0.2) * 0.04;
        else if (t < 0.32) { if (!vm.dropped) { vm.dropped = true; audio.play('magOut'); vm.dropMag(); } m.mag.visible = false; }
        else if (t < 0.7) { m.mag.visible = true; m.mag.position.y = m.homeMag.y - 0.22 * (1 - (t - 0.32) / 0.38); }
        else { if (!vm.inserted) { vm.inserted = true; audio.play('magIn'); } m.mag.position.y = m.homeMag.y; }
        if (t > 0.82 && !vm.racked) { vm.racked = true; audio.play('rack'); vm.slideT = 0.15; }
      } else if (vm.reloadKind === 'cylinder') {
        m.cylinder.position.x = (m.homeCylX ??= m.cylinder.position.x) - Math.sin(Math.min(1, t) * Math.PI) * 0.03;
        if (t > 0.25 && !vm.dropped) { vm.dropped = true; for (let i = 0; i < 3; i++) vm.ejectCasing(casingMat); audio.play('magOut'); }
        if (t > 0.7 && !vm.inserted) { vm.inserted = true; audio.play('magIn'); }
      } else if (vm.reloadKind === 'break' && m.breakAction) {
        // break-action: tip the barrels open, shells pop out, new ones go in, snap shut
        const open = t < 0.25 ? t / 0.25 : t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.15);
        m.breakAction.rotation.x = (m.homeBreak ?? 0) + open * 0.75;
        if (t > 0.3 && !vm.dropped) { vm.dropped = true; (m.shells || []).forEach((s) => (s.visible = false)); for (let i = 0; i < (m.shells || [1]).length; i++) vm.ejectCasing(vm.shellMat || (vm.shellMat = new THREE.MeshStandardMaterial({ color: 0xb3262a })), true); audio.play('magOut'); }
        if (t > 0.6 && !vm.inserted) { vm.inserted = true; (m.shells || []).forEach((s) => (s.visible = true)); audio.play('shellIn'); }
        if (t > 0.92 && !vm.racked) { vm.racked = true; audio.play('rack'); }
      } else if (vm.reloadKind === 'shell' || vm.reloadKind === 'single') {
        const k = (vm.reloadT % vm.reloadDur) / vm.reloadDur;
        holder.position.y -= Math.sin(k * Math.PI) * 0.01;
      }
    },
    startReload(kind, dur) {
      vm.reloadKind = kind; vm.reloadDur = dur; vm.reloadT = 0;
      vm.dropped = vm.inserted = vm.racked = false;
      if (vm.model?.mag) vm.model.mag.visible = true;
    },
    endReload() {
      vm.reloadKind = null;
      const m = vm.model;
      if (m?.breakAction) { m.breakAction.rotation.x = m.homeBreak ?? 0; (m.shells || []).forEach((s) => (s.visible = true)); }
      if (m?.mag && m.homeMag) { m.mag.position.copy(m.homeMag); m.mag.visible = true; }
      if (m?.cylinder && m.homeCylX !== undefined) m.cylinder.position.x = m.homeCylX;
    },
    action(dur) { vm.actionT = vm.actionDur = dur; audio.play('rack'); },
    render(fov) {
      cam.fov = fov;
      cam.aspect = mainCamera.aspect;
      cam.updateProjectionMatrix();
      renderer.clearDepth();
      renderer.render(scene, cam);
    },
    setLight(amb, tint) {
      if (vm.oldLighting) { if (scene.environment) { vm._env = scene.environment; scene.environment = null; } hemi.intensity = 0.35 + amb * 0.75; dir.intensity = 0.3 + amb; fill.intensity = rim.intensity = 0; return; } // (only for the before/after picture)
      if (vm._env) { scene.environment = vm._env; vm._env = null; }
      hemi.intensity = 0.8 + amb * 0.2; dir.intensity = 1.5 + amb * 0.3; fill.intensity = 0.55; rim.intensity = 0.9;
      if (tint) hemi.color.copy(tint).lerp(WHITE, 0.85); // just a hint of the world colour (e.g. a red Blood Moon)
    },
    setJacket(c) { sleeve.color.set(c).multiplyScalar(0.7); },
  };
  return vm;
}

// ---------- gun logic ----------
export function createGunner(vm, camera) {
  const g = {
    cooldown: 0,
    reloading: false,
    reloadLeft: 0,
    burstHeld: false,
    spreadBloom: 0,
    // ctx: { stack, inv, input, mods, world, monsters, fx, onKill, onHit, adsWanted, recoilCam(pitch,yaw) }
    update(dt, ctx) {
      g.cooldown -= dt;
      g.spreadBloom = Math.max(0, g.spreadBloom - dt * 4);
      const st = ctx.stack;
      if (!st || !ITEMS[st.id]?.gun) { g.reloading = false; g.spin = vm.spin = 0; return; }
      const id = ITEMS[st.id].gun;
      const G = gunStats(id, st.att);
      vm.adsSpeed = G.adsSpeed || 1;
      if (st.loaded > G.mag) st.loaded = G.mag; // took the extended mag off
      const A = ctx.ammo || ctx.inv; // bag first, then nearby Ammo Boxes
      const reserve = A.count(G.ammo);
      const reloadMul = ctx.mods.reload || 1;
      // reload
      if (g.reloading) {
        g.reloadLeft -= dt;
        if (perRound(id)) {
          // one at a time
          if (g.reloadLeft <= 0) {
            if (st.loaded < G.mag && A.count(G.ammo) > 0) { A.remove(G.ammo, 1); st.loaded++; audio.play('shellIn'); }
            if (st.loaded >= G.mag || A.count(G.ammo) <= 0 || (ctx.input.mouse.left && st.loaded > 0)) { g.reloading = false; vm.endReload(); vm.action(actionKind(id) === 'pump' ? 0.35 : 0.5); }
            else g.reloadLeft = (G.reload / G.mag) * 1.6 * reloadMul;
          }
        } else if (g.reloadLeft <= 0) {
          const need = G.mag - st.loaded;
          const got = A.remove(G.ammo, need);
          st.loaded += got;
          g.reloading = false;
          vm.endReload();
          ctx.inv.changed();
        }
        return;
      }
      const K = ctx.keys || {};
      const wantReload = ctx.input.pressed(K.reload || 'KeyR') || (st.loaded <= 0 && ctx.input.mouse.left && reserve > 0 && g.cooldown <= 0);
      if (wantReload && st.loaded < G.mag && reserve > 0) {
        g.reloading = true;
        if (g.spin > 0) { g.spin = vm.spin = 0; audio.play('spinDown'); }
        if (perRound(id)) { g.reloadLeft = 0.35 * reloadMul; vm.startReload('shell', (G.reload / G.mag) * 1.6 * reloadMul); }
        else { g.reloadLeft = G.reload * reloadMul; vm.startReload(G.breakAction ? 'break' : id === 'revolver' || G.cylinderReload ? 'cylinder' : 'mag', G.reload * reloadMul); }
        return;
      }
      // fire modes (B or G): semi / burst / auto
      st.mode = st.mode || 0;
      const modes = G.modes || ['semi'];
      if ((ctx.input.pressed(K.fireMode || 'KeyB') || ctx.input.pressed('KeyG')) && modes.length > 1) {
        st.mode = (st.mode + 1) % modes.length;
        audio.play('mode');
        ctx.onMode?.(modes[st.mode]);
        ctx.inv.changed();
      }
      const mode = modes[st.mode % modes.length];
      const tap = ctx.input.pressed('Mouse0');
      let trigger;
      if (mode === 'auto') trigger = ctx.input.mouse.left;
      else if (mode === 'burst') { if (tap && !(g.burstLeft > 0)) g.burstLeft = BURST_SHOTS; trigger = g.burstLeft > 0; }
      else trigger = tap;
      // 🌀 v27 rotary guns: hold fire to spin the barrels up; they only fire once fully spun
      if (G.spinUp) {
        const want = ctx.input.mouse.left && st.loaded > 0 && vm.equipT <= 0.1;
        const was = g.spin || 0;
        g.spin = Math.max(0, Math.min(1, was + (want ? dt / G.spinUp : -dt / (G.spinUp * 0.7))));
        if (want && !g.spinSnd) { g.spinSnd = true; audio.play('spinUp', { dur: G.spinUp * (1 - was) }); }
        if (!want && g.spinSnd) { g.spinSnd = false; if (was > 0.3) audio.play('spinDown'); }
        vm.spin = g.spin;
        if (g.spin < 1) { if (st.loaded <= 0 && ctx.input.pressed('Mouse0')) audio.play('dry'); return; }
      } else g.spin = vm.spin = 0;
      if (!trigger || g.cooldown > 0 || vm.actionT > 0 || vm.equipT > 0.1) return;
      if (st.loaded <= 0) { if (ctx.input.pressed('Mouse0')) audio.play('dry'); g.cooldown = 0.25; g.burstLeft = 0; return; }
      st.loaded--;
      g.cooldown = 60 / G.rpm;
      if (mode === 'burst') { g.burstLeft--; g.cooldown = Math.min(g.cooldown, 0.07); if (g.burstLeft <= 0) g.cooldown = 0.28; }
      if (!G.spinUp || (g.shotN = (g.shotN || 0) + 1) % 2) audio.play(G.suppressed ? 'shootSup' : 'shoot', { gun: id });
      vm.fireFx(id, G.noFlash);
      if (actionKind(id)) setTimeout(() => { if (vm.gun === id) { vm.action(actionKind(id) === 'pump' ? 0.38 : 0.6); vm.ejectCasing(actionKind(id) === 'pump' ? vm.shellMat || (vm.shellMat = new THREE.MeshStandardMaterial({ color: 0xb3262a })) : undefined, true); } }, 150);
      ctx.inv.changed();
      // recoil on camera
      const ads = vm.ads;
      const crouchK = ctx.crouching && G.crouchRecoil ? G.crouchRecoil : 1; // 🦵 bipod: much steadier when crouching
      ctx.recoilCam(G.recoil * crouchK * 0.006 * (1 - ads * 0.4), (Math.random() - 0.5) * G.recoil * crouchK * 0.004);
      // bullets
      const AIM = g.aim || camera; // 🥽 v23: in VR bullets come from the right controller
      const Aq = AIM.getWorldQuaternion(new THREE.Quaternion());
      const origin = AIM.getWorldPosition(new THREE.Vector3());
      const fwd = AIM.getWorldDirection(new THREE.Vector3()); if (g.aim) fwd.negate(); // an Object3D looks down +z, a camera down -z
      const muzzleW = vm.model.muzzle.getWorldPosition(new THREE.Vector3());
      // muzzle in viewmodel space -> approximate world point a bit in front of camera
      const tracerStart = origin.clone().addScaledVector(fwd, 0.6).add(new THREE.Vector3(0, -0.12, 0).applyQuaternion(Aq).multiplyScalar(1 - ads));
      if (!G.noFlash) ctx.fx.flash(origin.clone().addScaledVector(fwd, 1), id === 'sniper' || id === 'shotgun' ? 9 : 5);
      void muzzleW;
      ctx.onShot?.(id, G.noise);
      if (G.flare) { ctx.onFlare(origin, fwd); return; }
      const spreadDeg = (G.spread + g.spreadBloom) * (ctx.crouching && G.crouchSpread ? G.crouchSpread : 1) * (1 - ads * 0.75) * (ads < 0.5 ? 0.7 : 1) * (ctx.moving ? 1.3 : 1) * (ads < 0.5 && G.hipSpread ? G.hipSpread : 1);
      g.spreadBloom = Math.min(4, g.spreadBloom + G.recoil * 0.25);
      const dmg = G.dmg * (ctx.mods.gunDmg || 1);
      for (let p = 0; p < G.pellets; p++) {
        const dir = fwd.clone();
        const sr = THREE.MathUtils.degToRad(spreadDeg) * Math.sqrt(Math.random());
        const sa = Math.random() * Math.PI * 2;
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(Aq);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(Aq);
        dir.addScaledVector(right, Math.cos(sa) * Math.tan(sr)).addScaledVector(up, Math.sin(sa) * Math.tan(sr)).normalize();
        const blockHit = ctx.world.raycast(origin, dir, G.range, true);
        const maxD = blockHit ? blockHit.dist : G.range;
        const mh = ctx.monsters.rayHit(origin, dir, maxD);
        let end;
        if (mh) {
          end = origin.clone().addScaledVector(dir, mh.dist);
          const head = mh.headshot ? HEADSHOT_MULT : 1;
          ctx.onHit(mh.monster, dmg * head, end, mh.headshot);
        } else if (blockHit) {
          end = origin.clone().addScaledVector(dir, blockHit.dist);
          ctx.fx.sparks(end);
          if (p === 0) ctx.fx.dust(end, ['#8a8a8a', '#5a5a5a']);
        } else end = origin.clone().addScaledVector(dir, G.range);
        if (p < 3) ctx.fx.tracer(tracerStart, end);
      }
    },
    cancel() { if (g.reloading) { g.reloading = false; vm.endReload(); } g.spin = vm.spin = 0; g.spinSnd = false; },
  };
  return g;
}
void tmpQ;
