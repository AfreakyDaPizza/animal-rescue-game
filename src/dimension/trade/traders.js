// 🛒 Village Trade 嘅 4 個商人 + 攤位 + 雪橇（Issue #41）—— 全部原創方塊款（同村入面 Gunner／Rud 一樣風格）
//   🗿 Golem Villager：大石頭人商人，背住一個裝滿符文水晶嘅大背囊，膊頭有青苔，頸巾 + 細燈籠
//   🛡️ Warden Trader：冰甲守衛（角頭盔、藍色發光護目鏡、背住一把大鏟 + 天線）
//   🐾 Pet Seller：開心嘅寵物店老闆（圍裙、冷帽有耳仔、手抱住隻小狗公仔）
//   🎁 Mystery Trader：着住星星斗篷嘅神秘商人（狐狸面具、背住一袋發光禮物）
// 效能：每個關節入面嘅方塊用頂點顏色焊做一個 mesh（普通 + 發光各一個）→ 每個人大約 12–16 個 mesh；
//   攤位 / 雪橇 用 kit.js createBuilder（每種物料一個 mesh）。
//
// buildTrader(kind) → { g, body, head, armL, armR, legL, legR, bodyY, headY }（望住 -z）
// buildStall(kind, group) → 攤位（本地：櫃枱喺 z -1.2，商人企喺 z 0，客人喺 -z 嗰邊）
// buildSled(group) → 雪橇（拖住啲貨）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, plainSign } from '../kit.js';

const PI = Math.PI;
let MATS = null;
const mats = () => (MATS ||= {
  solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), // 顏色 > 1 → bloom
});
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const boxCache = new Map();
const unitBox = () => boxCache.get('b') || boxCache.set('b', new THREE.BoxGeometry(1, 1, 1).toNonIndexed()).get('b');

// 關節 + 方塊（Golem 嗰套 makeRig 嘅簡化版：頂點顏色，唔使一種顏色一種物料）
function makePerson() {
  const parts = [];
  const g = new THREE.Group();
  function part(name, parent, x, y, z) {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(x, y, z);
    (parent || g).add(grp);
    const p = { grp, solid: [], glow: [] };
    parts.push(p);
    return p;
  }
  // 方塊（座標 = 呢個關節本地）
  function box(p, color, w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0, glow = null } = {}) {
    const geo = unitBox().clone();
    _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(w, h, d));
    geo.applyMatrix4(_m);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    if (glow) _c.setRGB(glow[0], glow[1], glow[2]);
    else _c.setHex(color);
    for (let i = 0; i < n; i++) _c.toArray(arr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geo.deleteAttribute('uv');
    (glow ? p.glow : p.solid).push(geo);
    return geo;
  }
  function finish() {
    const M = mats();
    for (const p of parts) {
      for (const [list, mat] of [[p.solid, M.solid], [p.glow, M.glow]]) {
        if (!list.length) continue;
        const mesh = new THREE.Mesh(mergeGeometries(list), mat);
        list.forEach((x) => x.dispose());
        mesh.castShadow = mat === M.solid;
        p.grp.add(mesh);
      }
    }
  }
  return { g, part, box, finish };
}

// 標準身形：腳、身、頭、兩隻手（樣由 dress 決定）
function humanoid({ scale = 1, hipY = 0.85, bodyH = 1.0, bodyW = 0.9, headY = null, dress }) {
  const P = makePerson();
  const body = P.part('body', null, 0, 0, 0);
  const legL = P.part('legL', body.grp, -0.22, hipY, 0);
  const legR = P.part('legR', body.grp, 0.22, hipY, 0);
  const torsoY = hipY + bodyH / 2;
  const hy = headY ?? hipY + bodyH;
  const head = P.part('head', body.grp, 0, hy, 0);
  const armL = P.part('armL', body.grp, -(bodyW / 2 + 0.14), hipY + bodyH - 0.12, 0);
  const armR = P.part('armR', body.grp, bodyW / 2 + 0.14, hipY + bodyH - 0.12, 0);
  dress({ P, body, legL, legR, head, armL, armR, torsoY, hipY, bodyH, bodyW });
  P.finish();
  P.g.scale.setScalar(scale);
  return { g: P.g, body: body.grp, head: head.grp, armL: armL.grp, armR: armR.grp, legL: legL.grp, legR: legR.grp, bodyY: 0, headY: (hy + 0.7) * scale };
}

