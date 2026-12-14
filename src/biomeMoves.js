// 🐾 Issue #39（2026-12-14，小朋友：「The rest of the biome pets」）：生態區動物（Biome 1–6 嘅 47 隻）每隻自己嘅簽名動作
// 頭 20 隻（animals20v3.js）同其餘 30 隻（animals30.js）本身已經係公仔款，只係得共用動畫；呢度加：
//   北極熊企起身吼、一角鯨鑽牙轉圈、老虎撲、猩猩甩手、穿山甲捲做波碌、雪豹捲尾跳、小熊貓企高高、雪鴞個頭轉一圈……
// 用法：biomeMoves(名, model) —— 喺 animals20v3.js／animals30.js 嘅 ANIMALS_20／ANIMALS_30 自動包住（冇設定嘅照舊）
// 做法（同 petMoves.js 一樣嘅「簽名動作」合約：userData.signature + specialK／specialP）：
//   1) 用名搵轉軸（body、neck、head、legFL…、kneeFL…、tail0…、earL/R、wingL/R（+ wingL_a／wingL_b 收翼關節）、
//      flipperL/R、torso、tusk、horn、trunk…；animals20v3 嘅頭 20 隻同 animals20.js 嘅 sleek 都改咗有名）
//   2) 每格：上一格有做動作 → 先將所有有名轉軸擺返原位（起好嗰陣嘅位置／角度／大細），再叫 model 自己個 animate，
//      再用「+=」加簽名動作 → model 有寫嘅轉軸照郁、冇寫嘅轉軸唔會越加越多
//   3) 郁嘅全部係轉軸 → animalMerge 試行（'probe' 會做埋簽名動作）見到就知佢會郁，焊完照郁
import { ball, pivot } from './modelKit.js';
import { specialK, specialP, jumpOf, win, ramp, smooth } from './petMoves.js';

const PI = Math.PI;
const TAU = PI * 2;
const sin = Math.sin;
const cos = Math.cos;
// p 喺 [a, b] 入面：頭尾各 e 淡入淡出、中間 = 1
const hold = (p, a, b, e = 0.12) => (p <= a || p >= b ? 0 : Math.min(1, smooth((p - a) / e), smooth((b - p) / e)));
// p 喺 [a, b] 入面彈 n 下（0 → 1 → 0 …）
const bounces = (p, a, b, n) => (p <= a || p >= b ? 0 : Math.abs(sin(((p - a) / (b - a)) * PI * n)));

// ---- 搵轉軸 ----
function rig(g) {
  const R = { g, named: [] };
  const many = {};
  g.traverse((o) => {
    if (!o.name || o.isMesh) return;
    R.named.push(o);
    (many[o.name] ||= []).push(o);
    if (!(o.name in R)) R[o.name] = o;
  });
  R.all = (n) => many[n] || [];
  R.legs = ['FL', 'FR', 'BL', 'BR'].map((s) => R['leg' + s]).filter(Boolean);
  R.knees = ['FL', 'FR', 'BL', 'BR'].map((s) => R['knee' + s]).filter(Boolean);
  R.tail = [];
  for (let i = 0; R['tail' + i]; i++) R.tail.push(R['tail' + i]);
  R.ears = [R.earL, R.earR].filter(Boolean);
  R.eyes = [...R.all('eyeL'), ...R.all('eyeR')];
  return R;
}
function snapshot(R) {
  R.base = R.named.map((o) => [o, o.position.clone(), o.rotation.clone(), o.scale.clone()]);
}
function restore(R) {
  for (const [o, p, r, s] of R.base) {
    o.position.copy(p);
    o.rotation.copy(r);
    o.scale.copy(s);
  }
}

// ---- 小工具（全部「加」上去）----
// 繞 parent 空間嘅 (y = py, z = pz) 呢條橫線轉 a（正數 = 前面向上）
function rotX(o, a, py, pz) {
  if (!o) return;
  const c = cos(a);
  const s = sin(a);
  o.rotation.x += a;
  o.position.y += py - (py * c - pz * s);
  o.position.z += pz - (py * s + pz * c);
}
// 四腳動物用後腳企起身：繞後腳髖關節轉；後腳轉返直、頭望返前面
function rear(R, a, look = 0.75) {
  const hb = R.legBL;
  rotX(R.body, a, hb ? hb.position.y : 0, hb ? hb.position.z : 0);
  for (const l of [R.legBL, R.legBR]) if (l) l.rotation.x -= a;
  if (R.neck) R.neck.rotation.x -= a * look;
}
// 伏低（四隻腳屈埋）：d = 0–1
function crouch(R, d, depth = 0.25) {
  if (!R.body) return;
  const h = R.legFL ? R.legFL.position.y : 1;
  R.body.position.y -= h * depth * d;
  R.legs.forEach((l, i) => (l.rotation.x += (i < 2 ? 0.55 : -0.6) * d));
  R.knees.forEach((k, i) => (k.rotation.x += (i < 2 ? -0.9 : 1.1) * d));
}
// 雀打開翼：k = 0–1（收埋 → 張開），up = 舉幾高
function spread(R, k, up = 1.1, flap = 0) {
  [['L', -1], ['R', 1]].forEach(([n, s]) => {
    const sh = R['wing' + n];
    if (!sh) return;
    sh.rotation.x -= sh.rotation.x * k; // 收埋嘅時候向後擺 → 擺返正
    sh.rotation.z += s * (up * k + flap);
    const a = R['wing' + n + '_a'];
    const b = R['wing' + n + '_b'];
    if (a) a.rotation.y -= a.rotation.y * k;
    if (b) b.rotation.x -= b.rotation.x * k;
  });
}
const tailCurl = (R, v, from = 0) => R.tail.forEach((s, i) => i >= from && (s.rotation.x += v));
const eyesShut = (R, k) => R.eyes.forEach((e) => (e.scale.y *= 1 - 0.85 * k));

