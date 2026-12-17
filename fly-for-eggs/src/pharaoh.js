// 🏜️👑 Dusty Dunes 守護 Boss：Pyramid Pharaoh（金字塔法老）—— 浮喺半空嘅木乃伊國王
// 金藍間條頭巾、金面具 + 綠松石發光眼、繃帶身（canvas 紋理）、金領／金手環、聖甲蟲權杖、頭後面浮住細金字塔 + 太陽圓盤、拖住繃帶條
//
// const ph = buildPharaoh();  scene.add(ph.g);  每格 ph.animate(t, mode, dt)
// g 面向 +z，最低點離地少少（浮住），高大約 5 米
// mode：'idle' 浮上浮落、繃帶飄 | 'roar' 舉高雙手、眼爆光、沙爆 | 'chase' 頭向前俯衝、繃帶向後拉、沙旋尾 | 'return' 飛返屋企（身直啲、繃帶飄）
// 慳 draw call：物料只整一次；沙用 Points

import * as THREE from 'three';

let M = null;
function mats() {
  if (M) return M;
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  M = {
    wrap: S(0xffffff, { map: bandageTexture(), roughness: 0.95 }),
    wrapDark: S(0xb9a77f, { roughness: 1 }),
    gold: S(0xffc23d, { metalness: 0.45, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.4 }),
    goldDark: S(0xd99a22, { metalness: 0.4, roughness: 0.35, emissive: 0x3a2200, emissiveIntensity: 0.3 }),
    nemes: S(0xffffff, { map: stripeTexture(), metalness: 0.2, roughness: 0.4, emissive: 0x1a1000, emissiveIntensity: 0.3 }),
    lapis: S(0x1e4fb8, { metalness: 0.3, roughness: 0.35 }),
    kohl: S(0x111111, { roughness: 0.6 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x64ffda, emissive: 0x1de9b6, emissiveIntensity: 2.4 }),
    gem: new THREE.MeshStandardMaterial({ color: 0x40e0d0, emissive: 0x00bfa5, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 }),
    sun: new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffa000, emissiveIntensity: 1.4, side: THREE.DoubleSide }),
    ribbon: S(0xffffff, { map: bandageTexture(), roughness: 1, side: THREE.DoubleSide }),
  };
  return M;
}

// 繃帶：米白 + 斜斜一條條深色邊
function bandageTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#e8dcc0';
  x.fillRect(0, 0, 64, 64);
  for (let i = -64; i < 64; i += 9) {
    x.strokeStyle = i % 2 ? '#c9b78f' : '#d6c6a0';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, i + 40);
    x.lineTo(64, i + 18);
    x.stroke();
    x.strokeStyle = '#a89470';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(0, i + 42);
    x.lineTo(64, i + 20);
    x.stroke();
  }
  x.fillStyle = '#9c8763';
  for (let i = 0; i < 12; i++) x.fillRect((i * 29) % 62, (i * 17) % 62, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}
