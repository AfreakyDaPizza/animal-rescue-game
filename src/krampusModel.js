// 😈 KRAMPUS 嘅 3D 樣（Issue #33，小朋友 2026-12-06 俾咗張圖：「make the design of the krampus the same as this pic」）
// 張圖：Lego／方塊款 —— 紅色斗篷帽（白毛邊）、黑色塊面 + 發黃光嘅嬲眼、頭頂兩粒紅白薄荷糖角（掛金鈴）、
// 紅色長袍（綠色 + 金色花紋片、金雪花、心口紅色蝴蝶結、啡色皮帶）、金色膊頭（紅寶石）、黑手套（金袖口、金鈴）、
// 紅白間條（拐杖糖）腳、背後好長嘅紅披風（白毛邊，飄起）
// 用法：const k = buildKrampusModel(); k.g（面向 -z）、k.animate(t)、k.eyes（發光物料）、k.cape
import * as THREE from 'three';

const PI = Math.PI;
const std = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...extra });
const glow = (c, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
const RED = std(0xc62828);
const RED2 = std(0x9e1b1b);
const WHITE = std(0xf5f5f5, { roughness: 0.8 });
const GOLD = std(0xffc61a, { metalness: 0.55, roughness: 0.3, emissive: 0x6d4c00, emissiveIntensity: 0.35 });
const GREEN = std(0x2e9e3e);
const BLACK = std(0x141414, { roughness: 0.4 });
const BROWN = std(0x6d4c2f);
function box(parent, w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = true;
  parent.add(b);
  return b;
}
function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
// 薄荷糖（紅白旋渦）：一塊圓餅，正反兩面貼 canvas 紋
let pepTex = null;
function peppermintTex() {
  if (pepTex) return pepTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#ffffff' : '#e53935';
    x.beginPath();
    x.moveTo(64, 64);
    x.arc(64, 64, 62, (i / 8) * PI * 2, ((i + 1) / 8) * PI * 2 + 0.15);
    x.closePath();
    x.fill();
  }
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(64, 64, 10, 0, PI * 2);
  x.fill();
  pepTex = new THREE.CanvasTexture(c);
  pepTex.colorSpace = THREE.SRGBColorSpace;
  return pepTex;
}
// 金色雪花紋（貼喺綠片上面）
function snowflake(parent, x, y, z, s = 0.22) {
  const g = pivot(parent, x, y, z);
  for (let k = 0; k < 3; k++) box(g, s, 0.04, 0.03, GOLD, 0, 0, 0).rotation.z = (k / 3) * PI;
  return g;
}

