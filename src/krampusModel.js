// 😈 KRAMPUS 嘅 3D 樣（Issue #33，小朋友 2026-12-06 俾咗張圖：「make the design of the krampus the same as this pic」）
// 張圖：Lego／方塊款 —— 紅色斗篷帽（白毛邊）、黑色塊面 + 發黃光嘅嬲眼、頭頂兩粒紅白薄荷糖角（掛金鈴）、
// 紅色長袍（綠色 + 金色花紋片、金雪花、心口紅色蝴蝶結、啡色皮帶）、金色膊頭（紅寶石）、黑手套（金袖口、金鈴）、
// 紅白間條（拐杖糖）腳、背後好長嘅紅披風（白毛邊，飄起）
// 2026-12-09 Issue #37「make the krampus more cooler」：張圖每樣嘢都保留，再加：
//   彎彎大拐杖糖角（角尖發火光）+ 角根薄荷糖、黃眼拖住火光尾、發光鋸齒嘴、帽簷壓低（眼喺陰影入面發光）、
//   長袍發光符文裂紋、皮帶掛鐵鏈（金鈴／拐杖糖鈎，會搖）、一袋發光煤炭、金尖刺膊甲、手套發光爪、
//   一隻手揸樺樹枝（birch switch）、一隻手拖住鐵鏈 + 詛咒聖誕波（會擺）、圍住佢轉嘅詛咒聖誕波、
//   腳底黑煙圈 + 火星飄上天、破爛披風（深紅內襯 + 背後發光符文）、呼吸 + 嚇人嘅待機動畫
// 用法：const k = buildKrampusModel(); k.g（面向 -z）、k.animate(t, moving)、k.eyes、k.eyeM（發光物料）、k.cape
//   短片將 k.eyeM.emissiveIntensity 設做 ≥ 5 → 「嬲爆模式」8 秒（眼、火光最光）
// Snowy Bunker 版：buildKrampusRig()（面向 +z）+ krampusFx(rig, t, moving)，見 src/bunker/monsterModels.js 嘅 FAM.krampus
// 效能：冇影、全部用發光物料（靠 Bloom），短片版先至有一粒細 PointLight
import * as THREE from 'three';

