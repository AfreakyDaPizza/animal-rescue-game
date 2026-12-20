// 🎄 Issue #41：聖誕世界 4 個生態區 Boss（原創設計，唔好抄其他遊戲）
// v2（Frostway v2，小朋友：「the bosses are just unbelievably ugly」→ 要有威脅感、型、細節多，唔要可愛）：
// - 🎁 Springjack（Clockwork Toyworks）：巨型發條公仔箱戰鬥機器：黃銅 + 紅漆裝甲箱、四隻發條爪腳、鋼彈弓身（入面發紅光）、
//   爆咗嘅瓷面具（發光窄眼 + 鋸齒笑口 + 發光裂紋）、小丑帽三隻角（尖端黃銅鈴 + 刀）、彈弓長手（尖刺拳套／黃銅爪）、背後大扭匙、蒸氣
// - 🍬 Gumball Goliath（Gumdrop Grove）：扭蛋機巨人：爆裂玻璃波波頭（入面發光波波會震）、紅漆機身 + 鉻邊、入錢位口（發光）、
//   側邊搖手柄、糖晶指節大拳 + 波波炮、膊頭糖晶尖刺
// - 🧌 Grumblefrost Troll（Hearthglow Hamlet）：駝背冰霜巨魔：藍白長毛 + 冰塊、灰石皮膚面／手、粗眉骨、獠牙、發光眼、冰柱鬍鬚、
//   補過嘅爛頸巾、大鐵雪鏟（當棍）、凍住嘅斷鐵鏈、大爪腳
// - 🐉 Glacius the Frost Dragon（Frostspire Citadel）：主角冰龍：晶面鱗片、長頸 + 長尾（一節節）、真骨指大翼 + 半透明發光膜、
//   後掃角 + 冰柱皇冠、發光眼、獠牙、背脊冰晶、噴霜（光錐 + 粒子）、冷霧；身上 3 粒 Krampus 詛咒碎晶（rig.dragon.setCurse）
// rig 同其他 Boss 一樣：{ g, root, legs: [L, R], arms: [L, R], torso, head, labelY, starsY }，面向 -z、腳喺 y=0
// bosses.js animateRig 郁手腳／彈／傾／呼吸（torso.scale.y），g.userData.extra(t, moving, b) 郁其他嘢（moving > 0.8 = 追緊）
// 遊戲入面成隻放大 ×2.4（冰龍 ×2.6），所以 rig 大約 5 單位高。工具喺 src/fw2BossKit.js（每個轉軸每種物料焊做一個 mesh）
import * as THREE from 'three';
import {
  PI, TAU, V, lerp, clamp01, smooth01, rng, G, kit, pivot, canvasTex, canvasData, makePoints, puffTex, dotTex,
  rockG, latheG, taperTube, helixG, shapeG, wrapFront, smoothNormals, icoG, sphG,
} from './fw2BossKit.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const glowM = (color, k = 2.5, o = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.35, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const skip = (o) => ((o.userData.mmSkip = true), o);
const octOf = () => G('fw2oct', () => new THREE.OctahedronGeometry(1, 0));

// ---------- 共用紋理 ----------
// 細刮痕金屬
const metalTex = (key, base, dark, light) => canvasTex('fw2metal' + key, 128, 128, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const r = rng(key.length * 7 + 3);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() < 0.5 ? dark : light;
    g.globalAlpha = 0.08 + r() * 0.12;
    g.fillRect(r() * w, r() * h, 1 + r() * 10, 1);
  }
  g.globalAlpha = 1;
});

// ======================================================================
// 🎁 SPRINGJACK
// ======================================================================
// 紅漆箱：黑紅菱格 + 金線 + 金邊框
const lacquerTex = () => canvasTex('fw2lacq', 256, 256, (g, w, h) => {
  g.fillStyle = '#4a0710';
  g.fillRect(0, 0, w, h);
  const n = 4;
  const cw = (w - 40) / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const cx = 20 + cw * (i + 0.5);
      const cy = 20 + cw * (j + 0.5);
      g.fillStyle = (i + j) % 2 ? '#7a0d18' : '#160609';
      g.beginPath();
      g.moveTo(cx, cy - cw / 2);
      g.lineTo(cx + cw / 2, cy);
      g.lineTo(cx, cy + cw / 2);
      g.lineTo(cx - cw / 2, cy);
      g.fill();
      g.strokeStyle = '#d9a640';
      g.lineWidth = 2;
      g.stroke();
    }
  g.strokeStyle = '#e2b24a';
  g.lineWidth = 10;
  g.strokeRect(5, 5, w - 10, h - 10);
  g.strokeStyle = '#2a0508';
  g.lineWidth = 3;
  g.strokeRect(14, 14, w - 28, h - 28);
  // 漆面刮花
  const r = rng(17);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(255,220,200,${0.05 + r() * 0.08})`;
    g.lineWidth = 1;
    g.beginPath();
    const x = r() * w;
    const y = r() * h;
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30);
    g.stroke();
  }
});
// 瓷面具：象牙色 + 污跡 + 幼裂紋 + 眼下黑色菱形淚痕（球 UV：u = 0.75 係正面）
const porcelainTex = () => canvasTex('fw2porc', 512, 256, (g, w, h) => {
  g.fillStyle = '#efe7da';
  g.fillRect(0, 0, w, h);
  const r = rng(41);
  for (let i = 0; i < 70; i++) {
    const x = r() * w, y = r() * h, rr = 10 + r() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(120,100,80,${0.06 + r() * 0.06})`);
    gr.addColorStop(1, 'rgba(120,100,80,0)');
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // 幼裂紋
  g.strokeStyle = 'rgba(70,55,45,0.55)';
  for (let c = 0; c < 26; c++) {
    let x = r() * w, y = r() * h;
    g.lineWidth = 0.6 + r() * 1.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 24;
      y += (r() - 0.3) * 18;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // 眼下淚痕（黑菱形，長長咁拉落嚟）
  for (const s of [-1, 1]) {
    const cx = w * (0.75 + s * 0.062);
    const cy = h * 0.6;
    g.fillStyle = '#140c10';
    g.beginPath();
    g.moveTo(cx, cy - 8);
    g.lineTo(cx + 6, cy + 10);
    g.lineTo(cx, cy + 44);
    g.lineTo(cx - 6, cy + 10);
    g.fill();
  }
  // 額頭暗紅菱形
  g.fillStyle = '#5a0a14';
  const fx = w * 0.75, fy = h * 0.27;
  g.beginPath();
  g.moveTo(fx, fy - 14);
  g.lineTo(fx + 9, fy);
  g.lineTo(fx, fy + 14);
  g.lineTo(fx - 9, fy);
  g.fill();
});
// 齒輪
const gearG = (r, teeth, depth = 0.08) => G(`fw2gear${r},${teeth},${depth}`, () => {
  const pts = [];
  const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = i % 4 < 2 ? r : r * 0.8;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const hole = [];
  for (let i = 0; i < 12; i++) {
    const a = -(i / 12) * TAU;
    hole.push([Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3]);
  }
  return shapeG(pts, depth, 0, [hole]);
});

