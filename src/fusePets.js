// Fuse Machine 先有嘅 5 隻特別寵物（小朋友 2026-10-17 Issue #4；之後話「make all pets look good」再整靚）：
// Rhinoblade（Common）、Spideron（Rare）、Dunkleosteus（Epic）、Puffaball（Legendary）、Endangered Combination（Mythic）
// Issue #39：全部改咗 animals30.js 嗰種軟軟公仔款（大眼識眨、面紅），每隻有自己嘅簽名動作（userData.signature）：
//   Rhinoblade 扒地衝刺、Dunkleosteus 咬三啖、Puffaball 脹到好大轉圈、Endangered Combination 拍翼飛起吹喇叭
// 面向 -z；userData.animate(time, moving, info?)、userData.height、userData.move
// 發光位用 glowMat（每隻寵物自己一份，咁先可以一閃一閃，唔會影響其他寵物）

import * as THREE from 'three';
import { box, pivot, slab, ball, material } from './modelKit.js';
import { quad, nm, SIDE, headBox, eyes2, blush2, bodyStripe, legStripes } from './animals30.js'; // 🐾 Issue #39：公仔款
import { cyl, cone, eye, blush, smile, blinkAt, bake, INK } from './animals20v3.js';
import { specialK, specialP } from './petAnim.js'; // 🐾 Issue #39：簽名動作
import { WORST_PETS } from './worstPets.js';

const PI = Math.PI;
const METAL = { metalness: 0.75, roughness: 0.28 };
// 每隻寵物自己嘅發光物料（會閃）
const glowMat = (c, k = 1.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.4 });
// 發光方塊（用自己嘅物料）
function glowBox(parent, w, h, d, m, x, y, z, round = 0.3) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  mesh.castShadow = false;
  return mesh;
}
// 細細嘅閃粉光環（Mythic／Legendary 用）：一粒粒細方塊圍住隻寵物轉
function sparkleRing(parent, r, y, color, n = 12) {
  const ring = pivot(parent, 0, y, 0);
  const m = glowMat(color, 1.5);
  const bits = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    const b = glowBox(ring, 0.09, 0.09, 0.09, m, Math.cos(a) * r, 0, Math.sin(a) * r, 0.2);
    bits.push({ b, a });
  }
  return (t) => {
    ring.rotation.y = t * 0.8;
    bits.forEach(({ b, a }, i) => {
      b.position.y = Math.sin(t * 3 + i) * 0.25;
      b.scale.setScalar(0.6 + Math.abs(Math.sin(t * 4 + a * 3)) * 0.8);
    });
    m.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.4;
  };
}

// 衝刺：四隻腳快快咁郁（疊喺原本嘅行路上面）
function walkLegsFast(legs, t, k) {
  legs.forEach((l, i) => (l.hip.rotation.x += Math.sin(t * 16 + (i === 0 || i === 3 ? 0 : PI)) * 0.55 * k));
}

