// ❄️ 跑步機／學生桌 Lv22 🌨️ SNOWSTORM + Lv23 🐺 WINTER CLAWS（Issue #41，小朋友 2026-12-24：
// 「the platform has to be good」）—— 同 starfall.js／titanPeaks.js 一樣用法：
//   buildSnowstormTier(group, kind) / animateSnowstormTier(group, station, time)
//   buildClawsTier(group, kind)     / animateClawsTier(group, station, time)
//   hub.js applyTier 用 snowstormTexture()／clawsTexture() 做機身、SNOWSTORM_LOOK／CLAWS_LOOK 換跑步帶／扶手／書枱／黑板色
//
// 🌨️ Snowstorm：
//  - 地上：兩級六角平台（下層壓實雪、上層冰藍霜花冰面 + 發光邊）+ 會轉嘅雪花法陣 + 雪堆 + 冰晶
//  - 螢幕／黑板：冰柱門框（半透明六角冰柱 + 雪磚底座 + 橫樑一排冰柱垂落嚟 + 柱頂細雪花）
//  - 後面：一條雪龍捲風（一層層風帶，越高越闊）+ 入面一粒會轉嘅發光大雪花 + 冰碎片打圈 + 頂上暴風雪雲（雲入面閃藍光）
//  - 四周：風帶圍住部機吹（快慢唔同、斜斜）；雪粒子打旋升上去；雲度落雪
//  - 每 6 秒一陣「大風」：風帶加速、地上一圈雪浪散開
//  - 前面：兩盞霜燈（冰柱 + 鐵籠 + 發光藍球）
// 🐺 Winter Claws：
//  - 地上：黑冰八角平台（深藍黑冰 + 發光裂紋）+ 三組紅色爪痕刻喺地上 + 藍色邊
//  - 螢幕／黑板兩邊：兩隻巨型冰爪由地底伸出嚟（每隻 4 支彎爪），夾住個螢幕；爪背有爪痕
//  - 螢幕上面：冰狼／冰龍頭骨（黑冰 + 白冰獠牙垂落嚟 + 兩支彎角 + 紅眼發光）
//  - 後面：一排黑冰尖刺（入面藍光／紅光）+ 一個血紅月
//  - 每 7 秒「抓」一下：空中三條紅藍爪痕劃過、紅眼爆光、冰爪收一收、地上震波
//  - 前面：兩個爪托火盆（三支細爪托住一粒紅／藍光球）；粒子：藍霜點升 + 紅火星
// 效能：唔郁嘅零件焊埋（tierKit bake）；細零件唔投影；冇 PointLight；粒子用 Points

import * as THREE from 'three';
import { PI, M, glowMat, additive, add, bake, mergeChildren, dotTexture, sparkTexture } from './tierKit.js';
import { TAU, rnd, canvasTex, snowflakeGeometry, hornGeometry, ribbonGeometry, streakTexture, glowTexture, snowPoints, iceCrystal, icicle, circleTexture, frostFernTexture } from './winterKit.js';

const ICE = 0xbfe9ff;
const FROST = 0x6fd8ff;
const CYAN = 0x40e0ff;
const BLOOD = 0xff1744;
const NIGHT_BLUE = 0x2979ff;

export const SNOWSTORM_LOOK = { belt: 0x9ed6f2, beltGlow: 0x103a5a, grip: 0xf0faff, wood: 0xa8d8f0, board: 0xe3f6ff };
export const CLAWS_LOOK = { belt: 0x141c36, beltGlow: 0x40000c, grip: 0xe6f0ff, wood: 0x1b2440, board: 0x9ab2e6 };

// ================= 紋理 =================
// 🌨️ 機身：冰藍漸變 + 霜花 + 六角邊
let stormSkin = null;
export function snowstormTexture() {
  if (stormSkin) return stormSkin;
  const fern = frostFernTexture(17, 128).image;
  stormSkin = canvasTex(128, 128, (g) => {
    const grd = g.createLinearGradient(0, 0, 128, 128);
    grd.addColorStop(0, '#8fd3f4');
    grd.addColorStop(0.5, '#cdeffd');
    grd.addColorStop(1, '#7cc4ec');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    g.globalAlpha = 0.9;
    g.drawImage(fern, 0, 0);
    g.globalAlpha = 1;
    const r = rnd(5);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(r() * 128, r() * 128, 1.5, 1.5);
    }
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 124, 124);
    g.strokeStyle = 'rgba(64,224,255,0.6)';
    g.strokeRect(7, 7, 114, 114);
  }, { repeat: true });
  return stormSkin;
}
// 🐺 機身：黑冰 + 藍裂紋 + 紅爪痕
let clawSkin = null;
export function clawsTexture() {
  if (clawSkin) return clawSkin;
  clawSkin = canvasTex(128, 128, (g) => {
    const grd = g.createLinearGradient(0, 0, 128, 128);
    grd.addColorStop(0, '#0b1328');
    grd.addColorStop(0.5, '#16234a');
    grd.addColorStop(1, '#070c1c');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const r = rnd(41);
    g.strokeStyle = 'rgba(90,170,255,0.75)';
    g.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      let x = r() * 128;
      let y = r() * 128;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < 5; i++) {
        x += (r() - 0.5) * 30;
        y += (r() - 0.5) * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // 三條紅爪痕
    g.strokeStyle = 'rgba(255,40,70,0.95)';
    g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      g.lineWidth = 3.5 - k * 0.5;
      g.beginPath();
      g.moveTo(30 + k * 16, 22);
      g.quadraticCurveTo(52 + k * 16, 64, 66 + k * 16, 108);
      g.stroke();
    }
    g.strokeStyle = '#5ab0ff';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 124, 124);
  }, { repeat: true });
  return clawSkin;
}
// 冰面（圓形 cap 用）：霜花 + 中間雪花 + 一圈光
function iceTopTexture() {
  const fern = frostFernTexture(29, 256).image;
  return canvasTex(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, '#e8f8ff');
    grd.addColorStop(0.6, '#a9dcf5');
    grd.addColorStop(1, '#6fbfe8');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.7;
    g.drawImage(fern, 0, 0);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(128, 128, 118, 0, TAU);
    g.stroke();
  });
}
// 黑冰面：深藍黑 + 發光裂紋（emissive 用同一張）
function darkIceTexture() {
  return canvasTex(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, '#1a2a55');
    grd.addColorStop(1, '#060a18');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const r = rnd(77);
    for (let k = 0; k < 14; k++) {
      let x = 128;
      let y = 128;
      const a = r() * TAU;
      g.strokeStyle = k % 4 ? 'rgba(80,160,255,0.85)' : 'rgba(255,50,80,0.8)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < 6; i++) {
        x += Math.cos(a + (r() - 0.5) * 0.9) * 20;
        y += Math.sin(a + (r() - 0.5) * 0.9) * 20;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}
// 爪痕（白色，物料顏色染）：三條彎彎嘅刀痕，兩頭尖
let slashT = null;
function slashTexture() {
  return (slashT ??= canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff';
    g.shadowColor = '#fff';
    g.shadowBlur = 10;
    for (let k = 0; k < 3; k++) {
      const x0 = 60 + k * 55;
      g.beginPath();
      g.moveTo(x0 - 30, 20);
      g.quadraticCurveTo(x0 + 18, 120, x0 + 10, 236);
      g.quadraticCurveTo(x0 + 2, 120, x0 - 30, 20);
      g.fill();
    }
  }, { srgb: false }));
}
// 龍捲風身：斜斜嘅白色雪風紋（上下淡出），橫向重複
let funnelT = null;
function funnelTexture() {
  if (funnelT) return funnelT;
  funnelT = canvasTex(256, 256, (g, w, h) => {
    const r = rnd(83);
    g.lineCap = 'round';
    for (let k = 0; k < 46; k++) {
      const x = r() * w * 1.4 - w * 0.2;
      const y = r() * h;
      const len = 40 + r() * 110;
      g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
      g.lineWidth = 1.5 + r() * 4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y - len * 0.12, x + len, y - len * 0.32);
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const gy = g.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, 'rgba(0,0,0,0.2)');
    gy.addColorStop(0.15, 'rgba(0,0,0,1)');
    gy.addColorStop(0.85, 'rgba(0,0,0,1)');
    gy.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gy;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  funnelT.wrapS = THREE.RepeatWrapping;
  funnelT.repeat.set(3, 1);
  return funnelT;
}
// 血紅月
let moonT = null;
function moonTexture() {
  return (moonT ??= canvasTex(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 60, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,90,90,1)');
    grd.addColorStop(0.72, 'rgba(200,20,40,1)');
    grd.addColorStop(0.76, 'rgba(255,60,80,0.5)');
    grd.addColorStop(1, 'rgba(255,0,40,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const r = rnd(9);
    g.globalCompositeOperation = 'multiply';
    for (let k = 0; k < 9; k++) {
      g.fillStyle = 'rgba(120,10,30,0.5)';
      g.beginPath();
      const a = r() * TAU;
      const d = r() * 60;
      g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 6 + r() * 14, 0, TAU);
      g.fill();
    }
  }));
}

