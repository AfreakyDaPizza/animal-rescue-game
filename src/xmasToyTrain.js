// 🚂 聖誕玩具火車（Issue #38，小朋友：「MAKE IT A ROOM PERHAPS ? WITH TRAINS CYCLING AROUND」）
// Christmas Hall 入面兜圈嘅玩具火車：一架喺牆上高高嘅木架（沿住四幅牆兜），一架喺地上圍住聖誕樹兜。
// 慳 draw call：每卡車用 vertex color 焊成 1 個 mesh（+ 1 個發光 mesh：車頭燈、窗），
//   整架車 = 卡數 × 2；煙 = 1 個 Points（兩架車共用）。
// 用法：
//   const path = loopPath(points)           // 一條閉合路線（XZ），pathAt(s) 由長度攞位置
//   roundedRect(x0, x1, z0, z1, r) / circle(cx, cz, r) → points
//   const smoke = createSmoke(live)          // 煙（共用）
//   const t = createToyTrain(live, path, { y, scale, speed, colors, cars, smoke }) → t.update(dt, time)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLOW, glowTexture } from './winterModels.js';

const PI = Math.PI;

// ---------- 路線 ----------
export function roundedRect(x0, x1, z0, z1, r, step = 0.25) {
  const pts = [];
  const seg = (ax, az, bx, bz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
  };
  const arc = (cx, cz, a0) => {
    const n = Math.max(2, Math.ceil((r * PI) / 2 / step));
    for (let i = 0; i < n; i++) {
      const a = a0 + ((PI / 2) * i) / n;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  seg(x0 + r, z0, x1 - r, z0);
  arc(x1 - r, z0 + r, -PI / 2);
  seg(x1, z0 + r, x1, z1 - r);
  arc(x1 - r, z1 - r, 0);
  seg(x1 - r, z1, x0 + r, z1);
  arc(x0 + r, z1 - r, PI / 2);
  seg(x0, z1 - r, x0, z0 + r);
  arc(x0 + r, z0 + r, PI);
  return pts;
}
export function circle(cx, cz, r, step = 0.25) {
  const n = Math.ceil((2 * PI * r) / step);
  return Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * PI * 2) * r, cz + Math.sin((i / n) * PI * 2) * r]);
}
export function loopPath(pts) {
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[pts.length];
  // 由長度 s 攞 (x, z)
  function at(s, out) {
    s = ((s % total) + total) % total;
    let lo = 0;
    let hi = pts.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[(lo + 1) % pts.length];
    const t = (s - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo]);
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    return out;
  }
  return { pts, total, at };
}

// 路軌：枕木 + 兩條路軌（靜態，加落 root 等 bakeStatic 焊埋）
export function addTrack(root, path, { y = 0, gauge = 0.55, tieW = 0.95, tieStep = 0.5, tieMat, railMat }) {
  const tie = new THREE.BoxGeometry(tieW, 0.07, 0.2);
  const ties = [];
  const rails = [];
  const p = { x: 0, z: 0 };
  const q = { x: 0, z: 0 };
  const m4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const n = Math.floor(path.total / tieStep);
  for (let i = 0; i < n; i++) {
    const s = i * tieStep;
    path.at(s, p);
    path.at(s + 0.05, q);
    const a = Math.atan2(q.x - p.x, q.z - p.z);
    quat.setFromAxisAngle(up, a);
    const g = tie.clone();
    g.applyMatrix4(m4.compose(new THREE.Vector3(p.x, y + 0.035, p.z), quat, new THREE.Vector3(1, 1, 1)));
    ties.push(g);
  }
  // 路軌：一段段（每段 ≈ 0.5 米），兩邊
  const seg = 0.5;
  const m = Math.ceil(path.total / seg);
  for (let i = 0; i < m; i++) {
    path.at(i * seg, p);
    path.at((i + 1) * seg, q);
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    const a = Math.atan2(q.x - p.x, q.z - p.z);
    quat.setFromAxisAngle(up, a);
    const nx = Math.cos(a);
    const nz = -Math.sin(a);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.07, 0.08, len + 0.02);
      g.applyMatrix4(m4.compose(new THREE.Vector3((p.x + q.x) / 2 + (nx * s * gauge) / 2, y + 0.11, (p.z + q.z) / 2 + (nz * s * gauge) / 2), quat, new THREE.Vector3(1, 1, 1)));
      rails.push(g);
    }
  }
  const a = new THREE.Mesh(mergeGeometries(ties), tieMat);
  const b = new THREE.Mesh(mergeGeometries(rails), railMat);
  a.receiveShadow = b.receiveShadow = true;
  root.add(a, b);
}

