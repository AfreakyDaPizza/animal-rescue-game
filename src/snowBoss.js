// ☃️ EVIL SNOWMAN（Issue #31 Admin Abuse，小朋友 2026-12-02）
// Admin Abuse 第 744 秒：所有人傳送去好大嘅雪林場地（snowArenaShape.js），一隻巨型邪惡雪人撞穿雪地升出嚟
//   第 1 段 ✋：佢用隻手拍落地（地上先有紅圈 = 會拍落嚟嘅位，跟住你一陣先鎖定）；拍中 = 💥 壓扁（2 秒郁唔到）
//              每拍 3 下就攰：「懶拍」—— 隻手攤喺地上 7 秒 → 用 🏏 球棒打佢隻手（E／click），夠 HAND_HITS 下
//   斷手 💥：隻手跌落嚟、帽跌咗、紅蘿蔔鼻垂落嚟、個身開始溶（變灰、凹落去）
//   第 2 段 🤪：發癲，掟好多雪球（地上藍圈 = 會跌落嚟嘅位）；中咗 = ❄️ 慢落嚟 3 秒
//   第 3 段 😴：瞓著，個頭拍落地 SLEEP_SECONDS 秒 → 打個頭；醒咗又掟雪球；夠 HEAD_HITS 下
//   贏 🫠：溶晒 → 佢撞出嚟嗰個窿發光 → 跳落窿 = 返 Hub + ⛄ Good Snowman（Mythic）
//   10 分鐘（劇本 dur）未打完 = 冇寵物 😢；南邊 🏠 出口可以隨時走（冇寵物）
// 進度存喺 state.aa.snow（reload 唔使由頭打）
// 測試：game.snow.start()、game.snow.debug.hand(20)、game.snow.debug.head(40)

import * as THREE from 'three';
import { state, save } from './state.js';
import { moveOpts } from './player.js';
import { SNOW_ARENA as A, SNOW_ARRIVE, SNOW_EXIT } from './snowArenaShape.js';

export const HAND_HITS = 20;
export const HEAD_HITS = 40;
const SLEEP_SECONDS = 5;
const INSANE_SECONDS = 22;
const BARRAGE_SECONDS = 7;
const CRUSH_R = 5.5;
const BALL_R = 2.6;

const BOSS = { x: A.x, z: A.z - 40 }; // 雪人企喺北邊，望住南邊（+z）
const SNOW = 0xf2f7ff;
const S = 1.3; // 雪人有幾大（小朋友：「very very very big」）
const SLEEP_SINK = -(15 + 19 * Math.cos(1.48) - 5.5) * S; // 瞓覺：成個沉落去，個頭啱啱貼地
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const glow = (color, k = 1.5) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));

