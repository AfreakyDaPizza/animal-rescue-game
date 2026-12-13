// ⚡ Issue #38 第 12 點（第二輪，「its still laggy」）：動物／寵物焊零件 —— 樣子一模一樣，draw call 少好多
//
// 每隻動物係幾十至二百幾件細零件（圓角方塊、波波、眼…），每件 = 1 個 draw call（有影再多 1 個）。
// 野生動物 + Safety Zoo 寵物加埋成個畫面一半以上嘅 draw call。
//
// 做法（每隻動物）：
// 1) 搵出「會自己郁」嘅零件（轉軸：腳、頭、尾、翼、眨眼嘅眼…）：用一隻後備新起嘅同款動物（唔喺場景）試行 animate() 三百幾次
//    （唔同時間、行緊／企定，分幾格做唔會卡），邊件嘅位置／角度／大細有變過就係「會郁」；visible／物料有變過嘅另外記低（呢啲唔焊）。
//    同一款動物結果一樣 → 記低（cache），之後唔使再試。userData 有記住（俾其他代碼用）嘅零件都當「會郁」。
//    動物要排隊（queueAnimalMerge）：每格最多用 ~2 毫秒（tickAnimalMerge，main.js 每格叫）。
// 2) 「骨」焊法（主要）：成隻動物同一隻物料嘅零件焊做一舊 SkinnedMesh，每件零件跟住佢個「骨」（最近嘅會郁零件，或者成隻動物）郁
//    —— 同 three.js 人物動畫一樣，每格 GPU 照住每條骨嘅位置畫，所以腳、頭、尾照樣郁，樣子一模一樣。
//    骨嘅變形一定要係「轉 + 平均放大縮細」（試行時檢查），唔係（例如眨眼壓扁）嗰條骨就用下面嘅普通焊法。
//    頂點用「標準姿勢」（後備嗰隻啱啱起好嗰陣）焊 → 同款動物共用；呢隻嘅零件位置要同後備嗰隻一樣先用（隨機擺位嘅唔用）。
//    第一次用某款 shader：喺背景編譯好（compileAsync）先換，編譯緊照畫原本零件 → 唔會卡一下。
// 3) 普通焊法（後備）：唔郁嘅零件同佢個「框」（最近嘅會郁上層）入面同物料嘅焊做一舊，放喺個框入面。
// 4) 原本嘅零件「唔刪」：照樣喺原位、照樣有位置（變異特效搵個頭、貼搖搖眼、計大細都用佢哋），
//    淨係換咗去 layer 30（鏡頭只畫 layer 0）→ 唔會畫、唔會有影。
//    焊出嚟嗰舊嘅 boundingBox 係空 → Box3.setFromObject 量大細時當佢唔存在（量出嚟同以前一樣）；撞擊測試（raycast）都當佢唔存在。
// 5) 安全網：每格輪住檢查幾隻已焊嘅動物，如果有零件之後俾人改咗試行時冇見過嘅嘢（唔郁嘅零件郁咗；visible／物料改咗），
//    即刻拆返（unmerge），呢款動物之後都唔再焊嗰件（最外層 visible 變咗，例如 🟣 Phantom 瞬移：淨係嗰隻唔再焊）→ 最多錯幾格。
//    唔喺場景嘅（救咗、換咗日）都喺度放低（連骨嘅資料圖）。
// 7) 好遠（可視距離 + 150 米外）嘅動物唔使行 animate()（beyondView，animals.js／hub.js 用）。
// 6) 加變異特效（addFireAura）之前先拆返（特效要用原本零件），下一格再焊過。
//
// 焊嘅 geometry 按「零件 + 位置」cache（同款動物共用），最多 CACHE_MAX 份，舊嘅放返 GPU 記憶。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shadowSideOf, shadowGeometry, makeShadowProxy, registerShadowProxy } from './shadowProxy.js'; // ⚡ lag v5：個影一舊過
import { uberSig, uberOk, uberMat, paintUber, uberVals } from './uberMat.js'; // ⚡ lag v6：物料表焊法

export const HIDE_LAYER = 30; // 原本零件放呢度：唔畫（鏡頭／影只畫 layer 0）
const CACHE_MAX = 400;
const EMPTY_BOX = () => new THREE.Box3(); // 空盒：Box3.expandByObject 會當冇嘢
const IDENTITY = new THREE.Matrix4();

// 試行結果（每條「地址」）
const DYN = 1; // 位置／角度／大細會變
const VIS = 2; // visible 會變
const MAT = 4; // 物料／geometry／parent 會變
const NONSIM = 8; // 變形唔係「轉 + 平均放大縮細」（例如壓扁）→ 唔可以做骨

const dynCache = new Map(); // `${名}|${flying}` → { flags: Map(地址 → bits), known: Set(地址), sphere } 或 null（唔焊）
const geoCache = new Map(); // 零件組合 key → 焊好嘅 BufferGeometry（LRU：Map 次序）
const live = new Set(); // 焊咗嘅 record
const queue = new Set(); // 等緊焊嘅 root
let checkList = [];
let checkI = 0;

