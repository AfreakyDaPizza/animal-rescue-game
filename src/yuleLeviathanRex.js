// 🐲 ULTIMATE FUSION 寵物（Issue #38 小朋友 2026-12-10：「FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH
//   TO MAKE THE ULTIMATE INSANE BEST PET」）—— 名喺 src/data/fusion.js 嘅 ULTIMATE_PET（暫時叫 Yule Leviathan Rex）
// 第二版（小朋友 2026-12-11：舊版「looks so ugly」）：跟小朋友張 Abyssal Icejaw 圖重做 —— 一條浮喺半空嘅「水晶冰龍」：
//   🐉 Abyssal Icejaw：好大嘅多切面冰晶龍頭、張大口兩排冰牙、發光藍眼 + 鼻側發光符文、向後掃嘅冰晶刺、
//      一節節盔甲身（白色霜甲環 + 青／紫發光間條 + 半透明冰晶背甲）、S 形彎彎尾、尾尖一把冰晶刀鰭
//   ❄️ Glaciernorath：兩隻好大嘅彎月冰角（尖向前彎）、兩邊膊頭疊三層嘅霜甲 + 冰刺、兩隻冰爪手
//   🦣 Grand Yule Mammoth：下巴兩邊一對象牙（金環 + 金尖）、角上金花紋環、頭頂浮住一個金色光環（金／冰藍波波 + 金星）
//   + 🌌 極光絲帶、身邊慢慢轉嘅冰碎、光粒、地上冰光環
// 唔要：聖誕樹、鞍、彩燈（舊版太亂）
// 動畫：浮喺度上落、呼吸、頸／頭擺、口開合、身同尾 S 形波浪、尾鰭擺、手爪慢慢划、間條／眼一閃一閃、光環同冰碎轉；
//   每 12 秒（ROAR_EVERY）抬頭張大口吼一聲（同 Glaciernorath 共用吼聲），userData.roarNow() 即刻吼（Fusion 出場動畫用）
// 面向 -z。回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 物料唔用貼圖；多切面嘅形狀用 ConvexGeometry（凸殼）砌，flatShading 睇落似一塊塊冰晶

import * as THREE from 'three';
import { specialK } from './petAnim.js'; // 🐾 Issue #39：簽名動作
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { pivot } from './modelKit.js';
import { ULTIMATE_PET } from './data/fusion.js';
import { roarNow, ROAR_EVERY } from './tundraPets.js'; // 吼聲同 Glaciernorath 共用（main.js 睇近唔近先出聲）

const PI = Math.PI;
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 7.3) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const std = (o) => new THREE.MeshStandardMaterial(o);
const glowMat = (color, k = 1.2, extra = {}) => std({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });

// 形狀 cache（全部寵物共用）
const geos = new Map();
const geo = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};
function mesh(parent, g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
// 凸殼（多切面冰晶）：pts = [[x, y, z], ...]；mirror = x ≠ 0 嘅點自動加返左邊
function hull(parent, pts, m, { mirror = true, x = 0, y = 0, z = 0 } = {}) {
  const key = 'h' + JSON.stringify(pts) + mirror;
  const g = geo(key, () => {
    const all = [];
    for (const [a, b, c] of pts) {
      all.push(new THREE.Vector3(a, b, c));
      if (mirror && a !== 0) all.push(new THREE.Vector3(-a, b, c));
    }
    return new ConvexGeometry(all);
  });
  return mesh(parent, g, m, x, y, z);
}
// 一圈多邊形（俾 hull 用）：喺 z 位置，n 個點，半徑 rx／ry，中心 cy
function ring(z, rx, ry, cy = 0, n = 8, rot = PI / 8) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * PI * 2;
    out.push([+(Math.cos(a) * rx).toFixed(3), +(cy + Math.sin(a) * ry).toFixed(3), z]);
  }
  return out;
}
// 多切面圓頂（膊頭霜甲）：底闊 w × d，高 h
function dome(w, h, d, n = 8) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + PI / n;
    pts.push([+(Math.cos(a) * w).toFixed(3), 0, +(Math.sin(a) * d).toFixed(3)]);
    pts.push([+(Math.cos(a + PI / n) * w * 0.72).toFixed(3), +(h * 0.68).toFixed(3), +(Math.sin(a + PI / n) * d * 0.72).toFixed(3)]);
  }
  pts.push([0, h, 0]);
  return pts;
}
// 打橫一圈（喺 y 高度，xz 平面）：手臂用
const ringY = (y, rx, rz, n = 6) => ring(0, rx, rz, 0, n, 0).map(([a, b]) => [a, y, b]);
// 冰晶（六角柱 + 尖頂）：喺 pivot 度沿 +y 企起，rx／rz 斜
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0, ry = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, ry, rz);
  const b = mesh(p, geo('cr', () => new THREE.CylinderGeometry(0.62, 1, 1, 6)), m, 0, len / 2, 0);
  b.scale.set(r, len, r);
  const t = mesh(p, geo('ct', () => new THREE.ConeGeometry(0.62, 1, 6)), m, 0, len + r * 0.9, 0);
  t.scale.set(r, r * 1.8, r);
  return p;
}
// 尖牙（四邊錐，向 +y）
function fang(parent, r, h, m, x, y, z, down = false) {
  const o = mesh(parent, geo(`f${r}|${h}`, () => new THREE.ConeGeometry(r, h, 4)), m, x, y, z);
  o.rotation.set(down ? PI : 0, PI / 4, 0);
  return o;
}
// 由粗變幼嘅管（角、象牙）；radial 少 = 多切面
function taper(p, pts, r0, r1, m, seg = 20, radial = 6, pow = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position;
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, P);
    const r = r0 + (r1 - r0) * Math.pow(i / seg, pow);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const o = mesh(p, g, m);
  o.userData.curve = curve;
  return o;
}
// 套喺管上面嘅環（跟住條線嘅方向）
const _up = new THREE.Vector3(0, 0, 1);
function bandOn(parent, curve, u, r, t, m, seg = 8) {
  const P = curve.getPointAt(u);
  const T = curve.getTangentAt(u);
  const o = mesh(parent, geo(`bd${r}|${t}|${seg}`, () => new THREE.TorusGeometry(r, t, 4, seg)), m, P.x, P.y, P.z);
  o.quaternion.setFromUnitVectors(_up, T);
  return o;
}

