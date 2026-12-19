// 🏡 Issue #41（聖誕更新第 2 部分）：Biome 13 Hearthglow Hamlet 嘅 6 隻寵物（寵物號碼 15）
//   🐱 Mitten Kitten（Common）：貓仔瞓喺一隻大冷手套入面；簽名「Cozy Stretch」探頭、打喊露、伸懶腰
//   🦔 Scarf Hedgehog（Rare）：長間條頸巾；簽名「Snowball Roll」捲做雪球碌一圈
//   🐈 Snowshoe Lynx（Epic）：大毛毛腳、耳尖黑毛、耳罩；簽名「Snow Pounce」伏低 → 撲 → 落地噴雪
//   🫎 Quilted Moose（Legendary）：背住百家被、鹿角掛彩燈；簽名「Twinkle Antlers」彩燈追住閃 + 搖頭
//   🦊 Fireside Fox（Mythic）：冷帽、尾巴好似壁爐咁發光；簽名「Ember Tail」尾巴企起噴火星
//   🦅 Hearthfire Griffin（Eternal）：Fair-Isle 冷衫圖案翼、發光炭火心口、頸巾；簽名「Knitted Wings」開翼 + 火星雪花旋風
// 🎨 2026-12-19 小朋友：「i dont want cute」→ 唔係公仔款：正常比例、窄長發光眼 + 眉（glare）、尖啲嘅形狀、冷織／金屬／發光細節
// 全部面向 -z、腳喺 y = 0；userData.animate(t, moving, info)、height、move、signature
// 發光用 emissive（冇 PointLight）；唔郁嘅細件 bakeAll() 焊埋
// 下面啲小工具都 export 咗，俾 xmasPetsCitadel.js 共用（唔係 build* 開頭 → 預覽唔會當佢係寵物）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, ball, material, slab } from './modelKit.js';
import { blink, sig, sp, bump, jumpK, smooth } from './petKit39.js';

const PI = Math.PI;
export const BLUSH = 0xff8fa3;
export const INK = 0x2a1a14;

// ---------- 物料 ----------
const matCache = new Map();
export const asMat = (m) => (m?.isMaterial ? m : material(m));
export const glowMat = (c, k = 1.2, extra = {}) => {
  const key = `g${c}|${k}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...extra }));
  return matCache.get(key);
};
// 每隻寵物自己一份（會改 emissiveIntensity 嘅）
export const ownGlow = (c, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...extra });
export const fluffy = (c) => material(c, { roughness: 0.95 });
export const glossy = (c) => material(c, { roughness: 0.15 });
export const ice = (c, op = 0.75, glow = 0.35) => {
  const key = `ice${c}|${op}|${glow}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: glow, roughness: 0.08, metalness: 0.1, transparent: op < 1, opacity: op }));
  return matCache.get(key);
};

