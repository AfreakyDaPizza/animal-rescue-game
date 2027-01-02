// ❄️ Biome 8 Winter Tundra 美術（Issue #25，2026-11-29；小朋友話第一版「VERY UGLY」→ 成個重做）
// 位置：王國（Biome 7）後面，同一個天空島（KINGDOM_Y 高），王國後牆拆咗、皇宮大門開咗，直接行入嚟
// 跟小朋友張圖 + 要求：一層層雪地（兩邊雪坡、雪堆）、深灰藍石崖（頂鋪厚雪、藍冰瀑、冰柱）、結冰大瀑布 + 冰潭、
// 發光冰水晶、有深度嘅雪松（前中後三排）、石拱橋（吊滿冰柱）、Boss 嘅冰王座 + 火盆、結冰湖、北極光、落雪 + 低霧、冷藍光
// 唔郁嘅嘢放 root 再 bakeStatic（一大堆變幾件）；成個雪原喺 view（y = KINGDOM_Y），王國未開就收埋
// 冇用 PointLight（每多一盞燈全部物料都慢）→ 全部用自己發光 + Bloom

import * as THREE from 'three';
import { canvasTex, pixelNoise, tiledBox } from './biomeArt.js';
import { rockBase } from './enchantedArt.js';
import { addCollider, addPlatform, bakeStatic, tundra, KINGDOM_Y, TUNDRA_TUNNEL_Z } from './world.js';
import { boxOutOfView } from './animalMerge.js'; // ⚡ Issue #38 lag v4
import { CHAIN_X, STARFALL_RECT } from './data/biomeList.js'; // 🌠 Issue #41（2027-01-02）：尾牆右邊開 🌠 星門 → Starfall Heights → Godfall

const cache = new Map();
const mat = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const std = (color, extra = {}) => mat('s' + color + JSON.stringify(extra), () => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
function add(parent, geo, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
// 會一閃一閃嘅物料（每格調 emissiveIntensity）
const pulse = [];
const pulseGlow = (color, base, amp, speed) => {
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: base, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.93 });
  pulse.push({ m, base, amp, speed });
  return m;
};

// ---------- 物料 ----------
// 雪（一粒粒 + 淺藍陰影）
const snowMat = () => mat('snow', () => new THREE.MeshStandardMaterial({ map: canvasTex(32, (c, s) => {
  const r = seeded(3);
  pixelNoise(c, s, 0xf4f9ff, 0.05, 4, r);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = 'rgba(160,195,235,0.25)';
    c.fillRect(Math.floor(r() * 8) * 4, Math.floor(r() * 8) * 4, 8, 4);
  }
}), roughness: 0.92 }));
const snowSoft = () => mat('snowSoft', () => new THREE.MeshStandardMaterial({ color: 0xf2f7fd, roughness: 0.95, flatShading: true }));
const snowShade = () => mat('snowShade', () => new THREE.MeshStandardMaterial({ color: 0xd8e6f5, roughness: 0.95, flatShading: true }));
// 深灰藍石（一層層石紋 + 裂縫）
const stoneMat = () => mat('stone', () => {
  const r = seeded(11);
  const map = canvasTex(64, (ctx, n) => {
    pixelNoise(ctx, n, 0x4a586c, 0.1, 4, r);
    for (let y = 6; y < n; y += 12 + Math.floor(r() * 6)) {
      ctx.fillStyle = 'rgba(15,25,40,0.45)';
      ctx.fillRect(0, y, n, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(0, y + 2, n, 2);
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(15,25,40,0.4)';
      ctx.fillRect(Math.floor(r() * 16) * 4, Math.floor(r() * 16) * 4, 2, 8 + Math.floor(r() * 8));
    }
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
});
const stoneDark = () => mat('stoneDark', () => new THREE.MeshStandardMaterial({ map: stoneMat().map, color: 0x9aa6b8, roughness: 0.95 }));
// 冰（藍、有白裂紋、少少發光）
const iceTex = () => mat('iceTex', () => {
  const r = seeded(5);
  return canvasTex(64, (ctx, n) => {
    pixelNoise(ctx, n, 0x8fd0ff, 0.1, 4, r);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let x = r() * n;
      let y = r() * n;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) ctx.lineTo((x += (r() - 0.5) * 26), (y += (r() - 0.5) * 26));
      ctx.stroke();
    }
  });
});
const iceMat = () => mat('ice', () => new THREE.MeshStandardMaterial({ map: iceTex(), color: 0xd4f0ff, roughness: 0.12, metalness: 0.1, emissive: 0x1976d2, emissiveIntensity: 0.18 }));
const iceGlass = () => mat('iceGlass', () => new THREE.MeshStandardMaterial({ map: iceTex(), color: 0xbfe6ff, roughness: 0.08, metalness: 0.15, emissive: 0x29b6f6, emissiveIntensity: 0.35, transparent: true, opacity: 0.86 }));
const icicleMat = () => mat('icicle', () => new THREE.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x40c4ff, emissiveIntensity: 0.6, roughness: 0.08, transparent: true, opacity: 0.9, flatShading: true }));
const crystalA = () => mat('cryA', () => pulseGlow(0x22aaff, 1.1, 0.4, 1.3));
const crystalB = () => mat('cryB', () => pulseGlow(0x3d6bff, 1.1, 0.35, 1.7));
const crystalC = () => mat('cryC', () => pulseGlow(0x9b5cff, 1.0, 0.35, 2.1)); // 少少紫（同張圖嘅紫色 Boss 夾）
const pineDark = () => std(0x1d4a3a, { flatShading: true });
const pineMid = () => std(0x27604a, { flatShading: true });
const pineFar = () => std(0x3c6e66, { flatShading: true }); // 遠啲嘅樹淡啲（有深度）
const bark = () => std(0x4a3426, { flatShading: true });

