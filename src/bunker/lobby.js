// ❄️ Snowy Bunker 大堂（Issue #33 小朋友：「you'll travel to the snowy bunker when you'll see something similar to the Halloween tower but
//   different so there will be a frozen stall, three platforms have from easy to hard, a class stall, and of course the train station to return」）
// 一個雪地軍事碉堡廣場（圓形，被混凝土防爆牆圍住）：
//   北：🟢🟡🔴 三個難度台（發光圓台 + 冰拱門 + 牌：幾多 km、最好紀錄）→ 企上去撳 E = 出發
//   西：🧊 Frozen Shop（冰屋攤位）；東：🎭 Class Stall（衣架 + 職業旗）
//   南：🚂 Jolly Train 月台（返 Hub）
//   中間：碉堡大閘（半埋落雪）、探射燈、油桶、沙包、冰柱
// 用法：const lobby = buildLobby(scene) → { group, boxes, update(time), padAt(pos), stallAt(pos), trainAt(pos), setPadText(mode, best) }

import * as THREE from 'three';
import { BUNKER_LOBBY as L, LOBBY_PADS, LOBBY_SHOP, LOBBY_CLASSES, LOBBY_TRAIN, RUN_MODES } from './shape.js';
import { M, GLOW, add, box, cyl, sphere, seeded, mergeStatic, buildHollyTrain } from '../winterModels.js';
import { makeSign, dynamicSign, THEMES } from '../signs.js';

const PI = Math.PI;
const concrete = () => M(0x8a9199, { roughness: 0.95 });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// 雪地（白 + 淡藍腳印紋）
const snowTex = () => canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#eef4fa';
  ctx.fillRect(0, 0, w, h);
  const r = seeded(7);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(${170 + r() * 40},${195 + r() * 30},${225 + r() * 25},${0.12 + r() * 0.2})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
});
// 混凝土牆（灰 + 縫 + 黃黑警告帶）
const wallTex = () => canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8e969e';
  ctx.fillRect(0, 0, w, h);
  const r = seeded(11);
  for (let i = 0; i < 1400; i++) {
    const g = 120 + r() * 50;
    ctx.fillStyle = `rgba(${g},${g + 4},${g + 10},0.35)`;
    ctx.fillRect(r() * w, r() * h, 2, 2);
  }
  ctx.fillStyle = 'rgba(40,45,50,0.5)';
  for (let y = 64; y < h; y += 64) ctx.fillRect(0, y, w, 2);
  ctx.fillRect(128, 0, 2, h);
  // 底部警告帶
  for (let x = -40; x < w + 40; x += 32) {
    ctx.fillStyle = '#f9a825';
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 16, h);
    ctx.lineTo(x + 36, h - 22);
    ctx.lineTo(x + 20, h - 22);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20,20,20,0.85)';
  ctx.fillRect(0, h - 24, w, 2);
});

