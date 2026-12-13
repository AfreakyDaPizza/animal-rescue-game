// 🎰 Santa RNG Machine 嘅 20 隻聖誕動物（Issue #33；Issue #38 重做：小朋友話「so normal and ugly」）
//   以前：用 animals20.js 嘅普通身形 + 一頂帽 → 而家每隻都係自己砌、一睇就知係邊隻：
//   Common 可愛（大頭 chibi）→ Rare/Epic 多啲細節 → Legendary/Mythic/Eternal 有發光、粒子、特效
//   🐶 Jingle Pup：垂耳狗仔、眼罩斑、紅頸圈 + 會搖嘅金鈴、細聖誕帽
//   🐱 Cocoa Kitten：可可色虎斑貓、頭頂忌廉 + 棉花糖 + 拐杖糖、綠紅冷頸巾
//   🐹 Frosty Hamster：圓碌碌白倉鼠、藍色毛毛耳罩、雙手捧住雪球
//   🐷 Peppermint Piglet：粉紅豬、兩邊有薄荷糖斑、拐杖糖捲尾、聖誕帽
//   🦔 Holly Hedgehog：霜尖刺、頭頂冬青 + 發光紅莓、背脊一條彩燈
//   🐰 Mitten Bunny：白兔、四隻紅冷手套腳（有手套繩）、冷帽 + 頸巾，會跳
//   🦊 Ribbon Fox：成隻包到禮物咁：金邊紅絲帶 + 背脊大蝴蝶結 + 禮物牌，大鬆毛尾
//   🦉 Snowglobe Owl：雪鴞坐喺真水晶球入面（雪花會飄落、有松樹），紅絨金邊底座
//   🦦 Elf Otter：企起身嘅精靈水獺：綠精靈衫鋸齒邊、皮帶、尖頭鞋、精靈帽，手捧禮物
//   🐐 Gingerbread Goat：薑餅羊：糖霜線、糖霜滴、軟糖鈕、拐杖糖捲角、糖霜鬚
//   🦚 Tinsel Peacock：孔雀尾扇開，每條羽毛有聖誕波波 + 金銀閃條，冠頂有細星
//   🦭 Stocking Seal：海豹由大聖誕襪探個頭出嚟，襪有雪花圖案、拐杖糖同禮物
//   🦌 Aurora Reindeer：冰白馴鹿，北極光鹿角（綠→藍→紫發光）+ 身後飄住一條極光帶
//   🦄 Candy Cane Narwhal：拐杖糖螺旋長角、薄荷糖尾鰭，身邊有薄荷糖圍住轉
//   🐻 Nutcracker Bear：胡桃夾子士兵熊：紅制服、金肩章、高帽 + 羽毛，下巴會「咔咔」開合
//   🦢 Starlight Swan：S 形長頸天鵝，金光翼尖、星星皇冠，星光粉慢慢跌
//   🫎 Mistletoe Moose：巨型板角掛滿彩燈 + 會搖嘅槲寄生（發光白莓），頸掛花環
//   🐆 Sleigh Bell Leopard：雪豹，金心斑紋、紅絨鈴鐺馬具、尾尖大金鈴，金粉 + 雪花
//   🔥 North Star Phoenix：火焰星翼鳳凰，尾巴拖住星星，頭頂北極星會轉，火星向上飄
//   🦣 Grand Yule Mammoth：長毛象背住一棵裝飾好嘅聖誕樹（金星、波波、彩燈）+ 一堆禮物，身上掛彩燈
// 全部面向 -z。回傳 Group：userData.animate(t, moving)、userData.height、userData.move（同以前一樣：walk／fly／swim）
// 發光全部用 emissive（冇 PointLight）；唔郁嘅細件用 bake() 焊埋（少啲 draw call，手機唔卡）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, ball, material, cuteEyes, slab } from './modelKit.js';
import { liveEyes, blink, sig, sp, bump, jumpK, smooth } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作

const PI = Math.PI;
const RED = 0xd32f2f;
const RED_D = 0xa31919;
const WHITE = 0xfafafa;
const GOLD = 0xffc93c;
const GREEN = 0x2e7d32;
const GREEN_D = 0x1b5e20;
const BLUSH = 0xff8fa3;
const NOSE = 0x2a1a14;

// ---------- 物料 ----------
const glowMat = (c, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...extra });
const metal = (c, extra = {}) => material(c, { metalness: 0.7, roughness: 0.28, ...extra });
const glossy = (c) => material(c, { roughness: 0.15 });
const fluffy = (c) => material(c, { roughness: 0.95 });
const asMat = (m) => (m?.isMaterial ? m : material(m));

// ---------- 形狀（共用 geometry）----------
const geoCache = new Map();
const geo = (key, make) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};
function mesh(parent, geometry, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geometry, asMat(m));
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
const mbox = (p, w, h, d, m, x, y, z, round = 0.25) => {
  const o = box(p, w, h, d, 0xffffff, x, y, z, round);
  o.material = asMat(m);
  return o;
};
// 細波波（燈膽、莓、斑點）用少啲面嘅球，手機輕啲
const lowBall = new THREE.SphereGeometry(1, 10, 7);
const bl = (p, sx, sy, sz, m, x = 0, y = 0, z = 0) => {
  const o = ball(p, sx, sy, sz, 0, x, y, z, asMat(m));
  if (Math.max(sx, sy, sz) < 0.1) o.geometry = lowBall;
  return o;
};
const cone = (p, r, h, m, x, y, z, seg = 12) => mesh(p, geo(`co${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m, x, y, z);
const cyl = (p, rt, rb, h, m, x, y, z, seg = 16) => mesh(p, geo(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);
const torus = (p, r, t, m, x, y, z, arc = PI * 2) => mesh(p, geo(`to${r}|${t}|${arc}`, () => (r < 0.12 ? new THREE.TorusGeometry(r, t, 6, 14, arc) : new THREE.TorusGeometry(r, t, 8, 24, arc))), m, x, y, z);
const V = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
// 沿住曲線嘅管（糖霜線、電線、鹿角）
function tube(p, pts, r, m, { seg = 24, radial = 6, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V), closed);
  const o = mesh(p, new THREE.TubeGeometry(curve, seg, r, radial, closed), m);
  o.userData.curve = curve;
  return o;
}
// 由粗變幼嘅管（象牙、角、尾）
function taper(p, pts, r0, r1, m, seg = 20, radial = 10) {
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
  const o = mesh(p, g, m);
  o.userData.curve = curve;
  return o;
}
// 車床形（沿 z 軸）：rf(u) = 半徑，u 由 zA（0）去 zB（1）
function lathe(p, n, zA, zB, rf, m, x = 0, y = 0, z = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(Math.max(0.002, rf(i / n)), zA + ((zB - zA) * i) / n));
  const o = mesh(p, new THREE.LatheGeometry(pts, 22), m, x, y, z);
  o.rotation.x = PI / 2;
  return o;
}
// 會郁嘅轉軸（bake 唔會將佢焊落上一層）
function ap(parent, x = 0, y = 0, z = 0) {
  const p = pivot(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
// 將一個 group 入面唔郁嘅 mesh 按物料焊做一件（唔會跨過 ap() 轉軸；userData.keep 嘅唔焊）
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
// 寵物每一個 ap 轉軸都焊一次
function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}

// ---------- 紋理 ----------
function canvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const texCache = new Map();
// 斜間條（拐杖糖）：貼落管／錐會變螺旋
function stripeTex(col = '#e0262b', bg = '#fffaf5') {
  const key = `st${col}${bg}`;
  if (!texCache.has(key)) {
    const t = canvas(64, (x) => {
      x.fillStyle = bg;
      x.fillRect(0, 0, 64, 64);
      x.fillStyle = col;
      for (let k = -64; k < 128; k += 32) {
        x.beginPath();
        x.moveTo(k, 0);
        x.lineTo(k + 13, 0);
        x.lineTo(k + 77, 64);
        x.lineTo(k + 64, 64);
        x.closePath();
        x.fill();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texCache.set(key, t);
  }
  return texCache.get(key);
}
const candyMats = new Map();
function candyMat(ru, rv, { col, glow = 0 } = {}) {
  const key = `${ru}|${rv}|${col}|${glow}`;
  if (!candyMats.has(key)) {
    const t = stripeTex(col).clone();
    t.needsUpdate = true;
    t.repeat.set(ru, rv);
    candyMats.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.22, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? t : null, emissiveIntensity: glow }));
  }
  return candyMats.get(key);
}
// 薄荷糖（紅白漩渦）
let _pepMat;
function pepperMat() {
  if (!_pepMat) {
    const t = canvas(128, (x) => {
      x.fillStyle = '#fffafa';
      x.fillRect(0, 0, 128, 128);
      x.translate(64, 64);
      x.fillStyle = '#e0262b';
      for (let i = 0; i < 8; i += 2) {
        const a0 = (i * PI) / 4;
        const a1 = a0 + PI / 4;
        x.beginPath();
        x.moveTo(0, 0);
        x.quadraticCurveTo(Math.cos(a0 - 0.7) * 34, Math.sin(a0 - 0.7) * 34, Math.cos(a0) * 60, Math.sin(a0) * 60);
        x.arc(0, 0, 60, a0, a1);
        x.quadraticCurveTo(Math.cos(a1 - 0.7) * 34, Math.sin(a1 - 0.7) * 34, 0, 0);
        x.fill();
      }
      x.beginPath();
      x.arc(0, 0, 8, 0, PI * 2);
      x.fillStyle = '#fffafa';
      x.fill();
    });
    _pepMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.18 });
  }
  return _pepMat;
}
function peppermint(parent, r, h, x, y, z) {
  const p = pivot(parent, x, y, z);
  mesh(p, geo(`pmS${r}|${h}`, () => new THREE.CylinderGeometry(r, r, h, 24, 1, true)), glossy(0xfff1f1));
  for (const s of [-1, 1]) {
    const c = mesh(p, geo(`pmC${r}`, () => new THREE.CircleGeometry(r, 24)), pepperMat());
    c.rotation.x = -s * PI / 2;
    c.position.y = (s * h) / 2;
  }
  return p;
}
// 粒子用嘅圓點
let _dot;
function dotTex() {
  if (!_dot) {
    _dot = canvas(32, (x) => {
      const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.8)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 32, 32);
    });
  }
  return _dot;
}
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 粒子：mode 'rise'（向上飄）／'fall'（雪花跌落）；r = 圓柱半徑、h = 高度
function particles(parent, n, { color = 0xffffff, size = 0.1, r = 1, h = 1.5, y0 = 0, speed = 0.35, swirl = 0.8, mode = 'rise', z0 = 0 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: hash(i + 1) * PI * 2, k: hash(i + 7), s: 0.6 + hash(i + 3) * 0.8, rr: 0.25 + 0.75 * Math.sqrt(hash(i + 11)) }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      let k = (s.k + t * speed * s.s) % 1;
      if (mode === 'fall') k = 1 - k;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = z0 + Math.sin(a) * r * s.rr;
    }
    g.attributes.position.needsUpdate = true;
  };
  update(0);
  return update;
}
// 地上一圈柔和光環
let _ringTex;
function glowRing(parent, r, color, opacity = 0.5) {
  if (!_ringTex) {
    _ringTex = canvas(64, (x) => {
      const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
    });
  }
  const m = new THREE.Mesh(geo('ringPlane', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: _ringTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.scale.setScalar(r);
  m.position.y = 0.03;
  m.userData.keep = true;
  parent.add(m);
  return m;
}
// 玻璃邊光（水晶球、光環）
function rimMat(color, k = 1, power = 2.2) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: k } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 c; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${power.toFixed(2)}); gl_FragColor = vec4(c * f * k, f); }`,
  });
}

// ---------- 形狀（slab 外形）----------
const HOLLY = [[0, 0], [0.16, 0.13], [0.3, 0.09], [0.45, 0.21], [0.6, 0.12], [0.78, 0.22], [1, 0], [0.78, -0.22], [0.6, -0.12], [0.45, -0.21], [0.3, -0.09], [0.16, -0.13]];
const LEAF = [[0, 0], [0.3, 0.16], [0.7, 0.14], [1, 0], [0.7, -0.14], [0.3, -0.16]];
const star = (n = 5, inner = 0.45) => Array.from({ length: n * 2 }, (_, i) => {
  const a = PI / 2 + (i * PI) / n;
  const r = i % 2 ? inner : 1;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const STAR5 = star(5, 0.45);
const STAR4 = star(4, 0.28);
const FLAME = [[0, -0.07], [0.3, -0.15], [0.65, -0.13], [0.9, -0.05], [1.15, 0.07], [0.92, 0.05], [0.98, 0.16], [0.7, 0.16], [0.35, 0.13], [0, 0.07]];
const FEATHER = [[0, 0], [0.25, 0.09], [0.7, 0.13], [1, 0.06], [1.05, 0], [1, -0.06], [0.7, -0.13], [0.25, -0.09]];
function starMesh(parent, s, m, x, y, z, depth = 0.08) {
  const o = slab(parent, STAR5, depth, 0, { x, y, z, key: 'santaStar5', bevel: 0.03, smooth: false, extra: asMat(m) });
  o.scale.set(s, s, 1);
  return o;
}

// ---------- 聖誕配件 ----------
const BULBS = [0xff3b3b, 0x3dff7a, 0x3db8ff, 0xffd23d, 0xff5ef0];
const lightSet = (k = 1.6) => BULBS.map((c) => glowMat(c, k));
const twinkle = (mats, t, sp = 3, lo = 0.4, hi = 2) => mats.forEach((m, i) => (m.emissiveIntensity = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(t * sp + i * 2.1))));
// 一條彩燈：綠色電線 + 燈膽
function lightString(parent, pts, n, mats, { wire = GREEN_D, r = 0.05, closed = false, wireR = 0.012 } = {}) {
  const w = tube(parent, pts, wireR, wire, { seg: pts.length * 8, radial: 4, closed });
  const P = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    w.userData.curve.getPointAt(closed ? i / n : (i + 0.5) / n, P);
    bl(parent, r * 0.8, r * 1.2, r * 0.8, mats[i % mats.length], P.x, P.y - r * 0.7, P.z);
  }
}
function santaHat(parent, x, y, z, s = 1, { color = RED, trim = WHITE, tilt = 0.2, droop = 1, pom } = {}) {
  const h = pivot(parent, x, y, z);
  h.rotation.z = tilt;
  const t = torus(h, 0.25 * s, 0.085 * s, fluffy(trim), 0, 0, 0);
  t.rotation.x = PI / 2;
  cyl(h, 0.16 * s, 0.25 * s, 0.3 * s, color, 0, 0.16 * s, 0);
  const tip = ap(h, 0, 0.3 * s, 0);
  tip.rotation.z = -0.85 * droop;
  tip.rotation.x = 0.15;
  cone(tip, 0.16 * s, 0.44 * s, color, 0, 0.2 * s, 0);
  bl(tip, 0.1 * s, 0.1 * s, 0.1 * s, pom || fluffy(trim), 0, 0.43 * s, 0);
  return { h, tip };
}
// 鈴鐺（回傳轉軸，可以搖）
function bell(parent, s, x, y, z, m = metal(GOLD)) {
  const p = ap(parent, x, y, z);
  torus(p, s * 0.25, s * 0.08, m, 0, 0, 0).rotation.y = PI / 2;
  bl(p, s, s * 0.92, s, m, 0, -s * 1.05, 0);
  mbox(p, s * 1.5, s * 0.14, s * 0.22, 0x3a2510, 0, -s * 1.35, 0, 0.4);
  bl(p, s * 0.2, s * 0.2, s * 0.2, 0x3a2510, 0, -s * 1.85, 0);
  return p;
}
// 蝴蝶結（面向 -z）
function bow(parent, s, m, x, y, z) {
  const p = pivot(parent, x, y, z);
  for (const k of [-1, 1]) {
    const loop = bl(p, 0.14 * s, 0.085 * s, 0.07 * s, m, k * 0.14 * s, 0.03 * s, 0);
    loop.rotation.z = k * 0.35;
    const tail = mbox(p, 0.08 * s, 0.26 * s, 0.04 * s, m, k * 0.08 * s, -0.14 * s, 0.01, 0.3);
    tail.rotation.z = k * 0.45;
  }
  bl(p, 0.07 * s, 0.07 * s, 0.06 * s, m, 0, 0.02 * s, 0);
  return p;
}
// 禮物頂嘅蝴蝶結：4 個圈企起（打十字），邊個角度睇都似蝴蝶結
function giftBow(parent, s, m, x, y, z) {
  const p = pivot(parent, x, y, z);
  for (const ry of [0, PI / 2]) {
    const q = pivot(p);
    q.rotation.y = ry;
    for (const k of [-1, 1]) {
      const loop = torus(q, 0.12 * s, 0.035 * s, m, k * 0.11 * s, 0.09 * s, 0);
      loop.rotation.z = k * 0.55;
      loop.scale.set(1, 1, 1.8);
    }
  }
  bl(p, 0.07 * s, 0.06 * s, 0.07 * s, m, 0, 0.03 * s, 0);
  return p;
}
function present(parent, w, h, d, col, rib, x, y, z) {
  const p = pivot(parent, x, y, z);
  box(p, w, h, d, col, 0, 0, 0, 0.1);
  mbox(p, w * 1.03, h * 1.03, Math.min(w, d) * 0.18, rib, 0, 0, 0, 0.1);
  mbox(p, Math.min(w, d) * 0.18, h * 1.03, d * 1.03, rib, 0, 0, 0, 0.1);
  giftBow(p, Math.min(w, d) * 1.4, rib, 0, h / 2, 0);
  return p;
}
function holly(parent, s, x, y, z, { berry = glowMat(0xe53935, 0.5), leaf = GREEN, n = 3 } = {}) {
  const p = pivot(parent, x, y, z);
  for (let i = 0; i < n; i++) {
    const lp = pivot(p);
    lp.rotation.y = 0.4 + (i * PI * 2) / n;
    const l = slab(lp, HOLLY, 0.04, 0, { key: 'hollyS', bevel: 0.02, extra: glossy(leaf), bend: (x) => x * x * 0.12 });
    l.scale.setScalar(s * 0.36);
    l.rotation.x = -0.75;
  }
  for (let i = 0; i < 3; i++) bl(p, 0.05 * s, 0.05 * s, 0.05 * s, berry, Math.cos(i * 2.1) * 0.04 * s, 0.03 * s, Math.sin(i * 2.1) * 0.04 * s);
  return p;
}
function scarf(parent, x, y, z, r, s = 1, { a = RED, b = WHITE, tilt = 0 } = {}) {
  const p = pivot(parent, x, y, z);
  p.rotation.x = tilt;
  const t = torus(p, r, 0.075 * s, fluffy(a), 0, 0, 0);
  t.rotation.x = PI / 2;
  t.scale.set(1, 1, 1.5);
  const st = torus(p, r + 0.012, 0.07 * s, fluffy(b), 0, 0, 0);
  st.rotation.x = PI / 2;
  st.scale.set(1, 1, 0.45);
  const tail = ap(p, r * 0.55, -0.02, -r * 0.75);
  tail.rotation.z = 0.2;
  mbox(tail, 0.15 * s, 0.42 * s, 0.05 * s, fluffy(a), 0, -0.2 * s, 0, 0.3);
  for (const yy of [-0.12, -0.28]) mbox(tail, 0.155 * s, 0.05 * s, 0.055 * s, fluffy(b), 0, yy * s, 0, 0.3);
  for (let i = -1; i <= 1; i++) mbox(tail, 0.03 * s, 0.07 * s, 0.03 * s, fluffy(a), i * 0.05 * s, -0.44 * s, 0, 0.3);
  return { p, tail };
}
function blush(head, dx, y, z, s = 1) {
  for (const k of [-1, 1]) bl(head, 0.075 * s, 0.045 * s, 0.02, material(BLUSH, { roughness: 0.8 }), k * dx, y, z);
}
function whiskers(head, x, y, z, len = 0.22, col = WHITE) {
  for (const k of [-1, 1]) for (let i = 0; i < 2; i++) {
    const w = mbox(head, len, 0.012, 0.012, col, k * (x + len * 0.45), y + (i - 0.5) * 0.05, z, 0.3);
    w.rotation.z = k * (i - 0.5) * 0.35;
  }
}
// 四隻腳行路（對角一齊）
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}

