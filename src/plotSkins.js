// 🎨 PLOT SKINS（Issue #25，小朋友要求）：Safety Zoo 換外觀（淨係好睇，唔改位數／錢）
// - 價錢 + 次序：src/data/plotSkins.js（小朋友改得）
// - state.plotSkinsOwned = ['snowman', …]；state.plotSkinEquipped = id 或者 null（null = 用返升級嗰款樣）
//   舊存檔冇呢兩個 field → 當 [] / null（唔使改 state.js）
// - 每款：自己一圈圍欄（柱 + 橫欄 + 閘口兩條大柱 + 拱門，北邊閘口留空，半徑 = PLOT.r，碰撞照用 hub.js 嘅 addFenceRing）
//   + 自己嘅地板（canvas 畫，蓋住原本草地）
// - 第一次著先起（lazy），唔郁嘅嘢全部焊埋（每隻物料一個 mesh）；淨係 Festive Lights 燈泡、Ice Palace 水晶會閃
// hub.js 用：buildCosmeticPlotSkins / showCosmeticPlotSkin / animateCosmeticPlotSkin / equippedPlotSkin / buildPlotSkinsSign / initPlotSkins

import * as THREE from 'three';
import { PLOT, plotNorthZ } from './hubShape.js';
import { addCollider } from './world.js';
import { dynamicSign, signOnPosts } from './signs.js';
import { state, save } from './state.js';
import { spendCanes } from './winterCurrency.js';
import { extraPanels, panelKind, popup, announce } from './hud.js';
import { play } from './sound.js';
import { short as fmt } from './format.js';
import { PLOT_SKIN_SHOP, PLOT_SKIN_CURRENCY } from './data/plotSkins.js';
import { PI, R, M, B, bake, floorCanvas } from './plotSkinKit.js';
import { WINTER_SKINS, giftBox, GIFT_COLS, caneStripes } from './plotSkinsWinter.js';
import { INDEX_SKINS } from './plotSkinsIndex.js'; // 📖 Index 獎勵皮膚
import { PLOT_SKIN_REWARDS, rewardUnlocked, rewardHint, rewardProgress, rewardList } from './data/plotSkinRewards.js';
import { SEASON_SHOP } from './data/seasonPass.js';

// 🌌 Aurora（❄️ Seasonal Shop 買，state.auroraPlot）：唔係自己一套圍欄，係 seasonCosmetics.js 喺升級樣上面鋪冰 + 北極光
// 小朋友 2026-11-30：「one place to switch」→ 都喺呢個 chooser 著／除（hub.js applyPlotSkin → hub.plot.setAurora）
const AURORA = { id: 'aurora', emoji: '🌌', name: 'Aurora', season: true, text: 'A polished ice floor with glowing northern lights dancing over your Safety Zoo!' };
const auroraShop = () => SEASON_SHOP.find((x) => x.key === 'auroraPlot');

const SKINS = { ...WINTER_SKINS, ...INDEX_SKINS };

function buildFloor(id) {
  const def = SKINS[id];
  const size = 1024;
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const look = def.look || {};
  const map = tex(floorCanvas(size, def.floor, false, def.seed));
  const extra = {};
  if (look.glow) {
    extra.emissive = 0xffffff;
    extra.emissiveMap = look.glowMap ? tex(floorCanvas(size, def.floor, true, def.seed)) : map;
    extra.emissiveIntensity = look.glow;
  }
  const mat = new THREE.MeshStandardMaterial({ map, roughness: look.roughness ?? 0.9, metalness: look.metalness || 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra });
  mat.userData.noSnow = true;
  const geo = new THREE.CircleGeometry(R - 0.02, 96);
  geo.rotateX(-PI / 2);
  const floor = new THREE.Mesh(geo, mat);
  floor.position.y = 0.055;
  floor.receiveShadow = true;
  floor.userData.noSnow = true;
  return floor;
}
// 面板用嘅細相（同一個畫法，細啲）
const previews = {};
function floorPreview(id) {
  if (!previews[id]) previews[id] = floorCanvas(150, SKINS[id].floor, false, SKINS[id].seed).toDataURL();
  return previews[id];
}
// 📖 Index 面板用：每款嘅細色板（地板細相 + 圈圈顏色）
export const plotSkinSwatch = (id) => (SKINS[id] ? { url: floorPreview(id), ring: SKINS[id].ring || '#fff' } : null);


