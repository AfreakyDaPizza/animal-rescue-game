// 🏝️ 圓形 Hub：草地 + 草山邊、中間孵蛋場、地塊、翼店、彈床、🍔 重量餐廳、💾 存檔攤、💰 賣寵物攤、👕 皮膚店、Gunner
// 位置：角度 0 = 北（-z，雲喺嗰邊開始），順時針
import * as THREE from 'three';
import { box, cyl, mat, makeSign, mergeStatic, polar, rand } from './kit.js';
import { HUB_R, addPlatform, addSolid, solids } from './world.js';

export const SPAWN = { x: 0, z: 7, yaw: 0 }; // 唔好太近地塊拱門（鏡頭會撞埋）
export const PLOT_AT = { x: 0, z: 27, w: 24, d: 11 };
const at = (deg, r) => polar(deg, r);
export const SPOTS = {
  trampoline: at(-145, 33), // Issue #41（小朋友 2026-12-18）：彈床同重量餐廳擺喺地塊隔籬
  gunner: at(28, 19),
  wings: at(-90, 30),
  restaurant: at(145, 35),
  skins: at(-125, 31),
  sell: at(125, 31),
  save: at(55, 31),
};

// 可以撳 E 嘅地方：{ id, x, z, r, text }（main.js 揀最近嗰個顯示提示）
export const interactables = [];
const addInteract = (id, x, z, r, text) => interactables.push({ id, x, z, r, text });

// ---------------- 地面 ----------------
function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#6fbf4a';
  g.fillRect(0, 0, 1024, 1024);
  // 草：深淺斑點
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = ['#64b043', '#7ccb55', '#5aa23c', '#86d35e'][i % 4];
    g.fillRect(Math.random() * 1024, Math.random() * 1024, 6, 6);
  }
  const C = 512;
  const S = 1024 / (HUB_R * 2);
  // 石仔路：中間圓圈 + 去每個攤位
  g.lineCap = 'round';
  const path = (w, col) => {
    g.strokeStyle = col;
    g.lineWidth = w * S;
    g.beginPath();
    g.arc(C, C, 9 * S, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(C, C, 30 * S, 0, Math.PI * 2);
    g.stroke();
    for (const s of Object.values(SPOTS)) {
      g.beginPath();
      g.moveTo(C, C);
      g.lineTo(C + s.x * S, C + s.z * S);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(C, C);
    g.lineTo(C, C + PLOT_AT.z * S);
    g.stroke();
  };
  path(4.2, '#c9b38a');
  path(3.2, '#ddc9a0');
  for (let i = 0; i < 2500; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const p = g.getImageData(x, y, 1, 1).data;
    if (p[0] > 190) {
      g.fillStyle = Math.random() < 0.5 ? '#bfa678' : '#eadbb8';
      g.fillRect(x, y, 7, 5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 草山：一圈起伏嘅小山（Hub 邊）
function buildHills(scene) {
  const geo = new THREE.RingGeometry(HUB_R - 0.5, 140, 128, 14);
  const pos = geo.attributes.position;
  const colors = [];
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const k = Math.min(1, Math.max(0, (r - HUB_R) / 14));
    const wave = 0.6 + 0.4 * Math.sin(a * 7) * Math.sin(a * 3 + 1) + 0.25 * Math.sin(a * 17 + r * 0.2);
    const far = r > 100 ? Math.max(0, 1 - (r - 100) / 40) : 1;
    const h = k * k * (3 - 2 * k) * (6 + 9 * wave) * far;
    pos.setZ(i, h);
    col.setHSL(0.27 + 0.03 * Math.sin(a * 5), 0.55, 0.36 + h * 0.012 + Math.random() * 0.03);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  scene.add(m);
  // 山上嘅方塊樹 + 花
  const deco = new THREE.Group();
  const trunk = mat(0x6d4c41);
  const leaves = [mat(0x43a047), mat(0x2e7d32), mat(0x66bb6a)];
  const heightAt = (x, z) => {
    const r = Math.hypot(x, z);
    const a = Math.atan2(-z, x);
    const k = Math.min(1, Math.max(0, (r - HUB_R) / 14));
    const wave = 0.6 + 0.4 * Math.sin(a * 7) * Math.sin(a * 3 + 1) + 0.25 * Math.sin(a * 17 + r * 0.2);
    return k * k * (3 - 2 * k) * (6 + 9 * wave);
  };
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + rand(-0.03, 0.03);
    const r = rand(HUB_R + 6, HUB_R + 30);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = heightAt(x, z) - 0.3;
    const s = rand(0.8, 1.6);
    box(deco, 0.8 * s, 3 * s, 0.8 * s, trunk, x, y + 1.5 * s, z);
    box(deco, 3.4 * s, 2.6 * s, 3.4 * s, leaves[i % 3], x, y + 3.8 * s, z);
    box(deco, 2.2 * s, 1.6 * s, 2.2 * s, leaves[(i + 1) % 3], x, y + 5.6 * s, z);
  }
  // 🪵 Hub 圍欄（小朋友：「wheres the fences?」→ 高啲、白色尖頂木欄 + 兩條橫木，遠處都見到）
  const wood = mat(0xfff8e1);
  const woodDark = mat(0xbcaaa4);
  const N = 120;
  const FR = HUB_R - 0.6;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * FR;
    const z = Math.sin(a) * FR;
    box(deco, 0.32, 1.6, 0.22, wood, x, 0.8, z, { ry: -a });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.35, 4), wood);
    tip.position.set(x, 1.77, z);
    tip.rotation.y = -a + Math.PI / 4;
    deco.add(tip);
    const a2 = a + Math.PI / N;
    for (const h of [0.55, 1.2]) box(deco, 0.14, 0.16, ((2 * Math.PI) / N) * FR + 0.05, woodDark, Math.cos(a2) * (FR + 0.14), h, Math.sin(a2) * (FR + 0.14), { ry: -a2 });
  }
  // 花（貼住圍欄，莖 + 花）
  const petals = [mat(0xff80ab), mat(0xfff176), mat(0xffffff), mat(0xb388ff)];
  const stem = mat(0x388e3c);
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + rand(-0.02, 0.02);
    const r = HUB_R - rand(1.5, 3);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    box(deco, 0.06, 0.45, 0.06, stem, x, 0.22, z, { shadow: false });
    box(deco, 0.26, 0.12, 0.26, petals[i % 4], x, 0.48, z, { shadow: false, ry: i });
  }
  scene.add(mergeStatic(deco)); // （deco 喺變異活動 Giant 會跟草山一齊拉高）
  // 遠處地面
  const far = new THREE.Mesh(new THREE.CircleGeometry(600, 48), mat(0x5b9e3c, { rough: 1 }));
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.2;
  scene.add(far);
  return { hills: m, deco };
}

