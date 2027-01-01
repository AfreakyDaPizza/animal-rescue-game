// 🪙 Dragon Midas 守護 Boss：Aurelion the Midas Dragon（原創）—— 四腳金龍，金鱗（寶石點 + 金線紋）、奶白肚、
// 紅寶石水晶背脊、金皇冠角 + 頭頂細皇冠、酒紅翼膜（金翼脈）、尾尖係一粒大紅寶石；
// 佢行過／飛過會跌金幣（Points），吼 = 噴一大團金光
// const d = buildMidasDragon(); scene.add(d.g); 每格 d.animate(t, mode, dt)
import * as THREE from 'three';
import { buildDragonRig } from './dragonBossRig.js';

export function buildMidasDragon() {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc400, metalness: 0.8, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.4 });
  const ruby = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 1.2, roughness: 0.15, flatShading: true });
  const R = buildDragonRig({
    legs: 4,
    size: 1.0,
    scale: { base: '#e0a800', dark: '#b8860b', spot: '#ffe27a', glow: 'jewels', glowColor: '#ff5252', metal: 0.65 },
    belly: 0xfff1c9,
    horn: 0xffd54f,
    membrane: '#8e1b2b',
    membraneVein: '#ffd54f',
    membraneGlow: 0x4a0010,
    eye: 0xff1744,
    mouthGlow: 0xff8f00,
    spikes: 'crystal',
    crystal: 0xff1744,
    horns: 'crown',
    crown(head) {
      // 頭頂細皇冠
      const c = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.22, 10), gold);
      c.add(band);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), gold);
        sp.position.set(Math.cos(a) * 0.42, 0.24, Math.sin(a) * 0.42);
        c.add(sp);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), ruby);
      gem.position.set(0, 0.02, 0.45);
      c.add(gem);
      c.position.set(0, 0.68, 0.1);
      head.add(c);
    },
    tailTip(par) {
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), ruby);
      tip.scale.set(0.9, 1.3, 0.9);
      tip.position.set(0, 0, -1);
      tip.castShadow = true;
      par.add(tip);
    },
  });
  const { g } = R;
  // 🪙 金幣（細金色方片 Points）
  const N = 200;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N).fill(-1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd740, size: 0.32, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false;
  g.add(pts);
  let head = 0;
  const spawn = (x, y, z, vx, vy, vz) => {
    const i = head++ % N;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    life[i] = 1;
  };
  let next = 0;
  let burst = false;
  const mouth = new THREE.Vector3();
  function animate(t, mode = 'idle', dt = 1 / 60) {
    R.animate(t, mode, dt);
    const P = R.P;
    mouth.copy(R.mouth(g));
    next -= dt;
    while (next < 0) {
      const busy = P.dive > 0.3 || P.fly > 0.5;
      next += busy ? 0.015 : 0.12;
      if (busy) spawn((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, -3);
      else spawn((Math.random() - 0.5) * 2.4, 2.2 + Math.random(), (Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 0.5, 0.5, (Math.random() - 0.5) * 0.5);
    }
    if (P.roar > 0.5 && !burst) {
      burst = true;
      for (let k = 0; k < 110; k++) {
        const a = (Math.random() - 0.5) * 1.5;
        spawn(mouth.x, mouth.y, mouth.z, Math.sin(a) * (3 + Math.random() * 5), 1 + Math.random() * 5, Math.cos(a) * (5 + Math.random() * 6));
      }
    }
    if (P.roar < 0.1) burst = false;
    for (let i = 0; i < N; i++) {
      if (life[i] < 0) {
        pos[i * 3 + 1] = -999;
        continue;
      }
      life[i] -= dt * 0.55;
      vel[i * 3 + 1] -= 9 * dt; // 金幣會跌
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true;
    pts.material.size = 0.32 + P.roar * 0.15;
  }
  animate(0, 'idle', 0);
  return { g, animate, head: R.head, wings: R.wings, legs: R.legs, tail: R.tail };
}
