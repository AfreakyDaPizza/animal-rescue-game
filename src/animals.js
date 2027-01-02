// 動物：喺生態區出現、借、抱住返 Hub、跌咗返去生態區

import * as THREE from 'three';
import { short } from './format.js';
import { addFireAura } from './fireAura.js';
import { animalsInBiome, formatKg, kgScale, findAnimal, addMutation, itemMoney } from './data/animals.js';
import { aaWeather } from './aaBoost.js'; // 📢 Issue #31 Cosmic Weather
import { INDEX_NEW_SPECIES_REWARD, INDEX_BIOME_COMPLETE_REWARD, petMoney, rarityInfo, KINGDOM_WILD_COUNT, TUNDRA_WILD_COUNT, CELESTIAL_WILD_COUNT, COSMIC_WEATHER_CHANCE, STARFALL_WILD_CHANCE, XMAS_WILD_COUNT, SNOWGLOBE_WILD_CHANCE } from './data/balance.js';
import { isXmasMap, zoneOfMap, NEST_SPOTS, nestWorld } from './data/xmasBiomes.js'; // 🐉 Issue #41
import { NY_SKY_CHANCE, GOLD_WILD_CHANCE } from './data/newYear.js'; // 🎆 Issue #41 New Year Sky
import { RUNE_WILD_CHANCE } from './data/runeForge.js'; // 🔮 Issue #38 Rune Sky
import { TUNDRA, GODFALL, STARFALL, CELESTIAL_X, petBiomeOf, mapBiomeOf } from './data/biomeList.js'; // ❄️ Issue #25：雪原地圖 7、寵物 10
import { seededRandom, rollWild } from './spawnRoll.js';
import { buildAnimalModel } from './animalModels.js';
import { addSaddle } from './saddle.js'; // 🐎 Issue #16
import { moveOpts } from './player.js';
import { biomeRect, KINGDOM_Y, KINGDOM_PET_HALF_X } from './world.js';
import { SUMMIT } from './biomes.js';
import { boost } from './events.js';
import { applyPetSkin, activePetSkin } from './skins.js';
import { makeLabel } from './signs.js';
import { state } from './state.js';
import { queueAnimalMerge, setMergeBuilder, beyondView, sphereOutOfView } from './animalMerge.js'; // ⚡ Issue #38：焊零件（樣子一樣、draw call 少好多）
import { buildTracked, releaseTracked } from './animalTrack.js'; // ⚡ Issue #38：拎走嘅動物放返 GPU 記憶

export { buildAnimalModel };
setMergeBuilder((name) => buildAnimalModel(findAnimal(name))); // animalMerge.js 用後備模型試動畫

const BORROW_DISTANCE = 3.5; // 行到幾近先借得

export function createRescue(scene, camera) {
  return {
    scene,
    camera,
    wild: [],       // 而家喺生態區等緊救嘅動物
    carrying: null, // 抱緊邊隻（{ animal, model }）
    holding: null,  // 快捷欄揀咗、拎喺手嘅嘢（{ name, model }）
  };
}

// 喺某個生態區放一隻動物（入夜就叫一次）；animal／kg／rarity 唔俾就隨機揀
// 回傳嗰隻動物嘅資料（main.js 用嚟宣佈 Legendary／Mythic）
// 固定隨機：同一個 seed 永遠出同一隻動物（seededRandom 喺 src/spawnRoll.js）

