// 🏪 Dragon Plaza 4 個攤位 + 4 個店主（Issue #41，2027-01-02 小朋友：「there are shops in the dragon plaza」）
// 全部原創：紅漆金邊攤位、翡翠翹角頂、掛牌、兩盞燈籠、每間自己嘅貨品（籠仔／藥水樽／木箱／許願燈）
// - 唔郁嘅嘢 → 叫嘅人個 hubKit（同 Dragon Plaza 一樣焊做一舊）
// - 會郁嘅（店主、浮住嘅許願燈、藥水泡泡）→ live group（離遠唔郁）
// buildStall(kit, live, spot, theme) → { anim(t) }；buildKeeper(kind) → { group, animate(t, { near, lookYaw }) }

import * as THREE from 'three';
import { look, PAT } from './hubKit.js';

const PI = Math.PI;
const TAU = PI * 2;
const SQ = Math.SQRT2;
const C = {
  red: look(0xc41e1e, { r: 0.5 }),
  redDark: look(0x7f1010, { r: 0.7 }),
  gold: look(0xffc23d, { r: 0.3, m: 0.7, e: 0x7a4a00, ei: 0.6 }),
  goldGlow: look(0xffe08a, { r: 0.3, m: 0.4, e: 0xffb300, ei: 1.5 }),
  jade: look(0x1b9e6e, { r: 0.45, m: 0.2 }),
  roof: look(0x17805a, { r: 0.5, m: 0.15, p: PAT.roof, s: 0.8 }),
  wood: look(0x7a4526, { r: 0.8, p: PAT.wood, s: 0.6 }),
  woodLight: look(0xb07a4a, { r: 0.8, p: PAT.wood, s: 0.6 }),
  lantern: look(0xff3b2f, { r: 0.6, e: 0xff2a10, ei: 0.9 }),
  cloth: look(0xfff3d6, { r: 0.9 }),
  iron: look(0x5b5f66, { r: 0.5, m: 0.6 }),
};

// ---------- 🖼️ 掛牌貼圖 ----------
function signTexture(title, sub, col) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 300;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 300);
  gr.addColorStop(0, '#c62828');
  gr.addColorStop(1, '#7f0000');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 300);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 10;
  g.strokeRect(12, 12, 1000, 276);
  g.lineWidth = 3;
  g.strokeRect(30, 30, 964, 240);
  g.fillStyle = col;
  g.fillRect(30, 218, 964, 52);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 112px Fredoka, "Arial Rounded MT Bold", "Segoe UI Emoji", "Noto Color Emoji", Arial, sans-serif';
  g.lineWidth = 16;
  g.strokeStyle = '#4a0000';
  g.strokeText(title, 512, 118);
  const tg = g.createLinearGradient(0, 60, 0, 170);
  tg.addColorStop(0, '#fff8e1');
  tg.addColorStop(0.5, '#ffe082');
  tg.addColorStop(1, '#ffb300');
  g.fillStyle = tg;
  g.fillText(title, 512, 118);
  g.font = '800 38px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
  g.fillStyle = '#fff';
  g.fillText(sub, 512, 245);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const STALL_THEMES = {
  pet: { title: '🐾 PET SHOP', sub: 'Nana Plum · new pets every 15 min', col: '#2e7d32', accent: 0x66bb6a },
  mutation: { title: '🧬 MUTATIONS', sub: 'Prof. Fizzwick · Shards & Packs', col: '#6a1b9a', accent: 0xb388ff },
  gear: { title: '⚙️ GEAR SHOP', sub: 'Tinker Tao · chests & boosts', col: '#e65100', accent: 0xffa726 },
  wishing: { title: '🌠 WISHING SHOP', sub: 'Lumi · wishes arrive next week', col: '#4527a0', accent: 0xd1b3ff },
};

