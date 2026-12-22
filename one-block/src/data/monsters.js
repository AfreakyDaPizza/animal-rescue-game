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
  // ---- 🆕 more monsters (kid: "ADD MORE MONSTERS") ----
  // stageFrom = first One Block stage (0 Forest, 1 Mines, 2 Coal & Copper, 3 Gold & Iron, 4 Frostbite ...)
  trailkeeper: { name: 'The Trailkeeper', hp: 55, dmg: 7, speed: 4.6, from: 3, weight: 4, trails: true, sound: 'twig', info: 'Remembers where you walked and follows your trail. Twigs snap to your left... or right. Then it is behind you.' },
  glitch: { name: 'Null Shade', hp: 40, dmg: 5, speed: 3.6, from: 4, weight: 4, glitches: true, blinks: true, sound: 'glitch', info: 'A broken shape that skips through space. Your screen glitches when it is near.' },
  hanger: { name: 'Rafter Hanger', hp: 35, dmg: 6, speed: 0, from: 4, weight: 4, hangs: true, sound: 'breath', info: 'Hangs under leaves and overhangs. Look up before you walk under something!' },
  listener: { name: 'The Listener', hp: 70, dmg: 9, speed: 4.8, from: 5, weight: 4, blind: true, sound: 'listen', info: 'Blind. It hunts by SOUND. Running, shooting and mining call it. Sneak (C) or stand still and it loses you.' },
  copycat: { name: 'The Copycat', hp: 45, dmg: 6, speed: 5.5, from: 5, weight: 3, sound: 'reveal', info: 'Looks like another survivor waving at you... it is not.' },
  unlit: { name: 'The Unlit', hp: 50, dmg: 7, speed: 6.5, from: 7, stageFrom: 3, weight: 3, darkOnly: true, sound: 'whisper', info: 'Only moves in the dark. Torches, flares and your head-lamp (look at it!) freeze it.' },
  anomaly: { name: 'The Unwound', hp: 90, dmg: 5, speed: 1.8, from: 6, stageFrom: 4, weight: 2, flies: true, warps: true, sound: 'glitch', info: 'Reality twists around it: the sky changes colour, blocks swap, the moon disappears. Beat it to fix the world.' },
  bloodGiant: { name: 'The Crimson Colossus', hp: 900, dmg: 14, speed: 2.4, from: 10, weight: 0, boss: true, sound: 'growl', info: 'Blood Moon boss from night 10. Its ground pound shakes the island. Huge loot.' },
};