// ---------- 地板：雪地（淺藍陰影、風紋、閃閃雪粒會發光） ----------
function snowFloor(view, rect) {
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const r = seeded(25);
  const sparkles = [];
  const map = canvasTex(128, (ctx, n) => {
    pixelNoise(ctx, n, 0xeef5fc, 0.045, 4, r);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(130,170,220,0.18)';
      const x = r() * n;
      const y = r() * n;
      for (let k = 0; k < 7; k++) ctx.fillRect(Math.floor((x + (r() - 0.5) * 20) / 4) * 4, Math.floor((y + (r() - 0.5) * 20) / 4) * 4, 8, 4);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const x = Math.floor(r() * 28) * 4;
      const y = Math.floor(r() * 30) * 4;
      for (let k = 0; k < 5; k++) ctx.fillRect(x + k * 4, y + k * 2, 4, 2);
    }
    for (let i = 0; i < 30; i++) {
      const s = { x: Math.floor(r() * 64) * 2, y: Math.floor(r() * 64) * 2 };
      sparkles.push(s);
      ctx.fillStyle = i % 3 ? '#ffffff' : '#bfe6ff';
      ctx.fillRect(s.x, s.y, 2, 2);
    }
  });
  const emap = canvasTex(128, (ctx, n) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, n, n);
    ctx.fillStyle = '#a8e4ff';
    for (const s of sparkles) ctx.fillRect(s.x, s.y, 2, 2);
  });
  for (const t of [map, emap]) t.repeat.set(w / 7, d / 7);
  const floorMat = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: emap, emissiveIntensity: 0.55, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d + 1), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((rect.minX + rect.maxX) / 2, 0.012, (rect.minZ + rect.maxZ) / 2 + 0.5);
  floor.receiveShadow = true;
  view.add(floor);
  return floorMat;
}

// ---------- 冰柱（一排，由 (x, y, z) 吊落嚟） ----------
function icicles(root, x, y, z, n, rand, spread = 1, dir = 'x', big = 1) {
  for (let k = 0; k < n; k++) {
    const len = (0.6 + rand() * 1.8) * big;
    const o = (rand() - 0.5) * spread;
    const ic = add(root, new THREE.ConeGeometry((0.1 + rand() * 0.14) * big, len, 5), icicleMat(), dir === 'x' ? x + o : x, y - len / 2, dir === 'x' ? z : z + o, false);
    ic.rotation.x = Math.PI;
  }
}
// 一嚿軟軟嘅雪堆（壓扁嘅多面體）
function drift(root, x, y, z, s, rand, m = snowSoft()) {
  const d = add(root, new THREE.IcosahedronGeometry(s, 1), m, x, y, z, false);
  d.scale.set(1.5 + rand() * 0.6, 0.38 + rand() * 0.15, 1.1 + rand() * 0.5);
  d.rotation.y = rand() * 3;
  return d;
}

// ---------- 石崖（一層層：深灰藍石 + 頂厚雪 + 中間一級 + 冰瀑 + 冰柱；向下伸到島底） ----------
// along：'z'（兩邊，x 固定）或 'x'（後面，z 固定）；inward：向雪原入面 +1／-1；gap = [由, 到]：唔起（秘密隧道口）
function cliffLine(root, rand, along, fixed, from, to, inward, gap = null) {
  const spans = [];
  for (let t = from; t < to; ) {
    const len = 6 + rand() * 7;
    const a = t;
    const b = Math.min(to, t + len);
    t += len;
    if (gap && b > gap[0] && a < gap[1]) { // 隧道口：切開兩截
      if (gap[0] - a > 1) spans.push([a, gap[0]]);
      if (b - gap[1] > 1) spans.push([gap[1], b]);
    } else spans.push([a, b]);
  }
  for (const [a, b] of spans) {
    const len = b - a;
    const c = (a + b) / 2;
    const h = 12 + rand() * 12;
    const clear = gap && b > gap[0] - 10 && a < gap[1] + 14; // 秘密冰磚滑嘅位：崖前面唔好有嘢

    const thick = 8 + rand() * 5;
    const P = (offIn, y) => (along === 'z' ? [fixed - inward * (thick / 2 - offIn), y, c] : [c, y, fixed - inward * (thick / 2 - offIn)]);
    const S = (wIn, hh, l) => (along === 'z' ? [wIn, hh, l] : [l, hh, wIn]);
    add(root, tiledBox(...S(thick, h + 13, len + 0.4), 3), stoneMat(), ...P(0, (h - 13) / 2)); // 向下伸到島底
    add(root, tiledBox(...S(thick + 1, 1.4, len + 0.8), 2), snowMat(), ...P(0.4, h + 0.5));
    drift(root, ...P(rand() * thick * 0.7, h + 1.2), 1.6 + rand() * 1.2, rand);
    // 中間一級（前面凸出、頂有雪）：一層層嘅感覺
    const h2 = h * (0.45 + rand() * 0.2);
    if (!clear) {
      add(root, tiledBox(...S(2.6, h2, len * (0.6 + rand() * 0.3)), 3), stoneDark(), ...P(thick + 1.2, h2 / 2));
      add(root, tiledBox(...S(3.0, 0.7, len * 0.7 + 0.4), 2), snowMat(), ...P(thick + 1.25, h2 + 0.25));
      icicles(root, ...P(thick + 2.6, h2), 3 + Math.floor(rand() * 4), rand, len * 0.6, along === 'z' ? 'z' : 'x');
    }
    // 結冰瀑布簾：一條條長短唔同嘅冰（唔係一大塊玻璃），底尖、凸凸哋
    if (rand() < 0.55 && !clear) {
      const iw = len * (0.35 + rand() * 0.35);
      const n = Math.max(3, Math.round(iw / 0.9));
      for (let k = 0; k < n; k++) {
        const o = -iw / 2 + (k + 0.5) * (iw / n);
        const ih = h * (0.35 + rand() * 0.5);
        const deep = 0.5 + rand() * 0.6;
        const strip = along === 'z' ? [fixed - inward * (thick / 2 - thick - 0.1 - deep / 2), h - ih / 2, c + o] : [c + o, h - ih / 2, fixed - inward * (thick / 2 - thick - 0.1 - deep / 2)];
        add(root, tiledBox(...S(deep, ih, iw / n + 0.08), 2.5), k % 3 ? iceGlass() : iceMat(), ...strip, false);
        const tip = add(root, new THREE.ConeGeometry(iw / n * 0.45, 1.2 + rand(), 5), icicleMat(), strip[0], h - ih - 0.5, strip[2], false);
        tip.rotation.x = Math.PI;
      }
    }
    icicles(root, ...P(thick + 0.45, h + 0.1), 4 + Math.floor(rand() * 5), rand, len * 0.9, along === 'z' ? 'z' : 'x');
    if (!clear) drift(root, ...P(thick + 3.5 + rand() * 2, 0), 1.4 + rand(), rand);
    // 崖頂嘅雪松（淡色，有深度）
    if (rand() < 0.65) snowPine(root, ...P(1 + rand() * (thick - 2), h + 1.1), 1.1 + rand() * 0.6, rand, true);
  }
}

