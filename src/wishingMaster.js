// 🧙 WISHING MASTER（Issue #41，2027-01-02 小朋友：Dragon Wisher 改名做 Wishing Master，而且係一個人 —— 一個好好人嘅老伯伯）
// 原創方塊款（同遊戲入面嘅護林員／NPC 一樣方方地）：長長白鬍鬚、白眉、紅金色長袍、金腰帶、學者帽、揸住一支頂有翡翠明珠嘅木拐杖，
// 肩膊隔籬浮住一條迷你翡翠龍（用返 dragonModels.js 嘅 Wisher 長龍，縮到好細，喺佢身邊兜圈）。
// 動作：呼吸、個頭望住你、摸鬍鬚、揮手（你行近佢會揮多啲）、迷你龍飛嚟飛去。面向 -z。
// buildWishingMaster() → { group, animate(t, { look, near }) }；look = 本地座標嘅目標（玩家眼睛）

import * as THREE from 'three';
import { buildWisherDragon } from './dragonModels.js';

const PI = Math.PI;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...o });
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(parent, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const piv = (parent, x = 0, y = 0, z = 0) => {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
};

export function buildWishingMaster() {
  const M = {
    robe: std(0xc0262a),
    robeDark: std(0x8e1417),
    gold: std(0xffc63d, { metalness: 0.7, roughness: 0.3, emissive: 0x6a4200, emissiveIntensity: 0.4 }),
    goldGlow: std(0xffe08a, { metalness: 0.4, roughness: 0.3, emissive: 0xffb300, emissiveIntensity: 1.1 }),
    skin: std(0xf2c29b),
    cheek: std(0xf0958a),
    white: std(0xf7f5ef, { roughness: 0.85 }),
    whiteShade: std(0xdcd8cf, { roughness: 0.9 }),
    eye: std(0x2b1a12, { roughness: 0.3 }),
    shoe: std(0x3b2418),
    wood: std(0x7a4a26, { roughness: 0.8 }),
    jade: new THREE.MeshStandardMaterial({ color: 0x5dffb0, emissive: 0x19c47a, emissiveIntensity: 1.5, roughness: 0.15 }),
  };
  const group = new THREE.Group();
  const body = piv(group); // 成個人（呼吸）

  // ---- 腳 + 長袍 ----
  for (const s of [-1, 1]) box(body, M.shoe, 0.24, 0.14, 0.36, s * 0.17, 0.07, -0.04);
  box(body, M.robe, 0.96, 0.5, 0.66, 0, 0.38, 0); // 袍腳（闊啲）
  box(body, M.gold, 0.98, 0.08, 0.68, 0, 0.16, 0); // 金邊
  box(body, M.robe, 0.86, 0.6, 0.58, 0, 0.88, 0);
  box(body, M.gold, 0.1, 1.05, 0.02, 0, 0.66, -0.335); // 前面金色直紋
  for (let k = 0; k < 4; k++) box(body, M.goldGlow, 0.06, 0.06, 0.02, 0, 0.3 + k * 0.24, -0.345, 0, 0, PI / 4); // 金色雲紋點
  // ---- 身 ----
  const torso = piv(body, 0, 1.18, 0);
  box(torso, M.robe, 0.84, 0.68, 0.52, 0, 0.34, 0);
  box(torso, M.gold, 0.88, 0.14, 0.56, 0, 0.0, 0); // 腰帶
  box(torso, M.goldGlow, 0.16, 0.16, 0.06, 0, 0.0, -0.3); // 腰帶扣
  for (const s of [-1, 1]) {
    box(torso, M.gold, 0.08, 0.5, 0.03, s * 0.13, 0.42, -0.265, 0, 0, s * 0.45); // V 領金邊
    box(torso, M.robeDark, 0.05, 0.36, 0.03, s * 0.2, -0.22, -0.3); // 腰帶流蘇
  }
  box(torso, M.white, 0.2, 0.14, 0.03, 0, 0.6, -0.262); // 內衫
  // ---- 頭（pivot 喺條頸）----
  const head = piv(torso, 0, 0.7, 0);
  box(head, M.skin, 0.56, 0.54, 0.52, 0, 0.29, 0);
  box(head, M.skin, 0.12, 0.12, 0.08, 0, 0.27, -0.29); // 鼻
  for (const s of [-1, 1]) {
    box(head, M.eye, 0.08, 0.06, 0.02, s * 0.13, 0.35, -0.265);
    box(head, M.white, 0.18, 0.08, 0.06, s * 0.14, 0.43, -0.27, 0, 0, s * -0.18); // 粗白眉
    box(head, M.white, 0.08, 0.06, 0.05, s * 0.25, 0.41, -0.27, 0, 0, s * -0.5); // 眉尾
    box(head, M.cheek, 0.09, 0.06, 0.02, s * 0.19, 0.23, -0.262); // 紅面珠
    box(head, M.white, 0.1, 0.34, 0.44, s * 0.29, 0.22, 0.04); // 兩邊白頭髮
  }
  box(head, M.white, 0.58, 0.32, 0.1, 0, 0.2, 0.27); // 後面白頭髮
  // 鬍鬚（一層層，越落越窄）+ 八字鬚
  box(head, M.white, 0.42, 0.07, 0.08, 0, 0.19, -0.29);
  for (const s of [-1, 1]) box(head, M.white, 0.08, 0.2, 0.07, s * 0.2, 0.1, -0.29);
  const beard = piv(head, 0, 0.08, -0.22);
  box(beard, M.white, 0.5, 0.26, 0.2, 0, -0.08, 0);
  box(beard, M.whiteShade, 0.42, 0.26, 0.18, 0, -0.3, -0.02);
  box(beard, M.white, 0.32, 0.26, 0.16, 0, -0.52, -0.03);
  box(beard, M.whiteShade, 0.2, 0.22, 0.13, 0, -0.72, -0.03);
  box(beard, M.white, 0.1, 0.16, 0.1, 0, -0.88, -0.02);
  // 學者帽：紅金色 + 頂有粒金珠
  box(head, M.robeDark, 0.62, 0.12, 0.58, 0, 0.6, 0.02);
  box(head, M.gold, 0.64, 0.05, 0.6, 0, 0.55, 0.02);
  box(head, M.robe, 0.44, 0.16, 0.42, 0, 0.73, 0.02);
  box(head, M.goldGlow, 0.1, 0.1, 0.1, 0, 0.86, 0.02, 0, PI / 4, 0);
  // ---- 手（右手：摸鬍鬚／揮手；左手：揸拐杖）----
  const arms = [-1, 1].map((s) => {
    const sh = piv(torso, s * 0.54, 0.6, 0);
    box(sh, M.robe, 0.3, 0.3, 0.36, 0, -0.1, 0);
    const el = piv(sh, 0, -0.32, 0);
    box(el, M.robe, 0.34, 0.36, 0.38, 0, -0.12, 0); // 闊袖
    box(el, M.gold, 0.36, 0.07, 0.4, 0, -0.32, 0);
    const hand = piv(el, 0, -0.42, 0);
    box(hand, M.skin, 0.18, 0.18, 0.18, 0, -0.02, 0);
    return { sh, el, hand, s };
  });
  const [left, right] = arms; // s = -1 係左（模型面向 -z：左 = -x）
  // 拐杖（揸喺左手；頂有個捲 + 翡翠明珠）
  const staff = piv(left.hand, 0, -0.02, 0);
  box(staff, M.wood, 0.08, 2.3, 0.08, 0, 0.0, 0);
  box(staff, M.wood, 0.08, 0.3, 0.08, 0.1, 1.2, 0, 0, 0, -0.7);
  box(staff, M.wood, 0.08, 0.26, 0.08, 0.16, 1.38, 0, 0, 0, 0.6);
  box(staff, M.gold, 0.12, 0.08, 0.12, 0, 0.98, 0);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), M.jade);
  orb.position.set(0.02, 1.36, 0);
  staff.add(orb);
  for (let k = 0; k < 3; k++) box(staff, M.robe, 0.03, 0.22, 0.02, 0.0 + k * 0.03, 0.82, -0.05, 0, 0, (k - 1) * 0.2); // 紅絲帶

  // ---- 🐉 迷你翡翠龍（佢嘅龍仔拍檔）----
  const pet = buildWisherDragon();
  const petG = piv(group);
  pet.group.scale.setScalar(0.09);
  petG.add(pet.group);

  const look = new THREE.Vector3();
  let wave = 0; // 0…1 揮手有幾多
  let nextWave = 4;
  function animate(t, opts = {}) {
    body.scale.y = 1 + Math.sin(t * 1.6) * 0.012; // 呼吸
    torso.rotation.x = Math.sin(t * 1.6) * 0.015;
    // 個頭望住你（淨係左右 + 少少上下）
    let yaw = Math.sin(t * 0.35) * 0.25;
    let pitch = 0;
    if (opts.look) {
      look.copy(opts.look);
      yaw = Math.atan2(-look.x, -look.z);
      pitch = Math.atan2(look.y - 2.0, Math.hypot(look.x, look.z)) * 0.6;
    }
    head.rotation.y += (THREE.MathUtils.clamp(yaw, -0.9, 0.9) - head.rotation.y) * 0.1;
    head.rotation.x += (THREE.MathUtils.clamp(-pitch, -0.3, 0.35) - head.rotation.x) * 0.1;
    beard.rotation.x = Math.sin(t * 1.3) * 0.04;
    // 揮手（每 8 秒一次；你喺附近就 4 秒）
    if (t > nextWave) {
      nextWave = t + (opts.near ? 4.5 : 8.5);
      wave = 2.4; // 揮 2.4 秒
    }
    wave = Math.max(0, wave - (opts.dt || 1 / 60));
    const w = Math.min(1, wave * 3, (2.4 - wave) * 3 + 0.001);
    // 右手：揮手 or 摸鬍鬚
    const stroke = Math.sin(t * 2.2);
    // （轉 x 正數 = 隻手向前舉；右手轉 z 正數 = 向外）
    const rsx = 0.95 + stroke * 0.1; // 摸鬍鬚：手舉到下巴前面，上上落落
    const rex = 1.2 - stroke * 0.18;
    right.sh.rotation.set(rsx * (1 - w), 0, -0.38 * (1 - w) + 2.6 * w);
    right.el.rotation.set(rex * (1 - w) + 0.2 * w, 0, (Math.sin(t * 9) * 0.45 + 0.15) * w);
    // 左手：揸住拐杖（拐杖企直喺地）
    left.sh.rotation.set(0.35, 0, -0.2);
    left.el.rotation.set(0.55, 0, 0.1);
    staff.rotation.set(-0.9, 0, 0.1);
    orb.rotation.y = t;
    // 迷你龍：喺右邊膊頭隔籬飄住兜細圈
    const a = t * 0.9;
    petG.position.set(0.95 + Math.cos(a) * 0.3, 1.55 + Math.sin(t * 1.7) * 0.1, 0.1 + Math.sin(a) * 0.3);
    petG.rotation.y = -a + PI;
    pet.animate(t, { look: null });
  }
  animate(0.001);
  return { group, animate, head };
}