const PI = Math.PI;
const std = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...extra });
const glow = (c, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
const RED = std(0xc62828);
const RED2 = std(0x8e1616);
const LINING = std(0x3a0808, { roughness: 0.9 }); // 披風內襯（深紅黑）
const WHITE = std(0xf5f5f5, { roughness: 0.8 });
const GOLD = std(0xffc61a, { metalness: 0.6, roughness: 0.28, emissive: 0x6d4c00, emissiveIntensity: 0.4 });
const GREEN = std(0x2e9e3e);
const BLACK = std(0x141414, { roughness: 0.4 });
const IRON = std(0x2b2b30, { metalness: 0.7, roughness: 0.35 });
const BROWN = std(0x6d4c2f);
const BIRCH = std(0xe8e0d0, { roughness: 0.9 }); // 樺樹枝（白皮）
const BIRCH2 = std(0x3e2f25, { roughness: 0.9 });
const SACK = std(0x8d6e4a, { roughness: 1 });
const CURSE = std(0x2a0838, { metalness: 0.7, roughness: 0.2 }); // 詛咒聖誕波（深紫）
const EMBER = glow(0xff6d00, 2.6); // 符文裂紋、角尖、火光
const HOT = glow(0xffc400, 3); // 最熱嘅芯
const CURSE_GLOW = glow(0xff1744, 2.4);
const GEM = glow(0xff1744, 1.8);
const SMOKE = new THREE.MeshBasicMaterial({ color: 0x120404, transparent: true, opacity: 0.3, depthWrite: false });
let trailM = null;
function trailMat() {
  if (trailM) return trailM;
  // 眼尾火光：左邊實、右邊淡（canvas 漸變）
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,220,120,0.8)');
  gr.addColorStop(1, 'rgba(255,120,0,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  trailM = new THREE.MeshBasicMaterial({ color: 0xffd54f, map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  return trailM;
}
const EMBER_PTS = new THREE.PointsMaterial({ color: 0xff8f00, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ICO = new THREE.IcosahedronGeometry(1, 0);
const CONE4 = new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4);

function box(parent, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const b = new THREE.Mesh(BOX, m);
  b.scale.set(w, h, d);
  b.position.set(x, y, z);
  b.rotation.set(rx, ry, rz);
  parent.add(b);
  return b;
}
function shape(parent, geo, m, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const b = new THREE.Mesh(geo, m);
  b.scale.set(sx, sy, sz);
  b.position.set(x, y, z);
  b.rotation.set(rx, ry, rz);
  parent.add(b);
  return b;
}
function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
// 一舊方塊由 a 去 b（用嚟砌彎角、鐵鏈、樹枝）
const _up = new THREE.Vector3(0, 1, 0);
function beam(parent, a, b, w, m, d = w) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mesh = new THREE.Mesh(BOX, m);
  mesh.scale.set(w, len, d);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(_up, dir.normalize());
  parent.add(mesh);
  return mesh;
}
// 薄荷糖（紅白旋渦）：一塊圓餅，正反兩面貼 canvas 紋
let pepTex = null;
function peppermintTex() {
  if (pepTex) return pepTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#ffffff' : '#e53935';
    x.beginPath();
    x.moveTo(64, 64);
    x.arc(64, 64, 62, (i / 8) * PI * 2, ((i + 1) / 8) * PI * 2 + 0.15);
    x.closePath();
    x.fill();
  }
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(64, 64, 10, 0, PI * 2);
  x.fill();
  pepTex = new THREE.CanvasTexture(c);
  pepTex.colorSpace = THREE.SRGBColorSpace;
  return pepTex;
}
let pepM = null;
// 金色雪花紋（貼喺綠片上面）
function snowflake(parent, x, y, z, s = 0.22, m = GOLD) {
  const g = pivot(parent, x, y, z);
  for (let k = 0; k < 3; k++) box(g, s, 0.04, 0.03, m, 0, 0, 0, 0, 0, (k / 3) * PI);
  return g;
}
// 金鈴（圓頂 + 細芯）
function bell(parent, x, y, z, s = 1) {
  shape(parent, ICO, GOLD, x, y, z, 0.1 * s, 0.11 * s, 0.1 * s);
  box(parent, 0.16 * s, 0.04 * s, 0.16 * s, GOLD, x, y - 0.08 * s, z);
  shape(parent, ICO, BLACK, x, y - 0.12 * s, z, 0.035 * s);
}
// 鐵鏈：由 pivot 向下 n 節（一節打橫一節打直，好似真鏈）
function chain(parent, n, link = 0.13, m = IRON) {
  for (let i = 0; i < n; i++) box(parent, i % 2 ? 0.035 : 0.09, link, i % 2 ? 0.09 : 0.035, m, 0, -link * (i + 0.5) * 0.9, 0);
  return -link * n * 0.9;
}
// 拐杖糖鈎
function caneHook(parent, y) {
  for (let i = 0; i < 3; i++) box(parent, 0.07, 0.1, 0.07, i % 2 ? WHITE : RED, 0, y - 0.05 - i * 0.1, 0);
  box(parent, 0.07, 0.07, 0.07, RED, 0.06, y - 0.33, 0);
  box(parent, 0.07, 0.1, 0.07, WHITE, 0.12, y - 0.28, 0);
}
// 詛咒聖誕波：深紫亮面 + 發光裂紋腰帶 + 金蓋
function cursedOrnament(parent, x, y, z, s = 0.2) {
  const o = pivot(parent, x, y, z);
  shape(o, ICO, CURSE, 0, 0, 0, s);
  box(o, s * 2.05, s * 0.22, s * 2.05, CURSE_GLOW, 0, 0, 0, 0, PI / 4, 0);
  box(o, s * 0.22, s * 1.9, s * 0.22, CURSE_GLOW, 0, 0, s * 0.82);
  box(o, s * 0.7, s * 0.3, s * 0.7, GOLD, 0, s * 1.0, 0);
  box(o, s * 0.2, s * 0.3, s * 0.2, GOLD, 0, s * 1.3, 0);
  return o;
}