// ---- 噴水柱（藍鯨／白鯨）----
function addSpout(R, x, y, z, s = 1) {
  const sp = pivot(R.body, x, y, z);
  sp.name = 'spout';
  sp.userData.noSaddle = true; // 馬鞍唔好貼喺水柱度
  const c = 0xdff4ff;
  const glow = { emissive: 0xbfe8ff, emissiveIntensity: 0.25 };
  ball(sp, 0.1 * s, 0.5 * s, 0.1 * s, c, 0, 0.45 * s, 0, glow);
  ball(sp, 0.22 * s, 0.18 * s, 0.22 * s, c, 0, 0.95 * s, 0, glow);
  ball(sp, 0.16 * s, 0.13 * s, 0.16 * s, c, -0.2 * s, 0.82 * s, 0.05 * s, glow);
  ball(sp, 0.16 * s, 0.13 * s, 0.16 * s, c, 0.2 * s, 0.84 * s, -0.04 * s, glow);
  sp.scale.setScalar(0.001);
  return sp;
}

// ================= 每隻嘅動作 =================
// sig(R, t, k, p)：k = 0 → 1 → 0（淡入淡出），p = 進度 0–1
const BIG = ['look', 'wiggle', 'sit', 'look', 'stretch'];
const M = {};

// ---------- 🌳 Biome 1 森林 ----------
// 🦏 黑犀牛：前腳刨地、垂低頭、衝前兩步、角向上一挑
M['Black Rhinoceros'] = {
  dur: 3.4, fidgets: BIG,
  sig(R, t, k, p) {
    const paw = hold(p, 0.05, 0.42);
    if (R.legFR) R.legFR.rotation.x += paw * (0.35 + sin(p * 40) * 0.45);
    if (R.kneeFR) R.kneeFR.rotation.x += paw * 0.5;
    const low = hold(p, 0.1, 0.72);
    R.neck.rotation.x -= low * 0.4;
    const ch = win(p, 0.45, 0.78);
    R.body.position.z -= ch * 0.9;
    R.legs.forEach((l, i) => (l.rotation.x += ch * sin(t * 18 + (i === 0 || i === 3 ? 0 : PI)) * 0.6));
    R.neck.rotation.x += win(p, 0.68, 0.86) * 0.9; // 挑角
    R.body.rotation.x += win(p, 0.68, 0.86) * 0.08;
  },
};
// 🦝 小熊貓：企高高（真係會咁嚇人）、雙手舉高、條尾鬆起
M['Red Panda'] = {
  dur: 3.0,
  sig(R, t, k, p) {
    rear(R, 1.15 * k, 0.8);
    for (const [l, s] of [[R.legFL, 1], [R.legFR, -1]]) if (l) {
      l.rotation.x += k * (0.9 + sin(t * 9) * 0.15);
      l.rotation.z += s * k * 0.6;
    }
    tailCurl(R, -0.12 * k, 1);
    R.tail.forEach((s, i) => (s.rotation.y += sin(t * 6 - i * 0.6) * 0.1 * k));
    if (R.head) R.head.rotation.z += sin(p * TAU * 2) * 0.15 * k;
  },
};
// 🦓 霍加狓：條藍色長脷伸出嚟舔自己隻耳仔（真係舔得到！）
M.Okapi = {
  dur: 3.2,
  sig(R, t, k, p) {
    R.neck.rotation.y += k * 0.8;
    R.neck.rotation.z -= k * 0.25;
    const lick = hold(p, 0.2, 0.85);
    if (R.tongue) {
      R.tongue.scale.z += lick * 2.6;
      R.tongue.scale.x += lick * 0.4;
      R.tongue.rotation.order = 'YXZ'; // 先向上、再轉去側邊（舔耳仔）
      R.tongue.rotation.y -= lick * (0.9 + sin(t * 8) * 0.15);
      R.tongue.rotation.x += lick * 1.25;
    }
    R.ears.forEach((e) => (e.rotation.x += lick * sin(t * 12) * 0.12));
  },
};

