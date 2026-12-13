// 📢 Admin Abuse 寵物模型（Issue #31，2026-12-02）：方塊（Roblox）風格，同 xmasMice.js 一樣嘅做法
//   🎅 Christmas Bros（Mythic）：兩兄弟企埋一齊 —— 大佬著紅色聖誕套裝、細佬著綠色小精靈衫，揮手 + 一齊跳
//   ⛄ Good Snowman（Mythic）：好人雪人 —— 三粒雪球身、紅頸巾、高帽、紅蘿蔔鼻、樹枝手，笑住揮手（打贏 Evil Snowman 嘅獎品）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball } from './modelKit.js';
import { specialK, specialP } from './petAnim.js'; // 🐾 Issue #39：簽名動作

const glowMat = (color, k = 1.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 });
const SKIN = 0xffd7b5;
const GOLD = 0xffc93c;

// 一個方塊細路（大佬／細佬共用）
function kid(parent, x, { suit, trim, hat, hatTip, pants, belt = 0x212121, s = 1, beard = false, hairC = 0x6d4c41 }) {
  const g = pivot(parent, x, 0, 0);
  g.scale.setScalar(s);
  const root = pivot(g);
  const legs = [-1, 1].map((k) => {
    const p = pivot(root, k * 0.17, 0.62, 0);
    box(p, 0.28, 0.5, 0.3, pants, 0, -0.27, 0, 0.3);
    box(p, 0.3, 0.16, 0.38, 0x3e2723, 0, -0.52, -0.04, 0.35); // 靴
    return p;
  });
  const body = pivot(root, 0, 0.95, 0);
  box(body, 0.7, 0.66, 0.42, suit, 0, 0, 0, 0.3);
  box(body, 0.72, 0.1, 0.44, belt, 0, -0.16, 0, 0.2);
  box(body, 0.16, 0.12, 0.06, GOLD, 0, -0.16, -0.23, 0.2, { metalness: 0.6, roughness: 0.3 }); // 皮帶扣
  box(body, 0.74, 0.1, 0.46, trim, 0, -0.33, 0, 0.3); // 衫腳白毛邊
  for (let i = 0; i < 2; i++) ball(body, 0.045, 0.045, 0.03, trim, 0, 0.18 - i * 0.14, -0.22); // 鈕
  const arms = [-1, 1].map((k) => {
    const p = pivot(body, k * 0.44, 0.24, 0);
    box(p, 0.22, 0.52, 0.24, suit, 0, -0.22, 0, 0.3);
    box(p, 0.24, 0.08, 0.26, trim, 0, -0.44, 0, 0.3);
    box(p, 0.18, 0.16, 0.18, SKIN, 0, -0.55, 0, 0.35);
    return p;
  });
  const head = pivot(root, 0, 1.6, 0);
  box(head, 0.62, 0.58, 0.56, SKIN, 0, 0, 0, 0.3);
  cuteEyes(head, 0.13, 0.04, -0.285, 0.12, { iris: 0x4e342e });
  for (const k of [-1, 1]) ball(head, 0.06, 0.04, 0.02, 0, k * 0.22, -0.1, -0.285, material(0xff8a80)); // 面紅紅
  box(head, 0.2, 0.05, 0.03, 0x8d1c1c, 0, -0.16, -0.29, 0.3); // 笑口
  if (beard) {
    box(head, 0.66, 0.26, 0.2, 0xfafafa, 0, -0.26, -0.22, 0.45);
    box(head, 0.3, 0.08, 0.06, 0xfafafa, 0, -0.08, -0.3, 0.45); // 鬚
  }
  // 🧑 頭髮（Issue #39：以前個頭係光頭，全靠頂帽遮住；揹人嗰陣帽俾人坐扁就變光頭）：
  //   黐住個頭（唔係黐住頂帽），頭頂 + 後腦 + 兩邊鬢角，帽壓扁都仲見到
  box(head, 0.66, 0.12, 0.6, hairC, 0, 0.26, 0.01, 0.4); // 頭頂
  box(head, 0.66, 0.44, 0.12, hairC, 0, 0.06, 0.26, 0.35); // 後腦
  for (const k of [-1, 1]) box(head, 0.08, 0.3, 0.36, hairC, k * 0.315, 0.12, 0.08, 0.35); // 兩邊
  for (const k of [-1, 0, 1]) box(head, 0.18, 0.08, 0.06, hairC, k * 0.2, 0.24, -0.29, 0.4); // 前面瀏海
  // 聖誕帽：一節節細落去，頂有白波波
  const cap = pivot(head, 0, 0.3, 0);
  box(cap, 0.68, 0.14, 0.62, trim, 0, 0, 0, 0.4);
  let p = cap;
  for (let i = 0; i < 4; i++) {
    p = pivot(p, 0, i === 0 ? 0.14 : 0.16, i === 0 ? 0 : 0.03);
    box(p, 0.56 - i * 0.12, 0.18, 0.5 - i * 0.1, hat, 0, 0.06, 0, 0.3);
  }
  const tip = ball(p, 0.11, 0.11, 0.11, hatTip, 0, 0.2, 0.06);
  return { g, root, legs, body, arms, head, cap, tip };
}

