// 🧬 FUSION Chamber（Issue #25 小朋友：秘密冰隧道盡頭間房「make it A LOT BIGGER」+ 封住嘅門變 Fusion 祭壇）
// 一個好大嘅冰 + 青苔洞穴：高高嘅圓頂（冰柱吊落嚟）、8 條大冰柱、發光水晶、青苔地、發光菇、光柱、飄浮嘅雪粒同青苔孢子
// 西邊：🧬 FUSION ALTAR —— 三級石台、後面一個企起嘅大光環（傳送門，入面冰藍 + 青苔綠漩渦）、
//   兩邊各一個石座：❄️ 北邊（冰）放 Glaciernorath、🐋 南邊（青苔 + 金）放 Royal Skywhale，地上兩條發光線駁去中間
// 外面：成個洞包喺一座雪山入面（以前係浮喺天空嘅方盒）
//
// 用法（tundraSecret.js）：const ch = buildFusionChamber(view)  // view = 雪原 group（y = KINGDOM_Y）
//   ch.update(t, dt)                 // 每格動畫
//   ch.charge(k)                     // 0–1：Fusion 動畫用（光環、線、石座越嚟越光）
//   ch.pedestal(i, k)                // i = 0（Glaciernorath）／1（Skywhale）：石座亮幾多
// 位置（world 座標 x/z，y 由地面計）：FUSION_ALTAR（fusionAltar.js 動畫用）

import * as THREE from 'three';
import { tiledBox } from './biomeArt.js';
import { addPlatform, addCollider, bakeStatic, TUNDRA_CHAMBER, TUNDRA_TUNNEL_Z, KINGDOM_Y } from './world.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { boxOutOfView } from './animalMerge.js'; // ⚡ Issue #38 lag v4

const PI = Math.PI;
const C = TUNDRA_CHAMBER;
const CX = (C.minX + C.maxX) / 2;
const CZ = TUNDRA_TUNNEL_Z;
export const CHAMBER_RX = (C.maxX - C.minX) / 2; // 洞嘅半闊（x）
export const CHAMBER_RZ = (C.maxZ - C.minZ) / 2; // 洞嘅半深（z）
const DOME_H = 27; // 圓頂最高（米）
const WALL_H = 15;
// 祭壇（洞西邊）
const AX = CX - 11;
export const FUSION_ALTAR = {
  x: AX, z: CZ, top: 1.2, // 祭壇頂（三級，每級 0.4）
  ring: { x: AX - 5.5, y: 1.2 + 7, z: CZ, r: 6.2 }, // 企起嘅大光環（面向東）
  peds: [{ x: AX + 3, z: CZ - 11, top: 2.6 }, { x: AX + 3, z: CZ + 11, top: 2.6 }], // 0 = ❄️ Glaciernorath（北）、1 = 🐋 Royal Skywhale（南）
  use: { x: AX + 7.5, z: CZ, r: 5.5 }, // 企喺呢度撳 E
  view: { x: C.maxX - 12, z: CZ }, // 入口睇過去
};

// 一個房一個固定 seed（每次樣子一樣）
function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function add(parent, geo, m, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const glow = (color, k = 1.6, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.25, ...extra });
// 六角水晶（底喺 x,y,z；rx/rz 傾斜；down = 由天花吊落嚟）
const prism = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const prismTip = new THREE.ConeGeometry(0.7, 0.9, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0, down = false) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.rotation.set(rx + (down ? PI : 0), 0, rz);
  parent.add(p);
  add(p, prism, m, 0, len / 2, 0, false).scale.set(r, len, r);
  add(p, prismTip, m, 0, len + r * 0.6, 0, false).scale.set(r, r * 1.4, r);
  return p;
}
// 圓頂喺 (x, z) 有幾高
const domeY = (x, z) => {
  const k = ((x - CX) / (CHAMBER_RX + 3)) ** 2 + ((z - CZ) / (CHAMBER_RZ + 3)) ** 2;
  return k >= 1 ? WALL_H * 0.6 : WALL_H * 0.6 + (DOME_H - WALL_H * 0.6) * Math.sqrt(1 - k);
};

