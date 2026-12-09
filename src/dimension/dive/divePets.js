// 🌊 Krampus' Dimension 第 2 部分：凍冰冰嘅聖誕海底潛水寵物（小朋友設計 Part 2，Rud 帶路）
//   🐟 Fisch（第一隻搵到嘅）… 🐉 Abyssal Icejaw（最勁，Eternal，跟小朋友張圖：冰晶龍鰻）
// 方塊（Roblox）風格；全部面向 -z、喺水入面浮住（userData.move = 'swim' → 地塊會喺上面飛圈圈）
// 每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃
// 數據（稀有度、$/秒、kg）喺 src/data/divePets.js

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, BLACK } from '../../modelKit.js';
import { swimmer } from '../../animals20.js';

const PI = Math.PI;
const RED = 0xd32f2f;
const WHITE = 0xfafafa;
const GOLD = 0xffc93c;
const GREEN = 0x2e7d32;
const glow = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.65, roughness: 0.28, ...extra });
function mbox(parent, w, h, d, m, x = 0, y = 0, z = 0, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
function cone(parent, r, h, m, x, y, z, rx = 0, rz = 0, seg = 4) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m.isMaterial ? m : material(m, { flatShading: true }));
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, seg === 4 ? PI / 4 : 0, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
// 浮喺水入面嘅骨架：root 上下浮；anims 每格叫
function floater(swimY, height) {
  const g = new THREE.Group();
  const root = pivot(g, 0, swimY, 0);
  const anims = [];
  g.userData.animate = (t, moving = 0) => {
    root.position.y = swimY + Math.sin(t * 1.6) * 0.1;
    for (const a of anims) a(t, moving);
  };
  g.userData.height = height;
  g.userData.move = 'swim';
  return { g, root, anims };
}
// 🎅 聖誕帽
function santaHat(parent, y, s = 1, tilt = 0.3, color = RED, trim = WHITE, z = 0) {
  const h = pivot(parent, 0, y, z);
  h.rotation.z = tilt;
  box(h, 0.62 * s, 0.12 * s, 0.6 * s, trim, 0, 0, 0, 0.45);
  for (let i = 0; i < 3; i++) box(h, (0.5 - i * 0.14) * s, 0.2 * s, (0.48 - i * 0.13) * s, color, 0, (0.15 + i * 0.17) * s, i * 0.03 * s, 0.3);
  ball(h, 0.1 * s, 0.1 * s, 0.1 * s, trim, 0, 0.66 * s, 0.1 * s);
  return h;
}
// 💡 一圈彩燈（閃）
function lightRing(parent, n, r, y, k = 0.07, anims) {
  const cols = [0xff5252, 0x69f0ae, 0x40c4ff, 0xffd740, 0xea80fc];
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(k, 8, 6), glow(cols[i % cols.length], 1.5));
    m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    parent.add(m);
    list.push(m);
  }
  anims?.push((t) => list.forEach((m, i) => (m.material.emissiveIntensity = 0.5 + 1.3 * Math.abs(Math.sin(t * 3 + i)))));
  return list;
}
// ✨ 細粒（雪花／泡泡／霧）：回傳 update(t)
let dotTex = null;
function softDot() {
  if (dotTex || typeof document === 'undefined') return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
function particles(parent, n, { color = 0xe1f5fe, size = 0.08, opacity = 0.9, place }) {
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: softDot(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z] = place(i, t);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ================= 🐟 Fisch（Common：第一隻）=================
// 圓碌碌嘅糖果拐杖間條魚，戴聖誕帽，背鰭係冬青葉 + 紅莓
function fisch() {
  const { g, root, anims } = floater(0.8, 1.6);
  ball(root, 0.3, 0.33, 0.46, WHITE, 0, 0, 0, { roughness: 0.35 });
  // 糖果拐杖間條：跟住橢圓身形大細，一圈圈（少少凸出）
  for (let i = 0; i < 4; i++) {
    const z = -0.26 + i * 0.17;
    const k = Math.sqrt(Math.max(0.05, 1 - (z / 0.46) ** 2));
    const band = ball(root, 0.305 * k + 0.01, 0.335 * k + 0.01, 0.045, RED, 0, 0, z, { roughness: 0.35 });
    band.rotation.x = 0.35;
  }
  ball(root, 0.22, 0.12, 0.34, 0xffebee, 0, -0.22, -0.02); // 肚
  cuteEyes(root, 0.12, 0.06, -0.43, 0.15);
  ball(root, 0.06, 0.035, 0.03, 0xf06292, 0, -0.1, -0.44); // 細口
  for (const s of [-1, 1]) ball(root, 0.05, 0.03, 0.02, 0xff8a80, s * 0.19, -0.05, -0.4); // 面珠
  santaHat(root, 0.3, 0.5, 0.35, RED, WHITE, -0.12);
  // 冬青背鰭
  for (const s of [-1, 1]) {
    const leaf = box(root, 0.06, 0.16, 0.3, GREEN, 0, 0.33, 0.15 + s * 0.1, 0.3);
    leaf.rotation.x = s * 0.5;
  }
  for (const dx of [-0.05, 0.05]) ball(root, 0.05, 0.05, 0.05, RED, dx, 0.42, 0.15);
  // 尾
  const tail = pivot(root, 0, 0, 0.4);
  for (const s of [-1, 1]) {
    const lobe = box(tail, 0.06, 0.32, 0.3, RED, 0, s * 0.14, 0.14, 0.3);
    lobe.rotation.x = s * -0.5;
  }
  box(tail, 0.07, 0.1, 0.1, WHITE, 0, 0, 0.04, 0.3);
  // 胸鰭
  const fins = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.28, -0.08, -0.05);
    box(p, 0.2, 0.04, 0.16, RED, s * 0.08, 0, 0, 0.3);
    return [p, s];
  });
  anims.push((t, m) => {
    tail.rotation.y = Math.sin(t * (6 + m * 4)) * 0.45;
    fins.forEach(([p, s]) => (p.rotation.z = s * Math.sin(t * 5) * 0.4));
    root.rotation.z = Math.sin(t * 1.3) * 0.06;
  });
  return g;
}

