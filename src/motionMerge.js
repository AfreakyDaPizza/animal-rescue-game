// ⚡ Issue #38「lag v3」（2026-12-11 小朋友：「AND STILL LAGGY」）：會郁嘅裝飾 —— 焊埋零件，樣子同動作一模一樣
//
// 量度（Hub，高畫質，滿級存檔）：5 部 Happy Machine 每部 130–150 件零件，每件畫 2 次（畫面 + 影）
// → 單係繁殖機每格 1,400 次 draw call；跑步機／學生桌嘅升級裝飾、Safety Zoo 圍欄都係咁。
// three.js 每次 draw call 都要 CPU 做嘢（手機、舊電腦最慢就係呢樣），所以焊埋（同一隻物料嘅零件變一舊）就快好多。
//
// 但係呢啲裝飾有部分會郁（龍翼、尾、隕石、浮下浮下嘅劍…）。做法（同 animalMerge.js 動物焊法一樣諗法）：
// 1) queueMotionMerge(root, animate)：每格畫面郁佢嗰個 function 交俾我哋。
// 2) 第一次真係見到佢（root 同上面全部 visible）：試行 animate() 三百幾次（唔同時間，分幾格做，每格最多 ~2 毫秒），
//    記低每件嘢有冇變：位置／角度／大細（郁）、visible（收埋）、物料／geometry（換樣）；郁嘅仲要睇係咪「轉 + 平均大細」。
// 3) 焊：
//    - 「骨」焊法：成舊裝飾同一隻物料嘅零件焊做一舊 SkinnedMesh，每件跟住佢個「骨」（最近嘅會郁上層）郁
//      —— 同 three.js 人物動畫一樣，GPU 照住每條骨嘅位置畫，龍翼、尾照樣郁。骨只可以郁（唔可以收埋／換物料／壓扁）。
//    - 普通焊法（後備）：唔郁嘅零件喺佢個「框」（最近嘅會郁上層）入面按物料焊做一舊。
//    原本零件「唔刪」：照樣喺度（其他代碼搵佢、量大細都照用），淨係換去 layer 30（鏡頭／影只畫 layer 0）。
//    第一次用某款「骨」shader：喺背景編譯好先換（編譯緊照畫原本零件），唔會卡一下。
// 4) 安全網：每格畫之前（verifyMotionMerges，main.js 叫）檢查晒「唔郁」嘅零件同全部骨：
//    有任何嘢俾人改咗（例如升級換咗樣、收埋一件），嗰一格即刻拆返（畫面唔會錯），記低嗰件，遲啲再焊過。
//    半透明（要排次序）、自己改 shader、InstancedMesh 等等唔焊。
// 5) ⚡ lag v5（Issue #38，小朋友：「make them an object like games like steal an egg having crazy textures but not laggy」）：
//    - 「顏色焊法」：淨係顏色唔同（其他設定一樣）嘅物料，焊做同一舊 —— 每件零件嘅顏色寫落頂點（vertex colour），
//      用一隻共用物料（白色 + vertexColors）畫，所以一個 Boss／公仔幾十隻顏色都係一個 draw call（Roblox 遊戲都係咁做）。
//      物料之後俾人改咗（顏色、發光閃下閃下…）→ 安全網即刻拆返，記住嗰隻物料「會變」，之後唔再用顏色焊法焊佢（照普通焊法，跟住佢變）。
//    - 公仔模式（rig）：Boss、護林員公仔、NPC —— joints（關節）當會郁；第一次見到某件零件變咗唔即刻當佢會郁（可能係換皮膚），
//      再焊過一次；第二次再變先當佢會郁。tries 上限大啲（皮膚可以換好多次）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HIDE_LAYER, mergeGfx, boxOutOfView } from './animalMerge.js';
import { shadowSideOf, shadowGeometry, makeShadowProxy, registerShadowProxy } from './shadowProxy.js'; // ⚡ lag v5：個影一舊過

const SAMPLES = [];
for (let k = 0; k < 300; k++) SAMPLES.push(0.013 + k * 0.09); // 27 秒：0.14 秒嘅眨眼都試得到
for (const t of [31.7, 97.3, 333.3, 1234.5, 4321.1]) SAMPLES.push(t);
const MAX_TRIES = 6; // 拆完再焊最多幾次（之後放棄，照原本咁畫）

const DYN = 1; // 位置／角度／大細有變
const VIS = 2; // visible 有變
const MAT = 4; // 物料／geometry／parent／影等等有變
const NONSIM = 8; // 變形唔係「轉 + 平均大細」→ 唔可以做骨（有光暗嘅物料：法線會計錯）
const MIRROR = 16; // 變形會變鏡像／壓扁到冇（三角形正反面會反轉）→ 一定唔可以做骨
// ⚡ lag v4：唔受光嘅物料（MeshBasicMaterial，冇 envMap）唔用法線 → 壓扁／拉長（例如 Godfall 金光裂紋一伸一縮）都可以做骨，樣子一樣
const unlit = (m) => !!m?.isMeshBasicMaterial && !m.envMap;

