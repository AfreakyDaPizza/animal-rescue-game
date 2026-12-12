// ⚡ lag v6（Issue #39「make MOBILE NOT TO LAGGY」）：「物料表」焊法
// 顏色焊法（lag v5）只可以將「淨係顏色唔同」嘅物料焊埋；但好多物料連 roughness／metalness／發光都唔同
// （Christmas Hall 69 隻物料有 18 種 roughness、18 種發光色；一隻動物十幾隻物料）。
// MeshStandardMaterial 呢幾樣都係「每隻物料一個數」→ 寫落每個頂點（color、aRM = roughness + metalness、aEm = emissive × emissiveIntensity），
// 共用物料嘅 shader 讀頂點個數代替 uniform：同一件嘢每個頂點個數都一樣，畫出嚟同原本一樣，但幾十隻物料變一個 draw call。
// 用：motionMerge.js（裝飾、bakeStatic 再焊）、animalMerge.js（動物／寵物）。
// 變異皮膚（fireAura.js skinMaterial）會喺呢隻物料上面再加自己嘅 shader（佢會先行我哋嘅 onBeforeCompile），照用得。
import * as THREE from 'three';

const SKIP = new Set(['uuid', 'name', 'color', 'userData', 'version', 'id', 'type', 'roughness', 'metalness', 'emissive', 'emissiveIntensity']);
const PROTO_OBC = THREE.Material.prototype.onBeforeCompile;

// 物料「除咗顏色、roughness、metalness、發光」嘅全部設定（一樣先可以焊埋）；'U|' 開頭
export function uberSig(m) {
  let s = `U|${m.type}|${m.alphaTest}`;
  for (const k in m) {
    if (SKIP.has(k) || k.charCodeAt(0) === 95) continue;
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
export const isUberSig = (sig) => typeof sig === 'string' && sig.charCodeAt(0) === 85 && sig.charCodeAt(1) === 124;

// 呢隻物料 + geometry 用唔用得物料表焊法（唔透明、普通 Standard、冇自己改 shader、冇 userData）
export const uberOk = (m, g) =>
  !!m && m.type === 'MeshStandardMaterial' && !m.transparent && !m.vertexColors && !g.attributes.color && !g.attributes.aRM && Object.keys(m.userData).length === 0 && m.onBeforeCompile === PROTO_OBC && !m.isShaderMaterial;

// 每隻物料嘅數（安全網用：變咗即刻拆返）
export const uberVals = (m) => `${m.color.r},${m.color.g},${m.color.b}|${m.roughness}|${m.metalness}|${m.emissive.r},${m.emissive.g},${m.emissive.b}|${m.emissiveIntensity}`;

const FRAG_R = THREE.ShaderChunk.roughnessmap_fragment.replace('roughnessFactor = roughness;', 'roughnessFactor = vRM.x;');
const FRAG_M = THREE.ShaderChunk.metalnessmap_fragment.replace('metalnessFactor = metalness;', 'metalnessFactor = vRM.y;');
function inject(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 aRM;\nattribute vec3 aEm;\nvarying vec2 vRM;\nvarying vec3 vEm;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM;\nvEm = aEm;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vRM;\nvarying vec3 vEm;')
    .replace('#include <roughnessmap_fragment>', FRAG_R)
    .replace('#include <metalnessmap_fragment>', FRAG_M)
    .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEm;');
}
const cache = new Map(); // uberSig → 共用物料
export function uberMat(m, sig = uberSig(m)) {
  let c = cache.get(sig);
  if (!c) {
    c = m.clone();
    c.color.setRGB(1, 1, 1);
    c.vertexColors = true;
    c.roughness = 1;
    c.metalness = 0;
    c.emissive.setRGB(0, 0, 0);
    c.emissiveIntensity = 1;
    c.name = 'mm-uber';
    c.onBeforeCompile = inject;
    c.customProgramCacheKey = () => 'mmUber';
    cache.set(sig, c);
  }
  return c;
}

// geometry 加顏色（線性，同 material.color 一樣）
export function paintColor(g, color) {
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
// geometry 加顏色 + roughness／metalness／發光
export function paintUber(g, m) {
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
  return paintColor(g, m.color);
}
