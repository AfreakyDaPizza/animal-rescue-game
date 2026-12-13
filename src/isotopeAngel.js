// 👼 Isotope Angel（小朋友 Issue #18：Enchanted Kingdom 跳菇上到最高嘅浮島就有，Legendary）
// Issue #39 第 3 階段（小朋友：「make all animals design better they're quite ugly」）：由方塊人改做軟軟公仔款（同 animals30 一樣）：
//   大圓頭、水汪汪薄荷綠發光大眼（識眨）、面紅、笑口、一嚿嚿淺金色鬆毛頭髮、金綠色光環（有同位素光點圍住轉）、
//   鐘形白色長袍（金邊、薄荷綠發光條紋、底下淡淡青光）、心口一粒「原子核」（綠色同青色細波波，一閃一閃）、
//   一對好大嘅羽毛翼（三層圓圓羽毛，每條羽毛尖發青光）、三條電子軌道（每條有粒發光電子）、身邊細細粒閃光飄上去
//   簽名動作：「祝福」—— 開到盡對翼、雙手舉高、飄高慢慢轉一個圈，光環變大，電子軌道張開
// 全部面向 -z；回傳 Group：userData.animate(time, moving, info)、userData.height、userData.move = 'fly'
// 發光物料 emissiveIntensity > 1 → 有 Bloom

import * as THREE from 'three';
import { pivot, ball, slab } from './modelKit.js';
import { cyl, bake } from './animals20v3.js';
import { headBox, eyes2, blush2, mouth, nm, SIDE } from './animals30.js';
import { moves, win, ramp } from './petMoves.js';