// 遠景雪山（行唔到）：兩層（後面高啲、淡啲）
function farMountains(root, rect, rand) {
  const rock = std(0x5b6b82, { flatShading: true });
  const rock2 = std(0x7d8ca3, { flatShading: true });
  const cap = std(0xf4f9ff, { flatShading: true });
  const peak = (x, z, h, r, m) => {
    add(root, new THREE.ConeGeometry(r, h + 13, 7), m, x, (h - 13) / 2 - 2, z, false).rotation.y = rand() * 3;
    const ch = h * 0.42;
    add(root, new THREE.ConeGeometry(r * 0.45, ch, 7), cap, x, h - ch / 2 - 1.5, z, false).rotation.y = rand() * 3;
  };
  // 🌠 Issue #41：後面而家係 Starfall Heights（星門 → 樓梯 → 生態區）→ 嗰段嘅遠山唔起（照樣抽 rand，其他嘢個樣唔變）
  const chainBehind = (x) => x > STARFALL_RECT.minX - 30 && x < STARFALL_RECT.maxX + 30;
  const backPeak = (x, z, h, r, m) => (chainBehind(x) ? (rand(), rand()) : peak(x, z, h, r, m));
  for (let x = rect.minX - 50; x <= rect.maxX + 50; x += 24) backPeak(x + rand() * 8, rect.minZ - 40 - rand() * 20, 40 + rand() * 35, 20 + rand() * 10, rock);
  for (let x = rect.minX - 80; x <= rect.maxX + 80; x += 34) backPeak(x, rect.minZ - 95 - rand() * 20, 70 + rand() * 40, 30 + rand() * 12, rock2);
  // 左邊雪山退後啲：秘密隧道同房喺左邊崖後面（x -94…-112）
  for (let z = rect.maxZ - 30; z > rect.minZ - 20; z -= 28) {
    const px = rect.minX - 78 - rand() * 14; // 照樣抽 rand（其他嘢個樣唔變）
    const ph = 34 + rand() * 25;
    const pr = 18 + rand() * 8;
    if (Math.abs(z - TUNDRA_TUNNEL_Z) >= 60) peak(px, z, ph, pr, rock); // 🧬 Fusion 大洞嗰度唔要（座雪山喺 fusionChamber.js）
    else rand(), rand(); // peak 入面用兩次 rand：照樣抽，後面嘅嘢唔會變位
    peak(rect.maxX + 48 + rand() * 14, z, 34 + rand() * 25, 18 + rand() * 8, rock);
  }
}

// ---------- 兩邊一層層雪坡（行得上去：石台）：三級，每級高 1.1 米 ----------
function snowTerraces(root, rect, rand, gapZ) {
  const steps = [[46, 1.1], [51, 2.2], [55.5, 3.3]];
  for (const side of [-1, 1]) {
    for (let z = rect.maxZ - 4; z > rect.minZ + 4; ) {
      const len = 10 + rand() * 10;
      const zc = z - len / 2;
      z -= len;
      if (side < 0 && zc + len / 2 > gapZ - 9 && zc - len / 2 < gapZ + 13) continue; // 秘密冰磚：前面同滑開嗰度留空
      steps.forEach(([inner, h]) => {
        const outer = rect.maxX + 1;
        const w = outer - inner;
        add(root, tiledBox(w, h, len + 0.2, 2), snowMat(), side * (inner + w / 2), h / 2, zc);
        const lip = add(root, new THREE.CylinderGeometry(0.55, 0.55, len + 0.2, 8), snowSoft(), side * inner, h - 0.05, zc, false); // 圓圓嘅雪唇
        lip.rotation.x = Math.PI / 2;
        lip.scale.set(1, 1, 0.6);
        addPlatform({ minX: Math.min(side * inner, side * outer), maxX: Math.max(side * inner, side * outer), minZ: zc - len / 2, maxZ: zc + len / 2 }, KINGDOM_Y + h);
      });
      if (rand() < 0.7) drift(root, side * (48 + rand() * 6), 2.2, zc + (rand() - 0.5) * len * 0.6, 1.2 + rand(), rand);
    }
  }
}

