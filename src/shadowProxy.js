// ⚡ Issue #38 lag v5：「影」專用嘅焊件
//
// 太陽個影（shadow map）每件會投影嘅 mesh 都要另外畫多一次（深度），唔理佢係咩顏色／物料。
// 焊咗嘅動物／Boss／公仔仍然有幾舊（每隻物料一舊）→ 個影都要畫幾次。
// 做法：同一個框（或者同一副骨）入面全部會投影嘅焊件，再焊多一舊「淨係畫影」嘅（唔理物料，只分正反面），
// 原本嘅焊件就唔使投影（castShadow = false）→ 個影由幾次變 1 次，影嘅形狀一模一樣（同一堆三角形、同一副骨）。
//
// 「淨係畫影」：平時 visible = false（畫面唔會畫佢），renderer.shadowMap.render 嗰陣先開（installShadowProxies 包住佢）。
// 萬一有人將佢 visible = true：佢個物料 colorWrite／depthWrite 都係 false，畫咗都睇唔到。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const live = new Set();
const SIDE_FLIP = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
const mats = new Map(); // 影嘅面 → 物料（睇唔到嘅）
function shadowMat(side) {
  let m = mats.get(side);
  if (!m) {
    // shadowSide 定死咗（同原本物料計出嚟嘅一樣）；物料本身 side 冇所謂（colorWrite／depthWrite false）
    m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
    m.shadowSide = side;
    m.name = 'shadow-proxy';
    mats.set(side, m);
  }
  return m;
}

// 一件焊件嘅物料可唔可以由「影專用」代替：回傳影嘅面（三.js 普通 shadow map 嘅計法），唔得就 null
export function shadowSideOf(o) {
  const m = o.material;
  if (!o.castShadow || !m || Array.isArray(m) || !m.visible || m.wireframe) return null;
  if (o.customDepthMaterial || o.customDistanceMaterial) return null;
  if (m.alphaTest > 0 || m.alphaToCoverage || (m.displacementMap && m.displacementScale !== 0) || (m.clipShadows && m.clippingPlanes?.length)) return null;
  return m.shadowSide !== null && m.shadowSide !== undefined ? m.shadowSide : SIDE_FLIP[m.side];
}

// 焊件 geometry → 淨係留影要用嘅（位置、法線（normalBias 用）、骨）
const KEEP = ['position', 'normal', 'skinIndex', 'skinWeight'];
function strip(g) {
  const out = new THREE.BufferGeometry();
  for (const k of KEEP) if (g.attributes[k]) out.setAttribute(k, g.attributes[k]);
  out.setIndex(g.index);
  return out;
}
export function shadowGeometry(geos) {
  const parts = geos.map(strip);
  const sig = (g) => KEEP.filter((k) => g.attributes[k]).join(',');
  if (new Set(parts.map(sig)).size > 1) return null;
  try {
    return mergeGeometries(parts);
  } catch {
    return null;
  }
}

// 起一舊影專用（Ctor = THREE.Mesh／SkinnedMesh）；未登記（register 先開始投影）
export function makeShadowProxy(Ctor, geo, side) {
  const p = new Ctor(geo, shadowMat(side));
  p.castShadow = true;
  p.receiveShadow = false;
  p.visible = false;
  p.matrixAutoUpdate = false;
  p.userData.shadowProxy = true;
  p.raycast = () => {};
  return p;
}
export const registerShadowProxy = (p) => live.add(p);
export const unregisterShadowProxy = (p) => live.delete(p);

// main.js：包住 renderer.shadowMap.render，畫影嗰陣先開
export function installShadowProxies(renderer) {
  const sm = renderer.shadowMap;
  const orig = sm.render.bind(sm);
  sm.render = function (lights, scene, camera) {
    if (!live.size || !sm.enabled) return orig(lights, scene, camera);
    const on = [];
    for (const p of live) {
      if (!p.parent) {
        live.delete(p);
        continue;
      }
      // 平時收埋 → areaCull 唔會更新佢嘅 matrixWorld：自己計（parent 已經係今格嘅）
      p.matrixWorld.multiplyMatrices(p.parent.matrixWorld, p.matrix);
      if (p.isSkinnedMesh) p.bindMatrixInverse.copy(p.matrixWorld).invert();
      p.visible = true;
      on.push(p);
    }
    try {
      orig(lights, scene, camera);
    } finally {
      for (const p of on) p.visible = false;
    }
  };
}
export const shadowProxyStats = () => live.size;
