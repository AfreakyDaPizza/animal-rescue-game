// 🌌 RUNE SKY（小朋友 Issue #38：「EACH HOUR THE RUNE SKY APPEARS GIVING THE RUNE MUTATION 2X (LIKE A MAGICAL RUNES …)
//   AND IT DROPS RUNES LIKE WOOD COPPER IRON CLAY AND ICEY」）
// 每個鐘 RUNE_SKY_MINUTE（:50）開 RUNE_SKY_MINUTES 分鐘（真實時鐘，大家同一時間），要 ❄️ Ice Forge 開咗先有：
//   - 天空變深藍紫 + 三條北極光咁嘅光帶 + Hub 頂一個慢慢轉嘅大符文圈 + 周圍浮住會閃嘅發光符文 + 落符文火花
//   - 🪵🟠⚙️🧱🧊 符文由天跌落 Hub（一條光尾）→ 落地有光柱 → 行過去執（state.runes）
//   - 🔮 RUNE 變異（x RUNE_MONEY）：開始嗰陣喺度嘅野生動物 + 之後出嘅（animals.js 讀 aaWeather.rune）有 RUNE_WILD_CHANCE%；
//     Safety Zoo 啲寵物每分鐘每隻 RUNE_ZOO_CHANCE%
// 效能：浮住嘅符文 = 一個 InstancedMesh（billboard shader，一個 draw call）；跌落嚟嘅符文石 = 每種符文一個 InstancedMesh；
//       光柱 = 一個 InstancedMesh；火花 = 一個 Points；冇燈
//
// 用法（runeForge.js）：const sky = createRuneSky(ctx)；sky.update(dt, time, pos, { inside })；sky.applySky(skyU)；sky.status()；sky.force(minutes)

import * as THREE from 'three';
import { state, save } from './state.js';
import { aaWeather, golemMult } from './aaBoost.js';
import { HUB } from './hubShape.js';
import { isIceForgeOpen } from './iceForge.js';
import { addMutation, hasMutation, applyMutation, mutationInfo } from './data/animals.js';
import { gearCount } from './data/gears.js';
import { addFireAura } from './fireAura.js';
import { RUNES, RUNE_IDS, runeInfo, RUNE_SKY_MINUTE, RUNE_SKY_MINUTES, RUNE_DROP_EVERY, RUNE_MAX_ON_GROUND, RUNE_PICK_RADIUS, RUNE_WILD_CHANCE, RUNE_ZOO_CHANCE } from './data/runeForge.js';
import { glyphAtlas, glyphUV, GLYPH_COUNT, runeCircleTexture, softDot, glyphGeometry } from './runeArt.js';
import { WILD_RUNE, WILD_SKY_CHANCE } from './data/villageTrade.js'; // 🌿 Issue #41

const PI = Math.PI;

// ---------- 時間表 ----------
let forced = null; // { start, end }（控制面板：即刻開）
export function runeSkyStatus(now = Date.now()) {
  if (forced && now < forced.end) return { active: true, left: (forced.end - now) / 1000, key: `f${forced.start}`, nextAt: forced.end };
  const d = new Date(now);
  const min = d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000;
  const active = isIceForgeOpen(d) && min >= RUNE_SKY_MINUTE && min < RUNE_SKY_MINUTE + RUNE_SKY_MINUTES;
  const start = new Date(d);
  start.setMinutes(RUNE_SKY_MINUTE, 0, 0);
  if (!active && min >= RUNE_SKY_MINUTE) start.setHours(start.getHours() + 1);
  const left = active ? (RUNE_SKY_MINUTE + RUNE_SKY_MINUTES - min) * 60 : 0;
  return { active, left, key: `${d.toDateString()}-${d.getHours()}`, nextAt: start.getTime() };
}
export const runeSave = () => {
  if (!state.runes || typeof state.runes !== 'object') state.runes = {};
  for (const id of RUNE_IDS) state.runes[id] = Math.max(0, Math.floor(Number(state.runes[id]) || 0));
  state.runes.wild = Math.max(0, Math.floor(Number(state.runes.wild) || 0)); // 🌿 Issue #41：Rune of the Wild
  return state.runes;
};
export const runeTotal = () => RUNE_IDS.reduce((n, id) => n + (state.runes?.[id] || 0), 0);

