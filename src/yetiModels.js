// 🦍 Yeti、🐋 Humpyeti、🧊 Icrohe 嘅 3D 樣（Issue #33，淨係模型；玩法喺 src/yetiQuest.js）
// 慣例同其他寵物一樣：面向 -z；userData.animate(t, moving)、userData.height、userData.move
// - buildYetiModel()：好大隻嘅雪人怪（白長毛、藍面、冰角、發藍光眼、長手）→ 實驗室式 rig：{ g, arms, legs, head, body }
// - buildHumpyetiModel()：🐋 座頭鯨 + 🦍 Yeti（小朋友：「humpyeit (humpback yeti combined)」）：鯨魚身、白毛背、長白鰭、Yeti 個面同角，喺雪上面「游」
// - buildIcroheModel()：🧊 冰旅人 Icrohe（毛帽斗篷、冰藍披風、提燈、冰杖）

import * as THREE from 'three';
import { box, pivot, ball, cuteEyes, spike, material } from './modelKit.js';

const PI = Math.PI;
const glow = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
const FUR = 0xf4f8fc;
const FUR2 = 0xdfe8f2;
const FUR3 = 0xc5d3e2;
const FACE = 0x5c8fc4; // 藍面
const FACE2 = 0x41709f;
const HORN = 0xcfe9ff;

// 一撮撮長毛（細長錐，向下）
function tufts(parent, n, rx, ry, rz, y, color, len = 0.35, seed = 1) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) {
    const a = r() * PI * 2;
    const h = (r() - 0.5) * 2 * ry;
    const k = Math.sqrt(Math.max(0, 1 - (h / ry) ** 2));
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.13, len * (0.7 + r() * 0.6), 6), material(color));
    m.position.set(Math.cos(a) * rx * k * 1.04, y + h - 0.08, Math.sin(a) * rz * k * 1.04);
    m.rotation.set(PI + (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5);
    parent.add(m);
  }
}

// ================= 🦍 YETI =================
export function buildYetiModel() {
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const eyeM = glow(0x40c4ff, 3);
  // 身
  const body = pivot(root, 0, 2.25, 0);
  ball(body, 1.05, 1.15, 0.85, FUR, 0, 0, 0);
  ball(body, 0.75, 0.8, 0.5, FUR2, 0, -0.1, -0.45); // 心口
  tufts(body, 70, 1.0, 1.0, 0.8, 0, FUR, 0.6, 3);
  // 頭（駝背，向前）
  const head = pivot(body, 0, 1.15, -0.35);
  ball(head, 0.62, 0.6, 0.58, FUR, 0, 0, 0);
  tufts(head, 18, 0.55, 0.45, 0.5, 0.1, FUR, 0.3, 7);
  ball(head, 0.42, 0.38, 0.2, FACE, 0, -0.08, -0.46); // 藍面
  ball(head, 0.26, 0.16, 0.16, FACE2, 0, -0.27, -0.55); // 嘴
  box(head, 0.36, 0.05, 0.04, 0x1a2a3a, 0, -0.3, -0.66, 0.3); // 口
  for (const s of [-1, 1]) {
    // 牙
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), material(0xffffff));
    tooth.position.set(s * 0.1, -0.27, -0.67);
    tooth.rotation.x = PI;
    head.add(tooth);
    // 發光眼 + 眉
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeM);
    e.position.set(s * 0.16, 0.02, -0.6);
    head.add(e);
    box(head, 0.2, 0.06, 0.08, FACE2, s * 0.16, 0.13, -0.6, 0.3).rotation.z = s * 0.3;
    // 冰角（向上彎）
    const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.95, 6), glow(HORN, 0.7));
    h1.position.set(s * 0.5, 0.5, 0.05);
    h1.rotation.z = -s * 0.6;
    head.add(h1);
  }
  // 手（好長，去到膝頭）
  const arms = [-1, 1].map((s) => {
    const a = pivot(body, s * 1.05, 0.55, 0);
    ball(a, 0.42, 0.45, 0.42, FUR, 0, 0, 0); // 膊頭
    ball(a, 0.3, 0.9, 0.3, FUR, s * 0.12, -0.9, 0);
    tufts(a, 10, 0.3, 0.8, 0.3, -0.9, FUR2, 0.3, 11 + s);
    const hand = pivot(a, s * 0.15, -1.85, -0.05);
    ball(hand, 0.3, 0.28, 0.32, FACE, 0, 0, 0);
    for (let f = 0; f < 3; f++) ball(hand, 0.08, 0.14, 0.08, FACE2, (f - 1) * 0.12, -0.25, -0.15);
    a.userData.hand = hand;
    return a;
  });
  // 腳
  const legs = [-1, 1].map((s) => {
    const l = pivot(root, s * 0.5, 1.2, 0);
    ball(l, 0.38, 0.65, 0.4, FUR, 0, -0.5, 0);
    ball(l, 0.36, 0.16, 0.5, FACE, 0, -1.12, -0.12);
    tufts(l, 8, 0.36, 0.5, 0.36, -0.45, FUR3, 0.25, 21 + s);
    return l;
  });
  g.userData.animate = (t, moving) => {
    const w = Math.sin(t * 5) * moving;
    legs[0].rotation.x = w * 0.5;
    legs[1].rotation.x = -w * 0.5;
    arms[0].rotation.x = -w * 0.6;
    arms[1].rotation.x = w * 0.6;
    body.position.y = 2.25 + Math.abs(Math.sin(t * 5)) * 0.08 * moving + Math.sin(t * 1.5) * 0.03;
    head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - moving);
    eyeM.emissiveIntensity = 2.5 + Math.sin(t * 3) * 0.6;
  };
  g.userData.rig = { root, body, head, arms, legs };
  g.userData.height = 4.1;
  g.userData.move = 'walk';
  return g;
}