// ---------- 大頭 chibi 四腳獸（Common／Rare 用）----------
function chibi(o) {
  const g = new THREE.Group();
  const root = ap(g);
  const L = o.legH ?? 0.26;
  const BH = o.bh ?? 0.52;
  const BW = o.bw ?? 0.6;
  const BD = o.bd ?? 0.8;
  const by = L + BH / 2 - 0.04;
  const body = pivot(root, 0, by, 0);
  box(body, BW, BH, BD, o.fur, 0, 0, 0, 0.45);
  if (o.chest) bl(body, BW * 0.3, BH * 0.36, 0.08, o.chest, 0, -BH * 0.04, -BD / 2 + 0.02);
  if (o.belly) box(body, BW * 0.7, 0.1, BD * 0.7, o.belly, 0, -BH / 2 + 0.03, 0, 0.45);
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const hip = ap(root, sx * BW * 0.3, L + 0.04, sz * BD * 0.3);
    box(hip, 0.19, L + 0.06, 0.21, o.leg ?? o.fur, 0, -L / 2, 0, 0.45);
    box(hip, 0.22, 0.1, 0.25, o.paw ?? o.leg ?? o.fur, 0, -L + 0.02, -0.02, 0.45);
    return hip;
  });
  const HW = o.hw ?? 0.64;
  const HH = o.hh ?? 0.56;
  const HD = o.hd ?? 0.54;
  const head = ap(root, 0, by + BH * 0.42 + (o.headUp ?? 0.2), -BD / 2 + (o.headZ ?? 0.02));
  box(head, HW, HH, HD, o.headColor ?? o.fur, 0, 0, 0, 0.45);
  const fz = -HD / 2;
  const eyes = liveEyes(head, HW * 0.2, HH * 0.06, fz - 0.005, (o.eye ?? 0.16) * 1.05, { iris: o.eyeOpts?.iris ?? 0x2b1d14 }); // 🐾 Issue #39：識眨眼
  blush(head, HW * 0.33, -HH * 0.14, fz - 0.005);
  const tail = ap(root, 0, by + BH * 0.15, BD / 2 - 0.04);
  const p = { g, root, body, head, legs, tail, fz, HW, HH, HD, BW, BH, BD, by, L, anims: [] };
  o.extras?.(p);
  const sp = o.walk ?? 11;
  // 🐾 Issue #39：anims 收埋 info（簽名動作用 sig(info)）；跳：四腳縮埋、尾翹起
  g.userData.animate = (t, moving, info) => {
    const jk = jumpK(info);
    walkLegs(legs, t, moving, sp, 0.6);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    root.position.y = Math.abs(Math.sin(t * sp)) * 0.05 * moving;
    root.rotation.set(0, 0, 0);
    root.position.x = root.position.z = 0;
    head.rotation.y = Math.sin(t * 0.9) * 0.25 * (1 - moving);
    head.rotation.z = Math.sin(t * 0.7) * 0.08;
    head.rotation.x = -jk * 0.15;
    tail.rotation.y = Math.sin(t * (moving ? 14 : 6)) * 0.4;
    tail.rotation.x = -jk * 0.5;
    p.anims.forEach((f) => f(t, moving, info));
    blink(eyes, t, p.blinkOff);
  };
  g.userData.signature = true;
  p.blinkOff = Math.random() * 3;
  g.userData.height = head.position.y + HH / 2 + (o.extraH ?? 0);
  g.userData.move = 'walk';
  return p;
}

// ================= Common =================
function jinglePup() {
  const FUR = 0xe2a865;
  const DARK = 0x8a5228;
  const MUZ = 0xfff1de;
  const p = chibi({
    fur: FUR, chest: MUZ, paw: MUZ, eye: 0.16, extraH: 0.35,
    extras(p) {
      const { head, fz, HW, HH, body, BH, BD } = p;
      const ears = [-1, 1].map((s) => {
        const e = ap(head, s * HW * 0.46, HH * 0.3, 0.03);
        e.rotation.z = s * 0.25;
        bl(e, 0.08, 0.22, 0.15, DARK, s * 0.04, -0.15, 0);
        return { e, s };
      });
      bl(head, 0.12, 0.12, 0.03, DARK, HW * 0.2, HH * 0.08, fz + 0.006); // 眼罩斑
      box(head, 0.32, 0.2, 0.16, MUZ, 0, -HH * 0.26, fz - 0.04, 0.45);
      bl(head, 0.075, 0.06, 0.05, glossy(NOSE), 0, -HH * 0.17, fz - 0.12);
      box(head, 0.09, 0.05, 0.08, 0xff7b93, 0, -HH * 0.39, fz - 0.07, 0.4); // 脷仔
      bl(body, 0.16, 0.05, 0.18, DARK, 0.1, BH / 2 - 0.02, 0.1); // 背脊斑
      const col = torus(body, 0.24, 0.055, glossy(RED), 0, BH * 0.36, -BD / 2 + 0.1);
      col.rotation.x = PI / 2 + 0.5;
      const b = bell(body, 0.085, 0, BH * 0.22, -BD / 2 - 0.08);
      santaHat(head, 0.08, HH * 0.5, 0.02, 0.7, { tilt: -0.3 });
      box(p.tail, 0.11, 0.11, 0.34, FUR, 0, 0.1, 0.1, 0.45).rotation.x = -0.8;
      bl(p.tail, 0.08, 0.08, 0.08, MUZ, 0, 0.23, 0.22);
      p.anims.push((t, m) => {
        ears.forEach(({ e, s }) => (e.rotation.z = s * (0.25 + Math.sin(t * (m ? 12 : 3)) * 0.12)));
        b.rotation.z = Math.sin(t * 5) * 0.35;
      });
    },
  });
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const bow = k < 0 ? 0 : bump(k, 0.02, 0.55);
    const spin = k < 0 ? 0 : smooth((k - 0.5) / 0.4);
    p.root.rotation.x = -bow * 0.3;
    p.root.rotation.y = spin * Math.PI * 2;
    p.root.position.y += Math.sin(spin * Math.PI) * 0.2 - bow * 0.04;
    p.legs[0].rotation.x += bow * 0.8;
    p.legs[1].rotation.x += bow * 0.8;
    p.tail.rotation.y += Math.sin(t * 34) * 0.6 * s;
  });
  bakeAll(p.g);
  return p.g;
}

function cocoaKitten() {
  const FUR = 0x7b4f36;
  const DARK = 0x56331f;
  const LIGHT = 0xe3c09a;
  const p = chibi({
    fur: FUR, chest: LIGHT, paw: LIGHT, eye: 0.17, eyeOpts: { iris: 0x7cb342 }, extraH: 0.45,
    extras(p) {
      const { head, fz, HW, HH, body, BH, BW } = p;
      for (const s of [-1, 1]) {
        const e = pivot(head, s * HW * 0.3, HH * 0.42, 0.02);
        e.rotation.z = -s * 0.2;
        cone(e, 0.14, 0.24, FUR, 0, 0.1, 0, 4).rotation.y = PI / 4;
        cone(e, 0.08, 0.15, 0xffb3c1, 0, 0.07, -0.05, 4).rotation.y = PI / 4;
      }
      for (const s of [-1, 1]) bl(head, 0.1, 0.08, 0.07, LIGHT, s * 0.07, -HH * 0.25, fz - 0.02);
      cone(head, 0.04, 0.05, 0xff8fab, 0, -HH * 0.15, fz - 0.06, 3).rotation.x = PI;
      whiskers(head, 0.14, -HH * 0.24, fz - 0.06);
      for (let i = 0; i < 3; i++) box(body, BW * 1.01, 0.05, 0.08, DARK, 0, BH * 0.25, -0.2 + i * 0.2, 0.3); // 虎斑
      for (let i = 0; i < 2; i++) box(head, 0.05, 0.12, 0.05, DARK, (i - 0.5) * 0.1, HH * 0.42, fz + 0.06, 0.3);
      // 頭頂熱朱古力忌廉：三圈忌廉 + 尖頂 + 棉花糖 + 拐杖糖
      const top = pivot(head, 0.05, HH / 2, 0.04);
      const cream = material(0xfffaf0, { roughness: 0.6 });
      [0.15, 0.11, 0.07].forEach((r, i) => torus(top, r, 0.055, cream, 0, 0.02 + i * 0.07, 0).rotation.x = PI / 2);
      cone(top, 0.06, 0.12, cream, 0, 0.24, 0);
      box(top, 0.08, 0.08, 0.08, 0xffe4ec, 0.15, 0.05, -0.06, 0.4).rotation.y = 0.4;
      box(top, 0.08, 0.08, 0.08, WHITE, -0.12, 0.08, 0.08, 0.4).rotation.z = 0.5;
      const cc = pivot(top, -0.06, 0.12, -0.05);
      cc.rotation.z = 0.35;
      cyl(cc, 0.025, 0.025, 0.28, candyMat(1, 2), 0, 0.12, 0, 8);
      torus(cc, 0.05, 0.025, candyMat(2, 1), -0.05, 0.26, 0, PI);
      scarf(body, 0, BH * 0.42, -0.24, 0.24, 0.8, { a: 0x2e7d32, b: RED, tilt: 0.25 });
      // 長尾：三節向上捲
      let seg = p.tail;
      const segs = [];
      for (let i = 0; i < 3; i++) {
        seg = ap(seg, 0, i ? 0.18 : 0, i ? 0 : 0);
        seg.rotation.x = -0.45;
        box(seg, 0.1, 0.22, 0.1, i === 2 ? LIGHT : FUR, 0, 0.1, 0, 0.45);
        segs.push(seg);
      }
      p.anims.push((t) => segs.forEach((s, i) => (s.rotation.z = Math.sin(t * 2 - i * 0.6) * 0.25)));
    },
  });
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const knead = k < 0 ? 0 : bump(k, 0.02, 0.6);
    const yawn = k < 0 ? 0 : bump(k, 0.55, 0.98);
    p.legs[0].rotation.x += Math.max(0, Math.sin(t * 9)) * 0.7 * knead;
    p.legs[1].rotation.x += Math.max(0, -Math.sin(t * 9)) * 0.7 * knead;
    p.root.rotation.x = -knead * 0.08 + yawn * 0.12;
    p.head.rotation.x += yawn * 0.45;
    p.head.scale.y = 1 + yawn * 0.06;
  });
  bakeAll(p.g);
  return p.g;
}

function frostyHamster() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0xfff6ec;
  const FROST = 0xcfe9ff;
  const PINKP = 0xffb4c0;
  const body = pivot(root, 0, 0.42, 0);
  bl(body, 0.42, 0.37, 0.45, fluffy(FUR), 0, 0, 0);
  bl(body, 0.36, 0.2, 0.38, fluffy(FROST), 0, 0.22, 0.04); // 霜背
  bl(body, 0.3, 0.26, 0.2, fluffy(0xfffaf3), 0, -0.06, -0.3);
  const head = ap(root, 0, 0.72, -0.22);
  bl(head, 0.32, 0.29, 0.29, fluffy(FUR), 0, 0, 0);
  bl(head, 0.28, 0.12, 0.25, fluffy(FROST), 0, 0.18, 0.02);
  for (const s of [-1, 1]) bl(head, 0.14, 0.12, 0.12, fluffy(0xfffaf3), s * 0.17, -0.1, -0.17); // 大面珠
  const eyes = liveEyes(head, 0.11, 0.05, -0.275, 0.15);
  blush(head, 0.2, -0.07, -0.25, 0.8);
  bl(head, 0.04, 0.03, 0.03, PINKP, 0, -0.05, -0.29);
  box(head, 0.03, 0.05, 0.02, WHITE, -0.018, -0.13, -0.27, 0.3);
  box(head, 0.03, 0.05, 0.02, WHITE, 0.018, -0.13, -0.27, 0.3);
  // 耳罩：頭箍 + 兩團藍色毛毛
  const band = torus(head, 0.3, 0.025, glossy(0x1e88e5), 0, 0.02, 0.02, PI);
  band.rotation.y = PI / 2;
  for (const s of [-1, 1]) {
    bl(head, 0.11, 0.12, 0.12, fluffy(0x64b5f6), s * 0.3, 0.02, 0.02);
    starMesh(head, 0.05, glowMat(0xffffff, 0.6), s * 0.41, 0.02, 0.02, 0.03).rotation.y = s * PI / 2;
  }
  // 雙手捧雪球
  const arms = [-1, 1].map((s) => {
    const a = ap(root, s * 0.11, 0.45, -0.4);
    bl(a, 0.07, 0.06, 0.08, PINKP, 0, 0, -0.03);
    return a;
  });
  const snow = ap(root, 0, 0.45, -0.46);
  bl(snow, 0.1, 0.1, 0.1, material(0xffffff, { roughness: 0.5, emissive: 0xbfe6ff, emissiveIntensity: 0.25 }));
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.2, 0.12, sz * 0.22);
    bl(l, 0.08, 0.08, 0.1, PINKP, 0, -0.06, -0.02);
    return l;
  });
  bl(root, 0.06, 0.06, 0.06, fluffy(FUR), 0, 0.3, 0.44);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 16, 0.7);
    root.position.y = Math.abs(Math.sin(t * 16)) * 0.04 * moving;
    root.rotation.z = Math.sin(t * 8) * 0.06 * moving;
    head.rotation.y = Math.sin(t * 1.1) * 0.25 * (1 - moving);
    head.position.y = 0.72 + Math.sin(t * 6) * 0.008; // 郁鼻
    snow.position.y = 0.45 + Math.sin(t * 2) * 0.02;
    arms.forEach((a) => (a.position.y = 0.45 + Math.sin(t * 2) * 0.02));
    // 🐹 簽名動作：抱住雪球向前打個筋斗（圍住個身中間轉）；跳：手腳打開
    const a = k < 0 ? 0 : smooth((k - 0.15) / 0.7) * Math.PI * 2;
    root.rotation.x = -a;
    root.position.z = -0.45 * Math.sin(a);
    root.position.y += 0.45 * (1 - Math.cos(a));
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    arms.forEach((ar, i) => (ar.rotation.z = (i ? -1 : 1) * jk * 0.8));
    blink(eyes, t, 0.40);
  };
  g.userData.height = 1.05;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function peppermintPiglet() {
  const PINK = 0xf8b4c8;
  const PINK_D = 0xec8fab;
  const p = chibi({
    fur: PINK, leg: PINK, paw: 0xd77a96, bw: 0.7, bh: 0.58, bd: 0.85, hw: 0.62, hh: 0.54, eye: 0.15, extraH: 0.3,
    extras(p) {
      const { head, fz, HW, HH, body, BW, BH, BD } = p;
      // 豬鼻
      const sn = pivot(head, 0, -HH * 0.14, fz - 0.06);
      cyl(sn, 0.13, 0.14, 0.12, PINK_D, 0, 0, 0, 20).rotation.x = PI / 2;
      for (const s of [-1, 1]) bl(sn, 0.03, 0.04, 0.02, 0x8e3b55, s * 0.05, 0, -0.065);
      // 摺耳
      for (const s of [-1, 1]) {
        const e = pivot(head, s * HW * 0.34, HH * 0.42, 0);
        e.rotation.set(-0.5, 0, s * 0.5);
        cone(e, 0.13, 0.22, PINK_D, 0, 0.08, 0, 4).rotation.y = PI / 4;
      }
      // 兩邊薄荷糖斑 + 背脊一粒
      for (const s of [-1, 1]) {
        const a = peppermint(body, 0.17, 0.04, s * (BW / 2 + 0.005), 0.02, 0.08);
        a.rotation.z = PI / 2;
        const b = peppermint(body, 0.1, 0.04, s * (BW / 2 + 0.005), 0.12, -0.25);
        b.rotation.z = PI / 2;
      }
      peppermint(body, 0.12, 0.04, 0.1, BH / 2 + 0.005, 0.22);
      santaHat(head, -0.06, HH * 0.5, 0.02, 0.72, { tilt: 0.3 });
      // 拐杖糖捲尾（螺旋）
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const a = i * 0.6;
        const r = 0.08 - i * 0.003;
        pts.push([Math.cos(a) * r, 0.04 + i * 0.012, 0.06 + Math.sin(a) * r + i * 0.005]);
      }
      tube(p.tail, pts, 0.03, candyMat(4, 1), { seg: 40, radial: 6 });
      p.anims.push((t, m) => (p.root.rotation.z = Math.sin(t * 11) * 0.05 * m));
    },
  });
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const hops = k < 0 ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * s;
    p.root.position.y += hops * 0.3;
    p.root.rotation.z = Math.sin(k * Math.PI * 3) * 0.15 * s;
    p.head.rotation.z += Math.sin(t * 16) * 0.2 * s;
    p.tail.rotation.z = t * 20 * s;
  });
  bakeAll(p.g);
  return p.g;
}

