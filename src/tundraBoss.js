// ❄️ Biome 8 Winter Tundra 嘅 Boss：ICE MAMMOTH（小朋友 Issue #25：1B Speed、1.5B IQ）
// 跟小朋友張圖：深藍紫色毛身、膊頭同頭頂一大束白色／冰藍色「羽毛」冰刺、紫色臉、發藍光嘅眼、尖牙，
// 加埋長毛象嘅長鼻同一對好大嘅彎冰牙；身邊有冰霜光環（雪花轉圈 + 冷霧）
// 回傳同其他 Boss 一樣嘅 rig：{ g, root, legs, arms, head, torso }（bosses.js animateRig 郁手腳：
// legs = 後腳、arms = 前腳，四隻腳行路）；g.userData.extra(t) 郁冰光、鼻、雪花

import * as THREE from 'three';
import { box, pivot } from './modelKit.js';

const PI = Math.PI;
const glowMat = (color, k) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 });
const iceMat = (color, k = 0.4) => new THREE.MeshStandardMaterial({ color, emissive: 0x2196f3, emissiveIntensity: k, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.95 });
const shardGeo = new THREE.OctahedronGeometry(1, 0);
function shard(parent, x, y, z, w, len, m, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(shardGeo, m);
  mesh.scale.set(w, len, w * 0.7);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function mbox(parent, w, h, d, m, x, y, z, round = 0.25) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}

