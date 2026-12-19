// 🐉 Issue #41「Dragon update」第 2 部分：4 個原創聖誕生態區 —— 玩法控制（傳送門、冰龍戰、Boss 冰息、第一次入嚟嘅公告）
// 地圖／裝飾：src/xmasWorldArt.js；寵物：src/xmasPets*.js；Boss 樣：src/xmasBossModels.js；位置同資料：src/data/xmasBiomes.js
//
// 流程：
//   🎄 Christmas Hall（12 月）／Hub（其他月份）入面一道 ❄️ Frostway Portal → ❄️ Frostway Crossing（大道）
//   → 4 道閘：🪖 Clockwork Toyworks、🍭 Gumdrop Grove、🏡 Hearthglow Hamlet、🏰 Frostspire Citadel
//   → 抱住動物行入大道西頭嘅 🌀 返 Hub 傳送門 = 送返 Hub（救援成功）
//   🏰 Citadel 盡頭：😈 Krampus 冰咒水晶柱，撳 E → 🐉 冰龍戰（Glacius）：
//      ❤️ 5 下命；龍輪住出 3 招（❄️ 冰息扇形、🧊 冰柱雨、💥 尾巴震波圈 —— 跳過佢！），出完就攰（DRAGON_TIRED_SECONDS 秒）
//      → 行埋去撳 E 打碎佢身上一粒咒水晶；打碎晒 3 粒 = 救返 Glacius → 💰 + 🌨️ Snowglobe Shard（SNOWGLOBE 變異）
//   平時（唔係打緊）Glacius 係 Biome 14 嘅 Boss：你抱住佢區嘅寵物就追你，追緊間中噴冰息（中咗 = 慢落嚟）
//
// 用法（main.js）：
//   const xmasBio = createXmasBiomes({ scene, camera, player, bosses, popup, announce, play, travel, flash, getCarrying })
//   每格：xmasBio.update(dt, time, camera.position)；E：xmasBio.interaction(pos)；滑鼠：xmasBio.click(pos)
//   測試：game.xmasBiomes.go('toy'|'candy'|'hamlet'|'citadel'|'way'|'portal')、.open(bool)、.spawn(name)、.fight()、.win()、.lose()、.state
import * as THREE from 'three';
import { state, save } from './state.js';
import { addGear } from './data/gears.js';
import { short } from './format.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { addSounds } from './sound.js';
import { moveOpts } from './player.js';
import { animateRig } from './bosses.js';
import { xmasWorld, addCollider } from './world.js';
import { WINTER_EVENT_ON } from './data/winter.js';
import { XMAS_ZONES, FROSTSPIRE, DRAGON_ARENA, CURSE_PILLAR, RETURN_PORTAL, XMAS_ARRIVE, inXmasWorld, xmasZoneAt, zoneZ, XMAS_BIOME_INFO, FROSTWAY_NAME } from './data/xmasBiomes.js';
import { DRAGON_HEARTS, DRAGON_SHARDS, DRAGON_TIRED_SECONDS, DRAGON_COOLDOWN, DRAGON_REWARD_MONEY, DRAGON_REWARD_SHARDS } from './data/balance.js';

const PI = Math.PI;
// ❄️ Frostway Portal（Hub 嗰邊）：12 月喺 🎄 Christmas Hall 北牆（壁爐東面），其他月份喺 Hub 中間大路東邊嘅草地（面向大路）
// rotY：門面向邊（0 = 面向 +z）
export const HUB_FROST_PORTAL = WINTER_EVENT_ON ? { x: 90, z: 6.4, rotY: 0, where: 'the 🎄 Christmas Hall' } : { x: 10, z: 35.5, rotY: -PI / 2, where: 'the Hub' };
const portalFront = (p, d = 3.2) => ({ x: p.x + Math.sin(p.rotY) * d, z: p.z + Math.cos(p.rotY) * d });

addSounds({
  // 冰龍吼：低沉 + 冰風
  dragonRoar: (t, { tone, noise }) => {
    tone(95, t, 1.4, { type: 'sawtooth', vol: 0.2, slide: 0.55 });
    tone(70, t + 0.06, 1.5, { type: 'sawtooth', vol: 0.16, slide: 0.6 });
    noise(t, 1.3, { vol: 0.28, freq: 700 });
    noise(t + 0.25, 1.0, { vol: 0.12, freq: 5000, type: 'highpass' });
  },
  frostBreath: (t, { noise }) => {
    noise(t, 1.4, { vol: 0.32, freq: 3200, type: 'highpass' });
    noise(t, 1.4, { vol: 0.16, freq: 600 });
  },
  iceCrack: (t, { tone, noise }) => {
    noise(t, 0.15, { vol: 0.45, freq: 2600, q: 1.2, type: 'bandpass' });
    tone(880, t, 0.12, { type: 'triangle', vol: 0.15, slide: 0.6 });
    tone(1320, t + 0.05, 0.18, { type: 'triangle', vol: 0.1, slide: 0.6 });
  },
  shockwave: (t, { tone, noise }) => {
    noise(t, 0.7, { vol: 0.5, freq: 180 });
    tone(48, t, 0.7, { type: 'sine', vol: 0.45, slide: 0.5 });
  },
  dragonFreed: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1047, 1319], 0.12, { type: 'triangle', vol: 0.18 });
    tone(1568, t + 0.7, 0.9, { type: 'sine', vol: 0.12 });
  },
});

