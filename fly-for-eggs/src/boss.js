// 👑 Guardian Boss（每區一隻）：你偷咗佢嗰區嘅蛋 → 吼一聲 → 追你「落去」；你跌返落 Hub 地下 = 安全，佢飛返屋企；捉到你 = 搶返隻蛋
// 🌳 Tree Lion（treeLion.js）、🏜️ Pyramid Pharaoh（pharaoh.js）、🍄 Mushroom Warden（mushroomWarden.js）
// 佢追落嚟幾快 = BIOMES[x].dropSpeed；你要夠重（🍔 Weight）先跌得快過佢（每隻 Boss 頂雲上面有推介重量牌）
import * as THREE from 'three';
import { BOSS_EMOJIS, WEIGHTS, BOSS_WAKE_SECONDS, BOSS_HIT_RANGE, BOSS_CHASE_SECONDS, recommendedWeight, recommendedKg } from './data/balance.js';
import { buildTreeLion } from './treeLion.js';
import { buildPharaoh } from './pharaoh.js';
import { buildMushroomWarden } from './mushroomWarden.js';
import { buildLeviathan } from './leviathan.js';
import { buildGrandYeti } from './grandYeti.js';
import { buildLavaColossus } from './lavaColossus.js';
import { buildToxicDragon } from './toxicDragon.js';
import { buildPeakWyvern } from './peakWyvern.js';
import { buildMidasDragon } from './midasDragon.js';
import { makeSign, box, mat } from './kit.js';
import { HUB_R } from './world.js';

const MODELS = { forest: buildTreeLion, dunes: buildPharaoh, hollow: buildMushroomWarden, abyss: buildLeviathan, frosty: buildGrandYeti, molten: buildLavaColossus, toxic: buildToxicDragon, peaks: buildPeakWyvern, midas: buildMidasDragon };
export const BOSS_EMOJI = BOSS_EMOJIS;
const SIGN_COLORS = { forest: ['#33691e', '#ffe082'], dunes: ['#8d5a1e', '#ffe0a3'], hollow: ['#311b92', '#b9f6ca'], abyss: ['#0d3b66', '#80deea'], frosty: ['#1565c0', '#e3f2fd'], molten: ['#4a0e00', '#ffab40'], toxic: ['#1b3d0a', '#b2ff59'], peaks: ['#263245', '#9fe8ff'], midas: ['#6d4c00', '#ffe57f'] };

export function createBoss(scene, B) {
  const def = B.def;
  const model = (MODELS[def.id] || buildTreeLion)();
  model.g.position.copy(B.home);
  scene.add(model.g); // 唔放入區嘅 group：追落 Hub 嗰陣區收埋咗都要見到佢
  // 推介重量牌
  const rec = recommendedWeight(def.dropSpeed);
  const w = WEIGHTS[Math.min(WEIGHTS.length, rec) - 1];
  const [bg, edge] = SIGN_COLORS[def.id] || SIGN_COLORS.forest;
  const sign = makeSign([
    { text: `${BOSS_EMOJI[def.id] || '👹'} ${def.boss}`, size: 58 },
    { text: `Chases you DOWN at ${def.dropSpeed} m/s`, size: 32, color: '#ffcdd2' },
    { text: `Recommended weight: ${recommendedKg(def.dropSpeed)} kg`, size: 34, color: '#ffe082' },
    { text: `(🍔 Lv${rec} ${w.name} or better, then eat!)`, size: 28, color: '#c8e6c9' },
  ], { w: 5.6, h: 2.6, bg, border: edge });
  // 牌 + 兩條柱一齊（main.js 轉成組向住你）
  const off = new THREE.Vector3(B.home.x, 0, B.home.z).normalize().multiplyScalar(-4); // 牌企喺竇入面少少（近 Hub 中心）
  const holder = new THREE.Group();
  holder.position.set(B.home.x + off.x, B.home.y, B.home.z + off.z);
  sign.position.set(0, 6.6, 0);
  holder.add(sign);
  box(holder, 0.2, 5.4, 0.2, mat(0x5d4037), -2.2, 2.7, -0.05);
  box(holder, 0.2, 5.4, 0.2, mat(0x5d4037), 2.2, 2.7, -0.05);
  B.group.add(holder);
  return {
    def, B, model, lion: model, home: B.home.clone(), sign: holder,
    mode: 'home', // home | roar | chase | return
    modeT: 0,
    vel: new THREE.Vector3(),
    speed: def.dropSpeed,
    faceYaw: 0,
  };
}