// ---------- 形狀 ----------
const geoCache = new Map();
export const geo = (key, make) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};
export function mesh(parent, geometry, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geometry, asMat(m));
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
export const mbox = (p, w, h, d, m, x = 0, y = 0, z = 0, round = 0.3) => {
  const o = box(p, w, h, d, 0xffffff, x, y, z, round);
  o.material = asMat(m);
  return o;
};
const lowBall = new THREE.SphereGeometry(1, 10, 7);
export const bl = (p, sx, sy, sz, m, x = 0, y = 0, z = 0) => {
  const o = ball(p, sx, sy, sz, 0, x, y, z, asMat(m));
  if (Math.max(sx, sy, sz) < 0.09) o.geometry = lowBall;
  return o;
};
export const cone = (p, r, h, m, x = 0, y = 0, z = 0, seg = 12) => mesh(p, geo(`co${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m, x, y, z);
export const cyl = (p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 16) => mesh(p, geo(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);
export const torus = (p, r, t, m, x = 0, y = 0, z = 0, arc = PI * 2) => mesh(p, geo(`to${r}|${t}|${arc}`, () => new THREE.TorusGeometry(r, t, 8, 24, arc)), m, x, y, z);
const V = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
export function tube(p, pts, r, m, { seg = 24, radial = 6, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V), closed);
  const o = mesh(p, new THREE.TubeGeometry(curve, seg, r, radial, closed), m);
  o.userData.curve = curve;
  return o;
}
// 由粗變幼嘅管（尾、頸、角）
export function taper(p, pts, r0, r1, m, seg = 20, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position;
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, P);
    const r = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const o = mesh(p, g, m);
  o.userData.curve = curve;
  return o;
}
// 會郁嘅轉軸（bake 唔會焊過去）
export function ap(parent, x = 0, y = 0, z = 0) {
  const p = pivot(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
// 圓角方塊前面表面嘅 z（眼／面紅貼得啱）
export function frontOf(w, h, d, round, cx = 0, cy = 0, cz = 0) {
  const R = Math.min(w, h, d) * round;
  const fx = w / 2 - R;
  const fy = h / 2 - R;
  const front = cz - d / 2;
  return (x, y) => {
    const dx = Math.max(0, Math.abs(x - cx) - fx);
    const dy = Math.max(0, Math.abs(y - cy) - fy);
    const q = dx * dx + dy * dy;
    return front + (q < R * R ? R - Math.sqrt(R * R - q) : R);
  };
}

// ---------- 焊埋（同 santaPets 一樣：唔跨過 ap 轉軸，keep 嘅唔焊）----------
function bake(node) {
  const found = [];
  const walk = (o, m) => {
    for (const c of [...o.children]) {
      if (c.userData.anim) continue;
      c.updateMatrix();
      const cm = m.clone().multiply(c.matrix);
      if (c.isMesh) {
        if (!c.userData.keep && !c.children.length && !Array.isArray(c.material) && c.geometry.attributes.uv) found.push([c, cm]);
      } else if (!c.isPoints) walk(c, cm);
    }
  };
  walk(node, new THREE.Matrix4());
  if (found.length < 2) return;
  const buckets = new Map();
  for (const [c, m] of found) {
    if (!buckets.has(c.material.uuid)) buckets.set(c.material.uuid, { material: c.material, list: [] });
    const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    g.applyMatrix4(m);
    buckets.get(c.material.uuid).list.push(g);
    c.removeFromParent();
  }
  for (const { material: mat, list } of buckets.values()) {
    const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
    o.castShadow = true;
    o.receiveShadow = true;
    node.add(o);
  }
}
export function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}

// ---------- 紋理 ----------
export function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const texCache = new Map();
// 🧶 Fair-Isle 冷衫圖案：16 × 16 針，每針畫成一個「V」；cols = [底色, 圖案色, 間條色]
const CHART = (() => {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    const r = [];
    for (let x = 0; x < 16; x++) {
      let c = 0;
      if (y === 1 && x % 4 === 0) c = 1;
      if (y === 14 && x % 4 === 2) c = 1;
      if (y === 3 || y === 12) c = 2;
      if (y >= 5 && y <= 10) {
        const cx = x % 8;
        const d = Math.abs(cx - 4) + Math.abs(y - 7.5 + 0.5);
        if (d === 3 || (cx === 4 && y === 7)) c = 1;
      }
      r.push(c);
    }
    rows.push(r);
  }
  return rows;
})();
export function knitTex(cols) {
  const key = 'knit' + cols.join(',');
  if (!texCache.has(key)) {
    const css = cols.map((c) => '#' + new THREE.Color(c).getHexString());
    const dark = cols.map((c) => '#' + new THREE.Color(c).multiplyScalar(0.72).getHexString());
    texCache.set(key, canvasTex(128, (x) => {
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const c = CHART[j][i];
        const X = i * 8;
        const Y = j * 8;
        x.fillStyle = dark[c];
        x.fillRect(X, Y, 8, 8);
        x.fillStyle = css[c];
        // V 字針：左右兩半斜斜
        x.beginPath();
        x.moveTo(X + 0.5, Y);
        x.lineTo(X + 3.5, Y + 2);
        x.lineTo(X + 3.5, Y + 8);
        x.lineTo(X + 0.5, Y + 5.5);
        x.closePath();
        x.fill();
        x.beginPath();
        x.moveTo(X + 7.5, Y);
        x.lineTo(X + 4.5, Y + 2);
        x.lineTo(X + 4.5, Y + 8);
        x.lineTo(X + 7.5, Y + 5.5);
        x.closePath();
        x.fill();
      }
    }));
  }
  return texCache.get(key);
}
// 坑紋（手套口、帽邊）
export function ribTex(col) {
  const key = 'rib' + col;
  if (!texCache.has(key)) {
    const c = new THREE.Color(col);
    const a = '#' + c.getHexString();
    const b = '#' + c.clone().multiplyScalar(0.75).getHexString();
    texCache.set(key, canvasTex(32, (x) => {
      x.fillStyle = a;
      x.fillRect(0, 0, 32, 32);
      x.fillStyle = b;
      for (let i = 0; i < 32; i += 8) x.fillRect(i + 5, 0, 3, 32);
    }));
  }
  return texCache.get(key);
}
export function knitMat(cols, ru = 1, rv = 1, extra = {}) {
  const key = `km${cols.join(',')}|${ru}|${rv}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) {
    const t = knitTex(cols).clone();
    t.needsUpdate = true;
    t.repeat.set(ru, rv);
    matCache.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, ...extra }));
  }
  return matCache.get(key);
}
export function ribMat(col, ru = 2, rv = 1) {
  const key = `rm${col}|${ru}|${rv}`;
  if (!matCache.has(key)) {
    const t = ribTex(col).clone();
    t.needsUpdate = true;
    t.repeat.set(ru, rv);
    matCache.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  }
  return matCache.get(key);
}
let _dot;
function dotTex() {
  if (!_dot) {
    _dot = canvasTex(32, (x) => {
      const g = x.createRadialGradient(16, 16, 1, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 32, 32);
    });
  }
  return _dot;
}
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 粒子：mode 'rise'（向上飄）／'fall'（雪花跌）；回傳 { update(t, power), pts, mat }
export function particles(parent, n, { color = 0xffffff, size = 0.1, r = 1, h = 1.5, y0 = 0, speed = 0.35, swirl = 0.8, mode = 'rise', z0 = 0, opacity = 0.95 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: hash(i + 1) * PI * 2, k: hash(i + 7), s: 0.6 + hash(i + 3) * 0.8, rr: 0.25 + 0.75 * Math.sqrt(hash(i + 11)) }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (t, power = 1, rMul = 1) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      let k = (s.k + t * speed * s.s) % 1;
      if (mode === 'fall') k = 1 - k;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * rMul * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = z0 + Math.sin(a) * r * rMul * s.rr;
    }
    g.attributes.position.needsUpdate = true;
    pm.opacity = opacity * Math.min(1, power);
    pts.visible = power > 0.02;
  };
  update(0);
  return { update, pts, mat: pm };
}
// 地上柔和光環
let _ring;
export function glowRing(parent, r, color, opacity = 0.5) {
  if (!_ring) {
    _ring = canvasTex(64, (x) => {
      const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
    });
  }
  const m = new THREE.Mesh(geo('ringPlane', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: _ring, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.scale.setScalar(r);
  m.position.y = 0.03;
  m.userData.keep = true;
  parent.add(m);
  return m;
}

// ---------- 面（威武款：窄長發光眼 + 眉，唔係大圓眼）----------
// glare：每隻眼 = 黑眼眶 + 發光杏仁眼 + 直瞳；眉喺頭上（唔跟眨眼縮）；回傳眼嘅轉軸（blink() 用）
export function glare(head, dx, y, z, w, h, color, { turn = 0.3, brow = 0x1a1410, angle = 0.38, k = 2.2, browW = 1.7, slit = true, socket = INK } = {}) {
  const m = glowMat(color, k);
  return [-1, 1].map((s, i) => {
    const e = ap(head, s * dx, y, z);
    e.name = i ? 'eyeR' : 'eyeL';
    e.rotation.y = -s * turn;
    const sk = bl(e, w * 1.22, h * 1.45, 0.025, socket, 0, 0, 0.01);
    sk.rotation.z = s * 0.28;
    const b = bl(e, w, h, 0.03, m, 0, 0, -0.008);
    b.rotation.z = s * 0.28;
    if (slit) mbox(e, w * 0.16, h * 1.5, 0.012, INK, 0, 0, -0.032, 0.3);
    if (brow != null) {
      const br = mbox(head, w * browW, h * 0.55, 0.06, brow, s * dx, y + h * 1.25, z + 0.015, 0.3);
      br.rotation.set(0, -s * turn, s * angle);
    }
    return e;
  });
}
export function whiskers(head, x, y, z, len = 0.22, col = 0xf4f0e8) {
  for (const k of [-1, 1]) for (let i = 0; i < 2; i++) {
    const w = mbox(head, len, 0.01, 0.01, col, k * (x + len * 0.45), y + (i - 0.5) * 0.04, z, 0.3);
    w.rotation.z = k * (i - 0.5) * 0.3;
  }
}
// 尖耳（四邊錐 + 內耳）；回傳轉軸
export function earCone(head, x, y, z, r, h, col, inner, tilt = 0.25) {
  const e = ap(head, x, y, z);
  e.rotation.z = -Math.sign(x) * tilt;
  const o = cone(e, r, h, col, 0, h / 2, 0, 4);
  o.rotation.y = PI / 4;
  o.scale.z = 0.5;
  if (inner) {
    const i = cone(e, r * 0.6, h * 0.72, inner, 0, h * 0.4, -r * 0.16, 4);
    i.rotation.y = PI / 4;
    i.scale.z = 0.35;
  }
  return e;
}
// 車床形（沿 z 軸）：rf(u) = 半徑，u 由 zA（0）去 zB（1）
export function lathe(p, n, zA, zB, rf, m, x = 0, y = 0, z = 0, seg = 18) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(Math.max(0.002, rf(i / n)), zA + ((zB - zA) * i) / n));
  const o = mesh(p, new THREE.LatheGeometry(pts, seg), m, x, y, z);
  o.rotation.x = PI / 2;
  return o;
}
// 貓科頭：頭殼 + 口鼻 + 下巴（jaw 轉軸，吼／打喊露用）+ 鼻 + 尖牙
export function catHead(head, { w, h, d, fur, light, nose = 0x2a1a14, eyeC = 0xffc93c, fang = 0, fangC = 0xf6f1e4, brow }) {
  mbox(head, w, h, d, fur, 0, 0, 0, 0.32);
  mbox(head, w * 0.5, h * 0.36, d * 0.42, light, 0, -h * 0.22, -d * 0.5, 0.35);
  const ns = mbox(head, w * 0.2, h * 0.1, d * 0.12, glossy(nose), 0, -h * 0.06, -d * 0.71, 0.4);
  ns.rotation.x = 0.3;
  const jaw = ap(head, 0, -h * 0.36, -d * 0.18);
  mbox(jaw, w * 0.4, h * 0.13, d * 0.52, light, 0, 0, -d * 0.24, 0.35);
  mbox(jaw, w * 0.34, h * 0.06, d * 0.4, 0x5a1a22, 0, h * 0.06, -d * 0.24, 0.3); // 口入面
  if (fang) for (const s of [-1, 1]) {
    const f = cone(head, fang * 0.18, fang, fangC, s * w * 0.12, -h * 0.4 - fang * 0.4, -d * 0.6, 8);
    f.rotation.x = PI;
  }
  const eyes = glare(head, w * 0.23, h * 0.1, -d / 2 - 0.004, w * 0.12, h * 0.065, eyeC, { brow: brow ?? fur });
  return { jaw, eyes };
}

