// ❄️ Seasonal Shop 寵物模型（Issue #25 第 2 階段）：方塊（Roblox）風格，同 winterPets.js／tundraPets.js 一樣嘅做法
//   🐧 Penguin Chick（Rare）：灰色絨毛企鵝 BB，黑頭白面罩、細翼、紅頸巾，搖搖擺擺咁行
//   🦊 Arctic Fox Kit（Epic）：雪白北極狐 BB，大鬆毛尾、尖耳、黑鼻，冰晶閃粉；企定會撲嚟撲去
//   🐙 Luminous Cthulhu（Eternal）v2：浮喺半空嘅宇宙八爪魚（小朋友 2026-11-30 話舊款「very ugly」）
//   🦅 Frostfall Phoenix（Eternal，Season Pass tier 30 大獎）：北極光翼嘅冰鳳凰
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, slab } from './modelKit.js';

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
// 用指定物料嘅圓角方塊
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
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
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 四隻腳行路（對角一齊）
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}
// 會飄嘅閃粉（local 座標）
function sparkleCloud(parent, n, { color = 0xffffff, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * r * s.rr;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
// 地上一圈柔和光環（additive）
function glowRing(parent, r, color, opacity = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.position.y = 0.03;
  parent.add(m);
  return m;
}

// ================= 🐧 Penguin Chick（Rare）=================
function buildPenguinChick() {
  const g = new THREE.Group();
  const root = pivot(g);
  const DOWN = 0x9aa3ad; // 灰色絨毛
  const DOWN_L = 0xc3c9cf;
  const DOWN_D = 0x7d8791;
  const HEAD = 0x22262b;
  const MASK = 0xf8f8f4;
  const FOOT = 0x3b4148;
  const SCARF = 0xe53935;
  const SCARF_D = 0xb71c1c;
  // 腳（短短，行路一步步提起）
  const feet = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.17, 0.12, -0.02);
    box(p, 0.16, 0.12, 0.12, FOOT, 0, -0.04, 0, 0.4);
    for (const k of [-1, 0, 1]) box(p, 0.06, 0.05, 0.14, FOOT, k * 0.06, -0.09, -0.1, 0.4); // 三隻腳趾
    return p;
  });
  // 身：胖胖嘅絨毛波 + 淺色肚 + 一撮撮絨毛
  const body = pivot(root, 0, 0.5, 0);
  box(body, 0.72, 0.76, 0.66, DOWN, 0, 0, 0, 0.45);
  ball(body, 0.27, 0.3, 0.12, 0xb7bec6, 0, -0.06, -0.27);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const y = (hash(i) - 0.5) * 0.5;
    box(body, 0.16, 0.14, 0.16, i % 3 ? DOWN : DOWN_L, Math.cos(a) * 0.33, y, Math.sin(a) * 0.3, 0.5);
  }
  box(body, 0.22, 0.12, 0.18, DOWN_D, 0, -0.26, 0.33, 0.45); // 細尾
  // 翼（細細，郁嚟郁去）
  const wings = [-1, 1].map((s) => {
    const p = pivot(body, s * 0.36, 0.14, 0);
    const w = box(p, 0.08, 0.4, 0.2, DOWN_D, s * 0.03, -0.18, 0, 0.45);
    w.rotation.z = s * 0.12;
    box(p, 0.085, 0.12, 0.16, DOWN, s * 0.03, -0.02, 0, 0.45);
    return p;
  });
  // 頭：黑頭 + 白色面罩（企鵝 BB）
  const head = pivot(body, 0, 0.56, -0.02);
  box(head, 0.56, 0.5, 0.52, HEAD, 0, 0, 0, 0.48);
  for (let i = 0; i < 3; i++) box(head, 0.07, 0.13, 0.07, HEAD, (i - 1) * 0.07, 0.27 + (i === 1 ? 0.04 : 0), 0.04, 0.45).rotation.z = (i - 1) * -0.4; // 一撮呆毛
  // 白面罩：兩塊圓圓白色包住眼（企鵝 BB 個樣），中間一條黑色落到嘴
  for (const s of [-1, 1]) {
    ball(head, 0.16, 0.15, 0.025, MASK, s * 0.115, -0.03, -0.262);
  }
  cuteEyes(head, 0.12, -0.01, -0.29, 0.12);
  box(head, 0.09, 0.06, 0.12, 0x2b2b2b, 0, -0.13, -0.31, 0.35); // 細嘴
  for (const s of [-1, 1]) box(head, 0.07, 0.04, 0.02, 0xf8bbd0, s * 0.17, -0.1, -0.29, 0.4); // 面紅紅
  // 🧣 紅頸巾 + 吊出嚟嘅尾
  mbox(body, 0.6, 0.13, 0.56, material(SCARF), 0, 0.33, 0, 0.5);
  box(body, 0.14, 0.12, 0.08, SCARF_D, 0.17, 0.32, -0.29, 0.45); // 結
  const tail = pivot(body, 0.18, 0.3, -0.32);
  box(tail, 0.14, 0.3, 0.06, SCARF, 0, -0.14, 0, 0.4);
  box(tail, 0.145, 0.04, 0.065, SCARF_D, 0, -0.08, 0, 0.3);
  box(tail, 0.145, 0.04, 0.065, SCARF_D, 0, -0.2, 0, 0.3);
  g.userData.animate = (t, moving) => {
    const w = t * 8;
    // 搖搖擺擺：身左右擰、腳一步步
    body.rotation.z = Math.sin(w) * 0.14 * moving + Math.sin(t * 1.3) * 0.03;
    root.position.y = Math.abs(Math.sin(w)) * 0.05 * moving;
    feet[0].position.y = 0.12 + Math.max(0, Math.sin(w)) * 0.08 * moving;
    feet[1].position.y = 0.12 + Math.max(0, -Math.sin(w)) * 0.08 * moving;
    // 翼：行就拍拍；企定間中開心拍兩下
    const happy = (1 - moving) * Math.max(0, Math.sin(t * 0.8) - 0.85) * 6;
    wings.forEach((p, i) => (p.rotation.z = (i ? -1 : 1) * (0.15 + Math.abs(Math.sin(w)) * 0.35 * moving + Math.abs(Math.sin(t * 18)) * 0.6 * happy)));
    head.rotation.y = Math.sin(t * 0.7) * 0.25 * (1 - moving);
    head.rotation.z = Math.sin(t * 1.1) * 0.06;
    tail.rotation.x = Math.sin(t * 3) * 0.15 + 0.1 * moving;
  };
  g.userData.move = 'walk';
  g.userData.height = 1.45;
  g.scale.setScalar(1.6);
  return g;
}