export function buildSpringjackRig() {
  const LAQ = std(0xffffff, { map: lacquerTex(), roughness: 0.28, metalness: 0.1 });
  const LAQ_R = std(0x7c0d19, { roughness: 0.3, metalness: 0.1 });
  const LAQ_K = std(0x17080c, { roughness: 0.35, metalness: 0.15 });
  const BRASS = std(0xd8a540, { map: metalTex('brass', '#d8a540', '#6b4810', '#fff0b0'), metalness: 0.45, roughness: 0.32, emissive: 0x5a3500, emissiveIntensity: 0.45 });
  const BRASS_D = std(0x8a5c1c, { metalness: 0.5, roughness: 0.4, emissive: 0x2a1500, emissiveIntensity: 0.4 });
  const IRON = std(0x34363e, { map: metalTex('iron', '#3a3c44', '#111218', '#8a8f9c'), metalness: 0.45, roughness: 0.45 });
  const STEEL = std(0x8a929e, { metalness: 0.5, roughness: 0.25, emissive: 0x15181e, emissiveIntensity: 0.4 });
  const SPRING = std(0x4a4e58, { map: metalTex('spring', '#555a66', '#1a1c22', '#c0c8d4'), metalness: 0.55, roughness: 0.3 });
  const PORC = std(0xffffff, { map: porcelainTex(), roughness: 0.22 });
  const SOCKET = std(0x07050a, { roughness: 0.6 });
  const EYE = glowM(0xff6a10, 3.0);
  const CRACK = basic(new THREE.Color(2.6, 1.0, 0.25));
  const MAW = std(0x16030a, { emissive: 0xff2a10, emissiveIntensity: 0.9, roughness: 0.6 });
  const CORE = glowM(0xff4a1a, 3.0);
  const LEATHER = std(0x5e0d14, { roughness: 0.55 });

  const g = new THREE.Group();
  const root = pivot(g);

  // ---------- 箱（同 root 一齊郁）----------
  const BY = 2.05; // 箱中心
  const BW = 2.3, BH = 1.7, BD = 2.0;
  const boxP = pivot(root);
  const K = kit(boxP);
  K.box(LAQ, BW, BH, BD, 0, BY, 0, 0, 0, 0, 0.04);
  // 黃銅邊（12 條）+ 角（尖刺角蓋）
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      K.box(BRASS, 0.16, BH + 0.06, 0.16, sx * BW / 2, BY, sz * BD / 2, 0, 0, 0, 0.3);
      for (const sy of [-1, 1]) {
        K.ico(BRASS, 0.2, sx * BW / 2, BY + sy * BH / 2, sz * BD / 2, 1, 1, 1, 0);
        K.spike(BRASS_D, V(sx * BW / 2, BY + sy * BH / 2, sz * BD / 2), V(sx, sy * 0.8, sz), 0.09, 0.42, 4);
      }
    }
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) K.box(BRASS, BW, 0.14, 0.14, 0, BY + sy * BH / 2, sz * BD / 2, 0, 0, 0, 0.3);
    for (const sx of [-1, 1]) K.box(BRASS, 0.14, 0.14, BD, sx * BW / 2, BY + sy * BH / 2, 0, 0, 0, 0, 0.3);
  }
  // 頂邊一圈黃銅牙（好似箱咬人）
  const TOP = BY + BH / 2;
  for (let i = 0; i < 9; i++) {
    const x = -BW / 2 + 0.2 + (i / 8) * (BW - 0.4);
    K.spike(BRASS, V(x, TOP + 0.03, -BD / 2 + 0.1), V(0, 1, 0.15), 0.07, 0.3 + (i % 2) * 0.12, 4);
  }
  for (let i = 0; i < 7; i++) {
    const z = -BD / 2 + 0.3 + (i / 6) * (BD - 0.6);
    for (const s of [-1, 1]) K.spike(BRASS, V(s * (BW / 2 - 0.1), TOP + 0.03, z), V(-s * 0.15, 1, 0), 0.06, 0.25 + (i % 2) * 0.1, 4);
  }
  // 前面：鉚釘板 + 大齒輪徽 + 發光核心 + 匙窿
  K.box(IRON, 1.15, 1.05, 0.08, 0, BY - 0.02, -BD / 2 - 0.03, 0, 0, 0, 0.1);
  for (const [x, y] of [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.47], [0.5, -0.47]]) K.ball(BRASS, 0.05, x, BY + y, -BD / 2 - 0.08, 1, 1, 0.6, 8);
  K.put(BRASS, gearG(0.42, 12, 0.08), 0, BY, -BD / 2 - 0.11);
  K.torus(BRASS_D, 0.2, 0.04, 0, BY, -BD / 2 - 0.15);
  K.ico(CORE, 0.12, 0, BY, -BD / 2 - 0.17, 1, 1, 0.7, 1);
  // 側面：凸出嚟嘅黃銅框
  for (const s of [-1, 1]) {
    K.box(BRASS_D, 0.06, 1.2, 1.4, s * (BW / 2 + 0.02), BY, 0, 0, 0, 0, 0.2);
    K.box(IRON, 0.07, 1.0, 1.2, s * (BW / 2 + 0.04), BY, 0, 0, 0, 0, 0.2);
  }
  // 後面：蒸氣喉（兩條，彎上去）+ 扭匙座
  for (const s of [-1, 1]) {
    K.raw(BRASS, taperTube([V(s * 0.75, BY + 0.2, BD / 2), V(s * 0.85, BY + 0.5, BD / 2 + 0.25), V(s * 0.9, TOP + 0.5, BD / 2 + 0.3), V(s * 0.92, TOP + 1.0, BD / 2 + 0.25)], [0.11, 0.1], 8, 16));
    K.cyl(IRON, 0.17, 0.13, 0.22, s * 0.92, TOP + 1.05, BD / 2 + 0.25, 0, 0, 0, 10);
    K.torus(BRASS_D, 0.12, 0.035, s * 0.92, TOP + 0.55, BD / 2 + 0.3, PI / 2);
  }
  K.cyl(BRASS_D, 0.22, 0.26, 0.2, 0, BY, BD / 2 + 0.08, PI / 2, 0, 0, 12);
  K.done();

  // 蓋（後面鉸，打開咗向後）
  const lid = pivot(root, 0, TOP, BD / 2);
  {
    const L = kit(lid);
    L.box(LAQ, BW, 0.12, BD, 0, 0.06, -BD / 2, 0, 0, 0, 0.1);
    L.box(BRASS, BW + 0.06, 0.08, 0.12, 0, 0.06, -BD + 0.02, 0, 0, 0, 0.3);
    for (let i = 0; i < 7; i++) L.spike(BRASS, V(-BW / 2 + 0.25 + i * ((BW - 0.5) / 6), 0.0, -BD + 0.08), V(0, -1, 0), 0.06, 0.26, 4); // 蓋邊尖牙（向「入」）
    L.cyl(BRASS_D, 0.08, 0.08, BW * 0.9, 0, 0, 0, 0, 0, PI / 2, 8);
    L.done();
  }
  // 扭匙（喺後面轉）
  const key = pivot(root, 0, BY, BD / 2 + 0.15);
  {
    const Kk = kit(key);
    Kk.cyl(BRASS, 0.08, 0.08, 0.8, 0, 0, 0.4, PI / 2, 0, 0, 10);
    Kk.cyl(BRASS_D, 0.14, 0.14, 0.1, 0, 0, 0.1, PI / 2, 0, 0, 10);
    for (const s of [-1, 1]) {
      Kk.put(BRASS, G('fw2keyloop', () => new THREE.TorusGeometry(0.42, 0.1, 8, 28)), s * 0.55, 0, 0.85, 0, 0, 0, [1.3, 0.8, 1]);
      Kk.ico(BRASS_D, 0.12, s * 1.1, 0, 0.85, 1, 1, 1, 0);
      Kk.spike(BRASS_D, V(s * 1.15, 0, 0.85), V(s, 0, 0), 0.07, 0.3, 4);
    }
    Kk.ball(BRASS, 0.13, 0, 0, 0.85, 1, 1, 1, 10);
    Kk.done();
  }
  // 兩邊轉嘅齒輪
  const gears = [-1, 1].map((s) => {
    const p = pivot(root, s * (BW / 2 + 0.12), BY + 0.15, 0.1);
    p.rotation.y = PI / 2;
    const Kg = kit(p);
    Kg.put(BRASS, gearG(0.45, 14, 0.07));
    Kg.put(BRASS_D, gearG(0.25, 9, 0.09), 0.38, -0.38, -0.02);
    Kg.ball(IRON, 0.08, 0, 0, 0.05, 1, 1, 0.6, 8);
    Kg.done();
    return p;
  });

  // ---------- 四隻發條爪腳 ----------
  function makeLeg(x, z, s, front) {
    const hip = pivot(root, x, BY - BH / 2 + 0.1, z);
    const Kl = kit(hip);
    const knee = V(s * 0.75, 0.55, front ? -0.45 : 0.45);
    const foot = V(s * 0.95, -1.12, front ? -0.75 : 0.75);
    Kl.ico(BRASS, 0.24, 0, 0, 0, 1, 1, 1, 1);
    Kl.limb(IRON, V(0, 0, 0), knee, 0.2, 0.16, 6);
    Kl.box(LAQ_K, 0.32, 0.18, 0.75, knee.x * 0.5, knee.y * 0.5 + 0.17, knee.z * 0.5, 0, Math.atan2(knee.x, knee.z) , -s * 0.6, 0.3); // 甲片
    Kl.limb(BRASS, V(s * 0.08, -0.15, 0), knee.clone().add(V(0, -0.18, 0)), 0.065, 0.065, 8); // 活塞
    Kl.limb(STEEL, V(s * 0.08, -0.15, 0), knee.clone().lerp(V(s * 0.08, -0.15, 0), 0.55), 0.04, 0.04, 6);
    Kl.ico(BRASS, 0.19, knee.x, knee.y, knee.z, 1, 1, 1, 1);
    Kl.spike(BRASS_D, knee, V(s * 0.4, 1, 0), 0.09, 0.5, 4);
    Kl.raw(IRON, taperTube([knee, knee.clone().lerp(foot, 0.5).add(V(s * 0.12, 0, 0)), foot], [0.19, 0.08], 6, 10, { flatX: 0.7 }));
    Kl.raw(LAQ_R, taperTube([knee.clone().add(V(s * 0.06, 0, 0)), knee.clone().lerp(foot, 0.45).add(V(s * 0.2, 0, 0)), knee.clone().lerp(foot, 0.8).add(V(s * 0.12, 0, 0))], [0.12, 0.03], 4, 8, { flatX: 0.5 })); // 外面紅甲
    for (const k of [0.3, 0.62]) Kl.torus(BRASS, 0.17 - k * 0.08, 0.04, knee.x + (foot.x - knee.x) * k, knee.y + (foot.y - knee.y) * k, knee.z + (foot.z - knee.z) * k, PI / 2, 0, 0);
    Kl.ico(BRASS_D, 0.12, foot.x, foot.y, foot.z, 1, 1, 1, 0);
    // 爪：前三隻 + 後一隻
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.55 + (front ? 0 : PI);
      const d = V(Math.sin(a), 0, -Math.cos(a));
      Kl.raw(BRASS, taperTube([foot, foot.clone().addScaledVector(d, 0.3).add(V(0, 0.08, 0)), foot.clone().addScaledVector(d, 0.55).add(V(0, -0.1, 0))], [0.07, 0.01], 5, 8));
    }
    Kl.done();
    return hip;
  }
  const legs = [-1, 1].map((s) => makeLeg(s * 0.85, -0.6, s, true));
  const backLegs = [-1, 1].map((s) => makeLeg(s * 0.85, 0.6, s, false));

  // ---------- 彈弓身 ----------
  const torso = pivot(root, 0, TOP - 0.15, -0.15);
  {
    const Kt = kit(torso);
    Kt.put(SPRING, helixG(0.46, 1.45, 6, 0.09), 0, -0.1, 0);
    Kt.cyl(CORE, 0.2, 0.26, 1.4, 0, 0.6, 0, 0, 0, 0, 10);
    Kt.cyl(IRON, 0.55, 0.6, 0.12, 0, -0.05, 0, 0, 0, 0, 16);
    Kt.cyl(BRASS, 0.55, 0.5, 0.14, 0, 1.4, 0, 0, 0, 0, 16);
    // 膊頭橫樑
    Kt.box(BRASS_D, 1.9, 0.2, 0.36, 0, 1.38, 0, 0, 0, 0, 0.3);
    for (const s of [-1, 1]) {
      Kt.ico(BRASS, 0.2, s * 0.95, 1.38, 0, 1, 1, 1, 1);
      Kt.spike(BRASS_D, V(s * 0.95, 1.5, 0), V(s * 0.6, 1, 0), 0.08, 0.45, 4);
    }
    // 小丑頸圈：紅黑尖瓣 + 鈴
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const d = V(Math.sin(a), -0.35, -Math.cos(a));
      const base = V(Math.sin(a) * 0.35, 1.55, -Math.cos(a) * 0.35);
      Kt.putDir(i % 2 ? LAQ_K : LAQ_R, G('fw2petal', () => {
        const gg = new THREE.ConeGeometry(0.22, 0.75, 4);
        gg.scale(1, 1, 0.35);
        return gg;
      }), base.clone().addScaledVector(d, 0.35), d);
      Kt.ball(BRASS, 0.07, base.x + d.x * 0.72, base.y + d.y * 0.72 - 0.06, base.z + d.z * 0.72, 1, 1, 1, 8);
    }
    Kt.done();
  }

  // ---------- 頭：爆咗嘅瓷面具 ----------
  const head = pivot(torso, 0, 1.62, 0);
  const HR = [0.52, 0.62, 0.5]; // 面具橢圓
  const HC = 0.55; // 面具中心高度
  const eyesP = pivot(head, 0, HC, 0);
  {
    const Kh = kit(head);
    Kh.ball(PORC, 1, 0, HC, 0, HR[0], HR[1], HR[2], 28, 0, 0, 0);
    // 下巴尖少少
    Kh.cone(PORC, 0.2, 0.3, 0, HC - 0.62, -0.12, PI, 0, 0, 10);
    const E = kit(eyesP);
    for (const s of [-1, 1]) {
      // 眼窩（黑）+ 斜窄眼（發光，向鼻嗰邊壓低 = 嬲）
      const sock = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        sock.push([s * 0.2 + Math.cos(a) * 0.17, 0.1 + Math.sin(a) * 0.1 - Math.cos(a) * s * 0.04]);
      }
      E.raw(SOCKET, wrapFront(shapeG(sock, 0.02), HR[0], HR[1], HR[2], 0.0));
      E.raw(EYE, wrapFront(shapeG([[s * 0.07, 0.05], [s * 0.34, 0.19], [s * 0.32, 0.1], [s * 0.09, 0.0]], 0.02), HR[0], HR[1], HR[2], 0.012));
    }
    // 鋸齒笑口：上下邊都有牙
    const mouth = [];
    const MW = 0.36;
    for (let i = 0; i <= 16; i++) {
      const x = -MW + (i / 16) * MW * 2;
      const k = 1 - (x / MW) ** 2;
      mouth.push([x, -0.13 - 0.1 * k + (i % 2 ? -0.05 : 0.01) * (i > 0 && i < 16 ? 1 : 0) + (1 - k) * 0.1]);
    }
    for (let i = 16; i >= 0; i--) {
      const x = -MW + (i / 16) * MW * 2;
      const k = 1 - (x / MW) ** 2;
      mouth.push([x * 0.98, -0.17 - 0.24 * k + (i % 2 ? 0.05 : -0.01) * (i > 0 && i < 16 ? 1 : 0) + (1 - k) * 0.12]);
    }
    E.raw(MAW, wrapFront(shapeG(mouth, 0.02), HR[0], HR[1], HR[2], 0.0));
    // 發光裂紋（由額頭斜落去左眼，再分叉）
    const crack = (pts, wdt) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const dx = x1 - x0, dy = y1 - y0;
        const l = Math.hypot(dx, dy);
        const nx = (-dy / l) * wdt * (1 - i / pts.length);
        const ny = (dx / l) * wdt * (1 - i / pts.length);
        E.raw(CRACK, wrapFront(shapeG([[x0 + nx, y0 + ny], [x1, y1], [x0 - nx, y0 - ny]], 0.01), HR[0], HR[1], HR[2], 0.006));
      }
    };
    crack([[0.05, 0.58], [0.02, 0.45], [-0.08, 0.36], [-0.12, 0.24], [-0.2, 0.15]], 0.03);
    crack([[-0.08, 0.36], [-0.22, 0.4], [-0.32, 0.33]], 0.02);
    crack([[0.3, -0.05], [0.36, -0.2], [0.33, -0.33]], 0.018);
    E.done(false);
    // 小丑帽：帽身 + 金帶（有尖）
    Kh.put(LAQ_K, latheG('jhat', [[0.0, 0.62], [0.5, 0.55], [0.56, 0.4], [0.58, 0.25]], 20), 0, HC, 0.0, 0.12, 0, 0, [1, 1, 1]);
    Kh.torus(BRASS, 0.56, 0.06, 0, HC + 0.28, 0.02, PI / 2 + 0.12, 0, 0, TAU, 28);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      Kh.spike(BRASS, V(Math.sin(a) * 0.56, HC + 0.31 + Math.cos(a) * 0.06, -Math.cos(a) * 0.56 + 0.02), V(Math.sin(a) * 0.3, 1, -Math.cos(a) * 0.3), 0.05, 0.16, 4);
    }
    Kh.done();
  }
  // 三隻帽角（各自擺）：尖端黃銅鈴 + 刀
  const hatPts = [
    { base: V(-0.3, HC + 0.5, 0.05), pts: [V(0, 0, 0), V(-0.45, 0.35, 0.05), V(-0.9, 0.45, 0.15), V(-1.15, 0.15, 0.1)], mat: LAQ_R },
    { base: V(0, HC + 0.6, 0.1), pts: [V(0, 0, 0), V(0.05, 0.5, 0.15), V(0, 0.95, 0.45), V(0, 1.0, 0.85)], mat: LAQ_K },
    { base: V(0.3, HC + 0.5, 0.05), pts: [V(0, 0, 0), V(0.45, 0.35, 0.05), V(0.9, 0.45, 0.15), V(1.15, 0.15, 0.1)], mat: LAQ_R },
  ];
  const hats = hatPts.map(({ base, pts, mat }) => {
    const p = pivot(head, base.x, base.y, base.z);
    const Kp = kit(p);
    Kp.raw(mat, taperTube(pts, (u) => 0.2 * (1 - u) ** 0.8 + 0.03, 10, 20));
    const tip = pts[pts.length - 1];
    const dir = tip.clone().sub(pts[pts.length - 2]).normalize();
    Kp.ball(BRASS, 0.13, tip.x, tip.y - 0.12, tip.z, 1, 1, 1, 12);
    Kp.torus(BRASS_D, 0.13, 0.025, tip.x, tip.y - 0.12, tip.z, PI / 2, 0, 0, TAU, 14);
    Kp.cyl(SOCKET, 0.03, 0.03, 0.04, tip.x, tip.y - 0.25, tip.z, 0, 0, 0, 6);
    Kp.spike(STEEL, tip, dir, 0.05, 0.45, 4);
    Kp.done();
    return p;
  });

  // ---------- 彈弓長手 ----------
  const ARM_L = 1.6;
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 0.95, 1.38, 0);
    const Ka = kit(sh);
    Ka.ico(BRASS, 0.24, 0, 0, 0, 1, 1, 1, 1);
    for (let i = 0; i < 3; i++) Ka.spike(BRASS_D, V(s * 0.1, 0.12, (i - 1) * 0.14), V(s * 0.5, 1, (i - 1) * 0.3), 0.06, 0.32 - Math.abs(i - 1) * 0.08, 4);
    Ka.done();
    const ext = pivot(sh, 0, -0.15, 0); // 伸長（打拳）
    const Ke = kit(ext);
    Ke.put(SPRING, helixG(0.16, ARM_L, 8, 0.055), 0, -ARM_L, 0);
    Ke.cyl(IRON, 0.05, 0.05, ARM_L, 0, -ARM_L / 2, 0, 0, 0, 0, 6);
    Ke.done();
    const fist = pivot(sh, 0, -0.15 - ARM_L, 0);
    const Kf = kit(fist);
    Kf.cyl(BRASS, 0.2, 0.23, 0.28, 0, -0.08, 0, 0, 0, 0, 12);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      Kf.ball(BRASS_D, 0.035, Math.cos(a) * 0.22, -0.08, Math.sin(a) * 0.22, 1, 1, 1, 6);
    }
    if (s < 0) {
      // 尖刺拳套
      Kf.ball(LEATHER, 0.44, 0, -0.55, -0.08, 0.95, 1.05, 1.0, 18);
      Kf.ball(LEATHER, 0.17, s * -0.36, -0.42, -0.25, 1, 1.3, 1, 10);
      Kf.torus(BRASS, 0.3, 0.05, 0, -0.62, -0.38, 0.3, 0, 0, PI, 16);
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + (i / 4) * 1.8;
        const d = V(Math.sin(a) * 0.7, -0.35, -1);
        Kf.spike(STEEL, V(Math.sin(a) * 0.3, -0.6 + Math.cos(a) * 0.0, -0.42), d, 0.06, 0.34, 4);
      }
      Kf.box(LAQ_K, 0.5, 0.12, 0.5, 0, -0.22, -0.02, 0, 0, 0, 0.3);
    } else {
      // 黃銅爪
      Kf.box(BRASS_D, 0.42, 0.3, 0.4, 0, -0.35, -0.02, 0, 0, 0, 0.25);
      Kf.ico(CORE, 0.07, 0, -0.35, -0.23, 1, 1, 0.6, 0);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.15;
        Kf.raw(BRASS, taperTube([V(x, -0.45, -0.1), V(x * 1.4, -0.85, -0.3), V(x * 1.6, -1.15, -0.1), V(x * 1.6, -1.2, 0.15)], [0.075, 0.012], 6, 12));
      }
      Kf.raw(BRASS, taperTube([V(0, -0.4, 0.15), V(0, -0.8, 0.35), V(0, -1.05, 0.2)], [0.07, 0.012], 6, 10));
    }
    Kf.done();
    sh.rotation.z = s * 0.28;
    return { sh, ext, fist };
  });

  // ---------- 蒸氣 ----------
  const steam = makePoints(36, { color: 0xe8ecf2, size: 0.55, map: puffTex(), opacity: 0.6, additive: false, seed: 9 });
  root.add(steam.points);

  const st = { attack: 0 };
  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    const stun = b?.mode === 'stunned' ? 1 : 0;
    // 後腳：同前腳相反
    backLegs[0].rotation.x = -legs[0].rotation.x;
    backLegs[1].rotation.x = -legs[1].rotation.x;
    // 頭：詭異咁歪頭，追緊會抽搐
    head.rotation.z = Math.sin(t * 0.7) * 0.22 + chase * Math.sin(t * 23) * 0.05 + stun * 0.5;
    head.rotation.y = Math.sin(t * 0.45) * 0.35 * (1 - chase * 0.7);
    head.rotation.x = -0.05 + chase * 0.12 + Math.sin(t * 1.9) * 0.03;
    hats.forEach((h, i) => {
      h.rotation.z = Math.sin(t * 2.2 + i * 1.7) * 0.08 + chase * Math.sin(t * 9 + i) * 0.06;
      h.rotation.x = Math.sin(t * 1.7 + i) * 0.05;
    });
    // 扭匙 + 齒輪
    key.rotation.z = t * (1.4 + chase * 4) * (1 - stun);
    gears[0].rotation.z = t * (0.9 + chase * 3);
    gears[1].rotation.z = -t * (0.9 + chase * 3);
    // 蓋：追緊一開一合（好似咬）
    lid.rotation.x = 1.95 - chase * (0.4 + Math.sin(t * 8) * 0.35);
    // 彈弓身一彈一彈
    torso.position.y = TOP - 0.15 + Math.abs(Math.sin(t * (2 + chase * 4))) * 0.12;
    // 打拳：輪流彈出去
    const atk = Math.max(st.attack, chase);
    arms.forEach((a, i) => {
      const ph = (t * 1.3 + i * 0.5) % 1;
      const punch = atk * Math.pow(Math.max(0, Math.sin(ph * PI)), 3);
      const k = 1 + punch * 0.9 + (st.attack ? 0.15 : 0);
      a.ext.scale.y = k;
      a.fist.position.y = -0.15 - ARM_L * k;
      a.sh.rotation.x += -atk * 1.0 - punch * 0.5;
      a.sh.rotation.z = (i ? 1 : -1) * (0.28 - atk * 0.12);
    });
    CORE.emissiveIntensity = 2.6 + Math.sin(t * 5) * 0.6 + chase * 1.5;
    EYE.emissiveIntensity = 2.8 + Math.sin(t * 3.1) * 0.4 + chase * 1.5;
    // 蒸氣：由兩條喉向上飄
    for (let i = 0; i < steam.n; i++) {
      const [o, a, r2, side] = steam.seed[i];
      const u = (o + t * (0.45 + chase * 0.5)) % 1;
      const sx = side < 0.5 ? -1 : 1;
      steam.pos[i * 3] = sx * 0.92 + (a - 0.5) * 0.5 * u;
      steam.pos[i * 3 + 1] = TOP + 1.15 + u * 1.4;
      steam.pos[i * 3 + 2] = BD / 2 + 0.25 + u * 0.4 + (r2 - 0.5) * 0.3 * u;
    }
    steam.geo.attributes.position.needsUpdate = true;
    steam.mat.size = 0.5 + chase * 0.2;
  };
  g.userData.extra(0, 0);
  const pose = (mode, t = 0) => {
    st.attack = mode === 'sig' ? 1 : 0;
    if (st.attack) g.userData.extra(t, 0, { mode: 'guard' });
  };
  return { g, root, legs, arms: arms.map((a) => a.sh), torso, head, pose, labelY: 6.9, starsY: 6.25 };
}

