// 📓 v27 B Monster Journal: a survival tip for every monster (what it does is in MONSTERS[id].info).
// tab: 'horror' | 'mobs' | 'bosses' | 'cinder' (worked out in journalTab below), where = optional custom "where / when" line.
import { MONSTERS } from './monsters.js';

export const JOURNAL_TIPS = {
  fogwalker: 'It floats, so gaps won\'t stop it. Shoot it before it drifts close — it is slow.',
  paleCrawler: 'Comes in threes. Back into a corridor so they line up, and keep a shotgun handy.',
  grinToon: 'It bounces over gaps. A roof over your head stops the bouncing ambush.',
  mimic: 'A cow that walks TOWARD you at night is not a cow. Shoot first, moo later.',
  hollowDweller: 'Keep looking at it and keep a torch near you — it hates the light.',
  knocker: 'Reinforce your walls (🔩 Reinforcer) or it will knock them down.',
  antlerfiend: 'It dashes in from the side. Crouch to keep your feet when it hits.',
  watcher: 'Don\'t keep staring — every look brings it closer. Turn away and keep working.',
  hornedHowler: 'Its scream shakes you. Build a wall between you and it and shoot over it.',
  staticTower: 'Huge and tough. Bring a big gun and lots of ammo, and keep your distance.',
  trailkeeper: 'It follows the path you walked. Go in a loop and ambush it from behind.',
  glitch: 'It blinks closer. Short bursts — don\'t empty your mag into empty space.',
  hanger: 'Look up before you walk under leaves or overhangs.',
  listener: 'Blind! Sneak, stand still, and don\'t shoot unless you mean it. A suppressor helps.',
  copycat: 'Real survivors don\'t wave at you from the dark.',
  unlit: 'Light freezes it: torches, flares, a weapon flashlight or the 🔦 Watchman beam.',
  anomaly: 'Beat it fast and the world goes back to normal. It floats slowly.',
  windowWatcher: 'Watch your windows and door gaps. Shoot it while it only peeks… once you look it in the eye it charges, and its arms reach 7 blocks!',
  breathBehind: 'Hear breathing? Turn around now.',
  echoSkin: 'It smashes through blocks — only Reinforced blocks stop it.',
  parroted: 'If a sound is slightly WRONG, it is the Parroted. Don\'t walk toward it.',
  timberStalker: 'Don\'t stare at trees at night. If it throws a tree, sidestep and shoot it.',
  stoneLurker: 'Listen to the thuds. When they get fast, MOVE — it bursts out under you.',
  sweepingAngel: 'Keep it on your screen. Walk backwards while you watch it.',
  toonHound: 'It giggles while it bounces. Fight it in the open where you can see the hops.',
  whistler: 'Quieter whistling = closer. When it goes silent, turn around.',
  harvester: 'Fight it on stone, not grass — it is fastest in fields and crops.',
  shroud: 'Light shows it and pushes it back. Keep torches up or use a flashlight.',
  gargoyle: 'Statues on cliffs might not be statues. Look up when you walk near them.',
  ratMimic: 'A rat that keeps following you isn\'t a rat. Shoot it while it is small.',
  maskStalker: 'It wears your colours to trick you. Count your friends — you have none.',
  theDark: 'Carry food: it makes you weak, slow and hungry. A Medic helps.',
  bellmast: 'You hear it from far away — that is your warning. Hide, or bring a .50.',
  smudgegrin: 'Its arms stretch. Stay out of reach or break line of sight with a wall.',
  stiltskull: 'Fast on open ground: get under trees or a roof.',
  grinningReed: 'Never turn your back on it. If it gets close it sprints.',
  manyhand: 'It climbs walls and lunges. Don\'t let it get above you.',
  redStilt: 'On all fours it is very fast. Don\'t run in a straight line.',
  stiltRam: 'Don\'t stare back too long. Crouch when it charges so you aren\'t thrown.',
  christmasHound: 'It follows your FOOTPRINTS. Walk in a loop, cross water or build over your trail, and fight it with your back to a wall — it lunges.',
  santaKrampus: 'Strafe sideways so its coal misses, and stay more than 9 m away (or behind a wall) when it swings its sack. Reinforced walls stop it.',
  deathGlobe: 'Shoot it from far away, before its blizzard reaches you. It is slow — just walk out of the snow.',
  bloodExpander: 'Shoot it before it swells up and it just pops! If it starts to inflate, RUN — it shrinks back down if you get away.',
  clipClop: 'A wall won\'t hide you — it peeks right over. When its neck shoots up, get under a roof or round a corner before it gallops.',
  matinee: 'It only moves when the film flickers. Count the flickers and shoot it between them — it never dodges.',
  paperPete: 'Edge-on it is almost invisible and shrugs off bullets. Wait until it turns to face you, then shoot the flat front.',
  inkpot: 'Don\'t stand in the ink — it slows you right down. Strafe sideways when it winds up a throw.',
  twistle: 'When its tune runs down and it starts cranking the key, it stands still and takes DOUBLE damage. Run while it is wound up, shoot when it rewinds.',
  puddlebill: 'When it leans back and opens its bill, a HONK is coming: every monster near you will know where you are. Shoot it during the wind-up, and stay out of water — it is fast there.',
  understudy: 'Stand still and it stands still too. When the mirror cracks it CHARGES — dodge sideways, then shoot it while it stumbles (double damage) before it fixes its mirror.',
  rotwalker: 'Slow — keep moving and shoot. Daylight burns them.',
  bonebow: 'Close the distance or use cover. Daylight burns it too.',
  treeper: 'Silent until it hisses — then RUN. Its blast breaks blocks.',
  cinderWraith: 'Keeps its distance and throws fireballs. A rifle beats it; drink a Fire Tonic.',
  ashBrute: 'Hits very hard. Crouch, keep distance and pour bullets in.',
  magmaHopper: 'It splits when hit. Finish the little ones quickly.',
  weeper: 'High up and slow. A scoped rifle gets it before its big fireballs get you.',
  charhog: 'Leave it alone and it leaves you alone.',
  hollowBat: 'Swarms in dark caves. Light up caves with torches and use a spread gun.',
  thicketSpider: 'Climbs walls and leaps. Fight it on open ground.',
  bloodGiant: 'Blood Moon boss. Spread out traps, keep moving, and bring your best gun.',
  // 😱 v39 GIGANTIC (all of them: big and scary, but WEAK — and they grab villagers)
  mawSpinner: 'Aim for the wolf skull up top (headshots!). Its hand comes down slowly — step out from under it. Keep your villagers behind walls.',
  mittMangler: 'Stick-thin and weak: a few good shots drop it. When a giant white glove comes down, RUN sideways.',
  gravemaw: 'It crawls low, so its huge skull is easy to hit. Old brittle bones — it breaks fast.',
  crimsonHush: 'It is silent — watch for the ground shaking and the red mask in the dark. Look up!',
  tallGrin: 'The glowing grin is its head: shoot it. All shadow, not much health.',
};

