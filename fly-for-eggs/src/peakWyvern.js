// 🌩️ Dragon Peaks 守護 Boss：Stormcrag Wyvern（原創）—— 兩腳大翼飛龍，石板藍鱗 + 青色閃電裂紋、冰白肚、水晶背脊、
// 風暴翼膜（電藍翼脈），吼 = 全身閃電 + 一圈風；俯衝 = 身後拖住一條風暴尾
// const d = buildPeakWyvern(); scene.add(d.g); 每格 d.animate(t, mode, dt)（mode 同 toxicDragon 一樣）
import * as THREE from 'three';
import { buildDragonRig } from './dragonBossRig.js';

export function buildPeakWyvern() {
  const R = buildDragonRig({
    legs: 2,
    size: 1.05,
    wingMul: 1.15,
    scale: { base: '#3d5470', dark: '#2a3b52', spot: '#5a7898', glow: 'lightning', glowColor: '#40c4ff', metal: 0.2 },
    belly: 0xdde8f0,
    horn: 0x2b2f38,
    membrane: '#2f4f7a',
    membraneVein: '#8fdcff',
    membraneGlow: 0x1565c0,
    eye: 0x40c4ff,
    mouthGlow: 0x0d47a1,
    spikes: 'crystal',
    crystal: 0x84ffff,
    horns: 'swept',
  });
  const { g } = R;
  // ⚡ 閃電火花 + 🌪️ 風（Points）
  const N = 180;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N).fill(-1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9fe8ff, size: 0.35, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false;
  g.add(pts);
  let head = 0;
  const spawn = (x, y, z, vx, vy, vz) => {
    const i = head++ % N;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    life[i] = 1;
  };
  // 風圈（吼嗰陣擴散）
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 4, 40), new THREE.MeshBasicMaterial({ color: 0xb3ecff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3;
  g.add(ring);
  let ringT = 9;
  let next = 0;
  let burst = false;
  const mouth = new THREE.Vector3();
  function animate(t, mode = 'idle', dt = 1 / 60) {
    R.animate(t, mode, dt);
    const P = R.P;
    R.mouth();
    mouth.copy(R.mouth(g));
    next -= dt;
    while (next < 0) {
      const busy = P.dive > 0.3 || P.fly > 0.5;
      next += busy ? 0.012 : 0.09;
      if (busy) spawn((Math.random() - 0.5) * 6, 3 + Math.random() * 3, -3 - Math.random() * 3, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, -6 - Math.random() * 4);
      else {
        // 背脊水晶間中跳火花
        const a = Math.random() * Math.PI * 2;
        spawn(Math.cos(a) * 0.6, 3.4 + Math.random() * 1.6, Math.sin(a) * 1.2, Math.cos(a) * 0.8, 1.2 + Math.random(), Math.sin(a) * 0.8);
      }
    }
    if (P.roar > 0.5 && !burst) {
      burst = true;
      ringT = 0;
      for (let k = 0; k < 90; k++) {
        const a = Math.random() * Math.PI * 2;
        spawn(mouth.x, mouth.y, mouth.z, Math.cos(a) * (4 + Math.random() * 6), (Math.random() - 0.3) * 5, Math.sin(a) * (4 + Math.random() * 6) + 3);
      }
    }
    if (P.roar < 0.1) burst = false;
    ringT += dt;
    ring.scale.setScalar(1 + ringT * 14);
    ring.material.opacity = Math.max(0, 0.7 - ringT * 0.8);
    for (let i = 0; i < N; i++) {
      if (life[i] < 0) {
        pos[i * 3 + 1] = -999;
        continue;
      }
      life[i] -= dt * 0.9;
      pos[i * 3] += vel[i * 3] * dt + Math.sin(t * 20 + i) * 0.03;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true;
    pts.material.opacity = 0.6 + Math.random() * 0.4; // 閃下閃下
  }
  animate(0, 'idle', 0);
  return { g, animate, head: R.head, wings: R.wings, legs: R.legs, tail: R.tail };
}