// ======================================================================
// 🍬 GUMBALL GOLIATH
// ======================================================================
// 紅漆：深淺反光 + 細花紋 + 崩漆
const enamelTex = () => canvasTex('fw2enamel', 128, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#d8222e');
  gr.addColorStop(0.5, '#a3111c');
  gr.addColorStop(1, '#c41a26');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  const r = rng(23);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(60,0,8,0.12)' : 'rgba(255,170,170,0.08)';
    g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 2);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(40,40,48,0.7)';
    g.beginPath();
    g.ellipse(r() * w, r() * h, 2 + r() * 4, 1 + r() * 3, r() * PI, 0, TAU);
    g.fill();
  }
});
// 開口圓筒（糖果帶）
const cylOpen = (r, h) => G(`fw2co${r},${h}`, () => new THREE.CylinderGeometry(r, r, h, 18, 1, true));
// 糖果間（紅白斜紋）
const candyTex = () => canvasTex('fw2candy', 64, 64, (g, w, h) => {
  g.fillStyle = '#fff6f0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0202e';
  for (let i = -2; i < 4; i++) {
    g.beginPath();
    g.moveTo(i * 32, h);
    g.lineTo(i * 32 + 14, h);
    g.lineTo(i * 32 + 14 + 64, 0);
    g.lineTo(i * 32 + 64, 0);
    g.fill();
  }
}, { repeat: [3, 1] });