// ---------- 四腳獸（流線身 + 兩節腳）----------
// o：S、len／rF（胸）／rB（腰）／ys（高扁）、legH、legR、pawW／pawH／pawD、fur、leg、legF、paw、neckH／neckF／neckR、walk、stride
export function beast(o) {
  const g = new THREE.Group();
  const S = o.S ?? 1;
  const sc = pivot(g);
  sc.scale.setScalar(S);
  const root = ap(sc);
  const len = o.len, rF = o.rF, rB = o.rB, ys = o.ys ?? 1, H = o.legH;
  const by = H + rB * ys * 0.5;
  const body = ap(root, 0, by, 0);
  const prof = (u) => (rF + (rB - rF) * smooth(u)) * Math.pow(Math.sin(PI * u), o.blunt ?? 0.42);
  lathe(body, 16, -len / 2, len / 2, prof, o.fur).scale.z = ys;
  const LR = o.legR ?? 0.07;
  const PW = o.pawW ?? LR * 2.4, PH = o.pawH ?? 0.06, PD = o.pawD ?? PW * 1.25;
  const legs = [], knees = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const front = sz < 0;
    const r = front ? rF : rB;
    const hy = by - r * ys * 0.3;
    const hip = ap(root, sx * r * 0.55, hy, sz * len * (front ? 0.3 : 0.31));
    hip.name = 'leg' + ['FL', 'FR', 'BL', 'BR'][i];
    const lc = front ? (o.legF ?? o.leg ?? o.fur) : (o.leg ?? o.fur);
    const up = hy * 0.5;
    if (front) bl(hip, LR * 1.6, up * 0.55, LR * 1.8, o.fur, 0, -up * 0.3, 0);
    else bl(hip, r * 0.42, r * 0.62 * ys, r * 0.55, o.fur, 0, -r * 0.1, 0.02);
    cyl(hip, LR * 1.6, LR * 1.1, up, lc, 0, -up / 2, 0, 10);
    const knee = ap(hip, 0, -up, front ? 0 : 0.03);
    knee.name = 'knee' + ['FL', 'FR', 'BL', 'BR'][i];
    const lo = hy - up - PH;
    bl(knee, LR * 1.12, LR * 1.12, LR * 1.12, lc, 0, 0, 0);
    cyl(knee, LR * 1.08, LR * 0.85, lo, o.shin ?? lc, 0, -lo / 2, 0, 10);
    if (o.pawRound) bl(knee, PW / 2, PH * 0.75, PD / 2, o.paw ?? lc, 0, -lo - PH * 0.3, -PD * 0.18);
    else mbox(knee, PW, PH, PD, o.paw ?? lc, 0, -lo - PH / 2, -PD * 0.18, 0.35);
    legs.push(hip);
    knees.push(knee);
  });
  const neck = ap(root, 0, by + rF * ys * 0.3, -len / 2 + rF * 0.55);
  const nh = o.neckH ?? 0.3, nf = o.neckF ?? 0.15, nr = o.neckR ?? rF * 0.55;
  taper(neck, [[0, -nh * 0.15, nf * 0.2], [0, nh * 0.5, -nf * 0.45], [0, nh, -nf]], nr, nr * 0.78, o.neckC ?? o.fur, 10, 10);
  const head = ap(neck, 0, nh, -nf);
  const tail = ap(root, 0, by + rB * ys * 0.35, len / 2 - rB * 0.25);
  tail.name = 'tail0';
  const p = { g, sc, root, body, legs, knees, neck, head, tail, eyes: [], len, rF, rB, ys, by, H, S, anims: [], blinkOff: Math.random() * 3 };
  const spd = o.walk ?? 8;
  const amp = o.stride ?? 0.5;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    legs.forEach((l, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      const sw = Math.sin(t * spd + ph) * amp * moving;
      l.rotation.set(sw + jk * (i < 2 ? -0.8 : 0.9), 0, 0);
      const lift = Math.max(0, Math.cos(t * spd + ph)) * moving;
      knees[i].rotation.set(i < 2 ? -lift * 0.9 + jk * 1.1 : lift * 0.7 - jk * 1.2, 0, 0);
    });
    root.position.set(0, Math.abs(Math.cos(t * spd)) * 0.03 * moving, 0);
    root.rotation.set(0, 0, 0);
    body.rotation.set(Math.sin(t * spd * 2) * 0.02 * moving, 0, Math.sin(t * spd) * 0.025 * moving);
    body.scale.set(1, 1 + Math.sin(t * 1.8) * 0.012, 1);
    neck.rotation.set(-jk * 0.15 + Math.sin(t * spd * 2) * 0.035 * moving, Math.sin(t * 0.7) * 0.22 * (1 - moving), 0);
    head.rotation.set(0, Math.sin(t * 0.45 + 1) * 0.12 * (1 - moving), Math.sin(t * 0.5) * 0.04 * (1 - moving));
    tail.rotation.set(-jk * 0.4, Math.sin(t * (moving ? 6 : 2.2)) * 0.25, 0);
    for (const f of p.anims) f(t, moving, info, jk);
    blink(p.eyes, t, p.blinkOff);
  };
  return p;
}
// 一串會擺嘅尾節（每節一個轉軸）；make(seg, i) 自己砌嗰節
export function chain(parent, n, step, make, { x0 = 0, y0 = 0, z0 = 0 } = {}) {
  const segs = [];
  let cur = parent;
  for (let i = 0; i < n; i++) {
    cur = ap(cur, i ? 0 : x0, i ? 0 : y0, i ? (typeof step === 'function' ? step(i - 1) : step) : z0);
    make(cur, i);
    segs.push(cur);
  }
  return segs;
}

// 最後一步：焊埋 + 量高度 + 設定 move／gait
export function finish(g, { move = 'walk', gait, fidgets, dur = 3.4, height } = {}) {
  const ud = g.userData;
  ud.signature = true;
  ud.move = move;
  if (gait) ud.gait = gait;
  if (fidgets) ud.fidgets = fidgets;
  ud.specialDur = dur;
  ud.animate?.(0, 0, null);
  bakeAll(g);
  if (height) ud.height = height;
  else {
    g.updateMatrixWorld(true);
    const b = new THREE.Box3();
    g.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let v = o;
      while (v) {
        if (!v.visible) return;
        v = v.parent;
      }
      b.expandByObject(o, false);
    });
    ud.height = +Math.max(0.3, b.max.y).toFixed(2);
  }
  return g;
}

// 一隻翼（打橫鋪喺 xz：形狀 x = 向外、形狀 y = 向前；尾羽喺 y < 0）
export const FEATHER_WING = [[0, 0.12], [0.3, 0.2], [0.65, 0.17], [0.95, 0.08], [1.08, -0.02], [0.96, -0.2], [0.86, -0.17], [0.76, -0.36], [0.64, -0.3], [0.52, -0.48], [0.4, -0.4], [0.27, -0.55], [0.14, -0.45], [0, -0.38]];
// side = 1（右，+x）/-1（左）；回傳 { p: 轉軸 }：p.rotation.z = 拍（正 = 翼尖向上，左邊自動反轉），p.rotation.y = 收埋
export function makeWing(parent, side, x, y, z, len, m, { shape = FEATHER_WING, key = 'fw', depth = 0.05, extra = [] } = {}) {
  const p = ap(parent, x, y, z);
  p.rotation.order = 'ZYX';
  const inner = pivot(p);
  if (side < 0) inner.rotation.y = PI;
  const w = slab(inner, shape, depth, 0, { key, plane: 'flat', bevel: 0.02, extra: asMat(m), bend: (a, b) => -a * a * 0.12 });
  w.scale.set(len, len, 1);
  for (const e of extra) {
    const w2 = slab(inner, e.shape ?? shape, depth, 0, { key: e.key ?? key, plane: 'flat', bevel: 0.02, extra: asMat(e.m), bend: (a, b) => -a * a * 0.12 });
    w2.scale.set(len * e.s, len * e.s, 1);
    w2.position.set(e.x ?? 0, e.y ?? 0.02, e.z ?? 0);
  }
  return {
    p,
    set(flap, fold, droop = 0) {
      // flap：0 = 平、正 = 向上；fold：0 = 打開、1 = 收埋向後
      p.rotation.set(0, side * -fold * PI * 0.48, side * (flap * (1 - fold) + droop * fold));
    },
  };
}