// ================= 🦐 Candy Cane Shrimp（Common）=================
function candyCaneShrimp() {
  const { g, root, anims } = floater(0.75, 1.4);
  // 頭
  box(root, 0.36, 0.34, 0.44, RED, 0, 0.05, -0.32, 0.4);
  cuteEyes(root, 0.1, 0.1, -0.55, 0.12);
  for (const s of [-1, 1]) {
    // 眼柄頂嘅細眼
    box(root, 0.05, 0.16, 0.05, RED, s * 0.12, 0.26, -0.44, 0.3);
    ball(root, 0.06, 0.06, 0.06, BLACK, s * 0.12, 0.36, -0.44);
  }
  // 觸鬚（長長）
  const ant = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.08, 0.12, -0.52);
    const a = box(p, 0.025, 0.025, 0.9, WHITE, 0, 0, -0.45, 0.3);
    a.rotation.y = 0;
    p.rotation.set(0.5, s * 0.35, 0);
    return [p, s];
  });
  // 一節節身，越後越屈落去（紅白間）
  const segs = [];
  let parent = root;
  let z = -0.1;
  for (let i = 0; i < 6; i++) {
    const p = pivot(parent, 0, 0, i === 0 ? z : 0.2);
    const w = 0.34 - i * 0.035;
    box(p, w, w * 0.95, 0.22, i % 2 ? WHITE : RED, 0, 0, 0.1, 0.4);
    if (i < 4) for (const s of [-1, 1]) box(p, 0.03, 0.14, 0.03, 0xffcdd2, s * w * 0.3, -w * 0.55, 0.1, 0.3); // 細腳
    segs.push(p);
    parent = p;
  }
  // 扇尾
  for (const s of [-1, 0, 1]) {
    const f = box(parent, 0.12, 0.04, 0.24, s ? RED : WHITE, s * 0.1, 0, 0.3, 0.3);
    f.rotation.y = s * 0.4;
  }
  anims.push((t, m) => {
    const sp = 3 + m * 3;
    segs.forEach((p, i) => (p.rotation.x = 0.28 + Math.sin(t * sp - i * 0.5) * 0.08));
    ant.forEach(([p, s]) => (p.rotation.y = s * (0.35 + Math.sin(t * 2 + s) * 0.15)));
  });
  return g;
}

// ================= 🪼 Jingle Jellyfish（Rare）=================
// 半透明粉紅傘 + 入面掛住一個金鈴鐺 + 金銀紅綠彩帶觸手
function jingleJellyfish() {
  const { g, root, anims } = floater(1.6, 2.4);
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf8bbd0, emissive: 0xff80ab, emissiveIntensity: 0.55, roughness: 0.15, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10, 0, PI * 2, 0, PI / 2), bellMat);
  dome.scale.y = 0.85;
  root.add(dome);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 6, 24), glow(0xff4081, 0.9));
  rim.rotation.x = PI / 2;
  root.add(rim);
  cuteEyes(root, 0.17, 0.25, -0.5, 0.17);
  box(root, 0.12, 0.05, 0.04, 0xc2185b, 0, 0.1, -0.53, 0.4);
  // 金鈴鐺（傘入面）
  const bellP = pivot(root, 0, 0.12, 0);
  const goldM = glow(GOLD, 0.6, { metalness: 0.6 });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.3, 10), goldM);
  b1.position.y = -0.15;
  bellP.add(b1);
  ball(bellP, 0.07, 0.07, 0.07, 0, 0, -0.33, 0, goldM);
  // 彩帶觸手
  const cols = [RED, GOLD, 0x43a047, 0xe0e0e0];
  const tents = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    let p = pivot(root, Math.cos(a) * 0.42, -0.02, Math.sin(a) * 0.42);
    const chain = [];
    for (let k = 0; k < 4; k++) {
      const q = pivot(p, 0, k === 0 ? 0 : -0.24, 0);
      mbox(q, 0.07, 0.24, 0.07, glow(cols[(i + k) % 4], 0.35, { metalness: 0.5 }), 0, -0.12, 0, 0.3);
      chain.push(q);
      p = q;
    }
    tents.push(chain);
  }
  anims.push((t, m) => {
    const pulse = Math.sin(t * (2.4 + m * 2));
    dome.scale.set(1 + pulse * 0.06, 0.85 - pulse * 0.08, 1 + pulse * 0.06);
    root.position.y += pulse * 0.08;
    bellP.rotation.z = Math.sin(t * 4) * 0.35;
    tents.forEach((ch, i) => ch.forEach((q, k) => {
      q.rotation.x = Math.sin(t * 2.4 - k * 0.7 + i) * 0.25;
      q.rotation.z = Math.cos(t * 2 - k * 0.6 + i * 1.3) * 0.2;
    }));
    bellMat.emissiveIntensity = 0.45 + 0.25 * (pulse + 1);
  });
  return g;
}

