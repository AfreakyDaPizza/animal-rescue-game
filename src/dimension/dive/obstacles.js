// 💥 潛水障礙物（parkour！）v3（Issue #38；小朋友：「make it biggr with parkcore to dodge」）
// 撞到 = 彈開 + 冇咗少少 air（唔會即刻輸）。Dash（Q）衝緊嗰陣唔會中。
//   🌟 金環（游過 = 🍭 + 🫧）       🧊 浮冰（推開你）            🌊 水流（推你）
//   ⛲ 氣泡噴泉（一陣陣射你上去）   ⚡ 電水母（閃開！）           🎄 聖誕波炸彈（掂到就「啵」）
//   ⚓ 搖嚟搖去嘅錨（Shipwreck）     ⚙️ 冰刀輪（轉緊，睇準先過）   🧊 跌落嚟嘅冰柱（Trench）
//   🧊 會崩嘅冰隧道（入咗就要快啲游）  🪨 秘密洞地震（攞咗鑰匙：落石 + 倒數逃走）
// 美術全部加入 ocean.js 嘅地帶 Group（跟地帶一齊開關）；重複嘅嘢用 InstancedMesh。冇燈。
//
// const ob = createObstacles(O, { mobile })
//   ob.reset()                                   // 每次落水：金環、炸彈、冰柱、隧道返晒嚟
//   ob.update(dt, time, p, rad) → R              // p = 潛水員本地座標
//     R.hit（null 或 { kind, n: Vector3 }）、R.force（Vector3 加速度）、R.launch（向上速度 / 0）、R.rings（今格攞咗幾多個環）、R.events（['pop', 'zap', 'tunnelStart', ...]）
//   ob.quake(sec)                                // 🪨 秘密洞地震（落石）
//   ob.list                                      // [{ kind, x, y, z }]（測試：dv.obstacle('anchor')）
//   ob.tunnelState                               // 'idle' | 'collapsing' | 'reset'

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dotTexture, rng } from '../kit.js';
import { floorY, ceilY, zoneIdAt } from './ocean.js';
import { DIVE_CURRENT_PUSH, DIVE_GEYSER_LAUNCH, DIVE_TUNNEL_SPEED } from '../../data/dive.js';

