// 🎄 CHRISTMAS SQUARE → 🏠 CHRISTMAS HALL（Issue #33，小朋友 2026-12-05；Issue #38 2026-12-09 變室內）
// 「the hub was like an O and on the event side will be bigger by a lot like O= … And then the Christmas tree and Santa will move too」
// → 12 月 Hub 東面圓牆開個大窿（XMAS_SQUARE.openZ0…openZ1），駁住一個 82 × 40 米嘅長方形廣場。
// Issue #38 小朋友：「MAKE THE CHRISTMAS PLACE MORE COOLER (MAKE IT A ROOM PERHAPS ? WITH TRAINS CYCLING AROUND)」
// → 變咗一個大室內 Christmas Hall：
//   - 牆起高到 HALL.wallH（木框白灰牆 + 拱形窗 + 窗台雪）、人字木屋頂 + 木桁架 + 花環燈串
//   - 屋頂有天窗（中間成段玻璃：聖誕樹上面，望到天同落雪）
//   - 西面（Hub 嗰邊）大門面 + 拱門 + 大牌；東面山牆圓窗
//   - 吊燈（蠟燭會閃）、吊燈籠、🔥 北牆壁爐（火會郁、襪、花環）+ 地氈 + 兩張梳化椅
//   - 🚂 兩架玩具火車（src/xmasToyTrain.js）：一架喺牆上木架（HALL.ledgeY）沿四幅牆兜圈、穿過入口上面；一架喺地上圍住聖誕樹兜（路軌矮，跨得過）
//   - 木地板（蓋喺 world.js 嘅雪地上面）
//   燈全部用 emissive（唔用 PointLight，手機慳電）；靜態嘢放 root → winterHub.js bakeStatic 焊埋。
//   牆、地板、行路範圍喺 src/world.js；呢個檔淨係裝飾（winterHub.js 叫）
// 聖誕樹（WINTER_TREE）、Santa（SANTA_REST）、🎰 Santa RNG（santaRng.js）、❄️ Season Pass 牌都喺呢度
// 🎅 Santa Parade 喺屋頂下面飛（PARADE_PATH.y 10.5 < 天花 HALL.wallH；半徑細咗唔會撞牆上火車架）
// 用法：buildXmasSquare({ root, live, bulbs, wires, swag, candyLamp }) → { update(dt, time) }

import * as THREE from 'three';
import { HUB, HUB_WALL_H, XMAS_SQUARE as Q, WINTER_TREE, SANTA_REST, SEASON_BOARD, SANTA_RNG, JOLLY_STATION } from './hubShape.js';
import { addCollider } from './world.js';
import { makeSign, THEMES } from './signs.js';
import { tiledBox } from './biomeArt.js';
import { M, GLOW, add, box, rbox, cyl, sphere, snowman, wreath, GOLD, seeded } from './winterModels.js';
import { roundedRect, circle, loopPath, addTrack, createSmoke, createToyTrain } from './xmasToyTrain.js';

const PI = Math.PI;
const TOP = HUB_WALL_H + 0.3;
const MID = (Q.openZ0 + Q.openZ1) / 2;
// 入口（圓牆個窿）喺 x ≈ 圓邊
const GATE_X = HUB.cx + Math.sqrt(HUB.r ** 2 - (Q.openZ0 - HUB.cz) ** 2);
// 🏠 Christmas Hall 尺寸（Issue #38）
export const HALL = {
  wallH: 17, // 牆頂（屋簷）；Parade 喺 y ≈ 10.5 飛
  ridge: 24.5, // 屋脊
  fx: 35.4, // 門面內面嘅 x（門面厚 FD，向 -x）
  ledgeY: 13.4, // 牆上火車木架面
  archSide: 11.6, // 拱門兩邊高
  archTop: 13.0, // 拱門頂
};
const FD = 0.9;
const CZ = (Q.minZ + Q.maxZ) / 2; // 屋脊喺呢條 z
const HALF = (Q.maxZ - Q.minZ) / 2;
const WN = Q.minZ + 0.6; // 北牆內面
const WS = Q.maxZ - 0.6; // 南牆內面
const WE = Q.maxX - 0.6; // 東牆內面
const TRUSS_X = [41, 50, 59, 81, 90, 99, 107]; // 木桁架（59–81 中間成段天窗：聖誕樹上面）
const FIRE = { x: WINTER_TREE.x, z: WN }; // 🔥 壁爐（北牆，對住聖誕樹）
const roofY = (z) => HALL.wallH + (HALL.ridge - HALL.wallH) * (1 - Math.abs(z - CZ) / HALF);

