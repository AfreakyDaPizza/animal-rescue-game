// 🦹 生態區 Boss 模型 v2（小朋友 Issue #38 2026-12-11：「holy rune giant design I WISH YOU CAN DO SOMETHING SIMULAR TO THE BIOME BOSSES」）
// 跟 🗿 Rune Giant（runeGiant.js）嘅做法：圓潤雕塑款（橢圓球、膠囊、車床形）代替方塊、有紋理嘅物料
//   （格仔恤衫、牛仔布、迷彩、反光衣、細條紋西裝、警告斜紋、生鏽船身）、一層層裝備（衫 + 吊帶 + 皮帶 + 袋）、
//   細細粒發光點綴（眼、工具、徽章，用 bloom 發光，冇燈）、idle／行／追／打動畫
// 6 個：Lumberjack、Captain Oil Spill、Hunter、Oil Driller、Smuggler King、Mega Digger（bosses.js BUILDERS 用）
//
// 骨架同舊 blockPerson 一樣：{ g, root, legs[2], arms[2], head, torso }（bosses.js animateRig、intro.js、labScenes.js、labBoss.js 用）
// ⚠️ Boss 皮膚（cowboy／santa／tundra／bounty／meteoric／demonic／rune）靠呢幾條規矩，改模型要守住：
//   - head 第一個 mesh = 個頭殼（量大細）；帽 = head 入面 position.y > 0.28 嘅 mesh（換皮膚會收埋）
//   - torso 第一個 mesh = 個身（量大細）
//   - arms 每隻：第一個 mesh = 袖、第二個 = 手；legs 每隻：第一個 mesh = 褲
// 效能：每個關節每種物料焊做一個 mesh（part().to()）；冇燈；物料全部 Boss 共用
// 動畫：g.userData.extra(time, moving, boss)（animateRig 每格叫，手腳擺完之後；moving > 0.8 = 追緊人 → 出招）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glyphGeometry } from './runeArt.js'; // 淨係 import（唔改 runeArt.js）

const PI = Math.PI;
const TAU = PI * 2;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

// ---------- 砌模型工具 ----------
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}
// 一組零件：每種物料（slot）收埋啲 geometry，to() 嗰陣焊做一個 mesh
export function part() {
  const lists = new Map();
  const api = {
    put(slot, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) {
      const g = prep(geo);
      _s.set(1, 1, 1);
      if (s != null) Array.isArray(s) ? _s.set(s[0], s[1], s[2]) : _s.setScalar(s);
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s);
      g.applyMatrix4(_m);
      if (!lists.has(slot)) lists.set(slot, []);
      lists.get(slot).push(g);
      return api;
    },
    box: (slot, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.25) => api.put(slot, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r), x, y, z, rx, ry, rz),
    cube: (slot, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => api.put(slot, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz),
    // 橢圓球（三個半徑）
    ell: (slot, a, b, c, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) => api.put(slot, new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7))), x, y, z, rx, ry, rz, [a, b, c]),
    cap: (slot, r, len, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sz = sx) => api.put(slot, new THREE.CapsuleGeometry(r, len, 4, 12), x, y, z, rx, ry, rz, [sx, 1, sz]),
    cyl: (slot, rt, rb, h, x, y, z, rx = 0, ry = 0, rz = 0, n = 14) => api.put(slot, new THREE.CylinderGeometry(rt, rb, h, n), x, y, z, rx, ry, rz),
    cone: (slot, r, h, x, y, z, rx = 0, ry = 0, rz = 0, n = 8) => api.put(slot, new THREE.ConeGeometry(r, h, n), x, y, z, rx, ry, rz),
    torus: (slot, R, t, x, y, z, rx = 0, ry = 0, rz = 0, arc = TAU, s = null, seg = 24) => api.put(slot, new THREE.TorusGeometry(R, t, 6, seg, arc), x, y, z, rx, ry, rz, s),
    gem: (slot, r, x, y, z, sy = 1.6, rx = 0, ry = 0, rz = 0) => api.put(slot, new THREE.OctahedronGeometry(r, 0), x, y, z, rx, ry, rz, [1, sy, 1]),
    lathe: (slot, pts, x = 0, y = 0, z = 0, n = 20, rx = 0, ry = 0, rz = 0, s = null) => api.put(slot, new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), x, y, z, rx, ry, rz, s),
    // 符文（runeArt.js 嘅 12 個符文；預設面向 -z）
    glyph: (slot, i, w, x, y, z, ry = PI, depth = 0.03, thick = 0.14, rx = 0, rz = 0) => api.put(slot, glyphGeometry(i, w, depth, thick).clone(), x, y, z, rx, ry, rz),
    // 橢圓圈（皮帶、袖口）：喺 xz 平面，a × c 半徑，t = 粗幼
    ring: (slot, a, c, t, x, y, z, rx = 0, rz = 0) => api.put(slot, new THREE.TorusGeometry(1, t / Math.min(a, c), 6, 28), x, y, z, PI / 2 + rx, 0, rz, [a, c, Math.min(a, c)]),
    // 喺某個 parent 起 mesh；lift = mesh 嘅位置（帽要 y > 0.28，皮膚先識收埋）
    to(parent, M, lift = null) {
      const out = [];
      for (const [slot, list] of lists) {
        if (!M[slot]) throw new Error(`bossModels: no material ${slot}`);
        const geo = mergeGeometries(list);
        list.forEach((x) => x.dispose());
        const mesh = new THREE.Mesh(geo, M[slot]);
        if (lift) {
          geo.translate(-lift[0], -lift[1], -lift[2]);
          mesh.position.set(lift[0], lift[1], lift[2]);
        }
        mesh.name = slot;
        mesh.castShadow = !M[slot].transparent && !M[slot].isMeshBasicMaterial;
        parent.add(mesh);
        out.push(mesh);
      }
      lists.clear();
      return out;
    },
  };
  return api;
}
export function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
// 身面上某一點（幾個橢圓球最出嗰個）：front = -1 前面、+1 後面
function surf(ells, x, y, front = -1) {
  let best = null;
  for (const [cx, cy, cz, a, b, c] of ells) {
    const k = 1 - ((x - cx) / a) ** 2 - ((y - cy) / b) ** 2;
    if (k <= 0) continue;
    const z = cz + front * c * Math.sqrt(k);
    if (best == null || (front < 0 ? z < best : z > best)) best = z;
  }
  return best ?? 0;
}
// 一條帶（吊帶、斜孭帶）貼住個身，由 (x0,y0) 去 (x1,y1)
function strap(P, slot, ells, x0, y0, x1, y1, w, t, front = -1, n = 7) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const rz = Math.atan2(-(x1 - x0), y1 - y0);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    const dy = (y1 - y0) / n;
    const za = surf(ells, x0 + (x1 - x0) * (u - 0.5 / n), y - dy / 2, front);
    const zb = surf(ells, x0 + (x1 - x0) * (u + 0.5 / n), y + dy / 2, front);
    const rx = Math.atan2(zb - za, Math.hypot(dy, (x1 - x0) / n)) * Math.sign(dy || 1);
    P.box(slot, w, (len / n) * 1.12, t, x, y, surf(ells, x, y, front) + front * t * 0.3, rx, 0, rz, 0.3);
  }
}

// ---------- 紋理（canvas，像素風，同 Rune Giant 一樣 Nearest）----------
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
function tex(size, draw, rep = [1, 1], seed = 7) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  draw(x, size, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  t.magFilter = THREE.NearestFilter;
  return t;
}
const noise = (x, n, r, k = 120, a = 0.12) => {
  for (let i = 0; i < k; i++) {
    x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`;
    x.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 2);
  }
};
const PAINT = {
  // 🟥⬛ 水牛格仔恤衫（Lumberjack）
  plaid(x, n, r) {
    x.fillStyle = '#c62828';
    x.fillRect(0, 0, n, n);
    x.fillStyle = 'rgba(18,8,8,0.55)';
    x.fillRect(0, 0, n / 2, n);
    x.fillRect(0, 0, n, n / 2);
    x.fillStyle = 'rgba(255,200,160,0.18)';
    for (const p of [n * 0.25, n * 0.75]) {
      x.fillRect(p, 0, 1, n);
      x.fillRect(0, p, n, 1);
    }
    noise(x, n, r, 90, 0.1);
  },
  // 👖 牛仔布（斜紋 + 橙色車線）
  denim(x, n, r) {
    x.fillStyle = '#2e5a96';
    x.fillRect(0, 0, n, n);
    x.strokeStyle = 'rgba(160,200,255,0.16)';
    for (let i = -n; i < n * 2; i += 3) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + n, n);
      x.stroke();
    }
    noise(x, n, r, 100, 0.12);
    x.fillStyle = '#e0a040';
    for (let i = 0; i < n; i += 4) x.fillRect(4, i, 1, 2);
  },
  // 🌿 迷彩（Hunter）
  camo(x, n, r) {
    x.fillStyle = '#6f7d3c';
    x.fillRect(0, 0, n, n);
    for (const [c, k] of [['#4b5a26', 9], ['#9a8752', 7], ['#3a3020', 6]]) {
      x.fillStyle = c;
      for (let i = 0; i < k; i++) {
        const cx = r() * n;
        const cy = r() * n;
        for (let j = 0; j < 5; j++) {
          x.beginPath();
          x.ellipse((cx + (r() - 0.5) * 14 + n) % n, (cy + (r() - 0.5) * 10 + n) % n, 4 + r() * 7, 3 + r() * 5, r() * PI, 0, TAU);
          x.fill();
        }
      }
    }
    noise(x, n, r, 60, 0.08);
  },
  khaki(x, n, r) {
    x.fillStyle = '#b39b6e';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 140, 0.12);
    x.fillStyle = 'rgba(90,70,40,0.5)';
    for (let i = 0; i < n; i += 4) x.fillRect(n - 6, i, 1, 2);
  },
  // 🦺 橙色反光工作服（Oil Driller，有油漬）
  hivis(x, n, r) {
    x.fillStyle = '#f26a0a';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 120, 0.1);
    x.fillStyle = 'rgba(30,20,20,0.55)';
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.ellipse(r() * n, r() * n, 2 + r() * 6, 2 + r() * 4, r() * PI, 0, TAU);
      x.fill();
    }
  },
  // 🕴️ 細條紋西裝（Smuggler King）
  pinstripe(x, n) {
    x.fillStyle = '#23232b';
    x.fillRect(0, 0, n, n);
    x.fillStyle = 'rgba(190,190,215,0.35)';
    for (let i = 3; i < n; i += 8) x.fillRect(i, 0, 1, n);
  },
  velvet(x, n, r) {
    const gr = x.createLinearGradient(0, 0, n, 0);
    gr.addColorStop(0, '#7f0d18');
    gr.addColorStop(0.5, '#b3172a');
    gr.addColorStop(1, '#7f0d18');
    x.fillStyle = gr;
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 80, 0.08);
  },
  // 白毛 + 黑點（皇袍嘅毛邊）
  ermine(x, n, r) {
    x.fillStyle = '#f4f1ea';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 60, 0.06);
    x.fillStyle = '#111';
    for (let i = 0; i < 6; i++) {
      const px = r() * n;
      const py = r() * n;
      x.fillRect(px, py, 2, 5);
      x.fillRect(px - 1, py + 1, 4, 1);
    }
  },
  // ⚠️ 黃黑警告斜紋
  hazard(x, n) {
    x.fillStyle = '#ffb300';
    x.fillRect(0, 0, n, n);
    x.fillStyle = '#1b1b1b';
    for (let i = -n; i < n * 2; i += 16) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + 8, 0);
      x.lineTo(i + 8 - n, n);
      x.lineTo(i - n, n);
      x.fill();
    }
  },
  // 🟡 挖土機黃油漆（刮花 + 污漬 + 鉚釘）
  digger(x, n, r) {
    x.fillStyle = '#ffb300';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 130, 0.1);
    x.strokeStyle = 'rgba(80,50,10,0.35)';
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      const px = r() * n;
      const py = r() * n;
      x.moveTo(px, py);
      x.lineTo(px + (r() - 0.5) * 18, py + (r() - 0.5) * 6);
      x.stroke();
    }
    x.fillStyle = 'rgba(60,40,20,0.35)';
    x.fillRect(0, n - 10, n, 10);
    for (const [px, py] of [[4, 4], [n - 6, 4], [4, n - 6], [n - 6, n - 6]]) {
      x.fillStyle = '#8a5d00';
      x.fillRect(px, py, 3, 3);
      x.fillStyle = '#ffe08a';
      x.fillRect(px, py, 1, 1);
    }
  },
  // 履帶（打橫一格格，會捲）
  tread(x, n) {
    x.fillStyle = '#2c2c2c';
    x.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 8) {
      x.fillStyle = '#121212';
      x.fillRect(0, i, n, 4);
      x.fillStyle = '#4a4a4a';
      x.fillRect(0, i + 4, n, 1);
    }
  },
  // 🛢️ 生鏽黑船身（啡色鏽水流落嚟）
  hull(x, n, r) {
    x.fillStyle = '#25292e';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 100, 0.1);
    for (let i = 0; i < 9; i++) {
      const px = r() * n;
      const len = 10 + r() * 30;
      const gr = x.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(150,70,25,0.75)');
      gr.addColorStop(1, 'rgba(150,70,25,0)');
      x.fillStyle = gr;
      x.fillRect(px, 0, 2 + r() * 2, len);
    }
    x.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < n; i += 16) x.fillRect(0, i, n, 1);
  },
  // 🪵 木紋
  wood(x, n, r) {
    x.fillStyle = '#8a5a33';
    x.fillRect(0, 0, n, n);
    for (let i = 0; i < 18; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(60,34,16,${0.25 + r() * 0.3})` : `rgba(190,140,90,${0.12 + r() * 0.2})`;
      x.fillRect(r() * n, 0, 1 + r() * 2, n);
    }
  },
  deck(x, n, r) {
    PAINT.wood(x, n, r);
    x.fillStyle = 'rgba(40,20,8,0.7)';
    for (let i = 0; i < n; i += 8) x.fillRect(i, 0, 1, n);
  },
  // 🧶 冷帽（一行行 V 字針）
  knit(x, n) {
    x.fillStyle = '#b71c1c';
    x.fillRect(0, 0, n, n);
    x.strokeStyle = 'rgba(255,150,150,0.35)';
    x.lineWidth = 1;
    for (let yy = 0; yy < n; yy += 4) {
      for (let xx = 0; xx < n; xx += 4) {
        x.beginPath();
        x.moveTo(xx, yy);
        x.lineTo(xx + 2, yy + 3);
        x.lineTo(xx + 4, yy);
        x.stroke();
      }
    }
  },
  leather(x, n, r) {
    x.fillStyle = '#6b4128';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 80, 0.14);
    x.fillStyle = '#e8c890';
    for (let i = 0; i < n; i += 6) {
      x.fillRect(i, 3, 3, 1);
      x.fillRect(i, n - 4, 3, 1);
    }
  },
  navy(x, n, r) {
    x.fillStyle = '#1b2563';
    x.fillRect(0, 0, n, n);
    noise(x, n, r, 100, 0.08);
  },
};
const TEX = {};
const T = (name, rep = [1, 1]) => {
  const key = name + rep.join('x');
  if (!TEX[key]) TEX[key] = tex(64, PAINT[name], rep, name.length * 7 + 3);
  return TEX[key];
};