// ================= Rare =================
function hollyHedgehog() {
  const g = new THREE.Group();
  const root = ap(g);
  const SKIN = 0xe7c9a4;
  const QUILL = 0x5d4037;
  const FROSTQ = 0xe3f2fd;
  const body = pivot(root, 0, 0.42, 0.05);
  bl(body, 0.42, 0.34, 0.5, 0x6d4c41, 0, 0, 0);
  bl(body, 0.33, 0.2, 0.36, fluffy(SKIN), 0, -0.14, -0.08);
  // 尖刺：半球形排列（每 3 條有 1 條霜白）
  const quills = pivot(body);
  let k = 0;
  for (let ring = 0; ring < 5; ring++) {
    const el = 0.25 + ring * 0.3;
    const n = Math.round(14 - ring * 2.2);
    for (let i = 0; i < n; i++) {
      const az = (i / n) * PI * 2 + ring * 0.4;
      if (Math.sin(az) < -0.55 && ring < 3) continue; // 面前留空俾個頭
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * 1.15 + 0.2).normalize();
      const q = cone(quills, 0.06, 0.3, k++ % 3 ? QUILL : FROSTQ, dir.x * 0.4, dir.y * 0.32 + 0.02, dir.z * 0.46, 5);
      q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      q.position.addScaledVector(dir, 0.08);
    }
  }
  // 冬青冠 + 彩燈
  holly(body, 1.0, 0, 0.5, 0.05, { berry: glowMat(0xff1744, 0.9), leaf: 0x43a047 });
  const lm = lightSet(1.5);
  lightString(body, [[-0.5, 0.05, -0.15], [-0.38, 0.4, 0.1], [0, 0.5, 0.32], [0.38, 0.4, 0.1], [0.5, 0.05, -0.15]], 9, lm, { r: 0.06 });
  // 頭：尖鼻
  const head = ap(root, 0, 0.42, -0.42);
  bl(head, 0.26, 0.24, 0.24, fluffy(SKIN), 0, 0, 0);
  const sn = cone(head, 0.12, 0.22, SKIN, 0, -0.05, -0.26, 14);
  sn.rotation.x = -PI / 2;
  bl(head, 0.05, 0.045, 0.045, glossy(NOSE), 0, -0.05, -0.38);
  const eyes = liveEyes(head, 0.1, 0.06, -0.215, 0.14);
  blush(head, 0.16, -0.06, -0.2, 0.8);
  for (const s of [-1, 1]) bl(head, 0.06, 0.07, 0.03, 0xd6a77a, s * 0.17, 0.18, 0);
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.22, 0.14, sz * 0.22 + 0.02);
    box(l, 0.12, 0.16, 0.14, 0x5d4037, 0, -0.06, 0, 0.45);
    return l;
  });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 15, 0.6);
    root.position.y = Math.abs(Math.sin(t * 15)) * 0.03 * moving;
    head.rotation.y = Math.sin(t * 1.3) * 0.3 * (1 - moving);
    head.rotation.x = Math.sin(t * 7) * 0.04; // 索索鼻
    twinkle(lm, t, 3);
    // 🦔 簽名動作：縮埋做一粒波（頭收埋）再向前碌一個圈，彩燈閃晒
    const curl = k < 0 ? 0 : bump(k, 0.02, 0.98);
    const a = k < 0 ? 0 : smooth((k - 0.25) / 0.55) * Math.PI * 2;
    head.position.z = -0.42 + curl * 0.16;
    head.rotation.x += curl * 0.6;
    legs.forEach((l) => (l.scale.y = 1 - curl * 0.8));
    root.rotation.x = -a;
    root.position.z = -0.35 * Math.sin(a);
    root.position.y += 0.35 * (1 - Math.cos(a)) + curl * 0.04;
    if (s > 0) twinkle(lm, t * 4, 3);
    blink(eyes, t, 1.10);
  };
  g.userData.height = 1.05;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function mittenBunny() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0xfbfbfb;
  const IN = 0xffc1cf;
  const MIT = 0xd32f2f;
  const body = pivot(root, 0, 0.5, 0.05);
  bl(body, 0.34, 0.36, 0.4, fluffy(FUR), 0, 0, 0);
  // 🧶 聖誕冷衫：紅色 + 白點花邊 + 心口一棵綠色聖誕樹
  bl(body, 0.36, 0.25, 0.42, fluffy(0xc62828), 0, 0.06, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    bl(body, 0.035, 0.035, 0.035, fluffy(WHITE), Math.cos(a) * 0.335, -0.1 + (i % 2) * 0.05, Math.sin(a) * 0.39);
  }
  const xt = pivot(body, 0, 0.08, -0.41);
  xt.rotation.x = -0.35;
  for (let i = 0; i < 3; i++) cone(xt, 0.1 - i * 0.025, 0.1, fluffy(0x2e7d32), 0, -0.03 + i * 0.06, 0, 8).scale.z = 0.3;
  starMesh(xt, 0.035, glowMat(0xffd54f, 0.9), 0, 0.17, 0, 0.02);
  const head = ap(root, 0, 0.98, -0.18);
  bl(head, 0.32, 0.29, 0.29, fluffy(FUR), 0, 0, 0);
  for (const s of [-1, 1]) bl(head, 0.12, 0.1, 0.1, fluffy(FUR), s * 0.08, -0.12, -0.22);
  const eyes = liveEyes(head, 0.12, 0.05, -0.275, 0.16, { iris: 0x5c6bc0 });
  blush(head, 0.2, -0.07, -0.25);
  cone(head, 0.035, 0.04, 0xff8fab, 0, -0.06, -0.31, 3).rotation.x = PI;
  // 長耳（一隻垂低）
  const ears = [-1, 1].map((s) => {
    const e = ap(head, s * 0.13, 0.22, 0.04);
    e.rotation.z = s * -0.12;
    box(e, 0.15, 0.55, 0.09, FUR, 0, 0.26, 0, 0.45);
    box(e, 0.08, 0.42, 0.02, IN, 0, 0.26, -0.045, 0.4);
    return e;
  });
  ears[1].rotation.x = -0.2;
  // 冷帽（紅白，頂有毛波）
  const hat = pivot(head, 0, 0.16, 0.02);
  bl(hat, 0.3, 0.17, 0.29, fluffy(MIT), 0, 0.03, 0);
  const tr = torus(hat, 0.27, 0.05, fluffy(WHITE), 0, -0.03, 0);
  tr.rotation.x = PI / 2;
  for (let i = 0; i < 8; i++) bl(hat, 0.035, 0.035, 0.02, WHITE, Math.sin((i / 8) * PI * 2) * 0.27, 0.06, -Math.cos((i / 8) * PI * 2) * 0.26);
  bl(hat, 0.09, 0.09, 0.09, fluffy(WHITE), 0, 0.2, 0.05);
  scarf(body, 0, 0.24, -0.08, 0.22, 0.8, { a: 0x2e7d32, b: WHITE, tilt: 0.3 });
  // 四隻手套腳（紅色 + 白毛袖口 + 拇指）+ 手套繩
  const mitten = (parent, front) => {
    bl(parent, 0.1, 0.09, front ? 0.11 : 0.16, fluffy(MIT), 0, -0.05, front ? -0.02 : -0.05);
    const c = torus(parent, 0.075, 0.035, fluffy(WHITE), 0, 0.03, 0);
    c.rotation.x = PI / 2;
    bl(parent, 0.035, 0.05, 0.035, fluffy(MIT), 0.08, -0.03, -0.04);
    bl(parent, 0.035, 0.035, 0.01, WHITE, 0, -0.02, front ? -0.13 : -0.2);
  };
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.18, sz < 0 ? 0.26 : 0.14, sz < 0 ? -0.28 : 0.2);
    if (sz < 0) box(l, 0.09, 0.2, 0.1, FUR, 0, -0.08, 0, 0.45);
    mitten(l, sz < 0);
    l.position.y -= sz < 0 ? 0.13 : 0.04;
    return l;
  });
  tube(root, [[-0.18, 0.2, -0.28], [-0.25, 0.55, -0.05], [0, 0.85, 0.15], [0.25, 0.55, -0.05], [0.18, 0.2, -0.28]], 0.014, MIT, { seg: 30, radial: 4 });
  bl(root, 0.13, 0.13, 0.13, fluffy(WHITE), 0, 0.5, 0.44);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const hop = Math.max(0, Math.sin(t * 9)) * moving;
    root.position.y = hop * 0.22;
    root.rotation.x = -hop * 0.15;
    legs.forEach((l, i) => (l.rotation.x = (i < 2 ? -1 : 1) * hop * 0.5));
    ears.forEach((e, i) => (e.rotation.x = (i ? -0.2 : 0) + Math.sin(t * 2 + i) * 0.08 + hop * 0.3));
    head.rotation.y = Math.sin(t * 0.8) * 0.25 * (1 - moving);
    head.position.y = 0.98 + Math.sin(t * 7) * 0.006;
    // 🐰 簽名動作：「binky」開心跳 —— 跳高、半空扭身、踢腳
    const b1 = k < 0 ? 0 : bump(k, 0.1, 0.5);
    const b2 = k < 0 ? 0 : bump(k, 0.55, 0.9);
    const b = Math.max(b1, b2);
    root.position.y += b * 0.55;
    root.rotation.y = (b1 - b2) * 0.9;
    root.rotation.z = Math.sin(k * Math.PI * 4) * 0.25 * s;
    legs.forEach((l, i) => i >= 2 && (l.rotation.x -= b * 1.1));
    ears.forEach((e, i) => (e.rotation.z = (i ? -0.12 : 0.12) + (i ? -1 : 1) * b * 0.5));
    root.rotation.x = -jk * 0.2;
    blink(eyes, t, 2.00);
  };
  g.userData.height = 1.75;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function ribbonFox() {
  const FUR = 0xef6c00;
  const WH = 0xfffaf2;
  const DK = 0x3e2723;
  const RIB = material(0xe53935, { metalness: 0.3, roughness: 0.25, emissive: 0x7f0000, emissiveIntensity: 0.25 });
  const EDGE = metal(GOLD);
  const p = chibi({
    fur: FUR, chest: WH, leg: DK, paw: DK, bw: 0.56, bh: 0.5, bd: 0.92, hw: 0.6, hh: 0.52, legH: 0.34, eye: 0.15, eyeOpts: { iris: 0xffa000 }, extraH: 0.35, walk: 10,
    extras(p) {
      const { head, fz, HW, HH, body, BW, BH, BD } = p;
      for (const s of [-1, 1]) {
        const e = pivot(head, s * HW * 0.3, HH * 0.42, 0.02);
        e.rotation.z = -s * 0.15;
        cone(e, 0.14, 0.34, FUR, 0, 0.14, 0, 4).rotation.y = PI / 4;
        cone(e, 0.06, 0.12, DK, 0, 0.27, 0, 4).rotation.y = PI / 4;
        cone(e, 0.08, 0.2, WH, 0, 0.1, -0.05, 4).rotation.y = PI / 4;
      }
      // 尖嘴 + 白面頰
      const sn = cone(head, 0.15, 0.3, WH, 0, -HH * 0.18, fz - 0.1, 4);
      sn.rotation.set(-PI / 2, PI / 4, 0);
      bl(head, 0.05, 0.04, 0.04, glossy(NOSE), 0, -HH * 0.18, fz - 0.26);
      for (const s of [-1, 1]) bl(head, 0.14, 0.12, 0.08, WH, s * 0.17, -HH * 0.2, fz + 0.02);
      // 禮物絲帶：打橫一圈 + 打直一圈（金邊）+ 背脊大蝴蝶結 + 禮物牌
      mbox(body, BW + 0.04, BH + 0.04, 0.12, RIB, 0, 0, 0.08, 0.3);
      mbox(body, 0.12, BH + 0.04, BD + 0.04, RIB, 0, 0, 0, 0.3);
      for (const s of [-1, 1]) {
        mbox(body, BW + 0.05, BH + 0.05, 0.02, EDGE, 0, 0, 0.08 + s * 0.06, 0.3);
        mbox(body, 0.02, BH + 0.05, BD + 0.05, EDGE, s * 0.06, 0, 0, 0.3);
      }
      giftBow(body, 1.45, RIB, 0, BH / 2 + 0.02, 0.08);
      bl(body, 0.05, 0.05, 0.05, EDGE, 0, BH / 2 + 0.07, 0.04);
      const tag = ap(body, 0, BH * 0.3, -BD / 2 - 0.06);
      tube(tag, [[0, 0.05, 0], [0, -0.05, -0.01], [0, -0.1, -0.01]], 0.008, GOLD, { seg: 6, radial: 3 });
      const tg = box(tag, 0.14, 0.18, 0.02, 0xfff3d6, 0, -0.18, -0.02, 0.2);
      tg.rotation.z = 0.15;
      holly(tag, 0.4, 0, -0.14, -0.04, { n: 2 });
      // 大鬆毛尾（白尖）+ 小蝴蝶結
      const tl = p.tail;
      tl.rotation.x = -0.35;
      bl(tl, 0.17, 0.17, 0.3, fluffy(FUR), 0, 0.05, 0.25);
      bl(tl, 0.2, 0.2, 0.28, fluffy(FUR), 0, 0.1, 0.55);
      bl(tl, 0.15, 0.15, 0.17, fluffy(WH), 0, 0.14, 0.82);
      bow(tl, 0.7, RIB, 0, 0.18, 0.2).rotation.y = PI / 2;
      p.anims.push((t) => (tag.rotation.x = Math.sin(t * 4) * 0.2));
    },
  });
  const spark = particles(p.g, 10, { color: 0xffd54f, size: 0.09, r: 0.7, h: 1.4, y0: 0.2, speed: 0.25 });
  p.anims.push((t) => spark(t));
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const crouch = k < 0 ? 0 : bump(k, 0.02, 0.55);
    const leap = k < 0 ? 0 : bump(k, 0.45, 0.8);
    p.root.position.y += leap * 0.45 - crouch * 0.06 * (1 - leap);
    p.root.position.z = -leap * 0.4;
    p.root.rotation.x = -crouch * 0.15 + leap * 0.3;
    p.root.rotation.y = Math.sin(t * 22) * 0.07 * crouch * (k < 0.45 ? 1 : 0);
    if (leap > 0) p.legs.forEach((l, i) => (l.rotation.x = (i < 2 ? 1 : -0.9) * leap));
  });
  bakeAll(p.g);
  return p.g;
}

