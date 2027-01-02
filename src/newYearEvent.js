// 📜🐉 RESOLUTION LIST EVENT + 🎆 NEW YEAR SKY（Issue #41 New Year 2027；數值全部喺 src/data/newYear.js）
//
// 小朋友：「a new resolution list event which every hour you'll have to go around riding a dragon and collecting resolution
//   lists there are 5 different kinds and the dragon wisher needs different ones everytime so you'll have to catch on faster
//   and you'll have a track to how many lists collected」
//
// - 1 月（NEW_YEAR_ON）：🧙 Wishing Master（紅金長袍老伯伯 + 龍仔，src/wishingMaster.js）企喺 🐉 Dragon Plaza 圓台（WISHER）。平時撳 E = 📜 Resolution Track 面板
// - 每個鐘 :10–:20（RES_START_MINUTE、RES_MINUTES）：📜 活動！喺 Wishing Master 隔籬撳 E → 騎上 🐲 紅金色細龍飛
//   （WASD 飛、滑鼠望邊就飛去邊、Space 升、C／Ctrl 降；手機：搖桿 + JUMP 升、望落地再推前 = 降）
//   Hub 上面 + 牆外飄住 5 種 📜 卷軸，飛過去就執到（入 🎒 袋）
//   Wisher 每次要唔同嘅組合（例如「3 🌱 + 2 📚」），限時；交齊 = 錢 + ✨ Wish Stars + ⭐ Season XP，下一個要多啲、時間少啲
//   （「catch on faster」）；超時 = 換過第二個（連勝歸零）
// - 📜 Resolution Track：成個 1 月執咗幾多張（state.nyRes.total），到咗 RES_TRACK 嘅數就喺 Wisher 度領獎
// - 🎆 New Year Sky：天上柔和煙花（唔閃、唔係頻閃），野生動物有機會係 🎆 2027／🎇 FIREWORKS／🐉 DRAGON（NY_SKY_CHANCE）；
//   活動期間自動開；Admin Abuse（act 'newYearSky'）同控制面板都開得
// - 📢 Admin Abuse：act 'resolutionFrenzy' = 即刻開活動 + 每張卷軸當 2 張（天上多啲卷軸）
//
// 存檔：state.nyRes = { total, claimed: [at…], delivered, best }；state.wishStars（Season 2 貨幣，newYearRewards.js）
// main.js：const ny = createNewYearEvent({...}); 每格 ny.update(dt, time)；ny.lockMove() = 騎緊龍（唔行 updatePlayer）；
//   ny.interaction(pos)；handlers: newYearSky / resolutionFrenzy
// 測試：game.newYear.start() / mount() / fill() / deliver() / collect(n) / claimAll() / sky(秒) / stop() / status()

import * as THREE from 'three';
import { state, save } from './state.js';
import {
  NEW_YEAR_ON, NEW_YEAR_FORCE_KEY, newYearForced, RES_START_MINUTE, RES_MINUTES, RES_KINDS, RES_LISTS_IN_SKY, RES_SKY_RADIUS, RES_SKY_HEIGHT,
  RES_PICK_RADIUS, RES_DELIVER_RADIUS, RES_TIME_START, RES_TIME_STEP, RES_TIME_MIN, RES_WANT_START, RES_WANT_MAX, RES_REWARD_SECONDS, RES_REWARD_STARS,
  DRAGON_FLY_SPEED, DRAGON_FLY_MAX_R, RES_TRACK, NY_SKY_CHANCE, HYDRA_DRAGON, NEW_YEAR_FIRST_DAY, NEW_YEAR_LAST_DAY,
  GOLD_EVENT_CHANCE, GOLD_WILD_CHANCE, GOLD_MONEY_BONUS,
} from './data/newYear.js';
import { buildList } from './newYearModels.js';
import { buildMountDragon, MOUNT_SEAT } from './dragonModels.js'; // 🐲 v2（2027-01-02 小朋友：「THE DRAGON EVENT LOOK UGLY」）
import { buildWishingMaster } from './wishingMaster.js'; // 🧙 Wishing Master（2027-01-02 小朋友：Wisher 係一個老伯伯）
import { giveNyReward, nyRewardText } from './newYearRewards.js';
import { extraPanels, panelKind, isPanelOpen } from './hud.js';
import { aaWeather } from './aaBoost.js';
import { adminExtras } from './adminPanel.js';
import { short as fmt } from './format.js';
import { groundAt } from './world.js';
import { touchInput } from './player.js';
import { HUB, NY_PLAZA_ON, DRAGON_PLAZA } from './hubShape.js';

const EYE = 1.6;
const MOUNT_SCALE = 1.3;
const SEAT = MOUNT_SEAT * MOUNT_SCALE; // 龍背（馬鞍面）離龍腳幾高（模型 scale 之後）
// 🐉 Issue #41（2027-01-02 小朋友：「THE DRAGON EVENT ... SHOULD BE WHERE THE CATCH AND TAME WAS」）：
// Wisher 搬去 🐉 Dragon New Year Plaza（1 月嘅 Catch & Tame 區，src/dragonPlaza.js）個圓台上面，面向西（Hub 中間）。
// （淨係 12 月 + 1 月同時開（控制面板試）先留喺舊位：Hub 南路）
// rotY：模型 -z 轉去邊（PI / 2 = 向西）；front(d) = 前面 d 米；deliver = 交卷軸嘅中心（個頭前面）
export const WISHER = NY_PLAZA_ON
  ? { x: DRAGON_PLAZA.cx, z: DRAGON_PLAZA.cz, y: DRAGON_PLAZA.daisY, talkR: 6.6, rotY: Math.PI / 2, scale: 1.5 }
  : { x: 0, z: 52, y: 0.05, talkR: 5.5, rotY: Math.PI, scale: 1.5 };
export const wisherFront = (d) => ({ x: WISHER.x - Math.sin(WISHER.rotY) * d, z: WISHER.z - Math.cos(WISHER.rotY) * d });
const WHERE = NY_PLAZA_ON ? '🐉 Dragon Plaza, east side of the Hub' : 'south road of the Hub';
const DELIVER = { ...wisherFront(1.2), y: WISHER.y + 2.6 * WISHER.scale }; // 佢個頭前面
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const kindIndex = Object.fromEntries(RES_KINDS.map((k, i) => [k.id, i]));
const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.floor(Math.max(0, s) % 60))}`;

// 記低邊個掣撳住（player.js 嗰個係 module 入面，唔 export）
const keys = new Set();
window.addEventListener('keydown', (e) => keys.add(e.code));
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

const CSS = `
#ny-res { position: fixed; left: 12px; top: 64px; z-index: 7; width: 272px; padding: 10px 12px; border-radius: 16px; pointer-events: none;
  font: 600 13px/1.35 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff8e1;
  background: linear-gradient(170deg, rgba(90,14,24,0.9), rgba(40,8,16,0.88)); border: 2px solid rgba(255,213,79,0.85);
  box-shadow: 0 6px 20px rgba(0,0,0,0.4), 0 0 18px rgba(255,193,7,0.25); backdrop-filter: blur(6px); }