// ---------- 物料（全部 Boss 共用，第一次用先整）----------
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const hdr = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    skin: std(0xf1c09a, { roughness: 0.65 }),
    skinD: std(0xdc9f7a, { roughness: 0.7 }),
    cheek: std(0xee8f7f, { roughness: 0.7 }),
    stubble: std(0xb68b70, { roughness: 0.9 }),
    socket: std(0x3a1c18, { roughness: 0.8 }),
    eye: hdr(1.9, 0.1, 0.06), // 嬲嬲紅光眼（bloom 會發光）
    white: std(0xf5f5f5, { roughness: 0.5 }),
    dark: std(0x1c1c1f, { roughness: 0.6 }),
    rubber: std(0x222326, { roughness: 0.85 }),
    gold: std(0xffc93c, { metalness: 0.55, roughness: 0.28, emissive: 0x8a5200, emissiveIntensity: 0.45 }),
    brass: std(0xd9a441, { metalness: 0.6, roughness: 0.35, emissive: 0x4a2c00, emissiveIntensity: 0.3 }),
    steel: std(0xaeb9c4, { metalness: 0.7, roughness: 0.28 }),
    chrome: std(0xe3e9ef, { metalness: 0.9, roughness: 0.15 }),
    iron: std(0x5b6168, { metalness: 0.6, roughness: 0.45 }),
    wood: std(0xffffff, { map: T('wood', [1, 2]), roughness: 0.8 }),
    leather: std(0xffffff, { map: T('leather'), roughness: 0.8 }),
    leatherD: std(0x3e2418, { roughness: 0.85 }),
    // 🪓 Lumberjack
    plaid: std(0xffffff, { map: T('plaid', [2, 2]), roughness: 0.9 }),
    plaidD: std(0xffffff, { map: T('plaid', [3, 3]), roughness: 0.9, color: 0xb0b0b0 }),
    denim: std(0xffffff, { map: T('denim', [2, 2]), roughness: 0.9 }),
    denimL: std(0x9bb7dc, { map: T('denim', [2, 1]), roughness: 0.9 }),
    knit: std(0xffffff, { map: T('knit', [3, 2]), roughness: 1 }),
    knitD: std(0x8a8a8a, { map: T('knit', [6, 1]), roughness: 1 }),
    beard: std(0x7a4a2a, { roughness: 1 }),
    beardD: std(0x5a321c, { roughness: 1 }),
    leaf: std(0x4caf50, { roughness: 0.8 }),
    ember: hdr(2.8, 1.15, 0.25), // 🔥 斧頭發光刃
    // 🛢️ Captain Oil Spill
    navy: std(0xffffff, { map: T('navy'), roughness: 0.75 }),
    hull: std(0xffffff, { map: T('hull', [2, 1]), roughness: 0.55, metalness: 0.3 }),
    hullRed: std(0xa3171b, { roughness: 0.6, metalness: 0.2 }),
    deck: std(0xffffff, { map: T('deck', [2, 2]), roughness: 0.85 }),
    paintW: std(0xeceff1, { roughness: 0.5 }),
    funnel: std(0xc62828, { roughness: 0.5 }),
    oil: std(0x0b090f, { roughness: 0.12, metalness: 0.6, emissive: 0x2a1060, emissiveIntensity: 0.3 }), // 黑油（紫色油光）
    oilGlow: hdr(0.75, 0.3, 2.0), // 💜 紫色油滴徽章
    oilBeard: std(0x141018, { roughness: 0.3, metalness: 0.15, emissive: 0x1c0a3c, emissiveIntensity: 0.5 }), // 油光黑鬚
    barrel: std(0x1565c0, { metalness: 0.45, roughness: 0.35 }),
    porthole: hdr(2.4, 1.9, 0.9),
    smoke: std(0x2a2a30, { transparent: true, opacity: 0.7, roughness: 1, depthWrite: false }),
    // 🎯 Hunter
    camo: std(0xffffff, { map: T('camo', [2, 2]), roughness: 0.9 }),
    khaki: std(0xffffff, { map: T('khaki', [2, 2]), roughness: 0.9 }),
    canvas: std(0x8a7a52, { roughness: 0.95 }),
    feather: std(0xd84315, { roughness: 0.7 }),
    amber: hdr(3.0, 1.9, 0.35), // 🏮 琥珀色燈
    net: new THREE.MeshBasicMaterial({ color: 0xfff3d0, wireframe: true, transparent: true, opacity: 0.75 }),
    glass: std(0x7fd6ff, { roughness: 0.05, metalness: 0.3, emissive: 0x0a4a70, emissiveIntensity: 0.5 }),
    // 🦺 Oil Driller
    hivis: std(0xffffff, { map: T('hivis', [2, 2]), roughness: 0.85 }),
    reflect: std(0xe8eef2, { roughness: 0.3, metalness: 0.2, emissive: 0x9fb8c8, emissiveIntensity: 0.35 }),
    hardhat: std(0xffd600, { roughness: 0.35 }),
    cyan: hdr(0.6, 2.4, 3.2), // 💡 頭燈、壓力錶
    redGrip: std(0xd32f2f, { roughness: 0.6 }),
    tank: std(0x37474f, { metalness: 0.5, roughness: 0.4 }),
    mustacheG: std(0x9e9e9e, { roughness: 1 }),
    soot: std(0x3b3030, { roughness: 1, transparent: true, opacity: 0.55 }),
    // 👑 Smuggler King
    suit: std(0xffffff, { map: T('pinstripe', [3, 3]), roughness: 0.6 }),
    shirt: std(0xf7f7f2, { roughness: 0.6 }),
    tie: std(0xc4121f, { roughness: 0.5 }),
    velvet: std(0xffffff, { map: T('velvet', [2, 2]), roughness: 0.95, side: THREE.DoubleSide }),
    ermine: std(0xffffff, { map: T('ermine', [3, 3]), roughness: 1 }),
    shoe: std(0x111114, { roughness: 0.2, metalness: 0.3 }),
    shades: std(0x0b0b10, { roughness: 0.05, metalness: 0.7 }),
    hair: std(0x161212, { roughness: 0.35, metalness: 0.2 }),
    goldGlow: hdr(3.0, 2.2, 0.45), // ✨ 金光寶石
    ruby: hdr(3.0, 0.3, 0.5),
    emerald: hdr(0.4, 2.8, 1.0),
    sapphire: hdr(0.5, 1.2, 3.2),
    // 🚜 Mega Digger
    paint: std(0xffffff, { map: T('digger'), roughness: 0.5, metalness: 0.15 }),
    hazard: std(0xffffff, { map: T('hazard', [2, 1]), roughness: 0.5 }),
    tread: std(0xffffff, { map: T('tread', [1, 3]), roughness: 0.9 }),
    cabGlass: std(0x4fc3f7, { roughness: 0.05, metalness: 0.5, emissive: 0x0d47a1, emissiveIntensity: 0.4, transparent: true, opacity: 0.85 }),
    headlight: hdr(2.2, 0.75, 0.08),
    beacon: std(0xff6d00, { emissive: 0xff6d00, emissiveIntensity: 2.0, roughness: 0.2, transparent: true, opacity: 0.92 }),
    vent: hdr(2.6, 0.8, 0.15),
    // 🛡️ Enchanted Royal Guardian
    armour: std(0xf4f2ea, { metalness: 0.45, roughness: 0.3 }),
    armourD: std(0xc9cfd8, { metalness: 0.6, roughness: 0.3 }),
    royal: std(0x1d4fb8, { roughness: 0.8 }),
    cape: std(0x4a148c, { roughness: 0.9, side: THREE.DoubleSide }),
    crystal: std(0xbff6ff, { emissive: 0x26c6da, emissiveIntensity: 0.9, roughness: 0.08, flatShading: true, transparent: true, opacity: 0.88 }),
    rune: hdr(0.35, 2.6, 2.8), // 💠 青色符文光
    gemPink: hdr(2.4, 0.6, 2.8),
  };
  MAT.tread.map.wrapT = THREE.RepeatWrapping;
  return MAT;
}

// ---------- 動畫小工具 ----------
const ease = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const blink = (t, off = 0) => (((t + off) % 3.9) < 0.12 ? 0.15 : 1);
// 劈落嚟：k 0…1 一個循環；舉高慢慢、劈落快
function chop(k, up, down) {
  return k < 0.62 ? lerp(down, up, ease(k / 0.62)) : lerp(up, down, ease((k - 0.62) / 0.38));
}

