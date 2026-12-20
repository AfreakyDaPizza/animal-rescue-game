// 🍭 Issue #41 Frostway v2：Gumdrop Grove 6 隻寵物重做（「危險嘅糖果生物」：玻璃硬糖、糖水晶尖刺、發光糖漿核心、半透明啫喱、朱古力甲）
//   🐻 Gummy Cub（Common）：半透明紅啫喱熊仔（低身捕獵姿勢），入面發光糖心 + 背脊糖水晶；簽名「Jelly Wobble」：成隻震、壓扁拉長、噴啫喱滴
//   🐑 Marshmallow Lamb（Rare）：戰羊：烤焦棉花糖羊毛、朱古力面甲、大大隻焦糖螺旋角；簽名「Puff Up」：羊毛膨脹、浮起、角發光
//   🦚 Lollipop Peacock（Epic）：深藍綠硬糖孔雀 + 水晶冠，尾係一排長柄漩渦波板糖；簽名「Swirl Fan」：開屏，每粒波板糖轉 + 發光
//   🦦 Cocoa Otter（Legendary）：朱古力甲水獺（溶岩咁嘅熱朱古力由縫透出）、白朱古力淋面；簽名「Cocoa Float」：瞓喺熱朱古力漩渦上面浮
//   🦌 Rock Candy Stag（Mythic）：黑紫糖身 + 由背脊爆出嚟嘅冰糖水晶 + 巨型水晶鹿角；簽名「Sugar Sparkle」：企起 → 踩地，水晶爆光 + 衝擊波
//   🐦‍🔥 Toffee Phoenix（Eternal）：太妃糖玻璃火鳳凰，發光糖漿核心、焦糖火焰翼、長糖漿尾；簽名「Sprinkle Storm」：張翼升高，彩虹糖碎風暴
// 面向 -z、腳喺 y=0；每隻 = 冇參數 builder → THREE.Group，userData.animate(t, moving, info)，用 finish() 收尾
import * as THREE from 'three';
import { sp, bump, smooth, jumpK } from './petKit39.js';
import {
  TAU, ap, pv, rot, orb, latheY, bone, plate, ring, cyl, cone, bx, tube, mesh, geo, crystal, cluster, feathers, FLAME,
  candyGlass, sugarCrystal, gummy, choc, stripes, glow, cmat, canvasTex, ironSeam, brass,
  steam, burst, swirl, shock, halo, sigil, glare, eyeTick, leg, gait4, finish, hsh,
} from './fw2PetKit.js';

const PI = Math.PI;