// ================= 🦊 Arctic Fox Kit（Epic）=================
function buildArcticFoxKit() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xf7f9fb;
  const FUR_S = 0xdde6ee; // 陰影位淺藍灰
  const INNER = 0xf4b6c2;
  const NOSE = 0x1d1d1f;
  const BODY_Y = 0.55;
  const legs = [[-0.17, -0.3], [0.17, -0.3], [-0.17, 0.32], [0.17, 0.32]].map(([x, z]) => {
    const hip = pivot(root, x, BODY_Y - 0.08, z);
    box(hip, 0.17, 0.4, 0.18, FUR, 0, -0.18, 0, 0.42);
    box(hip, 0.19, 0.1, 0.22, 0xcfd8e3, 0, -0.4, -0.02, 0.45); // 肉掌（淺灰藍，雪地上睇得清楚）
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.46, 0.42, 0.88, FUR, 0, 0, 0, 0.45);
  box(body, 0.38, 0.14, 0.7, FUR_S, 0, -0.18, 0, 0.45);
  for (let i = 0; i < 8; i++) box(body, 0.14, 0.1, 0.16, FUR, (hash(i) - 0.5) * 0.3, 0.21, (hash(i + 5) - 0.5) * 0.6, 0.5); // 背脊鬆毛
  // 胸口一大嚿鬆毛
  const chest = box(body, 0.42, 0.38, 0.22, 0xffffff, 0, 0.02, -0.42, 0.5);
  chest.rotation.x = -0.2;
  // 大鬆毛尾（幾節，尾尖淺藍）
  const tail = pivot(body, 0, 0.08, 0.42);
  tail.rotation.x = -0.55;
  const tailSegs = [];
  let tp = tail;
  const sizes = [0.2, 0.28, 0.34, 0.36, 0.33, 0.26];
  sizes.forEach((s, i) => {
    const n = pivot(tp, 0, 0, i === 0 ? 0 : 0.15);
    n.rotation.x = i === 0 ? 0 : 0.1;
    box(n, s, s, 0.3, i === sizes.length - 1 ? 0xffffff : i % 2 ? FUR : 0xeef3f7, 0, 0, 0.12, 0.4);
    tailSegs.push(n);
    tp = n;
  });
  // 頭
  const neck = pivot(body, 0, 0.18, -0.4);
  const head = pivot(neck, 0, 0.2, -0.08);
  box(head, 0.5, 0.42, 0.42, FUR, 0, 0, 0, 0.45);
  for (const s of [-1, 1]) box(head, 0.14, 0.18, 0.22, 0xffffff, s * 0.27, -0.08, 0.02, 0.5); // 面頰鬆毛
  box(head, 0.24, 0.18, 0.26, FUR, 0, -0.08, -0.28, 0.42); // 尖嘴
  box(head, 0.09, 0.07, 0.06, NOSE, 0, -0.03, -0.42, 0.4);
  box(head, 0.1, 0.02, 0.02, 0x9e9e9e, 0, -0.14, -0.41, 0.3); // 口
  cuteEyes(head, 0.12, 0.06, -0.215, 0.13, { iris: 0x3e2723 });
  for (const s of [-1, 1]) box(head, 0.07, 0.04, 0.02, 0xf8bbd0, s * 0.18, -0.06, -0.215, 0.4); // 面紅紅
  const ears = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.15, 0.2, 0.02);
    e.rotation.z = s * -0.18;
    cone(e, 0.12, 0.3, material(FUR, { flatShading: true }), 0, 0.14, 0);
    cone(e, 0.04, 0.1, material(0x9aa5b1, { flatShading: true }), 0, 0.255, 0.005); // 耳尖灰灰
    cone(e, 0.07, 0.2, material(INNER, { flatShading: true }), 0, 0.11, -0.05);
    return e;
  });
  // ❄️ 冰晶頸圈（細細粒）+ 霜閃粉
  const ICE = glowMat(0x81d4fa, 1.2, { roughness: 0.1 });
  for (let i = 0; i < 5; i++) {
    const a = -PI / 2 + ((i - 2) / 4) * PI * 0.9;
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), ICE);
    c.scale.y = 1.6;
    c.position.set(Math.cos(a) * 0.2, -0.17, Math.sin(a) * 0.18);
    head.add(c);
  }
  const sparkle = sparkleCloud(g, 16, { color: 0xe1f5fe, size: 0.06, r: 0.8, h: 1.4, y0: 0.1, speed: 0.3, swirl: 0.8 });
  g.userData.animate = (t, moving) => {
    walkLegs(legs, t, moving, 10, 0.55);
    // 企定：間中伏低再撲（玩雪）
    const cycle = (t * 0.35) % 1;
    const crouch = cycle < 0.15 ? Math.sin((cycle / 0.15) * PI * 0.5) : cycle < 0.22 ? 1 : 0;
    const jump = cycle >= 0.22 && cycle < 0.34 ? Math.sin(((cycle - 0.22) / 0.12) * PI) : 0;
    const idle = 1 - moving;
    root.position.y = Math.abs(Math.sin(t * 10)) * 0.05 * moving + (jump * 0.35 - crouch * 0.1) * idle;
    root.rotation.x = (crouch * 0.12 - jump * 0.18) * idle;
    tailSegs.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 3 - i * 0.6) * 0.22;
      s.rotation.x = (i === 0 ? 0 : 0.12) + crouch * 0.08 * idle;
    });
    head.rotation.z = Math.sin(t * 0.9) * 0.2 * idle * (1 - crouch); // 歪頭
    head.rotation.x = crouch * 0.25 * idle;
    ears.forEach((e, i) => (e.rotation.x = Math.sin(t * 2.3 + i) * 0.08));
    ICE.emissiveIntensity = 1.0 + Math.sin(t * 2.5) * 0.35;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.35;
  g.scale.setScalar(1.55);
  return g;
}

