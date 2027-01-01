// 🐉 新年龍（🐉 Fly Event 帶路嗰條；原創：友善大眼、紅金鱗、玉綠鬃毛、金角、長鬚）
// 長條身：個頭 + SEGMENTS 節身（InstancedMesh，一個 draw call）+ 背鰭 + 四隻細腳 + 尾毛
// buildNyDragon() → { g, head, setPose(pointsFn, t) }：pointsFn(i) 俾第 i 節（0 = 頸）嘅世界位置 + 方向
import * as THREE from 'three';
import { mergeStatic } from './kit.js';

export const SEGMENTS = 34;
export const SEG_SPACING = 1.05; // 每節隔幾遠（米）
const R0 = 1.15; // 頸最粗
const BIG = 1.45; // 成條龍放大（節距唔變 → 身一節節重疊，睇落粗壯啲）
const STD = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0.15, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 0, flatShading: !!o.flat });

const M = {
  red: STD(0xd81b1b, { e: 0x5a0000, ei: 0.35 }),
  gold: STD(0xffc233, { m: 0.6, r: 0.3, e: 0x7a4a00, ei: 0.45 }),
  cream: STD(0xfff1c9, { e: 0x3a2a00, ei: 0.15 }),
  jade: STD(0x2fd39a, { e: 0x0a5a3a, ei: 0.5, flat: true }),
  white: STD(0xffffff, { e: 0x777777, ei: 0.3 }),
  black: new THREE.MeshBasicMaterial({ color: 0x111111 }),
  pink: STD(0xff7aa2),
  body: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2, emissive: 0x3a0000, emissiveIntensity: 0.4 }),
};

function box(parent, w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.rotation.set(rx, ry, rz);
  parent.add(b);
  return b;
}

// 個頭：面向 +z（lookAt 用）
function buildHead() {
  const h = new THREE.Group();
  const still = new THREE.Group(); // 唔郁嘅零件（焊埋）
  h.add(still);
  box(still, 2.6, 2.1, 3.0, M.red, 0, 0, 0); // 頭
  box(still, 2.0, 1.2, 1.8, M.gold, 0, -0.35, 2.0); // 鼻／上顎
  box(still, 1.5, 0.35, 0.3, M.red, 0, 0.05, 2.95); // 鼻頭
  for (const sd of [-1, 1]) {
    box(still, 0.32, 0.32, 0.2, M.black, sd * 0.45, 0.05, 3.08); // 鼻孔
    // 大眼（白 + 黑 + 亮點）：友善
    // 眼喺頭兩邊前面（側面、後面都見到）
    box(still, 0.3, 1.05, 1.1, M.white, sd * 1.22, 0.5, 0.75);
    box(still, 0.14, 0.66, 0.62, M.black, sd * 1.38, 0.45, 0.9);
    box(still, 0.06, 0.2, 0.2, M.white, sd * 1.46, 0.62, 1.02);
    box(still, 0.35, 0.2, 1.2, M.gold, sd * 1.25, 1.15, 0.75, 0, 0, sd * 0.15); // 眉
    // 金角（兩節，向後彎）
    box(still, 0.32, 1.5, 0.32, M.gold, sd * 0.7, 1.55, -0.6, -0.5, 0, -sd * 0.25);
    box(still, 0.26, 1.1, 0.26, M.gold, sd * 0.95, 2.35, -1.35, -1.2, 0, -sd * 0.35);
    // 耳
    box(still, 0.2, 0.9, 0.6, M.jade, sd * 1.35, 0.6, -0.4, 0, 0, sd * 0.6);
    // 鬃毛（玉綠，一撮撮）
    for (let k = 0; k < 4; k++) box(still, 0.5, 0.9 - k * 0.12, 0.5, M.jade, sd * (1.2 + k * 0.1), -0.1 - k * 0.35, -1.0 - k * 0.35, 0.3, 0, sd * 0.7);
    // 面頰毛
    box(still, 0.35, 0.7, 0.7, M.cream, sd * 1.25, -0.55, 0.9, 0, 0, sd * 0.4);
  }
  // 頭頂鬃毛
  for (let k = 0; k < 4; k++) box(still, 0.55, 0.75, 0.55, M.jade, 0, 1.15 - k * 0.1, -0.2 - k * 0.55, 0.5, 0, 0);
  // 笑口（下顎）：微微張開
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.85, 0.9);
  h.add(jaw);
  box(jaw, 1.8, 0.45, 1.9, M.red, 0, 0, 0.8);
  box(jaw, 1.5, 0.12, 1.5, M.pink, 0, 0.24, 0.85);
  for (const sd of [-1, 1]) box(jaw, 0.18, 0.28, 0.18, M.white, sd * 0.6, 0.35, 1.55);
  box(jaw, 0.6, 0.9, 0.35, M.cream, 0, -0.55, 0.2); // 鬚鬚
  // 長鬚（兩條，會飄）
  const whiskers = [];
  for (const sd of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sd * 0.8, -0.2, 2.6);
    h.add(w);
    for (let k = 0; k < 5; k++) box(w, 0.14, 0.14, 0.8, M.gold, sd * k * 0.35, -k * 0.08, -k * 0.55, 0, sd * 0.5, 0);
    whiskers.push(w);
  }
  mergeStatic(still);
  mergeStatic(jaw);
  whiskers.forEach((w) => mergeStatic(w));
  return { h, jaw, whiskers };
}