// ================= 🦀 Gingerbread Crab（Rare）=================
// 薑餅色殼、白色糖霜花邊、軟糖鈕、會夾嘅鉗
function gingerbreadCrab() {
  const { g, root, anims } = floater(0.75, 1.4);
  const BR = 0xb06a2c;
  box(root, 1.0, 0.34, 0.74, BR, 0, 0, 0, 0.35);
  box(root, 0.8, 0.12, 0.56, 0xc47f3e, 0, 0.2, 0, 0.35);
  // 糖霜鋸齒邊
  for (let i = 0; i < 9; i++) {
    const x = -0.44 + i * 0.11;
    box(root, 0.08, 0.04, 0.04, WHITE, x, 0.12 + (i % 2) * 0.05, -0.38, 0.4);
    box(root, 0.08, 0.04, 0.04, WHITE, x, 0.12 + (i % 2) * 0.05, 0.38, 0.4);
  }
  // 軟糖鈕
  [[RED, -0.22], [0x43a047, 0], [RED, 0.22]].forEach(([c, x]) => ball(root, 0.07, 0.06, 0.07, c, x, 0.29, -0.05, { roughness: 0.2 }));
  // 眼柄
  for (const s of [-1, 1]) {
    box(root, 0.06, 0.24, 0.06, BR, s * 0.16, 0.26, -0.3, 0.3);
    ball(root, 0.1, 0.1, 0.1, WHITE, s * 0.16, 0.42, -0.32);
    ball(root, 0.05, 0.06, 0.03, BLACK, s * 0.16, 0.42, -0.41);
  }
  box(root, 0.24, 0.04, 0.04, WHITE, 0, -0.02, -0.38, 0.4); // 糖霜笑口
  // 鉗
  const claws = [-1, 1].map((s) => {
    const arm = pivot(root, s * 0.48, 0, -0.2);
    arm.rotation.y = -s * 0.5;
    box(arm, 0.14, 0.14, 0.34, BR, s * 0.05, 0, -0.17, 0.3);
    box(arm, 0.26, 0.22, 0.26, BR, s * 0.05, 0.02, -0.42, 0.35);
    const top = pivot(arm, s * 0.05, 0.08, -0.52);
    box(top, 0.18, 0.08, 0.24, WHITE, 0, 0.03, -0.12, 0.3);
    box(arm, 0.18, 0.08, 0.2, BR, s * 0.05, -0.05, -0.62, 0.3);
    return top;
  });
  // 腳
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const p = pivot(root, s * 0.48, -0.08, -0.05 + i * 0.2);
    const l = box(p, 0.34, 0.08, 0.08, BR, s * 0.16, -0.06, 0, 0.3);
    l.rotation.z = s * -0.5;
    legs.push([p, s, i]);
  }
  anims.push((t, m) => {
    claws.forEach((c, i) => (c.rotation.x = -0.15 - Math.abs(Math.sin(t * 3 + i)) * 0.45));
    legs.forEach(([p, s, i]) => (p.rotation.z = s * Math.sin(t * (5 + m * 4) + i * 1.3) * 0.3));
    root.rotation.z = Math.sin(t * 1.4) * 0.08;
  });
  return g;
}

// ================= 🦭 Elf Seal Pup（Rare）=================
// 白色毛茸茸豎琴海豹 BB，戴綠色小精靈帽 + 尖耳 + 紅白頸圈
function elfSealPup() {
  const { g, root, anims } = floater(0.7, 1.7);
  box(root, 0.7, 0.62, 1.1, WHITE, 0, 0, 0.05, 0.45);
  box(root, 0.56, 0.3, 0.8, 0xeceff1, 0, -0.2, 0.05, 0.45);
  const head = pivot(root, 0, 0.22, -0.55);
  box(head, 0.66, 0.6, 0.56, WHITE, 0, 0, 0, 0.45);
  cuteEyes(head, 0.15, 0.06, -0.29, 0.22);
  box(head, 0.12, 0.08, 0.06, BLACK, 0, -0.1, -0.3, 0.45); // 鼻
  box(head, 0.26, 0.12, 0.08, 0xf5f5f5, 0, -0.17, -0.3, 0.45);
  for (const s of [-1, 1]) for (const dy of [-0.15, -0.2]) box(head, 0.18, 0.012, 0.012, 0x9e9e9e, s * 0.22, dy, -0.31, 0.3).rotation.z = s * (dy + 0.17) * 3; // 鬚
  // 小精靈尖耳
  for (const s of [-1, 1]) cone(head, 0.07, 0.24, 0xffe0e0, s * 0.36, 0.08, 0, 0, -s * 1.2);
  // 綠色精靈帽 + 金鈴
  const hat = pivot(head, 0, 0.3, 0.02);
  box(hat, 0.62, 0.12, 0.58, RED, 0, 0, 0, 0.4);
  const tip = cone(hat, 0.3, 0.7, 0x2e7d32, 0, 0.38, 0.08, 0.5, 0, 6);
  ball(hat, 0.08, 0.08, 0.08, 0, 0, 0.62, 0.38, glow(GOLD, 0.6));
  // 紅白頸圈
  for (let i = 0; i < 6; i++) box(root, 0.12, 0.1, 0.12, i % 2 ? WHITE : RED, Math.cos(i) * 0.3, 0.02, -0.32 + Math.sin(i) * 0.05, 0.4);
  // 前鰭 + 後鰭
  const fl = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.36, -0.15, -0.15);
    box(p, 0.3, 0.06, 0.2, 0xe0e0e0, s * 0.14, 0, 0, 0.3);
    return [p, s];
  });
  const rear = pivot(root, 0, -0.05, 0.6);
  for (const s of [-1, 1]) box(rear, 0.16, 0.06, 0.3, 0xe0e0e0, s * 0.12, 0, 0.14, 0.3).rotation.y = s * 0.4;
  anims.push((t, m) => {
    fl.forEach(([p, s]) => (p.rotation.z = s * Math.sin(t * (3 + m * 3)) * 0.4));
    rear.rotation.x = Math.sin(t * (3 + m * 3)) * 0.35;
    head.rotation.y = Math.sin(t * 0.8) * 0.2;
    hat.rotation.z = Math.sin(t * 2) * 0.08;
    void tip;
  });
  return g;
}

