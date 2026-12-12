// 👾 The Wilderness 冰怪 + 👑 召喚 Boss（Issue #38 第 4 階段）
// 小朋友：「the bosses and monsters need more details and better fight animations … make them look cool」
//   → 每一招都有預警：地上紅圈／紅扇形／紅長條慢慢填滿 + 身後紅光暈（2026-12-10 唔再成隻變紅），之後先打；
//     Boss v2（wildBosses.js）：出招三拍、壓扁 / 拉長、💫 短時間打太多下會企唔穩、😡 一半血變身（縮埋 → 爆光 → 吼）、
//     輸咗跪低 → 零件一件件甩 → 爆開（真係佢身上嘅零件飛出去）；
//     冰怪會撲（跳起）、震地、掟雪球；打中 = 閃白 + 彈後 + 企唔穩（向後仰）；打散 = 碎冰（一舊舊冰飛開、彈下、縮細消失）。
// 冰怪模型：src/bunker/monsterModels.js（Snowy City 嗰批）；Boss 模型：wildModels.js；數值：src/data/wilderness.js
//
// const F = createWildFoes(scene, { play, fx, map, pop })
//   F.spawnMonster(entry, x, z)            // entry = WILD_MONSTERS 入面一個
//   F.bossSpot(px, pz) → { x, z }         // Boss 出場位：祭壇前面、你望得到（唔會企喺祭壇後面）
//   F.spawnBoss(kind, spot)
//   F.light = { on, x, y, z, k, kind }     // Boss 自己嘅光（wilderness.js 用 playerLight 畫；變身 / 輸咗爆光）
//   F.update(dt, time, P) → events         // P = { x, y, z, vx, vz, ground }
//     events：{ type: 'hurt', dmg, kx, kz, what, big } | { type: 'dead', x, y, z, f } | { type: 'bossDead', x, y, z } | { type: 'enrage' } | { type: 'shake', k }
//   F.hit(px, py, pz, dx, dz, weapon) → [{ f, dmg, crit, dead, x, y, z }]
//   F.monsters、F.boss（{ kind, name, hp, max, enraged, dead }）、F.clearMonsters()、F.clearBoss()、F.clear()

import * as THREE from 'three';
import { buildMonster, animateMonster, FLASH_MAT } from '../../bunker/monsterModels.js';
import { resolveCircle } from '../../bunker/collide.js';
import { ICE_MONSTERS } from '../../data/iceMonsters.js';
import { WILD_BOSSES, WILD_BOSS_HITS, WILD_CRIT_MUL, WILD_AGGRO } from '../../data/wilderness.js';
import { buildWildBoss } from './wildModels.js';
import { addSounds } from '../../sound.js';

addSounds({
  kdwWarn: (t, { tone }) => tone(600, t, 0.16, { type: 'square', vol: 0.05, slide: 1.4 }),
  kdwLeap: (t, { noise, tone }) => { noise(t, 0.2, { vol: 0.15, freq: 900, type: 'bandpass' }); tone(220, t, 0.25, { type: 'triangle', vol: 0.06, slide: 1.8 }); },
  kdwLand: (t, { noise }) => noise(t, 0.25, { vol: 0.3, freq: 300, type: 'lowpass' }),
  kdwThrow: (t, { noise }) => noise(t, 0.25, { vol: 0.14, freq: 1100, type: 'bandpass', q: 0.8 }),
  kdwSplat: (t, { noise, tone }) => { noise(t, 0.3, { vol: 0.28, freq: 1600, type: 'bandpass' }); tone(260, t, 0.15, { type: 'triangle', vol: 0.06, slide: 0.5 }); },
  kdwShatter: (t, { noise, arp }) => {
    noise(t, 0.45, { vol: 0.4, freq: 3200, type: 'highpass' });
    arp(t, [2637, 2093, 1760, 1318, 1046, 784], 0.028, { type: 'triangle', vol: 0.09 });
  },
  kdwBossBoom: (t, { noise, tone, arp }) => {
    noise(t, 2.4, { vol: 0.7, freq: 200, type: 'lowpass' });
    noise(t, 0.6, { vol: 0.4, freq: 2400, type: 'bandpass', q: 0.4 });
    tone(42, t, 2.0, { type: 'sine', vol: 0.4, slide: 0.5 });
    arp(t + 0.4, [2637, 2349, 2093, 1760, 1568, 1318, 1046, 880, 784, 659], 0.05, { type: 'triangle', vol: 0.11 });
  },
  kdwRoar: (t, { noise, tone }) => {
    noise(t, 1.3, { vol: 0.4, freq: 320, type: 'lowpass' });
    tone(62, t, 1.3, { type: 'sawtooth', vol: 0.14, slide: 1.5 });
    tone(93, t + 0.05, 1.2, { type: 'square', vol: 0.06, slide: 0.7 });
  },
  kdwSlam: (t, { noise, tone }) => { noise(t, 0.8, { vol: 0.55, freq: 200, type: 'lowpass' }); tone(48, t, 0.7, { type: 'sine', vol: 0.35, slide: 0.5 }); },
  kdwSwipe: (t, { noise }) => noise(t, 0.22, { vol: 0.25, freq: 1500, type: 'bandpass', q: 0.7 }),
  kdwCharge: (t, { noise, tone }) => { noise(t, 0.9, { vol: 0.3, freq: 500, type: 'bandpass', q: 0.5 }); tone(110, t, 0.9, { type: 'sawtooth', vol: 0.07, slide: 1.6 }); },
  kdwBeam: (t, { tone }) => { tone(880, t, 1.4, { type: 'sawtooth', vol: 0.05, slide: 0.6 }); tone(1320, t, 1.4, { type: 'square', vol: 0.025, slide: 0.7 }); },
  kdwBlink: (t, { arp }) => arp(t, [1568, 2093, 2637, 3136], 0.03, { type: 'sine', vol: 0.08 }),
  kdwRain: (t, { noise, tone }) => { noise(t, 0.35, { vol: 0.3, freq: 700, type: 'lowpass' }); tone(140, t, 0.3, { type: 'triangle', vol: 0.06, slide: 0.5 }); },
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const angDiff = (a, b) => {
  let d = a - b;
  while (d > PI) d -= PI * 2;
  while (d < -PI) d += PI * 2;
  return d;
};

// Boss 招式表（phase2 = 一半血之後加多嘅招）
const BOSS_AI = {
  krampus: { speed: 4.6, reach: 6, rad: 2.2, moves: ['swipe', 'charge', 'volley', 'swipe', 'summon'], phase2: ['rain', 'charge'], proj: 'curse', rainKind: 'coal', minion: 'evilSnowman', fly: true },
  snowman: { speed: 3.8, reach: 5.5, rad: 2.6, moves: ['volley', 'charge', 'rings', 'swipe', 'summon'], phase2: ['rain', 'slam'], proj: 'snowball', rainKind: 'icicle', minion: 'evilSnowman' },
  toxin: { speed: 3.3, reach: 6.5, rad: 3.2, moves: ['slam', 'beam', 'volley', 'swipe', 'summon'], phase2: ['rain', 'charge'], proj: 'toxic', rainKind: 'missile', minion: 'sporeCrawler' },
  titan: { speed: 3.0, reach: 7, rad: 3.4, moves: ['swipe', 'slam', 'volley', 'rings'], phase2: ['rain', 'summon', 'rings'], proj: 'boulder', rainKind: 'rock', minion: 'iceGolem' },
  aurora: { speed: 4.2, reach: 6, rad: 2.4, moves: ['swipe', 'volley', 'beam', 'rain', 'blink'], phase2: ['rings', 'summon', 'blink'], proj: 'aurora', rainKind: 'pillar', minion: 'auroraWolf', fly: true },
};
const BOSS_FX = { krampus: [2.8, 0.6, 0.25], snowman: [1.4, 2.2, 2.8], toxin: [0.6, 2.8, 0.3], titan: [2.8, 1.8, 0.4], aurora: [0.6, 2.6, 1.6] };
// 🧊 Frost gears：結咗冰嘅怪（Issue #38 2026-12-12）
const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0xc8f2ff, emissive: 0x2a8cff, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1 });
const SHARD_TINT = { krampus: 0xc62828, snowman: 0xe8f4ff, toxin: 0xb0bec5, titan: 0x8a8f99, aurora: 0xbfe9ff };

