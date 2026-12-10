// 🎬 Gunner 嘅故事短片（Issue #38 第 3a 階段）：第一次同 Gunner 傾偈先播，可以 ⏭ Skip
// 小朋友：「when interacting with him a cutscene starts he said he built this world for people to live but krampus and dr toxin came here
//   to destroy and dug some hidden bunkers so you'll get the signal dectector」
// 鏡頭一個個 shot（擺位 + 慢慢郁）+ 黑邊 + 字幕；Gunner 個投影機彈出 😈 Krampus 同 🧪 Dr Toxin 嘅全息圖，再變 Bunker 地圖。
// Dr Toxin = 邪惡變異科學家（小朋友未講係咪實驗室嗰個 Mutated Scientist Poacher → 而家自己一個原創樣，淨係喺短片出現）。
//
// const cs = createGunnerScene({ scene, view, hudRoot, play, gunner })   // gunner = village.npcs 入面嗰個（有 rig）
//   cs.start(onDone)、cs.update(dt, time, pressed) → 播緊 = true、cs.skip()、cs.active

import * as THREE from 'three';
import { GUNNER, STATION, VILLAGE } from '../shape.js';
import { plainSign } from '../kit.js';
import { buildMonster } from '../../bunker/monsterModels.js';
import { ICE_MONSTERS } from '../../data/iceMonsters.js';
import { addSounds } from '../../sound.js';

addSounds({
  kdhHolo: (t, { tone, arp }) => {
    tone(220, t, 0.6, { type: 'sine', vol: 0.08, slide: 3 });
    arp(t + 0.2, [1318, 1568, 2093], 0.06, { type: 'triangle', vol: 0.06 });
  },
  kdhItem: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1046, 1318, 1568], 0.06, { type: 'triangle', vol: 0.14 });
    tone(130, t, 0.8, { type: 'sine', vol: 0.12, slide: 2 });
  },
  kdhSting: (t, { tone, noise }) => {
    noise(t, 0.8, { vol: 0.2, freq: 300, type: 'lowpass' });
    tone(98, t, 1.0, { type: 'sawtooth', vol: 0.09, slide: 0.7 });
    tone(103, t, 1.0, { type: 'sawtooth', vol: 0.07, slide: 0.7 });
  },
});

const PI = Math.PI;
const smooth = (x) => x * x * (3 - 2 * x);

// 全息物料：掃描線 + 邊位光 + 閃
function holoMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(...color) }, uO: { value: 0 } },
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uO; varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main(){
        float scan = 0.55 + 0.45 * sin(vW.y * 60.0 - uTime * 6.0);
        float rim = pow(1.0 - abs(dot(normalize(vN), vV)), 1.6);
        float flick = 0.85 + 0.15 * sin(uTime * 37.0) * sin(uTime * 11.0);
        float a = (0.22 + 0.6 * rim) * scan * flick * uO;
        gl_FragColor = vec4(uColor * (0.6 + rim), a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}

// 🧪 Dr Toxin（原創：瘦高、長實驗袍、防毒面具 + 兩個大圓眼鏡、背住兩罐毒、左手變異大爪）
function buildDrToxin(mat) {
  const g = new THREE.Group();
  const B = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const Cy = (r, h, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    g.add(m);
    return m;
  };
  for (const s of [-1, 1]) {
    B(0.22, 0.9, 0.24, s * 0.16, 0.45, 0); // 腳
    B(0.3, 0.22, 0.4, s * 0.16, 0.1, 0.06); // 靴
  }
  B(0.7, 1.3, 0.42, 0, 1.45, 0); // 身（實驗袍）
  B(0.78, 0.9, 0.46, 0, 0.75, 0); // 袍尾
  B(0.12, 1.0, 0.04, -0.12, 1.4, 0.23, 0, 0, 0.15); // 衫領
  B(0.12, 1.0, 0.04, 0.12, 1.4, 0.23, 0, 0, -0.15);
  // 右手（普通，拎住針筒）
  B(0.2, 0.85, 0.22, 0.48, 1.5, 0, 0, 0, -0.15);
  Cy(0.05, 0.4, 0.6, 1.0, 0.15, PI / 2);
  // 左手：變異大爪 + 晶體
  B(0.38, 0.95, 0.4, -0.58, 1.45, 0, 0, 0, 0.2);
  B(0.5, 0.35, 0.5, -0.72, 0.92, 0.05);
  for (let k = 0; k < 3; k++) B(0.1, 0.32, 0.1, -0.62 - k * 0.12, 0.62, 0.2, 0.3, 0, 0.1);
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + k * 0.03, 0), mat);
    m.position.set(-0.7 + (k % 2) * 0.15, 1.3 + k * 0.18, -0.15);
    m.scale.y = 1.8;
    g.add(m);
  }
  // 頭：防毒面具 + 兩個大圓眼鏡 + 濾罐 + 白頭髮
  B(0.52, 0.56, 0.52, 0, 2.38, 0);
  for (const s of [-1, 1]) Cy(0.13, 0.08, s * 0.13, 2.45, 0.27, PI / 2);
  Cy(0.12, 0.22, 0, 2.16, 0.34, PI / 2);
  for (let k = 0; k < 5; k++) B(0.08, 0.22, 0.08, -0.22 + k * 0.11, 2.72, -0.2, -0.5, 0, (k - 2) * 0.35);
  // 背囊：兩罐毒 + 喉管
  for (const s of [-1, 1]) Cy(0.16, 0.8, s * 0.18, 1.6, -0.38);
  B(0.04, 0.6, 0.04, 0.18, 2.1, -0.2, 0.8);
  g.userData.height = 2.8;
  return g;
}