// ================= 🐡 Ornament Pufferfish（Epic）=================
// 一個閃閃嘅紅色聖誕波波，頂有金蓋 + 掛鈎，會吹脹
function ornamentPufferfish() {
  const { g, root, anims } = floater(1.0, 2.1);
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.62, 0.62, 0.62, 0xc62828, 0, 0, 0, { metalness: 0.55, roughness: 0.18 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 32), glow(GOLD, 0.5, { metalness: 0.7 }));
  band.rotation.x = PI / 2;
  body.add(band);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    ball(body, 0.04, 0.04, 0.04, 0, Math.cos(a) * 0.6, 0.14, Math.sin(a) * 0.6, glow(WHITE, 1.2));
  }
  // 細刺
  for (let i = 0; i < 22; i++) {
    const y = 1 - (i / 21) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.4;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (dir.z < -0.6 || dir.y > 0.85) continue;
    const sp = cone(body, 0.04, 0.14, 0xffcdd2, dir.x * 0.64, dir.y * 0.64, dir.z * 0.64);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  // 金蓋 + 掛鈎
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 12), metal(GOLD));
  cap.position.y = 0.66;
  body.add(cap);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 16), metal(GOLD));
  hook.position.y = 0.8;
  body.add(hook);
  cuteEyes(body, 0.2, 0.12, -0.6, 0.22);
  ball(body, 0.08, 0.06, 0.04, 0xff8a80, 0, -0.08, -0.6); // 嘟嘴
  const fins = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.6, -0.05, -0.1);
    box(p, 0.22, 0.05, 0.16, GOLD, s * 0.08, 0, 0, 0.3);
    return [p, s];
  });
  const tail = pivot(root, 0, 0, 0.6);
  box(tail, 0.06, 0.3, 0.22, GOLD, 0, 0, 0.1, 0.3);
  anims.push((t, m) => {
    const puff = Math.max(0, Math.sin(t * 0.7)) ** 3; // 間中吹脹
    body.scale.setScalar(1 + puff * 0.2);
    body.rotation.y = Math.sin(t * 0.9) * 0.15;
    fins.forEach(([p, s]) => (p.rotation.y = s * Math.sin(t * 7) * 0.5));
    tail.rotation.y = Math.sin(t * (5 + m * 3)) * 0.5;
  });
  return g;
}

// ================= ❄️ Snowflake Seahorse（Epic）=================
// 冰藍色海馬，身上有雪花白點，頭頂一個發光雪花冠，尾捲住
function snowflakeSeahorse() {
  const { g, root, anims } = floater(1.0, 2.6);
  const ICE = 0x81d4fa;
  const BELLY = 0xe1f5fe;
  // 身（向後少少彎）
  box(root, 0.42, 0.7, 0.44, ICE, 0, 0.2, 0, 0.4);
  box(root, 0.3, 0.6, 0.1, BELLY, 0, 0.18, -0.22, 0.35);
  for (let i = 0; i < 4; i++) box(root, 0.32, 0.03, 0.12, WHITE, 0, -0.05 + i * 0.16, -0.25, 0.3); // 肚紋
  // 頭 + 長嘴
  const head = pivot(root, 0, 0.7, -0.05);
  box(head, 0.42, 0.4, 0.46, ICE, 0, 0.05, 0, 0.4);
  box(head, 0.16, 0.14, 0.36, ICE, 0, -0.02, -0.38, 0.35);
  box(head, 0.18, 0.16, 0.06, 0x4fc3f7, 0, -0.02, -0.56, 0.35);
  for (const s of [-1, 1]) {
    ball(head, 0.03, 0.1, 0.09, WHITE, s * 0.215, 0.09, -0.06);
    ball(head, 0.02, 0.06, 0.05, BLACK, s * 0.23, 0.08, -0.08);
    ball(head, 0.012, 0.02, 0.02, WHITE, s * 0.24, 0.12, -0.1, { emissive: 0xffffff, emissiveIntensity: 0.5 });
  }
  // 雪花冠（6 條發光臂）
  const crown = pivot(head, 0, 0.42, 0.05);
  const cm = glow(0xe1f5fe, 1.4);
  for (let i = 0; i < 6; i++) {
    const arm = pivot(crown, 0, 0, 0);
    arm.rotation.z = (i / 6) * PI * 2;
    mbox(arm, 0.04, 0.26, 0.04, cm, 0, 0.13, 0, 0.3);
    for (const s of [-1, 1]) mbox(arm, 0.03, 0.09, 0.03, cm, s * 0.04, 0.2, 0, 0.3).rotation.z = -s * 0.8;
  }
  ball(crown, 0.05, 0.05, 0.05, 0, 0, 0, 0, cm);
  // 背鰭
  const dorsal = pivot(root, 0, 0.25, 0.22);
  mbox(dorsal, 0.04, 0.34, 0.16, glow(0xb3e5fc, 0.5, { transparent: true, opacity: 0.8 }), 0, 0, 0.06, 0.3);
  // 雪花白點
  for (let i = 0; i < 6; i++) ball(root, 0.035, 0.035, 0.02, WHITE, (i % 2 ? 1 : -1) * 0.215, -0.05 + i * 0.1, -0.1 + (i % 3) * 0.1, { emissive: 0xffffff, emissiveIntensity: 0.3 });
  // 捲尾
  let p = pivot(root, 0, -0.18, 0.04);
  const tail = [];
  for (let i = 0; i < 6; i++) {
    const q = pivot(p, 0, i === 0 ? 0 : -0.16, 0);
    const w = 0.3 - i * 0.04;
    box(q, w, 0.18, w, i % 2 ? BELLY : ICE, 0, -0.08, 0, 0.4);
    tail.push(q);
    p = q;
  }
  anims.push((t) => {
    tail.forEach((q, i) => (q.rotation.x = -(0.25 + i * 0.12) - Math.sin(t * 1.5 - i * 0.4) * 0.08));
    dorsal.rotation.y = Math.sin(t * 12) * 0.5;
    crown.rotation.z = t * 0.8;
    head.rotation.x = Math.sin(t * 1.1) * 0.08;
    cm.emissiveIntensity = 1 + Math.sin(t * 2.5) * 0.5;
  });
  return g;
}

