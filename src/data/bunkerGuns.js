// 🔫 Snowy Bunker 寫實槍 + 🔪 近戰武器 + 🔧 配件（Issue #33；家長 2026-12-05 批咗寫實槍）
// 淨係喺 Snowy Bunker 生存模式用（Halloween 魔法武器唔郁）；目標淨係冰怪
// 模型：src/bunker/gunModels.js；手上動畫（瞄準、換彈、後座力）：src/bunker/gunHand.js
//
// 欄位：
//   GUNS[id] = { name, ammo: AMMO_TYPES 嘅 id, mag（一個彈匣幾多粒）, rpm（每分鐘幾多發）, auto（撳住連射）,
//                damage（一粒）, headMult（爆頭）, pellets（霰彈幾多粒，預設 1）, spread（腰射散開，弧度）, adsSpread（瞄準）,
//                range（米）, reload（秒；'shell' = 每粒幾耐）, reloadStyle: 'mag'|'shell'|'break'|'bow'|'belt'|'fuel',
//                bolt（射完一發要拉栓，秒）, zoom（瞄準 FOV 倍數，冇鏡）, recoil（上跳，弧度）, adsTime（開鏡要幾耐，秒）,
//                rarity: 'Common'|'Uncommon'|'Rare'|'Epic'|'Legendary', weight（Loot 機會；0 = 唔會喺箱出）,
//                slots: ['scope','mag','grip','muzzle']（裝得咩配件）, scope（天生個鏡：ATTACHMENTS 嘅 id）, kind（onShot 嘅 kind，預設 'bullet'）,
//                sound（槍聲：'pistol'|'heavyPistol'|'smg'|'rifle'|'heavyRifle'|'lmg'|'shotgun'|'sniper'|'bow'|'flame'）, desc }
//   MELEES[id] = { name, damage, range（米）, arc（弧度）, speed（每秒揮幾多下）, heavy（重擊倍數，右鍵）, rarity, weight, desc }
//   ATTACHMENTS[id] = { name, slot, rarity, weight, desc, 加成：
//                zoom（鏡倍數）, overlay（true = 用狙擊鏡畫面）, reticle（'dot'|'holo'）, magMul（彈匣大幾倍）, reloadMul（換彈時間倍數）,
//                recoilMul, spreadMul（腰射）, adsMul（開鏡時間倍數）, damageMul, rangeMul, quiet（細聲、冇火光） }

export const AMMO_TYPES = {
  pistolAmmo: { name: '9mm Ammo', emoji: '🟡', stack: 120, box: 24 },
  rifleAmmo: { name: '7.62 Rifle Ammo', emoji: '🟠', stack: 120, box: 30 },
  lightAmmo: { name: '5.56 Light Ammo', emoji: '🟢', stack: 150, box: 30 },
  shells: { name: '12 Gauge Shells', emoji: '🔴', stack: 40, box: 8 },
  sniperAmmo: { name: '.338 Sniper Ammo', emoji: '🔵', stack: 30, box: 5 },
  arrows: { name: 'Arrows', emoji: '🏹', stack: 40, box: 6 },
  fuel: { name: 'Flame Fuel', emoji: '⛽', stack: 300, box: 60 },
};

// 📷 鏡頭後座力（2026-12-06 Issue #33 小朋友：「Dont add recoil to all guns」）
//   淨係呢度有嘅槍先會「彈」個鏡頭（數字 = recoil 嘅幾多倍）；其他槍鏡頭唔郁，只係手上把槍有少少動畫
export const CAMERA_KICK = { deagle: 0.5, pump: 0.5, doubleBarrel: 0.5, kar98k: 0.45, awm: 0.45 };

