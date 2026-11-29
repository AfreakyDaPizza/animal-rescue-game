// 🧊 Winter Tundra 秘密（Issue #25 小朋友：「推得郁嘅冰磚 → 秘密隧道」，隧道之後會去 Fusion）
// 左邊石崖前面有一大嚿冰磚（入面隱約見到藍光）。行埋去頂住佢一路行 → 冰磚沿住崖邊滑開 → 露出隧道口
// 隧道（冰牆 + 發光水晶紋）→ 盡頭一間圓房：封住嘅發光冰門 + 「🔮 FUSION — coming soon」牌
// 推開咗記喺 state.tundraTunnelOpen（之後再嚟冰磚已經喺旁邊）；tundraSecret.open = 隧道行唔行得（world.js isWalkable）
// main.js：createTundraSecret(scene, { popup, announce, play }) → { update(dt, t, pos, feetY), interaction(pos) }

import * as THREE from 'three';
import { tiledBox } from './biomeArt.js';
import { addPlatform, colliders, tundra, tundraSecret, TUNDRA_RECT, TUNDRA_TUNNEL, TUNDRA_TUNNEL_Z, TUNDRA_CHAMBER, KINGDOM_Y, bakeStatic } from './world.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { state, save } from './state.js';

const BLOCK = 4.6; // 冰磚大細（米）
const SLIDE = 6.5; // 推開幾遠先算開咗（最多）
const PUSH_SPEED = 2.6; // 米／秒

