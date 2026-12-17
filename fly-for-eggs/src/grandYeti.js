// 🏔️ Frosty Peaks 守護 Boss：Grand Yeti（大雪人王）—— 大約 5.5 米、白藍色亂毛（一嚿嚿毛團，唔係一個方塊）
// 冰藍色塊面同心口、冰柱皇冠 + 兩支冰角、大拳頭有冰晶指節、會呼出白霧
//
// const y = buildGrandYeti();  scene.add(y.g);  每格 y.animate(t, mode, dt)
// g 面向 +z，腳底 y = 0
// mode：'idle' 呼吸、膊頭擺、呼白霧 | 'roar' 舉高雙手、捶心口、雪圈爆開 | 'chase' 肚向下撲落嚟（雙手向前，雪拖尾）| 'return' 大步跑返屋企
// 慳 draw call：每舊身體部位嘅毛團 = 一個 InstancedMesh（instanceColor 白／淺藍）；物料只整一次；霧同雪用 Points

import * as THREE from 'three';

let M = null;
function mats() {
  if (M) return M;
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  M = {
    fur: S(0xffffff, { flatShading: true }),
    skin: S(0x8fc4e8, { roughness: 0.55, flatShading: true }),
    skinDark: S(0x5d93c4, { roughness: 0.6, flatShading: true }),
    ice: new THREE.MeshStandardMaterial({ color: 0xc9f4ff, roughness: 0.15, metalness: 0.2, emissive: 0x2a9fd6, emissiveIntensity: 0.55, transparent: true, opacity: 0.92, flatShading: true }),
    crystal: new THREE.MeshStandardMaterial({ color: 0xe0ffff, emissive: 0x40e0ff, emissiveIntensity: 1.6, roughness: 0.1, flatShading: true }),
    eye: new THREE.MeshStandardMaterial({ color: 0xe0ffff, emissive: 0x00e5ff, emissiveIntensity: 2.6 }),
    mouth: S(0x1b2a4a),
    tooth: S(0xffffff, { roughness: 0.3 }),
  };
  return M;
}

const clumpGeo = new THREE.IcosahedronGeometry(1, 0);
// 一撮毛：尖頭向下嘅五角錐（似一撮撮垂落嚟嘅長毛）
const tuftGeo = new THREE.ConeGeometry(1, 2.4, 5);
tuftGeo.rotateX(Math.PI); // 尖向 -y
tuftGeo.translate(0, -0.9, 0);
const FUR_COLS = [0xffffff, 0xf2f8ff, 0xdcecff, 0xc6dff7].map((c) => new THREE.Color(c));
// 毛團：喺一個橢球面上面隨機擺 n 嚿（向外、少少向下垂），一個 InstancedMesh
function furBlob(parent, n, rx, ry, rz, cx, cy, cz, size = 0.38, seed = 1, skipFront = false) {
  const mesh = new THREE.InstancedMesh(tuftGeo, mats().fur, n);
  const DOWN = new THREE.Vector3(0, -1, 0);
  const nrm = new THREE.Vector3();
  mesh.castShadow = true;
  let s = seed * 7919;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let k = 0;
  let guard = 0;
  while (k < n && guard++ < n * 10) {
    const th = rnd() * Math.PI * 2;
    const ph = Math.acos(2 * rnd() - 1);
    const nx = Math.sin(ph) * Math.cos(th);
    const ny = Math.cos(ph);
    const nz = Math.sin(ph) * Math.sin(th);
    if (skipFront && nz > 0.45 && ny > -0.6) continue; // 前面留位俾冰藍心口
    p.set(cx + nx * rx, cy + ny * ry, cz + nz * rz);
    // 毛撮：向外 + 向下垂（尖向下），少少亂轉
    nrm.set(nx, ny, nz).multiplyScalar(0.55).add(DOWN).normalize();
    q.setFromUnitVectors(DOWN, nrm);
    e.set(0, rnd() * 6, 0);
    q.multiply(new THREE.Quaternion().setFromEuler(e));
    const z = size * (0.7 + rnd() * 0.5);
    sc.set(z, z * (0.8 + rnd() * 0.5), z);
    m.compose(p, q, sc);
    mesh.setMatrixAt(k, m);
    mesh.setColorAt(k, FUR_COLS[Math.floor(rnd() * FUR_COLS.length)]);
    k++;
  }
  mesh.count = k;
  parent.add(mesh);
  return mesh;
}
function part(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mm = new THREE.Mesh(geo, mat);
  mm.position.set(x, y, z);
  mm.scale.set(sx, sy, sz);
  mm.castShadow = true;
  parent.add(mm);
  return mm;
}

