// 🧊 Frozen Lab 追你嘅冰怪（Issue #38）：用返 Snowy Bunker 嘅模型（src/bunker/monsterModels.js）+ 數據（src/data/iceMonsters.js）
// 簡單 AI：喺你後面追（離得遠就追快啲），唔理障礙物；關住嘅門會擋住佢哋；行到村口結界（WARD_Z）就停、吼、慢慢縮返轉頭。
// 冇打鬥：捉到你 = 你凍住、返去檢查點（dimension.js 處理）。
//
// const ch = createChasers(scene, lab)
// ch.start(z, delay)   ← 喺 z 後面排好（z + 距離），等 delay 秒先追
// ch.update(dt, time, player) → 'caught' | null；player = { x, z, y }
// ch.nearest → 最近嗰隻離你幾遠（米）；ch.atWard → 全部停咗喺村口
// ch.hide()

import * as THREE from 'three';
import { buildMonster, animateMonster } from '../bunker/monsterModels.js';
import { ICE_MONSTERS } from '../data/iceMonsters.js';
import { LAB_CHASE } from '../data/krampusDim.js';
import { LAB, WARD_Z } from './shape.js';
import { addSounds } from '../sound.js';

addSounds({
  kdRoar: (t, { tone, noise }) => { tone(110, t, 0.7, { type: 'sawtooth', vol: 0.09, slide: 0.55 }); tone(165, t + 0.05, 0.6, { type: 'square', vol: 0.03, slide: 0.6 }); noise(t, 0.6, { vol: 0.12, freq: 500, type: 'bandpass', q: 0.6 }); },
});

const HW = LAB.hw;

export function createChasers(scene, lab) {
  const list = [];
  const types = LAB_CHASE.types.filter((id) => ICE_MONSTERS[id]);
  for (let i = 0; i < LAB_CHASE.count; i++) {
    const def = ICE_MONSTERS[types[i % types.length]];
    if (!def) continue;
    const model = buildMonster(def);
    model.obj.visible = false;
    scene.add(model.obj);
    list.push({
      def, model, obj: model.obj, rig: model.rig, seed: i * 1.7,
      anim: { phase: Math.random() * 6, moving: 0, atk: -1, atkKind: 'swing', crouch: 0, air: false },
      x: 0, z: 0, y: 0, lane: (i - (LAB_CHASE.count - 1) / 2) * 2.4, speed: 0, hop: 0, fade: 1, stopped: false,
    });
  }
  let wait = 0;
  let roarCd = 0;
  const C = {
    list,
    nearest: Infinity,
    atWard: false,
    active: false,
    start(z, delay = LAB_CHASE.headStart) {
      wait = delay;
      C.active = true;
      C.atWard = false;
      list.forEach((m, i) => {
        m.x = m.lane;
        m.z = Math.min(LAB.zStart - 1.5, z + LAB_CHASE.respawnBehind * 0.5 + 4 + (i % 2) * 2.5);
        if (z < LAB.zStart - 30) m.z = z + LAB_CHASE.respawnBehind + (i % 2) * 2.5;
        m.y = 0;
        m.fade = 1;
        m.stopped = false;
        m.obj.visible = true;
        m.obj.scale.setScalar(m.def.size || 1);
        m.obj.position.set(m.x, 0, m.z);
        m.obj.rotation.y = Math.PI; // 望住 -z（你嗰邊）
      });
    },
    hide() {
      C.active = false;
      for (const m of list) m.obj.visible = false;
    },
    update(dt, time, p, play) {
      if (!C.active) return null;
      roarCd -= dt;
      wait -= dt;
      let caught = null;
      let nearest = Infinity;
      let allStopped = true;
      for (const m of list) {
        if (!m.obj.visible) continue;
        const dx = p.x - m.x;
        const dz = p.z - m.z;
        const d = Math.hypot(dx, dz);
        let want = 0;
        if (wait <= 0 && !m.stopped) {
          // 越遠追越快（但永遠慢過你跑步）
          want = d > LAB_CHASE.catchUpDist ? LAB_CHASE.catchUpSpeed : LAB_CHASE.speed * (d < 6 ? 1.0 : 1.05);
        }
        m.speed += (want - m.speed) * Math.min(1, dt * 3);
        if (m.speed > 0.05 && d > 0.6) {
          let nx = m.x + (dx / d) * m.speed * dt;
          let nz = m.z + (dz / d) * m.speed * dt;
          // 唔好全部疊埋：慢慢返自己條線
          nx += (m.lane * 0.6 + p.x * 0.4 - nx) * Math.min(1, dt * 0.8) * (d > 8 ? 1 : 0);
          nx = THREE.MathUtils.clamp(nx, -HW + 0.8, HW - 0.8);
          if (m.hop < 0.2) nz += lab.conveyorAt(nx, nz) * dt; // ➡️ 傳送帶都推佢哋返轉頭（同你一樣公平）
          const block = lab.blockZ(m.z, nz);
          if (block != null) nz = Math.max(nz, block);
          // 🏮 村口結界：過唔到
          if (nz < WARD_Z + 1.5) {
            nz = WARD_Z + 1.5;
            if (!m.stopped) {
              m.stopped = true;
              if (roarCd <= 0) {
                play?.('kdRoar');
                roarCd = 2;
              }
            }
          }
          // 跳過個坑
          const overPit = lab.pitAt(nx, nz);
          m.hop = overPit ? Math.min(1, m.hop + dt * 6) : Math.max(0, m.hop - dt * 6);
          m.x = nx;
          m.z = nz;
        }
        if (!m.stopped) allStopped = false;
        // 停咗喺結界：吼完慢慢縮細消失
        if (m.stopped) {
          m.fade -= dt * 0.35;
          m.obj.scale.setScalar((m.def.size || 1) * Math.max(0.01, m.fade));
          if (m.fade <= 0) m.obj.visible = false;
        }
        m.y = Math.sin(m.hop * Math.PI * 0.5) * 1.4;
        m.obj.position.set(m.x, m.y, m.z);
        const yaw = Math.atan2(dx, dz);
        let dy = yaw - m.obj.rotation.y;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        m.obj.rotation.y += dy * Math.min(1, dt * 8);
        m.anim.moving = Math.min(1, m.speed / 4);
        m.anim.phase += dt * (2 + m.speed * 1.4 / Math.max(0.6, m.def.size || 1));
        m.anim.air = m.hop > 0.2;
        // 好近：舉手準備撲
        m.anim.atk = d < 3.2 && !m.stopped ? (time * 1.8 + m.seed) % 1 : -1;
        m.anim.atkKind = m.model.quad ? 'bite' : 'swing';
        if (d < 30) animateMonster(m, dt, time);
        nearest = Math.min(nearest, d);
        if (!m.stopped && d < 1.0 + (m.def.size || 1) * 0.35 && Math.abs(p.y - m.y) < 2) caught = m;
      }
      C.nearest = nearest;
      C.atWard = allStopped;
      return caught ? 'caught' : null;
    },
  };
  return C;
}
