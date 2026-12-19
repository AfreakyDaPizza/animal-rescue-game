// 🛒 VILLAGE TRADE（Issue #41「dragon update」第 1 部分）—— Krampus' Dimension 嘅 Snowy Village 市集
// 小朋友：「you can trade with different types of villagers like the golem villager that trades new golems … the warden trader which
//   trades new gears to help with the bunkers like better signaler or a better shovel, the pet seller sells pets, and idk」
//
// 每個鐘 :05–:20（真實時間，data/villageTrade.js）：商隊由東邊森林拖住雪橇行入村 → 4 個攤位彈出嚟 → :20 收檔行返出去。
//   🗿 Golem Villager（新 Golem + 🌿 Rune of the Wild + 變 Wild）、🛡️ Warden Trader（更好嘅 📡／🪏）、🐾 Pet Seller、🎁 Mystery Trader
// 市集位置：shape.js MARKET（以前 FORGE_PLOT 空地，Gunner 屋同月台中間）。冇開嘅時候：空地 + 木台 + 倒數牌「Village Trade in mm:ss」。
// 你嘅 🗿 Golem 喺村入面都會跟住你（createGolemFollowers，同 Hub 嗰套一齊 sync）。
//
// const trade = createVillageTrade({ scene, hudRoot, play, isMobile, renderer, banner, toast, talk, openUI, closeUI })
//   trade.update(dt, time, { where, pos, feetY, yaw, cam })   // 每格（Dimension 入面）
//   trade.interaction(x, z) → { prompt, action } | null        // 村入面撳 E
//   trade.boxes()                                             // 攤位撞牆箱（開緊先有）
//   trade.isOpen（面板開緊）、trade.status()、trade.debug（game.dim.trade）

import * as THREE from 'three';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, plainSign } from '../kit.js';
import { MARKET } from '../shape.js';
import { createGolemFollowers } from '../../runeGolems.js';
import { buildTrader, buildStall, buildSled } from './traders.js';
import { tradeWindow, tradeStock, tradeSave, forceTrade, stopTrade, isForced, buyOffer, buffGolem } from './tradeShop.js';
import { createTradePanel } from './tradePanel.js';
import { TRADE_START_MINUTE, TRADE_MINUTES, TRADE_WALK_SECONDS } from '../../data/villageTrade.js';
import { huntSave } from '../bunkerHunt/hunt.js';
import './trade.css';

addSounds({
  kvtArrive: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1046], 0.09, { type: 'triangle', vol: 0.14 });
    arp(t + 0.4, [784, 1046, 1318, 1568], 0.08, { type: 'triangle', vol: 0.12 });
    tone(1568, t + 0.75, 0.4, { type: 'sine', vol: 0.08 });
  },
  kvtLeave: (t, { arp }) => arp(t, [1046, 784, 659, 523], 0.1, { type: 'triangle', vol: 0.1 }),
  kvtBuy: (t, { arp, noise }) => {
    noise(t, 0.08, { vol: 0.12, freq: 3500, type: 'bandpass', q: 1 });
    arp(t + 0.05, [880, 1175, 1568], 0.06, { type: 'square', vol: 0.06 });
    arp(t + 0.1, [1318, 1760], 0.07, { type: 'triangle', vol: 0.1 });
  },
  kvtBig: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1046, 1318, 1568], 0.07, { type: 'triangle', vol: 0.14 });
    tone(2093, t + 0.45, 0.6, { type: 'sine', vol: 0.08, slide: 1.02 });
  },
  kvtNope: (t, { tone }) => { tone(220, t, 0.12, { type: 'square', vol: 0.06 }); tone(185, t + 0.12, 0.18, { type: 'square', vol: 0.06 }); },
  kvtWild: (t, { arp, noise }) => {
    noise(t, 0.5, { vol: 0.15, freq: 1200, type: 'bandpass', q: 0.6 });
    arp(t, [392, 523, 659, 784, 1046, 1318], 0.08, { type: 'triangle', vol: 0.13 });
  },
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const ease = (t) => t * t * (3 - 2 * t);
const popEase = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); // 彈一彈
const fmt = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// 4 個商人（次序 = MARKET.stallZ 由南到北）
export const TRADERS = [
  { id: 'warden', name: '🛡️ Warden Trader', short: 'Warden', lines: [
    'Halt! ...Oh, it is a Ranger. Hello! I guard the bunkers in the snowy forest. 🛡️',
    'Your old detector is fine... but MY Aurora Tracker has an ARROW that points right at the nearest bunker! 📡',
  ] },
  { id: 'golem', name: '🗿 Golem Villager', short: 'Golem Villager', lines: [
    'Hrrrm... hello, little Ranger! I walked all the way from the old ruins with NEW golems. 🗿',
    'Bring me a 🌿 Rune of the Wild and I will wake up the wild magic in any golem. Big! Mossy! STRONG!',
  ] },
  { id: 'pets', name: '🐾 Pet Seller', short: 'Pet Seller', lines: [
    'Hi hi! These little ones are looking for a kind Ranger to look after them! 🐾',
    'Every pet goes in your backpack. Put it in a Happy Machine at the Hub first so it feels at home! 💗',
  ] },
  { id: 'mystery', name: '🎁 Mystery Trader', short: 'Mystery Trader', lines: [
    'Psst... over here! Want a SURPRISE? 🎁',
    'Nobody knows what is inside my sacks... not even me! Hehehe. ✨',
  ] },
];