// ---------- 雪松（方塊一層層，每層葉頂有雪，邊吊住雪）----------
function snowPine(root, x, y, z, s, rand, far = false) {
  const leaf = far ? pineFar() : rand() < 0.5 ? pineDark() : pineMid();
  add(root, new THREE.BoxGeometry(0.55 * s, 1.8 * s, 0.55 * s), bark(), x, y + 0.9 * s, z);
  const tiers = [[3.4, 1.8], [2.8, 2.9], [2.2, 3.9], [1.6, 4.8], [1.0, 5.6], [0.5, 6.25]];
  tiers.forEach(([w, ty], i) => {
    const ry = i * 0.4 + rand() * 0.3;
    add(root, new THREE.BoxGeometry(w * s, 0.95 * s, w * s), leaf, x, y + ty * s, z).rotation.y = ry;
    add(root, new THREE.BoxGeometry(w * s * 0.94, 0.3 * s, w * s * 0.94), snowMat(), x, y + (ty + 0.55) * s, z, false).rotation.y = ry;
    if (i < 4 && !far) for (let k = 0; k < 2; k++) {
      const a = ry + k * Math.PI + rand();
      add(root, new THREE.BoxGeometry(0.35 * s, 0.25 * s, 0.35 * s), snowMat(), x + Math.cos(a) * w * 0.42 * s, y + (ty + 0.2) * s, z + Math.sin(a) * w * 0.42 * s, false);
    }
  });
  add(root, new THREE.OctahedronGeometry(0.3 * s, 0), snowMat(), x, y + 6.7 * s, z, false);
}

// ---------- 發光冰水晶（一叢，大細唔同，向外斜） ----------
function crystalCluster(root, x, y, z, s, rand, m = null) {
  const base = m || [crystalA(), crystalB()][Math.floor(rand() * 2)];
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const big = i === 0;
    const h = (big ? 3.2 : 1.2 + rand() * 2) * s;
    const r = (big ? 0.6 : 0.3 + rand() * 0.25) * s;
    const a = rand() * Math.PI * 2;
    const off = big ? 0 : (0.5 + rand() * 0.6) * s;
    const cm = i % 4 === 3 ? crystalC() : base;
    const c = add(root, new THREE.CylinderGeometry(0, r, h, 6), cm, x + Math.cos(a) * off, y + h / 2 - 0.1, z + Math.sin(a) * off, false);
    c.rotation.set(Math.sin(a) * (big ? 0.05 : 0.45), rand() * 3, -Math.cos(a) * (big ? 0.05 : 0.45));
  }
  drift(root, x, y, z, 1.0 * s, rand, snowShade());
}

