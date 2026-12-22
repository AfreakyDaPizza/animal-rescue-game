// 👾 Monsters (our own creatures!). hp, dmg (hearts = hp/2), speed m/s, from = first night they can appear.
// weight = how often they spawn. They crumble into dark dust when defeated — no gore.
export const MONSTERS = {
  fogwalker: { name: 'The Fogwalker', hp: 30, dmg: 3, speed: 2.2, from: 1, weight: 10, flies: true, sound: 'breath', info: 'A tall shape that drifts out of the fog. It floats over the void.' },
  paleCrawler: { name: 'Pale Crawler', hp: 12, dmg: 2, speed: 7, from: 1, weight: 10, pack: 3, climbs: true, lunges: true, sound: 'skitter', info: 'Fast, pale, four legs. Comes in packs, climbs up walls and LUNGES at you.' },
  grinToon: { name: 'Grin Toon', hp: 26, dmg: 4, speed: 4.5, from: 1, weight: 7, hops: true, climbs: true, sound: 'giggle', info: 'An old cartoon that should have stayed on the screen. Bounces over gaps.' },
  mimic: { name: 'The Mimic', hp: 30, dmg: 5, speed: 5.2, from: 2, weight: 5, sound: 'reveal', info: 'Looks just like a Mossy Moo... until you get close.' },
  hollowDweller: { name: 'Hollow Dweller', hp: 22, dmg: 4, speed: 5.5, from: 2, weight: 8, hatesLight: true, stalks: true, climbs: true, lunges: true, sound: 'whisper', info: 'A stalker. It follows you and freezes when you look at it... then lunges. Climbs walls. Hates torchlight!' },
  knocker: { name: 'The Knocker', hp: 35, dmg: 4, speed: 3, from: 3, weight: 6, breaksBlocks: true, sound: 'knock', info: 'Knock knock. It smashes the blocks you placed.' },
  antlerfiend: { name: 'Antlerfiend', hp: 28, dmg: 5, speed: 6.5, from: 3, weight: 6, circles: true, stalks: true, sound: 'howl', info: 'Circles you in the dark, hides when you look, then dashes in.' },
  watcher: { name: 'The Watcher', hp: 40, dmg: 6, speed: 0, from: 4, weight: 4, teleports: true, sound: 'vanish', info: 'Stands far away. Look at it and it vanishes... then comes closer.' },
  hornedHowler: { name: 'Horned Howler', hp: 60, dmg: 7, speed: 3.4, from: 5, weight: 4, screams: true, sound: 'scream', info: 'Its scream shakes the whole island.' },
  staticTower: { name: 'Static Tower', hp: 70, dmg: 6, speed: 2.2, from: 6, weight: 3, staticAura: true, sound: 'static', info: 'You hear the radio static before you see it.' },
};