// 地板貼圖：深冰藍 + 裂紋 + 霜花（canvas）
function floorTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  const rand = mulberry(77);
  const grd = g.createRadialGradient(256, 256, 40, 256, 256, 360);
  grd.addColorStop(0, '#9fd3ef');
  grd.addColorStop(1, '#5c8fb6');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.12})`;
    const s = 2 + rand() * 7;
    g.fillRect(rand() * 512, rand() * 512, s, s);
  }
  g.strokeStyle = 'rgba(230,250,255,0.55)';
  for (let i = 0; i < 26; i++) { // 冰裂紋
    g.lineWidth = 0.6 + rand() * 1.6;
    g.beginPath();
    let x = rand() * 512;
    let y = rand() * 512;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rand() - 0.5) * 90;
      y += (rand() - 0.5) * 90;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}
// 傳送門入面嘅漩渦（冰藍 + 青苔綠，兩條螺旋）
function swirlTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(160,240,255,0.9)');
  grd.addColorStop(0.7, 'rgba(40,120,200,0.55)');
  grd.addColorStop(1, 'rgba(10,30,80,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  for (const [col, off] of [['rgba(120,255,160,0.85)', 0], ['rgba(170,230,255,0.9)', PI]]) {
    g.strokeStyle = col;
    for (let w = 0; w < 3; w++) {
      g.lineWidth = 7 - w * 2;
      g.beginPath();
      for (let i = 0; i <= 120; i++) {
        const k = i / 120;
        const a = off + k * PI * 3.2 + w * 0.25;
        const r = 8 + k * 116;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// 發光符文圈（石座、祭壇地上）
function runeTexture(color) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 8;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(0, 0, 118, 0, PI * 2);
  g.stroke();
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 96, 0, PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) { // 一粒粒符文
    g.save();
    g.rotate((i / 12) * PI * 2);
    g.translate(0, -107);
    g.fillRect(-2, -6, 4, 12);
    if (i % 2) g.fillRect(-6, -2, 12, 4);
    else { g.beginPath(); g.arc(0, 0, 4, 0, PI * 2); g.stroke(); }
    g.restore();
  }
  g.lineWidth = 3;
  for (let k = 0; k < 2; k++) { // 兩個三角形 = 六角星
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * PI * 2 + k * PI / 3 - PI / 2;
      if (i === 0) g.moveTo(Math.cos(a) * 88, Math.sin(a) * 88);
      else g.lineTo(Math.cos(a) * 88, Math.sin(a) * 88);
    }
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, 40, 0, PI * 2);
  g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const addMat = (map, color = 0xffffff, opacity = 0.8) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });

export function buildFusionChamber(view) {
  const rand = mulberry(2511);
  const root = new THREE.Group(); // 唔郁嘅 → 最後焊埋（bakeStatic）
  const live = new THREE.Group(); // 會郁嘅
  view.add(live);
  const rock = std(0x3c475a);
  const rock2 = std(0x2b3344);
  const rockSnow = std(0xe8f1fb, { roughness: 0.95 });
  const ice = new THREE.MeshStandardMaterial({ color: 0x9fd2f5, roughness: 0.12, metalness: 0.1, emissive: 0x1565c0, emissiveIntensity: 0.4, flatShading: true, transparent: true, opacity: 0.92 });
  const iceDeep = new THREE.MeshStandardMaterial({ color: 0x5b9fd8, roughness: 0.15, emissive: 0x0d47a1, emissiveIntensity: 0.45, flatShading: true });
  const moss = std(0x4f8f3a);
  const moss2 = std(0x7cb342);
  const moss3 = std(0x2f6b2a);
  const cyan = glow(0x40c4ff, 1.8);
  const purple = glow(0xb388ff, 1.7);
  const green = glow(0x69f0ae, 1.6);
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b632, metalness: 0.8, roughness: 0.3, emissive: 0x6d4c00, emissiveIntensity: 0.4 });
  const stoneAltar = std(0x55657c);
  const stoneAltar2 = std(0x6d7f97);
  const dodeca = new THREE.DodecahedronGeometry(1, 0);
  const ico = new THREE.IcosahedronGeometry(1, 0);

  // ---- 地：石底（接住天空島）+ 冰地（貼圖）+ 青苔一塊塊 + 雪堆 ----
  addPlatform(C, KINGDOM_Y);
  add(root, tiledBox(C.maxX - C.minX + 8, 13, C.maxZ - C.minZ + 8, 3), rock2, CX, -6.55, CZ, false);
  const floor = add(root, new THREE.CylinderGeometry(1, 1, 0.1, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.18, metalness: 0.25, emissive: 0x0d47a1, emissiveIntensity: 0.18 }), CX, 0.0, CZ, false);
  floor.scale.set(CHAMBER_RX + 2, 1, CHAMBER_RZ + 2);
  // 青苔（唔規則嘅扁圓，兩三隻綠疊埋）
  const mossPatch = (x, z, r) => {
    const n = 7 + Math.floor(rand() * 5);
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * PI * 2;
      const rr = r * (0.7 + rand() * 0.5);
      return new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr);
    });
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts));
    geo.rotateX(-PI / 2);
    add(root, geo, moss, x, 0.07, z, false);
    add(root, geo, moss2, x + (rand() - 0.5) * r * 0.4, 0.08, z + (rand() - 0.5) * r * 0.4, false).scale.setScalar(0.55);
    for (let i = 0; i < 4; i++) add(root, dodeca, i % 2 ? moss3 : moss, x + (rand() - 0.5) * r * 1.4, 0.05, z + (rand() - 0.5) * r * 1.4).scale.set(0.3 + rand() * 0.5, 0.15 + rand() * 0.2, 0.3 + rand() * 0.5); // 青苔波波
  };
  const ellipse = (k, a) => [CX + Math.cos(a) * CHAMBER_RX * k, CZ + Math.sin(a) * CHAMBER_RZ * k];
  for (let i = 0; i < 26; i++) {
    const a = rand() * PI * 2;
    const k = 0.35 + rand() * 0.55;
    const [x, z] = ellipse(k, a);
    if (Math.hypot(x - AX, z - CZ) < 12 || (Math.abs(z - CZ) < 4 && x > CX)) continue; // 祭壇同入口條路留空
    mossPatch(x, z, 1.4 + rand() * 2.2);
  }
  // 條路：入口去祭壇，兩邊一粒粒發光小水晶（帶路）
  for (let x = C.maxX - 4; x > AX + 9; x -= 3) for (const s of [-1, 1]) crystal(root, x, 0, CZ + s * 2.6, 0.14, 0.35 + rand() * 0.3, s > 0 ? green : cyan, (rand() - 0.5) * 0.3, s * 0.2);

  // ---- 洞壁：一圈大石（唔規則）+ 冰板 + 底部青苔 + 發光水晶紋；東邊入口留窿 ----
  const N = 64;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2;
    const [x, z] = ellipse(1.06, a);
    if (Math.abs(z - CZ) < 3.6 && x > CX) continue; // 隧道入口
    const out = [Math.cos(a) * 2.2, Math.sin(a) * 2.2];
    const big = 2.4 + rand() * 1.6;
    add(root, dodeca, rock, x + out[0] * 0.3, big * 0.6, z + out[1] * 0.3).scale.set(big, big * 1.1, big);
    const h2 = 3 + rand() * 2;
    add(root, dodeca, i % 3 ? rock : rock2, x + out[0] * 0.6, big + h2 * 0.8, z + out[1] * 0.6).scale.set(h2 * 0.9, h2, h2 * 0.9);
    add(root, dodeca, rock2, x + out[0], big + h2 + 4.5, z + out[1]).scale.set(3.4, 4.6, 3.4);
    if (i % 2 === 0) { // 冰板（貼住石壁，一嚿嚿）
      const s = add(root, ico, i % 4 ? ice : iceDeep, x - out[0] * 0.15, 3.5 + rand() * 6, z - out[1] * 0.15, false);
      s.scale.set(1.0 + rand() * 0.6, 2.5 + rand() * 2.5, 1.0 + rand() * 0.6);
      s.rotation.set(rand() * 0.4, rand() * 3, rand() * 0.4);
    }
    // 底部青苔（向洞入面）
    if (rand() < 0.75) add(root, dodeca, rand() < 0.5 ? moss : moss3, x - out[0] * 0.5, 0.4, z - out[1] * 0.5).scale.set(1.4 + rand(), 0.55 + rand() * 0.4, 1.4 + rand());
    // 掛住嘅青苔藤（由高處垂落）
    if (i % 3 === 1) for (let v = 0; v < 3; v++) {
      const len = 2 + rand() * 4;
      add(root, new THREE.BoxGeometry(0.16, len, 0.16), v % 2 ? moss2 : moss, x - out[0] * 0.55 + (rand() - 0.5) * 1.5, 9 + rand() * 3 - len / 2, z - out[1] * 0.55 + (rand() - 0.5) * 1.5, false);
    }
    // 牆上發光水晶叢（冰藍／紫／綠）
    if (i % 4 === 2) {
      const m = [cyan, purple, green][(i / 4 | 0) % 3];
      const y = 1.2 + rand() * 7;
      for (let c = 0; c < 4; c++) crystal(root, x - out[0] * 0.55, y, z - out[1] * 0.55, 0.18 + rand() * 0.2, 0.8 + rand() * 1.6, m, (rand() - 0.5) * 0.9 - Math.sin(a) * 0.6, (rand() - 0.5) * 0.9 + Math.cos(a) * 0.6);
    }
  }
  // 地上大水晶叢（貼住洞壁）
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2 + 0.2;
    const [x, z] = ellipse(0.86, a);
    if (Math.abs(z - CZ) < 6 && x > CX) continue;
    if (Math.hypot(x - FUSION_ALTAR.ring.x, z - CZ) < 9) continue;
    const m = [cyan, purple, green, cyan][i % 4];
    const n = 4 + Math.floor(rand() * 3);
    for (let c = 0; c < n; c++) crystal(root, x + (rand() - 0.5) * 1.6, 0, z + (rand() - 0.5) * 1.6, 0.3 + rand() * 0.35, 1.5 + rand() * 3.2, m, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.8);
    addCollider(x, z, 1.4);
  }

  // ---- 圓頂（凹凸石，入面深藍）+ 外面成座雪山 ----
  const domeGeo = new THREE.SphereGeometry(1, 40, 14, 0, PI * 2, 0, PI / 2);
  { // 凹凸
    const p = domeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (Math.sin(p.getX(i) * 9.1 + p.getZ(i) * 5.3) * 0.5 + Math.sin(p.getZ(i) * 13.7 - p.getX(i) * 3.1) * 0.5) * 0.05;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    domeGeo.computeVertexNormals();
  }
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x4a5d7e, roughness: 0.8, flatShading: true, side: THREE.BackSide, emissive: 0x15325c, emissiveIntensity: 0.6 });
  const dome = add(root, domeGeo, domeMat, CX, WALL_H * 0.6, CZ, true);
  dome.scale.set(CHAMBER_RX + 3, DOME_H - WALL_H * 0.6, CHAMBER_RZ + 3);
  // 外面嘅雪山（遠處見到：唔再係浮喺天嘅盒）
  // 半徑 60：唔好伸出去雪原（隧道口同冰磚喺 x -57）；低過 22 米嘅部分俾雪原左邊石崖遮住
  const MTN_R = 60;
  const MTN_H = 82;
  const mtnR = (y) => MTN_R * (1 - y / MTN_H) + 0.5; // 喺高度 y 座山有幾闊（外面鋪雪用）
  const mtn = add(root, new THREE.ConeGeometry(MTN_R, MTN_H, 14, 1), std(0x56657c), CX, MTN_H / 2 - 0.5, CZ, false);
  mtn.rotation.y = 0.3;
  add(root, new THREE.ConeGeometry(mtnR(48), MTN_H - 48, 14, 1), std(0xf3f8ff, { roughness: 0.95 }), CX, 48 + (MTN_H - 48) / 2 - 0.4, CZ, false).rotation.y = 0.3; // 雪頂
  add(root, new THREE.CylinderGeometry(mtnR(33), mtnR(27), 6, 14, 1, true), rockSnow, CX, 30 - 0.5, CZ, false).rotation.y = 0.3; // 半山雪帶
  // 天花吊落嚟嘅大冰柱 + 發光水晶
  for (let i = 0; i < 70; i++) {
    const a = rand() * PI * 2;
    const k = Math.sqrt(rand()) * 0.95;
    const [x, z] = ellipse(k, a);
    const y = domeY(x, z) - 0.4;
    const len = 1.2 + rand() * (4.5 - k * 2);
    const r = 0.25 + rand() * 0.45;
    if (i % 5 === 0) crystal(root, x, y + 0.2, z, r * 0.6, len * 0.6, [cyan, purple, green][i % 3], (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, true);
    else add(root, new THREE.ConeGeometry(r, len, 5), i % 3 ? ice : iceDeep, x, y - len / 2, z, false).rotation.set(PI, rand() * 3, 0);
  }
  // 天花嘅青苔（一笪笪 + 垂落嚟嘅藤）
  for (let i = 0; i < 16; i++) {
    const a = rand() * PI * 2;
    const [x, z] = ellipse(0.45 + rand() * 0.45, a);
    const y = domeY(x, z) - 0.2;
    add(root, dodeca, moss3, x, y, z, false).scale.set(1.8 + rand() * 1.5, 0.5, 1.8 + rand() * 1.5);
    for (let v = 0; v < 3; v++) {
      const len = 1.5 + rand() * 3.5;
      add(root, new THREE.BoxGeometry(0.13, len, 0.13), v % 2 ? moss2 : moss, x + (rand() - 0.5) * 2, y - len / 2, z + (rand() - 0.5) * 2, false);
    }
  }

  // ---- 8 條大冰柱（由地頂到天花）：六角、入面發光、底同頂有青苔／石 ----
  const pillarCore = glow(0x80deea, 1.4);
  const PILLARS = [0.55, 1.15, 1.85, 2.45, 3.85, 4.45, 5.15, 5.75].map((a) => ellipse(0.7, a));
  for (const [x, z] of PILLARS) {
    const top = domeY(x, z);
    const r = 1.5 + rand() * 0.5;
    const col = add(root, new THREE.CylinderGeometry(r * 0.85, r, top, 6), ice, x, top / 2, z);
    col.rotation.y = rand() * 3;
    add(root, new THREE.CylinderGeometry(r * 0.3, r * 0.36, top - 1, 6), pillarCore, x, top / 2, z, false);
    add(root, new THREE.CylinderGeometry(r * 1.7, r * 1.15, 3, 6), ice, x, top - 1.5, z, false).rotation.y = 0.5; // 頂（散開）
    add(root, new THREE.CylinderGeometry(r * 1.2, r * 1.6, 1.2, 6), rock, x, 0.6, z).rotation.y = 0.2; // 底石
    for (let m = 0; m < 7; m++) { // 底嘅青苔圈
      const b = (m / 7) * PI * 2;
      add(root, dodeca, m % 2 ? moss : moss2, x + Math.cos(b) * r * 1.5, 0.7 + rand() * 0.3, z + Math.sin(b) * r * 1.5).scale.set(0.7 + rand() * 0.4, 0.45, 0.7 + rand() * 0.4);
    }
    for (let c = 0; c < 3; c++) crystal(root, x + (rand() - 0.5) * r * 2.4, 1.1, z + (rand() - 0.5) * r * 2.4, 0.16, 0.6 + rand() * 0.6, rand() < 0.5 ? cyan : green, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.8);
    addCollider(x, z, r + 0.6);
  }

  // ---- 發光菇（青苔入面，一叢叢）----
  const capM = glow(0x64ffda, 1.3);
  const capM2 = glow(0xb388ff, 1.3);
  const stemM = std(0xd7e8e0);
  const mushroom = (x, z, s, m) => {
    add(root, new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.5 * s, 6), stemM, x, 0.25 * s, z, false);
    add(root, new THREE.SphereGeometry(0.28 * s, 8, 5, 0, PI * 2, 0, PI / 2), m, x, 0.48 * s, z, false).scale.y = 0.7;
  };
  for (let i = 0; i < 18; i++) {
    const a = rand() * PI * 2;
    const [x, z] = ellipse(0.8 + rand() * 0.15, a);
    if (Math.abs(z - CZ) < 5 && x > CX) continue;
    for (let k = 0; k < 4; k++) mushroom(x + (rand() - 0.5) * 1.6, z + (rand() - 0.5) * 1.6, 0.8 + rand() * 1.2, i % 3 ? capM : capM2);
  }

  // ================= 🧬 FUSION ALTAR =================
  const A = FUSION_ALTAR;
  // 三級石台（每級 0.4 米，行得上；四方 + 冰邊 + 發光符文線）
  [[22, 0.4], [16.5, 0.8], [11, 1.2]].forEach(([w, h], i) => {
    add(root, tiledBox(w, h, w, 2.2), i % 2 ? stoneAltar2 : stoneAltar, A.x, h / 2, A.z);
    for (const s of [-1, 1]) {
      add(root, new THREE.BoxGeometry(w + 0.1, 0.08, 0.22), i === 2 ? cyan : green, A.x, h - 0.02, A.z + s * (w / 2 - 0.05), false);
      add(root, new THREE.BoxGeometry(0.22, 0.08, w + 0.1), i === 2 ? cyan : green, A.x + s * (w / 2 - 0.05), h - 0.02, A.z, false);
    }
    addPlatform({ minX: A.x - w / 2, maxX: A.x + w / 2, minZ: A.z - w / 2, maxZ: A.z + w / 2 }, KINGDOM_Y + h);
    // 四角：細冰柱 + 青苔
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = A.x + sx * (w / 2 - 0.7);
      const cz = A.z + sz * (w / 2 - 0.7);
      if (i === 0) crystal(root, cx, h, cz, 0.3, 1.6, ice, sx * 0.2, sz * 0.2);
      if (i === 1) add(root, dodeca, moss, cx, h + 0.1, cz).scale.set(0.8, 0.35, 0.8);
    }
  });
  // 祭壇頂地上嘅大符文圈（會轉）
  const runeTex = runeTexture('#9fe8ff');
  const runeMat = addMat(runeTex, 0xffffff, 0.7);
  const rune = add(live, new THREE.PlaneGeometry(10, 10), runeMat, A.x, A.top + 0.03, A.z, false);
  rune.rotation.x = -PI / 2;
  // 兩條發光線：石座 → 祭壇中間（冰藍、青苔綠）
  const lineMats = [glow(0x40c4ff, 1.2), glow(0x69f0ae, 1.2)];
  A.peds.forEach((p, i) => {
    const dx = A.x - p.x;
    const dz = A.z - p.z;
    const len = Math.hypot(dx, dz);
    const ln = add(live, new THREE.BoxGeometry(0.35, 0.06, len), lineMats[i], (p.x + A.x) / 2, 0.06, (p.z + A.z) / 2, false);
    ln.rotation.y = Math.atan2(dx, dz);
    ln.position.y = 1.25; // 喺祭壇頂嗰級（遠嗰頭會穿入石台，冇問題）
  });

  // ---- 企起嘅大光環（傳送門，面向東）----
  const R = A.ring;
  const ringG = new THREE.Group();
  ringG.position.set(R.x, R.y, R.z);
  ringG.rotation.y = PI / 2; // 個環喺 YZ 平面（面向 +x）
  live.add(ringG);
  // 外框：一節節冰同青苔石（唔郁，放 root）
  const frame = new THREE.Group();
  frame.position.copy(ringG.position);
  frame.rotation.copy(ringG.rotation);
  root.add(frame);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    const seg = add(frame, new THREE.BoxGeometry(1.7, 1.25, 1.3), i % 2 ? stoneAltar2 : iceDeep, Math.cos(a) * (R.r + 0.5), Math.sin(a) * (R.r + 0.5), 0);
    seg.rotation.z = a;
    if (i % 2 === 0) add(frame, dodeca, moss, Math.cos(a) * (R.r + 1.1), Math.sin(a) * (R.r + 1.1), 0.2).scale.set(0.6, 0.4, 0.8);
    if (i % 3 === 0) crystal(frame, Math.cos(a) * (R.r + 1.1), Math.sin(a) * (R.r + 1.1), 0, 0.22, 1.3, i % 2 ? green : cyan, 0, a - PI / 2);
  }
  add(frame, new THREE.TorusGeometry(R.r - 0.15, 0.16, 8, 64), cyan, 0, 0, 0.55, false);
  add(frame, new THREE.TorusGeometry(R.r - 0.15, 0.16, 8, 64), green, 0, 0, -0.55, false);
  // 底座（兩邊大石 + 冰角）
  for (const s of [-1, 1]) {
    add(root, dodeca, rock, R.x, 1.8, R.z + s * (R.r + 0.6)).scale.set(1.8, 2.4, 1.8);
    crystal(root, R.x, 1.2, R.z + s * (R.r + 1.8), 0.45, 4.2, ice, 0, 0);
    crystal(root, R.x - 1, 1.2, R.z + s * (R.r + 1.2), 0.3, 2.6, s > 0 ? green : cyan, 0.3, s * 0.3);
  }
  // 入面：兩層漩渦（反方向轉）+ 一圈會轉嘅細符文石
  const swirlTex = swirlTexture();
  const swirlMat = addMat(swirlTex, 0xffffff, 0.55);
  const swirlMat2 = addMat(swirlTex, 0x9fffcf, 0.35);
  const swirl = add(ringG, new THREE.CircleGeometry(R.r - 0.2, 48), swirlMat, 0, 0, 0, false);
  const swirl2 = add(ringG, new THREE.CircleGeometry(R.r - 0.2, 48), swirlMat2, 0, 0, 0.05, false);
  swirl2.scale.x = -1;
  const orbitStones = Array.from({ length: 8 }, (_, i) => {
    const m = add(ringG, new THREE.OctahedronGeometry(0.45, 0), i % 2 ? green : cyan, 0, 0, 0.9, false);
    m.scale.y = 1.6;
    return m;
  });
  // 牌
  const sign = makeSign([
    { text: '🧬 FUSION ALTAR 🧬', size: 0.27, color: '#b9f6ca' },
    { text: 'Fuse 1 ❄️ Glaciernorath + 1 🐋 Royal Skywhale', size: 0.12 },
    { text: '= ??? the most powerful pet ever ???', size: 0.13, color: '#e1bee7' },
    { text: 'Stand on the altar and press E', size: 0.12, color: '#80d8ff' },
  ], 6.5, 2.4, THEMES.ice);
  sign.position.set(A.x + 5.8, A.top + 1.4, A.z - 7.5);
  sign.rotation.y = PI / 2 - 0.35;
  root.add(sign);
  add(root, new THREE.BoxGeometry(0.3, 2.2, 0.3), stoneAltar2, A.x + 5.8, A.top + 0.1, A.z - 7.5);
  const title = makeLabel([{ text: '🧬 FUSION ALTAR', color: '#b9f6ca' }], 2.4);
  title.position.set(R.x, R.y + R.r + 2.6, R.z);
  live.add(title);

  // ---- 兩個石座：❄️ 冰（北）、🐋 青苔 + 金（南）----
  const pedRunes = [];
  const pedGlows = [];
  A.peds.forEach((p, i) => {
    const iceSide = i === 0;
    const mainM = iceSide ? iceDeep : stoneAltar;
    const accent = iceSide ? cyan : green;
    add(root, new THREE.CylinderGeometry(2.6, 3.0, 0.5, 10), stoneAltar, p.x, 0.25, p.z);
    add(root, new THREE.CylinderGeometry(2.0, 2.4, 0.5, 10), mainM, p.x, 0.75, p.z);
    add(root, new THREE.CylinderGeometry(1.1, 1.4, 1.2, 8), mainM, p.x, 1.6, p.z);
    add(root, new THREE.CylinderGeometry(2.1, 1.3, 0.4, 10), iceSide ? ice : gold, p.x, 2.4, p.z);
    add(root, new THREE.TorusGeometry(2.05, 0.08, 6, 40), accent, p.x, 2.62, p.z, false).rotation.x = PI / 2;
    // 裝飾：冰座 = 一圈冰角；青苔座 = 青苔 + 金色鰭形
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * PI * 2 + 0.3;
      if (iceSide) crystal(root, p.x + Math.cos(b) * 2.5, 0.5, p.z + Math.sin(b) * 2.5, 0.22, 1.4 + (k % 2) * 0.8, ice, Math.sin(b) * 0.35, -Math.cos(b) * 0.35);
      else {
        add(root, dodeca, k % 2 ? moss : moss2, p.x + Math.cos(b) * 2.5, 0.6, p.z + Math.sin(b) * 2.5).scale.set(0.7, 0.45, 0.7);
        const fin = add(root, new THREE.ConeGeometry(0.35, 1.4, 4), gold, p.x + Math.cos(b) * 2.2, 1.3, p.z + Math.sin(b) * 2.2, false);
        fin.rotation.set(Math.sin(b) * 0.4, 0, -Math.cos(b) * 0.4);
      }
    }
    const rt = add(live, new THREE.PlaneGeometry(3.8, 3.8), addMat(runeTexture(iceSide ? '#80d8ff' : '#69f0ae'), 0xffffff, 0.75), p.x, p.top + 0.05, p.z, false);
    rt.rotation.x = -PI / 2;
    pedRunes.push(rt);
    // 上面浮住嘅光柱（Fusion 動畫先亮）
    const beamM = new THREE.MeshBasicMaterial({ color: iceSide ? 0x80d8ff : 0x69f0ae, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = add(live, new THREE.CylinderGeometry(1.6, 1.9, 14, 20, 1, true), beamM, p.x, p.top + 7, p.z, false);
    pedGlows.push({ beamM, beam, rt, k: 0 });
    const lab = makeLabel([{ text: iceSide ? '❄️ Glaciernorath' : '🐋 Royal Skywhale', color: iceSide ? '#80d8ff' : '#b9f6ca' }], 1.7);
    lab.position.set(p.x, p.top + 2.4, p.z);
    live.add(lab);
    addCollider(p.x, p.z, 2.9);
  });

  // ---- 光柱（由天花裂縫射落嚟，淡淡藍）----
  const shaftM = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const shafts = [[A.x, A.z, 5.5], [CX + 8, CZ - 9, 3], [CX + 4, CZ + 11, 2.6]].map(([x, z, r]) => {
    const y = domeY(x, z);
    const s = add(live, new THREE.CylinderGeometry(r * 0.35, r, y, 24, 1, true), shaftM, x, y / 2, z, false);
    return s;
  });

  // ---- 飄浮粒子：雪粒（白藍）+ 青苔孢子（綠）----
  const motes = (n, color, size, h) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seeds = [];
    for (let i = 0; i < n; i++) {
      const a = rand() * PI * 2;
      const k = Math.sqrt(rand()) * 0.92;
      seeds.push({ x: Math.cos(a) * CHAMBER_RX * k, z: Math.sin(a) * CHAMBER_RZ * k, y: rand() * h, p: rand() * 6, s: 0.3 + rand() * 0.6 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.position.set(CX, 0, CZ);
    pts.frustumCulled = false;
    live.add(pts);
    return (t) => {
      seeds.forEach((s, i) => {
        pos[i * 3] = s.x + Math.sin(t * 0.3 + s.p) * 1.2;
        pos[i * 3 + 1] = (s.y + t * s.s * 0.4) % h;
        pos[i * 3 + 2] = s.z + Math.cos(t * 0.25 + s.p) * 1.2;
      });
      geo.attributes.position.needsUpdate = true;
    };
  };
  const snowMotes = motes(260, 0xe1f5fe, 0.16, 20);
  const spores = motes(120, 0xb9f6ca, 0.2, 9);

  bakeStatic(root, view);

  // ================= 動畫 =================
  let charge = 0;
  return {
    update(t) {
      const c = charge;
      rune.rotation.z = t * (0.15 + c * 1.5);
      runeMat.opacity = 0.55 + Math.sin(t * 2) * 0.15 + c * 0.4;
      swirl.rotation.z = -t * (0.6 + c * 4);
      swirl2.rotation.z = t * (0.4 + c * 3);
      swirlMat.opacity = 0.5 + Math.sin(t * 1.7) * 0.08 + c * 0.45;
      swirlMat2.opacity = 0.3 + c * 0.5;
      orbitStones.forEach((m, i) => {
        const a = (i / 8) * PI * 2 + t * (0.4 + c * 2.5);
        const r = R.r - 0.9 - c * 1.5;
        m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.9);
        m.rotation.y = t * 2 + i;
      });
      cyan.emissiveIntensity = 1.6 + Math.sin(t * 2.6) * 0.4 + c * 2;
      green.emissiveIntensity = 1.4 + Math.sin(t * 2.2 + 1) * 0.4 + c * 2;
      purple.emissiveIntensity = 1.5 + Math.sin(t * 1.9 + 2) * 0.4;
      pillarCore.emissiveIntensity = 1.2 + Math.sin(t * 1.3) * 0.3 + c;
      lineMats.forEach((m, i) => (m.emissiveIntensity = 0.9 + Math.max(0, Math.sin(t * 4 - i * PI)) * 0.8 + c * 3));
      pedGlows.forEach((g, i) => {
        g.beamM.opacity = g.k * (0.25 + Math.sin(t * 6 + i) * 0.05);
        g.beam.scale.set(1 - g.k * 0.3, 1, 1 - g.k * 0.3);
        g.rt.rotation.z = t * (i ? -0.5 : 0.5) * (1 + g.k * 4);
      });
      shaftM.opacity = 0.06 + Math.sin(t * 0.7) * 0.015 + c * 0.08;
      // ⚡ Issue #38 lag v4：個洞喺可視距離外／你後面（例如企喺 Hub）：雪粒、孢子（380 粒每格重寫 + 上載）唔使郁（跟時間計，返嚟即刻啱）
      if (!boxOutOfView(C.minX - 5, -10, C.minZ - 5, C.maxX + 5, KINGDOM_Y + 40, C.maxZ + 5)) {
        snowMotes(t);
        spores(t);
      }
    },
    charge(k) {
      charge = Math.max(0, Math.min(1, k));
    },
    pedestal(i, k) {
      pedGlows[i].k = Math.max(0, Math.min(1, k));
    },
    shafts,
  };
}