function add(parent, geo, m, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createTundraSecret(scene, { popup, announce, play }) {
  const view = new THREE.Group();
  view.position.y = KINGDOM_Y;
  scene.add(view);
  const root = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x46546a, roughness: 0.9, flatShading: true });
  const iceWall = new THREE.MeshStandardMaterial({ color: 0x9fd2f5, roughness: 0.15, metalness: 0.1, emissive: 0x1565c0, emissiveIntensity: 0.35, flatShading: true });
  const vein = new THREE.MeshStandardMaterial({ color: 0x7fe9ff, emissive: 0x40c4ff, emissiveIntensity: 1.8, roughness: 0.2 });
  const veinP = new THREE.MeshStandardMaterial({ color: 0xd1a6ff, emissive: 0xb388ff, emissiveIntensity: 1.6, roughness: 0.2 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf2f7fd, roughness: 0.95 });
  const T = TUNDRA_TUNNEL;
  const C = TUNDRA_CHAMBER;
  const z0 = TUNDRA_TUNNEL_Z;
  const H = 5; // 隧道高

  // ---- 隧道：地（冰）、兩邊冰牆（一嚿嚿凹凸）、頂（石 + 冰柱）、牆上發光水晶紋 ----
  addPlatform(T, KINGDOM_Y);
  addPlatform(C, KINGDOM_Y);
  const len = T.maxX - T.minX;
  const cx = (T.minX + T.maxX) / 2;
  add(root, tiledBox(len, 13, T.maxZ - T.minZ + 6, 3), stone, cx, -6.5, z0, false); // 下面嘅石（接住島）
  add(root, new THREE.BoxGeometry(len, 0.08, T.maxZ - T.minZ), new THREE.MeshStandardMaterial({ color: 0xbfe3fb, roughness: 0.1, metalness: 0.25, emissive: 0x0d47a1, emissiveIntensity: 0.25 }), cx, 0.03, z0, false);
  for (const s of [-1, 1]) {
    const wz = z0 + s * ((T.maxZ - T.minZ) / 2 + 0.8);
    add(root, tiledBox(len, H + 6, 1.6, 2.5), stone, cx, (H + 6) / 2 - 0.5, wz + s * 0.6);
    for (let x = T.minX + 1; x < T.maxX - 1; x += 2.2) {
      const h = H - 0.5 + Math.sin(x * 1.7) * 0.8;
      add(root, new THREE.BoxGeometry(2.3, h, 0.7 + Math.abs(Math.sin(x)) * 0.4), iceWall, x, h / 2, wz - s * 0.2, false);
      if (Math.round(x) % 3 === 0) add(root, new THREE.BoxGeometry(0.18, 1.6 + Math.abs(Math.sin(x * 2.3)), 0.15), Math.round(x) % 2 ? vein : veinP, x + 0.4, 1.4 + Math.abs(Math.sin(x * 0.7)) * 1.5, wz - s * 0.62, false).rotation.z = Math.sin(x) * 0.6;
    }
  }
  add(root, tiledBox(len, 2.5, T.maxZ - T.minZ + 4, 3), stone, cx, H + 1.2, z0); // 頂
  for (let x = T.minX + 1.5; x < T.maxX - 1; x += 1.8) {
    const l = 0.6 + Math.abs(Math.sin(x * 3.1)) * 1.2;
    add(root, new THREE.ConeGeometry(0.16, l, 5), iceWall, x, H - l / 2, z0 + Math.sin(x * 1.9) * 1.6, false).rotation.x = Math.PI;
  }
  // 地上一粒粒發光小水晶（帶路）
  for (let x = T.minX + 2; x < T.maxX - 2; x += 3) for (const s of [-1, 1]) add(root, new THREE.OctahedronGeometry(0.22, 0), s > 0 ? vein : veinP, x, 0.25, z0 + s * 1.7, false).scale.y = 1.8;

  // ---- 盡頭圓房：冰牆、冰頂、地上魔法陣、封住嘅發光冰門 + 牌 ----
  const ccx = (C.minX + C.maxX) / 2;
  const R = (C.maxZ - C.minZ) / 2;
  add(root, tiledBox(C.maxX - C.minX + 4, 13, C.maxZ - C.minZ + 4, 3), stone, ccx, -6.5, z0, false);
  add(root, new THREE.CylinderGeometry(R, R, 0.08, 40), new THREE.MeshStandardMaterial({ color: 0xa9d8f7, roughness: 0.1, metalness: 0.3, emissive: 0x0d47a1, emissiveIntensity: 0.3 }), ccx, 0.03, z0, false);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32) continue; // 東邊（隧道入口）留空
    const h = 7 + Math.sin(i * 1.7) * 1.5;
    const m = add(root, new THREE.BoxGeometry(2.8, h, 1.4), i % 2 ? iceWall : stone, ccx + Math.cos(a) * (R + 0.6), h / 2, z0 + Math.sin(a) * (R + 0.6));
    m.rotation.y = -a + Math.PI / 2;
    if (i % 3 === 0) add(root, new THREE.BoxGeometry(0.2, 2.2, 0.2), vein, ccx + Math.cos(a) * (R - 0.2), 2.4, z0 + Math.sin(a) * (R - 0.2), false);
  }
  const dome = add(root, new THREE.SphereGeometry(R + 1.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f5a7a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x0d2b4d, emissiveIntensity: 0.4 }), ccx, 6.5, z0, false);
  dome.scale.y = 0.5;
  // 天花吊住嘅發光冰柱
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const r = 2 + (i % 4) * 1.6;
    const l = 1 + (i % 3) * 0.6;
    add(root, new THREE.ConeGeometry(0.2, l, 5), i % 2 ? vein : iceWall, ccx + Math.cos(a) * r, 9 - l / 2 - r * 0.25, z0 + Math.sin(a) * r, false).rotation.x = Math.PI;
  }
  bakeStatic(root, view);

  // 會郁：地上魔法陣、封住嘅冰門（西邊牆）、牌、浮住嘅符文水晶
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const runes = [R - 1.5, R - 3, 2.2].map((r, i) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.18, r, i === 2 ? 6 : 48), runeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(ccx, 0.08 + i * 0.01, z0);
    view.add(m);
    return m;
  });
  const door = new THREE.Group();
  door.position.set(C.minX + 1.2, 0, z0);
  door.rotation.y = Math.PI / 2;
  view.add(door);
  add(door, tiledBox(7.5, 8, 1.2, 2), stone, 0, 4, -0.4);
  const sealMat = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x7c4dff, emissiveIntensity: 1.2, transparent: true, opacity: 0.85, roughness: 0.1 });
  const seal = add(door, new THREE.CircleGeometry(2.6, 6), sealMat, 0, 3.6, 0.25, false);
  const sealRing = add(door, new THREE.TorusGeometry(2.8, 0.18, 6, 6), vein, 0, 3.6, 0.3, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(door, new THREE.OctahedronGeometry(0.3, 0), veinP, Math.cos(a) * 3.3, 3.6 + Math.sin(a) * 3.3, 0.3, false);
  }
  const sign = makeSign([
    { text: '🔮 FUSION 🔮', size: 0.3, color: '#e1bee7' },
    { text: 'The ice seal is still frozen...', size: 0.13 },
    { text: 'COMING SOON', size: 0.22, color: '#80d8ff' },
  ], 5, 2.2, THEMES.ice);
  sign.position.set(0, 1.2, 0.5);
  door.add(sign);
  const label = makeLabel([{ text: '🧊 Secret Ice Chamber', color: '#b3e5fc' }], 1.3);
  label.position.set(0, 8.6, 0.5);
  door.add(label);
  const floaters = Array.from({ length: 5 }, (_, i) => {
    const m = add(view, new THREE.OctahedronGeometry(0.4, 0), i % 2 ? vein : veinP, ccx, 3, z0, false);
    return { m, a: (i / 5) * Math.PI * 2 };
  });

  // ---- 冰磚：一大嚿半透明冰，入面有藍光（隱約見到後面有嘢）----
  const startZ = z0;
  const block = new THREE.Group();
  const bx = TUNDRA_RECT.minX + BLOCK / 2 + 0.2;
  const iceBlockMat = new THREE.MeshStandardMaterial({ color: 0xc8ecff, roughness: 0.08, metalness: 0.15, emissive: 0x1e88e5, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 });
  add(block, tiledBox(BLOCK, BLOCK, BLOCK, 2.3), iceBlockMat, 0, BLOCK / 2, 0);
  add(block, new THREE.BoxGeometry(BLOCK + 0.1, 0.5, BLOCK + 0.1), snow, 0, BLOCK + 0.1, 0); // 頂嘅雪
  add(block, new THREE.OctahedronGeometry(0.9, 0), vein, 0, BLOCK / 2, 0, false).scale.y = 1.5; // 入面隱約發光
  for (const [x, z] of [[-1.6, BLOCK / 2], [1.2, BLOCK / 2], [0, -BLOCK / 2]]) add(block, new THREE.ConeGeometry(0.15, 0.7, 5), iceWall, x, BLOCK - 0.3, z, false).rotation.x = Math.PI;
  // 地上兩條擦花咗嘅痕（提你可以推）
  for (const s of [-1, 1]) add(view, new THREE.BoxGeometry(0.25, 0.03, SLIDE + BLOCK), new THREE.MeshStandardMaterial({ color: 0xa8c6e4 }), bx + s * 1.4, 0.04, startZ + (SLIDE) / 2, false);
  view.add(block);
  const hint = makeLabel([{ text: '🧊 ...a strange ice block', color: '#e1f5fe' }, { text: 'Push it!', color: '#80d8ff' }], 2.4);
  hint.position.set(0, BLOCK + 1.8, 0);
  block.add(hint);
  const col = { x: bx, z: startZ, r: BLOCK / 2 + 0.25 };
  colliders.push(col);
  let offset = state.tundraTunnelOpen ? SLIDE : 0;
  const place = () => {
    block.position.set(bx, 0, startZ + offset);
    col.z = startZ + offset;
  };
  place();

  return {
    update(dt, t, pos, feetY) {
      const show = tundra.open;
      view.visible = show;
      tundraSecret.open = show && offset >= SLIDE - 0.3;
      col.r = show ? BLOCK / 2 + 0.25 : 0;
      if (!show) return;
      hint.visible = offset < 0.5;
      // 推：企喺冰磚南邊或者北邊、頂住佢（喺佢 x 範圍入面、貼住）→ 冰磚向前滑
      if (offset < SLIDE && Math.abs(feetY - KINGDOM_Y) < 1) {
        const dx = pos.x - block.position.x;
        const dz = pos.z - block.position.z;
        if (Math.abs(dx) < BLOCK / 2 + 0.1 && Math.abs(dz) < BLOCK / 2 + 0.95) {
          const dir = dz < 0 ? 1 : -1; // 由北邊推 → 向南滑；由南邊推 → 向北滑（向北推返入去冇用，限住 0）
          const before = offset;
          offset = THREE.MathUtils.clamp(offset + dir * PUSH_SPEED * dt, 0, SLIDE);
          if (offset !== before) {
            place();
            if (Math.floor(before * 2) !== Math.floor(offset * 2)) play('slam');
          }
          if (offset >= SLIDE) {
            state.tundraTunnelOpen = true;
            save();
            play('crystal');
            announce('🧊 You found a SECRET ICE TUNNEL! 🧊');
            setTimeout(() => popup('Walk into the tunnel... what is at the end? 👀'), 1800);
          }
        }
      }
      if (offset >= SLIDE && !state.tundraTunnelOpen) { // 記住（萬一存檔載入咗新 state）
        state.tundraTunnelOpen = true;
        save();
      }
      // 動畫
      runes.forEach((m, i) => (m.rotation.z = t * (i % 2 ? -0.3 : 0.45)));
      runeMat.opacity = 0.45 + Math.sin(t * 2) * 0.15;
      seal.rotation.z = t * 0.4;
      sealRing.rotation.z = -t * 0.25;
      sealMat.emissiveIntensity = 1.0 + Math.sin(t * 2.5) * 0.4;
      vein.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.5;
      floaters.forEach((f, i) => f.m.position.set(ccx + Math.cos(f.a + t * 0.6) * 3.2, 2.6 + Math.sin(t * 1.5 + i) * 0.5, z0 + Math.sin(f.a + t * 0.6) * 3.2));
    },
    // 🔐 控制面板（Issue #25）：即刻開／閂隧道
    setOpen(open) {
      offset = open ? SLIDE : 0;
      place();
    },
    // 行近封住嘅門：提示
    interaction(pos) {
      if (!tundraSecret.open) return null;
      if (Math.hypot(pos.x - (C.minX + 2), pos.z - z0) < 4) return { prompt: '🔒 The ice seal is frozen shut... 🔮 FUSION is coming soon!' };
      return null;
    },
  };
}
