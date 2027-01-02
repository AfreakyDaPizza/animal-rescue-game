// 🎆 New Year 2027（Issue #41）模型：📜 Resolution List 卷軸（5 種顏色，共用 geometry／物料）
// （🧙 Wishing Master + 🐲 騎嘅龍 2027-01-02 重做咗，搬咗去 src/dragonModels.js）

import * as THREE from 'three';
import { RES_KINDS } from './data/newYear.js';

const PI = Math.PI;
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
