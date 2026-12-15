// 🧬 FUSION ALTAR 玩法（Issue #25 小朋友，2026-11-29）
// Winter Tundra 秘密冰隧道盡頭嘅大洞（美術：src/fusionChamber.js）。企喺祭壇前面撳 E → 面板：
//   揀 1 隻 ❄️ Glaciernorath + 1 隻 🐋 Royal Skywhale（淨係顯示你有嘅）→ 🧬 FUSE! → 問兩次（兩隻寵物會用咗）
//   → 動畫（兩隻寵物飛去石座 → 冰 + 青苔能量漩渦 → 閃光 → 🦖 XENOARCH REX 出場吼一聲）→ 新寵物入你度
// 公平規則（小朋友未講，我哋揀）：
//   - 變異：保留「最勁」嗰隻寵物嘅變異（錢倍數大啲嗰個；兩隻都冇就冇）
//   - 大細（GIANT／TINY）：保留大啲嗰個
//   - 🐎 Ridable：其中一隻有就保留
//   - 每秒賺幾多：自己抽 $1.5B–$2B（XENOARCH_MONEY，data/fusion.js），同 Cosmic Arcadragon 一樣唔跟重量
//   - 其中一隻喺 Safety Zoo 度 → Xenoarch Rex 直接放返入 Safety Zoo
// main.js：const fusion = createFusionAltar({ camera, play, popup, announce, hub, chamber: () => …, placePlayer, toggle })
//   fusion.open()（祭壇撳 E）、fusion.debug.*（測試）

import * as THREE from 'three';
import { state, save } from './state.js';
import { findAnimal, itemMoney, randomKg, mutationMoneyMulti, mutationText, sizeText, kgOf, formatKg, XENOARCH_REX } from './data/animals.js';
import { FUSION_RECIPE } from './data/fusion.js';
import { INDEX_NEW_SPECIES_REWARD, rarityInfo } from './data/balance.js';
import { extraPanels, renderHotbar, uidOf } from './hud.js';
import { petPic } from './animalPics.js';
import { short as fmt } from './format.js';
import { buildAnimalModel } from './animalModels.js';
import { placePet, unequipPet } from './hub.js';
import { playMovie, once, shake } from './movie.js';
import { addSounds } from './sound.js';
import { FUSION_ALTAR } from './fusionChamber.js';
import { KINGDOM_Y } from './world.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- 🔊 聲 ----------
addSounds({
  // 能量越嚟越強（低音向上滑 + 閃閃）
  fusionCharge: (t, { tone, noise }) => {
    tone(70, t, 3.6, { type: 'sawtooth', vol: 0.12, slide: 4 });
    tone(140, t + 0.2, 3.4, { type: 'triangle', vol: 0.1, slide: 3.5 });
    noise(t, 3.6, { vol: 0.06, freq: 2500, type: 'bandpass', q: 1.5 });
  },
  // 閃光大爆
  fusionBoom: (t, { tone, noise, arp }) => {
    noise(t, 1.4, { vol: 0.45, freq: 500, type: 'lowpass' });
    tone(55, t, 1.5, { type: 'sine', vol: 0.4, slide: 0.4 });
    arp(t + 0.15, [523, 784, 1047, 1319, 1568, 2093], 0.07, { type: 'triangle', vol: 0.14 });
    tone(2637, t + 0.6, 1.2, { type: 'sine', vol: 0.08 });
  },
  // 寵物飛去石座（呼）
  fusionWhoosh: (t, { noise, tone }) => {
    noise(t, 0.6, { vol: 0.16, freq: 1200, type: 'bandpass', q: 0.8 });
    tone(330, t, 0.5, { type: 'sine', vol: 0.06, slide: 2 });
  },
});