function snowglobeOwl() {
  const g = new THREE.Group();
  const root = ap(g);
  // 底座：紅絨 + 金邊 + 金星牌 + 冬青
  const base = pivot(root);
  cyl(base, 0.78, 0.9, 0.38, material(0x8e1b1b, { roughness: 0.75 }), 0, 0.19, 0, 28);
  for (const y of [0.04, 0.37]) torus(base, y < 0.1 ? 0.89 : 0.78, 0.035, metal(GOLD), 0, y, 0).rotation.x = PI / 2;
  const plq = box(base, 0.36, 0.18, 0.04, GOLD, 0, 0.2, -0.85, 0.3, { metalness: 0.7, roughness: 0.3 });
  plq.rotation.x = -0.29;
  starMesh(base, 0.07, glowMat(0xfff59d, 0.8), 0, 0.2, -0.88, 0.03).rotation.x = -0.29;
  for (const s of [-1, 1]) holly(base, 0.7, s * 0.42, 0.36, -0.6, { n: 2 });
  // 入面：雪地 + 小松樹
  const inside = pivot(root, 0, 0.36, 0);
  bl(inside, 0.74, 0.16, 0.74, fluffy(0xffffff), 0, 0.02, 0);
  for (const [x, z, s] of [[0.42, 0.28, 1], [-0.45, 0.22, 0.75]]) {
    cyl(inside, 0.03, 0.03, 0.12, 0x5d4037, x, 0.18, z, 6);
    for (let i = 0; i < 3; i++) {
      cone(inside, (0.2 - i * 0.05) * s, 0.22 * s, 0x2e7d32, x, (0.3 + i * 0.12) * s, z, 7);
      cone(inside, (0.12 - i * 0.03) * s, 0.06 * s, WHITE, x, (0.38 + i * 0.12) * s, z, 7);
    }
  }
  // 雪鴞
  const owl = pivot(root, 0, 0.48, -0.05);
  owl.scale.setScalar(1.12);
  const OW = material(0xffffff, { roughness: 0.6 });
  const SPOT = 0x6b6b6b;
  const torso = pivot(owl, 0, 0.32, 0);
  bl(torso, 0.3, 0.33, 0.28, OW, 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const a = 0.6 + (i % 5) * 0.55;
    const yy = -0.1 + Math.floor(i / 5) * 0.16 + (i % 2) * 0.05;
    bl(torso, 0.045, 0.025, 0.02, SPOT, Math.cos(a) * 0.29, yy, Math.sin(a) * 0.27);
  }
  const head = ap(owl, 0, 0.72, 0);
  bl(head, 0.28, 0.25, 0.26, OW, 0, 0, 0);
  for (const s of [-1, 1]) {
    bl(head, 0.11, 0.11, 0.03, fluffy(0xfafafa), s * 0.11, 0.02, -0.23);
    const tuft = cone(head, 0.06, 0.14, OW, s * 0.16, 0.24, 0, 4);
    tuft.rotation.z = -s * 0.4;
  }
  const eyes = liveEyes(head, 0.11, 0.03, -0.255, 0.17, { iris: 0xffc107 });
  const bk = cone(head, 0.04, 0.09, 0x37474f, 0, -0.08, -0.27, 4);
  bk.rotation.x = PI + 0.4;
  blush(head, 0.19, -0.07, -0.22, 0.7);
  const wings = [-1, 1].map((s) => {
    const w = ap(owl, s * 0.28, 0.45, 0.02);
    bl(w, 0.08, 0.24, 0.2, fluffy(0xf2f2f2), s * 0.02, -0.15, 0.02);
    for (let i = 0; i < 3; i++) bl(w, 0.025, 0.015, 0.015, SPOT, s * 0.09, -0.08 - i * 0.08, 0.04);
    return { w, s };
  });
  for (const s of [-1, 1]) for (const tx of [-1, 0, 1]) bl(owl, 0.02, 0.02, 0.04, 0x37474f, s * 0.1 + tx * 0.025, 0.02, -0.2);
  scarf(owl, 0, 0.53, 0, 0.18, 0.6, { a: RED, b: WHITE, tilt: 0.15 });
  // 玻璃球：透明 + 邊光 + 一點高光
  const globe = new THREE.Mesh(geo('globe', () => new THREE.SphereGeometry(0.92, 32, 22)), new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  globe.position.y = 1.16;
  globe.renderOrder = 2;
  globe.userData.keep = true;
  root.add(globe);
  const rim = new THREE.Mesh(globe.geometry, rimMat(0xbfe9ff, 0.9, 2.4));
  rim.position.y = 1.16;
  rim.renderOrder = 3;
  rim.userData.keep = true;
  root.add(rim);
  const hl = bl(root, 0.12, 0.2, 0.04, glowMat(0xffffff, 0.8, { transparent: true, opacity: 0.55 }), -0.42, 1.62, -0.6);
  hl.rotation.set(-0.6, -0.5, 0.5);
  hl.userData.keep = true;
  const snow = particles(root, 34, { color: 0xffffff, size: 0.07, r: 0.72, h: 1.2, y0: 0.5, y1: 0, speed: 0.12, swirl: 0.6, mode: 'fall' });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    snow(t);
    const fly = g.userData.flying;
    const flap = fly ? Math.sin(t * 14) * 0.8 : Math.max(0, Math.sin(t * 1.2)) > 0.9 ? Math.sin(t * 24) * 0.6 : 0;
    wings.forEach(({ w, s }) => (w.rotation.z = s * (0.05 + Math.abs(flap))));
    // 貓頭鷹轉頭：望左 → 望前 → 望右
    const phase = (t * 0.2) % 1;
    head.rotation.y = phase < 0.6 ? 0 : phase < 0.72 ? 1.1 : phase < 0.84 ? 0 : -1.1;
    head.rotation.z = Math.sin(t * 0.9) * 0.1;
    root.position.y = (fly ? 0.15 : 0) + Math.abs(Math.sin(t * 8)) * 0.05 * moving;
    root.rotation.z = Math.sin(t * 8) * 0.04 * moving;
    // 🦉 簽名動作：個頭成個轉一圈（貓頭鷹！）再拍拍翼，雪球入面嘅雪飛得好快
    const turn = k < 0 ? 0 : smooth((k - 0.05) / 0.6);
    head.rotation.y += turn * Math.PI * 2;
    const fl = k < 0 ? 0 : bump(k, 0.6, 0.98);
    wings.forEach(({ w, s: ws }) => (w.rotation.z += ws * Math.abs(Math.sin(t * 22)) * 0.9 * fl));
    if (s > 0) snow(t * 3);
    blink(eyes, t, 0.70);
  };
  g.userData.height = 2.08;
  g.userData.move = 'fly';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

// ================= Epic =================
function elfOtter() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0x7a5233;
  const LIGHT = 0xe0c39c;
  const TUNIC = 0x2e9d3c;
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.14, 0.34, 0.02);
    box(l, 0.15, 0.24, 0.16, FUR, 0, -0.12, 0, 0.45);
    // 精靈鞋：紅色 + 尖頭向上捲 + 金鈴
    box(l, 0.17, 0.12, 0.3, RED, 0, -0.27, -0.06, 0.45);
    const toe = cone(l, 0.06, 0.18, RED, 0, -0.22, -0.26, 8);
    toe.rotation.x = -PI / 2 - 0.7;
    bl(l, 0.035, 0.035, 0.035, metal(GOLD), 0, -0.14, -0.31);
    return l;
  });
  const body = ap(root, 0, 0.36, 0);
  box(body, 0.54, 0.62, 0.44, FUR, 0, 0.32, 0, 0.45);
  box(body, 0.58, 0.48, 0.48, TUNIC, 0, 0.27, 0, 0.4);
  // 鋸齒衫腳（綠紅相間）
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const c = cone(body, 0.07, 0.14, i % 2 ? RED : TUNIC, Math.cos(a) * 0.29, 0.0, Math.sin(a) * 0.25, 4);
    c.rotation.x = PI;
  }
  box(body, 0.6, 0.08, 0.5, 0x212121, 0, 0.12, 0, 0.3);
  box(body, 0.14, 0.12, 0.04, GOLD, 0, 0.12, -0.26, 0.2, { metalness: 0.8, roughness: 0.25 });
  box(body, 0.07, 0.06, 0.05, 0x212121, 0, 0.12, -0.27, 0.2);
  for (let i = 0; i < 3; i++) bl(body, 0.03, 0.03, 0.02, metal(GOLD), 0, 0.28 + i * 0.1, -0.245);
  // 紅色尖領
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const c = cone(body, 0.06, 0.16, RED, Math.cos(a) * 0.22, 0.6, Math.sin(a) * 0.18, 4);
    c.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3);
  }
  // 手 + 禮物
  const arms = [-1, 1].map((s) => {
    const a = ap(body, s * 0.31, 0.52, 0);
    a.rotation.x = -1.0;
    a.rotation.z = s * 0.15;
    box(a, 0.13, 0.34, 0.14, TUNIC, 0, -0.14, 0, 0.45);
    bl(a, 0.08, 0.08, 0.08, FUR, 0, -0.33, 0);
    return a;
  });
  const gift = present(body, 0.3, 0.24, 0.24, 0xc62828, metal(GOLD), 0, 0.2, -0.42);
  // 頭
  const head = ap(body, 0, 0.82, -0.02);
  box(head, 0.5, 0.44, 0.46, FUR, 0, 0, 0, 0.45);
  bl(head, 0.17, 0.12, 0.08, LIGHT, 0, -0.1, -0.23);
  bl(head, 0.06, 0.045, 0.04, glossy(NOSE), 0, -0.05, -0.3);
  const eyes = liveEyes(head, 0.11, 0.06, -0.235, 0.17);
  blush(head, 0.17, -0.06, -0.23);
  whiskers(head, 0.1, -0.1, -0.28, 0.2, 0xeeeeee);
  for (const s of [-1, 1]) bl(head, 0.06, 0.06, 0.04, FUR, s * 0.24, 0.1, 0.04);
  // 精靈帽：綠色長錐 + 紅白毛邊 + 尖頭金鈴 + 冬青
  const hat = pivot(head, 0, 0.2, 0.03);
  hat.rotation.z = 0.12;
  const tr = torus(hat, 0.24, 0.06, fluffy(RED), 0, 0, 0);
  tr.rotation.x = PI / 2;
  cyl(hat, 0.14, 0.24, 0.26, TUNIC, 0, 0.14, 0, 16);
  const hatTip = ap(hat, 0, 0.27, 0);
  hatTip.rotation.z = -0.9;
  cone(hatTip, 0.14, 0.5, TUNIC, 0, 0.24, 0, 16);
  const hb = bell(hatTip, 0.05, 0, 0.52, 0);
  holly(hat, 0.5, -0.18, 0.04, -0.12, { n: 2 });
  // 粗尾拖地
  const tail = ap(root, 0, 0.32, 0.2);
  taper(tail, [[0, 0, 0], [0, -0.12, 0.25], [0, -0.22, 0.55], [0.05, -0.24, 0.8]], 0.12, 0.04, FUR, 14, 8);
  const spark = particles(g, 12, { color: 0xfff176, size: 0.08, r: 0.6, h: 1.6, y0: 0.2, speed: 0.25 });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const sw = Math.sin(t * 10) * moving;
    legs.forEach((l, i) => (l.rotation.x = (i ? -1 : 1) * sw * 0.6));
    root.rotation.z = Math.sin(t * 5) * 0.08 * moving + Math.sin(t * 1.4) * 0.02;
    root.position.y = Math.abs(Math.sin(t * 10)) * 0.04 * moving;
    head.rotation.y = Math.sin(t * 0.9) * 0.3 * (1 - moving);
    head.rotation.z = Math.sin(t * 1.3) * 0.08;
    hatTip.rotation.z = -0.9 + Math.sin(t * 3) * 0.12;
    hb.rotation.z = Math.sin(t * 6) * 0.4;
    tail.rotation.y = Math.sin(t * 2.5) * 0.3;
    gift.position.y = 0.2 + Math.sin(t * 2) * 0.015;
    spark(t);
    // 🦦 簽名動作：將份禮物拋高、轉幾轉再接住；跳：雙手舉高
    const toss = k < 0 ? 0 : bump(k, 0.15, 0.85);
    gift.position.y += toss * 0.9;
    gift.rotation.set(toss * Math.PI * 2, toss * Math.PI * 3, 0);
    arms.forEach((a) => (a.rotation.x = -1.0 - (toss + jk) * 1.4));
    head.rotation.x = toss * 0.35;
    blink(eyes, t, 1.50);
  };
  g.userData.height = 1.75;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function gingerbreadGoat() {
  const g = new THREE.Group();
  const root = ap(g);
  const COOKIE = material(0xc0702f, { roughness: 0.8 });
  const COOKIE_D = material(0x9a5524, { roughness: 0.8 });
  const ICE = material(0xfffbf4, { roughness: 0.3 });
  const DROPS = [0xe53935, 0x43a047, 0xfdd835, 0x8e24aa, 0x1e88e5];
  const gum = (p, c, x, y, z, s = 1) => {
    const o = cyl(p, 0.045 * s, 0.07 * s, 0.08 * s, material(c, { roughness: 0.15, emissive: c, emissiveIntensity: 0.15 }), x, y, z, 10);
    bl(p, 0.045 * s, 0.03 * s, 0.045 * s, material(c, { roughness: 0.15, emissive: c, emissiveIntensity: 0.15 }), x, y + 0.04 * s, z);
    return o;
  };
  const BY = 1.05;
  const body = pivot(root, 0, BY, 0);
  mbox(body, 0.84, 0.66, 1.24, COOKIE, 0, 0, 0, 0.4);
  // 背脊糖霜 + 滴落
  mbox(body, 0.7, 0.06, 1.05, ICE, 0, 0.33, 0, 0.4);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const z = -0.45 + i * 0.15;
    bl(body, 0.035, 0.05 + hash(i * 3 + s) * 0.05, 0.035, ICE, s * 0.35, 0.27 - hash(i + s) * 0.03, z);
  }
  // 兩邊波浪糖霜線
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push([s * 0.43, -0.12 + (i % 2 ? 0.08 : -0.06), -0.5 + i * 0.1]);
    tube(body, pts, 0.022, ICE, { seg: 40, radial: 5 });
    gum(body, DROPS[(s + 1) / 2 + 2], s * 0.44, 0.1, -0.2, 0.9).rotation.z = -s * PI / 2;
    gum(body, DROPS[(s + 1) / 2], s * 0.44, 0.1, 0.25, 0.9).rotation.z = -s * PI / 2;
  }
  // 心口軟糖鈕
  for (let i = 0; i < 3; i++) gum(body, DROPS[i], 0, 0.15 - i * 0.18, -0.64).rotation.x = -PI / 2;
  // 腳 + 糖霜襪圈
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.27, BY - 0.25, sz * 0.42);
    mbox(l, 0.22, 0.82, 0.24, COOKIE, 0, -0.38, 0, 0.4);
    for (const yy of [-0.55, -0.62]) torus(l, 0.125, 0.018, ICE, 0, yy, 0).rotation.x = PI / 2;
    mbox(l, 0.24, 0.1, 0.26, COOKIE_D, 0, -0.76, -0.01, 0.4);
    return l;
  });
  // 頭
  const head = ap(root, 0, BY + 0.5, -0.78);
  mbox(head, 0.52, 0.5, 0.55, COOKIE, 0, 0, 0, 0.42);
  mbox(head, 0.36, 0.28, 0.25, COOKIE, 0, -0.12, -0.3, 0.42);
  bl(head, 0.07, 0.05, 0.04, glossy(0x5d2e0f), 0, -0.04, -0.43);
  const eyes = liveEyes(head, 0.13, 0.08, -0.28, 0.17);
  // 糖霜笑口 + 眉 + 面珠
  tube(head, [[-0.1, -0.16, -0.43], [0, -0.21, -0.44], [0.1, -0.16, -0.43]], 0.016, ICE, { seg: 10, radial: 4 });
  for (const s of [-1, 1]) {
    tube(head, [[s * 0.07, 0.2, -0.28], [s * 0.13, 0.23, -0.285], [s * 0.19, 0.2, -0.28]], 0.014, ICE, { seg: 8, radial: 4 });
    for (let i = 0; i < 3; i++) bl(head, 0.018, 0.018, 0.01, material(0xff8fa3, { roughness: 0.3 }), s * (0.17 + (i % 2) * 0.03), -0.06 - (i > 1 ? 0.03 : 0), -0.285);
    const ear = pivot(head, s * 0.28, 0.1, 0.05);
    ear.rotation.z = -s * 1.1;
    mbox(ear, 0.1, 0.24, 0.12, COOKIE, 0, 0.1, 0, 0.45);
    tube(ear, [[-0.03, 0.02, -0.065], [0, 0.18, -0.065], [0.03, 0.02, -0.065]], 0.01, ICE, { seg: 8, radial: 3 });
  }
  // 糖霜鬚
  const beard = cone(head, 0.1, 0.24, ICE, 0, -0.36, -0.3, 8);
  beard.rotation.x = PI;
  // 拐杖糖捲角
  for (const s of [-1, 1]) {
    const pts = [[s * 0.12, 0.2, 0.02], [s * 0.17, 0.42, 0.08], [s * 0.24, 0.52, 0.3], [s * 0.3, 0.4, 0.48], [s * 0.3, 0.22, 0.42], [s * 0.27, 0.2, 0.3]];
    taper(head, pts, 0.07, 0.035, candyMat(6, 1), 24, 8);
  }
  peppermint(head, 0.07, 0.03, 0, 0.26, -0.12).rotation.x = -0.6;
  // 細尾 + 糖霜
  const tail = ap(root, 0, BY + 0.26, 0.62);
  mbox(tail, 0.12, 0.2, 0.1, COOKIE, 0, 0.08, 0.02, 0.45);
  bl(tail, 0.06, 0.05, 0.06, ICE, 0, 0.18, 0.02);
  const spark = particles(g, 14, { color: 0xfff3c4, size: 0.08, r: 0.9, h: 2, y0: 0.3, speed: 0.2 });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 8, 0.5);
    root.position.y = Math.abs(Math.sin(t * 8)) * 0.04 * moving;
    head.rotation.x = Math.sin(t * 1.1) * 0.06;
    head.rotation.y = Math.sin(t * 0.7) * 0.25 * (1 - moving);
    tail.rotation.z = Math.sin(t * 9) * 0.4;
    spark(t);
    // 🐐 簽名動作：用後腳企起身，再低頭撞一下（山羊頂角）
    const rear = k < 0 ? 0 : bump(k, 0.05, 0.6);
    const butt = k < 0 ? 0 : bump(k, 0.55, 0.85);
    root.rotation.x = rear * 0.5 - butt * 0.15;
    root.position.y += rear * 0.25;
    legs.forEach((l, i) => i < 2 && (l.rotation.x += rear * 0.9));
    head.rotation.x -= butt * 0.6;
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    blink(eyes, t, 0.20);
  };
  g.userData.height = 2.3;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function tinselPeacock() {
  const g = new THREE.Group();
  const root = ap(g);
  const BLUE = 0x1565c0;
  const TEAL = 0x00897b;
  const body = pivot(root, 0, 0.8, 0);
  bl(body, 0.3, 0.32, 0.42, glossy(BLUE), 0, 0, 0);
  bl(body, 0.22, 0.24, 0.2, glossy(0x1e88e5), 0, 0.02, -0.25);
  const neckP = ap(root, 0, 1.0, -0.2);
  taper(neckP, [[0, -0.05, 0.05], [0, 0.25, -0.05], [0, 0.48, -0.04]], 0.13, 0.1, glossy(0x1e88e5), 10, 10);
  const head = pivot(neckP, 0, 0.6, -0.06);
  bl(head, 0.15, 0.15, 0.17, glossy(0x1e88e5), 0, 0, 0);
  for (const s of [-1, 1]) mbox(head, 0.02, 0.04, 0.14, WHITE, s * 0.14, 0.03, -0.02, 0.4);
  const eyes = liveEyes(head, 0.065, 0.02, -0.145, 0.1);
  const bk = cone(head, 0.04, 0.12, 0x9e9e9e, 0, -0.03, -0.2, 6);
  bk.rotation.x = -PI / 2;
  // 星星冠
  for (let i = 0; i < 3; i++) {
    const c = pivot(head, (i - 1) * 0.05, 0.12, 0.02);
    c.rotation.z = (i - 1) * 0.35;
    cyl(c, 0.008, 0.008, 0.2, GOLD, 0, 0.1, 0, 4);
    starMesh(c, 0.045, glowMat(0xffe082, 1.2), 0, 0.22, 0, 0.02);
  }
  // 翼（金屬銀藍）
  const wings = [-1, 1].map((s) => {
    const w = ap(root, s * 0.28, 0.95, 0.02);
    bl(w, 0.07, 0.2, 0.34, metal(0x90caf9, { metalness: 0.6 }), s * 0.02, -0.12, 0.05);
    return { w, s };
  });
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.12, 0.5, 0);
    cyl(l, 0.03, 0.03, 0.46, 0x8d8d8d, 0, -0.23, 0, 6);
    for (const tx of [-1, 0, 1]) mbox(l, 0.03, 0.03, 0.14, 0x8d8d8d, tx * 0.04, -0.46, -0.05, 0.3);
    return l;
  });
  // 🦚 尾扇：13 條羽毛，每條有聖誕波波 + 金銀閃條
  const fan = ap(root, 0, 0.82, 0.35);
  fan.rotation.x = 0.28;
  const baubleCols = [0xe53935, GOLD, 0xcfd8dc, 0x1e88e5, 0xab47bc];
  const tinselG = glowMat(0xffd54f, 0.35, { metalness: 0.9, roughness: 0.2 });
  const tinselS = glowMat(0xe0f7fa, 0.3, { metalness: 0.9, roughness: 0.2 });
  const baubleMats = baubleCols.map((c) => glowMat(c, 0.35, { metalness: 0.6, roughness: 0.2 }));
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a = -1.35 + (i / (N - 1)) * 2.7;
    const f = pivot(fan);
    f.rotation.z = a;
    const L = 1.55 - Math.abs(a) * 0.2;
    const fe = slab(f, FEATHER, 0.03, 0, { key: 'santaFeather', bevel: 0.01, extra: metal(i % 2 ? TEAL : 0x26a69a, { metalness: 0.35, roughness: 0.35 }) });
    fe.scale.set(L, 1.9, 1);
    fe.rotation.z = PI / 2;
    mbox(f, 0.018, L * 0.9, 0.018, tinselG, 0.05, L * 0.47, -0.03, 0.3);
    mbox(f, 0.018, L * 0.85, 0.018, tinselS, -0.05, L * 0.45, -0.03, 0.3);
    bl(f, 0.13, 0.13, 0.07, baubleMats[i % 5], 0, L * 0.78, -0.04);
    bl(f, 0.05, 0.05, 0.03, metal(GOLD), 0, L * 0.78, -0.1);
    cyl(f, 0.03, 0.03, 0.05, metal(GOLD), 0, L * 0.78 + 0.14, -0.04, 6);
  }
  const shimmer = particles(fan, 18, { color: 0xfff59d, size: 0.1, r: 1.2, h: 1.4, y0: 0, speed: 0.2, swirl: 0.3 });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const fly = g.userData.flying;
    shimmer(t);
    [tinselG, tinselS].forEach((m, i) => (m.emissiveIntensity = 0.2 + 0.6 * Math.max(0, Math.sin(t * 3 + i * 1.7))));
    baubleMats.forEach((m, i) => (m.emissiveIntensity = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + i))));
    fan.rotation.z = Math.sin(t * 1.5) * 0.05;
    fan.scale.x = fly ? 0.5 : 1 - 0.35 * moving + Math.sin(t * 9) * 0.02;
    const flap = fly ? Math.sin(t * 13) * 0.9 : 0.05;
    wings.forEach(({ w, s }) => (w.rotation.z = s * Math.abs(flap)));
    legs.forEach((l, i) => (l.rotation.x = fly ? 0.9 : Math.sin(t * 10 + i * PI) * 0.5 * moving));
    neckP.rotation.x = Math.sin(t * 10) * 0.1 * moving + Math.sin(t * 1.2) * 0.05;
    neckP.rotation.y = Math.sin(t * 0.8) * 0.3 * (1 - moving);
    root.position.y = Math.abs(Math.sin(t * 10)) * 0.04 * moving;
    // 🦚 簽名動作：開屏！條尾擘到好大、震震震（彩球好光），轉一轉身俾大家睇
    const show = k < 0 ? 0 : bump(k, 0.02, 0.98);
    fan.scale.x *= 1 + show * 0.35;
    fan.scale.y = 1 + show * 0.2;
    fan.rotation.z += Math.sin(t * 40) * 0.025 * show;
    root.rotation.y = Math.sin(k * Math.PI * 2) * 0.6 * s;
    neckP.rotation.x -= show * 0.2;
    baubleMats.forEach((m) => (m.emissiveIntensity += show * 0.8));
    blink(eyes, t, 0.90);
  };
  g.userData.height = 2.2;
  g.userData.move = 'fly';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function stockingSeal() {
  const g = new THREE.Group();
  const root = ap(g);
  const SOCK = material(0xc62828, { roughness: 0.85 });
  const SOCK_G = fluffy(0x2e7d32);
  const KNIT_W = fluffy(WHITE);
  const SEAL = 0xa9b6bf;
  const st = pivot(root, 0, 0.12, 0);
  // 🧦 企直嘅聖誕襪：襪筒 + 向後嘅襪腳（綠色襪頭、襪踭）+ 綠白間條 + 雪花 + 白毛襪口
  mbox(st, 0.86, 1.05, 0.78, SOCK, 0, 0.72, 0, 0.4);
  const toe = ap(st, 0, 0.3, 0.3);
  mbox(toe, 0.84, 0.6, 0.9, SOCK, 0, 0, 0.22, 0.48);
  mbox(toe, 0.86, 0.56, 0.32, SOCK_G, 0, 0.0, 0.52, 0.48);
  mbox(st, 0.88, 0.4, 0.3, SOCK_G, 0, 0.36, -0.28, 0.45);
  for (const y of [0.62, 0.96]) {
    mbox(st, 0.88, 0.09, 0.8, SOCK_G, 0, y, 0, 0.3);
    mbox(st, 0.885, 0.035, 0.805, KNIT_W, 0, y, 0, 0.3);
  }
  for (const s of [-1, 1]) {
    const sf = pivot(st, s * 0.44, 0.79, 0);
    for (let k = 0; k < 3; k++) mbox(sf, 0.02, 0.2, 0.03, KNIT_W, 0, 0, 0, 0.3).rotation.x = (k * PI) / 3;
    const sf2 = pivot(st, s * 0.43, 0.3, 0.45);
    for (let k = 0; k < 3; k++) mbox(sf2, 0.02, 0.16, 0.03, KNIT_W, 0, 0, 0, 0.3).rotation.x = (k * PI) / 3;
  }
  const sf3 = pivot(st, 0, 0.79, -0.395);
  for (let k = 0; k < 3; k++) mbox(sf3, 0.2, 0.02, 0.03, KNIT_W, 0, 0, 0, 0.3).rotation.z = (k * PI) / 3;
  mbox(st, 1.0, 0.36, 0.92, KNIT_W, 0, 1.38, 0, 0.45);
  const loop = torus(st, 0.1, 0.025, glossy(0xc62828), 0.3, 1.6, 0.4);
  loop.rotation.y = PI / 2;
  holly(st, 1.1, -0.3, 1.45, -0.47, { berry: glowMat(0xff1744, 0.8) }).rotation.x = -1.2;
  const tag = box(st, 0.34, 0.13, 0.03, GOLD, 0.12, 1.36, -0.475, 0.3, { metalness: 0.7, roughness: 0.3 });
  tag.rotation.z = -0.08;
  // 拐杖糖 + 細禮物 喺襪口探出
  const cc = pivot(st, -0.3, 1.4, 0.22);
  cc.rotation.set(0.3, 0, 0.3);
  cyl(cc, 0.045, 0.045, 0.7, candyMat(1, 3), 0, 0.3, 0, 10);
  torus(cc, 0.1, 0.045, candyMat(3, 1), -0.1, 0.65, 0, PI);
  present(st, 0.26, 0.24, 0.24, 0x1e88e5, metal(0xcfd8dc), 0.3, 1.62, 0.22).rotation.set(0.25, 0.4, 0.2);
  // 海豹由襪口探頭
  const head = ap(st, 0, 1.78, -0.08);
  bl(head, 0.38, 0.34, 0.35, glossy(SEAL), 0, 0, 0);
  bl(head, 0.22, 0.14, 0.15, 0xdfe6ea, 0, -0.1, -0.25);
  for (let i = 0; i < 6; i++) bl(head, 0.03, 0.025, 0.02, 0x78909c, Math.cos(i * 2.3 + 1) * 0.3, 0.12 + (i % 3) * 0.06, 0.08 + Math.sin(i * 2.3 + 1) * 0.2);
  const eyes = liveEyes(head, 0.14, 0.06, -0.325, 0.22, { iris: 0x1a1a1a });
  bl(head, 0.065, 0.045, 0.045, glossy(NOSE), 0, -0.05, -0.39);
  blush(head, 0.22, -0.08, -0.3);
  whiskers(head, 0.08, -0.1, -0.38, 0.24, 0xeeeeee);
  bl(head, 0.05, 0.03, 0.03, 0xff8fab, 0, -0.17, -0.35);
  santaHat(head, 0.04, 0.28, 0.02, 0.66, { tilt: -0.35 });
  const flips = [-1, 1].map((s) => {
    const f = ap(st, s * 0.34, 1.55, -0.42);
    f.rotation.z = s * 0.4;
    bl(f, 0.2, 0.07, 0.13, glossy(SEAL), s * 0.08, 0, -0.03);
    return f;
  });
  const spark = particles(g, 12, { color: 0xffffff, size: 0.09, r: 1, h: 2.2, y0: 0.2, speed: 0.12, mode: 'fall' });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    root.position.y = Math.sin(t * 1.6) * 0.08;
    root.rotation.z = Math.sin(t * 1.2) * 0.05;
    root.rotation.x = Math.sin(t * 2.6) * 0.04 * (1 + moving);
    toe.rotation.x = Math.sin(t * (2.5 + moving * 3)) * 0.15;
    head.rotation.y = Math.sin(t * 0.8) * 0.4;
    head.rotation.z = Math.sin(t * 1.3) * 0.1;
    head.position.y = 1.78 + Math.max(0, Math.sin(t * 0.6)) * 0.08;
    flips.forEach((f, i) => (f.rotation.x = Math.sin(t * 4 + i * PI) * 0.35 * (0.3 + moving)));
    spark(t);
    // 🦭 簽名動作：拍手仔（兩隻鰭拍拍拍）再喺隻聖誕襪入面轉一個圈
    const clap = k < 0 ? 0 : bump(k, 0.02, 0.55);
    const spin = k < 0 ? 0 : smooth((k - 0.5) / 0.45);
    flips.forEach((f, i) => (f.rotation.z = (i ? 0.4 : -0.4) + (i ? -1 : 1) * Math.abs(Math.sin(t * 16)) * 0.8 * clap));
    root.rotation.y = spin * Math.PI * 2;
    head.rotation.x = clap * 0.25;
    blink(eyes, t, 1.80);
  };
  g.userData.height = 2.3;
  g.userData.move = 'swim';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