// ================= Rhinoblade：鐵甲犀牛，鼻上一把發藍光大刀角 =================
// Issue #39 第 2 階段：公仔款（大眼紅色眼珠、識眨眼、面紅、笑口），身上銀色鐵甲 + 發藍光邊 + 尖刺、兩把發光刀角（照舊）
function rhinoblade() {
  const skin = 0x7b8aa6; // 鐵灰藍
  const plate = 0xc5ced7; // 銀色鐵甲（換做 STEEL 物料）
  const face = 0xb4c2d4;
  const steel = 0xdde4ed;
  const dark = 0x263238;
  const edge = glowMat(0x40c4ff, 1.4); // 刀鋒藍光
  const STEEL = { metalness: 0.35, roughness: 0.3 };
  const steelM = material(steel, STEEL);
  const plateM = material(plate, STEEL);
  let horn = null;
  const g = quad({
    fur: skin, legH: 0.9, legW: 0.46, legPos: [0.46, -0.66, 0.68], legOpts: { foot: dark, toes: 0xeceff1, hoof: true },
    body: { w: 1.56, h: 1.22, d: 2.2, y: 1.38 }, belly: 0x93a0b8,
    neck: [1.52, -1.1], headAt: [0, -0.08], walkSpeed: 6.5, amp: 0.42, height: 2.1, blink: 1.7, look: 0.25,
    more(p) {
      box(p.neck, 1.0, 0.92, 0.5, skin, 0, -0.02, 0.1, 0.45);
      const head = pivot(p.head);
      head.rotation.x = 0.18;
      head.scale.setScalar(1.1);
      box(head, 0.9, 0.82, 0.9, face, 0, 0, -0.32, 0.45);
      box(head, 0.7, 0.6, 0.56, face, 0, -0.12, -0.86, 0.45); // 口鼻
      box(head, 0.96, 0.2, 0.7, steel, 0, 0.42, -0.25, 0.4); // 鋼頭盔
      for (const s of [-1, 1]) {
        box(head, 0.08, 0.3, 0.5, steel, s * 0.46, -0.22, -0.3, 0.4); // 面頰甲
        ball(head, 0.055, 0.075, 0.04, INK, s * 0.18, -0.06, -1.13);
        blush(head, s * 0.36, -0.2, -0.86, 0.08, s * -1.1);
        const ear = nm(pivot(head, s * 0.33, 0.48, 0.0), 'ear' + SIDE[(s + 1) / 2]);
        ear.rotation.z = s * -0.3;
        cyl(ear, 0.11, 0.07, 0.3, skin, 0, 0.15, 0);
        ball(ear, 0.07, 0.03, 0.07, 0xd9a3a0, 0, 0.3, -0.02);
        p.ears.push(ear);
      }
      smile(head, 0.08, 0.014, 0, -0.28, -1.14);
      p.eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.43, 0.08, -0.64, 0.1, { iris: 0xe0283c, turn: 0.75, lash: dark }), 'eye' + SIDE[i]));
      for (const s of [-1, 1]) box(head, 0.3, 0.07, 0.08, steel, s * 0.43, 0.24, -0.62, 0.4).rotation.set(0, -s * 0.75, s * 0.25); // 鋼眉
      // 刀角（照舊：銀刀身 + 藍光刀鋒）
      const t = (i) => i / 8;
      const front = Array.from({ length: 9 }, (_, i) => [0.24 - 0.52 * t(i) ** 1.8, 1.6 * t(i)]);
      const back = Array.from({ length: 9 }, (_, i) => [-0.2 - 0.14 * t(i) ** 1.5, 1.45 * t(i)]);
      const blade = [...front, [-0.36, 1.7], ...back.reverse()];
      const edgeLine = [...front.slice(1).map(([x, y]) => [x + 0.02, y]), [-0.35, 1.72], ...front.slice(1).reverse().map(([x, y]) => [x - 0.06, y - 0.02])];
      const makeBlade = (parent, k) => {
        const b = pivot(parent);
        b.scale.setScalar(k);
        slab(b, blade, 0.1, 0xe3e9ef, { plane: 'side', key: 'rb-blade', bevel: 0.03, smooth: false, extra: STEEL });
        slab(b, edgeLine, 0.17, 0, { plane: 'side', key: 'rb-edge', bevel: 0.01, smooth: false, extra: edge });
        return b;
      };
      horn = nm(pivot(head, 0, 0.2, -0.98), 'horn');
      horn.rotation.x = -0.15;
      makeBlade(horn, 0.7);
      const horn2 = pivot(head, 0, 0.5, -0.5);
      horn2.rotation.x = -0.1;
      makeBlade(horn2, 0.36);
      // 背甲：5 塊 + 發光邊 + 尖刺；兩邊側甲
      const B = p.B;
      for (let i = 0; i < 5; i++) {
        const z = -0.85 + i * 0.42;
        box(p.root, 1.36 - i * 0.05, 0.2, 0.4, plate, 0, B.y + 0.64, z, 0.35);
        glowBox(p.root, 1.38 - i * 0.05, 0.04, 0.05, edge, 0, B.y + 0.64, z + 0.2, 0.2);
        cone(p.root, 0.11, 0.4, 0xeceff1, 0, B.y + 0.94, z, 10);
      }
      for (const s of [-1, 1]) {
        box(p.root, 0.14, 0.8, 0.95, plate, s * 0.8, B.y + 0.1, -0.5, 0.35);
        box(p.root, 0.14, 0.68, 0.78, plate, s * 0.8, B.y + 0.06, 0.6, 0.35);
        cone(p.root, 0.09, 0.32, 0xeceff1, s * 0.92, B.y + 0.5, -0.5, 10).rotation.z = s * -1.1;
      }
      for (const l of p.legs) box(l.knee, 0.54, 0.2, 0.54, plate, 0, -0.06, 0, 0.35);
      const tl = nm(pivot(p.root, 0, B.y + 0.3, 1.12), 'tail0');
      tl.rotation.x = -0.4;
      cyl(tl, 0.045, 0.035, 0.5, skin, 0, -0.25, 0);
      ball(tl, 0.07, 0.1, 0.07, dark, 0, -0.53, 0);
      p.tail = [tl];
      // 🐾 Issue #39 簽名動作：前腳扒地兩下、垂低個頭、刀角爆藍光，再向前衝一下
      p.anim = (tt, moving, info) => {
        const p0 = specialP(info);
        const sk = specialK(info);
        const paw = p0 > 0 && p0 < 0.5 ? Math.max(0, Math.sin((p0 / 0.5) * PI * 2)) : 0;
        const charge = p0 > 0.5 ? Math.sin(Math.min(1, (p0 - 0.5) / 0.45) * PI) : 0;
        p.legs[0].hip.rotation.x -= paw * 0.7;
        p.legs[0].knee.rotation.x += paw * 0.6;
        p.neck.rotation.x += sk * 0.35; // 垂頭
        p.root.position.z = -charge * 0.9;
        if (charge > 0) walkLegsFast(p.legs, tt, charge);
        edge.emissiveIntensity = 0.9 + Math.sin(tt * 3) * 0.35 + sk * 2.2;
        horn.rotation.x = -0.15 + Math.sin(tt * 8) * 0.04 * moving; // 衝嗰陣個角郁吓
      };
    },
  });
  g.traverse((o) => { // 鋼甲用金屬物料
    if (!o.isMesh || !o.material?.color || o.material.emissive?.getHex()) return;
    const h = o.material.color.getHex();
    if (h === steel) o.material = steelM;
    else if (h === plate) o.material = plateM;
  });
  g.userData.signature = true;
  return g;
}