// ================= 🐢 Present Turtle（Legendary）=================
// 海龜，個殼係一份包好嘅聖誕禮物（綠紙 + 紅絲帶 + 大蝴蝶結 + 禮物牌）
function presentTurtle() {
  const { g, root, anims } = floater(1.0, 2.4);
  const SKIN = 0x8bc34a;
  box(root, 1.3, 0.3, 1.5, 0xdcedc8, 0, -0.18, 0, 0.35); // 肚殼
  box(root, 1.4, 0.7, 1.6, 0x1b5e20, 0, 0.28, 0, 0.12); // 禮物盒
  for (let i = 0; i < 5; i++) box(root, 1.42, 0.06, 0.04, 0x2e7d32, 0, 0.1 + i * 0.13, -0.81, 0.1); // 紙紋
  box(root, 0.24, 0.72, 1.64, RED, 0, 0.28, 0, 0.1); // 絲帶
  box(root, 1.44, 0.72, 0.24, RED, 0, 0.28, 0, 0.1);
  // 蝴蝶結
  const bow = pivot(root, 0, 0.66, 0);
  for (const s of [-1, 1]) {
    const loop = box(bow, 0.44, 0.26, 0.2, 0xe53935, s * 0.24, 0.1, 0, 0.45);
    loop.rotation.z = s * -0.4;
    box(bow, 0.12, 0.3, 0.14, 0xc62828, s * 0.18, -0.06, 0.18, 0.3).rotation.z = s * 0.4;
  }
  ball(bow, 0.12, 0.12, 0.12, 0xb71c1c, 0, 0.1, 0);
  // 禮物牌
  const tag = box(root, 0.24, 0.16, 0.03, 0xfff8e1, 0.45, 0.4, -0.83, 0.2);
  tag.rotation.z = 0.3;
  // 頭
  const head = pivot(root, 0, 0.1, -0.85);
  box(head, 0.5, 0.42, 0.52, SKIN, 0, 0, -0.2, 0.42);
  cuteEyes(head, 0.13, 0.06, -0.47, 0.18);
  box(head, 0.16, 0.04, 0.04, 0x33691e, 0, -0.1, -0.47, 0.4);
  // 頸巾
  box(head, 0.56, 0.12, 0.3, WHITE, 0, -0.14, 0.02, 0.4);
  // 鰭
  const fl = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.7, -0.05, -0.4);
    const f = box(p, 0.9, 0.08, 0.36, SKIN, s * 0.42, 0, 0.1, 0.35);
    f.rotation.y = s * 0.35;
    return [p, s];
  });
  const bl = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.6, -0.1, 0.65);
    box(p, 0.4, 0.06, 0.26, SKIN, s * 0.15, 0, 0.1, 0.35);
    return [p, s];
  });
  anims.push((t, m) => {
    const sp = 1.8 + m * 1.6;
    fl.forEach(([p, s]) => {
      p.rotation.z = s * Math.sin(t * sp) * 0.5;
      p.rotation.y = s * Math.cos(t * sp) * 0.25;
    });
    bl.forEach(([p, s]) => (p.rotation.y = s * Math.sin(t * sp + 1) * 0.3));
    head.rotation.y = Math.sin(t * 0.7) * 0.15;
    bow.rotation.y = Math.sin(t * 1.2) * 0.12;
  });
  return g;
}

// ================= 🐙 Wreath Octopus（Legendary）=================
// 紫色八爪魚，頭上戴住一個有彩燈同紅莓嘅聖誕花環
function wreathOctopus() {
  const { g, root, anims } = floater(1.4, 2.8);
  const PUR = 0x9c27b0;
  const head = pivot(root, 0, 0.3, 0);
  ball(head, 0.6, 0.66, 0.6, PUR, 0, 0.35, 0.05, { roughness: 0.35 });
  for (let i = 0; i < 7; i++) ball(head, 0.06, 0.06, 0.03, 0xe1bee7, Math.sin(i * 2) * 0.35, 0.5 + Math.cos(i * 3) * 0.2, -0.5 + Math.abs(Math.sin(i)) * 0.05); // 斑點
  cuteEyes(head, 0.2, 0.1, -0.55, 0.24);
  box(head, 0.16, 0.06, 0.05, 0x6a1b9a, 0, -0.12, -0.55, 0.4);
  for (const s of [-1, 1]) ball(head, 0.07, 0.05, 0.02, 0xf48fb1, s * 0.33, -0.02, -0.52);
  // 花環（頭頂斜戴）
  const wreath = pivot(head, 0, 0.82, 0.05);
  wreath.rotation.x = 0.25;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 24), material(0x1b5e20));
  ring.rotation.x = PI / 2;
  wreath.add(ring);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const leaf = box(wreath, 0.16, 0.06, 0.1, i % 2 ? 0x2e7d32 : 0x388e3c, Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42, 0.3);
    leaf.rotation.y = -a;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.3;
    ball(wreath, 0.05, 0.05, 0.05, RED, Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42);
  }
  lightRing(wreath, 8, 0.48, 0.05, 0.05, anims);
  const bowP = pivot(wreath, 0, 0.05, -0.48);
  for (const s of [-1, 1]) box(bowP, 0.16, 0.12, 0.06, RED, s * 0.09, 0, 0, 0.4).rotation.z = s * -0.4;
  // 8 條觸手
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    let p = pivot(root, Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36);
    p.rotation.y = -a + PI / 2;
    const chain = [];
    for (let k = 0; k < 5; k++) {
      const q = pivot(p, 0, 0, k === 0 ? 0 : 0.22);
      const w = 0.2 - k * 0.03;
      box(q, w, w, 0.24, PUR, 0, 0, 0.11, 0.4);
      if (k > 0) ball(q, w * 0.25, w * 0.1, w * 0.25, 0xf3e5f5, 0, -w * 0.5, 0.11); // 吸盤
      chain.push(q);
      p = q;
    }
    arms.push(chain);
  }
  anims.push((t, m) => {
    arms.forEach((ch, i) => ch.forEach((q, k) => {
      q.rotation.x = 0.35 + Math.sin(t * (2 + m * 2) - k * 0.6 + i * 0.8) * 0.25;
      q.rotation.y = Math.cos(t * 1.4 - k * 0.5 + i) * 0.15;
    }));
    head.scale.y = 1 + Math.sin(t * 2) * 0.04;
    wreath.rotation.y = Math.sin(t * 0.9) * 0.2;
  });
  return g;
}

