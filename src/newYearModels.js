// 🎆 New Year 2027（Issue #41）模型：🐉 Dragon Wisher（原創：翠綠金色嘅老龍，長龍鬚、白鬍鬚、揸住一卷願望卷軸）、
// 🐲 騎嘅龍（紅金色嘅細龍 + 馬鞍）、📜 Resolution List 卷軸（5 種顏色，共用 geometry／物料）
// 全部面向 -z。發光用 emissive（冇燈）。每個 build 回傳 { group, animate(t, k) }

import * as THREE from 'three';
import { RES_KINDS } from './data/newYear.js';

const PI = Math.PI;
const STD = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const G = {
  ball: new THREE.SphereGeometry(1, 16, 12),
  ballLo: new THREE.SphereGeometry(1, 9, 7),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  torus: new THREE.TorusGeometry(1, 0.08, 6, 24),
};
function m(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
function piv(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
function wingShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.8, 0.8, 2.0, 0.95);
  s.lineTo(1.75, 0.4);
  s.quadraticCurveTo(1.5, 0.2, 1.35, -0.05);
  s.quadraticCurveTo(1.1, -0.05, 0.95, -0.4);
  s.quadraticCurveTo(0.6, -0.25, 0.3, -0.5);
  s.lineTo(0, -0.15);
  return new THREE.ShapeGeometry(s, 8);
}
const WING = wingShape();

