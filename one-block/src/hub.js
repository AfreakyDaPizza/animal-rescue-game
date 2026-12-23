// 🏠 The Hub: a small spooky-cozy floating island with two portals (green Easy / red Hard),
// a Class Stall, a gem shrine and a little "bestiary" of caged monster statues.
import * as THREE from 'three';
import { B } from './data/blocks.js';
import { buildMonster } from './monsterModels.js';
import { MONSTERS } from './data/monsters.js';

export function textSprite(text, color = '#fff', size = 64, bg = 'rgba(10,8,20,0.75)') {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `700 ${size}px Fredoka, Trebuchet MS, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + size;
  c.width = w; c.height = size * 1.6;
  ctx.font = `700 ${size}px Fredoka, Trebuchet MS, sans-serif`;
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(0, 0, w, c.height, size * 0.4); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
  s.scale.set(w / c.height * 0.8, 0.8, 1);
  return s;
}

export const HUB = {
  spawn: [0.5, 1, 6.5],
  portals: { easy: [-6, 1, -6], hard: [6, 1, -6], wildEasy: [-5, 1, -13], wildHard: [5, 1, -13] }, // 🌍 v12: Wild World portals behind the One Block ones
  stall: [9, 1, 4],
};

export function buildHub(world, scene) {
  const set = (x, y, z, id) => world.set(x, y, z, B(id));
  // island: rounded disc, turf on top, stone below tapering down
  for (let x = -16; x <= 16; x++)
    for (let z = -16; z <= 16; z++) {
      const d = Math.hypot(x, z * 1.08);
      if (d > 15) continue;
      set(x, 0, z, d < 4 ? 'hubPlanks' : 'mossyTurf');
      const depth = Math.floor((15 - d) * 0.6) + 1;
      for (let y = -1; y >= -depth; y--) set(x, y, z, y > -2 ? 'loam' : 'hubStone');
    }
  for (let x = -8; x <= 8; x++) for (let z = -15; z <= -12; z++) if (!world.get(x, 0, z)) { set(x, 0, z, 'hubStone'); set(x, -1, z, 'hubStone'); }
  for (let z = -12; z <= -7; z++) set(0, 0, z, 'hubStone');
  // plaza path
  for (let z = -7; z <= 7; z++) for (let x = -1; x <= 1; x++) set(x, 0, z, 'hubStone');
  for (let x = -7; x <= 7; x++) set(x, 0, -6, 'hubStone');
  // gem shrine in the middle
  set(0, 1, 0, 'hubStone'); set(0, 2, 0, 'hubGem');
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { set(x, 1, z, 'hubStone'); set(x, 2, z, 'torch'); }
  // portals (frames of nightstone, inside glowing portal blocks)
  for (const [kind, [px, , pz]] of Object.entries(HUB.portals)) {
    for (let x = -2; x <= 2; x++) for (let y = 1; y <= 5; y++) {
      const edge = Math.abs(x) === 2 || y === 1 || y === 5;
      set(px + x, y, pz, edge ? (kind.startsWith('wild') ? 'duskLog' : 'nightstone') : kind === 'easy' || kind === 'wildEasy' ? 'portalEasy' : 'portalHard');
    }
    set(px - 3, 1, pz, 'torch'); set(px + 3, 1, pz, 'torch');
  }
  // class stall
  const [sx, , sz] = HUB.stall;
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) set(sx + x, 1, sz + z, x === 0 && z === 0 ? 'workbench' : 'driftPlanks');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { set(sx + x, 2, sz + z, 'pineLog'); set(sx + x, 3, sz + z, 'pineLog'); }
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) set(sx + x, 4, sz + z, 'brick');
  set(sx, 1, sz, 'hubGem');
  // 🤫 a strange little button hidden behind the first monster cage
  set(-13, 1, -6, 'hubButton');
  // little trees + pumpkins
  for (const [x, z] of [[7, 9], [-5, 10], [11, -4], [2, 11]]) {
    for (let y = 1; y <= 4; y++) set(x, y, z, 'pineLog');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 4; y <= 5; y++) if (!(a === 0 && b === 0 && y === 4)) set(x + a, y, z + b, 'gloomleaf');
    set(x, 6, z, 'gloomleaf');
  }
  for (const [x, z] of [[-2, 9], [4, 8], [12, 1]]) set(x, 1, z, 'pumpkin');
  // bestiary cages (glass) with monster statues
  const extras = [];
  const show = ['knocker', 'hollowDweller', 'grinToon', 'paleCrawler'];
  show.forEach((id, i) => {
    const gx = -11, gz = -6 + i * 4;
    for (let y = 1; y <= 4; y++) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) set(gx + a, y, gz + b, 'nightstone');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) set(gx + a, 5, gz + b, 'nightstone');
    for (let y = 1; y <= 4; y++) for (const [a, b] of [[0, -1], [0, 1], [1, 0]]) set(gx + a, y, gz + b, 'glass');
    const m = buildMonster(id);
    const s = Math.min(1, 3.3 / (m.height || 2));
    m.group.scale.setScalar(s);
    m.group.position.set(gx + 0.5, 1, gz + 0.5);
    m.group.rotation.y = Math.PI / 2;
    scene.add(m.group);
    const label = textSprite(MONSTERS[id].name, '#d8c8ff', 40);
    label.position.set(gx + 2.2, 2.6, gz + 0.5);
    label.scale.multiplyScalar(0.8);
    scene.add(label);
    extras.push(m.group, label);
    extras.push({ update: (dt, t) => m.update(dt, { speed: 0, attack: 0, time: t + i, reveal: 1, alert: false }) });
  });
  const signs = [
    [textSprite('EASY', '#7dffad'), HUB.portals.easy, 6.2],
    [textSprite('HARD', '#ff8080'), HUB.portals.hard, 6.2],
    [textSprite('🌍 WILD · EASY', '#7dffad'), HUB.portals.wildEasy, 6.4],
    [textSprite('🌍 WILD · HARD', '#ff8080'), HUB.portals.wildHard, 6.4],
    [textSprite('🧢 CLASSES', '#ffe08a'), HUB.stall, 5.4],
  ];
  for (const [s, p, y] of signs) { s.position.set(p[0] + 0.5, y, p[2] + 0.5); scene.add(s); extras.push(s); }
  const title = textSprite('ONE BLOCK HORROR but GUNS', '#ffffff', 72, 'rgba(60,10,20,0.8)');
  title.position.set(0.5, 9, -9);
  title.scale.multiplyScalar(2.2);
  scene.add(title);
  extras.push(title);
  return {
    extras,
    update(dt, t) { for (const e of extras) if (e.update) e.update(dt, t); },
    dispose() { for (const e of extras) if (e.isObject3D) scene.remove(e); },
  };
}
