// 🗝️🧬 ULTIMATE FUSION 玩法（Issue #38 小朋友 2026-12-10：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW,
//   THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」）
// 同 Tundra 嘅 Fusion Altar（src/fusionAltar.js）一樣嘅流程：
//   秘密房中間祭壇撳 E → 面板：3 欄揀 🐉 Abyssal Icejaw + ❄️ Glaciernorath（Eternal）+ 🦣 Grand Yule Mammoth（自動揀最好嗰隻）
//   → 🧬 FUSE! → 問兩次（第二次個掣 1.5 秒後先撳得）→ 3 隻用咗 → 動畫（可以跳過）→ 新寵物入背包
// 公平規則（同 Xenoarch Rex 一樣）：保留最勁嘅變異（錢倍數最大嗰隻）、最大嘅大細（GIANT）、有一隻 Ridable 就 Ridable；
//   $/秒自己抽 ULTIMATE_MONEY（data/fusion.js，fixedMoney 喺 data/animals.js）；新寵物要先入 Happy Machine（save() → markNewPets）
// 名：ULTIMATE_PET（data/fusion.js，小朋友揀咗最後個名就喺嗰度改）
//
// const sf = createSecretFusion({ root, play, vault, scene, hub, banner, toast, onClose })
//   sf.open() / sf.close(silent) / sf.isOpen
//   sf.cine（播緊動畫 → { p, l, fov } 鏡頭；dimension.js 用嚟擺 view）、sf.cineUpdate(dt, time, pressed)
//   sf.owned() → [bool × 3]（房入面全息投影用）
//   sf.debug.give() / fuse()（唔問直接溶 + 播片）

import * as THREE from 'three';
import './secretFusion.css';
import { state, save } from '../state.js';
import { findAnimal, itemMoney, randomKg, mutationMoneyMulti, mutationText, sizeText, kgOf, formatKg } from '../data/animals.js';
import { ULTIMATE_PET, ULTIMATE_RECIPE, ULTIMATE_MONEY, XENOARCH_MONEY } from '../data/fusion.js';
import { INDEX_NEW_SPECIES_REWARD, rarityInfo } from '../data/balance.js';
import { renderHotbar, uidOf } from '../hud.js';
import { petPic } from '../animalPics.js';
import { short as fmt } from '../format.js';
import { buildAnimalModel } from '../animalModels.js';
import { unequipPet } from '../hub.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICON = ['🐉', '❄️', '🦣'];
const WHERE = [
  "Dive deep into <b>The Abyss</b> with 🤿 Rud (village pier). It's the rarest dive pet!",
  'Rescue it in the ❄️ <b>Winter Tundra</b> (the Eternal ice T-rex)!',
  'Win it from the 🎰 <b>Santa RNG Machine</b> in ❄️ Christmas Square!',
];
// 揀邊隻：Glaciernorath 一定要 Eternal（佢本身就係 Eternal，同 Xenoarch Rex 一樣）
// 測試 / 控制面板：俾你 3 隻 Fusion 寵物（muts[i] = 變異，可以唔俾）
export function giveFusionPets(muts = []) {
  ULTIMATE_RECIPE.forEach((name, i) => {
    const info = findAnimal(name);
    const p = { name, biome: info.biome, rarity: 'Eternal', kg: randomKg(info), onPlot: false };
    if (muts[i]) p.mutation = muts[i];
    state.pets.push(p);
  });
  save();
  renderHotbar();
}
const fits = (p, i) => p && p.name === ULTIMATE_RECIPE[i] && (i !== 1 || (p.rarity || 'Eternal') === 'Eternal');