// ---------- 波板糖 ----------
function swirlTex(a, b) {
  return cmat(`swirlT${a}${b}`, () => canvasTex(128, (x) => {
    const img = x.createImageData(128, 128);
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const dx = i - 64;
      const dy = j - 64;
      const r = Math.hypot(dx, dy);
      const v = Math.sin(Math.atan2(dy, dx) * 3 + r * 0.25) > 0;
      const c = r > 61 ? cb : v ? ca : cb;
      const o = (j * 128 + i) * 4;
      img.data[o] = c.r * 255;
      img.data[o + 1] = c.g * 255;
      img.data[o + 2] = c.b * 255;
      img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }));
}
function lolliMats(a, b) {
  return cmat(`lolliM${a}${b}`, () => {
    const t = swirlTex(a, b);
    const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.1, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 });
    return [new THREE.MeshStandardMaterial({ color: b, roughness: 0.1, emissive: b, emissiveIntensity: 0.3 }), face, face];
  });
}
const SWIRLS = [['#ff1744', '#ffe3ea'], ['#00e5ff', '#0d2b4a'], ['#ffd600', '#ff3d00'], ['#d500f9', '#1a0633'], ['#00e676', '#062a1a']];
// 波板糖圓片（面向 ±z）；回傳轉軸（rotation.z 轉）
function lolliDisc(parent, r, mats, x = 0, y = 0, z = 0) {
  const p = ap(parent, x, y, z);
  const d = new THREE.Mesh(geo(`lolli${r}`, () => new THREE.CylinderGeometry(r, r, r * 0.22, 26)), mats);
  d.rotation.x = PI / 2;
  d.castShadow = true;
  p.add(d);
  return p;
}
// 烤焦棉花糖（中間白、兩頭焦）
function toasted() {
  return cmat('toasted', () => {
    const map = canvasTex(128, (x, S) => {
      const gr = x.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, '#3a1d0c');
      gr.addColorStop(0.12, '#b8692a');
      gr.addColorStop(0.3, '#f4dcb2');
      gr.addColorStop(0.5, '#fffaf0');
      gr.addColorStop(0.7, '#f4dcb2');
      gr.addColorStop(0.88, '#b8692a');
      gr.addColorStop(1, '#3a1d0c');
      x.fillStyle = gr;
      x.fillRect(0, 0, S, S);
      for (let i = 0; i < 300; i++) {
        x.fillStyle = `rgba(80,30,5,${hsh(i) * 0.25})`;
        x.fillRect(hsh(i + 1) * S, hsh(i + 2) * S, 2, 2);
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  });
}

// =================================================================
// 🐻 Gummy Cub（Common）
function gummyCub() {
  const g = new THREE.Group();
  const root = ap(g);
  const JEL = gummy(0xe0102f, { op: 0.6, k: 0.3 });
  const JELD = gummy(0x8a0018, { op: 0.85, k: 0.2 });
  const CORE = glow(0xff4d6d, 2.4);
  const SUG = sugarCrystal(0xffe0ea, 0.5);
  const FANG = sugarCrystal(0xffffff, 0.3);
  const body = ap(root, 0, 0.42, 0.04);
  orb(body, 0.22, 0.22, 0.38, JEL, 0, 0, 0.05);
  orb(body, 0.23, 0.26, 0.22, JEL, 0, 0.06, -0.2);
  // 入面：發光糖心 + 一粒水晶心
  orb(body, 0.08, 0.08, 0.12, CORE, 0, 0.03, -0.08);
  crystal(body, 0.06, 0.2, glow(0xffffff, 1.5), 0, -0.08, -0.05);
  // 背脊糖水晶（前大後細）
  for (let i = 0; i < 6; i++) {
    const z = -0.2 + i * 0.09;
    const s = 1 - i * 0.12;
    crystal(body, 0.035 * s, 0.2 * s, SUG, 0, 0.27 - i * 0.012, z, 0.35, 0);
    if (i < 4) for (const sd of [-1, 1]) crystal(body, 0.025 * s, 0.12 * s, SUG, sd * 0.11, 0.22, z + 0.03, 0.3, -sd * 0.6);
  }
  // 頭（低低向前，捕獵）
  const head = ap(root, 0, 0.5, -0.36);
  orb(head, 0.16, 0.15, 0.19, JEL, 0, 0, 0);
  orb(head, 0.11, 0.085, 0.13, JEL, 0, -0.04, -0.15);
  orb(head, 0.05, 0.035, 0.035, JELD, 0, 0.0, -0.27);
  for (const sd of [-1, 1]) {
    rot(cone(head, 0.05, 0.12, JELD, sd * 0.11, 0.15, 0.03, 5), 0, 0, -sd * 0.35);
    rot(bx(head, 0.12, 0.035, 0.08, JELD, sd * 0.07, 0.1, -0.13), 0.2, 0, sd * -0.4);
    rot(cone(head, 0.016, 0.07, FANG, sd * 0.05, -0.1, -0.22, 5), PI);
  }
  const jaw = ap(head, 0, -0.08, -0.06);
  orb(jaw, 0.09, 0.04, 0.12, JELD, 0, -0.02, -0.08);
  const E = glare(head, 0.075, 0.06, -0.165, 0.04, 0.015, 0xffd600, { slant: 0.4, k: 3 });
  // 腳 + 糖水晶爪
  const claws = (knee, y) => {
    orb(knee, 0.08, 0.05, 0.09, JEL, 0, y, -0.02);
    for (const x of [-0.04, 0, 0.04]) rot(cone(knee, 0.014, 0.07, FANG, x, y - 0.01, -0.1, 5), -PI / 2 - 0.3);
  };
  const legs = [[-1, -0.2, 0], [1, -0.2, 0], [-1, 0.24, 1], [1, 0.24, 1]].map(([sd, z, b]) =>
    leg(root, sd * 0.16, 0.36, z, { up: 0.14, low: 0.14, r0: 0.09, r1: 0.07, r2: 0.06, m: JEL, foot: claws, hip0: b ? -0.2 : 0.15, knee0: b ? 0.35 : -0.25 }));
  const tail = ap(root, 0, 0.45, 0.42);
  orb(tail, 0.06, 0.06, 0.06, JEL);
  const drops = burst(g, 22, { color: 0xff3355, size: 0.09, r: 0.7, y: 0.45, up: 1.2, gravity: 0.9 });
  const sh = shock(g, 0xff5a7a);
  const glint = swirl(g, 10, { color: 0xffffff, size: 0.05, r: 0.35, h: 0.7, y0: 0.2, speed: 0.3, spin: 1 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    gait4(legs, t, moving, { speed: 9, amp: 0.5, lift: 0.7 });
    root.position.set(0, Math.abs(Math.sin(t * 9)) * 0.03 * moving + jk * 0.05, 0);
    const br = Math.sin(t * 2.4);
    body.scale.set(1 + br * 0.025, 1 - br * 0.02, 1 + br * 0.02);
    root.scale.set(1, 1, 1);
    head.rotation.set(Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.7) * 0.3 * (1 - moving), 0);
    jaw.rotation.x = Math.max(0, Math.sin(t * 0.8)) ** 10 * 0.4;
    tail.rotation.y = Math.sin(t * 4) * 0.3;
    let w = 0;
    if (k >= 0) {
      w = bump(k, 0.02, 0.98);
      const d = Math.sin(k * 40) * Math.exp(-((k - 0.15) * 2.5)) * w;
      root.scale.set(1 + d * 0.3, 1 - d * 0.35, 1 + d * 0.3);
      root.position.y += Math.max(0, -d) * 0.15;
      head.rotation.z = d * 0.4;
      jaw.rotation.x = w * 0.45;
      drops(smooth(k / 0.7));
      sh(bump(k, 0.05, 0.6), 0.3 + smooth(k / 0.6) * 0.9);
    } else {
      drops(0);
      sh(0, 0);
    }
    CORE.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5 + w * 2;
    glint(t, 0.6);
    eyeTick(E, t, 0.7, w * 1.5);
  };
  return finish(g, { move: 'walk', dur: 3.0 });
}

// =================================================================
// 🐑 Marshmallow Lamb（Rare）→ 戰羊
function marshmallowLamb() {
  const g = new THREE.Group();
  const root = ap(g);
  const MALLOW = toasted();
  const CHOC = choc(0x3b1e0f, 'lamb');
  const MILK = choc(0x6b3a1e, 'lambm');
  const HORN = stripes('#c86a12', '#ffd27a', 'horn', { glowK: 0.25 });
  const HOOF = candyGlass(0xff9800, { op: 0.9, k: 0.4 });
  const EMBER = glow(0xff8a1a, 2.2);
  const body = ap(root, 0, 0.62, 0.05);
  orb(body, 0.3, 0.27, 0.42, MILK, 0, 0, 0);
  // 羊毛：一舊舊棉花糖（向外）
  const wool = ap(body);
  const puffs = [];
  for (let i = 0; i < 26; i++) {
    const u = hsh(i * 3 + 1) * 2 - 1;
    const a = hsh(i * 7 + 2) * TAU;
    const ny = Math.abs(u) * 0.9 + 0.1;
    const rr = Math.sqrt(1 - ny * ny);
    const n = new THREE.Vector3(Math.cos(a) * rr, ny, Math.sin(a) * rr * 1.2).normalize();
    const p = new THREE.Vector3(n.x * 0.3, n.y * 0.27, n.z * 0.45);
    const s = 0.8 + hsh(i + 5) * 0.5;
    const c = cyl(wool, 0.1 * s, 0.1 * s, 0.13 * s, MALLOW, p.x, p.y, p.z, 12);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    c.rotateY(hsh(i) * 3);
    puffs.push(c);
  }
  // 頭：朱古力長面 + 面甲 + 螺旋角
  const head = ap(root, 0, 0.78, -0.46);
  orb(head, 0.14, 0.15, 0.17, CHOC, 0, 0, 0);
  orb(head, 0.1, 0.1, 0.16, CHOC, 0, -0.07, -0.14);
  const helm = orb(head, 0.12, 0.05, 0.2, MILK, 0, 0.1, -0.06);
  helm.rotation.x = 0.35;
  for (const sd of [-1, 1]) {
    rot(bx(head, 0.1, 0.03, 0.07, CHOC, sd * 0.07, 0.07, -0.13), 0.2, 0, sd * -0.4);
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * PI * 1.65;
      const r = 0.15 - i * 0.004;
      pts.push([sd * (0.1 + i * 0.012), 0.08 + Math.sin(a) * r, 0.05 + -Math.cos(a) * r * -1 + 0.0]);
    }
    tube(head, pts, [0.06, 0.012], HORN, { seg: 30, radial: 10 });
    const ear = orb(head, 0.08, 0.025, 0.04, CHOC, sd * 0.15, -0.02, 0.04);
    ear.rotation.z = sd * -0.5;
  }
  const E = glare(head, 0.07, 0.03, -0.155, 0.035, 0.013, 0xff8a1a, { slant: 0.35, k: 3 });
  orb(head, 0.02, 0.015, 0.015, EMBER, 0.035, -0.08, -0.29);
  orb(head, 0.02, 0.015, 0.015, EMBER, -0.035, -0.08, -0.29);
  const hoof = (knee, y) => latheY(knee, 'lhoof', [[0.06, 0], [0.055, 0.06], [0.045, 0.08]], HOOF, 0, y - 0.05, 0, 10);
  const legs = [[-1, -0.25, 0], [1, -0.25, 0], [-1, 0.28, 1], [1, 0.28, 1]].map(([sd, z, b]) =>
    leg(root, sd * 0.16, 0.5, z, { up: 0.22, low: 0.18, r0: 0.07, r1: 0.05, r2: 0.04, m: CHOC, foot: hoof, hip0: b ? -0.1 : 0.05, knee0: b ? 0.18 : -0.05 }));
  const tail = ap(root, 0, 0.7, 0.5);
  cyl(tail, 0.07, 0.07, 0.1, MALLOW).rotation.x = 1.0;
  const dust = swirl(g, 24, { color: 0xffe0b0, size: 0.07, r: 0.6, h: 1.4, y0: 0.2, speed: 0.3, spin: 0.9 });
  const sh = shock(g, 0xffb060);
  const emb = burst(g, 18, { color: 0xff9a40, size: 0.07, r: 0.8, y: 0.8, up: 1, gravity: 0.3 });
  const hl = halo(g, 0.9, 0xffa040, 0.0);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    gait4(legs, t, moving, { speed: 8, amp: 0.45, lift: 0.6 });
    root.position.set(0, Math.abs(Math.sin(t * 8)) * 0.03 * moving + jk * 0.05, 0);
    const br = Math.sin(t * 2);
    wool.scale.setScalar(1 + br * 0.02);
    head.rotation.set(Math.sin(t * 1.1) * 0.06 + Math.max(0, Math.sin(t * 0.5)) ** 12 * 0.3, Math.sin(t * 0.6) * 0.25 * (1 - moving), 0);
    tail.rotation.y = Math.sin(t * 5) * 0.4;
    let pu = 0;
    if (k >= 0) {
      pu = smooth(k / 0.25) * (1 - smooth((k - 0.82) / 0.16));
      wool.scale.setScalar(1 + pu * 0.55 + Math.sin(t * 9) * 0.03 * pu);
      puffs.forEach((c, i) => c.scale.setScalar(1 + pu * (0.2 + 0.3 * Math.sin(t * 6 + i))));
      root.position.y += pu * (0.35 + Math.sin(t * 2.5) * 0.05);
      legs.forEach((L) => (L.knee.rotation.x = L.knee.userData.r0 + pu * 0.5 * (L === legs[0] || L === legs[1] ? -1 : 1)));
      head.rotation.x -= pu * 0.2;
      sh(bump(k, 0.1, 0.6) * 0.8, 0.4 + smooth(k / 0.6) * 1.1);
      emb(smooth((k - 0.2) / 0.6));
    } else {
      puffs.forEach((c) => c.scale.setScalar(1));
      sh(0, 0);
      emb(0);
    }
    HORN.emissiveIntensity = 0.25 + pu * 0.9;
    hl.material.opacity = pu * 0.5;
    dust(t, 0.3 + pu * 0.7);
    eyeTick(E, t, 1.1, pu * 2);
  };
  return finish(g, { move: 'walk', dur: 3.2 });
}