// ======================================================================
// 🐱 Mitten Kitten（Common）：兔猻（Pallas's Cat）BB，瞓喺 Fair-Isle 冷手套入面，臭臉、窄長黃綠眼
// ======================================================================
function mittenKitten() {
  const g = new THREE.Group();
  const root = ap(g);
  const mit = ap(root, 0, 0.25, 0.05);
  const knit = knitMat([0x8e1b1b, 0xf3e6cc, 0x1f4d2b], 1.4, 1.2);
  mbox(mit, 0.66, 0.46, 0.82, knit, 0, 0, 0, 0.45);
  const thumb = pivot(mit, 0.3, 0.02, -0.06);
  thumb.rotation.set(0, -0.6, -0.25);
  mbox(thumb, 0.22, 0.22, 0.36, knit, 0.08, 0, -0.08, 0.45);
  mbox(mit, 0.72, 0.52, 0.2, ribMat(0xf3e6cc, 5, 1), 0, 0.01, -0.42, 0.38);
  bl(mit, 0.22, 0.15, 0.03, 0x2a0c0c, 0, 0.05, -0.525);
  tube(mit, [[-0.33, -0.1, -0.4], [-0.42, -0.2, -0.1], [-0.4, -0.22, 0.25], [-0.3, -0.18, 0.45]], 0.016, 0x8e1b1b, { seg: 20, radial: 5 });
  cone(mit, 0.05, 0.14, 0xf3e6cc, -0.3, -0.2, 0.5, 8).rotation.x = 0.4; // 流蘇
  // 兔猻
  const FUR = 0x9a948a, LIGHT = 0xd6cfc0, DARK = 0x2f2924;
  const kit = ap(root, 0, 0.33, -0.44);
  bl(kit, 0.17, 0.15, 0.2, fluffy(FUR), 0, -0.04, 0.08);
  const head = ap(kit, 0, 0.13, -0.08);
  const H = catHead(head, { w: 0.36, h: 0.27, d: 0.3, fur: FUR, light: LIGHT, eyeC: 0xd4ee3c, fang: 0.035, brow: DARK });
  const { jaw, eyes } = H;
  for (let i = 0; i < 4; i++) bl(head, 0.014, 0.014, 0.01, DARK, (i - 1.5) * 0.045, 0.1 + (i % 2) * 0.02, -0.152);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const st = mbox(head, 0.09, 0.013, 0.02, DARK, s * 0.13, -0.03 - i * 0.035, -0.135, 0.3);
      st.rotation.z = s * -0.25;
    }
    bl(head, 0.07, 0.09, 0.09, fluffy(LIGHT), s * 0.18, -0.05, -0.01);
  }
  whiskers(head, 0.08, -0.07, -0.2, 0.09);
  const ears = [-1, 1].map((s) => earCone(head, s * 0.15, 0.09, 0.04, 0.07, 0.09, FUR, DARK, 1.05));
  const paws = [-1, 1].map((s) => {
    const pw = ap(kit, s * 0.12, -0.02, -0.12);
    bl(pw, 0.07, 0.055, 0.1, fluffy(FUR), 0, 0, -0.06);
    for (const k of [-1, 0, 1]) cone(pw, 0.009, 0.04, 0x1a1410, k * 0.028, -0.01, -0.16, 5).rotation.x = -PI / 2;
    return pw;
  });
  // 粗毛尾，黑間 + 黑尾尖（由手套口邊伸出嚟）
  const segs = chain(root, 4, 0.1, (s, i) => {
    s.rotation.set(0.25, 0, -0.45);
    mbox(s, 0.1, 0.12, 0.1, fluffy(i === 3 ? DARK : FUR), 0, 0.05, 0, 0.4);
    if (i < 3) mbox(s, 0.105, 0.025, 0.105, DARK, 0, 0.1, 0, 0.3);
  }, { x0: 0.26, y0: 0.36, z0: -0.5 });
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const hop = Math.abs(Math.sin(t * 6)) * moving;
    root.position.set(0, hop * 0.08 + jk * 0.05, 0);
    root.rotation.set(-Math.cos(t * 6) * 0.08 * moving, 0, 0);
    mit.scale.set(1 + hop * 0.03, 1 - hop * 0.05 + Math.sin(t * 2) * 0.01, 1);
    kit.position.set(0, 0.33, -0.44);
    head.rotation.set(-jk * 0.2, Math.sin(t * 0.6) * 0.3 * (1 - moving), 0);
    jaw.rotation.set(0, 0, 0);
    paws.forEach((pw, i) => pw.rotation.set(Math.sin(t * 12 + i * PI) * 0.5 * moving - jk * 0.6, 0, 0));
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 1.3 + i * 2) - 0.85) * 3));
    segs.forEach((s, i) => (s.rotation.z = -0.45 + Math.sin(t * 1.8 - i * 0.7) * 0.22));
    let shut = 0;
    // 簽名：Cozy Stretch（探頭 → 打喊露 → 伸懶腰（爪伸出）→ 縮返入去）
    const p = sp(info);
    if (p >= 0) {
      const rise = smooth(p / 0.2) * (1 - smooth((p - 0.82) / 0.16));
      const yawn = bump(p, 0.2, 0.6);
      const st = bump(p, 0.35, 0.85);
      kit.position.y += rise * 0.17;
      kit.position.z -= rise * 0.1;
      head.rotation.x += -yawn * 0.45 + st * 0.15;
      head.rotation.y *= 1 - rise;
      jaw.rotation.x = -yawn * 0.75;
      paws.forEach((pw, i) => {
        pw.rotation.x += -st * 1.9;
        pw.rotation.z = (i ? -1 : 1) * st * 0.25;
      });
      ears.forEach((e) => (e.rotation.x = yawn * 0.5));
      shut = yawn;
    }
    blink(eyes, t, blinkOff);
    if (shut > 0.2) for (const e of eyes) e.scale.y = Math.max(0.1, 1 - shut * 1.2);
  };
  return finish(g, { move: 'walk', gait: 'hop', dur: 3.6 });
}