// 🕷️ Spideron：真正用緊嘅係 worstPets.js 嗰隻（animalModels.js 先搵 WORST_PETS），呢度借返同一個，唔使兩份
// （Issue #39：舊嘅方塊 Spideron 刪咗）

// 焊完之後將「記號色」換做自己會閃嘅物料
function swapMats(g, map) {
  g.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material.color) return;
    const m = map[o.material.color.getHex()];
    if (m) o.material = m;
  });
}
const jumpOf = (info) => (!info || typeof info !== 'object' ? 0 : info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0);
const ramp = (p, a, b) => {
  if (p < 0) return 0;
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// ================= Dunkleosteus：古代鐵甲魚（Issue #39 公仔款）=================
// 圓碌碌嘅魚身 + 一個大大嘅銅色骨甲頭盔、超大眼（橙紅眼珠）、面紅、刀咁嘅骨「鳥嘴」、會開合嘅下顎、
// 頭盔發橙光骨縫、頭頂骨刺、鯊魚尾。簽名動作：向前衝「咔嚓咔嚓咔嚓」咬三啖
function dunkleosteus() {
  const SKIN = 0x4f7486;
  const BELLY = 0xc5d3da;
  const ARMOR = 0xb0874e; // 記號色 → 銅色金屬
  const ARMOR2 = 0x7a5a3a;
  const BONE = 0xfff8e1;
  const SEAM = 0xffab41; // 記號色 → 發光骨縫
  const armorM = new THREE.MeshStandardMaterial({ color: 0xb0874f, roughness: 0.4, metalness: 0.35 });
  const seam = glowMat(0xff9100, 0.7);
  const mouthM = glowMat(0x7a0f0f, 0.5);
  const g = new THREE.Group();
  const swim = nm(pivot(g, 0, 1.55, 0), 'body');
  // 身
  ball(swim, 0.82, 0.78, 1.2, SKIN, 0, 0, 0.4);
  ball(swim, 0.68, 0.44, 1.0, BELLY, 0, -0.34, 0.32);
  for (const s of [-1, 1]) box(swim, 0.03, 0.05, 0.7, SEAM, s * 0.8, 0.0, 0.6, 0.3); // 身側發光線
  // 頭（骨甲頭盔）
  const head = nm(pivot(swim, 0, 0.08, -0.45), 'head');
  const H = headBox(head, 1.46, 1.2, 1.12, ARMOR, { z: -0.4, round: 0.48 });
  box(head, 1.47, 0.035, 0.7, SEAM, 0, 0.36, -0.2, 0.4); // 骨縫（發光，頭盔後半）
  box(head, 1.2, 0.26, 0.5, ARMOR, 0, 0.62, 0.1, 0.45); // 頸甲
  for (let i = 0; i < 3; i++) cone(head, 0.1, 0.36, BONE, 0, 0.66, -0.66 + i * 0.32).rotation.x = -0.3; // 頭頂骨刺
  const fz = H.fz(0, 0.2);
  const eyes = eyes2(head, H, 0.36, 0.18, 0.26, { iris: 0xff5a36, turn: 0.35, lash: ARMOR2 });
  for (const s of [-1, 1]) box(head, 0.4, 0.1, 0.12, ARMOR2, s * 0.36, 0.5, H.fz(s * 0.36, 0.5) + 0.02, 0.4).rotation.z = s * -0.18; // 粗眉（扮型）
  blush2(head, H, 0.56, -0.08, 0.1);
  // 骨「鳥嘴」：上顎兩塊尖骨板向下
  for (const s of [-1, 1]) {
    const b = cone(head, 0.12, 0.34, BONE, s * 0.26, -0.3, fz + 0.02, 4);
    b.rotation.x = PI;
  }
  box(head, 0.9, 0.12, 0.08, 0x2a0a0a, 0, -0.36, fz + 0.06, 0.3).material = mouthM; // 口入面紅紅
  // 下顎（會開合）+ 向上嘅骨牙
  const jaw = nm(pivot(head, 0, -0.42, -0.2), 'jaw');
  box(jaw, 1.2, 0.32, 1.0, ARMOR2, 0, -0.1, -0.35, 0.42);
  for (const s of [-1, 1]) cone(jaw, 0.1, 0.28, BONE, s * 0.28, 0.12, -0.78, 4);
  smile(jaw, 0.1, 0.02, 0, -0.02, -0.86, 0x3e2a1a); // 下巴細笑口
  // 鰭
  const fins = [-1, 1].map((s, i) => {
    const f = nm(pivot(swim, s * 0.7, -0.3, -0.1), 'fin' + SIDE[i]);
    ball(f, 0.38, 0.06, 0.24, SKIN, s * 0.3, -0.04, 0.12);
    f.rotation.z = s * -0.35;
    return [f, s];
  });
  const dorsal = nm(pivot(swim, 0, 0.7, 0.3), 'dorsal');
  slab(dorsal, [[0.3, 0], [0.05, 0.55], [-0.12, 0.5], [-0.3, 0]], 0.08, SKIN, { plane: 'side', key: 'dunkDorsal' });
  // 尾（三節 + 鯊魚尾鰭）
  const tail = [];
  let par = swim;
  for (let i = 0; i < 3; i++) {
    const q = nm(pivot(par, 0, 0, i ? 0.42 : 1.35), 'tail' + i);
    const r = 0.46 - i * 0.12;
    ball(q, r, r * 0.9, 0.34, SKIN, 0, 0, 0.18);
    if (i === 1) for (const s of [-1, 1]) box(q, 0.03, 0.06, 0.3, SEAM, s * r * 0.95, 0, 0.18, 0.3);
    tail.push(q);
    par = q;
  }
  slab(tail[2], [[0, 0.08], [-0.5, 0.7], [-0.62, 0.62], [-0.32, 0], [-0.55, -0.45], [-0.45, -0.5], [0, -0.08]], 0.07, SKIN, { plane: 'side', key: 'dunkTail', z: 0.3 });
  bake(g);
  swapMats(g, { [ARMOR]: armorM, [SEAM]: seam });
  g.userData.animate = (t, moving = 0, info) => {
    const sk = specialK(info);
    const p0 = specialP(info);
    const jk = jumpOf(info);
    const sp = 2.6 + moving * 3;
    swim.position.y = 1.55 + Math.sin(t * 1.6) * 0.1;
    swim.position.z = -Math.sin(Math.min(1, Math.max(0, p0) / 0.6) * PI) * 0.8 * (p0 >= 0 ? 1 : 0); // 衝前
    tail.forEach((q, i) => (q.rotation.y = Math.sin(t * (sp + sk * 5) - i * 0.7) * (0.2 + i * 0.1)));
    swim.rotation.y = -Math.sin(t * sp) * 0.05;
    fins.forEach(([f, s]) => (f.rotation.z = s * (-0.35 + Math.sin(t * 3.2) * 0.25 - jk * 0.5)));
    dorsal.rotation.z = Math.sin(t * sp) * 0.06;
    // 平時間中張大口；簽名動作咬三啖
    const chomp = p0 > 0.15 && p0 < 0.75 ? Math.abs(Math.sin(((p0 - 0.15) / 0.6) * PI * 3)) : 0;
    jaw.rotation.x = Math.max(0, Math.sin(t * 1.4)) ** 3 * 0.35 * (1 - sk) + chomp * 0.6;
    head.rotation.x = -chomp * 0.1;
    const bl = blinkAt(t, 0.9);
    eyes.forEach((e) => (e.scale.y = chomp > 0.3 ? 0.4 : bl));
    seam.emissiveIntensity = 0.6 + Math.sin(t * 2) * 0.2 + sk * 1.2;
  };
  g.userData.height = 2.8;
  g.userData.move = 'swim';
  g.userData.signature = true;
  return g;
}

// ================= Puffaball：金色河豚球（Legendary，Issue #39 公仔款）=================
// 圓碌碌金色身 + 白肚、橙色斑點、發光軟刺、超大藍眼、發光粉紅面珠、嘟嘴、細金皇冠 + 寶石
// 簽名動作：吹到好脹好脹、刺發晒光、轉兩個圈，閃粉圈散開
function puffaball() {
  const GOLD = 0xffca28;
  const CROWN = 0xffd601; // 記號色 → 金屬金
  const SPIKE = 0xff6d01; // 記號色 → 發光刺
  const CHEEK = 0xff80ac; // 記號色 → 發光面珠
  const crownM = material(0xffd600, METAL);
  const spikeM = glowMat(0xff6d00, 0.7);
  const cheekM = glowMat(0xff80ab, 0.8);
  const g = new THREE.Group();
  const root = nm(pivot(g, 0, 1.4, 0), 'body');
  const body = nm(pivot(root), 'puff');
  ball(body, 0.82, 0.78, 0.82, GOLD, 0, 0, 0);
  ball(body, 0.66, 0.42, 0.66, 0xfff8e1, 0, -0.38, -0.06); // 白肚
  for (const [x, z] of [[-0.32, 0.1], [0.32, 0.1], [0, 0.3], [-0.18, 0.5], [0.2, -0.15]]) ball(body, 0.12, 0.04, 0.12, 0xff8f00, x, 0.75, z); // 背上斑點
  // 發光軟刺（cached cone）
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 26; i++) {
    const y = 0.9 - (i / 25) * 1.6;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.4;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.z < -0.55 && Math.abs(d.y) < 0.6) continue; // 個面唔要刺
    const c = cone(body, 0.06, 0.26, SPIKE, d.x * 0.8, d.y * 0.76, d.z * 0.8, 6);
    c.quaternion.setFromUnitVectors(up, d);
  }
  const eyes = [-1, 1].map((s, i) => nm(eye(body, s * 0.3, 0.14, -0.71, 0.2, { iris: 0x00b0ff, turn: 0.38 }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) blush(body, s * 0.5, -0.12, -0.6, 0.11, s * -0.7);
  body.traverse((o) => o.isMesh && o.material.color?.getHex() === 0xff9eaa && (o.material = material(CHEEK)));
  const lips = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 16), material(0xff8a80));
  lips.position.set(0, -0.2, -0.79);
  body.add(lips);
  // 細金皇冠
  const crown = nm(pivot(body, 0, 0.8, 0), 'crown');
  box(crown, 0.5, 0.14, 0.5, CROWN, 0, 0, 0, 0.25);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) cone(crown, 0.06, 0.2, CROWN, x, 0.16, z, 4);
  glowBox(crown, 0.1, 0.1, 0.05, glowMat(0x18ffff, 1.4), 0, 0.02, -0.26, 0.3);
  const fins = [-1, 1].map((s, i) => {
    const p = nm(pivot(body, s * 0.78, -0.08, 0.1), 'fin' + SIDE[i]);
    ball(p, 0.06, 0.2, 0.24, 0xffb300, s * 0.06, 0, 0.1);
    return [p, s];
  });
  const tail = nm(pivot(body, 0, 0, 0.8), 'tail0');
  slab(tail, [[0, 0.06], [-0.3, 0.32], [-0.36, 0.22], [-0.22, 0], [-0.36, -0.22], [-0.3, -0.32], [0, -0.06]], 0.06, 0xffb300, { plane: 'side', key: 'puffTail' });
  bake(g);
  swapMats(g, { [CROWN]: crownM, [SPIKE]: spikeM, [CHEEK]: cheekM });
  const sparkle = sparkleRing(root, 1.4, 0, 0xffe57f, 10);
  g.userData.animate = (t, moving = 0, info) => {
    const p0 = specialP(info);
    const big = p0 < 0 ? 0 : p0 < 0.8 ? ramp(p0, 0.05, 0.35) : Math.max(0, 1 - (p0 - 0.8) / 0.1);
    const puff = Math.max(Math.max(0, Math.sin(t * 0.7)) ** 6 * 0.25, big * 0.55); // 間中脹大
    body.scale.setScalar(1 + puff);
    body.rotation.y = ramp(p0, 0.3, 0.8) * PI * 4;
    root.position.y = 1.4 + Math.sin(t * 1.8) * 0.15 + big * 0.3;
    root.rotation.z = Math.sin(t * 1.2) * 0.08;
    crown.position.y = 0.8 + big * Math.abs(Math.sin(t * 8)) * 0.12; // 脹到皇冠彈下彈下
    fins.forEach(([p, s]) => (p.rotation.y = s * Math.sin(t * (9 + big * 10)) * 0.5));
    tail.rotation.y = Math.sin(t * 6 + moving) * 0.4;
    const bl = blinkAt(t, 0.3);
    eyes.forEach((e) => (e.scale.y = big > 0.5 ? 0.35 : bl));
    spikeM.emissiveIntensity = 0.6 + puff * 3;
    sparkle(t * (1 + big * 2));
  };
  g.userData.height = 2.3;
  g.userData.move = 'swim';
  g.userData.gait = 'float';
  g.userData.signature = true;
  return g;
}