// ================= 🐙 Luminous Cthulhu（Eternal）v2 =================
// 小朋友 2026-11-30：「very ugly」→ 成隻重做：浮喺半空嘅宇宙八爪魚
//   大圓頭（深紫藍 + 發光螺旋斑點）、一對大發光眼、頭頂皇冠鰭、兩邊魷魚鰭（會撥）、
//   8 條粗觸手（每條 10 節 pivot，波浪 + 尾尖捲起，每節一圈發光吸盤環）、腳下光圈 + 宇宙光環 + 星星
function buildLuminousCthulhu() {
  const g = new THREE.Group();
  const float = pivot(g, 0, 2.3, 0); // 浮喺半空（animate 上下）
  const body = pivot(float); // 郁嗰陣向前傾
  const SKIN = new THREE.MeshStandardMaterial({ color: 0x5b3fe0, emissive: 0x2a1080, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.05 });
  const SKIN_D = new THREE.MeshStandardMaterial({ color: 0x3a26a8, emissive: 0x1a0a60, emissiveIntensity: 0.3, roughness: 0.35 });
  const BELLY = new THREE.MeshStandardMaterial({ color: 0x8f7cff, emissive: 0x4a30c0, emissiveIntensity: 0.35, roughness: 0.3 });
  const TEAL = glowMat(0x40fff0, 1.6, { roughness: 0.2 });
  const MAG = glowMat(0xff4fd8, 1.6, { roughness: 0.2 });
  const CYAN = glowMat(0x7fd8ff, 1.8, { roughness: 0.2 });
  const EYE = glowMat(0x9ffff0, 1.6, { roughness: 0.1 });
  const PUPIL = material(0x07051a, { roughness: 0.2 });
  const IRIS = glowMat(0xffd24a, 1.6, { roughness: 0.15 }); // 金色虹膜
  const FIN = new THREE.MeshStandardMaterial({ color: 0x6a4cff, emissive: 0x7a3cff, emissiveIntensity: 0.9, roughness: 0.3, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const RING = glowMat(0x5ff7ff, 1.4, { roughness: 0.2 });

  // ---- 頭（mantle）：向後傾嘅大圓頭 ----
  const head = pivot(body, 0, 3.0, 0.1);
  head.rotation.x = 0.28; // 頂向後
  ball(head, 1.55, 1.95, 1.6, 0, 0, 1.0, 0.15, SKIN);
  // 頭頂一圈圈發光弧紋（好似星雲）
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.2 - i * 0.32, 0.045, 6, 40, PI * 1.25), i === 1 ? MAG : TEAL);
    arc.position.set(0, 2.1 - i * 0.05 + i * 0.25, 0.25);
    arc.rotation.set(-PI / 2 + 0.25, 0, PI * (0.9 + i * 0.4));
    arc.castShadow = false;
    head.add(arc);
  }
  // 面（前面）：下半截闊啲、淺色
  ball(body, 1.45, 1.15, 1.35, 0, 0, 2.55, -0.05, SKIN);
  ball(body, 1.0, 0.75, 0.8, 0, 0, 2.2, -0.62, BELLY);
  // 發光斑點：頭表面螺旋排（青／粉紅）
  const spots = [];
  for (let i = 0; i < 46; i++) {
    const k = i / 46;
    const th = i * 2.399; // 黃金角
    const ph = 0.25 + k * 2.2; // 由頂向下
    const nx = Math.sin(ph) * Math.cos(th);
    const nz = Math.sin(ph) * Math.sin(th);
    const ny = Math.cos(ph);
    if (nz < -0.55 && ny < 0.2) continue; // 唔好擋塊面
    const m = i % 3 === 0 ? MAG : TEAL;
    const r = 0.08 + hash(i) * 0.1;
    const sp = ball(head, r * 1.6, r * 1.6, r * 0.6, 0, nx * 1.55, 1.0 + ny * 1.94, 0.15 + nz * 1.6, m);
    sp.lookAt(new THREE.Vector3(nx * 4, 1.0 + ny * 4, 0.15 + nz * 4));
    sp.castShadow = false;
    spots.push(sp);
  }
  // 頭頂皇冠鰭（5 支發光尖刺，中間最高）
  const crest = pivot(head, 0, 2.55, 0.45);
  crest.scale.setScalar(1.45);
  [[-0.6, 0.7, -0.45], [-0.3, 1.0, -0.2], [0, 1.3, 0], [0.3, 1.0, 0.2], [0.6, 0.7, 0.45]].forEach(([x, h, rz], i) => {
    const sp = cone(crest, 0.17, h, i === 2 ? MAG : FIN, x, h / 2 - 0.15, Math.abs(x) * 0.2, 0.2, rz, 6);
    cone(crest, 0.07, 0.25, CYAN, x + Math.sin(-rz) * h * 0.5, h - 0.1, Math.abs(x) * 0.2 + 0.08, 0.2, rz, 6);
    sp.castShadow = false;
  });
  // 兩邊魷魚鰭（會撥）
  const fins = [-1, 1].map((s) => {
    const f = pivot(head, s * 1.35, 1.3, 0.35);
    const shape = [[0, 0], [0.9, 0.55], [1.55, 0.25], [1.75, -0.25], [1.2, -0.55], [0.4, -0.35]];
    const fin = slab(f, shape.map(([x, y]) => [x * s, y]), 0.06, 0x6a4cff, { plane: 'front', bevel: 0.02, key: `cthFin${s}`, extra: FIN });
    fin.material = FIN;
    fin.rotation.y = s * 0.5;
    // 鰭邊發光條
    for (let i = 0; i < 4; i++) ball(f, 0.06, 0.06, 0.06, 0, s * (0.5 + i * 0.35), 0.35 - i * 0.12, s * -0.25 * i * 0.3, i % 2 ? MAG : CYAN);
    return { f, s };
  });
  // 👀 大眼：發光眼白 + 直立瞳孔 + 眼眉骨
  const eyes = [-1, 1].map((s) => {
    const e = pivot(body, s * 0.62, 2.95, -1.0);
    ball(e, 0.46, 0.5, 0.3, 0, 0, 0, 0, SKIN_D); // 眼窩
    ball(e, 0.4, 0.44, 0.22, 0, 0, 0, -0.09, EYE);
    ball(e, 0.26, 0.3, 0.06, 0, 0, 0, -0.27, IRIS);
    const pu = ball(e, 0.08, 0.24, 0.06, 0, 0, 0, -0.31, PUPIL);
    ball(e, 0.06, 0.06, 0.03, 0, s * -0.12, 0.15, -0.35, glowMat(0xffffff, 3)); // 反光
    const brow = mbox(body, 0.75, 0.14, 0.3, SKIN_D, s * 0.62, 3.42, -1.0, 0.4);
    brow.rotation.z = s * -0.22;
    return { e, pu };
  });
  // 口附近一圈短鬚觸手（4 條細）
  const whiskers = [];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.32;
    const w = pivot(body, x, 1.95, -0.95);
    for (let k = 0; k < 3; k++) {
      const seg = ball(w, 0.1 - k * 0.022, 0.18, 0.1 - k * 0.022, 0, 0, -0.16 - k * 0.3, 0, k === 2 ? TEAL : SKIN);
      seg.castShadow = false;
    }
    whiskers.push({ w, ph: i * 0.9 });
  }

  // 🐙 8 條大觸手：一條 10 節 pivot 鏈；每節係一粒膠囊（重疊，所以睇落係一條順滑嘅觸手，唔係一粒粒波波）
  const N = 10;
  const SEG = 0.42;
  const capGeos = new Map();
  const cap = (r) => {
    const k = r.toFixed(3);
    if (!capGeos.has(k)) {
      const geo = new THREE.CapsuleGeometry(r, SEG * 1.05, 4, 12);
      geo.rotateX(PI / 2);
      geo.translate(0, 0, SEG / 2);
      capGeos.set(k, geo);
    }
    return capGeos.get(k);
  };
  const tentacles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    const base = pivot(body, Math.sin(a) * 0.95, 1.75, Math.cos(a) * 0.95);
    base.rotation.y = a; // 本地 +z 向外
    const chain = [];
    let parent = base;
    for (let k = 0; k < N; k++) {
      const p = pivot(parent, 0, 0, k === 0 ? 0 : SEG);
      const r = 0.34 * (1 - k / (N + 0.8)) + 0.04;
      const seg = new THREE.Mesh(cap(r), SKIN);
      seg.castShadow = k < 6;
      p.add(seg);
      // 下面一排發光吸盤 + 每 3 節一圈光環
      const suck = ball(p, r * 0.42, 0.035, r * 0.42, 0, 0, -r * 0.92, SEG / 2, k % 3 === 1 ? MAG : CYAN);
      suck.castShadow = false;
      // 上面一條發光線（沿住觸手）
      const line = mbox(p, 0.06, 0.04, SEG * 1.3, TEAL, 0, r * 0.97, SEG / 2, 0.1);
      line.castShadow = false;
      if (k % 3 === 1) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.03, 6, 18), RING);
        ring.position.z = SEG / 2;
        ring.castShadow = false;
        p.add(ring);
      }
      chain.push(p);
      parent = p;
    }
    // 尾尖發光
    ball(parent, 0.1, 0.1, 0.1, 0, 0, 0, SEG + 0.02, i % 2 ? MAG : TEAL);
    tentacles.push({ base, chain, ph: i * 0.85, a });
  }
  // 中間下面發光核心
  const core = ball(body, 0.45, 0.3, 0.45, 0, 0, 1.6, 0, glowMat(0xff7cf0, 2.0));
  core.castShadow = false;

  // 🌌 宇宙光環：一圈斜斜嘅光環 + 頭後面一個大光圈
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: 0x40fff0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.y = 3.3;
  halo.rotation.x = PI / 2 - 0.35;
  halo.castShadow = false;
  float.add(halo);
  const halo2 = halo.clone();
  halo2.material = halo.material.clone();
  halo2.material.color.set(0xff8cf0);
  halo2.scale.setScalar(1.12);
  halo2.rotation.x = PI / 2 + 0.25;
  float.add(halo2);
  // 星星
  const stars = sparkleCloud(float, 70, { color: 0xbff8ff, size: 0.11, r: 3.6, h: 6, y0: -0.5, speed: 0.12, swirl: 0.35 });
  const stars2 = sparkleCloud(float, 40, { color: 0xff9cf2, size: 0.1, r: 2.8, h: 5, y0: 0.3, speed: 0.17, swirl: -0.45 });
  const ring = glowRing(g, 3.4, 0x7c4dff, 0.55);

  let lastT = 0;
  let swim = 0;
  g.userData.animate = (t, moving) => {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    swim += (moving - swim) * Math.min(1, dt * 3);
    // 浮：上下 + 郁嗰陣一下下「噴」（觸手收埋再撐開）
    const pulse = Math.sin(t * 2.6);
    float.position.y = 2.3 + Math.sin(t * 1.1) * 0.22 + swim * pulse * 0.18;
    body.rotation.x = swim * -0.22;
    body.rotation.z = Math.sin(t * 0.7) * 0.04;
    tentacles.forEach(({ chain, ph, a }) => {
      const spread = 0.62 + swim * (0.2 + pulse * 0.3); // 郁：開合推進
      chain.forEach((p, k) => {
        const kk = k / (N - 1);
        // 第 0 節：向外 + 向下；中間一路向下垂，尾段向外捲起（好似問號）
        const wave = Math.sin(t * 1.7 - k * 0.55 + ph) * (0.1 + kk * 0.2);
        if (k === 0) p.rotation.x = spread + Math.sin(t * 1.3 + ph) * 0.12;
        else if (k < 5) p.rotation.x = 0.16 + wave;
        else p.rotation.x = -0.34 * (1 - swim * 0.4) + wave + Math.sin(t * 0.9 + ph) * 0.08;
        p.rotation.y = Math.sin(t * 1.1 + ph + k * 0.4) * 0.08 * (1 + kk);
      });
    });
    whiskers.forEach(({ w, ph }) => (w.rotation.x = Math.sin(t * 2.2 + ph) * 0.25));
    fins.forEach(({ f, s }) => (f.rotation.z = s * Math.sin(t * 2.0) * (0.25 + swim * 0.2)));
    crest.rotation.z = Math.sin(t * 0.9) * 0.05;
    // 眼：周圍望 + 眨眼
    const look = Math.sin(t * 0.45) * 0.07;
    const blink = (t % 5.3) < 0.12 ? 0.15 : 1;
    eyes.forEach(({ e, pu }) => {
      pu.position.x = look;
      e.scale.y = blink;
    });
    // 發光閃
    TEAL.emissiveIntensity = 1.4 + Math.sin(t * 2.3) * 0.6;
    MAG.emissiveIntensity = 1.4 + Math.sin(t * 2.3 + 2) * 0.6;
    CYAN.emissiveIntensity = 1.6 + Math.sin(t * 3.1) * 0.5;
    RING.emissiveIntensity = 1.1 + Math.sin(t * 1.7 + 1) * 0.5;
    EYE.emissiveIntensity = 2.2 + Math.sin(t * 1.5) * 0.4;
    FIN.emissiveIntensity = 0.7 + Math.sin(t * 1.9) * 0.25;
    halo.rotation.z = t * 0.3;
    halo2.rotation.z = -t * 0.22;
    halo.material.opacity = 0.55 + Math.sin(t * 2) * 0.2;
    halo2.material.opacity = 0.45 + Math.sin(t * 2 + 1.5) * 0.2;
    ring.material.opacity = 0.45 + Math.sin(t * 2) * 0.12;
    stars(t);
    stars2(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 7.6;
  g.scale.setScalar(1.15);
  return g;
}

// ================= 🦅 Frostfall Phoenix（Eternal，Season Pass tier 30 大獎）v2 =================
// 唔好似白鴿：修長有力嘅鳳凰／鷹身（直立嘅窄胸、S 形頸、鷹頭：眉骨、勾形水晶喙、兇猛發光眼）、
// 好高嘅冰晶頭冠、一對向上 V 字拱起嘅大翼（覆羽、次級飛羽、長初級飛羽一層層，羽尖向上彎、強烈發光）、
// 深冰藍底 + 飽和北極光色（深青 → 翠綠 → 紫）、好長向下再向上捲嘅尾羽、胸前發光核心、頭後光環
function buildFrostfallPhoenix() {
  const g = new THREE.Group();
  const body = pivot(g, 0, 0, 0);
  const STD = (c, e, k, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: k, roughness: 0.3, ...extra });
  const ICE = STD(0x3f8fe0, 0x1658d8, 0.35, { metalness: 0.15 }); // 深冰藍
  const ICE_L = STD(0x9fd6ff, 0x2f9bff, 0.4); // 淺冰藍（胸、面）
  const BONE = STD(0x7cc4ff, 0x2a8cff, 0.5, { metalness: 0.25 }); // 翼前緣（骨，冰藍）
  const CRYSTAL = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x4fd8ff, emissiveIntensity: 1.4, roughness: 0.08, metalness: 0.25, flatShading: true });
  const EYE = glowMat(0x2affea, 1.1);
  const GOLD = STD(0xffe08a, 0xffa000, 0.55, { metalness: 0.5, roughness: 0.25 }); // 金色勾喙
  const CORE = glowMat(0x8ffcff, 3.0);
  // 北極光（羽根 → 羽尖）：深青、翠綠、青藍、藍、紫、紫紅
  const HUES = [0x00a7a0, 0x00c46a, 0x009dff, 0x3a52ff, 0x7a2cff, 0xc21cff];
  const AUR = HUES.map((c) => STD(new THREE.Color(c).multiplyScalar(0.55), c, 0.55, { side: THREE.DoubleSide }));
  const TIP = HUES.map((c) => STD(new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.35), c, 2.2, { side: THREE.DoubleSide }));
  const hueAt = (u) => Math.max(0, Math.min(HUES.length - 1, Math.round(u * (HUES.length - 1))));

  // 一條羽毛：葉形塊片（向後 +z），羽尖向上彎（bend）；最尾一截發光
  const featherGeoKey = (L, W, up) => `phx|${L.toFixed(2)}|${W.toFixed(2)}|${up.toFixed(2)}`;
  function feather(parent, L, W, hueU, up = 0.35, x = 0, y = 0, z = 0, glowTip = true) {
    const pts = [[0, 0.05], [W * 0.45, -L * 0.12], [W * 0.55, -L * 0.5], [W * 0.32, -L * 0.85], [0, -L], [-W * 0.22, -L * 0.86], [-W * 0.42, -L * 0.5], [-W * 0.32, -L * 0.1]];
    const f = slab(parent, pts, 0.05, 0xffffff, { plane: 'flat', bevel: 0.015, key: featherGeoKey(L, W, up), extra: AUR[hueAt(hueU)], bend: (px, py) => up * (py / L) ** 2 * L * 0.35 });
    f.position.set(x, y, z);
    f.castShadow = false;
    if (!glowTip) return f;
    // 羽尖發光：同一個彎法（bend）嘅細葉形，貼住羽毛最尾 35%
    const tipPts = [[0, -L * 0.6], [W * 0.42, -L * 0.7], [W * 0.31, -L * 0.86], [0, -L - 0.02], [-W * 0.21, -L * 0.87], [-W * 0.36, -L * 0.7]];
    const tip = slab(parent, tipPts, 0.06, 0xffffff, { plane: 'flat', bevel: 0.012, key: `phxTip|${L.toFixed(2)}|${W.toFixed(2)}|${up.toFixed(2)}`, extra: TIP[hueAt(Math.min(1, hueU + 0.2))], bend: (px, py) => up * (py / L) ** 2 * L * 0.35 });
    tip.position.set(x, y + 0.015, z);
    tip.castShadow = false;
    return f;
  }

  // ---- 身：直立、窄、向尾收窄 ----
  const torso = pivot(body, 0, 0, 0);
  torso.rotation.x = -0.45; // 胸向上挺
  ball(torso, 0.46, 0.72, 0.56, 0, 0, 0.4, -0.2, ICE_L); // 胸（窄、高）
  ball(torso, 0.48, 0.55, 0.85, 0, 0, 0.15, 0.35, ICE); // 背
  ball(torso, 0.3, 0.34, 0.75, 0, 0, 0.05, 1.05, ICE); // 尾根（收窄）
  // 胸前冰鱗
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3 - (r % 2); c++) {
    const d = mbox(torso, 0.15, 0.15, 0.05, ICE, (c - (r % 2 ? 0.5 : 1)) * 0.2, 0.55 - r * 0.18, -0.74 + r * 0.03, 0.25);
    d.rotation.set(-0.2, 0, PI / 4);
    d.castShadow = false;
  }
  // 💠 胸前發光核心（轉緊嘅菱形水晶 + 光暈）
  const corePivot = pivot(torso, 0, 0.42, -0.82);
  const coreGem = cone(corePivot, 0.16, 0.36, CORE, 0, 0.09, 0, 0, 0, 4);
  const coreGem2 = cone(corePivot, 0.16, 0.36, CORE, 0, -0.09, 0, PI, 0, 4);
  coreGem.castShadow = coreGem2.castShadow = false;
  const coreGlow = glowRing(corePivot, 0.55, 0x7ff8ff, 0.7);
  coreGlow.rotation.set(0, 0, 0);
  coreGlow.position.set(0, 0, 0.05);

  // ---- S 形頸 ----
  const n1 = pivot(torso, 0, 0.75, -0.45);
  n1.rotation.x = 0.35; // 向前
  ball(n1, 0.27, 0.42, 0.27, 0, 0, 0.3, 0, ICE_L);
  const n2 = pivot(n1, 0, 0.55, 0);
  n2.rotation.x = -0.75; // 向上向後
  ball(n2, 0.23, 0.4, 0.23, 0, 0, 0.3, 0, ICE);
  const n3 = pivot(n2, 0, 0.55, 0);
  n3.rotation.x = 0.55; // 頭再向前
  // ---- 鷹頭 ----
  const head = pivot(n3, 0, 0.2, -0.1);
  head.scale.setScalar(1.45);
  head.name = 'phxHead';
  ball(head, 0.28, 0.29, 0.5, 0, 0, 0.04, -0.06, ICE); // 長長嘅鷹頭
  ball(head, 0.2, 0.12, 0.3, 0, 0, -0.13, -0.26, ICE_L); // 下巴
  ball(head, 0.22, 0.14, 0.26, 0, 0, -0.04, 0.22, ICE_L); // 後腦羽
  // 眉骨（有角度：兇猛）
  [-1, 1].forEach((s) => {
    const brow = mbox(head, 0.09, 0.06, 0.34, ICE, s * 0.25, 0.15, -0.24, 0.3);
    brow.rotation.set(-0.15, s * -0.2, s * -0.5); // 向前向中間斜落：皺眉、有氣勢
    // 斜斜嘅發光眼
    const eye = mbox(head, 0.05, 0.075, 0.24, EYE, s * 0.27, 0.07, -0.2, 0.4);
    eye.rotation.set(0, s * -0.3, s * 0.45);
    eye.castShadow = false;
  });
  // 勾形水晶喙：上喙（長，尾段向下勾）+ 下喙
  const beak = pivot(head, 0, 0.02, -0.5);
  const upper = cone(beak, 0.15, 0.55, GOLD, 0, 0.02, -0.24, -PI / 2 + 0.1, 0, 6);
  const hook = cone(beak, 0.08, 0.26, GOLD, 0, -0.08, -0.53, -PI / 2 - 1.2, 0, 6);
  const lower = cone(beak, 0.09, 0.3, GOLD, 0, -0.12, -0.14, -PI / 2 + 0.3, 0, 6);
  upper.castShadow = hook.castShadow = lower.castShadow = false;
  // 好高、向後掃嘅冰晶頭冠
  const crest = pivot(head, 0, 0.22, 0.12);
  const plumes = [];
  [[-0.14, 1.1, 0.25], [0.14, 1.1, -0.25], [-0.07, 1.6, 0.12], [0.07, 1.6, -0.12], [0, 2.0, 0], [-0.2, 0.75, 0.4], [0.2, 0.75, -0.4]].forEach(([x, L, ry], i) => {
    const pl = pivot(crest, x, 0, 0);
    pl.rotation.set(-1.05 + i * 0.02, ry, 0); // 向上後掃
    const c1 = cone(pl, 0.075, L, CRYSTAL, 0, L / 2, 0, 0, 0, 4);
    c1.castShadow = false;
    const tip = cone(pl, 0.05, L * 0.3, TIP[5 - (i % 3)], 0, L * 0.92, 0, 0, 0, 4);
    tip.castShadow = false;
    plumes.push({ pl, i });
  });
  // 頭後光環 + 冰刺
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 56), new THREE.MeshBasicMaterial({ color: 0x3ff2ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(0, 0.35, 0.55);
  halo.rotation.x = -0.25;
  halo.castShadow = false;
  head.add(halo);
  const haloSpikes = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const sp = cone(halo, 0.04, 0.24, i % 2 ? TIP[0] : CRYSTAL, Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0, 0, a - PI / 2, 4);
    sp.castShadow = false;
    haloSpikes.push(sp);
  }

  // ---- 翼：膊頭向上 V 字；骨（前緣厚 + 冰晶）→ 前臂 → 手 ----
  const wings = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 0.38, 0.5, 0.05);
    const arm = pivot(sh, 0, 0, 0);
    const fore = pivot(arm, s * 1.45, 0, 0);
    const hand = pivot(fore, s * 1.35, 0, 0);
    // 骨（前緣）：粗膠囊 + 一排冰晶
    [[arm, 1.5, 0.17], [fore, 1.4, 0.14], [hand, 1.15, 0.11]].forEach(([seg, L, r], si) => {
      const bone = new THREE.Mesh(new THREE.CapsuleGeometry(r, L, 4, 10), BONE);
      bone.rotation.z = PI / 2;
      bone.position.x = s * L / 2;
      seg.add(bone);
      for (let k = 0; k < 3; k++) {
        const c = cone(seg, 0.07 + (2 - si) * 0.015, 0.36, CRYSTAL, s * (0.25 + k * L * 0.33), r * 0.8, -r * 0.6, -0.9, s * -0.3, 4);
        c.castShadow = false;
      }
    });
    // 覆羽（兩層，短、深色）
    const coverts = (seg, L, n, len, u0, y0) => {
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1);
        const f = pivot(seg, s * (0.15 + u * (L - 0.25)), y0, 0.08);
        f.rotation.y = -s * 0.08;
        feather(f, len, 0.42, u0 + u * 0.12, 0.15, 0, 0, 0, false);
      }
    };
    // 飛羽：次級（前臂）、初級（手，散開 + 好長）、三級（膊）
    const flight = (seg, L, n, len0, len1, u0, u1, fan0, fan1, up) => {
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1);
        const f = pivot(seg, s * (0.1 + u * (L - 0.15)), -0.05 - k * 0.004, 0.12);
        f.rotation.y = -s * (fan0 + (fan1 - fan0) * u);
        f.rotation.z = s * 0.1;
        feather(f, len0 + (len1 - len0) * u, 0.5, u0 + (u1 - u0) * u, up);
      }
    };
    flight(arm, 1.5, 5, 1.5, 1.8, 0.0, 0.15, 0.0, 0.05, 0.25);
    flight(fore, 1.4, 6, 2.0, 2.3, 0.2, 0.45, 0.05, 0.18, 0.35);
    flight(hand, 1.15, 7, 2.6, 3.3, 0.5, 1.0, 0.3, 1.25, 0.6);
    coverts(arm, 1.5, 5, 0.85, 0.0, 0.07);
    coverts(fore, 1.4, 5, 1.0, 0.25, 0.07);
    coverts(hand, 1.15, 4, 0.9, 0.55, 0.06);
    return { sh, arm, fore, hand, s };
  });

  // ---- 尾：7 條長尾羽，向下再向上捲（4 節），尾尖發光眼紋 ----
  const tails = [];
  for (let i = 0; i < 7; i++) {
    const off = (i - 3) / 3;
    const root = pivot(torso, off * 0.22, 0.02, 1.55);
    root.rotation.y = off * 0.55;
    const segs = [];
    let parent = root;
    const L = [0.9, 0.95, 0.9, 0.8].map((x) => x * (1.15 - Math.abs(off) * 0.25));
    for (let k = 0; k < 4; k++) {
      const p = pivot(parent, 0, 0, k === 0 ? 0 : L[k - 1]);
      feather(p, L[k] + 0.25, 0.42 - k * 0.04, 0.15 + k * 0.2 + Math.abs(off) * 0.15, 0.05);
      segs.push(p);
      parent = p;
    }
    // 尾尖：發光眼紋（光環 + 核心）
    const eye = pivot(parent, 0, 0.05, L[3] + 0.05);
    ball(eye, 0.24, 0.05, 0.3, 0, 0, 0, 0, TIP[5]).castShadow = false; // 尾尖眼紋：紫邊
    ball(eye, 0.13, 0.07, 0.16, 0, 0, 0.02, 0, TIP[1]).castShadow = false; // 翠綠心
    tails.push({ segs, ph: i * 0.55, off });
  }
  // 爪（收埋）
  const legs = [-1, 1].map((s) => {
    const l = pivot(torso, s * 0.22, -0.2, 0.25);
    mbox(l, 0.1, 0.5, 0.1, BONE, 0, -0.25, 0, 0.4);
    for (let k = -1; k <= 1; k++) cone(l, 0.04, 0.22, CRYSTAL, k * 0.07, -0.52, -0.08, -PI / 2, 0, 4).castShadow = false;
    return l;
  });

  // ✨ 雪花 + 北極光閃粉 + 光尾
  const flakes = sparkleCloud(g, 50, { color: 0xe8fdff, size: 0.09, r: 3.0, h: 4, y0: -1.8, speed: -0.18, swirl: 0.3 });
  const aur = sparkleCloud(g, 45, { color: 0x3dffb0, size: 0.11, r: 2.6, h: 3.4, y0: -1.2, speed: 0.22, swirl: -0.5 });
  const aur2 = sparkleCloud(g, 40, { color: 0xb26bff, size: 0.11, r: 2.4, h: 3.4, y0: -1.0, speed: 0.15, swirl: 0.6 });
  const TRAIL_N = 70;
  const tp = new Float32Array(TRAIL_N * 3);
  const tc = new Float32Array(TRAIL_N * 3);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false;
  g.add(trail);
  const tcol = [0x00ffb0, 0x00c8ff, 0x9a4cff, 0xffffff].map((c) => new THREE.Color(c));
  for (let i = 0; i < TRAIL_N; i++) tc.set([tcol[i % 4].r, tcol[i % 4].g, tcol[i % 4].b], i * 3);
  const ring = glowRing(g, 2.4, 0x3fd8ff, 0.45);

  g.userData.animate = (t, moving) => {
    const flying = g.userData.flying !== false;
    const ph = t * 1.9;
    const flap = Math.sin(ph) + 0.3 * Math.sin(ph * 2);
    wings.forEach(({ sh, fore, hand, s }) => {
      if (flying) {
        // V 字向上拱：平時翼高，落拍時壓低
        sh.rotation.z = s * (0.42 + flap * 0.42);
        sh.rotation.y = s * 0.1;
        fore.rotation.z = s * (-0.12 + Math.sin(ph - 0.7) * 0.25);
        hand.rotation.z = s * (0.12 + Math.sin(ph - 1.3) * 0.3);
      } else {
        // 企定：翼高舉（好似展示），慢慢郁
        sh.rotation.z = s * (0.9 + Math.sin(t * 1.1) * 0.06);
        sh.rotation.y = s * -0.35;
        fore.rotation.z = s * -0.35;
        hand.rotation.z = s * 0.25;
      }
    });
    body.position.y = flying ? -flap * 0.1 : 1.1;
    torso.rotation.x = flying ? -0.3 + Math.sin(ph) * 0.03 : -0.45;
    legs.forEach((l) => (l.rotation.x = flying ? 1.1 : 0));
    n1.rotation.x = 0.35 + Math.sin(t * 1.2) * 0.04;
    n3.rotation.x = 0.55 - Math.sin(t * 1.2) * 0.05;
    head.rotation.y = Math.sin(t * 0.55) * 0.1;
    plumes.forEach(({ pl, i }) => (pl.rotation.z = Math.sin(t * 2.1 + i) * 0.05));
    tails.forEach(({ segs, ph: p, off }) => {
      // 向下再向上捲：頭兩節向下，後兩節向上，波浪
      const w = (k) => Math.sin(t * 1.5 + p - k * 0.7);
      segs[0].rotation.x = 0.4 + w(0) * 0.06;
      segs[1].rotation.x = 0.25 + w(1) * 0.1;
      segs[2].rotation.x = -0.45 + w(2) * 0.14;
      segs[3].rotation.x = -0.6 + w(3) * 0.18;
      segs[0].rotation.y = Math.sin(t * 1.1 + p) * 0.05;
    });
    // 發光：北極光波浪由翼根行去羽尖
    TIP.forEach((m, i) => (m.emissiveIntensity = 1.6 + Math.max(0, Math.sin(t * 2.4 - i * 0.8)) * 1.6));
    AUR.forEach((m, i) => (m.emissiveIntensity = 0.45 + Math.max(0, Math.sin(t * 2.4 - i * 0.8 + 0.5)) * 0.45));
    CRYSTAL.emissiveIntensity = 1.2 + Math.sin(t * 2.6) * 0.4;
    CORE.emissiveIntensity = 2.6 + Math.sin(t * 3.2) * 0.8;
    EYE.emissiveIntensity = 3 + Math.sin(t * 4) * 0.5;
    corePivot.rotation.y = t * 1.6;
    coreGlow.material.opacity = 0.5 + Math.sin(t * 3.2) * 0.2;
    halo.rotation.z = t * 0.45;
    halo.material.opacity = 0.65 + Math.sin(t * 2) * 0.2;
    haloSpikes.forEach((sp, i) => sp.scale.setScalar(0.8 + Math.max(0, Math.sin(t * 3 - i * 0.7)) * 0.6));
    for (let i = 0; i < TRAIL_N; i++) {
      const k = (i / TRAIL_N + t * 0.35) % 1;
      tp[i * 3] = Math.sin(i * 2.3 + t) * 0.6 * k + Math.sin(i * 7.1) * 0.4 * k;
      tp[i * 3 + 1] = body.position.y - 0.4 + Math.cos(i * 3.7) * 0.5 * k - k * 0.9;
      tp[i * 3 + 2] = 3.2 + k * 3.6;
    }
    tg.attributes.position.needsUpdate = true;
    trail.visible = flying;
    ring.visible = !flying;
    flakes(t);
    aur(t);
    aur2(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.userData.height = 3.2;
  g.scale.setScalar(1.45);
  return g;
}

export const SEASON_MODELS = {
  'Penguin Chick': buildPenguinChick,
  'Arctic Fox Kit': buildArcticFoxKit,
  'Luminous Cthulhu': buildLuminousCthulhu,
  'Frostfall Phoenix': buildFrostfallPhoenix,
};