// ================= Legendary =================
function auroraReindeer() {
  const g = new THREE.Group();
  const root = ap(g);
  // 冰白毛（微微發藍光）+ 淡紫陰影
  const FUR = material(0xeef2fc, { emissive: 0x9fb4ff, emissiveIntensity: 0.14 });
  const FUR_D = material(0xcdd5f0, { emissive: 0x9fb4ff, emissiveIntensity: 0.1 });
  const SNOW = material(0xffffff, { roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.12 });
  const BY = 1.4;
  const hoofMat = glowMat(0x64ffda, 0.9);
  const legs = [[-0.3, -0.55], [0.3, -0.55], [-0.3, 0.6], [0.3, 0.6]].map(([x, z]) => {
    const hip = ap(root, x, BY - 0.25, z);
    mbox(hip, 0.3, 0.55, 0.34, FUR, 0, -0.2, 0, 0.42);
    mbox(hip, 0.19, 0.6, 0.21, FUR_D, 0, -0.68, 0, 0.42);
    bl(hip, 0.14, 0.07, 0.15, SNOW, 0, -0.9, 0);
    mbox(hip, 0.22, 0.14, 0.25, hoofMat, 0, -1.04, -0.01, 0.35);
    return hip;
  });
  const body = pivot(root, 0, BY, 0);
  mbox(body, 0.84, 0.74, 1.62, FUR, 0, 0, 0, 0.42);
  mbox(body, 0.68, 0.3, 1.25, SNOW, 0, -0.3, 0, 0.45);
  // 星空鞍布：深藍 + 銀星 + 金邊
  box(body, 0.9, 0.08, 0.8, 0x1a237e, 0, 0.38, 0.1, 0.3);
  for (const s of [-1, 1]) {
    box(body, 0.06, 0.42, 0.8, 0x1a237e, s * 0.45, 0.17, 0.1, 0.3);
    box(body, 0.07, 0.05, 0.82, GOLD, s * 0.46, -0.05, 0.1, 0.3, { metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 3; i++) starMesh(body, 0.06, glowMat(0xe1f5fe, 1.1), s * 0.49, 0.1 + (i % 2) * 0.12, -0.15 + i * 0.25, 0.02).rotation.y = (s * PI) / 2;
  }
  // 頸 + 白色鬆毛頸 + 銀鈴頸圈
  const neck = ap(root, 0, BY + 0.25, -0.7);
  neck.rotation.x = 0.5;
  mbox(neck, 0.42, 0.72, 0.44, FUR, 0, 0.25, 0, 0.42);
  for (let i = 0; i < 4; i++) bl(neck, 0.2 - i * 0.02, 0.14, 0.12, SNOW, 0, 0.02 + i * 0.14, -0.22);
  const col = torus(neck, 0.25, 0.04, metal(0x3949ab), 0, 0.1, 0);
  col.rotation.x = PI / 2;
  col.scale.set(1, 1.05, 1);
  const bells = [-0.6, 0, 0.6].map((a) => bell(neck, 0.06, Math.sin(a) * 0.26, 0.06, -Math.cos(a) * 0.26, metal(0xe3f2fd, { roughness: 0.15 })));
  const head = ap(neck, 0, 0.66, -0.1);
  head.rotation.x = -0.5;
  mbox(head, 0.5, 0.48, 0.56, FUR, 0, 0, 0, 0.42);
  mbox(head, 0.32, 0.26, 0.3, FUR_D, 0, -0.1, -0.32, 0.45);
  bl(head, 0.09, 0.08, 0.08, glowMat(0x40c4ff, 1.6), 0, -0.05, -0.48);
  const eyes = liveEyes(head, 0.12, 0.08, -0.285, 0.18, { iris: 0x26c6da, lash: 0x5c6bc0 });
  blush(head, 0.19, -0.05, -0.28, 0.9);
  bl(head, 0.12, 0.05, 0.12, SNOW, 0, 0.24, 0.02);
  for (const s of [-1, 1]) {
    const e = pivot(head, s * 0.27, 0.12, 0.08);
    e.rotation.z = -s * 1.1;
    mbox(e, 0.1, 0.3, 0.14, FUR, 0, 0.12, 0, 0.45);
    bl(e, 0.035, 0.1, 0.02, 0xd1c4e9, 0, 0.12, -0.07);
  }
  // 🌌 北極光鹿角：每節顏色唔同（綠 → 青 → 藍 → 紫）
  const AM = [0x1de9b6, 0x40c4ff, 0x7c4dff, 0xea80fc].map((c) => glowMat(c, 1.5));
  for (const s of [-1, 1]) {
    const a = pivot(head, s * 0.14, 0.22, 0.08);
    a.scale.setScalar(1.2);
    const main = [[0, 0, 0], [s * 0.12, 0.3, 0.05], [s * 0.2, 0.62, 0.15], [s * 0.28, 0.92, 0.1], [s * 0.42, 1.15, 0.2]];
    taper(a, main, 0.08, 0.035, AM[0], 18, 6);
    const P = new THREE.CatmullRomCurve3(main.map(V));
    [[0.3, 2, 0.32], [0.55, 1, 0.38], [0.75, 3, 0.3], [0.45, 2, 0.28]].forEach(([u, mi, len], k) => {
      const o = P.getPointAt(u);
      const dir = new THREE.Vector3(s * (k % 2 ? 0.5 : 0.25), 0.7, k % 2 ? 0.4 : -0.55).normalize();
      const e = o.clone().addScaledVector(dir, len);
      const mid = o.clone().lerp(e, 0.5).add(new THREE.Vector3(0, 0.04, 0));
      taper(a, [o, mid, e], 0.05, 0.02, AM[mi], 8, 5);
      bl(a, 0.045, 0.045, 0.045, glowMat(0xffffff, 1.5), e.x, e.y, e.z);
    });
  }
  // 極光帶：由鹿角後面飄出嚟
  const SEG = 28;
  const rg = new THREE.BufferGeometry();
  const rp = new Float32Array((SEG + 1) * 2 * 3);
  const rc = new Float32Array((SEG + 1) * 2 * 3);
  const idx = [];
  const c0 = new THREE.Color(0x3dffa0);
  const c1 = new THREE.Color(0x40c4ff);
  const c2 = new THREE.Color(0xb15cff);
  const tmp = new THREE.Color();
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG;
    if (u < 0.5) tmp.copy(c0).lerp(c1, u * 2);
    else tmp.copy(c1).lerp(c2, (u - 0.5) * 2);
    const fade = Math.pow(1 - u, 0.7) * Math.min(1, u * 6);
    for (let r = 0; r < 2; r++) {
      const k = (i * 2 + r) * 3;
      const f = fade * (r ? 0.25 : 1.8);
      rc[k] = tmp.r * f;
      rc[k + 1] = tmp.g * f;
      rc[k + 2] = tmp.b * f;
    }
    if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('color', new THREE.BufferAttribute(rc, 3));
  rg.setIndex(idx);
  const ribbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ribbon.frustumCulled = false;
  ribbon.userData.keep = true;
  g.add(ribbon);
  const updRibbon = (t) => {
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const x = Math.sin(u * 4 - t * 1.6) * 0.35 * u;
      const y = 2.9 - u * 0.9 + Math.sin(u * 6 - t * 2.2) * 0.18;
      const z = -0.6 + u * 3.4;
      const w = 0.25 + u * 0.75;
      for (let r = 0; r < 2; r++) {
        const k = (i * 2 + r) * 3;
        rp[k] = x;
        rp[k + 1] = y + r * w;
        rp[k + 2] = z;
      }
    }
    rg.attributes.position.needsUpdate = true;
  };
  const tail = ap(root, 0, BY + 0.2, 0.82);
  bl(tail, 0.13, 0.15, 0.12, fluffy(WHITE), 0, 0, 0.02);
  const stars = particles(g, 26, { color: 0xb2fff0, size: 0.11, r: 1.3, h: 3, y0: 0.1, speed: 0.15, swirl: 0.4 });
  const ring = glowRing(g, 1.6, 0x64ffda, 0.45);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 7, 0.55);
    root.position.y = Math.abs(Math.sin(t * 7)) * 0.05 * moving;
    neck.rotation.x = 0.5 + Math.sin(t * 1.1) * 0.04;
    head.rotation.y = Math.sin(t * 0.7) * 0.25 * (1 - moving);
    tail.rotation.x = Math.sin(t * 8) * 0.3;
    bells.forEach((b, i) => (b.rotation.x = Math.sin(t * 5 + i) * 0.3));
    AM.forEach((m, i) => (m.emissiveIntensity = 1 + 0.9 * (0.5 + 0.5 * Math.sin(t * 2 - i * 0.9))));
    hoofMat.emissiveIntensity = 0.6 + 0.5 * Math.sin(t * 3);
    ring.material.opacity = 0.35 + 0.15 * Math.sin(t * 2);
    updRibbon(t);
    stars(t);
    // 🦌 簽名動作：前腳一踢（好似要起飛）、甩頭，北極光鹿角同極光帶好光
    const kick = k < 0 ? 0 : bump(k, 0.1, 0.7);
    legs[0].rotation.x += kick * 1.1;
    legs[1].rotation.x += Math.max(0, kick - 0.3) * 0.8;
    root.rotation.x = kick * 0.15;
    neck.rotation.x -= kick * 0.25;
    head.rotation.z = Math.sin(t * 10) * 0.18 * s;
    AM.forEach((m) => (m.emissiveIntensity += s * 1.5));
    if (s > 0) updRibbon(t * (1 + s * 2));
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    blink(eyes, t, 0.50);
  };
  g.userData.height = 3.4;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function candyCaneNarwhal() {
  const g = new THREE.Group();
  const root = ap(g);
  const SKIN = 0xb9dde8;
  const BELLY = 0xf7fbff;
  const swimY = 0.85;
  const front = pivot(root, 0, swimY, 0);
  front.scale.x = 1.08;
  // 順滑身形（車床形）：圓鼻 → 胖身 → 收窄
  const rf = (u) => 0.6 * Math.pow(Math.sin(Math.min(1, u / 0.4) * PI / 2), 0.55) * (1 - 0.42 * Math.max(0, (u - 0.4) / 0.6));
  lathe(front, 28, -1.3, 0.95, rf, glossy(SKIN));
  bl(front, 0.48, 0.3, 0.95, BELLY, 0, -0.27, -0.3);
  for (let i = 0; i < 10; i++) {
    const z = -0.75 + i * 0.16;
    const r = rf((z + 1.3) / 2.25);
    const a = PI / 2 + (hash(i) - 0.5) * 1.4;
    bl(front, 0.05, 0.035, 0.05, 0x7fa9ba, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, z).rotation.z = a - PI / 2;
  }
  const eyes = liveEyes(front, 0.21, 0.1, -1.165, 0.19);
  for (const s of [-1, 1]) bl(front, 0.08, 0.05, 0.02, material(BLUSH, { roughness: 0.8 }), s * 0.3, -0.06, -1.12);
  tube(front, [[-0.07, -0.13, -1.235], [0, -0.17, -1.245], [0.07, -0.13, -1.235]], 0.012, 0x37474f, { seg: 8, radial: 3 });
  // 🍭 拐杖糖螺旋長角（微微發光）
  const horn = cone(front, 0.1, 1.9, candyMat(1, 6, { glow: 0.25 }), 0, 0.29, -2.18, 16);
  horn.rotation.x = -PI / 2 + 0.12;
  torus(front, 0.11, 0.04, metal(GOLD), 0, 0.18, -1.24);
  // 頭頂綠色蝴蝶結
  bow(front, 0.9, glossy(0x2e7d32), 0.22, 0.56, -0.5).rotation.set(-0.3, 0.4, 0.2);
  const mid = ap(front, 0, 0, 0.9);
  const rear = ap(mid, 0, 0, 0);
  lathe(rear, 12, -0.1, 0.85, (u) => 0.355 * (1 - u * 0.68), glossy(SKIN));
  // 🍬 薄荷糖尾鰭
  const fluke = ap(rear, 0, 0, 0.82);
  for (const s of [-1, 1]) {
    const pm = peppermint(fluke, 0.36, 0.08, s * 0.32, 0, 0.18);
    pm.rotation.set(0, s * 0.5, s * 0.25);
    pm.scale.set(1, 1, 0.75);
  }
  bl(fluke, 0.12, 0.08, 0.12, glossy(0xf06292), 0, 0, 0);
  const fins = [-1, 1].map((s) => {
    const f = ap(front, s * 0.52, -0.25, -0.5);
    const m = mbox(f, 0.32, 0.06, 0.18, candyMat(2, 1), s * 0.14, 0, 0, 0.4);
    m.rotation.y = s * -0.4;
    return { f, s };
  });
  // 三粒薄荷糖圍住轉
  const orbit = ap(root, 0, swimY + 0.3, -0.2);
  const pms = [0, 1, 2].map((i) => {
    const o = ap(orbit, Math.cos((i * PI * 2) / 3) * 1.2, 0, Math.sin((i * PI * 2) / 3) * 1.2);
    peppermint(o, 0.13, 0.06, 0, 0, 0).rotation.x = PI / 2;
    for (const s of [-1, 1]) cone(o, 0.06, 0.09, glossy(0xfff1f1), s * 0.17, 0, 0, 8).rotation.z = (s * PI) / 2;
    return o;
  });
  const spark = particles(g, 20, { color: 0xff9ec7, size: 0.1, r: 1.4, h: 1.8, y0: 0.3, speed: 0.2, swirl: 0.5 });
  const ring = glowRing(g, 1.6, 0xff80ab, 0.35);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const spd = 2.4 + moving * 2;
    mid.rotation.x = Math.sin(t * spd) * 0.1;
    rear.rotation.x = Math.sin(t * spd - 0.9) * 0.16;
    fluke.rotation.x = Math.sin(t * spd - 1.8) * 0.28;
    fins.forEach(({ f, s }) => (f.rotation.z = s * Math.sin(t * 2) * 0.3));
    root.position.y = Math.sin(t * 1.4) * 0.12;
    root.rotation.z = Math.sin(t * 0.9) * 0.05;
    orbit.rotation.y = t * 0.8;
    pms.forEach((o, i) => {
      o.position.y = Math.sin(t * 2 + i * 2) * 0.15;
      o.rotation.y = -t * 0.8;
      o.rotation.z = t * 2;
    });
    spark(t);
    // 🦄 簽名動作：打橫轉一個大圈（barrel roll），身邊啲薄荷糖轉得好快
    root.rotation.z += k < 0 ? 0 : smooth((k - 0.1) / 0.7) * Math.PI * 2;
    root.position.y += s * 0.25;
    orbit.rotation.y += s * t * 3;
    blink(eyes, t, 2.40);
  };
  g.userData.height = 1.8;
  g.userData.move = 'swim';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  g.userData.gait = 'swim';
  bakeAll(g);
  return g;
}

