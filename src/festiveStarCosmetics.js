// 🌟 Festive Star Monarch 嘅外觀（小朋友 Issue #41，12-25）：價錢喺 src/data/festiveStar.js
//   🎁 buildFestiveChest()：Festive Chest（chests.js CHEST_TYPES.festiveChest）—— 午夜藍箱 + 金邊 + 正面金星 + 蓋頂星冠
//   💎 FESTIVE_GEAR_STYLES／FESTIVE_GEAR_MOTIFS：⭐ Star Remover、🪢 Star Lasso、🏮 Starlight Lantern、🎁 Festive Chest 圖示 + 手上 3D（gearArt.js 加入）
//   🧑 festiveOutfits(K)：🌟 Star Monarch Ranger（rangerOutfits.js 用佢嘅 kit 砌）
//   🦹 setBossFestive／animateFestive：👑 Festive Star Boss Skin（金星皇冠、背後星斗篷、身邊轉嘅星；cowboyBossSkin.js 輪）
// ⚠️ 唔可以 import gearArt.js／rangerOutfits.js／cowboyBossSkin.js／chests.js（佢哋 import 呢度）

import * as THREE from 'three';
import { short } from './format.js';
import { fitBoss } from './bossSkinFit.js';

const PI = Math.PI;
const TAU = PI * 2;

// 五角星（面向 +z，厚 depth）
const starCache = new Map();
export function starShapeGeo(r, depth = 0.04, inner = 0.45) {
  const key = `${r}|${depth}|${inner}`;
  if (starCache.has(key)) return starCache.get(key);
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + PI / 2;
    const rr = i % 2 ? r * inner : r;
    if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: depth * 0.3, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  starCache.set(key, g);
  return g;
}
// 午夜藍 + 金點星空貼圖（箱、斗篷、Boss 披風用）
let nightTex = null;
export function starryClothTexture() {
  if (nightTex) return nightTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#1a2160');
  g.addColorStop(1, '#0b0f33');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    x.fillStyle = r() < 0.75 ? 'rgba(255,255,255,0.9)' : 'rgba(255,214,90,0.95)';
    const z = r() < 0.15 ? 2 : 1;
    x.fillRect(r() * 128, r() * 128, z, z);
  }
  x.strokeStyle = 'rgba(255,214,90,0.35)';
  x.lineWidth = 1;
  x.beginPath();
  for (let i = 0; i < 5; i++) x.lineTo(20 + r() * 90, 20 + r() * 90);
  x.stroke();
  nightTex = new THREE.CanvasTexture(c);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = nightTex.wrapT = THREE.RepeatWrapping;
  return nightTex;
}

// ============================================================================================
// 🎁 FESTIVE CHEST（chests.js 用：{ g, lid, base, glowMat, innerGlow }）
// ============================================================================================
export function buildFestiveChest() {
  const g = new THREE.Group();
  const night = new THREE.MeshStandardMaterial({ map: starryClothTexture(), roughness: 0.55, metalness: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, roughness: 0.28, metalness: 0.85, emissive: 0x6a4500, emissiveIntensity: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb3122e, roughness: 0.45 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffd54f, emissiveIntensity: 2.0, roughness: 0.3 });
  const base = new THREE.Group();
  base.position.y = 0.32;
  g.add(base);
  const mb = (p, w, h, d, m, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  mb(base, 1.0, 0.6, 0.7, night, 0, 0, 0);
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) mb(base, 0.09, 0.64, 0.09, gold, x, 0, z);
  mb(base, 1.04, 0.07, 0.74, gold, 0, -0.28, 0);
  mb(base, 0.12, 0.62, 0.72, red, 0, 0, 0); // 紅絲帶
  const front = new THREE.Mesh(starShapeGeo(0.17, 0.05), glowMat);
  front.position.set(0, 0.02, -0.37);
  base.add(front);
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(starShapeGeo(0.11, 0.04), glowMat);
    st.position.set(s * 0.52, 0, 0);
    st.rotation.y = s * PI / 2;
    base.add(st);
  }
  // 蓋（後邊做軸）
  const lid = new THREE.Group();
  lid.position.set(0, 0.62, 0.35);
  g.add(lid);
  const lidBody = new THREE.Group();
  lidBody.position.set(0, 0, -0.35);
  lid.add(lidBody);
  mb(lidBody, 1.04, 0.2, 0.74, night, 0, 0.1, 0);
  mb(lidBody, 1.08, 0.05, 0.78, gold, 0, 0.02, 0);
  mb(lidBody, 0.12, 0.22, 0.76, red, 0, 0.1, 0);
  // 蓋頂：金星冠（五個尖 + 中間一粒大星）
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), gold);
    sp.position.set(Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.12);
    lidBody.add(sp);
  }
  const top = new THREE.Mesh(starShapeGeo(0.14, 0.05), glowMat);
  top.position.set(0, 0.42, 0);
  lidBody.add(top);
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  innerGlow.rotation.x = -PI / 2;
  innerGlow.position.y = 0.61;
  g.add(innerGlow);
  return { g, lid, base, glowMat, innerGlow };
}

