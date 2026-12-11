// ❄️🔨 ICE FORGE 入面（小朋友 Issue #38 Rune 階段）：大廳 + 🗿 Rune Giant Forger
// 位置喺 runeForgeShape.js（好遠嘅東北面，同 Yeti Cave 一樣做法：撳 E 傳送入嚟）
// - 冰藍石牆 + 石柱 + 符文旗、木樑天花、兩個藍色冰火大爐、細鐵砧、符文木桶、武器架、冰晶
// - 🗿 Rune Giant Forger：好大隻、好友善嘅石巨人（發光符文、圓眼、笑口），喺大鐵砧後面一路打鐵（每 ~2.6 秒一鎚，火花 + 聲）
// - 🔨 Sacrifice Anvil：圓石台 + 冰鐵砧 + 4 枝冰晶柱 + 浮住轉嘅符文圈（送寵物返大自然 → 打 Bat／Gear；hall.sacrificeFx() 光柱 + 綠葉光點）
// - 🗿 Golem 架：五隻 Golem 樣板（每種符文一隻）
// 效能：唔郁嘅嘢 bake 埋（plotSkinKit bake：每隻物料一個 mesh、唔鋪雪）；最多 2 盞 PointLight；火花一個 Points
//
// 用法（runeForge.js）：const hall = buildForgeHall(scene, { buildGolem })；hall.update(dt, time, pos)；hall.slam(big) 打一鎚

import * as THREE from 'three';
import { bake, RB, put, M, glowM } from './plotSkinKit.js';
import { addCollider } from './world.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { FORGE_HALL as H, GIANT, GIANT_ANVIL, SACRIFICE_SPOT, GOLEM_PEDESTAL, FORGE_EXIT } from './runeForgeShape.js';
import { glyphGeometry, drawGlyph, runeCircleTexture, stoneTexture, softDot } from './runeArt.js';
import { RUNE_IDS } from './data/runeForge.js';

