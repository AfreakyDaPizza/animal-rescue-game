// 障礙物：喺生態區打橫郁嚟郁去，撞到就要答問題
// 每個生態區有唔同嘅污染／危險

import * as THREE from 'three';
import { biomeRect, groundAt } from './world.js';
import { isXmasMap, zoneOfMap, zoneZ, BOSS_DEPTH, FROSTSPIRE, MID, CURSE_PILLAR } from './data/xmasBiomes.js'; // 🐉 Issue #41
import { MOUNTAIN, SUMMIT } from './biomes.js';
import { HAZARD_COUNT, HAZARD_SPEED, HAZARD_DASH_SPEED, HAZARD_DASH_SECONDS, HAZARD_SURPRISE_EVERY, HAZARD_TURN_CHANCE, HAZARD_JUMP_CLEAR } from './data/balance.js';

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, ...extra });

function mesh(group, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  group.add(m);
  return m;
}

// 每款障礙物：名、樣、碰撞範圍（半闊 hx、半深 hz）、會唔會郁
const KINDS = {
  log: {
    title: '🪵 A rolling log hit you!', hx: 0.6, hz: 1.4,
    build(g) {
      const log = mesh(g, new THREE.CylinderGeometry(0.55, 0.55, 2.8, 12), mat(0x795548), 0, 0.55, 0);
      log.rotation.x = Math.PI / 2;
      for (const z of [-1.41, 1.41]) mesh(g, new THREE.CircleGeometry(0.5, 12), mat(0xd7a86e), 0, 0.55, z).rotation.y = z > 0 ? 0 : Math.PI;
      return (dt, h) => (log.rotation.y -= (h.dir * h.speed * dt) / 0.55);
    },
  },
  smoke: {
    title: '💨 You breathed polluted smoke!', hx: 1.3, hz: 1.3,
    build(g) {
      const puffs = [];
      for (let i = 0; i < 6; i++) {
        const p = mesh(g, new THREE.SphereGeometry(0.7, 12, 8), mat(0x616161, { transparent: true, opacity: 0.75 }), (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6);
        p.castShadow = false;
        puffs.push({ p, phase: Math.random() * 6 });
      }
      return (dt, h, t) => puffs.forEach(({ p, phase }) => p.scale.setScalar(1 + Math.sin(t * 2 + phase) * 0.2));
    },
  },
  trash: {
    title: '🗑️ Floating trash hit you!', hx: 0.8, hz: 0.8,
    build(g) {
      const bag = mesh(g, new THREE.SphereGeometry(0.55, 12, 8), mat(0x263238), 0, 0.6, 0);
      bag.scale.set(1, 1.2, 1);
      mesh(g, new THREE.ConeGeometry(0.2, 0.35, 8), mat(0x263238), 0, 1.3, 0);
      const bottle = mesh(g, new THREE.CylinderGeometry(0.12, 0.12, 0.6, 8), mat(0x81d4fa, { transparent: true, opacity: 0.8 }), 0.6, 0.4, 0.3);
      bottle.rotation.z = 1.2;
      mesh(g, new THREE.TorusGeometry(0.25, 0.05, 6, 16), mat(0xffffff), -0.5, 0.3, -0.4).rotation.x = 1.4;
      return (dt, h, t) => (bag.rotation.y = t);
    },
  },
  oil: {
    title: '🛢️ You slipped in an oil spill!', hx: 1.4, hz: 1.4,
    build(g) {
      const blob = mesh(g, new THREE.CylinderGeometry(1.5, 1.5, 0.12, 24), mat(0x0d0d12, { roughness: 0.05, metalness: 0.8 }), 0, 0.42, 0);
      for (let i = 0; i < 4; i++) mesh(g, new THREE.SphereGeometry(0.35, 10, 8), mat(0x0d0d12, { roughness: 0.05, metalness: 0.8 }), Math.cos(i * 1.6) * 0.8, 0.5, Math.sin(i * 1.6) * 0.8).scale.y = 0.4;
      return (dt, h, t) => blob.scale.set(1 + Math.sin(t * 1.5) * 0.08, 1, 1 + Math.cos(t * 1.3) * 0.08);
    },
  },
  net: {
    title: "🕸️ A poacher's net caught you!", hx: 0.5, hz: 1.6,
    build(g) {
      for (const z of [-1.6, 1.6]) mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), mat(0x5d4037), 0, 1.3, z);
      const net = mesh(g, new THREE.PlaneGeometry(3.2, 2.4, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffcc80, wireframe: true }), 0, 1.3, 0);
      net.rotation.y = Math.PI / 2;
      return (dt, h, t) => (net.rotation.z = Math.sin(t * 3) * 0.08);
    },
  },
  trap: {
    title: '⚠️ You stepped on a trap!', hx: 0.8, hz: 0.8, still: true,
    build(g) {
      mesh(g, new THREE.TorusGeometry(0.6, 0.08, 8, 20), mat(0x9e9e9e, { metalness: 0.8 }), 0, 0.1, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        mesh(g, new THREE.ConeGeometry(0.06, 0.3, 4), mat(0xbdbdbd, { metalness: 0.8 }), Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55);
      }
      const light = mesh(g, new THREE.SphereGeometry(0.1, 8, 6), mat(0xff1744, { emissive: 0xff1744 }), 0, 0.2, 0);
      return (dt, h, t) => (light.visible = Math.sin(t * 8) > 0);
    },
  },
  barrel: {
    title: '🛢️ A rolling oil barrel hit you!', hx: 0.6, hz: 0.8,
    build(g) {
      const barrel = new THREE.Group();
      g.add(barrel);
      barrel.position.y = 0.5;
      mesh(barrel, new THREE.CylinderGeometry(0.5, 0.5, 1.4, 16), mat(0x212121, { metalness: 0.5 }), 0, 0, 0);
      mesh(barrel, new THREE.CylinderGeometry(0.52, 0.52, 0.2, 16), mat(0xffd600), 0, 0, 0);
      barrel.rotation.x = Math.PI / 2;
      return (dt, h) => (barrel.rotation.y -= (h.dir * h.speed * dt) / 0.5);
    },
  },
  truck: {
    title: "🚚 A smuggler's truck hit you!", hx: 2.2, hz: 1.1,
    build(g) {
      mesh(g, new THREE.BoxGeometry(3, 1.8, 2), mat(0x37474f), -0.5, 1.4, 0);
      const cab = mesh(g, new THREE.BoxGeometry(1.2, 1.4, 1.9), mat(0xb71c1c), 1.6, 1.2, 0);
      mesh(g, new THREE.BoxGeometry(0.05, 0.6, 1.6), mat(0x90caf9, { metalness: 0.5 }), 2.2, 1.5, 0);
      for (const x of [-1.4, 1.5]) for (const z of [-1, 1]) {
        mesh(g, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), mat(0x111111), x, 0.4, z).rotation.x = Math.PI / 2;
      }
      mesh(g, new THREE.SphereGeometry(0.15, 8, 6), mat(0xffff8d, { emissive: 0xffff00 }), 2.2, 0.9, 0.6);
      mesh(g, new THREE.SphereGeometry(0.15, 8, 6), mat(0xffff8d, { emissive: 0xffff00 }), 2.2, 0.9, -0.6);
      return (dt, h) => (g.rotation.y = h.dir > 0 ? 0 : Math.PI); // 車頭向住行緊嘅方向
    },
  },
  cage: {
    title: '🔒 A sliding cage trapped you!', hx: 0.9, hz: 0.9,
    build(g) {
      const bar = mat(0x9e9e9e, { metalness: 0.8, roughness: 0.3 });
      for (let i = 0; i < 6; i++) for (const side of [-0.8, 0.8]) {
        mesh(g, new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), bar, -0.8 + i * 0.32, 0.9, side);
        mesh(g, new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), bar, side, 0.9, -0.8 + i * 0.32);
      }
      mesh(g, new THREE.BoxGeometry(1.8, 0.1, 1.8), bar, 0, 1.85, 0);
      mesh(g, new THREE.BoxGeometry(1.8, 0.1, 1.8), bar, 0, 0.05, 0);
      return null;
    },
  },
};

