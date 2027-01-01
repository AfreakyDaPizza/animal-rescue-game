// ⬆️ 彈床同重量餐廳嘅升級牌（小朋友 2026-12-18：「where is the sign to upgrade the trampoline and the restaurant」）
// 好似 Animal Rescue 跑步機升級牌：而家幾級、下一級、幾錢、撳 E 升級；牌框同彈床／餐廳顏色跟等級變（TIER_COLORS）
import * as THREE from 'three';
import { TIER_COLORS, TRAMPS, WEIGHTS } from './data/balance.js';
import { state } from './state.js';
import { drawLabel, box, cyl, mat, mergeStatic, money } from './kit.js';
import { interactables } from './hub.js';
import { addSolid } from './world.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// 一塊升級牌：兩條柱 + 發光框 + canvas 字（每次有變先重畫）
function buildBoard(scene, x, z, rotY) {
  const g = new THREE.Group();
  const post = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
  box(g, 0.25, 3.2, 0.25, post, -1.9, 1.6, 0);
  box(g, 0.25, 3.2, 0.25, post, 1.9, 1.6, 0);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, emissive: 0x000000, roughness: 0.4, metalness: 0.3 });
  const frame = box(g, 4.4, 2.6, 0.2, frameMat, 0, 2.9, -0.05);
  frame.userData.keep = true;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.4), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 2.9, 0.06);
  g.add(face);
  const back = new THREE.Mesh(face.geometry, face.material); // 後面都睇到啲字
  back.position.set(0, 2.9, -0.16);
  back.rotation.y = Math.PI;
  g.add(back);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  scene.add(g);
  addSolid(x, z, 4.4, 0.6, 3, rotY);
  let key = '';
  return {
    g, frameMat,
    draw(lines, bg, border) {
      const k = JSON.stringify([lines, bg, border]);
      if (k === key) return;
      key = k;
      drawLabel(c.getContext('2d'), 512, 300, lines, { bg, border, radius: 24 });
      tex.needsUpdate = true;
    },
  };
}

export function createUpgradeBoards(scene, hub) {
  // 牌企喺彈床／餐廳旁邊，向住 Hub 中心
  const place = (obj, side, dist) => {
    const p = obj.position;
    const toC = Math.atan2(-p.x, -p.z);
    const right = new THREE.Vector3(Math.cos(toC), 0, -Math.sin(toC));
    const fwd = new THREE.Vector3(Math.sin(toC), 0, Math.cos(toC));
    const at = new THREE.Vector3(p.x, 0, p.z).addScaledVector(right, side).addScaledVector(fwd, dist);
    return { x: at.x, z: at.z, rot: toC, fx: at.x + fwd.x * 2.2, fz: at.z + fwd.z * 2.2 };
  };
  const t = place(hub.trampoline, -5.4, 1);
  const w = place(hub.restaurant, 6.2, 3.5);
  const U = {
    tramp: { board: buildBoard(scene, t.x, t.z, t.rot) },
    weight: { board: buildBoard(scene, w.x, w.z, w.rot) },
    hub,
  };
  interactables.push({ id: 'trampUp', x: t.fx, z: t.fz, r: 3, text: '⬆️ Upgrade the trampoline' });
  interactables.push({ id: 'weightUp', x: w.fx, z: w.fz, r: 3, text: '⬆️ Upgrade your weight level' });
  applyLooks(U);
  return U;
}