// ---- ⚡ lag v5：顏色焊法 ----
const BATCH_TYPES = new Set(['MeshStandardMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial', 'MeshBasicMaterial']);
const SIG_SKIP = new Set(['uuid', 'name', 'color', 'userData', 'version', 'id', 'type']);
const volatileMats = new WeakSet(); // 焊咗之後俾人改過嘅物料：唔再用顏色焊法
// 物料「除咗顏色」嘅全部設定（一樣先可以焊埋）
function matSig(m) {
  let s = `${m.type}|${m.alphaTest}`; // alphaTest 係 getter（for…in 睇唔到）
  for (const k in m) {
    if (SIG_SKIP.has(k) || k.charCodeAt(0) === 95) continue; // _xxx
    const v = m[k];
    if (v === null || v === undefined) s += '|-';
    else if (typeof v === 'function') continue;
    else if (typeof v !== 'object') s += `|${v}`;
    else if (v.isColor) s += `|${v.r},${v.g},${v.b}`;
    else if (v.isTexture) s += `|${v.uuid}`;
    else if (typeof v.toArray === 'function') s += `|${v.toArray().join(',')}`;
    else s += `|${JSON.stringify(v)}`;
  }
  return s;
}
const batchable = (m, g) => BATCH_TYPES.has(m.type) && !m.vertexColors && !volatileMats.has(m) && !g.attributes.color && Object.keys(m.userData).length === 0 && plainShader(m);
const canon = new Map(); // 物料設定 → 共用物料（白色 + vertexColors）
function canonMat(m, sig) {
  let c = canon.get(sig);
  if (!c) {
    c = m.clone();
    c.color.setRGB(1, 1, 1);
    c.vertexColors = true;
    c.name = 'mm-batch';
    canon.set(sig, c);
  }
  return c;
}
// ---- ⚡ lag v6（Issue #39）：「物料表」焊法 ----
// 顏色焊法只可以焊「淨係顏色唔同」嘅物料；但好多 bakeStatic 嘅物料連 roughness／metalness／emissive 都唔同（Christmas Square 69 隻物料有 18 種 roughness）。
// MeshStandardMaterial 呢幾樣都係「每隻物料一個數」→ 寫落每個頂點（aRM = roughness + metalness、aEm = emissive × emissiveIntensity），
// 共用物料嘅 shader 讀頂點個數代替 uniform：同一件嘢每個頂點個數都一樣，畫出嚟同原本一模一樣，但幾十隻物料變一個 draw call。
const UBER_SKIP = new Set([...SIG_SKIP, 'roughness', 'metalness', 'emissive', 'emissiveIntensity']);
function uberSig(m) {
  let s = `U|${m.type}|${m.alphaTest}`;
  for (const k in m) {
    if (UBER_SKIP.has(k) || k.charCodeAt(0) === 95) continue;
    const v = m[k];
    if (v === null || v === undefined) s += '|-';
    else if (typeof v === 'function') continue;
    else if (typeof v !== 'object') s += `|${v}`;
    else if (v.isColor) s += `|${v.r},${v.g},${v.b}`;
    else if (v.isTexture) s += `|${v.uuid}`;
    else if (typeof v.toArray === 'function') s += `|${v.toArray().join(',')}`;
    else s += `|${JSON.stringify(v)}`;
  }
  return s;
}
const uberable = (m, g) => m.type === 'MeshStandardMaterial' && !m.vertexColors && !volatileMats.has(m) && !g.attributes.color && !g.attributes.aRM && Object.keys(m.userData).length === 0 && plainShader(m);
const UBER_FRAG_R = THREE.ShaderChunk.roughnessmap_fragment.replace('roughnessFactor = roughness;', 'roughnessFactor = vRM.x;');
const UBER_FRAG_M = THREE.ShaderChunk.metalnessmap_fragment.replace('metalnessFactor = metalness;', 'metalnessFactor = vRM.y;');
function uberMat(m, sig) {
  let c = canon.get(sig);
  if (!c) {
    c = m.clone();
    c.color.setRGB(1, 1, 1);
    c.vertexColors = true;
    c.roughness = 1;
    c.metalness = 0;
    c.emissive.setRGB(0, 0, 0);
    c.emissiveIntensity = 1;
    c.name = 'mm-uber';
    c.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aRM;\nattribute vec3 aEm;\nvarying vec2 vRM;\nvarying vec3 vEm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM;\nvEm = aEm;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRM;\nvarying vec3 vEm;')
        .replace('#include <roughnessmap_fragment>', UBER_FRAG_R)
        .replace('#include <metalnessmap_fragment>', UBER_FRAG_M)
        .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEm;');
    };
    c.customProgramCacheKey = () => 'mmUber';
    canon.set(sig, c);
  }
  return c;
}
// geometry 加 roughness／metalness／emissive（物料表焊法用）
function paintUber(g, m) {
  const n = g.attributes.position.count;
  const rm = new Float32Array(n * 2);
  const em = new Float32Array(n * 3);
  const k = m.emissiveIntensity;
  for (let i = 0; i < n; i++) {
    rm[i * 2] = m.roughness;
    rm[i * 2 + 1] = m.metalness;
    em[i * 3] = m.emissive.r * k;
    em[i * 3 + 1] = m.emissive.g * k;
    em[i * 3 + 2] = m.emissive.b * k;
  }
  g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
  g.setAttribute('aEm', new THREE.BufferAttribute(em, 3));
  return paint(g, m.color);
}

