// 🛒✨ Gunner's Shop 大 3D 預覽（Issue #38，2026-12-10 小朋友：「make the shop ui better having a animated skin like thingy」）
// 揀／hover 一樣嘢 → 右邊轉盤上面見到佢郁：🤠 Ranger 皮膚（着住、企喺度唞氣 + 揮手）、🪧 地塊皮膚（迷你地塊）、
// 📜 Boss 皮膚（Boss 戴住 outlaw 帽 + WANTED 海報）、🧪 寵物／蛋、🔨 Gear、⚡💾💗🍭（自己砌嘅 3D 小物）。
//
// ⚠️ 唔開新 WebGL context（Issue #30：手機會當機）：借遊戲本身個 renderer 畫落 render target → 讀返 pixel → 放落一張 2D canvas
//   （同 src/thumbRenderer.js 一樣嘅做法），每秒最多 30 格（手機 20 格）。閂舖就 dispose 晒（render target、模型 geometry、自己嘅物料）。
//
// const pv = createShopPreview({ renderer, mobile })
//   pv.mount(canvas)          // 面板入面嗰張 <canvas>
//   pv.show(item)             // GUNNER_SHOP 嘅一樣嘢，或者 { id: 'reward', kind: 'reward' }（🎯 Bounty 大獎：3 隻 Experiment 輪住出）
//   pv.celebrate()            // 買咗：跳 + 轉圈
//   pv.drag(dx)               // 用手轉
//   pv.start() / pv.stop()    // 開／停每格畫
//   pv.dispose()

import * as THREE from 'three';
import { buildAvatar, applyRangerSkin } from '../../thirdPerson.js';
import { RANGER_SKINS } from '../../skins.js';
import { buildBossRig, animateRig } from '../../bosses.js';
import { setBossBounty, animateBounty, GUNNER_PLOT_SKINS, BOUNTY_MODELS } from './rewardModels.js';
import { floorCanvas, R as PLOT_R } from '../../plotSkinKit.js';
import { buildShardModel } from '../../gearArt.js';
import { buildRoyalChest } from '../../winterPets.js';
import { BOUNTY_EXPERIMENTS } from '../../data/gunnerShop.js';