const PI = Math.PI;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function tiled(tex, rx, ry) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}
function bannerTexture(i, col) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#1a2350';
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(128, 0);
  x.lineTo(128, 210);
  x.lineTo(64, 256);
  x.lineTo(0, 210);
  x.closePath();
  x.fill();
  x.strokeStyle = '#ffd27a';
  x.lineWidth = 6;
  x.stroke();
  x.fillStyle = '#26326e';
  x.fillRect(12, 12, 104, 186);
  drawGlyph(x, i, 64, 105, 70, col, col, 0.14);
  x.fillStyle = '#ffd27a';
  for (let k = 0; k < 5; k++) x.fillRect(18 + k * 22, 20, 8, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 🗿 Rune Giant：模型面向 +z（望住玩家入嚟嗰邊）；回傳 { g, hammerArm, head, eyes, chestRunes, … }
function buildGiant() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: tiled(stoneTexture('#6b7a90', 41), 2, 2), roughness: 0.9, color: 0xd8e2ff });
  const stoneD = new THREE.MeshStandardMaterial({ map: tiled(stoneTexture('#3f4a5e', 42), 2, 2), roughness: 0.95 });
  const moss = new THREE.MeshStandardMaterial({ color: 0x6f9a3c, roughness: 1 });
  const rune = new THREE.MeshStandardMaterial({ color: 0x6ee7ff, emissive: 0x6ee7ff, emissiveIntensity: 2.4, roughness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb300, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.4 });
  const eyeM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8fe9ff, emissiveIntensity: 3.4, roughness: 0.2 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x6d7c8c, roughness: 0.35, metalness: 0.25 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.85 });
  const S = 1.0;
  // 腳（跪一隻腳：左腳企、右腳跪）
  const body = new THREE.Group();
  g.add(body);
  const st = new THREE.Group(); // 唔郁嘅部分（之後焊）
  put(st, RB(1.7, 3.0, 1.8, 0.3), stoneD, -1.3, 1.5, 0);
  put(st, RB(2.0, 0.8, 2.4, 0.25), stone, -1.3, 0.4, 0.25);
  put(st, RB(1.7, 1.6, 2.8, 0.3), stoneD, 1.3, 0.8, -0.4); // 跪低嘅腳
  put(st, RB(1.9, 0.7, 1.6, 0.25), stone, 1.3, 0.35, 1.1);
  // 身
  put(st, RB(4.6, 3.6, 2.8, 0.4), stone, 0, 4.6, 0);
  put(st, RB(4.0, 1.2, 2.6, 0.3), stoneD, 0, 2.8, 0);
  put(st, RB(4.8, 0.35, 2.9, 0.12), iron, 0, 3.3, 0); // 腰帶
  put(st, RB(0.8, 0.6, 0.2, 0.08), gold, 0, 3.3, 1.47);
  // 胸口大符文 + 細符文
  put(st, glyphGeometry(9, 1.6, 0.12, 0.13), rune, 0, 4.9, 1.43);
  for (const [x, y, i] of [[-1.6, 5.7, 1], [1.6, 5.7, 4], [-1.7, 3.9, 6], [1.7, 3.9, 10]]) put(st, glyphGeometry(i, 0.6, 0.1, 0.15), rune, x, y, 1.42);
  // 膊頭（青苔 + 石）
  for (const s of [-1, 1]) {
    put(st, RB(1.8, 1.3, 2.4, 0.35), stoneD, s * 2.9, 6.2, 0);
    put(st, RB(1.9, 0.3, 2.5, 0.12), moss, s * 2.9, 6.95, 0);
    put(st, glyphGeometry(s > 0 ? 3 : 7, 0.7, 0.1, 0.15), gold, s * 2.9, 6.2, 1.22);
  }
  put(st, RB(4.2, 0.35, 2.7, 0.1), moss, 0, 6.5, 0);
  // 左手：扶住鐵砧邊（唔郁）
  put(st, RB(1.2, 2.6, 1.2, 0.3), stone, -3.2, 4.6, 0.6, 0, -0.5, 0);
  put(st, RB(1.5, 1.2, 1.4, 0.3), stoneD, -3.0, 3.3, 1.7);
  body.add(st);
  // 頭（會郁）
  const head = new THREE.Group();
  head.position.set(0, 7.3, 0.1);
  body.add(head);
  put(head, RB(2.4, 2.1, 2.2, 0.4), stone, 0, 1.0, 0);
  put(head, RB(2.6, 0.5, 2.4, 0.18), moss, 0, 2.1, 0); // 頭頂青苔
  put(head, RB(2.5, 0.35, 0.4, 0.1), stoneD, 0, 1.55, 1.05); // 眉
  put(head, RB(1.8, 0.9, 0.6, 0.25), stoneD, 0, 0.15, 1.0); // 石鬍
  for (const s of [-1, 1]) put(head, RB(0.45, 0.8, 0.4, 0.12), stoneD, s * 0.75, -0.15, 0.95);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = put(head, new THREE.SphereGeometry(0.26, 12, 8), eyeM, s * 0.55, 1.15, 1.08);
    e.scale.z = 0.5;
    eyes.push(e);
  }
  // 笑口（發光細弧）
  const smile = put(head, new THREE.TorusGeometry(0.42, 0.06, 6, 14, PI * 0.8), rune, 0, 0.72, 1.12);
  smile.rotation.z = PI + PI * 0.1;
  put(head, glyphGeometry(11, 0.5, 0.06, 0.15), gold, 0, 1.75, 1.13); // 額頭符文
  // 右手：揸大鎚（成隻手郁）
  const arm = new THREE.Group();
  arm.position.set(3.1, 6.0, 0.2);
  body.add(arm);
  put(arm, RB(1.3, 2.8, 1.3, 0.3), stone, 0.2, -1.3, 0);
  put(arm, glyphGeometry(5, 0.6, 0.1, 0.15), rune, 0.2, -1.2, 0.68);
  const fore = new THREE.Group();
  fore.position.set(0.2, -2.6, 0);
  arm.add(fore);
  put(fore, RB(1.15, 2.2, 1.15, 0.3), stoneD, 0, -0.9, 0.3, 0, -0.5, 0);
  put(fore, RB(1.4, 1.2, 1.4, 0.3), stone, 0, -1.9, 1.0);
  // 大鎚（柄 + 鐵鎚頭 + 符文）
  const hammer = new THREE.Group();
  hammer.position.set(0, -1.9, 1.0);
  fore.add(hammer);
  put(hammer, B(0.3, 0.3, 4.2), wood, 0, 0, 1.6);
  put(hammer, RB(1.6, 1.3, 1.3, 0.12), iron, 0, 0, 3.8);
  put(hammer, B(1.65, 0.25, 1.35), gold, 0, 0, 3.8);
  put(hammer, glyphGeometry(4, 0.7, 0.08, 0.16), rune, 0.83, 0, 3.8, PI / 2);
  put(hammer, glyphGeometry(4, 0.7, 0.08, 0.16), rune, -0.83, 0, 3.8, -PI / 2);
  // 焊：唔郁嘅身 + 頭 + 手各自焊
  const bakeGroup = (grp) => {
    const tmp = new THREE.Group();
    while (grp.children.length) {
      const c = grp.children[0];
      if (eyes.includes(c)) {
        grp.remove(c);
        tmp.userData.keep ??= [];
        tmp.userData.keep.push(c);
        continue;
      }
      if (c.isGroup && c !== st) {
        grp.remove(c);
        tmp.userData.groups ??= [];
        tmp.userData.groups.push(c);
        continue;
      }
      grp.remove(c);
      tmp.add(c);
    }
    bake(tmp, grp);
    (tmp.userData.keep || []).forEach((c) => grp.add(c));
    (tmp.userData.groups || []).forEach((c) => grp.add(c));
  };
  const stBaked = new THREE.Group();
  bake(st, stBaked);
  body.remove(st);
  body.add(stBaked);
  bakeGroup(head);
  bakeGroup(hammer);
  bakeGroup(fore);
  bakeGroup(arm);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return { g, body, head, arm, fore, hammer, eyes, rune, eyeM, gold };
}

