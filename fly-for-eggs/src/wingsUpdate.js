// 🐉☄️ Fly for Eggs：1 月 9 號「Wings + Trail」更新（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」）
// - 🪽 Lv11 Aurora Dragon + Lv12 Celestial Dragon 翼（data/balance.js WINGS，update: true；樣 src/celestialWings.js）
// - ✨ Starlight Comet Trail（FFE_TRAILS；樣 src/cometTrail.js）：飛／行嘅時候身後拖住
// 日期：WINGS_UPDATE_DATE（本地日期）；之前翼店／Trail 顯示「Coming January 9th」🔒。AP 可以提早開（state.wingsUpdateEarly）
// 用法（main.js）：const WU = createWingsUpdate(scene)；每格 WU.update(dt, time, P, camPos, show)
// 測試（console）：ffe.wingsUpdate.open() / lock() / status() / giveAll() / wear(11|12) / trail(true|false) / shop()

import * as THREE from 'three';
import { state } from './state.js';
import { WINGS, WINGS_UPDATE_DATE, FFE_TRAILS } from './data/balance.js';
import { createCometTrail } from '../../src/cometTrail.js';

export const localDate = (d = new Date()) => d.toLocaleDateString('en-CA');
export const wingsUpdateDateOpen = () => localDate() >= WINGS_UPDATE_DATE;
export const isWingsUpdateOpen = () => !!state.wingsUpdateEarly || wingsUpdateDateOpen();
export const findTrail = (id) => FFE_TRAILS.find((t) => t.id === id) || null;
// 呢樣嘢（翼／trail）而家鎖住未？
export const itemLocked = (item) => !!item?.update && !isWingsUpdateOpen();
export const COMING_TEXT = 'Coming January 9th';

export function createWingsUpdate(scene) {
  let trail = null;
  const anchor = new THREE.Vector3();
  const back = new THREE.Vector3();
  const api = {
    get trail() {
      return trail;
    },
    update(dt, time, P, camPos, show = true) {
      const on = findTrail(state.trail);
      const want = on && show && !itemLocked(on);
      if (want && !trail) trail = createCometTrail(scene, { life: 0.8, width: 0.75, spacing: 0.22 });
      if (!trail) return;
      // 由背脊後面出（翼中間）
      const yaw = P.tp?.bodyYaw ?? P.yaw ?? 0;
      back.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(0.55);
      anchor.set(P.pos.x + back.x, P.pos.y + 1.25, P.pos.z + back.z);
      trail.update(dt, time, anchor, !!want, camPos);
    },
    hide() {
      trail?.hide();
    },
  };
  return api;
}

// console 測試（ffe.wingsUpdate.*）：main.js 傳 refresh（換翼）+ 重畫面板
export function wingsUpdateDebug({ refreshWings, renderPanel, toast, openShop }) {
  const redo = () => {
    refreshWings?.();
    renderPanel?.();
  };
  return {
    date: WINGS_UPDATE_DATE,
    shop: () => openShop?.(), // 🪽 開翼店面板（睇 Coming January 9th／買）
    open() {
      state.wingsUpdateEarly = true;
      redo();
      return this.status();
    },
    lock() {
      state.wingsUpdateEarly = false;
      redo();
      return this.status();
    },
    status: () => ({ date: WINGS_UPDATE_DATE, dateOpen: wingsUpdateDateOpen(), early: !!state.wingsUpdateEarly, open: isWingsUpdateOpen(), wing: state.wing, wingName: WINGS[state.wing - 1]?.name, trail: state.trail, trails: [...(state.trails || [])] }),
    // 俾晒（拍片用）：開更新 + Lv12 翼 + Trail 著住
    giveAll() {
      state.wingsUpdateEarly = true;
      state.wing = WINGS.length;
      state.trails = [...new Set([...(state.trails || []), ...FFE_TRAILS.map((t) => t.id)])];
      state.trail = FFE_TRAILS[0].id;
      redo();
      toast?.('🐉☄️ Celestial Dragon Wings + Starlight Comet Trail on!', '#b388ff');
      return this.status();
    },
    wear(lv = WINGS.length) {
      state.wing = Math.max(1, Math.min(WINGS.length, lv));
      redo();
      return this.status();
    },
    trail(on = true) {
      if (on) state.trails = [...new Set([...(state.trails || []), FFE_TRAILS[0].id])];
      state.trail = on ? FFE_TRAILS[0].id : null;
      redo();
      return this.status();
    },
  };
}