export const GUNS = {
  // ---- 手槍 ----
  glock: { name: 'G17 Pistol', ammo: 'pistolAmmo', mag: 17, rpm: 420, auto: false, damage: 22, headMult: 2, spread: 0.022, adsSpread: 0.006, range: 70, reload: 1.4, reloadStyle: 'mag', zoom: 1.2, recoil: 0.028, adsTime: 0.14, rarity: 'Common', weight: 30, slots: ['scope', 'mag', 'muzzle'], sound: 'pistol', desc: 'Light, quick and reliable.' },
  deagle: { name: 'Desert Eagle', ammo: 'pistolAmmo', mag: 7, rpm: 180, auto: false, damage: 58, headMult: 2.2, spread: 0.03, adsSpread: 0.007, range: 90, reload: 1.8, reloadStyle: 'mag', zoom: 1.25, recoil: 0.09, adsTime: 0.17, rarity: 'Rare', weight: 9, slots: ['scope', 'mag', 'muzzle'], sound: 'heavyPistol', desc: 'Huge kick, huge damage.' },
  // ---- 衝鋒槍 ----
  mp5: { name: 'MP5', ammo: 'pistolAmmo', mag: 30, rpm: 800, auto: true, damage: 18, headMult: 1.8, spread: 0.035, adsSpread: 0.011, range: 85, reload: 2.1, reloadStyle: 'mag', bolt: 0, zoom: 1.35, recoil: 0.018, adsTime: 0.18, rarity: 'Uncommon', weight: 16, slots: ['scope', 'mag', 'grip', 'muzzle'], sound: 'smg', desc: 'Smooth and fast. Great up close.' },
  bizon: { name: 'PP-19 Bizon', ammo: 'pistolAmmo', mag: 53, rpm: 700, auto: true, damage: 16, headMult: 1.8, spread: 0.04, adsSpread: 0.013, range: 75, reload: 2.8, reloadStyle: 'mag', zoom: 1.3, recoil: 0.017, adsTime: 0.2, rarity: 'Rare', weight: 9, slots: ['scope', 'grip', 'muzzle'], sound: 'smg', desc: 'Giant helical mag: 53 rounds!' },
  uzi: { name: 'Micro UZI', ammo: 'pistolAmmo', mag: 25, rpm: 1100, auto: true, damage: 13, headMult: 1.7, spread: 0.05, adsSpread: 0.02, range: 55, reload: 1.7, reloadStyle: 'mag', zoom: 1.2, recoil: 0.016, adsTime: 0.13, rarity: 'Common', weight: 20, slots: ['mag', 'muzzle'], sound: 'smg', desc: 'Sprays bullets super fast.' },
  // ---- 步槍 ----
  akm: { name: 'AKM', ammo: 'rifleAmmo', mag: 30, rpm: 600, auto: true, damage: 34, headMult: 2.2, spread: 0.045, adsSpread: 0.012, range: 160, reload: 2.4, reloadStyle: 'mag', zoom: 1.5, recoil: 0.04, adsTime: 0.24, rarity: 'Rare', weight: 10, slots: ['scope', 'mag', 'grip', 'muzzle'], sound: 'heavyRifle', desc: 'Wooden classic. Hits hard, kicks hard.' },
  ak12: { name: 'AK-12', ammo: 'lightAmmo', mag: 30, rpm: 680, auto: true, damage: 29, headMult: 2.1, spread: 0.038, adsSpread: 0.009, range: 170, reload: 2.3, reloadStyle: 'mag', zoom: 1.5, recoil: 0.03, adsTime: 0.24, rarity: 'Epic', weight: 5, slots: ['scope', 'mag', 'grip', 'muzzle'], sound: 'rifle', desc: 'Modern AK with rails everywhere.' },
  m4a1: { name: 'M4A1', ammo: 'lightAmmo', mag: 30, rpm: 750, auto: true, damage: 26, headMult: 2, spread: 0.035, adsSpread: 0.008, range: 160, reload: 2.1, reloadStyle: 'mag', zoom: 1.5, recoil: 0.025, adsTime: 0.22, rarity: 'Rare', weight: 11, slots: ['scope', 'mag', 'grip', 'muzzle'], sound: 'rifle', desc: 'Accurate and easy to control.' },
  scar: { name: 'SCAR-L', ammo: 'lightAmmo', mag: 30, rpm: 620, auto: true, damage: 30, headMult: 2.1, spread: 0.036, adsSpread: 0.009, range: 175, reload: 2.3, reloadStyle: 'mag', zoom: 1.5, recoil: 0.028, adsTime: 0.23, rarity: 'Epic', weight: 5, slots: ['scope', 'mag', 'grip', 'muzzle'], sound: 'rifle', desc: 'Tan, steady and strong.' },
  m249: { name: 'M249', ammo: 'lightAmmo', mag: 100, rpm: 780, auto: true, damage: 25, headMult: 1.8, spread: 0.06, adsSpread: 0.018, range: 150, reload: 5.2, reloadStyle: 'belt', zoom: 1.35, recoil: 0.022, adsTime: 0.38, rarity: 'Legendary', weight: 2, slots: ['scope', 'muzzle'], sound: 'lmg', desc: '100-round belt. Slow to reload.' },
  // ---- 霰彈槍 ----
  pump: { name: 'Pump Shotgun', ammo: 'shells', mag: 6, rpm: 70, auto: false, damage: 14, pellets: 9, headMult: 1.5, spread: 0.075, adsSpread: 0.06, range: 40, reload: 0.5, reloadStyle: 'shell', bolt: 0.55, zoom: 1.15, recoil: 0.1, adsTime: 0.22, rarity: 'Uncommon', weight: 14, slots: ['scope', 'muzzle'], sound: 'shotgun', desc: 'One pump, one BOOM.' },
  doubleBarrel: { name: 'Double Barrel', ammo: 'shells', mag: 2, rpm: 300, auto: false, damage: 16, pellets: 10, headMult: 1.5, spread: 0.09, adsSpread: 0.075, range: 32, reload: 2.0, reloadStyle: 'break', zoom: 1.1, recoil: 0.13, adsTime: 0.2, rarity: 'Common', weight: 16, slots: [], sound: 'shotgun', desc: 'Two quick blasts, then reload.' },
  // ---- 狙擊 ----
  kar98k: { name: 'Kar98k', ammo: 'rifleAmmo', mag: 5, rpm: 50, auto: false, damage: 120, headMult: 2.5, spread: 0.05, adsSpread: 0.0015, range: 300, reload: 0.55, reloadStyle: 'shell', bolt: 0.9, zoom: 1.6, recoil: 0.07, adsTime: 0.3, rarity: 'Rare', weight: 8, slots: ['scope', 'muzzle'], sound: 'sniper', desc: 'Bolt-action rifle. One shot, one ice monster.' },
  awm: { name: 'AWM', ammo: 'sniperAmmo', mag: 5, rpm: 40, auto: false, damage: 230, headMult: 2.5, spread: 0.07, adsSpread: 0.001, range: 450, reload: 3.4, reloadStyle: 'mag', bolt: 1.0, zoom: 1.6, recoil: 0.1, adsTime: 0.36, rarity: 'Legendary', weight: 2, slots: ['scope', 'muzzle'], scope: 'scope8x', sound: 'sniper', desc: 'The strongest sniper. Comes with an 8x scope.' },
  // ---- 特別 ----
  bocek: { name: 'Bocek Bow', ammo: 'arrows', mag: 1, rpm: 90, auto: false, damage: 75, headMult: 2.5, spread: 0.03, adsSpread: 0.004, range: 120, reload: 0.45, reloadStyle: 'bow', zoom: 1.35, recoil: 0.02, adsTime: 0.2, rarity: 'Epic', weight: 5, slots: ['scope'], kind: 'arrow', sound: 'bow', desc: 'Hold to draw, let go to shoot. Silent!' },
  flamethrower: { name: 'Flamethrower', ammo: 'fuel', mag: 120, rpm: 900, auto: true, damage: 7, headMult: 1, spread: 0.12, adsSpread: 0.09, range: 13, reload: 4.5, reloadStyle: 'fuel', zoom: 1.05, recoil: 0.002, adsTime: 0.2, rarity: 'Legendary', weight: 0, slots: [], kind: 'fire', sound: 'flame', desc: 'Melts ice monsters! Reloading the tank takes a long time.' },
};

