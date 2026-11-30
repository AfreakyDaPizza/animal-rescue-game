// 🎫 Season Pass track 寵物模型（Issue #25，小朋友 2026-11-30：「put some NEW PETS in the SEASON TRACK」）
//   🦭 Snowball Seal（Epic，tier 8）：圓碌碌雪白海豹 BB、大黑眼、鬚、細鰭、紅白冷帽；肚皮一彈一彈咁滑
//   🐈 Frost Lynx（Legendary，tier 15）：銀白霜毛、微微發藍光嘅冰晶紋、大簇毛耳 + 冰柱尖、大毛掌、短尾；優雅咁行、呼出冷氣
//   ❄️ Yeti Cub（Mythic，tier 22）：一層層白毛嘅雪人 BB、藍灰面、頭頂冰晶角、大腳、揸住雪球；跺跺腳行、間中舉起雪球；藍眼發光 + 霜氣
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball } from './modelKit.js';

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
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
function crystal(parent, r, h, m, x, y, z, rx = 0, rz = 0) {
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), m);
  c.scale.y = h / r;
  c.position.set(x, y, z);
  c.rotation.set(rx, 0, rz);
  parent.add(c);
  return c;
}
// 飄嘅閃粉（local 座標）
function sparkleCloud(parent, n, { color = 0xffffff, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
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
// 柔和圓點貼圖（冷氣、光環）
let softTex = null;
function soft() {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}
function glowRing(parent, r, color, opacity = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.position.y = 0.03;
  parent.add(m);
  return m;
}
// 呼出冷氣：幾粒 sprite 由口度噴出、散開、淡出（every 秒一次）
function breath(parent, x, y, z, { every = 2.4, color = 0xe1f5fe, size = 0.35 } = {}) {
  const puffs = Array.from({ length: 4 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color, transparent: true, opacity: 0, depthWrite: false }));
    sp.position.set(x, y, z);
    parent.add(sp);
    return sp;
  });
  return (t) => {
    puffs.forEach((sp, i) => {
      const k = ((t + i * 0.12) % every) / 1.1; // 0–1 = 噴緊
      if (k > 1) {
        sp.material.opacity = 0;
        return;
      }
      sp.position.set(x + Math.sin(i * 2.1) * 0.08 * k, y + k * 0.12, z - k * (0.5 + i * 0.08));
      sp.scale.setScalar(size * (0.4 + k * 1.2));
      sp.material.opacity = 0.55 * Math.sin(k * PI);
    });
  };
}