export function buildGumballGoliathRig() {
  const RED = std(0xffffff, { map: enamelTex(), roughness: 0.22, metalness: 0.15 });
  const RED_D = std(0x6e0a12, { roughness: 0.35, metalness: 0.2 });
  const CHROME = std(0xdfe6ee, { map: metalTex('chrome', '#dfe6ee', '#7a8494', '#ffffff'), metalness: 0.55, roughness: 0.16, emissive: 0x2c3340, emissiveIntensity: 0.5 });
  const GUN = std(0x2b2f38, { map: metalTex('gun', '#2e323b', '#0c0d12', '#7c8494'), metalness: 0.5, roughness: 0.35 });
  const CANDY = std(0xffffff, { map: candyTex(), roughness: 0.3 });
  const GLASS = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, emissive: 0x3a5a70, emissiveIntensity: 0.25, depthWrite: false });
  const GLASS_RIM = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.BackSide, depthWrite: false, emissive: 0x9fd8ff, emissiveIntensity: 0.3 });
  const CRACK = basic(new THREE.Color(1.6, 1.9, 2.2), { transparent: true, opacity: 0.85 });
  const EYE = glowM(0xff1f4a, 4.2);
  const SLOT = glowM(0xff8a1a, 3.4);
  const SUGAR = new THREE.MeshStandardMaterial({ color: 0xff8fd0, emissive: 0xff3aa8, emissiveIntensity: 1.1, roughness: 0.08, transparent: true, opacity: 0.9, flatShading: true });
  const SUGAR2 = new THREE.MeshStandardMaterial({ color: 0x8ff4ff, emissive: 0x22c8ff, emissiveIntensity: 1.1, roughness: 0.08, transparent: true, opacity: 0.9, flatShading: true });
  const KNUCK = new THREE.MeshStandardMaterial({ color: 0xff4a8a, emissive: 0xd0105a, emissiveIntensity: 1.4, roughness: 0.1, flatShading: true });
  const BALL_C = [0xff3a6a, 0xffd23a, 0x3ae0ff, 0x6aff5a, 0xb05aff];
  const BALLS = BALL_C.map((c) => std(c, { emissive: c, emissiveIntensity: 1.0, roughness: 0.18 }));
  const BULB = [glowM(0xffd23a, 3), glowM(0xff3aa8, 3), glowM(0x3ae0ff, 3)];
  const SOCK = std(0x08080c, { roughness: 0.15, metalness: 0.3 });

  const g = new THREE.Group();
  const root = pivot(g);

  // ---------- 腳（粗短機器腳 + 大底座）----------
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.72, 1.5, 0.15);
    const K = kit(hip);
    K.ico(CHROME, 0.28, 0, 0, 0, 1, 1, 1, 1);
    K.ball(RED, 0.42, s * 0.05, -0.32, 0, 0.95, 1.0, 1.0, 16);
    K.box(RED_D, 0.5, 0.12, 0.6, s * 0.05, -0.62, 0, 0, 0, 0, 0.3);
    K.cyl(CHROME, 0.22, 0.24, 0.35, 0, -0.78, 0, 0, 0, 0, 12);
    K.put(RED, latheG('ggshin', [[0.26, 0], [0.34, 0.1], [0.36, 0.35], [0.3, 0.5]], 14), 0, -1.35, 0);
    K.torus(CHROME, 0.33, 0.04, 0, -1.25, 0, PI / 2);
    K.torus(CANDY, 0.36, 0.06, 0, -1.05, 0, PI / 2);
    K.put(CHROME, latheG('ggfoot', [[0.3, 0.22], [0.42, 0.18], [0.55, 0.06], [0.56, 0]], 8), 0, -1.5, 0, 0, PI / 8, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.6;
      K.box(GUN, 0.22, 0.16, 0.42, Math.sin(a) * 0.5, -1.42, -Math.cos(a) * 0.5, 0, -a, 0, 0.3);
      K.spike(CHROME, V(Math.sin(a) * 0.68, -1.42, -Math.cos(a) * 0.68), V(Math.sin(a), -0.3, -Math.cos(a)), 0.08, 0.22, 4);
    }
    K.done();
    return hip;
  });

  // ---------- 機身（上闊下窄，好似大隻佬）----------
  const torso = pivot(root, 0, 1.5, 0.1);
  let crank;
  const TD = 1.75; // 機身厚度
  const chassis = (w0, w1, h, d) => {
    const geo = shapeG([[-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, h * 0.78], [w1 / 2 - 0.15, h], [-w1 / 2 + 0.15, h], [-w1 / 2, h * 0.78]], d, 0.08);
    // UV：用 xy 位置（紋理鋪一次）
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 2.6, p.getY(i) / 2.2);
    return geo;
  };
  {
    const K = kit(torso);
    K.put(RED, chassis(2.0, 2.95, 2.2, TD), 0, 0, 0);
    K.box(CHROME, 2.12, 0.14, TD + 0.14, 0, 0.0, 0, 0, 0, 0, 0.3);
    // 腰間鉻帶 + 上邊鉻帶
    K.box(CHROME, 2.52, 0.13, TD + 0.22, 0, 0.95, 0, 0, 0, 0, 0.3);
    K.box(CHROME, 2.9, 0.12, TD + 0.22, 0, 1.72, 0, 0, 0, 0, 0.3);
    // 前面：鉻框大板 + 鉚釘
    K.box(GUN, 1.7, 0.62, 0.08, 0, 1.33, -TD / 2 - 0.07, 0, 0, 0, 0.2);
    for (let i = 0; i < 10; i++) {
      const x = -1.25 + i * 0.278;
      K.ball(CHROME, 0.035, x, 1.81, -TD / 2 - 0.1, 1, 1, 0.6, 6);
      K.ball(CHROME, 0.035, x * 0.85, 1.04, -TD / 2 - 0.1, 1, 1, 0.6, 6);
    }
    // 出糖口：鉻框 + 發光入面 + 揭板
    K.box(CHROME, 0.9, 0.62, 0.12, 0, 0.45, -TD / 2 - 0.06, 0, 0, 0, 0.25);
    K.box(SLOT, 0.7, 0.42, 0.06, 0, 0.45, -TD / 2 - 0.09);
    K.box(GUN, 0.74, 0.3, 0.05, 0, 0.53, -TD / 2 - 0.16, -0.5, 0, 0, 0.2);
    // 心口：鉻大錶 + 燈
    K.cyl(CHROME, 0.27, 0.27, 0.1, 0, 1.33, -TD / 2 - 0.12, PI / 2, 0, 0, 20);
    K.cyl(SOCK, 0.22, 0.22, 0.06, 0, 1.33, -TD / 2 - 0.16, PI / 2, 0, 0, 20);
    K.box(SLOT, 0.03, 0.2, 0.02, 0.05, 1.38, -TD / 2 - 0.2, 0, 0, -0.6);
    for (const s of [-1, 1]) {
      K.cyl(CHROME, 0.11, 0.11, 0.08, s * 0.55, 1.42, -TD / 2 - 0.12, PI / 2, 0, 0, 12);
      K.ball(BULB[s < 0 ? 0 : 2], 0.085, s * 0.55, 1.42, -TD / 2 - 0.16, 1, 1, 0.8, 10);
      for (let i = 0; i < 2; i++) K.box(CHROME, 0.28, 0.045, 0.04, s * 0.55, 1.22 - i * 0.09, -TD / 2 - 0.12, 0, 0, 0, 0.3);
    }
    // 背：兩個糖罐 + 喉
    for (const s of [-1, 1]) {
      K.cyl(GLASS, 0.3, 0.3, 1.0, s * 0.6, 1.25, TD / 2 + 0.3, 0, 0, 0, 14);
      K.cyl(BALLS[s < 0 ? 0 : 2], 0.24, 0.24, 0.7, s * 0.6, 1.1, TD / 2 + 0.3, 0, 0, 0, 12);
      K.cyl(CHROME, 0.33, 0.33, 0.1, s * 0.6, 1.77, TD / 2 + 0.3, 0, 0, 0, 14);
      K.cyl(CHROME, 0.33, 0.33, 0.1, s * 0.6, 0.73, TD / 2 + 0.3, 0, 0, 0, 14);
      K.raw(CHROME, taperTube([V(s * 0.6, 1.82, TD / 2 + 0.3), V(s * 0.55, 2.15, TD / 2 + 0.1), V(s * 0.35, 2.25, 0.4)], [0.07, 0.07], 8, 10));
    }
    // 背脊糖晶
    for (let i = 0; i < 5; i++) {
      const x = -0.7 + i * 0.35;
      K.crystal(i % 2 ? SUGAR2 : SUGAR, V(x, 2.1, 0.45), V((x / 1.2) * 0.5, 1, 0.7), 0.13, 0.55 + (i % 3) * 0.15);
    }
    K.done();
    crank = pivot(torso, -1.12, 0.55, 0.15);
    const Kc = kit(crank);
    Kc.cyl(CHROME, 0.28, 0.28, 0.12, 0, 0, 0, 0, 0, PI / 2, 16);
    Kc.cyl(GUN, 0.12, 0.12, 0.2, -0.08, 0, 0, 0, 0, PI / 2, 10);
    Kc.box(CHROME, 0.08, 0.75, 0.15, -0.16, -0.32, 0, 0, 0, 0, 0.3);
    Kc.cyl(RED_D, 0.07, 0.07, 0.3, -0.3, -0.66, 0, 0, 0, PI / 2, 8);
    Kc.ball(CANDY, 0.11, -0.46, -0.66, 0, 1, 1, 1, 10);
    Kc.done();
  }

  // ---------- 頭：入錢機（縮喺兩個膊頭中間）+ 爆裂玻璃波波 ----------
  const head = pivot(torso, 0, 2.08, -0.25);
  const DOME_Y = 1.25;
  const DR = 0.8;
  {
    const K = kit(head);
    K.box(GUN, 1.35, 0.75, 1.1, 0, 0.3, 0, 0, 0, 0, 0.2);
    K.box(CHROME, 1.4, 0.1, 1.15, 0, -0.04, 0, 0, 0, 0, 0.3);
    // 黑玻璃眼罩 + 兩條好嬲嘅紅眼 + V 字鉻眉
    K.box(SOCK, 1.2, 0.26, 0.06, 0, 0.42, -0.56, 0, 0, 0, 0.3);
    for (const s of [-1, 1]) {
      K.box(CHROME, 0.66, 0.15, 0.16, s * 0.33, 0.62, -0.58, 0, 0, s * 0.3, 0.3);
      K.put(EYE, shapeG([[s * 0.06, 0.02], [s * 0.48, 0.12], [s * 0.46, 0.0], [s * 0.1, -0.06]], 0.04), 0, 0.42, -0.6);
      for (let i = 0; i < 3; i++) K.box(CHROME, 0.04, 0.42, 0.06, s * 0.69, 0.3, -0.3 + i * 0.25, 0, 0, 0, 0.3);
    }
    // 入錢位口：發光 + 鋸齒
    K.box(CHROME, 0.78, 0.22, 0.1, 0, 0.12, -0.56, 0, 0, 0, 0.35);
    K.box(SLOT, 0.62, 0.08, 0.05, 0, 0.12, -0.6);
    for (let i = 0; i < 7; i++) {
      const x = -0.27 + i * 0.09;
      K.cone(CHROME, 0.03, 0.08, x, 0.18, -0.62, PI, 0, 0, 4);
      K.cone(CHROME, 0.03, 0.08, x + 0.045, 0.06, -0.62, 0, 0, 0, 4);
    }
    K.cyl(CHROME, DR * 0.82, DR * 0.95, 0.24, 0, 0.75, 0, 0, 0, 0, 24);
    K.torus(CHROME, DR * 0.9, 0.06, 0, 0.87, 0, PI / 2, 0, 0, TAU, 32);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      K.spike(CHROME, V(Math.sin(a) * DR * 0.93, 0.87, Math.cos(a) * DR * 0.93), V(Math.sin(a), 0.3, Math.cos(a)), 0.05, 0.2, 4);
    }
    K.put(CHROME, latheG('ggcap', [[0.4, 0], [0.32, 0.12], [0.16, 0.2], [0.08, 0.32], [0.0, 0.34]], 16), 0, DOME_Y + DR - 0.1, 0);
    K.ball(GLASS, DR, 0, DOME_Y, 0, 1, 1, 1, 32);
    K.ball(GLASS_RIM, DR * 1.01, 0, DOME_Y, 0, 1, 1, 1, 24);
    K.done();
    // 玻璃裂紋（前面一個蛛網 + 兩條長裂）
    const cr = kit(pivot(head, 0, DOME_Y, 0));
    const R2 = DR + 0.004;
    const line = (pts, w) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const l = Math.hypot(x1 - x0, y1 - y0);
        const nx = (-(y1 - y0) / l) * w, ny = ((x1 - x0) / l) * w;
        cr.raw(CRACK, wrapFront(shapeG([[x0 + nx, y0 + ny], [x1 + nx * 0.5, y1 + ny * 0.5], [x1 - nx * 0.5, y1 - ny * 0.5], [x0 - nx, y0 - ny]], 0.005), R2, R2, R2, 0));
      }
    };
    const c0 = [-0.25, 0.2];
    const r3 = rng(31);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + r3() * 0.4;
      const L = 0.22 + r3() * 0.3;
      line([c0, [c0[0] + Math.cos(a) * L * 0.5, c0[1] + Math.sin(a) * L * 0.5 + 0.02], [c0[0] + Math.cos(a) * L, c0[1] + Math.sin(a) * L]], 0.009);
    }
    for (let k = 0; k < 2; k++) {
      const rr = 0.08 + k * 0.09;
      const ring = [];
      for (let i = 0; i <= 7; i++) ring.push([c0[0] + Math.cos(i * 0.9) * rr, c0[1] + Math.sin(i * 0.9) * rr]);
      line(ring, 0.007);
    }
    line([[-0.05, 0.3], [0.15, 0.45], [0.3, 0.42], [0.45, 0.55]], 0.008);
    line([[-0.35, 0.05], [-0.4, -0.2], [-0.5, -0.32]], 0.008);
    cr.done(false);
  }
  // 波波（每種顏色一舊，各自震）
  const balls = BALLS.map((m, ci) => {
    const p = pivot(head, 0, DOME_Y, 0);
    const K = kit(p);
    const r = rng(100 + ci * 13);
    for (let i = 0; i < 6; i++) {
      let x, y, z;
      do {
        x = (r() * 2 - 1) * 0.6;
        y = (r() * 2 - 1) * 0.6 - 0.12;
        z = (r() * 2 - 1) * 0.6;
      } while (x * x + y * y + z * z > 0.36 || y > 0.35);
      K.ball(m, 0.15 + r() * 0.05, x, y, z, 1, 1, 1, 12);
    }
    K.done(false);
    return p;
  });
  const beacon = pivot(head, 0, DOME_Y + DR + 0.26, 0);
  {
    const K = kit(beacon);
    K.cyl(CHROME, 0.05, 0.05, 0.1, 0, 0, 0, 0, 0, 0, 8);
    K.ball(EYE, 0.1, 0, 0.1, 0, 1, 1.2, 1, 12);
    K.spike(CHROME, V(0, 0.18, 0), V(0, 1, 0), 0.035, 0.3, 4);
    K.done();
  }

  // ---------- 大手（左：糖晶指節大拳；右：三管波波機關炮）----------
  let muzzle = null;
  let barrel = null;
  let spin = null;
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.55, 1.75, 0);
    const K = kit(sh);
    // 膊甲（紅漆半球 + 鉻邊 + 糖晶尖刺）
    K.ball(RED, 0.68, s * 0.12, 0.15, 0, 1, 0.8, 1.05, 18);
    K.torus(CHROME, 0.64, 0.055, s * 0.12, -0.02, 0, PI / 2, 0, 0, TAU, 28);
    K.ball(CHROME, 0.32, 0, -0.12, 0, 1, 1, 1, 12);
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 1.8;
      K.crystal(i % 2 ? SUGAR2 : SUGAR, V(s * (0.25 + Math.abs(Math.sin(a)) * 0.05), 0.55, Math.sin(a) * 0.42), V(s * (0.35 + i * 0.06), 1, Math.sin(a) * 0.45), 0.15, 0.62 + (i === 2 ? 0.45 : 0) + (i % 2) * 0.12);
    }
    // 上臂：粗鉻活塞 + 油壓喉
    K.limb(CHROME, V(0, -0.1, 0), V(s * 0.1, -1.0, -0.05), 0.24, 0.2, 12);
    K.limb(GUN, V(s * 0.24, -0.2, 0.15), V(s * 0.24, -1.0, 0.12), 0.07, 0.07, 6);
    K.ico(CHROME, 0.3, s * 0.1, -1.08, -0.05, 1, 1, 1, 1);
    // 前臂：大紅護甲（愈落愈粗）+ 糖果帶 + 尖刺
    K.put(RED, latheG('ggarm2', [[0.3, 1.0], [0.4, 0.85], [0.52, 0.4], [0.56, 0.1], [0.5, 0]], 10), s * 0.1, -2.25, -0.05);
    K.torus(CHROME, 0.42, 0.05, s * 0.1, -1.4, -0.05, PI / 2);
    K.put(CANDY, cylOpen(0.555, 0.2), s * 0.1, -1.85, -0.05);
    K.torus(CHROME, 0.56, 0.05, s * 0.1, -2.22, -0.05, PI / 2);
    for (let i = 0; i < 3; i++) K.spike(CHROME, V(s * 0.55, -1.6 - i * 0.2, -0.05 + (i - 1) * 0.2), V(s, 0.2, 0), 0.07, 0.28, 4);
    if (s < 0) {
      // 糖晶指節大拳
      K.box(RED_D, 1.0, 0.8, 0.95, s * 0.1, -2.62, -0.05, 0, 0, 0, 0.25);
      K.box(CHROME, 1.03, 0.13, 0.98, s * 0.1, -2.28, -0.05, 0, 0, 0, 0.3);
      for (let i = 0; i < 4; i++) {
        const z = -0.38 + i * 0.25;
        K.crystal(KNUCK, V(s * 0.1, -2.95, z), V(0, -1, -0.35), 0.13, 0.42);
        K.crystal(KNUCK, V(s * 0.1 + 0.05, -2.75, z - 0.42 + (i === 0 ? 0 : 0)), V(0, -0.2, -1), 0.09, 0.3);
      }
      K.box(RED_D, 0.3, 0.45, 0.3, s * 0.1 + 0.5, -2.55, -0.35, 0, 0, -0.3, 0.3); // 拇指
      K.done();
    } else {
      K.done();
      // 三管機關炮（成支會後座；三條炮管會轉）
      barrel = pivot(sh, s * 0.1, -2.25, -0.05);
      const Kb = kit(barrel);
      Kb.cyl(GUN, 0.44, 0.5, 0.42, 0, -0.18, 0, 0, 0, 0, 16);
      Kb.torus(CHROME, 0.47, 0.05, 0, -0.38, 0, PI / 2);
      Kb.ball(GLASS, 0.26, 0.4, -0.1, 0.3, 1, 1, 1, 14);
      Kb.ball(BALLS[1], 0.1, 0.38, -0.15, 0.3, 1, 1, 1, 8);
      Kb.ball(BALLS[0], 0.09, 0.46, -0.06, 0.24, 1, 1, 1, 8);
      Kb.ball(BALLS[3], 0.09, 0.36, -0.04, 0.38, 1, 1, 1, 8);
      Kb.done();
      spin = pivot(barrel, 0, -0.4, 0);
      const Ks = kit(spin);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        const x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2;
        Ks.cyl(CHROME, 0.12, 0.13, 0.85, x, -0.42, z, 0, 0, 0, 10);
        Ks.cyl(SLOT, 0.075, 0.075, 0.02, x, -0.86, z, 0, 0, 0, 10);
      }
      Ks.put(CANDY, cylOpen(0.36, 0.14), 0, -0.3, 0);
      Ks.cyl(GUN, 0.36, 0.36, 0.1, 0, -0.7, 0, 0, 0, 0, 14);
      Ks.done();
      muzzle = pivot(barrel, 0, -1.3, 0);
    }
    sh.rotation.z = s * 0.14;
    return sh;
  });
  // 開炮火光
  const flashM = basic(0xff7ad0, { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flash = skip(new THREE.Mesh(G('fw2flash', () => new THREE.IcosahedronGeometry(0.4, 1)), flashM));
  muzzle.add(flash);

  const st = { attack: 0 };
  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    const amp = 0.02 + moving * 0.05 + chase * 0.03;
    balls.forEach((p, i) => {
      p.position.set(Math.sin(t * (7 + i) + i * 2) * amp, DOME_Y + Math.abs(Math.sin(t * (9 + i * 1.3) + i)) * amp * 1.4, Math.cos(t * (6 + i) + i) * amp);
      p.rotation.y = Math.sin(t * 0.6 + i) * 0.4;
    });
    crank.rotation.x = t * (1.2 + chase * 3.5);
    head.rotation.y = Math.sin(t * 0.5) * 0.25 * (1 - chase * 0.6);
    head.rotation.x = chase * 0.1;
    EYE.emissiveIntensity = 3.8 + Math.sin(t * 6) * 0.6 * (0.3 + chase) + chase * 2;
    SLOT.emissiveIntensity = 2.8 + Math.sin(t * 2.3) * 0.6;
    beacon.rotation.y = t * 3;
    const atk = Math.max(st.attack, chase);
    const ph = (t * 0.9) % 1;
    const fire = atk * Math.max(0, 1 - ph * 5);
    arms[1].rotation.x += -atk * 1.25;
    arms[0].rotation.x += -atk * (0.4 + Math.sin(t * 2.2) * 0.6);
    barrel.position.y = -2.25 + fire * 0.25;
    spin.rotation.y = t * (2 + atk * 14);
    flash.scale.setScalar(0.4 + fire * 1.4);
    flashM.opacity = fire * 0.9;
    flash.visible = fire > 0.01;
  };
  g.userData.extra(0, 0);
  const pose = (mode, t = 0) => {
    st.attack = mode === 'sig' ? 1 : 0;
    if (st.attack) g.userData.extra(t, 0, { mode: 'guard' });
  };
  return { g, root, legs, arms, torso, head, pose, labelY: 7.0, starsY: 6.35 };
}

