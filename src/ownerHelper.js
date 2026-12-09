// 👔 Owner 幫手（Issue #27，小朋友 2026-12-01：「make the owner work for you after defeating the boss
//   the worker can help you auto claim pets from the happy machine rest for 1 minute each time
//   or it can recomend upgrades when you talk to the owner」）
// 打贏 🔬 Laboratory Boss（state.labBossDefeated）之後：
//   🐾 有 Happy Machine 好咗 → Owner 由吊床起身、行去部機、收寵物（入你個背包），行返吊床瞓 OWNER_REST_SECONDS 秒（1 分鐘）
//   💬 喺佢隔籬撳 E → 佢頭頂出對話泡泡，一句句建議你下一步升級乜（跑步機、學生桌、Happy Machines、Safety Zoo、下一個 Boss 要幾多 Speed／IQ）
// 未打贏：行埋吊床有提示「打贏實驗室 Boss 佢就會幫你」
//
// main.js：
//   const ownerHelper = createOwnerHelper({ scene, hub, owner: park.owner, play, popup, collect: (m) => {...}, busy: () => movie.active || intro.active })
//   ownerHelper.interaction(pos)   // E 掣
//   ownerHelper.update(dt, time, { pos, paused })
// Issue #38（2026-12-09）小朋友：「MAKE THE SECRET RANGER AND THE OWNER SOMETIMES ROAM AROUND」
//   → 冇嘢做嗰陣（未打贏實驗室 Boss，或者瞓夠 + 冇機要收）有時起身沿路網（src/npcRoam.js）喺 Owner's Garden／Happy Machines 前面行一圈，
//     企定四圍望、見到你揮手，之後返吊床瞓；行緊有機好咗就先行返吊床再去收（收寵物、瞓 1 分鐘照舊）

import * as THREE from 'three';
import { state, save } from './state.js';
import { HAMMOCK, lieOnHammock, standUp } from './hubPark.js';
import { animateRig } from './bosses.js';
import { createTalk } from './speechBubble.js';
import { createRoamer } from './npcRoam.js';
import { isWalkable } from './world.js';
import { addSounds } from './sound.js';
import { BOSSES, upgradeCost, MAX_TRAINING_LEVEL, MACHINE_LEVELS, plotUpgradeCost, PLOT_MAX_UPGRADES, plotSlots, OWNER_REST_SECONDS, OWNER_WALK_SPEED } from './data/balance.js';

addSounds({
  // 💬 Owner 講嘢：輕輕嘅「嘟」（比 Santa 高少少）
  ownerBlip: (t, { tone }) => tone(260 + Math.random() * 50, t, 0.05, { type: 'triangle', vol: 0.05 }),
  // 🥱 起身伸懶腰
  ownerYawn: (t, { tone }) => {
    tone(330, t, 0.35, { type: 'sine', vol: 0.06, slide: 0.7 });
    tone(220, t + 0.3, 0.4, { type: 'sine', vol: 0.05, slide: 0.8 });
  },
});

const fmt = (n) => {
  const a = Math.abs(n);
  if (a >= 1e12) return `${(n / 1e12).toFixed(1).replace(/\.0$/, '')}T`;
  if (a >= 1e9) return `${(n / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `${Math.round(n)}`;
};
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;

// 頭頂細牌（💤 0:42 / 🐾 Collecting!）
function statusSprite() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(2.4, 0.6, 1);
  let last = '';
  sp.userData.set = (text, bg = '#37474f') => {
    if (text === last) return;
    last = text;
    c.clearRect(0, 0, 512, 128);
    if (!text) {
      tex.needsUpdate = true;
      return;
    }
    let size = 56;
    do {
      c.font = `900 ${size}px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
      size -= 4;
    } while (c.measureText(text).width > 440 && size > 24); // 字太長就縮細（唔好切咗）
    const w = Math.min(500, c.measureText(text).width + 60);
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect((512 - w) / 2, 14, w, 100, 50);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#fff';
    c.stroke();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 256, 66);
    tex.needsUpdate = true;
  };
  return sp;
}