export function buildTrader(kind) {
  if (kind === 'golem') return humanoid({
    scale: 1.25, hipY: 0.8, bodyH: 1.1, bodyW: 1.2,
    dress({ P, body, legL, legR, head, armL, armR, torsoY, hipY, bodyH, bodyW }) {
      const stone = 0x8d8f9a, stoneD = 0x5d5f6b, moss = 0x5f9a35, gold = 0xffc94a;
      for (const [l, s] of [[legL, -1], [legR, 1]]) {
        P.box(l, stone, 0.42, hipY, 0.46, 0, -hipY / 2, 0);
        P.box(l, stoneD, 0.48, 0.16, 0.56, 0, -hipY + 0.08, -0.04);
        P.box(l, 0, 0.1, 0.1, 0.02, s * 0.08, -hipY * 0.5, -0.24, { glow: [0.4, 2.2, 0.6] });
      }
      P.box(body, stone, bodyW, bodyH, 0.78, 0, torsoY, 0);
      P.box(body, stoneD, bodyW + 0.04, 0.14, 0.82, 0, hipY + 0.1, 0); // 腰帶
      P.box(body, gold, 0.18, 0.12, 0.04, 0, hipY + 0.1, -0.42);
      P.box(body, 0xc62828, bodyW * 0.9, 0.2, 0.84, 0, hipY + bodyH - 0.12, 0); // 頸巾
      P.box(body, 0xc62828, 0.24, 0.5, 0.08, 0.3, hipY + bodyH - 0.4, -0.42);
      for (const s of [-1, 1]) P.box(body, moss, 0.36, 0.1, 0.5, s * (bodyW / 2 - 0.12), hipY + bodyH + 0.03, 0); // 膊頭青苔
      // 心口發光符文 + 裂紋
      P.box(body, 0, 0.26, 0.06, 0.02, 0, torsoY + 0.08, -0.4, { glow: [0.5, 2.4, 0.7] });
      P.box(body, 0, 0.06, 0.26, 0.02, 0, torsoY + 0.08, -0.4, { glow: [0.5, 2.4, 0.7] });
      P.box(body, 0, 0.18, 0.03, 0.02, -0.3, torsoY - 0.15, -0.4, { rz: 0.6, glow: [0.4, 1.8, 0.5] });
      // 大背囊（裝滿發光符文水晶）
      P.box(body, 0x8a5a33, 1.0, 1.0, 0.6, 0, torsoY + 0.1, 0.68);
      P.box(body, 0x5d3a1f, 1.04, 0.12, 0.64, 0, torsoY + 0.62, 0.68);
      const crystal = [[2.6, 1.6, 0.6], [2.4, 1.1, 0.3], [0.5, 1.9, 2.6], [0.6, 2.4, 0.6], [1.6, 2.4, 2.6]];
      crystal.forEach((c, i) => P.box(body, 0, 0.14, 0.34 + (i % 2) * 0.14, 0.14, -0.36 + i * 0.18, torsoY + 0.82 + (i % 2) * 0.07, 0.68, { rz: (i - 2) * 0.12, glow: c }));
      // 頭：細細方頭、深眉、發光綠眼、苔仔頭頂
      P.box(head, stone, 0.66, 0.56, 0.6, 0, 0.28, -0.06);
      P.box(head, stoneD, 0.7, 0.1, 0.14, 0, 0.42, -0.34);
      for (const s of [-1, 1]) P.box(head, 0, 0.14, 0.09, 0.03, s * 0.15, 0.3, -0.37, { glow: [0.6, 2.6, 0.8] });
      P.box(head, stoneD, 0.22, 0.05, 0.03, 0, 0.12, -0.37); // 笑口
      P.box(head, moss, 0.5, 0.08, 0.44, 0, 0.6, -0.04);
      P.box(head, 0x7ccf45, 0.06, 0.18, 0.06, 0.1, 0.72, -0.04);
      for (const [a, s] of [[armL, -1], [armR, 1]]) {
        P.box(a, stone, 0.36, 0.95, 0.4, s * 0.04, -0.42, 0);
        P.box(a, stoneD, 0.44, 0.34, 0.46, s * 0.04, -1.0, -0.02); // 大拳頭
        P.box(a, moss, 0.38, 0.08, 0.42, s * 0.04, 0.02, 0);
      }
      // 右手提住細燈籠
      P.box(armR, 0x3a2c22, 0.04, 0.3, 0.04, 0.04, -1.3, -0.1);
      P.box(armR, 0x3a2c22, 0.22, 0.26, 0.22, 0.04, -1.55, -0.1);
      P.box(armR, 0, 0.14, 0.18, 0.14, 0.04, -1.55, -0.1, { glow: [2.6, 2.0, 0.6] });
    },
  });
  if (kind === 'warden') return humanoid({
    hipY: 0.85, bodyH: 1.0, bodyW: 0.9,
    dress({ P, body, legL, legR, head, armL, armR, torsoY, hipY, bodyH }) {
      const armour = 0x9fc6e0, armourD = 0x4f6d86, cloth = 0x26425c, fur = 0xf1f4f8;
      for (const l of [legL, legR]) {
        P.box(l, cloth, 0.34, hipY, 0.38, 0, -hipY / 2, 0);
        P.box(l, armourD, 0.4, 0.3, 0.5, 0, -hipY + 0.15, -0.04);
        P.box(l, armour, 0.36, 0.2, 0.1, 0, -hipY * 0.5, -0.22);
      }
      P.box(body, armour, 0.92, bodyH, 0.56, 0, torsoY, 0);
      P.box(body, armourD, 0.96, 0.14, 0.6, 0, hipY + 0.12, 0);
      P.box(body, fur, 0.98, 0.18, 0.64, 0, hipY + bodyH - 0.06, 0); // 毛領
      P.box(body, 0, 0.36, 0.08, 0.02, 0, torsoY + 0.1, -0.29, { glow: [0.4, 1.8, 2.8] }); // 胸口冰燈
      P.box(body, 0, 0.08, 0.3, 0.02, 0, torsoY + 0.1, -0.29, { glow: [0.4, 1.8, 2.8] });
      // 背住大鏟 + 天線（佢賣嘅嘢）
      P.box(body, 0x8a6440, 0.08, 1.4, 0.08, 0.2, torsoY + 0.2, 0.38, { rz: 0.35 });
      P.box(body, 0xdfe7ef, 0.4, 0.46, 0.06, 0.45, torsoY - 0.42, 0.4, { rz: 0.35 });
      P.box(body, 0xffb300, 0.3, 0.38, 0.18, -0.25, torsoY + 0.12, 0.38); // 📡 背住嘅偵測器
      P.box(body, 0x2b2f36, 0.03, 0.5, 0.03, -0.32, torsoY + 0.55, 0.38);
      P.box(body, 0, 0.07, 0.07, 0.07, -0.32, torsoY + 0.82, 0.38, { glow: [2.6, 0.4, 0.4] });
      // 頭：頭盔 + 護目鏡 + 角
      P.box(head, 0xd9a27c, 0.6, 0.6, 0.58, 0, 0.3, 0);
      P.box(head, armour, 0.68, 0.36, 0.66, 0, 0.56, 0);
      P.box(head, armourD, 0.7, 0.1, 0.68, 0, 0.4, 0);
      P.box(head, 0x2a1d14, 0.62, 0.16, 0.06, 0, 0.32, -0.3);
      for (const s of [-1, 1]) {
        P.box(head, 0, 0.2, 0.1, 0.03, s * 0.14, 0.32, -0.335, { glow: [0.4, 2.0, 3.0] });
        P.box(head, fur, 0.1, 0.34, 0.1, s * 0.38, 0.8, 0, { rz: s * -0.5 });
      }
      P.box(head, 0x6b4a2f, 0.36, 0.08, 0.04, 0, 0.12, -0.3); // 鬚
      for (const [a, s] of [[armL, -1], [armR, 1]]) {
        P.box(a, cloth, 0.28, 0.9, 0.3, s * 0.02, -0.4, 0);
        P.box(a, armour, 0.34, 0.3, 0.36, s * 0.02, -0.06, 0); // 膊甲
        P.box(a, armourD, 0.3, 0.2, 0.32, s * 0.02, -0.92, 0);
      }
    },
  });
  if (kind === 'pets') return humanoid({
    hipY: 0.8, bodyH: 0.95, bodyW: 0.86,
    dress({ P, body, legL, legR, head, armL, armR, torsoY, hipY, bodyH }) {
      const sweater = 0xff8fb1, apron = 0x66bb6a, pants = 0x4a5a7a, skin = 0xf1c7a0;
      for (const l of [legL, legR]) {
        P.box(l, pants, 0.32, hipY, 0.36, 0, -hipY / 2, 0);
        P.box(l, 0x6d4428, 0.38, 0.24, 0.46, 0, -hipY + 0.12, -0.04);
      }
      P.box(body, sweater, 0.86, bodyH, 0.5, 0, torsoY, 0);
      P.box(body, apron, 0.74, 0.86, 0.04, 0, torsoY - 0.1, -0.27); // 圍裙
      P.box(body, 0xffffff, 0.26, 0.22, 0.02, 0, torsoY - 0.05, -0.3); // 圍裙袋（腳印）
      P.box(body, 0x8d6e63, 0.07, 0.07, 0.02, 0, torsoY - 0.07, -0.31);
      for (const s of [-1, 1]) P.box(body, 0x8d6e63, 0.04, 0.04, 0.02, s * 0.06, torsoY + 0.0, -0.31);
      P.box(head, skin, 0.62, 0.6, 0.58, 0, 0.3, 0);
      P.box(head, 0xffd54f, 0.68, 0.3, 0.64, 0, 0.62, 0); // 冷帽
      for (const s of [-1, 1]) P.box(head, 0xffd54f, 0.16, 0.18, 0.12, s * 0.22, 0.84, 0); // 帽耳仔
      for (const s of [-1, 1]) P.box(head, 0xff8a80, 0.1, 0.1, 0.06, s * 0.22, 0.86, -0.04);
      for (const s of [-1, 1]) P.box(head, 0x3e2723, 0.08, 0.1, 0.03, s * 0.13, 0.32, -0.3);
      for (const s of [-1, 1]) P.box(head, 0xff8a80, 0.1, 0.06, 0.02, s * 0.2, 0.2, -0.3); // 面紅紅
      P.box(head, 0x3e2723, 0.18, 0.04, 0.03, 0, 0.16, -0.3);
      for (const [a, s] of [[armL, -1], [armR, 1]]) {
        P.box(a, sweater, 0.26, 0.86, 0.28, s * 0.02, -0.38, 0);
        P.box(a, skin, 0.22, 0.16, 0.24, s * 0.02, -0.88, 0);
      }
      // 左手抱住隻小狗公仔
      P.box(armL, 0xd7a86e, 0.3, 0.22, 0.4, 0.18, -0.8, -0.22);
      P.box(armL, 0xd7a86e, 0.22, 0.2, 0.2, 0.18, -0.62, -0.42);
      for (const s of [-1, 1]) P.box(armL, 0x8d6e63, 0.06, 0.12, 0.06, 0.18 + s * 0.08, -0.52, -0.42);
      P.box(armL, 0x212121, 0.05, 0.05, 0.02, 0.18, -0.64, -0.53);
    },
  });
  // 🎁 Mystery Trader
  return humanoid({
    hipY: 0.75, bodyH: 1.05, bodyW: 0.86,
    dress({ P, body, legL, legR, head, armL, armR, torsoY, hipY, bodyH }) {
      const cloak = 0x4527a0, cloakD = 0x2a1660, star = [2.4, 2.1, 0.8];
      for (const l of [legL, legR]) {
        P.box(l, cloakD, 0.3, hipY, 0.34, 0, -hipY / 2, 0);
        P.box(l, 0x1a1030, 0.36, 0.2, 0.44, 0, -hipY + 0.1, -0.04);
      }
      P.box(body, cloak, 0.92, bodyH + 0.2, 0.6, 0, torsoY - 0.1, 0);
      P.box(body, 0xffc94a, 0.94, 0.08, 0.62, 0, hipY + 0.05, 0);
      for (const [x, y] of [[-0.25, 0.3], [0.2, -0.1], [-0.1, -0.35], [0.3, 0.32]]) P.box(body, 0, 0.07, 0.07, 0.02, x, torsoY + y, -0.31, { rz: PI / 4, glow: star });
      // 背住一袋發光禮物
      P.box(body, 0xb71c1c, 0.8, 0.8, 0.6, 0, torsoY + 0.1, 0.6);
      P.box(body, 0xffc94a, 0.82, 0.08, 0.62, 0, torsoY + 0.1, 0.6);
      P.box(body, 0xffc94a, 0.08, 0.82, 0.62, 0, torsoY + 0.1, 0.6);
      P.box(body, 0, 0.2, 0.14, 0.2, 0, torsoY + 0.58, 0.6, { glow: [2.6, 0.6, 2.2] });
      // 頭：兜帽 + 狐狸面具（友善）
      P.box(head, cloak, 0.72, 0.7, 0.7, 0, 0.36, 0.02);
      P.box(head, 0xfff3e0, 0.56, 0.48, 0.06, 0, 0.3, -0.33); // 面具
      P.box(head, 0xff7043, 0.56, 0.16, 0.07, 0, 0.5, -0.335);
      for (const s of [-1, 1]) {
        P.box(head, 0xff7043, 0.14, 0.2, 0.08, s * 0.22, 0.78, -0.2, { rz: s * -0.3 }); // 狐狸耳
        P.box(head, 0, 0.12, 0.06, 0.02, s * 0.13, 0.34, -0.37, { glow: [2.6, 1.8, 0.5] });
      }
      P.box(head, 0x212121, 0.08, 0.06, 0.04, 0, 0.2, -0.37);
      for (const [a, s] of [[armL, -1], [armR, 1]]) {
        P.box(a, cloak, 0.3, 0.92, 0.32, s * 0.02, -0.4, 0);
        P.box(a, 0x1a1030, 0.26, 0.18, 0.28, s * 0.02, -0.9, 0);
      }
      // 右手攞住一粒浮住嘅問號水晶球
      P.box(armR, 0, 0.22, 0.22, 0.22, 0.04, -1.18, -0.14, { rx: 0.6, rz: 0.6, glow: [1.4, 0.8, 2.6] });
    },
  });
}