// ---------- 一卡車：vertex color 焊埋 ----------
function kit() {
  const body = [];
  const glow = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const put = (arr) => (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    c.set(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    arr.push(g);
  };
  return { body: put(body), glow: put(glow), body_: body, glow_: glow };
}
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const BLACK = 0x26262b;
const GOLDC = 0xffc107;
const SNOWC = 0xf6faff;

function wheels(K, zs, r, color) {
  for (const z of zs)
    for (const s of [-1, 1]) {
      K.body(CYL(r, r, 0.12, 14), color, s * 0.5, r, z, 0, 0, PI / 2);
      K.body(CYL(r * 0.35, r * 0.35, 0.14, 8), GOLDC, s * 0.52, r, z, 0, 0, PI / 2);
    }
}
function chassis(K, len) {
  K.body(BOX(0.92, 0.2, len - 0.1), BLACK, 0, 0.42, len / 2);
  K.body(BOX(0.14, 0.12, 0.3), BLACK, 0, 0.4, -0.08); // 鈎
}
// 車頭（長 3.2；向 -z）
function loco(K, C) {
  chassis(K, 3.2);
  wheels(K, [1.25, 2.05], 0.36, C.wheel);
  wheels(K, [0.45], 0.24, C.wheel);
  K.body(CYL(0.43, 0.43, 1.9, 14), C.boiler, 0, 0.98, 1.0, PI / 2);
  for (const z of [0.25, 0.95, 1.65]) K.body(CYL(0.45, 0.45, 0.08, 14), GOLDC, 0, 0.98, z, PI / 2);
  K.body(CYL(0.42, 0.42, 0.16, 14), BLACK, 0, 0.98, 0.02, PI / 2);
  K.body(CYL(0.15, 0.11, 0.55, 10), BLACK, 0, 1.6, 0.4);
  K.body(CYL(0.27, 0.15, 0.24, 10), BLACK, 0, 1.95, 0.4);
  K.body(CYL(0.28, 0.28, 0.05, 10), GOLDC, 0, 2.08, 0.4);
  K.body(new THREE.SphereGeometry(0.2, 10, 8), GOLDC, 0, 1.42, 1.15);
  K.body(CYL(0.08, 0.16, 0.2, 8), GOLDC, 0, 1.5, 1.6);
  // 駕駛室
  K.body(BOX(1.0, 1.05, 1.05), C.cab, 0, 1.15, 2.6);
  K.body(BOX(1.2, 0.12, 1.3), C.roof, 0, 1.73, 2.6);
  K.body(BOX(1.1, 0.08, 1.2), SNOWC, 0, 1.82, 2.6);
  K.body(BOX(1.04, 0.08, 1.09), GOLDC, 0, 0.66, 2.6);
  K.glow(BOX(1.03, 0.34, 0.42), 0xffe39a, 0, 1.32, 2.5);
  // 排障器 + 頭燈 + 花環
  K.body(BOX(0.9, 0.32, 0.38), GOLDC, 0, 0.36, -0.12, 0.55);
  K.body(BOX(0.28, 0.26, 0.2), GOLDC, 0, 1.52, 0.02);
  K.glow(BOX(0.2, 0.18, 0.06), 0xfff3b0, 0, 1.52, -0.09);
  K.body(new THREE.TorusGeometry(0.22, 0.06, 6, 14), 0x1e7a3a, 0, 0.98, -0.08);
  K.glow(new THREE.SphereGeometry(0.06, 6, 5), 0xff5252, 0, 0.76, -0.1);
  // 汽缸
  for (const s of [-1, 1]) K.body(CYL(0.13, 0.13, 0.55, 10), C.boiler, s * 0.42, 0.5, 0.55, PI / 2);
}
function wagon(K, C, kind, i) {
  const len = 2.3;
  chassis(K, len);
  wheels(K, [0.5, 1.8], 0.24, C.wheel);
  if (kind === 'gifts') {
    K.body(BOX(1.0, 0.5, 2.15), C.wagon[i % C.wagon.length], 0, 0.78, len / 2);
    K.body(BOX(1.04, 0.08, 2.19), GOLDC, 0, 1.05, len / 2);
    const gc = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa, 0xfafafa];
    [[-0.22, 0.45, 0.46], [0.24, 0.6, 0.42], [-0.2, 1.15, 0.5], [0.22, 1.25, 0.4], [-0.15, 1.75, 0.44], [0.2, 1.8, 0.48]].forEach(([x, z, s], k) => {
      K.body(BOX(s, s, s), gc[(k + i) % gc.length], x, 1.0 + s / 2, z, 0, k * 0.4, 0);
      K.body(BOX(s + 0.02, s + 0.02, 0.08), GOLDC, x, 1.0 + s / 2, z, 0, k * 0.4, 0);
    });
  } else if (kind === 'coach') {
    K.body(BOX(1.0, 0.9, 2.15), C.wagon[i % C.wagon.length], 0, 1.0, len / 2);
    K.body(BOX(1.14, 0.14, 2.3), C.roof, 0, 1.52, len / 2);
    K.body(BOX(1.0, 0.1, 2.1), SNOWC, 0, 1.63, len / 2);
    K.body(BOX(1.04, 0.08, 2.19), GOLDC, 0, 0.6, len / 2);
    for (const z of [0.5, 1.15, 1.8]) K.glow(BOX(1.03, 0.32, 0.38), 0xffe39a, 0, 1.12, z);
  } else if (kind === 'candy') {
    K.body(CYL(0.44, 0.44, 2.0, 14), 0xfafafa, 0, 0.98, len / 2, PI / 2);
    for (let k = 0; k < 5; k++) K.body(CYL(0.455, 0.455, 0.17, 14), 0xe53935, 0, 0.98, 0.35 + k * 0.4, PI / 2);
    K.body(CYL(0.16, 0.2, 0.22, 10), GOLDC, 0, 1.5, len / 2);
  } else {
    // caboose（守車）
    K.body(BOX(1.0, 0.85, 1.8), C.caboose, 0, 0.98, 1.1);
    K.body(BOX(1.14, 0.12, 2.0), C.roof, 0, 1.47, 1.1);
    K.body(BOX(0.6, 0.38, 0.7), C.caboose, 0, 1.72, 1.1);
    K.body(BOX(0.72, 0.1, 0.82), C.roof, 0, 1.95, 1.1);
    K.body(BOX(0.64, 0.08, 0.74), SNOWC, 0, 2.03, 1.1);
    K.glow(BOX(1.02, 0.3, 0.36), 0xffe39a, 0, 1.08, 0.7);
    K.glow(BOX(1.02, 0.3, 0.36), 0xffe39a, 0, 1.08, 1.5);
    K.glow(BOX(0.62, 0.16, 0.3), 0xffe39a, 0, 1.75, 1.1);
    for (const s of [-1, 1]) K.body(BOX(0.06, 0.45, 0.06), GOLDC, s * 0.42, 0.75, 2.2);
    K.body(BOX(0.9, 0.06, 0.06), GOLDC, 0, 0.95, 2.2);
    K.glow(BOX(0.14, 0.14, 0.06), 0xff1744, 0, 1.1, 2.03);
  }
  return len;
}