function nutcrackerBear() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0x6d4c41;
  const MUZ = 0xd7b899;
  const COAT = 0xc62828;
  const GOLDM = metal(GOLD);
  const BOOT = glossy(0x1a1a1a);
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.2, 0.95, 0);
    box(l, 0.26, 0.5, 0.28, 0xf5f5f5, 0, -0.22, 0, 0.35);
    mbox(l, 0.3, 0.5, 0.32, BOOT, 0, -0.65, 0, 0.3);
    mbox(l, 0.31, 0.05, 0.33, GOLDM, 0, -0.42, 0, 0.3);
    mbox(l, 0.3, 0.12, 0.42, BOOT, 0, -0.87, -0.06, 0.35);
    return l;
  });
  const body = ap(root, 0, 0.95, 0);
  box(body, 0.78, 0.86, 0.56, COAT, 0, 0.43, 0, 0.3);
  box(body, 0.8, 0.22, 0.58, COAT, 0, 0.0, 0, 0.3); // 衫腳
  mbox(body, 0.82, 0.1, 0.6, BOOT, 0, 0.1, 0, 0.3);
  mbox(body, 0.16, 0.13, 0.05, GOLDM, 0, 0.1, -0.31, 0.2);
  // 白色交叉帶
  for (const s of [-1, 1]) {
    const b = box(body, 0.1, 0.95, 0.04, WHITE, 0, 0.5, -0.29, 0.2);
    b.rotation.z = s * 0.62;
  }
  // 金鈕 + 金色肋條
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    bl(body, 0.035, 0.035, 0.025, GOLDM, s * 0.2, 0.35 + i * 0.16, -0.29);
    mbox(body, 0.1, 0.025, 0.02, GOLDM, s * 0.28, 0.35 + i * 0.16, -0.285, 0.3);
  }
  // 金肩章 + 流蘇
  for (const s of [-1, 1]) {
    mbox(body, 0.28, 0.08, 0.32, GOLDM, s * 0.42, 0.88, 0, 0.4);
    for (let i = 0; i < 5; i++) cyl(body, 0.018, 0.018, 0.12, GOLDM, s * 0.55, 0.8, -0.12 + i * 0.06, 5);
  }
  // 手：一隻拎住拐杖糖劍
  const arms = [-1, 1].map((s) => {
    const a = ap(body, s * 0.48, 0.82, 0);
    box(a, 0.22, 0.6, 0.24, COAT, 0, -0.26, 0, 0.35);
    mbox(a, 0.24, 0.08, 0.26, GOLDM, 0, -0.52, 0, 0.3);
    bl(a, 0.12, 0.12, 0.12, fluffy(WHITE), 0, -0.64, 0);
    return a;
  });
  const sw = pivot(arms[0], 0, -0.66, -0.02);
  sw.rotation.x = -0.6;
  mbox(sw, 0.24, 0.05, 0.05, GOLDM, 0, 0.0, 0, 0.3);
  cyl(sw, 0.035, 0.035, 0.16, GOLDM, 0, -0.08, 0, 8);
  const blade = cyl(sw, 0.04, 0.02, 0.85, candyMat(1, 4), 0, 0.45, 0, 10);
  blade.position.y = 0.45;
  // 頭
  const head = ap(body, 0, 1.18, -0.02);
  box(head, 0.62, 0.56, 0.56, FUR, 0, 0, 0, 0.4);
  box(head, 0.34, 0.2, 0.2, MUZ, 0, -0.08, -0.3, 0.42);
  bl(head, 0.07, 0.05, 0.05, glossy(NOSE), 0, -0.02, -0.4);
  const eyes = liveEyes(head, 0.13, 0.08, -0.285, 0.17);
  for (const s of [-1, 1]) {
    bl(head, 0.07, 0.07, 0.02, material(0xff5a6e, { roughness: 0.6 }), s * 0.22, -0.06, -0.28); // 紅面珠
    bl(head, 0.09, 0.09, 0.07, FUR, s * 0.27, 0.26, 0.02);
    bl(head, 0.05, 0.05, 0.03, MUZ, s * 0.27, 0.26, -0.03);
  }
  // 白鬍鬚
  for (const s of [-1, 1]) {
    const m = bl(head, 0.12, 0.05, 0.05, fluffy(WHITE), s * 0.1, -0.13, -0.4);
    m.rotation.z = s * -0.3;
  }
  // 會開合嘅下巴（有一排白牙）
  const jaw = ap(head, 0, -0.2, -0.12);
  box(jaw, 0.32, 0.14, 0.32, MUZ, 0, -0.04, -0.06, 0.35);
  for (let i = 0; i < 4; i++) box(jaw, 0.05, 0.05, 0.03, WHITE, (i - 1.5) * 0.065, 0.04, -0.21, 0.2);
  bl(jaw, 0.14, 0.12, 0.08, fluffy(WHITE), 0, -0.1, -0.15);
  // 士兵高帽 + 金帶 + 星章 + 紅羽毛 + 下巴帶
  const hat = pivot(head, 0, 0.3, 0.02);
  cyl(hat, 0.27, 0.29, 0.56, glossy(0x111111), 0, 0.28, 0, 20);
  for (const y of [0.04, 0.53]) torus(hat, y < 0.1 ? 0.29 : 0.27, 0.025, GOLDM, 0, y, 0).rotation.x = PI / 2;
  mbox(hat, 0.36, 0.05, 0.16, glossy(0x111111), 0, 0.0, -0.3, 0.3);
  starMesh(hat, 0.11, glowMat(0xffd54f, 0.7, { metalness: 0.6 }), 0, 0.3, -0.29, 0.04);
  const plume = ap(hat, 0, 0.56, 0);
  for (let i = 0; i < 3; i++) bl(plume, 0.06, 0.18, 0.06, fluffy(i === 1 ? WHITE : 0xe53935), (i - 1) * 0.06, 0.15 + (i === 1 ? 0.03 : 0), 0);
  tube(head, [[-0.29, 0.25, 0], [-0.25, -0.18, -0.05], [0, -0.3, -0.12], [0.25, -0.18, -0.05], [0.29, 0.25, 0]], 0.014, GOLD, { seg: 20, radial: 4 });
  const spark = particles(g, 16, { color: 0xffe082, size: 0.1, r: 1, h: 2.6, y0: 0.2, speed: 0.18 });
  const ring = glowRing(g, 1.3, 0xffd54f, 0.35);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    // 士兵步操：腳打直咁踢
    const sw2 = Math.sin(t * 8) * moving;
    legs.forEach((l, i) => (l.rotation.x = (i ? -1 : 1) * sw2 * 0.55));
    arms[1].rotation.x = sw2 * 0.6;
    arms[0].rotation.x = -0.25 - sw2 * 0.2;
    root.position.y = Math.abs(Math.sin(t * 8)) * 0.05 * moving;
    root.rotation.z = Math.sin(t * 1.3) * 0.02;
    // 下巴「咔咔」：每 1.5 秒開合兩次
    const ph = (t * 0.7) % 1;
    jaw.rotation.x = ph < 0.25 ? Math.abs(Math.sin(ph * 8 * PI)) * 0.5 : 0;
    head.rotation.y = Math.sin(t * 0.6) * 0.2 * (1 - moving);
    plume.rotation.z = Math.sin(t * 3) * 0.12;
    spark(t);
    ring.material.opacity = 0.28 + 0.1 * Math.sin(t * 2);
    // 🐻 簽名動作：原地踏步 + 敬禮，最後「咔咔咔」連環咬
    const march = k < 0 ? 0 : bump(k, 0.02, 0.6);
    const salute = k < 0 ? 0 : bump(k, 0.3, 0.98);
    legs.forEach((l, i) => (l.rotation.x += (i ? -1 : 1) * Math.sin(t * 8) * 0.7 * march));
    root.position.y += Math.abs(Math.sin(t * 8)) * 0.06 * march;
    arms[0].rotation.x += salute * 2.6;
    arms[0].rotation.z = -salute * 0.4;
    if (k > 0.65) jaw.rotation.x = Math.abs(Math.sin(t * 16)) * 0.5 * s;
    blink(eyes, t, 1.20);
  };
  g.userData.height = 3.05;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function starlightSwan() {
  const g = new THREE.Group();
  const root = ap(g);
  const W = 0xfdfdff;
  const SW = material(W, { roughness: 0.5, emissive: 0xfff8e1, emissiveIntensity: 0.2 });
  const SW2 = material(0xeef2ff, { roughness: 0.5, emissive: 0xfff8e1, emissiveIntensity: 0.16 });
  const GLOWG = glowMat(0xffe57f, 1.2);
  const body = pivot(root, 0, 0.72, 0.1);
  bl(body, 0.42, 0.36, 0.62, SW, 0, 0, 0);
  bl(body, 0.3, 0.26, 0.3, SW, 0, 0.12, 0.5);
  const tail = cone(body, 0.14, 0.3, W, 0, 0.32, 0.72, 8);
  tail.rotation.x = 1.1;
  // S 形長頸
  const neck = ap(root, 0, 0.82, -0.38);
  taper(neck, [[0, 0, 0.05], [0, 0.3, -0.12], [0, 0.62, -0.08], [0, 0.95, 0.05], [0, 1.18, 0.0]], 0.14, 0.08, SW, 18, 10);
  const head = pivot(neck, 0, 1.22, -0.06);
  bl(head, 0.14, 0.13, 0.18, SW, 0, 0, 0);
  const eyes = liveEyes(head, 0.08, 0.03, -0.115, 0.11, { iris: 0x5c6bc0, lash: 0x3949ab });
  blush(head, 0.1, -0.03, -0.13, 0.6);
  const bk = cone(head, 0.05, 0.2, glossy(0xff8f00), 0, -0.03, -0.24, 8);
  bk.rotation.x = -PI / 2 - 0.25;
  bl(head, 0.04, 0.04, 0.035, 0x212121, 0, 0.01, -0.16);
  // 星星皇冠
  const crown = pivot(head, 0, 0.12, 0.02);
  const cr = torus(crown, 0.08, 0.018, metal(GOLD), 0, 0, 0);
  cr.rotation.x = PI / 2;
  for (let i = 0; i < 5; i++) cone(crown, 0.02, 0.07, metal(GOLD), Math.cos((i / 5) * PI * 2) * 0.08, 0.04, Math.sin((i / 5) * PI * 2) * 0.08, 4);
  const starTop = ap(crown, 0, 0.17, 0);
  starMesh(starTop, 0.1, glowMat(0xfff59d, 2.2), 0, 0, 0, 0.05);
  // 翼：拱起嘅大翼 + 金光翼尖
  // 翼：一層層白羽毛扇開（向上向後拱起），外面幾條有金光翼尖
  const wings = [-1, 1].map((s) => {
    const w = ap(root, s * 0.34, 0.9, -0.05);
    const inner = pivot(w);
    inner.rotation.z = -s * 0.5;
    bl(inner, 0.08, 0.22, 0.4, SW, s * 0.02, 0.12, 0.12);
    for (let i = 0; i < 8; i++) {
      const f = pivot(inner, s * (0.01 + (i % 2) * 0.02), 0.05, 0.05 + i * 0.04);
      f.rotation.x = 1.35 + i * 0.22;
      const L = 1.15 - Math.abs(i - 2.5) * 0.08;
      const fe = slab(f, FEATHER, 0.03, 0, { plane: 'side', key: 'santaFeather', bevel: 0.012, extra: i % 2 ? SW : SW2 });
      fe.scale.set(L, 2.2, 1);
      if (i < 5) {
        const tip = slab(f, FEATHER, 0.035, 0, { plane: 'side', key: 'santaFeather', bevel: 0.012, extra: GLOWG });
        tip.scale.set(L * 0.32, 1.6, 1);
        tip.position.set(s * 0.012, 0, -L * 0.74);
      }
    }
    return { w, s };
  });
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.15, 0.42, 0.1);
    cyl(l, 0.035, 0.035, 0.36, 0x37474f, 0, -0.18, 0, 6);
    mbox(l, 0.16, 0.04, 0.2, 0x37474f, 0, -0.38, -0.05, 0.3);
    return l;
  });
  const dust = particles(g, 30, { color: 0xfff59d, size: 0.12, r: 1.3, h: 2.6, y0: 0.1, speed: 0.12, swirl: 0.3, mode: 'fall' });
  const ring = glowRing(g, 1.5, 0xffe082, 0.45);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const fly = g.userData.flying;
    const flap = fly ? Math.sin(t * 9) * 0.7 : Math.sin(t * 1.5) * 0.08;
    wings.forEach(({ w, s }) => (w.rotation.z = s * (0.1 + flap)));
    legs.forEach((l, i) => (l.rotation.x = fly ? 1 : Math.sin(t * 9 + i * PI) * 0.5 * moving));
    neck.rotation.x = Math.sin(t * 1.2) * 0.06 + (fly ? 0.3 : 0);
    neck.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - moving);
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.03 * moving;
    starTop.rotation.y = t * 2;
    GLOWG.emissiveIntensity = 0.9 + 0.6 * Math.sin(t * 2.5);
    ring.material.opacity = 0.35 + 0.12 * Math.sin(t * 2);
    dust(t);
    // 🦢 簽名動作：兩隻翼慢慢打開、優雅咁鞠躬，頭頂粒星好光
    const spread = k < 0 ? 0 : bump(k, 0.02, 0.98);
    const bow = k < 0 ? 0 : bump(k, 0.35, 0.85);
    wings.forEach(({ w, s: ws }) => (w.rotation.z += ws * spread * 0.9));
    neck.rotation.x += bow * 0.5;
    GLOWG.emissiveIntensity += s * 1.5;
    starTop.rotation.y += s * t * 4;
    blink(eyes, t, 0.30);
  };
  g.userData.height = 2.4;
  g.userData.move = 'fly';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