export function createVillageTrade(ctx) {
  const { scene, play } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  let world = null; // 第一次入村先起
  const followers = createGolemFollowers(scene); // 🗿 你嘅 Golem 喺村入面都跟住你
  const panel = createTradePanel({
    root: ctx.hudRoot, play, isMobile: ctx.isMobile,
    onClose: () => ctx.closeUI?.(),
    onBuy: (offer) => {
      const res = buyOffer(offer, { gunnerMet: !!huntSave().gunnerMet });
      afterBuy(res);
      return res;
    },
    onBuff: (id) => {
      const res = buffGolem(id);
      afterBuy(res, true);
      return res;
    },
    stock: () => tradeStock(win),
  });
  function afterBuy(res, wild = false) {
    if (!res.ok) {
      play('kvtNope');
      return;
    }
    play(wild ? 'kvtWild' : res.big ? 'kvtBig' : 'kvtBuy');
    if (res.big && res.title) ctx.banner(res.title, res.msg, { color: wild ? '#c6ff9e' : '#ffe08a', glow: wild ? 'rgba(90,255,60,.9)' : 'rgba(255,190,60,.9)', time: 2.8 });
    if (world) {
      const s = world.stalls[panelKind];
      if (s) burst(s.x - 2, 2.2, s.z, wild ? 0x76ff03 : 0xffd54f);
    }
  }

  // ---------- 🏗️ 起市集 ----------
  function build() {
    if (world) return world;
    const group = new THREE.Group();
    group.name = 'villageTrade';
    scene.add(group);
    // 地面：石仔廣場 + 由大街行過嚟嘅路 + 4 個空木台（冇開都見到係個市集）
    const B = createBuilder();
    B.box('cobble', MARKET.x0, MARKET.x1, -0.02, 0.04, MARKET.z0, MARKET.z1, 0xb7b9c6);
    B.box('cobble', 8, MARKET.x0, -0.02, 0.035, MARKET.z - 1.6, MARKET.z + 1.6, 0xa9abb8);
    for (const z of MARKET.stallZ) {
      B.box('wood', MARKET.stallX - 1.9, MARKET.stallX + 1.9, 0.04, 0.16, z - 2.4, z + 2.4, 0x8a6440);
      for (let i = 0; i < 5; i++) B.box('wood', MARKET.stallX - 1.95, MARKET.stallX + 1.95, 0.16, 0.18, z - 2.3 + i * 1.15, z - 2.1 + i * 1.15, 0x6e4a2c);
    }
    // 圍住廣場嘅矮木欄（後面同兩邊，前面開放）+ 燈柱
    for (const z of [MARKET.z0, MARKET.z1]) {
      B.box('wood', MARKET.x0 + 3, MARKET.x1, 0.5, 0.62, z - 0.06, z + 0.06, 0x6e4a2c);
      for (let x = MARKET.x0 + 3; x <= MARKET.x1; x += 3) B.box('wood', x - 0.08, x + 0.08, 0, 0.9, z - 0.08, z + 0.08, 0x5d3a1f);
    }
    for (const [x, z] of [[MARKET.x0 + 1.2, MARKET.z0 + 1.2], [MARKET.x0 + 1.2, MARKET.z1 - 1.2], [MARKET.x1 - 0.8, MARKET.z0 + 1.2], [MARKET.x1 - 0.8, MARKET.z1 - 1.2]]) {
      B.box('dark', x - 0.08, x + 0.08, 0, 3.1, z - 0.08, z + 0.08, 0x2b2f36);
      B.geo('glow', new THREE.BoxGeometry(0.34, 0.4, 0.34), x, 3.25, z, [2.6, 1.8, 0.7]);
    }
    // 📋 倒數牌（兩條柱 + 牌，面向大街 = -x）
    const SX = MARKET.signX;
    for (const dz of [-1.9, 1.9]) B.box('wood', SX - 0.12, SX + 0.12, 0, 3.6, MARKET.z + dz - 0.12, MARKET.z + dz + 0.12, 0x6e4a2c);
    B.box('wood', SX - 0.1, SX + 0.1, 3.5, 3.7, MARKET.z - 2.2, MARKET.z + 2.2, 0x5d3a1f);
    B.box('snow', SX - 0.14, SX + 0.14, 3.7, 3.82, MARKET.z - 2.25, MARKET.z + 2.25, 0xffffff);
    B.build(group);
    const sign = makeSign();
    sign.mesh.position.set(SX - 0.15, 2.35, MARKET.z);
    sign.mesh.rotation.y = -PI / 2;
    group.add(sign.mesh);
    const back = plainSign(3.6, 1.7, ['🛒 VILLAGE TRADE', 'Every hour :05 – :20'], { bg: '#3b2412', border: '#ffd54f', glow: 1.1 });
    back.position.set(SX + 0.15, 2.35, MARKET.z);
    back.rotation.y = PI / 2;
    group.add(back);
    const top = plainSign(4.2, 0.9, ['🛒 VILLAGE TRADE'], { bg: '#5d2a10', border: '#ffd54f', glow: 1.45 });
    top.position.set(SX - 0.2, 4.35, MARKET.z);
    top.rotation.y = -PI / 2;
    group.add(top);

    // 攤位 + 商人
    // ⚡ 效能：4 個攤位逐個砌好之後按物料焊做一組（大約 7 個 mesh + 4 塊牌），一齊由地面升起（scale.y）
    const stalls = {};
    const stallGroup = new THREE.Group();
    stallGroup.position.y = 0.16;
    stallGroup.visible = false;
    group.add(stallGroup);
    const byMat = new Map();
    TRADERS.forEach((t, i) => {
      const z = MARKET.stallZ[i];
      const sg = new THREE.Group();
      sg.position.set(MARKET.stallX, 0, z);
      sg.rotation.y = PI / 2; // 本地 -z（櫃枱前面）→ 世界 -x（大街）
      const local = buildStall(t.id, sg);
      sg.updateMatrixWorld(true);
      for (const m of [...sg.children]) {
        if (m.material.map && !m.material.vertexColors) { // 字牌（自己一張紋理）：照搬
          m.applyMatrix4(sg.matrix);
          stallGroup.add(m);
          continue;
        }
        const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
        m.geometry.dispose();
        if (!byMat.has(m.material)) byMat.set(m.material, []);
        byMat.get(m.material).push(geo);
      }
      // 撞牆箱：本地 → 世界（轉 90°：本地 (x, z) → 世界 (z, -x) + 位置）
      const boxes = local.map((b) => ({ x0: MARKET.stallX + b.z0, x1: MARKET.stallX + b.z1, y0: b.y0, y1: b.y1 + 0.16, z0: z - b.x1, z1: z - b.x0 }));
      const rig = buildTrader(t.id);
      rig.g.visible = false;
      group.add(rig.g);
      const npc = { id: `trade-${t.id}`, kind: t.id, name: t.name, lines: t.lines, x: MARKET.stallX + 0.2, z, headY: rig.headY, rig };
      stalls[t.id] = { ...t, i, x: MARKET.stallX, z, boxes, rig, npc };
    });
    for (const [mat, list] of byMat) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      list.forEach((g) => g.dispose());
      mesh.matrixAutoUpdate = false;
      stallGroup.add(mesh);
    }
    const sled = new THREE.Group();
    buildSled(sled);
    sled.visible = false;
    group.add(sled);
    // 開咗：頭頂一圈彩旗光（淨係開緊先見）
    const flagB = createBuilder();
    for (let i = 0; i < 22; i++) {
      const z = MARKET.z0 + 2 + (i / 21) * (MARKET.z1 - MARKET.z0 - 4);
      const sag = Math.sin((i / 21) * PI) * 0.6;
      flagB.geo('glow', new THREE.ConeGeometry(0.16, 0.34, 3), MARKET.x0 + 1.3, 3.05 - sag, z, [[2.6, 0.5, 0.5], [2.6, 2.1, 0.5], [0.5, 2.4, 0.8], [0.6, 1.4, 2.8]][i % 4], { rx: PI });
    }
    const flags = new THREE.Group();
    flagB.build(flags);
    flags.visible = false;
    group.add(flags);
    world = { group, sign, stalls, stallGroup, sled, flags, k: 0 };
    return world;
  }

  // 📋 倒數牌：每秒重畫一次（canvas）
  function makeSign() {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 362;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.7), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }));
    mesh.material.color.setScalar(1.35);
    let last = '';
    const font = 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif';
    function draw(open, text) {
      const key = `${open}|${text}`;
      if (key === last) return;
      last = key;
      const g = c.getContext('2d');
      const W = c.width;
      const H = c.height;
      g.clearRect(0, 0, W, H);
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, open ? '#1b5e20' : '#3b2412');
      grad.addColorStop(1, open ? '#0b2e10' : '#1c0f06');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(8, 8, W - 16, H - 16, 40);
      g.fill();
      g.lineWidth = 14;
      g.strokeStyle = open ? '#9cff6b' : '#ffd54f';
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.font = `700 76px ${font}`;
      g.fillText(open ? '🛒 TRADERS ARE HERE!' : '🛒 VILLAGE TRADE', W / 2, H * 0.33, W * 0.9);
      g.fillStyle = open ? '#c6ff9e' : '#ffe08a';
      g.font = `700 ${open ? 66 : 74}px ${font}`;
      g.fillText(text, W / 2, H * 0.7, W * 0.9);
      t.needsUpdate = true;
    }
    return { mesh, draw };
  }

  // ✨ 細火花（買嘢／彈出嚟）：用 DOM 冇咁好睇 → 簡單 3D 粒子
  const sparks = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.09, 0);
  function burst(x, y, z, color = 0xffd54f, n = 18) {
    if (!world) return;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false, transparent: true });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * PI * 2;
      const sp = 2 + Math.random() * 3;
      m.userData.v = new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 3, Math.sin(a) * sp);
      m.userData.life = 0.9 + Math.random() * 0.4;
      world.group.add(m);
      sparks.push(m);
    }
  }
  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const m = sparks[i];
      m.userData.life -= dt;
      m.userData.v.y -= 9 * dt;
      m.position.addScaledVector(m.userData.v, dt);
      m.rotation.x += dt * 6;
      m.material.opacity = clamp(m.userData.life * 2, 0, 1);
      if (m.userData.life <= 0) {
        m.removeFromParent();
        sparks.splice(i, 1);
        if (!sparks.some((s) => s.material === m.material)) m.material.dispose();
      }
    }
  }

  // ---------- HUD 倒數 ----------
  const pill = document.createElement('div');
  pill.className = 'kvt-pill glass';
  pill.hidden = true;
  ctx.hudRoot.appendChild(pill);
  let pillHtml = '';

  // ---------- 每格 ----------
  let win = tradeWindow();
  let wasOpen = null;
  let arrived = false;
  let panelKind = null;
  let signT = 0;
  const WALK = TRADE_WALK_SECONDS;
  const OUT_X = MARKET.x1 + 30; // 商隊由東邊森林嚟
  function update(dt, time, { where, pos, feetY = 0, yaw = 0, cam } = {}) {
    const now = Date.now();
    win = tradeWindow(now);
    const inVillage = where === 'village';
    if (inVillage) build();
    // 🎉 開檔／收檔：大字 + 聲
    if (wasOpen !== null && wasOpen !== win.open) {
      if (win.open) {
        play('kvtArrive');
        if (inVillage) ctx.banner('🛒 VILLAGE TRADE!', `The traders are here until ${win.forced ? fmtClock(win.end) : `:${String(TRADE_START_MINUTE + TRADE_MINUTES).padStart(2, '0')}`}! Go to the market by the train station!`, { color: '#ffe08a', glow: 'rgba(255,190,60,.9)', time: 3.6 });
        else ctx.toast('🛒 The VILLAGE TRADE is open in the Snowy Village! (15 minutes)', 4.5);
      } else {
        if (inVillage) play('kvtLeave');
        if (panel.isOpen) panel.close(true);
        ctx.toast(`🛒 The traders packed up! They come back at :${String(TRADE_START_MINUTE).padStart(2, '0')}.`, 4);
      }
    }
    wasOpen = win.open;
    // HUD 倒數（村入面一直見到；開緊嘅時候喺其他地方都見到）
    const leftOpen = (win.end - now) / 1000;
    const toNext = (win.next - now) / 1000;
    const showPill = (inVillage || win.open) && !panel.isOpen && where !== 'dive';
    pill.hidden = !showPill;
    if (showPill) {
      const html = win.open ? `🛒 <b>Village Trade</b> <span class="on">OPEN</span> <i>${fmt(leftOpen)}</i>` : `🛒 Village Trade in <i>${fmt(toNext)}</i>`;
      if (html !== pillHtml) {
        pill.innerHTML = html;
        pill.classList.toggle('open', win.open);
        pillHtml = html;
      }
    }
    // 🗿 Golem 跟住你（淨係喺村）
    followers.update(dt, time, { pos, feetY, yaw, visible: inVillage && !!pos });
    if (!world) return;
    // 📋 牌
    if ((signT -= dt) <= 0) {
      signT = 0.25;
      world.sign.draw(win.open, win.open ? `Open! ${fmt(leftOpen)} left` : `Opens in ${fmt(toNext)}`);
    }
    // 🚶 商隊：行入嚟 → 攤位彈出 → 收檔 → 行返出去
    const tIn = (now - win.start) / 1000;
    const tOut = (now - win.end) / 1000;
    const leaving = !win.open && tOut >= 0 && tOut < WALK + 2;
    const showing = win.open || leaving;
    arrived = win.open && tIn >= WALK + 0.6;
    world.flags.visible = arrived;
    // 🏗️ 攤位一齊由地面升起（彈一彈）/ 收檔縮返落地
    const k = win.open ? popEase(clamp((tIn - (WALK - 1.4)) / 1.0, 0, 1)) : leaving ? 1 - clamp(tOut / 0.9, 0, 1) : 0;
    world.stallGroup.visible = showing && k > 0.01;
    if (world.stallGroup.visible) world.stallGroup.scale.set(1, Math.max(0.01, k), 1);
    if (k > 0.98 && world.k <= 0.98 && win.open) for (const s of Object.values(world.stalls)) burst(s.x - 1.5, 2.4, s.z, [0x7fdcff, 0x9cff6b, 0xff9ccf, 0xffd54f][s.i]);
    world.k = k;
    let sledX = null;
    for (const s of Object.values(world.stalls)) {
      const delay = s.i * 0.5;
      let x = OUT_X;
      let walking = 0;
      let face = PI / 2; // 望住 -x（行入嚟）
      if (win.open) {
        const p = clamp((tIn - delay) / (WALK - 2), 0, 1);
        x = THREE.MathUtils.lerp(OUT_X, s.x + 0.2, ease(p));
        walking = p > 0 && p < 1 ? 1 : 0;
      } else if (leaving) {
        const p = clamp((tOut - 1 - delay * 0.3) / (WALK - 2), 0, 1);
        x = THREE.MathUtils.lerp(s.x + 0.2, OUT_X, ease(p));
        walking = p > 0 && p < 1 ? 1 : 0;
        face = p > 0 ? -PI / 2 : PI / 2; // 行返出去 = 望住 +x
      }
      const vis = showing && x < OUT_X - 0.5;
      const r = s.rig;
      r.g.visible = vis;
      if (!vis) continue;
      if (s.id === 'golem') sledX = x + 3.2;
      r.g.position.set(x, 0.16 * clamp((s.x + 2 - x) / 2, 0, 1), s.z);
      // 轉身：行緊望住行嘅方向；企喺攤位：望住你（你行近）
      let want = face;
      if (!walking && win.open && pos && Math.hypot(pos.x - x, pos.z - s.z) < 9) want = Math.atan2(-(pos.x - x), -(pos.z - s.z));
      let d = want - r.g.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      r.g.rotation.y += d * Math.min(1, dt * 5);
      // 走路 / 企定 動畫
      const w = time * 8 + s.i;
      r.legL.rotation.x = Math.sin(w) * 0.6 * walking;
      r.legR.rotation.x = -Math.sin(w) * 0.6 * walking;
      r.armL.rotation.x = -Math.sin(w) * 0.5 * walking + Math.sin(time * 1.3 + s.i) * 0.05;
      r.body.position.y = Math.abs(Math.cos(w)) * 0.06 * walking + Math.sin(time * 2 + s.i) * 0.02;
      // 開緊：你行近就揮手
      const near = pos && !walking && Math.hypot(pos.x - x, pos.z - s.z) < 6;
      s.wave = (s.wave || 0) + ((near ? 1 : 0) - (s.wave || 0)) * Math.min(1, dt * 3);
      r.armR.rotation.x = walking ? Math.sin(w) * 0.5 : Math.sin(time * 1.3 + s.i + 1) * 0.05;
      r.armR.rotation.z = s.wave * 2.4 * (s.id === 'golem' ? 0.6 : 1);
      if (s.wave > 0.05) r.armR.rotation.x = s.wave * Math.sin(time * 8) * 0.3;
      r.head.rotation.y = Math.sin(time * 0.7 + s.i) * 0.2 * (1 - walking);
      s.npc.x = x;
    }
    world.sled.visible = showing && sledX != null && sledX < OUT_X + 2.5;
    if (world.sled.visible) world.sled.position.set(Math.max(MARKET.stallX + 4.6, sledX), 0, MARKET.z + 0.8);
    updateSparks(dt);
  }
  const fmtClock = (t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  // ---------- 撳 E ----------
  function interaction(x, z) {
    if (!world || panel.isOpen) return null;
    if (x < MARKET.x0 - 4 || x > MARKET.x1 + 2 || z < MARKET.z0 - 2 || z > MARKET.z1 + 2) return null;
    if (arrived) {
      let best = null;
      let bd = 4.2;
      for (const s of Object.values(world.stalls)) {
        const d = Math.hypot(x - s.npc.x, z - s.z);
        if (d < bd) { bd = d; best = s; }
      }
      if (best) return { prompt: `<kbd>E</kbd> 💬 Trade with the ${best.short} ${best.name.split(' ')[0]}`, action: () => talkTo(best) };
      return null;
    }
    if (Math.hypot(x - MARKET.signX, z - MARKET.z) > 8 && Math.hypot(x - MARKET.stallX, z - MARKET.z) > 10) return null;
    const now = Date.now();
    if (win.open) return { prompt: '⏳ The traders are setting up their stalls...', action: null };
    return { prompt: `🛒 Village Trade opens at :${String(TRADE_START_MINUTE).padStart(2, '0')} <small>(in ${fmt((win.next - now) / 1000)})</small>`, action: null };
  }
  function talkTo(s) {
    const met = tradeSave().trade.met;
    const lines = met[s.id] ? [s.lines[(tradeSave().trade.total + s.i) % s.lines.length]] : s.lines;
    ctx.talk(s.npc, lines, () => {
      met[s.id] = true;
      save();
      openPanel(s.id);
    });
  }
  function openPanel(kind) {
    panelKind = kind;
    ctx.openUI?.();
    panel.open(kind, tradeStock(win));
  }

  return {
    update,
    interaction,
    boxes: () => (world && arrived ? Object.values(world.stalls).flatMap((s) => s.boxes) : []),
    get isOpen() { return panel.isOpen; },
    get open() { return win.open; },
    status: () => ({ ...tradeWindow(), forced: isForced(), key: tradeStock().key, bought: { ...tradeSave().trade.bought } }),
    force: (min) => { forceTrade(min); wasOpen = false; },
    stop: () => stopTrade(),
    followers,
    debug: {
      force: (min) => { forceTrade(min); },
      stop: () => stopTrade(),
      status: () => ({ ...tradeWindow(), forced: isForced(), arrived, stock: tradeStock() }),
      stock: () => tradeStock(),
      open: (kind = 'golem') => openPanel(kind),
      close: () => panel.close(),
      buy(kind, i = 0) {
        const st = tradeStock();
        const list = { golem: st.golems, wild: [st.wild], warden: st.tools, detector: [st.tools[0]], shovel: [st.tools[1]], pets: st.pets, mystery: st.mystery }[kind] || [];
        const res = buyOffer(list[i], { gunnerMet: !!huntSave().gunnerMet });
        afterBuy(res);
        panel.refresh();
        return res;
      },
      wild: (id) => { const r = buffGolem(id); afterBuy(r, true); panel.refresh(); return r; },
      loot(n = 2000) {
        const d = tradeSave();
        d.cores = (d.cores || 0) + n;
        d.chips = (d.chips || 0) + n;
        state.candyCanes = (state.candyCanes || 0) + n;
        state.runes ??= {};
        for (const k of ['wood', 'copper', 'iron', 'clay', 'icy']) state.runes[k] = (state.runes[k] || 0) + 100;
        state.runes.wild = (state.runes.wild || 0) + 10;
        save();
        panel.refresh();
      },
      get world() { return world; },
      get panel() { return panel; },
      followers,
    },
  };
}
