// 🏘️ Snowy Village（Issue #38 第 1 階段）：Frozen Lab 出口之後嘅村，Krampus' Dimension 第 2 部分（pt 2 event）由呢度開始
// 小朋友：「after run far away later you'll find a village and thats where you start the playing the pt 2 event … first part of there you
//   can go swimming in the cold ocean … at the surface you'll meet rud who will help you through the dive … then theres the 2nd part
//   bunker finding youll have to find gunner besides the house」
// 第 1 階段：🌊 Rud（碼頭）、💥 Gunner（佢屋側邊）、🚂 Holly Train 月台、🌲 去 The Wilderness 嘅閘 = 全部「coming soon」；⬅ 返 Hub 傳送門
// 樣：方塊雪屋（窗有暖光）、街燈、結冰噴水池廣場、松樹、圍欄、結冰嘅海 + 木碼頭、紅紫 Krampus 天空（kit.js krampusSky）
//
// const v = buildVillage(scene)
//   v.boxes（撞牆）、v.npcs（[{ id, name, x, z, head: Vector3, lines, look(px, pz) }]）
//   v.spots → 撳 E 嘅地方（[{ x, z, r, prompt, id }]）、v.portal = { x, z, rotY, mat }、v.ward（村口結界）
//   v.update(dt, time, playerPos)

import * as THREE from 'three';
import { createBuilder, plainSign, vortexMaterial, rng } from './kit.js';
import { VILLAGE, RUD, PIER, GUNNER, GUNNER_HOUSE, STATION, WILDERNESS, RETURN_PORTAL, LAB } from './shape.js';