// ---------- 紋理（canvas，像素風）----------
function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
  t.repeat.set(rep, rep);
  return t;
}
const shade = (hex, k) => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return `#${c.getHexString()}`;
};
// 木框白灰牆（一格 = 4 米）：灰泥 + 深色木柱 + 斜撐
function timberTex(rep = 1) {
  return canvasTex(64, 64, (ctx) => {
    const r = seeded(11);
    ctx.fillStyle = '#efe4d0';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = shade(0xefe4d0, 0.93 + r() * 0.1);
      ctx.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 2, 2);
    }
    ctx.fillStyle = '#5b3a24';
    ctx.fillRect(0, 0, 5, 64); // 柱
    ctx.fillRect(0, 0, 64, 4); // 樑
    ctx.fillRect(0, 34, 64, 3);
    ctx.strokeStyle = '#5b3a24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, 34);
    ctx.lineTo(64, 4);
    ctx.stroke();
    ctx.fillStyle = '#7a5134';
    ctx.fillRect(1, 0, 1, 64);
    ctx.fillRect(0, 1, 64, 1);
  }, rep);
}
// 屋頂底木板（一格 = 3 米）
function plankTex() {
  return canvasTex(64, 64, (ctx) => {
    const r = seeded(21);
    const cols = [0x9a6a43, 0x8c5e3a, 0xa47450, 0x93633f];
    for (let i = 0; i < 8; i++) {
      const base = cols[i % cols.length];
      for (let y = 0; y < 64; y += 2) {
        ctx.fillStyle = shade(base, 0.94 + r() * 0.1);
        ctx.fillRect(i * 8, y, 8, 2);
      }
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(i * 8, 0, 1, 64);
      ctx.fillRect(i * 8 + 3, Math.floor(r() * 56), 2, 2); // 釘
    }
  });
}
// 木地板（一格 = 4 米）：暖色長木條錯開
function floorTex() {
  return canvasTex(128, 128, (ctx) => {
    const r = seeded(31);
    const cols = [0xb07a4a, 0xa26e42, 0xbb8655, 0x9c6a40, 0xa87650];
    for (let row = 0; row < 8; row++) {
      let x = -Math.floor(r() * 40);
      while (x < 128) {
        const w = 36 + Math.floor(r() * 30);
        const base = cols[Math.floor(r() * cols.length)];
        for (let xx = 0; xx < w; xx += 4) {
          ctx.fillStyle = shade(base, 0.95 + r() * 0.08);
          ctx.fillRect(x + xx, row * 16, 4, 16);
        }
        ctx.fillStyle = '#6b4528';
        ctx.fillRect(x, row * 16, 1, 16);
        x += w;
      }
      ctx.fillStyle = '#6b4528';
      ctx.fillRect(0, row * 16, 128, 1);
      ctx.fillStyle = 'rgba(255,240,210,0.18)';
      ctx.fillRect(0, row * 16 + 2, 128, 2);
    }
  });
}
// 紅磚（壁爐，一格 = 2 米）
function brickTex() {
  return canvasTex(64, 64, (ctx) => {
    const r = seeded(41);
    ctx.fillStyle = '#cfc3b4';
    ctx.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 8; row++)
      for (let col = -1; col < 4; col++) {
        ctx.fillStyle = shade(0xa8442f, 0.85 + r() * 0.3);
        ctx.fillRect(col * 16 + (row % 2 ? 8 : 0) + 1, row * 8 + 1, 14, 6);
      }
  });
}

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
  const sign = makeSign([{ text: '❄️ CHRISTMAS HALL ❄️', size: 0.42 }, { text: 'Santa • Christmas Tree • Santa RNG • Toy Trains', size: 0.2 }], 9, 2.2, THEMES.red);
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

  // 3) 沿牆：燈串 + 花環（北、東、南三幅牆內面，舊牆頂嗰度 = 而家牆中間一條燈線）
  const inset = 0.7;
  const runs = [
    [[GATE_X + 1, Q.minZ + inset], [Q.maxX - inset, Q.minZ + inset], PI],
    [[Q.maxX - inset, Q.minZ + inset], [Q.maxX - inset, Q.maxZ - inset], PI / 2],
    [[Q.maxX - inset, Q.maxZ - inset], [GATE_X + 1, Q.maxZ - inset], 0],
  ];
  for (const [[ax, az], [bx, bz], rot] of runs) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 3.4);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(ax + ((bx - ax) * i) / n, TOP - 0.1, az + ((bz - az) * i) / n);
      const q = new THREE.Vector3(ax + ((bx - ax) * (i + 1)) / n, TOP - 0.1, az + ((bz - az) * (i + 1)) / n);
      if (Math.abs(p.x - FIRE.x) < 3.2 && p.z < CZ) continue; // 🔥 壁爐
      const wire = [];
      swag(p, q, 0.55, 0.42, bulbs, wire);
      wires.push(wire);
      if (i % 4 === 2 && !(Math.abs(p.x - FIRE.x) < 4 && p.z < CZ)) wreath(root, p.x, 4.6, p.z, 0.75, rot);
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
  const corners = [[GATE_X + 5, Q.minZ + 3.5], [GATE_X + 5, Q.maxZ - 3.5]]; // 🚂 東面兩個角讓咗俾 Jolly Train 站（JOLLY_STATION）
  for (const [x, z] of corners) tree(x, z, 1.15);
  for (let x = GATE_X + 18; x < JOLLY_STATION.platformX - 6; x += 16) {
    if (Math.abs(x - SANTA_REST.x) < 7) continue;
    if (Math.abs(x - SANTA_RNG.x) > 6 && Math.abs(x - FIRE.x) > 6) tree(x, Q.minZ + 3.2, 0.9); // 🎰 Santa RNG、🔥 壁爐個位留空
    tree(x, Q.maxZ - 3.2, 0.9);
  }

  // 6) 雪人 + 禮物堆（室內：唔再有雪堆）
  snowman(root, GATE_X + 9, MID - 7, 1.0, -PI / 2, 0xc62828);
  addCollider(GATE_X + 9, MID - 7, 0.9);
  const giftCols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa];
  for (const [gx, gz] of [[WINTER_TREE.x + 10, Q.minZ + 7], [WINTER_TREE.x - 10, Q.maxZ - 7]]) {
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

  // ================= 🏠 7) CHRISTMAS HALL（Issue #38）=================
  const hall = buildHall(root, live, bulbs, wires, swag, rand);

  // ================= 🚂 8) 玩具火車（Issue #38）=================
  const trains = buildTrains(root, live, bulbs, wires, swag);

  // 9) 落雪：喺屋頂上面落（由天窗望到）；落到屋頂就返上去
  const SN = 520;
  const sp = new Float32Array(SN * 3);
  const seeds = Array.from({ length: SN }, () => {
    const x = Q.minX + 4 + rand() * (Q.maxX - Q.minX - 4);
    const z = Q.minZ + rand() * (Q.maxZ - Q.minZ);
    const floor = roofY(z) + 0.4;
    return { x, z, floor, y: floor + rand() * 16, s: 0.5 + rand() * 0.9, p: rand() * 6 };
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  live.add(pts);
  let last = 0;
  return {
    update(dt, time) {
      hall.update(dt, time);
      trains.update(dt, time);
      if (time - last < 1 / 30) return;
      const step = Math.min(0.2, time - last);
      last = time;
      for (let i = 0; i < SN; i++) {
        const s = seeds[i];
        s.y -= step * 1.6 * s.s;
        if (s.y < s.floor) s.y += 16;
        sp[i * 3] = s.x + Math.sin(time * 0.7 * s.s + s.p) * 1.2;
        sp[i * 3 + 1] = s.y;
        sp[i * 3 + 2] = s.z + Math.cos(time * 0.5 * s.s + s.p) * 1.2;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ======================== 🏠 Christmas Hall：牆、屋頂、窗、吊燈、壁爐 ========================
function buildHall(root, live, bulbs, wires, swag, rand) {
  const H = HALL;
  const TM = (map, roughness = 0.85) => new THREE.MeshStandardMaterial({ map, roughness }); // 有貼圖：唔經 M()（M 用 JSON 做 key）
  const timber = TM(timberTex());
  const timberF = TM(timberTex(0.25)); // 門面（ExtrudeGeometry 嘅 UV 係米）
  const planks = TM(plankTex(), 0.8);
  const beam = M(0x5d3b24, { roughness: 0.85 });
  const beamL = M(0x7a4f30, { roughness: 0.8 });
  const snow = M(0xf6faff, { roughness: 0.95 });
  const gold = M(GOLD, { metalness: 0.55, roughness: 0.35 });
  const red = M(0xc62828, { roughness: 0.5 });
  const green = M(0x1f6b3a, { roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const winGlass = M(0xd6ecff, { emissive: 0xa9d6ff, emissiveIntensity: 0.65, roughness: 0.15 });
  const flame = GLOW(0xffcf6a, 2.4); // 蠟燭火（update 閃）
  const iron = M(0x3a3a40, { metalness: 0.6, roughness: 0.45 });
  const ADD = (geo, mat, x, y, z) => add(root, geo, mat, x, y, z, false); // 室內：唔投影，地下先夠光

  // --- 木地板（蓋住雪地）---
  {
    const x0 = H.fx - 0.2;
    const w = WE - x0;
    const d = WS - WN;
    const fm = new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.6, metalness: 0.05 });
    const f = ADD(tiledBox(w, 0.04, d, 4), fm, x0 + w / 2, 0.02, (WN + WS) / 2);
    f.receiveShadow = true;
    // 牆腳踢腳板
    for (const z of [WN + 0.06, WS - 0.06]) ADD(box(w, 0.35, 0.12), beam, x0 + w / 2, 0.2, z);
  }

  // --- 牆（舊牆 7 米 → 起高到 wallH）：北、南、東；外面都係木框白灰 ---
  const upH = H.wallH - HUB_WALL_H;
  const upY = HUB_WALL_H + upH / 2;
  const wx0 = H.fx - FD;
  const wl = Q.maxX + 0.6 - wx0;
  ADD(tiledBox(wl, upH, 1.2, 4), timber, wx0 + wl / 2, upY, Q.minZ);
  ADD(tiledBox(wl, upH, 1.2, 4), timber, wx0 + wl / 2, upY, Q.maxZ);
  ADD(tiledBox(1.2, upH, Q.maxZ - Q.minZ, 4), timber, Q.maxX, upY, CZ);
  // 舊牆頂同新牆之間一條深色木樑 + 金邊（室內）
  for (const z of [WN + 0.08, WS - 0.08]) {
    ADD(box(wl - 1.2, 0.45, 0.25), beam, wx0 + wl / 2, HUB_WALL_H + 0.2, z);
    ADD(box(wl - 1.2, 0.08, 0.3), gold, wx0 + wl / 2, HUB_WALL_H + 0.46, z);
  }
  ADD(box(0.25, 0.45, Q.maxZ - Q.minZ - 1.2), beam, WE - 0.08, HUB_WALL_H + 0.2, CZ);
  ADD(box(0.3, 0.08, Q.maxZ - Q.minZ - 1.2), gold, WE - 0.08, HUB_WALL_H + 0.46, CZ);
  // 屋簷木條（外面）
  for (const z of [Q.minZ - 0.65, Q.maxZ + 0.65]) ADD(box(wl, 0.4, 0.15), beam, wx0 + wl / 2, H.wallH - 0.2, z);

  // --- 門面（西面，向 Hub）：一幅有拱門窿嘅山牆 ---
  {
    const s = new THREE.Shape();
    const z0 = Q.minZ - 0.6;
    const z1 = Q.maxZ + 0.6;
    s.moveTo(z0, HUB_WALL_H);
    s.lineTo(z0, H.wallH);
    s.lineTo(CZ, H.ridge);
    s.lineTo(z1, H.wallH);
    s.lineTo(z1, HUB_WALL_H);
    s.lineTo(Q.openZ1, HUB_WALL_H);
    s.lineTo(Q.openZ1, H.archSide);
    const a = (Q.openZ1 - Q.openZ0) / 2;
    for (let i = 1; i < 24; i++) {
      const t = PI * (i / 24);
      s.lineTo(CZ + Math.cos(t) * a, H.archSide + Math.sin(t) * (H.archTop - H.archSide));
    }
    s.lineTo(Q.openZ0, H.archSide);
    s.lineTo(Q.openZ0, HUB_WALL_H);
    s.lineTo(z0, HUB_WALL_H);
    const g = new THREE.ExtrudeGeometry(s, { depth: FD, bevelEnabled: false });
    const m = ADD(g, timberF, H.fx, 0, 0);
    m.rotation.y = -PI / 2;
    // 東面山牆（三角）
    const t = new THREE.Shape();
    t.moveTo(Q.minZ - 0.6, H.wallH);
    t.lineTo(CZ, H.ridge);
    t.lineTo(Q.maxZ + 0.6, H.wallH);
    t.lineTo(Q.minZ - 0.6, H.wallH);
    const e = ADD(new THREE.ExtrudeGeometry(t, { depth: 1.2, bevelEnabled: false }), timberF, Q.maxX + 0.6, 0, 0);
    e.rotation.y = -PI / 2;
    // 拱門邊：金邊 + 紅邊 + 燈泡（兩面）
    const arcPts = [];
    for (let i = 0; i <= 32; i++) {
      const tt = PI * (i / 32);
      arcPts.push([CZ + Math.cos(tt) * a, H.archSide + Math.sin(tt) * (H.archTop - H.archSide)]);
    }
    const trimAt = (x, mat, w, off) => {
      for (let i = 0; i < arcPts.length - 1; i++) {
        const [z1a, y1] = arcPts[i];
        const [z2a, y2] = arcPts[i + 1];
        const len = Math.hypot(z2a - z1a, y2 - y1);
        const b = ADD(box(0.3, w, len + 0.05), mat, x, (y1 + y2) / 2 + off, (z1a + z2a) / 2);
        b.rotation.x = Math.atan2(-(y2 - y1), z2a - z1a);
      }
    };
    for (const x of [H.fx - FD - 0.12, H.fx + 0.12]) {
      trimAt(x, red, 0.5, 0.2);
      trimAt(x, gold, 0.14, 0.5);
      for (let i = 1; i < arcPts.length - 1; i += 1) {
        const [zz, yy] = arcPts[i];
        bulbs.push(new THREE.Vector3(x + (x < H.fx ? -0.15 : 0.15), yy + 0.05, zz));
      }
      // 拱門兩邊直身
      for (const zz of [Q.openZ0 + 0.15, Q.openZ1 - 0.15]) {
        ADD(box(0.3, H.archSide - HUB_WALL_H, 0.5), red, x, (H.archSide + HUB_WALL_H) / 2, zz);
        for (let y = HUB_WALL_H + 0.6; y < H.archSide; y += 0.8) bulbs.push(new THREE.Vector3(x + (x < H.fx ? -0.15 : 0.15), y, zz));
      }
    }
    // 屋簷燈（門面兩條斜邊，外面）
    const ex = H.fx - FD - 0.2;
    for (const [za, zb] of [[Q.minZ - 0.6, CZ], [Q.maxZ + 0.6, CZ]]) {
      const n = 30;
      for (let i = 0; i <= n; i++) {
        const zz = za + ((zb - za) * i) / n;
        bulbs.push(new THREE.Vector3(ex, roofY(Math.min(Q.maxZ, Math.max(Q.minZ, zz))) + 0.25, zz));
      }
    }
    // 門面大牌 + 大花環 + 兩邊細花環
    const big = makeSign([{ text: '🎄 CHRISTMAS HALL 🎄', size: 0.46 }, { text: 'Toy trains • Santa • the big tree', size: 0.22 }], 13, 2.6, THEMES.red);
    big.position.set(H.fx - FD - 0.08, 15.0, CZ);
    big.rotation.y = -PI / 2;
    root.add(big);
    ADD(box(0.06, 2.9, 13.4), gold, H.fx - FD - 0.03, 15.0, CZ); // 金框（喺牌後面）
    wreath(root, H.fx - FD - 0.15, 19.8, CZ, 1.5, PI / 2);
    for (const zz of [Q.minZ + 2.2, Q.maxZ - 2.2]) wreath(root, H.fx - FD - 0.15, 12, zz, 0.8, PI / 2);
    // 室內：門面上面掛「MERRY CHRISTMAS」
    const merry = makeSign([{ text: '✨ MERRY CHRISTMAS! ✨', size: 0.5 }], 11, 1.8, THEMES.green);
    merry.position.set(H.fx + 0.08, 16.4, CZ);
    merry.rotation.y = PI / 2;
    root.add(merry);
    // 東面山牆：圓窗（發光）
    const rw = ADD(new THREE.CylinderGeometry(2.2, 2.2, 1.4, 28), beam, WE, 20.2, CZ);
    rw.rotation.z = PI / 2;
    const rg = ADD(new THREE.CylinderGeometry(1.9, 1.9, 1.5, 28), winGlass, WE, 20.2, CZ);
    rg.rotation.z = PI / 2;
    for (let k = 0; k < 4; k++) {
      const sp = ADD(box(1.6, 0.14, 3.8), beam, WE - 0.05, 20.2, CZ);
      sp.rotation.x = (k * PI) / 4;
    }
  }

  // --- 屋頂：人字木頂 + 天窗 ---
  const rise = H.ridge - H.wallH;
  const L = Math.hypot(HALF, rise);
  const ang = Math.atan2(rise, HALF);
  const OH = 1.3; // 出簷
  const RX0 = H.fx - FD - 0.6;
  const RX1 = Q.maxX + 1.2;
  const edges = [RX0, ...TRUSS_X, RX1];
  // 邊幾格有天窗：[d0, d1]（由屋脊量落去嘅距離）
  const skyOf = (xa) => (xa === 59 ? [1.2, 18.6] : xa === 41 || xa === 90 ? [4.5, 14] : null);
  for (const sd of [-1, 1]) {
    const side = new THREE.Group();
    side.position.set(0, H.ridge, CZ);
    side.rotation.x = sd * ang;
    root.add(side);
    const P = (geo, mat, x, y, d) => add(side, geo, mat, x, y, sd * d, false);
    for (let i = 0; i < edges.length - 1; i++) {
      const xa = edges[i];
      const xb = edges[i + 1];
      const w = xb - xa;
      const xc = (xa + xb) / 2;
      const sky = skyOf(xa);
      const solid = sky ? [[0, sky[0]], [sky[1], L + OH]] : [[0, L + OH]];
      for (const [d0, d1] of solid) {
        const len = d1 - d0;
        P(tiledBox(w + 0.02, 0.3, len, 3), planks, xc, -0.15, (d0 + d1) / 2);
        P(box(w + 0.02, 0.25, len), snow, xc, 0.12, (d0 + d1) / 2); // 外面厚雪
      }
      if (sky) {
        const [d0, d1] = sky;
        const len = d1 - d0;
        P(box(w - 0.1, 0.06, len), glass, xc, -0.1, (d0 + d1) / 2);
        // 玻璃框（木）+ 框邊雪
        const nx = Math.max(2, Math.round(w / 2.6));
        for (let k = 0; k <= nx; k++) {
          const x = xa + (w * k) / nx;
          P(box(0.22, 0.32, len), beamL, x, -0.12, (d0 + d1) / 2);
          P(box(0.24, 0.1, len), snow, x, 0.08, (d0 + d1) / 2);
        }
        const nd = Math.max(2, Math.round(len / 3));
        for (let k = 0; k <= nd; k++) {
          const d = d0 + (len * k) / nd;
          P(box(w, 0.3, 0.22), beamL, xc, -0.12, d);
          P(box(w, 0.1, 0.26), snow, xc, 0.08, d);
        }
      }
    }
    // 椽（每條桁架 + 中間）
    for (const x of TRUSS_X) P(box(0.5, 0.55, L), beam, x, -0.55, L / 2);
    // 冰條（外面屋簷，尖向落）
    const de = L + OH - 0.15;
    const ey = H.ridge - de * Math.sin(ang);
    const ez = CZ + sd * de * Math.cos(ang);
    for (let x = RX0 + 0.4; x < RX1; x += 0.85) {
      const h = 0.4 + rand() * 0.9;
      ADD(new THREE.ConeGeometry(0.1, h, 5), M(0xe1f5fe, { roughness: 0.2, metalness: 0.1 }), x, ey - 0.25 - h / 2, ez).rotation.x = PI;
    }
  }
  // 屋脊樑 + 屋脊雪
  ADD(box(RX1 - RX0, 0.6, 0.6), beam, (RX0 + RX1) / 2, H.ridge - 0.55, CZ);
  ADD(rbox(RX1 - RX0, 0.4, 1.1, 0.4), snow, (RX0 + RX1) / 2, H.ridge + 0.25, CZ);

  // --- 桁架：橫樑 + 中柱 + 斜撐 + 牆柱；橫樑掛花環 + 燈 ---
  const tieY = H.wallH - 0.35;
  for (const x of TRUSS_X) {
    ADD(box(0.5, 0.6, Q.maxZ - Q.minZ - 1.2), beam, x, tieY, CZ);
    ADD(box(0.55, 0.12, Q.maxZ - Q.minZ - 1.2), gold, x, tieY - 0.34, CZ);
    ADD(box(0.45, H.ridge - tieY - 0.5, 0.45), beam, x, (H.ridge + tieY) / 2 - 0.2, CZ);
    for (const sd of [-1, 1]) {
      // 斜撐：中柱腳 → 椽中間
      const a0 = new THREE.Vector3(x, tieY + 0.3, CZ);
      const zm = CZ + sd * HALF * 0.5;
      const a1 = new THREE.Vector3(x, roofY(zm) - 0.8, zm);
      const len = a0.distanceTo(a1);
      const st = ADD(box(0.32, 0.32, len), beam, x, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2);
      st.lookAt(a1);
      // 牆柱 + 托架（牆上）
      const wz = sd < 0 ? WN + 0.2 : WS - 0.2;
      ADD(box(0.5, H.wallH - HUB_WALL_H - 0.6, 0.4), beam, x, (H.wallH + HUB_WALL_H) / 2 - 0.3, wz);
      const br = ADD(box(0.35, 0.35, 2.4), beam, x, tieY - 0.95, wz - sd * 0.8);
      br.rotation.x = sd * 0.75;
      // 花環（樹葉管）+ 燈泡：沿橫樑垂低
      const p = new THREE.Vector3(x, tieY - 0.4, sd < 0 ? WN + 0.5 : CZ);
      const q = new THREE.Vector3(x, tieY - 0.4, sd < 0 ? CZ : WS - 0.5);
      for (let k = 0; k < 2; k++) {
        const pa = p.clone().lerp(q, k / 2);
        const pb = p.clone().lerp(q, (k + 1) / 2);
        const wire = [];
        swag(pa, pb, 1.1, 0.8, bulbs, wire);
        const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 24, 0.2, 6, false);
        ADD(tube, green, 0, 0, 0);
        ADD(sphere(0.32, 8, 6), red, pa.x, pa.y - 0.05, pa.z); // 紅蝴蝶結（花環接口）
      }
    }
  }
  // 燈串：屋脊 → 屋簷（每格中間），好似帳篷
  for (let i = 0; i < edges.length - 1; i++) {
    const xc = (Math.max(edges[i], H.fx) + Math.min(edges[i + 1], WE)) / 2;
    for (const sd of [-1, 1]) {
      const wire = [];
      swag(new THREE.Vector3(xc, H.ridge - 1.1, CZ), new THREE.Vector3(xc, H.wallH - 0.6, CZ + sd * (HALF - 0.9)), 0.8, 1.1, bulbs, wire);
      wires.push(wire);
    }
  }

  // --- 窗：北、南牆（兩面都見到）+ 東牆 ---
  const winAt = (x, z, rotY) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
    const W = 2.4;
    const y0 = 8.4;
    const hR = 3.0; // 直身部分
    const A = (geo, mat, xx, yy, zz) => add(g, geo, mat, xx, yy, zz, false);
    // 玻璃比牆（1.2）厚少少 → 兩面都見到
    A(box(W, hR, 1.26), winGlass, 0, y0 + hR / 2, 0);
    const top = A(new THREE.CylinderGeometry(W / 2, W / 2, 1.26, 16, 1, false, PI / 2, PI), winGlass, 0, y0 + hR, 0);
    top.rotation.x = PI / 2;
    // 框
    for (const s of [-1, 1]) A(box(0.25, hR, 1.5), beam, s * (W / 2 + 0.12), y0 + hR / 2, 0);
    const arch = A(new THREE.TorusGeometry(W / 2 + 0.12, 0.14, 6, 16, PI), beam, 0, y0 + hR, 0);
    arch.scale.z = 5;
    A(box(0.12, hR + W / 2, 1.34), beam, 0, y0 + (hR + W / 2) / 2, 0); // 中間直條
    A(box(W, 0.12, 1.34), beam, 0, y0 + hR * 0.55, 0);
    // 窗台（兩面）+ 窗台雪
    A(box(W + 0.6, 0.18, 1.9), beamL, 0, y0 - 0.05, 0);
    A(rbox(W + 0.5, 0.26, 0.55, 0.4), snow, 0, y0 + 0.12, -0.7); // 外面
    A(rbox(W + 0.3, 0.16, 0.4, 0.4), snow, 0, y0 + 0.1, 0.72); // 入面（窗邊積雪）
    A(box(W, 0.35, 0.05), snow, 0, y0 + 0.3, 0.65); // 玻璃底霜
    // 窗簾（紅）
    for (const s of [-1, 1]) A(box(0.5, hR + 0.6, 0.12), red, s * (W / 2 + 0.45), y0 + hR / 2 + 0.2, 0.8);
  };
  const winXs = [45.5, 54.5, 63.5, 76.5, 85.5, 94.5, 103];
  for (const x of winXs) {
    winAt(x, Q.minZ, 0); // 北牆（group +z = 室內）
    winAt(x, Q.maxZ, PI); // 南牆
  }
  winAt(70, Q.maxZ, PI);
  for (const z of [12, 36]) winAt(Q.maxX, z, -PI / 2);

  // --- 吊燈（蠟燭）：避開 Parade 飛嘅圈（PARADE_PATH）---
  const chand = (x, z, r, drop) => {
    const yc = tieY - 0.3 - drop;
    ADD(box(0.06, drop, 0.06), iron, x, yc + drop / 2, z);
    const ring = ADD(new THREE.TorusGeometry(r, 0.09, 6, 24), gold, x, yc, z);
    ring.rotation.x = PI / 2;
    const ring2 = ADD(new THREE.TorusGeometry(r * 0.55, 0.07, 6, 18), gold, x, yc - 0.55, z);
    ring2.rotation.x = PI / 2;
    for (const k of [0, 1, 2, 3]) {
      const a = (k / 4) * PI * 2;
      const p0 = new THREE.Vector3(x + Math.cos(a) * r, yc, z + Math.sin(a) * r);
      const p1 = new THREE.Vector3(x, yc + 1.3, z);
      const c = ADD(box(0.05, 0.05, p0.distanceTo(p1)), iron, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
      c.lookAt(p1);
    }
    ADD(sphere(0.25, 10, 8), gold, x, yc - 0.6, z);
    const n = Math.round(r * 6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2;
      const cx = x + Math.cos(a) * r;
      const cz = z + Math.sin(a) * r;
      ADD(cyl(0.07, 0.07, 0.4, 6), M(0xfff8e1), cx, yc + 0.25, cz);
      ADD(new THREE.ConeGeometry(0.07, 0.2, 6), flame, cx, yc + 0.55, cz);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      ADD(new THREE.ConeGeometry(0.06, 0.16, 6), flame, x + Math.cos(a) * r * 0.55, yc - 0.32, z + Math.sin(a) * r * 0.55);
    }
    // 吊落嚟嘅水晶 / 紅波
    for (let k = 0; k < n; k += 2) {
      const a = (k / n) * PI * 2 + 0.2;
      ADD(sphere(0.11, 6, 5), GLOW(0xff1744, 0.7), x + Math.cos(a) * r, yc - 0.3, z + Math.sin(a) * r);
    }
  };
  chand(50, CZ, 1.6, 2.6);
  chand(90, CZ, 1.6, 2.6);
  // 吊燈籠（細）
  const lantern = (x, z, drop) => {
    const y = tieY - 0.3 - drop;
    ADD(box(0.05, drop, 0.05), iron, x, y + drop / 2, z);
    ADD(box(0.7, 0.12, 0.7), iron, x, y + 0.05, z);
    ADD(box(0.5, 0.75, 0.5), GLOW(0xffc46b, 1.8), x, y - 0.4, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ADD(box(0.07, 0.85, 0.07), iron, x + sx * 0.27, y - 0.4, z + sz * 0.27);
    ADD(box(0.65, 0.1, 0.65), iron, x, y - 0.83, z);
    ADD(new THREE.ConeGeometry(0.48, 0.35, 4), red, x, y + 0.28, z).rotation.y = PI / 4;
  };
  for (const x of [41, 99, 107]) for (const z of [12, 36]) lantern(x, z, 2.0);
  lantern(50, 12, 2.0);
  lantern(50, 36, 2.0);
  lantern(90, 12, 2.0);
  lantern(90, 36, 2.0);

  // --- 🔥 壁爐（北牆，對住聖誕樹）---
  const fireFx = buildFireplace(root, live, bulbs, wires, swag, { beam, gold, red, snow });

  // 動畫：蠟燭閃 + 爐火
  return {
    update(dt, time) {
      flame.emissiveIntensity = 2.1 + Math.sin(time * 13) * 0.25 + Math.sin(time * 7.3) * 0.2;
      fireFx(dt, time);
    },
  };
}

// ======================== 🔥 壁爐 ========================
function buildFireplace(root, live, bulbs, wires, swag, { beam, gold, red, snow }) {
  const x = FIRE.x;
  const z0 = FIRE.z;
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.9 });
  const stone = M(0x8f8578, { roughness: 0.9 });
  const soot = M(0x1b1514, { roughness: 1 });
  const ADD = (geo, mat, xx, y, z) => add(root, geo, mat, xx, y, z, false);
  const W = 5.6;
  const D = 1.6;
  const zc = z0 + D / 2;
  // 爐身：兩邊 + 頂（中間係爐口）
  for (const s of [-1, 1]) ADD(tiledBox(1.2, 3.2, D, 2), brick, x + s * (W / 2 - 0.6), 1.6, zc);
  ADD(tiledBox(W, 1.0, D, 2), brick, x, 3.7, zc);
  ADD(box(W - 2.4, 3.0, 0.2), soot, x, 1.5, z0 + 0.15); // 爐入面黑
  ADD(box(W - 2.4, 0.2, D - 0.2), soot, x, 3.1, zc); // 爐口頂
  // 爐台（地上石）+ 壁爐架（木）+ 金邊
  ADD(box(W + 1.6, 0.25, D + 1.4), stone, x, 0.12, z0 + (D + 1.4) / 2);
  ADD(box(W + 0.8, 0.3, D + 0.5), beam, x, 4.35, z0 + (D + 0.5) / 2);
  ADD(box(W + 0.85, 0.08, D + 0.55), gold, x, 4.2, z0 + (D + 0.5) / 2);
  // 煙囱（一路去到屋頂）
  ADD(tiledBox(W - 1.2, HALL.wallH - 4.5, 0.5, 2), brick, x, 4.5 + (HALL.wallH - 4.5) / 2, z0 + 0.25);
  // 柴 + 炭
  for (const [dx, dz, r] of [[-0.5, 0.5, 0.3], [0.5, 0.5, -0.3], [0, 0.75, 0]]) {
    const l = ADD(cyl(0.15, 0.15, 1.6, 7), M(0x5d3a1f), x + dx * 0.3, 0.42 + (dz > 0.6 ? 0.22 : 0), z0 + dz + 0.1);
    l.rotation.z = PI / 2;
    l.rotation.y = r;
  }
  ADD(box(2.6, 0.12, 0.9), GLOW(0xff6d00, 2.2), x, 0.3, z0 + 0.65);
  // 襪（5 隻，掛喺壁爐架前面）
  const cols = [0xc62828, 0x1e7a3a, 0xc62828, 0x1565c0, 0xc62828];
  cols.forEach((c, i) => {
    const sx = x - 2.2 + i * 1.1;
    const sz = z0 + D + 0.3;
    ADD(box(0.42, 0.75, 0.18), M(c, { roughness: 0.8 }), sx, 3.75, sz);
    ADD(box(0.55, 0.25, 0.18), M(c, { roughness: 0.8 }), sx + 0.1, 3.38, sz);
    ADD(box(0.5, 0.22, 0.22), M(0xfafafa, { roughness: 0.9 }), sx, 4.05, sz);
    ADD(box(0.05, 0.12, 0.05), gold, sx, 4.18, sz);
  });
  // 壁爐架上：花環 + 燈 + 兩支蠟燭 + 金星
  const wire = [];
  swag(new THREE.Vector3(x - W / 2 - 0.3, 4.55, z0 + D + 0.4), new THREE.Vector3(x + W / 2 + 0.3, 4.55, z0 + D + 0.4), 0.5, 0.4, bulbs, wire);
  ADD(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 24, 0.18, 6, false), M(0x1f6b3a, { roughness: 0.85 }), 0, 0, 0);
  for (const s of [-1, 1]) {
    ADD(cyl(0.12, 0.12, 0.6, 8), M(0xfff8e1), x + s * 2.4, 4.8, z0 + 1.0);
    ADD(new THREE.ConeGeometry(0.1, 0.25, 6), GLOW(0xffcf6a, 2.4), x + s * 2.4, 5.25, z0 + 1.0);
  }
  wreath(root, x, 7.6, z0 + 0.55, 1.2, PI);
  // 地氈（圓，紅 + 金邊）+ 兩張梳化椅
  const rug = ADD(new THREE.CylinderGeometry(3.0, 3.0, 0.04, 32), M(0x9e1b1b, { roughness: 0.95 }), x, 0.05, z0 + 5.4);
  rug.receiveShadow = true;
  ADD(new THREE.TorusGeometry(2.8, 0.06, 4, 40), gold, x, 0.08, z0 + 5.4).rotation.x = PI / 2;
  ADD(new THREE.TorusGeometry(2.2, 0.04, 4, 40), M(0x1e7a3a), x, 0.08, z0 + 5.4).rotation.x = PI / 2;
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(x + s * 3.6, 0, z0 + 5.6);
    g.rotation.y = s * 0.64; // 面向壁爐（-z）
    root.add(g);
    const fab = M(0x2e7d32, { roughness: 0.9 });
    add(g, rbox(1.5, 0.55, 1.3, 0.2), fab, 0, 0.45, 0);
    add(g, rbox(1.5, 1.2, 0.35, 0.2), fab, 0, 1.0, 0.5);
    for (const t of [-1, 1]) add(g, rbox(0.3, 0.8, 1.3, 0.3), fab, t * 0.75, 0.65, 0);
    add(g, rbox(0.6, 0.45, 0.2, 0.4), M(0xc62828, { roughness: 0.9 }), 0, 1.05, 0.25); // 咕𠱸
    for (const [a, b] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) add(g, box(0.12, 0.2, 0.12), beam, a, 0.1, b, false);
    addCollider(x + s * 3.6, z0 + 5.6, 0.85);
  }
  addCollider(x - 1.6, z0 + 1.0, 1.4);
  addCollider(x + 1.6, z0 + 1.0, 1.4);

  // 火（會郁）：外橙 + 內黃，兩個 mesh
  const outer = [];
  const inner = [];
  const m4 = new THREE.Matrix4();
  for (let k = 0; k < 5; k++) {
    const dx = (k - 2) * 0.38;
    const h = 1.1 - Math.abs(k - 2) * 0.2;
    outer.push(new THREE.ConeGeometry(0.28, h, 6).applyMatrix4(m4.makeTranslation(dx, h / 2, 0)));
    inner.push(new THREE.ConeGeometry(0.15, h * 0.6, 6).applyMatrix4(m4.makeTranslation(dx, (h * 0.6) / 2, 0.08)));
  }
  const fo = new THREE.Mesh(mergeG(outer), new THREE.MeshStandardMaterial({ color: 0xff6d00, emissive: 0xff5a00, emissiveIntensity: 2.4, transparent: true, opacity: 0.9, depthWrite: false }));
  const fi = new THREE.Mesh(mergeG(inner), new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffd54f, emissiveIntensity: 2.8 }));
  for (const f of [fo, fi]) {
    f.position.set(x, 0.45, z0 + 0.6);
    live.add(f);
  }
  return (dt, time) => {
    fo.scale.set(1 + Math.sin(time * 9) * 0.05, 0.85 + Math.sin(time * 11.3) * 0.12 + Math.sin(time * 5.1) * 0.06, 1);
    fi.scale.set(1, 0.9 + Math.sin(time * 13.7 + 1) * 0.15, 1);
    fo.material.emissiveIntensity = 2.2 + Math.sin(time * 15) * 0.3;
  };
}
function mergeG(list) {
  const pos = [];
  const nor = [];
  for (const g of list) {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...n.attributes.position.array);
    nor.push(...n.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

// ======================== 🚂 玩具火車（Issue #38）========================
function buildTrains(root, live, bulbs, wires, swag) {
  const H = HALL;
  const wood = M(0x6b4528, { roughness: 0.85 });
  const woodL = M(0x8a5a36, { roughness: 0.8 });
  const gold = M(GOLD, { metalness: 0.55, roughness: 0.35 });
  const rail = M(0xb0bec5, { metalness: 0.8, roughness: 0.3 });
  const tie = M(0x5d3a1f, { roughness: 0.9 });
  const ADD = (geo, mat, x, y, z) => add(root, geo, mat, x, y, z, false);

  // --- 牆上木架（一圈，四幅牆）---
  const DEP = 2.2; // 架闊
  const y = H.ledgeY;
  const sx0 = H.fx;
  const sx1 = WE;
  ADD(box(sx1 - sx0, 0.35, DEP), wood, (sx0 + sx1) / 2, y - 0.175, WN + DEP / 2);
  ADD(box(sx1 - sx0, 0.35, DEP), wood, (sx0 + sx1) / 2, y - 0.175, WS - DEP / 2);
  ADD(box(DEP, 0.35, WS - WN - 2 * DEP), wood, sx0 + DEP / 2, y - 0.175, CZ);
  ADD(box(DEP, 0.35, WS - WN - 2 * DEP), wood, sx1 - DEP / 2, y - 0.175, CZ);
  // 架邊：紅 + 金邊（前面）
  const edge = [
    [(sx0 + DEP + sx1 - DEP) / 2, WN + DEP, sx1 - sx0 - 2 * DEP, 'x'],
    [(sx0 + DEP + sx1 - DEP) / 2, WS - DEP, sx1 - sx0 - 2 * DEP, 'x'],
    [sx0 + DEP, CZ, WS - WN - 2 * DEP, 'z'],
    [sx1 - DEP, CZ, WS - WN - 2 * DEP, 'z'],
  ];
  for (const [ex, ez, len, ax] of edge) {
    ADD(ax === 'x' ? box(len + 0.3, 0.45, 0.16) : box(0.16, 0.45, len + 0.3), M(0xc62828, { roughness: 0.5 }), ex, y - 0.2, ez);
    ADD(ax === 'x' ? box(len + 0.3, 0.07, 0.2) : box(0.2, 0.07, len + 0.3), gold, ex, y + 0.04, ez);
  }
  // 托架：沿牆每 4 米一個
  const bracket = (bx, bz, nx, nz) => {
    const g = new THREE.Group();
    g.position.set(bx, y - 0.35, bz);
    g.rotation.y = Math.atan2(nx, nz);
    root.add(g);
    add(g, box(0.25, 1.3, 0.3), wood, 0, -0.65, 0.15, false);
    const d = add(g, box(0.22, 0.22, 2.0), woodL, 0, -0.6, 0.85, false);
    d.rotation.x = -0.62;
    add(g, sphere(0.12, 6, 5), gold, 0, -1.35, 0.2, false);
  };
  for (let x = sx0 + 3; x < sx1 - 1; x += 4) {
    bracket(x, WN, 0, 1);
    bracket(x, WS, 0, -1);
  }
  for (let z = WN + 4; z < WS - 2; z += 4) {
    if (z > Q.openZ0 - 1 && z < Q.openZ1 + 1) continue; // 拱門頂：唔使托架
    bracket(sx0, z, 1, 0);
    bracket(sx1, z, -1, 0);
  }
  // 架邊燈串（垂少少）
  const fr = [
    [sx0 + DEP, WN + DEP, sx1 - DEP, WN + DEP],
    [sx1 - DEP, WN + DEP, sx1 - DEP, WS - DEP],
    [sx1 - DEP, WS - DEP, sx0 + DEP, WS - DEP],
    [sx0 + DEP, WS - DEP, sx0 + DEP, WN + DEP],
  ];
  for (const [ax, az, bx, bz] of fr) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 3);
    for (let i = 0; i < n; i++) {
      const wire = [];
      swag(new THREE.Vector3(ax + ((bx - ax) * i) / n, y - 0.45, az + ((bz - az) * i) / n), new THREE.Vector3(ax + ((bx - ax) * (i + 1)) / n, y - 0.45, az + ((bz - az) * (i + 1)) / n), 0.45, 0.9, bulbs, wire);
      wires.push(wire);
    }
  }
  // 路軌（架中間）
  const inset = DEP / 2 + 0.1;
  const high = loopPath(roundedRect(sx0 + inset, sx1 - inset, WN + inset, WS - inset, 2.6));
  addTrack(root, high, { y, gauge: 0.85, tieW: 1.35, tieStep: 0.55, tieMat: tie, railMat: rail });
  // 煙囱有條隧道（火車穿過煙囱前面）：金拱門
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(FIRE.x + s * 2.35, y, WN + inset);
    root.add(g);
    add(g, box(0.4, 2.4, 0.4), M(0x9e3b2a), 0, 1.2, -1.0, false);
    add(g, box(0.4, 2.4, 0.4), M(0x9e3b2a), 0, 1.2, 1.0, false);
    add(g, box(0.5, 0.4, 2.4), M(0x9e3b2a), 0, 2.5, 0, false);
    add(g, box(0.55, 0.1, 2.5), gold, 0, 2.75, 0, false);
    add(g, box(0.5, 0.12, 2.5), M(0xf6faff), 0, 2.86, 0, false);
  }

  // --- 地上：圍住聖誕樹（矮路軌，跨得過；冇 collider）---
  const TR = WINTER_TREE.plazaR + 3.5;
  const low = loopPath(circle(WINTER_TREE.x, WINTER_TREE.z, TR));
  addTrack(root, low, { y: 0.03, gauge: 0.5, tieW: 0.85, tieStep: 0.42, tieMat: tie, railMat: rail });
  // 細車站牌 + 兩邊燈（路軌外面，唔擋路）
  {
    const sg = makeSign([{ text: '🚂 NORTH POLE EXPRESS', size: 0.34 }, { text: 'All aboard! Step over the tracks', size: 0.2 }], 4.2, 1.2, THEMES.green);
    const a = -PI / 2 + 0.55; // 樹北邊少少偏東
    const r = TR + 1.6;
    const g = new THREE.Group();
    g.position.set(WINTER_TREE.x + Math.cos(a) * r, 0, WINTER_TREE.z + Math.sin(a) * r);
    g.lookAt(WINTER_TREE.x, 0, WINTER_TREE.z);
    root.add(g);
    for (const s of [-1, 1]) add(g, box(0.15, 2.4, 0.15), wood, s * 1.9, 1.2, 0, false);
    sg.position.set(0, 2.1, 0.09);
    g.add(sg);
    addCollider(g.position.x, g.position.z, 0.3);
  }

  const smoke = createSmoke(live, 80);
  const trains = [
    createToyTrain(live, high, {
      y: y + 0.15, scale: 0.95, speed: 4.2, smoke, start: 30,
      colors: { boiler: 0xc62828, cab: 0x1b6e3a, roof: 0x14532d, wheel: 0xc62828, wagon: [0x1b6e3a, 0xb71c1c, 0x1565c0], caboose: 0xb71c1c },
      cars: ['coach', 'gifts', 'candy', 'coach', 'gifts', 'caboose'],
    }),
    createToyTrain(live, low, {
      y: 0.18, scale: 0.62, speed: 2.2, smoke,
      colors: { boiler: 0x1565c0, cab: 0xc62828, roof: 0x8e1b1b, wheel: 0xffc107, wagon: [0x2e7d32, 0x6a1b9a, 0xef6c00], caboose: 0xc62828 },
      cars: ['gifts', 'candy', 'coach', 'gifts', 'caboose'],
    }),
  ];
  return {
    update(dt, time) {
      const d = Math.min(dt, 0.1);
      for (const t of trains) t.update(d, time);
      smoke.update(d);
    },
  };
}
