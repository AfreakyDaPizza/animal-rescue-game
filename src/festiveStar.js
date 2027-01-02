// 🌟 FESTIVE STAR MONARCH 活動（小朋友 Issue #41，12-25 更新）—— 將所有嘢駁埋：
//   🕐 每個鐘 :35 開 10 分鐘（真實時鐘；FESTIVE_MINUTE／FESTIVE_MINUTES 喺 data/festiveStar.js）；12-25 先自動開，控制面板可以提早開（state.festiveStarEarly）
//   🌌 成個天變節日星空 + 👑 Festive Star Monarch 喺北邊天上（festiveStarSky.js）
//   💫 星由天跌落野生動物 → 💫 STARSTRUCK（x0.8）；活動開始 ⭐ Star Remover 自動入 🎒 + 快捷欄，完咗收返
//      拎住 Star Remover 喺 STARSTRUCK 動物隔籬 click → 拔星小遊戲（金色區撳中 3 次 = 成功：+✨ Star Ore、星拔走；
//      撳錯 2 次 = 星陷咗入去：STARSTRUCK 永遠留低，救返嚟做寵物都係 x0.8）
//   ✨ Star Ore（state.starOre）：活動期間由天跌落你身邊（行過去執）+ 拔星成功
//   ⭐ Star Forge 攤位（Hub）：🎁 Festive Chest、🗿 Star Monarch Golem、🪢 Star Lasso、🏮 Starlight Lantern、🌟 Star Monarch Ranger、👑 Festive Star Boss Skin
// 數值／價錢：src/data/festiveStar.js（小朋友改得）
//
// 用法（main.js）：
//   const festive = createFestiveStar({ scene, camera, play, popup, announce, isWalkable, groundAt, rescue, renderHotbar, togglePanel, equipRanger, refreshBosses })
//   festive.update(dt, time, pos, { feetY, inside, paused })；festive.applySky(sky.uniforms)
//   festive.interaction(pos)（E：攤位）；festive.gearInteraction(pos, gear)（⭐🪢 拎喺手）；festive.isGear(gear)
// 測試（DEV）：game.festiveStar.start() / .stop() / .hit(3) / .ore(200) / .remover() / .open() / .all() / .status()

import * as THREE from 'three';
import { state, save } from './state.js';
import { extraPanels, panelKind, renderHotbar as hudRenderHotbar, hotbarItems, hotbarToolCount, assignHotbar } from './hud.js';
import { addSounds } from './sound.js';
import { adminExtras } from './adminPanel.js';
import { festiveMult } from './aaBoost.js';
import { addGear, gearCount, takeGear, hitKey, hitVerb } from './data/gears.js';
import { addMutation, hasMutation, mutationList, joinMutations, itemMoney, formatKg } from './data/animals.js';
import { rarityInfo } from './data/balance.js';
import { petBiomeOf } from './data/biomeList.js';
import { addFireAura, removeFireAura } from './fireAura.js';
import { golemSave, addGolem, equipGolem, golemPic } from './runeGolems.js';
import { RANGER_SKINS } from './skins.js';
import { rangerSkinPic } from './skinPics.js';
import { gearIcon } from './gearArt.js';
import { short } from './format.js';
import { addCollider } from './world.js';
import { HUB } from './hubShape.js';
import { createFestiveSky } from './festiveStarSky.js';
import { starShapeGeo, starryClothTexture } from './festiveStarCosmetics.js';
import { WINTER_EVENT_ON } from './data/winter.js'; // 🎄 Issue #41：聖誕季過咗就冇 Festive Star
import { makeSign, THEMES } from './signs.js';
import {
  FESTIVE_OPEN_DATE, FESTIVE_MINUTE, FESTIVE_MINUTES, STAR_HIT_EVERY, STAR_HIT_AT_START, STAR_HIT_NEAR, ORE_DROP_EVERY, ORE_MAX_ON_GROUND,
  ORE_PICK_RADIUS, ORE_PER_PICKUP, REMOVER_PULLS, REMOVER_MISSES, REMOVER_ZONE, REMOVER_SPEED, REMOVER_ORE, STAR_FORGE_RECIPES, starRecipe,
  FESTIVE_GOLEMS, STAR_LASSO_RANGE, STAR_LASSO_COOLDOWN, STAR_LANTERN_LUCK, STAR_LANTERN_MAGNET, FESTIVE_PETS,
} from './data/festiveStar.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const TAU = PI * 2;

// 📍 ⭐ Star Forge 攤位位置：Hub 擴建（另一個 agent）會喺某個 data 檔 export FESTIVE_STAR_SPOT = { x, z, rotY? }；有就用佢
// 冇就用 STAR_FORGE_FALLBACK（臨時位：Hub 西邊空地；要搬淨係改呢一行）
export const STAR_FORGE_FALLBACK = { x: -28, z: 12, rotY: -PI / 2 }; // Hub 西邊空地（圖書館南面），面向 Hub 中間
const SPOT_MODULES = import.meta.glob(['./data/*.js', '!./data/festiveStar.js'], { eager: true }); // 成個 module（冇嗰個 export 都唔會 build 失敗）
export const STAR_FORGE_SPOT = Object.values(SPOT_MODULES).map((m) => m && m['FESTIVE_STAR_SPOT']).find((v) => v && typeof v.x === 'number' && typeof v.z === 'number') || STAR_FORGE_FALLBACK;

