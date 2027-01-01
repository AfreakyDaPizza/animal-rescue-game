// ✨ Issue #39（2026-12-14，小朋友：「in the vfxs the eternals gets custom ones, glaciernorath has blue frost aurora around it
//    when it roars and when idle the blue aura swirls around it」）
// Every ETERNAL pet gets its own effects (src/petVfx.js draws them):
//   aura = always around it (idle swirl),  roar = when it does its special move (signature / roar)
// You can change the colours here! Colours are like '#40c4ff' (red-green-blue).
//
// aura / roar.during: a list of layers. Each layer:
//   style:  'swirl'  = spins round and round going up (like a tornado)
//           'orbit'  = goes round in circles at one height (like planets)
//           'rise'   = floats up from around the pet (smoke, embers, bubbles)
//           'fall'   = falls from above the pet (snow, leaves)
//           'crackle'= quick sparks that pop on the pet (lightning)
//           'drift'  = clouds that slowly float sideways around it
//   shapes: which pictures: 'spark' 'star' 'orb' 'flake' 'snow' 'puff' 'feather' 'leaf' 'rock' 'eye' 'bubble' 'bolt' 'heart' 'wisp' 'drop'
//   colors: picked at random for each bit
//   amount: how many bits (about 4 = a lot), size: how big (1 = normal), glow: true = shiny light, false = solid (smoke, rocks)
// band:   a see-through swirling light ring around the pet (aurora). colors: [bottom, top], alpha: how bright, twist: 0 = curtain, 1+ = swirl
// roar:   burst = the big explosion at the start, ring = colour of the ground shockwave, aurora = a tall aurora curtain while it roars
const BLUE = ['#1560ff', '#2f8bff', '#3fb6ff', '#8fe3ff'];