// Biome 6 採礦山：滾石、礦車、塵埃
Object.assign(KINDS, {
  boulder: {
    title: '🪨 A rolling boulder hit you!', hx: 0.8, hz: 0.8,
    build(g) {
      const rock = mesh(g, new THREE.DodecahedronGeometry(0.8, 0), mat(0x6d6359, { flatShading: true }), 0, 0.8, 0);
      return (dt, h) => {
        if (h.axis === 'z') rock.rotation.x += (h.dir * h.speed * dt) / 0.8; // 碌落山
        else rock.rotation.z -= (h.dir * h.speed * dt) / 0.8;
      };
    },
  },
  minecart: {
    title: '🛤️ A runaway mine cart hit you!', hx: 1.0, hz: 0.8,
    build(g) {
      mesh(g, new THREE.BoxGeometry(1.8, 0.9, 1.3), mat(0x795548), 0, 0.8, 0);
      mesh(g, new THREE.BoxGeometry(1.6, 0.3, 1.1), mat(0x424242), 0, 1.3, 0); // 一車礦石
      for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) {
        mesh(g, new THREE.CylinderGeometry(0.25, 0.25, 0.15, 10), mat(0x212121), x, 0.25, z).rotation.x = Math.PI / 2;
      }
      return null;
    },
  },
  dust: {
    title: '🌫️ You got lost in a mining dust cloud!', hx: 1.4, hz: 1.4,
    build(g) {
      const puffs = [];
      for (let i = 0; i < 6; i++) {
        const p = mesh(g, new THREE.BoxGeometry(1, 1, 1), mat(0xbcaaa4, { transparent: true, opacity: 0.7 }), (Math.random() - 0.5) * 1.8, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.8);
        p.castShadow = false;
        puffs.push(p);
      }
      return (dt, h, t) => puffs.forEach((p, i) => p.rotation.set(t + i, t * 0.7, 0));
    },
  },
});