// ======================================================================
// 🧌 GRUMBLEFROST TROLL
// ======================================================================
// 長毛：藍白一條條
const furTex = () => canvasTex('fw2fur', 128, 128, (g, w, h) => {
  g.fillStyle = '#8fb4d8';
  g.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let i = 0; i < 420; i++) {
    const x = r() * w, y = r() * h, l = 8 + r() * 18;
    const c = r();
    g.strokeStyle = c < 0.35 ? 'rgba(40,70,120,0.45)' : c < 0.75 ? 'rgba(220,238,255,0.5)' : 'rgba(120,160,210,0.5)';
    g.lineWidth = 1 + r() * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (r() - 0.5) * 6, y + l * 0.5, x + (r() - 0.5) * 8, y + l);
    g.stroke();
  }
}, { repeat: [2, 2] });
// 灰石皮
const stoneSkinTex = () => canvasTex('fw2skin', 128, 128, (g, w, h) => {
  g.fillStyle = '#7c8088';
  g.fillRect(0, 0, w, h);
  const r = rng(55);
  for (let i = 0; i < 160; i++) {
    const x = r() * w, y = r() * h, rr = 2 + r() * 9;
    g.fillStyle = r() < 0.5 ? `rgba(40,42,50,${0.15 + r() * 0.2})` : `rgba(190,195,205,${0.1 + r() * 0.15})`;
    g.beginPath();
    g.ellipse(x, y, rr, rr * (0.5 + r() * 0.5), r() * PI, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(30,30,36,0.55)';
  for (let c = 0; c < 10; c++) {
    let x = r() * w, y = r() * h;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) g.lineTo((x += (r() - 0.5) * 20), (y += (r() - 0.5) * 20));
    g.stroke();
  }
});
// 爛頸巾：紅綠格仔 + 補丁
const tartanTex = () => canvasTex('fw2tartan', 128, 64, (g, w, h) => {
  g.fillStyle = '#7a1418';
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = 'rgba(20,70,40,0.8)';
    g.fillRect(x, 0, 12, h);
    g.fillStyle = 'rgba(230,200,120,0.6)';
    g.fillRect(x + 14, 0, 2, h);
  }
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = 'rgba(20,70,40,0.6)';
    g.fillRect(0, y, w, 10);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, y + 12, w, 2);
  }
  // 補丁（啡色 + 縫線）
  for (const [x, y, c] of [[20, 20, '#6b4a2a'], [84, 34, '#3a4a6a']]) {
    g.fillStyle = c;
    g.fillRect(x, y, 22, 18);
    g.strokeStyle = '#e8d8b0';
    g.setLineDash([3, 3]);
    g.lineWidth = 1.5;
    g.strokeRect(x + 2, y + 2, 18, 14);
    g.setLineDash([]);
  }
}, { repeat: [3, 1] });
const woodTex = () => canvasTex('fw2wood', 64, 128, (g, w, h) => {
  g.fillStyle = '#5a3a22';
  g.fillRect(0, 0, w, h);
  const r = rng(13);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(30,16,6,0.35)' : 'rgba(150,100,60,0.25)';
    g.fillRect(r() * w, 0, 1 + r() * 3, h);
  }
});

export function buildGrumblefrostRig() {
  const FUR = std(0xffffff, { map: furTex(), roughness: 0.95 });
  const FUR_L = std(0xe6f2ff, { map: furTex(), roughness: 0.95, emissive: 0x2a4a70, emissiveIntensity: 0.25 });
  const SKIN = std(0xffffff, { map: stoneSkinTex(), roughness: 0.85 });
  const SKIN_D = std(0xb4bac4, { map: stoneSkinTex(), roughness: 0.9 });
  const BONE = std(0xe8e0c8, { roughness: 0.5 });
  const ICEC = new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x3aa8e8, emissiveIntensity: 0.7, roughness: 0.06, transparent: true, opacity: 0.85, flatShading: true });
  const EYE = glowM(0x5ff4ff, 4.5);
  const SOCK = std(0x0a0c12, { roughness: 0.8 });
  const MOUTH = std(0x1a0c10, { roughness: 0.8, emissive: 0x0a3050, emissiveIntensity: 0.4 });
  const IRON = std(0x3b3f48, { map: metalTex('iron2', '#3f434c', '#14161c', '#8a909c'), metalness: 0.45, roughness: 0.5 });
  const RUST = std(0x6a4a3a, { metalness: 0.3, roughness: 0.7 });
  const BLADE = std(0xb4c0d0, { map: metalTex('blade', '#b4c0d0', '#3a4250', '#ffffff'), metalness: 0.3, roughness: 0.4, emissive: 0x2a4058, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  const FROST = std(0xf4fbff, { roughness: 0.6, emissive: 0x6a9ac8, emissiveIntensity: 0.25 });
  const WOOD = std(0xffffff, { map: woodTex(), roughness: 0.85 });
  const SCARF = std(0xffffff, { map: tartanTex(), roughness: 0.9, side: THREE.DoubleSide });

  const g = new THREE.Group();
  const root = pivot(g);
  // 毛撮：幾條尖錐由 pos 向 dir 散開
  const tuft = (K, mat, pos, dir, len, r = 0.1, n = 3, seed = 1) => {
    const rr = rng(seed);
    for (let i = 0; i < n; i++) {
      const d = dir.clone().normalize().add(V((rr() - 0.5) * 0.6, (rr() - 0.5) * 0.4, (rr() - 0.5) * 0.6));
      K.spike(mat, pos.clone().add(V((rr() - 0.5) * 0.12, (rr() - 0.5) * 0.12, (rr() - 0.5) * 0.12)), d, r * (0.7 + rr() * 0.5), len * (0.7 + rr() * 0.5), 4);
    }
  };

  // ---------- 腳 ----------
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.62, 1.35, 0.35);
    const K = kit(hip);
    K.put(FUR, rockG(0.5, 0.62, 0.52, 3 + s, 0.14), s * 0.05, -0.35, 0);
    K.put(FUR, rockG(0.4, 0.46, 0.42, 5 + s, 0.14), 0, -0.85, 0.05);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      tuft(K, i % 2 ? FUR : FUR_L, V(Math.sin(a) * 0.36, -0.98, Math.cos(a) * 0.36 + 0.05), V(Math.sin(a) * 0.5, -1, Math.cos(a) * 0.5), 0.32, 0.09, 1, i + s * 10);
    }
    K.put(SKIN, rockG(0.44, 0.22, 0.62, 7 + s, 0.12), 0, -1.17, -0.15);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.24;
      K.put(SKIN_D, rockG(0.13, 0.12, 0.16, 9 + i, 0.15, 1), x, -1.24, -0.68);
      K.raw(BONE, taperTube([V(x, -1.2, -0.78), V(x * 1.1, -1.22, -0.95), V(x * 1.15, -1.33, -1.04)], [0.07, 0.01], 6, 8));
    }
    K.spike(BONE, V(0, -1.2, 0.4), V(0, -0.3, 1), 0.06, 0.2, 4);
    K.done();
    return hip;
  });

  // ---------- 身（駝背，背脊有大毛駝峰）----------
  const torso = pivot(root, 0, 1.35, 0.35);
  {
    const K = kit(torso);
    K.put(FUR, rockG(0.95, 0.72, 0.82, 11, 0.12), 0, 0.35, 0);
    K.put(FUR, rockG(1.28, 1.0, 1.0, 12, 0.12), 0, 1.2, -0.2, 0.35, 0, 0);
    K.put(FUR_L, rockG(1.1, 0.82, 0.95, 13, 0.16), 0, 1.92, 0.3, 0.2, 0, 0);
    // 心口一塊露出嘅石皮（有裂）
    K.put(SKIN_D, rockG(0.7, 0.55, 0.3, 14, 0.15), 0, 1.05, -1.0, 0.25, 0, 0);
    // 背脊亂毛 + 冰塊
    const r = rng(21);
    for (let i = 0; i < 26; i++) {
      const a = (r() - 0.5) * 2.6;
      const y = 1.3 + r() * 1.25;
      const pos = V(Math.sin(a) * 1.05, y, 0.25 + Math.cos(a) * 0.75);
      tuft(K, i % 3 ? FUR : FUR_L, pos, V(Math.sin(a) * 0.8, 0.5 + r() * 0.5, 0.5 + Math.cos(a)), 0.45, 0.12, 2, i + 30);
    }
    for (let i = 0; i < 9; i++) {
      const a = (r() - 0.5) * 2.4;
      const pos = V(Math.sin(a) * 1.0, 1.7 + r() * 0.8, 0.35 + Math.cos(a) * 0.7);
      K.crystal(ICEC, pos, V(Math.sin(a) * 0.6, 1, Math.cos(a) * 0.5), 0.1 + r() * 0.06, 0.3 + r() * 0.35);
    }
    // 肚底亂毛
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      tuft(K, FUR, V(Math.sin(a) * 0.85, 0.0, Math.cos(a) * 0.7), V(Math.sin(a) * 0.4, -1, Math.cos(a) * 0.4), 0.35, 0.1, 1, i + 70);
    }
    // 凍住嘅鐵鏈：由左膊斜落右腰
    const A = V(-1.0, 2.0, -0.55);
    const Bp = V(0.9, 0.45, -0.75);
    for (let i = 0; i <= 9; i++) {
      const p = A.clone().lerp(Bp, i / 9);
      p.z -= Math.sin((i / 9) * PI) * 0.35;
      K.torus(i % 4 === 2 ? RUST : IRON, 0.11, 0.035, p.x, p.y, p.z, i % 2 ? 0 : PI / 2, 0, -0.9, TAU, 12);
      if (i % 3 === 1) K.crystal(ICEC, p.clone().add(V(0, -0.05, -0.05)), V(0, -1, -0.2), 0.05, 0.22);
    }
    // 爛頸巾：一圈 + 兩條吊落嚟（尾爛咗）
    K.put(SCARF, G('fw2scarfring', () => new THREE.TorusGeometry(0.62, 0.2, 10, 24)), 0, 1.92, -0.72, PI / 2 - 0.5, 0, 0, [1, 1, 0.8]);
    const strip = (x, y, z, len, rz, seed) => {
      const pts = [[-0.14, 0], [0.14, 0]];
      const rr = rng(seed);
      pts.push([0.15, -len]);
      for (let i = 1; i < 5; i++) pts.push([0.14 - (i / 5) * 0.28, -len + (i % 2 ? 0.12 + rr() * 0.08 : 0)]);
      pts.push([-0.15, -len + 0.05]);
      K.put(SCARF, shapeG(pts, 0.05), x, y, z, 0.2, 0.1, rz);
    };
    strip(-0.32, 1.75, -1.25, 1.0, 0.12, 3);
    strip(-0.08, 1.7, -1.22, 0.75, -0.05, 4);
    K.box(RUST, 0.16, 0.14, 0.06, -0.34, 1.35, -1.33, 0.2, 0, 0.1, 0.2); // 補丁
    K.done();
  }

  // ---------- 頭（向前伸、好低）----------
  const head = pivot(torso, 0, 1.78, -1.1);
  let jaw;
  {
    const K = kit(head);
    K.put(SKIN, rockG(0.55, 0.48, 0.55, 21, 0.12), 0, 0.22, 0);
    // 粗眉骨（好凸）
    K.put(SKIN_D, rockG(0.62, 0.19, 0.28, 22, 0.18), 0, 0.42, -0.38, -0.2, 0, 0);
    for (const s of [-1, 1]) {
      K.put(SOCK, rockG(0.14, 0.09, 0.08, 23, 0.1, 1), s * 0.21, 0.29, -0.5);
      K.ball(EYE, 0.09, s * 0.21, 0.29, -0.56, 1.3, 0.6, 0.5, 10);
      // 耳（尖、垂低）
      K.raw(SKIN, taperTube([V(s * 0.45, 0.3, 0.05), V(s * 0.75, 0.32, 0.15), V(s * 0.98, 0.18, 0.3)], [0.13, 0.01], 6, 8, { flatX: 0.45 }));
      // 面頰
      K.put(SKIN, rockG(0.2, 0.18, 0.2, 24 + s, 0.15, 1), s * 0.33, 0.08, -0.35);
      // 眉骨上面嘅霜晶
      K.crystal(ICEC, V(s * 0.38, 0.5, -0.3), V(s * 0.6, 1, -0.2), 0.05, 0.22);
    }
    // 大蒜頭鼻
    K.put(SKIN, rockG(0.17, 0.2, 0.2, 26, 0.15, 1), 0, 0.18, -0.62, -0.3, 0, 0);
    // 頭頂同後面嘅亂毛
    const r = rng(41);
    for (let i = 0; i < 14; i++) {
      const a = (r() - 0.5) * 3.4;
      tuft(K, i % 2 ? FUR_L : FUR, V(Math.sin(a) * 0.42, 0.52 + r() * 0.12, 0.05 + Math.cos(a) * 0.35), V(Math.sin(a) * 0.6, 0.7, 0.8), 0.42, 0.1, 2, i + 90);
    }
    K.done();
    // 下巴（大地包天 + 獠牙 + 冰柱鬍鬚）
    jaw = pivot(head, 0, 0.05, -0.05);
    const J = kit(jaw);
    J.put(SKIN, rockG(0.5, 0.22, 0.5, 27, 0.12), 0, -0.1, -0.28);
    J.put(MOUTH, rockG(0.38, 0.08, 0.3, 28, 0.05, 1), 0, 0.02, -0.38);
    for (const s of [-1, 1]) {
      J.raw(BONE, taperTube([V(s * 0.27, -0.02, -0.62), V(s * 0.31, 0.2, -0.7), V(s * 0.36, 0.38, -0.62)], [0.075, 0.012], 7, 10));
      for (let i = 0; i < 2; i++) J.cone(BONE, 0.03, 0.09, s * (0.08 + i * 0.08), 0.04, -0.68, 0, 0, 0, 4);
    }
    const rb = rng(61);
    for (let i = 0; i < 11; i++) {
      const x = (i / 10 - 0.5) * 0.75;
      const len = 0.25 + (1 - Math.abs(x) * 2) * 0.45 + rb() * 0.15;
      J.crystal(ICEC, V(x, -0.22, -0.45 + Math.abs(x) * 0.3), V(x * 0.3, -1, -0.15), 0.05 + rb() * 0.03, len);
    }
    J.done();
  }

  // ---------- 長手（右手揸住大鐵雪鏟）----------
  let shovel = null;
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.25, 1.7, -0.15);
    const K = kit(sh);
    K.put(FUR_L, rockG(0.58, 0.55, 0.58, 31 + s, 0.15), s * 0.05, 0.05, 0);
    K.put(FUR, rockG(0.42, 0.75, 0.45, 33 + s, 0.14), s * 0.1, -0.62, 0);
    tuft(K, FUR, V(s * 0.15, -1.15, 0.25), V(s * 0.3, -0.6, 1), 0.4, 0.12, 3, 40 + s);
    K.put(FUR, rockG(0.4, 0.66, 0.42, 35 + s, 0.14), s * 0.12, -1.55, -0.05);
    // 手腕鐵扣 + 斷鏈
    K.cyl(IRON, 0.36, 0.36, 0.26, s * 0.12, -2.02, -0.05, 0, 0, 0, 12);
    K.torus(RUST, 0.36, 0.04, s * 0.12, -1.9, -0.05, PI / 2);
    for (let i = 0; i < 4; i++) K.torus(i === 2 ? RUST : IRON, 0.09, 0.03, s * 0.42, -2.1 - i * 0.15, 0.05, 0, i % 2 ? PI / 2 : 0, 0, TAU, 10);
    // 石手 + 手指 + 爪
    K.put(SKIN, rockG(0.36, 0.34, 0.4, 37 + s, 0.14), s * 0.12, -2.35, -0.05);
    for (let i = 0; i < 3; i++) {
      const z = -0.25 + i * 0.2;
      K.put(SKIN_D, rockG(0.11, 0.18, 0.11, 40 + i, 0.15, 1), s * 0.05, -2.62, z - 0.1);
      K.raw(BONE, taperTube([V(s * 0.05, -2.75, z - 0.12), V(s * 0.05, -2.86, z - 0.22), V(s * 0.03, -2.85, z - 0.32)], [0.05, 0.008], 5, 6));
    }
    K.done();
    if (s > 0) {
      // 大鐵雪鏟：柄穿過拳頭，向上向前，鏟喺頭隔籬
      shovel = pivot(sh, s * 0.12, -2.4, -0.1);
      shovel.rotation.set(-0.35, 0, -0.5);
      const Ks = kit(shovel);
      Ks.cyl(WOOD, 0.08, 0.09, 3.0, 0, 0.9, 0, 0, 0, 0, 8);
      Ks.box(WOOD, 0.5, 0.1, 0.12, 0, -0.62, 0, 0, 0, 0, 0.3); // T 柄
      for (const y of [-0.2, 0.5, 1.6]) Ks.cyl(IRON, 0.11, 0.11, 0.12, 0, y, 0, 0, 0, 0, 8);
      // 鏟頭（爛邊）
      const BY2 = 2.75;
      Ks.cyl(IRON, 0.09, 0.14, 0.4, 0, BY2 - 0.4, 0, 0, 0, 0, 8);
      const blade = [[-0.5, 0], [0.5, 0], [0.55, 0.9], [0.4, 1.02], [0.3, 0.92], [0.18, 1.08], [0.02, 0.98], [-0.12, 1.06], [-0.3, 0.95], [-0.42, 1.05], [-0.56, 0.88]];
      Ks.put(BLADE, shapeG(blade, 0.06, 0.02), 0, BY2 - 0.2, 0, 0.15, 0, 0);
      Ks.put(RUST, shapeG([[-0.52, 0], [0.52, 0], [0.5, 0.1], [-0.5, 0.1]], 0.1), 0, BY2 - 0.2, 0, 0.15, 0, 0);
      for (let i = 0; i < 4; i++) Ks.ball(IRON, 0.035, -0.3 + i * 0.2, BY2 - 0.12, -0.05, 1, 1, 0.6, 6);
      // 霜 + 冰柱
      Ks.put(FROST, rockG(0.4, 0.08, 0.1, 50, 0.3, 1), 0.1, BY2 + 0.68, -0.08, 0.15, 0, 0);
      for (let i = 0; i < 4; i++) Ks.crystal(ICEC, V(-0.55, BY2 + 0.1 + i * 0.2, 0), V(-1, -0.3, 0), 0.04, 0.2 + (i % 2) * 0.1);
      Ks.done();
    }
    sh.rotation.z = s * 0.18;
    return sh;
  });

  // ---------- 冷氣（由口度呼出嚟）----------
  const breath = makePoints(18, { color: 0xdff4ff, size: 0.5, map: puffTex(), opacity: 0.55, additive: false, seed: 4 });
  head.add(breath.points);

  const st = { attack: 0 };
  g.userData.extra = (t, moving = 0, b) => {
    const chase = Math.max(st.attack, moving > 0.8 || b?.mode === 'chase' ? 1 : 0);
    // 頭：嬲嬲咁左右望，追緊向前伸
    head.rotation.y = Math.sin(t * 0.6) * 0.3 * (1 - chase * 0.7);
    head.rotation.x = Math.sin(t * 1.1) * 0.04 + chase * 0.15;
    jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.4)) * 0.1 + chase * (0.25 + Math.sin(t * 9) * 0.08);
    // 雪鏟：追緊舉高大力斬落嚟
    const chop = chase * Math.pow(Math.max(0, Math.sin(t * 2.4)), 2);
    arms[1].rotation.x += -0.35 - chase * (1.2 + chop * 1.1);
    arms[0].rotation.x += -0.1;
    EYE.emissiveIntensity = 4 + Math.sin(t * 2.2) * 0.6 + chase * 2;
    // 呼氣：一嚿嚿白霧
    for (let i = 0; i < breath.n; i++) {
      const [o, a, r2, h] = breath.seed[i];
      const u = (o + t * 0.55) % 1;
      breath.pos[i * 3] = (a - 0.5) * 0.3 * (1 + u * 2);
      breath.pos[i * 3 + 1] = 0.0 + u * 0.5 + (h - 0.5) * 0.1;
      breath.pos[i * 3 + 2] = -0.75 - u * (0.8 + r2 * 0.6);
    }
    breath.geo.attributes.position.needsUpdate = true;
    breath.mat.opacity = 0.35 + chase * 0.3;
  };
  g.userData.extra(0, 0);
  const pose = (mode, t = 0) => {
    st.attack = mode === 'sig' ? 1 : 0;
    if (st.attack) g.userData.extra(t, 0, { mode: 'guard' });
  };
  return { g, root, legs, arms, torso, head, pose, labelY: 5.8, starsY: 5.2 };
}

