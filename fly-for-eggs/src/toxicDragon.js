// ☢️ Toxic Wasteland 守護 Boss：Toxic Dragon（毒龍）—— 深紫黑鱗、毒綠發光肚、背脊尖刺、滴酸液嘅口、綠色發光眼
// 身上有原創發光毒紋（三粒圈 + 彎爪紋），爛咗嘅蝙蝠翼（綠色發光翼膜），長尾巴尾端有刺
//
// const d = buildToxicDragon();  scene.add(d.g);  每格 d.animate(t, mode, dt)
// g 面向 +z，腳底 y = 0，高大約 6 米（連翼）
// mode：'idle' 翼收埋呼吸、口滴綠色酸液 | 'roar' 張翼、抬頭、噴一團毒氣 | 'chase' 翼向後收、俯衝（綠色毒氣尾） | 'return' 拍翼飛返屋企
// 慳 draw call：物料、geometry 只整一次；背刺用 InstancedMesh；毒氣用 Points

import * as THREE from 'three';

let M = null;
let G = null;
function mats() {
  if (M) return M;
  const sc = scaleTextures();
  M = {
    scale: new THREE.MeshStandardMaterial({ map: sc.map, emissiveMap: sc.glow, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.55, metalness: 0.2 }),
    belly: new THREE.MeshStandardMaterial({ map: bellyTexture(), emissive: 0x39ff14, emissiveIntensity: 0.9, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1a0f24, roughness: 0.5, metalness: 0.3, flatShading: true }),
    bone: new THREE.MeshStandardMaterial({ color: 0x2b1838, roughness: 0.6, flatShading: true }),
    spike: new THREE.MeshStandardMaterial({ color: 0x120a18, roughness: 0.25, metalness: 0.35, emissive: 0x1b5e20, emissiveIntensity: 0.4, flatShading: true }),
    membrane: new THREE.MeshStandardMaterial({ color: 0x2a1240, emissiveMap: veinTexture(), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.75, side: THREE.DoubleSide }),
    eye: new THREE.MeshStandardMaterial({ color: 0xccff90, emissive: 0x76ff03, emissiveIntensity: 3.2 }),
    acid: new THREE.MeshStandardMaterial({ color: 0xb2ff59, emissive: 0x64dd17, emissiveIntensity: 2.2, roughness: 0.2, transparent: true, opacity: 0.9 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xe8f5c8, roughness: 0.5 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x0b0410, emissive: 0x33691e, emissiveIntensity: 0.8 }),
  };
  return M;
}

// 鱗片：深紫黑 + 細鱗；glow：原創毒紋（三粒圈 + 三條彎爪）+ 綠色點
function scaleTextures() {
  const draw = (x, glow) => {
    x.fillStyle = glow ? '#000' : '#26143a';
    x.fillRect(0, 0, 256, 256);
    if (!glow) {
      for (let r = 0; r < 16; r++) {
        for (let c = 0; c < 16; c++) {
          x.fillStyle = (r + c) % 3 ? '#1b0d2b' : '#331c4d';
          x.beginPath();
          x.arc(c * 16 + (r % 2) * 8, r * 16, 9, 0, Math.PI);
          x.fill();
        }
      }
    }
    // 毒紋：中間圓 + 三粒細圈 + 三條彎爪
    for (const [cx, cy, s] of [[64, 70, 1], [190, 180, 0.8], [200, 50, 0.55], [60, 200, 0.6]]) {
      x.strokeStyle = glow ? '#76ff03' : '#5fd400';
      x.fillStyle = x.strokeStyle;
      x.lineWidth = 5 * s;
      x.beginPath();
      x.arc(cx, cy, 9 * s, 0, Math.PI * 2);
      x.stroke();
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 - Math.PI / 2;
        x.beginPath();
        x.arc(cx + Math.cos(a) * 24 * s, cy + Math.sin(a) * 24 * s, 7 * s, 0, Math.PI * 2);
        x.fill();
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 11 * s, cy + Math.sin(a) * 11 * s);
        x.quadraticCurveTo(cx + Math.cos(a + 0.9) * 30 * s, cy + Math.sin(a + 0.9) * 30 * s, cx + Math.cos(a + 1.5) * 34 * s, cy + Math.sin(a + 1.5) * 34 * s);
        x.stroke();
      }
    }
    let s = 5;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    x.fillStyle = glow ? '#64dd17' : '#4caf50';
    for (let i = 0; i < 26; i++) x.fillRect(rnd() * 256, rnd() * 256, 3, 3);
  };
  const make = (glow) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    draw(c.getContext('2d'), glow);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { map: make(false), glow: make(true) };
}
// 翼膜：深紫 + 發光綠色血管（emissiveMap）
function veinTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#04140a';
  x.fillRect(0, 0, 256, 256);
  let s = 3;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  x.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    let px = rnd() * 256;
    let py = rnd() * 256;
    let a = rnd() * Math.PI * 2;
    for (const [w, col] of [[5, '#0f5a22'], [2, '#5dff3a']]) {
      x.strokeStyle = col;
      x.lineWidth = w;
      let qx = px;
      let qy = py;
      let qa = a;
      let ss = s;
      x.beginPath();
      x.moveTo(qx, qy);
      for (let k = 0; k < 6; k++) {
        qa += (((ss = (ss * 9301 + 49297) % 233280) / 233280) - 0.5) * 1.2;
        qx += Math.cos(qa) * 18;
        qy += Math.sin(qa) * 18;
        x.lineTo(qx, qy);
      }
      x.stroke();
    }
    s = (s * 7 + 13) % 233280;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 肚：一格格橫紋
function bellyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#7cff3a';
  x.fillRect(0, 0, 64, 128);
  x.fillStyle = '#2e7d12';
  for (let y = 0; y < 128; y += 16) x.fillRect(0, y, 64, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function geos() {
  if (G) return G;
  G = {
    sphere: new THREE.SphereGeometry(1, 16, 12),
    low: new THREE.SphereGeometry(1, 10, 8),
    cone: new THREE.ConeGeometry(1, 1, 6),
    bone: new THREE.CylinderGeometry(0.5, 1, 1, 6),
    box: new THREE.BoxGeometry(1, 1, 1),
    snout: new THREE.CylinderGeometry(0.45, 1, 1, 4),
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
// 骨：由 (0,0,0) 指向 dir，長 len（細嗰頭喺尾）
function boneTo(parent, m, q, dir, len, r) {
  const o = new THREE.Mesh(q.bone, m);
  o.scale.set(r, len, r);
  const d = dir.clone().normalize();
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  o.position.copy(d).multiplyScalar(len / 2);
  o.castShadow = true;
  parent.add(o);
  return o;
}

// 一隻翼：翼臂 + 三條指骨 + 爛邊翼膜（向 +x 伸，左翼用 side = -1 鏡像）
function buildWing(side, m, q) {
  const root = new THREE.Group(); // 膊頭關節
  const fingers = [];
  const L = 2.6; // 翼臂
  const armDir = new THREE.Vector3(1, 0.35, -0.15);
  boneTo(root, m.bone, q, armDir, L, 0.16);
  const wrist = new THREE.Group();
  wrist.position.copy(armDir.clone().normalize().multiplyScalar(L));
  root.add(wrist);
  mesh(wrist, q.cone, m.spike, 0, 0.25, 0, 0.12, 0.5, 0.12); // 翼爪
  const tips = [
    new THREE.Vector3(2.6, 0.9, -0.4),
    new THREE.Vector3(2.9, -0.6, -1.0),
    new THREE.Vector3(1.8, -1.9, -1.4),
  ];
  for (const tp of tips) fingers.push(boneTo(wrist, m.bone, q, tp, tp.length(), 0.08));
  // 翼膜：膊頭 → 翼臂 → 指尖 → 爛邊 → 返身側
  const W = wrist.position;
  const P = (v) => v.clone().add(W);
  const pts = [new THREE.Vector3(0, 0, 0), W.clone(), P(tips[0]), P(tips[0]).lerp(P(tips[1]), 0.5).add(new THREE.Vector3(-0.5, -0.45, 0.1)), P(tips[1]), P(tips[1]).lerp(P(tips[2]), 0.45).add(new THREE.Vector3(-0.6, 0.35, 0.1)), P(tips[2]), new THREE.Vector3(0.9, -1.6, -1.0), new THREE.Vector3(0.2, -1.0, -0.6)];
  // 扇形三角形（由膊頭出）+ 指骨之間扇（由手腕出）
  const tri = [];
  const add = (a, b, c) => tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  add(pts[0], pts[1], pts[6]);
  add(pts[0], pts[6], pts[7]);
  add(pts[0], pts[7], pts[8]);
  for (let k = 2; k < 6; k++) add(pts[1], pts[k], pts[k + 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  const uv = [];
  for (let i = 0; i < tri.length; i += 3) uv.push(tri[i] / 5.5, (tri[i + 1] + 2.5) / 4.5);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mem = new THREE.Mesh(geo, m.membrane);
  mem.castShadow = true;
  root.add(mem);
  root.scale.x = side; // 鏡像
  return { root, wrist };
}

export function buildToxicDragon() {
  const m = mats();
  const q = geos();
  const g = new THREE.Group();
  const H = 2.15; // 身中心高度

  const body = new THREE.Group();
  body.position.y = H;
  g.add(body);
  // 身（長）+ 肚 + 心口
  mesh(body, q.sphere, m.scale, 0, 0, 0, 1.15, 1.05, 1.9);
  mesh(body, q.sphere, m.belly, 0, -0.32, 0.25, 0.95, 0.8, 1.7, false);
  mesh(body, q.sphere, m.scale, 0, 0.25, 1.2, 0.95, 0.95, 0.95);

  // 背刺 + 尾刺（InstancedMesh，一個 draw call）
  const spikeData = [];
  for (let k = 0; k < 7; k++) spikeData.push([0, 1.0 - Math.abs(k - 2) * 0.06, 1.3 - k * 0.45, 0.16, 0.5 - k * 0.03]);

  // ---- 頸 + 頭 ----
  const neck = new THREE.Group();
  neck.position.set(0, 0.55, 1.75);
  body.add(neck);
  const neckSegs = [];
  let parent = neck;
  for (let k = 0; k < 3; k++) {
    const seg = new THREE.Group();
    seg.position.set(0, k ? 0.42 : 0, k ? 0.22 : 0);
    parent.add(seg);
    mesh(seg, q.low, m.scale, 0, 0.22, 0.1, 0.44 - k * 0.04, 0.62, 0.46 - k * 0.04);
    mesh(seg, q.low, m.belly, 0, 0.16, 0.32, 0.27, 0.48, 0.2, false);
    neckSegs.push(seg);
    parent = seg;
  }
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.35);
  head.scale.setScalar(1.35);
  parent.add(head);
  mesh(head, q.sphere, m.scale, 0, 0.1, 0, 0.62, 0.52, 0.7); // 頭殼
  const snout = mesh(head, q.snout, m.scale, 0, 0.04, 0.72, 0.5, 1.0, 0.3); // 嘴筒（向前漸尖）
  snout.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  for (const s of [-1, 1]) mesh(head, q.low, m.dark, s * 0.13, 0.12, 1.15, 0.05, 0.04, 0.05, false); // 鼻孔
  mesh(head, q.box, m.dark, 0, 0.32, 0.25, 0.8, 0.14, 0.5).rotation.x = -0.15; // 眉骨
  const eyes = [-1, 1].map((s) => mesh(head, q.low, m.eye, s * 0.33, 0.24, 0.5, 0.1, 0.07, 0.1, false));
  for (const s of [-1, 1]) {
    const horn = mesh(head, q.cone, m.spike, s * 0.32, 0.45, -0.35, 0.12, 0.9, 0.12);
    horn.rotation.set(-1.1, 0, s * -0.25);
    const h2 = mesh(head, q.cone, m.spike, s * 0.5, 0.2, -0.3, 0.07, 0.5, 0.07);
    h2.rotation.set(-1.3, 0, s * -0.8);
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.25);
  head.add(jaw);
  mesh(jaw, q.box, m.dark, 0, -0.1, 0.45, 0.5, 0.14, 0.85);
  mesh(jaw, q.box, m.mouth, 0, 0.0, 0.45, 0.48, 0.06, 0.7, false);
  // 牙（上 + 下）
  const teeth = new THREE.InstancedMesh(q.cone, m.tooth, 10);
  const tm = new THREE.Matrix4();
  const tq = new THREE.Quaternion();
  for (let k = 0; k < 10; k++) {
    const s = k % 2 ? 1 : -1;
    const zz = 0.45 + Math.floor(k / 2) * 0.14;
    tq.setFromEuler(new THREE.Euler(Math.PI, 0, 0));
    tm.compose(new THREE.Vector3(s * 0.24, -0.15, zz), tq, new THREE.Vector3(0.04, 0.16, 0.04));
    teeth.setMatrixAt(k, tm);
  }
  head.add(teeth);
  // 酸液滴（掛喺口邊）
  const drips = [-1, 1].map((s) => mesh(jaw, q.low, m.acid, s * 0.22, -0.25, 0.75, 0.06, 0.14, 0.06, false));

  // ---- 腳（四隻）----
  const legs = [];
  for (const [lx, lz] of [[-0.8, 0.9], [0.8, 0.9], [-0.85, -0.9], [0.85, -0.9]]) {
    const hip = new THREE.Group();
    hip.position.set(lx, -0.4, lz);
    hip.userData.side = Math.sign(lx) * (lz > 0 ? 1 : -1);
    body.add(hip);
    mesh(hip, q.low, m.scale, 0, -0.4, 0, 0.38, 0.65, 0.42);
    const foot = mesh(hip, q.box, m.dark, 0, -1.6, 0.2, 0.42, 0.2, 0.6);
    mesh(hip, q.bone, m.bone, 0, -1.1, 0.05, 0.22, 0.9, 0.22);
    foot.rotation.x = 0.05;
    legs.push(hip);
  }

  // ---- 翼 ----
  const wings = [-1, 1].map((s) => {
    const w = buildWing(s, m, q);
    w.root.position.set(s * 0.75, 0.75, 0.6);
    body.add(w.root);
    w.side = s;
    return w;
  });

  // ---- 尾：5 節，尾端三支刺 ----
  const tail = [];
  parent = body;
  let tz = -1.75;
  for (let k = 0; k < 6; k++) {
    const seg = new THREE.Group();
    seg.position.set(0, k ? 0 : -0.1, tz);
    parent.add(seg);
    const r = 0.55 - k * 0.08;
    mesh(seg, q.low, m.scale, 0, 0, -0.35, r, r * 0.9, 0.6);
    if (k < 5) spikeData.push([seg, r * 0.85, -0.35, 0.1 - k * 0.01, 0.35 - k * 0.04]);
    tail.push(seg);
    parent = seg;
    tz = -0.6;
  }
  const tip = tail[tail.length - 1];
  for (const [a, b] of [[0, 1], [-0.7, 0.6], [0.7, 0.6]]) {
    const sp = mesh(tip, q.cone, m.spike, a * 0.25, b * 0.15, -0.9, 0.14, 0.75, 0.14);
    sp.rotation.set(-Math.PI / 2, 0, a);
  }
  // 背刺 InstancedMesh（身上嗰幾支喺 body；尾上嗰啲每格跟尾郁）
  const spikes = new THREE.InstancedMesh(q.cone, m.spike, spikeData.length);
  spikes.castShadow = true;
  spikes.frustumCulled = false;
  g.add(spikes);
  const sp = new THREE.Vector3();
  const sQ = new THREE.Quaternion();
  const sS = new THREE.Vector3();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
  const placeSpikes = () => {
    g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const mm = new THREE.Matrix4();
    spikeData.forEach((d, i) => {
      const owner = typeof d[0] === 'number' ? body : d[0];
      const lx = typeof d[0] === 'number' ? d[0] : 0;
      mm.multiplyMatrices(inv, owner.matrixWorld);
      sp.set(lx, d[1] + d[4] / 2, d[2]).applyMatrix4(mm);
      sQ.setFromRotationMatrix(mm).multiply(tilt);
      sS.set(d[3], d[4], d[3]);
      tm.compose(sp, sQ, sS);
      spikes.setMatrixAt(i, tm);
    });
    spikes.instanceMatrix.needsUpdate = true;
  };

  // ---- 毒氣：口邊滴、吼噴一團、俯衝拖尾（Points，g 入面）----
  const N = 130;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const gas = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9cff57, size: 0.42, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  gas.frustumCulled = false;
  g.add(gas);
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
  const P = { roar: 0, dive: 0, fly: 0 };
  const ease = (k, target, dt, s = 6) => k + (target - k) * Math.min(1, dt * s);
  const mouthPos = new THREE.Vector3();

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 7);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.fly = ease(P.fly, mode === 'return' ? 1 : 0, dt, 5);
    const idle = 1 - Math.max(P.roar, P.dive, P.fly);
    const breathe = Math.sin(t * 1.4);
    const flap = Math.sin(t * 6);

    // 身：呼吸；飛 = 上落 + 腳縮埋；俯衝 = 頭向下
    body.position.y = H + breathe * 0.05 * idle + flap * 0.2 * P.fly + P.fly * 0.6 + P.roar * 0.2;
    body.rotation.x = P.dive * 0.9 - P.roar * 0.25 + P.fly * 0.1;
    body.rotation.z = Math.sin(t * 0.7) * 0.03 * idle;
    body.scale.set(1 + breathe * 0.02 * idle, 1 + breathe * 0.03 * idle, 1);
    for (const l of legs) l.rotation.x = Math.sin(t * 1.1 + l.userData.side) * 0.05 * idle - (P.fly + P.dive) * 0.8;

    // 頸 + 頭：企定望四周；吼 = 抬頭向天；俯衝 = 伸直向前
    neckSegs.forEach((s, i) => {
      s.rotation.x = (0.15 - i * 0.12) * idle - 0.35 * P.roar + 0.25 * P.dive + Math.sin(t * 1.4 - i * 0.6) * 0.05;
      s.rotation.y = Math.sin(t * 0.5 - i * 0.4) * 0.15 * idle;
    });
    head.rotation.x = 0.2 * idle - 0.45 * P.roar + 0.35 * P.dive;
    jaw.rotation.x = P.roar * (0.6 + Math.sin(t * 28) * 0.06) + Math.max(0, Math.sin(t * 0.8)) * 0.12 * idle + P.dive * 0.25;
    drips.forEach((d, k) => {
      const ph = (t * 0.9 + k * 0.5) % 1;
      d.scale.set(0.06, 0.1 + ph * 0.25, 0.06);
      d.position.y = -0.22 - ph * 0.25;
    });

    // 翼：企定 = 收埋（向後摺、貼身）呼吸；吼 = 大張；俯衝 = 向後掃；飛 = 拍
    for (const w of wings) {
      const s = w.side;
      const fold = idle + P.dive * 0.7;
      // y 正數（× 邊）= 向後掃；z 正數 = 向上舉
      w.root.rotation.set(
        -0.15 * fold - 0.1 * P.roar,
        s * (0.95 * idle + 0.2 * P.roar + 1.25 * P.dive + 0.1 * P.fly),
        s * (0.55 * idle + 0.35 * P.roar + 0.15 * P.dive + flap * 0.75 * P.fly + breathe * 0.06 * idle),
      );
      w.wrist.rotation.set(0, s * (1.15 * idle + 0.45 * P.dive + flap * 0.25 * P.fly), s * (-0.5 * idle - 0.2 * P.dive));
    }

    // 尾：慢慢擺；俯衝 = 拉直
    tail.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 1.3 - i * 0.6) * (0.18 * idle + 0.08 * P.fly + 0.1 * P.roar);
      s.rotation.x = (0.08 + i * 0.02) * idle - P.dive * 0.12 + flap * 0.04 * P.fly;
    });
    placeSpikes();

    // 發光
    m.scale.emissiveIntensity = 1.0 + Math.sin(t * 1.6) * 0.35 + P.roar * 1.5 + P.dive * 0.5;
    m.belly.emissiveIntensity = 0.8 + Math.sin(t * 1.4) * 0.25 + P.roar;
    m.membrane.emissiveIntensity = 0.5 + Math.sin(t * 2.2) * 0.15 + P.roar * 0.8 + P.dive * 0.3;
    m.eye.emissiveIntensity = 3 + Math.sin(t * 3) * 0.5 + (P.roar + P.dive) * 2.5;
    eyes.forEach((e) => (e.scale.y = 0.07 - P.roar * 0.02));

    // 毒氣
    head.updateWorldMatrix(true, false);
    mouthPos.set(0, -0.15, 1.15).applyMatrix4(head.matrixWorld);
    g.worldToLocal(mouthPos);
    next -= dt;
    while (next < 0) {
      const busy = P.dive > 0.3 || P.fly > 0.5;
      next += busy ? 0.014 : 0.16;
      if (busy) spawn((Math.random() - 0.5) * 2.5, H + (Math.random() - 0.5) * 1.5 + 1.5, -2 - Math.random() * 2, (Math.random() - 0.5) * 1.5, 2 + Math.random() * 2.5, -5 - Math.random() * 3);
      else spawn(mouthPos.x + (Math.random() - 0.5) * 0.3, mouthPos.y, mouthPos.z, (Math.random() - 0.5) * 0.3, -0.6 - Math.random() * 0.6, 0.2);
    }
    if (P.roar > 0.5 && !burst) {
      burst = true;
      for (let k = 0; k < 70; k++) {
        const a = (Math.random() - 0.5) * 1.6;
        const up = Math.random();
        spawn(mouthPos.x, mouthPos.y, mouthPos.z, Math.sin(a) * (3 + Math.random() * 4), 1 + up * 4, Math.cos(a) * (4 + Math.random() * 5));
      }
    }
    if (P.roar < 0.1) burst = false;
    for (let i = 0; i < N; i++) {
      if (life[i] < 0) {
        pos[i * 3 + 1] = -999;
        continue;
      }
      life[i] -= dt * 0.6;
      pos[i * 3] += (vel[i * 3] + Math.sin(t * 2 + i) * 0.4) * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      vel[i * 3] *= 1 - dt * 1.0;
      vel[i * 3 + 2] *= 1 - dt * 1.0;
    }
    geo.attributes.position.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head, wings, legs, tail };
}