// ======================== hub.js 用 ========================
export const plotSkinInfo = (id) => PLOT_SKIN_SHOP.find((s) => s.id === id) || PLOT_SKIN_REWARDS.find((r) => r.id === id) || (id === 'aurora' ? AURORA : null);
const owned = () => (Array.isArray(state.plotSkinsOwned) ? state.plotSkinsOwned : []);
const rewardOf = (id) => PLOT_SKIN_REWARDS.find((r) => r.id === id) || null;
// 有咗未：商店買咗，或者 📖 Index 完成咗（即時計，唔使領；舊存檔完成咗都自動有）
const ownedOrFree = (id) => !id || (id === 'aurora' ? !!state.auroraPlot : owned().includes(id) || (rewardOf(id) ? rewardUnlocked(rewardOf(id)) : false));
// 著緊邊款（冇 / 未有 / 唔存在 → null = 升級嗰款樣）
export function equippedPlotSkin() {
  const id = state.plotSkinEquipped;
  return id && (SKINS[id] || id === 'aurora') && ownedOrFree(id) ? id : null;
}

export function buildCosmeticPlotSkins(scene) {
  const root = new THREE.Group();
  root.position.set(PLOT.cx, 0, PLOT.cz);
  scene.add(root);
  return { root, skins: {} };
}
function ensureSkin(cos, id) {
  if (cos.skins[id]) return cos.skins[id];
  const built = SKINS[id].build();
  const g = new THREE.Group();
  bake(built.root, g);
  g.add(buildFloor(id));
  g.userData.anim = built.anim || null;
  cos.root.add(g);
  cos.skins[id] = g;
  return g;
}
export function showCosmeticPlotSkin(cos, id) {
  if (!cos) return;
  if (id) ensureSkin(cos, id);
  for (const [k, g] of Object.entries(cos.skins)) g.visible = k === id;
}
export function animateCosmeticPlotSkin(cos, time) {
  if (!cos) return;
  for (const g of Object.values(cos.skins)) if (g.visible && g.userData.anim) g.userData.anim(time);
}

