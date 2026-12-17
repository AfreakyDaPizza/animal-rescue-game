// 🌊 Abyssal Heights 守護 Boss：Leviathan（天空海蛇）—— 大約 10 米長，企定時捲埋一圈（高大約 4 米）
// 深藍／青色鱗、兩邊一排發光青色斑（emissiveMap）、背脊鰭冠、有角大頭（下巴會開）、發光眼、兩邊胸鰭、尾扇
//
// const L = buildLeviathan();  scene.add(L.g);  每格 L.animate(t, mode, dt)
// g 面向 +z，最低點 y ≈ 0
// mode：'idle' 捲住慢慢游（身一節節波浪）| 'roar' 抬頭、開口、噴一團氣泡 | 'chase' 一條直線頭向下俯衝（波浪 + 氣泡拖尾）| 'return' 打橫游返屋企
// 慳 draw call：身 16 節 + 背鰭 = 兩個 InstancedMesh；物料只整一次；氣泡用 Points

import * as THREE from 'three';

const N = 16; // 身節數（唔計個頭）

let M = null;
function mats() {
  if (M) return M;
  const tex = scaleTextures();
  M = {
    body: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.map, emissiveMap: tex.glow, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.45, metalness: 0.25 }),
    head: new THREE.MeshStandardMaterial({ color: 0x0f4f7a, roughness: 0.45, metalness: 0.25, flatShading: true }),
    jaw: new THREE.MeshStandardMaterial({ color: 0x9fd8e0, roughness: 0.6, flatShading: true }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x2a0a22, roughness: 0.9, side: THREE.DoubleSide }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.3 }),
    horn: new THREE.MeshStandardMaterial({ color: 0xd8f6ff, roughness: 0.35, metalness: 0.2, emissive: 0x0a3d5a, emissiveIntensity: 0.4, flatShading: true }),
    eye: new THREE.MeshStandardMaterial({ color: 0xb2ffff, emissive: 0x18ffff, emissiveIntensity: 2.6 }),
    fin: new THREE.MeshStandardMaterial({ color: 0x26c6da, emissive: 0x00838f, emissiveIntensity: 0.7, roughness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    crest: new THREE.MeshStandardMaterial({ color: 0x4dd0e1, emissive: 0x00acc1, emissiveIntensity: 0.9, roughness: 0.4, side: THREE.DoubleSide, flatShading: true }),
    spot: new THREE.MeshStandardMaterial({ color: 0xb2ffff, emissive: 0x18ffff, emissiveIntensity: 2 }),
  };
  return M;
}