// ---------------- 攤位（共用款）----------------
// 木櫃枱 + 條紋帳篷 + 招牌；回傳 group（面向 Hub 中心）
function buildStall(scene, spot, { title, sub, stripe, sign = '#3e2723', edge = '#ffcc80', id, prompt }) {
  const g = new THREE.Group();
  const wood = mat(0x8d6e63);
  const dark = mat(0x5d4037);
  box(g, 5, 1.1, 1.4, wood, 0, 0.55, 0); // 櫃枱
  box(g, 5.2, 0.15, 1.6, dark, 0, 1.15, 0);
  for (const sx of [-2.4, 2.4]) {
    box(g, 0.25, 3.6, 0.25, dark, sx, 1.8, 0.6);
    box(g, 0.25, 3.6, 0.25, dark, sx, 1.8, -1.3);
  }
  box(g, 5.2, 2.6, 0.2, wood, 0, 1.3, -1.4); // 後面板
  // 條紋帳篷頂
  const a = mat(stripe);
  const b = mat(0xffffff);
  for (let i = 0; i < 8; i++) box(g, 0.66, 0.15, 2.6, i % 2 ? b : a, -2.31 + i * 0.66, 3.6, -0.35, { rx: 0.28 });
  for (let i = 0; i < 8; i++) box(g, 0.66, 0.45, 0.1, i % 2 ? b : a, -2.31 + i * 0.66, 3.05, 0.95);
  const s = makeSign([{ text: title, size: 66 }, { text: sub, size: 34, color: edge }], { w: 4.6, h: 1.4, bg: sign, border: edge });
  s.position.set(0, 4.55, -0.2);
  g.add(s);
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = Math.atan2(-spot.x, -spot.z); // 櫃枱（本身向 +z）轉去面向 Hub 中心
  scene.add(g);
  addSolid(spot.x, spot.z, 5.4, 3.4, 1.25, g.rotation.y);
  const dir = new THREE.Vector3(0, 0, 3.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
  addInteract(id, spot.x + dir.x, spot.z + dir.z, 4.2, prompt);
  g.userData.props = new THREE.Group(); // 櫃枱上嘅擺設（例如翼）
  g.userData.props.position.set(0, 1.25, 0);
  g.userData.props.userData.keep = true; // 唔焊（翼會郁）
  g.add(g.userData.props);
  return g;
}

// ---------------- 🍔 重量餐廳 ----------------
// 🐉 小朋友 2027-01-01：「the restaurant upgrade getting bigger each upgrade」→ 每升一級：
//   成間屋闊啲深啲（前門位唔郁，向後面同兩邊大，唔會擋路／撞到地塊、賣寵物攤）、每 4 級加一層樓（一層比一層細，好似疊漢堡）、
//   大漢堡永遠喺最頂；Lv17 🐉 龍石像、Lv18 🪙 金圓頂、Lv19 ✨ 光環 + 光柱；門口 🧺 野餐墊（食嘢區）都跟住大 + 多咗裝飾墊
// setLevel(lv) 重新起屋身（唔郁嘅零件焊埋）；撞牆方塊、野餐墊平台、eatAt 一齊更新
export const RESTAURANT_SCALE = (lv) => 1 + 0.028 * (Math.max(1, lv) - 1); // Lv1 ×1 → Lv19 ×1.5
export const RESTAURANT_FLOORS = (lv) => 1 + Math.floor((Math.max(1, lv) - 1) / 4); // Lv1–4 一層、5–8 兩層…Lv17–19 五層
export const MAT_RADIUS = (lv) => 2.4 + 0.065 * (Math.max(1, lv) - 1); // 野餐墊（食嘢區）半徑：2.4 → 3.6 米
const FLOOR_H = 3.0;
function checkerTex(a, b) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const cx = cv.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    cx.fillStyle = (i + j) % 2 ? a : b;
    cx.fillRect(i * 16, j * 16, 16, 16);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function buildBurger() {
  const white = mat(0xffffff);
  const burger = new THREE.Group();
  cyl(burger, 1.9, 2.0, 0.6, mat(0xffb74d), 0, 0.3, 0, 20);
  cyl(burger, 2.15, 2.15, 0.25, mat(0x66bb6a), 0, 0.72, 0, 20);
  cyl(burger, 2.0, 2.0, 0.55, mat(0x5d4037), 0, 1.1, 0, 20);
  cyl(burger, 2.1, 2.1, 0.18, mat(0xffeb3b), 0, 1.45, 0, 20);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(2.0, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffb74d));
  bun.position.y = 1.55;
  bun.scale.y = 0.6;
  burger.add(bun);
  for (let i = 0; i < 9; i++) box(burger, 0.18, 0.08, 0.3, white, Math.cos(i * 0.7) * 1.1, 2.55 - (i % 3) * 0.15, Math.sin(i * 0.7) * 1.1);
  mergeStatic(burger);
  return burger;
}
function buildRestaurant(scene, spot) {
  const g = new THREE.Group(); // 位置 = spot，面向 Hub 中心；前門喺本地 z = +2.55
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = Math.atan2(-spot.x, -spot.z);
  scene.add(g);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, roughness: 0.4 });
  g.userData.look = { roof: { material: roofMat }, trim: { material: trimMat } }; // upgrades.js 換色
  // 外面枱櫈（固定位，唔跟屋放大：唔會撞到升級牌）
  const fixed = new THREE.Group();
  const red = mat(0xe53935);
  const white = mat(0xffffff);
  for (const sx of [-3.5, 3.5]) {
    cyl(fixed, 0.9, 0.9, 0.12, white, sx, 1.0, 4.4, 14);
    cyl(fixed, 0.12, 0.12, 1, mat(0x9e9e9e), sx, 0.5, 4.4, 8);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), sx < 0 ? red : mat(0xffeb3b));
    um.position.set(sx, 2.6, 4.4);
    fixed.add(um);
    cyl(fixed, 0.05, 0.05, 1.6, mat(0x9e9e9e), sx, 1.8, 4.4, 6);
  }
  g.add(fixed);
  const dir = new THREE.Vector3(0, 0, 4.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
  addInteract('restaurant', spot.x + dir.x, spot.z + dir.z, 4.5, '🍔 Weight Restaurant');
  const burger = buildBurger();
  burger.userData.keep = true;
  g.add(burger);
  g.userData.burger = burger;
  g.userData.eatAt = { x: 0, z: 0 };
  const eatPlat = addPlatform({ x: 0, z: 0, r: 2.4, top: 0.06, kind: 'eat' });
  const blanketTex = checkerTex('#ffffff', '#e53935');
  const decoTex = checkerTex('#fff8e1', '#1e88e5');
  let body = null;
  let mySolids = [];
  let halo = null;
  let lastLv = 0;
  const toWorld = (lx, lz) => {
    const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    return { x: spot.x + v.x, z: spot.z + v.z };
  };
  g.userData.setLevel = (lv) => {
    lv = Math.max(1, lv | 0);
    if (lv === lastLv) return;
    lastLv = lv;
    if (body) {
      body.removeFromParent();
      body.traverse((o) => o.isMesh && o.geometry?.dispose());
    }
    body = new THREE.Group();
    body.userData.keep = true; // 唔好俾 buildHub 焊入外層（升級要成舊換走）
    const sc = RESTAURANT_SCALE(lv);
    const floors = RESTAURANT_FLOORS(lv);
    const W0 = 9 * sc;
    const D0 = 6 * sc;
    const front = 2.55;
    const wall = mat(0xfff3e0);
    const glass = mat(0x90caf9, { rough: 0.2, metal: 0.3 });
    const wood = mat(0x6d4c41);
    // 一樓
    box(body, W0, 4.2, D0, wall, 0, 2.1, front - D0 / 2);
    box(body, W0 + 0.6, 0.5, D0 + 0.6, roofMat, 0, 4.45, front - D0 / 2).userData.keep = true;
    box(body, W0 + 0.8, 0.14, D0 + 0.8, trimMat, 0, 4.72, front - D0 / 2, { shadow: false }).userData.keep = true;
    const nA = Math.round(10 * sc);
    for (let i = 0; i < nA; i++) box(body, W0 / nA, 0.7, 0.5, i % 2 ? white : red, -W0 / 2 + (i + 0.5) * (W0 / nA), 4.0, front + 0.25, { rx: 0.5 }); // 帳篷
    box(body, 2.2, 3, 0.2, wood, 0, 1.5, front); // 門
    const nWin = 1 + Math.floor(sc * 1.4);
    for (let k = 1; k <= nWin; k++) for (const sd of [-1, 1]) box(body, 1.9, 1.4, 0.15, glass, sd * (1.1 + (k - 0.5) * ((W0 / 2 - 1.6) / nWin)), 2.2, front + 0.05);
    // 樓上：一層比一層細
    let y = 4.7;
    let w = W0;
    let d = D0;
    for (let f = 1; f < floors; f++) {
      w = Math.max(4.5, w - 1.3);
      d = Math.max(3.5, d - 0.9);
      const zc = front - 0.6 - d / 2;
      box(body, w, FLOOR_H, d, wall, 0, y + FLOOR_H / 2, zc);
      const nw = Math.max(1, Math.floor(w / 2.3));
      for (let k = 0; k < nw; k++) box(body, 1.2, 1.2, 0.12, glass, -w / 2 + (k + 0.5) * (w / nw), y + 1.6, zc + d / 2 + 0.04);
      box(body, w + 0.5, 0.4, d + 0.5, roofMat, 0, y + FLOOR_H + 0.2, zc).userData.keep = true;
      box(body, w + 0.7, 0.12, d + 0.7, trimMat, 0, y + FLOOR_H + 0.42, zc, { shadow: false }).userData.keep = true;
      // 露台欄杆
      for (let k = 0; k <= 6; k++) box(body, 0.08, 0.6, 0.08, white, -w / 2 + (k / 6) * w, y + 0.3, zc + d / 2 + 0.35);
      box(body, w, 0.08, 0.08, white, 0, y + 0.62, zc + d / 2 + 0.35);
      y += FLOOR_H + 0.48;
    }
    const topZ = floors > 1 ? front - 0.6 - d / 2 : front - D0 / 2 - 0.3;
    const sign = makeSign([{ text: '🍔 Weight Restaurant', size: 60 }, { text: lv > 1 ? `Lv${lv} · get heavier = fall faster!` : 'Get heavier = fall faster!', size: 34, color: '#ffe082' }], { w: 6.5, h: 1.6, bg: '#b71c1c', border: '#ffe082' });
    sign.position.set(0, 3.4, front + 0.07);
    body.add(sign);
    // 🐉 Lv17+：屋頂兩隻龍石像（發光藍眼）
    if (lv >= 17) {
      const stone = mat(0x607080, { flat: true });
      const eye = mat(0x80d8ff, { emissive: 0x40c4ff, ei: 2 });
      for (const sd of [-1, 1]) {
        const x = sd * (W0 / 2 - 0.6);
        const z = front - 0.6;
        box(body, 1.1, 0.5, 1.1, stone, x, 5.0, z);
        box(body, 0.8, 1.3, 0.9, stone, x, 5.9, z - 0.1, { rx: -0.2 });
        box(body, 0.7, 0.6, 0.9, stone, x, 6.8, z + 0.3);
        box(body, 0.45, 0.35, 0.5, stone, x, 6.7, z + 0.9);
        box(body, 0.12, 0.12, 0.05, eye, x + 0.18, 6.95, z + 0.76);
        box(body, 0.12, 0.12, 0.05, eye, x - 0.18, 6.95, z + 0.76);
        box(body, 0.1, 0.1, 0.7, stone, x + 0.2, 7.2, z - 0.1, { rx: -0.6 });
        box(body, 0.1, 0.1, 0.7, stone, x - 0.2, 7.2, z - 0.1, { rx: -0.6 });
        box(body, 1.4, 0.08, 0.9, stone, x + sd * 0.6, 6.0, z - 0.4, { rz: sd * 0.5 });
      }
    }
    // 🪙 Lv18+：金圓頂（大漢堡坐喺上面）
    if (lv >= 18) {
      const gold = mat(0xffc107, { metal: 0.75, rough: 0.28, emissive: 0x4a3000, ei: 0.4 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold);
      dome.scale.y = 0.45;
      dome.position.set(0, y - 0.05, topZ);
      body.add(dome);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        cyl(body, 0.18, 0.18, 0.9, gold, Math.cos(a) * 2.5, y + 0.4, topZ + Math.sin(a) * 2.5, 8);
      }
      y += 1.0;
    }
    burger.position.set(0, y, topZ - 0.3);
    burger.scale.setScalar(1 + (sc - 1) * 0.8);
    // ✨ Lv19：光環 + 光柱
    if (halo) {
      halo.removeFromParent();
      halo = null;
    }
    if (lv >= 19) {
      halo = new THREE.Group();
      const hm = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 8, 40), new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd740, emissiveIntensity: 2.4 }));
      hm.rotation.x = Math.PI / 2;
      halo.add(hm);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 7;
      halo.add(beam);
      halo.position.set(0, y + 4.2 * burger.scale.y, topZ - 0.3);
      g.add(halo);
    }
    g.userData.halo = halo;
    mergeStatic(body);
    g.add(body);
    // 撞牆：屋身斜咗擺，用幾舊細方塊鋪（唔會有隱形大角）
    for (const sld of mySolids) solids.splice(solids.indexOf(sld), 1);
    mySolids = [];
    const n = 3;
    const cw = W0 / n;
    const cd = D0 / n;
    const co = Math.abs(Math.cos(g.rotation.y));
    const si = Math.abs(Math.sin(g.rotation.y));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = toWorld(-W0 / 2 + (i + 0.5) * cw, front - (j + 0.5) * cd);
      const top = j === 0 || floors === 1 ? 4.7 : y; // 前面一排 = 一樓屋頂；後面 = 最高嗰層
      mySolids.push(addSolid(c.x, c.z, (co * cw + si * cd) * 0.82, (si * cw + co * cd) * 0.82, top));
    }
    // 🧺 野餐墊：大啲、慢慢移向離開地塊嗰邊（本地 -x）
    const R = MAT_RADIUS(lv);
    const mx = -Math.min(2.6, (lv - 1) * 0.15);
    const mz = 8 + (R - 2.4) * 0.3;
    buildPicnic(body, R, mx, mz, lv, blanketTex, decoTex);
    const m = toWorld(mx, mz);
    Object.assign(eatPlat, { x: m.x, z: m.z, r: R });
    Object.assign(g.userData.eatAt, { x: m.x, z: m.z, r: R });
    g.userData.level = lv;
  };
  g.userData.setLevel(1);
  return g;
}
// 🧺 野餐墊（企上去自動食嘢）+ 一碟碟食物 + 籃 + 牌；等級高啲多啲裝飾墊同食物
function buildPicnic(parent, R, mx, mz, lv, tex, decoTex) {
  const pic = new THREE.Group();
  const blanket = new THREE.Mesh(new THREE.CircleGeometry(R, 28), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  blanket.rotation.x = -Math.PI / 2;
  blanket.position.set(mx, 0.05, mz);
  blanket.receiveShadow = true;
  blanket.userData.keep = true;
  pic.add(blanket);
  cyl(pic, 0.55, 0.45, 0.4, mat(0x8d6e63), mx - R * 0.58, 0.25, mz + R * 0.37, 10);
  const foods = [[0.54, -0.25, 0xffb74d], [0.62, 0.29, 0xffeb3b], [-0.5, -0.29, 0xef5350]];
  if (lv >= 5) foods.push([0.1, 0.7, 0x8d6e63], [-0.15, -0.72, 0x66bb6a]);
  if (lv >= 10) foods.push([-0.72, 0.2, 0xff80ab], [0.78, -0.02, 0xfff176]);
  if (lv >= 15) foods.push([0.35, -0.7, 0xce93d8], [-0.45, 0.62, 0xffa726]);
  for (const [fx, fz, c] of foods) {
    cyl(pic, 0.4, 0.4, 0.05, mat(0xffffff), mx + fx * R, 0.08, mz + fz * R, 14);
    const food = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(c));
    food.position.set(mx + fx * R, 0.1, mz + fz * R);
    pic.add(food);
  }
  // 裝飾墊（唔係食嘢區）：喺遠離地塊嗰邊
  const decos = lv >= 14 ? 2 : lv >= 7 ? 1 : 0;
  for (let k = 0; k < decos; k++) {
    const dr = 1.3 + k * 0.2;
    const d = new THREE.Mesh(new THREE.CircleGeometry(dr, 20), new THREE.MeshStandardMaterial({ map: decoTex, roughness: 0.9 }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(mx - R - dr - 0.3, 0.04, mz - 1.2 + k * 2.9);
    d.userData.keep = true;
    pic.add(d);
    cyl(pic, 0.35, 0.35, 0.05, mat(0xffffff), d.position.x, 0.07, d.position.z, 12);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(k ? 0xffb74d : 0xef5350));
    f.position.set(d.position.x, 0.09, d.position.z);
    pic.add(f);
  }
  const eatSign = makeSign([{ text: '🍔 Stand here to EAT', size: 54 }, { text: 'Fill the bar = heavier = fall faster!', size: 30, color: '#ffe082' }], { w: 3.4, h: 0.96, bg: '#b71c1c', border: '#ffe082' });
  eatSign.position.set(mx, 2.9, mz - R - 0.3); // 喺墊後面（近餐廳），唔會遮住鏡頭
  pic.add(eatSign);
  box(pic, 0.12, 2.8, 0.12, mat(0x5d4037), mx - 1.2, 1.4, mz - R - 0.32);
  box(pic, 0.12, 2.8, 0.12, mat(0x5d4037), mx + 1.2, 1.4, mz - R - 0.32);
  parent.add(pic);
}

// ---------------- 🤸 彈床 ----------------
function buildTrampoline(scene, spot) {
  const g = new THREE.Group();
  const R = 3.2;
  // 框、軟墊、發光圈：自己嘅物料（升級會換色，upgrades.js），唔焊
  const frame = new THREE.Mesh(new THREE.TorusGeometry(R, 0.22, 8, 36), new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.4, metalness: 0.3 }));
  frame.rotation.x = Math.PI / 2;
  frame.position.y = 0.9;
  frame.castShadow = true;
  frame.userData.keep = true;
  g.add(frame);
  const pad = new THREE.Mesh(new THREE.TorusGeometry(R - 0.05, 0.32, 6, 36), new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.6 }));
  pad.rotation.x = Math.PI / 2;
  pad.position.y = 0.98;
  pad.userData.keep = true;
  g.add(pad);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(R + 0.45, 0.08, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.2;
  halo.userData.keep = true;
  halo.visible = false;
  g.add(halo);
  g.userData.look = { frame, pad, halo };
  const matC = document.createElement('canvas');
  matC.width = matC.height = 256;
  const cx = matC.getContext('2d');
  cx.fillStyle = '#1a1a2e';
  cx.fillRect(0, 0, 256, 256);
  cx.strokeStyle = '#ff4081';
  cx.lineWidth = 10;
  for (let r = 30; r < 128; r += 32) {
    cx.beginPath();
    cx.arc(128, 128, r, 0, Math.PI * 2);
    cx.stroke();
  }
  cx.font = '700 64px Fredoka, sans-serif';
  cx.fillStyle = '#fff';
  cx.textAlign = 'center';
  cx.fillText('⚡', 128, 150);
  const tex = new THREE.CanvasTexture(matC);
  tex.colorSpace = THREE.SRGBColorSpace;
  // 升級：彈床面嘅圈圈換色
  g.userData.paintBed = (bg, ring) => {
    cx.fillStyle = bg;
    cx.fillRect(0, 0, 256, 256);
    cx.strokeStyle = ring;
    cx.lineWidth = 10;
    for (let r = 30; r < 128; r += 32) {
      cx.beginPath();
      cx.arc(128, 128, r, 0, Math.PI * 2);
      cx.stroke();
    }
    cx.fillStyle = '#fff';
    cx.fillText('⚡', 128, 150);
    tex.needsUpdate = true;
  };
  const bed = new THREE.Mesh(new THREE.CircleGeometry(R - 0.1, 36), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = 0.88;
  bed.receiveShadow = true;
  bed.userData.keep = true;
  g.add(bed);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cyl(g, 0.1, 0.12, 0.9, mat(0x37474f), Math.cos(a) * R, 0.45, Math.sin(a) * R, 6);
  }
  const s = makeSign([{ text: '🤸 Trampoline', size: 60 }, { text: 'Bounce to fill your ⚡ bar', size: 32, color: '#80d8ff' }], { w: 4.4, h: 1.3, bg: '#0d47a1', border: '#80d8ff' });
  s.position.set(0, 3.4, -R - 0.4);
  s.rotation.y = Math.PI; // 字向住 Hub 中心
  g.add(s);
  cyl(g, 0.1, 0.1, 2.6, mat(0x37474f), -1.6, 1.3, -R - 0.45, 6);
  cyl(g, 0.1, 0.1, 2.6, mat(0x37474f), 1.6, 1.3, -R - 0.45, 6);
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = Math.atan2(spot.x, spot.z);
  scene.add(g);
  const p = addPlatform({ x: spot.x, z: spot.z, r: R, top: 0.9, kind: 'trampoline' });
  g.userData.bed = bed;
  g.userData.platform = p;
  return g;
}