// ---------- 小工具 ----------
const glowM = (c, k = 1.6, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3, ...extra });
const addM = (c, o = 0.6) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

// 傳送門（冰拱門 + 轉緊嘅漩渦），回傳 { group, update(t) }
function buildPortal(scene, p, { title, sub, theme = THEMES.ice }) {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.rotY;
  scene.add(g);
  const ice = new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.15, metalness: 0.1, emissive: 0x4fa8e0, emissiveIntensity: 0.35, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.8, roughness: 0.3, emissive: 0x5a3a00, emissiveIntensity: 0.4 });
  const W = 2.4; // 門口一半闊
  const H = 5.2;
  // 台
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.3, 28), snow);
  dais.position.y = 0.15;
  dais.receiveShadow = true;
  g.add(dais);
  // 兩條冰柱（拐杖糖紋：紅白相間嘅環）
  for (const s of [-1, 1]) {
    addCollider(p.x + Math.cos(p.rotY) * s * (W + 0.45), p.z - Math.sin(p.rotY) * s * (W + 0.45), 0.6); // 柱擋路
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, H, 8), ice);
    col.position.set(s * (W + 0.45), H / 2 + 0.3, 0);
    col.castShadow = true;
    g.add(col);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.08, 6, 14), i % 2 ? red : snow);
      ring.rotation.x = PI / 2;
      ring.position.set(s * (W + 0.45), 0.9 + i * 0.95, 0);
      g.add(ring);
    }
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), glowM(0x9fe6ff, 1.4, { flatShading: true }));
    cap.scale.y = 1.6;
    cap.position.set(s * (W + 0.45), H + 0.9, 0);
    g.add(cap);
  }
  // 拱頂
  const arch = new THREE.Mesh(new THREE.TorusGeometry(W + 0.45, 0.42, 8, 24, PI), ice);
  arch.position.y = H + 0.3;
  arch.castShadow = true;
  g.add(arch);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glowM(0xffe082, 2.2));
  star.position.y = H + W + 1.4;
  g.add(star);
  for (const s of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), red);
    bow.scale.set(1.4, 0.8, 0.6);
    bow.position.set(s * 0.45, H + W + 0.55, 0.3);
    g.add(bow);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), gold);
  knot.position.set(0, H + W + 0.55, 0.35);
  g.add(knot);
  // 漩渦：幾層轉緊嘅透明圈
  const swirl = new THREE.Group();
  swirl.position.y = 0.3 + (H + W) / 2 - 0.2;
  g.add(swirl);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(W + 0.1, 40), addM(0x4fc3f7, 0.35));
  disc.scale.y = (H + W) / (2 * (W + 0.1)) * 0.95;
  swirl.add(disc);
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.6 + i * 0.5, 0.07, 6, 40, PI * 1.4), addM(i % 2 ? 0xffffff : 0x80d8ff, 0.7));
    r.scale.y = disc.scale.y;
    r.position.z = 0.02 * i;
    swirl.add(r);
    rings.push(r);
  }
  // 牌
  const sign = makeSign([{ text: title, size: 0.34, color: '#ffffff' }, { text: sub, size: 0.2 }], 5.2, 1.6, theme);
  sign.position.set(0, H + W + 2.9, 0.1);
  g.add(sign);
  const back = sign.clone();
  back.rotation.y = PI;
  back.position.z = -0.1;
  g.add(back);
  return {
    group: g,
    update(t) {
      rings.forEach((r, i) => (r.rotation.z = t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1)));
      disc.material.opacity = 0.3 + Math.sin(t * 2.2) * 0.08;
      star.rotation.y = t * 1.5;
    },
  };
}

