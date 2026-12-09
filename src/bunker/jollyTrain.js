// 🚂 JOLLY TRAIN（Issue #33：「there will be a jolly train instead of the holly train … arrives each quarter :25 - 50」）
// Christmas Square 東邊車站（JOLLY_STATION，src/hubShape.js；車站樣借用 hollyStation.js），每個鐘 :25 到站、:50 開走
// 到站嗰陣喺月台撳 E → 🚂 去 ❄️ Snowy Bunker（bunker.enter()）
// 測試：game.jolly.force = true（一直喺度）
// 用法（main.js）：const jolly = createJollyTrain({ winter, bunker, announce, play }); jolly.update(dt); jolly.interaction(pos)

import { JOLLY_STATION } from '../hubShape.js';

export const JOLLY_FROM = 25; // 分
export const JOLLY_TO = 50;

const pad = (n) => String(Math.floor(n)).padStart(2, '0');
const mmss = (s) => `${pad(Math.max(0, s) / 60)}:${pad(Math.max(0, s) % 60)}`;

export function jollyStatus(now = Date.now(), force = false) {
  const d = new Date(now);
  const min = d.getMinutes() + d.getSeconds() / 60;
  const open = force || (min >= JOLLY_FROM && min < JOLLY_TO);
  const left = open ? (force ? 99 * 60 : (JOLLY_TO - min) * 60) : 0;
  const nextD = new Date(now);
  nextD.setSeconds(0, 0);
  nextD.setMinutes(JOLLY_FROM);
  if (min >= JOLLY_FROM) nextD.setHours(nextD.getHours() + 1);
  return { open, left, next: nextD.getTime(), key: `${d.getHours()}` };
}
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); // 英文時間（Issue #38）

export function createJollyTrain({ winter, bunker, announce, play }) {
  const J = { force: false };
  let wasOpen = null;
  let announced = null;
  let boardT = 0;
  J.status = () => jollyStatus(Date.now(), J.force);
  J.update = (dt) => {
    const st = winter.art?.hub?.jolly;
    const ts = J.status();
    if (st && wasOpen !== ts.open) {
      wasOpen = ts.open;
      st.setOpen(ts.open);
    }
    if (ts.open && announced !== ts.key && !J.force) {
      announced = ts.key;
      if (ts.left > (JOLLY_TO - JOLLY_FROM) * 60 - 40) {
        announce('🚂 The JOLLY TRAIN is here! Ride it to the ❄️ SNOWY BUNKER (Christmas Square, east side)');
        play('whistle');
      }
    }
    boardT -= dt;
    if (st && boardT <= 0) {
      boardT = 0.5;
      st.setDepartures({ open: ts.open, left: ts.open ? mmss(ts.left) : mmss((ts.next - Date.now()) / 1000), next: ts.open ? ':50' : clock(ts.next) });
    }
  };
  J.interaction = (pos) => {
    const st = winter.art?.hub?.jolly;
    if (!st) return null;
    if (Math.hypot(pos.x - JOLLY_STATION.platformX, pos.z - JOLLY_STATION.boardZ) > 5) return null;
    const ts = J.status();
    if (!ts.open) return { prompt: `🚂 The Jolly Train comes at :${JOLLY_FROM} (${clock(ts.next)}) • to the ❄️ Snowy Bunker` };
    if (!st.isHere()) return { prompt: '🚂 The Jolly Train is pulling in…' };
    return { prompt: `<kbd>E</kbd> 🚂 Board the JOLLY TRAIN → ❄️ Snowy Bunker (leaves in ${mmss(ts.left)})`, action: () => bunker.enter() };
  };
  return J;
}