// seed：呢隻動物嘅「身份」（例如「第 123 段白天 · Biome 2」）；救咗嘅就唔再出
export function spawnAnimal(rescue, biome, animal = null, kg = null, rarity = null, { seed = null, sizeMul = null, extra = false } = {}) {
  // 每個生態區 2 隻（Issue #17 小朋友：「two per biome instead of one」）；Biome 7 魔法王國可以同時有 3 隻（小朋友：最少 2 隻）
  const MAX = biome === 6 ? KINGDOM_WILD_COUNT : biome === TUNDRA ? TUNDRA_WILD_COUNT : biome === GODFALL || biome === STARFALL ? CELESTIAL_WILD_COUNT : isXmasMap(biome) ? XMAS_WILD_COUNT : 2; // Issue #23：王國同時 5 隻；❄️ 雪原 3 隻
  // 📢 extra（Admin Abuse 出嘅，Issue #31）：唔計入上限、亦唔會俾其他動物擠走
  const same = extra ? [] : rescue.wild.filter((w) => w.biome === biome && !w.extra);
  const drop = same.slice(0, Math.max(0, same.length - (MAX - 1))); // 太多就拎走最舊嗰啲
  rescue.wild = rescue.wild.filter((w) => {
    if (!drop.includes(w)) return true;
    rescue.scene.remove(w.group);
    disposeLabels(w.group);
    releaseTracked(w.group);
    return false;
  });
  if (seed && state.takenSpawns.includes(seed)) return null; // 已經救咗
  const realRandom = Math.random;
  if (seed) Math.random = seededRandom(seed);
  try {
    const w = makeWild(rescue, biome, animal, kg, rarity, seed, sizeMul);
    if (extra) w.extra = true;
    return w;
  } finally {
    Math.random = realRandom;
  }
}

// ⚡ Issue #38：每個稀有度一套光圈／光柱（以前每隻動物新整一套，拎走都冇放返 GPU 記憶）
const wildFxCache = new Map();
let ringGeo = null;
function wildFx(rarity, special, info) {
  const key = `${rarity}|${special}`;
  let fx = wildFxCache.get(key);
  if (!fx) {
    ringGeo ??= new THREE.RingGeometry(1.6, 1.9, 40);
    fx = {
      ringGeo,
      ringMat: new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
      beamGeo: new THREE.CylinderGeometry(special ? 1.2 : 0.4, special ? 1.2 : 0.4, special ? 80 : 30, 12, 1, true),
      beamMat: new THREE.MeshBasicMaterial({ color: special ? info.color : 0xffd54f, transparent: true, opacity: special ? 0.35 : 0.18, depthWrite: false, fog: false }),
    };
    wildFxCache.set(key, fx);
  }
  return fx;
}
// ⚡ Issue #38：動物拎走咗：頭頂名牌（每隻自己一張 512 闊嘅字圖）放返 GPU 記憶（以前每晚 20 幾張咁累積落去）
export function disposeLabels(group) {
  group?.traverse((o) => {
    if (!o.isSprite || !o.userData.setLines) return;
    o.material.map?.dispose();
    o.material.dispose();
  });
}

