// 🏔️ TITAN PEAKS 活動（Issue #38 小朋友 2026-12-11：「admin abuse continues the map restored new event titan peaks event starts
//   go to the specific biome warned and youll see rocks break through them to get the mountain titan ( make it look good not blocky)」）
//
// 流程：
//   1. 開始：大大個 ⚠️ 警告橫額 + Afreaky 講「⚠️ TITAN PEAKS in <地圖>! Go there!」；頂部有個指路牌（箭咀 + 幾遠 + 剩幾耐）；
//      地點（Godfall 開咗就用 TITAN_PEAKS_SITE，未開就用 Biome 6 Mining Mountain 山前面空地）有一條好高嘅金色光柱
//   2. 行近（TITAN_RISE_DISTANCE 米）：地震 + 塵，一大座花崗岩金礦石陣由地底衝出嚟（三層：外圈大石 → 石峰 → 中間個石蛋）
//   3. 撳 E／撳滑鼠打石：每下有裂紋發光、碎石飛、聲；打夠就一嚿嚿爆開飛走（每層 TITAN_LAYER_HITS 下）
//   4. 石蛋爆開：⛰️ Mountain Titan 喺入面（一身石殼，唔發光）→ 眼慢慢亮 → 石殼跌晒落嚟 → 舉手吼 → 縮細變光 → 入你嘅寵物
//      （新寵物規則：要先入 Happy Machine —— save() 會自動標 needsMachine）
//   每個活動（key）每個存檔一次：state.titanPeaks = { key, done }
//
// 用法（main.js）：
//   const titan = createTitanEvent({ scene, camera, play, popup, announce, say, flash, renderHotbar, colliders })
//   titan.start(endMs, key)   // Admin Abuse act 'titanPeaks'、隨機活動 'titan'、控制面板
//   titan.update(dt, pos)、titan.interaction(pos)、titan.click(pos)、titan.stop()、titan.givePet()
//   測試：game.titan.start()、.rise()、.smash()（即刻打爛晒）、.finish()、.status()

import * as THREE from 'three';
import { state, save } from './state.js';
import { findAnimal, itemMoney, randomKg } from './data/animals.js';
import { INDEX_NEW_SPECIES_REWARD } from './data/balance.js';
import * as BL from './data/biomeList.js'; // 🌍 world 幫手會 export TITAN_PEAKS_SITE（{ x, z, biome }）
import { biomeRect, groundAt, celestial } from './world.js';
import { MOUNTAIN_TITAN, TITAN_EVENT_SECONDS, TITAN_LAYER_HITS, TITAN_RISE_DISTANCE } from './data/titan.js';
import { buildMountainTitanModel, rockGeo, peakGeo, softDot, titanTextures } from './mountainTitan.js';
import { addSounds } from './sound.js';
import { short } from './format.js';

const PI = Math.PI;

addSounds({
  // 石裂：清脆「咔」+ 低沉「咚」
  titanHit: (t, { tone, noise }) => {
    noise(t, 0.12, { vol: 0.4, freq: 1900, q: 1.4, type: 'bandpass' });
    noise(t + 0.02, 0.25, { vol: 0.35, freq: 260 });
    tone(120 + Math.random() * 30, t, 0.22, { type: 'triangle', vol: 0.3, slide: 0.5 });
  },
  // 一大嚿石爆開
  titanBreak: (t, { tone, noise }) => {
    noise(t, 0.9, { vol: 0.6, freq: 320 });
    noise(t, 0.3, { vol: 0.35, freq: 2400, q: 0.8, type: 'bandpass' });
    tone(62, t, 0.8, { type: 'sine', vol: 0.45, slide: 0.5 });
    for (let i = 0; i < 5; i++) noise(t + 0.25 + i * 0.09, 0.08, { vol: 0.18, freq: 900 + i * 200, q: 1, type: 'bandpass' }); // 碎石跌落地
  },
  // 泰坦吼：好低沉、好長
  titanRoar: (t, { tone, noise }) => {
    tone(72, t, 2.4, { type: 'sawtooth', vol: 0.2, slide: 0.7 });
    tone(54, t + 0.08, 2.4, { type: 'sawtooth', vol: 0.18, slide: 0.75 });
    tone(108, t + 0.15, 1.8, { type: 'square', vol: 0.05, slide: 0.6 });
    noise(t, 2.2, { vol: 0.3, freq: 420 });
  },
  // 由地底衝出嚟：轟隆隆
  titanRise: (t, { tone, noise }) => {
    noise(t, 3.4, { vol: 0.55, freq: 150 });
    tone(38, t, 3.4, { type: 'sine', vol: 0.4, slide: 1.3 });
    for (let i = 0; i < 8; i++) noise(t + 0.3 + i * 0.35, 0.18, { vol: 0.22, freq: 500 + (i % 3) * 300, q: 1, type: 'bandpass' });
  },
});