// ---------- 結冰大瀑布（後面石崖）+ 冰潭 ----------
function frozenWaterfall(root, live, x, z, rand) {
  const H = 26;
  const W = 16;
  add(root, tiledBox(W + 14, H + 13 + 4, 10), stoneMat(), x, (H + 4 - 13) / 2, z - 6); // 瀑布後面嘅高崖
  add(root, tiledBox(W + 15, 1.6, 11), snowMat(), x, H + 4.6, z - 6);
  // 一條條結晒冰嘅水（中間厚、兩邊薄）+ 身上凸起嘅冰
  for (let i = 0; i < 14; i++) {
    const cx = x - W / 2 + (i + 0.5) * (W / 14);
    const edge = Math.abs(i - 6.5) / 7;
    const len = H + 3.5 - rand() * 1.5;
    const col = add(root, tiledBox(W / 14 + 0.3, len, 1.6 + (1 - edge) * 1.8 + rand() * 0.6, 2.5), i % 3 ? iceGlass() : iceMat(), cx, len / 2, z - 0.6 + (1 - edge) * 0.8, false);
    col.rotation.z = (rand() - 0.5) * 0.04;
    for (let k = 0; k < 3; k++) add(root, new THREE.IcosahedronGeometry(0.6 + rand() * 0.5, 0), iceGlass(), cx + (rand() - 0.5) * 0.6, 2 + rand() * (len - 4), z + 0.6 + (1 - edge) * 1.5, false).scale.set(0.8, 1.6, 0.6);
  }
  icicles(root, x, H + 3.6, z + 1.8, 16, rand, W, 'x', 1.6);
  // 冰潭
  const poolMat = mat('poolMat', () => new THREE.MeshStandardMaterial({ map: iceTex(), color: 0x9fd6ff, roughness: 0.05, metalness: 0.35, emissive: 0x0d47a1, emissiveIntensity: 0.3 }));
  add(root, new THREE.CylinderGeometry(11, 11, 0.1, 40), poolMat, x, 0.04, z + 9, false);
  for (let i = 0; i < 28; i++) {
    const a = Math.PI * (i / 27) * 1.15 - 0.08;
    drift(root, x + Math.cos(a) * 11.6, 0, z + 9 + Math.sin(a) * 11.6, 0.9 + rand() * 0.6, rand);
  }
  crystalCluster(root, x - W / 2 - 3, 0, z + 3, 1.5, rand);
  crystalCluster(root, x + W / 2 + 3, 0, z + 2, 1.3, rand, crystalC());
  crystalCluster(root, x + 5, 0, z + 15, 0.9, rand);
  // ---- 會郁（小朋友：要有瀑布動畫）：中間流緊嘅水（貼圖向下捲，兩邊係發光嘅結冰邊）----
  const flowTex = canvasTex(64, (ctx, n) => {
    const r = seeded(77);
    ctx.fillStyle = 'rgba(120,200,255,0.55)';
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) { // 一條條白色水紋（直）
      ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
      ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 64), 2, 6 + Math.floor(r() * 22));
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(30,110,200,0.35)';
      ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 64), 2, 10 + Math.floor(r() * 16));
    }
  });
  flowTex.magFilter = THREE.LinearFilter;
  flowTex.repeat.set(3, 5);
  const flowMat = new THREE.MeshStandardMaterial({ map: flowTex, transparent: true, opacity: 0.85, emissive: 0x4fc3f7, emissiveIntensity: 0.45, emissiveMap: flowTex, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const FW = W * 0.5;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(FW, H + 2.5, 1, 8), flowMat);
  sheet.position.set(x, (H + 2.5) / 2, z + 2.75);
  // 上面向外彎少少（似由崖頂瀉出嚟）
  const sp = sheet.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) { const v = (sp.getY(i) + (H + 2.5) / 2) / (H + 2.5); sp.setZ(i, Math.max(0, v - 0.8) * 4); }
  sheet.geometry.computeVertexNormals();
  live.add(sheet);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xbfefff, emissive: 0x40c4ff, emissiveIntensity: 1.2, roughness: 0.1, flatShading: true });
  for (const s of [-1, 1]) {
    const e = add(live, tiledBox(0.6, H + 2, 1.0, 2), edgeMat, x + s * (FW / 2 + 0.2), (H + 2) / 2, z + 2.6, false); // 發光結冰邊
    e.rotation.z = s * 0.01;
  }
  // 潭中間係水（唔再係冰）+ 漣漪
  const pondMat = new THREE.MeshStandardMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.85, roughness: 0.05, metalness: 0.3, emissive: 0x0d47a1, emissiveIntensity: 0.35 });
  const pond = add(live, new THREE.CircleGeometry(6, 32), pondMat, x, 0.1, z + 7, false);
  pond.rotation.x = -Math.PI / 2;
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.6, depthWrite: false });
  const ripples = Array.from({ length: 4 }, (_, i) => {
    const m = add(live, new THREE.RingGeometry(0.85, 1, 32), rippleMat.clone(), x + (i - 1.5) * 1.2, 0.12, z + 4.5 + (i % 2) * 1.2, false);
    m.rotation.x = -Math.PI / 2;
    return { m, p: i / 4 };
  });
  // 底下水花 + 霧（一團團慢慢升）
  const SPN = 60;
  const sprayPos = new Float32Array(SPN * 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xf2fbff, size: 0.55, transparent: true, opacity: 0.6, depthWrite: false }));
  spray.frustumCulled = false;
  live.add(spray);
  const spraySeeds = Array.from({ length: SPN }, (_, i) => ({ a: rand() * Math.PI, k: i / SPN, s: 0.6 + rand() * 0.8 }));
  // 會郁：瀑布前面慢慢落嘅冰塵
  const N = 120;
  const pos = new Float32Array(N * 3);
  const seeds = Array.from({ length: N }, () => ({ x: x + (rand() - 0.5) * W, y: rand() * H, z: z + 2 + rand() * 2.5, s: 0.5 + rand() }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcff3ff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  live.add(pts);
  return (t) => {
    flowTex.offset.y = t * 0.9; // 水向下流
    flowMat.emissiveIntensity = 0.4 + Math.sin(t * 3) * 0.08;
    edgeMat.emissiveIntensity = 1.0 + Math.sin(t * 2) * 0.3;
    for (const r of ripples) {
      const k = (t * 0.5 + r.p) % 1;
      r.m.scale.setScalar(0.6 + k * 4);
      r.m.material.opacity = 0.6 * (1 - k);
    }
    for (let i = 0; i < SPN; i++) {
      const s = spraySeeds[i];
      const k = (s.k + t * 0.35 * s.s) % 1;
      sprayPos[i * 3] = x + Math.cos(s.a) * FW * 0.55 * (0.3 + k);
      sprayPos[i * 3 + 1] = 0.3 + k * 3.2;
      sprayPos[i * 3 + 2] = z + 3.2 + Math.sin(s.a) * 2.5 * k;
    }
    sprayGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      const y = (((s.y - t * 1.2 * s.s) % H) + H) % H;
      pos[i * 3] = s.x + Math.sin(t + i) * 0.2;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = s.z;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ---------- 結冰湖（行得過）：深藍光滑冰 + 白裂紋 + 雪邊 + 困喺冰入面嘅水晶 + 浮冰 ----------
function frozenLake(root, x, z, rx, rz, rand) {
  const tex = mat('lakeTex', () => {
    const rr = seeded(9);
    const t = canvasTex(256, (ctx, n) => {
      const g = ctx.createRadialGradient(n / 2, n / 2, 8, n / 2, n / 2, n / 2);
      g.addColorStop(0, '#1f6fc0');
      g.addColorStop(0.7, '#4fa3e6');
      g.addColorStop(1, '#a9dcff');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, n, n);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        let px = n / 2 + (rr() - 0.5) * 60;
        let py = n / 2 + (rr() - 0.5) * 60;
        ctx.moveTo(px, py);
        const a = rr() * Math.PI * 2;
        for (let k = 0; k < 7; k++) ctx.lineTo((px += Math.cos(a + (rr() - 0.5)) * 16), (py += Math.sin(a + (rr() - 0.5)) * 16));
        ctx.stroke();
      }
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = 'rgba(225,245,255,0.55)';
        ctx.fillRect(rr() * n, rr() * n, 2, 2);
      }
    });
    t.magFilter = THREE.LinearFilter;
    return t;
  });
  const lakeMat = mat('lakeMat', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.04, metalness: 0.35, emissive: 0x0d47a1, emissiveIntensity: 0.28 }));
  const disc = add(root, new THREE.CylinderGeometry(1, 1, 0.08, 48), lakeMat, x, 0.035, z, false);
  disc.scale.set(rx, 1, rz);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    drift(root, x + Math.cos(a) * (rx + 0.6), 0, z + Math.sin(a) * (rz + 0.6), 0.9 + rand() * 0.6, rand);
    if (i % 6 === 0) add(root, new THREE.DodecahedronGeometry(0.7 + rand() * 0.5, 0), stoneDark(), x + Math.cos(a) * (rx + 1.6), 0.35, z + Math.sin(a) * (rz + 1.6));
  }
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * 0.7;
    add(root, new THREE.OctahedronGeometry(0.5, 0), crystalA(), x + Math.cos(a) * rx * d, 0.07, z + Math.sin(a) * rz * d, false).scale.set(1, 0.2, 2.2);
  }
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    const d = 0.3 + rand() * 0.5;
    const f = add(root, tiledBox(1.6 + rand() * 1.5, 0.4, 1.4 + rand() * 1.2, 2), iceMat(), x + Math.cos(a) * rx * d, 0.18, z + Math.sin(a) * rz * d, false);
    f.rotation.y = rand() * 3;
    add(root, tiledBox(1.2, 0.15, 1.0, 2), snowMat(), f.position.x, 0.44, f.position.z, false).rotation.y = f.rotation.y;
  }
}