// ---------- 🌊 Biome 2 海洋 ----------
// 🐟 魔鬼魚：喺水入面打個後空翻（真魔鬼魚食嘢時會打圈）
M['Manta Ray'] = {
  dur: 2.8,
  sig(R, t, k, p) {
    const loop = ramp(p, 0.18, 0.82);
    R.body.rotation.x += loop * TAU;
    R.body.position.y += win(p, 0.12, 0.88) * 1.0;
    for (const [n, s] of [['L', -1], ['R', 1]]) if (R['wing' + n]) R['wing' + n].rotation.z += s * sin(t * 9) * 0.35 * k;
  },
};
// 🦈 錘頭鯊：個錘頭左右掃（佢用錘頭「掃描」搵食），再急轉一個圈
M['Scalloped Hammerhead Shark'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    R.body.rotation.y += sin(ramp(p, 0, 0.55) * PI * 4) * 0.45 * k;
    if (R.head) R.head.rotation.y += sin(ramp(p, 0, 0.55) * PI * 4 + 0.6) * 0.25 * k;
    R.body.rotation.y += ramp(p, 0.55, 0.95) * TAU;
    R.body.rotation.z += win(p, 0.55, 0.95) * 0.5;
  },
};
// 🐋 藍鯨：浮上嚟噴一條水柱、再用條尾拍水
M['Blue Whale'] = {
  dur: 3.6, fidgets: BIG,
  setup(R) {
    addSpout(R, 0, 0.62, -1.62, 1.3);
  },
  sig(R, t, k, p) {
    R.body.position.y += k * 0.35;
    R.body.rotation.x += hold(p, 0.05, 0.6) * 0.12 - win(p, 0.62, 0.95) * 0.12;
    const sp = R.spout;
    if (sp) {
      const s = win(p, 0.18, 0.62) * (1 + sin(t * 20) * 0.06);
      sp.scale.x += s * 0.9;
      sp.scale.z += s * 0.9;
      sp.scale.y += s;
    }
    if (R.tail0) R.tail0.rotation.x += win(p, 0.62, 0.95) * sin(ramp(p, 0.62, 0.95) * PI * 2) * 0.7;
  },
};
// 🐬 小頭鼠海豚：彈出水面跳一個弧形
M.Vaquita = {
  dur: 2.4,
  sig(R, t, k, p) {
    const q = ramp(p, 0.15, 0.85);
    const air = win(p, 0.15, 0.85);
    R.body.position.y += air * 1.3;
    R.body.position.z -= (q - 0.5) * 1.4 * hold(p, 0.1, 0.9);
    R.body.rotation.x += cos(q * PI) * 0.75 * air;
    R.body.rotation.z += air * sin(q * PI) * 0.4;
  },
};
// 🐢 海龜：兩塊前鰭好似翼咁大力撥、成隻升高轉一個圈
M['Sea Turtle'] = {
  dur: 3.0,
  sig(R, t, k, p) {
    R.body.position.y += k * 0.35;
    R.body.rotation.y += ramp(p, 0.2, 0.85) * TAU;
    R.body.rotation.z += sin(p * TAU) * 0.15 * k;
    for (const [n, s] of [['FL', -1], ['FR', 1]]) if (R['flip' + n]) R['flip' + n].rotation.z += s * sin(t * 7) * 0.6 * k;
    if (R.head) R.head.rotation.x += k * 0.25;
  },
};
// 🦈 鯨鯊：企直身喺水入面「飲」嘢（真鯨鯊會直直咁濾食）
M['Whale Shark'] = {
  dur: 3.6, fidgets: BIG,
  sig(R, t, k, p) {
    R.body.rotation.x += k * 0.95;
    R.body.position.y += k * (0.6 + sin(t * 3) * 0.12);
    if (R.head) R.head.rotation.x += k * sin(t * 5) * 0.06;
  },
};
// 🧜 儒艮：低頭食海草（個大鼻郁下郁下咁咬），食完抬頭
M.Dugong = {
  dur: 3.4, fidgets: BIG,
  sig(R, t, k, p) {
    const graze = hold(p, 0.08, 0.75);
    R.body.rotation.x -= graze * 0.45;
    R.body.position.y -= graze * 0.15;
    if (R.snout) R.snout.rotation.x += graze * sin(t * 12) * 0.18;
    R.body.rotation.x += win(p, 0.75, 0.98) * 0.25;
    R.body.rotation.z += win(p, 0.75, 0.98) * 0.3;
  },
};