// 六角平台：cylinder 三組物料 [側, 頂, 底]
function hexPad(parent, r0, r1, h, y, z, sideMat, topMat, sides = 6) {
  const m = add(parent, new THREE.CylinderGeometry(r0, r1, h, sides), sideMat, 0, y, z);
  m.rotation.y = PI / sides;
  if (topMat !== sideMat) {
    const top = add(parent, new THREE.CircleGeometry(r0 * 0.995, sides), topMat, 0, y + h / 2 + 0.004, z, false);
    top.rotation.set(-PI / 2, 0, PI / sides + PI / 2);
    top.receiveShadow = true;
  }
  return m;
}

// ================= 🌨️ SNOWSTORM =================
function buildIceGate(stat, mats, { cy, z, w, h }) {
  const px = w / 2 + 0.42;
  const top = cy + h / 2 + 0.25;
  const pillars = [];
  for (const s of [-1, 1]) {
    // 雪磚底座
    add(stat, new THREE.BoxGeometry(0.95, 0.4, 0.95), mats.snow, s * px, 0.2, z);
    add(stat, new THREE.BoxGeometry(0.8, 0.22, 0.8), mats.snow, s * px, 0.5, z);
    // 六角冰柱（半透明，有發光芯）
    add(stat, new THREE.CylinderGeometry(0.3, 0.34, top - 0.6, 6), mats.ice, s * px, 0.6 + (top - 0.6) / 2, z);
    add(stat, new THREE.BoxGeometry(0.06, top - 0.9, 0.06), mats.core, s * px, 0.6 + (top - 0.6) / 2, z + 0.25, false);
    for (const t of [0.35, 0.7]) add(stat, new THREE.CylinderGeometry(0.37, 0.37, 0.1, 6), mats.frostRing, s * px, top * t, z, false);
    // 柱腳細冰晶
    iceCrystal(stat, mats.ice, s * (px + 0.45), 0.05, z + 0.3, 0.12, 0.6, 0.2, -s * 0.4);
    iceCrystal(stat, mats.ice, s * (px + 0.3), 0.05, z - 0.4, 0.1, 0.45, -0.3, -s * 0.3);
    pillars.push([s * px, top]);
  }
  // 橫樑：冰 + 雪頂 + 一排冰柱垂落嚟
  add(stat, new THREE.BoxGeometry(w + 1.8, 0.42, 0.72), mats.ice, 0, top + 0.21, z);
  const cap = add(stat, new THREE.BoxGeometry(w + 2.0, 0.18, 0.86), mats.snow, 0, top + 0.5, z);
  cap.scale.y = 1;
  for (let k = 0; k < 9; k++) add(stat, new THREE.SphereGeometry(0.22 + (k % 3) * 0.05, 7, 5), mats.snow, -w / 2 - 0.7 + k * ((w + 1.4) / 8), top + 0.58, z + ((k % 2) - 0.5) * 0.2, false).scale.y = 0.55;
  const r = rnd(13);
  for (let k = 0; k < 15; k++) {
    const x = -w / 2 - 0.75 + k * ((w + 1.5) / 14);
    icicle(stat, mats.ice, x, top + 0.02, z + 0.3, 0.06 + r() * 0.04, 0.25 + r() * 0.5);
  }
  add(stat, new THREE.BoxGeometry(w + 1.85, 0.05, 0.05), mats.core, 0, top + 0.06, z + 0.37, false);
  return { top, px, pillars };
}