// ======================================================================
// 🐉 GLACIUS THE FROST DRAGON
// ======================================================================
// rig.dragon：俾打 Boss 嘅邏輯叫（xmasBiomes.js 冰龍戰；Admin Abuse Robot Krampus 劇情都用，唔好改名）
//   setFly(k) 0..1：翼打開 + 拍（extra 入面郁）、腳收起
//   setBreath(k) 0..1：開口 + 噴霜（沿 -z，k=1 大約 12 單位長）
//   setTired(k) 0..1：頭垂到地、翼垂低、喘氣
//   setCurse(n)：n = 3..0 剩幾粒 Krampus 詛咒碎晶（0 = 胸口、1 = 頸、2 = 背；>= n 嘅收埋）；n > 0 身上有紫紅裂紋
//   setFreed(k) 0..1：詛咒色走晒，冰變光藍白 + 閃閃
//   roar(k) 0..1：頭舉高 + 開大口
//   mouth / heart：Object3D（噴霜起點；胸口碎晶位置）
// 鱗片：一塊塊菱形晶鱗（紋理 + 發光縫）；翼：真骨（上臂、前臂、4 隻手指）+ 波浪邊半透明發光膜
const scaleTex = () => canvasTex('fw2scale', 256, 256, (g, w, h) => {
  g.fillStyle = '#7fb8e6';
  g.fillRect(0, 0, w, h);
  const n = 8;
  const cw = w / n;
  const ch = h / n;
  for (let j = -1; j <= n; j++)
    for (let i = -1; i <= n; i++) {
      const cx = (i + (j % 2 ? 0.5 : 0)) * cw;
      const cy = j * ch;
      const gr = g.createLinearGradient(cx, cy - ch * 0.6, cx, cy + ch * 0.6);
      gr.addColorStop(0, '#e6f6ff');
      gr.addColorStop(0.45, '#9ccff2');
      gr.addColorStop(1, '#3f78b8');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(cx, cy - ch * 0.62);
      g.lineTo(cx + cw * 0.5, cy);
      g.lineTo(cx, cy + ch * 0.62);
      g.lineTo(cx - cw * 0.5, cy);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(20,50,100,0.55)';
      g.lineWidth = 1.5;
      g.stroke();
    }
});
// 發光縫（同 scaleTex 一樣嘅菱形邊）
const scaleGlowTex = () => canvasData('fw2scaleglow', 256, 256, (g, w, h) => {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const n = 8;
  const cw = w / n;
  const ch = h / n;
  g.strokeStyle = '#6fdcff';
  g.lineWidth = 2;
  for (let j = -1; j <= n; j++)
    for (let i = -1; i <= n; i++) {
      const cx = (i + (j % 2 ? 0.5 : 0)) * cw;
      const cy = j * ch;
      g.beginPath();
      g.moveTo(cx - cw * 0.5, cy);
      g.lineTo(cx, cy + ch * 0.62);
      g.lineTo(cx + cw * 0.5, cy);
      g.stroke();
    }
});
// 翼膜：近骨光、出邊深藍 + 血管 + 霜花
const membTex = () => canvasTex('fw2memb', 256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#e8fbff');
  gr.addColorStop(0.35, '#8fdcff');
  gr.addColorStop(0.8, '#2f7fd8');
  gr.addColorStop(1, '#173f8a');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  const r = rng(88);
  g.strokeStyle = 'rgba(230,250,255,0.7)';
  for (let i = 0; i < 18; i++) {
    let x = r() * w, y = 0;
    g.lineWidth = 2.5 - (i % 3) * 0.6;
    g.beginPath();
    g.moveTo(x, y);
    while (y < h) {
      x += (r() - 0.5) * 16;
      y += 10 + r() * 14;
      g.lineTo(x, y);
      if (r() < 0.25) {
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 40, y + 20 + r() * 20);
        g.moveTo(x, y);
      }
    }
    g.stroke();
  }
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
});
// 噴霜：流動條紋
const streakTex = () => canvasTex('fw2streak', 64, 128, (g, w, h) => {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const r = rng(12);
  for (let i = 0; i < 40; i++) {
    const x = r() * w;
    const gr = g.createLinearGradient(0, 0, 0, h);
    const a = 0.3 + r() * 0.6;
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(r(), `rgba(230,250,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 1 + r() * 3, h);
  }
}, { repeat: [3, 1] });

// 翼膜扇形：由 c（中心）向 edge 一點點散開
function fanG(c, edge) {
  const pos = [];
  const uv = [];
  let maxL = 0;
  for (const e of edge) maxL = Math.max(maxL, e.distanceTo(c));
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i], b = edge[i + 1];
    pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z);
    const u0 = i / (edge.length - 1), u1 = (i + 1) / (edge.length - 1);
    uv.push((u0 + u1) / 2, 0, u0, a.distanceTo(c) / maxL, u1, b.distanceTo(c) / maxL);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
// 兩個尖之間嘅波浪邊（向中心凹入去）
function scallop(a, b, c, k = 0.3, n = 6) {
  const ctrl = a.clone().add(b).multiplyScalar(0.5).lerp(c, k);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    out.push(a.clone().multiplyScalar((1 - u) ** 2).add(ctrl.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u)));
  }
  return out;
}

export function buildGlaciusRig() {
  // 每隻自己嘅物料（setCurse / setFreed 會改顏色，唔可以用共用 cache）
  const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.12, flatShading: true, ...o });
  const sTex = scaleTex();
  const sGlow = scaleGlowTex();
  const ICE = flat(0xb6e2ff, { map: sTex, emissiveMap: sGlow, emissive: 0x3a9ae0, emissiveIntensity: 0.9 });
  const ICE_D = flat(0x6aa6e0, { map: sTex, emissiveMap: sGlow, emissive: 0x2a70c0, emissiveIntensity: 0.7 });
  const BELLY = flat(0xe6f7ff, { roughness: 0.3, emissive: 0x3a70a0, emissiveIntensity: 0.25 });
  const CRYSTAL = flat(0xd6f6ff, { transparent: true, opacity: 0.88, emissive: 0x4cc8ff, emissiveIntensity: 1.1, roughness: 0.05 });
  const BONE = flat(0xeef8ff, { roughness: 0.35, emissive: 0x6aa8d8, emissiveIntensity: 0.3 });
  const MANE = flat(0xf3fbff, { roughness: 0.5, emissive: 0x9ad4f4, emissiveIntensity: 0.4 });
  const MOUTH = flat(0x10224a, { roughness: 0.6 });
  const THROAT = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x4fe0ff, emissiveIntensity: 2.4, roughness: 0.3 });
  const mTex = membTex();
  const MEMB = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mTex, emissiveMap: mTex, emissive: 0x3a9af0, emissiveIntensity: 0.85, transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const EYE = new THREE.MeshStandardMaterial({ color: 0x8ff8ff, emissive: 0x6ff0ff, emissiveIntensity: 4, roughness: 0.2, side: THREE.DoubleSide });
  const CURSE = flat(0x6a0a4a, { emissive: 0xff1f8a, emissiveIntensity: 2.2, roughness: 0.1 });
  const CRACK = new THREE.MeshBasicMaterial({ color: 0xff2a9a, transparent: true, opacity: 0.9 });
  const sk = streakTex();
  const BREATH_OUT = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, map: sk, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const BREATH_IN = new THREE.MeshBasicMaterial({ color: 0xf0fdff, map: sk, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const FLARE = new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const look0 = { ice: ICE.color.clone(), iceE: ICE.emissive.clone(), iceD: ICE_D.color.clone(), cr: CRYSTAL.emissive.clone(), eye: EYE.emissive.clone(), memb: MEMB.emissive.clone() };

  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);

  // ---------- 身：轉出嚟嘅晶面身（lathe，沿 z）----------
  const torso = pivot(root, 0, 2.4, 0);
  const PROF = [[0.35, -2.7], [0.8, -2.1], [1.1, -1.2], [1.22, -0.2], [1.3, 0.7], [1.22, 1.5], [0.95, 2.15], [0.55, 2.6]]; // [r, 沿身（前面大）]
  const rAt = (z) => {
    const y = -z; // 前面 = -z
    for (let i = 0; i < PROF.length - 1; i++) {
      const [r0, y0] = PROF[i];
      const [r1, y1] = PROF[i + 1];
      if (y >= y0 && y <= y1) return lerp(r0, r1, (y - y0) / (y1 - y0));
    }
    return 0.3;
  };
  const BSX = 0.92, BSY = 0.9; // 身闊／高
  {
    const K = kit(torso);
    const body = G('fw2dragonbody', () => {
      const gg = new THREE.LatheGeometry(PROF.map(([r, y]) => new THREE.Vector2(r, y)), 12);
      gg.rotateX(-PI / 2);
      gg.rotateZ(PI / 12);
      return gg;
    });
    K.put(ICE, body, 0, 0, 0, 0, 0, 0, [BSX, BSY, 1]);
    // 膊頭 + 髖（大塊肌肉）
    for (const s of [-1, 1]) {
      K.put(ICE, rockG(0.62, 0.7, 0.75, 61 + s, 0.12, 1, true), s * 0.75, 0.05, -1.35);
      K.put(ICE, rockG(0.7, 0.75, 0.85, 63 + s, 0.12, 1, true), s * 0.8, -0.05, 1.3);
    }
    // 肚：一塊塊白色甲片
    for (let i = 0; i < 9; i++) {
      const z = -2.15 + i * 0.52;
      const r = rAt(z);
      K.box(BELLY, r * 1.05, 0.16, 0.5, 0, -r * BSY + 0.06, z, 0.0, 0, 0, 0.3);
    }
    // 背脊：重疊人字甲 + 大冰晶
    for (let i = 0; i < 9; i++) {
      const z = -2.2 + i * 0.55;
      const r = rAt(z);
      const k = Math.sin(((i + 0.5) / 9) * PI);
      K.put(ICE_D, G('fw2chev', () => {
        const gg = new THREE.ConeGeometry(0.5, 0.7, 3);
        gg.rotateX(PI / 2);
        gg.scale(1, 0.35, 1);
        return gg;
      }), 0, r * BSY - 0.04, z + 0.1, -0.15, 0, 0);
      K.crystal(CRYSTAL, V(0, r * BSY - 0.05, z), V(0, 1, 0.35), 0.17 + k * 0.08, 0.6 + k * 0.85);
      if (i % 2 === 0) for (const s of [-1, 1]) K.crystal(CRYSTAL, V(s * r * 0.45, r * BSY * 0.85, z + 0.15), V(s * 0.7, 1, 0.45), 0.08, 0.35 + k * 0.3);
    }
    // 身側一排細晶刺
    for (let i = 0; i < 6; i++) {
      const z = -1.6 + i * 0.6;
      const r = rAt(z);
      for (const s of [-1, 1]) K.spike(ICE_D, V(s * r * BSX * 0.9, 0.1, z), V(s, 0.3, 0.9), 0.06, 0.32, 4);
    }
    K.done();
  }
  const heart = pivot(torso, 0, -0.1, -2.35); // 胸口（玩家打嘅碎晶）

  // ---------- 腳 ----------
  const knees = [];
  function makeLeg(parent, s, x, y, z, front) {
    const hip = pivot(parent, s * x, y, z);
    const K = kit(hip);
    K.put(ICE, rockG(front ? 0.46 : 0.58, front ? 0.8 : 0.9, front ? 0.55 : 0.75, 70 + s + (front ? 4 : 0), 0.12, 1, true), 0, -0.35, front ? 0 : 0.05);
    K.crystal(CRYSTAL, V(s * 0.35, 0.0, 0.1), V(s * 0.7, 0.8, 0.5), 0.12, 0.6);
    K.crystal(CRYSTAL, V(s * 0.38, -0.3, 0.2), V(s * 0.9, 0.3, 0.6), 0.08, 0.38);
    K.done();
    const knee = pivot(hip, 0, front ? -1.0 : -0.95, front ? 0.05 : -0.2);
    const Kk = kit(knee);
    const ank = front ? V(0, -0.85, -0.12) : V(0, -0.75, 0.38);
    Kk.limb(ICE_D, V(0, 0.1, 0), ank, front ? 0.36 : 0.4, 0.22, 7);
    Kk.put(ICE_D, rockG(0.25, 0.22, 0.25, 74, 0.1, 1, true), ank.x, ank.y, ank.z);
    Kk.crystal(CRYSTAL, V(0, 0.05, -0.25), V(0, 0.4, -1), 0.1, 0.45); // 膝晶甲
    const foot = V(0, ank.y - 0.2, ank.z - 0.2);
    Kk.put(ICE, rockG(0.4, 0.18, 0.5, 75, 0.1, 1, true), foot.x, foot.y, foot.z);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.2;
      const b = V(x, foot.y - 0.02, foot.z - 0.4);
      Kk.raw(BONE, taperTube([b, b.clone().add(V(x * 0.5, 0.06, -0.22)), b.clone().add(V(x * 0.7, -0.14, -0.38))], [0.075, 0.008], 6, 8));
    }
    Kk.spike(BONE, V(0, foot.y, foot.z + 0.4), V(0, -0.3, 1), 0.06, 0.25, 4);
    Kk.done();
    knees.push({ knee, front });
    return hip;
  }
  const legs = [-1, 1].map((s) => makeLeg(root, s, 0.95, 2.15, 1.3, false));
  const arms = [-1, 1].map((s) => makeLeg(root, s, 0.88, 2.3, -1.35, true));

  // ---------- 頸（一節節） ----------
  const NECK_N = 5;
  const SEG = 0.72;
  const neck = [];
  let parent = pivot(torso, 0, 0.45, -2.1);
  const neckBase = parent;
  for (let i = 0; i < NECK_N; i++) {
    const p = i === 0 ? parent : pivot(parent, 0, 0, -SEG);
    const k = 1 - i * 0.07;
    const K = kit(p);
    K.put(ICE, rockG(0.5 * k, 0.52 * k, 0.62, 80 + i, 0.08, 1, true), 0, 0, -SEG / 2);
    K.put(BELLY, sphG(10), 0, -0.4 * k, -SEG / 2, 0.08, 0, 0, [0.3 * k, 0.12, 0.36]);
    K.crystal(CRYSTAL, V(0, 0.42 * k, -SEG / 2 + 0.05), V(0, 1, 0.45), 0.14, 0.75 - i * 0.07);
    if (i >= 1) for (const s of [-1, 1]) K.spike(MANE, V(s * 0.25 * k, 0.3, -0.25), V(s * 0.8, 0.5, 0.9), 0.09, 0.5, 4); // 霜毛
    K.done();
    neck.push(p);
    parent = p;
  }

  // ---------- 頭 ----------
  const head = pivot(parent, 0, 0, -SEG);
  const HS = 1.25; // 頭大啲（威啲）
  head.scale.setScalar(HS);
  {
    const K = kit(head);
    K.put(ICE, rockG(0.5, 0.4, 0.6, 90, 0.08, 1, true), 0, 0.06, -0.1);
    // 長嘴（楔形）
    K.put(ICE, G('fw2snout', () => {
      const gg = new THREE.CylinderGeometry(0.17, 0.34, 1.1, 6);
      gg.rotateX(-PI / 2);
      gg.scale(1.15, 0.7, 1);
      return gg;
    }), 0, -0.02, -0.85);
    K.put(ICE_D, G('fw2ridge', () => {
      const gg = new THREE.CylinderGeometry(0.06, 0.15, 1.0, 4);
      gg.rotateX(-PI / 2 - 0.12);
      return gg;
    }), 0, 0.2, -0.78);
    K.put(MOUTH, icoG(0), 0, -0.2, -0.75, 0, 0, 0, [0.24, 0.05, 0.5]);
    for (const s of [-1, 1]) {
      // 尖眉骨（向鼻壓低 = 嬲）
      K.put(ICE_D, octOf(), s * 0.27, 0.3, -0.36, 0.15, s * 0.3, s * -0.35, [0.2, 0.08, 0.38]);
      // 發光窄眼（斜）
      K.put(MOUTH, sphG(10), s * 0.3, 0.15, -0.48, 0, s * 0.45, s * -0.25, [0.09, 0.06, 0.2]);
      K.put(EYE, sphG(10), s * 0.37, 0.16, -0.52, 0, s * 0.45, s * -0.25, [0.055, 0.04, 0.17]);
      K.ball(EYE, 0.035, s * 0.1, 0.1, -1.38, 1, 1, 1, 8); // 鼻孔
      // 上排獠牙（前面兩隻大）
      for (let i = 0; i < 4; i++) K.spike(BONE, V(s * (0.23 - i * 0.03), -0.15, -1.2 + i * 0.2), V(0, -1, 0.05), i === 0 ? 0.06 : 0.035, i === 0 ? 0.38 : 0.18, 4);
      K.spike(CRYSTAL, V(s * 0.42, -0.02, 0.0), V(s * 0.8, -0.1, 0.6), 0.1, 0.6, 4); // 面頰冰鰭
      K.spike(CRYSTAL, V(s * 0.38, -0.15, -0.15), V(s * 0.7, -0.4, 0.6), 0.07, 0.45, 4);
      // 大角：向後掃，尾段向下彎
      K.raw(BONE, taperTube([V(s * 0.28, 0.28, -0.05), V(s * 0.45, 0.6, 0.4), V(s * 0.55, 0.72, 0.95), V(s * 0.5, 0.55, 1.4), V(s * 0.42, 0.32, 1.6)], (u) => 0.13 * (1 - u) + 0.012, 7, 20));
      // 第二對細角
      K.raw(ICE_D, taperTube([V(s * 0.4, 0.08, 0.05), V(s * 0.7, 0.15, 0.4), V(s * 0.85, 0.05, 0.8)], [0.08, 0.01], 6, 12));
      // 冰柱皇冠
      for (let j = 0; j < 3; j++) K.crystal(CRYSTAL, V(s * (0.1 + j * 0.12), 0.38 - j * 0.04, 0.0 + j * 0.06), V(s * (0.12 + j * 0.3), 1, 0.3 + j * 0.15), 0.065, 0.85 - j * 0.18);
      K.spike(MANE, V(s * 0.15, 0.3, 0.35), V(s * 0.4, -0.2, 1), 0.12, 0.75, 4);
    }
    K.crystal(CRYSTAL, V(0, 0.42, -0.05), V(0, 1, 0.12), 0.08, 1.05);
    K.spike(MANE, V(0, 0.35, 0.35), V(0, 0.3, 1), 0.14, 0.8, 4);
    K.done();
  }
  // 下巴（開口）
  const jaw = skip(pivot(head, 0, -0.18, -0.25));
  {
    const K = kit(jaw);
    K.put(ICE_D, G('fw2jaw', () => {
      const gg = new THREE.CylinderGeometry(0.14, 0.28, 1.0, 6);
      gg.rotateX(-PI / 2);
      gg.scale(1.05, 0.5, 1);
      return gg;
    }), 0, -0.06, -0.52);
    K.put(BELLY, icoG(1), 0, -0.12, -0.2, 0, 0, 0, [0.22, 0.1, 0.35]);
    K.put(THROAT, icoG(1), 0, 0.0, -0.25, 0, 0, 0, [0.14, 0.05, 0.3]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) K.spike(BONE, V(s * (0.16 - i * 0.025), 0.0, -0.88 + i * 0.22), V(0, 1, 0), i === 0 ? 0.045 : 0.03, i === 0 ? 0.22 : 0.14, 4);
      K.spike(CRYSTAL, V(s * 0.2, -0.12, -0.2), V(s * 0.6, -0.6, 0.6), 0.06, 0.35, 4); // 下巴晶刺
    }
    K.done();
  }
  const mouth = pivot(head, 0, -0.2, -1.32);

  // ---------- 噴霜 ----------
  const breath = skip(pivot(mouth, 0, 0, 0));
  const BL = 12;
  const mkCone = (r0, r1, len, mat) => {
    const m = new THREE.Mesh(G(`fw2cone${r0},${r1},${len}`, () => new THREE.CylinderGeometry(r0, r1, len, 20, 1, true)), mat);
    m.position.z = -len / 2;
    m.rotation.x = -PI / 2;
    breath.add(m);
    return m;
  };
  const cone1 = mkCone(0.08, 2.4, BL, BREATH_OUT);
  const cone2 = mkCone(0.05, 1.1, BL * 0.92, BREATH_IN);
  const flare = new THREE.Mesh(icoG(1), FLARE);
  flare.position.z = -0.1;
  breath.add(flare);
  const bp = makePoints(90, { color: 0xe6f8ff, size: 0.8, map: dotTex(), opacity: 0.95, seed: 7 });
  breath.add(bp.points);
  breath.visible = false;

  // ---------- 尾（一節節） ----------
  const TAIL_N = 8;
  const tail = [];
  parent = pivot(torso, 0, 0.12, 2.45);
  const TSEG = 0.62;
  for (let i = 0; i < TAIL_N; i++) {
    const p = i === 0 ? parent : pivot(parent, 0, 0, TSEG);
    const k = 1 - i / (TAIL_N + 1.5);
    const K = kit(p);
    K.put(ICE, rockG(0.42 * k, 0.4 * k, 0.45, 100 + i, 0.08, 1, true), 0, 0, TSEG / 2);
    K.crystal(CRYSTAL, V(0, 0.34 * k, TSEG / 2), V(0, 1, 0.6), 0.12 * k + 0.04, 0.55 * k + 0.15);
    if (i % 2 === 1) for (const s of [-1, 1]) K.spike(CRYSTAL, V(s * 0.3 * k, 0.05, TSEG / 2), V(s, 0.2, 0.5), 0.04, 0.22 * k + 0.1, 4);
    if (i === TAIL_N - 1) {
      // 尾尖：冰晶刀扇
      K.crystal(CRYSTAL, V(0, 0, TSEG * 0.7), V(0, 0.1, 1), 0.2, 1.3);
      for (const s of [-1, 1]) {
        K.crystal(CRYSTAL, V(s * 0.06, 0.05, TSEG * 0.6), V(s * 0.8, 0.35, 0.8), 0.14, 0.95);
        K.crystal(CRYSTAL, V(s * 0.05, 0.1, TSEG * 0.5), V(s * 0.4, 1, 0.5), 0.1, 0.7);
      }
    }
    K.done();
    tail.push(p);
    parent = p;
  }

  // ---------- 翼（真骨 + 波浪邊發光膜） ----------
  // 翼本身座標：x = 向外、z = 向後
  const wings = [-1, 1].map((s) => {
    const rootW = skip(pivot(torso, s * 0.7, 0.9, -0.8));
    rootW.rotation.order = 'YXZ';
    const E = V(s * 2.2, 0.4, -0.1);
    const W = V(s * 2.05, 0.3, 0.3); // 相對手肘
    const F = [V(s * 1.9, -0.2, 1.05), V(s * 1.25, -0.42, 2.15), V(s * 0.25, -0.55, 2.8), V(s * -0.85, -0.6, 2.85)];
    const TL = W.clone().add(V(s * -1.95, -0.62, 2.6)); // 內塊後面（手肘座標）
    const T = TL.clone().add(E); // 一樣嘅點（上臂座標）
    const BACK = V(s * 0.05, -0.4, 2.3);
    const Kr = kit(rootW);
    Kr.raw(BONE, taperTube([V(0, 0, 0), V(s * 1.1, 0.35, -0.15), E], [0.17, 0.11], 8, 10));
    Kr.put(BONE, rockG(0.24, 0.22, 0.24, 110, 0.1, 1, true), 0, 0, 0);
    for (let i = 0; i < 3; i++) Kr.crystal(CRYSTAL, V(s * (0.5 + i * 0.55), 0.22 + i * 0.05, -0.12), V(s * 0.2, 1, -0.3), 0.07, 0.42 - i * 0.06);
    Kr.raw(MEMB, fanG(V(0, -0.05, 0), [E, ...scallop(T, BACK, V(0, -0.1, 0.5), 0.25, 8)]));
    Kr.done();
    const elbow = pivot(rootW, E.x, E.y, E.z);
    elbow.rotation.order = 'YXZ';
    const Ke = kit(elbow);
    Ke.put(BONE, rockG(0.17, 0.15, 0.17, 111, 0.1, 1, true), 0, 0, 0);
    Ke.raw(BONE, taperTube([V(0, 0, 0), V(s * 1.0, 0.42, 0.05), W], [0.12, 0.08], 7, 10));
    Ke.put(BONE, rockG(0.13, 0.12, 0.13, 112, 0.1, 1, true), W.x, W.y, W.z);
    const tips = F.map((f) => W.clone().add(f));
    tips.forEach((tip, i) => {
      const mid = W.clone().lerp(tip, 0.5).add(V(0, 0.08, 0));
      Ke.raw(BONE, taperTube([W, mid, tip], [0.075 - i * 0.008, 0.02], 6, 10));
      Ke.spike(BONE, tip, tip.clone().sub(mid), 0.04, 0.32 - i * 0.04, 4); // 指尖爪
    });
    Ke.raw(BONE, taperTube([W, W.clone().add(V(s * 0.15, 0.3, -0.25)), W.clone().add(V(s * 0.1, 0.42, -0.55))], [0.06, 0.01], 6, 8)); // 翼爪
    for (let i = 0; i < 3; i++) Ke.crystal(CRYSTAL, V(s * (0.4 + i * 0.6), 0.3 + i * 0.05, -0.05), V(s * 0.15, 1, -0.4), 0.06, 0.4 - i * 0.07);
    // 膜：由手腕扇出去，指尖之間凹入去
    const edge = [];
    for (let i = 0; i < tips.length - 1; i++) edge.push(...scallop(tips[i], tips[i + 1], W, 0.28, 6).slice(i ? 1 : 0));
    edge.push(...scallop(tips[tips.length - 1], TL, W, 0.2, 5).slice(1));
    edge.push(V(0, 0, 0));
    Ke.raw(MEMB, fanG(W, edge));
    Ke.done();
    return { s, rootW, elbow };
  });

  // ---------- 詛咒碎晶 + 裂紋 ----------
  function shard(par, pos, dir, size) {
    const grp = skip(pivot(par, pos.x, pos.y, pos.z));
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const K = kit(grp);
    K.crystal(CURSE, V(0, 0, 0), V(0, 1, 0), size * 0.26, size * 1.4);
    K.crystal(CURSE, V(0.05, 0, 0), V(0.6, 1, 0.1), size * 0.17, size * 0.95);
    K.crystal(CURSE, V(-0.05, 0, 0), V(-0.55, 1, -0.3), size * 0.15, size * 0.8);
    K.crystal(CURSE, V(0, 0, 0.05), V(0.1, 1, 0.7), size * 0.13, size * 0.7);
    K.crystal(CURSE, V(0, 0, -0.05), V(-0.2, 1, -0.7), size * 0.12, size * 0.6);
    K.done();
    return grp;
  }
  const shards = [
    shard(heart, V(0, 0, 0.1), V(0, -0.25, -1), 1.0), // 0 胸口
    shard(neck[1], V(0.28, 0.32, -0.35), V(0.5, 1, 0.1), 0.8), // 1 頸
    shard(torso, V(-0.45, 1.05, 0.55), V(-0.35, 1, 0.2), 0.9), // 2 背
  ];
  const cracks = skip(pivot(torso, 0, 0, 0));
  {
    const K = kit(cracks);
    const surf = (phi, z) => {
      const r = rAt(z) * 1.01;
      return V(r * BSX * Math.cos(phi), r * BSY * Math.sin(phi), z);
    };
    const cr = rng(19);
    // 由三粒碎晶散出嚟嘅紫紅裂紋
    for (let c = 0; c < 9; c++) {
      let phi = (c % 3 === 0 ? 2.2 : c % 3 === 1 ? 0.8 : -0.9) + (cr() - 0.5) * 1.0;
      let z = c % 3 === 0 ? 0.55 : c % 3 === 1 ? -1.6 : -0.3 + cr() * 1.2;
      let prev = surf(phi, z);
      for (let k = 0; k < 5; k++) {
        phi += (cr() - 0.5) * 0.7;
        z += (cr() - 0.4) * 0.5;
        const next = surf(phi, Math.max(-2.3, Math.min(2.3, z)));
        K.limb(CRACK, prev, next, 0.04 - k * 0.005, 0.03 - k * 0.004, 4);
        prev = next;
      }
    }
    K.done(false);
  }

  // ---------- 冷霧（成日喺腳邊）+ 放咗之後嘅閃閃 ----------
  const mist = makePoints(34, { color: 0xd8f0ff, size: 1.6, map: puffTex(), opacity: 0.5, additive: false, seed: 21 });
  root.add(mist.points);
  const sp = makePoints(50, { color: 0xffffff, size: 0.45, map: dotTex(), opacity: 0, seed: 3 });
  sp.points.visible = false;
  torso.add(sp.points);

  // ---------- 狀態 ----------
  const st = { fly: 0, breath: 0, tired: 0, roar: 0, curse: 3, freed: 0 };
  const C_CURSE = new THREE.Color(0xff3aa8);
  const C_FREE_ICE = new THREE.Color(0xe8fbff);
  const C_FREE_E = new THREE.Color(0x6fd8ff);
  const tmp = new THREE.Color();
  function applyLook() {
    const cursed = st.curse > 0 ? 1 - st.freed : 0;
    const f = st.freed;
    ICE.color.copy(look0.ice).lerp(tmp.set(0xb0a8e8), cursed * 0.3).lerp(C_FREE_ICE, f * 0.7);
    ICE.emissive.copy(look0.iceE).lerp(tmp.set(0x6a1a70), cursed * 0.45).lerp(C_FREE_E, f * 0.6);
    ICE_D.color.copy(look0.iceD).lerp(tmp.set(0x7a6ac0), cursed * 0.35).lerp(tmp.set(0xa8e6ff), f * 0.7);
    CRYSTAL.emissive.copy(look0.cr).lerp(tmp.set(0xffffff), f * 0.45);
    MEMB.emissive.copy(look0.memb).lerp(tmp.set(0x8a3ad0), cursed * 0.35).lerp(tmp.set(0x9ae8ff), f * 0.6);
    EYE.emissive.copy(look0.eye).lerp(C_CURSE, cursed * 0.6);
    EYE.color.copy(EYE.emissive);
    cracks.visible = cursed > 0.02;
    shards.forEach((sh, i) => (sh.visible = i < st.curse && f < 1));
    sp.points.visible = f > 0.01;
  }

  const REST = [0.6, 0.2, 0.05, -0.1, -0.2, -0.55]; // 最後一個 = 頭
  const ROAR = [0.95, 0.4, 0.2, 0.05, -0.05, -0.35];
  const BREATH = [0.42, 0.12, -0.05, -0.15, -0.25, -0.12];
  const TIRED = [-0.2, -0.3, -0.32, -0.25, -0.18, 1.0];
  const FLY = [0.3, 0.1, 0.0, -0.05, -0.08, -0.25];

  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    const { fly, breath: br, tired, roar } = st;
    // 頸 + 頭
    for (let i = 0; i <= NECK_N; i++) {
      let a = REST[i];
      a += (ROAR[i] - REST[i]) * roar + (BREATH[i] - REST[i]) * br + (TIRED[i] - REST[i]) * tired + (FLY[i] - REST[i]) * fly * (1 - br);
      a += Math.sin(t * 1.1 - i * 0.6) * 0.045 * (1 - tired) * (1 - br);
      if (i < NECK_N) neck[i].rotation.x = a;
      else head.rotation.x = a;
    }
    neckBase.rotation.y = Math.sin(t * 0.55) * 0.18 * (1 - br) * (1 - tired) * (1 - chase * 0.6);
    head.rotation.y = -neckBase.rotation.y * 0.6;
    head.rotation.z = Math.sin(t * 0.8) * 0.05 * (1 - br);
    // 下巴
    const pant = tired * (0.22 + Math.sin(t * 7) * 0.1);
    jaw.rotation.x = -Math.max(0.04 + Math.sin(t * 1.3) * 0.03 + chase * 0.1, br * 0.72, roar * 0.9, pant);
    THROAT.emissiveIntensity = 2 + br * 3 + roar * 1.5;
    // 喘氣：身大力起伏
    if (tired > 0) torso.scale.y *= 1 + Math.sin(t * 7) * 0.035 * tired;
    // 翼
    const spread = clamp01(Math.max(fly, roar * 0.8, chase * 0.25, tired * 0.45));
    const flap = fly * Math.sin(t * 6.5) * 0.6 + roar * Math.sin(t * 3) * 0.08 + Math.sin(t * 1.4) * 0.03;
    for (const w of wings) {
      const s = w.s;
      w.rootW.rotation.y = s * lerp(-1.15, 0.05, spread);
      w.rootW.rotation.z = s * (lerp(0.75, 0.12, spread) + flap - tired * 0.85);
      w.rootW.rotation.x = lerp(0.25, 0, spread) + tired * 0.15;
      w.elbow.rotation.y = s * lerp(2.25, 0.1, spread) + s * fly * Math.sin(t * 6.5 - 0.8) * 0.18;
      w.elbow.rotation.z = s * (lerp(-0.35, 0, spread) + fly * Math.sin(t * 6.5 - 0.6) * 0.25 - tired * 0.3);
    }
    MEMB.emissiveIntensity = 0.75 + Math.sin(t * 2) * 0.15 + st.freed * 0.4;
    // 腳：飛嗰陣收起（animateRig 已經擺咗 rotation.x，喺上面再拉）
    if (fly > 0) {
      for (const l of legs) l.rotation.x = lerp(l.rotation.x, -0.7, fly);
      for (const a of arms) a.rotation.x = lerp(a.rotation.x, 0.35, fly);
    }
    for (const { knee, front } of knees) knee.rotation.x = Math.sin(t * 1.2) * 0.02 + fly * (front ? -1.3 : 1.1) + tired * (front ? -0.15 : 0.1);
    // 尾
    tail.forEach((p, i) => {
      p.rotation.y = Math.sin(t * (1.4 + chase * 1.6) - i * 0.45) * (0.07 + chase * 0.08 + fly * 0.03);
      const base = i === 0 ? 0.35 : i < 4 ? 0.08 : -0.08;
      p.rotation.x = base * (1 - fly * 0.6) + tired * (i === 0 ? 0.2 : 0.04) + Math.sin(t * 1.1 - i * 0.5) * 0.025;
    });
    // 噴霜
    breath.visible = br > 0.01;
    if (!breath.visible) breath.scale.setScalar(0.001); // 收埋時細到冇（Box3 唔好計佢）
    else {
      breath.scale.set((0.35 + br * 0.65) / HS, (0.35 + br * 0.65) / HS, br / HS);
      const fl = 0.75 + Math.sin(t * 43) * 0.15 + Math.sin(t * 27) * 0.1;
      BREATH_OUT.opacity = 0.32 * fl * br;
      BREATH_IN.opacity = 0.6 * fl * br;
      sk.offset.y = -t * 2.2;
      cone1.rotation.y = t * 3;
      cone2.rotation.y = -t * 5;
      flare.scale.setScalar(0.32 + 0.1 * Math.sin(t * 31));
      bp.mat.opacity = 0.95 * br;
      for (let i = 0; i < bp.n; i++) {
        const [o, a, r] = bp.seed[i];
        const u = (o + t * 1.6) % 1;
        const rad = u * 2.2 * (0.25 + r * 0.75);
        const aa = a * TAU + t * 2 + u * 3;
        bp.pos[i * 3] = Math.cos(aa) * rad;
        bp.pos[i * 3 + 1] = Math.sin(aa) * rad;
        bp.pos[i * 3 + 2] = -u * BL;
      }
      bp.geo.attributes.position.needsUpdate = true;
    }
    // 冷霧：腳邊慢慢飄
    for (let i = 0; i < mist.n; i++) {
      const [o, a, r, h] = mist.seed[i];
      const u = (o + t * 0.06) % 1;
      const ang = a * TAU + t * 0.08;
      const rr = 1.2 + r * 2.4 + u * 0.6;
      mist.pos[i * 3] = Math.cos(ang) * rr;
      mist.pos[i * 3 + 1] = 0.15 + h * 0.5 + u * 0.4;
      mist.pos[i * 3 + 2] = Math.sin(ang) * rr * 1.3;
    }
    mist.geo.attributes.position.needsUpdate = true;
    mist.mat.opacity = 0.32 * (1 - fly * 0.7);
    // 詛咒：碎晶同裂紋一閃一閃
    if (st.curse > 0 && st.freed < 1) {
      CURSE.emissiveIntensity = 1.8 + Math.sin(t * 3.2) * 0.7;
      CRACK.opacity = (0.5 + Math.sin(t * 2.4) * 0.3) * (1 - st.freed);
    }
    EYE.emissiveIntensity = 4 + Math.sin(t * 2.5) * 0.5 - tired * 1.5 + chase * 0.8 + roar;
    // 放咗：閃閃
    if (sp.points.visible) {
      sp.mat.opacity = st.freed * (0.65 + Math.sin(t * 9) * 0.3);
      for (let i = 0; i < sp.n; i++) {
        const [a, z, r, o] = sp.seed[i];
        const u = (o + t * 0.25) % 1;
        const rr = 1.6 + r * 0.7;
        sp.pos[i * 3] = Math.cos(a * TAU + t * 0.4) * rr;
        sp.pos[i * 3 + 1] = -0.8 + u * 3.4;
        sp.pos[i * 3 + 2] = (z * 2 - 1) * 2.7;
      }
      sp.geo.attributes.position.needsUpdate = true;
    }
  };

  const dragon = {
    mouth,
    heart,
    setFly: (k) => (st.fly = clamp01(k)),
    setBreath: (k) => (st.breath = clamp01(k)),
    setTired: (k) => (st.tired = clamp01(k)),
    roar: (k = 1) => (st.roar = clamp01(k)),
    setCurse: (n) => {
      st.curse = Math.max(0, Math.min(3, Math.round(n)));
      applyLook();
    },
    setFreed: (k) => {
      st.freed = clamp01(k);
      applyLook();
    },
    state: st,
  };
  applyLook();
  g.userData.extra(0, 0);

  // 預覽用：'sig' = 飛 + 噴霜；'jump' = 攰；'roar'；'freed'；其他 = 平時
  const pose = (mode, t = 0) => {
    dragon.setFly(mode === 'sig' ? 1 : 0);
    dragon.setBreath(mode === 'sig' ? 1 : 0);
    dragon.setTired(mode === 'jump' ? 1 : 0);
    dragon.roar(mode === 'roar' ? 1 : 0);
    dragon.setCurse(mode === 'freed' ? 0 : mode === 'jump' ? 1 : 3);
    dragon.setFreed(mode === 'freed' ? 1 : 0);
    g.userData.extra(t, 0, { mode: 'guard' });
  };
  return { g, root, legs, arms, torso, head, neck, tail, dragon, pose, labelY: 7.0, starsY: 6.3 };
}