// ---------- 浮住嘅符文（billboard，一個 draw call）----------
// 每粒：instanceMatrix 嘅位置 + 大細（第一欄長度）、aGlyph（第幾個符文）、instanceColor（顏色 × 光度）
function glyphSprites(max) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const glyph = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  glyph.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aGlyph', glyph);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glyphAtlas() } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `attribute float aGlyph; varying vec2 vUv; varying vec3 vCol;
      void main() {
        float g = floor(aGlyph + 0.5);
        float cx = mod(g, 4.0); float cy = floor(g / 4.0);
        vUv = vec2((cx + uv.x) / 4.0, 1.0 - (cy + 1.0 - uv.y) / 3.0);
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #else
          vCol = vec3(1.0);
        #endif
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float s = length(instanceMatrix[0].xyz);
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * s;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vCol;
      void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol * t.rgb * t.a, t.a); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  return {
    mesh,
    set(i, x, y, z, size, g, color, k = 1) {
      m4.makeScale(size, size, size).setPosition(x, y, z);
      mesh.setMatrixAt(i, m4);
      glyph.setX(i, g % GLYPH_COUNT);
      col.set(color).multiplyScalar(k);
      mesh.setColorAt(i, col);
    },
    done(n) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      glyph.needsUpdate = true;
    },
  };
}