// ================= 🦭 Snowball Seal（Epic）=================
function buildSnowballSeal() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xf7f9fc;
  const FUR_S = 0xe3eaf2;
  const FUR_D = 0xcfd9e4;
  const FLIP = 0xb9c4cf;
  // 身：一粒長長嘅圓雪球（頭大身細啲），肚貼地
  const body = pivot(root, 0, 0.42, 0);
  box(body, 0.86, 0.78, 1.0, FUR, 0, 0, 0.05, 0.48);
  box(body, 0.7, 0.2, 0.9, FUR_S, 0, -0.32, 0.05, 0.45); // 肚
  // 絨毛一撮撮（背）
  for (let i = 0; i < 5; i++) ball(body, 0.13, 0.08, 0.13, 0xffffff, (hash(i) - 0.5) * 0.4, 0.37, -0.15 + i * 0.12); // 背脊幾撮絨毛
  // 尾段（收窄）+ 後鰭
  const rear = pivot(body, 0, -0.12, 0.52);
  box(rear, 0.56, 0.44, 0.44, FUR, 0, 0, 0.12, 0.48);
  const tailFlip = pivot(rear, 0, -0.1, 0.36);
  for (const s of [-1, 1]) {
    const f = box(tailFlip, 0.28, 0.07, 0.3, FLIP, s * 0.15, 0, 0.12, 0.45);
    f.rotation.y = s * 0.35;
  }
  // 前鰭（兩邊，撐地）
  const flips = [-1, 1].map((s) => {
    const p = pivot(body, s * 0.42, -0.22, -0.2);
    const f = box(p, 0.12, 0.08, 0.36, FLIP, s * 0.08, -0.05, 0, 0.45);
    f.rotation.z = s * -0.35;
    for (const k of [-1, 0, 1]) box(p, 0.03, 0.03, 0.05, 0x8d99a6, s * 0.12 + k * 0.03, -0.08, -0.18, 0.3);
    return p;
  });
  // 頭：大大個，喺身前面
  const head = pivot(body, 0, 0.18, -0.48);
  box(head, 0.78, 0.66, 0.62, FUR, 0, 0, 0, 0.48);
  for (const s of [-1, 1]) box(head, 0.2, 0.24, 0.24, 0xffffff, s * 0.32, -0.1, 0.02, 0.5); // 面頰鬆毛
  box(head, 0.36, 0.22, 0.2, FUR_S, 0, -0.14, -0.3, 0.48); // 嘴部
  box(head, 0.11, 0.08, 0.06, 0x1b1b1f, 0, -0.06, -0.41, 0.45); // 鼻
  box(head, 0.12, 0.025, 0.02, 0x8d8d8d, 0, -0.19, -0.405, 0.3); // 口
  // 鬚（細細條）
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) {
    const w = box(head, 0.22, 0.012, 0.012, 0x9e9e9e, s * 0.26, -0.11 - k * 0.035, -0.39, 0.2);
    w.rotation.z = s * (0.15 - k * 0.15);
  }
  cuteEyes(head, 0.17, 0.06, -0.315, 0.2); // 大黑眼水汪汪
  for (const s of [-1, 1]) box(head, 0.08, 0.04, 0.02, 0xf8bbd0, s * 0.24, -0.06, -0.315, 0.4); // 面紅紅
  // 🧶 紅白冷帽 + 波波
  const hat = pivot(head, 0.04, 0.27, 0.04);
  hat.rotation.z = -0.18;
  hat.rotation.x = 0.1;
  ball(hat, 0.3, 0.26, 0.28, 0xe53935, 0, 0.06, 0, { roughness: 0.85 }); // 冷帽圓頂
  for (let i = 0; i < 6; i++) {
    const st = box(hat, 0.04, 0.2, 0.04, 0xc62828, Math.cos((i / 6) * PI * 2) * 0.24, 0.1, Math.sin((i / 6) * PI * 2) * 0.22, 0.3); // 織紋
    st.rotation.y = -(i / 6) * PI * 2;
  }
  box(hat, 0.62, 0.13, 0.58, 0xffffff, 0, -0.06, 0, 0.5); // 白色摺邊
  for (let i = 0; i < 5; i++) box(hat, 0.07, 0.05, 0.02, 0x2e7d32, -0.2 + i * 0.1, -0.06, -0.295, 0.3); // 綠色雪花點
  const pom = ball(hat, 0.13, 0.13, 0.13, 0xffffff, 0.02, 0.38, 0.02, { roughness: 0.95 });
  // ❄️ 霜閃粉 + 腳下淺藍光
  const sparkle = sparkleCloud(g, 14, { color: 0xe1f5fe, size: 0.07, r: 0.9, h: 1.3, y0: 0.1, speed: 0.25, swirl: 0.7 });
  glowRing(g, 0.9, 0x81d4fa, 0.35);
  g.userData.animate = (t, moving) => {
    // 行：肚皮一彈一彈向前（成隻一伸一縮）；企定：搖頭、拍鰭
    const w = t * 7;
    const hop = Math.max(0, Math.sin(w));
    root.position.y = hop * 0.12 * moving;
    body.scale.set(1 + (1 - hop) * 0.05 * moving, 1 - (1 - hop) * 0.06 * moving, 1 + hop * 0.06 * moving);
    body.rotation.x = Math.sin(w) * 0.08 * moving;
    rear.rotation.x = -Math.sin(w + 1) * 0.25 * moving - 0.05;
    tailFlip.rotation.x = Math.sin(t * 3) * 0.2 + Math.sin(w) * 0.3 * moving;
    const idle = 1 - moving;
    const clap = idle * Math.max(0, Math.sin(t * 0.9) - 0.7) * 3.3; // 間中拍手仔
    flips.forEach((p, i) => (p.rotation.z = (i ? -1 : 1) * (0.1 + Math.abs(Math.sin(t * 14)) * 0.5 * clap + hop * 0.3 * moving)));
    head.rotation.z = Math.sin(t * 1.2) * 0.12 * idle;
    head.rotation.x = Math.sin(t * 0.8) * 0.06 - hop * 0.08 * moving;
    pom.position.x = 0.06 + Math.sin(t * 4) * 0.02;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.25;
  g.scale.setScalar(1.8);
  return g;
}