// ======================================================================
// 🦔 Scarf Hedgehog（Rare）：尖刺帶冰藍發光尖、長頸巾、冰藍窄眼
// ======================================================================
function scarfHedgehog() {
  const g = new THREE.Group();
  const root = ap(g);
  const BROWN = 0x6e5038, FACE = 0xcdb08e;
  const R0 = 0.34;
  const roll = ap(root, 0, 0.37, 0);
  bl(roll, R0, R0 * 0.9, R0 * 1.15, BROWN, 0, 0, 0.02);
  const qm = [material(0x4a3322, { roughness: 0.5 }), material(0x2e2016, { roughness: 0.5 }), material(0x6b5038, { roughness: 0.5 }), ice(0xbfeaff, 1, 0.9)];
  let n = 0;
  for (let a = 0; a < 7; a++) for (let b = 0; b < 8; b++) {
    const th = -0.1 + (a / 6) * 1.55;
    const ph = -1.5 + (b / 7) * 3.0 + (a % 2) * 0.18;
    const dir = new THREE.Vector3(Math.sin(ph) * Math.cos(th * 0.9), Math.cos(ph) * 0.9 + 0.15, Math.sin(th) * 1.1);
    if (dir.y < -0.3) continue;
    dir.normalize();
    const len = 0.22 + hash(n) * 0.08;
    const c = cone(roll, 0.03, len, qm[n % 4], dir.x * R0 * 0.92, dir.y * R0 * 0.85, dir.z * R0 * 1.05 + 0.02, 5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().add(new THREE.Vector3(0, 0, 0.5)).normalize());
    c.position.addScaledVector(dir, len * 0.3);
    n++;
  }
  // 面：尖長口鼻
  const face = ap(roll, 0, -0.03, -0.25);
  bl(face, 0.22, 0.2, 0.2, FACE, 0, 0, 0);
  const snout = pivot(face, 0, -0.05, -0.16);
  snout.rotation.x = -0.12;
  cone(snout, 0.09, 0.26, FACE, 0, 0, -0.08, 10).rotation.x = -PI / 2;
  bl(snout, 0.04, 0.035, 0.04, glossy(INK), 0, 0.005, -0.21);
  const eyes = glare(face, 0.095, 0.06, -0.165, 0.038, 0.018, 0x7fdcff, { brow: 0x2e2016, turn: 0.45, k: 2.6 });
  for (const s of [-1, 1]) bl(face, 0.05, 0.06, 0.03, 0x8a6a4c, s * 0.16, 0.15, -0.04);
  // 頸巾
  const scf = knitMat([0x9e1b1b, 0xf3e6cc, 0x1f4d2b], 1, 0.5);
  const ring = torus(roll, 0.23, 0.07, scf, 0, -0.04, -0.13);
  ring.rotation.x = -0.25;
  ring.scale.set(1.1, 0.95, 1.6);
  const sTail = chain(root, 6, 0.15, (s, i) => {
    mbox(s, 0.16, 0.04, 0.16, scf, 0, 0, 0.075, 0.25);
    if (i === 5) for (let k = -1; k <= 1; k++) mbox(s, 0.025, 0.025, 0.08, fluffy(0x9e1b1b), k * 0.05, 0, 0.18, 0.3);
  }, { x0: 0.16, y0: 0.43, z0: -0.08 });
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.16, 0.11, sz * 0.15);
    bl(l, 0.055, 0.08, 0.07, 0x3d2a1c, 0, -0.05, -0.02);
    if (sz < 0) for (const k of [-1, 1]) cone(l, 0.01, 0.05, 0xd8d0c0, k * 0.025, -0.1, -0.08, 5).rotation.x = -PI / 2;
    return l;
  });
  // 雪球殼（Snowball Roll 先出）：尖刺會穿出嚟
  const snow = ap(roll, 0, 0, 0.02);
  bl(snow, 0.36, 0.35, 0.38, material(0xeef6ff, { roughness: 0.85 }), 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    bl(snow, 0.08, 0.08, 0.08, ice(0xdff4ff, 1, 0.4), Math.cos(a) * 0.36, Math.cos(i * 1.3) * 0.32, Math.sin(a) * 0.36);
  }
  snow.scale.setScalar(0.001);
  snow.visible = false;
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    root.position.set(0, Math.abs(Math.sin(t * 10)) * 0.025 * moving, 0);
    root.rotation.set(0, 0, Math.sin(t * 10) * 0.05 * moving);
    roll.rotation.set(0, 0, 0);
    roll.scale.set(1, 1 + Math.sin(t * 2.5) * 0.02, 1);
    face.position.set(0, -0.03, -0.25);
    face.rotation.set(-jk * 0.2, Math.sin(t * 0.8) * 0.3 * (1 - moving), 0);
    face.scale.setScalar(1);
    legs.forEach((l, i) => {
      l.rotation.set(Math.sin(t * 14 + (i === 0 || i === 3 ? 0 : PI)) * 0.7 * moving - jk * 0.5, 0, 0);
      l.scale.setScalar(1);
    });
    sTail.forEach((s, i) => s.rotation.set(0.2 + i * 0.1 - moving * 0.22 + Math.sin(t * (moving ? 9 : 2.5) - i * 0.9) * (0.06 + moving * 0.12), Math.sin(t * 1.7 - i) * 0.14, 0));
    snow.visible = false;
    const p = sp(info);
    if (p >= 0) {
      const curl = smooth(p / 0.15) * (1 - smooth((p - 0.85) / 0.13));
      const rot = smooth((p - 0.12) / 0.75) * PI * 4;
      roll.rotation.x = -rot;
      root.position.z = -Math.sin(smooth((p - 0.12) / 0.75) * PI) * 0.5;
      root.position.y += Math.abs(Math.sin(rot)) * 0.04 * curl;
      face.position.z = -0.25 + curl * 0.12;
      face.scale.setScalar(1 - curl * 0.4);
      legs.forEach((l) => l.scale.setScalar(Math.max(0.01, 1 - curl)));
      snow.visible = curl > 0.05;
      snow.scale.setScalar(Math.max(0.001, curl));
    }
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', gait: 'waddle', dur: 3.2 });
}

// 落地噴雪：一圈白波波，k = 0 → 1 散開；fn.node = 轉軸
function snowPuff(parent, n = 9, r = 0.5, size = 0.12) {
  const p = ap(parent);
  const balls = [];
  for (let i = 0; i < n; i++) {
    const b = bl(p, size, size, size, material(0xf4f9ff, { roughness: 0.9 }), 0, 0, 0);
    b.userData.keep = true;
    balls.push(b);
  }
  p.visible = false;
  const fn = (k) => {
    p.visible = k > 0.01 && k < 0.99;
    balls.forEach((b, i) => {
      const a = (i / n) * PI * 2;
      const d = r * (0.3 + k * 1.1);
      b.position.set(Math.cos(a) * d, size * 0.6 + Math.sin(k * PI) * 0.25 * (0.6 + hash(i) * 0.8), Math.sin(a) * d);
      b.scale.setScalar(size * (1.4 - k));
    });
  };
  fn.node = p;
  return fn;
}

// ======================================================================
// 🐈 Snowshoe Lynx（Epic）：長腳、巨型雪鞋爪、耳尖長黑毛、冷織護耳、臉頰長鬚毛
// ======================================================================
function snowshoeLynx() {
  const FUR = 0xc6ab88, LIGHT = 0xf0e6d6, DARK = 0x2b231c, SPOT = 0x8a6d50;
  const p = beast({
    len: 1.05, rF: 0.3, rB: 0.27, ys: 1.05, legH: 0.62, legR: 0.06, pawW: 0.28, pawH: 0.12, pawD: 0.34, pawRound: true,
    fur: FUR, paw: fluffy(LIGHT), neckH: 0.26, neckF: 0.16, neckR: 0.15, walk: 7, stride: 0.5,
  });
  const { head, body, tail, legs, knees } = p;
  const { jaw, eyes } = catHead(head, { w: 0.42, h: 0.34, d: 0.38, fur: FUR, light: LIGHT, eyeC: 0xf0b020, fang: 0.03, brow: DARK });
  p.eyes = eyes;
  mbox(head, 0.03, 0.1, 0.02, DARK, 0, 0.1, -0.195, 0.3); // 額頭黑線
  // 耳：高尖 + 長黑毛
  const ears = [-1, 1].map((s) => {
    const e = earCone(head, s * 0.14, 0.15, 0.05, 0.075, 0.22, FUR, DARK, 0.12);
    cone(e, 0.016, 0.18, DARK, 0, 0.29, 0, 4);
    return e;
  });
  // 臉頰長鬚毛（向下向外）
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const c = cone(head, 0.07, 0.24 - i * 0.05, fluffy(i ? DARK : LIGHT), s * (0.21 + i * 0.01), -0.13 - i * 0.03, 0.02 + i * 0.03, 6);
    c.rotation.z = PI - s * (0.55 + i * 0.2);
  }
  whiskers(head, 0.08, -0.1, -0.29, 0.1);
  // 冷織護耳：Fair-Isle 圓碟 + 鐵箍
  const muffM = knitMat([0x0f5e6b, 0xf0e6d6, 0x9e1b1b], 0.6, 0.6);
  for (const s of [-1, 1]) {
    const m = cyl(head, 0.1, 0.1, 0.07, muffM, s * 0.235, 0.02, 0.05, 16);
    m.rotation.z = PI / 2;
    torus(head, 0.1, 0.012, material(0x9aa6ae, { metalness: 0.8, roughness: 0.3 }), s * 0.272, 0.02, 0.05).rotation.y = PI / 2;
  }
  torus(head, 0.235, 0.014, material(0x9aa6ae, { metalness: 0.8, roughness: 0.3 }), 0, 0.03, 0.06, PI).scale.y = 1.05;
  // 斑點
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const z = -0.36 + Math.floor(i / 2) * 0.14;
    const sp_ = bl(body, 0.05, 0.035, 0.018, SPOT, s * 0.285 * (1 - Math.abs(z) * 0.5), 0.06 - ((i * 7) % 3) * 0.07, z);
    sp_.rotation.y = s * PI / 2;
  }
  // 大爪：黑爪尖
  knees.forEach((kn, i) => {
    const lo = kn.children.find((c) => c.geometry?.type === 'CylinderGeometry');
    const y = lo ? lo.position.y * 2 - 0.05 : -0.3;
    for (const k of [-1, 0, 1]) cone(kn, 0.014, 0.07, 0x1a1410, k * 0.08, y + 0.01, -0.25, 5).rotation.x = -PI / 2;
  });
  // 短尾 + 黑尾尖
  mbox(tail, 0.12, 0.12, 0.2, FUR, 0, 0.04, 0.08, 0.4).rotation.x = -0.6;
  bl(tail, 0.065, 0.065, 0.07, DARK, 0, 0.12, 0.16);
  const puff = snowPuff(p.sc, 10, 0.6, 0.13);
  p.anims.push((t, moving, info) => {
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 1.1 + i * 2.2) - 0.9) * 4));
    jaw.rotation.x = 0;
    const k = sp(info);
    puff(0);
    if (k < 0) return;
    const crouch = bump(k, 0.0, 0.42);
    const leap = bump(k, 0.3, 0.72);
    const fly = smooth((k - 0.3) / 0.42);
    p.root.position.y += -crouch * 0.18 + leap * 0.6;
    p.root.position.z -= fly * 0.8 * (1 - smooth((k - 0.8) / 0.2));
    p.root.rotation.x = crouch * 0.12 - leap * 0.2;
    p.root.rotation.z = Math.sin(t * 22) * 0.04 * crouch;
    legs.forEach((l, i) => (l.rotation.x = i < 2 ? -leap * 1.1 + crouch * 0.4 : leap * 0.9 - crouch * 0.5));
    knees.forEach((kn, i) => (kn.rotation.x = i < 2 ? crouch * -0.6 + leap * 0.3 : crouch * 0.9 + leap * 0.2));
    jaw.rotation.x = -leap * 0.5;
    p.tail.rotation.y += Math.sin(t * 20) * 0.6 * crouch;
    p.neck.rotation.x -= crouch * 0.2;
    puff.node.position.z = -0.8;
    if (k > 0.66) puff(smooth((k - 0.66) / 0.34));
  });
  return finish(p.g, { move: 'walk', dur: 3.0 });
}