// 一條龍（scheme = 顏色；opts.wisher = 老龍款：白鬍鬚 + 卷軸；opts.saddle = 騎嘅龍）
export function buildDragon(scheme, { wisher = false, saddle = false } = {}) {
  const M = {
    body: STD(scheme.body, { roughness: 0.45 }),
    dark: STD(scheme.dark, { roughness: 0.5 }),
    belly: STD(scheme.belly, { metalness: 0.5, roughness: 0.35, emissive: scheme.belly, emissiveIntensity: 0.12 }),
    horn: STD(0xfff1c4, { metalness: 0.3, roughness: 0.3, emissive: 0x4a3a10, emissiveIntensity: 0.25 }),
    wing: STD(scheme.wing, { side: THREE.DoubleSide, roughness: 0.55, emissive: scheme.wing, emissiveIntensity: 0.28 }),
    eye: STD(0xffffff, { emissive: scheme.eye, emissiveIntensity: 2.2 }),
    pupil: STD(0x120800),
    beard: STD(0xf4f1ea, { roughness: 0.8 }),
    gold: STD(0xffc940, { metalness: 0.75, roughness: 0.28, emissive: 0x5a3a00, emissiveIntensity: 0.35 }),
  };
  const g = new THREE.Group();
  const rig = piv(g, 0, 0, 0);
  const body = piv(rig, 0, 1.2, 0);
  m(body, G.ball, M.body, 0, 0, 0, 0.8, 0.72, 1.3);
  m(body, G.ball, M.belly, 0, -0.22, -0.05, 0.66, 0.52, 1.15);
  for (let i = 0; i < 6; i++) m(body, G.cone4, M.gold, 0, 0.66 - Math.abs(i - 2.5) * 0.03, -0.9 + i * 0.36, 0.1, 0.3 - Math.abs(i - 2.5) * 0.04, 0.15, -0.35, PI / 4, 0);
  // 腳（飛嘅時候收埋）
  const legs = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const hip = piv(body, sx * 0.55, -0.35, sz * 0.62);
    m(hip, G.ball, M.body, 0, -0.18, 0, 0.26, 0.38, 0.3);
    m(hip, G.ball, M.dark, 0, -0.55, -0.08, 0.18, 0.14, 0.26);
    for (let c = -1; c <= 1; c++) m(hip, G.cone, M.horn, c * 0.08, -0.6, -0.34, 0.035, 0.14, 0.035, -PI / 2, 0, 0);
    legs.push(hip);
  }
  // 尾
  const tail = [];
  let tp = piv(body, 0, 0.05, 1.15);
  for (let i = 0; i < 7; i++) {
    const r = 0.36 * (1 - i / 8);
    m(tp, G.ball, i % 2 ? M.body : M.dark, 0, 0, 0.18, r, r * 0.9, r * 1.3);
    tail.push(tp);
    tp = piv(tp, 0, 0, 0.32);
  }
  m(tp, G.cone4, M.gold, 0, 0, 0.15, 0.2, 0.4, 0.06, PI / 2, PI / 4, 0);
  // 翼
  const wings = [];
  for (const s of [-1, 1]) {
    const sh = piv(body, s * 0.5, 0.5, -0.25);
    const mem = new THREE.Mesh(WING, M.wing);
    mem.scale.set(s, 1, 1);
    mem.rotation.x = -PI / 2 + 0.1;
    sh.add(mem);
    m(sh, G.cone, M.gold, s * 1.0, 0.05, -0.45, 0.05, 2.1, 0.05, 0, 0, s * -(PI / 2 - 0.45));
    wings.push({ sh, s });
  }
  // 頸 + 頭
  const neck = [];
  let np = piv(body, 0, 0.35, -1.0);
  for (let k = 0; k < 4; k++) {
    m(np, G.ball, k % 2 ? M.body : M.dark, 0, 0, -0.15, 0.26 - k * 0.015, 0.26 - k * 0.015, 0.3);
    m(np, G.ball, M.belly, 0, -0.12, -0.17, 0.18, 0.14, 0.22);
    neck.push(np);
    np = piv(np, 0, 0, -0.28);
  }
  const head = piv(np, 0, 0, -0.05);
  m(head, G.ball, M.body, 0, 0.05, -0.1, 0.34, 0.3, 0.4);
  m(head, G.box, M.body, 0, -0.02, -0.48, 0.34, 0.2, 0.42);
  m(head, G.ball, M.gold, 0, -0.04, -0.7, 0.16, 0.1, 0.08);
  const jaw = piv(head, 0, -0.12, -0.2);
  m(jaw, G.box, M.belly, 0, -0.04, -0.28, 0.28, 0.09, 0.4);
  for (const s of [-1, 1]) {
    m(head, G.ball, M.eye, s * 0.19, 0.12, -0.3, 0.085, 0.075, 0.06);
    m(head, G.ball, M.pupil, s * 0.22, 0.12, -0.35, 0.035, 0.05, 0.02);
    const horn = piv(head, s * 0.15, 0.24, 0);
    horn.rotation.set(0.95, 0, s * -0.3);
    m(horn, G.cone, M.horn, 0, 0.22, 0, 0.065, 0.46, 0.065);
    // 長龍鬚（兩條，會擺）
  }
  const whiskers = [];
  for (const s of [-1, 1]) {
    const w = piv(head, s * 0.16, -0.08, -0.66);
    const L = wisher ? 1.1 : 0.55;
    m(w, G.cyl, M.gold, s * L * 0.45, -0.08, 0, 0.018, L, 0.018, 0, 0, s * 1.35);
    whiskers.push({ w, s });
  }
  let scroll = null;
  if (wisher) {
    // 白鬍鬚 + 白眉
    m(jaw, G.cone, M.beard, 0, -0.3, -0.2, 0.16, 0.6, 0.12, PI, 0, 0);
    for (const s of [-1, 1]) m(head, G.cone, M.beard, s * 0.2, 0.24, -0.25, 0.05, 0.3, 0.05, -1.2, 0, s * 0.9);
    // 頭頂金冠 + 頸上紅彩帶
    m(head, G.torus, M.gold, 0, 0.32, -0.05, 0.18, 0.18, 0.18, PI / 2, 0, 0);
    for (let i = 0; i < 5; i++) m(head, G.cone4, M.gold, Math.cos((i / 5) * PI * 2) * 0.16, 0.42, -0.05 + Math.sin((i / 5) * PI * 2) * 0.16, 0.03, 0.14, 0.03);
    // 願望卷軸：揸喺前腳（擺喺心口前面、慢慢轉）
    scroll = piv(body, 0, -0.15, -1.15);
    const paper = STD(0xfff6dd, { roughness: 0.8, emissive: 0xffe9a8, emissiveIntensity: 0.3 });
    m(scroll, G.cyl, paper, 0, 0, 0, 0.12, 0.9, 0.12, 0, 0, PI / 2);
    for (const s of [-1, 1]) m(scroll, G.cyl, M.gold, s * 0.48, 0, 0, 0.15, 0.08, 0.15, 0, 0, PI / 2);
    const sheet = m(scroll, G.box, paper, 0, -0.35, -0.02, 0.8, 0.6, 0.02);
    sheet.material = paper;
  }
  if (saddle) {
    const leather = STD(0x6d3a1a, { roughness: 0.7 });
    m(body, G.box, leather, 0, 0.7, -0.1, 0.7, 0.14, 0.8);
    m(body, G.box, M.gold, 0, 0.78, -0.48, 0.5, 0.18, 0.08);
    m(body, G.box, STD(0xc62828, { roughness: 0.6 }), 0, 0.5, -0.1, 1.45, 0.06, 0.6); // 鞍布
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  const animate = (t, fly = 1) => {
    const f = Math.sin(t * (fly ? 5.5 : 1.6));
    wings.forEach(({ sh, s }) => {
      sh.rotation.z = s * (fly ? 0.15 + f * 0.6 : 0.5 + f * 0.08);
      sh.rotation.y = s * (fly ? -0.05 : -0.35);
    });
    body.position.y = 1.2 + (fly ? -f * 0.08 : Math.sin(t * 1.3) * 0.03);
    legs.forEach((l, i) => (l.rotation.x = fly ? 0.9 + Math.sin(t * 2 + i) * 0.05 : 0));
    tail.forEach((p, k) => {
      p.rotation.y = Math.sin(t * 2 - k * 0.6) * 0.12;
      p.rotation.x = fly ? 0.04 : -0.05;
    });
    neck.forEach((p, k) => (p.rotation.x = (k < 2 ? 0.28 : -0.2) + Math.sin(t * 1.4 - k * 0.5) * 0.05));
    head.rotation.x = -0.16 + Math.sin(t * 1.1) * 0.06;
    head.rotation.y = wisher ? Math.sin(t * 0.5) * 0.3 : 0;
    jaw.rotation.x = -(Math.max(0, Math.sin(t * 0.7)) ** 12) * 0.35;
    whiskers.forEach(({ w, s }) => (w.rotation.y = Math.sin(t * 2 + s) * 0.25));
    if (scroll) scroll.rotation.x = Math.sin(t * 0.9) * 0.08;
  };
  return { group: g, animate, head, body };
}