export function buildSnowstormTier(group, kind = 'treadmill') {
  const table = kind === 'table';
  const GZ = table ? -2.6 : -3.3;
  const SZ = GZ - 2.2; // 龍捲風中心
  const H = table ? 12 : 13;
  const tex = snowstormTexture();
  const topTex = iceTopTexture();
  const mats = {
    body: M(0xffffff, { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.1 }),
    snow: M(0xf6fbff, { roughness: 1, emissive: 0x9ecbea, emissiveIntensity: 0.12, flatShading: true }),
    ice: M(0xbfeaff, { roughness: 0.06, metalness: 0.15, emissive: 0x2a8fd0, emissiveIntensity: 0.35, transparent: true, opacity: 0.82, flatShading: true }),
    iceTop: M(0xffffff, { map: topTex, roughness: 0.1, metalness: 0.2, emissive: 0x6fc8f0, emissiveIntensity: 0.25 }),
    frostRing: M(0xe8f8ff, { metalness: 0.7, roughness: 0.2, emissive: 0x4fc3f7, emissiveIntensity: 0.6 }),
    core: glowMat(CYAN, 2.4),
    flake: M(0xf2fbff, { emissive: 0x80e8ff, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.3 }),
    flakeSmall: M(0xf2fbff, { emissive: 0x80e8ff, emissiveIntensity: 1.6, roughness: 0.2 }),
    cloud: M(0x8a9bb8, { roughness: 1, flatShading: true, emissive: 0x24416b, emissiveIntensity: 0.4 }),
    cloudDark: M(0x5c6c8a, { roughness: 1, flatShading: true, emissive: 0x1a2e52, emissiveIntensity: 0.5 }),
    iron: M(0x37474f, { metalness: 0.85, roughness: 0.35 }),
    lampOrb: M(0xe0f7ff, { emissive: CYAN, emissiveIntensity: 2.5 }),
    shard: M(0xe8f9ff, { emissive: 0x80d8ff, emissiveIntensity: 1.6, flatShading: true }),
  };
  const stat = new THREE.Group();

  // ---- 地上：兩級六角平台（雪 + 冰）----
  hexPad(stat, 3.95, 4.15, 0.2, 0.1, -0.5, mats.snow, mats.snow);
  hexPad(stat, 3.5, 3.65, 0.14, 0.27, -0.5, mats.ice, mats.iceTop);
  const edge = add(stat, new THREE.TorusGeometry(3.62, 0.045, 4, 6), mats.core, 0, 0.34, -0.5, false);
  edge.rotation.set(PI / 2, 0, PI / 6);
  // 雪堆（後面同兩邊）+ 冰晶群
  const r = rnd(101);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU + 0.2;
    if (Math.sin(a) > 0.35) continue; // 前面入口留空
    const x = Math.cos(a) * 4.0;
    const zz = -0.5 + Math.sin(a) * 4.0;
    const d = add(stat, new THREE.SphereGeometry(0.55 + r() * 0.35, 8, 6), mats.snow, x, 0.18, zz);
    d.scale.set(1.3, 0.45, 1);
    d.rotation.y = -a;
    if (k % 2) iceCrystal(stat, mats.ice, x * 0.97, 0.25, zz, 0.12, 0.5 + r() * 0.6, (r() - 0.5) * 0.5, (r() - 0.5) * 0.6);
  }
  // 雪花法陣（會轉）
  const sigil = add(group, new THREE.CircleGeometry(3.3, 64), additive(CYAN, 0.55, { map: circleTexture(7) }), 0, 0.36, -0.5, false);
  sigil.rotation.x = -PI / 2;
  sigil.renderOrder = 2;

  // ---- 冰柱門框 ----
  const gateSpec = table ? { cy: 2.35, z: -1.62, w: 3.8, h: 2.3 } : { cy: 3.35, z: -2.9, w: 3.4, h: 2.15 };
  const gate = buildIceGate(stat, mats, gateSpec);
  // 柱頂細雪花（會轉）
  const smallFlakeGeo = snowflakeGeometry(0.5, 0.07, 0.05);
  const pillarFlakes = gate.pillars.map(([x, top]) => {
    const f = add(group, smallFlakeGeo, mats.flakeSmall, x, top + 1.05, gateSpec.z, false);
    return f;
  });

  // ---- 後面：龍捲風底 + 雪堆 ----
  add(stat, new THREE.CylinderGeometry(1.9, 2.3, 0.35, 10), mats.snow, 0, 0.17, SZ);
  hexPad(stat, 1.5, 1.7, 0.2, 0.45, SZ, mats.ice, mats.iceTop);
  for (const [x, zz, h, rz, rx] of [[-1.6, 0.4, 1.8, 0.4, 0.1], [1.7, 0.2, 2.2, -0.35, -0.1], [-1.2, -0.9, 1.3, 0.45, -0.3], [1.3, -0.9, 1.2, -0.5, -0.3], [0.3, 1.3, 1.0, 0.1, 0.45]]) {
    iceCrystal(stat, mats.ice, x, 0.25, SZ + zz, 0.24, h, rx, rz);
  }

  // ---- 龍捲風：一層層風帶（越高越闊）----
  const stripe = streakTexture();
  const funnel = [];
  const FUN = 11;
  for (let i = 0; i < FUN; i++) {
    const t = i / (FUN - 1);
    const y = 0.7 + t * (H - 2.6);
    const rad = 0.55 + t * t * 2.6 + t * 0.4;
    const pivot = new THREE.Group();
    pivot.position.set(0, y, SZ);
    const mat = additive(i % 3 === 0 ? 0xffffff : i % 3 === 1 ? ICE : FROST, 0.8 - t * 0.2, { map: stripe });
    for (let k = 0; k < 2; k++) {
      const rib = new THREE.Mesh(ribbonGeometry(rad, PI * 1.25, 0.5 + t * 0.55, 30, 0.5 + t * 0.4), mat);
      rib.rotation.y = k * PI;
      rib.renderOrder = 3;
      pivot.add(rib);
    }
    pivot.rotation.z = Math.sin(i * 1.7) * 0.06;
    group.add(pivot);
    pivot.userData = { speed: 2.4 - t * 1.1, phase: i * 0.9, y };
    funnel.push(pivot);
  }
  // 龍捲風身：一個倒轉嘅半透明圓錐，斜紋雪風一路轉（紋理 offset 郁）
  const funnelTex = funnelTexture();
  const bodyMat = additive(0xe3f7ff, 0.3, { map: funnelTex });
  const bodyH = H - 2.4;
  const body = add(group, new THREE.CylinderGeometry(3.1, 0.5, bodyH, 32, 6, true), bodyMat, 0, 0.6 + bodyH / 2, SZ, false);
  body.renderOrder = 2;
  const body2 = add(group, new THREE.CylinderGeometry(2.2, 0.35, bodyH * 0.9, 32, 6, true), additive(0xa8e8ff, 0.22, { map: funnelTex }), 0, 0.6 + bodyH * 0.45, SZ, false);
  body2.renderOrder = 2;
  // 入面嘅發光大雪花 + 光暈
  const flakeY = table ? 7.6 : 8.4;
  const bigFlake = add(group, snowflakeGeometry(1.25, 0.15, 0.12), mats.flake, 0, flakeY, SZ + 0.3, false);
  const flakeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: 0xb3f0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  flakeGlow.position.copy(bigFlake.position);
  flakeGlow.scale.setScalar(4.4);
  group.add(flakeGlow);
  // 冰碎片圍住龍捲風轉（兩圈）
  const shardRings = [0, 1].map((i) => {
    const g = new THREE.Group();
    g.position.set(0, 0, SZ);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + i;
      const t = 0.3 + i * 0.35 + (k % 3) * 0.08;
      const rad = 0.9 + t * t * 2.6 + 0.5;
      const sh = add(g, new THREE.OctahedronGeometry(0.14 + (k % 2) * 0.07), mats.shard, Math.cos(a) * rad, 0.7 + t * (H - 2.6), Math.sin(a) * rad, false);
      sh.scale.y = 2;
      sh.rotation.z = k;
    }
    group.add(mergeChildren(g));
    g.userData.speed = i ? -0.9 : 1.3;
    return g;
  });

  // ---- 頂上暴風雪雲 ----
  const cloudY = H - 0.6;
  const cloud = new THREE.Group();
  cloud.position.set(0, cloudY, SZ + 0.4);
  const cr = rnd(55);
  for (let k = 0; k < 18; k++) {
    const a = cr() * TAU;
    const d = Math.sqrt(cr()) * 3.4;
    const s = 0.7 + cr() * 0.8;
    const c = add(cloud, new THREE.IcosahedronGeometry(s, 0), k % 3 ? mats.cloud : mats.cloudDark, Math.cos(a) * d, (cr() - 0.3) * 0.9, Math.sin(a) * d * 0.7, false);
    c.scale.y = 0.62;
    c.rotation.set(cr() * 3, cr() * 3, 0);
  }
  group.add(mergeChildren(cloud));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9fdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  flash.scale.set(7, 3.5, 1);
  flash.position.set(0, cloudY - 0.1, SZ + 1.2);
  group.add(flash);

  // ---- 四周風帶（圍住部機吹）----
  const winds = [];
  for (let i = 0; i < 7; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.8 + i * 0.75, -0.6);
    const rad = 3.3 + (i % 3) * 0.45;
    const mat = additive(i % 2 ? 0xffffff : ICE, 0.5, { map: stripe });
    const rib = new THREE.Mesh(ribbonGeometry(rad, PI * (0.55 + (i % 3) * 0.12), 0.12 + (i % 2) * 0.08, 28, 0.6, 0.15), mat);
    rib.renderOrder = 3;
    pivot.add(rib);
    pivot.rotation.set(Math.sin(i * 2.1) * 0.22, 0, Math.cos(i * 1.3) * 0.18);
    group.add(pivot);
    pivot.userData = { speed: (i % 2 ? 1 : 1.35) * (1.6 + (i % 3) * 0.3), phase: i * 1.7, mat };
    winds.push(pivot);
  }
  // 大風：地上雪浪圈
  const gustRing = add(group, new THREE.RingGeometry(0.85, 1.0, 48), additive(0xe8f8ff, 0, { map: glowTexture() }), 0, 0.4, -0.5, false);
  gustRing.rotation.x = -PI / 2;

  // ---- 前面：霜燈 ----
  const lampOrbs = [];
  for (const s of [-1, 1]) {
    const x = s * 2.95;
    const zz = 2.35;
    add(stat, new THREE.BoxGeometry(0.62, 0.3, 0.62), mats.snow, x, 0.15, zz);
    add(stat, new THREE.CylinderGeometry(0.12, 0.16, 1.8, 6), mats.ice, x, 1.2, zz);
    add(stat, new THREE.CylinderGeometry(0.28, 0.2, 0.1, 6), mats.iron, x, 2.12, zz, false);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + PI / 4;
      add(stat, new THREE.BoxGeometry(0.03, 0.55, 0.03), mats.iron, x + Math.cos(a) * 0.22, 2.42, zz + Math.sin(a) * 0.22, false);
    }
    add(stat, new THREE.ConeGeometry(0.32, 0.3, 4), mats.iron, x, 2.85, zz, false).rotation.y = PI / 4;
    add(stat, new THREE.OctahedronGeometry(0.08), mats.core, x, 3.08, zz, false);
    const orb = add(group, new THREE.IcosahedronGeometry(0.15, 1), mats.lampOrb, x, 2.42, zz, false);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0x80e8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.copy(orb.position);
    glow.scale.setScalar(1.3);
    group.add(glow);
    lampOrbs.push({ orb, glow });
    iceCrystal(stat, mats.ice, x + s * 0.55, 0.05, zz - 0.4, 0.12, 0.6, 0, s * 0.3);
    iceCrystal(stat, mats.ice, x + s * 0.8, 0.05, zz - 0.05, 0.1, 0.4, 0, -s * 0.4);
  }

  // ---- 粒子：打旋雪（四周）+ 龍捲風入面 + 雲落雪 ----
  const swirl = snowPoints(140, 0.2, 0xffffff);
  group.add(swirl);
  const funnelSnow = snowPoints(90, 0.24, 0xd6f5ff);
  group.add(funnelSnow);
  const fall = snowPoints(70, 0.18, 0xffffff, { additiveBlend: false, opacity: 0.9 });
  group.add(fall);

  const baked = bake(stat, group);
  group.userData = { body, body2, funnelTex, sigil, funnel, bigFlake, flakeGlow, flakeY, shardRings, cloud, flash, winds, gustRing, lampOrbs, pillarFlakes, swirl, funnelSnow, fall, SZ, H, cloudY, baked, core: mats.core, ice: mats.ice, flake: mats.flake, cloudMat: mats.cloud };
}