const PI = Math.PI;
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
  B.box('cobble', 3, 22, 0, 0.02, -453, -450, 0xe0e0ea);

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
    pine(VILLAGE.x1 + 2 + r() * 4, z + r() * 2, 1 + r() * 0.5);
    pine(VILLAGE.x1 + 8 + r() * 5, z + r() * 2, 1.2 + r() * 0.6);
  }
  for (let x = VILLAGE.x0 + 22; x < VILLAGE.x1 + 10; x += 4.5) {
    if (Math.abs(x) < 7) continue;
    pine(x + r() * 2, VILLAGE.z1 - 2 - r() * 3, 1 + r() * 0.6);
    pine(x + r() * 2, VILLAGE.z1 - 9 - r() * 4, 1.3 + r() * 0.6);
  }
  // Wilderness 閘後面：一片黑森林
  for (let i = 0; i < 40; i++) pine(r.range(-24, 24), r.range(WILDERNESS.z - 4, WILDERNESS.z - 40), 1.1 + r() * 0.9);
  // Lab 出口外兩邊
  for (let z = LAB.zExit - 6; z > GZ + 3; z -= 6) for (const s of [-1, 1]) pine(s * (12 + r() * 10), z + r() * 3, 1 + r() * 0.7);
  for (let i = 0; i < 26; i++) pine(r.range(-60, -16), r.range(LAB.zExit - 4, GZ + 2), 1 + r() * 0.8);
  for (let i = 0; i < 26; i++) pine(r.range(16, 60), r.range(LAB.zExit - 4, GZ + 2), 1 + r() * 0.8);
  // 村入面幾棵
  for (const [x, z] of [[-30, -360], [33, -362], [-48, -378], [47, -400], [-26, -470], [26, -472], [44, -430], [-6, -440], [9, -458]]) pine(x, z, 1 + r() * 0.4);
  pine(-12, -427, 1.6, true); // 🎄 廣場大聖誕樹（有燈）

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
  fence(-62, GZ, -5, GZ);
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
  house(-16, -366, 8, 8, 'x+', { wall: 0xf3e2cf });
  house(-17, -386, 8, 9, 'x+', { wall: 0xe5d4f0 });
  house(15.5, -366, 8, 8, 'x-', { wall: 0xd7e9f7 });
  house(GUNNER_HOUSE.x, GUNNER_HOUSE.z, 9, 10, 'x-', { wall: 0x9aa4ad, metal: true, h: 4.6, sign: { text: "💥 GUNNER'S PLACE", w: 4.4 } });
  house(16, -425, 8, 8, 'x-', { wall: 0xf7d9d0 });
  house(-30, -440, 9, 8, 'x+', { wall: 0xe9e2c8 });
  house(-17, -454, 8, 8, 'x+', { wall: 0xd2ecd8 });
  house(14, -444, 7, 7, 'x-', { wall: 0xf0e0f0 });
  house(-32, -392, 6, 6, 'z+', { wall: 0xcfe7ff, sign: { text: "🌊 RUD'S DIVE SHOP", w: 4.2 } });
  // Gunner 屋門口：沙包 + 木箱 + 雪橇
  for (let i = 0; i < 4; i++) B.box('paint', 18.2 - i * 0.05, 19.2, 0, 0.42 + i * 0.0, -381 + i * 0.9, -380.2 + i * 0.9, 0x8e7a55);
  B.box('wood', 18, 19.2, 0, 1.1, -393.5, -392.3, 0x9b7247, { col: true });
  B.box('wood', 18.1, 19.1, 1.1, 1.9, -393.3, -392.5, 0x8a6440, { col: true });
  B.box('hazard', 18.0, 19.2, 0.5, 0.7, -393.55, -392.25, 0xffffff);

  // ================= ⛲ 廣場：結冰噴水池 =================
  const S = VILLAGE.square;
  B.geo('cobble', new THREE.CylinderGeometry(4.2, 4.4, 0.8, 20), S.x, 0.4, S.z, 0xc0c0d0);
  B.geo('ice', new THREE.CylinderGeometry(3.7, 3.7, 0.12, 20), S.x, 0.8, S.z, 0x9fe0ff);
  B.geo('cobble', new THREE.CylinderGeometry(0.7, 0.9, 2.4, 10), S.x, 1.6, S.z, 0xc0c0d0);
  B.geo('cobble', new THREE.CylinderGeometry(2.0, 2.0, 0.4, 16), S.x, 2.8, S.z, 0xc0c0d0);
  B.geo('ice', new THREE.CylinderGeometry(1.8, 1.8, 0.1, 16), S.x, 3.02, S.z, 0xa8e6ff);
  // 噴到一半結咗冰：一條條冰柱向上 + 冰花
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    B.geo('ice', new THREE.ConeGeometry(0.18, 1.8, 5), S.x + Math.cos(a) * 1.0, 3.9, S.z + Math.sin(a) * 1.0, 0xc8f2ff, { rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 });
    B.geo('ice', new THREE.ConeGeometry(0.12, 1.6, 5), S.x + Math.cos(a) * 2.9, 1.6, S.z + Math.sin(a) * 2.9, 0xc8f2ff, { rz: Math.cos(a) * 0.4, rx: -Math.sin(a) * 0.4 });
  }
  B.geo('ice', new THREE.ConeGeometry(0.4, 3.2, 6), S.x, 4.6, S.z, 0xd8f6ff);
  B.geo('glow', new THREE.OctahedronGeometry(0.55, 0), S.x, 6.4, S.z, COLD);
  B.solid({ x0: S.x - 4.2, x1: S.x + 4.2, y0: 0, y1: 3, z0: S.z - 4.2, z1: S.z + 4.2 });
  // 廣場長櫈
  for (const [x, z, ry] of [[-8.5, -398, PI / 2], [8.5, -398, -PI / 2], [-8.5, -412, PI / 2], [8.5, -412, -PI / 2]]) {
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
  B.geo('glow', new THREE.CircleGeometry(2.4, 18), PIER.x0 - 4, -0.3, PIER.z, [0.1, 0.9, 1.6], { rx: -PI / 2 });
  B.geo('ice', new THREE.TorusGeometry(2.5, 0.35, 5, 18), PIER.x0 - 4, -0.28, PIER.z, 0xe0f6ff, { rx: -PI / 2 });
  // 海邊隱形牆（碼頭嗰度開個口）
  B.solid({ x0: SX - 3, x1: SX - 1.2, y0: 0, y1: 3, z0: -500, z1: PIER.z - PIER.hw });
  B.solid({ x0: SX - 3, x1: SX - 1.2, y0: 0, y1: 3, z0: PIER.z + PIER.hw, z1: LAB.zExit });

  // ================= 🚂 Holly Train 月台（coming soon）=================
  const ST = STATION;
  B.box('cobble', ST.x - 11, ST.x + 11, 0, 0.5, ST.z - 2.6, ST.z + 2.6, 0xc8c8d8);
  B.solid({ x0: ST.x - 11, x1: ST.x + 11, y0: 0, y1: 0.5, z0: ST.z - 2.6, z1: ST.z + 2.6 });
  B.box('hazard', ST.x - 11, ST.x + 11, 0.5, 0.52, ST.z - 2.6, ST.z - 2.1, 0xffffff);
  // 路軌（沿 x）
  for (const dz of [-4.3, -5.9]) B.box('dark', 0, 70, 0, 0.18, ST.z + dz - 0.07, ST.z + dz + 0.07, 0x5d6672);
  for (let x = 1; x < 70; x += 1.2) B.box('wood', x - 0.2, x + 0.2, 0, 0.1, ST.z - 6.6, ST.z - 3.6, 0x5e4330);
  // 有蓋月台
  for (const x of [ST.x - 8, ST.x, ST.x + 8]) B.box('dark', x - 0.15, x + 0.15, 0.5, 4.2, ST.z + 1.6, ST.z + 1.9, 0x8b1e2e);
  B.box('roof', ST.x - 10, ST.x + 10, 4.2, 4.5, ST.z - 1.8, ST.z + 2.6, 0xffffff);
  B.box('glow', ST.x - 9.5, ST.x + 9.5, 4.1, 4.2, ST.z - 1.2, ST.z - 1.0, WARM);
  const stSign = plainSign(6.4, 1.3, ['🚂 HOLLY TRAIN', 'Coming soon...'], { bg: '#3a0d14', border: '#ffd24d', color: '#fff3d0' });
  stSign.position.set(ST.x, 3.3, ST.z + 1.55);
  stSign.rotation.y = PI;
  group.add(stSign);
  const stSign2 = stSign.clone();
  stSign2.position.z = ST.z + 1.95;
  stSign2.rotation.y = 0;
  group.add(stSign2);
  // 路軌盡頭嘅路障
  B.box('hazard', 58, 58.4, 0, 1.2, ST.z - 6.8, ST.z - 3.4, 0xffffff, { col: true });

  // ================= 🌲 The Wilderness 閘（coming soon）=================
  const WZ = WILDERNESS.z;
  for (const s of [-1, 1]) {
    B.box('wood', s * 4 - 0.4, s * 4 + 0.4, 0, 4.5, WZ - 0.4, WZ + 0.4, 0x6b4a33, { col: true });
    B.box('snow', s * 4 - 0.5, s * 4 + 0.5, 4.5, 4.7, WZ - 0.5, WZ + 0.5, 0xffffff);
  }
  B.box('wood', -4.5, 4.5, 3.6, 4.2, WZ - 0.3, WZ + 0.3, 0x6b4a33);
  // 閂住嘅木閘 + 鐵鏈
  for (let x = -3.4; x <= 3.4; x += 0.85) B.box('wood', x - 0.18, x + 0.18, 0, 3.0, WZ - 0.15, WZ + 0.15, 0x8e6a4c);
  B.box('wood', -3.6, 3.6, 0.8, 1.1, WZ + 0.1, WZ + 0.3, 0x7a5a40);
  B.box('wood', -3.6, 3.6, 2.1, 2.4, WZ + 0.1, WZ + 0.3, 0x7a5a40);
  B.box('dark', -0.3, 0.3, 1.3, 1.9, WZ + 0.3, WZ + 0.5, 0x8a8f99);
  B.solid({ x0: -4, x1: 4, y0: 0, y1: 4, z0: WZ - 0.3, z1: WZ + 0.3 });
  const wSign = plainSign(5.8, 1.3, ['🌲 THE WILDERNESS', 'Coming soon...'], { bg: '#0e2416', border: '#8dff9f', color: '#e3ffe8' });
  wSign.position.set(0, 4.95, WZ + 0.35);
  group.add(wSign);
  fence(-62, WZ, -4.4, WZ);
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

  // ================= 合併 =================
  B.build(group);

  // ================= 🧍 NPC =================
  const npcs = [];
  const rud = buildRud();
  rud.g.position.set(RUD.x, 0, RUD.z);
  rud.g.rotation.y = RUD.rotY;
  group.add(rud.g);
  npcs.push({
    id: 'rud', name: '🌊 Rud the Diver', x: RUD.x, z: RUD.z, rig: rud, baseRot: RUD.rotY, headY: 2.55,
    lines: [
      "Ahoy there! I'm Rud, the best ice diver in this whole village! 🌊",
      'The cold ocean is full of secrets... glowing fish, sunken treasure, maybe even something BIG. 🐋',
      "Soon I'll take you diving with me! Bring a warm coat. (Coming soon!)",
    ],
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
  // NPC 頭頂嘅牌
  for (const [n, text, color] of [[npcs[0], '🌊 Diving — coming soon', '#7fdcff'], [npcs[1], '💥 Bunker Hunt — coming soon', '#ffb35c']]) {
    const s = plainSign(3.6, 0.7, [text], { bg: '#10141f', border: color, glow: 1.4 });
    s.position.set(n.x, 3.35, n.z);
    group.add(s);
    n.tag = s;
  }

  const spots = [
    { id: 'train', x: ST.x, z: ST.z, r: 6, prompt: '🚂 Holly Train', lines: ['🚂 The Holly Train is not running yet...', 'Soon it will take you to the snowy forest where the bunker is hidden! (Coming soon!)'], name: '🚂 Station Sign' },
    { id: 'wild', x: 0, z: WZ + 2, r: 4.5, prompt: '🌲 The Wilderness', lines: ['🌲 The gate is locked tight. Something is howling out there...', 'The Wilderness opens soon! (Coming soon!)'], name: '🌲 Wilderness Gate' },
  ];

  // ================= 每格 =================
  const tmp = new THREE.Vector3();
  const V = {
    group, boxes: B.boxes, npcs, spots, ward, wardMat,
    portal: { x: RP.x, z: RP.z, rotY: RP.rotY, mat: portalMat, group: pg },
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
      wardMat.uniforms.uTime.value = time;
      wardMat.uniforms.uPulse.value = Math.max(0, wardMat.uniforms.uPulse.value - dt);
      for (const n of npcs) {
        const d = pos ? Math.hypot(pos.x - n.x, pos.z - n.z) : 99;
        const rig = n.rig;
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

// 🌊 Rud：潛水員（橙黃乾衣、銅潛水頭盔、氧氣樽、蛙鞋、手揸燈籠）
function buildRud() {
  const p = person({ skin: 0xe8b48c });
  const suit = M(0xff9f1c, { rough: 0.5 });
  const suitDark = M(0x1f3b57, { rough: 0.6 });
  const brass = M(0xd9a441, { rough: 0.3, metal: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, emissive: 0x1a5a70 });
  // 腳 + 蛙鞋
  for (const s of [-1, 1]) {
    bx(p.body, 0.32, 0.95, 0.36, suitDark, s * 0.2, 0.55, 0);
    bx(p.body, 0.42, 0.1, 0.9, M(0x1fd1c1), s * 0.22, 0.05, 0.22);
  }
  bx(p.body, 0.86, 1.0, 0.5, suit, 0, 1.5, 0);
  bx(p.body, 0.9, 0.12, 0.54, suitDark, 0, 1.12, 0); // 腰帶
  for (const s of [-1, 1]) bx(p.body, 0.1, 0.95, 0.53, suitDark, s * 0.25, 1.5, 0); // 孭帶
  // 氧氣樽（背）
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 10), M(0xffd23f, { rough: 0.35, metal: 0.4 }));
  tank.position.set(0, 1.55, -0.42);
  p.body.add(tank);
  bx(p.body, 0.14, 0.18, 0.14, M(0x444444), 0, 2.1, -0.42);
  // 手
  for (const [arm, s] of [[p.armL, -1], [p.armR, 1]]) {
    bx(arm, 0.28, 0.9, 0.3, suit, s * 0.02, -0.4, 0);
    bx(arm, 0.3, 0.22, 0.32, M(0x1f3b57), s * 0.02, -0.92, 0);
  }
  // 頭盔（銅色大方頭 + 玻璃面罩 + 螺絲）
  bx(p.head, 0.86, 0.82, 0.84, brass, 0, 0.32, 0);
  bx(p.head, 0.56, 0.48, 0.06, glass, 0, 0.32, 0.43);
  bx(p.head, 0.66, 0.08, 0.08, brass, 0, 0.6, 0.44);
  bx(p.head, 0.66, 0.08, 0.08, brass, 0, 0.04, 0.44);
  for (const s of [-1, 1]) {
    bx(p.head, 0.06, 0.4, 0.4, glass, s * 0.44, 0.32, 0);
    bx(p.head, 0.12, 0.12, 0.12, brass, s * 0.47, 0.62, 0.3);
  }
  bx(p.head, 0.28, 0.12, 0.28, brass, 0, 0.8, 0);
  bx(p.head, 0.18, 0.18, 0.06, M(0x000000, { glow: [0.4, 1.6, 2.4] }), 0, 0.32, 0.46).scale.set(0.5, 0.5, 1);
  // 左手揸住燈籠
  const lantern = new THREE.Group();
  lantern.position.set(0, -1.05, 0.15);
  p.armL.add(lantern);
  bx(lantern, 0.3, 0.38, 0.3, M(0x2b2630, { metal: 0.6 }), 0, -0.2, 0);
  bx(lantern, 0.22, 0.28, 0.32, M(0, { glow: [3, 2.2, 0.8] }), 0, -0.2, 0);
  p.armL.rotation.x = -0.25;
  return p;
}

// 💥 Gunner：賞金獵人（長褸、冷帽、發光護目鏡、頸巾、大背囊）
function buildGunner() {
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