// ---------- 🦜 Biome 3 雀（birdie）----------
// 飛緊嘅時候：全部做一個 barrel roll；企定先做自己嗰款
const birdSig = (ground) => (R, t, k, p, info) => {
  if (R.g.userData.flying) {
    if (R.torso) R.torso.rotation.z += ramp(p, 0.2, 0.8) * TAU;
    return;
  }
  ground(R, t, k, p, info);
};
// Spix's Macaw：點頭跳舞（鸚鵡最鍾意）
M["Spix's Macaw"] = {
  dur: 3.0,
  sig: birdSig((R, t, k, p) => {
    if (R.torso) R.torso.rotation.z += sin(t * 8) * 0.18 * k;
    if (R.head) R.head.rotation.x += Math.abs(sin(t * 8)) * 0.45 * k;
    R.body.position.x += sin(t * 4) * 0.12 * k;
    spread(R, bounces(p, 0.3, 0.7, 2) * 0.6, 0.5);
    if (R.legL) R.legL.rotation.z += Math.max(0, sin(t * 4)) * 0.3 * k;
    if (R.legR) R.legR.rotation.z -= Math.max(0, -sin(t * 4)) * 0.3 * k;
  }),
};
// 菲律賓鷹：開晒對大翼、豎起毛冠、仰頭大叫
M['Philippine Eagle'] = {
  dur: 3.2,
  sig: birdSig((R, t, k, p) => {
    spread(R, k, 1.3, sin(t * 3) * 0.08 * k);
    R.all('crest').forEach((c) => (c.rotation.x -= k * 0.5));
    if (R.head) R.head.rotation.x += win(p, 0.35, 0.8) * 0.45;
    if (R.torso) R.torso.rotation.x += k * 0.15;
  }),
};
// 鴞鸚鵡：「Boom！」脹大個心口、一下下低頭發出好低沉嘅聲（真嘅雄性會咁叫）
M.Kakapo = {
  dur: 3.4,
  sig: birdSig((R, t, k, p) => {
    const boom = bounces(p, 0.15, 0.9, 3);
    if (R.torso) {
      R.torso.scale.multiplyScalar(1 + 0.12 * k + 0.1 * boom);
      R.torso.rotation.x -= boom * 0.25;
    }
    if (R.head) R.head.rotation.x -= boom * 0.3;
    spread(R, k * 0.3, 0.4);
  }),
};
// 紫藍金剛鸚鵡：用隻腳揸住粒果仁，低頭咬
M['Hyacinth Macaw'] = {
  dur: 3.2,
  sig: birdSig((R, t, k, p) => {
    if (R.torso) R.torso.rotation.x += k * 0.3; // 挨後少少，隻腳舉到前面
    if (R.legL) {
      R.legL.rotation.x += k * 1.5;
      R.legL.position.y += k * 0.3;
      R.legL.position.z -= k * 0.22;
    }
    if (R.head) R.head.rotation.x -= k * (0.75 + Math.abs(sin(t * 9)) * 0.25);
    R.body.position.x -= k * 0.05;
  }),
};
// 太陽鸚哥：拍翼彈下彈下、個頭左右擰（扭計／開心舞）
M['Sun Conure'] = {
  dur: 2.6,
  sig: birdSig((R, t, k, p) => {
    spread(R, k * 0.8, 0.6, sin(t * 22) * 0.35 * k);
    R.body.position.y += bounces(p, 0.1, 0.9, 4) * 0.18;
    if (R.head) R.head.rotation.y += sin(t * 10) * 0.6 * k;
  }),
};
// 加州神鷲：開晒對翼曬太陽（真神鷲會咁企好耐）
M['California Condor'] = {
  dur: 3.8,
  sig: birdSig((R, t, k, p) => {
    spread(R, k, 0.35, sin(t * 1.6) * 0.04 * k);
    R.body.rotation.y += sin(p * TAU) * 0.5 * k;
    if (R.head) R.head.rotation.x += k * 0.2;
  }),
};
// 長冠八哥：豎起頭冠、彎腰鞠兩個躬
M['Bali Myna'] = {
  dur: 2.8,
  sig: birdSig((R, t, k, p) => {
    R.all('crest').forEach((c) => (c.rotation.x -= k * 0.7));
    const bow = bounces(p, 0.2, 0.85, 2);
    if (R.torso) R.torso.rotation.x -= bow * 0.55;
    if (R.head) R.head.rotation.x -= bow * 0.2;
    spread(R, bow * 0.4, 0.3);
  }),
};