// 每 6 秒一陣大風：0 → 1 → 0（頭 1.6 秒）
const gustAt = (time) => {
  const k = time % 6;
  return k < 1.6 ? Math.sin((k / 1.6) * PI) : 0;
};
// 轉動「時間」：平時 = time，大風時快 80%（積分，唔會跳）
const GUST_AREA = (1.6 * 2) / PI;
const gustTime = (time) => {
  const k = time % 6;
  const part = k < 1.6 ? (1.6 / PI) * (1 - Math.cos((k / 1.6) * PI)) : GUST_AREA;
  return time + 0.8 * (Math.floor(time / 6) * GUST_AREA + part);
};
export function animateSnowstormTier(group, station, time) {
  const u = group.userData;
  const gust = gustAt(time);
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.7);
  station.baseMat.emissiveIntensity = 0.28 + pulse * 0.2;
  u.core.emissiveIntensity = 1.8 + pulse * 1.2 + gust;
  u.ice.emissiveIntensity = 0.28 + pulse * 0.2;
  u.flake.emissiveIntensity = 1.8 + pulse * 0.9;
  u.sigil.rotation.z = -time * 0.18;
  u.sigil.material.opacity = 0.42 + pulse * 0.2;
  // 龍捲風：每層自己轉，上上落落少少，擺頭
  const tw = gustTime(time);
  u.funnel.forEach((p, i) => {
    p.rotation.y = tw * p.userData.speed + p.userData.phase;
    p.position.x = Math.sin(time * 0.8 + i * 0.35) * 0.18 * (i / u.funnel.length);
    p.position.y = p.userData.y + Math.sin(time * 1.3 + i) * 0.08;
  });
  u.body.rotation.y = tw * 1.7;
  u.body2.rotation.y = -tw * 1.1;
  u.funnelTex.offset.y = (time * 0.12) % 1; // 雪風向上捲
  u.body.material.opacity = 0.24 + pulse * 0.08 + gust * 0.12;
  u.bigFlake.rotation.z = time * 0.6;
  u.bigFlake.rotation.y = Math.sin(time * 0.5) * 0.4;
  u.bigFlake.position.y = u.flakeY + Math.sin(time * 1.1) * 0.2;
  u.flakeGlow.position.y = u.bigFlake.position.y;
  u.flakeGlow.scale.setScalar(4 + Math.sin(time * 2.2) * 0.6 + gust);
  u.flakeGlow.material.rotation = time * 0.3;
  u.shardRings.forEach((g, i) => {
    g.rotation.y = tw * g.userData.speed;
    g.position.y = Math.sin(time * 0.9 + i) * 0.2;
  });
  u.pillarFlakes.forEach((f, i) => {
    f.rotation.z = time * (i ? -0.9 : 0.9);
    f.rotation.y = time * 0.5;
  });
  // 雲：慢慢轉；入面間中閃藍光（好似風雪入面嘅光）
  u.cloud.rotation.y = time * 0.05;
  const fl = time % 4.3;
  const flashK = fl < 0.12 ? 1 : fl > 0.22 && fl < 0.3 ? 0.6 : 0;
  u.flash.material.opacity = flashK * 0.9;
  u.cloudMat.emissiveIntensity = 0.4 + flashK * 0.8;
  // 四周風帶
  u.winds.forEach((p) => {
    p.rotation.y = tw * p.userData.speed + p.userData.phase;
    p.userData.mat.opacity = 0.32 + 0.18 * Math.sin(time * 2 + p.userData.phase) + gust * 0.3;
  });
  // 大風雪浪
  const gk = time % 6;
  const on = gk < 1.6;
  u.gustRing.visible = on;
  if (on) {
    const b = gk / 1.6;
    u.gustRing.scale.setScalar(1 + b * 4);
    u.gustRing.material.opacity = 0.75 * (1 - b);
  }
  u.lampOrbs.forEach(({ orb, glow }, i) => {
    orb.position.y = 2.42 + Math.sin(time * 2 + i) * 0.05;
    orb.rotation.y = time;
    glow.material.opacity = 0.55 + Math.abs(Math.sin(time * 1.8 + i)) * 0.4;
  });
  // 打旋雪：圍住部機螺旋升
  const pos = u.swirl.geometry.attributes.position.array;
  u.swirl.userData.seeds.forEach(([a, b, c, d], i) => {
    const k = (time * (0.07 + b * 0.06) + c) % 1;
    const ang = a * TAU + tw * (0.9 + d * 0.8);
    const rr = 2.6 + b * 1.8 + gust * 0.8 * k;
    pos[i * 3] = Math.cos(ang) * rr;
    pos[i * 3 + 1] = 0.3 + k * 6.5;
    pos[i * 3 + 2] = -0.6 + Math.sin(ang) * rr;
  });
  u.swirl.geometry.attributes.position.needsUpdate = true;
  // 龍捲風入面：沿住漏斗升
  const fp = u.funnelSnow.geometry.attributes.position.array;
  u.funnelSnow.userData.seeds.forEach(([a, b, c], i) => {
    const t = (time * (0.08 + b * 0.05) + c) % 1;
    const ang = a * TAU + tw * (2.4 - t * 1.2);
    const rr = (0.55 + t * t * 2.6 + t * 0.4) * (0.7 + b * 0.4);
    fp[i * 3] = Math.cos(ang) * rr;
    fp[i * 3 + 1] = 0.7 + t * (u.H - 2.6);
    fp[i * 3 + 2] = u.SZ + Math.sin(ang) * rr;
  });
  u.funnelSnow.geometry.attributes.position.needsUpdate = true;
  // 雲落雪（打斜吹）
  const lp = u.fall.geometry.attributes.position.array;
  u.fall.userData.seeds.forEach(([a, b, c, d], i) => {
    const k = (c + time * 0.09 * (0.7 + d * 0.6)) % 1;
    lp[i * 3] = (a - 0.5) * 9 + k * 1.6 + Math.sin(time + i) * 0.2;
    lp[i * 3 + 1] = u.cloudY - 0.5 - k * (u.cloudY - 0.6);
    lp[i * 3 + 2] = u.SZ + 1 + (b - 0.5) * 7;
  });
  u.fall.geometry.attributes.position.needsUpdate = true;
}

