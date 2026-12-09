// ⚡ Issue #38：將一個「成件一齊郁、入面冇嘢會自己郁」嘅模型入面全部 mesh 按物料焊埋 → draw call 少好多，樣子一樣
// （同 winterModels.js 嘅 mergeStatic 差唔多，但係：mesh 下面仲有嘢都得、收埋咗嘅唔焊、鏡像（負 scale）嘅會反返轉面）
// 只可以用喺「之後冇代碼會再改入面某一件」嘅模型（例如 Santa RNG 嘅全息寵物：佢唔會郁）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _inv = new THREE.Matrix4();
const _m = new THREE.Matrix4();

function prepGeometry(mesh, attrs) {
  let g = mesh.geometry.clone();
  for (const n of Object.keys(g.attributes)) if (!attrs.includes(n)) g.deleteAttribute(n);
  for (const n of attrs) {
    if (g.attributes[n]) continue;
    const size = n === 'uv' ? 2 : 3;
    g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * size), size));
  }
  g.morphAttributes = {};
  g.clearGroups();
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  // drawRange：淨係焊有畫嘅部分
  const dr = mesh.geometry.drawRange;
  if (dr.start !== 0 || dr.count !== Infinity) {
    const a = g.index.array.slice(dr.start, Math.min(g.index.count, dr.start + dr.count));
    g.setIndex(new THREE.BufferAttribute(a, 1));
  }
  _m.multiplyMatrices(_inv, mesh.matrixWorld);
  g.applyMatrix4(_m);
  if (_m.determinant() < 0) {
    // 鏡像：three.js 平時畫嗰陣會反轉正反面；焊咗就要自己反
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
  }
  return g;
}

// 半透明嘅嘢要逐件由遠到近畫（焊埋就會亂次序）→ 唔焊；淨係「加色 + 唔寫深度」嗰種（次序冇關係）先焊
const orderFree = (m) => !m.transparent || (m.blending === THREE.AdditiveBlending && !m.depthWrite);

export function mergeHierarchy(root, { attrs = ['position', 'normal', 'uv'] } = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const buckets = new Map();
  const victims = [];
  const visit = (o, shown) => {
    for (const c of o.children) {
      const vis = shown && c.visible;
      const ok = vis && c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && !c.isBatchedMesh && !Array.isArray(c.material) && c.material && c.geometry?.attributes.position && !Object.keys(c.geometry.morphAttributes || {}).length && c.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && orderFree(c.material);
      if (ok) {
        const key = `${c.material.uuid}|${c.castShadow}|${c.receiveShadow}|${c.renderOrder}|${c.frustumCulled}`;
        if (!buckets.has(key)) buckets.set(key, { c, geos: [] });
        buckets.get(key).geos.push(prepGeometry(c, attrs));
        victims.push(c);
      }
      visit(c, vis);
    }
  };
  visit(root, true);
  if (!victims.length) return 0;
  // 拎走焊咗嘅 mesh；佢下面仲有（冇焊嘅）嘢就搬返上一層，位置唔變
  const gone = new Set(victims);
  for (const v of victims.reverse()) {
    // 由最深嗰層做起：搬上去嘅嘢之後再跟住上一層搬
    for (const k of [...v.children]) if (!gone.has(k)) v.parent.attach(k);
    v.removeFromParent();
  }
  for (const { c, geos } of buckets.values()) {
    const m = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos), c.material);
    m.castShadow = c.castShadow;
    m.receiveShadow = c.receiveShadow;
    m.renderOrder = c.renderOrder;
    m.frustumCulled = c.frustumCulled;
    root.add(m);
  }
  return victims.length;
}