// 攤位本地座標：x = 左右（闊 w），z = 前後（+z = 前面，客企嗰邊），前面向 spot.rotY
export function buildStall(kit, live, spot, kind) {
  const th = STALL_THEMES[kind];
  const cs = Math.cos(spot.rotY);
  const sn = Math.sin(spot.rotY);
  const P = (lx, lz) => [spot.x + lx * cs + lz * sn, spot.z - lx * sn + lz * cs];
  const ry = spot.rotY;
  const box = (w, h, d, lx, y, lz, L, rx = 0, rz = 0, dry = 0) => { const [x, z] = P(lx, lz); kit.box(w, h, d, x, y, z, ry + dry, L, rx, rz); };
  const cyl = (rt, rb, h, seg, lx, y, lz, L, rx = 0, rz = 0) => { const [x, z] = P(lx, lz); kit.cyl(rt, rb, h, seg, x, y, z, L, ry, rx, rz); };
  const sph = (r, lx, y, lz, L, sy = 1) => { const [x, z] = P(lx, lz); kit.sphere(r, x, y, z, L, 10, 8, sy); };
  const W = spot.w - 0.3;
  const D = spot.d - 0.3;
  const accent = look(th.accent, { r: 0.5, e: th.accent, ei: 0.35 });
  // 木地台
  box(W, 0.14, D, 0, 0.19, 0, C.wood);
  // 後牆：紅板 + 金框 + 窗花格
  box(W - 0.2, 2.5, 0.14, 0, 1.5, -D / 2 + 0.12, C.redDark);
  box(W - 0.1, 0.1, 0.18, 0, 2.75, -D / 2 + 0.12, C.gold);
  for (let i = -2; i <= 2; i++) box(0.05, 1.3, 0.05, i * 0.5, 1.75, -D / 2 + 0.2, C.gold);
  for (const y of [1.1, 1.75, 2.4]) box(2.2, 0.05, 0.05, 0, y, -D / 2 + 0.2, C.gold);
  // 4 條紅柱
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * (W / 2 - 0.12);
      const lz = sz * (D / 2 - 0.12);
      cyl(0.11, 0.11, 2.85, 10, lx, 1.68, lz, C.red);
      cyl(0.16, 0.16, 0.12, 10, lx, 0.3, lz, C.gold);
      cyl(0.15, 0.15, 0.1, 10, lx, 2.98, lz, C.gold);
    }
  }
  // 櫃枱（前面）：紅漆 + 翡翠面板 + 金邊 + 中間金圓徽
  const cz = D / 2 - 0.55;
  box(W - 0.5, 0.95, 0.55, 0, 0.73, cz, C.red);
  box(W - 0.4, 0.08, 0.66, 0, 1.24, cz, C.gold);
  box(W - 0.9, 0.55, 0.04, 0, 0.72, cz + 0.29, C.jade);
  { const [x, z] = P(0, cz + 0.31); kit.cyl(0.26, 0.26, 0.05, 20, x, 0.74, z, C.gold, ry, PI / 2, 0); }
  { const [x, z] = P(0, cz + 0.34); kit.cyl(0.18, 0.18, 0.04, 20, x, 0.74, z, accent, ry, PI / 2, 0); }
  // 頂：兩層翡翠頂 + 金屋脊 + 四角翹角
  const ty = 3.05;
  box(W + 0.5, 0.12, D + 0.5, 0, ty, 0, C.redDark);
  box(W + 0.6, 0.08, D + 0.6, 0, ty + 0.1, 0, C.gold);
  {
    const [x, z] = P(0, 0);
    const low = new THREE.CylinderGeometry(0.62 * SQ, SQ, 1, 4, 1).rotateY(PI / 4);
    kit.add(low, kit.mat(x, ty + 0.42, z, ry, 0, 0, (W + 0.6) / 2, 0.62, (D + 0.6) / 2), C.roof);
    const up = new THREE.CylinderGeometry(0.2 * SQ, SQ, 1, 4, 1).rotateY(PI / 4);
    kit.add(up, kit.mat(x, ty + 0.98, z, ry, 0, 0, ((W + 0.6) / 2) * 0.62, 0.55, ((D + 0.6) / 2) * 0.62), C.roof);
  }
  box(W * 0.36, 0.14, 0.16, 0, ty + 1.28, 0, C.gold);
  for (const k of [-1, 1]) sph(0.11, k * W * 0.2, ty + 1.42, 0, C.goldGlow);
  sph(0.16, 0, ty + 1.45, 0, C.goldGlow);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lx = sx * (W + 0.6) / 2;
    const lz = sz * (D + 0.6) / 2;
    const [x, z] = P(lx, lz);
    const a = Math.atan2(x - spot.x, z - spot.z);
    kit.cone(0.1, 0.7, 6, x, ty + 0.3, z, C.gold, a, 0.95, 0);
  }
  // 兩盞燈籠（前面兩角）
  for (const sx of [-1, 1]) {
    const lx = sx * (W / 2 - 0.12);
    const lz = D / 2 + 0.05;
    box(0.02, 0.35, 0.02, lx, 2.82, lz, C.iron);
    sph(0.22, lx, 2.5, lz, C.lantern, 0.85);
    cyl(0.1, 0.13, 0.06, 8, lx, 2.7, lz, C.gold);
    cyl(0.13, 0.1, 0.06, 8, lx, 2.31, lz, C.gold);
  }
  // 掛牌（前面橫樑上面，兩面都睇到）
  box(W - 0.2, 0.2, 0.2, 0, 2.85, D / 2 - 0.12, C.red);
  const tex = signTexture(th.title, th.sub, th.col);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const geo = new THREE.PlaneGeometry(2.9, 0.85);
  for (const k of [0, 1]) {
    const m = new THREE.Mesh(geo, mat);
    const [x, z] = P(0, D / 2 + 0.52);
    m.position.set(x, 3.38, z);
    m.rotation.y = ry + k * PI;
    m.translateZ(0.06);
    live.add(m);
  }
  box(3.0, 0.9, 0.08, 0, 3.38, D / 2 + 0.52, C.gold);
  // 後面（出面睇到）：金框紅牌 + 同一塊招牌 + 兩盞燈籠
  box(W - 0.3, 1.6, 0.06, 0, 1.75, -D / 2 + 0.03, C.gold);
  box(W - 0.5, 1.4, 0.07, 0, 1.75, -D / 2 + 0.02, C.red);
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.76), mat);
    const [x, z] = P(0, -D / 2 - 0.03);
    m.position.set(x, 1.85, z);
    m.rotation.y = ry + PI;
    live.add(m);
  }
  for (const sx of [-1, 1]) {
    sph(0.2, sx * (W / 2 - 0.12), 2.55, -D / 2 - 0.08, C.lantern, 0.85);
    cyl(0.09, 0.12, 0.05, 8, sx * (W / 2 - 0.12), 2.73, -D / 2 - 0.08, C.gold);
  }
  for (const sx of [-1, 1]) box(0.06, 0.5, 0.06, sx * 1.2, 3.1, D / 2 + 0.45, C.gold); // 吊住塊牌

  // ---------- 每間自己嘅貨品 ----------
  const movers = [];
  const top = 1.29;
  if (kind === 'pet') {
    // 籠仔（竹籠 + 金頂）+ 櫃枱上一個腳印牌 + 後面一排小窩
    for (const lx of [-1.05, 1.05]) {
      box(0.5, 0.04, 0.42, lx, top + 0.02, cz, C.woodLight);
      for (const bx of [-0.22, 0.22]) for (const bz of [-0.18, 0.18]) box(0.03, 0.42, 0.03, lx + bx, top + 0.23, cz + bz, C.woodLight);
      box(0.5, 0.05, 0.42, lx, top + 0.45, cz, C.gold);
    }
    for (let i = 0; i < 3; i++) {
      box(0.75, 0.5, 0.5, -0.85 + i * 0.85, 0.55 + (i % 2) * 0.55, -D / 2 + 0.5, C.woodLight);
      box(0.6, 0.38, 0.05, -0.85 + i * 0.85, 0.55 + (i % 2) * 0.55, -D / 2 + 0.77, look(0x3e2723, { r: 0.9 }));
    }
    box(0.6, 0.02, 0.35, 0, top + 0.01, cz, look(0x66bb6a, { r: 0.7 }));
  } else if (kind === 'mutation') {
    // 發光藥水樽（樽身 = 發光顏色）+ 後面一架樽
    const cols = [0x76ff03, 0xea80fc, 0xffd600, 0x40c4ff, 0xff5252];
    cols.forEach((c, i) => {
      const L = look(c, { r: 0.2, e: c, ei: 1.6 });
      const lx = -1.1 + i * 0.55;
      sph(0.13, lx, top + 0.15, cz, L);
      cyl(0.04, 0.05, 0.16, 8, lx, top + 0.33, cz, look(0xe0f7fa, { r: 0.1 }));
      cyl(0.05, 0.05, 0.05, 8, lx, top + 0.43, cz, C.wood);
    });
    box(W - 0.6, 0.06, 0.32, 0, 1.6, -D / 2 + 0.35, C.wood);
    box(W - 0.6, 0.06, 0.32, 0, 2.2, -D / 2 + 0.35, C.wood);
    for (let i = 0; i < 8; i++) {
      const c = cols[i % cols.length];
      cyl(0.07, 0.09, 0.26, 8, -1.3 + (i % 4) * 0.85 + (i > 3 ? 0.4 : 0), i > 3 ? 2.36 : 1.76, -D / 2 + 0.35, look(c, { r: 0.2, e: c, ei: 1.2 }));
    }
    // 🫧 泡泡（live）
    const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.6, 0.9), transparent: true, opacity: 0.7 }), 10);
    live.add(bub);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    movers.push((t) => {
      for (let i = 0; i < 10; i++) {
        const lx = -1.1 + (i % 5) * 0.55;
        const u = (t * 0.5 + i * 0.37) % 1;
        const [x, z] = P(lx + Math.sin(t * 3 + i) * 0.04, cz);
        v.set(x, top + 0.5 + u * 0.7, z);
        sc.setScalar(Math.sin(u * PI) * 1.2 + 0.01);
        bub.setMatrixAt(i, m4.compose(v, q, sc));
      }
      bub.instanceMatrix.needsUpdate = true;
    });
  } else if (kind === 'gear') {
    // 一疊木箱 + 一個金寶箱 + 扳手牌
    box(0.55, 0.45, 0.45, -1.05, top + 0.22, cz, C.woodLight);
    box(0.57, 0.06, 0.47, -1.05, top + 0.3, cz, C.iron);
    box(0.4, 0.34, 0.34, -1.02, top + 0.62, cz, C.woodLight);
    box(0.6, 0.34, 0.42, 1.0, top + 0.17, cz, look(0x8e24aa, { r: 0.5 }));
    box(0.62, 0.16, 0.44, 1.0, top + 0.42, cz, C.gold);
    box(0.1, 0.12, 0.05, 1.0, top + 0.27, cz + 0.22, C.goldGlow);
    for (let i = 0; i < 3; i++) {
      box(0.9, 0.7, 0.7, -1.0 + i * 1.0, 0.6, -D / 2 + 0.55, C.woodLight);
      box(0.92, 0.05, 0.72, -1.0 + i * 1.0, 0.75, -D / 2 + 0.55, C.iron);
    }
    box(0.9, 0.6, 0.7, -0.5, 1.25, -D / 2 + 0.55, C.woodLight);
    box(0.5, 0.5, 0.12, 0, top + 0.28, cz - 0.1, look(0xffa726, { r: 0.4, e: 0xff6d00, ei: 0.5 }));
  } else {
    // 🌠 水晶球 + 許願燈籠（live，浮住慢慢上落）
    cyl(0.18, 0.22, 0.14, 12, 0, top + 0.07, cz, C.gold);
    sph(0.24, 0, top + 0.36, cz, look(0xd1b3ff, { r: 0.05, e: 0x7c4dff, ei: 1.2 }));
    box(0.45, 0.02, 0.3, -0.95, top + 0.01, cz, look(0xede7f6, { r: 0.8 }));
    box(0.45, 0.02, 0.3, 0.95, top + 0.01, cz, look(0xede7f6, { r: 0.8 }));
    const lmat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 0.45), toneMapped: false });
    const smat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 0.5), toneMapped: false });
    const lg = new THREE.CylinderGeometry(0.13, 0.16, 0.3, 8);
    const sg = new THREE.OctahedronGeometry(0.1, 0);
    const lamps = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(i % 2 ? sg : lg, i % 2 ? smat : lmat);
      live.add(m);
      lamps.push(m);
    }
    movers.push((t) => {
      lamps.forEach((m, i) => {
        const lx = -1.2 + i * 0.6;
        const [x, z] = P(lx, -0.2);
        m.position.set(x, 2.25 + Math.sin(t * 1.3 + i * 1.7) * 0.15, z);
        m.rotation.y = t * 0.8 + i;
      });
    });
  }
  // 碰撞：櫃枱 + 後牆（兩粒圓），客企前面
  return { anim: (t) => movers.forEach((f) => f(t)), P, counterZ: cz };
}