// ---------------- 🥚 中間孵蛋場（Hatchery）----------------
function eggGeometry(r = 1) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const a = t * Math.PI;
    const y = -Math.cos(a) * 1.25;
    const w = Math.sin(a) * (1 - 0.18 * (y / 1.25));
    pts.push(new THREE.Vector2(w * r, (y + 1.25) * r));
  }
  return new THREE.LatheGeometry(pts, 24);
}
export { eggGeometry };

function buildHatchery(scene) {
  const g = new THREE.Group();
  cyl(g, 4.2, 4.6, 0.6, mat(0xbcaaa4), 0, 0.3, 0, 28);
  cyl(g, 3.6, 3.8, 0.3, mat(0xd7ccc8), 0, 0.75, 0, 28);
  // 鳥巢
  const nest = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.7, 8, 24), mat(0x8d6e63, { flat: true }));
  nest.rotation.x = Math.PI / 2;
  nest.position.y = 1.25;
  g.add(nest);
  const twig = mat(0x6d4c41);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    box(g, 0.12, 0.12, 1.8, twig, Math.cos(a) * 2.5, 1.3 + (i % 3) * 0.2, Math.sin(a) * 2.5, { ry: -a + 0.6, rz: 0.3 });
  }
  // 大金蛋（會發光、轉）
  const big = new THREE.Mesh(eggGeometry(1.5), mat(0xffd54f, { rough: 0.25, metal: 0.6, emissive: 0xff8f00, ei: 0.35 }));
  big.position.y = 1.1;
  big.castShadow = true;
  big.userData.keep = true;
  g.add(big);
  // 光環
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const rings = [0, 1].map((i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * 0.5, 0.06, 6, 48), ringMat);
    r.position.y = 2.6 + i * 0.6;
    r.userData.keep = true;
    g.add(r);
    return r;
  });
  // 細蛋圍住轉
  const mini = new THREE.Group();
  mini.userData.keep = true;
  const cols = [0xf5f0e1, 0xc8e6c9, 0xbbdefb, 0xe1bee7, 0xfff3c4, 0xffd6e5];
  cols.forEach((c, i) => {
    const e = new THREE.Mesh(eggGeometry(0.32), mat(c, { rough: 0.4 }));
    const a = (i / cols.length) * Math.PI * 2;
    e.position.set(Math.cos(a) * 3.3, 3.4, Math.sin(a) * 3.3);
    mini.add(e);
  });
  g.add(mini);
  const s = makeSign([{ text: '🥚 Egg Hatchery', size: 60 }, { text: 'Bring eggs to your plot!', size: 32, color: '#fff59d' }], { w: 4.6, h: 1.3, bg: '#4e342e', border: '#ffd54f' });
  s.position.set(0, 6.4, 0);
  s.userData.face = true;
  g.add(s);
  scene.add(g);
  addSolid(0, 0, 6.4, 6.4, 1.6);
  addInteract('hatchery', 0, 4.6, 3.6, '🥚 Hatchery (your eggs)');
  g.userData.anim = (t) => {
    big.rotation.y = t * 0.6;
    big.position.y = 1.1 + Math.sin(t * 1.4) * 0.15;
    big.material.emissiveIntensity = 0.3 + Math.sin(t * 2.2) * 0.15;
    rings[0].rotation.set(Math.PI / 2 + Math.sin(t) * 0.2, 0, t * 0.5);
    rings[1].rotation.set(Math.PI / 2 + Math.cos(t * 0.8) * 0.25, 0, -t * 0.4);
    mini.rotation.y = -t * 0.5;
    mini.children.forEach((e, i) => (e.position.y = 3.4 + Math.sin(t * 2 + i) * 0.25));
  };
  g.userData.sign = s;
  return g;
}

