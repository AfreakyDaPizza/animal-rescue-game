// 🏘️ Snowy Village（Issue #38 第 1 階段）：Frozen Lab 出口之後嘅村，Krampus' Dimension 第 2 部分（pt 2 event）由呢度開始
// 小朋友：「after run far away later you'll find a village and thats where you start the playing the pt 2 event … first part of there you
//   can go swimming in the cold ocean … at the surface you'll meet rud who will help you through the dive … then theres the 2nd part
//   bunker finding youll have to find gunner besides the house」
// 第 2 階段（潛水）：🤿 Rud 用 dive/rud.js，撳 E 傾偈 → Dive Shop；碼頭尾 DIVE_SPOT 撳 E 落水（dimension.js + dive/）
// 第 1 階段：🌊 Rud（碼頭）、💥 Gunner（佢屋側邊）、🚂 Holly Train 月台、🌲 去 The Wilderness 嘅閘 = 全部「coming soon」；⬅ 返 Hub 傳送門
// 第 4 階段：🌲 Wilderness 閘開咗（兩扇木門行近自己打開；dimension.js 行入去 → wilderness/wilderness.js）
// 第 3a 階段：💥 Gunner 短片 + 🚂 Holly Train 上車去 Bunker Grounds（dimension.js + bunkerHunt/），月台停住嘅火車喺 bunkerHunt/hunt.js 起
// 樣：方塊雪屋（窗有暖光）、街燈、結冰噴水池廣場、松樹、圍欄、結冰嘅海 + 木碼頭、紅紫 Krampus 天空（kit.js krampusSky）
// 2026-12-10 v2（Issue #38 12:08「MAKE THE DESTINATIONS TO THE PARTS CLOSER THAT WAY THE PLAYER SEES IT AND PLAYS IT」）：
//   成條村縮細（z -346 → -420），4 個玩嘅地方由村口／傳送門一望就見：左 🌊 Rud 碼頭、右 💥 Gunner、右後 🚂 月台、正前 🌲 閘。
//   每個地方有 ✨ 發光光柱（beacons，好遠都見到）+ 頭頂大字牌；廣場中間 🧭 大路牌（箭咀指住 4 個地方）。噴水池矮咗（唔擋住個閘）。
//
// const v = buildVillage(scene)
//   v.boxes（撞牆）、v.npcs（[{ id, name, x, z, head: Vector3, lines, look(px, pz) }]）
//   v.spots → 撳 E 嘅地方（[{ x, z, r, prompt, id }]）、v.portal = { x, z, rotY, mat }、v.ward（村口結界）、v.beacons（✨ 光柱）
//   v.update(dt, time, playerPos)

import * as THREE from 'three';
import { createBuilder, plainSign, vortexMaterial, rng } from './kit.js';
import { VILLAGE, RUD, PIER, GUNNER, GUNNER_HOUSE, STATION, WILDERNESS, RETURN_PORTAL, LAB, DIVE_SPOT, DIVE_HOLE, FORGE_PLOT, FROSTWAY_PORTAL } from './shape.js';
import { buildRud } from './dive/rud.js'; // 🤿 第 2 階段：新 Rud（會郁）

const PI = Math.PI;
// 🪧 清晰大字牌（1024 闊 canvas；kit.js plainSign 得 512，遠睇會矇）：漸變底 + 發光邊 + 字有影
function hiSign(w, h, title, sub, { bg = '#0c2238', border = '#7fdcff', glow = 1.5 } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const pad = H * 0.07;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#05080f');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(pad, pad, W - pad * 2, H - pad * 2, H * 0.22);
  g.fill();
  g.lineWidth = H * 0.06;
  g.strokeStyle = border;
  g.shadowColor = border;
  g.shadowBlur = H * 0.12;
  g.stroke();
  g.shadowBlur = 0;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const font = 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif';
  g.shadowColor = 'rgba(0,0,0,.7)';
  g.shadowOffsetY = H * 0.03;
  g.fillStyle = '#ffffff';
  g.font = `700 ${H * (sub ? 0.36 : 0.5)}px ${font}`;
  g.fillText(title, W / 2, sub ? H * 0.4 : H / 2, W * 0.88);
  if (sub) {
    g.fillStyle = border;
    g.font = `600 ${H * 0.21}px ${font}`;
    g.fillText(sub, W / 2, H * 0.72, W * 0.86);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }));
  m.material.color.setScalar(glow);
  return m;
}
const WARM = [2.6, 1.55, 0.55]; // 窗／燈暖光（> 1 = bloom）
const COLD = [0.4, 1.6, 2.6];
const RED = [2.4, 0.25, 0.35];

