// ❄️ Admin Abuse：Ice Forge 導賞短片（Issue #39，小朋友：「icky forge is mention3d and shown cutscene in admin abuse」）
// 12-13 劇本 act 'forgeTour'（at 150）：Afreaky 喺 Hub 嘅 Ice Forge 門口講「Let me show you the ICE FORGE!」
//   → 鏡頭入大廳（runeForgeHall.js）：Rune Giant 打鐵砧（火花、大力一下）→ 冰火爐 + Sacrifice Anvil → 幾隻 Mini Rune Golem 行嚟行去 / 飛
//   → 高鏡頭 + Afreaky 講晒全部玩法（Rune Giant、Anvil、Golems、🌌 Rune Sky :50）
// 約 25 秒，⏭ Skip；播緊 AA 個鐘停（hold）；完咗將玩家擺返原位（位置 + 鏡頭方向 + 跳緊嘅狀態全部存低再還原）
// 用法（main.js）：const forgeTour = createAaForgeTour({ scene, camera, player, play, hold, hall, busy })
//   handler：forgeTour.run(step, aa.elapsed())；ready：forgeTour.ready(step, aa.elapsed())
// 測試（DEV）：game.forgeTour()
import * as THREE from 'three';
import { playMovie, once, shake as movieShake } from './movie.js';
import { buildPizza } from './snowBoss.js';
import { buildGolem } from './runeGolems.js';
import { state, save } from './state.js';
import { FORGE_HALL as H, GIANT_ANVIL, SACRIFICE_SPOT } from './runeForgeShape.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L = (x, y, z) => new THREE.Vector3(H.x + x, y, H.z + z); // 大廳本地座標 → 世界
const DOOR = { x: 0, z: 100.8 }; // Hub 嘅 ❄️ Ice Forge 大門（iceForge.js FRONT）
const LATE_LIMIT = 120; // 等得閒等咗超過 2 分鐘就唔播（太遲）
const GOLEM_IDS = ['icy-owl', 'copper-pebble', 'iron-knight', 'clay-mushroom', 'wood-crab'];