// ---------- 🎨 面板樣式（同 Stats／Index 一樣嘅深藍玻璃）----------
const CSS = `
#panel[data-kind="fusion"] .card { width: min(860px, calc(100vw - 24px)); color: #eef4ff;
  background: radial-gradient(120% 45% at 50% 0%, rgba(80,200,170,0.4) 0%, rgba(80,200,170,0) 70%), linear-gradient(170deg, #173b4a 0%, #0f2236 55%, #0a1426 100%);
  border: 3px solid rgba(185,246,202,0.45); box-shadow: 0 0 0 3px rgba(0,0,0,0.35), 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55); }
#panel[data-kind="fusion"] #panel-title { background: linear-gradient(180deg, #4dd0b1 0%, #00796b 100%); border-bottom-color: #004d40; }
#panel[data-kind="fusion"] .fu-wrap { display: flex; flex-direction: column; gap: 12px; }
#panel[data-kind="fusion"] .fu-recipe { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; padding: 12px; border-radius: 14px;
  background: linear-gradient(135deg, rgba(64,196,255,0.16), rgba(105,240,174,0.14)); border: 1px solid rgba(160,230,255,0.35); }
#panel[data-kind="fusion"] .fu-slot { width: 104px; text-align: center; font: 800 12px system-ui, sans-serif; color: #e3f6ff; }
#panel[data-kind="fusion"] .fu-slot .pet-pic { width: 100px; height: 80px; margin: 0 auto 4px; }
#panel[data-kind="fusion"] .fu-op { font: 900 30px system-ui, sans-serif; color: #b9f6ca; text-shadow: 0 0 10px #69f0ae; }
#panel[data-kind="fusion"] .fu-result .pet-pic { box-shadow: 0 0 18px #b388ff, 0 0 4px #fff; border-radius: 10px; }
#panel[data-kind="fusion"] .fu-info { text-align: center; color: #cfe8f5; font-size: 14px; line-height: 1.5; margin: 0; }
#panel[data-kind="fusion"] .fu-info b { color: #fff; }
#panel[data-kind="fusion"] .fu-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 560px) { #panel[data-kind="fusion"] .fu-cols { grid-template-columns: 1fr; } }
#panel[data-kind="fusion"] .fu-col h4 { margin: 0 0 6px; font: 900 15px system-ui, sans-serif; color: #fff; }
#panel[data-kind="fusion"] .fu-none { font-size: 13px; color: #b0c4d8; padding: 10px; border: 1px dashed rgba(255,255,255,0.3); border-radius: 10px; }
#panel[data-kind="fusion"] .card button.fu-pet { all: unset; text-align: left; box-sizing: border-box; display: flex; gap: 8px; align-items: center; width: 100%; margin: 0 0 6px; padding: 6px 8px; border-radius: 12px; cursor: pointer;
  background: rgba(255,255,255,0.07); border: 2px solid var(--rc, #555); color: #fff; font: 700 13px system-ui, sans-serif; }
#panel[data-kind="fusion"] .card button.fu-pet:hover { background: rgba(255,255,255,0.13); }
#panel[data-kind="fusion"] .card button.fu-pet.on { background: rgba(105,240,174,0.2); box-shadow: 0 0 0 2px #69f0ae, 0 0 14px rgba(105,240,174,0.6); }
#panel[data-kind="fusion"] .fu-pet .pet-pic { width: 60px; height: 48px; flex: none; }
#panel[data-kind="fusion"] .fu-pet small { display: block; color: #b3e5fc; font-weight: 600; font-size: 12px; }
#panel[data-kind="fusion"] .fu-pet .fu-mut { color: #ffd180; }
#panel[data-kind="fusion"] .fu-pet .fu-tick { margin-left: auto; font-size: 20px; }
#panel[data-kind="fusion"] .fu-keep { font-size: 13px; line-height: 1.6; color: #e1f5fe; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; padding: 8px 12px; }
#panel[data-kind="fusion"] .fu-keep b { color: #fff; }
#panel[data-kind="fusion"] .fu-go { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
#panel[data-kind="fusion"] .card .fu-go button { all: unset; font: 900 17px system-ui, sans-serif; padding: 11px 24px; border-radius: 12px; cursor: pointer; color: #06302a;
  background: linear-gradient(180deg, #b9f6ca, #40c4ff); box-shadow: 0 4px 0 #0d6e8a; }
#panel[data-kind="fusion"] .card .fu-go button.grey { background: #78909c; color: #fff; box-shadow: 0 4px 0 #455a64; }
#panel[data-kind="fusion"] .card .fu-go button.danger { background: linear-gradient(180deg, #ff8a80, #ff5252); color: #fff; box-shadow: 0 4px 0 #b71c1c; }
#panel[data-kind="fusion"] .card .fu-go button:disabled { opacity: 0.45; cursor: not-allowed; }
#panel[data-kind="fusion"] .fu-warn { text-align: center; color: #ffe082; font: 800 15px system-ui, sans-serif; margin: 0; }
#fusion-fx { position: fixed; inset: 0; pointer-events: none; z-index: 7000; }
#fusion-fx .fu-flash { position: absolute; inset: 0; opacity: 0; background: radial-gradient(circle at 50% 45%, #fff 0%, #e0f7ff 35%, rgba(185,246,202,0.6) 70%, transparent 100%); }
#fusion-fx .fu-title { position: absolute; left: 0; right: 0; top: calc(4% + env(safe-area-inset-top, 0px)); text-align: center; opacity: 0; transform: scale(0.3); padding: 0 16px; }
#fusion-fx .fu-title b { display: block; font: 900 clamp(30px, 6vw, 70px) system-ui, sans-serif; letter-spacing: 2px; color: #fff;
  -webkit-text-stroke: 3px #3a1d6e; text-shadow: 0 6px 0 rgba(0,0,0,0.4), 0 0 26px #b388ff, 0 0 60px #69f0ae; }
#fusion-fx .fu-title small { display: block; margin-top: 6px; font: 800 clamp(14px, 2.4vw, 22px) system-ui, sans-serif; color: #e1f5fe; text-shadow: 0 2px 0 #000; }
#fusion-fx .fu-title.go { animation: fu-pop 0.7s cubic-bezier(0.2, 1.8, 0.4, 1) forwards; }
@keyframes fu-pop { 0% { opacity: 0; transform: scale(0.3) rotate(-6deg); } 100% { opacity: 1; transform: scale(1) rotate(0); } }
`;