export function buildVillage(scene) {
  const B = createBuilder();
  const group = new THREE.Group();
  group.name = 'snowyVillage';
  scene.add(group);
  const r = rng(77);
  const GZ = VILLAGE.gateZ;

  // ================= 地面 =================
  // 雪地（Lab 出口外面 → 村尾）+ 遠處雪原
  const SX0 = VILLAGE.shoreX - 2;
  B.box('snow', SX0, -13, -0.4, 0, -500, 30, 0xf2f6ff);
  B.box('snow', 13, 140, -0.4, 0, -500, 30, 0xf2f6ff);
  B.box('snow', -13, 13, -0.4, 0, -500, LAB.zExit - 1.5, 0xf2f6ff);
  // Lab 出口 → 村口：踩實咗嘅雪路
  B.box('cobble', -3, 3, 0, 0.02, GZ, LAB.zExit - 1.6, 0xb9bdd0);
  // 村大街 + 廣場
  B.box('cobble', -3, 3, 0, 0.02, WILDERNESS.z + 1, GZ, 0xffffff);
  B.geo('cobble', new THREE.CylinderGeometry(VILLAGE.square.r, VILLAGE.square.r, 0.03, 40), VILLAGE.square.x, 0.015, VILLAGE.square.z, 0xffffff);
  // 去碼頭嘅路 + 去 Gunner／車站
  B.box('cobble', PIER.x1 - 1, -3, 0, 0.02, PIER.z - 1.5, PIER.z + 1.5, 0xe0e0ea);
  B.box('cobble', 3, STATION.x - 11, 0, 0.02, STATION.z - 1.5, STATION.z + 1.5, 0xe0e0ea);
  B.box('cobble', 3, GUNNER.x + 1, 0, 0.02, GUNNER.z - 1.5, GUNNER.z + 1.5, 0xe0e0ea);

  // 兩邊雪坡（Lab 出口外面條路，兩邊有雪堆 + 松樹）
  for (let z = LAB.zExit - 4; z > GZ + 2; z -= 3.5) {
    for (const s of [-1, 1]) {
      const x = s * (6 + r() * 3);
      const h = 0.5 + r() * 1.4;
      B.geo('snow', new THREE.SphereGeometry(1.8 + r(), 8, 6), x, -0.6 + h * 0.4, z, 0xf4f8ff, { sy: 0.6 });
    }
  }

  // ================= 🌲 松樹 =================
  const pine = (x, z, s = 1, lights = false) => {
    B.box('wood', x - 0.25 * s, x + 0.25 * s, 0, 1.2 * s, z - 0.25 * s, z + 0.25 * s, 0x8a6a50);
    const tiers = [[2.3, 2.2, 1.0], [1.8, 2.0, 2.4], [1.3, 1.8, 3.7], [0.8, 1.5, 4.9]];
    for (const [rad, h, y] of tiers) {
      B.geo('paint', new THREE.ConeGeometry(rad * s, h * s, 7), x, (y + h / 2) * s, z, 0x1f4a3a);
      B.geo('snow', new THREE.ConeGeometry(rad * s * 0.82, h * s * 0.45, 7), x, (y + h * 0.78) * s, z, 0xffffff);
    }
    if (lights) {
      const cols = [RED, [0.3, 2.4, 0.6], [2.6, 2.0, 0.3], [0.4, 1.2, 2.8], [2.2, 0.4, 2.4]];
      for (let i = 0; i < 46; i++) {
        const t = r();
        const y = (1.2 + t * 4.6) * s;
        const rad = (2.2 - t * 1.6) * s;
        const a = r() * PI * 2;
        B.box('glow', x + Math.cos(a) * rad - 0.09, x + Math.cos(a) * rad + 0.09, y - 0.09, y + 0.09, z + Math.sin(a) * rad - 0.09, z + Math.sin(a) * rad + 0.09, r.pick(cols));
      }
      B.geo('glow', new THREE.OctahedronGeometry(0.5 * s, 0), x, 6.7 * s, z, [3, 2.4, 0.6]);
    }
    B.solid({ x0: x - 0.5 * s, x1: x + 0.5 * s, y0: 0, y1: 6 * s, z0: z - 0.5 * s, z1: z + 0.5 * s });
  };
  // 村外圍一圈松樹（密）
  for (let z = GZ - 2; z > VILLAGE.z1 - 6; z -= 4.5) {
    if (Math.abs(z - (STATION.z - 5)) < 5) continue; // 路軌
    pine(VILLAGE.x1 + 2 + r() * 4, z + r() * 2, 1 + r() * 0.5);
    pine(VILLAGE.x1 + 8 + r() * 5, z + r() * 2, 1.2 + r() * 0.6);
  }
  for (let x = VILLAGE.shoreX + 3; x < VILLAGE.x1 + 10; x += 4.5) {
    if (Math.abs(x) < 7) continue;
    pine(x + r() * 2, VILLAGE.z1 - 2 - r() * 3, 1 + r() * 0.6);
    pine(x + r() * 2, VILLAGE.z1 - 9 - r() * 4, 1.3 + r() * 0.6);
  }
  // Wilderness 閘後面：一片黑森林
  for (let i = 0; i < 40; i++) pine(r.range(-24, 24), r.range(WILDERNESS.z - 4, WILDERNESS.z - 40), 1.1 + r() * 0.9);
  // Lab 出口外兩邊
  for (let z = LAB.zExit - 6; z > GZ + 3; z -= 6) for (const s of [-1, 1]) pine(s * (12 + r() * 10), z + r() * 3, 1 + r() * 0.7);
  for (let i = 0; i < 14; i++) pine(r.range(VILLAGE.shoreX + 2, -16), r.range(LAB.zExit - 4, GZ + 2), 1 + r() * 0.8);
  for (let i = 0; i < 26; i++) pine(r.range(16, 60), r.range(LAB.zExit - 4, GZ + 2), 1 + r() * 0.8);
  // 村入面幾棵
  for (const [x, z] of [[-18, -352], [30, -352], [44, -366], [46, -394], [-18, -414], [12, -416], [40, -412], [-6, -412]]) pine(x, z, 1 + r() * 0.4);
  pine(-13, -406, 1.6, true); // 🎄 大聖誕樹（有燈）

  // ================= 🏮 村口拱門 + 結界 + 圍欄 =================
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 2.4));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const z = z0 + ((z1 - z0) * i) / n;
      B.box('wood', x - 0.14, x + 0.14, 0, 1.5, z - 0.14, z + 0.14, 0x7a5a40);
      B.box('snow', x - 0.18, x + 0.18, 1.5, 1.62, z - 0.18, z + 0.18, 0xffffff);
    }
    const ax = (x0 + x1) / 2;
    const az = (z0 + z1) / 2;
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (const y of [0.55, 1.15]) B.geo('wood', new THREE.BoxGeometry(0.1, 0.16, len), ax, y, az, 0x8e6a4c, { ry: ang });
    B.solid({ x0: Math.min(x0, x1) - 0.2, x1: Math.max(x0, x1) + 0.2, y0: 0, y1: 2.2, z0: Math.min(z0, z1) - 0.2, z1: Math.max(z0, z1) + 0.2 });
  };
  fence(VILLAGE.shoreX - 1, GZ, -5, GZ);
  fence(5, GZ, 62, GZ);
  // 拱門（石柱 + 木樑 + 燈籠）
  for (const s of [-1, 1]) {
    B.box('cobble', s * 5 - 0.7, s * 5 + 0.7, 0, 6, GZ - 0.7, GZ + 0.7, 0xc8c8d8, { col: true });
    B.box('snow', s * 5 - 0.85, s * 5 + 0.85, 6, 6.3, GZ - 0.85, GZ + 0.85, 0xffffff);
    // 守護燈籠（金色光）
    B.box('dark', s * 5 - 0.3, s * 5 + 0.3, 6.3, 7.3, GZ - 0.3, GZ + 0.3, 0x3a2a20);
    B.box('glow', s * 5 - 0.24, s * 5 + 0.24, 6.4, 7.2, GZ - 0.32, GZ + 0.32, [3, 2.2, 0.7]);
    for (const zz of [GZ + 0.72, GZ - 0.72]) B.box('glow', s * 5 - 0.12, s * 5 + 0.12, 3.6, 4.4, zz - 0.04, zz + 0.04, [3, 2.2, 0.7]);
  }
  B.box('wood', -6, 6, 5.4, 6.1, GZ - 0.5, GZ + 0.5, 0x6b4a33);
  B.box('snow', -6.1, 6.1, 6.1, 6.35, GZ - 0.55, GZ + 0.55, 0xffffff);
  const gateSign = plainSign(7.4, 1.5, ['🏘️ SNOWY VILLAGE', 'Monsters keep out!'], { bg: '#2a1508', border: '#ffc861', color: '#fff2d6' });
  gateSign.position.set(0, 4.55, GZ + 0.56);
  group.add(gateSign);
  const gateSign2 = gateSign.clone();
  gateSign2.position.z = GZ - 0.56;
  gateSign2.rotation.y = PI;
  group.add(gateSign2);
  // 結界（金色光幕：冰怪過唔到）
  const wardMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uPulse; varying vec2 vUv;
      void main(){
        // 一條條向上飄嘅金光（唔好一粒粒：近睇似污糟）
        float streak = pow(0.5 + 0.5 * sin(vUv.x * 26.0 + sin(vUv.y * 5.0 + uTime * 1.3) * 1.8), 10.0);
        float rise = 0.5 + 0.5 * sin(vUv.y * 9.0 - uTime * 2.2 + vUv.x * 7.0);
        float edge = smoothstep(0.0, 0.06, vUv.y) * (1.0 - vUv.y * 0.7) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float a = (0.035 + 0.1 * streak * rise + 0.12 * uPulse) * edge;
        gl_FragColor = vec4(vec3(2.2, 1.6, 0.6) * (0.8 + uPulse), a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const ward = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), wardMat);
  ward.position.set(0, 2.7, GZ + 0.9); // 冰怪喺 WARD_Z + 1.5 停（啱啱喺光幕前面）
  group.add(ward);
  // Lab 出口條路兩邊嘅矮圍欄（唔俾你行去雪原）
  fence(-14, LAB.zExit - 1.5, -14, GZ);
  fence(14, LAB.zExit - 1.5, 14, GZ);

  // ================= 🏠 屋 =================
  // face：門向邊（'x+'、'x-'、'z+'、'z-'）
  const house = (cx, cz, w, d, face, { wall = 0xffffff, h = 4.2, roof = 0xffffff, metal = false, sign = null } = {}) => {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    B.box('cobble', x0 - 0.3, x1 + 0.3, 0, 0.5, z0 - 0.3, z1 + 0.3, 0xa0a0b4); // 地基
    B.box(metal ? 'metal' : 'plaster', x0, x1, 0.5, h, z0, z1, wall, { col: true });
    B.solid({ x0: x0 - 0.3, x1: x1 + 0.3, y0: 0, y1: 0.5, z0: z0 - 0.3, z1: z1 + 0.3 });
    // 人字屋頂：屋脊沿長邊
    const alongX = w >= d;
    const span = alongX ? d : w;
    const len = (alongX ? w : d) + 1.0;
    const rh = span * 0.42;
    const a = Math.atan2(rh, span / 2);
    const slab = Math.hypot(rh, span / 2) + 0.5;
    for (const s of [-1, 1]) {
      const off = (span / 4) * s;
      if (alongX) B.geo(metal ? 'dark' : 'roof', new THREE.BoxGeometry(len, 0.32, slab), cx, h + rh / 2 + 0.1, cz + off, metal ? 0x5d6672 : roof, { rx: s * a });
      else B.geo(metal ? 'dark' : 'roof', new THREE.BoxGeometry(slab, 0.32, len), cx + off, h + rh / 2 + 0.1, cz, metal ? 0x5d6672 : roof, { rz: -s * a });
    }
    // 山牆三角（ExtrudeGeometry）
    const tri = new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, rh)]);
    const prism = new THREE.ExtrudeGeometry(tri, { depth: (alongX ? w : d) - 0.02, bevelEnabled: false });
    prism.translate(0, 0, -((alongX ? w : d) - 0.02) / 2);
    if (alongX) B.geo(metal ? 'metal' : 'plaster', prism, cx, h, cz, wall, { ry: PI / 2 });
    else B.geo(metal ? 'metal' : 'plaster', prism, cx, h, cz, wall);
    // 煙囱
    const chx = alongX ? cx + w * 0.25 : cx + span * 0.18;
    const chz = alongX ? cz + span * 0.18 : cz + d * 0.25;
    B.box('cobble', chx - 0.45, chx + 0.45, h, h + rh + 1.0, chz - 0.45, chz + 0.45, 0xb08a7a);
    B.box('snow', chx - 0.52, chx + 0.52, h + rh + 1.0, h + rh + 1.2, chz - 0.52, chz + 0.52, 0xffffff);
    // 門 + 窗（每面牆）
    const sides = [['x+', x1, 1], ['x-', x0, -1], ['z+', z1, 1], ['z-', z0, -1]];
    for (const [f, at, sg] of sides) {
      const isX = f[0] === 'x';
      const L2 = isX ? d : w;
      const c = isX ? cz : cx;
      const put2 = (key, u0, u1, y0, y1, t0, t1, col) => {
        // 確保 x0 < x1 / z0 < z1
        const a1 = at + sg * t0, a2 = at + sg * t1;
        if (isX) B.box(key, Math.min(a1, a2), Math.max(a1, a2), y0, y1, c + u0, c + u1, col);
        else B.box(key, c + u0, c + u1, y0, y1, Math.min(a1, a2), Math.max(a1, a2), col);
      };
      if (f === face) {
        put2('wood', -0.8, 0.8, 0.5, 2.9, 0, 0.12, 0x7b4f32);
        put2('glow', -0.12, 0.12, 1.6, 1.85, 0.12, 0.16, [2.6, 2.0, 0.5]); // 門把
        put2('glow', -0.35, 0.35, 3.1, 3.5, 0.05, 0.4, WARM); // 門燈
        put2('roof', -1.3, 1.3, 3.0, 3.15, 0, 1.0, 0xffffff); // 門簷
        for (const u of [-L2 / 2 + 1.3, L2 / 2 - 1.3]) {
          put2('glow', u - 0.6, u + 0.6, 1.6, 2.8, 0.02, 0.06, WARM);
          put2('wood', u - 0.75, u + 0.75, 1.45, 1.6, 0, 0.25, 0x6b4a33);
          put2('snow', u - 0.75, u + 0.75, 1.6, 1.68, 0.05, 0.26, 0xffffff);
          put2('wood', u - 0.05, u + 0.05, 1.6, 2.8, 0.06, 0.1, 0x6b4a33);
        }
      } else {
        for (let u = -L2 / 2 + 1.6; u <= L2 / 2 - 1.6; u += 2.6) {
          const lit = r() < 0.7;
          put2('glow', u - 0.55, u + 0.55, 1.7, 2.9, 0.02, 0.06, lit ? WARM : [0.15, 0.2, 0.35]);
          put2('wood', u - 0.7, u + 0.7, 1.55, 1.7, 0, 0.25, 0x6b4a33);
          put2('snow', u - 0.7, u + 0.7, 1.7, 1.78, 0.05, 0.26, 0xffffff);
          put2('wood', u - 0.05, u + 0.05, 1.7, 2.9, 0.06, 0.1, 0x6b4a33);
        }
      }
    }
    // 屋簷冰柱
    for (let i = 0; i < 10; i++) {
      const t = r();
      const hh = 0.3 + r() * 0.6;
      if (alongX) B.geo('ice', new THREE.ConeGeometry(0.08, hh, 5), x0 + t * w, h + 0.05 - hh / 2, r() < 0.5 ? z0 - 0.15 : z1 + 0.15, 0xd8f4ff, { rx: PI });
      else B.geo('ice', new THREE.ConeGeometry(0.08, hh, 5), r() < 0.5 ? x0 - 0.15 : x1 + 0.15, h + 0.05 - hh / 2, z0 + t * d, 0xd8f4ff, { rx: PI });
    }
    if (sign) {
      const m = plainSign(sign.w || 4, 0.9, [sign.text], { bg: '#2a1508', border: '#ffc861', color: '#fff2d6' });
      const [fx, fz, ry] = face === 'x+' ? [x1 + 0.05, cz, PI / 2] : face === 'x-' ? [x0 - 0.05, cz, -PI / 2] : face === 'z+' ? [cx, z1 + 0.05, 0] : [cx, z0 - 0.05, PI];
      m.position.set(fx, 3.85, fz);
      m.rotation.y = ry;
      group.add(m);
    }
  };
  const GH = GUNNER_HOUSE;
  house(16, -354, 7, 7, 'x-', { wall: 0xd7e9f7 });
  house(GH.x, GH.z, 9, 10, 'x-', { wall: 0x9aa4ad, metal: true, h: 4.6, sign: { text: "💥 GUNNER'S PLACE", w: 4.4 } });
  house(16, -411, 7, 7, 'x-', { wall: 0xf0e0f0 });
  house(-15, -399, 8, 8, 'x+', { wall: 0xe5d4f0 });
  house(-14, -383, 6, 6, 'z+', { wall: 0xcfe7ff, sign: { text: "🌊 RUD'S DIVE SHOP", w: 4.2 } });
  // Gunner 屋門口：沙包 + 木箱 + 雪橇
  for (let i = 0; i < 4; i++) B.box('paint', GH.x - 5.8 - i * 0.05, GH.x - 4.8, 0, 0.42, GH.z + 3 + i * 0.9, GH.z + 3.8 + i * 0.9, 0x8e7a55);
  B.box('wood', GH.x - 6, GH.x - 4.8, 0, 1.1, GH.z - 9.5, GH.z - 8.3, 0x9b7247, { col: true });
  B.box('wood', GH.x - 5.9, GH.x - 4.9, 1.1, 1.9, GH.z - 9.3, GH.z - 8.5, 0x8a6440, { col: true });
  B.box('hazard', GH.x - 6, GH.x - 4.8, 0.5, 0.7, GH.z - 9.55, GH.z - 8.25, 0xffffff);
  // 🔨 FORGE_PLOT：Issue #41 變咗 🛒 Village Trade 市集（trade/trade.js），雪堆拆咗
  void FORGE_PLOT;

  // ================= ⛲ 廣場：結冰噴水池 =================
  const S = VILLAGE.square;
  B.geo('cobble', new THREE.CylinderGeometry(4.2, 4.4, 0.8, 20), S.x, 0.4, S.z, 0xc0c0d0);
  B.geo('ice', new THREE.CylinderGeometry(3.7, 3.7, 0.12, 20), S.x, 0.8, S.z, 0x9fe0ff);
  // 噴到一半結咗冰：一圈矮冰柱 + 冰花（v2：矮咗，唔擋住後面嘅 Wilderness 閘；中間係 🧭 大路牌）
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    B.geo('ice', new THREE.ConeGeometry(0.14, 1.3, 5), S.x + Math.cos(a) * 2.9, 1.3, S.z + Math.sin(a) * 2.9, 0xc8f2ff, { rz: Math.cos(a) * 0.4, rx: -Math.sin(a) * 0.4 });
  }
  B.solid({ x0: S.x - 4.2, x1: S.x + 4.2, y0: 0, y1: 3, z0: S.z - 4.2, z1: S.z + 4.2 });
  // 廣場長櫈
  for (const [x, z, ry] of [[-6.5, S.z + 5, PI / 2], [6.5, S.z + 5, -PI / 2], [-6.5, S.z - 5, PI / 2], [6.5, S.z - 5, -PI / 2]]) {
    B.geo('wood', new THREE.BoxGeometry(2.6, 0.15, 0.8), x, 0.6, z, 0x8e6a4c, { ry });
    B.geo('wood', new THREE.BoxGeometry(2.6, 0.6, 0.12), x + Math.sin(ry) * -0.4, 1.0, z + Math.cos(ry) * -0.4, 0x8e6a4c, { ry });
    B.geo('snow', new THREE.BoxGeometry(2.6, 0.08, 0.8), x, 0.7, z, 0xffffff, { ry });
  }

  // ================= 💡 街燈 =================
  const lamp = (x, z) => {
    B.box('dark', x - 0.12, x + 0.12, 0, 3.6, z - 0.12, z + 0.12, 0x2b2630);
    B.box('dark', x - 0.35, x + 0.35, 3.6, 3.75, z - 0.35, z + 0.35, 0x2b2630);
    B.box('glow', x - 0.26, x + 0.26, 3.75, 4.35, z - 0.26, z + 0.26, WARM);
    B.geo('dark', new THREE.ConeGeometry(0.5, 0.5, 4), x, 4.6, z, 0x2b2630, { ry: PI / 4 });
    B.geo('snow', new THREE.ConeGeometry(0.42, 0.22, 4), x, 4.78, z, 0xffffff, { ry: PI / 4 });
    B.solid({ x0: x - 0.2, x1: x + 0.2, y0: 0, y1: 3.6, z0: z - 0.2, z1: z + 0.2 });
  };
  for (let z = LAB.zExit - 8; z > GZ; z -= 10) for (const s of [-1, 1]) lamp(s * 3.8, z);
  for (let z = GZ - 6; z > WILDERNESS.z + 4; z -= 13) for (const s of [-1, 1]) if (Math.abs(z - S.z) > S.r + 1) lamp(s * 4, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + PI / 6;
    lamp(S.x + Math.cos(a) * (S.r - 0.8), S.z + Math.sin(a) * (S.r - 0.8));
  }
  for (let x = -10; x > PIER.x1; x -= 9) lamp(x, PIER.z + 2.2);

  // ================= 🌊 結冰嘅海 + 木碼頭 =================
  const SX = VILLAGE.shoreX;
  B.box('paint', -260, SX - 2, -0.6, -0.35, -520, 40, 0x123248); // 深色海水
  // 浮冰（一塊塊）
  for (let i = 0; i < 90; i++) {
    const x = r.range(-200, SX - 4);
    const z = r.range(-495, LAB.zExit - 10);
    if (Math.abs(z - PIER.z) < 4 && x > PIER.x0 - 3) continue;
    if (Math.hypot(x - DIVE_HOLE.x, z - DIVE_HOLE.z) < 5) continue;
    const s = 1.5 + r() * 6;
    B.box('ice', x - s, x + s * (0.6 + r()), -0.38, -0.2 + r() * 0.15, z - s * (0.5 + r()), z + s, 0xcfeeff);
  }
  // 海岸：雪堆 + 石
  for (let z = LAB.zExit - 4; z > -496; z -= 3) {
    if (Math.abs(z - PIER.z) < 3) continue;
    B.geo('snow', new THREE.SphereGeometry(1.6 + r(), 7, 5), SX - 1 + r(), -0.3, z, 0xf2f6ff, { sy: 0.5 });
    if (r() < 0.4) B.geo('dark', new THREE.DodecahedronGeometry(0.7 + r() * 0.6, 0), SX - 2 - r() * 2, -0.1, z + r(), 0x4b4a58);
  }
  // 碼頭（行得上：頂 0.4）
  const PD = 0.4;
  B.box('wood', PIER.x0, PIER.x1, PD - 0.18, PD, PIER.z - PIER.hw, PIER.z + PIER.hw, 0xe8c9a0, { col: true });
  for (let x = PIER.x0 + 0.4; x < PIER.x1; x += 3) {
    for (const s of [-1, 1]) {
      B.geo('wood', new THREE.CylinderGeometry(0.22, 0.22, 2.4, 6), x, -0.6, PIER.z + s * (PIER.hw - 0.1), 0x6b4a33);
      B.box('wood', x - 0.1, x + 0.1, PD, PD + 1.0, PIER.z + s * PIER.hw - 0.1, PIER.z + s * PIER.hw + 0.1, 0x6b4a33);
      B.box('snow', x - 0.14, x + 0.14, PD + 1.0, PD + 1.1, PIER.z + s * PIER.hw - 0.14, PIER.z + s * PIER.hw + 0.14, 0xffffff);
    }
  }
  for (const s of [-1, 1]) {
    B.box('wood', PIER.x0, PIER.x1, PD + 0.85, PD + 0.98, PIER.z + s * PIER.hw - 0.06, PIER.z + s * PIER.hw + 0.06, 0x8e6a4c);
    B.solid({ x0: PIER.x0, x1: PIER.x1, y0: 0, y1: 2.4, z0: PIER.z + s * PIER.hw - (s > 0 ? 0 : 0.3), z1: PIER.z + s * PIER.hw + (s > 0 ? 0.3 : 0) });
  }
  B.solid({ x0: PIER.x0 - 0.5, x1: PIER.x0, y0: 0, y1: 2.4, z0: PIER.z - PIER.hw, z1: PIER.z + PIER.hw });
  // 碼頭尾：潛水台 + 救生圈 + 燈籠
  B.box('wood', PIER.x0, PIER.x0 + 1.5, PD, PD + 0.3, PIER.z - 0.8, PIER.z + 0.8, 0xc9a070);
  B.geo('paint', new THREE.TorusGeometry(0.45, 0.13, 6, 12), PIER.x0 + 3.2, PD + 0.9, PIER.z + PIER.hw + 0.1, 0xff5a3c);
  B.box('dark', PIER.x0 + 0.2, PIER.x0 + 0.4, PD, PD + 2.4, PIER.z - PIER.hw + 0.1, PIER.z - PIER.hw + 0.3, 0x2b2630);
  B.box('glow', PIER.x0 + 0.08, PIER.x0 + 0.52, PD + 2.4, PD + 2.9, PIER.z - PIER.hw - 0.02, PIER.z - PIER.hw + 0.42, WARM);
  // 冰面上嘅潛水洞（之後 Rud 帶你落去）
  B.geo('glow', new THREE.CircleGeometry(2.4, 18), DIVE_HOLE.x, -0.3, DIVE_HOLE.z, [0.1, 0.9, 1.6], { rx: -PI / 2 });
  B.geo('ice', new THREE.TorusGeometry(2.5, 0.35, 5, 18), DIVE_HOLE.x, -0.28, DIVE_HOLE.z, 0xe0f6ff, { rx: -PI / 2 });
  // 海邊隱形牆（碼頭嗰度開個口）
  B.solid({ x0: SX - 3, x1: SX - 1.2, y0: 0, y1: 3, z0: -500, z1: PIER.z - PIER.hw });
  B.solid({ x0: SX - 3, x1: SX - 1.2, y0: 0, y1: 3, z0: PIER.z + PIER.hw, z1: LAB.zExit });

  // ================= 🚂 Holly Train 月台（coming soon）=================
  const ST = STATION;
  B.box('cobble', ST.x - 11, ST.x + 11, 0, 0.5, ST.z - 2.6, ST.z + 2.6, 0xc8c8d8);
  B.solid({ x0: ST.x - 11, x1: ST.x + 11, y0: 0, y1: 0.5, z0: ST.z - 2.6, z1: ST.z + 2.6 });
  B.box('hazard', ST.x - 11, ST.x + 11, 0.5, 0.52, ST.z - 2.6, ST.z - 2.1, 0xffffff);
  // 路軌（沿 x）
  for (const dz of [-4.3, -5.9]) B.box('dark', ST.x - 18, 60, 0, 0.18, ST.z + dz - 0.07, ST.z + dz + 0.07, 0x5d6672);
  for (let x = ST.x - 17.5; x < 60; x += 1.2) B.box('wood', x - 0.2, x + 0.2, 0, 0.1, ST.z - 6.6, ST.z - 3.6, 0x5e4330);
  B.box('hazard', ST.x - 18.6, ST.x - 18.2, 0, 1.2, ST.z - 6.8, ST.z - 3.4, 0xffffff, { col: true }); // 路軌頭嘅路障
  // 有蓋月台
  for (const x of [ST.x - 8, ST.x, ST.x + 8]) B.box('dark', x - 0.15, x + 0.15, 0.5, 4.2, ST.z + 1.6, ST.z + 1.9, 0x8b1e2e);
  B.box('roof', ST.x - 10, ST.x + 10, 4.2, 4.5, ST.z - 1.8, ST.z + 2.6, 0xffffff);
  B.box('glow', ST.x - 9.5, ST.x + 9.5, 4.1, 4.2, ST.z - 1.2, ST.z - 1.0, WARM);
  const stSign = plainSign(6.4, 1.3, ['🚂 HOLLY TRAIN', 'To the Bunker Grounds!'], { bg: '#3a0d14', border: '#ffd24d', color: '#fff3d0' });
  stSign.position.set(ST.x, 3.3, ST.z + 1.55);
  stSign.rotation.y = PI;
  group.add(stSign);
  const stSign2 = stSign.clone();
  stSign2.position.z = ST.z + 1.95;
  stSign2.rotation.y = 0;
  group.add(stSign2);
  // 路軌盡頭嘅路障
  B.box('hazard', 58, 58.4, 0, 1.2, ST.z - 6.8, ST.z - 3.4, 0xffffff, { col: true });
  B.solid({ x0: ST.x - 19, x1: 60, y0: 0, y1: 3, z0: ST.z - 7.2, z1: ST.z - 6.8 }); // 路軌後面（唔好行去火車後面）

  // ================= 🌲 The Wilderness 閘（第 4 階段開咗：行近兩扇木門自己打開，行入去 = 入場動畫）=================
  const WZ = WILDERNESS.z;
  for (const s of [-1, 1]) {
    B.box('wood', s * 4 - 0.4, s * 4 + 0.4, 0, 4.5, WZ - 0.4, WZ + 0.4, 0x6b4a33, { col: true });
    B.box('snow', s * 4 - 0.5, s * 4 + 0.5, 4.5, 4.7, WZ - 0.5, WZ + 0.5, 0xffffff);
    B.box('glow', s * 4 - 0.42, s * 4 + 0.42, 3.0, 3.15, WZ - 0.42, WZ + 0.42, [0.5, 2.2, 1.0]);
  }
  B.box('wood', -4.5, 4.5, 3.6, 4.2, WZ - 0.3, WZ + 0.3, 0x6b4a33);
  // 兩扇木門（會打開，唔 merge）
  const gateDoors = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * 3.6, 0, WZ);
    const db = createBuilder();
    for (let k = 0; k < 4; k++) {
      const x0 = -s * (0.05 + k * 0.88);
      db.box('wood', Math.min(x0, x0 - s * 0.8), Math.max(x0, x0 - s * 0.8), 0, 3.0 - (k % 2) * 0.2, -0.15, 0.15, 0x8e6a4c);
    }
    db.box('wood', -s * 3.55 < 0 ? -s * 3.55 : 0, -s * 3.55 < 0 ? 0 : -s * 3.55, 0.8, 1.1, 0.1, 0.3, 0x7a5a40);
    db.box('wood', -s * 3.55 < 0 ? -s * 3.55 : 0, -s * 3.55 < 0 ? 0 : -s * 3.55, 2.1, 2.4, 0.1, 0.3, 0x7a5a40);
    db.build(hinge);
    group.add(hinge);
    return { hinge, s };
  });
  let gateOpen = 0;
  const wSign = plainSign(5.8, 1.3, ['🌲 THE WILDERNESS', '🧔 Mr Survivo is waiting...'], { bg: '#0e2416', border: '#8dff9f', color: '#e3ffe8' });
  wSign.position.set(0, 4.95, WZ + 0.35);
  group.add(wSign);
  fence(VILLAGE.shoreX - 1, WZ, -4.4, WZ);
  fence(4.4, WZ, 62, WZ);

  // 村邊界（隱形牆）
  B.solid({ x0: VILLAGE.x1, x1: VILLAGE.x1 + 2, y0: 0, y1: 4, z0: -500, z1: LAB.zExit });
  B.solid({ x0: -70, x1: 70, y0: 0, y1: 4, z0: WZ - 2, z1: WZ - 0.4 });

  // ================= ⬅ 返 Hub 傳送門 =================
  const RP = RETURN_PORTAL;
  const pg = new THREE.Group();
  pg.position.set(RP.x, 0, RP.z);
  pg.rotation.y = RP.rotY;
  const pb = createBuilder();
  pb.box('cobble', -3.2, 3.2, 0, 0.3, -1.6, 1.6, 0x9a90aa);
  for (const s of [-1, 1]) {
    pb.box('dark', s * 2.3 - 0.5, s * 2.3 + 0.5, 0.3, 5.4, -0.6, 0.6, 0x2b2236);
    pb.box('glow', s * 2.3 - 0.52, s * 2.3 + 0.52, 1.2, 1.4, -0.62, 0.62, [1.6, 0.3, 2.4]);
    pb.box('glow', s * 2.3 - 0.52, s * 2.3 + 0.52, 3.2, 3.4, -0.62, 0.62, [1.6, 0.3, 2.4]);
    pb.box('snow', s * 2.3 - 0.6, s * 2.3 + 0.6, 6.0, 6.2, -0.7, 0.7, 0xffffff);
  }
  pb.box('dark', -2.9, 2.9, 5.4, 6.0, -0.65, 0.65, 0x2b2236);
  pb.build(pg);
  const portalMat = vortexMaterial({ a: [0.2, 0.25, 0.9], b: [0.4, 1.4, 2.4], aspect: 3.6 / 5.1 });
  const vort = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.1), portalMat);
  vort.position.set(0, 2.85, 0);
  pg.add(vort);
  const backSign = plainSign(4.4, 0.95, ['⬅ BACK TO HUB'], { bg: '#160b2a', border: '#b48cff', color: '#efe6ff' });
  backSign.position.set(0, 6.75, 0.05);
  pg.add(backSign);
  const backSign2 = backSign.clone();
  backSign2.position.z = -0.05;
  backSign2.rotation.y = PI;
  pg.add(backSign2);
  group.add(pg);
  // 撞牆：兩條柱（門口中間可以行入去）
  const toWorld = (lx, lz) => [RP.x + lx * Math.cos(RP.rotY) + lz * Math.sin(RP.rotY), RP.z - lx * Math.sin(RP.rotY) + lz * Math.cos(RP.rotY)];
  for (const s of [-1, 1]) {
    const [wx, wz] = toWorld(s * 2.3, 0);
    B.solid({ x0: wx - 0.6, x1: wx + 0.6, y0: 0, y1: 6, z0: wz - 0.7, z1: wz + 0.7 });
  }

  // ================= ❄️ Frostway Portal（Issue #41 v2：去 4 個聖誕生態區 + 🐉 冰龍）=================
  // 巨型冰拱門：兩叢斜斜嘅冰刺柱、冰晶拱、頂上轉緊嘅大雪花、冰藍漩渦；門面向 +x（大街）。行入去 = dimension.js leave('frostway')
  const FP = FROSTWAY_PORTAL;
  const fg = new THREE.Group();
  fg.position.set(FP.x, 0, FP.z);
  fg.rotation.y = FP.rotY;
  const fb = createBuilder();
  const FW = 2.6; // 門口一半闊
  const FH = 6.4; // 門口高
  fb.box('dark', -4.6, 4.6, 0, 0.35, -2.2, 2.2, 0x1d2840);
  fb.box('glow', -4.0, 4.0, 0.36, 0.42, 1.6, 1.8, [0.4, 1.6, 2.6]);
  for (const s of [-1, 1]) {
    const cx = s * (FW + 0.9);
    fb.geo('dark', new THREE.CylinderGeometry(0.95, 1.25, 1.2, 6), cx, 0.95, 0, 0x26324c);
    fb.geo('ice', new THREE.CylinderGeometry(0.62, 0.9, FH + 1.2, 5), cx, 1.35 + (FH + 1.2) / 2, 0, 0xcfefff);
    // 斜出去嘅冰刺
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + 0.3;
      const h = 2.2 + (k % 3) * 1.3;
      fb.geo(k % 2 ? 'ice' : 'glow', new THREE.ConeGeometry(0.32, h, 5), cx + Math.cos(a) * 0.95, 1.2 + h / 2, Math.sin(a) * 0.95, k % 2 ? 0xdaf4ff : [0.5, 1.9, 2.8], { rx: Math.sin(a) * 0.4, rz: -Math.cos(a) * 0.4 });
    }
    fb.geo('glow', new THREE.OctahedronGeometry(0.75, 0), cx, FH + 3.3, 0, [0.7, 2.0, 2.8], { sy: 1.7 });
  }
  // 冰晶拱：一圈尖尖嘅冰晶沿住半圓排
  for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * PI;
    const R = FW + 0.9;
    const x = Math.cos(a) * R;
    const y = FH + 1.0 + Math.sin(a) * R;
    const len = 1.3 + (k % 3 === 1 ? 1.4 : 0.4);
    fb.geo(k % 3 === 1 ? 'glow' : 'ice', new THREE.ConeGeometry(0.42, len, 5), x + Math.cos(a) * len * 0.35, y + Math.sin(a) * len * 0.35, 0, k % 3 === 1 ? [0.5, 1.8, 2.8] : 0xe6f8ff, { rz: a - PI / 2 });
    fb.geo('ice', new THREE.DodecahedronGeometry(0.55, 0), x, y, 0, 0xbfe6ff);
  }
  fb.build(fg);
  const frostMat = vortexMaterial({ a: [0.05, 0.25, 0.6], b: [0.7, 1.9, 2.6], aspect: (FW * 2) / (FH + FW) });
  const fv = new THREE.Mesh(new THREE.PlaneGeometry(FW * 2, FH + FW * 0.9), frostMat);
  fv.position.set(0, 0.4 + (FH + FW * 0.9) / 2, 0);
  fg.add(fv);
  // 頂上大雪花（會轉）
  const flake = new THREE.Group();
  const flakeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.8, 2.6), toneMapped: false });
  for (let k = 0; k < 3; k++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.22), flakeMat);
    bar.rotation.z = (k / 3) * PI;
    flake.add(bar);
  }
  flake.position.set(0, FH + FW + 2.9, 0);
  fg.add(flake);
  const fSign = hiSign(5.6, 1.35, '❄️ FROSTWAY PORTAL', '4 Christmas biomes + 🐉 ICE DRAGON', { bg: '#0b2740', border: '#8fe6ff', glow: 1.6 });
  fSign.position.set(0, FH + FW + 1.2, 0.3);
  fg.add(fSign);
  const fSign2 = fSign.clone();
  fSign2.position.z = -0.3;
  fSign2.rotation.y = PI;
  fg.add(fSign2);
  // 光柱（好遠都見到）
  const fBeamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float f = (1.0 - vUv.y); float band = 0.65 + 0.35 * sin(vUv.y * 40.0 - uTime * 3.0); gl_FragColor = vec4(vec3(0.5, 1.6, 2.4) * band, (0.06 + 0.2 * f * f) * smoothstep(0.0, 0.03, vUv.y)); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const fBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 46, 16, 1, true), fBeamMat);
  fBeam.position.set(0, 23, -1.4);
  fBeam.renderOrder = 3;
  fg.add(fBeam);
  group.add(fg);
  {
    const toW = (lx, lz) => [FP.x + lx * Math.cos(FP.rotY) + lz * Math.sin(FP.rotY), FP.z - lx * Math.sin(FP.rotY) + lz * Math.cos(FP.rotY)];
    for (const s of [-1, 1]) {
      const [wx, wz] = toW(s * (FW + 0.9), 0);
      B.solid({ x0: wx - 1.0, x1: wx + 1.0, y0: 0, y1: 8, z0: wz - 1.0, z1: wz + 1.0 });
    }
    // 門後面擋住（唔好由後面行入去）
    const [bx, bz] = toW(0, -1.2);
    B.solid({ x0: bx - 0.5, x1: bx + 0.5, y0: 0, y1: 8, z0: bz - FW, z1: bz + FW });
  }

  // ================= 🧭 廣場大路牌（箭咀指住 4 個玩嘅地方）=================
  // 每塊牌 = 兩面（前後都睇到）+ 尖頭（3D 箭咀），由柱向目的地伸出去
  const post = { x: S.x, z: S.z };
  B.box('wood', post.x - 0.22, post.x + 0.22, 0.8, 7.4, post.z - 0.22, post.z + 0.22, 0x6b4a33, { col: true });
  B.geo('snow', new THREE.ConeGeometry(0.42, 0.5, 4), post.x, 7.65, post.z, 0xffffff, { ry: PI / 4 });
  B.geo('glow', new THREE.OctahedronGeometry(0.42, 0), post.x, 8.3, post.z, [3, 2.4, 0.6]);
  const DESTS = [
    { id: 'rud', x: RUD.x, z: RUD.z, text: '🌊 DIVE', sub: 'Rud • ocean pets', bg: '#08283a', border: '#6fe3ff', col: [0.3, 1.9, 2.6], y: 6.3 },
    { id: 'gunner', x: GUNNER.x, z: GUNNER.z, text: '💥 BUNKERS', sub: 'Gunner • hunt', bg: '#3a1a06', border: '#ffb04d', col: [2.6, 1.3, 0.3], y: 5.4 },
    { id: 'train', x: STATION.x - 12.5, z: STATION.z, text: '🚂 TRAIN', sub: 'Holly Train', bg: '#3a0d14', border: '#ff6b81', col: [2.6, 0.5, 0.6], y: 4.5 },
    { id: 'wild', x: WILDERNESS.x, z: WILDERNESS.z, text: '🌲 WILDERNESS', sub: 'Bosses • ore', bg: '#0b2a16', border: '#7dff9a', col: [0.5, 2.6, 0.8], y: 3.6 },
  ];
  for (const D of DESTS) {
    const a = Math.atan2(D.x - post.x, D.z - post.z); // 方向（0 = +z）
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const L = 3.0;
    const cx = post.x + dx * (L / 2 + 0.25);
    const cz = post.z + dz * (L / 2 + 0.25);
    // 牌嘅面向：同箭咀方向垂直（ry = a - 90°）
    const ry = a - PI / 2;
    const sign = hiSign(L, 0.78, D.text, D.sub, { bg: D.bg, border: D.border, glow: 1.4 });
    const nx = Math.sin(ry) * 0.045; // 牌面法線（前面 +、後面 −，貼住木板兩邊）
    const nz = Math.cos(ry) * 0.045;
    sign.position.set(cx + nx, D.y, cz + nz);
    sign.rotation.y = ry;
    group.add(sign);
    const back = sign.clone();
    back.rotation.y = ry + PI;
    back.position.set(cx - nx, D.y, cz - nz);
    group.add(back);
    // 木板 + 尖頭
    B.geo('wood', new THREE.BoxGeometry(L, 0.82, 0.06), cx, D.y, cz, 0x5a3d28, { ry });
    const tip = new THREE.CylinderGeometry(0, 0.48, 0.06, 3);
    B.geo('glow', tip, post.x + dx * (L + 0.55), D.y, post.z + dz * (L + 0.55), D.col, { rx: PI / 2, ry: a, rz: 0 });
  }

  // ================= 合併 =================
  B.build(group);

  // ================= ✨ 發光光柱 + 大字牌（好遠都見到每個地方）=================
  const beamMat = (col) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Vector3(...col) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
      void main(){
        float up = vUv.y;
        float fade = (1.0 - up) * (1.0 - up);
        float band = 0.65 + 0.35 * sin(up * 40.0 - uTime * 3.0);
        float edge = 0.55 + 0.45 * sin(vUv.x * 6.2832 * 3.0 + uTime * 0.7);
        gl_FragColor = vec4(uCol * band, (0.07 + 0.2 * fade) * edge * smoothstep(0.0, 0.03, up));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const BEACON_AT = {
    rud: { x: RUD.x - 1.8, z: RUD.z, h: 6.0, title: '🌊 DIVE WITH RUD', sub: 'Catch Christmas ocean pets!' },
    gunner: { x: GUNNER.x + 1.6, z: GUNNER.z, h: 5.2, title: '💥 BUNKER HUNT', sub: 'Talk to Gunner' },
    train: { x: STATION.x - 12.5, z: STATION.z, h: 5.4, title: '🚂 HOLLY TRAIN', sub: 'Ride to the Bunker Grounds' },
    wild: { x: WILDERNESS.x, z: WILDERNESS.z + 1.2, h: 6.4, title: '🌲 THE WILDERNESS', sub: 'Monsters • ore • BOSSES' },
  };
  const beacons = DESTS.map((D) => {
    const at = BEACON_AT[D.id];
    const mat = beamMat(D.col);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 46, 16, 1, true), mat);
    beam.position.set(at.x, 23, at.z);
    beam.renderOrder = 3;
    group.add(beam);
    // 地上光圈
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.7, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(...D.col), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ring.rotation.x = -PI / 2;
    ring.position.set(at.x, 0.06, at.z);
    group.add(ring);
    // 大字牌（永遠面向你，浮喺地方上面）
    const label = hiSign(5.2, 1.3, at.title, at.sub, { bg: D.bg, border: D.border, glow: 1.5 });
    label.position.set(at.x, at.h, at.z);
    group.add(label);
    return { id: D.id, x: at.x, z: at.z, h: at.h, beam, ring, label, mat };
  });

  // ================= 🧍 NPC =================
  const npcs = [];
  // 🤿 Rud（dive/rud.js：面向 -z → 轉多半個圈面向村）；對白喺 dimension.js（第一次講解 → 秘密提示 → Dive Shop）
  const rud = buildRud();
  rud.g.position.set(RUD.x, 0, RUD.z);
  rud.g.rotation.y = RUD.rotY + PI;
  group.add(rud.g);
  npcs.push({
    id: 'rud', name: '🌊 Rud the Diver', x: RUD.x, z: RUD.z, rig: rud, baseRot: RUD.rotY + PI, headY: 3.15, tagY: 4.15,
    lines: ["Ahoy there! I'm Rud, the best ice diver in this whole village! 🌊"],
  });
  const gun = buildGunner();
  gun.g.position.set(GUNNER.x, 0, GUNNER.z);
  gun.g.rotation.y = GUNNER.rotY;
  group.add(gun.g);
  npcs.push({
    id: 'gunner', name: '💥 Gunner', x: GUNNER.x, z: GUNNER.z, rig: gun, baseRot: GUNNER.rotY, headY: 2.6,
    lines: [
      "Name's Gunner. I keep the ice monsters away from this village. 💥",
      "Psst... there's a hidden BUNKER somewhere out in the snowy forest. 🌲",
      "When the time comes, I'll need a brave Ranger like you to help me find it. (Coming soon!)",
    ],
  });
  // NPC 頭頂嘅牌：v2 由 ✨ 光柱大字牌（beacons）代替

  const spots = [
    { id: 'dive', x: DIVE_SPOT.x, z: DIVE_SPOT.z, r: 2.6, prompt: '🤿 Dive into the ice hole!', name: '🤿 Dive Hole', lines: [] }, // dimension.js 自己處理
    { id: 'train', x: ST.x, z: ST.z, r: 6, prompt: '🚂 Holly Train', lines: [], name: '🚂 Holly Train' }, // dimension.js 自己處理（上車）
    { id: 'wild', x: 0, z: WZ + 2, r: 4.5, prompt: '🌲 The Wilderness', lines: [], name: '🌲 Wilderness Gate' }, // dimension.js 自己處理（第 4 階段：入 The Wilderness）
  ];

  // ================= 每格 =================
  const tmp = new THREE.Vector3();
  const V = {
    group, boxes: B.boxes, npcs, spots, ward, wardMat, beacons,
    portal: { x: RP.x, z: RP.z, rotY: RP.rotY, mat: portalMat, group: pg },
    frostPortal: { x: FP.x, z: FP.z, rotY: FP.rotY, mat: frostMat, group: fg }, // ❄️ Issue #41 v2
    // ❄️ Frostway Portal 本地座標（門面 +z；|lx| < 2.2 + |lz| < 0.9 = 行咗入去）
    frostLocal(x, z) {
      const dx = x - FP.x;
      const dz = z - FP.z;
      const c = Math.cos(FP.rotY);
      const s = Math.sin(FP.rotY);
      return [dx * c - dz * s, dx * s + dz * c];
    },
    // 傳送門本地座標（門面 +z；|lx| < 1.7 + |lz| < 0.8 = 行咗入去）
    portalLocal(x, z) {
      const dx = x - RP.x;
      const dz = z - RP.z;
      const c = Math.cos(RP.rotY);
      const s = Math.sin(RP.rotY);
      return [dx * c - dz * s, dx * s + dz * c];
    },
    update(dt, time, pos, camPos = pos) {
      portalMat.uniforms.uTime.value = time;
      frostMat.uniforms.uTime.value = time;
      fBeamMat.uniforms.uTime.value = time;
      flake.rotation.z = time * 0.6;
      // ✨ 光柱 + 大字牌（牌面向鏡頭、浮吓浮吓；行得好近就淡少少，唔好遮住 NPC）
      for (const b of beacons) {
        b.mat.uniforms.uTime.value = time;
        b.label.position.y = b.h + Math.sin(time * 1.5 + b.x) * 0.12;
        if (camPos) b.label.rotation.y = Math.atan2(camPos.x - b.x, camPos.z - b.z);
        const d = pos ? Math.hypot(pos.x - b.x, pos.z - b.z) : 99;
        b.ring.scale.setScalar(1 + 0.12 * Math.sin(time * 2.4 + b.z));
        b.label.visible = d > 5.5; // 企喺 NPC 前面傾偈就收埋（唔好遮住佢個頭）
      }
      // 🌲 Wilderness 木門：行近就打開
      const want = pos && Math.abs(pos.x) < 9 && Math.abs(pos.z - WZ) < 9 ? 1 : 0;
      gateOpen += (want - gateOpen) * Math.min(1, dt * 3);
      for (const d of gateDoors) d.hinge.rotation.y = -d.s * gateOpen * 1.45;
      wardMat.uniforms.uTime.value = time;
      wardMat.uniforms.uPulse.value = Math.max(0, wardMat.uniforms.uPulse.value - dt);
      for (const n of npcs) {
        const d = pos ? Math.hypot(pos.x - n.x, pos.z - n.z) : 99;
        const rig = n.rig;
        if (rig.animate) {
          // 🤿 Rud：自己嘅動畫（呼吸、揮手、蛙鞋）+ 你行近就望住你（佢面向 -z）
          rig.animate(time + 3);
          if (d < 9 && pos) {
            tmp.set(pos.x, 0, pos.z);
            rig.g.worldToLocal(tmp);
            n.lookK = THREE.MathUtils.clamp(Math.atan2(-tmp.x, -tmp.z), -0.9, 0.9);
          } else n.lookK = (n.lookK || 0) * 0.95;
          rig.head.rotation.y = n.lookK + Math.sin(time * 0.6) * 0.1;
          if (n.tag) {
            n.tag.position.y = n.tagY + Math.sin(time * 1.6 + n.x) * 0.06;
            if (camPos) n.tag.rotation.y = Math.atan2(camPos.x - n.x, camPos.z - n.z);
          }
          continue;
        }
        // 呼吸 + 你行近就轉頭望你 + 揮手
        rig.body.position.y = rig.bodyY + Math.sin(time * 2 + n.x) * 0.03;
        let want = 0;
        if (d < 9 && pos) {
          tmp.set(pos.x, 0, pos.z);
          rig.g.worldToLocal(tmp);
          want = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
        }
        rig.head.rotation.y += (want - rig.head.rotation.y) * Math.min(1, dt * 4);
        const wave = d < 6 ? 1 : 0;
        n.waveK = (n.waveK || 0) + (wave - (n.waveK || 0)) * Math.min(1, dt * 3);
        rig.armR.rotation.z = -n.waveK * 2.4;
        rig.armR.rotation.x = n.waveK * Math.sin(time * 9) * 0.35;
        rig.armL.rotation.x = Math.sin(time * 1.3 + n.z) * 0.06;
        rig.extra?.(time);
        if (n.tag) {
          n.tag.position.y = 3.35 + Math.sin(time * 1.6 + n.x) * 0.06;
          if (camPos) n.tag.rotation.y = Math.atan2(camPos.x - n.x, camPos.z - n.z); // 牌永遠面向你
        }
      }
    },
  };
  return V;
}