// 鱗：上面深藍 + 鱗紋，下面淺青肚；兩邊一排圓斑（emissiveMap 淨係斑點發光）
function scaleTextures() {
  const make = (glow) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    // 呢張圖：x = 圍住身轉一圈（u：0.25 = 肚、0.75 = 背脊、0／0.5／1 = 兩邊），y = 沿住身長
    if (glow) {
      x.fillStyle = '#000';
      x.fillRect(0, 0, 256, 128);
    } else {
      for (let px = 0; px < 256; px++) {
        const back = Math.max(0, -Math.sin((px / 256) * Math.PI * 2)); // 1 = 背脊
        const belly = Math.max(0, Math.sin((px / 256) * Math.PI * 2)); // 1 = 肚
        const col = new THREE.Color(0x0f5f86).lerp(new THREE.Color(0x05203d), back).lerp(new THREE.Color(0xbff0ea), Math.pow(belly, 0.7));
        x.fillStyle = `#${col.getHexString()}`;
        x.fillRect(px, 0, 1, 128);
      }
      // 鱗：背同兩邊一排排半圓
      x.strokeStyle = 'rgba(0,20,40,0.45)';
      x.lineWidth = 2;
      for (let row = 0; row < 11; row++) {
        for (let col = 0; col < 17; col++) {
          const px = col * 16 + (row % 2) * 8;
          if (Math.sin((px / 256) * Math.PI * 2) > 0.55) continue;
          x.beginPath();
          x.arc(px, row * 12 + 4, 8, 0, Math.PI);
          x.stroke();
        }
      }
      // 肚：橫紋（沿身）
      x.strokeStyle = 'rgba(60,140,150,0.55)';
      for (let i = 0; i < 9; i++) {
        x.beginPath();
        x.moveTo(30, i * 16);
        x.lineTo(98, i * 16);
        x.stroke();
      }
    }
    // 兩邊一排發光斑（u = 0／0.5 兩邊腰線，再上少少有細斑）
    for (const sx of [0, 128, 256]) {
      for (const [dx, py, r] of [[0, 40, 9], [0, 92, 9], [sx === 128 ? 18 : -18, 66, 5]]) {
        x.fillStyle = glow ? '#18ffff' : '#b2ffff';
        x.beginPath();
        x.arc(sx + dx, py, r, 0, Math.PI * 2);
        x.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
  return { map: make(false), glow: make(true) };
}

// 扇形鰭（membrane + 骨）：喺 xz 平面向 -z 散開
function fanShape(len, spread, ribs = 5) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (let i = 0; i <= ribs * 2; i++) {
    const a = -spread / 2 + (spread * i) / (ribs * 2);
    const r = i % 2 ? len * 0.78 : len;
    s.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
  }
  s.lineTo(0, 0);
  return new THREE.ShapeGeometry(s);
}

export function buildLeviathan() {
  const m = mats();
  const g = new THREE.Group();

  // ---- 身：16 節（InstancedMesh）----
  const segGeo = new THREE.SphereGeometry(1, 16, 10);
  segGeo.rotateX(Math.PI / 2); // 兩極喺頭尾（唔會見到肚／背有「尖點」）
  const body = new THREE.InstancedMesh(segGeo, m.body, N);
  body.castShadow = true;
  body.frustumCulled = false;
  g.add(body);
  // 背鰭冠：每節一塊三角鰭
  const cs = new THREE.Shape();
  cs.moveTo(0, 0);
  cs.lineTo(0, 0.7);
  cs.quadraticCurveTo(-0.25, 0.5, -0.7, 0);
  cs.lineTo(0, 0);
  const crestGeo = new THREE.ShapeGeometry(cs);
  crestGeo.rotateY(-Math.PI / 2); // 喺 yz 平面，尖向後（-z）
  crestGeo.translate(0, 0, 0.35);
  const crest = new THREE.InstancedMesh(crestGeo, m.crest, N);
  crest.frustumCulled = false;
  g.add(crest);
  const radius = (u) => (u < 0.12 ? 0.5 + u * 1.6 : 0.7 * Math.pow(1 - (u - 0.12) / 0.88, 0.8) + 0.12); // 頸幼少少、中間粗、尾尖

  // ---- 頭 ----
  const head = new THREE.Group();
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m.head);
  skull.scale.set(0.72, 0.55, 1.0);
  skull.castShadow = true;
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m.head);
  snout.scale.set(0.48, 0.32, 0.85);
  snout.position.set(0, 0.02, 0.95);
  head.add(snout);
  // 鼻孔 + 眉骨（角質）
  for (const s of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 5), m.horn);
    brow.rotation.x = -Math.PI / 2 - 0.3;
    brow.rotation.z = s * 0.35;
    brow.position.set(s * 0.42, 0.35, 0.45);
    head.add(brow);
  }
  // 下巴（會開）
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.15);
  head.add(jaw);
  const jawM = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.jaw);
  jawM.scale.set(0.46, 0.3, 1.15);
  jawM.position.z = 0.6;
  jawM.rotation.x = Math.PI; // 半球向上 = 下巴
  jaw.add(jawM);
  const mouthIn = new THREE.Mesh(new THREE.CircleGeometry(1, 12), m.mouth);
  mouthIn.rotation.x = -Math.PI / 2;
  mouthIn.scale.set(0.38, 0.95, 1);
  mouthIn.position.set(0, 0.01, 0.62);
  jaw.add(mouthIn);
  // 牙：上下各一個 InstancedMesh
  const toothGeo = new THREE.ConeGeometry(0.06, 0.2, 4);
  const teethUp = new THREE.InstancedMesh(toothGeo, m.tooth, 10);
  const teethDn = new THREE.InstancedMesh(toothGeo, m.tooth, 10);
  const tm = new THREE.Matrix4();
  const tq = new THREE.Quaternion();
  for (let i = 0; i < 10; i++) {
    const s = i < 5 ? -1 : 1;
    const k = (i % 5) / 4;
    const z = 0.35 + k * 1.15;
    const x = s * (0.36 - k * 0.2);
    tq.setFromEuler(new THREE.Euler(Math.PI, 0, 0));
    tm.compose(new THREE.Vector3(x, -0.24, z), tq, new THREE.Vector3(1, 1, 1));
    teethUp.setMatrixAt(i, tm);
    tq.identity();
    tm.compose(new THREE.Vector3(x * 0.95, 0.08, z * 0.95 + 0.05), tq, new THREE.Vector3(1, 1, 1));
    teethDn.setMatrixAt(i, tm);
  }
  head.add(teethUp);
  jaw.add(teethDn);
  // 眼
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), m.eye);
    e.scale.set(1, 0.7, 1.3);
    e.position.set(s * 0.5, 0.2, 0.55);
    head.add(e);
  }
  // 大角：兩支向後彎（一節節）+ 兩支細角
  for (const s of [-1, 1]) {
    const horn = new THREE.Group();
    horn.position.set(s * 0.38, 0.38, -0.2);
    horn.rotation.set(-0.9, s * 0.35, s * 0.25);
    head.add(horn);
    let parent = horn;
    for (let k = 0; k < 3; k++) {
      const seg = new THREE.Group();
      seg.position.y = k ? 0.7 - k * 0.1 : 0;
      seg.rotation.x = k ? -0.35 : 0;
      parent.add(seg);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - k * 0.05 - 0.02, 0.2 - k * 0.05, 0.75, 6), m.horn);
      c.position.y = 0.37;
      seg.add(c);
      parent = seg;
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.45, 6), m.horn);
    tip.position.y = 0.85;
    parent.add(tip);
    // 腮邊鰭（扇）
    const frill = new THREE.Mesh(fanShape(0.9, 1.6, 4), m.fin);
    frill.rotation.set(0, s * (Math.PI / 2 - 0.4), 0);
    frill.rotation.order = 'YXZ';
    frill.position.set(s * 0.6, 0.05, -0.15);
    head.add(frill);
    // 鬚
    const barbel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.9, 4), m.crest);
    barbel.position.set(s * 0.32, -0.25, 1.35);
    barbel.rotation.set(0.5, 0, s * 0.5);
    head.add(barbel);
  }
  // 頭頂鰭冠
  const headCrest = new THREE.Mesh(crestGeo, m.crest);
  headCrest.scale.set(1, 1.4, 1.6);
  headCrest.position.set(0, 0.45, -0.2);
  head.add(headCrest);

  // ---- 胸鰭（第 2 節）+ 尾扇 ----
  const fins = [-1, 1].map((s) => {
    const f = new THREE.Mesh(fanShape(1.3, 1.1, 4), m.fin);
    f.userData.side = s;
    g.add(f);
    return f;
  });
  const tail = new THREE.Mesh(fanShape(1.5, 1.5, 5), m.fin);
  g.add(tail);
  // 兩邊額外發光珠（沿身，唔郁物料）—— 用 Points 慳 draw call
  const glowN = N * 2;
  const glowPos = new Float32Array(glowN * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const glowPts = new THREE.Points(glowGeo, new THREE.PointsMaterial({ color: 0x84ffff, size: 0.28, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  glowPts.frustumCulled = false;
  g.add(glowPts);

  // ---- 氣泡（Points）：企定慢慢飄上、吼爆一團、俯衝拖尾 ----
  const BN = 110;
  const bPos = new Float32Array(BN * 3);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const bubbles = new THREE.Points(bGeo, new THREE.PointsMaterial({ color: 0xc8fbff, size: 0.22, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  bubbles.frustumCulled = false;
  g.add(bubbles);
  const bLife = new Float32Array(BN).fill(-1);
  const bVel = new Float32Array(BN * 3);
  let bNext = 0;
  let burstDone = false;
  const spawn = (p, vx, vy, vz) => {
    const i = bLife.findIndex((l) => l < 0);
    if (i < 0) return;
    bLife[i] = 1;
    bPos.set([p.x, p.y, p.z], i * 3);
    bVel.set([vx, vy, vz], i * 3);
  };

  // ---- 路徑：每個 mode 一條曲線；u = 0（頭）→ 1（尾）----
  const P = { roar: 0, dive: 0, swim: 0 };
  const ease = (k, target, dt, speed = 5) => k + (target - k) * Math.min(1, dt * speed);
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const D = new THREE.Vector3();
  // 企定：個頭喺前面高處，條頸向後落去，身圍住中間捲一圈半，尾喺最低
  function idleP(u, t, out) {
    const wob = Math.sin(t * 1.1 - u * 9) * 0.1;
    if (u < 0.12) {
      const k = u / 0.12;
      return out.set(Math.sin(t * 0.5) * 0.15 * (1 - k), 3.6 - k * 0.9 + Math.sin(t * 1.3) * 0.12 * (1 - k), 1.9 - k * 0.7);
    }
    const k = (u - 0.12) / 0.88;
    const phi = k * Math.PI * 2.6 + wob;
    const R = 1.9 - k * 0.5;
    return out.set(Math.sin(phi) * R, 2.7 - k * 2.05 + Math.sin(t * 1.4 - k * 11) * 0.14, Math.cos(phi) * R * 0.9 - 0.5 + 0.0 * k);
  }
  // 吼：頸打直抬高，頭喺 5.5 米
  function roarP(u, t, out) {
    if (u < 0.3) {
      const k = u / 0.3;
      return out.set(Math.sin(t * 9) * 0.05 * (1 - k), 5.7 - k * 3.2, 1.2 - k * 0.7 + Math.sin(k * 3) * 0.3);
    }
    return idleP(0.12 + ((u - 0.3) / 0.7) * 0.88, t, out);
  }
  // 俯衝：頭喺前下面，身一條直線向後上，左右波浪
  const DIVE = 0.95; // 斜度（rad）
  function diveP(u, t, out) {
    const L = u * 10;
    const amp = 0.25 + u * 0.55;
    return out.set(Math.sin(t * 7 - u * 10) * amp, 1.2 + Math.sin(DIVE) * L, 1.6 - Math.cos(DIVE) * L);
  }
  // 游返屋企：打橫一條直線向前游
  function swimP(u, t, out) {
    const L = u * 10;
    return out.set(Math.sin(t * 4.5 - u * 9) * (0.3 + u * 0.6), 2 + Math.sin(t * 2 - u * 6) * 0.15, 3 - L);
  }
  const pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  function pathAt(u, t, out) {
    idleP(u, t, out);
    if (P.roar > 0.001) out.lerp(roarP(u, t, A), P.roar);
    if (P.swim > 0.001) out.lerp(swimP(u, t, B), P.swim);
    if (P.dive > 0.001) out.lerp(diveP(u, t, C), P.dive);
    return out;
  }

  const Z = new THREE.Vector3(0, 0, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const mtx = new THREE.Matrix4();
  const scl = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const side = new THREE.Vector3();
  const up2 = new THREE.Vector3();
  // 方向 → quaternion（z 跟住 dir，背脊盡量向上）
  const orient = (d, out) => {
    side.crossVectors(UP, d);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    up2.crossVectors(d, side).normalize();
    tmpM.makeBasis(side, up2, d);
    return out.setFromRotationMatrix(tmpM);
  };

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 6);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.swim = ease(P.swim, mode === 'return' ? 1 : 0, dt, 4);

    for (let i = 0; i <= N; i++) pathAt(i / N, t, pts[i]);
    // 身節：喺 pts[i] 同 pts[i+1] 中間，向住頭
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      D.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5);
      dir.subVectors(pts[i], pts[i + 1]);
      const len = Math.max(0.2, dir.length());
      dir.multiplyScalar(1 / len);
      orient(dir, q);
      const r = radius(u);
      scl.set(r, r * 0.88, len * 0.95 + r * 0.45); // 重疊多啲：睇唔到一粒粒
      mtx.compose(D, q, scl);
      body.setMatrixAt(i, mtx);
      // 背鰭：喺節頂，細過身
      const cr = 0.3 + r * 0.75;
      scl.set(cr, cr * (1 + Math.sin(t * 3 - i) * 0.08), cr);
      A.set(0, r * 0.8, 0).applyQuaternion(q).add(D);
      mtx.compose(A, q, scl);
      crest.setMatrixAt(i, mtx);
      // 發光珠：兩邊
      for (const s of [0, 1]) {
        B.set((s ? 1 : -1) * r * 0.95, -r * 0.1, 0).applyQuaternion(q).add(D);
        glowPos.set([B.x, B.y, B.z], (i * 2 + s) * 3);
      }
    }
    body.instanceMatrix.needsUpdate = true;
    crest.instanceMatrix.needsUpdate = true;
    glowGeo.attributes.position.needsUpdate = true;

    // 頭：喺 pts[0]，向住前（企定 +z，俯衝向下）
    dir.subVectors(pts[0], pts[1]).normalize();
    const fwd = C.set(0, 0, 1);
    fwd.lerp(dir, 0.35 + P.dive * 0.65).normalize();
    head.position.copy(pts[0]);
    orient(fwd, head.quaternion);
    head.rotateX(-0.55 * P.roar + Math.sin(t * 0.9) * 0.06 * (1 - P.dive));
    head.rotateY(Math.sin(t * 0.6) * 0.25 * (1 - P.roar - P.dive));
    head.scale.setScalar(1.35);
    jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 0.7)) * 0.1 * (1 - P.roar) + P.roar * (0.75 + Math.sin(t * 25) * 0.05) + P.dive * 0.35;

    // 胸鰭：第 2 節兩邊，扇動
    dir.subVectors(pts[1], pts[2]).normalize();
    orient(dir, q);
    const r2 = radius(2 / N);
    for (const f of fins) {
      const s = f.userData.side;
      f.position.set(s * r2 * 0.9, -r2 * 0.2, 0).applyQuaternion(q).add(pts[2]);
      f.quaternion.copy(q);
      f.rotateY(s * (0.9 + P.dive * 0.6));
      f.rotateX(-Math.PI / 2 + 0.2);
      f.rotateZ(s * (Math.sin(t * (2.2 + P.dive * 6)) * 0.35 + 0.2));
    }
    // 尾扇
    dir.subVectors(pts[N - 1], pts[N]).normalize();
    orient(dir, q);
    tail.position.copy(pts[N]);
    tail.quaternion.copy(q);
    tail.rotateZ(Math.PI / 2 + Math.sin(t * 3) * 0.2);
    tail.rotateX(Math.PI / 2);

    // 發光：慢慢閃；吼 = 爆光
    m.body.emissiveIntensity = 1 + Math.sin(t * 1.6) * 0.35 + P.roar * 1.2 + P.dive * 0.5;
    m.eye.emissiveIntensity = 2.4 + Math.sin(t * 3) * 0.4 + (P.roar + P.dive) * 2;
    m.crest.emissiveIntensity = 0.8 + Math.sin(t * 2 + 1) * 0.25 + P.roar * 0.8;
    m.fin.emissiveIntensity = 0.6 + Math.sin(t * 1.7) * 0.2 + P.roar * 0.6;

    // 氣泡
    bNext -= dt;
    while (bNext < 0) {
      const busy = P.dive > 0.3 || P.swim > 0.5;
      bNext += busy ? 0.015 : 0.1;
      const i = Math.floor(Math.random() * N);
      A.copy(pts[i]).add(B.set((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
      if (busy) spawn(A, (Math.random() - 0.5) * 1.5, 1 + Math.random() * 2, -3 - Math.random() * 3);
      else spawn(A, (Math.random() - 0.5) * 0.3, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3);
    }
    if (P.roar > 0.5 && !burstDone) {
      burstDone = true;
      // 由個口噴出嚟
      A.set(0, -0.1, 1.6).applyQuaternion(head.quaternion).multiplyScalar(1.35).add(head.position);
      for (let k = 0; k < 55; k++) {
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 5;
        spawn(A, Math.cos(a) * s * 0.7, 1 + Math.random() * 4, 3 + Math.sin(a) * s * 0.7 + Math.random() * 3);
      }
    }
    if (P.roar < 0.1) burstDone = false;
    for (let i = 0; i < BN; i++) {
      if (bLife[i] < 0) {
        bPos[i * 3 + 1] = -999;
        continue;
      }
      bLife[i] -= dt * 0.5;
      bPos[i * 3] += (bVel[i * 3] + Math.sin(t * 3 + i) * 0.25) * dt;
      bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
      bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
      bVel[i * 3] *= 1 - dt * 0.9;
      bVel[i * 3 + 2] *= 1 - dt * 0.9;
    }
    bGeo.attributes.position.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head };
}