// 零件（唔包變異特效、唔包自己焊出嚟嗰啲），固定次序
function nodesOf(root) {
  const out = [];
  const walk = (o) => {
    for (const c of o.children) {
      if (c.userData.isMutationAura || c.userData.amProxy) continue;
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

const matKey = (m) => (Array.isArray(m) ? m : m?.userData?.mutSkinOf || m); // 變異皮膚換咗物料（焊嗰舊都一齊換）唔當改咗
const S = 11; // 每件記幾多個數
function snapInto(arr, i, o) {
  const k = i * S;
  arr[k] = o.position.x; arr[k + 1] = o.position.y; arr[k + 2] = o.position.z;
  arr[k + 3] = o.quaternion.x; arr[k + 4] = o.quaternion.y; arr[k + 5] = o.quaternion.z; arr[k + 6] = o.quaternion.w;
  arr[k + 7] = o.scale.x; arr[k + 8] = o.scale.y; arr[k + 9] = o.scale.z;
  arr[k + 10] = o.visible ? 1 : 0;
}
function sameTransform(arr, i, o) {
  const k = i * S;
  return arr[k] === o.position.x && arr[k + 1] === o.position.y && arr[k + 2] === o.position.z
    && arr[k + 3] === o.quaternion.x && arr[k + 4] === o.quaternion.y && arr[k + 5] === o.quaternion.z && arr[k + 6] === o.quaternion.w
    && arr[k + 7] === o.scale.x && arr[k + 8] === o.scale.y && arr[k + 9] === o.scale.z;
}
const sameVisible = (arr, i, o) => arr[i * S + 10] === (o.visible ? 1 : 0);

// userData 入面記住咗嘅零件（例如 userData.head = 個頭）：其他代碼可能會郁佢 → 當會郁
function referenced(root, nodes) {
  const set = new Set(nodes);
  const out = new Set();
  const look = (v, depth) => {
    if (!v || typeof v !== 'object') return;
    if (v.isObject3D) {
      if (set.has(v)) out.add(v);
      return;
    }
    if (v.isMaterial || v.isBufferGeometry || v.isTexture || depth > 2) return;
    if (Array.isArray(v)) for (const x of v) look(x, depth + 1);
    else if (Object.getPrototypeOf(v) === Object.prototype) for (const k in v) look(v[k], depth + 1);
  };
  for (const o of [root, ...nodes]) for (const k in o.userData) look(o.userData[k], 0);
  return out;
}

// 每件零件嘅「地址」：由 root 開始逐層喺 children 入面排第幾（同一個 builder 起出嚟一樣）
function pathsOf(root, nodes) {
  const out = new Map();
  for (const o of nodes) {
    let s = '';
    for (let p = o; p && p !== root; p = p.parent) s = `${p.parent ? p.parent.children.indexOf(p) : 0}/${s}`;
    out.set(o, s);
  }
  return out;
}

// 3×3 係咪「轉 + 平均放大縮細」（三條軸互相垂直、一樣長）
const _e = new THREE.Vector3();
const _f = new THREE.Vector3();
const _g = new THREE.Vector3();
function similarity(m) {
  m.extractBasis(_e, _f, _g);
  const a = _e.lengthSq();
  const b = _f.lengthSq();
  const c = _g.lengthSq();
  const s = Math.max(a, b, c, 1e-12);
  const tol = 1e-4 * s;
  return Math.abs(a - b) < tol && Math.abs(a - c) < tol && Math.abs(_e.dot(_f)) < tol && Math.abs(_e.dot(_g)) < tol && Math.abs(_f.dot(_g)) < tol;
}

// 試行 animate()：用一隻後備新起嘅同款動物（唔喺場景、擺到好遠）→ 唔會影響真嗰隻嘅動畫時間（有啲動物自己計時，例如吼）
let builder = null;
export const setMergeBuilder = (fn) => (builder = fn);
const _rootInv = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _box = new THREE.Box3();
const _pb = new THREE.Box3();
// 分幾格做（每格最多 budget 毫秒）：startDetect() 回傳 job，job.step(budget) 做完就回傳結果（null = 唔焊），未做完回傳 undefined
const SAMPLES = [];
// 每 0.09 秒試一次、試 27 秒（頭 13.5 秒企定、後 13.5 秒行緊）：短暫嘅眨眼（0.14 秒）都試得到；有啲動物自己計時（每格最多當 0.1 秒），例如 Glaciernorath 每 12 秒吼一次，企定／行緊都試得到
for (let k = 0; k < 300; k++) SAMPLES.push([0.013 + k * 0.09, k < 150 ? 0 : 1]);
for (const t of [31.7, 97.3, 333.3, 1234.5, 4321.1, 9876.4]) for (const mv of [0, 1]) SAMPLES.push([t, mv]);
// 🐾 Issue #39：寵物共用動畫（petAnim.js）嘅小動作／簽名動作／跳／開心：'probe' 輪住做晒（每款試 ~14 次）
for (let k = 0; k < 160; k++) SAMPLES.push([600.02 + k * 0.071, 0, 'probe']);
function startDetect(name, flying) {
  let fresh = null;
  try {
    fresh = builder?.(name);
  } catch {
    fresh = null;
  }
  if (!fresh || typeof fresh.userData.animate !== 'function') return { step: () => null };
  if (flying) fresh.userData.flying = true;
  fresh.position.set(1e5, -1e5, 1e5); // 好遠：例如 Glaciernorath 吼都唔會出聲
  const nodes = nodesOf(fresh);
  const n = nodes.length;
  const base = new Float64Array(n * S);
  const mats = nodes.map((o) => matKey(o.material));
  const geos = nodes.map((o) => o.geometry);
  const parents = nodes.map((o) => o.parent);
  nodes.forEach((o, i) => snapInto(base, i, o));
  const bits = new Uint8Array(n);
  // 開頭嘅位置（相對成隻動物）：之後每格嘅變形 = 而家 × 開頭⁻¹
  const rel = (o, out) => out.multiplyMatrices(_rootInv, o.matrixWorld);
  fresh.updateMatrixWorld(true);
  _rootInv.copy(fresh.matrixWorld).invert();
  const rel0 = nodes.map((o) => rel(o, new THREE.Matrix4()));
  const rel0Inv = rel0.map((m) => m.clone().invert());
  // 所有姿勢加埋嘅範圍（相對成隻動物）：SkinnedMesh 嘅可見範圍用
  const box = new THREE.Box3();
  const measure = () => {
    for (const o of nodes) {
      if (!o.isMesh || !o.geometry?.attributes.position) continue;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _pb.copy(o.geometry.boundingBox).applyMatrix4(rel(o, _m));
      box.union(_pb);
    }
  };
  const animate = fresh.userData.animate;
  let s = 0;
  const check = () => {
    fresh.updateMatrixWorld(true);
    _rootInv.copy(fresh.matrixWorld).invert();
    for (let i = 0; i < n; i++) {
      const o = nodes[i];
      if (!(bits[i] & DYN) && !sameTransform(base, i, o)) bits[i] |= DYN;
      if (!sameVisible(base, i, o)) bits[i] |= VIS;
      if (matKey(o.material) !== mats[i] || o.geometry !== geos[i] || o.parent !== parents[i]) bits[i] |= MAT;
    }
    // 會郁嘅：變形要係「轉 + 平均放大縮細」先做得骨（每件都要睇，因為上層郁都會影響佢）
    for (let i = 0; i < n; i++) {
      if (bits[i] & NONSIM || !(bits[i] & DYN)) continue;
      rel(nodes[i], _m).multiply(rel0Inv[i]);
      if (!similarity(_m) || _m.determinant() <= 0) bits[i] |= NONSIM; // 鏡像反轉都唔得（正反面會反）
    }
    if (s++ % 5 === 0) measure();
  };
  measure();
  let k = 0;
  let result;
  const step = (budget) => {
    if (result !== undefined) return result;
    const t0 = performance.now();
    try {
      while (k < SAMPLES.length) {
        animate(SAMPLES[k][0], SAMPLES[k][1], SAMPLES[k][2]);
        check();
        k++;
        if (performance.now() - t0 > budget) return undefined;
      }
    } catch {
      return (result = null);
    }
    return (result = finish());
  };
  return { step };
  function finish() {
  // 上層郁得「唔平均」，下面全部都唔可以做骨（佢哋嘅變形包埋上層）：上面已經逐件睇咗，呢度唔使再傳落去
  const paths = pathsOf(fresh, nodes);
  const flags = new Map();
  const known = new Set();
  const rel0By = new Map(); // 地址 → 開頭位置（相對成隻動物）：骨焊法用呢個「標準姿勢」焊（同款動物共用 geometry）
  nodes.forEach((o, i) => {
    const p = paths.get(o);
    rel0By.set(p, rel0[i]);
    flags.set(p, (flags.get(p) || 0) | bits[i] | (known.has(p) ? DYN | VIS | MAT | NONSIM : 0)); // 地址撞咗（唔應該）：乜都唔焊
    known.add(p);
  });
  const sphere = box.isEmpty() ? null : box.getBoundingSphere(new THREE.Sphere());
  if (sphere) sphere.radius = sphere.radius * 1.1 + 0.05;
  return { flags, known, sphere, rel0: rel0By };
  }
}
const jobs = new Map(); // 試緊嘅款式

// 編譯 shader 用（main.js setMergeRenderer）；compiled = 已經編譯好嘅「骨焊法」shader 款式
let gfx = null;
export const setMergeRenderer = (renderer, scene, camera) => (gfx = { renderer, scene, camera });
export const mergeGfx = () => gfx; // motionMerge.js（Issue #38 lag v3）都用嚟喺背景編譯 shader
const compiled = new Set();
const compiling = new Map(); // 款式 → 編譯緊嘅 Promise
const progKey = (p) => {
  const m = p.material;
  return [m.type, m.customProgramCacheKey?.() ?? '', !!m.map, !!m.emissiveMap, !!m.normalMap, !!m.alphaMap, !!m.envMap, m.flatShading, m.vertexColors, m.side, m.transparent, m.fog, m.alphaTest > 0, m.clearcoat > 0, m.iridescence > 0, m.transmission > 0, m.sheen > 0, p.receiveShadow].join('|');
};

// 半透明嘅嘢要逐件由遠到近畫 → 唔焊；「加色 + 唔寫深度」嗰種次序冇所謂先焊
const orderFree = (m) => !m.transparent || (m.blending === THREE.AdditiveBlending && !m.depthWrite);
const PROTO_OBC = THREE.Material.prototype.onBeforeCompile;
// 物料嘅 shader 有冇自己改過（可能用到零件自己座標）：變異皮膚（只改顏色）唔計
const plainShader = (m) => !m.isShaderMaterial && !m.isRawShaderMaterial && (m.onBeforeCompile === PROTO_OBC || (m.userData.mutSkinOf && m.userData.mutSkinOf.onBeforeCompile === PROTO_OBC));
function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || !orderFree(m) || !plainShader(m)) return false;
  const g = o.geometry;
  if (!g?.attributes.position || Object.keys(g.morphAttributes || {}).length || g.attributes.skinIndex) return false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.layers.mask !== 1 || !o.visible) return false;
  if (o.userData.keep) return false;
  return true;
}
const attrSig = (g) => Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].normalized ? 'n' : ''}`).join(',') + (g.index ? '|i' : '|n');

// 將一件零件嘅 geometry 搬去另一個座標（rel），可以加骨號
function prep(o, relM, bone = -1, flip = relM.determinant() < 0) {
  const g = o.geometry.clone();
  g.morphAttributes = {};
  g.clearGroups();
  if (!g.index) {
    const n = g.attributes.position.count;
    const id = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) id[i] = i;
    g.setIndex(new THREE.BufferAttribute(id, 1));
  }
  const dr = o.geometry.drawRange;
  if (dr.start !== 0 || dr.count !== Infinity) g.setIndex(new THREE.BufferAttribute(g.index.array.slice(dr.start, Math.min(g.index.count, dr.start + dr.count)), 1));
  g.applyMatrix4(relM);
  if (flip) {
    // 鏡像：three.js 平時畫嗰陣會自己反轉正反面；焊咗就要自己反
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
  }
  if (bone >= 0) {
    const n = g.attributes.position.count;
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = bone;
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  return g;
}
// geometry 內容指紋（唔同物件但一樣內容 = 一樣）：每隻動物自己 new 嘅 geometry 都可以共用焊好嘅
const sigs = new WeakMap();
function geoSig(g) {
  let s = sigs.get(g);
  if (s) return s;
  let h = 2166136261;
  let n = 0;
  const mix = (arr) => {
    if (!arr) return;
    const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2);
    for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619);
    n += u.length;
  };
  for (const k of Object.keys(g.attributes).sort()) {
    const a = g.attributes[k];
    if (a.isInterleavedBufferAttribute) return (s = g.uuid);
    mix(a.array);
  }
  mix(g.index?.array);
  s = `${(h >>> 0).toString(36)}.${n}.${g.drawRange.start},${g.drawRange.count}`;
  sigs.set(g, s);
  return s;
}
function cachedGeometry(members, rels, bones, flips) {
  // ⚡ lag v6：組入面有幾隻唔同物料（一定係物料表焊法先會咁）→ 每件寫埋自己物料嘅數
  const uber = new Set(members.map((o) => matKey(o.material))).size > 1;
  const key = (bones ? 'S|' : 'F|') + (uber ? 'U|' : '') + members.map((o, i) => `${geoSig(o.geometry)}:${bones ? `${bones[i]}${flips[i] ? 'f' : ''}` : ''}:${rels[i].elements.map((v) => Math.round(v * 1e5)).join(',')}${uber ? `:${uberVals(matKey(o.material))}` : ''}`).join(';');
  let g = geoCache.get(key);
  if (g) {
    geoCache.delete(key); // LRU：搬返去最後
    geoCache.set(key, g);
    return g;
  }
  const geos = members.map((o, i) => {
    const pg = prep(o, rels[i], bones ? bones[i] : -1, bones ? flips[i] : undefined);
    return uber ? paintUber(pg, matKey(o.material)) : pg;
  });
  g = mergeGeometries(geos, false);
  geos.forEach((x) => x.dispose());
  if (!g) return null;
  if (uber) g.userData.uber = true;
  g.computeBoundingSphere(); // 普通焊法用（骨焊法另外俾）
  g.boundingBox = EMPTY_BOX();
  geoCache.set(key, g);
  if (geoCache.size > CACHE_MAX) {
    const [k, old] = geoCache.entries().next().value;
    geoCache.delete(k);
    old.dispose(); // 仲有人用緊都冇問題：three.js 下次畫會自己重新上載
  }
  return g;
}

// ⚡ lag v5：影專用 geometry（同款動物共用；淨係位置／法線／骨）
const shadowCache = new Map();
function cachedShadow(list, side) {
  const key = `${side}|${list.map((p) => p.geometry.uuid).join(',')}`;
  let g = shadowCache.get(key);
  if (g) return g;
  g = shadowGeometry(list.map((p) => p.geometry));
  if (!g) return null;
  g.computeBoundingSphere();
  g.boundingBox = EMPTY_BOX();
  shadowCache.set(key, g);
  if (shadowCache.size > CACHE_MAX) {
    const [k, old] = shadowCache.entries().next().value;
    shadowCache.delete(k);
    old.dispose();
  }
  return g;
}

function makeProxy(Ctor, geo, m0) {
  const proxy = new Ctor(geo, m0.material);
  proxy.castShadow = m0.castShadow;
  proxy.receiveShadow = m0.receiveShadow;
  proxy.renderOrder = m0.renderOrder;
  proxy.frustumCulled = m0.frustumCulled;
  proxy.userData.amProxy = true;
  if (m0.userData.mutOrig !== undefined) proxy.userData.mutOrig = m0.userData.mutOrig; // ✨ 變異皮膚：Hide Mutations 換返原本物料（同原本零件一樣）
  proxy.raycast = () => {}; // 撞擊測試照用原本零件
  return proxy;
}

// 焊！root = 動物 model（有 userData.animate + userData.animalName）。回傳收埋咗幾多件原本零件
// ---- ⚡ lag v6（Issue #39）：物料表焊法（src/uberMat.js）----
// 以前每隻物料一舊（一隻動物 ~15 個 draw call）；而家唔透明嘅普通 Standard 物料（roughness／metalness／發光唔同都得）焊做一舊。
// 變異皮膚：焊件用共用物料，焊完叫 reskin（fireAura.js 註冊 = applySkin）幫焊件換返變異物料。
const uberVolatile = new WeakSet(); // 啲數會變嘅物料（眨眼變色、閃）：唔用物料表焊法
let reskin = null;
export const setAnimalReskin = (fn) => (reskin = fn);
function uberKey(o) {
  const b = matKey(o.material);
  if (!Array.isArray(b) && !uberVolatile.has(b) && uberOk(b, o.geometry)) return uberSig(b);
  return o.material.id;
}
function uberProxy(proxy, members, used) {
  const b0 = matKey(members[0].material);
  proxy.material = uberMat(b0);
  delete proxy.userData.mutOrig; // reskin 會由共用物料再換做變異物料
  for (const o of members) {
    const b = matKey(o.material);
    if (!used.has(b)) used.set(b, uberVals(b));
  }
}

export function mergeAnimal(root, budget = Infinity) {
  if (root.userData.__am || root.userData.noMerge) return 0;
  const nodes = nodesOf(root);
  const name = root.userData.animalName;
  if (nodes.length < 3 || !name || typeof root.userData.animate !== 'function') {
    root.userData.noMerge = true;
    root.userData.noMergeWhy = 'no animate';
    return 0;
  }
  const key = `${name}|${root.userData.flying ? 1 : 0}`;
  let info = dynCache.get(key);
  if (info === undefined) {
    let job = jobs.get(key);
    if (!job) jobs.set(key, (job = startDetect(name, root.userData.flying)));
    info = job.step(budget);
    if (info === undefined) return -1; // 未試完：下一格再嚟
    jobs.delete(key);
    if (dynCache.size > 500) dynCache.clear();
    dynCache.set(key, info);
  }
  if (!info) {
    root.userData.noMerge = true;
    root.userData.noMergeWhy = 'animate';
    return 0;
  }
  const refs = referenced(root, nodes);
  const paths = pathsOf(root, nodes);
  const flagOf = (o) => (info.known.has(paths.get(o)) ? info.flags.get(paths.get(o)) : DYN | VIS | MAT | NONSIM); // 後加嘅（後備嗰隻冇，例如馬鞍）：乜都唔估
  const isDyn = (o) => o === root || !!(flagOf(o) & (DYN | VIS | MAT)) || refs.has(o);
  root.updateWorldMatrix(true, true);
  // 最近嘅會郁上層（或者 root）
  const frameOf = (o) => {
    let p = o.parent;
    while (!isDyn(p)) p = p.parent;
    return p;
  };
  // o 到 stop 之間（唔包 stop）有冇收埋咗、或者會自己收埋／換物料嘅
  const chainBad = (o, stop, flagMask) => {
    for (let p = o; p && p !== stop; p = p.parent) if (!p.visible || flagOf(p) & flagMask) return true;
    return false;
  };
  // 骨焊法用「標準姿勢」（後備嗰隻啱啱起好嗰陣）：呢隻嘅零件喺佢條骨入面嘅位置要同後備嗰隻一樣（唔一樣，例如隨機擺位，就唔用骨焊法）
  const rel0Of = (x) => (x === root ? IDENTITY : info.rel0.get(paths.get(x)));
  const _a = new THREE.Matrix4();
  const _b = new THREE.Matrix4();
  const consistent = (o, bone) => {
    if (o === bone) return true;
    const r0 = rel0Of(o);
    const b0 = rel0Of(bone);
    if (!r0 || !b0) return false;
    _a.copy(b0).invert().multiply(r0); // 標準：零件喺骨入面
    _b.copy(bone.matrixWorld).invert().multiply(o.matrixWorld); // 呢隻：零件喺骨入面
    for (let i = 0; i < 16; i++) if (Math.abs(_a.elements[i] - _b.elements[i]) > 1e-4 * (1 + Math.abs(_a.elements[i]))) return false;
    return true;
  };
  const skinB = new Map(); // 骨焊法：物料 key → [{ o, bone }]
  const flatB = new Map(); // 普通焊法：框 + 物料 key → { f, members }
  for (const o of nodes) {
    if (!mergeable(o)) continue;
    const f = frameOf(o);
    const dyn = isDyn(o);
    const bone = dyn ? o : f;
    const k = `${uberKey(o)}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}|${o.frustumCulled}|${attrSig(o.geometry)}`;
    // 骨焊法：由佢到 root 都冇收埋／會收埋／換物料嘅；個骨嘅變形係「轉 + 平均大細」
    if (info.sphere && !chainBad(o, root, VIS | MAT) && (bone === root || !(flagOf(bone) & NONSIM)) && consistent(o, bone)) {
      if (!skinB.has(k)) skinB.set(k, []);
      skinB.get(k).push({ o, bone });
      continue;
    }
    if (dyn || chainBad(o.parent, f, 0)) continue;
    const fk = `${f.id}|${k}`;
    if (!flatB.has(fk)) flatB.set(fk, { f, members: [] });
    flatB.get(fk).members.push(o);
  }
  // 得一件嘅骨焊組：冇着數（一樣 1 個 draw call）→ 改用普通焊法（如果佢唔郁）或者照原本
  for (const [k, list] of skinB) {
    if (list.length > 1) continue;
    skinB.delete(k);
    const { o } = list[0];
    if (isDyn(o)) continue;
    const f = frameOf(o);
    if (chainBad(o.parent, f, 0)) continue;
    const fk = `${f.id}|${k}`;
    if (!flatB.has(fk)) flatB.set(fk, { f, members: [] });
    flatB.get(fk).members.push(o);
  }
  const proxies = [];
  const hidden = [];
  const uberUsed = new Map(); // ⚡ lag v6：用咗物料表焊法嘅原本物料 → 當時嘅數（安全網）
  let skeleton = null;
  const _inv = new THREE.Matrix4();
  const skinShadow = new Map(); // ⚡ lag v5：影嘅面 → 骨焊件
  const flatShadow = new Map(); // 框 + 影嘅面 → { f, side, list }
  const shadows = [];
  // ---- 骨焊法 ----
  if (skinB.size) {
    const boneSet = new Set();
    for (const list of skinB.values()) for (const { bone } of list) boneSet.add(bone);
    const bones = [...boneSet].sort((a, b) => (a === root ? -1 : b === root ? 1 : paths.get(a) < paths.get(b) ? -1 : 1));
    const index = new Map(bones.map((b, i) => [b, i]));
    // 每條骨：GPU 用「而家（相對成隻動物）× 標準姿勢⁻¹」去郁佢啲頂點（試行時已經檢查咗係「轉 + 平均大細」，光暗啱）
    skeleton = new THREE.Skeleton(bones, bones.map((b) => (b === root ? IDENTITY : rel0Of(b).clone().invert())));
    for (const list of skinB.values()) {
      const members = list.map((x) => x.o);
      const rels = members.map((o) => rel0Of(o)); // 頂點：標準姿勢、成隻動物自己座標 → 同款動物共用
      const flips = rels.map((m) => m.determinant() < 0); // 鏡像（例如左右對稱嗰邊）：自己反轉正反面
      const geo = cachedGeometry(members, rels, list.map((x) => index.get(x.bone)), flips);
      if (!geo) continue;
      const proxy = makeProxy(THREE.SkinnedMesh, geo, members[0]);
      if (geo.userData.uber) uberProxy(proxy, members, uberUsed);
      proxy.bind(skeleton, IDENTITY); // attached：每格自動減返成隻動物嘅位置（bindMatrixInverse = matrixWorld⁻¹）
      proxy.boundingSphere = info.sphere.clone(); // 所有姿勢加埋嘅範圍（相對成隻動物）→ 畫面外先唔畫
      proxy.boundingBox = EMPTY_BOX();
      root.add(proxy);
      proxies.push(proxy);
      const ss = shadowSideOf(members[0]);
      if (ss !== null) {
        if (!skinShadow.has(ss)) skinShadow.set(ss, []);
        skinShadow.get(ss).push(proxy);
      }
      for (const o of members) hidden.push(o);
    }
  }
  // ---- 普通焊法 ----
  for (const { f, members } of flatB.values()) {
    if (members.length < 2) continue;
    _inv.copy(f.matrixWorld).invert();
    const rels = members.map((o) => new THREE.Matrix4().multiplyMatrices(_inv, o.matrixWorld));
    const geo = cachedGeometry(members, rels, null);
    if (!geo) continue;
    const proxy = makeProxy(THREE.Mesh, geo, members[0]);
    if (geo.userData.uber) uberProxy(proxy, members, uberUsed);
    f.add(proxy);
    proxies.push(proxy);
    for (const o of members) hidden.push(o);
    const ss = shadowSideOf(members[0]);
    if (ss !== null) {
      const sk = `${f.id}|${ss}`;
      if (!flatShadow.has(sk)) flatShadow.set(sk, { f, side: ss, list: [] });
      flatShadow.get(sk).list.push(proxy);
    }
  }
  // ⚡ lag v5：個影：同一副骨／同一個框嘅焊件再焊做一舊「淨係畫影」嘅（同款動物共用 geometry）
  for (const [side, list] of skinShadow) {
    if (list.length < 2) continue;
    const geo = cachedShadow(list, side);
    if (!geo) continue;
    const sp = makeShadowProxy(THREE.SkinnedMesh, geo, side);
    root.add(sp);
    sp.bind(skeleton, IDENTITY);
    sp.boundingSphere = info.sphere.clone();
    sp.boundingBox = EMPTY_BOX();
    for (const p of list) p.castShadow = false;
    proxies.push(sp);
    shadows.push(sp);
  }
  for (const { f, side, list } of flatShadow.values()) {
    if (list.length < 2) continue;
    const geo = cachedShadow(list, side);
    if (!geo) continue;
    const sp = makeShadowProxy(THREE.Mesh, geo, side);
    f.add(sp);
    sp.updateMatrixWorld(true);
    for (const p of list) p.castShadow = false;
    proxies.push(sp);
    shadows.push(sp);
  }
  if (!proxies.length) {
    root.userData.noMerge = true; // 冇得焊：唔使再試
    root.userData.noMergeWhy = 'nothing';
    return 0;
  }
  // 安全網要用：記低全部零件而家嘅樣
  const base = new Float64Array(nodes.length * S);
  nodes.forEach((o, i) => snapInto(base, i, o));
  // 安全網：每件零件「准改」乜（試行時見過佢改嘅先准）
  const allow = nodes.map((o) => (isDyn(o) ? DYN : 0) | (flagOf(o) & (VIS | MAT)));
  const rec = { root, key, nodes, paths, allow, base, mats: nodes.map((o) => matKey(o.material)), geos: nodes.map((o) => o.geometry), parents: nodes.map((o) => o.parent), proxies, hidden, skeleton, shadows, uber: [...uberUsed] };
  root.userData.__am = rec;
  live.add(rec);
  if (uberUsed.size) reskin?.(root); // ✨ 有變異皮膚：焊件都要換返變異物料（fireAura.js applySkin）
  // 骨焊法用新 shader（同一隻物料加「骨」）：第一次用要編譯 → 喺背景編譯好先換（編譯緊照畫原本零件），唔會卡一下
  const unseen = gfx ? proxies.filter((p) => p.isSkinnedMesh && !compiled.has(progKey(p))) : [];
  if (unseen.length) {
    for (const p of proxies) p.visible = false;
    const waits = new Set();
    const tmp = new THREE.Group();
    for (const p of unseen) {
      const k = progKey(p);
      if (compiling.has(k)) {
        waits.add(compiling.get(k)); // 其他動物已經編譯緊同一款：等佢
        continue;
      }
      const c = new THREE.SkinnedMesh(p.geometry, p.material);
      c.castShadow = p.castShadow;
      c.receiveShadow = p.receiveShadow;
      tmp.add(c);
    }
    if (tmp.children.length) {
      const keys = tmp.children.map(progKey);
      let job;
      try {
        job = gfx.renderer.compileAsync(tmp, gfx.camera, gfx.scene);
      } catch {
        job = Promise.resolve();
      }
      job = Promise.race([job, new Promise((r) => setTimeout(r, 5000))]).catch(() => {}).then(() => { // 萬一一直未好：5 秒後照換（最多卡一下，樣子一樣）
        for (const k of keys) {
          compiled.add(k);
          compiling.delete(k);
        }
      });
      for (const k of keys) compiling.set(k, job);
      waits.add(job);
    }
    Promise.all(waits).then(() => {
      if (root.userData.__am !== rec) return; // 編譯緊嗰陣拆咗
      for (const p of proxies) p.visible = !p.userData.shadowProxy; // 影專用：平時收埋（畫影嗰陣先開）
      for (const o of hidden) o.layers.set(HIDE_LAYER);
      for (const p of shadows) registerShadowProxy(p);
    });
  } else {
    for (const o of hidden) o.layers.set(HIDE_LAYER);
    for (const p of shadows) registerShadowProxy(p);
  }
  return hidden.length;
}

// 拆返：原本零件放返出嚟畫，焊出嚟嗰啲拎走（geometry 留喺 cache）
export function unmergeAnimal(root, requeue = true) {
  const rec = root.userData.__am;
  if (!rec) return false;
  for (const p of rec.proxies) p.removeFromParent();
  rec.skeleton?.dispose(); // 骨嘅資料圖（GPU）放返
  for (const o of rec.hidden) o.layers.set(0);
  delete root.userData.__am;
  live.delete(rec);
  if (requeue) queue.add(root);
  return true;
}
// 一個 group 入面所有焊咗嘅動物都拆返（例如加變異特效之前；特效可能加喺外層 wrapper）
export function unmergeWithin(obj) {
  if (!obj) return false;
  let any = false;
  obj.traverse((o) => {
    if (o.userData.__am) any = unmergeAnimal(o) || any;
  });
  return any;
}

// 遲啲先焊（下一格／分開幾格做，唔好一次過喺出動物嗰格做晒）
export function queueAnimalMerge(root) {
  if (!root || root.userData.noMerge) return;
  queue.add(root);
}

const onStage = (o) => {
  while (o.parent) o = o.parent;
  return o.isScene;
};

// 每格叫一次（main.js）：焊排緊隊嘅（最多用 ~2 毫秒）+ 安全網檢查幾隻 + 放低已經唔喺場景嘅記錄
export function tickAnimalMerge() {
  if (queue.size) {
    const t0 = performance.now();
    for (const root of queue) {
      queue.delete(root);
      if (root.userData.__am || root.userData.noMerge) continue;
      if (!onStage(root)) continue; // 唔喺場景（例如已經救咗）：唔使焊
      const left = 2 - (performance.now() - t0);
      if (mergeAnimal(root, Math.max(0.5, left)) < 0) {
        queue.add(root); // 試緊動畫（分幾格做）：排返尾
        break;
      }
      if (performance.now() - t0 > 2) break;
    }
  }
  if (!live.size) return;
  if (checkI >= checkList.length) {
    checkList = [...live];
    checkI = 0;
  }
  for (let k = 0; k < 4 && checkI < checkList.length; k++) {
    const rec = checkList[checkI++];
    if (!live.has(rec)) continue;
    if (!onStage(rec.root)) {
      unmergeAnimal(rec.root, false); // 唔喺場景（救咗、換咗日）：放低
      continue;
    }
    verify(rec);
  }
}

function verify(rec) {
  const { nodes, base, mats, geos, parents, allow } = rec;
  // ⚡ lag v6：物料表焊法嘅物料啲數變咗（例如眨眼變色）→ 呢隻物料以後唔用物料表焊法，拆返再焊
  for (const [m, v] of rec.uber) {
    if (uberVals(m) === v) continue;
    uberVolatile.add(m);
    unmergeAnimal(rec.root, true);
    return false;
  }
  for (let i = 0; i < nodes.length; i++) {
    const o = nodes[i];
    const a = allow[i];
    if ((a & MAT || (o.parent === parents[i] && matKey(o.material) === mats[i] && o.geometry === geos[i])) && (a & VIS || sameVisible(base, i, o)) && (a & DYN || sameTransform(base, i, o))) continue;
    // 有人改咗零件：拆返
    if (o.parent === rec.root && o.parent === parents[i] && !sameVisible(base, i, o) && matKey(o.material) === mats[i] && o.geometry === geos[i]) {
      // 成隻動物最外層嘅零件 visible 變咗（例如 🟣 Phantom 瞬移收埋隻寵物）：呢隻唔再焊（其他同款照焊）
      rec.root.userData.noMerge = true;
      rec.root.userData.noMergeWhy = `visible ${rec.paths.get(o)}`; // 測試用：點解唔焊
      unmergeAnimal(rec.root, false);
      return false;
    }
    // 位置／物料變咗（試行時冇試到）：呢款動物以後當呢件「會郁 + 會變」（唔焊佢）
    const d = dynCache.get(rec.key);
    const p = rec.paths.get(o);
    if (d && d.known.has(p)) d.flags.set(p, d.flags.get(p) | DYN | VIS | MAT | NONSIM);
    unmergeAnimal(rec.root, true);
    return false;
  }
  return true;
}

// ⚡ 而家畫緊畫面嘅鏡頭（main.js 每格俾）：好遠（可視距離 + 150 米以外）嘅動物點都畫唔到 → 唔使行 animate()
// 動畫全部跟時間計，行返近嗰格即刻啱返；未俾過鏡頭就當全部都睇到
const viewer = { away: false, x: 0, y: 0, z: 0, far: Infinity, fx: 0, fy: 0, fz: -1, frustum: new THREE.Frustum(), ok: false };
const _pv = new THREE.Matrix4();
export function setAnimalViewer(cam) {
  cam.updateWorldMatrix(true, false); // ⚡ lag v4：用今格嘅鏡頭（verifyMotionMerges 緊接住用，要準）
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const e = cam.matrixWorld.elements;
  viewer.x = e[12];
  viewer.y = e[13];
  viewer.z = e[14];
  viewer.far = cam.far;
  const k = 1 / (Math.hypot(e[8], e[9], e[10]) || 1); // 鏡頭望 -z
  viewer.fx = -e[8] * k;
  viewer.fy = -e[9] * k;
  viewer.fz = -e[10] * k;
  // 畫面範圍（6 塊面）：遠處面拎走（可視距離另外用「向前距離」計）
  viewer.frustum.setFromProjectionMatrix(_pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  viewer.ok = true;
}
// ⚡ lag v4：成個盒（世界座標）係咪一定畫唔到（連個影都影唔到畫面）：
// 1) 最近嗰角「向前距離」都喺可視距離（camera.far）以外，或者成個盒喺鏡頭後面 40 米以外
//    （three.js 嘅可視距離係「向前距離」，唔係直線距離 → 咁計同真係畫唔畫一致）
// 2) 個盒（四邊加大 VIEW_PAD 米）完全喺畫面外：太陽喺頭頂斜斜（main.js sun = 玩家 +15, +30, +8），
//    20 米高嘅嘢個影最長 ~12 米 → 加大 VIEW_PAD 之後連影都唔會入畫面；轉頭快都有餘位（hub.js 用上一格嘅鏡頭）
// 未俾過鏡頭：當睇到
const VIEW_PAD = 16;
const _vb = new THREE.Box3();
// 🔇 Issue #39：喺另一個 scene（Krampus' Dimension／Snowy Bunker）：Hub 全部當睇唔到（唔使郁 Hub 嘅裝飾／動物）
export function setViewerAway(on) {
  viewer.away = !!on;
}
export function boxOutOfView(minX, minY, minZ, maxX, maxY, maxZ) {
  if (viewer.away) return true;
  if (!viewer.ok) return false;
  const { fx, fy, fz } = viewer;
  const lo = (fx > 0 ? minX : maxX) - viewer.x;
  const hi = (fx > 0 ? maxX : minX) - viewer.x;
  const loY = (fy > 0 ? minY : maxY) - viewer.y;
  const hiY = (fy > 0 ? maxY : minY) - viewer.y;
  const loZ = (fz > 0 ? minZ : maxZ) - viewer.z;
  const hiZ = (fz > 0 ? maxZ : minZ) - viewer.z;
  const nearest = lo * fx + loY * fy + loZ * fz; // 盒入面「最前」同「最後」嘅向前距離
  const farthest = hi * fx + hiY * fy + hiZ * fz;
  if (nearest > viewer.far || farthest < -BEHIND_PAD) return true;
  _vb.min.set(minX - VIEW_PAD, minY - VIEW_PAD, minZ - VIEW_PAD);
  _vb.max.set(maxX + VIEW_PAD, maxY + VIEW_PAD, maxZ + VIEW_PAD);
  return !viewer.frustum.intersectsBox(_vb);
}
const BEHIND_PAD = 40;
// 圓球版（中心 + 半徑）
export const sphereOutOfView = (x, y, z, r) => boxOutOfView(x - r, y - r, z - r, x + r, y + r, z + r);
export const beyondView = (x, y, z) => viewer.away || Math.hypot(x - viewer.x, y - viewer.y, z - viewer.z) > viewer.far + 150;

export const animalMergeStats = () => ({ live: live.size, queued: queue.size, geoCache: geoCache.size, dynCache: dynCache.size });
// 測試用（lag v6）：同一格比較焊件 vs 原本零件（merged = false：用返原本零件畫）
export function animalMergeAB(merged) {
  for (const rec of live) {
    for (const p of rec.proxies) if (!p.userData.shadowProxy) p.visible = merged;
    for (const o of rec.hidden) o.layers.set(merged ? HIDE_LAYER : 0);
  }
}