// ---------- 時間表 ----------
// 🎄 Issue #41（2027-01-02）：聖誕季過咗（WINTER_EVENT_ON = false）就唔再開（Star Forge 都收埋）；明年 12 月再返嚟
export const isFestiveOpen = (d = new Date()) => WINTER_EVENT_ON && (!!state.festiveStarEarly || d.toLocaleDateString('en-CA') >= FESTIVE_OPEN_DATE);
let forced = null; // { start, end }（控制面板：即刻開）
let stopped = null; // 控制面板「⏹️ Stop」：呢一個時段唔再開（key）
export function festiveStatus(now = Date.now()) {
  if (forced && now < forced.end) return { active: true, left: (forced.end - now) / 1000, key: `f${forced.start}`, nextAt: forced.end, open: true };
  const d = new Date(now);
  const open = isFestiveOpen(d);
  const min = d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000;
  const key = `${d.toDateString()}-${d.getHours()}`;
  const active = open && min >= FESTIVE_MINUTE && min < FESTIVE_MINUTE + FESTIVE_MINUTES && stopped !== key;
  const start = new Date(d);
  start.setMinutes(FESTIVE_MINUTE, 0, 0);
  if (min >= FESTIVE_MINUTE) start.setHours(start.getHours() + 1);
  if (!open) {
    // 未到 12-25：下一個 = 12-25 嗰日第一個 :35
    const [y, m, dd] = FESTIVE_OPEN_DATE.split('-').map(Number);
    start.setTime(new Date(y, m - 1, dd, 0, FESTIVE_MINUTE, 0, 0).getTime());
  }
  const left = active ? (FESTIVE_MINUTE + FESTIVE_MINUTES - min) * 60 : 0;
  return { active, left, key, nextAt: start.getTime(), open };
}
export const starOre = () => Math.max(0, Math.floor(Number(state.starOre) || 0));
function fs() {
  if (!state.festiveStar || typeof state.festiveStar !== 'object') state.festiveStar = {};
  const f = state.festiveStar;
  f.crafted ??= [];
  f.extracted ??= 0;
  f.failed ??= 0;
  f.hits ??= 0;
  f.oreTotal ??= 0;
  return f;
}
const fmtLeft = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const timeText = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// ---------- 聲 ----------
addSounds({
  festiveStart: (t, { tone, arp }) => {
    arp(t, [523, 659, 784, 1047], 0.11, { type: 'triangle', vol: 0.2 });
    arp(t + 0.5, [587, 740, 880, 1175, 1568], 0.09, { type: 'sine', vol: 0.18 });
    tone(262, t, 1.4, { type: 'sine', vol: 0.16 });
    tone(392, t + 0.5, 1.2, { type: 'sine', vol: 0.12 });
  },
  starHit: (t, { tone, noise }) => { tone(1568, t, 0.25, { type: 'sine', vol: 0.12, slide: 0.4 }); noise(t + 0.05, 0.25, { vol: 0.14, freq: 1200 }); tone(440, t + 0.1, 0.35, { type: 'triangle', vol: 0.1, slide: 0.6 }); },
  starOre: (t, { arp }) => arp(t, [1175, 1568, 2093], 0.05, { type: 'sine', vol: 0.15 }),
  removerPull: (t, { tone }) => { tone(660, t, 0.12, { type: 'triangle', vol: 0.2, slide: 1.5 }); tone(990, t + 0.06, 0.18, { type: 'sine', vol: 0.15 }); },
  removerMiss: (t, { tone, noise }) => { tone(220, t, 0.25, { type: 'square', vol: 0.07, slide: 0.6 }); noise(t, 0.12, { vol: 0.1, freq: 400 }); },
  removerWin: (t, { arp }) => arp(t, [784, 988, 1175, 1568, 2093], 0.07, { type: 'triangle', vol: 0.18 }),
  removerFail: (t, { tone }) => { tone(392, t, 0.3, { type: 'sine', vol: 0.15, slide: 0.7 }); tone(311, t + 0.25, 0.5, { type: 'sine', vol: 0.13, slide: 0.7 }); },
  starLasso: (t, { tone, noise }) => { noise(t, 0.2, { vol: 0.12, freq: 2500, type: 'highpass' }); tone(880, t, 0.4, { type: 'sine', vol: 0.12, slide: 0.5 }); },
});

// ---------- CSS ----------
const CSS = `
#festive-bar { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 60px); transform: translateX(-50%); z-index: 6; pointer-events: none;
  display: flex; align-items: center; gap: 8px; padding: 4px 14px; border-radius: 999px; font: 800 15px/1.25 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff8e1;
  background: linear-gradient(90deg, rgba(13,18,60,.92), rgba(60,24,90,.88)); border: 2px solid #ffd54f; box-shadow: 0 0 16px rgba(255,213,79,.55); text-shadow: 0 1px 2px #000; white-space: nowrap; }
#festive-bar[hidden] { display: none !important; }
#festive-bar .fb-t { color: #ffd54f; font-variant-numeric: tabular-nums; }
body.mobile #festive-bar { font-size: 11px; padding: 2px 9px; top: calc(env(safe-area-inset-top, 0px) + 46px); gap: 5px; }
body.rune-sky-on #festive-bar { top: calc(env(safe-area-inset-top, 0px) + 92px); }
body.in-movie #festive-bar, body.fishing #festive-bar, body.in-rodeo #festive-bar { visibility: hidden; }
#fs-remover { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 45%, rgba(20,24,80,.55), rgba(0,0,0,.6)); font-family: Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff8e1; touch-action: none; user-select: none; }
#fs-remover[hidden] { display: none !important; }
#fs-remover .fr-card { width: min(520px, calc(100vw - 32px)); padding: 16px 18px 18px; border-radius: 20px; text-align: center;
  background: linear-gradient(170deg, #1a2160, #0b0f33); border: 3px solid #ffd54f; box-shadow: 0 0 40px rgba(255,213,79,.45), 0 20px 50px rgba(0,0,0,.6); }
#fs-remover h3 { margin: 0 0 4px; font-size: 22px; color: #ffd54f; text-shadow: 0 0 10px rgba(255,213,79,.7); }
#fs-remover p { margin: 0 0 10px; font-size: 14px; color: #d6dcff; }
#fs-remover .fr-star { font-size: 48px; height: 66px; display: flex; align-items: flex-end; justify-content: center; transition: transform .25s; filter: drop-shadow(0 0 10px #ffd54f); }
#fs-remover .fr-bar { position: relative; height: 34px; border-radius: 999px; background: rgba(0,0,0,.45); border: 2px solid rgba(255,255,255,.25); overflow: hidden; margin: 8px 0 12px; }
#fs-remover .fr-zone { position: absolute; top: 0; bottom: 0; background: linear-gradient(90deg, rgba(255,213,79,.35), rgba(255,236,170,.9), rgba(255,213,79,.35)); box-shadow: 0 0 14px #ffd54f; border-radius: 6px; }
#fs-remover .fr-mark { position: absolute; top: -4px; bottom: -4px; width: 8px; margin-left: -4px; background: #fff; border-radius: 4px; box-shadow: 0 0 10px #fff, 0 0 20px #ffd54f; }
#fs-remover .fr-dots { display: flex; gap: 14px; justify-content: center; font-size: 15px; font-weight: 800; margin-bottom: 10px; }
#fs-remover .fr-dots span b { color: #ffd54f; }
#fs-remover .fr-dots span.bad b { color: #ff8a80; }
#fs-remover button { font: inherit; font-weight: 900; font-size: 20px; border: 0; border-radius: 14px; padding: 12px 34px; color: #1a1200; background: linear-gradient(180deg, #ffe082, #ffb300); box-shadow: 0 4px 0 #a86a00; cursor: pointer; }
#fs-remover .fr-hint { margin-top: 8px; font-size: 12.5px; color: #aab3e6; }
#fs-remover .fr-msg { min-height: 22px; font-weight: 800; font-size: 16px; margin-bottom: 6px; }
#fs-remover.flash-good .fr-card { box-shadow: 0 0 60px #ffd54f, 0 20px 50px rgba(0,0,0,.6); }
#fs-remover.flash-bad .fr-card { border-color: #ff5252; box-shadow: 0 0 40px rgba(255,82,82,.6), 0 20px 50px rgba(0,0,0,.6); }
#panel[data-kind="starForge"] .card.wide { width: min(980px, calc(100vw - 24px)); max-height: calc(100dvh - 40px); color: #fff8e1;
  background: radial-gradient(120% 45% at 50% 0%, rgba(255,213,79,.28), rgba(255,213,79,0) 70%), linear-gradient(170deg, #1a2160 0%, #10143e 55%, #070a24 100%);
  border: 3px solid rgba(255,213,79,.6); box-shadow: 0 0 0 3px rgba(0,0,0,.35), 0 0 40px rgba(255,213,79,.35), 0 24px 60px rgba(0,0,0,.55); }
#panel[data-kind="starForge"] #panel-title { background: linear-gradient(180deg, #ffca28 0%, #b8860b 100%); color: #1a1200; border-bottom-color: #5a3d00; text-shadow: 0 1px 0 rgba(255,255,255,.4); }
.sf button { font: inherit; cursor: pointer; margin: 0; }
.sf-top { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; align-items: center; }
.sf-pill { display: inline-flex; align-items: center; gap: 5px; background: rgba(0,0,0,.35); border: 2px solid #ffd54f; border-radius: 999px; padding: 3px 11px; font-weight: 800; font-size: 15px; }
.sf-pill.on { background: linear-gradient(90deg, rgba(255,213,79,.45), rgba(255,82,82,.3)); }
.sf-say { background: rgba(0,0,0,.28); border-left: 5px solid #ffd54f; border-radius: 10px; padding: 7px 11px; margin-bottom: 9px; line-height: 1.35; }
.sf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(186px, 1fr)); gap: 9px; }
.sf-card { background: linear-gradient(160deg, rgba(255,255,255,.09), rgba(255,255,255,.03)); border: 2px solid rgba(255,213,79,.25); border-radius: 14px; padding: 8px; display: flex; flex-direction: column; gap: 5px; text-align: center; }
.sf-card.owned { border-color: #69f0ae; }
.sf-card.can { border-color: #ffd54f; box-shadow: 0 0 12px rgba(255,213,79,.35); }
.sf-card b { font-size: 15px; }
.sf-card p { margin: 0; font-size: 12.5px; color: #c9cff0; line-height: 1.3; flex: 1; }
.sf-ico { height: 84px; display: flex; align-items: center; justify-content: center; font-size: 46px; border-radius: 12px; background: radial-gradient(circle at 50% 40%, rgba(255,213,79,.25), rgba(0,0,0,.15)); }
.sf-ico img { max-height: 82px; max-width: 100%; }
.sf-ico .skin-pic { width: auto; height: 82px; margin: 0; border: 0; background: none; }
.sf-ico .golem-pic { height: 82px; width: 100%; }
.sf-card .sf-cost { font-weight: 900; color: #ffe082; }
.sf-card .sf-cost.short { color: #ff8a80; }
.sf-card button { width: 100%; border: 0; border-radius: 10px; padding: 7px; font-weight: 900; color: #1a1200; background: linear-gradient(180deg, #ffe082, #ffb300); box-shadow: 0 3px 0 #a86a00; }
.sf-card button.grey { background: rgba(255,255,255,.12); box-shadow: none; color: #b0bcd9; cursor: default; }
.sf-card button.ok { background: linear-gradient(180deg, #69f0ae, #00a152); box-shadow: 0 3px 0 #00692f; color: #fff; }
.sf h4 { margin: 12px 0 6px; color: #ffd54f; }
.sf-pets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.sf-pet { background: rgba(255,255,255,.05); border: 2px solid var(--rc); border-radius: 12px; padding: 6px; text-align: center; font-size: 13px; }
.sf-pet b { display: block; font-size: 14px; }
`;