export const MELEES = {
  knife: { name: 'Combat Knife', damage: 30, range: 2.1, arc: 0.9, speed: 2.4, heavy: 1.8, rarity: 'Common', weight: 30, desc: 'Fast stabs.' },
  crowbar: { name: 'Crowbar', damage: 38, range: 2.3, arc: 1.1, speed: 1.7, heavy: 2, rarity: 'Common', weight: 24, desc: 'Good old crowbar.' },
  bat: { name: 'Baseball Bat', damage: 42, range: 2.5, arc: 1.3, speed: 1.5, heavy: 2.2, rarity: 'Common', weight: 22, desc: 'Big swings, knocks ice off.' },
  machete: { name: 'Machete', damage: 46, range: 2.4, arc: 1.2, speed: 1.8, heavy: 1.9, rarity: 'Uncommon', weight: 14, desc: 'Wide, fast slashes.' },
  icePick: { name: 'Ice Pick', damage: 40, range: 2.2, arc: 0.8, speed: 2.0, heavy: 2.6, rarity: 'Uncommon', weight: 12, desc: 'Heavy attack cracks armoured monsters.' },
  fireAxe: { name: 'Fire Axe', damage: 70, range: 2.6, arc: 1.1, speed: 1.1, heavy: 2.2, rarity: 'Rare', weight: 8, desc: 'Slow but chops through ice.' },
  katana: { name: 'Katana', damage: 62, range: 2.8, arc: 1.4, speed: 1.9, heavy: 1.8, rarity: 'Epic', weight: 4, desc: 'Sharp, fast and long.' },
  sledgehammer: { name: 'Sledgehammer', damage: 110, range: 2.7, arc: 1.2, speed: 0.75, heavy: 2.4, rarity: 'Epic', weight: 4, desc: 'SMASH! Very slow.' },
};