// ============================================================================================
// 💎 GEAR 3D（快捷欄揀咗嗰陣拎喺手）
// ============================================================================================
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, ...o });
const G = (c, k = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
// ⭐ Star Remover：金色長柄 + 新月形雙叉鉗頭 + 柄頂一粒細星，鉗頭之間一點星光
export function buildRemoverModel() {
  const g = new THREE.Group();
  const gold = M(0xffd36b, { metalness: 0.85, roughness: 0.25 });
  const dark = M(0x1b2350, { roughness: 0.5 });
  const glow = G(0xfff3c4, 2.4);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.7, 8), dark);
  rod.position.y = 0.0;
  g.add(rod);
  for (const y of [-0.3, 0.12]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), gold);
    band.position.y = y;
    g.add(band);
  }
  for (const s of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 16, PI * 0.8), gold);
    claw.position.set(s * 0.06, 0.42, 0);
    claw.rotation.z = s > 0 ? -0.2 : PI + 0.2;
    g.add(claw);
  }
  const spark = new THREE.Mesh(starShapeGeo(0.06, 0.03), glow);
  spark.position.y = 0.48;
  g.add(spark);
  const pom = new THREE.Mesh(starShapeGeo(0.05, 0.03), gold);
  pom.position.y = -0.4;
  g.add(pom);
  g.userData.animate = (t) => {
    spark.rotation.z = t * 2;
    spark.scale.setScalar(0.8 + Math.sin(t * 6) * 0.25);
    glow.emissiveIntensity = 2 + Math.sin(t * 5) * 0.8;
  };
  return g;
}
// 🪢 Star Lasso：一圈發光金色繩 + 握柄 + 繩圈上掛一粒星
export function buildLassoModel() {
  const g = new THREE.Group();
  const rope = G(0xffd54f, 1.4);
  const grip = M(0x5d3a1a, { roughness: 0.8 });
  const glow = G(0xfff3c4, 2.6);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 6, 28), rope);
  loop.position.y = 0.3;
  g.add(loop);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 18), rope);
  coil.rotation.x = PI / 2;
  coil.position.y = -0.05;
  g.add(coil);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8), grip);
  h.position.y = -0.18;
  g.add(h);
  const star = new THREE.Mesh(starShapeGeo(0.08, 0.035), glow);
  star.position.y = 0.56;
  g.add(star);
  g.userData.animate = (t) => {
    loop.rotation.y = t * 3;
    star.rotation.y = -t * 2;
  };
  return g;
}
// 🏮 Starlight Lantern：金框 + 午夜藍玻璃 + 入面一粒轉緊嘅星
export function buildStarLanternModel() {
  const g = new THREE.Group();
  const gold = M(0xffd36b, { metalness: 0.85, roughness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x3a4bb0, transparent: true, opacity: 0.45, roughness: 0.1, emissive: 0x1a237e, emissiveIntensity: 0.6 });
  const glow = G(0xffe082, 2.6);
  for (const y of [-0.18, 0.18]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 6), gold);
    cap.position.y = y;
    g.add(cap);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.025), gold);
    bar.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
    g.add(bar);
  }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 6), glass);
  g.add(body);
  const star = new THREE.Mesh(starShapeGeo(0.09, 0.04), glow);
  g.add(star);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 14), gold);
  ring.position.y = 0.26;
  g.add(ring);
  g.userData.animate = (t) => {
    star.rotation.y = t * 1.8;
    glow.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.6;
    g.rotation.z = Math.sin(t * 2) * 0.1;
  };
  return g;
}