export function buildIceMammothRig() {
  const FUR = 0x2c3e8f; // 深藍毛
  const FUR2 = 0x3a2f7a; // 紫藍毛
  const SKIN = 0x6a3fa0; // 紫色皮（臉、腳）
  const SKIN2 = 0x55308a;
  const CLAW = 0x263238;
  const feather = iceMat(0xeaf4ff, 0.2); // 白色冰羽
  const featherB = iceMat(0x64b5f6, 0.6); // 冰藍冰羽
  const tuskM = iceMat(0xdff3ff, 0.5);
  const eyeM = glowMat(0x40c4ff, 3.2);
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const BODY_Y = 2.2;

  // 腳：粗、紫色腳板、黑色大爪，上面一圈冰羽（似張圖嘅「靴」）
  const leg = (parent, x, z) => {
    const hip = pivot(parent, x, BODY_Y - 0.3, z);
    const inner = pivot(hip); // animateRig 右前腳有 -0.2 偏差：喺入面抵銷（見下面）
    box(inner, 0.8, 1.0, 0.85, FUR, 0, -0.45, 0, 0.3);
    box(inner, 0.75, 0.75, 0.8, SKIN, 0, -1.25, 0, 0.3);
    for (let c = -1; c <= 1; c++) box(inner, 0.2, 0.22, 0.3, CLAW, c * 0.24, -1.6, -0.38, 0.4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      shard(inner, Math.cos(a) * 0.45, -0.85, Math.sin(a) * 0.45, 0.16, 0.38, i % 2 ? featherB : feather, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    return { hip, inner };
  };
  const back = [leg(root, -0.75, 1.0), leg(root, 0.75, 1.0)];
  const front = [leg(root, -0.8, -0.9), leg(root, 0.8, -0.9)];
  front[1].inner.rotation.x = 0.2; // animateRig 將 arms[1] 推前 -0.2：抵銷返（企定時四隻腳都直）

  // 身：大大嚿毛（深藍）+ 紫藍肚 + 背上一層雪
  const torso = pivot(root, 0, BODY_Y, 0);
  box(torso, 2.2, 1.9, 3.0, FUR, 0, 0.35, 0.05, 0.4);
  box(torso, 1.9, 0.6, 2.6, FUR2, 0, -0.5, 0.05, 0.4);
  box(torso, 1.4, 0.18, 1.8, 0xf4f9ff, 0, 1.32, 0.35, 0.4);
  box(torso, 1.5, 0.7, 1.0, FUR2, 0, 1.1, -0.8, 0.45); // 膊頭隆起
  // 膊頭同背脊：一大束冰羽（白 + 冰藍），向後瞓
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    shard(torso, s * (0.35 + (row % 3) * 0.3), 1.25 + (row < 4 ? 0.25 : 0), -1.1 + row * 0.3, 0.2, 0.55 - row * 0.02, row % 3 === 1 ? featherB : feather, 0.9, 0, s * -0.5);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) shard(torso, s * 1.15, 0.6 - i * 0.05, -0.9 + i * 0.6, 0.18, 0.5, i % 2 ? featherB : feather, 0.3, 0, s * -1.2);
  // 尾
  const tail = pivot(torso, 0, 0.6, 1.55);
  box(tail, 0.2, 0.7, 0.2, FUR2, 0, -0.35, 0.05, 0.4);
  shard(tail, 0, -0.8, 0.05, 0.15, 0.3, featherB);

  // 頭：紫色大臉、發光藍眼、嬲嬲眉、尖牙、長鼻、頭頂一束冰羽、兩隻好大嘅彎冰牙
  const head = pivot(root, 0, BODY_Y + 0.75, -1.75);
  box(head, 1.5, 1.35, 1.2, FUR, 0, 0.1, 0.1, 0.4);
  box(head, 1.2, 1.0, 0.5, SKIN, 0, -0.05, -0.5, 0.35); // 紫臉（凸出嚟）
  box(head, 0.95, 0.4, 0.4, SKIN2, 0, -0.45, -0.65, 0.35); // 嘴唇
  box(head, 0.36, 0.26, 0.16, SKIN2, 0, 0.02, -0.78, 0.35); // 鼻樑
  // 冰羽大鬃毛：兩圈大冰羽圍住塊臉（白 + 冰藍），好似張圖
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 12 : 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + ring * 0.2;
      const r = ring ? 1.05 : 0.85;
      const len = (ring ? 0.75 : 0.6) * (a > PI * 1.2 && a < PI * 1.8 ? 0.6 : 1); // 下面短啲
      shard(head, Math.cos(a) * r, 0.05 + Math.sin(a) * r * 0.9, -0.2 + ring * 0.3, 0.24, len, (i + ring) % 3 === 0 ? featherB : feather, ring ? -0.5 : -0.3, 0, a - PI / 2);
    }
  }
  for (const s of [-1, 1]) {
    mbox(head, 0.3, 0.16, 0.06, eyeM, s * 0.32, 0.18, -0.76, 0.3);
    box(head, 0.44, 0.13, 0.12, 0x1a1040, s * 0.32, 0.36, -0.76, 0.3).rotation.z = s * 0.35; // 嬲嬲眉
    shard(head, s * 0.28, -0.58, -0.86, 0.06, 0.16, tuskM, PI); // 細尖牙
    box(head, 0.18, 0.55, 0.5, FUR2, s * 0.8, 0.05, 0.15, 0.4); // 耳
  }
  // 頭頂冰羽冠
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.2;
    shard(head, Math.sin(a) * 0.5, 0.85 - Math.abs(a) * 0.1, 0.15, 0.17, 0.5 - Math.abs(a) * 0.06, i % 3 === 1 ? featherB : feather, -0.5, 0, -a * 0.6);
  }
  // 長鼻（5 節，會擺）
  const trunk = [];
  let tp = pivot(head, 0, -0.35, -0.6);
  for (let i = 0; i < 5; i++) {
    const p = pivot(tp, 0, i === 0 ? 0 : -0.3, 0);
    box(p, 0.38 - i * 0.05, 0.34, 0.38 - i * 0.05, i % 2 ? SKIN2 : SKIN, 0, -0.15, 0, 0.4);
    trunk.push(p);
    tp = p;
  }
  // 彎冰牙：一節節向前向上再向內彎
  for (const s of [-1, 1]) {
    let p = pivot(head, s * 0.5, -0.55, -0.55);
    p.rotation.set(-2.45, 0, s * -0.25); // 先向前向下，再彎向上、向內
    for (let i = 0; i < 7; i++) {
      const q = pivot(p, 0, i === 0 ? 0 : 0.36, 0);
      q.rotation.x = i === 0 ? 0 : 0.36;
      q.rotation.z = s * 0.07;
      mbox(q, 0.27 - i * 0.025, 0.42, 0.27 - i * 0.025, tuskM, 0, 0.18, 0, 0.35);
      p = q;
    }
    shard(p, 0, 0.42, 0, 0.09, 0.22, tuskM);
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
    eyeM.emissiveIntensity = 2.6 + Math.sin(t * 4) * 0.8;
    featherB.emissiveIntensity = 0.5 + Math.sin(t * 2) * 0.25;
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