const PI = Math.PI;
// 線性 → sRGB（render target 出嚟係線性顏色）
const LUT = new Uint8ClampedArray(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  LUT[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
}

// ---------- ⚡💾💗🍭 自己砌嘅 3D 小物 ----------
const glowM = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.3, ...o });
function coreToken() {
  const g = new THREE.Group();
  const ring = std(0x3a3f4a, { metalness: 0.8, roughness: 0.3 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 20), glowM(1.0, 0.55, 0.12));
  core.rotation.x = PI / 2;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.11, 8, 24), ring);
  const bolt = new THREE.Mesh(new THREE.ExtrudeGeometry(boltShape(), { depth: 0.08, bevelEnabled: false }), glowM(1.0, 0.95, 0.6));
  bolt.position.set(0, 0, 0.18);
  const bolt2 = bolt.clone();
  bolt2.rotation.y = PI;
  bolt2.position.z = -0.18;
  const top = new THREE.Group();
  top.add(core, frame, bolt, bolt2);
  top.position.y = 1.1;
  g.add(top);
  // 細 core 圍住轉
  const orb = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), glowM(1.0, 0.6, 0.15));
    const a = (i / 5) * PI * 2;
    m.position.set(Math.cos(a) * 1.2, 1.1 + Math.sin(a * 2) * 0.2, Math.sin(a) * 1.2);
    m.rotation.set(PI / 2, 0, a);
    orb.add(m);
  }
  g.add(orb);
  g.userData.animate = (t) => {
    top.rotation.y = t * 1.4;
    top.position.y = 1.1 + Math.sin(t * 2) * 0.08;
    orb.rotation.y = -t * 0.8;
  };
  return g;
}
function boltShape() {
  const s = new THREE.Shape();
  s.moveTo(0.06, 0.42); s.lineTo(-0.2, -0.04); s.lineTo(-0.02, -0.04); s.lineTo(-0.1, -0.42); s.lineTo(0.2, 0.06); s.lineTo(0.02, 0.06); s.lineTo(0.06, 0.42);
  return s;
}
function chipToken() {
  const g = new THREE.Group();
  const stack = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.7), std(0x1b5e20, { roughness: 0.5 })));
    const lines = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.5), glowM(0.25, 1.0, 0.45));
    lines.position.y = 0.06;
    c.add(lines);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.3), std(0x212121, { metalness: 0.6 }));
    chip.position.y = 0.1;
    c.add(chip);
    for (let k = -3; k <= 3; k++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.12), std(0xffc107, { metalness: 0.9, roughness: 0.25 }));
      pin.position.set(k * 0.13, 0, 0.38);
      c.add(pin);
    }
    c.position.set((i - 1) * 0.08, 0.6 + i * 0.32, 0);
    c.rotation.y = i * 0.5;
    stack.add(c);
  }
  g.add(stack);
  g.userData.animate = (t) => {
    stack.children.forEach((c, i) => {
      c.position.y = 0.6 + i * 0.32 + Math.sin(t * 2.2 + i) * 0.05;
      c.rotation.y = i * 0.5 + t * (0.6 + i * 0.25);
    });
  };
  return g;
}
function heartToken() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.55);
  s.bezierCurveTo(-0.1, -0.4, -0.65, -0.05, -0.6, 0.25);
  s.bezierCurveTo(-0.55, 0.6, -0.12, 0.6, 0, 0.3);
  s.bezierCurveTo(0.12, 0.6, 0.55, 0.6, 0.6, 0.25);
  s.bezierCurveTo(0.65, -0.05, 0.1, -0.4, 0, -0.55);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 10 });
  geo.center();
  const heart = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9, emissive: 0xff4081, emissiveIntensity: 0.6 }));
  const inner = new THREE.Mesh(geo, glowM(1.0, 0.35, 0.6));
  inner.scale.setScalar(0.55);
  const g = new THREE.Group();
  const h = new THREE.Group();
  h.add(heart, inner);
  h.position.y = 1.2;
  g.add(h);
  // 冰晶圍住
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), std(0xb3e5fc, { emissive: 0x4fc3f7, emissiveIntensity: 0.8 }));
    const a = (i / 6) * PI * 2;
    c.position.set(Math.cos(a) * 1.0, 1.2 + Math.sin(a * 3) * 0.25, Math.sin(a) * 1.0);
    c.scale.y = 1.8;
    g.add(c);
  }
  g.userData.animate = (t) => {
    const beat = 1 + Math.max(0, Math.sin(t * 5)) ** 6 * 0.15;
    h.scale.setScalar(beat);
    h.rotation.y = Math.sin(t * 0.9) * 0.6;
    h.position.y = 1.2 + Math.sin(t * 1.7) * 0.06;
  };
  return g;
}
function caneToken() {
  const g = new THREE.Group();
  const red = std(0xe53935, { roughness: 0.3, metalness: 0.05 });
  const white = std(0xffffff, { roughness: 0.3, metalness: 0.05 });
  const canes = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const c = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8), i % 2 ? white : red);
      seg.position.y = 0.08 + i * 0.16;
      c.add(seg);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 8, 12, PI), red);
    hook.position.set(-0.2, 1.48, 0);
    c.add(hook);
    const a = (k / 5) * PI * 2;
    c.position.set(Math.cos(a) * 0.22, 0.2, Math.sin(a) * 0.22);
    c.rotation.set(Math.sin(a) * 0.25, -a, Math.cos(a) * 0.25);
    canes.add(c);
  }
  // 袋
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.75, 12), std(0x6d4c41, { roughness: 0.95, metalness: 0 }));
  bag.position.y = 0.38;
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 16), std(0xffc107));
  tie.rotation.x = PI / 2;
  tie.position.y = 0.72;
  g.add(bag, tie, canes);
  canes.position.y = 0.35;
  g.userData.animate = (t) => {
    canes.rotation.y = Math.sin(t * 1.2) * 0.3;
  };
  return g;
}

