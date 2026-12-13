// ❄️ Seasonal Shop 寵物模型（Issue #25 第 2 階段）：方塊（Roblox）風格，同 winterPets.js／tundraPets.js 一樣嘅做法
//   🐧 Penguin Chick（Rare）：灰色絨毛企鵝 BB，黑頭白面罩、細翼、紅頸巾，搖搖擺擺咁行
//   🦊 Arctic Fox Kit（Epic）：雪白北極狐 BB，大鬆毛尾、尖耳、黑鼻，冰晶閃粉；企定會撲嚟撲去
//   🐙 Luminous Cthulhu（Eternal）v3：企起身嘅翼魔怪獸（八爪魚頭 + 觸手鬍鬚 + 蝙蝠翼 + 閃電紋；Issue #26 小朋友：「it's a monster」）
//   🦅 Frostfall Phoenix（Eternal，Season Pass tier 30 大獎）：北極光翼嘅冰鳳凰
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃

import * as THREE from 'three';
import { specialK } from './petAnim.js'; // 🐾 Issue #39：簽名動作
import { box, pivot, material, cuteEyes, ball, slab } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, longTail, SIDE } from './animals30.js'; // 🐾 Issue #39：公仔款
import { liveEyes, blink, sig, sp, bump, jumpK, smooth } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作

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
  const eyes = liveEyes(head, 0.12, -0.01, -0.285, 0.14);
  box(head, 0.09, 0.06, 0.12, 0x2b2b2b, 0, -0.13, -0.31, 0.35); // 細嘴
  for (const s of [-1, 1]) box(head, 0.07, 0.04, 0.02, 0xf8bbd0, s * 0.17, -0.1, -0.29, 0.4); // 面紅紅
  // 🧣 紅頸巾 + 吊出嚟嘅尾
  mbox(body, 0.6, 0.13, 0.56, material(SCARF), 0, 0.33, 0, 0.5);
  box(body, 0.14, 0.12, 0.08, SCARF_D, 0.17, 0.32, -0.29, 0.45); // 結
  const tail = pivot(body, 0.18, 0.3, -0.32);
  box(tail, 0.14, 0.3, 0.06, SCARF, 0, -0.14, 0, 0.4);
  box(tail, 0.145, 0.04, 0.065, SCARF_D, 0, -0.08, 0, 0.3);
  box(tail, 0.145, 0.04, 0.065, SCARF_D, 0, -0.2, 0, 0.3);
  // 🐾 Issue #39 簽名動作：伏低用個肚喺雪地上滑（翼向後、腳踢踢），再企返起身拍翼；跳：拍翼
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const slide = k < 0 ? 0 : bump(k, 0.02, 0.8);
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
    root.rotation.x = -slide * 1.25; // 打橫伏低（頭向前）
    root.position.y += slide * 0.3;
    root.position.z = -Math.sin((k < 0 ? 0 : k) * PI) * 0.6 * s;
    head.rotation.x = slide * 1.0; // 抬頭望前
    feet.forEach((f, i) => (f.rotation.x = slide * (-1.2 + Math.sin(t * 14 + i * PI) * 0.3)));
    const flapK = Math.max(jk, k < 0 ? 0 : bump(k, 0.8, 1));
    wings.forEach((pp, i) => (pp.rotation.z = (i ? -1 : 1) * ((i ? -1 : 1) * pp.rotation.z * (1 - slide) + slide * 1.2 + Math.abs(Math.sin(t * 20)) * 0.8 * flapK)));
    blink(eyes, t, 0.6);
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 1.45;
  g.scale.setScalar(1.6);
  return g;
}