// ================= 🐋 Frosty Narwhal Calf（Mythic）=================
// 細細隻獨角鯨 BB：冰藍斑點皮 + 發光冰晶螺旋長牙 + 紅白冷頸巾 + 雪花閃閃
function frostyNarwhalCalf() {
  const anims = [];
  const g = swimmer({ skin: 0x90a4ae, belly: 0xeceff1, len: 2.4, w: 0.9, h: 0.82, whale: true, eyeSize: 0.16, extras(p) {
    const { root, mid } = p;
    for (let i = 0; i < 10; i++) ball(root, 0.06, 0.04, 0.06, 0x607d8b, ((i * 37) % 7) / 7 * 0.6 - 0.3, 0.36, -0.2 - ((i * 13) % 5) * 0.12);
    // 冰牙
    const tuskM = glow(0xb3e5fc, 1.1, { metalness: 0.2, roughness: 0.1 });
    const tusk = pivot(root, 0, 0.12, -1.2);
    tusk.rotation.x = -PI / 2 + 0.15;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.5, 6), tuskM);
    c.position.y = 0.75;
    tusk.add(c);
    for (let k = 0; k < 6; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.08 - k * 0.011, 0.018, 4, 10), glow(WHITE, 1.4));
      r.position.y = 0.12 + k * 0.22;
      r.rotation.x = PI / 2 + 0.35;
      tusk.add(r);
    }
    // 頸巾
    for (let i = 0; i < 4; i++) box(mid, 0.96, 0.88, 0.1, i % 2 ? WHITE : RED, 0, 0, 0.02 + i * 0.1, 0.4);
    const end = box(mid, 0.14, 0.4, 0.1, RED, 0.38, -0.36, 0.2, 0.3);
    end.rotation.z = 0.3;
    // 面珠
    for (const s of [-1, 1]) ball(root, 0.02, 0.06, 0.08, 0xffab91, s * 0.455, -0.05, -0.78);
    // 雪花閃閃
    const snow = particles(root, 16, { color: 0xe1f5fe, size: 0.12, place: (i, t) => {
      const k = (i / 16 + t * 0.15) % 1;
      const a = i * 2.4 + t * 0.6;
      return [Math.cos(a) * (0.8 + (i % 3) * 0.2), -0.4 + k * 1.6, Math.sin(a) * 1.1];
    } });
    anims.push((t) => {
      snow(t);
      tuskM.emissiveIntensity = 0.9 + Math.sin(t * 2.2) * 0.4;
      tusk.rotation.z = Math.sin(t * 1.3) * 0.05;
    });
  } });
  const prev = g.userData.animate;
  g.userData.animate = (t, m) => {
    prev(t, m);
    anims.forEach((a) => a(t, m));
  };
  return g;
}

// ================= 🌠 Aurora Manta（Mythic）=================
// 大魔鬼魚：深藍背，翼上面有北極光（綠→青→紫）發光條紋，慢慢拍翼
function auroraManta() {
  const { g, root, anims } = floater(1.4, 2.2);
  const BACK = 0x1a237e;
  box(root, 0.9, 0.3, 1.5, BACK, 0, 0, 0, 0.35);
  box(root, 0.8, 0.12, 1.3, 0xe8eaf6, 0, -0.14, 0, 0.35);
  // 頭鰭（兩隻細角）
  for (const s of [-1, 1]) {
    const c = box(root, 0.12, 0.1, 0.4, BACK, s * 0.34, 0, -0.85, 0.35);
    c.rotation.y = s * 0.2;
  }
  cuteEyes(root, 0.24, 0.06, -0.76, 0.16);
  box(root, 0.36, 0.05, 0.04, 0x0d1442, 0, -0.08, -0.76, 0.4);
  // 翼：一級級（方塊三角形）+ 北極光條
  const aur = [0x69f0ae, 0x18ffff, 0x7c4dff, 0xea80fc];
  const auroraMats = aur.map((c) => glow(c, 1.0));
  const wings = [-1, 1].map((s) => {
    const w = pivot(root, s * 0.42, 0, 0);
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      const x = s * (0.2 + i * 0.34);
      const d = 1.4 - i * 0.26;
      box(w, 0.36, 0.14, d, BACK, x, 0, -0.05 + i * 0.06, 0.25);
      box(w, 0.34, 0.06, d * 0.95, 0xe8eaf6, x, -0.07, -0.05 + i * 0.06, 0.25);
      mbox(w, 0.3, 0.03, d * 0.8, auroraMats[Math.min(3, i)], x, 0.08, -0.05 + i * 0.06, 0.2);
    }
    return [w, s];
  });
  // 長尾 + 發光尾尖
  const tail = pivot(root, 0, 0, 0.75);
  box(tail, 0.08, 0.08, 1.3, BACK, 0, 0, 0.65, 0.3);
  ball(tail, 0.08, 0.08, 0.08, 0, 0, 0, 1.33, glow(0x18ffff, 1.6));
  // 閃粉
  const glit = particles(root, 20, { color: 0xb2ff59, size: 0.1, place: (i, t) => {
    const k = (i / 20 + t * 0.2) % 1;
    return [Math.sin(i * 3.1) * 1.6, 0.15 + Math.sin(t * 2 + i) * 0.1, -0.6 + k * 2.4];
  } });
  anims.push((t, m) => {
    const sp = 1.6 + m * 1.4;
    wings.forEach(([w, s]) => (w.rotation.z = s * Math.sin(t * sp) * 0.35));
    tail.rotation.y = Math.sin(t * sp - 1) * 0.25;
    root.rotation.x = Math.sin(t * sp) * 0.05;
    auroraMats.forEach((mm, i) => (mm.emissiveIntensity = 0.7 + 0.6 * Math.abs(Math.sin(t * 1.5 + i * 0.8))));
    glit(t);
  });
  return g;
}

