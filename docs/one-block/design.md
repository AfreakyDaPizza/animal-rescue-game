# 🧱🔫 One Block Horror but Guns

Third game in this repo (after Animal Rescue and Fly for Eggs). URL: https://afreakydapizza.github.io/animal-rescue-game/one-block/

Code: `one-block/` (own Vite page, plain JavaScript + three). It imports nothing from `src/` or `fly-for-eggs/src/`. Every model, texture and sound is new. Saves use `localStorage` keys `one-block-*`.

## What the kid asked for (Issue #41)

> One Block (like the "one block" survival genre): you stand on one block that keeps giving new blocks when you break it; later you get chests with loot, guns and ammo. Day, night, midnight, dawn; every 5th night is a whole-night BLOOD MOON with 2x monsters. Crafting works like Minecraft (crafting grid + recipes). Guns must be REALLY detailed 3D models (the Snowy Bunker guns were not good enough — do better). Character = an original blocky character with pixel tools. Spawn at a Hub, choose Easy or Hard, respawn when you die. Each night a floating platform appears with good loot guarded by a monster; the platform stays. Animals spawn. "Don't use any of the resources from the 2 other games." Press Esc to leave the run back to the Hub, rewarded with 💎 gems; gems buy classes. Horror monsters spawn at night with scary sounds/music.

Later comments on 2026-12-22:
- Monsters should not all act the same. Some stalk you and then attack, some climb walls, and they should have cool animations.
- Chests have a 10% chance to appear per break. They sometimes hold a gun, but mostly emeralds, armour, ammo boxes and ammo packs.
- Stages change after this many total blocks: 100 > 200 > 350 > 500 > 700 > 950 > 1250 > 1600 > 2000 > THE END. THE END lasts forever, and any block can appear there except crafting blocks. Tech blocks are rare.
- Mining can spawn mobs, including a friendly villager.
- Guns need fire modes (B/G), red crit headshots, R to reload and right-click to aim. Add a Gun Smith Table with tabs and costs, and an Ammo Table with calibres.
- Ideas for later: an attachment table with a Z inspect view, security/defence blocks (turrets, tesla, lasers, mines, keypad doors, cameras, alarms), and hiring villager workers and guards with emeralds.

Parent rules (2026-12-22): realistic guns are OK, but you can shoot **monsters only**. Animals and villagers can't be hurt, and bullets pass through them. No blood or gore: monsters crumble into dark dust. Everything must be original, with no copies of existing characters (Siren Head, Cartoon Cat, SCP-096 and so on).

## How to play

| Key | What it does |
|---|---|
| WASD / Space / Shift / C | Move, jump, run, sneak (sneaking stops you walking off edges) |
| Left click (hold) | Break a block, hit with a tool, shoot |
| Right click | Place a block, open a block, eat or wear the held item, aim down sights with a gun |
| E | Open the block you look at, talk to an animal or Villager, or open your bag + crafting |
| R / B (or G) | Reload / change fire mode (semi, burst, auto) |
| F | Eat food, use a Mend Kit, wear armour, open an Ammo Box |
| 1–9 / mouse wheel | Choose a hotbar slot |
| V | First person / third person |
| H | Hide the help box |
| Esc | Pause. Press it again (or tap the button) to leave to the Hub and collect 💎 gems |

Phones get a joystick, Break/Fire, Place/Use, Jump, Aim and Reload buttons, plus 👁️ 🎒 ⏸ at the top right.

## Decisions (our own versions)

- **Hub:** a floating island. Walk into the green portal for Easy or the red one for Hard, or press ▶ Play. The Class Stall (press E) sells 7 classes for gems. Cages show statues of the monsters.
- **Classes:** Survivor (free), Gunslinger, Miner, Tank, Scout, Medic, Night Owl. The numbers are in `CLASSES` in `one-block/src/data/balance.js`.
- **The One Block:** 9 stages plus THE END (`ONE_BLOCK_PHASES`):
  - Meadow → Quarry → Dunes → Frostbite → Deepdark → Rustlands → Bonefields → Glimmer Caves → Nightmare → THE END. THE END can give any natural block.
  - Each break has a 10% chance of a 📦 Loot Crate (`CHEST_CHANCE`). If you are unlucky, a crate is guaranteed every 25 breaks.
  - Animals, a 🧑‍🌾 Villager or a surprise monster can pop out of the block (`BLOCK_MOBS`).