// ---------- 石拱橋（似張圖）：橫跨中間條路，吊滿冰柱 ----------
function stoneArch(root, x, z, span, rand) {
  const H = 10;
  for (const s of [-1, 1]) {
    add(root, tiledBox(3.4, H, 4, 3), stoneMat(), x + s * span / 2, H / 2, z);
    add(root, tiledBox(4, 0.8, 4.6, 2), snowMat(), x + s * span / 2, 0.4, z);
    addCollider(x + s * span / 2, z, 2.4);
    crystalCluster(root, x + s * (span / 2 + 3), 0, z + 1.5, 0.8, rand);
  }
  const R = span / 2;
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    const bx = x + Math.cos(a) * R;
    const by = H + Math.sin(a) * 3.8;
    const blk = add(root, tiledBox(2.3, 1.9, 3.6, 2), stoneMat(), bx, by, z);
    blk.rotation.z = a - Math.PI / 2;
    add(root, tiledBox(2.4, 0.55, 4.0, 2), snowMat(), bx, by + 1.1, z, false).rotation.z = (a - Math.PI / 2) * 0.7;
    if (i > 1 && i < 13) {
      icicles(root, bx, by - 0.9, z + 1.6, 2, rand, 1.6, 'x', 1.2);
      icicles(root, bx, by - 0.9, z - 1.6, 2, rand, 1.6, 'x', 1.2);
    }
  }
}

// ---------- 冰燈柱（沿住條路） ----------
function iceLantern(root, x, z) {
  add(root, tiledBox(0.7, 0.4, 0.7, 1), stoneDark(), x, 0.2, z);
  add(root, tiledBox(0.35, 2.4, 0.35, 1), stoneMat(), x, 1.4, z);
  const c = add(root, new THREE.OctahedronGeometry(0.42, 0), crystalA(), x, 2.95, z, false);
  c.scale.y = 1.6;
  add(root, tiledBox(0.8, 0.18, 0.8, 1), snowMat(), x, 2.55, z, false);
  addCollider(x, z, 0.5);
}

// ---------- Boss 嘅冰王座 + 一圈冰石柱（發光符文）+ 火盆 ----------
const flameMats = [0xff6d00, 0xffab00, 0xffee58].map((c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.4 - i * 0.4, transparent: true, opacity: 0.9 }));
function brazier(root, live, x, z) {
  add(root, tiledBox(1.8, 1.4, 1.8, 1.5), stoneMat(), x, 0.7, z);
  add(root, tiledBox(2.2, 0.35, 2.2, 1.5), stoneDark(), x, 1.55, z);
  add(root, tiledBox(2.0, 0.2, 2.0, 1.5), snowMat(), x, 0.1, z, false);
  addCollider(x, z, 1.2);
  const g = new THREE.Group();
  g.position.set(x, 1.7, z);
  const flames = flameMats.map((m, i) => add(g, new THREE.ConeGeometry(0.7 - i * 0.17, 1.9 - i * 0.4, 7), m, 0, 0.9 - i * 0.1, 0, false));
  live.add(g);
  return flames;
}
function iceThrone(root, x, z, rand) {
  add(root, tiledBox(14, 1.2, 9, 2), stoneDark(), x, 0.6, z - 2);
  add(root, tiledBox(14.4, 0.3, 9.4, 2), snowMat(), x, 1.25, z - 2, false);
  add(root, tiledBox(8, 1.2, 3, 2), stoneMat(), x, 1.8, z - 4);
  for (let i = -4; i <= 4; i++) {
    const h = 10 - Math.abs(i) * 1.6 + rand() * 1.5;
    const c = add(root, new THREE.CylinderGeometry(0, 0.9 - Math.abs(i) * 0.05, h, 6), Math.abs(i) % 3 === 1 ? crystalC() : crystalA(), x + i * 1.4, 1.2 + h / 2, z - 5.5 - Math.abs(i) * 0.3, false);
    c.rotation.z = -i * 0.06;
  }
  for (let k = 0; k < 8; k++) {
    const a = Math.PI * (0.1 + (k / 7) * 0.8) + Math.PI;
    const px = x + Math.cos(a) * 17;
    const pz = z + 4 + Math.sin(a) * -12;
    const h = 6 + rand() * 3;
    add(root, tiledBox(1.6, h, 1.6, 2), stoneMat(), px, h / 2, pz);
    add(root, tiledBox(1.9, 0.5, 1.9, 2), snowMat(), px, h + 0.2, pz);
    add(root, new THREE.BoxGeometry(1.65, 0.25, 1.65), crystalB(), px, h * 0.55, pz, false);
    add(root, new THREE.BoxGeometry(0.25, 1.2, 1.65), crystalB(), px, h * 0.55 + 0.9, pz, false);
    addCollider(px, pz, 1.1);
  }
}