// ======================================================================
// 🫎 Quilted Moose（Legendary）：雄偉板角（有尖叉）掛彩燈、背住百家被馬衣（金邊 + 流蘇）
// ======================================================================
const ANTLER = [[0, 0], [0.25, 0.05], [0.42, 0.22], [0.5, 0.5], [0.58, 0.36], [0.68, 0.66], [0.76, 0.42], [0.88, 0.7], [0.94, 0.44], [1.08, 0.56], [1.04, 0.3], [0.9, 0.12], [0.6, -0.02], [0.3, -0.08]];
function quiltedMoose() {
  const FUR = 0x553826, DARK = 0x3a271a, HOOF = 0x17110c, SNOUT = 0x6b4a34, GOLD = 0xd8a628;
  const p = beast({
    S: 0.8, len: 1.6, rF: 0.5, rB: 0.4, ys: 1.12, legH: 1.08, legR: 0.07, pawW: 0.15, pawH: 0.12, pawD: 0.18, fur: FUR, leg: DARK, paw: HOOF,
    neckH: 0.34, neckF: 0.34, neckR: 0.24, walk: 5.5, stride: 0.4,
  });
  const { head, body } = p;
  bl(body, 0.36, 0.3, 0.45, FUR, 0, 0.44, -0.42); // 肩膊駝峰
  // 頭：長馬臉 + 垂鼻 + 鬚袋
  mbox(head, 0.34, 0.34, 0.38, FUR, 0, 0, 0, 0.3);
  mbox(head, 0.28, 0.3, 0.5, SNOUT, 0, -0.1, -0.38, 0.35);
  bl(head, 0.16, 0.15, 0.14, SNOUT, 0, -0.12, -0.62);
  for (const s of [-1, 1]) bl(head, 0.035, 0.05, 0.03, INK, s * 0.08, -0.1, -0.74);
  mbox(head, 0.22, 0.06, 0.3, DARK, 0, -0.25, -0.45, 0.3);
  bl(head, 0.06, 0.18, 0.07, DARK, 0, -0.38, -0.08);
  p.eyes = glare(head, 0.17, 0.05, -0.14, 0.05, 0.022, 0xffb347, { turn: 1.0, brow: DARK, k: 1.8, angle: 0.25 });
  for (const s of [-1, 1]) earCone(head, s * 0.18, 0.12, 0.12, 0.07, 0.22, FUR, DARK, 1.1);
  // 鹿角
  const bulbMats = [0xff4040, 0x40ff7a, 0x40b8ff, 0xffd23d, 0xff5ef0].map((c) => ownGlow(c, 1.4));
  const ANT = 0xd9c49a;
  const antM = material(ANT, { roughness: 0.55 });
  for (const s of [-1, 1]) {
    const a = pivot(head, s * 0.15, 0.16, 0.08);
    a.rotation.set(0, s > 0 ? -0.25 : PI + 0.25, 0.3);
    cyl(a, 0.045, 0.055, 0.25, antM, 0.08, 0.05, 0, 8).rotation.z = -1.1;
    const palm = slab(a, ANTLER, 0.06, 0, { key: 'mooseAntler2', plane: 'front', bevel: 0.025, extra: antM, bend: (x) => x * x * 0.15, smooth: false });
    palm.scale.set(1.05, 1.05, 1);
    palm.position.set(0.15, 0.05, 0);
    const pts = [[0.2, 0.1, 0.06], [0.45, 0.3, 0.08], [0.62, 0.45, 0.1], [0.84, 0.52, 0.12], [1.05, 0.42, 0.15], [1.1, 0.22, 0.14]];
    tube(a, pts, 0.009, 0x1b3a20, { seg: 30, radial: 4 });
    const curve = new THREE.CatmullRomCurve3(pts.map(V));
    const P = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      curve.getPointAt((i + 0.5) / 6, P);
      bl(a, 0.035, 0.05, 0.035, bulbMats[(i + (s > 0 ? 2 : 0)) % 5], P.x, P.y - 0.035, P.z);
    }
  }
  // 百家被馬衣：奶白底 + Fair-Isle／素色格 + 金邊 + 流蘇
  const PATCH = [0x9e1b1b, 0x1f4d2b, 0xe9dcc0, 0x1d3f75, 0xb8861b, 0x5b2a6e];
  const qp = pivot(body, 0, 0.5 * p.ys - 0.04, 0.05);
  const BW = 0.92, BD = 1.05;
  mbox(qp, BW + 0.1, 0.05, BD, fluffy(0xf3e6cc), 0, 0, 0, 0.3);
  const cols = 2, rows = 3, pw = BW / cols, pd = (BD - 0.08) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const col = PATCH[(r * 2 + c * 3) % PATCH.length];
    mbox(qp, pw - 0.04, 0.05, pd - 0.04, (r + c) % 2 === 0 ? knitMat([col, 0xf3e6cc, 0xb8861b], 0.6, 0.6) : fluffy(col), (c - 0.5) * pw, 0.025, (r - 1) * pd, 0.3);
  }
  for (const s of [-1, 1]) {
    const side = pivot(qp, s * (BW / 2 + 0.07), -0.26, 0);
    side.rotation.z = s * 0.12;
    mbox(side, 0.05, 0.52, BD, fluffy(0xf3e6cc), 0, 0, 0, 0.3);
    for (let r = 0; r < 3; r++) mbox(side, 0.05, 0.42, BD * 0.3, (r % 2 ? fluffy : (c) => knitMat([c, 0xf3e6cc, 0xb8861b], 0.6, 0.6))(PATCH[(r * 2 + (s > 0 ? 1 : 4)) % PATCH.length]), s * 0.012, 0.02, (r - 1) * BD * 0.32, 0.3);
    mbox(side, 0.06, 0.04, BD + 0.02, glossy(GOLD), s * 0.01, -0.27, 0, 0.3);
    for (let r = 0; r < 5; r++) cone(side, 0.03, 0.12, glossy(GOLD), s * 0.01, -0.34, (r - 2) * BD * 0.22, 6).rotation.x = PI;
  }
  mbox(p.tail, 0.1, 0.16, 0.08, FUR, 0, -0.05, 0.03, 0.4);
  const sparkle = particles(head, 14, { color: 0xfff3b0, size: 0.09, r: 0.9, h: 0.9, y0: 0.2, speed: 0.6, swirl: 1.2 });
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    bulbMats.forEach((m, i) => {
      const slow = 0.9 + 0.6 * Math.max(0, Math.sin(t * 2.2 + i * 1.3));
      const chase = (Math.floor(t * 10) + i) % 5 === 0 ? 3.4 : 0.35;
      m.emissiveIntensity = slow * (1 - s) + chase * s;
    });
    if (k >= 0) {
      const shake = bump(k, 0.25, 0.85);
      p.neck.rotation.y = Math.sin(t * 16) * 0.35 * shake;
      p.neck.rotation.x -= s * 0.25;
      p.head.rotation.z = Math.sin(t * 16 + 1) * 0.18 * shake;
    }
    sparkle.update(t, s);
  });
  return finish(p.g, { move: 'walk', fidgets: ['look', 'sniff', 'scratch'], dur: 3.4 });
}

