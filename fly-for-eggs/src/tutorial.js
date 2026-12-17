// 🎓 教學（短）：跳 → 飛上第一朵雲 → 拎蛋 → 跳返落嚟 → 放落地塊 → 等孵
// state.tutorialStep：0–5；state.tutorialDone = true 之後唔再出
import * as THREE from 'three';
import { state } from './state.js';
import { setTip } from './ui.js';
import { isTouch } from './input.js';
import { PLOT_AT } from './hub.js';

const JUMP = () => (isTouch ? '<kbd>JUMP</kbd>' : '<kbd>Space</kbd>');
const USE = () => (isTouch ? '<kbd>USE</kbd>' : '<kbd>E</kbd>');
const STEPS = [
  () => `Press ${JUMP()} to jump. Press it <b>again in the air</b> to jump even higher! 🦘`,
  () => `Fly up to <b>Cloud 1</b> ☁️ (follow the yellow arrow). Each air jump uses 1 of your Jumps.`,
  () => `Grab the 🥚 egg! Walk to it and press ${USE()}.`,
  () => `Now <b>jump down</b> to the Hub! 🦁 The Tree Lion chases egg thieves: fall fast!`,
  () => `Put the egg on your 🟫 <b>plot</b>: walk to it and press ${USE()}.`,
  () => `Your egg is hatching ⏱️ Then your pet makes 💰 money every second! Bounce on the 🤸 <b>trampoline</b> to get more ⚡ Jump Power.`,
];

export function createTutorial(scene) {
  // 黃色箭咀（指去目標）
  const arrow = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffeb3b, fog: false });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 4), m);
  cone.rotation.x = Math.PI;
  arrow.add(cone);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), m);
  stem.position.y = 1.4;
  arrow.add(stem);
  arrow.visible = false;
  scene.add(arrow);
  return { arrow, doneT: 0 };
}

// ctx = { P, forest, onCloud(i), carrying, spawnEggFor() }
export function updateTutorial(T, t, dt, ctx) {
  if (state.tutorialDone) {
    T.arrow.visible = false;
    setTip(0, 0, null);
    return;
  }
  const s = state.tutorialStep;
  const { P, forest } = ctx;
  let target = null;
  if (s === 0) {
    if (P.events.includes('airJump')) state.tutorialStep++;
  } else if (s === 1) {
    const c = forest.clouds[0];
    target = new THREE.Vector3(c.x, c.y + 3, c.z);
    if (P.grounded && P.ground?.kind === 'cloud') {
      state.tutorialStep++;
      ctx.spawnEggFor(P.ground.ref);
    }
  } else if (s === 2) {
    if (P.carry) state.tutorialStep++;
    else {
      // 搵最近嘅蛋
      let best = null;
      let bd = Infinity;
      for (const e of forest.eggs) {
        const d = e.g.position.distanceTo(P.pos);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) target = best.g.position.clone().add(new THREE.Vector3(0, 3.2, 0));
      else ctx.spawnEggFor(0);
    }
  } else if (s === 3) {
    target = new THREE.Vector3(PLOT_AT.x, 4, PLOT_AT.z);
    if (!P.carry) state.tutorialStep = 2;
    else if (P.grounded && P.pos.y < 2) state.tutorialStep++;
  } else if (s === 4) {
    target = new THREE.Vector3(PLOT_AT.x, 4, PLOT_AT.z);
    if (state.slots.some((x) => x)) {
      state.tutorialStep++;
      T.doneT = 0;
    } else if (!P.carry) state.tutorialStep = 1;
  } else if (s === 5) {
    T.doneT += dt;
    if (T.doneT > 12) {
      state.tutorialDone = true;
      ctx.onDone?.();
    }
  }
  if (state.tutorialStep !== s) ctx.onStep?.(state.tutorialStep);
  setTip(Math.min(s + 1, STEPS.length), STEPS.length, STEPS[Math.min(s, STEPS.length - 1)]());
  T.arrow.visible = !!target;
  if (target) {
    T.arrow.position.copy(target);
    T.arrow.position.y += Math.abs(Math.sin(t * 3)) * 0.8;
    T.arrow.rotation.y = t * 2;
  }
}