// 🐉🪙✨ 彈床 Lv17–19 自己一款外觀（小朋友 2027-01-01「3 new levels for trampoline」）：
//   Lv17 Dragon Scale = 一圈發光龍鱗 + 兩個石龍頭；Lv18 Midas Gold = 金柱 + 金幣邊 + 紅寶石；Lv19 Divine = 浮空光環 + 天使翼 + 光柱
const TRAMP_R = 3.2;
function trampExtra(lv) {
  const g = new THREE.Group();
  if (lv === 17) {
    const scale = mat(0x40c4ff, { flat: true, emissive: 0x0277bd, ei: 0.9, rough: 0.3, metal: 0.4 });
    const stone = mat(0x5b6270, { flat: true });
    const eye = mat(0x80d8ff, { emissive: 0x40c4ff, ei: 2 });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 6), scale);
      m.position.set(Math.cos(a) * (TRAMP_R + 0.55), 1.0, Math.sin(a) * (TRAMP_R + 0.55));
      m.rotation.set(Math.PI / 2 - 0.5, -a + Math.PI / 2, 0, 'YXZ');
      g.add(m);
    }
    for (const sd of [-1, 1]) {
      const x = sd * (TRAMP_R + 0.9);
      box(g, 0.9, 1.6, 0.9, stone, x, 0.8, 0);
      box(g, 0.9, 0.8, 1.3, stone, x, 1.9, 0.2);
      box(g, 0.6, 0.45, 0.6, stone, x, 1.75, 1.0);
      box(g, 0.14, 0.14, 0.05, eye, x + 0.2, 2.05, 0.86);
      box(g, 0.14, 0.14, 0.05, eye, x - 0.2, 2.05, 0.86);
      box(g, 0.12, 0.12, 0.8, stone, x + 0.25, 2.45, -0.3, { rx: -0.6 });
      box(g, 0.12, 0.12, 0.8, stone, x - 0.25, 2.45, -0.3, { rx: -0.6 });
    }
  } else if (lv === 18) {
    const gold = mat(0xffc107, { metal: 0.75, rough: 0.28, emissive: 0x4a3000, ei: 0.4 });
    const ruby = mat(0xff1744, { emissive: 0xd50000, ei: 1.2, rough: 0.15 });
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12), gold);
      c.position.set(Math.cos(a) * (TRAMP_R + 0.5), 0.5 + (k % 2) * 0.12, Math.sin(a) * (TRAMP_R + 0.5));
      c.rotation.set(Math.PI / 2, 0, -a);
      g.add(c);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * (TRAMP_R + 1.1);
      const z = Math.sin(a) * (TRAMP_R + 1.1);
      cyl(g, 0.28, 0.32, 2.2, gold, x, 1.1, z, 10);
      box(g, 0.75, 0.2, 0.75, gold, x, 2.3, z);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), ruby);
      gem.position.set(x, 2.75, z);
      g.add(gem);
    }
  } else if (lv === 19) {
    const white = mat(0xfffdf2, { emissive: 0xfff3b0, ei: 0.6 });
    const gold = mat(0xffd54f, { emissive: 0xffc400, ei: 0.6, metal: 0.4, rough: 0.35 });
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const l = 2.6 - k * 0.3;
        box(g, l, 0.1, 0.42, k % 2 ? white : gold, sd * (TRAMP_R + 0.4 + l * 0.42), 1.2 + k * 0.42, -0.2, { rz: sd * (0.75 - k * 0.12) });
      }
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(TRAMP_R * 0.7, 0.14, 8, 40), new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd740, emissiveIntensity: 2.4 }));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 5.2;
    halo.userData.keep = true;
    halo.userData.spin = true;
    g.add(halo);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(TRAMP_R * 0.9, TRAMP_R, 10, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 6;
    beam.userData.keep = true;
    g.add(beam);
  }
  mergeStatic(g);
  return g;
}