// ---------- 人形骨架（大隻佬比例）----------
// 腳：hip (±0.31, 1.2)；身：torso group (0, TY)；膊頭 (±SX, 2.36)；頭：(0, 2.8)
const TY = 1.88;
const BODY = [[0, 0.1, 0, 0.68, 0.62, 0.44], [0, -0.32, -0.04, 0.62, 0.42, 0.44]]; // 心口 + 肚（torso 本地）
function legs(root, M, o) {
  return [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.31, 1.2, 0);
    // 1) 褲（第一個 mesh）
    part().ell(o.pants, 0.29, 0.3, 0.3, 0, -0.03, 0).cyl(o.pants, 0.28, 0.22, 0.92, 0, -0.5, 0).to(hip, M);
    // 2) 靴
    const P = part();
    P.box(o.boot, 0.5, 0.36, 0.6, 0, -1.02, -0.05, 0, 0, 0, 0.4).ell(o.boot, 0.25, 0.18, 0.22, 0, -1.03, -0.32);
    P.box(o.sole || 'rubber', 0.54, 0.1, 0.8, 0, -1.15, -0.1, 0, 0, 0, 0.3);
    o.leg?.(P, s);
    P.to(hip, M);
    return hip;
  });
}
function arms(root, M, o) {
  return [-1, 1].map((s) => {
    const sh = pivot(root, s * (o.sx || 0.92), 2.36, o.sz || 0);
    // 1) 袖（第一個 mesh）：膊頭波 + 手臂
    part().ell(o.sleeve, 0.3, 0.27, 0.3, 0, -0.03, 0).cap(o.sleeve, 0.25, o.short ? 0.3 : 0.52, 0, o.short ? -0.32 : -0.42, 0).to(sh, M);
    // 2) 手（揸住拳）
    const H = part().ell(o.hand, 0.25, 0.22, 0.27, 0, -1.08, 0);
    for (let i = 0; i < 4; i++) H.ell(o.hand, 0.07, 0.075, 0.07, (i - 1.5) * 0.085, -1.16, -0.2, 0, 0, 0, 8); // 指骨
    H.to(sh, M);
    // 3) 其他（袖口、手臂）
    const P = part();
    if (o.short) P.cap(o.forearm || 'skin', 0.21, 0.24, 0, -0.84, 0);
    o.arm?.(P, s);
    P.to(sh, M);
    return sh;
  });
}
// 頭：頭殼 → 面（五官）→ 眼（會眨）→ 帽（lift > 0.28）
function headBase(root, M, o) {
  const head = pivot(root, 0, 2.8, o.hz || 0);
  part().ell(o.skin || 'skin', 0.4, 0.44, 0.41, 0, 0.1, 0).to(head, M); // 1) 頭殼
  const F = part();
  if (!o.helmet) {
    F.ell(o.skin || 'skin', 0.32, 0.18, 0.3, 0, -0.18, -0.06); // 下巴
    F.ell(o.skinD || 'skinD', 0.085, 0.1, 0.1, 0, 0.07, -0.42); // 鼻
    for (const s of [-1, 1]) {
      F.ell(o.skin || 'skin', 0.07, 0.12, 0.09, s * 0.41, 0.1, 0); // 耳
      F.ell('socket', 0.1, 0.06, 0.05, s * 0.16, 0.2, -0.35);
      if (!o.noCheek) F.ell('cheek', 0.09, 0.06, 0.05, s * 0.24, 0.02, -0.32);
      F.box(o.brow || 'beard', 0.25, 0.08, 0.1, s * 0.17, 0.33, -0.37, -0.15, 0, s * 0.32, 0.4);
    }
  }
  o.face?.(F);
  F.to(head, M);
  const eyes = pivot(head, 0, 0.2, -0.39);
  const eye = o.eye || 'eye';
  part().ell(eye, 0.065, 0.038, 0.03, -0.16, 0, 0, 0, 0, -0.25).ell(eye, 0.065, 0.038, 0.03, 0.16, 0, 0, 0, 0, 0.25).to(eyes, M);
  if (o.hat) {
    const Hh = part();
    o.hat(Hh);
    Hh.to(head, M, [0, 0.42, 0]);
  }
  return { head, eyes };
}
function humanoid(o) {
  const M = mats();
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const Pp = part().ell(o.pants, 0.62, 0.32, 0.4, 0, 1.22, 0);
  o.pelvis?.(Pp);
  Pp.to(root, M);
  const L = legs(root, M, o);
  const torso = pivot(root, 0, TY, 0);
  const C = part();
  for (const [x, y, z, a, b, c] of BODY) C.ell(o.shirt, a, b, c, x, y, z);
  C.to(torso, M); // 1) 身
  const D = part();
  D.cyl(o.skin || 'skin', 0.2, 0.24, 0.3, 0, 0.66, 0); // 頸
  o.torso?.(D, BODY);
  D.to(torso, M);
  const A = arms(root, M, o);
  const { head, eyes } = headBase(root, M, o);
  return { g, root, legs: L, arms: A, head, torso, eyes, M };
}
// 每隻人形 Boss 都有：望下望下、眨眼、身微微搖
function lookAround(rig, t, chase, off = 0) {
  rig.head.rotation.y = chase ? Math.sin(t * 6) * 0.06 : Math.sin(t * 0.45 + off) * 0.35;
  rig.head.rotation.x = chase ? -0.1 : Math.sin(t * 0.7 + off) * 0.05;
  rig.eyes.scale.y = blink(t, off);
}

// =====================================================================
// 🪓 Biome 1：LUMBERJACK —— 大隻伐木佬：水牛格仔恤衫（摺袖）、牛仔褲 + 吊帶、紅冷帽、
//   好大把啡色鬍鬚（夾住片葉）、背住一把鋸、手揸發橙光刃嘅大斧頭；追人就舉高斧頭劈
// =====================================================================
function axeHead() {
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0.2);
  s.lineTo(0.22, 0.16);
  s.quadraticCurveTo(0.42, 0.24, 0.52, 0.36);
  s.quadraticCurveTo(0.66, 0, 0.52, -0.36);
  s.quadraticCurveTo(0.42, -0.24, 0.22, -0.16);
  s.lineTo(-0.04, -0.2);
  s.lineTo(-0.04, 0.2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.04);
  g.rotateY(PI / 2);
  return g;
}
function axeEdge() {
  const s = new THREE.Shape();
  s.moveTo(0.5, 0.36);
  s.quadraticCurveTo(0.66, 0, 0.5, -0.36);
  s.quadraticCurveTo(0.6, 0, 0.5, 0.36);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false, curveSegments: 10 });
  g.translate(0.02, 0, -0.065);
  g.rotateY(PI / 2);
  return g;
}
export function lumberjackV2() {
  const rig = humanoid({
    shirt: 'plaid',
    pants: 'denim',
    boot: 'leather',
    sleeve: 'plaid',
    hand: 'skin',
    short: true,
    brow: 'beardD',
    leg(P) {
      P.ring('denimL', 0.245, 0.245, 0.06, 0, -0.86, 0); // 摺起嘅褲腳
      for (let i = 0; i < 3; i++) P.cube('leatherD', 0.26, 0.03, 0.03, 0, -0.93 - i * 0.07, -0.33 + i * 0.012);
    },
    arm(P, s) {
      P.ring('plaidD', 0.27, 0.27, 0.075, 0, -0.66, 0); // 摺袖
      if (s > 0) P.box('leatherD', 0.3, 0.1, 0.3, 0, -0.92, 0, 0, 0, 0, 0.3); // 護腕
    },
    torso(D, E) {
      // 領 + 鈕 + 心口袋
      for (const s of [-1, 1]) D.box('plaidD', 0.3, 0.2, 0.08, s * 0.16, 0.6, surf(E, s * 0.16, 0.6) - 0.02, -0.5, 0, s * 0.5, 0.3);
      for (let i = 0; i < 4; i++) D.ell('dark', 0.035, 0.035, 0.02, 0, 0.45 - i * 0.22, surf(E, 0, 0.45 - i * 0.22) - 0.005, 0, 0, 0, 8);
      for (const s of [-1, 1]) D.box('plaidD', 0.26, 0.2, 0.06, s * 0.3, 0.22, surf(E, s * 0.3, 0.22) - 0.01, -0.25, 0, 0, 0.3);
      // 吊帶（前面落到褲頭、後面交叉）
      for (const s of [-1, 1]) {
        strap(D, 'leather', E, s * 0.36, 0.62, s * 0.3, -0.55, 0.12, 0.05);
        strap(D, 'leather', E, s * 0.36, 0.62, -s * 0.12, -0.5, 0.12, 0.05, 1);
        D.ell('brass', 0.045, 0.045, 0.03, s * 0.3, -0.45, surf(E, s * 0.3, -0.45) - 0.05, 0, 0, 0, 8);
      }
      // 皮帶 + 發光扣
      D.ring('leatherD', 0.62, 0.46, 0.08, 0, -0.66, -0.03);
      D.box('brass', 0.24, 0.18, 0.06, 0, -0.66, -0.5, 0, 0, 0, 0.3);
      D.box('ember', 0.12, 0.07, 0.03, 0, -0.66, -0.535, 0, 0, 0, 0.3);
      // 背後一把大鋸（斜斜孭住）
      D.cube('steel', 0.05, 1.55, 0.3, -0.05, 0.05, 0.56, 0.08, PI / 2, 0.75);
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) * 0.13;
        D.cone('steel', 0.04, 0.09, -0.05 + Math.sin(0.75) * -u + Math.cos(0.75) * 0.17, 0.05 + Math.cos(0.75) * u + Math.sin(0.75) * 0.17, 0.57, 0, 0, -0.75 - PI / 2, 3);
      }
      for (const k of [-1, 1]) D.box('wood', 0.13, 0.3, 0.13, -0.05 - Math.sin(0.75) * k * 0.85, 0.05 + Math.cos(0.75) * k * 0.85, 0.57, 0, 0, 0.75, 0.4);
    },
    face(F) {
      // 好大把鬍鬚 + 鬚（蓋住個口）
      F.ell('beard', 0.42, 0.3, 0.3, 0, -0.16, -0.14);
      F.ell('beard', 0.32, 0.3, 0.24, 0, -0.42, -0.2);
      F.ell('beard', 0.18, 0.2, 0.16, 0, -0.62, -0.22);
      for (const s of [-1, 1]) {
        F.ell('beard', 0.16, 0.3, 0.24, s * 0.3, -0.06, -0.08);
        F.ell('beardD', 0.18, 0.07, 0.08, s * 0.11, -0.03, -0.42, 0, 0, s * 0.35);
      }
      F.ell('leaf', 0.07, 0.03, 0.05, 0.18, -0.42, -0.4, 0.3, 0.5, 0.6, 8); // 鬍鬚夾住片葉
      F.ell('leaf', 0.05, 0.025, 0.04, -0.22, -0.3, -0.38, 0.2, -0.4, -0.5, 8);
    },
    hat(H) {
      H.lathe('knit', [[0.43, 0.24], [0.45, 0.38], [0.43, 0.53], [0.35, 0.67], [0.2, 0.76], [0.001, 0.79]]);
      H.ring('knitD', 0.45, 0.45, 0.09, 0, 0.3, 0);
      H.ell('paintW', 0.15, 0.14, 0.15, 0, 0.86, 0, 0, 0, 0, 10); // 毛毛球
    },
  });
  const { M } = rig;
  // 🪓 斧頭（喺右手）
  const axe = pivot(rig.arms[1], 0, -1.08, 0);
  part()
    .cyl('wood', 0.065, 0.08, 1.85, 0, 0.45, 0)
    .cyl('leatherD', 0.095, 0.095, 0.38, 0, 0, 0)
    .put('steel', axeHead(), 0, 1.2, 0)
    .box('steel', 0.16, 0.26, 0.2, 0, 1.2, 0.12, 0, 0, 0, 0.3)
    .put('ember', axeEdge(), 0, 1.2, 0)
    .cyl('brass', 0.1, 0.1, 0.06, 0, 1.38, 0)
    .to(axe, M);
  axe.rotation.x = -1.25;
  rig.g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    lookAround(rig, t, chase);
    if (chase) {
      const k = (t * 1.6) % 1;
      rig.arms[1].rotation.x = chop(k, 3.0, 0.45);
      rig.arms[1].rotation.z = 0;
      rig.arms[0].rotation.x = chop(k, 1.1, 0.35);
      axe.rotation.set(-1.45, 0, 0);
      rig.root.rotation.x = -0.12 + (k > 0.62 ? Math.sin(((k - 0.62) / 0.38) * PI) * -0.15 : 0);
    } else {
      // 企定：斧頭斜斜揸喺身前（準備好）
      const still = 1 - Math.min(1, moving * 2);
      rig.arms[1].rotation.x = lerp(rig.arms[1].rotation.x, 0.45 + Math.sin(t * 1.3) * 0.04, still);
      rig.arms[1].rotation.z = 0;
      axe.rotation.set(lerp(-1.25, -0.6, still), 0, 0.45 * still);
    }
    M.ember.color.setRGB(2.8 * (0.85 + Math.sin(t * 3) * 0.15), 1.15, 0.25);
  };
  return rig;
}