let bodyMat = null;
let glowMat = null;
function finish(K) {
  bodyMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.12 });
  glowMat ??= Object.assign(GLOW(0xffffff, 1.5).clone(), { vertexColors: true });
  // GLOW 嘅 emissive 係白色：用 onBeforeCompile 令 emissive 跟 vertex color 色
  if (!glowMat.userData.patched) {
    glowMat.userData.patched = true;
    glowMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;');
    };
  }
  const g = new THREE.Group();
  const b = new THREE.Mesh(mergeGeometries(K.body_), bodyMat);
  b.castShadow = true;
  g.add(b);
  if (K.glow_.length) g.add(new THREE.Mesh(mergeGeometries(K.glow_), glowMat));
  return g;
}

export function buildToyTrain(C, kinds) {
  const cars = [];
  let front = 0;
  {
    const K = kit();
    loco(K, C);
    cars.push({ g: finish(K), front, len: 3.2 });
    front += 3.2 + 0.25;
  }
  kinds.forEach((kind, i) => {
    const K = kit();
    const len = wagon(K, C, kind, i);
    cars.push({ g: finish(K), front, len });
    front += len + 0.25;
  });
  return { cars, length: front, chimney: new THREE.Vector3(0, 2.15, 0.4) };
}

// ---------- 煙（一個 Points 俾晒所有火車用）----------
export function createSmoke(parent, n = 70) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const mat = new THREE.PointsMaterial({ size: 1.1, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  parent.add(pts);
  const P = Array.from({ length: n }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 1, max: 1 }));
  let k = 0;
  return {
    puff(x, y, z, big = 1) {
      const p = P[k++ % n];
      Object.assign(p, { x, y, z, vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 0.7, vz: (Math.random() - 0.5) * 0.5, life: 0, max: (1.2 + Math.random() * 0.6) * big });
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        const p = P[i];
        p.life += dt;
        const t = Math.min(1, p.life / p.max);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = t >= 1 ? -99 : p.y;
        pos[i * 3 + 2] = p.z;
        col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1;
        col[i * 4 + 3] = t >= 1 ? 0 : (1 - t) * 0.75 * Math.min(1, t * 6);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// ---------- 一架會兜圈嘅火車 ----------
export function createToyTrain(parent, path, { y = 0, scale = 1, speed = 3, colors, cars: kinds, smoke, start = 0 }) {
  const T = buildToyTrain(colors, kinds);
  const wraps = T.cars.map((c) => {
    const w = new THREE.Group();
    w.scale.setScalar(scale);
    w.add(c.g);
    parent.add(w);
    return { w, c };
  });
  const head = wraps[0].w;
  let s = start;
  let puffT = 0;
  const a = { x: 0, z: 0 };
  const b = { x: 0, z: 0 };
  const look = new THREE.Vector3();
  const chim = new THREE.Vector3();
  return {
    head,
    update(dt, time) {
      s += speed * dt;
      wraps.forEach(({ w, c }, i) => {
        path.at(s - c.front * scale, a);
        path.at(s - (c.front + c.len) * scale, b);
        w.position.set(a.x, y + Math.abs(Math.sin(time * 9 + i * 1.3)) * 0.025 * scale, a.z);
        look.set(b.x, w.position.y, b.z);
        w.lookAt(look);
      });
      puffT -= dt;
      if (smoke && puffT <= 0) {
        puffT = 0.16;
        chim.copy(T.chimney);
        head.localToWorld(chim);
        smoke.puff(chim.x, chim.y, chim.z, scale);
      }
    },
  };
}