// 😈 Krampus 冰咒水晶柱（撳 E 開戰）；救咗龍就收埋，冷卻完再出返
function buildCursePillar(scene) {
  const g = new THREE.Group();
  g.position.set(CURSE_PILLAR.x, 0, CURSE_PILLAR.z);
  scene.add(g);
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a2f45, roughness: 0.8, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 0.9, 6), stone);
  base.position.y = 0.45;
  base.castShadow = true;
  g.add(base);
  const crystalM = glowM(0xb0144f, 1.4, { flatShading: true, transparent: true, opacity: 0.92 });
  const crystals = new THREE.Group();
  crystals.position.y = 0.9;
  g.add(crystals);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 + (i === 0 ? 0.5 : 0), 0), crystalM);
    c.scale.set(1, i === 0 ? 3.4 : 1.8 + (i % 3) * 0.4, 1);
    const a = (i / 5) * PI * 2;
    c.position.set(i === 0 ? 0 : Math.cos(a) * 0.9, i === 0 ? 1.7 : 0.8, i === 0 ? 0 : Math.sin(a) * 0.9);
    c.rotation.set(i === 0 ? 0 : Math.sin(a) * 0.5, a, i === 0 ? 0 : Math.cos(a) * 0.5);
    crystals.add(c);
  }
  // 兩隻細 Krampus 角（彎彎嘅），話俾人知係佢搞鬼
  const horn = new THREE.MeshStandardMaterial({ color: 0x2b1b14, roughness: 0.6 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 6, 12, PI * 0.8), horn);
    h.position.set(s * 1.2, 1.1, 0);
    h.rotation.set(0, PI / 2, s > 0 ? 0.3 : PI - 0.3);
    g.add(h);
  }
  const aura = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 40), addM(0xff1744, 0.45));
  aura.rotation.x = -PI / 2;
  aura.position.y = 0.05;
  g.add(aura);
  const label = makeLabel([{ text: "😈 Krampus's Frost Curse", color: '#ff8a80' }, { text: 'Press E to free the dragon!', color: '#ffffff' }], 1.2);
  label.position.y = 5.2;
  g.add(label);
  addCollider(CURSE_PILLAR.x, CURSE_PILLAR.z, 1.9);
  return {
    group: g,
    label,
    update(t) {
      crystals.rotation.y = t * 0.4;
      crystalM.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.4;
      aura.scale.setScalar(1 + Math.sin(t * 2) * 0.06);
    },
  };
}

// ---------- 冰龍戰嘅招式樣 ----------
function buildFightFx(scene) {
  const g = new THREE.Group();
  scene.add(g);
  // 冰息警告：地上一個紅色扇形
  const coneGeo = new THREE.CircleGeometry(30, 24, -PI / 2 - 0.42, 0.84);
  coneGeo.rotateX(-PI / 2);
  const warnCone = new THREE.Mesh(coneGeo, addM(0xff1744, 0.35));
  warnCone.position.y = 0.08;
  warnCone.visible = false;
  g.add(warnCone);
  // 冰柱雨：警告圈 + 冰柱（一次最多 9 支）
  const markers = [];
  const iceM = new THREE.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x4fc3f7, emissiveIntensity: 0.7, roughness: 0.1, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 28), addM(0xff1744, 0.6));
    ring.rotation.x = -PI / 2;
    ring.position.y = 0.07;
    ring.visible = false;
    g.add(ring);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.6, 6), iceM);
    spike.rotation.x = PI;
    spike.visible = false;
    g.add(spike);
    markers.push({ ring, spike, x: 0, z: 0, t: -1, done: true });
  }
  // 震波圈
  const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.35, 6, 64), new THREE.MeshStandardMaterial({ color: 0xe1f5fe, emissive: 0x80d8ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }));
  wave.rotation.x = PI / 2;
  wave.visible = false;
  g.add(wave);
  return { group: g, warnCone, markers, wave };
}

