// ⚡ Issue #38 第 12 點（第二輪）：動物拎走咗要放返 GPU 記憶（樣子唔變）
//
// 有啲動物模型每起一隻都會自己 new 啲 geometry／字圖（例如 Dreadscale 每隻 30 幾個尖角、2 張圖），
// 以前動物拎走咗（換日、活動換晒、救咗）呢啲都仲留喺 GPU（three.js 要叫 dispose() 先會放）→ 玩得越耐越多、越卡。
//
// 做法：起模型嗰陣記低「呢次新整咗邊啲」（three.js 每個 geometry／texture 都有遞增嘅 id），
// 同埋每個 geometry／texture 而家有幾多隻「記住咗」嘅動物用緊（refcount）。
// 動物拎走：用緊嘅數 -1；冇人用 + 係動物模型自己整出嚟嘅（唔係遊戲一開始就有嘅共用嘢）→ dispose()。
// 就算其他（冇記住嘅）嘢仲用緊佢都冇問題：three.js 下次畫會自己重新上載。
import * as THREE from 'three';

const uses = new Map(); // geometry／texture → 幾多隻記住咗嘅動物用緊
const madeByModels = new WeakSet(); // 喺起動物模型期間先整出嚟嘅
const TEX_SLOTS = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'lightMap', 'specularMap', 'displacementMap'];

function resources(root, out = new Set()) {
  root.traverse((o) => {
    if (o.userData.amProxy) return; // 焊出嚟嗰啲：geometry 喺 animalMerge.js 個 cache 度管
    if (o.geometry) out.add(o.geometry);
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (o.isSprite && o.userData.setLines) continue; // 名牌：animals.js disposeLabels 自己管
      for (const k of TEX_SLOTS) if (m[k]?.isTexture) out.add(m[k]);
    }
  });
  return out;
}

// 起一隻要記住嘅動物模型（build() 回傳 model）
export function buildTracked(build) {
  const g0 = new THREE.BufferGeometry().id;
  const t0 = new THREE.Texture().id;
  const model = build();
  const res = resources(model);
  for (const r of res) {
    if (r.isBufferGeometry ? r.id > g0 : r.id > t0) madeByModels.add(r);
    uses.set(r, (uses.get(r) || 0) + 1);
  }
  model.userData.__track = res;
  return model;
}

// 動物拎走咗（成個 group 入面所有記住咗嘅模型）
export function releaseTracked(root) {
  root?.traverse((o) => {
    const res = o.userData.__track;
    if (!res) return;
    delete o.userData.__track;
    for (const r of res) {
      const n = (uses.get(r) || 1) - 1;
      if (n > 0) {
        uses.set(r, n);
        continue;
      }
      uses.delete(r);
      if (madeByModels.has(r)) r.dispose();
    }
  });
}