// ============================ 🧑 店主（原創方塊人）============================
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
const G = (c, i = 1.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });
function part(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// 一個方塊人：回傳關節，之後每個店主加自己嘅嘢
function baseBody({ skin = 0xf3c9a0, top, pants, shoes = 0x3e2723, hair, hairStyle = 'short' }) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const S = M(skin);
  // 腳
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.13, 0.78, 0);
    part(leg, BX(0.22, 0.64, 0.24), M(pants), 0, -0.36, 0);
    part(leg, BX(0.24, 0.14, 0.32), M(shoes), 0, -0.72, 0.04);
    body.add(leg);
    legs.push(leg);
  }
  // 身
  part(body, BX(0.56, 0.68, 0.32), M(top), 0, 1.12, 0);
  // 手
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.37, 1.4, 0);
    part(arm, BX(0.18, 0.56, 0.2), M(top), 0, -0.24, 0);
    part(arm, BX(0.16, 0.14, 0.18), S, 0, -0.58, 0);
    body.add(arm);
    arms.push(arm);
  }
  // 頭
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0);
  part(head, BX(0.46, 0.46, 0.44), S, 0, 0.23, 0);
  const eye = M(0x1b1b1b, { roughness: 0.3 });
  for (const s of [-1, 1]) {
    part(head, BX(0.07, 0.08, 0.02), eye, s * 0.1, 0.27, 0.225);
    part(head, BX(0.03, 0.03, 0.01), G(0xffffff, 1), s * 0.09 + 0.015, 0.29, 0.236);
  }
  part(head, BX(0.14, 0.04, 0.02), M(0xb0503a), 0, 0.13, 0.225); // 笑口
  for (const s of [-1, 1]) part(head, BX(0.07, 0.04, 0.01), M(0xf48fb1), s * 0.16, 0.18, 0.225); // 紅面珠
  if (hair != null) {
    const H = M(hair);
    part(head, BX(0.5, 0.14, 0.48), H, 0, 0.5, 0);
    part(head, BX(0.5, 0.3, 0.1), H, 0, 0.34, -0.2);
    if (hairStyle === 'long') {
      part(head, BX(0.52, 0.7, 0.12), H, 0, 0.12, -0.24);
      for (const s of [-1, 1]) part(head, BX(0.08, 0.5, 0.3), H, s * 0.25, 0.22, -0.06);
    }
    if (hairStyle === 'bun') part(head, new THREE.SphereGeometry(0.14, 10, 8), H, 0, 0.62, -0.1);
  }
  body.add(head);
  return { group, body, head, arms, legs };
}