export function createFusionAltar({ scene, camera, play, popup, announce, hub, chamber, placePlayer, feetY, toggle }) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const fx = document.createElement('div');
  fx.id = 'fusion-fx';
  fx.innerHTML = '<div class="fu-flash"></div><div class="fu-title"></div>';
  document.body.appendChild(fx);

  const pick = [null, null]; // 揀咗邊隻（寵物 object）
  let step = 0; // 0 = 揀、1 = 問第一次、2 = 問第二次
  let armAt = 0; // 第二次個掣幾時先撳得
  let busy = false;

  const candidates = (i) => state.pets.filter((p) => p.name === FUSION_RECIPE[i]).sort((a, b) => itemMoney(b) - itemMoney(a));
  const better = (a, b) => (mutationMoneyMulti(a) >= mutationMoneyMulti(b) ? a : b);
  // Xenoarch Rex 會攞到乜
  function outcome(a = pick[0], b = pick[1]) {
    const mutSrc = mutationMoneyMulti(a) === 1 && mutationMoneyMulti(b) === 1 ? null : better(a, b);
    const size = Math.max(a.sizeMul || 1, b.sizeMul || 1);
    return { mutation: mutSrc?.mutation || null, sizeMul: size, rideable: !!(a.rideable || b.rideable), onPlot: !!(a.onPlot || b.onPlot) };
  }
  const where = (p) => (p.onPlot ? '🌿 Safety Zoo' : '🎒 Backpack');
  const petRow = (p, i) => {
    const r = rarityInfo(p.rarity);
    const on = pick[i] === p;
    const muts = mutationText(p);
    return `<button class="fu-pet ${on ? 'on' : ''}" data-fu-pick="${i}" data-uid="${esc(uidOf(p))}" style="--rc:${r.color}">
      ${petPic(p.name, { rarity: p.rarity })}<span><b>${esc(p.name)}</b>${muts ? ` <span class="fu-mut">${esc(muts)}</span>` : ''}
      <small>${sizeText(p.sizeMul) ? `${sizeText(p.sizeMul)} · ` : ''}⚖️ ${formatKg(kgOf(p))} · 💰 $${fmt(itemMoney(p))}/s · ${where(p)}</small></span>
      <span class="fu-tick">${on ? '✅' : ''}</span></button>`;
  };
  function html() {
    // 揀咗嘅寵物冇咗（賣咗）就清走
    for (let i = 0; i < 2; i++) if (pick[i] && !state.pets.includes(pick[i])) pick[i] = null;
    for (let i = 0; i < 2; i++) if (!pick[i]) pick[i] = candidates(i)[0] || null; // 自動揀最好嗰隻
    const seen = state.indexFound.includes(XENOARCH_REX);
    const ready = pick[0] && pick[1];
    const head = `<div class="fu-recipe">
      <div class="fu-slot">${petPic(FUSION_RECIPE[0], { rarity: 'Eternal' })}❄️ Glaciernorath</div><div class="fu-op">+</div>
      <div class="fu-slot">${petPic(FUSION_RECIPE[1], { rarity: 'Eternal' })}🐋 Royal Skywhale</div><div class="fu-op">=</div>
      <div class="fu-slot fu-result">${petPic(XENOARCH_REX, { rarity: 'Eternal', silhouette: !seen })}🧬 ${seen ? 'Xenoarch Rex' : '???'}</div></div>
      <div class="fu-info">🧬 <b>XENOARCH REX</b> · Eternal · 🌟 FUSION pet · makes <b>$1.5B – $2B every second</b><br>(the 🌌 Cosmic Arcadragon makes $0.5B – $1B!)</div>`;
    if (step > 0 && ready) {
      const o = outcome();
      return `<div class="fu-wrap">${head}
        <div class="fu-warn">${step === 1 ? '⚠️ Your ❄️ Glaciernorath and 🐋 Royal Skywhale will be USED UP to make the Xenoarch Rex!' : '⚠️ Last check! This can NOT be undone. Fuse them for real?'}</div>
        <div class="fu-keep">${keepText(o)}</div>
        <div class="fu-go">${step === 1
          ? '<button data-fu="yes1">✅ Yes, fuse them!</button><button data-fu="back" class="grey">✖ No, go back</button>'
          : '<button data-fu="back" class="grey">✖ Cancel</button><button data-fu="yes2" class="danger" id="fu-yes2" disabled>🧬 YES! FUSE NOW!</button>'}</div></div>`;
    }
    const col = (i, title, none) => {
      const list = candidates(i);
      return `<div class="fu-col"><h4>${title} (${list.length})</h4>${list.length ? list.map((p) => petRow(p, i)).join('') : `<div class="fu-none">${none}</div>`}</div>`;
    };
    return `<div class="fu-wrap">${head}
      <div class="fu-cols">
        ${col(0, '❄️ Your Glaciernoraths', "You don't have a Glaciernorath yet. It's the Eternal ice T-rex of the ❄️ Winter Tundra - rescue one!")}
        ${col(1, '🐋 Your Royal Skywhales', "You don't have a Royal Skywhale yet. It's the Eternal whale of the 👑 Enchanted Kingdom - rescue one!")}
      </div>
      ${ready ? `<div class="fu-keep">${keepText(outcome())}</div>` : ''}
      <div class="fu-go"><button data-fu="fuse" ${ready ? '' : 'disabled'}>🧬 FUSE!</button></div></div>`;
  }
  function keepText(o) {
    const bits = [];
    bits.push(o.mutation ? `✨ Keeps the best mutation: <b>${esc(mutationText(o.mutation))}</b>` : '✨ No mutation (neither pet has one)');
    if (o.sizeMul !== 1) bits.push(`📏 Keeps the bigger size: <b>${sizeText(o.sizeMul)}</b>`);
    if (o.rideable) bits.push('🐎 Stays <b>Ridable</b>');
    bits.push(o.onPlot ? '🌿 Goes straight into your Safety Zoo' : '🎒 Goes into your backpack');
    return bits.join('<br>');
  }
  extraPanels.fusion = ['🧬 Fusion Altar', html, 'E'];
  const refresh = () => {
    $('panel-body').innerHTML = html();
    if (step === 2) {
      armAt = performance.now() + 1500;
      setTimeout(() => { const b = $('fu-yes2'); if (b) b.disabled = false; }, 1500);
    }
  };
  $('panel-body').addEventListener('click', (e) => {
    if ($('panel').dataset.kind !== 'fusion') return;
    const row = e.target.closest('[data-fu-pick]');
    if (row) {
      const i = Number(row.dataset.fuPick);
      const p = state.pets.find((x) => x.uid === row.dataset.uid);
      if (p) pick[i] = p;
      play('click');
      return refresh();
    }
    const b = e.target.closest('[data-fu]');
    if (!b || b.disabled) return;
    const what = b.dataset.fu;
    if (what === 'fuse' && pick[0] && pick[1]) { step = 1; play('click'); return refresh(); }
    if (what === 'back') { step = 0; play('click'); return refresh(); }
    if (what === 'yes1') { step = 2; play('click'); return refresh(); }
    if (what === 'yes2' && performance.now() >= armAt) {
      step = 0;
      const pets = [pick[0], pick[1]];
      pick[0] = pick[1] = null;
      toggle('fusion'); // 閂面板
      fuse(pets);
    }
  });

  // ---------- 🧬 溶！----------
  function fuse(pets) {
    if (busy || pets.some((p) => !p || !state.pets.includes(p))) return null;
    const res = outcome(pets[0], pets[1]);
    for (const p of pets) {
      state.pets.splice(state.pets.indexOf(p), 1);
      if (p.onPlot) unequipPet(hub, p); // 地塊上面嘅 3D 模型都拎走
    }
    const info = findAnimal(XENOARCH_REX);
    const rex = { name: XENOARCH_REX, biome: info.biome, rarity: 'Eternal', fusion: true, onPlot: false, kg: Math.round(randomKg(info) * res.sizeMul) };
    if (res.mutation) rex.mutation = res.mutation;
    if (res.sizeMul !== 1) rex.sizeMul = res.sizeMul;
    if (res.rideable) rex.rideable = true;
    itemMoney(rex); // 即刻抽 $/秒（存喺 rex.money）
    state.pets.push(rex);
    if (res.onPlot) placePet(hub, rex);
    let reward = 0;
    if (!state.indexFound.includes(XENOARCH_REX)) {
      state.indexFound.push(XENOARCH_REX);
      reward = INDEX_NEW_SPECIES_REWARD[info.biome] || 0;
      state.money += reward;
    }
    state.fusions = (state.fusions || 0) + 1;
    save();
    renderHotbar();
    cutscene(pets, rex, reward);
    return rex;
  }

  // ---------- 🎬 Fusion 動畫（喺個大洞入面；撳任何掣跳過）----------
  function cutscene(pets, rex, reward, previewDone = null) {
    const ch = chamber();
    const A = FUSION_ALTAR;
    const Y = KINGDOM_Y;
    busy = true;
    const back = { x: camera.position.x, feetY: feetY(), z: camera.position.z, rot: camera.rotation.clone() };
    const root = new THREE.Group();
    scene.add(root);
    // 兩隻寵物（縮細放喺石座上面）
    const models = pets.map((p, i) => {
      const m = buildAnimalModel(p);
      const h = m.userData.height || 6;
      const k = Math.min(1, 6.5 / h);
      const wrap = new THREE.Group();
      wrap.add(m);
      wrap.userData.k = k;
      wrap.userData.model = m;
      wrap.scale.setScalar(k);
      root.add(wrap);
      // 包住隻寵物嘅光球（越嚟越光）
      const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: i ? 0x69f0ae : 0x40c4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      root.add(aura);
      wrap.userData.aura = aura;
      return wrap;
    });
    const start = [V(A.use.x + 2, Y, A.z - 4), V(A.use.x + 2, Y, A.z + 4)];
    const pedTop = A.peds.map((p) => V(p.x, Y + p.top, p.z));
    const center = V(A.ring.x + 1.5, Y + A.ring.y - 1, A.z);
    // Xenoarch Rex（出場）
    const rexModel = buildAnimalModel(rex);
    const rexWrap = new THREE.Group();
    rexWrap.add(rexModel);
    rexWrap.position.set(A.x + 1.5, Y + A.top, A.z); // 企前少少，唔好俾後面個光環照到白晒
    rexWrap.rotation.y = -PI / 2 - 0.12; // 面向東（鏡頭）
    rexWrap.visible = false;
    root.add(rexWrap);
    const REX_K = Math.min(1, 10.5 / (rexModel.userData.height || 15)); // 動畫入面縮細少少（全隻入到鏡）
    // 能量粒子：冰藍（由北）+ 青苔綠（由南）螺旋飛去中間
    const N = 220;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seeds = Array.from({ length: N }, (_, i) => ({ side: i % 2, ph: (i * 0.618) % 1, sp: 0.35 + ((i * 7) % 5) / 10, r: 0.6 + ((i * 13) % 7) / 6 }));
    const cIce = new THREE.Color(0x80deea);
    const cMoss = new THREE.Color(0x76ff03);
    seeds.forEach((s, i) => (s.side ? cMoss : cIce).toArray(col, i * 3));
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pgeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pmat = new THREE.PointsMaterial({ size: 0.35, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(pgeo, pmat);
    pts.frustumCulled = false;
    root.add(pts);
    // 衝擊波（出場）
    const waveMat = new THREE.MeshBasicMaterial({ color: 0xb9f6ca, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 64), waveMat);
    wave.rotation.x = -PI / 2;
    wave.position.set(A.x, Y + A.top + 0.1, A.z);
    root.add(wave);
    const flash = fx.querySelector('.fu-flash');
    const title = fx.querySelector('.fu-title');
    title.classList.remove('go');
    title.innerHTML = `<b>🧬 XENOARCH REX!</b><small>ETERNAL · FUSION · $${fmt(itemMoney(rex))}/sec${rex.mutation ? ` · ${esc(mutationText(rex))}` : ''}</small>`;

    // 鏡頭（world 座標）
    const shotWide = { p: V(A.x + 26, Y + 9, A.z + 3), l: V(A.x, Y + 4, A.z) };
    const shotWide2 = { p: V(A.x + 20, Y + 6, A.z - 6), l: V(A.x, Y + 4, A.z) };
    const shotCloseA = { p: V(A.x + 14, Y + 5, A.z + 12), l: V(A.x + 1, Y + 6, A.z) };
    const shotCloseB = { p: V(A.x + 13, Y + 8, A.z - 10), l: V(A.ring.x, Y + 7, A.z) };
    // 鏡頭喺兩條冰柱中間（唔好俾冰柱遮住）
    const shotHero = { p: V(A.x + 31, Y + 5.5, A.z + 3), l: V(A.x + 1, Y + 6.5, A.z) };
    const shotHero2 = { p: V(A.x + 28, Y + 7, A.z + 1.5), l: V(A.x + 1, Y + 7, A.z) };
    const T_LAND = 2.2, T_RISE = 4.4, T_FLASH = 7.0, T_END = 13;
    const bez = (a, b, h, k) => { const m = a.clone().lerp(b, 0.5); m.y += h; const p = a.clone().lerp(m, k); return p.lerp(m.clone().lerp(b, k), k); };
    play('fusionWhoosh');
    playMovie(camera, {
      length: T_END,
      skipText: 'Click or press any key to skip ▶',
      shots: [
        [0, T_LAND, shotWide, shotWide2],
        [T_LAND, T_RISE + 0.6, shotCloseA, shotCloseB],
        [T_RISE + 0.6, T_FLASH, shotWide2, shotWide],
        [T_FLASH, T_FLASH + 3, shotHero, shotHero2],
        [T_FLASH + 3, T_END, shotHero2, { p: V(A.x + 27, Y + 8.5, A.z - 2), l: V(A.x + 1, Y + 7.5, A.z) }],
      ],
      captions: [
        [0.2, '❄️ Glaciernorath and 🐋 Royal Skywhale fly to the Fusion Altar...'],
        [T_LAND + 0.2, '✨ The ice and the moss start to glow...'],
        [T_RISE + 0.6, '🌀 Their magic swirls together...'],
        [T_FLASH - 0.4, ''],
        [T_FLASH + 4.2, rex.mutation ? `✨ It kept the ${mutationText(rex)} mutation!` : '🌟 A brand new FUSION pet!'],
      ],
      update(t, dt) {
        ch?.update?.(t + 100);
        // 1) 飛去石座
        models.forEach((w, i) => {
          const m = w.userData.model;
          m.userData.animate?.(t, 0);
          const k = w.userData.k;
          if (t < T_LAND) {
            const e = ease(t / T_LAND);
            w.position.copy(bez(start[i], pedTop[i], 8, e));
            w.rotation.y = -PI / 2 + (1 - e) * (i ? 1.2 : -1.2);
            w.scale.setScalar(k * (0.3 + 0.7 * ease(t / 0.6)));
            if (once('whoosh2') && t > 1.2) play('fusionWhoosh');
          } else if (t < T_RISE) {
            const e = ease((t - T_LAND) / (T_RISE - T_LAND));
            w.position.copy(pedTop[i]).add(V(0, e * 3.5 + Math.sin(t * 3) * 0.15 * e, 0));
            w.rotation.y = -PI / 2 + e * 0.6 * (i ? 1 : -1) + Math.sin(t * 2) * 0.1;
            w.scale.setScalar(k);
          } else if (t < T_FLASH) {
            const e = ease((t - T_RISE) / (T_FLASH - T_RISE - 0.2));
            const from = pedTop[i].clone().add(V(0, 3.5, 0));
            const a = e * PI * 2.5 + (i ? PI : 0);
            const r = (1 - e) * 10;
            w.position.set(center.x + Math.cos(a) * r * 0.4 * e + (from.x - center.x) * (1 - e), from.y + (center.y - from.y) * e, center.z + Math.sin(a) * r * 0.25 * e + (from.z - center.z) * (1 - e));
            w.rotation.y += dt * (2 + e * 10);
            w.scale.setScalar(k * (1 - e * 0.85));
          }
          w.visible = t < T_FLASH;
          const aura = w.userData.aura;
          const ak = t < T_LAND ? 0.15 : t < T_RISE ? 0.15 + ease((t - T_LAND) / 1.5) * 0.25 : 0.4 + ease((t - T_RISE) / (T_FLASH - T_RISE)) * 0.5;
          aura.visible = t < T_FLASH;
          const sc = w.scale.x / k; // 0–1：縮到幾細
          aura.position.copy(w.position).add(V(0, 3.25 * sc, 0));
          aura.scale.setScalar(Math.max(0.4, 3.4 * sc) * (1 + Math.sin(t * 8 + i) * 0.04));
          aura.material.opacity = ak * 0.3;
        });
        // 2) 石座光柱、充電
        ch?.pedestal?.(0, t < T_LAND - 0.3 ? 0 : t < T_FLASH ? ease((t - T_LAND + 0.3) / 0.8) : Math.max(0, 1 - (t - T_FLASH) / 1.5));
        ch?.pedestal?.(1, t < T_LAND ? 0 : t < T_FLASH ? ease((t - T_LAND) / 0.8) : Math.max(0, 1 - (t - T_FLASH) / 1.5));
        ch?.charge?.(t < T_LAND ? 0 : t < T_FLASH ? ease((t - T_LAND) / (T_FLASH - T_LAND)) : Math.max(0, 1 - (t - T_FLASH) / 0.8)); // 出場之後光環即刻靜返（睇清楚隻 Rex）
        if (t > T_LAND && once('charge')) play('fusionCharge');
        if (t > T_RISE && once('charge2')) play('fusionCharge');
        // 3) 能量螺旋（石座 → 中間）
        const pk = t < T_LAND ? 0 : t < T_FLASH ? Math.min(1, (t - T_LAND) / 1) : Math.max(0, 1 - (t - T_FLASH) * 1.5);
        pmat.opacity = pk;
        if (pk > 0) {
          seeds.forEach((s, i) => {
            const k = (s.ph + t * s.sp) % 1;
            const from = pedTop[s.side].clone().add(V(0, 3, 0));
            const a = k * PI * 4 + (s.side ? PI : 0) + s.r;
            const rr = (1 - k) * 1.5 * s.r + 0.3;
            pos[i * 3] = from.x + (center.x - from.x) * k + Math.cos(a) * rr * 0.6;
            pos[i * 3 + 1] = from.y + (center.y - from.y) * k + Math.sin(a) * rr;
            pos[i * 3 + 2] = from.z + (center.z - from.z) * k + Math.sin(a * 0.7) * rr * 0.6;
          });
          pgeo.attributes.position.needsUpdate = true;
        }
        if (t > T_RISE && t < T_FLASH) shake(0.05 + ease((t - T_RISE) / (T_FLASH - T_RISE)) * 0.25);
        // 4) 閃光 → Xenoarch Rex
        if (t >= T_FLASH && once('flash')) {
          play('fusionBoom');
          shake(1.0);
          rexWrap.visible = true;
        }
        const fl = t < T_FLASH - 0.5 ? 0 : t < T_FLASH ? (t - (T_FLASH - 0.5)) / 0.5 : Math.max(0, 1 - (t - T_FLASH) / 0.9);
        flash.style.opacity = String(fl);
        if (t >= T_FLASH) {
          const k = t - T_FLASH;
          const grow = k < 0.9 ? 1 + Math.pow(2, -8 * (k / 0.9)) * Math.sin(((k / 0.9) * 10 - 0.75) * (2 * PI / 3)) : 1;
          rexWrap.scale.setScalar(REX_K * Math.max(0.01, k < 0.9 ? Math.min(1.15, grow) * ease(k / 0.35) : 1));
          rexModel.userData.animate?.(t, 0);
          if (k > 2.4 && once('roar')) rexModel.userData.roarNow?.(); // 先企定俾你睇清楚，先至吼
          wave.scale.setScalar(1 + k * 14);
          waveMat.opacity = Math.max(0, 0.9 - k * 0.6);
          if (k > 0.6 && once('title')) title.classList.add('go');
        }
      },
      onDone() {
        root.removeFromParent();
        flash.style.opacity = '0';
        title.classList.remove('go');
        ch?.charge?.(0);
        ch?.pedestal?.(0, 0);
        ch?.pedestal?.(1, 0);
        placePlayer(back.x, back.feetY, back.z, back.rot.y);
        camera.rotation.set(back.rot.x, back.rot.y, 0, 'YXZ');
        busy = false;
        if (previewDone) return previewDone(); // 🎬 Issue #39 控制面板預覽：唔出公告
        announce('🧬 XENOARCH REX joined your pets! 🧬');
        setTimeout(() => popup(`🦖 Xenoarch Rex makes $${fmt(itemMoney(rex))}/sec${rex.onPlot ? ' - it is in your 🌿 Safety Zoo!' : ' - find it in your 🎒 backpack!'}${reward ? ` · 📖 New in the Index: +$${fmt(reward)}` : ''}`), 1600);
      },
    });
  }

  // 🎬 Issue #39 控制面板 Cutscenes：預覽 Fusion 動畫（假寵物，唔用你嘅寵物、唔俾 Rex）
  function preview(done) {
    if (busy || !chamber()) return false;
    const fake = (name) => {
      const info = findAnimal(name);
      return { name, biome: info?.biome ?? 0, rarity: 'Eternal', kg: info ? randomKg(info) : 100, onPlot: false };
    };
    cutscene(FUSION_RECIPE.map(fake), fake(XENOARCH_REX), 0, done);
    return true;
  }

  return {
    preview,
    open() {
      step = 0;
      toggle('fusion');
    },
    get busy() { return busy; },
    // 測試：game.fusion.give() = 俾你一隻 Glaciernorath + 一隻 Royal Skywhale；game.fusion.fuse() = 唔問直接溶 + 播片
    debug: {
      give(mutA = null, mutB = null) {
        for (const [i, name] of FUSION_RECIPE.entries()) {
          const info = findAnimal(name);
          const p = { name, biome: info.biome, rarity: 'Eternal', kg: randomKg(info), onPlot: false };
          const m = i ? mutB : mutA;
          if (m) p.mutation = m;
          state.pets.push(p);
        }
        save();
        renderHotbar();
      },
      fuse() {
        const a = state.pets.find((p) => p.name === FUSION_RECIPE[0]);
        const b = state.pets.find((p) => p.name === FUSION_RECIPE[1]);
        return a && b ? fuse([a, b]) : null;
      },
      pick,
    },
  };
}