// ---------- 每樣嘢嘅模型 ----------
function buildFor(item, t0) {
  if (typeof item.build === 'function') return item.build(t0); // 🤿 Rud's Dive Shop 都用呢個轉盤（item = { id, build }）
  if (item.kind === 'ranger') {
    const skin = RANGER_SKINS.find((s) => s.id === item.skin) || RANGER_SKINS[0];
    const av = buildAvatar();
    applyRangerSkin({ avatar: av }, skin);
    const g = new THREE.Group();
    g.add(av.g);
    g.userData.animate = (t) => {
      // 唞氣 + 隻手擺吓 + 每 4 秒揮一次手
      av.outfit?.animate(t, null, 2);
      const wave = Math.max(0, Math.sin(((t % 4) / 4) * PI * 2 - 1.2));
      av.arms[0].rotation.set(Math.sin(t * 1.6) * 0.06, 0, -0.1 - Math.sin(t * 1.6) * 0.03);
      av.arms[1].rotation.set(-wave * 2.6 + Math.sin(t * 1.6 + 1) * 0.05, 0, 0.12 + wave * 0.5 + Math.sin(t * 10) * 0.25 * wave);
      av.head.rotation.set(Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.6) * 0.25, 0);
      av.g.position.y = Math.sin(t * 2) * 0.015;
    };
    g.userData.fit = 'tall';
    return g;
  }
  if (item.kind === 'bossSkin') {
    const rig = buildBossRig(0);
    const group = new THREE.Group();
    group.add(rig.g);
    const b = { rig, group, info: { name: 'Lumberjack', speed: 1 }, runPhase: 0 };
    group.userData.fitTarget = rig.g; // 量大細唔計頭頂嗰張浮住嘅海報
    try { setBossBounty(b, true); } catch { /* 冇頭都照顯示 */ }
    group.userData.animate = (t, dt) => {
      animateRig(b, dt, t, 0);
      animateBounty(b, t);
    };
    group.userData.fit = 'tall';
    return group;
  }
  if (item.kind === 'plot') {
    const def = GUNNER_PLOT_SKINS[item.plot];
    const g = new THREE.Group();
    const built = def.build();
    g.add(built.root);
    const tex = new THREE.CanvasTexture(floorCanvas(256, def.floor, false, def.seed));
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(PLOT_R - 0.02, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    floor.position.y = 0.05;
    g.add(floor);
    g.userData.animate = (t) => built.anim?.(t);
    g.userData.fit = 'wide';
    return g;
  }
  if (item.kind === 'pet') {
    const build = BOUNTY_MODELS[item.pet];
    const g = new THREE.Group();
    const m = build();
    g.add(m);
    g.userData.animate = (t) => m.userData.animate?.(t, 0);
    g.userData.fit = 'tall';
    return g;
  }
  if (item.kind === 'gear') {
    let m = null;
    if (item.gear === 'royalChest') m = buildRoyalChest();
    else {
      try { m = buildShardModel(item.gear); } catch { m = null; }
    }
    if (m && !m.isObject3D && m.g?.isObject3D) m = m.g; // 有啲寶箱回傳 { g, lid, … }
    if (!m?.isObject3D) return null;
    const g = new THREE.Group();
    g.add(m);
    g.userData.animate = (t) => m.userData.animate?.(t);
    g.userData.fit = 'tall';
    g.userData.small = 0.85;
    return g;
  }
  const tok = item.kind === 'boost' ? (item.boost === 'core' ? coreToken() : chipToken()) : item.kind === 'iceyHeart' ? heartToken() : item.kind === 'canes' ? caneToken() : null;
  if (tok) { tok.userData.fit = 'tall'; tok.userData.small = 0.62; }
  return tok;
}

