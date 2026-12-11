// ❄️ Biome 8 Winter Tundra 嘅 Boss：ICE MAMMOTH（小朋友 Issue #25：1B Speed、1.5B IQ）
// 跟小朋友張圖：深藍紫色毛身、膊頭同頭頂一大束白色／冰藍色「羽毛」冰刺、紫色臉、發藍光嘅眼、尖牙，
// 加埋長毛象嘅長鼻同一對好大嘅彎冰牙；身邊有冰霜光環（雪花轉圈 + 冷霧）
// 回傳同其他 Boss 一樣嘅 rig：{ g, root, legs, arms, head, torso }（bosses.js animateRig 郁手腳：
// legs = 後腳、arms = 前腳，四隻腳行路）；g.userData.extra(t) 郁冰光、鼻、雪花

import * as THREE from 'three';
import { part, pivot } from './bossModels.js';

// 🦣 v2（Issue #38 2026-12-11，小朋友想 Boss 好似 Rune Giant 咁型）：方塊 → 圓潤雕塑（橢圓球身、隆起膊頭、粗毛腳）、
//   毛紋理、毛毛流蘇、彎彎冰牙（一條漸幼嘅管）、冰羽同發光冰晶；每個關節每種物料焊做一個 mesh（快好多）
//   ⚠️ 皮膚規矩：torso／head 第一個 mesh = 身／頭殼；頭頂冰羽冠 = head 入面 position.y > 0.28 嘅 mesh（戴帽會收埋）
const PI = Math.PI;
const TAU = PI * 2;
function furTex(base, light, dark) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = base;
  x.fillRect(0, 0, 64, 64);
  let s = 77;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 140; i++) {
    x.fillStyle = r() < 0.5 ? light : dark;
    x.fillRect(r() * 64, r() * 64, 1, 3 + r() * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.magFilter = THREE.NearestFilter;
  return t;
}
const iceMat = (color, k = 0.4) => new THREE.MeshStandardMaterial({ color, emissive: 0x2196f3, emissiveIntensity: k, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.95 });
let MM = null;
function mammothMats() {
  if (MM) return MM;
  MM = {
    fur: new THREE.MeshStandardMaterial({ map: furTex('#2c3e8f', 'rgba(110,140,230,0.35)', 'rgba(10,15,50,0.4)'), roughness: 0.95 }), // 深藍毛
    fur2: new THREE.MeshStandardMaterial({ map: furTex('#3a2f7a', 'rgba(150,120,230,0.3)', 'rgba(15,8,40,0.4)'), roughness: 0.95 }), // 紫藍毛
    skin: new THREE.MeshStandardMaterial({ color: 0x6a3fa0, roughness: 0.6 }), // 紫色皮
    skin2: new THREE.MeshStandardMaterial({ color: 0x55308a, roughness: 0.65 }),
    claw: new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.35, metalness: 0.3 }),
    brow: new THREE.MeshStandardMaterial({ color: 0x1a1040, roughness: 0.8 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.08 }),
    feather: iceMat(0xeaf4ff, 0.2), // 白色冰羽
    featherB: iceMat(0x64b5f6, 0.6), // 冰藍冰羽（會閃）
    tusk: iceMat(0xdff3ff, 0.5),
    eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.25, 2.3) }), // 發藍光嘅眼
    socket: new THREE.MeshStandardMaterial({ color: 0x150a30, roughness: 0.8 }),
  };
  return MM;
}
// 一條漸幼嘅管（冰牙）：pts = 中線，r0 → r1
function taperTube(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const seg = 16;
  const rad = 10;
  const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = geo.attributes.position;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, c);
    const r = r0 + (r1 - r0) * u;
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
const FEATHER = () => new THREE.OctahedronGeometry(1, 0);