// ================= 🐋 HUMPYETI（Legendary）=================
export function buildHumpyetiModel() {
  const g = new THREE.Group();
  const root = pivot(g, 0, 0.95, 0);
  const SKIN = 0x8fb0d0; // 鯨魚灰藍（淺啲，雪地見到）
  const BELLY = 0xe9f1f8;
  const eyeM = glow(0x40c4ff, 2.6);
  // 鯨魚身（長）
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.78, 0.68, 1.55, SKIN, 0, 0, 0);
  ball(body, 0.66, 0.42, 1.35, BELLY, 0, -0.3, -0.05); // 白肚
  for (let i = 0; i < 6; i++) box(body, 0.9 - Math.abs(i - 2.5) * 0.08, 0.025, 0.04, 0xb8c8d8, 0, -0.58, -0.9 + i * 0.3, 0.2); // 肚坑紋（座頭鯨）
  // 背：Yeti 白長毛
  ball(body, 0.64, 0.36, 1.32, FUR, 0, 0.42, 0.05);
  for (let i = 0; i < 7; i++) ball(body, 0.3, 0.2, 0.28, i % 2 ? FUR : FUR2, (i % 2 ? 1 : -1) * 0.18, 0.66, -0.9 + i * 0.3); // 背脊一撮撮白毛
  // 頭（前面 -z）：Yeti 面 + 角
  const head = pivot(body, 0, 0.15, -1.35);
  ball(head, 0.62, 0.55, 0.55, SKIN, 0, 0, 0);
  ball(head, 0.5, 0.38, 0.4, FUR, 0, 0.25, 0.05); // 毛頭頂
  ball(head, 0.36, 0.3, 0.15, FACE, 0, -0.02, -0.46); // 藍面
  ball(head, 0.4, 0.12, 0.3, BELLY, 0, -0.32, -0.25); // 下巴
  for (let k = 0; k < 4; k++) ball(head, 0.05, 0.05, 0.05, 0x3f5f80, (k - 1.5) * 0.18, 0.2, -0.42); // 座頭鯨嘅小凸點
  cuteEyes(head, 0.15, 0.03, -0.58, 0.16, { iris: 0x29b6f6 });
  const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM);
  eyeGlow.position.set(0, 0.42, -0.4);
  head.add(eyeGlow);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 6), glow(HORN, 0.5));
    h.position.set(s * 0.32, 0.5, 0.05);
    h.rotation.z = -s * 0.55;
    head.add(h);
  }
  // 長胸鰭（座頭鯨招牌，白色）
  const fins = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.72, -0.15, -0.55);
    const m = ball(f, 0.95, 0.07, 0.25, BELLY, s * 0.9, 0, 0);
    m.rotation.y = s * 0.35;
    for (let k = 0; k < 4; k++) ball(f, 0.06, 0.05, 0.06, 0xb8c8d8, s * (0.4 + k * 0.38), 0.03, -0.12 + k * 0.03);
    return f;
  });
  // 尾 + 尾鰭
  const tail = pivot(body, 0, 0.05, 1.45);
  ball(tail, 0.4, 0.35, 0.65, SKIN, 0, 0, 0.3);
  const fluke = pivot(tail, 0, 0.05, 0.85);
  for (const s of [-1, 1]) {
    const f = ball(fluke, 0.6, 0.06, 0.3, SKIN, s * 0.48, 0, 0.12);
    f.rotation.y = -s * 0.35;
  }
  // 頭頂噴雪（細雪花）
  const spray = new THREE.Group();
  spray.position.set(0, 0.85, -1.0);
  body.add(spray);
  const flakes = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), glow(0xe1f5fe, 0.8));
    spray.add(m);
    flakes.push({ m, p: i / 10 });
  }
  g.userData.animate = (t, moving) => {
    const sp = moving ? 1 : 0.4;
    root.position.y = 0.95 + Math.sin(t * 2.2 * sp) * 0.18; // 喺雪上面浮下浮下
    body.rotation.x = Math.sin(t * 2.2 * sp) * 0.08;
    tail.rotation.x = Math.sin(t * 2.2 * sp - 1) * 0.3;
    fluke.rotation.x = Math.sin(t * 2.2 * sp - 1.8) * 0.4;
    fins[0].rotation.z = Math.sin(t * 2.2 * sp) * 0.35;
    fins[1].rotation.z = -Math.sin(t * 2.2 * sp) * 0.35;
    for (const f of flakes) {
      const k = (t * 0.6 + f.p) % 1;
      f.m.position.set(Math.sin(f.p * 20) * k * 0.4, k * 1.2, Math.cos(f.p * 20) * k * 0.3);
      f.m.scale.setScalar(1 - k);
    }
    eyeM.emissiveIntensity = 2 + Math.sin(t * 3) * 0.6;
  };
  g.userData.height = 2.3;
  g.userData.move = 'walk';
  g.scale.setScalar(1.3);
  return g;
}

