// 🏃 Snowy Bunker 第一身郁動（Issue #33：「you can sprint jump climb and slide」）
// 唔用 Hub 嗰套 updatePlayer：自己計 AABB 撞牆（collide.js），有：
//   行（WASD / 手機搖桿）、跑（Shift 撳住）、跳（Space）、二段跳（🥷 Ninja：opts.doubleJump）、
//   滑鏟（跑緊撳 C / Ctrl：衝前、矮身，慢慢減速）、踎（C / Ctrl 撳住，冇跑）、
//   攀（跳 + 貼住矮過 MANTLE_MAX 嘅箱撳 Space → 爬上去）、爬梯（box.climb：貼住撳 W 向上）
// 用法：const fps = createFps(); fps.place(x, y, z, yaw);
//       fps.update(dt, { fwd, side, sprint, jumpPressed, crouch, yaw }, boxesNear, { speedMul, doubleJump }) → events（'jump'|'land'|'slide'|'mantle'|'step'）
//       fps.pos（腳）、fps.eyeY、fps.vel、fps.onGround、fps.sliding、fps.crouching、fps.climbing、fps.sprinting、fps.bob（行路搖）

import * as THREE from 'three';
import { resolveCircle, groundUnder, ceilingAbove, mantleTarget, STEP_UP } from './collide.js';

const R = 0.38;
const H = 1.8;
const EYE = 1.62;
const EYE_CROUCH = 1.05;
const EYE_SLIDE = 0.85;
const WALK = 5.0;
const SPRINT = 8.0;
const CROUCH = 2.4;
const SLIDE_SPEED = 11.5;
const SLIDE_TIME = 0.85;
const JUMP = 7.4;
const GRAVITY = 22;
const CLIMB = 3.6;
const ACCEL = 14;
const AIR_ACCEL = 4;