export const FESTIVE_GEAR_STYLES = {
  starRemover: { body: ['#fff8e1', '#ffd54f', '#1b2350'], glow: '#ffd54f', accent: '#ffffff', motif: 'starRemover', noShard: true, model: buildRemoverModel },
  starLasso: { body: ['#fff8e1', '#ffd54f', '#5d3a1a'], glow: '#ffe082', accent: '#ffffff', motif: 'starLasso', noShard: true, model: buildLassoModel },
  starLantern: { body: ['#c5cae9', '#3a4bb0', '#0b0f33'], glow: '#ffe082', accent: '#ffd54f', motif: 'starLantern', noShard: true, model: buildStarLanternModel },
  festiveChest: { body: ['#c5cae9', '#1a2160', '#0b0f33'], glow: '#ffd54f', accent: '#ffd54f', motif: 'festiveChest', noShard: true, model: () => {
    const c = buildFestiveChest();
    const g = new THREE.Group();
    c.g.scale.setScalar(0.42);
    c.g.position.y = -0.2;
    g.add(c.g);
    g.userData.animate = (t) => {
      g.rotation.y = Math.sin(t * 1.2) * 0.4;
      c.glowMat.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.6;
    };
    return g;
  } },
};

// 2D 圖示（gearArt.js MOTIFS：back / front，畫布 256）
function star2d(c, x, y, r, fill, glow = fill, inner = 0.45) {
  c.save();
  c.fillStyle = fill;
  c.shadowColor = glow;
  c.shadowBlur = r * 0.8;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - PI / 2;
    const rr = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.restore();
}
const dust = (c, n, seed, cols) => {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) star2d(c, 20 + r() * 216, 20 + r() * 216, 4 + r() * 5, cols[i % cols.length]);
};
export const FESTIVE_GEAR_MOTIFS = {
  starRemover: {
    back(c) { dust(c, 8, 11, ['#ffe082', '#ffffff']); },
    front(c) {
      c.save();
      c.translate(128, 132);
      c.rotate(-0.6);
      c.fillStyle = '#1b2350';
      c.fillRect(-9, -20, 18, 120);
      c.fillStyle = '#ffd36b';
      c.fillRect(-12, 40, 24, 12);
      c.fillRect(-12, -10, 24, 10);
      c.strokeStyle = '#ffd36b';
      c.lineWidth = 10;
      c.lineCap = 'round';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * 16, -52, 30, s > 0 ? PI * 0.9 : PI * 0.1, s > 0 ? PI * 1.75 : PI * 1.25 + PI, s < 0);
        c.stroke();
      }
      star2d(c, 0, -70, 24, '#fff8e1', '#ffd54f');
      c.restore();
    },
  },
  starLasso: {
    back(c) { dust(c, 7, 23, ['#ffe082', '#ffffff']); },
    front(c) {
      c.save();
      c.strokeStyle = '#ffd54f';
      c.shadowColor = '#ffd54f';
      c.shadowBlur = 14;
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(128, 110, 70, 46, -0.2, 0, TAU);
      c.stroke();
      c.beginPath();
      c.moveTo(92, 146);
      c.quadraticCurveTo(70, 200, 110, 226);
      c.stroke();
      c.restore();
      c.fillStyle = '#5d3a1a';
      c.fillRect(100, 214, 30, 22);
      star2d(c, 186, 74, 26, '#fff8e1', '#ffd54f');
    },
  },
  starLantern: {
    back(c) {
      const g = c.createRadialGradient(128, 136, 10, 128, 136, 110);
      g.addColorStop(0, 'rgba(255,224,130,0.8)');
      g.addColorStop(1, 'rgba(255,224,130,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    },
    front(c) {
      c.save();
      c.translate(128, 140);
      c.fillStyle = '#ffd36b';
      c.fillRect(-60, -74, 120, 16);
      c.fillRect(-60, 62, 120, 16);
      c.fillStyle = 'rgba(58,75,176,0.85)';
      c.fillRect(-50, -58, 100, 120);
      c.fillStyle = '#ffd36b';
      for (const x of [-60, -10, 40]) c.fillRect(x, -62, 20, 128);
      star2d(c, 0, 2, 34, '#fff8e1', '#ffd54f');
      c.strokeStyle = '#ffd36b';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, -88, 18, PI, 0);
      c.stroke();
      c.restore();
    },
  },
  festiveChest: {
    back(c) { dust(c, 8, 41, ['#ffd54f', '#ffffff', '#ff5252']); },
    front(c) {
      c.save();
      c.translate(128, 150);
      c.fillStyle = '#1a2160';
      c.fillRect(-88, -36, 176, 96);
      c.fillStyle = '#121845';
      c.fillRect(-94, -76, 188, 44);
      c.fillStyle = '#ffd36b';
      for (const x of [-94, 78]) c.fillRect(x, -76, 16, 136);
      c.fillRect(-94, -40, 188, 8);
      c.fillStyle = '#b3122e';
      c.fillRect(-8, -76, 16, 136);
      star2d(c, 0, 12, 30, '#fff3c4', '#ffd54f');
      star2d(c, 0, -104, 22, '#ffd54f', '#ffd54f');
      c.restore();
    },
  },
};