export function createSecretFusion({ root, play, vault, scene, hub, banner, toast, onClose }) {
  const el = document.createElement('div');
  el.className = 'kdf';
  el.hidden = true;
  el.innerHTML = `<div class="kdf-panel"><div class="kdf-head"><b>🧬 ULTIMATE FUSION</b><small>Gunner's secret vault • shh! 🤫</small><button class="x" title="Close">✖</button></div><div class="kdf-body"></div></div>`;
  root.appendChild(el);
  const body = el.querySelector('.kdf-body');
  const fx = document.createElement('div');
  fx.id = 'kdf-fx';
  fx.hidden = true;
  fx.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="flash"></div><div class="title"></div><div class="cap"></div><div class="skip">Press E / click to skip ▶</div>';
  document.body.appendChild(fx);

  const pick = [null, null, null];
  let step = 0; // 0 = 揀、1 = 問第一次、2 = 問第二次
  let armAt = 0;
  let cine = null;

  const candidates = (i) => (state.pets || []).filter((p) => fits(p, i)).sort((a, b) => itemMoney(b) - itemMoney(a));
  const owned = () => ULTIMATE_RECIPE.map((_, i) => (state.pets || []).some((p) => fits(p, i)));
  // 新寵物會攞到乜（3 隻入面最勁嘅變異、最大嘅大細）
  function outcome(list = pick) {
    let mutSrc = null;
    for (const p of list) if (mutationMoneyMulti(p) > 1 && (!mutSrc || mutationMoneyMulti(p) > mutationMoneyMulti(mutSrc))) mutSrc = p;
    return {
      mutation: mutSrc?.mutation || null,
      sizeMul: Math.max(...list.map((p) => p.sizeMul || 1)),
      rideable: list.some((p) => p.rideable),
    };
  }
  const where = (p) => (p.onPlot ? '🌿 Safety Zoo' : p.needsMachine ? '⚙️ needs Happy Machine' : '🎒 Backpack');
  const petRow = (p, i) => {
    const r = rarityInfo(p.rarity);
    const on = pick[i] === p;
    const muts = mutationText(p);
    return `<button class="kdf-pet ${on ? 'on' : ''}" data-pick="${i}" data-uid="${esc(uidOf(p))}" style="--rc:${r.color}">
      ${petPic(p.name, { rarity: p.rarity })}<span><b>${esc(p.name)}</b>${muts ? ` <span class="mut">${esc(muts)}</span>` : ''}
      <small>${sizeText(p.sizeMul) ? `${sizeText(p.sizeMul)} · ` : ''}⚖️ ${formatKg(kgOf(p))} · 💰 $${fmt(itemMoney(p))}/s · ${where(p)}</small></span>
      <span class="tick">${on ? '✅' : ''}</span></button>`;
  };
  function keepText(o) {
    const bits = [];
    bits.push(o.mutation ? `✨ Keeps the best mutation: <b>${esc(mutationText(o.mutation))}</b>` : '✨ No mutation (none of them has one)');
    if (o.sizeMul !== 1) bits.push(`📏 Keeps the biggest size: <b>${sizeText(o.sizeMul)}</b>`);
    if (o.rideable) bits.push('🐎 Stays <b>Ridable</b>');
    bits.push('⚙️ Goes into your 🎒 backpack - put it in a <b>Happy Machine</b> at the Hub first!');
    return bits.join('<br>');
  }
  function html() {
    for (let i = 0; i < 3; i++) if (pick[i] && !(state.pets || []).includes(pick[i])) pick[i] = null;
    for (let i = 0; i < 3; i++) if (!pick[i]) pick[i] = candidates(i)[0] || null;
    const seen = (state.indexFound || []).includes(ULTIMATE_PET);
    const ready = pick.every(Boolean);
    const slot = (i) => `<div class="kdf-slot ${pick[i] ? '' : 'miss'}">${petPic(ULTIMATE_RECIPE[i], { rarity: 'Eternal' })}${ICON[i]} ${esc(ULTIMATE_RECIPE[i])}<span class="st">${pick[i] ? '✅ ready' : '❌ need one'}</span></div>`;
    const head = `<div class="kdf-recipe">${slot(0)}<div class="kdf-op">+</div>${slot(1)}<div class="kdf-op">+</div>${slot(2)}<div class="kdf-op">=</div>
      <div class="kdf-slot kdf-result">${petPic(ULTIMATE_PET, { rarity: 'Eternal', silhouette: !seen })}🐲 ${seen ? esc(ULTIMATE_PET) : '???'}</div></div>
      <div class="kdf-info">🐲 <b>${esc(ULTIMATE_PET.toUpperCase())}</b> · Eternal · 🌟 the ULTIMATE fusion pet · makes <b class="big">$${fmt(ULTIMATE_MONEY[0])} – $${fmt(ULTIMATE_MONEY[1])} every second</b><br>(the 🦖 Xenoarch Rex makes $${fmt(XENOARCH_MONEY[0])} – $${fmt(XENOARCH_MONEY[1])}!)</div>`;
    if (step > 0 && ready) {
      return `${head}
        <div class="kdf-warn">${step === 1 ? '⚠️ Your 🐉 Abyssal Icejaw, ❄️ Glaciernorath and 🦣 Grand Yule Mammoth will be USED UP!' : '⚠️ Last check! This can NOT be undone. Fuse all 3 for real?'}</div>
        <div class="kdf-keep">${keepText(outcome())}</div>
        <div class="kdf-go">${step === 1
          ? '<button data-f="yes1">✅ Yes, fuse them!</button><button data-f="back" class="grey">✖ No, go back</button>'
          : '<button data-f="back" class="grey">✖ Cancel</button><button data-f="yes2" class="danger" disabled>🧬 YES! FUSE NOW!</button>'}</div>`;
    }
    const col = (i) => {
      const list = candidates(i);
      return `<div class="kdf-col"><h4>${ICON[i]} Your ${esc(ULTIMATE_RECIPE[i])}s (${list.length})</h4>${list.length ? list.map((p) => petRow(p, i)).join('') : `<div class="kdf-none">You don't have one yet. ${WHERE[i]}</div>`}</div>`;
    };
    return `${head}<div class="kdf-cols">${col(0)}${col(1)}${col(2)}</div>
      ${ready ? `<div class="kdf-keep">${keepText(outcome())}</div>` : ''}
      <div class="kdf-go"><button data-f="fuse" ${ready ? '' : 'disabled'}>🧬 FUSE!</button></div>`;
  }
  const refresh = () => {
    body.innerHTML = html();
    if (step === 2) {
      armAt = performance.now() + 1500;
      setTimeout(() => { const b = body.querySelector('[data-f="yes2"]'); if (b) b.disabled = false; }, 1500);
    }
  };
  el.querySelector('.x').addEventListener('click', () => close());
  el.addEventListener('click', (e) => {
    const row = e.target.closest('[data-pick]');
    if (row) {
      const i = Number(row.dataset.pick);
      const p = state.pets.find((x) => uidOf(x) === row.dataset.uid);
      if (p && fits(p, i)) pick[i] = p;
      play('click');
      return refresh();
    }
    const b = e.target.closest('[data-f]');
    if (!b || b.disabled) return;
    const what = b.dataset.f;
    if (what === 'fuse' && pick.every(Boolean)) { step = 1; play('click'); return refresh(); }
    if (what === 'back') { step = 0; play('click'); return refresh(); }
    if (what === 'yes1') { step = 2; play('click'); return refresh(); }
    if (what === 'yes2' && performance.now() >= armAt) {
      step = 0;
      const pets = [...pick];
      pick.fill(null);
      close(true);
      fuse(pets);
    }
  });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !el.hidden) close(); });
  function open() {
    step = 0;
    refresh();
    el.hidden = false;
    play('click');
  }
  function close(silent) {
    if (el.hidden) return;
    el.hidden = true;
    if (!silent) onClose?.();
  }

  // ---------- 🧬 溶！----------
  function fuse(pets) {
    if (cine || pets.length !== 3 || pets.some((p, i) => !fits(p, i) || !state.pets.includes(p))) return null;
    if (!state.krampusDim?.secretKey) return null; // 🗝️ 冇鎖匙唔得（理論上入唔到房）
    const res = outcome(pets);
    for (const p of pets) {
      state.pets.splice(state.pets.indexOf(p), 1);
      if (p.onPlot && hub) unequipPet(hub, p); // 地塊上面嘅 3D 模型都拎走
    }
    const info = findAnimal(ULTIMATE_PET);
    const pet = { name: ULTIMATE_PET, biome: info.biome, rarity: 'Eternal', fusion: true, onPlot: false, kg: Math.round(randomKg(info) * res.sizeMul) };
    if (res.mutation) pet.mutation = res.mutation;
    if (res.sizeMul !== 1) pet.sizeMul = res.sizeMul;
    if (res.rideable) pet.rideable = true;
    itemMoney(pet); // 即刻抽 $/秒（存喺 pet.money）
    state.pets.push(pet);
    let reward = 0;
    state.indexFound ??= [];
    if (!state.indexFound.includes(ULTIMATE_PET)) {
      state.indexFound.push(ULTIMATE_PET);
      reward = INDEX_NEW_SPECIES_REWARD[info.biome] || 0;
      state.money += reward;
    }
    state.fusions = (state.fusions || 0) + 1;
    const d = state.krampusDim;
    d.ultimateFusions = (d.ultimateFusions || 0) + 1;
    save(); // → markNewPets()：新寵物要先入 Happy Machine
    renderHotbar();
    startCine(pets, pet, reward);
    return pet;
  }

  // ---------- 🎬 Fusion 動畫（喺秘密房；同 Tundra 個 Fusion 動畫一樣嘅節奏）----------
  // 0–2.2：3 隻寵物喺石座出現（全息 → 真身）；2.2–4.4：升起 + 光柱；4.4–7：螺旋飛入中間；7：閃光 → 新寵物出場；~9.4 吼；13 完
  const T_LAND = 2.2, T_RISE = 4.4, T_FLASH = 7.0, T_END = 13.5;
  function startCine(pets, pet, reward) {
    const root3 = new THREE.Group();
    scene.add(root3);
    const pedTop = [0, 1, 2].map((i) => vault.pedTop(i));
    const A = vault.altarTop;
    const center = V(A.x, A.y + 4.2, A.z);
    const models = pets.map((p, i) => {
      const m = buildAnimalModel(p);
      const h = m.userData.height || 6;
      const k = Math.min(1, 3.4 / h);
      const wrap = new THREE.Group();
      wrap.add(m);
      wrap.userData = { k, model: m };
      wrap.position.copy(pedTop[i]);
      wrap.rotation.y = Math.atan2(-(pedTop[i].x - A.x), -(pedTop[i].z - A.z)) + PI;
      wrap.scale.setScalar(0.001);
      root3.add(wrap);
      const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: [0x40c4ff, 0x80d8ff, 0xffd54f][i], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      root3.add(aura);
      wrap.userData.aura = aura;
      return wrap;
    });
    // 新寵物（企喺祭壇頂；房得 8.6 米高 → 縮細少少）
    const newModel = buildAnimalModel(pet);
    const newWrap = new THREE.Group();
    newWrap.add(newModel);
    newWrap.position.copy(A);
    newWrap.rotation.y = PI - 0.35; // 面向南（入口 / 鏡頭），斜少少睇到條尾
    newWrap.visible = false;
    root3.add(newWrap);
    const NEW_K = Math.min(1, 5.0 / (newModel.userData.height || 10)); // 全隻入到鏡（唔好頂到天花）
    // 能量粒子：3 色（冰青、冰藍、金）螺旋飛去中間
    const N = 270;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seeds = Array.from({ length: N }, (_, i) => ({ side: i % 3, ph: (i * 0.618) % 1, sp: 0.35 + ((i * 7) % 5) / 10, r: 0.6 + ((i * 13) % 7) / 6 }));
    const cols = [new THREE.Color(0.4, 1.8, 2.6), new THREE.Color(1.6, 2.2, 2.6), new THREE.Color(2.6, 1.9, 0.5)];
    seeds.forEach((s, i) => cols[s.side].toArray(col, i * 3));
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pgeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pmat = new THREE.PointsMaterial({ size: 0.32, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pts = new THREE.Points(pgeo, pmat);
    pts.frustumCulled = false;
    root3.add(pts);
    // 衝擊波
    const waveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.8), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 64), waveMat);
    wave.rotation.x = -PI / 2;
    wave.position.set(A.x, A.y + 0.1, A.z);
    root3.add(wave);
    for (let i = 0; i < 3; i++) vault.holo(i, true);
    const flash = fx.querySelector('.flash');
    const title = fx.querySelector('.title');
    const cap = fx.querySelector('.cap');
    title.classList.remove('go');
    title.innerHTML = `<b>🐲 ${esc(ULTIMATE_PET.toUpperCase())}!</b><small>ETERNAL · ULTIMATE FUSION · $${fmt(itemMoney(pet))}/sec${pet.mutation ? ` · ${esc(mutationText(pet))}` : ''}</small>`;
    fx.hidden = false;
    flash.style.opacity = '0';
    // 鏡頭（世界座標）
    const at = (x, y, z) => V(A.x + x, y, A.z + z);
    const shots = [
      [0, T_LAND, { p: at(0, 7.2, 11.5), l: at(0, 2.8, -1) }, { p: at(-4, 6.5, 10.5), l: at(0, 2.8, -1) }],
      [T_LAND, T_RISE + 0.6, { p: at(8.5, 3.2, 6.5), l: at(1, 4.2, -1) }, { p: at(-8.5, 3.6, 6.5), l: at(-1, 4.6, -1) }],
      [T_RISE + 0.6, T_FLASH, { p: at(-3, 4.5, 11), l: center.clone() }, { p: at(0, 4.2, 9.8), l: center.clone() }],
      [T_FLASH, T_FLASH + 3, { p: at(3.5, 2.6, 11.6), l: at(0, 3.0, 0) }, { p: at(-2.5, 3.2, 11.8), l: at(0, 3.4, 0) }],
      [T_FLASH + 3, T_END, { p: at(-2.5, 3.2, 11.8), l: at(0, 3.4, 0) }, { p: at(4.5, 4.6, 11.0), l: at(0, 3.6, 0) }],
    ];
    const captions = [
      [0.2, `🐉 ${ULTIMATE_RECIPE[0]}, ❄️ ${ULTIMATE_RECIPE[1]} and 🦣 ${ULTIMATE_RECIPE[2]} step onto the pedestals...`],
      [T_LAND + 0.2, '🗝️ The Secret Christmas Key glows... the ice, the deep sea and Christmas magic wake up!'],
      [T_RISE + 0.6, '🌀 All three spirits swirl together...'],
      [T_FLASH - 0.4, ''],
      [T_FLASH + 4.4, pet.mutation ? `✨ It kept the ${mutationText(pet)} mutation!` : '🌟 The ULTIMATE fusion pet is born!'],
    ];
    const bez = (a, b, h, k) => { const m = a.clone().lerp(b, 0.5); m.y += h; const p = a.clone().lerp(m, k); return p.lerp(m.clone().lerp(b, k), k); };
    const cues = new Set();
    const once = (k) => !cues.has(k) && cues.add(k);
    const view = { p: shots[0][2].p.clone(), l: shots[0][2].l.clone(), fov: 62 };
    let shake = 0;
    play('fusionWhoosh');
    cine = {
      t: 0, view,
      update(dt, time, pressed) {
        const t = (this.t += dt);
        if (t > 0.6 && (pressed.has('KeyE') || pressed.has('Space') || pressed.has('Click'))) return this.done();
        // 鏡頭
        const s = shots.find(([a, b]) => t >= a && t < b) || shots[shots.length - 1];
        const k = ease((t - s[0]) / (s[1] - s[0]));
        view.p.lerpVectors(s[2].p, s[3].p, k);
        view.l.lerpVectors(s[2].l, s[3].l, k);
        shake = Math.max(0, shake - dt * 0.7);
        if (shake > 0) view.p.add(V((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
        const c = [...captions].reverse().find(([a]) => t >= a);
        if (cap.textContent !== (c?.[1] || '')) cap.textContent = c?.[1] || '';
        // 1) 全息 → 真身（石座上面）
        models.forEach((w, i) => {
          const m = w.userData.model;
          m.userData.animate?.(time, 0);
          const kk = w.userData.k;
          if (t < T_LAND) {
            const e = ease((t - 0.3 - i * 0.35) / 0.8);
            w.position.copy(pedTop[i]);
            w.scale.setScalar(Math.max(0.001, kk * e));
            if (e > 0.5) vault.holo(i, false);
            if (e > 0 && once(`pop${i}`)) play('fusionWhoosh');
          } else if (t < T_RISE) {
            const e = ease((t - T_LAND) / (T_RISE - T_LAND));
            w.position.copy(pedTop[i]).add(V(0, e * 1.9 + Math.sin(t * 3 + i) * 0.12 * e, 0));
            w.rotation.y += dt * e * 0.6;
            w.scale.setScalar(kk);
          } else if (t < T_FLASH) {
            const e = ease((t - T_RISE) / (T_FLASH - T_RISE - 0.2));
            const from = pedTop[i].clone().add(V(0, 1.9, 0));
            const a = e * PI * 3 + (i * PI * 2) / 3;
            const rr = (1 - e) * 2.2 * e;
            w.position.set(from.x + (center.x - from.x) * e + Math.cos(a) * rr, from.y + (center.y - 1 - from.y) * e, from.z + (center.z - from.z) * e + Math.sin(a) * rr);
            w.rotation.y += dt * (2 + e * 10);
            w.scale.setScalar(kk * (1 - e * 0.88));
          }
          w.visible = t < T_FLASH;
          const aura = w.userData.aura;
          const ak = t < T_LAND ? 0.25 : t < T_RISE ? 0.25 + ease((t - T_LAND) / 1.5) * 0.2 : 0.45 + ease((t - T_RISE) / (T_FLASH - T_RISE)) * 0.5;
          aura.visible = t < T_FLASH && w.scale.x > 0.01;
          const sc = w.scale.x / kk;
          aura.position.copy(w.position).add(V(0, 1.7 * sc, 0));
          aura.scale.setScalar(Math.max(0.3, 2.3 * sc) * (1 + Math.sin(t * 8 + i) * 0.04));
          aura.material.opacity = ak * 0.3;
        });
        // 2) 石座光柱 + 祭壇充電
        for (let i = 0; i < 3; i++) vault.pedestal(i, t < T_LAND - 0.3 ? ease(t / T_LAND) * 0.3 : t < T_FLASH ? 0.3 + ease((t - T_LAND + 0.3) / 0.8) * 0.7 : Math.max(0, 1 - (t - T_FLASH) / 1.5));
        vault.charge(t < T_LAND ? 0 : t < T_FLASH ? ease((t - T_LAND) / (T_FLASH - T_LAND)) : Math.max(0, 1 - (t - T_FLASH) / 0.8));
        vault.star.visible = t < T_FLASH;
        if (t > T_LAND && once('charge')) play('fusionCharge');
        if (t > T_RISE && once('charge2')) play('fusionCharge');
        // 3) 能量螺旋（石座 → 中間）
        const pk = t < T_LAND ? 0 : t < T_FLASH ? Math.min(1, (t - T_LAND) / 1) : Math.max(0, 1 - (t - T_FLASH) * 1.5);
        pmat.opacity = pk;
        if (pk > 0) {
          seeds.forEach((sd, i) => {
            const kk = (sd.ph + t * sd.sp) % 1;
            const from = pedTop[sd.side];
            const a = kk * PI * 4 + (sd.side * PI * 2) / 3 + sd.r;
            const rr = (1 - kk) * 1.3 * sd.r + 0.25;
            pos[i * 3] = from.x + (center.x - from.x) * kk + Math.cos(a) * rr * 0.6;
            pos[i * 3 + 1] = from.y + 1.5 + (center.y - from.y - 1.5) * kk + Math.sin(a) * rr;
            pos[i * 3 + 2] = from.z + (center.z - from.z) * kk + Math.sin(a * 0.7) * rr * 0.6;
          });
          pgeo.attributes.position.needsUpdate = true;
        }
        if (t > T_RISE && t < T_FLASH) shake = Math.max(shake, 0.04 + ease((t - T_RISE) / (T_FLASH - T_RISE)) * 0.2);
        // 4) 閃光 → 新寵物
        if (t >= T_FLASH && once('flash')) {
          play('fusionBoom');
          shake = 0.9;
          newWrap.visible = true;
        }
        const fl = t < T_FLASH - 0.5 ? 0 : t < T_FLASH ? (t - (T_FLASH - 0.5)) / 0.5 : Math.max(0, 1 - (t - T_FLASH) / 0.9);
        flash.style.opacity = String(fl);
        if (t >= T_FLASH) {
          const kk = t - T_FLASH;
          const grow = kk < 0.9 ? 1 + Math.pow(2, -8 * (kk / 0.9)) * Math.sin(((kk / 0.9) * 10 - 0.75) * (2 * PI / 3)) : 1;
          newWrap.scale.setScalar(NEW_K * Math.max(0.01, kk < 0.9 ? Math.min(1.15, grow) * ease(kk / 0.35) : 1));
          newModel.userData.animate?.(time, 0);
          if (kk > 2.4 && once('roar')) { newModel.userData.roarNow?.(); play('fusionBoom'); shake = 0.5; }
          wave.scale.setScalar(1 + kk * 10);
          waveMat.opacity = Math.max(0, 0.9 - kk * 0.6);
          if (kk > 0.6 && once('title')) title.classList.add('go');
        }
        if (t >= T_END) this.done();
      },
      done() {
        if (!cine) return;
        cine = null;
        root3.removeFromParent();
        root3.traverse((o) => { if (o.isPoints || o === wave) { o.geometry.dispose(); o.material.dispose(); } });
        fx.hidden = true;
        flash.style.opacity = '0';
        title.classList.remove('go');
        cap.textContent = '';
        vault.charge(0);
        vault.star.visible = true;
        for (let i = 0; i < 3; i++) { vault.pedestal(i, 0); vault.holo(i, true); }
        banner(`🐲 ${ULTIMATE_PET.toUpperCase()}!`, `ETERNAL • $${fmt(itemMoney(pet))}/sec • it's in your 🎒 backpack!`, { color: '#ffe08a', glow: 'rgba(105,240,174,.9)', time: 4 });
        setTimeout(() => toast(`⚙️ Put your ${ULTIMATE_PET} in a Happy Machine at the Hub first!${reward ? ` 📖 New in the Index: +$${fmt(reward)}` : ''}`, 5), 4200);
        onClose?.();
      },
    };
  }

  return {
    open, close,
    get isOpen() { return !el.hidden; },
    get cine() { return cine ? cine.view : null; },
    get cineT() { return cine ? cine.t : -1; }, // 測試用：動畫播到第幾秒
    cineUpdate(dt, time, pressed) { cine?.update(dt, time, pressed); },
    skip() { cine?.done(); },
    owned,
    // 測試：game.dim.sf.give() = 俾你 3 隻；game.dim.sf.fuse() = 唔問直接溶 + 播片
    debug: {
      give: giveFusionPets,
      fuse() {
        const pets = ULTIMATE_RECIPE.map((_, i) => candidates(i)[0]);
        return pets.every(Boolean) ? fuse(pets) : null;
      },
      pick,
      outcome: () => outcome(),
    },
  };
}