export function createFps() {
  const F = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    eyeY: EYE,
    onGround: true,
    sliding: 0, // 剩低幾多秒
    slideDir: new THREE.Vector2(),
    crouching: false,
    climbing: false,
    sprinting: false,
    mantle: null, // { from, to, t }
    jumpsLeft: 1,
    bob: 0,
    stepT: 0,
    fallFrom: 0,
    lastFall: 0, // 落地前跌咗幾高（米）
  };
  const eyeTarget = { v: EYE };

  F.place = (x, y, z) => {
    F.pos.set(x, y, z);
    F.vel.set(0, 0, 0);
    F.onGround = true;
    F.sliding = 0;
    F.mantle = null;
    F.fallFrom = y;
  };

  F.update = (dt, input, boxesNear, opts = {}) => {
    const ev = [];
    dt = Math.min(dt, 0.05);
    const boxes = boxesNear(F.pos.x, F.pos.z, 6);
    const speedMul = opts.speedMul ?? 1;
    const yaw = input.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    // ---- 攀緊（動畫：先升後前）----
    if (F.mantle) {
      const m = F.mantle;
      m.t += dt / 0.38;
      const k = Math.min(1, m.t);
      const up = Math.min(1, k / 0.6);
      const fw = Math.max(0, (k - 0.4) / 0.6);
      F.pos.set(m.from.x + (m.to.x - m.from.x) * fw, m.from.y + (m.to.y - m.from.y) * (1 - (1 - up) ** 2), m.from.z + (m.to.z - m.from.z) * fw);
      if (k >= 1) {
        F.mantle = null;
        F.onGround = true;
        F.vel.set(0, 0, 0);
      }
      F.eyeY += (EYE_CROUCH - F.eyeY) * Math.min(1, dt * 12);
      return ev;
    }

    let mx = input.fwd * fx + input.side * rx;
    let mz = input.fwd * fz + input.side * rz;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }
    const moving = ml > 0.05;

    // ---- 滑鏟 ----
    if (input.crouch && !F.crouchWas && F.sprinting && F.onGround && moving && F.sliding <= 0) {
      F.sliding = SLIDE_TIME;
      F.slideDir.set(mx, mz).normalize();
      ev.push('slide');
    }
    F.crouchWas = input.crouch;
    if (F.sliding > 0) {
      F.sliding -= dt;
      if (!input.crouch || !F.onGround) F.sliding = Math.min(F.sliding, 0.1);
    }
    F.crouching = input.crouch && F.sliding <= 0;
    F.sprinting = input.sprint && moving && input.fwd > 0.2 && !F.crouching && F.sliding <= 0;

    // ---- 水平速度 ----
    let target;
    if (F.sliding > 0) {
      const k = F.sliding / SLIDE_TIME;
      const sp = (CROUCH + (SLIDE_SPEED - CROUCH) * k) * speedMul;
      F.vel.x = F.slideDir.x * sp;
      F.vel.z = F.slideDir.y * sp;
    } else {
      target = (F.crouching ? CROUCH : F.sprinting ? SPRINT : WALK) * speedMul * (input.slowMul ?? 1);
      const a = (F.onGround ? ACCEL : AIR_ACCEL) * dt;
      F.vel.x += (mx * target - F.vel.x) * Math.min(1, a);
      F.vel.z += (mz * target - F.vel.z) * Math.min(1, a);
    }

    // ---- 爬梯 ----
    const pushing = input.fwd > 0.3;
    F.climbing = false;
    if (pushing) {
      const px = F.pos.x + fx * (R + 0.3);
      const pz = F.pos.z + fz * (R + 0.3);
      for (const b of boxes) {
        if (!b.climb) continue;
        if (px > b.x0 - 0.05 && px < b.x1 + 0.05 && pz > b.z0 - 0.05 && pz < b.z1 + 0.05 && F.pos.y < b.y1 && F.pos.y + 0.2 > b.y0) {
          F.climbing = true;
          F.vel.y = CLIMB;
          F.onGround = false;
          F.jumpsLeft = opts.doubleJump ? 1 : 0;
          // 去到頂：攀上去
          if (F.pos.y + 0.9 >= b.y1) {
            const t = mantleTarget({ x: F.pos.x, y: F.pos.y + 0.2, z: F.pos.z }, fx, fz, R, boxes);
            if (t) startMantle(t.y, fx, fz, ev);
          }
          break;
        }
      }
    }

    // ---- 跳 / 二段跳 / 攀 ----
    if (input.jumpPressed && !F.climbing) {
      const t = mantleTarget(F.pos, fx, fz, R, boxes);
      if (t && t.y - F.pos.y > 1.05 && (moving || !F.onGround)) startMantle(t.y, fx, fz, ev);
      else if (F.onGround) {
        F.vel.y = JUMP;
        F.onGround = false;
        F.jumpsLeft = opts.doubleJump ? 1 : 0;
        if (F.sliding > 0) { // 滑鏟跳：保留速度
          F.sliding = 0;
        }
        ev.push('jump');
      } else if (F.jumpsLeft > 0) {
        F.jumpsLeft--;
        F.vel.y = JUMP * 0.92;
        ev.push('doubleJump');
      }
    }
    if (F.mantle) return ev;

    // ---- 重力 ----
    if (!F.climbing) F.vel.y -= GRAVITY * dt;
    F.pos.x += F.vel.x * dt;
    F.pos.z += F.vel.z * dt;
    const hitWall = resolveCircle(F.pos, R, H, boxes);
    if (hitWall && F.sliding > 0) F.sliding = Math.min(F.sliding, 0.15);

    // 樓梯：自動踏上
    let g = groundUnder(F.pos.x, F.pos.z, R, F.pos.y, boxes);
    // 🌲 有起伏嘅地（Krampus' Dimension Bunker Grounds）：opts.groundAt(x, z) → 地面高度
    if (opts.groundAt) g = Math.max(g, opts.groundAt(F.pos.x, F.pos.z));
    F.pos.y += F.vel.y * dt;
    const ceil = ceilingAbove(F.pos.x, F.pos.z, R, F.pos.y + H - 0.4, boxes);
    if (F.pos.y + H > ceil && F.vel.y > 0) {
      F.pos.y = ceil - H;
      F.vel.y = 0;
    }
    if (F.pos.y <= g) {
      if (!F.onGround) {
        F.lastFall = Math.max(0, F.fallFrom - g);
        ev.push('land');
      }
      // 樓梯級：順滑啲升上去（唔係一嘢彈上去）
      if (g - F.pos.y > 0.02 && g - F.pos.y <= STEP_UP && F.onGround) F.pos.y += Math.min(g - F.pos.y, dt * 9);
      else F.pos.y = g;
      F.vel.y = Math.max(0, F.vel.y);
      F.onGround = true;
      F.jumpsLeft = opts.doubleJump ? 1 : 0;
      F.fallFrom = F.pos.y;
    } else if (opts.groundAt && F.onGround && F.vel.y <= 0.01 && F.pos.y - g < 0.9) {
      // 落斜：貼住地行（唔好一路「跌」落山）
      F.pos.y = g;
      F.vel.y = 0;
    } else if (F.pos.y > g + 0.05) {
      if (F.onGround && F.vel.y <= 0) {
        // 行出邊：開始跌
        F.onGround = false;
        F.fallFrom = F.pos.y;
      }
      if (F.vel.y > 0) F.fallFrom = Math.max(F.fallFrom, F.pos.y);
    }
    if (F.pos.y < -30) F.pos.y = 0; // 保險

    // ---- 眼高 + 行路搖 ----
    eyeTarget.v = F.sliding > 0 ? EYE_SLIDE : F.crouching ? EYE_CROUCH : EYE;
    F.eyeY += (eyeTarget.v - F.eyeY) * Math.min(1, dt * 12);
    const hs = Math.hypot(F.vel.x, F.vel.z);
    if (F.onGround && hs > 0.5 && F.sliding <= 0) {
      F.bob += dt * hs * 1.35;
      F.stepT -= dt * hs;
      if (F.stepT <= 0) {
        F.stepT = 2.3;
        ev.push('step');
      }
    }
    return ev;
  };

  function startMantle(topY, fx, fz, ev) {
    F.mantle = { from: F.pos.clone(), to: new THREE.Vector3(F.pos.x + fx * (R + 0.55), topY, F.pos.z + fz * (R + 0.55)), t: 0 };
    F.vel.set(0, 0, 0);
    F.sliding = 0;
    ev.push('mantle');
  }

  return F;
}