// ================= 🦊 Arctic Fox Kit（Epic）=================
// Issue #39（2026-12-13）：公仔款狐狸 BB（quad：超大頭、大眼識眨、面紅、大尖耳、好鬆大尾），冰晶頸圈 + 霜閃粉照舊。
// 簽名動作：追住自己條大尾轉兩個圈，暈暈地坐低；企定間中伏低玩雪（共用小動作）
function buildArcticFoxKit() {
  const FUR = 0xf7f9fb;
  const FUR_S = 0xdde6ee;
  const ICE = glowMat(0x81d4fa, 1.2, { roughness: 0.1 });
  let sparkle = null;
  const g = quad({
    fur: FUR, legH: 0.32, legW: 0.15, legPos: [0.15, -0.24, 0.28], legOpts: { foot: 0xcfd8e3 },
    body: { w: 0.54, h: 0.48, d: 0.84, y: 0.52 }, belly: FUR_S,
    neck: [0.7, -0.42], headAt: [0.08, -0.1], walkSpeed: 11, amp: 0.55, height: 1.25, blink: 0.6, tailSpeed: 3, tailAmp: 0.16,
    more(p) {
      const B = p.B;
      box(p.neck, 0.56, 0.42, 0.36, 0xffffff, 0, -0.06, 0.05, 0.48); // 胸口鬆毛
      const H = headBox(p.head, 0.72, 0.6, 0.54, FUR);
      const fz = H.fz(0, -0.14);
      box(p.head, 0.28, 0.18, 0.22, FUR, 0, -0.15, fz - 0.07, 0.45); // 細尖嘴
      ball(p.head, 0.06, 0.045, 0.04, 0x1d1d1f, 0, -0.09, fz - 0.18);
      mouth(p.head, 0, -0.22, fz - 0.15, 0.03);
      for (const s of [-1, 1]) ball(p.head, 0.11, 0.14, 0.13, 0xffffff, s * 0.36, -0.13, H.z + 0.05); // 面頰鬆毛
      p.eyes = eyes2(p.head, H, 0.18, 0.06, 0.1, { iris: 0x3e2723, turn: 0.25 });
      blush2(p.head, H, 0.27, -0.1, 0.065);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.21, 0.26, H.z + 0.04, 0.24, 0.32, FUR, 0xf4b6c2, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.3, back: 0x9aa5b1, key: 'afk' }));
      // ❄️ 冰晶頸圈
      for (let i = 0; i < 5; i++) {
        const a = -PI / 2 + ((i - 2) / 4) * PI * 0.9;
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), ICE);
        c.scale.y = 1.6;
        c.position.set(Math.cos(a) * 0.24, -0.06, 0.05 + Math.sin(a) * 0.2);
        p.neck.add(c);
      }
      // 好鬆大尾：一嚿嚿越嚟越大，尾尖白
      longTail(p, B.y + 0.08, B.d / 2 - 0.02, 4, 0.18, 0.15, 0.22, (i) => (i % 2 ? FUR_S : FUR), -0.25, 0.65);
      ball(p.tail[3], 0.22, 0.22, 0.27, 0xffffff, 0, 0, 0.24);
      sparkle = sparkleCloud(p.g, 12, { color: 0xe1f5fe, size: 0.05, r: 0.55, h: 1.0, y0: 0.1, speed: 0.3, swirl: 0.8 });
      p.anim = (t, moving, info) => {
        const s = sig(info);
        const k = sp(info);
        const spin = k < 0 ? 0 : smooth((k - 0.05) / 0.6);
        const dizzy = k < 0 ? 0 : bump(k, 0.6, 1);
        p.root.rotation.y = -spin * PI * 4;
        p.root.position.y += Math.abs(Math.sin(spin * PI * 4)) * 0.06 * s;
        p.neck.rotation.y = 0.6 * Math.sin(spin * PI) ; // 回頭望住條尾
        p.tail.forEach((q) => (q.rotation.y += 0.5 * Math.sin(spin * PI)));
        // 暈暈：坐低、個頭打圈
        p.root.rotation.x = dizzy * 0.3;
        p.legs.forEach((l) => !l.front && (l.hip.rotation.x += dizzy * 0.9));
        p.head.rotation.z = Math.sin(t * 6) * 0.2 * dizzy;
        ICE.emissiveIntensity = 1.0 + Math.sin(t * 2.5) * 0.35;
        sparkle(t);
      };
    },
  });
  g.userData.signature = true;
  g.scale.setScalar(1.65);
  return g;
}