- **Loot Crates:** mostly 💚 emeralds, armour, Ammo Boxes and ammo packs, with a 22% chance of a gun. Emeralds turn into 💎 gems when you leave. Villagers also trade with them.
- **Night platforms:** every night a floating nightstone platform appears 13–22 blocks away with a 👑 guardian (a big monster with a purple ring). Build a bridge, beat the guardian, and the 🌙 Night Cache opens: a better gun, lots of ammo and emeralds. Platforms stay forever.
- **Day and night:** a whole day is 7 minutes (`DAY_SECONDS`): day → dusk → night → midnight → dawn. Every 5th night is a 🩸 Blood Moon with a red sky, red eyes, twice the monsters and a heartbeat sound. At dawn the monsters crumble.
- **Monsters:** 10 original monsters (`one-block/src/data/monsters.js`; models in `one-block/src/monsterModels.js`):

  | Monster | What it does |
  |---|---|
  | The Fogwalker | Floats over the void |
  | Pale Crawler | Runs in packs, climbs walls, lunges |
  | Grin Toon | A rubber-hose cartoon blob that hops over gaps and climbs |
  | The Mimic | Looks like a cow, then reveals itself |
  | Hollow Dweller | A stalker: freezes when you look, then lunges; climbs walls; hates torches |
  | The Knocker | Knocks on your blocks and smashes them |
  | Antlerfiend | Circles you, hides when you look, then dashes in |
  | The Watcher | Vanishes when you look at it, then comes closer |
  | Horned Howler | Its scream shakes the screen and slows you |
  | Static Tower | Radio-static aura that hurts you when you're close |

  They rise up out of the void at night.
- **Guns** (`GUNS` in `balance.js`, models in `one-block/src/gunModels.js`, a few hundred small parts each):

  | Gun | Calibre |
  |---|---|
  | Vex-9 Pistol | 9mm |
  | Ironhide Revolver | .357 Magnum |
  | Hornet SMG | 9mm |
  | Ranger-7 Rifle | 5.56 |
  | Thunder Pump shotgun | 12 Gauge |
  | Longwatch Sniper | .308, with a scope overlay |

  Guns have ADS, recoil, muzzle flash with light, a magazine that drops out on reload, flying casings, shell-by-shell shotgun reloads, a sniper bolt, a revolver cylinder, fire modes and headshots (red `CRIT` numbers, ×1.75). You get guns from Loot Crates, Night Caches, Villagers, or the Gun Smith Table.
- **Crafting:** a 2×2 grid in your bag, 3×3 at the Workbench, and a recipe book where you tap to craft. The Kiln turns ore into ingots. The Gun Smith Table has tabs and material costs. The Ammo Table shows each calibre and which guns use it.
- **Health and hunger:** hearts and hunger icons. Food comes from the friendly animals (milk, eggs, truffles), Duskberries and Roast Grumpkin. Mend Kits heal you. Armour vests take a percentage off damage.
- **Dying:** you respawn on the One Block. On Easy you keep everything. On Hard your items drop in a 💀 Lost Bag that you can walk back to.
- **Gems on leaving:** 6 per night survived, 1 per monster, 8 per guardian, 1 per 12 blocks, plus your emeralds. Hard gives ×2. The numbers are in `GEMS`.
- **Saves:** one island per difficulty, saved every 10 seconds and when you leave.

## Tech notes

- `one-block/src/world.js`: block storage plus one merged mesh per 16³ chunk (opaque, cut-out and glow), with simple ambient occlusion, voxel raycasts and box collision.
- `one-block/src/textures.js`: every pixel texture and item icon is drawn with code on a canvas. Gun icons are rendered from the real 3D models.
- `one-block/src/guns.js`: the view model is drawn in its own little scene on top, so guns never poke into walls.
- `one-block/src/audio.js`: every sound is WebAudio maths (drones, static, knocks, distorted screams, gunshots).
- Dev preview pages for the models are at `one-block/dev/guns.html` and `one-block/dev/monsters.html` (not part of the build).
- Console test helpers: `game.dev.time(0.75)`, `game.dev.night(5)`, `game.dev.give('rifle')`, `game.dev.spawn('knocker')`, `game.dev.ob(1999)`.

## Pictures

Pictures are in `docs/pics/ob1-*.png`:
- Game screens: `hub`, `day`, `night`, `bloodmoon`, `crafting`, `gunsmith`, `ammotable`, `villager-trade`, `ads-rifle`.
- Each gun: `gun-pistol`, `gun-revolver`, `gun-smg`, `gun-rifle`, `gun-shotgun`, `gun-sniper`, plus `gun-rifle-closeup`, `gun-sniper-scope` and `gun-sights`.
- Monsters and animals: `monsters`, `monsters-bloodmoon`, `mimic-reveal`, `animals`.

## Next (not done yet)

- **Attachment Table + Z inspect view:** scopes, silencers, lasers, grips and extended mags that snap onto the 3D gun.
- **Defence blocks** (rare drops in later stages and THE END): Sentry turret (shoots monsters), tesla tower, laser tripwire, landmines disguised as blocks, keypad door with a 4-digit code, cameras plus a monitor, motion lights, alarm/radar.
- **Hiring Villagers with emeralds:**
  - Workers: miner, lumberjack, farmer, builder.
  - Guards: melee, shield, bow, with follow and hold orders. Guards only fight monsters.
- More guns (LMG, more pistols and rifles), more monsters and bosses, and a bestiary/Index in the Hub.
