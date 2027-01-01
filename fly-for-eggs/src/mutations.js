// 🌟 變異活動（小朋友原稿：「every 15 minutes will be an mutation event hold out your pets in you new inventory and it might get hit with the mutation」）
// 跟真實時鐘：每 EVENT_EVERY 秒一次（:00、:15、:30、:45），開頭 EVENT_LENGTH 秒係活動時間；邊款變異 = 跟時段輪（同一時間個個玩家一樣）
// 活動期間：成個地圖變樣（天、霧、粒子、草山邊、地面），手上揸住寵物（🎒 背包 → Hold）就有機會俾變異打中
// 寵物外觀借用 Animal Rescue 嘅變異特效（src/fireAura.js addFireAura）；windy／giant 用自己嘅
import * as THREE from 'three';
import { MUTATIONS, EVENT_EVERY, EVENT_LENGTH, EVENT_HIT_EVERY, EVENT_HIT_CHANCE } from './data/balance.js';
import { addFireAura } from '../../src/fireAura.js';
import { addNyAura } from './nyAuras.js';

export const mutationOf = (id) => MUTATIONS.find((m) => m.id === id);
export const ev = { forced: null, forcedUntil: 0 }; // 🛠️ AP 強制開
const ORDER = ['gold', 'windy', 'diamond', 'blizzard', 'zen', 'inferno', 'giant', 'hacked', 'cosmic'];

// 而家有冇活動：{ kind, left（仲有幾多秒）, next（下次邊款）, nextIn（幾耐之後開）}
export function eventNow(now = Date.now()) {
  if (ev.forced && now < ev.forcedUntil) return { kind: ev.forced, left: (ev.forcedUntil - now) / 1000, next: null, nextIn: 0 };
  ev.forced = null;
  const ms = EVENT_EVERY * 1000;
  const idx = Math.floor(now / ms);
  const into = (now % ms) / 1000;
  const kindAt = (i) => ORDER[((i % ORDER.length) + ORDER.length) % ORDER.length];
  if (into < EVENT_LENGTH) return { kind: kindAt(idx), left: EVENT_LENGTH - into, next: kindAt(idx + 1), nextIn: EVENT_EVERY - into };
  return { kind: null, left: 0, next: kindAt(idx + 1), nextIn: EVENT_EVERY - into };
}
// seconds：幾耐（冇 = EVENT_LENGTH）；📢 Admin Abuse 天氣用佢開 🎆🎇🐉 新年變異
export function forceEvent(kind, seconds = EVENT_LENGTH) {
  ev.forced = kind;
  ev.forcedUntil = kind ? Date.now() + seconds * 1000 : 0;
}

// 寵物 $/s：基本 × (1 + 每款變異加幾多)（加埋，唔係乘，唔會爆數）
export function petMoney(pet) {
  const add = (pet.mutations || []).reduce((a, id) => a + ((mutationOf(id)?.money || 1) - 1), 0);
  return pet.money * (1 + add);
}
export const mutationText = (pet) => (pet.mutations || []).map((id) => mutationOf(id)?.emoji || '').join('');

// 喺模型上面加變異外觀（地塊、手上嘅寵物都用）
export function decoratePet(model, pet) {
  for (const id of pet.mutations || []) {
    const m = mutationOf(id);
    if (!m) continue;
    if (m.aura) addFireAura(model, m.aura);
    if (m.ny) addNyAura(model, m.ny); // 🎆🎇🐉 新年變異（nyAuras.js）
    if (id === 'windy') addWind(model);
    if (id === 'giant') model.scale.multiplyScalar(m.scale || 1.7);
  }
}
// 💨 Windy：圍住寵物轉嘅白色風線
function addWind(model) {
  if (model.userData.wind) return;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const inv = 1 / (model.scale.x || 1);
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let k = 0; k < 3; k++) {
    const r = Math.max(size.x, size.z) * (0.55 + k * 0.12) * inv;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03 * r, 4, 28, Math.PI * 1.2), m);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = (size.y * (0.25 + k * 0.28)) * inv;
    g.add(ring);
  }
  g.userData.isMutationAura = true;
  model.add(g);
  model.userData.wind = g;
}
export function animateWind(model, t) {
  const g = model.userData.wind;
  if (!g) return;
  g.children.forEach((r, k) => (r.rotation.z = t * (2 + k) * (k % 2 ? -1 : 1)));
}