// ======================================================================
// 🦊 Fireside Fox（Mythic）：修長火狐、黑襪、長冷織帽；尾巴好似壁爐咁發光、噴火星
// ======================================================================
function firesideFox() {
  const FUR = 0xd95a1e, LIGHT = 0xf6ead8, DARK = 0x1e130d;
  const p = beast({
    S: 2.5, len: 0.88, rF: 0.2, rB: 0.18, ys: 1.1, legH: 0.44, legR: 0.035, pawW: 0.08, pawH: 0.04, pawD: 0.11,
    fur: FUR, leg: DARK, paw: DARK, neckH: 0.2, neckF: 0.12, neckR: 0.11, walk: 9, stride: 0.6,
  });
  const { head, body, neck } = p;
  bl(neck, 0.12, 0.16, 0.1, fluffy(LIGHT), 0, 0.02, -0.08); // 心口白毛
  bl(body, 0.12, 0.06, 0.36, LIGHT, 0, -0.17, -0.06); // 肚
  // 頭：頭殼 + 長尖口鼻 + 兩邊白頰
  mbox(head, 0.26, 0.2, 0.24, FUR, 0, 0, 0, 0.32);
  const mz = pivot(head, 0, -0.04, -0.12);
  mz.rotation.x = 0.08;
  mbox(mz, 0.13, 0.09, 0.22, LIGHT, 0, -0.01, -0.1, 0.35);
  mbox(mz, 0.14, 0.06, 0.2, FUR, 0, 0.03, -0.08, 0.35);
  bl(mz, 0.03, 0.025, 0.025, glossy(INK), 0, 0.02, -0.215);
  for (const s of [-1, 1]) {
    const c = cone(head, 0.05, 0.14, fluffy(LIGHT), s * 0.13, -0.07, 0.0, 6);
    c.rotation.z = s * -2.1;
  }
  p.eyes = glare(head, 0.065, 0.03, -0.121, 0.032, 0.014, 0xffb020, { brow: DARK, turn: 0.4, k: 2.8 });
  const ears = [-1, 1].map((s) => {
    const e = earCone(head, s * 0.08, 0.07, 0.03, 0.06, 0.2, FUR, DARK, 0.2);
    cone(e, 0.035, 0.07, DARK, 0, 0.18, 0.008, 4).rotation.y = PI / 4;
    return e;
  });
  // 長冷織帽（向後垂 + 流蘇）
  const hm = knitMat([0x1f4d2b, 0xf3e6cc, 0x9e1b1b], 1.2, 0.6);
  const hat = pivot(head, 0, 0.08, 0.03);
  hat.rotation.x = 0.15;
  mbox(hat, 0.24, 0.05, 0.22, ribMat(0x9e1b1b, 5, 1), 0, 0, 0, 0.4);
  bl(hat, 0.11, 0.07, 0.11, hm, 0, 0.03, 0);
  const sock = ap(hat, 0, 0.06, 0.04);
  const sk = cone(sock, 0.08, 0.3, hm, 0, 0.0, 0.13, 10);
  sk.rotation.x = PI / 2 + 0.5;
  cone(sock, 0.03, 0.1, fluffy(0xf3e6cc), 0, -0.1, 0.27, 6).rotation.x = PI;
  // 火爐尾
  const tailMats = [material(FUR), ownGlow(0xff6a10, 0.7, { roughness: 0.7 }), ownGlow(0xff8a30, 1.1, { roughness: 0.6 }), ownGlow(0xffd54f, 1.7, { roughness: 0.5 })];
  const R = [0.08, 0.11, 0.12, 0.1];
  const segs = chain(p.tail, 4, (i) => R[i] * 1.45, (s, i) => {
    bl(s, R[i], R[i], R[i] * 1.8, tailMats[i], 0, 0, R[i] * 0.85);
  }, { z0: 0.03 });
  bl(segs[3], 0.06, 0.06, 0.08, ownGlow(0xfff6d8, 2.4), 0, 0.01, R[3] * 2.2);
  const flameMat = ownGlow(0xffb340, 1.9, { transparent: true, opacity: 0.85 });
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const f = ap(segs[1 + (i % 3)], (i % 2 ? 1 : -1) * 0.04, 0.07, 0.1);
    cone(f, 0.035, 0.16, flameMat, 0, 0.07, 0, 6);
    flames.push(f);
  }
  const sparks = particles(p.sc, 18, { color: 0xffb347, size: 0.12, r: 0.22, h: 1.0, y0: 0.55, z0: 0.75, speed: 0.4, swirl: 1.4, opacity: 0.9 });
  glowRing(p.g, 1.4, 0xff9a3c, 0.3);
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 1.2 + i * 2) - 0.85) * 3));
    sock.rotation.x = Math.sin(t * (moving ? 9 : 2)) * 0.12 + moving * 0.2;
    segs.forEach((sg, i) => {
      sg.rotation.x = (i ? -0.25 : -0.5) + moving * 0.12 + s * (i ? -0.4 : -0.7);
      sg.rotation.y = Math.sin(t * (moving ? 7 : 2.2) - i * 0.8) * (0.15 + moving * 0.1) * (1 - s * 0.6);
    });
    const fl = 1 + Math.sin(t * 9) * 0.1;
    tailMats[1].emissiveIntensity = 0.7 + s * 1.2;
    tailMats[2].emissiveIntensity = (1.1 + s * 1.8) * fl;
    tailMats[3].emissiveIntensity = (1.7 + s * 2.4) * fl;
    flames.forEach((f, i) => f.scale.set(1, 0.7 + Math.abs(Math.sin(t * 8 + i * 2)) * 0.6 + s * 1.5, 1));
    segs[0].scale.setScalar(1 + s * 0.15);
    const k = sp(info);
    if (k >= 0) {
      const sit = bump(k, 0.02, 0.98);
      p.legs[2].rotation.x = p.legs[3].rotation.x = -sit * 0.6;
      p.knees[2].rotation.x = p.knees[3].rotation.x = sit * 1.0;
      p.root.rotation.x = sit * -0.25;
      p.root.position.y -= sit * 0.06;
      p.neck.rotation.y = Math.sin(k * PI * 2) * 0.6 * sit;
    }
    sparks.update(t * (1 + s * 2), 0.45 + s * 0.6, 1 + s * 1.5);
    sparks.pts.position.y = s * 0.3;
  });
  return finish(p.g, { move: 'walk', dur: 3.4 });
}