export function buildLobby(scene) {
  const group = new THREE.Group();
  const live = new THREE.Group(); // 會郁嘅嘢（唔焊）
  group.add(live);
  scene.add(group);
  const boxes = [];
  const solid = (x, z, w, d, h, y0 = 0, extra = {}) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1: y0 + h, ...extra });
  const rand = seeded(2026);

  // ---------- 地面 ----------
  const st = snowTex();
  st.repeat.set(14, 14);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(L.r + 60, 64), new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 }));
  floor.rotation.x = -PI / 2;
  floor.position.set(L.x, 0, L.z);
  floor.receiveShadow = true;
  group.add(floor);
  // 中間一圈混凝土地台（掃咗雪）
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(20, 48), M(0x9aa3ab, { roughness: 0.9 }));
  plaza.rotation.x = -PI / 2;
  plaza.position.set(L.x, 0.02, L.z);
  plaza.receiveShadow = true;
  group.add(plaza);
  // 地台上面嘅黃線（直升機坪咁）
  const ring = new THREE.Mesh(new THREE.RingGeometry(17.6, 18.2, 64), M(0xf9a825, { roughness: 0.6 }));
  ring.rotation.x = -PI / 2;
  ring.position.set(L.x, 0.03, L.z);
  group.add(ring);

  // ---------- 防爆牆（一圈）----------
  const wt = wallTex();
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.92 });
  const SEG = 28;
  const WALL_H = 7.5;
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * PI * 2;
    const ax = Math.sin(a);
    const az = -Math.cos(a);
    // 南面留個缺口俾月台（a ≈ PI）
    const x = L.x + ax * (L.r + 1);
    const z = L.z + az * (L.r + 1);
    const segW = ((2 * PI * (L.r + 1)) / SEG) * 1.02;
    const w = new THREE.Mesh(new THREE.BoxGeometry(segW, WALL_H, 2), wallMat);
    w.position.set(x, WALL_H / 2, z);
    w.rotation.y = -a;
    w.castShadow = true;
    w.receiveShadow = true;
    group.add(w);
    // 雪頂
    add(group, box(segW, 0.35, 2.4), M(0xf5f9ff, { roughness: 0.95 }), x, WALL_H + 0.15, z, false).rotation.y = -a;
    // 撞牆：用細方塊沿牆排
    for (let k = -1; k <= 1; k++) {
      const px = x + Math.cos(a) * k * segW * 0.33;
      const pz = z + Math.sin(a) * k * segW * 0.33;
      solid(px, pz, 2.6, 2.6, WALL_H);
    }
    // 每 4 格一支探射燈柱
    if (i % 4 === 1) {
      const ix = L.x + ax * (L.r - 1.2);
      const iz = L.z + az * (L.r - 1.2);
      add(group, cyl(0.18, 0.22, 9, 8), M(0x37474f, { metalness: 0.6, roughness: 0.4 }), ix, 4.5, iz);
      const head = add(group, box(1.1, 0.7, 0.8), M(0x263238, { metalness: 0.5 }), ix, 9.2, iz);
      head.rotation.y = -a + PI;
      add(group, box(0.85, 0.5, 0.1), GLOW(0xfff8e1, 2.2), ix - ax * 0.45, 9.2, iz - az * 0.45, false).rotation.y = -a + PI;
    }
  }

  // ---------- 冰柱 + 雪堆（牆邊）----------
  for (let i = 0; i < 60; i++) {
    const a = rand() * PI * 2;
    const rr = L.r - 1.5 - rand() * 3;
    const k = 0.6 + rand() * 1.1;
    add(group, sphere(1, 10, 6), M(0xf4f8fd, { roughness: 0.95 }), L.x + Math.sin(a) * rr, 0, L.z - Math.cos(a) * rr, false).scale.set(1.8 * k, 0.6 * k, 1.3 * k);
  }

  // ---------- 中間：半埋落雪嘅碉堡大閘（裝飾）----------
  const bx = L.x;
  const bz = L.z - 8;
  add(group, box(9, 4.2, 5), concrete(), bx, 2.1, bz);
  add(group, box(9.6, 0.5, 5.6), M(0xf5f9ff), bx, 4.45, bz, false);
  add(group, box(5.4, 3.2, 0.3), M(0x546e7a, { metalness: 0.7, roughness: 0.35 }), bx, 1.6, bz + 2.6);
  for (let k = -2; k <= 2; k++) add(group, box(0.18, 3.0, 0.1), M(0x37474f, { metalness: 0.7 }), bx + k * 1.0, 1.6, bz + 2.78, false);
  add(group, box(0.6, 0.6, 0.12), GLOW(0xff1744, 2), bx + 3.6, 3.4, bz + 2.6, false);
  const doorSign = makeSign([{ text: '❄️ SNOWY BUNKER', size: 0.5 }, { text: 'Survive the Frozen City • reach the Safe Zone', size: 0.2, color: '#b3e5fc' }], 7, 1.6, THEMES.ice);
  doorSign.position.set(bx, 3.6, bz + 2.86);
  group.add(doorSign);
  solid(bx, bz, 9, 5, 4.5);
  // 沙包 + 油桶
  for (const [ox, oz] of [[-7, 0], [7, 0], [-7.5, 2], [7.5, 2]]) {
    add(group, box(1.6, 0.6, 0.8), M(0xbca37a, { roughness: 1 }), bx + ox, 0.3, bz + oz).rotation.y = rand();
    add(group, box(1.4, 0.55, 0.8), M(0xb09670, { roughness: 1 }), bx + ox, 0.85, bz + oz).rotation.y = rand();
  }
  for (const [ox, oz, c] of [[-10, 4, 0x1565c0], [-10.8, 5, 0xc62828], [10.5, 4.5, 0x2e7d32]]) {
    add(group, cyl(0.45, 0.45, 1.2, 12), M(c, { metalness: 0.4, roughness: 0.5 }), bx + ox, 0.6, bz + oz);
    solid(bx + ox, bz + oz, 0.9, 0.9, 1.2);
  }

  // ---------- 🟢🟡🔴 難度台 ----------
  const pads = [];
  for (const p of LOBBY_PADS) {
    const m = RUN_MODES[p.mode];
    const col = new THREE.Color(m.color);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    live.add(g);
    add(g, cyl(3.2, 3.5, 0.5, 32), M(0x455a64, { metalness: 0.5, roughness: 0.4 }), 0, 0.25, 0);
    const glow = add(g, cyl(2.7, 2.7, 0.08, 32), GLOW(col.getHex(), 1.6), 0, 0.52, 0, false);
    // 冰拱門
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.8, roughness: 0.15, metalness: 0.1, emissive: 0x4fc3f7, emissiveIntensity: 0.35 });
    for (const s of [-1, 1]) add(g, box(0.7, 5, 0.7), iceMat, s * 2.7, 2.5, -1.8);
    add(g, box(6.2, 0.8, 0.9), iceMat, 0, 5.2, -1.8);
    // 傳送光幕
    const veil = add(g, new THREE.PlaneGeometry(4.6, 4.4), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 2.7, -1.8, false);
    const sign = dynamicSign(5.2, 1.7);
    sign.mesh.position.set(0, 6.6, -1.8);
    g.add(sign.mesh);
    // 光柱
    const beam = add(g, cyl(2.6, 2.6, 14, 24, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 7.4, 0, false);
    beam.geometry = new THREE.CylinderGeometry(2.6, 2.6, 14, 24, 1, true);
    for (const s of [-1, 1]) solid(p.x + s * 2.7, p.z - 1.8, 0.8, 0.8, 5.6);
    pads.push({ ...p, g, glow, veil, sign, beam, col });
  }

  // ---------- 🧊 Frozen Shop（冰屋攤位，面向 +x）----------
  const shop = new THREE.Group();
  shop.position.set(LOBBY_SHOP.x, 0, LOBBY_SHOP.z);
  shop.rotation.y = PI / 2;
  live.add(shop);
  const ice = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92, emissive: 0x4fc3f7, emissiveIntensity: 0.25 });
  add(shop, box(6, 1.1, 1.4), ice, 0, 0.55, 0.6); // 櫃枱
  add(shop, box(6.4, 0.2, 1.8), M(0xf5f9ff), 0, 1.2, 0.6);
  for (const s of [-1, 1]) add(shop, box(0.5, 3.6, 0.5), ice, s * 2.9, 1.8, -1.2);
  add(shop, box(7, 0.4, 3.6), M(0xf5f9ff), 0, 3.8, -0.2); // 雪頂
  for (let i = 0; i < 9; i++) add(shop, cyl(0.02, 0.12, 0.6 + rand() * 0.6, 6), ice, -3.2 + i * 0.8, 3.3, 1.5, false).rotation.x = PI; // 冰柱
  add(shop, box(6, 3.4, 0.3), M(0x0d47a1, { roughness: 0.7 }), 0, 1.7, -1.5);
  // 貨架上嘅嘢：發光碎片 + 冰球
  for (let i = 0; i < 5; i++) add(shop, new THREE.OctahedronGeometry(0.22), GLOW([0x64ffda, 0xb388ff, 0x40c4ff, 0x69f0ae, 0xea80fc][i], 1.4), -2 + i, 1.55, 0.6, false);
  const shopSign = makeSign([{ text: '🧊 FROZEN SHOP', size: 0.5 }, { text: 'Spend ❄️ Ice Balls + 🍭 Candy Canes', size: 0.2, color: '#e1f5fe' }], 5.4, 1.4, THEMES.ice);
  shopSign.position.set(0, 4.8, 0.2);
  shop.add(shopSign);
  solid(LOBBY_SHOP.x - 0.3, LOBBY_SHOP.z, 2.6, 6.6, 3.8);

  // ---------- 🎭 Class Stall（面向 -x）----------
  const cls = new THREE.Group();
  cls.position.set(LOBBY_CLASSES.x, 0, LOBBY_CLASSES.z);
  cls.rotation.y = -PI / 2;
  live.add(cls);
  add(cls, box(6, 1.1, 1.4), M(0x5d4037, { roughness: 0.8 }), 0, 0.55, 0.6);
  add(cls, box(6.4, 0.2, 1.8), M(0xf5f9ff), 0, 1.2, 0.6);
  for (const s of [-1, 1]) add(cls, box(0.3, 3.8, 0.3), M(0x3e2723), s * 2.9, 1.9, -1.2);
  // 條紋帳篷頂
  for (let i = 0; i < 8; i++) add(cls, box(0.9, 0.25, 3.4), M(i % 2 ? 0xffffff : 0x7b1fa2), -3.15 + i * 0.9, 3.9, -0.1).rotation.x = -0.18;
  // 10 支職業旗
  const flagCols = [0x90caf9, 0xffeb3b, 0x69f0ae, 0xb388ff, 0xffb74d, 0x80cbc4, 0xcfd8dc, 0x8d6e63, 0x9575cd, 0xff7043];
  flagCols.forEach((c, i) => {
    add(cls, box(0.05, 1.4, 0.05), M(0x3e2723), -2.7 + i * 0.6, 2.2, -1.25, false);
    add(cls, box(0.45, 0.32, 0.03), M(c), -2.48 + i * 0.6, 2.75, -1.25, false);
  });
  const clsSign = makeSign([{ text: '🎭 CLASS STALL', size: 0.5 }, { text: '10 classes • pay with ❄️ Ice Balls', size: 0.2, color: '#f3e5f5' }], 5.4, 1.4, THEMES.purple);
  clsSign.position.set(0, 4.9, 0.2);
  cls.add(clsSign);
  solid(LOBBY_CLASSES.x + 0.3, LOBBY_CLASSES.z, 2.6, 6.6, 3.8);

  // ---------- 🚂 返程月台（南）----------
  const T = LOBBY_TRAIN;
  add(group, box(T.trackX1 - T.trackX0, 0.12, 3), M(0x6d6a68, { roughness: 1 }), L.x, 0.06, T.z + 4.5, false);
  for (const s of [-0.72, 0.72]) add(group, box(T.trackX1 - T.trackX0, 0.14, 0.11), M(0x9aa5ad, { metalness: 0.7, roughness: 0.35 }), L.x, 0.27, T.z + 4.5 + s, false);
  const sleepers = new THREE.InstancedMesh(box(0.32, 0.1, 2.1), M(0x5a3b22, { roughness: 0.9 }), Math.ceil((T.trackX1 - T.trackX0) / 0.8));
  const mx = new THREE.Matrix4();
  let n = 0;
  for (let x = T.trackX0; x < T.trackX1; x += 0.8) sleepers.setMatrixAt(n++, mx.makeTranslation(x, 0.15, T.z + 4.5));
  sleepers.count = n;
  group.add(sleepers);
  add(group, box(26, 0.9, 3.2), M(0xb0a99f, { roughness: 0.9 }), L.x, 0.45, T.z + 1.4); // 月台
  add(group, box(26, 0.05, 0.3), M(0xfdd835), L.x, 0.92, T.z + 2.85, false);
  boxes.push({ x0: L.x - 13, x1: L.x + 13, z0: T.z - 0.2, z1: T.z + 3.0, y0: 0, y1: 0.9 });
  // 月台上蓋
  for (const s of [-10, -3.5, 3.5, 10]) {
    add(group, cyl(0.12, 0.12, 4, 8), M(0x1f5a32, { metalness: 0.4 }), L.x + s, 2.9, T.z + 1.0);
    solid(L.x + s, T.z + 1.0, 0.3, 0.3, 5, 0.9);
  }
  add(group, box(25, 0.3, 4), M(0xc62828, { roughness: 0.6 }), L.x, 5.0, T.z + 1.6);
  add(group, box(25.4, 0.35, 4.3), M(0xf5f9ff), L.x, 5.3, T.z + 1.6, false);
  const tSign = makeSign([{ text: '🚂 JOLLY TRAIN', size: 0.5 }, { text: 'Back to the Hub • press E', size: 0.22, color: '#fff59d' }], 5.2, 1.3, THEMES.green);
  tSign.position.set(L.x, 3.9, T.z - 0.6);
  tSign.rotation.y = PI;
  group.add(tSign);
  const train = buildHollyTrain('JOLLY EXPRESS');
  train.rotation.y = -PI / 2; // 車頭向 +x
  train.position.set(L.x - 12, 0.34, T.z + 4.5);
  live.add(train);
  // 火車擋住
  boxes.push({ x0: L.x - 30, x1: L.x + 30, z0: T.z + 3.2, z1: T.z + 5.8, y0: 0, y1: 4 });

  // 焊埋唔郁嘅嘢
  mergeStatic(group, new Set([live, floor]));

  // ---------- 燈光 ----------
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x8ba3bd, 1.1);
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.6);
  sun.position.set(L.x + 30, 60, L.z + 20);
  sun.target.position.set(L.x, 0, L.z);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 140 });
  group.add(hemi, sun, sun.target);

  const near = (pos, x, z, r) => Math.hypot(pos.x - x, pos.z - z) < r;
  return {
    group,
    boxes,
    lights: { hemi, sun },
    padAt: (pos) => pads.find((p) => near(pos, p.x, p.z, 3.1)) || null,
    nearShop: (pos) => near(pos, LOBBY_SHOP.x + 2.2, LOBBY_SHOP.z, 3.6),
    nearClasses: (pos) => near(pos, LOBBY_CLASSES.x - 2.2, LOBBY_CLASSES.z, 3.6),
    nearTrain: (pos) => pos.z > T.z - 3 && pos.z < T.z + 3.5 && Math.abs(pos.x - L.x) < 13,
    setPadText(mode, best, locked = '') {
      const p = pads.find((q) => q.mode === mode);
      const m = RUN_MODES[mode];
      p?.sign.draw({ top: m.color, bottom: '#102030', border: '#0b1520', text: '#ffffff' }, [
        { text: `${m.emoji} ${m.name.toUpperCase()} • ${m.km} KM`, size: 0.42 },
        { text: locked || (best ? `Best: reached ${best}` : 'Stand here + press E'), size: 0.2, color: '#e3f2fd' },
      ]);
    },
    update(time) {
      for (const p of pads) {
        p.glow.material.emissiveIntensity = 1.2 + Math.sin(time * 2 + p.x) * 0.5;
        p.veil.material.opacity = 0.18 + Math.sin(time * 3 + p.x) * 0.08;
        p.beam.rotation.y = time * 0.3;
      }
      train.userData.animate?.(time, 0);
    },
    dispose() {
      scene.remove(group);
    },
  };
}