// ================= Mythic =================
function mistletoeMoose() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0x4e342e;
  const FUR_L = 0x6d4c41;
  const LEG = 0x8d6e63;
  const ANT = material(0xd7bf94, { roughness: 0.6 });
  const BY = 2.05;
  const legs = [[-0.45, -0.75], [0.45, -0.75], [-0.45, 0.8], [0.45, 0.8]].map(([x, z]) => {
    const l = ap(root, x, BY - 0.4, z);
    box(l, 0.36, 0.7, 0.4, FUR, 0, -0.25, 0, 0.35);
    box(l, 0.24, 0.95, 0.26, LEG, 0, -1.0, 0, 0.35);
    box(l, 0.28, 0.14, 0.3, 0x2b1d14, 0, -1.55, -0.02, 0.3);
    return l;
  });
  const body = pivot(root, 0, BY, 0);
  box(body, 1.3, 1.2, 2.3, FUR, 0, 0, 0, 0.35);
  box(body, 1.2, 0.5, 0.9, FUR, 0, 0.6, -0.6, 0.4); // 膊頭隆起
  // 紅金鞍布 + 雪花
  box(body, 1.38, 0.1, 1.1, RED_D, 0, 0.61, 0.35, 0.3);
  for (const s of [-1, 1]) {
    box(body, 0.07, 0.75, 1.1, RED_D, s * 0.69, 0.25, 0.35, 0.3);
    box(body, 0.08, 0.07, 1.12, GOLD, s * 0.7, -0.12, 0.35, 0.3, { metalness: 0.7, roughness: 0.3 });
    const sf = pivot(body, s * 0.74, 0.27, 0.35);
    for (let k = 0; k < 3; k++) mbox(sf, 0.02, 0.42, 0.05, glowMat(0xffffff, 0.5), 0, 0, 0, 0.3).rotation.x = (k * PI) / 3;
  }
  // 頸 + 頭
  const neck = ap(root, 0, BY + 0.35, -1.05);
  neck.rotation.x = 0.35;
  box(neck, 0.66, 0.9, 0.7, FUR, 0, 0.2, 0, 0.4);
  const head = ap(neck, 0, 0.75, -0.25);
  head.rotation.x = -0.35;
  box(head, 0.7, 0.66, 0.8, FUR_L, 0, 0, 0, 0.4);
  box(head, 0.56, 0.5, 0.55, FUR_L, 0, -0.12, -0.55, 0.42);
  bl(head, 0.3, 0.2, 0.18, FUR_L, 0, -0.18, -0.78);
  for (const s of [-1, 1]) bl(head, 0.05, 0.06, 0.03, NOSE, s * 0.1, -0.15, -0.95);
  const eyes = liveEyes(head, 0.18, 0.14, -0.405, 0.2);
  blush(head, 0.28, 0.0, -0.39);
  for (const s of [-1, 1]) {
    const e = pivot(head, s * 0.38, 0.2, 0.1);
    e.rotation.z = -s * 1.2;
    box(e, 0.14, 0.34, 0.2, FUR_L, 0, 0.14, 0, 0.45);
  }
  // 鬚 + 金鈴
  const dew = ap(head, 0, -0.38, -0.1);
  box(dew, 0.16, 0.35, 0.16, FUR, 0, -0.15, 0, 0.45);
  const dbell = bell(dew, 0.11, 0, -0.32, 0);
  // 🌿 巨型板角：塊板 + 尖 + 彩燈 + 會搖嘅槲寄生
  const lm = lightSet(1.6);
  const berryM = glowMat(0xf8fff0, 1.3);
  const bundles = [];
  // 板角外形（直接有尖）：x 向外、y 向上
  const PALM = [[0, 0], [0.4, -0.1], [0.8, -0.05], [1.1, 0.1], [1.4, 0.02], [1.32, 0.24], [1.52, 0.36], [1.28, 0.44], [1.4, 0.64], [1.12, 0.6], [1.12, 0.86], [0.92, 0.68], [0.84, 0.94], [0.66, 0.7], [0.5, 0.9], [0.4, 0.62], [0.22, 0.72], [0.18, 0.4], [0.05, 0.2]];
  for (const s of [-1, 1]) {
    const a = pivot(head, s * 0.3, 0.32, 0.12);
    a.rotation.z = s * 0.25;
    taper(a, [[0, 0, 0], [s * 0.18, 0.1, 0], [s * 0.35, 0.18, 0.02]], 0.09, 0.07, ANT, 6, 8);
    const palm = ap(a, s * 0.3, 0.15, 0.02);
    palm.scale.x = s; // 左邊鏡像
    palm.rotation.set(0.75, 0, 0);
    slab(palm, PALM, 0.09, 0, { key: 'moosePalm', bevel: 0.045, smooth: false, extra: ANT });
    const pts = [[0.15, 0.3, -0.1], [0.45, 0.55, -0.1], [0.8, 0.62, -0.1], [1.1, 0.5, -0.1], [1.3, 0.3, -0.1]];
    lightString(palm, pts, 9, lm, { r: 0.065, wireR: 0.015 });
    // 槲寄生（掛喺板角底邊，打直吊住）
    for (const [bx, by] of [[0.55, -0.02], [1.15, 0.08]]) {
      const b = ap(palm, bx, by, -0.04);
      b.rotation.x = -0.75;
      tube(b, [[0, 0, 0], [0, -0.12, 0], [0, -0.22, 0]], 0.01, 0xc62828, { seg: 4, radial: 3 });
      bow(b, 0.6, glossy(0xc62828), 0, 0, -0.02);
      for (let k = 0; k < 6; k++) {
        const lp = pivot(b, 0, -0.28, 0);
        lp.rotation.set(0, (k / 6) * PI * 2, 0);
        const l = slab(lp, LEAF, 0.025, 0x558b2f, { key: 'mistLeaf', bevel: 0.008 });
        l.scale.setScalar(0.24);
        l.rotation.z = -0.7 - (k % 2) * 0.4;
      }
      for (let k = 0; k < 5; k++) bl(b, 0.04, 0.04, 0.04, berryM, Math.cos(k * 1.3) * 0.06, -0.3 - (k % 2) * 0.05, Math.sin(k * 1.3) * 0.06);
      bundles.push(b);
    }
  }
  // 頸花環：綠圈 + 金波波 + 紅蝴蝶結
  const wreath = pivot(neck, 0, 0.0, 0);
  const wr = torus(wreath, 0.48, 0.13, fluffy(0x1b5e20), 0, 0, 0);
  wr.rotation.x = PI / 2 - 0.3;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const x = Math.cos(a) * 0.5;
    const zz = Math.sin(a) * 0.5;
    const y = -zz * Math.sin(0.3);
    if (i % 2) bl(wreath, 0.07, 0.07, 0.07, metal(i % 4 === 1 ? GOLD : 0xe53935), x, y + 0.08, zz * Math.cos(0.3));
    else holly(wreath, 0.6, x, y + 0.1, zz * Math.cos(0.3), { n: 2 });
  }
  bow(wreath, 1.6, glossy(0xc62828), 0, -0.05, -0.55).rotation.x = 0.3;
  const tail = ap(root, 0, BY + 0.4, 1.18);
  box(tail, 0.18, 0.24, 0.14, FUR, 0, 0, 0, 0.4);
  const spark = particles(g, 28, { color: 0xc6ff9e, size: 0.13, r: 1.8, h: 4.5, y0: 0.3, speed: 0.12, swirl: 0.35 });
  const ring = glowRing(g, 2.4, 0x76ff03, 0.35);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 5.5, 0.45);
    root.position.y = Math.abs(Math.sin(t * 5.5)) * 0.06 * moving;
    neck.rotation.x = 0.35 + Math.sin(t * 0.9) * 0.04;
    head.rotation.y = Math.sin(t * 0.6) * 0.18 * (1 - moving);
    bundles.forEach((b, i) => (b.rotation.z = Math.sin(t * 2.2 + i) * 0.25 + Math.sin(t * 5.5) * 0.15 * moving));
    dbell.rotation.z = Math.sin(t * 3) * 0.3;
    tail.rotation.x = Math.sin(t * 6) * 0.2;
    twinkle(lm, t, 2.6);
    berryM.emissiveIntensity = 1 + 0.6 * Math.sin(t * 3);
    ring.material.opacity = 0.28 + 0.1 * Math.sin(t * 1.8);
    spark(t);
    // 🫎 簽名動作：抬頭大叫一聲、搖晒對角（掛住啲寄生草同燈搖晒），彩燈閃晒
    const bellow = k < 0 ? 0 : bump(k, 0.05, 0.95);
    neck.rotation.x -= bellow * 0.4;
    head.rotation.z = Math.sin(t * 9) * 0.22 * bellow;
    bundles.forEach((b, i) => (b.rotation.z += Math.sin(t * 14 + i) * 0.4 * bellow));
    dbell.rotation.z += Math.sin(t * 18) * 0.6 * bellow;
    berryM.emissiveIntensity += bellow * 1.2;
    if (s > 0) twinkle(lm, t * 5, 2.6);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.6 : -0.6)));
    blink(eyes, t, 2.20);
  };
  g.userData.height = 4.9;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function sleighBellLeopard() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = material(0xf3ede2, { roughness: 0.8, emissive: 0xfff3e0, emissiveIntensity: 0.08 });
  const FUR_D = material(0xe3d8c6, { roughness: 0.85 });
  const CREAM = material(0xfffcf5, { roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.08 });
  const ROS = 0x55595e;
  const GOLDM = metal(GOLD, { emissive: 0x7a5200, emissiveIntensity: 0.7 });
  const VEL = material(0xb71c1c, { roughness: 0.8 });
  const BY = 0.82;
  // 粗短腳 + 大毛毛腳掌
  const legs = [[-0.25, -0.55], [0.25, -0.55], [-0.25, 0.55], [0.25, 0.55]].map(([x, z]) => {
    const l = ap(root, x, BY - 0.12, z);
    mbox(l, 0.27, 0.62, 0.3, FUR, 0, -0.27, 0, 0.45);
    bl(l, 0.17, 0.1, 0.2, CREAM, 0, -0.62, -0.04);
    return l;
  });
  const body = pivot(root, 0, BY, 0);
  mbox(body, 0.74, 0.62, 1.55, FUR, 0, 0, 0, 0.45);
  mbox(body, 0.6, 0.2, 1.25, CREAM, 0, -0.25, 0, 0.45);
  // 金心斑紋（深灰半圈 + 發光金點 = 「鈴鐺斑」）
  const rosette = (x, y, z, rx, ry, k = 1) => {
    const p = pivot(body, x, y, z);
    p.rotation.set(rx, ry, 0);
    p.scale.setScalar(k);
    torus(p, 0.065, 0.02, ROS, 0, 0, 0, PI * 1.6).rotation.z = hash(x * 9 + z * 5) * 6;
    bl(p, 0.04, 0.04, 0.018, GOLDM, 0, 0, 0);
  };
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) rosette(s * 0.375, 0.0 + (i % 2) * 0.15, -0.55 + i * 0.22, 0, (s * PI) / 2, 0.9 + (i % 3) * 0.12);
  for (let i = 0; i < 5; i++) rosette((i % 2 ? 0.15 : -0.15), 0.315, -0.5 + i * 0.25, PI / 2, 0);
  // 紅絨馬具（胸帶 + 背帶 + 腰帶）+ 金鈴
  const bells = [];
  const harness = pivot(body);
  mbox(harness, 0.78, 0.66, 0.14, VEL, 0, 0, -0.42, 0.35);
  mbox(harness, 0.16, 0.06, 1.3, VEL, 0, 0.32, 0, 0.3);
  mbox(harness, 0.78, 0.66, 0.12, VEL, 0, 0, 0.45, 0.35);
  for (const z of [-0.42, 0.45]) for (const s of [-1, 1]) mbox(harness, 0.79, 0.025, 0.15, GOLDM, 0, s * 0.33, z, 0.3);
  for (const z of [-0.42, 0.45]) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) bells.push(bell(harness, 0.065, s * 0.4, 0.1 - i * 0.15, z));
  for (let i = 0; i < 5; i++) bl(harness, 0.05, 0.05, 0.05, GOLDM, 0, 0.36, -0.55 + i * 0.27);
  // 頭：闊面、鬆毛面頰、細耳
  const head = ap(root, 0, BY + 0.36, -0.9);
  mbox(head, 0.62, 0.48, 0.52, FUR, 0, 0, 0, 0.45);
  for (const s of [-1, 1]) bl(head, 0.16, 0.13, 0.14, CREAM, s * 0.25, -0.12, -0.12); // 鬆毛面頰
  for (const s of [-1, 1]) bl(head, 0.1, 0.08, 0.08, CREAM, s * 0.07, -0.13, -0.28);
  bl(head, 0.07, 0.05, 0.04, CREAM, 0, -0.2, -0.27);
  const nose = cone(head, 0.055, 0.06, 0xf48fb1, 0, -0.07, -0.33, 3);
  nose.rotation.x = PI;
  const eyes = liveEyes(head, 0.14, 0.07, -0.265, 0.18, { iris: 0x4fc3f7 });
  blush(head, 0.22, -0.06, -0.26);
  whiskers(head, 0.13, -0.14, -0.34, 0.24, 0xffffff);
  for (const s of [-1, 1]) {
    const e = pivot(head, s * 0.22, 0.22, 0.06);
    e.rotation.z = -s * 0.45;
    bl(e, 0.09, 0.09, 0.05, FUR, 0, 0.04, 0);
    bl(e, 0.05, 0.055, 0.02, 0xffc1cf, 0, 0.03, -0.035);
    bl(e, 0.08, 0.085, 0.02, ROS, 0, 0.04, 0.03);
  }
  for (let i = 0; i < 5; i++) bl(head, 0.03, 0.012, 0.028, ROS, (i - 2) * 0.085, 0.24, 0.02 + (i % 2) * 0.08);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) bl(head, 0.02, 0.035, 0.02, ROS, s * (0.31), 0.05 - i * 0.09, 0.05 + i * 0.05);
  // 紅頸圈 + 大鈴
  const col = torus(head, 0.3, 0.05, VEL, 0, -0.27, 0.1);
  col.rotation.x = PI / 2 - 0.4;
  bells.push(bell(head, 0.09, 0, -0.33, -0.2));
  // 大鬆毛尾：深色圈 + 尾尖大金鈴
  const tail = ap(root, 0, BY + 0.1, 0.72);
  const tpts = [[0, 0, 0], [0, -0.1, 0.4], [0, 0.0, 0.8], [0, 0.3, 1.1], [0, 0.55, 1.15]];
  const tm = taper(tail, tpts, 0.17, 0.15, FUR, 20, 10);
  bl(tail, 0.16, 0.16, 0.16, FUR, 0, 0.56, 1.15);
  // 尾巴斑點：每圈 4 粒深色斑
  const nrm = new THREE.Vector3();
  for (const u of [0.2, 0.38, 0.56, 0.74, 0.9]) {
    const P = tm.userData.curve.getPointAt(u);
    const T = tm.userData.curve.getTangentAt(u);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
    for (let k = 0; k < 4; k++) {
      const a = k * (PI / 2) + u * 3;
      nrm.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(q);
      const r = 0.17 - u * 0.02;
      const rp = pivot(tail, P.x + nrm.x * r, P.y + nrm.y * r, P.z + nrm.z * r);
      rp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      torus(rp, 0.05, 0.016, ROS, 0, 0, 0, PI * 1.6).rotation.z = k * 1.7 + u * 5;
    }
  }
  const tipBell = bell(tail, 0.14, 0, 0.72, 1.16);
  const spark = particles(g, 22, { color: 0xffd740, size: 0.11, r: 1.2, h: 2, y0: 0.2, speed: 0.22, swirl: 0.6 });
  const snow = particles(g, 16, { color: 0xe3f2fd, size: 0.1, r: 1.4, h: 2.4, y0: 0.1, speed: 0.1, mode: 'fall' });
  const ring = glowRing(g, 1.6, 0xffd740, 0.4);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 9, 0.55);
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.05 * moving;
    head.rotation.y = Math.sin(t * 0.8) * 0.25 * (1 - moving);
    head.rotation.z = Math.sin(t * 1.1) * 0.06;
    tail.rotation.y = Math.sin(t * 1.6) * 0.35;
    tail.rotation.x = Math.sin(t * 2.2) * 0.1;
    bells.forEach((b, i) => (b.rotation.z = Math.sin(t * (6 + moving * 8) + i) * 0.35));
    tipBell.rotation.x = Math.sin(t * 3) * 0.3;
    ring.material.opacity = 0.3 + 0.12 * Math.sin(t * 2.4);
    spark(t);
    snow(t);
    // 🐆 簽名動作：伏低擰屁股 → 撲出去，身上啲鈴叮叮噹噹
    const crouch = k < 0 ? 0 : bump(k, 0.02, 0.55);
    const leap = k < 0 ? 0 : bump(k, 0.45, 0.8);
    root.position.y += leap * 0.45 - crouch * 0.08 * (1 - leap);
    root.position.z = -leap * 0.45;
    root.rotation.x = -crouch * 0.12 + leap * 0.3;
    root.rotation.y = Math.sin(t * 22) * 0.07 * crouch * (k < 0.45 ? 1 : 0);
    if (leap > 0) legs.forEach((l, i) => (l.rotation.x = (i < 2 ? 1 : -0.9) * leap));
    bells.forEach((b, i) => (b.rotation.z += Math.sin(t * 25 + i) * 0.5 * s));
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    blink(eyes, t, 1.60);
  };
  g.userData.height = 1.85;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