export function createAaForgeTour({ scene, camera, player, play = () => {}, hold = () => {}, hall = () => null, busy = () => false, doorShown = () => true }) {
  let cast = null;
  let running = false;
  function castMembers() {
    if (cast) return cast;
    const pizza = buildPizza();
    pizza.scale.setScalar(1.1);
    pizza.visible = false;
    scene.add(pizza);
    const golems = GOLEM_IDS.map((id, i) => {
      const g = buildGolem(id);
      g.scale.setScalar(0.9);
      g.visible = false;
      scene.add(g);
      return { g, i, fly: id.endsWith('owl') };
    });
    cast = { pizza, golems };
    return cast;
  }

  // 呢場 AA 播過未（reload 唔再播）
  const seen = () => !!state.aa?.forgeTour;
  const tooLate = (s, t) => t - s.at > LATE_LIMIT;

  function playTour(onDone) {
    if (running) return;
    running = true;
    const c = castMembers();
    // 💾 記低玩家：位置、鏡頭方向、跳緊／企喺邊
    const saved = {
      pos: camera.position.clone(),
      quat: camera.quaternion.clone(),
      feetY: player.feetY, vy: player.vy, grounded: player.grounded,
    };
    hold(true);
    // 第 1 段：Hub 有 Ice Forge（打贏實驗室之後先有）→ 喺 Hub 大門；未有 → 直接喺大廳入口
    const atDoor = doorShown();
    const pz = atDoor ? V(DOOR.x + 2.2, 0, DOOR.z - 4.2) : L(1.8, 0, 12.5); // Afreaky 企喺大門前面
    const shot1 = atDoor
      ? [0, 4.2, { p: V(DOOR.x + 5.5, 2.4, DOOR.z - 13), l: V(DOOR.x + 0.6, 2.6, DOOR.z - 1) }, { p: V(DOOR.x + 4.2, 2.2, DOOR.z - 10), l: V(DOOR.x + 0.4, 3.2, DOOR.z) }]
      : [0, 4.2, { p: L(5, 2.4, 4), l: L(1.6, 1.8, 12.5) }, { p: L(4, 2.2, 6.5), l: L(1.6, 1.9, 12.5) }];
    const doorLook = atDoor ? V(DOOR.x, 0, DOOR.z) : L(0, 0, -10);
    const H0 = hall();
    let struck = false;
    playMovie(camera, {
      length: 25,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        // 1. Hub：Ice Forge 大門 + Afreaky
        shot1,
        // 2. 入面：由門口推向 Rune Giant + 大鐵砧
        [4.2, 9, { p: L(0, 5.5, 15), l: L(0, 6, -10) }, { p: L(2.5, 4.2, 3), l: L(0, 4.5, -9) }],
        // 3. 鐵砧火花特寫
        [9, 12.5, { p: L(4.5, 2.6, GIANT_ANVIL.z - H.z + 4.5), l: L(0, 3.2, GIANT_ANVIL.z - H.z - 0.5) }, { p: L(3, 3.2, GIANT_ANVIL.z - H.z + 3.2), l: L(0, 3.8, GIANT_ANVIL.z - H.z - 1) }],
        // 4. 冰火爐 → Sacrifice Anvil（橫移）
        [12.5, 16.5, { p: L(6, 3.2, 7), l: L(H.w - 1.8, 2, -2.5) }, { p: L(6.5, 3, 8.5), l: L(SACRIFICE_SPOT.x - H.x, 2.4, SACRIFICE_SPOT.z - H.z) }],
        // 5. Mini Rune Golems + Golem 架
        [16.5, 20.5, { p: L(-3, 2.3, 9.5), l: L(-8, 1.2, 3) }, { p: L(-4.5, 2.6, 8.5), l: L(-11, 1.6, 2) }],
        // 6. 高鏡頭：成個大廳
        [20.5, 25, { p: L(0, 15, 15.5), l: L(0, 3, -6) }, { p: L(0, 12.5, 12), l: L(0, 4, -7) }],
      ],
      captions: [
        [0.2, '🍕 Afreaky: "Let me show you the ICE FORGE! ❄️"'],
        [4.4, '🗿 Inside lives the RUNE GIANT FORGER... BONK! BONK! on his giant anvil!'],
        [9.2, '🔨 Bring him runes and he forges new stuff for you!'],
        [12.7, '🔥 Ice fire forges... and the SACRIFICE ANVIL: send a pet back to nature for special GEARS!'],
        [16.7, '🗿 MINI RUNE GOLEMS! They follow you around and give you boosts!'],
        [20.7, '🍕 Afreaky: "Forge runes with the RUNE GIANT, sacrifice pets at the ANVIL for gears, collect MINI RUNE GOLEMS! The 🌌 RUNE SKY drops runes every hour at :50!"'],
      ],
      update(t, dt) {
        const tt = performance.now() / 1000;
        // 播片時 main.js 唔會 update 大廳（isPaused）→ 自己推：巨人打鐵、火花、爐火（同埋 visible 跟鏡頭）
        H0?.update(dt, tt, camera.position);
        // 🍕 Afreaky（淨係第 1 段）：彈下彈下，望住鏡頭，跟住轉身望大門
        c.pizza.visible = t < 4.2;
        if (c.pizza.visible) {
          c.pizza.position.set(pz.x, Math.abs(Math.sin(tt * 3)) * 0.12, pz.z);
          const look = t < 2.6 ? camera.position : doorLook;
          c.pizza.rotation.y = Math.atan2(look.x - pz.x, look.z - pz.z);
          if (once('hi')) play('pop');
        }
        // 🗿 Rune Giant 大力打一下（第 2 段尾）
        if (t > 6.6 && !struck) {
          struck = true;
          H0?.strike?.(() => movieShake(0.5));
        }
        // 🗿 Golems：喺大廳西邊行圈，貓頭鷹喺上面飛
        const inHall = t > 4.2 || !atDoor;
        for (const gm of c.golems) {
          gm.g.visible = inHall;
          if (!inHall) continue;
          const a = tt * (gm.fly ? 0.9 : 0.55) + gm.i * ((Math.PI * 2) / c.golems.length);
          const r = gm.fly ? 3.2 : 2.4;
          const x = H.x - 7.5 + Math.cos(a) * r;
          const z = H.z + 4 + Math.sin(a) * r;
          gm.g.position.set(x, gm.fly ? 2.6 + Math.sin(tt * 2 + gm.i) * 0.4 : 0, z);
          gm.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); // 行圈：面向前進方向
          gm.g.userData.animate?.(tt + gm.i * 0.7, 1);
        }
        if (t > 16.6 && once('golems')) play('pop');
        if (t > 20.6 && once('final')) play('tierUp');
      },
      onDone: () => {
        c.pizza.visible = false;
        for (const gm of c.golems) gm.g.visible = false;
        // ↩️ 擺返玩家原位（之前有 bug：片完卡咗喺 Hub 牆外）
        camera.position.copy(saved.pos);
        camera.quaternion.copy(saved.quat);
        camera.rotation.setFromQuaternion(saved.quat, 'YXZ');
        player.feetY = saved.feetY;
        player.vy = saved.vy ?? 0;
        player.grounded = saved.grounded ?? true;
        hold(false);
        running = false;
        onDone?.();
      },
    });
  }

  return {
    get running() { return running; },
    play: playTour,
    // AA handler：播過／太遲就唔播
    run(s, t) {
      if (seen() || tooLate(s, t)) return;
      if (state.aa) {
        state.aa.forgeTour = true;
        save();
      }
      playTour();
    },
    // 得閒先播（太遲／播過 → 即刻 ready，等 handler 自己跳過）
    ready: (s, t) => seen() || tooLate(s, t) || !busy(),
  };
}