// ================= 🧊 ICROHE（冰旅人 NPC）=================
export function buildIcroheModel() {
  const g = new THREE.Group();
  const CLOAK = 0x4fa3d9;
  const CLOAK2 = 0x2f6f9f;
  const furM = 0xf1ece4;
  // 腳 + 靴
  for (const s of [-1, 1]) {
    box(g, 0.28, 0.75, 0.3, 0x5d4037, s * 0.17, 0.38, 0, 0.3);
    box(g, 0.32, 0.2, 0.42, 0x3e2723, s * 0.17, 0.1, -0.05, 0.4);
  }
  // 披風身
  const body = pivot(g, 0, 1.25, 0);
  box(body, 0.85, 1.05, 0.55, CLOAK, 0, 0, 0, 0.3);
  box(body, 0.95, 0.18, 0.6, furM, 0, -0.5, 0, 0.5); // 毛邊
  box(body, 0.9, 0.22, 0.6, furM, 0, 0.45, 0, 0.5); // 毛領
  box(body, 0.12, 0.9, 0.04, CLOAK2, 0, -0.05, -0.29, 0.2);
  for (let k = 0; k < 3; k++) box(body, 0.08, 0.08, 0.04, 0xffd54f, 0, 0.25 - k * 0.25, -0.31, 0.4); // 鈕
  // 頭 + 毛帽斗篷
  const head = pivot(g, 0, 2.05, 0);
  ball(head, 0.3, 0.32, 0.3, 0xe0b48a, 0, 0, 0);
  cuteEyes(head, 0.11, 0.03, -0.27, 0.11, { iris: 0x4fc3f7 });
  box(head, 0.3, 0.12, 0.1, 0xeeeeee, 0, -0.16, -0.26, 0.5); // 白鬍
  ball(head, 0.4, 0.42, 0.4, CLOAK2, 0, 0.06, 0.16); // 帽（喺個頭後面，唔遮面）
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 20), material(furM));
  hoodRim.position.set(0, 0.02, -0.2);
  head.add(hoodRim);
  // 冰杖（右手）+ 提燈（左手）
  const staff = pivot(g, 0.55, 1.2, -0.1);
  box(staff, 0.08, 2.2, 0.08, 0x8d6e63, 0, 0, 0, 0.3);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glow(0x80d8ff, 2));
  crystal.position.y = 1.25;
  staff.add(crystal);
  box(g, 0.18, 0.55, 0.2, CLOAK, 0.5, 1.4, 0, 0.3);
  box(g, 0.18, 0.55, 0.2, CLOAK, -0.5, 1.4, 0, 0.3);
  const lantern = pivot(g, -0.55, 0.95, -0.15);
  box(lantern, 0.22, 0.28, 0.22, 0x37474f, 0, 0, 0, 0.2);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), glow(0x80d8ff, 2.4));
  lantern.add(lamp);
  g.userData.animate = (t) => {
    crystal.rotation.y = t * 1.5;
    crystal.position.y = 1.25 + Math.sin(t * 2) * 0.05;
    lantern.rotation.z = Math.sin(t * 1.6) * 0.12;
    head.rotation.y = Math.sin(t * 0.5) * 0.25;
    body.position.y = 1.25 + Math.sin(t * 1.4) * 0.015;
  };
  g.userData.height = 2.6;
  return g;
}

export const YETI_MODELS = { Humpyeti: buildHumpyetiModel };
