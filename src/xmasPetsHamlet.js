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
import * as K from './fw2BeastKit.js'; // 🎨 Frostway v2 寵物重做工具（雕形、水晶、VFX）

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
// 🎨 Frostway v2（2026-12-20，小朋友：「all of the new pets ... is bad」「i dont want cute」）
//   6 隻全部重做：雕出嚟嘅身形（sculpt）、毛尖結霜（vertex color）、冷織 + 鐵嘅「盔甲」配件、炭火發光、
//   窄長發光眼、簽名動作有 VFX（火星、雪粉、衝擊波圈）。工具喺 fw2PetKit.js（K.）
// ======================================================================
// 收尾：先用 prebake 焊（保留 vertex color），再交俾 finish()
const done = (g, o) => {
  g.userData.animate?.(0, 0, null);
  K.prebake(g);
  return finish(g, o);
};
const KNIT_RED = [0x6e1414, 0xd9c7a0, 0x24402a];
const EMBER = 0xff7a1a;
const IRON = 0x34363c;
// 冷織 + 鐵頸圈（盔甲款）：喺 parent 嘅 (0, y, z) 圍一圈；r = 半徑；回傳發光炭石 mesh
function knitCollar(parent, r, y, z, { tilt = 0.5, knit = KNIT_RED, gem = EMBER, studs = 8, thick = 0.035 } = {}) {
  const c = K.piv(parent, 0, y, z);
  c.userData.anim = false;
  c.rotation.x = tilt;
  const band = new THREE.Mesh(geo(`kc${r}|${thick}`, () => new THREE.TorusGeometry(r, thick, 8, 28)), knitMat(knit, 6, 0.6));
  band.rotation.x = PI / 2;
  c.add(band);
  const rim = new THREE.Mesh(geo(`kcr${r}|${thick}`, () => new THREE.TorusGeometry(r * 1.02, thick * 0.32, 5, 28)), K.metalMat(IRON, 0.4));
  rim.rotation.x = PI / 2;
  rim.position.y = -thick * 0.85;
  c.add(rim);
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * PI * 2;
    K.add(c, geo('stud', () => new THREE.ConeGeometry(0.012, 0.03, 6)), K.metalMat(0x8a8e96, 0.3), Math.sin(a) * (r + thick * 0.9), 0, Math.cos(a) * (r + thick * 0.9), PI / 2, 0, 0).lookAt(Math.sin(a) * 9, 0, Math.cos(a) * 9);
  }
  // 前面掛一粒炭火石（鐵框）
  const gm = K.add(c, K.crystalGeo(thick * 0.9, thick * 2.6, { sides: 6 }), K.ownGlowB(gem, 2.6), 0, -thick * 2.2, -r - thick * 0.9, PI, 0, 0);
  K.add(c, geo(`gemf${thick}`, () => new THREE.TorusGeometry(thick * 1.1, thick * 0.22, 5, 10)), K.metalMat(IRON, 0.4), 0, -thick * 1.2, -r - thick * 0.9);
  return gm;
}
// 鐵護臂（腳上兩條鐵箍 + 冷織）
function bracer(parent, y, r, h = 0.06) {
  K.add(parent, geo(`brc${r}|${h}`, () => new THREE.CylinderGeometry(r, r * 1.05, h, 12, 1, true)), knitMat(KNIT_RED, 3, 0.4, { side: THREE.DoubleSide }), 0, y, 0);
  for (const s of [-1, 1]) K.add(parent, geo(`brr${r}`, () => new THREE.TorusGeometry(r * 1.06, r * 0.13, 5, 16)), K.metalMat(IRON, 0.4), 0, y + s * h * 0.5, 0, PI / 2, 0, 0);
}
// 雪粉（落地 / 撲）：一個向上散開會跌落嚟嘅 burst
const snowBurst = (parent, n = 26, reach = 0.9, size = 0.07) => K.burst(parent, n, { color: 0xeaf6ff, size, reach, spread: 1.4, dir: [0, 0.6, 0], gravity: 0.35, rate: 1.6 });