// ---------- 🧍 方塊人 ----------
const matCache = new Map();
const M = (color, o = {}) => {
  const k = `${color}|${JSON.stringify(o)}`;
  if (!matCache.has(k)) matCache.set(k, o.glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(...o.glow), toneMapped: false }) : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0 }));
  return matCache.get(k);
};
function bx(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function person({ skin = 0xf1c7a0 } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0;
  g.add(body);
  const head = new THREE.Group();
  head.position.set(0, 2.05, 0);
  body.add(head);
  bx(head, 0.62, 0.62, 0.6, M(skin), 0, 0.3, 0);
  const armL = new THREE.Group();
  armL.position.set(-0.52, 1.95, 0);
  const armR = new THREE.Group();
  armR.position.set(0.52, 1.95, 0);
  body.add(armL, armR);
  return { g, body, bodyY: 0, head, armL, armR };
}

// 💥 Gunner：賞金獵人（長褸、冷帽、發光護目鏡、頸巾、大背囊）
export function buildGunner() {
  const p = person({ skin: 0xd9a27c });
  const coat = M(0x6b4a2f, { rough: 0.9 });
  const coatDark = M(0x4a321f, { rough: 0.9 });
  const pants = M(0x3b3f47);
  for (const s of [-1, 1]) {
    bx(p.body, 0.34, 0.95, 0.38, pants, s * 0.2, 0.55, 0);
    bx(p.body, 0.4, 0.32, 0.5, M(0x2a1d14), s * 0.21, 0.16, 0.05); // 靴
  }
  bx(p.body, 0.95, 1.05, 0.55, coat, 0, 1.52, 0);
  bx(p.body, 0.98, 0.55, 0.6, coatDark, 0, 0.95, 0); // 褸尾
  bx(p.body, 0.1, 1.5, 0.04, M(0x2a1d14), 0, 1.3, 0.3); // 拉鏈
  bx(p.body, 1.0, 0.14, 0.6, M(0x2a1d14), 0, 1.14, 0); // 皮帶
  bx(p.body, 0.2, 0.16, 0.08, M(0xd9a441, { metal: 0.7, rough: 0.3 }), 0, 1.14, 0.31);
  bx(p.body, 0.72, 0.26, 0.62, M(0xc62828), 0, 2.0, 0); // 頸巾
  bx(p.body, 0.24, 0.6, 0.12, M(0xc62828), 0.2, 1.7, 0.3);
  // 背囊 + 一支長嘢（背住）
  bx(p.body, 0.78, 0.9, 0.36, M(0x556b2f), 0, 1.55, -0.46);
  bx(p.body, 0.6, 0.3, 0.12, M(0x3f5222), 0, 1.3, -0.66);
  const longGun = bx(p.body, 0.12, 1.5, 0.12, M(0x23262b, { metal: 0.6, rough: 0.4 }), 0, 1.6, -0.7);
  longGun.rotation.z = 0.6;
  // 手
  for (const [arm, s] of [[p.armL, -1], [p.armR, 1]]) {
    bx(arm, 0.3, 0.92, 0.32, coat, s * 0.02, -0.4, 0);
    bx(arm, 0.3, 0.2, 0.34, M(0x2a1d14), s * 0.02, -0.92, 0); // 手套
  }
  // 頭：鬚根、冷帽 + 波波、護目鏡（發光橙）
  bx(p.head, 0.5, 0.2, 0.06, M(0x6b4a2f), 0, 0.08, 0.3);
  bx(p.head, 0.68, 0.32, 0.66, M(0x8b1e2e), 0, 0.68, 0);
  bx(p.head, 0.72, 0.12, 0.7, M(0x5e121d), 0, 0.53, 0);
  bx(p.head, 0.22, 0.22, 0.22, M(0xffffff), 0, 0.92, 0);
  bx(p.head, 0.7, 0.1, 0.1, M(0x2a1d14), 0, 0.4, 0.3);
  for (const s of [-1, 1]) {
    bx(p.head, 0.24, 0.18, 0.08, M(0x2a1d14), s * 0.15, 0.36, 0.31);
    bx(p.head, 0.18, 0.12, 0.04, M(0, { glow: [3, 1.5, 0.3] }), s * 0.15, 0.36, 0.35);
  }
  p.armL.rotation.z = 0.12;
  return p;
}