// =====================================================================
// 🛢️ Biome 2：CAPTAIN OIL SPILL —— 揸住一隻漏油細油輪嘅船長：生鏽黑船身 + 紅船底 + 白帶、木甲板、
//   發光舷窗、紅煙囪（紫色油滴徽章、噴黑煙）、油桶、船舵（佢雙手揸住轉）；
//   海軍大褸雙排金鈕、金肩章（流蘇）、捲捲黑鬚 + 滴油大鬍鬚、單片眼鏡、船長帽（紫色油滴徽章）
// =====================================================================
function hullShape(scale = 1) {
  const s = new THREE.Shape();
  const k = scale;
  // 平面（x, -z）：船頭 = +y（即 -z）
  s.moveTo(-1.35 * k, -2.05 * k);
  s.lineTo(1.35 * k, -2.05 * k);
  s.quadraticCurveTo(1.5 * k, -2.05 * k, 1.5 * k, -1.8 * k);
  s.lineTo(1.5 * k, 0.6 * k);
  s.quadraticCurveTo(1.45 * k, 1.9 * k, 0, 2.75 * k);
  s.quadraticCurveTo(-1.45 * k, 1.9 * k, -1.5 * k, 0.6 * k);
  s.lineTo(-1.5 * k, -1.8 * k);
  s.quadraticCurveTo(-1.5 * k, -2.05 * k, -1.35 * k, -2.05 * k);
  return s;
}
function hullSlab(k, h, bevel = 0.08) {
  const g = new THREE.ExtrudeGeometry(hullShape(k), { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  g.rotateX(-PI / 2);
  // UV：用 (x, y) 世界座標，船身紋理橫向鋪
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) * 0.25, p.getY(i) * 0.6);
  return g;
}
export function captainOilV2() {
  const M = mats();
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  // 腳收埋喺船入面（animateRig 要用）
  const L = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.3, 1.1, -0.2);
    part().cap('navy', 0.22, 0.4, 0, -0.35, 0).to(hip, M);
    return hip;
  });
  // ---------- 船 ----------
  const hull = pivot(root, 0, 0, 0);
  const B = part();
  B.put('hullRed', hullSlab(0.9, 0.45), 0, 0.12, 0.25);
  B.put('hull', hullSlab(1.0, 0.75), 0, 0.5, 0.25);
  B.put('paintW', hullSlab(1.025, 0.1, 0.03), 0, 1.03, 0.25);
  B.put('deck', hullSlab(0.95, 0.06, 0.02), 0, 1.3, 0.25);
  // 船邊欄杆（金屬柱 + 扶手）
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) B.cyl('steel', 0.035, 0.035, 0.4, s * 1.45, 1.55, -0.9 + i * 0.6, 0, 0, 0, 6);
    B.cyl('steel', 0.045, 0.045, 2.5, s * 1.45, 1.75, 0.3, PI / 2, 0, 0, 6);
  }
  // 舷窗（金圈 + 發光玻璃）
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = -1.0 + i * 0.8;
      B.torus('brass', 0.13, 0.04, s * 1.6, 0.85, z, 0, PI / 2, 0, TAU, null, 14);
      B.cyl('porthole', 0.1, 0.1, 0.04, s * 1.59, 0.85, z, 0, 0, PI / 2, 12);
    }
    // 💜 船頭兩邊嘅油滴徽章
    B.ell('oilGlow', 0.13, 0.15, 0.04, s * 0.84, 0.82, -1.95, 0, s * 0.75, 0, 10);
    B.cone('oilGlow', 0.11, 0.16, s * 0.84, 1.0, -1.95, 0, s * 0.75, 0, 10);
  }
  // 煙囪（車床：底闊、頂有黑邊）+ 紫色油滴帶
  B.lathe('funnel', [[0.42, 0], [0.4, 0.4], [0.36, 1.2], [0.4, 1.35], [0.001, 1.35]], 0, 1.3, 1.55, 18);
  B.ring('dark', 0.41, 0.41, 0.07, 0, 2.62, 1.55);
  B.ring('oilGlow', 0.395, 0.395, 0.045, 0, 2.2, 1.55);
  B.ring('paintW', 0.4, 0.4, 0.04, 0, 2.05, 1.55);
  B.cyl('dark', 0.32, 0.32, 0.06, 0, 2.66, 1.55, 0, 0, 0, 14);
  // 油桶（有箍 + 警告貼紙）
  for (const s of [-1, 1]) {
    const x = s * 0.88;
    B.cyl('barrel', 0.27, 0.27, 0.66, x, 1.66, 1.25);
    for (const y of [1.46, 1.86]) B.ring('iron', 0.275, 0.275, 0.025, x, y, 1.25);
    B.cyl('oil', 0.2, 0.2, 0.02, x, 2.0, 1.25);
    B.box('hardhat', 0.24, 0.18, 0.02, x, 1.66, 0.98, 0, 0, PI / 4, 0.2);
  }
  // 船頭：錨 + 錨鏈
  B.torus('iron', 0.14, 0.04, 0, 0.82, -2.68, 0, 0, 0, PI, null, 10);
  B.cyl('iron', 0.035, 0.035, 0.36, 0, 0.98, -2.68, 0, 0, 0, 6);
  B.cyl('iron', 0.025, 0.025, 0.22, 0, 1.12, -2.68, 0, 0, PI / 2, 6);
  // 船底一灘油（黑色亮面 + 紫光）
  B.ell('oil', 1.6, 0.04, 2.2, 0, 0.03, 0.5, 0, 0, 0, 20);
  B.to(hull, M);
  // 🛞 船舵（喺船長前面，會轉）
  const wheel = pivot(hull, 0, 1.92, -1.02);
  const W = part();
  W.cyl('wood', 0.06, 0.08, 0.6, 0, -0.32, 0.05, 0, 0, 0, 8);
  W.box('wood', 0.25, 0.5, 0.2, 0, -0.55, 0.1, 0, 0, 0, 0.3);
  const wh = part();
  wh.torus('wood', 0.42, 0.05, 0, 0, 0, 0, 0, 0, TAU, null, 28);
  wh.cyl('brass', 0.09, 0.09, 0.12, 0, 0, 0, PI / 2, 0, 0, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    wh.cyl('wood', 0.025, 0.025, 0.84, 0, 0, 0, 0, 0, a, 6);
    wh.cap('wood', 0.04, 0.12, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0, 0, 0, a - PI / 2);
  }
  W.to(wheel, M);
  const spin = pivot(wheel, 0, 0, 0);
  wh.to(spin, M);
  wheel.rotation.x = -0.35;
  // ---------- 船長 ----------
  const torso = pivot(root, 0, 2.05, -0.15);
  const CE = [[0, 0.05, 0, 0.6, 0.56, 0.4], [0, -0.3, -0.03, 0.56, 0.36, 0.4]];
  const C = part();
  for (const [x, y, z, a, b, c] of CE) C.ell('navy', a, b, c, x, y, z);
  C.to(torso, M);
  const D = part();
  D.cyl('skin', 0.19, 0.22, 0.3, 0, 0.6, 0);
  D.ring('navy', 0.24, 0.24, 0.07, 0, 0.5, 0); // 企領
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) D.ell('gold', 0.045, 0.045, 0.025, s * 0.17, 0.32 - i * 0.24, surf(CE, s * 0.17, 0.32 - i * 0.24) - 0.01, 0, 0, 0, 8);
    D.box('paintW', 0.12, 0.5, 0.05, s * 0.3, 0.25, surf(CE, s * 0.3, 0.25) - 0.01, -0.3, 0, s * -0.35, 0.3); // 白翻領
  }
  D.ring('gold', 0.58, 0.42, 0.06, 0, -0.5, -0.03); // 金腰帶
  D.box('oilGlow', 0.14, 0.12, 0.04, 0, -0.5, -0.44, 0, 0, PI / 4, 0.2);
  // 心口勳章（油滴形）
  D.ell('brass', 0.07, 0.07, 0.02, -0.3, 0.15, surf(CE, -0.3, 0.15) - 0.01, 0, 0, 0, 8);
  D.cube('tie', 0.1, 0.08, 0.02, -0.3, 0.26, surf(CE, -0.3, 0.26) - 0.01);
  D.to(torso, M);
  const A = [-1, 1].map((s) => {
    const sh = pivot(root, s * 0.84, 2.5, -0.15);
    part().ell('navy', 0.3, 0.27, 0.3, 0, -0.02, 0).cap('navy', 0.22, 0.48, 0, -0.42, 0).to(sh, M);
    part().ell('dark', 0.2, 0.19, 0.22, 0, -0.98, 0).to(sh, M); // 沾晒油嘅黑手套
    const P = part();
    P.ell('gold', 0.34, 0.08, 0.32, s * 0.05, 0.22, 0); // 金肩章
    for (let i = 0; i < 6; i++) P.cyl('gold', 0.025, 0.025, 0.2, s * 0.05 + Math.cos((i / 5) * PI) * 0.28, 0.1, Math.sin((i / 5) * PI) * 0.1 - 0.05, 0, 0, 0, 5);
    P.ring('gold', 0.235, 0.235, 0.05, 0, -0.8, 0);
    P.ring('gold', 0.235, 0.235, 0.025, 0, -0.72, 0);
    P.to(sh, M);
    return sh;
  });
  const head = pivot(root, 0, 2.98, -0.15);
  part().ell('skin', 0.4, 0.44, 0.41, 0, 0.1, 0).to(head, M);
  const F = part();
  F.ell('skinD', 0.085, 0.1, 0.1, 0, 0.07, -0.42);
  for (const s of [-1, 1]) {
    F.ell('skin', 0.07, 0.12, 0.09, s * 0.41, 0.1, 0);
    F.ell('socket', 0.1, 0.06, 0.05, s * 0.16, 0.2, -0.35);
    F.box('dark', 0.25, 0.08, 0.1, s * 0.17, 0.33, -0.37, -0.15, 0, s * 0.32, 0.4);
    // 捲捲鬚（兩邊捲上去）
    F.ell('oilBeard', 0.16, 0.06, 0.07, s * 0.12, -0.03, -0.42, 0, 0, s * 0.2);
    F.torus('oilBeard', 0.07, 0.03, s * 0.29, 0.03, -0.4, 0, 0, s > 0 ? -0.6 : PI + 0.6, PI * 1.3, null, 10);
  }
  // 黑色大鬍子（油光）+ 滴落嚟嘅油
  F.ell('oilBeard', 0.38, 0.24, 0.26, 0, -0.22, -0.16);
  F.ell('oilBeard', 0.26, 0.2, 0.2, 0, -0.42, -0.22);
  for (let i = 0; i < 3; i++) F.cap('oilBeard', 0.045, 0.1 + (i % 2) * 0.1, -0.14 + i * 0.14, -0.62 - (i % 2) * 0.05, -0.25, 0, 0, 0);
  // 單片眼鏡（右眼）+ 金鏈
  F.torus('brass', 0.1, 0.018, 0.16, 0.2, -0.41, 0, 0, 0, TAU, null, 16);
  F.cyl('brass', 0.008, 0.008, 0.35, 0.25, 0.02, -0.38, 0.2, 0, 0.3, 4);
  F.to(head, M);
  const eyes = pivot(head, 0, 0.2, -0.39);
  part().ell('eye', 0.065, 0.038, 0.03, -0.16, 0, 0, 0, 0, -0.25).ell('eye', 0.065, 0.038, 0.03, 0.16, 0, 0, 0, 0, 0.25).to(eyes, M);
  // 船長帽：帽頂（車床，前面高啲）+ 黑帽簷 + 金帶 + 紫色油滴徽章
  const Hh = part();
  Hh.lathe('navy', [[0.4, 0.3], [0.44, 0.42], [0.52, 0.6], [0.5, 0.68], [0.001, 0.7]], 0, 0, 0.02, 22, 0, 0, 0, [1, 1, 1.05]);
  Hh.ring('gold', 0.43, 0.43, 0.05, 0, 0.36, 0.02);
  Hh.ell('dark', 0.42, 0.04, 0.3, 0, 0.33, -0.3, -0.15, 0, 0, 16); // 帽簷
  Hh.cyl('gold', 0.015, 0.015, 0.6, 0, 0.4, -0.43, 0, 0, PI / 2, 4); // 金繩
  Hh.ell('gold', 0.13, 0.13, 0.03, 0, 0.5, -0.47, -0.3, 0, 0, 10);
  Hh.to(head, M, [0, 0.42, 0]);
  const Hg = part();
  Hg.ell('oilGlow', 0.06, 0.07, 0.03, 0, 0.48, -0.5, -0.3, 0, 0, 8).cone('oilGlow', 0.05, 0.08, 0, 0.56, -0.48, -0.3, 0, 0, 8);
  Hg.to(head, M, [0, 0.45, 0]);
  // 煙 + 滴油
  const smoke = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), M.smoke.clone());
    root.add(puff);
    smoke.push(puff);
  }
  const drips = [];
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M.oil);
    d.scale.set(1, 1.5, 1);
    root.add(d);
    drips.push(d);
  }
  const rig = { g, root, legs: L, arms: A, head, torso, eyes };
  g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    smoke.forEach((p, i) => {
      const k = (t * (chase ? 1.1 : 0.6) + i / smoke.length) % 1;
      p.position.set(Math.sin(k * 5 + i) * 0.25, 2.75 + k * 2.6, 1.55 + k * (1.2 + moving));
      p.scale.setScalar(0.45 + k * 1.3);
      p.material.opacity = 0.7 * (1 - k);
    });
    drips.forEach((d, i) => {
      const k = (t * 1.3 + i / 3) % 1;
      d.position.set(-0.9 + i * 0.9, 0.5 - k * 0.45, 2.1 - i * 0.2);
      d.scale.set(1 - k * 0.5, 1.5 - k * 0.5, 1 - k * 0.5);
    });
    hull.rotation.z = Math.sin(t * 2) * 0.04;
    hull.rotation.x = Math.sin(t * 1.6) * 0.03 - moving * 0.04;
    spin.rotation.z = chase ? t * 5 : Math.sin(t * 0.8) * 0.9;
    // 雙手揸住船舵（追人：一隻手指住你）
    rig.arms[0].rotation.x = chase ? 1.9 + Math.sin(t * 7) * 0.12 : 0.95;
    rig.arms[0].rotation.z = chase ? 0 : 0.35;
    rig.arms[1].rotation.x = 0.95;
    rig.arms[1].rotation.z = -0.35;
    rig.legs.forEach((l) => (l.rotation.x = 0));
    lookAround(rig, t, chase, 1.3);
  };
  return rig;
}