// ======================================================================
// 🐈 Snowshoe Lynx（Epic）：精瘦猞猁，大雪鞋毛腳、長黑耳簇、大腮毛、琥珀發光眼；冷織鐵頸圈 + 鐵護臂
//   簽名「Snow Pounce」：伏低擺尾 → 飛撲（前爪張開、雪粉尾跡）→ 落地衝擊波 + 噴雪
// ======================================================================
function snowshoeLynx() {
  const FUR = 0xa88e6c, BACK = 0x6e5a44, BELLY = 0xf3eee4;
  const col = K.furCol({ base: FUR, back: BACK, belly: BELLY, frostK: 0.12, mottle: 0.22,
    stripe: (p, q, c) => { if (K.noise3(q.x * 22 + 3, q.y * 22, q.z * 22) > 0.68 && p.y > -0.5) c.multiplyScalar(0.45); } });
  const legCol = (q, c) => {
    c.set(FUR).lerp(new THREE.Color(0xf2f4f6), K.clamp01((0.14 - q.y) * 8));
    if (K.noise3(q.x * 25, q.y * 25, q.z * 25) > 0.72 && q.y > 0.25) c.multiplyScalar(0.5);
    return c.multiplyScalar(0.9 + 0.2 * K.noise3(q.x * 13, q.y * 13, q.z * 13));
  };
  const p = K.quadBeast({
    H: 0.5, len: 0.8, col, fur: 0.018, furFreq: 9,
    prof: [[0, 0.12, 0.15, 0], [0.22, 0.15, 0.18, 0.01], [0.58, 0.115, 0.135, -0.01], [0.86, 0.14, 0.16, 0.03], [1, 0.1, 0.12, 0.03]],
    legR: [0.06, 0.042, 0.04], legRB: [0.08, 0.048, 0.04], paw: [0.15, 0.07, 0.17], pawB: [0.14, 0.07, 0.17], legCol, thighBulk: true, claws: true,
    hipX: 0.085, hipXB: 0.09,
    neck: { up: 0.13, fwd: 0.11, r0: 0.11, r1: 0.085, y: 0.3, back: 0.1 },
    skull: { w: 0.28, h: 0.22, d: 0.24, snout: 0.055, snoutW: 0.42, snoutH: 0.32, snoutY: -0.35, brow: 0.035, cheek: 0.3, flat: 0.25 },
    walk: 8, stride: 0.55,
  });
  const { head, root, neck } = p;
  // 腮毛（向下向外尖嘅毛簇，淺色 + 黑間）
  const ruffGeo = K.sculpt((q, out) => {
    const a = Math.atan2(q.x, q.z);
    const spike = Math.pow(Math.abs(Math.sin(a * 5)), 3) * 0.07 * K.clamp01(-q.y + 0.2);
    out.set(q.x * 0.15, q.y * 0.07 - spike, q.z * 0.09);
    out.x *= 1 + spike * 4;
  }, { seg: [32, 12], col: (q, qq, c) => (Math.abs(Math.sin(Math.atan2(q.x, q.z) * 2.5)) > 0.85 && q.y < 0 ? c.set(0x2a2018) : c.set(0xefe6d6).multiplyScalar(0.9 + 0.2 * K.noise3(qq.x * 30, qq.y * 30, 1))) });
  K.add(head, ruffGeo, p.furM, 0, -0.075, 0.06);
  // 口鼻、下巴（張口用）
  const z0 = p.headZ(0, -0.04);
  K.add(head, geo('lynxNose', () => K.plate([[-0.025, 0], [0.025, 0], [0, -0.022]], 0.02, { bevel: 0.006 })), K.flatMat(0x2a1a16, 0.35), 0, -0.02, z0 + 0.008, -0.5, 0, 0);
  const jaw = K.piv(head, 0, -0.06, -0.04);
  K.add(jaw, K.sculpt((q, out) => out.set(q.x * 0.055, q.y * 0.022, q.z * 0.07 - 0.04), { seg: [12, 8], col: (q, qq, c) => c.set(0xf1ece2) }), p.furM);
  K.add(jaw, geo('lynxMouth', () => new THREE.BoxGeometry(0.07, 0.01, 0.1)), K.flatMat(0x4a1218, 0.7), 0, 0.016, -0.04);
  for (const s of [-1, 1]) K.add(head, geo('lynxFang', () => new THREE.ConeGeometry(0.008, 0.035, 5).rotateX(PI)), K.flatMat(0xf4efe3, 0.3), s * 0.022, -0.07, z0 + 0.03);
  // 長尖耳 + 黑耳簇
  const ears = [-1, 1].map((s) => {
    const e = K.piv(head, s * 0.075, 0.07, 0.03);
    e.rotation.set(-0.1, 0, -s * 0.18);
    K.add(e, geo('lynxEar', () => K.plate([[-0.045, 0], [0.045, 0], [0.004, 0.13]], 0.022, { bevel: 0.006 })), K.flatMat(0x3b2e22, 0.9));
    K.add(e, geo('lynxEarIn', () => K.plate([[-0.03, 0.01], [0.03, 0.01], [0.003, 0.1]], 0.01, { bevel: 0 })), K.flatMat(0xe9dccb, 0.9), 0, 0, -0.013);
    K.add(e, K.horn([[0, 0.12, 0], [s * 0.01, 0.17, 0.005], [s * 0.004, 0.22, 0.01]], 0.01), K.flatMat(0x120e0b, 0.9));
    return e;
  });
  // 眼（琥珀火光）
  const ez = p.headZ(0.055, 0.015);
  p.eyes = K.fierceEyes(head, 0.06, 0.018, ez - 0.002, 0.032, 0.012, 0xffb020, { tilt: 0.3, yaw: 0.35 });
  // 面上黑紋（眼角拖落嚟）
  for (const s of [-1, 1]) K.add(head, geo('lynxMark', () => K.plate([[0, 0], [0.012, -0.004], [0.05, -0.05], [0.04, -0.052]], 0.006, { bevel: 0 })), K.flatMat(0x1c140f, 0.9), s * 0.085, 0.01, p.headZ(0.09, -0.01) + 0.003, 0, s * 0.6, 0).scale.x = s;
  // 頸圈 + 護臂
  const gem = knitCollar(neck, 0.1, 0.02, -0.02, { tilt: 0.75, studs: 9, thick: 0.03 });
  p.legs.slice(0, 2).forEach((l) => bracer(l.knee, -0.06, 0.047, 0.06));
  // 短尾（黑尾尖）
  p.tail = K.tailChain(root, 2, 0, p.by + 0.11, 0.4, (s, i) => {
    s.userData.rx = 0.6 - i * 0.3;
    K.add(s, K.sculpt(K.chainFn((q, out) => out.set(q.x * 0.05, q.y * 0.05, q.z * 0.07 + 0.06), K.furry(0.02, 9)), { seg: [12, 8], col: (q, qq, c) => (i === 1 && q.z > 0 ? c.set(0x14100c) : c.set(FUR).multiplyScalar(0.95)) }), p.furM);
    return [0, 0, 0.11];
  });
  // VFX
  const fx = K.piv(p.g);
  const ring = K.shock(fx, 0xdff3ff, { r: 1.6 });
  const snow = snowBurst(fx, 30, 1.1, 0.08);
  const trail = K.burst(root, 24, { color: 0xe6f4ff, size: 0.06, reach: 0.7, dir: [0, 0.2, 1], spread: 0.5, rate: 2.2, y: p.by, z: 0.3 });
  p.anims.push((t) => {
    ears.forEach((e, i) => (e.rotation.x = -0.1 + Math.max(0, Math.sin(t * 1.1 + i * 2) - 0.9) * 4));
    gem.material.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.6;
    jaw.rotation.x = 0;
    ring.set(0);
    snow.update(t, 0);
    trail.update(t, 0);
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const crouch = bump(pr, 0, 0.36);
    const air = pr > 0.3 && pr < 0.72 ? (pr - 0.3) / 0.42 : -1;
    const land = bump(pr, 0.68, 1);
    const legs = p.legs;
    if (crouch > 0 && air < 0) {
      // 伏低：前腳彎、屁股擰
      root.position.y -= crouch * 0.14;
      legs.forEach((l, i) => {
        l.hip.rotation.x += i < 2 ? -crouch * 0.7 : crouch * 0.9;
        l.knee.rotation.x += i < 2 ? crouch * 1.4 : -crouch * 1.5;
        if (l.ankle) l.ankle.rotation.x += i < 2 ? -crouch * 0.6 : crouch * 0.7;
      });
      root.rotation.z = Math.sin(t * 14) * 0.04 * crouch;
      neck.rotation.x += crouch * 0.5;
    }
    if (air >= 0) {
      const h = K.arcK(air);
      root.position.y += h * 0.55;
      root.position.z -= Math.sin(air * PI) * 0.35;
      root.rotation.x += 0.35 - air * 0.7;
      legs.forEach((l, i) => {
        if (i < 2) { l.hip.rotation.x = -1.3; l.knee.rotation.x = 0.2; l.ankle.rotation.x = -0.5; }
        else { l.hip.rotation.x = 1.1; l.knee.rotation.x = 0.3; l.ankle.rotation.x = 0.4; }
      });
      neck.rotation.x = -0.25;
      jaw.rotation.x = 0.5;
      trail.update(t, 1);
    }
    if (land > 0) {
      const k = (pr - 0.68) / 0.32;
      ring.set(k);
      snow.update(k * 0.6, Math.min(1, land * 2));
      root.position.y -= land * 0.06;
    }
    p.tail.forEach((s) => (s.rotation.y += Math.sin(t * 16) * 0.4 * crouch));
  };
  return done(p.g, { move: 'walk', dur: 3.0 });
}

// ======================================================================
// 🐱 Mitten Kitten（Common）：兔猻（Pallas's Cat）—— 矮壯、超厚毛、扁闊臭臉、黃綠發光眼、間條粗尾
//   著住「冷織手套甲」：冷織披肩（鐵邊 + 鉚釘）+ 炭火護符
//   簽名「Cozy Stretch」：前腳伸盡、屁股翹高、打個大喊露（露尖牙），背脊冒暖煙 + 火星
// ======================================================================
function mittenKitten() {
  const FUR = 0x8e7f6c, BACK = 0x5e5346, BELLY = 0xd9cfbd;
  const col = K.furCol({ base: FUR, back: BACK, belly: BELLY, frostK: 0.15, mottle: 0.22 });
  const p = K.quadBeast({
    H: 0.2, len: 0.5, by: 0.27, col, fur: 0.03, furFreq: 10,
    prof: [[0, 0.11, 0.11, 0], [0.25, 0.145, 0.135, 0.01], [0.6, 0.14, 0.13, 0], [0.88, 0.13, 0.12, 0.01], [1, 0.09, 0.09, 0.01]],
    legR: [0.05, 0.04, 0.036], legRB: [0.06, 0.042, 0.036], paw: [0.08, 0.04, 0.09], legCol: K.grad(0x5e584f, FUR, 0.02, 0.25), claws: true,
    hipX: 0.075, hipXB: 0.08, thighBulk: true,
    neck: { up: 0.05, fwd: 0.08, r0: 0.1, r1: 0.095, y: 0.25, back: 0.06 },
    skull: { w: 0.27, h: 0.17, d: 0.2, snout: 0.025, snoutW: 0.5, snoutH: 0.3, snoutY: -0.4, brow: 0.03, cheek: 0.45, flat: 0.4 },
    walk: 9, stride: 0.5,
  });
  const { head, neck, root } = p;
  const hz = (x, y) => p.headZ(x, y);
  // 額頭黑點、腮黑紋、細圓耳（擺喺兩邊低位）
  for (let i = 0; i < 5; i++) K.add(head, geo('manulDot', () => new THREE.SphereGeometry(0.009, 6, 4)), K.flatMat(0x1d1712, 0.9), (i - 2) * 0.024, 0.055 + (i % 2) * 0.012, hz((i - 2) * 0.024, 0.06) + 0.004);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    K.add(head, geo('manulStripe', () => K.plate([[0, 0], [0.06, -0.012], [0.06, -0.02], [0, -0.008]], 0.006, { bevel: 0 })), K.flatMat(0x1d1712, 0.9), s * 0.075, -0.01 - i * 0.025, hz(0.1, -0.02) + 0.01, 0, s * 0.9, 0).scale.x = s;
  }
  const ears = [-1, 1].map((s) => {
    const e = K.piv(head, s * 0.1, 0.035, 0.03);
    e.rotation.z = -s * 1.0;
    K.add(e, geo('manulEar', () => new THREE.SphereGeometry(0.035, 10, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.9, 0.45)), K.flatMat(0x5d554c, 0.95));
    return e;
  });
  const z0 = hz(0, -0.035);
  K.add(head, geo('manulNose', () => K.plate([[-0.02, 0], [0.02, 0], [0, -0.016]], 0.015, { bevel: 0.004 })), K.flatMat(0x2a1a16, 0.35), 0, -0.02, z0 + 0.004, -0.4, 0, 0);
  const jaw = K.piv(head, 0, -0.055, -0.03);
  K.add(jaw, K.sculpt(K.ell(0.05, 0.018, 0.055, 0, 0, -0.035), { seg: [12, 8], col: () => new THREE.Color(0xe7e0d2) }), p.furM);
  K.add(jaw, geo('manulMouth', () => new THREE.BoxGeometry(0.06, 0.008, 0.07)), K.flatMat(0x4a1218, 0.7), 0, 0.014, -0.035);
  for (const s of [-1, 1]) K.add(head, geo('manulFang', () => new THREE.ConeGeometry(0.007, 0.03, 5).rotateX(PI)), K.flatMat(0xf4efe3, 0.3), s * 0.02, -0.058, z0 + 0.025);
  const ez = hz(0.055, 0.012);
  p.eyes = K.fierceEyes(head, 0.056, 0.012, ez - 0.002, 0.028, 0.01, 0xc6f03a, { tilt: 0.42, yaw: 0.3 });
  // 冷織披肩甲（蓋住膊頭，鐵邊 + 鉚釘）
  const mantle = K.grp(p.body, 0, 0.02, -0.1);
  const mGeo = geo('manulMantle', () => new THREE.SphereGeometry(1, 20, 8, 0, PI * 2, 0, PI * 0.36));
  K.add(mantle, mGeo, knitMat(KNIT_RED, 4, 1), 0, -0.02, 0).scale.set(0.17, 0.15, 0.15);
  K.add(mantle, geo('manulMantleRim', () => new THREE.TorusGeometry(1, 0.06, 5, 24)), K.metalMat(IRON, 0.4), 0, -0.02 + 0.15 * Math.cos(PI * 0.36), 0, PI / 2, 0, 0).scale.set(0.17 * Math.sin(PI * 0.36), 0.15 * Math.sin(PI * 0.36), 0.17 * Math.sin(PI * 0.36));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    K.add(mantle, geo('stud2', () => new THREE.SphereGeometry(0.009, 5, 4)), K.metalMat(0x9a9ea6, 0.3), Math.cos(a) * 0.17 * Math.sin(PI * 0.36) * 1.06, -0.02 + 0.15 * Math.cos(PI * 0.36), Math.sin(a) * 0.15 * Math.sin(PI * 0.36) * 1.06);
  }
  const gem = knitCollar(neck, 0.095, 0.0, 0.0, { tilt: 0.4, studs: 0, thick: 0.022 });
  // 粗尾：黑間 + 黑尾尖
  p.tail = K.tailChain(root, 4, 0, p.by + 0.03, 0.24, (s, i) => {
    s.userData.rx = 0.35 + i * 0.05;
    K.add(s, K.sculpt(K.chainFn(K.ell(0.05, 0.05, 0.065, 0, 0, 0.05), K.furry(0.025, 9)), { seg: [12, 8], col: (q, qq, c) => (i === 3 && q.z > 0) || Math.abs(q.z) > 0.82 ? c.set(0x1d1712) : c.set(FUR) }), p.furM);
    return [0, 0, 0.1];
  });
  const fx = K.piv(p.g);
  const steam = K.burst(fx, 24, { color: 0xffb070, size: 0.06, reach: 0.6, dir: [0, 1, 0.1], spread: 0.5, rate: 0.9, y: 0.35, z: 0.05 });
  const ring = K.shock(fx, 0xffa060, { r: 0.9 });
  p.anims.push((t) => {
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 1.2 + i * 2.2) - 0.9) * 3));
    gem.material.emissiveIntensity = 2 + Math.sin(t * 2.4) * 0.6;
    jaw.rotation.x = 0;
    steam.update(t, 0);
    ring.set(0);
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const st = K.bumpK(pr, 0.05, 0.95);
    const yawn = K.bumpK(pr, 0.25, 0.8);
    // 前腳伸前、胸貼地、屁股翹高
    root.position.y -= st * 0.05;
    root.rotation.x -= st * 0.3;
    p.legs.forEach((l, i) => {
      if (i < 2) { l.hip.rotation.x += -st * 1.2; l.knee.rotation.x += st * 0.2; l.ankle.rotation.x += st * 0.5; }
      else { l.hip.rotation.x += -st * 0.35; l.knee.rotation.x += st * 0.2; }
    });
    neck.rotation.x += -yawn * 0.5;
    jaw.rotation.x = yawn * 0.8;
    p.shut = yawn * 0.85;
    p.tail.forEach((s, i) => (s.rotation.x += st * (0.5 - i * 0.1)));
    steam.update(t, st);
    ring.set((pr * 1.4) % 1, st);
    gem.material.emissiveIntensity += st * 2;
  };
  return done(p.g, { move: 'walk', dur: 3.6 });
}

