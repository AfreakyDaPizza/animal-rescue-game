// 🌋 Molten Hell 守護 Boss：Lava Colossus（熔岩巨像）—— 黑玄武岩大石巨人，身上裂縫流住熔岩
// 胸口熔岩核心發光、左膊頭有個細火山口噴火星、黑曜石角、超大拳頭滴熔岩
//
// const c = buildLavaColossus();  scene.add(c.g);  每格 c.animate(t, mode, dt)
// g 面向 +z，腳底 y = 0，高大約 6.5 米
// mode：'idle' 重重咁呼吸、裂縫一閃一閃、火星飄上 | 'roar' 雙拳互撼、核心爆光、火圈 | 'chase' 拳頭向前好似炮彈咁衝落嚟（火尾） | 'return' 大步行返屋企
// 慳 draw call：物料、geometry 只整一次；火星用 Points

import * as THREE from 'three';

let M = null;
let G = null;
function mats() {
  if (M) return M;
  const rock = crackTextures(11);
  const rock2 = crackTextures(23);
  M = {
    rock: new THREE.MeshStandardMaterial({ map: rock.map, emissiveMap: rock.glow, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.95, flatShading: true }),
    rock2: new THREE.MeshStandardMaterial({ map: rock2.map, emissiveMap: rock2.glow, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.95, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.9, flatShading: true }),
    obsidian: new THREE.MeshStandardMaterial({ color: 0x0d0a12, roughness: 0.18, metalness: 0.35, flatShading: true }),
    core: new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xff8f00, emissiveIntensity: 3, roughness: 0.4 }),
    halo: new THREE.MeshBasicMaterial({ color: 0xff8f00, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
    lava: new THREE.MeshStandardMaterial({ color: 0xffab40, emissive: 0xff5100, emissiveIntensity: 2.6, roughness: 0.35 }),
    eye: new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffc400, emissiveIntensity: 3.4 }),
  };
  return M;
}