export function buildGrandYeti() {
  const m = mats();
  const sphere = new THREE.SphereGeometry(1, 12, 9);
  const g = new THREE.Group();
  // rig：轉軸喺腰（撲落嚟嗰陣成個身向前傾）
  const rig = new THREE.Group();
  rig.position.y = 2.2;
  g.add(rig);

  // ---- 身（駝背、闊膊）----
  const torso = new THREE.Group();
  rig.add(torso);
  part(torso, sphere, m.fur, 0, 0.9, -0.1, 1.35, 1.35, 1.1); // 底層身
  furBlob(torso, 110, 1.38, 1.32, 1.1, 0, 0.95, -0.1, 0.3, 3, true);
  furBlob(torso, 40, 1.5, 0.5, 1.0, 0, 1.75, -0.2, 0.32, 5); // 膊頭厚毛
  // 冰藍心口 + 肚
  const chest = part(torso, sphere, m.skin, 0, 0.9, 0.62, 0.95, 1.05, 0.5);
  part(torso, sphere, m.skinDark, 0, 0.4, 0.78, 0.55, 0.4, 0.22);
  for (const s of [-1, 1]) part(torso, sphere, m.skinDark, s * 0.38, 1.3, 0.92, 0.36, 0.24, 0.1); // 胸肌線

  // ---- 頭 ----
  const head = new THREE.Group();
  head.position.set(0, 2.15, 0.35);
  head.scale.setScalar(1.25);
  torso.add(head);
  part(head, sphere, m.fur, 0, 0.1, -0.1, 0.78, 0.78, 0.72);
  furBlob(head, 45, 0.78, 0.75, 0.68, 0, 0.25, -0.15, 0.2, 9, true);
  part(head, sphere, m.skin, 0, -0.02, 0.4, 0.6, 0.56, 0.45); // 面
  part(head, sphere, m.skinDark, 0, 0.05, 0.8, 0.2, 0.14, 0.12); // 鼻
  // 眉：兩撮毛
  for (const s of [-1, 1]) {
    const brow = part(head, clumpGeo, m.fur, s * 0.24, 0.32, 0.72, 0.22, 0.1, 0.12);
    brow.rotation.z = s * -0.3;
  }
  const eyes = [-1, 1].map((s) => part(head, sphere, m.eye, s * 0.22, 0.17, 0.76, 0.09, 0.07, 0.05));
  // 口（吼會開）+ 牙
  const mouth = part(head, sphere, m.mouth, 0, -0.27, 0.74, 0.3, 0.06, 0.1);
  const teeth = [-1, 1].map((s) => {
    const tt = part(head, new THREE.ConeGeometry(0.06, 0.18, 4), m.tooth, s * 0.17, -0.2, 0.8);
    tt.rotation.x = Math.PI;
    return tt;
  });
  // 冰柱皇冠（一圈）+ 兩支大冰角
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(0.08, 0.5, 5), m.ice, 9);
  {
    const mm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      const h = 0.75 + (i % 2 ? 0 : 0.35) + (i === 4 ? 0.3 : 0);
      q.setFromEuler(new THREE.Euler(-0.15 * Math.cos(a), 0, 0.2 * Math.sin(a)));
      mm.compose(new THREE.Vector3(Math.sin(a) * 0.48, 0.7 + h * 0.25, Math.cos(a) * 0.4 - 0.05), q, new THREE.Vector3(1, h * 1.3, 1));
      crown.setMatrixAt(i, mm);
    }
  }
  head.add(crown);
  part(head, new THREE.TorusGeometry(0.5, 0.06, 5, 16), m.crystal, 0, 0.66, -0.05, 1, 1, 0.85).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const horn = new THREE.Group();
    horn.position.set(s * 0.62, 0.35, -0.1);
    horn.rotation.z = s * -1.1;
    head.add(horn);
    let parent = horn;
    for (let k = 0; k < 3; k++) {
      const seg = new THREE.Group();
      seg.position.y = k ? 0.42 : 0;
      seg.rotation.z = k ? s * 0.45 : 0;
      parent.add(seg);
      part(seg, new THREE.CylinderGeometry(0.11 - k * 0.03, 0.15 - k * 0.03, 0.46, 6), m.ice, 0, 0.22, 0);
      parent = seg;
    }
    part(parent, new THREE.ConeGeometry(0.07, 0.35, 6), m.ice, 0, 0.6, 0);
  }

  // ---- 手（大、長；拳頭冰晶指節）----
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group();
    sh.position.set(s * 1.35, 1.55, 0);
    sh.userData.side = s;
    torso.add(sh);
    furBlob(sh, 32, 0.5, 0.75, 0.5, 0, -0.55, 0, 0.22, 11 + s);
    part(sh, sphere, m.fur, 0, -0.55, 0, 0.48, 0.75, 0.48);
    const el = new THREE.Group();
    el.position.y = -1.2;
    sh.add(el);
    sh.userData.el = el;
    furBlob(el, 28, 0.45, 0.65, 0.45, 0, -0.5, 0, 0.21, 17 + s);
    part(el, sphere, m.fur, 0, -0.5, 0, 0.44, 0.65, 0.44);
    // 拳頭（冰藍）+ 冰晶指節
    part(el, sphere, m.skin, 0, -1.2, 0.05, 0.42, 0.38, 0.46);
    for (let k = 0; k < 4; k++) {
      const c = part(el, new THREE.OctahedronGeometry(0.1), m.crystal, (k - 1.5) * 0.16, -1.15, 0.45, 1, 1.6, 1);
      c.rotation.x = 0.8;
    }
    return sh;
  });

  // ---- 腳（粗短）----
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.62, 0, 0);
    hip.userData.side = s;
    rig.add(hip);
    furBlob(hip, 30, 0.55, 0.8, 0.55, 0, -0.95, 0, 0.23, 23 + s);
    part(hip, sphere, m.fur, 0, -0.95, 0, 0.52, 0.85, 0.52);
    part(hip, sphere, m.skin, 0, -2.05, 0.2, 0.5, 0.2, 0.68); // 大腳板
    for (let k = 0; k < 3; k++) part(hip, new THREE.ConeGeometry(0.06, 0.2, 4), m.ice, (k - 1) * 0.2, -2.05, 0.85, 1, 1, 1).rotation.x = Math.PI / 2;
    return hip;
  });

  // ---- 白霧 + 雪（Points）----
  const SN = 120;
  const sPos = new Float32Array(SN * 3);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const snow = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xf2fbff, size: 0.26, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  g.add(snow);
  const sLife = new Float32Array(SN).fill(-1);
  const sVel = new Float32Array(SN * 3);
  let sNext = 0;
  let breathT = 0;
  let burstDone = false;
  const spawn = (px, py, pz, vx, vy, vz) => {
    const i = sLife.findIndex((l) => l < 0);
    if (i < 0) return;
    sLife[i] = 1;
    sPos.set([px, py, pz], i * 3);
    sVel.set([vx, vy, vz], i * 3);
  };
  const mouthW = new THREE.Vector3();

  const P = { roar: 0, dive: 0, run: 0 };
  const ease = (k, target, dt, speed = 6) => k + (target - k) * Math.min(1, dt * speed);

  function animate(t, mode = 'idle', dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    P.roar = ease(P.roar, mode === 'roar' ? 1 : 0, dt, 7);
    P.dive = ease(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.run = ease(P.run, mode === 'return' ? 1 : 0, dt, 5);
    const idle = 1 - Math.max(P.roar, P.dive, P.run);
    const step = Math.sin(t * 7);
    const beat = Math.sin(t * 14); // 捶心口

    // 身：呼吸、膊頭擺；撲 = 成個身向前瞓（肚向下）
    const br = Math.sin(t * 1.6);
    torso.scale.set(1 + br * 0.02, 1 + br * 0.035, 1 + br * 0.025);
    torso.rotation.z = Math.sin(t * 0.8) * 0.06 * idle + step * 0.05 * P.run;
    torso.rotation.x = 0.12 * idle - 0.25 * P.roar + 0.2 * P.run;
    rig.rotation.x = P.dive * 1.1;
    rig.position.y = 2.2 + Math.abs(step) * 0.18 * P.run + P.dive * 0.3;
    head.rotation.x = -0.45 * P.roar - 0.75 * P.dive + Math.sin(t * 1.6) * 0.04 * idle;
    head.rotation.y = Math.sin(t * 0.5) * 0.3 * idle;
    mouth.scale.y = 0.06 + P.roar * (0.2 + Math.abs(beat) * 0.04) + P.dive * 0.1;
    teeth.forEach((tt) => (tt.position.y = -0.2 + P.roar * 0.02));

    // 手：企定垂低輕擺；吼 = 舉高 + 輪流捶心口；撲 = 雙手向前；跑 = 擺
    for (const a of arms) {
      const s = a.userData.side;
      const up = -2.7 + (s > 0 ? Math.max(0, beat) : Math.max(0, -beat)) * 1.5; // 一隻舉高、一隻捶落心口
      a.rotation.x = Math.sin(t * 1.2 + s) * 0.08 * idle + up * P.roar - 2.9 * P.dive - s * step * 0.8 * P.run;
      a.rotation.z = s * (0.18 * idle + 0.15 * P.roar + 0.25 * P.dive + 0.1 * P.run) - s * (s > 0 ? Math.max(0, beat) : Math.max(0, -beat)) * 0.6 * P.roar;
      a.userData.el.rotation.x = -0.3 * idle - 0.9 * P.roar * (s > 0 ? Math.max(0, beat) : Math.max(0, -beat)) - 0.15 * P.dive - 0.6 * P.run;
    }
    // 腳：跑擺；撲 = 向後拖
    for (const l of legs) {
      const s = l.userData.side;
      l.rotation.x = s * step * 0.7 * P.run + P.dive * 0.6 + Math.sin(t * 5 + s) * 0.12 * P.dive;
      l.rotation.z = s * 0.15 * P.dive;
    }

    // 發光
    m.eye.emissiveIntensity = 2.4 + Math.sin(t * 3) * 0.4 + (P.roar + P.dive) * 2;
    m.crystal.emissiveIntensity = 1.4 + Math.sin(t * 2.2) * 0.4 + P.roar * 1.5;
    m.ice.emissiveIntensity = 0.5 + Math.sin(t * 1.7) * 0.15 + P.roar * 0.4;

    // 白霧：每 ~2 秒由口呼一啖；雪：撲／跑 = 拖尾；吼 = 一圈雪爆開
    g.updateMatrixWorld();
    mouthW.set(0, -0.27, 0.9);
    head.localToWorld(mouthW);
    g.worldToLocal(mouthW);
    breathT -= dt;
    if (breathT < 0 && P.dive < 0.3) {
      breathT = 1.8 + Math.random() * 0.8;
      for (let k = 0; k < 8; k++) spawn(mouthW.x, mouthW.y, mouthW.z, (Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.4, 1 + Math.random() * 0.8);
    }
    sNext -= dt;
    while (sNext < 0) {
      const busy = P.dive > 0.3 || P.run > 0.5;
      sNext += busy ? 0.016 : 0.25;
      if (busy) spawn((Math.random() - 0.5) * 3, 1 + Math.random() * 4, -1 - Math.random() * 2, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, -6 - Math.random() * 3);
      else spawn((Math.random() - 0.5) * 3, 5 + Math.random(), (Math.random() - 0.5) * 3, 0, -0.6, 0); // 細雪由頭頂飄落
    }
    if (P.roar > 0.5 && !burstDone) {
      burstDone = true;
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2;
        const sp = 5 + Math.random() * 3;
        spawn(Math.cos(a) * 1.2, 0.4 + Math.random() * 0.6, Math.sin(a) * 1.2, Math.cos(a) * sp, 0.5 + Math.random(), Math.sin(a) * sp);
      }
    }
    if (P.roar < 0.1) burstDone = false;
    for (let i = 0; i < SN; i++) {
      if (sLife[i] < 0) {
        sPos[i * 3 + 1] = -999;
        continue;
      }
      sLife[i] -= dt * 0.6;
      sPos[i * 3] += (sVel[i * 3] + Math.sin(t * 2 + i) * 0.2) * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sVel[i * 3] *= 1 - dt * 1.2;
      sVel[i * 3 + 2] *= 1 - dt * 1.2;
    }
    sGeo.attributes.position.needsUpdate = true;
  }
  animate(0, 'idle', 0);
  return { g, animate, head, arms, legs };
}