// ================= 🎅 Christmas Bros =================
function buildChristmasBros() {
  const g = new THREE.Group();
  const big = kid(g, -0.48, { suit: 0xd32f2f, trim: 0xfafafa, hat: 0xd32f2f, hatTip: 0xfafafa, pants: 0xb71c1c, s: 1.1, beard: true, hairC: 0xf2f2f2 });
  const small = kid(g, 0.5, { suit: 0x2e7d32, trim: 0xffd54f, hat: 0x43a047, hatTip: 0xffd54f, pants: 0x1b5e20, s: 0.88, hairC: 0x8d5a2b });
  // 細佬揹住一個禮物袋；大佬拎住一份禮物
  const sack = pivot(small.body, 0, -0.05, 0.32);
  ball(sack, 0.36, 0.42, 0.3, 0x8d6e63, 0, 0, 0.05);
  box(sack, 0.18, 0.12, 0.18, 0x5d4037, 0, 0.42, 0.05, 0.4);
  const gift = pivot(big.arms[0], 0, -0.62, -0.18);
  box(gift, 0.34, 0.3, 0.34, 0x1e88e5, 0, 0, 0, 0.12);
  box(gift, 0.36, 0.32, 0.08, GOLD, 0, 0, 0, 0.1);
  box(gift, 0.08, 0.32, 0.36, GOLD, 0, 0, 0, 0.1);
  ball(gift, 0.09, 0.07, 0.09, GOLD, 0, 0.19, 0, glowMat(GOLD, 0.5));
  // 兩兄弟中間一粒會閃嘅星
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat(0xfff176, 1.6));
  star.position.set(0, 2.6, 0);
  g.add(star);
  const both = [big, small];
  // 🎅 Issue #39 簽名動作（小朋友：「christmas bros they carry each other to walk」）：
  //   行路時一個騎喺另一個膊頭（每 10 秒換人：大佬揹細佬 → 細佬好辛苦咁揹大佬，搖搖擺擺）；企定間中疊埋一齊揮手
  const HOME = [big.g.position.x, small.g.position.x];
  let carryK = 0;
  let lastT = null;
  g.userData.animate = (t, moving, info) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const want = Math.max(moving > 0.05 ? 1 : 0, specialK(info, 0.25));
    carryK += (want - carryK) * (dt ? Math.min(1, dt * 5) : 1);
    if (Math.abs(want - carryK) < 0.002) carryK = want;
    const k = carryK * carryK * (3 - 2 * carryK);
    const swap = Math.floor(t / 10) % 2 === 1; // 細佬揹大佬
    const carrier = swap ? small : big;
    const rider = swap ? big : small;
    const cs = carrier.g.scale.x;
    const rs = rider.g.scale.x;
    // 揹人嗰個行去中間；騎嗰個坐上佢膊頭（腳打開跨住個頭）
    carrier.g.position.set(HOME[swap ? 1 : 0] * (1 - k), 0, 0);
    rider.g.position.set(HOME[swap ? 0 : 1] * (1 - k), k * (1.62 * cs - 0.62 * rs), k * 0.08); // 坐喺佢個頭上面（似疊羅漢）
    carrier.cap.scale.set(1, 1 - 0.7 * k, 1); // 聖誕帽俾人坐扁（淨係壓矮，闊度唔變，帽邊照樣蓋住頭髮頂）
    rider.cap.scale.setScalar(1);
    const strain = swap ? 1 : 0.25; // 細佬揹大佬：好辛苦（搖得勁啲、行得慢啲）
    both.forEach((b, i) => {
      const ph = i * 1.4;
      const riding = b === rider ? k : 0;
      const step = b === carrier && swap ? 7 : 10;
      const sw = Math.sin(t * step + ph) * 0.6 * moving * (1 - riding);
      b.legs[0].rotation.x = sw - riding * 1.25;
      b.legs[1].rotation.x = -sw - riding * 1.25;
      b.legs[0].rotation.z = -riding * 0.35;
      b.legs[1].rotation.z = riding * 0.35;
      // 企定：輪流跳一跳
      b.root.position.y = Math.abs(Math.sin(t * step + ph)) * 0.06 * moving * (1 - riding) + Math.max(0, Math.sin(t * 3 + ph)) ** 8 * 0.22 * (1 - moving) * (1 - k);
      b.root.rotation.z = b === carrier ? Math.sin(t * step * 0.5) * 0.09 * strain * k : Math.sin(t * 3) * 0.06 * riding;
      b.head.rotation.z = Math.sin(t * 2 + ph) * 0.08;
      b.cap.rotation.z = Math.sin(t * 3 + ph) * 0.12;
    });
    // 細佬揮手、大佬捧禮物；揹人嗰個雙手扶住騎嗰個隻腳，騎嗰個雙手舉高揮
    const wave = Math.sin(t * 7) * 0.35;
    small.arms[1].rotation.z = 2.4 + wave;
    small.arms[0].rotation.x = Math.sin(t * 10) * 0.5 * moving * (1 - k);
    big.arms[0].rotation.x = -0.9;
    big.arms[1].rotation.x = -Math.sin(t * 10) * 0.5 * moving * (1 - k);
    big.arms[0].rotation.z = big.arms[1].rotation.z = 0;
    small.arms[0].rotation.z = 0;
    for (const [j, a] of carrier.arms.entries()) {
      a.rotation.x = a.rotation.x * (1 - k) + (-2.75) * k; // 舉高扶住佢
      a.rotation.z = a.rotation.z * (1 - k) + (j ? -0.35 : 0.35) * k;
    }
    rider.arms[0].rotation.z = rider.arms[0].rotation.z * (1 - k) + (-2.5 - wave) * k;
    rider.arms[1].rotation.z = rider.arms[1].rotation.z * (1 - k) + (2.5 + wave) * k;
    rider.arms[0].rotation.x *= 1 - k;
    rider.arms[1].rotation.x *= 1 - k;
    star.rotation.y = t * 2;
    star.position.y = 2.6 + Math.sin(t * 2) * 0.1 + k * (swap ? 1.1 : 0.9);
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 2.7;
  return g;
}