// ---------------- 整個 Hub ----------------
export function buildHub(scene) {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(HUB_R + 1, 96), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const hl = buildHills(scene);

  const hub = { hills: hl.hills, hillDeco: hl.deco, ground };
  hub.hatchery = buildHatchery(scene);
  hub.trampoline = buildTrampoline(scene, SPOTS.trampoline);
  hub.restaurant = buildRestaurant(scene, SPOTS.restaurant);
  hub.wings = buildStall(scene, SPOTS.wings, { id: 'wings', title: '🪽 Wing Shop', sub: 'Jump higher, more jumps', stripe: 0x42a5f5, sign: '#0d47a1', edge: '#80d8ff', prompt: '🪽 Wing Shop' });
  hub.skins = buildStall(scene, SPOTS.skins, { id: 'skins', title: '👕 Skin Shop', sub: 'Ranger skins', stripe: 0xab47bc, sign: '#4a148c', edge: '#e1bee7', prompt: '👕 Skin Shop' });
  hub.sell = buildStall(scene, SPOTS.sell, { id: 'sell', title: '💰 Sell Pets', sub: 'Pets for money', stripe: 0x43a047, sign: '#1b5e20', edge: '#b9f6ca', prompt: '💰 Sell Pets' });
  hub.save = buildStall(scene, SPOTS.save, { id: 'save', title: '💾 Save Stall', sub: 'Your game saves itself too', stripe: 0xffa000, sign: '#e65100', edge: '#ffe0b2', prompt: '💾 Save Stall' });
  // 攤位上面嘅擺設
  const coin = mat(0xffd54f, { rough: 0.3, metal: 0.7 });
  for (let i = 0; i < 5; i++) cyl(hub.sell.userData.props, 0.3, 0.3, 0.08, coin, -1.5 + i * 0.15, 0.05 + i * 0.09, 0.1, 14);
  const disk = mat(0x1565c0);
  box(hub.save.userData.props, 0.9, 0.9, 0.12, disk, 0, 0.5, 0, { rx: -0.3 });
  box(hub.save.userData.props, 0.5, 0.3, 0.13, mat(0xe0e0e0), 0, 0.75, 0.01, { rx: -0.3 });
  for (const [i, c] of [0xab47bc, 0x26c6da, 0xff7043].entries()) {
    box(hub.skins.userData.props, 0.5, 0.7, 0.3, mat(c), -1.2 + i * 1.2, 0.35, 0);
    box(hub.skins.userData.props, 0.3, 0.3, 0.3, mat(0xf5c99b), -1.2 + i * 1.2, 0.86, 0);
  }

  // 🏮 燈柱（夜晚會著；燈泡物料 main.js 跟日夜調光）
  hub.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc861, emissiveIntensity: 0.2 });
  const lamps = new THREE.Group();
  const pole = mat(0x37474f, { metal: 0.4, rough: 0.5 });
  for (let i = 0; i < 10; i++) {
    const p = polar(18 + i * 36, 37);
    cyl(lamps, 0.12, 0.16, 4.2, pole, p.x, 2.1, p.z, 8);
    box(lamps, 0.9, 0.12, 0.9, pole, p.x, 4.25, p.z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), hub.lampMat);
    bulb.position.set(p.x, 3.95, p.z);
    lamps.add(bulb);
  }
  scene.add(mergeStatic(lamps));
  // ⚡ 唔郁嘅零件焊埋（每個攤位幾十件 → 幾件），手機順啲
  for (const k of ['wings', 'skins', 'sell', 'save', 'trampoline', 'hatchery']) mergeStatic(hub[k]);
  mergeStatic(hub.restaurant); // 外面枱櫈（屋身 setLevel 自己焊、標咗 keep）
  return hub;
}

export function animateHub(hub, t) {
  hub.hatchery.userData.anim(t);
  hub.restaurant.userData.burger.rotation.y = t * 0.3;
  const halo = hub.restaurant.userData.halo;
  if (halo) {
    halo.children[0].rotation.z = t * 0.6;
    halo.children[1].material.opacity = 0.14 + Math.sin(t * 2) * 0.05;
  }
}
