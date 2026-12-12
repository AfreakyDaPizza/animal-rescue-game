// 🔨🏏🧤 Hit Gears 喺 Krampus' Dimension 第一身手上嘅模型（Issue #38 2026-12-12：
//   小朋友「if you made more gears that fight or hit you can use it in krampus' dimenoions」）
// 用返 Gear 本身嘅 3D（sacrificeGear.js／rewardModels.js），包一層 Group 擺好揸法：
//   原點 = 手（揸住支柄／戴住手套），柄向 -y、頭向 +y（同 wilderness.js 啲武器一樣）
// buildHitGearModel(gearId) → Group（userData.animate(time) 每格叫；userData.kind = 'bat' | 'glove' | 'hammer'）
// 數值喺 src/data/wilderness.js（WILD_WEAPONS 嘅 frostBat／runeBat／frostGlove，鎚 = hammer）
import * as THREE from 'three';
import { SACRIFICE_GEAR_STYLES } from '../sacrificeGear.js';
import { buildPlasmaHammerModel } from './bunkerHunt/rewardModels.js';

export const DIM_HIT_GEARS = ['plasmaHammer', 'frostBat', 'runeBat', 'frostGlove']; // 次序 = 數字掣 3 4 5 6
export const hitGearWeaponId = (gear) => (gear === 'plasmaHammer' ? 'hammer' : gear); // → WILD_WEAPONS 嘅 key
export const ownsGear = (state, type) => (state.gears || []).some((g) => g.type === type);

export function buildHitGearModel(gear) {
  const wrap = new THREE.Group();
  let inner;
  if (gear === 'plasmaHammer') {
    inner = buildPlasmaHammerModel();
    inner.scale.setScalar(0.85);
    inner.position.y = 0.42; // 握把喺 y ≈ -0.5
    wrap.userData.kind = 'hammer';
  } else if (gear === 'frostGlove') {
    inner = SACRIFICE_GEAR_STYLES.frostGlove.model();
    inner.userData.worn = true; // 戴住：唔好自己轉
    inner.scale.setScalar(0.62);
    inner.rotation.x = -Math.PI / 2; // 手指向前、手背向上（heldItem.js FP_WORN）
    wrap.userData.kind = 'glove';
  } else {
    inner = SACRIFICE_GEAR_STYLES[gear].model();
    inner.scale.setScalar(0.66);
    inner.position.y = 0.3; // 揸住柄
    wrap.userData.kind = 'bat';
  }
  wrap.add(inner);
  wrap.userData.animate = (t) => inner.userData.animate?.(t);
  return wrap;
}