// ================= Endangered Combination（Mythic，Issue #39 公仔款）=================
// 熊貓頭（黑耳、黑眼圈、大綠眼）+ 大象耳同象鼻（鼻尖發綠光）+ 鷹翼（啡色 + 白長羽 + 發光尖）+ 龜殼（殼片之間發綠光）
// + 老虎身（橙色、黑間紋）+ 頭頂發光光環 + 閃粉圈
// 簽名動作：「合體力量！」—— 翼張到盡、拍翼飛起、舉鼻吹喇叭、光環好快咁轉
function endangeredCombination() {
  const TIGER = 0xff9800;
  const INKC = 0x212121;
  const W = 0xfbfbf8;
  const GREY = 0x9c968f;
  const RUNE = 0x76ff04; // 記號色 → 綠色魔法光
  const rune = glowMat(0x76ff03, 1.2);
  const haloM = glowMat(0xffeb3b, 1.5);
  let wings = [];
  let trunk = [];
  let halo = null;
  let sparkle = null;
  let ears2 = [];
  const g = quad({
    fur: TIGER, legH: 0.66, legW: 0.3, legPos: [0.32, -0.46, 0.5], legOpts: { foot: 0x1d1d1d, toes: W }, legColor: TIGER,
    body: { w: 1.0, h: 0.86, d: 1.46, y: 1.02 }, belly: 0xfff3e0,
    neck: [1.32, -0.72], headAt: [0.08, -0.12], walkSpeed: 7.5, amp: 0.45, height: 2.5, blink: 1.4, look: 0.28,
    more(p) {
      const B = p.B;
      for (let i = 0; i < 6; i++) {
        const u = -0.36 + i * 0.13;
        bodyStripe(p, u, -35, 40, 0.06, INKC, 0.1);
        bodyStripe(p, u + 0.02, 140, 215, 0.06, INKC, -0.1);
      }
      for (const l of p.legs) legStripes(l, 0.3, 0.66, INKC, 2);
      // 龜殼（背上）：綠色圓殼 + 殼片 + 殼片之間發綠光
      ball(p.root, 0.5, 0.26, 0.6, 0x4e7d34, 0, B.y + 0.4, 0.1);
      for (const [x, z] of [[0, -0.15], [-0.24, 0.12], [0.24, 0.12], [0, 0.42], [0, 0.14]]) {
        ball(p.root, 0.17, 0.06, 0.17, RUNE, x, B.y + 0.6 - Math.abs(z - 0.12) * 0.25 - Math.abs(x) * 0.3, z + 0.02);
        ball(p.root, 0.14, 0.07, 0.14, 0x8bc34a, x, B.y + 0.62 - Math.abs(z - 0.12) * 0.25 - Math.abs(x) * 0.3, z + 0.02);
      }
      // 鷹翼
      wings = [-1, 1].map((s, i) => {
        const w = nm(pivot(p.root, s * 0.42, B.y + 0.42, -0.36), 'wing' + SIDE[i]);
        for (let k = 0; k < 3; k++) {
          box(w, 0.5 - k * 0.04, 0.1, 0.46 - k * 0.04, k < 2 ? 0x5d4037 : 0x8d6e63, s * (0.24 + k * 0.42), 0.02 * k, 0.04 * k, 0.4);
          box(w, 0.36, 0.07, 0.62 - k * 0.06, k % 2 ? W : 0xeeeeee, s * (0.24 + k * 0.42), -0.03, 0.44, 0.4); // 下面嘅長羽
        }
        box(w, 0.4, 0.08, 0.56, RUNE, s * 1.36, 0.04, 0.34, 0.4); // 發光翼尖
        w.rotation.x = -0.2;
        return [w, s];
      });
      p.tail = [];
      // 頭：熊貓
      box(p.neck, 0.7, 0.62, 0.46, TIGER, 0, -0.06, 0.1, 0.45);
      const H = headBox(p.head, 0.94, 0.84, 0.78, W);
      p.H = H;
      for (const s of [-1, 1]) {
        const ear = nm(pivot(p.head, s * 0.36, 0.42, H.z + 0.06), 'ear' + SIDE[(s + 1) / 2]);
        ball(ear, 0.16, 0.15, 0.09, INKC, 0, 0, 0); // 熊貓黑耳
        p.ears.push(ear);
        const patch = ball(p.head, 0.14, 0.2, 0.07, INKC, s * 0.21, 0.04, H.fz(s * 0.21, 0.04) + 0.03); // 黑眼圈
        patch.rotation.z = s * 0.5;
        // 大象耳（大塊、粉紅內耳）
        const el = nm(pivot(p.head, s * 0.46, 0.0, H.z + 0.1), 'bigEar' + SIDE[(s + 1) / 2]);
        ball(el, 0.05, 0.36, 0.32, GREY, s * 0.04, -0.06, 0.2);
        ball(el, 0.02, 0.26, 0.22, 0xf48fb1, s * 0.0, -0.06, 0.18);
        ears2.push([el, s]);
      }
      p.eyes = eyes2(p.head, H, 0.21, 0.05, 0.1, { iris: 0x64dd17, turn: 0.3 });
      blush2(p.head, H, 0.33, -0.14, 0.07);
      // 象鼻（4 節，發綠光鼻尖）
      const fz = H.fz(0, -0.12);
      const R = [0.13, 0.115, 0.1, 0.085, 0.075];
      let par = nm(pivot(p.head, 0, -0.12, fz + 0.03), 'trunk');
      for (let i = 0; i < 4; i++) {
        const seg = i ? nm(pivot(par, 0, -0.17, 0), 'trunk' + i) : par;
        ball(seg, R[i], R[i], R[i], GREY, 0, 0, 0);
        cyl(seg, R[i], R[i + 1], 0.18, GREY, 0, -0.09, 0, 12);
        trunk.push(seg);
        par = seg;
      }
      ball(par, 0.09, 0.05, 0.09, RUNE, 0, -0.19, 0);
      // 頭頂光環
      halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 28), haloM);
      halo.rotation.x = PI / 2;
      halo.position.set(0, 0.72, H.z);
      p.head.add(halo);
      // 老虎尾
      const t0 = nm(pivot(p.root, 0, B.y + 0.2, B.d / 2 - 0.05), 'tail0');
      t0.rotation.x = 0.7;
      for (let i = 0; i < 3; i++) ball(t0, 0.07, 0.07, 0.16, i % 2 ? INKC : TIGER, 0, 0, 0.12 + i * 0.22);
      p.tail = [t0];
      sparkle = sparkleRing(p.root, 1.6, 1.4, 0xb9f6ca, 12);
      const REST = [0.0, 0.08, 0.14, 0.24];
      p.anim = (tt, moving, info) => {
        const sk = specialK(info);
        const jk = jumpOf(info);
        const fly = Math.max(sk, jk * 0.7);
        p.root.position.y += sk * (0.55 + Math.sin(tt * 7) * 0.06); // 飛起
        p.legs.forEach((l) => (l.hip.rotation.x += (l.front ? 0.35 : -0.35) * sk));
        wings.forEach(([w, s]) => {
          w.rotation.z = s * (0.15 + Math.sin(tt * (3 + fly * 8)) * (0.2 + fly * 0.35) + sk * 0.2);
          w.rotation.x = -0.2 + sk * 0.15;
        });
        const toot = Math.max(sk, info?.happyK >= 0 ? Math.sin(info.happyK * PI) : 0);
        p.neck.rotation.x -= toot * 0.2;
        trunk.forEach((seg, i) => (seg.rotation.x = REST[i] + Math.sin(tt * 1.4 - i * 0.6) * 0.12 * (1 - toot) + toot * (0.5 + i * 0.1)));
        ears2.forEach(([e, s]) => (e.rotation.y = s * (0.2 + Math.sin(tt * (2 + toot * 9)) * (0.18 + toot * 0.2))));
        halo.position.y = 0.72 + Math.sin(tt * 2) * 0.05 + sk * 0.1;
        halo.rotation.z = tt * (1 + sk * 6);
        rune.emissiveIntensity = 1 + Math.sin(tt * 2.4) * 0.4 + sk * 1.5;
        haloM.emissiveIntensity = 1.3 + Math.sin(tt * 3) * 0.3 + sk * 1.5;
        sparkle(tt * (1 + sk * 2));
      };
    },
  });
  swapMats(g, { [RUNE]: rune });
  g.userData.signature = true;
  g.scale.setScalar(1.48); // 同舊款差唔多（~3.7 米）
  return g;
}

export const FUSE_MODELS = {
  Rhinoblade: rhinoblade,
  Spideron: () => WORST_PETS.Spideron(),
  Dunkleosteus: dunkleosteus,
  Puffaball: puffaball,
  'Endangered Combination': endangeredCombination,
};
