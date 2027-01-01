// 🏃 玩家：行、跳、半空再跳（有次數）、重量令你跌得快、彈床、第三身鏡頭
// 公仔 = Animal Rescue 護林員（src/thirdPerson.js），背脊加 🪽 翼（wings.js）
import * as THREE from 'three';
import { GRAVITY, JUMP_BASE_HEIGHT, JUMP_POWER_HEIGHT, WINGS, WALK_SPEED, SLOW_WALK_SPEED, LOW_JUMP_HEIGHT, AIR_SPEED, AIR_JUMP_REFILL_SECONDS, TRAMPOLINE_BOUNCE, BAR_PER_BOUNCE, JUMP_POWER_PER_BAR, fallSpeedKg, fallFactor, WEIGHTS, WEIGHT_KG_PER_BAR, BITE_FILL, BITE_SECONDS, TRAMPS } from './data/balance.js';
import { state, pref, setPref } from './state.js';
import { groundAt, pushOut } from './world.js';
import { input, readMove } from './input.js';
import { createThirdPerson, updateThirdPerson, applyRangerSkin } from '../../src/thirdPerson.js';
import { RANGER_SKINS } from '../../src/skins.js';
import { buildWings, animateWings, disposeWings } from './wings.js';
import { SPAWN } from './hub.js';

export const wingOf = () => WINGS[state.wing - 1];
export const maxJumps = () => wingOf().jumps;
export const maxPower = () => wingOf().maxPower;
export const jumpHeight = () => (JUMP_BASE_HEIGHT + Math.min(state.jumpPower, maxPower()) * JUMP_POWER_HEIGHT) * wingOf().mult;

const COYOTE = 0.12; // 行出雲邊之後幾耐仲當企喺地（秒）
const JUMP_BUFFER = 0.15; // 落地前幾耐撳跳都算（秒）
const ZOOMS = [3, 5, 7, 9, 12, 16, 20];

export function createPlayer(scene, aspect) {
  const eye = new THREE.PerspectiveCamera(70, aspect, 0.1, 3000);
  eye.rotation.order = 'YXZ';
  const tp = createThirdPerson(scene, eye);
  tp.zoom = tp.smoothZoom = ZOOMS[pref('zoom', 3)] ?? 9;
  const P = {
    eye, tp,
    pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z),
    vel: new THREE.Vector3(),
    yaw: SPAWN.yaw,
    pitch: -0.18,
    grounded: true,
    ground: null,
    jumpsLeft: maxJumps(),
    refillT: 0,
    flap: 0,
    wings: null,
    wingLevel: 0,
    zoomI: pref('zoom', 3),
    carry: null, // 拎住嘅蛋 { rarity, biome, model }
    stun: 0,
    events: [], // 呢格發生咗乜（'jump'、'airJump'、'land'、'bounce'、'bar'）
    fallT: 0,
  };
  setSkin(P, state.skin);
  refreshWings(P);
  return P;
}

export function setSkin(P, id) {
  const skin = RANGER_SKINS.find((s) => s.id === id) || RANGER_SKINS[0];
  applyRangerSkin(P.tp, skin);
}

export function refreshWings(P) {
  if (P.wingLevel === state.wing && P.wings) return;
  if (P.wings) {
    P.wings.removeFromParent();
    disposeWings(P.wings);
  }
  P.wings = buildWings(state.wing);
  P.wings.position.set(0, 1.55, 0.25);
  P.tp.avatar.torso.add(P.wings);
  P.wingLevel = state.wing;
  P.jumpsLeft = Math.min(P.jumpsLeft, maxJumps());
}

// 拎蛋：放喺頭頂（headSlot 唔會俾 Animal Rescue 焊埋）
export function setCarry(P, egg) {
  if (P.carry?.model) P.carry.model.removeFromParent();
  P.carry = egg;
  if (egg?.model) {
    egg.model.position.set(0, 0.25, 0);
    egg.model.scale.setScalar(1.1);
    P.tp.headSlot.add(egg.model);
  }
}