export const JOURNAL_WHERE = {
  rotwalker: '🌍 Wild World at night (lots of them) · climbs out of the void on One Block nights',
  bonebow: '🌍 Wild World at night, caves and shade',
  treeper: '🌍 Wild World at night, near trees',
  hollowBat: '🌍 Wild World, deep dark caves',
  thicketSpider: '🌍 Wild World at night',
  bloodGiant: '🩸 Blood Moon nights, from night 10',
  christmasHound: '🌙 Nights from night 4 (Gold & Iron+) · more often in 🎄 December · 🧱 One Block + 🌍 Wild World',
  mawSpinner: '🌙 Rare: night 6+ (One Block Dunes+), only ONE giant at a time · more likely on 🩸 Blood Moons · 🧱 One Block + 🌍 Wild World',
  mittMangler: '🌙 Rare: night 6+ (One Block Dunes+), only ONE giant at a time · more likely on 🩸 Blood Moons · 🧱 One Block + 🌍 Wild World',
  gravemaw: '🌙 Rare: night 6+ (One Block Dunes+), only ONE giant at a time · more likely on 🩸 Blood Moons · 🧱 One Block + 🌍 Wild World',
  crimsonHush: '🌙 Rare: night 6+ (One Block Dunes+), only ONE giant at a time · more likely on 🩸 Blood Moons · 🧱 One Block + 🌍 Wild World',
  tallGrin: '🌙 Rare: night 6+ (One Block Dunes+), only ONE giant at a time · more likely on 🩸 Blood Moons · 🧱 One Block + 🌍 Wild World',
  santaKrampus: '🌙 Rare: night 8+ (Deepdark+) · more likely on 🩸 Blood Moons and in 🎄 December · 🧱 One Block + 🌍 Wild World',
};

const STAGES = ['Forest', 'The Mines', 'Coal & Copper', 'Gold & Iron', 'Frostbite', 'Dunes', 'Deepdark', 'Bonefields', 'Nightmare', 'THE END'];
export function journalTab(id) {
  const m = MONSTERS[id];
  if (m.boss) return 'bosses';
  if (m.gigantic) return 'giants'; /* v39 */
  if (m.cartoon) return 'cartoons'; /* v43 */
  if (m.cinder) return 'cinder';
  if (m.wild) return 'mobs';
  return 'horror';
}
export function journalWhere(id) {
  const m = MONSTERS[id];
  if (JOURNAL_WHERE[id]) return JOURNAL_WHERE[id];
  if (m.cinder) return '🔥 The Cinderdeep (the fire dimension)';
  let s = `🌙 Nights from night ${m.from}`;
  if (m.stageFrom) s += ` (One Block stage ${STAGES[m.stageFrom] || m.stageFrom}+)`;
  return s + ' · 🧱 One Block + 🌍 Wild World';
}
export const JOURNAL_TABS = [['all', '📓 All'], ['horror', '😱 Horror'], ['giants', '🗻 Gigantic'], ['cartoons', '🎬 Cartoons'], ['mobs', '🧟 Mobs'], ['bosses', '👑 Bosses'], ['cinder', '🔥 Cinderdeep']];
