// 🏝️ 圓形 Hub：草地 + 草山邊、中間孵蛋場、地塊、翼店、彈床、🍔 重量餐廳、💾 存檔攤、💰 賣寵物攤、👕 皮膚店、Gunner
// 位置：角度 0 = 北（-z，雲喺嗰邊開始），順時針
import * as THREE from 'three';
import { box, cyl, mat, makeSign, mergeStatic, polar, rand } from './kit.js';
import { HUB_R, addPlatform, addSolid } from './world.js';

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
function buildRestaurant(scene, spot) {
  const g = new THREE.Group();
  const wall = mat(0xfff3e0);
  const red = mat(0xe53935);
  const white = mat(0xffffff);
  box(g, 9, 4.2, 6, wall, 0, 2.1, -0.5);
  const roof = box(g, 9.6, 0.5, 6.6, new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.7 }), 0, 4.45, -0.5);
  roof.userData.keep = true; // 升級換色（upgrades.js）
  const trim = box(g, 9.8, 0.14, 6.8, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, roughness: 0.4 }), 0, 4.72, -0.5, { shadow: false });
  trim.userData.keep = true;
  g.userData.look = { roof, trim };
  for (let i = 0; i < 10; i++) box(g, 0.96, 0.7, 0.5, i % 2 ? white : red, -4.32 + i * 0.96, 4.0, 2.8, { rx: 0.5 }); // 帳篷
  box(g, 2.2, 3, 0.2, mat(0x6d4c41), 0, 1.5, 2.55); // 門
  box(g, 2.2, 1.4, 0.15, mat(0x90caf9, { rough: 0.2, metal: 0.3 }), -3, 2.2, 2.6);
  box(g, 2.2, 1.4, 0.15, mat(0x90caf9, { rough: 0.2, metal: 0.3 }), 3, 2.2, 2.6);
  // 屋頂大漢堡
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
  burger.position.set(0, 4.7, -0.8);
  burger.userData.keep = true;
  g.add(burger);
  const s = makeSign([{ text: '🍔 Weight Restaurant', size: 60 }, { text: 'Get heavier = fall faster!', size: 34, color: '#ffe082' }], { w: 6.5, h: 1.6, bg: '#b71c1c', border: '#ffe082' });
  s.position.set(0, 3.4, 2.62);
  g.add(s);
  // 外面枱櫈
  for (const sx of [-3.5, 3.5]) {
    cyl(g, 0.9, 0.9, 0.12, white, sx, 1.0, 4.4, 14);
    cyl(g, 0.12, 0.12, 1, mat(0x9e9e9e), sx, 0.5, 4.4, 8);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), sx < 0 ? red : mat(0xffeb3b));
    um.position.set(sx, 2.6, 4.4);
    g.add(um);
    cyl(g, 0.05, 0.05, 1.6, mat(0x9e9e9e), sx, 1.8, 4.4, 6);
  }
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = Math.atan2(-spot.x, -spot.z);
  scene.add(g);
  addSolid(spot.x, spot.z, 9, 6.6, 4.7, g.rotation.y);
  const dir = new THREE.Vector3(0, 0, 4.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
  addInteract('restaurant', spot.x + dir.x, spot.z + dir.z, 4.5, '🍔 Weight Restaurant');
  g.userData.burger = burger;
  // 🧺 野餐墊（小朋友 2026-12-18：好似彈床咁儲重量）：企上去自動食嘢
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const cx = cv.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    cx.fillStyle = (i + j) % 2 ? '#ffffff' : '#e53935';
    cx.fillRect(i * 16, j * 16, 16, 16);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const MAT_R = 2.4;
  const blanket = new THREE.Mesh(new THREE.CircleGeometry(MAT_R, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  blanket.rotation.x = -Math.PI / 2;
  blanket.position.set(0, 0.05, 8);
  blanket.receiveShadow = true;
  blanket.userData.keep = true;
  g.add(blanket);
  // 墊上面：一碟碟食物 + 籃
  cyl(g, 0.55, 0.45, 0.4, mat(0x8d6e63), -1.4, 0.25, 8.9, 10);
  for (const [fx, fz, c] of [[1.3, 7.4, 0xffb74d], [1.5, 8.7, 0xffeb3b], [-1.2, 7.3, 0xef5350]]) {
    cyl(g, 0.4, 0.4, 0.05, mat(0xffffff), fx, 0.08, fz, 14);
    const food = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(c));
    food.position.set(fx, 0.1, fz);
    g.add(food);
  }
  const eatSign = makeSign([{ text: '🍔 Stand here to EAT', size: 54 }, { text: 'Fill the bar = heavier = fall faster!', size: 30, color: '#ffe082' }], { w: 3.4, h: 0.96, bg: '#b71c1c', border: '#ffe082' });
  eatSign.position.set(0, 2.9, 8 - MAT_R - 0.3); // 喺墊後面（近餐廳），唔會遮住鏡頭
  g.add(eatSign);
  box(g, 0.12, 2.8, 0.12, mat(0x5d4037), -1.2, 1.4, 8 - MAT_R - 0.32);
  box(g, 0.12, 2.8, 0.12, mat(0x5d4037), 1.2, 1.4, 8 - MAT_R - 0.32);
  const md = new THREE.Vector3(0, 0, 8).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
  addPlatform({ x: spot.x + md.x, z: spot.z + md.z, r: MAT_R, top: 0.06, kind: 'eat' });
  g.userData.eatAt = { x: spot.x + md.x, z: spot.z + md.z };
  return g;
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
  for (const k of ['wings', 'skins', 'sell', 'save', 'restaurant', 'trampoline', 'hatchery']) mergeStatic(hub[k]);
  return hub;
}

export function animateHub(hub, t) {
  hub.hatchery.userData.anim(t);
  hub.restaurant.userData.burger.rotation.y = t * 0.3;
}