// 🗺️ 全息地圖（小山 + 紅點 = 埋咗 Bunker）
function buildHoloMap(mat, dotMat) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2.6, 2.6, 18, 18);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.18 * Math.sin(p.getX(i) * 3) * Math.cos(p.getY(i) * 2.4) + 0.12 * Math.sin(p.getX(i) * 7 + 1));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, mat);
  terrain.rotation.x = -PI / 2;
  const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 2.4), wireframe: true, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }));
  wire.rotation.x = -PI / 2;
  g.add(terrain, wire);
  const dots = [];
  for (let k = 0; k < 7; k++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), dotMat);
    d.position.set(Math.cos(k * 2.4) * (0.4 + (k % 3) * 0.35), 0.3, Math.sin(k * 2.4) * (0.4 + (k % 3) * 0.35));
    g.add(d);
    dots.push(d);
  }
  g.userData.dots = dots;
  return g;
}

export function createGunnerScene({ scene, view, hudRoot, play, gunner }) {
  const G = new THREE.Vector3(GUNNER.x, 0, GUNNER.z);
  const P = new THREE.Vector3(GUNNER.x - 3.2, 0, GUNNER.z); // 投影機（Gunner 前面）
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // ---------- 投影機 + 全息圖 ----------
  const red = holoMat([2.6, 0.35, 0.4]);
  const green = holoMat([0.5, 2.6, 0.6]);
  const blue = holoMat([0.4, 1.6, 2.6]);
  const dotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.3, 0.3), toneMapped: false });
  const proj = new THREE.Group();
  proj.position.copy(P);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.25, 14), new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.6, roughness: 0.4 }));
  base.position.y = 0.12;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.0, 2.8), toneMapped: false }));
  lens.position.y = 0.26;
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.4, 2.2), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.5, 3, 16, 1, true), beamMat);
  beam.position.y = 1.75;
  proj.add(base, lens, beam);
  group.add(proj);
  const kr = buildMonster(ICE_MONSTERS.krampus);
  kr.obj.traverse((o) => { if (o.isMesh) { o.material = red; o.castShadow = false; } });
  kr.obj.scale.setScalar(0.62);
  kr.obj.position.set(P.x - 0.1, 0.3, P.z + 0.75);
  kr.obj.rotation.y = PI / 2; // 面向 +x（Gunner 嗰邊）→ 鏡頭喺 -x 睇佢側面
  const tox = buildDrToxin(green);
  tox.scale.setScalar(0.75);
  tox.position.set(P.x - 0.1, 0.3, P.z - 0.75);
  tox.rotation.y = -PI / 2.4;
  kr.obj.rotation.y = -PI / 1.7;
  const tagK = plainSign(1.6, 0.42, ['😈 KRAMPUS'], { bg: '#2a0508', border: '#ff5252', color: '#ffd0d0', glow: 1.6 });
  tagK.position.set(P.x - 0.4, 3.15, P.z + 1.0);
  tagK.rotation.y = -PI / 2;
  const tagT = plainSign(1.6, 0.42, ['🧪 DR TOXIN'], { bg: '#06240a', border: '#69f0ae', color: '#d0ffd8', glow: 1.6 });
  tagT.position.set(P.x - 0.4, 2.85, P.z - 1.0);
  tagT.rotation.y = -PI / 2;
  const holoMap = buildHoloMap(blue, dotMat);
  holoMap.position.set(P.x, 1.45, P.z);
  group.add(kr.obj, tox, tagK, tagT, holoMap);
  // 送俾你嘅嘢（浮喺半空發光）
  const gift = new THREE.Group();
  const giftRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 0.5), toneMapped: false }));
  const detItem = new THREE.Group();
  {
    const shell = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.5 });
    const dk = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.1), shell);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.4, 1.2), toneMapped: false }));
    s.position.set(0, 0.07, 0.051);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.36, 5), dk);
    a.position.set(0.11, 0.42, 0);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.3, 0.3), toneMapped: false }));
    tip.position.set(0.11, 0.61, 0);
    detItem.add(b, s, a, tip);
  }
  const shovelItem = new THREE.Group();
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.8 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc7d2dc, roughness: 0.25, metalness: 0.8 });
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), wood);
    h.position.y = 0.25;
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.03), steel);
    bl.position.y = -0.5;
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xc62828 }));
    gr.position.y = 0.8;
    shovelItem.add(h, bl, gr);
    shovelItem.scale.setScalar(0.7);
  }
  gift.add(giftRing, detItem, shovelItem);
  group.add(gift);

  // ---------- DOM：黑邊 + 字幕 + Skip ----------
  const el = document.createElement('div');
  el.className = 'kdh-cine';
  el.hidden = true;
  el.innerHTML = `<div class="bar top"></div><div class="bar bot"></div>
    <div class="sub"><div class="who"></div><div class="txt"></div><div class="more">E / tap ▸</div></div>
    <button class="skip">Skip ⏭</button>`;
  hudRoot.appendChild(el);
  const $ = (s) => el.querySelector(s);
  let skipReq = false;
  let nextReq = false;
  $('.skip').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); skipReq = true; });
  $('.sub').addEventListener('pointerdown', (e) => { e.preventDefault(); nextReq = true; });

  // ---------- 劇本 ----------
  const at = (dx, y, dz) => new THREE.Vector3(G.x + dx, y, G.z + dz);
  const HEAD = at(0, 2.5, 0);
  const SHOTS = [
    { who: '💥 Gunner', text: "Hey there, Ranger. So you're the one who got past the Frozen Lab... I've got a story for you.", from: at(-3.6, 2.3, 2.2), to: at(-2.6, 2.45, 1.3), look: HEAD, holo: 0 },
    { who: '💥 Gunner', text: 'I built this whole world. A cozy, snowy place where people could live in peace. 🏘️', from: new THREE.Vector3(-30, 22, -340), to: new THREE.Vector3(10, 18, -345), look: new THREE.Vector3(0, 2, VILLAGE.square.z - 8), holo: 0, cut: true },
    { who: '💥 Gunner', text: 'Then THEY came... KRAMPUS! 😈', from: at(-8.5, 2.0, 2.4), to: at(-6.4, 1.9, 1.5), look: at(-3.3, 1.4, 0.6), holo: 1, sting: true, cut: true },
    { who: '💥 Gunner', text: 'And his evil partner... DR TOXIN, a mutated mad scientist! 🧪', from: at(-6.4, 1.9, -1.6), to: at(-5.6, 1.7, -1.1), look: at(-3.3, 1.5, -0.7), holo: 1, sting: true },
    { who: '💥 Gunner', text: 'They want to destroy everything I built. They dug HIDDEN BUNKERS all over the snowy forest, full of stolen loot and ice monsters!', from: at(-8.6, 3.3, 2.2), to: at(-7.6, 3.0, 1.0), look: at(-3.2, 1.3, 0), holo: 2 },
    { who: '💥 Gunner', text: "Every 30 minutes they dig 20 NEW bunkers. We have to blow them up, one by one! 💥", from: at(-7.6, 3.0, 1.0), to: at(-7.2, 2.8, -1.2), look: at(-3.2, 1.3, 0), holo: 2 },
    { who: '💥 Gunner', text: 'Take this: my SIGNAL DETECTOR! 📡 It shows how close the nearest bunker is. At 100%... you DIG!', from: at(-3.4, 2.1, 1.4), to: at(-2.9, 2.0, 0.9), look: at(-1.2, 1.9, 0.2), holo: 0, item: 'det' },
    { who: '💥 Gunner', text: 'And this trusty SHOVEL. 🪏 Smash the loot for ⚡ Cores and 💾 Chips, beat the boss, grab the keycard and blow that bunker sky high!', from: at(-2.9, 2.0, 0.9), to: at(-3.2, 2.2, -0.6), look: at(-1.2, 1.9, 0.2), holo: 0, item: 'shovel' },
    { who: '💥 Gunner', text: 'Ride the 🚂 Holly Train from the station to the Bunker Grounds. Every boss you beat gives you a 🎯 Bounty Point. Go get \'em!', from: at(-3, 3.2, 4), to: new THREE.Vector3(STATION.x - 6, 6, STATION.z + 20), look: new THREE.Vector3(STATION.x + 2, 2, STATION.z - 4), holo: 0 },
  ];

  const S = { active: false, i: 0, t: 0, typed: 0, onDone: null, holoK: [0, 0, 0], itemK: 0 };
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const lastPos = new THREE.Vector3();
  const lastLook = new THREE.Vector3();

  function start(onDone) {
    S.active = true;
    S.i = -1;
    S.onDone = onDone;
    S.holoK = [0, 0, 0];
    S.itemK = 0;
    group.visible = true;
    el.hidden = false;
    if (gunner?.tag) gunner.tag.visible = false;
    requestAnimationFrame(() => el.classList.add('on'));
    lastPos.copy(view.position);
    view.getWorldDirection(lastLook).multiplyScalar(5).add(view.position);
    next();
  }
  function next() {
    if (S.i >= 0) {
      lastPos.copy(view.position);
      view.getWorldDirection(lastLook).multiplyScalar(camPos.distanceTo(camLook) || 5).add(view.position);
    }
    S.i++;
    S.t = 0;
    S.typed = 0;
    if (S.i >= SHOTS.length) return end();
    const s = SHOTS[S.i];
    $('.who').textContent = s.who;
    $('.txt').textContent = '';
    if (s.holo && !SHOTS[S.i - 1]?.holo) play?.('kdhHolo');
    if (s.sting) play?.('kdhSting');
    if (s.item) play?.('kdhItem');
    play?.('kdTalk');
  }
  function end() {
    S.active = false;
    group.visible = false;
    if (gunner?.tag) gunner.tag.visible = true;
    el.classList.remove('on');
    el.hidden = true;
    const done = S.onDone;
    S.onDone = null;
    done?.();
  }

  function update(dt, time, pressed) {
    if (!S.active) return false;
    if (skipReq) {
      skipReq = false;
      end();
      return false;
    }
    const s = SHOTS[S.i];
    S.t += dt;
    const before = Math.floor(S.typed);
    S.typed += dt * 42;
    const shown = Math.min(s.text.length, Math.floor(S.typed));
    $('.txt').textContent = s.text.slice(0, shown);
    if (shown > before && shown % 4 === 0 && shown < s.text.length) play?.('kdTalk');
    const dur = Math.max(3.4, s.text.length / 42 + 2.2);
    if (pressed.has('KeyE') || pressed.has('Space') || nextReq) {
      nextReq = false;
      if (S.typed < s.text.length) S.typed = 1e9;
      else next();
    } else if (S.t > dur) next();
    if (!S.active) return false;
    const cur = SHOTS[S.i];
    // 鏡頭：頭 0.9 秒由上一個位滑過嚟（第二個 shot 遠景 = 即刻切），之後慢慢郁
    const k = Math.min(1, S.t / Math.max(3.4, cur.text.length / 42 + 2.2));
    camPos.lerpVectors(cur.from, cur.to, smooth(k));
    camLook.copy(cur.look);
    const blend = cur.cut ? 1 : smooth(Math.min(1, S.t / 0.9));
    view.position.lerpVectors(lastPos, camPos, blend);
    const look = lastLook.clone().lerp(camLook, blend);
    _m.lookAt(view.position, look, UP);
    _q.setFromRotationMatrix(_m);
    view.quaternion.copy(_q);
    view.fov += (52 - view.fov) * Math.min(1, dt * 4);
    view.updateProjectionMatrix();
    // 全息圖
    for (let h = 1; h <= 2; h++) S.holoK[h] += ((cur.holo === h ? 1 : 0) - S.holoK[h]) * Math.min(1, dt * 3);
    const on = Math.max(S.holoK[1], S.holoK[2]);
    for (const m of [red, green, blue]) m.uniforms.uTime.value = time;
    red.uniforms.uO.value = green.uniforms.uO.value = S.holoK[1] * (0.85 + 0.15 * Math.sin(time * 23));
    blue.uniforms.uO.value = S.holoK[2];
    kr.obj.visible = tox.visible = tagK.visible = tagT.visible = S.holoK[1] > 0.02;
    tagK.material.opacity = tagT.material.opacity = S.holoK[1];
    kr.obj.position.y = 0.3 + Math.sin(time * 1.5) * 0.06;
    kr.obj.rotation.y = -PI / 1.7 + Math.sin(time * 0.6) * 0.3;
    tox.rotation.y = -PI / 2.4 + Math.sin(time * 0.5 + 1) * 0.25;
    holoMap.visible = S.holoK[2] > 0.02;
    holoMap.rotation.y = time * 0.25;
    holoMap.scale.setScalar(0.4 + 0.6 * S.holoK[2]);
    for (const [i, d] of holoMap.userData.dots.entries()) d.visible = Math.sin(time * 5 + i) > -0.3;
    beamMat.opacity = 0.14 * on;
    lens.visible = on > 0.02;
    // 送嘢
    const want = cur.item ? 1 : 0;
    S.itemK += (want - S.itemK) * Math.min(1, dt * 4);
    gift.visible = S.itemK > 0.02;
    gift.position.set(G.x - 1.3, 1.85 + Math.sin(time * 2) * 0.06, G.z + 0.15);
    gift.scale.setScalar(S.itemK);
    gift.rotation.y = time * 1.2;
    giftRing.rotation.x = PI / 2 + Math.sin(time) * 0.3;
    detItem.visible = cur.item === 'det';
    shovelItem.visible = cur.item === 'shovel';
    // Gunner 講嘢手勢
    const rig = gunner?.rig;
    if (rig) {
      const talkK = Math.max(0, Math.sin(time * 5)) * 0.3;
      rig.armR.rotation.set(cur.item ? -1.3 : -0.5 - talkK, 0, cur.item ? 0.1 : -0.2);
      rig.armL.rotation.set(cur.holo ? -0.9 : -0.2 - Math.max(0, Math.sin(time * 4 + 1)) * 0.2, 0, 0.12);
      rig.head.rotation.y = Math.sin(time * 0.9) * 0.15;
      rig.body.position.y = rig.bodyY + Math.sin(time * 2) * 0.03;
    }
    return true;
  }

  return {
    start, update,
    skip() { skipReq = true; },
    get active() { return S.active; },
  };
}