// ============================================================================================
// 🧑 RANGER OUTFIT（rangerOutfits.js：Object.assign(OUTFITS, festiveOutfits({...})))
// ============================================================================================
export function festiveOutfits(K) {
  const { mat, glowF, metal, tex, T, ARMS, belt, gloves, boots, cape, particles, SKIN } = K;
  return {
    // 🌟 STAR MONARCH：午夜藍星空長袍 + 金邊、五角金星皇冠、心口發光大星、金肩甲、星空披風、身邊三粒金星轉
    starMonarch: {
      body: {
        shirt: { map: T.fabric(0x1a2160, 1.3) }, sleeve: { map: T.fabric(0x222a70, 1.3) },
        pants: { map: T.fabric(0x10143e, 1.4) }, shoes: { c: 0x0b0f33 }, skin: { c: SKIN },
      },
      face: { brows: 0x3e2723 },
      build(k) {
        const night = mat(0xffffff, { map: starryClothTexture(), roughness: 0.6 });
        const gold = metal(0xffd36b, 0.25);
        const star = glowF(0xfff3c4, 2.4);
        const gem = glowF(0xff5252, 1.8);
        // 👑 皇冠：金圈 + 五個尖 + 正面一粒發光星
        k.box('head', 0.76, 0.1, 0.76, gold, 0, 0.36, 0, null, 0.2);
        for (const [x, z, h] of [[0, -0.36, 0.34], [-0.34, -0.12, 0.24], [0.34, -0.12, 0.24], [-0.22, 0.32, 0.22], [0.22, 0.32, 0.22]]) k.cone('head', 0.06, h, gold, x, 0.41 + h / 2, z, null, 4);
        k.star('head', 0.1, star, 0, 0.5, -0.4, [0, PI, 0]);
        k.gem('head', 0.035, gem, 0.2, 0.37, -0.39);
        k.gem('head', 0.035, gem, -0.2, 0.37, -0.39);
        // 長袍前襟 + 金邊 + 心口大星
        k.box('torso', 0.9, 0.95, 0.5, night, 0, 1.33, 0, null, 0.12);
        for (const s of [-1, 1]) k.box('torso', 0.06, 0.95, 0.04, gold, s * 0.12, 1.33, -0.255, null, 0.3);
        k.star('torso', 0.17, star, 0, 1.45, -0.27, [0, PI, 0], 0.05);
        k.add('torso', new THREE.TorusGeometry(0.21, 0.025, 6, 24), gold, 0, 1.45, -0.27);
        // 金肩甲（上面一粒細星）
        for (const s of [-1, 1]) {
          k.box('torso', 0.32, 0.14, 0.56, gold, s * 0.5, 1.82, 0, [0, 0, s * 0.25], 0.25);
          k.star('torso', 0.06, star, s * 0.54, 1.92, -0.2, [0, PI, 0]);
        }
        belt(k, gold, star, { y: 0.98, h: 0.12 });
        cape(k, night, { trim: gold, w: 0.92, h: 1.45, collar: gold });
        for (const [b] of ARMS) k.box(b, 0.4, 0.1, 0.4, gold, 0, -0.62, 0, null, 0.3);
        gloves(k, tex(T.leather(0x1a1f4a)), gold, { big: 0.02 });
        boots(k, night, { h: 0.32, cuff: gold, sole: mat(0x0b0f33) });
        // ⭐ 身邊三粒金星（轉）
        const orbit = k.group(k.bones.root, 0, 1.3, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU;
          k.star(orbit, 0.1, star, Math.cos(a) * 0.95, Math.sin(i * 2.1) * 0.15, Math.sin(a) * 0.95, [0, -a + PI / 2, 0]);
        }
        k.fx((t) => {
          orbit.rotation.y = t * 0.8;
          orbit.position.y = 1.3 + Math.sin(t * 1.5) * 0.08;
          star.emissiveIntensity = 2.1 + Math.sin(t * 2.6) * 0.6;
        });
        particles(k, { n: 16, colors: [0xffd54f, 0xffffff, 0xfff3c4], mode: 'fall', speed: 0.25, size: 0.08, c: [0, 1.5, 0], r: [0.9, 1.2, 0.9] });
      },
    },
  };
}