// Biome 7 Enchanted Kingdom（小朋友：障礙物係火同 essence）
Object.assign(KINDS, {
  fire: {
    title: '🔥 A magic fire burned you!', hx: 1.0, hz: 1.0,
    build(g) {
      const flames = [0xff6d00, 0xffab00, 0xffee58].map((c, i) => {
        const f = mesh(g, new THREE.ConeGeometry(0.75 - i * 0.2, 2.2 - i * 0.5, 8), mat(c, { emissive: c, emissiveIntensity: 2.4 - i * 0.4, transparent: true, opacity: 0.9 }), 0, 1.1 - i * 0.15, 0);
        f.castShadow = false;
        return f;
      });
      mesh(g, new THREE.CylinderGeometry(0.9, 1.0, 0.25, 10), mat(0x4a148c, { emissive: 0x7c4dff, emissiveIntensity: 1.2 }), 0, 0.12, 0); // 魔法火盤
      return (dt, h, t) => flames.forEach((f, i) => {
        f.scale.set(1 + Math.sin(t * 9 + i) * 0.12, 1 + Math.sin(t * 7 + i * 2) * 0.25, 1 + Math.cos(t * 8 + i) * 0.12);
        f.rotation.y = t * (i + 1);
      });
    },
  },
  essence: {
    title: '✨ Magic essence zapped you!', hx: 0.9, hz: 0.9,
    build(g) {
      const orb = mesh(g, new THREE.SphereGeometry(0.6, 16, 12), mat(0xe1bee7, { emissive: 0xd500f9, emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }), 0, 1.3, 0);
      orb.castShadow = false;
      const wisps = [0, 1, 2, 3].map((i) => {
        const w = mesh(g, new THREE.OctahedronGeometry(0.18), mat(0x80d8ff, { emissive: 0x00e5ff, emissiveIntensity: 2 }), 0, 1.3, 0);
        w.castShadow = false;
        return w;
      });
      return (dt, h, t) => {
        orb.position.y = 1.3 + Math.sin(t * 3) * 0.25;
        orb.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
        wisps.forEach((w, i) => {
          const a = t * 3 + (i / 4) * Math.PI * 2;
          w.position.set(Math.cos(a) * 0.95, orb.position.y + Math.sin(a * 2) * 0.3, Math.sin(a) * 0.95);
          w.rotation.y = t * 4;
        });
      };
    },
  },
});