// ---- 🎨 牌（閘口左邊，企喺圍欄入面面向北，同升級牌對稱）----
const SIGN_THEME = { top: '#d32f2f', bottom: '#7f0000', border: '#1b5e20', text: '#ffffff' };
let signRef = null;
function drawSign() {
  if (!signRef) return;
  const id = equippedPlotSkin();
  const info = plotSkinInfo(id);
  signRef.draw(SIGN_THEME, [
    { text: '🎨 PLOT SKINS', size: 0.17, color: '#ffd54f' },
    { text: 'Change your Safety Zoo look!', size: 0.095 },
    { text: `Now: ${info ? `${info.emoji} ${info.name}` : 'Upgrade look'}`, size: 0.11, color: '#b9f6ca' },
    { text: 'Press E', size: 0.11, color: '#ffe0e0' },
  ]);
}
export function buildPlotSkinsSign(scene) {
  const W = 2.6;
  const H = 1.6;
  const sign = dynamicSign(W, H);
  const group = signOnPosts(sign.mesh, W, H, 2.0);
  const x = PLOT.gateX - 5.2;
  const z = plotNorthZ(x) + 0.7;
  group.position.set(x, 0, z);
  group.rotation.y = PI;
  // 背板 + 金邊 + 頂上兩支小拐杖糖、一個禮物
  const back = new THREE.Mesh(B(W + 0.12, H + 0.12, 0.06), M(0x6d4c41, { roughness: 0.8 }));
  back.position.set(0, 2.0, -0.07);
  group.add(back);
  const gold = M(0xffca28, { roughness: 0.3, metalness: 0.5 });
  const frame = new THREE.Mesh(B(W + 0.24, 0.08, 0.1), gold);
  frame.position.set(0, 2.0 + H / 2 + 0.06, -0.04);
  group.add(frame);
  const stripes = caneStripes().clone();
  stripes.repeat.set(1, 3);
  stripes.needsUpdate = true;
  const cane = M(0xffffff, { map: stripes, roughness: 0.3 });
  const hookTex = caneStripes().clone();
  hookTex.repeat.set(5, 1);
  hookTex.needsUpdate = true;
  const hook = M(0xffffff, { map: hookTex, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), cane);
    c.position.set(s * (W / 2 - 0.15), 2.0 + H / 2 + 0.38, -0.05);
    group.add(c);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.06, 6, 10, PI), hook);
    h.position.set(s * (W / 2 - 0.15) - s * 0.12, 2.0 + H / 2 + 0.68, -0.05);
    h.rotation.y = s > 0 ? PI : 0;
    group.add(h);
  }
  const gift = new THREE.Group();
  giftBox(gift, 0.34, 0, 0, { box: GIFT_COLS.map((c) => M(c, { roughness: 0.45 })), gold, red: M(0xd32f2f) });
  gift.position.set(0, 2.0 + H / 2 + 0.1, -0.05);
  group.add(gift);
  scene.add(group);
  addCollider(x, z, 0.4);
  signRef = sign;
  drawSign();
  return { x, z: plotNorthZ(x) - 1.4, sign };
}

// ======================== 🎨 揀皮膚（鏡頭飛去 Safety Zoo 正面，即場睇）========================
// 撳 E 開：面板變做底部一條 bar（#panel[data-kind="plotSkins"]），遊戲暫停（isPanelOpen），
// main.js 用 plotSkinView.camera 畫（plotSkinView.active）；◀ ▶ / A D / ← → 換款（未有嘅都睇得，有 🔒 + 點攞）；
// Equip／Buy；收埋 = 鏡頭返去玩家、變返著緊嗰款
export const plotSkinView = { active: false, camera: new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000) };
let previewId = null; // 揀緊睇緊邊款（null = 升級樣）
// hub.js applyPlotSkin 用：而家要顯示邊款（揀緊時 = 睇緊嗰款）
export const shownPlotSkin = () => (plotSkinView.active ? previewId : equippedPlotSkin());

// 揀單：第一個 = 升級樣（null），之後商店 7 款，再之後 📖 Index 獎勵
export const catalog = () => [null, ...PLOT_SKIN_SHOP.map((s) => s.id), 'aurora', ...PLOT_SKIN_REWARDS.map((r) => r.id)];