// ===== 主體：面向 +z（Bunker 用呢個）=====
// 回傳 { g, r }；r = { body, head, armL, armR, legL, legR, legs, eyes, capeSegs, chains, flail, switchP, orbit, orbs, smoke, embers }（全部係 Group／Points，唔好放 Mesh：Bunker 會 merge 走）
export function buildKrampusRig({ light = false } = {}) {
  if (!pepM) pepM = new THREE.MeshStandardMaterial({ map: peppermintTex(), roughness: 0.3 });
  const g = new THREE.Group();
  const r = { legs: [], capeSegs: [], chains: [], orbs: [] };

  // ---- 冇腳（Issue #38 小朋友：「make the krampus dont have legs like the krampus from the first photo」）----
  // 張圖：長袍下面收窄變一條紅白拐杖糖間條嘅「鬼尾」，佢係飄住嘅。legL／legR 留返空 pivot（舊動畫 code 照用得）
  for (const s of [-1, 1]) {
    const l = pivot(g, s * 0.34, 1.5, 0);
    r.legs.push(l);
    r[s < 0 ? 'legL' : 'legR'] = l;
  }

  // ---- 長袍身（上身闊，V 形）----
  const body = pivot(g, 0, 1.5, 0);
  r.body = body;
  box(body, 1.3, 1.75, 0.8, RED, 0, 0.87, 0);
  box(body, 1.5, 0.62, 0.9, RED, 0, 1.45, 0); // 心口（闊啲）
  // 下擺：前面開叉見到間條腳；尾部破爛
  for (const s of [-1, 1]) {
    box(body, 0.5, 0.95, 0.88, RED, s * 0.42, -0.25, 0);
    box(body, 0.1, 0.95, 0.9, GOLD, s * 0.19, -0.25, 0); // 金邊
    box(body, 0.52, 0.12, 0.92, WHITE, s * 0.42, -0.72, 0); // 白毛邊
    for (let k = 0; k < 3; k++) box(body, 0.14, 0.22 + ((k + (s > 0 ? 1 : 0)) % 3) * 0.12, 0.06, RED2, s * (0.25 + k * 0.17), -0.86 - ((k + (s > 0 ? 1 : 0)) % 3) * 0.06, -0.38); // 後面破布條
  }
  // 下擺中間補返（以前開叉見到腳）
  box(body, 0.36, 0.95, 0.86, RED, 0, -0.25, 0);
  box(body, 0.38, 0.12, 0.9, WHITE, 0, -0.72, 0);
  // 👻 鬼尾：一節節收窄、向後彎、紅白拐杖糖間條，尾尖白毛 + 破布條（會擺）
  const tail = pivot(body, 0, -0.78, 0);
  r.tail = tail;
  let seg = tail;
  const TN = 7; // 尾有幾多節
  for (let i = 0; i < TN; i++) {
    const k = i / (TN - 1);
    const w = 1.3 * (1 - k * 0.72);
    const d = 0.86 * (1 - k * 0.6);
    const sp = pivot(seg, 0, i ? -0.27 : 0, 0);
    sp.rotation.x = i ? 0.2 + k * 0.16 : 0; // 越落越向後彎（好似張圖咁拖去後面）
    box(sp, w, 0.27, d, i % 2 ? WHITE : RED, 0, -0.13, 0);
    if (i % 2 === 0 && i > 0) box(sp, w * 0.35, 0.28, 0.04, GOLD, 0, -0.13, d / 2 + 0.01); // 前面金帶
    r.tailSegs = r.tailSegs || [];
    r.tailSegs.push(sp);
    seg = sp;
  }
  // 尾尖：白毛 + 三條破布條（發少少火光邊）
  box(seg, 0.42, 0.18, 0.4, WHITE, 0, -0.34, 0);
  for (let k = 0; k < 3; k++) box(seg, 0.1, 0.32 + (k % 2) * 0.14, 0.06, k === 1 ? RED2 : RED, (k - 1) * 0.13, -0.55 - (k % 2) * 0.07, 0);
  shape(seg, ICO, EMBER, 0, -0.5, 0.18, 0.05);

  // 綠色 + 金色花紋片 + 金雪花
  for (const s of [-1, 1]) {
    box(body, 0.32, 1.5, 0.06, GREEN, s * 0.42, 0.7, 0.42);
    box(body, 0.05, 1.5, 0.07, GOLD, s * 0.6, 0.7, 0.42);
    box(body, 0.05, 1.5, 0.07, GOLD, s * 0.25, 0.7, 0.42);
    for (let k = 0; k < 3; k++) snowflake(body, s * 0.42, 0.25 + k * 0.45, 0.46);
  }
  // 🔥 發光符文裂紋：心口中間鋸齒、兩邊腰、背後
  const crack = (pts, z, w = 0.05) => {
    for (let i = 0; i < pts.length - 1; i++) beam(body, new THREE.Vector3(pts[i][0], pts[i][1], z), new THREE.Vector3(pts[i + 1][0], pts[i + 1][1], z), w, EMBER, 0.03);
  };
  crack([[0, 1.15], [0.08, 0.95], [-0.07, 0.75], [0.06, 0.55], [-0.02, 0.32]], 0.41);
  crack([[-0.3, 1.6], [0, 1.35], [0.15, 1.05], [-0.2, 0.75], [0.1, 0.4]], -0.41, 0.07);
  crack([[0.25, 1.5], [0.4, 1.25]], -0.41);
  for (const s of [-1, 1]) {
    const side = (pts) => {
      for (let i = 0; i < pts.length - 1; i++) beam(body, new THREE.Vector3(s * 0.66, pts[i][1], pts[i][0]), new THREE.Vector3(s * 0.66, pts[i + 1][1], pts[i + 1][0]), 0.03, EMBER, 0.05);
    };
    side([[0.1, 1.2], [-0.1, 0.95], [0.12, 0.7], [-0.05, 0.45]]);
  }
  // 皮帶 + 金扣（中間一粒火光寶石）
  box(body, 1.36, 0.18, 0.86, BROWN, 0, 0.2, 0);
  box(body, 0.32, 0.28, 0.06, GOLD, 0, 0.2, 0.44);
  box(body, 0.14, 0.14, 0.04, HOT, 0, 0.2, 0.48, 0, 0, PI / 4);
  // ⛓️ 皮帶掛鐵鏈（會搖）：金鈴 / 拐杖糖鈎
  [[-0.5, 0.36, 5, 'bell'], [0.52, 0.36, 4, 'cane'], [0.66, 0.0, 6, 'bell'], [-0.66, -0.1, 4, 'cane']].forEach(([x, z, n, end]) => {
    const c = pivot(body, x, 0.12, z);
    const y = chain(c, n);
    if (end === 'bell') bell(c, 0, y - 0.1, 0, 1.2);
    else caneHook(c, y);
    r.chains.push(c);
  });
  // 🪨 一袋發光煤炭（左邊屁股後面）
  const sack = pivot(body, -0.7, 0.05, -0.32);
  sack.rotation.z = 0.15;
  box(sack, 0.5, 0.55, 0.42, SACK, 0, -0.1, 0);
  box(sack, 0.36, 0.16, 0.3, SACK, 0, 0.24, 0);
  box(sack, 0.4, 0.06, 0.34, BROWN, 0, 0.16, 0); // 繩
  for (let i = 0; i < 4; i++) shape(sack, ICO, i % 2 ? BLACK : EMBER, (i - 1.5) * 0.09, 0.36 + (i % 2) * 0.04, (i % 2 ? 0.04 : -0.04), 0.08);
  // 心口紅蝴蝶結
  const bow = pivot(body, 0, 1.38, 0.46);
  for (const s of [-1, 1]) {
    box(bow, 0.34, 0.24, 0.08, RED2, s * 0.2, 0, 0, 0, 0, -s * 0.25);
    box(bow, 0.12, 0.3, 0.06, RED2, s * 0.08, -0.25, 0, 0, 0, -s * 0.3);
  }
  box(bow, 0.14, 0.14, 0.1, GOLD, 0, 0, 0.02);
  // 金尖刺膊甲 + 紅寶石
  for (const s of [-1, 1]) {
    box(body, 0.6, 0.24, 0.95, GOLD, s * 0.72, 1.78, 0);
    box(body, 0.46, 0.18, 0.8, GOLD, s * 0.8, 1.6, 0);
    box(body, 0.62, 0.06, 0.97, RED2, s * 0.72, 1.67, 0);
    shape(body, OCTA_G(), GEM, s * 0.78, 1.82, 0.42, 0.12);
    for (const z of [-0.25, 0.2]) shape(body, CONE4, GOLD, s * 0.9, 2.08, z, 0.09, 0.42, 0.09, 0, 0, -s * 0.5);
  }

  // ---- 手（黑手套 + 發光爪、金袖口、金鈴）----
  for (const s of [-1, 1]) {
    const a = pivot(body, s * 0.9, 1.6, 0);
    box(a, 0.38, 0.95, 0.42, RED, 0, -0.45, 0);
    box(a, 0.44, 0.14, 0.48, WHITE, 0, -0.9, 0);
    box(a, 0.42, 0.12, 0.46, GOLD, 0, -1.0, 0);
    box(a, 0.4, 0.4, 0.44, BLACK, 0, -1.26, 0);
    for (let f = 0; f < 3; f++) {
      box(a, 0.09, 0.2, 0.1, BLACK, (f - 1) * 0.12, -1.52, 0.1);
      shape(a, CONE4, EMBER, (f - 1) * 0.12, -1.69, 0.12, 0.04, 0.16, 0.04, PI, 0, 0); // 爪尖
    }
    bell(a, s * 0.24, -1.02, 0);
    r[s < 0 ? 'armL' : 'armR'] = a;
  }
  // 🌿 右手：樺樹枝（一紮，紅絲帶 + 金箍）
  const sw = pivot(r.armR, 0, -1.3, 0.05);
  sw.rotation.x = 0.9;
  r.switchP = sw;
  box(sw, 0.2, 0.32, 0.2, BIRCH, 0, 0, 0);
  box(sw, 0.24, 0.08, 0.24, RED2, 0, -0.08, 0);
  box(sw, 0.23, 0.05, 0.23, GOLD, 0, 0.08, 0);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * PI * 2;
    const tip = new THREE.Vector3(Math.cos(ang) * 0.3, -1.35 - (i % 2) * 0.2, Math.sin(ang) * 0.3);
    beam(sw, new THREE.Vector3(Math.cos(ang) * 0.05, -0.1, Math.sin(ang) * 0.05), tip, 0.035, i % 3 ? BIRCH : BIRCH2);
    const mid = tip.clone().multiplyScalar(0.6);
    beam(sw, mid, mid.clone().add(new THREE.Vector3(Math.cos(ang + 0.6) * 0.18, -0.2, Math.sin(ang + 0.6) * 0.18)), 0.02, BIRCH2);
  }
  // ⛓️ 左手：鐵鏈拖住詛咒聖誕波（流星錘，會擺）
  const fl = pivot(r.armL, 0, -1.4, 0.1);
  r.flail = fl;
  const fy = chain(fl, 7, 0.15);
  const ball = cursedOrnament(fl, 0, fy - 0.3, 0, 0.3);
  for (let i = 0; i < 6; i++) {
    const v = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0.7, 0.7, 0.7]][i];
    shape(ball, CONE4, GOLD, v[0] * 0.3, v[1] * 0.3, v[2] * 0.3, 0.07, 0.24, 0.07).quaternion.setFromUnitVectors(_up, new THREE.Vector3(...v).normalize());
  }

  // ---- 頭：紅斗篷帽（白毛邊、尖帽頂）+ 黑面 + 黃眼 ----
  const head = pivot(body, 0, 2.2, 0.05);
  r.head = head;
  box(head, 0.98, 0.92, 0.98, RED, 0, 0.1, -0.05);
  box(head, 0.78, 0.36, 0.74, RED, 0, 0.64, -0.1);
  box(head, 0.46, 0.3, 0.5, RED, 0, 0.84, -0.32, -0.35, 0, 0); // 尖帽頂（向後）
  box(head, 0.74, 0.64, 0.1, BLACK, 0, -0.02, 0.45); // 黑面
  box(head, 0.92, 0.18, 0.26, RED, 0, 0.36, 0.46, 0.25, 0, 0); // 帽簷壓低 → 眼喺陰影發光
  box(head, 1.0, 0.14, 0.12, WHITE, 0, 0.46, 0.56); // 帽邊白毛
  for (const s of [-1, 1]) box(head, 0.14, 0.82, 0.12, WHITE, s * 0.45, 0.0, 0.5);
  box(head, 1.5, 0.24, 1.1, WHITE, 0, -0.44, 0.0); // 頸毛領
  // 嬲眼（斜）+ 白熱芯 + 火光眼尾
  r.eyes = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.17, 0.12, 0.51);
    e.rotation.z = s * 0.38;
    box(e, 0.24, 0.1, 0.04, EYE_M(), 0, 0, 0);
    box(e, 0.1, 0.04, 0.05, HOT, s * 0.02, -0.01, 0.005);
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.09), trailMat());
    tr.position.set(s * 0.4, 0.02, 0.0);
    tr.rotation.set(0, s * 0.25, 0);
    if (s < 0) tr.scale.x = -1;
    e.add(tr);
    return e;
  });
  // 發光鋸齒嘴（獰笑）
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.075;
    const y = -0.2 + Math.abs(i - 3) * 0.025;
    box(head, 0.06, i % 2 ? 0.07 : 0.11, 0.03, EMBER, x, y + (i % 2 ? 0.02 : 0), 0.51);
  }
  // 🍬 角：角根一粒薄荷糖（掛金鈴）+ 好大嘅彎彎拐杖糖角，角尖發火光
  for (const s of [-1, 1]) {
    const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 20), [WHITE, pepM, pepM]);
    pep.rotation.set(PI / 2, 0, 0);
    pep.position.set(s * 0.55, 0.55, 0.05);
    head.add(pep);
    bell(head, s * 0.62, 0.12, 0.15, 1.1);
    box(head, 0.04, 0.15, 0.04, GOLD, s * 0.62, 0.28, 0.15);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.4, 0.72, -0.05),
      new THREE.Vector3(s * 0.85, 1.0, -0.15),
      new THREE.Vector3(s * 1.15, 1.45, -0.2),
      new THREE.Vector3(s * 1.1, 1.95, -0.1),
      new THREE.Vector3(s * 1.28, 2.38, 0.1),
    ]);
    const N = 11;
    let prev = curve.getPoint(0);
    for (let i = 1; i <= N; i++) {
      const p = curve.getPoint(i / N);
      const w = 0.3 - (i / N) * 0.19;
      beam(head, prev, p, w, i % 2 ? WHITE : RED, w);
      prev = p;
    }
    const tan = curve.getTangent(1);
    const tip = shape(head, CONE4, EMBER, 0, 0, 0, 0.1, 0.36, 0.1);
    tip.position.copy(prev).addScaledVector(tan, 0.15);
    tip.quaternion.setFromUnitVectors(_up, tan);
    shape(head, ICO, HOT, prev.x, prev.y, prev.z, 0.08);
    // 角中間掛一粒金鈴
    const mid = curve.getPoint(0.4);
    box(head, 0.03, 0.2, 0.03, GOLD, mid.x, mid.y - 0.2, mid.z);
    bell(head, mid.x, mid.y - 0.38, mid.z, 0.9);
  }

  // ---- 披風（背後，好長，破爛尾，深紅內襯，背後發光符文）----
  const cape = pivot(body, 0, 1.95, -0.46);
  r.cape = cape;
  let parent = cape;
  for (let i = 0; i < 5; i++) {
    const seg = pivot(parent, 0, i === 0 ? 0 : -0.55, 0);
    const w = 1.5 + i * 0.18;
    box(seg, w, 0.57, 0.06, RED, 0, -0.27, -0.03);
    box(seg, w - 0.1, 0.57, 0.03, LINING, 0, -0.27, 0.02);
    for (const s of [-1, 1]) box(seg, 0.12, 0.57, 0.1, WHITE, s * (w / 2 + 0.02), -0.27, 0);
    r.capeSegs.push(seg);
    parent = seg;
  }
  // 背後符文（火光雪花 + 圈）
  const rune = pivot(r.capeSegs[1], 0, -0.4, -0.08);
  snowflake(rune, 0, 0, 0, 0.75, EMBER);
  for (let k = 0; k < 8; k++) box(rune, 0.3, 0.04, 0.03, EMBER, Math.cos((k / 8) * PI * 2) * 0.48, Math.sin((k / 8) * PI * 2) * 0.48, 0, 0, 0, (k / 8) * PI * 2 + PI / 2);
  // 破爛尾：唔同長度嘅布條 + 白毛
  const last = r.capeSegs[4];
  const lw = 1.5 + 4 * 0.18;
  for (let k = 0; k < 7; k++) {
    const len = 0.15 + ((k * 37) % 5) * 0.08;
    box(last, lw / 7 - 0.03, len, 0.06, RED, -lw / 2 + (k + 0.5) * (lw / 7), -0.55 - len / 2, -0.03);
    box(last, lw / 7 - 0.03, 0.08, 0.09, WHITE, -lw / 2 + (k + 0.5) * (lw / 7), -0.55 - len, -0.03);
  }

  // ---- 光環：圍住佢轉嘅詛咒聖誕波 ----
  const orbit = pivot(g, 0, 2.3, 0);
  r.orbit = orbit;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    const o = cursedOrnament(orbit, Math.cos(a) * 1.8, (i % 2) * 0.5, Math.sin(a) * 1.8, 0.24);
    o.userData.y0 = o.position.y;
    r.orbs.push(o);
  }
  // 腳底黑煙圈
  const smoke = pivot(g, 0, 0.15, 0);
  r.smoke = smoke;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    shape(smoke, ICO, SMOKE, Math.cos(a) * 1.0, 0.05 + (i % 3) * 0.08, Math.sin(a) * 1.0, 0.35 + (i % 3) * 0.1, 0.22 + (i % 2) * 0.1, 0.35, 0, a, 0);
  }
  // 🔥 火星飄上天（位置由 krampusFx 計）
  const N = 40;
  const pos = new Float32Array(N * 3);
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  eg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 4);
  const embers = new THREE.Points(eg, EMBER_PTS);
  embers.frustumCulled = false;
  g.add(embers);
  r.embers = embers;

  if (light) {
    const l = new THREE.PointLight(0xff5722, 4, 6, 1.6);
    l.position.set(0, 1.3, 1.3);
    g.add(l);
    r.light = l;
  }
  g.position.y = 0.75; // 冇腳：成隻飄高少少，鬼尾唔會插落地
  return { g, r };
}
let octa = null;
function OCTA_G() {
  return octa || (octa = new THREE.OctahedronGeometry(1, 0));
}
let eyeMat = null;
function EYE_M() {
  return eyeMat || (eyeMat = glow(0xffd600, 3));
}