// =====================================================================
// 🎯 Biome 3：HUNTER —— 偷獵獵人（冇槍，用捕網）：迷彩獵裝（好多袋）、卡其褲 + 高筒皮靴、斜孭袋帶、
//   闊邊獵人帽（皮帶 + 羽毛）、八字鬚 + 鬚根、頸掛望遠鏡、背囊（捲住張網 + 一個細籠）、
//   腰間發琥珀光嘅燈；捕網個圈發光。企定會攞望遠鏡望；追人就揮張網
// =====================================================================
export function hunterV2() {
  const rig = humanoid({
    shirt: 'camo',
    pants: 'khaki',
    boot: 'leather',
    sleeve: 'camo',
    hand: 'skin',
    brow: 'leatherD',
    leg(P, s) {
      P.cyl('leather', 0.25, 0.25, 0.42, 0, -0.78, -0.02, 0, 0, 0, 14); // 高筒靴
      P.ring('leatherD', 0.255, 0.255, 0.035, 0, -0.62, -0.02);
      P.box('khaki', 0.18, 0.2, 0.08, s * 0.19, -0.35, -0.2, 0, s * -0.6, 0, 0.3); // 褲袋
    },
    arm(P) {
      P.ring('camo', 0.26, 0.26, 0.06, 0, -0.86, 0);
      P.box('khaki', 0.16, 0.12, 0.3, 0, 0.12, 0, 0, 0, 0, 0.3); // 膊頭帶
    },
    torso(D, E) {
      D.ring('camo', 0.25, 0.25, 0.08, 0, 0.52, 0); // 領
      // 四個口袋（有蓋）
      for (const [x, y] of [[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.35], [0.3, -0.35]]) {
        D.box('khaki', 0.26, 0.24, 0.06, x, y, surf(E, x, y) - 0.005, -0.15, 0, 0, 0.3);
        D.box('camo', 0.28, 0.08, 0.07, x, y + 0.12, surf(E, x, y + 0.12) - 0.02, -0.2, 0, 0, 0.3);
      }
      // 斜孭袋帶 + 細袋
      strap(D, 'leather', E, 0.48, 0.55, -0.45, -0.6, 0.14, 0.06, -1, 9);
      for (let i = 0; i < 4; i++) {
        const u = 0.2 + i * 0.18;
        const x = 0.48 + (-0.93) * u;
        const y = 0.55 + -1.15 * u;
        D.box('leatherD', 0.12, 0.13, 0.08, x, y, surf(E, x, y) - 0.08, 0, 0, -0.68, 0.3);
      }
      D.ring('leatherD', 0.6, 0.45, 0.08, 0, -0.66, -0.03);
      D.box('brass', 0.16, 0.13, 0.05, 0, -0.66, -0.5, 0, 0, 0, 0.3);
      // 🏮 腰間燈（琥珀光）
      D.box('iron', 0.17, 0.05, 0.17, 0.46, -0.6, -0.34, 0, 0, 0, 0.3);
      D.cyl('amber', 0.07, 0.07, 0.16, 0.46, -0.72, -0.34, 0, 0, 0, 8);
      D.box('iron', 0.17, 0.04, 0.17, 0.46, -0.82, -0.34, 0, 0, 0, 0.3);
      D.torus('iron', 0.05, 0.012, 0.46, -0.54, -0.34, 0, 0, 0, TAU, null, 8);
      // 背囊（帆布）+ 捲住嘅網 + 細籠
      D.box('canvas', 0.82, 0.92, 0.36, 0, 0.05, 0.58, 0, 0, 0, 0.35);
      D.box('khaki', 0.6, 0.3, 0.16, 0, -0.2, 0.8, 0, 0, 0, 0.35);
      D.box('leatherD', 0.08, 0.9, 0.06, -0.22, 0.05, 0.77, 0, 0, 0, 0.3);
      D.box('leatherD', 0.08, 0.9, 0.06, 0.22, 0.05, 0.77, 0, 0, 0, 0.3);
      D.cyl('canvas', 0.15, 0.15, 1.0, 0, 0.62, 0.58, 0, 0, PI / 2, 10);
      D.put('net', new THREE.CylinderGeometry(0.16, 0.16, 1.02, 10, 3), 0, 0.62, 0.58, 0, 0, PI / 2);
      const cx = 0.05;
      const cy = 0.78;
      const cz = 0.62;
      D.box('iron', 0.5, 0.05, 0.4, cx, cy + 0.3, cz, 0, 0, 0, 0.2);
      D.box('iron', 0.5, 0.05, 0.4, cx, cy - 0.02 + 0.0, cz, 0, 0, 0, 0.2);
      for (let i = 0; i < 5; i++) for (const zz of [-0.18, 0.18]) D.cyl('iron', 0.012, 0.012, 0.32, cx - 0.22 + i * 0.11, cy + 0.14, cz + zz, 0, 0, 0, 4);
      D.torus('iron', 0.07, 0.015, cx, cy + 0.38, cz, 0, PI / 2, 0, TAU, null, 8);
    },
    face(F) {
      F.ell('stubble', 0.33, 0.16, 0.28, 0, -0.2, -0.08);
      for (const s of [-1, 1]) {
        F.ell('leatherD', 0.17, 0.065, 0.08, s * 0.12, -0.03, -0.42, 0, 0, s * -0.25); // 八字鬚
        F.cone('leatherD', 0.04, 0.16, s * 0.26, -0.12, -0.39, 0, 0, s * -0.3, 6);
      }
      F.box('socket', 0.18, 0.04, 0.05, 0, -0.17, -0.37, 0, 0, 0, 0.3);
      // 頸掛望遠鏡
      F.ring('leatherD', 0.3, 0.32, 0.02, 0, -0.42, 0, -0.35);
    },
    hat(H) {
      H.lathe('khaki', [[0.001, 0.32], [0.8, 0.3], [0.82, 0.34], [0.45, 0.36], [0.42, 0.55], [0.38, 0.66], [0.2, 0.7], [0.001, 0.68]], 0, 0, 0, 22);
      H.ring('leatherD', 0.43, 0.43, 0.06, 0, 0.42, 0);
      H.box('leatherD', 0.12, 0.08, 0.06, 0, 0.42, -0.44, 0, 0, 0, 0.3);
      H.ell('feather', 0.04, 0.24, 0.08, 0.38, 0.6, 0.12, 0.3, 0, -0.5, 8);
      H.cube('dark', 0.006, 0.4, 0.01, 0.38, 0.58, 0.12, 0.3, 0, -0.5);
      H.cube('paintW', 0.008, 0.08, 0.16, 0.38, 0.73, 0.12, 0.3, 0, -0.5);
      for (const s of [-1, 1]) H.cube('leatherD', 0.04, 0.08, 0.04, s * 0.62, 0.31, 0.2); // 帽繩扣
    },
  });
  const { M } = rig;
  // 望遠鏡（心口前面）
  const bino = pivot(rig.torso, 0, 0.34, -0.5);
  const Bn = part();
  for (const s of [-1, 1]) {
    Bn.cyl('dark', 0.07, 0.08, 0.26, s * 0.08, 0, 0, PI / 2 - 0.3, 0, 0, 10);
    Bn.cyl('glass', 0.06, 0.06, 0.02, s * 0.08, -0.04, -0.13, PI / 2 - 0.3, 0, 0, 10);
  }
  Bn.box('iron', 0.1, 0.05, 0.12, 0, 0, 0, 0, 0, 0, 0.3);
  Bn.to(bino, M);
  // 🥅 捕網（右手）：木柄 + 發光琥珀圈 + 網袋
  const net = pivot(rig.arms[1], 0, -1.08, 0);
  const N = part();
  N.cyl('wood', 0.05, 0.06, 1.9, 0, 0.6, 0, 0, 0, 0, 8);
  N.cyl('leatherD', 0.075, 0.075, 0.4, 0, 0.05, 0, 0, 0, 0, 8);
  N.torus('amber', 0.42, 0.035, 0, 1.95, 0, PI / 2, 0, 0, TAU, null, 28);
  N.torus('iron', 0.44, 0.02, 0, 1.95, 0, PI / 2, 0, 0, TAU, null, 28);
  N.put('net', new THREE.LatheGeometry([[0.42, 0], [0.38, -0.25], [0.26, -0.5], [0.08, -0.68], [0.001, -0.72]].map(([a, b]) => new THREE.Vector2(a, b)), 12), 0, 1.95, 0, PI, 0, 0);
  N.to(net, M);
  net.rotation.x = -1.0;
  rig.g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    lookAround(rig, t, chase, 2.1);
    if (chase) {
      // 揮網：喺頭頂打圈
      rig.arms[1].rotation.x = 2.6 + Math.sin(t * 7) * 0.4;
      rig.arms[1].rotation.z = Math.cos(t * 7) * 0.35;
      net.rotation.x = -2.5 + Math.sin(t * 7 + 1) * 0.35;
    } else {
      const still = 1 - Math.min(1, moving * 2);
      rig.arms[1].rotation.z = 0;
      net.rotation.set(lerp(-1.0, -rig.arms[1].rotation.x - 0.1, still), 0, -0.25 * still);
      // 每 7 秒攞望遠鏡望一陣
      const k = t % 7;
      const look = moving < 0.3 && k > 4 ? Math.sin(((k - 4) / 3) * PI) : 0;
      const up = Math.min(1, look * 1.6);
      rig.arms[0].rotation.x = lerp(rig.arms[0].rotation.x, 2.3, up);
      rig.arms[0].rotation.z = lerp(0, 0.5, up);
      bino.position.set(lerp(0, -0.02, up), lerp(0.34, 1.12, up), lerp(-0.5, -0.62, up));
      bino.rotation.x = lerp(0, -0.3, up);
      if (up > 0.5) rig.head.rotation.y *= 0.3;
    }
    M.amber.color.setRGB(3.0 * (0.85 + Math.sin(t * 5.3) * 0.08 + Math.sin(t * 13) * 0.05), 1.9, 0.35);
  };
  return rig;
}