// 彈床 + 餐廳跟等級換色（餐廳仲會跟等級變大）
export function applyLooks(U) {
  const tl = Math.max(1, state.tramp || 1);
  const [tb, tt, tg] = TIER_COLORS[tl - 1];
  const L = U.hub.trampoline.userData.look;
  L.frame.material.color.setHex(tt);
  L.frame.material.metalness = tl >= 3 ? 0.6 : 0.3;
  L.pad.material.color.setHex(tg || 0xffeb3b);
  L.pad.material.emissive.setHex(tg && tl >= 5 ? tg : 0);
  L.pad.material.emissiveIntensity = 0.35;
  L.halo.visible = tl >= 5;
  L.halo.material.color.setHex(tg || 0xffffff);
  U.hub.trampoline.userData.paintBed(hex(tb), hex(tg || 0xff4081));
  if (U.trampExtraLv !== tl) {
    U.trampExtra?.removeFromParent();
    U.trampExtra = tl >= 17 ? trampExtra(tl) : null;
    if (U.trampExtra) U.hub.trampoline.add(U.trampExtra);
    U.trampExtraLv = tl;
  }
  U.hub.restaurant.userData.setLevel?.(state.weight);
  const wl = state.weight;
  const [wb, wt, wg] = TIER_COLORS[wl - 1];
  const R = U.hub.restaurant.userData.look;
  R.roof.material.color.setHex(wl === 1 ? 0xe53935 : wb);
  R.trim.material.color.setHex(wt);
  R.trim.material.emissive.setHex(wg && wl >= 5 ? wg : 0);
  R.trim.material.emissiveIntensity = 0.8;
  U.tramp.board.frameMat.color.setHex(tt);
  U.tramp.board.frameMat.emissive.setHex(tg || 0);
  U.tramp.board.frameMat.emissiveIntensity = tg ? 0.5 : 0;
  U.weight.board.frameMat.color.setHex(wt);
  U.weight.board.frameMat.emissive.setHex(wg || 0);
  U.weight.board.frameMat.emissiveIntensity = wg ? 0.5 : 0;
}

// 每格（平）：牌上面嘅字（夠錢 = 綠色）；彈床光圈轉
export function updateUpgradeBoards(U, t, { touch = false } = {}) {
  const key = touch ? 'USE' : 'E';
  const tl = Math.max(1, state.tramp || 1);
  const tn = TRAMPS[tl];
  U.tramp.board.draw([
    { text: '🤸 TRAMPOLINE UPGRADE', size: 40, color: '#80d8ff' },
    { text: `Lv${tl} ${TRAMPS[tl - 1].name} · bar ×${TRAMPS[tl - 1].fill}`, size: 34 },
    tn ? { text: `Next: ${tn.name} (×${tn.fill})`, size: 30, color: '#ffe082' } : { text: 'MAX LEVEL!', size: 34, color: '#ffd54f' },
    tn ? { text: `${money(tn.cost)} · press ${key}`, size: 36, color: state.money >= tn.cost ? '#76ff03' : '#ff8a80' } : { text: '⭐⭐⭐', size: 30 },
  ], 'rgba(13,27,52,0.95)', hex(TIER_COLORS[tl - 1][1]));
  const wl = state.weight;
  const wn = WEIGHTS[wl];
  U.weight.board.draw([
    { text: '🍔 WEIGHT UPGRADE', size: 40, color: '#ffb74d' },
    { text: `Lv${wl} ${WEIGHTS[wl - 1].name} · max ${WEIGHTS[wl - 1].kg} kg`, size: 34 },
    wn ? { text: `Next: ${wn.name} (${wn.kg} kg)`, size: 30, color: '#ffe082' } : { text: 'MAX LEVEL!', size: 34, color: '#ffd54f' },
    wn ? { text: `${money(wn.cost)} · press ${key}`, size: 36, color: state.money >= wn.cost ? '#76ff03' : '#ff8a80' } : { text: '⭐⭐⭐', size: 30 },
  ], 'rgba(52,20,13,0.95)', hex(TIER_COLORS[wl - 1][1]));
  if (U.trampExtra) for (const o of U.trampExtra.children) if (o.userData.spin) (o.rotation.z = t * 0.8), (o.position.y = 5.2 + Math.sin(t * 2) * 0.2);
  const L = U.hub.trampoline.userData.look;
  if (L.halo.visible) {
    L.halo.rotation.z = t;
    L.halo.position.y = 1.2 + Math.sin(t * 2) * 0.15;
  }
}