// 光粒紋理
let _dot;
function dotTex() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}
// 粒子：place(i, t) 回傳 [x, y, z]
function particles(parent, n, { color, size, opacity = 0.95, place }) {
  const pos = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  parent.add(pts);
  const f = (t) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z] = place(i, t);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    g.attributes.position.needsUpdate = true;
  };
  f.mat = mat;
  return f;
}
// 🌌 極光絲帶（圓柱帶，波浪上落；綠 → 青 → 紫，會流動）
function auroraRibbon(parent, R, h, tilt, phase) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPh: { value: phase } },
    vertexShader: `uniform float uTime; uniform float uPh; varying vec2 vUv;
      void main(){ vUv = uv; vec3 p = position; float a = uv.x * 6.2832;
        p.y += sin(a * 3.0 + uTime * 1.3 + uPh) * 0.55 + sin(a * 5.0 - uTime * 0.9) * 0.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uPh; varying vec2 vUv;
      void main(){
        float edge = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float curtain = 0.55 + 0.45 * sin(vUv.x * 50.0 + uTime * 2.0 + uPh);
        float gap = smoothstep(0.1, 0.45, 0.5 + 0.5 * sin(vUv.x * 6.2832 * 2.0 + uTime * 0.4 + uPh));
        float wave = 0.5 + 0.5 * sin(vUv.x * 12.566 - uTime * 0.8 + uPh);
        vec3 col = mix(vec3(0.15, 1.6, 0.75), vec3(0.2, 0.9, 1.8), wave);
        col = mix(col, vec3(1.1, 0.35, 1.7), smoothstep(0.55, 1.0, vUv.y) * 0.8);
        gl_FragColor = vec4(col, edge * curtain * gap * 0.5);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const p = pivot(parent);
  p.rotation.set(tilt, 0, tilt * 0.6);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 72, 1, true), mat);
  o.userData.keep = true;
  o.renderOrder = 2;
  p.add(o);
  return { p, mat };
}
// 會郁嘅轉軸（bake 唔會焊落上一層）
function ap(parent, x = 0, y = 0, z = 0) {
  const p = pivot(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
// 唔郁嘅 mesh 按物料焊做一件（手機輕啲）；ShaderMaterial／Points／userData.keep 唔焊
function bake(node) {
  const found = [];
  const walk = (o, m) => {
    for (const c of [...o.children]) {
      if (c.userData.anim) continue;
      c.updateMatrix();
      const cm = m.clone().multiply(c.matrix);
      if (c.isMesh) {
        if (!c.userData.keep && !c.children.length && !Array.isArray(c.material) && !c.material.isShaderMaterial) found.push([c, cm]);
      } else if (!c.isPoints) walk(c, cm);
    }
  };
  walk(node, new THREE.Matrix4());
  if (found.length < 2) return;
  const buckets = new Map();
  for (const [c, m] of found) {
    if (!buckets.has(c.material.uuid)) buckets.set(c.material.uuid, { material: c.material, list: [] });
    const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    g.applyMatrix4(m);
    buckets.get(c.material.uuid).list.push(g);
    c.removeFromParent();
  }
  for (const { material: mat, list } of buckets.values()) {
    const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
    o.castShadow = true;
    o.receiveShadow = true;
    node.add(o);
  }
  // 焊完之後剩低嘅空 Group 收走
  const prune = (o) => {
    for (const c of [...o.children]) {
      if (c.userData.anim || c.isMesh || c.isPoints) continue;
      prune(c);
      if (!c.children.length) c.removeFromParent();
    }
  };
  prune(node);
}
function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}

let yuleCount = 0;
export function buildYuleLeviathanRexModel() {
  const g = new THREE.Group();
  const S = 1.45; // 成隻放大（最勁嘅寵物，同舊版一樣大）
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = ap(big);

  // ---- 物料（每隻自己一份：會閃）----
  const core = std({ color: 0x3f8ad6, emissive: 0x124a9a, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.35, flatShading: true }); // 深藍冰甲
  const coreDark = std({ color: 0x24589e, emissive: 0x0c2c66, emissiveIntensity: 0.4, roughness: 0.25, metalness: 0.35, flatShading: true });
  const crys = std({ color: 0xc8eeff, emissive: 0x4ab4ff, emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.86, flatShading: true }); // 半透明冰晶
  const frost = std({ color: 0xd8ecfa, emissive: 0x7cc4ff, emissiveIntensity: 0.08, roughness: 0.22, metalness: 0.15, flatShading: true }); // 白色霜甲
  const seamC = glowMat(0x45f3ff, 2.2); // 青色發光間條
  const seamV = glowMat(0xa46bff, 2.0); // 紫色發光間條
  const eyeM = glowMat(0x2ad8ff, 3.0);
  const mouthGlow = glowMat(0x2b9dff, 1.8);
  const toothM = std({ color: 0xf6fcff, emissive: 0xa8dcff, emissiveIntensity: 0.35, roughness: 0.12, flatShading: true });
  const gold = std({ color: 0xffc93c, emissive: 0x8a5600, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.22, flatShading: true }); // 🦣 Yule 金
  const goldGlow = glowMat(0xffd54f, 1.8, { metalness: 0.5 });
  const ivory = std({ color: 0xfff1d0, emissive: 0x6a5020, emissiveIntensity: 0.1, roughness: 0.32 });
  const baubleBlue = glowMat(0x6fd8ff, 1.3, { metalness: 0.4 });

  // ================= 身（胸口）=================
  const CY = 3.7;
  const chest = ap(root, 0, CY, 0); // 呼吸
  hull(chest, [...ring(-1.4, 1.15, 1.2, 0.15), ...ring(-0.2, 1.35, 1.35, 0), ...ring(1.25, 0.98, 0.98, -0.05)], core, { mirror: false });
  // 肚底白霜甲（一塊塊疊住）
  for (let i = 0; i < 4; i++) {
    const z = -1.1 + i * 0.66;
    const w = 0.9 - i * 0.08;
    hull(chest, [[w, -1.0, z - 0.4], [w * 0.8, -1.38 + i * 0.05, z], [w * 0.5, -1.25, z + 0.42], [0, -1.5 + i * 0.06, z + 0.1], [0, -1.05, z - 0.45]], frost);
  }
  // 背脊：半透明冰晶背甲 + 冰晶刺
  for (let i = 0; i < 4; i++) {
    const z = -1.2 + i * 0.75;
    hull(chest, [[0.75, 1.0, z - 0.3], [0.45, 1.35, z + 0.4], [0, 1.55, z + 0.2], [0, 1.25, z - 0.45], [0.5, 0.95, z + 0.6]], crys);
    crystal(chest, 0, 1.3, z + 0.1, 0.16 - i * 0.015, 0.9 - i * 0.12, crys, 0.75);
  }
  // 胸口發光符文縫（青色 V 字）
  for (const k of [-1, 1]) {
    const s = pivot(chest, k * 0.55, -0.2, -1.42);
    s.rotation.set(0.1, -k * 0.35, k * 0.55);
    hull(s, [[0.05, 0.55, 0], [0.05, -0.55, 0], [0.05, 0.5, 0.06], [0.05, -0.5, 0.06]], seamC);
  }
  hull(chest, [[0.07, 0.05, -1.5], [0.12, -0.25, -1.47], [0, 0.25, -1.48], [0, -0.45, -1.45]], seamV); // 胸口中間菱形

  // ---- ❄️ Glaciernorath 霜甲膊頭（三層疊住 + 冰刺）----
  for (const k of [-1, 1]) {
    const sh = pivot(chest, k * 1.3, 0.5, -0.6);
    sh.rotation.z = -k * 0.55;
    for (let i = 0; i < 3; i++) {
      const lay = pivot(sh, k * i * 0.28, -i * 0.42, 0.05 * i);
      lay.rotation.z = -k * i * 0.28;
      const s = 1 - i * 0.14;
      hull(lay, [...dome(0.7 * s, 0.36 * s, 0.85 * s, 6), [0, 0.42 * s, 1.5 * s], [0, 0.1, 1.35 * s]], i === 0 ? frost : i === 1 ? crys : coreDark, { mirror: false });
    }
    crystal(sh, k * 0.05, 0.4, -0.35, 0.18, 1.1, crys, 0.6, -k * 0.2);
    crystal(sh, k * 0.25, 0.3, 0.25, 0.14, 0.85, crys, 0.95, -k * 0.35);
    crystal(sh, k * 0.45, 0.05, -0.6, 0.1, 0.55, crys, -0.2, -k * 0.6);
  }

  // ---- 冰爪手（浮喺胸前，慢慢划）----
  const arms = [];
  for (const k of [-1, 1]) {
    const sh = ap(chest, k * 1.15, -0.45, -0.85);
    sh.rotation.set(-0.45, 0, -k * 0.12);
    hull(sh, [...ringY(0.15, 0.52, 0.52), ...ringY(-1.35, 0.36, 0.36)], core, { mirror: false });
    hull(sh, dome(0.6, 0.35, 0.6).map(([a, b, c]) => [a, b + 0.05, c]), frost, { mirror: false }); // 手臂頂霜甲
    const el = ap(sh, 0, -1.25, 0);
    el.rotation.x = -0.9;
    hull(el, [...ringY(0.1, 0.38, 0.38), ...ringY(-1.25, 0.28, 0.28)], core, { mirror: false });
    // 前臂霜甲護腕 + 金邊（Yule）
    hull(el, [[0.36, -0.15, -0.36], [0.36, -0.85, -0.3], [0, -0.1, -0.5], [0, -0.9, -0.42], [0.3, -0.5, 0.2]], frost);
    mesh(el, geo('wb', () => new THREE.TorusGeometry(0.3, 0.06, 4, 8)), gold, 0, -1.0, 0).rotation.x = PI / 2;
    crystal(el, 0, -0.35, 0.25, 0.08, 0.6, crys, 2.3);
    // 手 + 三隻冰爪
    const hand = pivot(el, 0, -1.3, 0);
    hand.scale.setScalar(1.35);
    hull(hand, [[0.3, 0.1, 0.15], [0.32, -0.2, -0.3], [0, 0.18, 0.2], [0, -0.3, -0.35], [0.22, 0.12, -0.25]], coreDark);
    for (let j = -1; j <= 1; j++) {
      const c = crystal(hand, j * 0.2, -0.15, -0.25, 0.08, 0.38, crys, -2.0 + Math.abs(j) * 0.1, j * 0.25);
      void c;
    }
    arms.push([sh, el, k]);
  }

  // ================= 頸 + 頭 =================
  const neck = [];
  let np = chest;
  for (let i = 0; i < 3; i++) {
    const q = ap(np, 0, i ? 0 : 0.55, i ? -0.55 : -1.15);
    q.rotation.x = 0.4;
    const r = 0.88 - i * 0.08;
    hull(q, [...ring(0.05, r, r * 0.95), ...ring(-0.65, r * 0.92, r * 0.9)], core, { mirror: false });
    mesh(q, geo(`nr${i}`, () => new THREE.TorusGeometry(r * 1.02, 0.07, 4, 8)), frost, 0, 0, -0.1).rotation.z = PI / 8;
    mesh(q, geo(`ns${i}`, () => new THREE.TorusGeometry(r * 1.06, 0.03, 4, 8)), i % 2 ? seamV : seamC, 0, 0, -0.2).rotation.z = PI / 8;
    hull(q, [[0.4, r * 0.85, 0.1], [0, r * 1.25, 0.25], [0, r * 1.05, -0.5], [0.3, r * 0.8, -0.45]], crys);
    neck.push(q);
    np = q;
  }
  const headWrap = ap(np, 0, 0.05, -0.55);
  headWrap.rotation.x = -1.04; // 頸斜上 → 個頭擺返平（微微向下望）
  const head = ap(headWrap);
  head.scale.setScalar(1.7);

  // 頭殼（上顎）：後面高、眉骨闊、鼻樑向前收尖
  hull(head, [
    [0.62, 0.62, 0.4], [0.7, -0.15, 0.45], [0, 0.85, 0.35], [0, -0.15, 0.55],
    [0.84, 0.55, -0.45], [0.88, 0.05, -0.3], [0, 0.88, -0.5],
    [0.52, 0.34, -1.2], [0, 0.5, -1.15], [0.6, -0.12, -0.95],
    [0.24, 0.14, -1.85], [0, 0.22, -1.92], [0.26, -0.12, -1.9], [0, -0.12, -1.98],
  ], core);
  // 額頭／鼻樑白霜甲（凸出嚟）+ 中間冰晶脊
  hull(head, [[0.5, 0.82, 0.32], [0.58, 0.72, -0.45], [0, 1.06, 0.25], [0, 0.96, -0.62], [0.3, 0.7, -0.88]], crys);
  hull(head, [[0.3, 0.46, -0.92], [0.2, 0.3, -1.62], [0, 0.6, -0.95], [0, 0.4, -1.68], [0.12, 0.2, -1.94]], frost);
  for (let i = 0; i < 3; i++) crystal(head, 0, 0.94 - i * 0.17, -0.6 - i * 0.38, 0.1 - i * 0.015, 0.3, crys, 1.25);
  for (const k of [-1, 1]) {
    // 眉骨（又厚又尖，向外向後 → 好有威嚴）
    hull(head, [[k * 0.5, 0.78, -0.45], [k * 0.92, 0.62, -0.32], [k * 0.94, 0.48, -0.98], [k * 0.6, 0.6, -1.08], [k * 0.86, 0.82, -0.05], [k * 0.74, 0.44, -0.7], [k * 1.05, 0.72, 0.2]], crys, { mirror: false });
    crystal(head, k * 0.9, 0.66, -0.4, 0.1, 0.75, crys, 1.75, -k * 0.35); // 眉角向後掃嘅冰刺
    // 面頰霜甲
    hull(head, [[k * 0.88, 0.1, -0.25], [k * 0.8, -0.1, -0.85], [k * 0.7, 0.2, 0.35], [k * 0.6, -0.12, 0.3], [k * 0.66, 0.15, -1.0]], frost, { mirror: false });
    // 發光眼（斜斜菱形）
    hull(head, [[k * 0.8, 0.5, -0.5], [k * 0.84, 0.22, -0.55], [k * 0.78, 0.3, -1.0], [k * 0.7, 0.45, -0.95], [k * 0.7, 0.3, -0.6]], coreDark, { mirror: false }); // 眼窩
    const e = mesh(head, geo('eye', () => new THREE.OctahedronGeometry(1, 0)), eyeM, k * 0.84, 0.37, -0.74);
    e.scale.set(0.06, 0.1, 0.3);
    e.rotation.set(0.38, k * 0.22, 0);
    // 鼻側發光符文（三粒，越前越細）
    for (let i = 0; i < 3; i++) {
      const r = mesh(head, geo('rune', () => new THREE.CylinderGeometry(1, 1, 1, 6)), seamC, k * (0.6 - i * 0.09), 0.1 - i * 0.02, -1.1 - i * 0.26);
      r.scale.set(0.055 - i * 0.01, 0.04, 0.055 - i * 0.01);
      r.rotation.z = k * (PI / 2 - 0.15);
    }
    for (let i = 0; i < 3; i++) crystal(head, k * (0.4 - i * 0.07), 0.44 - i * 0.1, -0.95 - i * 0.3, 0.06, 0.24 - i * 0.04, crys, 1.0, -k * 0.35); // 鼻樑兩邊細冰刺
    // 鼻孔
    const n = mesh(head, geo('nos', () => new THREE.OctahedronGeometry(1, 0)), seamC, k * 0.15, 0.2, -1.9);
    n.scale.set(0.06, 0.035, 0.08);
  }
  // 上排牙（向下）
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const bigT = i === 1 || i === 4;
    fang(head, bigT ? 0.09 : 0.06, bigT ? 0.55 : 0.3, toothM, k * (0.56 - i * 0.045), -0.12 - (bigT ? 0.24 : 0.13), -0.6 - i * 0.24, true);
  }
  hull(head, [[0.5, -0.11, -0.4], [0.3, -0.11, -1.75], [0, -0.03, -0.3], [0, -0.03, -1.85], [0.2, -0.13, -1.1]], mouthGlow); // 上顎入面發光

  // 下顎（會開合）
  const jaw = ap(head, 0, -0.14, 0.2);
  hull(jaw, [
    [0.6, -0.02, 0], [0.56, -0.5, -0.05], [0, -0.58, 0.05],
    [0.5, -0.02, -1.4], [0.38, -0.42, -1.35], [0, -0.55, -1.2],
    [0.3, 0.0, -2.0], [0.22, -0.28, -1.98], [0, -0.32, -2.02], [0, 0.0, -2.05],
  ], core);
  hull(jaw, [[0.44, -0.46, -0.3], [0.32, -0.4, -1.45], [0, -0.66, -0.2], [0, -0.6, -1.5], [0.15, -0.32, -1.95]], frost); // 下巴霜甲
  hull(jaw, [[0.42, 0.0, -0.1], [0.24, 0.0, -1.85], [0, -0.1, -0.15], [0, -0.1, -1.9]], mouthGlow); // 舌／口入面發光
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const bigT = i === 0 || i === 4;
    fang(jaw, bigT ? 0.08 : 0.055, bigT ? 0.45 : 0.27, toothM, k * (0.48 - i * 0.04), bigT ? 0.2 : 0.11, -0.45 - i * 0.27);
  }
  crystal(jaw, 0, -0.45, -1.85, 0.09, 0.4, crys, -2.4); // 下巴冰晶鬚
  for (const k of [-1, 1]) crystal(jaw, k * 0.5, -0.35, -0.2, 0.08, 0.5, crys, -2.1, k * 0.5); // 下巴兩邊冰刺

  // 向後掃嘅冰晶刺（頭後面一排，似鬃毛）
  const mane = [];
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) mane.push(crystal(head, k * (0.22 + i * 0.18), 0.6 - i * 0.12, 0.15 + i * 0.05, 0.12 - i * 0.015, 1.05 - i * 0.2, crys, 1.15 + i * 0.1, -k * (0.25 + i * 0.3)));
    // 腮扇（兩邊冰晶扇）
    const fan = pivot(head, k * 0.66, 0.0, 0.1);
    for (let i = 0; i < 3; i++) crystal(fan, 0, 0, 0, 0.07, 0.62 - i * 0.12, crys, 1.4 + i * 0.22, -k * (1.0 + i * 0.25));
  }
  mane.push(crystal(head, 0, 0.75, 0.25, 0.13, 1.1, crys, 1.05));

  // ❄️ Glaciernorath 彎月大冰角（尖向前彎）+ 🦣 金花紋環
  for (const k of [-1, 1]) {
    const hp = pivot(head, k * 0.5, 0.62, 0.05);
    const horn = taper(hp, [[0, 0, 0], [k * 0.4, 0.3, 0.55], [k * 0.72, 0.85, 0.95], [k * 0.8, 1.45, 0.85], [k * 0.66, 1.85, 0.35], [k * 0.5, 1.95, -0.1]], 0.27, 0.015, crys, 26, 6, 0.8);
    const c = horn.userData.curve;
    for (const u of [0.1, 0.28, 0.46]) bandOn(hp, c, u, 0.27 * (1 - u * 0.8) + 0.025, 0.035, gold, 8);
    // 角內側一條發光縫
    taper(hp, [[k * 0.05, 0.03, -0.1], [k * 0.4, 0.3, 0.4], [k * 0.66, 0.85, 0.78], [k * 0.72, 1.42, 0.68]], 0.05, 0.01, seamC, 16, 4);
    // 角腳細角
    crystal(hp, k * 0.1, -0.05, 0.2, 0.09, 0.6, crys, 1.4, -k * 0.9);
  }

  // 🦣 Yule 象牙（下巴兩邊向下再向前上彎，金環 + 金尖）
  for (const k of [-1, 1]) {
    const tp = pivot(head, k * 0.8, -0.22, -0.45);
    const tusk = taper(tp, [[0, 0, 0], [k * 0.22, -0.4, -0.15], [k * 0.42, -0.75, -0.55], [k * 0.5, -0.78, -1.05], [k * 0.42, -0.5, -1.4], [k * 0.32, -0.22, -1.45]], 0.18, 0.035, ivory, 24, 8);
    const c = tusk.userData.curve;
    bandOn(tp, c, 0.08, 0.16, 0.04, gold, 10);
    bandOn(tp, c, 0.5, 0.11, 0.03, goldGlow, 10);
    const P = c.getPointAt(1);
    const cap = mesh(tp, geo('tc', () => new THREE.OctahedronGeometry(0.07, 0)), goldGlow, P.x, P.y, P.z);
    void cap;
  }

  // 🌬️ 冰霧呼吸（口前面）
  let breath = 0;
  const mist = particles(head, 34, {
    color: 0xbfe9ff, size: 0.5, opacity: 0.5, place: (i, t) => {
      const k = (i / 34 + t * (0.3 + breath * 0.5)) % 1;
      const a = i * 2.39;
      const r = 0.08 + k * (0.5 + breath * 0.6);
      return [Math.cos(a) * r, -0.25 + Math.sin(a) * r * 0.6, -2.2 - k * (1.0 + breath * 2.2)];
    },
  });

  // 🦣 金色光環（頭頂浮住：金環 + 波波 + 前面一粒金星）
  const halo = ap(head, 0, 1.45, 0.05);
  halo.rotation.x = 0.12;
  const haloSpin = ap(halo);
  const baubles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const b = mesh(haloSpin, geo('bb', () => new THREE.IcosahedronGeometry(0.13, 0)), i % 2 ? baubleBlue : goldGlow, Math.cos(a) * 0.8, i % 2 ? 0.08 : -0.08, Math.sin(a) * 0.8);
    mesh(b, geo('bbc', () => new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6)), gold, 0, 0.13, 0);
    b.userData.anim = true;
    baubles.push(b);
  }
  const star = ap(halo, 0, 0.42, 0);
  {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + PI / 2;
      const r = i % 2 ? 0.1 : 0.24;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    const sg = geo('star', () => new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }));
    mesh(star, sg, goldGlow, 0, 0, -0.03);
  }

  // ================= 尾巴：一節節盔甲身，S 形 =================
  const N = 13;
  const STEP = 0.62;
  const REST_X = [0.24, 0.24, 0.22, 0.18, -0.05, -0.2, -0.24, -0.26, -0.28, -0.3, -0.3, -0.28, -0.24];
  const REST_Y = [0.06, 0.16, 0.18, 0.18, 0.12, 0.02, -0.12, -0.2, -0.22, -0.2, -0.16, -0.1, -0.06];
  const segs = [];
  const spikes = [];
  let tp = chest;
  for (let i = 0; i < N; i++) {
    const q = ap(tp, 0, i ? 0 : -0.05, i ? STEP : 1.1);
    q.rotation.set(REST_X[i], REST_Y[i], 0);
    const r = 0.95 * (1 - (i / N) * 0.78);
    const r2 = 0.95 * (1 - ((i + 1) / N) * 0.78);
    hull(q, [...ring(0, r, r * 0.94), ...ring(STEP + 0.08, r2, r2 * 0.94)], i % 3 === 2 ? coreDark : core, { mirror: false });
    // 白色霜甲環 + 發光縫
    mesh(q, geo(`tr${i}`, () => new THREE.TorusGeometry(r * 1.02, 0.06 + r * 0.04, 4, 8)), frost, 0, 0, 0.05).rotation.z = PI / 8;
    mesh(q, geo(`ts${i}`, () => new THREE.TorusGeometry(r * 1.06, 0.025, 4, 8)), i % 2 ? seamV : seamC, 0, 0, 0.17).rotation.z = PI / 8;
    // 半透明冰晶背甲（向後疊）
    hull(q, [[r * 0.62, r * 0.78, 0.0], [0, r * 1.22, 0.05], [r * 0.4, r * 0.72, STEP + 0.12], [0, r * 1.06, STEP + 0.2]], crys);
    // 背刺（大細相間）
    const bigS = i % 2 === 0;
    spikes.push(crystal(q, 0, r * 1.0, 0.25, (bigS ? 0.13 : 0.09) * (1 - i * 0.04), bigS ? 0.85 - i * 0.04 : 0.4, crys, 0.8));
    // 肚底白甲
    hull(q, [[r * 0.55, -r * 0.75, 0.05], [0, -r * 1.05, 0.1], [r * 0.35, -r * 0.72, STEP], [0, -r * 0.95, STEP + 0.05]], frost);
    // 兩邊冰刀（頭幾節）
    if (i === 0 || i === 2 || i === 5) for (const k of [-1, 1]) crystal(q, k * r * 0.85, r * 0.15, 0.25, 0.1, i ? 0.6 : 0.8, crys, 1.25, -k * 1.6);
    segs.push(q);
    tp = q;
  }
  // ---- 冰晶刀尾鰭 ----
  const fin = ap(tp, 0, 0, STEP + 0.05);
  fin.rotation.x = -0.35;
  hull(fin, [[0.12, 0, 0], [0.04, 0.55, 0.5], [0.0, 0.95, 2.1], [0.05, 0.1, 1.0], [0.04, -0.35, 0.55], [0, -0.1, 0.0]], crys);
  hull(fin, [[0.135, 0.12, 0.25], [0.135, 0.55, 1.4], [0.135, 0.2, 0.75], [0.15, 0.3, 0.9]], seamC); // 中間發光縫
  for (const k of [-1, 1]) {
    const s = pivot(fin, 0, 0, 0.2);
    s.rotation.set(0.3, k * 0.5, k * 0.9);
    hull(s, [[0.06, 0, 0], [0.02, 0.3, 0.5], [0.0, 0.25, 1.15], [0.03, -0.12, 0.45]], crys);
  }
  crystal(fin, 0, -0.1, 0.3, 0.09, 0.7, crys, 2.3);

  // ================= 🌌 身邊特效 =================
  const auroraA = auroraRibbon(g, 6.4, 1.4, 0.16, 0);
  auroraA.p.position.y = 5.2 * S;
  // 慢慢轉嘅冰碎
  const orbit = ap(g, 0, 4.2 * S, 0);
  const shards = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const R = 5.2 + hash(i) * 1.4;
    const o = mesh(orbit, geo('sh', () => new THREE.OctahedronGeometry(0.26, 0)), crys, Math.cos(a) * R, (hash(i + 4) - 0.5) * 3.2, Math.sin(a) * R * 1.2);
    o.scale.set(0.8, 1.6 + hash(i + 2), 0.8);
    o.userData.keep = true;
    shards.push(o);
  }
  const sparks = particles(g, 30, {
    color: 0xffd740, size: 0.3, place: (i, t) => {
      const s = 0.6 + hash(i + 3) * 0.8;
      const k = (hash(i + 7) + t * 0.1 * s) % 1;
      const a = hash(i + 1) * PI * 2 + t * 0.3 * s;
      const rr = (0.35 + 0.65 * Math.sqrt(hash(i + 11))) * 6;
      return [Math.cos(a) * rr, 0.5 + k * 12, Math.sin(a) * rr * 1.3];
    },
  });
  const motes = particles(g, 34, {
    color: 0x7fffd4, size: 0.34, opacity: 0.8, place: (i, t) => {
      const s = 0.6 + hash(i + 5) * 0.8;
      const k = (hash(i + 9) + t * 0.07 * s) % 1;
      const a = hash(i + 13) * PI * 2 - t * 0.25 * s;
      const rr = (0.35 + 0.65 * Math.sqrt(hash(i + 17))) * 7;
      return [Math.cos(a) * rr, 1 + k * 10, Math.sin(a) * rr * 1.3];
    },
  });
  const ringM = new THREE.MeshBasicMaterial({ color: 0x5fd8ff, map: dotTex(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const glowRing = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringM);
  glowRing.rotation.x = -PI / 2;
  glowRing.position.y = 0.04;
  glowRing.scale.setScalar(6.5 * S);
  glowRing.userData.keep = true;
  g.add(glowRing);

  // ================= 動畫 =================
  let lastT = null;
  let age = 0;
  let lastCyc = null;
  const phase = (yuleCount++ * 4.7 + 5) % ROAR_EVERY;
  const ROAR_LEN = 2.6;
  g.userData.animate = (t, moving = 0, info) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    age += dt;
    const tt = age + phase;
    const cyc = Math.floor(tt / ROAR_EVERY);
    const into = tt - cyc * ROAR_EVERY;
    if (lastCyc !== null && cyc !== lastCyc) roarNow(g);
    lastCyc = cyc;
    // 吼：抬頭 → 張大口 → 慢慢收
    // 🐲 Issue #39 簽名動作：企定間中慢慢升高、成條身同尾好似蛇咁大大個 S 形游動、轉一圈望晒四周，
    //   最後抬頭無聲咁「吼」一下，水晶同發光紋全部亮晒（sp = 0 → 1 → 0）
    const sp = specialK(info, 0.2);
    const spP = sp > 0 ? info.fk : 0;
    const roarSp = sp > 0 ? smooth(0.6, 0.75, spP) * (1 - smooth(0.9, 1, spP)) : 0;
    const roar = Math.max(into < ROAR_LEN ? smooth(0, 0.45, into) * (1 - smooth(1.9, ROAR_LEN, into)) : 0, roarSp);
    breath = roar;

    // 浮喺度上落 + 微微傾
    root.position.y = Math.sin(t * 1.3) * 0.18 + Math.sin(t * 6) * 0.03 * moving + sp * 1.2;
    root.rotation.x = Math.sin(t * 1.3 + 0.8) * 0.025 - moving * 0.05 - sp * 0.06;
    root.rotation.z = Math.sin(t * 0.9) * 0.02 + Math.sin(t * 1.6) * 0.06 * sp;
    root.rotation.y = sp > 0 ? Math.sin(spP * PI * 2) * 0.5 * sp : 0;
    chest.scale.set(1 + Math.sin(t * 1.4) * 0.015, 1 + Math.sin(t * 1.4) * 0.022, 1);

    neck.forEach((q, i) => {
      q.rotation.x = 0.4 + Math.sin(t * 0.8 - i * 0.4) * 0.035 + roar * 0.12;
      q.rotation.y = Math.sin(t * 0.6 - i * 0.5) * 0.08 * (1 - roar);
    });
    headWrap.rotation.x = -1.04 - roar * 0.15;
    head.rotation.y = Math.sin(t * 0.45) * 0.16 * (1 - roar);
    head.rotation.z = Math.sin(t * 0.7) * 0.04 * (1 - roar);
    jaw.rotation.x = -(0.2 + Math.abs(Math.sin(t * 0.75)) * 0.1 + roar * 0.45); // 負數 = 向下開口

    arms.forEach(([sh, el, k], i) => {
      const w = Math.sin(t * (1.2 + moving) + i * PI) * (0.12 + moving * 0.2);
      sh.rotation.x = -0.45 + w - roar * 0.5;
      sh.rotation.z = -k * (0.12 + roar * 0.35);
      el.rotation.x = -0.9 - w * 0.6 + roar * 0.3;
    });

    const swim = 1.2 + moving * 1.4 + sp * 0.8;
    segs.forEach((q, i) => {
      const amp = (0.04 + i * 0.006) * (1 + sp * 2.2);
      q.rotation.y = REST_Y[i] + Math.sin(t * swim - i * 0.55) * amp * 1.6;
      q.rotation.x = REST_X[i] + Math.sin(t * swim * 0.7 - i * 0.45) * amp;
    });
    fin.rotation.y = Math.sin(t * swim - N * 0.55) * 0.3 * (1 + sp);
    fin.rotation.x = -0.35 + Math.sin(t * swim * 0.7 - N * 0.45) * 0.12;
    // 🐾 Issue #39：跳 = 手縮埋、條尾向上捲；開心 = 手舉高揮下揮下、尾鰭快快擺
    const jk = info && typeof info === 'object' ? (info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0) : 0;
    const hk = info && info.happyK >= 0 ? Math.sin(info.happyK * PI) : 0;
    if (jk + hk > 0) {
      arms.forEach(([sh, el, k]) => {
        sh.rotation.x -= jk * 0.4 + hk * 1.1;
        sh.rotation.z -= k * hk * Math.abs(Math.sin(t * 9)) * 0.4;
        el.rotation.x += jk * 0.5;
      });
      segs.forEach((q, i) => (q.rotation.x -= jk * 0.04 * (i / N)));
      fin.rotation.y += Math.sin(t * 12) * 0.35 * hk;
    }

    // 發光
    const pulse = Math.sin(t * 2.2);
    seamC.emissiveIntensity = 2.0 + pulse * 0.8 + roar * 1.5;
    seamV.emissiveIntensity = 1.8 - pulse * 0.6 + roar * 1.5;
    eyeM.emissiveIntensity = 2.8 + Math.sin(t * 3.1) * 0.7 + roar * 2.5;
    mouthGlow.emissiveIntensity = 1.5 + roar * 3 + Math.sin(t * 2) * 0.25;
    crys.emissiveIntensity = 0.5 + Math.sin(t * 1.3) * 0.12 + roar * 0.3 + sp * 1.2;
    goldGlow.emissiveIntensity = 1.5 + Math.sin(t * 2.4) * 0.4;
    spikes.forEach((s, i) => s.scale.setScalar(1 + Math.sin(t * 2 - i * 0.6) * 0.06));

    haloSpin.rotation.y = t * 0.6 + sp * spP * 6;
    baubles.forEach((b, i) => (b.position.y = (i % 2 ? 0.08 : -0.08) + Math.sin(t * 2 + i * 0.8) * 0.1));
    halo.position.y = 1.45 + Math.sin(t * 1.7) * 0.06;
    star.rotation.y = t * 1.4;
    orbit.rotation.y = t * 0.18;
    shards.forEach((o, i) => {
      o.rotation.y = t * (0.8 + hash(i) * 0.6);
      o.position.y = (hash(i + 4) - 0.5) * 3.2 + Math.sin(t * 0.9 + i) * 0.4;
    });
    auroraA.mat.uniforms.uTime.value = t;
    auroraA.p.rotation.y = t * 0.22;
    ringM.opacity = 0.38 + 0.1 * Math.sin(t * 1.6) + roar * 0.25;
    mist.mat.opacity = 0.35 + roar * 0.45;
    mist(t);
    sparks(t);
    motes(t);
  };
  // 即刻吼（Fusion 出場動畫用）：將自己個鐘推到下一個吼嘅時間
  g.userData.roarNow = () => {
    age = Math.ceil((age + phase) / ROAR_EVERY) * ROAR_EVERY - phase - 0.001;
  };
  g.userData.height = 7.4 * S;
  g.userData.move = 'walk'; // 喺地塊上面慢慢「行」（其實係浮住游），同舊版一樣唔會飛上天兜圈
  g.userData.gait = 'float'; // 🐾 Issue #39：petAnim 唔好彈下彈下，慢慢浮
  g.userData.fidgets = ['look', 'look', 'wiggle'];
  g.userData.signature = true;
  g.userData.specialDur = 5;
  g.userData.animate(0, 0);
  bakeAll(g);
  return g;
}

export const ULTIMATE_MODELS = { [ULTIMATE_PET]: buildYuleLeviathanRexModel };