const CSS = `
#panel[data-kind="plotSkins"] { background: none !important; align-items: flex-end; justify-content: center; pointer-events: none; padding-bottom: max(10px, env(safe-area-inset-bottom)); }
#panel[data-kind="plotSkins"] .card.wide { pointer-events: auto; width: min(760px, calc(100vw - 24px)); max-height: none; overflow: visible; padding: 8px 12px 10px; margin: 0; background: linear-gradient(180deg, rgba(20,40,30,0.88), rgba(10,22,18,0.92)); border: 3px solid #ffd54f; border-radius: 18px; box-shadow: 0 6px 24px rgba(0,0,0,0.45); }
#panel[data-kind="plotSkins"] #panel-title { font-size: 20px; margin: 0 0 4px; padding: 3px 14px; background: linear-gradient(180deg, #e53935 0%, #8e0000 100%); border-bottom-color: #1b5e20; display: inline-block; }
#panel[data-kind="plotSkins"] #panel-close { margin-top: 8px; }
.ps-bal { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; margin-bottom: 6px; }
.ps-pill { display: inline-flex; gap: 4px; align-items: center; padding: 3px 10px; border-radius: 999px; font-weight: 800; font-size: 13px; color: #fff; background: linear-gradient(180deg, #c62828, #8e0000); border: 2px solid #ffd54f; }
.ps-pill.green { background: linear-gradient(180deg, #2e7d32, #1b5e20); }
.ps-pill.blue { background: linear-gradient(180deg, #1565c0, #0d3c7a); }
.ps-row { display: flex; align-items: center; gap: 10px; }
.ps-arrow { flex: 0 0 auto; width: 58px; height: 58px; border-radius: 50%; font-size: 26px; font-weight: 900; border: 3px solid #5d4037; background: #ffd54f; color: #4e342e; cursor: pointer; box-shadow: 0 3px 0 #5d4037; touch-action: manipulation; }
.ps-arrow:active { transform: translateY(2px); box-shadow: 0 1px 0 #5d4037; }
.ps-mid { flex: 1; display: flex; gap: 12px; align-items: center; min-width: 0; color: #fff; text-align: left; }
.ps-pic { flex: 0 0 auto; width: 74px; height: 74px; border-radius: 50%; border: 4px solid var(--ring, #fff); background: #fff center / cover no-repeat; position: relative; box-shadow: 0 3px 0 rgba(0,0,0,0.3); }
.ps-pic span { position: absolute; right: -8px; bottom: -6px; font-size: 26px; filter: drop-shadow(0 2px 1px rgba(0,0,0,0.5)); }
.ps-pic.def { background: linear-gradient(135deg, #81c784, #2e7d32); display: grid; place-items: center; font-size: 34px; }
.ps-info { min-width: 0; flex: 1; }
.ps-name { font-size: 20px; font-weight: 900; color: #ffd54f; }
.ps-tag { display: inline-block; font-size: 11px; font-weight: 800; padding: 1px 7px; margin-left: 6px; border-radius: 999px; background: #fff; color: #b71c1c; vertical-align: middle; }
.ps-tag.lock { background: #37474f; color: #fff; }
.ps-tag.own { background: #b9f6ca; color: #1b5e20; }
.ps-text { font-size: 12.5px; opacity: 0.92; margin: 2px 0 6px; }
.ps-act button { font-weight: 900; border-radius: 999px; padding: 7px 18px; border: 2px solid #5d4037; background: #ffd54f; color: #4e342e; cursor: pointer; font-size: 15px; }
.ps-act button.equip { background: #69f0ae; border-color: #1b5e20; color: #0d3c1a; }
.ps-act button.grey { background: #cfd8dc; color: #546e7a; border-color: #90a4ae; cursor: default; }
.ps-act button.done { background: #fff; border-color: #2e7d32; color: #2e7d32; cursor: default; }
.ps-hint { font-size: 11.5px; color: #ffe0b2; margin-top: 4px; }
.ps-dots { display: flex; gap: 5px; justify-content: center; margin-top: 7px; }
.ps-dots i { width: 9px; height: 9px; border-radius: 50%; background: rgba(255,255,255,0.3); }
.ps-dots i.on { background: #ffd54f; }
.ps-dots i.eq { box-shadow: 0 0 0 2px #69f0ae; }
.ps-keys { font-size: 11px; opacity: 0.7; text-align: center; margin-top: 4px; color: #fff; }
body.mobile .ps-keys { display: none; }
body:has(#panel[data-kind="plotSkins"]:not([hidden])) #hud-prompt { visibility: hidden; }
@media (max-width: 560px) { .ps-arrow { width: 46px; height: 46px; font-size: 20px; } .ps-pic { width: 56px; height: 56px; } .ps-name { font-size: 16px; } .ps-text { display: none; } }
`;
const balance = (cur) => (cur === 'canes' ? state.candyCanes || 0 : cur === 'petals' ? state.snowyPetals || 0 : state.money || 0);
const priceText = (s) => (s.currency === 'money' ? `💰 $${fmt(s.cost)}` : `${PLOT_SKIN_CURRENCY[s.currency].emoji} ${fmt(s.cost)}`);