export function buildIceMammothRig() {
  const M = mammothMats();
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const BODY_Y = 2.2;
  const feather = (P, x, y, z, w, len, blue, rx = 0, ry = 0, rz = 0) => P.put(blue ? 'featherB' : 'feather', FEATHER(), x, y, z, rx, ry, rz, [w, len, w * 0.7]);

  // 腳：粗毛腳 + 毛毛流蘇 + 紫色大腳板 + 黑爪 + 一圈冰羽（似張圖嘅「靴」）
  const leg = (x, z) => {
    const hip = pivot(root, x, BODY_Y - 0.3, z);
    const inner = pivot(hip); // animateRig 右前腳有 -0.2 偏差：喺入面抵銷（見下面）
    part().ell('fur', 0.52, 0.6, 0.54, 0, -0.15, 0).cyl('fur', 0.45, 0.4, 0.95, 0, -0.75, 0, 0, 0, 0, 16).to(inner, M); // 1) 毛腳
    const P = part();
    P.cyl('skin', 0.42, 0.47, 0.42, 0, -1.47, 0, 0, 0, 0, 16);
    P.ell('skin', 0.47, 0.16, 0.49, 0, -1.7, -0.02, 0, 0, 0, 16);
    for (let c = -1; c <= 1; c++) P.ell('claw', 0.11, 0.1, 0.13, c * 0.23, -1.72, -0.44, 0, 0, 0, 10);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      P.cone('fur2', 0.11, 0.4, Math.cos(a) * 0.43, -1.25, Math.sin(a) * 0.43, PI + Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25, 5);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      feather(P, Math.cos(a) * 0.47, -1.0, Math.sin(a) * 0.47, 0.15, 0.36, i % 2, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    P.to(inner, M);
    return { hip, inner };
  };
  const back = [leg(-0.75, 1.0), leg(0.75, 1.0)];
  const front = [leg(-0.8, -0.9), leg(0.8, -0.9)];
  front[1].inner.rotation.x = 0.2; // animateRig 將 arms[1] 推前 -0.2：抵銷返（企定時四隻腳都直）

  // 身：大大嚿毛（橢圓）+ 膊頭隆起 + 紫藍肚 + 毛流蘇 + 背上一層雪 + 冰羽
  const torso = pivot(root, 0, BODY_Y, 0);
  part().ell('fur', 1.18, 1.05, 1.62, 0, 0.3, 0.1, 0, 0, 0, 22).ell('fur', 0.98, 0.78, 0.9, 0, 0.92, -0.7, 0, 0, 0, 18).to(torso, M); // 1) 身
  const D = part();
  D.ell('fur2', 1.02, 0.55, 1.42, 0, -0.38, 0.1, 0, 0, 0, 18);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    D.cone('fur2', 0.16, 0.55, Math.cos(a) * 1.02, -0.7, 0.1 + Math.sin(a) * 1.45, PI + Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.3, 5);
  }
  D.ell('snow', 0.78, 0.16, 1.05, 0, 1.3, 0.45, 0.05, 0, 0, 16);
  D.ell('snow', 0.55, 0.12, 0.5, 0, 1.62, -0.7, 0, 0, 0, 14);
  // 膊頭同背脊：一大束冰羽（白 + 冰藍），向後瞓
  for (let i = 0; i < 18; i++) {
    const sd = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    feather(D, sd * (0.3 + (row % 3) * 0.28), 1.45 + (row < 4 ? 0.25 : -0.05) - row * 0.03, -1.15 + row * 0.3, 0.2, 0.58 - row * 0.02, row % 3 === 1, 0.95, 0, sd * -0.5);
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) feather(D, sd * 1.15, 0.65 - i * 0.05, -0.9 + i * 0.6, 0.18, 0.5, i % 2, 0.3, 0, sd * -1.2);
  D.to(torso, M);
  // 尾
  const tail = pivot(torso, 0, 0.6, 1.6);
  part().cap('fur2', 0.12, 0.5, 0, -0.35, 0.05).put('featherB', FEATHER(), 0, -0.82, 0.05, 0, 0, 0, [0.16, 0.3, 0.12]).to(tail, M);

  // 頭：紫色大臉、發光藍眼、嬲嬲眉、尖牙、長鼻、冰羽鬃毛、兩隻好大嘅彎冰牙
  const head = pivot(root, 0, BODY_Y + 0.75, -1.75);
  part().ell('fur', 0.78, 0.72, 0.68, 0, 0.12, 0.1, 0, 0, 0, 18).to(head, M); // 1) 頭殼
  const F = part();
  F.ell('skin', 0.6, 0.52, 0.32, 0, -0.02, -0.42, 0, 0, 0, 16); // 紫臉
  F.ell('skin2', 0.48, 0.2, 0.24, 0, -0.44, -0.56, 0, 0, 0, 14); // 嘴唇
  F.ell('skin2', 0.42, 0.1, 0.12, 0, 0.33, -0.66, 0, 0, 0, 12); // 眉骨
  for (const sd of [-1, 1]) {
    F.ell('socket', 0.17, 0.1, 0.06, sd * 0.32, 0.17, -0.7, 0, 0, sd * -0.15, 10);
    F.box('brow', 0.46, 0.12, 0.12, sd * 0.32, 0.36, -0.75, 0, 0, sd * 0.35, 0.4); // 嬲嬲眉
    F.put('tusk', FEATHER(), sd * 0.27, -0.6, -0.74, PI, 0, 0, [0.06, 0.15, 0.05]); // 細尖牙
    F.ell('fur2', 0.13, 0.46, 0.42, sd * 0.8, 0.02, 0.15, 0, 0, sd * -0.2, 12); // 大耳
    F.ell('skin2', 0.05, 0.32, 0.3, sd * 0.86, 0.0, 0.12, 0, 0, sd * -0.2, 10);
  }
  // 冰羽鬃毛：兩圈圍住塊臉；上面嗰啲放喺「帽」mesh（戴聖誕帽會收埋）
  const UP = part();
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 12 : 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.2;
      const r = ring ? 1.05 : 0.85;
      const len = (ring ? 0.75 : 0.6) * (a > PI * 1.2 && a < PI * 1.8 ? 0.6 : 1); // 下面短啲
      const y = 0.05 + Math.sin(a) * r * 0.9;
      feather(y > 0.45 ? UP : F, Math.cos(a) * r, y, -0.2 + ring * 0.3, 0.24, len, (i + ring) % 3 === 0, ring ? -0.5 : -0.3, 0, a - PI / 2);
    }
  }
  // 頭頂冰羽冠
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.2;
    feather(UP, Math.sin(a) * 0.5, 0.95 - Math.abs(a) * 0.1, 0.15, 0.17, 0.5 - Math.abs(a) * 0.06, i % 3 === 1, -0.5, 0, -a * 0.6);
  }
  // 彎冰牙：一條漸幼嘅管，向前向下再彎向上、向內 + 尖
  for (const sd of [-1, 1]) {
    const pts = [[sd * 0.48, -0.5, -0.55], [sd * 0.62, -1.0, -0.95], [sd * 0.62, -1.18, -1.55], [sd * 0.46, -0.85, -2.05], [sd * 0.24, -0.32, -2.16]];
    F.put('tusk', taperTube(pts, 0.15, 0.05));
    F.put('tusk', FEATHER(), sd * 0.24, -0.25, -2.16, -0.2, 0, 0, [0.05, 0.12, 0.05]);
  }
  F.to(head, M);
  UP.to(head, M, [0, 0.42, 0]);
  const eyes = pivot(head, 0, 0.17, -0.74);
  part().ell('eye', 0.13, 0.065, 0.04, -0.32, 0, 0, 0, 0, 0.15, 10).ell('eye', 0.13, 0.065, 0.04, 0.32, 0, 0, 0, 0, -0.15, 10).to(eyes, M);
  // 長鼻（5 節，會擺）
  const trunk = [];
  let tp = pivot(head, 0, -0.3, -0.66);
  for (let i = 0; i < 5; i++) {
    const p = pivot(tp, 0, i === 0 ? 0 : -0.3, 0);
    const w = 0.21 - i * 0.025;
    const T = part().ell(i % 2 ? 'skin2' : 'skin', w, 0.2, w, 0, -0.15, 0, 0, 0, 0, 12);
    T.ring('skin2', w * 0.98, w * 0.98, 0.025, 0, -0.04, 0);
    if (i === 4) T.ell('skin2', w * 1.15, 0.08, w * 1.15, 0, -0.33, 0, 0, 0, 0, 10);
    T.to(p, M);
    trunk.push(p);
    tp = p;
  }
  // ---- 冰霜光環：雪花轉圈 + 冷霧（同 Boss 一齊郁） ----
  const N = 60;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe1f5fe, size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flakes.frustumCulled = false;
  g.add(flakes);
  const breathN = 14;
  const bpos = new Float32Array(breathN * 3);
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const breath = new THREE.Points(bgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.4, depthWrite: false }));
  breath.frustumCulled = false;
  head.add(breath);

  g.userData.extra = (t) => {
    const k = 0.85 + Math.sin(t * 4) * 0.2;
    M.eye.color.setRGB(0.3 * k, 1.25 * k, 2.3 * k);
    M.featherB.emissiveIntensity = 0.5 + Math.sin(t * 2) * 0.25;
    eyes.scale.y = (t % 4.1) < 0.12 ? 0.2 : 1;
    trunk.forEach((p, i) => (p.rotation.x = -0.12 - Math.sin(t * 1.8 - i * 0.5) * 0.14 - i * 0.04));
    trunk.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.3 - i * 0.4) * 0.08));
    tail.rotation.z = Math.sin(t * 2.5) * 0.3;
    for (let i = 0; i < N; i++) {
      const k = (i / N + t * 0.12) % 1;
      const a = i * 2.39 + t * 0.9;
      const r = 2.4 + (i % 5) * 0.25;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.2 + k * 4.2;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    geo.attributes.position.needsUpdate = true;
    // 呼出嚟嘅白氣（由鼻尖噴出）
    for (let i = 0; i < breathN; i++) {
      const k = (i / breathN + t * 0.5) % 1;
      bpos[i * 3] = Math.sin(i * 7.1) * 0.2 * k;
      bpos[i * 3 + 1] = -1.6 + k * 0.4;
      bpos[i * 3 + 2] = -0.9 - k * 1.2;
    }
    bgeo.attributes.position.needsUpdate = true;
  };
  return { g, root, legs: back.map((l) => l.hip), arms: front.map((l) => l.hip), head, torso };
}