// 🍔 手上嘅食物（等級越高越豪華）：漢堡 → 薄餅 → 雞髀 → 蛋糕 → 史前大骨肉
const FOODS = [
  [0xffb74d, 0x66bb6a, 0x6d4c41], // 漢堡
  [0xffca28, 0xe53935, 0xfff59d], // 薄餅
  [0xd7894f, 0xfff8e1, 0xa0522d], // 雞髀
  [0xf8bbd0, 0xffffff, 0xe91e63], // 蛋糕
  [0x8d3a1a, 0xfff8e1, 0x5d1a0a], // 史前大骨肉
];
function buildFood(level) {
  const [a, b, c] = FOODS[Math.min(FOODS.length - 1, Math.floor((level - 1) / 3.2))];
  const g = new THREE.Group();
  g.userData.mmSkip = true; // 唔好俾 Animal Rescue 公仔焊法焊埋
  g.position.set(0, -0.78, 0.12);
  const m = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 });
  const s = 0.75 + Math.min(level, 16) * 0.03;
  const bun = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.26 * s, 0.12 * s, 12), m(a));
  bun.position.y = 0.0;
  g.add(bun);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.29 * s, 0.29 * s, 0.06 * s, 12), m(b));
  mid.position.y = 0.09 * s;
  g.add(mid);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m(c === undefined ? a : a));
  top.position.y = 0.12 * s;
  g.add(top);
  const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.27 * s, 0.27 * s, 0.07 * s, 12), m(c));
  meat.position.y = 0.05 * s;
  g.add(meat);
  return g;
}

export function teleport(P, x, y, z) {
  P.pos.set(x, y, z);
  P.vel.set(0, 0, 0);
  P.grounded = false;
  P.fallT = 0;
}

