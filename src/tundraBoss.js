// ❄️ Biome 8 Winter Tundra 嘅 Boss：ICE MAMMOTH（小朋友 Issue #25：1B Speed、1.5B IQ）
// v3（Issue #38，2026-12-12 小朋友：「redesign … the mammoth」，要方塊款）：
// 跟返小朋友張圖嘅顏色（深藍紫色毛、紫色臉、發藍光嘅眼），但係全部直角方塊 + 更多細節：
// - 好大嚿毛身：兩邊一層層「毛瓦」、肚底一條條長毛、膊頭大駝峰、胸口長毛
// - 背脊一塊塊冰甲 + 由背脊生出嚟嘅發光冰水晶（一叢叢，會一閃一閃）
// - 頭：高高嘅額頭、冰頭盔 + 冰角、發光眼、嬲嬲眉、大耳（會擺）、鬚、7 節長鼻（會擺；追人時舉高）
// - 一對好大嘅彎象牙：一節節方塊，象牙色 → 冰，中間有發光冰環
// - 腳：粗毛腳 + 毛裙 + 冰護脛 + 象牙色腳甲
// - 冰霜光環（雪花轉圈）+ 呼白氣（追人時噴多啲）
// 回傳同其他 Boss 一樣嘅 rig：{ g, root, legs, arms, head, torso }（bosses.js animateRig 郁手腳：
// legs = 後腳、arms = 前腳，四隻腳行路）；g.userData.extra(t, moving, b)
// yetiQuest.js 都用呢個模型（legs／arms／head 轉、MAM_SCALE），所以 rig 結構同大細同舊版差唔多
// Boss Skin：rig.head 第一個 mesh = 頭殼；額頭以上（y > 0.28）嘅冰盔／冰角戴帽時收埋

import * as THREE from 'three';
import { B, pivot, std, glow, furTex, bakeDirect } from './blockyBossKit.js';

const PI = Math.PI;
let M = null;
function mats() {
  if (M) return M;
  const fur = furTex();
  M = {
    fur: std(0x3349a6, { map: fur, roughness: 0.95 }), // 深藍毛
    fur2: std(0x46399c, { map: fur, roughness: 0.95 }), // 紫藍毛
    fur3: std(0x6680e6, { map: fur, roughness: 0.95 }), // 淺藍毛尖
    frost: std(0xeef6ff, { map: fur, roughness: 0.8 }), // 毛上面嘅霜／雪
    skin: std(0x6a3fa0, { roughness: 0.8 }), // 紫色皮
    skin2: std(0x55308a, { roughness: 0.8 }),
    dark: std(0x1a1040, { roughness: 0.9 }),
    ivory: std(0xf1e6cc, { roughness: 0.45 }),
    ivory2: std(0xd9c9a6, { roughness: 0.5 }),
    tuskIce: std(0xd6f1ff, { roughness: 0.12, emissive: 0x2196f3, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 }),
    armor: std(0x7cc8f0, { roughness: 0.15, metalness: 0.1, emissive: 0x1565c0, emissiveIntensity: 0.35, transparent: true, opacity: 0.93 }),
    armorEdge: std(0xe3f6ff, { roughness: 0.1, emissive: 0x64b5f6, emissiveIntensity: 0.5 }),
  };
  return M;
}