export function createWildFoes(scene, { play, fx, map, pop }) {
  const group = new THREE.Group();
  group.name = 'wildFoes';
  scene.add(group);
  const monsters = [];
  let boss = null;
  const ground = (x, z) => map.groundAt(x, z);

  // ================= 預警圖形（pool）：圈 / 扇形 / 長條 =================
  const tMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.2, 0.25), transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const fMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.1, 0.12), transparent: true, opacity: 0.28, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const GEO = {
    ring: new THREE.RingGeometry(0.9, 1, 48).rotateX(-PI / 2),
    disc: new THREE.CircleGeometry(1, 48).rotateX(-PI / 2),
    rect: new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, 0.5),
    rectEdge: (() => {
      const g = [];
      for (const [x, z, w, d] of [[-0.5, 0.5, 0.04, 1], [0.5, 0.5, 0.04, 1], [0, 1, 1, 0.03]]) g.push(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, 0, z));
      return mergeGeos(g);
    })(),
  };
  const sectorGeo = new Map();
  function sectorOf(arc) {
    const k = Math.round(arc * 100);
    if (!sectorGeo.has(k)) {
      const fill = new THREE.CircleGeometry(1, 24, PI / 2 - arc / 2, arc).rotateX(-PI / 2);
      const edge = new THREE.RingGeometry(0.93, 1, 24, 1, PI / 2 - arc / 2, arc).rotateX(-PI / 2);
      // CircleGeometry 個角度喺 xy 平面，rotateX(−90°) 之後 y → −z；要指去 +z：再轉 180°
      fill.rotateY(PI);
      edge.rotateY(PI);
      sectorGeo.set(k, { fill, edge });
    }
    return sectorGeo.get(k);
  }
  const tels = [];
  function tel(kind, opt) {
    let t = tels.find((q) => !q.on);
    if (!t) {
      const g = new THREE.Group();
      const edge = new THREE.Mesh(GEO.ring, tMat());
      const fill = new THREE.Mesh(GEO.disc, fMat());
      edge.renderOrder = fill.renderOrder = 50;
      g.add(fill, edge);
      group.add(g);
      t = { g, edge, fill, on: false };
      tels.push(t);
    }
    t.on = true;
    t.kind = kind;
    t.g.visible = true;
    t.k = 0;
    Object.assign(t, opt);
    const col = opt.color || [2.6, 0.2, 0.25];
    t.edge.material.color.setRGB(...col);
    t.fill.material.color.setRGB(col[0] * 0.7, col[1] * 0.5, col[2] * 0.5);
    if (kind === 'circle') { t.edge.geometry = GEO.ring; t.fill.geometry = GEO.disc; }
    else if (kind === 'sector') { const s = sectorOf(opt.arc); t.edge.geometry = s.edge; t.fill.geometry = s.fill; }
    else { t.edge.geometry = GEO.rectEdge; t.fill.geometry = GEO.rect; }
    placeTel(t);
    return t;
  }
  function placeTel(t) {
    t.g.position.set(t.x, (t.y ?? ground(t.x, t.z)) + 0.12, t.z);
    t.g.rotation.y = t.rot || 0;
    if (t.kind === 'circle') {
      t.edge.scale.setScalar(t.r);
      t.fill.scale.setScalar(Math.max(0.01, t.r * t.k));
    } else if (t.kind === 'sector') {
      t.edge.scale.setScalar(t.r);
      t.fill.scale.setScalar(Math.max(0.01, t.r * t.k));
    } else {
      t.edge.scale.set(t.w, 1, t.len);
      t.fill.scale.set(t.w, 1, Math.max(0.01, t.len * t.k));
    }
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 70);
    t.edge.material.opacity = 0.55 + 0.4 * pulse;
    t.fill.material.opacity = 0.18 + 0.22 * t.k;
  }
  const freeTel = (t) => { if (t) { t.on = false; t.g.visible = false; } };

  // ================= 衝擊波（擴大嘅圈）=================
  const waves = [];
  const waveGeo = new THREE.TorusGeometry(1, 0.06, 4, 48).rotateX(PI / 2);
  function wave(x, y, z, R, color = [1.4, 2.2, 2.8], T = 0.5) {
    const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
    m.position.set(x, y + 0.3, z);
    group.add(m);
    waves.push({ m, t: 0, R, T });
  }
  // 🌊 跳過嘅震波環（rings）：一圈矮牆向外擴
  const shocks = [];
  const shockGeo = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
  function shock(x, z, y, speed, color, dmg) {
    const m = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y + 0.45, z);
    group.add(m);
    shocks.push({ m, x, z, y, r: 1.5, speed, dmg, hit: false });
  }

  // ================= 拋射物 + 天上跌落嚟嘅嘢（pool by kind）=================
  const PROJ = {
    snowball: { geo: new THREE.IcosahedronGeometry(0.7, 1), mat: new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.8, flatShading: true }), burst: [1.6, 1.8, 2.0] },
    curse: { geo: new THREE.IcosahedronGeometry(0.6, 1), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.2, 0.9), toneMapped: false }), burst: [2.6, 0.4, 1.4] },
    toxic: { geo: new THREE.IcosahedronGeometry(0.6, 1), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.8, 0.3), toneMapped: false }), burst: [0.6, 2.6, 0.4] },
    boulder: { geo: new THREE.DodecahedronGeometry(1.1, 0), mat: new THREE.MeshStandardMaterial({ color: 0x7a808c, roughness: 1, flatShading: true }), burst: [1.1, 1.0, 0.9] },
    aurora: { geo: new THREE.OctahedronGeometry(0.6, 0), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.8, 1.6), toneMapped: false }), burst: [0.6, 2.6, 1.8] },
    bolt: { geo: new THREE.OctahedronGeometry(0.4, 0), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 2.8), toneMapped: false }), burst: [0.8, 2.2, 2.8] },
    icicle: { geo: new THREE.ConeGeometry(0.5, 2.6, 5).rotateX(PI), mat: new THREE.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x40c4ff, emissiveIntensity: 0.7, roughness: 0.1, flatShading: true }), burst: [1.4, 2.2, 2.8] },
    coal: { geo: new THREE.DodecahedronGeometry(0.8, 0), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.7, 0.15), toneMapped: false }), burst: [2.8, 1.0, 0.2] },
    missile: { geo: new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 0.3), toneMapped: false }), burst: [2.8, 1.6, 0.3] },
    rock: { geo: new THREE.DodecahedronGeometry(1.0, 0), mat: new THREE.MeshStandardMaterial({ color: 0x6d7380, roughness: 1, flatShading: true }), burst: [1.2, 1.1, 1.0] },
    pillar: { geo: new THREE.CylinderGeometry(1.2, 1.2, 40, 12, 1, true), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.8, 1.6), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), burst: [0.6, 2.6, 1.8] },
  };
  const projPool = new Map();
  function getProj(kind) {
    const list = projPool.get(kind) || projPool.set(kind, []).get(kind);
    let p = list.find((q) => !q.on);
    if (!p) {
      const m = new THREE.Mesh(PROJ[kind].geo, PROJ[kind].mat);
      group.add(m);
      p = { m, on: false, kind };
      list.push(p);
    }
    p.on = true;
    p.m.visible = true;
    return p;
  }
  const flying = [];
  // 由 (x0,y0,z0) 拋去 (x1,z1)，T 秒落地，落地圈 R
  function lob(kind, x0, y0, z0, x1, z1, { T = 1.0, R = 2.2, dmg = 10, arc = 5, what = 'snowball', drop = false } = {}) {
    const p = getProj(kind);
    const y1 = ground(x1, z1);
    p.m.position.set(x0, y0, z0);
    const ring = tel('circle', { x: x1, z: z1, y: y1, r: R, color: drop ? [2.6, 0.5, 0.2] : [2.6, 0.2, 0.25] });
    flying.push({ p, ring, t: 0, T, x0, y0, z0, x1, z1, y1, R, dmg, arc, what, drop });
  }

  // ================= 碎冰（InstancedMesh pool）=================
  const CHUNKS = 220;
  const chunkGeo = new THREE.BoxGeometry(1, 1, 1);
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.1, emissive: 0x2a6fa0, emissiveIntensity: 0.35, flatShading: true });
  const chunkIM = new THREE.InstancedMesh(chunkGeo, chunkMat, CHUNKS);
  chunkIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chunkIM.frustumCulled = false;
  group.add(chunkIM);
  const ch = Array.from({ length: CHUNKS }, () => ({ life: 0 }));
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _c = new THREE.Color();
  let chNext = 0;
  for (let i = 0; i < CHUNKS; i++) {
    chunkIM.setMatrixAt(i, _m4.makeScale(0, 0, 0));
    chunkIM.setColorAt(i, _c.set(0xffffff));
  }
  function shatter(x, y, z, n, size, color, speed = 6) {
    for (let k = 0; k < n; k++) {
      const c = ch[chNext];
      const i = chNext;
      chNext = (chNext + 1) % CHUNKS;
      const a = Math.random() * PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      Object.assign(c, {
        life: 1.6 + Math.random() * 0.8, max: 2.2, x: x + (Math.random() - 0.5) * size, y: y + Math.random() * size * 1.5, z: z + (Math.random() - 0.5) * size,
        vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 3 + Math.random() * 6, rx: Math.random() * 6, ry: Math.random() * 6, sp: (Math.random() - 0.5) * 14,
        sz: size * (0.12 + Math.random() * 0.22), floor: ground(x, z),
      });
      _c.set(color).lerp(new THREE.Color(0xffffff), Math.random() * 0.4);
      chunkIM.setColorAt(i, _c);
    }
    chunkIM.instanceColor.needsUpdate = true;
  }
  function updateChunks(dt) {
    let any = false;
    for (let i = 0; i < CHUNKS; i++) {
      const c = ch[i];
      if (c.life <= 0) continue;
      any = true;
      c.life -= dt;
      c.vy -= 20 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < c.floor + c.sz * 0.5) {
        c.y = c.floor + c.sz * 0.5;
        c.vy = Math.abs(c.vy) * 0.35;
        c.vx *= 0.6;
        c.vz *= 0.6;
        c.sp *= 0.6;
      }
      c.rx += c.sp * dt;
      c.ry += c.sp * 0.7 * dt;
      const k = c.life > 0.5 ? 1 : Math.max(0, c.life / 0.5);
      _m4.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.rx, c.ry, 0)), _s.setScalar(c.sz * k));
      chunkIM.setMatrixAt(i, _m4);
      if (c.life <= 0) chunkIM.setMatrixAt(i, _m4.makeScale(0, 0, 0));
    }
    if (any) chunkIM.instanceMatrix.needsUpdate = true;
  }

  // ================= 👾 冰怪 =================
  function spawnMonster(entry, x, z, { minion = false } = {}) {
    const def = ICE_MONSTERS[entry.id];
    if (!def) return null;
    const m = buildMonster(def);
    m.obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    const scale = (def.size || 1) * 1.05;
    m.obj.scale.setScalar(scale);
    group.add(m.obj);
    const meshes = [];
    m.obj.traverse((o) => { if (o.isMesh) meshes.push([o, o.material]); });
    const f = {
      entry, def, obj: m.obj, model: m, rig: m.rig, seed: Math.random() * 10, meshes, scale, minion,
      anim: { phase: 0, moving: 0, atk: -1, atkKind: 'swing', crouch: 0, air: false },
      x, z, y: ground(x, z), jump: 0, rot: Math.random() * PI * 2, hp: entry.hp, max: entry.hp, flash: 0, warnT: 0, kx: 0, kz: 0, tilt: 0,
      state: 'idle', t: 0, cd: 1 + Math.random(), dead: false, rad: 0.5 * scale + 0.15, reach: (def.reach || 1.8) * 0.9 + 0.4,
      wander: Math.random() * PI * 2, spawnT: 0.6, awake: minion,
    };
    m.obj.position.set(x, f.y, z);
    m.obj.scale.setScalar(0.01);
    monsters.push(f);
    return f;
  }
  function setMats(f, mat) {
    for (const [m, orig] of f.meshes) m.material = mat || orig;
  }
  function flash(f) {
    f.flash = 0.1;
    setMats(f, FLASH_MAT);
  }
  function damage(f, dmg, fromX, fromZ, knock = 1, w = null) {
    if (f.dead || f.dying) return false;
    f.hp -= dmg;
    flash(f);
    const dx = f.x - fromX, dz = f.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    if (f.isBoss) {
      f.hurtK = 1;
      f.poise = (f.poise || 0) + Math.min(dmg, f.max * 0.04) * (w?.poise || 1); // 一下大力都唔會即刻企唔穩：要短時間打好多下
    } else {
      f.kx += (dx / d) * 7 * knock;
      f.kz += (dz / d) * 7 * knock;
      f.tilt = 0.5;
      f.sq = Math.max(f.sq || 0, 0.5);
      f.awake = true;
      if (f.state !== 'leapAir') {
        freeTel(f.tel);
        f.tel = null;
        f.state = 'stagger';
        f.t = 0.32 + 0.1 * Math.min(knock, 5);
        f.anim.atk = -1;
        f.jump = Math.max(f.jump, w?.fling ? 2.6 : 0.25 * Math.min(knock, 5)); // 🧤 Fling：飛上半空
        // 🏏🧤 Sacrifice Gear（Issue #38 2026-12-12）：暈／結冰幾秒
        if (w?.stun) {
          f.t = Math.max(f.t, w.stun);
          f.stunT = Math.max(f.stunT || 0, w.stun);
          f.frozen = !!w.freeze;
          if (!f.frozen) f.dizzy = true;
        }
      }
    }
    if (f.hp <= 0) {
      f.hp = 0;
      if (f.isBoss) {
        f.dying = true;
        f.deathT = 0;
        freeTel(f.tel);
        f.tel = null;
      } else {
        f.dead = true;
        f.deadT = 0;
        freeTel(f.tel);
        f.tel = null;
      }
      return true;
    }
    return false;
  }

  // 玩家揮武器：扇形（鏟、棒）或者震地（鎚：前面一個圈）
  function hit(px, py, pz, dx, dz, w) {
    const out = [];
    const yaw = Math.atan2(dx, dz);
    const list = boss && !boss.dying ? [...monsters, boss] : monsters;
    const sx = px + dx * 2.2, sz = pz + dz * 2.2;
    for (const f of list) {
      if (f.dead || f.dying || f.spawnT > 0.3 || f.state === 'rise') continue;
      const ox = f.x - px, oz = f.z - pz;
      const d = Math.hypot(ox, oz);
      let ok = false;
      if (w.slam && Math.hypot(f.x - sx, f.z - sz) < w.slam + f.rad) ok = true;
      if (!ok && d < w.reach + f.rad) {
        const off = Math.abs(angDiff(Math.atan2(ox, oz), yaw));
        ok = off < (w.arc || 1.1) || d < f.rad + 0.7;
      }
      if (!ok) continue;
      const crit = Math.random() < w.crit;
      const dd = Math.round(w.damage * (crit ? WILD_CRIT_MUL : 1) * (0.9 + Math.random() * 0.2));
      const dead = damage(f, dd, px, pz, w.knock, w);
      out.push({ f, dmg: dd, crit, dead, x: f.x, y: f.y + (f.isBoss ? f.height * 0.55 : 1.2 * f.scale), z: f.z });
    }
    return out;
  }

  // ---------- 冰怪 AI ----------
  function face(f, tx, tz, dt, k = 6) {
    f.rot += clamp(angDiff(Math.atan2(tx - f.x, tz - f.z), f.rot), -dt * k, dt * k);
  }
  function stepTo(f, tx, tz, speed, dt) {
    const dx = tx - f.x, dz = tz - f.z;
    const d = Math.hypot(dx, dz);
    face(f, tx, tz, dt);
    if (d > 0.05) {
      const s = Math.min(speed * dt, d);
      f.x += (dx / d) * s;
      f.z += (dz / d) * s;
    }
    f.anim.moving = 1;
    return d;
  }
  function updateMonster(f, dt, time, P, ev) {
    const dx = P.x - f.x, dz = P.z - f.z;
    const dist = Math.hypot(dx, dz);
    const e = f.entry;
    f.anim.moving = 0;
    if (f.spawnT > 0) {
      f.spawnT -= dt;
      f.obj.scale.setScalar(f.scale * clamp(1 - f.spawnT / 0.6, 0.01, 1));
      return;
    }
    if (f.obj.scale.x !== f.scale) f.obj.scale.setScalar(f.scale); // 出完場：一定要返正常大細
    if (!f.awake) {
      // 閒逛
      f.wander += (Math.random() - 0.5) * dt * 1.5;
      const tx = f.x + Math.sin(f.wander) * 2, tz = f.z + Math.cos(f.wander) * 2;
      const lx = tx - map.origin.x, lz = tz - map.origin.z;
      if (map.canSpawn(lx, lz)) {
        stepTo(f, tx, tz, 1.2, dt);
        f.anim.moving = 0.4;
      } else f.wander += PI * dt;
      if (!P.safe && dist < WILD_AGGRO && Math.abs(P.y - f.y) < 8) {
        f.awake = true;
        f.state = 'alert';
        f.t = 0.55;
        f.anim.atkKind = 'scream';
        f.anim.atk = 0;
        play?.('kdwWarn');
        pop?.(f.x, f.y + 2.4 * f.scale, f.z, '❗', 'alert');
      }
      return;
    }
    if ((dist > 60 || (P.safe && !f.minion)) && f.state !== 'leapAir') { freeTel(f.tel); f.tel = null; f.awake = false; f.state = 'idle'; f.anim.atk = -1; f.anim.crouch = 0; return; } // 跑咗好遠／返咗營地：唔追
    switch (f.state) {
      case 'alert':
        f.t -= dt;
        face(f, P.x, P.z, dt, 8);
        f.anim.atk = clamp(1 - f.t / 0.55, 0, 1);
        f.jump = Math.sin(clamp(1 - f.t / 0.55, 0, 1) * PI) * 0.4;
        if (f.t <= 0) { f.state = 'chase'; f.anim.atk = -1; }
        return;
      case 'stagger':
        f.t -= dt;
        if (f.t <= 0) { f.state = 'chase'; f.cd = Math.max(f.cd, 0.4); }
        return;
      case 'recover':
        f.t -= dt;
        f.anim.atk = f.t > 0 ? Math.min(1, 0.75 + (0.5 - f.t) * 0.5) : -1;
        if (f.t <= 0) { f.state = 'chase'; f.anim.atk = -1; }
        return;
      case 'windup': {
        // 預警：地上紅圖 + 閃紅光
        f.t += dt;
        const T = f.wT;
        if (f.tel) f.tel.k = Math.min(1, f.t / T); // 掟雪球冇地上預警（落點先有紅圈）
        if (f.move === 'melee' || f.move === 'bite') { face(f, P.x, P.z, dt, 3); f.tel.rot = f.rot; f.tel.x = f.x; f.tel.z = f.z; }
        if (f.move === 'slam') { f.anim.crouch = Math.min(1, f.t / T); f.tel.x = f.x; f.tel.z = f.z; }
        if (f.move === 'leap') { f.anim.crouch = Math.min(1, f.t / T); face(f, f.tx, f.tz, dt, 8); }
        if (f.move === 'throw') face(f, P.x, P.z, dt, 6);
        f.anim.atk = Math.min(0.55, (f.t / T) * 0.55);
        f.warnT += dt;
        if (f.t >= T) strike(f, P, ev);
        return;
      }
      case 'leapAir': {
        f.t += dt;
        const k = Math.min(1, f.t / f.leapT);
        f.x = f.lx0 + (f.tx - f.lx0) * k;
        f.z = f.lz0 + (f.tz - f.lz0) * k;
        f.jump = Math.sin(k * PI) * f.leapH;
        f.anim.air = true;
        f.anim.atk = 0.55 + k * 0.2;
        if (k >= 1) {
          f.anim.air = false;
          f.jump = 0;
          f.sq = 1;
          play?.('kdwLand');
          fx?.burst(f.x, f.y + 0.3, f.z, { n: 22, color: [1.5, 1.7, 2.0], speed: 5, up: 4, life: 0.7, floor: f.y });
          wave(f.x, f.y, f.z, (f.tel?.r ?? 2.1), [2.2, 0.6, 0.5], 0.4);
          if (Math.hypot(P.x - f.x, P.z - f.z) < (f.tel?.r ?? 2.1) + 0.3 && P.y - P.ground < 0.8) ev.push({ type: 'hurt', dmg: e.damage, kx: P.x - f.x, kz: P.z - f.z, what: f.def.name, big: true });
          freeTel(f.tel);
          f.tel = null;
          f.state = 'recover';
          f.t = 0.6;
          f.cd = 1.6 + Math.random();
        }
        return;
      }
      default: break;
    }
    // chase
    f.cd -= dt;
    const mv = f.entry.move;
    if (f.cd <= 0) {
      if (mv === 'leap' && dist > 3.5 && dist < 10) return startMove(f, 'leap', P);
      if (mv === 'throw' && dist > 5 && dist < 24) return startMove(f, 'throw', P);
      if (mv === 'slam' && dist < 4.8) return startMove(f, 'slam', P);
      if (dist < f.reach + 0.3) return startMove(f, mv === 'leap' ? 'bite' : 'melee', P);
    }
    const keep = mv === 'throw' ? 9 : 1.1;
    if (dist > keep) stepTo(f, P.x, P.z, e.speed * (f.state === 'flee' ? 0.6 : 1), dt);
    else face(f, P.x, P.z, dt);
  }
  function startMove(f, move, P) {
    f.state = 'windup';
    f.move = move;
    f.t = 0;
    f.warnT = 0;
    play?.('kdwWarn');
    const lead = 0.35;
    if (move === 'melee' || move === 'bite') {
      f.wT = 0.55;
      f.anim.atkKind = move === 'bite' ? 'bite' : 'swing';
      f.tel = tel('sector', { x: f.x, z: f.z, y: f.y, r: f.reach + 0.8, arc: 1.9, rot: f.rot });
    } else if (move === 'slam') {
      f.wT = 0.9;
      f.anim.atkKind = 'slam';
      f.tel = tel('circle', { x: f.x, z: f.z, y: f.y, r: 4.6 });
    } else if (move === 'leap') {
      f.wT = 0.6;
      f.anim.atkKind = 'bite';
      f.tx = P.x + P.vx * lead;
      f.tz = P.z + P.vz * lead;
      f.tel = tel('circle', { x: f.tx, z: f.tz, r: 2.1 });
    } else if (move === 'throw') {
      f.wT = 0.65;
      f.anim.atkKind = f.def.family === 'wizard' ? 'cast' : 'throw';
      f.tel = null;
    }
  }
  function strike(f, P, ev) {
    const e = f.entry;
    const move = f.move;
    f.lunge = 1;
    if (move === 'melee' || move === 'bite') {
      play?.('kdwSwipe');
      f.x += Math.sin(f.rot) * 0.5;
      f.z += Math.cos(f.rot) * 0.5;
      const d = Math.hypot(P.x - f.x, P.z - f.z);
      if (d < f.reach + 1.0 && Math.abs(angDiff(Math.atan2(P.x - f.x, P.z - f.z), f.rot)) < 1.05 && Math.abs(P.y - f.y) < 2.5) ev.push({ type: 'hurt', dmg: e.damage, kx: P.x - f.x, kz: P.z - f.z, what: f.def.name });
      fx?.burst(f.x + Math.sin(f.rot) * f.reach, f.y + 1, f.z + Math.cos(f.rot) * f.reach, { n: 10, color: [1.4, 2.0, 2.8], speed: 4, up: 2, life: 0.4 });
      freeTel(f.tel);
      f.tel = null;
      f.state = 'recover';
      f.t = 0.5;
      f.cd = 0.9 + Math.random() * 0.6;
    } else if (move === 'slam') {
      play?.('kdwSlam');
      f.anim.crouch = 0;
      f.sq = 0.9;
      wave(f.x, f.y, f.z, 4.6, [1.4, 2.2, 2.8]);
      fx?.burst(f.x, f.y + 0.4, f.z, { n: 50, color: [1.4, 2.0, 2.8], speed: 8, up: 5, life: 0.8, floor: f.y });
      shatter(f.x, f.y + 0.2, f.z, 6, 1.4, 0xdfefff, 5);
      ev.push({ type: 'shake', k: 0.5 });
      if (Math.hypot(P.x - f.x, P.z - f.z) < 4.8 && P.y - P.ground < 0.6) ev.push({ type: 'hurt', dmg: e.damage, kx: P.x - f.x, kz: P.z - f.z, what: f.def.name, big: true });
      freeTel(f.tel);
      f.tel = null;
      f.state = 'recover';
      f.t = 0.8;
      f.cd = 2.2 + Math.random();
    } else if (move === 'leap') {
      play?.('kdwLeap');
      f.anim.crouch = 0;
      f.state = 'leapAir';
      f.t = 0;
      f.lx0 = f.x;
      f.lz0 = f.z;
      const d = Math.hypot(f.tx - f.x, f.tz - f.z);
      f.leapT = 0.35 + d * 0.035;
      f.leapH = 1.6 + d * 0.15;
    } else if (move === 'throw') {
      play?.('kdwThrow');
      const tx = P.x + P.vx * 0.7, tz = P.z + P.vz * 0.7;
      lob(f.def.family === 'wizard' ? 'bolt' : 'snowball', f.x + Math.sin(f.rot) * 0.8, f.y + 2 * f.scale, f.z + Math.cos(f.rot) * 0.8, tx, tz, { T: 0.95, R: 1.8, dmg: e.damage, arc: 4, what: f.def.name });
      f.state = 'recover';
      f.t = 0.45;
      f.cd = 1.8 + Math.random() * 1.2;
    }
  }

  // ================= 👑 召喚 Boss =================
  // 揀 Boss 出場位：喺祭壇前面（你望到佢，唔會俾祭壇遮住），離你 ~15 米
  const segDist = (cx, cz, ax, az, bx, bz) => {
    const vx = bx - ax, vz = bz - az;
    const L = vx * vx + vz * vz || 1e-6;
    const k = clamp(((cx - ax) * vx + (cz - az) * vz) / L, 0, 1);
    return Math.hypot(ax + vx * k - cx, az + vz * k - cz);
  };
  function bossSpot(px, pz) {
    const c = map.center;
    let best = null, bs = 1e9;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * PI * 2;
      for (const R of [11, 14]) {
        const x = c.x + Math.sin(a) * R, z = c.z + Math.cos(a) * R;
        const dp = Math.hypot(px - x, pz - z);
        if (dp < 9) continue;
        const cl = segDist(c.x, c.z, px, pz, x, z);
        const score = Math.abs(dp - 15) + (cl < 6.5 ? 50 : 0);
        if (score < bs) { bs = score; best = { x, z }; }
      }
    }
    return best || { x: c.x, z: c.z + 11 };
  }
  function spawnBoss(kind, spot) {
    clearBoss();
    const info = WILD_BOSSES[kind];
    const ai = BOSS_AI[kind];
    const model = buildWildBoss(kind);
    group.add(model.root);
    const c = map.center;
    const sp = spot || { x: c.x, z: c.z + 11 };
    const b = {
      isBoss: true, kind, info, ai, model, meshes: model.meshes, name: info.name, emoji: info.emoji,
      x: sp.x, z: sp.z, y: ground(sp.x, sp.z), hp: info.hp, max: info.hp, height: model.height, rad: ai.rad, rot: 0,
      state: 'rise', t: 0, cd: 1.5, enraged: false, dying: false, dead: false, flash: 0, hurtK: 0, moveI: 0,
      A: { move: 0, atk: null, k: 0, rage: 0, hurt: 0, run: 0, beam: 0, warn: 0, shot: 0 },
      dmgMul: info.damage, minions: 0, scaleK: 0, yOff: 0, spawnT: 0, rageK: 0, poise: 0, sq: 0, glow: 0,
    };
    // 面向你（冇你嘅位就面向中間）
    b.rot = Math.atan2(c.x - b.x, c.z - b.z);
    model.root.position.set(b.x, b.y - b.height, b.z);
    boss = b;
    return b;
  }
  function clearBoss() {
    if (!boss) return;
    boss.model?.root.removeFromParent(); // 輸咗嗰陣已經拆咗（model = null）
    freeTel(boss.tel);
    for (const t of boss.extraTels || []) freeTel(t);
    if (boss.halo) { boss.halo.removeFromParent(); boss.halo.material.dispose(); }
    boss = null;
  }
  const bossHit = (b, what) => Math.round((WILD_BOSS_HITS[what] || 12) * b.dmgMul);
  function pickMove(b, P, dist) {
    const list = b.enraged ? [...b.ai.moves, ...b.ai.phase2] : b.ai.moves;
    for (let tries = 0; tries < 6; tries++) {
      const m = list[(b.moveI++) % list.length];
      if (m === 'swipe' && dist > b.ai.reach + 4) continue; // 太遠：唔揮
      if (m === 'summon' && b.minions >= 4) continue;
      if (m === 'charge' && dist < 6) continue;
      return m;
    }
    return dist < b.ai.reach + 2 ? 'swipe' : 'volley';
  }
  function startBossMove(b, m, P) {
    b.state = m;
    b.t = 0;
    b.hitDone = false;
    b.A.atk = m;
    b.A.shot = 0;
    b.extraTels = [];
    const fast = b.enraged ? 0.8 : 1;
    const c = map.center;
    if (m === 'swipe') {
      b.T = 1.0 * fast;
      b.tel = tel('sector', { x: b.x, z: b.z, y: b.y, r: b.ai.reach + 2.5, arc: 2.2, rot: b.rot, color: [2.6, 0.3, 0.2] });
      play?.('kdwWarn');
    } else if (m === 'slam') {
      b.T = 1.5 * fast;
      b.tel = tel('circle', { x: b.x, z: b.z, y: b.y, r: 9 });
      play?.('kdwWarn');
    } else if (m === 'charge') {
      b.T = 0.9 * fast;
      b.dir = Math.atan2(P.x - b.x, P.z - b.z);
      // 衝到牆邊為止
      let len = 30;
      for (; len > 6; len -= 1) {
        const ex = b.x + Math.sin(b.dir) * len, ez = b.z + Math.cos(b.dir) * len;
        if (Math.hypot(ex - c.x, ez - c.z) < map.barrierR - 4) break;
      }
      b.len = len;
      b.tel = tel('rect', { x: b.x, z: b.z, y: b.y, w: b.rad * 2 + 1.5, len, rot: b.dir });
      play?.('kdwCharge');
    } else if (m === 'volley') {
      b.T = 0.7 * fast;
      b.n = b.enraged ? 5 : 3;
      b.fired = 0;
    } else if (m === 'rain') {
      b.T = 0.9;
      b.n = b.enraged ? 12 : 8;
      b.fired = 0;
      play?.('kdwRoar');
    } else if (m === 'rings') {
      b.T = 1.1 * fast;
      b.tel = tel('circle', { x: b.x, z: b.z, y: b.y, r: 5, color: [2.6, 1.2, 0.3] });
      b.fired = 0;
      play?.('kdwWarn');
    } else if (m === 'beam') {
      b.T = 1.2;
      b.beamA = b.rot;
      b.tel = tel('rect', { x: b.x, z: b.z, y: b.y, w: 0.9, len: 34, rot: b.beamA, color: [2.6, 0.3, 1.6] });
      b.sweepDir = Math.random() > 0.5 ? 1 : -1;
      play?.('kdwBeam');
    } else if (m === 'summon') {
      b.T = 1.3;
      play?.('kdwRoar');
    } else if (m === 'blink') {
      b.T = 0.5;
      play?.('kdwBlink');
    } else if (m === 'roar') {
      b.T = 1.7;
      play?.('kdwRoar');
    } else if (m === 'rage') {
      // 😡 變身：縮埋震 → 爆發（光 + 波）→ 仰頭大吼
      b.T = 2.5;
      play?.('kdwRoar');
    } else if (m === 'stagger') {
      b.T = 1.05;
      play?.('kdwLand');
      pop?.(b.x, b.y + b.height + 0.8, b.z, '💫 STAGGERED!', 'crit');
    }
  }
  function endBossMove(b, cd) {
    freeTel(b.tel);
    b.tel = null;
    for (const t of b.extraTels || []) freeTel(t);
    b.extraTels = [];
    b.state = 'chase';
    b.A.atk = null;
    b.A.k = 0;
    b.charge0 = null;
    b.cd = cd * (b.enraged ? 0.7 : 1);
  }
  const beamMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 2.0), toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  beamMesh.visible = false;
  group.add(beamMesh);
  const _mz = new THREE.Vector3();
  // 掟嘢嘅位：Boss 隻手／導彈箱／魔法球（冇就用心口前面）
  function muzzleOf(b) {
    if (b.model?.muzzle) {
      b.model.root.updateMatrixWorld(true);
      b.model.muzzle.getWorldPosition(_mz);
      return _mz;
    }
    return _mz.set(b.x + Math.sin(b.rot) * 2, b.y + b.height * 0.7, b.z + Math.cos(b.rot) * 2);
  }

  // ================= 💥 Boss 碎開：一舊舊模型（真係佢身上嘅零件）飛出去、彈、縮細 =================
  const debris = [];
  function detachPiece(b, m, power) {
    if (!m.parent) return;
    const orig = b.meshes.find((q) => q[0] === m);
    if (orig) m.material = orig[1];
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.updateWorldMatrix(true, false);
    const ctr = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld);
    const w = new THREE.Group();
    w.position.copy(ctr);
    group.add(w);
    group.updateMatrixWorld(true);
    w.attach(m);
    const ox = ctr.x - b.x, oz = ctr.z - b.z;
    const d = Math.hypot(ox, oz) || 1;
    const sp = power * (0.6 + Math.random() * 0.8);
    debris.push({
      w, vx: (ox / d) * sp + (Math.random() - 0.5) * power * 0.6, vz: (oz / d) * sp + (Math.random() - 0.5) * power * 0.6,
      vy: power * (0.5 + Math.random() * 0.9), rx: (Math.random() - 0.5) * 9, rz: (Math.random() - 0.5) * 9,
      life: 2.2 + Math.random() * 1.2, floor: ground(ctr.x, ctr.z),
    });
  }
  function updateDebris(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const q = debris[i];
      q.life -= dt;
      q.vy -= 20 * dt;
      q.w.position.x += q.vx * dt;
      q.w.position.y += q.vy * dt;
      q.w.position.z += q.vz * dt;
      if (q.w.position.y < q.floor + 0.3) {
        q.w.position.y = q.floor + 0.3;
        q.vy = Math.abs(q.vy) * 0.3;
        q.vx *= 0.55; q.vz *= 0.55; q.rx *= 0.5; q.rz *= 0.5;
      }
      q.w.rotation.x += q.rx * dt;
      q.w.rotation.z += q.rz * dt;
      if (q.life < 0.6) q.w.scale.setScalar(Math.max(0.001, q.life / 0.6));
      if (q.life <= 0) {
        q.w.removeFromParent();
        debris.splice(i, 1);
      }
    }
  }
  function clearDebris() {
    for (const q of debris) q.w.removeFromParent();
    debris.length = 0;
  }

  // 💡 Boss 自己嘅光（wilderness.js 用 playerLight 畫）：變身 / 輸咗嗰陣會爆光
  const light = { on: false, x: 0, y: 0, z: 0, k: 0, kind: null };

  function dieFrame(b, dt, time, P, ev) {
    const col = BOSS_FX[b.kind];
    if (!b.pieces) {
      // 細件嘅先甩（角、尖刺、配件），大件最後爆
      setMats(b, null);
      b.pieces = b.meshes.map((q) => q[0]).filter((m) => m.visible !== false).map((m) => {
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const s = m.getWorldScale(_s).x;
        return { m, r: m.geometry.boundingSphere.radius * s };
      }).sort((a, z) => a.r - z.r);
      b.popped = 0;
      freeTel(b.tel);
      b.tel = null;
      beamMesh.visible = false;
    }
    b.deathT += dt;
    const k = Math.min(1, b.deathT / 2.6);
    b.A.atk = 'die';
    b.A.k = k;
    b.A.move = 0;
    b.A.hurt = 0;
    const sh = 0.08 + k * k * 0.35;
    b.model.root.position.set(b.x + (Math.random() - 0.5) * sh, b.y + (Math.random() - 0.5) * sh * 0.4, b.z + (Math.random() - 0.5) * sh);
    b.model.root.rotation.set(0, b.rot, 0);
    b.model.root.scale.setScalar(1 + (k > 0.62 ? (k - 0.62) * 0.18 : 0));
    b.model.animate(time, dt, b.A);
    // 火花 + 閃
    if (Math.floor(b.deathT * 5) !== Math.floor((b.deathT - dt) * 5)) {
      fx?.burst(b.x + (Math.random() - 0.5) * 4, b.y + Math.random() * b.height, b.z + (Math.random() - 0.5) * 4, { n: 18, color: col, speed: 6, up: 5, life: 0.7 });
      play?.('kdwSplat');
      if (k > 0.5 && Math.floor(b.deathT * 5) % 2 === 0) { flash(b); b.flash = 0.05; }
    }
    if (b.deathT > 0.25 && b.deathT - dt <= 0.25) ev.push({ type: 'shake', k: 1.0 });
    // 細件一件件甩（0.9 → 2.5 秒，甩一半）
    const want = Math.floor(b.pieces.length * 0.5 * clamp((b.deathT - 0.9) / 1.6, 0, 1));
    while (b.popped < want) {
      const pc = b.pieces[b.popped++];
      detachPiece(b, pc.m, 3 + Math.random() * 3);
      if (b.popped % 3 === 0) {
        _p.copy(debris[debris.length - 1]?.w.position || _p.set(b.x, b.y + 3, b.z));
        fx?.burst(_p.x, _p.y, _p.z, { n: 8, color: col, speed: 4, up: 3, life: 0.5 });
        play?.('kdwShatter');
      }
    }
    light.on = true;
    light.x = b.x; light.y = b.y + b.height * 0.6; light.z = b.z;
    light.k = 0.4 + k * 1.6;
    light.kind = b.kind;
    if (b.deathT > 2.6) {
      play?.('kdwBossBoom');
      for (const [cc, n, sp] of [[col, 160, 16], [[2.8, 2.8, 2.8], 80, 20], [[1.4, 2.0, 2.8], 120, 12]]) fx?.burst(b.x, b.y + b.height * 0.5, b.z, { n, color: cc, speed: sp, up: 12, life: 1.8, floor: b.y });
      shatter(b.x, b.y + b.height * 0.3, b.z, 70, b.height * 0.5, SHARD_TINT[b.kind], 12);
      wave(b.x, b.y, b.z, 30, col, 1.0);
      wave(b.x, b.y, b.z, 18, [2.8, 2.8, 2.8], 0.7);
      // 全部零件爆開
      setMats(b, null);
      for (; b.popped < b.pieces.length; b.popped++) detachPiece(b, b.pieces[b.popped].m, 9 + Math.random() * 6);
      light.k = 7;
      ev.push({ type: 'bossDead', x: b.x, y: b.y, z: b.z, kind: b.kind });
      ev.push({ type: 'shake', k: 2.4 });
      b.dead = true;
      b.model.root.removeFromParent();
      if (b.halo) b.halo.visible = false;
    }
  }

  // ✨ 預警光暈（取代以前成隻變紅）：佢身後一團發光 + 地上紅圖
  let haloTex = null;
  function haloOf(f) {
    if (f.halo) return f.halo;
    if (!haloTex) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const x = cv.getContext('2d');
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
      haloTex = new THREE.CanvasTexture(cv);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(2.6, 0.45, 0.25), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    s.visible = false;
    group.add(s);
    f.halo = s;
    return s;
  }
  // 放喺佢後面少少（由你嗰邊望過去），咁佢個樣遮住中間 → 好似發光邊
  function placeHalo(f, P, cy, size, amt, time) {
    const h = haloOf(f);
    if (amt <= 0.01) { h.visible = false; return; }
    const dx = f.x - P.x, dz = f.z - P.z;
    const d = Math.hypot(dx, dz) || 1;
    const back = size * 0.25;
    h.visible = true;
    h.position.set(f.x + (dx / d) * back, cy, f.z + (dz / d) * back);
    const pulse = 0.75 + 0.25 * Math.sin(time * 24);
    h.scale.setScalar(size * (0.85 + 0.25 * amt));
    h.material.opacity = Math.min(1, amt * pulse);
  }

  // 冰怪嘅光暈掛喺佢自己身上（佢被移走光暈都一齊走）
  function monsterHalo(f, P, amt, time) {
    if (amt <= 0.01) { if (f.halo) f.halo.visible = false; return; }
    const h = haloOf(f);
    if (h.parent !== f.obj) f.obj.add(h);
    const dx = f.x - P.x, dz = f.z - P.z;
    const d = Math.hypot(dx, dz) || 1;
    // 世界方向（向後）→ 佢自己嘅座標
    const bx = dx / d, bz = dz / d;
    const c = Math.cos(-f.rot), s = Math.sin(-f.rot);
    h.visible = true;
    h.position.set((bx * c + bz * s) * 0.5, 1.0, (-bx * s + bz * c) * 0.5);
    h.scale.setScalar(3.0 * (0.85 + 0.3 * amt));
    h.material.opacity = Math.min(1, amt * (0.75 + 0.25 * Math.sin(time * 24)));
  }
  function updateBoss(b, dt, time, P, ev) {
    const c = map.center;
    const col = BOSS_FX[b.kind];
    const dx = P.x - b.x, dz = P.z - b.z;
    const dist = Math.hypot(dx, dz);
    const A = b.A;
    A.move = 0;
    A.run = 0;
    A.beam = 0;
    A.warn = 0;
    A.air = 0;
    b.hurtK = Math.max(0, b.hurtK - dt * 5);
    A.hurt = b.hurtK;
    A.rage = b.rageK;
    b.sq = Math.max(0, b.sq - dt * 4);
    b.poise = Math.max(0, b.poise - b.max * 0.03 * dt);
    b.glow = Math.max(0, b.glow - dt * 1.5);
    if (b.dying) {
      if (b.halo) b.halo.visible = false;
      dieFrame(b, dt, time, P, ev);
      return;
    }
    if (b.state === 'rise') {
      // 由地底升上嚟（召喚動畫）：縮埋 → 出到嚟就吼
      b.t += dt;
      const k = Math.min(1, b.t / 2.2);
      b.yOff = -b.height * (1 - k * k * (3 - 2 * k));
      A.atk = 'rise';
      A.k = k * 0.3;
      face(b, P.x, P.z, dt, 1.5);
      if (Math.random() < dt * 30) fx?.burst(b.x + (Math.random() - 0.5) * 6, b.y + 0.3, b.z + (Math.random() - 0.5) * 6, { n: 6, color: [1.6, 1.5, 1.6], speed: 4, up: 6, life: 0.8, floor: b.y });
      if (k >= 1) {
        b.yOff = 0;
        b.sq = 0.8;
        startBossMove(b, 'roar', P);
        ev.push({ type: 'shake', k: 1.2 });
      }
      b.model.root.position.set(b.x, b.y + b.yOff, b.z);
      b.model.root.rotation.y = b.rot;
      b.model.animate(time, dt, A);
      return;
    }
    // 😡 一半血 → 變身
    if (!b.enraged && b.hp < b.max * 0.5 && (b.state === 'chase' || b.state === 'stagger')) {
      b.enraged = true;
      b.poise = 0;
      endBossMove(b, 0);
      startBossMove(b, 'rage', P);
    }
    // 💫 短時間內俾人打好多下 → 企唔穩（打斷未出手嘅招）
    if (b.poise > b.max * 0.12) {
      const st0 = b.state;
      const can = st0 === 'chase' || (st0 === 'swipe' && !b.hitDone) || (st0 === 'volley' && !b.fired) || (st0 === 'summon' && !b.hitDone) || (st0 === 'slam' && b.t < b.T * 0.4);
      if (can) {
        b.poise = 0;
        endBossMove(b, 0);
        startBossMove(b, 'stagger', P);
        b.sq = 0.5;
      }
    }
    const st = b.state;
    const fast = b.enraged ? 0.8 : 1;
    b.t += dt;
    const k = b.T ? Math.min(1, b.t / b.T) : 0;
    if (st === 'roar') {
      A.k = k;
      face(b, P.x, P.z, dt, 2);
      if (k >= 0.3 && (b.t - dt) / b.T < 0.3) {
        ev.push({ type: 'shake', k: 0.9 });
        wave(b.x, b.y, b.z, 10, col, 0.6);
        fx?.burst(b.x + Math.sin(b.rot) * 1.5, b.y + b.height * 0.85, b.z + Math.cos(b.rot) * 1.5, { n: 40, color: col, speed: 8, up: 4, life: 0.8 });
      }
      if (k >= 1) endBossMove(b, 0.8);
    } else if (st === 'rage') {
      A.k = k;
      face(b, P.x, P.z, dt, 2);
      A.warn = k < 0.38 ? k / 0.38 : 0;
      if (k < 0.38) {
        if (Math.random() < dt * 25) fx?.burst(b.x + (Math.random() - 0.5) * 3, b.y + Math.random() * b.height, b.z + (Math.random() - 0.5) * 3, { n: 4, color: col, speed: 2, up: 4, life: 0.6 });
      } else if (!b.hitDone) {
        // 💥 爆發：光 + 波 + 火花 + 震
        b.hitDone = true;
        ev.push({ type: 'enrage' });
        ev.push({ type: 'shake', k: 1.6 });
        fx?.burst(b.x, b.y + b.height * 0.6, b.z, { n: 120, color: col, speed: 11, up: 9, life: 1.3 });
        fx?.burst(b.x, b.y + b.height * 0.6, b.z, { n: 40, color: [2.8, 2.8, 2.8], speed: 14, up: 8, life: 0.6 });
        wave(b.x, b.y, b.z, 16, col, 0.8);
        wave(b.x, b.y, b.z, 9, [2.8, 2.8, 2.8], 0.5);
        shatter(b.x, b.y + 0.3, b.z, 12, 2.2, SHARD_TINT[b.kind], 8);
        b.sq = 1;
        b.glow = 2.5;
      }
      b.rageK = clamp((k - 0.36) / 0.25, 0, 1);
      A.rage = b.rageK;
      if (k >= 1) { b.rageK = 1; endBossMove(b, 0.6); }
    } else if (st === 'stagger') {
      A.k = k;
      if (k >= 1) endBossMove(b, 0.5);
    } else if (st === 'swipe') {
      A.k = Math.min(0.55, k * 0.55);
      if (k < 0.6) { face(b, P.x, P.z, dt, 2.2); b.tel.rot = b.rot; }
      b.tel.k = k;
      b.tel.x = b.x;
      b.tel.z = b.z;
      if (k >= 1 && !b.hitDone) {
        b.hitDone = true;
        play?.('kdwSwipe');
        play?.('kdwSlam');
        const R = b.ai.reach + 2.5;
        if (dist < R + 0.5 && Math.abs(angDiff(Math.atan2(dx, dz), b.rot)) < 1.15) ev.push({ type: 'hurt', dmg: bossHit(b, 'swipe'), kx: dx, kz: dz, what: 'swipe', big: true });
        for (let q = -2; q <= 2; q++) {
          const a = b.rot + q * 0.4;
          fx?.burst(b.x + Math.sin(a) * R * 0.8, b.y + 0.5, b.z + Math.cos(a) * R * 0.8, { n: 12, color: col, speed: 6, up: 4, life: 0.6, floor: b.y });
        }
        shatter(b.x + Math.sin(b.rot) * R * 0.6, b.y + 0.2, b.z + Math.cos(b.rot) * R * 0.6, 6, 1.4, 0xdfefff, 5);
        ev.push({ type: 'shake', k: 0.6 });
        b.sq = 0.4;
      }
      if (b.hitDone) A.k = 0.55 + Math.min(0.45, (b.t - b.T) * 1.2);
      if (b.t > b.T + 0.55) endBossMove(b, 0.9);
    } else if (st === 'slam') {
      // 縮低儲力（0 → 0.45）→ 跳起（0.45 → 1）→ 落地震 → 收
      b.tel.k = k;
      b.tel.x = b.x;
      b.tel.z = b.z;
      A.k = Math.min(0.55, (k / 0.45) * 0.55);
      A.air = k > 0.45 && !b.hitDone ? 1 : 0;
      b.yOff = k > 0.45 ? Math.sin(((k - 0.45) / 0.55) * PI) * 5 : 0;
      if (k >= 1 && !b.hitDone) {
        b.hitDone = true;
        b.yOff = 0;
        b.sq = 1;
        play?.('kdwSlam');
        wave(b.x, b.y, b.z, 9, col, 0.6);
        wave(b.x, b.y, b.z, 12, [2.6, 2.6, 2.6], 0.5);
        fx?.burst(b.x, b.y + 0.4, b.z, { n: 110, color: [1.6, 1.8, 2.2], speed: 12, up: 7, life: 1, floor: b.y });
        shatter(b.x, b.y, b.z, 16, 2.4, SHARD_TINT[b.kind] === 0xc62828 ? 0xdfefff : SHARD_TINT[b.kind], 9);
        ev.push({ type: 'shake', k: 1.4 });
        if (dist < 9 && P.y - P.ground < 0.6) ev.push({ type: 'hurt', dmg: bossHit(b, 'slam'), kx: dx, kz: dz, what: 'slam', big: true });
        if (b.enraged) shock(b.x, b.z, b.y, 13, col, bossHit(b, 'rings'));
      }
      if (b.hitDone) A.k = 0.55 + Math.min(0.45, ((b.t - b.T) / 0.7) * 0.45);
      if (b.t > b.T + 0.7) endBossMove(b, 1.2);
    } else if (st === 'charge') {
      if (b.t < b.T) {
        b.tel.k = k;
        A.k = k * 0.55;
        b.rot += clamp(angDiff(b.dir, b.rot), -dt * 6, dt * 6);
        if (Math.random() < dt * 14) fx?.burst(b.x - Math.sin(b.rot) * 1.5, b.y + 0.2, b.z - Math.cos(b.rot) * 1.5, { n: 4, color: [1.6, 1.7, 2.0], speed: 3, up: 2, life: 0.5, floor: b.y }); // 刨地
      } else {
        // 衝！
        if (!b.charge0) { b.charge0 = { x: b.x, z: b.z }; play?.('kdwCharge'); }
        A.k = 0.6;
        A.move = 1;
        A.run = 1;
        const sp = 26 / fast;
        b.x += Math.sin(b.dir) * sp * dt;
        b.z += Math.cos(b.dir) * sp * dt;
        if (Math.random() < dt * 40) fx?.burst(b.x, b.y + 0.3, b.z, { n: 5, color: [1.6, 1.7, 2.0], speed: 3, up: 3, life: 0.6, floor: b.y });
        // 喺條路上面 + 未打過
        const ox = P.x - b.x, oz = P.z - b.z;
        if (!b.hitDone && Math.hypot(ox, oz) < b.rad + 1.6) {
          b.hitDone = true;
          ev.push({ type: 'hurt', dmg: bossHit(b, 'charge'), kx: Math.sin(b.dir) * 2 + ox, kz: Math.cos(b.dir) * 2 + oz, what: 'charge', big: true });
        }
        if (Math.hypot(b.x - b.charge0.x, b.z - b.charge0.z) >= b.len) {
          b.charge0 = null;
          play?.('kdwLand');
          wave(b.x, b.y, b.z, 5, col, 0.4);
          fx?.burst(b.x + Math.sin(b.dir) * 2, b.y + 0.3, b.z + Math.cos(b.dir) * 2, { n: 30, color: [1.6, 1.8, 2.2], speed: 7, up: 4, life: 0.7, floor: b.y });
          ev.push({ type: 'shake', k: 0.7 });
          b.sq = 0.7;
          endBossMove(b, 1.0);
        }
      }
    } else if (st === 'volley') {
      face(b, P.x, P.z, dt, 4);
      const gap = 0.18;
      A.k = b.fired ? 0.55 + Math.min(0.45, ((b.t - b.T - (b.fired - 1) * gap) / 0.3) * 0.45) : Math.min(0.55, k * 0.55);
      A.warn = b.fired ? 0 : k;
      while (b.t >= b.T + b.fired * gap && b.fired < b.n) {
        const q = b.fired - (b.n - 1) / 2;
        const lead = 0.6 + Math.random() * 0.4;
        const tx = P.x + P.vx * lead + Math.cos(b.rot) * q * 3.2;
        const tz = P.z + P.vz * lead - Math.sin(b.rot) * q * 3.2;
        const m = muzzleOf(b);
        lob(b.ai.proj, m.x, m.y, m.z, tx, tz, { T: 1.15, R: 2.4, dmg: bossHit(b, 'volley'), arc: 7, what: 'volley' });
        fx?.burst(m.x, m.y, m.z, { n: 10, color: col, speed: 4, up: 2, life: 0.4 });
        play?.('kdwThrow');
        b.fired++;
        A.shot = b.fired;
        A.k = 0.55;
      }
      if (b.t > b.T + b.n * gap + 0.5) endBossMove(b, 1.0);
    } else if (st === 'rain') {
      // 天上跌嘢：圍住你周圍一個個紅圈
      const gap = 0.16;
      const tEnd = b.T * 0.5 + (b.n - 1) * gap;
      A.k = b.fired >= b.n ? 0.55 + Math.min(0.45, ((b.t - tEnd) / 0.6) * 0.45) : Math.min(0.55, k * 0.55);
      A.warn = b.fired >= b.n ? 0 : Math.min(1, k * 1.5);
      while (b.t >= b.T * 0.5 + b.fired * gap && b.fired < b.n) {
        const near = b.fired === 0 || b.fired % 3 === 0;
        const a = Math.random() * PI * 2;
        const r = near ? 0 : 3 + Math.random() * 9;
        let tx = P.x + P.vx * 0.5 + Math.cos(a) * r, tz = P.z + P.vz * 0.5 + Math.sin(a) * r;
        const dc = Math.hypot(tx - c.x, tz - c.z);
        if (dc > map.barrierR - 2) { tx = c.x + ((tx - c.x) / dc) * (map.barrierR - 2); tz = c.z + ((tz - c.z) / dc) * (map.barrierR - 2); }
        const kind = b.ai.rainKind;
        lob(kind, tx + (kind === 'pillar' ? 0 : 3), b.y + (kind === 'pillar' ? 20 : 26), tz, tx, tz, { T: kind === 'pillar' ? 1.4 : 1.3, R: 2.7, dmg: bossHit(b, 'rain'), arc: 0, what: 'rain', drop: true });
        b.fired++;
      }
      if (b.t > b.T * 0.5 + b.n * gap + 0.6) endBossMove(b, 1.4);
    } else if (st === 'rings') {
      b.tel.k = k;
      b.tel.x = b.x;
      b.tel.z = b.z;
      const gap = 0.55;
      if (!b.fired) A.k = Math.min(0.55, k * 0.55);
      else {
        const ph = (b.t - b.T - (b.fired - 1) * gap) / gap;
        A.k = ph < 0.4 ? 0.55 + (ph / 0.4) * 0.45 : b.fired < 3 ? ((ph - 0.4) / 0.6) * 0.55 : 1;
      }
      while (b.t >= b.T + b.fired * gap && b.fired < 3) {
        play?.('kdwSlam');
        shock(b.x, b.z, b.y, 12, col, bossHit(b, 'rings'));
        wave(b.x, b.y, b.z, 4, col, 0.3);
        fx?.burst(b.x, b.y + 0.3, b.z, { n: 30, color: [1.6, 1.8, 2.2], speed: 8, up: 4, life: 0.6, floor: b.y });
        ev.push({ type: 'shake', k: 0.6 });
        b.fired++;
        b.sq = 0.7;
        A.k = 0.55;
      }
      if (b.fired >= 3 && b.t > b.T + 3 * gap) endBossMove(b, 1.2);
    } else if (st === 'beam') {
      // 預警（一條線）→ 掃一圈（跳過佢！）
      if (b.t < b.T) {
        b.tel.k = k;
        b.tel.x = b.x;
        b.tel.z = b.z;
        b.tel.rot = b.beamA;
        A.k = k * 0.55;
        if (Math.random() < dt * 20) fx?.burst(b.x + Math.sin(b.rot) * 1.5, b.y + b.height * 0.7, b.z + Math.cos(b.rot) * 1.5, { n: 3, color: [2.6, 0.6, 2.0], speed: -2, up: 0, life: 0.4 });
      } else {
        freeTel(b.tel);
        b.tel = null;
        A.k = 0.6;
        A.beam = 1;
        const SW = 3.2 * fast; // 掃一圈幾耐
        const prevA = b.beamA;
        b.beamA += (b.sweepDir * PI * 2 * dt) / SW;
        b.rot = b.beamA;
        beamMesh.visible = true;
        beamMesh.position.set(b.x, b.y + 0.9, b.z);
        beamMesh.rotation.y = b.beamA;
        beamMesh.scale.set(0.5 + Math.sin(time * 40) * 0.1, 0.7, 34);
        // 打中：條光喺呢格掃過你嘅角度 + 你冇跳
        const pa = Math.atan2(dx, dz);
        const crossed = Math.sign(angDiff(pa, prevA)) !== Math.sign(angDiff(pa, b.beamA)) && Math.abs(angDiff(pa, b.beamA)) < 0.5;
        if (crossed && dist < 34 && P.y - P.ground < 0.7 && !b.beamHit) {
          b.beamHit = true;
          ev.push({ type: 'hurt', dmg: bossHit(b, 'beam'), kx: dx, kz: dz, what: 'beam' });
        }
        if (Math.random() < dt * 30) {
          const rr = 4 + Math.random() * 28;
          fx?.burst(b.x + Math.sin(b.beamA) * rr, b.y + 0.4, b.z + Math.cos(b.beamA) * rr, { n: 3, color: [2.6, 0.6, 2.0], speed: 2, up: 3, life: 0.4, floor: b.y });
        }
        if (b.t > b.T + SW) {
          beamMesh.visible = false;
          b.beamHit = false;
          endBossMove(b, 1.2);
        }
      }
    } else if (st === 'summon') {
      A.k = k;
      A.warn = k < 0.55 ? k : 0;
      if (k >= 0.6 && !b.hitDone) {
        b.hitDone = true;
        b.sq = 0.5;
        ev.push({ type: 'shake', k: 0.5 });
        const n = b.enraged ? 3 : 2;
        for (let q = 0; q < n; q++) {
          const a = b.rot + (q - (n - 1) / 2) * 1.2;
          const mx = b.x + Math.sin(a) * 6, mz = b.z + Math.cos(a) * 6;
          const entry = { id: b.ai.minion, hp: 70 + (b.kind === 'titan' ? 80 : 0), damage: 9, speed: 5, ring: 1, move: b.ai.minion === 'iceGolem' ? 'slam' : b.ai.minion === 'evilSnowman' ? 'throw' : 'leap' };
          const m = spawnMonster(entry, mx, mz, { minion: true });
          if (m) {
            m.awake = true;
            m.state = 'chase';
            b.minions++;
            m.owner = b;
            fx?.burst(mx, ground(mx, mz) + 1, mz, { n: 40, color: col, speed: 6, up: 6, life: 0.9 });
            wave(mx, ground(mx, mz), mz, 3, col, 0.4);
          }
        }
      }
      if (k >= 1) endBossMove(b, 1.0);
    } else if (st === 'blink') {
      // ✨ 瞬移（Aurora King）
      A.k = k;
      const s = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2;
      b.model.root.scale.setScalar(Math.max(0.05, s));
      if (k >= 0.5 && !b.hitDone) {
        b.hitDone = true;
        fx?.burst(b.x, b.y + 3, b.z, { n: 50, color: col, speed: 6, up: 4, life: 0.8 });
        const a = Math.random() * PI * 2;
        let nx = P.x + Math.cos(a) * 12, nz = P.z + Math.sin(a) * 12;
        const dc = Math.hypot(nx - c.x, nz - c.z);
        if (dc > map.barrierR - 5) { nx = c.x + ((nx - c.x) / dc) * (map.barrierR - 5); nz = c.z + ((nz - c.z) / dc) * (map.barrierR - 5); }
        // 唔好閃去祭壇後面
        if (segDist(c.x, c.z, P.x, P.z, nx, nz) < 5) { const pa = Math.atan2(P.x - c.x, P.z - c.z); nx = P.x + Math.sin(pa) * 12; nz = P.z + Math.cos(pa) * 12; }
        b.x = nx;
        b.z = nz;
        b.rot = Math.atan2(P.x - b.x, P.z - b.z);
        fx?.burst(b.x, b.y + 3, b.z, { n: 50, color: col, speed: 6, up: 4, life: 0.8 });
        play?.('kdwBlink');
      }
      if (k >= 1) {
        b.model.root.scale.setScalar(1);
        endBossMove(b, 0.4);
      }
    } else {
      // chase：行去你度（祭壇擋住就兜過去，唔會企喺祭壇後面）
      b.cd -= dt;
      let tx = P.x, tz = P.z;
      const need = 3.6 + b.rad + 1.2;
      if (dist > 4 && segDist(c.x, c.z, b.x, b.z, P.x, P.z) < need) {
        const ab = Math.atan2(b.x - c.x, b.z - c.z), ap = Math.atan2(P.x - c.x, P.z - c.z);
        const side = Math.sign(angDiff(ap, ab)) || 1;
        const wa = ab + side * 0.9;
        tx = c.x + Math.sin(wa) * (need + 1.5);
        tz = c.z + Math.cos(wa) * (need + 1.5);
      }
      const blocked = tx !== P.x;
      if (b.cd <= 0 && !blocked) {
        startBossMove(b, pickMove(b, P, dist), P);
      } else if (dist > b.ai.reach * 0.8 || blocked) {
        const sp = b.ai.speed * (b.enraged ? 1.25 : 1);
        face(b, tx, tz, dt, 3);
        b.x += Math.sin(b.rot) * sp * dt;
        b.z += Math.cos(b.rot) * sp * dt;
        A.move = 1;
      } else face(b, P.x, P.z, dt, 3);
    }
    if (b.tel && b.tel.k > A.warn) A.warn = b.tel.k;
    // 喺極光牆入面
    const dc = Math.hypot(b.x - c.x, b.z - c.z);
    const lim = map.barrierR - b.rad - 1;
    if (dc > lim) { b.x = c.x + ((b.x - c.x) / dc) * lim; b.z = c.z + ((b.z - c.z) / dc) * lim; }
    // 唔好企喺祭壇入面
    const da = Math.hypot(b.x - c.x, b.z - c.z);
    if (da < 3.6 + b.rad && st !== 'charge') { const a = Math.atan2(b.x - c.x, b.z - c.z); b.x = c.x + Math.sin(a) * (3.6 + b.rad); b.z = c.z + Math.cos(a) * (3.6 + b.rad); }
    b.y = ground(b.x, b.z);
    b.model.root.position.set(b.x, b.y + b.yOff + (b.ai.fly ? 0.4 : 0), b.z);
    b.model.root.rotation.y = b.rot;
    b.model.root.rotation.x = 0;
    // 壓扁（落地 / 踩地）+ 預備時縮低少少
    if (st !== 'blink') {
      const wind = A.atk && A.k < 0.55 && st !== 'roar' && st !== 'rage' && st !== 'stagger' ? (A.k / 0.55) * 0.06 : 0;
      const sy = 1 - wind - b.sq * 0.16 + (A.air ? 0.06 : 0);
      const sxz = 1 + wind * 0.5 + b.sq * 0.09 - (A.air ? 0.03 : 0);
      b.model.root.scale.set(sxz, sy, sxz);
    }
    b.model.animate(time, dt, A);
    // 預警：身後發光（唔再成隻變紅）
    placeHalo(b, P, b.y + b.yOff + b.height * 0.55, b.height * 1.15, A.warn > 0.15 ? 0.35 + A.warn * 0.55 : b.glow * 0.4, time);
    // 光
    light.on = true;
    light.x = b.x; light.y = b.y + b.height * 0.7; light.z = b.z;
    light.k = 0.6 + b.glow + A.warn * 0.4 + b.rageK * 0.3;
    light.kind = b.kind;
  }

  // ================= 每格 =================
  function update(dt, time, P) {
    const ev = [];
    // 冰怪
    for (let i = monsters.length - 1; i >= 0; i--) {
      const f = monsters[i];
      if (f.stunT > 0 && (f.stunT -= dt) <= 0) { f.stunT = 0; f.frozen = f.dizzy = false; if (f.flash <= 0) setMats(f, null); }
      if (f.flash > 0 && (f.flash -= dt) <= 0) setMats(f, f.frozen ? ICE_MAT : null);
      if (f.dead) {
        // 💥 先脹一脹、閃白（0.12 秒）→ 先碎開
        f.deadT = (f.deadT || 0) + dt;
        if (f.deadT < 0.12) {
          const k = f.deadT / 0.12;
          f.obj.scale.set(f.scale * (1 + k * 0.22), f.scale * (1 - k * 0.12), f.scale * (1 + k * 0.22));
          setMats(f, Math.sin(f.deadT * 90) > 0 ? FLASH_MAT : null);
          if (f.halo) f.halo.visible = false;
          continue;
        }
        const y = f.y + 0.9 * f.scale;
        shatter(f.x, y, f.z, 14 + Math.round(f.scale * 6), 1.2 * f.scale, f.def.tint || 0xbfe9ff, 6);
        fx?.burst(f.x, y, f.z, { n: 36, color: [1.4, 2.1, 2.8], speed: 7, up: 5, life: 0.9, floor: f.y });
        fx?.burst(f.x, y, f.z, { n: 12, color: [2.8, 2.8, 2.8], speed: 8, up: 6, life: 0.5, floor: f.y });
        wave(f.x, f.y, f.z, 2.4, [1.6, 2.4, 2.8], 0.35);
        play?.('kdwShatter');
        if (f.owner) f.owner.minions = Math.max(0, f.owner.minions - 1);
        ev.push({ type: 'dead', x: f.x, y, z: f.z, f });
        f.obj.removeFromParent();
        freeTel(f.tel);
        monsters.splice(i, 1);
        continue;
      }
      // 擊退
      f.x += f.kx * dt;
      f.z += f.kz * dt;
      f.kx *= Math.max(0, 1 - dt * 7);
      f.kz *= Math.max(0, 1 - dt * 7);
      updateMonster(f, dt, time, P, ev);
      if (f.tel && f.state === 'windup') placeTel(f.tel);
      // 撞樹 / 石 + 唔好疊埋一齊
      _p.set(f.x, f.y, f.z);
      resolveCircle(_p, f.rad, 2, map.near(f.x, f.z, f.rad + 3));
      f.x = _p.x;
      f.z = _p.z;
      f.y = ground(f.x, f.z);
      // 打 Boss 嗰陣：細怪唔出得極光牆，外面嘅怪入唔到
      if (map.barrierOn) {
        const c = map.center;
        const dc = Math.hypot(f.x - c.x, f.z - c.z) || 1e-3;
        if (f.minion && dc > map.barrierR - 1.5) { f.x = c.x + ((f.x - c.x) / dc) * (map.barrierR - 1.5); f.z = c.z + ((f.z - c.z) / dc) * (map.barrierR - 1.5); }
        if (!f.minion && dc < map.barrierR + 1.5) { f.x = c.x + ((f.x - c.x) / dc) * (map.barrierR + 1.5); f.z = c.z + ((f.z - c.z) / dc) * (map.barrierR + 1.5); }
      }
      f.jump = f.state === 'leapAir' ? f.jump : Math.max(0, f.jump - dt * 2.5);
      f.tilt = Math.max(0, f.tilt - dt * 2.2);
      f.anim.phase += dt * (f.anim.moving ? 7 * 1.1 : 0);
      animateMonster(f, dt, time);
      // 🎬 Wilderness 加多層動畫：呼吸、行路左右搖、預備縮低向後 → 出手向前撲、落地壓扁、被打彈一彈
      f.sq = Math.max(0, (f.sq || 0) - dt * 5);
      f.lunge = Math.max(0, (f.lunge || 0) - dt * 4);
      let sy = 1 + Math.sin(time * 2.2 + f.seed) * 0.025, sxz = 1, lean = 0;
      let roll = Math.sin(f.anim.phase) * 0.08 * f.anim.moving;
      if (f.stunT > 0 && !f.dead) {
        // 💫 暈（Rune Bonk Bat）= 左右搖 + 黃星；🧊 結冰 = 白閃閃
        if (f.dizzy) roll += Math.sin(time * 13) * 0.16;
        if (Math.random() < dt * 7) fx?.burst(f.x + (Math.random() - 0.5) * f.rad, f.y + 1.9 * f.scale, f.z + (Math.random() - 0.5) * f.rad, { n: 2, color: f.frozen ? [2.2, 2.6, 2.8] : [2.8, 2.4, 0.4], speed: 1.2, up: 1.5, life: 0.5 });
      }
      if (f.state === 'windup') {
        const w = Math.min(1, f.t / f.wT);
        sy -= 0.12 * w;
        sxz += 0.07 * w;
        lean = -0.22 * w + Math.sin(time * 40) * 0.025 * w; // 向後拉 + 震（就嚟打）
      } else if (f.state === 'leapAir') {
        sy += 0.14;
        sxz -= 0.06;
        lean = 0.3;
      } else if (f.state === 'alert') lean = -0.15;
      lean += f.lunge * 0.35;
      sy -= f.sq * 0.3;
      sxz += f.sq * 0.18;
      if (f.spawnT <= 0) f.obj.scale.set(f.scale * sxz, f.scale * sy, f.scale * sxz);
      f.obj.position.set(f.x, f.y + f.jump, f.z);
      f.obj.rotation.set(-f.tilt + lean, f.rot, roll, 'YXZ');
      // ✨ 預警 = 身後紅光暈（唔再成隻變紅）+ 地上紅圖
      if (f.flash <= 0) setMats(f, f.frozen ? ICE_MAT : null);
      monsterHalo(f, P, f.state === 'windup' ? 0.35 + 0.6 * Math.min(1, f.t / f.wT) : 0, time);
    }
    // 怪之間推開
    for (let i = 0; i < monsters.length; i++) {
      const a = monsters[i];
      for (let j = i + 1; j < monsters.length; j++) {
        const b = monsters[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = a.rad + b.rad;
        if (d < min && d > 1e-4) {
          const push = (min - d) * 0.5;
          a.x -= (dx / d) * push; a.z -= (dz / d) * push;
          b.x += (dx / d) * push; b.z += (dz / d) * push;
        }
      }
    }
    // Boss
    if (!boss || boss.dead) {
      light.k = Math.max(0, light.k - dt * (light.k > 1.5 ? 4 : 1.5));
      light.on = light.k > 0.02;
    }
    updateDebris(dt);
    if (boss && !boss.dead) {
      if (boss.flash > 0 && (boss.flash -= dt) <= 0) setMats(boss, null);
      updateBoss(boss, dt, time, P, ev);
      if (boss.tel) placeTel(boss.tel);
      if (boss.dead) {
        const b = boss;
        boss = { ...b, dead: true, hp: 0 }; // 留住名同血條（HUD 散走）
        boss.model = null;
        beamMesh.visible = false;
      }
    }
    // 拋射物
    for (let i = flying.length - 1; i >= 0; i--) {
      const q = flying[i];
      q.t += dt;
      const k = Math.min(1, q.t / q.T);
      const m = q.p.m;
      if (q.p.kind === 'pillar') {
        // 極光光柱：預警之後由天打落嚟
        m.position.set(q.x1, q.y1 + 20, q.z1);
        m.scale.set(k > 0.8 ? 1 : 0.15, 1, k > 0.8 ? 1 : 0.15);
        m.material.opacity = k > 0.8 ? 0.85 : 0.25;
      } else {
        m.position.set(q.x0 + (q.x1 - q.x0) * k, q.y0 + (q.y1 - q.y0) * k + Math.sin(k * PI) * q.arc, q.z0 + (q.z1 - q.z0) * k);
        m.rotation.x += dt * 7;
        m.rotation.z += dt * 5;
        if (q.p.kind === 'icicle' || q.p.kind === 'missile') m.rotation.set(0, 0, 0);
      }
      q.ring.k = k;
      placeTel(q.ring);
      if (k >= 1) {
        const col = PROJ[q.p.kind].burst;
        fx?.burst(q.x1, q.y1 + 0.5, q.z1, { n: 30, color: col, speed: 7, up: 5, life: 0.8, floor: q.y1 });
        wave(q.x1, q.y1, q.z1, q.R, col, 0.35);
        play?.(q.drop ? 'kdwRain' : 'kdwSplat');
        if (q.p.kind === 'boulder' || q.p.kind === 'rock' || q.p.kind === 'icicle') shatter(q.x1, q.y1 + 0.3, q.z1, 5, 1.2, q.p.kind === 'icicle' ? 0xcff3ff : 0x7a808c, 5);
        if (Math.hypot(P.x - q.x1, P.z - q.z1) < q.R + 0.3 && P.y - P.ground < 1.4) ev.push({ type: 'hurt', dmg: q.dmg, kx: P.x - q.x1, kz: P.z - q.z1, what: q.what });
        q.p.on = false;
        q.p.m.visible = false;
        freeTel(q.ring);
        flying.splice(i, 1);
      }
    }
    // 跳過嘅震波環
    for (let i = shocks.length - 1; i >= 0; i--) {
      const s = shocks[i];
      const prev = s.r;
      s.r += s.speed * dt;
      s.m.scale.set(s.r, 0.9, s.r);
      s.m.material.opacity = 0.75 * Math.max(0, 1 - s.r / (map.barrierR + 4));
      const d = Math.hypot(P.x - s.x, P.z - s.z);
      if (!s.hit && d >= prev - 0.6 && d <= s.r + 0.6 && P.y - P.ground < 0.75) {
        s.hit = true;
        ev.push({ type: 'hurt', dmg: s.dmg, kx: P.x - s.x, kz: P.z - s.z, what: 'shockwave' });
      }
      if (s.r > map.barrierR + 4) {
        s.m.removeFromParent();
        s.m.material.dispose();
        shocks.splice(i, 1);
      }
    }
    // 衝擊波圈
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.t += dt;
      const k = w.t / w.T;
      w.m.scale.setScalar(0.3 + k * w.R);
      w.m.material.opacity = Math.max(0, 1 - k);
      if (k >= 1) {
        w.m.removeFromParent();
        w.m.material.dispose();
        waves.splice(i, 1);
      }
    }
    updateChunks(dt);
    return ev;
  }

  function clearMonsters() {
    for (const f of monsters) { f.obj.removeFromParent(); freeTel(f.tel); }
    monsters.length = 0;
  }
  function clearFlying() {
    for (const q of flying) { q.p.on = false; q.p.m.visible = false; freeTel(q.ring); }
    flying.length = 0;
    for (const s of shocks) { s.m.removeFromParent(); s.m.material.dispose(); }
    shocks.length = 0;
    beamMesh.visible = false;
  }
  function clear() {
    clearDebris();
    light.k = 0;
    light.on = false;
    clearMonsters();
    clearBoss();
    clearFlying();
    for (const w of waves) { w.m.removeFromParent(); w.m.material.dispose(); }
    waves.length = 0;
    for (const t of tels) freeTel(t);
    for (const c of ch) c.life = 0;
    for (let i = 0; i < CHUNKS; i++) chunkIM.setMatrixAt(i, _m4.makeScale(0, 0, 0));
    chunkIM.instanceMatrix.needsUpdate = true;
  }

  return {
    group, monsters, spawnMonster, spawnBoss, bossSpot, light, update, hit, damage, clear, clearMonsters, clearFlying, shatter,
    clearBoss() { clearBoss(); clearFlying(); boss = null; },
    get boss() { return boss; },
    get alive() { return monsters.length; },
  };
}

function mergeGeos(list) {
  // 細 helper（唔想再 import BufferGeometryUtils 一次）
  let n = 0;
  for (const g of list) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3);
  let o = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.set(g.attributes.position.array, o);
    o += g.attributes.position.array.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return out;
}