// =================================================================
// 🦚 Lollipop Peacock（Epic）
function lollipopPeacock() {
  const g = new THREE.Group();
  const root = ap(g);
  const TEAL = candyGlass(0x0a6b7a, { op: 0.92, k: 0.25, key: 'pea' });
  const DEEP = candyGlass(0x0b2a6b, { op: 0.95, k: 0.25, key: 'pea2' });
  const GOLDC = brass(0xf0c050, 'gold');
  const STICK = stripes('#ffffff', '#ff1744', 'stick', { glowK: 0.15, n: 4 });
  const CRY = sugarCrystal(0x7ff6ff, 0.9);
  const body = ap(root, 0, 0.62, 0.05);
  orb(body, 0.2, 0.22, 0.32, DEEP, 0, 0, 0);
  orb(body, 0.16, 0.18, 0.15, TEAL, 0, 0.07, -0.2);
  // 頸 + 頭 + 水晶冠
  tube(body, [[0, 0.1, -0.22], [0, 0.35, -0.3], [0, 0.6, -0.26]], [0.1, 0.06], TEAL, { seg: 14, radial: 10 });
  const head = ap(body, 0, 0.62, -0.27);
  orb(head, 0.08, 0.075, 0.1, TEAL, 0, 0, 0);
  tube(head, [[0, 0, -0.07], [0, -0.02, -0.15], [0, -0.05, -0.2]], [0.03, 0.006], GOLDC, { seg: 6, radial: 6 });
  for (let i = -2; i <= 2; i++) {
    crystal(head, 0.016, 0.16 + (2 - Math.abs(i)) * 0.03, CRY, i * 0.025, 0.06, 0.01, -0.3, -i * 0.25);
  }
  const E = glare(head, 0.045, 0.02, -0.07, 0.028, 0.01, 0xff2fd0, { slant: 0.4, k: 3 });
  // 翼：糖玻璃羽
  for (const sd of [-1, 1]) {
    const w = pv(body, sd * 0.18, 0.06, -0.1);
    w.rotation.set(0, -sd * 1.3, -sd * 0.15);
    feathers(w, 6, 0.42, 0.08, TEAL, { fan: 0.5, step: 0.04, key: 'pw', side: sd, start: 0.1, mats: [TEAL, DEEP] });
  }
  // 尾：長柄波板糖（收埋時向後拖地；開屏時直企扇形）
  const tailRoot = ap(body, 0, 0.12, 0.3);
  const N = 9;
  const lol = [];
  for (let i = 0; i < N; i++) {
    const u = (i / (N - 1)) * 2 - 1;
    const arm = ap(tailRoot);
    arm.userData.u = u;
    const L = 0.85 + (1 - Math.abs(u)) * 0.25;
    cyl(arm, 0.014, 0.014, L, STICK, 0, L / 2, 0, 6);
    const [a, b] = SWIRLS[i % SWIRLS.length];
    const d = lolliDisc(arm, 0.13 + (1 - Math.abs(u)) * 0.04, lolliMats(a, b), 0, L + 0.1, 0);
    crystal(arm, 0.02, 0.08, CRY, 0, L + 0.27, 0);
    lol.push({ arm, d });
  }
  const legs = [-1, 1].map((sd) => {
    const L = ap(root, sd * 0.08, 0.45, 0.05);
    bone(L, 0.025, 0.02, 0.42, STICK);
    for (const a of [-0.5, 0, 0.5]) rot(cone(L, 0.012, 0.1, GOLDC, Math.sin(a) * 0.05, -0.44, -Math.cos(a) * 0.05, 4), -PI / 2, 0, 0).rotation.y = a;
    return L;
  });
  const sg = sigil(g, 1.3, 0x40f0ff, { opacity: 0.0 });
  const sparks = swirl(g, 30, { color: 0x9ff8ff, size: 0.08, r: 1.0, h: 1.8, y0: 0.3, speed: 0.35, spin: 1.2 });
  const pink = swirl(g, 18, { color: 0xff6ad5, size: 0.07, r: 0.8, h: 1.6, y0: 0.4, speed: 0.3, spin: -1 });
  const sh = shock(g, 0x40f0ff);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const step = Math.sin(t * 7);
    legs.forEach((L, i) => (L.rotation.x = (i ? -1 : 1) * step * 0.5 * moving));
    root.position.set(0, Math.abs(step) * 0.03 * moving + jk * 0.04, 0);
    head.rotation.set(Math.sin(t * 7) * 0.08 * moving + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.8) * 0.4 * (1 - moving), 0);
    let fan = 0;
    if (k >= 0) fan = smooth(k / 0.2) * (1 - smooth((k - 0.85) / 0.13));
    lol.forEach(({ arm, d }, i) => {
      const u = arm.userData.u;
      // 收埋：向後拖（x 轉 ~1.35 = 向後），細細扇開；開屏：直企扇形
      arm.rotation.set(1.3 - fan * 1.05 + Math.sin(t * 1.5 + i) * 0.02, 0, -u * (0.25 + fan * 1.05));
      d.rotation.z = t * (0.4 + fan * 5) * (i % 2 ? 1 : -1);
      d.scale.setScalar(1 + fan * 0.25);
    });
    body.rotation.x = -fan * 0.1;
    sg.material.opacity = fan * 0.6;
    sg.rotation.z = t * 0.8;
    sh(bump(k, 0.15, 0.55) * 0.8, 0.3 + smooth((k - 0.15) / 0.4) * 1.6);
    sparks(t, 0.25 + fan * 0.75);
    pink(t, fan);
    CRY.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.2 + fan * 1.2;
    eyeTick(E, t, 0.5, fan * 1.5);
  };
  return finish(g, { move: 'walk', dur: 3.4 });
}

