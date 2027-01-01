// 🌈 天空：越高顏色越唔同（小朋友原稿：「further you go up you'll notice the sky will change color」）
// 0 米 = 藍天；Forest 頂 = 光藍；🏜️ Dusty Dunes = 金黃沙塵；🍄 The Hollow = 深紫藍 + 星；
// 🌗 日夜（daynight.js）：夜晚全部顏色撈埋深藍、星星出晒、太陽變月亮
import * as THREE from 'three';

// [高度, 頂色, 地平線色, 霧色]
const STOPS = [
  [0, 0x4fa3e8, 0xbfe6ff, 0xcdeaff],
  [100, 0x3d8ee0, 0xd2f0ff, 0xd5efff],
  [140, 0x4b8fd0, 0xffd59a, 0xf3dcb0],
  [290, 0x8a6bb8, 0xffa860, 0xeab98a],
  [330, 0x241a52, 0x3f7d7a, 0x2f4a5a],
  [680, 0x0c0a26, 0x40306f, 0x241c46],
  [720, 0x0a2f63, 0x1f8fae, 0x1a5f7e], // 🌊 Abyssal：深海藍
  [1090, 0x061a3d, 0x14607e, 0x103e58],
  [1130, 0x5d9be0, 0xeaf6ff, 0xdcedfb], // 🏔️ Frosty：冰藍白
  [1575, 0x3f6fc4, 0xcfe4ff, 0xc2d8f2],
  [1620, 0x2a0906, 0xff6a24, 0x6a2210], // 🌋 Molten：暗紅火光
  [2160, 0x160303, 0xc0331c, 0x4a120a],
  [2200, 0x1d3010, 0x9bdc52, 0x40622a], // ☢️ Toxic：毒綠
  [2920, 0x170a2c, 0x62a838, 0x2d3d1e],
  [2960, 0x4a5fa8, 0xf4c6d8, 0xd9c8e6], // 🐉 Dragon Peaks：雲海上面嘅粉紫黃昏
  [3800, 0x2b2b6e, 0xd9a0c8, 0xa993c4],
  [3840, 0x9a6a14, 0xffedb0, 0xf8e4ae], // 🪙 Dragon Midas：金光
  [4700, 0x5a3a08, 0xffd27a, 0xe8bf70],
];
// 星星（夜晚全部都有）：日頭淨係 Hollow／Abyssal 同 Toxic 頂先見到
const starsAt = (y) => (y > 300 && y < 1110 ? 1 : y > 3820 ? 0.2 : y > 2500 ? 0.6 : 0);
const NIGHT = [0x070b22, 0x1d2a55, 0x16203f];

export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float stars; uniform float time; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float k = clamp(vDir.y * 1.4 + 0.15, 0.0, 1.0);
        vec3 c = mix(bottom, top, pow(k, 0.8));
        vec3 q = floor(vDir * 220.0);
        float s = step(0.996, h(q)) * stars * smoothstep(0.0, 0.3, vDir.y);
        c += vec3(s) * (0.6 + 0.4 * sin(time * 3.0 + h(q) * 40.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  // 太陽（夜晚變月亮）
  const sun = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false, transparent: true, opacity: 0.9 }));
  scene.add(sun);
  scene.fog = new THREE.Fog(0xcdeaff, 120, 560);
  return { dome, uniforms, sun, top: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color(), n: new THREE.Color() };
}

const lerpStop = (y, idx, out, A, B) => {
  let i = 0;
  while (i < STOPS.length - 2 && y > STOPS[i + 1][0]) i++;
  const [y0] = STOPS[i];
  const [y1] = STOPS[i + 1];
  const k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  A.setHex(STOPS[i][idx]);
  B.setHex(STOPS[i + 1][idx]);
  return out.copy(A).lerp(B, k);
};

// 每格：跟玩家（鏡頭）高度 + 日夜換色；night = 0（日）→ 1（夜）
// evt = { look（mutations.js LOOKS）, k（0–1）}：🌟 變異活動嗰陣成個天空換色
export function updateSky(S, camera, y, t, renderer, night = 0, evt = null) {
  S.dome.position.copy(camera.position);
  // 日頭喺左上；夜晚月亮喺另一邊
  const a = night * Math.PI * 0.9;
  S.sun.position.set(camera.position.x - 500 * Math.cos(a), camera.position.y + 700, camera.position.z - 900);
  S.sun.lookAt(camera.position);
  S.sun.material.color.setHex(0xfff6c8).lerp(S.n.setHex(0xdfe8ff), night);
  S.sun.scale.setScalar(1 - night * 0.35);
  const k = night * 0.82;
  lerpStop(y, 1, S.top, S.a, S.b).lerp(S.n.setHex(NIGHT[0]), k);
  lerpStop(y, 2, S.bottom, S.a, S.b).lerp(S.n.setHex(NIGHT[1]), k);
  lerpStop(y, 3, S.fog, S.a, S.b).lerp(S.n.setHex(NIGHT[2]), k);
  if (evt && evt.k > 0.01 && evt.look) {
    const ek = evt.k * 0.75;
    S.top.lerp(S.n.setHex(evt.look.sky[0]), ek);
    S.bottom.lerp(S.n.setHex(evt.look.sky[1]), ek);
    S.fog.lerp(S.n.setHex(evt.look.sky[2]), ek);
  }
  S.uniforms.top.value.copy(S.top);
  S.uniforms.bottom.value.copy(S.bottom);
  S.uniforms.stars.value = Math.max(night, starsAt(y), evt?.look?.stars ? evt.k : 0);
  S.uniforms.time.value = t;
  S.dome.parent.fog.color.copy(S.fog);
  renderer.setClearColor(S.fog);
}
