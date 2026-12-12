// 📢 Admin Abuse 世界嘢（Issue #31）：天氣 + 地上執得嘅嘢
//   🌌 Cosmic Weather：天空變紫、身邊有閃閃星星；呢段時間出嘅野生動物有 COSMIC_WEATHER_CHANCE% 機會係 🌌 COSMIC（animals.js 讀 aaWeather.cosmic）
//   🌸 Blossom Weather：粉紅花瓣跌落嚟；Hub 出 6 棵櫻花樹，行過（撞落去）= 👑 Royal Chest（每棵一次）
//   ⭐ Starfall Heights（Issue #38，12-13 Admin Abuse）：成個天變星空 + 流星（aaStarfall.js）；新出嘅野生動物有 STARFALL_WILD_CHANCE% 係 🌟 STARFALL
//   🌸 Super Santa：Santa Parade 嘅禮物變做一疊 5–100 🌸 Snowy Petals（winterEvent.js 讀 aaWeather.superSanta）
//   🎁 Giant Present（Hub）：100 🌸 + ❄️ Yeti Cub + $100M + 500 🍭
//   🤠 5 粒 Tame Shard（森林）、🎁 10 份 Golden Present（Hub，唔會開到 Reindeer）
// 執咗嘅記喺 state.aa.got（reload 唔會再出）；Admin Abuse 完咗全部收走
// adminAbuse.js 嘅 handlers 叫：weather(kind, endMs)、spawnPickups(kind, step)

import * as THREE from 'three';
import { state, save } from './state.js';
import { aaWeather } from './aaBoost.js';
import { HUB } from './hubShape.js';
import { biomeRect } from './world.js';
import { createStarfallSky, applyStarfallSky } from './aaStarfall.js'; // ⭐ Issue #38：Starfall Heights 星空

// ---- 模型 ----
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
function sakuraTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3, 0.6), mat(0x5d4037));
  trunk.position.y = 1.5;
  g.add(trunk);
  const pinks = [0xf8bbd0, 0xf48fb1, 0xfce4ec, 0xf06292];
  const blocks = [[0, 3.6, 0, 3], [1.2, 3.2, 0.4, 1.8], [-1.1, 3.3, -0.3, 1.9], [0.3, 4.6, -0.6, 1.8], [-0.4, 3.0, 1.1, 1.6], [0.6, 3.4, -1.2, 1.5]];
  blocks.forEach(([x, y, z, s], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), glow(pinks[i % pinks.length], 0.25));
    b.position.set(x, y, z);
    g.add(b);
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2, 2.4, 32), new THREE.MeshBasicMaterial({ color: 0xff80ab, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}
function presentBox(size, color, ribbon) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.85, size), mat(color, { roughness: 0.45 }));
  b.position.y = size * 0.425;
  g.add(b);
  const rib = glow(ribbon, 0.5);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(size * 1.03, size * 0.87, size * 0.18), rib);
  r1.position.y = size * 0.425;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.18, size * 0.87, size * 1.03), rib);
  r2.position.y = size * 0.425;
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(size * 0.12, size * 0.04, 40, 6), rib);
  bow.position.y = size * 0.9;
  g.add(r1, r2, bow);
  return g;
}
function shardModel() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0).scale(0.6, 1.2, 0.6), glow(0xffa726, 1.3));
  c.position.y = 1;
  g.add(c);
  return g;
}
function beam(color, h = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, h, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = h / 2;
  return m;
}

// 天上嘅粒子（跟住鏡頭）
function skyParticles(n, color, size, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 80, Math.random() * 30, (Math.random() - 0.5) * 80], i * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  pts.frustumCulled = false;
  pts.visible = false;
  return { pts, pos, n };
}

const COSMIC_TOP = new THREE.Color(0x1a0538);
const COSMIC_LOW = new THREE.Color(0x5e35b1);
const BLOSSOM_LOW = new THREE.Color(0xffc1e3);