// ---------- ✨ Star Ore pickups + 爆光 ----------
function orePickups(scene) {
  const g = new THREE.Group();
  g.name = 'festiveOre';
  scene.add(g);
  const mat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc93c, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.4 });
  const stars = new THREE.InstancedMesh(starShapeGeo(0.32, 0.14), mat, ORE_MAX_ON_GROUND);
  stars.count = 0;
  stars.frustumCulled = false;
  stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  g.add(stars);
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.28, 12, 8, 1, true);
  beamGeo.translate(0, 6, 0);
  const beams = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), ORE_MAX_ON_GROUND);
  beams.count = 0;
  beams.frustumCulled = false;
  g.add(beams);
  const N = 140;
  const pos = new Float32Array(N * 3);
  const colA = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const base = Array.from({ length: N }, () => new THREE.Color());
  let next = 0;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
  const dotC = document.createElement('canvas');
  dotC.width = dotC.height = 32;
  const dx = dotC.getContext('2d');
  const gr = dx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  dx.fillStyle = gr;
  dx.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.45, map: new THREE.CanvasTexture(dotC), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  g.add(pts);
  return {
    g, stars, beams,
    burst(x, y, z, color, n = 18, speed = 4) {
      for (let i = 0; i < n; i++) {
        const j = next;
        next = (next + 1) % N;
        pos.set([x, y, z], j * 3);
        const a = Math.random() * TAU;
        const u = 0.2 + Math.random() * 0.8;
        vel.set([Math.cos(a) * speed * u, (0.6 + Math.random()) * speed, Math.sin(a) * speed * u], j * 3);
        life[j] = 0.7 + Math.random() * 0.5;
        base[j].set(color);
      }
    },
    tickBursts(dt) {
      for (let j = 0; j < N; j++) {
        if (life[j] <= 0) {
          colA[j * 3] = colA[j * 3 + 1] = colA[j * 3 + 2] = 0;
          continue;
        }
        life[j] -= dt;
        vel[j * 3 + 1] -= 8 * dt;
        pos[j * 3] += vel[j * 3] * dt;
        pos[j * 3 + 1] += vel[j * 3 + 1] * dt;
        pos[j * 3 + 2] += vel[j * 3 + 2] * dt;
        const f = Math.max(0, life[j]) * 1.5;
        colA[j * 3] = base[j].r * f;
        colA[j * 3 + 1] = base[j].g * f;
        colA[j * 3 + 2] = base[j].b * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// ---------- ⭐ Star Forge 攤位（模型）----------
function buildStarForge() {
  const g = new THREE.Group();
  g.name = 'starForge';
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, metalness: 0.8, roughness: 0.3, emissive: 0x5a3d00, emissiveIntensity: 0.5 });
  const night = new THREE.MeshStandardMaterial({ map: starryClothTexture(), roughness: 0.6 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x2a3166, roughness: 0.8 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd54f, emissiveIntensity: 2.2, roughness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc62839, roughness: 0.5 });
  const box = (w, h, d, m, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  // 石台 + 星礦鐵砧
  box(5.4, 0.3, 3.4, stone, 0, 0.15, 0);
  box(1.4, 0.7, 0.9, stone, 0, 0.65, 0);
  box(2.0, 0.35, 1.0, night, 0, 1.15, 0);
  box(0.6, 0.25, 0.7, night, 1.2, 1.2, 0);
  const anvilStar = new THREE.Mesh(starShapeGeo(0.35, 0.12), glow);
  anvilStar.position.set(0, 1.62, 0);
  g.add(anvilStar);
  // 兩條金柱 + 頂嘅拱 + 大星
  for (const s of [-1, 1]) {
    box(0.35, 3.6, 0.35, gold, s * 2.4, 1.8, 1.2);
    box(0.5, 0.25, 0.5, gold, s * 2.4, 3.7, 1.2);
  }
  box(5.4, 0.4, 0.5, night, 0, 3.9, 1.2);
  box(5.6, 0.1, 0.55, gold, 0, 4.12, 1.2);
  box(5.6, 0.1, 0.55, gold, 0, 3.68, 1.2);
  const bigStar = new THREE.Mesh(starShapeGeo(0.9, 0.25), glow);
  bigStar.position.set(0, 5.0, 1.2);
  g.add(bigStar);
  // 紅絲帶垂落
  for (const s of [-1, 1]) box(0.18, 1.1, 0.05, red, s * 1.5, 3.2, 0.92);
  // 星礦熔爐（側邊）：細爐 + 發光
  box(1.0, 1.0, 1.0, stone, -1.9, 0.8, -0.6);
  const fire = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), glow);
  fire.position.set(-1.9, 1.45, -0.6);
  g.add(fire);
  // ✨ 幾粒星礦（地上）
  for (let i = 0; i < 4; i++) {
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glow);
    o.position.set(1.6 + (i % 2) * 0.4, 0.45, -0.8 + i * 0.25);
    g.add(o);
  }
  const sign = makeSign([{ text: '⭐ STAR FORGE', size: 0.4 }, { text: 'Craft with ✨ Star Ore', size: 0.24 }], 3.6, 1.0, THEMES.purple || THEMES.wood);
  sign.position.set(0, 2.85, 1.2);
  sign.rotation.y = PI;
  g.add(sign);
  g.userData.animate = (t) => {
    bigStar.rotation.y = t * 0.8;
    anvilStar.rotation.z = t * 1.5;
    glow.emissiveIntensity = 2 + Math.sin(t * 2.5) * 0.5;
    fire.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
  };
  return g;
}

