// 🧪 12-13 Admin Abuse：爛咗嘅秘密實驗室（地圖崩塌之後你喺度醒返）—— 淨係「樣」+ 會郁嘅嘢；任務邏輯喺 aaStory.js
// 位置／範圍喺 aaLabShape.js（world.js 用嚟行路）
// 樣：白色實驗室牆板 + 藍間條、金屬地板（有裂）、天花燈（有啲爛咗閃下閃下）、紅色警報燈、碎石、倒咗嘅橫樑、
//     爛玻璃艙 + 綠色藥水、Krampus 嘅冰（牆邊冰刺、地上冰）、☢️ 輻射警告牌
//   🧱 裂牆（發光裂紋，打幾下爆開）、💥 Gunner 冰籠、☢️ 5 粒綠色輻射碎片、🥷 秘密房（鐵砧 + 火爐 + Collab Ranger）、
//   🚪 大閘（Keycard 讀卡機）、😈 Krampus 圓形房（紅色發光圓紋、冰柱、鐵鏈）
// 用：const lab = createAaLab(scene)；lab.build()（第一次用先起）；lab.show(on)；lab.update(dt, time)
import * as THREE from 'three';
import { createBuilder, plainSign, rng } from './dimension/kit.js';
import { buildGunner } from './dimension/village.js';
import { buildAvatar, applyRangerSkin } from './thirdPerson.js';
import { RANGER_SKINS } from './skins.js';
import { AA_LAB, WAKE, HALL, SIDE, SIDE_DOOR, WALL_GAP, DOOR, ARENA, GUNNER_CELL, RANGER_SPOT, ANVIL_SPOT, SHARD_SPOTS, AA_LAB_BLOCKS } from './aaLabShape.js';

const PI = Math.PI;
const H = 7.5; // 天花高
const WALL = 0xe3e8ef;
const STRIPE = 0x2f6fd6;
const glowM = (c, k = 1) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35 });
const basicGlow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

// 裂紋貼圖（發光橙色裂紋，透明底）
function crackTexture(seed, color = 'rgba(255,170,60,1)') {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.strokeStyle = color;
  const branch = (x, y, a, len, w, depth) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    let px = x, py = y;
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 0.9;
      px += Math.cos(a) * (len / steps);
      py += Math.sin(a) * (len / steps);
      g.lineTo(px, py);
      if (depth > 0 && r() < 0.35) branch(px, py, a + (r() < 0.5 ? 0.8 : -0.8), len * 0.5, w * 0.6, depth - 1);
    }
    g.stroke();
  };
  for (let i = 0; i < 7; i++) branch(128, 128, (i / 7) * PI * 2 + r() * 0.4, 90 + r() * 40, 5, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 地板裂紋（深色，貼地）
function floorCrackTexture() {
  const r = rng(91);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(20,24,32,0.9)';
  g.lineCap = 'round';
  const line = (x, y, a, len, w, d) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 6; i++) {
      a += (r() - 0.5) * 0.8;
      x += Math.cos(a) * len / 6;
      y += Math.sin(a) * len / 6;
      g.lineTo(x, y);
      if (d && r() < 0.3) line(x, y, a + 0.9 * (r() < 0.5 ? 1 : -1), len * 0.45, w * 0.6, d - 1);
    }
    g.stroke();
  };
  for (let i = 0; i < 9; i++) line(256, 256, (i / 9) * PI * 2, 200 + r() * 60, 6, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 😈 Krampus 房地上嘅發光圓紋（角 + 鐵鏈 + 雪花，唔用嚇人符號）
function sigilTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.translate(512, 512);
  g.strokeStyle = 'rgba(255,255,255,1)'; // 白色：顏色由物料決定（紫色）
  g.shadowColor = 'rgba(255,255,255,1)';
  g.shadowBlur = 24;
  g.lineWidth = 14;
  for (const r of [470, 420, 250]) {
    g.beginPath();
    g.arc(0, 0, r, 0, PI * 2);
    g.stroke();
  }
  // 一圈鐵鏈圈
  g.lineWidth = 8;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * PI * 2;
    g.save();
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, -445, 12, 22, 0, 0, PI * 2);
    g.stroke();
    g.restore();
  }
  // 中間：一對大角
  g.lineWidth = 22;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 60, 80);
    g.bezierCurveTo(s * 220, 40, s * 230, -170, s * 120, -260);
    g.stroke();
  }
  // 六條雪花枝
  g.lineWidth = 10;
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i / 6) * PI * 2 + PI / 6);
    g.beginPath();
    g.moveTo(0, -270);
    g.lineTo(0, -400);
    g.moveTo(0, -340);
    g.lineTo(-30, -372);
    g.moveTo(0, -340);
    g.lineTo(30, -372);
    g.stroke();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRanger() {
  const av = buildAvatar();
  applyRangerSkin({ avatar: av }, RANGER_SKINS.find((s) => s.id === 'ninja') || RANGER_SKINS[0]);
  av.g.scale.setScalar(1.1);
  return av;
}