const PI = Math.PI;
const glowMat = (color, k = 1.4, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const ROBE = 0xf4fbff;
const ROBE2 = 0xe2f4f8;
const SKIN = 0xfff3e6;
const HAIR = 0xfff59d;
const GOLD = 0xffe082;
const GOLD_X = { metalness: 0.6, roughness: 0.3, emissive: 0x6d5a00, emissiveIntensity: 0.25 };

function mesh(parent, geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
// 一條圓圓嘅羽毛（xy 平面，由 x = 0 向外伸 len）
const featherPts = (len, w) => [[0, w * 0.45], [len * 0.45, w], [len * 0.9, w * 0.62], [len, 0], [len * 0.9, -w * 0.62], [len * 0.45, -w], [0, -w * 0.45]];

// 一隻翼：好似扇咁打開嘅三層圓羽毛（前面短、後面長），每條羽毛尖發青光；s = -1 左、1 右
function wing(parent, s, tipMat) {
  const w = nm(pivot(parent, s * 0.2, 1.38, 0.22), 'wing' + SIDE[(s + 1) / 2]);
  const layers = [
    { n: 4, from: 60, to: 5, len: (k) => 0.55 + k * 0.08, z: -0.02, c: ROBE, wd: 0.13 }, // 前面細羽毛
    { n: 5, from: 56, to: -25, len: (k) => 0.92 + Math.sin(k * PI) * 0.22, z: 0.03, c: 0xeaf7fb, wd: 0.12 },
    { n: 6, from: 50, to: -48, len: (k) => 1.25 + Math.sin(k * PI) * 0.4, z: 0.08, c: ROBE2, wd: 0.115 }, // 後面長羽毛
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const k = i / (L.n - 1);
      const th = ((L.from + (L.to - L.from) * k) * PI) / 180;
      const len = +L.len(k).toFixed(2);
      const rot = s > 0 ? th : PI - th;
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const f = slab(w, featherPts(len, L.wd), 0.05, L.c, { key: `angel-f${len}-${L.wd}`, bevel: 0.025, x: c * 0.06, y: sn * 0.06, z: L.z });
      f.rotation.z = rot;
      const tp = slab(w, featherPts(0.2, L.wd * 0.8), 0.06, 0, { key: `angel-t${L.wd}`, bevel: 0.02, x: c * (len - 0.1), y: sn * (len - 0.1), z: L.z + 0.004, extra: tipMat }); // 羽毛尖：發光
      tp.rotation.z = rot;
    }
  }
  return { w, s };
}

export function buildIsotopeAngel() {
  const g = new THREE.Group();
  const root = nm(pivot(g, 0, 0, 0), 'root');
  const cyan = glowMat(0x18ffff, 1.6);
  const mint = glowMat(0x69f0ae, 1.5);
  const halo = glowMat(0xccff90, 2.2, { metalness: 0.4 });
  const tipMat = glowMat(0x64ffda, 1.3);
  const nucleusA = glowMat(0x76ff03, 1.8);
  const nucleusB = glowMat(0x00e5ff, 1.8);

  // ---- 身（鐘形長袍）----
  const body = nm(pivot(root, 0, 0, 0), 'body');
  cyl(body, 0.3, 0.52, 0.86, ROBE, 0, 0.68, 0, 20); // 長袍
  ball(body, 0.52, 0.12, 0.52, ROBE2, 0, 0.26, 0); // 長袍底（圓圓）
  const goldM = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, ...GOLD_X });
  cyl(body, 0.535, 0.535, 0.07, GOLD, 0, 0.29, 0, 20).material = goldM; // 金邊
  cyl(body, 0.33, 0.33, 0.06, GOLD, 0, 1.08, 0, 20).material = goldM; // 金腰帶
  mesh(body, new THREE.CylinderGeometry(0.448, 0.448, 0.045, 20), mint, 0, 0.6, 0); // 發光薄荷綠條紋（同位素光）
  ball(body, 0.34, 0.34, 0.28, ROBE, 0, 1.26, 0); // 心口
  const under = mesh(body, new THREE.CylinderGeometry(0.34, 0.02, 0.3, 10), glowMat(0x18ffff, 1.2, { transparent: true, opacity: 0.7 }), 0, 0.06, 0); // 長袍下面淡淡青光
  under.castShadow = false;
  under.userData.noSaddle = true;

  // 心口嘅原子核：一嚿細波波（質子綠、中子青）+ 細光圈
  const nucleus = nm(pivot(body, 0, 1.3, -0.27), 'nucleus');
  const nb = new THREE.SphereGeometry(0.06, 10, 8);
  [[0, 0, 0], [0.07, 0.035, 0], [-0.06, 0.045, 0.02], [0.02, -0.07, 0.02], [-0.035, -0.035, -0.05], [0.045, 0.02, -0.06]].forEach(([x, y, z], i) => mesh(nucleus, nb, i % 2 ? nucleusB : nucleusA, x, y, z));
  const core = nm(pivot(nucleus), 'core');
  mesh(core, new THREE.TorusGeometry(0.15, 0.018, 6, 20), cyan, 0, 0, 0);

  // ---- 細手（袖 + 金袖口 + 手仔）----
  const arms = [-1, 1].map((s) => {
    const a = nm(pivot(body, s * 0.3, 1.42, 0), 'arm' + SIDE[(s + 1) / 2]);
    ball(a, 0.11, 0.25, 0.11, ROBE, 0, -0.2, 0);
    ball(a, 0.105, 0.04, 0.105, GOLD, 0, -0.4, 0, GOLD_X);
    ball(a, 0.085, 0.085, 0.085, SKIN, 0, -0.48, 0);
    a.rotation.z = s * 0.25;
    return { a, s };
  });

  // ---- 頭：大圓頭、大眼、鬆毛頭髮 ----
  const head = nm(pivot(root, 0, 1.56, 0), 'head');
  const H = headBox(head, 0.76, 0.7, 0.68, SKIN, { y: 0.36, z: 0, round: 0.48 });
  const eyes = eyes2(head, H, 0.17, 0.33, 0.09, { iris: 0x00c853, lash: 0x8d6e63 });
  for (const e of eyes) e.children[1].material = glowMat(0x69f0ae, 0.7, { roughness: 0.15 }); // 眼珠發薄荷綠光
  blush2(head, H, 0.25, 0.2, 0.06);
  mouth(head, 0, 0.13, H.fz(0, 0.13) - 0.005, 0.03, 0xd84315);
  ball(head, 0.42, 0.2, 0.4, HAIR, 0, 0.7, 0.02); // 頭頂
  ball(head, 0.4, 0.34, 0.2, HAIR, 0, 0.42, 0.26); // 後面
  for (const s of [-1, 1]) ball(head, 0.13, 0.26, 0.26, HAIR, s * 0.36, 0.42, 0.06); // 兩邊
  for (let i = 0; i < 5; i++) ball(head, 0.11, 0.09, 0.09, HAIR, (i - 2) * 0.13, 0.66 - Math.abs(i - 2) * 0.03, -0.26 + Math.abs(i - 2) * 0.03); // 瀏海（一嚿嚿）
  // 光環 + 同位素光點
  const haloP = nm(pivot(head, 0, 0.98, 0), 'halo');
  const ring = mesh(haloP, new THREE.TorusGeometry(0.32, 0.05, 8, 28), halo, 0, 0, 0);
  ring.rotation.x = PI / 2;
  ring.castShadow = false;
  const haloDots = [];
  for (let i = 0; i < 6; i++) {
    const d = nm(pivot(haloP), 'haloDot' + i);
    mesh(d, new THREE.OctahedronGeometry(0.05), i % 2 ? cyan : mint, 0, 0, 0).castShadow = false;
    haloDots.push(d);
  }

  // ---- 翼 ----
  const wings = [-1, 1].map((s) => wing(body, s, tipMat));

  // ---- 電子軌道：三條斜嘅光圈，每條一粒電子 ----
  const orbit = nm(pivot(root, 0, 1.15, 0), 'orbit');
  const ringMat = glowMat(0x84ffff, 1.6, { transparent: true, opacity: 0.8, depthWrite: false });
  const electronGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const orbits = [0, 1, 2].map((i) => {
    const p = nm(pivot(orbit, 0, 0, 0), 'orbitRing' + i);
    p.rotation.set(PI / 2 + (i - 1) * 0.95, i * 1.05, 0);
    p.userData.noSaddle = true;
    const r = mesh(p, new THREE.TorusGeometry(1.05, 0.03, 6, 48), ringMat, 0, 0, 0);
    r.castShadow = false;
    const e = nm(pivot(p), 'electron' + i);
    mesh(e, electronGeo, i === 1 ? nucleusA : nucleusB, 0, 0, 0).castShadow = false;
    return { p, e, speed: 1.6 + i * 0.5, ph: i * 2.1 };
  });

  // ---- 閃光（細細粒飄上去）----
  const N = 26;
  const pos = new Float32Array(N * 3);
  const seeds = Array.from({ length: N }, (_, i) => ({ a: (i / N) * PI * 2, r: 0.5 + ((i * 37) % 10) / 14, k: ((i * 53) % 100) / 100 }));
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparkles = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0xb9f6ca, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparkles.frustumCulled = false;
  sparkles.userData.noSaddle = true;
  root.add(sparkles);

  const FLY_Y = 0.55;
  g.userData.animate = (t, moving = 0) => {
    root.position.y = FLY_Y + Math.sin(t * 1.8) * 0.12;
    root.rotation.y = 0;
    body.rotation.x = 0.05 * moving + Math.sin(t * 1.8) * 0.03;
    // 拍翼：慢慢、大大下
    const flap = Math.sin(t * (3 + moving * 2));
    wings.forEach(({ w, s }) => {
      w.rotation.y = s * (-0.25 + flap * 0.4); // 向後收、向前拍
      w.rotation.z = s * flap * 0.15;
    });
    arms.forEach(({ a, s }) => {
      a.rotation.z = s * (0.25 + Math.sin(t * 1.8 + 1) * 0.08);
      a.rotation.x = 0;
    });
    head.rotation.y = Math.sin(t * 0.7) * 0.25;
    head.rotation.z = Math.sin(t * 1.1) * 0.05;
    haloP.position.y = 0.98 + Math.sin(t * 2.2) * 0.04;
    haloP.scale.setScalar(1);
    ring.rotation.z = t * 0.8;
    haloDots.forEach((d, i) => {
      const a = t * 1.5 + (i / haloDots.length) * PI * 2;
      d.position.set(Math.cos(a) * 0.32, Math.sin(t * 3 + i) * 0.03, Math.sin(a) * 0.28);
      d.rotation.y = t * 3;
    });
    halo.emissiveIntensity = 2 + Math.sin(t * 3) * 0.5;
    // 原子核一閃一閃 + 慢慢轉
    nucleus.rotation.y = t * 1.2;
    nucleus.rotation.x = t * 0.7;
    nucleusA.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.6;
    nucleusB.emissiveIntensity = 1.6 + Math.cos(t * 4) * 0.6;
    core.rotation.y = -t * 2;
    // 電子沿住軌道轉
    orbit.rotation.y = t * 0.3;
    orbit.scale.setScalar(1);
    for (const o of orbits) {
      const a = t * o.speed + o.ph;
      o.e.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
    }
    tipMat.emissiveIntensity = 1.1 + Math.sin(t * 2.5) * 0.4;
    const c = (t + 0.4) % 4.4;
    const bl = c < 0.14 ? 0.12 + (Math.abs(c - 0.07) / 0.07) * 0.88 : 1;
    eyes.forEach((e) => (e.scale.y = bl));
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      const k = (s.k + t * 0.25) % 1;
      pos[i * 3] = Math.cos(s.a + t * 0.4) * s.r;
      pos[i * 3 + 1] = 0.2 + k * 2.4;
      pos[i * 3 + 2] = Math.sin(s.a + t * 0.4) * s.r;
    }
    pgeo.attributes.position.needsUpdate = true;
  };
  g.userData.animate(0, 0);
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.userData.height = FLY_Y + 2.9;
  bake(g);
  return moves(g, {
    dur: 3.8,
    // 祝福：開到盡對翼、雙手舉高、飄高慢慢轉一圈，光環變大，電子軌道張開
    sig(t, k, p) {
      const up = win(p, 0.05, 0.95);
      root.position.y += 0.35 * up;
      root.rotation.y = PI * 2 * ramp(p, 0.2, 0.8);
      wings.forEach(({ w, s }) => {
        w.rotation.y += s * 0.45 * k;
        w.rotation.z += s * 0.25 * k;
      });
      arms.forEach(({ a, s }) => {
        a.rotation.z += s * 1.9 * up;
        a.rotation.x = -0.3 * up;
      });
      head.rotation.x = -0.2 * up;
      haloP.scale.setScalar(1 + 0.4 * up);
      orbit.scale.setScalar(1 + 0.3 * up);
    },
  });
}
