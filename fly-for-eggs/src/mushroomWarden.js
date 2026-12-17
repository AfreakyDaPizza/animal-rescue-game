// 🍄 The Hollow 守護 Boss：Mushroom Warden（菇菇守衛）—— 行路嘅大菇巨人
// 好闊嘅斑點菇帽（青／紫發光斑）、帽底菇褶、青苔菇柄身、樹皮樹根手（爪）、帽下發光眼、膊頭生細菇、腰間發光孢子袋
//
// const w = buildMushroomWarden();  scene.add(w.g);  每格 w.animate(t, mode, dt)
// g 面向 +z，腳底 y = 0，高大約 5.5 米
// mode：'idle' 菇帽呼吸、孢子慢慢飄上 | 'roar' 菇帽膨脹 + 噴一團孢子 | 'chase' 菇帽向前俯衝跳落嚟（孢子拖尾） | 'return' 大步行返屋企
// 慳 draw call：物料只整一次；孢子用 Points

import * as THREE from 'three';

let M = null;
function mats() {
  if (M) return M;
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const cap = capTexture();
  M = {
    cap: S(0xffffff, { map: cap.map, emissiveMap: cap.glow, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.55 }),
    gills: S(0xffffff, { map: gillTexture(), side: THREE.DoubleSide, roughness: 1, emissive: 0x2a0f3a, emissiveIntensity: 0.6 }),
    stalk: S(0xffffff, { map: stalkTexture(), flatShading: true }),
    moss: S(0x4f7f3a, { roughness: 1, flatShading: true }),
    bark: S(0x4a3426, { flatShading: true }),
    root: S(0x6b4c36, { flatShading: true }),
    eye: new THREE.MeshStandardMaterial({ color: 0x84ffff, emissive: 0x18ffff, emissiveIntensity: 2.4 }),
    mouth: S(0x1a0f14),
    mini1: S(0xe040fb, { emissive: 0x9c27b0, emissiveIntensity: 0.9, roughness: 0.5 }),
    mini2: S(0x40c4ff, { emissive: 0x0091ea, emissiveIntensity: 0.9, roughness: 0.5 }),
    miniStem: S(0xefe6d8, { roughness: 0.9 }),
    pouch: new THREE.MeshStandardMaterial({ color: 0x69f0ae, emissive: 0x00e676, emissiveIntensity: 1.8, roughness: 0.3, transparent: true, opacity: 0.85 }),
    strap: S(0x3e2a1e),
  };
  return M;
}

// 菇帽：深紫 + 青／粉紫圓斑（emissiveMap：淨係斑點發光）
function capTexture() {
  const make = (glow) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = glow ? '#000' : '#5a1f8a';
    x.fillRect(0, 0, 256, 128);
    if (!glow) {
      const gr = x.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, 'rgba(120,60,170,0.6)');
      gr.addColorStop(1, 'rgba(20,5,40,0.6)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 128);
    }
    let s = 7;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 44; i++) {
      const px = rnd() * 256;
      const py = 6 + rnd() * 104;
      const r = 4 + rnd() * 9 * (1.15 - py / 140);
      const col = i % 3 ? '#18fff0' : '#ff4dff';
      x.fillStyle = col;
      for (const dx of [-256, 0, 256]) {
        x.beginPath();
        x.ellipse(px + dx, py, r * 1.3, r, 0, 0, Math.PI * 2);
        x.fill();
      }
      if (!glow) {
        x.fillStyle = 'rgba(255,255,255,0.5)';
        x.beginPath();
        x.arc(px - r * 0.3, py - r * 0.3, r * 0.35, 0, Math.PI * 2);
        x.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: make(false), glow: make(true) };
}
// 菇褶：由中心散出嘅條紋
function gillTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#c9a7d8';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#7a4f8e';
  x.lineWidth = 1.5;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    x.beginPath();
    x.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
    x.lineTo(64 + Math.cos(a) * 64, 64 + Math.sin(a) * 64);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 菇柄：米色 + 直紋 + 青苔點
function stalkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#d9cbb3';
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 16; i++) {
    x.fillStyle = i % 2 ? '#c2b195' : '#e6dbc6';
    x.fillRect((i * 13) % 64, 0, 2, 64);
  }
  x.fillStyle = '#6d8f45';
  for (let i = 0; i < 18; i++) x.fillRect((i * 37) % 60, 40 + ((i * 11) % 24), 4, 3);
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
const cyl = (parent, rt, rb, h, m, x, y, z, seg = 12) => mesh(parent, G(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);
const capGeo = (r) => G(`cap${r}`, () => new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2));