// ======================================================================
// 🦔 Scarf Hedgehog（Rare）：戰鬥刺蝟 —— 一百幾枝深色刺、刺尖係發光冰晶；長冷織戰巾（鐵扣）隨風飄
//   簽名「Snowball Roll」：捲做刺球（冰尖發光）狂轉碌，後面噴雪 + 衝擊波
// ======================================================================
function quillGeo(n, rx, ry, rz) {
  return geo(`quills${n}|${rx}|${ry}|${rz}`, () => {
    const list = [], tips = [];
    const base = new THREE.ConeGeometry(0.009, 1, 5, 1);
    base.translate(0, 0.5, 0);
    const tip = K.crystalGeo(0.0055, 0.022, { sides: 4 });
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      // 黃金角分佈，淨係上面同後面（唔包個面同肚）
      const yy = 1 - (i + 0.5) / n * 1.15;
      const r = Math.sqrt(Math.max(0, 1 - yy * yy));
      const a = i * 2.39996;
      const d = new THREE.Vector3(Math.cos(a) * r, yy, Math.sin(a) * r);
      if (d.z < -0.55 && d.y < 0.5) continue;
      if (d.y < -0.15) continue;
      const pos = new THREE.Vector3(d.x * rx * 0.85, d.y * ry * 0.85, d.z * rz * 0.85);
      const dir = d.clone().add(new THREE.Vector3(0, 0.1, 0.7)).normalize();
      const L = 0.075 + K.hs(i) * 0.045;
      const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
      const g = base.clone();
      g.scale(1, L, 1);
      g.applyQuaternion(q);
      g.translate(pos.x, pos.y, pos.z);
      K.paint(g, (v, c) => c.set(0x1e140e).lerp(new THREE.Color(0xa89478), K.clamp01((v.clone().sub(pos).length() / L - 0.35) * 1.4)));
      list.push(g.toNonIndexed());
      const tg = tip.clone();
      tg.applyQuaternion(q);
      const tp = pos.clone().addScaledVector(dir, L * 0.92);
      tg.translate(tp.x, tp.y, tp.z);
      tips.push(tg);
    }
    const strip = (g) => {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
      return g;
    };
    return { q: mergeGeometries(list.map(strip)), t: mergeGeometries(tips.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return g; })) };
  });
}
function scarfHedgehog() {
  const g = new THREE.Group();
  const root = K.piv(g);
  const body = K.piv(root, 0, 0.15, 0.02);
  const furM = K.vmat(0.9);
  const bodyGeo = K.sculpt(K.chainFn(K.ell(0.17, 0.13, 0.2), (p, out) => { if (p.y < -0.3) out.y = -0.13 * 0.3 + (out.y + 0.039) * 0.6; }, K.furry(0.015, 9)),
    { col: K.furCol({ base: 0x4a3426, back: 0x2c1d14, belly: 0xcbb89c, frostK: 0.2 }) });
  K.add(body, bodyGeo, furM);
  const Q = quillGeo(260, 0.17, 0.13, 0.2);
  K.add(body, Q.q, K.vmat(0.6, 0, true));
  const tipM = K.ownGlowB(0x6fd8ff, 1.2, { flatShading: true });
  K.add(body, Q.t, tipM);
  // 頭：尖口鼻
  const head = K.piv(body, 0, -0.02, -0.15);
  const headGeo = K.sculpt(K.skullFn({ w: 0.17, h: 0.13, d: 0.15, snout: 0.1, snoutW: 0.35, snoutH: 0.35, snoutY: -0.3, brow: 0.02, cheek: 0.1, flat: 0.2 }),
    { col: (p, q, c) => c.set(0xcdb898).lerp(new THREE.Color(0x3a2a20), K.clamp01(p.y * 2 + p.z * 1.5)).multiplyScalar(0.9 + 0.2 * K.noise3(q.x * 30, q.y * 30, q.z * 30)) });
  K.add(head, headGeo, furM);
  const nz = K.surfaceZ(headGeo, 0, -0.02);
  K.add(head, geo('hhNose', () => new THREE.SphereGeometry(0.016, 8, 6)), K.smoothMat(0x120c0a, 0.2), 0, -0.022, nz + 0.004);
  const ez = K.surfaceZ(headGeo, 0.04, 0.012);
  const eyes = K.fierceEyes(head, 0.04, 0.012, ez - 0.002, 0.022, 0.009, 0xff6a2a, { tilt: 0.4, yaw: 0.5 });
  for (const s of [-1, 1]) K.add(head, geo('hhEar', () => new THREE.SphereGeometry(0.02, 8, 5).scale(1, 1, 0.4)), K.flatMat(0x3a2a20, 0.9), s * 0.06, 0.04, 0.02);
  // 腳（短爪）
  const feet = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const f = K.piv(root, sx * 0.1, 0.06, sz * 0.09);
    K.add(f, K.paint(K.tubeR([[0, 0, 0], [0, -0.05, -0.01]], 0.022, { seg: 3, radial: 7 }), K.solid(0x2c1d14)), furM);
    K.add(f, geo('hhPaw', () => new THREE.SphereGeometry(0.028, 8, 5).scale(1, 0.5, 1.3)), K.flatMat(0x3a2a20, 0.8), 0, -0.055, -0.02);
    for (const k of [-1, 0, 1]) K.add(f, geo('hhClaw', () => new THREE.ConeGeometry(0.004, 0.02, 4).rotateX(-PI / 2)), K.flatMat(0xe8e0d0, 0.4), k * 0.01, -0.06, -0.05);
    return f;
  });
  // 戰巾：頸一圈 + 兩條尾飄後面（每條 3 節）
  const knit = knitMat([0x7a1010, 0xe9dcc0, 0x1f3d29], 4, 1);
  const scarf = K.grp(body, 0, -0.01, -0.09, 0.35, 0, 0);
  K.add(scarf, geo('hhScarf', () => new THREE.TorusGeometry(0.105, 0.03, 8, 24)), knit, 0, 0, 0, PI / 2, 0, 0).scale.set(1.15, 1, 1);
  K.add(scarf, geo('hhClasp', () => new THREE.CylinderGeometry(0.03, 0.03, 0.015, 6).rotateX(PI / 2)), K.metalMat(0x6e7178, 0.3), 0.11, -0.01, -0.03, 0, 0.9, 0);
  const clasp = K.add(scarf, geo('hhClaspGem', () => new THREE.SphereGeometry(0.012, 6, 4)), K.ownGlowB(EMBER, 2.5), 0.115, -0.01, -0.04);
  const tails = [0, 1].map((k) => K.tailChain(body, 3, 0.1 + k * 0.025, 0.0, -0.05, (s, i) => {
    K.add(s, geo('hhScarfSeg', () => new THREE.BoxGeometry(0.05, 0.012, 0.1).translate(0, 0, 0.05)), knit);
    if (i === 2) for (let j = 0; j < 4; j++) K.add(s, geo('hhFringe', () => new THREE.BoxGeometry(0.006, 0.004, 0.03)), knitMat([0xe9dcc0, 0xe9dcc0, 0xe9dcc0], 1, 1), -0.018 + j * 0.012, 0, 0.11);
    return [0, 0, 0.1];
  }));
  const fx = K.piv(g);
  const snow = K.burst(fx, 30, { color: 0xeaf6ff, size: 0.06, reach: 0.7, dir: [0, 0.5, 1], spread: 0.7, rate: 2, y: 0.05, z: 0.15, gravity: 0.15 });
  const ring = K.shock(fx, 0xbfe9ff, { r: 0.9 });
  const sparks = K.orbit(body, 20, { color: 0xb3ecff, size: 0.04, r: 0.24, h: 0.2, y0: -0.1, speed: 6, rise: 0.4 });
  const blinkOff = K.hs(3) * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const pr = sp(info);
    const roll = pr >= 0 ? K.rampK(pr, 0.05, 0.2) * (1 - K.rampK(pr, 0.85, 0.98)) : 0;
    root.position.set(0, Math.abs(Math.sin(t * 10)) * 0.015 * moving + jk * 0.08, 0);
    root.rotation.set(0, 0, Math.sin(t * 10) * 0.05 * moving);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1 + Math.sin(t * 2.4) * 0.02, 1);
    head.rotation.set(Math.sin(t * 3.1) * 0.06 * (1 - moving), Math.sin(t * 0.7) * 0.3 * (1 - moving), 0);
    head.position.set(0, -0.02, -0.15);
    feet.forEach((f, i) => f.rotation.set(Math.sin(t * 10 + (i === 0 || i === 3 ? 0 : PI)) * 0.6 * moving, 0, 0));
    tails.forEach((tl, k) => tl.forEach((s, i) => s.rotation.set(0.5 + Math.sin(t * 3 + i + k) * 0.15 + moving * 0.1, (k - 0.5) * 0.4 + Math.sin(t * 4 - i * 0.8 + k) * (0.15 + moving * 0.2), 0)));
    tipM.emissiveIntensity = 1 + Math.sin(t * 2) * 0.3 + roll * 2.5;
    clasp.material.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5;
    snow.update(t, 0);
    ring.set(0);
    sparks.update(t, 0);
    let shut = 0;
    if (roll > 0) {
      // 捲埋：頭縮入、腳收埋、個身變圓球、轉
      head.position.z += roll * 0.08;
      head.position.y -= roll * 0.04;
      head.rotation.x += roll * 1.2;
      body.scale.set(1 + roll * 0.05, 1 + roll * 0.25, 1 - roll * 0.12);
      feet.forEach((f) => f.rotation.set(roll * 1.4, 0, 0));
      body.position.y = 0.15 + roll * 0.04;
      body.rotation.x = -pr * PI * 8 * roll;
      root.position.z = -Math.sin(pr * PI) * 0.4;
      root.position.y += Math.abs(Math.sin(pr * PI * 8)) * 0.04 * roll;
      snow.update(t, roll);
      sparks.update(t, roll);
      ring.set((pr * 2.2) % 1, roll);
      shut = roll;
    } else body.position.y = 0.15;
    blinkEyes(eyes, t, blinkOff, shut);
  };
  return done(g, { move: 'walk', gait: 'waddle', dur: 3.2 });
}
function blinkEyes(eyes, t, off, shut) {
  K.blinkEyes(eyes, t, off, shut);
}