let ctxRef = { upgradeName: () => 'Grass Field', onChange() {} };
let msg = '';
function chooserHtml() {
  const list = catalog();
  const id = previewId;
  const on = equippedPlotSkin();
  const info = plotSkinInfo(id);
  let pic;
  let name;
  let text;
  let tags = '';
  let btn;
  let hint = '';
  if (!id) {
    pic = '<div class="ps-pic def" style="--ring:#a1887f">🌿</div>';
    name = 'Upgrade look';
    text = `Your normal Safety Zoo look: <b>${ctxRef.upgradeName()}</b> (it changes when you upgrade).`;
  } else if (id === 'aurora') {
    pic = '<div class="ps-pic" style="--ring:#4fdcff;background-image:radial-gradient(circle at 50% 30%, rgba(105,255,190,0.9), transparent 45%),radial-gradient(circle at 30% 60%, rgba(180,120,255,0.8), transparent 40%),linear-gradient(160deg,#d8f4ff,#7cc8ee)"><span>🌌</span></div>';
    name = info.name;
    text = info.text;
    tags += '<span class="ps-tag" style="background:#b3e5fc;color:#01579b">❄️ Seasonal Shop</span>';
  } else {
    pic = `<div class="ps-pic" style="--ring:${SKINS[id].ring};background-image:url(${floorPreview(id)})"><span>${info.emoji}</span></div>`;
    name = info.name;
    text = info.text;
    if (info.winter) tags += '<span class="ps-tag">🎄 Winter skin</span>';
    if (rewardOf(id)) tags += '<span class="ps-tag" style="background:#ffe082;color:#5d4037">📖 Index reward</span>';
  }
  const have = ownedOrFree(id);
  if (id && !have) tags += '<span class="ps-tag lock">🔒 Locked</span>';
  else if (id) tags += '<span class="ps-tag own">✔ Yours</span>';
  if (on === id) btn = '<button class="done" disabled>✔ Equipped</button>';
  else if (have) btn = '<button class="equip" data-ps="equip">Equip <kbd>Enter</kbd></button>';
  else if (id === 'aurora') {
    btn = `<button class="grey" disabled>🔒 ❄️ Seasonal Shop: 🌸 ${fmt(auroraShop()?.cost || 0)}</button>`;
    hint = '<div class="ps-hint">Buy it in the ❄️ Seasonal Shop (Season Pass button) with 🌸 Snowy Petals - then equip it right here!</div>';
  } else if (rewardOf(id)) {
    const [got, total] = rewardProgress(rewardOf(id));
    btn = `<button class="grey" disabled>🔒 ${rewardHint(rewardOf(id))}</button>`;
    hint = `<div class="ps-hint">📖 ${got}/${total} found - rescue / hatch the rest to unlock it for FREE!</div>`;
  } else if (balance(info.currency) >= info.cost) btn = `<button data-ps="buy">🔓 Unlock for ${priceText(info)}</button>`;
  else {
    btn = `<button class="grey" disabled>🔒 ${priceText(info)}</button>`;
    hint = `<div class="ps-hint">Need ${info.currency === 'money' ? '$' : ''}${fmt(info.cost - balance(info.currency))} more. ${PLOT_SKIN_CURRENCY[info.currency].where}</div>`;
  }
  const dots = list.map((x) => `<i class="${x === id ? 'on' : ''}${x === on ? ' eq' : ''}"></i>`).join('');
  return `<div class="ps-bal"><span class="ps-pill">🍭 ${fmt(state.candyCanes || 0)}</span><span class="ps-pill green">🌸 ${fmt(state.snowyPetals || 0)}</span><span class="ps-pill blue">💰 $${fmt(state.money || 0)}</span></div>
    <div class="ps-row"><button class="ps-arrow" data-ps="prev" title="Previous">◀</button>
    <div class="ps-mid">${pic}<div class="ps-info"><div class="ps-name">${name}${tags}</div><div class="ps-text">${text}</div>
    <div class="ps-act">${btn}</div>${hint}${msg ? `<div class="ps-hint" style="color:#b9f6ca">${msg}</div>` : ''}</div></div>
    <button class="ps-arrow" data-ps="next" title="Next">▶</button></div>
    <div class="ps-dots">${dots}</div><div class="ps-keys">◀ ▶ / A D: look at skins · Enter: equip · E: close · Skins only change the look - pet slots &amp; money stay the same!</div>`;
}
function rerender() {
  const body = document.getElementById('panel-body');
  if (!body || panelKind() !== 'plotSkins') return;
  body.innerHTML = chooserHtml();
}
function setPreview(id) {
  previewId = id;
  ctxRef.onChange();
}
function step(d) {
  const list = catalog();
  const i = list.indexOf(previewId);
  msg = '';
  setPreview(list[(i + d + list.length) % list.length]);
  play('click');
  rerender();
}
function equip(id) {
  state.plotSkinEquipped = id;
  save();
  ctxRef.onChange();
  drawSign();
}
// ❄️ Seasonal Shop 買完 Aurora 即刻著（seasonPass.js）
export const equipPlotSkin = (id) => equip(id);
function buy(id) {
  const s = plotSkinInfo(id);
  if (!s || owned().includes(id) || !s.currency) return; // 📖 Index 獎勵唔賣
  let ok = false;
  if (s.currency === 'canes') ok = spendCanes(s.cost);
  else if (s.currency === 'petals' && (state.snowyPetals || 0) >= s.cost) {
    state.snowyPetals -= s.cost;
    ok = true;
  } else if (s.currency === 'money' && (state.money || 0) >= s.cost) {
    state.money -= s.cost;
    ok = true;
  }
  if (!ok) {
    play('wrong');
    popup(`${PLOT_SKIN_CURRENCY[s.currency].emoji} Not enough ${PLOT_SKIN_CURRENCY[s.currency].name} yet!`);
    rerender();
    return;
  }
  state.plotSkinsOwned = [...owned(), id];
  equip(id);
  play('magic');
  announce(`🎨 New Safety Zoo look: ${s.emoji} ${s.name.toUpperCase()}!`);
  msg = `${s.emoji} ${s.name} is yours - and it's on!`;
  rerender();
}
function act() {
  const id = previewId;
  if (equippedPlotSkin() === id) return;
  if (ownedOrFree(id)) {
    equip(id);
    play('upgrade');
    msg = id ? `${plotSkinInfo(id).emoji} ${plotSkinInfo(id).name} is on!` : '🌿 Back to your upgrade look!';
    rerender();
  } else buy(id);
}
function startChooser() {
  plotSkinView.active = true;
  previewId = equippedPlotSkin();
  msg = '';
  camT = 0;
  ctxRef.onChange();
}
function endChooser() {
  plotSkinView.active = false;
  previewId = null;
  ctxRef.onChange(); // 變返著緊嗰款
}
// 正面鏡頭：喺閘口北面高處望住 Safety Zoo，慢慢左右擺
let camT = 0;
const FOCUS = new THREE.Vector3(PLOT.cx, 0.6, PLOT.cz - 0.5);
// 每格（hub.js updateHub 叫）：面板閂咗就收工；鏡頭位
// 📖 新完成咗 Index → 話俾玩家知有新 Plot Skin（每款一次；state.plotSkinRewardsSeen）
let rewardTimer = 2;
function checkRewards(dt) {
  rewardTimer -= dt;
  if (rewardTimer > 0) return;
  rewardTimer = 3;
  const seen = Array.isArray(state.plotSkinRewardsSeen) ? state.plotSkinRewardsSeen : [];
  const fresh = PLOT_SKIN_REWARDS.filter((r) => !seen.includes(r.id) && rewardUnlocked(r));
  if (!fresh.length) return;
  state.plotSkinRewardsSeen = [...seen, ...fresh.map((r) => r.id)];
  save();
  announce(fresh.length === 1 ? `🎨 Index reward! New Plot Skin: ${fresh[0].emoji} ${fresh[0].name.toUpperCase()}` : `🎨 Index rewards! ${fresh.length} new Plot Skins: ${fresh.map((r) => r.emoji).join(' ')}`);
  setTimeout(() => popup('🎨 Equip it at the PLOT SKINS sign in your Safety Zoo!'), 2500);
  play('magic');
  drawSign();
}
export function tickPlotSkins(dt) {
  if (dt > 0 && dt < 1) checkRewards(dt);
  if (!plotSkinView.active) return;
  if (panelKind() !== 'plotSkins') {
    endChooser();
    return;
  }
  camT += dt;
  const cam = plotSkinView.camera;
  const intro = Math.min(1, camT / 0.9);
  const ease = 1 - (1 - intro) ** 3;
  const sway = Math.sin(camT * 0.35) * 0.16;
  const portrait = innerWidth / innerHeight < 1;
  const dist = (portrait ? 26 : 21) - ease * 3;
  const h = (portrait ? 18 : 15) - ease * 2.5;
  const a = -PI / 2 + sway; // 北面
  cam.position.set(FOCUS.x + Math.cos(a) * dist, h, FOCUS.z + Math.sin(a) * dist);
  cam.lookAt(FOCUS);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = portrait ? 70 : 50; // 手機直向：闊啲
  // 底部有揀皮膚條：成個畫面向上移，Safety Zoo 喺上半部
  cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

let inited = false;
let openedAt = 0; // 啱啱用 E 開面板嗰一下唔好即刻又收埋
// hub.js createHub 叫一次：upgradeName() = 而家升級嗰款名；onChange() = 重新套用地塊皮膚
export function initPlotSkins(ctx) {
  ctxRef = ctx;
  // 舊存檔：Seasonal Shop 以前自己有「Turn on」掣 → 搬過嚟 chooser（著咗 Aurora 但未著其他皮膚 → 著 Aurora）
  if (state.auroraPlotOn) {
    if (state.auroraPlot && !state.plotSkinEquipped) state.plotSkinEquipped = 'aurora';
    state.auroraPlotOn = false;
  }
  if (import.meta.env.DEV) window.__plotSkins = { equip: (id) => ((state.plotSkinsOwned = [...new Set([...owned(), ...(id ? [id] : [])])]), equip(id)), ids: Object.keys(SKINS), view: plotSkinView, preview: setPreview, rewardNames: (id) => rewardList(rewardOf(id)).map((a) => a.name) }; // 🧪 測試
  extraPanels.plotSkins = ['🎨 Plot Skins', () => {
    if (!plotSkinView.active) {
      openedAt = performance.now();
      startChooser();
    }
    return chooserHtml();
  }, 'E'];
  if (inited) return;
  inited = true;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  document.getElementById('panel-body')?.addEventListener('click', (e) => {
    if (panelKind() !== 'plotSkins') return;
    const b = e.target.closest('[data-ps]');
    if (!b) return;
    const k = b.dataset.ps;
    if (k === 'prev') step(-1);
    else if (k === 'next') step(1);
    else act();
  });
  window.addEventListener('keydown', (e) => {
    if (panelKind() !== 'plotSkins') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') step(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') step(1);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) act();
    else if (e.code === 'KeyE' && !e.repeat && performance.now() - openedAt > 250) {
      // 收埋，同埋唔好俾 main.js 再處理呢一下 E（唔係佢會即刻再開返個牌）；呢個 listener 喺 createHub 加，早過 main.js 嗰個
      e.stopImmediatePropagation();
      document.getElementById('panel-close')?.click();
    }
  });
}
