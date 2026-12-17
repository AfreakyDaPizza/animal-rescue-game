// 🦁 Guardian Boss：Tree Lion（Forest）。你偷咗蛋 → 吼一聲 → 追你「落去」；你跌返落 Hub 地下 = 安全，佢飛返屋企
// 佢追落嚟幾快 = BIOMES[0].dropSpeed；你要夠重（🍔 Weight）先跌得快過佢（牌上面有推介重量）
import * as THREE from 'three';
import { BIOMES, BOSS_WAKE_SECONDS, BOSS_HIT_RANGE, WEIGHTS, FALL_SPEED, recommendedWeight } from './data/balance.js';
import { buildTreeLion } from './treeLion.js';
import { makeSign, box, mat } from './kit.js';
import { HUB_R } from './world.js';

const BIOME = BIOMES[0];

export function createBoss(scene, home) {
  const lion = buildTreeLion();
  lion.g.position.copy(home);
  scene.add(lion.g);
  // 推介重量牌（頂雲上面）
  const rec = recommendedWeight(BIOME.dropSpeed);
  const w = WEIGHTS[Math.min(WEIGHTS.length, rec) - 1];
  const sign = makeSign([
    { text: `🦁 ${BIOME.boss}`, size: 58 },
    { text: `Chases you DOWN at ${BIOME.dropSpeed} m/s`, size: 32, color: '#ffcdd2' },
    { text: `Recommended weight: Lv${rec} ${w.name}`, size: 34, color: '#ffe082' },
    { text: `(falls ${Math.round(FALL_SPEED * w.fall)} m/s)`, size: 28, color: '#c8e6c9' },
  ], { w: 5.6, h: 2.6, bg: '#33691e', border: '#ffe082' });
  sign.position.set(home.x, home.y + 6.2, home.z);
  scene.add(sign);
  const post = new THREE.Group();
  box(post, 0.2, 5, 0.2, mat(0x5d4037), -2.2, 2.5, 0);
  box(post, 0.2, 5, 0.2, mat(0x5d4037), 2.2, 2.5, 0);
  post.position.copy(home);
  scene.add(post);
  return {
    lion, home: home.clone(), sign, post,
    mode: 'home', // home | roar | chase | return
    modeT: 0,
    vel: new THREE.Vector3(),
    speed: BIOME.dropSpeed,
    faceYaw: 0,
  };
}

// 偷咗蛋：叫醒佢
export function wakeBoss(B) {
  if (B.mode === 'chase' || B.mode === 'roar') return;
  B.mode = 'roar';
  B.modeT = 0;
}

const _to = new THREE.Vector3();
// target = 玩家位置；carrying = 拎住蛋；safe = 喺 Hub 地下
// 回傳 'caught'（捉到）／'escaped'（你逃咗）／null
export function updateBoss(B, t, dt, { target, carrying, safe, frozen = false }) {
  const g = B.lion.g;
  B.modeT += dt;
  let result = null;
  if (frozen) {
    B.lion.animate(t, 'idle', dt);
    return null;
  }
  if (B.mode === 'home') {
    g.position.lerp(B.home, Math.min(1, dt * 3));
    // 望住你（近嘅時候）
    _to.copy(target).sub(g.position);
    if (_to.length() < 40) B.faceYaw = Math.atan2(_to.x, _to.z);
    B.lion.animate(t, 'idle', dt);
  } else if (B.mode === 'roar') {
    _to.copy(target).sub(g.position);
    B.faceYaw = Math.atan2(_to.x, _to.z);
    B.lion.animate(t, 'roar', dt);
    if (B.modeT > BOSS_WAKE_SECONDS) {
      B.mode = 'chase';
      B.modeT = 0;
    }
  } else if (B.mode === 'chase') {
    _to.set(target.x, target.y + 0.8, target.z).sub(g.position);
    const d = _to.length();
    if (!carrying || safe) {
      result = carrying ? 'escaped' : null;
      if (safe && carrying) result = 'escaped';
      B.mode = 'return';
      B.modeT = 0;
    } else if (d < BOSS_HIT_RANGE) {
      result = 'caught';
      B.mode = 'return';
      B.modeT = 0;
    } else {
      // 3D 追：最快 speed（米/秒）；落 Hub 地下之前停喺半空（唔會衝埋落地）
      const v = Math.min(B.speed, d / dt);
      _to.multiplyScalar(v / d);
      B.vel.lerp(_to, Math.min(1, dt * 4));
      g.position.addScaledVector(B.vel, dt);
      g.position.y = Math.max(g.position.y, 1.2);
      // 唔好飛出 Hub 太遠
      const r = Math.hypot(g.position.x, g.position.z);
      if (r > HUB_R + 10) g.position.multiplyScalar((HUB_R + 10) / r);
      B.faceYaw = Math.atan2(B.vel.x, B.vel.z);
      if (B.modeT > 40) {
        B.mode = 'return';
        B.modeT = 0;
      }
    }
    B.lion.animate(t, 'chase', dt);
  } else if (B.mode === 'return') {
    _to.copy(B.home).sub(g.position);
    const d = _to.length();
    if (d < 0.5) {
      B.mode = 'home';
      B.modeT = 0;
    } else {
      const v = Math.min(34, d / dt);
      g.position.addScaledVector(_to.multiplyScalar(1 / d), v * dt);
      B.faceYaw = Math.atan2(_to.x, _to.z);
    }
    B.lion.animate(t, B.modeT < 0.8 ? 'roar' : 'return', dt);
  }
  let dy = B.faceYaw - g.rotation.y;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  g.rotation.y += dy * Math.min(1, dt * 6);
  return result;
}

export const bossChasing = (B) => B.mode === 'chase' || B.mode === 'roar';