export const WISHER_SCHEME = { body: 0x1fa36b, dark: 0x0e6b45, belly: 0xffd54f, wing: 0x6fe3a8, eye: 0xffd54f };
export const MOUNT_SCHEME = { body: 0xd8342b, dark: 0x8e1a14, belly: 0xffc940, wing: 0xffa040, eye: 0xfff176 };

// ---- 📜 Resolution List 卷軸（5 種：共用 geometry，每種一個物料）----
const LIST_GEO = {
  roll: new THREE.CylinderGeometry(0.16, 0.16, 1.0, 10).rotateZ(PI / 2),
  sheet: new THREE.BoxGeometry(0.86, 0.9, 0.03),
  knob: new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10).rotateZ(PI / 2),
};
function iconTex(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff8e6';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = kind.color;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = kind.color;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(64, 54, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = '64px "Segoe UI Emoji","Noto Color Emoji","Apple Color Emoji",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind.emoji, 64, 56);
  ctx.fillStyle = '#8d6e63';
  for (let i = 0; i < 3; i++) ctx.fillRect(26, 92 + i * 9, 76 - i * 14, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let LIST_MATS = null;
function glowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export function listMats() {
  if (LIST_MATS) return LIST_MATS;
  const gt = glowTex();
  LIST_MATS = RES_KINDS.map((k) => ({
    sheet: new THREE.MeshStandardMaterial({ map: iconTex(k), roughness: 0.7, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0 }),
    roll: new THREE.MeshStandardMaterial({ color: k.color, roughness: 0.4, emissive: k.color, emissiveIntensity: 0.9 }),
    glow: new THREE.SpriteMaterial({ map: gt, color: k.color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
  }));
  return LIST_MATS;
}
// 一張卷軸（kindIndex 0–4）
export function buildList(kindIndex) {
  const mats = listMats()[kindIndex];
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const sheet = new THREE.Mesh(LIST_GEO.sheet, mats.sheet);
  sheet.position.y = -0.38;
  const top = new THREE.Mesh(LIST_GEO.roll, mats.roll);
  top.position.y = 0.1;
  const bot = new THREE.Mesh(LIST_GEO.roll, mats.roll);
  bot.position.y = -0.85;
  inner.add(sheet, top, bot);
  for (const s of [-1, 1]) {
    const kn = new THREE.Mesh(LIST_GEO.knob, mats.roll);
    kn.position.set(s * 0.55, 0.1, 0);
    inner.add(kn);
  }
  const glow = new THREE.Sprite(mats.glow);
  glow.scale.setScalar(3.2);
  glow.position.y = -0.38;
  glow.renderOrder = 3;
  g.add(glow);
  g.scale.setScalar(2.0);
  return { group: g, inner, glow };
}