// 偷咗蛋：叫醒佢
export function wakeBoss(boss) {
  if (boss.mode === 'chase' || boss.mode === 'roar') return;
  boss.mode = 'roar';
  boss.modeT = 0;
}

const _to = new THREE.Vector3();
// target = 玩家位置；carrying = 拎住「呢區」嘅蛋；safe = 喺 Hub 地下
// 回傳 'caught'（捉到）／'escaped'（你逃咗）／null
export function updateBoss(boss, t, dt, { target, carrying, safe, frozen = false, visible = true }) {
  const g = boss.model.g;
  boss.modeT += dt;
  let result = null;
  const anim = (mode) => (visible || boss.mode === 'chase') && boss.model.animate(t, mode, dt);
  if (frozen) {
    anim('idle');
    return null;
  }
  if (boss.mode === 'home') {
    g.position.lerp(boss.home, Math.min(1, dt * 3));
    _to.copy(target).sub(g.position);
    if (_to.length() < 40) boss.faceYaw = Math.atan2(_to.x, _to.z);
    anim('idle');
  } else if (boss.mode === 'roar') {
    _to.copy(target).sub(g.position);
    boss.faceYaw = Math.atan2(_to.x, _to.z);
    anim('roar');
    if (boss.modeT > BOSS_WAKE_SECONDS) {
      boss.mode = 'chase';
      boss.modeT = 0;
    }
  } else if (boss.mode === 'chase') {
    _to.set(target.x, target.y + 0.8, target.z).sub(g.position);
    const d = _to.length();
    if (!carrying || safe) {
      if (carrying && safe) result = 'escaped';
      boss.mode = 'return';
      boss.modeT = 0;
    } else if (d < BOSS_HIT_RANGE) {
      result = 'caught';
      boss.mode = 'return';
      boss.modeT = 0;
    } else {
      const v = Math.min(boss.speed, d / dt);
      _to.multiplyScalar(v / d);
      boss.vel.lerp(_to, Math.min(1, dt * 4));
      g.position.addScaledVector(boss.vel, dt);
      g.position.y = Math.max(g.position.y, 1.2);
      const r = Math.hypot(g.position.x, g.position.z);
      if (r > HUB_R + 10 && g.position.y < 30) g.position.multiplyScalar((HUB_R + 10) / r);
      boss.faceYaw = Math.atan2(boss.vel.x, boss.vel.z);
      if (boss.modeT > BOSS_CHASE_SECONDS) {
        boss.mode = 'return';
        boss.modeT = 0;
      }
    }
    anim('chase');
  } else if (boss.mode === 'return') {
    _to.copy(boss.home).sub(g.position);
    const d = _to.length();
    if (d < 0.5) {
      boss.mode = 'home';
      boss.modeT = 0;
    } else {
      const v = Math.min(Math.max(34, d / 5), d / dt); // 好遠就飛快啲（最多 5 秒返到屋企）
      g.position.addScaledVector(_to.multiplyScalar(1 / d), v * dt);
      boss.faceYaw = Math.atan2(_to.x, _to.z);
    }
    anim(boss.modeT < 0.8 ? 'roar' : 'return');
  }
  let dy = boss.faceYaw - g.rotation.y;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  g.rotation.y += dy * Math.min(1, dt * 6);
  return result;
}

export const bossChasing = (boss) => boss.mode === 'chase' || boss.mode === 'roar';