// ================= 🐈 Frost Lynx（Legendary）=================
function buildFrostLynx() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xe9eef3;
  const FUR_L = 0xffffff;
  const FUR_S = 0xc5d0db;
  const TUFT = 0x37474f;
  const ICE = glowMat(0x4fc3f7, 0.9, { roughness: 0.15, metalness: 0.1 }); // 冰晶紋（微微發藍光）
  const ICE2 = glowMat(0xb3e5fc, 1.4, { roughness: 0.05, transparent: true, opacity: 0.9 });
  const BODY_Y = 0.78;
  // 四隻長腳 + 大毛掌（似雪鞋）
  const legs = [[-0.2, -0.42], [0.2, -0.42], [-0.2, 0.42], [0.2, 0.42]].map(([x, z], i) => {
    const hip = pivot(root, x, BODY_Y - 0.1, z);
    box(hip, 0.2, 0.36, 0.22, FUR, 0, -0.14, 0, 0.42);
    const knee = pivot(hip, 0, -0.32, 0);
    box(knee, 0.17, 0.3, 0.18, FUR, 0, -0.12, 0, 0.42);
    box(knee, 0.3, 0.14, 0.34, FUR_L, 0, -0.3, -0.03, 0.48); // 大毛掌
    for (const k of [-1, 0, 1]) box(knee, 0.07, 0.05, 0.06, FUR_S, k * 0.085, -0.34, -0.2, 0.4); // 腳趾
    if (i < 2) mbox(knee, 0.18, 0.04, 0.04, ICE, 0, -0.05, -0.1, 0.3); // 前腳冰紋
    return { hip, knee };
  });
  // 身：修長
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.54, 0.46, 1.12, FUR, 0, 0, 0, 0.48);
  box(body, 0.46, 0.14, 0.92, FUR_L, 0, -0.2, 0, 0.45); // 淺色肚
  ball(body, 0.3, 0.3, 0.24, FUR_L, 0, -0.02, -0.5); // 胸口圓鬆毛
  for (const s of [-1, 1]) {
    ball(body, 0.13, 0.24, 0.2, FUR, s * 0.24, -0.08, -0.38); // 膊頭
    ball(body, 0.14, 0.27, 0.26, FUR, s * 0.24, -0.06, 0.4); // 後髀（大啲，似貓）
  }
  // 背脊冰晶紋（V 形一條條，發藍光）
  for (let i = 0; i < 5; i++) {
    const z = -0.3 + i * 0.16;
    for (const s of [-1, 1]) {
      const st = mbox(body, 0.05, 0.035, 0.26, ICE, s * 0.24, 0.12 - (i % 2) * 0.05, z, 0.3);
      st.rotation.set(0, s * 0.5, s * 0.55);
    }
    mbox(body, 0.12, 0.04, 0.06, ICE, 0, 0.235, z, 0.3);
  }
  // 背上三粒細冰晶
  for (let i = 0; i < 3; i++) crystal(body, 0.06, 0.16, ICE2, 0, 0.3, -0.18 + i * 0.2, 0, (i - 1) * 0.15);
  // 短尾（黑尖）
  const tail = pivot(body, 0, 0.12, 0.56);
  tail.rotation.x = 0.7;
  box(tail, 0.18, 0.18, 0.3, FUR, 0, 0, 0.12, 0.45);
  box(tail, 0.17, 0.17, 0.12, TUFT, 0, 0, 0.3, 0.45);
  // 頭
  const neck = pivot(body, 0, 0.18, -0.56);
  const head = pivot(neck, 0, 0.18, -0.08);
  box(head, 0.58, 0.48, 0.46, FUR, 0, 0, 0, 0.44);
  // 頸鬚（lynx 嘅大鬢毛，兩邊尖尖垂落）
  for (const s of [-1, 1]) {
    const r = pivot(head, s * 0.3, -0.12, 0.04);
    r.rotation.z = s * 0.15;
    ball(r, 0.1, 0.17, 0.15, FUR_L, s * 0.02, -0.08, 0); // 鬢毛（lynx 嘅「鬍鬚領」，貼住面）
    ball(r, 0.06, 0.1, 0.1, FUR_L, s * 0.04, -0.24, 0); // 鬢毛尖
  }
  box(head, 0.3, 0.18, 0.14, FUR_L, 0, -0.1, -0.24, 0.45); // 口部（扁啲，似貓）
  box(head, 0.09, 0.06, 0.05, 0x8e6f73, 0, -0.04, -0.32, 0.4); // 粉灰鼻
  box(head, 0.1, 0.02, 0.02, 0x78909c, 0, -0.15, -0.315, 0.3);
  for (const s of [-1, 1]) for (const k of [0, 1]) box(head, 0.2, 0.01, 0.01, 0xb0bec5, s * 0.2, -0.09 - k * 0.03, -0.3, 0.2).rotation.z = s * (0.1 - k * 0.15); // 鬚
  cuteEyes(head, 0.14, 0.06, -0.235, 0.13, { iris: 0x29b6f6 }); // 冰藍眼
  mbox(head, 0.04, 0.12, 0.03, ICE, 0, 0.17, -0.225, 0.3); // 額頭冰紋
  // 大簇毛耳 + 冰柱尖
  const ears = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.18, 0.22, 0.02);
    e.rotation.z = s * -0.12;
    cone(e, 0.13, 0.32, material(FUR, { flatShading: true }), 0, 0.15, 0);
    cone(e, 0.08, 0.22, material(0xf4b6c2, { flatShading: true }), 0, 0.12, -0.05);
    cone(e, 0.04, 0.13, material(TUFT, { flatShading: true }), s * 0.02, 0.35, 0, 0, s * -0.3); // 黑簇毛（短尖）
    crystal(e, 0.022, 0.06, ICE2, s * 0.05, 0.43, 0, 0, s * -0.4); // 細冰柱尖
    return e;
  });
  const puff = breath(head, 0, -0.12, -0.44, { every: 2.8, size: 0.3 });
  const sparkle = sparkleCloud(g, 18, { color: 0xb3e5fc, size: 0.06, r: 1.0, h: 1.8, y0: 0.2, speed: 0.22, swirl: 0.6 });
  glowRing(g, 1.1, 0x4fc3f7, 0.3);
  g.userData.animate = (t, moving) => {
    const w = t * 7.5;
    legs.forEach(({ hip, knee }, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      hip.rotation.x = Math.sin(w + ph) * 0.45 * moving;
      knee.rotation.x = Math.max(0, -Math.sin(w + ph + 0.9)) * 0.6 * moving;
    });
    const idle = 1 - moving;
    root.position.y = Math.abs(Math.sin(w)) * 0.04 * moving;
    body.rotation.z = Math.sin(w) * 0.03 * moving;
    // 企定：慢慢搖頭望、尾郁郁
    head.rotation.y = Math.sin(t * 0.6) * 0.35 * idle;
    head.rotation.x = Math.sin(t * 1.1) * 0.05;
    neck.rotation.x = -0.05 * moving;
    tail.rotation.x = 0.7 + Math.sin(t * 2.2) * 0.2;
    tail.rotation.y = Math.sin(t * 1.4) * 0.3;
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 0.7 + i * 2) - 0.9) * 3));
    ICE.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.3;
    puff(t);
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.6;
  g.scale.setScalar(1.7);
  return g;
}