// =================================================================
// 🦦 Cocoa Otter（Legendary）
function cocoaOtter() {
  const g = new THREE.Group();
  const root = ap(g);
  const LAVA = ironSeam(0xff8a2a, 0x4a2412, 'otter');
  const CHOC = choc(0x3d1f0f, 'otter');
  const WHITE = choc(0xf3e3c6, 'otterw');
  const CORE = glow(0xff8a2a, 2.4);
  const GOLDC = brass(0xf0c050, 'gold');
  const body = ap(root, 0, 0.42, 0.1);
  orb(body, 0.26, 0.24, 0.5, LAVA, 0, 0, 0);
  orb(body, 0.2, 0.17, 0.4, WHITE, 0, -0.08, -0.02);
  // 背脊朱古力甲片
  for (let i = 0; i < 5; i++) {
    const pl = orb(body, 0.22 - i * 0.015, 0.06, 0.13, CHOC, 0, 0.2 - Math.abs(i - 1.5) * 0.02, -0.3 + i * 0.16);
    pl.rotation.x = 0.1;
  }
  // 白朱古力淋面（之字）
  const zz = [];
  for (let i = 0; i <= 10; i++) zz.push([(i % 2 ? 1 : -1) * 0.2, 0.17, -0.35 + i * 0.07]);
  tube(body, zz, 0.018, WHITE, { seg: 40, radial: 5 });
  // 心口發光熱朱古力核心
  orb(body, 0.09, 0.09, 0.05, CORE, 0, 0.02, -0.47);
  rot(ring(body, 0.1, 0.02, GOLDC, 0, 0.02, -0.49, TAU, 18), 0);
  // 頭
  const head = ap(root, 0, 0.6, -0.5);
  orb(head, 0.17, 0.14, 0.17, LAVA, 0, 0, 0);
  orb(head, 0.11, 0.08, 0.1, WHITE, 0, -0.04, -0.12);
  orb(head, 0.04, 0.03, 0.03, CHOC, 0, 0.0, -0.21);
  for (const sd of [-1, 1]) {
    orb(head, 0.04, 0.035, 0.02, CHOC, sd * 0.13, 0.1, 0.02);
    rot(bx(head, 0.1, 0.03, 0.07, CHOC, sd * 0.06, 0.08, -0.12), 0.2, 0, sd * -0.4);
    for (const dy of [-0.01, -0.04]) tube(head, [[sd * 0.06, dy - 0.03, -0.17], [sd * 0.16, dy - 0.02, -0.2], [sd * 0.25, dy, -0.18]], 0.005, WHITE, { seg: 4, radial: 3 });
  }
  const E = glare(head, 0.065, 0.04, -0.14, 0.035, 0.013, 0xffa726, { slant: 0.36, k: 3 });
  // 尾：3 節扁尾
  const tail = [];
  let cur = ap(root, 0, 0.4, 0.55);
  for (let i = 0; i < 3; i++) {
    const s = ap(cur, 0, 0, i ? 0.2 : 0);
    orb(s, 0.11 - i * 0.025, 0.06 - i * 0.012, 0.13, i ? CHOC : LAVA, 0, 0, 0.08);
    tail.push(s);
    cur = s;
  }
  const paw = (knee, y) => orb(knee, 0.06, 0.035, 0.08, CHOC, 0, y, -0.03);
  const legs = [[-1, -0.3, 0], [1, -0.3, 0], [-1, 0.3, 1], [1, 0.3, 1]].map(([sd, z, b]) =>
    leg(root, sd * 0.17, 0.3, z, { up: 0.12, low: 0.12, r0: 0.07, r1: 0.055, r2: 0.045, m: LAVA, mLow: CHOC, foot: paw, hip0: b ? -0.2 : 0.2, knee0: b ? 0.3 : -0.3 }));
  // 🌀 熱朱古力漩渦（簽名先出）
  const pool = ap(g, 0, 0.02, 0);
  const POOL = new THREE.MeshStandardMaterial({ color: 0x5a2a12, roughness: 0.1, emissive: 0x7a3010, emissiveIntensity: 0.4, transparent: true, opacity: 0.92 });
  mesh(pool, geo('opool', () => new THREE.CircleGeometry(1, 40)), POOL).rotation.x = -PI / 2;
  const swirlLines = sigil(pool, 0.95, 0xffa04a, { opacity: 0.6, y: 0.01 });
  const ripple = shock(g, 0xffc080, { y: 0.06 });
  const ripple2 = shock(g, 0xffa050, { y: 0.06 });
  const mallows = burst(g, 16, { color: 0xffffff, size: 0.11, r: 0.9, y: 0.2, up: 2, gravity: 1.2, additive: false });
  const vapor = steam(g, 0, 0.3, 0, { n: 10, size: 0.25, reach: 1.2, spread: 0.6, speed: 0.5, alpha: 0.35 });
  const motes = swirl(g, 18, { color: 0xffb060, size: 0.07, r: 0.8, h: 1.2, y0: 0.2, speed: 0.25, spin: 0.7 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    gait4(legs, t, moving, { speed: 9, amp: 0.55, lift: 0.6 });
    root.position.set(0, Math.abs(Math.sin(t * 9)) * 0.03 * moving + jk * 0.05, 0);
    root.rotation.set(0, 0, 0);
    body.rotation.set(0, Math.sin(t * 9) * 0.06 * moving, 0);
    body.scale.set(1, 1 + Math.sin(t * 2) * 0.02, 1);
    head.rotation.set(Math.sin(t * 1.2) * 0.06, Math.sin(t * 0.8) * 0.35 * (1 - moving), 0);
    tail.forEach((s, i) => (s.rotation.y = Math.sin(t * 3 - i * 0.8) * 0.25 * (1 + moving)));
    let fl = 0;
    if (k >= 0) {
      fl = smooth(k / 0.2) * (1 - smooth((k - 0.85) / 0.13));
      // 反轉瞓喺漩渦上面，慢慢轉
      root.rotation.z = fl * PI;
      root.position.y += fl * 0.62;
      root.rotation.y = smooth((k - 0.15) / 0.7) * PI * 2;
      legs.forEach((L, i) => (L.hip.rotation.x = L.hip.userData.r0 + Math.sin(t * 3 + i) * 0.3 * fl));
      head.rotation.x -= fl * 0.4;
      const u = (k * 3) % 1;
      ripple(fl * (1 - u), 0.6 + u * 1.2);
      ripple2(fl * (1 - ((u + 0.5) % 1)), 0.6 + ((u + 0.5) % 1) * 1.2);
      mallows(smooth((k - 0.2) / 0.6));
    } else {
      ripple(0, 0);
      ripple2(0, 0);
      mallows(0);
    }
    pool.visible = fl > 0.01;
    pool.scale.setScalar(Math.max(0.01, fl));
    swirlLines.rotation.z = -t * 1.5;
    vapor(t, fl);
    motes(t, 0.4 + fl * 0.4);
    LAVA.emissiveIntensity = 1.2 + Math.sin(t * 2.2) * 0.4 + fl;
    CORE.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5 + fl * 2;
    eyeTick(E, t, 0.2, fl);
  };
  return finish(g, { move: 'walk', gait: 'swim', dur: 3.8 });
}

// =================================================================
// 🦌 Rock Candy Stag（Mythic）
function rockCandyStag() {
  const g = new THREE.Group();
  const root = ap(g);
  const OBS = candyGlass(0x3d1666, { op: 0.95, k: 0.45, key: 'stag' });
  const OBS2 = candyGlass(0x4a1670, { op: 0.9, k: 0.4, key: 'stag2' });
  const CYAN = sugarCrystal(0x7ff6ff, 1.0);
  const PINK = sugarCrystal(0xff7ae0, 0.9);
  const HOOF = candyGlass(0x9b5cff, { op: 0.9, k: 0.8, key: 'hoof' });
  const CORE = glow(0xc77dff, 2.4);
  const body = ap(root, 0, 1.75, 0.1);
  orb(body, 0.42, 0.46, 0.85, OBS, 0, 0, 0);
  orb(body, 0.45, 0.5, 0.45, OBS, 0, 0.06, -0.5);
  orb(body, 0.22, 0.22, 0.4, CORE, 0, 0.0, -0.1);
  // 背脊 + 肩膊爆出嚟嘅水晶
  for (let i = 0; i < 7; i++) {
    const z = -0.6 + i * 0.2;
    cluster(body, 3, 0.1 * (1 - i * 0.07), 0.7 * (1 - i * 0.08), i % 2 ? PINK : CYAN, 0, 0.42 - Math.abs(z + 0.2) * 0.15, z, { seed: i * 5, spread: 0.5, tilt: 0.3 });
  }
  for (const sd of [-1, 1]) cluster(body, 4, 0.08, 0.5, CYAN, sd * 0.4, 0.3, -0.55, { seed: 30 + sd, spread: 0.6, tilt: 0.2, yaw: sd });
  // 頸 + 頭
  const neck = ap(body, 0, 0.25, -0.75);
  tube(neck, [[0, -0.1, 0.1], [0, 0.4, -0.1], [0, 0.8, -0.2]], [0.27, 0.17], OBS, { seg: 12, radial: 12 });
  cluster(neck, 4, 0.04, 0.25, PINK, 0, 0.0, -0.18, { seed: 50, spread: 0.7, tilt: PI * 0.7 });
  const head = ap(neck, 0, 0.82, -0.25);
  orb(head, 0.17, 0.18, 0.24, OBS, 0, 0, 0);
  orb(head, 0.11, 0.11, 0.24, OBS2, 0, -0.08, -0.25);
  orb(head, 0.06, 0.05, 0.05, glow(0xff7ae0, 1.6), 0, -0.07, -0.48);
  for (const sd of [-1, 1]) {
    rot(bx(head, 0.14, 0.04, 0.1, OBS2, sd * 0.09, 0.1, -0.14), 0.2, 0, sd * -0.35);
    const ear = plate(head, 'sgear', [[0, 0], [0.05, 0.2], [0.1, 0]], 0.03, OBS2, sd * 0.17, 0.1, 0.05);
    ear.rotation.set(0, sd * 0.4, -sd * 1.0);
  }
  const E = glare(head, 0.1, 0.05, -0.16, 0.05, 0.016, 0x7ff6ff, { slant: 0.36, k: 3.2 });
  // 巨型水晶鹿角
  const antl = ap(head, 0, 0.14, 0.05);
  for (const sd of [-1, 1]) {
    const m = [[0, 0, 0], [sd * 0.25, 0.35, 0.05], [sd * 0.45, 0.8, 0.0], [sd * 0.5, 1.25, 0.12]];
    tube(antl, m, [0.06, 0.025], OBS2, { seg: 16, radial: 8 });
    for (const [px, py, pz, s, tilt] of [[0.25, 0.35, 0.05, 0.8, 0.5], [0.45, 0.8, 0.0, 1, 0.3], [0.5, 1.25, 0.12, 1.2, 0]]) {
      cluster(antl, 3, 0.05 * s, 0.32 * s, sd > 0 === px > 0.4 ? CYAN : PINK, sd * px, py, pz, { seed: px * 10 + sd, spread: 0.5, tilt: 0, yaw: 0 }).rotation.z = -sd * tilt;
    }
    tube(antl, [[sd * 0.3, 0.45, 0.05], [sd * 0.2, 0.75, -0.2], [sd * 0.22, 0.95, -0.3]], [0.03, 0.015], OBS2, { seg: 8, radial: 6 });
    cluster(antl, 2, 0.035, 0.22, PINK, sd * 0.22, 0.95, -0.3, { seed: 70 + sd, spread: 0.4, tilt: -0.4 });
  }
  const hoof = (knee, y) => latheY(knee, 'shf', [[0.09, 0], [0.08, 0.1], [0.06, 0.13]], HOOF, 0, y - 0.08, 0, 8);
  const legs = [[-1, -0.55, 0], [1, -0.55, 0], [-1, 0.6, 1], [1, 0.6, 1]].map(([sd, z, b]) =>
    leg(root, sd * 0.25, 1.55, z, { up: 0.72, low: 0.68, r0: b ? 0.17 : 0.13, r1: 0.07, r2: 0.05, m: OBS, foot: hoof, hip0: b ? -0.1 : 0.08, knee0: b ? 0.2 : -0.08 }));
  const tail = ap(body, 0, 0.25, 0.85);
  cluster(tail, 3, 0.04, 0.25, CYAN, 0, 0, 0, { seed: 90, tilt: 1.8, spread: 0.5 });
  const sh = shock(g, 0x9ff8ff);
  const sh2 = shock(g, 0xff7ae0);
  const flare = burst(g, 40, { color: 0xbff9ff, size: 0.14, r: 2.2, y: 1.6, up: 1.5, gravity: 1.0 });
  const pinkB = burst(g, 24, { color: 0xff9ae8, size: 0.12, r: 1.8, y: 0.3, up: 0.8, gravity: 0.6 });
  const glit = swirl(g, 30, { color: 0xc0f8ff, size: 0.1, r: 1.6, h: 3.6, speed: 0.2, spin: 0.5 });
  const hl = halo(g, 2.0, 0xb070ff, 0.3);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    gait4(legs, t, moving, { speed: 6.5, amp: 0.4, lift: 0.8 });
    root.position.set(0, Math.abs(Math.sin(t * 6.5)) * 0.04 * moving + jk * 0.1, 0);
    root.rotation.set(0, 0, 0);
    body.scale.set(1, 1 + Math.sin(t * 1.8) * 0.012, 1);
    neck.rotation.set(Math.sin(t * 1.8) * 0.03, Math.sin(t * 0.5) * 0.25 * (1 - moving), 0);
    head.rotation.set(Math.max(0, Math.sin(t * 0.4)) ** 10 * 0.35, 0, 0);
    tail.rotation.x = Math.sin(t * 3) * 0.2;
    let rear = 0;
    let stomp = 0;
    if (k >= 0) {
      rear = bump(k, 0.0, 0.5);
      stomp = bump(k, 0.4, 1.0);
      // 企起：以後腳做轉軸
      root.rotation.x = -rear * 0.55;
      root.position.z = -rear * 0.2;
      root.position.y += rear * 0.25;
      legs[0].hip.rotation.x -= rear * 1.0;
      legs[1].hip.rotation.x -= rear * 0.8;
      legs[0].knee.rotation.x -= rear * 1.0;
      legs[1].knee.rotation.x -= rear * 1.2;
      neck.rotation.x = rear * 0.3 - stomp * 0.15;
      sh(stomp * 0.9, 0.8 + smooth((k - 0.42) / 0.5) * 4);
      sh2(bump(k, 0.55, 1.0) * 0.8, 0.6 + smooth((k - 0.55) / 0.45) * 3.2);
      flare(smooth((k - 0.45) / 0.5));
      pinkB(smooth((k - 0.45) / 0.45));
    } else {
      sh(0, 0);
      sh2(0, 0);
      flare(0);
      pinkB(0);
    }
    CYAN.emissiveIntensity = 1 + Math.sin(t * 2.5) * 0.3 + stomp * 2.5;
    PINK.emissiveIntensity = 0.9 + Math.sin(t * 2.5 + 1) * 0.3 + stomp * 2.5;
    CORE.emissiveIntensity = 2.2 + Math.sin(t * 2) * 0.4 + stomp * 2;
    hl.material.opacity = 0.25 + stomp * 0.45;
    glit(t, 0.5 + stomp * 0.5);
    eyeTick(E, t, 0.8, stomp * 2);
  };
  return finish(g, { move: 'walk', fidgets: ['look', 'wiggle', 'sniff', 'look', 'stretch', 'shake'], dur: 3.4 });
}