// ================= 🐺 WINTER CLAWS =================
// 一隻冰爪：指節石 + 4 支彎爪（向 +y 生，向內彎）；side = -1 左／+1 右（爪向中間彎）
function buildClawHand(mats, side, scale = 1) {
  const hand = new THREE.Group();
  const stat = new THREE.Group();
  // 指節／爪背：一嚿嚿黑冰石
  const r = rnd(side > 0 ? 17 : 23);
  for (let k = 0; k < 6; k++) {
    const rock = add(stat, new THREE.DodecahedronGeometry(0.45 + r() * 0.3, 0), mats.darkIce, (r() - 0.5) * 1.1, 0.2 + r() * 0.3, (r() - 0.5) * 1.0);
    rock.rotation.set(r() * 3, r() * 3, 0);
  }
  add(stat, new THREE.BoxGeometry(1.0, 0.9, 0.95), mats.darkIce, 0, 0.55, 0).rotation.set(0.1, 0.3 * side, 0.1);
  // 爪背嘅紅爪痕（細發光條）
  for (let k = 0; k < 3; k++) {
    const sl = add(stat, new THREE.BoxGeometry(0.05, 0.6, 0.04), mats.redGlow, -side * 0.5, 0.55, -0.15 + k * 0.15, false);
    sl.rotation.z = side * 0.35;
  }
  hand.add(stat);
  const talons = [];
  const spec = [
    [-0.3, -0.32, 3.9, 0.28, 1.05], // [x 偏移, z, 長, 粗, 彎]
    [0.05, -0.05, 4.4, 0.32, 0.95],
    [0.25, 0.28, 3.6, 0.27, 1.1],
    [-0.4, 0.4, 2.2, 0.22, 1.3], // 拇指（短啲、向前）
  ];
  spec.forEach(([dx, dz, len, rr, curve], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(dx, 0.8, dz);
    // 爪向 -x（中間）彎：hornGeometry 向 +x 彎，所以右手（side +1）要轉 180°
    pivot.rotation.y = side > 0 ? PI : 0;
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.28 + (i === 3 ? 0.35 : 0); // 先向外傾，再彎返入嚟
    tilt.rotation.x = dz * 0.35;
    pivot.add(tilt);
    const t = add(tilt, hornGeometry(len * scale, rr * scale, curve, 14, 7, 0.75), i === 3 ? mats.talonDark : mats.talon, 0, 0, 0);
    // 爪尖白冰（細細支貼住）＋ 爪底一圈紅光
    const ring = add(tilt, new THREE.TorusGeometry(rr * scale * 1.05, 0.035, 5, 10), mats.redGlow, 0, 0.05, 0, false);
    ring.rotation.x = PI / 2;
    hand.add(pivot);
    talons.push({ pivot, tilt, base: tilt.rotation.z });
  });
  return { hand, talons };
}