// ❄️ Biome 8 Winter Tundra（Issue #25）：由天跌落嚟嘅大冰柱、地下彈出嚟嘅冰刺、碌緊嘅大雪球、一團暴風雪
// h.armed = false：嗰刻撞唔到（例如冰柱仲喺半空、冰刺縮咗落地）→ hazardHit 唔計
const icicleMat = () => mat(0xbfe9ff, { emissive: 0x29b6f6, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.92, flatShading: true });
Object.assign(KINDS, {
  icicle: {
    title: '🧊 A falling icicle hit you!', hx: 0.9, hz: 0.9, still: true,
    build(g) {
      // 地上影（越跌越大越深）+ 一支大冰柱（尖向下）+ 跌落地嘅冰碎
      const shadow = mesh(g, new THREE.CircleGeometry(1.1, 20), new THREE.MeshBasicMaterial({ color: 0x0d2b4d, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.07, 0);
      shadow.rotation.x = -Math.PI / 2;
      shadow.castShadow = false;
      const ice = new THREE.Group();
      g.add(ice);
      const m = icicleMat();
      mesh(ice, new THREE.ConeGeometry(0.55, 2.6, 6), m, 0, 0, 0).rotation.x = Math.PI;
      for (const [x, z, r, l] of [[0.35, 0.1, 0.22, 1.2], [-0.3, -0.15, 0.2, 1.0], [0.05, 0.35, 0.16, 0.8]]) mesh(ice, new THREE.ConeGeometry(r, l, 5), m, x, 0.7 - l / 2 + 0.2, z).rotation.x = Math.PI;
      mesh(ice, new THREE.BoxGeometry(1.2, 0.35, 1.2), mat(0xf7fbff), 0, 1.35, 0); // 頂嗰嚿雪
      const bits = Array.from({ length: 7 }, (_, i) => {
        const b = mesh(g, new THREE.OctahedronGeometry(0.18 + (i % 3) * 0.06, 0), m, 0, 0, 0);
        b.castShadow = false;
        return { b, a: (i / 7) * Math.PI * 2, s: 0.8 + (i % 4) * 0.3 };
      });
      const P = 3.6;
      const phase = Math.random() * P;
      return (dt, h, t) => {
        const k = (t + phase) % P;
        let y = 16;
        h.armed = false;
        if (k < 1.8) y = 16; // 喺上面等（地上個影慢慢變大）
        else if (k < 2.25) y = 16 - ((k - 1.8) / 0.45) ** 2 * 14.7; // 跌！
        else y = 1.3;
        ice.position.y = y;
        ice.visible = k < 3.0;
        if (k >= 2.1 && k < 2.9) h.armed = true;
        shadow.scale.setScalar(0.4 + Math.min(1, k / 2.2) * 0.8);
        shadow.material.opacity = k < 2.9 ? 0.15 + Math.min(1, k / 2.2) * 0.35 : 0.1;
        const burst = k >= 2.25 && k < 3.2 ? (k - 2.25) / 0.95 : -1;
        for (const p of bits) {
          p.b.visible = burst >= 0;
          if (burst >= 0) p.b.position.set(Math.cos(p.a) * burst * 1.6 * p.s, 0.2 + Math.sin(burst * Math.PI) * 0.8 * p.s, Math.sin(p.a) * burst * 1.6 * p.s);
        }
        h.warn.material.color.setHex(k > 1.2 && k < 2.9 ? 0xffea00 : 0xff1744);
      };
    },
  },
  spikes: {
    title: '❄️ Ice spikes shot up under you!', hx: 1.5, hz: 0.9, still: true,
    build(g) {
      const m = icicleMat();
      mesh(g, new THREE.BoxGeometry(3.2, 0.12, 2), mat(0x9fd8ff, { roughness: 0.15, metalness: 0.2 }), 0, 0.06, 0); // 冰面（有裂紋嘅一塊）
      const grp = new THREE.Group();
      g.add(grp);
      for (let i = 0; i < 9; i++) mesh(grp, new THREE.ConeGeometry(0.2 + (i % 3) * 0.05, 1.1 + (i % 2) * 0.5, 5), m, -1.2 + (i % 5) * 0.6, 0.55, i < 5 ? -0.45 : 0.45);
      const P = 3.0;
      const phase = Math.random() * P;
      return (dt, h, t) => {
        const k = (t + phase) % P;
        // 縮埋 1.6 秒（震下震下提你）→ 彈出 1.1 秒 → 縮返
        const up = k < 1.6 ? 0 : k < 1.75 ? (k - 1.6) / 0.15 : k < 2.7 ? 1 : Math.max(0, 1 - (k - 2.7) / 0.3);
        grp.position.y = -1.6 + up * 1.6 + (k > 1.1 && k < 1.6 ? Math.sin(t * 60) * 0.05 : 0);
        grp.visible = up > 0.02 || k > 1.1;
        h.armed = up > 0.5;
        h.warn.material.color.setHex(k > 1.1 && k < 2.7 ? 0xffea00 : 0xff1744);
      };
    },
  },
  snowball: {
    title: '☃️ A giant rolling snowball hit you!', hx: 1.0, hz: 1.0,
    build(g) {
      const ball = mesh(g, new THREE.IcosahedronGeometry(1.0, 1), mat(0xf7fbff, { flatShading: true, roughness: 0.9 }), 0, 1.0, 0);
      for (let i = 0; i < 5; i++) mesh(ball, new THREE.BoxGeometry(0.25, 0.25, 0.25), mat(0xbfd9f2), Math.cos(i * 1.3) * 0.85, Math.sin(i * 2.1) * 0.5, Math.sin(i * 1.3) * 0.6);
      return (dt, h) => (ball.rotation.z -= (h.dir * h.speed * dt) / 1.0);
    },
  },
  blizzard: {
    title: '🌨️ You got stuck in a blizzard!', hx: 1.4, hz: 1.4,
    build(g) {
      const flakes = [];
      for (let i = 0; i < 14; i++) {
        const f = mesh(g, new THREE.OctahedronGeometry(0.16 + Math.random() * 0.12), mat(0xe1f5fe, { emissive: 0x4fc3f7, emissiveIntensity: 0.8 }), 0, 0, 0);
        f.castShadow = false;
        flakes.push({ f, a: Math.random() * 6, r: 0.4 + Math.random() * 1.1, y: 0.3 + Math.random() * 2.2, s: 2 + Math.random() * 3 });
      }
      const cloud = mesh(g, new THREE.SphereGeometry(1.2, 12, 8), mat(0xdbe9f6, { transparent: true, opacity: 0.45 }), 0, 1.3, 0);
      cloud.castShadow = false;
      cloud.scale.set(1, 1.3, 1);
      return (dt, h, t) => {
        cloud.rotation.y = t * 2;
        for (const p of flakes) p.f.position.set(Math.cos(p.a + t * p.s) * p.r, p.y + Math.sin(t * 3 + p.a) * 0.2, Math.sin(p.a + t * p.s) * p.r);
      };
    },
  },
});

// ⚔️🌠 Issue #38：Godfall —— 由天射落嚟嘅聖光、地上爆光嘅金色符文陷阱、碌緊嘅金光環
// Starfall —— 由天跌落嚟嘅星（同冰柱一樣先見個影）、地底彈出嚟嘅水晶刺、碌緊嘅彗星石
function strike(g, h, t, phase, { ice, shadow, bits }, P = 3.6) {
  const k = (t + phase) % P;
  let y = 16;
  h.armed = false;
  if (k < 1.8) y = 16;
  else if (k < 2.25) y = 16 - ((k - 1.8) / 0.45) ** 2 * 14.7;
  else y = 1.3;
  ice.position.y = y;
  ice.visible = k < 3.0;
  if (k >= 2.1 && k < 2.9) h.armed = true;
  shadow.scale.setScalar(0.4 + Math.min(1, k / 2.2) * 0.8);
  shadow.material.opacity = k < 2.9 ? 0.15 + Math.min(1, k / 2.2) * 0.35 : 0.1;
  const burst = k >= 2.25 && k < 3.2 ? (k - 2.25) / 0.95 : -1;
  for (const p of bits) {
    p.b.visible = burst >= 0;
    if (burst >= 0) p.b.position.set(Math.cos(p.a) * burst * 1.6 * p.s, 0.2 + Math.sin(burst * Math.PI) * 0.8 * p.s, Math.sin(p.a) * burst * 1.6 * p.s);
  }
  h.warn.material.color.setHex(k > 1.2 && k < 2.9 ? 0xffea00 : 0xff1744);
}
function strikeParts(g, head, shadowColor, bitMat) {
  const shadow = mesh(g, new THREE.CircleGeometry(1.1, 20), new THREE.MeshBasicMaterial({ color: shadowColor, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.07, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;
  const ice = new THREE.Group();
  g.add(ice);
  head(ice);
  const bits = Array.from({ length: 7 }, (_, i) => {
    const b = mesh(g, new THREE.OctahedronGeometry(0.18 + (i % 3) * 0.06, 0), bitMat, 0, 0, 0);
    b.castShadow = false;
    return { b, a: (i / 7) * Math.PI * 2, s: 0.8 + (i % 4) * 0.3 };
  });
  return { ice, shadow, bits };
}
function popSpikes(g, h, t, phase, grp, P = 3.0) {
  const k = (t + phase) % P;
  const up = k < 1.6 ? 0 : k < 1.75 ? (k - 1.6) / 0.15 : k < 2.7 ? 1 : Math.max(0, 1 - (k - 2.7) / 0.3);
  grp.position.y = -1.6 + up * 1.6 + (k > 1.1 && k < 1.6 ? Math.sin(t * 60) * 0.05 : 0);
  grp.visible = up > 0.02 || k > 1.1;
  h.armed = up > 0.5;
  h.warn.material.color.setHex(k > 1.1 && k < 2.7 ? 0xffea00 : 0xff1744);
  return k;
}
const holyMat = () => mat(0xfff4c8, { emissive: 0xffd166, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 });
const starMat = () => mat(0xe6f7ff, { emissive: 0x7fe9ff, emissiveIntensity: 1.8, flatShading: true });
Object.assign(KINDS, {
  holyBeam: {
    title: '☀️ A beam of holy light zapped you!', hx: 0.9, hz: 0.9, still: true,
    build(g) {
      const m = holyMat();
      const parts = strikeParts(g, (ice) => {
        mesh(ice, new THREE.CylinderGeometry(0.7, 0.9, 3.2, 12, 1, true), m, 0, 0.3, 0).castShadow = false;
        mesh(ice, new THREE.OctahedronGeometry(0.55, 0), mat(0xffffff, { emissive: 0xfff2b0, emissiveIntensity: 2.5 }), 0, -1.3, 0);
      }, 0x7a5a00, m);
      const phase = Math.random() * 3.6;
      return (dt, h, t) => strike(g, h, t, phase, parts);
    },
  },
  runeTrap: {
    title: '✨ A golden rune trap flashed under you!', hx: 1.5, hz: 1.5, still: true,
    build(g) {
      const ring = mesh(g, new THREE.RingGeometry(1.1, 1.5, 6), mat(0xffd166, { emissive: 0xffc107, emissiveIntensity: 1.4, side: THREE.DoubleSide }), 0, 0.08, 0);
      ring.rotation.x = -Math.PI / 2;
      ring.castShadow = false;
      const grp = new THREE.Group();
      g.add(grp);
      const m = holyMat();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        mesh(grp, new THREE.ConeGeometry(0.18, 1.4, 4), m, Math.cos(a) * 0.9, 0.7, Math.sin(a) * 0.9);
      }
      mesh(grp, new THREE.ConeGeometry(0.3, 2, 4), m, 0, 1, 0);
      const phase = Math.random() * 3;
      return (dt, h, t) => {
        popSpikes(g, h, t, phase, grp);
        ring.rotation.z = t * 1.5;
      };
    },
  },
  haloWheel: {
    title: '😇 A rolling golden halo hit you!', hx: 0.5, hz: 1.4,
    build(g) {
      const w = mesh(g, new THREE.TorusGeometry(1.1, 0.22, 8, 28), mat(0xffcf4d, { emissive: 0xffb300, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 }), 0, 1.15, 0);
      w.rotation.y = Math.PI / 2;
      return (dt, h) => (w.rotation.x -= (h.dir * h.speed * dt) / 1.1);
    },
  },
  // ---- 🐉 Issue #41：聖誕 4 區（原創）----
  windupCar: {
    title: '🚗 A wind-up toy car zoomed into you!', hx: 1.3, hz: 0.8,
    build(g) {
      const body = new THREE.Group();
      g.add(body);
      mesh(body, new THREE.BoxGeometry(2.2, 0.7, 1.3), mat(0xe53935, { roughness: 0.4, metalness: 0.3 }), 0, 0.65, 0);
      mesh(body, new THREE.BoxGeometry(1.1, 0.55, 1.1), mat(0x1e88e5, { roughness: 0.4 }), -0.15, 1.25, 0);
      const wheels = [];
      for (const [x, z] of [[-0.7, -0.68], [0.7, -0.68], [-0.7, 0.68], [0.7, 0.68]]) {
        const w = mesh(body, new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12), mat(0x212121), x, 0.34, z);
        w.rotation.x = Math.PI / 2;
        wheels.push(w);
      }
      const key = new THREE.Group();
      key.position.set(0.2, 1.6, 0);
      body.add(key);
      mesh(key, new THREE.BoxGeometry(0.12, 0.5, 0.12), mat(0xffc93c, { metalness: 0.8, roughness: 0.3 }), 0, 0.2, 0);
      mesh(key, new THREE.TorusGeometry(0.22, 0.07, 6, 14), mat(0xffc93c, { metalness: 0.8, roughness: 0.3 }), 0, 0.6, 0);
      return (dt, h, t) => {
        body.rotation.y = h.dir > 0 ? 0 : Math.PI;
        wheels.forEach((w) => (w.rotation.y -= h.speed * dt * 3));
        key.rotation.y += dt * 6;
        body.position.y = Math.abs(Math.sin(t * 14)) * 0.06;
      };
    },
  },
  toyDrum: {
    title: '🥁 A giant rolling toy drum bumped you!', hx: 1.1, hz: 1.2,
    build(g) {
      const d = new THREE.Group();
      d.position.y = 1.1;
      g.add(d);
      const c = mesh(d, new THREE.CylinderGeometry(1.1, 1.1, 2.2, 20), mat(0xfafafa, { roughness: 0.6 }), 0, 0, 0);
      c.rotation.x = Math.PI / 2;
      for (const z of [-1.05, 1.05]) {
        const r = mesh(d, new THREE.TorusGeometry(1.1, 0.1, 6, 24), mat(0xd32f2f, { roughness: 0.5 }), 0, 0, z);
        r.castShadow = false;
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        mesh(d, new THREE.BoxGeometry(0.07, 0.07, 2.1), mat(0xffc93c, { metalness: 0.7 }), Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0).rotation.z = a;
      }
      return (dt, h) => (d.rotation.z -= (h.dir * h.speed * dt) / 1.1);
    },
  },
  gumball: {
    title: '🍬 A giant rolling gumball squished you!', hx: 1.0, hz: 1.0,
    build(g) {
      const cols = [0xff4081, 0x40c4ff, 0xffeb3b, 0x69f0ae, 0xb388ff];
      const ball = mesh(g, new THREE.SphereGeometry(1.0, 20, 14), mat(cols[Math.floor(Math.random() * cols.length)], { roughness: 0.25 }), 0, 1.0, 0);
      mesh(ball, new THREE.SphereGeometry(0.22, 8, 6), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }), -0.45, 0.5, -0.6);
      return (dt, h) => (ball.rotation.z -= (h.dir * h.speed * dt) / 1.0);
    },
  },
  candyWheel: {
    title: '🍭 A rolling lollipop wheel hit you!', hx: 0.6, hz: 1.4,
    build(g) {
      const w = new THREE.Group();
      w.position.y = 1.4;
      g.add(w);
      const disc = mesh(w, new THREE.CylinderGeometry(1.4, 1.4, 0.45, 28), mat(0xffffff, { map: swirlTexture() }), 0, 0, 0);
      disc.rotation.x = Math.PI / 2;
      disc.rotation.z = Math.PI / 2;
      return (dt, h) => (w.rotation.x += (h.dir * h.speed * dt) / 1.4);
    },
  },
  sledRun: {
    title: '🛷 A runaway sled crashed into you!', hx: 1.4, hz: 0.8,
    build(g) {
      const sled = new THREE.Group();
      g.add(sled);
      mesh(sled, new THREE.BoxGeometry(2.4, 0.2, 1.1), mat(0xa1662f, { roughness: 0.8 }), 0, 0.55, 0);
      for (const z of [-0.45, 0.45]) {
        mesh(sled, new THREE.BoxGeometry(2.6, 0.08, 0.1), mat(0xc62828, { metalness: 0.4 }), 0, 0.12, z);
        for (const x of [-0.8, 0.8]) mesh(sled, new THREE.BoxGeometry(0.08, 0.45, 0.08), mat(0xc62828), x, 0.33, z);
        const tip = mesh(sled, new THREE.TorusGeometry(0.25, 0.05, 6, 10, Math.PI), mat(0xc62828), 1.3, 0.36, z);
        tip.rotation.z = -Math.PI / 2;
      }
      mesh(sled, new THREE.BoxGeometry(0.9, 0.6, 0.9), mat(0x2e7d32), -0.4, 0.95, 0); // 一份禮物
      mesh(sled, new THREE.BoxGeometry(0.95, 0.12, 0.2), mat(0xffd54f), -0.4, 1.0, 0);
      return (dt, h, t) => {
        sled.rotation.y = h.dir > 0 ? 0 : Math.PI;
        sled.position.y = Math.abs(Math.sin(t * 9)) * 0.05;
      };
    },
  },
  iceWave: {
    title: '🌊 A frost wave froze your feet!', hx: 0.7, hz: 1.6,
    build(g) {
      const grp = new THREE.Group();
      g.add(grp);
      const m = mat(0xb3e5fc, { emissive: 0x4fc3f7, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, flatShading: true });
      for (let i = 0; i < 5; i++) {
        const c = mesh(grp, new THREE.ConeGeometry(0.35 + (i % 2) * 0.12, 1.4 + (i % 3) * 0.4, 5), m, 0, 0.7, -1.2 + i * 0.6);
        c.rotation.z = 0.25;
      }
      return (dt, h, t) => {
        grp.rotation.y = h.dir > 0 ? 0 : Math.PI;
        grp.scale.y = 0.85 + Math.sin(t * 6) * 0.15;
      };
    },
  },
  fallingStar: {
    title: '🌠 A falling star crashed on you!', hx: 0.9, hz: 0.9, still: true,
    build(g) {
      const m = starMat();
      const parts = strikeParts(g, (ice) => {
        mesh(ice, new THREE.IcosahedronGeometry(0.7, 0), m, 0, 0, 0);
        const tail = mesh(ice, new THREE.ConeGeometry(0.6, 3.4, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 2, 0);
        tail.castShadow = false;
      }, 0x10164a, m);
      const phase = Math.random() * 3.6;
      return (dt, h, t) => strike(g, h, t, phase, parts);
    },
  },
  crystalSpikes: {
    title: '💎 Star crystals shot up under you!', hx: 1.5, hz: 0.9, still: true,
    build(g) {
      mesh(g, new THREE.BoxGeometry(3.2, 0.12, 2), mat(0x1d2150, { roughness: 0.6 }), 0, 0.06, 0);
      const grp = new THREE.Group();
      g.add(grp);
      const ms = [starMat(), mat(0xd1b3ff, { emissive: 0x7c4dff, emissiveIntensity: 1.6, flatShading: true })];
      for (let i = 0; i < 9; i++) mesh(grp, new THREE.ConeGeometry(0.2 + (i % 3) * 0.05, 1.1 + (i % 2) * 0.5, 6), ms[i % 2], -1.2 + (i % 5) * 0.6, 0.55, i < 5 ? -0.45 : 0.45);
      const phase = Math.random() * 3;
      return (dt, h, t) => popSpikes(g, h, t, phase, grp);
    },
  },
  comet: {
    title: '☄️ A rolling comet rock hit you!', hx: 1.0, hz: 1.0,
    build(g) {
      const ball = mesh(g, new THREE.DodecahedronGeometry(1.0, 0), mat(0x2c3170, { flatShading: true, emissive: 0x3949ab, emissiveIntensity: 0.4 }), 0, 1.0, 0);
      for (let i = 0; i < 5; i++) mesh(ball, new THREE.BoxGeometry(0.6, 0.06, 0.06), mat(0x9fe6ff, { emissive: 0x7fe9ff, emissiveIntensity: 2 }), Math.cos(i * 1.3) * 0.8, Math.sin(i * 2.1) * 0.5, Math.sin(i * 1.3) * 0.6).rotation.z = i;
      return (dt, h) => (ball.rotation.z -= (h.dir * h.speed * dt) / 1.0);
    },
  },
});

const BIOME_KINDS = [
  ['log', 'smoke'],
  ['trash', 'oil'],
  ['net', 'trap'],
  ['barrel', 'oil', 'smoke'],
  ['truck', 'cage'],
  ['boulder', 'minecart', 'dust'],
  ['fire', 'essence'],
  ['icicle', 'snowball', 'spikes', 'blizzard'], // ❄️ Biome 8
  ['holyBeam', 'haloWheel', 'runeTrap'], // ⚔️ Biome 9 Godfall（Issue #38）
  ['fallingStar', 'comet', 'crystalSpikes'], // 🌠 Biome 10 Starfall（Issue #38）
  ['windupCar', 'toyDrum'], // 🪖 Biome 11 Clockwork Toyworks（Issue #41）
  ['gumball', 'candyWheel'], // 🍭 Biome 12 Gumdrop Grove
  ['sledRun', 'snowball'], // 🏡 Biome 13 Hearthglow Hamlet
  ['iceWave', 'icicle', 'spikes'], // 🏰 Biome 14 Frostspire Citadel
];

// 每個障礙物點樣郁：axis 'x'（打橫來回）或者 'z'（打直）；oneWay = 去到尾就由頭再嚟（滾石碌落山）
function placement(biome, i, count, rect) {
  const limit = biome === 7 ? 44 : biome >= 8 ? 48 : (rect.maxX - rect.minX) / 2 - 1.5; // ❄️ 雪原：兩邊有雪坡，障礙物喺中間
  const cx = (rect.minX + rect.maxX) / 2; // ⚔️🌠 Godfall／Starfall 唔喺 x = 0
  if (isXmasMap(biome)) { // 🐉 Issue #41 v2：閘口後面 12 米、Boss／龍戰場前面留位；一行行打橫來回（中間 2 × (MID - 2) 米）
    const zn = zoneOfMap(biome);
    const d0 = 12;
    const d1 = biome === FROSTSPIRE ? Math.abs(CURSE_PILLAR.z - zn.gate.z) - 6 : BOSS_DEPTH - 16;
    return { axis: 'x', fixed: zoneZ(zn, d0 + ((d1 - d0) * (i + 0.5)) / count), min: zn.gate.x - (MID - 2), max: zn.gate.x + (MID - 2) };
  }
  if (biome >= 8) { // ⚔️🌠 閘口後面留 12 米、Boss 前面留 20 米
    const span = rect.maxZ - rect.minZ - 34;
    const z = biome === 8 ? rect.maxZ - 12 - (span * (i + 0.5)) / count : rect.minZ + 12 + (span * (i + 0.5)) / count;
    return { axis: 'x', fixed: z, min: cx - limit, max: cx + limit };
  }
  if (biome !== 5) {
    // 平均分佈喺生態區入面（入口同最頂留返位），打橫來回
    const z = rect.maxZ - 8 - ((rect.maxZ - rect.minZ - 14) * (i + 0.5)) / count;
    return { axis: 'x', fixed: z, min: -limit, max: limit };
  }
  // Mining Mountain：滾石由山頂碌落山、礦車喺兩邊條路上落、塵埃喺山前面打橫飄
  const j = Math.floor(i / 3);
  const kind = i % 3;
  // 滾石由山頂前面嘅邊開始碌（山頂本身安全，可以安心救動物）
  const rollStart = SUMMIT.z + SUMMIT.halfZ + 1.5;
  if (kind === 0) return { axis: 'z', fixed: [-6, 0, 6][j % 3], min: rollStart, max: rect.maxZ - 1, oneWay: true, start: rollStart + j * 5 };
  // 礦車喺座山兩邊嘅路軌上面（Issue #14 座山大咗：路軌喺山腳外面 2.2 米，biomes.js coolMountain 起）
  if (kind === 1) return { axis: 'z', fixed: (j % 2 ? 1 : -1) * (MOUNTAIN.maxX + 2.2), min: MOUNTAIN.minZ + 1, max: rect.maxZ - 2 };
  return { axis: 'x', fixed: MOUNTAIN.maxZ + 2.5 + j * 2.5, min: -limit, max: limit };
}

export function createHazards(scene) {
  const hazards = [];
  BIOME_KINDS.forEach((kinds, biome) => {
    const rect = biomeRect(biome);
    const count = HAZARD_COUNT[biome];
    for (let i = 0; i < count; i++) {
      const kindName = kinds[i % kinds.length];
      const kind = KINDS[kindName];
      const g = new THREE.Group();
      const path = placement(biome, i, count, rect);
      const along = path.start ?? path.min + Math.random() * (path.max - path.min);
      if (path.axis === 'x') g.position.set(along, 0, path.fixed);
      else {
        g.position.set(path.fixed, 0, along);
        if (kindName === 'minecart') g.rotation.y = Math.PI / 2; // 車頭向住路
      }
      // 腳下紅色警告圈，遠遠都見到
      const warn = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(kind.hx, kind.hz) + 0.2, Math.max(kind.hx, kind.hz) + 0.45, 32),
        new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
      );
      warn.rotation.x = -Math.PI / 2;
      warn.position.y = 0.06;
      g.add(warn);
      const h = {
        biome, kind, group: g, warn, ...path,
        followGround: biome === 5 || biome === 6 || biome === 7, // 山上面嘅滾石跟住山嘅高度；天空王國、❄️ 雪原喺高處
        dir: path.oneWay ? 1 : Math.random() < 0.5 ? -1 : 1,
        speed: kind.still ? 0 : HAZARD_SPEED[biome] * (0.7 + Math.random() * 0.6),
      };
      h.animate = kind.build(g);
      scene.add(g);
      hazards.push(h);
    }
  });
  return hazards;
}