// ================= ❄️ Yeti Cub（Mythic）=================
function buildYetiCub() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xf4f7fb;
  const FUR_S = 0xd6e0ea;
  const FUR_B = 0xbcd0e4; // 淺藍影
  const SKIN = 0x6f8aa3; // 藍灰面
  const SKIN_D = 0x52697f;
  const ICE = glowMat(0x4fc3f7, 1.1, { roughness: 0.08 });
  const ICE2 = glowMat(0x80d8ff, 1.6, { roughness: 0.05, transparent: true, opacity: 0.92 });
  const EYE = glowMat(0x40c4ff, 2.6);
  // 一撮撮白毛（layered blocky tufts）
  const TUFT_GEO = new THREE.SphereGeometry(1, 10, 8); // 一撮毛 = 壓扁拉長嘅波（scale 下面設）
  const TUFT_M = material(FUR, { roughness: 0.9 });
  const TUFT_S = material(FUR_S, { roughness: 0.9 });
  const tufts = (parent, w, h, d, y, n, seed, front = true) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + hash(seed + i) * 0.4;
      if (front && Math.sin(a) < -0.55) continue; // 前面唔好遮住面／肚
      const yy = y + (hash(seed + i * 3) - 0.5) * h * 0.8;
      // 一撮撮向下嘅尖毛（4 邊錐，尖向下、少少向外）
      const tb = new THREE.Mesh(TUFT_GEO, i % 3 === 0 ? TUFT_S : TUFT_M);
      tb.position.set(Math.cos(a) * w * 0.5, yy, Math.sin(a) * d * 0.5);
      tb.rotation.set(0.25, -a + PI / 2, 0, 'YXZ');
      tb.scale.set(0.13, 0.2, 0.08);
      tb.castShadow = true;
      parent.add(tb);
    }
  };
  // 大腳（跺跺腳）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.27, 0.62, 0.02);
    box(hip, 0.32, 0.42, 0.34, FUR, 0, -0.2, 0, 0.45);
    tufts(hip, 0.36, 0.05, 0.38, -0.3, 7, 10 + s, false);
    box(hip, 0.4, 0.16, 0.52, SKIN, 0, -0.52, -0.06, 0.45); // 大腳板
    for (const k of [-1, 0, 1]) box(hip, 0.1, 0.1, 0.1, SKIN_D, k * 0.12, -0.52, -0.33, 0.45); // 腳趾
    return hip;
  });
  // 身：胖胖毛毛
  const body = pivot(root, 0, 1.12, 0);
  box(body, 0.92, 0.9, 0.74, FUR, 0, 0, 0, 0.45);
  ball(body, 0.28, 0.32, 0.1, 0xe3ecf5, 0, -0.08, -0.35); // 肚（淺色圓肚）
  tufts(body, 0.96, 0.05, 0.78, 0.36, 12, 30); // 膊頭一圈
  tufts(body, 0.98, 0.05, 0.8, 0.0, 13, 40); // 腰一圈
  tufts(body, 0.96, 0.05, 0.78, -0.42, 14, 60, false); // 毛裙邊（一圈）
  // 冰晶背刺
  for (let i = 0; i < 3; i++) crystal(body, 0.08, 0.22, ICE2, (i - 1) * 0.2, 0.4 - Math.abs(i - 1) * 0.06, 0.32, 0.5, (i - 1) * 0.3);
  // 手：左手揸雪球、右手垂低
  const arms = [-1, 1].map((s) => {
    const sh = pivot(body, s * 0.5, 0.22, 0);
    box(sh, 0.28, 0.6, 0.3, FUR, s * 0.06, -0.26, 0, 0.45);
    tufts(sh, 0.32, 0.05, 0.34, -0.05, 6, 80 + s, false);
    tufts(sh, 0.32, 0.05, 0.34, -0.38, 6, 85 + s, false);
    box(sh, 0.24, 0.18, 0.26, SKIN, s * 0.07, -0.6, -0.02, 0.45); // 手
    return sh;
  });
  const snowball = new THREE.Group();
  arms[1].add(snowball);
  snowball.position.set(0.08, -0.72, -0.16);
  const sb = ball(snowball, 0.2, 0.2, 0.2, 0xffffff, 0, 0, 0, { roughness: 0.9 });
  for (let i = 0; i < 6; i++) box(snowball, 0.08, 0.08, 0.08, FUR_S, Math.cos(i) * 0.17, Math.sin(i * 1.7) * 0.14, Math.sin(i) * 0.17, 0.4);
  ball(snowball, 0.21, 0.21, 0.21, 0x81d4fa, 0, 0, 0, { emissive: 0x81d4fa, emissiveIntensity: 0.25, transparent: true, opacity: 0.25 });
  // 頭
  const head = pivot(body, 0, 0.62, -0.04);
  box(head, 0.74, 0.62, 0.62, FUR, 0, 0, 0, 0.46);
  tufts(head, 0.8, 0.05, 0.68, 0.22, 10, 100);
  box(head, 0.22, 0.18, 0.2, FUR, 0, 0.36, 0, 0.45); // 頂一撮
  // 藍灰面
  ball(head, 0.27, 0.22, 0.08, SKIN, 0, -0.06, -0.3); // 藍灰圓面
  ball(head, 0.14, 0.08, 0.07, SKIN_D, 0, -0.16, -0.35); // 鼻口
  box(head, 0.1, 0.06, 0.05, 0x263238, 0, -0.12, -0.42, 0.4);
  box(head, 0.16, 0.04, 0.03, 0x263238, 0, -0.22, -0.41, 0.3); // 笑口
  for (const s of [-1, 1]) box(head, 0.04, 0.06, 0.03, 0xffffff, s * 0.05, -0.25, -0.41, 0.3); // 兩粒細牙
  // 發光藍眼
  for (const s of [-1, 1]) {
    mbox(head, 0.13, 0.12, 0.04, EYE, s * 0.13, 0.03, -0.36, 0.45);
    box(head, 0.05, 0.05, 0.02, 0xffffff, s * 0.13 + 0.03, 0.06, -0.385, 0.4, { emissive: 0xffffff, emissiveIntensity: 1 });
  }
  for (let i = 0; i < 5; i++) { // 劉海（幾撮毛向下）
    const b = new THREE.Mesh(TUFT_GEO, i % 2 ? TUFT_S : TUFT_M);
    b.position.set(-0.24 + i * 0.12, 0.2, -0.3);
    b.rotation.set(-0.3, 0, (i - 2) * 0.12);
    b.scale.set(0.09, 0.13, 0.06);
    head.add(b);
  }
  // 冰晶角
  for (const s of [-1, 1]) {
    crystal(head, 0.09, 0.26, ICE, s * 0.26, 0.42, 0.02, 0, s * -0.45);
    crystal(head, 0.05, 0.14, ICE2, s * 0.15, 0.4, 0.1, 0, s * -0.2);
  }
  const puff = breath(head, 0, -0.18, -0.48, { every: 2.2, size: 0.4 });
  const sparkle = sparkleCloud(g, 22, { color: 0xb3e5fc, size: 0.08, r: 1.2, h: 2.3, y0: 0.1, speed: 0.25, swirl: 0.9 });
  const ring = glowRing(g, 1.4, 0x4fc3f7, 0.45);
  g.userData.animate = (t, moving) => {
    const w = t * 6;
    // 跺跺腳：左右搖、腳大步提起
    legs.forEach((l, i) => (l.rotation.x = Math.sin(w + i * PI) * 0.5 * moving));
    root.position.y = Math.abs(Math.sin(w)) * 0.08 * moving;
    root.rotation.z = Math.sin(w) * 0.08 * moving;
    arms[0].rotation.x = -Math.sin(w) * 0.5 * moving;
    // 揸雪球隻手：行就擺；企定間中舉高雪球（好似要掟）
    const idle = 1 - moving;
    const cyc = (t * 0.3) % 1;
    const lift = cyc < 0.25 ? Math.sin((cyc / 0.25) * PI * 0.5) : cyc < 0.4 ? 1 : cyc < 0.5 ? 1 - (cyc - 0.4) / 0.1 : 0;
    arms[1].rotation.x = Math.sin(w) * 0.5 * moving - lift * 2.6 * idle;
    arms[1].rotation.z = -lift * 0.2 * idle;
    arms[0].rotation.z = 0.12 + Math.sin(t * 1.5) * 0.05;
    snowball.rotation.y = t * 1.5;
    head.rotation.y = Math.sin(t * 0.7) * 0.25 * idle;
    head.rotation.z = Math.sin(t * 1.3) * 0.05 + lift * 0.1 * idle;
    body.rotation.x = -lift * 0.1 * idle;
    sb.scale.setScalar(0.2 * (1 + lift * 0.1 * idle));
    EYE.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.6;
    ICE.emissiveIntensity = 0.9 + Math.sin(t * 2) * 0.3;
    ring.material.opacity = 0.38 + Math.sin(t * 2.2) * 0.1;
    puff(t);
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.3;
  g.scale.setScalar(1.5);
  return g;
}

export const TRACK_MODELS = {
  'Snowball Seal': buildSnowballSeal,
  'Frost Lynx': buildFrostLynx,
  'Yeti Cub': buildYetiCub,
};