// =====================================================================
// 🦺 Biome 4：OIL DRILLER —— 鑽油工人：橙色反光連身工作服（銀色反光帶、油漬）、黃色安全帽 + 發青光頭燈、
//   護目鏡、灰色大鬚 + 煤灰、黑色厚手套、背住一個油缸（發光壓力錶 + 喉管）、右手一把大喉鉗；
//   追人就揮喉鉗敲
// =====================================================================
export function oilDrillerV2() {
  const rig = humanoid({
    shirt: 'hivis',
    pants: 'hivis',
    boot: 'rubber',
    sole: 'hardhat',
    sleeve: 'hivis',
    hand: 'rubber',
    brow: 'mustacheG',
    leg(P) {
      P.ring('reflect', 0.245, 0.245, 0.04, 0, -0.62, 0);
      P.ring('hardhat', 0.24, 0.24, 0.03, 0, -0.85, 0);
      P.ell('steel', 0.24, 0.13, 0.12, 0, -1.02, -0.4, 0, 0, 0, 10); // 鋼頭
      P.box('hivis', 0.22, 0.2, 0.08, 0.15, -0.3, -0.22, 0, -0.5, 0, 0.3);
    },
    arm(P) {
      P.ring('reflect', 0.255, 0.255, 0.04, 0, -0.55, 0);
      P.cyl('rubber', 0.25, 0.22, 0.26, 0, -0.85, 0, 0, 0, 0, 12); // 厚手套袖口
    },
    torso(D, E) {
      D.ring('hivis', 0.25, 0.25, 0.08, 0, 0.52, 0);
      // 反光帶：一條橫 + 兩條直
      D.ring('reflect', 0.66, 0.43, 0.05, 0, -0.08, 0);
      for (const s of [-1, 1]) strap(D, 'reflect', E, s * 0.32, 0.6, s * 0.32, -0.6, 0.1, 0.03);
      // 拉鏈 + 名牌 + 油漬
      D.box('iron', 0.04, 0.95, 0.03, 0, 0.0, surf(E, 0, 0) - 0.01, 0.0, 0, 0, 0.3);
      D.box('paintW', 0.2, 0.1, 0.02, -0.3, 0.3, surf(E, -0.3, 0.3) - 0.01, -0.2, 0, 0, 0.2);
      for (const [x, y, r] of [[0.22, -0.3, 0.1], [-0.15, -0.5, 0.08], [0.4, 0.25, 0.06]]) D.ell('oil', r, r * 0.8, 0.02, x, y, surf(E, x, y) - 0.005, 0, 0, 0, 8);
      D.ring('rubber', 0.6, 0.45, 0.08, 0, -0.66, -0.03);
      D.box('steel', 0.18, 0.13, 0.05, 0, -0.66, -0.5, 0, 0, 0, 0.3);
      // 腰間工具：扳手
      D.box('steel', 0.06, 0.4, 0.04, -0.5, -0.8, -0.3, 0, 0, 0.15, 0.3);
      D.torus('steel', 0.07, 0.025, -0.53, -0.58, -0.3, 0, 0, 0, PI * 1.5, null, 8);
      // 背後油缸 + 壓力錶 + 喉管
      D.cap('tank', 0.3, 0.55, -0.2, 0.05, 0.62);
      D.cap('tank', 0.26, 0.5, 0.32, -0.02, 0.6);
      D.ring('hardhat', 0.305, 0.305, 0.04, -0.2, 0.3, 0.62);
      D.ring('hardhat', 0.305, 0.305, 0.04, -0.2, -0.2, 0.62);
      D.cyl('steel', 0.13, 0.13, 0.06, 0.32, 0.38, 0.6, 0, 0, 0, 12);
      D.cyl('cyan', 0.1, 0.1, 0.07, 0.32, 0.4, 0.6, 0, 0, 0, 12); // 💡 壓力錶
      D.torus('rubber', 0.3, 0.04, 0.1, 0.55, 0.45, 0, PI / 2, 0, PI, null, 12);
      D.box('leatherD', 0.08, 0.9, 0.05, -0.32, 0.0, 0.3, 0, 0, 0, 0.3);
      D.box('leatherD', 0.08, 0.9, 0.05, 0.32, 0.0, 0.3, 0, 0, 0, 0.3);
    },
    face(F) {
      F.ell('mustacheG', 0.34, 0.12, 0.12, 0, -0.04, -0.37); // 灰色大鬚
      for (const s of [-1, 1]) F.ell('mustacheG', 0.1, 0.16, 0.08, s * 0.26, -0.14, -0.32, 0, 0, s * 0.3);
      F.ell('soot', 0.12, 0.06, 0.02, -0.24, 0.05, -0.36, 0, -0.5, 0.2, 8);
      F.ell('soot', 0.08, 0.05, 0.02, 0.18, -0.25, -0.33, 0, 0.4, -0.3, 8);
    },
    hat(H) {
      H.lathe('hardhat', [[0.001, 0.82], [0.24, 0.8], [0.38, 0.7], [0.45, 0.54], [0.47, 0.4], [0.48, 0.34]], 0, 0, 0, 22);
      H.ell('hardhat', 0.58, 0.035, 0.6, 0, 0.33, -0.05, 0, 0, 0, 22); // 帽簷
      H.box('hardhat', 0.12, 0.42, 0.9, 0, 0.66, 0, 0, 0, 0, 0.4); // 中間凸條
      // 頭燈
      H.cyl('iron', 0.11, 0.12, 0.1, 0, 0.55, -0.48, PI / 2 + 0.2, 0, 0, 12);
      H.cyl('cyan', 0.085, 0.085, 0.03, 0, 0.54, -0.54, PI / 2 + 0.2, 0, 0, 12);
      // 護目鏡（擺喺帽上面）
      H.ring('rubber', 0.47, 0.47, 0.035, 0, 0.44, 0);
      for (const s of [-1, 1]) {
        H.cyl('rubber', 0.11, 0.11, 0.07, s * 0.16, 0.48, -0.43, PI / 2 - 0.4, 0, 0, 12);
        H.cyl('glass', 0.085, 0.085, 0.075, s * 0.16, 0.48, -0.44, PI / 2 - 0.4, 0, 0, 12);
      }
    },
  });
  const { M } = rig;
  // 🔧 大喉鉗（右手）
  const wrench = pivot(rig.arms[1], 0, -1.08, 0);
  const Wr = part();
  Wr.cyl('steel', 0.07, 0.07, 1.4, 0, 0.45, 0, 0, 0, 0, 8);
  Wr.cap('redGrip', 0.1, 0.4, 0, -0.05, 0);
  Wr.box('steel', 0.18, 0.5, 0.2, 0, 1.15, -0.05, 0, 0, 0, 0.25);
  Wr.box('steel', 0.18, 0.14, 0.42, 0, 1.38, -0.18, 0, 0, 0, 0.25); // 上顎
  Wr.box('steel', 0.18, 0.12, 0.34, 0, 1.05, -0.2, 0, 0, 0, 0.25); // 下顎
  Wr.cyl('brass', 0.07, 0.07, 0.22, 0, 1.2, 0.08, 0, 0, PI / 2, 10); // 調節輪
  for (let i = 0; i < 4; i++) Wr.cone('iron', 0.03, 0.06, 0, 1.3, -0.35 + i * 0.08, PI, 0, 0, 4);
  Wr.to(wrench, M);
  wrench.rotation.x = -1.1;
  rig.g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    lookAround(rig, t, chase, 3.4);
    if (chase) {
      const k = (t * 2.0) % 1;
      rig.arms[1].rotation.x = chop(k, 2.8, 0.5);
      rig.arms[1].rotation.z = 0;
      wrench.rotation.x = -1.57;
    } else {
      // 企定：喉鉗喺手掌度拍下拍下
      const still = 1 - Math.min(1, moving * 2);
      const tap = Math.max(0, Math.sin(t * 2.4));
      rig.arms[1].rotation.x = lerp(rig.arms[1].rotation.x, 0.3 + tap * 0.3, still);
      rig.arms[1].rotation.z = 0;
      wrench.rotation.x = lerp(-1.1, -1.35, still);
    }
    M.cyan.color.setRGB(0.6, 2.4 + Math.sin(t * 4) * 0.3, 3.2);
  };
  return rig;
}

// =====================================================================
// 👑 Biome 5：SMUGGLER KING —— 走私之王：細條紋黑西裝、白恤衫紅呔、金頸鏈 + 發光金寶石、
//   紅色天鵝絨長披風（白毛黑點領 + 金邊，會飄）、金皇冠（紅綠藍發光寶石）、黑超、油頭、
//   金戒指、左手一個金邊公事包、右手一支頂有發光金球嘅手杖；追人就揮手杖指住你
// =====================================================================
export function smugglerKingV2() {
  const rig = humanoid({
    shirt: 'suit',
    pants: 'suit',
    boot: 'shoe',
    sole: 'dark',
    sleeve: 'suit',
    hand: 'skin',
    brow: 'hair',
    noCheek: true,
    leg(P) {
      P.box('gold', 0.18, 0.1, 0.04, 0, -0.98, -0.31, 0, 0, 0, 0.3); // 金扣鞋
    },
    arm(P, s) {
      P.ring('shirt', 0.23, 0.23, 0.05, 0, -0.9, 0); // 白袖口
      P.ell('gold', 0.04, 0.04, 0.04, s * 0.05, -0.92, -0.2, 0, 0, 0, 6); // 袖口鈕
      P.torus('gold', 0.06, 0.022, -s * 0.12, -1.18, -0.14, PI / 2, 0, 0, TAU, null, 10); // 金戒指
      P.gem('ruby', 0.04, -s * 0.12, -1.13, -0.16, 1.2);
    },
    torso(D, E) {
      // V 領：白恤衫 + 紅呔 + 西裝翻領
      D.box('shirt', 0.36, 0.62, 0.06, 0, 0.3, surf(E, 0, 0.3) + 0.03, -0.2, 0, 0, 0.3);
      D.box('tie', 0.12, 0.1, 0.06, 0, 0.53, surf(E, 0, 0.53) - 0.02, -0.4, 0, PI / 4, 0.3);
      D.box('tie', 0.13, 0.55, 0.05, 0, 0.18, surf(E, 0, 0.18) - 0.03, -0.18, 0, 0, 0.3);
      for (const s of [-1, 1]) {
        D.box('suit', 0.14, 0.6, 0.06, s * 0.25, 0.28, surf(E, s * 0.25, 0.28) - 0.02, -0.2, 0, s * -0.35, 0.3);
        D.cube('tie', 0.12, 0.06, 0.02, s * 0.4, 0.25, surf(E, s * 0.4, 0.25) - 0.01); // 襟袋紅巾
      }
      for (let i = 0; i < 2; i++) D.ell('gold', 0.04, 0.04, 0.02, -0.1, -0.15 - i * 0.2, surf(E, -0.1, -0.15 - i * 0.2) - 0.01, 0, 0, 0, 8);
      // 金頸鏈 + 發光金寶石
      for (let i = 0; i < 14; i++) {
        const a = (i / 13) * PI;
        const x = Math.cos(a) * 0.32;
        const y = 0.5 - Math.sin(a) * 0.38;
        D.torus('gold', 0.04, 0.015, x, y, surf(E, x, y) - 0.03, 0, i % 2 ? PI / 2 : 0, 0, TAU, null, 8);
      }
      D.gem('goldGlow', 0.1, 0, 0.06, surf(E, 0, 0.06) - 0.08, 1.4);
      D.torus('gold', 0.12, 0.025, 0, 0.06, surf(E, 0, 0.06) - 0.07, 0, 0, 0, TAU, null, 14);
      D.ring('dark', 0.62, 0.46, 0.07, 0, -0.66, -0.03);
      D.box('gold', 0.2, 0.15, 0.05, 0, -0.66, -0.5, 0, 0, 0, 0.3);
      // 披風領（白毛黑點）+ 金扣
      D.ring('ermine', 0.5, 0.4, 0.14, 0, 0.58, 0.02);
      for (const s of [-1, 1]) D.ell('gold', 0.08, 0.08, 0.04, s * 0.38, 0.5, surf(E, s * 0.38, 0.5) - 0.05, 0, 0, 0, 10);
    },
    face(F) {
      F.box('shades', 0.64, 0.14, 0.06, 0, 0.21, -0.4, 0, 0, 0, 0.4); // 黑超
      F.cube('gold', 0.66, 0.02, 0.02, 0, 0.28, -0.43);
      for (const s of [-1, 1]) F.cube('shades', 0.02, 0.03, 0.4, s * 0.38, 0.22, -0.2);
      F.cube('ruby', 0.12, 0.015, 0.01, -0.17, 0.24, -0.435); // 黑超反紅光
      F.cube('ruby', 0.12, 0.015, 0.01, 0.15, 0.24, -0.435);
      F.ell('hair', 0.11, 0.12, 0.08, 0, -0.32, -0.3); // 山羊鬚
      F.ell('hair', 0.16, 0.04, 0.05, 0, -0.07, -0.39);
      F.box('socket', 0.16, 0.03, 0.04, 0, -0.15, -0.38, 0, 0, 0.1, 0.3); // 奸笑
      // 油頭（梳向後）
      F.ell('hair', 0.425, 0.3, 0.43, 0, 0.27, 0.04);
    },
    hat(H) {
      // 金皇冠：一圈 + 五個尖 + 發光寶石
      H.lathe('gold', [[0.36, 0.38], [0.4, 0.4], [0.4, 0.58], [0.36, 0.6]], 0, 0, 0, 18);
      for (let i = 0; i < 5; i++) {
        const a = -PI / 2 + ((i - 2) / 5) * PI * 1.0;
        H.cone('gold', 0.09, 0.3, Math.cos(a) * 0.38, 0.72, Math.sin(a) * 0.38, 0, 0, 0, 4);
        H.ell('gold', 0.05, 0.05, 0.05, Math.cos(a) * 0.38, 0.89, Math.sin(a) * 0.38, 0, 0, 0, 8);
      }
      for (let i = 0; i < 3; i++) {
        const a = PI / 2 + ((i - 1) / 4) * PI;
        H.cone('gold', 0.08, 0.22, Math.cos(a) * 0.38, 0.68, Math.sin(a) * 0.38, 0, 0, 0, 4);
      }
      H.ring('ermine', 0.41, 0.41, 0.06, 0, 0.4, 0);
    },
  });
  const { M } = rig;
  // 皇冠寶石（發光，另外一個 mesh，都係帽）
  const Gm = part();
  Gm.gem('ruby', 0.07, 0, 0.5, -0.41, 1.3).gem('emerald', 0.055, -0.27, 0.5, -0.3, 1.3).gem('sapphire', 0.055, 0.27, 0.5, -0.3, 1.3).gem('goldGlow', 0.06, 0, 0.98, -0.38, 1.4);
  Gm.to(rig.head, M, [0, 0.45, 0]);
  // 🧣 披風（喺身後面，會飄）
  const cape = pivot(rig.torso, 0, 0.55, 0.34);
  const Cp = part();
  const capeGeo = new THREE.CylinderGeometry(0.62, 0.95, 2.2, 18, 4, true, -PI * 0.42, PI * 0.84);
  capeGeo.translate(0, -1.1, 0);
  Cp.put('velvet', capeGeo, 0, 0, -0.25, 0, 0, 0, [1, 1, 0.75]);
  const hem = new THREE.CylinderGeometry(0.965, 0.965, 0.07, 18, 1, true, -PI * 0.42, PI * 0.84);
  Cp.put('gold', hem, 0, -2.17, -0.25, 0, 0, 0, [1, 1, 0.75]);
  Cp.to(cape, M);
  // 💼 公事包（左手）
  const bag = pivot(rig.arms[0], 0, -1.15, 0);
  part().box('leatherD', 0.18, 0.5, 0.7, 0, -0.32, 0, 0, 0, 0, 0.2).box('gold', 0.2, 0.06, 0.72, 0, -0.08, 0, 0, 0, 0, 0.2).box('gold', 0.2, 0.06, 0.72, 0, -0.56, 0, 0, 0, 0, 0.2).torus('gold', 0.1, 0.025, 0, 0.0, 0, 0, PI / 2, 0, PI, null, 10).box('goldGlow', 0.2, 0.08, 0.1, 0, -0.2, 0, 0, 0, 0, 0.2).to(bag, M);
  // 🦯 手杖（右手）：黑杖 + 金箍 + 發光金球
  const cane = pivot(rig.arms[1], 0, -1.08, 0);
  part().cyl('shades', 0.035, 0.045, 1.4, 0, -0.55, 0, 0, 0, 0, 8).ring('gold', 0.05, 0.05, 0.03, 0, -0.75, 0).cyl('gold', 0.06, 0.045, 0.18, 0, 0.2, 0, 0, 0, 0, 10).cyl('gold', 0.045, 0.045, 0.08, 0, -1.22, 0, 0, 0, 0, 8).to(cane, M);
  part().ell('goldGlow', 0.12, 0.12, 0.12, 0, 0.38, 0, 0, 0, 0, 12).to(cane, M);
  cane.rotation.x = -0.2;
  rig.g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    lookAround(rig, t, chase, 4.2);
    cape.rotation.x = 0.1 + moving * 0.55 + Math.sin(t * (2 + moving * 6)) * (0.04 + moving * 0.1);
    if (chase) {
      rig.arms[1].rotation.x = 1.7 + Math.sin(t * 8) * 0.2; // 手杖指住你
      cane.rotation.set(-0.1, 0, 0);
    } else {
      const still = 1 - Math.min(1, moving * 2);
      // 企定：手杖篤落地、轉下轉下
      rig.arms[1].rotation.x = lerp(rig.arms[1].rotation.x, 0.35, still);
      cane.rotation.set(-rig.arms[1].rotation.x, still * t * 1.5, 0);
    }
    M.goldGlow.color.setRGB(3.0 * (0.85 + Math.sin(t * 2.5) * 0.15), 2.2, 0.45);
  };
  return rig;
}