// ======================================================================
// 🫎 Quilted Moose（Legendary）：巨型公鹿 —— 膊頭大駝峰、長臉 + 喉囊、超大掌形鹿角掛住鐵框炭火燈籠；
//   身披「百家被戰衣」（縫線方格 + 鐵邊 + 鉚釘），頸掛鐵鐘
//   簽名「Twinkle Antlers」：昂頭甩角，燈籠一個接一個爆光，火星由鹿角升起 + 地上暖光圈
// ======================================================================
function quiltTex() {
  return K.tex('quilt', 256, (x, s) => {
    const cols = ['#6b1a1a', '#2b4a33', '#8a5a1c', '#3b2d52', '#7a2a12', '#1f3b4d'];
    const n = 4, w = s / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      x.fillStyle = cols[(i * 3 + j * 5) % cols.length];
      x.fillRect(i * w, j * w, w, w);
      // 每格入面菱形縫線 + 小花紋
      x.strokeStyle = 'rgba(240,220,170,0.55)';
      x.lineWidth = 2;
      x.setLineDash([5, 4]);
      x.beginPath();
      x.moveTo(i * w + w / 2, j * w + 6);
      x.lineTo(i * w + w - 6, j * w + w / 2);
      x.lineTo(i * w + w / 2, j * w + w - 6);
      x.lineTo(i * w + 6, j * w + w / 2);
      x.closePath();
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = 'rgba(0,0,0,0.25)';
      x.fillRect(i * w, j * w, w, 3);
      x.fillRect(i * w, j * w, 3, w);
    }
  }, [3, 1.5]);
}
function quiltedMoose() {
  const FUR = 0x3d2b20, BACK = 0x2a1d16, BELLY = 0x5a4434;
  const col = K.furCol({ base: FUR, back: BACK, belly: BELLY, frostK: 0.12, mottle: 0.14 });
  const p = K.quadBeast({
    H: 0.95, len: 1.35, col, fur: 0.03, furFreq: 7,
    prof: [[0, 0.24, 0.3, 0.04], [0.2, 0.3, 0.38, 0.1], [0.5, 0.26, 0.31, 0.02], [0.85, 0.25, 0.29, 0], [1, 0.18, 0.22, 0]],
    legR: [0.075, 0.05, 0.045], legRB: [0.095, 0.055, 0.045], paw: [0.11, 0.08, 0.12], hoof: true, pawMat: K.flatMat(0x1a1512, 0.4),
    legCol: K.grad(0xb8a58a, FUR, 0.1, 0.7), thighBulk: true,
    hipX: 0.17, hipXB: 0.16,
    neck: { up: 0.22, fwd: 0.3, r0: 0.2, r1: 0.14, y: 0.15, back: 0.12 },
    skull: { w: 0.24, h: 0.24, d: 0.48, snout: 0.12, snoutW: 0.55, snoutH: 0.5, snoutY: -0.25, brow: 0.03, cheek: 0.05, flat: 0.1, jowl: 0.05 },
    walk: 5.5, stride: 0.42,
  });
  const { head, neck, body } = p;
  // 頭向下傾（長臉）
  const face = head;
  const hz = (x, y) => p.headZ(x, y);
  // 大鼻（垂唇）
  K.add(face, K.sculpt(K.ell(0.11, 0.09, 0.12, 0, -0.06, -0.3), { seg: [16, 10], col: K.furCol({ base: 0x2e2019, mottle: 0.1 }) }), p.furM);
  for (const s of [-1, 1]) K.add(face, geo('mooseNostril', () => new THREE.SphereGeometry(0.018, 6, 4).scale(1, 1.4, 0.6)), K.flatMat(0x0d0907, 0.9), s * 0.04, -0.06, -0.415);
  // 喉囊 + 鐵鐘
  K.add(face, K.paint(K.tubeR([[0, -0.1, 0.06], [0, -0.2, 0.08], [0, -0.27, 0.11]], (u) => 0.035 * (1 - u * 0.5), { seg: 6, radial: 7 }), K.solid(0x2a1d16)), p.furM);
  K.add(face, geo('mooseBell', () => new THREE.CylinderGeometry(0.02, 0.05, 0.08, 10, 1, true)), K.metalMat(0x5c5f66, 0.35), 0, -0.32, 0.11);
  const bellGlow = K.ownGlowB(EMBER, 2);
  K.add(face, geo('mooseBellIn', () => new THREE.SphereGeometry(0.018, 6, 4)), bellGlow, 0, -0.355, 0.11);
  const ez = hz(0.085, 0.04);
  p.eyes = K.fierceEyes(face, 0.088, 0.04, ez, 0.034, 0.013, 0xffa030, { tilt: 0.35, yaw: 0.85 });
  for (const s of [-1, 1]) {
    const e = K.grp(face, s * 0.12, 0.08, 0.1, 0, 0, -s * 1.1);
    K.add(e, geo('mooseEar', () => K.plate([[-0.035, 0], [0.035, 0], [0.01, 0.16], [-0.01, 0.16]], 0.02, { smooth: true, bevel: 0.006 })), K.flatMat(0x2f2119, 0.9));
  }
  // 掌形鹿角（左右）：骨色漸變 + 尖枝；燈籠掛喺枝上
  const antlerM = K.vmat(0.7);
  const lanterns = [];
  const lantGlows = [];
  const antlers = [-1, 1].map((s) => {
    const a = K.piv(face, s * 0.08, 0.11, 0.08);
    a.rotation.set(0.25, 0, -s * 0.25);
    const g2 = K.grp(a);
    g2.scale.x = s;
    // 角柄
    K.add(g2, K.paint(K.tubeR([[0, 0, 0], [0.1, 0.06, 0], [0.2, 0.1, 0.02]], (u) => 0.035 - u * 0.012, { seg: 6, radial: 7 }), K.grad(0x5a4535, 0xc9b89a, 0, 0.12)), antlerM);
    // 掌：一塊彎曲擠出片
    const palm = [[0.15, 0.05], [0.55, 0.12], [0.75, 0.32], [0.78, 0.5], [0.66, 0.44], [0.6, 0.6], [0.5, 0.42], [0.42, 0.58], [0.36, 0.38], [0.28, 0.5], [0.24, 0.3], [0.16, 0.2]];
    const pg = geo('moosePalm', () => {
      const gg = K.plate(palm, 0.035, { bevel: 0.012, smooth: false });
      const ps = gg.attributes.position;
      for (let i = 0; i < ps.count; i++) ps.setZ(i, ps.getZ(i) + ps.getX(i) * ps.getX(i) * 0.25);
      gg.computeVertexNormals();
      return K.paint(gg, K.grad(0x5e4a38, 0xcdbb9c, 0.05, 0.6, 0.18));
    });
    K.add(g2, pg, antlerM, 0.02, 0.02, 0, 0.5, 0, 0.25);
    // 燈籠：鐵框 + 炭火心（掛喺掌下面）
    [[0.55, 0.12], [0.72, 0.3], [0.38, 0.2]].forEach(([u, v], i) => {
      const L = K.grp(g2, u + 0.02, v * 0.5 - 0.06, v * 0.25 - 0.04);
      L.scale.setScalar(1.7);
      K.add(L, geo('lantChain', () => new THREE.CylinderGeometry(0.003, 0.003, 0.06, 4)), K.metalMat(IRON), 0, 0.03, 0);
      K.add(L, geo('lantCage', () => new THREE.CylinderGeometry(0.022, 0.026, 0.05, 6, 1, true)), K.metalMat(IRON, 0.4, 0.8, { wireframe: false, side: THREE.DoubleSide }), 0, -0.025, 0);
      K.add(L, geo('lantCap', () => new THREE.ConeGeometry(0.03, 0.022, 6)), K.metalMat(IRON), 0, 0.006, 0);
      const gm = K.ownGlowB(i % 2 ? 0xffc04a : EMBER, 2.4);
      lantGlows.push(gm);
      K.add(L, geo('lantFire', () => K.crystalGeo(0.018, 0.045, { sides: 6 })), gm, 0, -0.048, 0);
      lanterns.push(L);
    });
    return a;
  });
  // 百家被戰衣（蓋住背）：球殼一截 + 鐵邊 + 鉚釘 + 流蘇
  const cap = K.grp(body, 0, 0.03, 0.05);
  const qm = new THREE.MeshStandardMaterial({ map: quiltTex(), roughness: 0.92, side: THREE.DoubleSide });
  K.add(cap, geo('quiltShell', () => new THREE.SphereGeometry(1, 28, 10, 0, PI * 2, 0, PI * 0.34)), qm).scale.set(0.31, 0.38, 0.57);
  const rimR = Math.sin(PI * 0.34), rimY = Math.cos(PI * 0.34);
  K.add(cap, geo('quiltRim', () => new THREE.TorusGeometry(1, 0.035, 5, 32)), K.metalMat(IRON, 0.4), 0, rimY * 0.37, 0, PI / 2, 0, 0).scale.set(0.3 * rimR * 1.02, 0.56 * rimR * 1.02, 0.4);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    K.add(cap, geo('quiltStud', () => new THREE.SphereGeometry(0.012, 5, 4)), K.metalMat(0xa8acb4, 0.3), Math.cos(a) * 0.3 * rimR * 1.04, rimY * 0.37, Math.sin(a) * 0.56 * rimR * 1.04);
    K.add(cap, geo('quiltTassel', () => new THREE.ConeGeometry(0.012, 0.06, 5).rotateX(PI)), knitMat(KNIT_RED, 1, 1), Math.cos(a) * 0.3 * rimR * 1.04, rimY * 0.37 - 0.04, Math.sin(a) * 0.56 * rimR * 1.04);
  }
  // 頸毛鬃（深色粗毛）
  K.add(neck, K.paint(K.tubeR([[0, 0.12, 0.04], [0, 0.2, -0.12], [0, 0.22, -0.26]], (u) => 0.05 * (1 - u * 0.5), { seg: 8, radial: 7, sx: 0.5 }), K.solid(0x1d140f, 0.2)), p.furM);
  // 短尾
  K.add(p.body, K.sculpt(K.ell(0.05, 0.07, 0.05, 0, 0.12, 0.68), { seg: [10, 6], col: K.furCol({ base: BACK }) }), p.furM);
  const fx = K.piv(p.g);
  const sparks = [-1, 1].map((s) => K.burst(antlers[s < 0 ? 0 : 1], 18, { color: 0xffb347, size: 0.06, reach: 0.9, dir: [s * 0.3, 1, 0], spread: 0.6, rate: 1.1, x: s * 0.4, y: 0.25 }));
  const ring = K.shock(fx, 0xffa040, { r: 2.6 });
  const halo = K.haloDisc(fx, 1.4, 0xff9a3c, 0);
  p.anims.push((t) => {
    lantGlows.forEach((m, i) => (m.emissiveIntensity = 1.8 + Math.sin(t * 2 + i * 1.3) * 0.5));
    lanterns.forEach((L, i) => (L.rotation.z = Math.sin(t * 1.6 + i) * 0.12));
    bellGlow.emissiveIntensity = 1.6 + Math.sin(t * 2.2) * 0.4;
    sparks.forEach((s) => s.update(t, 0));
    ring.set(0);
    halo.material.opacity = 0;
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const k = K.bumpK(pr, 0.05, 0.95);
    neck.rotation.x += -k * 0.35 + Math.sin(pr * PI * 6) * 0.12 * k;
    head.rotation.z += Math.sin(pr * PI * 4) * 0.15 * k;
    p.root.position.y += K.bumpK(pr, 0.3, 0.6) * 0.06;
    lantGlows.forEach((m, i) => {
      const ph = (pr * 3 - i / lantGlows.length) % 1;
      m.emissiveIntensity = 1.8 + k * (ph > 0 && ph < 0.35 ? 6 : 1.5);
    });
    lanterns.forEach((L, i) => (L.rotation.z += Math.sin(t * 9 + i) * 0.3 * k));
    sparks.forEach((s) => s.update(t, k));
    ring.set((pr * 1.6) % 1, k);
    halo.material.opacity = k * 0.5;
  };
  return done(p.g, { move: 'walk', fidgets: ['look', 'sniff', 'scratch'], dur: 3.4 });
}