// ---------- ❄️ Biome 4 北極 ----------
// 🐻‍❄️ 北極熊：企起身、雙手張開、仰頭大吼
M['Polar Bear'] = {
  dur: 3.4, fidgets: BIG,
  sig(R, t, k, p) {
    rear(R, 1.2 * k, 0.75);
    for (const [l, s] of [[R.legFL, 1], [R.legFR, -1]]) if (l) {
      l.rotation.x += k * 0.5;
      l.rotation.z += s * k * (0.55 + sin(t * 3) * 0.08);
    }
    const roar = win(p, 0.4, 0.85);
    R.neck.rotation.x += roar * 0.45;
    if (R.head) {
      R.head.rotation.z += roar * sin(t * 30) * 0.06;
      R.head.scale.multiplyScalar(1 + roar * 0.08);
    }
  },
};
// 一角鯨：打直條牙、成條身好似鑽咁轉兩個圈
M.Narwhal = {
  dur: 2.8,
  sig(R, t, k, p) {
    R.body.rotation.x += k * 0.35;
    R.body.position.y += k * 0.4;
    R.body.rotation.z += ramp(p, 0.15, 0.85) * TAU * 2;
  },
};
// 白鯨：點頭、左右擰頭（白鯨條頸識轉！）、再打側身打招呼
M['Beluga Whale'] = {
  dur: 3.2,
  setup(R) {
    addSpout(R, 0, 0.58, -1.15, 0.9);
  },
  sig(R, t, k, p) {
    if (R.head) {
      R.head.rotation.y += sin(ramp(p, 0, 0.55) * PI * 3) * 0.4 * k;
      R.head.rotation.x += Math.abs(sin(ramp(p, 0, 0.55) * PI * 4)) * 0.18 * k;
    }
    R.body.rotation.z += win(p, 0.55, 0.95) * 1.1;
    const sp = R.spout;
    if (sp) sp.scale.addScalar(win(p, 0.6, 0.9) * 0.8);
  },
};
// 環斑海豹：反轉身肚皮向天、拍拍手
M['Ringed Seal'] = {
  dur: 3.0,
  sig(R, t, k, p) {
    const roll = hold(p, 0.1, 0.85, 0.18);
    R.body.rotation.z += roll * 2.6;
    R.body.position.y += roll * 0.35;
    for (const [n, s] of [['L', -1], ['R', 1]]) if (R['flipper' + n]) R['flipper' + n].rotation.z += s * roll * (0.6 + sin(t * 14) * 0.5);
    if (R.tail0) R.tail0.rotation.x += roll * sin(t * 7) * 0.4;
  },
};
// 帝企鵝：伏低用個肚皮滑雪
M['Emperor Penguin'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    const lie = hold(p, 0.08, 0.88, 0.16);
    rotX(R.body, -1.35 * lie, 0.0, -0.2);
    R.body.position.y += lie * 0.42;
    R.body.position.z -= win(p, 0.15, 0.88) * 1.3;
    for (const n of ['L', 'R']) if (R['wing' + n]) R['wing' + n].rotation.x += lie * 0.9;
    if (R.legL) R.legL.rotation.x -= lie * (0.8 + sin(t * 12) * 0.3);
    if (R.legR) R.legR.rotation.x -= lie * (0.8 - sin(t * 12) * 0.3);
    if (R.head) R.head.rotation.x += lie * 0.9;
  },
};
// 北極狐：「捉老鼠」—— 伏低、彈高、個頭插落雪度，再彈返出嚟
M['Arctic Fox'] = {
  dur: 2.8,
  sig(R, t, k, p) {
    crouch(R, hold(p, 0.02, 0.26, 0.08));
    const up = win(p, 0.24, 0.6);
    R.body.position.y += up * 1.0;
    R.body.position.z -= ramp(p, 0.24, 0.6) * 0.5 * hold(p, 0.2, 0.95);
    const dive = hold(p, 0.42, 0.85, 0.08);
    rotX(R.body, -1.1 * dive, 0.6, -0.5);
    R.body.position.y -= dive * 0.25;
    R.neck.rotation.x -= dive * 0.4;
    tailCurl(R, -0.25 * dive);
    R.tail.forEach((s) => (s.rotation.y += sin(t * 14) * 0.2 * dive));
  },
};
// 馴鹿：甩鹿角、跺前腳
M.Caribou = {
  dur: 3.2, fidgets: BIG,
  sig(R, t, k, p) {
    R.neck.rotation.z += sin(ramp(p, 0.05, 0.6) * PI * 4) * 0.3 * k;
    R.neck.rotation.x -= k * 0.25;
    const st = bounces(p, 0.55, 0.95, 3);
    if (R.legFL) R.legFL.rotation.x += st * 0.6;
    if (R.kneeFL) R.kneeFL.rotation.x += st * 0.8;
  },
};
// 雪鴞：個頭轉一個圈
M['Snowy Owl'] = {
  dur: 2.6,
  sig: birdSig((R, t, k, p) => {
    if (R.head) R.head.rotation.y += ramp(p, 0.1, 0.85) * TAU;
    R.eyes.forEach((e) => e.scale.multiplyScalar(1 + win(p, 0.4, 0.6) * 0.25));
    spread(R, win(p, 0.85, 1) * 0.5, 0.5);
  }),
};
// 海象：前身撐起、仰頭甩長牙大叫
M.Walrus = {
  dur: 3.2, fidgets: BIG,
  sig(R, t, k, p) {
    rotX(R.body, 0.3 * k, 0, 0.3);
    R.neck.rotation.x += k * 0.45;
    if (R.head) R.head.rotation.z += sin(t * 8) * 0.12 * win(p, 0.3, 0.9);
    for (const [n, s] of [['L', -1], ['R', 1]]) if (R['flipper' + n]) R['flipper' + n].rotation.z += s * k * (0.4 + sin(t * 10) * 0.3);
  },
};
// 北極海鸚：好快咁拍翼、彈彈下
M['Atlantic Puffin'] = {
  dur: 2.4,
  sig: birdSig((R, t, k, p) => {
    spread(R, k, 0.8, sin(t * 30) * 0.4 * k);
    R.body.position.y += bounces(p, 0.1, 0.9, 3) * 0.2;
    if (R.head) R.head.rotation.x += sin(t * 12) * 0.12 * k;
  }),
};