// 頭巾：金 + 藍 直間條
function stripeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#1e4fb8' : '#ffc23d';
    x.fillRect(i * 8, 0, 8, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const geoCache = new Map();
const G = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};
function mesh(parent, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  parent.add(o);
  return o;
}
const box = (parent, w, h, d, m, x, y, z, shadow) => mesh(parent, G(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z, shadow);
const cyl = (parent, rt, rb, h, m, x, y, z, seg = 14) => mesh(parent, G(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);

export function buildPharaoh() {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'pyramid-pharaoh';
  const body = new THREE.Group(); // 成個身（浮、俯衝傾斜）
  body.position.y = 2.5;
  g.add(body);

  // ---- 身：繃帶上身（上闊下窄）+ 尾（無腳，飄住）----
  const torso = cyl(body, 0.78, 0.5, 1.9, m.wrap, 0, 0.1, 0, 16);
  torso.scale.z = 0.8;
  const tail1 = new THREE.Group();
  tail1.position.y = -0.85;
  body.add(tail1);
  cyl(tail1, 0.5, 0.3, 1.0, m.wrap, 0, -0.45, 0, 12).scale.z = 0.8;
  const tail2 = new THREE.Group();
  tail2.position.y = -0.95;
  tail1.add(tail2);
  cyl(tail2, 0.3, 0.04, 1.0, m.wrapDark, 0, -0.45, 0, 10);
  // 金腰帶 + 前面掛布（金藍間條）
  cyl(body, 0.62, 0.62, 0.22, m.gold, 0, -0.55, 0, 16).scale.z = 0.82;
  box(body, 0.5, 0.9, 0.06, m.nemes, 0, -1.05, 0.5);
  box(body, 0.18, 0.18, 0.08, m.gem, 0, -0.55, 0.53, false);
  // 金領（闊圓盤：金 + 藍圈 + 寶石）
  const collar = cyl(body, 1.15, 1.0, 0.18, m.gold, 0, 1.02, 0, 20);
  collar.scale.z = 0.78;
  cyl(body, 1.0, 0.9, 0.2, m.lapis, 0, 1.0, 0, 20).scale.z = 0.78;
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    box(body, 0.14, 0.14, 0.1, m.gem, Math.sin(a) * 0.82, 0.98, Math.cos(a) * 0.66, false);
  }

  // ---- 手：膊頭 pivot，上臂 + 金手環 + 前臂 + 手 ----
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.95, 0.75, 0);
    body.add(sh);
    cyl(sh, 0.22, 0.2, 0.85, m.wrap, 0, -0.42, 0, 10);
    cyl(sh, 0.25, 0.25, 0.16, m.gold, 0, -0.28, 0, 12);
    const el = new THREE.Group();
    el.position.y = -0.85;
    sh.add(el);
    cyl(el, 0.19, 0.16, 0.8, m.wrap, 0, -0.38, 0, 10);
    cyl(el, 0.21, 0.21, 0.2, m.gold, 0, -0.65, 0, 12);
    box(el, 0.26, 0.3, 0.22, m.wrapDark, 0, -0.9, 0.02);
    sh.userData.el = el;
    sh.userData.side = s;
    arms.push(sh);
  }
  // 權杖（右手）：金桿 + 聖甲蟲（綠松石翼）
  const staff = new THREE.Group();
  staff.position.set(0, -0.92, 0.08);
  arms[1].userData.el.add(staff);
  cyl(staff, 0.06, 0.06, 3.4, m.goldDark, 0, 0.3, 0, 8);
  cyl(staff, 0.1, 0.1, 0.12, m.lapis, 0, 0.9, 0, 8);
  cyl(staff, 0.1, 0.1, 0.12, m.lapis, 0, -0.6, 0, 8);
  const scarab = new THREE.Group();
  scarab.position.y = 2.15;
  staff.add(scarab);
  mesh(scarab, G('scarab', () => new THREE.SphereGeometry(0.28, 12, 8)), m.gold).scale.set(1, 0.75, 1.3);
  mesh(scarab, G('scarabHead', () => new THREE.SphereGeometry(0.13, 10, 6)), m.goldDark, 0, 0.05, 0.34);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.18, 0.08, 0);
    scarab.add(w);
    const wm = box(w, 0.75, 0.05, 0.4, m.gem, s * 0.38, 0, -0.05, false);
    wm.rotation.y = s * 0.3;
    wings.push(w);
  }
  mesh(scarab, G('scarabSun', () => new THREE.SphereGeometry(0.14, 10, 8)), m.sun, 0, 0.32, 0, false);

  // ---- 頭：金面具 + 頭巾 + 眼 + 鬚 + 額前蛇 ----
  const neck = new THREE.Group();
  neck.position.set(0, 1.25, 0.05);
  body.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.55;
  head.scale.setScalar(1.22);
  neck.add(head);
  box(head, 0.82, 0.95, 0.78, m.gold, 0, 0, 0.05); // 面
  box(head, 0.2, 0.3, 0.2, m.goldDark, 0, -0.05, 0.5); // 鼻
  for (const s of [-1, 1]) {
    box(head, 0.24, 0.1, 0.06, m.kohl, s * 0.2, 0.15, 0.45, false); // 眼線
    const tail = box(head, 0.16, 0.05, 0.05, m.kohl, s * 0.38, 0.12, 0.43, false);
    tail.rotation.z = s * -0.3;
    box(head, 0.2, 0.14, 0.05, m.eye, s * 0.2, 0.1, 0.46, false);
    box(head, 0.22, 0.05, 0.05, m.kohl, s * 0.2, 0.28, 0.44, false); // 眉
  }
  box(head, 0.32, 0.06, 0.05, m.kohl, 0, -0.27, 0.45, false); // 口
  const beard = box(head, 0.18, 0.55, 0.16, m.nemes, 0, -0.68, 0.3);
  beard.rotation.x = 0.15;
  // 頭巾：頂（間條）+ 兩邊垂落嘅布 + 後面
  const nemesTop = mesh(head, G('nemesTop', () => new THREE.CylinderGeometry(0.5, 0.78, 0.7, 4, 1)), m.nemes, 0, 0.5, -0.05);
  nemesTop.rotation.y = Math.PI / 4;
  nemesTop.scale.set(1.15, 1, 0.95);
  for (const s of [-1, 1]) {
    const lap = box(head, 0.36, 1.25, 0.24, m.nemes, s * 0.62, -0.35, 0.05);
    lap.rotation.z = s * 0.12;
  }
  box(head, 0.95, 1.1, 0.3, m.nemes, 0, -0.15, -0.42);
  box(head, 0.86, 0.1, 0.84, m.gold, 0, 0.42, 0.04, false); // 額金邊
  // 額前蛇（彎頸 + 紅寶石）
  const cobra = box(head, 0.1, 0.32, 0.1, m.gold, 0, 0.58, 0.47, false);
  cobra.rotation.x = 0.25;
  box(head, 0.16, 0.1, 0.12, m.gold, 0, 0.76, 0.52, false);
  box(head, 0.07, 0.07, 0.04, m.gem, 0, 0.62, 0.53, false);

  // ---- 頭後面：太陽圓盤（光）+ 浮住轉嘅細金字塔 ----
  const halo = new THREE.Group();
  halo.position.set(0, 0.35, -0.75);
  head.add(halo);
  const sun = mesh(halo, G('sunDisc', () => new THREE.RingGeometry(0.55, 1.05, 32)), m.sun, 0, 0, 0, false);
  const rays = mesh(halo, G('sunRays', () => {
    const geo = new THREE.RingGeometry(1.1, 1.45, 12, 1);
    return geo;
  }), m.gold, 0, 0, -0.02, false);
  const pyr = mesh(halo, G('pyr', () => new THREE.ConeGeometry(0.42, 0.55, 4)), m.gold, 0, 0, 0.05);
  const pyrTip = mesh(pyr, G('pyrTip', () => new THREE.ConeGeometry(0.13, 0.17, 4)), m.gem, 0, 0.2, 0, false);

  // ---- 繃帶條：4 條，每條 3 節（向後飄）----
  const ribbons = [];
  const ribGeo = G('rib', () => {
    const geo = new THREE.PlaneGeometry(0.3, 0.75);
    geo.translate(0, -0.37, 0);
    return geo;
  });
  for (const [x, y, z, ph] of [[-0.45, -0.2, -0.35, 0], [0.45, -0.3, -0.35, 1.3], [-0.85, 0.6, -0.1, 2.4], [0.85, 0.55, -0.1, 3.6]]) {
    let parent = body;
    const segs = [];
    for (let i = 0; i < 3; i++) {
      const sg = new THREE.Group();
      sg.position.set(i ? 0 : x, i ? -0.72 : y, i ? 0 : z);
      parent.add(sg);
      mesh(sg, ribGeo, m.ribbon, 0, 0, 0, false);
      segs.push(sg);
      parent = sg;
    }
    ribbons.push({ segs, ph });
  }

  // ---- 沙：俯衝時旋轉嘅沙尾 + 吼嗰陣嘅沙爆（Points，g 入面）----
  const TN = 70;
  const tPos = new Float32Array(TN * 3);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  const trail = new THREE.Points(tGeo, new THREE.PointsMaterial({ color: 0xf2c57c, size: 0.26, transparent: true, opacity: 0.9, depthWrite: false }));
  trail.frustumCulled = false;
  trail.visible = false;
  g.add(trail);
  const tLife = new Float32Array(TN).fill(-1);
  const tVel = new Float32Array(TN * 3);
  const tAng = new Float32Array(TN);
  let tNext = 0;
  let burstDone = false;

  const P = { roar: 0, dive: 0, fly: 0 };
  const ease = (k, target, dt, speed = 6) => k + (target - k) * Math.min(1, dt * speed);
  const spawn = (px, py, pz, vx, vy, vz, a = 0) => {
    const i = tLife.findIndex((l) => l < 0);
    if (i < 0) return;
    tLife[i] = 1;
    tPos.set([px, py, pz], i * 3);
    tVel.set([vx, vy, vz], i * 3);
    tAng[i] = a;
  };

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 7);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.fly = ease(P.fly, mode === 'return' ? 1 : 0, dt, 4);
    const idle = 1 - Math.max(P.roar, P.dive, P.fly);

    // 身：浮上浮落；吼 = 向後仰；俯衝 = 頭向前向下
    body.position.y = 2.5 + Math.sin(t * 1.6) * 0.18 * (1 - P.dive) + P.roar * 0.3;
    body.rotation.x = P.dive * 1.15 + P.fly * 0.35 - P.roar * 0.22;
    body.rotation.z = Math.sin(t * 0.9) * 0.05 * idle + Math.sin(t * 5) * 0.05 * P.dive;
    tail1.rotation.x = -0.15 * idle + Math.sin(t * 2.1) * 0.12 - P.dive * 0.45 - P.fly * 0.3;
    tail2.rotation.x = Math.sin(t * 2.1 - 0.8) * 0.18 - P.dive * 0.35;
    tail1.rotation.z = Math.sin(t * 1.3) * 0.1;

    // 手：企定 = 一隻揸杖、一隻擺；吼 = 雙手舉高；俯衝 = 雙手向前（好似撲落嚟）
    for (const a of arms) {
      const s = a.userData.side;
      const sway = Math.sin(t * 1.4 + s) * 0.08;
      a.rotation.x = (s > 0 ? -0.35 : sway) * idle - 2.6 * P.roar - 2.3 * P.dive - 0.4 * P.fly;
      a.rotation.z = s * (0.15 * idle + 0.55 * P.roar + 0.25 * P.dive + 0.2 * P.fly);
      a.userData.el.rotation.x = (s > 0 ? -0.9 : -0.35) * idle - 0.3 * P.roar - 0.2 * P.dive;
    }
    // 權杖：永遠企直（同身一齊傾），吼嗰陣向天
    const ra = arms[1];
    staff.rotation.x = -(ra.rotation.x + ra.userData.el.rotation.x) + P.roar * 0.15;
    staff.rotation.z = -ra.rotation.z;

    // 頭：四圍望；吼 = 抬頭；俯衝 = 望住前面（身傾咗 → 頭抬返少少）
    neck.rotation.y = Math.sin(t * 0.5) * 0.3 * idle;
    neck.rotation.x = -0.12 * P.roar - 0.5 * P.dive + Math.sin(t * 0.8) * 0.04 * idle;

    // 太陽圓盤轉、金字塔轉
    sun.rotation.z = t * 0.4;
    rays.rotation.z = -t * 0.25;
    pyr.rotation.y = t * 1.3;
    pyr.position.y = Math.sin(t * 2) * 0.08;
    pyrTip.rotation.y = -t * 2;
    for (const w of wings) w.rotation.z = Math.sin(t * 14) * 0.25 * (P.dive + P.roar) + Math.sin(t * 2) * 0.08;

    // 眼／寶石發光：吼爆光
    m.eye.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.4 + P.roar * (3 + Math.sin(t * 30)) + P.dive * 1.5;
    m.gem.emissiveIntensity = 1.4 + Math.sin(t * 2.3) * 0.4 + P.roar * 1.5;
    m.sun.emissiveIntensity = 1.2 + Math.sin(t * 1.7) * 0.3 + P.roar * 1.2;

    // 繃帶條：飄；俯衝 = 向後拉直
    for (const r of ribbons) {
      r.segs.forEach((s, i) => {
        const wave = Math.sin(t * 3 - i * 0.9 + r.ph);
        s.rotation.x = (i === 0 ? 0.35 : 0.2) + wave * 0.25 + P.dive * (i === 0 ? 1.3 : 0.1) + P.fly * 0.6 + Math.sin(t * 16 + i + r.ph) * 0.12 * P.dive;
        s.rotation.z = Math.sin(t * 1.7 + r.ph + i) * 0.15;
      });
    }

    // 沙：吼一次過爆一圈；俯衝 / 飛返持續拖尾（旋）
    if (P.roar > 0.5 && !burstDone) {
      burstDone = true;
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        spawn(Math.cos(a) * 0.6, 1.2 + Math.random() * 0.8, Math.sin(a) * 0.6, Math.cos(a) * (5 + Math.random() * 3), Math.random() * 2 - 0.5, Math.sin(a) * (5 + Math.random() * 3));
      }
    }
    if (P.roar < 0.1) burstDone = false;
    const trailOn = P.dive > 0.3 || P.fly > 0.5;
    if (trailOn) {
      tNext -= dt;
      while (tNext < 0) {
        tNext += 0.02;
        const a = t * 9 + Math.random() * 0.6;
        spawn(Math.cos(a) * 0.7, 2 + Math.random() * 1.2, -0.5 + Math.sin(a) * 0.7, 0, 3 + Math.random() * 2, -5 - Math.random() * 3, a);
      }
    }
    let alive = 0;
    for (let i = 0; i < TN; i++) {
      if (tLife[i] < 0) {
        tPos[i * 3 + 1] = -999;
        continue;
      }
      alive++;
      tLife[i] -= dt * 1.2;
      tAng[i] += dt * 5; // 旋
      tPos[i * 3] += (tVel[i * 3] + Math.cos(tAng[i]) * 2.2) * dt;
      tPos[i * 3 + 1] += tVel[i * 3 + 1] * dt;
      tPos[i * 3 + 2] += (tVel[i * 3 + 2] + Math.sin(tAng[i]) * 2.2) * dt;
    }
    trail.visible = alive > 0;
    if (alive) tGeo.attributes.position.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head, arms };
}