export function buildKeeper(kind) {
  let k;
  let prop = null; // 佢手上嘅嘢（發光）
  if (kind === 'pet') {
    // 👵 Nana Plum：灰髮髻、圓眼鏡、綠圍裙、膊頭有隻紅熊貓仔
    k = baseBody({ top: 0xc62828, pants: 0x4e342e, hair: 0xcfd8dc, hairStyle: 'bun', skin: 0xf1c8a4 });
    part(k.body, BX(0.5, 0.6, 0.02), M(0x43a047), 0, 1.05, 0.17);
    part(k.body, BX(0.2, 0.16, 0.02), M(0xffd54f), 0, 1.0, 0.185);
    const gl = M(0x5d4037, { roughness: 0.4, metalness: 0.4 });
    for (const s of [-1, 1]) part(k.head, new THREE.TorusGeometry(0.065, 0.012, 5, 14), gl, s * 0.1, 0.27, 0.235);
    part(k.head, BX(0.06, 0.015, 0.01), gl, 0, 0.27, 0.235);
    // 🦝 紅熊貓仔
    const rp = new THREE.Group();
    rp.position.set(-0.3, 1.5, -0.02);
    const fur = M(0xd84315);
    part(rp, BX(0.22, 0.16, 0.3), fur, 0, 0.08, 0);
    part(rp, BX(0.18, 0.16, 0.16), fur, 0, 0.18, 0.16);
    part(rp, BX(0.12, 0.06, 0.02), M(0xffffff), 0, 0.16, 0.245);
    for (const s of [-1, 1]) part(rp, BX(0.05, 0.06, 0.03), M(0x3e2723), s * 0.07, 0.28, 0.16);
    const tail = new THREE.Group();
    tail.position.set(0, 0.08, -0.15);
    for (let i = 0; i < 4; i++) part(tail, BX(0.09, 0.09, 0.1), i % 2 ? M(0x5d2a10) : fur, 0, -i * 0.06, -i * 0.08);
    rp.add(tail);
    k.body.add(rp);
    k.extra = (t) => { tail.rotation.y = Math.sin(t * 3) * 0.5; rp.rotation.y = Math.sin(t * 0.7) * 0.3; };
  } else if (kind === 'mutation') {
    // 🧪 Professor Fizzwick：白色爆炸頭、青色護目鏡、紫色實驗袍、揸住一樽綠色冒泡藥水
    k = baseBody({ top: 0x6a1b9a, pants: 0x263238, hair: 0xfafafa, skin: 0xf0c49a });
    for (const s of [-1, 1]) part(k.body, BX(0.2, 0.62, 0.02), M(0xf5f5f5), s * 0.17, 1.08, 0.17);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      part(k.head, BX(0.16, 0.16, 0.16), M(0xfafafa), Math.cos(a) * 0.27, 0.48 + Math.sin(i * 2) * 0.05, Math.sin(a) * 0.2 - 0.05, a, a, 0);
    }
    part(k.head, BX(0.48, 0.07, 0.04), M(0x37474f), 0, 0.28, 0.23);
    for (const s of [-1, 1]) part(k.head, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12).rotateX(PI / 2), G(0x18ffff, 1.2), s * 0.1, 0.28, 0.24);
    const flask = new THREE.Group();
    flask.position.set(0, -0.66, 0.08);
    part(flask, new THREE.SphereGeometry(0.11, 10, 8), G(0x76ff03, 1.5), 0, -0.06, 0);
    part(flask, new THREE.CylinderGeometry(0.035, 0.04, 0.14, 8), M(0xe0f7fa, { transparent: true, opacity: 0.8 }), 0, 0.08, 0);
    k.arms[1].add(flask);
    prop = flask;
  } else if (kind === 'gear') {
    // 🔧 Tinker Tao：黃色安全帽、藍色吊帶褲、工具腰帶、八字鬚、揸住扳手
    k = baseBody({ top: 0xffb74d, pants: 0x1565c0, hair: 0x212121, skin: 0xe0ac7e });
    part(k.body, BX(0.58, 0.36, 0.34), M(0x1565c0), 0, 0.98, 0.0);
    for (const s of [-1, 1]) part(k.body, BX(0.08, 0.4, 0.02), M(0x1565c0), s * 0.16, 1.3, 0.17);
    part(k.body, BX(0.6, 0.08, 0.36), M(0x5d4037), 0, 0.82, 0);
    for (const s of [-1, 0, 1]) part(k.body, BX(0.08, 0.14, 0.06), M(0x90a4ae, { metalness: 0.6 }), s * 0.18, 0.76, 0.19);
    const hat = M(0xffd600, { roughness: 0.4 });
    part(k.head, new THREE.SphereGeometry(0.27, 14, 8, 0, TAU, 0, PI / 2), hat, 0, 0.47, 0);
    part(k.head, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 16), hat, 0, 0.47, 0.03);
    part(k.head, BX(0.26, 0.05, 0.03), M(0x212121), 0, 0.17, 0.23);
    const wrench = new THREE.Group();
    wrench.position.set(0, -0.66, 0.05);
    const steel = M(0xb0bec5, { metalness: 0.8, roughness: 0.25 });
    part(wrench, BX(0.05, 0.42, 0.03), steel, 0, 0.1, 0);
    part(wrench, new THREE.TorusGeometry(0.07, 0.025, 5, 10, PI * 1.4), steel, 0, 0.34, 0);
    k.arms[1].add(wrench);
    prop = wrench;
  } else {
    // 🌠 Lumi：長黑髮 + 星星髮夾、淡紫金長袍、揸住一支發光星星棒
    k = baseBody({ top: 0x7e57c2, pants: 0x7e57c2, hair: 0x1a1020, hairStyle: 'long', skin: 0xf6d2b0, shoes: 0xffd54f });
    part(k.body, BX(0.66, 0.6, 0.4), M(0x7e57c2), 0, 0.5, 0); // 長袍下擺
    part(k.body, BX(0.58, 0.07, 0.34), M(0xffd54f, { metalness: 0.5, roughness: 0.3 }), 0, 0.82, 0);
    part(k.head, new THREE.OctahedronGeometry(0.07, 0), G(0xffe082, 1.5), 0.2, 0.5, 0.14);
    const wand = new THREE.Group();
    wand.position.set(0, -0.66, 0.05);
    part(wand, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M(0xffd54f, { metalness: 0.6, roughness: 0.3 }), 0, 0.18, 0);
    const star = part(wand, new THREE.OctahedronGeometry(0.11, 0), G(0xfff59d, 1.7), 0, 0.46, 0);
    k.arms[1].add(wand);
    prop = wand;
    k.extra = (t) => { star.rotation.y = t * 2; };
  }
  const { group, body, head, arms } = k;
  let wave = 0;
  return {
    group,
    prop,
    animate(t, { near = false, lookYaw = 0, dt = 0.016 } = {}) {
      body.position.y = Math.sin(t * 2) * 0.015;
      wave += ((near ? 1 : 0) - wave) * Math.min(1, dt * 3);
      // 右手（arms[1]）：揸住嘢擺動；近你就舉高；左手（arms[0]）：近你就揮手
      arms[0].rotation.z = -wave * (2.5 + Math.sin(t * 8) * 0.35);
      arms[0].rotation.x = -wave * 0.2;
      arms[1].rotation.x = -0.7 - Math.sin(t * 1.5) * 0.15 - wave * 0.3;
      head.rotation.y += (THREE.MathUtils.clamp(lookYaw, -0.9, 0.9) - head.rotation.y) * Math.min(1, dt * 4);
      head.rotation.z = Math.sin(t * 1.1) * 0.05;
      k.extra?.(t);
    },
  };
}
