// 🦁🌳 Forest 守護 Boss：Tree Lion（樹獅子）—— 木頭身、樹皮紋、葉仔鬃毛（有花）、黃綠發光眼、青苔、樹根腳、樹枝尾
//
// const lion = buildTreeLion();  scene.add(lion.g);  每格 lion.animate(t, mode, dt)
// g 面向 +z（追人時 g.rotation.y = atan2(dx, dz)），腳底 y = 0，企高大約 4.5 米
// mode：'idle' 呼吸、鬃毛擺、尾擺 | 'roar' 抬頭開口、鬃毛膨脹 | 'chase' 飛撲（四腳伸直、鬃毛向後、葉仔拖尾） | 'return' 跑返屋企
// 慳 draw call：鬃毛葉仔用 1 個 InstancedMesh；物料只整一次

import * as THREE from 'three';

let M = null;
function mats() {
  if (M) return M;
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o });
  M = {
    bark: S(0xffffff, { map: barkTexture() }),
    barkDark: S(0x5d3d24),
    wood: S(0x8d6240),
    moss: S(0x558b2f, { roughness: 1 }),
    leaf: S(0xffffff, { roughness: 0.7 }), // InstancedMesh 用 instanceColor
    eye: new THREE.MeshStandardMaterial({ color: 0xeeff41, emissive: 0xc6ff00, emissiveIntensity: 2.2 }),
    mouth: S(0x2a1408),
    tooth: S(0xfff8e1, { roughness: 0.5 }),
    nose: S(0x3e2723),
    flower: S(0xff80ab, { emissive: 0x6a0034, emissiveIntensity: 0.25 }),
    flower2: S(0xfff176, { emissive: 0x5d4b00, emissiveIntensity: 0.25 }),
  };
  return M;
}

// 樹皮紋理（直紋 + 深色裂紋）
function barkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#a8784e';
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 14; i++) {
    x.fillStyle = i % 2 ? '#7d5531' : '#b88a5e';
    x.fillRect((i * 37) % 64, 0, 2 + (i % 3), 64);
  }
  x.fillStyle = '#4a2f18';
  for (let i = 0; i < 10; i++) x.fillRect((i * 23) % 60, (i * 41) % 56, 3, 8);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const boxGeo = new Map();