// ☢️ 一粒輻射碎片（三條綠色水晶 + 光暈）
const SHARD_GEO = new THREE.OctahedronGeometry(0.32, 0).scale(0.55, 1.5, 0.55);
let shardMat = null;
let haloTex = null;
function glowSprite(color, size, opacity = 0.6) {
  if (!haloTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(c);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.setScalar(size);
  return sp;
}
export function buildRadShard() {
  shardMat ??= new THREE.MeshStandardMaterial({ color: 0x5dff1f, emissive: 0x39e600, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.1 });
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  for (const [x, y, z, rz, s] of [[0, 0.55, 0, 0, 1], [0.22, 0.38, 0.05, -0.5, 0.7], [-0.2, 0.36, -0.06, 0.55, 0.65]]) {
    const m = new THREE.Mesh(SHARD_GEO, shardMat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.scale.setScalar(s);
    spin.add(m);
  }
  const halo = glowSprite(0x76ff03, 2.2, 0.55);
  halo.position.y = 0.5;
  g.add(halo);
  // 細細嘅 ☢️ 底座（黑黃）
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8 }));
  base.position.y = 0.04;
  g.add(base);
  g.userData = { spin, halo };
  return g;
}

// 🪪 Lab Keycard（金邊 + 綠色晶片）
export function buildKeycard() {
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.04), new THREE.MeshStandardMaterial({ color: 0x1a237e, metalness: 0.4, roughness: 0.3, emissive: 0x0d1b60, emissiveIntensity: 0.6 }));
  g.add(card);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.03), glowM(0xffd54f, 1.2));
  g.add(edge);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.06), glowM(0x76ff03, 2.4));
  chip.position.set(-0.22, 0.05, 0);
  g.add(chip);
  for (let i = 0; i < 3; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.05), glowM(0x80d8ff, 1.6));
    l.position.set(0.18, 0.1 - i * 0.1, 0);
    g.add(l);
  }
  g.add(glowSprite(0xffe082, 1.8, 0.45));
  return g;
}