// ======================================================================
// 🦅 Hearthfire Griffin（Eternal）：鷹頭獅身、Fair-Isle 冷衫翼、心口發光炭火核、頸巾
// ======================================================================
function hearthfireGriffin() {
  const LION = 0xc08a48, FEATH = 0xf2eadb, BEAK = 0xe0a020, TALON = 0x1d1510, SCALE = 0xd8a62a;
  const p = beast({
    S: 2.9, len: 1.1, rF: 0.32, rB: 0.27, ys: 1.1, legH: 0.56, legR: 0.055, pawW: 0.15, pawH: 0.06, pawD: 0.17,
    fur: LION, legF: FEATH, shin: undefined, paw: LION, neckH: 0.32, neckF: 0.14, neckR: 0.17, neckC: FEATH, walk: 7, stride: 0.45,
  });
  const { head, body, neck, legs, knees } = p;
  // 前腳：鷹腳（金鱗 + 黑爪）
  [0, 1].forEach((i) => {
    knees[i].children.forEach((c) => c.geometry?.type === 'CylinderGeometry' && (c.material = glossy(SCALE)));
    for (const k of [-1, 0, 1]) cone(knees[i], 0.016, 0.1, TALON, k * 0.05, -0.27, -0.13, 6).rotation.x = -PI / 2 - 0.3;
  });
  // 前半身羽毛（胸 + 頸毛）
  bl(body, 0.3, 0.3, 0.28, fluffy(FEATH), 0, 0.03, -0.38);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.32;
    const c = cone(neck, 0.06, 0.24, FEATH, Math.sin(a) * 0.17, 0.02 - Math.abs(i - 3) * 0.02, -Math.cos(a) * 0.12, 5);
    c.rotation.set(PI - 0.35, 0, -a * 0.4);
  }
  // 頭：頭殼 + 重眉骨 + 金勾嘴
  mbox(head, 0.3, 0.28, 0.34, FEATH, 0, 0, 0, 0.32);
  const beak = pivot(head, 0, -0.04, -0.16);
  mbox(beak, 0.15, 0.12, 0.16, glossy(BEAK), 0, 0, -0.06, 0.35);
  const hook = taper(beak, [[0, 0.03, -0.08], [0, 0.02, -0.18], [0, -0.04, -0.24], [0, -0.1, -0.23]], 0.06, 0.008, glossy(BEAK), 12, 8);
  hook.castShadow = true;
  mbox(beak, 0.12, 0.04, 0.12, glossy(0xb87a10), 0, -0.06, -0.06, 0.3);
  p.eyes = glare(head, 0.1, 0.04, -0.171, 0.05, 0.022, 0xffa01a, { brow: 0x8a6a3a, turn: 0.45, k: 2.6, angle: 0.45, browW: 1.9 });
  // 冠羽：向後掃、尖端炭火色
  const crestM = glowMat(0xff5a10, 1.3);
  const crest = [];
  for (let i = 0; i < 5; i++) {
    const c = ap(head, (i - 2) * 0.06, 0.1, 0.06);
    c.rotation.set(-1.15 - Math.abs(i - 2) * 0.1, 0, 0);
    c.rotation.z = (i - 2) * 0.18;
    cone(c, 0.035, 0.3 - Math.abs(i - 2) * 0.05, FEATH, 0, 0.15, 0, 5);
    cone(c, 0.02, 0.1, crestM, 0, 0.32 - Math.abs(i - 2) * 0.05, 0, 5);
    crest.push(c);
  }
  // 炭火心口核
  const heartMat = ownGlow(0xff6a10, 1.8);
  const core = ap(body, 0, -0.02, -0.62);
  bl(core, 0.09, 0.1, 0.05, heartMat, 0, 0, 0);
  bl(core, 0.045, 0.05, 0.03, ownGlow(0xffe9a8, 2.8), 0, 0, -0.03);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    const c = mbox(core, 0.016, 0.12, 0.02, heartMat, Math.cos(a) * 0.12, Math.sin(a) * 0.13, 0.02, 0.3);
    c.rotation.z = a + PI / 2;
  }
  // 頸巾
  const scf = knitMat([0x9e1b1b, 0xf3e6cc, 0x1d3f75], 1.2, 0.5);
  const ring = torus(neck, 0.17, 0.05, scf, 0, 0.2, -0.02);
  ring.rotation.x = PI / 2 + 0.4;
  ring.scale.set(1.15, 1, 1.4);
  const scTail = ap(neck, 0.14, 0.18, -0.08);
  mbox(scTail, 0.1, 0.34, 0.04, scf, 0, -0.16, 0, 0.3);
  // 獅子尾 + 炭火尾毛
  const ts = chain(p.tail, 3, 0.2, (s, i) => {
    s.rotation.x = i ? 0.35 : -0.5;
    mbox(s, 0.06, 0.06, 0.22, LION, 0, 0, 0.1, 0.4);
  }, { z0: 0.02 });
  const tuft = ownGlow(0xff6a10, 1.4);
  cone(ts[2], 0.09, 0.22, tuft, 0, 0, 0.3, 8).rotation.x = PI / 2;
  // Fair-Isle 冷衫翼：主翼 + 撞色內層
  const wingM = knitMat([0x9e1b1b, 0xf3e6cc, 0x1f4d2b], 3, 3);
  const wingM2 = knitMat([0x1d3f75, 0xf3e6cc, 0xd8a62a], 3, 3);
  const wings = [-1, 1].map((s) => makeWing(body, s, s * 0.2, 0.26, -0.25, 1.25, wingM, { key: 'grifWing', extra: [{ m: wingM2, s: 0.6, y: 0.035 }] }));
  const swirl = particles(p.sc, 26, { color: 0xffa040, size: 0.11, r: 0.9, h: 1.6, y0: 0.1, speed: 0.45, swirl: 2.6 });
  const snow = particles(p.sc, 26, { color: 0xffffff, size: 0.1, r: 1.1, h: 1.7, y0: 0.1, speed: 0.3, swirl: -2.2, mode: 'fall' });
  glowRing(p.g, 2.4, 0xffa040, 0.28);
  p.anims.push((t, moving, info, jk) => {
    const s = sig(info);
    const k = sp(info);
    let flap = 0.06 + Math.sin(t * 9) * 0.1 * moving + jk * 0.5;
    let fold = 1 - jk * 0.7;
    if (k >= 0) {
      const open = bump(k, 0.05, 0.95);
      fold *= 1 - open;
      flap += open * (0.75 + Math.sin(t * 5) * 0.35);
      p.root.rotation.x = -open * 0.25;
      p.root.position.y += open * 0.1;
      legs[0].rotation.x -= open * 0.9;
      legs[1].rotation.x -= open * 0.6;
      knees[0].rotation.x -= open * 0.8;
      p.neck.rotation.x -= open * 0.3;
    }
    wings.forEach((w) => w.set(flap, fold, -0.95));
    crest.forEach((c, i) => (c.rotation.x = -1.15 - Math.abs(i - 2) * 0.1 + Math.sin(t * 3 + i) * 0.05));
    ts.forEach((sg, i) => (sg.rotation.y = Math.sin(t * 2 - i * 0.8) * 0.3));
    heartMat.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.4 + s * 1.5;
    tuft.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.3 + s;
    swirl.update(t * (1 + s), 0.25 + s, 1 + s * 0.6);
    snow.update(t * (1 + s), 0.2 + s, 1 + s * 0.6);
  });
  return finish(p.g, { move: 'walk', fidgets: ['look', 'sniff'], dur: 3.6 });
}

export const HAMLET_MODELS = {
  'Mitten Kitten': mittenKitten,
  'Scarf Hedgehog': scarfHedgehog,
  'Snowshoe Lynx': snowshoeLynx,
  'Quilted Moose': quiltedMoose,
  'Fireside Fox': firesideFox,
  'Hearthfire Griffin': hearthfireGriffin,
};