#ny-res[hidden] { display: none; }
#ny-res .nr-head { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 14.5px; color: #ffd54f; letter-spacing: 0.5px; }
#ny-res .nr-head b { font-variant-numeric: tabular-nums; color: #fff; background: rgba(0,0,0,0.35); padding: 1px 8px; border-radius: 999px; }
#ny-res .nr-want { margin-top: 7px; padding: 6px 8px; border-radius: 12px; background: rgba(0,0,0,0.28); }
#ny-res .nr-want .t { display: flex; justify-content: space-between; font-size: 12px; color: #ffe0b2; }
#ny-res .nr-want .row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
#ny-res .chip { display: inline-flex; gap: 4px; align-items: center; padding: 2px 8px; border-radius: 999px; font-weight: 800; background: rgba(255,255,255,0.1); border: 2px solid var(--c); }
#ny-res .chip.ok { background: color-mix(in srgb, var(--c) 45%, transparent); }
#ny-res .bar { height: 7px; margin-top: 6px; border-radius: 4px; background: rgba(0,0,0,0.45); overflow: hidden; }
#ny-res .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff5252, #ffd54f, #69f0ae); transition: width 0.25s linear; }
#ny-res .bar.low i { background: #ff5252; }
#ny-res .nr-bag { margin-top: 6px; display: flex; gap: 5px; flex-wrap: wrap; font-size: 12.5px; }
#ny-res .nr-bag span { padding: 1px 6px; border-radius: 8px; background: rgba(255,255,255,0.08); border-bottom: 2px solid var(--c); }
#ny-res .nr-foot { margin-top: 6px; font-size: 11.5px; color: #ffcc80; }
#ny-res .nr-hint { margin-top: 5px; font-size: 12px; color: #fff59d; font-weight: 700; }
#ny-res.pulse { animation: nr-pulse 0.6s ease-out; }
@keyframes nr-pulse { 0% { transform: scale(1.06); box-shadow: 0 0 30px rgba(105,240,174,0.8); } 100% { transform: none; } }
#ny-dock { padding: 5px 12px; border-radius: 12px; font: 700 12px/1.3 Fredoka, system-ui, sans-serif; color: #fff8e1; text-align: right;
  background: linear-gradient(180deg, rgba(110,16,28,0.86), rgba(50,8,18,0.82)); border: 1.5px solid rgba(255,213,79,0.75); pointer-events: none; }