export function createXmasBiomes({ scene, camera, player, bosses, popup, announce, play, travel, flash, getCarrying }) {
  const xs = (state.xmasBiomes ??= { visited: [], freed: 0, freedAt: 0 });
  xs.visited ??= [];
  xmasWorld.open = !state.xmasBiomesClosed;
  const hubPortal = buildPortal(scene, HUB_FROST_PORTAL, { title: '❄️ FROSTWAY PORTAL', sub: '4 Christmas biomes + the 🐉 ICE DRAGON!' });
  const pillar = buildCursePillar(scene);
  const fx = buildFightFx(scene);
  // 📜 Santa 封信（到達位置隔籬）
  const letter = makeSign([
    { text: '📜 A letter from Santa', size: 0.3, color: '#fff59d' },
    { text: 'Krampus froze my old sky friend', size: 0.2 },
    { text: 'GLACIUS the Frost Dragon! 🐉', size: 0.22, color: '#b3e5fc' },
    { text: 'His castle is the 🏰 Frostspire Citadel.', size: 0.18 },
    { text: 'Break the curse crystals to free him! 🎅', size: 0.18 },
  ], 4.6, 2.6, THEMES.red);
  letter.position.set(XMAS_ARRIVE.x + 4, 2.4, XMAS_ARRIVE.z - 9);
  letter.rotation.y = 0.35;
  scene.add(letter);
  const letterPost = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), new THREE.MeshStandardMaterial({ color: 0x6d4c41 }));
  letterPost.position.set(XMAS_ARRIVE.x + 4, 0.6, XMAS_ARRIVE.z - 9.1);
  scene.add(letterPost);

  const dragonBoss = () => bosses.find((b) => b.biome === FROSTSPIRE);
  const dragonApi = () => dragonBoss()?.rig?.dragon || null;
  const curseBack = () => !xs.freedAt || Date.now() - xs.freedAt > DRAGON_COOLDOWN * 1000;
  let curseWas = null;
  let fight = null;
  let hud = null;
  let lastZone = null;
  let chaseBreath = { t: 4, on: 0 };
  let slowUntil = 0;
  let mySlow = false;
  let tAll = 0;

  // ---- 去邊 ----
  function go(where = 'way') {
    const zone = { toy: XMAS_ZONES[0], candy: XMAS_ZONES[1], hamlet: XMAS_ZONES[2], citadel: XMAS_ZONES[3] }[where];
    if (where === 'portal') {
      const f = portalFront(HUB_FROST_PORTAL, 4.5);
      return travel(f.x, f.z, HUB_FROST_PORTAL.rotY, '❄️ The Frostway Portal!');
    }
    if (where === 'arena') return travel(DRAGON_ARENA.x, CURSE_PILLAR.z + 7, PI, '🐉 The Frost Dragon arena!'); // 咒水晶柱後面、戰場入面，望住龍
    if (zone) return travel(zone.gate.x, zoneZ(zone, 8), zone.north ? 0 : PI, `${XMAS_BIOME_INFO[zone.map - 10].emoji} ${XMAS_BIOME_INFO[zone.map - 10].name}`);
    travel(XMAS_ARRIVE.x, XMAS_ARRIVE.z, XMAS_ARRIVE.rotY, '❄️ Welcome to the FROSTWAY! ❄️');
  }
  function enterWorld() {
    if (!xmasWorld.open) return popup('🔒 The Frostway is closed right now.');
    go('way');
    if (!xs.seenIntro) {
      xs.seenIntro = true;
      save();
      setTimeout(() => announce("🐉 Krampus froze Santa's dragon friend GLACIUS! Free him in the 🏰 Frostspire Citadel!"), 2600);
    }
  }
  function leaveWorld() {
    const f = portalFront(HUB_FROST_PORTAL, 4.2);
    travel(f.x, f.z, HUB_FROST_PORTAL.rotY + PI, getCarrying() ? '🏡 Back in the Hub with your animal!' : '🏡 Back to the Hub!');
  }

  // ---- 冰龍戰 HUD ----
  function showHud() {
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'xmas-dragon-hud';
      hud.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 86px);transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:16px;background:rgba(10,25,60,.78);border:2px solid #80d8ff;color:#fff;font:700 clamp(13px, 1.6vh + 8px, 17px) Fredoka,system-ui,sans-serif;text-align:center;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.4)';
      document.body.appendChild(hud);
    }
    const hearts = '❤️'.repeat(Math.max(0, fight.hearts)) + '🖤'.repeat(Math.max(0, DRAGON_HEARTS - fight.hearts));
    const shards = '💜'.repeat(fight.shards) + '✨'.repeat(DRAGON_SHARDS - fight.shards);
    const tip = fight.phase === 'tired' ? '😴 He is tired! Run in and press <b>E</b> / click!' : fight.tip || '';
    hud.innerHTML = `🐉 GLACIUS · ${hearts}<br><small style="font-weight:600">Curse crystals: ${shards}</small>${tip ? `<br><small style="color:#fff59d">${tip}</small>` : ''}`;
  }
  function hideHud() {
    hud?.remove();
    hud = null;
  }

  // ---- 冰龍戰 ----
  function startFight() {
    const b = dragonBoss();
    const d = dragonApi();
    if (!b || fight) return;
    if (getCarrying()) return popup('🐾 Bring your animal home first!');
    if (!curseBack()) return popup(`💙 Glacius is free! Krampus's curse comes back in ${Math.ceil((DRAGON_COOLDOWN * 1000 - (Date.now() - xs.freedAt)) / 1000)}s.`);
    b.fight = true;
    b.mode = 'guard';
    fight = { phase: 'intro', t: 0, hearts: DRAGON_HEARTS, shards: DRAGON_SHARDS, cycle: 0, step: 0, hitCd: 0, tip: '' };
    d?.setCurse?.(DRAGON_SHARDS);
    d?.setFreed?.(0);
    play('dragonRoar');
    flash?.();
    announce('🐉 GLACIUS WAKES UP! Dodge his attacks, then break the curse crystals!');
    showHud();
  }
  function endFight(result) {
    const b = dragonBoss();
    const d = dragonApi();
    fx.warnCone.visible = false;
    fx.wave.visible = false;
    fx.markers.forEach((m) => { m.ring.visible = m.spike.visible = false; m.done = true; });
    d?.setFly?.(0);
    d?.setBreath?.(0);
    d?.setTired?.(0);
    if (result === 'win') {
      xs.freed = (xs.freed || 0) + 1;
      xs.freedAt = Date.now();
      state.money += DRAGON_REWARD_MONEY;
      addGear('shard_snowglobe', DRAGON_REWARD_SHARDS);
      save();
      d?.setFreed?.(1);
      play('dragonFreed');
      flash?.();
      announce(`💙 You FREED GLACIUS! Krampus's curse is broken! +$${short(DRAGON_REWARD_MONEY)} and 🌨️ ${DRAGON_REWARD_SHARDS} Snowglobe Shard!`);
      setTimeout(() => popup('🎒 Use the 🌨️ Snowglobe Shard on a pet in your Inventory (Gears) for the SNOWGLOBE mutation (x9)!'), 3200);
    } else if (result === 'lose') {
      announce('💥 Glacius knocked you out! Catch your breath and try again!');
      travel(CURSE_PILLAR.x, CURSE_PILLAR.z - 7, PI, '🏰 Frostspire Citadel');
    } else if (result === 'ran') announce('🏃 You ran away! Glacius flew back to his nest.');
    if (b) {
      b.fight = false;
      b.mode = 'return';
      b.group.position.y = 0;
      b.grace = 3;
    }
    fight = null;
    hideHud();
  }
  const faceTo = (b, x, z) => (b.group.rotation.y = Math.atan2(-(x - b.group.position.x), -(z - b.group.position.z)));
  const hurt = (what) => {
    if (fight.hitCd > 0) return;
    fight.hitCd = 1.4;
    fight.hearts -= 1;
    play('hit');
    flash?.();
    popup(`${what} -1 ❤️`);
    if (fight.hearts <= 0) endFight('lose');
  };
  // 一個招式：{ kind, t }
  const ATTACKS = ['breath', 'icicles', 'slam'];
  function updateFight(dt, time, pos) {
    const b = dragonBoss();
    const d = dragonApi();
    if (!b) return endFight('ran');
    const A = DRAGON_ARENA;
    if (Math.hypot(pos.x - A.x, pos.z - A.z) > A.r + 10) return endFight('ran');
    fight.t += dt;
    fight.hitCd = Math.max(0, fight.hitCd - dt);
    const gp = b.group.position;
    const feet = player.feetY ?? 0;
    const speedUp = 1 + fight.cycle * 0.15; // 越打越快
    let moving = 0;
    if (fight.phase === 'intro') {
      d?.roar?.(Math.min(1, fight.t * 2));
      faceTo(b, pos.x, pos.z);
      fight.tip = 'Watch out for the red warnings!';
      if (fight.t > 2.2) {
        d?.roar?.(0);
        nextAttack();
      }
    } else if (fight.phase === 'breath') {
      // 飛去戰場邊（同你隔住中間），落地，望住你，紅色扇形警告 1.3 秒，噴 1.6 秒
      const a = fight.a;
      const tx = A.x + Math.cos(a) * 15;
      const tz = A.z + Math.sin(a) * 15;
      const k = Math.min(1, fight.t / 1.2);
      gp.x += (tx - gp.x) * Math.min(1, dt * 3);
      gp.z += (tz - gp.z) * Math.min(1, dt * 3);
      gp.y = Math.sin(k * PI) * 4;
      d?.setFly?.(k < 1 ? 1 : 0);
      moving = k < 1 ? 0.8 : 0;
      const aim = fight.t < 2.2;
      if (aim) faceTo(b, pos.x, pos.z);
      const rot = b.group.rotation.y;
      fx.warnCone.position.set(gp.x, 0.08, gp.z);
      fx.warnCone.rotation.y = rot;
      fx.warnCone.visible = fight.t > 1.0 && fight.t < 2.4;
      fx.warnCone.material.opacity = 0.25 + 0.2 * Math.abs(Math.sin(time * 12));
      const breathing = fight.t > 2.4 && fight.t < 4.1;
      d?.setBreath?.(breathing ? 1 : fight.t > 2.0 && fight.t < 2.4 ? (fight.t - 2) * 2.5 : 0);
      if (breathing && !fight.breathSound) {
        fight.breathSound = true;
        play('frostBreath');
      }
      if (breathing) {
        const fx_ = -Math.sin(rot);
        const fz = -Math.cos(rot);
        const rx = pos.x - gp.x;
        const rz = pos.z - gp.z;
        const along = rx * fx_ + rz * fz;
        const side = Math.abs(rx * -fz + rz * fx_);
        if (along > 0 && along < 30 && side < along * Math.tan(0.42) + 0.6) hurt('❄️ Frost breath!');
      }
      if (fight.t > 4.5) nextAttack();
    } else if (fight.phase === 'icicles') {
      // 飛高喺上面兜圈，喺你附近跌冰柱（紅圈 1.3 秒後跌落）
      const k = Math.min(1, fight.t / 1.0);
      d?.setFly?.(1);
      const ang = fight.t * 0.6 + fight.a;
      gp.x += (A.x + Math.cos(ang) * 12 - gp.x) * Math.min(1, dt * 2);
      gp.z += (A.z + Math.sin(ang) * 12 - gp.z) * Math.min(1, dt * 2);
      gp.y = 9 * k;
      faceTo(b, A.x + Math.cos(ang + 0.3) * 12, A.z + Math.sin(ang + 0.3) * 12);
      moving = 0.6;
      fight.spawnT = (fight.spawnT ?? 0) - dt;
      if (fight.t < 4.2 && fight.spawnT <= 0) {
        fight.spawnT = 0.45 / speedUp;
        const m = fx.markers.find((q) => q.done);
        if (m) {
          const r = Math.random() * 3.5;
          const aa = Math.random() * PI * 2;
          let x = pos.x + Math.cos(aa) * r;
          let z = pos.z + Math.sin(aa) * r;
          const dd = Math.hypot(x - A.x, z - A.z);
          if (dd > A.r - 1) { x = A.x + ((x - A.x) / dd) * (A.r - 1); z = A.z + ((z - A.z) / dd) * (A.r - 1); }
          Object.assign(m, { x, z, t: 0, done: false });
          m.ring.position.set(x, 0.07, z);
          m.ring.visible = true;
        }
      }
      for (const m of fx.markers) {
        if (m.done) continue;
        m.t += dt;
        const fall = (m.t - 1.3 / speedUp) / 0.3;
        m.ring.material.opacity = 0.4 + 0.3 * Math.abs(Math.sin(m.t * 10));
        m.spike.visible = fall > -1;
        m.spike.position.set(m.x, fall < 1 ? 1.8 + (1 - Math.max(0, fall)) * 14 : 1.8, m.z);
        if (fall >= 1 && !m.landed) {
          m.landed = true;
          play('iceCrack');
          if (Math.hypot(pos.x - m.x, pos.z - m.z) < 2.3) hurt('🧊 Icicle!');
        }
        if (m.t > 1.3 / speedUp + 1.3) {
          m.done = true;
          m.landed = false;
          m.ring.visible = m.spike.visible = false;
        }
      }
      if (fight.t > 6 && fx.markers.every((m) => m.done)) nextAttack();
    } else if (fight.phase === 'slam') {
      // 飛去中間，重重落地 → 震波圈向外擴散（跳過佢！）
      const k = Math.min(1, fight.t / 1.4);
      gp.x += (A.x - gp.x) * Math.min(1, dt * 3);
      gp.z += (A.z - gp.z) * Math.min(1, dt * 3);
      gp.y = k < 1 ? Math.sin(k * PI) * 7 : 0;
      d?.setFly?.(k < 1 ? 1 : 0);
      faceTo(b, pos.x, pos.z);
      fight.tip = fight.t < 1.6 ? '💥 JUMP over the shockwave!' : fight.tip;
      if (k >= 1 && !fight.slammed) {
        fight.slammed = true;
        fight.waveT = 0;
        play('shockwave');
      }
      if (fight.slammed) {
        fight.waveT += dt;
        const R = 2 + fight.waveT * 11 * speedUp;
        fx.wave.visible = R < A.r + 2;
        fx.wave.position.set(A.x, 0.35, A.z);
        fx.wave.scale.set(R, R, 1);
        const dd = Math.hypot(pos.x - A.x, pos.z - A.z);
        if (Math.abs(dd - R) < 0.9 && feet < 0.8) hurt('💥 Shockwave! (jump over it)');
        if (R > A.r + 2) nextAttack();
      }
    } else if (fight.phase === 'tired') {
      d?.setTired?.(Math.min(1, fight.t * 2));
      d?.setFly?.(0);
      gp.y = 0;
      if (fight.t > DRAGON_TIRED_SECONDS) {
        d?.setTired?.(0);
        play('dragonRoar');
        fight.cycle += 1;
        nextAttack();
      }
    }
    animateRig(b, dt, time, moving);
    b.group.userData.extra?.(time, moving, b);
    showHud();
  }
  function nextAttack() {
    fight.breathSound = false;
    fight.slammed = false;
    fx.warnCone.visible = false;
    fx.wave.visible = false;
    if (fight.step >= ATTACKS.length) {
      fight.step = 0;
      fight.phase = 'tired';
      fight.t = 0;
      fight.tip = '';
      popup('😴 Glacius is tired! Break a curse crystal NOW!');
      play('magic');
      return;
    }
    fight.phase = ATTACKS[fight.step++];
    fight.t = 0;
    fight.spawnT = 0;
    const p = camera.position;
    fight.a = Math.atan2(DRAGON_ARENA.z - p.z, DRAGON_ARENA.x - p.x) + (Math.random() - 0.5) * 0.8; // 戰場另一邊
    fight.tip = { breath: '❄️ Frost breath! Get out of the red cone!', icicles: '🧊 Icicles! Run out of the red circles!', slam: '💥 Shockwave! JUMP over it!' }[fight.phase];
  }
  function nearHeart(pos) {
    const d = dragonApi();
    const b = dragonBoss();
    if (!b) return false;
    const v = new THREE.Vector3();
    if (d?.heart) d.heart.getWorldPosition(v);
    else v.copy(b.group.position);
    return Math.hypot(pos.x - v.x, pos.z - v.z) < 7.5;
  }
  function smash() {
    if (!fight || fight.phase !== 'tired') return false;
    fight.shards -= 1;
    dragonApi()?.setCurse?.(fight.shards);
    play('iceCrack');
    flash?.();
    if (fight.shards <= 0) {
      endFight('win');
      return true;
    }
    popup(`💜 CRACK! ${fight.shards} curse crystal${fight.shards > 1 ? 's' : ''} left!`);
    fight.t = DRAGON_TIRED_SECONDS - 0.6; // 醒返
    return true;
  }

  // ---- 平時：冰龍追你時間中噴冰息（中咗慢落嚟） ----
  function updateChaseBreath(dt, pos) {
    const b = dragonBoss();
    const d = dragonApi();
    if (!b || b.fight) return;
    if (b.mode !== 'chase') {
      chaseBreath = { t: 3, on: 0 };
      if (d && chaseBreath.wasOn) d.setBreath?.(0);
      return;
    }
    chaseBreath.t -= dt;
    if (chaseBreath.t <= 0 && chaseBreath.on <= 0) {
      chaseBreath.on = 1.3;
      chaseBreath.t = 6;
      play('frostBreath');
    }
    if (chaseBreath.on > 0) {
      chaseBreath.on -= dt;
      chaseBreath.wasOn = true;
      d?.setBreath?.(chaseBreath.on > 0 ? 1 : 0);
      const gp = b.group.position;
      const rot = b.group.rotation.y;
      const fx_ = -Math.sin(rot);
      const fz = -Math.cos(rot);
      const rx = pos.x - gp.x;
      const rz = pos.z - gp.z;
      const along = rx * fx_ + rz * fz;
      if (along > 0 && along < 28 && Math.abs(rx * -fz + rz * fx_) < along * 0.4 + 0.8 && Date.now() > slowUntil) {
        slowUntil = Date.now() + 2500;
        popup('🥶 Frost breath! You are frozen and SLOW!');
        play('iceCrack');
      }
    }
  }

  return {
    hubPortal: HUB_FROST_PORTAL,
    get fight() { return fight; },
    update(dt, time, pos) {
      tAll = time;
      xmasWorld.open = !state.xmasBiomesClosed;
      hubPortal.update(time);
      pillar.update(time);
      const inside = inXmasWorld(pos.x, pos.z);
      // 返 Hub 傳送門（大道西頭）
      if (inside && Math.abs(pos.z - RETURN_PORTAL.z) < 4 && pos.x < RETURN_PORTAL.x + 2.2) leaveWorld(); // 行入漩渦（門口 8 米闊）
      // Hub 嗰邊嘅 Frostway Portal：行入漩渦
      if (!inside && xmasWorld.open) {
        const c = HUB_FROST_PORTAL;
        const lx = (pos.x - c.x) * Math.cos(c.rotY) - (pos.z - c.z) * Math.sin(c.rotY);
        const lz = (pos.x - c.x) * Math.sin(c.rotY) + (pos.z - c.z) * Math.cos(c.rotY);
        if (Math.abs(lx) < 2.2 && Math.abs(lz) < 0.9 && (player.feetY ?? 0) < 2) {
          if (getCarrying()) {
            if (!this._warned) popup('🐾 Bring your animal into the Hub first!');
            this._warned = true;
          } else enterWorld();
        } else this._warned = false;
      }
      // 第一次入每一區：大字公告
      const zn = inside ? xmasZoneAt(pos.x, pos.z) : null;
      const zk = zn ? zn.key : inside ? 'way' : null;
      if (zk !== lastZone) {
        lastZone = zk;
        if (zn && !xs.visited.includes(zn.key)) {
          xs.visited.push(zn.key);
          save();
          const msg = {
            toy: '🪖 CLOCKWORK TOYWORKS! Wind-up toys came alive! Watch out for Springjack!',
            candy: '🍭 GUMDROP GROVE! A forest made of candy! The Gumball Goliath guards it!',
            hamlet: '🏡 HEARTHGLOW HAMLET! A cozy snow village... with a grumpy Grumblefrost Troll!',
            citadel: "🏰 FROSTSPIRE CITADEL! Glacius the Frost Dragon lives here. Find Krampus's curse crystal!",
          }[zn.key];
          setTimeout(() => announce(msg), 900);
        }
      }
      // 咒水晶柱：冷卻緊（救咗龍）就收埋；冷卻完 → 龍又再中咒
      const cursed = curseBack();
      if (cursed !== curseWas) {
        curseWas = cursed;
        pillar.group.visible = cursed;
        const d = dragonApi();
        d?.setFreed?.(cursed ? 0 : 1);
        d?.setCurse?.(cursed ? DRAGON_SHARDS : 0);
        if (cursed && xs.freedAt && inside) announce("😈 Krampus's curse is BACK on Glacius! Free him again!");
      }
      pillar.label.visible = !fight;
      if (fight) updateFight(dt, time, pos);
      else if (inside) updateChaseBreath(dt, pos);
      // 冰息中咗：慢落嚟（2.5 秒）
      const slow = Date.now() < slowUntil;
      if (slow) {
        moveOpts.speedMul = 0.45;
        mySlow = true;
      } else if (mySlow) {
        moveOpts.speedMul = 1;
        mySlow = false;
      }
    },
    interaction(pos) {
      if (!inXmasWorld(pos.x, pos.z)) {
        const c = HUB_FROST_PORTAL;
        if (Math.hypot(pos.x - c.x, pos.z - c.z) < 4.5) {
          if (!xmasWorld.open) return { prompt: '🔒 The Frostway is closed right now' };
          if (getCarrying()) return { prompt: '🐾 Bring your animal into the Hub first!' };
          return { prompt: '<kbd>E</kbd> ❄️ Go to the FROSTWAY (4 Christmas biomes + 🐉 Ice Dragon)', action: enterWorld };
        }
        return null;
      }
      if (fight?.phase === 'tired' && nearHeart(pos)) return { prompt: '<kbd>E</kbd> / Click: 💜 SMASH a curse crystal!', action: smash };
      if (!fight && Math.hypot(pos.x - CURSE_PILLAR.x, pos.z - CURSE_PILLAR.z) < 4.5) {
        if (!curseBack()) return { prompt: `💙 Glacius is free! The curse comes back in ${Math.ceil((DRAGON_COOLDOWN * 1000 - (Date.now() - xs.freedAt)) / 1000)}s` };
        if (getCarrying()) return { prompt: '🐾 Bring your animal home before the dragon fight!' };
        return { prompt: "<kbd>E</kbd> 🐉 Touch Krampus's curse crystal: FIGHT the Frost Dragon!", action: startFight };
      }
      if (Math.hypot(pos.x - RETURN_PORTAL.x, pos.z - RETURN_PORTAL.z) < 5) return { prompt: '🌀 Walk into the portal to go back to the Hub', action: leaveWorld };
      return null;
    },
    click(pos) {
      if (fight?.phase === 'tired' && nearHeart(pos)) return smash();
      return false;
    },
    enterWorld,
    leaveWorld,
    go,
    setOpen(open) {
      state.xmasBiomesClosed = !open;
      xmasWorld.open = open;
      save();
    },
    debug: {
      fight: () => {
        go('arena');
        setTimeout(startFight, 400);
        return 'fight starts';
      },
      tired: () => {
        if (!fight) return 'no fight';
        fight.step = ATTACKS.length;
        nextAttack();
        return 'tired';
      },
      smash: () => smash(),
      win: () => {
        if (!fight) startFight();
        if (fight) endFight('win');
        return 'won';
      },
      lose: () => fight && endFight('lose'),
      resetCurse: () => {
        xs.freedAt = 0;
        save();
        return 'cursed again';
      },
      status: () => ({ open: xmasWorld.open, fight: fight && { phase: fight.phase, hearts: fight.hearts, shards: fight.shards }, freed: xs.freed, cursed: curseBack(), visited: xs.visited, where: FROSTWAY_NAME, t: tAll }),
    },
  };
}