export function buildKrampusModel() {
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const eyeM = glow(0xffd600, 3);

  // ---- 腳（紅白間條）----
  const legs = [-1, 1].map((s) => {
    const l = pivot(root, s * 0.32, 1.5, 0);
    for (let i = 0; i < 6; i++) box(l, 0.36, 0.25, 0.38, i % 2 ? WHITE : RED, 0, -0.12 - i * 0.25, 0);
    box(l, 0.42, 0.22, 0.55, BLACK, 0, -1.45, -0.08); // 鞋
    return l;
  });

  // ---- 長袍身 ----
  const body = pivot(root, 0, 1.5, 0);
  box(body, 1.25, 1.7, 0.75, RED, 0, 0.85, 0); // 主身
  // 下擺（闊啲，蓋住條腳上半截，前面開叉見到間條腳）
  for (const s of [-1, 1]) {
    box(body, 0.48, 0.9, 0.85, RED, s * 0.42, -0.25, 0);
    box(body, 0.1, 0.9, 0.86, GOLD, s * 0.2, -0.25, 0); // 金邊
    box(body, 0.48, 0.12, 0.88, WHITE, s * 0.42, -0.72, 0); // 白毛邊
  }
  // 綠色 + 金色花紋片（前面兩條直片）
  for (const s of [-1, 1]) {
    box(body, 0.32, 1.5, 0.06, GREEN, s * 0.42, 0.7, -0.39);
    box(body, 0.05, 1.5, 0.07, GOLD, s * 0.6, 0.7, -0.39);
    for (let k = 0; k < 3; k++) snowflake(body, s * 0.42, 0.2 + k * 0.48, -0.43);
  }
  box(body, 1.3, 0.16, 0.8, BROWN, 0, 0.2, 0); // 皮帶
  box(body, 0.22, 0.2, 0.06, GOLD, 0, 0.2, -0.41); // 皮帶扣
  // 心口紅蝴蝶結
  const bow = pivot(body, 0, 1.3, -0.42);
  for (const s of [-1, 1]) {
    const w = box(bow, 0.34, 0.24, 0.08, RED2, s * 0.2, 0, 0);
    w.rotation.z = s * 0.25;
    box(bow, 0.12, 0.3, 0.06, RED2, s * 0.08, -0.25, 0).rotation.z = s * 0.3;
  }
  box(bow, 0.14, 0.14, 0.1, GOLD, 0, 0, -0.02);
  // 金膊頭 + 紅寶石
  for (const s of [-1, 1]) {
    box(body, 0.5, 0.22, 0.85, GOLD, s * 0.65, 1.7, 0);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glow(0xff1744, 1.6));
    gem.position.set(s * 0.72, 1.85, -0.3);
    body.add(gem);
  }

  // ---- 手（黑手套、金袖口、掛金鈴）----
  const arms = [-1, 1].map((s) => {
    const a = pivot(body, s * 0.78, 1.55, 0);
    box(a, 0.34, 0.95, 0.38, RED, 0, -0.45, 0);
    box(a, 0.4, 0.14, 0.44, WHITE, 0, -0.9, 0);
    box(a, 0.38, 0.12, 0.42, GOLD, 0, -1.0, 0);
    box(a, 0.36, 0.38, 0.4, BLACK, 0, -1.25, 0); // 手套
    for (let f = 0; f < 3; f++) box(a, 0.08, 0.2, 0.1, BLACK, (f - 1) * 0.11, -1.5, -0.08);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), GOLD);
    bell.position.set(s * 0.22, -1.05, 0);
    a.add(bell);
    return a;
  });

  // ---- 頭：紅斗篷帽（白毛邊）+ 黑面 + 黃眼 ----
  const head = pivot(body, 0, 2.15, -0.05);
  box(head, 0.95, 0.9, 0.95, RED, 0, 0.1, 0.05);
  box(head, 0.75, 0.35, 0.7, RED, 0, 0.62, 0.1); // 帽頂
  box(head, 0.72, 0.62, 0.1, BLACK, 0, -0.02, -0.44); // 黑面
  // 帽邊白毛（框住塊面）
  box(head, 1.0, 0.14, 0.12, WHITE, 0, 0.38, -0.47);
  for (const s of [-1, 1]) box(head, 0.14, 0.8, 0.12, WHITE, s * 0.45, 0.0, -0.47);
  box(head, 1.4, 0.2, 1.0, WHITE, 0, -0.42, 0.05); // 頸毛領
  const eyes = [-1, 1].map((s) => {
    const e = box(head, 0.18, 0.08, 0.04, eyeM, s * 0.17, 0.05, -0.5);
    e.rotation.z = -s * 0.35; // 嬲嬲眼（斜）
    return e;
  });
  // 薄荷糖角（兩邊斜上）+ 金鈴
  const pepM = new THREE.MeshStandardMaterial({ map: peppermintTex(), roughness: 0.3 });
  for (const s of [-1, 1]) {
    const stem = pivot(head, s * 0.35, 0.65, 0.1);
    stem.rotation.z = -s * 0.55;
    box(stem, 0.14, 0.55, 0.14, WHITE, 0, 0.25, 0);
    const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 24), [WHITE, pepM, pepM]);
    pep.rotation.x = PI / 2;
    pep.position.y = 0.75;
    stem.add(pep);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), GOLD);
    bell.position.set(s * 0.2, 0.25, 0);
    stem.add(bell);
    box(stem, 0.06, 0.2, 0.06, GOLD, s * 0.2, 0.4, 0);
  }

  // ---- 披風（背後，好長，飄）----
  const cape = pivot(body, 0, 1.9, 0.42);
  const capeSegs = [];
  let parent = cape;
  for (let i = 0; i < 6; i++) {
    const seg = pivot(parent, 0, i === 0 ? 0 : -0.62, 0);
    box(seg, 1.4 + i * 0.12, 0.64, 0.08, RED, 0, -0.31, 0);
    for (const s of [-1, 1]) box(seg, 0.12, 0.64, 0.1, WHITE, s * (0.76 + i * 0.06), -0.31, 0);
    capeSegs.push(seg);
    parent = seg;
  }
  box(capeSegs[5], 2.2, 0.14, 0.12, WHITE, 0, -0.66, 0);

  const animate = (t, moving = 0) => {
    eyeM.emissiveIntensity = 2.4 + Math.sin(t * 4) * 0.8;
    capeSegs.forEach((s, i) => (s.rotation.x = -(0.07 + Math.sin(t * 2.4 - i * 0.6) * (0.03 + i * 0.015) + i * 0.012))); // 負數 = 向後飄
    body.position.y = 1.5 + Math.sin(t * 1.6) * 0.04;
    legs[0].rotation.x = Math.sin(t * 5) * 0.5 * moving;
    legs[1].rotation.x = -legs[0].rotation.x;
    arms[0].rotation.x = -Math.sin(t * 5) * 0.4 * moving;
    arms[1].rotation.x = Math.sin(t * 5) * 0.4 * moving;
  };
  g.userData.height = 5.2;
  return { g, body, head, arms, legs, eyes, eyeM, cape, animate };
}