function makeWild(rescue, biome, animal, kg, rarity, seed, sizeMul) {

  ({ animal, kg, rarity, sizeMul } = rollWild(biome, animal, kg, rarity, sizeMul, boost.size)); // 揀邊隻、幾重、稀有度（src/spawnRoll.js）
  const info = rarityInfo(rarity);
  const special = rarity === 'Legendary' || rarity === 'Mythic' || rarity === 'Eternal';
  const rect = biomeRect(biome);

  const group = new THREE.Group();
  const model = buildTracked(() => buildAnimalModel(animal));
  // Giant Pets ×3、Big Pet Frenzy ×10000（畫面上最大 60 米，大過成條生態區；再大鏡頭會鑽咗入隻動物個身入面乜都睇唔到）
  const baseH = model.userData.height || 1;
  const sizeK = Math.min(kgScale({ name: animal.name, kg }) * (sizeMul || 1), 60 / baseH);
  model.scale.multiplyScalar(sizeK); // 越重越大隻
  model.userData.petRarity = rarity; // 🐾✨ Issue #39：Legendary 或以上身邊閃閃（petVfx.js）
  group.add(model);

  // 腳下發光嘅圈，遠遠都見到（⚡ Issue #38：同稀有度共用 geometry／物料 —— 閃同轉色本身全部一樣，唔使每隻新整一份）
  const fx = wildFx(rarity, special, info);
  const ring = new THREE.Mesh(fx.ringGeo, fx.ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);
  // 一條光柱，喺入口都望到動物喺邊
  const beam = new THREE.Mesh(fx.beamGeo, fx.beamMat);
  beam.position.y = special ? 40 : 15; // Legendary／Mythic 有條好高嘅彩色光柱，喺 Hub 都望到
  group.add(beam);

  // 頭頂：名 + 重量 + 每秒賺幾多錢（越重、越遠嘅生態區越多）
  const label = makeLabel([
    { text: animal.name },
    { text: `${special ? '★ ' : ''}${rarity}${special ? ' ★' : ''}${sizeMul && sizeMul !== 1 ? ` · 🔥 x${sizeMul}` : ''}`, color: info.color },
    { text: `${formatKg(kg)} · $${short(itemMoney({ name: animal.name, kg, biome: petBiomeOf(biome), rarity }))}/s`, color: '#76ff03' }, // 📢 固定 $/秒 嘅寵物（Christmas Bros…）都顯示啱
  ]);
  label.position.y = model.userData.height * sizeK + 0.8;
  group.add(label);

  // 放喺生態區上半部（近 Boss），要走得快先救到；會喺附近行嚟行去
  const half = (rect.maxX - rect.minX) / 2 - 3;
  // Issue #17：生態區長咗、每區 2 隻 → 範圍大啲，兩隻唔好企埋一齊（試幾次，揀離其他動物最遠嗰個位）
  const others = rescue.wild.filter((w) => w.biome === biome).map((w) => w.home);
  let home = null;
  let bestGap = -1;
  for (let t = 0; t < 6; t++) {
    const p = new THREE.Vector3((Math.random() * 2 - 1) * (biome === 6 ? Math.min(half, KINGDOM_PET_HALF_X) : biome === TUNDRA ? 40 : half), biome === 6 || biome === TUNDRA ? KINGDOM_Y : 0, rect.minZ + (biome === 6 ? 70 : biome === TUNDRA ? 42 : 16) + Math.random() * (biome === 6 ? 80 : biome === TUNDRA ? 95 : 26)); // 離 Boss 遠啲（佢喺 minZ + 4／王國 minZ + 42／雪原 minZ + 16）
    if (biome === GODFALL || biome === STARFALL) { // ⚔️🌠 Issue #38：中間大路兩邊、Boss 前面嗰大半個生態區
      p.set(CELESTIAL_X + (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 34), 0, rect.minZ + 40 + Math.random() * 110); // 🌠 Issue #41：兩區都係閘喺南面（maxZ）、Boss 喺北面
    }
    if (isXmasMap(biome)) { // 🐉 Issue #41 v2：喺一個 🪹 巢出現（NEST_SPOTS，巢嘅樣喺 xmasWorldArt.js）；揀離其他動物最遠嘅巢
      const zn = zoneOfMap(biome);
      const n = nestWorld(zn, NEST_SPOTS[Math.floor(Math.random() * NEST_SPOTS.length)]);
      p.set(n.x, 0, n.z);
    }
    const gap = Math.min(99, ...others.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
    if (gap > bestGap) [home, bestGap] = [p, gap];
    if (gap > 12) break;
  }
  let wander = isXmasMap(biome) ? 1.2 : 3; // 🪹 聖誕 4 區：喺巢附近行（唔好行走）
  if (biome === 5) {
    // Mining Mountain：動物企喺山頂，要跳上去先救到
    // 山頂：喺頂層範圍入面行，唔會落山
    // 2 隻（Issue #17）：一隻企左、一隻企右，唔好疊埋
    const side = others.some((o) => o.x < SUMMIT.x) ? 1 : -1;
    home = new THREE.Vector3(SUMMIT.x + side * (0.35 + Math.random() * 0.5) * SUMMIT.halfX, SUMMIT.top, SUMMIT.z + (Math.random() - 0.5) * SUMMIT.halfZ);
    wander = 0;
  }
  group.position.copy(home);
  rescue.scene.add(group);
  queueAnimalMerge(model); // ⚡ 下一格先焊（變異特效加完先）

  // ❄️ reach：好大隻嘅（例如 Glaciernorath）遠啲都借得（大約佢一半高）
  const cosmicRoll = Math.random() * 100; // 📢 Cosmic Weather（固定隨機：同一個 seed 同一個結果）
  const entry = { hh: baseH * sizeK, seed, sizeMul, reach: Math.min(Math.max(BORROW_DISTANCE * Math.max(1, sizeK * 0.8), baseH * sizeK * 0.4), 40), animal, kg, rarity, special, biome, group, model, ring, beam, home, wander, onSummit: biome === 5, limitX: half + 1, cx: (rect.minX + rect.maxX) / 2, // ⚔️🌠 cx：生態區中線（Godfall／Starfall 唔喺 x = 0）
     target: home.clone(), wait: Math.random() * 3 };
  rescue.wild.push(entry);
  if (aaWeather.cosmic && cosmicRoll < COSMIC_WEATHER_CHANCE) {
    entry.mutation = addMutation(entry, 'cosmic');
    addFireAura(model, 'cosmic');
  }
  // ⭐ Starfall Heights（Issue #38 12-13 Admin Abuse，aaWorld.js 設 aaWeather.starfall）：新出嘅野生動物有 STARFALL_WILD_CHANCE% 係 🌟 STARFALL
  if (aaWeather.starfall && Math.random() * 100 < STARFALL_WILD_CHANCE) {
    entry.mutation = addMutation(entry, 'starfall');
    addFireAura(model, 'starfall');
  }
  // 🌨️ Issue #41：聖誕 4 區嘅野生動物有 SNOWGLOBE_WILD_CHANCE% 係 SNOWGLOBE
  if (isXmasMap(biome) && Math.random() * 100 < SNOWGLOBE_WILD_CHANCE) {
    entry.mutation = addMutation(entry, 'snowglobe');
    addFireAura(model, 'snowglobe');
  }
  // 🌌 Rune Sky（Issue #38 Ice Forge，runeSky.js 設 aaWeather.rune）：新出嘅野生動物有 RUNE_WILD_CHANCE% 係 🔮 RUNE
  if (aaWeather.rune && Math.random() * 100 < RUNE_WILD_CHANCE) {
    entry.mutation = addMutation(entry, 'rune');
    addFireAura(model, 'rune');
  }
  // 🎆 Issue #41 New Year Sky（newYearEvent.js 設 aaWeather.newyear）：有機會係 🎆 2027／🎇 FIREWORKS／🐉 DRAGON（NY_SKY_CHANCE %）
  if (aaWeather.newyear) {
    for (const [m, c] of Object.entries(NY_SKY_CHANCE)) {
      if (Math.random() * 100 >= c) continue;
      entry.mutation = addMutation(entry, m);
      addFireAura(model, m);
    }
  }
  // ✨ Issue #41（2027-01-02）GOLD event（newYearEvent.js 設 aaWeather.nygold）：有機會係 🌠 WISHING／🥇 GOLD（GOLD_WILD_CHANCE %）
  if (aaWeather.nygold) {
    for (const [m, c] of Object.entries(GOLD_WILD_CHANCE)) {
      if (Math.random() * 100 >= c) continue;
      entry.mutation = addMutation(entry, m);
      addFireAura(model, m);
    }
  }
  return entry;
}

// 最近嗰隻借得嘅動物（太遠就係 null）
export function nearestAnimal(rescue) {
  const p = rescue.camera.position;
  let best = null;
  let bestDist = Infinity;
  for (const w of rescue.wild) {
    const d = Math.hypot(w.group.position.x - p.x, w.group.position.z - p.z);
    const sameLevel = Math.abs(w.group.position.y - (p.y - 1.6 - (moveOpts.rideLift || 0))) < 2.5; // 要企喺同一個高度（例如山頂）；🐎 騎緊：對眼高咗
    if (d < w.reach && d < bestDist && sameLevel) {
      best = w;
      bestDist = d;
    }
  }
  return best;
}

// 一個縮細咗、拎喺手（畫面右下角）嘅模型
function handModel(animal, flipped = false) {
  const model = buildTracked(() => buildAnimalModel(animal));
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const realMax = Math.max(size.x, size.y, size.z); // 真實大細（頭頂 show 寵物要用）
  model.scale.multiplyScalar(0.4 / realMax);
  model.rotation.y = Math.PI * 0.8; // 第一身：側身對住玩家
  if (flipped) {
    // 🙃 倒轉：rotation.z 反轉（thirdPerson 只改 rotation.y），抬返上去
    model.rotation.z = Math.PI;
    model.position.y = size.y * (0.4 / realMax);
  }
  model.traverse((m) => (m.castShadow = false));
  const wrapper = new THREE.Group(); // 外面包多層：外層喺手度搖，入面隻動物自己郁
  wrapper.position.set(0.5, -0.5, -0.95);
  wrapper.add(model);
  wrapper.userData.inner = model;
  wrapper.userData.realMax = realMax;
  return wrapper;
}

// 借！動物由生態區消失，出現喺玩家手上
export function borrow(rescue, w) {
  rescue.scene.remove(w.group);
  disposeLabels(w.group);
  releaseTracked(w.group);
  rescue.wild = rescue.wild.filter((x) => x !== w);
  const held = handModel(w.animal);
  rescue.camera.add(held);
  queueAnimalMerge(held.userData.inner);
  rescue.carrying = { animal: w.animal, kg: w.kg, rarity: w.rarity, seed: w.seed, sizeMul: w.sizeMul, mutation: w.mutation, model: held, fromBiome: w.biome }; // fromBiome：喺邊個生態區（地圖號碼）借（🗑️ Issue #39：Godfall／Starfall 借用其他生態區嘅寵物）
}

// 答錯問題：動物跑返佢嘅生態區
export function loseAnimal(rescue) {
  const { animal, kg, rarity, seed, sizeMul, mutation, model, fromBiome } = rescue.carrying;
  model.removeFromParent(); // 可能喺手（鏡頭）或者頭頂（第三身）
  disposeLabels(model); // 🪢 拖住嘅係成隻野生動物（有名牌）
  releaseTracked(model);
  rescue.carrying = null;
  const w = spawnAnimal(rescue, fromBiome ?? mapBiomeOf(animal.biome), animal, kg, rarity, { seed, sizeMul }); // ❄️ 寵物號碼 → 地圖號碼
  if (w && mutation) { // Issue #18：走返去都要保留變異（例如 🌑 Eclipse）
    w.mutation = mutation;
    addFireAura(w.model, mutation);
  }
  return animal;
}

// 返到 Hub：救援成功！回傳 { animal, kg, reward, biomeBonus }
export function deliver(rescue) {
  const { animal, kg, rarity, seed, sizeMul, mutation, model } = rescue.carrying;
  model.removeFromParent(); // 可能喺手（鏡頭）或者頭頂（第三身）
  disposeLabels(model); // 🪢 拖住嘅係成隻野生動物（有名牌）
  releaseTracked(model);
  rescue.carrying = null;
  if (seed) state.takenSpawns = [...state.takenSpawns, seed].slice(-60); // F5 都唔會再出

  state.rescued += 1;
  state.borrowed.push({ name: animal.name, biome: animal.biome, kg, rarity, sizeMul, ...(mutation ? { mutation } : {}) }); // 等繁殖機（巨型、Eclipse 變異都記住）
  let reward = 0;
  let biomeBonus = 0;
  if (!state.indexFound.includes(animal.name)) {
    // 圖鑑第一次登記：有獎！
    state.indexFound.push(animal.name);
    reward = INDEX_NEW_SPECIES_REWARD[animal.biome];
    const biomeDone = animalsInBiome(animal.biome).every((a) => state.indexFound.includes(a.name));
    if (biomeDone) biomeBonus = INDEX_BIOME_COMPLETE_REWARD[animal.biome];
    state.money += reward + biomeBonus;
  }
  return { animal, kg, rarity, reward, biomeBonus };
}

// 快捷欄揀咗嘅嘢拎喺手（抱住救援動物時就收埋）
export function setHolding(rescue, name, mutation = null, flipped = false, rideable = false) {
  const show = rescue.carrying ? null : name;
  const key = show && (mutation || flipped || rideable) ? `${show}#${mutation || ''}${flipped ? '#flip' : ''}${rideable ? '#ride' : ''}` : show; // 🔥 Fire／🌑 Eclipse／🙃 倒轉／🐎 有馬鞍嘅寵物要換過模型
  if ((rescue.holding?.key ?? rescue.holding?.name ?? null) === key) return;
  if (rescue.holding) {
    rescue.holding.model.removeFromParent(); // 可能喺手（鏡頭）或者頭頂（第三身）
    releaseTracked(rescue.holding.model);
  }
  rescue.holding = null;
  if (show) {
    const model = handModel(findAnimal(show), flipped);
    applyPetSkin(model, activePetSkin()); // 寵物皮膚
    if (rideable) addSaddle(model.userData.inner); // 🐎 Issue #16
    // 🧩 Issue #39：特效貼喺入面隻動物（唔係外層）：第三身頂喺頭會將隻動物轉返向前（inner.rotation.y），特效要跟住一齊轉，
    // 唔係就會打側咗（絲帶／圈對唔正隻寵物）；🙃 倒轉嘅照舊貼外層（光環唔好跌咗去下面）
    if (mutation) addFireAura(flipped ? model : model.userData.inner, mutation);
    rescue.camera.add(model);
    queueAnimalMerge(model.userData.inner);
    rescue.holding = { name: show, key, model };
  }
}

// 每格畫面：動物喺附近行嚟行去（有腳步動畫）、個圈閃下閃下、手上嘅嘢輕輕搖
// walking：玩家行緊路（手上嘅嘢搖多啲）
// away：🔇 Issue #39 人喺另一個 scene（Krampus' Dimension／Snowy Bunker／Holly Train）→ 生態區嘅野生動物唔使郁（企定等你返嚟）；
//       手上／抱住嘅嘢照郁（拖住嘅 🪢 喺 riding.js，唔關呢度事）
export function updateRescue(rescue, dt, time, walking = false, away = false) {
  for (const w of away ? [] : rescue.wild) {
    let moving = 0;
    if (w.wait > 0) w.wait -= dt;
    else {
      const dx = w.target.x - w.group.position.x;
      const dz = w.target.z - w.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.2) {
        // 行到喇，休息一陣再揀過另一個位
        w.wait = 1.5 + Math.random() * 3;
        if (w.onSummit) w.target.set(SUMMIT.x + (Math.random() * 2 - 1) * SUMMIT.halfX, SUMMIT.top, SUMMIT.z + (Math.random() * 2 - 1) * SUMMIT.halfZ);
        else w.target.set(THREE.MathUtils.clamp(w.home.x + (Math.random() - 0.5) * 2 * w.wander, (w.cx || 0) - w.limitX, (w.cx || 0) + w.limitX), w.home.y, w.home.z + (Math.random() - 0.5) * 2 * w.wander);
      } else {
        w.group.position.x += (dx / d) * dt * 1.3;
        w.group.position.z += (dz / d) * dt * 1.3;
        w.model.rotation.y = Math.atan2(-dx, -dz);
        moving = 1;
      }
    }
    // 好遠：唔使郁手腳（動畫跟時間計，行返近即刻啱返；佢照樣喺度行嚟行去）
    const gp = w.group.position;
    // ⚡ Issue #38（150 米餘位：60 米巨型動物都計埋）；🐾 Issue #39：連影都入唔到畫面都唔使郁
    const hh = w.hh || 3;
    if (!beyondView(gp.x, gp.y, gp.z) && !sphereOutOfView(gp.x, gp.y + hh * 0.5, gp.z, hh + 2)) w.model.userData.animate(time, moving, moving ? 'walk' : 'idle');
    w.ring.material.opacity = 0.5 + Math.sin(time * 4) * 0.3;
    if (w.rarity === 'Mythic') {
      // Mythic 嘅光柱同圈會轉彩虹色
      w.beam.material.color.setHSL((time * 0.3) % 1, 1, 0.6);
      w.ring.material.color.setHSL((time * 0.3 + 0.5) % 1, 1, 0.6);
    }
  }
  const held = (rescue.carrying && !rescue.carrying.leashed ? rescue.carrying.model : null) || rescue.holding?.model; // 🪢 拖住嘅動物自己行（riding.js）
  if (held) {
    const sway = walking ? 1 : 0.3;
    held.position.y = -0.5 + Math.sin(time * 10) * 0.025 * sway;
    held.position.x = 0.5 + Math.sin(time * 5) * 0.02 * sway;
    held.userData.inner.userData.animate(time, 0, 'held'); // 🐾 Issue #39：抱住 = 手腳撥下撥下
  }
}