// ---------- 主體 ----------
export function createShopPreview({ renderer, mobile = () => false } = {}) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x22314f, 2.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fdcff, 1.9);
  rim.position.set(-4, 3, -5);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  // 轉盤：深藍冰石台 + 發光邊（稀有度顏色）（UI v2：同 Dimension HUD 一樣深藍）
  const stage = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x2a4170, roughness: 0.4, metalness: 0.35, emissive: 0x0b1630 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.74, 0.22, 40), plateMat);
  plate.position.y = -0.11;
  const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.2), toneMapped: false });
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.05, 6, 48), rimMat);
  rimRing.rotation.x = PI / 2;
  rimRing.position.y = 0.005;
  const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.2), transparent: true, opacity: 0.18, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.56, 40).rotateX(-PI / 2), discMat);
  disc.position.y = 0.012;
  stage.add(plate, rimRing, disc);
  scene.add(stage);
  const spin = new THREE.Group(); // 轉嘅（模型放入面）
  scene.add(spin);

  let canvas = null, ctx2 = null, rt = null, W = 0, H = 0, raf = 0, lastDraw = 0, t0 = performance.now();
  let current = null; // { item, obj }
  const cache = new Map();
  let yaw = 0.5, yawVel = 0, dragT = 0, hop = -1, rewardI = 0, rewardT = 0;
  let pixels = null, img = null;

  function size() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const k = Math.min(mobile() ? 1.25 : 1.5, window.devicePixelRatio || 1);
    const w = Math.max(64, Math.min(520, Math.round(r.width * k)));
    const h = Math.max(64, Math.min(520, Math.round(r.height * k)));
    if (w === W && h === H) return;
    W = w;
    H = h;
    canvas.width = W;
    canvas.height = H;
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(W, H, { samples: mobile() ? 0 : 4, type: THREE.UnsignedByteType });
    pixels = new Uint8Array(W * H * 4);
    img = ctx2.createImageData(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    aim();
  }

  function frame(obj) {
    // 量大細 → 縮放到啱轉盤 → 鏡頭對準
    obj.updateMatrixWorld(true);
    const target = obj.userData.fitTarget || obj;
    const box = new THREE.Box3().setFromObject(target);
    if (box.isEmpty()) return false;
    const s = box.getSize(new THREE.Vector3());
    const wide = obj.userData.fit === 'wide';
    const k = wide ? 3.3 / Math.max(s.x, s.z, 0.01) : Math.min(2.6 / Math.max(s.y, 0.01), 3.0 / Math.max(s.x, s.z, 0.01)) * (obj.userData.small || 1);
    obj.scale.multiplyScalar(k);
    obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(target);
    const c = b2.getCenter(new THREE.Vector3());
    obj.position.x -= c.x;
    obj.position.z -= c.z;
    obj.position.y -= b2.min.y - (obj.userData.small ? 0.25 : 0);
    obj.userData.h = b2.max.y - b2.min.y;
    return true;
  }

  function aim() {
    const o = current?.obj;
    const h = o?.userData.h || 2.2;
    const wide = o?.userData.fit === 'wide';
    // 近啲 = 模型大啲；不過要成個轉盤（闊 ~3.6）都入到鏡（窄長畫布時橫向 fov 好細）
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(0.3, camera.aspect || 1);
    const fitW = 1.95 / tanH + 0.9;
    const dist = Math.max(wide ? 7.2 : Math.max(4.9, h * 2.15 + 1.0), fitW);
    camera.position.set(0, wide ? 3.6 : h * 0.62 + 0.9, dist);
    camera.lookAt(0, wide ? 0.4 : h * 0.48, 0);
  }

  function setRarityColor(css) {
    const c = new THREE.Color(css || '#ffb300');
    rimMat.color.copy(c).multiplyScalar(2.2);
    discMat.color.copy(c);
  }

  function getObj(item) {
    const k = item.kind === 'reward' ? `reward:${BOUNTY_EXPERIMENTS[rewardI % BOUNTY_EXPERIMENTS.length]}` : item.id;
    if (cache.has(k)) return cache.get(k);
    let obj = null;
    try {
      obj = item.kind === 'reward' ? buildFor({ kind: 'pet', pet: BOUNTY_EXPERIMENTS[rewardI % BOUNTY_EXPERIMENTS.length] }) : buildFor(item);
    } catch (e) {
      console.warn('shop preview', item.id, e);
      obj = null;
    }
    if (obj) {
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      if (!frame(obj)) obj = null;
    }
    cache.set(k, obj);
    return obj;
  }

  function show(item, color) {
    if (color) setRarityColor(color);
    if (current && current.item === item && item.kind !== 'reward') return;
    if (current?.obj) spin.remove(current.obj);
    rewardT = 0;
    const obj = item ? getObj(item) : null;
    current = item ? { item, obj } : null;
    if (obj) spin.add(obj);
    hop = 0; // 新嘢彈出嚟
    aim();
  }

  function draw() {
    if (!canvas || !renderer) return;
    size();
    const now = performance.now();
    const t = (now - t0) / 1000;
    const dt = Math.min(0.1, (now - (lastDraw || now)) / 1000);
    lastDraw = now;
    // 🎯 大獎：3 隻 Experiment 輪住出
    if (current?.item.kind === 'reward') {
      rewardT += dt;
      if (rewardT > 3.2) {
        rewardI++;
        show(current.item);
      }
    }
    if (dragT > 0) dragT -= dt;
    else yawVel += (0.55 - yawVel) * Math.min(1, dt * 2);
    yaw += yawVel * dt;
    spin.rotation.y = yaw;
    let hy = 0, hs = 1;
    if (hop >= 0) {
      hop += dt;
      const k = Math.min(1, hop / 0.45);
      hs = 0.6 + 0.4 * (1 - (1 - k) ** 3) + Math.sin(k * PI) * 0.08;
      if (hop > 0.45) hop = -1;
    }
    if (current?.celebrate > 0) {
      current.celebrate -= dt;
      const k = 1 - current.celebrate / 1.1;
      hy = Math.sin(Math.min(1, k * 1.4) * PI) * 0.8;
      spin.rotation.y = yaw + (1 - (1 - Math.min(1, k * 1.2)) ** 2) * PI * 2;
    }
    spin.position.y = hy;
    spin.scale.setScalar(hs);
    disc.material.opacity = 0.14 + Math.sin(t * 3) * 0.05;
    current?.obj?.userData.animate?.(t, dt);
    // 畫：遊戲個 renderer → render target → 2D canvas
    const r = renderer;
    const prevTarget = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    const prevShadow = r.shadowMap.enabled;
    try {
      r.setRenderTarget(rt);
      r.setClearColor(0x000000, 0);
      r.autoClear = true;
      r.shadowMap.enabled = false;
      r.clear();
      r.render(scene, camera);
      r.readRenderTargetPixels(rt, 0, 0, W, H, pixels);
    } finally {
      r.setRenderTarget(prevTarget);
      r.setClearColor(prevClear, prevAlpha);
      r.autoClear = prevAuto;
      r.shadowMap.enabled = prevShadow;
    }
    const row = W * 4;
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const src = (H - 1 - y) * row;
      const dst = y * row;
      for (let x = 0; x < row; x += 4) {
        const a = pixels[src + x + 3];
        d[dst + x] = LUT[pixels[src + x]];
        d[dst + x + 1] = LUT[pixels[src + x + 1]];
        d[dst + x + 2] = LUT[pixels[src + x + 2]];
        d[dst + x + 3] = a;
      }
    }
    ctx2.putImageData(img, 0, 0);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    const gap = 1000 / (mobile() ? 20 : 30);
    if (now - (loop.last || 0) < gap) return;
    loop.last = now;
    if (!canvas?.isConnected || document.hidden) return;
    try { draw(); } catch (e) {
      // 呢樣嘢畫唔到：收埋佢，下一樣照畫（唔好成個轉盤停咗）
      console.warn('shop preview draw', e);
      if (current?.obj) { spin.remove(current.obj); current.obj = null; }
      if (++loop.fails > 20) stop();
    }
  }
  function start() {
    loop.fails = 0;
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function disposeObj(o) {
    o.traverse((m) => {
      if (m.geometry) m.geometry.dispose();
    });
  }
  return {
    mount(c) {
      canvas = c;
      ctx2 = canvas.getContext('2d');
      W = H = 0;
      size();
    },
    show,
    setColor: setRarityColor,
    celebrate() {
      if (current) current.celebrate = 1.1;
    },
    drag(dx) {
      yaw += dx * 0.012;
      yawVel = dx * 0.4;
      dragT = 0.6;
    },
    start,
    stop,
    dispose() {
      stop();
      for (const o of cache.values()) if (o) { o.removeFromParent(); disposeObj(o); }
      cache.clear();
      current = null;
      rt?.dispose();
      rt = null;
      pixels = img = null;
      W = H = 0;
      canvas = null;
    },
    destroy() {
      this.dispose();
      for (const m of [plate, rimRing, disc]) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