export function buildNyDragon() {
  const g = new THREE.Group();
  const { h: head, jaw, whiskers } = buildHead();
  head.scale.setScalar(1.15 * BIG);
  g.add(head);
  // 身：一節節（球壓扁少少），紅色 + 每 4 節一條金帶
  const segGeo = new THREE.SphereGeometry(1, 12, 9);
  const body = new THREE.InstancedMesh(segGeo, M.body, SEGMENTS);
  const belly = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.cream, SEGMENTS);
  const fins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.45, 1.3, 4), M.gold, SEGMENTS);
  const red = new THREE.Color(0xd81b1b);
  const gold = new THREE.Color(0xffc233);
  for (let i = 0; i < SEGMENTS; i++) body.setColorAt(i, i % 4 === 2 ? gold : red);
  // 腳（4 隻）：喺第幾節
  const LEG_AT = [4, 8, 19, 23];
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), M.red, LEG_AT.length * 2);
  const claws = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.3, 0.8), M.gold, LEG_AT.length * 2);
  // 尾毛（玉綠火焰）
  const tail = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.2 - k * 0.2, 5), M.jade);
    c.position.set(Math.sin(k * 1.3) * 0.5, Math.cos(k * 1.3) * 0.5, -1.0);
    c.rotation.x = -Math.PI / 2 + Math.cos(k * 1.3) * 0.5;
    c.rotation.z = Math.sin(k * 1.3) * 0.5;
    tail.add(c);
  }
  mergeStatic(tail);
  g.add(body, belly, fins, legs, claws, tail);
  for (const o of [body, belly, fins, legs, claws]) o.frustumCulled = false;
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _o = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _x = new THREE.Vector3();
  const _f = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  // frame(i) → { p: 位置, f: 向前, u: 向上 }（世界座標）
  function setPose(frame, t) {
    let legK = 0;
    for (let i = 0; i < SEGMENTS; i++) {
      const F = frame(i);
      const k = i / (SEGMENTS - 1);
      const r = R0 * BIG * (1 - k * 0.7);
      _f.copy(F.f);
      _up.copy(F.u);
      _x.crossVectors(_up, _f).normalize();
      _up.crossVectors(_f, _x).normalize();
      basis.makeBasis(_x, _up, _f);
      _q.setFromRotationMatrix(basis);
      _s.set(r * 1.05, r * 0.95, r * 1.0);
      _m.compose(F.p, _q, _s);
      body.setMatrixAt(i, _m);
      // 肚（奶白，喺下面）
      _p.copy(F.p).addScaledVector(_up, -r * 0.55);
      _s.set(r * 1.3, r * 0.4, SEG_SPACING * 0.9);
      _m.compose(_p, _q, _s);
      belly.setMatrixAt(i, _m);
      // 背鰭（金，喺上面，隔一節先有）
      _p.copy(F.p).addScaledVector(_up, r * 0.95);
      _s.setScalar(i % 2 ? 0.001 : (1 - k * 0.55) * BIG);
      _m.compose(_p, _q, _s);
      fins.setMatrixAt(i, _m);
      const li = LEG_AT.indexOf(i);
      if (li >= 0) {
        for (const sd of [-1, 1]) {
          const swing = Math.sin(t * 5 + li * 1.7 + (sd > 0 ? Math.PI : 0)) * 0.5;
          _p.copy(F.p).addScaledVector(_x, sd * r * 0.95).addScaledVector(_up, -r * 0.7).addScaledVector(_f, swing * 0.4);
          _m.compose(_p, _q, _s.setScalar((1 - k * 0.4) * BIG));
          legs.setMatrixAt(legK, _m);
          _o.copy(_p).addScaledVector(_up, -0.7 * (1 - k * 0.4) * BIG).addScaledVector(_f, 0.15);
          _m.compose(_o, _q, _s);
          claws.setMatrixAt(legK, _m);
          legK++;
        }
      }
      if (i === SEGMENTS - 1) {
        tail.scale.setScalar(BIG);
        tail.position.copy(F.p);
        tail.quaternion.copy(_q);
      }
      if (i === 0) {
        // 個頭：喺頸前面
        head.position.copy(F.p).addScaledVector(_f, R0 * BIG * 2.1).addScaledVector(_up, 0.5 * BIG);
        head.quaternion.copy(_q);
      }
    }
    for (const o of [body, belly, fins, legs, claws]) o.instanceMatrix.needsUpdate = true;
    jaw.rotation.x = 0.12 + Math.sin(t * 2.2) * 0.1;
    whiskers.forEach((w, k) => {
      w.rotation.y = Math.sin(t * 3 + k) * 0.25;
      w.rotation.x = Math.sin(t * 2.4 + k * 2) * 0.15;
    });
  }
  return { g, head, setPose };
}