const PI = Math.PI;
const TAU = PI * 2;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  if (Array.isArray(color)) for (let i = 0; i < n; i++) arr.set(color, i * 3);
  else {
    c.setHex(color);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const place = (g, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => {
  g.rotateZ(rz);
  g.rotateX(rx);
  g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};

export function createObstacles(O, { mobile = false } = {}) {
  const r = rng(9031);
  const Z = O.zoneGroups;
  const list = [];
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, flatShading: true });
  const glowM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const iceM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.1, emissive: 0x1a4a66, transparent: true, opacity: 0.9 });
  const _v = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const R = { hit: null, n: new THREE.Vector3(), force: new THREE.Vector3(), launch: 0, rings: 0, ringAt: null, events: [] };
  const hit = (kind, fx, fy, fz, p) => {
    if (R.hit) return;
    R.n.set(p.x - fx, p.y - fy, p.z - fz);
    if (R.n.lengthSq() < 1e-6) R.n.set(0, 1, 0);
    R.n.normalize();
    R.hit = { kind, n: R.n };
  };

  // ================= 🌟 金環 =================
  const RINGS = [
    // 🫧 Shallows（教你：游過金環！）
    [0, -6, -12], [3, -8, -24], [-3, -10, -36], [-8, -12, -50], [0, -13, -66], [8, -11, -82],
    // 🍬 Reef：右邊高窿後面 + 左邊
    [27, -11, -146], [27, -11, -160], [32, -12, -172], [-30, -18, -180], [-36, -22, -193],
    // ⚓ Wrecks：右上秘密小窿前後 + 沉船上面
    [44, -27, -452], [44, -27, -472], [40, -29, -484], [-26, -38, -398], [30, -40, -432],
    // ❄️ Trench
    [0, -68, -530], [0, -76, -556], [0, -82, -582],
    // 🌑 Abyss
    [-20, -100, -670], [0, -104, -700], [20, -110, -726], [12, -120, -760],
  ];
  // 🌿 Kelp：沿住迷宮正路
  O.maze.path.forEach((c, i) => {
    if (i % 2 === 1) RINGS.push([c.x, floorY(c.x, c.z) + 8, c.z]);
  });
  const rings = RINGS.map(([x, y, z], i) => {
    const nx = RINGS[i + 1] ? RINGS[i + 1][0] - x : 0;
    const nz = RINGS[i + 1] ? RINGS[i + 1][2] - z : -1;
    const a = Math.abs(nz) > 0.1 || Math.abs(nx) > 0.1 ? Math.atan2(nx, nz) : 0;
    const yy = Math.min(ceilY(x, z) - 2.6, Math.max(floorY(x, z) + 2.6, y));
    list.push({ kind: 'ring', x, y: yy, z });
    return { x, y: yy, z, nx: Math.sin(a), nz: Math.cos(a), r: 2.3, got: false, a };
  });
  const ringMesh = new THREE.InstancedMesh(colored(new THREE.TorusGeometry(2.3, 0.18, 6, 28), [1.7, 1.3, 0.3]), glowM, rings.length);
  ringMesh.frustumCulled = false;
  O.group.add(ringMesh);
  const placeRing = (i, time) => {
    const g = rings[i];
    const s = g.got ? 0.0001 : 1 + Math.sin(time * 3 + i) * 0.05;
    _m.compose(_p.set(g.x, g.got ? -999 : g.y, g.z), _q.setFromEuler(_e.set(0, g.a, time * 0.8 + i, 'YXZ')), _s.setScalar(s));
    ringMesh.setMatrixAt(i, _m);
  };

  // ================= 🧊 浮冰（Shallows，喺冰底下面左右飄）=================
  const floes = [];
  for (const [z, x0, amp, w, d, w2] of [[-42, 0, 14, 9, 7, 0.32], [-58, -6, 16, 11, 6, 0.26], [-74, 6, 13, 8, 8, 0.38], [-90, -4, 15, 10, 7, 0.3]]) {
    const y = -3.6;
    const g = mergeGeometries([
      colored(new THREE.BoxGeometry(w, 1.6, d), 0xbfefff),
      colored(place(new THREE.BoxGeometry(w * 0.7, 0.6, d * 0.6), 0, -1, 0), 0x9fdcf5),
      colored(place(new THREE.ConeGeometry(0.35, 1.4, 5), w * 0.3, -1.6, d * 0.2, { rx: PI }), 0xd6f4ff),
      colored(place(new THREE.ConeGeometry(0.3, 1.1, 5), -w * 0.25, -1.4, -d * 0.25, { rx: PI }), 0xd6f4ff),
    ]);
    const mesh = new THREE.Mesh(g, iceM);
    Z.shallows.add(mesh);
    const solid = O.solids.box(x0 - w / 2, x0 + w / 2, y - 1.6, y + 0.8, z - d / 2, z + d / 2);
    floes.push({ mesh, solid, x0, y, z, amp, w, d, w2, ph: r() * TAU, x: x0, vx: 0 });
    list.push({ kind: 'floe', x: x0, y, z });
  }

  // ================= 🌊 水流 =================
  const currents = [];
  const streakGeo = colored(new THREE.BoxGeometry(0.07, 0.07, 2.4), [0.6, 1.5, 1.9]);
  const streakMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const addCurrent = (x0, x1, y0, y1, z0, z1, dir, k) => {
    const d = new THREE.Vector3(...dir).normalize();
    const zone = zoneIdAt((z0 + z1) / 2);
    const N = mobile ? 26 : 44;
    const mesh = new THREE.InstancedMesh(streakGeo, streakMat, N);
    mesh.frustumCulled = false;
    Z[zone].add(mesh);
    const seeds = Array.from({ length: N }, () => [r(), r(), r(), 0.7 + r() * 0.6]);
    const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), d, k, mesh, seeds, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d) };
    currents.push(c);
    list.push({ kind: 'current', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
  };
  addCurrent(-40, -8, -18, -3, -68, -96, [1, 0, 0], 0.55); // Shallows：橫推
  if (O.maze.path.length > 8) {
    for (const i of [3, Math.floor(O.maze.path.length * 0.6)]) {
      const c = O.maze.path[i];
      addCurrent(c.x - 5, c.x + 5, -44, -18, c.z - 5, c.z + 5, [0, 0, 1], 0.7); // Kelp：逆流
    }
  }
  addCurrent(-22, 22, -76, -30, -545, -578, [0, 0, 1], 1.0); // Trench：逆流（貼住海底游就冇咁大力）
  addCurrent(-30, 30, -112, -64, -700, -718, [0, -1, 0], 0.8); // Abyss：向下扯

  // ================= ⛲ 氣泡噴泉 =================
  const geysers = [];
  const jetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.3, 1.6), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  for (const [x, z, ph] of [[36, -196, 0], [-8, -535, 0.3], [10, -562, 1.9], [-4, -586, 3.1], [24, -682, 0.8], [-20, -728, 2.2]]) {
    const y0 = floorY(x, z);
    const top = ceilY(x, z) - 0.5;
    const zone = zoneIdAt(z);
    const base = new THREE.Mesh(mergeGeometries([
      colored(new THREE.CylinderGeometry(2.2, 2.8, 0.8, 10), 0x37474f),
      colored(place(new THREE.TorusGeometry(1.6, 0.2, 6, 16), 0, 0.45, 0, { rx: PI / 2 }), [0.4, 2.2, 2.6]),
    ]), std);
    base.position.set(x, y0 + 0.2, z);
    Z[zone].add(base);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.9, top - y0, 12, 1, true), jetMat.clone());
    jet.position.set(x, (y0 + top) / 2, z);
    Z[zone].add(jet);
    geysers.push({ x, z, y0, top, r: 2.2, period: 4.6, on: 2.0, ph, jet, state: 0 });
    list.push({ kind: 'geyser', x, y: y0 + 3, z });
  }

  // ================= ⚡ 電水母 =================
  const jellyFields = [];
  const jellyGeo = (() => {
    const parts = [colored(new THREE.SphereGeometry(0.95, 10, 6, 0, TAU, 0, PI / 2), [1, 1, 1])];
    parts.push(colored(place(new THREE.SphereGeometry(0.45, 8, 5), 0, 0.25, 0), [1.6, 1.6, 1.6]));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      parts.push(colored(place(new THREE.BoxGeometry(0.07, 2.2, 0.07), Math.cos(a) * 0.55, -1.1, Math.sin(a) * 0.55, { rz: Math.cos(a) * 0.15 }), [0.8, 0.8, 0.8]));
    }
    return mergeGeometries(parts);
  })();
  const jellyMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const addJellies = (n, x0, x1, z0, z1, cols) => {
    const zone = zoneIdAt((z0 + z1) / 2);
    const js = [];
    for (let i = 0; i < n; i++) {
      const x = r.range(x0, x1);
      const z = r.range(z0, z1);
      const f = floorY(x, z);
      const c = ceilY(x, z);
      if (c - f < 6) continue;
      js.push({ x, z, y: r.range(f + 3, c - 3), amp: 1.5 + r() * 2.5, sp: 0.5 + r() * 0.7, ph: r() * TAU, s: 1.1 + r() * 0.6, col: new THREE.Color(...r.pick(cols)), cx: x, cy: 0, cz: z });
    }
    const mesh = new THREE.InstancedMesh(jellyGeo, jellyMat, js.length);
    mesh.frustumCulled = false;
    js.forEach((j, i) => mesh.setColorAt(i, j.col));
    Z[zone].add(mesh);
    jellyFields.push({ js, mesh, z0: Math.max(z0, z1), z1: Math.min(z0, z1) });
    for (const j of js) list.push({ kind: 'jelly', x: j.x, y: j.y, z: j.z });
  };
  const ZAP = [[2.4, 2.2, 0.6], [0.6, 2.2, 2.6], [2.2, 1.0, 2.6]];
  addJellies(mobile ? 12 : 16, -46, 46, -162, -200, ZAP);
  addJellies(6, -18, 18, -598, -575, ZAP);
  addJellies(mobile ? 14 : 20, -52, 52, -664, -716, ZAP);
  addJellies(8, -50, 50, -750, -780, ZAP);

  // ================= 🎄 聖誕波炸彈（掂到 = 啵！）=================
  const BOMBS = [
    [-12, -118, 6], [14, -130, 9], [-34, -142, 7], [6, -176, 10], [-10, -214, 8], [30, -232, 6],
    [-24, -418, 9], [10, -404, 13], [20, -452, 10], [-14, -470, 12], [4, -496, 9], [40, -506, 8],
    [-30, -662, 14], [10, -676, 18], [-8, -702, 12], [34, -712, 16], [-40, -738, 14], [16, -748, 20], [-14, -768, 12], [24, -776, 9],
  ];
  if (O.maze.path.length > 10) for (const i of [5, 9, Math.floor(O.maze.path.length * 0.8)]) {
    const c = O.maze.path[Math.min(i, O.maze.path.length - 1)];
    BOMBS.push([c.x + 2, c.z - 2, 8]);
  }
  const bombs = BOMBS.map(([x, z, h]) => {
    const f = floorY(x, z);
    const y = Math.min(ceilY(x, z) - 2.5, f + h);
    list.push({ kind: 'bomb', x, y, z });
    return { x, z, y, f, ph: r() * TAU, popped: 0, grow: 1, col: new THREE.Color(r.pick([0xd32f2f, 0x2e7d32, 0x1565c0, 0xf9a825, 0x8e24aa])) };
  });
  const bombBodyGeo = (() => {
    const parts = [colored(new THREE.IcosahedronGeometry(1.0, 1), [1, 1, 1])];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const el = k % 2 ? 0.45 : -0.35;
      const d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      const g = new THREE.BoxGeometry(0.22, 0.22, 0.5);
      g.lookAt(d);
      g.translate(d.x * 1.0, d.y * 1.0, d.z * 1.0);
      parts.push(colored(g, [1.6, 1.3, 0.4]));
    }
    parts.push(colored(place(new THREE.CylinderGeometry(0.32, 0.38, 0.35, 8), 0, 1.05, 0), [1.4, 1.1, 0.35]));
    parts.push(colored(place(new THREE.TorusGeometry(0.2, 0.06, 5, 10), 0, 1.35, 0), [1.4, 1.1, 0.35]));
    return mergeGeometries(parts);
  })();
  const bombMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.6 });
  const bombBody = new THREE.InstancedMesh(bombBodyGeo, bombMat, bombs.length);
  const bombChain = new THREE.InstancedMesh(colored(new THREE.CylinderGeometry(0.06, 0.06, 1, 4).translate(0, -0.5, 0), 0x455a64), std, bombs.length);
  const bombSpark = new THREE.InstancedMesh(colored(new THREE.OctahedronGeometry(0.28, 0), [2.6, 2.0, 0.6]), glowM, bombs.length);
  bombs.forEach((b, i) => bombBody.setColorAt(i, b.col));
  for (const m of [bombBody, bombChain, bombSpark]) {
    m.frustumCulled = false;
    O.group.add(m);
  }

  // ================= ⚓ 搖嚟搖去嘅錨（Shipwreck Graveyard）=================
  const anchorGeo = (L) => {
    const parts = [];
    const IRON = 0x3d4a55;
    for (let y = -0.3, k = 0; y > -L + 3.2; y -= 0.85, k++) parts.push(colored(place(new THREE.TorusGeometry(0.32, 0.1, 4, 8), 0, y, 0, { ry: k % 2 ? PI / 2 : 0 }), IRON));
    const ay = -L;
    parts.push(colored(place(new THREE.BoxGeometry(0.55, 4.2, 0.55), 0, ay + 1.2, 0), IRON)); // 柄
    parts.push(colored(place(new THREE.TorusGeometry(0.5, 0.14, 5, 10), 0, ay + 3.5, 0), IRON));
    for (let k = 0; k < 5; k++) parts.push(colored(place(new THREE.BoxGeometry(0.62, 0.62, 0.62), -1.6 + k * 0.8, ay + 2.6, 0), k % 2 ? 0xfff4f4 : 0xd32f2f)); // 拐杖糖橫棍
    for (const s of [-1, 1]) {
      parts.push(colored(place(new THREE.BoxGeometry(2.0, 0.5, 0.5), s * 0.9, ay - 0.55, 0, { rz: s * 0.5 }), IRON)); // 臂
      parts.push(colored(place(new THREE.ConeGeometry(0.6, 1.3, 4), s * 1.95, ay + 0.15, 0, { rz: -s * 0.4 }), 0x546e7a)); // 爪
      parts.push(colored(place(new THREE.BoxGeometry(0.4, 0.2, 0.62), s * 1.2, ay - 0.15, 0, { rz: s * 0.5 }), 0xeaf6ff)); // 霜
    }
    return mergeGeometries(parts);
  };
  const anchors = [];
  for (const [x, z, L, amp, w, ph] of [[0, -394, 24, 0.75, 1.15, 0], [-6, -418, 22, 0.8, 1.35, 1.5], [6, -444, 26, 0.7, 1.0, 3.0], [-4, -480, 24, 0.8, 1.25, 0.6], [14, -500, 22, 0.75, 1.4, 2.2]]) {
    const top = ceilY(x, z) + 0.6;
    const Lc = Math.min(L, top - floorY(x, z) - 4);
    const mesh = new THREE.Mesh(anchorGeo(Lc), std);
    mesh.position.set(x, top, z);
    Z.wrecks.add(mesh);
    // 天花上面嘅鐵環
    const hook = new THREE.Mesh(colored(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 8), 0x37474f), std);
    hook.position.set(x, top - 0.2, z);
    Z.wrecks.add(hook);
    anchors.push({ x, z, top, L: Lc, amp, w, ph, mesh, hx: x, hy: top - Lc, hz: z });
    list.push({ kind: 'anchor', x, y: top - Lc, z });
  }

  // ================= ⚙️ 冰刀輪 =================
  const wheels = [];
  const wheelGeo = (R, n) => {
    const parts = [colored(place(new THREE.CylinderGeometry(1.1, 1.1, 1.4, 10), 0, 0, 0, { rx: PI / 2 }), 0x546e7a)];
    parts.push(colored(place(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 8), 0, 0, 0, { rx: PI / 2 }), [2.4, 0.5, 0.4]));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const len = R - 0.9;
      const mid = 0.9 + len / 2;
      parts.push(colored(place(new THREE.BoxGeometry(len, 1.2, 0.35), Math.cos(a) * mid, Math.sin(a) * mid, 0, { rz: a }), 0xbfefff));
      parts.push(colored(place(new THREE.BoxGeometry(len, 0.18, 0.4), Math.cos(a) * mid - Math.sin(a) * 0.62, Math.sin(a) * mid + Math.cos(a) * 0.62, 0, { rz: a }), [0.6, 2.2, 2.6]));
    }
    return mergeGeometries(parts);
  };
  const addWheel = (x, y, z, R, n, w, axis = 'z') => {
    const zone = zoneIdAt(z);
    const geo = wheelGeo(R, n);
    const mesh = new THREE.Mesh(geo, iceM);
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    if (axis === 'x') holder.rotation.y = PI / 2;
    holder.add(mesh);
    Z[zone].add(holder);
    wheels.push({ x, y, z, R, n, w, axis, mesh, a: 0 });
    list.push({ kind: 'wheel', x, y, z });
  };
  for (const [x, y, s] of O.wreckGate.wheels) addWheel(x, y, O.wreckGate.z, s * 0.72 + 0.4, 3, x === 0 ? 1.25 : -1.5);
  addWheel(10, -122.6, -786.6, 6.2, 3, 0.9); // 🔴 裂縫前面（睇準先入！）
  addWheel(-18, -108, -734, 8, 4, 0.7, 'x');
  addWheel(22, -100, -690, 7, 3, -0.85);

  // ================= 🧊 跌落嚟嘅冰柱（Trench）=================
  const ICI = [];
  for (let z = -516; z > -596; z -= 5.5) ICI.push([r.range(-12, 12), z + r.range(-1.5, 1.5)]);
  for (let z = -632; z > -648; z -= 6) ICI.push([r.range(-10, 10), z]);
  const icicles = ICI.map(([x, z]) => {
    const top = ceilY(x, z) + 0.3;
    list.push({ kind: 'icicle', x, y: top - 2, z });
    return { x, z, top, y: top, vy: 0, state: 'idle', t: 0, len: 3.6 + r() * 1.4 };
  });
  const iciGeo = mergeGeometries([
    colored(place(new THREE.ConeGeometry(0.75, 1, 6), 0, -0.5, 0, { rx: PI }), 0xd6f4ff),
    colored(place(new THREE.ConeGeometry(0.3, 0.5, 5), 0.4, -0.2, 0.2, { rx: PI }), 0xaee6ff),
  ]);
  const iciMesh = new THREE.InstancedMesh(iciGeo, iceM, icicles.length);
  iciMesh.frustumCulled = false;
  Z.trench.add(iciMesh);

  // ================= 🧊 會崩嘅冰隧道 =================
  const T = O.tunnel;
  const SEG = 7;
  const segLen = (T.z0 - T.z1) / SEG;
  const segs = [];
  const chunkGeo = mergeGeometries([
    colored(new THREE.BoxGeometry(T.w - 0.1, T.h - 0.1, segLen - 0.15), 0x9fdcf5),
    colored(place(new THREE.BoxGeometry(T.w * 0.5, 0.3, segLen * 0.6), -0.4, T.h / 2 - 0.05, 0.2), 0xeaf6ff),
    colored(place(new THREE.BoxGeometry(0.12, T.h * 0.7, 0.12), 0.6, 0, segLen / 2 - 0.05, { rz: 0.4 }), 0x5fb8e8),
  ]);
  for (let k = 0; k < SEG; k++) {
    const zc = T.z0 - (k + 0.5) * segLen;
    const mesh = new THREE.Mesh(chunkGeo, iceM);
    mesh.visible = false;
    mesh.position.set(T.x, T.y, zc);
    Z.trench.add(mesh);
    // 隧道頂嘅裂紋燈（白 → 紅）
    const warn = new THREE.Mesh(new THREE.BoxGeometry(T.w * 0.8, 0.1, segLen * 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.2, 1.5), toneMapped: false }));
    warn.position.set(T.x, T.y + T.h / 2 - 0.06, zc);
    Z.trench.add(warn);
    const solid = O.solids.box(T.x - T.w / 2, T.x + T.w / 2, T.y - T.h / 2, T.y + T.h / 2, zc - segLen / 2, zc + segLen / 2, { off: true });
    segs.push({ zc, mesh, warn, solid, state: 'up', t: 0, at: 0, fallY: 0 });
  }
  const TUN = { state: 'idle', t: 0, dir: -1 };
  list.push({ kind: 'tunnel', x: T.x, y: T.y, z: T.z0 + 4 });

  // ================= 🪨 秘密洞地震（落石）=================
  const ROCKS = 10;
  const rocks = Array.from({ length: ROCKS }, () => ({ x: 0, y: -999, z: 0, vy: 0, on: false, s: 1 }));
  const rockMesh = new THREE.InstancedMesh(colored(new THREE.DodecahedronGeometry(0.9, 0), 0x3a4560), std, ROCKS);
  rockMesh.frustumCulled = false;
  Z.abyss.add(rockMesh);
  const QK = { t: 0, spawn: 0 };

  // ================= 🫧 障礙物粒子（噴泉泡泡）=================
  const GP = mobile ? 24 : 40;
  const NG = geysers.length * GP;
  const gpos = new Float32Array(NG * 3);
  const gseed = Array.from({ length: NG }, () => [Math.random(), Math.random(), Math.random(), 0.6 + Math.random()]);
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  const gpts = new THREE.Points(ggeo, new THREE.PointsMaterial({ size: 0.34, map: dotTexture(), color: new THREE.Color(0.9, 1.6, 1.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  gpts.frustumCulled = false;
  O.group.add(gpts);

  // ---------- reset ----------
  function reset() {
    for (const g of rings) g.got = false;
    for (const b of bombs) { b.popped = 0; b.grow = 1; }
    for (const ic of icicles) { ic.state = 'idle'; ic.y = ic.top; ic.vy = 0; ic.t = 0; }
    for (const s of segs) { s.state = 'up'; s.mesh.visible = false; s.solid.off = true; }
    TUN.state = 'idle';
    QK.t = 0;
    for (const k of rocks) k.on = false;
    for (let i = 0; i < rings.length; i++) placeRing(i, 0);
    ringMesh.instanceMatrix.needsUpdate = true;
  }
  reset();

  // ---------- 每格 ----------
  function update(dt, time, p, rad) {
    R.hit = null;
    R.force.set(0, 0, 0);
    R.launch = 0;
    R.rings = 0;
    R.ringAt = null;
    R.events.length = 0;
    const near = (z, d = 110) => Math.abs(z - p.z) < d;

    // 🌟
    for (let i = 0; i < rings.length; i++) {
      const g = rings[i];
      if (!near(g.z, 130)) continue;
      if (!g.got) {
        const dx = p.x - g.x;
        const dy = p.y - g.y;
        const dz = p.z - g.z;
        const along = dx * g.nx + dz * g.nz;
        if (Math.abs(along) < 1.0) {
          const rx = dx - g.nx * along;
          const rz = dz - g.nz * along;
          if (Math.hypot(rx, dy, rz) < g.r) {
            g.got = true;
            R.rings++;
            R.ringAt = g;
          }
        }
      }
      placeRing(i, time);
    }
    ringMesh.instanceMatrix.needsUpdate = true;

    // 🧊 浮冰
    for (const f of floes) {
      if (!near(f.z, 120)) continue;
      const nx = f.x0 + Math.sin(time * f.w2 + f.ph) * f.amp;
      f.vx = (nx - f.x) / Math.max(dt, 1e-4);
      f.x = nx;
      f.mesh.position.set(f.x, f.y, f.z);
      f.mesh.rotation.z = Math.sin(time * 0.7 + f.ph) * 0.04;
      f.solid.x0 = f.x - f.w / 2;
      f.solid.x1 = f.x + f.w / 2;
      // 撞到你 → 推埋一齊
      if (p.z > f.z - f.d / 2 - rad && p.z < f.z + f.d / 2 + rad && p.y > f.y - 1.6 - rad && p.y < f.y + 0.8 + rad && Math.abs(p.x - f.x) < f.w / 2 + rad + 0.3) {
        R.force.x += f.vx * 3;
      }
    }

    // 🌊 水流
    for (const c of currents) {
      if (!near((c.z0 + c.z1) / 2, 110)) continue;
      if (p.x > c.x0 && p.x < c.x1 && p.y > c.y0 && p.y < c.y1 && p.z > c.z0 && p.z < c.z1) {
        R.force.addScaledVector(c.d, DIVE_CURRENT_PUSH * c.k);
        if (!c.inside) R.events.push('current');
        c.inside = true;
      } else c.inside = false;
      const N = c.seeds.length;
      const lx = c.x1 - c.x0, ly = c.y1 - c.y0, lz = c.z1 - c.z0;
      for (let i = 0; i < N; i++) {
        const s = c.seeds[i];
        const t = (time * 6 * c.k * s[3] + s[0] * 50) % 1;
        // 沿住方向行（喺個盒入面打圈）
        _p.set(c.x0 + s[0] * lx, c.y0 + s[1] * ly, c.z0 + s[2] * lz);
        const L = Math.abs(c.d.x) * lx + Math.abs(c.d.y) * ly + Math.abs(c.d.z) * lz;
        _p.addScaledVector(c.d, (t - s[0]) * L);
        _p.x = c.x0 + (((_p.x - c.x0) % lx) + lx) % lx;
        _p.y = c.y0 + (((_p.y - c.y0) % ly) + ly) % ly;
        _p.z = c.z0 + (((_p.z - c.z0) % lz) + lz) % lz;
        _m.compose(_p, c.q, _s.set(1, 1, 0.6 + s[3]));
        c.mesh.setMatrixAt(i, _m);
      }
      c.mesh.instanceMatrix.needsUpdate = true;
    }

    // ⛲ 噴泉
    let gi = 0;
    for (const g of geysers) {
      const t = (time + g.ph) % g.period;
      const on = t < g.on;
      const warn = !on && t > g.period - 0.8;
      g.jet.material.opacity = on ? 0.13 + 0.04 * Math.sin(time * 20) : warn ? 0.05 + 0.04 * Math.sin(time * 30) : 0;
      g.jet.visible = on || warn;
      g.jet.scale.set(on ? 1 : 0.5, 1, on ? 1 : 0.5);
      if (on && Math.hypot(p.x - g.x, p.z - g.z) < g.r + 0.4 && p.y < g.top && p.y > g.y0 - 1) {
        R.launch = Math.max(R.launch, DIVE_GEYSER_LAUNCH);
        if (!g.inside) R.events.push('geyser');
        g.inside = true;
      } else g.inside = false;
      const H = g.top - g.y0;
      const close = near(g.z, 90);
      for (let k = 0; k < GP; k++, gi++) {
        if (!close) { gpos[gi * 3 + 1] = -999; continue; }
        const s = gseed[gi];
        const sp = on ? 14 : 1.6;
        const yy = (s[2] * H + time * sp * s[3]) % H;
        const rr = on ? 1.2 : 0.8;
        gpos[gi * 3] = g.x + (s[0] - 0.5) * 2 * rr + Math.sin(time * 4 + s[1] * 20) * 0.2;
        gpos[gi * 3 + 1] = on || yy < 6 ? g.y0 + 0.8 + yy : -999;
        gpos[gi * 3 + 2] = g.z + (s[1] - 0.5) * 2 * rr;
      }
    }
    ggeo.attributes.position.needsUpdate = true;

    // ⚡ 水母
    for (const f of jellyFields) {
      if (p.z > f.z0 + 110 || p.z < f.z1 - 110) continue;
      f.js.forEach((j, i) => {
        j.cx = j.x + Math.sin(time * 0.25 + j.ph) * 2;
        j.cy = j.y + Math.sin(time * j.sp + j.ph) * j.amp;
        j.cz = j.z + Math.cos(time * 0.2 + j.ph) * 2;
        const pulse = 1 + Math.sin(time * 2.4 + j.ph) * 0.12;
        _m.compose(_p.set(j.cx, j.cy, j.cz), _q.setFromEuler(_e.set(Math.sin(time * 0.6 + j.ph) * 0.15, 0, Math.cos(time * 0.5 + j.ph) * 0.15)), _s.set(j.s * pulse, j.s / pulse, j.s * pulse));
        f.mesh.setMatrixAt(i, _m);
        // 一閃一閃（電！）
        const zap = Math.sin(time * 9 + j.ph * 3) > 0.92 ? 1.6 : 1;
        f.mesh.setColorAt(i, _v.set(j.col.r * zap, j.col.g * zap, j.col.b * zap));
        const dx = p.x - j.cx;
        const dz = p.z - j.cz;
        if (Math.abs(dx) < 3 && Math.abs(dz) < 3) {
          const dy1 = p.y - j.cy;
          const dy2 = p.y - (j.cy - 1.3 * j.s);
          if (Math.hypot(dx, dy1, dz) < 0.9 * j.s + rad || Math.hypot(dx, dy2, dz) < 0.7 * j.s + rad) hit('zap', j.cx, j.cy - 0.5, j.cz, p);
        }
      });
      f.mesh.instanceMatrix.needsUpdate = true;
      f.mesh.instanceColor.needsUpdate = true;
    }

    // 🎄 炸彈
    bombs.forEach((b, i) => {
      if (b.popped > 0) {
        b.popped -= dt;
        if (b.popped <= 0) b.grow = 0;
      } else if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 0.8);
      const by = b.y + Math.sin(time * 1.2 + b.ph) * 0.5;
      const alive = b.popped <= 0;
      const k = alive ? Math.max(0.0001, b.grow) : 0.0001;
      _m.compose(_p.set(b.x, alive ? by : -999, b.z), _q.setFromEuler(_e.set(0, time * 0.4 + b.ph, Math.sin(time + b.ph) * 0.15)), _s.setScalar(k * 1.15));
      bombBody.setMatrixAt(i, _m);
      _m.compose(_p.set(b.x, alive ? by + 1.6 * k : -999, b.z), _q.identity(), _s.setScalar(k * (Math.sin(time * 8 + b.ph) > 0 ? 1.2 : 0.7)));
      bombSpark.setMatrixAt(i, _m);
      _m.compose(_p.set(b.x, alive ? by - 1.0 * k : -999, b.z), _q.identity(), _s.set(1, Math.max(0.01, by - 1 - b.f), 1));
      bombChain.setMatrixAt(i, _m);
      if (alive && b.grow > 0.8 && near(b.z, 6)) {
        const d = Math.hypot(p.x - b.x, p.y - by, p.z - b.z);
        if (d < 1.2 + rad + 0.4) {
          b.popped = 9;
          R.events.push({ pop: true, x: b.x, y: by, z: b.z });
          hit('pop', b.x, by, b.z, p);
        }
      }
    });
    bombBody.instanceMatrix.needsUpdate = true;
    bombChain.instanceMatrix.needsUpdate = true;
    bombSpark.instanceMatrix.needsUpdate = true;

    // ⚓ 錨
    for (const a of anchors) {
      if (!near(a.z, 120)) continue;
      const th = Math.sin(time * a.w + a.ph) * a.amp;
      a.mesh.rotation.z = th;
      a.hx = a.x + Math.sin(th) * a.L;
      a.hy = a.top - Math.cos(th) * a.L;
      a.hz = a.z;
      const d = Math.hypot(p.x - a.hx, p.y - (a.hy + 0.8), p.z - a.hz);
      if (d < 2.1 + rad) hit('anchor', a.hx, a.hy + 0.8, a.hz, p);
      else {
        // 條鏈都撞到（輕啲：一樣彈開）
        const cy = Math.min(a.top, Math.max(a.hy, p.y));
        const k = (a.top - cy) / a.L;
        const cx = a.x + Math.sin(th) * a.L * k;
        if (Math.hypot(p.x - cx, p.y - cy, p.z - a.z) < 0.45 + rad) hit('anchor', cx, cy, a.z, p);
      }
    }

    // ⚙️ 冰刀輪
    for (const w of wheels) {
      w.a += w.w * dt;
      w.mesh.rotation.z = w.a;
      if (!near(w.z, 14) && w.axis === 'z') continue;
      if (w.axis === 'x' && Math.abs(p.x - w.x) > 14) continue;
      // 轉做輪嘅平面座標
      let along, u, v;
      if (w.axis === 'z') { along = p.z - w.z; u = p.x - w.x; v = p.y - w.y; } else { along = p.x - w.x; u = -(p.z - w.z); v = p.y - w.y; }
      if (Math.abs(along) > 0.9 + rad) continue;
      const rr = Math.hypot(u, v);
      if (rr > w.R + rad) continue;
      if (rr < 1.1 + rad) { hit('wheel', w.x, w.y, w.z, p); continue; }
      const ang = Math.atan2(v, u);
      for (let k = 0; k < w.n; k++) {
        const ba = w.a + (k / w.n) * TAU;
        const dd = Math.abs(wrapA(ang - ba));
        if (dd < PI / 2 && rr * Math.sin(dd) < 0.65 + rad) {
          // 彈去刀嘅前面（轉緊嘅方向）
          const bx = w.axis === 'z' ? w.x + Math.cos(ba) * rr * 0.5 : w.x;
          hit('wheel', bx, w.y + Math.sin(ba) * rr * 0.5, w.z - Math.sign(along || 1) * 0.5, p);
          break;
        }
      }
    }

    // 🧊 冰柱
    for (let i = 0; i < icicles.length; i++) {
      const ic = icicles[i];
      if (!near(ic.z, 100)) continue;
      const fl = floorY(ic.x, ic.z);
      if (ic.state === 'idle') {
        if (Math.hypot(p.x - ic.x, p.z - ic.z) < 6.5 && p.y < ic.top - 1) { ic.state = 'shake'; ic.t = 0; R.events.push('crack'); }
      } else if (ic.state === 'shake') {
        ic.t += dt;
        if (ic.t > 0.75) { ic.state = 'fall'; ic.vy = 0; }
      } else if (ic.state === 'fall') {
        ic.vy -= 34 * dt;
        ic.y += ic.vy * dt;
        const tip = ic.y - ic.len;
        if (Math.abs(p.x - ic.x) < 1 + rad && Math.abs(p.z - ic.z) < 1 + rad && p.y > tip - rad && p.y < ic.y) hit('icicle', ic.x, Math.max(tip, p.y + 1), ic.z, p);
        if (tip <= fl) {
          ic.state = 'gone';
          ic.t = 0;
          R.events.push({ shatter: true, x: ic.x, y: fl + 0.5, z: ic.z });
        }
      } else if (ic.state === 'gone') {
        ic.t += dt;
        if (ic.t > 5) { ic.state = 'grow'; ic.t = 0; ic.y = ic.top; }
      } else if (ic.state === 'grow') {
        ic.t += dt;
        if (ic.t > 1.2) ic.state = 'idle';
      }
      const shake = ic.state === 'shake' ? Math.sin(time * 60) * 0.12 : 0;
      const gk = ic.state === 'grow' ? ic.t / 1.2 : 1;
      const vis = ic.state !== 'gone';
      _m.compose(_p.set(ic.x + shake, vis ? ic.y : -999, ic.z), _q.setFromEuler(_e.set(0, i, shake)), _s.set(gk, ic.len * gk, gk));
      iciMesh.setMatrixAt(i, _m);
    }
    iciMesh.instanceMatrix.needsUpdate = true;

    // 🧊 隧道
    if (near(T.z0, 60)) {
      const inside = Math.abs(p.x - T.x) < T.w / 2 + 0.5 && Math.abs(p.y - T.y) < T.h / 2 + 0.5 && p.z < T.z0 + 0.5 && p.z > T.z1 - 0.5;
      if (TUN.state === 'idle' && inside) {
        TUN.state = 'collapsing';
        TUN.t = 0;
        TUN.dir = p.z > (T.z0 + T.z1) / 2 ? -1 : 1; // 由邊頭入
        R.events.push('tunnelStart');
        const step = segLen / DIVE_TUNNEL_SPEED;
        segs.forEach((s, k) => {
          const order = TUN.dir < 0 ? k : SEG - 1 - k;
          s.at = 1.0 + order * step;
          s.state = 'up';
        });
      }
      if (TUN.state === 'collapsing' || TUN.state === 'reset') TUN.t += dt;
      let allDown = true;
      for (const s of segs) {
        if (TUN.state === 'collapsing') {
          if (s.state === 'up' && TUN.t > s.at - 0.6) s.state = 'crack';
          if (s.state === 'crack' && TUN.t > s.at) { s.state = 'fall'; s.fallY = T.h; }
        }
        if (s.state === 'fall') {
          s.fallY = Math.max(0, s.fallY - dt * 22);
          s.mesh.visible = true;
          s.mesh.position.y = T.y + s.fallY;
          if (Math.abs(p.z - s.zc) < segLen / 2 + 0.3 && inside) hit('tunnel', p.x, p.y + 2, s.zc - TUN.dir * segLen, p);
          if (s.fallY <= 0) {
            s.state = 'down';
            s.solid.off = false;
            R.events.push({ thud: true, x: T.x, y: T.y, z: s.zc });
          }
        }
        if (s.state !== 'down') allDown = false;
        const col = s.state === 'crack' || s.state === 'fall' ? [2.6, 0.4, 0.3] : TUN.state === 'collapsing' ? [1.8, 1.1, 0.3] : [0.4, 1.2, 1.5];
        s.warn.material.color.setRGB(col[0] * (s.state === 'crack' ? 0.7 + 0.3 * Math.sin(time * 30) : 1), col[1], col[2]);
        s.mesh.position.x = T.x + (s.state === 'crack' ? Math.sin(time * 50) * 0.05 : 0);
      }
      if (TUN.state === 'collapsing' && allDown) {
        TUN.state = 'reset';
        TUN.t = 0;
      }
      if (TUN.state === 'reset' && TUN.t > 4) {
        // 冰慢慢融返（由頭到尾），之後可以再試
        segs.forEach((s, k) => {
          if (TUN.t > 4 + k * 0.25 && s.state === 'down') {
            s.state = 'up';
            s.solid.off = true;
            s.mesh.visible = false;
          }
        });
        if (segs.every((s) => s.state === 'up')) {
          TUN.state = 'idle';
          R.events.push('tunnelOpen');
        }
      }
    }

    // 🪨 地震落石
    if (QK.t > 0) {
      QK.t -= dt;
      QK.spawn -= dt;
      if (QK.spawn <= 0) {
        QK.spawn = 0.45;
        const k = rocks.find((q) => !q.on);
        if (k) {
          k.on = true;
          k.x = p.x + (Math.random() - 0.5) * 8 + 0;
          k.z = p.z + (Math.random() - 0.5) * 8 - 1;
          k.y = ceilY(k.x, k.z) - 0.5;
          k.vy = -2;
          k.s = 0.7 + Math.random() * 0.7;
        }
      }
    }
    rocks.forEach((k, i) => {
      if (k.on) {
        k.vy -= 20 * dt;
        k.y += k.vy * dt;
        if (Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) < 0.9 * k.s + rad) hit('rock', k.x, k.y + 1, k.z, p);
        if (k.y < floorY(k.x, k.z) + 0.4) {
          k.on = false;
          R.events.push({ shatter: true, rock: true, x: k.x, y: k.y, z: k.z });
        }
      }
      _m.compose(_p.set(k.x, k.on ? k.y : -999, k.z), _q.setFromEuler(_e.set(time * 2 + i, time * 1.3, 0)), _s.setScalar(k.s));
      rockMesh.setMatrixAt(i, _m);
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    return R;
  }

  return {
    reset, update, list,
    quake(sec) {
      QK.t = sec;
      QK.spawn = 0.3;
    },
    get quaking() { return QK.t > 0; },
    get tunnelState() { return TUN.state; },
    get ringsLeft() { return rings.filter((g) => !g.got).length; },
    rings,
  };
}