// ---------------- 場地 ----------------
function buildArena() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(A.r + 45, 64), mat(0xeef4fb, { roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(A.x, 0, A.z);
  floor.receiveShadow = true;
  g.add(floor);
  // 邊界：一圈雪堆
  const moundGeo = new THREE.SphereGeometry(1, 8, 6);
  const mounds = new THREE.InstancedMesh(moundGeo, mat(0xdde8f5), 90);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const s = 1.6 + ((i * 7) % 5) * 0.3;
    m4.compose(new THREE.Vector3(A.x + Math.cos(a) * (A.r + 1.5), 0.2, A.z + Math.sin(a) * (A.r + 1.5)), new THREE.Quaternion(), new THREE.Vector3(s * 1.4, s * 0.7, s));
    mounds.setMatrixAt(i, m4);
  }
  g.add(mounds);
  // 雪林：方塊松樹（三層綠 + 雪頂）
  const N = 110;
  const trunkGeo = new THREE.BoxGeometry(1.2, 4, 1.2);
  const leafGeo = new THREE.BoxGeometry(1, 1, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0x5d4037), N);
  const leaves = new THREE.InstancedMesh(leafGeo, mat(0x1b5e20), N * 3);
  const caps = new THREE.InstancedMesh(leafGeo, mat(0xffffff), N * 3);
  const q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 3) * 0.02;
    const r = A.r + 8 + ((i * 37) % 30);
    const x = A.x + Math.cos(a) * r;
    const z = A.z + Math.sin(a) * r;
    const s = 1.4 + ((i * 13) % 7) * 0.15;
    m4.compose(new THREE.Vector3(x, 2 * s, z), q, new THREE.Vector3(s, s, s));
    trunks.setMatrixAt(i, m4);
    for (let k = 0; k < 3; k++) {
      const w = (7 - k * 2) * s;
      m4.compose(new THREE.Vector3(x, (4.5 + k * 2.6) * s, z), q, new THREE.Vector3(w, 2.4 * s, w));
      leaves.setMatrixAt(i * 3 + k, m4);
      m4.compose(new THREE.Vector3(x, (5.8 + k * 2.6) * s, z), q, new THREE.Vector3(w * 0.85, 0.5 * s, w * 0.85));
      caps.setMatrixAt(i * 3 + k, m4);
    }
  }
  g.add(trunks, leaves, caps);
  // 撞穿雪地嘅窿（雪人出嚟嗰度）+ 裂紋
  const hole = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ color: 0x0b1a2e }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(BOSS.x, 0.04, BOSS.z);
  g.add(hole);
  const holeGlow = new THREE.Mesh(new THREE.RingGeometry(6, 10.5, 40), new THREE.MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  holeGlow.rotation.x = -Math.PI / 2;
  holeGlow.position.set(BOSS.x, 0.06, BOSS.z);
  g.add(holeGlow);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 8 + (i % 3) * 3), new THREE.MeshBasicMaterial({ color: 0x546e7a }));
    crack.rotation.set(-Math.PI / 2, 0, a);
    crack.position.set(BOSS.x + Math.cos(a + Math.PI / 2) * 12, 0.03, BOSS.z + Math.sin(a + Math.PI / 2) * 12);
    g.add(crack);
  }
  // 🏠 出口（南邊）
  const exit = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.3, 10, 32), glow(0x69f0ae, 1.2));
  ring.position.y = 2.6;
  const inner = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: 0xb9f6ca, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  inner.position.y = 2.6;
  exit.add(ring, inner);
  exit.position.set(SNOW_EXIT.x, 0, SNOW_EXIT.z - 4);
  g.add(exit);
  // 雪花
  const n = 500;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([A.x + (Math.random() - 0.5) * 200, Math.random() * 60, A.z + (Math.random() - 0.5) * 200], i * 3);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  g.add(snow);
  return { g, hole, holeGlow, exit, snow, snowPos: pos };
}