// 冰狼頭骨（喺螢幕上面）：原點 = 下顎底中間，正面 = +z
function buildBeastSkull(mats) {
  const g = new THREE.Group();
  const stat = new THREE.Group();
  // 頭殼
  add(stat, new THREE.BoxGeometry(2.1, 1.25, 1.6), mats.darkIce, 0, 0.85, -0.2);
  add(stat, new THREE.BoxGeometry(2.3, 0.35, 0.5), mats.darkIce, 0, 1.35, 0.45).rotation.x = -0.2; // 眉骨
  add(stat, new THREE.BoxGeometry(1.3, 0.8, 1.4), mats.darkIce, 0, 0.55, 0.95); // 口鼻
  add(stat, new THREE.BoxGeometry(1.1, 0.25, 1.1), mats.talon, 0, 0.98, 1.0).rotation.x = -0.08; // 鼻樑（白冰）
  add(stat, new THREE.BoxGeometry(0.5, 0.18, 0.12), mats.black, 0, 0.82, 1.66); // 鼻孔
  // 兩邊頰骨 + 冰刺
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(0.4, 0.55, 1.0), mats.darkIce, s * 1.05, 0.55, 0.2).rotation.y = s * 0.25;
    for (let k = 0; k < 3; k++) {
      const sp = add(stat, new THREE.ConeGeometry(0.12, 0.7 - k * 0.12, 5), mats.talon, s * (1.15 + k * 0.08), 1.2 - k * 0.32, -0.3 - k * 0.15);
      sp.rotation.set(-0.6, 0, -s * 1.1);
    }
    // 眼窩（黑）
    add(stat, new THREE.BoxGeometry(0.5, 0.32, 0.12), mats.black, s * 0.55, 1.12, 0.62);
  }
  // 上排獠牙（垂落嚟，白冰）
  const fangs = [[-0.5, 0.7, 0.11], [-0.25, 0.4, 0.07], [0, 0.32, 0.06], [0.25, 0.4, 0.07], [0.5, 0.7, 0.11]];
  for (const [x, h, rr] of fangs) {
    const f = add(stat, new THREE.ConeGeometry(rr, h, 5), mats.talon, x, 0.15 - h / 2, 1.5);
    f.rotation.x = PI;
  }
  for (const s of [-1, 1]) {
    const f = add(stat, new THREE.ConeGeometry(0.1, 0.55, 5), mats.talon, s * 0.6, 0.0, 0.7);
    f.rotation.x = PI;
  }
  g.add(stat);
  // 兩支彎角（向後彎）
  for (const s of [-1, 1]) {
    const horn = add(g, hornGeometry(2.3, 0.26, 1.6, 14, 7), mats.talon, s * 0.85, 1.35, -0.4);
    horn.rotation.y = PI / 2 - s * 0.3; // 向後（-z）彎，兩邊開少少
  }
  // 紅眼
  const eyes = [-1, 1].map((s) => add(g, new THREE.BoxGeometry(0.28, 0.14, 0.08), mats.eye, s * 0.55, 1.1, 0.7, false));
  const eyeGlow = [-1, 1].map((s) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xff3355, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(s * 0.55, 1.1, 0.8);
    sp.scale.setScalar(0.9);
    g.add(sp);
    return sp;
  });
  g.userData = { eyes, eyeGlow };
  return g;
}