// 細菇（膊頭、背脊）
function miniShroom(parent, x, y, z, s, m, stem) {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  o.scale.setScalar(s);
  parent.add(o);
  cyl(o, 0.07, 0.1, 0.35, stem, 0, 0.17, 0, 6);
  mesh(o, capGeo(0.24), m, 0, 0.32, 0).scale.y = 0.7;
  return o;
}

export function buildMushroomWarden() {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'mushroom-warden';
  const body = new THREE.Group(); // 腰以上（呼吸、俯衝傾斜）；原點 = 髖
  body.position.y = 1.35;
  g.add(body);

  // ---- 腳：粗短樹根腳 ----
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.5, 1.35, 0);
    g.add(hip);
    cyl(hip, 0.36, 0.42, 1.0, m.bark, 0, -0.5, 0, 9);
    const foot = cyl(hip, 0.5, 0.58, 0.3, m.root, 0, -1.2, 0.08, 9);
    for (const a of [-0.6, 0, 0.6]) {
      const toe = box(foot, 0.16, 0.14, 0.55, m.root, Math.sin(a) * 0.35, -0.05, 0.35, false);
      toe.rotation.y = a;
    }
    hip.userData.side = s;
    legs.push(hip);
  }

  // ---- 身：青苔菇柄（下闊上窄）+ 青苔裙 ----
  const stalk = cyl(body, 0.82, 1.02, 2.4, m.stalk, 0, 1.05, 0, 14);
  stalk.scale.z = 0.9;
  // 菇環（菇柄上面嗰圈裙）+ 心口青苔 + 樹皮片
  const annulus = mesh(body, G('annulus', () => new THREE.CylinderGeometry(0.86, 1.22, 0.5, 16, 1, true)), m.gills, 0, 1.22, 0, false);
  annulus.scale.z = 0.92;
  box(body, 0.7, 0.4, 0.2, m.moss, 0.25, 0.72, 0.9, false);
  box(body, 0.35, 0.3, 0.18, m.moss, -0.35, 0.55, 0.94, false);
  box(body, 0.4, 0.7, 0.15, m.bark, -0.6, 0.95, 0.7, false).rotation.y = -0.6;
  const skirt = cyl(body, 1.05, 1.15, 0.35, m.moss, 0, 0.05, 0, 12);
  skirt.rotation.y = 0.2;
  box(body, 0.6, 0.5, 0.25, m.moss, -0.45, 1.4, -0.72, false);
  // 腰帶 + 發光孢子袋
  cyl(body, 0.96, 0.98, 0.14, m.strap, 0, 0.45, 0, 14).scale.z = 0.92;
  const pouch = mesh(body, G('pouch', () => new THREE.SphereGeometry(0.28, 12, 10)), m.pouch, 0.62, 0.22, 0.72, false);
  pouch.scale.y = 1.15;
  box(body, 0.2, 0.08, 0.2, m.strap, 0.62, 0.53, 0.72, false);

  // ---- 手：樹皮手臂 + 樹根爪 ----
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.95, 1.95, 0);
    body.add(sh);
    const up = cyl(sh, 0.24, 0.2, 1.1, m.bark, s * 0.1, -0.5, 0, 8);
    up.rotation.z = s * 0.12;
    box(sh, 0.4, 0.25, 0.35, m.moss, s * 0.05, 0.05, 0, false);
    const el = new THREE.Group();
    el.position.set(s * 0.18, -1.05, 0);
    sh.add(el);
    cyl(el, 0.2, 0.17, 1.0, m.bark, 0, -0.45, 0, 8);
    const hand = new THREE.Group();
    hand.position.y = -0.95;
    el.add(hand);
    for (const a of [-0.5, 0, 0.5]) {
      const claw = mesh(hand, G('claw', () => {
        const geo = new THREE.ConeGeometry(0.08, 0.55, 5);
        geo.translate(0, -0.27, 0);
        return geo;
      }), m.root, Math.sin(a) * 0.14, 0, Math.cos(a) * 0.1, false);
      claw.rotation.set(0.25, 0, a * 0.8);
    }
    sh.userData.side = s;
    sh.userData.el = el;
    arms.push(sh);
  }
  // 膊頭細菇
  // 細菇：手臂外面、背脊（菇帽頂嘅細菇喺下面加）
  const minis = [
    miniShroom(arms[0], -0.28, -0.55, 0.05, 0.8, m.mini1, m.miniStem),
    miniShroom(arms[1], 0.3, -0.4, -0.05, 0.65, m.mini2, m.miniStem),
    miniShroom(body, 0.5, 0.9, -0.85, 0.9, m.mini1, m.miniStem),
    miniShroom(body, -0.3, 0.5, -0.9, 0.7, m.mini2, m.miniStem),
  ];
  minis[0].rotation.z = 1.2;
  minis[1].rotation.z = -1.2;
  minis[2].rotation.x = -1.1;
  minis[3].rotation.x = -1.1;

  // ---- 頭（菇帽）：帽 + 菇褶 + 眼 + 口 ----
  const head = new THREE.Group();
  head.position.y = 2.35;
  body.add(head);
  const capWrap = new THREE.Group(); // 菇帽（吼嗰陣膨脹）
  capWrap.position.y = 0.45;
  head.add(capWrap);
  const cap = mesh(capWrap, capGeo(2.2), m.cap, 0, 0, 0);
  cap.scale.y = 0.62;
  const rim = cyl(capWrap, 2.2, 2.12, 0.22, m.cap, 0, -0.05, 0, 28);
  rim.castShadow = false;
  const gills = mesh(capWrap, G('gills', () => new THREE.CircleGeometry(2.14, 28)), m.gills, 0, -0.17, 0, false);
  gills.rotation.x = Math.PI / 2;
  // 面（菇柄頂，帽下面）：眼 + 眉 + 口
  for (const s of [-1, 1]) {
    box(head, 0.26, 0.2, 0.1, m.eye, s * 0.3, -0.38, 0.74, false);
    const brow = box(head, 0.34, 0.1, 0.12, m.bark, s * 0.3, -0.22, 0.74, false);
    brow.rotation.z = s * -0.3;
  }
  const mouth = box(head, 0.62, 0.14, 0.1, m.mouth, 0, -0.78, 0.86, false);
  for (const x of [-0.2, 0, 0.2]) box(head, 0.08, 0.1, 0.06, m.miniStem, x, -0.73, 0.9, false); // 牙
  // 菇帽頂生咗幾粒細菇
  for (const [x, z, sc, mm] of [[0.6, 0.3, 1.1, m.mini2], [-0.5, -0.5, 0.9, m.mini1], [0.1, -0.9, 0.7, m.mini2]]) minis.push(miniShroom(capWrap, x, 1.2, z, sc, mm, m.miniStem));

  // ---- 孢子：常時飄上 + 吼爆一團 + 俯衝拖尾（Points，g 入面）----
  const SN = 90;
  const sPos = new Float32Array(SN * 3);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const spores = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0x9effe8, size: 0.2, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  spores.frustumCulled = false;
  g.add(spores);
  const sLife = new Float32Array(SN).fill(-1);
  const sVel = new Float32Array(SN * 3);
  let sNext = 0;
  let burstDone = false;
  const spawn = (px, py, pz, vx, vy, vz) => {
    const i = sLife.findIndex((l) => l < 0);
    if (i < 0) return;
    sLife[i] = 1;
    sPos.set([px, py, pz], i * 3);
    sVel.set([vx, vy, vz], i * 3);
  };

  const P = { roar: 0, dive: 0, walk: 0 };
  const ease = (k, target, dt, speed = 6) => k + (target - k) * Math.min(1, dt * speed);

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 7);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.walk = ease(P.walk, mode === 'return' ? 1 : 0, dt, 5);
    const idle = 1 - Math.max(P.roar, P.dive, P.walk);
    const step = Math.sin(t * 6);

    // 身：呼吸；行路左右擺 + 上落；俯衝 = 菇帽向前向下
    const breathe = Math.sin(t * 1.5) * 0.03;
    body.scale.set(1 + breathe * 0.4, 1 + breathe, 1 + breathe * 0.4);
    body.position.y = 1.35 + Math.abs(step) * 0.12 * P.walk;
    body.rotation.x = P.dive * 1.05 - P.roar * 0.15 + P.walk * 0.08;
    body.rotation.z = step * 0.06 * P.walk + Math.sin(t * 0.8) * 0.02 * idle;

    // 腳：行路擺；俯衝 = 向後拖、屈埋
    for (const l of legs) {
      const s = l.userData.side;
      l.position.y = 1.35 + Math.abs(step) * 0.12 * P.walk;
      l.rotation.x = s * step * 0.6 * P.walk - P.dive * 0.9 + P.roar * (s > 0 ? 0.15 : -0.1);
      l.rotation.z = s * 0.12 * P.dive;
    }

    // 手：企定垂低擺下擺下；吼 = 張開雙手；俯衝 = 向後張開好似降落傘；行 = 擺
    for (const a of arms) {
      const s = a.userData.side;
      a.rotation.x = Math.sin(t * 1.2 + s) * 0.08 * idle - s * step * 0.5 * P.walk - 0.7 * P.roar + 0.9 * P.dive;
      a.rotation.z = s * (0.15 * idle + 1.15 * P.roar + 1.0 * P.dive + 0.1 * P.walk);
      a.userData.el.rotation.x = -0.35 * idle - 0.6 * P.roar - 0.3 * P.walk + Math.sin(t * 9) * 0.15 * P.dive;
    }

    // 菇帽：呼吸 + 吼膨脹（同時「噗」上落）；俯衝 = 帽邊向後掀
    const puff = 1 + Math.sin(t * 1.5) * 0.03 + P.roar * (0.22 + Math.sin(t * 22) * 0.03);
    capWrap.scale.set(puff, 1 + (puff - 1) * 1.6, puff);
    capWrap.rotation.x = -0.25 * P.dive + Math.sin(t * 7) * 0.05 * P.dive;
    capWrap.rotation.z = Math.sin(t * 0.9) * 0.04 * idle;
    head.rotation.y = Math.sin(t * 0.45) * 0.3 * idle;
    head.rotation.x = -0.25 * P.roar - 0.4 * P.dive;
    mouth.scale.y = 1 + P.roar * (4 + Math.sin(t * 30)) + P.dive * 1.5;
    minis.forEach((mi, i) => i > 3 && (mi.rotation.z = Math.sin(t * 2 + i * 1.7) * 0.12));

    // 發光：斑點慢慢閃；吼 = 爆光
    m.cap.emissiveIntensity = 1.1 + Math.sin(t * 1.3) * 0.35 + P.roar * 1.6 + P.dive * 0.5;
    m.eye.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.4 + (P.roar + P.dive) * 2;
    m.pouch.emissiveIntensity = 1.6 + Math.sin(t * 2.5) * 0.5 + P.roar;
    m.mini1.emissiveIntensity = m.mini2.emissiveIntensity = 0.8 + Math.sin(t * 1.9) * 0.3 + P.roar;

    // 孢子：企定 = 由菇帽慢慢飄上；吼 = 一團爆開；俯衝／行 = 拖尾
    sNext -= dt;
    while (sNext < 0) {
      const busy = P.dive > 0.3 || P.walk > 0.5;
      sNext += busy ? 0.018 : 0.12;
      if (busy) spawn((Math.random() - 0.5) * 3.5, 3 + Math.random() * 2, -0.5 - Math.random(), (Math.random() - 0.5) * 1.5, 2.5 + Math.random() * 2, -5 - Math.random() * 3);
      else {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 2;
        spawn(Math.cos(a) * r, 4.3 + Math.random() * 0.5, Math.sin(a) * r, (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3);
      }
    }
    if (P.roar > 0.5 && !burstDone) {
      burstDone = true;
      for (let k = 0; k < 45; k++) {
        const a = Math.random() * Math.PI * 2;
        const up = Math.random();
        spawn(Math.cos(a) * 1.5, 4 + up, Math.sin(a) * 1.5, Math.cos(a) * (3 + Math.random() * 4), 1 + up * 3, Math.sin(a) * (3 + Math.random() * 4) + 1.5);
      }
    }
    if (P.roar < 0.1) burstDone = false;
    for (let i = 0; i < SN; i++) {
      if (sLife[i] < 0) {
        sPos[i * 3 + 1] = -999;
        continue;
      }
      sLife[i] -= dt * 0.55;
      sPos[i * 3] += (sVel[i * 3] + Math.sin(t * 2 + i) * 0.3) * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sVel[i * 3] *= 1 - dt * 0.8;
      sVel[i * 3 + 2] *= 1 - dt * 0.8;
    }
    sGeo.attributes.position.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head, arms, legs };
}