// ---------------- 雪人 ----------------
function buildSnowman() {
  const g = new THREE.Group();
  g.position.set(BOSS.x, 0, BOSS.z);
  g.scale.setScalar(S);
  const body = mat(SNOW);
  const base = new THREE.Mesh(new THREE.SphereGeometry(9, 28, 20), body);
  base.position.y = 8;
  g.add(base);
  const upper = new THREE.Group(); // 腰：瞓覺時成個向前倒
  upper.position.y = 15;
  g.add(upper);
  const mid = new THREE.Mesh(new THREE.SphereGeometry(7, 26, 18), body);
  mid.position.y = 7.5;
  upper.add(mid);
  for (let i = 0; i < 3; i++) { // 炭鈕
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(0x212121));
    b.position.set(0, 10 - i * 2.6, 6.6 - Math.abs(i - 1) * 0.3);
    upper.add(b);
  }
  // 爛頸巾（黑紫色）
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(5.4, 1.1, 10, 28), mat(0x4a148c));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 13.4;
  upper.add(scarf);
  const head = new THREE.Group();
  head.position.y = 19;
  upper.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 18), body));
  // 嬲爆嘅眼（紅光）+ 眉
  const eyeMat = glow(0xff1744, 2.2);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.6), eyeMat);
    e.position.set(s * 2, 1.2, 5.05);
    head.add(e);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.6), mat(0x1a1a1a));
    brow.position.set(s * 2, 2.4, 5);
    brow.rotation.z = s * -0.45;
    head.add(brow);
    return e;
  });
  // 炭粒咧牙嘴（向下彎 = 嬲）
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.28;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7 + (i % 2) * 0.5, 0.6), mat(0x212121));
    m.position.set(Math.sin(a) * 3.2, -1.8 + Math.abs(a) * 0.8, 5);
    head.add(m);
  }
  // 紅蘿蔔鼻
  const nose = new THREE.Group();
  nose.position.set(0, 0, 5);
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 10).rotateX(Math.PI / 2).translate(0, 0, 3), mat(0xff6f00));
  nose.add(carrot);
  head.add(nose);
  // 兩頂帽（疊住）：大高帽 + 細高帽（斷手時跌咗）
  const hats = new THREE.Group();
  hats.position.y = 4.6;
  head.add(hats);
  const hat1 = new THREE.Group();
  hat1.add(new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.6, 28), mat(0x111111)));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 7, 28), mat(0x111111));
  crown.position.y = 3.8;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.65, 1.2, 28), glow(0xd50000, 0.6));
  band.position.y = 1;
  hat1.add(crown, band);
  hats.add(hat1);
  const hat2 = new THREE.Group();
  hat2.position.y = 7.6;
  hat2.rotation.z = 0.25;
  hat2.add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.4, 20), mat(0x311b92)));
  const crown2 = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 4, 20), mat(0x311b92));
  crown2.position.y = 2.2;
  hat2.add(crown2);
  hats.add(hat2);
  // 肩膊（隻手喺世界座標，條樹枝手臂每格由肩膊拉去隻手）
  const shoulders = [-1, 1].map((s) => {
    const o = new THREE.Object3D();
    o.position.set(s * 6.5, 9, 0);
    upper.add(o);
    return o;
  });
  return { g, base, upper, mid, head, eyes, eyeMat, nose, hats, hat1, hat2, shoulders, body };
}
function buildHand() {
  const g = new THREE.Group();
  const fist = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, 6), mat(SNOW));
  fist.position.y = 1.7;
  g.add(fist);
  for (let i = 0; i < 4; i++) { // 手指
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 1.6), mat(0xe3ecf7));
    f.position.set(-2.1 + i * 1.4, 1.3, 3.3);
    g.add(f);
  }
  const target = new THREE.Mesh(new THREE.RingGeometry(CRUSH_R - 0.8, CRUSH_R, 40), new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  target.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(CRUSH_R, 40), new THREE.MeshBasicMaterial({ color: 0xff5252, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1, 8), mat(0x5d4037));
  return { g, fist, target, fill, arm, state: 'rest', t: 0, pos: new THREE.Vector3(), from: new THREE.Vector3(), aim: new THREE.Vector3(), lazy: false, gone: false };
}

// ---------------- 標籤 ----------------
function label(text, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.scale.set(16, 4, 1);
  sp.renderOrder = 10;
  sp.userData.draw = (t, col = color) => {
    const x = c.getContext('2d');
    x.clearRect(0, 0, 512, 128);
    x.font = 'bold 60px Fredoka, Arial Rounded MT Bold, sans-serif';
    x.textAlign = 'center';
    x.lineWidth = 10;
    x.strokeStyle = '#000';
    x.strokeText(t, 256, 84);
    x.fillStyle = col;
    x.fillText(t, 256, 84);
    sp.material.map.needsUpdate = true;
  };
  sp.userData.draw(text);
  return sp;
}