// =================================================================
// 🐦‍🔥 Toffee Phoenix（Eternal）
function toffeePhoenix() {
  const g = new THREE.Group();
  const root = ap(g);
  const AMB = candyGlass(0xffa000, { op: 0.78, k: 0.55, key: 'ph' });
  const RED = candyGlass(0xff4a10, { op: 0.82, k: 0.8, key: 'ph2' });
  const GOLDG = candyGlass(0xffd54f, { op: 0.85, k: 0.9, key: 'ph3' });
  const CORE = glow(0xfff0a0, 3);
  const CRY = sugarCrystal(0xfff3c0, 1.2);
  const GOLDC = brass(0xf0c050, 'gold');
  const FL = [glow(0xff6a00, 1.6, { transparent: true, opacity: 0.9 }), glow(0xffb300, 1.8, { transparent: true, opacity: 0.9 }), glow(0xffe066, 2.0, { transparent: true, opacity: 0.9 })];
  const body = ap(root, 0, 1.5, 0);
  orb(body, 0.36, 0.42, 0.55, AMB, 0, 0, 0);
  orb(body, 0.2, 0.25, 0.3, CORE, 0, 0.02, -0.05);
  // 心口糖水晶甲
  for (let i = 0; i < 5; i++) {
    const pl = plate(body, 'phchest', [[0, 0], [0.12, 0.08], [0, 0.28], [-0.12, 0.08]], 0.03, GOLDG, 0, -0.25 + i * 0.1, -0.4 + Math.abs(i - 2) * 0.03, { bevel: 0.01 });
    pl.rotation.x = 0.3;
    pl.scale.setScalar(1 - Math.abs(i - 2) * 0.15);
  }
  // 頸 + 頭 + 火焰冠
  tube(body, [[0, 0.2, -0.35], [0, 0.5, -0.5], [0, 0.75, -0.5]], [0.2, 0.13], AMB, { seg: 12, radial: 10 });
  const head = ap(body, 0, 0.8, -0.52);
  orb(head, 0.16, 0.15, 0.2, AMB, 0, 0, 0);
  tube(head, [[0, 0.02, -0.16], [0, -0.02, -0.32], [0, -0.1, -0.4]], [0.07, 0.008], GOLDC, { seg: 10, radial: 8 });
  for (let i = -2; i <= 2; i++) {
    const c = plate(head, 'phcrest', FLAME, 0.03, FL[2 - Math.abs(i)], i * 0.04, 0.1, 0.05, { plane: 'side', bevel: 0.008 });
    c.rotation.set(0, -PI / 2, 0);
    c.rotation.order = 'YXZ';
    c.rotation.set(-0.9 - Math.abs(i) * 0.1, PI / 2, 0);
    c.rotation.z = i * 0.15;
    c.scale.setScalar(0.55 - Math.abs(i) * 0.08);
  }
  const E = glare(head, 0.08, 0.04, -0.17, 0.045, 0.015, 0xffffff, { slant: 0.42, k: 3.5 });
  E.mat.emissive.set(0xfff0b0);
  // 翼：焦糖玻璃羽（三層）+ 尖端水晶
  const wings = [-1, 1].map((sd) => {
    const w = ap(body, sd * 0.3, 0.2, -0.1);
    w.rotation.order = 'ZYX';
    const inner = pv(w);
    feathers(inner, 9, 2.3, 0.2, AMB, { fan: 0.9, step: 0.07, key: 'pp', side: sd, start: -0.1, shape: FLAME, mats: [RED, AMB, FL[0]], shrink: 0.05 });
    feathers(inner, 7, 1.35, 0.17, GOLDG, { fan: 0.75, step: 0.07, y: 0.03, key: 'pc', side: sd, start: -0.05, shape: FLAME, mats: [GOLDG, FL[1]] });
    feathers(inner, 5, 0.6, 0.12, AMB, { fan: 0.6, step: 0.07, y: 0.05, key: 'pc2', side: sd, start: 0, mats: [FL[2], AMB] });
    for (let i = 0; i < 4; i++) {
      const a = -0.1 + (i / 8) * 0.9;
      crystal(inner, 0.04, 0.3, CRY, sd * Math.cos(a) * 2.1, 0.02, Math.sin(a) * 2.1, PI / 2, -sd * (PI / 2) + sd * a);
    }
    return { w, sd };
  });
  // 尾：5 條溶糖漿尾 + 水晶尖
  const tailRoot = ap(body, 0, -0.05, 0.45);
  const tails = [-2, -1, 0, 1, 2].map((kk) => {
    const tp = ap(tailRoot);
    tube(tp, [[0, 0, 0], [kk * 0.15, -0.3, 0.7], [kk * 0.45, -0.3, 1.5], [kk * 0.6, 0.1, 2.2]], [0.12, 0.025], FL[Math.abs(kk) % 3], { seg: 18, radial: 6 });
    crystal(tp, 0.05, 0.3, CRY, kk * 0.6, 0.1, 2.2, PI / 2 - 0.4, 0);
    return tp;
  });
  const legs = [-1, 1].map((sd) => {
    const l = ap(root, sd * 0.2, 1.15, 0.1);
    bone(l, 0.06, 0.05, 0.8, GOLDC);
    for (const tx of [-1, 0, 1]) rot(cone(l, 0.035, 0.22, GOLDC, tx * 0.08, -0.86, -0.1, 5), -PI / 2 - 0.3);
    return l;
  });
  // 特效：彩虹糖碎雨（幾個顏色）+ 火星 + 地面光環
  const rains = [0xff3b6b, 0x40c4ff, 0xffe14a, 0x7cff6b, 0xd06bff].map((c, i) => swirl(g, 14, { color: c, size: 0.13, r: 3.0, h: 4.5, y0: 0, speed: 0.45 + i * 0.03, spin: 0.25, fall: true }));
  const embers = swirl(g, 36, { color: 0xffb04a, size: 0.17, r: 2.2, h: 5, y0: 0.4, speed: 0.3, spin: 1 });
  const sg = sigil(g, 2.6, 0xffa000, { opacity: 0.35 });
  const hl = halo(g, 2.8, 0xff9000, 0.4);
  const sh = shock(g, 0xffc04a);
  const blast = burst(g, 40, { color: 0xffe080, size: 0.16, r: 3, y: 2.2, up: 1.2, gravity: 1.0 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const fly = g.userData.flying;
    const flap = fly ? Math.sin(t * 6) * 0.6 : Math.sin(t * 1.8) * 0.08;
    let spread = 0;
    if (k >= 0) spread = smooth(k / 0.2) * (1 - smooth((k - 0.85) / 0.15));
    const open = fly ? 1 : spread;
    wings.forEach(({ w, sd }) => {
      // 收埋：向後摺；張開：打橫 + 拍
      w.rotation.set(0, -sd * (1.25 * (1 - open) + 0.1), sd * (0.2 + flap * open + spread * (0.55 + Math.sin(t * 8) * 0.2) + jk * 0.3 + (1 - open) * 0.25));
    });
    legs.forEach((l, i) => (l.rotation.x = fly ? 0.9 : Math.sin(t * 8 + i * PI) * 0.45 * moving));
    root.position.set(0, (fly ? 0 : Math.sin(t * 2) * 0.04) + Math.abs(Math.sin(t * 8)) * 0.04 * moving + spread * (0.9 + Math.sin(t * 3) * 0.1), 0);
    root.rotation.x = -spread * 0.2;
    head.rotation.set(-spread * 0.3 + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.9) * 0.3 * (1 - moving) * (1 - spread), 0);
    tailRoot.rotation.x = Math.sin(t * 2.1) * 0.1 + spread * 0.25;
    tails.forEach((tp, i) => (tp.rotation.y = Math.sin(t * 1.7 + i) * 0.12));
    FL.forEach((m, i) => (m.emissiveIntensity = 1.4 + 0.5 * Math.sin(t * 5 + i * 1.3) + spread * 1.2));
    CORE.emissiveIntensity = 3 + Math.sin(t * 3) * 0.6 + spread * 2;
    rains.forEach((r, i) => r(t + i * 0.2, 0.15 + spread * 0.85));
    embers(t * (1 + spread), 0.7 + spread * 0.3);
    sg.rotation.z = t * 0.3;
    sg.material.opacity = 0.3 + spread * 0.5;
    hl.material.opacity = 0.35 + spread * 0.35;
    sh(bump(k, 0.12, 0.6) * 0.9, 0.5 + smooth((k - 0.12) / 0.48) * 4);
    blast(k >= 0 ? smooth((k - 0.15) / 0.6) : 0);
    eyeTick(E, t, 1.9, spread * 2);
  };
  return finish(g, { move: 'fly', dur: 3.8 });
}

export const CANDY_V2 = {
  'Gummy Cub': gummyCub,
  'Marshmallow Lamb': marshmallowLamb,
  'Lollipop Peacock': lollipopPeacock,
  'Cocoa Otter': cocoaOtter,
  'Rock Candy Stag': rockCandyStag,
  'Toffee Phoenix': toffeePhoenix,
};
