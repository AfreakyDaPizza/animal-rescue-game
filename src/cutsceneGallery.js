// 🎬 Cutscene Gallery（Issue #39，小朋友 2026-12-15：「give cutscenes in AP」= 喺 🔐 控制面板睇晒所有短片）
// 控制面板有個 🎬 Cutscenes 分頁：每段短片一粒 ▶️ Play（emoji + 名 + 一句講咩）
// 「預覽」規則：
//   - 唔改進度、唔俾獎：播之前影低成個 state（JSON），播完逐格還原（喺原本個 object 入面改，唔換 reference）
//   - 播完擺返玩家原位（位置 + 高度 + 鏡頭方向）
//   - 撳 Play 先閂面板；每段片照舊可以跳過（⏭／撳任何掣）
//   - 要另一個 scene 嘅（Krampus' Dimension 等）列出嚟但係灰色，寫清楚點解
// 用法（main.js）：
//   const gallery = createCutsceneGallery({ state, save, popup, closePanel, unlock, resume, saveSpot, restoreSpot, busy })
//   gallery.add({ id, group, emoji, name, desc, play: (done) => bool, why: () => '' | '原因（唔播得）', seen: () => bool })
//   play(done)：開始播；播完（或者跳過）一定要叫 done()；回傳 false = 播唔到（gallery 會即刻還原）
// 測試：game.gallery.play(id)、game.gallery.list()、game.gallery.running

import { adminExtras } from './adminPanel.js';

// 分組（控制面板順序）
export const GALLERY_GROUPS = [
  ['story', '🌟 Story'],
  ['news', '📣 Announcements'],
  ['events', '🎉 Events and secrets'],
  ['aa', '📢 Admin Abuse'],
  ['fx', '✨ Pet effects'],
  ['away', '🚪 Only in other worlds'],
];

// 還原 state：逐格比較，淨係改咗嘅先改返（object／同長度 array 入面再逐格比較 → 其他模組手上嘅 reference 唔會斷）
function restoreInto(target, snap, path, changed) {
  for (const k of Object.keys(target)) {
    if (!(k in snap)) {
      delete target[k];
      changed.push(path + k);
    }
  }
  for (const k of Object.keys(snap)) {
    const a = target[k];
    const b = snap[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    changed.push(path + k);
    const objA = a && typeof a === 'object';
    const objB = b && typeof b === 'object';
    if (objA && objB && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length)) restoreInto(a, b, `${path}${k}.`, []);
    else target[k] = b;
  }
}

export function createCutsceneGallery(ctx) {
  const { state, save, popup = () => {} } = ctx;
  const entries = [];
  let running = null;

  function play(id) {
    const e = entries.find((x) => x.id === id);
    if (!e) return false;
    const why = e.why?.();
    if (why) {
      popup(`🎬 ${why}`);
      return false;
    }
    if (running || ctx.busy?.()) {
      popup('🎬 Wait! Something else is playing right now.');
      return false;
    }
    const snap = JSON.parse(JSON.stringify(state));
    const spot = ctx.saveSpot();
    ctx.closePanel?.();
    ctx.unlock?.();
    running = id;
    let ended = false;
    const done = () => {
      if (ended) return;
      ended = true;
      running = null;
      const changed = [];
      restoreInto(state, snap, '', changed);
      if (changed.length) {
        if (import.meta.env.DEV) console.info('🎬 cutscene preview put back:', id, changed.join(', '));
        save();
      }
      ctx.restoreSpot(spot);
      e.after?.();
      ctx.resume?.();
    };
    try {
      if (e.play(done) === false) {
        done();
        popup('🎬 That cutscene cannot play right now.');
      }
    } catch (err) {
      console.warn('cutscene preview failed', id, err);
      done();
    }
    return true;
  }

  const api = {
    add(e) {
      entries.push(e);
    },
    list: () => entries.map((e) => ({ id: e.id, group: e.group, emoji: e.emoji, name: e.name, desc: e.desc, why: e.why?.() || '', seen: e.seen?.() ?? null, away: !e.play })),
    play,
    groups: GALLERY_GROUPS,
    get running() {
      return running;
    },
  };
  adminExtras.gallery = api;
  return api;
}
