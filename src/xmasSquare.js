// 🎄 CHRISTMAS SQUARE（Issue #33，小朋友 2026-12-05）
// 「the hub was like an O and on the event side will be bigger by a lot like O= … And then the Christmas tree and Santa will move too」
// → 12 月 Hub 東面圓牆開個大窿（XMAS_SQUARE.openZ0…openZ1），駁住一個 82 × 40 米嘅長方形廣場。
//   牆、地板、行路範圍喺 src/world.js；呢個檔淨係裝飾（winterHub.js 叫）：
//   - 入口兩條大拐杖糖柱 + 燈串 + 「CHRISTMAS SQUARE」大牌
//   - 由入口去聖誕樹嘅紅白石仔路、去 Santa 雪橇嘅支路
//   - 沿牆燈串、拐杖糖燈柱、細聖誕樹、雪人、雪堆
//   聖誕樹（WINTER_TREE）、Santa（SANTA_REST）、🎰 Santa RNG（santaRng.js）都喺呢度；中間留咗位俾之後嘅小遊戲
// 用法：buildXmasSquare({ root, live, bulbs, wires, swag, candyLamp }) → { update(dt, time) }

import * as THREE from 'three';
import { HUB, HUB_WALL_H, XMAS_SQUARE as Q, WINTER_TREE, SANTA_REST, SEASON_BOARD, SANTA_RNG } from './hubShape.js';
import { addCollider } from './world.js';
import { makeSign, THEMES } from './signs.js';
import { M, GLOW, add, box, rbox, cyl, snowman, wreath, GOLD, seeded } from './winterModels.js';

const PI = Math.PI;
const TOP = HUB_WALL_H + 0.3;
const MID = (Q.openZ0 + Q.openZ1) / 2;
// 入口（圓牆個窿）喺 x ≈ 圓邊
const GATE_X = HUB.cx + Math.sqrt(HUB.r ** 2 - (Q.openZ0 - HUB.cz) ** 2);