// 📍 地點：Godfall 開咗（2027-01-03 起，或者控制面板提早開；celestial.open）就用 Godfall 個雲石圓場（TITAN_PEAKS_SITE），
//    未開（或者冇呢個 export）就用 Biome 6 Mining Mountain 山前面嘅空地（左邊，唔擋中間條路）
export function titanSite() {
  const s = BL.TITAN_PEAKS_SITE;
  if (celestial.open && s && Number.isFinite(s.x) && Number.isFinite(s.z)) return { x: s.x, z: s.z, biome: s.biome ?? 5, y: s.y };
  const r = biomeRect(5);
  return { x: -11, z: r.maxZ - 14, biome: 5 };
}
const biomeName = (b) => BL.BIOMES?.[b]?.short || BL.BIOMES?.[b]?.name || 'the wild';

const CSS = `
#titan-warn { position: fixed; left: 50%; top: 32%; transform: translateX(-50%); z-index: 60; pointer-events: none; text-align: center; font-family: Fredoka, 'Trebuchet MS', sans-serif;
  padding: 14px 34px 16px; border-radius: 18px; color: #fff8e1; min-width: min(560px, 86vw);
  background: repeating-linear-gradient(-45deg, rgba(60,40,10,0.92) 0 18px, rgba(90,60,12,0.92) 18px 36px);
  border: 3px solid #ffc107; box-shadow: 0 0 30px rgba(255,170,0,0.75), inset 0 0 22px rgba(0,0,0,0.5); animation: titan-shake 0.35s infinite, titan-in 0.4s ease-out; }
#titan-warn b { display: block; font-size: clamp(26px, 5vw, 46px); letter-spacing: 2px; color: #ffd54f; text-shadow: 0 3px 0 #6d3f00, 0 0 18px rgba(255,193,7,0.9); }
#titan-warn span { display: block; margin-top: 4px; font-size: clamp(14px, 2.2vw, 20px); font-weight: 700; }
#titan-warn.out { animation: titan-out 0.6s ease-in forwards; }
@keyframes titan-shake { 0%,100% { margin-left: 0; } 25% { margin-left: -4px; } 75% { margin-left: 4px; } }
@keyframes titan-in { from { opacity: 0; transform: translateX(-50%) scale(1.6); } to { opacity: 1; transform: translateX(-50%) scale(1); } }
@keyframes titan-out { to { opacity: 0; transform: translateX(-50%) translateY(-30px) scale(0.9); } }
#titan-guide { position: fixed; left: 50%; top: calc(var(--aa-bottom, 0px) + 104px); transform: translateX(-50%); z-index: 30; pointer-events: none; display: flex; align-items: center; gap: 10px;
  padding: 6px 14px 6px 8px; border-radius: 999px; font: 700 14px Fredoka, 'Trebuchet MS', sans-serif; color: #fff8e1; white-space: nowrap;
  background: linear-gradient(180deg, rgba(70,50,20,0.88), rgba(40,28,10,0.88)); border: 2px solid #ffc107; box-shadow: 0 0 14px rgba(255,170,0,0.5); }
#titan-guide .tg-arrow { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle, #ffe082, #ff8f00); color: #4e2c00; font-size: 19px; transition: transform 0.1s linear; }
#titan-guide small { color: #ffd54f; font-weight: 600; }
body.mobile #titan-guide { font-size: 11px; top: calc(var(--aa-bottom, 0px) + 84px); }
body.in-bunker #titan-guide, body.in-bunker #titan-warn, body.in-rodeo #titan-guide { display: none; }
`;