function northStarPhoenix() {
  const g = new THREE.Group();
  const root = ap(g);
  const CORE = glowMat(0xff8f00, 0.45);
  const HOT = glowMat(0xffd54f, 0.7);
  const FL = [0xff3d00, 0xff6d00, 0xff9100, 0xffc400, 0xffea00].map((c) => glowMat(c, 0.7));
  const STARM = glowMat(0xfffde7, 1.6);
  const body = pivot(root, 0, 0.95, 0);
  bl(body, 0.34, 0.38, 0.5, CORE, 0, 0, 0);
  bl(body, 0.24, 0.28, 0.22, HOT, 0, -0.04, -0.3);
  const head = ap(root, 0, 1.45, -0.28);
  bl(head, 0.24, 0.22, 0.24, CORE, 0, 0, 0);
  const eyes = liveEyes(head, 0.1, 0.04, -0.225, 0.14, { iris: 0xff6f00 });
  const bk = cone(head, 0.06, 0.18, metal(GOLD), 0, -0.04, -0.3, 6);
  bk.rotation.x = -PI / 2 - 0.2;
  // 火焰冠
  for (let i = 0; i < 5; i++) {
    const c = pivot(head, (i - 2) * 0.05, 0.15, 0.05);
    c.rotation.set(0.4, PI / 2, PI / 2 - 0.25 + (i - 2) * 0.2);
    const f = slab(c, FLAME, 0.03, 0, { key: 'phxFlame', bevel: 0.01, extra: FL[2 + (i % 3)] });
    f.scale.set(0.38 - Math.abs(i - 2) * 0.06, 0.6, 1);
  }
  // ⭐ 北極星：4 角大星 + 光環
  const ns = ap(root, 0, 2.25, -0.2);
  for (const ry of [0, PI / 2]) {
    const sm = slab(ns, STAR4, 0.04, 0, { key: 'santaStar4', bevel: 0.02, smooth: false, extra: STARM });
    sm.scale.set(0.38, 0.38, 1);
    sm.rotation.y = ry;
  }
  const halo = torus(ns, 0.3, 0.015, glowMat(0xfff59d, 1.6), 0, 0, 0);
  halo.userData.keep = true;
  // 🔥 火焰星翼：每隻 6 條火焰羽毛，尖端有細星
  const wings = [-1, 1].map((s) => {
    const w = ap(root, s * 0.28, 1.1, 0.0);
    for (let i = 0; i < 6; i++) {
      const f = pivot(w);
      f.rotation.set(0, s > 0 ? -0.15 - i * 0.12 : PI + 0.15 + i * 0.12, 0.55 - i * 0.2);
      const L = 0.9 + i * 0.12 - (i > 3 ? (i - 3) * 0.2 : 0);
      const fe = slab(f, FLAME, 0.04, 0, { key: 'phxFlame', bevel: 0.01, extra: FL[Math.min(4, i)] });
      fe.scale.set(L, 1.3, 1);
      starMesh(f, 0.08, STARM, L * 1.12, 0.05, 0, 0.03);
    }
    return { w, s };
  });
  // 長尾：三條火焰帶 + 星
  const tail = ap(root, 0, 0.85, 0.4);
  [-1, 0, 1].forEach((k) => {
    const pts = [[0, 0, 0], [k * 0.15, -0.15, 0.45], [k * 0.35, -0.1, 0.95], [k * 0.45, 0.15, 1.35]];
    taper(tail, pts, 0.08, 0.02, FL[k === 0 ? 1 : 3], 14, 6);
    starMesh(tail, 0.12, STARM, k * 0.46, 0.18, 1.4, 0.03).rotation.y = PI / 2;
  });
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.12, 0.6, 0);
    cyl(l, 0.035, 0.035, 0.4, metal(GOLD), 0, -0.2, 0, 6);
    for (const tx of [-1, 0, 1]) mbox(l, 0.03, 0.03, 0.12, metal(GOLD), tx * 0.04, -0.4, -0.05, 0.3);
    return l;
  });
  const embers = particles(g, 36, { color: 0xffab40, size: 0.13, r: 1.2, h: 3, y0: 0.2, speed: 0.4, swirl: 1.2 });
  const ring = glowRing(g, 1.7, 0xff6d00, 0.5);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const fly = g.userData.flying;
    const flap = fly ? Math.sin(t * 10) * 0.6 : Math.sin(t * 2) * 0.12;
    wings.forEach(({ w, s }) => (w.rotation.z = s * (0.25 + flap)));
    legs.forEach((l, i) => (l.rotation.x = fly ? 1 : Math.sin(t * 10 + i * PI) * 0.5 * moving));
    root.position.y = (fly ? 0 : 0.05 + Math.sin(t * 2) * 0.05) + Math.abs(Math.sin(t * 10)) * 0.03 * moving;
    head.rotation.y = Math.sin(t * 0.9) * 0.3 * (1 - moving);
    tail.rotation.x = Math.sin(t * 2.3) * 0.1;
    tail.rotation.y = Math.sin(t * 1.7) * 0.15;
    ns.rotation.y = t * 1.5;
    ns.scale.setScalar(1 + Math.sin(t * 4) * 0.1);
    FL.forEach((m, i) => (m.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 6 + i * 1.3)));
    STARM.emissiveIntensity = 1.4 + 0.6 * Math.sin(t * 4);
    ring.material.opacity = 0.4 + 0.15 * Math.sin(t * 5);
    embers(t);
    // 🔥 簽名動作：飛高、兩隻翼完全打開、轉一個圈，北極星同火焰爆光
    const rise = k < 0 ? 0 : bump(k, 0.02, 0.98);
    root.position.y += rise * 0.6;
    root.rotation.y = k < 0 ? 0 : smooth((k - 0.2) / 0.6) * Math.PI * 2;
    wings.forEach(({ w, s: ws }) => (w.rotation.z = ws * (0.25 + rise * 0.9 + Math.sin(t * 12) * 0.25 * rise)));
    STARM.emissiveIntensity += rise * 2;
    FL.forEach((m) => (m.emissiveIntensity += rise * 0.8));
    ns.scale.multiplyScalar(1 + rise * 0.5);
    blink(eyes, t, 2.70);
  };
  g.userData.height = 2.6;
  g.userData.move = 'fly';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

// ================= Eternal =================
function grandYuleMammoth() {
  const g = new THREE.Group();
  const root = ap(g);
  const FUR = 0x86583a;
  const FUR_D = 0x5e3c27;
  const FUR_L = 0xa87a55;
  const IVORY = material(0xfff6e0, { roughness: 0.35 });
  const GOLDM = metal(GOLD);
  const lm = lightSet(1.7);
  const BY = 2.6;
  // 腳 + 長毛 + 金腳環
  const legs = [[-0.75, -1.0], [0.75, -1.0], [-0.75, 1.05], [0.75, 1.05]].map(([x, z]) => {
    const l = ap(root, x, BY - 0.6, z);
    box(l, 0.72, 2.0, 0.76, FUR_D, 0, -0.95, 0, 0.35);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      box(l, 0.16, 0.5, 0.12, FUR, Math.cos(a) * 0.36, -0.55 - (i % 2) * 0.1, Math.sin(a) * 0.38, 0.4).rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15);
    }
    torus(l, 0.4, 0.05, GOLDM, 0, -1.65, 0).rotation.x = PI / 2;
    for (let i = 0; i < 4; i++) bl(l, 0.06, 0.06, 0.06, GOLDM, Math.cos((i / 4) * PI * 2 + 0.8) * 0.43, -1.72, Math.sin((i / 4) * PI * 2 + 0.8) * 0.43);
    box(l, 0.78, 0.14, 0.82, 0x3e2a1c, 0, -1.92, 0, 0.3);
    return l;
  });
  const body = pivot(root, 0, BY, 0);
  box(body, 2.3, 2.1, 3.2, FUR, 0, 0, 0, 0.42);
  box(body, 2.0, 0.6, 1.4, FUR, 0, 1.0, -0.9, 0.45); // 膊頭隆起
  // 長毛裙：身底一圈毛條
  const skirt = pivot(body);
  for (let i = 0; i < 36; i++) {
    const side = Math.floor(i / 9);
    const u = ((i % 9) + 0.5) / 9 - 0.5;
    const [x, z, ry] = side === 0 ? [-1.16, u * 3.1, 0] : side === 1 ? [1.16, u * 3.1, 0] : side === 2 ? [u * 2.2, -1.6, PI / 2] : [u * 2.2, 1.6, PI / 2];
    const f = box(skirt, 0.14, 0.75 + hash(i) * 0.25, 0.32, i % 3 ? FUR : FUR_L, x, -0.95, z, 0.4);
    f.rotation.y = ry;
  }
  // 紅金鞍 + 流蘇
  const saddle = pivot(body, 0, 1.05, 0.25);
  box(saddle, 2.45, 0.16, 2.1, RED_D, 0, 0, 0, 0.3);
  for (const s of [-1, 1]) {
    box(saddle, 0.08, 1.1, 2.1, RED_D, s * 1.22, -0.5, 0, 0.3);
    box(saddle, 0.09, 0.1, 2.12, GOLD, s * 1.23, -1.0, 0, 0.3, { metalness: 0.7, roughness: 0.3 });
    box(saddle, 0.09, 0.1, 2.12, GOLD, s * 1.23, 0.05, 0, 0.3, { metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 8; i++) cyl(saddle, 0.035, 0.05, 0.22, GOLDM, s * 1.25, -1.15, -0.9 + i * 0.26, 6);
    starMesh(saddle, 0.25, glowMat(0xffe082, 0.9, { metalness: 0.5 }), s * 1.27, -0.48, 0, 0.04).rotation.y = (s * PI) / 2;
  }
  // 🎄 背脊聖誕樹：三層 + 雪 + 波波 + 金銀花 + 彩燈 + 金星
  const tree = pivot(saddle, 0, 0.08, 0.05);
  cyl(tree, 0.35, 0.42, 0.3, RED, 0, 0.15, 0, 14);
  torus(tree, 0.4, 0.04, GOLDM, 0, 0.27, 0).rotation.x = PI / 2;
  cyl(tree, 0.12, 0.12, 0.3, 0x5d4037, 0, 0.4, 0, 8);
  const tiers = [[1.05, 1.0, 0.95], [0.82, 0.9, 1.55], [0.58, 0.8, 2.1], [0.34, 0.6, 2.55]];
  tiers.forEach(([r, h, y]) => {
    cone(tree, r, h, material(0x1b6e35, { roughness: 0.7 }), 0, y, 0, 10);
    cone(tree, r * 0.55, h * 0.3, fluffy(WHITE), 0, y + h * 0.36, 0, 10);
  });
  const ornCols = [0xe53935, GOLD, 0x1e88e5, 0xcfd8dc, 0xab47bc];
  for (let i = 0; i < 16; i++) {
    const tier = tiers[i % 3];
    const a = i * 2.39;
    const hh = -tier[1] * 0.3 + hash(i) * tier[1] * 0.35;
    const rr = tier[0] * (0.5 - hh / tier[1]) * 0.95 + 0.06;
    bl(tree, 0.085, 0.085, 0.085, metal(ornCols[i % 5], { roughness: 0.18 }), Math.cos(a) * rr, tier[2] + hh, Math.sin(a) * rr);
  }
  // 金銀花（螺旋）+ 彩燈（螺旋）
  const spiral = (turns, off, r0, r1, y0, y1) => Array.from({ length: 22 }, (_, i) => {
    const u = i / 21;
    const a = off + u * turns * PI * 2;
    const r = r0 + (r1 - r0) * u + 0.04;
    return [Math.cos(a) * r, y0 + (y1 - y0) * u, Math.sin(a) * r];
  });
  tube(tree, spiral(2.5, 0, 0.95, 0.2, 0.6, 2.6), 0.03, glowMat(0xffd54f, 0.4, { metalness: 0.8, roughness: 0.3 }), { seg: 90, radial: 4 });
  lightString(tree, spiral(2.5, PI, 0.95, 0.22, 0.75, 2.7), 22, lm, { r: 0.07 });
  const treeStar = ap(tree, 0, 3.05, 0);
  const STARM = glowMat(0xffe57f, 2.2);
  for (const ry of [0, PI / 2]) starMesh(treeStar, 0.3, STARM, 0, 0, 0, 0.08).rotation.y = ry;
  // 🎁 禮物堆
  const gifts = [[0.85, 0.65, 0.65, 0xe53935, GOLD, -0.75, 0.33, 0.6], [0.6, 0.5, 0.55, 0x1e88e5, 0xcfd8dc, 0.8, 0.25, 0.7], [0.55, 0.55, 0.5, 0x43a047, 0xe53935, 0.75, 0.28, -0.6], [0.5, 0.4, 0.5, 0xab47bc, GOLD, -0.75, 0.2, -0.65], [0.4, 0.35, 0.4, GOLD, 0xe53935, -0.6, 0.83, 0.55]];
  gifts.forEach(([w, h, d, c, r, x, y, z], i) => present(saddle, w, h, d, c, metal(r), x, y + 0.08, z).rotation.y = (i - 2) * 0.25);
  // 身兩邊掛彩燈（波浪）
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 9 }, (_, i) => [s * 1.29, -0.05 - Math.abs(Math.sin((i / 8) * PI * 3)) * 0.35, -1.45 + i * 0.36]);
    lightString(body, pts, 14, lm, { r: 0.08 });
  }
  // 頭
  const head = ap(root, 0, BY + 0.55, -1.8);
  box(head, 1.5, 1.5, 1.3, FUR, 0, 0, 0, 0.42);
  bl(head, 0.6, 0.45, 0.6, fluffy(FUR_L), 0, 0.78, 0.05); // 頭頂毛
  for (let i = 0; i < 5; i++) box(head, 0.12, 0.35, 0.12, FUR_L, (i - 2) * 0.12, 1.05, 0.0, 0.4).rotation.z = (i - 2) * 0.25;
  const eyes = liveEyes(head, 0.34, 0.08, -0.655, 0.32);
  blush(head, 0.52, -0.12, -0.65, 1.6);
  for (const s of [-1, 1]) {
    const e = ap(head, s * 0.78, 0.1, 0.15);
    box(e, 0.14, 0.7, 0.6, FUR_D, 0, -0.1, 0, 0.4);
  }
  // 額頭花環 + 蝴蝶結
  const wr = torus(head, 0.5, 0.11, fluffy(0x1b5e20), 0, 0.8, 0);
  wr.rotation.x = PI / 2;
  for (let i = 0; i < 10; i++) bl(head, 0.075, 0.075, 0.075, metal(i % 2 ? GOLD : 0xe53935), Math.cos((i / 10) * PI * 2) * 0.5, 0.9, Math.sin((i / 10) * PI * 2) * 0.5);
  bow(head, 1.6, glossy(0xc62828), 0, 0.82, -0.58);
  // 象牙：彎彎 + 金環 + 彩燈
  for (const s of [-1, 1]) {
    const pts = [[s * 0.42, -0.45, -0.5], [s * 0.62, -1.05, -0.95], [s * 0.7, -1.2, -1.65], [s * 0.45, -0.75, -2.15], [s * 0.2, -0.35, -2.05]];
    const tm = taper(head, pts, 0.17, 0.05, IVORY, 28, 10);
    for (const u of [0.2, 0.45]) {
      const P = tm.userData.curve.getPointAt(u);
      const T = tm.userData.curve.getTangentAt(u);
      const r = torus(head, 0.17 - u * 0.12, 0.035, GOLDM, P.x, P.y, P.z);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
    }
    const lp = [];
    for (let i = 0; i <= 14; i++) {
      const u = 0.15 + (i / 14) * 0.7;
      const P = tm.userData.curve.getPointAt(u);
      const a = i * 1.3;
      const r = 0.2 - u * 0.12;
      lp.push([P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, P.z]);
    }
    lightString(head, lp, 8, lm, { r: 0.055, wireR: 0.01 });
  }
  // 象鼻：四節（會捲）+ 金環 + 尖端細鈴
  let seg = ap(head, 0, -0.45, -0.66);
  const trunk = [seg];
  const tw = [0.46, 0.38, 0.3, 0.24];
  for (let i = 0; i < 4; i++) {
    box(seg, tw[i], 0.5, tw[i], FUR, 0, -0.22, 0, 0.42);
    if (i % 2 === 0) torus(seg, tw[i] * 0.55, 0.04, GOLDM, 0, -0.38, 0).rotation.x = PI / 2;
    if (i < 3) {
      seg = ap(seg, 0, -0.45, 0);
      trunk.push(seg);
    }
  }
  const tbell = bell(seg, 0.11, 0, -0.5, 0);
  const tail = ap(root, 0, BY + 0.4, 1.62);
  box(tail, 0.18, 0.7, 0.18, FUR_D, 0, -0.3, 0, 0.4);
  bow(tail, 1, glossy(0xc62828), 0, -0.1, 0.1).rotation.y = PI;
  const snow = particles(g, 40, { color: 0xffffff, size: 0.16, r: 3, h: 6.5, y0: 0.3, speed: 0.08, swirl: 0.25, mode: 'fall' });
  const gold = particles(g, 30, { color: 0xffd740, size: 0.16, r: 2.4, h: 6, y0: 0.2, speed: 0.2, swirl: 0.6 });
  const ring = glowRing(g, 3.6, 0xffd740, 0.45);
  const ring2 = glowRing(g, 2.6, 0xff5252, 0.25);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 4, 0.35);
    root.position.y = Math.abs(Math.sin(t * 4)) * 0.08 * moving;
    root.rotation.z = Math.sin(t * 2) * 0.02 * moving;
    head.rotation.x = Math.sin(t * 0.8) * 0.04;
    head.rotation.y = Math.sin(t * 0.5) * 0.12 * (1 - moving);
    trunk.forEach((s, i) => (s.rotation.x = -0.12 - Math.sin(t * 1.4 - i * 0.5) * 0.18 - i * 0.06));
    tbell.rotation.z = Math.sin(t * 3) * 0.4;
    tail.rotation.z = Math.sin(t * 2.5) * 0.25;
    twinkle(lm, t, 2.5);
    treeStar.rotation.y = t * 1.2;
    STARM.emissiveIntensity = 1.8 + 0.8 * Math.sin(t * 3);
    ring.material.opacity = 0.35 + 0.12 * Math.sin(t * 1.6);
    ring2.rotation.z = t * 0.3;
    snow(t);
    gold(t);
    // 🦣 簽名動作：舉高象鼻吹喇叭（鼻尖個鈴搖晒），聖誕樹頂粒星爆光
    const toot = k < 0 ? 0 : bump(k, 0.05, 0.95);
    trunk.forEach((sg, i) => (sg.rotation.x = sg.rotation.x * (1 - toot) + (0.35 + i * 0.12 + Math.sin(t * 9 - i) * 0.05) * toot));
    head.rotation.x += toot * 0.15;
    tbell.rotation.z += Math.sin(t * 20) * 0.6 * toot;
    STARM.emissiveIntensity += toot * 2.5;
    treeStar.rotation.y += toot * t * 4;
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.5 : -0.5)));
    blink(eyes, t, 0.80);
  };
  g.userData.height = 6.9;
  g.userData.move = 'walk';
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  bakeAll(g);
  return g;
}

export const SANTA_MODELS = {
  'Jingle Pup': jinglePup,
  'Cocoa Kitten': cocoaKitten,
  'Frosty Hamster': frostyHamster,
  'Peppermint Piglet': peppermintPiglet,
  'Holly Hedgehog': hollyHedgehog,
  'Mitten Bunny': mittenBunny,
  'Ribbon Fox': ribbonFox,
  'Snowglobe Owl': snowglobeOwl,
  'Elf Otter': elfOtter,
  'Gingerbread Goat': gingerbreadGoat,
  'Tinsel Peacock': tinselPeacock,
  'Stocking Seal': stockingSeal,
  'Aurora Reindeer': auroraReindeer,
  'Candy Cane Narwhal': candyCaneNarwhal,
  'Nutcracker Bear': nutcrackerBear,
  'Starlight Swan': starlightSwan,
  'Mistletoe Moose': mistletoeMoose,
  'Sleigh Bell Leopard': sleighBellLeopard,
  'North Star Phoenix': northStarPhoenix,
  'Grand Yule Mammoth': grandYuleMammoth,
};
