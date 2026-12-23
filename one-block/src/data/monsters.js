// 👾 Monsters (our own creatures!). hp, dmg (hearts = hp/2), speed m/s, from = first night they can appear.
// weight = how often they spawn. They crumble into dark dust when defeated — no gore.
export const MONSTERS = {
  fogwalker: { name: 'The Fogwalker', hp: 30, dmg: 3, speed: 2.2, from: 1, weight: 10, flies: true, sound: 'breath', info: 'A tall shape that drifts out of the fog. It floats over the void.' },
  paleCrawler: { name: 'Pale Crawler', hp: 12, dmg: 2, speed: 7, from: 1, weight: 10, pack: 3, climbs: true, lunges: true, sound: 'skitter', info: 'Fast, pale, four legs. Comes in packs, climbs up walls and LUNGES at you.' },
  grinToon: { name: 'Grin Toon', hp: 26, dmg: 4, speed: 4.5, from: 1, weight: 7, hops: true, climbs: true, sound: 'giggle', info: 'An old cartoon that should have stayed on the screen. Bounces over gaps.' },
  mimic: { name: 'The Mimic', hp: 30, dmg: 5, speed: 5.2, from: 2, weight: 5, sound: 'reveal', info: 'Looks just like a Mossy Moo... until you get close.' },
  hollowDweller: { name: 'Hollow Dweller', hp: 22, dmg: 4, speed: 5.5, from: 2, weight: 8, spotTwitch: true, hatesLight: true, stalks: true, climbs: true, lunges: true, sound: 'whisper', info: 'A stalker. It follows you and freezes when you look at it... then lunges. Climbs walls. Hates torchlight!' },
  knocker: { name: 'The Knocker', hp: 35, dmg: 4, speed: 3, from: 3, weight: 6, breaksBlocks: true, sound: 'knock', info: 'Knock knock. It smashes the blocks you placed.' },
  antlerfiend: { name: 'Antlerfiend', hp: 28, dmg: 5, speed: 6.5, from: 3, weight: 6, shove: true, knock: 1.3, circles: true, stalks: true, sound: 'howl', info: 'Circles you in the dark, hides when you look, then dashes in.' },
  watcher: { name: 'The Watcher', hp: 40, dmg: 6, speed: 0, from: 4, weight: 4, teleports: true, spotTwitch: true, sound: 'vanish', info: 'Stands far away. Look at it and it vanishes... then comes closer.' },
  hornedHowler: { name: 'Horned Howler', hp: 60, dmg: 7, speed: 3.4, from: 5, weight: 4, shove: true, knock: 1.5, screams: true, sound: 'scream', info: 'Its scream shakes the whole island.' },
  staticTower: { name: 'Static Tower', hp: 110, dmg: 7, speed: 2.2, from: 6, weight: 3, size: 1.45, shove: true, knock: 1.6, staticAura: true, sound: 'static', info: 'You hear the radio static before you see it.' },
  // ---- 🆕 more monsters (kid: "ADD MORE MONSTERS") ----
  // stageFrom = first One Block stage (0 Forest, 1 Mines, 2 Coal & Copper, 3 Gold & Iron, 4 Frostbite ...)
  trailkeeper: { name: 'The Trailkeeper', hp: 55, dmg: 7, speed: 4.6, from: 3, weight: 4, trails: true, sound: 'twig', info: 'Remembers where you walked and follows your trail. Twigs snap to your left... or right. Then it is behind you.' },
  glitch: { name: 'Null Shade', hp: 40, dmg: 5, speed: 3.6, from: 4, weight: 4, glitches: true, blinks: true, sound: 'glitch', info: 'A broken shape that skips through space. Your screen glitches when it is near.' },
  hanger: { name: 'Rafter Hanger', hp: 35, dmg: 6, speed: 0, from: 4, weight: 4, hangs: true, sound: 'breath', info: 'Hangs under leaves and overhangs. Look up before you walk under something!' },
  listener: { name: 'The Listener', hp: 70, dmg: 9, speed: 4.8, from: 5, weight: 4, blind: true, sound: 'listen', info: 'Blind. It hunts by SOUND. Running, shooting and mining call it. Sneak (C) or stand still and it loses you.' },
  copycat: { name: 'The Copycat', hp: 45, dmg: 6, speed: 5.5, from: 5, weight: 3, spotTwitch: true, sound: 'reveal', info: 'Looks like another survivor waving at you... it is not.' },
  unlit: { name: 'The Unlit', hp: 50, dmg: 7, speed: 6.5, from: 7, stageFrom: 3, weight: 3, darkOnly: true, sound: 'whisper', info: 'Only moves in the dark. Torches, flares and your head-lamp (look at it!) freeze it.' },
  anomaly: { name: 'The Unwound', hp: 90, dmg: 5, speed: 1.8, from: 6, stageFrom: 4, weight: 2, flies: true, warps: true, sound: 'glitch', info: 'Reality twists around it: the sky changes colour, blocks swap, the moon disappears. Beat it to fix the world.' },
  // ---- 🆕 v11: 7 monsters designed by the kid (our own art) ----
  windowWatcher: { name: 'The Window Watcher', hp: 34, dmg: 5, speed: 7.2, from: 3, weight: 4, spotTwitch: true, corner: true, sound: 'twitch', info: 'Peeks at you from a corner or a gap in your walls. Look at it and its head twitches and cracks... move your camera and it CHARGES.' },
  breathBehind: { name: 'The Breath Behind', hp: 32, dmg: 6, speed: 3.4, from: 2, weight: 5, behind: true, sound: 'breath', info: 'You hear heavy breathing right behind you. Turn around... it might be there.' },
  echoSkin: { name: 'The Echo-Skin', hp: 60, dmg: 6, speed: 3.6, from: 4, weight: 4, smashes: true, shove: true, knock: 1.3, sound: 'hide', info: 'A gaunt thing wearing a stitched-together costume of animal hides. It breaks through your blocks to get you (reinforced blocks stop it).' },
  parroted: { name: 'The Parroted', hp: 36, dmg: 5, speed: 4.4, from: 3, weight: 4, parrots: true, sound: 'parrot', info: 'It copies sounds: moos, clucks, footsteps, gunshots, doors, villagers... always slightly WRONG. Don\'t follow the noise.' },
  timberStalker: { name: 'Timber-Stalker', hp: 140, dmg: 9, speed: 3.3, from: 5, weight: 3, perches: true, shove: true, knock: 2, sound: 'rustle', info: 'Sits on top of trees. Look at it and it rips the tree out and THROWS it at you, then charges. Huge.' },
  stoneLurker: { name: 'The Stone-Lurker', hp: 160, dmg: 10, speed: 3.0, from: 6, weight: 3, burrows: true, shove: true, knock: 2, sound: 'thud', info: 'THUD... THUD.. THUD. THUD — the thuds get faster as it digs closer. Then it bursts out of the ground. Huge.' },
  sweepingAngel: { name: 'The Sweeping Angel', hp: 80, dmg: 8, speed: 7.5, from: 5, weight: 3, angel: true, knock: 1.2, sound: 'scrape', info: 'A cracked stone statue with a broom-like wing and a veiled face. It can only move when you are NOT looking. Keep it on your screen.' },
  // ---- 😱 v13b horror monsters (the kid's ideas, our own designs) ----
  toonHound: { name: 'Toon Hound', hp: 40, dmg: 5, speed: 6, from: 3, weight: 4, hops: true, climbs: true, sound: 'giggle', info: 'An old rubber-hose cartoon dog with a grin far too wide. It bounces after you, giggling.' },
  whistler: { name: 'The Whistler', hp: 50, dmg: 7, speed: 3.3, from: 4, weight: 3, stalks: true, whistles: true, sound: 'whistle', info: 'You hear whistling. The QUIETER it gets, the CLOSER it is.' },
  harvester: { name: 'The Harvester', hp: 70, dmg: 9, speed: 3.4, from: 5, weight: 3, fields: true, shove: true, knock: 1.4, sound: 'scythe', info: 'A tall field-reaper with a scythe arm. It hunts fastest in grass, fields and crops.' },
  shroud: { name: 'The Shroud', hp: 45, dmg: 8, speed: 5, from: 5, weight: 3, shroud: true, sound: 'choir', info: 'It picks YOU. Nearly invisible in the dark until it strikes. Torches, flashlights and daylight show it — and it hates that.' },
  gargoyle: { name: 'Lurking Gargoyle', hp: 60, dmg: 7, speed: 6.5, from: 4, weight: 3, flies: true, gargoyle: true, sound: 'stone', info: 'A stone statue up on cliffs, buildings and night platforms... until it wakes and swoops down.' },
  ratMimic: { name: 'Rat Mimicer', hp: 35, dmg: 6, speed: 5, from: 3, weight: 4, ratDisguise: true, sound: 'squeak', info: 'Just a little rat... until you get close, and it stretches into something tall and thin.' },
  maskStalker: { name: 'Mask Stalker', hp: 45, dmg: 7, speed: 5.2, from: 4, weight: 3, stalks: true, lunges: true, mask: true, sound: 'mask', info: 'A skinny black long-clawed thing in a blank blocky mask... painted in YOUR colours.' },
  theDark: { name: 'The Dark', hp: 60, dmg: 4, speed: 3, from: 6, weight: 2, flies: true, darkness: true, sound: 'dark', info: 'When it comes, the light around you dies. It makes you weak, slow and starving for a while.' },
  // ---- 🌍 v12 Wild World mobs (our own designs + names; they only appear in the Wild World) ----
  rotwalker: { name: 'Rotwalker', hp: 20, dmg: 3, speed: 2.3, from: 1, weight: 0, wild: true, burns: true, sound: 'groan', info: 'A shambling undead thing in rotten rags. Slow, but there are lots of them at night. Burns in sunlight.' },
  bonebow: { name: 'Bonebow', hp: 16, dmg: 3, speed: 2.8, from: 1, weight: 0, wild: true, burns: true, archer: true, sound: 'rattle', info: 'A rattling skeleton archer. Keeps its distance and shoots arrows. Burns in sunlight — it hides in shade and caves.' },
  treeper: { name: 'Treeper', hp: 14, dmg: 12, speed: 3.0, from: 1, weight: 0, wild: true, explodes: true, sound: 'hiss', info: 'A leafy stump creature that sneaks up without a sound... then HISSES and explodes, blowing up blocks. Run!' },
  thicketSpider: { name: 'Thicket Spider', hp: 16, dmg: 2.5, speed: 5.2, from: 1, weight: 0, wild: true, climbs: true, lunges: true, sound: 'skitter', info: 'A big hairy spider. Climbs walls and leaps at you.' },
  bloodGiant: { name: 'The Crimson Colossus', hp: 900, dmg: 14, speed: 2.4, from: 10, weight: 0, boss: true, shove: true, knock: 2.2, sound: 'growl', info: 'Blood Moon boss from night 10. Its ground pound shakes the island. Huge loot.' },
};