export function buildClawsTier(group, kind = 'treadmill') {
  const table = kind === 'table';
  const GZ = table ? -2.6 : -3.3;
  const tex = clawsTexture();
  const iceTex = darkIceTexture();
  const mats = {
    body: M(0xffffff, { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.4 }),
    darkIce: M(0x1a2a52, { roughness: 0.15, metalness: 0.5, emissive: 0x0a1a3f, emissiveIntensity: 0.5, flatShading: true }),
    floor: M(0xffffff, { map: iceTex, emissiveMap: iceTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.5 }),
    talon: M(0xe6f4ff, { roughness: 0.12, metalness: 0.3, emissive: 0x6aa8ff, emissiveIntensity: 0.35, flatShading: true }),
    talonDark: M(0xa8c8f0, { roughness: 0.12, metalness: 0.4, emissive: 0x3d6dd6, emissiveIntensity: 0.4, flatShading: true }),
    spike: M(0x15203f, { roughness: 0.1, metalness: 0.6, emissive: 0x1c3f9a, emissiveIntensity: 0.3, flatShading: true }),
    spikeRed: M(0x22101c, { roughness: 0.1, metalness: 0.6, emissive: 0x9a0e2c, emissiveIntensity: 0.35, flatShading: true }),
    redGlow: glowMat(BLOOD, 2.6),
    blueGlow: glowMat(NIGHT_BLUE, 2.6),
    eye: glowMat(0xff2a4a, 4),
    black: M(0x05070d, { roughness: 1 }),
    orbRed: M(0xffd0d8, { emissive: BLOOD, emissiveIntensity: 2.8 }),
    orbBlue: M(0xd0e4ff, { emissive: NIGHT_BLUE, emissiveIntensity: 2.8 }),
  };
  const stat = new THREE.Group();

  // ---- 地上：黑冰八角平台 ----
  hexPad(stat, 3.95, 4.15, 0.2, 0.1, -0.5, mats.darkIce, mats.darkIce, 8);
  hexPad(stat, 3.5, 3.65, 0.14, 0.27, -0.5, mats.darkIce, mats.floor, 8);
  const rim = add(stat, new THREE.TorusGeometry(4.12, 0.05, 4, 8), mats.blueGlow, 0, 0.08, -0.5, false);
  rim.rotation.set(PI / 2, 0, PI / 8);
  const rim2 = add(stat, new THREE.TorusGeometry(3.62, 0.035, 4, 8), mats.redGlow, 0, 0.34, -0.5, false);
  rim2.rotation.set(PI / 2, 0, PI / 8);
  // 平台邊嘅細冰刺
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU + PI / 16;
    if (Math.sin(a) > 0.4) continue;
    const sp = add(stat, new THREE.ConeGeometry(0.13, 0.5 + (k % 3) * 0.25, 5), k % 4 ? mats.spike : mats.spikeRed, Math.cos(a) * 3.9, 0.35, -0.5 + Math.sin(a) * 3.9, false);
    sp.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
  }
  // 地上三組爪痕（發光）
  const slashMat = additive(BLOOD, 0.85, { map: slashTexture() });
  const floorSlashes = [[-1.9, 0.9, 0.6], [2.0, 0.6, -0.5], [0.2, -2.6, 1.9]].map(([x, zz, rot]) => {
    const s = add(group, new THREE.PlaneGeometry(1.6, 1.6), slashMat, x, 0.36, -0.5 + zz, false);
    s.rotation.set(-PI / 2, 0, rot);
    s.renderOrder = 2;
    return s;
  });

  // ---- 螢幕兩邊：巨型冰爪 ----
  const gateSpec = table ? { cy: 2.35, z: -1.62, w: 3.8, h: 2.3 } : { cy: 3.35, z: -2.9, w: 3.4, h: 2.15 };
  const hands = [-1, 1].map((s) => {
    const { hand, talons } = buildClawHand(mats, s, table ? 0.95 : 1.05);
    hand.position.set(s * (gateSpec.w / 2 + 1.15), 0.05, gateSpec.z - 0.1);
    group.add(mergeChildren(hand));
    return { hand, talons };
  });
  // 螢幕框：黑冰 + 紅藍邊
  const top = gateSpec.cy + gateSpec.h / 2 + 0.2;
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(0.4, top, 0.5), mats.darkIce, s * (gateSpec.w / 2 + 0.3), top / 2, gateSpec.z);
    add(stat, new THREE.BoxGeometry(0.05, top - 0.4, 0.05), s < 0 ? mats.redGlow : mats.blueGlow, s * (gateSpec.w / 2 + 0.3), top / 2, gateSpec.z + 0.26, false);
  }
  add(stat, new THREE.BoxGeometry(gateSpec.w + 1.0, 0.4, 0.6), mats.darkIce, 0, top + 0.2, gateSpec.z);
  add(stat, new THREE.BoxGeometry(gateSpec.w + 1.0, 0.05, 0.05), mats.redGlow, 0, top + 0.02, gateSpec.z + 0.31, false);

  // ---- 螢幕上面：冰狼頭骨 ----
  const skull = buildBeastSkull(mats);
  skull.position.set(0, top + 0.35, gateSpec.z - 0.35);
  group.add(mergeChildren(skull));

  // ---- 後面：黑冰尖刺 + 血紅月 ----
  const BZ = GZ - 1.6;
  const sr = rnd(61);
  for (let k = 0; k < 13; k++) {
    const t = k / 12;
    const x = (t - 0.5) * 9.5;
    const h = 2.5 + (1 - Math.abs(t - 0.5) * 2) * 5.5 + sr() * 1.6;
    const zz = BZ - Math.abs(t - 0.5) * 1.5 * -1 - sr() * 0.8;
    const s = add(stat, new THREE.ConeGeometry(0.35 + sr() * 0.35, h, 5), k % 3 === 1 ? mats.spikeRed : mats.spike, x, h / 2, zz);
    s.rotation.set((sr() - 0.5) * 0.2, sr() * 3, (t - 0.5) * -0.35);
    if (k % 2) {
      const s2 = add(stat, new THREE.ConeGeometry(0.2, h * 0.5, 5), mats.spike, x + (sr() - 0.5) * 0.8, h * 0.25, zz + 0.5);
      s2.rotation.z = (sr() - 0.5) * 0.8;
    }
  }
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(), transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  const moonY = table ? 8.6 : 9.4;
  moon.position.set(0, moonY, BZ - 1.2);
  moon.scale.setScalar(4.2);
  group.add(moon);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a4a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  moonHalo.position.copy(moon.position);
  moonHalo.scale.setScalar(8);
  group.add(moonHalo);

  // ---- 空中爪痕（每 7 秒抓一下）----
  const swipes = [0, 1].map((i) => {
    const mat = additive(i ? NIGHT_BLUE : BLOOD, 0, { map: slashTexture() });
    const m = add(group, new THREE.PlaneGeometry(3.6, 3.6), mat, i ? 0.4 : -0.3, (table ? 4.8 : 5.6) + i * 0.2, BZ + 1.4 + i * 0.05, false);
    m.rotation.z = i ? -0.5 : -0.35;
    m.renderOrder = 4;
    return m;
  });
  const shock = add(group, new THREE.RingGeometry(0.8, 1.0, 48), additive(BLOOD, 0), 0, 0.4, -0.5, false);
  shock.rotation.x = -PI / 2;

  // ---- 前面：爪托火盆 ----
  const orbs = [];
  for (const s of [-1, 1]) {
    const x = s * 2.95;
    const zz = 2.35;
    add(stat, new THREE.CylinderGeometry(0.35, 0.45, 0.35, 6), mats.darkIce, x, 0.18, zz);
    add(stat, new THREE.CylinderGeometry(0.14, 0.2, 1.5, 6), mats.darkIce, x, 1.1, zz);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      const t = add(stat, hornGeometry(0.75, 0.08, 1.4, 8, 5), mats.talon, x + Math.cos(a) * 0.16, 1.8, zz + Math.sin(a) * 0.16, false);
      t.rotation.y = PI - a; // 向中間彎
    }
    const orb = add(group, new THREE.IcosahedronGeometry(0.2, 1), s < 0 ? mats.orbRed : mats.orbBlue, x, 2.25, zz, false);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: s < 0 ? 0xff3355 : 0x5a9bff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.copy(orb.position);
    glow.scale.setScalar(1.4);
    group.add(glow);
    orbs.push({ orb, glow });
  }

  // ---- 粒子：藍霜點升 + 紅火星 + 黑雪 ----
  const frost = snowPoints(90, 0.2, 0x7fb6ff);
  group.add(frost);
  const embers = snowPoints(50, 0.16, 0xff3355, { map: dotTexture() });
  group.add(embers);

  const baked = bake(stat, group);
  group.userData = { hands, skull, swipes, shock, orbs, frost, embers, moon, moonHalo, floorSlashes, slashMat, baked, red: mats.redGlow, blue: mats.blueGlow, eye: mats.eye, spike: mats.spike, spikeRed: mats.spikeRed, floor: mats.floor, BZ };
}