export function createAaLab(scene) {
  let L = null;
  function build() {
    if (L) return L;
    const root = new THREE.Group();
    root.position.set(AA_LAB.x, 0, AA_LAB.z);
    root.visible = false;
    scene.add(root);
    const B = createBuilder();
    const r = rng(1213);
    const wallBox = (x0, x1, z0, z1, h = H) => {
      B.box('paint', x0, x1, 0, h, z0, z1, WALL);
      // 藍色間條 + 下面黑黃警告條（向內兩面都有：直接包住成塊牆）
      B.box('paint', x0 - 0.03, x1 + 0.03, 2.2, 2.45, z0 - 0.03, z1 + 0.03, STRIPE);
      B.box('hazard', x0 - 0.02, x1 + 0.02, 0, 0.45, z0 - 0.02, z1 + 0.02, 0xffffff);
    };
    // ================= 地板 =================
    const floor = (b) => B.box('floor', b.x0, b.x1, -0.2, 0, b.z0, b.z1, 0xb8c0cc);
    floor(WAKE);
    floor(HALL);
    floor(SIDE);
    B.box('floor', HALL.x1 - 1, SIDE.x0 + 1, -0.2, 0, SIDE_DOOR.z0, SIDE_DOOR.z1, 0xb8c0cc);
    B.box('floor', DOOR.x0, DOOR.x1, -0.2, 0, ARENA.z + ARENA.r - 2, DOOR.z + 0.5, 0x9aa2ad);
    B.geo('dark', new THREE.CylinderGeometry(ARENA.r + 1, ARENA.r + 1, 0.2, 56), ARENA.x, -0.1, ARENA.z, 0x1c1418);
    // ================= 牆 =================
    // 醒返房
    wallBox(WAKE.x0 - 0.5, WAKE.x0, WAKE.z0, WAKE.z1);
    wallBox(WAKE.x1, WAKE.x1 + 0.5, WAKE.z0, WAKE.z1);
    wallBox(WAKE.x0 - 0.5, WAKE.x1 + 0.5, WAKE.z1, WAKE.z1 + 0.5);
    // 醒返房 ↔ 大堂（中間個窿 = 裂牆）
    wallBox(HALL.x0, WALL_GAP.x0, WALL_GAP.z - 0.5, WALL_GAP.z);
    wallBox(WALL_GAP.x1, HALL.x1, WALL_GAP.z - 0.5, WALL_GAP.z);
    B.box('paint', WALL_GAP.x0, WALL_GAP.x1, 4.2, H, WALL_GAP.z - 0.5, WALL_GAP.z, WALL); // 門楣
    // 大堂左右
    wallBox(HALL.x0 - 0.5, HALL.x0, HALL.z0, HALL.z1);
    wallBox(HALL.x1, HALL.x1 + 0.5, HALL.z0, SIDE_DOOR.z0);
    wallBox(HALL.x1, HALL.x1 + 0.5, SIDE_DOOR.z1, HALL.z1);
    B.box('paint', HALL.x1, HALL.x1 + 0.5, 4, H, SIDE_DOOR.z0, SIDE_DOOR.z1, WALL);
    // 大堂盡頭（大閘兩邊）
    wallBox(HALL.x0 - 0.5, DOOR.x0, HALL.z0 - 0.5, HALL.z0);
    wallBox(DOOR.x1, HALL.x1 + 0.5, HALL.z0 - 0.5, HALL.z0);
    B.box('paint', DOOR.x0, DOOR.x1, 5.6, H, HALL.z0 - 0.5, HALL.z0, WALL);
    // 秘密房
    wallBox(SIDE.x0, SIDE.x1 + 0.5, SIDE.z0 - 0.5, SIDE.z0);
    wallBox(SIDE.x0, SIDE.x1 + 0.5, SIDE.z1, SIDE.z1 + 0.5);
    wallBox(SIDE.x1, SIDE.x1 + 0.5, SIDE.z0, SIDE.z1);
    // 短走廊
    const neckZ0 = ARENA.z + ARENA.r - 2.5;
    wallBox(DOOR.x0 - 0.5, DOOR.x0, neckZ0, HALL.z0);
    wallBox(DOOR.x1, DOOR.x1 + 0.5, neckZ0, HALL.z0);
    // ================= 天花（大堂中間塌咗個窿）=================
    const ceil = (x0, x1, z0, z1) => B.box('dark', x0, x1, H, H + 0.4, z0, z1, 0x2a3140);
    ceil(WAKE.x0 - 0.5, WAKE.x1 + 0.5, WAKE.z0, WAKE.z1 + 0.5);
    ceil(HALL.x0 - 0.5, HALL.x1 + 0.5, HALL.z0 - 0.5, -32);
    ceil(HALL.x0 - 0.5, -2, -32, -20);
    ceil(8, HALL.x1 + 0.5, -32, -20);
    ceil(HALL.x0 - 0.5, HALL.x1 + 0.5, -20, HALL.z1);
    ceil(SIDE.x0, SIDE.x1 + 0.5, SIDE.z0 - 0.5, SIDE.z1 + 0.5);
    ceil(DOOR.x0 - 0.5, DOOR.x1 + 0.5, neckZ0, HALL.z0);
    // 天花燈條（有啲爛咗 = 黑）
    const lights = [];
    const lamp = (x, z, broken) => {
      if (broken) B.box('dark', x - 1.6, x + 1.6, H - 0.12, H, z - 0.3, z + 0.3, 0x111418);
      else lights.push([x, z]);
    };
    for (const z of [2, -8]) for (const x of [-4.5, 4.5]) lamp(x, z, x > 0 && z < 0);
    for (const z of [-18, -40, -50]) for (const x of [-10, 0, 10]) lamp(x, z, (x === 10 && z === -40) || (x === -10 && z === -18));
    for (const [x, z] of lights) B.box('glow', x - 1.6, x + 1.6, H - 0.1, H - 0.02, z - 0.28, z + 0.28, [1.6, 1.7, 1.8]);
    // 一支閃下閃下嘅爛燈（自己一個物料）
    const flickM = basicGlow(1.6, 1.7, 1.8);
    const flick = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.56), flickM);
    flick.position.set(4.5, H - 0.06, -8);
    flick.rotation.z = 0.25; // 吊咗落嚟
    root.add(flick);
    // ================= 牆邊嘢 =================
    // 醒返房：爛玻璃艙（你喺度醒返）、控制台
    const pod = (x, z, broken, liquid = true) => {
      B.geo('metal', new THREE.CylinderGeometry(1.5, 1.7, 0.6, 20), x, 0.3, z, 0x8f99a6);
      B.geo('metal', new THREE.CylinderGeometry(1.5, 1.5, 0.5, 20), x, 4.5, z, 0x8f99a6);
      if (!broken) B.geo('glass', new THREE.CylinderGeometry(1.35, 1.35, 3.7, 20, 1, true), x, 2.45, z, 0xbfefff);
      else for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2 + r() * 0.4;
        const h = 0.6 + r() * 1.6;
        B.geo('glass', new THREE.BoxGeometry(0.9, h, 0.05), x + Math.cos(a) * 1.35, 0.6 + h / 2, z + Math.sin(a) * 1.35, 0xbfefff, { ry: -a + PI / 2, rz: (r() - 0.5) * 0.3 });
      }
      if (liquid) {
        B.geo('glow', new THREE.CylinderGeometry(1.25, 1.25, broken ? 0.12 : 2.6, 20), x, broken ? 0.66 : 1.9, z, broken ? [0.25, 1.4, 0.2] : [0.3, 1.2, 0.25]);
        if (broken) B.geo('glow', new THREE.CylinderGeometry(2.6, 2.6, 0.03, 20), x + 1.2, 0.02, z + 0.8, [0.2, 0.9, 0.15], { sx: 1, sz: 0.6 }); // 漏出嚟
      }
    };
    pod(-6, -6, true);
    pod(-11, -45, false);
    pod(11, -45, true);
    pod(-11, -33, true);
    pod(11, -30, false);
    // 控制台
    B.box('metal', 5.6, 7.4, 0, 1.1, 0.6, 2.4, 0x6f7a88);
    B.geo('metal', new THREE.BoxGeometry(1.8, 0.1, 1.2), 6.5, 1.35, 1.5, 0x5a6472, { rx: -0.5 });
    B.geo('glow', new THREE.BoxGeometry(1.5, 0.9, 0.06), 6.5, 2.0, 0.75, [0.2, 0.9, 1.3], { rx: -0.15 });
    // 架、櫃（倒咗）
    const locker = (x, z, ry, fallen) => B.geo('metal', new THREE.BoxGeometry(1.2, 2.6, 0.8), x, fallen ? 0.4 : 1.3, z, 0x7d8a99, { ry, rx: fallen ? -PI / 2 + 0.1 : 0 });
    locker(8, -11.5, 0.2, true);
    locker(-7.8, -11.8, 0, false);
    locker(-6.4, -11.8, 0, false);
    for (let i = 0; i < 4; i++) locker(-17.2, -22 - i * 1.3, PI / 2, false);
    locker(-15.5, -48.5, 0.6, true);
    locker(16.8, -50, -PI / 2, false);
    // 碎石堆（天花跌落嚟）
    const rubble = (x, z, n, spread, scale = 1) => {
      for (let i = 0; i < n; i++) {
        const a = r() * PI * 2;
        const d = r() * spread;
        const s = (0.35 + r() * 0.8) * scale;
        B.geo(r() < 0.5 ? 'paint' : 'dark', new THREE.DodecahedronGeometry(s, 0), x + Math.cos(a) * d, s * 0.5, z + Math.sin(a) * d, r() < 0.5 ? 0x9aa3ad : 0x6b7280, { rx: r() * 3, ry: r() * 3 });
      }
      // 平板碎件
      for (let i = 0; i < 3; i++) B.geo('paint', new THREE.BoxGeometry(1.6 * scale, 0.18, 1.1 * scale), x + (r() - 0.5) * spread, 0.25 + r() * 0.4, z + (r() - 0.5) * spread, WALL, { rx: (r() - 0.5) * 0.9, ry: r() * 3, rz: (r() - 0.5) * 0.9 });
    };
    rubble(2.5, -24, 14, 2.2, 1.3); // 天花個窿下面
    rubble(-4, -48, 8, 1.4);
    rubble(-8, 4, 6, 1.6, 0.7);
    rubble(8, -12.5, 5, 1.2, 0.7);
    rubble(-16, -55, 6, 1.4, 0.8);
    rubble(15, -16, 5, 1.2, 0.7);
    // 倒咗嘅大橫樑（打斜搭住）
    B.geo('metal', new THREE.BoxGeometry(0.7, 0.7, 13), -3, 3.6, -30, 0x56606c, { rx: 0.52, ry: 0.35 });
    B.geo('hazard', new THREE.BoxGeometry(0.72, 0.2, 2), -3.6, 1.2, -35.6, 0xffffff, { rx: 0.52, ry: 0.35 });
    B.geo('metal', new THREE.BoxGeometry(0.5, 0.5, 9), 6, 4.2, -26, 0x56606c, { rx: -0.6, ry: -0.2 });
    // 漏水管（右牆）
    B.geo('metal', new THREE.CylinderGeometry(0.22, 0.22, 44, 10), 17.4, 6.2, -36, 0x7b8794, { rx: PI / 2 });
    // ❄️ Krampus 嘅冰：牆邊冰刺 + 地上冰
    const spike = (x, z, h, tilt) => B.geo('ice', new THREE.ConeGeometry(0.45 + h * 0.08, h, 6), x, h / 2, z, 0xbfe9ff, { rx: tilt[0], rz: tilt[1] });
    for (let i = 0; i < 22; i++) {
      const left = i % 2 === 0;
      const z = -16 - r() * 40;
      if (z < -40 && z > -34 && !left) continue;
      spike(left ? HALL.x0 + 0.6 : HALL.x1 - 0.6, z, 1 + r() * 2.2, [(r() - 0.5) * 0.3, (left ? -1 : 1) * (0.2 + r() * 0.3)]);
    }
    for (let i = 0; i < 6; i++) B.geo('ice', new THREE.CylinderGeometry(1.2 + r() * 1.6, 1.4 + r() * 1.6, 0.06, 10), -14 + r() * 28, 0.03, -18 - r() * 36, 0xd6f3ff);
    // ☢️ 警告牌
    const sign = (text, sub, x, y, z, ry, w = 3.2, h = 1.2, colors = {}) => {
      const s = plainSign(w, h, [text, sub].filter(Boolean), { bg: '#1b1f27', border: '#ffd740', ...colors });
      s.position.set(x, y, z);
      s.rotation.y = ry;
      root.add(s);
    };
    sign('☢️ RADIATION ZONE', 'Shards escaped!', HALL.x0 + 0.05, 3.6, -40, PI / 2);
    sign('LAB 13', 'Krampus Project', 0, 5.2, WALL_GAP.z - 0.55, PI, 3.6, 1.2, { border: '#7fdcff' });
    sign('⛔ SEALED', 'Keycard only', 0, 6.4, HALL.z0 + 0.05, 0, 3.4, 1.1, { border: '#ff5252' });
    sign('❄️ CRYO CELL', '', GUNNER_CELL.x - 2.4, 5.6, GUNNER_CELL.z, PI / 2, 3, 0.9, { border: '#80d8ff' });
    // 🥷 秘密房：鐵砧 + 火爐 + 工具枱
    B.box('dark', ANVIL_SPOT.x - 0.5, ANVIL_SPOT.x + 0.5, 0, 0.6, ANVIL_SPOT.z - 0.4, ANVIL_SPOT.z + 0.4, 0x30343a);
    B.box('dark', ANVIL_SPOT.x - 0.9, ANVIL_SPOT.x + 0.9, 0.6, 1.0, ANVIL_SPOT.z - 0.45, ANVIL_SPOT.z + 0.45, 0x3d434b);
    B.geo('dark', new THREE.ConeGeometry(0.4, 0.9, 4), ANVIL_SPOT.x + 1.2, 0.8, ANVIL_SPOT.z, 0x3d434b, { rz: PI / 2, ry: PI / 4 });
    B.box('paint', SIDE.x1 - 1.6, SIDE.x1 - 0.2, 0, 3.2, SIDE.z0 + 1.5, SIDE.z0 + 4.5, 0x6d4c41); // 火爐
    B.box('glow', SIDE.x1 - 1.62, SIDE.x1 - 1.58, 0.6, 1.8, SIDE.z0 + 2.2, SIDE.z0 + 3.8, [2.6, 0.9, 0.2]);
    B.box('wood', SIDE.x0 + 1, SIDE.x0 + 4, 0, 1, SIDE.z1 - 1.6, SIDE.z1 - 0.4, 0xffffff);
    sign('🥷 SECRET WORKSHOP', '', SIDE.x1 - 0.1, 4.4, (SIDE.z0 + SIDE.z1) / 2, -PI / 2, 3.6, 1);
    // ================= 😈 Krampus 圓形房 =================
    const segN = 32;
    for (let i = 0; i < segN; i++) {
      const a = (i / segN) * PI * 2;
      const nx = Math.sin(a);
      const nz = Math.cos(a);
      if (nz > 0.985) continue; // 入口（向大閘）
      B.geo('dark', new THREE.BoxGeometry(4.5, 11, 1.2), ARENA.x + nx * (ARENA.r + 0.8), 5.5, ARENA.z + nz * (ARENA.r + 0.8), i % 2 ? 0x3a2a33 : 0x2b2028, { ry: a });
      if (i % 4 === 0) B.geo('ice', new THREE.ConeGeometry(0.8, 3 + (i % 3), 6), ARENA.x + nx * (ARENA.r - 0.3), 1.5, ARENA.z + nz * (ARENA.r - 0.3), 0xc9ecff, { rz: nx * 0.3, rx: -nz * 0.3 });
    }
    // 柱（頂有紅火）
    for (const b of AA_LAB_BLOCKS.filter((b) => b.z < -60)) {
      B.geo('dark', new THREE.CylinderGeometry(1.0, 1.3, 9, 8), b.x, 4.5, b.z, 0x3b2f38);
      B.geo('glow', new THREE.CylinderGeometry(0.7, 0.7, 0.5, 8), b.x, 9.2, b.z, [2.6, 0.4, 0.2]);
      B.geo('ice', new THREE.CylinderGeometry(1.4, 1.6, 0.8, 8), b.x, 0.4, b.z, 0xc9ecff);
    }
    const mesh = B.build(root);
    mesh.forEach((m) => {
      m.castShadow = false;
      m.receiveShadow = m.material.map ? true : false;
    });
    // 地上裂紋（醒返房 + 大堂）
    const crackFloor = new THREE.MeshBasicMaterial({ map: floorCrackTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [x, z, s, rot] of [[0, -3, 10, 0.3], [2, -26, 16, 1.2], [-8, -44, 12, 2.4], [10, -20, 9, 0.8]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), crackFloor);
      m.rotation.set(-PI / 2, 0, rot);
      m.position.set(x, 0.02, z);
      root.add(m);
    }
    // 😈 地上發光圓紋
    const sigilM = new THREE.MeshBasicMaterial({ map: sigilTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(0.55, 0.22, 1.05) });
    const sigil = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.r * 1.9, ARENA.r * 1.9), sigilM);
    sigil.rotation.x = -PI / 2;
    sigil.position.set(ARENA.x, 0.04, ARENA.z);
    root.add(sigil);
    // 鐵鏈（由天吊落嚟）
    const chainM = new THREE.MeshStandardMaterial({ color: 0x5d6168, metalness: 0.8, roughness: 0.35 });
    const linkG = new THREE.TorusGeometry(0.22, 0.06, 6, 10);
    const chains = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.2;
      const c = new THREE.Group();
      c.position.set(ARENA.x + Math.sin(a) * 15, 13, ARENA.z + Math.cos(a) * 15);
      for (let k = 0; k < 14; k++) {
        const l = new THREE.Mesh(linkG, chainM);
        l.position.y = -k * 0.38;
        l.rotation.y = k % 2 ? PI / 2 : 0;
        c.add(l);
      }
      root.add(c);
      chains.push(c);
    }

    // ================= 會郁嘅嘢 =================
    // 🧱 裂牆
    const crackWall = new THREE.Group();
    crackWall.position.set((WALL_GAP.x0 + WALL_GAP.x1) / 2, 0, WALL_GAP.z - 0.25);
    root.add(crackWall);
    const cwM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.8 });
    const pieces = [];
    for (let iy = 0; iy < 3; iy++) {
      for (let ix = 0; ix < 3; ix++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(2, 1.4, 0.5), cwM);
        p.position.set(-2 + ix * 2, 0.7 + iy * 1.4, 0);
        crackWall.add(p);
        pieces.push({ m: p, home: p.position.clone(), v: new THREE.Vector3(), spin: new THREE.Vector3() });
      }
    }
    const crackM = new THREE.MeshBasicMaterial({ map: crackTexture(7), transparent: true, depthWrite: false, opacity: 0, toneMapped: false, color: new THREE.Color(1.8, 1.3, 0.8) });
    const crackDecal = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 4.4), crackM);
    crackDecal.position.set(0, 2.1, 0.27);
    crackWall.add(crackDecal);
    const crackBack = crackDecal.clone();
    crackBack.position.z = -0.27;
    crackBack.rotation.y = PI;
    crackWall.add(crackBack);

    // 💥 Gunner 冰籠
    const gunner = buildGunner();
    gunner.g.position.set(GUNNER_CELL.x + 0.4, 0, GUNNER_CELL.z);
    gunner.g.rotation.y = PI / 2; // 望住大堂（+x）
    root.add(gunner.g);
    const iceM = new THREE.MeshStandardMaterial({ color: 0xbfe9ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.6, emissive: 0x1b4a6e, emissiveIntensity: 0.5, depthWrite: false });
    const ice = new THREE.Group();
    ice.position.set(GUNNER_CELL.x + 0.4, 0, GUNNER_CELL.z);
    root.add(ice);
    const iceBlocks = [];
    for (const [x, y, z, w, h, d] of [[0, 1.3, 0, 2.2, 2.6, 2.2], [0.1, 2.9, 0.1, 1.8, 0.8, 1.8], [0.8, 0.6, -0.9, 0.9, 1.2, 0.8], [-0.7, 0.8, 0.9, 1, 1.4, 0.9]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iceM);
      m.position.set(x, y, z);
      m.rotation.y = (x + z) * 0.4;
      ice.add(m);
      iceBlocks.push({ m, home: m.position.clone(), v: new THREE.Vector3() });
    }
    const iceCrackM = new THREE.MeshBasicMaterial({ map: crackTexture(19, 'rgba(200,240,255,1)'), transparent: true, depthWrite: false, opacity: 0, toneMapped: false, color: new THREE.Color(1.6, 1.9, 2.2) });
    const iceCrack = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), iceCrackM);
    iceCrack.position.set(1.12, 1.4, 0);
    iceCrack.rotation.y = PI / 2;
    ice.add(iceCrack);
    // 冰籠嘅鐵框
    const frameM = new THREE.MeshStandardMaterial({ color: 0x4a525c, metalness: 0.7, roughness: 0.4 });
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 0.2), frameM);
      b.position.set(GUNNER_CELL.x + 0.4 + dx, 1.8, GUNNER_CELL.z + dz);
      root.add(b);
    }
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 2.8), frameM);
    frameTop.position.set(GUNNER_CELL.x + 0.4, 3.6, GUNNER_CELL.z);
    root.add(frameTop);

    // ☢️ 輻射碎片
    const shards = SHARD_SPOTS.map((s, i) => {
      const g = buildRadShard();
      g.position.set(s.x, 0, s.z);
      g.userData.i = i;
      root.add(g);
      return g;
    });

    // 🚪 秘密房門（扮牆，開嗰陣升上去）
    const sideDoor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, SIDE_DOOR.z1 - SIDE_DOOR.z0), new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.8 }));
    sideDoor.position.set(HALL.x1 + 0.25, 2, (SIDE_DOOR.z0 + SIDE_DOOR.z1) / 2);
    root.add(sideDoor);
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, SIDE_DOOR.z1 - SIDE_DOOR.z0), new THREE.MeshStandardMaterial({ color: STRIPE }));
    sideStripe.position.y = 0.2;
    sideDoor.add(sideStripe);
    // 🥷 Collab Ranger（秘密房入面，喺鐵砧後面）
    const ranger = makeRanger();
    ranger.g.position.set(RANGER_SPOT.x, 0, RANGER_SPOT.z);
    ranger.g.rotation.y = PI / 2; // 望住門口（-x；公仔本身望 -z）
    root.add(ranger.g);
    // 鐵砧上面嘅 Keycard（打完先出）
    const keycard = buildKeycard();
    keycard.position.set(ANVIL_SPOT.x, 1.35, ANVIL_SPOT.z);
    keycard.rotation.x = -PI / 2;
    keycard.visible = false;
    root.add(keycard);
    // 鎚
    const hammer = new THREE.Group();
    const hh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), frameM);
    hh.position.y = 0.6;
    const hs = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x8d6e63 }));
    hs.position.y = 0.2;
    hammer.add(hh, hs);
    ranger.arms[1].add(hammer);
    hammer.position.set(0, -0.9, 0.1);
    hammer.rotation.x = PI / 2;

    // 🚪 大閘（兩扇，向兩邊趟開）+ 讀卡機
    const doorM = new THREE.MeshStandardMaterial({ color: 0x59636f, metalness: 0.6, roughness: 0.45 });
    const doorStripeM = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.6 });
    const doors = [-1, 1].map((s) => {
      const d = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(4, 5.6, 0.6), doorM);
      slab.position.y = 2.8;
      d.add(slab);
      for (let i = 0; i < 4; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 0.64), doorStripeM);
        st.position.set(-1.4 + i * 0.95, 2.8, 0);
        st.rotation.z = 0.45 * s;
        st.scale.x = 0.6;
        d.add(st);
      }
      d.position.set(s * 2, 0, DOOR.z - 0.25);
      d.userData.home = s * 2;
      root.add(d);
      return d;
    });
    const readerLight = glowM(0xff1744, 2.2);
    const reader = new THREE.Group();
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1, 0.25), doorM);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.28), readerLight);
    rl.position.y = 0.25;
    reader.add(rb, rl);
    reader.position.set(DOOR.x1 + 1.1, 1.5, DOOR.z + 0.15);
    root.add(reader);
    // 紅色警報燈（會轉）
    const alarms = [];
    const alarmM = basicGlow(2.6, 0.2, 0.15);
    for (const [x, z] of [[WAKE.x0 + 0.4, -2], [WAKE.x1 - 0.4, -10], [HALL.x0 + 0.4, -30], [HALL.x1 - 0.4, -46], [DOOR.x0 - 1.2, DOOR.z + 0.4], [DOOR.x1 + 1.2, DOOR.z + 0.4]]) {
      const a = new THREE.Group();
      a.position.set(x, 5.6, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), alarmM);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3d00, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.rotation.z = PI / 2;
      beam.position.x = 2.5;
      const spin = new THREE.Group();
      spin.add(beam);
      a.add(bulb, spin);
      root.add(a);
      alarms.push(spin);
    }
    // ⚡ 火花（爛電線）+ 塵（1 個 Points）
    const SP = 70;
    const spPos = new Float32Array(SP * 3);
    const spVel = new Float32Array(SP * 3);
    const spLife = new Float32Array(SP);
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xffd180, size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false;
    root.add(sparks);
    const sparkSrc = [[4.5, H - 0.2, -8], [-8, H - 0.3, -40], [12, H - 0.3, -22], [6.5, 2.2, 0.8]];
    // 吊落嚟嘅電線
    const wireM = new THREE.LineBasicMaterial({ color: 0x111111 });
    for (const [x, y, z] of sparkSrc.slice(0, 3)) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x - 0.6, H, z), new THREE.Vector3(x - 0.2, y - 1.2, z + 0.2), new THREE.Vector3(x, y - 0.2, z)]);
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(12)), wireM));
    }
    // 粉塵（大堂慢慢飄）
    const DN = 120;
    const dPos = new Float32Array(DN * 3);
    for (let i = 0; i < DN; i++) dPos.set([-16 + r() * 32, r() * 7, -56 + r() * 60], i * 3);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xd7dde6, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false }));
    dust.frustumCulled = false;
    root.add(dust);
    // 天花個窿射落嚟嘅光柱
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, H, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shaft.position.set(3, H / 2, -26);
    root.add(shaft);

    L = { root, crackWall, crackM, pieces, gunner, ice, iceBlocks, iceCrackM, shards, sideDoor, ranger, keycard, hammer, doors, readerLight, alarms, sparks, spPos, spVel, spLife, sparkSrc, dust, dPos, flickM, chains, sigilM, wallT: -1, iceT: -1, doorK: 0, sideK: 0 };
    return L;
  }

  const api = {
    build,
    get built() { return L; },
    show(on) {
      if (on) build();
      if (L) L.root.visible = on;
    },
    // 進度 → 樣（reload 之後都啱）
    setState({ wall, gunnerFree, got = [], side, keycard, door }) {
      build();
      L.crackWall.visible = !wall;
      L.wallT = wall ? 99 : -1;
      if (!gunnerFree) {
        L.ice.visible = true;
        L.iceT = -1;
        L.iceBlocks.forEach((b) => {
          b.m.position.copy(b.home);
          b.m.visible = true;
        });
        L.iceCrackM.opacity = 0;
      } else {
        L.ice.visible = false;
      }
      L.shards.forEach((s, i) => (s.visible = !got.includes(i)));
      L.sideK = side ? 1 : 0;
      L.keycard.visible = !!keycard && !door;
      L.doorK = door ? 1 : 0;
      L.readerLight.color.set(door ? 0x00e676 : 0xff1744);
      L.readerLight.emissive.set(door ? 0x00e676 : 0xff1744);
      L.crackM.opacity = 0;
      L.pieces.forEach((p) => {
        p.m.position.copy(p.home);
        p.m.rotation.set(0, 0, 0);
      });
    },
    crack(k) { // 0…1 裂得幾勁
      build();
      L.crackM.opacity = Math.min(1, k * 1.1);
      L.crackWall.position.x = (Math.random() - 0.5) * 0.12;
    },
    breakWall() {
      L.wallT = 0;
      L.crackM.opacity = 0;
      L.pieces.forEach((p) => {
        p.v.set((Math.random() - 0.5) * 3, 2 + Math.random() * 3, -4 - Math.random() * 5);
        p.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      });
    },
    crackIce(k) {
      L.iceCrackM.opacity = Math.min(1, k * 1.1);
      L.ice.position.x = GUNNER_CELL.x + 0.4 + (Math.random() - 0.5) * 0.1;
    },
    breakIce() {
      L.iceT = 0;
      L.iceCrackM.opacity = 0;
      L.iceBlocks.forEach((b) => b.v.set(2 + Math.random() * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 5));
    },
    takeShard(i) {
      if (L?.shards[i]) L.shards[i].visible = false;
    },
    openSide() { L.sideTarget = 1; },
    openDoor() {
      L.doorTarget = 1;
      L.readerLight.color.set(0x00e676);
      L.readerLight.emissive.set(0x00e676);
    },
    closeDoor() { L.doorTarget = 0; },
    // 世界座標
    world: (lx, y, lz) => new THREE.Vector3(AA_LAB.x + lx, y, AA_LAB.z + lz),
    update(dt, time) {
      if (!L || !L.root.visible) return;
      // 裂牆爆開：碎件飛出去
      if (L.wallT >= 0 && L.wallT < 3) {
        L.wallT += dt;
        for (const p of L.pieces) {
          p.v.y -= 14 * dt;
          p.m.position.addScaledVector(p.v, dt);
          if (p.m.position.y < 0.35) {
            p.m.position.y = 0.35;
            p.v.multiplyScalar(0.4);
            p.v.y = Math.abs(p.v.y) * 0.3;
          }
          p.m.rotation.x += p.spin.x * dt;
          p.m.rotation.z += p.spin.z * dt;
        }
        if (L.wallT >= 3) L.crackWall.visible = false;
      }
      if (L.iceT >= 0 && L.iceT < 1.6) {
        L.iceT += dt;
        for (const b of L.iceBlocks) {
          b.v.y -= 14 * dt;
          b.m.position.addScaledVector(b.v, dt);
          b.m.scale.setScalar(Math.max(0.01, 1 - L.iceT / 1.6));
        }
        if (L.iceT >= 1.6) L.ice.visible = false;
      }
      // 秘密房門升、大閘趟開
      if (L.sideTarget != null) L.sideK += (L.sideTarget - L.sideK) * Math.min(1, dt * 1.6);
      L.sideDoor.position.y = 2 + L.sideK * 4.2;
      L.sideDoor.visible = L.sideK < 0.98;
      if (L.doorTarget != null) L.doorK += (L.doorTarget - L.doorK) * Math.min(1, dt * 1.2);
      L.doors.forEach((d) => (d.position.x = d.userData.home * (1 + L.doorK * 1.05)));
      // 碎片：轉 + 光暈一閃一閃
      for (const s of L.shards) {
        if (!s.visible) continue;
        s.userData.spin.rotation.y = time * 1.4 + s.userData.i;
        s.userData.spin.position.y = Math.sin(time * 2 + s.userData.i) * 0.08;
        s.userData.halo.material.opacity = 0.4 + 0.25 * Math.sin(time * 3.2 + s.userData.i * 2);
      }
      if (L.keycard.visible) {
        L.keycard.position.y = 1.4 + Math.sin(time * 2.4) * 0.08;
        L.keycard.rotation.z = time * 0.8;
      }
      L.alarms.forEach((a, i) => (a.rotation.y = time * 2.6 + i));
      const fl = Math.random() < 0.08 ? 0.15 : 1;
      L.flickM.color.setRGB(1.6 * fl, 1.7 * fl, 1.8 * fl);
      const sg = 0.85 + 0.25 * Math.sin(time * 2);
      L.sigilM.color.setRGB(0.55 * sg, 0.22 * sg, 1.05 * sg); // 紫色（紅色預告圈先睇得清楚）
      L.chains.forEach((c, i) => (c.rotation.z = Math.sin(time * 0.9 + i) * 0.05));
      // 火花
      for (let i = 0; i < L.spLife.length; i++) {
        if (L.spLife[i] <= 0) {
          if (Math.random() < 0.04) {
            const s = L.sparkSrc[Math.floor(Math.random() * L.sparkSrc.length)];
            L.spPos.set(s, i * 3);
            L.spVel.set([(Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3], i * 3);
            L.spLife[i] = 0.5 + Math.random() * 0.6;
          } else {
            L.spPos[i * 3 + 1] = -50;
            continue;
          }
        }
        L.spLife[i] -= dt;
        L.spVel[i * 3 + 1] -= 9 * dt;
        for (let k = 0; k < 3; k++) L.spPos[i * 3 + k] += L.spVel[i * 3 + k] * dt;
        if (L.spPos[i * 3 + 1] < 0.05) L.spLife[i] = 0;
      }
      L.sparks.geometry.attributes.position.needsUpdate = true;
      for (let i = 0; i < L.dPos.length / 3; i++) {
        L.dPos[i * 3 + 1] -= dt * 0.15;
        L.dPos[i * 3] += Math.sin(time * 0.3 + i) * dt * 0.08;
        if (L.dPos[i * 3 + 1] < 0) L.dPos[i * 3 + 1] += 7;
      }
      L.dust.geometry.attributes.position.needsUpdate = true;
    },
  };
  return api;
}