// ctx：{ scene, camera, play, popup, announce, say(text, dur), teleport(x, z, rotY), goHome(), win(), feetY() }
export function createSnowBoss(ctx) {
  const { scene } = ctx;
  let built = null;
  let man = null;
  let hands = [];
  const balls = [];
  let fight = null; // { phase, t, end, slams, ... }
  let stun = 0;
  let slowT = 0;
  let shake = 0;
  let tiredLabel = null;

  // HUD：下面中間，快捷欄上面
  const css = document.createElement('style');
  css.textContent = `
#snow-hud { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(170px + env(safe-area-inset-bottom, 0px)); z-index: 7; pointer-events: none; min-width: 300px; padding: 7px 14px; border-radius: 14px; text-align: center;
  font: 700 14px/1.3 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #e3f2fd; background: linear-gradient(180deg, rgba(13,27,62,0.9), rgba(26,35,126,0.85)); border: 2px solid #80d8ff; box-shadow: 0 4px 16px rgba(0,0,0,0.35); }
#snow-hud .bar { height: 10px; margin-top: 5px; border-radius: 99px; background: rgba(255,255,255,0.15); overflow: hidden; }
#snow-hud .bar i { display: block; height: 100%; background: linear-gradient(90deg, #40c4ff, #e1f5fe); border-radius: 99px; transition: width 0.2s; }
#snow-hud .tip { font-size: 12px; font-weight: 600; color: #b3e5fc; margin-top: 3px; }
#snow-crush { position: fixed; inset: 0; z-index: 30; pointer-events: none; background: radial-gradient(circle, rgba(255,255,255,0) 40%, rgba(179,229,252,0.85)); opacity: 0; transition: opacity 0.25s; }
body.mobile #snow-hud { bottom: auto; top: calc(46px + env(safe-area-inset-top, 0px)); min-width: 220px; font-size: 12px; padding: 5px 10px; }
`;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'snow-hud';
  hud.hidden = true;
  document.body.appendChild(hud);
  const crushFx = document.createElement('div');
  crushFx.id = 'snow-crush';
  document.body.appendChild(crushFx);

  const prog = () => (state.aa.snow ??= { hand: 0, head: 0, won: false });

  function build() {
    if (built) return;
    built = buildArena();
    scene.add(built.g);
    man = buildSnowman();
    scene.add(man.g);
    hands = [-1, 1].map((s) => {
      const h = buildHand();
      h.side = s;
      scene.add(h.g, h.target, h.fill, h.arm);
      return h;
    });
    tiredLabel = label('😴 HIT THE HAND!', '#80d8ff');
    tiredLabel.visible = false;
    scene.add(tiredLabel);
  }
  function teardown() {
    if (!built) return;
    scene.remove(built.g, man.g, tiredLabel);
    for (const h of hands) scene.remove(h.g, h.target, h.fill, h.arm);
    for (const b of balls) scene.remove(b.mesh, b.ring);
    balls.length = 0;
    built = null;
    man = null;
    hands = [];
  }

  const restPos = (h, out) => out.set(BOSS.x + h.side * 15 * S, 9 * S, BOSS.z + 6 * S);

  // 斷手之後嘅樣：右手冇咗、帽跌咗、紅蘿蔔垂落嚟、個身灰咗凹咗
  function applyBroken(k = 1) {
    const h = hands[1];
    h.gone = true;
    h.g.visible = h.arm.visible = false;
    h.target.material.opacity = h.fill.material.opacity = 0;
    man.hat2.visible = false;
    man.hat1.rotation.z = -0.35 * k;
    man.hat1.position.x = 1.5 * k;
    man.nose.rotation.x = 0.7 * k;
    man.body.color.set(0xc7d2de);
    man.mid.scale.set(1.05, 0.9, 1);
    man.base.scale.set(1.08, 0.88, 1.05);
  }

  function start(endMs) {
    const p = prog();
    if (p.won) return false;
    build();
    // 重設樣
    man.g.position.y = -50 * S;
    man.upper.rotation.x = 0;
    man.g.scale.setScalar(S);
    man.g.visible = true;
    man.body.color.set(SNOW);
    man.hat2.visible = true;
    man.hat1.rotation.z = 0;
    man.hat1.position.x = 0;
    man.nose.rotation.x = 0;
    man.mid.scale.set(1, 1, 1);
    man.base.scale.set(1, 1, 1);
    for (const h of hands) {
      h.gone = false;
      h.g.visible = h.arm.visible = true;
      h.state = 'rest';
      h.t = 0;
      restPos(h, h.pos);
    }
    built.holeGlow.material.opacity = 0;
    fight = { phase: 'intro', t: 0, end: endMs, slams: 0, turn: 0, cool: 1.5, ballT: 0 };
    if (p.hand >= HAND_HITS) applyBroken();
    ctx.teleport(SNOW_ARRIVE.x, SNOW_ARRIVE.z, SNOW_ARRIVE.rotY);
    ctx.play?.('rumble');
    setTimeout(() => ctx.play?.('roar'), 1200);
    ctx.say?.('YOO whats THAT !!!', 3);
    setTimeout(() => ctx.say?.('AVOID the ATTACKS AND when he\'s resting ATTACK IT WITH THE BAT!', 5), 3200);
    return true;
  }
  function finish(text) {
    fight = null;
    shake = 0;
    const c = document.getElementById('game') || document.querySelector('canvas');
    if (c) c.style.transform = '';
    hud.hidden = true;
    moveOpts.speedMul = 1;
    stun = slowT = 0;
    if (text) ctx.popup(text);
    teardown();
  }

  // ---- 雪球 ----
  const ballGeo = new THREE.SphereGeometry(1.2, 12, 10);
  const ballMat = mat(0xffffff);
  const ballRingMat = new THREE.MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const ballRingGeo = new THREE.RingGeometry(BALL_R - 0.5, BALL_R, 28);
  function throwBall(px, pz, spread) {
    const from = new THREE.Vector3();
    man.head.getWorldPosition(from);
    const to = new THREE.Vector3(px + (Math.random() - 0.5) * spread * 2, 0, pz + (Math.random() - 0.5) * spread * 2);
    const d = Math.hypot(to.x - A.x, to.z - A.z);
    if (d > A.r - 2) to.set(A.x + ((to.x - A.x) / d) * (A.r - 2), 0, A.z + ((to.z - A.z) / d) * (A.r - 2));
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    const ring = new THREE.Mesh(ballRingGeo, ballRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(to.x, 0.08, to.z);
    scene.add(mesh, ring);
    balls.push({ mesh, ring, from, to, t: 0, T: 1.2 + Math.random() * 0.4 });
  }
  function updateBalls(dt, pos) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.t += dt;
      const k = Math.min(1, b.t / b.T);
      b.mesh.position.set(lerp(b.from.x, b.to.x, k), lerp(b.from.y, 0.8, k) + Math.sin(k * Math.PI) * 14, lerp(b.from.z, b.to.z, k));
      b.ring.scale.setScalar(0.4 + 0.6 * k);
      if (k >= 1) {
        if (Math.hypot(pos.x - b.to.x, pos.z - b.to.z) < BALL_R && ctx.feetY() < 2.5) {
          slowT = 3;
          ctx.popup('❄️ SPLAT! A snowball hit you - you are SLOWER for 3 seconds!');
          ctx.play?.('hit');
        } else ctx.play?.('poof');
        scene.remove(b.mesh, b.ring);
        balls.splice(i, 1);
      }
    }
  }

  // ---- 隻手 ----
  function updateHand(h, dt, pos) {
    if (h.gone) return;
    h.t += dt;
    const rest = restPos(h, new THREE.Vector3());
    const aimH = 16;
    let tOpacity = 0;
    if (h.state === 'rest') h.pos.lerp(rest, Math.min(1, dt * 3));
    else if (h.state === 'raise') {
      const T = h.lazy ? 1.6 : 0.9;
      const k = ease(h.t / T);
      h.pos.set(lerp(h.from.x, h.aim.x, k), lerp(h.from.y, aimH, k), lerp(h.from.z, h.aim.z, k));
      tOpacity = k * 0.6;
      if (h.t >= T) [h.state, h.t] = ['aim', 0];
    } else if (h.state === 'aim') {
      const T = h.lazy ? 1.4 : 1.1;
      if (!h.lazy && h.t < 0.6) h.aim.lerp(clampToReach(new THREE.Vector3(pos.x, 0, pos.z)), Math.min(1, dt * 4)); // 跟住你一陣先鎖定
      h.pos.set(h.aim.x, aimH + Math.sin(h.t * 20) * 0.3, h.aim.z);
      tOpacity = 0.6 + 0.4 * Math.abs(Math.sin(h.t * 10));
      if (h.t >= T) [h.state, h.t] = ['slam', 0];
    } else if (h.state === 'slam') {
      const T = h.lazy ? 0.35 : 0.18;
      const k = Math.min(1, h.t / T);
      h.pos.set(h.aim.x, lerp(aimH, 0, k * k), h.aim.z);
      tOpacity = 1;
      if (k >= 1) {
        h.state = h.lazy ? 'tired' : 'stuck';
        h.t = 0;
        shake = h.lazy ? 0.4 : 0.8;
        ctx.play?.('slam');
        if (Math.hypot(pos.x - h.aim.x, pos.z - h.aim.z) < CRUSH_R && ctx.feetY() < 3 && stun <= 0) {
          stun = 2;
          crushFx.style.opacity = '1';
          setTimeout(() => (crushFx.style.opacity = '0'), 700);
          ctx.popup('💥 CRUSHED! You got flattened...');
          ctx.play?.('hit');
        }
      }
    } else if (h.state === 'stuck' || h.state === 'tired') {
      const T = h.state === 'tired' ? 7 : 0.6;
      h.pos.set(h.aim.x, 0, h.aim.z);
      if (h.t >= T) [h.state, h.t, h.from] = ['back', 0, h.pos.clone()];
    } else if (h.state === 'back') {
      const k = ease(h.t / 0.9);
      h.pos.lerpVectors(h.from, rest, k);
      if (h.t >= 0.9) [h.state, h.t] = ['rest', 0];
    }
    h.g.position.copy(h.pos);
    h.g.rotation.y = Math.atan2(h.pos.x - BOSS.x, h.pos.z - BOSS.z);
    h.target.position.set(h.aim.x, 0.1, h.aim.z);
    h.fill.position.set(h.aim.x, 0.09, h.aim.z);
    const active = h.state === 'raise' || h.state === 'aim' || h.state === 'slam';
    h.target.material.opacity = active ? tOpacity : 0;
    h.fill.material.opacity = active ? tOpacity * 0.3 : 0;
    h.target.material.color.set(h.lazy ? 0x40c4ff : 0xff1744);
    // 樹枝手臂：肩膊 → 隻手
    const sh = new THREE.Vector3();
    man.shoulders[h.side < 0 ? 0 : 1].getWorldPosition(sh);
    const wrist = h.pos.clone().add(new THREE.Vector3(0, 2, 0));
    const mid = sh.clone().add(wrist).multiplyScalar(0.5);
    const len = sh.distanceTo(wrist);
    h.arm.position.copy(mid);
    h.arm.scale.set(1, len, 1);
    h.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), wrist.sub(sh).normalize());
  }
  function clampToReach(v) {
    const dx = v.x - BOSS.x;
    const dz = v.z - BOSS.z;
    const d = Math.hypot(dx, dz);
    const max = 62;
    if (d > max) v.set(BOSS.x + (dx / d) * max, 0, BOSS.z + (dz / d) * max);
    const min = 12 * S;
    if (d < min) v.set(BOSS.x + (dx / (d || 1)) * min, 0, BOSS.z + (dz / (d || 1)) * min + (d ? 0 : min));
    return v;
  }
  function slamWith(h, pos, lazy) {
    h.lazy = lazy;
    h.state = 'raise';
    h.t = 0;
    h.from = h.pos.clone();
    if (lazy) {
      const a = (Math.random() - 0.5) * 1.6;
      h.aim.set(BOSS.x + Math.sin(a) * 28 + h.side * 6, 0, BOSS.z + Math.cos(a) * 28);
    } else h.aim.copy(clampToReach(new THREE.Vector3(pos.x, 0, pos.z)));
  }

  // ---- 頭（瞓覺）----
  const headWorld = () => {
    const v = new THREE.Vector3();
    man.head.getWorldPosition(v);
    return v;
  };

  function updateFight(dt, time, pos) {
    const f = fight;
    const p = prog();
    f.t += dt;
    // 雪人郁吓郁吓
    const breathe = Math.sin(time * 1.5) * 0.4;
    if (f.phase !== 'sleep' && f.phase !== 'melt' && f.phase !== 'hole') man.upper.rotation.x = lerp(man.upper.rotation.x, 0.05 + breathe * 0.02, Math.min(1, dt * 3));
    man.head.rotation.y = Math.atan2(pos.x - BOSS.x, pos.z - BOSS.z) * 0.4;
    man.eyeMat.emissiveIntensity = f.phase === 'insane' || f.phase === 'barrage' ? 3 + Math.sin(time * 20) : 2.2;

    if (f.phase === 'intro') {
      // 撞穿雪地升出嚟
      const k = ease(f.t / 2.6);
      man.g.position.y = lerp(-50 * S, 0, k) + Math.sin(f.t * 30) * (1 - k) * 0.6;
      shake = Math.max(shake, (1 - k) * 0.5);
      if (f.t > 2.6) {
        man.g.position.y = 0;
        f.phase = p.hand >= HAND_HITS ? 'insane' : 'slam';
        f.t = 0;
      }
    } else if (f.phase === 'slam') {
      f.cool -= dt;
      const busy = hands.some((h) => h.state !== 'rest');
      if (!busy && f.cool <= 0) {
        f.slams++;
        const lazy = f.slams % 4 === 0; // 每拍 3 下 → 第 4 下係懶拍
        const h = hands[f.turn++ % 2];
        slamWith(h, pos, lazy);
        f.cool = lazy ? 1 : 0.5;
        if (lazy) ctx.play?.('yawn');
      }
    } else if (f.phase === 'insane' || f.phase === 'barrage') {
      man.g.position.x = BOSS.x + Math.sin(time * 40) * 0.25;
      f.ballT -= dt;
      if (f.ballT <= 0) {
        throwBall(pos.x, pos.z, f.phase === 'insane' ? 9 : 7);
        f.ballT = f.phase === 'insane' ? 0.28 : 0.35;
      }
      if (f.t > (f.phase === 'insane' ? INSANE_SECONDS : BARRAGE_SECONDS)) {
        man.g.position.x = BOSS.x;
        f.phase = 'sleep';
        f.t = 0;
        ctx.play?.('yawn');
        ctx.popup('😴 He fell asleep! HIT HIS HEAD with your bat!');
      }
    } else if (f.phase === 'sleep') {
      // 1 秒倒落地、SLEEP_SECONDS 秒瞓、1 秒起返身
      const down = ease(f.t / 0.9);
      const up = ease((f.t - 0.9 - SLEEP_SECONDS) / 1);
      const k = down * (1 - up);
      man.upper.rotation.x = k * 1.48;
      man.g.position.y = SLEEP_SINK * k;
      if (f.t > 0.9 && f.t < 0.95) {
        shake = 0.9;
        ctx.play?.('slam');
        const hw = headWorld();
        if (Math.hypot(pos.x - hw.x, pos.z - hw.z) < 7 && ctx.feetY() < 3 && stun <= 0) {
          stun = 2;
          ctx.popup('💥 CRUSHED by his head!');
        }
      }
      if (f.t > 1.9 + SLEEP_SECONDS) {
        f.phase = 'barrage';
        f.t = 0;
        ctx.play?.('roar');
      }
    } else if (f.phase === 'melt') {
      const k = ease(f.t / 4);
      man.g.scale.set(S * (1 + k * 0.5), S * (1 - k * 0.97), S * (1 + k * 0.5));
      man.body.color.lerpColors(new THREE.Color(0xc7d2de), new THREE.Color(0x81d4fa), k);
      man.g.position.y = 0;
      man.upper.rotation.x = 0;
      if (f.t > 4.2) {
        man.g.visible = false;
        f.phase = 'hole';
        f.t = 0;
        ctx.announce('🕳️ He MELTED! Jump into the glowing hole to go home!');
        ctx.play?.('portal');
      }
    } else if (f.phase === 'hole') {
      built.holeGlow.material.opacity = 0.5 + 0.4 * Math.sin(time * 4);
      if (Math.hypot(pos.x - BOSS.x, pos.z - BOSS.z) < 7) {
        p.won = true;
        save();
        ctx.win();
        finish(null);
        return;
      }
    }
    for (const h of hands) updateHand(h, dt, pos);
    updateBalls(dt, pos);
    // 攰咗嗰隻手嘅牌
    const tired = hands.find((h) => h.state === 'tired' && !h.gone);
    tiredLabel.visible = !!tired && p.hand < HAND_HITS;
    if (tired) tiredLabel.position.set(tired.pos.x, 9, tired.pos.z);
  }

  function updateHud() {
    if (!fight) return (hud.hidden = true);
    const p = prog();
    const left = Math.max(0, (fight.end - Date.now()) / 1000);
    const tm = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    let title;
    let k;
    let tip;
    if (p.hand < HAND_HITS) {
      title = `✋ Hand hits ${p.hand} / ${HAND_HITS}`;
      k = p.hand / HAND_HITS;
      tip = 'Dodge the RED circles. When he is tired, hit his hand! (E / click)';
    } else if (p.head < HEAD_HITS) {
      title = `😴 Head hits ${p.head} / ${HEAD_HITS}`;
      k = p.head / HEAD_HITS;
      tip = fight.phase === 'sleep' ? 'He is asleep - HIT HIS HEAD!' : 'Dodge the snowballs (blue circles)!';
    } else {
      title = '🫠 He is melting!';
      k = 1;
      tip = 'Jump into the glowing hole!';
    }
    const html = `☃️ EVIL SNOWMAN · ⏰ ${tm}<br>${title}<div class="bar"><i style="width:${Math.round(k * 100)}%"></i></div><div class="tip">${tip}</div>`;
    if (hud.innerHTML !== html) hud.innerHTML = html;
    hud.hidden = false;
  }

  const api = {
    get active() { return !!fight; },
    get phase() { return fight?.phase ?? null; },
    get stunned() { return stun > 0; },
    start,
    // 隻手／個頭喺唔喺棒嘅範圍（E 提示用）
    batTarget(pos) {
      if (!fight) return null;
      const p = prog();
      const tired = hands.find((h) => h.state === 'tired' && !h.gone);
      if (tired && p.hand < HAND_HITS && Math.hypot(pos.x - tired.pos.x, pos.z - tired.pos.z) < 9.5) return 'hand';
      if (fight.phase === 'sleep' && fight.t > 0.9 && fight.t < 0.9 + SLEEP_SECONDS && p.head < HEAD_HITS) {
        const hw = headWorld();
        if (Math.hypot(pos.x - hw.x, pos.z - hw.z) < 13) return 'head';
      }
      return null;
    },
    hit(pos) {
      const what = api.batTarget(pos);
      if (!what) return false;
      const p = prog();
      if (what === 'hand') {
        p.hand++;
        ctx.play?.('hit');
        const h = hands.find((x) => x.state === 'tired');
        h.fist.material.emissive?.set(0xffffff);
        setTimeout(() => h.fist.material.emissive?.set(0x000000), 90);
        if (p.hand >= HAND_HITS) {
          applyBroken();
          shake = 1;
          ctx.play?.('boom');
          ctx.announce('💥 His ARM broke off! Now he is going INSANE... dodge the snowballs!');
          fight.phase = 'insane';
          fight.t = 0;
          for (const x of hands) if (!x.gone) [x.state, x.t] = ['back', 0];
        }
      } else {
        p.head++;
        ctx.play?.('hit');
        if (p.head >= HEAD_HITS) {
          fight.phase = 'melt';
          fight.t = 0;
          ctx.play?.('boom');
          for (const b of balls) scene.remove(b.mesh, b.ring);
          balls.length = 0;
        }
      }
      save();
      return true;
    },
    update(dt, time, pos) {
      // 撞扁／慢
      if (stun > 0) stun -= dt;
      if (slowT > 0) slowT -= dt;
      if (fight) moveOpts.speedMul = stun > 0 ? 0 : slowT > 0 ? 0.45 : 1;
      if (!fight) return updateHud();
      if (Date.now() > fight.end) {
        const inside = Math.hypot(pos.x - A.x, pos.z - A.z) < A.r + 30;
        finish('⏰ Time is up! The Evil Snowman got away... no pet this time 😢');
        if (inside) ctx.goHome();
        return;
      }
      // 南邊出口
      if (Math.hypot(pos.x - SNOW_EXIT.x, pos.z - (SNOW_EXIT.z - 4)) < 2.8) {
        finish('🏠 You left the Snow Arena.');
        ctx.goHome();
        return;
      }
      updateFight(dt, time, pos);
      // 雪花
      const P = built?.snowPos;
      if (P) {
        for (let i = 1; i < P.length; i += 3) if ((P[i] -= dt * 4) < 0) P[i] += 60;
        built.snow.geometry.attributes.position.needsUpdate = true;
      }
      // 地震：唔郁鏡頭（鏡頭位 = 玩家位，郁咗會漂走），用畫面震
      if (shake > 0) {
        const c = document.getElementById('game') || document.querySelector('canvas');
        if (c) c.style.transform = `translate(${((Math.random() - 0.5) * shake * 14).toFixed(1)}px, ${((Math.random() - 0.5) * shake * 10).toFixed(1)}px)`;
        shake = Math.max(0, shake - dt * 2);
        if (shake <= 0 && c) c.style.transform = '';
      }
      updateHud();
    },
    stop: () => fight && finish(null),
    debug: {
      hand: (n = 20) => ((prog().hand = n), n >= HAND_HITS && fight && (applyBroken(), (fight.phase = 'insane'), (fight.t = 0))),
      head: (n = 40) => ((prog().head = n), n >= HEAD_HITS && fight && ((fight.phase = 'melt'), (fight.t = 0))),
      phase: (ph) => fight && ((fight.phase = ph), (fight.t = 0)),
      get fight() { return fight; },
      get hands() { return hands; },
    },
  };
  return api;
}
