// 🧬 DNA 螺旋 Trail（Issue #38，小朋友 2026-12-09：「MAKE THE NEW TRAILS LOOK GOOD (THE TRAIL COULD LOOK LIKE DNA SHAPE OR EVEN BETTER)」）
// 用喺 data/luck.js 有 `dna: {...}` 嘅 trail（Moonbloom、Godfall、Titan Peaks）。
// 兩條會轉嘅螺旋（一粒粒發光珠）+ 中間一條條「梯級」+ 每條 trail 自己嘅特效（花瓣／金光環／石碎）。
// 用法（luckMachine.js）：const D = createDnaTrail(scene); updateDnaTrail(D, trail, pts, ages, time, show)
// pts = 身後嘅點（pts[0] = 腳底），同普通 trail 共用。全部 InstancedMesh，每條 trail 3 個 draw call。
import * as THREE from 'three';

const MAX = 34; // 同 luckMachine.js 嘅 N 一樣
const RUNG_EVERY = 2;

export function createDnaTrail(scene) {
  const beadGeo = new THREE.IcosahedronGeometry(0.13, 1);
  const beadMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, MAX * 2);
  beads.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * 3), 3);
  const rungGeo = new THREE.BoxGeometry(1, 0.06, 0.06);
  const rungMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
  const rungs = new THREE.InstancedMesh(rungGeo, rungMat, Math.ceil(MAX / RUNG_EVERY));
  rungs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.ceil(MAX / RUNG_EVERY) * 3), 3);
  // 特效：花瓣（扁片）／光環（細圈）／石碎（細方塊）—— 用同一個 InstancedMesh，換 geometry
  const fxGeos = {
    petals: new THREE.PlaneGeometry(0.2, 0.12),
    halo: new THREE.TorusGeometry(0.15, 0.03, 4, 14),
    shards: new THREE.OctahedronGeometry(0.13, 0),
  };
  const fxMat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const FX_N = 18;
  const fx = new THREE.InstancedMesh(fxGeos.petals, fxMat, FX_N);
  fx.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FX_N * 3), 3);
  for (const m of [beads, rungs, fx]) {
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
  }
  return { beads, rungs, fx, fxGeos, FX_N, id: null, cols: null, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color(), e: new THREE.Euler() };
}

export function hideDnaTrail(D) {
  D.beads.visible = D.rungs.visible = D.fx.visible = false;
}

const lerpCols = (cols, t, out) => {
  const f = Math.min(cols.length - 1.0001, Math.max(0, t) * (cols.length - 1));
  const i = Math.floor(f);
  return out.copy(cols[i]).lerp(cols[i + 1], f - i);
};

export function updateDnaTrail(D, trail, pts, time) {
  const n = pts.length;
  if (n <= 2) return hideDnaTrail(D);
  const dna = trail.dna;
  if (D.id !== trail.id) {
    D.id = trail.id;
    D.colsA = (dna.a || trail.colors).map((c) => new THREE.Color(c));
    D.colsB = (dna.b || trail.colors.slice().reverse()).map((c) => new THREE.Color(c));
    D.rungCol = new THREE.Color(dna.rung || '#ffffff');
    D.fxCols = (dna.fxColors || trail.colors).map((c) => new THREE.Color(c));
    D.fx.geometry = D.fxGeos[dna.fx] || D.fxGeos.petals;
  }
  const { m4, q, v, s, c } = D;
  const R = dna.radius ?? 0.45; // 螺旋半徑
  const twist = dna.twist ?? 0.62; // 每一點轉幾多
  const spin = dna.spin ?? 4; // 轉得幾快
  let ri = 0;
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  for (let i = 0; i < MAX; i++) {
    const p = pts[Math.min(i, n - 1)];
    const qn = pts[Math.min(i + 1, n - 1)];
    let dx = p.x - qn.x;
    let dz = p.z - qn.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const t = i / (MAX - 1);
    const live = i < n;
    const r = R * (1 - t * 0.45); // 尾窄啲
    const ang = i * twist - time * spin;
    const cy = p.y + 0.8;
    // 橫向 = (-dz, dx)，上 = y
    const ox = Math.cos(ang) * r;
    const oy = Math.sin(ang) * r;
    A.set(p.x - dz * ox, cy + oy, p.z + dx * ox);
    B.set(p.x + dz * ox, cy - oy, p.z - dx * ox);
    const size = live ? (1 - t * 0.6) * (1 + 0.25 * Math.sin(time * 8 - i)) : 0;
    // 前面嗰粒（近相機）大少少、光啲 → 有 3D 感
    const depthA = 0.75 + 0.25 * Math.sin(ang);
    s.setScalar(size * depthA);
    m4.compose(A, q.identity(), s);
    D.beads.setMatrixAt(i * 2, m4);
    D.beads.setColorAt(i * 2, lerpCols(D.colsA, t, c).multiplyScalar(0.7 + 0.5 * depthA));
    s.setScalar(size * (1.5 - depthA));
    m4.compose(B, q, s);
    D.beads.setMatrixAt(i * 2 + 1, m4);
    D.beads.setColorAt(i * 2 + 1, lerpCols(D.colsB, t, c).multiplyScalar(0.7 + 0.5 * (1.5 - depthA)));
    if (i % RUNG_EVERY === 0) {
      v.subVectors(B, A);
      const L = v.length();
      v.divideScalar(L || 1);
      q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v);
      s.set(live ? L : 0, live ? 1 - t * 0.5 : 0, live ? 1 - t * 0.5 : 0);
      m4.compose(A.clone().add(B).multiplyScalar(0.5), q, s);
      D.rungs.setMatrixAt(ri, m4);
      D.rungs.setColorAt(ri, c.copy(D.rungCol).lerp(lerpCols(D.colsA, t, new THREE.Color()), 0.35));
      ri++;
    }
  }
  // 特效：沿住條尾飄
  for (let k = 0; k < D.FX_N; k++) {
    const life = ((time * 0.6 + k / D.FX_N) % 1); // 0 → 1
    const i = Math.min(n - 1, Math.floor((k * 7) % n));
    const p = pts[i];
    const sx = Math.sin(k * 12.9) * 0.45;
    const sz = Math.cos(k * 7.7) * 0.45;
    const rise = dna.fx === 'petals' ? 1.2 - life * 0.9 : dna.fx === 'shards' ? 0.3 + Math.abs(Math.sin(life * Math.PI)) * 0.9 : 0.5 + life * 1.1;
    v.set(p.x + sx, p.y + rise, p.z + sz);
    D.e.set(time * (1 + (k % 3)) + k, time * 1.7 + k * 2, dna.fx === 'halo' ? Math.PI / 2 : time + k);
    q.setFromEuler(D.e);
    const sc = (1 - Math.abs(life * 2 - 1)) * (dna.fx === 'shards' ? 1.1 : 1.3);
    s.setScalar(n > 4 ? sc : 0);
    m4.compose(v, q, s);
    D.fx.setMatrixAt(k, m4);
    D.fx.setColorAt(k, D.fxCols[k % D.fxCols.length]);
  }
  for (const m of [D.beads, D.rungs, D.fx]) {
    m.count = m === D.rungs ? ri : m.count;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.visible = true;
  }
}