export const ATTACHMENTS = {
  redDot: { name: 'Red Dot Sight', slot: 'scope', zoom: 1.6, reticle: 'dot', adsMul: 1, rarity: 'Common', weight: 20, desc: 'A clean red dot. 1.6x.' },
  holo: { name: 'Holo Sight', slot: 'scope', zoom: 1.7, reticle: 'holo', adsMul: 1.05, rarity: 'Uncommon', weight: 14, desc: 'Big ring reticle. 1.7x.' },
  scope4x: { name: '4x Scope', slot: 'scope', zoom: 4, overlay: true, adsMul: 1.3, rarity: 'Rare', weight: 7, desc: 'Zoom 4x for long shots.' },
  scope8x: { name: '8x Scope', slot: 'scope', zoom: 8, overlay: true, adsMul: 1.5, rarity: 'Epic', weight: 3, desc: 'Zoom 8x. Snipers love it.' },
  extMag: { name: 'Extended Mag', slot: 'mag', magMul: 1.5, reloadMul: 1.1, rarity: 'Uncommon', weight: 14, desc: '+50% bullets in the mag.' },
  quickMag: { name: 'Quick Mag', slot: 'mag', reloadMul: 0.65, rarity: 'Uncommon', weight: 14, desc: 'Reload 35% faster.' },
  vGrip: { name: 'Vertical Grip', slot: 'grip', recoilMul: 0.7, rarity: 'Uncommon', weight: 14, desc: '-30% recoil.' },
  aGrip: { name: 'Angled Grip', slot: 'grip', spreadMul: 0.75, adsMul: 0.8, rarity: 'Uncommon', weight: 12, desc: 'Better hip fire, faster aiming.' },
  suppressor: { name: 'Suppressor', slot: 'muzzle', quiet: true, rangeMul: 1.1, damageMul: 0.95, rarity: 'Rare', weight: 8, desc: 'Quiet shots, no muzzle flash. Monsters hear you less.' },
  compensator: { name: 'Compensator', slot: 'muzzle', recoilMul: 0.75, rarity: 'Uncommon', weight: 12, desc: '-25% recoil.' },
};

// 稀有度顏色（背包框、地上發光）
export const BUNKER_RARITY = {
  Common: { color: '#b0bec5' },
  Uncommon: { color: '#66bb6a' },
  Rare: { color: '#42a5f5' },
  Epic: { color: '#ab47bc' },
  Legendary: { color: '#ffb300' },
};

// 一支槍裝埋配件之後嘅真正數值（gunHand.js 用；背包資料卡都可以用）
// att = stack.att（{ scope, mag, grip, muzzle } 嘅 id）
export function gunStats(id, att = {}) {
  const g = GUNS[id];
  if (!g) return null;
  const s = { ...g, pellets: g.pellets || 1, kind: g.kind || 'bullet', adsTime: g.adsTime || 0.22, bolt: g.bolt || 0, quiet: false, overlay: false, reticle: null };
  const parts = [];
  const scopeId = att?.scope || g.scope;
  for (const slot of ['scope', 'mag', 'grip', 'muzzle']) {
    const aid = slot === 'scope' ? scopeId : att?.[slot];
    const a = aid && ATTACHMENTS[aid];
    if (a && a.slot === slot && (g.slots.includes(slot) || aid === g.scope)) parts.push(a);
  }
  for (const a of parts) {
    if (a.zoom) s.zoom = a.zoom;
    if (a.overlay) s.overlay = true;
    if (a.reticle) s.reticle = a.reticle;
    if (a.magMul) s.mag = Math.round(s.mag * a.magMul);
    if (a.reloadMul) s.reload *= a.reloadMul;
    if (a.recoilMul) s.recoil *= a.recoilMul;
    if (a.spreadMul) s.spread *= a.spreadMul;
    if (a.adsMul) s.adsTime *= a.adsMul;
    if (a.damageMul) s.damage *= a.damageMul;
    if (a.rangeMul) s.range *= a.rangeMul;
    if (a.quiet) s.quiet = true;
  }
  return s;
}
// 呢支槍裝唔裝得呢件配件
export const canAttach = (gunId, attId) => !!(GUNS[gunId] && ATTACHMENTS[attId] && GUNS[gunId].slots.includes(ATTACHMENTS[attId].slot));