// =====================================================================
// 🚜 Biome 6：MEGA DIGGER —— 挖土機機械人：會捲嘅履帶腳（側板 + 輪）、黃色油漆身（刮花、鉚釘、
//   警告斜紋、發光散熱格、兩支噴煙排氣喉）、駕駛室個頭（藍玻璃 + 嬲嬲發光眼 + 眉鐵板 + 頂有閃燈）、
//   液壓手臂（鍍鉻活塞）、右手大鏟（有齒）、左手爪；追人就鏟落嚟
// =====================================================================
export function megaDiggerV2() {
  const M = mats();
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  // 履帶（legs）
  const L = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.68, 1.1, 0);
    part().box('tread', 0.62, 0.95, 1.55, 0, -0.62, 0, 0, 0, 0, 0.45).to(hip, M); // 1) 履帶
    const P = part();
    P.box('paint', 0.18, 0.62, 1.2, s * 0.33, -0.6, 0, 0, 0, 0, 0.3); // 側板
    P.box('hazard', 0.19, 0.14, 1.22, s * 0.335, -0.36, 0, 0, 0, 0, 0.2);
    for (let i = 0; i < 4; i++) P.cyl('iron', 0.15, 0.15, 0.08, s * 0.44, -0.72, -0.5 + i * 0.33, 0, 0, PI / 2, 12);
    for (let i = 0; i < 4; i++) P.cyl('steel', 0.06, 0.06, 0.1, s * 0.48, -0.72, -0.5 + i * 0.33, 0, 0, PI / 2, 8);
    P.cyl('iron', 0.2, 0.2, 0.66, 0, -0.62, -0.72, 0, 0, PI / 2, 14);
    P.box('iron', 0.5, 0.35, 0.5, 0, -0.08, 0, 0, 0, 0, 0.3); // 髖
    P.to(hip, M);
    return hip;
  });
  // 身
  const torso = pivot(root, 0, 1.9, 0);
  part().box('paint', 1.95, 1.35, 1.45, 0, 0, 0, 0, 0, 0, 0.22).to(torso, M); // 1) 身
  const D = part();
  D.box('hazard', 2.0, 0.22, 1.5, 0, -0.62, 0, 0, 0, 0, 0.2);
  D.box('iron', 1.7, 0.2, 1.3, 0, -0.82, 0, 0, 0, 0, 0.3);
  // 心口：大散熱格（發橙光）+ 「6」號鐵牌
  D.box('iron', 1.05, 0.6, 0.08, 0, 0.12, -0.73, 0, 0, 0, 0.3);
  for (let i = 0; i < 5; i++) D.box('vent', 0.9, 0.05, 0.04, 0, -0.06 + i * 0.1, -0.775, 0, 0, 0, 0.2);
  for (let i = 0; i < 5; i++) D.box('iron', 0.94, 0.03, 0.05, 0, -0.01 + i * 0.1, -0.79, 0, 0, 0, 0.2);
  for (const s of [-1, 1]) {
    for (const y of [0.37, -0.13]) D.ell('steel', 0.04, 0.04, 0.03, s * 0.48, y, -0.77, 0, 0, 0, 6);
    D.box('hazard', 0.25, 0.9, 0.05, s * 0.83, 0.05, -0.73, 0, 0, 0, 0.2);
  }
  // 背：引擎蓋 + 兩支排氣喉
  D.box('iron', 1.4, 0.7, 0.4, 0, 0.15, 0.85, 0, 0, 0, 0.3);
  for (let i = 0; i < 4; i++) D.box('vent', 1.1, 0.06, 0.04, 0, -0.05 + i * 0.13, 1.06, 0, 0, 0, 0.2);
  for (const s of [-1, 1]) {
    D.cyl('chrome', 0.1, 0.1, 1.1, s * 0.55, 0.85, 0.6, 0, 0, 0, 10);
    D.cyl('dark', 0.11, 0.11, 0.08, s * 0.55, 1.42, 0.6, 0, 0, 0, 10);
    D.ring('iron', 0.12, 0.12, 0.03, s * 0.55, 0.6, 0.6);
  }
  D.to(torso, M);
  // 頭（駕駛室）
  const head = pivot(root, 0, 2.95, -0.1);
  part().box('paint', 1.25, 0.85, 1.05, 0, 0, 0, 0, 0, 0, 0.25).to(head, M); // 1) 駕駛室
  const F = part();
  F.box('cabGlass', 1.05, 0.5, 0.06, 0, 0.08, -0.53, 0.08, 0, 0, 0.3);
  for (const s of [-1, 1]) F.box('cabGlass', 0.05, 0.42, 0.7, s * 0.63, 0.1, 0.0, 0, 0, 0, 0.3);
  F.box('iron', 1.3, 0.12, 1.1, 0, -0.44, 0, 0, 0, 0, 0.3);
  for (const s of [-1, 1]) {
    F.box('iron', 0.42, 0.11, 0.08, s * 0.26, 0.32, -0.58, 0, 0, s * 0.35, 0.3); // 嬲嬲眉鐵板
    F.cyl('iron', 0.14, 0.14, 0.08, s * 0.38, -0.24, -0.55, PI / 2, 0, 0, 12); // 車頭燈框
    F.cyl('headlight', 0.1, 0.1, 0.04, s * 0.38, -0.24, -0.6, PI / 2, 0, 0, 12);
  }
  F.box('dark', 0.5, 0.08, 0.05, 0, -0.08, -0.57, 0, 0, 0, 0.3); // 口（鐵柵）
  for (let i = 0; i < 4; i++) F.cube('steel', 0.03, 0.12, 0.06, -0.18 + i * 0.12, -0.08, -0.58);
  F.cyl('steel', 0.02, 0.02, 0.55, 0.45, 0.65, 0.3, 0, 0, 0, 4); // 天線
  F.to(head, M);
  const eyes = pivot(head, 0, 0.12, -0.58);
  part().box('headlight', 0.26, 0.13, 0.04, -0.26, 0, 0, 0, 0, -0.2, 0.3).box('headlight', 0.26, 0.13, 0.04, 0.26, 0, 0, 0, 0, 0.2, 0.3).to(eyes, M);
  // 頂：閃燈（帽，皮膚會收埋）
  const Hb = part();
  Hb.cyl('iron', 0.2, 0.22, 0.1, 0, 0.47, 0, 0, 0, 0, 12);
  Hb.lathe('beacon', [[0.15, 0.52], [0.15, 0.7], [0.1, 0.8], [0.001, 0.82]], 0, 0, 0, 12);
  Hb.ell('vent', 0.04, 0.04, 0.04, 0.45, 0.94, 0.3, 0, 0, 0, 6);
  Hb.to(head, M, [0, 0.45, 0]);
  // 液壓手臂
  const A = [-1, 1].map((s) => {
    const sh = pivot(root, s * 1.2, 2.3, 0);
    part().box('paint', 0.42, 1.2, 0.48, 0, -0.5, 0, 0, 0, 0, 0.3).to(sh, M); // 1) 臂
    const H = part();
    if (s > 0) {
      // 大鏟（有齒）
      H.box('iron', 0.9, 0.12, 0.75, 0, -1.48, -0.18, 0, 0, 0, 0.2);
      H.box('iron', 0.9, 0.55, 0.1, 0, -1.25, 0.2, 0, 0, 0, 0.2);
      for (const k of [-1, 1]) H.box('iron', 0.08, 0.55, 0.75, k * 0.45, -1.25, -0.18, 0, 0, 0, 0.2);
      for (let i = 0; i < 4; i++) H.cone('chrome', 0.07, 0.2, -0.33 + i * 0.22, -1.48, -0.6, -PI / 2, 0, 0, 4);
    } else {
      // 爪
      H.box('iron', 0.5, 0.3, 0.5, 0, -1.2, 0, 0, 0, 0, 0.3);
      for (const k of [-1, 1]) H.cone('chrome', 0.1, 0.4, k * 0.16, -1.5, -0.05, PI, 0, k * 0.25, 4);
    }
    H.to(sh, M); // 2) 手
    const P = part();
    P.ell('iron', 0.32, 0.3, 0.32, 0, 0, 0, 0, 0, 0, 12); // 膊頭波
    P.cyl('chrome', 0.06, 0.06, 0.8, s * -0.26, -0.55, -0.18, 0, 0, 0, 8); // 鍍鉻活塞
    P.cyl('iron', 0.09, 0.09, 0.45, s * -0.26, -0.3, -0.18, 0, 0, 0, 8);
    P.box('hazard', 0.44, 0.16, 0.5, 0, -0.95, 0, 0, 0, 0, 0.2);
    P.to(sh, M);
    return sh;
  });
  // 排氣喉嘅黑煙
  const smoke = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), M.smoke.clone());
    root.add(puff);
    smoke.push(puff);
  }
  const rig = { g, root, legs: L, arms: A, head, torso, eyes };
  let scroll = 0;
  let last = null;
  g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last));
    last = t;
    // 履帶唔好擺（佢係車輪嚟），改為捲
    rig.legs.forEach((l) => (l.rotation.x *= 0.08));
    scroll += dt * moving * 3;
    M.tread.map.offset.y = scroll % 1;
    rig.root.position.y = Math.sin(t * 30) * 0.015 * (0.3 + moving);
    rig.head.rotation.y = chase ? 0 : Math.sin(t * 0.5) * 0.3;
    rig.eyes.scale.y = blink(t, 0.7);
    if (chase) {
      const k = (t * 1.4) % 1;
      rig.arms[1].rotation.x = chop(k, 2.4, 0.2);
      rig.arms[0].rotation.x = 0.9 + Math.sin(t * 6) * 0.3;
    }
    smoke.forEach((p, i) => {
      const k = (t * (0.8 + moving) + i / smoke.length) % 1;
      const s = i % 2 ? 1 : -1;
      p.position.set(s * 0.55 + Math.sin(k * 6 + i) * 0.1, 3.4 + k * 1.6, 0.6 + k * (0.4 + moving));
      p.scale.setScalar(0.5 + k * 1.4);
      p.material.opacity = 0.65 * (1 - k);
    });
    M.beacon.emissiveIntensity = Math.sin(t * 9) > 0 ? 2.6 : 0.4;
    M.vent.color.setRGB(2.6 * (0.75 + Math.sin(t * 3) * 0.25), 0.8, 0.15);
  };
  return rig;
}