// ---------- 北極光咁嘅光帶 ----------
function auroraBand(seed, colA, colB) {
  const geo = new THREE.PlaneGeometry(1, 1, 48, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, a: { value: new THREE.Color(colA) }, b: { value: new THREE.Color(colB) }, seed: { value: seed } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `uniform float t; uniform float seed; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float ang = (uv.x - 0.5) * 2.4;
        float R = 88.0;
        float wave = sin(uv.x * 9.0 + t * 0.35 + seed) * 10.0 + sin(uv.x * 23.0 - t * 0.6 + seed * 2.0) * 3.5;
        vec3 w = vec3(sin(ang) * (R + wave), uv.y * 30.0 + sin(uv.x * 5.0 + t * 0.3 + seed) * 6.0, -cos(ang) * (R + wave));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `uniform float t; uniform float k; uniform vec3 a; uniform vec3 b; uniform float seed; varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float side = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float rays = 0.55 + 0.45 * sin(vUv.x * 140.0 + sin(vUv.x * 13.0 + t * 0.8 + seed) * 4.0);
        vec3 c = mix(a, b, vUv.y + 0.25 * sin(vUv.x * 6.0 + t * 0.4));
        gl_FragColor = vec4(c * fade * side * rays * k * 0.55, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// ---------- 跌落嚟嘅符文石 ----------
function runeStoneGeo() {
  const g = new THREE.CylinderGeometry(0.34, 0.4, 0.62, 6, 1);
  g.rotateY(PI / 6);
  g.scale(1, 1, 0.45);
  return g;
}

// ctx：{ scene, camera, play, popup, announce, isWalkable, rescue, refreshPlot, onRunes }
export function createRuneSky(ctx) {
  const { scene, camera } = ctx;
  const root = new THREE.Group();
  root.name = 'runeSky';
  root.visible = false;
  scene.add(root);
  let k = 0; // 0 → 1：天空變色、特效淡入
  let lastKey = null;
  let wasActive = false;

  // 🌈 光帶（跟住鏡頭，高高喺天）
  const bands = [auroraBand(0.3, 0x18ffff, 0x7c4dff), auroraBand(2.1, 0x64ffda, 0x536dfe), auroraBand(4.4, 0xffd740, 0xe040fb)];
  bands.forEach((b, i) => {
    b.position.y = 26 + i * 8;
    b.rotation.y = i * 2.1;
    root.add(b);
  });
  // ⭕ Hub 頂嘅大符文圈
  const circleMat = new THREE.MeshBasicMaterial({ map: runeCircleTexture('#8fe9ff', 1024), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), circleMat);
  circle.rotation.x = PI / 2;
  circle.position.set(HUB.cx, 62, HUB.cz);
  circle.frustumCulled = false;
  root.add(circle);
  const circle2Mat = circleMat.clone();
  circle2Mat.map = runeCircleTexture('#ffd27a', 512);
  const circle2 = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), circle2Mat);
  circle2.rotation.x = PI / 2;
  circle2.position.set(HUB.cx, 58, HUB.cz);
  root.add(circle2);

  // ✨ 浮住嘅符文（跟住鏡頭，圍住你）
  const FLOAT_N = 70;
  const sprites = glyphSprites(FLOAT_N + RUNE_MAX_ON_GROUND + 8);
  root.add(sprites.mesh);
  const floats = Array.from({ length: FLOAT_N }, (_, i) => ({
    a: Math.random() * PI * 2, r: 14 + Math.random() * 50, y: 10 + Math.random() * 32, g: i % GLYPH_COUNT,
    s: 2.2 + Math.random() * 3.2, sp: (Math.random() - 0.5) * 0.06, ph: Math.random() * 10, c: RUNES[i % RUNES.length].glow,
  }));

  // 🎇 落嚟嘅火花（Points，跟住鏡頭）
  const SPARK_N = 260;
  const sPos = new Float32Array(SPARK_N * 3);
  const sCol = new Float32Array(SPARK_N * 3);
  const sBase = [];
  const tmpC = new THREE.Color();
  for (let i = 0; i < SPARK_N; i++) {
    sPos.set([(Math.random() - 0.5) * 90, Math.random() * 34, (Math.random() - 0.5) * 90], i * 3);
    tmpC.set(i % 3 ? '#8fe9ff' : RUNES[i % RUNES.length].glow);
    sBase.push(tmpC.clone());
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.45, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sparks.frustumCulled = false;
  root.add(sparks);

  // 🪵🟠⚙️🧱🧊 地上嘅符文（唔跟 root：天空收咗都留喺度執得）
  const ground = new THREE.Group();
  ground.name = 'runePickups';
  scene.add(ground);
  const stoneGeo = runeStoneGeo();
  const stoneMeshes = {};
  for (const r of RUNES) {
    const mat = new THREE.MeshStandardMaterial({ color: r.color, emissive: r.glow, emissiveIntensity: 0.55, roughness: 0.45, metalness: r.id === 'copper' || r.id === 'iron' ? 0.5 : 0.05, flatShading: true });
    const m = new THREE.InstancedMesh(stoneGeo, mat, RUNE_MAX_ON_GROUND);
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ground.add(m);
    stoneMeshes[r.id] = m;
  }
  // 符文石正面嘅發光符文（每種符文一個 instanced，跟住石頭郁）
  const faceMeshes = {};
  for (const r of RUNES) {
    const m = new THREE.InstancedMesh(glyphGeometry(RUNE_IDS.indexOf(r.id) * 2 + 1, 0.36, 0.05, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(r.glow).multiplyScalar(2.2) }), RUNE_MAX_ON_GROUND * 2);
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ground.add(m);
    faceMeshes[r.id] = m;
  }
  // 光柱
  const beamGeo = new THREE.CylinderGeometry(0.05, 0.26, 14, 8, 1, true);
  beamGeo.translate(0, 7, 0);
  const beams = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), RUNE_MAX_ON_GROUND);
  beams.material.opacity = 0.22;
  beams.count = 0;
  beams.frustumCulled = false;
  beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beams.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(RUNE_MAX_ON_GROUND * 3), 3);
  ground.add(beams);
  // 💥 執嘢 / 落地嘅爆光（細 Points pool）
  const BURST_N = 160;
  const bPos = new Float32Array(BURST_N * 3);
  const bCol = new Float32Array(BURST_N * 3);
  const bVel = new Float32Array(BURST_N * 3);
  const bLife = new Float32Array(BURST_N);
  const bBase = Array.from({ length: BURST_N }, () => new THREE.Color());
  let bNext = 0;
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const bursts = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: 0.35, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  bursts.frustumCulled = false;
  ground.add(bursts);
  function burst(x, y, z, color, n = 16, speed = 4) {
    for (let i = 0; i < n; i++) {
      const j = bNext;
      bNext = (bNext + 1) % BURST_N;
      bPos.set([x, y, z], j * 3);
      const a = Math.random() * PI * 2;
      const u = Math.random() * 0.9 + 0.1;
      bVel.set([Math.cos(a) * speed * u, (0.5 + Math.random()) * speed, Math.sin(a) * speed * u], j * 3);
      bLife[j] = 0.7 + Math.random() * 0.4;
      bBase[j].set(color);
    }
  }

  const drops = []; // { id, x, z, y, vy, fall, t, landed, gx, gz }
  let dropT = 0;
  let zooT = 30;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const bigS = new THREE.Vector3(1.7, 1.7, 1.7);
  const landS = new THREE.Vector3(1.3, 1.3, 1.3);
  const m4b = new THREE.Matrix4();
  const FACE_FRONT = new THREE.Matrix4().makeTranslation(0, 0.02, -0.15);
  const FACE_BACK = new THREE.Matrix4().makeRotationY(PI).multiply(new THREE.Matrix4().makeTranslation(0, 0.02, -0.15));
  const weightTotal = RUNES.reduce((n, r) => n + r.weight, 0);
  const pickRune = () => {
    let roll = Math.random() * weightTotal;
    return (RUNES.find((r) => (roll -= r.weight) < 0) || RUNES[0]).id;
  };
  function hubSpot() {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * PI * 2;
      const r = Math.sqrt(Math.random()) * HUB.r * 0.82;
      const x = HUB.cx + Math.cos(a) * r;
      const z = HUB.cz + Math.sin(a) * r;
      if (z < 2) continue;
      if (ctx.isWalkable && !ctx.isWalkable(x, z, 0.8)) continue;
      if (drops.some((d) => Math.hypot(d.gx - x, d.gz - z) < 3)) continue;
      return { x, z };
    }
    return null;
  }
  function spawnDrop(id = pickRune(), near = null) {
    if (drops.length >= RUNE_MAX_ON_GROUND) return null;
    const p = near || hubSpot();
    if (!p) return null;
    const d = { id, gx: p.x, gz: p.z, x: p.x + (Math.random() - 0.5) * 18, z: p.z + (Math.random() - 0.5) * 18, y: 46 + Math.random() * 10, t: 0, landed: false, fall: 1.3 + Math.random() * 0.5, spin: Math.random() * PI * 2, life: 0 };
    d.sx = d.x;
    d.sz = d.z;
    d.sy = d.y;
    drops.push(d);
    return d;
  }

  function give(id) {
    const r = runeSave();
    let n = 1;
    if (gearCount('runeLantern') > 0 && Math.random() < 0.5) n += 1; // 🏮
    if (Math.random() < golemMult.runes - 1) n += 1; // 🦀 Golem：額外一粒
    r[id] += n;
    return n;
  }

  // 🔮 擲骰：野生動物 + Safety Zoo
  function rollWild() {
    for (const w of ctx.rescue.wild) {
      if (hasMutation(w, 'rune') || Math.random() * 100 >= RUNE_WILD_CHANCE) continue;
      w.mutation = addMutation(w, 'rune');
      addFireAura(w.model, 'rune');
    }
  }
  function rollZoo() {
    const lucky = [];
    for (const p of state.pets || []) {
      if (!p.onPlot || hasMutation(p, 'rune')) continue;
      if (Math.random() * 100 < RUNE_ZOO_CHANCE) {
        applyMutation(p, 'rune');
        lucky.push(p);
      }
    }
    if (!lucky.length) return;
    save();
    ctx.refreshPlot?.();
    ctx.play?.('magic');
    ctx.announce?.(lucky.length === 1 ? `🔮 The Rune Sky touched your ${lucky[0].name}: RUNE mutation (x${mutationInfo('rune').money} money)!` : `🔮 The Rune Sky touched ${lucky.length} pets in your Safety Zoo: RUNE mutation!`);
  }

  const api = {
    root,
    ground,
    status: () => runeSkyStatus(),
    get k() { return k; },
    get drops() { return drops; },
    force(minutes = RUNE_SKY_MINUTES) {
      const now = Date.now();
      forced = { start: now, end: now + minutes * 60000 };
    },
    stop() {
      forced = null;
    },
    spawnDrop,
    rollZoo, // 測試：game.runes.sky.rollZoo()
    update(dt, time, pos, { inside = false, feetY = 0 } = {}) {
      const st = runeSkyStatus();
      const on = st.active;
      aaWeather.rune = on;
      // 開始／完
      if (on && st.key !== lastKey) {
        lastKey = st.key;
        rollWild();
        zooT = 20;
        dropT = 0;
        if (!wasActive) {
          ctx.play?.('portal');
          ctx.announce?.('🌌 THE RUNE SKY IS HERE! Grab the falling 🔮 runes in the Hub! Pets can get the 🔮 RUNE mutation!');
          for (let i = 0; i < 6; i++) spawnDrop();
        }
      }
      if (!on && wasActive) {
        ctx.popup?.(`🌌 The Rune Sky is fading... Next one at :${String(RUNE_SKY_MINUTE).padStart(2, '0')}!`);
        setTimeout(() => {
          if (!runeSkyStatus().active) drops.splice(0, drops.length); // 一分鐘之後未執嘅收走
        }, 60000);
      }
      wasActive = on;
      k += ((on ? 1 : 0) - k) * Math.min(1, dt * 0.7);
      if (on) {
        dropT -= dt;
        if (dropT <= 0) {
          dropT = RUNE_DROP_EVERY * (0.6 + Math.random() * 0.8);
          spawnDrop();
        }
        zooT -= dt;
        if (zooT <= 0) {
          zooT = 60;
          rollZoo();
        }
      }
      // ---- 天空特效 ----
      root.visible = k > 0.01 && !inside;
      if (root.visible) {
        const c = camera.position;
        for (const b of bands) {
          b.position.x = c.x;
          b.position.z = c.z;
          b.material.uniforms.t.value = time;
          b.material.uniforms.k.value = k;
        }
        circle.rotation.z = time * 0.05;
        circle2.rotation.z = -time * 0.09;
        circleMat.opacity = k * (0.7 + 0.15 * Math.sin(time * 1.3));
        circle2Mat.opacity = k * (0.6 + 0.2 * Math.sin(time * 2.1 + 1));
        let n = 0;
        for (const f of floats) {
          f.a += f.sp * dt;
          const tw = 0.55 + 0.45 * Math.sin(time * 1.6 + f.ph);
          sprites.set(n++, c.x + Math.cos(f.a) * f.r, f.y + Math.sin(time * 0.5 + f.ph) * 1.2, c.z + Math.sin(f.a) * f.r, f.s, f.g, f.c, k * tw * 1.6);
        }
        // 地上符文頭頂嘅細符文
        for (const d of drops) if (d.landed) sprites.set(n++, d.x, d.y + 1.5 + Math.sin(time * 2 + d.spin) * 0.15, d.z, 0.9, RUNE_IDS.indexOf(d.id) * 2 + 1, runeInfo(d.id).glow, 1.3);
        sprites.done(n);
        sparks.position.set(c.x, c.y - 6, c.z);
        for (let i = 0; i < SPARK_N; i++) {
          sPos[i * 3 + 1] -= dt * (2 + (i % 7) * 0.5);
          sPos[i * 3] += Math.sin(time * 0.9 + i) * dt * 0.6;
          if (sPos[i * 3 + 1] < 0) sPos[i * 3 + 1] += 34;
          const tw = k * (0.5 + 0.5 * Math.sin(time * 5 + i * 1.7));
          sCol[i * 3] = sBase[i].r * tw;
          sCol[i * 3 + 1] = sBase[i].g * tw;
          sCol[i * 3 + 2] = sBase[i].b * tw;
        }
        sGeo.attributes.position.needsUpdate = true;
        sGeo.attributes.color.needsUpdate = true;
      }
      // ---- 地上嘅符文 ----
      const magnet = gearCount('runeMagnet') > 0 ? 3 : 1;
      const pickR = RUNE_PICK_RADIUS * magnet;
      const counts = {};
      const faceCounts = {};
      for (const r of RUNE_IDS) counts[r] = faceCounts[r] = 0;
      let beamN = 0;
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.t += dt;
        if (!d.landed) {
          const u = Math.min(1, d.t / d.fall);
          const ease = u * u;
          d.x = d.sx + (d.gx - d.sx) * ease;
          d.z = d.sz + (d.gz - d.sz) * ease;
          d.y = d.sy + (0.55 - d.sy) * ease;
          if (u >= 1) {
            d.landed = true;
            d.t = 0;
            burst(d.x, 0.6, d.z, runeInfo(d.id).glow, 14, 3.5);
            if (Math.hypot(pos.x - d.x, pos.z - d.z) < 30) ctx.play?.('runeLand');
          }
        } else {
          d.y = 0.62 + Math.sin(time * 2.2 + d.spin) * 0.12;
          const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
          if (magnet > 1 && dist < pickR && dist > 0.5) { // 🧲 飛向你
            d.x += ((pos.x - d.x) / dist) * dt * 12;
            d.z += ((pos.z - d.z) / dist) * dt * 12;
          }
          if (dist < (magnet > 1 ? 1.2 : RUNE_PICK_RADIUS) && Math.abs(feetY - 0) < 4 && !inside) {
            const n = give(d.id);
            const r = runeInfo(d.id);
            burst(d.x, 1, d.z, r.glow, 22, 5);
            ctx.play?.(`rune_${d.id}`);
            ctx.popup?.(`+${n} ${r.emoji} ${r.name}${n > 1 ? ' (BONUS!)' : ''}`);
            // 🌿 Issue #41：好少有機會順手執到一粒 Rune of the Wild
            if (Math.random() * 100 < WILD_SKY_CHANCE) {
              runeSave().wild = (Number(runeSave().wild) || 0) + 1;
              burst(d.x, 1.4, d.z, WILD_RUNE.glow, 30, 6);
              setTimeout(() => ctx.popup?.(`🌿 WOW! A ${WILD_RUNE.name} was hiding inside! (trade with the 🗿 Golem Villager)`), 700);
            }
            drops.splice(i, 1);
            ctx.onRunes?.(d.id, n);
            save();
            continue;
          }
        }
        const id = d.id;
        e.set(d.landed ? 0 : d.t * 6, d.landed ? time * 1.4 + d.spin : d.t * 4, d.landed ? 0 : d.t * 3);
        q.setFromEuler(e);
        m4.compose(v.set(d.x, d.y, d.z), q, d.landed ? landS : bigS); // 跌緊：大啲，睇得清楚
        stoneMeshes[id].setMatrixAt(counts[id]++, m4);
        // 正面 + 背面嘅符文
        faceMeshes[id].setMatrixAt(faceCounts[id]++, m4b.copy(m4).multiply(FACE_FRONT)); // m4 已經包咗大細
        faceMeshes[id].setMatrixAt(faceCounts[id]++, m4b.copy(m4).multiply(FACE_BACK));
        if (d.landed) {
          const pulse = 1 + Math.sin(time * 3 + d.spin) * 0.08;
          m4.compose(v.set(d.x, 0, d.z), q.identity(), new THREE.Vector3(pulse, Math.min(1, d.t * 2), pulse));
          beams.setMatrixAt(beamN, m4);
          beams.setColorAt(beamN++, tmpC.set(runeInfo(id).glow).multiplyScalar(Math.min(1, Math.hypot(pos.x - d.x, pos.z - d.z) / 8))); // 好近就淡（唔好遮晒個畫面）
        } else if (Math.random() < 0.7) {
          // 跌緊：拖住一條火花尾
          const j = bNext;
          bNext = (bNext + 1) % BURST_N;
          bPos.set([d.x, d.y, d.z], j * 3);
          bVel.set([(Math.random() - 0.5) * 0.6, 1.5, (Math.random() - 0.5) * 0.6], j * 3);
          bLife[j] = 0.5;
          bBase[j].set(runeInfo(id).glow);
        }
      }
      for (const r of RUNE_IDS) {
        stoneMeshes[r].count = counts[r];
        stoneMeshes[r].instanceMatrix.needsUpdate = true;
        faceMeshes[r].count = faceCounts[r];
        faceMeshes[r].instanceMatrix.needsUpdate = true;
      }
      beams.count = beamN;
      beams.instanceMatrix.needsUpdate = true;
      if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
      // 爆光粒子
      for (let j = 0; j < BURST_N; j++) {
        if (bLife[j] <= 0) {
          bCol[j * 3] = bCol[j * 3 + 1] = bCol[j * 3 + 2] = 0;
          continue;
        }
        bLife[j] -= dt;
        bVel[j * 3 + 1] -= 9 * dt;
        bPos[j * 3] += bVel[j * 3] * dt;
        bPos[j * 3 + 1] += bVel[j * 3 + 1] * dt;
        bPos[j * 3 + 2] += bVel[j * 3 + 2] * dt;
        const f = Math.max(0, bLife[j]) * 1.6;
        bCol[j * 3] = bBase[j].r * f;
        bCol[j * 3 + 1] = bBase[j].g * f;
        bCol[j * 3 + 2] = bBase[j].b * f;
      }
      bGeo.attributes.position.needsUpdate = true;
      bGeo.attributes.color.needsUpdate = true;
      ground.visible = !inside;
    },
    // 天空顏色（main.js 喺其他天空之後叫）
    applySky(skyU) {
      if (k < 0.001 || !root.visible) return;
      scene.background.lerp(SKY_LOW, k * 0.7);
      scene.fog.color.copy(scene.background);
      skyU.bottom.value.copy(scene.background);
      skyU.top.value.lerp(SKY_TOP, k * 0.92);
    },
  };
  return api;
}
const SKY_TOP = new THREE.Color(0x0d0a35);
const SKY_LOW = new THREE.Color(0x3a3f9e);