export const ETERNAL_VFX = {
  // ❄️ Exactly what the kid asked: blue aura swirling when idle, blue frost aurora when it roars
  Glaciernorath: {
    aura: [{ style: 'swirl', shapes: ['spark', 'orb', 'flake'], colors: BLUE, amount: 3, size: 1 }],
    band: { colors: ['#0038ff', '#1e9bff'], alpha: 0.7, twist: 1.4 },
    roar: {
      burst: { shapes: ['flake', 'spark', 'snow'], colors: ['#7fdcff', '#2f9bff', '#ffffff'], amount: 34, size: 1.1 },
      ring: '#7fdcff',
      aurora: { colors: ['#00e0b0', '#1f6bff', '#7a4dff'], alpha: 0.8 },
      during: [{ style: 'fall', shapes: ['flake', 'snow'], colors: ['#ffffff', '#cdf3ff'], amount: 3, size: 0.9 }],
    },
  },
  // 🐋 Golden cloud wisps
  'Royal Skywhale': {
    aura: [
      { style: 'drift', shapes: ['puff', 'wisp'], colors: ['#ffd36b', '#ffc23a', '#ffe08a'], amount: 1.4, size: 1.1 },
      { style: 'orbit', shapes: ['spark'], colors: ['#ffd54f', '#fff8e1'], amount: 1.2, size: 0.7 },
    ],
    roar: {
      burst: { shapes: ['puff', 'spark', 'star'], colors: ['#ffe082', '#ffffff', '#ffca28'], amount: 28 },
      ring: '#ffd54f',
      aurora: { colors: ['#ffb300', '#fff3c4', '#ffffff'], alpha: 0.7 },
    },
  },
  // 🌌 Galaxy stars orbit
  'Cosmic Arcadragon': {
    aura: [{ style: 'orbit', shapes: ['star', 'spark', 'orb'], colors: ['#b388ff', '#ff80ab', '#80d8ff', '#ffffff'], amount: 2.4, size: 0.8 }],
    band: { colors: ['#4a148c', '#ff4fd8'], alpha: 0.26, twist: 2 },
    roar: {
      burst: { shapes: ['star', 'spark'], colors: ['#e1bee7', '#80d8ff', '#ff80ab'], amount: 34 },
      ring: '#d17bff',
      aurora: { colors: ['#7c4dff', '#ff4fd8', '#40c4ff'], alpha: 0.85 },
    },
  },
  // 🦣 Snowflakes + Christmas lights
  'Grand Yule Mammoth': {
    aura: [
      { style: 'fall', shapes: ['flake', 'snow'], colors: ['#ffffff', '#e3f6ff'], amount: 1.6, size: 0.9 },
      { style: 'orbit', shapes: ['orb'], colors: ['#ff3b3b', '#2ee66b', '#ffd23f', '#3fa9ff'], amount: 2, size: 0.7 },
    ],
    roar: {
      burst: { shapes: ['orb', 'star', 'flake'], colors: ['#ff3b3b', '#2ee66b', '#ffd23f', '#ffffff'], amount: 32 },
      ring: '#ffd23f',
      aurora: { colors: ['#2ee66b', '#ffd23f', '#ff3b3b'], alpha: 0.6 },
    },
  },
  // 🎃 Purple void smoke + floating eyes
  'Voidseer Pumpkin': {
    aura: [
      { style: 'rise', shapes: ['puff'], colors: ['#3a1257', '#5b1f8a', '#2a0d40'], amount: 2, size: 1.4, glow: false },
      { style: 'orbit', shapes: ['eye'], colors: ['#e1b3ff', '#ffffff'], amount: 0.5, size: 0.9, glow: false, slow: true },
    ],
    roar: {
      burst: { shapes: ['puff', 'eye', 'spark'], colors: ['#7b1fa2', '#b388ff', '#2a0d40'], amount: 26, glow: false },
      ring: '#9c27ff',
      aurora: { colors: ['#2a0040', '#8e24aa', '#ff7cff'], alpha: 0.75 },
    },
  },
  // 🦁 Gold embers
  'The Golden Tyrant': {
    aura: [{ style: 'rise', shapes: ['spark', 'orb'], colors: ['#ffb300', '#ffd54f', '#ff7043'], amount: 2.6, size: 0.6 }],
    roar: {
      burst: { shapes: ['spark', 'orb', 'star'], colors: ['#ffd54f', '#ff8f00', '#ff5252'], amount: 34 },
      ring: '#ffb300',
      aurora: { colors: ['#b71c1c', '#ffb300', '#fff3c4'], alpha: 0.7 },
    },
  },
  // 🌲 Floating rocks + falling leaves
  'Taiga Golem': {
    aura: [
      { style: 'orbit', shapes: ['rock'], colors: ['#8d7b68', '#a1887f', '#6d6257'], amount: 0.9, size: 1.1, glow: false, slow: true },
      { style: 'fall', shapes: ['leaf'], colors: ['#43a047', '#7cb342', '#2e7d32', '#c0ca33'], amount: 1.4, size: 0.8, glow: false },
    ],
    roar: {
      burst: { shapes: ['rock', 'leaf', 'puff'], colors: ['#8d7b68', '#66bb6a', '#a1887f'], amount: 26, glow: false },
      ring: '#9ccc65',
      aurora: { colors: ['#1b5e20', '#76ff03', '#ccff90'], alpha: 0.55 },
    },
  },
  // 🦖 Green energy crackle
  'Xenoarch Rex': {
    aura: [{ style: 'crackle', shapes: ['bolt', 'spark'], colors: ['#76ff03', '#b2ff59', '#00e676'], amount: 2.2, size: 0.9 }],
    band: { colors: ['#00c853', '#ccff90'], alpha: 0.2, twist: 2.4 },
    roar: {
      burst: { shapes: ['bolt', 'spark'], colors: ['#76ff03', '#ccff90', '#00e676'], amount: 36 },
      ring: '#76ff03',
      aurora: { colors: ['#00c853', '#76ff03', '#e6ff9e'], alpha: 0.85 },
      during: [{ style: 'crackle', shapes: ['bolt'], colors: ['#b2ff59', '#ffffff'], amount: 3, size: 1.3 }],
    },
  },
  // 🐲 Ice crystals + aurora
  'Yule Leviathan Rex': {
    aura: [{ style: 'orbit', shapes: ['flake', 'spark'], colors: ['#b3e5fc', '#e1f5fe', '#80deea'], amount: 2.2, size: 0.9 }],
    band: { colors: ['#00e5a0', '#a35cff'], alpha: 0.3, twist: 0 },
    roar: {
      burst: { shapes: ['flake', 'spark', 'star'], colors: ['#e1f5fe', '#69f0ae', '#ea80fc'], amount: 36 },
      ring: '#69f0ae',
      aurora: { colors: ['#00e5a0', '#40c4ff', '#ea80fc'], alpha: 1 },
    },
  },
  // 🐉 Deep-sea bubbles + glowing bioluminescence
  'Abyssal Icejaw': {
    aura: [
      { style: 'rise', shapes: ['bubble'], colors: ['#b3f0ff', '#e0fbff'], amount: 1.8, size: 0.8 },
      { style: 'drift', shapes: ['orb'], colors: ['#18ffff', '#00b0ff', '#64ffda'], amount: 1.6, size: 0.55 },
    ],
    roar: {
      burst: { shapes: ['bubble', 'orb'], colors: ['#b3f0ff', '#18ffff', '#00b0ff'], amount: 30 },
      ring: '#18ffff',
      aurora: { colors: ['#002f6c', '#00b0ff', '#64ffda'], alpha: 0.8 },
    },
  },
  // 🐙 Lightning sparks
  'Luminous Cthulhu': {
    aura: [{ style: 'crackle', shapes: ['bolt', 'spark'], colors: ['#b388ff', '#80d8ff', '#ffffff'], amount: 2.2, size: 1 }],
    roar: {
      burst: { shapes: ['bolt', 'spark'], colors: ['#d1c4e9', '#80d8ff', '#7c4dff'], amount: 34 },
      ring: '#b388ff',
      aurora: { colors: ['#311b92', '#7c4dff', '#80d8ff'], alpha: 0.85 },
      during: [{ style: 'crackle', shapes: ['bolt'], colors: ['#ffffff', '#b388ff'], amount: 3, size: 1.4 }],
    },
  },
  // 🐉 Issue #41 New Year: Hydra Dragon (DIVINE) - golden embers + fireworks stars, a gold-red roar
  'Hydra Dragon': {
    aura: [
      { style: 'swirl', shapes: ['star', 'spark'], colors: ['#ffe27a', '#ffffff', '#ff5fd2', '#ffc940'], amount: 2.4, size: 1, glow: true },
      { style: 'rise', shapes: ['orb'], colors: ['#ff7043', '#ffc940'], amount: 1.4, size: 0.6 },
    ],
    roar: {
      burst: { shapes: ['star', 'spark', 'orb'], colors: ['#ffe27a', '#ff3d2e', '#ff5fd2', '#ffffff'], amount: 40 },
      ring: '#ffe27a',
      aurora: { colors: ['#7a1500', '#ff6d00', '#ffe27a'], alpha: 0.85 },
    },
  },
  // 🦅 Ice-fire feathers
  'Frostfall Phoenix': {
    aura: [
      { style: 'swirl', shapes: ['feather'], colors: ['#80deea', '#ffab40', '#e0f7fa', '#ff7043'], amount: 1.8, size: 1, glow: true },
      { style: 'rise', shapes: ['spark'], colors: ['#ffcc80', '#b2ebf2'], amount: 1, size: 0.5 },
    ],
    roar: {
      burst: { shapes: ['feather', 'spark', 'flake'], colors: ['#80deea', '#ffab40', '#ffffff'], amount: 32 },
      ring: '#ffab40',
      aurora: { colors: ['#ff6d00', '#ffd180', '#40c4ff'], alpha: 0.85 },
    },
  },
  // 🐉 Holy golden light
  'Luminous God Dragon': {
    aura: [
      { style: 'swirl', shapes: ['orb', 'spark'], colors: ['#fff59d', '#ffffff', '#ffe082'], amount: 2.2, size: 0.8 },
      { style: 'orbit', shapes: ['star'], colors: ['#ffd54f'], amount: 0.8, size: 0.7 },
    ],
    band: { colors: ['#ffc400', '#fffde7'], alpha: 0.22, twist: 1 },
    roar: {
      burst: { shapes: ['star', 'spark', 'orb'], colors: ['#ffffff', '#fff59d', '#ffd54f'], amount: 36 },
      ring: '#fff59d',
      aurora: { colors: ['#ffab00', '#fff59d', '#ffffff'], alpha: 0.85 },
    },
  },
  // 🦣 Living blue ice crystals + cold mist
  'The Abomination': {
    aura: [
      { style: 'orbit', shapes: ['flake', 'spark'], colors: ['#4fc3f7', '#b3e5fc', '#0288d1'], amount: 1.8, size: 1.1, slow: true },
      { style: 'rise', shapes: ['puff'], colors: ['#7fb8f0', '#5a9ad8'], amount: 0.8, size: 1.1 },
    ],
    roar: {
      burst: { shapes: ['flake', 'snow', 'spark'], colors: ['#e1f5fe', '#4fc3f7', '#0288d1'], amount: 34 },
      ring: '#4fc3f7',
      aurora: { colors: ['#01579b', '#4fc3f7', '#e1f5fe'], alpha: 0.8 },
    },
  },
  // 🐉 Five northern-lights colours
  'Hydra Aurora': {
    aura: [{ style: 'swirl', shapes: ['spark', 'orb'], colors: ['#00e676', '#18ffff', '#d500f9', '#ff4081', '#ffea00'], amount: 2.4, size: 0.8 }],
    band: { colors: ['#00c853', '#aa00ff'], alpha: 0.22, twist: 0 },
    roar: {
      burst: { shapes: ['spark', 'star'], colors: ['#00e676', '#18ffff', '#d500f9', '#ff4081', '#ffea00'], amount: 38 },
      ring: '#18ffff',
      aurora: { colors: ['#00e676', '#18ffff', '#d500f9'], alpha: 1 },
    },
  },
  // 👑 Royal snow + gold crown sparkles
  'Yeti Duke': {
    aura: [
      { style: 'fall', shapes: ['flake', 'snow'], colors: ['#ffffff', '#e3f2fd'], amount: 1.4, size: 0.8 },
      { style: 'orbit', shapes: ['star', 'spark'], colors: ['#ffd54f', '#fff8e1'], amount: 1.2, size: 0.6 },
    ],
    roar: {
      burst: { shapes: ['flake', 'star', 'spark'], colors: ['#ffffff', '#ffd54f', '#90caf9'], amount: 30 },
      ring: '#ffd54f',
      aurora: { colors: ['#1565c0', '#90caf9', '#ffd54f'], alpha: 0.7 },
    },
  },
};

// Any OTHER Eternal pet (a new one, or one not in the list) gets this
export const ETERNAL_VFX_DEFAULT = {
  aura: [{ style: 'swirl', shapes: ['spark', 'orb'], colors: ['#18ffff', '#b2ffff', '#ffffff'], amount: 2, size: 0.8 }],
  roar: {
    burst: { shapes: ['spark', 'star'], colors: ['#18ffff', '#ffffff'], amount: 28 },
    ring: '#18ffff',
    aurora: { colors: ['#00bfa5', '#18ffff', '#e0ffff'], alpha: 0.7 },
  },
};

// 邊隻寵物用邊套（有名用名；冇名但係 Eternal 用預設；其他 = 冇）
export const eternalVfxFor = (name, rarity) => ETERNAL_VFX[name] || (rarity === 'Eternal' || rarity === 'Divine' ? ETERNAL_VFX_DEFAULT : null); // 🐉 Divine 都有