// ============================================================================================
// 🦹 FESTIVE STAR BOSS SKIN（cowboyBossSkin.js 輪：state.bossSkins[biome] = 'festive'）
// ============================================================================================
let bossMats = null;
const bossM = () => (bossMats ??= {
  gold: new THREE.MeshStandardMaterial({ color: 0xffd36b, roughness: 0.25, metalness: 0.85, emissive: 0x6a4500, emissiveIntensity: 0.5 }),
  star: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd54f, emissiveIntensity: 2.4, roughness: 0.3 }),
  cloth: new THREE.MeshStandardMaterial({ map: starryClothTexture(), roughness: 0.6, side: THREE.DoubleSide }),
  red: new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0xd50000, emissiveIntensity: 1.2, roughness: 0.3 }),
});
function buildFestiveDecor(b) {
  const m = bossM();
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  // 👑 金星皇冠（戴喺頭殼）
  let crown = null;
  if (F.head) {
    hidden.push(...F.hideHat());
    const H = F.skull;
    const hw = F.headW;
    const rx = (H.max.x - H.min.x) / 2;
    const rz = (H.max.z - H.min.z) / 2;
    crown = new THREE.Group();
    crown.position.set((H.min.x + H.max.x) / 2, H.max.y - hw * 0.04, (H.min.z + H.max.z) / 2);
    F.head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 10, 1, true), m.gold);
    band.scale.set(rx * 1.12, hw * 0.18, rz * 1.12);
    band.position.y = hw * 0.06;
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - PI / 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.07, hw * (i === 0 ? 0.42 : 0.3), 4), m.gold);
      sp.position.set(Math.cos(a) * rx * 1.08, hw * (i === 0 ? 0.32 : 0.26), Math.sin(a) * rz * 1.08);
      crown.add(sp);
    }
    const st = new THREE.Mesh(starShapeGeo(hw * 0.14, hw * 0.05), m.star);
    st.position.set(0, hw * 0.12, -rz * 1.18);
    crown.add(st);
    for (const s of [-1, 1]) {
      const g2 = new THREE.Mesh(new THREE.OctahedronGeometry(hw * 0.045, 0), m.red);
      g2.position.set(s * rx * 0.6, hw * 0.06, -rz * 1.14);
      crown.add(g2);
    }
    parts.push(crown);
  }
  // ⭐ 心口一粒發光金星
  const C = F.chest;
  const cs = F.chestSize;
  const kk = Math.min(cs.x, cs.y);
  const chest = new THREE.Group();
  chest.position.set((C.min.x + C.max.x) / 2, C.min.y + cs.y * (F.kind === 'quad' ? 0.62 : 0.58), C.min.z - 0.03);
  F.torso.add(chest);
  const cst = new THREE.Mesh(starShapeGeo(kk * 0.22, 0.06), m.star);
  chest.add(cst);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(kk * 0.27, kk * 0.025, 6, 24), m.gold);
  chest.add(ring);
  parts.push(chest);
  // 🌌 背後星空斗篷
  if (F.kind !== 'quad') {
    const capeG = new THREE.Group();
    capeG.position.set(F.back.x, C.max.y, C.max.z + 0.04);
    F.torso.add(capeG);
    const w = cs.x * 1.05;
    const h = Math.max(0.6, F.top * 0.5);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.cloth);
    cl.position.y = -h / 2;
    capeG.add(cl);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, 0.05), m.gold);
    trim.position.y = -h;
    capeG.add(trim);
    capeG.rotation.x = 0.12;
    parts.push(capeG);
  }
  // 膊頭：金肩 + 細星
  F.shoulders.forEach((sh) => {
    const g2 = new THREE.Group();
    g2.position.set(sh.x, sh.y + sh.w * 0.12, sh.z);
    F.torso.add(g2);
    g2.add(new THREE.Mesh(new THREE.BoxGeometry(sh.w * 0.75, sh.w * 0.2, sh.w * 0.75), m.gold));
    const s2 = new THREE.Mesh(starShapeGeo(sh.w * 0.2, 0.04), m.star);
    s2.position.set(0, sh.w * 0.18, -sh.w * 0.3);
    g2.add(s2);
    parts.push(g2);
  });
  // ⭐ 圍住轉嘅節日星（金 + 紅 + 綠）
  const H = F.top * 1.1;
  const orbit = new THREE.Group();
  orbit.position.y = H * 0.6;
  const r = F.radius * 1.1 + 0.6;
  const ss = Math.max(0.3, Math.min(0.8, H * 0.1));
  const cols = [m.star, m.red, m.star, new THREE.MeshStandardMaterial({ color: 0x69f0ae, emissive: 0x00c853, emissiveIntensity: 1.4 }), m.star, m.red];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const st = new THREE.Mesh(starShapeGeo(ss * 0.5, ss * 0.15), cols[i]);
    st.position.set(Math.cos(a) * r, Math.sin(i * 1.7) * H * 0.08, Math.sin(a) * r);
    st.rotation.y = -a;
    orbit.add(st);
  }
  b.group.add(orbit);
  parts.push(orbit);
  parts.forEach((p) => p.traverse((o) => {
    o.userData.festiveDecor = o.userData.skinDecor = true;
    o.castShadow = false;
  }));
  return { parts, hidden, crown, orbit, chest: cst };
}
export function setBossFestive(b, on) {
  if (!!b.festiveSkin === on) return;
  b.festiveSkin = on;
  if (on) b.festiveDecor = buildFestiveDecor(b);
  else {
    b.festiveDecor?.parts.forEach((p) => p.removeFromParent());
    b.festiveDecor?.hidden.forEach((m) => (m.visible = true));
    b.festiveDecor = null;
  }
  b.label?.userData.setLines?.([
    { text: `${on ? '👑 FESTIVE STAR ' : ''}BOSS: ${b.info.name}`, color: on ? '#ffd54f' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}
export function animateFestive(b, time) {
  const d = b.festiveDecor;
  if (!d) return;
  d.orbit.rotation.y = time * 0.7;
  d.chest.rotation.z = time * 0.8;
  bossM().star.emissiveIntensity = 2.1 + Math.sin(time * 2.4) * 0.6;
}