// geometry 加顏色（線性，同 material.color 一樣）
function paint(g, color) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = color.r;
    a[i * 3 + 1] = color.g;
    a[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

const queue = new Set();
const live = new Set();
const PROTO_OBR = THREE.Object3D.prototype.onBeforeRender;
const PROTO_OBC = THREE.Material.prototype.onBeforeCompile;
const IDENTITY = new THREE.Matrix4();
const orderFree = (m) => !m.transparent || (m.blending === THREE.AdditiveBlending && !m.depthWrite);
const plainShader = (m) => !m.isShaderMaterial && !m.isRawShaderMaterial && m.onBeforeCompile === PROTO_OBC;
const attrSig = (g) => Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].normalized ? 'n' : ''}`).join(',');
const geoVersion = (g) => {
  if (!g) return 0;
  let v = g.index ? g.index.version : 0;
  for (const k in g.attributes) v += g.attributes[k].version;
  return v;
};

// 一件嘢而家嘅樣（比較用）
const N = 14;
const flagBits = (o) => (o.castShadow ? 2 : 0) + (o.receiveShadow ? 4 : 0) + (o.frustumCulled ? 8 : 0);
function snap(o, arr, i) {
  const k = i * N;
  arr[k] = o.position.x; arr[k + 1] = o.position.y; arr[k + 2] = o.position.z;
  arr[k + 3] = o.quaternion.x; arr[k + 4] = o.quaternion.y; arr[k + 5] = o.quaternion.z; arr[k + 6] = o.quaternion.w;
  arr[k + 7] = o.scale.x; arr[k + 8] = o.scale.y; arr[k + 9] = o.scale.z;
  arr[k + 10] = o.visible ? 1 : 0;
  arr[k + 11] = flagBits(o) + o.renderOrder * 16;
  arr[k + 12] = geoVersion(o.geometry);
  arr[k + 13] = o.children.length;
}
// 同記低嗰陣比較：回傳邊類嘢變咗（DYN／VIS／MAT）
function diff(o, arr, i, refs) {
  const k = i * N;
  let d = 0;
  if (arr[k] !== o.position.x || arr[k + 1] !== o.position.y || arr[k + 2] !== o.position.z
    || arr[k + 3] !== o.quaternion.x || arr[k + 4] !== o.quaternion.y || arr[k + 5] !== o.quaternion.z || arr[k + 6] !== o.quaternion.w
    || arr[k + 7] !== o.scale.x || arr[k + 8] !== o.scale.y || arr[k + 9] !== o.scale.z) d |= DYN;
  if (arr[k + 10] !== (o.visible ? 1 : 0)) d |= VIS;
  const j = i * 3;
  if (arr[k + 11] !== flagBits(o) + o.renderOrder * 16 || arr[k + 12] !== geoVersion(o.geometry) || arr[k + 13] !== o.children.length
    || refs[j] !== o.parent || refs[j + 1] !== o.material || refs[j + 2] !== o.geometry) d |= MAT;
  return d;
}
function restore(o, arr, i) {
  const k = i * N;
  o.position.set(arr[k], arr[k + 1], arr[k + 2]);
  o.quaternion.set(arr[k + 3], arr[k + 4], arr[k + 5], arr[k + 6]);
  o.scale.set(arr[k + 7], arr[k + 8], arr[k + 9]);
  o.visible = arr[k + 10] === 1;
}

// 3×3 係咪「轉 + 平均放大縮細」（三條軸互相垂直、一樣長）+ 唔係鏡像
const _e = new THREE.Vector3();
const _f = new THREE.Vector3();
const _g = new THREE.Vector3();
function similarity(m) {
  m.extractBasis(_e, _f, _g);
  const a = _e.lengthSq();
  const b = _f.lengthSq();
  const c = _g.lengthSq();
  const tol = 1e-4 * Math.max(a, b, c, 1e-12);
  return Math.abs(a - b) < tol && Math.abs(a - c) < tol && Math.abs(_e.dot(_f)) < tol && Math.abs(_e.dot(_g)) < tol && Math.abs(_f.dot(_g)) < tol && m.determinant() > 0;
}

// 全部後代（唔入：動物（佢有自己嘅焊法 animalMerge.js）、我哋自己焊出嚟嗰啲）
function nodesOf(root) {
  const out = [];
  const walk = (o) => {
    for (const c of o.children) {
      if (c.userData.mmProxy || c.userData.amProxy || c.userData.mmSkip) continue; // mmSkip：例如頭頂放寵物嗰格（嘢嚟嚟去去）
      if (c.userData.__mm) continue; // ⚡ lag v4：入面另一舊自己排隊焊嘅（例如跑步機每級裝飾）：佢自己搞，呢度當佢唔存在
      out.push(c);
      if (c.userData.__am || c.userData.animalName) continue;
      walk(c);
    }
  };
  walk(root);
  return out;
}
const shown = (o) => {
  for (let p = o; p; p = p.parent) {
    if (!p.visible) return false;
    if (p.isScene) return true;
  }
  return false; // 唔喺場景
};
const onStage = (o) => {
  while (o.parent) o = o.parent;
  return o.isScene;
};

// root：成舊裝飾；animate(t, scenario)：每格郁佢嘅 function（冇就當成舊唔郁）；
// scenarios：試行時輪住設定嘅其他狀況（例如部機入面有冇動物）；movers：已知喺第二度郁嘅零件（唔試，當佢乜都會變）
// ⚡ lag v5：rig = 公仔模式（見最頂第 5 點）；joints = 關節（當會郁，唔試；'groups' = 全部唔係 mesh 嘅；或者 (o) => true/false；或者 list）；maxTries = 拆完再焊最多幾次；settle = 試完再行一次 animate（false：淨係擺返試之前個樣）
export function queueMotionMerge(root, animate = null, { scenarios = null, movers = [], rig = false, joints = null, maxTries = MAX_TRIES, settle = true } = {}) {
  if (!root || root.userData.__mm) return;
  const e = { root, animate, scenarios: scenarios || [null], forced: new Set(movers), tries: 0, job: null, rec: null, rig, joints, maxTries, settle, seen: new Map(), lastBad: 0 };
  root.userData.__mm = e;
  queue.add(e);
}

// 每格叫一次（hub.js updateHub）：試行 + 焊排緊隊而又見到嘅（每格最多 ~2 毫秒）
export function tickMotionMerge(time) {
  if (!queue.size) return;
  const t0 = performance.now();
  for (const e of queue) {
    if (!shown(e.root)) {
      // 收埋咗（例如未升到嗰級）：等見到先試（試行時要佢真係喺度郁；有啲 animate 收埋咗就唔郁）
      e.job?.abort();
      e.job = null;
      continue;
    }
    e.job ??= startJob(e, time);
    const done = e.job.step(Math.max(0.5, 2 - (performance.now() - t0)));
    if (done) {
      queue.delete(e);
      e.job = null;
      if (done.ok) build(e, done);
    }
    if (performance.now() - t0 > 2) break;
  }
}

const _rootInv = new THREE.Matrix4();
const _m = new THREE.Matrix4();
function startJob(e, time) {
  const root = e.root;
  const nodes = nodesOf(root);
  const n = nodes.length;
  const base = new Float64Array(n * N);
  const refs = [];
  nodes.forEach((o, i) => {
    snap(o, base, i);
    refs.push(o.parent, o.material, o.geometry);
  });
  // 標準姿勢（相對 root）：骨焊法用
  root.updateWorldMatrix(true, true);
  _rootInv.copy(root.matrixWorld).invert();
  const rel0 = nodes.map((o) => new THREE.Matrix4().multiplyMatrices(_rootInv, o.matrixWorld));
  const rel0Inv = rel0.map((m) => m.clone().invert());
  const bits = new Uint8Array(n);
  nodes.forEach((o, i) => e.forced.has(o) && (bits[i] = DYN | VIS | MAT | NONSIM | MIRROR));
  // ⚡ lag v5：關節（唔試，當會郁會收埋）：入面嘅零件喺關節入面按物料／顏色焊
  if (e.joints) {
    const test = e.joints === 'groups' ? (o) => !o.isMesh : typeof e.joints === 'function' ? e.joints : ((js) => (o) => js.has(o))(new Set(e.joints));
    nodes.forEach((o, i) => test(o) && (bits[i] |= DYN | VIS | MAT | NONSIM | MIRROR));
  }
  const box = new THREE.Box3(); // 全部姿勢加埋嘅範圍（相對 root）：骨焊法嘅 boundingSphere
  const _b = new THREE.Box3();
  const measure = () => {
    root.updateWorldMatrix(false, true);
    _rootInv.copy(root.matrixWorld).invert();
    for (let i = 0; i < n; i++) {
      const o = nodes[i];
      if (bits[i] & DYN && (bits[i] & (NONSIM | MIRROR)) !== (NONSIM | MIRROR)) {
        _m.multiplyMatrices(_rootInv, o.matrixWorld).multiply(rel0Inv[i]);
        if (!(bits[i] & NONSIM) && !similarity(_m)) bits[i] |= NONSIM;
        if (_m.determinant() <= 1e-9) bits[i] |= MIRROR;
      }
      if (o.isMesh && o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        _b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_rootInv, o.matrixWorld));
        box.union(_b);
      }
    }
  };
  measure();
  let k = 0;
  const total = e.animate ? SAMPLES.length * e.scenarios.length : 0;
  const finish = () => {
    nodes.forEach((o, i) => restore(o, base, i)); // 擺返試行之前嘅樣（下一格真正嘅 animate 會再設定一次）
    if (e.animate && e.settle) e.animate(time, e.scenarios[0]);
  };
  return {
    abort: finish,
    step(budget) {
      const t1 = performance.now();
      try {
        while (k < total) {
          e.animate(time + 1000 + SAMPLES[k % SAMPLES.length], e.scenarios[Math.floor(k / SAMPLES.length)]);
          for (let i = 0; i < n; i++) bits[i] |= diff(nodes[i], base, i, refs);
          if (k % 3 === 0) measure();
          k++;
          if (k % 8 === 0 && performance.now() - t1 > budget) return null;
        }
      } catch {
        finish();
        return { ok: false };
      }
      finish();
      return { ok: true, nodes, bits, rel0, box };
    },
  };
}

const _inv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();
// 一件零件相對 frame 嘅位置（而家）
const relTo = (o, frame) => _rel.multiplyMatrices(_inv.copy(frame.matrixWorld).invert(), o.matrixWorld);
// 一件零件嘅 geometry 用 rel 搬位；bone >= 0：加骨號
function prep(o, rel, bone = -1) {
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
  g.applyMatrix4(rel);
  if (rel.determinant() < 0) {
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

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || !orderFree(m) || !plainShader(m)) return false;
  const g = o.geometry;
  if (!g?.attributes.position || Object.keys(g.morphAttributes || {}).length || g.attributes.skinIndex) return false;
  return o.onBeforeRender === PROTO_OBR && o.layers.mask === 1 && o.visible && !o.userData.keep;
}

function makeProxy(Ctor, geo, o0) {
  const proxy = new Ctor(geo, o0.material);
  proxy.castShadow = o0.castShadow;
  proxy.receiveShadow = o0.receiveShadow;
  proxy.renderOrder = o0.renderOrder;
  proxy.frustumCulled = o0.frustumCulled;
  proxy.matrixAutoUpdate = false; // 喺個框入面唔郁
  proxy.userData.mmProxy = true;
  return proxy;
}

// shader 款式（同 animalMerge.js 一樣：骨焊法用新 shader，第一次要編譯）
const compiled = new Set();
const progKey = (p) => {
  const m = p.material;
  return [p.isSkinnedMesh, m.type, m.customProgramCacheKey?.() ?? '', !!m.map, !!m.emissiveMap, !!m.normalMap, !!m.alphaMap, !!m.envMap, m.flatShading, m.vertexColors, m.side, m.transparent, m.fog, m.alphaTest > 0, p.receiveShadow].join('|');
};

function build(e, { nodes, bits, rel0, box }) {
  const root = e.root;
  const idx = new Map(nodes.map((o, i) => [o, i]));
  const flag = (o) => (o === root ? 0 : (bits[idx.get(o)] ?? DYN | VIS | MAT | NONSIM | MIRROR));
  const isMover = (o) => o === root || !!flag(o) || !!o.userData.__am || !!o.userData.animalName;
  const boneOK = (b, lit = true) => b === root || (flag(b) & (VIS | MAT | MIRROR | (lit ? NONSIM : 0))) === 0; // lit = 物料有光暗（要用法線）
  // o 到 root 之間（唔包 root）全部見到、冇會收埋／換樣嘅
  const clearToRoot = (o) => {
    for (let p = o; p && p !== root; p = p.parent) if (!p.visible || flag(p) & (VIS | MAT) || p.userData.__am || p.userData.animalName) return false;
    return true;
  };
  root.updateWorldMatrix(true, true);
  const skin = new Map(); // 物料 key → [{ o, bone }]
  const flat = new Map(); // 框 + 物料 key → { f, members }
  const addFlat = (o, f, k) => {
    const fk = `${f.id}|${k}`;
    if (!flat.has(fk)) flat.set(fk, { f, members: [] });
    flat.get(fk).members.push(o);
  };
  const sigs = new Map(); // 物料 → 設定（顏色焊法）
  for (const o of nodes) {
    if (!mergeable(o)) continue;
    let mk = o.material.id;
    if (batchable(o.material, o.geometry)) {
      if (!sigs.has(o.material)) sigs.set(o.material, matSig(o.material));
      mk = sigs.get(o.material);
    }
    const k = `${mk}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}|${o.frustumCulled}|${attrSig(o.geometry)}`;
    const lit = !unlit(o.material);
    if (isMover(o)) {
      // 自己會郁嘅零件：做自己嘅骨（淨係郁、冇收埋／換樣）
      if (boneOK(o, lit) && clearToRoot(o) && box && !box.isEmpty()) {
        if (!skin.has(k)) skin.set(k, []);
        skin.get(k).push({ o, bone: o, k });
      }
      continue;
    }
    let f = o.parent;
    let ok = true;
    while (!isMover(f)) {
      if (!f.visible) ok = false;
      f = f.parent;
    }
    if (!ok) continue;
    if (boneOK(f, lit) && clearToRoot(f) && box && !box.isEmpty()) {
      if (!skin.has(k)) skin.set(k, []);
      skin.get(k).push({ o, bone: f, k });
    } else addFlat(o, f, k);
  }
  // 骨焊組：得一件、或者全部跟同一個骨（唔使骨）→ 改用普通焊法（唔郁嘅先得）
  for (const [k, list] of skin) {
    if (list.length > 1 && new Set(list.map((x) => x.bone)).size > 1) continue;
    skin.delete(k);
    for (const { o, bone } of list) if (bone !== o) addFlat(o, bone, k);
  }
  const proxies = [];
  const hidden = [];
  const batched = new Set(); // 用咗顏色焊法嘅物料（安全網要睇住佢哋有冇變）
  const skinShadow = new Map(); // 影嘅面 → 骨焊件（之後焊做一舊影專用）
  const flatShadow = new Map(); // 框 + 影嘅面 → { f, side, list }
  const shadows = []; // 影專用
  const fresh = []; // 要先編譯 shader 嘅
  let bones = [];
  let skeleton = null;
  if (skin.size) {
    const boneSet = new Set([root]);
    for (const list of skin.values()) for (const { bone } of list) boneSet.add(bone);
    bones = [...boneSet];
    const index = new Map(bones.map((b, i) => [b, i]));
    // 每條骨：GPU 用「而家（相對 root）× 標準姿勢⁻¹」去郁佢啲頂點
    skeleton = new THREE.Skeleton(bones, bones.map((b) => (b === root ? IDENTITY : rel0[idx.get(b)].clone().invert())));
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius = sphere.radius * 1.1 + 0.05;
    for (const list of skin.values()) {
      let geo;
      const multi = new Set(list.map((x) => x.o.material)).size > 1; // 幾隻物料（淨係顏色唔同）→ 顏色焊法
      try {
        geo = mergeGeometries(list.map(({ o, bone }) => {
          const g = prep(o, rel0[idx.get(o)], index.get(bone)); // 標準姿勢（同骨嘅 inverse 一致）
          return multi ? paint(g, o.material.color) : g;
        }));
      } catch {
        geo = null;
      }
      if (!geo) continue;
      const proxy = makeProxy(THREE.SkinnedMesh, geo, list[0].o);
      if (multi) {
        proxy.material = canonMat(list[0].o.material, sigs.get(list[0].o.material));
        for (const { o } of list) batched.add(o.material);
      }
      const ss = shadowSideOf(list[0].o);
      if (ss !== null) {
        if (!skinShadow.has(ss)) skinShadow.set(ss, []);
        skinShadow.get(ss).push(proxy);
      }
      root.add(proxy);
      proxy.updateMatrixWorld(true);
      proxy.bind(skeleton, IDENTITY); // attached：每格自動減返 root 嘅位置
      proxy.boundingSphere = sphere.clone(); // 全部姿勢加埋嘅範圍 → 畫面外先唔畫
      proxy.boundingBox = new THREE.Box3(); // 空：Box3.setFromObject 量大細時當佢唔存在（原本零件照計）
      proxies.push(proxy);
      if (!compiled.has(progKey(proxy))) fresh.push(proxy);
      hidden.push(...list.map((x) => x.o));
    }
  }
  for (const { f, members } of flat.values()) {
    if (members.length < 2) continue;
    let geo;
    const multi = new Set(members.map((o) => o.material)).size > 1;
    try {
      geo = mergeGeometries(members.map((o) => (multi ? paint(prep(o, relTo(o, f)), o.material.color) : prep(o, relTo(o, f)))));
    } catch {
      geo = null;
    }
    if (!geo) continue;
    const proxy = makeProxy(THREE.Mesh, geo, members[0]);
    if (multi) {
      proxy.material = canonMat(members[0].material, sigs.get(members[0].material));
      for (const o of members) batched.add(o.material);
      if (!compiled.has(progKey(proxy))) fresh.push(proxy);
    }
    f.add(proxy);
    proxy.updateMatrixWorld(true);
    proxies.push(proxy);
    hidden.push(...members);
    const ss = shadowSideOf(members[0]);
    if (ss !== null) {
      const sk = `${f.id}|${ss}`;
      if (!flatShadow.has(sk)) flatShadow.set(sk, { f, side: ss, list: [] });
      flatShadow.get(sk).list.push(proxy);
    }
  }
  // ⚡ lag v5：個影：同一副骨／同一個框入面嘅焊件再焊做一舊「淨係畫影」嘅（樣子一樣，影少好多 draw call）
  for (const [side, list] of skinShadow) {
    if (list.length < 2) continue;
    const geo = shadowGeometry(list.map((p) => p.geometry));
    if (!geo) continue;
    const sp = makeShadowProxy(THREE.SkinnedMesh, geo, side);
    root.add(sp);
    sp.updateMatrixWorld(true);
    sp.bind(skeleton, IDENTITY);
    sp.boundingSphere = list[0].boundingSphere.clone();
    sp.boundingBox = new THREE.Box3();
    for (const p of list) p.castShadow = false;
    proxies.push(sp);
    shadows.push(sp);
  }
  for (const { f, side, list } of flatShadow.values()) {
    if (list.length < 2) continue;
    const geo = shadowGeometry(list.map((p) => p.geometry));
    if (!geo) continue;
    const sp = makeShadowProxy(THREE.Mesh, geo, side);
    f.add(sp);
    sp.updateMatrixWorld(true);
    for (const p of list) p.castShadow = false;
    proxies.push(sp);
    shadows.push(sp);
  }
  if (!proxies.length) return;
  // 安全網：全部「唔郁」嘅（連 group）+ 全部骨記低而家個樣
  const still = nodes.filter((o) => !isMover(o));
  const watch = [...still, ...nodes.filter((o) => isMover(o) && !(flag(o) & (VIS | MAT)) && !o.userData.__am && !o.userData.animalName)]; // 郁嘅（骨、框）：淨係准郁
  const nStill = still.length;
  const base = new Float64Array(watch.length * N);
  const refs = [];
  watch.forEach((o, i) => {
    snap(o, base, i);
    refs.push(o.parent, o.material, o.geometry);
  });
  const sphere = box && !box.isEmpty() ? box.getBoundingSphere(new THREE.Sphere()) : null; // 全部姿勢（相對 root）：安全網用嚟判斷「畫唔畫到」
  const mats = [...batched].map((m) => ({ m, sig: sigs.get(m), r: m.color.r, g: m.color.g, b: m.color.b }));
  const rec = { proxies, hidden, watch, nStill, base, refs, masks: null, skeleton, swapped: false, sphere, mats, shadows };
  e.rec = rec;
  live.add(e);
  const swap = () => {
    if (e.rec !== rec) return; // 編譯緊嗰陣拆咗
    for (const p of proxies) p.visible = !p.userData.shadowProxy; // 影專用：平時收埋（畫影嗰陣先開）
    for (const p of shadows) registerShadowProxy(p);
    for (const o of hidden) o.layers.set(HIDE_LAYER);
    rec.masks = watch.map((o) => (o.isLight ? -1 : o.layers.mask)); // 燈嘅 layers 俾 perfCull 用（遠處燈唔計），唔睇
    rec.swapped = true;
  };
  const gfx = mergeGfx();
  if (fresh.length && gfx) {
    for (const p of proxies) p.visible = false;
    const tmp = new THREE.Group();
    for (const p of fresh) {
      const c = p.isSkinnedMesh ? new THREE.SkinnedMesh(p.geometry, p.material) : new THREE.Mesh(p.geometry, p.material);
      c.castShadow = p.castShadow;
      c.receiveShadow = p.receiveShadow;
      if (p.isSkinnedMesh) c.bind(skeleton, IDENTITY);
      tmp.add(c);
    }
    let job;
    try {
      job = gfx.renderer.compileAsync(tmp, gfx.camera, gfx.scene);
    } catch {
      job = Promise.resolve();
    }
    Promise.race([job, new Promise((r) => setTimeout(r, 5000))]).catch(() => {}).then(() => {
      for (const p of fresh) compiled.add(progKey(p));
      swap();
    });
  } else swap();
}

function unmerge(e) {
  const r = e.rec;
  if (!r) return;
  for (const p of r.proxies) {
    p.removeFromParent();
    p.geometry.dispose();
  }
  r.skeleton?.dispose();
  if (r.swapped) for (const o of r.hidden) if (o.layers.mask === 1 << HIDE_LAYER) o.layers.set(0);
  e.rec = null;
  live.delete(e);
}

const _c = new THREE.Vector3();
function outOfView(root, sphere) {
  root.updateWorldMatrix(true, false); // 今格嘅位置（例如 Boss 一下彈返 Hub）
  _c.copy(sphere.center).applyMatrix4(root.matrixWorld);
  const r = sphere.radius * root.matrixWorld.getMaxScaleOnAxis() + 5;
  return boxOutOfView(_c.x - r, _c.y - r, _c.z - r, _c.x + r, _c.y + r, _c.z + r);
}

// 每格畫之前（main.js）：「唔郁」嘅同骨有冇俾人改過？改咗 → 呢格即刻拆返（樣子唔會錯），記低嗰件，遲啲再試
export function verifyMotionMerges() {
  tickStaticBatches(); // ⚡ lag v5
  for (const e of live) {
    const r = e.rec;
    if (!onStage(e.root)) {
      unmerge(e); // 拆走咗：放低（再放返入場景都唔會再焊）
      continue;
    }
    // ⚡ lag v4：今格點都畫唔到（喺可視距離外／好後面，例如喺 Hub 嗰陣生態區入面嘅 Boss）：今格唔使檢查。
    // 之後佢入返畫面嗰格（畫之前）一定會檢查到（比較嘅係焊嗰陣記低嘅樣），所以唔會畫錯
    if (r.sphere && outOfView(e.root, r.sphere)) continue;
    const { watch, nStill, base, refs, masks, mats } = r;
    // ⚡ lag v5：顏色焊法嘅物料俾人改咗（顏色／發光／透明度…）→ 拆返，嗰隻物料之後照普通焊法
    let matChanged = false;
    for (const x of mats) {
      const m = x.m;
      if (m.color.r === x.r && m.color.g === x.g && m.color.b === x.b && matSig(m) === x.sig) continue;
      volatileMats.add(m);
      matChanged = true;
    }
    if (matChanged) {
      unmerge(e);
      queue.add(e); // 唔計 tries：每隻物料最多搞一次
      continue;
    }
    const bad = [];
    for (let i = 0; i < watch.length; i++) {
      const o = watch[i];
      const d = diff(o, base, i, refs);
      // 唔郁嘅：乜都唔准變；骨：淨係准郁（唔准收埋／換樣）
      if ((i < nStill ? d : d & (VIS | MAT)) === 0 && (!masks || masks[i] === -1 || o.layers.mask === masks[i])) continue;
      bad.push(o);
      if (!e.rig) break;
    }
    if (bad.length) {
      unmerge(e);
      const now = performance.now();
      if (e.rig && now - e.lastBad > 30000) e.tries = 0; // 好耐冇事：重新計（例如隔一陣先換皮膚）
      e.lastBad = now;
      for (const o of bad) {
        // 公仔模式：第一次變唔即刻當會郁（可能係換皮膚、換衫），3 秒內再變先當會郁（每格郁嘅一焊好就會再變）
        if (e.rig && !(now - (e.seen.get(o) ?? -1e9) < 3000)) e.seen.set(o, now);
        else e.forced.add(o);
      }
      if (++e.tries <= e.maxTries) queue.add(e);
    }
  }
}

export const motionMergeStats = () => ({ staticBatches: statics.reduce((n, s) => n + (s.batches?.filter((b) => b.mesh.parent).length || 0), 0), live: live.size, queued: queue.size, proxies: [...live].reduce((n, e) => n + e.rec.proxies.length, 0), hidden: [...live].reduce((n, e) => n + e.rec.hidden.length, 0) });

// 測試用（開發 console：game.motionMergeAB(false) → 畫一格 → game.motionMergeAB(true)）：暫時用返原本零件畫，比較樣子係咪一樣
export function motionMergeAB(merged) {
  for (const e of live) {
    const r = e.rec;
    if (!r.swapped) continue;
    for (const p of r.proxies) if (!p.userData.shadowProxy) p.visible = merged;
    for (const o of r.hidden) o.layers.set(merged ? HIDE_LAYER : 0);
  }
  // ⚡ lag v5：唔郁嘅顏色焊件都一齊比較（statics 喺下面先定義，呢個 function 係之後先叫）
  for (const s of statics) {
    for (const b of s.batches || []) {
      if (!b.mesh.parent) continue;
      b.mesh.visible = merged;
      for (const o of b.members) o.visible = !merged;
    }
  }
}

// ---- ⚡ lag v5：唔郁嘅焊埋 mesh（world.js bakeStatic 出嚟，每隻物料一舊）再用「顏色焊法」焊 ----
// 例如 Christmas Square 140 幾隻物料 = 140 幾個 draw call；好多淨係顏色唔同 → 焊做幾舊。
// 先睇住 OBSERVE 秒：期間物料冇俾人改過先焊（有啲物料會一閃一閃）；焊咗之後照睇住，一改就即刻拆返（原本嗰啲照喺度，淨係收埋）
const OBSERVE = 8;
const statics = []; // { meshes, t, snap: Map(物料 → sig+顏色), batches: [{ mesh, members, mats }] }
const colorSnap = (m) => `${m.color.r},${m.color.g},${m.color.b}|${matSig(m)}`;
export function queueStaticBatch(meshes) {
  const list = meshes.filter((o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.material && !Array.isArray(o.material));
  if (list.length < 2) return;
  const snap = new Map();
  for (const o of list) if (!snap.has(o.material)) snap.set(o.material, colorSnap(o.material));
  statics.push({ meshes: list, t: performance.now(), snap, batches: null });
}
// ⚡ lag v6：唔好將隔好遠嘅嘢焊埋一舊（成舊會一齊畫，畫面外都要計晒啲頂點，三角形會多咗）
// → 每組再按位置分堆：加入一堆之後個包圍球唔可以大過堆入面最大嗰件嘅 1.1 倍（+2 米），而且大細要差唔多、中心要近（細過一半唔入堆：細嘢離遠本身會唔畫；低畫質 110 米外嘅嘢都係逐件唔畫）
function clusterGroups(groups) {
  const out = [];
  for (const { uber, members } of groups.values()) {
    if (members.length < 2) continue;
    const items = members.map((o) => {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      return { o, s: o.geometry.boundingSphere };
    });
    items.sort((a, b) => b.s.radius - a.s.radius); // 大嘅先做堆心
    const clusters = [];
    for (const it of items) {
      let best = null;
      for (const c of clusters) {
        const d = c.s.center.distanceTo(it.s.center);
        const r = Math.max(c.s.radius, (d + c.s.radius + it.s.radius) / 2);
        if (it.s.radius >= c.maxR * 0.5 && d <= Math.max(4, c.maxR * 0.3) && r <= c.maxR * 1.1 + 2 && (!best || r < best.r)) best = { c, r, d };
      }
      if (best) {
        const { c, r, d } = best;
        if (r > c.s.radius && d > 1e-6) c.s.center.lerp(it.s.center, (r - c.s.radius) / d);
        c.s.radius = r;
        c.members.push(it.o);
      } else clusters.push({ s: it.s.clone(), maxR: it.s.radius, members: [it.o] });
    }
    for (const c of clusters) if (c.members.length > 1) out.push({ uber, members: c.members });
  }
  return out;
}
function buildStatic(s) {
  const groups = new Map();
  for (const o of s.meshes) {
    const m = o.material;
    if (!o.visible || o.layers.mask !== 1 || !orderFree(m) || o.onBeforeRender !== PROTO_OBR) continue;
    if (!o.matrix.equals(IDENTITY) || !o.parent) continue; // bakeStatic 嘅都係喺原點
    const uber = !m.transparent && uberable(m, o.geometry); // ⚡ lag v6：唔透明嘅 Standard 物料用物料表焊法
    if (!uber && !batchable(m, o.geometry)) continue;
    const k = `${uber ? uberSig(m) : matSig(m)}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}|${!!o.userData.noSnow}|${o.parent.id}|${attrSig(o.geometry)}`;
    if (!groups.has(k)) groups.set(k, { uber, members: [] });
    groups.get(k).members.push(o);
  }
  s.batches = [];
  for (const { uber, members } of clusterGroups(groups)) {
    if (members.length < 2) continue;
    let geo;
    try {
      geo = mergeGeometries(members.map((o) => (uber ? paintUber(prep(o, IDENTITY), o.material) : paint(prep(o, IDENTITY), o.material.color))));
    } catch {
      geo = null;
    }
    if (!geo) continue;
    const o0 = members[0];
    const mesh = new THREE.Mesh(geo, uber ? uberMat(o0.material, uberSig(o0.material)) : canonMat(o0.material, matSig(o0.material)));
    mesh.castShadow = o0.castShadow;
    mesh.receiveShadow = o0.receiveShadow;
    mesh.renderOrder = o0.renderOrder;
    mesh.userData.noSnow = true;
    mesh.userData.mmProxy = true;
    mesh.matrixAutoUpdate = false;
    o0.parent.add(mesh);
    mesh.updateMatrixWorld(true);
    for (const o of members) o.visible = false;
    s.batches.push({ mesh, members, mats: [...new Set(members.map((o) => o.material))].map((m) => ({ m, snap: colorSnap(m) })), refs: members.map((o) => o.material) });
  }
}
function revertStatic(b) {
  b.mesh.removeFromParent();
  b.mesh.geometry.dispose();
  for (const o of b.members) o.visible = true;
}
let staticI = 0;
let sweepN = 0;
const onScene = (o) => {
  while (o.parent) o = o.parent;
  return !!o.isScene;
};
export function tickStaticBatches() {
  if (!statics.length) return;
  const now = performance.now();
  // ⚡ lag v6：成組已經唔喺場景（例如 Witch Tower 換層拆咗）→ 唔再記住（費事漏記憶體）
  if (++sweepN % 600 === 0) {
    for (let i = statics.length - 1; i >= 0; i--) if (!statics[i].meshes.some(onScene)) statics.splice(i, 1);
  }
  let built = false;
  for (const s of statics) {
    if (!s.batches) {
      // 睇住期：有改過嘅物料記低（之後唔用顏色焊法）
      for (const [m, v] of s.snap) if (colorSnap(m) !== v) volatileMats.add(m);
      if (!built && now - s.t > OBSERVE * 1000) {
        buildStatic(s); // 每格最多焊一組（費事一下卡）
        built = true;
      }
      continue;
    }
    // 焊咗：每格輪住檢查一部分（物料／mesh 換咗物料／俾人收埋咗）
    const bs = s.batches;
    for (let n = 0; n < Math.min(bs.length, 24); n++) {
      const b = bs[(staticI + n) % bs.length];
      if (!b.mesh.parent) continue;
      let bad = false;
      for (const x of b.mats) if (colorSnap(x.m) !== x.snap) { volatileMats.add(x.m); bad = true; }
      for (let i = 0; i < b.members.length && !bad; i++) if (b.members[i].material !== b.refs[i] || b.members[i].parent !== b.mesh.parent) bad = true;
      if (bad) revertStatic(b);
    }
  }
  staticI += 24;
}
export const staticsDebug = () => statics; // 測試用（lag v6）