const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
// 每格：回傳畫面用嘅鏡頭
export function updatePlayer(P, dt, { frozen = false, time = 0 } = {}) {
  P.events.length = 0;
  // 鏡頭轉
  P.yaw -= input.look.dx * 0.0025;
  P.pitch = Math.max(-1.35, Math.min(0.9, P.pitch - input.look.dy * 0.0025));
  if (input.zoom) {
    P.zoomI = Math.max(0, Math.min(ZOOMS.length - 1, P.zoomI + input.zoom));
    P.tp.zoom = ZOOMS[P.zoomI];
    setPref('zoom', P.zoomI);
  }
  // 🐉 Fly Event 飛緊：位置由 flyEvent.js 控制（唔行、唔跳、冇地心吸力）
  if (P.flying) P.eating = false;
  else {
    const m = frozen ? { x: 0, y: 0 } : readMove();
    fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
    right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    P.stun = Math.max(0, P.stun - dt);
    const control = P.stun > 0 ? 0 : 1;
    const speed = (P.grounded ? WALK_SPEED : AIR_SPEED) * control; // Issue #41（2026-12-18）：Slow me 改咗做 Low jump
    const tx = (fwd.x * m.y + right.x * m.x) * speed;
    const tz = (fwd.z * m.y + right.z * m.x) * speed;
    const k = P.grounded ? Math.min(1, dt * 14) : Math.min(1, dt * 5);
    if (P.stun <= 0) {
      P.vel.x += (tx - P.vel.x) * k;
      P.vel.z += (tz - P.vel.z) * k;
    } else {
      P.vel.x *= 1 - Math.min(1, dt * 1.5);
      P.vel.z *= 1 - Math.min(1, dt * 1.5);
    }

    // 跳：地下跳唔使錢；半空跳用一次「Jumps」
    // 🐛 Issue #41（小朋友：「WHEN YOU JUMP ON CLOUDS … DOESNT COUNT」）：雲上（任何平台）一定當「企喺地」跳：
    // 落地之後 COYOTE 秒內（啱啱行出雲邊）都當企喺地；落地前 BUFFER 秒撳咗跳，一落地即刻跳
    if (input.jump && !frozen) P.jumpBuf = JUMP_BUFFER;
    P.jumpBuf = Math.max(0, (P.jumpBuf || 0) - dt);
    P.coyote = P.grounded ? COYOTE : Math.max(0, (P.coyote || 0) - dt);
    const onGround = P.grounded || P.coyote > 0;
    const wantJump = (input.jump || (P.jumpBuf > 0 && onGround)) && !frozen && P.stun <= 0;
    if (wantJump) {
      const v = Math.sqrt(2 * GRAVITY * (state.lowJump ? Math.min(jumpHeight(), LOW_JUMP_HEIGHT) : jumpHeight())); // 🐇 Low jump：細細跳（跳去近嘅雲唔會飛過龍）
      if (onGround) {
        P.jumpBuf = 0;
        P.coyote = 0;
        P.vel.y = v;
        P.grounded = false;
        P.events.push('jump');
      } else if (P.jumpsLeft > 0 && input.jump) {
        P.jumpBuf = 0;
        P.jumpsLeft--;
        P.vel.y = Math.max(P.vel.y, 0) * 0.3 + v;
        P.flap = 1;
        P.events.push('airJump');
      } else if (input.jump) P.events.push('noJumps'); // 冇跳數：個 buffer 留住，一落地就跳
    }

    // 地心吸力：跌落嚟嗰陣重量越重越快（🍔 Weight）
    const kgCap = WEIGHTS[state.weight - 1].kg;
    if (state.weightKg > kgCap) state.weightKg = kgCap;
    const fallMax = fallSpeedKg(state.weightKg);
    const wMul = fallFactor(state.weightKg);
    if (!P.grounded) P.vel.y -= GRAVITY * dt * (P.vel.y < 0 ? wMul : 1);
    if (P.vel.y < -fallMax) P.vel.y = -fallMax;

    const prevY = P.pos.y;
    P.pos.addScaledVector(P.vel, dt);
    pushOut(P.pos);
    // 落地：搵上一格腳底下面最高嘅地面（跌得快都唔會穿過雲）
    const g = groundAt(P.pos.x, P.pos.z, Math.max(prevY, P.pos.y));
    if (P.pos.y <= g.y && P.vel.y <= 0) {
      const fell = P.fallT;
      P.pos.y = g.y;
      P.ground = g.what;
      if (g.what?.kind === 'trampoline') {
        // 🤸 彈床：自動彈 + 儲 bar
        P.vel.y = Math.sqrt(2 * GRAVITY * TRAMPOLINE_BOUNCE);
        P.grounded = false;
        P.events.push('bounce');
        if (state.jumpPower < maxPower()) {
          state.bar += BAR_PER_BOUNCE * wingOf().train * (TRAMPS[(state.tramp || 1) - 1]?.fill || 1); // 🤸 彈床等級
          while (state.bar >= 1) {
            state.bar -= 1;
            state.jumpPower = Math.min(maxPower(), state.jumpPower + JUMP_POWER_PER_BAR);
            P.events.push('bar');
            if (state.jumpPower >= maxPower()) {
              state.bar = 0;
              P.events.push('maxPower');
            }
          }
        } else P.events.push('atMax');
        P.jumpsLeft = maxJumps();
      } else {
        if (!P.grounded) P.events.push(fell > 1.2 ? 'bigLand' : 'land');
        P.vel.y = 0;
        P.grounded = true;
      }
      P.fallT = 0;
    } else if (P.pos.y > g.y + 0.05) {
      P.grounded = false;
      P.fallT += dt;
    }
    // 🍔 野餐墊：企定喺度 = 自動食嘢（好似彈床咁儲 bar → 重啲）
    P.eating = P.grounded && P.ground?.kind === 'eat' && Math.hypot(P.vel.x, P.vel.z) < 1 && !P.holdModel && !frozen;
    if (P.eating) {
      P.biteT = (P.biteT || 0) + dt;
      if (P.biteT >= BITE_SECONDS) {
        P.biteT = 0;
        P.events.push('bite');
        if (state.weightKg < kgCap) {
          state.weightBar = (state.weightBar || 0) + BITE_FILL * WEIGHTS[state.weight - 1].eat;
          while (state.weightBar >= 1) {
            state.weightBar -= 1;
            state.weightKg = Math.min(kgCap, state.weightKg + WEIGHT_KG_PER_BAR);
            P.events.push('kg');
            if (state.weightKg >= kgCap) {
              state.weightBar = 0;
              P.events.push('maxKg');
            }
          }
        } else P.events.push('fullKg');
      }
    } else P.biteT = 0;
    // 喺 Hub 地下 = 補滿跳；喺生態區（雲上／半空）= 每 20 秒 +1
    const inHub = P.pos.y < 3;
    if (inHub && P.grounded) {
      P.jumpsLeft = maxJumps();
      P.refillT = 0;
    } else if (!inHub && P.jumpsLeft < maxJumps()) {
      P.refillT += dt;
      if (P.refillT >= AIR_JUMP_REFILL_SECONDS) {
        P.refillT = 0;
        P.jumpsLeft++;
        P.events.push('refill');
      }
    } else P.refillT = 0;
    if (P.pos.y > state.highest) state.highest = P.pos.y;
    if (P.pos.y < -30) teleport(P, SPAWN.x, 2, SPAWN.z); // 保險
  }

  // 公仔 + 鏡頭
  const { eye, tp } = P;
  eye.position.set(P.pos.x, P.pos.y + 1.6, P.pos.z);
  eye.rotation.set(P.pitch, P.yaw, 0);
  const walking = Math.hypot(P.vel.x, P.vel.z) > 0.8;
  const view = updateThirdPerson(tp, dt, { held: null, oneHand: !!P.holdModel, walking, feetY: P.pos.y, grounded: P.grounded, vy: P.vel.y, orbit: true, time, quality: 2 });
  // 🤸 動作：半空再跳 = 轉一圈；跌得好快 = 張開雙手（skydive）；落地 = 少少蹲
  const av = tp.avatar;
  if (P.events.includes('airJump')) P.twirl = 0;
  if (P.twirl !== undefined && P.twirl < 1) {
    P.twirl = Math.min(1, P.twirl + dt * 2.6);
    const e = P.twirl * P.twirl * (3 - 2 * P.twirl);
    av.g.rotation.y += e * Math.PI * 2;
  }
  P.dive = (P.dive || 0) + (((!P.grounded && P.vel.y < -14) ? 1 : 0) - (P.dive || 0)) * Math.min(1, dt * 5);
  if (P.dive > 0.02) {
    const k = P.dive;
    av.arms[0].rotation.z = av.arms[0].rotation.z * (1 - k) - 2.5 * k;
    if (!P.holdModel) av.arms[1].rotation.z = av.arms[1].rotation.z * (1 - k) + 2.5 * k;
    av.legs[0].rotation.z = -0.25 * k;
    av.legs[1].rotation.z = 0.25 * k;
    av.head.rotation.x = -0.35 * k;
  }
  if (P.events.includes('land') || P.events.includes('bigLand')) P.squash = 1;
  if (P.squash > 0) {
    P.squash = Math.max(0, P.squash - dt * 5);
    av.g.position.y -= Math.sin(P.squash * Math.PI) * 0.18;
  }
  // 🍔 食嘢動作：右手攞住食物，每啖舉去口邊（咬）、個頭點一點
  if (P.eating && !P.food) {
    P.food = buildFood(state.weight);
    av.arms[1].add(P.food);
  } else if (!P.eating && P.food) {
    P.food.removeFromParent();
    P.food = null;
  }
  if (P.food) {
    const p = (P.biteT || 0) / BITE_SECONDS;
    const lift = Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.25)), 2);
    av.arms[1].rotation.set(0.9 + lift * 1.75, 0, -0.35 * lift);
    av.head.rotation.x = 0.15 * lift;
    const munch = p > 0.75 ? 1 - (p - 0.75) * 0.8 : 1;
    P.food.scale.setScalar(munch);
  }
  P.flap = Math.max(0, P.flap - dt * 2.2);
  if (P.dive > 0.5) P.flap = Math.max(P.flap, 0.15 + 0.1 * Math.sin(time * 9)); // 跌緊：翼都拍下拍下
  if (P.wings) animateWings(P.wings, time, { flap: P.flap, air: !P.grounded, moving: walking ? 1 : 0 });
  if (P.carry?.model) {
    P.carry.model.rotation.y = time * 1.5;
    P.carry.model.position.y = 0.25 + Math.sin(time * 4) * 0.06;
  }
  return view;
}