// 動畫（兩個版本共用）：披風飄、鐵鏈搖、流星錘擺、樹枝抽動、詛咒波轉、煙圈、火星、發光閃
// 唔郁手腳頭（Bunker 自己有 animateMonster；短片用 buildKrampusModel 嘅 animate）
let lastFxT = -1;
export function krampusFx(r, t, moving = 0, rage = 0) {
  const mv = moving;
  r.capeSegs.forEach((s, i) => {
    s.rotation.x = 0.1 + i * 0.035 + mv * (0.1 + i * 0.03) + Math.sin(t * 2.4 - i * 0.6) * (0.03 + i * 0.018);
    s.rotation.z = Math.sin(t * 1.3 - i * 0.5) * 0.03 * (i + 1) * 0.3;
  });
  r.chains.forEach((c, i) => {
    c.rotation.z = Math.sin(t * 2.2 + i * 1.7) * (0.18 + mv * 0.2);
    c.rotation.x = Math.sin(t * 1.6 + i) * 0.1 + mv * 0.35;
  });
  if (r.flail) {
    r.flail.rotation.x = 0.15 + Math.sin(t * 1.8) * 0.35;
    r.flail.rotation.z = Math.cos(t * 1.8) * 0.25;
  }
  if (r.switchP) r.switchP.rotation.z = Math.sin(t * 9) * Math.max(0, Math.sin(t * 0.9)) * 0.12; // 間中「嗖嗖」抽動
  if (r.orbit) {
    r.orbit.rotation.y = t * 0.9;
    r.orbs.forEach((o, i) => {
      o.position.y = o.userData.y0 + Math.sin(t * 2 + i * 1.3) * 0.18;
      o.rotation.y = t * 2 + i;
    });
  }
  if (r.smoke) r.smoke.rotation.y = -t * 0.5;
  // 👻 鬼尾：好似火焰／布咁一節節擺（郁緊就拖後啲）
  r.tailSegs?.forEach((sp, i) => {
    sp.rotation.z = Math.sin(t * 2.1 - i * 0.7) * (0.04 + i * 0.025);
    sp.rotation.x = (i ? 0.2 + (i / 6) * 0.16 : 0) + mv * 0.12 + Math.sin(t * 1.7 - i * 0.5) * 0.04; // 正數 = 向後拖
  });
  // 共用嘢（物料、火星 geometry）每個時間只計一次
  if (t === lastFxT) return;
  lastFxT = t;
  EYE_M().emissiveIntensity = rage ? 5 + Math.sin(t * 12) * 0.6 : 2.6 + Math.sin(t * 4) * 0.8;
  EMBER.emissiveIntensity = 2.2 + Math.sin(t * 5.3) * 0.5 + Math.sin(t * 13.1) * 0.3 + rage * 1.5;
  HOT.emissiveIntensity = 2.6 + Math.sin(t * 7) * 0.6 + rage;
  CURSE_GLOW.emissiveIntensity = 2 + Math.sin(t * 3) * 0.8;
  trailMat().opacity = 0.65 + Math.sin(t * 6) * 0.25;
  if (r.embers) {
    const p = r.embers.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const life = (t * (0.35 + (i % 5) * 0.06) + i * 0.137) % 1;
      const a = i * 2.4 + t * 0.6 + life * 2;
      const rad = 0.6 + ((i * 7) % 10) * 0.12 + life * 0.4;
      p.setXYZ(i, Math.cos(a) * rad, 0.2 + life * 5, Math.sin(a) * rad);
    }
    p.needsUpdate = true;
  }
}