export function createTitanEvent(ctx) {
  const { scene, camera, play, popup, announce } = ctx;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const guide = document.createElement('div');
  guide.id = 'titan-guide';
  guide.hidden = true;
  guide.innerHTML = '<span class="tg-arrow">⬆</span><span class="tg-text"></span>';
  document.body.appendChild(guide);
  const arrowEl = guide.querySelector('.tg-arrow');
  const textEl = guide.querySelector('.tg-text');

  // ---------- 物料 ----------
  const tex = titanTextures();
  // 裂紋發光圖（白線，物料染琥珀色）：打得越多，emissiveIntensity 越高 → 裂紋越光
  const crackTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    let s = 17;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    g.strokeStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    g.shadowColor = '#ffcc66';
    g.shadowBlur = 6;
    const branch = (x, y, a, len, w, depth) => {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        a += (r() - 0.5) * 0.9;
        x += Math.cos(a) * len / 5;
        y += Math.sin(a) * len / 5;
        g.lineTo(x, y);
      }
      g.stroke();
      if (depth > 0) for (let i = 0; i < 2; i++) branch(x, y, a + (r() - 0.5) * 1.6, len * 0.6, w * 0.6, depth - 1);
    };
    for (let i = 0; i < 7; i++) branch(r() * 256, r() * 256, r() * PI * 2, 70 + r() * 60, 3, 2);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const layerMat = (tint) => new THREE.MeshStandardMaterial({ color: tint, map: tex.map, emissiveMap: crackTex, emissive: 0xffa000, emissiveIntensity: 0.15, roughness: 0.9 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.7 });
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0xcfc8c0, map: tex.map, emissiveMap: tex.glow, emissive: 0xffb300, emissiveIntensity: 0.8, roughness: 0.9 });

  // ---------- 狀態 ----------
  let ev = null; // { key, endMs, site, phase, ... }
  let root = null; // 石陣 group（世界座標 = 地點）
  let beam = null;
  const debris = []; // 飛緊嘅石 { m, v, spin, life, ground, shrink }
  const puffs = []; // 塵 { s, v, life, max, grow }
  const myColliders = [];

  const now = () => Date.now();
  const left = () => (ev ? Math.max(0, (ev.endMs - now()) / 1000) : 0);
  const fmtT = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  // ---------- 光柱（好遠都見到）----------
  function buildBeam(site) {
    const g = new THREE.Group();
    const add = (r, h, color, op) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.3, h, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.position.y = h / 2;
      g.add(m);
      return m;
    };
    g.userData.outer = add(3.2, 160, 0xffa000, 0.16);
    g.userData.inner = add(1.1, 160, 0xffe082, 0.32);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4, 10, 48), new THREE.MeshBasicMaterial({ map: softDot(), color: 0xffb300, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -PI / 2;
    ring.position.y = 0.08;
    g.add(ring);
    g.userData.ring = ring;
    g.position.set(site.x, site.y, site.z);
    scene.add(g);
    return g;
  }

  // ---------- 石陣：3 層 ----------
  function buildFormation(site) {
    const g = new THREE.Group();
    g.position.set(site.x, site.y, site.z);
    const layers = [];
    // 第 1 層：外圈 7 嚿大圓石（向入面側）
    {
      const mat = layerMat(0xe2dcd4);
      const pieces = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2 + 0.3;
        const r = 7.2;
        const s = 1.8 + (i % 3) * 0.45;
        const m = new THREE.Mesh(rockGeo(1, 1.25, 0.95, 300 + i, 0.2), mat);
        m.scale.setScalar(s);
        m.position.set(Math.cos(a) * r, s * 0.95, Math.sin(a) * r);
        m.rotation.set((Math.random() - 0.5) * 0.4, a, (i % 2 ? 1 : -1) * 0.25);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
        // 細石圍住
        for (let k = 0; k < 2; k++) {
          const sm = new THREE.Mesh(rockGeo(1, 0.8, 1, 320 + i * 2 + k, 0.25), mat);
          sm.scale.setScalar(0.55 + k * 0.2);
          sm.position.set(Math.cos(a + 0.28 * (k ? 1 : -1)) * (r + 1.6), 0.4, Math.sin(a + 0.28 * (k ? 1 : -1)) * (r + 1.6));
          m.attach(sm);
        }
        pieces.push({ m, r: s * 1.05, x: m.position.x, z: m.position.z });
      }
      layers.push({ mat, pieces, hp: TITAN_LAYER_HITS[0], radius: 8.6, name: 'the boulder ring' });
    }
    // 第 2 層：6 支石峰（向中間斜，好似一座細山；頂有雪）
    {
      const mat = layerMat(0xd6cdc2);
      const pieces = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        const h = 9 + (i % 3) * 2;
        const m = new THREE.Mesh(peakGeo(1.7, h, 340 + i, 0.18), mat);
        const r = 4.4;
        m.position.set(Math.cos(a) * r, h * 0.42, Math.sin(a) * r);
        // 向中間斜
        m.rotation.set(Math.sin(a) * -0.28, 0, Math.cos(a) * 0.28);
        m.castShadow = true;
        m.receiveShadow = true;
        const cap = new THREE.Mesh(peakGeo(0.62, h * 0.28, 350 + i, 0.15), snowMat);
        cap.position.set(0.28, h * 0.37, 0);
        m.add(cap);
        g.add(m);
        pieces.push({ m, r: 1.6, x: m.position.x, z: m.position.z });
      }
      layers.push({ mat, pieces, hp: TITAN_LAYER_HITS[1], radius: 6, name: 'the stone peaks' });
    }
    // 第 3 層：中間個大石蛋（泰坦喺入面）
    {
      const mat = layerMat(0xc9c0b6);
      const m = new THREE.Mesh(rockGeo(3.3, 7.4, 3.3, 360, 0.12, 3), mat);
      m.position.set(0, 6.6, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      // 底一圈碎石
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * PI * 2;
        const sm = new THREE.Mesh(rockGeo(1, 0.7, 1, 370 + i, 0.25), mat);
        sm.scale.setScalar(0.9 + (i % 3) * 0.3);
        sm.position.set(Math.cos(a) * 3.1, -6.2, Math.sin(a) * 3.1);
        m.add(sm);
      }
      // 金礦水晶由石蛋凸出嚟
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xffa000, emissiveIntensity: 1.2, roughness: 0.3 });
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), gold);
        c.scale.set(0.7, 1.8, 0.7);
        c.position.set(Math.cos(a) * 3.1, (i - 3) * 1.6, Math.sin(a) * 3.1);
        c.lookAt(Math.cos(a) * 9, (i - 3) * 2.5, Math.sin(a) * 9);
        c.rotateX(PI / 2);
        m.add(c);
      }
      layers.push({ mat, pieces: [{ m, r: 3.4, x: 0, z: 0 }], hp: TITAN_LAYER_HITS[2], radius: 3.6, name: 'the Titan\'s stone shell', core: true });
    }
    // 地上發光裂縫（未衝出嚟之前都見到）
    const cracks = new THREE.Mesh(new THREE.CircleGeometry(10, 48), new THREE.MeshBasicMaterial({ map: crackTex, color: 0xffa000, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    cracks.rotation.x = -PI / 2;
    cracks.position.y = 0.06;
    g.add(cracks);
    // 石陣分開一個 group 嚟升降（地上裂縫唔郁）
    const rocks = new THREE.Group();
    for (const L of layers) for (const p of L.pieces) rocks.attach(p.m);
    g.add(rocks);
    scene.add(g);
    return { g, rocks, layers, cracks };
  }

  // ---------- 碎石、塵 ----------
  function spawnChunk(pos, dir, size = 0.35, speed = 6) {
    const m = new THREE.Mesh(rockGeo(1, 0.8, 1, 400 + Math.floor(Math.random() * 6), 0.3, 1), chunkMat);
    m.scale.setScalar(size * (0.6 + Math.random() * 0.8));
    m.position.copy(pos);
    m.castShadow = size > 0.6;
    scene.add(m);
    const v = new THREE.Vector3(dir.x + (Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 1.1, dir.z + (Math.random() - 0.5) * 1.2).normalize().multiplyScalar(speed * (0.6 + Math.random() * 0.7));
    debris.push({ m, v, spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), life: 3 + Math.random(), ground: ev?.site.y ?? 0, own: true });
  }
  function flingPiece(obj, dir, speed = 8) {
    // 成嚿石飛走（由石陣拎出嚟放落 scene，保留世界位置）
    scene.attach(obj);
    const v = new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(speed * (0.7 + Math.random() * 0.5));
    v.y = 6 + Math.random() * 4;
    debris.push({ m: obj, v, spin: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3), life: 3.2, ground: ev?.site.y ?? 0, own: false });
  }
  const dustMats = [];
  function puff(pos, size = 2, n = 1, color = 0xcbb89a) {
    for (let i = 0; i < n; i++) {
      let mat = dustMats.pop();
      if (!mat) mat = new THREE.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false });
      mat.color.set(color);
      mat.opacity = 0.65;
      const s = new THREE.Sprite(mat);
      s.position.set(pos.x + (Math.random() - 0.5) * size, pos.y + Math.random() * size * 0.4, pos.z + (Math.random() - 0.5) * size);
      s.scale.setScalar(size * (0.6 + Math.random() * 0.5));
      scene.add(s);
      puffs.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.8 + Math.random(), (Math.random() - 0.5) * 1.5), life: 0, max: 1.4 + Math.random() * 0.8, grow: size * 0.9 });
    }
  }
  function updateFx(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      d.v.y -= 22 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.spin.x * dt;
      d.m.rotation.y += d.spin.y * dt;
      d.m.rotation.z += d.spin.z * dt;
      if (d.m.position.y < d.ground + 0.2 && d.v.y < 0) {
        d.m.position.y = d.ground + 0.2;
        d.v.y *= -0.3;
        d.v.x *= 0.6;
        d.v.z *= 0.6;
        d.spin.multiplyScalar(0.6);
        if (!d.landed && !d.own) {
          d.landed = true;
          puff(d.m.position, 3, 3);
        }
      }
      if (d.life < 0.8) d.m.scale.multiplyScalar(Math.max(0, 1 - dt * 4));
      if (d.life <= 0) {
        d.m.removeFromParent();
        debris.splice(i, 1);
      }
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      const k = p.life / p.max;
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.addScalar(p.grow * dt);
      p.s.material.opacity = 0.65 * (1 - k);
      if (k >= 1) {
        p.s.removeFromParent();
        dustMats.push(p.s.material);
        puffs.splice(i, 1);
      }
    }
  }

  // ---------- 撞嘢 ----------
  function setColliders(layer, pos) {
    clearColliders();
    if (!ctx.colliders || !layer) return;
    for (const p of layer.pieces) {
      if (p.gone) continue;
      const wx = ev.site.x + p.x, wz = ev.site.z + p.z;
      if (pos && Math.hypot(pos.x - wx, pos.z - wz) < p.r + 0.8) continue; // 企咗喺入面就唔好困住佢
      const c = { x: wx, z: wz, r: p.r };
      ctx.colliders.push(c);
      myColliders.push(c);
    }
  }
  function clearColliders() {
    if (!ctx.colliders) return;
    for (const c of myColliders) {
      const i = ctx.colliders.indexOf(c);
      if (i >= 0) ctx.colliders.splice(i, 1);
    }
    myColliders.length = 0;
  }

  // ---------- 開始／停 ----------
  function cleanup() {
    clearColliders();
    root?.g.removeFromParent();
    root = null;
    beam?.removeFromParent();
    beam = null;
    if (ev?.titan) ev.titan.removeFromParent();
    guide.hidden = true;
  }
  function start(endMs = now() + TITAN_EVENT_SECONDS * 1000, key = `titan-${now()}`, { quiet = false } = {}) {
    if (ev && ev.key === key) return; // 已經開咗（Admin Abuse reload 補返）
    cleanup();
    const site = titanSite();
    site.y = site.y ?? groundAt(site.x, site.z, 200);
    const done = state.titanPeaks?.key === key && state.titanPeaks.done;
    ev = { key, endMs, site, phase: done ? 'done' : 'buried', t: 0, layer: 0, hits: 0, shake: 0, cool: 0 };
    if (!done) {
      state.titanPeaks = { key, done: false };
      save();
      root = buildFormation(site);
      root.rocks.position.y = -16; // 喺地底等你行近
      root.rocks.visible = false;
      beam = buildBeam(site);
    }
    guide.hidden = false;
    if (!quiet && !done) warn(site);
  }
  function warn(site) {
    const name = biomeName(site.biome);
    document.getElementById('titan-warn')?.remove();
    const el = document.createElement('div');
    el.id = 'titan-warn';
    el.innerHTML = `<b>⚠️ TITAN PEAKS ⚠️</b><span>The ground is shaking in 🏔️ ${name}!<br>Go there and smash the golden rocks!</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 5200);
    setTimeout(() => el.remove(), 5900);
    play('alarm');
    setTimeout(() => play('titanRise'), 400);
    ctx.say?.(`⚠️ TITAN PEAKS in ${name}! Go there!`, 6);
    setTimeout(() => ctx.say?.('Smash through the rocks to wake up the MOUNTAIN TITAN! 🗿', 5), 6500);
  }
  function stop(reason = 'end') {
    if (!ev) return;
    const was = ev.phase;
    if (root && ev.phase !== 'done' && ev.phase !== 'sinking') {
      ev.phase = 'sinking';
      ev.t = 0;
      clearColliders();
      if (reason === 'end' && was !== 'buried') popup('🏔️ Titan Peaks is over... the Titan went back to sleep 💤');
      return;
    }
    cleanup();
    ev = null;
  }

  // ---------- 打石 ----------
  const near = (pos) => ev && root && Math.hypot(pos.x - ev.site.x, pos.z - ev.site.z) < (root.layers[ev.layer]?.radius ?? 0) + 3.2;
  const canHit = (pos) => ev?.phase === 'locked' && near(pos);
  function hit(pos) {
    if (!canHit(pos) || performance.now() < ev.cool) return false;
    ev.cool = performance.now() + 110; // 真時間（慢機都唔會打唔到）
    const L = root.layers[ev.layer];
    ev.hits++;
    const frac = ev.hits / L.hp;
    L.mat.emissiveIntensity = 0.15 + frac * 2.6;
    // 揀最近玩家嗰嚿（未爆嘅）
    const live = L.pieces.filter((p) => !p.gone);
    const wp = (p) => new THREE.Vector3(ev.site.x + p.x, ev.site.y, ev.site.z + p.z);
    live.sort((a, b) => wp(a).distanceTo(pos) - wp(b).distanceTo(pos));
    const target = live[0];
    target.shake = 0.25;
    // 碎石由嗰嚿石向住玩家飛
    const from = wp(target);
    const dir = new THREE.Vector3(pos.x - from.x, 0, pos.z - from.z).normalize();
    from.y = ev.site.y + Math.min(4, pos.y - ev.site.y);
    from.addScaledVector(dir, target.r * 0.9);
    for (let i = 0; i < 4; i++) spawnChunk(from, dir, 0.3, 7);
    puff(from, 1.6, 2);
    play('titanHit');
    // 每層嘅石一嚿嚿爆：打到夠份就爆最近嗰嚿
    const shouldGone = Math.floor(frac * L.pieces.length + 1e-6);
    const goneNow = L.pieces.filter((p) => p.gone).length;
    if (!L.core && shouldGone > goneNow && live.length) breakPiece(target, dir);
    if (ev.hits >= L.hp) {
      if (L.core) awaken(pos);
      else {
        for (const p of L.pieces) if (!p.gone) breakPiece(p, new THREE.Vector3(p.x, 0, p.z));
        ev.layer++;
        ev.hits = 0;
        setColliders(root.layers[ev.layer], pos);
        announce(ev.layer === 1 ? '💥 The boulder ring is broken! Smash the stone peaks!' : '💥 The peaks are down! Crack the Titan\'s stone shell!');
        play('tierUp');
      }
    } else if (ev.hits % 5 === 0) popup(`⛏️ ${L.hp - ev.hits} more hits!`);
    return true;
  }
  function breakPiece(p, dir) {
    p.gone = true;
    const w = new THREE.Vector3();
    p.m.getWorldPosition(w);
    const out = new THREE.Vector3(w.x - ev.site.x, 0, w.z - ev.site.z);
    if (out.lengthSq() < 0.01) out.copy(dir);
    flingPiece(p.m, out, 7);
    for (let i = 0; i < 6; i++) spawnChunk(w, out.clone().normalize(), 0.5, 9);
    puff(w, 3.5, 4);
    play('titanBreak');
    // 撞嘢都拎走
    const c = myColliders.find((c) => Math.abs(c.x - (ev.site.x + p.x)) < 0.01 && Math.abs(c.z - (ev.site.z + p.z)) < 0.01);
    if (c) {
      ctx.colliders.splice(ctx.colliders.indexOf(c), 1);
      myColliders.splice(myColliders.indexOf(c), 1);
    }
  }

  // ---------- 醒嚟動畫 ----------
  let crust = [];
  function awaken(pos) {
    ev.phase = 'awaken';
    ev.t = 0;
    clearColliders();
    const core = root.layers[2].pieces[0];
    core.gone = true;
    const w = new THREE.Vector3(ev.site.x, ev.site.y + 6, ev.site.z);
    // 石蛋爆開：碎成好多嚿
    core.m.removeFromParent();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * PI * 2;
      const p = w.clone().add(new THREE.Vector3(Math.cos(a) * 2.5, (Math.random() - 0.5) * 9, Math.sin(a) * 2.5));
      spawnChunk(p, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0.9, 10);
    }
    puff(w, 6, 10);
    play('boom');
    play('titanBreak');
    ctx.flash?.();
    // 泰坦（大隻，一身石殼，未發光）
    const titan = buildMountainTitanModel();
    titan.userData.setAwake(0);
    titan.position.set(ev.site.x, ev.site.y, ev.site.z);
    titan.rotation.y = Math.atan2(-(pos.x - ev.site.x), -(pos.z - ev.site.z)); // 面向玩家
    scene.add(titan);
    ev.titan = titan;
    // 石殼：一嚿嚿黐住佢個身
    crust = [];
    const H = titan.userData.height;
    for (let i = 0; i < 30; i++) {
      const y = 0.8 + (i / 30) * (H * 0.82);
      const a = i * 2.39996;
      const rad = y < H * 0.33 ? 2.1 : y < H * 0.75 ? 3.1 : 1.8;
      const m = new THREE.Mesh(rockGeo(1, 0.85, 1, 420 + (i % 8), 0.22), root.layers[2].mat);
      m.scale.setScalar(1.1 + Math.random() * 0.8);
      m.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
      titan.add(m);
      crust.push(m);
    }
    // 轉身望住佢
    const dx = ev.site.x - pos.x, dz = ev.site.z - pos.z;
    camera.rotation.set(0.28, Math.atan2(-dx, -dz), 0, 'YXZ');
    announce('🌋 The stone shell cracked open...');
    play('titanRise');
  }

  // ---------- 俾寵物 ----------
  function givePet() {
    const info = findAnimal(MOUNTAIN_TITAN);
    if (!info) return null;
    const pet = { name: MOUNTAIN_TITAN, biome: info.biome, rarity: info.rarity || 'Legendary', onPlot: false, kg: randomKg(info) };
    itemMoney(pet); // 即刻抽 $/秒（存喺 pet.money）
    state.pets.push(pet);
    let reward = 0;
    state.indexFound ??= [];
    if (!state.indexFound.includes(MOUNTAIN_TITAN)) {
      state.indexFound.push(MOUNTAIN_TITAN);
      reward = INDEX_NEW_SPECIES_REWARD[info.biome] || 0;
      state.money += reward;
    }
    save(); // → markNewPets()：新寵物要先入 Happy Machine
    ctx.renderHotbar?.();
    return { pet, reward };
  }
  function finish() {
    const got = givePet();
    state.titanPeaks = { key: ev.key, done: true };
    save();
    ev.phase = 'done';
    if (got) {
      announce(`🗿 MOUNTAIN TITAN (ETERNAL) joined you! $${short(itemMoney(got.pet))}/sec`);
      play('rescue');
      setTimeout(() => popup(`⚙️ Put your Mountain Titan in a Happy Machine at the Hub first!${got.reward ? ` 📖 New in the Index: +$${short(got.reward)}` : ''}`), 2200);
      ctx.say?.('GG! You woke up the MOUNTAIN TITAN! 🗿⛰️', 5);
    }
    ctx.onPet?.(got?.pet);
  }

  // ---------- 每格 ----------
  const fwd = new THREE.Vector3();
  function update(dt, pos) {
    updateFx(dt);
    if (!ev) return;
    const tLeft = left();
    if (tLeft <= 0 && ev.phase !== 'sinking' && ev.phase !== 'awaken') {
      if (ev.phase === 'done') {
        cleanup();
        ev = null;
        return;
      }
      stop('end');
    }
    ev.t += dt;
    const site = ev.site;
    const dist = Math.hypot(pos.x - site.x, pos.z - site.z);

    // 光柱閃
    if (beam) {
      const k = 0.5 + 0.5 * Math.sin(ev.t * 2.5);
      beam.userData.outer.material.opacity = 0.12 + k * 0.08;
      beam.userData.inner.material.opacity = 0.25 + k * 0.15;
      beam.userData.ring.rotation.z += dt * 0.4;
      beam.visible = ev.phase === 'buried' || ev.phase === 'rising' || ev.phase === 'locked';
    }
    if (root) root.cracks.material.opacity = 0.55 + 0.3 * Math.sin(ev.t * 3);

    if (ev.phase === 'buried' && dist < TITAN_RISE_DISTANCE) {
      ev.phase = 'rising';
      ev.t = 0;
      root.rocks.visible = true;
      play('titanRise');
      play('rumble');
      announce('🏔️ The rocks are breaking through the ground!');
    }
    if (ev.phase === 'rising') {
      const k = Math.min(1, ev.t / 3.6);
      const e = 1 - Math.pow(1 - k, 3);
      root.rocks.position.set((Math.random() - 0.5) * 0.25 * (1 - k), -16 * (1 - e) + Math.sin(k * PI) * 0.6, (Math.random() - 0.5) * 0.25 * (1 - k));
      if (Math.random() < dt * 14) {
        const a = Math.random() * PI * 2;
        const r = 2 + Math.random() * 8;
        puff(new THREE.Vector3(site.x + Math.cos(a) * r, site.y, site.z + Math.sin(a) * r), 3.2, 1);
        if (Math.random() < 0.5) spawnChunk(new THREE.Vector3(site.x + Math.cos(a) * r, site.y + 0.3, site.z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0.4, 6);
      }
      if (k >= 1) {
        ev.phase = 'locked';
        root.rocks.position.set(0, 0, 0);
        setColliders(root.layers[0], pos);
        play('slam');
        puff(new THREE.Vector3(site.x, site.y, site.z), 9, 8);
        popup('⛏️ Press E or click to SMASH the rocks!');
      }
    }
    if (ev.phase === 'locked' && root) {
      for (const L of root.layers) for (const p of L.pieces) {
        if (!p.shake || p.gone) continue;
        p.shake = Math.max(0, p.shake - dt);
        const j = p.shake * 0.5;
        p.m.position.x = p.x + (Math.random() - 0.5) * j;
        p.m.position.z = p.z + (Math.random() - 0.5) * j;
        if (!p.shake) p.m.position.set(p.x, p.m.position.y, p.z);
      }
      // 打緊嘅層：裂紋慢慢「呼吸」
      const L = root.layers[ev.layer];
      if (L) L.mat.emissiveIntensity = 0.15 + (ev.hits / L.hp) * 2.6 + Math.sin(ev.t * 6) * 0.15 * (ev.hits / L.hp);
    }
    if (ev.phase === 'awaken' && ev.titan) {
      const t = ev.t;
      const T = ev.titan;
      // 0–2.6 秒：眼慢慢亮、身震；2.6：石殼跌晒、吼；6.2：縮細變光 → 寵物
      T.userData.setAwake(Math.min(1, Math.max(0, (t - 0.6) / 2)));
      T.position.x = site.x + (t < 2.6 ? (Math.random() - 0.5) * 0.12 * (t / 2.6) : 0);
      if (t >= 2.6 && !ev.roared) {
        ev.roared = true;
        for (const c of crust) {
          const w = new THREE.Vector3();
          c.getWorldPosition(w);
          scene.attach(c);
          debris.push({ m: c, v: new THREE.Vector3(w.x - site.x, 1.5, w.z - site.z).normalize().multiplyScalar(4 + Math.random() * 3), spin: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3), life: 3, ground: site.y, own: false });
        }
        crust = [];
        T.userData.roarNow();
        play('titanRoar');
        play('slam');
        puff(new THREE.Vector3(site.x, site.y, site.z), 10, 10);
        announce('⛰️ THE MOUNTAIN TITAN AWAKENS! ⛰️');
      }
      if (t > 6.2) {
        const k = Math.min(1, (t - 6.2) / 0.9);
        T.scale.setScalar(Math.max(0.001, 1 - k * k));
        T.position.y = site.y + k * 4;
        if (k >= 1 && !ev.given) {
          ev.given = true;
          T.removeFromParent();
          ev.titan = null;
          for (let i = 0; i < 12; i++) puff(new THREE.Vector3(site.x, site.y + 4, site.z), 2.5, 1, 0xffd54f);
          ctx.flash?.();
          play('crystal');
          root?.g.removeFromParent();
          root = null;
          beam?.removeFromParent();
          beam = null;
          finish();
        }
      }
      ev.titan?.userData.animate(performance.now() / 1000, 0);
    }
    if (ev.phase === 'sinking') {
      const k = Math.min(1, ev.t / 2.5);
      if (root) root.rocks.position.y = -16 * k * k + (Math.random() - 0.5) * 0.2;
      if (beam) beam.visible = false;
      if (k >= 1) {
        cleanup();
        ev = null;
        return;
      }
    }

    // 指路牌
    if (!guide.hidden) {
      if (ev.phase === 'done') {
        textEl.innerHTML = `✅ You woke the Mountain Titan! <small>${fmtT(tLeft)}</small>`;
        arrowEl.style.transform = '';
        arrowEl.textContent = '🗿';
      } else if (ev.phase === 'sinking') guide.hidden = true;
      else {
        camera.getWorldDirection(fwd);
        const tx = site.x - pos.x, tz = site.z - pos.z;
        const l = Math.hypot(tx, tz) || 1;
        const fl = Math.hypot(fwd.x, fwd.z) || 1;
        const ang = Math.atan2((fwd.x / fl) * (tz / l) - (fwd.z / fl) * (tx / l), (fwd.x / fl) * (tx / l) + (fwd.z / fl) * (tz / l));
        arrowEl.textContent = '⬆';
        arrowEl.style.transform = `rotate(${(ang * 180) / PI}deg)`;
        const L = root?.layers[ev.layer];
        const what = ev.phase === 'locked' && dist < 25 ? `Smash ${L?.name} (${ev.layer + 1}/3) · ${L ? L.hp - ev.hits : 0} hits left` : ev.phase === 'awaken' ? 'The Titan is waking up!' : `${biomeName(site.biome)} · ${Math.round(dist)} m`;
        textEl.innerHTML = `🏔️ TITAN PEAKS · ${what} <small>${fmtT(tLeft)}</small>`;
      }
    }
  }

  function interaction(pos) {
    if (!ev || ev.phase !== 'locked' || !near(pos)) return null;
    const L = root.layers[ev.layer];
    return { prompt: `<kbd>E</kbd> / Click: SMASH ${L.name}! ⛏️ (${ev.layer + 1}/3 · ${L.hp - ev.hits} hits left)`, action: () => hit(pos) };
  }
  // 撳滑鼠：喺石陣隔籬就打石（main.js 嘅 mousedown 叫，true = 用咗）
  const click = (pos) => hit(pos);

  const api = {
    start, stop, update, interaction, click, givePet,
    get active() { return !!ev && ev.phase !== 'sinking'; },
    get site() { return ev?.site || titanSite(); },
    debug: {
      start: (sec = TITAN_EVENT_SECONDS) => start(now() + sec * 1000, `admin-${now()}`),
      rise: () => { if (ev?.phase === 'buried') { ev.phase = 'rising'; ev.t = 0; root.rocks.visible = true; play('titanRise'); } },
      smash: () => { // 即刻打爛晒（醒嚟動畫照播）
        if (!ev || !root) return;
        if (ev.phase === 'buried' || ev.phase === 'rising') { ev.phase = 'locked'; root.rocks.visible = true; root.rocks.position.set(0, 0, 0); }
        const p = new THREE.Vector3(ev.site.x, ev.site.y + 1.6, ev.site.z + 12);
        while (ev.phase === 'locked') { ev.cool = 0; hit(p.set(ev.site.x, ev.site.y + 1.6, ev.site.z + (root.layers[ev.layer]?.radius ?? 3) + 2)); }
      },
      finish: () => givePet(),
      status: () => (ev ? { key: ev.key, phase: ev.phase, layer: ev.layer, hits: ev.hits, left: Math.round(left()), site: ev.site } : null),
      stop: () => stop('admin'),
    },
  };
  return api;
}