// ---------- 攤位（本地：+z = 後面；櫃枱前面向 -z = 客人嗰邊）----------
// 每個攤位一個 Group（可以縮放做「彈出嚟」動畫）；回傳撞牆箱（本地）
const STALL_STYLE = {
  golem: { roof: [0x5f9a35, 0xe8f5e9], banner: '#2e7d32', border: '#9cff6b', title: '🗿 GOLEMS', sub: 'Golem Villager' },
  warden: { roof: [0x1e88e5, 0xe3f2fd], banner: '#0d47a1', border: '#7fdcff', title: '🛡️ BUNKER GEAR', sub: 'Warden Trader' },
  pets: { roof: [0xec407a, 0xfff1f6], banner: '#ad1457', border: '#ff9ccf', title: '🐾 PETS', sub: 'Pet Seller' },
  mystery: { roof: [0x5e35b1, 0xffd54f], banner: '#311b92', border: '#ffd54f', title: '🎁 MYSTERY', sub: 'Mystery Trader' },
};
export function buildStall(kind, group) {
  const st = STALL_STYLE[kind];
  const B = createBuilder();
  const W = 4.4;
  const hw = W / 2;
  // 櫃枱
  B.box('wood', -hw, hw, 0, 1.05, -1.75, -0.95, 0x9b7247);
  B.box('wood', -hw - 0.05, hw + 0.05, 1.05, 1.15, -1.85, -0.85, 0x6e4a2c);
  B.box('snow', -hw - 0.05, hw + 0.05, 1.15, 1.22, -1.85, -0.85, 0xffffff);
  // 柱 + 條紋布篷（兩種顏色一條條）
  for (const sx of [-1, 1]) for (const z of [-1.7, 0.9]) B.box('wood', sx * hw - 0.1, sx * hw + 0.1, 0, 2.9, z - 0.1, z + 0.1, 0x6e4a2c);
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const x0 = -hw - 0.2 + (i * (W + 0.4)) / stripes;
    const g = new THREE.BoxGeometry((W + 0.4) / stripes, 0.08, 3.2);
    B.geo('paint', g, x0 + (W + 0.4) / stripes / 2, 3.05, -0.4, st.roof[i % 2], { rx: -0.22 });
  }
  for (let i = 0; i < stripes; i++) {
    const x0 = -hw - 0.2 + (i * (W + 0.4)) / stripes;
    B.geo('paint', new THREE.BoxGeometry((W + 0.4) / stripes, 0.36, 0.06), x0 + (W + 0.4) / stripes / 2, 2.62, -2.0, st.roof[(i + 1) % 2]); // 布篷前面嘅花邊
  }
  B.geo('snow', new THREE.BoxGeometry(W + 0.5, 0.12, 3.0), 0, 3.24, -0.35, 0xffffff, { rx: -0.22 });
  // 後面嘅貨架 + 細燈串
  B.box('wood', -hw + 0.3, hw - 0.3, 0, 1.9, 0.7, 1.0, 0x8a6440);
  B.box('wood', -hw + 0.3, hw - 0.3, 1.1, 1.16, 0.4, 1.0, 0x6e4a2c);
  for (let i = 0; i < 9; i++) {
    const x = -hw + (i / 8) * W;
    B.geo('glow', new THREE.SphereGeometry(0.07, 6, 4), x, 2.48 - Math.sin((i / 8) * PI) * 0.18, -1.98, [[2.6, 0.5, 0.5], [2.6, 2.2, 0.6], [0.5, 2.4, 0.8], [0.6, 1.4, 2.8]][i % 4]);
  }
  // 櫃枱上面嘅貨（每種攤位唔同）
  if (kind === 'golem') {
    for (const [x, c] of [[-1.4, [0.5, 2.4, 0.7]], [-0.5, [2.6, 1.6, 0.6]], [1.2, [0.5, 1.9, 2.6]]]) {
      B.box('cobble', x - 0.25, x + 0.25, 1.22, 1.52, -1.55, -1.1, 0x8d8f9a);
      B.geo('glow', new THREE.OctahedronGeometry(0.13, 0), x, 1.7, -1.32, c, { sy: 1.6 });
    }
  } else if (kind === 'warden') {
    B.box('paint', -1.6, -0.9, 1.22, 1.38, -1.6, -1.05, 0xffb300); // 📡
    B.box('dark', -1.3, -1.26, 1.38, 1.8, -1.35, -1.31, 0x2b2f36);
    B.geo('glow', new THREE.SphereGeometry(0.06, 6, 4), -1.28, 1.84, -1.33, [2.6, 0.4, 0.4]);
    B.box('wood', 0.2, 1.7, 1.25, 1.31, -1.45, -1.37, 0x8a6440); // 🪏 平放
    B.box('metal', 1.6, 2.0, 1.22, 1.28, -1.6, -1.2, 0xdfe7ef);
    B.box('hazard', 0.4, 1.0, 1.22, 1.5, -1.65, -1.25, 0xffffff); // 工具箱
  } else if (kind === 'pets') {
    for (const [x, c] of [[-1.3, 0xff8fb1], [0, 0x80deea], [1.3, 0xffd54f]]) { // 寵物籃（有墊）
      B.box('wood', x - 0.4, x + 0.4, 1.22, 1.45, -1.65, -1.1, 0xb98b5e);
      B.box('paint', x - 0.33, x + 0.33, 1.45, 1.5, -1.6, -1.15, c);
    }
    B.geo('glow', new THREE.SphereGeometry(0.1, 6, 4), 1.9, 1.4, -1.3, [2.6, 0.6, 1.2]); // 心心
  } else {
    for (const [x, c, s] of [[-1.4, 0xd32f2f, 0.45], [-0.6, 0x43a047, 0.35], [0.6, 0x1e88e5, 0.5], [1.4, 0xffc94a, 0.3]]) { // 一堆神秘禮物
      B.box('paint', x - s / 2, x + s / 2, 1.22, 1.22 + s, -1.5 - s / 2, -1.5 + s / 2, c);
      B.box('paint', x - 0.04, x + 0.04, 1.22, 1.24 + s, -1.5 - s / 2 - 0.01, -1.5 + s / 2 + 0.01, 0xfff3c4);
    }
    B.geo('glow', new THREE.OctahedronGeometry(0.16, 0), 0, 1.8, -1.35, [1.6, 0.9, 2.8], { sy: 1.3 });
  }
  B.build(group);
  // 頂牌（兩面都有字）
  const sign = plainSign(3.2, 0.8, [st.title, st.sub], { bg: st.banner, border: st.border, glow: 1.35 });
  sign.position.set(0, 3.7, -1.9);
  sign.rotation.y = PI;
  group.add(sign);
  return [{ x0: -hw - 0.05, x1: hw + 0.05, y0: 0, y1: 1.2, z0: -1.85, z1: -0.85 }];
}