export function createFestiveStar(ctx) {
  const { scene, camera, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  fs();
  const sky = createFestiveSky(scene, camera);
  const ore = orePickups(scene);
  let k = 0;
  let wasActive = false;
  let lastKey = null;
  let hitT = 0;
  let oreT = 0;
  const drops = []; // { x, z, y, gy, t, landed, spin }
  const lassoes = []; // { w, from, to, t }
  let lassoAt = -1e9;

  // ---------- ⭐ Star Forge 攤位 ----------
  const forge = buildStarForge();
  const SP = STAR_FORGE_SPOT;
  forge.position.set(SP.x, SP.y || 0, SP.z); // 🎄 Hub 擴建：FESTIVE_STAR_SPOT 有 y（大木板地高度）
  forge.rotation.y = SP.rotY || 0;
  scene.add(forge);
  forge.visible = WINTER_EVENT_ON; // 🎄 聖誕季過咗：Star Forge 收埋（攤位唔喺度）
  if (WINTER_EVENT_ON) addCollider(SP.x, SP.z, 1.6);
  const forgeFront = () => ({ x: SP.x - Math.sin(SP.rotY || 0) * 2.4, z: SP.z - Math.cos(SP.rotY || 0) * 2.4 });

  // ---------- ⭐ Star Remover 入／出 🎒 ----------
  function giveRemover() {
    if (gearCount('starRemover') > 0) return;
    addGear('starRemover');
    const key = 'gear:starRemover';
    if (!hotbarItems().some((e) => e?.key === key)) {
      let slot = hotbarItems().findIndex((e, i) => i >= hotbarToolCount() && !e);
      if (slot >= 0) assignHotbar(slot, key);
    }
    (ctx.renderHotbar || hudRenderHotbar)();
    save();
  }
  function takeRemover() {
    let n = 0;
    while (takeGear('starRemover')) n++;
    if (n) {
      (ctx.renderHotbar || hudRenderHotbar)();
      save();
    }
    return n;
  }

  // ---------- 💫 星撞野生動物 ----------
  const wildLabel = (w) => {
    let lab = null;
    w.group.traverse((o) => { if (!lab && o.isSprite && o.userData.setLines) lab = o; });
    return lab;
  };
  function relabel(w) {
    const lab = wildLabel(w);
    if (!lab) return;
    const info = rarityInfo(w.rarity);
    const sm = hasMutation(w, 'starstruck');
    lab.userData.setLines([
      { text: w.animal.name },
      { text: `${w.special ? '★ ' : ''}${w.rarity}${w.special ? ' ★' : ''}${sm ? ' · 💫 STARSTRUCK' : ''}`, color: sm ? '#d8c98f' : info.color },
      { text: `${formatKg(w.kg)} · $${short(itemMoney({ name: w.animal.name, kg: w.kg, biome: petBiomeOf(w.biome), rarity: w.rarity, mutation: w.mutation }))}/s`, color: '#76ff03' },
    ]);
  }
  function strike(w) {
    if (!ctx.rescue.wild.includes(w) || hasMutation(w, 'starstruck')) return;
    w.mutation = addMutation(w, 'starstruck');
    w.starPulls = 0;
    w.starMisses = 0;
    w.starLocked = false;
    addFireAura(w.model, 'starstruck');
    relabel(w);
    fs().hits++;
    const p = w.group.position;
    ore.burst(p.x, p.y + (w.hh || 1), p.z, 0xffe082, 26, 5);
    const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
    if (d < 45) {
      play('starHit');
      if (d < 25) popup(`💫 A falling star hit the ${w.animal.name}! Use your ⭐ Star Remover on it!`);
    }
  }
  const pending = new Set();
  function launchAt(w) {
    if (!w || pending.has(w)) return false;
    pending.add(w);
    const p = w.group.position;
    const to = new THREE.Vector3(p.x, p.y + (w.hh || 1) * 0.9, p.z);
    const from = new THREE.Vector3(p.x + (Math.random() - 0.5) * 40, p.y + 95, p.z - 70);
    sky.cast();
    sky.drop(from, to, () => {
      pending.delete(w);
      strike(w);
    });
    return true;
  }
  function pickTarget() {
    const pos = camera.position;
    const ok = ctx.rescue.wild.filter((w) => w.group.visible !== false && !hasMutation(w, 'starstruck') && !pending.has(w));
    if (!ok.length) return null;
    const near = ok.filter((w) => Math.hypot(w.group.position.x - pos.x, w.group.position.z - pos.z) < 140);
    const pool = near.length && Math.random() < STAR_HIT_NEAR ? near : ok;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function hitSome(n) {
    let c = 0;
    for (let i = 0; i < n; i++) if (launchAt(pickTarget())) c++;
    return c;
  }

  // ---------- ✨ Star Ore 跌落你身邊 ----------
  function spawnOre(near = camera.position, feetY = 0) {
    if (drops.length >= ORE_MAX_ON_GROUND) return null;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU;
      const r = 5 + Math.random() * 10;
      const x = near.x + Math.cos(a) * r;
      const z = near.z + Math.sin(a) * r;
      if (ctx.isWalkable && !ctx.isWalkable(x, z, 0.6, feetY)) continue;
      const gy = ctx.groundAt ? ctx.groundAt(x, z, feetY + 0.5) : feetY;
      if (Math.abs(gy - feetY) > 2) continue;
      if (drops.some((d) => Math.hypot(d.x - x, d.z - z) < 2.5)) continue;
      const d = { x, z, gy, y: gy + 40, t: 0, landed: false, spin: Math.random() * TAU, sx: x + (Math.random() - 0.5) * 14, sz: z - 10 };
      d.fx = d.sx;
      d.fz = d.sz;
      drops.push(d);
      return d;
    }
    return null;
  }
  function giveOre(n, why = '') {
    state.starOre = starOre() + n;
    fs().oreTotal += n;
    save();
    renderHud(true);
    rerender();
    return n;
  }

  // ---------- ⭐ STAR REMOVER 小遊戲 ----------
  let mg = null; // { w, pulls, misses, x, dir, speed, zone, done, raf }
  let overlay = null;
  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'fs-remover';
    overlay.hidden = true;
    overlay.innerHTML = `<div class="fr-card"><h3>⭐ PULL THE STAR OUT!</h3><p class="fr-name"></p><div class="fr-star">⭐</div>
      <div class="fr-msg"></div><div class="fr-bar"><div class="fr-zone"></div><div class="fr-mark"></div></div>
      <div class="fr-dots"><span>Pulls <b class="fr-p">0</b>/${REMOVER_PULLS}</span><span class="bad">Misses <b class="fr-m">0</b>/${REMOVER_MISSES}</span></div>
      <button class="fr-go">PULL!</button><div class="fr-hint"></div></div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.fr-go').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      pull();
    });
    // 小遊戲開住：E／空白鍵／Enter／click = 拉，Esc = 收埋（拉過嘅次數記住）；唔俾遊戲收到呢啲掣
    window.addEventListener('keydown', (e) => {
      if (!mg) return;
      if (['Space', 'KeyE', 'Enter', 'NumpadEnter'].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) pull();
      } else if (e.code === 'Escape') {
        e.stopImmediatePropagation();
        closeMg(true);
      } else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].includes(e.code)) e.stopImmediatePropagation();
    }, true);
    window.addEventListener('mousedown', (e) => {
      if (!mg || e.target.closest?.('.fr-go')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.button === 0) pull();
    }, true);
    return overlay;
  }
  const q = (s) => overlay.querySelector(s);
  function placeZone() {
    mg.zone = 0.12 + Math.random() * (0.76 - REMOVER_ZONE);
    const z = q('.fr-zone');
    z.style.left = `${mg.zone * 100}%`;
    z.style.width = `${REMOVER_ZONE * 100}%`;
  }
  function openMg(w) {
    ensureOverlay();
    mg = { w, x: 0, dir: 1, speed: REMOVER_SPEED * (1 + (w.starPulls || 0) * 0.3), zone: 0.5, done: false, lock: 0 };
    overlay.hidden = false;
    overlay.classList.remove('flash-good', 'flash-bad');
    q('.fr-name').textContent = `The ${w.animal.name} has a 💫 star stuck on it. Stop the marker inside the gold zone!`;
    q('.fr-hint').innerHTML = document.body.classList.contains('mobile') ? 'Tap PULL! when the marker is in the gold zone' : 'Press <b>E</b>, <b>Space</b> or <b>click</b> when the marker is in the gold zone · Esc = stop for now';
    q('.fr-msg').textContent = '';
    placeZone();
    refreshDots();
    play('click');
    let last = performance.now();
    const tick = (now) => {
      if (!mg) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!mg.done) {
        mg.x += mg.dir * mg.speed * dt;
        if (mg.x > 1) { mg.x = 1; mg.dir = -1; }
        if (mg.x < 0) { mg.x = 0; mg.dir = 1; }
        q('.fr-mark').style.left = `${mg.x * 100}%`;
      }
      mg.raf = requestAnimationFrame(tick);
    };
    mg.raf = requestAnimationFrame(tick);
  }
  function refreshDots() {
    q('.fr-p').textContent = mg.w.starPulls || 0;
    q('.fr-m').textContent = mg.w.starMisses || 0;
    q('.fr-star').style.transform = `translateY(${-(mg.w.starPulls || 0) * 10}px) scale(${1 + (mg.w.starPulls || 0) * 0.15})`;
  }
  function flash(cls) {
    overlay.classList.remove('flash-good', 'flash-bad');
    void overlay.offsetWidth;
    overlay.classList.add(cls);
  }
  function pull() {
    if (!mg || mg.done || performance.now() < mg.lock) return;
    mg.lock = performance.now() + 180;
    const w = mg.w;
    const inZone = mg.x >= mg.zone && mg.x <= mg.zone + REMOVER_ZONE;
    if (inZone) {
      w.starPulls = (w.starPulls || 0) + 1;
      play('removerPull');
      flash('flash-good');
      q('.fr-msg').textContent = ['✨ Nice pull!', '✨ It is wiggling loose!', '✨ Almost out!'][Math.min(2, w.starPulls - 1)];
      mg.speed *= 1.3;
      if (w.starPulls >= REMOVER_PULLS) return finish(true);
      placeZone();
    } else {
      w.starMisses = (w.starMisses || 0) + 1;
      play('removerMiss');
      flash('flash-bad');
      q('.fr-msg').textContent = w.starMisses >= REMOVER_MISSES ? '' : '💥 Missed! The star sank a little deeper...';
      if (w.starMisses >= REMOVER_MISSES) return finish(false);
    }
    refreshDots();
  }
  function finish(ok) {
    const w = mg.w;
    mg.done = true;
    refreshDots();
    if (ok) {
      const list = mutationList(w).filter((m) => m !== 'starstruck');
      w.mutation = joinMutations(list);
      removeFireAura(w.model, 'starstruck');
      relabel(w);
      fs().extracted++;
      giveOre(REMOVER_ORE);
      const p = w.group.position;
      ore.burst(p.x, p.y + (w.hh || 1), p.z, 0xfff3c4, 40, 6);
      play('removerWin');
      q('.fr-msg').textContent = `🌟 YOU DID IT! The star is out: +${REMOVER_ORE} ✨ Star Ore!`;
      q('.fr-star').textContent = '🌟';
      announce(`🌟 STAR PULLED OUT! The ${w.animal.name} is free and happy! +${REMOVER_ORE} ✨ Star Ore`);
    } else {
      w.starLocked = true;
      fs().failed++;
      save();
      play('removerFail');
      q('.fr-msg').textContent = '💫 Oh no... the star sank in. STARSTRUCK stays FOREVER (x0.8 money).';
      q('.fr-star').textContent = '💫';
      popup(`💫 The star sank into the ${w.animal.name}. It will always be STARSTRUCK (x0.8) - even after you rescue it.`);
    }
    setTimeout(() => closeMg(), ok ? 1500 : 2200);
  }
  function closeMg() {
    if (!mg) return;
    cancelAnimationFrame(mg.raf);
    mg = null;
    if (overlay) {
      overlay.hidden = true;
      q('.fr-star').textContent = '⭐';
    }
  }

  // ---------- 🪢 Star Lasso ----------
  function lassoTarget(pos) {
    let best = null;
    let bd = Infinity;
    for (const w of ctx.rescue.wild) {
      const d = Math.hypot(w.group.position.x - pos.x, w.group.position.z - pos.z);
      if (d > STAR_LASSO_RANGE || d < (w.reach || 3) || lassoes.some((l) => l.w === w)) continue;
      if (Math.abs(w.group.position.y - (pos.y - 1.6)) > 6) continue;
      if (d < bd) [best, bd] = [w, d];
    }
    return best;
  }
  function lasso(w, pos) {
    const from = w.group.position.clone();
    const dx = from.x - pos.x;
    const dz = from.z - pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const to = new THREE.Vector3(pos.x + (dx / d) * 2.4, from.y, pos.z + (dz / d) * 2.4);
    if (ctx.isWalkable && !ctx.isWalkable(to.x, to.z, 0.5, from.y)) to.set(pos.x + (dx / d) * 1.6, from.y, pos.z + (dz / d) * 1.6);
    lassoes.push({ w, from, to, t: 0 });
    lassoAt = performance.now() / 1000;
    play('starLasso');
  }
  const lassoLine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.6), toneMapped: false }));
  lassoLine.visible = false;
  lassoLine.frustumCulled = false;
  scene.add(lassoLine);

  // ---------- 面板（⭐ Star Forge）----------
  const owned = (r) => {
    if (r.kind === 'ranger') return (state.ownedRanger || []).includes(r.skin);
    if (r.kind === 'bossSkin') return !!state[r.key];
    if (r.kind === 'golem') return (golemSave().owned[r.golem] || 0) > 0;
    if (r.kind === 'gear' && r.once) return gearCount(r.gear) > 0;
    return false;
  };
  function give(r) {
    if (r.kind === 'ranger') {
      state.ownedRanger = [...new Set([...(state.ownedRanger || ['ranger']), r.skin])];
      state.rangerSkin = r.skin;
      const skin = RANGER_SKINS.find((x) => x.id === r.skin);
      if (skin) ctx.equipRanger?.(skin);
      return `${r.emoji} NEW SKIN: ${r.name}! You are wearing it now (change it at the 🛍️ Skin Shop)`;
    }
    if (r.kind === 'bossSkin') {
      state[r.key] = true;
      return `${r.emoji} ${r.name.toUpperCase()} unlocked! Walk up to a Boss and press E`;
    }
    if (r.kind === 'golem') {
      addGolem(r.golem);
      equipGolem(r.golem);
      return `🗿 The ${r.name} is following you! 🍀 +${FESTIVE_GOLEMS[0].pct}% luck`;
    }
    addGear(r.gear, 1);
    (ctx.renderHotbar || hudRenderHotbar)();
    return r.kind === 'chest' ? `+1 ${r.emoji} ${r.name} (in your 🎒 - put it in your hotbar and click to open!)` : `+1 ${r.emoji} ${r.name} (in your 🎒 Gears)`;
  }
  function craft(id) {
    const r = starRecipe(id);
    if (!r) return;
    if (r.once && owned(r)) return popup(`✔ You already have the ${r.name}`);
    if (starOre() < r.cost) {
      play('wrong');
      return popup(`✨ Not enough Star Ore! You need ${r.cost} (you have ${starOre()})`);
    }
    state.starOre = starOre() - r.cost;
    if (r.once) fs().crafted = [...new Set([...fs().crafted, r.id])];
    const msg = give(r);
    save();
    play('upgrade');
    announce(`⭐ THE STAR FORGE MADE: ${r.emoji} ${r.name}!`);
    setTimeout(() => popup(msg), 700);
    renderHud(true);
    rerender();
  }
  function icon(r) {
    if (r.kind === 'ranger') {
      const skin = RANGER_SKINS.find((x) => x.id === r.skin);
      return skin ? rangerSkinPic(skin) : r.emoji;
    }
    if (r.kind === 'golem') return golemPic(r.golem, { locked: !owned(r) });
    if (r.kind === 'gear' || r.kind === 'chest') return gearIcon(r.gear);
    return r.emoji;
  }
  function panelHtml() {
    const s = festiveStatus();
    const sky = s.active ? `<span class="sf-pill on">🌟 FESTIVE STARS NOW! <b>${fmtLeft(s.left)}</b></span>` : s.open ? `<span class="sf-pill">🌟 Next Festive Star sky: <b>${timeText(s.nextAt)}</b></span>` : `<span class="sf-pill">🌟 Festive Stars start on Christmas Day!</span>`;
    const cards = STAR_FORGE_RECIPES.map((r) => {
      const have = r.once && owned(r);
      const can = !have && starOre() >= r.cost;
      const btn = have ? '<button class="ok" disabled>✔ Owned</button>' : can ? `<button data-sf="craft" data-id="${r.id}">⭐ CRAFT</button>` : '<button class="grey" disabled>🔒 Need more ✨</button>';
      const extra = r.kind === 'golem' && have && !golemSave().equipped.includes(r.golem) ? `<button data-sf="equip" data-id="${r.golem}">🗿 Equip</button>` : '';
      return `<div class="sf-card ${have ? 'owned' : can ? 'can' : ''}"><div class="sf-ico">${icon(r)}</div><b>${r.emoji} ${r.name}</b><p>${r.desc}</p><div class="sf-cost ${starOre() >= r.cost || have ? '' : 'short'}">✨ ${r.cost} Star Ore</div>${btn}${extra}</div>`;
    }).join('');
    const pets = FESTIVE_PETS.map((p) => `<div class="sf-pet" style="--rc:${rarityInfo(p.rarity).color}"><b>${p.emoji} ${p.name}</b><span style="color:${rarityInfo(p.rarity).color}">${p.rarity}</span> · ${Math.round(p.chance * 10) / 10}%<br><small>$${short(p.money[0])}–$${short(p.money[1])}/s</small> ${(state.indexFound || []).includes(p.name) ? '✅' : '❔'}</div>`).join('');
    return `<div class="sf"><div class="sf-top"><span class="sf-pill">✨ Star Ore: <b>${starOre()}</b></span>${sky}</div>
      <div class="sf-say">👑 <b>The Festive Star Monarch</b> sends falling stars every hour at <b>:${String(FESTIVE_MINUTE).padStart(2, '0')}</b> for ${FESTIVE_MINUTES} minutes. Pick up the ✨ <b>Star Ore</b> that falls near you, and use the ⭐ <b>Star Remover</b> to pull stars out of 💫 STARSTRUCK animals (+${REMOVER_ORE} ✨). Then craft here!</div>
      <div class="sf-grid">${cards}</div>
      <h4>🎁 Festive Chest pets</h4><div class="sf-pets">${pets}</div></div>`;
  }
  extraPanels.starForge = ['⭐ STAR FORGE', panelHtml, 'E'];
  function rerender() {
    if ($('panel')?.dataset.kind !== 'starForge') return;
    const card = $('panel').querySelector('.card');
    const top = card?.scrollTop || 0;
    $('panel-body').innerHTML = panelHtml();
    if (card) card.scrollTop = top;
  }
  $('panel-body')?.addEventListener('click', (e) => {
    if ($('panel').dataset.kind !== 'starForge') return;
    const b = e.target.closest('button[data-sf]');
    if (!b) return;
    if (b.dataset.sf === 'craft') craft(b.dataset.id);
    if (b.dataset.sf === 'equip') {
      equipGolem(b.dataset.id);
      play('upgrade');
      popup('🗿 The Star Monarch Golem is following you!');
      rerender();
    }
  });
  const openPanel = () => {
    if (panelKind() === 'starForge') rerender();
    else ctx.togglePanel?.('starForge');
  };

  // ---------- HUD ----------
  let bar = null;
  function renderHud(force = false) {
    const s = festiveStatus();
    const show = s.active && $('panel')?.hidden !== false;
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'festive-bar';
      bar.hidden = true;
      document.body.appendChild(bar);
    }
    bar.hidden = !show;
    document.body.classList.toggle('festive-star-on', s.active);
    document.body.classList.toggle('rune-sky-on', !!$('rune-sky-bar') && !$('rune-sky-bar').hidden);
    if (!show) return;
    const html = `🌟 FESTIVE STARS <span class="fb-t">${fmtLeft(s.left)}</span> · ✨ ${starOre()} Star Ore`;
    if (force || bar.dataset.h !== html) {
      bar.dataset.h = html;
      bar.innerHTML = html;
    }
  }
  setInterval(() => {
    renderHud();
    if ($('panel')?.dataset.kind === 'starForge' && festiveStatus().active) {
      const pill = document.querySelector('.sf-pill.on b');
      if (pill) pill.textContent = fmtLeft(festiveStatus().left);
    }
  }, 300);

  // ---------- 開始／完 ----------
  function onStart() {
    hitT = 6;
    oreT = 1;
    giveRemover();
    sky.announce();
    play('festiveStart');
    announce('🌟 THE FESTIVE STAR MONARCH IS HERE! Falling stars are hitting wild animals - use your ⭐ Star Remover and grab the ✨ Star Ore!');
    setTimeout(() => popup('⭐ Your Star Remover is in your hotbar! Walk up to a 💫 STARSTRUCK animal and click to pull the star out.'), 2600);
    setTimeout(() => hitSome(STAR_HIT_AT_START), 3500);
  }
  function onEnd() {
    if (takeRemover()) popup(`🌟 The Festive Stars are fading... your ⭐ Star Remover went back to the Monarch. Next sky at :${String(FESTIVE_MINUTE).padStart(2, '0')}!`);
    closeMg();
    setTimeout(() => {
      if (!festiveStatus().active) drops.splice(0, drops.length);
    }, 60000);
  }

  // ---------- 🔐 控制面板 ----------
  const api = {
    sky,
    forge,
    get k() { return k; },
    get drops() { return drops; },
    status: () => festiveStatus(),
    start(minutes = FESTIVE_MINUTES) {
      const now = Date.now();
      forced = { start: now, end: now + minutes * 60000 };
      stopped = null;
    },
    stop() {
      forced = null;
      stopped = festiveStatus().key;
    },
    hit: (n = 3) => hitSome(n),
    ore: (n = 200) => giveOre(n),
    drop(n = 8) {
      for (let i = 0; i < n; i++) spawnOre(camera.position, ctx.getFeetY?.() ?? 0);
    },
    remover() {
      giveRemover();
      return gearCount('starRemover');
    },
    // 測試：最近嗰隻野生動物即刻 STARSTRUCK（唔使等星跌落嚟）
    strikeNearest() {
      const p = camera.position;
      let best = null;
      let bd = Infinity;
      for (const w of ctx.rescue.wild) {
        const d = Math.hypot(w.group.position.x - p.x, w.group.position.z - p.z);
        if (d < bd) [best, bd] = [w, d];
      }
      if (best) strike(best);
      return best;
    },
    // 測試小遊戲：openRemover(w)；pullAt(true/false) = 喺／唔喺金色區
    openRemover: (w) => openMg(w),
    pullAt(inside) {
      if (!mg) return null;
      mg.x = inside ? mg.zone + REMOVER_ZONE / 2 : mg.zone > 0.5 ? 0.02 : 0.98;
      mg.lock = 0;
      pull();
      return { pulls: mg?.w.starPulls, misses: mg?.w.starMisses };
    },
    get minigame() { return mg; },
    open: openPanel,
    craft,
    all() {
      giveOre(2000);
    },
  };
  adminExtras.festive = {
    status: () => ({ ...festiveStatus(), ore: starOre(), early: !!state.festiveStarEarly, stats: { ...fs() } }),
    admin(v) {
      if (v === 'start') api.start();
      if (v === 'stop') api.stop();
      if (v === 'early') {
        state.festiveStarEarly = !state.festiveStarEarly;
        save();
      }
      if (v === 'ore') api.ore(200);
      if (v === 'drop') api.drop(10);
      if (v === 'hit') api.hit(5);
      if (v === 'remover') api.remover();
      if (v === 'chest') {
        addGear('festiveChest', 5);
        (ctx.renderHotbar || hudRenderHotbar)();
        save();
      }
      if (v === 'gears') {
        for (const g of ['starLasso', 'starLantern']) if (!gearCount(g)) addGear(g);
        (ctx.renderHotbar || hudRenderHotbar)();
        save();
      }
      if (v === 'go') {
        const f = forgeFront();
        ctx.teleport?.(f.x, f.z);
      }
    },
  };

  // ---------- E 掣 ----------
  api.interaction = (pos) => {
    if (!WINTER_EVENT_ON) return null; // 🎄 聖誕季過咗：冇 Star Forge
    const f = forgeFront();
    if (Math.hypot(pos.x - SP.x, pos.z - SP.z) < 4.2 || Math.hypot(pos.x - f.x, pos.z - f.z) < 2.2) return { prompt: '<kbd>E</kbd> ⭐ STAR FORGE: craft with ✨ Star Ore', action: openPanel };
    return null;
  };
  const GEARS_HERE = ['starRemover', 'starLasso'];
  api.isGear = (gear) => GEARS_HERE.includes(gear);
  api.gearInteraction = (pos, gear) => {
    if (!ctx.rescue) return null;
    if (gear === 'starRemover') {
      let best = null;
      let bd = Infinity;
      for (const w of ctx.rescue.wild) {
        if (!hasMutation(w, 'starstruck')) continue;
        const d = Math.hypot(w.group.position.x - pos.x, w.group.position.z - pos.z);
        if (d < Math.max(4, (w.reach || 3) + 1) && d < bd) [best, bd] = [w, d];
      }
      if (best?.starLocked) return { prompt: `💫 The star is stuck in the ${best.animal.name} forever (x0.8). Find another STARSTRUCK animal!` };
      if (best) return { prompt: `<kbd>${hitKey()}</kbd> ⭐ Pull the star out of the ${best.animal.name}!`, action: () => openMg(best), hit: true };
      if (!festiveStatus().active) return null;
      return { prompt: `⭐ Find a 💫 STARSTRUCK animal (dim stars spinning over its head), then ${hitVerb()}!`, idle: true };
    }
    if (gear === 'starLasso') {
      const wait = Math.ceil(STAR_LASSO_COOLDOWN - (performance.now() / 1000 - lassoAt));
      const w = lassoTarget(pos);
      if (w && wait > 0) return { prompt: `🪢 Your Star Lasso is recharging... ${wait}s` };
      if (w) return { prompt: `<kbd>${hitKey()}</kbd> 🪢 Lasso the ${w.animal.name} (${Math.round(Math.hypot(w.group.position.x - pos.x, w.group.position.z - pos.z))} m away)!`, action: () => lasso(w, pos), hit: true };
      return { prompt: `🪢 No wild animal within ${STAR_LASSO_RANGE} m. Walk into a biome, then ${hitVerb()}!`, idle: true };
    }
    return null;
  };

  // ---------- 每格 ----------
  const m4 = new THREE.Matrix4();
  const qq = new THREE.Quaternion();
  const e3 = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  api.update = (dt, time, pos, { feetY = 0, inside = false, paused = false } = {}) => {
    const s = festiveStatus();
    const on = s.active;
    if (on && s.key !== lastKey) {
      lastKey = s.key;
      if (!wasActive) onStart();
    }
    if (!on && wasActive) onEnd();
    wasActive = on;
    // 活動時間以外仲有 Star Remover（例如閂咗網頁再開）：收返
    if (!on && gearCount('starRemover') > 0 && !mg) takeRemover();
    festiveMult.luck = gearCount('starLantern') > 0 ? STAR_LANTERN_LUCK : 1;
    const run = paused ? 0 : dt;
    k += ((on ? 1 : 0) - k) * Math.min(1, dt * 0.6);
    sky.update(run, time, k, { inside });
    forge.userData.animate(time);
    if (on && !paused) {
      hitT -= dt;
      if (hitT <= 0) {
        hitT = STAR_HIT_EVERY * (0.6 + Math.random() * 0.8);
        hitSome(1);
      }
      oreT -= dt;
      if (oreT <= 0 && !inside) {
        oreT = ORE_DROP_EVERY * (0.6 + Math.random() * 0.8);
        spawnOre(pos, feetY);
      }
    }
    // ✨ 地上嘅 Star Ore
    const magnet = gearCount('starLantern') > 0 ? STAR_LANTERN_MAGNET : 0;
    let n = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.t += run;
      if (!d.landed) {
        const u = Math.min(1, d.t / 1.4);
        const ee = u * u;
        d.fx = d.sx + (d.x - d.sx) * ee;
        d.fz = d.sz + (d.z - d.sz) * ee;
        d.y = d.gy + 40 * (1 - ee) + 0.6 * ee;
        if (u >= 1) {
          d.landed = true;
          d.fx = d.x;
          d.fz = d.z;
          ore.burst(d.x, d.gy + 0.6, d.z, 0xffe082, 14, 3.5);
          if (Math.hypot(pos.x - d.x, pos.z - d.z) < 30) play('runeLand');
        } else if (Math.random() < 0.6) ore.burst(d.fx, d.y, d.fz, 0xfff3c4, 1, 0.6);
      } else {
        d.y = d.gy + 0.7 + Math.sin(time * 2.2 + d.spin) * 0.12;
        const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
        if (magnet && dist < magnet && dist > 0.5 && !paused) { // 🏮 飛向你
          d.x += ((pos.x - d.x) / dist) * dt * 12;
          d.z += ((pos.z - d.z) / dist) * dt * 12;
          d.fx = d.x;
          d.fz = d.z;
        }
        if (!paused && !inside && dist < (magnet ? 1.3 : ORE_PICK_RADIUS) && Math.abs(feetY - d.gy) < 3) {
          const [lo, hi] = ORE_PER_PICKUP;
          const got = lo + Math.floor(Math.random() * (hi - lo + 1));
          giveOre(got);
          ore.burst(d.x, d.gy + 1, d.z, 0xffd54f, 22, 5);
          play('starOre');
          popup(`+${got} ✨ Star Ore (${starOre()})`);
          drops.splice(i, 1);
          continue;
        }
      }
      e3.set(0, d.landed ? time * 1.6 + d.spin : d.t * 6, d.landed ? 0 : d.t * 4);
      qq.setFromEuler(e3);
      m4.compose(v3.set(d.fx, d.y, d.fz), qq, s3.setScalar(d.landed ? 1 : 1.5));
      ore.stars.setMatrixAt(n, m4);
      if (d.landed) m4.compose(v3.set(d.x, d.gy, d.z), qq.identity(), s3.set(1, Math.min(1, d.t * 2), 1));
      else m4.makeScale(0, 0, 0);
      ore.beams.setMatrixAt(n, m4);
      n++;
    }
    ore.stars.count = ore.beams.count = n;
    ore.stars.instanceMatrix.needsUpdate = true;
    ore.beams.instanceMatrix.needsUpdate = true;
    ore.tickBursts(run);
    ore.g.visible = !inside;
    // 🪢 Star Lasso 拉緊
    lassoLine.visible = false;
    for (let i = lassoes.length - 1; i >= 0; i--) {
      const l = lassoes[i];
      l.t += dt;
      const u = Math.min(1, l.t / 0.7);
      const ee = 1 - (1 - u) * (1 - u);
      if (!ctx.rescue.wild.includes(l.w)) {
        lassoes.splice(i, 1);
        continue;
      }
      const p = l.w.group.position;
      p.x = l.from.x + (l.to.x - l.from.x) * ee;
      p.z = l.from.z + (l.to.z - l.from.z) * ee;
      p.y = l.from.y + Math.sin(u * PI) * 1.5;
      lassoLine.visible = true;
      v3.set(pos.x, pos.y - 0.4, pos.z);
      lassoLine.position.copy(v3);
      lassoLine.lookAt(p.x, p.y + (l.w.hh || 1) * 0.5, p.z);
      lassoLine.scale.set(1, 1, Math.max(0.1, v3.distanceTo(new THREE.Vector3(p.x, p.y + (l.w.hh || 1) * 0.5, p.z))));
      if (u >= 1) {
        p.y = l.from.y;
        l.w.home?.copy?.(l.to);
        l.w.target?.copy?.(l.to);
        l.w.wait = 4;
        lassoes.splice(i, 1);
        ore.burst(p.x, p.y + 1, p.z, 0xffe082, 20, 4);
        popup(`🪢 Got it! Press E to borrow the ${l.w.animal.name}!`);
      }
    }
  };
  api.applySky = (skyU) => sky.applySky(scene, skyU, k);
  return api;
}