// ---------- 🌴 Biome 5 熱帶雨林 ----------
// 🐆 遠東豹：企起身喺「樹幹」度磨爪
M['Amur Leopard'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    rear(R, 0.95 * k, 0.6);
    const sc = hold(p, 0.15, 0.85);
    if (R.legFL) R.legFL.rotation.x += k * 0.9 + sc * sin(t * 9) * 0.45;
    if (R.legFR) R.legFR.rotation.x += k * 0.9 - sc * sin(t * 9) * 0.45;
    tailCurl(R, -0.08 * k, 2);
    R.tail.forEach((s, i) => (s.rotation.y += sin(t * 5 - i * 0.5) * 0.15 * k));
  },
};
// 🐅 蘇門答臘虎：伏低扭屁股、飛撲出去、落地大吼
M['Sumatran Tiger'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    const c = hold(p, 0.02, 0.38, 0.1);
    crouch(R, c, 0.3);
    R.body.rotation.z += c * sin(t * 16) * 0.05;
    const jump = win(p, 0.36, 0.64);
    R.body.position.y += jump * 0.7;
    R.body.position.z -= ramp(p, 0.36, 0.64) * 1.6 * hold(p, 0.3, 0.98, 0.1);
    R.body.rotation.x += jump * sin(ramp(p, 0.36, 0.64) * PI * 2) * 0.25;
    if (R.legFL) R.legFL.rotation.x += jump * 1.0;
    if (R.legFR) R.legFR.rotation.x += jump * 1.0;
    if (R.legBL) R.legBL.rotation.x -= jump * 0.8;
    if (R.legBR) R.legBR.rotation.x -= jump * 0.8;
    const roar = win(p, 0.66, 0.95);
    R.neck.rotation.x += roar * 0.4;
    if (R.head) R.head.scale.multiplyScalar(1 + roar * 0.08);
    tailCurl(R, -0.08 * jump, 1);
  },
};
// 🦧 蘇門答臘猩猩：坐直、兩條長手打大圈咁甩
M['Sumatran Orangutan'] = {
  dur: 3.4,
  sig(R, t, k, p) {
    rear(R, 0.75 * k, 0.6);
    const sw = ramp(p, 0.12, 0.88) * TAU * 2;
    if (R.legFL) {
      R.legFL.rotation.x += k * (1.2 + sin(sw) * 1.2);
      R.legFL.rotation.z += k * (0.5 + cos(sw) * 0.35);
    }
    if (R.legFR) {
      R.legFR.rotation.x += k * (1.2 + sin(sw + PI) * 1.2);
      R.legFR.rotation.z -= k * (0.5 + cos(sw + PI) * 0.35);
    }
    R.body.rotation.z += sin(sw) * 0.08 * k;
  },
};
// 🦧 婆羅洲猩猩：坐直、隻手放喺嘴邊「長叫」（long call），個頭仰起
M['Bornean Orangutan'] = {
  dur: 3.6,
  sig(R, t, k, p) {
    rear(R, 0.75 * k, 0.4);
    if (R.legFR) {
      R.legFR.rotation.x += k * 2.1;
      R.legFR.rotation.z += k * 0.45;
    }
    if (R.kneeFR) R.kneeFR.rotation.x -= k * 1.2;
    R.neck.rotation.x += win(p, 0.2, 0.9) * (0.35 + sin(t * 6) * 0.05);
    R.body.rotation.y += sin(p * TAU) * 0.15 * k;
  },
};
// 🦍 山地大猩猩：企起身捶心口
M['Mountain Gorilla'] = {
  dur: 3.0, fidgets: BIG,
  sig(R, t, k, p) {
    rear(R, 0.85 * k, 0.6);
    const beat = hold(p, 0.18, 0.88);
    const b = sin(t * 20);
    for (const [l, kn, s, ph] of [[R.legFL, R.kneeFL, -1, 0], [R.legFR, R.kneeFR, 1, PI]]) if (l) {
      l.rotation.x += k * 1.25 + beat * Math.max(0, sin(t * 20 + ph)) * 0.35;
      l.rotation.z -= s * k * 0.35;
      if (kn) kn.rotation.x -= k * 1.1;
    }
    R.body.position.y += beat * Math.abs(b) * 0.03;
    R.neck.rotation.x += beat * 0.2;
  },
};
// 🦏 爪哇犀牛：瞓低喺泥漿度左右碌（真犀牛會咁防曬防蚊）
const wallow = (R, t, k, p) => {
  const lie = hold(p, 0.08, 0.9, 0.15);
  R.body.position.y -= lie * 0.45;
  R.legs.forEach((l, i) => (l.rotation.x += lie * (i < 2 ? -1.1 : 1.1)));
  R.body.rotation.z += lie * sin(ramp(p, 0.15, 0.85) * PI * 3) * 0.35;
  R.neck.rotation.x += lie * 0.1;
  eyesShut(R, win(p, 0.3, 0.75));
};
M['Javan Rhino'] = { dur: 3.6, fidgets: BIG, sig: wallow };
// 🦏 蘇門答臘犀牛（有毛）：好似狗咁甩水
M['Sumatran Rhino'] = {
  dur: 2.4, fidgets: BIG,
  sig(R, t, k, p) {
    const sh = win(p, 0.1, 0.9) * (1 - ramp(p, 0.5, 0.9) * 0.6);
    R.body.rotation.z += sin(t * 26) * 0.12 * sh;
    R.neck.rotation.z -= sin(t * 26) * 0.25 * sh;
    R.ears.forEach((e, i) => (e.rotation.z += (i ? -1 : 1) * sin(t * 30) * 0.5 * sh));
    if (R.tail0) R.tail0.rotation.y += sin(t * 30) * 0.6 * sh;
  },
};
// 🐐 中南大羚：低頭展示兩隻長角、左右擺、跳一下
M.Saola = {
  dur: 3.0,
  sig(R, t, k, p) {
    R.neck.rotation.x -= hold(p, 0.05, 0.7) * 0.45;
    R.neck.rotation.y += sin(ramp(p, 0.1, 0.7) * PI * 3) * 0.35 * k;
    R.body.position.y += win(p, 0.72, 0.92) * 0.45;
    R.legs.forEach((l, i) => (l.rotation.x += win(p, 0.72, 0.92) * (i < 2 ? 0.6 : -0.5)));
  },
};
// 🦔 穿山甲：捲埋做一粒波向前碌（真穿山甲遇到危險會捲埋）
M.Pangolin = {
  dur: 3.6,
  sig(R, t, k, p) {
    const curl = hold(p, 0.05, 0.92, 0.14);
    R.neck.rotation.x -= curl * 1.3;
    R.tail.forEach((s, i) => (s.rotation.x -= curl * (i === 0 ? 0.9 : 0.75)));
    R.legs.forEach((l, i) => (l.rotation.x += curl * (i < 2 ? -0.9 : 0.9)));
    R.body.position.y += curl * 0.15;
    const roll = ramp(p, 0.22, 0.8);
    rotX(R.body, -roll * TAU, 0.42, 0);
    R.body.position.z -= win(p, 0.22, 0.95) * 0.9;
  },
};
// 🐒 懶猴：好慢咁舉高雙手放喺頭頂（真懶猴嘅防衛姿勢），左右搖
M['Slow Loris'] = {
  dur: 4.0,
  sig(R, t, k, p) {
    rear(R, 0.95 * k, 0.75);
    for (const [l, s] of [[R.legFL, -1], [R.legFR, 1]]) if (l) {
      l.rotation.x += k * 2.3;
      l.rotation.z += s * -k * 0.25;
    }
    for (const kn of [R.kneeFL, R.kneeFR]) if (kn) kn.rotation.x -= k * 1.3;
    R.body.rotation.z += sin(t * 1.6) * 0.1 * k;
  },
};

