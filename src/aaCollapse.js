// 💥 12-13 Admin Abuse：成個地圖震、崩塌變碎石（Issue #38）
// 淨係「蓋」一層嘢喺 Hub 上面（地裂、隕石坑、打斜咗嘅大地塊、碎石堆、爛牆、煙、塵），完全可以收返（restore）
//   createCollapse(scene) → { setK(k), update(dt, time), dust(k), remove() }
//   k = 0（冇嘢）→ 1（全部崩晒）；Hub 本身唔郁（安全：收返即刻變返原狀）
// 畫面震：shakeCanvas(el, amount)（CSS，任何鏡頭／第一身第三身都得，唔會郁到玩家）
import * as THREE from 'three';
import { HUB } from './hubShape.js';

const PI = Math.PI;
function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 大地裂（深色裂縫 + 入面暗橙色光）
function bigCrackTexture() {
  const r = rnd(38);
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  const paths = [];
  const line = (x, y, a, len, w, d) => {
    const pts = [[x, y]];
    for (let i = 0; i < 8; i++) {
      a += (r() - 0.5) * 0.7;
      x += Math.cos(a) * len / 8;
      y += Math.sin(a) * len / 8;
      pts.push([x, y]);
      if (d && r() < 0.35) line(x, y, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.45, w * 0.6, d - 1);
    }
    paths.push({ pts, w });
  };
  for (let i = 0; i < 11; i++) line(512, 512, (i / 11) * PI * 2 + r() * 0.3, 430 + r() * 80, 26, 2);
  for (const [col, mul, blur] of [['rgba(255,120,40,0.55)', 1.9, 30], ['rgba(28,20,18,1)', 1, 0], ['rgba(255,150,60,0.9)', 0.22, 8]]) {
    g.strokeStyle = col;
    g.shadowColor = col;
    g.shadowBlur = blur;
    for (const p of paths) {
      g.lineWidth = p.w * mul;
      g.beginPath();
      p.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createCollapse(scene) {
  const r = rnd(1213);
  const root = new THREE.Group();
  root.position.set(HUB.cx, 0, HUB.cz);
  scene.add(root);
  const R = HUB.r;

  // 1️⃣ 地裂（三塊大裂紋貼地）
  const crackM = new THREE.MeshBasicMaterial({ map: bigCrackTexture(), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const [x, z, s, rot] of [[0, 0, 70, 0], [-18, -14, 34, 1.1], [20, 12, 30, 2.3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), crackM);
    m.rotation.set(-PI / 2, 0, rot);
    m.position.set(x, 0.09, z);
    m.renderOrder = 2;
    root.add(m);
  }
  // 2️⃣ 隕石坑（深色底 + 凸起邊）
  const pitM = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 1 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0x6d5f55, roughness: 1, flatShading: true });
  const pits = [];
  for (let i = 0; i < 7; i++) {
    const a = r() * PI * 2;
    const d = 6 + r() * (R - 12);
    const s = 2.2 + r() * 2.8;
    const p = new THREE.Group();
    p.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    const pit = new THREE.Mesh(new THREE.CircleGeometry(s, 18).rotateX(-PI / 2), pitM);
    pit.position.y = 0.1;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(s, s * 0.28, 5, 18).rotateX(PI / 2), rimM);
    rim.scale.y = 0.6;
    rim.position.y = 0.05;
    p.add(pit, rim);
    root.add(p);
    pits.push(p);
  }
  // 3️⃣ 打斜咗嘅大地塊（草 + 泥 + 石）
  const slabs = [];
  const topM = new THREE.MeshStandardMaterial({ color: 0x7c9a5a, roughness: 1, flatShading: true });
  const soilM = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 1, flatShading: true });
  const stoneM = new THREE.MeshStandardMaterial({ color: 0x9e9a94, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2 + r() * 0.2;
    const d = 8 + r() * (R - 10);
    const w = 3 + r() * 5;
    const dd = 2.5 + r() * 4;
    const g = new THREE.Group();
    const stone = r() < 0.35;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, dd), stone ? stoneM : topM);
    top.position.y = 0.25;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 2.6, dd * 0.96), soilM);
    soil.position.y = -1.3;
    g.add(top, soil);
    g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    g.userData = { rx: (r() - 0.5) * 0.9, rz: (r() - 0.5) * 0.9, ry: r() * PI, lift: 0.4 + r() * 1.6, delay: r() * 0.5 };
    root.add(g);
    slabs.push(g);
  }
  // 4️⃣ 碎石（InstancedMesh）+ 爛牆塊
  const N = 260;
  const rockM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), rockM, N);
  const rockData = [];
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = r() * PI * 2;
    const d = Math.sqrt(r()) * (R - 2);
    const s = 0.4 + r() * r() * 2.4;
    rockData.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, s, rx: r() * 3, ry: r() * 3, delay: r() });
    rocks.setColorAt(i, col.setHSL(0.07, 0.08 + r() * 0.1, 0.32 + r() * 0.28));
  }
  rocks.frustumCulled = false;
  root.add(rocks);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  // 5️⃣ 煙柱 + 塵（Sprite）
  const puff = puffTexture();
  const smokes = [];
  for (let i = 0; i < 16; i++) {
    const a = r() * PI * 2;
    const d = r() * (R - 4);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: i % 3 ? 0x8d7f74 : 0x5d534d, transparent: true, opacity: 0, depthWrite: false }));
    sp.position.set(Math.cos(a) * d, 2 + r() * 6, Math.sin(a) * d);
    sp.userData = { base: sp.position.y, s: 8 + r() * 10, sp: 0.3 + r() * 0.5, ph: r() * 6 };
    root.add(sp);
    smokes.push(sp);
  }
  // 6️⃣ 由天跌落嚟嘅石（崩塌嗰陣）
  const FN = 40;
  const fall = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.7, 0), new THREE.MeshStandardMaterial({ color: 0x7a6e66, roughness: 1, flatShading: true }), FN);
  fall.frustumCulled = false;
  root.add(fall);
  const fallData = Array.from({ length: FN }, () => ({ x: 0, y: -50, z: 0, vy: 0, s: 1, on: false }));
  let fallOn = false;
  // 塵粒子
  const DN = 300;
  const dPos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dPos.set([(r() - 0.5) * R * 2, r() * 12, (r() - 0.5) * R * 2], i * 3);
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xc8b8a6, size: 0.22, transparent: true, opacity: 0, depthWrite: false }));
  dust.frustumCulled = false;
  root.add(dust);

  let K = 0;
  root.visible = false;
  function place(k) {
    K = k;
    root.visible = k > 0.001;
    crackM.opacity = Math.min(1, k * 1.6);
    pits.forEach((p, i) => p.scale.setScalar(Math.max(0.001, Math.min(1, k * 2 - i * 0.08))));
    for (const s of slabs) {
      const u = Math.max(0, Math.min(1, (k - s.userData.delay * 0.5) * 2));
      const e = u * u * (3 - 2 * u);
      s.visible = u > 0;
      s.position.y = -2.2 + (2.2 + s.userData.lift - 0.8) * e;
      s.rotation.set(s.userData.rx * e, s.userData.ry, s.userData.rz * e);
    }
    for (let i = 0; i < N; i++) {
      const d = rockData[i];
      const u = Math.max(0, Math.min(1, (k - d.delay * 0.6) * 2.5));
      _e.set(d.rx, d.ry, 0);
      _m.compose(_v.set(d.x, d.s * 0.35 * u - (1 - u) * 1.5, d.z), _q.setFromEuler(_e), _s.setScalar(Math.max(0.001, d.s * u)));
      rocks.setMatrixAt(i, _m);
    }
    rocks.instanceMatrix.needsUpdate = true;
    dust.material.opacity = 0.7 * k;
  }
  place(0);

  return {
    get k() { return K; },
    setK: place,
    falling(on) {
      fallOn = on;
    },
    update(dt, time) {
      if (!root.visible) return;
      for (const s of smokes) {
        s.material.opacity = 0.45 * K * (0.7 + 0.3 * Math.sin(time * 0.6 + s.userData.ph));
        s.position.y = s.userData.base + Math.sin(time * s.userData.sp + s.userData.ph) * 1.2;
        s.scale.setScalar(s.userData.s * (0.9 + 0.1 * Math.sin(time * 0.4 + s.userData.ph)));
      }
      const P = dGeo.attributes.position.array;
      for (let i = 0; i < DN; i++) {
        P[i * 3 + 1] -= dt * 0.4;
        P[i * 3] += Math.sin(time * 0.5 + i) * dt * 0.5;
        if (P[i * 3 + 1] < 0) P[i * 3 + 1] += 12;
      }
      dGeo.attributes.position.needsUpdate = true;
      // 天上跌石
      for (let i = 0; i < FN; i++) {
        const f = fallData[i];
        if (!f.on && fallOn && Math.random() < dt * 1.5) {
          const a = Math.random() * PI * 2;
          const d = Math.random() * R;
          Object.assign(f, { x: Math.cos(a) * d, z: Math.sin(a) * d, y: 30 + Math.random() * 20, vy: -10, s: 0.5 + Math.random() * 1.6, on: true });
        }
        if (f.on) {
          f.vy -= 22 * dt;
          f.y += f.vy * dt;
          if (f.y < 0.3) f.on = false;
        }
        _e.set(time * 2 + i, time + i, 0);
        _m.compose(_v.set(f.x, f.on ? f.y : -60, f.z), _q.setFromEuler(_e), _s.setScalar(f.s));
        fall.setMatrixAt(i, _m);
      }
      fall.instanceMatrix.needsUpdate = true;
    },
    // 天空 + 霧：啡色塵霧（k 跟崩塌程度）
    applySky(scene2, skyU) {
      if (K <= 0.001) return;
      const dustCol = new THREE.Color(0x8c7a6a);
      scene2.background.lerp(dustCol, K * 0.7);
      scene2.fog.color.copy(scene2.background);
      skyU.bottom.value.copy(scene2.background);
      skyU.top.value.lerp(new THREE.Color(0x4a3f3a), K * 0.6);
    },
    remove() {
      place(0);
      fallOn = false;
    },
  };
}

// 📳 畫面震（CSS：唔郁鏡頭、唔郁玩家）；amount 0 = 停
let shakeEl = null;
export function shakeCanvas(el, amount) {
  if (!el) return;
  shakeEl = el;
  if (amount <= 0.001) {
    el.style.transform = '';
    return;
  }
  const a = amount * 14;
  el.style.transform = `translate(${(Math.random() - 0.5) * a}px, ${(Math.random() - 0.5) * a}px) rotate(${(Math.random() - 0.5) * amount * 0.6}deg) scale(${1 + amount * 0.04})`;
}
export const stopShake = () => shakeCanvas(shakeEl, 0);