// ================= 主函數：Biome 8 Winter Tundra =================
export function winterTundra(staticRoot, rect, rand, live) {
  const view = new THREE.Group(); // 成個雪原（王國嘅高度）
  view.position.y = KINGDOM_Y;
  live.add(view);
  const root = new THREE.Group();
  const half = (rect.maxX - rect.minX) / 2;
  const d = rect.maxZ - rect.minZ;
  const cz = (rect.minZ + rect.maxZ) / 2;
  addPlatform(rect, KINGDOM_Y); // 成塊地都企得
  const base = rockBase(rect.maxX - rect.minX + 30, KINGDOM_Y, d + 12); // 天空島嘅石底（接住王國）；🌠 Issue #41：尾端短咗，後面係星光樓梯
  base.position.set(0, -KINGDOM_Y / 2 - 0.01, cz - 6);
  root.add(base);
  const floorMat = snowFloor(view, rect);

  // 1) 兩邊 + 後面石崖（左邊留秘密隧道口）、遠景雪山
  const gapZ = TUNDRA_TUNNEL_Z;
  cliffLine(root, rand, 'z', rect.minX, rect.minZ - 8, rect.maxZ, 1, [gapZ - 3.2, gapZ + 3.2]);
  cliffLine(root, rand, 'z', rect.maxX, rect.minZ - 8, rect.maxZ, -1);
  cliffLine(root, rand, 'x', rect.minZ, rect.minX - 8, -34, 1);
  cliffLine(root, rand, 'x', rect.minZ, -14, rect.maxX + 8, 1, [CHAIN_X - 6, CHAIN_X + 6]); // 🌠 Issue #41：星門（celestialWorld.js buildStarGate）
  // 隧道口：石門框 + 吊冰柱（冰磚同隧道喺 tundraSecret.js）
  for (const s of [-1, 1]) add(root, tiledBox(10, 22 + 13, 2.4, 3), stoneMat(), rect.minX - 5, (22 - 13) / 2, gapZ + s * 3.5);
  add(root, tiledBox(10, 15, 9.4, 3), stoneMat(), rect.minX - 5, 15, gapZ);
  add(root, tiledBox(10.5, 1.2, 10, 2), snowMat(), rect.minX - 5, 22.6, gapZ);
  icicles(root, rect.minX + 0.2, 7.4, gapZ, 7, rand, 5, 'z', 1.1);
  farMountains(root, rect, rand);

  // 2) 結冰大瀑布（後面石崖中間偏左）、結冰湖（右邊）、石拱（橫跨條路）
  const updateFall = frozenWaterfall(root, view, -24, rect.minZ + 2, rand);
  const LAKE = { x: 30, z: rect.maxZ - 70, rx: 12, rz: 16 };
  frozenLake(root, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, rand);
  const ARCH_Z = rect.maxZ - 46;
  stoneArch(root, 0, ARCH_Z, 22, rand);

  // 3) 一層層雪坡（兩邊，行得上去）
  snowTerraces(root, rect, rand, gapZ);

  // 4) 雪松：前排（雪坡前面）、中排（雪坡上）、後排（崖頂，淡色 → 有深度）
  const busy = (x, z, m) =>
    Math.hypot((x - LAKE.x) / (LAKE.rx + 2 + m), (z - LAKE.z) / (LAKE.rz + 2 + m)) < 1 ||
    (Math.abs(x) < 15 + m && Math.abs(z - ARCH_Z) < 4 + m) ||
    (Math.abs(x) < 9 && z > rect.minZ + 30) || // 中間條路
    (Math.abs(x + 24) < 14 + m && z < rect.minZ + 24) || // 瀑布
    (Math.abs(x) < 20 && z < rect.minZ + 34) || // Boss 王座
    (x < -36 && z > gapZ - 10 && z < gapZ + 14) || // 秘密冰磚
    (Math.abs(x - CHAIN_X) < 10 + m && z < rect.minZ + 16) || // 🌠 星門前面
    z > rect.maxZ - 18; // 入口
  for (let z = rect.maxZ - 20; z > rect.minZ + 30; z -= 9 + rand() * 5) {
    for (const side of [-1, 1]) {
      const x = side * (40 + rand() * 4);
      if (busy(x, z, 1)) continue;
      snowPine(root, x, 0, z, 1.15 + rand() * 0.5, rand);
      addCollider(x, z, 1.0);
      const x2 = side * (52 + rand() * 4);
      if (!busy(x2, z - 4, 0)) snowPine(root, x2, 2.2, z - 4, 1.3 + rand() * 0.6, rand);
    }
  }
  for (const [cx, czz] of [[-26, rect.maxZ - 26], [22, rect.maxZ - 24], [-30, rect.maxZ - 110], [-22, rect.maxZ - 80]]) {
    for (let k = 0; k < 3; k++) {
      const x = cx + (rand() - 0.5) * 9;
      const z = czz + (rand() - 0.5) * 9;
      if (busy(x, z, 1)) continue;
      snowPine(root, x, 0, z, 0.8 + rand() * 0.6, rand);
      addCollider(x, z, 0.8);
    }
  }

  // 5) 發光冰水晶、雪堆、雪中嘅石
  for (let n = 0; n < 26; n++) {
    const x = (rand() * 2 - 1) * (half - 16);
    const z = rect.minZ + 10 + rand() * (d - 26);
    if (busy(x, z, 2) || Math.abs(x) < 10) continue;
    crystalCluster(root, x, 0, z, 0.7 + rand() * 0.8, rand);
    addCollider(x, z, 0.9);
  }
  for (let n = 0; n < 70; n++) {
    const x = (rand() * 2 - 1) * (half - 14);
    const z = rect.minZ + 4 + rand() * (d - 8);
    if (busy(x, z, 0)) continue;
    drift(root, x, 0, z, 0.9 + rand() * 1.6, rand, n % 3 ? snowSoft() : snowShade());
  }
  for (let n = 0; n < 16; n++) {
    const x = (rand() < 0.5 ? -1 : 1) * (12 + rand() * (half - 28));
    const z = rect.minZ + 8 + rand() * (d - 16);
    if (busy(x, z, 1)) continue;
    add(root, new THREE.DodecahedronGeometry(0.8 + rand() * 0.9, 0), stoneDark(), x, 0.45, z);
    add(root, new THREE.IcosahedronGeometry(0.7, 1), snowSoft(), x, 1.1, z, false).scale.set(1.3, 0.35, 1.3);
  }

  // 6) 中間條路：壓實咗嘅雪（淺藍）+ 腳印 + 冰燈柱
  const path = add(root, new THREE.BoxGeometry(5, 0.04, d - 30), std(0xd5e5f5, { roughness: 1 }), 0, 0.02, cz + 12, false);
  path.receiveShadow = true;
  for (let z = rect.maxZ - 18; z > rect.minZ + 34; z -= 2.1) {
    for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.22, 0.03, 0.34), std(0xc2d6ec), s * 0.3 + Math.sin(z * 0.13) * 0.9, 0.05, z + (s > 0 ? 1.05 : 0), false);
  }
  for (let z = rect.maxZ - 22; z > rect.minZ + 40; z -= 16) if (Math.abs(z - ARCH_Z) > 5) for (const s of [-1, 1]) iceLantern(root, s * 4.2, z);

  // 7) Boss：冰王座 + 火盆
  iceThrone(root, 0, rect.minZ + 12, rand);
  const flames = [[-9, rect.minZ + 28], [9, rect.minZ + 28], [-6, rect.maxZ - 16], [6, rect.maxZ - 16]].map(([x, z]) => brazier(root, view, x, z));

  bakeStatic(root, view);

  // ---- 會郁嘅嘢 ----
  // 落雪（成個雪原）：慢慢跌 + 左右飄
  const SN = 2200;
  const sp = new Float32Array(SN * 3);
  const seeds = Array.from({ length: SN }, () => ({ x: rect.minX - 4 + rand() * (half * 2 + 8), z: rect.minZ - 4 + rand() * (d + 8), y: rand() * 34, s: 0.5 + rand() * 0.9, p: rand() * 6 }));
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0.92, depthWrite: false }));
  snowPts.frustumCulled = false;
  view.add(snowPts);
  // 低霧（貼地飄嘅大團白霧）
  const fogTex = mat('fogTex', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
  const mistMat = new THREE.SpriteMaterial({ map: fogTex, color: 0xdcebfa, transparent: true, opacity: 0.3, depthWrite: false });
  const mists = Array.from({ length: 34 }, () => {
    const s = new THREE.Sprite(mistMat);
    const x = (rand() * 2 - 1) * (half - 6);
    const z = rect.minZ + 6 + rand() * (d - 12);
    const size = 14 + rand() * 12;
    s.scale.set(size, size * 0.3, 1);
    s.position.set(x, 0.8 + rand() * 1.2, z);
    view.add(s);
    return { s, x, p: rand() * 6 };
  });
  // 北極光（天上三條綠／藍／紫光帶，慢慢郁）
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; uniform float t; void main(){ vUv = uv; vec3 p = position; p.y += sin(p.x * 0.04 + t * 0.5) * 6.0; p.z += sin(p.x * 0.025 + t * 0.35) * 10.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float t; void main(){ float a = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y)); float w = 0.55 + 0.45 * sin(vUv.x * 40.0 + t * 1.3) * sin(vUv.x * 13.0 - t * 0.7); vec3 c = mix(vec3(0.15, 1.0, 0.65), mix(vec3(0.3, 0.6, 1.0), vec3(0.75, 0.4, 1.0), vUv.y), smoothstep(0.3, 1.0, vUv.y)); gl_FragColor = vec4(c * a * w * 0.6, a * w * 0.6); }',
  });
  [[0, 70, rect.minZ - 30, 0.3], [-30, 82, rect.minZ + 30, 0.45], [40, 76, cz + 20, 0.25]].forEach(([x, y, z, rx]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 22, 80, 1), auroraMat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0.15 * Math.sign(x || 1), 0);
    m.frustumCulled = false;
    view.add(m);
  });

  let last = 0;
  return (dt, t) => {
    view.visible = tundra.open; // 王國未開（或者 TUNDRA_ON = false）：收埋
    if (!view.visible) return;
    auroraMat.uniforms.t.value = t;
    // ⚡ Issue #38 lag v4：成個雪原喺可視距離以外（例如企喺 Hub）：點都畫唔到 → 唔使郁（落雪 2,200 粒每格重寫 + 上載 GPU）
    if (boxOutOfView(rect.minX - 60, -20, rect.minZ - 60, rect.maxX + 60, KINGDOM_Y + 120, rect.maxZ + 60)) return;
    floorMat.emissiveIntensity = 0.45 + Math.sin(t * 1.7) * 0.15;
    for (const p of pulse) p.m.emissiveIntensity = p.base + Math.sin(t * p.speed) * p.amp;
    for (const f of flames) f.forEach((m, i) => m.scale.set(1 + Math.sin(t * 9 + i) * 0.12, 1 + Math.sin(t * 7 + i * 2) * 0.25, 1));
    for (const m of mists) m.s.position.x = m.x + Math.sin(t * 0.12 + m.p) * 4;
    if (t - last < 1 / 40) return; // 落雪 40 fps 夠晒
    const step = Math.min(0.2, t - last);
    last = t;
    updateFall(t);
    for (let i = 0; i < SN; i++) {
      const s = seeds[i];
      s.y -= step * 2.0 * s.s;
      if (s.y < 0) s.y += 34;
      sp[i * 3] = s.x + Math.sin(t * 0.8 * s.s + s.p) * 1.4;
      sp[i * 3 + 1] = s.y;
      sp[i * 3 + 2] = s.z + Math.cos(t * 0.6 * s.s + s.p) * 1.4;
    }
    snowGeo.attributes.position.needsUpdate = true;
  };
}

// ❄️ 冷冷嘅藍色光：喺雪原入面（k 0–1）天空、霧、陽光都偏冷藍（main.js 喺 updateDayNight 之後叫）
const COLD_TOP = new THREE.Color(0x4f7fcc);
const COLD_BG = new THREE.Color(0xc9dcf2);
const COLD_SUN = new THREE.Color(0xd2e6ff);
export function applyTundraLight(k, scene, skyUniforms, hemi, sun) {
  if (k <= 0.001) return;
  if (scene.background?.isColor) scene.background.lerp(COLD_BG, k * 0.6);
  scene.fog.color.lerp(COLD_BG, k * 0.6);
  skyUniforms.top.value.lerp(COLD_TOP, k * 0.65);
  skyUniforms.bottom.value.lerp(COLD_BG, k * 0.5);
  sun.color.lerp(COLD_SUN, k);
  hemi.intensity *= 1 + 0.1 * k; // 雪地反光：亮少少（hemi.color 唔郁：daynight.js 唔會每格重設佢）
}