// ======================================================================
// 🦊 Fireside Fox（Mythic）：炭灰色狐狸，毛底透出炭火紅、大黑背耳、金色發光眼；
//   尾巴後半段變成真火（三層火舌 + 火星）；冷織鐵扣頸巾
//   簽名「Ember Tail」：尾巴企直、火變大三倍，火星螺旋圍住佢轉 + 地上火圈
// ======================================================================
function firesideFox() {
  const FUR = 0x8c2e12, BACK = 0x3a1a10, BELLY = 0xe9e2d6;
  const col = K.furCol({ base: FUR, back: BACK, belly: BELLY, frost: 0xffd2a0, frostK: 0.18, mottle: 0.16,
    stripe: (p, q, c) => c.lerp(new THREE.Color(0x24120c), K.clamp01((p.z - 0.4) * 1.2)) });
  const legCol = (q, c) => c.set(FUR).lerp(new THREE.Color(0x120a08), K.clamp01((0.26 - q.y) * 5)).multiplyScalar(0.9 + 0.2 * K.noise3(q.x * 20, q.y * 20, q.z * 20));
  const p = K.quadBeast({
    H: 0.34, len: 0.6, col, fur: 0.018, furFreq: 9,
    prof: [[0, 0.09, 0.11, 0], [0.22, 0.11, 0.13, 0.01], [0.6, 0.085, 0.1, 0], [0.88, 0.1, 0.11, 0.01], [1, 0.07, 0.08, 0.01]],
    legR: [0.04, 0.028, 0.024], legRB: [0.055, 0.032, 0.024], paw: [0.06, 0.035, 0.08], legCol, thighBulk: true, claws: true,
    hipX: 0.06, hipXB: 0.065,
    neck: { up: 0.13, fwd: 0.09, r0: 0.08, r1: 0.06, y: 0.35, back: 0.07 },
    skull: { w: 0.17, h: 0.14, d: 0.2, snout: 0.13, snoutW: 0.3, snoutH: 0.32, snoutY: -0.35, brow: 0.03, cheek: 0.35, flat: 0.25 },
    headCol: (p2, q, c) => {
      c.set(FUR).lerp(new THREE.Color(0xf2ece2), K.clamp01(-p2.y * 2.2 - 0.1 + (Math.abs(p2.x) > 0.5 ? 0.4 : 0)));
      c.lerp(new THREE.Color(0x2a120a), K.clamp01((q.z < -0.16 ? 1 : 0) * (p2.y + 0.2) * 3));
      return c.multiplyScalar(0.9 + 0.2 * K.noise3(q.x * 25, q.y * 25, q.z * 25));
    },
    walk: 9, stride: 0.55,
  });
  const { head, neck, root } = p;
  const hz = (x, y) => p.headZ(x, y);
  const nz = hz(0, -0.035);
  K.add(head, geo('foxNose', () => new THREE.SphereGeometry(0.014, 8, 6)), K.smoothMat(0x0c0807, 0.2), 0, -0.03, nz + 0.002);
  const ez = hz(0.042, 0.012);
  p.eyes = K.fierceEyes(head, 0.042, 0.012, ez - 0.002, 0.026, 0.01, 0xffc23a, { tilt: 0.42, yaw: 0.55 });
  // 大耳（黑背、內耳發光炭火）
  const earGlow = K.ownGlowB(0xff5a1a, 1.2);
  const ears = [-1, 1].map((s) => {
    const e = K.piv(head, s * 0.05, 0.05, 0.04);
    e.rotation.set(-0.15, 0, -s * 0.28);
    K.add(e, geo('foxEar', () => K.plate([[-0.04, 0], [0.04, 0], [0.004, 0.12]], 0.018, { bevel: 0.005 })), K.flatMat(0x1a0d08, 0.9));
    K.add(e, geo('foxEarIn', () => K.plate([[-0.026, 0.01], [0.026, 0.01], [0.003, 0.09]], 0.008, { bevel: 0 })), earGlow, 0, 0, -0.011);
    return e;
  });
  // 臉上炭火紋（發光細線）
  const vein = K.ownGlowB(0xff6a20, 1.6);
  for (const s of [-1, 1]) K.add(head, geo('foxVein', () => K.plate([[0, 0], [0.01, 0.004], [0.05, 0.03], [0.045, 0.034]], 0.004, { bevel: 0 })), vein, s * 0.06, 0.03, hz(0.06, 0.03) + 0.006, 0, s * 0.5, 0).scale.x = s;
  const gem = knitCollar(neck, 0.075, 0.03, -0.02, { tilt: 0.7, studs: 7, thick: 0.024 });
  // 大尾：前半毛（深色）、後半火
  const tailSegs = K.tailChain(root, 4, 0, p.by + 0.06, 0.27, (s, i) => {
    s.userData.rx = 0.55 - i * 0.22;
    if (i < 2) K.add(s, K.sculpt(K.chainFn(K.ell(0.06 + i * 0.02, 0.06 + i * 0.02, 0.1, 0, 0, 0.08), K.furry(0.03, 8)), { seg: [14, 9], col: (q, qq, c) => c.set(0x2a120a).lerp(new THREE.Color(0xff5a14), K.clamp01((q.z + 0.3) * 0.6 + i * 0.35)).multiplyScalar(0.8 + 0.3 * K.noise3(qq.x * 30, qq.y * 30, qq.z * 30)) }), p.furM);
    return [0, 0, 0.14];
  });
  p.tail = tailSegs;
  const tailFire = K.flame(tailSegs[2], { h: 0.3, r: 0.09, x: 0, y: 0, z: 0.02, colors: [0xb02000, 0xff5a00, 0xffa030] });
  tailFire.g.rotation.x = PI / 2 + 0.4;
  const tailFire2 = K.flame(tailSegs[3], { h: 0.24, r: 0.06, colors: [0xd03000, 0xff7a00, 0xffc060] });
  tailFire2.g.rotation.x = PI / 2 + 0.6;
  const embers = K.burst(tailSegs[3], 18, { color: 0xffa040, size: 0.04, reach: 0.5, dir: [0, 1, 0.3], spread: 0.6, rate: 0.9 });
  const fx = K.piv(p.g);
  const spiral = K.orbit(fx, 40, { color: 0xff8a2a, size: 0.05, r: 0.5, h: 0.9, speed: 5, rise: 0.6 });
  const ring = K.shock(fx, 0xff6a20, { r: 1.3 });
  p.anims.push((t) => {
    ears.forEach((e, i) => (e.rotation.x = -0.15 + Math.max(0, Math.sin(t * 1.3 + i * 2) - 0.9) * 3));
    const f = 1 + Math.sin(t * 4) * 0.1;
    tailFire.update(t, f);
    tailFire2.update(t * 1.2, f);
    embers.update(t, 0.8);
    vein.emissiveIntensity = earGlow.emissiveIntensity = 1.3 + Math.sin(t * 2.5) * 0.4;
    gem.material.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5;
    spiral.update(t, 0);
    ring.set(0);
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const k = K.bumpK(pr, 0.05, 0.95);
    tailSegs.forEach((s, i) => (s.rotation.x = (s.userData.rx ?? 0) * (1 - k) + k * (i === 0 ? 1.2 : 0.15)));
    tailSegs.forEach((s, i) => (s.rotation.y = Math.sin(t * 6 - i) * 0.1 * k));
    tailFire.update(t, 1 + k * 2.2);
    tailFire2.update(t * 1.2, 1 + k * 2.5);
    embers.update(t, 1);
    spiral.update(t, k, 0.7 + pr * 0.6);
    ring.set((pr * 1.8) % 1, k);
    neck.rotation.x -= k * 0.3;
    vein.emissiveIntensity = earGlow.emissiveIntensity = 1.4 + k * 3;
    p.shut = 0;
  };
  return done(p.g, { move: 'walk', dur: 3.4 });
}

// ======================================================================
// 🦅 Hearthfire Griffin（Eternal）：炭火心獅鷲 —— 前面鷹（白銅羽頭、金鈎嘴、火眼、利爪），後面厚毛雪獅；
//   巨翼：冷織 + 鐵邊嘅覆羽甲、外圈主羽由銅色燒到發光橙紅；心口鐵籠入面一粒炭火心不停跳；尾尖係火
//   簽名「Knitted Wings」：企起身、雙翼全開向上，火焰旋風 + 翼尖噴火星 + 心火爆光 + 地上火圈
// ======================================================================
const FEATHER = [[0, 0], [0.18, 0.06], [0.75, 0.05], [1, 0], [0.75, -0.05], [0.18, -0.06]];
function featherWing(parent, side, x, y, z, S, mats) {
  // 打橫：+x = 向外（右翼；左翼鏡像），羽毛向後（+z）
  const sh = K.piv(parent, x, y, z);
  const inner = K.grp(sh);
  inner.scale.x = side;
  const arm = K.piv(inner, 0, 0, 0);
  const elbow = K.piv(arm, 0.42 * S, 0, 0.02 * S);
  const wrist = K.piv(elbow, 0.42 * S, 0, -0.03 * S);
  const fg = geo('featherG', () => K.plate(FEATHER, 0.012, { bevel: 0.004, smooth: true }));
  const put = (p, m, x0, z0, len, ang, yy = 0, wide = 2.6) => K.add(p, fg, m, x0, yy, z0, -PI / 2, 0, -ang).scale.set(len, len * wide, 1);
  // 骨（覆羽包住）
  K.add(arm, K.tubeR([[0, 0, 0], [0.42 * S, 0, 0.02 * S]], (u) => (0.06 - u * 0.02) * S, { seg: 4, radial: 8, sy: 0.6 }), mats.covert);
  K.add(elbow, K.tubeR([[0, 0, 0], [0.42 * S, 0, -0.03 * S]], (u) => (0.045 - u * 0.02) * S, { seg: 4, radial: 8, sy: 0.6 }), mats.covert);
  K.add(arm, geo(`wRim${S}`, () => new THREE.BoxGeometry(0.44 * S, 0.012 * S, 0.02 * S)), K.metalMat(IRON, 0.4), 0.21 * S, 0.02 * S, -0.04 * S);
  K.add(elbow, geo(`wRim2${S}`, () => new THREE.BoxGeometry(0.42 * S, 0.012 * S, 0.02 * S)), K.metalMat(IRON, 0.4), 0.21 * S, 0.02 * S, -0.04 * S);
  // 次級飛羽（elbow + arm）
  for (let i = 0; i < 6; i++) put(arm, mats.inner, (0.05 + i * 0.07) * S, 0.03 * S, (0.32 + i * 0.01) * S, PI / 2 + 0.05 * i, -0.005 * i);
  for (let i = 0; i < 6; i++) put(elbow, i < 3 ? mats.inner : mats.mid, (0.03 + i * 0.07) * S, 0.02 * S, (0.36 + i * 0.015) * S, PI / 2 + 0.08 + 0.04 * i, -0.005 * i);
  // 覆羽甲（冷織）
  // 覆羽甲：一大塊冷織板（後緣波浪）+ 一排銅鱗羽
  const panel = geo(`wPanel${S}`, () => {
    const pts = [[0, 0.04]];
    for (let i = 0; i <= 6; i++) pts.push([i * 0.07, -0.14 - (i % 2) * 0.03]);
    pts.push([0.42, 0.04]);
    return K.plate(pts.map(([a, b]) => [a * S, b * S]), 0.02 * S, { bevel: 0.006 * S });
  });
  K.add(arm, panel, mats.knit, 0, 0.018 * S, -0.02 * S, -PI / 2, 0, 0);
  K.add(elbow, panel, mats.knit, 0, 0.018 * S, -0.02 * S, -PI / 2, 0, 0).scale.set(1, 0.85, 1);
  for (let i = 0; i < 6; i++) put(elbow, mats.covert, (0.03 + i * 0.07) * S, 0.12 * S, 0.12 * S, PI / 2 + 0.1, 0.022 * S, 3);
  // 初級飛羽（wrist，扇形，外圈發光）
  for (let i = 0; i < 7; i++) put(wrist, i > 3 ? mats.hot : mats.mid, 0.02 * S + i * 0.012 * S, 0, (0.44 + i * 0.035) * S, PI / 2 - 0.05 - i * 0.12, -0.004 * i);
  return {
    sh,
    tip: wrist,
    set(spread, flap = 0) {
      // spread 0 = 收埋喺背後；1 = 全開
      const f = 1 - spread;
      arm.rotation.set(0, -f * 1.5, flap + f * 0.35);
      elbow.rotation.set(0, f * 0.3, -flap * 0.3 - f * 0.2);
      wrist.rotation.set(0, -f * 0.1, -flap * 0.4 - f * 0.1);
    },
  };
}
function hearthfireGriffin() {
  const FUR = 0xc9a26e, BACK = 0x8c6a42, BELLY = 0xf1e6d2;
  const col = K.furCol({ base: FUR, back: BACK, belly: BELLY, frostK: 0.4, mottle: 0.16 });
  const p = K.quadBeast({
    H: 0.62, len: 1.05, col, fur: 0.025, furFreq: 8,
    prof: [[0, 0.2, 0.24, 0.03], [0.22, 0.24, 0.28, 0.05], [0.58, 0.18, 0.2, 0], [0.86, 0.21, 0.23, 0.02], [1, 0.15, 0.17, 0.02]],
    legR: [0.06, 0.04, 0.035], legRB: [0.09, 0.05, 0.04], paw: [0.1, 0.05, 0.12], pawB: [0.12, 0.06, 0.13], claws: true, clawMat: K.metalMat(0xd8a840, 0.3),
    legCol: (q, c) => c.set(q.y > 0.3 ? 0xf2ece0 : 0xe0b040).multiplyScalar(0.9 + 0.2 * K.noise3(q.x * 30, q.y * 30, q.z * 30)), thighBulk: true,
    hipX: 0.13, hipXB: 0.14,
    neck: { up: 0.3, fwd: 0.14, r0: 0.17, r1: 0.12, y: 0.3, back: 0.12 },
    skull: { w: 0.22, h: 0.22, d: 0.26, snout: 0.02, brow: 0.05, cheek: 0.1, flat: 0.2 },
    headCol: (p2, q, c) => c.set(0xf4efe6).lerp(new THREE.Color(0x9a6a3a), K.clamp01(p2.z * 0.8 + 0.2)).multiplyScalar(0.92 + 0.16 * K.noise3(q.x * 30, q.y * 30, q.z * 30)),
    neckCol: (q, c) => c.set(0xf4efe6).lerp(new THREE.Color(0xb88550), K.clamp01(-q.y * 2 + 0.3)),
    walk: 6.5, stride: 0.45,
  });
  const { head, neck, root, body } = p;
  // 前腳改做鷹爪（黃色鱗 + 金爪）—— 用 legCol 已經染咗；後腳獅爪
  // 鈎嘴（金屬金）
  const beakM = K.metalMat(0xe0a83a, 0.3, 0.6);
  const bz = p.headZ(0, -0.01);
  K.add(head, K.horn([[0, 0.03, bz + 0.05], [0, 0.01, bz - 0.08], [0, -0.06, bz - 0.17], [0, -0.15, bz - 0.15]], 0.08, { sx: 0.7, seg: 14, radial: 10 }), beakM);
  K.add(head, K.horn([[0, -0.06, bz + 0.03], [0, -0.08, bz - 0.09]], 0.045, { sx: 0.7 }), beakM);
  // 眉骨（尖，鐵色）+ 火眼
  const ez = p.headZ(0.065, 0.03);
  p.eyes = K.fierceEyes(head, 0.068, 0.03, ez, 0.04, 0.014, 0xff7a1a, { tilt: 0.38, yaw: 0.6, core: 0xffe0a0 });
  for (const s of [-1, 1]) K.add(head, geo('grifBrow', () => K.plate([[-0.05, 0], [0.05, 0.02], [0.06, 0.04], [-0.04, 0.025]], 0.03, { bevel: 0.008 })), K.flatMat(0xe9e0cf, 0.8), s * 0.065, 0.065, ez + 0.01, 0.3, s * 0.4, -s * 0.35);
  // 頭後羽冠（向後尖羽）
  const crestM = K.vmat(0.7, 0, true);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.32;
    K.add(head, K.paint(K.horn([[0, 0, 0], [0, 0.04, 0.1], [0, 0.03, 0.22 + (3 - Math.abs(i - 3)) * 0.03]], 0.035, { sx: 0.4 }), K.grad(0xf4efe6, 0xff6a1a, 0.0, 0.06, 0.05)), crestM, Math.sin(a) * 0.09, 0.07 - Math.abs(a) * 0.05, 0.06, 0, a * 0.5, 0);
  }
  // 頸羽領（一圈尖羽片）
  const ruffM = K.vmat(0.75, 0, true);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    K.add(neck, K.paint(K.horn([[0, 0, 0], [0, -0.06, 0.03], [0, -0.14, 0.05]], 0.045, { sx: 0.35 }), K.grad(0xb88550, 0xf4efe6, -0.12, 0.0)), ruffM, Math.sin(a) * 0.14, 0.18, Math.cos(a) * 0.1 - 0.06, 0.3 * Math.cos(a), a, 0);
  }
  // 炭火心：鐵籠 + 發光水晶
  const heartM = K.ownGlowB(0xff6a10, 3);
  const heart = K.piv(body, 0, -0.02, -0.5);
  K.add(heart, K.crystalGeo(0.06, 0.16, { sides: 7 }), heartM, 0, -0.08, 0);
  for (let i = 0; i < 5; i++) K.add(heart, geo('cageBar', () => new THREE.TorusGeometry(0.085, 0.008, 4, 12, PI)), K.metalMat(IRON, 0.4), 0, 0, 0, 0, (i / 5) * PI, PI / 2);
  K.add(heart, geo('cageRing', () => new THREE.TorusGeometry(0.088, 0.012, 5, 16)), K.metalMat(0x8a8e96, 0.3), 0, 0, 0, PI / 2, 0, 0);
  // 翼
  const mats = {
    covert: K.flatMat(0x8a5a30, 0.7),
    inner: K.flatMat(0xb07a42, 0.6),
    mid: K.ownGlowB(0xff7a1a, 0.6, { flatShading: true, color: 0xc4561a }),
    hot: K.ownGlowB(0xff5a10, 1.8, { flatShading: true }),
    knit: knitMat(KNIT_RED, 5, 5),
  };
  const wings = [-1, 1].map((s) => featherWing(body, s, s * 0.17, 0.18, -0.25, 1.05, mats));
  // 獅尾 + 火尾尖
  const tail = K.tailChain(root, 4, 0, p.by + 0.12, 0.52, (s, i) => {
    s.userData.rx = 0.9 - i * 0.35;
    K.add(s, K.paint(K.tubeR([[0, 0, 0], [0, 0, 0.16]], (u) => 0.035 - i * 0.005 - u * 0.004, { seg: 3, radial: 7 }), K.solid(FUR)), p.furM);
    return [0, 0, 0.16];
  });
  p.tail = tail;
  const tailFire = K.flame(tail[3], { h: 0.26, r: 0.07, z: 0.14 });
  tailFire.g.rotation.x = PI / 2;
  const fx = K.piv(p.g);
  const embers = K.orbit(fx, 30, { color: 0xffa040, size: 0.05, r: 0.8, h: 1.4, speed: 0.8, rise: 0.35 });
  const storm = K.orbit(fx, 60, { color: 0xff6a1a, size: 0.08, r: 1.6, h: 2.2, speed: 5, rise: 0.8 });
  const tipFire = wings.map((w) => K.burst(w.tip, 20, { color: 0xffb040, size: 0.07, reach: 0.8, dir: [1, 0.4, 0.4], spread: 0.6, rate: 1.4, x: 0.5 }));
  const ring = K.shock(fx, 0xff7a20, { r: 3 });
  const halo = K.haloDisc(fx, 1.2, 0xff7a20, 0.35);
  p.anims.push((t, moving) => {
    const fl = Math.sin(t * 1.4) * 0.05;
    wings.forEach((w) => w.set(0.05 + Math.max(0, Math.sin(t * 0.5) - 0.8) * 0.8, fl));
    heartM.emissiveIntensity = 2.5 + Math.pow(Math.max(0, Math.sin(t * 3.2)), 8) * 3;
    heart.scale.setScalar(1 + Math.pow(Math.max(0, Math.sin(t * 3.2)), 8) * 0.12);
    mats.hot.emissiveIntensity = 1.6 + Math.sin(t * 2.6) * 0.4;
    tailFire.update(t, 1);
    embers.update(t, 0.9);
    storm.update(t, 0);
    tipFire.forEach((b) => b.update(t, 0));
    ring.set(0);
    halo.material.opacity = 0.3 + Math.sin(t * 3.2) * 0.08;
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const k = K.bumpK(pr, 0.03, 0.97);
    const rear = K.rampK(pr, 0.05, 0.3) * (1 - K.rampK(pr, 0.8, 0.97));
    // 企起：繞後腳轉
    K.pitchAbout(root, p.len * 0.32, 0, rear * 0.55);
    p.legs.forEach((l, i) => {
      if (i < 2) { l.hip.rotation.x += -rear * 1.0 + Math.sin(t * 8 + i * PI) * 0.4 * rear; l.knee.rotation.x += rear * 1.2; }
      else { l.hip.rotation.x += -rear * 0.5; l.knee.rotation.x += rear * 0.3; }
    });
    neck.rotation.x += -rear * 0.5;
    head.rotation.x += rear * 0.3;
    wings.forEach((w) => w.set(Math.min(1, k * 1.6), 0.85 * k + Math.sin(t * 7) * 0.2 * k));
    heartM.emissiveIntensity = 3 + k * 6;
    mats.hot.emissiveIntensity = 2 + k * 3;
    tailFire.update(t, 1 + k * 1.5);
    storm.update(t, k, 0.6 + pr * 0.6);
    tipFire.forEach((b) => b.update(t, k));
    ring.set((pr * 1.5) % 1, k);
    halo.material.opacity = 0.35 + k * 0.5;
    halo.scale.setScalar(1.2 + k * 1.2);
  };
  return done(p.g, { move: 'walk', fidgets: ['look', 'sniff'], dur: 3.6 });
}

export const HAMLET_MODELS = {
  'Mitten Kitten': mittenKitten,
  'Scarf Hedgehog': scarfHedgehog,
  'Snowshoe Lynx': snowshoeLynx,
  'Quilted Moose': quiltedMoose,
  'Fireside Fox': firesideFox,
  'Hearthfire Griffin': hearthfireGriffin,
};