// ================= 🐉 ABYSSAL ICEJAW（Eternal：最勁潛水寵物）=================
// 小朋友張圖：一條冰晶龍鰻。原創方塊設計：
//  - 半透明淺藍「多切面」冰晶頭（六角柱）、超大鋸齒牙大口（慢慢開合，口入面發藍光）
//  - 每邊 3 條細細發光藍眼縫
//  - 好大向後掃嘅冰晶角 + 腮刺
//  - 一節節冰晶身：白／銀盔甲環 + 發藍紫光嘅縫，背脊一排冰晶刺
//  - 冰刀尾鰭、口前面一團冰霧呼吸
//  - 動畫：成條身好似蛇咁慢慢 S 形游、刺同縫一閃一閃
const hexGeo = new Map();
function hexPrism(parent, rTop, rBot, len, m, x = 0, y = 0, z = 0) {
  const k = `${rTop}|${rBot}|${len}`;
  if (!hexGeo.has(k)) hexGeo.set(k, new THREE.CylinderGeometry(rTop, rBot, len, 6));
  const mesh = new THREE.Mesh(hexGeo.get(k), m);
  mesh.rotation.x = -PI / 2; // 頂（rTop）指向 -z
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
const crystalBody = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const crystalTip = new THREE.ConeGeometry(0.7, 0.9, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0, ry = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, ry, rz);
  const b = new THREE.Mesh(crystalBody, m);
  b.scale.set(r, len, r);
  b.position.y = len / 2;
  b.castShadow = true;
  p.add(b);
  const tip = new THREE.Mesh(crystalTip, m);
  tip.scale.set(r, r * 1.8, r);
  tip.position.y = len + r * 0.8;
  p.add(tip);
  return p;
}
function abyssalIcejaw() {
  const SWIM_Y = 1.7;
  const { g, root, anims } = floater(SWIM_Y, 3.6);
  const ice = new THREE.MeshStandardMaterial({ color: 0xa9ddff, emissive: 0x2f7dff, emissiveIntensity: 0.32, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.8, flatShading: true });
  const iceDeep = new THREE.MeshStandardMaterial({ color: 0x4f8dff, emissive: 0x3a4dff, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.3, flatShading: true });
  const spikeM = new THREE.MeshStandardMaterial({ color: 0xe3f6ff, emissive: 0x64b5ff, emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.9, flatShading: true });
  const armor = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, emissive: 0x6a7f99, emissiveIntensity: 0.15, metalness: 0.3, roughness: 0.25, flatShading: true });
  const armorDark = new THREE.MeshStandardMaterial({ color: 0xc5d2e0, emissive: 0x4a5a70, emissiveIntensity: 0.15, metalness: 0.35, roughness: 0.25, flatShading: true });
  const seam = glow(0x8c6dff, 2.6);
  const seam2 = glow(0x40c4ff, 2.6);
  const eyeM = glow(0x6ff6ff, 3.5);
  const mouthGlow = glow(0x2979ff, 1.6);
  const toothM = new THREE.MeshStandardMaterial({ color: 0xf4fbff, emissive: 0x9fd8ff, emissiveIntensity: 0.35, roughness: 0.1, flatShading: true });

  // ---- 頭（pivot 喺頸，向 -z）----
  const head = pivot(root, 0, 0.1, -0.2);
  hexPrism(head, 0.5, 0.58, 1.0, ice, 0, 0.12, -0.45); // 頭殼
  hexPrism(head, 0.22, 0.46, 1.0, ice, 0, 0.1, -1.35); // 上顎（尖）
  for (const s of [-1, 1]) crystal(head, s * 0.38, 0.15, -0.95, 0.07, 0.35, spikeM, 1.4, -s * 0.9); // 面頰冰晶
  hexPrism(head, 0.42, 0.5, 0.7, iceDeep, 0, 0.02, -0.4).scale.set(0.9, 1, 0.9); // 入面深色
  mbox(head, 0.78, 0.12, 1.2, armor, 0, 0.6, -0.55, 0.15); // 額頭盔甲
  mbox(head, 0.5, 0.1, 0.8, armorDark, 0, 0.5, -1.2, 0.15);
  mbox(head, 0.8, 0.03, 0.06, seam2, 0, 0.6, 0.02, 0.1);
  // 眉骨冰晶
  for (const s of [-1, 1]) crystal(head, s * 0.3, 0.45, -0.85, 0.09, 0.3, spikeM, -1.2, -s * 0.6);
  // 鼻尖冰晶
  crystal(head, 0, 0.3, -1.65, 0.1, 0.25, spikeM, -1.0, 0);
  // 眼：每邊 3 條發光斜縫
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const e = mbox(head, 0.04, 0.05, 0.22 - i * 0.04, eyeM, s * (0.47 - i * 0.02), 0.36 - i * 0.1, -0.85 + i * 0.1, 0.1);
    e.rotation.x = 0.35;
    e.rotation.y = s * 0.12;
  }
  // 上排牙（向下）
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const big = i === 1 || i === 4;
    cone(head, big ? 0.07 : 0.05, big ? 0.36 : 0.22, toothM, s * (0.26 - i * 0.02), -0.18 - (big ? 0.06 : 0), -0.75 - i * 0.16, PI, 0);
  }
  for (const x of [-0.1, 0.1]) cone(head, 0.05, 0.28, toothM, x, -0.18, -1.7, PI, 0);
  // 口入面發光
  mbox(head, 0.46, 0.08, 1.0, mouthGlow, 0, -0.18, -1.15, 0.2);
  // 下顎（會開合）
  const jaw = pivot(head, 0, -0.18, -0.35);
  hexPrism(jaw, 0.22, 0.36, 1.25, ice, 0, -0.14, -0.7).scale.set(1, 1, 0.6);
  mbox(jaw, 0.5, 0.08, 1.1, armorDark, 0, -0.32, -0.6, 0.15);
  mbox(jaw, 0.34, 0.05, 0.9, mouthGlow, 0, 0.0, -0.75, 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const big = i === 2 || i === 5;
    cone(jaw, big ? 0.065 : 0.045, big ? 0.32 : 0.2, toothM, s * (0.22 - i * 0.02), 0.06 + (big ? 0.06 : 0), -0.35 - i * 0.17, 0, 0);
  }
  crystal(jaw, 0, -0.3, -1.15, 0.08, 0.3, spikeM, -2.3, 0); // 下巴冰刺
  // 大冰晶角（向後掃）
  const horns = [];
  for (const s of [-1, 1]) {
    horns.push(crystal(head, s * 0.3, 0.55, -0.2, 0.14, 1.25, spikeM, 1.15, -s * 0.35));
    horns.push(crystal(head, s * 0.42, 0.35, -0.05, 0.1, 0.8, spikeM, 1.3, -s * 0.9));
    crystal(head, s * 0.5, 0.0, -0.3, 0.08, 0.6, spikeM, 1.45, -s * 1.35); // 腮刺
    crystal(head, s * 0.48, -0.2, -0.1, 0.06, 0.45, spikeM, 1.6, -s * 1.6);
  }
  crystal(head, 0, 0.62, -0.35, 0.12, 0.7, spikeM, 1.2, 0); // 中間冠
  // 冰霧呼吸
  const mist = particles(head, 50, { color: 0xbfe9ff, size: 0.35, opacity: 0.6, place: (i, t) => {
    const k = (i / 50 + t * 0.35) % 1;
    const a = i * 2.39;
    const r = 0.08 + k * 0.6;
    return [Math.cos(a) * r, -0.15 + Math.sin(a) * r * 0.6 + k * 0.2, -1.75 - k * 1.4];
  } });

  // ---- 身（一節節，S 形郁）----
  const N = 14;
  const segs = [];
  let parent = root;
  const backSpikes = [];
  for (let i = 0; i < N; i++) {
    const segLen = 0.5;
    const r = 0.52 - i * 0.03;
    const p = pivot(parent, 0, 0, i === 0 ? 0 : segLen);
    hexPrism(p, r * 1.02, r * 0.96, segLen * 0.98, ice, 0, 0, segLen / 2);
    hexPrism(p, r * 0.8, r * 0.75, segLen * 0.9, iceDeep, 0, -r * 0.05, segLen / 2);
    // 盔甲環 + 發光縫
    hexPrism(p, r * 1.14, r * 1.14, 0.16, i % 2 ? armorDark : armor, 0, 0, 0.1);
    hexPrism(p, r * 1.07, r * 1.07, 0.06, i % 2 ? seam2 : seam, 0, 0, 0.22);
    hexPrism(p, r * 1.05, r * 1.05, 0.05, i % 2 ? seam : seam2, 0, 0, 0.0);
    // 背刺（交替大細）
    const big = i % 2 === 0;
    backSpikes.push(crystal(p, 0, r * 0.85, 0.25, big ? 0.1 : 0.07, big ? 0.55 - i * 0.025 : 0.3, spikeM, 0.75, 0));
    // 兩邊細冰刺
    if (i < N - 2) for (const s of [-1, 1]) crystal(p, s * r * 0.95, r * 0.2, 0.3, 0.05, 0.22, spikeM, 0.9, -s * 1.2);
    // 肚：銀色鱗板
    mbox(p, r * 1.1, 0.06, segLen * 0.8, armor, 0, -r * 0.92, segLen / 2, 0.2);
    // 前鰭（第 1、5 節）：冰刀鰭
    if (i === 1 || i === 5) for (const s of [-1, 1]) {
      const f = crystal(p, s * r * 0.9, -r * 0.4, 0.2, 0.1, i === 1 ? 0.8 : 0.6, spikeM, 1.2, -s * 1.9);
      f.userData.fin = s;
      horns.push(f);
    }
    segs.push(p);
    parent = p;
  }
  // ---- 冰刀尾鰭 ----
  const tailP = pivot(parent, 0, 0, 0.5);
  crystal(tailP, 0, 0.05, 0, 0.16, 1.0, spikeM, 1.05, 0); // 上刀
  crystal(tailP, 0, -0.05, 0, 0.13, 0.7, spikeM, 2.2, 0); // 下刀
  for (const s of [-1, 1]) crystal(tailP, s * 0.05, 0, 0.05, 0.08, 0.5, spikeM, 1.57, -s * 0.5);
  mbox(tailP, 0.06, 0.6, 0.06, seam2, 0, 0.05, 0.25, 0.2).rotation.x = -0.5;

  // 成條身打斜少少，個頭擺最高
  root.rotation.x = -0.05;
  const seams = [seam, seam2];
  anims.push((t, m) => {
    const sp = 1.4 + m * 1.2;
    segs.forEach((p, i) => {
      p.rotation.y = Math.sin(t * sp - i * 0.6) * 0.26;
      p.rotation.x = Math.sin(t * sp * 0.6 - i * 0.5) * 0.07;
    });
    tailP.rotation.y = Math.sin(t * sp - N * 0.55) * 0.35;
    head.rotation.y = -Math.sin(t * sp + 0.55) * 0.12;
    head.rotation.x = Math.sin(t * 0.6) * 0.05;
    // 口：慢慢開合，間中大開（大約每 7 秒）
    const roar = Math.max(0, Math.sin(t * 0.9)) ** 6;
    jaw.rotation.x = -0.12 - Math.abs(Math.sin(t * 0.8)) * 0.12 - roar * 0.38;
    mouthGlow.emissiveIntensity = 1.2 + roar * 2.5;
    seams.forEach((s, i) => (s.emissiveIntensity = 1.6 + Math.sin(t * 2.2 + i * 1.5) * 0.8));
    eyeM.emissiveIntensity = 2.5 + Math.sin(t * 3.1) * 1.0;
    ice.emissiveIntensity = 0.28 + Math.sin(t * 1.3) * 0.08;
    backSpikes.forEach((b, i) => (b.scale.y = 1 + Math.sin(t * 2 - i * 0.6) * 0.06));
    mist(t);
  });
  return g;
}

export const DIVE_MODELS = {
  Fisch: fisch,
  'Candy Cane Shrimp': candyCaneShrimp,
  'Jingle Jellyfish': jingleJellyfish,
  'Gingerbread Crab': gingerbreadCrab,
  'Elf Seal Pup': elfSealPup,
  'Ornament Pufferfish': ornamentPufferfish,
  'Snowflake Seahorse': snowflakeSeahorse,
  'Present Turtle': presentTurtle,
  'Wreath Octopus': wreathOctopus,
  'Frosty Narwhal Calf': frostyNarwhalCalf,
  'Aurora Manta': auroraManta,
  'Abyssal Icejaw': abyssalIcejaw,
};