export function updateHazards(hazards, dt, time) {
  for (const h of hazards) {
    const pos = h.group.position;
    const key = h.axis;
    // 突然衝刺／掉頭（小朋友：障礙物要難啲避）
    const [s0, s1] = HAZARD_SURPRISE_EVERY;
    h.surprise ??= s0 + Math.random() * (s1 - s0);
    h.surprise -= dt;
    h.dash = Math.max(0, (h.dash || 0) - dt);
    if (h.speed > 0 && h.surprise <= 0) {
      h.surprise = s0 + Math.random() * (s1 - s0);
      if (!h.oneWay && Math.random() < HAZARD_TURN_CHANCE) h.dir = -h.dir;
      else h.dash = HAZARD_DASH_SECONDS;
    }
    pos[key] += h.dir * h.speed * (h.dash > 0 ? HAZARD_DASH_SPEED : 1) * dt;
    h.warn.material.color.setHex(h.dash > 0 ? 0xffea00 : 0xff1744); // 衝刺時個圈變黃
    if (pos[key] > h.max || pos[key] < h.min) {
      if (h.oneWay) pos[key] = h.min; // 碌到山腳：由山頂再碌過
      else {
        pos[key] = THREE.MathUtils.clamp(pos[key], h.min, h.max);
        h.dir = -h.dir; // 撞牆就掉頭
      }
    }
    if (h.followGround) pos.y = groundAt(pos.x, pos.z, 999);
    h.warn.material.opacity = 0.35 + Math.sin(time * 5) * 0.25;
    if (h.animate) h.animate(dt, h, time);
  }
}