// 每 7 秒抓一下：返 0（冇）→ 1（最勁）；頭 0.5 秒蓄力、0.5–1.3 秒抓
const SWIPE = 7;
export function animateClawsTier(group, station, time) {
  const u = group.userData;
  const k = time % SWIPE;
  const wind = k < 0.5 ? k / 0.5 : 0; // 蓄力
  const strike = k >= 0.5 && k < 1.5 ? (k - 0.5) / 1.0 : -1; // 抓（0 → 1）
  const flare = strike >= 0 ? 1 - strike : wind * 0.6;
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.4);
  // 紅藍呼吸（兩隻輪住光）
  station.baseMat.emissiveIntensity = 0.4 + pulse * 0.25;
  u.red.emissiveIntensity = 1.6 + (1 - pulse) * 1.4 + flare * 2;
  u.blue.emissiveIntensity = 1.6 + pulse * 1.4;
  u.spike.emissiveIntensity = 0.22 + pulse * 0.25;
  u.spikeRed.emissiveIntensity = 0.25 + (1 - pulse) * 0.3 + flare * 0.7;
  u.floor.emissiveIntensity = 0.45 + pulse * 0.2 + flare * 0.3;
  u.slashMat.opacity = 0.55 + (1 - pulse) * 0.3 + flare * 0.15;
  // 冰爪：慢慢呼吸；蓄力向外張，抓嗰下收實
  u.hands.forEach(({ talons }, h) => {
    talons.forEach(({ tilt, base }, i) => {
      const breathe = Math.sin(time * 1.1 + i * 0.6 + h) * 0.04;
      const grip = strike >= 0 ? Math.sin(Math.min(1, strike * 2.2) * PI) * 0.22 : -wind * 0.12;
      tilt.rotation.z = base + breathe - grip;
    });
  });
  // 頭骨：輕輕郁 + 眼閃
  u.skull.rotation.x = Math.sin(time * 0.7) * 0.03 - flare * 0.06;
  u.eye.emissiveIntensity = 3 + Math.sin(time * 3) * 0.8 + flare * 5;
  u.skull.userData.eyeGlow.forEach((g) => g.scale.setScalar(0.8 + flare * 1.4 + Math.sin(time * 3) * 0.08));
  // 空中爪痕：由上至下「劃」出嚟再淡
  u.swipes.forEach((m, i) => {
    const s = strike - i * 0.12;
    const on = s >= 0 && s < 1;
    m.visible = on;
    if (on) {
      const grow = Math.min(1, s * 4);
      m.scale.set(0.9 + grow * 0.2, grow, 1);
      m.material.opacity = (1 - s) * 0.95;
    }
  });
  u.shock.visible = strike >= 0;
  if (strike >= 0) {
    u.shock.scale.setScalar(1 + strike * 4.5);
    u.shock.material.opacity = 0.8 * (1 - strike);
    u.shock.material.color.setHex(strike < 0.5 ? BLOOD : NIGHT_BLUE);
  }
  u.moon.material.rotation = Math.sin(time * 0.1) * 0.1;
  u.moonHalo.material.opacity = 0.35 + pulse * 0.2 + flare * 0.3;
  u.orbs.forEach(({ orb, glow }, i) => {
    orb.position.y = 2.25 + Math.sin(time * 1.8 + i * 2) * 0.06;
    orb.rotation.set(time * 0.7, time, 0);
    glow.material.opacity = 0.6 + Math.abs(Math.sin(time * 2.1 + i)) * 0.35;
    glow.scale.setScalar(1.3 + flare * 0.5);
  });
  // 霜點：慢慢升 + 打圈
  const fp = u.frost.geometry.attributes.position.array;
  u.frost.userData.seeds.forEach(([a, b, c], i) => {
    const t = (time * (0.05 + b * 0.05) + c) % 1;
    const ang = a * TAU + time * 0.15;
    const rr = 1 + b * 3.3;
    fp[i * 3] = Math.cos(ang) * rr;
    fp[i * 3 + 1] = 0.35 + t * 7;
    fp[i * 3 + 2] = -0.6 + Math.sin(ang) * rr * 0.9;
  });
  u.frost.geometry.attributes.position.needsUpdate = true;
  // 紅火星：由尖刺升上天
  const ep = u.embers.geometry.attributes.position.array;
  u.embers.userData.seeds.forEach(([a, b, c, d], i) => {
    const t = (time * (0.08 + b * 0.07) + c) % 1;
    ep[i * 3] = (a - 0.5) * 9 + Math.sin(time * 2 + i) * 0.25;
    ep[i * 3 + 1] = 0.5 + t * 9;
    ep[i * 3 + 2] = u.BZ + 0.6 + (d - 0.5) * 1.5;
  });
  u.embers.geometry.attributes.position.needsUpdate = true;
}
