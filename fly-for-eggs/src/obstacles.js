// ☄️ 天上跌落嚟嘅障礙物（小朋友原稿：「further you go up … falling obstacles will come」）
// 高過 OBSTACLE_FROM_Y 先有，越高越密；每區自己一款：🏜️ 沙石、🍄 發光菇、🌊 海膽、🏔️ 冰柱、🌋 火流星、☢️ 毒桶
// 先喺你頭頂出現 + 紅色警告光柱 OBSTACLE_WARN_SECONDS 秒，之後先跌；打中 = 彈開、暈一陣、少 1 次跳（唔會跌咗隻蛋）
import * as THREE from 'three';
import { OBSTACLE_FROM_Y, OBSTACLE_BASE_RATE, OBSTACLE_RATE_PER_KM, OBSTACLE_MAX, OBSTACLE_WARN_SECONDS, OBSTACLE_FALL_SPEED, OBSTACLE_HIT_RADIUS } from './data/balance.js';
import { rand } from './kit.js';

const KINDS = {
  dunes: () => new THREE.Mesh(new THREE.DodecahedronGeometry(1.2), new THREE.MeshStandardMaterial({ color: 0xc9925a, flatShading: true })),
  hollow: () => {
    const g = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd500f9, emissive: 0xd500f9, emissiveIntensity: 0.9 }));
    cap.rotation.x = Math.PI; // 倒轉跌落嚟
    g.add(cap);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0xe8dcc8 }));
    st.position.y = 0.6;
    g.add(st);
    return g;
  },
  abyss: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0x4a148c, flatShading: true })));
    const spike = new THREE.ConeGeometry(0.12, 1.1, 4);
    const sm = new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x00bcd4, emissiveIntensity: 0.8 });
    for (let k = 0; k < 10; k++) {
      const s = new THREE.Mesh(spike, sm);
      const d = new THREE.Vector3(Math.sin(k * 2.4) * Math.cos(k), Math.cos(k * 1.3), Math.sin(k)).normalize();
      s.position.copy(d).multiplyScalar(1.0);
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      g.add(s);
    }
    return g;
  },
  frosty: () => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 6), new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x4fc3f7, emissiveIntensity: 0.5, roughness: 0.15 }));
    m.rotation.x = Math.PI; // 尖嘅一頭向下
    return m;
  },
  molten: () => new THREE.Mesh(new THREE.DodecahedronGeometry(1.3), new THREE.MeshStandardMaterial({ color: 0x3e1a10, emissive: 0xff4500, emissiveIntensity: 1.3, flatShading: true })),
  toxic: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 10), new THREE.MeshStandardMaterial({ color: 0x8d4a24, roughness: 0.9 })));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 10), new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x64dd17, emissiveIntensity: 1.4 }));
    top.position.y = 0.81;
    g.add(top);
    return g;
  },
  // 🐉 Dragon Peaks：有雪帽嘅尖石 + 一塊發光龍鱗
  peaks: () => {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x5b6270, flatShading: true }));
    rock.rotation.x = Math.PI; // 尖嘅一頭向下
    g.add(rock);
    const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0xf6f8ff, flatShading: true }));
    snow.position.y = 1.35;
    g.add(snow);
    const scale = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 6), new THREE.MeshStandardMaterial({ color: 0x40c4ff, emissive: 0x0277bd, emissiveIntensity: 1.2 }));
    scale.position.set(0.5, 0.4, 0.3);
    scale.rotation.z = 1.2;
    g.add(scale);
    return g;
  },
  // 🪙 Dragon Midas：大金幣（打側跌）
  midas: () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.25, 20), new THREE.MeshStandardMaterial({ color: 0xffc107, metalness: 0.8, roughness: 0.25, emissive: 0x6d4c00, emissiveIntensity: 0.6 }));
    c.rotation.x = Math.PI / 2;
    g.add(c);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0xffe57f, metalness: 0.6, roughness: 0.3, emissive: 0x8d6e00, emissiveIntensity: 0.5 }));
    f.rotation.x = Math.PI / 2;
    g.add(f);
    return g;
  },
};

export function createObstacles(scene) {
  const beamGeo = new THREE.CylinderGeometry(0.9, 0.9, 1, 10, 1, true);
  beamGeo.translate(0, -0.5, 0); // 由頂向下伸
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  return { scene, list: [], pool: {}, beamGeo, beamMat, trailMat, t: 0 };
}

function take(O, kind) {
  const pool = (O.pool[kind] ??= []);
  const o = pool.pop();
  if (o) return o;
  const g = new THREE.Group();
  const body = (KINDS[kind] || KINDS.dunes)();
  body.traverse((m) => m.isMesh && (m.castShadow = true));
  g.add(body);
  const beam = new THREE.Mesh(O.beamGeo, O.beamMat);
  beam.scale.y = 40;
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.8, 5, 8, 1, true), O.trailMat);
  trail.position.y = 3;
  g.add(trail);
  return { g, body, beam, trail, kind };
}
function drop(O, o) {
  o.g.removeFromParent();
  o.beam.removeFromParent();
  O.pool[o.kind].push(o);
  O.list = O.list.filter((x) => x !== o);
}
export function clearObstacles(O) {
  for (const o of [...O.list]) drop(O, o);
}

// 每格；biomeId = 而家嗰區；回傳 true = 打中玩家
export function updateObstacles(O, dt, P, { active, biomeId }) {
  let hit = null;
  if (active && P.pos.y > OBSTACLE_FROM_Y && biomeId && KINDS[biomeId]) {
    const rate = OBSTACLE_BASE_RATE + ((P.pos.y - OBSTACLE_FROM_Y) / 1000) * OBSTACLE_RATE_PER_KM;
    if (O.list.length < OBSTACLE_MAX && Math.random() < rate * dt) {
      const o = take(O, biomeId);
      // 跌落你將會去嘅位（睇你而家點郁）+ 少少亂
      o.x = P.pos.x + P.vel.x * 1.4 + rand(-5, 5);
      o.z = P.pos.z + P.vel.z * 1.4 + rand(-5, 5);
      o.y = P.pos.y + rand(28, 38);
      o.t = 0;
      o.spin = new THREE.Vector3(rand(-2, 2), rand(-2, 2), rand(-2, 2));
      o.g.position.set(o.x, o.y, o.z);
      o.beam.position.set(o.x, o.y, o.z);
      o.trail.visible = false;
      O.scene.add(o.g, o.beam);
      O.list.push(o);
    }
  }
  for (const o of [...O.list]) {
    o.t += dt;
    if (o.t < OBSTACLE_WARN_SECONDS) {
      o.beam.visible = true;
      o.beam.material.opacity = 0.2 + 0.25 * Math.abs(Math.sin(o.t * 12)); // 閃
    } else {
      o.beam.visible = false;
      o.trail.visible = true;
      o.y -= OBSTACLE_FALL_SPEED * dt;
      o.g.position.y = o.y;
      o.body.rotation.x += o.spin.x * dt;
      o.body.rotation.z += o.spin.z * dt;
      const dx = P.pos.x - o.x;
      const dy = P.pos.y + 1 - o.y;
      const dz = P.pos.z - o.z;
      if (!hit && dx * dx + dy * dy + dz * dz < OBSTACLE_HIT_RADIUS * OBSTACLE_HIT_RADIUS * 2.2) {
        hit = { x: dx, z: dz };
        drop(O, o);
        continue;
      }
      if (o.y < P.pos.y - 60 || o.y < 0) drop(O, o);
    }
  }
  return hit;
}