export function createOwnerHelper({ scene, hub, owner, play = () => {}, popup = () => {}, collect = () => [], busy = () => false } = {}) {
  const stub = { interaction: () => null, update() {}, debug: {} };
  if (!owner || !hub) return stub;
  const rig = { rig: owner, runPhase: 0 };
  const status = statusSprite();
  scene.add(status);
  const head = new THREE.Vector3();
  const talk = createTalk({
    scene, play, blip: 'ownerBlip', colors: { border: '#0277bd', rim: '#ffeb3b', hintColor: '#01579b' },
    anchor: () => {
      if (!owner.g.parent) return null;
      owner.g.getWorldPosition(head);
      head.y += lying() ? 1.5 : 4.2;
      return head;
    },
  });
  // ---- 狀態 ----
  // mode: 'rest'（瞓吊床）→ 'go'（行去部機）→ 'claim'（收緊）→ 'back'（行返吊床）→ 'rest'
  const W = { mode: 'rest', restUntil: 0, path: [], target: -1, claimT: 0, onHammock: true };
  const lying = () => W.mode === 'rest' && W.onHammock;
  let ticks = 0;
  let lastPaused = null;
  const wakeSpot = () => ({ x: HAMMOCK.x + 2.2, z: HAMMOCK.z - 2.4 });
  const machineSpot = (m) => ({ x: m.x + 3.3, z: m.z }); // 機面向 +x：企喺前面
  const readyMachine = () => {
    const now = Date.now();
    let best = -1;
    state.machines?.forEach((rec, i) => {
      if (rec && rec.endsAt <= now && hub.machines[i] && (best < 0 || rec.endsAt < state.machines[best].endsAt)) best = i;
    });
    return best;
  };
  const active = () => !!state.labBossDefeated;

  // 🚶 周圍行（Issue #38）：吊床 ⇄ Owner's Garden ⇄ Happy Machines 前面條行人路 ⇄ 地塊南面
  //   避開 Krampus 傳送門（西南 x -33…-21、z 37…50）同去大門條路兩邊嘅樹籬
  const ROAM_NODES = {
    home: wakeSpot(), // 吊床前面（起身／瞓返落去嗰度）
    lane: { x: -12.8, z: 46 }, // 同收寵物條路一樣
    garden: { x: -9.6, z: 48.4 }, // Owner's Garden 草地（避開 Krampus 傳送門 x -16…-3、z 50…59）
    machines: { x: -12.8, z: 34 }, // Happy Machines 前面
    machinesN: { x: -12.8, z: 22 },
    plotS: { x: -6, z: 35.2 }, // 地塊南面
    south: { x: 0, z: 35.4 }, // 地塊南面（去大門條路路口）
  };
  const roam = createRoamer({
    g: owner.g, nodes: ROAM_NODES, home: 'home', speed: 2.3, rest: [45, 100], pause: [3, 7], trips: [1, 3],
    edges: [['home', 'lane'], ['lane', 'garden'], ['lane', 'machines'], ['machines', 'machinesN'], ['machines', 'plotS'], ['plotS', 'south']],
    walkable: (x, z, r) => isWalkable(x, z, r),
  });
  // 由吊床起身去行
  function leaveHammock() {
    const ws = wakeSpot();
    standUp(owner, ws.x, ws.z, Math.PI);
    W.onHammock = false;
    owner.arms[0].rotation.x = owner.arms[1].rotation.x = 0;
    play('ownerYawn');
  }
  // 行完返到吊床：瞓返落去（唔重新計 1 分鐘）
  function lieBack() {
    lieOnHammock(owner);
    W.onHammock = true;
  }
  // 企定／行路嘅姿勢（行路用 animateRig；企定就望下周圍、揮手）
  function poseRoam(dt, time, s) {
    animateRig(rig, dt, time, s.moving);
    owner.head.rotation.y = s.moving ? 0 : s.look || 0;
    if (s.mode === 'wave' || (talk.on && !s.moving)) {
      owner.arms[1].rotation.x = -2.7;
      owner.arms[1].rotation.z = 0.3 + Math.sin(time * 8) * 0.4;
    } else owner.arms[1].rotation.z = 0;
  }
  // 吊床模式（rest）入面：冇嘢做嗰陣先周圍行；回傳 true = 而家唔喺吊床（行緊／企緊）
  function roamTick(dt, time, pos, wantHome) {
    const s = roam.S;
    if (s.mode === 'home') {
      if (!W.onHammock) lieBack();
      if (wantHome) return false;
      roam.update(dt, time, pos);
      if (s.mode === 'home') return false;
      leaveHammock();
    } else {
      if (W.onHammock) leaveHammock(); // 例如測試 game.owner.roam() 由外面叫咗起身
      if (wantHome) roam.goHome();
    }
    if (talk.on && s.mode !== 'walk') {
      // 講緊嘢：企定望住你
      const want = Math.atan2(-(pos.x - owner.g.position.x), -(pos.z - owner.g.position.z));
      owner.g.rotation.y += Math.atan2(Math.sin(want - owner.g.rotation.y), Math.cos(want - owner.g.rotation.y)) * Math.min(1, dt * 6);
      poseRoam(dt, time, { mode: 'idle', moving: 0, look: 0 });
      return true;
    }
    roam.update(dt, time, pos);
    if (s.mode === 'home') {
      lieBack();
      return false;
    }
    poseRoam(dt, time, s);
    return true;
  }

  function startJob(i) {
    const m = hub.machines[i];
    const ws = wakeSpot();
    const ms = machineSpot(m);
    W.mode = 'go';
    W.target = i;
    W.path = [{ x: ws.x, z: ws.z }, { x: -12.8, z: Math.min(ws.z, 46) }, { x: -12.8, z: ms.z }, ms];
    standUp(owner, ws.x, ws.z, 0);
    W.onHammock = false;
    play('ownerYawn');
  }
  function backToHammock() {
    lieOnHammock(owner);
    W.onHammock = true;
    W.mode = 'rest';
    W.restUntil = Date.now() + OWNER_REST_SECONDS * 1000;
  }
  // 沿住 path 行；行到最尾回傳 true
  function walk(dt, time) {
    const p = W.path[0];
    if (!p) return true;
    const g = owner.g;
    const dx = p.x - g.position.x;
    const dz = p.z - g.position.z;
    const d = Math.hypot(dx, dz);
    const step = OWNER_WALK_SPEED * dt;
    if (d <= step) {
      g.position.x = p.x;
      g.position.z = p.z;
      W.path.shift();
    } else {
      g.position.x += (dx / d) * step;
      g.position.z += (dz / d) * step;
      const want = Math.atan2(-dx, -dz);
      let diff = want - g.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      g.rotation.y += diff * Math.min(1, dt * 10);
    }
    animateRig(rig, dt, time, 1);
    return W.path.length === 0;
  }

  function claim() {
    const i = W.target;
    const m = hub.machines[i];
    const rec = state.machines[i];
    if (!m || !rec || rec.endsAt > Date.now()) return [];
    const pets = collect(m) || [];
    if (pets.length) popup(`👔 The Owner collected ${pets.map((p) => `a ${p.name}`).join(' and ')} for you! (it's in your backpack)`);
    return pets;
  }

  // ---- 💬 建議（撳 E）----
  function advice() {
    const tips = [];
    const now = Date.now();
    const ready = (state.machines || []).filter((r) => r && r.endsAt <= now).length;
    const empty = (state.machines || []).filter((r) => !r).length;
    if (ready && W.mode === 'rest') tips.push(`A Happy Machine is ready! I'll go get it after my nap (${mmss((W.restUntil - now) / 1000)}).`);
    if (empty && (state.borrowed || []).length) tips.push(`You have ${state.borrowed.length} rescued animal${state.borrowed.length === 1 ? '' : 's'} - put ${state.borrowed.length === 1 ? 'it' : 'them'} in the ${empty} empty Happy Machine${empty === 1 ? '' : 's'}!`);
    const ups = [
      { name: 'Treadmill', lvl: state.treadmillLevel || 1, max: MAX_TRAINING_LEVEL, cost: upgradeCost(state.treadmillLevel || 1), why: 'more ⚡ Speed' },
      { name: 'Student Table', lvl: state.tableLevel || 1, max: MAX_TRAINING_LEVEL, cost: upgradeCost(state.tableLevel || 1), why: 'more 🧠 IQ' },
      { name: 'Happy Machines', lvl: state.machineLevel || 1, max: MACHINE_LEVELS.length, cost: MACHINE_LEVELS[state.machineLevel || 1]?.cost, why: `faster pets (${MACHINE_LEVELS[state.machineLevel || 1]?.name || ''})` },
      { name: 'Safety Zoo', lvl: state.plotLevel || 0, max: PLOT_MAX_UPGRADES, cost: plotUpgradeCost(state.plotLevel || 0), why: 'room for more pets' },
    ].filter((u) => u.lvl < u.max && u.cost != null);
    const money = state.money || 0;
    const can = ups.filter((u) => u.cost <= money).sort((a, b) => a.cost - b.cost);
    if (can.length) {
      tips.push(`You have $${fmt(money)}! Upgrade your ${can[0].name} now for $${fmt(can[0].cost)} - ${can[0].why}! ⬆️`);
      if (can[1]) tips.push(`You can ALSO upgrade the ${can[1].name} ($${fmt(can[1].cost)}).`);
    } else if (ups.length) {
      const next = [...ups].sort((a, b) => a.cost - b.cost)[0];
      tips.push(`Save up $${fmt(next.cost)} for the next ${next.name} level - ${next.why}. You have $${fmt(money)}.`);
    } else tips.push('WOW, everything is MAX level! You are the best ranger ever! 🏆');
    const onPlot = (state.pets || []).filter((p) => p.onPlot).length;
    const free = plotSlots(state.plotLevel || 0) - onPlot;
    const spare = (state.pets || []).filter((p) => !p.onPlot).length;
    if (free > 0 && spare > 0) tips.push(`Your Safety Zoo has ${free} free spot${free === 1 ? '' : 's'}! Press "Equip Best" so more pets make money. 💰`);
    const boss = BOSSES.find((b) => (state.speed || 0) < b.speed || (state.iq || 0) < b.iq);
    if (boss) tips.push(`To beat ${boss.name} you need ${fmt(boss.speed)} ⚡ Speed and ${fmt(boss.iq)} 🧠 IQ. You have ${fmt(state.speed || 0)} and ${fmt(state.iq || 0)}!`);
    return tips.slice(0, 4);
  }
  function startTalk() {
    const first = !state.ownerMet;
    state.ownerMet = true;
    save();
    const intro = first
      ? ["Hey Ranger! Thanks for stopping that crazy scientist! 😎", "Now I work for YOU: I'll collect pets from your Happy Machines, then take a 1-minute nap."]
      : [['Hey Ranger! 😎', 'Yo! Need some tips?', 'Back again? Here is what I think!'][Math.floor(Math.random() * 3)]];
    talk.start([...intro, ...advice(), 'Come back any time for more tips! 👍']);
    play('ownerBlip');
  }
  const nearOwner = (pos, d) => {
    owner.g.getWorldPosition(head);
    return Math.hypot(pos.x - head.x, pos.z - head.z) < d;
  };

  return {
    interaction(pos) {
      if (busy()) return null;
      if (!active()) {
        if (W.onHammock && Math.hypot(pos.x - HAMMOCK.x, pos.z - HAMMOCK.z) < 5) return { prompt: '💤 The Owner is napping... Beat the 🔬 Laboratory boss and he will work for you!' };
        if (!W.onHammock && nearOwner(pos, 3)) return { prompt: '👋 The Owner is out for a walk! Beat the 🔬 Laboratory boss and he will work for you!' };
        return null;
      }
      if (!nearOwner(pos, lying() ? 4.6 : 3.6)) return null;
      if (!talk.on) return { prompt: '<kbd>E</kbd> 👔 Talk to the Owner (upgrade tips)', action: startTalk };
      if (talk.lineDone() && talk.atLast()) return { prompt: '<kbd>E</kbd> 👋 Bye!', action: () => talk.end() };
      return { prompt: '<kbd>E</kbd> 💬 Next', action: () => talk.next() };
    },
    update(dt, time, { pos = null, paused = false } = {}) {
      ticks++;
      lastPaused = paused;
      if (busy()) {
        talk.end();
        status.visible = false;
        // 電影會自己擺 Owner，完咗會叫 lieOnHammock → 當佢返咗吊床
        if (roam.S.mode !== 'home' && W.mode === 'rest') {
          roam.stop();
          W.onHammock = true;
        }
        return;
      }
      if (!active()) {
        status.visible = false;
        if (!paused && W.mode === 'rest') roamTick(dt, time, pos || owner.g.position, false); // 未開工：都會周圍行吓
        return;
      }
      status.visible = !talk.on; // 講緊嘢就收埋細牌（唔好疊埋泡泡）
      owner.g.getWorldPosition(head);
      status.position.set(head.x, head.y + (lying() ? 3.3 : 5.6), head.z);
      if (talk.on && pos && !nearOwner(pos, 8)) talk.end();
      talk.update(dt);
      if (paused) return;
      const now = Date.now();
      if (W.mode === 'rest') {
        const left = (W.restUntil - now) / 1000;
        if (left > 0) {
          if (!W.onHammock && roam.S.mode === 'home') backToHammock();
          if (roamTick(dt, time, pos || owner.g.position, true)) status.userData.set('🏡 Going back for a nap', '#455a64'); // 瞓緊嘅時間唔出去行
          else status.userData.set(`💤 ${mmss(left)}`, '#455a64');
          return;
        }
        const i = readyMachine();
        if (i < 0) {
          const out = roamTick(dt, time, pos || owner.g.position, false); // 冇嘢做：有時周圍行
          status.userData.set(out ? '🚶 Taking a walk' : '😎 Waiting for pets', '#0277bd');
          return;
        }
        if (roamTick(dt, time, pos || owner.g.position, true)) {
          status.userData.set('🐾 Pets are ready! Going back...', '#2e7d32'); // 行緊：先行返吊床前面
          return;
        }
        if (talk.on) return; // 講緊嘢就等陣先去
        startJob(i);
        return;
      }
      if (W.mode === 'go') {
        status.userData.set('🐾 Going to collect!', '#2e7d32');
        if (walk(dt, time)) {
          W.mode = 'claim';
          W.claimT = 0;
          owner.g.rotation.y = Math.PI / 2; // 面向部機（-x）
        }
        return;
      }
      if (W.mode === 'claim') {
        W.claimT += dt;
        animateRig(rig, dt, time, 0);
        owner.arms[0].rotation.x = owner.arms[1].rotation.x = -2.4 + Math.sin(W.claimT * 12) * 0.2; // 舉高手開機
        if (W.claimT > 1.1 && W.target >= 0) {
          claim();
          W.target = -1;
          play('pop');
        }
        if (W.claimT > 1.6) {
          owner.arms[0].rotation.x = owner.arms[1].rotation.x = 0;
          const ws = wakeSpot();
          W.mode = 'back';
          W.path = [{ x: -12.8, z: owner.g.position.z }, { x: -12.8, z: Math.min(ws.z, 46) }, ws];
        }
        return;
      }
      if (W.mode === 'back') {
        status.userData.set('😴 Nap time!', '#6a1b9a');
        if (walk(dt, time)) backToHammock();
      }
    },
    debug: {
      get W() {
        return W;
      },
      wake: () => (W.restUntil = 0),
      roam: (target) => roam.go(target), // 🚶 即刻起身去行（node：lane/garden/machines/machinesN/plotS/south）
      home: () => roam.goHome(),
      get roamer() {
        return roam.S;
      },
      why: () => ({ busy: busy(), active: active(), ready: readyMachine(), hubMachines: hub.machines?.length, ticks, lastPaused, panel: document.getElementById("panel")?.hidden === false ? document.getElementById("panel").dataset.kind : null }),
      talk: startTalk,
      advice,
    },
  };
}