// 玄武岩紋理：深灰黑 + 熔岩裂縫（map 有裂縫顏色；glow 淨係裂縫發光）
function crackTextures(seed) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cracks = [];
  for (let i = 0; i < 9; i++) {
    let x = rnd() * 256;
    let y = rnd() * 256;
    const pts = [[x, y]];
    let a = rnd() * Math.PI * 2;
    for (let k = 0; k < 7; k++) {
      a += (rnd() - 0.5) * 1.4;
      x += Math.cos(a) * 16;
      y += Math.sin(a) * 16;
      pts.push([x, y]);
    }
    cracks.push({ pts, w: 2 + rnd() * 3.5 });
  }
  const make = (glow) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = glow ? '#000' : '#2a2320';
    x.fillRect(0, 0, 256, 256);
    if (!glow) {
      for (let i = 0; i < 260; i++) {
        x.fillStyle = ['#1d1816', '#3a302b', '#241d1a', '#453831'][i % 4];
        x.fillRect(rnd() * 256, rnd() * 256, 6 + rnd() * 14, 6 + rnd() * 14);
      }
    }
    x.lineCap = 'round';
    x.lineJoin = 'round';
    for (const cr of cracks) {
      for (const [w, col] of [[cr.w * 2.4, glow ? '#7a1f00' : '#4a1a08'], [cr.w * 1.3, '#ff6d00'], [cr.w * 0.5, '#ffe082']]) {
        x.strokeStyle = col;
        x.lineWidth = w;
        x.beginPath();
        cr.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
        x.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { map: make(false), glow: make(true) };
}

function geos() {
  if (G) return G;
  G = {
    boulder: new THREE.DodecahedronGeometry(1, 0),
    boulder1: new THREE.DodecahedronGeometry(1, 1),
    ico: new THREE.IcosahedronGeometry(1, 1),
    cone: new THREE.ConeGeometry(1, 1, 6),
    box: new THREE.BoxGeometry(1, 1, 1),
    drip: new THREE.SphereGeometry(1, 8, 6),
    crater: new THREE.CylinderGeometry(0.35, 0.75, 0.7, 8, 1, true),
    disc: new THREE.CircleGeometry(0.36, 10),
  };
  return G;
}

function mesh(parent, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = shadow;
  parent.add(o);
  return o;
}

export function buildLavaColossus() {
  const m = mats();
  const q = geos();
  const g = new THREE.Group();
  const HIP = 1.75;

  // ---- 腳：粗矮石柱腳 + 大石靴 ----
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.95, HIP, 0);
    hip.userData.side = s;
    mesh(hip, q.boulder, m.rock2, 0, -0.55, 0, 0.75, 0.85, 0.75).rotation.y = s;
    const boot = mesh(hip, q.boulder, m.rock, 0, -1.35, 0.15, 0.85, 0.5, 1.0);
    boot.rotation.y = s * 0.4;
    g.add(hip);
    return hip;
  });

  // ---- 身 ----
  const body = new THREE.Group();
  body.position.y = HIP;
  g.add(body);
  mesh(body, q.boulder1, m.rock, 0, 0.45, 0, 1.05, 0.7, 0.85); // 腰（窄）
  const chest = mesh(body, q.boulder1, m.rock2, 0, 1.85, 0, 2.3, 1.5, 1.3); // 心口（闊，倒三角）
  chest.rotation.y = 0.3;
  // 胸口熔岩核心 + 光暈
  const core = mesh(body, q.ico, m.core, 0, 1.75, 1.18, 0.45, 0.45, 0.3, false);
  const halo = mesh(body, q.drip, m.halo, 0, 1.75, 1.3, 0.62, 0.62, 0.15, false);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    mesh(body, q.boulder, m.dark, Math.cos(a) * 0.62, 1.75 + Math.sin(a) * 0.55, 1.12, 0.26, 0.26, 0.2).rotation.z = a; // 核心外圍石框
  }
  // 膊頭大石 + 背脊黑曜石刺
  for (const s of [-1, 1]) mesh(body, q.boulder, m.rock, s * 2.0, 2.8, 0, 0.95, 0.75, 0.9).rotation.set(0.3, s, 0.2);
  for (let k = 0; k < 4; k++) {
    const sp = mesh(body, q.cone, m.obsidian, (k % 2 ? 0.45 : -0.45) * (k > 1 ? 0.6 : 1), 2.2 + k * 0.28, -1.15, 0.22, 0.9 - k * 0.1, 0.22);
    sp.rotation.x = -1.0;
  }
  // 左膊頭細火山口（向上噴火星）
  const crater = new THREE.Group();
  crater.position.set(-2.05, 3.35, -0.05);
  body.add(crater);
  mesh(crater, q.crater, m.rock2, 0, 0.25, 0, 1, 1, 1);
  const craterLava = mesh(crater, q.disc, m.lava, 0, 0.5, 0, 1, 1, 1, false);
  craterLava.rotation.x = -Math.PI / 2;

  // ---- 頭：棱角大石頭 + 發光眼 + 黑曜石彎角 + 下巴 ----
  const head = new THREE.Group();
  head.position.set(0, 3.15, 0.45);
  head.scale.setScalar(1.3);
  body.add(head);
  mesh(head, q.boulder1, m.rock, 0, 0.5, 0, 0.78, 0.68, 0.72);
  mesh(head, q.box, m.dark, 0, 0.72, 0.6, 1.1, 0.22, 0.25).rotation.x = 0.25; // 眉
  const eyes = [-1, 1].map((s) => {
    const e = mesh(head, q.box, m.eye, s * 0.28, 0.52, 0.68, 0.24, 0.1, 0.08, false);
    e.rotation.z = s * -0.25;
    return e;
  });
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.22, 0.25);
  head.add(jaw);
  mesh(jaw, q.boulder, m.rock2, 0, -0.08, 0.25, 0.62, 0.22, 0.45);
  mesh(jaw, q.box, m.lava, 0, 0.05, 0.6, 0.6, 0.06, 0.06, false); // 口入面熔岩
  for (const s of [-1, 1]) {
    const horn = new THREE.Group();
    horn.position.set(s * 0.55, 0.85, -0.1);
    horn.rotation.set(-0.35, 0, s * -0.75);
    head.add(horn);
    mesh(horn, q.cone, m.obsidian, 0, 0.5, 0, 0.24, 1.0, 0.24);
    const tip = mesh(horn, q.cone, m.obsidian, 0, 1.15, -0.15, 0.14, 0.6, 0.14);
    tip.rotation.x = -0.6;
  }

  // ---- 手：粗手臂 + 手踭 + 超大拳頭（滴熔岩）----
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(s * 2.35, 2.65, 0);
    sh.userData.side = s;
    body.add(sh);
    mesh(sh, q.boulder, m.rock2, 0, -0.55, 0, 0.6, 0.8, 0.6).rotation.y = s;
    const el = new THREE.Group();
    el.position.y = -1.25;
    sh.add(el);
    mesh(el, q.boulder, m.rock, 0, -0.45, 0, 0.55, 0.7, 0.55);
    const fist = mesh(el, q.boulder1, m.rock2, 0, -1.3, 0.05, 1.15, 1.0, 1.1);
    fist.rotation.y = s * 0.5;
    for (let k = 0; k < 3; k++) mesh(el, q.boulder, m.rock, (k - 1) * 0.48, -1.0, 0.95, 0.3, 0.26, 0.22); // 指節
    const drips = [0, 1].map((k) => mesh(el, q.drip, m.lava, (k ? 0.35 : -0.3), -2.1, k ? -0.2 : 0.25, 0.1, 0.22, 0.1, false));
    sh.userData.el = el;
    sh.userData.drips = drips;
    return sh;
  });

  // ---- 火星：火山口噴、裂縫飄、吼火圈、衝落嚟火尾（Points，g 入面）----
  const N = 120;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const embers = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.26, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  embers.frustumCulled = false;
  g.add(embers);
  const life = new Float32Array(N).fill(-1);
  const vel = new Float32Array(N * 3);
  const spawn = (px, py, pz, vx, vy, vz) => {
    const i = life.findIndex((l) => l < 0);
    if (i < 0) return;
    life[i] = 1;
    pos.set([px, py, pz], i * 3);
    vel.set([vx, vy, vz], i * 3);
  };
  let next = 0;
  let burst = false;
  const P = { roar: 0, dive: 0, walk: 0 };
  const ease = (k, target, dt, sp = 6) => k + (target - k) * Math.min(1, dt * sp);
  const tmp = new THREE.Vector3();

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 7);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.walk = ease(P.walk, mode === 'return' ? 1 : 0, dt, 5);
    const idle = 1 - Math.max(P.roar, P.dive, P.walk);
    const step = Math.sin(t * 4.5);
    const breathe = Math.sin(t * 1.1);

    // 身：重重呼吸（胸口起伏）；行 = 左右搖、上落；衝 = 成個向前傾（炮彈）
    body.position.y = HIP + breathe * 0.05 * idle + Math.abs(step) * 0.18 * P.walk - P.roar * 0.15;
    body.rotation.x = P.dive * 1.15 + P.roar * 0.12 + P.walk * 0.06;
    body.rotation.z = step * 0.07 * P.walk;
    body.rotation.y = Math.sin(t * 0.5) * 0.06 * idle;
    chest.scale.set(2.3 + breathe * 0.05, 1.5 + breathe * 0.06, 1.3 + breathe * 0.04);

    // 腳：行 = 大步；衝 = 屈埋向後
    for (const l of legs) {
      const s = l.userData.side;
      l.position.y = HIP + Math.abs(step) * 0.18 * P.walk;
      l.rotation.x = s * step * 0.55 * P.walk - P.dive * 1.1 + P.roar * 0.15;
      l.rotation.z = s * 0.15 * P.roar;
    }

    // 手：企定垂低輕輕擺；吼 = 雙拳喺前面互撼（一下一下）；衝 = 雙拳高舉向前（拳頭先）；行 = 前後擺
    const clap = Math.max(0, Math.sin(t * 7)) ** 3;
    for (const a of arms) {
      const s = a.userData.side;
      a.rotation.x = Math.sin(t * 1.1 + s) * 0.06 * idle - 1.35 * P.roar - 2.85 * P.dive - s * step * 0.55 * P.walk;
      a.rotation.z = s * 0.12 * idle - s * (0.35 + clap * 0.35) * P.roar + s * 0.12 * P.dive;
      a.userData.el.rotation.x = -0.25 * idle - 0.5 * P.roar - 0.1 * P.dive - 0.3 * P.walk;
      a.userData.drips.forEach((d, k) => {
        const ph = (t * 0.7 + k * 0.5 + (s > 0 ? 0.25 : 0)) % 1; // 熔岩滴：慢慢拉長再跌
        d.scale.set(0.1 + ph * 0.04, 0.12 + ph * 0.35, 0.1);
        d.position.y = -2.0 - ph * 0.35;
      });
    }

    // 頭：望下望下；吼 = 抬頭開口；衝 = 頭向前
    head.rotation.y = Math.sin(t * 0.4) * 0.25 * idle;
    head.rotation.x = -0.35 * P.roar - 0.5 * P.dive + Math.sin(t * 1.1) * 0.03 * idle;
    jaw.rotation.x = P.roar * (0.5 + Math.sin(t * 25) * 0.05) + P.dive * 0.2;

    // 發光：裂縫跟呼吸一閃一閃；吼 = 爆光
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.1);
    m.rock.emissiveIntensity = 1.2 + pulse * 0.8 + P.roar * 1.8 + P.dive * 0.8;
    m.rock2.emissiveIntensity = 1.1 + (1 - pulse) * 0.8 + P.roar * 1.8 + P.dive * 0.8;
    m.core.emissiveIntensity = 2.6 + pulse * 1.2 + P.roar * 4 + P.dive * 1.5;
    const hs = 0.62 + pulse * 0.1 + P.roar * 0.5;
    halo.scale.set(hs, hs, 0.15);
    m.halo.opacity = 0.18 + pulse * 0.1 + P.roar * 0.3;
    core.rotation.z = t * 0.8;
    m.eye.emissiveIntensity = 3 + Math.sin(t * 3) * 0.5 + (P.roar + P.dive) * 2.5;
    eyes.forEach((e) => (e.scale.y = 0.1 + P.roar * 0.05));
    m.lava.emissiveIntensity = 2.3 + Math.sin(t * 4) * 0.4 + P.roar;

    // 火星
    next -= dt;
    while (next < 0) {
      const busy = P.dive > 0.3 || P.walk > 0.5;
      next += busy ? 0.012 : 0.07;
      if (busy) {
        // 火尾：喺身後面（-z）同上面（衝落嚟嗰陣即係「後面」）
        spawn((Math.random() - 0.5) * 3, 1.5 + Math.random() * 3.5, -1 - Math.random(), (Math.random() - 0.5) * 2, 3 + Math.random() * 3, -6 - Math.random() * 4);
      } else {
        // 火山口噴（世界坐標 → g 本地）
        crater.updateWorldMatrix(true, false);
        tmp.set(0, 0.55, 0).applyMatrix4(crater.matrixWorld);
        g.worldToLocal(tmp);
        spawn(tmp.x + (Math.random() - 0.5) * 0.3, tmp.y, tmp.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.8, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 0.8);
        if (Math.random() < 0.4) spawn((Math.random() - 0.5) * 2.5, 2 + Math.random() * 2.5, 0.8 + Math.random() * 0.4, 0, 0.8 + Math.random(), 0.2);
      }
    }
    if (P.roar > 0.5 && !burst) {
      burst = true;
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2;
        spawn(Math.cos(a) * 1.4, 3.2, Math.sin(a) * 1.4, Math.cos(a) * 9, 0.6 + Math.random(), Math.sin(a) * 9);
      }
    }
    if (P.roar < 0.1) burst = false;
    for (let i = 0; i < N; i++) {
      if (life[i] < 0) {
        pos[i * 3 + 1] = -999;
        continue;
      }
      life[i] -= dt * 0.75;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      vel[i * 3] *= 1 - dt * 1.2;
      vel[i * 3 + 2] *= 1 - dt * 1.2;
      // 白黃 → 橙 → 暗紅
      const L = Math.max(0, life[i]);
      col[i * 3] = 1;
      col[i * 3 + 1] = 0.25 + L * 0.7;
      col[i * 3 + 2] = L * L * 0.4;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head, arms, legs };
}