// ================= ⛄ Good Snowman =================
function buildGoodSnowman() {
  const g = new THREE.Group();
  const root = pivot(g);
  const SNOW = 0xf5fbff;
  const snow = (r, y) => ball(root, r, r * 0.92, r, SNOW, 0, y, 0, { roughness: 0.9 });
  snow(0.75, 0.68);
  const mid = pivot(root, 0, 1.75, 0);
  ball(mid, 0.55, 0.52, 0.55, SNOW, 0, 0, 0, { roughness: 0.9 });
  for (let i = 0; i < 3; i++) ball(mid, 0.06, 0.06, 0.04, 0x263238, 0, 0.25 - i * 0.22, -0.53); // 炭鈕
  const head = pivot(root, 0, 2.6, 0);
  ball(head, 0.42, 0.4, 0.42, SNOW, 0, 0, 0, { roughness: 0.9 });
  cuteEyes(head, 0.13, 0.08, -0.38, 0.13, { iris: 0x1a237e });
  for (const k of [-1, 1]) ball(head, 0.07, 0.05, 0.02, 0, k * 0.24, -0.08, -0.37, material(0xff8a80));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 8).rotateX(-Math.PI / 2), material(0xff7043));
  nose.position.set(0, -0.02, -0.55);
  head.add(nose);
  for (let i = 0; i < 5; i++) { // 炭粒笑口
    const a = -0.6 + i * 0.3;
    ball(head, 0.035, 0.035, 0.03, 0x263238, Math.sin(a) * 0.2, -0.2 - Math.cos(a) * 0.05, -0.37);
  }
  // 高帽（綠色帶 + 冬青）
  const hat = pivot(head, 0, 0.32, 0);
  hat.rotation.z = -0.12;
  box(hat, 0.76, 0.06, 0.76, 0x212121, 0, 0, 0, 0.2);
  box(hat, 0.5, 0.5, 0.5, 0x212121, 0, 0.27, 0, 0.15);
  box(hat, 0.52, 0.1, 0.52, 0x2e7d32, 0, 0.08, 0, 0.15);
  for (const k of [-1, 1]) ball(hat, 0.08, 0.04, 0.03, 0x1b5e20, 0.12 + k * 0.06, 0.12, -0.27);
  ball(hat, 0.04, 0.04, 0.04, 0xe53935, 0.12, 0.13, -0.29);
  // 紅頸巾（條尾會擺）
  const scarf = pivot(root, 0, 2.24, 0);
  box(scarf, 0.86, 0.16, 0.86, 0xe53935, 0, 0, 0, 0.45);
  const tail = pivot(scarf, 0.25, -0.05, -0.38);
  box(tail, 0.18, 0.5, 0.06, 0xe53935, 0, -0.25, 0, 0.4);
  box(tail, 0.18, 0.06, 0.065, 0xfafafa, 0, -0.38, 0, 0.3);
  // 樹枝手
  const arms = [-1, 1].map((k) => {
    const p = pivot(mid, k * 0.5, 0.15, 0);
    p.rotation.z = -k * 1.0; // 向外斜上
    box(p, 0.07, 0.8, 0.07, 0x6d4c41, 0, 0.4, 0, 0.3);
    const f = pivot(p, 0, 0.62, 0);
    f.rotation.z = k * 0.6;
    box(f, 0.05, 0.25, 0.05, 0x6d4c41, 0, 0.12, 0, 0.3);
    return p;
  });
  // 身邊飄緊嘅雪花
  const flakes = new THREE.Group();
  g.add(flakes);
  const flakeMat = glowMat(0xb3e5fc, 0.9);
  const flakeGeo = new THREE.OctahedronGeometry(0.07, 0);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(flakeGeo, flakeMat);
    m.userData.a = i * 0.63;
    m.userData.r = 0.95 + (i % 3) * 0.2;
    m.userData.h = 0.4 + ((i * 7) % 10) / 4;
    flakes.add(m);
  }
  // 🐾 Issue #39 簽名動作（樣唔變）：除高帽打招呼（帽飛起轉一圈再跌返落頭），雙手舉高，雪花轉快啲
  g.userData.animate = (t, moving, info) => {
    const k = specialP(info);
    const sg = specialK(info);
    const up = k < 0 ? 0 : Math.sin(Math.min(1, Math.max(0, (k - 0.1) / 0.7)) * Math.PI);
    root.position.y = Math.abs(Math.sin(t * 8)) * 0.12 * moving; // 跳住行（冇腳）
    root.rotation.z = Math.sin(t * 8) * 0.06 * moving;
    head.rotation.z = Math.sin(t * 1.6) * 0.08;
    arms[1].rotation.z = -0.7 + Math.sin(t * 6) * 0.35; // 揮手（右手舉高啲）
    arms[0].rotation.z = 1.0 + Math.sin(t * 2) * 0.1;
    tail.rotation.x = Math.sin(t * 3) * 0.2;
    hat.position.y = 0.32 + up * 0.9;
    hat.rotation.y = up * Math.PI * 2;
    hat.rotation.z = -0.12 * (1 - up);
    arms[0].rotation.z += -sg * 0.6;
    arms[1].rotation.z += -sg * 0.4;
    head.rotation.x = up * 0.2;
    flakes.children.forEach((m) => {
      const a = m.userData.a + t * (0.6 + sg * 2);
      m.position.set(Math.cos(a) * m.userData.r, m.userData.h + Math.sin(t * 2 + m.userData.a) * 0.12, Math.sin(a) * m.userData.r);
      m.rotation.y = t * 2;
    });
  };
  g.userData.signature = true;
  g.userData.gait = 'hop';
  g.userData.move = 'walk';
  g.userData.height = 3.2;
  return g;
}

export const AA_MODELS = {
  'Christmas Bros': buildChristmasBros,
  'Good Snowman': buildGoodSnowman,
};