// ===== 短片版（面向 -z，舊 API 保留）=====
export function buildKrampusModel() {
  const g = new THREE.Group();
  const { g: inner, r } = buildKrampusRig({ light: true });
  inner.rotation.y = PI; // 主體面向 +z → 轉返做 -z
  g.add(inner);
  const eyeM = EYE_M();
  const { body, head } = r;
  const legs = [r.legL, r.legR];
  const arms = [r.armL, r.armR];
  let rageUntil = -1;
  const animate = (t, moving = 0) => {
    // 短片將 eyeM 設做 ≥ 5 = 嬲爆（之後 8 秒眼同火光最光）
    if (eyeM.emissiveIntensity >= 4.95 && eyeM.emissiveIntensity !== eyeM.userData.lastSet) rageUntil = t + 8;
    const rage = t < rageUntil ? 1 : 0;
    krampusFx(r, t, moving, rage);
    eyeM.userData.lastSet = eyeM.emissiveIntensity;
    // 呼吸：心口脹、身微微郁
    const br = Math.sin(t * 1.6);
    body.position.y = 1.5 + br * 0.05 + Math.sin(t * 1.3) * 0.12; // 冇腳：飄住上下浮
    body.scale.set(1 + br * 0.015, 1 + br * 0.02, 1 + br * 0.02);
    // 頭：慢慢左右睇、壓低（嚇人）
    head.rotation.y = Math.sin(t * 0.45) * 0.25;
    head.rotation.x = 0.1 + Math.sin(t * 0.7) * 0.05;
    head.rotation.z = Math.sin(t * 0.5) * 0.05;
    legs[0].rotation.x = Math.sin(t * 5) * 0.5 * moving;
    legs[1].rotation.x = -legs[0].rotation.x;
    // 手：揸住樹枝嗰隻舉起少少（威嚇），拖鏈嗰隻擺
    arms[1].rotation.x = -0.45 + Math.sin(t * 1.2) * 0.12 + Math.sin(t * 5) * 0.4 * moving;
    arms[1].rotation.z = 0.15;
    arms[0].rotation.x = -0.25 - Math.sin(t * 5) * 0.4 * moving + Math.sin(t * 1.6 + 1) * 0.06;
    arms[0].rotation.z = -0.12;
    if (r.light) r.light.intensity = (rage ? 7 : 3.5) + Math.sin(t * 9) * 1;
  };
  // 開頭擺好姿勢（未 animate 都好睇）
  animate(0);
  g.userData.height = 6;
  return { g, body, head, arms, legs, eyes: r.eyes, eyeM, cape: r.cape, rig: r, animate };
}
