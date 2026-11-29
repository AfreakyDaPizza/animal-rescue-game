// ❄️ Seasonal Shop 寵物模型（Issue #25 第 2 階段）：方塊（Roblox）風格，同 winterPets.js／tundraPets.js 一樣嘅做法
//   🐧 Penguin Chick（Rare）：灰色絨毛企鵝 BB，黑頭白面罩、細翼、紅頸巾，搖搖擺擺咁行
//   🦊 Arctic Fox Kit（Epic）：雪白北極狐 BB，大鬆毛尾、尖耳、黑鼻，冰晶閃粉；企定會撲嚟撲去
//   🐙 Luminous Cthulhu（Eternal，跟小朋友張圖）：深藍巨人身、魷魚頭 + 面觸手、蝙蝠翼、
//      全身發光閃電紋、發光爪同眼、星星閃粉 + 腳下光圈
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

// ================= 🐙 Luminous Cthulhu（Eternal）=================
function buildLuminousCthulhu() {
  const g = new THREE.Group();
  const root = pivot(g);
  const SKIN = material(0x2234a8, { roughness: 0.45 });
  const SKIN_D = material(0x152070, { roughness: 0.5 });
  const SKIN_L = material(0x3a52d0, { roughness: 0.4 });
  const VEIN = glowMat(0xbfe8ff, 2.2, { roughness: 0.2 }); // 發光閃電紋
  const VEIN2 = glowMat(0x9a7dff, 1.8, { roughness: 0.2 }); // 紫色紋
  const CLAW = glowMat(0xe3f6ff, 2.6, { roughness: 0.15 });
  const EYE = glowMat(0xffffff, 3.2);
  const MEMBRANE = new THREE.MeshStandardMaterial({ color: 0x9cc4ff, emissive: 0x4f7bff, emissiveIntensity: 1.1, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const sk = (p, w, h, d, m, x, y, z, r = 0.3) => mbox(p, w, h, d, m, x, y, z, r);
  // ⚡ 閃電紋：喺一個方塊面上畫一條條之字形（細長發光方塊）
  let veinSeed = 1;
  const veins = (parent, w, h, d, n, { faces = ['front', 'back', 'left', 'right'], m = VEIN, len = 0.26 } = {}) => {
    for (let k = 0; k < n; k++) {
      const face = faces[k % faces.length];
      const sd = veinSeed++ * 7.31;
      let u = (hash(sd) - 0.5) * 0.6;
      let v = 0.42 - hash(sd + 1) * 0.3; // 由上面開始向下爬
      let ang = -PI / 2 + (hash(sd + 2) - 0.5) * 1.0;
      const segs = 5 + Math.floor(hash(sd + 3) * 4);
      for (let i = 0; i < segs; i++) {
        ang = -PI / 2 + (hash(sd + 10 + i) - 0.5) * 2.2; // 好似閃電咁亂咁向下爬
        const L = len * Math.min(w, h, 1) * (0.7 + hash(sd + 20 + i) * 0.6);
        const du = Math.cos(ang) * L;
        const dv = Math.sin(ang) * L;
        const cu = u + du / 2;
        const cv = v + dv / 2;
        if (Math.abs(cu) > 0.47 || Math.abs(cv) > 0.47) break;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(L + 0.035, 0.04, 0.025), m);
        const W = face === 'left' || face === 'right' ? d : w;
        const px = cu * W;
        const py = cv * h;
        if (face === 'front') seg.position.set(px, py, -d / 2 - 0.006);
        else if (face === 'back') seg.position.set(-px, py, d / 2 + 0.006);
        else {
          seg.position.set((face === 'left' ? -1 : 1) * (w / 2 + 0.006), py, px);
          seg.rotation.y = PI / 2;
        }
        seg.rotation.z = ang * (face === 'back' ? -1 : 1);
        parent.add(seg);
        u += du / W;
        v += dv / h;
        // 間中開叉
        if (hash(sd + 30 + i) > 0.75 && i < segs - 1) {
          const b = seg.clone();
          b.scale.x = 0.6;
          b.rotation.z += 0.9;
          b.position.y -= 0.03;
          parent.add(b);
        }
      }
    }
  };
  const HIP_Y = 1.45;
  // 🦶 腳：粗大髀 + 小腿 + 大爪（3 隻發光爪）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.42, HIP_Y, 0.05);
    const thigh = sk(hip, 0.52, 0.72, 0.58, SKIN, 0, -0.3, 0, 0.35);
    veins(thigh, 0.52, 0.72, 0.58, 3);
    const knee = pivot(hip, 0, -0.66, 0);
    const shin = sk(knee, 0.44, 0.62, 0.48, SKIN_D, 0, -0.3, 0.02, 0.35);
    veins(shin, 0.44, 0.62, 0.48, 2);
    const foot = sk(knee, 0.58, 0.2, 0.7, SKIN, 0, -0.68, -0.1, 0.35);
    for (const k of [-1, 0, 1]) {
      sk(knee, 0.14, 0.14, 0.2, SKIN_L, k * 0.18, -0.7, -0.5, 0.4);
      cone(knee, 0.07, 0.22, CLAW, k * 0.18, -0.72, -0.64, -PI / 2, 0);
    }
    void foot;
    return { hip, knee };
  });
  // 身：大胸 + 腰 + 肚
  const torso = pivot(root, 0, HIP_Y, 0);
  const belly = sk(torso, 0.9, 0.55, 0.72, SKIN, 0, 0.3, 0, 0.35);
  veins(belly, 0.9, 0.55, 0.72, 4);
  const chest = pivot(torso, 0, 0.6, 0);
  const ch = sk(chest, 1.35, 0.85, 0.9, SKIN, 0, 0.42, 0, 0.32);
  veins(ch, 1.35, 0.85, 0.9, 7);
  veins(ch, 1.35, 0.85, 0.9, 3, { m: VEIN2, faces: ['front', 'back'] });
  // 💠 心口發光核心（青色寶石 + 紫光圈）
  const CORE = glowMat(0x4dfff0, 2.4, { roughness: 0.1 });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), CORE);
  core.scale.set(1, 1.3, 0.6);
  core.position.set(0, 0.5, -0.47);
  chest.add(core);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), VEIN2);
  coreRing.position.set(0, 0.5, -0.46);
  chest.add(coreRing);
  for (const s of [-1, 1]) {
    // 肩膊鱗甲（一級級）
    sk(chest, 0.5, 0.4, 0.62, SKIN_L, s * 0.72, 0.72, 0, 0.35);
    sk(chest, 0.36, 0.22, 0.5, SKIN, s * 0.82, 0.95, 0, 0.35);
  }
  // 💪 手：上臂 + 前臂 + 大爪手（指向前、發光爪）
  const arms = [-1, 1].map((s) => {
    const sh = pivot(chest, s * 0.86, 0.68, 0);
    sh.rotation.z = s * 0.18;
    const up = sk(sh, 0.4, 0.68, 0.42, SKIN, 0, -0.32, 0, 0.35);
    veins(up, 0.4, 0.68, 0.42, 3);
    const el = pivot(sh, 0, -0.64, 0);
    el.rotation.x = -0.35;
    const fo = sk(el, 0.42, 0.6, 0.44, SKIN_D, 0, -0.28, 0, 0.35);
    veins(fo, 0.42, 0.6, 0.44, 2);
    const hand = pivot(el, 0, -0.62, -0.02);
    hand.scale.setScalar(1.35);
    sk(hand, 0.5, 0.32, 0.46, SKIN, 0, -0.06, 0, 0.4);
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * 0.12;
      const f = pivot(hand, x, -0.18, -0.12);
      f.rotation.x = 0.5;
      sk(f, 0.1, 0.22, 0.12, SKIN_L, 0, -0.08, 0, 0.4);
      cone(f, 0.05, 0.2, CLAW, 0, -0.26, -0.02, PI + 0.3, 0);
    }
    const th = pivot(hand, -s * 0.27, -0.12, -0.08);
    th.rotation.z = -s * 0.6;
    sk(th, 0.11, 0.2, 0.12, SKIN_L, 0, -0.06, 0, 0.4);
    cone(th, 0.05, 0.18, CLAW, 0, -0.22, 0, PI, 0);
    return { sh, el };
  });
  // 🐙 頭：魷魚圓頂頭 + 一排鰭冠 + 發光眼 + 面觸手
  const neck = pivot(chest, 0, 0.88, -0.12);
  const head = pivot(neck, 0, 0.18, -0.08);
  head.scale.setScalar(1.05);
  const dome = sk(head, 0.86, 0.78, 0.8, SKIN, 0, 0.38, 0.04, 0.45);
  veins(dome, 0.86, 0.78, 0.8, 4, { faces: ['left', 'right', 'back'] });
  // 魷魚頭（mantle）：向後上斜嘅大頭殼，越後越窄
  const mantle = pivot(head, 0, 0.5, 0.3);
  mantle.rotation.x = 1.05;
  const m1 = sk(mantle, 0.78, 0.62, 0.74, SKIN, 0, 0.16, 0, 0.45);
  veins(m1, 0.78, 0.62, 0.74, 3, { faces: ['left', 'right', 'front'] });
  sk(mantle, 0.6, 0.5, 0.58, SKIN_L, 0, 0.6, 0.02, 0.45);
  sk(mantle, 0.38, 0.36, 0.38, SKIN, 0, 0.92, 0.04, 0.45);
  mbox(mantle, 0.08, 0.9, 0.06, VEIN2, 0, 0.5, -0.33, 0.4); // 頭殼中間一條紫光
  // 頭頂後面一條條尖鰭（好似張圖嘅頭冠）
  for (let i = 0; i < 4; i++) {
    const f = pivot(mantle, (i - 1.5) * 0.22, 0.5 - Math.abs(i - 1.5) * 0.1, 0.3);
    f.rotation.set(0.6, 0, (i - 1.5) * 0.4);
    cone(f, 0.09, 0.45, SKIN_D, 0, 0.2, 0, 0, 0);
  }
  for (const s of [-1, 1]) {
    const fin = pivot(head, s * 0.44, 0.48, 0.12);
    fin.rotation.set(0.3, 0, s * -0.9);
    cone(fin, 0.12, 0.55, SKIN_D, 0, 0.25, 0, 0, 0);
  }
  // 眉骨 + 斜斜發光眼（無眼珠，好似張圖）
  for (const s of [-1, 1]) {
    const brow = sk(head, 0.32, 0.11, 0.14, SKIN_D, s * 0.2, 0.47, -0.33, 0.3);
    brow.rotation.z = s * -0.35;
    const eye = mbox(head, 0.24, 0.11, 0.04, EYE, s * 0.19, 0.36, -0.36, 0.4);
    eye.rotation.z = s * -0.3;
  }
  // 面：口鼻位一嚿 + 觸手（一節節，會擺）
  sk(head, 0.62, 0.34, 0.5, SKIN_D, 0, 0.08, -0.12, 0.4);
  const tentacles = [];
  const TCOUNT = 7;
  for (let i = 0; i < TCOUNT; i++) {
    const a = ((i / (TCOUNT - 1)) - 0.5) * 2; // -1 … 1
    const base = pivot(head, a * 0.27, -0.02 - Math.abs(a) * 0.02, -0.3 + Math.abs(a) * 0.08);
    const segs = [];
    let p = base;
    const n = i === 3 ? 8 : 6 + (i % 2);
    for (let k = 0; k < n; k++) {
      const q = pivot(p, 0, k === 0 ? 0 : -0.15, 0);
      const s = 0.16 * (1 - k / (n + 1)) + 0.05;
      mbox(q, s, 0.18, s, k % 2 ? SKIN_L : SKIN, 0, -0.07, 0, 0.45);
      if (k % 2 === 0 && k > 0) mbox(q, s * 0.35, 0.05, 0.02, VEIN, 0, -0.07, -s / 2 - 0.005, 0.3); // 吸盤發光
      if (k === n - 1) mbox(q, s * 0.7, 0.06, s * 0.7, VEIN, 0, -0.17, 0, 0.4); // 尾尖發光
      segs.push(q);
      p = q;
    }
    base.rotation.z = a * 0.25;
    tentacles.push({ segs, ph: i * 0.9, a });
  }
  // 🦇 翼：背脊兩塊大蝙蝠翼（骨 + 發光膜）
  const WING_PTS = [[0, 0], [0.35, 0.55], [0.9, 1.25], [1.6, 1.55], [1.95, 1.15], [1.7, 0.75], [1.85, 0.35], [1.45, 0.05], [1.5, -0.35], [1.0, -0.45], [0.6, -0.25]];
  const wings = [-1, 1].map((s) => {
    const root2 = pivot(chest, s * 0.38, 0.75, 0.42);
    const w = pivot(root2, 0, 0, 0);
    w.scale.setScalar(1.25);
    const pts = WING_PTS.map(([x, y]) => [x * s, y]);
    const mem = slab(w, pts, 0.04, 0xffffff, { plane: 'front', bevel: 0.01, smooth: false, key: `cthulhuWing${s}` });
    mem.material = MEMBRANE;
    mem.rotation.y = -s * 0.5;
    // 翼骨
    for (const [x, y] of [[0.9, 1.25], [1.6, 1.55], [1.85, 0.35], [1.5, -0.35]]) {
      const len = Math.hypot(x, y);
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), SKIN_D);
      b.position.set((x * s) / 2, y / 2, 0);
      b.rotation.z = Math.atan2(y, x * s);
      const holder = pivot(w, 0, 0, 0);
      holder.rotation.y = -s * 0.5;
      holder.add(b);
      // 骨尾尖爪
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), CLAW);
      tip.position.set(x * s, y, 0);
      tip.rotation.z = Math.atan2(y, x * s) - PI / 2;
      holder.add(tip);
    }
    return w;
  });
  // ✨ 星星閃粉 + 腳下光圈
  const stars = sparkleCloud(g, 40, { color: 0xcfe9ff, size: 0.12, r: 2.0, h: 4.6, y0: 0.1, speed: 0.18, swirl: 0.45 });
  const stars2 = sparkleCloud(g, 16, { color: 0xb388ff, size: 0.1, r: 1.6, h: 4.0, y0: 0.3, speed: 0.12, swirl: -0.35 });
  const ring = glowRing(g, 2.4, 0x5c7cff, 0.55);
  g.userData.animate = (t, moving) => {
    const w = t * 4.2;
    const idle = 1 - moving;
    // 行：大步、手前後擺、身左右搖
    legs.forEach(({ hip, knee }, i) => {
      const sw = Math.sin(w + i * PI) * 0.45 * moving;
      hip.rotation.x = sw;
      knee.rotation.x = Math.max(0, -Math.sin(w + i * PI)) * 0.5 * moving;
    });
    root.position.y = Math.abs(Math.sin(w)) * 0.08 * moving;
    torso.rotation.y = Math.sin(w) * 0.08 * moving;
    const breathe = Math.sin(t * 1.4);
    chest.scale.set(1 + breathe * 0.015, 1 + breathe * 0.02, 1 + breathe * 0.015);
    arms.forEach(({ sh, el }, i) => {
      const s = i ? 1 : -1;
      sh.rotation.x = Math.sin(w + (i ? 0 : PI)) * 0.4 * moving + idle * (Math.sin(t * 0.8 + i) * 0.06 - 0.15);
      sh.rotation.z = -s * (0.18 + idle * 0.12 + Math.sin(t * 1.4) * 0.03);
      el.rotation.x = -0.35 - idle * 0.35;
    });
    // 翼：慢慢扇
    const flap = Math.sin(t * (moving ? 3 : 1.4)) * (moving ? 0.35 : 0.18);
    wings.forEach((wg, i) => (wg.rotation.y = (i ? -1 : 1) * (flap - 0.1)));
    // 觸手：一條條擺
    for (const tn of tentacles) tn.segs.forEach((q, k) => {
      q.rotation.x = Math.sin(t * 2.2 + tn.ph - k * 0.7) * 0.14 * (k + 1) * 0.5 - 0.05;
      q.rotation.z = Math.sin(t * 1.7 + tn.ph + k * 0.5) * 0.1;
    });
    head.rotation.y = Math.sin(t * 0.5) * 0.25 * idle;
    head.rotation.x = Math.sin(t * 0.8) * 0.05;
    // 紋同眼發光一閃閃（好似電流）
    const flick = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 3.7);
    VEIN.emissiveIntensity = 1.3 + flick * 1.0;
    VEIN2.emissiveIntensity = 1.2 + Math.sin(t * 2.3) * 0.6;
    EYE.emissiveIntensity = 2.6 + Math.sin(t * 2) * 0.8;
    CORE.emissiveIntensity = 2 + Math.sin(t * 3) * 0.9;
    coreRing.rotation.z = t * 0.8;
    core.rotation.y = t * 1.2;
    MEMBRANE.emissiveIntensity = 0.55 + Math.sin(t * 1.6) * 0.2;
    ring.material.opacity = 0.45 + Math.sin(t * 2) * 0.12;
    stars(t);
    stars2(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 4.1;
  g.scale.setScalar(1.55);
  return g;
}

export const SEASON_MODELS = {
  'Penguin Chick': buildPenguinChick,
  'Arctic Fox Kit': buildArcticFoxKit,
  'Luminous Cthulhu': buildLuminousCthulhu,
};