export function buildIceMammothRig() {
  const m = mats();
  // 會郁嘅光：每隻自己一份
  const eyeM = glow(0x40c4ff, 3.2);
  const crystalM = new THREE.MeshStandardMaterial({ color: 0x5ee0ff, emissive: 0x00a8ff, emissiveIntensity: 1.6, roughness: 0.1, transparent: true, opacity: 0.92 });
  const crystal2M = new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x80d8ff, emissiveIntensity: 1.1, roughness: 0.1 });
  const ringM = glow(0x80e5ff, 2.2);
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const BODY_Y = 2.3;
  const furs = [m.fur, m.fur2, m.fur3];

  // 一叢冰水晶（方塊柱，打斜，高矮唔同）
  const crystalCluster = (parent, x, y, z, k = 1, seed = 0) => {
    const n = 3 + (seed % 2);
    for (let i = 0; i < n; i++) {
      const a = seed * 1.7 + i * 2.1;
      const h = (0.55 + ((seed * 7 + i * 3) % 5) * 0.16) * k * (i === 0 ? 1.35 : 1);
      const w = (i === 0 ? 0.3 : 0.2) * k;
      const c = B(parent, w, h, w, i % 3 === 2 ? crystal2M : crystalM, x + Math.cos(a) * 0.14 * k * (i ? 1 : 0), y + h * 0.45, z + Math.sin(a) * 0.14 * k * (i ? 1 : 0), Math.sin(a) * 0.35 * (i ? 1 : 0.3), a, Math.cos(a) * 0.35 * (i ? 1 : 0.3));
      c.castShadow = false;
    }
    B(parent, 0.42 * k, 0.12, 0.42 * k, m.frost, x, y + 0.02, z); // 腳下一撻雪
  };

  // ---- 腳：粗毛腳 + 毛裙 + 冰護脛 + 腳甲 ----
  const leg = (parent, x, z) => {
    const hip = pivot(parent, x, BODY_Y - 0.3, z);
    const inner = pivot(hip); // animateRig 右前腳有 -0.2 偏差：喺入面抵銷（見下面）
    B(inner, 1.0, 1.0, 1.0, m.fur, 0, -0.4, 0);
    for (let i = 0; i < 8; i++) { // 毛裙：一圈向外垂嘅毛
      const a = (i / 8) * PI * 2;
      B(inner, 0.4, 0.55, 0.14, furs[i % 3], Math.sin(a) * 0.5, -0.88, Math.cos(a) * 0.5, -0.18 * Math.cos(a), a, 0.18 * Math.sin(a) * 0);
    }
    B(inner, 0.84, 0.62, 0.88, m.skin, 0, -1.32, 0);
    B(inner, 0.66, 0.46, 0.1, m.armor, 0, -1.3, -0.46); // 冰護脛
    B(inner, 0.7, 0.06, 0.12, m.armorEdge, 0, -1.08, -0.47);
    B(inner, 1.0, 0.3, 1.04, m.skin2, 0, -1.85, 0); // 腳板
    for (let c = -1; c <= 1; c++) B(inner, 0.22, 0.18, 0.14, m.ivory, c * 0.3, -1.88, -0.53); // 腳甲
    bakeDirect(inner);
    return { hip, inner };
  };
  const back = [leg(root, -0.8, 1.05), leg(root, 0.8, 1.05)];
  const front = [leg(root, -0.82, -0.95), leg(root, 0.82, -0.95)];
  front[1].inner.rotation.x = 0.2; // animateRig 將 arms[1] 推前 -0.2：抵銷返（企定時四隻腳都直）

  // ---- 身 ----
  const torso = pivot(root, 0, BODY_Y, 0);
  B(torso, 2.4, 2.0, 3.2, m.fur, 0, 0.35, 0.05); // 主身
  B(torso, 2.0, 0.6, 2.7, m.fur2, 0, -0.55, 0.05); // 肚
  B(torso, 1.9, 0.9, 1.4, m.fur2, 0, 1.4, -0.7); // 膊頭大駝峰
  B(torso, 1.6, 0.35, 1.1, m.fur3, 0, 1.9, -0.75);
  // 兩邊：三層毛瓦
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    const z = -1.35 + c * 0.54 + (r % 2) * 0.12;
    B(torso, 0.14, 0.66, 0.58, furs[(r + c) % 3], s * (1.22 + r * 0.05), 1.0 - r * 0.55, z, 0, 0, s * 0.12);
  }
  // 肚底一條條長毛
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const len = 0.45 + ((i * 5) % 3) * 0.15;
    B(torso, 0.28, len, 0.3, furs[i % 3], s * 0.85, -0.85 - len / 2 + 0.1, -1.3 + i * 0.42);
  }
  // 胸口長毛（頸下面）
  for (let i = 0; i < 5; i++) B(torso, 0.34, 0.9 - Math.abs(i - 2) * 0.12, 0.3, furs[i % 3], -0.7 + i * 0.35, -0.35, -1.6);
  // 霜：背脊一撻撻白雪
  B(torso, 1.3, 0.12, 1.0, m.frost, 0.2, 1.4, 0.6);
  B(torso, 0.6, 0.1, 0.5, m.frost, -0.6, 1.36, 1.2);
  // 背脊冰甲（一塊塊，駝峰最高）
  const plates = [[2.12, -0.75, 1.5, 0.95], [1.46, 0.05, 1.7, 0.6], [1.43, 0.7, 1.6, 0.55], [1.4, 1.3, 1.4, 0.5]];
  for (const [y, z, w, d] of plates) {
    B(torso, w, 0.16, d, m.armor, 0, y, z);
    B(torso, w + 0.06, 0.06, 0.08, m.armorEdge, 0, y + 0.05, z - d / 2);
  }
  // 由背脊生出嚟嘅發光冰水晶
  crystalCluster(torso, 0, 2.2, -0.85, 1.25, 1);
  crystalCluster(torso, -0.5, 2.15, -0.45, 0.85, 2);
  crystalCluster(torso, 0.55, 2.15, -0.55, 0.9, 3);
  crystalCluster(torso, 0.25, 1.52, 0.2, 0.9, 4);
  crystalCluster(torso, -0.4, 1.5, 0.75, 0.75, 5);
  crystalCluster(torso, 0.35, 1.48, 1.25, 0.65, 6);
  crystalCluster(torso, -1.0, 1.05, -0.1, 0.55, 7); // 側面細細叢
  crystalCluster(torso, 1.05, 1.0, 0.6, 0.5, 8);
  bakeDirect(torso);
  // 尾
  const tail = pivot(torso, 0, 0.75, 1.65);
  B(tail, 0.22, 0.5, 0.22, m.fur2, 0, -0.25, 0.05);
  B(tail, 0.18, 0.4, 0.18, m.fur, 0, -0.65, 0.05);
  B(tail, 0.32, 0.36, 0.32, m.fur3, 0, -0.95, 0.05);

  // ---- 頭 ----
  const head = pivot(root, 0, BODY_Y + 0.85, -1.85);
  B(head, 1.6, 1.45, 1.3, m.fur, 0, 0.1, 0.1); // 頭殼（第一個 mesh：Boss Skin 用嚟度頭）
  B(head, 1.25, 1.0, 0.4, m.skin, 0, -0.05, -0.6); // 紫臉
  B(head, 1.0, 0.36, 0.42, m.skin2, 0, -0.5, -0.66); // 嘴
  B(head, 0.4, 0.3, 0.14, m.skin2, 0, 0.0, -0.84); // 鼻樑
  for (const s of [-1, 1]) {
    B(head, 0.36, 0.24, 0.06, m.dark, s * 0.34, 0.16, -0.81); // 眼窩
    B(head, 0.27, 0.14, 0.06, eyeM, s * 0.34, 0.15, -0.84); // 發光眼
    B(head, 0.08, 0.06, 0.04, std(0xffffff), s * 0.34 + s * 0.07, 0.18, -0.875);
    B(head, 0.48, 0.13, 0.14, m.dark, s * 0.34, 0.35, -0.82, 0, 0, s * 0.35); // 嬲嬲眉
    B(head, 0.08, 0.18, 0.08, m.ivory, s * 0.26, -0.72, -0.84); // 細尖牙
    // 大耳（會擺）
    const ear = pivot(head, s * 0.82, 0.15, 0.15);
    B(ear, 0.14, 0.95, 0.8, m.fur2, s * 0.1, -0.1, 0, 0, 0, s * 0.15);
    B(ear, 0.1, 0.7, 0.55, m.skin2, s * 0.04, -0.1, -0.02, 0, 0, s * 0.15);
    B(ear, 0.16, 0.12, 0.8, m.frost, s * 0.16, 0.38, 0);
    (head.userData.ears ||= []).push(ear);
  }
  // 鬚（下巴一撮撮長毛）
  for (let i = 0; i < 4; i++) B(head, 0.26, 0.5 + (i % 2) * 0.2, 0.26, furs[i % 3], -0.45 + i * 0.3, -0.85, -0.3);
  // 額頭以上（戴帽時收埋）：高額頭 + 冰頭盔 + 冰角
  B(head, 1.35, 0.55, 1.0, m.fur2, 0, 0.95, 0.15);
  B(head, 1.38, 0.3, 0.14, m.armor, 0, 0.62, -0.62); // 冰頭盔
  B(head, 1.42, 0.06, 0.16, m.armorEdge, 0, 0.78, -0.62);
  B(head, 0.24, 0.65, 0.24, crystalM, 0, 1.12, -0.6, -0.35, PI / 4, 0); // 冰角
  B(head, 0.14, 0.4, 0.14, crystal2M, -0.32, 0.95, -0.6, -0.3, PI / 4, 0.4);
  B(head, 0.14, 0.4, 0.14, crystal2M, 0.32, 0.95, -0.6, -0.3, PI / 4, -0.4);
  B(head, 1.1, 0.12, 0.8, m.frost, 0, 1.28, 0.2);
  // 長鼻（7 節，會擺）
  const trunk = [];
  let tp = pivot(head, 0, -0.3, -0.86);
  for (let i = 0; i < 7; i++) {
    const p = pivot(tp, 0, i === 0 ? 0 : -0.3, 0);
    const w = 0.54 - i * 0.045;
    B(p, w, 0.32, w, i % 2 ? m.skin2 : m.skin, 0, -0.14, 0);
    if (i % 2 === 0) B(p, w + 0.04, 0.05, w + 0.04, m.dark, 0, -0.02, 0); // 鼻紋
    trunk.push(p);
    tp = p;
  }
  B(tp, 0.26, 0.1, 0.26, m.dark, 0, -0.32, 0); // 鼻孔
  // 彎象牙：一節節向前向下再向上、向內彎；象牙色 → 冰，中間兩個發光冰環
  for (const s of [-1, 1]) {
    let p = pivot(head, s * 0.52, -0.58, -0.6);
    p.rotation.set(-2.45, 0, s * -0.28);
    const N = 10;
    for (let i = 0; i < N; i++) {
      const q = pivot(p, 0, i === 0 ? 0 : 0.36, 0);
      q.rotation.x = i === 0 ? 0 : 0.3;
      q.rotation.z = s * 0.06;
      const w = 0.34 - i * 0.022;
      B(q, w, 0.4, w, i < 4 ? (i % 2 ? m.ivory2 : m.ivory) : i < 7 ? m.ivory : m.tuskIce, 0, 0.18, 0);
      if (i === 3 || i === 6) B(q, w + 0.08, 0.08, w + 0.08, ringM, 0, 0.18, 0);
      p = q;
    }
    B(p, 0.1, 0.28, 0.1, m.tuskIce, 0, 0.46, 0, 0, PI / 4, 0); // 尖
  }

  // ---- 冰霜光環：雪花轉圈 + 呼白氣（同 Boss 一齊郁） ----
  const N = 60;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe1f5fe, size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flakes.frustumCulled = false;
  g.add(flakes);
  const breathN = 26;
  const bpos = new Float32Array(breathN * 3);
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const breathM = new THREE.PointsMaterial({ color: 0xdff4ff, size: 0.28, transparent: true, opacity: 0.45, depthWrite: false });
  const breath = new THREE.Points(bgeo, breathM);
  breath.frustumCulled = false;
  head.add(breath);

  const ears = head.userData.ears;
  g.userData.extra = (t, moving = 0, b) => {
    const chase = b?.mode === 'chase' || moving > 0.8;
    eyeM.emissiveIntensity = (chase ? 3.6 : 2.6) + Math.sin(t * 4) * 0.8;
    crystalM.emissiveIntensity = 1.4 + Math.sin(t * 2) * 0.5 + (chase ? 0.8 : 0);
    ringM.emissiveIntensity = 1.8 + Math.sin(t * 3 + 1) * 0.6;
    // 長鼻：平時擺；追人時舉高（好似吼緊）
    const lift = chase ? 0.22 : 0;
    trunk.forEach((p, i) => (p.rotation.x = -0.12 - Math.sin(t * (chase ? 3 : 1.8) - i * 0.5) * 0.14 - i * (0.04 + lift)));
    trunk.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.3 - i * 0.4) * 0.08));
    tail.rotation.z = Math.sin(t * 2.5) * 0.3;
    ears.forEach((e, i) => (e.rotation.y = (i ? -1 : 1) * (0.15 + Math.sin(t * (chase ? 6 : 1.6) + i) * (chase ? 0.35 : 0.12))));
    head.rotation.z = chase ? 0 : Math.sin(t * 0.6) * 0.04;
    for (let i = 0; i < N; i++) {
      const k = (i / N + t * 0.12) % 1;
      const a = i * 2.39 + t * 0.9;
      const r = 2.6 + (i % 5) * 0.25;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.2 + k * 4.6;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    geo.attributes.position.needsUpdate = true;
    // 呼白氣（由嘴同鼻噴出；追人時噴得遠啲）
    const far = chase ? 2.2 : 1.1;
    breathM.opacity = chase ? 0.65 : 0.4;
    for (let i = 0; i < breathN; i++) {
      const k = (i / breathN + t * (chase ? 0.9 : 0.45)) % 1;
      bpos[i * 3] = Math.sin(i * 7.1) * 0.35 * k;
      bpos[i * 3 + 1] = -0.8 - k * 0.5 + Math.cos(i * 3.3) * 0.15 * k;
      bpos[i * 3 + 2] = -0.95 - k * far;
    }
    bgeo.attributes.position.needsUpdate = true;
  };
  g.userData.extra(0, 0);
  return { g, root, legs: back.map((l) => l.hip), arms: front.map((l) => l.hip), head, torso, labelY: 6.1, starsY: 5.4 };
}