#ny-dock[hidden] { display: none; }
body.mobile #ny-res { width: 188px; font-size: 10.5px; top: calc(54px + env(safe-area-inset-top, 0px)); padding: 6px 8px; }
body.mobile #ny-res .nr-head { font-size: 11.5px; }
body.mobile #ny-dock { font-size: 10px; padding: 3px 8px; }
body.in-bunker #ny-res, body.in-movie #ny-res, body.in-rodeo #ny-res { display: none; }
body:has(#panel:not([hidden])) #ny-res { display: none; } /* 開住面板（遊戲暫停）收埋 */
/* 📜 Track 面板 */
.nrt-top { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; margin: 2px 0 10px; }
.nrt-big { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; text-align: center; line-height: 1; color: #3a0a00;
  background: radial-gradient(circle at 35% 30%, #fff8e1, #ffd54f 50%, #ff8f00); border: 3px solid #fff; box-shadow: 0 0 22px rgba(255,193,7,0.7); }
.nrt-big b { display: block; font-size: 26px; } .nrt-big small { font-size: 10px; font-weight: 800; }
.nrt-say { font-weight: 700; color: #5d2a00; } .nrt-say b { color: #b71c1c; }
.nrt-kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin: 6px 0 12px; }
.nrt-kind { padding: 7px 9px; border-radius: 12px; background: #fffaf0; border: 2px solid var(--c); font-size: 12px; color: #4e342e; }
.nrt-kind b { display: block; font-size: 14px; color: #3e2723; }
.nrt-tiers { display: grid; gap: 8px; }
.nrt-tier { display: grid; grid-template-columns: 74px 1fr auto; gap: 10px; align-items: center; padding: 8px 12px; border-radius: 14px; background: #fff8e1; border: 2px solid #ffe0b2; }
.nrt-tier .n { font-weight: 900; color: #b71c1c; text-align: center; }
.nrt-tier .n small { display: block; font-size: 10px; color: #8d6e63; }
.nrt-tier .r { font-weight: 700; color: #4e342e; font-size: 13px; }
.nrt-tier .pb { height: 8px; margin-top: 4px; border-radius: 4px; background: #ffe0b2; overflow: hidden; } .nrt-tier .pb i { display: block; height: 100%; background: linear-gradient(90deg, #ff7043, #ffd54f); }
.nrt-tier.ready { border-color: #ffb300; box-shadow: 0 0 14px rgba(255,179,0,0.55); }
.nrt-tier.done { opacity: 0.65; border-color: #a5d6a7; }
.nrt-tier button { font: inherit; font-weight: 900; padding: 6px 14px; border-radius: 999px; cursor: pointer; border: 2px solid #fff; color: #3a0a00; background: linear-gradient(180deg, #fff59d, #ffca28); box-shadow: 0 0 12px rgba(255,202,40,0.7); margin: 0; }
.nrt-tier .ok { font-weight: 900; color: #2e7d32; }
.nrt-pop { text-align: center; font-weight: 900; color: #b71c1c; min-height: 1.3em; margin: 8px 0; }
.nrt-how { font-size: 12.5px; color: #5d4037; background: #fff3e0; border-radius: 12px; padding: 8px 12px; margin-top: 10px; }
/* 🐉 Divine：快捷欄彩虹金框 */
#hotbar .slot.divine { border-color: transparent !important; background: linear-gradient(#1b0f22, #1b0f22) padding-box, linear-gradient(120deg, #ffe27a, #ff5fd2, #40c4ff, #69f0ae, #ffe27a) border-box !important; background-size: 100% 100%, 300% 300% !important; animation: ny-divine 3s linear infinite; }
@keyframes ny-divine { from { background-position: 0 0, 0% 50%; } to { background-position: 0 0, 300% 50%; } }
`;

// ---------- ✨ GOLD event：鏡頭附近慢慢飄落嘅金粉（一個 Points，唔閃）----------
function createGlitter(scene) {
  const N = 360;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N * 4).map(() => Math.random());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.2, 0.35), size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  let k = 0;
  return {
    update(dt, time, on, cam) {
      k += ((on ? 1 : 0) - k) * Math.min(1, dt * 0.7);
      pts.visible = k > 0.01;
      if (!pts.visible) return;
      mat.opacity = 0.85 * k;
      for (let i = 0; i < N; i++) {
        const u = (seed[i * 4 + 1] + time * (0.03 + seed[i * 4 + 2] * 0.04)) % 1;
        const a = seed[i * 4] * Math.PI * 2 + time * 0.05;
        const r = 3 + seed[i * 4 + 3] * 34;
        pos[i * 3] = cam.x + Math.cos(a) * r;
        pos[i * 3 + 1] = cam.y + 14 - u * 22;
        pos[i * 3 + 2] = cam.z + Math.sin(a) * r;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
const goldHash = (key) => {
  let h = 2166136261;
  for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (h % 10000) / 100; // 0–99.99
};
const GOLD_CSS = `
#ny-gold-veil { position: fixed; inset: 0; pointer-events: none; z-index: 3; opacity: 0; transition: opacity 1.5s;
  background: linear-gradient(180deg, rgba(255,200,0,0.26) 0%, rgba(255,214,0,0.08) 30%, rgba(255,214,0,0) 50%), radial-gradient(120% 90% at 50% 50%, rgba(255,214,0,0) 50%, rgba(255,196,0,0.22) 82%, rgba(255,150,0,0.4) 100%); mix-blend-mode: screen; }
body.ny-gold #ny-gold-veil { opacity: 1; }
body.in-bunker #ny-gold-veil, body.in-movie #ny-gold-veil { display: none; }
#ny-gold-banner { position: fixed; left: 50%; top: calc(12px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); z-index: 8; pointer-events: none;
  padding: 6px 20px; border-radius: 999px; font: 900 15px/1.2 Fredoka, system-ui, sans-serif; letter-spacing: 1px; color: #4a2a00; white-space: nowrap;
  background: linear-gradient(100deg, #fff59d, #ffd600 30%, #fffde7 50%, #ffc400 70%, #fff59d); background-size: 250% 100%; animation: nyg-shine 3s linear infinite;
  border: 2px solid #fff; box-shadow: 0 0 22px rgba(255,214,0,0.85), 0 4px 0 rgba(120,70,0,0.5); }
#ny-gold-banner[hidden] { display: none; }
@keyframes nyg-shine { from { background-position: 0% 0; } to { background-position: 250% 0; } }
body.mobile #ny-gold-banner { font-size: 11px; padding: 4px 12px; top: calc(44px + env(safe-area-inset-top, 0px)); }
body:has(#panel:not([hidden])) #ny-gold-banner { display: none; }
body.ny-gold #ny-res { border-color: #ffd600; background: linear-gradient(170deg, rgba(120,80,0,0.92), rgba(60,34,0,0.9)); box-shadow: 0 6px 20px rgba(0,0,0,0.4), 0 0 26px rgba(255,214,0,0.55); }
body.ny-gold #ny-res .nr-head { color: #fff59d; }
`;

// ---------- 🎆 New Year Sky：遠處柔和煙花（一個 Points，唔加燈，唔閃）----------
function createSky(scene) {
  const SLOTS = 9;
  const PER = 60;
  const N = SLOTS * PER;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const alpha = new Float32Array(N);
  const size = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(HUB.cx, 70, HUB.cz), 260);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aColor; attribute float aAlpha; attribute float aSize; varying vec3 vC; varying float vA;
      void main() { vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (600.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float k = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC * (0.6 + k), vA * k); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  pts.renderOrder = -1;
  scene.add(pts);
  const PALS = [[0xff5fd2, 0xffc1f0], [0xffd740, 0xfff59d], [0x40c4ff, 0xb3e5fc], [0x69f0ae, 0xccffdd], [0xff7043, 0xffd180], [0xb388ff, 0xede7f6]].map((p) => p.map((c) => new THREE.Color(c)));
  const slots = Array.from({ length: SLOTS }, (_, i) => ({ t0: -i * 0.55, period: 3.2 + (i % 3) * 0.5, x: 0, y: 0, z: 0, pal: PALS[0], n: -1 }));
  const GOLD_PALS = [[0xffd600, 0xfff59d], [0xffc400, 0xffffff], [0xffab00, 0xffe082], [0xfff176, 0xffd54f]].map((p) => p.map((c) => new THREE.Color(c)));
  let gold = false;
  let k = 0;
  return {
    setGold(v) { gold = !!v; },
    update(dt, time, on) {
      k += ((on ? 1 : 0) - k) * Math.min(1, dt * 0.8);
      pts.visible = k > 0.01;
      if (!pts.visible) return;
      for (let s = 0; s < SLOTS; s++) {
        const sl = slots[s];
        const cyc = (time - sl.t0) / sl.period;
        const n = Math.floor(cyc);
        const u = cyc - n;
        if (n !== sl.n) { // 新一個：揀位、揀顏色
          sl.n = n;
          const a = Math.random() * TAU;
          const r = 55 + Math.random() * 90;
          sl.x = HUB.cx + Math.cos(a) * r;
          sl.z = HUB.cz + Math.sin(a) * r;
          sl.y = 45 + Math.random() * 35;
          sl.pal = gold && Math.random() < 0.8 ? GOLD_PALS[Math.floor(Math.random() * GOLD_PALS.length)] : PALS[Math.floor(Math.random() * PALS.length)]; // ✨ GOLD event：多數係金色煙花
        }
        const b = Math.max(0, (u - 0.22) / 0.78); // 頭 22% = 火尾升上去
        for (let j = 0; j < PER; j++) {
          const i = s * PER + j;
          let x, y, z, a, sz;
          if (j < 6) { // 火尾
            const kk = Math.min(1, u / 0.22) - j * 0.04;
            x = sl.x; z = sl.z; y = sl.y - 30 + 30 * Math.max(0, kk);
            a = u < 0.22 && kk > 0 ? 0.8 * (1 - j / 6) : 0;
            sz = 2.4 - j * 0.25;
          } else {
            const q = j - 6;
            const th = (q / (PER - 6)) * TAU * 3.0;
            const ph = Math.acos(1 - 2 * ((q * 0.618) % 1));
            const R = 21 * Math.sqrt(b);
            x = sl.x + Math.sin(ph) * Math.cos(th) * R;
            y = sl.y + Math.cos(ph) * R - b * b * 10;
            z = sl.z + Math.sin(ph) * Math.sin(th) * R;
            a = b > 0 ? Math.min(1, b * 5) * (1 - b) * 0.9 : 0;
            sz = 3.2 * (1 - b * 0.45);
          }
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          const c = sl.pal[j % 2];
          col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
          alpha[i] = a * k;
          size[i] = sz;
        }
      }
      for (const n of ['position', 'aColor', 'aAlpha', 'aSize']) geo.attributes[n].needsUpdate = true;
    },
  };
}

function nameTag(text, color = '#ffd54f') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(40,8,16,0.82)';
  ctx.beginPath();
  ctx.roundRect(8, 10, 496, 76, 38);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = '800 44px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8e1';
  ctx.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(6.4, 1.2, 1);
  return s;
}

export function createNewYearEvent(ctx) {
  const stub = { on: false, lockMove: () => false, riding: false, interaction: () => null, update() {}, frenzy() {}, sky() {}, gold() {}, isGold: false, active: false };
  // 控制面板一定有個掣（就算唔係 1 月），方便提早試
  adminExtras.newYear = { html: adminHtml, admin: (v) => adminDo(v) };
  if (!NEW_YEAR_ON) return stub;
  const { scene, camera, player } = ctx;
  const play = (n) => ctx.play?.(n);
  const st = document.createElement('style');
  st.textContent = CSS + GOLD_CSS;
  document.head.appendChild(st);
  const veil = document.createElement('div');
  veil.id = 'ny-gold-veil';
  const goldBanner = document.createElement('div');
  goldBanner.id = 'ny-gold-banner';
  goldBanner.hidden = true;
  document.body.append(veil, goldBanner);

  const rs = () => {
    state.nyRes ??= { total: 0, claimed: [], delivered: 0, best: 0 };
    state.nyRes.claimed ??= [];
    return state.nyRes;
  };

  // ---------- 🧙 Wishing Master ----------
  const wisher = buildWishingMaster();
  wisher.group.scale.setScalar(WISHER.scale);
  wisher.group.position.set(WISHER.x, WISHER.y, WISHER.z);
  wisher.group.rotation.y = WISHER.rotY;
  const tag = nameTag('🧙 Wishing Master');
  tag.position.set(0, 3.55, 0);
  wisher.group.add(tag);
  tag.scale.set(6.4 / WISHER.scale, 1.2 / WISHER.scale, 1);
  const lookLocal = new THREE.Vector3();
  // 光柱（活動開緊先見到；由地面去到佢腳底）+ 地上光圈
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 120, 20, 1, true), beamMat);
  beam.position.set(DELIVER.x, 60, DELIVER.z);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.RingGeometry(WISHER.talkR - 0.45, WISHER.talkR, 48).rotateX(-Math.PI / 2), ringMat);
  ring.position.set(WISHER.x, 0.06, WISHER.z);
  scene.add(wisher.group, beam, ring);

  // ---------- 🐲 騎嘅龍 ----------
  let mount = null;
  function mountModel() {
    if (mount) return mount;
    mount = buildMountDragon();
    mount.group.scale.setScalar(MOUNT_SCALE);
    return mount;
  }

  // ---------- 📜 天上嘅卷軸（每種 RES_LISTS_IN_SKY / 5 張，執完搬去第二度）----------
  const lists = [];
  const listRoot = new THREE.Group();
  listRoot.visible = false;
  scene.add(listRoot);
  let listCount = 0;
  function placeList(L) {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(RES_SKY_RADIUS[0] ** 2 + Math.random() * (RES_SKY_RADIUS[1] ** 2 - RES_SKY_RADIUS[0] ** 2));
      const x = HUB.cx + Math.cos(a) * r;
      const z = HUB.cz + Math.sin(a) * r;
      const g = groundAt(x, z, 80) || 0;
      const y = Math.max(g + 2.5, RES_SKY_HEIGHT[0] + Math.random() * (RES_SKY_HEIGHT[1] - RES_SKY_HEIGHT[0]));
      if (Math.hypot(x - WISHER.x, z - WISHER.z) < 12 && y < 14) continue; // 唔好擺喺 Wisher 隔籬
      if (NY_PLAZA_ON && Math.hypot(x - DRAGON_PLAZA.stageX, z - DRAGON_PLAZA.cz) < 8 && y < 16) continue; // 唔好擺入舞台個頂
      L.pos.set(x, y, z);
      break;
    }
    L.group.position.copy(L.pos);
    L.hideUntil = 0;
    L.group.visible = true;
  }
  function ensureLists(n) {
    while (lists.length < n) {
      const ki = lists.length % RES_KINDS.length;
      const b = buildList(ki);
      const L = { ...b, kind: RES_KINDS[ki].id, pos: new THREE.Vector3(), ph: Math.random() * TAU, hideUntil: 0 };
      listRoot.add(b.group);
      if (goldWas) {
        b.glow.material.userData.nyCol ??= b.glow.material.color.clone();
        b.glow.material.color.setRGB(1.6, 1.25, 0.3);
      }
      lists.push(L);
      placeList(L);
    }
    lists.forEach((L, i) => (L.group.visible = i < n && !(L.hideUntil > 0)));
    listCount = n;
  }

  // ---------- 🎆 天空 ----------
  const sky = createSky(scene);
  const glitter = createGlitter(scene);
  let goldForce = null; // 控制面板：{ key } 呢一場一定係 GOLD
  let skyUntil = 0;
  let skyWas = false;

  // ---------- 活動時間 ----------
  let forced = null; // { start, until }
  let frenzyUntil = 0;
  function status(now = Date.now()) {
    if (forced && now < forced.until) return withGold({ active: true, left: (forced.until - now) / 1000, key: `f${forced.start}` });
    const d = new Date(now);
    const start = new Date(d);
    start.setMinutes(RES_START_MINUTE, 0, 0);
    const s0 = start.getTime();
    const end = s0 + RES_MINUTES * 60000;
    if (now >= s0 && now < end) return withGold({ active: true, left: (end - now) / 1000, key: `h${s0}` });
    const next = now >= s0 ? s0 + 3600000 : s0;
    return { active: false, next: (next - now) / 1000, nextAt: next };
  }
  // ✨ GOLD event（小朋友：「theres a small chance to have gold event」）：每一場用 key 決定（同一個鐘大家一樣），GOLD_EVENT_CHANCE %
  function withGold(s) {
    s.gold = goldForce?.key === s.key || (s.key.startsWith('h') && goldHash(s.key) < GOLD_EVENT_CHANCE);
    return s;
  }
  const frenzyOn = () => Date.now() < frenzyUntil;
  const listMult = () => (frenzyOn() ? 2 : 1);

  // ---------- 一場活動（呢次載入）----------
  let run = null; // { key, round, streak, bag, req, done, got }
  function newRun(key) {
    run = { key, round: 0, streak: 0, bag: Object.fromEntries(RES_KINDS.map((k) => [k.id, 0])), req: null, done: 0, got: 0, lastSig: '' };
    newRequest();
  }
  function newRequest() {
    const round = run.round;
    const total = Math.min(RES_WANT_MAX, RES_WANT_START + round);
    const nk = Math.min(3, 2 + Math.floor(round / 2), total);
    let pick;
    for (let tries = 0; tries < 10; tries++) {
      pick = [...RES_KINDS].sort(() => Math.random() - 0.5).slice(0, nk).map((k) => k.id).sort();
      if (pick.join() !== run.lastSig) break; // 每次要唔同嘅組合（小朋友：「needs different ones everytime」）
    }
    run.lastSig = pick.join();
    const want = Object.fromEntries(pick.map((id) => [id, 1]));
    for (let i = nk; i < total; i++) want[pick[Math.floor(Math.random() * nk)]]++;
    const time = Math.max(RES_TIME_MIN, RES_TIME_START - round * RES_TIME_STEP);
    run.req = { want, time, until: Date.now() + time * 1000, round };
    wantText = Object.entries(want).map(([id, n]) => `${n} ${RES_KINDS[kindIndex[id]].emoji}`).join(' + ');
  }
  let wantText = '';
  const reqReady = () => run?.req && Object.entries(run.req.want).every(([id, n]) => run.bag[id] >= n);

  // ---------- 騎龍 ----------
  let riding = false;
  const vel = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let bank = 0;
  function mountUp() {
    if (riding) return true;
    if (!status().active) {
      ctx.popup?.(`📜 The dragons only fly during the Resolution List event (every hour at :${pad(RES_START_MINUTE)})!`);
      return false;
    }
    if (ctx.rescue?.carrying) {
      ctx.popup?.('🐾 Bring your animal home first, then ride the dragon!');
      return false;
    }
    ctx.beforeMount?.();
    const m = mountModel();
    scene.add(m.group);
    riding = true;
    const f0 = wisherFront(12); // Wisher 前面（向 Hub 中間）高少少，唔會撞埋佢
    camera.position.set(f0.x, WISHER.y + 3 + SEAT + EYE, f0.z);
    camera.rotation.set(-0.05, WISHER.rotY, 0, 'YXZ'); // 望住 Hub 中間
    vel.set(0, 0, 0);
    player.vy = 0;
    player.grounded = false;
    play('magic');
    ctx.announce?.('🐲 You are riding a DRAGON! Fly through the 📜 lists!');
    setTimeout(() => ctx.popup?.('WASD = fly · look where you want to go · Space = up · C = down · E = land'), 1500);
    if (!run || run.key !== status().key) newRun(status().key);
    return true;
  }
  function land(quiet = false) {
    if (!riding) return;
    riding = false;
    if (mount) mount.group.removeFromParent();
    const f1 = wisherFront(8); // 落返 Wisher 前面（圓台外面），望住 Hub 中間
    ctx.placePlayer?.(f1.x, f1.z, WISHER.rotY);
    player.feetY = 0;
    player.vy = 0;
    player.grounded = true;
    if (!quiet) play('whoosh');
  }

  function flyFrame(dt, time) {
    let f = 0;
    let s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    if (!f && !s && Math.hypot(touchInput.x, touchInput.y) > 0.12) {
      f = touchInput.y;
      s = touchInput.x;
    }
    let u = 0;
    if (keys.has('Space') || touchInput.jump) u += 1;
    if (keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight')) u -= 1;
    camera.getWorldDirection(fwd); // 望邊就飛去邊（連上下）
    right.crossVectors(fwd, UP).normalize();
    const want = new THREE.Vector3().addScaledVector(fwd, f).addScaledVector(right, s * 0.8);
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(DRAGON_FLY_SPEED * (frenzyOn() ? 1.15 : 1));
    want.y += u * DRAGON_FLY_SPEED * 0.6;
    vel.lerp(want, Math.min(1, dt * 3.2));
    const p = camera.position;
    p.addScaledVector(vel, dt);
    // 邊界：唔飛得太遠
    const dx = p.x - HUB.cx;
    const dz = p.z - HUB.cz;
    const r = Math.hypot(dx, dz);
    if (r > DRAGON_FLY_MAX_R) {
      p.x = HUB.cx + (dx / r) * DRAGON_FLY_MAX_R;
      p.z = HUB.cz + (dz / r) * DRAGON_FLY_MAX_R;
      if (!flyFrame.warned || time - flyFrame.warned > 4) {
        flyFrame.warned = time;
        ctx.popup?.('🐉 Too far! The lists are around the Hub.');
      }
    }
    const feet = p.y - EYE - SEAT;
    const g = groundAt(p.x, p.z, Math.max(0, feet)) || 0;
    const minY = g + 1.2 + SEAT + EYE;
    if (p.y < minY) { p.y = minY; vel.y = Math.max(0, vel.y); }
    if (p.y > 70) { p.y = 70; vel.y = Math.min(0, vel.y); }
    player.feetY = p.y - EYE;
    player.walking = false;
    // 條龍：喺你腳下，面向你望緊嘅方向；轉彎打側、升降仰頭
    const m = mount;
    const yaw = camera.rotation.y;
    const turn = s * 0.35; // 左右飛 = 打側
    bank += (turn - bank) * Math.min(1, dt * 4);
    m.group.position.set(p.x, player.feetY - SEAT, p.z);
    m.group.rotation.set(THREE.MathUtils.clamp(vel.y * 0.03, -0.35, 0.35), yaw, -bank, 'YXZ');
    m.animate(time, 1);
  }

  // ---------- 執卷軸 + 交俾 Wisher ----------
  const _v = new THREE.Vector3();
  let hintT = 0;
  function pickLists(time) {
    const p = _v.set(camera.position.x, camera.position.y - 1.2, camera.position.z);
    for (let i = 0; i < listCount; i++) {
      const L = lists[i];
      if (!L.group.visible) continue;
      if (L.group.position.distanceTo(p) > RES_PICK_RADIUS + (frenzyOn() ? 0.8 : 0)) continue;
      L.group.visible = false;
      L.hideUntil = time + 2.5;
      const n = listMult();
      run.bag[L.kind] += n;
      run.got += n;
      rs().total += n;
      ctx.seasonEvent?.('resList', n);
      const k = RES_KINDS[kindIndex[L.kind]];
      ctx.popup?.(`${k.emoji} +${n} ${k.name} list${n > 1 ? 's' : ''}! "${k.text}"`);
      play('coin');
      const nextTier = RES_TRACK.find((t) => t.at > rs().total - n && t.at <= rs().total);
      if (nextTier) setTimeout(() => ctx.announce?.(`📜 RESOLUTION TRACK: ${nextTier.at} lists! Talk to the 🧙 Wishing Master to claim your reward`), 600);
      pulse();
    }
  }
  function tryDeliver(time) {
    const d = Math.hypot(camera.position.x - DELIVER.x, camera.position.y - DELIVER.y, camera.position.z - DELIVER.z);
    if (d > RES_DELIVER_RADIUS) return;
    if (!reqReady()) {
      if (time - hintT > 3) {
        hintT = time;
        const miss = Object.entries(run.req.want).filter(([id, n]) => run.bag[id] < n).map(([id, n]) => `${n - run.bag[id]} ${RES_KINDS[kindIndex[id]].emoji}`).join(' + ');
        ctx.popup?.(`🐉 "I still need ${miss}!"`);
      }
      return;
    }
    for (const [id, n] of Object.entries(run.req.want)) run.bag[id] -= n;
    run.done++;
    run.streak++;
    run.round++;
    const R = rs();
    R.delivered = (R.delivered || 0) + 1;
    R.best = Math.max(R.best || 0, run.streak);
    const goldK = status().gold ? GOLD_MONEY_BONUS : 1; // ✨ GOLD event：x2
    const money = Math.round(Math.max(5000, (ctx.moneyPerSecond?.() || 0) * RES_REWARD_SECONDS) * listMult() * goldK);
    const stars = (RES_REWARD_STARS + Math.floor(run.streak / 3)) * goldK;
    state.money += money;
    state.wishStars = (state.wishStars || 0) + stars;
    ctx.seasonEvent?.('resDeliver');
    save();
    play('upgrade');
    ctx.announce?.(`🐉 WISH GRANTED! +$${fmt(money)} · +${stars} ✨ Wish Stars${run.streak > 1 ? ` · 🔥 ${run.streak} in a row!` : ''}`);
    newRequest();
    setTimeout(() => ctx.popup?.(`🐉 "Next I wish for ${wantText}! Quick, ${Math.round(run.req.time)} seconds!"`), 1800);
    pulse();
  }

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.id = 'ny-res';
  hud.hidden = true;
  document.body.appendChild(hud);
  const dock = document.createElement('div');
  dock.id = 'ny-dock';
  dock.hidden = true;
  let dockIn = false;
  function pulse() {
    hud.classList.remove('pulse');
    void hud.offsetWidth;
    hud.classList.add('pulse');
  }
  let lastHud = '';
  let hudT = 0;
  const trackReady = () => RES_TRACK.filter((t) => t.at <= rs().total && !rs().claimed.includes(t.at)).length;
  function renderHud(stt) {
    if (!dockIn) {
      const ed = $('event-dock');
      if (ed) {
        ed.prepend(dock);
        dockIn = true;
      }
    }
    const away = ctx.isAway?.() || isPanelOpen();
    let html = '';
    if (stt.active && !away) {
      const R = rs();
      const next = RES_TRACK.find((t) => t.at > R.total);
      let want = '';
      let bar = '';
      let hint = '';
      if (riding && run?.req) {
        const left = (run.req.until - Date.now()) / 1000;
        want = Object.entries(run.req.want).map(([id, n]) => {
          const k = RES_KINDS[kindIndex[id]];
          const have = Math.min(n, run.bag[id]);
          return `<span class="chip${have >= n ? ' ok' : ''}" style="--c:${k.color}">${k.emoji} ${have}/${n}</span>`;
        }).join('');
        bar = `<div class="bar${left < 10 ? ' low' : ''}"><i style="width:${Math.max(0, Math.min(100, (left / run.req.time) * 100))}%"></i></div>`;
        hint = reqReady() ? '✅ Fly back to the 🧙 Wishing Master!' : '';
        want = `<div class="nr-want"><div class="t"><span>🧙 Wishing Master wants (round ${run.req.round + 1})</span><span>⏳ ${mmss(left)}</span></div><div class="row">${want}</div>${bar}</div>`;
      } else {
        hint = ctx.carrying?.() ? '🐾 Bring your animal home first!' : `🐉 Go to the Wishing Master (${WHERE}) and press E to ride a dragon!`;
      }
      const bag = riding && run ? `<div class="nr-bag">🎒 ${RES_KINDS.map((k) => `<span style="--c:${k.color}">${k.emoji}${run.bag[k.id]}</span>`).join('')}</div>` : '';
      html = `<div class="nr-head"><span>${stt.gold ? '✨ GOLDEN LISTS' : '📜 RESOLUTION LISTS'}${frenzyOn() ? ' x2!' : ''}</span><b>${mmss(stt.left)}</b></div>${want}${bag}
        <div class="nr-foot">📜 Track: <b>${fmt(R.total)}</b> lists${next ? ` · next reward at ${next.at}` : ' · all done! 🏆'}${trackReady() ? ' · 🎁 reward ready!' : ''}</div>${hint ? `<div class="nr-hint">${hint}</div>` : ''}`;
    }
    hud.hidden = !html;
    if (html !== lastHud) {
      hud.innerHTML = html;
      lastHud = html;
    }
    // 右下角：下一場幾時
    const showDock = !stt.active;
    dock.hidden = !showDock;
    if (showDock) {
      const at = new Date(stt.nextAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const txt = `📜 Resolution Lists in ${mmss(stt.next)} (${at})${trackReady() ? ' · 🎁 Track reward ready!' : ''}`;
      if (dock.textContent !== txt) dock.textContent = txt;
    }
  }

  // ---------- 📜 Track 面板 ----------
  let popText = '';
  function trackHtml() {
    const R = rs();
    const stt = status();
    const when = stt.active ? `<b>ON NOW</b> for ${mmss(stt.left)} - press E under me to ride a dragon!` : `Next one at <b>${new Date(stt.nextAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b> (every hour at :${pad(RES_START_MINUTE)} for ${RES_MINUTES} minutes)`;
    const kinds = RES_KINDS.map((k) => `<div class="nrt-kind" style="--c:${k.color}"><b>${k.emoji} ${k.name}</b>${k.text}</div>`).join('');
    let prev = 0;
    const tiers = RES_TRACK.map((t) => {
      const got = R.claimed.includes(t.at);
      const ready = !got && R.total >= t.at;
      const pct = Math.max(0, Math.min(100, ((R.total - prev) / (t.at - prev)) * 100));
      prev = t.at;
      const end = got ? '<span class="ok">✔ Claimed</span>' : ready ? `<button data-nyr-claim="${t.at}">🎁 Claim</button>` : `<span>${fmt(R.total)}/${t.at}</span>`;
      return `<div class="nrt-tier ${got ? 'done' : ready ? 'ready' : ''}"><div class="n">📜 ${t.at}<small>lists</small></div><div><div class="r">${t.rewards.map(nyRewardText).join(' + ')}</div>${got || ready ? '' : `<div class="pb"><i style="width:${pct}%"></i></div>`}</div>${end}</div>`;
    }).join('');
    return `<div class="nrt-top"><div class="nrt-big"><div><b>${fmt(R.total)}</b><small>LISTS</small></div></div>
      <div class="nrt-say">🐉 "Happy New Year, Ranger! Bring me <b>resolution lists</b> - promises to be better this year! I need different ones every time, so be quick!"<br><small>${when} · Wishes granted: <b>${fmt(R.delivered || 0)}</b> · Best streak: <b>${R.best || 0}</b> · ✨ ${fmt(state.wishStars || 0)} Wish Stars</small></div></div>
      <div class="nrt-kinds">${kinds}</div>
      <div class="nrt-tiers">${tiers}</div><div class="nrt-pop" id="nrt-pop">${popText}</div>
      <div class="nrt-how">🐲 <b>How to play:</b> during the event press <b>E</b> next to the Wishing Master to ride a dragon. Fly into the floating 📜 lists to grab them (WASD, look where you want to go, Space = up, C = down). The Wisher wants a different mix every time and gives you less time each round - finish it for 💰 money, ✨ Wish Stars and ⭐ Season XP! Spend ✨ Wish Stars in the 🎆 Season Pass shop (J) - the 🐉 <b>Hydra Dragon</b> (DIVINE) is there!</div>`;
  }
  extraPanels.nyres = ['📜 Resolution Track', trackHtml, 'E'];
  function claim(at) {
    const R = rs();
    const t = RES_TRACK.find((x) => x.at === at);
    if (!t || R.claimed.includes(at) || R.total < at) return null;
    R.claimed.push(at);
    const out = t.rewards.map(giveNyReward);
    save();
    ctx.renderHotbar?.();
    return out;
  }
  $('panel-body')?.addEventListener('click', (e) => {
    if (panelKind() !== 'nyres') return;
    const b = e.target.closest('[data-nyr-claim]');
    if (!b) return;
    const got = claim(Number(b.dataset.nyrClaim));
    if (!got) return;
    play('magic');
    popText = `🎁 ${got.join(' · ')}`;
    $('panel-body').innerHTML = trackHtml();
  });

  // ---------- 🎆 天空開始：而家喺度嘅野生動物擲一次骰 ----------
  function rollWildGold() {
    for (const w of ctx.rescue?.wild || []) {
      for (const [m, c] of Object.entries(GOLD_WILD_CHANCE)) {
        if (Math.random() * 100 < c && !(w.mutation || '').split('+').includes(m)) ctx.addMut?.(w, m);
      }
    }
  }
  function rollWild() {
    for (const w of ctx.rescue?.wild || []) {
      for (const [m, c] of Object.entries(NY_SKY_CHANCE)) {
        if (Math.random() * 100 < c && !(w.mutation || '').split('+').includes(m)) ctx.addMut?.(w, m);
      }
    }
  }

  // ---------- 每格 ----------
  let was = false;
  let goldWas = false;
  function update(dt, time) {
    const stt = status();
    // 活動開始／完
    if (stt.active && !was) {
      if (!run || run.key !== stt.key) newRun(stt.key);
      if (!ctx.isAway?.()) {
        ctx.announce?.('📜 RESOLUTION LIST EVENT! Ride a dragon and collect lists for the 🧙 Wishing Master!');
        setTimeout(() => ctx.popup?.(`Go to the Wishing Master in the ${WHERE} and press E!`), 1600);
      }
      play('magic');
    }
    if (!stt.active && was) {
      if (riding) land(true);
      if (run?.got && !ctx.isAway?.()) ctx.announce?.(`📜 Resolution List event over! You collected ${run.got} lists and granted ${run.done} wishes! 🐉`);
      frenzyUntil = 0;
    }
    was = stt.active;
    // ✨ GOLD event
    const goldOn = !!(stt.active && stt.gold);
    if (goldOn !== goldWas) {
      document.body.classList.toggle('ny-gold', goldOn);
      sky.setGold(goldOn);
      for (const L of lists) {
        const m = L.glow.material;
        m.userData.nyCol ??= m.color.clone();
        if (goldOn) m.color.setRGB(1.6, 1.25, 0.3);
        else m.color.copy(m.userData.nyCol);
      }
      if (goldOn) {
        rollWildGold();
        if (!ctx.isAway?.()) {
          setTimeout(() => ctx.announce?.('✨ GOLD EVENT! ✨ Wild animals can be 🌠 WISHING or 🥇 GOLD - and wishes pay DOUBLE!'), 2600);
        }
        play('tierUp');
      }
      goldWas = goldOn;
    }
    aaWeather.nygold = goldOn;
    goldBanner.hidden = !goldOn || !!ctx.isAway?.();
    if (goldOn) {
      const txt = `✨ GOLD EVENT · 🌠 WISHING + 🥇 GOLD animals · ${mmss(stt.left)}`;
      if (goldBanner.textContent !== txt) goldBanner.textContent = txt;
    }
    glitter.update(dt, time, goldOn && !ctx.isAway?.(), camera.position);
    // 卷軸
    if (stt.active) {
      ensureLists(Math.round(RES_LISTS_IN_SKY * (frenzyOn() ? 1.5 : 1)));
      listRoot.visible = true;
      for (let i = 0; i < listCount; i++) {
        const L = lists[i];
        if (L.hideUntil && time > L.hideUntil) placeList(L);
        if (!L.group.visible) continue;
        L.group.position.y = L.pos.y + Math.sin(time * 1.6 + L.ph) * 0.35;
        L.inner.rotation.y = time * 1.2 + L.ph;
        L.glow.material.opacity = 0.45 + Math.sin(time * 2.5 + L.ph) * 0.15;
      }
    } else listRoot.visible = false;
    // 騎緊
    if (riding) {
      if (ctx.mustLand?.()) land(true);
      else {
        flyFrame(dt, time);
        pickLists(time);
        tryDeliver(time);
        if (run?.req && Date.now() > run.req.until) {
          run.streak = 0;
          run.round = Math.max(0, run.round - 1);
          play('wrong');
          ctx.popup?.(`⏰ Too slow! The Wishing Master changed his wish...`);
          newRequest();
          setTimeout(() => ctx.popup?.(`🐉 "Now I wish for ${wantText}!"`), 1500);
        }
      }
    }
    // Wisher：飄 + 慢慢望嚟望去
    // 🐉 Wisher 離遠／喺第二度就唔郁（慳 CPU：條身每格要重新計頂點）；近嗰陣個頭望住你
    const cp = camera.position;
    const wd = Math.hypot(cp.x - WISHER.x, cp.z - WISHER.z);
    if (wd < 140 && !ctx.isAway?.()) {
      lookLocal.set(cp.x, cp.y, cp.z);
      wisher.group.worldToLocal(lookLocal);
      wisher.animate(time, { look: wd < 30 ? lookLocal : null, near: wd < 14, dt });
    }
    beamMat.opacity += ((stt.active ? 0.13 + Math.sin(time * 2) * 0.03 : 0) - beamMat.opacity) * Math.min(1, dt * 2);
    beam.visible = beamMat.opacity > 0.005;
    ringMat.opacity = (stt.active ? 0.55 : 0.28) + Math.sin(time * 2.4) * 0.12;
    // 天空
    const skyOn = stt.active || Date.now() < skyUntil;
    aaWeather.newyear = skyOn;
    if (skyOn && !skyWas) rollWild();
    skyWas = skyOn;
    sky.update(dt, time, skyOn && !ctx.isAway?.());
    // HUD（每 0.2 秒）
    const nowMs = performance.now(); // 用真時間（面板開住 dt = 0 都要更新）
    if (nowMs > hudT) {
      hudT = nowMs + 200;
      renderHud(stt);
    }
  }

  // ---------- E ----------
  function interaction(pos) {
    if (riding) return { prompt: '<kbd>E</kbd> 🐲 Land (get off the dragon)', action: () => land() };
    if (Math.hypot(pos.x - WISHER.x, pos.z - WISHER.z) > WISHER.talkR) return null;
    if (status().active) return { prompt: `<kbd>E</kbd> 🐲 Ride a dragon! (📜 ${mmss(status().left)} left)${trackReady() ? ' · 🎁 Track reward ready (look in 📜)' : ''}`, action: () => (trackReady() ? ctx.togglePanel?.('nyres') : mountUp()) };
    return { prompt: `<kbd>E</kbd> 🐉 Talk to the Wishing Master (📜 Resolution Track${trackReady() ? ' · 🎁 reward ready!' : ''})`, action: () => ctx.togglePanel?.('nyres') };
  }

  // ---------- 📢 Admin Abuse／控制面板 ----------
  function startNow(sec = RES_MINUTES * 60) {
    const now = Date.now();
    forced = { start: now, until: now + sec * 1000 };
  }
  function frenzy(endMs) {
    const now = Date.now();
    frenzyUntil = Math.max(frenzyUntil, endMs);
    if (!status().active || (forced && forced.until < endMs)) forced = { start: forced?.start || now, until: Math.max(endMs, forced?.until || 0) };
  }
  function skyFor(endMs) {
    skyUntil = Math.max(skyUntil, endMs);
  }
  function stop() {
    goldForce = null;
    forced = { start: Date.now(), until: Date.now() - 1 };
    frenzyUntil = 0;
    skyUntil = 0;
  }
  const api = {
    on: true,
    get riding() { return riding; },
    get active() { return status().active; },
    lockMove: () => riding,
    interaction,
    update,
    frenzy,
    sky: skyFor,
    land,
    mount: mountUp,
    get isGold() { return !!(status().active && status().gold); },
    // ✨ 測試／控制面板：即刻開一場 GOLD event（冇活動就開一場）
    gold(sec = RES_MINUTES * 60) {
      if (!status().active) startNow(sec);
      goldForce = { key: status().key };
      return status().gold;
    },
    status: () => ({ ...status(), riding, run: run && { round: run.round, streak: run.streak, bag: { ...run.bag }, want: run.req?.want, left: run.req ? Math.round((run.req.until - Date.now()) / 1000) : null }, total: rs().total, claimed: [...rs().claimed], stars: state.wishStars || 0, sky: aaWeather.newyear }),
    // 🧪 測試
    start: (sec) => startNow(sec),
    stop,
    collect(n = 10) {
      if (!run) newRun(status().key || 'test');
      for (let i = 0; i < n; i++) {
        const k = RES_KINDS[i % RES_KINDS.length].id;
        run.bag[k]++;
        run.got++;
        rs().total++;
      }
      ctx.seasonEvent?.('resList', n);
      save();
    },
    fill() { // 袋入面剛好夠交
      if (!run) newRun(status().key || 'test');
      for (const [id, n] of Object.entries(run.req.want)) run.bag[id] = Math.max(run.bag[id], n);
    },
    deliver() { // 飛去 Wisher 隔籬交
      if (!riding) return false;
      camera.position.set(DELIVER.x - 4, DELIVER.y + 1, DELIVER.z);
      tryDeliver(performance.now() / 1000);
      return true;
    },
    flyTo(i = 0) { // 飛去第 i 張卷軸前面（影相用）
      const L = lists[i];
      if (!L || !riding) return null;
      camera.position.set(L.group.position.x, L.group.position.y + 1.2, L.group.position.z + 7);
      camera.rotation.set(-0.08, 0, 0, 'YXZ');
      return L.kind;
    },
    claim,
    claimAll: () => RES_TRACK.filter((t) => t.at <= rs().total && !rs().claimed.includes(t.at)).map((t) => claim(t.at)),
    openTrack: () => ctx.togglePanel?.('nyres'),
    get wisher() { return wisher.group; },
  };
  adminExtras.newYear.api = api;
  return api;

  // ---------- 🔐 控制面板（🎉 Events）----------
}

function adminHtml(section, btns) {
  const f = newYearForced();
  const mode = f === true ? 'FORCED ON' : f === false ? 'FORCED OFF' : `by date (${NEW_YEAR_FIRST_DAY} to ${NEW_YEAR_LAST_DAY})`;
  const api = adminExtras.newYear?.api;
  const s = api?.status();
  const live = api
    ? `<p class="ap-status">📜 Event: <b>${s.active ? `ON (${mmss(s.left)} left)${s.gold ? ' ✨ GOLD' : ''}` : `next in ${mmss(s.next)}`}</b> · 📜 ${fmt(s.total)} lists · ✨ ${fmt(s.stars)} Wish Stars · 🎆 sky ${s.sky ? 'ON' : 'off'}</p>
    ${btns('<button data-admin="ny" data-v="start" class="sell">📜 Start the Resolution event now</button><button data-admin="ny" data-v="gold">✨ GOLD event now</button><button data-admin="ny" data-v="frenzy">📢 Resolution FRENZY (x2, 3 min)</button><button data-admin="ny" data-v="sky">🎆 New Year Sky (5 min)</button><button data-admin="ny" data-v="stop" class="grey">⏹️ Stop</button><button data-admin="ny" data-v="lists">📜 +100 lists</button><button data-admin="ny" data-v="stars">✨ +500 Wish Stars</button><button data-admin="ny" data-v="hydra">🐉 Give a Hydra Dragon</button><button data-admin="ny" data-v="shards">🎆🎇🐉 Give the 3 new Shards</button><button data-admin="ny" data-v="go">📍 Go to the Wishing Master</button><button data-admin="ny" data-v="track">📜 Open the Track</button><button data-admin="ny" data-v="reset" class="grey">🔄 Reset Resolution Track</button><button data-admin="ny" data-v="shopGo">🏪 Go to the Dragon Plaza shops</button><button data-admin="ny" data-v="shopRestock">🔄 Restock all 4 shops</button><button data-admin="ny" data-v="wishSkip">🌠 Wishes arrive now (skip 7 days)</button>')}`
    : '';
  return section('🎆 New Year Event (Resolution Lists + Season 2)', `<p class="ap-status">Now: <b>${NEW_YEAR_ON ? 'ON' : 'OFF'}</b> (${mode})</p>
    ${btns(`<button data-admin="ny" data-v="force1" class="${f === true ? '' : 'grey'}">🎆 Force ON</button><button data-admin="ny" data-v="force0" class="${f === false ? '' : 'grey'}">⛔ Force OFF</button><button data-admin="ny" data-v="forceDate" class="${f == null ? '' : 'grey'}">📅 By date</button>`)}${live}`,
  `Force ON/OFF is saved in this browser and reloads the game. The Resolution List event runs every hour at :${pad(RES_START_MINUTE)} for ${RES_MINUTES} minutes.`);
}
function adminDo(v) {
  if (v.startsWith('force')) {
    try {
      if (v === 'forceDate') localStorage.removeItem(NEW_YEAR_FORCE_KEY);
      else localStorage.setItem(NEW_YEAR_FORCE_KEY, v === 'force1' ? '1' : '0');
    } catch {
      // 存唔到就算
    }
    save();
    location.reload();
    return 'close';
  }
  const api = adminExtras.newYear?.api;
  const x = adminExtras.newYear;
  if (!api) return '🎆 Turn the New Year event ON first';
  if (v === 'start') { api.start(); return '📜 Resolution List event started (10 minutes)!'; }
  if (v === 'shopGo') { x.shops?.go('pet'); return 'close'; }
  if (v === 'shopRestock') { ['pet', 'mutation', 'gear', 'wishing'].forEach((k) => x.shops?.restock(k)); return x.shops ? '🔄 All 4 shops restocked (for you)' : '🏪 The shops only open in January'; }
  if (v === 'wishSkip') { const w = x.shops?.skip(7) || []; return `🌠 ${w.filter((q) => !q.claimed).length} wish(es) arrive now!`; }
  if (v === 'gold') { api.gold(); return '✨ GOLD event started! Wild animals can be 🌠 WISHING or 🥇 GOLD'; }
  if (v === 'frenzy') { api.frenzy(Date.now() + 180000); return '📢 Resolution FRENZY: every list counts x2!'; }
  if (v === 'sky') { api.sky(Date.now() + 300000); return '🎆 New Year Sky for 5 minutes!'; }
  if (v === 'stop') { api.stop(); return '⏹️ Stopped'; }
  if (v === 'lists') { api.collect(100); return '📜 +100 lists'; }
  if (v === 'stars') { state.wishStars = (state.wishStars || 0) + 500; save(); return '✨ +500 Wish Stars'; }
  if (v === 'hydra') { const t = giveNyReward({ pet: HYDRA_DRAGON }); save(); x.afterGive?.(); return t; }
  if (v === 'shards') { ['shard_y2027', 'shard_fireworks', 'shard_dragon'].forEach((g) => giveNyReward({ gear: g, n: 1 })); save(); x.afterGive?.(); return '🎆🎇🐉 3 new Shards in your 🎒'; }
  if (v === 'go') { x.goWisher?.(); return 'close'; }
  if (v === 'track') { api.openTrack(); return 'close'; }
  if (v === 'reset') { state.nyRes = null; save(); return '🔄 Resolution Track reset'; }
  return '';
}