// ---------- 🏔️ Biome 6 高山 ----------
// 雪豹：跳起、條超長尾喺半空捲成一個圈，落地條尾圍住自己
M['Snow Leopard'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    crouch(R, hold(p, 0.02, 0.22, 0.08), 0.25);
    const air = win(p, 0.2, 0.55);
    R.body.position.y += air * 1.1;
    R.legs.forEach((l, i) => (l.rotation.x += air * (i < 2 ? 0.9 : -0.8)));
    const curl = hold(p, 0.25, 0.95, 0.15);
    R.tail.forEach((s, i) => {
      s.rotation.x -= curl * air * 0.35;
      s.rotation.y += curl * (1 - air) * 0.32;
    });
  },
};
// 🐻 眼鏡熊：坐低，兩隻手輪流攞嘢放入口食
M['Andean Bear'] = {
  dur: 3.4,
  sig(R, t, k, p) {
    rear(R, 0.9 * k, 0.7);
    R.body.position.y -= k * 0.12;
    const eat = hold(p, 0.18, 0.88);
    const a = Math.max(0, sin(t * 6));
    const b = Math.max(0, -sin(t * 6));
    if (R.legFL) R.legFL.rotation.x += k * 0.8 + eat * a * 0.9;
    if (R.legFR) R.legFR.rotation.x += k * 0.8 + eat * b * 0.9;
    for (const kn of [R.kneeFL, R.kneeFR]) if (kn) kn.rotation.x -= k * 0.8;
    if (R.head) R.head.rotation.x -= eat * Math.abs(sin(t * 6)) * 0.12;
  },
};
// 🐺 埃塞俄比亞狼：坐低仰頭嗥
M['Ethiopian Wolf'] = {
  dur: 3.2,
  sig(R, t, k, p) {
    rear(R, 0.45 * k, 0.2);
    R.body.position.y -= k * 0.12;
    const howl = win(p, 0.2, 0.92);
    R.neck.rotation.x += howl * (0.85 + sin(t * 9) * 0.04);
    if (R.legBL) R.legBL.rotation.x -= k * 0.5;
    if (R.legBR) R.legBR.rotation.x -= k * 0.5;
    R.ears.forEach((e) => (e.rotation.x -= howl * 0.2));
  },
};
// 🐭 山地侏儒袋貂：捲埋做一粒瞓一陣（冬眠），醒返伸懶腰
M['Mountain Pygmy Possum'] = {
  dur: 3.8,
  sig(R, t, k, p) {
    const sl = hold(p, 0.05, 0.72, 0.12);
    R.neck.rotation.x -= sl * 0.8;
    R.tail.forEach((s) => (s.rotation.y += sl * 0.45));
    R.legs.forEach((l, i) => (l.rotation.x += sl * (i < 2 ? -0.7 : 0.7)));
    R.body.position.y -= sl * 0.08;
    R.body.scale.multiplyScalar(1 + sl * sin(t * 2.5) * 0.03);
    eyesShut(R, sl);
    const st = win(p, 0.72, 0.98);
    R.body.position.z -= st * 0.1;
    if (R.legFL) R.legFL.rotation.x += st * 0.9;
    if (R.legFR) R.legFR.rotation.x += st * 0.9;
    R.neck.rotation.x += st * 0.4;
  },
};
// 🐒 川金絲猴：企起身跳高高、雙手舉起
M['Golden Snub-nosed Monkey'] = {
  dur: 3.0,
  sig(R, t, k, p) {
    rear(R, 0.85 * k, 0.6);
    const j = bounces(p, 0.2, 0.85, 2);
    R.body.position.y += j * 0.5;
    for (const [l, s] of [[R.legFL, 1], [R.legFR, -1]]) if (l) {
      l.rotation.x += k * (1.6 + j * 0.6);
      l.rotation.z += s * k * (0.4 + j * 0.4);
    }
    tailCurl(R, -0.1 * j, 1);
  },
};
// 🐂 羚牛：後腳企起身伸長個頸食高處啲葉（真羚牛會咁！）
M.Takin = {
  dur: 3.6, fidgets: BIG,
  sig(R, t, k, p) {
    rear(R, 0.95 * k, 0.85);
    R.neck.rotation.x += hold(p, 0.25, 0.85) * 0.3;
    if (R.head) R.head.rotation.x += hold(p, 0.3, 0.85) * sin(t * 8) * 0.08;
    if (R.legFL) R.legFL.rotation.x += k * 0.6;
    if (R.legFR) R.legFR.rotation.x += k * 0.6;
  },
};
// 🐀 比利牛斯山鼴：插個頭落水搵食，條喇叭鼻狂郁，再抬頭打乞嗤
M['Pyrenean Desman'] = {
  dur: 2.8,
  sig(R, t, k, p) {
    const dive = hold(p, 0.05, 0.7);
    rotX(R.body, -0.4 * dive, 0.2, 0.3);
    if (R.trunk) {
      R.trunk.rotation.y += dive * sin(t * 22) * 0.4;
      R.trunk.rotation.x += dive * sin(t * 17) * 0.3;
    }
    if (R.legFL) R.legFL.rotation.x += dive * sin(t * 14) * 0.5;
    if (R.legFR) R.legFR.rotation.x -= dive * sin(t * 14) * 0.5;
    const sn = win(p, 0.75, 0.88);
    R.neck.rotation.x += sn * 0.5 - win(p, 0.88, 0.96) * 0.4;
  },
};
// 🦌 麝：硬腳彈彈跳（pronk）三下
M['Himalayan Musk Deer'] = {
  dur: 2.4,
  sig(R, t, k, p) {
    const j = bounces(p, 0.1, 0.9, 3);
    R.body.position.y += j * 0.55;
    R.legs.forEach((l, i) => {
      l.rotation.x += j * (i < 2 ? -0.15 : 0.15);
      l.rotation.z += j * (i % 2 ? -0.12 : 0.12);
    });
    R.knees.forEach((kn) => (kn.rotation.x -= kn.rotation.x * k));
    R.neck.rotation.x += j * 0.15;
  },
};
// 🐈 南美山貓：坐低、舉隻爪撥空中嘅「蝴蝶」，個頭跟住望
M['Andean Cat'] = {
  dur: 3.0,
  sig(R, t, k, p) {
    rear(R, 0.55 * k, 0.1);
    const bat = hold(p, 0.15, 0.85);
    if (R.legFR) R.legFR.rotation.x += k * 0.6 + bat * (0.7 + sin(t * 11) * 0.6);
    R.neck.rotation.x += bat * (0.35 + sin(t * 2.5) * 0.15);
    R.neck.rotation.y += bat * sin(t * 2.5) * 0.4;
    tailCurl(R, -0.06 * k, 3);
  },
};
// 🐇 火山兔：開心「binky」—— 彈起半空扭身踢腳
M['Volcano Rabbit'] = {
  dur: 2.2, gait: 'hop',
  sig(R, t, k, p) {
    const j = win(p, 0.12, 0.5) + win(p, 0.55, 0.9) * 0.8;
    R.body.position.y += j * 0.5;
    R.body.rotation.y += win(p, 0.12, 0.5) * 0.8 - win(p, 0.55, 0.9) * 0.8;
    R.body.rotation.z += win(p, 0.12, 0.5) * 0.3 - win(p, 0.55, 0.9) * 0.3;
    if (R.legBL) R.legBL.rotation.x -= j * 0.9;
    if (R.legBR) R.legBR.rotation.x -= j * 0.9;
    R.ears.forEach((e, i) => (e.rotation.z += (i ? -1 : 1) * j * 0.4));
  },
};

export const BIOME_MOVES = M;

export function biomeMoves(name, g) {
  const c = M[name];
  const ud = g?.userData;
  if (!c || !ud || typeof ud.animate !== 'function' || ud.signature) return g;
  let R = rig(g);
  if (c.setup) {
    c.setup(R);
    R = rig(g); // setup 加咗新轉軸（例如噴水柱）→ 再搵一次
  }
  snapshot(R);
  if (c.gait) ud.gait = c.gait;
  if (c.fidgets) ud.fidgets = c.fidgets;
  ud.specialDur = c.dur || 3.2;
  ud.signature = true;
  const orig = ud.animate;
  let dirty = false;
  ud.animate = (t, moving = 0, info) => {
    const p = specialP(info);
    const j = c.jump ? jumpOf(info) : 0;
    const act = p >= 0 || j > 0;
    if (dirty || act) restore(R);
    orig(t, moving, info);
    dirty = act;
    if (p >= 0) c.sig(R, t, specialK(info), p, info);
    if (j > 0) c.jump(R, j, t, info);
  };
  return g;
}