// ctx：{ scene, camera, play, popup, announce, isWalkable, giveWinterReward, addGear, renderHotbar, rescue, addCosmic(w) }
export function createAaWorld(ctx) {
  const { scene, camera } = ctx;
  const ends = {}; // 天氣 → 幾時完（毫秒）
  const evEnds = {}; // 平時隨機天氣（events.js）
  const pickups = []; // { id, kind, group, x, z, r, onPick }
  const k = { cosmic: 0, blossom: 0, starfall: 0 };
  const starSky = createStarfallSky(scene, camera, ctx.ambience); // ⭐
  const stars = skyParticles(260, 0xd1c4e9, 0.35, true);
  const petals = skyParticles(220, 0xf48fb1, 0.3, false);
  scene.add(stars.pts, petals.pts);

  // 執過嘅記錄：Admin Abuse 嘅記喺 state.aa.got；平時隨機天氣（id 'ev-…'，Issue #33）記喺 state.weatherGot（最多 60 個）
  const isEv = (id) => id.startsWith('ev-');
  const got = (id) => (isEv(id) ? (state.weatherGot ??= []) : (state.aa.got ??= []));
  const has = (id) => (isEv(id) ? (state.weatherGot || []).includes(id) : !!state.aa && got(id).includes(id));
  function mark(id) {
    const list = got(id);
    list.push(id);
    if (isEv(id) && list.length > 60) list.splice(0, list.length - 60);
    save();
  }

  function randomSpot(rect, tries = 40, used = []) {
    for (let t = 0; t < tries; t++) {
      const x = rect.minX + Math.random() * (rect.maxX - rect.minX);
      const z = rect.minZ + Math.random() * (rect.maxZ - rect.minZ);
      if (ctx.isWalkable && !ctx.isWalkable(x, z, 1.2)) continue;
      if (used.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue;
      return { x, z };
    }
    return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 };
  }
  const hubRect = () => ({ minX: HUB.cx - HUB.r * 0.75, maxX: HUB.cx + HUB.r * 0.75, minZ: HUB.cz - HUB.r * 0.75, maxZ: HUB.cz + HUB.r * 0.75 });
  const inHubCircle = (p) => Math.hypot(p.x - HUB.cx, p.z - HUB.cz) < HUB.r * 0.8;
  function hubSpot(used) {
    for (let t = 0; t < 10; t++) {
      const p = randomSpot(hubRect(), 40, used);
      if (inHubCircle(p)) return p;
    }
    return { x: HUB.cx, z: HUB.cz };
  }

  function addPickup(id, kind, group, x, z, r, onPick, until = Infinity) {
    if (has(id) || pickups.some((p) => p.id === id)) return;
    group.position.set(x, 0, z);
    scene.add(group);
    pickups.push({ id, kind, group, x, z, r, onPick, until, spin: group.children[0] });
  }
  function removePickup(p) {
    scene.remove(p.group);
    pickups.splice(pickups.indexOf(p), 1);
  }

  // 固定位置（同一場 Admin Abuse reload 之後都喺同一個位）
  let seed = 1;
  const seeded = (s) => {
    seed = [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0), 7) || 1;
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  };
  function withSeed(s, fn) {
    const real = Math.random;
    Math.random = seeded(s);
    try {
      return fn();
    } finally {
      Math.random = real;
    }
  }

  const api = {
    // source：'aa'（Admin Abuse，完咗就收）或者 'ev'（平時隨機天氣，Issue #33）
    weather(kind, endMs, source = 'aa') {
      const map = source === 'ev' ? evEnds : ends;
      map[kind] = Math.max(map[kind] || 0, endMs);
      if (kind === 'cosmic') {
        // 而家喺度嘅野生動物都擲一次骰
        for (const w of ctx.rescue.wild) if (!w.mutation?.includes?.('cosmic') && Math.random() * 100 < ctx.cosmicChance) ctx.addCosmic(w);
      }
      if (kind === 'starfall' && ctx.addStarfall) {
        for (const w of ctx.rescue.wild) if (!w.mutation?.includes?.('starfall') && Math.random() * 100 < ctx.starfallChance) ctx.addStarfall(w);
      }
    },
    // kind：'blossom'（櫻花樹）、'present'（巨型禮物）、'tameShards'、'goldPresents'；s = 劇本 step（用 s.i 做 id）；untilMs：幾時收（櫻花樹跟天氣）
    spawnPickups(kind, s, untilMs = Infinity, tagOverride = null) {
      const tag = tagOverride || `${state.aa.key}-${s.i}`;
      withSeed(tag, () => {
        const used = [];
        if (kind === 'blossom') {
          for (let i = 0; i < 6; i++) {
            const p = hubSpot(used);
            used.push(p);
            const tree = sakuraTree();
            addPickup(`${tag}-t${i}`, kind, tree, p.x, p.z, 2.6, () => {
              ctx.giveWinterReward({ gear: 'royalChest', n: 1 });
              ctx.renderHotbar?.();
              ctx.popup('🌸 You ran over a Sakura tree: +1 👑 Royal Chest (in your 🎒 Gears)!');
              ctx.play?.('magic');
            }, untilMs);
          }
        } else if (kind === 'present') {
          const p = { x: HUB.cx, z: HUB.cz + HUB.r * 0.35 };
          const g = presentBox(4, 0xc62828, 0xffd54f);
          g.add(beam(0xffd54f, 30));
          addPickup(`${tag}-gp`, kind, g, p.x, p.z, 3.6, () => {
            // Issue #39：每場劇本可以有自己嘅獎品（s.rewards／s.money／s.text）；冇就用 12-06 嗰份
            const rewards = s.rewards || [{ petals: 100 }, { pet: 'Yeti Cub' }, { canes: 500 }];
            const lines = rewards.map((r) => ctx.giveWinterReward(r));
            state.money += s.money ?? 100e6;
            ctx.renderHotbar?.();
            ctx.announce(`🎁 GIANT PRESENT! ${s.text || '+$100M, a Yeti Cub, 100 🌸 and 500 🍭'}!`);
            lines.forEach((l, i) => setTimeout(() => ctx.popup(l), 600 * (i + 1)));
            ctx.play?.('upgrade');
          });
        } else if (kind === 'tameShards') {
          const rect = biomeRect(0);
          for (let i = 0; i < (s.count || 5); i++) {
            const p = randomSpot({ minX: rect.minX + 3, maxX: rect.maxX - 3, minZ: rect.minZ + 6, maxZ: rect.maxZ - 6 }, 40, used);
            used.push(p);
            const g = shardModel();
            g.add(beam(0xffa726, 14));
            addPickup(`${tag}-s${i}`, kind, g, p.x, p.z, 1.8, () => {
              ctx.addGear('shard_tame', 1);
              ctx.renderHotbar?.();
              ctx.popup('🤠 +1 Tame Shard (in your 🎒 Gears)!');
              ctx.play?.('crystal');
            });
          }
        } else if (kind === 'goldPresents') {
          for (let i = 0; i < (s.count || 10); i++) {
            const p = hubSpot(used);
            used.push(p);
            const g = presentBox(1, 0xffc400, 0xfff8e1);
            g.add(beam(0xffd740, 12));
            addPickup(`${tag}-g${i}`, kind, g, p.x, p.z, 1.6, () => {
              ctx.popup(`🎁 Golden Present: ${ctx.openGolden()}`);
              ctx.play?.('ding');
            });
          }
        }
      });
    },
    update(dt, time, pos, aaActive) {
      const now = Date.now();
      if (!aaActive) {
        for (const kk in ends) delete ends[kk];
        for (const p of [...pickups]) if (!isEv(p.id)) removePickup(p); // 平時天氣嘅櫻花樹唔收
      }
      aaWeather.cosmic = Math.max(ends.cosmic || 0, evEnds.cosmic || 0) > now;
      aaWeather.blossom = Math.max(ends.blossom || 0, evEnds.blossom || 0) > now;
      aaWeather.superSanta = (ends.superSanta || 0) > now;
      aaWeather.starfall = Math.max(ends.starfall || 0, evEnds.starfall || 0) > now;
      for (const kk of ['cosmic', 'blossom', 'starfall']) k[kk] += ((aaWeather[kk] ? 1 : 0) - k[kk]) * Math.min(1, dt * 0.8);
      starSky.update(dt, time, k.starfall); // ⭐
      // 粒子跟住鏡頭
      const c = camera.position;
      stars.pts.visible = k.cosmic > 0.01;
      if (stars.pts.visible) {
        stars.pts.position.set(c.x, c.y - 5, c.z);
        stars.pts.material.opacity = 0.9 * k.cosmic * (0.7 + 0.3 * Math.sin(time * 3));
        stars.pts.rotation.y = time * 0.02;
      }
      petals.pts.visible = k.blossom > 0.01;
      if (petals.pts.visible) {
        petals.pts.position.set(c.x, c.y - 8, c.z);
        petals.pts.material.opacity = 0.9 * k.blossom;
        const P = petals.pos;
        for (let i = 0; i < petals.n; i++) {
          P[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.3);
          P[i * 3] += Math.sin(time * 1.5 + i) * dt * 0.8;
          if (P[i * 3 + 1] < 0) P[i * 3 + 1] += 30;
        }
        petals.pts.geometry.attributes.position.needsUpdate = true;
      }
      // 地上嘅嘢：轉 + 執
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        if (now > p.until) {
          removePickup(p);
          continue;
        }
        if (p.kind !== 'blossom' && p.spin) p.spin.rotation.y = time * 1.5;
        if (p.group.userData.ring) p.group.userData.ring.material.opacity = 0.45 + 0.3 * Math.sin(time * 4);
        if (Math.hypot(pos.x - p.x, pos.z - p.z) < p.r) {
          mark(p.id);
          removePickup(p);
          p.onPick();
        }
      }
    },
    // 天空顏色（main.js 喺其他天空之後叫）
    applySky(skyU, hemi, sun) {
      applyStarfallSky(k.starfall, scene, skyU, hemi, sun); // ⭐ Starfall Heights
      if (k.cosmic > 0.001) {
        scene.background.lerp(COSMIC_LOW, k.cosmic * 0.45);
        scene.fog.color.copy(scene.background);
        skyU.bottom.value.copy(scene.background);
        skyU.top.value.lerp(COSMIC_TOP, k.cosmic * 0.75);
      }
      if (k.blossom > 0.001) {
        scene.background.lerp(BLOSSOM_LOW, k.blossom * 0.3);
        scene.fog.color.copy(scene.background);
        skyU.bottom.value.copy(scene.background);
      }
    },
    get pickups() { return pickups; },
    // 即刻收晒 Admin Abuse 天氣（地圖崩塌嗰陣）
    clearWeather() {
      for (const kk in ends) delete ends[kk];
    },
  };
  return api;
}