const B = (w, h, d) => {
  const k = `${w}|${h}|${d}`;
  if (!boxGeo.has(k)) boxGeo.set(k, new THREE.BoxGeometry(w, h, d));
  return boxGeo.get(k);
};
function box(parent, w, h, d, m, x, y, z, shadow = true) {
  const o = new THREE.Mesh(B(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  parent.add(o);
  return o;
}

export function buildTreeLion() {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'tree-lion';
  const body = new THREE.Group(); // 成個身（呼吸、飛撲傾斜）
  body.position.y = 2.3;
  g.add(body);

  // ---- 身 ----
  box(body, 1.9, 1.7, 3.0, m.bark, 0, 0, 0);
  box(body, 1.7, 1.5, 0.6, m.barkDark, 0, 0.05, 1.55); // 心口
  box(body, 1.4, 0.25, 1.6, m.moss, 0.1, 0.9, -0.2); // 背脊青苔
  box(body, 0.5, 0.2, 0.6, m.moss, -0.55, 0.85, 0.9);
  box(body, 0.2, 0.9, 0.9, m.wood, 0.96, -0.1, 0.3, false); // 側面淺色木紋疤

  // ---- 腳（樹根）：膊頭 pivot 向下 ----
  const legs = [];
  for (const [x, z, front] of [[-0.65, 1.05, 1], [0.65, 1.05, 1], [-0.65, -1.1, 0], [0.65, -1.1, 0]]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.4, z);
    body.add(hip);
    box(hip, 0.62, 1.6, 0.62, m.bark, 0, -0.75, 0);
    const paw = box(hip, 0.8, 0.35, 0.85, m.barkDark, 0, -1.55, 0.08);
    // 樹根腳趾：向外撐
    const r1 = box(paw, 0.16, 0.16, 0.55, m.wood, -0.3, -0.06, 0.45, false);
    r1.rotation.y = -0.4;
    const r2 = box(paw, 0.16, 0.16, 0.55, m.wood, 0.3, -0.06, 0.45, false);
    r2.rotation.y = 0.4;
    hip.userData.front = front;
    legs.push(hip);
  }

  // ---- 頭 ----
  const neck = new THREE.Group();
  neck.position.set(0, 0.55, 1.6);
  body.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.55, 0.35);
  neck.add(head);
  box(head, 1.35, 1.25, 1.2, m.bark, 0, 0, 0);
  box(head, 0.9, 0.55, 0.55, m.wood, 0, -0.25, 0.8); // 鼻樑／嘴
  box(head, 0.4, 0.25, 0.2, m.nose, 0, -0.03, 1.1);
  for (const s of [-1, 1]) {
    box(head, 0.26, 0.22, 0.08, m.eye, s * 0.34, 0.2, 0.62, false);
    const brow = box(head, 0.42, 0.14, 0.2, m.barkDark, s * 0.33, 0.4, 0.6, false);
    brow.rotation.z = s * -0.25;
    box(head, 0.3, 0.32, 0.18, m.barkDark, s * 0.55, 0.72, -0.1); // 耳
  }
  const jaw = new THREE.Group(); // 下巴（吼嗰陣張開）
  jaw.position.set(0, -0.5, 0.45);
  head.add(jaw);
  box(jaw, 0.82, 0.25, 0.7, m.wood, 0, -0.08, 0.3);
  box(jaw, 0.7, 0.08, 0.55, m.mouth, 0, 0.06, 0.32, false);
  box(jaw, 0.1, 0.16, 0.1, m.tooth, -0.25, 0.14, 0.55, false);
  box(jaw, 0.1, 0.16, 0.1, m.tooth, 0.25, 0.14, 0.55, false);

  // ---- 鬃毛：葉仔（1 個 InstancedMesh）+ 幾朵花 ----
  const mane = new THREE.Group();
  mane.position.set(0, -0.05, -0.2);
  head.add(mane);
  const leafCols = [0x2e7d32, 0x43a047, 0x66bb6a, 0x1b5e20, 0x7cb342];
  const N = 34;
  const leaves = new THREE.InstancedMesh(B(0.55, 0.55, 0.5), m.leaf, N);
  leaves.castShadow = true;
  const base = [];
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const ring = i < 20 ? 0 : 1;
    const k = ring ? i - 20 : i;
    const n = ring ? 14 : 20;
    const a = (k / n) * Math.PI * 2 + ring * 0.2;
    const r = ring ? 1.4 : 1.08;
    const p = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.95 + 0.05, ring ? -0.45 : -0.05);
    const s = ring ? 0.85 + (k % 3) * 0.12 : 0.95 + (k % 2) * 0.15;
    base.push({ p, s, a, rot: (i * 1.7) % 3 });
    leaves.setColorAt(i, col.setHex(leafCols[i % leafCols.length]));
  }
  mane.add(leaves);
  const flowers = [];
  for (const [a, fm] of [[0.6, m.flower], [2.1, m.flower2], [3.6, m.flower], [5.0, m.flower2]]) {
    const f = box(mane, 0.22, 0.22, 0.12, fm, Math.cos(a) * 1.05, Math.sin(a) * 1.0, 0.25, false);
    f.rotation.z = 0.785;
    flowers.push(f);
  }

  // ---- 尾：三節樹枝 + 尾端葉仔 ----
  const tail = [];
  let parent = body;
  let pos = [0, 0.45, -1.5];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(...pos);
    parent.add(seg);
    box(seg, 0.22 - i * 0.04, 0.22 - i * 0.04, 0.75, i ? m.wood : m.bark, 0, 0, -0.35);
    tail.push(seg);
    parent = seg;
    pos = [0, 0, -0.72];
  }
  box(parent, 0.5, 0.5, 0.5, m.moss, 0, 0.05, -0.85).rotation.set(0.5, 0.5, 0);
  box(parent, 0.35, 0.35, 0.35, m.moss, 0.2, 0.25, -0.65).rotation.set(0.2, 0.9, 0);

  // ---- 飛撲時拖尾嘅葉仔（Points，喺 g 入面向後飄）----
  const TN = 40;
  const tPos = new Float32Array(TN * 3);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  const trail = new THREE.Points(tGeo, new THREE.PointsMaterial({ color: 0x8bc34a, size: 0.28, transparent: true, opacity: 0.9, depthWrite: false }));
  trail.frustumCulled = false;
  trail.visible = false;
  g.add(trail);
  const tLife = new Float32Array(TN).fill(-1);
  const tVel = new Float32Array(TN * 3);
  let tNext = 0;

  // 平滑過渡（姿勢慢慢轉，唔會一下跳）
  const P = { roar: 0, leap: 0, run: 0 };
  const ease = (k, target, dt, speed = 6) => k + (target - k) * Math.min(1, dt * speed);

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 8);
    P.leap = ease(P.leap, mode === 'chase' ? 1 : 0, dt, 5);
    P.run = ease(P.run, mode === 'return' ? 1 : 0, dt, 5);
    const idle = 1 - Math.max(P.roar, P.leap, P.run);

    // 身：呼吸 + 飛撲向前傾（頭向下衝）
    const breathe = Math.sin(t * 1.8) * 0.04;
    body.scale.set(1 + breathe * 0.5, 1 + breathe, 1);
    body.position.y = 2.3 + Math.sin(t * 9) * 0.15 * P.run;
    body.rotation.x = P.leap * 0.35 - P.roar * 0.12 + Math.sin(t * 9) * 0.05 * P.run;

    // 腳：企 = 直；飛撲 = 前腳向前伸、後腳向後伸；跑 = 擺
    const run = Math.sin(t * 9);
    for (const leg of legs) {
      const fr = leg.userData.front;
      const stretch = fr ? -1.1 : 1.1;
      const swing = (fr ? run : -run) * 0.7 * P.run;
      leg.rotation.x = stretch * P.leap + swing + (fr ? -0.15 : 0.1) * P.roar;
    }

    // 頭：企定四圍望；吼 = 抬頭 + 開口；飛撲 = 望前
    neck.rotation.x = -0.55 * P.roar - 0.2 * P.leap + Math.sin(t * 0.7) * 0.05 * idle;
    neck.rotation.y = Math.sin(t * 0.45) * 0.25 * idle;
    jaw.rotation.x = P.roar * (0.6 + Math.sin(t * 30) * 0.06) + P.leap * 0.25;

    // 鬃毛：擺 + 吼時膨脹 + 飛撲時向後拉
    const puff = 1 + P.roar * (0.25 + Math.sin(t * 25) * 0.04);
    for (let i = 0; i < base.length; i++) {
      const b = base[i];
      const sway = Math.sin(t * 2.2 + b.a * 3) * 0.06;
      tmp.position.set(b.p.x * puff, b.p.y * puff + sway, b.p.z - P.leap * (0.5 + 0.3 * Math.sin(t * 14 + i)));
      tmp.rotation.set(b.rot + sway, b.rot * 0.7, b.a + sway * 2);
      tmp.scale.setScalar(b.s * (1 + P.roar * 0.1));
      tmp.updateMatrix();
      leaves.setMatrixAt(i, tmp.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < flowers.length; i++) flowers[i].rotation.z = 0.785 + Math.sin(t * 1.5 + i) * 0.2;

    // 眼：發光閃（吼／追更光）
    m.eye.emissiveIntensity = 2 + Math.sin(t * 3) * 0.4 + (P.roar + P.leap) * 1.8;

    // 尾：擺（追緊 = 直向後，飄）
    tail.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 2 - i * 0.6) * (0.35 - P.leap * 0.25);
      s.rotation.x = (i === 0 ? -0.5 : -0.15) * (1 - P.leap) + P.leap * 0.15 + Math.sin(t * 6 - i) * 0.08 * P.leap;
    });

    // 葉仔拖尾
    const trailOn = P.leap > 0.3 || P.run > 0.5;
    if (trailOn || trail.visible) {
      trail.visible = true;
      let alive = 0;
      if (trailOn) {
        tNext -= dt;
        while (tNext < 0) {
          tNext += 0.03;
          const i = [...tLife].findIndex((l) => l < 0);
          if (i < 0) break;
          tLife[i] = 1;
          tPos.set([(Math.random() - 0.5) * 2.2, 2 + Math.random() * 2.2, -1 - Math.random() * 1.5], i * 3);
          tVel.set([(Math.random() - 0.5) * 2, Math.random() * 1.5 - 0.5, -6 - Math.random() * 4], i * 3);
        }
      }
      for (let i = 0; i < TN; i++) {
        if (tLife[i] < 0) {
          tPos[i * 3 + 1] = -999;
          continue;
        }
        alive++;
        tLife[i] -= dt * 1.4;
        tPos[i * 3] += tVel[i * 3] * dt;
        tPos[i * 3 + 1] += tVel[i * 3 + 1] * dt;
        tPos[i * 3 + 2] += tVel[i * 3 + 2] * dt;
      }
      tGeo.attributes.position.needsUpdate = true;
      if (!trailOn && !alive) trail.visible = false;
    }
  }
  animate(0, 'idle', 0);
  return { g, animate, head, legs };
}