export function buildXmasSquare({ root, live, bulbs, wires, swag, candyLamp }) {
  const rand = seeded(3303);
  const red = M(0xe53935, { roughness: 0.45 });
  const white = M(0xfafafa, { roughness: 0.45 });
  const gold = M(GOLD, { metalness: 0.55, roughness: 0.35 });
  const snow = M(0xf6faff, { roughness: 0.95 });

  // 1) 入口兩條大拐杖糖柱（窿嘅兩邊）+ 中間掛大牌
  const pillars = [Q.openZ0 + 0.8, Q.openZ1 - 0.8];
  for (const pz of pillars) {
    const px = GATE_X - 0.6;
    for (let k = 0; k < 18; k++) add(root, box(0.9, 0.55, 0.9), k % 2 ? white : red, px, 0.27 + k * 0.55, pz).rotation.y = k * 0.3;
    add(root, rbox(1.3, 0.4, 1.3, 0.3), gold, px, 10.1, pz);
    add(root, new THREE.OctahedronGeometry(0.7, 0), GLOW(0xffd54f, 1.6), px, 11.0, pz);
    addCollider(px, pz, 0.7);
  }
  // 兩條柱之間：兩串燈 + 大牌
  for (const [y, sag] of [[9.6, 1.6], [8.2, 2.2]]) {
    const wire = [];
    swag(new THREE.Vector3(GATE_X - 0.6, y, pillars[0]), new THREE.Vector3(GATE_X - 0.6, y, pillars[1]), sag, 0.9, bulbs, wire);
    wires.push(wire);
  }
  const sign = makeSign([{ text: '❄️ CHRISTMAS SQUARE ❄️', size: 0.42 }, { text: 'Santa • Christmas Tree • Santa RNG', size: 0.22 }], 9, 2.2, THEMES.red);
  sign.position.set(GATE_X - 0.4, 6.8, MID);
  sign.rotation.y = -PI / 2; // 向住 Hub（-x）
  root.add(sign);
  const back = sign.clone();
  back.rotation.y = PI / 2; // 入咗嚟回頭都見到
  back.position.x += 0.08;
  root.add(back);

  // 2) 地上：紅白石仔路（入口 → 聖誕樹廣場），支路去 Santa
  const tileR = M(0xc62828, { roughness: 0.9 });
  const tileW = M(0xf3ede4, { roughness: 0.9 });
  const path = (x0, z0, x1, z1, w) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(len / 1.2);
    const ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      for (let j = 0; j < Math.round(w / 1.2); j++) {
        const off = (j - (Math.round(w / 1.2) - 1) / 2) * 1.2;
        const x = x0 + (x1 - x0) * t - Math.sin(ang) * off;
        const z = z0 + (z1 - z0) * t + Math.cos(ang) * off;
        const b = add(root, box(1.12, 0.06, 1.12), (i + j) % 2 ? tileR : tileW, x, 0.03, z, false);
        b.rotation.y = -ang;
      }
    }
  };
  path(GATE_X - 2, MID, WINTER_TREE.x - WINTER_TREE.plazaR, MID, 4.8);
  path(WINTER_TREE.x + WINTER_TREE.plazaR, MID, SANTA_REST.x, MID, 3.6);
  path(SANTA_REST.x, MID + 1.8, SANTA_REST.x, SANTA_REST.z - 11, 3.6);

  // 3) 沿牆：燈串 + 花環（北、東、南三幅牆內面）
  const inset = 0.7;
  const runs = [
    [[GATE_X + 1, Q.minZ + inset], [Q.maxX - inset, Q.minZ + inset], 0],
    [[Q.maxX - inset, Q.minZ + inset], [Q.maxX - inset, Q.maxZ - inset], -PI / 2],
    [[Q.maxX - inset, Q.maxZ - inset], [GATE_X + 1, Q.maxZ - inset], PI],
  ];
  for (const [[ax, az], [bx, bz], rot] of runs) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 3.4);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(ax + ((bx - ax) * i) / n, TOP - 0.1, az + ((bz - az) * i) / n);
      const q = new THREE.Vector3(ax + ((bx - ax) * (i + 1)) / n, TOP - 0.1, az + ((bz - az) * (i + 1)) / n);
      const wire = [];
      swag(p, q, 0.55, 0.42, bulbs, wire);
      wires.push(wire);
      if (i % 4 === 2) wreath(root, p.x, 4.6, p.z, 0.75, rot);
    }
  }

  // 4) 拐杖糖燈柱（兩邊，沿住主路）
  for (let x = GATE_X + 6; x < WINTER_TREE.x - WINTER_TREE.plazaR - 2; x += 7) {
    candyLamp(root, x, MID - 3.6, 1);
    if (Math.abs(x - SANTA_REST.x) > 4.8) candyLamp(root, x, MID + 3.6, -1); // 🛷 Santa 地氈讓位
  }

  // 5) 細聖誕樹（有燈 + 星）：四角 + 沿牆
  const leaf = M(0x1f6b3a, { roughness: 0.85 });
  const leafD = M(0x174f2b, { roughness: 0.85 });
  const ball = [0xe53935, 0xffd54f, 0x42a5f5, 0xab47bc, 0xfafafa];
  const tree = (x, z, s) => {
    add(root, cyl(0.25 * s, 0.32 * s, 1.0 * s, 8), M(0x6d4c41), x, 0.5 * s, z);
    for (let k = 0; k < 4; k++) {
      const r = (1.9 - k * 0.42) * s;
      const y = (1.2 + k * 1.05) * s;
      add(root, new THREE.ConeGeometry(r, 1.6 * s, 8), k % 2 ? leafD : leaf, x, y + 0.4 * s, z);
      add(root, new THREE.ConeGeometry(r * 0.92, 0.35 * s, 8), snow, x, y + 0.25 * s + 0.35 * s, z, false);
      for (let b = 0; b < 5; b++) {
        const a = rand() * PI * 2;
        bulbs.push(new THREE.Vector3(x + Math.cos(a) * r * 0.85, y - 0.1 * s, z + Math.sin(a) * r * 0.85));
      }
    }
    for (let b = 0; b < 6; b++) {
      const a = rand() * PI * 2;
      const h = rand();
      const r = (1.7 - h * 1.2) * s;
      add(root, new THREE.SphereGeometry(0.16 * s, 8, 6), M(ball[b % ball.length], { metalness: 0.4, roughness: 0.3 }), x + Math.cos(a) * r, (1.0 + h * 3) * s, z + Math.sin(a) * r, false);
    }
    add(root, new THREE.OctahedronGeometry(0.35 * s, 0), GLOW(0xffd54f, 1.5), x, 5.6 * s, z, false);
    addCollider(x, z, 0.9 * s);
  };
  const corners = [[Q.maxX - 4, Q.minZ + 4], [Q.maxX - 4, Q.maxZ - 4], [GATE_X + 5, Q.minZ + 3.5], [GATE_X + 5, Q.maxZ - 3.5]];
  for (const [x, z] of corners) tree(x, z, 1.15);
  for (let x = GATE_X + 18; x < Q.maxX - 10; x += 16) {
    if (Math.abs(x - SANTA_REST.x) < 7) continue;
    if (Math.abs(x - SANTA_RNG.x) > 6) tree(x, Q.minZ + 3.2, 0.9); // 🎰 Santa RNG 個位留空
    tree(x, Q.maxZ - 3.2, 0.9);
  }

  // 6) 雪人 + 雪堆 + 禮物堆
  snowman(root, GATE_X + 9, MID - 7, 1.0, -PI / 2, 0xc62828);
  snowman(root, Q.maxX - 8, MID, 1.3, -PI / 2);
  addCollider(GATE_X + 9, MID - 7, 0.9);
  addCollider(Q.maxX - 8, MID, 1.1);
  for (let i = 0; i < 22; i++) {
    const x = Q.minX + 8 + rand() * (Q.maxX - Q.minX - 12);
    const z = rand() < 0.5 ? Q.minZ + 0.8 + rand() * 1.5 : Q.maxZ - 0.8 - rand() * 1.5;
    const k = 0.6 + rand() * 0.9;
    add(root, new THREE.SphereGeometry(k, 10, 6, 0, PI * 2, 0, PI / 2), snow, x, 0, z, false).scale.set(1.6, 0.6, 1);
  }
  const giftCols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa];
  for (const [gx, gz] of [[WINTER_TREE.x + 10, Q.minZ + 7], [WINTER_TREE.x - 10, Q.maxZ - 7], [Q.maxX - 6, Q.minZ + 10]]) {
    for (let i = 0; i < 6; i++) {
      const s = 0.5 + rand() * 0.5;
      const b = add(root, box(s, s, s), M(giftCols[i % giftCols.length], { roughness: 0.6 }), gx + (rand() - 0.5) * 2.2, s / 2 + (i > 3 ? 0.6 : 0), gz + (rand() - 0.5) * 2.2);
      b.rotation.y = rand() * PI;
      add(root, box(s + 0.02, s + 0.02, 0.1), gold, b.position.x, b.position.y, b.position.z, false).rotation.y = b.rotation.y;
    }
    addCollider(gx, gz, 1.4);
  }

  // 6b) ❄️ Season Pass 大牌（Issue #34）：冰藍框 + 發光雪花；撳 E 開 Pass（main.js）
  {
    const B = SEASON_BOARD;
    const g = new THREE.Group();
    g.position.set(B.x, 0, B.z);
    root.add(g);
    const ice = M(0x81d4fa, { roughness: 0.3, metalness: 0.2 });
    for (const s of [-1, 1]) {
      add(g, rbox(0.5, 4.6, 0.5, 0.25), ice, s * 2.3, 2.3, 0);
      add(g, new THREE.OctahedronGeometry(0.42, 0), GLOW(0xe1f5fe, 1.6), s * 2.3, 4.9, 0, false);
    }
    add(g, rbox(5.0, 2.6, 0.3, 0.12), M(0x0d47a1), 0, 3.0, 0);
    const sign = makeSign([{ text: '❄️ SEASON PASS', size: 0.4 }, { text: '30 tiers of rewards!', size: 0.24 }, { text: 'Press E', size: 0.22 }], 4.6, 2.2, THEMES.ice);
    sign.position.set(0, 3.0, -0.17);
    sign.rotation.y = PI; // 向住 -z（中間條路）
    g.add(sign);
    add(g, rbox(5.4, 0.3, 1.4, 0.3), snow, 0, 0.15, 0, false);
    addCollider(B.x - 2.3, B.z, 0.4);
    addCollider(B.x + 2.3, B.z, 0.4);
  }

  // 7) 落雪（Hub 嗰份只係圓形範圍）
  const SN = 700;
  const sp = new Float32Array(SN * 3);
  const seeds = Array.from({ length: SN }, () => ({ x: Q.minX + 4 + rand() * (Q.maxX - Q.minX - 4), z: Q.minZ + rand() * (Q.maxZ - Q.minZ), y: rand() * 24, s: 0.5 + rand() * 0.9, p: rand() * 6 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  live.add(pts);
  let last = 0;
  return {
    update(dt, time) {
      if (time - last < 1 / 30) return;
      const step = Math.min(0.2, time - last);
      last = time;
      for (let i = 0; i < SN; i++) {
        const s = seeds[i];
        s.y -= step * 1.6 * s.s;
        if (s.y < 0) s.y += 24;
        sp[i * 3] = s.x + Math.sin(time * 0.7 * s.s + s.p) * 1.2;
        sp[i * 3 + 1] = s.y;
        sp[i * 3 + 2] = s.z + Math.cos(time * 0.5 * s.s + s.p) * 1.2;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