// ================= 🐙 Luminous Cthulhu（Eternal）v3 =================
// 小朋友 Issue #26（2026-12-01）：「the Cthulhu is very very ugly it's a monster btw」+ #25 嗰張參考圖
// → 唔再係浮喺半空嘅八爪魚，而係一隻企起身行路嘅大怪獸：
//   八爪魚頭（後面脹大嘅 mantle）、面下一排觸手「鬍鬚」、兇狠斜眼（發白藍光）、
//   好大隻嘅胸膊同手臂、發光大爪、肩膊尖刺、背脊一對大蝙蝠翼（發光翼骨邊），
//   深藍皮膚上面一條條白藍閃電紋（會閃），腳下藍色光圈 + 電火花
function buildLuminousCthulhu() {
  const g = new THREE.Group();
  const rig = pivot(g); // 成隻（行路上下彈）
  const SKIN = new THREE.MeshStandardMaterial({ color: 0x1d2c78, emissive: 0x0a1446, emissiveIntensity: 0.45, roughness: 0.42, metalness: 0.05 });
  const SKIN_D = new THREE.MeshStandardMaterial({ color: 0x111a4c, emissive: 0x060c2e, emissiveIntensity: 0.4, roughness: 0.5 });
  const SKIN_L = new THREE.MeshStandardMaterial({ color: 0x2c47b0, emissive: 0x10238a, emissiveIntensity: 0.4, roughness: 0.38 });
  const VEIN = glowMat(0xb8f2ff, 2.2, { roughness: 0.2 }); // ⚡ 閃電紋
  const CLAW = glowMat(0xeafcff, 2.6, { roughness: 0.15 });
  const EYE = glowMat(0xffffff, 3.2, { roughness: 0.1 });
  const EYE_HALO = glowMat(0x6fd8ff, 2.2, { roughness: 0.1 });
  const MEMB = new THREE.MeshStandardMaterial({ color: 0x141d58, emissive: 0x2140c8, emissiveIntensity: 0.35, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });

  // 由 a 去 b 嘅一條棒（xy 平面），z = 前後
  const rod = (parent, a, b, thick, mat, z = 0, depth = thick) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = mbox(parent, len + thick * 0.6, thick, depth, mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, 0.45);
    m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    m.castShadow = false;
    return m;
  };
  // ⚡ 一條之字閃電（喺 parent 嘅 xy 平面，z 前面）
  let boltSeed = 1;
  const bolt = (parent, x, y, z, len, ang = -PI / 2, segs = 4, width = 0.07) => {
    let px = x;
    let py = y;
    const step = len / segs;
    for (let i = 0; i < segs; i++) {
      const jitter = (hash(boltSeed++) - 0.5) * 1.3;
      const a = ang + jitter;
      const nx = px + Math.cos(a) * step;
      const ny = py + Math.sin(a) * step;
      rod(parent, [px, py], [nx, ny], width, VEIN, z, 0.05);
      px = nx;
      py = ny;
    }
  };
  // 發光尖爪（錐形）
  const clawCone = (parent, x, y, z, r, h, rx, rz) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), CLAW);
    c.position.set(x, y, z);
    c.rotation.set(rx, 0, rz);
    c.castShadow = false;
    parent.add(c);
    return c;
  };

  // ================= 🦵 腳 =================
  const hips = pivot(rig, 0, 2.65, 0.1);
  mbox(hips, 1.7, 0.75, 1.1, SKIN_D, 0, 0, 0, 0.3);
  const legs = [-1, 1].map((s) => {
    const hip = pivot(hips, s * 0.62, -0.05, 0);
    mbox(hip, 1.02, 1.35, 1.08, SKIN, 0, -0.62, 0, 0.38); // 大髀（粗）
    bolt(hip, s * 0.12, -0.2, -0.56, 1.0, -PI / 2, 3, 0.06);
    bolt(hip, -s * 0.1, -0.25, 0.56, 0.9, -PI / 2, 3, 0.05); // 後面
    const knee = pivot(hip, 0, -1.25, 0);
    ball(knee, 0.42, 0.38, 0.42, 0, 0, 0, 0, SKIN_D);
    mbox(knee, 0.82, 1.2, 0.86, SKIN, 0, -0.58, 0.08, 0.38); // 小腿
    bolt(knee, 0, -0.15, -0.36, 0.9, -PI / 2, 3, 0.05);
    const ankle = pivot(knee, 0, -1.15, 0.12);
    mbox(ankle, 0.92, 0.36, 1.3, SKIN_D, 0, -0.08, -0.25, 0.3); // 大腳板
    for (let k = -1; k <= 1; k++) clawCone(ankle, k * 0.3, -0.1, -0.98, 0.1, 0.5, -PI / 2 + 0.25, 0);
    clawCone(ankle, 0, 0, 0.42, 0.08, 0.35, PI / 2 - 0.3, 0); // 後爪
    return { hip, knee, ankle, s };
  });

  // ================= 💪 身 =================
  const torso = pivot(rig, 0, 2.9, 0.1);
  torso.rotation.x = -0.18; // 向前寒背
  mbox(torso, 1.55, 1.05, 1.05, SKIN, 0, 0.45, 0, 0.35); // 肚
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) mbox(torso, 0.48, 0.28, 0.12, SKIN_L, s * 0.27, 0.15 + r * 0.33, -0.55, 0.45); // 腹肌
  mbox(torso, 2.5, 1.55, 1.45, SKIN, 0, 1.55, 0.05, 0.3); // 大胸
  for (const s of [-1, 1]) {
    const pec = mbox(torso, 1.05, 0.85, 0.3, SKIN_L, s * 0.58, 1.7, -0.68, 0.45); // 胸肌
    pec.rotation.y = s * 0.12;
  }
  // 胸口發光核心 + 由核心射出嘅閃電
  ball(torso, 0.26, 0.26, 0.12, 0, 0, 1.55, -0.86, EYE).castShadow = false;
  ball(torso, 0.4, 0.4, 0.08, 0, 0, 1.55, -0.83, EYE_HALO).castShadow = false;
  [0.3, 1.2, 2.0, 2.8, -0.6].forEach((a, i) => bolt(torso, Math.cos(a) * 0.3, 1.55 + Math.sin(a) * 0.3, -0.85, 0.9 + (i % 2) * 0.3, a, 3, 0.055));
  bolt(torso, -0.35, 0.95, -0.62, 0.8, -PI / 2 - 0.3, 3, 0.05);
  bolt(torso, 0.35, 0.95, -0.62, 0.8, -PI / 2 + 0.3, 3, 0.05);
  for (let i = 0; i < 4; i++) cone(torso, 0.16, 0.6 - i * 0.08, SKIN_D, 0, 2.15 - i * 0.48, 0.78, PI / 2 - 0.6, 0, 5).castShadow = false; // 背脊尖刺
  // 背脊都有閃電（由後面睇都見到）
  bolt(torso, -0.55, 2.1, 0.8, 1.3, -PI / 2 - 0.25, 4, 0.06);
  bolt(torso, 0.55, 2.1, 0.8, 1.3, -PI / 2 + 0.25, 4, 0.06);
  bolt(torso, -0.3, 0.9, 0.55, 0.7, -PI / 2, 3, 0.05);
  bolt(torso, 0.3, 0.9, 0.55, 0.7, -PI / 2, 3, 0.05);

  // ================= 🦇 翼（背脊）=================
  // 翼形（右邊 s=1；x 向外，y 向上）：翼骨由手腕 W 散開，翼尖之間係弧形凹位
  const W = [2.1, 2.5];
  const tips = [[3.9, 2.3], [3.85, 0.45], [2.75, -0.95], [1.05, -1.25]];
  const scallops = [[3.35, 1.45], [3.0, -0.05], [1.85, -0.45]];
  const wings = [-1, 1].map((s) => {
    const root = pivot(torso, s * 0.55, 2.0, 0.72);
    const w = pivot(root);
    const pts = [[0, -0.2], [0.25, 0.95], [1.3, 2.25], [W[0] + 0.45, 3.0], tips[0], scallops[0], tips[1], scallops[1], tips[2], scallops[2], tips[3], [0.45, -0.45]];
    const memb = slab(w, pts.map(([x, y]) => [x * s, y]), 0.04, 0x141d58, { plane: 'front', bevel: 0, smooth: false, key: `cthWing3_${s}`, extra: MEMB });
    memb.material = MEMB;
    memb.castShadow = false;
    // 翼骨（深色）+ 發光邊
    const bones = [[[0.25, 0.95], [1.3, 2.25]], [[1.3, 2.25], W], ...tips.map((t) => [W, t])];
    bones.forEach(([a, b], i) => {
      rod(w, [a[0] * s, a[1]], [b[0] * s, b[1]], i < 2 ? 0.2 : 0.12, SKIN_D, 0.02);
      rod(w, [a[0] * s, a[1]], [b[0] * s, b[1]], i < 2 ? 0.07 : 0.05, VEIN, -0.07, 0.03);
      rod(w, [a[0] * s, a[1]], [b[0] * s, b[1]], i < 2 ? 0.07 : 0.05, VEIN, 0.1, 0.03); // 背面都發光
    });
    [[2.6, 1.4, -0.4], [2.2, 0.4, -1.0], [1.4, 0.6, -1.6]].forEach(([x, y, a]) => bolt(w, x * s, y, -0.05, 0.9, s > 0 ? a : PI - a, 3, 0.04)); // 翼膜電紋
    clawCone(w, (W[0] + 0.45) * s, 3.12, 0, 0.08, 0.38, 0, -s * 0.5); // 翼頂細爪
    return { root, s };
  });

  // ================= 💪 手 =================
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.42, 1.95, 0.05);
    ball(sh, 0.72, 0.62, 0.72, 0, 0, 0.05, 0, SKIN_L); // 肩膊
    for (let k = 0; k < 3; k++) cone(sh, 0.13, 0.55 - k * 0.1, SKIN_D, s * (0.1 + k * 0.22), 0.6 - k * 0.12, 0.1 - k * 0.1, 0, -s * (0.35 + k * 0.25), 5).castShadow = false;
    const up = pivot(sh, s * 0.15, -0.15, 0);
    mbox(up, 0.78, 1.35, 0.82, SKIN, 0, -0.62, 0, 0.38); // 上臂
    bolt(up, 0, -0.2, -0.42, 0.95, -PI / 2, 3, 0.05);
    bolt(up, 0, -0.25, 0.43, 0.9, -PI / 2, 3, 0.05); // 後面
    const el = pivot(up, 0, -1.25, 0);
    el.rotation.x = -0.45; // 手肘向前屈
    mbox(el, 0.92, 1.3, 1.0, SKIN, 0, -0.6, 0, 0.38); // 前臂（大）
    for (let k = 0; k < 3; k++) cone(el, 0.1, 0.42, SKIN_D, s * 0.48, -0.25 - k * 0.38, 0.1, 0, -s * PI / 2, 5).castShadow = false; // 外側尖刺
    bolt(el, s * 0.1, -0.15, -0.52, 1.0, -PI / 2, 3, 0.06);
    const wr = pivot(el, 0, -1.25, 0);
    mbox(wr, 0.95, 0.6, 0.85, SKIN_D, 0, -0.2, 0, 0.35); // 手掌
    ball(wr, 0.42, 0.36, 0.4, 0, 0, -0.32, -0.12, EYE_HALO).castShadow = false; // 發光拳頭
    for (let k = 0; k < 4; k++) clawCone(wr, (k - 1.5) * 0.24, -0.62, -0.32, 0.075, 0.6, -0.5, (k - 1.5) * 0.12); // 4 隻大爪
    clawCone(wr, s * -0.5, -0.4, -0.25, 0.07, 0.45, -0.3, s * 0.9); // 拇指爪
    return { sh, up, el, s };
  });

  // ================= 🐙 頭 =================
  const neck = pivot(torso, 0, 2.3, -0.3);
  mbox(neck, 0.9, 0.5, 0.8, SKIN_D, 0, 0.05, 0.05, 0.4);
  const head = pivot(neck, 0, 0.35, 0);
  ball(head, 1.0, 1.3, 1.12, 0, 0, 1.0, 0.45, SKIN).rotation.x = 0.55; // 八爪魚頭（向後脹）
  ball(head, 0.78, 0.82, 0.62, 0, 0, 0.7, 1.05, SKIN_L).rotation.x = 0.7; // 頭後面再脹多舊
  ball(head, 0.86, 0.66, 0.72, 0, 0, 0.42, -0.4, SKIN); // 面
  bolt(head, -0.1, 2.05, 0.0, 1.0, -PI / 2 - 0.5, 3, 0.05); // 頭頂發光紋
  bolt(head, 0.15, 1.95, -0.1, 0.9, -PI / 2 + 0.6, 3, 0.05);
  [[-0.55, 1.3, -0.62], [0.55, 1.25, -0.6], [0.0, 1.55, -0.55], [-0.75, 0.95, -0.2], [0.75, 0.9, -0.2]].forEach(([x, y, z], i) => {
    ball(head, 0.07, 0.07, 0.04, 0, x, y, z, i % 2 ? VEIN : EYE_HALO).castShadow = false;
  });
  for (const s of [-1, 1]) mbox(head, 0.62, 0.18, 0.32, SKIN_D, s * 0.34, 0.83, -0.92, 0.4).rotation.z = s * 0.38; // 眉骨（向中間壓低 = 好惡）
  // 👀 兇狠斜眼（發光）
  const eyes = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.36, 0.62, -1.04);
    e.rotation.z = s * 0.32;
    mbox(e, 0.5, 0.2, 0.06, EYE_HALO, 0, 0, 0.02, 0.45).castShadow = false;
    mbox(e, 0.38, 0.11, 0.07, EYE, 0, 0, -0.02, 0.45).castShadow = false;
    return e;
  });
  // 面下觸手「鬍鬚」：6 條，每條 5–6 節
  const SEG = 0.36;
  const capGeos = new Map();
  const cap = (r) => {
    const k = r.toFixed(3);
    if (!capGeos.has(k)) {
      const geo = new THREE.CapsuleGeometry(r, SEG * 1.05, 4, 10);
      geo.translate(0, -SEG / 2, 0);
      capGeos.set(k, geo);
    }
    return capGeos.get(k);
  };
  const beard = [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((x, i) => {
    const base = pivot(head, x, 0.28, -0.82 + Math.abs(x) * 0.45);
    base.rotation.z = x * 0.35;
    const chain = [];
    let parent = base;
    const len = Math.abs(x) < 0.2 ? 7 : Math.abs(x) < 0.4 ? 6 : 5;
    for (let k = 0; k < len; k++) {
      const p = pivot(parent, 0, k === 0 ? 0 : -SEG, 0);
      const r = 0.17 * (1 - k / (len + 1.2)) + 0.035;
      const m = new THREE.Mesh(cap(r), k === len - 1 ? VEIN : SKIN_L);
      m.castShadow = k < 3;
      p.add(m);
      if (k % 2 === 1) ball(p, r * 0.5, r * 0.5, 0.03, 0, 0, -SEG / 2, -r * 0.9, VEIN).castShadow = false; // 發光吸盤
      chain.push(p);
      parent = p;
    }
    return { chain, ph: i * 0.8 };
  });

  // ✨ 電火花 + 腳下光圈
  const sparks = sparkleCloud(rig, 60, { color: 0xbff4ff, size: 0.12, r: 2.6, h: 6.5, y0: 0.2, speed: 0.22, swirl: 0.6 });
  const ring = glowRing(g, 3.3, 0x2f6bff, 0.6);

  let lastT = 0;
  let walk = 0;
  let phase = 0;
  g.userData.animate = (t, moving, info) => {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    // 🐙 Issue #39 簽名動作：企定間中兩隻大翼完全打開、雙手舉高，觸手鬍鬚亂咁郁，成身閃電紋連環大閃
    const rise = specialK(info, 0.15);
    lastT = t;
    walk += (moving - walk) * Math.min(1, dt * 4);
    phase += dt * (2.2 + walk * 4.5);
    const sw = Math.sin(phase);
    const breathe = Math.sin(t * 1.6);
    // 🦵 行路：重重咁一步步
    legs.forEach(({ hip, knee, ankle, s }) => {
      const a = sw * s * 0.55 * walk;
      hip.rotation.x = -a;
      knee.rotation.x = Math.max(0, s * Math.cos(phase)) * 0.7 * walk;
      ankle.rotation.x = a * 0.4;
    });
    rig.position.y = Math.abs(Math.cos(phase)) * 0.18 * walk + breathe * 0.03;
    rig.rotation.z = sw * 0.05 * walk;
    torso.rotation.x = -0.18 - walk * 0.1 + breathe * 0.025;
    torso.scale.set(1 + breathe * 0.015, 1, 1 + breathe * 0.02);
    // 💪 手：行路擺；企定就慢慢郁
    arms.forEach(({ sh, up, el, s }) => {
      sh.rotation.x = sw * s * 0.5 * walk + Math.sin(t * 1.1 + s) * 0.06 * (1 - walk) - rise * 0.6;
      sh.rotation.z = s * (0.32 + breathe * 0.04 + rise * 1.6);
      el.rotation.x = -0.45 - walk * 0.25 + Math.sin(t * 1.3 + s) * 0.08;
      up.rotation.y = s * 0.15;
    });
    // 🦇 翼：慢慢扑；行路扑大啲
    wings.forEach(({ root, s }) => {
      const f = Math.sin(t * (1.6 + walk * 1.8 + rise * 4)) * (0.2 + walk * 0.18 + rise * 0.1);
      root.rotation.y = s * (-0.55 + f + rise * 0.6);
      root.rotation.z = s * (0.18 + f * 0.4 + rise * 0.35);
      root.rotation.x = -0.12;
    });
    // 🐙 頭 + 觸手鬍鬚
    head.rotation.y = Math.sin(t * 0.5) * 0.22 * (1 - walk * 0.6);
    head.rotation.x = Math.sin(t * 0.8) * 0.05 - rise * 0.3;
    beard.forEach(({ chain, ph }) => chain.forEach((p, k) => {
      p.rotation.x = 0.12 + Math.sin(t * (2.1 + rise * 5) - k * 0.6 + ph) * (0.12 + k * 0.05 + rise * 0.12) - walk * 0.15;
      p.rotation.z = Math.sin(t * 1.5 + ph + k * 0.4) * 0.12;
    }));
    // ⚡ 閃電紋：閃下閃下，間中好光一下
    const flash = (t * 0.7) % 3 < 0.12 || (rise > 0.5 && (t * 5) % 1 < 0.25) ? 2.5 : 0;
    VEIN.emissiveIntensity = 1.7 + Math.sin(t * 9) * 0.25 + hash(Math.floor(t * 14)) * 0.6 + flash;
    CLAW.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.4 + flash * 0.4;
    EYE_HALO.emissiveIntensity = 2.0 + Math.sin(t * 2.2) * 0.5;
    const blink = (t % 6.1) < 0.12 ? 0.15 : 1;
    eyes.forEach((e) => (e.scale.y = blink));
    MEMB.emissiveIntensity = 0.3 + Math.sin(t * 1.4) * 0.08 + flash * 0.15;
    ring.material.opacity = 0.5 + Math.sin(t * 2) * 0.12 + flash * 0.1;
    sparks(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 7.8;
  g.userData.signature = true; // 🐾 Issue #39：開翼 + 閃電
  g.userData.fidgets = ['look', 'stretch', 'wiggle', 'look', 'hop'];
  g.scale.setScalar(1.1);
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

  // 🐾 Issue #39 簽名動作：「冰之新星」—— 飛高、兩隻大翼完全打開、心口核心同光環爆光、尾羽散開，周圍嘅冰晶光圈脹大
  g.userData.animate = (t, moving, info) => {
    const sgn = sig(info);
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
    wings.forEach(({ sh, fore, hand, s }) => {
      sh.rotation.z = sh.rotation.z * (1 - sgn) + s * (0.25 + Math.sin(t * 10) * 0.08) * sgn;
      fore.rotation.z *= 1 - sgn;
      hand.rotation.z = hand.rotation.z * (1 - sgn) + s * 0.15 * sgn;
    });
    body.position.y += sgn * 0.6;
    torso.rotation.x += sgn * 0.3;
    n3.rotation.x -= sgn * 0.35;
    tails.forEach(({ segs }, i) => (segs[0].rotation.y += (i - (tails.length - 1) / 2) * 0.25 * sgn));
    CORE.emissiveIntensity += sgn * 3;
    TIP.forEach((m) => (m.emissiveIntensity += sgn * 2));
    halo.scale.setScalar(1 + sgn * 0.6);
    halo.material.opacity += sgn * 0.3;
    ring.scale.setScalar(1 + sgn * 0.8);
    flakes(t * (1 + sgn * 2));
    aur(t);
    aur2(t);
  };
  g.userData.signature = true;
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