export function buildForgeHall(scene, { buildGolem } = {}) {
  const root = new THREE.Group();
  root.name = 'runeForgeHall';
  root.position.set(H.x, 0, H.z);
  scene.add(root);
  const W = H.w;
  const D = H.d;
  const HT = H.h;
  // ---------- 唔郁嘅嘢 ----------
  const st = new THREE.Group();
  const floorM = M(0xffffff, { map: tiled(stoneTexture('#55606e', 51), 10, 9), roughness: 0.9 });
  const wallM = M(0xffffff, { map: tiled(stoneTexture('#7f97ab', 52), 8, 3), roughness: 0.9 });
  const pillarM = M(0xffffff, { map: tiled(stoneTexture('#9fb3c3', 53), 1, 3), roughness: 0.85 });
  const darkM = M(0x2a3440, { roughness: 0.9 });
  const woodM = M(0x5b3d26, { roughness: 0.9 });
  const ironM = M(0x66778a, { roughness: 0.35, metalness: 0.25 }); // 冇環境貼圖：metalness 太高會變黑
  const iceM = glowM(0x9be7ff, 0.6, { flatShading: true, roughness: 0.15, transparent: true, opacity: 0.9 });
  const runeM = glowM(0x6ee7ff, 2.2);
  const goldM = glowM(0xffd27a, 1.2, { metalness: 0.4 });
  const snowM = M(0xf2f8ff, { roughness: 0.9 });
  // 地板 + 天花
  put(st, B(W * 2 + 2, 0.4, D * 2 + 2), floorM, 0, -0.2, 0);
  put(st, B(W * 2 + 2, 0.6, D * 2 + 2), darkM, 0, HT + 0.3, 0);
  // 牆（南牆中間留門）
  put(st, B(W * 2 + 2, HT, 1), wallM, 0, HT / 2, -D - 0.5);
  for (const s of [-1, 1]) put(st, B(1, HT, D * 2 + 2), wallM, s * (W + 0.5), HT / 2, 0);
  const doorHalf = 2.2;
  for (const s of [-1, 1]) put(st, B(W - doorHalf, HT, 1), wallM, s * (doorHalf + (W - doorHalf) / 2), HT / 2, D + 0.5);
  put(st, B(doorHalf * 2, HT - 5, 1), wallM, 0, 5 + (HT - 5) / 2, D + 0.5);
  // 牆腳深色石 + 牆頂木樑
  for (const s of [-1, 1]) {
    put(st, B(0.4, 0.8, D * 2), darkM, s * (W - 0.2), 0.4, 0);
    put(st, B(0.5, 0.6, D * 2), woodM, s * (W - 0.25), HT - 0.5, 0);
  }
  put(st, B(W * 2, 0.8, 0.4), darkM, 0, 0.4, -D + 0.2);
  for (let z = -D + 3; z < D; z += 5) put(st, B(W * 2, 0.6, 0.6), woodM, 0, HT - 0.35, z); // 橫樑
  // 石柱（兩邊 + 後面）
  const pillars = [];
  for (let z = -D + 2; z <= D - 2; z += 6.5) for (const s of [-1, 1]) pillars.push([s * (W - 0.9), z]);
  for (const x of [-12, 12]) pillars.push([x, -D + 0.9]);
  for (const [x, z] of pillars) {
    put(st, RB(1.6, HT, 1.6, 0.1), pillarM, x, HT / 2, z);
    put(st, RB(2.0, 0.6, 2.0, 0.1), darkM, x, 0.3, z);
    put(st, RB(2.0, 0.6, 2.0, 0.1), darkM, x, HT - 0.8, z);
    put(st, glyphGeometry(Math.abs(Math.round(x + z)) % 12, 0.7, 0.06, 0.15), runeM, x, 4.2, z + (z < -D + 2 ? 0.82 : 0), x < 0 && z > -D + 2 ? PI / 2 : x > 0 && z > -D + 2 ? -PI / 2 : 0);
    // 冰晶喺柱腳
    for (let k = 0; k < 3; k++) {
      const gm = put(st, new THREE.OctahedronGeometry(0.35 + k * 0.08, 0), iceM, x + (k - 1) * 0.55, 0.45, z + (k % 2 ? 0.7 : -0.7) * (z < -D + 2 ? 0 : 1) + (z < -D + 2 ? 0.95 : 0));
      gm.scale.y = 1.8;
      gm.rotation.z = (k - 1) * 0.3;
    }
  }
  // 旗（柱之間）
  const banners = [];
  let bi = 0;
  for (let z = -D + 5.25; z <= D - 4; z += 6.5) {
    for (const s of [-1, 1]) {
      const m = new THREE.MeshStandardMaterial({ map: bannerTexture(bi % 12, bi % 3 === 0 ? '#ffd27a' : '#6ee7ff'), roughness: 0.9, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, emissive: 0xffffff, emissiveIntensity: 0.12 });
      m.emissiveMap = m.map;
      const bn = put(st, new THREE.PlaneGeometry(1.9, 3.8), m, s * (W - 0.05), 7.4, z, -s * PI / 2);
      banners.push(bn);
      put(st, B(0.12, 0.12, 2.3), woodM, s * (W - 0.15), 9.35, z);
      bi++;
    }
  }
  for (const x of [-9, 9]) {
    const m = new THREE.MeshStandardMaterial({ map: bannerTexture(x > 0 ? 9 : 4, '#ffd27a'), roughness: 0.9, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, emissive: 0xffffff, emissiveIntensity: 0.12 });
    m.emissiveMap = m.map;
    put(st, new THREE.PlaneGeometry(2.4, 4.8), m, x, 7.6, -D + 0.05);
  }
  // 🔥 兩個冰火大爐（兩邊牆中間）
  const hearths = [];
  for (const s of [-1, 1]) {
    const hx = s * (W - 1.8);
    const hz = -2.5;
    put(st, RB(2.6, 3.4, 4.6, 0.15), pillarM, hx, 1.7, hz);
    put(st, RB(2.2, 2.0, 3.0, 0.1), darkM, hx - s * 0.35, 1.3, hz);
    put(st, RB(3.0, 0.5, 5.0, 0.1), darkM, hx, 3.6, hz);
    put(st, RB(2.0, HT - 4, 2.4, 0.1), pillarM, hx + s * 0.2, 3.85 + (HT - 4) / 2, hz); // 煙囪
    put(st, RB(2.8, 0.25, 4.8, 0.08), snowM, hx, 3.92, hz);
    put(st, glyphGeometry(s > 0 ? 2 : 8, 0.9, 0.08, 0.15), runeM, hx - s * 1.31, 3.0, hz, -s * PI / 2);
    for (let k = 0; k < 4; k++) put(st, B(0.4, 0.3, 0.6), woodM, hx - s * 0.5, 0.45, hz - 0.9 + k * 0.6, 0, 0, 0.2 * (k % 2 ? 1 : -1));
    hearths.push({ x: hx - s * 0.6, z: hz, s });
  }
  // ⚒️ 細鐵砧 + 符文桶 + 武器架（周圍）
  const anvil = (x, z, r = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r;
    put(g, RB(0.9, 0.7, 0.9, 0.06), darkM, 0, 0.35, 0);
    put(g, RB(0.55, 0.4, 0.5, 0.05), ironM, 0, 0.9, 0);
    put(g, RB(1.6, 0.35, 0.7, 0.06), ironM, 0, 1.25, 0);
    put(g, new THREE.ConeGeometry(0.32, 0.6, 4), ironM, 1.05, 1.27, 0, 0, 0, -PI / 2);
    put(g, B(0.4, 0.06, 0.2), glowM(0xff8a3d, 2.2), -0.2, 1.45, 0);
    st.add(g);
  };
  anvil(-9, 7, 0.4);
  anvil(9, 7, -0.4);
  anvil(-11, -9, 0.2);
  const barrel = (x, z, col) => {
    put(st, new THREE.CylinderGeometry(0.55, 0.5, 1.2, 10), woodM, x, 0.6, z);
    for (const y of [0.25, 0.95]) put(st, new THREE.CylinderGeometry(0.57, 0.57, 0.08, 10), ironM, x, y, z);
    for (let k = 0; k < 4; k++) {
      const rs = put(st, new THREE.OctahedronGeometry(0.17, 0), glowM(col, 1.8, { flatShading: true }), x + Math.cos(k * 1.6) * 0.25, 1.25, z + Math.sin(k * 1.6) * 0.25);
      rs.scale.y = 1.4;
    }
  };
  barrel(-15.5, 12, 0xffcc80);
  barrel(-14.2, 13.4, 0xffab40);
  barrel(15.5, 12, 0x80d8ff);
  barrel(14.2, 13.6, 0x18ffff);
  barrel(-16, -12.5, 0xff8a65);
  barrel(16, -12.5, 0xb3ecff);
  // 武器架（冰封）
  for (const s of [-1, 1]) {
    const x = s * (W - 0.8);
    const z = 9.5;
    put(st, B(0.2, 2.2, 3), woodM, x, 1.1, z);
    for (let k = 0; k < 3; k++) {
      put(st, B(0.08, 1.8, 0.12), ironM, x - s * 0.25, 1.3, z - 1 + k);
      put(st, new THREE.ConeGeometry(0.14, 0.4, 4), iceM, x - s * 0.25, 2.35, z - 1 + k);
    }
  }
  // 🗿 Rune Giant 嘅大鐵砧 + 地上大符文圈
  const ga = new THREE.Group();
  ga.position.set(GIANT_ANVIL.x - H.x + 3.0, 0, GIANT_ANVIL.z - H.z - 1.6); // 擺喺巨人右手個鎚下面
  put(ga, RB(3.4, 1.4, 2.6, 0.12), darkM, 0, 0.7, 0);
  put(ga, RB(2.2, 1.0, 1.6, 0.1), ironM, 0, 1.9, 0);
  put(ga, RB(5.2, 1.0, 2.2, 0.12), ironM, 0, 2.9, 0);
  put(ga, new THREE.ConeGeometry(0.9, 1.8, 4), ironM, 3.4, 2.95, 0, 0, 0, -PI / 2);
  put(ga, glyphGeometry(9, 0.8, 0.08, 0.15), runeM, 0, 1.9, 0.81);
  st.add(ga);
  // 🔨 Sacrifice Anvil：兩層圓石台 + 冰鐵砧 + 4 枝冰晶柱
  const sx = SACRIFICE_SPOT.x - H.x;
  const sz = SACRIFICE_SPOT.z - H.z;
  put(st, new THREE.CylinderGeometry(3.3, 3.5, 0.35, 10), darkM, sx, 0.17, sz);
  put(st, new THREE.CylinderGeometry(2.5, 2.7, 0.3, 10), pillarM, sx, 0.5, sz);
  put(st, RB(1.6, 0.9, 1.2, 0.1), darkM, sx, 1.1, sz);
  put(st, RB(1.0, 0.5, 0.8, 0.08), ironM, sx, 1.75, sz);
  put(st, RB(2.6, 0.55, 1.1, 0.1), ironM, sx, 2.25, sz);
  put(st, new THREE.ConeGeometry(0.5, 1.1, 4), ironM, sx + 1.75, 2.27, sz, 0, 0, -PI / 2);
  put(st, glyphGeometry(4, 0.6, 0.06, 0.13), runeM, sx, 1.15, sz + 0.62);
  put(st, B(2.2, 0.06, 0.05), runeM, sx, 2.53, sz + 0.56);
  for (const [px, pz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
    put(st, new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6), pillarM, sx + px, 1.15, sz + pz);
    put(st, new THREE.OctahedronGeometry(0.42, 0), iceM, sx + px, 2.35, sz + pz);
  }
  addCollider(H.x + sx, H.z + sz, 1.5);
  // 浮住轉嘅符文圈（郁嘅，唔焊）
  const sacRing = new THREE.Group();
  const sacRingM = glowM(0x8fe9ff, 2.4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const gm = new THREE.Mesh(glyphGeometry(i + 2, 0.42, 0.05, 0.12), sacRingM);
    gm.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9);
    gm.rotation.y = -a + PI / 2;
    sacRing.add(gm);
  }
  sacRing.position.set(sx, 3.4, sz);
  root.add(sacRing);
  // 送寵物嗰下：光柱
  const sacBeamM = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sacBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 14, 20, 1, true), sacBeamM);
  sacBeam.position.set(sx, 7, sz);
  root.add(sacBeam);
  let sacT = 0;
  // 🗿 Golem 架（三層石架）
  const gx = GOLEM_PEDESTAL.x - H.x;
  const gz = GOLEM_PEDESTAL.z - H.z;
  put(st, RB(2.4, 0.5, 6.4, 0.08), darkM, gx, 0.25, gz);
  put(st, RB(2.2, 0.3, 6.2, 0.08), pillarM, gx, 0.6, gz);
  put(st, RB(0.4, 3.2, 6.6, 0.08), woodM, gx - 1.1, 1.6, gz);
  addCollider(H.x + gx, H.z + gz - 2, 1.4);
  addCollider(H.x + gx, H.z + gz + 0, 1.4);
  addCollider(H.x + gx, H.z + gz + 2, 1.4);
  // 地上大符文圈（入口 → 巨人）
  const circleM = new THREE.MeshBasicMaterial({ map: runeCircleTexture('#6ee7ff', 1024), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), circleM);
  circle.rotation.x = -PI / 2;
  circle.position.set(0, 0.03, GIANT_ANVIL.z - H.z + 2.5);
  root.add(circle);
  // 🔥 巨人後面嘅大冰火爐拱門（發光，令巨人個剪影突出）
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, '#bff6ff');
    g.addColorStop(0.6, '#40c4ff');
    g.addColorStop(1, '#1a237e');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  put(st, new THREE.PlaneGeometry(11.4, 11.5), new THREE.MeshBasicMaterial({ map: glowTex }), 0, 5.75, -D + 0.08);
  for (const s of [-1, 1]) {
    put(st, RB(2.2, 13, 2.4, 0.12), pillarM, s * 6.6, 6.5, -D + 1.0);
    put(st, RB(2.8, 0.8, 3.0, 0.1), darkM, s * 6.6, 0.4, -D + 1.0);
    for (let i = 0; i < 4; i++) put(st, glyphGeometry(i * 3 + (s > 0 ? 1 : 0), 0.9, 0.08, 0.15), runeM, s * 6.6, 2.5 + i * 2.6, -D + 2.25);
  }
  put(st, RB(15.6, 2.0, 2.6, 0.15), pillarM, 0, 12.8, -D + 1.0);
  for (let i = 0; i < 7; i++) put(st, glyphGeometry(i + 2, 0.9, 0.08, 0.15), goldM, -4.5 + i * 1.5, 12.8, -D + 2.35);
  put(st, RB(12, 0.7, 3.0, 0.1), darkM, 0, 0.35, -D + 1.4); // 爐口石級
  // 門框（發光）+ 門外雪光
  put(st, B(0.5, 5.4, 1.4), pillarM, -2.4, 2.7, D + 0.5);
  put(st, B(0.5, 5.4, 1.4), pillarM, 2.4, 2.7, D + 0.5);
  put(st, B(5.3, 0.6, 1.4), pillarM, 0, 5.2, D + 0.5);
  put(st, B(4.2, 0.15, 0.2), runeM, 0, 4.85, D - 0.2);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5), new THREE.MeshBasicMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.85 }));
  doorGlow.position.set(0, 2.5, D + 1.05);
  doorGlow.rotation.y = PI;
  root.add(doorGlow);
  // 天花吊燈（兩個鐵圈 + 藍火）
  for (const z of [-4, 7]) {
    put(st, new THREE.TorusGeometry(1.6, 0.12, 6, 20), ironM, 0, HT - 3.2, z, 0, PI / 2);
    put(st, B(0.06, 2.6, 0.06), ironM, 0, HT - 1.9, z);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      put(st, new THREE.ConeGeometry(0.16, 0.45, 6), glowM(0x40c4ff, 2.6), Math.cos(a) * 1.6, HT - 2.85, z + Math.sin(a) * 1.6);
    }
  }
  const baked = new THREE.Group();
  bake(st, baked);
  baked.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false; // 牆／天花唔擋日光（唔係成個大廳黑晒）
      o.userData.noSnow = true;
    }
  });
  root.add(baked);
  // 撞嘢：大鐵砧、大爐、細鐵砧、桶、柱
  const cx = (x, z, r) => addCollider(H.x + x, H.z + z, r);
  cx(ga.position.x - 1.4, ga.position.z, 1.7);
  cx(ga.position.x + 1.4, ga.position.z, 1.7);
  cx(0, GIANT.z - H.z, 3.4);
  cx(-2.8, GIANT.z - H.z, 2.4);
  cx(2.8, GIANT.z - H.z, 2.4);
  for (const h of hearths) {
    cx(h.x + h.s * 0.6, h.z - 1.4, 1.4);
    cx(h.x + h.s * 0.6, h.z + 1.4, 1.4);
  }
  cx(-9, 7, 1.0);
  cx(9, 7, 1.0);
  cx(-11, -9, 1.0);
  for (const [x, z] of pillars) cx(x, z, 1.0);
  for (const [x, z] of [[-15.5, 12], [-14.2, 13.4], [15.5, 12], [14.2, 13.6], [-16, -12.5], [16, -12.5]]) cx(x, z, 0.65);
  cx(sx, sz, 2.2);

  // ---------- 會郁嘅嘢 ----------
  // 🔥 爐火（兩堆，每堆幾個火舌）
  const flameM = glowM(0x40c4ff, 2.8);
  const flameW = glowM(0xe1f5fe, 3.0);
  const flames = [];
  for (const h of hearths) {
    for (let k = 0; k < 5; k++) {
      const f = put(root, new THREE.ConeGeometry(0.28 - k * 0.02, 1.1, 6), k % 2 ? flameW : flameM, h.x + (Math.random() - 0.5) * 0.3, 0.95, h.z - 0.9 + k * 0.45);
      f.userData.ph = Math.random() * 10;
      flames.push(f);
    }
  }
  // 🗿 巨人
  const giant = buildGiant();
  giant.g.position.set(GIANT.x - H.x, 0, GIANT.z - H.z - 1.2);
  giant.g.scale.setScalar(1.35); // 好大隻（大過個爐門少少都得）
  root.add(giant.g);
  // 💡 燈（最多 2 盞）
  const anvilLight = new THREE.PointLight(0x9fe8ff, 40, 26, 1.6);
  anvilLight.position.set(0, 6, GIANT_ANVIL.z - H.z);
  root.add(anvilLight);
  const hallLight = new THREE.PointLight(0xffe0b2, 30, 34, 1.4);
  hallLight.position.set(0, HT - 3, 6);
  root.add(hallLight);
  // ✨ 火花（打鐵 + 爐火）
  const N = 220;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const base = Array.from({ length: N }, () => new THREE.Color());
  let next = 0;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.32, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false;
  root.add(sparks);
  function burst(x, y, z, colors, n = 30, speed = 7, up = 1) {
    for (let i = 0; i < n; i++) {
      const j = next;
      next = (next + 1) % N;
      pos.set([x, y, z], j * 3);
      const a = Math.random() * PI * 2;
      const u = 0.3 + Math.random() * 0.7;
      vel.set([Math.cos(a) * speed * u, (0.6 + Math.random()) * speed * 0.7 * up, Math.sin(a) * speed * u], j * 3);
      life[j] = 0.6 + Math.random() * 0.6;
      base[j].set(colors[i % colors.length]);
    }
  }
  // 🏷️ 牌
  const giantLabel = makeLabel([{ text: '🗿 RUNE GIANT FORGER', color: '#8fe9ff' }, { text: 'Press E at the big anvil', color: '#ffffff' }], 1.3);
  giantLabel.position.set(0, 14.6, GIANT.z - H.z + 1.5);
  root.add(giantLabel);
  const sacSign = makeSign([{ text: '🔨 Sacrifice Anvil', size: 0.36 }, { text: 'Press E: forge bats & gears', size: 0.26 }], 3.2, 1.3, THEMES.ice);
  sacSign.position.set(sx + 3.9, 3.4, sz);
  sacSign.rotation.y = -PI / 2;
  root.add(sacSign);
  const golemSign = makeSign([{ text: '🗿 Golem Shelf', size: 0.36 }, { text: 'Press E: your golems', size: 0.26 }], 2.8, 1.1, THEMES.ice);
  golemSign.position.set(gx + 0.2, 3.6, gz);
  golemSign.rotation.y = PI / 2;
  root.add(golemSign);
  const exitLabel = makeLabel([{ text: '🚪 EXIT', color: '#b3e5fc' }, { text: 'Press E at the door', color: '#ffffff' }], 1.0);
  exitLabel.position.set(0, 6.3, FORGE_EXIT.z - H.z - 0.4);
  root.add(exitLabel);
  // 🗿 Golem 架上面嘅樣板（每種符文一隻）
  const shelfGolems = [];
  if (buildGolem) {
    const shapes = ['boulder', 'owl', 'king', 'crystal', 'knight'];
    RUNE_IDS.forEach((m, i) => {
      const gm = buildGolem(`${m}-${shapes[i]}`);
      gm.position.set(gx + 0.1, 0.75, gz - 2.6 + i * 1.3);
      gm.rotation.y = PI / 2;
      gm.scale.setScalar(0.85);
      root.add(gm);
      shelfGolems.push(gm);
    });
  }

  // ---------- 打鐵動畫 ----------
  let cycle = 0;
  const PERIOD = 2.6;
  let flash = 0;
  let quick = 0; // 玩家打嘢嗰陣：快啲、大力啲
  let onStrike = null;
  const hit = new THREE.Vector3(GIANT_ANVIL.x - H.x + 0.2, 3.5, GIANT_ANVIL.z - H.z - 1.6);
  return {
    root,
    giant,
    burst: (x, y, z, colors, n, speed) => burst(x - H.x, y, z - H.z, colors, n, speed),
    // 玩家打鐵：巨人即刻起鎚 → 大力打落去（onDone 喺打中嗰下叫）
    // 🔨 送寵物：光柱 + 綠葉／冰藍光點向上飛（寵物返大自然）
    sacrificeFx() {
      sacT = 1.6;
      for (let i = 0; i < 4; i++) burst(sx + (Math.random() - 0.5) * 2, 2.6, sz + (Math.random() - 0.5) * 2, ['#69f0ae', '#b9f6ca', '#8fe9ff', '#ffffff'], 30, 5, 2.2);
    },
    strike(onDone) {
      quick = 1;
      cycle = 0;
      onStrike = onDone;
    },
    update(dt, time, p) {
      const near = Math.abs(p.x - H.x) < H.w + 15 && Math.abs(p.z - H.z) < H.d + 15;
      root.visible = near;
      if (!near) {
        if (onStrike) { // 未打完就走咗：即刻完成
          const f = onStrike;
          onStrike = null;
          quick = 0;
          f();
        }
        return;
      }
      const period = quick ? 1.3 : PERIOD;
      const prev = cycle;
      cycle = (cycle + dt / period) % 1;
      const wrapped = cycle < prev;
      // 起鎚（0 → 0.7 慢慢舉高）→ 打落（0.7 → 0.8）→ 停（0.8 → 1）
      let lift;
      if (cycle < 0.7) lift = Math.sin((cycle / 0.7) * PI * 0.5);
      else if (cycle < 0.8) lift = 1 - (cycle - 0.7) / 0.1;
      else lift = 0;
      // lift 0 = 鎚頭啱啱拍落鐵砧；1 = 舉到最高（角度用 node 計過）
      giant.arm.rotation.x = 0.35 - lift * 2.35;
      giant.fore.rotation.x = -lift * 0.6;
      giant.hammer.rotation.x = -0.8 + lift * 1.3;
      giant.body.rotation.x = -0.05 + lift * -0.06;
      giant.head.rotation.x = 0.12 - lift * 0.15 + Math.sin(time * 0.7) * 0.03;
      giant.head.rotation.y = Math.sin(time * 0.4) * 0.15;
      // 眨眼
      const blink = (time % 4.3) < 0.13;
      giant.eyes.forEach((e) => (e.scale.y = blink ? 0.12 : 1));
      // 打中
      const struck = (prev < 0.8 && cycle >= 0.8) || (wrapped && prev < 0.8);
      if (struck) {
        flash = 1;
        const big = quick > 0;
        root.updateMatrixWorld(true);
        giant.hammer.localToWorld(hit.set(0, -0.6, 3.8));
        root.worldToLocal(hit);
        burst(hit.x, hit.y, hit.z, big ? ['#ffffff', '#8fe9ff', '#ffd27a', '#6e7bff'] : ['#ffd27a', '#ff9e40', '#8fe9ff'], big ? 90 : 26, big ? 11 : 6);
        const d = Math.hypot(p.x - (H.x + hit.x), p.z - (H.z + hit.z));
        if (d < 30) this.onClang?.(big, d);
        if (big) {
          quick = 0;
          const f = onStrike;
          onStrike = null;
          f?.();
        }
      }
      flash = Math.max(0, flash - dt * 2.5);
      anvilLight.intensity = 28 + flash * 120 + Math.sin(time * 7) * 3;
      giant.rune.emissiveIntensity = 2.1 + flash * 2 + Math.sin(time * 1.6) * 0.4;
      giant.eyeM.emissiveIntensity = 2.6 + Math.sin(time * 2.2) * 0.4;
      circleM.opacity = 0.6 + flash * 0.4 + Math.sin(time * 1.2) * 0.1;
      circle.rotation.z = time * 0.05;
      // 爐火
      for (const f of flames) {
        const s = 0.8 + Math.sin(time * 9 + f.userData.ph) * 0.2 + Math.sin(time * 15 + f.userData.ph) * 0.1;
        f.scale.set(1, s, 1);
        f.position.y = 0.6 + s * 0.45;
      }
      flameM.emissiveIntensity = 2.4 + Math.sin(time * 11) * 0.4;
      if (Math.random() < dt * 10) {
        const h = hearths[Math.random() < 0.5 ? 0 : 1];
        burst(h.x, 1.4, h.z + (Math.random() - 0.5) * 1.6, ['#40c4ff', '#e1f5fe'], 2, 1.6, 1.4);
      }
      // 🔨 Sacrifice Anvil 符文圈 + 光柱
      sacRing.rotation.y = time * (0.5 + sacT * 2);
      sacRing.position.y = 3.4 + Math.sin(time * 1.5) * 0.15 + sacT * 0.6;
      sacRingM.emissiveIntensity = 2 + Math.sin(time * 3) * 0.5 + sacT * 3;
      sacT = Math.max(0, sacT - dt);
      sacBeamM.opacity = Math.min(1, sacT) * 0.55;
      sacBeam.visible = sacT > 0;
      // 樣板 Golem 擺下擺下
      shelfGolems.forEach((gm, i) => gm.userData.animate?.(time + i, 0));
      // 火花
      for (let j = 0; j < N; j++) {
        if (life[j] <= 0) {
          col[j * 3] = col[j * 3 + 1] = col[j * 3 + 2] = 0;
          continue;
        }
        life[j] -= dt;
        vel[j * 3 + 1] -= 12 * dt;
        pos[j * 3] += vel[j * 3] * dt;
        pos[j * 3 + 1] = Math.max(0.05, pos[j * 3 + 1] + vel[j * 3 + 1] * dt);
        pos[j * 3 + 2] += vel[j * 3 + 2] * dt;
        const f = Math.max(0, life[j]) * 1.8;
        col[j * 3] = base[j].r * f;
        col[j * 3 + 1] = base[j].g * f;
        col[j * 3 + 2] = base[j].b * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}