// ---------- 🛷 雪橇（商隊拖住嘅貨）----------
export function buildSled(group) {
  const B = createBuilder();
  for (const s of [-1, 1]) {
    B.box('metal', -2.4, 2.4, 0, 0.12, s * 1.0 - 0.08, s * 1.0 + 0.08, 0xc9a227);
    B.geo('metal', new THREE.TorusGeometry(0.4, 0.07, 5, 10, PI / 2), -2.4, 0.4, s * 1.0, 0xc9a227, { rx: 0, ry: 0, rz: PI });
  }
  B.box('wood', -2.2, 2.2, 0.12, 0.5, -1.1, 1.1, 0x8a4b2a);
  B.box('paint', -2.2, 2.2, 0.5, 0.62, -1.15, 1.15, 0xc62828);
  // 一堆貨：木箱、禮物、符文水晶
  B.box('wood', -1.6, -0.6, 0.62, 1.5, -0.8, 0.2, 0x9b7247);
  B.box('wood', -0.4, 0.6, 0.62, 1.3, -0.2, 0.8, 0xb98b5e);
  B.box('paint', 0.8, 1.6, 0.62, 1.4, -0.9, -0.1, 0x43a047);
  B.box('paint', 1.15, 1.25, 0.62, 1.42, -0.92, -0.08, 0xfff3c4);
  B.box('snow', -1.65, -0.55, 1.5, 1.6, -0.85, 0.25, 0xffffff);
  B.geo('glow', new THREE.OctahedronGeometry(0.22, 0), 0.1, 1.6, 0.3, [0.5, 2.4, 0.7], { sy: 1.6 });
  B.geo('glow', new THREE.OctahedronGeometry(0.16, 0), 1.3, 1.6, 0.6, [1.6, 0.9, 2.8], { sy: 1.6 });
  B.build(group);
}