// ---------------- 🌍 地圖換樣 ----------------
// sky：[頂, 地平線, 霧]；hill：草山顏色（null = 正常綠）；ground：地面顏色；particle：粒子顏色
export const LOOKS = {
  gold: { sky: [0x8a5a00, 0xffd54f, 0xffe7a0], hill: 0xffc93c, ground: 0xffe082, particle: 0xffd700 },
  diamond: { sky: [0x2a7ab0, 0xc6f6ff, 0xd8fbff], hill: 0x9ff0ff, ground: 0xd0f8ff, particle: 0xe0ffff },
  windy: { sky: [0x6f9fc0, 0xe6f4f1, 0xdbeee9], hill: 0x9ccc65, ground: 0xc5e1a5, particle: 0xffffff, wind: true },
  giant: { sky: [0x4a6fd0, 0xffe0b2, 0xffe6c4], hill: 0x66bb6a, ground: null, particle: 0xff9800, hillScale: 1.9 },
  blizzard: { sky: [0x7f9fbf, 0xeef4fb, 0xe4edf6], hill: 0xffffff, ground: 0xf4f9ff, particle: 0xffffff, snow: true },
  cosmic: { sky: [0x12063a, 0x6a1b9a, 0x2a1050], hill: 0x7e57c2, ground: 0x9575cd, particle: 0xea80fc, stars: true },
  zen: { sky: [0xd98cb3, 0xffe4ec, 0xfbe0ea], hill: 0xf48fb1, ground: 0xf8bbd0, particle: 0xffc1e3 },
  hacked: { sky: [0x020d04, 0x0b3d16, 0x05200b], hill: 0x00e676, ground: 0x1b5e20, particle: 0x00ff41, stars: true },
  inferno: { sky: [0x3a0800, 0xff5722, 0x6a1a08], hill: 0x5d1a0a, ground: 0x8d3a1a, particle: 0xff6d00 },
  // 🎆🎇🐉 新年（Admin Abuse 天氣）：fireworks = 天上會爆煙花（fireworks.js）
  fireworks: { sky: [0x070b2a, 0x3b1f6e, 0x1c1240], hill: 0x5e35b1, ground: 0x7e57c2, particle: 0xff80ab, stars: true, fireworks: true },
  y2027: { sky: [0x0b1030, 0xffb300, 0x3a2a40], hill: 0xffca28, ground: 0xffe082, particle: 0xffd740, stars: true, fireworks: true },
  dragon: { sky: [0x4a0505, 0xff7043, 0x7a1f0a], hill: 0xc62828, ground: 0xef9a9a, particle: 0xffd54f, wind: true },
};

export function createEventFx(scene) {
  const N = 260;
  const pos = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  // ⚡ 打中嘅光柱（由天跌落寵物度）
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.9, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  bolt.geometry.translate(0, 0.5, 0);
  bolt.visible = false;
  scene.add(bolt);
  return { pts, bolt, boltT: 0, k: 0, kind: null, seeds: Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]), hillOrig: null };
}

// 每格：k = 活動有幾「濃」（淡入淡出）；回傳 k
export function updateEventFx(F, dt, t, kind, center, hub) {
  const target = kind ? 1 : 0;
  F.k += (target - F.k) * Math.min(1, dt * 1.2);
  if (kind) F.kind = kind;
  const look = LOOKS[F.kind];
  const k = F.k;
  // 粒子：圍住玩家
  F.pts.visible = k > 0.02 && !!look;
  if (F.pts.visible) {
    F.pts.material.color.setHex(look.particle);
    F.pts.material.opacity = 0.9 * k;
    F.pts.material.size = look.snow ? 0.32 : 0.26;
    const p = F.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = F.seeds[i];
      const R = 6 + a * 40;
      const ang = b * Math.PI * 2 + (look.wind ? t * (1 + a) : t * 0.1);
      const fall = look.snow || F.kind === 'gold' || F.kind === 'zen' ? ((t * (2 + c * 3) + c * 40) % 40) : ((t * (1 + c) + c * 40) % 40);
      const y = look.snow || F.kind === 'gold' || F.kind === 'zen' ? 30 - fall : fall - 10;
      p.setXYZ(i, center.x + Math.cos(ang) * R, center.y + y, center.z + Math.sin(ang) * R);
    }
    p.needsUpdate = true;
  }
  // 草山 + 地面換色
  if (hub && look) {
    const hm = hub.hills.material;
    // 一半之前：原本綠色撈少少；一半之後：成個草山轉晒做活動顏色（例如 Blizzard 全白）
    const flat = k > 0.5;
    if (hm.vertexColors === flat) {
      hm.vertexColors = !flat;
      hm.needsUpdate = true;
    }
    if (flat) hm.color.setHex(look.hill);
    else hm.color.setRGB(1, 1, 1).lerp(new THREE.Color(look.hill), k);
    const hs = 1 + ((look.hillScale || 1) - 1) * k;
    hub.hills.scale.z = hs; // 草山 Ring 轉咗 -90°：z 係高度
    if (hub.hillDeco) hub.hillDeco.scale.y = hs;
    if (hub.ground) hub.ground.material.color.setRGB(1, 1, 1).lerp(new THREE.Color(look.ground ?? 0xffffff), look.ground ? k * 0.7 : 0);
  }
  // 光柱淡出
  if (F.bolt.visible) {
    F.boltT -= dt;
    F.bolt.material.opacity = Math.max(0, F.boltT / 0.6);
    if (F.boltT <= 0) F.bolt.visible = false;
  }
  return k;
}
export function strike(F, at, color) {
  F.bolt.visible = true;
  F.boltT = 0.6;
  F.bolt.position.copy(at);
  F.bolt.scale.set(1, 60, 1);
  F.bolt.material.color.setHex(color);
}
export { EVENT_HIT_EVERY, EVENT_HIT_CHANCE };