// 玩家撞到邊個？（冇就 null）
// feetY：玩家腳嘅高度（跳高啲就跳得過；喺山上就要小心滾石）
export function hazardHit(hazards, px, pz, feetY = 0, playerRadius = 0.4) {
  return hazards.find((h) => {
    if (h.armed === false) return false; // ❄️ 冰柱仲喺半空／冰刺縮咗：撞唔到
    const dx = Math.abs(px - h.group.position.x);
    const dz = Math.abs(pz - h.group.position.z);
    const sideways = h.axis === 'z' && h.kind.hx !== h.kind.hz; // 打直行嘅礦車：長闊對調
    const hx = sideways ? h.kind.hz : h.kind.hx;
    const hz = sideways ? h.kind.hx : h.kind.hz;
    return dx < hx + playerRadius && dz < hz + playerRadius && feetY - h.group.position.y < HAZARD_JUMP_CLEAR && feetY - h.group.position.y > -1.0;
  }) || null;
}

// 🍭 Issue #41：棒棒糖螺旋紋（candyWheel 用）
let swirlTex = null;
function swirlTexture() {
  if (swirlTex) return swirlTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const cols = ['#ff4081', '#ffffff', '#40c4ff', '#ffffff', '#ffeb3b', '#ffffff'];
  for (let i = 0; i < 48; i++) {
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.moveTo(64, 64);
    g.arc(64, 64, 64, (i / 48) * Math.PI * 2 + i * 0.05, ((i + 1) / 48) * Math.PI * 2 + (i + 1) * 0.05);
    g.fill();
  }
  swirlTex = new THREE.CanvasTexture(c);
  swirlTex.colorSpace = THREE.SRGBColorSpace;
  return swirlTex;
}