// =====================================================================
// 🛡️ Biome 7：ENCHANTED ROYAL GUARDIAN —— 天空王國嘅水晶騎士（Rune Giant 款）：珍珠白盔甲 + 金邊、
//   發青光嘅符文（runeArt.js 符文）、心口大水晶、皇家藍戰袍、紫色披風（金邊，會飄）、
//   大膊甲（水晶刺）、金手套、頭盔（發光眼縫 + 金鼻甲）、皇冠 + 水晶羽毛、
//   右手水晶大劍、左手皇家風箏盾（金邊 + 發光符文圈）、身邊浮住轉嘅水晶；追人就舉劍斬
// =====================================================================
function bladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.11, 0);
  s.lineTo(0.11, 0);
  s.lineTo(0.12, 1.55);
  s.lineTo(0, 1.95);
  s.lineTo(-0.12, 1.55);
  s.lineTo(-0.11, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1 });
  g.translate(0, 0, -0.02);
  return g;
}
function shieldGeo(k = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.62 * k);
  s.quadraticCurveTo(0.46 * k, 0.66 * k, 0.48 * k, 0.4 * k);
  s.quadraticCurveTo(0.46 * k, -0.4 * k, 0, -0.8 * k);
  s.quadraticCurveTo(-0.46 * k, -0.4 * k, -0.48 * k, 0.4 * k);
  s.quadraticCurveTo(-0.46 * k, 0.66 * k, 0, 0.62 * k);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -0.03);
  return g;
}
export function guardianV2() {
  const rig = humanoid({
    shirt: 'armour',
    pants: 'armour',
    boot: 'armourD',
    sole: 'gold',
    sleeve: 'armour',
    hand: 'gold',
    skin: 'armour',
    helmet: true,
    eye: 'rune',
    pelvis(P) {
      // 皇家藍戰袍（前後兩幅）+ 金邊 + 符文
      for (const z of [-1, 1]) {
        P.box('royal', 0.62, 0.75, 0.05, 0, 0.92, z * 0.42, z * 0.12, 0, 0, 0.2);
        P.box('gold', 0.64, 0.05, 0.07, 0, 0.56, z * 0.465, z * 0.12, 0, 0, 0.2);
      }
      P.glyph('gold', 9, 0.3, 0, 0.95, -0.46, PI, 0.03, 0.16, -0.12);
    },
    leg(P, s) {
      P.ell('gold', 0.2, 0.17, 0.14, 0, -0.52, -0.24, 0, 0, 0, 12); // 金膝甲
      P.gem('crystal', 0.07, 0, -0.52, -0.37, 1.4, PI / 2);
      P.ring('gold', 0.25, 0.25, 0.04, 0, -0.2, 0);
      P.ring('gold', 0.235, 0.235, 0.035, 0, -0.86, 0);
      P.glyph('rune', s > 0 ? 3 : 7, 0.18, 0, -0.72, -0.235, PI, 0.025, 0.16);
    },
    arm(P, s) {
      // 大膊甲（三層）+ 水晶刺
      P.ell('armourD', 0.44, 0.3, 0.42, s * 0.06, 0.12, 0, 0, 0, s * -0.3, 14);
      P.ell('gold', 0.46, 0.12, 0.44, s * 0.08, 0.02, 0, 0, 0, s * -0.3, 14);
      P.ell('armour', 0.36, 0.2, 0.36, s * 0.04, 0.28, 0, 0, 0, s * -0.3, 14);
      P.gem('crystal', 0.1, s * 0.22, 0.52, 0, 2.6, 0, 0, s * -0.35);
      P.gem('crystal', 0.07, s * 0.3, 0.42, 0.18, 2.4, 0.3, 0, s * -0.6);
      P.gem('crystal', 0.07, s * 0.3, 0.42, -0.18, 2.4, -0.3, 0, s * -0.6);
      P.glyph('rune', s > 0 ? 1 : 10, 0.22, s * 0.36, 0.1, -0.2, PI + s * 0.5, 0.025, 0.16);
      P.ring('gold', 0.26, 0.26, 0.05, 0, -0.62, 0);
      P.cyl('gold', 0.27, 0.23, 0.26, 0, -0.82, 0, 0, 0, 0, 14); // 金護腕
      P.glyph('rune', 5, 0.14, 0, -0.82, -0.255, PI, 0.02, 0.16);
    },
    torso(D, E) {
      D.cyl('armourD', 0.24, 0.27, 0.3, 0, 0.66, 0); // 護頸
      D.ring('gold', 0.27, 0.27, 0.04, 0, 0.55, 0);
      // 胸甲金邊 + 腹甲
      D.ring('gold', 0.66, 0.43, 0.05, 0, 0.42, 0.0);
      D.ring('gold', 0.63, 0.45, 0.07, 0, -0.66, -0.03);
      for (let i = 0; i < 2; i++) D.box('armourD', 0.7, 0.14, 0.1, 0, -0.32 - i * 0.18, surf(E, 0, -0.32 - i * 0.18) + 0.03, 0.1, 0, 0, 0.3);
      // 💎 心口大水晶 + 金圈 + 兩邊符文線
      const cz = surf(E, 0, 0.12);
      D.gem('crystal', 0.17, 0, 0.12, cz - 0.06, 1.5);
      D.torus('gold', 0.22, 0.035, 0, 0.12, cz - 0.03, 0, 0, 0, TAU, null, 24);
      D.torus('rune', 0.27, 0.012, 0, 0.12, cz - 0.03, 0, 0, 0, TAU, null, 24);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        D.gem('gold', 0.03, Math.cos(a) * 0.22, 0.12 + Math.sin(a) * 0.22, cz - 0.07, 1.4, 0, 0, a);
      }
      for (const s of [-1, 1]) {
        D.cube('rune', 0.2, 0.025, 0.02, s * 0.38, 0.12, surf(E, s * 0.38, 0.12) - 0.01);
        D.cube('rune', 0.025, 0.2, 0.02, s * 0.48, 0.22, surf(E, s * 0.48, 0.22) - 0.01);
        D.glyph('rune', s > 0 ? 4 : 8, 0.16, s * 0.36, -0.12, surf(E, s * 0.36, -0.12) - 0.015, PI, 0.02, 0.16);
      }
      D.box('gold', 0.2, 0.16, 0.06, 0, -0.66, -0.5, 0, 0, 0, 0.3);
      D.gem('rune', 0.05, 0, -0.66, -0.54, 1.3);
    },
    face(F) {
      // 頭盔：面甲 + 眼縫（發光眼喺入面）+ 金鼻甲 + 兩邊護頰
      F.ell('armourD', 0.36, 0.3, 0.12, 0, -0.08, -0.34);
      F.box('dark', 0.56, 0.1, 0.06, 0, 0.2, -0.37, 0, 0, 0, 0.4);
      F.box('gold', 0.07, 0.42, 0.06, 0, 0.02, -0.44, 0, 0, 0, 0.3);
      for (const s of [-1, 1]) {
        F.box('armour', 0.12, 0.36, 0.28, s * 0.36, -0.05, -0.15, 0, 0, s * 0.12, 0.3);
        for (let i = 0; i < 3; i++) F.cube('dark', 0.06, 0.02, 0.03, s * 0.15, -0.08 - i * 0.07, -0.44);
      }
      F.ring('gold', 0.41, 0.42, 0.035, 0, 0.3, 0.02);
      F.glyph('rune', 11, 0.12, 0, 0.36, -0.42, PI, 0.02, 0.16); // 額頭符文
    },
    hat(H) {
      // 皇冠 + 水晶羽毛
      H.lathe('gold', [[0.39, 0.4], [0.42, 0.42], [0.42, 0.56], [0.39, 0.58]], 0, 0, 0, 20);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        H.cone('gold', 0.07, i % 2 ? 0.18 : 0.3, Math.cos(a) * 0.41, i % 2 ? 0.66 : 0.72, Math.sin(a) * 0.41, 0, 0, 0, 4);
      }
      H.ell('crystal', 0.06, 0.26, 0.34, 0, 0.78, 0.12, -0.3, 0, 0, 8);
      H.gem('crystal', 0.06, 0, 0.98, 0.0, 2.4, -0.4);
    },
  });
  const { M } = rig;
  // 皇冠前面發光寶石（帽）
  part().gem('gemPink', 0.07, 0, 0.49, -0.44, 1.3).to(rig.head, M, [0, 0.45, 0]);
  // 🧣 披風
  const cape = pivot(rig.torso, 0, 0.5, 0.36);
  const capeG = new THREE.CylinderGeometry(0.66, 1.0, 2.0, 18, 4, true, -PI * 0.42, PI * 0.84);
  capeG.translate(0, -1.0, 0);
  const hem = new THREE.CylinderGeometry(1.015, 1.015, 0.08, 18, 1, true, -PI * 0.42, PI * 0.84);
  part().put('cape', capeG, 0, 0, -0.3, 0, 0, 0, [1, 1, 0.7]).put('gold', hem, 0, -1.97, -0.3, 0, 0, 0, [1, 1, 0.7]).glyph('gold', 4, 0.45, 0, -0.9, 0.29, 0, 0.03, 0.15).to(cape, M);
  // ⚔️ 水晶大劍（右手）
  const sword = pivot(rig.arms[1], 0, -1.08, 0);
  part()
    .cyl('leatherD', 0.06, 0.06, 0.4, 0, 0, 0, 0, 0, 0, 8)
    .gem('crystal', 0.09, 0, -0.27, 0, 1.4)
    .box('gold', 0.62, 0.09, 0.14, 0, 0.24, 0, 0, 0, 0, 0.3)
    .gem('gold', 0.08, -0.34, 0.24, 0, 1.6, 0, 0, PI / 2)
    .gem('gold', 0.08, 0.34, 0.24, 0, 1.6, 0, 0, PI / 2)
    .put('crystal', bladeGeo(), 0, 0.3, 0, 0, PI / 2, 0)
    .to(sword, M);
  part().gem('rune', 0.07, 0, 0.24, -0.08, 1.3).cube('rune', 0.03, 1.4, 0.02, 0, 1.05, 0, 0, PI / 2, 0).to(sword, M);
  sword.rotation.x = -1.35;
  // 🛡️ 風箏盾（左手外面）
  const shield = pivot(rig.arms[0], -0.32, -0.75, -0.05);
  part()
    .put('royal', shieldGeo(1), 0, 0, 0, 0, -PI / 2, 0)
    .put('gold', shieldGeo(1.07), 0.03, 0, 0, 0, -PI / 2, 0)
    .torus('rune', 0.22, 0.022, -0.08, 0.05, 0, 0, PI / 2, 0, TAU, null, 24)
    .glyph('rune', 9, 0.26, -0.08, 0.05, 0, -PI / 2, 0.03, 0.16)
    .cube('gold', 0.04, 1.2, 0.05, -0.065, -0.05, 0)
    .cube('gold', 0.04, 0.05, 0.8, -0.065, 0.32, 0)
    .to(shield, M);
  // 身邊浮住轉嘅水晶
  const orbit = pivot(rig.root, 0, 1.9, 0);
  const O = part();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    O.gem('crystal', 0.14, Math.cos(a) * 1.35, Math.sin(i) * 0.3, Math.sin(a) * 1.35, 1.7);
  }
  O.to(orbit, M);
  rig.g.userData.extra = (t, moving = 0) => {
    const chase = moving > 0.8;
    lookAround(rig, t, chase, 5.1);
    rig.eyes.scale.y = 1;
    orbit.rotation.y = t * 1.2;
    cape.rotation.x = 0.1 + moving * 0.5 + Math.sin(t * (2.2 + moving * 5)) * (0.06 + moving * 0.08);
    if (chase) {
      const k = (t * 1.5) % 1;
      rig.arms[1].rotation.x = chop(k, 2.9, 0.6);
      sword.rotation.x = -1.4;
      rig.arms[0].rotation.x = 0.7; // 盾擋喺前面
      rig.arms[0].rotation.z = 0.25;
    } else {
      const still = 1 - Math.min(1, moving * 2);
      // 企定：劍尖向上豎喺身前（騎士站崗）
      rig.arms[1].rotation.x = lerp(rig.arms[1].rotation.x, 0.5, still);
      sword.rotation.x = lerp(-1.35, -0.55, still);
      rig.arms[0].rotation.z = 0;
    }
    const k = 0.85 + Math.sin(t * 3) * 0.15;
    M.rune.color.setRGB(0.35 * k, 2.6 * k, 2.8 * k);
    M.crystal.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.3;
  };
  return rig;
}
