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
| WASD / Space | Move, jump |
| Shift (or C) / Ctrl or double-tap W | Crouch (stops you walking off edges) / sprint. You can change these keys in Settings. |
| Left click (hold) | Break a block, hit with a tool, shoot |
| Right click | Place a block, open a block, eat or wear the held item, aim down sights with a gun |
| E | Open the block you look at, talk to an animal or Villager, or open your bag + crafting |
| R / B (or G) | Reload / change fire mode (semi, burst, auto) |
| F | Eat food, use a Mend Kit, wear armour, open an Ammo Box |
| 1–9 / mouse wheel | Choose a hotbar slot |
| V | First person / third person |
| H | Hide the help box |
| Esc | Pause. Press it again (or tap the button) to leave to the Hub and collect 💎 gems |

PC only since v7. Phones and tablets show a "play on a computer" screen.

## Decisions (our own versions)

- **Hub:** a floating island. Walk into the green portal for Easy or the red one for Hard, or press ▶ Play. The Class Stall (press E) sells 7 classes for gems. Cages show statues of the monsters. (v31: the portals stand in one row, there is a 👾 Monster Gallery wing and a 🎯 Shooting Range, and the Class Stall has a new panel. See v31.)
- **Classes:** Survivor (free), Gunslinger, Miner, Tank, Scout, Medic, Night Owl. The numbers are in `CLASSES` in `one-block/src/data/balance.js`.
- **The One Block:** 9 stages plus THE END (`ONE_BLOCK_PHASES`):
  - Stage order (changed 2026-12-22 because the kid asked):

    | Stage | Starts at | What comes out |
    |---|---|---|
    | 🌲 Forest | 0 | grass, dirt, logs, leaves, saplings, animals |
    | ⛏️ The Mines | 100 | stone, cobble, gravel, clay, glowshrooms |
    | Coal & Copper | 200 | |
    | Gold & Iron | 350 | |
    | ❄️ Frostbite | 500 | |
    | 🏜️ Dunes | 700 | |
    | 🌑 Deepdark | 950 | |
    | 🦴 Bonefields | 1250 | |
    | 😱 Nightmare | 1600 | |
    | THE END | 2000 | any natural block |

    The old Rustlands and Glimmer Caves stages were dropped to fit the 10 thresholds. Their blocks moved into Dunes, Deepdark and Bonefields.
  - Each break has a 10% chance of a 📦 Loot Crate (`CHEST_CHANCE`). If you are unlucky, a crate is guaranteed every 25 breaks.
  - Animals, a 🧑‍🌾 Villager or a surprise monster can pop out of the block (`BLOCK_MOBS`). Animals come twice as often in the Forest.
- **Drops:** a broken block drops a small spinning item on the ground. Walk near it and it flies to you (magnet, `DROP_MAGNET`) with a pickup sound.
  - Drops from the One Block always land on top of it, so they never fall off.
  - Drops from other blocks pop out where the block was. If nothing is under them, they fall into the void and are lost.
  - Drops blink and disappear after 5 minutes (`DROP_LIFETIME`). They are saved with your island.
  - Breaking a Loot Crate or Kiln drops what was inside it.
- **Pickaxe tiers** (`tier` in `one-block/src/data/blocks.js`; any block that is mined with a pickaxe needs one):

  | Block | Pickaxe needed |
  |---|---|
  | Stone, Cobble, Coal and other stone-type blocks | Wood (or better) |
  | Copper Ore, Iron Ore | Stone |
  | Gold Ore, Gunmetal Ore | Iron |
  | Glimmer Ore, Voidstone, Abyss Core | Gunmetal |

  - With the wrong tool, mining is very slow (speed ×0.2), the crack overlay still shows, and **nothing drops**. A hint "⛏️ Needs Stone Pickaxe" shows when you look at the block (on the One Block it shows what is inside).
  - Gunmetal Ore needs only an Iron pick, so you can always make a Gunmetal pick.
  - **Fair rule:** breaking the One Block with the wrong tool still counts toward the stage and gives you the next block, so you can never get stuck. It just drops nothing.
  - **Progression check:**
    1. The Forest (100 breaks, about 20 logs) gives far more wood than you need: 3 logs make a Workbench, sticks and a Wood Pickaxe.
    2. The Mines give cobble for a Stone Pickaxe and a Kiln.
    3. Coal & Copper gives fuel and copper.
    4. Gold & Iron gives iron for an Iron Pickaxe.
    5. A few logs keep appearing in later stages, and you can plant saplings.
- **Saplings:** they drop from leaves. Plant one on Mossy Turf or Loam and it grows into a tree after about 60 seconds (`SAPLING_GROW_SECONDS`).
- **New ores:** Copper (copper ingots make ammo casings) and Gold (Villagers buy it; it is used in the Revolver and Sniper). Soot Ore is renamed Coal Ore, Rustvein is renamed Iron Ore, and Slate is renamed Stone.
- **Loot Crates:** mostly 💚 emeralds, armour, Ammo Boxes and ammo packs, with a 22% chance of a gun. Emeralds turn into 💎 gems when you leave. Villagers also trade with them.
- **Night platforms:** every night a floating nightstone platform appears 13–22 blocks away with a 👑 guardian (a big monster with a purple ring). Build a bridge, beat the guardian, and the 🌙 Night Cache opens: a better gun, lots of ammo and emeralds. Since v9 a platform lasts only 2 days, then crumbles (see v9).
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

## v3 (2026-12-22): "ADD MORE GUNS AND ADD MORE MONSTERS"

### 6 new guns

All of them are in `GUNS` in `balance.js`, with models in `gunModels.js`. Each has a Gun Smith recipe (`GUNSMITH` in `items.js`), and each appears in the `GUN_WEIGHTS` rows for the stages listed below. Those rows give the drop chance for Loot Crates (22% gun chance) and night platforms (one stage later). Blood Moon night caches and the Colossus pick from `BLOOD_MOON_GUNS` instead.

| Gun | Calibre | What's special | Stages where it drops |
|---|---|---|---|
| Wasp Machine Pistol | 9mm | Auto, burst or semi; very fast | Coal & Copper, Gold & Iron |
| Twin Thunder | 12 Gauge | Double-barrel break-action: barrels tip open, shells pop out | Forest, Mines, Gold & Iron, Dunes |
| Tri-Shot Bullpup | 5.56 | Burst rifle with a glowing optic | Frostbite → THE END |
| Sentinel DMR | .308 | Marksman rifle with a scope | Dunes → THE END, Blood Moon |
| Grinder LMG | **7.62mm Belt Rounds** (new calibre) | 100-round box | Deepdark → THE END, Blood Moon |
| Sunburst Flare Gun | **Flare Shells** (new calibre) | See below | Forest → Coal & Copper, Blood Moon |

- **Sunburst Flare Gun:** the flare flies in an arc, burns for 30 seconds (`FLARE_SECONDS`) and **lights up the dark**. Light-hating monsters (Hollow Dweller, The Unlit) keep away from it. A direct hit does 25 damage.
- The Ammo Table makes the new calibres, and Ammo Boxes can contain them.

### 8 new monsters (our own ideas, inspired by the kid's list)

All of them are in `data/monsters.js`, with models in `monsterModels.js` and brains in `monsters.js`. They crumble to dust like the others.

| Monster | From | What it does |
|---|---|---|
| 🌲 **The Trailkeeper** | night 3 | Remembers your footsteps and follows your trail. Twigs snap and whispers come from your left or right (stereo). Then it ambushes you from behind. |
| 👾 **Null Shade** | night 4 | Skips through space in short blinks. Near it the screen glitches **softly**: RGB split, slow scanlines, the hotbar jitters, "corrupted" HUD text, tiny stutters. **No flashing or strobe.** |
| 🪝 **Rafter Hanger** | night 4 | Hangs under leaves and overhangs and grabs you when you walk underneath. Break its block and it vanishes. |
| 👂 **The Listener** | night 5 | Blind; hunts by **noise**. Running, shooting and mining are loud. Sneaking (C) or standing still makes it lose you. It hits hard (9) but isn't instant death. A 👂 noise meter shows on the HUD when it's near. |
| 🧍 **The Copycat** | night 5 | Looks like another blocky survivor waving at you. If you get close or stare, it reveals itself. |
| 🌑 **The Unlit** | night 7, Gold & Iron stage | Only moves in the dark. Torches, flares, or looking at it with your head-lamp freeze it. |
| 🌀 **The Unwound** | night 6, Frostbite stage | Twists reality: the sky changes colour, the moon disappears, about 10 nearby blocks swap textures, and animals spin and hop. Everything goes back to normal when it's beaten or far away. Swapped blocks are never saved, and breaking one gives the real block. |
| 👹 **The Crimson Colossus** | Blood Moon at midnight, from night 10 | A 7 m boss with a ground pound. Loot: 30 emeralds, a Blood Moon gun, ammo and ingots, plus 25 gems (`GEMS.perBoss`). |

Monsters that are not used as night-platform guardians: Watcher, Mimic, Pale Crawler, Hanger, Copycat, Colossus, Unwound, Unlit, Trailkeeper, Null Shade.

## v4 (2026-12-22): "HOW ABOUT THE LASER STUFF AND THE REINFORCE THING"

Defences are made at the 🛡️ **Defence Bench**. You build the bench at a Workbench from iron, copper and planks. The recipes and all the numbers are in `DEFENCE_RECIPES` and `DEFENCE` in `balance.js`; the code is in `one-block/src/defences.js`. Defences only ever hurt **monsters**, never you, animals or Villagers. Monsters (the Knocker, for example) can't break defence blocks or reinforced blocks.

| Block | What it does |
|---|---|
| 🔴 **Laser Emitter** | Place two in a straight line, up to 10 apart, with open air between. A red beam links them, and a monster crossing it sounds an alarm. Any block in the way cuts the beam. |
| 🟠 **Burning Laser Emitter** | Made from 2 Laser Emitters plus gold and coal. The orange beam also burns monsters (14 damage per second). |
| 🔫 **Sentry Turret** | A turret head turns and shoots monsters within 14 blocks that it can see. It uses 1 round per shot from its own ammo box: press E on it and put in 9mm, 5.56 or 7.62 rounds. It warns you when it runs dry. |
| ⚡ **Tesla Coil** | Zaps the nearest monster within 6 blocks with lightning every 1.4 s. No ammo needed. |
| 💥 **Hidden Mine** | Looks like Mossy Turf. It pops when a walking monster steps on it (45 damage, 3-block radius) and is used up. |
| 🔢 **Keypad Door** | When you place it, you choose a 4-digit code. Press E and type the code to open it for 4 seconds; it closes again once you're through, or press E on it while it's open. A door placed on top of another door copies its code, so 2-high doors work. |
| 💡 **Motion Light** | At night it lights up when you or a monster come within 7 blocks. Light-hating monsters (Hollow Dweller, The Unlit) treat it like a torch. |
| 📡 **Alarm Radar** | Spinning dish. The HUD shows "📡 3 monsters near" and it beeps while monsters are within 22 blocks. |
| 🧱 **Reinforced Cobble / Planks / Brick / Glass** | A block plus iron at the Defence Bench (4 per iron), or 8 cobble plus 1 gunmetal ingot in a crafting grid. Monsters can't break them. You can still mine them; cobble, brick and glass need a stone pickaxe. |

- **Rare drops:** from the Deepdark stage onward, and in THE END, each One Block break has a 3% chance (`DEFENCE.rareChance`) of giving a defence block instead. That can be a laser, a sentry, a tesla coil, a mine, a motion light, a radar or reinforced cobble.

## v5 (2026-12-22): the kid played it

The kid said: "CONTROLS DOESNT WORK YOU CANT CROUCH", "EZ BRIDGE … AUTO CROUCH AVAILABLE IN SETTINGS", "THERES ARMOUR … INVENTORY UI IS SOO UGLY I WANT THE REAL LOOKING ONE", "THE HOLLOW DWELLERS AI SO STUPID IT JUMPS OFF THE PLAYFORM…", "AMMO BOX IS TO STORE AMMO", and "I DONT THINK SPRINTING WORKS".

- **Controls:**
  - **Shift = crouch** (held; C also works, and phones get a 🧎 toggle button). Crouching lowers the camera, makes you 3× slower and quiet for The Listener, and stops you walking off edges.
  - **Ctrl or double-tap W = sprint.** Sprint is about 1.6× walk speed (7.4 vs 4.6 m/s), adds a small FOV kick and a 🏃 HUD pill, and drains hunger 2× as fast.
  - Ctrl+W closes a browser tab, so during a run the page asks "Leave site?" first.
  - ⏸ → Settings → **Controls** lets you change every key.
  - Measured by `game.dev.testMove()`: walk 4.55, sprint 7.32, double-tap W 7.32, crouch 1.59 m/s.
- **Easy Bridge** (Settings toggle, on by default): walk off an edge while holding a block and a block goes under your feet.
  - It uses real blocks. When the hotbar stack runs out it refills from the same block type in your bag.
  - When you have no blocks left, **Auto crouch at edges** (its own setting, also on) stops you at the edge.
  - Tested by `game.dev.testBridge()`: 5 + 10 cobble gave 15 blocks placed, 0 left, and the player stopped at the end of the bridge. No infinite blocks.
- **Inventory:** a new classic grey bevelled pixel-style inventory (Pixelify Sans font, our own CSS). It has:
  - a player preview, 4 armour slots (helmet, chest, legs, boots) and an off-hand slot (a torch there lights up around you);
  - 2×2 crafting, 27 bag slots and the hotbar;
  - drag and drop, click, right-click split and shift-click.

  The Workbench, Kiln, chests, Gun Smith, Ammo Table, Defence Bench and Villager use the same style. There are new helmets, leggings and boots in Padded, Plate and Riot. A full set protects 20%, 40% or 60% (max 80%), split head 20%, chest 40%, legs 25%, boots 15%. The armour shows on your character.
- **Ammo Box:** now a block you place to **store ammo** (ammo only, stacks up to 999), opened with E.
  - Guns reload from your bag first, then from Ammo Boxes within 6 blocks.
  - Loot gives **Ammo Packs** instead (F = random ammo).
  - The Sentry keeps its own ammo box.
- **Monster AI overhaul** (`monsters.js`):
  - BFS pathfinding over the block grid, recomputed every ~0.5 s: walk, step up 1 block, drop up to 3, jump 1–2 block gaps.
  - An **edge guard** means monsters never walk or lunge off into the void.
  - Attacks have a wind-up and a cooldown, and hits land reliably.
  - If a monster can't reach you: climbers climb, the Knocker smashes non-reinforced blocks, and the rest wait, then after 20 s crumble and come back closer.
  - Stalkers still freeze when watched, but rush you after 6 s of staring.
  - **Day spawns in dark places** (under roofs with no torch, and sometimes in the gloomy stages): Hollow Dweller, Pale Crawler, Knocker, Grin Toon.
  - Knockback is gentler.
- **AI test** (`game.dev.testAI(ids, 60)`): every monster gets 60 s on a small island with a bridge, a 1-block gap and a step up.

  | Island | Result |
  |---|---|
  | Small island (player reachable) | **No monster fell off; every one reached the player and hit.** The Watcher is the slowest because it teleports (reached at 13 s). |
  | Player on a far island nobody can reach | **None fell**; they waited or respawned closer. |

  Small-island results:

```
{'id': 'fogwalker', 'fell': False, 'reachedAt': 5, 'minDist': 0, 'hits': 39}
{'id': 'paleCrawler', 'fell': False, 'reachedAt': 2, 'minDist': 0, 'hits': 42}
{'id': 'grinToon', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'mimic', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'hollowDweller', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'knocker', 'fell': False, 'reachedAt': 4, 'minDist': 0, 'hits': 40}
{'id': 'antlerfiend', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'watcher', 'fell': False, 'reachedAt': 13, 'minDist': 1.4, 'hits': 24}
{'id': 'hornedHowler', 'fell': False, 'reachedAt': 5, 'minDist': 0, 'hits': 39}
{'id': 'staticTower', 'fell': False, 'reachedAt': 5, 'minDist': 0, 'hits': 39}
{'id': 'trailkeeper', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'glitch', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 40}
{'id': 'listener', 'fell': False, 'reachedAt': 3, 'minDist': 0, 'hits': 41}
{'id': 'copycat', 'fell': False, 'reachedAt': 2, 'minDist': 0, 'hits': 41}
{'id': 'unlit', 'fell': False, 'reachedAt': 2, 'minDist': 0, 'hits': 41}
{'id': 'anomaly', 'fell': False, 'reachedAt': 6, 'minDist': 0, 'hits': 39}
{'id': 'bloodGiant', 'fell': False, 'reachedAt': 5, 'minDist': 0, 'hits': 26}
```

## v6 (2026-12-22)

- **"TOO MANY MONSTERS SPAWN AT ONCE":** `MONSTER_CAP` in `balance.js` sets how many monsters can be alive at the same time.

  | Nights | Max alive |
  |---|---|
  | 1–2 | 2 |
  | 3–4 | 4 |
  | 5+ | 6 |

  - Blood Moon doubles the cap. Easy is ×0.75 and Hard ×1.25.
  - Monsters arrive **one at a time**, every 15–25 s (`MONSTER_SPAWN_MIN` / `MONSTER_SPAWN_MAX`). Pale Crawler packs never go over the cap.
- **Creepy voices, all our own WebAudio synths** (no downloaded clips). Every monster has its own idle, chase and attack sound in `VOICES` in `audio.js`.

  | Monster | Voice |
  |---|---|
  | Mimic | Garbled half-animal "words" (noise through vowel filters plus a detuned growl with a slow pitch wobble), a reveal sting, and a rising layered shriek when it gets **enraged** below half health (it also hits harder). |
  | Knocker | Knock… knock… knock… pause… knockknockknock, with a room echo, played from one of YOUR blocks near you so you hear which side. |
  | Antlerfiend | High raspy shrieks, clicking, huffing breaths, and far-away calls with echo. |

  - Sound is real 3D (HRTF panner), so you can tell direction and distance.
  - A limiter on the master keeps it from being ear-splitting, and the volume slider still applies.
- **"Guns look crazy in the UI but when holding it all the textures gone":** the held view model now has its own studio lighting.
  - It has key, fill and rim lights plus a small RoomEnvironment reflection map, and it is drawn in its own pass with no fog.
  - Only a slight tint of the world light reaches it (for example red on a Blood Moon).
  - Compare `ob6-gun-night-before.png` with `ob6-gun-night-after.png`.
- **Secret admin:** a red "Strange Button" is hidden behind the first monster cage in the Hub (v31: on the narrow path behind the gallery's north row). Press E and type the password.
  - The code stores only a cyrb53 hash, in `one-block/src/admin.js`.
  - Once unlocked (remembered in `localStorage`), **F8** opens it in the Hub or during a run.
  - What it can do:
    - choose the next One Block block, or a queue of blocks, or a Loot Crate;
    - spawn any monster;
    - give gems;
    - give any item, gun or ammo;
    - set the night number;
    - force a Blood Moon;
    - set the time of day;
    - turn on god mode.
- **"It doesn't say what it is when you hold it out":** switching slot or picking something up shows the item name above the hotbar for 2 s, in a rarity colour (white, green, blue, purple, gold).
  - For guns it also shows the calibre and ammo, for example "Ranger-7 Rifle · 5.56mm · 30/90".
  - Hovering an item in any panel shows a tooltip with its stats.

## v7 (2026-12-22): PC only

The kid said: "NO MOBILE VERSION ONLY PC".

- `one-block/src/boot.js` checks the device before the game loads.
- Touch-only phones and tablets (no fine pointer) get a full-screen **"🖥️ One Block Horror is PC only. Play on a computer with a keyboard and mouse."** card in the game's style (`ob7-pc-only.png`), and the game is not loaded at all.
- A touch laptop with a mouse or trackpad still plays. It reports `(any-pointer: fine)`.
- The touch joystick and buttons, the phone crouch button and the phone low-graphics default are removed.

## v8a (2026-12-23): "bruh im using small pc and i cant move my cam at all"

- **Mouse lock:**
  - Every click on the game asks for mouse lock again.
  - It uses `unadjustedMovement` when the browser supports it, and falls back to normal mouse lock if not.
  - It listens for `pointerlockerror` and failed lock requests.
- **If mouse lock doesn't work:** the game switches to **drag to look**. Click-and-drag with the mouse, trackpad, pen or touch screen, and a hint pops up. You can also turn it on in Settings ("👆 Drag to look").
- **Keyboard look:** the arrow keys turn the camera, and you can rebind them in Controls. WASD still moves.
- **Settings:** a wider mouse-sensitivity slider and **Invert Y**.
- **PC-only card:** it now has an "⌨️ I have a keyboard — play anyway" button, and pressing any key also lets you in. This means a touch laptop or small PC whose browser reports no fine pointer can still play.
- **Tested headless:**
  - When mouse lock is denied, the game switches to drag mode, and dragging turns the camera (yaw 0 → 0.63).
  - Holding → turns about 2.4 radians a second.
  - Holding ↑ looks up.
  - On a phone, "play anyway" loads the game.

## v8b (2026-12-23): "the rest?"

### 🔧 Attachments

Make the **Attachment Table** at a Workbench (glass, iron, planks). It crafts parts (`ATTACH_RECIPES`) and fits them. You can also press **Z** with a gun to open the **3D inspect view**: the gun floats in the middle, you drag to turn it, and you pick a part for each slot.

| Part | Slot | What it does |
|---|---|---|
| Red Dot Sight | optic | ADS zoom 1.35×, spread ×0.85 |
| Holo Sight | optic | ADS zoom 1.6×, spread ×0.85 |
| 4x Scope | optic | Zoom 4×, uses the scope screen |
| Suppressor | muzzle | 30% noise (The Listener barely hears you), quiet shot sound, 95% damage |
| Laser Sight | side | Hip-fire spread ×0.55; the red beam shows when you're not aiming |
| Foregrip | under | Recoil ×0.7 |
| Extended Mag | mag | Magazine ×1.5 |
| Tactical Stock | stock | Recoil ×0.8, spread ×0.9 |

- Every part shows on the 3D gun (`attachmentModels.js`), and the sights move your aim point.
- The numbers are in `ATTACHMENTS` in `balance.js`. Parts also come from Loot Crates and Night Caches.
- **2 more guns:**
  - **Stinger PDW** (9mm, 40 rounds)
  - **Thunderclap .50** (new .50 calibre, 32 damage)

### 📷 Security cameras

Make **Security Cameras** and a **Camera Monitor** at the Defence Bench.

- A camera looks the way you face when you place it and slowly pans, with a blinking red light.
- Press E on the monitor (or hold it and press F) to see live views: 320×180 at about 6 fps, with ◀ ▶ to switch camera.

### 🧑‍🌾 Hiring Villagers

Press E on a Villager and choose **Hire** to pay emeralds (`HIRE` in `balance.js`). Press **X** to give orders: follow, hold here / work here, or dismiss.

**Workers** use the nearest Loot Crate as their chest.

| Worker | What it does |
|---|---|
| ⛏️ Miner | Breaks the One Block every 6 s with a stone pickaxe. Stage progress counts, and the drops go in the chest. |
| 🪓 Lumberjack | Chops trees log by log, clears the leaves and replants a sapling. |
| 🧺 Farmer | Collects milk, eggs and truffles from your animals. |
| 🧱 Builder | Takes blocks from the chest and extends the island edge. |

**Guards** fight **monsters only**.

| Guard | Style |
|---|---|
| 🗡️ Blade | Up close |
| 🛡️ Shield | Tough; takes half damage |
| 🏹 Bow | Shoots from far away |

- Guards level up every 5 kills, with more damage and health each level.
- If beaten, a guard comes back at the One Block after 60 s.
- Headless test (40 s plus 20 s):
  - The Miner broke the One Block 7 times into the chest.
  - The Lumberjack chopped a 4-log tree.
  - The Builder placed 13 cobble.
  - The Farmer collected milk.
  - The guards killed a Pale Crawler.
- Not done yet: real farm crops (there are no crops in the game yet), so the Farmer tends animals for now. (Beds were added in v9.)

## v9 (2026-12-23): crops, beds, guards with guns

The kid answered "k" to "crops and beds next?" and said "bow guard can carry guns".

### 🌾 Farming
- Craft a **Hoe** (wood, stone, iron or gunmetal) and right-click Mossy Turf or Loam to make **Farmland**.
- **Seeds:** Wheat Seeds drop from grass and leaves. The Forest-stage One Block also drops Wheat Seeds, Carrots, Potatoes or Pumpkin Seeds (15%, `SEED_DROP_CHANCE`).
- **Crops:** Wheat, Carrot, Potato and Pumpkin each have 4 growth stages with their own pictures, about 35 s per step (`CROP_STAGE_SECONDS`). There is no water in the game, so watering is skipped.
- **Harvest:**

  | Crop | When ready | Not ready yet |
  |---|---|---|
  | Wheat | wheat + seeds | the seed back |
  | Carrot | 2–3 carrots | the seed back |
  | Potato | 2–3 potatoes | the seed back |
  | Pumpkin | a Grumpkin + seeds | the seed back |

- **Food:**
  - Bread: 3 wheat.
  - Baked Potato: Kiln.
  - Grumpkin Pie: pumpkin + egg + wheat.
  - Raw carrots can be eaten.
- **Farmer worker:** harvests ready crops into its chest and replants them, plants seeds from the chest on empty farmland, and still tends the animals.
- **Tested headless:** tilling, planting and growing to "ready" all worked, and the Farmer harvested into the chest and replanted.

### 🛏️ Beds
- **Craft:** a Bed from 3 Gloomleaf and 3 planks. It places as a 2-block-long, low bed.
- **E on the bed:** sets your respawn point.
- **Sleeping:** at night, E skips to dawn, but only with no monsters within 14 blocks. On a Blood Moon you get "You can't sleep during a Blood Moon!".
- **Respawn:** when you die you come back at your bed, and beaten guards come back at the nearest bed.
- **Tested headless:** placing, sleeping (time jumped to dawn), the Blood Moon refusal and the respawn point all worked.

### 🌑 Night platforms break
The kid said: "After 2 days, at day 3, day one platform breaks".

- Each night platform lasts `PLATFORM_LIFETIME_DAYS = 2` (in `balance.js`) full days.
- **Warning:** on the evening before it breaks, a "⚠️ Night N platform will collapse at dawn!" warning appears and cracks show on its top.
- **Collapse:** at dawn on day 3 it crumbles. There's a rumble and a screen shake, and its blocks tumble into the void. Any loot left in the Night Cache is lost, and so are your own blocks built on it.
- **Tested headless:** a platform born on night 1 still had all 60 blocks on day 2, and had 0 on day 3 with its loot gone.

### 🔫 5 more guns
The kid said: "ADD MORE GUNS LIKE WILDCAT OR HANDGUN OR ANYTHING".

| Gun | Ammo | What's special |
|---|---|---|
| **Wildcat Lever Carbine** | .357 | Lever action: the lever swings after every shot, and it loads one round at a time |
| **Warden 9 Compact** | 9mm | Compact service handgun |
| **Bulldog .45** | new **.45 ACP** rounds | Heavy steel handgun |
| **Breacher Auto-12** | 12 Gauge | Semi-auto tactical shotgun with a box magazine |
| **Hawkeye Bullpup** | .308 | Bullpup sniper with a built-in scope and a bolt action |

- Every one has a Gun Smith recipe, a place in the stage loot tables (`GUN_WEIGHTS`), and attachment slots. The Breacher and the Hawkeye are also in Blood Moon loot.
- Under the hood: one-round reloads and hand-cycled actions are now set by gun flags (`perRound`, `action: 'pump' | 'bolt' | 'lever'`).

### 🔫 Guards with guns
- **Give a gun:** press E next to a guard (or use 🔫 Gun in the X menu). "Give my …" puts your held gun in its hands, and there's also a small ammo slot.
- **How it shoots:** the guard uses the gun's real stats, including attachments, and reloads from its own ammo slot or from Ammo Boxes within 8 blocks.
- **Safety:** guards shoot **monsters only**. They also check line of sight and won't fire if **you** are in the line of fire. Animals and Villagers are never targets.
- **Gunner:** a Bow guard holding a gun becomes a **🔫 Gunner**, and the gun model shows in its hands. Other guards can hold guns too.
- **Tested headless:** with the player standing between the guard and the monster it fired 0 shots, and after the player moved it shot the monster with the rifle.

## v10 (2026-12-23): horror buildup, villager gear, smoother camera

### 😱 Horror buildup
The kid said: "the monsters make some scary noises before actually chasing you… they just keep spawning without any scary sightings".

On normal nights, monsters now come as **encounters** (`one-block/src/encounters.js`, numbers in `ENCOUNTERS` in `balance.js`). There are 2–4 a night, with quiet time in between; a Blood Moon has ×1.5 encounters, 2 at a time, plus some extra monsters. Each encounter has 4 phases:

| Phase | What happens |
|---|---|
| **Signs** (12–20 s) | Distant knocks, whispers, footsteps on your blocks and far-away screams, all in 3D sound. Torches flicker or go out, animals panic, claw-scratch marks appear on your blocks, and a subtitle hints at it ("You hear knocking…"). |
| **Sightings** | The monster stands far away at the edge of the fog (or floats in the void) and stares. Look at it for too long or walk close, and it vanishes. Sometimes there's a half-second glimpse at the edge of your view. It is really there, so Security Cameras can see it. |
| **Stalking** | Closer sightings with a heartbeat and a low swell. |
| **Chase** | Its own reveal scream, the camera turns toward it (no flashing), and chase music starts. If you break line of sight for 8 s or survive 45 s, it retreats ("It retreated into the dark… for now") and the cycle starts again, up to 2 times. |

Per-monster flavour:

| Monster | Flavour |
|---|---|
| Knocker | Lots of knocking first, only 1 sighting |
| Watcher | 5 sightings, and chases only 30% of the time |
| Mimic | Shows up as a cow that walks backwards and stares |
| Hollow Dweller | Peeks over the edge of your island |
| Static Tower | Radio static grows louder first |
| Copycat | A waving survivor |

- Ambient creaks, footsteps, whispers and torch flickers happen between encounters.
- **Headless test:** each monster went signs → sightings → stalking → chase → retreat → back again. The Watcher simply left.

### 🧑‍🌾 Villager inventory + gear
- Press E on a hired villager to open **its** inventory in the classic style: 18 slots, 4 armour slots, a main hand and an off hand.
- **Gear has to match the job.** Better tools make workers faster.

  | Villager | Main hand |
  |---|---|
  | Guards | blades or guns (plus a shield in the off hand) |
  | Miner | pickaxe |
  | Lumberjack | axe |
  | Farmer | hoe |
  | Builder | building blocks |

  Anyone can hold a torch in the off hand and wear armour.
- Everything shows on the villager model: helmet, chest, legs, boots, the main-hand item or gun, and the shield.
- **4 clear armour tiers** (the kid said "diamond gold iron wood"). You can craft all four at the Workbench, with the classic helmet, chest, legs and boots shapes. Riot stays a special loot-only set (60%).

  | Tier | Our name | Full-set protection | Made from |
  |---|---|---|---|
  | Wood | Padded | 20% | planks |
  | Iron | Plate | 40% | iron |
  | Gold | Gilded | 50% | gold |
  | Diamond | Glimmer | 70% | Glimmer Shards |

- **Shields:** a Wooden Shield (15%) and an Iron Shield (25%) go in the off hand. They work for you too.
- **Builder orders** (buttons in its inventory):
  - **🏠 Build a house:** a 5×5 hut with 3-high walls, a wooden door, a roof and a torch inside. It's built block by block from the Builder's own blocks, with progress shown ("23/74"), and it stops with "Out of blocks!" when they run out.
  - **🧱 Expand platform:** extends the island edge with its blocks.
  - New **Wooden Door** block: E opens and closes it, and you can craft it from 6 planks.
- **Headless test:** a Builder with 64 planks placed 39 of 74 house blocks in 60 s. The gear rules were correct: a Miner takes a pickaxe, not a gun. A Shield guard in Glimmer armour with an iron shield had 85% protection, which is the cap.

### 📏 Bigger inventory + Recipe Book toggle
- The slot size now follows the screen (36–64 px, about 60 px on a 1080p screen), so all item panels fill much more of the screen.
- The Recipe Book is now a toggle: a small green 📖 button in the top-right corner of the inventory or Workbench.
  - It is closed by default and remembers your choice (`one-block-recipebook`).
  - When open, it sits on the left without shrinking the inventory.

### 🎙️ Custom Monster Sounds (your own files)
- ⏸ → Settings → **🎙️ Custom Monster Sounds**: every monster has 5 slots (idle, sighting, reveal / scream, chase, attack).
  - Each slot has "Choose file…", ▶ preview and ✕ remove.
  - Files are stored in this browser only (IndexedDB `one-block-sounds`) and **never uploaded**. No sound files are in the game or the repo.
- A custom file plays through the same 3D sound, volume slider and limiter in place of the game's synthesized voice. Encounters use it too: a sighting plays "sighting", and the chase start plays "reveal / scream".
- **📦 Export / 📥 Import sound pack** moves your sounds between your own computers as a JSON file (base64).

### 🖱️ Camera
The kid said: "the camera is quite funky when you move it".

- **Spike filter:** single mouse movements over 200 px, or more than 10× the recent average (when over 120 px), are dropped, and so are the first 2 events right after locking. This removes Chrome's fake jumps. There is no smoothing, so there is no lag.
- **Drag-to-look:** Chrome refuses a lock request that comes right after leaving the lock (Esc, then a quick click). That used to switch the game to drag mode by mistake. Now it needs 3 failed lock attempts, and drag mode turns itself off as soon as the lock works.
- **Test:** synthetic spikes of 600 px and 250 px were dropped, normal moves and a 90 px flick went through.

## v11 (2026-12-23): the kid's 7 monsters, knockback, BIG monsters, world slots, new station art

### 👹 7 new monsters (designed by the kid, our own art)
They all use the encounter script (signs → sightings → stalking → chase → retreat). Each has its own synth voice and its own 5 Custom Sound slots. No gore: they crumble into dark dust.
- **🪟 The Window Watcher:** a lanky thing with a very long neck and a cracked pale face.
  - It peeks around the edge of your walls (sightings pick a spot beside one of your wall blocks).
  - When you look at it, its head twitches with dry cracking clicks. Move your camera and it CHARGES.
- **🫁 The Breath Behind:** you hear heavy breathing right BEHIND you (3D sound). Sightings appear behind you.
  - When you see it, it slips away and comes back behind you (up to 3 times), then it attacks.
- **🧵 The Echo-Skin:** a gaunt creature in a cartoony patchwork costume of stitched cow, sheep, pig and hen hides, with button eyes and a stitched smile.
  - It breaks through your blocks to reach you. Reinforced blocks stop it.
- **🦜 The Parroted:** a lanky feathered thing with a long beak and a throat sac that swells when it copies a sound.
  - It copies sounds to lure you: moos, clucks, an animal crying, your footsteps, a gunshot, a door, a villager's "hmm?".
  - Every copy is slightly WRONG: wobbly pitch, one step too many, a glitch at the end.
- **🌲 Timber-Stalker (5.5 m):** a bark giant with a leafy crown.
  - Sightings sit on top of one of your trees.
  - Look at it and it rips the whole tree out (the logs drop), THROWS it at you as a big flying tree, then charges.
- **🪨 The Stone-Lurker (4.6 m):** digs under the island toward you.
  - THUD… THUD.. THUD. THUD: the thuds get faster the closer it gets (test: gaps 0.95 → 0.7 → 0.5 s), then it bursts out of the ground beside you with a big shake.
- **🧹 The Sweeping Angel:** a cracked stone statue with a veiled face and one broom-like stone wing.
  - It can ONLY move when it is not on your screen. While you watch, it is frozen solid (even its pose).
  - Every time you look away it is much closer, and you hear stone scraping when you look back.

### 💥 Knockback + shoves (build walls!)
- Monster hits push you. Bigger monsters push harder, so they can knock you off the island into the void.
- Some monsters **SHOVE**: half the damage, a much bigger push ("💥 SHOVED!"). These are the Horned Howler, Antlerfiend, Static Tower, Echo-Skin, Timber-Stalker, Stone-Lurker and the Colossus.
- **Crouching** takes only a quarter of the push, and crouch still stops you falling off edges. Easy Bridge and auto-crouch can't save you while you're being pushed.
- Numbers are in `KNOCKBACK` (balance.js). Test on a 5×5 island with a Horned Howler shoving: standing, 4 out of 4 fell off; crouching, 0 out of 4.

### 🗿 BIG monsters
- Static Tower 6.7 m, Timber-Stalker 5.5 m, Stone-Lurker 4.6 m, Colossus 7 m.
- Any normal monster has a 6% chance to be a **HUGE** one: 2.1× bigger with 3× health. Numbers are in `BIG`.
- Big ones shake the ground with every step, and the camera shakes when you're near them.

### 😵 The spotted twitch
The Watcher, Window Watcher, Hollow Dweller and Copycat freeze when you spot them, their heads twitching (jerky, glitchy turns plus clicking), until you move your camera. Then they act:
- the Window Watcher charges;
- the Watcher jumps closer;
- the Hollow Dweller lunges;
- the Copycat reveals itself.

It works in sightings too: twitching while you watch, and when stalking, moving your camera starts the chase. Numbers are in `TWITCH`.

### 🦴 Creepier movement
- The Antlerfiend CRAWLS on all fours when it runs, then rises up when it gets close.
- The Pale Crawler skitters: snappy, uneven steps, sudden stops and bursts.
- The Mimic has a broken-joint walk after its reveal: legs snap between angles and bend the wrong way, and its head jerks sideways.
- Every monster with a head has slow head tilts when standing and sudden little twitches.

### 🌍 World slots
- The portals and the Play button open a **world chooser** for that difficulty. It lists every saved world with its name, night, stage and when you last played.
- Buttons: Play, ✨ New World (with a name), ✏️ Rename, and 🗑️ Delete (asks twice).
- The old single save moved into **"World 1"**. The old key is only removed after the copy really saved.
- **Old night platforms are updated:** each platform gets its real age from the night it appeared, so expired ones collapse when the world loads ("🌑 3 old platforms collapsed into the void").

### 🫳 Dropping, loot on the ground, eating with E
- **Q** drops 1 of what you hold and **Ctrl+Q** drops the whole stack. Dragging an item outside the inventory drops it too. It flies forward and can be picked up again after 1.5 s.
- Monster loot (emeralds, ammo, the Colossus's guns) now **falls on the ground** like blocks do. If a monster dies over the void, its loot lands beside you. Broken crates already spill their items.
- **E eats** when you hold food (unless you're looking at a block, villager or animal), with a munch, crumbs and the food coming up to your mouth. Holding right-click also eats. **Tab** or **I** always opens the bag. F still works.

### 🔊 Louder, different monster voices
- A separate **👹 Monster volume** slider, louder by default (1.6×). The limiter still stops clipping.
- Every monster has its own kind of synth, for example:
  - Fogwalker: deep vowel moan
  - Pale Crawler: cloud of tiny clicks
  - Grin Toon: cartoon squeaks
  - Hollow Dweller: whisper
  - Watcher: ear ringing + sub rumble
  - Horned Howler: FM roar
  - Static Tower: chopped radio + tuning whistle
  - Trailkeeper: twig snaps
  - Null Shade: ring-mod robot
  - Listener: echolocation clicks
  - Copycat: "hel-lo?" vowels
  - Unlit: backwards swell
  - Unwound: beating chord
  - Colossus: sub roar
  - Hanger: rope creak
  - Mimic: wrong FM moo
  - Knocker: wooden knocks
  - Antlerfiend: vibrato screech
  - The new 7: twitch clicks, breathing, stitches + garble, copied sounds, leaves + wood groan, thuds, stone scrape
- **Test:** `game.dev.audio.voiceReport()` renders every voice with an OfflineAudioContext, measures its spectral centroid and length, and flags pairs that are too close (centroid within 12% AND length within 20%). The Parroted is skipped on purpose, because it copies other sounds. Result: **0 too-similar pairs**. Centroids go from 147 Hz (Stone-Lurker) to 5.7 kHz (Pale Crawler), lengths from 0.18 s to 2.9 s.

### 🪟 Glass + new workstation art
- **Glass:** smelt Dune Sand in the Kiln. Sand now also comes from the One Block in the Forest and The Mines (not only the Dunes), and Loot Crates can have glass and sand.
- `node one-block/tools/check-obtainable.mjs` walks the whole recipe graph (One Block, crates, caches, monsters, animals, crops, trades, Kiln, every crafting station) and fails if any item can't be got. Result: every item can be got.
- **Workstations:** every station is one 1×1 block. Only the bed is 2 long, on purpose.
  - New pixel art for the Workbench, Kiln, Gun Smith Table, Ammo Table, Attachment Table, Defence Bench, Loot Crate and Ammo Box, with their own top, side and FRONT faces. The front turns to face you when you place it.
  - The **Kiln's front glows** with fire while it smelts.

## v12 part A (2026-12-23): fixes from the kid

- **✋ Off-hand works:**
  - A torch lights you up and shows in your LEFT hand (first person and third person).
  - A shield always blocks a little, and **holding right-click raises it**: about two thirds less damage from the front and less push (test: 1.8 → 0.6).
  - Food in the off-hand can be eaten with E or right-click when your main hand is empty.
  - **F swaps** your main hand and off-hand (wear/use moved to G; old saved F bindings are changed automatically).
- **💪 Monsters have 2.5× health** (`MONSTER_HP_MULT` in balance.js). This counts for bosses, guardians and HUGE ones too (Knocker 35 → 87.5, a HUGE Knocker 262.5). Headshots still do 1.75×.
- **📦 Fewer Loot Crates:**
  - A crate now comes out 3% of the time (was 10%), with a guaranteed one after 60 breaks (was 25).
  - Each crate has at most 4 better things (plate/gilded/riot armour, ingots, attachments) and a 40% gun chance.
  - **A full bag never loses items:** whatever doesn't fit lands on the ground (`game.give`).
- **🔫 5 new detailed guns:** Bastion BR-308 battle rifle, Drover Revolver Carbine (8-shot cylinder), Whisper SMG (built-in suppressor, quiet), Monster Breaker .50 (anti-monster bolt rifle), and Cyclone Drum-12 (full-auto drum shotgun). Each has a Gun Smith recipe and appears in loot. Test: every one fires and reloads.
- **🔢 Stack numbers:**
  - Drawn with our own crisp 5×7 pixel digits with a dark outline, so 2 and 3 never look like 8.
  - They are 2× or 3× pixel scale depending on the slot size.
- **🚪 Doors are 2 high:**
  - One Wooden Door or Keypad Door item places a full 2-high door. Both halves open and close together.
  - The keypad is on the bottom half and the top half has a window. Breaking either half gives back one door.
  - In old saves, two stacked door blocks become one proper door.
- Also fixed: v11's "station front faces you when placed" code was in the wrong place (Easy Bridge). It now really runs when you place a station.

## v12 part B (2026-12-23): 🌍 Wild World + new defences

Pick it in the Hub: two new portals behind the One Block ones (**🌍 WILD · EASY / HARD**). The world chooser also has **🧱 One Block / 🌍 Wild World** tabs. A world can have its own seed (optional), and there are several world slots, like One Block.
- **Our own procedural world** (`one-block/src/wild.js`), using the same block engine and textures:
  - 16×16 columns, 96 high, streamed in and out around you (nearest first). The view distance is in Settings (2–8, default 4).
  - Seeded simplex noise for continents, hills and mountains.
  - **Biomes:** plains, forest, paleleaf (birch-like) forest, dark forest, desert, snowy taiga, mountains (stone and snow peaks), swamp, beach and ocean.
  - **Water** (see-through, swim with jump, slower moving).
  - **3D-noise caves:** winding tunnels and big caverns, with water pools deep down.
  - **Ores by depth:** coal < 72, copper < 56, iron < 46, gunmetal < 30, gold < 22, glimmer < 14. Unbreakable Deeprock is at the bottom.
  - **5 wood types with their own trees:** driftwood oak, pine (cone), paleleaf birch (white bark), duskwood (2×2 trunk, big canopy), bogwood (swamp, hanging leaves). Each has logs, leaves and planks.
  - **Slabs and stairs** for every wood, cobble and stone brick (half-height collision; you step up onto them).
  - Tall grass, 3 kinds of flowers, cactus, pumpkins and glowshrooms. The sky and lighting are the normal day/night.
  - Speed in the test: about 4 ms to make a column and about 2 ms to build a chunk mesh.
  - Not done: greedy meshing and a web worker. Chunks are meshed on the main thread a few per frame, and fully buried rock is skipped.
- **Mobs (original designs):**
  - 🧟 **Rotwalker**: a shambling undead, arms out.
  - 🏹 **Bonebow**: a skeleton archer that keeps about 10 m away and shoots arrows. Both of these burn in sunlight unless something is over their head.
  - 🌿 **Treeper** (the kid's idea): a leafy bush on a stump with root legs, NOT a creeper look. It sneaks up silently, HISSES, swells, its berries flash, then it bursts and blows up blocks. Reinforced blocks and workstations survive.
  - 🕷️ **Thicket Spider**: climbs walls and leaps at you.
  - Friendly animals and the odd Villager spawn on grass in the daytime. All the One Block horror monsters still come at night through the encounter system.
- Crafting, guns, villagers, defences, beds, farming and doors all work the same way.
- **Save** = the seed + only the blocks you changed (a diff per column, `run.wdiff`). Leaving with Esc gives gems like One Block. The world ends at ±480 blocks ("the fog is too thick").
- **🛡️ New Defence Bench blocks** (both modes):
  - **Barbed Wire**: monsters in it are slowed a lot (×0.35) and hurt (3/s). You can walk through it.
  - **Barbed Fence**: blocks monsters and hurts them when they touch it.
  - **♾️ Infinite Turret**: never needs ammo, but is slower and weaker than the Sentry (3 damage every 0.9 s) and very expensive.
- Tests:
  - A biome census over 600×600 blocks found all 10 biomes.
  - All 5 log types were found.
  - A placed block survived a save and reload.
  - At night: Rotwalkers, Bonebows and spiders spawned.
  - The Treeper hissed, exploded and blew up a 5-block wall.
  - The Bonebow hit with 5 arrows and stayed about 10 m away.
  - A Rotwalker burned in the sun.
  - Barbed wire took 17.7 HP from a Rotwalker that walked through it.
  - The Infinite Turret shot a Rotwalker.

## v13 (2026-12-23): more attachments + guns, Deepstone + gun ore, slower days, Wild World horror

- **🔧 14 new attachments.** Each shows on the gun and changes its stats. They have Attachment Table recipes and are in loot. Attachment icons are now drawn from their 3D models.
  - **Optics:**
    - 3x Combat Scope
    - 6x Long Scope
    - 🌡️ Thermal Scope: while you aim, every monster glows hot orange and the world goes dull grey.
    - Quick Sight: faster aiming.
  - **Muzzle:**
    - Compensator: less recoil.
    - Flash Hider: no muzzle flash.
    - Muzzle Brake: much less recoil, but louder.
    - Heavy Barrel: more damage and range, slower aiming.
  - **Under:**
    - Angled Grip
    - 🦵 Bipod: recoil ×0.3 and spread ×0.5 while you crouch.
  - **Mag:**
    - Drum Mag: 2.2× rounds, slower reload. It has its own drum model.
    - Quick-Draw Mag: reload ×0.65, with an orange pull tab.
  - **Side:** 🔦 Weapon Flashlight. A strong beam, day or night. Light-hating monsters back off, and the Unlit freezes in it.
  - **Stock:** Lightweight Stock: you move faster.
- **🔫 5 new guns:** Scout Carbine, Viper Auto Pistol (full auto), Ironside Slug Gun (marksman pump with slugs), Thunderline HMG (.50 belt-fed, makes you slower) and Kestrel Compact Sniper. In the test, every one fired and reloaded.
- **⛏️ Deepstone and the gun ore:**
  - A dark **Deepstone** layer: in the Wild World below about y 24 (wavy edge), and in the late One Block stages (Deepdark, Bonefields, Nightmare). It needs an iron pickaxe.
  - **Arms Ore** only grows in Deepstone. It drops Raw Gunsteel, which smelts into a **Gunsteel Ingot**, used for the top guns and attachments.
  - Also **Emberite Ore** (glowing, below y 16, used for the flashlight and thermal scope) and **Voidshard Ore** (below y 9, needs a gunmetal pickaxe, used for the HMG and thermal scope).
  - `check-obtainable.mjs` still says every item can be got.
- **🌙 Days and nights are twice as long** (`DAY_SECONDS` 420 → 840 in balance.js), in both modes. The night count and the Blood Moon every 5th night still work the same.
- **😱 Wild World horror:**
  - Horror encounters can now also start in the DAY: rarely (every 2.5–5.5 min), when you're in a forest, swamp, snowy forest or a cave.
  - At night they come as before.
  - Monsters **peek out from behind generated tree trunks**. Look at one and it ducks behind the trunk (with a twig snap); look away and it peeks out again.
  - The "signs" sounds come from behind trees in the forest, in 3D.
  - The **Timber-Stalker now sits on the generated trees** (5 wood types).

### 🐞 v13 bug batch (kid feedback)
- **Floating terrain in the Wild World:**
  - Big underground caverns could reach close to the surface. Next to a valley, the ground above them was left hanging in the air.
  - Caverns now stay at least 12 blocks under the surface.
  - A test proves generation is exactly the same every time, using block hashes: after leaving + rejoining and after a fresh page load, the saved world matches a clean generation.
  - Saves only keep your changes, so old worlds heal by themselves.
- **Black grass:** tall grass and flowers have their own material. Each plane is drawn twice, once per side, with an "up" normal, so neither side goes black. They also sway in the wind.
- **Getting out of water:** swimming into a ledge while holding jump boosts you up and out. Tested from 1-deep and 2-deep water.
- **"Stuck at the edge when running":**
  - Only a real drop (more than 1 block) counts as an edge. Stepping down a block, a slab or stairs never stops you.
  - When auto-crouch does stop you, you still slide along the edge; only the direction that goes over it is blocked. Tested in both modes.
- **First-person hand:** the arm is now part of the held item. The hand really holds the handle of a pickaxe, block or food through swinging, eating and equipping. A gun hides the off-hand item, but a torch still lights you.
- **Respawn in the Wild World:** you respawn at your bed, otherwise at the world spawn on safe ground (never water, leaves, caves or the void). Hard mode drops a Lost Bag. Tested.
- **Wild mobs keep normal health:** Rotwalker 20, Bonebow 16, Spider 16, Treeper 14. Only horror monsters get ×2.5.
- **Admin panel on Right Ctrl** (rebindable in Controls; F8 still works). Left Ctrl is only sprint now.
- **Smaller stack numbers:** about 60% of before (1× pixels; 2× only in big slots).
- **Wild spawning:**
  - Mobs come in groups of 3–4 (Treepers 1–2), 24–40 blocks away and out of your view when possible.
  - Dark places keep spawning: each 8×8 spot just rests 60–120 s.
  - After you outrun mobs, nothing new spawns for 20 s.
  - A monster that was stuck and "comes back closer" now comes back 18–30 blocks away, not next to you.
  - After a chase retreat, its next sighting is at least 10 blocks away.

### 🆕 v13 small features
- **📅 Day N** on the HUD, next to the time of day.
- **🗓️ Monster ramp** (`MONSTER_START_DAY` = 3, `ENCOUNTER_RAMP` in balance.js):
  - Nights 1–2 have no monsters at all (the night platform comes without a guardian).
  - Night 3 has 1 encounter, then more each night.
  - The first Blood Moon (night 5) is lighter.
- **😱 Every monster has its own warning sound** (a new "warn" voice, plus a "Warning" Custom Sound slot). It plays before every encounter and every Blood Moon, dark-spot and Wild spawn. Examples: bells far away (Fogwalker), a howl that ends in a yelp (Antlerfiend), warping goat bleats (Horned Howler), murmured whisper "conversations" (Copycat, Hollow Dweller), crunching in the dark (Pale Crawler), a warped music box (Grin Toon), war drums (Colossus), glass tapping (Window Watcher)…
- **🌍 Biome ambience in the Wild World,** crossfaded as you walk:
  - Plains/forest: wind + birds. At night: owls.
  - Dark forest: low drone.
  - Desert: gusts.
  - Snowy: howling wind.
  - Swamp: frogs + bubbles.
  - Ocean/beach: waves.
  - Caves: drips with echoes.
  - Mountains: high whistling wind.
- **🔩 The Reinforcer** (not craftable): right-click ANY placed block and monsters can't break it (you still can). It gets a metal-edge overlay.
  - Reinforcer I has 64 uses, II has 256, III has 1024, with a durability bar.
  - Reinforcer I is in your starting kit. You also find them in crates, Night Caches and villager trades, and guardians can drop II/III.
  - Reinforced blocks are saved per block (`run.reinf`). The old crafted reinforced blocks still work.
- **💞 Breeding:** feed two grown-up animals of the same kind (cows/sheep: wheat, hens: seeds, pigs: carrots) → hearts → a baby that grows up in about 5 min. The parents have a 5 min cooldown. Animals still can't be hurt.
- **🏠 New Hub:**
  - Stone brick plaza, a gem shrine with stairs, lamp posts, a dead twisted tree, a little graveyard and a stone fence around the edge.
  - Nicer portal arches with glowing corners, signs and coloured lights, a nicer Class Stall, and better monster cages.
  - Deep dusk with the moon rising, drifting embers and fog.
  - The secret admin button is still behind the first cage.

## v13b (2026-12-23): 😱 8 new horror monsters

The kid's ideas, all with our own original designs (no copyrighted characters). Each one has its own synth voice, its own warning sound before it comes, custom sound slots and encounter hints.

| Monster | What it does |
|---|---|
| 🐶 Toon Hound | An old rubber-hose cartoon dog with a grin far too wide. It bounces after you, giggling. |
| 🎶 The Whistler | You hear whistling. The QUIETER it gets, the CLOSER it is. |
| 🌾 The Harvester | A tall reaper with a scythe arm. 40% faster on grass, fields and crops. Shoves you back. |
| 🌑 The Shroud | Nearly invisible in the dark. Torches, a flashlight or daylight show it and make it back off. If it is dark and close, it strikes fast. |
| 🗿 Lurking Gargoyle | A stone statue that does not move until you come within 9 blocks or look right at it, then it flies down. |
| 🐀 Rat Mimicer | Wanders like a little rat. Get within 4.5 blocks and it stretches into something tall and thin. |
| 🎭 Mask Stalker | A skinny black long-clawed thing in a blank blocky mask, painted in YOUR skin and class colours. Lunges. |
| 🕳️ The Dark | When it reaches you, the torches dim, a dark vignette closes in and there is a jump scare. Then for 20–40 s you get 💔 Weakness (60% damage), 🐌 Slowness (60% speed) and 🍖 Starvation (hunger drains 6×), shown as icons on the HUD. It then vanishes. |

- ⚙️ Settings has a new **😨 Reduce jump scares** option: no sudden face, just a dark fade and a heartbeat. There is no flashing or strobe either way.
- Dying or starting a new run clears the effects.
- They start from nights 3–6 like the other horror monsters, and get ×2.5 HP like them.

## v14a (2026-12-23): 🦇 bats, Stalastone caves, 🧊 icy biomes

- **🦇 Cave bats:** little harmless bats flutter around you in dark caves in the Wild World and squeak now and then. They're animals: bullets go through them and nobody can hurt them.
- **🦇 Hollow Bat swarm (new wild monster):** sometimes (10% of cave spawns, at night or deep below y 30) a swarm of 6–8 black bats with pinprick white eyes comes screeching out. Each is weak (6 HP, 1.5 damage) but they come all at once. They have their own warning sound: a cloud of wings, then one thin squeal.
- **🪨 Stalastone dripstone caves:** some areas underground are made of brown Stalastone. Stalactites hang from the roofs and stalagmites grow from the floors, and water drips from the stalactites.
  - Stand under a stalactite and it may **crack** (a sound plus dust for 0.7 s, so step away), then **fall** for 5 damage.
- **🧊 Two new icy biomes** in the coldest places:
  - **Ice Spikes:** snow ground with tall pointy pillars of Packed Ice (6–20 high).
  - **Frozen Glacier:** big frozen lakes (ice on top, water below) with tall ridges of blue Glacier Ice.
- **⛸️ Slippery ice:** Rime Ice, Packed Ice and Glacier Ice are slippery. You speed up and slow down slowly and slide about 2 blocks after letting go (0.2 on stone).
- **🌨️ Snowfall** in Snowy Taiga, Ice Spikes and Frozen Glacier (not underground).
- **🐻‍❄️ Polar animals** on snow: Frostpaw Bear (big and slow), Frostfox (quick, fluffy tail) and Waddlebird (waddles and flaps). They're friendly and nobody can hurt them.
- New blocks: Stalastone, Stalactite, Stalagmite, Packed Ice, Glacier Ice. The texture atlas grew to 32×32 tiles to make room.

## v14b (2026-12-23): 🔥 The Cinderdeep (the fire dimension)

A whole second world under a rock ceiling, reached through a portal (Wild Worlds only).

**The portal:**
- **Obsidite** is a very hard purple-black block (it needs a Glimmer pickaxe). It grows deep in Wild World caves (below y 12), where some deep pools are now **lava**.
- Build a frame **4 wide × 5 tall with a 2×3 hole**. Any hole from 2×3 up to 6×8 works, and the corners can be left out.
- Right-click it with an **Ember Striker** (crafted from Iron Ingot + Emberite; 32 uses).
- Stand inside for 2.5 s: the screen swirls slowly (no flashing) and you go through.
- A matching portal is built for you on the other side. Walking back through takes you home to the portal you used.
- Dying in the Cinderdeep sends you home to your Wild World spawn.

**Saving:**
- Each dimension keeps its own changed blocks, chests, kilns, doors, crops, animals, drops and helpers (`run.dims`).
- If you save while in the Cinderdeep, you load back in there.

**The world:** its own seed, a red-black glow and thick fog, drifting ash, and a rock ceiling with glowing **Gleamrock**. The places in it:

| Place | What's there |
|---|---|
| 🌊 Lava Sea | Big lava lakes (y ≤ 30) |
| 🌋 Ash Wastes | Ash ground |
| 🔥 Basalt Flats | Basalt pillars up to the ceiling |
| 🕳️ Gloomsand Valley | Gloomsand that slows you to 45% |
| 🍄 Embercap Forest | Red glowing fungus trees |
| 🍄 Gloamcap Forest | Teal glowing fungus trees |
| 🏰 Cinder Fortress | Dark brick: a hall and 4 long corridors on stilts with stairs down at the ends. 4 **Cinder Spawners** keep making Cinder Wraiths and Ash Brutes while you are within 20 blocks (break them with a pickaxe), plus 3 **Fortress Chests** |

- **🌋 Lava:** you wade slowly in it, and it does 3 damage every 0.5 s.
- **🔥 Fire Tonic** (Ember Powder + Cindershard + Clear Pane): lava can't hurt you for 3 minutes. It shows as a HUD pill. Drink it with E or right-click.

**Mobs:** all fireproof, all with the new art kit, own voices and warning sounds.

| Mob | What it does | Drops |
|---|---|---|
| 🔥 Cinder Wraith | Floats, keeps 7–16 blocks away and throws fireballs | Ember Rods |
| 🪨 Ash Brute | Big, slow, 42 HP, huge fists that shove you | Cindershards, sometimes Duskforge Scrap |
| 🟧 Magma Hopper | Bounces at you; splits into 2 small ones when beaten | Ember Powder |
| 🪼 Weeper | A huge sad fire jellyfish floating high up; spits big fireballs | Cindershards, Ember Rod, rarely Duskforge Scrap |
| 🐗 Charhog | A rocky magma beast. **Neutral**: leaves you alone until you hurt it | Cindershards |

- Horror monsters can still find you down there, but more rarely (one try every 5–10 minutes).
- **💎** Every Cinderdeep mob gives +2 extra gems when you leave.

**Materials:**
- Ember Rod → 2 Ember Powder.
- 4 Ember Powder → Gleamrock, a light block that keeps monsters away like a torch.
- Cinderrock → Cinder Brick.
- Fungus stems → planks.
- **🔥 Incendiary Mag** (attachment, mag slot: 4 Ember Powder, 2 Iron, 2 Cindershard): hits set monsters on fire for 4 s at 2.5 damage/s. Fire mobs don't burn.
- **⛓️ Duskforge:** rare Duskforge Ore (deep, y < 22, Glimmer pickaxe) plus Duskforge Scrap from mobs and chests. Smelt it into Duskforge Ingots, then craft the **Duskforge armour set**: 80% protection for a full set, the new top tier above Glimmer (70%). The max protection went from 80% to 85%.

`tools/check-obtainable.mjs` now knows the Cinderdeep (only once you can make Obsidite + an Ember Striker) and still says every item can be got.

## v39 (2026-12-28): 🗻 5 GIGANTIC monsters (kid, Issue #41: "GIGANTIC monsters … look weak in the inside crazy in the outside … grab villagers … needing to rest for longer than usual", "i can see them 3d in the journal")

All original (names, looks, sounds). Models in `src/horrorModels4.js` (`HORROR4_BUILDERS`, `GIANT_IDS`), checked first by `buildMonster`. Each model gives a grab-hand pivot (`api.hand`) and reads `gReach` / `gHold` (0..1) for the reach and the shake.

| Monster | Looks | Height | Base HP | Note |
|---|---|---|---|---|
| ⛓️ Maw Spinner | dark-steel wolf skull, chest doors open on a red glowing maw, 4 walking spider legs + 2 mantis grab arms, chains | 13.3 m | 80 | growl / metal groan |
| 🧤 Mitt Mangler | cracked porcelain-doll ball head (not a cat: no ears / whiskers / nose), stick body, huge white 4-finger gloves | 12.9 m | 60 | giggles, glove squeaks |
| 💀 Gravemaw Colossus | mossy skeleton crawling on its arms; rocks crumble where its hands slam (`slams`) | 11.3 m | 85 | stone sounds |
| 🟥 Crimson Hush | shaggy ink-black hair body, cracked red mask | 12.8 m | 70 | silent steps (`silentSteps`), whispers |
| 😁 The Tall Grin | black shadow, square white eyes, glowing grin, claws, smoke flecks | 13.3 m | 65 | low choir |

- **Weak inside:** HP is low for their size (×2.5 `MONSTER_HP_MULT` like other monsters → 150–213 on Easy). The hit capsule follows the model size (radius 1.3–3.8 m), headshot = top 22 %. Never HUGE (`canBeHuge` skips them). Stomp shake from `BIG`.
- **Grab (`GIGANTIC` in `data/balance.js`):** they hunt hired helpers and village Villagers within `preyRange` 30 (`pickGiantPrey` / `updateGiantPrey` in main.js, unless you are within `playerFirst` 7). Reach `reachTime` 0.9 s → lift up high and shake `holdTime` 1.2 s → slam down with a dust burst → 💫 knocked out for **`helperRest` / `villagerRest` 150 s** (normal knock-out is 60 s). They poof/hide like before and come back. No gore, nothing breaks apart.
- **Player:** grab-and-throw: `throwDmg` × their damage (about 4–5 of 20 HP on Easy) and a big knock (`throwKnock` 2.4). It never kills from full health. Cooldown `grabCooldown` 6 s.
- **Spawning:** from night `fromNight` 6 (One Block from stage 5), weight 1, Blood Moon weight 2.5, **at most `maxAlive` 1** (counted with pending encounters, `giantBusy()`), never as platform guardians. One Block and Wild World.
- Encounters (`FLAVOUR`), warning sounds + voices + custom sound slots (`audio.js`), spawn eggs (auto), Journal tab 🗻 Gigantic.
- **📓 Journal 3D:** the detail page now has a live 3D turntable (`journal.js` `V3`: one off-screen render target on the main renderer, drag to spin; giants show their grab every 7 s). The old picture stays hidden for the VR journal.
- Pictures: `docs/pics/ob39-giant-*.png` (grid day/night, group day/night, faces, actions = walk / reach / hold).

## v40 (2026-12-29): 🔥 wall torches + 🥚 new Spawn Egg icons (kid, Issue #41)
- "torches can be placed sideways on blocks": click the SIDE of a block with a torch → a wall torch, leaning out from the wall. Not under a block. Saved as `facing` 4–7 (4 +z, 5 +x, 6 -z, 7 -x = the way it sticks out); `world.poseTorch` in `world.js`.
- "make the spawn eggs so we can tell which is which": `one-block/src/eggIcons.js` draws each egg icon with a picture of its creature (from the real 3D model) in front of a spotted egg in the egg's colours. Made lazily (2 per frame) and cached; the plain egg (`rawItemIcon` in `textures.js`) shows until the picture is ready. The egg on the ground / in your hand is still the pixel egg.
- Test hook: `game.dev.placeHit({ x, y, z, nx, ny, nz, num })` places the held block on any face.

## v40b (2026-12-29): 📶 sort villagers by level + 🚶 Patrol (kid, Issue #41: "sort each villager job at the highest level and the lowest", "command them to patrol the area")
- 📋 Your villagers (Villager Tool → roster): **📶 Highest level first / 📉 Lowest level first** buttons sort each job (then by kills). Only guards level up (kills).
- **🚶 Patrol** (helper menu + roster): click a block = the middle of the area; that villager and every villager with the same job (like Follow; not ones with their own ✋ Hold block) walk to random spots within `PATROL_R` = 8 blocks, wait 1–2.5 s, pick the next. Guards fight monsters they meet. Saved (`patrol: [x, y, z]`). `helpers.patrolAt` / `patrolJob` / `patrolStep` in `helpers.js`.

## v40c (2026-12-29): 📈 monster levels to 100 (kid, Issue #41: "easy worlds monster levels stop at lvl 100 meanwhile hard mode all monsters will start at lvl 10 + current level and on bloodmoon all monsters are lvl 100")
- Levels from kills: 10/25/50/100/200 → Lv 2–6, then +1 per 25 more (`MONSTER_LEVEL_MORE_EVERY`), Lv 100 at 2,550. Easy max Lv 100.
- Hard: every monster starts at Lv 10 (`MONSTER_LEVEL_HARD_START`) + the levels it earned (max 109). Blood Moon (night): every monster Lv 100 (`MONSTER_LEVEL_BLOOD`).
- Stats (`levelMult` in balance.js; my numbers so Lv 100 is still beatable): +12% damage / +8% health per level up to Lv 6, then +2% / +3% per level → Lv 100 = ×3.5 damage, ×4.2 health.

## v41 (2026-12-29): GIGANTIC boss abilities (kid, Issue #41: "bosses are the same as gigantics but each gigantic monster has diff abilities …")
All in `one-block/src/giantAbilities.js` (`createGiantAbilities`, made in main.js). Numbers: `GIGANTIC.abilities` in `data/balance.js`. monsters.js calls `monsters.giantAbility(m, dt, ctx)` from `giantStep` (when the giant isn't grabbing), `monsters.wantMaw(m)` when a grab closes, and `mawPlayer` / `mawChew` while someone is in a maw; helpers.js asks `helpers.override(h, dt)` (toon / confused) before its normal orders. Every power has a warning first (sound + subtitle or something you can see), its own cooldown and a `gap` of 7 s between powers; the first one comes 1.5 s after the giant appears. Powers aimed at you only start within 36 blocks. No gore, no blood, no flashing: things poof into dust; helpers / villagers are only knocked out.
- **🗻 Boss bar:** the nearest gigantic within 45 blocks shows "🗻 Name · Lv N (Gigantic Boss)" with its health (Guardians still come first).
- **⛓️ Maw Spinner:** 60% of its grabs (and a "reach for you" power every 15 s) put you INSIDE its maw: your view sits in front of the open chest looking in, two saw blades spin, sparks + clanks. Damage once a second (0.22 × its dmg per second, so ~1.5 HP/s on Easy). **SPAM CLICK / SPACE** (VR: the trigger) fills the escape bar (+0.085 a press, drains 0.22/s, ~12–16 presses) → you break free, a gentle push out (3.5 m/s, no fall damage), then 2.5 s extra before it can grab again. After 7 s it spits you out anyway. It can also put a helper / villager in its maw (you see them sitting in the mouth); the helper loses 0.5 × dmg per second until knocked out, or is spat out knocked out (150 s rest) after 6 s. New model pivot `api.maw` (Maw Spinner chest / Tall Grin grin).
- **🧤 Mitt Mangler:** every 16 s it points its glove at the nearest helper (or else a monster) within 22 blocks: rainbow sparkles fly over for 1.4 s, then it turns **cartoony** (bright flat toon colours + thick black outline + rubbery wobble). A toon helper chases you or another helper and bonks (2 HP to you, 3 to a helper = only knocks out) for 22 s, or until knocked out, or until you **melee-bonk it 3 times** (guns never hit helpers). A toon monster is 1.2× faster and goes after helpers closer than you, for 40 s; a toon monster only knocks village villagers out (never lost). When a toon monster dies, 55% chance it **infects** the spot: 3 Glitch Toon Blocks, then one more every 0.5 s on exposed neighbours, within 6 blocks, for 30 s, max 36 per infection. Never infected: 🔩 Reinforced blocks, the One Block, Deeprock / unbreakable, workstations, chests, beds, doors, defences, rails, crops, farmland, saplings, glass, torches, plants, fluids, Obsidite. Breaking a Glitch Toon Block gives back the block it ate (`run.giantAb.toon`, saved). New block `toonGlitch` (drop null, never in THE END).
- **💀 Gravemaw Colossus:** every 20 s the ground cracks (1.3 s) and **3 graves** (new block `graveMarker`, faint glow) rise next to your helpers (or next to you / it). Helpers within 6 blocks of a grave are **confused**: they wander about and ignore orders (❓). Break a grave to stop it (by hand, 1 s); they crumble by themselves after 120 s (`run.giantAb.graves`, saved). Every 18 s **3 Bonebow skeletons** climb out of the ground around it (max 5 alive from one giant).
- **🟥 Crimson Hush:** every 22 s, when it can see you within 30 blocks, it goes completely still and quiet (1.8 s, whisper + dark red mist) … then a **jump scare** (its red mask face, the same 1.4 s fade as the other scares) and the **whole screen turns red** for 4 s, fading over 2.5 s, plus a little damage (0.4 × dmg). With "Reduce jump scares" (and always in VR): no face, a heartbeat, and a softer red (half strength).
- **😁 The Tall Grin:** **smiles** every 17 s: 4 floating grinning faces fly out of its grin (homing, 14 s); one that reaches you **blinds** you for 3.5 s (dark + blurred, softer with Reduce jump scares). Shooting near them (or a swing) pops them. **Smash** every 14 s: arms up, a red ring grows on the ground for 1.3 s showing the area (9 blocks), then a shockwave: 0.8 × dmg + a push to you, and hits helpers inside (normal knock-out). **Eat** every 19 s: it reaches for you and puts you in its grin (the same SPAM CLICK / SPACE escape). **Smudgegrin** minions every 24 s: 2 crawl out of ink puddles (max 3 alive).
- **Tests:** `game.dev.giantAbility(id, power)` (power = `maw`, `mawHelper`, `eat`, `toon`, `graves`, `skeletons`, `hush`, `smiles`, `smash`, `smudge`; spawns the giant if there isn't one), `game.dev.giantAb` (`stats`, `mash`, `overlay()`, `toons`, `infections`, `graves`, `infect(pos)`, `shotAt(eye, dir, max)`), `game.dev.press('Space')`. Headless (Wild World seed 31 + One Block): maw escape after 16 presses (19.1 → 18.2 HP), spat out after 7 s (17.5 HP), helper in the maw → knocked out 150 s, still hired; toon helper hit you 20 → 14 HP, 3 bonks → back to normal, also by itself after 22 s; toon monster infection = 36 blocks per infection, reinforced block + workbench untouched, breaking one gave back Cobble; 3 graves → helper confused, broken graves → not confused, unbroken graves gone after 120 s; skeletons 3 then capped at 5; hush red 0.82 (soft 0.5, no face) → 0 after; 4 smiles → blinded 0.95 → 0, shooting popped all 4; smash 20 → 17.6 HP; eat → in the grin → out; 2 Smudgegrins; every giant used its own powers within 40 s on its own; no NaN health, no page errors; new One Block + new Wild World start with no errors.


## v42 (2026-12-29): 🏛️ living Monster Gallery (kid, Issue #41: "update the journal thing like the museum next to the journal stand to have monsters you selected from the journal to pounding the glass and screaming at you they can walk around")
- The 9 Gallery cages (Hub west wing) now have **glass fronts**. Each caged monster walks around inside its cage; when you stand in front of the glass (within 9 m), it comes to the glass, faces you, **pounds on it** (thud + shake every 0.7 s) and **screams** (its own voice, every 5–10 s).
- **Monster Journal → pick a monster you have seen → 🏛️ Put it in the Monster Gallery** → choose a cage (North 1–4, South 1–4, Big end cage). Saved for all worlds in localStorage `one-block-gallery` (`galleryIds`, `GALLERY_KEY` in `hub.js`); the Hub swaps the model, name board and plaque at once (`hub.setCage(i, id)`). Gigantics are scaled down to fit. VR journal layout has no picker yet.
- Test: `game.dev.hub.gallery()` (id, position, pound time per cage).

## v43 (2026-12-29): 🎬 5 cartoon monsters (kid, Issue #41: "make more cartoon monsters like cartoon horse, animated 101 eg")
The kid named a famous creepypasta character. We did **not** copy it (or any other known character): these are our own names, looks and sounds, in the general style of old 1930s rubber-hose cartoons gone creepy: pie-cut eyes, white gloves, noodle limbs, frozen grins, faded two-colour film tints and film grain. Models: `one-block/src/horrorModels5.js` (v15 art kit: 32 px canvas textures, glowing eyes + halo, faint night glow, static parts baked, heads track you). Stats: `data/monsters.js` (`cartoon: true`). Behaviour: `monsters.js` ("v43 cartoon monsters"). Numbers: `CARTOON` in `data/balance.js`.

| Monster | Looks | What it does | From |
|---|---|---|---|
| 🐴 Clip-Clop Cornelius | A faded cream-and-tan rubber-hose mule on 4 noodle legs with white gloves for hooves, an ink-brush mane, a straw boater, a bow tie, buck teeth and a big grin. | Bounds after you in springy hops. If a wall hides you, its neck STRETCHES about 3.8 m up to peek over (1.2 s, slide-whistle sound); if it sees you over the wall it GALLOPS (1.5× speed for 4 s). | night 3, Coal & Copper |
| 🎟️ Mister Matinee | A theatre mascot with a huge round painted head and a frozen ear-to-ear grin, a red nose, a red pillbox cap, a faded teal usher jacket with brass buttons, holding out an "ADMIT ONE" ticket. | Never moves while you watch. Every 3.2–6 s (sooner when close) the picture does a soft **film flicker** (the screen dips to about 42 % darker over 0.36 s, at most once every 3 s — not a strobe; half as strong with "Reduce jump scares") and in that blink it jumps up to 4.5 m closer, in a new stop-motion pose. Never through walls; never a night-platform guardian. | night 4, Gold & Iron |
| 📄 Paperthin Pete | A flat paper cut-out of a grinning old cartoon fellow (newsboy cap, overalls, big shoes) held together with brass paper pins; the back is plain cardboard with tape. | Further than 4.5 m away it turns its thin edge toward you: you see almost nothing (only the pins), it moves 1.6× faster and takes only 40 % damage. Close up it flips round with a paper "fwap" to face you and attack. | night 3, Coal & Copper |
| 🖋️ Blotto the Inkpot | A living square ink bottle of dark indigo glass, a cork for a hat, a quill in its ink, ink running down its sides, its face painted on the cream label, noodle arms with gloves, little legs with spats. | Leaves sticky ink puddles as it walks (every 1.3 s, they last 18 s, max 16) and lobs ink blobs at 4.5–15 m that splat into a puddle. Standing in ink slows you to half speed. | night 2, The Mines |
| 🎈 Twistle the Wind-Up | A performer twisted out of faded party balloons (dusty pink + mint), a butter-yellow balloon head with a singing "O" mouth, a striped top hat, a tin music box on its chest and a big brass key in its back. | Wound up (7 s): fast (1.35×), its warped tune plays (that tune is its warning sound). Then it runs down (2.5 s), stops and cranks its key back (3 s, ratchet clicks) — while rewinding it stands still and takes DOUBLE damage. | night 4, Gold & Iron |

- Each one has its own synthesized **voice** (idle, chase, attack, reveal) and **warning** (woodblock hoofbeats + a warped bray + a slide whistle; a film projector rattling + record crackle + an old out-of-tune piano; paper crinkling + scissors + a kazoo; drips + glugs + a pen nib scratching; its own warped wind-up tune running down + a balloon squeak). New sound effects: `boing`, `projector`, `paper`, `slosh`, `jingle`, `windKey`. No recordings.
- **Old-film look**: while a cartoon monster (these 5, Grin Toon and Toon Hound) is within 30 m, a faint sepia vignette with film scratches fades in (`ui.filmFx`). Nothing flashes.
- **Journal**: new 🎬 Cartoons tab (`cartoon: true` → `journalTab`), with tips. Spawn eggs, custom sound slots, the admin list and encounters (hints + sightings) come automatically from `MONSTERS` / `encounters.js`.
- **Spawning**: One Block nights through encounters, Blood Moon and the normal pools (weight 3 each); Wild World only through encounters (caps + threat budget apply).
- **No gore**: they crumble to dust like the others. Guns only hit monsters.

🧪 Tests (headless, `npx vite preview` + playwright):
- `testAI` (30 s): none fall off; all 5 reach you (Cornelius, Pete, Twistle at 2 s, Blotto 3 s, Matinee 11 s — it only moves in flickers).
- Cornelius behind a 3-high wall: 1 neck peek, neck fully stretched, gallops at 6.9 m/s, then reaches you.
- Matinee watched for 30 s: 5 flickers, 5 jumps, 0 moves outside a flicker, shortest gap between flickers 3.8 s.
- Pete: edge 1.0 far → 0 near; 10 damage edge-on = 4, face-on = 10.
- Blotto: 15 puddles in 20 s, 1 ink blob thrown (hit), player slowed to 0.5.
- Twistle: 2 rewinds in 25 s; 5 damage → 5 wound, 10 rewinding.
- Wild World (seed 31): all 5 walk down a 3-block slope and reach you in 8 s (Matinee by flicker jumps).
- `voiceReport`: idle voices — Blotto 356 Hz/1.3 s, Cornelius 1004/2.7, Twistle 1312/2.5, Pete 3173/0.6, Matinee 5030/2.4. Pete's short paper crinkle sits near a few other short high sounds (bats/spiders); the report already lists ~17 such pairs between older monsters.
- All 5 die to damage, crumble and are removed, no NaN health. `check-obtainable` OK. New One Block world and new Wild World start with no page errors.

Pictures: `docs/pics/ob43-cartoon-day.png`, `ob43-cartoon-night.png` (all 5), `ob43-cartoon-actions.png` (neck stretched, gallop, 3 Matinee poses, Pete walking / edge-on / back, Blotto throwing, Twistle rewinding).

## v44 (2026-12-29): guard perks + skill tree (kid, Issue #41: "each mile stone the GuardS level up ( total lvl ) they get good perks like better armour or better weapons like the bow guard can lvl up its bow to a flaming bow or the shield guard can make a barrier for 3 seconds protecting whose inside, they also have a skill tree which each lvl can turn into 1 lvl token"; later answer: total = "the total of all your guards' levels added together")
- **🏅 Total guard level** = the levels of every hired guard (Blade + Shield + Bow / Gunner) added up. A guard's own level is still 1 + kills / 5 and still gives +20% HP / +15% damage (+10% with guns) per level. The **highest total ever reached** (`prog.best`) is what counts: losing a guard (or one staying in the other dimension) never takes a perk away. Shown in the roster ("🏅 Total guard level: 37"), the 🪄 helper menu ("Lv 12 · 🏅 total guard level 37 · 🌳 3 tokens"), the villager bag info and the skills panel.
- **Milestones** at total 10 / 25 / 50 / 80 / 120 (`GUARD_MILESTONES` in balance.js). Each one gives a perk to **every guard of that role** + free armour for **every guard**: Padded / Plate / Gilded / Glimmer / Duskforge (`GUARD_PERK_ARMOUR`), shown on the model and counted as protection, slot by slot; a better piece you gave a guard still wins. A big floater + toasts ("🏅 Total guard level 25! Every guard gets Plate armour", one toast per role). Old saves: perks unlock (and are shown once) as soon as the world loads.

| Total | 🏹 Bow guard | 🔫 Gunner (Bow guard + gun) | 🛡️ Shield guard | 🗡️ Blade guard |
|---|---|---|---|---|
| 10 | Quick Draw: shoots 25% faster | Quick Hands: reload ×0.6 | Thick Armour: +15% protection | Sharp Blade: +25% damage |
| 25 | 🔥 **Flaming Bow**: arrows burn (4 s, 3 dmg/s) | 🔥 Incendiary rounds (same fire) | 🔵 **Barrier**: 3 s dome, r 3.6 m, every 20 s | 🌀 Spin attack every 6 s (r 2.8 m, 0.8× hit to all) |
| 50 | Double shot (2nd arrow at another monster) | Steady Aim: 100% hits (was 80%) | Big Barrier: r 5.5 m | 💚 Lifesteal 20% |
| 80 | Piercing arrows (+0.6× to a monster up to 6 m behind) | Piercing rounds | 💫 Stun bash (1.5 s, speed ×0.1) | 💨 Dash strike (3–7 m, 1.5× hit, every 5 s) |
| 120 | 💥 Exploding fire arrows (r 2.6 m, 0.7× + fire) | 💥 Explosive tips every 4th shot | 💚 Healing Barrier (2 HP/s to you + helpers inside) | 🔥 Flaming blade |

- **🔵 Barrier**: starts when a monster is within 5 m + half the radius of the Shield guard and you or another helper are inside (or the guard is below half health). A soft glowing half-dome (slow fade, no flashing) stays where it was raised. While it is up: monster hits on you (`hurt` in main.js), on helpers (`hurtHelper`) and on village villagers inside do nothing; monster projectiles (arrows, fireballs, coal, ink) pop at the dome edge (`monsters.blockAt`); ordinary monsters inside are gently pushed out (not bosses / gigantics / guardians). Fire and explosions from perks only hurt monsters: never blocks, helpers, villagers or you. Burning always sets `burnDps` (v38c).
- **🌳 Skill trees**: ONE shared token pool, **1 Skill Token for every level any guard gains** (`prog.earned`, counted in `levelUp`; old saves get the levels their guards already have, i.e. the sum of level − 1). ONE tree per role (Blade, Shield, Bow / Gunner), each node works for **all guards of that role**. 3 branches × 4 nodes, costs 1 / 2 / 3 / 4 tokens (all three trees cost 90 tokens), each node needs the one above. Blade: ❤️ Toughness (+15% / +15% HP, +8% protection, +30% HP), ⚔️ Power (+12% / +12% damage, 15% faster attacks, +25% damage), 💨 Agility (12% faster walking, spin 30% sooner, +10% lifesteal, fire +2 dmg/s and +2 s). Shield: ❤️ Toughness, 🔵 Barrier (+1 s, +0.8 m, 25% sooner, +1.5 s), 💥 Bash (+30% damage, push +40%, 25% more often, +1 taunt +30% damage). Bow: ❤️ Toughness, ⚔️ Power (also gun fire rate), 🔥 Fire & Range (+15% range, fire +1.5 dmg/s, fire +2 s, +20% range). "↺ Reset all trees (free)". Numbers: `GUARD_SKILLS`, `GUARD_SKILL_COST`, `GUARD_PERK_NUM` in balance.js.
- Open: 🪄 helper menu (guards) → **🌳 Guard Skills** (opens on that guard's role, tabs for the other two), or roster (Teams / Guards tabs) → 🌳 Guard Skills. Closing goes back to where it came from. Same DOM `custom` panel as the other Villager Tool panels (14 buttons + 3 tabs, fits the VR limit).
- Saved per world as `run.guardProg` = `{ best, earned, seen, skills: { melee, shield, bow } }` (`helpers.serializeProg` / `loadProg`).
- 🧪 Tests (headless, Wild World seed 31, a flat platform in the sky): total 9 → a Bow guard kills its 20th monster → total 10: 1 milestone shown, both Bow guards got Quick Draw, the Shield guard Thick Armour, all three Padded armour (protection 0% → 20%, shield 35%), tokens 6 → 7. Old save with Lv 12 / 10 / 8 guards: total 30, 27 tokens, 2 milestones shown (Barrier + Flaming Bow on); after removing the Lv 12 guard: total 18, best stays 30, Barrier still on, tokens still 27. Bow guard vs a 150 HP Rotwalker at night: total 24 killed at 19.8 s, total 25 (Flaming Bow) 14.6 s, burning 59 s, `burnDps` 3. Barrier: 2 Rotwalker hits blocked, 0 HP lost in 2.9 s, gone after 3 s, cooldown left 17 s; on its own it went up at 0.3 s and 20.3 s and down at 3.3 s and 23.3 s; at total 24 it never goes up. Bonebow at night: with the barrier 6 arrows, 6 popped, 0 HP lost; without 5 arrows, 9 HP lost. Healing Barrier r 5.5 m healed a helper 5 → 10.1 HP in 2.5 s. Total 120: Blade guard 1 spin, 1 dash, 5 HP stolen, 6 fires; Bow guard 4 arrows (2 double shots), 2 pierces, 2 blasts, floor block unbroken, you and the guard not hurt; Gunner (Ranger-7) 14 shots, 28 fires, 3 blasts, 9 pierces. Shared skills: Shield Toughness ×4 → both Shield guards 140 → 224 HP, the Bow guard stays 60; saved + loaded the same; reset → 15 / 15 tokens, 140 HP. UI: helper menu → 🌳 Guard Skills → buy (Shield Barrier, then Bow tab → Power) → ⬅ back to the menu; roster shows "🏅 Total guard level: 21 · 🌳 17 tokens" → 🌳 → Esc back to the roster; real save + page reload + continue: same levels, HP, armour, tokens and nodes. New One Block world + new Wild World: no errors, no NaN health. `check-obtainable` OK. Pictures: `docs/pics/ob44-guard-skills.png`, `ob44-roster-total.png`.

## v45 (2026-12-29): armour redesign (kid, Issue #41: "we need better cooler designs for armours cuz its soo ugly with a villager wearing it is so goofy")
- New file `one-block/src/armourModels.js`: every tier has its own shape now, not just a colour. Still blocky boxes with 16 × 16 canvas pixel textures.
  - **Padded**: quilted leather with cream stitching, a cross strap with a brass buckle, a belt pouch, a wool collar and boot cuffs, and an aviator cap with ear flaps and brass goggles.
  - **Plate**: riveted iron with a centre ridge, a gorget, faulds, two-layer pauldrons, upper-arm plates, knee cops and tassets, and a knight great helm with a visor slit, breathing holes and a comb.
  - **Gilded**: engraved gold with a sun emblem and a ruby, sapphires on big three-layer pauldrons, a crimson half-cape, boots with little wings, and an open helm with a nose guard, wings and a crimson plume.
  - **Glimmer**: faceted crystal that glows softly (emissive), a silver frame, a glowing core gem, crystal shards on the shoulders, and a crown helm ringed by crystal shards with a glowing brow gem.
  - **Duskforge**: dark obsidian with a few glowing ember cracks, an ember core, spiked pauldrons, collar spikes and a heel spike, and a full helm with burning V eyes, an ember grille and curved horns with glowing tips.
  - **Riot**: a navy tactical vest with pouches and a reflective stripe, plus a helmet with a see-through smoked visor and ear guards.
- **Fit**: two body fits (`FITS.player`, `FITS.villager`) give the sizes of the head, eyes, body and limbs. Pieces hang on the head, body and limb pivots, so they walk, swing and aim with the body. Leg and boot pieces only grow outward, so the two legs never overlap. On villagers / guards a helmet hides the hat and the role band (`userData.hat` in `villager.js` / `helpers.js`). The player's head-lamp hides under a helmet.
- **Speed**: each tier has 1 material (an 8-tile atlas + an emissive atlas for the glowing bits; Riot's visor is the only see-through material). A whole worn set is merged into **one mesh per body part** (6 meshes for a full set; the old look used 9 plain boxes). Merged geometries are cached per fit + set. In a test scene, 20 guards in full sets drew 560 draw calls, against 660 with the old boxes (`one-block/dev/armour.html?perf=1`).
- `character.js` `setArmour` and `helpers.js` `dressUp` (with the v44 milestone armour, slot by slot) both use `createArmourRig(rig, fit).set({ head, chest, legs, feet })`. No stats or item ids changed.
- **Icons**: inventory icons are rendered from the real 3D pieces at start-up (`renderArmourIcons` → `setArmourIcons` in `textures.js`; the chest icon has no bracers and the boot icon shows one boot). The 16 × 16 pixel picture, used for held and dropped items, gets per-tier details (goggles, a visor slit, a plume and a gem, sparkles, ember cracks and horns, a stripe).
- Dev preview: `one-block/dev/armour.html` (`?big=1&tiers=…`, `?icons=1`, `?old=1` = villager boxes the old way). Test hook: `game.dev.player`.
- Pictures: `docs/pics/ob45-armour-before.png` (old look), `ob45-armour-after.png` (every tier: player front + back, guard front + back), `ob45-armour-closeup-1/2.png`, `ob45-armour-icons.png`.

## v37 (2026-12-27): ⛏️ Voidbore Auto Miner (kid, Issue #41: "add a new auto miner tool needing the rarest materials and you can like delete a certain area")

- **Recipe** (Workbench, end-game): 🟣 **Voidbore Core** = `VEV / EDE / VEV` (4 Voidshard, 4 Emberite, 1 Duskforge Ingot) → ⛏️ **Voidbore Auto Miner** = `DCD / GXG / GPG` (2 Duskforge Ingot, 1 Cindershard, 4 Gunsteel Ingot, the Core, a Gunmetal Pickaxe). Total: 4 Voidshard, 4 Emberite, 3 Duskforge Ingot, 4 Gunsteel, 1 Cindershard + a Gunmetal Pickaxe, so you need deep Wild World ores *and* the Cinderdeep. Stack 1. In the admin / Creative item grid (Tools tab). `check-obtainable` lists both.
- **Use** (`one-block/src/autoMiner.js`): hold it → **click** a first corner block (reach 48) → **click** the second corner → a see-through purple box with "W × H × D · N blocks · M kept safe" (red + "too big" past the limit) → **click again** (or **E** → ✔ Start) to start. **Right-click** = cancel the selection. **E** = menu: Start / Cancel selection / ⏹ Stop the job, and **✅ Keep items** or **Void items (just delete)**. VR: same aim ray (trigger = click, grip = cancel, left trigger = the menu with the buttons).
- **The job**: a little Voidbore drone floats over the area and deletes it top layer first, sweeping back and forth, with a soft purple laser (slow pulse, no strobe), small particles, dig sounds and a "⛏️ 42%" board. 420 blocks a second, in batches every 0.1 s (air is skipped free) so chunks rebuild once per batch. One job at a time; it keeps going while you hold something else. Items go into your bag; what doesn't fit goes into 📦 Loot Crates (27 stacks each) at the bottom corner of the area when the job ends or you stop it (never thousands of drop entities). Mined blocks give their normal drop (no pickaxe tier needed); water / lava in the area is voided. Mining with it doesn't count towards 💎 gem blocks.
- **Never deletes**: the One Block (and 0,0,0 in One Block mode), Deeprock and anything unbreakable (hard ≥ 90: hub blocks, portals, Night Cache), 🔩 Reinforced blocks, 🛡️ defences (lasers, turrets, mines, keypad doors…), every block you can open/use (workbenches, kilns, chests, ammo boxes, beds, doors, levers / buttons, monitors), rails, crops, farmland, saplings, Obsidite touching a Cinderdeep portal. The Hub is its own mode, so it never works there.
- **Limits** (`AUTO_MINER` in `data/balance.js`): max 32 along each side and 32,768 cells, reach 48, 420 blocks/s, tick 0.1 s, 27-slot crates. No fuel or durability (the recipe is the price).
- **Saving**: the job lives on the run (`run.autoMiner = { keep, job: { box, i, done, blocks, dim, over, got } }`) and simply carries on after a rejoin. Removed blocks go through `world.set` (One Block: `run.world`; Wild World / Cinderdeep: the column diff). Wild World: if part of the area's columns aren't loaded it waits ("paused — come closer"); a job in the other dimension waits until you're back.
- **Fluids**: water next to the hole flows in through the normal throttled `fluids.js` queue (16×8×16 next to a water source: 10–14 cells queued, 3 s of flow = 0.04 s of work).
- **Tests** (`game.dev.autoMiner`: `select(a, b)`, `corner(a)`, `start()`, `stop()`, `job`, `setKeep()`, `count()`, `runAll()`): 16×8×16 in One Block (2,042 blocks + the One Block, a workbench, a crate with 5 emeralds, a reinforced block, a rail, a sentry, a laser) and in Wild World real terrain: everything gone except the kept blocks, bag filled, overflow in 1–2 crates, left mid-job + rejoined = carried on, rejoined after = same blocks, void mode = nothing in the bag, no errors. 8 s of mining in the headless sim = 0.1–0.25 s of work. Picture: `docs/pics/ob37-auto-miner.png` (a job in progress in a hill + a new selection box on the right).
- **Also fixed**: v36 broke *new* worlds — a comment in `newRun()` swallowed `night`, `time`, `ob`, `obNext`, `nextChest`, so starting a new One Block world crashed (`BLOCKS[undefined].tiles`). Now a `/* */` comment.

## v36 (2026-12-26): 🏔️ Grand Valley spawn (kid, Issue #41: "SOME SEEDS HAS A CHANCE TO SPAWN YOU IN A PLAINS BIOME WITH SNOWY MOUNTAINS AROUND YOU AND YOU SPAWN IN A GIANT VILLAGE")
- **Which worlds:** about **20% of seeds** (`GRAND_SPAWN_CHANCE` in `data/balance.js`, sizes in `GRAND_VALLEY`). Decided by the seed alone (`isGrandSeed` in `wild.js`). Only **new** Wild Worlds get it: `worlds.create` writes `grand: true` on the world entry, `newRun` copies it to `run.grand`, `makeGen` passes `{ grand }` to `createWild`. Old saves have no flag, so their terrain is exactly the same as before (`wildV` stays 2, checked with a byte-for-byte snapshot of v1 + v2 worlds before/after).
- **Terrain (`grandColumn` in `wild.js`, pure function of seed, x, z):** the centre is the first spot near (0, 0) with land around it. A wobbly round valley, radius 96–116, dead flat (y = sea + 9) within 74 blocks of the plaza, then gentle meadow hills and a few little woods. Around it is an 84-wide ring of mountains: a sharp ridge up to 50–62 blocks above the floor, with stepped cliffs, stone faces, snow above floor+10 and packed frost above floor+34, and snowy pine foothills. There are **2 low passes** so you can walk out. The ring blends into the normal terrain (`baseColumn`) at its outer edge, so there are no seams. No ravines, cave mouths or open shafts inside it. No other surface structures appear in it (dungeons and mineshafts deep underground still can).
- **🏘️ Giant village (`st.grand` branch in `structures.js`; the v20 building code was moved into a shared `site()` helper, and normal villages come out byte-identical):**
  - a stone plaza with a ⛲ fountain, 4 tall lamps, benches and 2 planter trees
  - a 🏛️ **Town Hall** with a 🕰️ **clock tower**: clock faces on 4 sides, an open belfry with a gold bell, a spire, and long tables, lecterns and bookshelves inside
  - an 8-stall 🛒 **market street** with striped awnings and goods
  - 17 houses (1–2 storeys, each with its own roof colour) + 3 three-storey 🏰 **manors**
  - 3 blacksmiths, 2 libraries, 9 🌳 gardens, ~13 farms and 5 animal pens
  - a grid of dirt-path streets: a wide main cross plus 2-wide side streets
  - lamp posts everywhere
  - 38 beds, 16 villagers (all 6 jobs, each at its workplace), 3 🤖 Gunsteel Golems (`golemSpots`, `golem.js`)

  The ~400k blocks are sorted by 16×16 column once (`byCol`), so streaming a column only reads its own blocks. Normal mobs never spawn within 74 blocks of the plaza.
- **Spawn:** the plaza, just south of the fountain, facing the Town Hall. The first join shows a banner + toast: "🏔️ Grand Valley! You spawned in a giant village."
- **World chooser:** the row says "🏔️ Grand Valley". Typing a seed shows "🏔️ Grand Valley seed!" when it is one.
- **Testing:** `game.dev.newWild(seed, { grand: true })` forces it on any seed. Example seeds: 6, 13, 23, 24, 27, 34, 38, 48. `node one-block/tools/check-wildgen.mjs` now also checks: the chance, determinism (two generators, different column order → identical bytes), outside the ring = the normal world, no extra cliff at the edge, a flat village floor, villagers/beds, and a safe spawn. Pictures: `docs/pics/ob36-grand-valley-{aerial,village,plaza,street,ring}.jpg`.
- **Performance (headless, view distance 4):** at the plaza 397 draw calls / 144k triangles / 34 animals+villagers+golems, against 338 / 96k / 16 at a normal village. Generating a valley column takes ~4.5 ms. The village blocks are built once (~80 ms).

## v35 (2026-12-26): 👥 jobs act together, 🪄 ✕ goes back to the Villager Tool, 👀 helpers move when you look around (kid, Issue #41)
- **👥 "all archers have to unite … not some stay some go"**: 👣 Follow me and ⚒️ Work here (Villager Tool menu + roster) now go to **every villager with that job** (same team, or all the team-less ones; gunners and plain Bow guards count as different jobs). Villagers you gave their own ✋ Hold block are left where they are. The back row (gunners / Bow guards) shoots the **same monster** together: the closest one to you that they can hit without you in the way (`groupFoe`). Following Blade guards go in together: only the shared leash from you / the leader counts, not each guard's own distance.
- **🪄 "press the x in the villager inventory … go back to the main villager tool ui"**: a panel opened FROM the Villager Tool goes back where it came from when you close it (✕, Esc or E). Inventory or ✏️ Name from a villager's menu → back to that menu. 🎒 Bag from the roster → back to the roster (same tab / page). The roster opened from a villager's menu → back to that menu. ✏️ team name → back to the Teams tab. E on a helper without the tool still just closes. (`game.panelReturn` in main.js: it only goes back if the panel being closed is the same one that was opened; ✋ Hold, which closes on purpose to let you click a block, doesn't go back.)
- **👀 "hired villagers dont move when you look around"** — cause: helpers were **not** frozen or culled. I checked: `helpers.update` runs every frame, there is no frustum or view check, and the Wild World unloads ground by distance only. Following villagers only walked when you were more than 2.5 m away, so turning on the spot moved nobody. v34 made guards turn with you. Now following **workers** keep a place too (a row behind the gunners, grouped by job). The formation also reacts sooner: it starts turning after 0.2 rad instead of 0.35, at 4× per second.
- **Test** (3 Blade, 3 SMG gunners, 2 Miners following; v34 build `1b152f6` vs now):

| | v34 | v35 |
|---|---|---|
| you turn 180° on the spot: how far the miners walked | 0 m, 0 m (stood still, now in front of you) | 9.7 m, 9.8 m (now 4.6 m behind you) |
| the 3 gunners on the same monster | 56% of the time | 78% |
| 👣 Follow on 1 of 3 Blade guards (the 3rd has its own Hold block) | 1 follows | 2 follow, the held one stays |
| ✕ on a villager's inventory opened from the tool | back to the game | back to the 🪄 menu |

## v34 (2026-12-26): 🪖 guard formation (kid, Issue #41)
Kid: "some shield guard protect the blade guard", "the blade guard dont all stay in one spot a few of them will be in a line", "the gunners go at the back in a straight row".

Following guards now stand in a **formation** around you (or around their team leader). It turns with the way you face, smoothly: small turns don't move it, bigger ones turn it at about 3× per second.
- 🗡️ **Blade guards: a front line**, side by side 1.8 m apart, 2.6 m in front. They still split the monsters between them (v32) and go back to their place in the line after a fight.
- 🛡️ **Shield guards split the job**: one Shield guard for each Blade guard while there are enough, but always one stays with you when you have 2 or more. A protector stands 1.1 m in front of its Blade guard. When that Blade guard fights, the protector moves to its side towards the monster, raises its shield and bashes. It taunts monsters going for its Blade guard, or monsters right at you. The rest are your bodyguards: at your sides, or in the v32 ring towards the monsters when they come.
- 🔫 **Gunners** (any guard holding a gun, and Bow guards with bows; their shooting is unchanged) stand in a **straight row 3 m behind you**, 2.2 m apart and never right behind you. They face forward and shoot from there. They prefer monsters they can shoot past you, and step 1.6 m aside for 2 s when you block their shot.
- Every place is moved to the nearest safe block: never in a wall, over the void or in lava / water. Pathing is the v27 block path. Checked on a 3×3 One Block island (nobody fell) and in the Wild World.
- 🪖 **Formation: ON / OFF** button in the roster (Teams + Guards tabs); saved as `run.helperFormation`, ON by default. Numbers: `FORM` in helpers.js.
- **Test** (3 Blade, 3 Shield, 2 SMG gunners following you, 8 s each facing):

| | before (= formation OFF) | after |
|---|---|---|
| closest two Blade guards | 0.01 m (all on one spot) | 1.82 m, a straight line (0.1 m deep) 2.5 m in front |
| gunners | on the same spot as the blades | a row 3.2 m behind you (0 m deep), at ±1.2 m |
| Shield guards next to a Blade guard | 1 | 2 (+1 at your side) |
| after you turn 90° | stay where they were | the whole shape turns with you |

Fight (10 Rotwalkers ×12 HP from all sides, 4 seeds, OFF vs ON): damage to you 126/135/99/135 vs 115/101/123/136 (about the same); gunner shots 254–324 vs 358–363, shots blocked by you 42–83 vs 5–16; monsters left after 40 s 6/7/5/7 vs 2/3/6/8; damage to Blade guards 16–34 vs 28–36 (a bit more: protectors also taunt monsters at you); nobody knocked out either way. Picture: `docs/pics/ob34-formation.png` (seen from above: you in blue, the blade line + 2 shields in front, 1 shield at your side, 2 gunners behind).

## v33 (2026-12-26): 💀 never stuck dead + 🖱️ "Click to play" safety net (kid, Issue #41)
Kid: "i still cant move or do anything when i die" (screenshot: Wild World, no death screen, crosshair, hearts going back up).

- **Cause** (reproduced headless): clicking the dark space around the death card — what you naturally do to grab the mouse again — hit the panel backdrop `mousedown` → `ui.closePanel()` closed the death screen. `game.dead` stayed true, so `enabled` was false every frame (no moving, no clicks, no Respawn button). Health regen kept running while dead, so the hearts climbed back up (the 5.5 hearts in the screenshot). The v32 fix only covered *another* panel opened over the death screen.
- **Fixes**: `ui.closePanel()` refuses (non-silent) to close the death screen while you're dead (backdrop, ✕, VR close); Respawn calls `game.respawn()`, which sets `dead = false` first and closes the panel itself. Safety net in `frame()`: dead with no panel for 0.3 s → the death screen comes back. No regen / starving while dead. `game.dead` reset in `startRun` / `enterHub`.
- **Respawn clean-up**: clears effects / The Dark, minecart, eating, "place the helper" mode, slow; loads the spot first; bed with a block on it or a spot that isn't standable → `safeSpotNear()` (searches up/down 24 and out 4, ground under, 2 air, not water); in the Cinderdeep it switches home before checking your bed. Then `input.wantLock = true; input.lock(true)` (the click / H press is a user action).
- **🖱️ Click to play**: in a world, alive, no panel, page focused, but controls off for 2 s (real time) → a "Click to play" card (clicks pass through to the game and buttons around it). Not in the Hub, VR or mobile controls.
- **H**: dead → respawn; alive but controls off → grab the mouse; standing inside blocks → move to a safe spot ("🆘 Unstuck!"). H still toggles help when playing normally.
- Tests: `game.dev.die(by)`, `game.dev.stuck()`. Checked PC (Wild + One Block), touch laptop (hasTouch + mouse) and the VR emulator.

## v32 (2026-12-26): 📋 villager roster + 🏳️ teams with leaders, 🗡️ Blade guards split up, 🛡️ Shield guards are bodyguards (kid, Issue #41)
Kid: "the new villager tool can show every single villager by category and you can make teams and leaders", "shielders … just stand there same as the sword job … split up and attack different ones and shielders actually use their shields and go around me", "bow villagers … just let them be" (Bow guards: not changed).

- **📋 Roster**: Villager Tool clicked at nothing (or 📋 All villagers in a villager's menu) → every hired villager in 3 tabs: 🏳️ Teams · ⛏️ Workers (Miner / Lumberjack / Farmer / Builder) · 🛡️ Guards (Blade / Shield / Bow / Gunner), grouped by job. Each row: name (👑 = leader), job + level, ❤️ health, what it's doing (following you / following its leader / holding / working / knocked out), distance, team; buttons 👣 Follow · ✋ Hold (then click a block) · 📍 Come · 🎒 Bag · 🏳️ Team (cycles none → Team 1 → Team 2 …). The villager menu has 🏳️ Team too.
- **🏳️ Teams** (`helpers.teams`, saved as `run.helperTeams`; each helper has `id` + `team`): ➕ New team, ✏️ Name (type, or 6 ready names for VR), 🎨 Colour (8 colours), 👑 Leader (cycles the members; the first member put in leads), 🗑️ Delete (press twice). Team orders: 👣 Follow me (the leader follows you, everyone else follows the leader), ✋ Hold here (the leader holds the block you stand on and the team gathers round it; no leader = everyone holds a spot round you), 📍 Come here, ⚔️ Attack (the monster under your crosshair, else the nearest one: every guard in the team goes for it). Name tags get the team colour and 👑 on the leader. VR: the roster pages (4 villagers / 2 teams per page) because VR panels show 28 buttons.
- **🗡️ Blade guards** (no gun): every 0.35 s the Blade guards share the monsters out (cheapest guard → monster, +7 cost per guard already on it, monsters next to you or hitting a teammate first), so they don't all pile on one; a new target when theirs dies. Chase only within 14 blocks of their post (you / their leader / their spot), give up past 20. Fight: close in, a 0.3 s wind-up (arm back), hit, then side-step round the monster while the sword comes back (same hits per second as before).
- **🛡️ Shield guards** (no gun): bodyguards. Following ones stand in a ring round you (2.5 m, or between you and the closest monsters when they come: one shield per monster direction, spread out), shield raised in front when a monster is within 6 m (a big shield shown in front of them), blocks 85% of a hit from the front, shield-bashes monsters within 1.9 m back (push + damage, every 1.6 s) and taunts up to 2 walkers each that are after you ("😤 Over here!", 5 s; `monsters.canTaunt`: not bosses, flyers, scripted or special-sense monsters). A taunted monster hits the shield guard (`monsters.hurtVillager` → `helpers.hurtHelper`).
- **Test** (6 Rotwalkers ×5 HP round you, 2 Blade + 2 Shield guards following, 3 seeds, player kept on the spot):

| | before | after |
|---|---|---|
| damage YOU took | 140 / 155 / 234 | 58 / 41 / 69 |
| guards knocked out | 2 / 2 / 2 | 0 / 0 / 0 |
| seconds standing idle with a monster near (blade, blade, shield, shield) | ~15–20, ~15–20, ~19–26, ~19–26 | ~2, ~2, 0–0.3, 0 |
| all monsters gone at | 31 s / 32 s / not in 40 s | 37 s / 38 s / 41 s |

Monsters die a little slower now (the blades spread out and the shields defend instead of attacking), but you take about 1/3 of the damage and no guard gets knocked out. Pictures: `docs/pics/ob32-villager-roster.png`, `ob32-villager-teams.png`, `ob32-villager-tags.png`, `ob32-guards.png`.

## v31 (2026-12-26): 🏠 new Hub — 👾 Monster Gallery, 🎯 Shooting Range, 🌀 portal row, 🧢 Class Stall (kid, Issue #41)

The kid asked: "the monster cages in hub is soo cramped", "make a shooting range where you press q to switch weapons and shoot with infinite ammo", "put the portals in a better place like all sideways", "make the class thing better".

The island is bigger now: a round middle (the gem shrine plaza), a portal terrace in the north, the 👾 gallery wing in the west and the 🎯 range wing in the east. Everything built from blocks is baked into the chunk meshes like before. The only extra meshes are the caged statues, 4 mannequins, the range targets and a few boards. The 8 side statues only show once you're at the gallery door, and the big end statue only shows from the west half.

- **🌀 Portals in one row** (`HUB.portals` in `hub.js`, `PORTAL_Z` −15): One Block Easy · One Block Hard · Wild Easy · Wild Hard, side by side and facing the spawn. Each one has a flat sign saying ONE BLOCK / WILD WORLD and EASY / HARD (in green or red), plus a green or red "welcome mat" path leading in. The trigger and the world chooser work as before. `main.js` still loops over `HUB.portals`.
- **👾 Monster Gallery** (west wing): a red-carpet aisle with 4 roomy cages on each side. Each cage is 5 × 6 blocks and 6 high, with an open front (a low ledge and a lintel) and no glass in the way. Each one has a name board on the lintel and a plaque with the Journal "info" line. At the end of the aisle is a big cage with the Crimson Colossus. Line-up: The Knocker, Hollow Dweller, Grin Toon, Pale Crawler · Antlerfiend, Lurking Gargoyle, Toon Hound, Stiltskull (`GALLERY_N` / `GALLERY_S` / `GALLERY_END`). Each statue gets its own copy of its materials with a soft glow (`brighten`), so the dusk doesn't hide it. The real monsters in a run aren't changed. Statues only animate while you're near the wing.
- **🤫 Secret admin button**: still "behind the first monster cage". It now sits on the narrow path behind the north row, at `HUB.secret` (−20.5, −10.5). E opens the password panel, same as always (`admin.js` is unchanged).
- **📓 Monster Journal lectern** moved to the gallery entrance (`JOURNAL_SPOT` −13, 1, 3).
- **🎯 Shooting Range** (`one-block/src/range.js`, east wing `HUB.range` x 16…62): a booth with a half-block counter, 4 lanes, short dividers, an earth wall at the back, distance signs and a gantry holding the score board.
  - Walk in and you hold a gun. **Q** = next gun (Shift+Q = back) or the mouse wheel. **VR: A / B**, which already send the wheel. You can cycle through **every gun in the game** (`RANGE_GUNS` = all of `GUNS`, the v27 B guns too) with stock parts and **♾️ infinite ammo**. R still reloads, B / G fire mode, right-click aims.
  - Targets: 8 pop-up boards at 8–36 m and 2 that slide across the lanes. Half of them are round bullseyes, the other half are cartoon "monster dummy" boards. These are painted plywood cut-outs with a silly face, not real monsters, and hits make wood chips (no gore). A hit knocks the board back on its hinge, and it pops up again 2.5 s later. The hit test uses the board's cut-out shape (alpha). The gold middle or the dummy's head ring = 🎯 BULLSEYE.
  - Score: 10 points for a hit or 25 for a bullseye, × (1 + distance / 20). The board shows score, hits / shots, accuracy and bullseyes, plus the gun and how to switch.
  - **⏱ Challenge**: press E at the console (a lectern in the booth; VR: left trigger). After 3‑2‑1, 10 boards pop up one at a time, and the clock stops when the 10th is hit. The best time (+ accuracy and gun) is saved in `localStorage` `one-block-range`.
  - Leaving the wing takes the gun away. The Hub never had a run inventory, and starting a run makes a fresh one, so range guns can't leak into worlds or saves. The air is clearer in the range (Hub fog ×1.5 → 0.75 outside), so the far boards can be seen. A small line above the Hub buttons shows the gun, ammo and keys.
  - Tests: `game.range.equip('dmr')`, `game.range.targets()`, `game.range.stats`, `game.range.best`.
- **🧢 Class Stall**: a striped red-and-white shop (south-east) with a long counter, bookshelves and 4 mannequins on a stand. Every 3 s they change into the next class jackets. **The new class panel** (`one-block/src/classStall.js`) has 13 cards. Each card has a picture of your character wearing that class's jacket (rendered from the real 3D model, cached), the class icon, and the price, Owned or ✔ Equipped. Click a card → the right side shows a big picture, the power text, the ability key and Buy / Equip. When you change class in the Hub, your character's jacket changes right away. **VR**: `layoutClasses` in `vrPanels.js` has the same cards (5 per row, picture + price chip) and the chosen class's page with its button.
- Pictures: `docs/pics/ob31-hub-overview.png`, `ob31-hub-portals.png`, `ob31-hub-gallery.png`, `ob31-hub-cages.png`, `ob31-hub-range.png`, `ob31-hub-range-aim.png`, `ob31-hub-stall.png`, `ob31-hub-classes.png`, `ob31-hub-classes-vr.png`.
## v30 (2026-12-26): 🖱️ camera / cursor fix (A), 🥽 big VR hotbar (B)

### 🖱️ "the camera shows the cursor like you can move it" (kid, Issue #41)
- **Cause (`input.js`):** when Chrome turns down a mouse-lock request (you click Resume or the game less than about 1 s after Esc, or a world took more than 5 s to load so the click no longer counts as "the user did it"), the game counted that ONE refusal three times: the `unadjustedMovement` try, the plain retry and the `pointerlockerror` event. Three fails = the v8a drag-to-look fallback, so one quick Resume switched the game to drag-to-look for the rest of the session: the mouse cursor stays on screen and the camera only turns while you drag. Drag mode also stopped every later click from trying the lock again, so it never fixed itself.
- **Fix:**
  - One refused request = 1 fail, and only a refused real mouse click counts (lock calls the game makes by itself never count).
  - Auto drag-to-look only switches on when mouse lock has **never** worked on this page (a PC that really can't lock). If it worked once, a refusal just means "click again".
  - Even in auto drag mode every mouse click quietly tries the lock again; when it works, drag mode turns off. The "👆 Drag to look" setting still forces drag mode.
  - 📱 Touch laptop with Mobile controls on: the game re-locks by itself (closing a panel, respawn) when the last thing you used was the **mouse**; after a touch it doesn't (v29 rule). A phone never sends mouse events, so it never locks.
- **Tested (headless, a Chrome-like lock that refuses for 1.2 s after Esc / without a user action):**
  - Old build: Esc → Resume 0.3 s later → `dragMode` true, never locked again (cursor showing).
  - New build: the same refusal → no drag mode; the next click 1.8 s after Esc locks; bag / journal close re-lock; 3 lock calls without a user action → no drag mode, next click locks.
  - Touch laptop + Mobile controls: join + close bag after mouse use → locked; touch → unlocked, close bag after a touch → stays unlocked. Phone (touch only): join + bag + respawn = 0 lock requests.
  - A PC where lock never works: 3 refused clicks → drag mode, dragging turns the camera (yaw −0.35).

### 🥽 "in the vr the hotbar inventory is still very small and laggy" (kid, Issue #41)
- **New default: a big curved hotbar low in front of you** (`vrPanels.js`, `vrp.hotbar`): 0.7 m away, 35° below your eyes (chest / waist height), tilted to face you, 80 cm wide, each slot about 8 cm (the old wrist slots were about 2.5 cm). Hearts, food, Day and ammo on top; the held item name + effects underneath; slot numbers 1–9. It moves with your head, but only turns after you look more than 18° away, then glides round smoothly (comfortable, no swimming). Point the right ray at a slot + trigger = pick it.
- **⚙️ Settings → 🥽 VR → "Hotbar (VR)":** "Big, low in front of you" (default) or "On your left wrist" (`settings.vrHotbar`). The wrist is bigger now too (34 cm, was 26).
- **Lag causes + fixes:**
  - The wrist only checked for changes 10× a second, so A / B showed up to 0.1 s late (up to 10 frames in the sim). Now changes are checked every frame (a cheap text compare) → the new slot shows the **same frame** (0 frames in the sim, both hotbar modes).
  - Any change redrew and re-uploaded the whole 512×256 wrist picture (131,072 px, plus mipmaps). Now each front slot is its own 128×128 canvas: a slot change redraws + uploads just the 2 slots that changed (32,768 px, no mipmaps). Hearts / food / ammo and the item name are separate strips, redrawn only when they change.
  - Icons are scaled once per size and then just copied (no resampling every redraw).
  - Measured in the IWER Quest 2 sim (8 A presses + hearts changing): uploads 1.31 → 0.26 megapixels, each redraw 0.3–0.8 ms → 0.1–0.6 ms (desktop CPU; the Quest is slower, so the saving is bigger there).
- Picture: `docs/pics/ob30-vr-hotbar.png` (before / after, IWER sim).

## v29 (2026-12-26): 📱 mobile camera fix, 🔥 Kiln recipes, ⚒️ Craft all

- **Bug (kid: "WHEN YOU JOIN IN A WILD WORLD IN MOBILE YOU CANT MOVE YOUR CAMERA"):**
  - **Cause:** with 📱 Mobile controls on, the game still asked for mouse lock by itself: when you joined a world (`startRun`), respawned, or closed a panel. A phone or tablet browser that grants the lock treats the screen as a locked mouse, so the touch drags never reached `touch.js`. In Playwright mobile emulation the touches were stuck while the lock was on. After unlocking, the same drag turned the camera.
  - **Fix (`input.js`):**
    - `lock(fromMouse)` does nothing in mobile mode unless a real mouse clicked the game. A touch laptop with a mouse still locks (the v19 F rule).
    - A touch on the game or the joystick lets go of any lock left over (`quietUnlock`), without opening the pause menu.
    - PC (mobile controls off), drag-to-look and VR work the same as before.
  - **Also fixed:** the "PC only" card can now scroll. On a landscape phone, "📱 Play with mobile controls" used to sit below the bottom of the screen.
  - **Tested:** Wild World on a mobile-emulated touch screen with real CDP touches: yaw 0 → 0.34, no lock asked for.
    - Lock requests in mobile mode: 0 on join, 0 for a touch, 1 for a mouse click.
    - Lock requests on PC: 1 on join and 1 for each click, as before.
- **🔥 Kiln Recipes (kid: "MAKE A CRAFTING RECIPE UI IN THE KILN THING"):**
  - The Kiln panel has a recipe book on the left. It lists every smeltable item → what it becomes (`SMELT`). Items you have come first, with your count; items you have none of are greyed out.
  - Above the list is a **Fuel** row (`FUEL`): each fuel shows how many items it cooks, and it is lit up if you have some.
  - **Click a recipe:** that item moves from your bag into the top slot, up to a full stack. Something different already in the top slot goes back to your bag first.
  - **Fuel:** if the fuel slot is empty, the best fuel you have is added, enough for the whole stack. It never uses the item you are smelting, unless logs are your only fuel; then some logs are kept back to burn.
  - **VR:** the same book panel opens beside the Kiln. Each cell shows the item and, small in the corner, what it becomes; Trigger loads it.
- **⚒️ Craft all (kid: "YOU CAN SEE A CRAFT ALL UNDER THE CRAFTING TABLE"):**
  - A green **⚒️ Craft all ×N** button sits under the result, in the bag's 2×2 grid and at the Workbench (3×3). It is greyed out when nothing matches.
  - It crafts as many as you can. When a grid slot runs out, it is refilled from your bag with the same item. So after you pick a recipe in the 📖 book (which lays out 1 of each), Craft all still makes the most you can. The limit is 64 crafts.
  - **VR:** a button under the result on the Bag and Workbench panels.
- Pictures: `docs/pics/ob29-kiln.png`, `docs/pics/ob29-craftall.png`

## v28 (2026-12-26): 🧠 smarter monsters + 😱 4 new monsters (kid, Issue #41)
Kid: "MAKE THE MONSTERS ... IQ BIGGER AND BETTER" + 4 new monsters with the kid's names (our own designs and sounds).

### 🧠 Smarter monsters (`monsters.js`, "v28 brain")
- **A\* path search** (was a plain BFS): finds the long way round (49-block walls, zig-zag mazes) within the same work, up to 2,400 nodes in a ±40 block box. Costs: walking 1, stepping up 1.5, dropping a bit more, gap jumps 2.8+.
- **Shared path budget**: at most `PATH_BUDGET` = 3 searches per frame for ALL monsters together. A monster re-paths when you moved, when its path ends or fails, when it gets stuck, or every ~0.3 s when close. No more lag spikes when a crowd re-paths at once.
- **Corner cutting**: it walks straight to the furthest path node it can reach in a line (checking both shoulders), so it doesn't zig-zag or snag on corners.
- **Stuck recovery**: no progress for 0.75 s → hop + re-path; twice → step sideways; three times → that spot is blocked for 5 s and it plans round it.
- **Flanking**: chasers get their own side of you (slots spread up to ±90°) and swing round to it, instead of walking up in a line.
- **Memory + noise**: it remembers where it last SAW or HEARD you (running, mining and shooting are loud). Lose it behind a wall while being quiet and it goes to that spot, searches round it for a few seconds, then sniffs out roughly where you went. It always knows within 6 m. Flyers always see you.
- **Sneaky ones** (stalkers, light-haters, the Shroud, the Unlit) circle round to come at you from BEHIND, and their paths avoid torchlight.
- **Pillars**: if you are up on a pillar or ledge it can't reach, it pounds the block you stand on (3 s, then every ~0.6 s) until you drop. You get the block back. Reinforced blocks, the One Block, workstations and defences are safe. Climbers just climb.
- **Ranged**: the Bonebow strafes round you at about 10–16 m, switching direction every 2–4 s, and walks to where it can see you when you hide. Cinder Wraiths and Weepers drift sideways round you while they shoot.
- **Lava + void**: paths never go through lava (unless fireproof) and the edge guard also stops at lava. Lava now burns monsters that step in it.
- **Solid flyers** (Hollow Bat, Gargoyle, Cinder Wraith, Weeper, Death Globe) rise up and over hills they bump into. If one is boxed in for 8 s it puffs away and comes back from somewhere open.
- **Fixes**: Incendiary Mag fire now really hurts monsters (`burnT` damage had no `hurtMonster` in the monster update). In `main.js` a v27 comment had swallowed `blood, noise, trail` from the monster update (so the Listener, Trailkeeper and noise did nothing); fixed.

🧪 Numbers: `game.dev.testIQ()` (`one-block/src/aiTests.js`, courses built far away at y = 40). Before → after, 6 melee monsters:
| Course | Before | After |
|---|---|---|
| wall (walk round a 15-block wall) | reached in 4.1–8.0 s | 3.1–6.8 s |
| longwall (49 blocks) | 9.1–19.4 s | 8.6–17.8 s |
| maze (4 zig-zag walls) | 20.2–40.6 s | 17.9–36.5 s |
| doorway (one 1-wide door) | 4.9–10.1 s | 3.8–8.3 s |
| pocket (U-trap) | 3.9–8.2 s | 2.9–6.8 s |
| stairs (4-high platform) | 5.4–9.6 s | 4.5–8.7 s |
| pillar (you on a 3-high pillar) | stood under you ~20 s, then re-spawned | knocks out the pillar (3 → 0–1 blocks left) |
| lava trench | walked through lava 0.4–1.2 s | 0 s (uses the bridge) |
| flank (3 Red Stilts) | 16° spread when all close | 96–130° |
| memory (you hide, quiet) | went straight to you (knew where you were) | goes to where it last saw you, finds you at ~12.5 s |
| archer (Bonebow) | kept 12–24 m, strafed 9 m in 20 s | keeps ~9–13 m, strafes ~42 m, same 8–9 shots |
| perf (12 monsters, 10 s) | 1.45–1.9 ms per update, worst 24–40 ms, 23 path searches/s | 0.8–1.0 ms, worst 7–26 ms, 12–13 searches/s |
`testAI` (old test): none of 17 monsters fall off, all melee ones reach you. The Wild World works too (8 mixed monsters: 0.6 ms per update).

### 😱 4 new monsters (`horrorModels3.js`, v15 art kit)
| Monster | Looks | What it does | From |
|---|---|---|---|
| 🐕 Christmas Hound | A starved, too-thin grey hound (ribs, spine, whip tail, torn ear) in a torn red knitted Christmas sweater with green zig-zags and snowflakes, tangled in old fairy lights. Each bulb glows and dims slowly on its own (no flashing). Jingle-bell collar, icy eyes. | Sniffs along your FOOTPRINTS (your trail), picking up the scent where it is closest, 1.2× speed. Once it sees you it runs (1.25×) and lunges. Jingle-bell warning. | night 4, Gold & Iron · more often in December |
| 🎅 Santa Krampus | A 4.3 m hunched winter demon: ragged red Santa coat with dirty fur trim, goat legs and hooves, black fur, a long white beard, a tattered hat with big curled horns, a long toothy grin (no tongue), rusty chains with little bells, a burlap sack over its shoulder. | STOMPS when you're close (lifts a hoof 0.7 s, then a shock ring, 5.5 m); throws lumps of naughty coal (lobbed, leads you); swings its sack to snag you and pull you in (wind-up 0.8 s, up to 9.5 m, needs line of sight). Big shove. Never HUGE, never a platform guardian. | rare: night 8, Deepdark · weight ×2 in December, ×3 on Blood Moons |
| 🔮 Death Globe | A floating, cracked snow globe on a dark-wood and brass base: a dead mini pine and cabin inside, a dark storm spinning round one big eye with a slit pupil, snow drifting round it. | Floats (over gaps), slowly. Its blizzard (9 m) slows you (up to 45%) and softly dims your view (same vignette as The Dark, no flashing). Snowflakes fall round you. Shatters into glittering glass dust when killed. | night 5, Frostbite |
| 🩸 The Blood Expander | A cartoonish deep-red balloon creature (not gore): a shiny lumpy bulb with glowing veins of light, a balloon knot on top, little yellow eyes and a wobbly frown, on 4 stubby tendrils. | Within 4.5 m (line of sight) it INFLATES for 2.2 s (veins brighten, it shivers) and bursts into a cloud of red DUST: knockback, damage by distance, breaks blocks in 2.2 m (same rules as the Treeper). Get 8 m away and it shrinks back. Shoot it first and it just pops (harmless). | night 4, Gold & Iron |

- Numbers: `V28` in `data/balance.js`. Spawning: `decemberWeight` / `bloodWeight` in `data/monsters.js` + `spawnWeight()` (used by encounters and Blood Moon spawns). Wild World: only through encounters, so the caps and threat budget apply.
- Each has its own synthesized **voice** (idle, chase, attack) and **warning** (slow sad jingle + sniffing + growl; chains dragging + heavy sleigh bells + a deep "hoooo" + hooves; a music box running down + icy wind + cracking glass; squelching + a rubbery stretch + a leaking hiss), **encounter** hints, a **spawn egg**, **custom sound slots**, the admin list and a **Monster Journal** tip (`data/journal.js`).
- **No gore** (dust only), guns hit monsters only, nothing strobes. **VR**: everything uses the same monster list, `rayHit` and knockback; the Death Globe's dimming is a screen overlay (not shown in VR) but its slowing and snow work there.

### 📈 Monster levels (kid: "the more times you kill it the monster will level up and do more damage")
- Each monster TYPE has a level from how many of that type you have beaten in all your worlds (the 📓 Monster Journal count, localStorage `one-block-journal`): Lv 2 at 10, Lv 3 at 25, Lv 4 at 50, Lv 5 at 100, Lv 6 at 200 (`MONSTER_LEVEL_KILLS`).
- Every level above 1: +12% damage and +8% health (`MONSTER_LEVEL_DMG`, `MONSTER_LEVEL_HP`). Easy worlds stop at Lv 3, Hard at Lv 6 (`MONSTER_LEVEL_CAP`). So a Lv 6 monster on Hard hits +60% and has +40% health.
- New ones spawn at the current level (`monsters.levelOf` in `main.js`; `spawn(..., { level })` overrides). A small "Lv 3" tag floats over its head (white → yellow → orange → red; hidden while it is a scripted sighting, buried or disguised). Guardians show it on the boss bar. A toast tells you when a type levels up. The Journal card shows "Lv N" and the detail page shows the bonus and the kills needed for the next level.

🧪 Tests (headless): Hound follows a curving trail behind a wall (84 sniffing frames) and reaches you; Krampus 3–4 stomps, coal thrown and hit, 1 sack pull in 25 s; Globe slows you to 0.55 and dims; Expander bursts once (9 blocks broken), shot early → harmless pop. `check-obtainable` OK.

Pictures: `docs/pics/ob28-monster-grid-day.png`, `ob28-monster-grid-night.png` (close-ups), `ob28-monster-group-day.png`, `ob28-monster-group-night.png`, `ob28-monster-actions.png` (sniffing, sack swing, blizzard, fully inflated), `ob28-monster-levels.png` (Lv tags).
Levels test: 60 Red Stilt kills → Lv 3 on Easy, Lv 4 on Hard (+24% health); the 10th Knocker kill shows the level-up toast.

## v27 B (2026-12-26): 🔫 5 new guns, 🧢 6 new classes, 📓 Monster Journal (kid, Issue #41)

### 🔫 "THE GUNS ASWELL" (from the kid's Roblox screenshots — our own names + models)
All in `GUNS` (`data/balance.js`), crafted at the 🔫 Gun Smith Table (`GUNSMITH` in `data/items.js`), models in
`gunModels.js` (same kit as the other guns: ADS, recoil, mag drop, fire modes), icons drawn from the 3D models,
admin item grid automatic. Bullets still only hit MONSTERS (animals / villagers never), monsters crumble to dust.

| Gun | Like in the screenshot | Ammo | Notes |
|---|---|---|---|
| Vanguard AR-9 Holo (`holoRifle`) | assault rifle + holo sight + flip-up irons | 5.56 | built-in holo (red ring + dot) co-witnessed with raised iron sights; auto / burst / semi |
| Kitefox K5 SMG (`compactSmg`) | compact SMG (slim receiver, forward-curved mag) | 9mm | cocking tube over the barrel, ring front sight, aperture drum rear sight, sliding stock; takes optics |
| Halcyon B-30 Bullpup (`modernBullpup`) | modern bullpup | 5.56 | mag behind the grip, full-length rail + folding irons, side M-LOK |
| Longreach TR-12 Marksman (`tacticalRifle`) | long tactical rifle | .308 | 40 dmg semi, fluted heavy barrel, bipod, cheek riser; rail for any scope; a bit slower to walk with |
| Hailstorm Rotary Cannon (`minigun`) | MINIGUN | 7.62 belt | 6 barrels really spin (`barrels` part). **Hold fire 1.1 s to spin up** (whine sound), only fires when spun; 1500 rpm × 5 dmg, 300-round box, 6.5 s reload; you walk at ×0.72 holding it and ×0.6 while it spins. Costs 14 Gunsteel + 10 Gunmetal + 4 Voidshard + 3 Emberite + 12 Blast Powder (late game) and eats 25 rounds a second, so it doesn't make the game easy. Not in loot. |

The Holo / SMG / Bullpup / Marksman can also turn up in Loot Crates in later stages (`GUN_WEIGHTS`).
`guns.js`: `G.spinUp` (gunner.spin 0..1, `spinUp` / `spinDown` sounds, a casing every 3rd shot), `G.spinMoveMul`;
`gunModels.js`: optional `support: [u, v]` (where the left hand holds a gun). VR: same gun system, the VR held
minigun spins too (`game.vrBarrels`). `node one-block/tools/check-obtainable.mjs` = every item can be got.

### 🧢 6 new classes (kid's designs + prices) — `CLASSES` in `data/balance.js`, powers in `classPowers.js`
| Class | 💎 | Jacket | What it does |
|---|---|---|---|
| 🧨 Demolitions | 90 | brick red | every bullet hit splashes 35% to monsters within 2.6 m; Hidden Mines +50%; mining a block has a 35% chance to also break 1–2 touching blocks of the same kind; blasts (Treeper explosions) can't hurt you |
| 🔦 Watchman | 70 | navy | **[T]** toggles a narrow, long beam (48 m spot light instead of the normal head lamp). Monsters caught in it are slowed to 30% for 1.6 s, then ignore it for 5 s (bosses aren't slowed). Light-haters (Hollow Dweller, The Unlit, The Shroud…) react exactly like to a weapon flashlight (`game.flashlightOn`) |
| 🧲 Scavenger | 90 | olive | drops fly to you from 2.2× further (`drops.magnetMul`); 30% of kills drop ammo for the gun you hold (or a salvaged block / iron) |
| 👻 Phantom | 120 | pale blue | **[T]** dash forward + 2.2 s phase (monsters forget you: `ignorePlayer`), 14 s cooldown; 80% max health (Tank has 150%) |
| 🔧 Artificer | 110 | teal | every life starts with a Sentry Turret + 32 9mm + 6 Barbed Fence; reload ×0.8; your Sentry / Tesla / Infinite Turret fire 25% faster (`defences.rateMul`) |
| 🦇 Bloodhound | 100 | dark crimson | orange markers over monsters within 28 m, seen through walls + darkness (red "!" when under half health); +30% damage to wounded monsters (`monsters.dmgMul`) |

Controls: **T = Class ability** (remap in ⚙️ Settings → Controls, `KEY.ability`), a small pill above the hotbar shows
ready / cooldown. **VR: click the right stick** (it was free; A/B hotbar, X/Y menu/bag, triggers + grips, left stick
click sprint stay the same). Watchman stun: `m.stunT` / `m.stunMul` in `monsters.js`.

### 📓 Monster Journal (`journal.js`, tips in `data/journal.js`)
A lectern with a glowing book on the Hub plaza (`JOURNAL_SPOT` −5, 1, 2 — walk up + E) or the 📓 Journal button in
the Hub menu. Every monster has a picture rendered from its real 3D model (2 per frame, cached; unseen = dark
silhouette + "???"), name, what it does (`MONSTERS[id].info`), a 💡 tip, 📍 where / when, 👁 times seen and 💀 times
defeated. Tabs: All / Horror / Mobs / Bosses / Cinderdeep. Counts are for all worlds together in localStorage
`one-block-journal`. "Seen" = the first time each monster is on your screen with nothing in the way (a toast tells you
when a new one is added). VR: its own layout in `vrPanels.js` (`layoutJournal`: tabs, 10 cards a page with ◀ ▶,
the chosen monster's page). Tests: `game.dev.journal`, `game.dev.powers`, `game.dev.gunner.spin`.
## v27 A (2026-12-26): 🪄 Villager Tool, name tags, smarter helpers, panels keep their scroll
Kid (Issue #41): "HARD TO TELL WHICH VILLAGER IS WHICH … ADD AN ITEM … INVENTORY AND FOLLOW AND HOLD AND YOU CAN NAME THEM", "DONT MAKE IT AUTO GO UP", "WHEN THE VILLAGERS GOT HURT AND RECOVER THE VILLAGERS ARENT THERE", "SET ALL VILLAGERS TO TELEPORT YOU", "VILLAGERS IN SPAWN EGGS THEY SHOULD SPAWN WHERE THEY LEFT", "MAKE THE VILLAGERS IQ BIGGER AND BETTER".

- **🪄 Villager Tool** (`villagerTool`, a little clipboard with a green whistle): craft `PE / S_` (Drift Planks, Emerald, Stick) in the 2×2 bag grid. Your first hired helper gives you one free (`run.gotVTool`). Also in the admin / Creative item grid (Tools tab).
  - Hold it, point at a hired helper and click (left or right) → menu: 🎒 Inventory (the old villager bag), 👣 Follow me, ✋ Hold, ⚒️ Work here (workers), ✏️ Name, 📍 Come here, 📍 Call all to me.
  - **✋ Hold** → the next click on a block = it walks there (block path) and stands exactly on the centre of THAT block (`h.hold = [x, y, z]`, saved). Right-click cancels.
  - **✏️ Name**: type up to 20 letters (Enter = save), or tap one of 6 ready names / 🎲 Random name (that is how VR names them, no keyboard needed).
  - Pointing at a village villager says "hire it first". X (orders) and E (bag) still work as before.
- **Name tags**: every hired helper has a floating tag "Name · ⛏️ Miner" (canvas sprite, shrinks long names to fit), hidden beyond 16 m. Default names come from `HELPER_NAMES` (helpers.js), never two the same. Names, holds and orders are saved and come back after rejoin.
- **🐞 Helpers vanished after being knocked out** — cause: they came back at `(0.5, top, 1.5)`, which is *next to* the One Block. On a new island that's the void, so they fell, got reset to the same spot and fell forever. In the Wild World `topOfOneBlock()` at 0,0 found a cave far underground. Also a Wild World helper whose ground wasn't loaded yet (far away / just rejoined) fell through it. Fix: `helperRespawnSpot` (main.js) = your bed → nearest bed (One Block worlds) → a free block next to you → top of the One Block; helpers wait while their ground isn't loaded; falling out of the world uses the same spot. Name, job, bag and orders stay.
- **📍 Teleports**: Come here / Call all to me put helpers on free blocks around you (never inside walls, lava or water). When you die and respawn, helpers that follow you come along.
- **🥚 Egg animals + villagers are kept** (`a.kept`): before, the Wild World removed every non-village animal more than 80 m away, so a villager from a Spawn Egg was gone after you walked off or rejoined. Now egg-hatched and bred animals are saved and stay where you left them.
- **🧠 Smarter helpers** (helpers.js `findPath` / `move`): block-grid path (step up 1, drop down 2, no gap jumps, never into lava / water / the void), unstick (jump + new path; a stuck follower pops next to you), followers run faster when behind and teleport to you when more than 24 blocks back, guards pick the nearest monster but a monster right next to YOU first, don't chase far from their post, and gunners step back when a monster gets within 4 m. Miners no longer walk off to 0,0 in the Wild World; farmers only tend animals within 14 blocks of home.
- **📜 Panels keep their scroll** (ui.js `keepScroll`): every scrollable box in a panel is remembered by its place in the panel; after any redraw (close + open again, or a list rebuilt) it scrolls back (also after icons load). Scrolling yourself is never undone; a really new panel starts at the top. Works for every panel (bag, recipe book, chests, villager bag, admin, world list, settings …).
- Tests (headless): Villager Tool menu / Hold snap / Name / rejoin, knocked-out helper with + without a bed in both world types + rejoin, follower path over a wall stair, a lava strip and a hole, Call all, respawn, egg villager + cow kept after walking 300 m and rejoin, scroll positions, `test_persistence.py`. Pictures: `docs/pics/ob27-villager-tags.png`, `ob27-villager-menu.png`, `ob27-villager-name.png`, `ob27-villager-vr-menu.png`, `ob27-villager-vr-name.png`.


## v26 (2026-12-26): 😱 7 more horror monsters
The kid showed screenshots of famous creepypasta monsters. We did **not** copy them: these are our own names, shapes, textures and sounds (no speaker or siren heads, no cartoon cat or dog faces, no horse). They use the v15 art kit (32 px canvas textures, glowing eyes with a halo, faint night glow, static parts baked per material, heads that track you). Models: `one-block/src/horrorModels2.js`. Stats: `data/monsters.js`. Behaviour: `monsters.js` ("v26 monsters"). Numbers: `RAM` and `GRAB_TIME` in `data/balance.js`.

| Monster | Looks | What it does | From |
|---|---|---|---|
| 🔔 The Bellmast | A hunched rusty-iron giant (7.6 m): stilt legs, an open lattice ribcage, long pole arms with hook claws, a ragged mantle, and a crown of old bronze bells. Its two eyes glow deep inside the big front bell. | Its bells CLANG from far away (its warning sound, about every 6–10 s while it is more than 22 m away). It sees you from up to 70 m with a clear line, then strides straight at you; until then it wanders your way at half speed. Big shove. | night 6, Deepdark |
| 🖤 Smudgegrin | A melting black ink puppet: a lopsided dripping head, ink pouring over its eyes, a huge stitched white grin, canvas work gloves, wooden puppet pegs at the joints, cut strings, a puddle, falling ink drops. | At 2.8–8 m with a clear line, its arms STRETCH out (0.85 s wind-up, you can see it coming) and grab you. A grab does a little damage and pulls you about 2 m toward it (`hurt(..., { pull: true })`). Crouch or a raised shield helps. | night 4, Gold & Iron |
| 🕷️ Stiltskull | A 1.5 m carved pale-wood head with red eyes in the holes and a hinged wooden jaw, on 6 long dark blue-grey wooden legs with iron brackets. Walks with a tripod gait. | 1.55× faster out in the open (nothing above it), 0.7× under trees and roofs. Its front legs stab and the jaw opens when it attacks. | night 4, Frostbite |
| 🟢 The Grinning Reed | Skinny, olive and stringy like a dry reed (3.1 m), reeds growing out of its head and shoulders, small sunken eyes, two rows of huge square teeth wider than its face. | While it is on your screen, it stands still. When you look away, it creeps closer. Once it is within 8 m unseen, it SPRINTS for 3.5 s, and looking at it then does not stop it. (Different from the Sweeping Angel, which only moves unseen at full speed.) | night 3, Gold & Iron |
| 🦂 Manyhand | A low black chitin crawler with spines, 8 legs that each end in a pale bony hand, a round mouth ringed with teeth, and 6 little eyes. | Climbs walls (the same climbing as other climbers) and lunges. Its fingers drum the ground as it walks. | night 3, Coal & Copper |
| 😈 Red Stilt | A skinny brick-red horned figure with arms down past its knees and yellow eyes. | It walks upright, but when it chases you (within 24 m) it drops onto all fours and runs 1.75× faster. | night 5, Dunes |
| 🐐 The Stilt Ram | A dirty pale ram on legs far too long, with big curled ridged horns and glowing amber eyes. | It keeps 12–26 m away and stares at you. If you stare back for 2.2 s, come within 6 m, or ignore it for 14 s, it stamps (1 s wind-up, head down) and CHARGES in a straight line at 12 m/s. A hit is a big SHOVE (knock 2.6). Crouching keeps you on your feet. It never charges off the island edge. It does not do normal melee. | night 5, Dunes |

- Each one has its own **synthesized voice** (idle, chase, attack) and **warning sound** (bell tolls, dripping and a rubbery stretch, wooden legs clacking faster and faster, grass rustling and teeth grinding, fingers tapping, knuckles cracking and a rasp, hoof stamps and a warped bleat). There is no third-party audio. They also have **encounter** hints and signs: the Bellmast has its own far-away `bell` sign, and the Red Stilt uses footsteps.
- **Custom sound slots, spawn eggs** (admin "🥚 Spawn Eggs") and the admin monster list pick them up automatically from `MONSTERS`.
- **Spawning:**
  - One Block: through encounters, Blood Moon and the normal pools, from the nights and stages in the table.
  - Wild World: only through encounters, so the existing caps and threat budget apply.
  - Bellmast, Stilt Ram and Grinning Reed are never night-platform guardians. Bellmast and Stilt Ram never come HUGE.
- **No gore:** they crumble to dust like all the others. Guns only hit monsters. There is no strobe; the bells and eyes glow steadily.
- **VR:** nothing is PC-only. Swings and shots use the same monster list and `rayHit`. The grab and the charge use the normal knockback.

🧪 Tests (headless, `npx vite preview` + playwright):
- `testAI`: none fall off; all 6 melee monsters reach you; the Ram keeps its distance by design.
- Grab: pulled 1.8 m.
- Ram: staring makes it charge and shoves you about 8 m; turning away keeps it 20 m off.
- Grinning Reed: does not move while watched, and sprints when close and unseen.
- Bellmast: spots you at 40 m.
- Red Stilt: on all fours at 6.3 m/s.
- Stiltskull: 6.8 m/s in the open.
- All 7: crumble on kill, spawn eggs exist, `check-obtainable` OK.

Pictures:
- `docs/pics/ob26-monster-grid-day.png` and `ob26-monster-grid-night.png`: close-ups.
- `docs/pics/ob26-monster-group-day.png` and `ob26-monster-group-night.png`: group shots.
- `docs/pics/ob26-monster-actions.png`: grab, charge wind-up, all fours, sprint and attacks.

## v25 (2026-12-26): 🥽 VR round 2 (kid's 2nd Quest test)
The kid's words: "THE CRAFTING RECIPE IS GONE THE MONSTERS ARENT HERE AND THE PLAYERS TOO TALL TO AND IT CAN XRAY, LOOKING DOWN FEELS LIKE GOING TO THE TOILET EVERYTHING LOOKS GLITCHY AND INCREASE FOV … THE HOTBAR IS SOO FOGGY … VERY HARD TO CRAFT … HARD TOO POINT … HARD TO MOVE, YOU SWING YOUR CONTROLLER TO FIGHT …", plus "go up a block when you walk straight, go down a block without pressing jump". PC play is unchanged.

**📖 Recipe Book in VR**
- A second panel sits beside the bag and the workbench, angled towards you (`layoutBook` / `drawBook` in `vrPanels.js`).
- It has the 7 category tabs and the recipe icons, greyed when you can't make them. Pointing at a recipe shows its name and what it needs.
- Trigger lays the recipe out in the crafting grid. Left grip + trigger crafts all.
- It presses the real PC book's buttons, so the rules are the same as on PC.

**👹 Monsters**
- In the emulator, VR gets the same monsters as PC:
  - One Block, night 4: Knocker, Pale Crawler, Parroted, Fogwalker.
  - Wild World: Bonebows, Thicket Spiders. These also show up on screen in VR (`docs/pics/ob25-vr-monsters-night.png`).
  - The same happens when you start from the VR Hub through the world-select panel.
- No spawn check uses the camera, where you look, or the mouse lock. "Reduce jump scares" only changes the jump-scare picture.
- What was different in VR was the forced view distance of 3 rings and the normal fog:
  - Wild World mobs spawn 24–64 blocks away, and only on loaded ground. With 3 rings there were fewer spots, and the mobs that did come stood out in the fog.
  - Nights 1–2 have no monsters on purpose, on PC too.
- Now VR has its own **View distance (VR)** slider: 3–8 rings, 5 by default. The fog is pushed out with it (×1.4 at 5 rings, ×1.9 at 8).

**📏 Too tall / looking down "like going to the toilet"**
- **Cause:**
  - v24 placed the eyes from the headset itself. When you look down, a real headset swings about 10–15 cm down and about 10 cm forward around your neck.
  - Room-scale moved the body forward with it, and the real height change was added to the eye height. So looking down felt like squatting forward.
  - Looking straight down could also spin the yaw (an Euler angle flip).
- **Fix: a neck model** (`EYE_OFF`, `neckNow` in `vr.js`):
  - The neck pivot, 10 cm below and 9 cm behind the eyes, is what goes to game height (eye height 1.62 − 0.1) and what room-scale follows.
  - Pitching your head turns the eyes around the neck like a real head. The body never moves and you never squat.
  - The eyes are exactly at game height, 1.62 (1.32 when crouching). Standing tall, ducking or sitting never changes it. "Use my real height" still uses your real neck height.
  - The yaw comes from your forward direction plus the top of your head, so looking down never spins it.

**🚫 No x-ray**
- Every frame the game measures the distance from your eyes to the nearest solid block (3×3×3 around you).
- Under 0.16 m the view starts fading to black. At 0.04 m it's fully black. Leaning into walls or ceilings never shows the inside.
- The camera near plane is 0.05.

**✨ "Everything looks glitchy"**
- Framebuffer scale 1.0 (was 0.85).
- In VR only, the block atlas gets mipmaps made tile by tile (no colour bleeding between tiles) + anisotropy, using `NearestMipmapLinear` so the pixel look stays. Far blocks don't shimmer. PC keeps the plain atlas.
- A thick, fog-free white VR block outline replaces the thin black line, which flickers in a headset.
- Hands and items ride the controller pose, which three.js updates before each XR frame.

**🌫️ Hotbar "so foggy" / wrist**
- The wrist is 26 cm wide (was 17), on an opaque background, and drawn on top. The hand and the fog can't hide it any more. It sits on the back of your left forearm.
- Panels, toasts, the ray and the cursor all ignore fog, lights and tone mapping.

**🛠️ Easier crafting**
- Slots are 76 px (were 66).
- The ray snaps to the nearest slot / recipe / tab within half a slot.
- A tiny haptic tick each time the ray moves to a new slot.
- The held stack still floats at the ray, and the right grip on a slot is "put one / half".

**🎯 Pointing**
- A thick ray that ends where it hits, plus a bright white dot on the block or monster.
- The outline is always visible.
- No extra downward tilt: the WebXR target ray is already the Quest's own pointing pose, the same one the Quest's system pointer uses.

**🏃 Moving**
- Speed is the same as PC.
- The left stick has a soft curve after the 0.15 dead zone.
- A jump buffer: a quick flick still jumps if you land within 0.25 s.
- Settings → "Walk where the left controller points" (off = walk where you look).
- **Auto step (VR)** (`player.autoStep`, Settings "Auto step up (VR)", on by default):
  - Walking into a 1-block step climbs it, if there are 2 blocks of headroom.
  - Walking off a 1-block drop steps down with no fall.
  - Your eyes ease over about 0.15 s (`lift` in `vr.js`).
  - It never climbs 2 blocks, and never works while crouching (so crouch still stops you at edges). Bigger drops work as before.
  - PC keeps its 0.55 step.

**👊 Swing to fight** (`vrSwingMelee` in `main.js`)
- A hand moving faster than 2.2 m/s through a monster hits it: zombies (Rotwalkers), skeletons (Bonebows), Treepers, spiders and every other monster.
- Right hand: anything but a gun. Left hand: a fist, or a tool / sword in the off-hand.
- Damage = the held tool's melee damage (sword bonus too) × swing speed, from 0.8× to 1.5×. Cooldown 0.4 s per hand.
- Normal knockback, a buzz in that hand, and the usual dust when it dies.
- Farm animals follow the melee rule (hen, sheep, cow, pig). Villagers, axolotls and every other animal are never hurt. Guns never melee by swinging. The trigger attack still works.

**Settings (VR box):** smooth turn, vignette, real height, scope by touch, Auto step up (VR), Walk where the left controller points, View distance (VR). VR-only values are put back when VR ends, including a settings save, so PC settings never get VR values.

**Tests:** IWER emulator scripts in the scratchpad: `v24/t25.py`, 22 checks, all pass, and `v24/t24.py`, 26 checks, all pass. They cover:
- eye height and looking down, x-ray
- step up / crouch / 2-high wall / 1-drop / 3-drop
- cursor + outline, atlas mipmaps, view distance
- recipe book click + craft all, snapping
- swing hits, slow moves, gun, Villager
- night monsters

Pictures: `docs/pics/ob25-vr-*.png`.

## v24 (2026-12-25): 🥽 VR fixes (kid's Quest test)
The kid played VR on a real Meta Quest 2 and found 8 things to fix. PC play is unchanged.
- **New controls** (kid: using two buttons for crouch and jump is "crazy"):
  - Left stick: walk. Left stick click: sprint on/off.
  - Right stick ← →: turn (30° snaps, or smooth in Settings). **↑ flick: jump. ↓ held: crouch.**
  - Right trigger: mine / hit / shoot. On a panel: click.
  - Right grip: place / use / eat. On a panel slot: half a stack.
  - Left trigger: E (talk, open, use).
  - Left grip: off-hand use (block with a shield, or two hands on the gun to hold it steadier). On a panel: left grip + trigger = shift-click.
  - **A: next hotbar slot. B: previous hotbar slot.**
  - Y: bag. X: menu / pause.
  - **Holding a gun: rest your thumb on top of the right stick to scope** (no press needed). Lift your thumb to un-scope. Turning still works while scoped. A red dot shows where the gun points and the ray turns red. Settings → "Scope by touching the right stick" (on by default).
  - The VR pause card (X) lists all the controls. The wrist says "A/B slot · Y bag · X menu".
- **🖐️ Hands:** the controllers are now blocky hands with forearms, in skin colour with sleeves in your class colour (`buildHand` in `vr.js`). The held item or gun sits in the right hand and the off-hand torch or shield in the left. Hands and items ride on the controller's pointing ray, so a gun's barrel lines up with where it shoots.
- **"Mysterious circle" when you move:** that was the comfort vignette ring. It's now **off by default**. If you turn it on in Settings, it's a soft fade at the edges, not a ring.
- **Bug: moving the right stick up/down mined blocks.**
  - **Cause:** the trigger used the browser's `pressed` flag. A finger resting lightly on the trigger already counts as pressed, and pushing the stick makes you squeeze the controller a bit. The emulator showed it: trigger at 0.2 + stick flicks broke 8 blocks with the old code.
  - **Fix:** triggers and grips now read their analogue value. A press needs ≥ 0.6 and a release is < 0.3. The stick no longer does hotbar (that moved to A / B).
  - **Test:** stick moves alone, or with a resting finger, never change a block. A firm pull still mines.
- **Bug: headset below the ground broke the game.**
  - **Causes:**
    - Nothing stopped the eyes from going down to the floor (headset put on the floor → eyes 7 cm above your feet, or below the ground if the floor tracking is a bit off).
    - The height was measured from any value over 0.2 m.
    - The height was never measured again when the headset came back.
  - **Fixes:**
    - Your eyes always stay between feet + 0.3 m and feet + 2.6 m.
    - A measurement under 0.5 m is never used. The height is measured again on the Meta-button recentre, after a system screen (session not `visible`) and when the head height jumps more than 0.4 m. For 1.5 s after measuring, the highest head height wins (you're lifting the headset onto your head). A head that stays 0.3 m higher than measured for 1 s means you stood up.
    - Real steps in your room only move the body sideways (never up or down). They're capped at a real walking speed (3 m/s), ignored for jumps over 0.5 m, paused while the headset is low (off your head) or a system screen is up, and they never walk you into a block or off a drop of more than 1 block (no more falling off the One Block by leaning).
    - If your head is inside a block, the view fades to black instead of showing the inside. You take no damage and the body isn't moved.
- **Bug: notifications made the character uncontrollable and it kept doing what you just did.**
  - **Cause:** when the Quest shows a system notification or the Guardian boundary, the WebXR session becomes `visible-blurred`. The controllers stop updating and keep their last values, so the game kept walking or mining. The emulator reproduces the stale values coming back after the notification. Also, nothing let go of inputs when a panel opened or closed.
  - **Fix:** `vr.release(hard)` lets go of every VR input (walk, sprint, jump, crouch, triggers, grips, scope, shield). "Hard" also waits until each held control is let go before it counts again. It runs when:
    - the session visibility changes
    - a controller connects or disconnects
    - the reference space resets
    - a panel opens or closes
    - the ray goes on or off a panel / the wrist (`vr.uiBusy`)
    - VR ends
  - Toasts, banners, subtitles, item names and hint changes do a soft release: every control is read fresh on the next frame. Toasts never take focus and are never pointer targets.
- **Panels** are bigger and further away: 1.6 m wide at 1.5 m, about 25 % bigger in view than before.
- **Small fix (also on PC):** switching from a gun to an empty slot in the same frame could throw an error in the scope check. It's now guarded.
- **Tests:** an IWER emulator script (scratchpad `v24/t24.py`) checks 26 things: no block changes from the stick, release on blur / panel / toast, headset on the floor, off and on, leaning off the island, head in a block, scope by touch + turning, A/B, jump / crouch, shield, hands. Pictures: `docs/pics/ob24-vr-*.png`.

## v23 (2026-12-25): 🥽 VR mode for Meta Quest 2 (parent OK 2026-12-25)
- WebXR `immersive-vr` in the same page (`one-block/src/vr.js`). Start it with the **🥽 Enter VR** button (bottom-left, only shown when the browser can do VR) or ⚙️ Settings → Enter VR. PC play is unchanged.
- It uses the same patterns as `vr-test/` (tested on the parent's Quest 2): a rig group holds the camera and controllers, the sticks are `axes[2]/[3]`, snap turn pivots around the head, and the controllers come from `XRControllerModelFactory`. Real steps in your room move you too, with collisions.
- **Controls** (old — v24 changed them, see above):
  - Left stick: walk. Left stick click: sprint on/off.
  - Right stick left/right: turn 30° (Settings has Smooth turn). Right stick up/down: change hotbar slot.
  - A: jump. B (hold) or right stick click (toggle): crouch.
  - Right trigger: mine / hit / shoot. The ray and block outline follow the right controller.
  - Right grip: place / use / eat.
  - Left trigger: E (talk, open, use).
  - Left grip near the gun: two-hand aim (steadier).
  - Y: bag/panel, X: pause menu (both come with phase 2).
- **Guns** are held in your right hand, and bullets leave from the controller (`gunner.aim = vr.aimObj`). Guns still only hurt monsters.
- **Haptics:** the right hand buzzes when you shoot, and both hands buzz when you take damage.
- **Comfort:**
  - "Reduce jump scares" is forced on and monster sounds are ×0.7.
  - The view is never turned for you.
  - An optional dark vignette shows while you move (Settings → Vignette).
- **Quest 2 speed:** view distance is at most 3 rings, foveation is 1, and the framebuffer scale is 0.85.
- **Phase 1:** flat panels close in VR. **Phase 2** (`vrPanels.js`) adds in-world panels.

## v23 phase 2 (2026-12-25): 🥽 VR panels
In a headset the HTML HUD and panels can't be seen, so `one-block/src/vrPanels.js` draws them as 3D canvas panels. PC play is unchanged.
- **How it works:** it copies no game rules. `ui.openPanel` still builds the real HTML panel (hidden in the headset), and every 3D slot is linked to the real `.slot` element. A trigger press calls that slot's own `_click(right, shift)`, so stacking, splitting, crafting, armour, chests and "Take all" run exactly the same code as the mouse. Buttons call the real button's `click()`. Settings rows set the real `<input>` and fire its `input` / `change` event. `ui.getCursor()` (new) gives the stack "in your hand", which floats at the ray.
- **One mesh per panel:** each panel is one plane with its own canvas texture. It only redraws when something changes (a signature of the slots, values and hover, checked 20× a second). The wrist redraws at most 10× a second, and only on a change.
- **⌚ Wrist HUD** on the left controller: hearts, food, 📅 Day N (or 🏠 Hub), 🔫 ammo loaded / total + fire mode, the hotbar with the selected slot (point at it and pull the trigger to pick a slot), the held item's name in its rarity colour, and status effects with seconds left.
- **Floating panel** 1.2 m in front of your head. It stays put, and snap turns carry it (it lives in the VR rig).
  - Bag: armour, off-hand, "YOU" protection %, 2×2 crafting and the inventory.
  - Workbench 3×3, chests / crates (Take all, Put in all), the Kiln (progress bar + 🔥), and every other bench or panel (Gun Smith, Ammo, Defence, Keypad, Villager, trade, classes, death screen…) get a general layout of slots + buttons.
  - Every panel has a ✕ button. The bottom line shows the item under the ray, in its rarity colour.
  - ⏸ Pause card: ▶ Resume · ⚙️ Settings · 🥽 Exit VR · 🏠 Leave to Hub. Settings shows sliders, ◀ ▶ choices and tick boxes (the 🥽 VR ones too: smooth turn, vignette, use my real height), plus 🥽 Exit VR / ✔ Done. Mouse-only and phone-only settings and key bindings are left out.
- **Toasts, item-name pop-ups, subtitles and the interaction hint** ("Left trigger: Open Chest") are small bars low in your view. They gently follow your head and fade out. `ui.toast` / `subtitle` / `banner` / `showItemName` / `hint` are mirrored only while in VR.
- **The trigger never mines or shoots** while a panel is open, or when a press started on a panel or the wrist hotbar (`vr.uiBusy`). The press belongs to the panel until you let go. The pointer line shortens to the panel.
- The Hub now runs the VR rig too, so the Play / Classes panels work in VR. Closing a panel in VR doesn't ask for pointer lock. Panel frames aren't skipped in VR, because the headset needs every frame.
- **Full VR controls** (old — v24 changed them, see above):
  - Left stick: walk. Left stick click: sprint on/off.
  - Right stick ← →: turn (30° snaps, or smooth in Settings). Right stick ↑ ↓: hotbar.
  - A: jump. B (hold) or right stick click (toggle): crouch.
  - Right trigger: mine / hit / shoot. **On a panel: click** (pick up / put a stack, take the craft result, press a button, tick a box, drag a slider).
  - Right grip: place / use / eat. **On a panel slot: right-click** (half a stack / put one).
  - Left grip + right trigger on a panel: **shift-click** (quick move). Left grip near the gun: two-hand aim.
  - Left trigger: E (talk, open, use). It also closes the open panel.
  - **Y:** open the bag, or close the open panel.
  - **X:** pause card (or close the open panel). In the Hub it opens Settings.
  - Point at the wrist hotbar + trigger: choose a slot.
- **Test on PC:** `game.dev.vrPanels('bag' | 'craft' | 'chest' | 'kiln' | 'settings' | 'pause' | 'toast' | 'close' | 'off')` shows the panels in front of the normal camera (wrist bottom-left). The mouse is the controller ray: left = trigger, shift+left = shift-click, right = grip. Pictures: `docs/pics/ob23-vrpanels-*.png`.

## v22 (2026-12-25): 🍗 farm animals can be hunted with melee (parent OK 2026-12-25)
- **The kid's request:** "you can also kill chickens lambs".
- **Who can be hurt:** only the 4 farm animals, Pebble Hen, Fluffback (sheep), Mossy Moo (cow) and Truffle Pig, and only by the player's melee (fist, tools, swords). Their hp is in `FARM` in `animals.js`.
  - **Never by:** guns (bullets still pass through every animal), defences (lasers, turrets, mines, Tesla, barbed wire), helpers or guards. All of these only ever target the monster list.
  - **Never hurtable:** Villagers, axolotls, Arctic animals and bats.
- **When hit:** no blood. The animal wobbles, hops away, makes its own sound and runs for 5 s. At 0 hp it puffs into soft white dust with a "pop".
- **Drops:**

  | Animal | Drops | Cooks in the Kiln into |
  |---|---|---|
  | Pebble Hen | Raw Chicken + 0–2 Feathers | Roast Chicken (food 6) |
  | Fluffback | Raw Mutton | Cooked Mutton (food 7) |
  | Mossy Moo | Raw Beef | Steak (food 8) |
  | Truffle Pig | Raw Pork | Cooked Pork (food 8) |

  - Raw meat is only food 1–2.
  - Babies drop half.
- Breeding is unchanged, so you can farm them.
- **Headless test:**
  - The hen died in 4 fist hits, the sheep in 8 and the cow in 10 sword hits, and the pig in 3 axe hits; all of them dropped meat.
  - A Villager, an axolotl and a Frostpaw Bear were untouched by 8 sword swings each.
  - 10 rifle shots at a hen left it at full hp.
  - `check-obtainable.mjs` passes.

## v21 (2026-12-24): 🥚 spawn eggs, 😱 creepier sounds, 🛸 drones, 📷 camera tablet

### 🧪 v21 tests (headless)
- **Spawn eggs:** cow, axolotl, Rotwalker, Toon Hound and Crimson Colossus eggs all hatched where they were clicked.
- **Drones:**
  - A Gun Drone killed a Rotwalker (hp 20 → 0) and used 5 of its 40 battery shots.
  - A Medic Drone healed you from 6 → 8.5 in 4 s.
  - A Scout Drone put a marker over a monster.
  - E picked a drone back up into the bag.
- **Cameras:**
  - Cameras placed while looking −z, −x and +z all look the same way you did.
  - The viewer opens with M and shows 3 small views; steering, zoom and night vision work.
- **Voice-difference test** (`game.dev.audio.voiceReport(kind)`; pairs whose brightness and length are both nearly the same):

  | | idle | chase | warn | attack |
  |---|---|---|---|---|
  | Normal | 8 | 16 | 15 | 18 |
  | Extra creepy | 8 | 32 | 49 | 61 |

  The test only looks at brightness and length, and the extra layers are partly alike (drone, whisper, sting), so they push more pairs together. Each monster's layer still has its own pitch and length.
- **Pictures:** `ob21-drones`, `ob21-camviewer`, `ob21-camviewer-nv`, `ob21-camera`.

### 🥚 Spawn eggs
- There's one for every animal (including Villagers and axolotls) and every monster (including horror monsters and bosses). Each has its own two colours.
- Right-click a block to hatch it there. Monsters from eggs act normally.
- They're in the admin item grid and Creative, under the new "🥚 Spawn Eggs" tab. Cow, pig, sheep, hen and axolotl eggs are rare Loot Crate drops.

### 😱 Extra creepy sounds (`creepy()` in `audio.js`)
- An extra layer plays on top of every monster's own voice. Each monster gets its own pitch and timing from its name, so they all still sound different.
  - **warn:** a sub-bass drone, a reversed whisper, and for many monsters whispers that circle your head (3D sound).
  - **idle:** sometimes a gurgly growl, and sometimes breathing right next to your ear.
  - **chase:** layered distorted screams with pitch bends, bone-crack clicks and a growl.
  - **attack:** sudden silence (music and sound effects duck for ~0.4 s), then a dissonant sting and a scream.
  - **reveal:** a drone, then silence, then the sting and a long scream with cracks.
  - **Toon Hound:** a children's music box that winds down and goes off-key.
  - **Static Tower:** broken-radio voices.
- Everything still goes through the monster volume and the limiter, and nothing flashes.
- ⚙️ Settings → "😱 Scary sound level": Extra creepy (default) or Normal.

### 🛸 Drones (`drones.js`)
- Craft them, right-click to send one out (up to 3), and press E next to one to pick it back up.
- They circle above your shoulder and only ever help against monsters:
  - 🔫 **Gun Drone:** shoots the nearest monster it can see. It has a 40-shot battery that recharges when nothing is around.
  - ➕ **Medic Drone:** heals 0.5 ❤ every 2 s while you're hurt.
  - 🔭 **Scout Drone:** red markers over every monster within 32 blocks, which you can see through walls.
- Drones are saved with the world.

### 📷 Cameras
- **Camera viewer:** opens with M (Settings key `cameras`), the new **Camera Tablet** (crafted, right-click), or the old Camera Monitor block. It shows a big feed plus a grid of up to 12 cameras (the small views refresh one by one).
- **Controls:** WASD or arrows (or drag) to turn and tilt, the wheel or +/− to zoom (up to ×4), N for green night vision, 1–9 to pick a camera, and "🔄 Auto pan" to give control back.
- **Direction:** a placed camera looks the way you were facing. A camera you've steered stops its slow automatic pan.
- **New CCTV model:** a wall plate and arm, a long white housing with a sun shield, a dark lens behind glass, a red LED and a cable.

## v20 (2026-12-24): 🏘️ real villages, 🛤️ rails + ⚡ Sparkdust, ⛰️ tall mountains, kid's bug list

### 🐞 v20 A bug fixes (commit 15e21f7)
- **Floating drum mag:** the magazine's box was measured with stale matrices, so the drum floated in the sky. It now uses fresh matrices; on all 15 guns that take a mag, the drum sits within 0.1 of the gun's own magazine. The arms are a softer colour.
- **Aiming ("its very hard to aim"):**
  - Hip fire is 30% tighter.
  - The crosshair is now 4 ticks plus a dot, and it opens up with your real spread (moving, recoil bloom, hip vs aiming).
  - New ⚙️ Settings → "🎯 Aiming sensitivity" (default 0.8).
  - Less view-model sway while aiming.
- **Night mobs:** the cap is 6 (was 9) and new groups come every 7 s (was 4). Treepers are about 10% of spawns and only come out at night. Nothing spawns within 7 blocks of a light (torches, lamps, flares, lava, glowing blocks), via `litNear()`.
- **Gunsteel Golem:** it looked for the ground starting at y 90, which is inside the hill in deep worlds. It now looks down from above the village.
- **Tall grass and flowers:** you can now hit them (break by hand, sometimes seeds), and placing a block on one replaces it. Bullets still fly through plants.
- **Treepers** don't start their fuse through a wall (line-of-sight check).
- **Barbed Wire** can be mined (it's targetable now). The **Barbed Fence** is a real fence: a thin post, barbed wire strands on 3 rails that join neighbours, and a 1.5-high collision.

### 🏘️ Villages (`structures.js`)
- **Flattened ground:** every building sits on a flattened pad. Its floor is kept within 3 blocks of the well's level, with foundations dug in below, the air cleared above and a grass step all round. No more buried or floating houses.
  - Villages only appear on fairly flat land: the 13 building sites can't differ by more than 14 blocks.
  - Watchtowers, desert ruins and snow huts get a level footing too.
- **Layout:** a well in the middle (stone-brick rim, water, 4 log posts, a slab roof with a glowing stone) plus 13 sites:
  - **5 houses** (9×9, half of them 2 storeys). Furniture: a bed, chest, workbench, a table with 2 chairs, bookshelves, flower pots, a rug, a lamp and a torch. Upstairs: a second bed, stairs, a bookshelf and a light.
  - **Blacksmith:** stone-brick walls with an open front, a lava forge in a closed cobble basin with a brick chimney, an anvil, and a chest with `STRUCT_LOOT.smith` loot (ingots, armour, guns, ammo, attachments).
  - **Library:** bookshelves all round, 2 lecterns, windows, and a chest with `STRUCT_LOOT.library` loot.
  - **3 farms:** a water channel with wheat, carrots or potatoes on each side.
  - **3 pens:** fenced, with a gate door, holding 3 cows, 3 pigs or 3 sheep. Pen animals stay inside their pen.
  - **Dirt Path** blocks lead from the well to every door.
  - **Lamp posts** at two corners of every site and around the well, so nothing spawns inside the village.
- **Villager jobs** (`PROFESSIONS` in `data/items.js`). Each has its own coat, trim and hat colours and its own emerald trades:
  - 🔨 Blacksmith
  - 🌾 Farmer
  - 📚 Librarian
  - 🐄 Rancher (animal products only)
  - 🔫 Gunsmith
  - 🧱 Mason
- **Danger:** Rotwalkers that see a villager chase it and hit it. The villager runs, and the golem and guards fight back. A villager killed by a monster crumbles to dust. Player bullets and defences still never hurt villagers.
- **Sleeping:** villagers walk to their own bed at night, lie down, and wake at dawn. If one can't find the way within 25 s, it ends up in bed anyway.
- **Newcomers:** if a village has nobody left, 2–3 newcomers move in after 5 minutes.
- **Dirt Path:** right-click grass or loam with a **shovel** to make one (it's in the help box).

### ⛰️ Mountains, 💚 Emerald Ore, 🌱 grass
- In deep worlds, mountains are much taller (up to y 184), with stepped cliffs. Slopes turn stony above y 132, snow-capped above 150, and icy at the very top above 168.
- **Emerald Ore** (needs an Iron pickaxe, drops an emerald) is in stone above y 40. It's about 7× more common under mountains.
- **Grass:** it slowly spreads onto dirt next to it that has air above, and grass under a solid block turns back into dirt.

### 💾 v20 C fix (kid: "the lasers always shut down when i rejoin")
- **Cause:** Wild World and Cinderdeep chunks are loaded straight from the save, without `world.set`. So the defences never heard about their blocks: no laser beams and no turrets after rejoining, and the same after walking away and coming back.
- **Fix:** every column that loads is now scanned for defence blocks (`defences.scanColumn`), and the defences in it are dropped when it unloads (`world.onColumnUnload`). One Block islands rescan after loading.
- **Signals:** Sparkdust blocks are re-learnt the same way (`world.onColumn`).
- **Minecarts:** they now belong to one dimension (`carts` in `DIM_KEYS`). Defences and carts are cleared when you switch dimension.
- **Test:** `one-block/tools/test_persistence.py` places 2 laser pairs (one burning), a sentry, a tesla, a motion light, a radar, a camera, a keypad door with a code, a lever + Sparkdust + Spark Lamp, rails and a minecart. It saves, rejoins, and compares.
  - In One Block, Wild World and the Cinderdeep, everything matched after rejoining: 10 defences, 3 beams (the burning one too), lever on, wire powered, lamp on, 1 cart, keypad code 4242, the camera.

### 🧪 v20 tests (headless, seed 424242, village at −82, 285)
- **Village:**
  - All 5 house doors have ground under them and air above them.
  - 6 job villagers spawned, plus 3 cows, 3 pigs and 3 sheep in the pens. After 20 s every pen animal was still inside its pen (at most 2.2 blocks from the middle).
  - The Blacksmith trade panel shows 10 trades.
- **Dirt Path:** a shovel on grass makes a Dirt Path.
- **Rotwalker vs villager:** a Rotwalker that could see a villager chased it and hit it (hp 20 → 5 in 6 s). This was checked before a last fix for Rotwalkers giving up while standing next to their target, and it was not re-run after that fix.
- **Night:** in 60 s, no normal mob spawned within 28 blocks of the lit village's middle (they spawned 28–65 blocks away).
- **Sleeping:** all 6 villagers were in bed at night.
- **Signals:** a lever lit a Spark Lamp through Sparkdust, a Signal Torch powered a Boost Rail, and the minecart followed a straight, a curve and a slope (`check-rails.mjs`).
- **Pictures:** `ob20-village`, `-blacksmith`, `-library`, `-well`, `-pens`, `-paths`, `-night`, `-sleep`, `-rails`, `-drum-fixed`.

### 🛤️⚡ Rails, minecart and Sparkdust (`rails.js`, our own names)
- **Rails** join up by themselves: straight, curved, or sloped up to a rail one block higher.
- **Minecart:**
  - Right-click a rail to put one down.
  - E: get in or out. W: push. S: brake.
  - It follows the rails, rolls downhill and slows down when nothing pushes it.
- **Signals:**
  - **Sources:** Lever (E to flip), Spark Button (E: on for 1.5 s), Pressure Plate (on while something stands on it), Signal Torch (always on).
  - **Sparkdust** wire carries a signal up to 15 blocks.
  - **Powered things:** a Spark Lamp lights up; a Boost Rail speeds carts up to 9 m/s, and brakes them when it isn't powered.
- **Recipes:** rails, Boost Rail, Minecart, Sparkdust (copper + coal), Lever, Button, Plate, Signal Torch, Spark Lamp.
- Test: `node one-block/tools/check-rails.mjs`.

## v19 (2026-12-24): 🌍 100,000 × 100,000 world, ⛏️ very deep caves, 💧🌋 flowing water + lava, 🌿 Lush Caves + 🦎 axolotls

Kid: "i want it 100k x 100k blocks maps" and "caves very very deep with flowing lava and water with new cave biome lush caves with axolotls".

### 🌍 A 100,000 × 100,000 Wild World
- The old "🌫️ fog too thick" edge at ±480 is gone. The world goes from −50,000 to 50,000 (`WORLD_EDGE` in `one-block/src/wild.js`).
- At ±50,000 there is a tall glowing blue wall (it fades in when you're within 120 blocks) and a message: "🧱 The edge of the world!". You can't walk through it (`worldBorder()` in `main.js`).
- **No wobble far away.** Game logic uses normal JS numbers (64-bit), which are exact to a millionth of a block even at 50,000. Only the GPU uses 32-bit numbers, so:
  - every chunk mesh now stores its vertices relative to its own chunk corner, and the mesh sits at the corner. three.js multiplies camera × mesh in 64-bit, so the GPU only ever sees small numbers (`World.rebuild`).
  - particles (`fx.js`) use a floating render origin (`origin.js`: `RO`, which jumps in 1024-block steps when you're more than 1000 blocks away from it). Snow and ash (`weather.js`) are stored relative to the camera.
  - Tested at (45000, 45000) and (−49990, 0): the worst 32-bit rounding in any camera × chunk matrix was tiny (see the test numbers below).
- **Keys:** block keys (`enc`/`dec` in `world.js`) keep the old small form inside ±512, so old saves still read, and use a bigger form beyond that. Column keys changed from `cx*4096+cz` to `cx*8192+cz`; old saves are converted once on load (`migrateWildSave`, `run.wkeyV = 2`).
- **Saves stay small:** only the columns you changed are saved, the same as before.
- Structures can appear anywhere (not just inside ±470). The Cinderdeep is ±50,000 too.
- **Admin → 🧭 Teleport X,Z** (Wild World only): type `45000, 45000` and press Go. You land on safe ground. Console: `game.dev.tp(x, z)`; a new test world: `game.dev.newWild(seed)`.

### ⛏️ Deep worlds (new Wild Worlds only)
- **New Wild Worlds** are 192 blocks high with the surface around y 122 (`DEEP_H`, `DEEP_DY` in `wild.js`, `run.wildV = 2`).
- **Old Wild Worlds** keep their old 96-high world exactly as it was. Moving them up would put your old builds and tunnels in the wrong caves, so they get the flag `wildV` 1 and stay as they are. They do get the 100k size.
- **Layers in deep worlds:**

  | Layer | Where |
  |---|---|
  | Rough Deeprock floor | y 0–3 |
  | Deepstone (arms, emberite, voidshard ore, Obsidite) | below about y 40 |
  | Glimmer | below y 28 |
  | Gold | below y 46 |
  | Gunmetal | below y 62 |
  | Iron | below y 92 |
  | Copper | below y 112 |
  | Coal | below y 150 |

  Dungeons and mineshafts sit 40 blocks lower than before (`createStructures(…, yBase)`).
- **Faster meshing:** each column keeps a count per 16-high section of how many blocks are not air and how many are solid. Empty sections are skipped. A fully solid section with solid neighbours on all six sides is skipped too. The mesher reads the 3×3 nearby columns directly instead of looking up the map for every block. Cave noise is sampled every 4 blocks and blended in between, which needs about 8 times fewer noise calls.

### 🕳️ More cave variety (deep worlds)
- Spaghetti tunnels (a little wider below y 70), caverns (more common deep down), pocket caves, and **huge open caves near the bottom**.
- **🌋 Lava lakes:** every cave space at y 12 or below is filled with lava.
- **💧 Aquifers:** underground lakes. Each area has its own water level, somewhere between y 26 and 106.
- **Tall vertical shafts:** about 40% of 48×48 areas have one. They wiggle as they go down, and some open at the surface.
- The v18 ravines are much deeper now (30–58 blocks). Cave mouths and pocket caves are kept.
- **Springs:** now and then water (or lava, deep down) pours out of a cave wall as a waterfall or lavafall. It is worked out when the column is made, so it doesn't fill your save.

### 💧🌋 Flowing water + lava (`one-block/src/fluids.js`)
- Source blocks have level 8. Flowing blocks have water levels 7…1 (`waterFlow1-7`) and lava levels 6/4/2 (`lavaFlow2/4/6`). There are also falling blocks (`waterFall`, `lavaFall`) for waterfalls and lavafalls.
- **Rules:**
  - Fluid falls first, then spreads sideways.
  - Water spreads 7 blocks and moves every 0.25 s. Lava spreads 3 blocks and moves every 1 s.
  - Flowing fluid washes plants away.
  - A flowing block dries up when nothing feeds it.
- **Water + lava:** a lava source turns into Obsidite, and flowing lava turns into Cobble.
- **When it moves:** breaking or placing a block calls `world.onTouch`, which puts the block and its 6 neighbours in a queue. The queue is worked through in batches (at most 300 water and 160 lava blocks per tick).
- **How it looks:** surfaces are sloped (each corner is the average height of the 4 blocks around it) and they ripple gently (a vertex shader). Lava has its own material.
- **Light and damage:** lava lights up the area (2 warm lights follow the nearest lava). It burns you anywhere in a Wild World, not just in the Cinderdeep, and flowing lava burns too.
- Buckets: not done.

### 🌿 Lush Caves (deep worlds, `lushAt` in `wild.js`)
- Big areas underground (y 32 up to 14 below the surface) get:
  - **Cave Moss** floors and roofs
  - hanging **Glowvines**, some with glowing **Lumiberries** (they give light, and you eat them: food 2)
  - **Bloombush** and **Blossoming Bloombush**
  - patches of Riverclay, and little pools lined with clay
  - **Droopleaf** platforms: stand on one for about 1 second and it tips down, dropping you, then springs back after 3 s
- A soft green light and an airy chime and drip ambience (`audio.setAmbience('lush')`).
- **🦎 Axolotls** (`one-block/src/axolotl.js`): our own blocky model in pink, gold, cyan and brown.
  - They swim in lush pools and waddle on land.
  - They follow you while you hold Lumiberries.
  - They can't be hurt, like every animal. Press E to pat one.
  - Up to 6 near you.

### 📱 Mobile controls (kid: "In settings add a mobile version but when you join is pc")
- The game still starts with PC controls (keyboard + mouse).
- **⚙️ Settings → "📱 Mobile controls"** is off by default and is saved in `one-block-settings.mobile`. When you turn it on, the game:
  - shows an on-screen joystick on the left (push it all the way forward to sprint)
  - lets you look around by dragging on the right side of the screen
  - adds buttons: ⛏️ Break / fire, 🧱 Place / use, ⤒ Jump, 🎯 Aim (on/off), 🧎 Crouch (on/off), 🏃 Sprint (on/off), 🔄 Reload and ✋ Use/E
  - adds a top row: ⏸ Pause, 🎒 Bag, 🍗 Eat, 🔁 Swap hands, 🔫 Fire mode and 👁️ View, plus ◀ ▶ to change the hotbar slot
  - turns low graphics on
- The buttons send the same keys and mouse buttons as a PC, so every action works the same way (`one-block/src/touch.js`).
- On a phone or tablet, the "PC only" card now has a **📱 Play with mobile controls** button. It turns the setting on, picks low graphics and a 3-chunk view, then loads the game.
- Tested in Playwright with Pixel 7 emulation (landscape):
  - the joystick moved the player 6.9 blocks in 1 s
  - dragging to look turned the view
  - Jump went up 0.87 blocks
  - the Crouch toggle worked
  - holding Break works like holding the mouse button
  - 🎒 opened the bag
  - pictures: `ob19-mobile-card.png`, `ob19-mobile.png`

### 🧪 v19 tests
- `node one-block/tools/check-wildgen.mjs`:
  - Making a column takes 6.8 ms in a deep world and 6.2 ms in an old one.
  - The counts of lush blocks, springs and aquifers look right.
  - **Fluid rules:** water spreads 7, lava spreads 3, everything dries up when the source goes, and water poured on lava makes Cobble/Obsidite.
- `node one-block/tools/check-obtainable.mjs`: every item can still be got.
- **Headless Chromium:**
  - **Teleport:** to (45000, 45000) and (−49990, 0), terrain and structures were made (a village, igloo huts, a mineshaft and others).
  - **No wobble:** the worst 32-bit rounding in a camera × chunk matrix was 0.000005 blocks. Absolute positions would have given about 0.004.
  - **Physics:** you stand still with no drift, and a Rotwalker spawns and stands on the ground.
  - **Border:** pushing past −50,000 puts you back at −49,999.6.
  - **Save size:** the save stays tiny (5 KB after building a test platform with flowing water and lava).
  - **Meshing:** 79 of 300 sections were skipped, at about 1 ms per section.
  - **Droopleaf:** it tipped after 1 s, the player dropped about 2 blocks, and it came back after 3 s.
  - **Axolotls:** all 4 colours came from 5 blocks away to 1.6 blocks while I held Lumiberries.
  - **Lava light:** the lava lights turned on near a lava lake.
- Testing note: the headless software GPU draws a run at about 0.1 fps for every version (v18 was the same), so the tests pause the game loop and drive it with `game.dev.simulate()`.
- Pictures: `ob19-far.png`, `ob19-edge.png`, `ob19-border.png`, `ob19-lush.png`, `ob19-axolotls.png`, `ob19-fall.png` (a waterfall in a Lush Cave), `ob19-lavafall.png`, `ob19-lava.png`. The v18 checks are in `ob19-admin-grid.png` , `ob19-optics.png` (4 guns × 6 optics, sharp SVG reticles while aiming) and `ob19-night.png` (a Wild World night).

### 🔧 v19 E fixes (from the v18 leftover checks)
- **Threat budget:** `threatNear()` now also counts spawn groups that are still in their 3–8 s warning (`pendingSpawns`, the whole group via `.n`) and horror encounters that started but whose monster hasn't appeared yet (`encounters.unseen`).
  - Before: up to 11–13 against a budget of 10.
  - Now: a night 4 run for 80 s peaked at exactly 10.
- **3× Combat Scope and Thermal Scope:** the whole 3D scope hides while you aim, and the overlay shows a round eyepiece view instead (`#reticle.ring`; Thermal gets a warm tint). The orange disk and the dark tube no longer block your view.
- **Sentinel DMR:** it has its own 3× scope and **no optic rail, by design** (`optic: null` in `MOUNTS`). `gunStats` now ignores any part fitted to a slot the gun doesn't have (`gunHasSlot` in `gunModels.js`). So a red dot forced onto a DMR does nothing: you get the DMR's own scope at 3×. The reticle choice uses `gunStats().optic`.
  - **Zoom:** if a scoped gun ever gets an optic rail, the fitted optic now replaces both the built-in scope and its zoom.
- Picture: `ob19-ads-fix.png`.

### 🚑 v19 F hotfix (kid: "bruh i cant place blocks, i cant move, the camera is broken")
- **Cause:** a touch laptop (and other touch-capable PCs) reports no "fine" pointer, so it gets the phone card.
  - In v19 that card's first button was "📱 Play with mobile controls". With mobile controls on, `input.lock()` returned early, so a mouse click never locked the mouse and the click was swallowed. Mouse-look, breaking and placing all stopped working on a PC with a keyboard + mouse.
  - Reproduced in Playwright (touch-capable desktop): the old build gave locked false, nothing placed, look 0. The fixed build gave locked true, a block placed, and the view turned.
- **Fixes:**
  - A real mouse always works, even with mobile controls on: it locks and clicks as usual, while touches still go to the on-screen controls.
  - The card's first button is now "⌨️ I have a keyboard / mouse — play".
  - Mobile controls turn on only when `settings.mobile === true`.
  - Using a keyboard or mouse while they're on shows a one-time hint saying how to turn them off.
- **Safety:** the per-frame parts of the game loop (world/wild update, One Block update, sky, view, render) run inside `guard()`. One error is logged (at most once a second per part) and shown as a toast, and moving, looking and placing keep working.
- **Placing far out:** in the 100k Wild World the old ±400 placing limit is replaced by the world edge and world height. You can also place into water, lava and grass now.

## v18 B (2026-12-24): recipe book, item grid, ravines, structures

- **📖 Recipe Book redo:**
  - Tabs: 🪵 Wood & Stone · ⛏️ Ores & Materials · ⚔️ Fighting & Armour · 🔧 Tools · 🛡️ Defence · 🎨 Decoration · 🍞 Food.
  - Every recipe is an icon. Ones you can make are bright and green; the rest are greyed, and hovering shows what it needs and what's missing (or "needs a Workbench").
  - **Click** lays the ingredients out in your crafting grid in the right pattern, then you take the result. **Shift+click** crafts as many as you can straight into your bag.
- **🎒 Admin "Give item":** a grid of every block and item, with the same tabs plus "All" and a search box. Click to get a full stack. The Creative items grid uses the same tabs.
- **🏔️ Caves:**
  - **Ravines:** long cracks 14–26 deep, wide at the top and narrow at the bottom, with lava at the very bottom.
  - **Cave mouths:** in some zones tunnels break out of the hillsides.
  - **Small pocket caves**, plus the old tunnels and caverns.
  - **About 45% less ore**; deep ores are about half as common.
  - No trees or ice spikes ever stand over carved ground, so nothing floats.
- **🏘️ Structures** (`structures.js`): at most one per 128×128 area, all made from the world seed so they are the same on every rejoin. Each has its own chest loot (`STRUCT_LOOT`).

| Structure | What's in it |
|---|---|
| Village | 4–8 houses or farms around a well, gravel paths, doors, windows and a chest in each house. 4 villagers move in the first time you come (you can trade with them). A **🤖 Gunsteel Golem** walks the village and smashes any monster within 32 blocks of it. It never hurts you, and nothing can hurt it |
| Dungeon | An underground mossy-cobble room with a **Monster Cage** (makes Rotwalkers, Bonebows and Spiders while you're within 16 blocks, inside the threat budget; break it with a stone pickaxe) and 1–2 chests |
| Old Mineshaft | Plank corridors with log supports, rails, torches and chests along the way |
| Ruined Watchtower | Stone brick with spiral steps, a broken top and a chest on the roof |
| Desert Ruin | Broken sandstone walls and pillars, with a hidden chest room under the middle |
| Snow Hut | A dome of snow with a packed-ice floor, a lamp and a chest |
| Bog Shack | On stilts in the swamp, with a leaf roof, a ramp and a chest |
| Sunken Ship | A wrecked hull on the ocean floor with a broken mast and 2 chests |

- New blocks: Mossy Cobble, Monster Cage, Old Chest, Old Rail. check-obtainable still passes.
- **🔔 Warnings before spawns** (kid: "the monsters just appear out of nowhere without any scary sounds"):
  - The cause: warning sounds used the normal 3D falloff, so at 30–60 blocks they played at about 7% volume. They now carry far (`out({ far })`).
  - Every Wild World group, One Block void climber, Cinderdeep group and One Block Blood Moon monster is announced **3–8 s before** it appears. You get its warning sound, a subtitle with an arrow toward it (e.g. "🧟 Groaning… somewhere out there ↗️"), and softer sounds as it gets closer.
  - Then it **rises out of the ground** with dust instead of popping in. Horror encounters already start with their signs and warn sound, which now carries too.
  - Test: every spawned group was warned 3–8 s ahead (4.6, 3.1 and 3.6 s), and 0 popped in without rising.
- **🎯 Sights + magazines** (kid: "the scopes are all blurry … magazines stack under each other"):
  - While aiming through an attached optic, its foggy 3D lens and tiny dot are hidden. A razor-sharp SVG reticle overlay is used for each optic: red dot, holo ring, ACOG chevron, quick-sight dot, thermal cross, and a scope crosshair with mil-dots for 4×/6× and built-in scopes.
  - A **Drum Mag now replaces the gun's own magazine** (the built-in one is hidden and the drum sits where it was), instead of hanging under it. Reloads still move it with the magazine.
- Pictures: `ob18-recipe-book.png`, `ob18-village-golem.png`, `ob18-dungeon.png`. The night-density and ravine renders timed out in the headless renderer.

## v18 A (2026-12-24): calmer nights, no floating blocks, smooth staring

- **🌙 Night rebalance** (kid: "you call this uhh normal? in one night seriously?"):
  - Normal mobs are capped at **9** (5 on nights 1–2). They come in groups of 2–4 every ~4 s, and never within 16 blocks of another mob.
  - **Horror monsters** come only through encounters in the Wild World: **at most 1 alive** (2 on a Blood Moon). The Blood Moon / day horror spawners no longer run in the Wild World, and pack monsters come alone there.
  - **🎯 Threat budget** within 48 blocks: a mob costs 1, a horror monster 4. The budget is 10 (5 early, 14 Blood Moon). Nothing new spawns, mob or horror, if it would go over.
  - Monsters keep a little personal space, so they never stack into one pile.
  - All the numbers are in `balance.js` (`WILD_NIGHT_*`, `WILD_THREAT_*`, `WILD_HORROR_MAX*`).
  - Test over 3 minutes per night: night 1 had 5 mobs and 0 horror; night 4 had 9 and 1; Blood Moon had 9 and 2.
- **🧱 Floating stone blocks:**
  - The cause was the Unwound's block swaps. When a swapped block's column streamed out before the warp ended, it was never put back. Swapped leaves were also left floating when their tree went.
  - Now swaps skip leaves, and a swap in an unloaded column is put back straight into the save (`world.patchDiff`).
- **👀 Smoother standing and staring** (kid: "the movement standing will be weird"):
  - Walk animation speed eases in and out, so there is no snapping or sliding.
  - Frozen monsters (stare-freeze) ease back into a planted standing pose instead of freezing mid-stride, and their heads keep turning smoothly.
  - Heads are reset every frame, so idle tilts no longer pile up.
  - The idle twitch is a rare (every 5–12 s), short, eased jerk.
  - The "spotted" twitch eases between ~3 poses a second instead of 14 random snaps.

## v17 (2026-12-24): 🫳 Q-drop from the inventory

Kid: "in the inventory hover to any item and press q to drop whole".
- With the bag (or any chest, station or container panel) open, hover a slot and press **Q** (or **Ctrl+Q**) to throw the **whole stack** on the ground in front of you.
- It uses the same drop as before, with a 1.5 s pickup delay. Output slots (crafting results) can't be dropped this way.

## v16 (2026-12-23): 🧟 busy nights, 🚨 laser alarm, 🎨 Creative mode

Kid: "not a lot of mobs like zombies spawn at night and add a loud beep sound when a monster passes through the laser and for the admin panel press ` key to open admin panel which gives you creative".

- **🧟 Busy Wild World nights:**
  - Rotwalkers, Bonebows, Spiders and Treepers come in groups of 3–4 every ~2 s, 24–64 blocks away, out of view, up to **20 alive** (separate from the horror monsters).
  - Nights 1–2 have half as many. Horror monsters still wait for night 3. Day and cave spawning are unchanged.
  - The numbers are in `balance.js`: `WILD_NIGHT_MOB_CAP`, `WILD_NIGHT_SPAWN_EVERY`, `WILD_NIGHT_SPAWN_RANGE`.
  - Test: 10 alive on night 1, 20 on night 4.
- **🧟 One Block nights:** Rotwalkers climb up out of the void onto the edges of your island, up to 4 every ~14 s (`ONE_BLOCK_NIGHT_MOBS`).
- **🚨 Laser alarm:**
  - When a monster crosses any Laser Emitter beam (normal or burning), you hear 3 LOUD sharp beeps (heard from anywhere) and the beam glows bright, fading with no strobe.
  - A toast "🚨 Laser tripped by …! ⬇️ 4m" shows an arrow and distance.
  - Each laser waits 3 s before alarming again.
- **` (backtick)** opens the admin panel once it is unlocked, as well as Right Ctrl and F8.
- **🎨 Creative mode** (admin panel toggle; a blue "🎨 CREATIVE" badge on the HUD):
  - Fly: double-tap Space; Space goes up, Shift goes down, and landing stops flying.
  - No damage, no hunger, no void death, and instant block breaking.
  - Placing blocks or using items doesn't use them up.
  - **🎒 All items…** shows every block, gun, attachment, armour piece and item (267), with a search box. Click one to put a full stack (guns come loaded) in your selected hotbar slot.
  - "Monsters ignore you" toggle (on by default).
  - **💎 No gems** are earned for anything done while Creative is on. Those stats are marked as already paid, and the panel says so.
  - Starting a new run turns Creative off.

## v15 (2026-12-23): 😱 monster art overhaul

The kid looked at the v13b lineup and said "this is just ugly bruv". So the horror monsters were rebuilt in a new art kit (`one-block/src/horrorModels.js`, used before the old builders):

- **Textures:** each face is a detailed canvas texture (32 px): grime, stitches, cracked stone with moss, burlap weave, plaid, fur strands and old-film scratches.
- **Night readability:** a faint self-light keeps the shapes readable at night, and eyes glow with a soft halo.
- **Silhouettes:** strong and different for each monster: very tall and thin stalkers with arms past the knees, a crouched winged gargoyle, a rubbery cartoon dog with a huge grin, a floating cloth wraith, a smoke wraith.
- **Detail:** 30–60 parts each (fingers, claws, rows of teeth, hinged jaws, horns, tattered strips, mask edges). Parts that don't move are merged per material so they stay fast.
- **Animation:** idle breathing and twitches, a walk cycle for each body type, attack wind-ups, and **head tracking** (they turn to look at you).

| Monster | New look |
|---|---|
| 🐶 Toon Hound | Black-and-white old cartoon dog: pie-cut eyes, a grin that never closes with two rows of big teeth, floppy ears, rubber-hose limbs, white gloves and shoes |
| 🎶 The Whistler | Very tall and thin, long wool coat with sway-y tails, wide floppy hat, gaunt pale face with a puckered whistling mouth, long two-joint fingers |
| 🌾 The Harvester | Scarecrow-reaper: burlap sack head with cut-out glowing eyes and a stitched smile, straw everywhere, patched plaid shirt, rope belt, a big curved scythe, a broken-neck tilt |
| 🌑 The Shroud | Floats above the ground: a deep hood with a faint pale face, a ragged cape, 3 rings of torn strips flaring out, bony fingers, dark wisps. It still fades in the dark and shows in the light |
| 🗿 Lurking Gargoyle | Crouched stone beast with moss and cracks, curled horns, fangs, clawed feet, a spade tail and stone bat wings that stay folded while it is a statue |
| 🐀 Rat Mimicer | A properly cute little rat that **unfolds** into a 2.6 m hunched rat-thing with digitigrade legs, long clawed arms, a long snout and a hinged jaw full of teeth |
| 🎭 Mask Stalker | Skinny black figure with too-wide shoulders, arms past the knees and hooked bone claws, stringy hair, and a blocky **player-face mask** (your skin colour, with empty eye holes) plus a scarf in your class colour |
| 🕳️ The Dark | A tall wraith of black smoke: churning soft puffs, 7 tendrils reaching out, two white eyes that blink |
| 🌫️ The Fogwalker (old, redone) | A dark bony frame inside see-through fog layers, trailing mist |
| 👁️ The Watcher (old, redone) | A tall still man in a long coat with a too-smooth white face, huge black eyes and a thin smile. It always looks right at you |
| 🦴 Pale Crawler (old, redone) | Thin and pale on all fours, elbows high over its back, with a long skull and a hanging jaw of needle teeth |

Review pictures:
- New: `ob15-monster-grid-day/night-after*.png` and `ob15-monster-group-day/night-after*.png` (2×4 close-up portraits and a group shot, day and night).
- Before: `ob15-monster-grid-*-before.png`.
- Older monsters as they are now: `ob15-old-grid-day-a/b/c.png`. The three redone ones (next to some untouched older ones): `ob15-redo-*.png`.
- **Redo 2** (the kid said "sure"):
  - 🌑 The Unlit: oily black, 3-joint arms with spike fingers, white ring eyes, a cracked smile, and fraying wisps. It goes rigid when light freezes it.
  - 📻 Static Tower: a telephone-pole giant whose old radio head shows live static and a glowing dial, with a slow-blinking antenna light, glass insulators and dangling cable arms.
  - 🕳️ Hollow Dweller: a tiny hunched body hanging between huge spider-like arms that reach the ground, with pin-prick eyes.
  - Pictures: `ob15-redo2-*-before/after.png`.
- **🦇 Bat fix** (kid: "bats dont attack and dont go through walls"):
  - Cave bats move with block collision and look ahead so they turn before touching walls. They stay harmless.
  - Hollow Bats, the Gargoyle, Cinder Wraiths and Weepers are "solid flyers": they bump into blocks, slide along walls and detour round them.
  - Test in a closed cave: 0 of about 7,900 samples inside blocks, and 0 Hollow Bats through the wall. They found an opened door and attacked.

## Pictures

Pictures are in `docs/pics/ob1-*.png`. Version 2 adds `ob2-drops.png` and `ob2-needs-pickaxe.png`. Version 3 adds `ob3-gun-<id>.png`, `ob3-monsters-new.png` and `ob3-monster-<id>.png`. Version 4 adds `ob4-defences.png`, `ob4-defence-bench.png` and `ob4-keypad.png`. Version 5 adds `ob5-inventory.png`, `ob5-workbench.png`, `ob5-ammobox.png`, `ob5-settings.png` and `ob5-armour-on-player.png`. Version 6 adds `ob6-gun-night-before.png`, `ob6-gun-night-after.png`, `ob6-admin.png` and `ob6-item-name.png`. Version 8 adds the `ob8-*` pictures and version 9 adds `ob9-farm-bed-gunner.png`, `ob9-guard-gun-panel.png` and `ob9-gun-<id>.png`. Version 10 adds `ob10-sighting-in-fog.png`, `ob10-villager-inventory.png`, `ob10-builder-house.png`, `ob10-inventory-big.png`, `ob10-inventory-recipes-open.png` and `ob10-custom-sounds.png`. Version 11 adds `ob11-new-monsters.png`, `ob11-big-next-to-player.png`, `ob11-stations.png` and `ob11-worlds.png`. Version 12 adds `ob12-font-fix.png`, `ob12-font-fix-small.png` and `ob12-doors.png`, `ob12-wild-landscape.png`, `ob12-wild-cave.png`, `ob12-wild-mobs.png` and `ob12-barbed-wire.png`. Version 13 adds `ob13-attachments.png`, `ob13-new-guns.png`, `ob13-deepstone.png`, `ob13-tree-peek.png` and `ob13-thermal.png`, `ob13-hub-before.png`, `ob13-hub-after.png` and `ob13-grass-fixed.png`; v13b adds `ob13-horror-lineup.png` and `ob13-the-dark.png`. v14b adds `ob14-cinder-portal.png`, `ob14-cinderdeep.png`, `ob14-cinder-fortress.png` and `ob14-cinder-mobs.png`. v14a adds `ob14-ice-spikes.png`, `ob14-glacier.png`, `ob14-polar-animals.png`, `ob14-dripstone-bats.png` and `ob14-hollow-bats.png`.
- Game screens: `hub`, `day`, `night`, `bloodmoon`, `crafting`, `gunsmith`, `ammotable`, `villager-trade`, `ads-rifle`.
- Each gun: `gun-pistol`, `gun-revolver`, `gun-smg`, `gun-rifle`, `gun-shotgun`, `gun-sniper`, plus `gun-rifle-closeup`, `gun-sniper-scope` and `gun-sights`.
- Monsters and animals: `monsters`, `monsters-bloodmoon`, `mimic-reveal`, `animals`.

## Next (not done yet)

- **Attachment Table + Z inspect view:** scopes, silencers, lasers, grips and extended mags that snap onto the 3D gun.
- **More defence blocks:** cameras with a monitor (the other defences were done in v4).
- **Hiring Villagers with emeralds:**
  - Workers: miner, lumberjack, farmer, builder.
  - Guards: melee, shield, bow, with follow and hold orders. Guards only fight monsters.
- More guns (LMG, more pistols and rifles), more monsters and bosses, and a bestiary/Index in the Hub.

## v46 (2026-12-29): monster evolution (kid, Issue #41: "if your monster lvl is over 150 ... you can evo it into the first evo making it look crazy")
- **Levels past 150.** Earned levels (kills of a type, all worlds) keep going past 100: `KILL_LEVEL_MAX` = 251. Easy worlds still stop at Lv 100 (kid, earlier). Hard = earned + 9, now up to **Lv 260** (`MONSTER_LEVEL_CAP.hard`). Blood Moon is still Lv 100 for everything, but an evolved type stays evolved.
- **Type level** = `typeLevel(kills)` = the Hard-world level (earned + 9), whatever world you are in. Evolving uses it. Lv 151 in Hard = **3,600 defeated** of that type (the old curve: +1 level every 25 after 200, `MONSTER_LEVEL_MORE_EVERY`).
- **Level-up toasts** keep coming: the world level as before, and in Easy (stuck at 100) a "now Lv N in Hard worlds" toast. When a type reaches Lv 151 for the first time: "🧬 ... can EVOLVE! Open the Monster Journal".
- **Evolve** (the player's choice): the Monster Journal shows a **🧬 Evolve into EVO 1!** button on that monster when its type level is 151+. Saved for all worlds in `one-block-journal` as `evo[id] = 1` (saved straight away). Evolve show in the journal's 3D view, about 3.2 s with no flashing: a soft purple-red glow builds up, the monster grows to its EVO size, the horns, eyes, teeth and claws grow out of its body, then the glow fades. Toast + level-up sound.
- **EVO 1 numbers** (`EVO` in balance.js): ×1.35 size (the Pale Crawler ×1.1 more), ×1.5 health, ×1.3 damage, ×1.12 speed (normal walking), on top of the level. Its name gets " EVO" (e.g. "Pale Crawler EVO"), and the head tag shows a purple-red **EVO** pill next to "Lv N". `EVO.needLevel` / `EVO.max` / `evoMult(evo)` are ready for Evo 2/3 later (`evo` is a number everywhere).
- Every spawn of an evolved type is EVO (nights, encounters, guardians, **spawn eggs**). The Monster Gallery cages show the EVO form too.
- **Looks** (`one-block/src/evoParts.js`, `applyEvo(model, id, evo)`, called from `buildMonster(id, { evo })`):
  - **Generic, works on any model**: curved horns up the back (dark root → red → softly glowing tip; on top for four-legged bodies), 20–34 small glowing eyes with slit pupils on the face, a jagged tooth row with a red-glowing mouth, and the kid's claws on the hands: 3 long thin fingers that rise, bend sharply at a knuckle and hook down at the tips (they curl in when it attacks). Pivots come from `model.head`, the head's body (climbs past small necks) and the deepest limb pivots on each side (hands preferred, feet for four-legged / fist-walking ones). Eyes and teeth are placed with rays from the front, so they sit on the real face (not next to antlers or ears).
  - **Hand-made Pale Crawler EVO** (uses `model.parts` from `horrorModels.js`): 5 pairs of big hooked horns up the spine + small spikes between + shoulder spikes + a big swept-back pair on the skull, a face covered in about 100 tiny glowing eyes (front, sides and top of the skull), big needle fangs on both jaws, and long jointed hooked claws on all four hands.
  - "Tomato sauce at the front" = blood, which the game does not have (parent's no-gore rule), so the mouth has an eerie **red inner glow** instead.
  - Parts are merged per pivot (1 solid + 1 glow mesh), worked out once per type and then shared (`CACHE`), so an EVO monster costs a few extra draw calls and no extra build time after the first one. The glow pulses slowly (never a strobe).
- **Journal**: cards show "🧬 EVO 1" and "Lv 100 · 🔥151" (Easy level · Hard level once past 100); the detail shows Easy level, Hard level, the Blood Moon rule and "🧬 Evolve: reach Lv 151 in a Hard world (now Lv N)"; thumbnails and the 3D turntable show the EVO model.
- 🧪 `game.dev.setKills('paleCrawler', 3600)` → type Lv 151; `game.dev.evolve('paleCrawler')` (`0` un-evolves). Dev preview page `one-block/dev/evo.html?ids=paleCrawler,knocker&views=n-f,e-f,e-s,e-face,e-claw&night=1` (not in the build).
- Pictures: `docs/pics/ob46-evo-paleCrawler-day.png`, `ob46-evo-paleCrawler-night.png`, `ob46-evo-paleCrawler-face-claw.png`, `ob46-evo-others-day.png`, `ob46-evo-others-night.png` (Knocker, Fogwalker, Whistler, Toon Hound, Rotwalker, Gargoyle; normal vs EVO drawn at their real sizes).

## v47 (2026-12-29): 🔩 Reinforcer helper (kid, Issue #41: "add a new guard called the reinforcer they reiforce every single block and you choose like pick a block to reinforce")
- **New hireable helper: 🔩 Reinforcer** (`HIRE.reinforcer`: 20 💚, 35 ❤️). Hired at any Villager like the others. It is a **worker** (Workers tab in the 📋 roster), not a guard: it never fights, so no kills / levels / Guard Skills / milestones (those all come from killing monsters). It counts the blocks it did instead (`rDone`, shown in the menu, the roster and a "🔩 25 blocks reinforced!" floater every 25).
- **Look** (original, `dressReinforcer` in `one-block/src/reinforcer.js`): orange hi-vis vest with silver reflective strips, leather tool belt with a brass buckle, two pouches and a wrench, a rivet canister on its back with a glowing gauge, brass welding goggles on the forehead (tagged as hat → hidden under a v45 helmet), and a blue **Rivet Driver** in the hand with a glowing tip. Steel-blue name tag.
- **🪄 Villager Tool menu → 🔩 Reinforcing**: status (blocks waiting, done, tool, seconds a block) and
  - **🔩 Pick blocks** — click blocks one by one (click again = take it out), right-click when done.
  - **📦 Pick a box (2 corners)** — every reinforceable block in the box (at most `REINFORCER.maxBox` = 32 a side).
  - **🏠 Reinforce everything near here** — every block YOU built within 8 blocks of you.
  - **🤖 Auto: ON/OFF** (default ON) — when its list is empty, every 4 s it looks for unreinforced blocks you built within 8 blocks of where it works and does them ("reinforce every single block").
  - **🧹 Clear list**.
  - While you hold the Villager Tool, waiting blocks show as see-through blue boxes (`marks`, up to 600 nearest).
- **Work**: walks to the nearest block in its list, faces it, aims the Rivet Driver at it (arm + driver pose), sparks + rivet rattle (`rivet` sound), then a clunk + ping (`rivetDone`), a glowing frame snaps onto the block and it is reinforced (`world.setReinforced`, the same as the 🔩 Reinforcer item: monsters can't break it, you still can). Can't reach a block in 15 s → skips it ("Can't reach that one"). List empty → "🔩 All blocks reinforced!" and back to its work spot.
- **Cost = free but slow**: 2.2 s a block with its own Rivet Driver. Put a 🔩 Reinforcer item in its **main hand** (its 🎒 inventory) → ×1.6 / ×2.4 / ×3.5 faster (I / II / III) and each block uses 1 durability; when it breaks it says so and keeps going slowly. Numbers: `HIRE.reinforcer`, `REINFORCER` in `balance.js`.
- **Refuses the same blocks as the Reinforcer item** (One Block, water / fluids, unbreakable `hard >= 90`, plants, already reinforced) + workstations / chests / doors (`use` blocks: monsters never break those anyway).
- **"Blocks you built"**: `world.isPlaced(x, y, z)` — One Block: every block; Wild World: blocks in the saved changes (`diff`), so Auto never rivets a whole mountain. Picked blocks / boxes can be any block.
- **Saved with the helper** (`rq` list, `rdone`, `rauto` in `run.helpers`; old saves have none → empty list). Works in One Block, Wild World and the Cinderdeep. Far-away blocks in unloaded Wild World columns stay on the list for later.
- 🧪 `game.dev.helpers.reinforce` (`toggle(h, x, y, z)`, `addBox(h, a, b)`, `addNear(h, P)`, `status(h)`, `done`). Test: picks + box → 13 blocks reinforced, save mid-list → rejoin in a new browser keeps the list and the reinforced blocks → finishes; Auto + a 2-use Reinforcer I (×1.6, breaks) only rivets placed blocks; both One Block and Wild World (seed 31), no page errors.
- Picture: `docs/pics/ob47-reinforcer.png` (at work on a plank wall; close-up).

## v48 (2026-12-29): 🫣 monsters ambush villagers + 💪 v48a buff (kid, Issue #41: "yeah even evo gets one shotted by guards make all monsters 2x more hp and dps and evo 10x hp buff + 15x damage buff they usually target the villagers before they even notice the monster sneaking up behind them and throwing them and smashing them")
- **💪 v48a buff (commit 648b48a):** every monster (Wild World mobs, bosses, guardians, GIGANTIC too) ×2 health and ×2 damage (`MONSTER_BUFF` in balance.js); EVO 1 is now ×10 health and ×15 damage (`EVO.hp` / `EVO.dmg`). Test: a squad of 7 guards (3 Blade, 2 Shield, 2 Bow) vs one Hollow Dweller EVO (1,100 HP on Easy): after 40 s it still had ~950 HP and all 7 guards were knocked out — no more one-shots.
- **🫣 Ambush (`one-block/src/ambush.js`, numbers `AMBUSH` in balance.js):** normal-size monsters (not GIGANTIC: they keep their v39 grab) sometimes pick a hired villager / guard or a village villager instead of you (every 0.5 s, only when you are more than 6 blocks away, at most 2 at once, one monster per villager). Chance 10% per check, 30% for sneaky types (stalkers, Breath Behind, Trailkeeper, Shroud, dark-only…), ×1.6 when the villager is alone, ×1.8 when it faces away. Not: flyers, archers, fireball / exploding / neutral ones, scripted sightings, tiny ones (< 1 m), toon monsters, taunted ones.
  1. **stalk:** it creeps (×0.8 speed, sneaky ×1.0) round to a spot right behind its target, circling outside its view cone. Gives up after 22 s.
  2. **noticed?** a **guard** that sees it shows **❗** and fights it like before (`m.prey` = that guard, for up to 15 s). A worker / village villager that sees it: ❗, it panics, and the monster RUNS at it (×1.25).
  3. **grab → lift → shake** (0.4 s + 0.9 s; "😱 Grabbed!"). **Hit the monster** (you, a guard, a turret…) and it drops it: "😮‍💨 Saved!" and the monster is dazed for 0.8 s.
  4. **THROW** (flies 3–6 blocks, tumbling; bigger monsters throw further) or **SMASH** (slammed down in front of it): dust puff + thud + a little screen shake when you are close → **💫 knocked out 60 s** (`helperRest` / `villagerRest`). A throw that would land in the void becomes a smash; a villager that still falls is put back where it was grabbed. Nobody is hurt or lost, no gore.
- **👀 Guard senses (`helpers.js`: `senses`, `aware`, `scanSenses`, 5 times a second):** a villager sees monsters in a 140° cone in front of it (18 blocks, + Eagle Eye range), hears any monster that is NOT sneaking within 12 blocks, hears a sneaking one only within 0.8 blocks (so a good sneak reaches it). Noticed monsters are remembered 6 s; a guard that notices one shouts ❗ and guards within 6 blocks notice it too; a monster that hits it is noticed at once; your 🎯 attack order always counts. **Guards only pick / shoot / bash / taunt monsters they noticed** (Blade assignment, Shield threat + taunt, Bow / Gunner targets, the back row's shared target). Monsters chasing YOU make noise, so normal fights work like before.
- Reinforcer / patrol / workers are untouched (they can be ambushed and knocked out like any helper, and come back after their rest). GIGANTIC abilities unchanged. Nothing is saved (an ambush in progress just stops on reload).
- Tests: `game.dev.ambush.stats` (picks / grabs / throws / smashes / noticed / fights / saved / kos), `game.dev.ambush.force(monster, villager)`, `game.dev.helpers.aware(h, m)` / `senses(h, m)`. Headless test (One Block + Wild World seed 31): a Hollow Dweller forced on a guard facing away creeps up unseen (aware = false the whole stalk), grabs it at 3 s, throws or smashes it, guard knocked out; the same guard facing it notices it (❗) and fights; 6/6 village villagers knocked out (throws + smashes); hitting the monster during the shake drops the guard (saved); natural pick (no force) on a lone guard → grab + KO; a real night with 6 helpers + spawns for 90 s: no page errors.

## v48 A/B/C (2026-12-30): 🧬 a unique EVO form for every monster (kid, Issue #41: "litterally why did you do the same designs evo for all monsters dude")
- v46 gave all monsters the same generic add-on. Now each of the 64 monsters has its own hand-made EVO form that grows out of its own theme (bells + chains for Bellmast, gravestones for Gravemaw, torn paper for Paperthin Pete, crystals for Stone-Lurker, RGB glitch split for Null Shade...). Cartoon monsters keep the 1930s cartoon style.
- Files: `one-block/src/evoFormsA.js` (fogwalker … parroted, incl. the new Pale Crawler), `evoFormsB.js` (timberStalker … deathGlobe), `evoFormsC.js` (bloodExpander … bloodGiant). `evoParts.js` looks forms up with `specialOf(id)` and exports the geometry kit `EVO_KIT`. A form has the same contract as `paleCrawlerEvo`; `fn.noParts = true` when it doesn't need `model.parts`. **Never use `EVO_KIT` at the top level of a form file** (circular import → TDZ error in the dev server).
- Pale Crawler EVO redo (kid: "standing like a gorilla … its back its crooked"): old body hidden, twisted hunched spine bent to one side with vertebra spikes and ribs, body low (y ≈ 0.4), long spider legs with high knees (re-posed on top of the walk animation); keeps the eyes, fangs, red mouth glow and claws. Part A uses its own neutral material + own cache (`recordOwn`/`replayOwn`) so every copy is re-posed.
- Known: the shared evo solid material has a purple emissive (B/C partly counter it in vertex colours); Shroud's EVO parts don't fade with it; Gargoyle crystals glow while it is a statue.
- Pictures: `docs/pics/ob48-evo-A-*.png`, `ob48-evo-B-*.png`, `ob48-evo-C-*.png`.

## v48d (2026-12-30): 🧬 EVO body warps (kid, Issue #41: "make them have longer arms, or longer legs a long long neck that twists you know not EVERY MONSTER will DO THAT")
- On top of each monster's own v48 EVO form, **34 of the 64** monsters also get their body stretched when evolved (the rest keep their shape: blobs, globes, bats, spiders, cloaks, statues, cartoon paper / inkpot / balloon, Pale Crawler (already spider legs), Stiltskull (already stilts), Clip-Clop's neck (already stretches), Mimic / Rat Mimic disguises...).
  - **💪 long arms**: every arm bone gets longer (hands and EVO claws stay normal size, they are moved, not stretched) until the hands hang down near the ground (about 6% of its height up). Zombie arms that reach forward get ×1.8.
  - **🦵 long legs**: stilt legs (×1.4 … ×2.8 depending on the monster; feet stay normal), and the whole body is lifted so the feet stay on the ground.
  - **🦒 long twisting neck**: the head rises on a long segmented neck (5 segments, 6 for tall ones; made with the monster's own body material, rings + a spine ridge) that slowly twists round its own axis and sways like an S (periods ~15–30 s, never a strobe). The head turns most of the twist back and tilts slowly to one side, so it still looks at you (`lookYaw` / `lookPitch` work as before). Four-legged ones lean the neck forward + up.
- Who got what (`EVO_WARP` in `one-block/src/evoWarp.js`):
  - arms + legs + neck: Watcher, Horned Howler, The Unlit, Crimson Colossus
  - arms + legs: Grin Toon
  - arms + neck: Fogwalker, Breath Behind, Rotwalker
  - legs + neck: Hollow Dweller, Antlerfiend, Listener, Window Watcher, Parroted, Toon Hound, Whistler, Harvester, Mask Stalker, Grinning Reed, Christmas Hound, Santa Krampus, Charhog
  - legs: Trailkeeper, Echo-Skin, Clip-Clop Cornelius, Bonebow, Treeper
  - neck: Knocker, Timber-Stalker, Red Stilt, Stilt Ram, and the GIGANTIC Maw Spinner, Gravemaw Colossus, Crimson Hush, The Tall Grin
- How (`applyWarp(model, id)`, called at the end of `applyEvo` for **every** copy): a bone's own meshes go into a group that scales along the bone's axis, its child bones / EVO parts go into offset groups pushed out along that axis, the head goes onto the neck chain, and a "lifter" group raises everything. Nothing the model's own `update()` writes is touched, so walk / attack / special poses keep working. The first copy of a type works out the numbers (bone chains from the root paths in `EVO_WARP`, axes, arm stretch, lift, neck size) in its rest pose; later copies reuse them. Neck = 5–6 extra meshes; limbs add no meshes.
- `model.height` grows with the lift + neck (hits, head tag, headshots, look pitch); the stomp / ground shake uses the new `model.bodyHeight` (a neck doesn't make it stomp harder). `model.evo.setReveal(k)` also grows the warps, so the Monster Journal evolve animation stretches them out of the normal body; Journal / Gallery / egg icons show them.
- 🧪 Dev page `one-block/dev/evoWarpInfo.html` (numbers per monster, 2nd copy, reveal 0 = normal shape, feet still on the ground); `game.dev.hurt(m, dmg)` (to kill a spawned one in tests).
- Pictures: `docs/pics/ob48d-evo-warp-1.png` … `-6.png` (normal front, EVO front + side, EVO walking front + side).

## v49 (2026-12-30): monster redesigns, Window Watcher peeking, guard training, Structure Tool (kid, Issue #41)
- **A** (`horrorModels6.js`, `HORROR6_BUILDERS`): Hollow Dweller (long digitigrade legs, huge stretching grin, 8 wobbling cartoon toy blocks on its back, limping mutant run, 3.2 m), Parroted (5.2 m eyeless bird, bat wings ~11 m span, whole head splits into a mouth with purple throat glow; now stomps since it's over `BIG.stompHeight`), Toon Hound (adult cartoon dog on all fours, normal dog head, human-like teeth + fangs, gallop). Pics `docs/pics/ob49-{hollowDweller,parroted,toonHound}-*.png`.
- **B** (`horrorModels49b.js`, `HORROR49B_BUILDERS`): Listener (3.7 m blind giant, crooked limping legs, radio/gramophone horn/violin/trumpet/piano-key spine; `audio.playRecord` = original detuned crackly 12/8 ballad ~17 s, 3D, plays when within 38 blocks then 45 s wait, `LISTENER_RECORD`; custom sighting sound overrides), Whistler (3.8 m gaunt coat + stovepipe hat, pursed whistling lips, "shhh" gesture `model.shh()`), Harvester (dark scarecrow-reaper, burlap face, noose, crows, rusty scythe). Pics `ob49-{listener,whistler,harvester}-*.png`.
- **C** Window Watcher (`windowWatcher.js`, model `horrorModelsWW.js`, numbers `WINDOW_WATCHER`): picks peek spots (glass panes in your walls 4 / door gaps 3 / tree trunks 2.5 / wall corners 1), hides 6–12 s, peeks slowly; spotted (look at head 0.25 s, shoot, or within 2.2 m) → `ui.jumpScare(full,'windowWatcher')` (soft fade with Reduce jump scares / VR) + smashes non-reinforced glass → 7 s charge, 3-bone arms stretch up to 7.5 m, swipe every 1.5 s, every 3rd a pull-grab; gives up → vanishes to a new spot, 22–36 s cooldown. Encounter phase `'own'`. EVO warp removed. Test `game.dev.testWW()`. Pic `ob49-windowWatcher-ingame.png`.
- **D** guards: XP levels (`GUARD_KILL_XP` 10, `GUARD_XP_PER_LEVEL` 50 = same as 5 kills/level), Shield block +`GUARD_BLOCK_XP` 3 (0.8 s cooldown; Barrier blocks count), saved `xp`. 🎓 Train newbies (`GUARD_TRAIN`, roster toggle, `run.guardTrain`): veterans (gap ≥ 10 levels within 16 m) hold back (👀) and step in (⚔️) when newbies are KO/grabbed/<40% HP, outnumbered, monster is EVO/GIGANTIC/HUGE/boss/25+ levels higher, ambush, player low HP, villager attacked, attack order. Hooks `helpers.vetReason`, `xpInfo`.
- **E** 🏗️ Structure Tool (`structureTool.js`, model `structureToolModel.js`, `STRUCTURE_TOOL`): Creative only; picker of 11 (Village, Grand Village, Dungeon, Mineshaft, Watchtower, Desert Ruin, Snow Hut, Bog Shack, Shipwreck, Cinder Fortress, Fortress Hall) → cyan preview box, R rotates, click builds via existing builders (`stampStructure`, `cinderFortressStamp`), writes spread 6000 blocks/frame, saved through `world.set`/`patchDiff`, `run.placedStructs` gives villagers/golems/spawners in any world. Grand Village ≈ 73k blocks (big save). Hook `game.dev.placeStructure`.
- New models expose `model.rig` (named pivots); EVO forms for redesigned monsters use it.

## v50 (2026-12-30): 🪄 Worldmender Wand (kid, Issue #41: "a tool that can replace the blocks like i might have accedentally broke the whole thing like the whole mountain")
- Item `worldmender` (Workbench: ` G ` / `EIE` / ` S `, G = Glass, E = Emerald, I = Gold Ingot, S = Stick; also in Creative + the admin grid). Free to use. 3D held model `worldmenderModel.js` (wooden wand, gold claw, teal crystal, a tiny grass block circling it); pixel icon `mender` in `textures.js`.
- Same controls as the Auto Miner: hold it → click corner 1 → click corner 2 → teal see-through box with "N blocks to put back" → click again (or E → ✔ Start). Right-click cancels. Max 32 × 32 × 32 (`WORLDMENDER` in balance.js).
- **Restore** (Wild World + Cinderdeep, anything with `world.gen`): for each cell, if it's now air / water / lava and the generator had a different block there, it puts the generated block back with `world.set` and then deletes that cell's diff entry (it's natural again: `isPlaced()` = false, the save gets smaller). Player blocks, chests, defences, beds, rails, doors etc. are never touched because only empty spots are filled. Generated chests are skipped (lazy structure loot would come back = free loot). Generated columns are cached (`genCache`, reset when `world.gen` changes).
- **↩️ Undo last Auto Miner job** (works everywhere, One Block too): `autoMiner.js` now records every job as run-length pairs over its cell order (`rec` = [blockNum, count, …], 0 = nothing removed; `minerCellOf`, `rlePush`, `rleDecode` exported) and keeps the last `undoKeep` 3 finished/stopped jobs in `run.autoMiner.hist` (with `dim`). Undo walks the cells backwards (= bottom up) and only fills spots that are air / fluid now.
- Feel: a round mender drone (leaf fins, gold band, teal gem) hovers over the current block, soft green beam + ghost outline, `place` sound, ~300 blocks/s bottom layer first, progress % sign; done = `mendDone` chime + "🪄 ALL FIXED!" banner. Never fills the spot you're standing in (waits for you to step out at the end). Job saved in `run.worldmender.job`, resumes after a reload; waits when a column isn't loaded.
- Limits: in One Block mode there's no generator, so only Auto Miner jobs can be undone (not hand-mined blocks). Ores come back exactly as generated (so restore + mine again gives the ores again). Water put back can spill into nearby air spots that are outside the generator's settled shape (live fluid rules).
- Test hook `game.dev.worldmender` (`restore(a, b)`, `undo()`, `runAll()`, `stop()`, `count(a, b)`, `genAt(x, y, z)`, `job`, `hist`). Picture `docs/pics/ob50-worldmender.png`.

## v51 (2026-12-31): 🥊 Hub monster fights (kid, Issue #41: "in the hub background i want monsters fighting each other")
- `one-block/src/hubFights.js` (`createHubFights({ scene, world, fx, audio, settings, camera, vr })`, made in main.js; `build()` in `enterHub`, `clear()` in `clearWorld`, `update()` in `hubUpdate`). Purely for show, no effect on the game.
- 4 little floating arena islands (voxels, baked into the chunk meshes like the rest of the Hub, out of reach across the void): **Bone Ring** + **Rust Ring** high up (y 12) behind the portal row, left and right of the big title (seen straight from the spawn); **South Pit** behind the spawn; **Grave Ring** past the graveyard. Torch posts + rim only at the sides / back; the fighting circle ("stage") sits `stageShift` 2 m towards the Hub so you see the fighters whole even when looking up at the high islands.
- Each arena: 2 monsters (22% a 3-way free-for-all) rise out of the ground with dust, circle each other, lunge + swipe (the models' own `speed` / `attack` inputs), soft warm hit flash (fades, never blinks), knock-back, quiet 3D `pound` / `lunge` sounds on the monster bus. The loser crumbles into black dust (`fx.crumble` + `crumble` sound, no blood); the winner roars (`audio.voice(id, 'reveal')`, arms-up pose) and heals a bit; then a new challenger rises. A champion with 3 wins (`maxWins`) sinks away and a fresh pair comes in. Random from every monster (no repeats across arenas when possible); 10% EVO, 6% a GIGANTIC (scaled to ~6 m, only one at a time). Small name tag + health bar (★ per win) over each fighter.
- Light: at most `maxFighters` 8; an arena only runs when it is within `viewDist` 80 m and on screen (in VR distance only); 🐢 low graphics = the 2 high arenas only; fighters get their own material copies (for the flash, a soft glow and half the Hub fog via `onBeforeCompile` so far arenas still read); leaving fighters dispose their materials, geometry and tag.
- ⚙️ Settings "🥊 Hub monster fights" (`settings.hubFights`, default on; off = all fighters removed, the empty islands stay). Numbers `HUB_FIGHTS` in balance.js. Test hook `game.dev.hubFights`: `arenas()`, `count()`, `end(i)` (force the fight in arena i to finish), `sim(seconds)` (tick all arenas headless), `spawn(i, id)`. Pictures `docs/pics/ob51-hub-fights.png` (spawn view), `-low.png`, `-south.png`.

## v52 (2026-12-31): 🧬 EVO spawn eggs, ⛏️ Voidbore "doesn't drop blocks", 🎬 2 new cartoon monsters (kid, Issue #41)

### 🧬 EVO spawn eggs ("make the spawn eggs can spawn evo version")
- Every monster now has a second egg, **`egg_evo_<id>`** ("… EVO Spawn Egg", `evoEgg: true` in `data/items.js`). It always hatches the EVO form (`monsters.spawn(id, at, { evo: 1 })`: EVO stats from `EVO` / `evoMult`, EVO look from `applyEvo`, name "… EVO" + EVO tag) and says "🧬 … EVO hatched!". The Rafter Hanger egg works too.
- Icon (`eggIcons.js`): the creature is rendered in its EVO form, with a soft red-purple glow ring behind the egg and a small red "EVO" tag in the corner.
- Like every monster egg it is only in the 🎨 Creative inventory / admin item grid (🥚 Spawn Eggs tab); it is never loot or a recipe, so survival players can't get one. A normal egg still hatches EVO if that type is evolved in the Journal (v46). `check-obtainable` lists them with the other admin-only eggs.

### ⛏️ Voidbore Auto Miner: "the void breaker doesnt drop blocks"
**What I found: it was not broken.** Real jobs with ✅ Keep items, headless (`game.dev.autoMiner`):

| test | result |
|---|---|
| One Block, survival, 6×4×6 (144 blocks) | 72 Cobble + 72 Drift Log in the bag |
| One Block, Creative | same, 144 in the bag |
| One Block, bag full (36 × 64 emeralds) | 0 in the bag, all 144 in 1 Loot Crate at the bottom corner of the hole |
| Wild World (seed 31), survival / Creative, 6×8×6 hillside (273 blocks) | 272 items in the bag (turf, loam, cobble, stalastone, soot, flowers…; 1 block drops nothing) |
| Wild World, bag full | all in 1 crate at the bottom corner |

So it never drops item entities on the ground (on purpose since v37: thousands of drops would lag). The items go **straight into your bag** with only a small toast, and with a full bag (easy in Creative, where the bag is full of Creative stacks) everything went into a crate **at the bottom corner of the hole**, which is easy to miss. That is most likely what the kid saw. One real gap: a save with `run.autoMiner` but no `keep` flag counted as **Void items** (no items); now anything that isn't `false` means Keep items.

Made clearer (still no ground drops):
- **Crates go next to you**: leftovers are put in Loot Crates on free floor 2–4 blocks around you (if you are within 64 m, in the same world); only if there is no room there, at the bottom corner like before.
- **📦 marker**: every Voidbore crate gets a soft purple light beam (24 m, slow pulse) + a "📦 Voidbore crate" label until it is emptied or broken (`run.autoMiner.crates`, max 12, saved).
- **Summary card** when a job ends (9 s, top of the screen): every item it collected with its icon and count, how many went into the bag, how many into crates and where. In Void mode it says so and tells you how to switch to Keep items.
- The drone's board shows "⛏️ 42% · 🎒 310 items"; a one-time toast when the bag fills mid-job; the start toast says where the items go (or "⚠️ VOID mode"); the hold-hint line shows ✅ Keep items / ⚠️ Void items is ON.
- Test hooks: `game.dev.autoMiner.crates`, `.markers`, `.summary`.

### 🎬 2 new cartoon monsters (`one-block/src/horrorModels52.js`, numbers in `CARTOON` in `data/balance.js`)
The kid asked for "mr quaacker" and "the imatator" with screenshots from a Roblox horror game (a rotting yellow duck in a red hat + red waistcoat whose trick is ripping its arm off; a blocky red-and-white mimic). **We did not copy them**: our own names, looks and tricks, in our v43 1930s rubber-hose style.

| Monster | Looks | What it does | From |
|---|---|---|---|
| 🦆 **Mister Puddlebill** | A lanky, faded, peeling slate-grey cartoon duck in a soggy **olive oilskin raincoat** with brass toggles and a droopy olive rain hat (sou'wester), leaning on a broken black umbrella as a cane. Long rubbery neck, deep **hollow** eye sockets with tiny pale pinpricks, a cracked dull bill with tiny square teeth that opens into a grin wider than its head. | Leaves **wet webbed footprints** (fade after 14 s) and is **1.7× faster on wet ground** (water, older footprints, ink). Every 9–14 s when it sees you within 22 m it leans back (0.8 s, its bill gapes)… **HONK-LAUGH**: an echoing honk; your view **wobbles** gently for 1.6 s (a slow roll, no flashing; half with Reduce jump scares) and **every monster within 40 m of you learns where you are**. | night 3, The Mines+ |
| 🪞 **The Understudy** | A 2.95 m jointed **wooden stage mannequin** (pale ash wood, walnut ball joints, white cartoon gloves) with an old **gilded oval hand mirror** for a face (a dim figure in the glass… you) and a dusty plum velvet drape with gold fringe. | Within 30 m it **mirrors you**: your movement reflected through the mirror between you (walk at it and it walks at you, back off and it backs off, strafe and it strafes) plus a small creep closer; **stand still and it freezes mid-step**; it copies your crouch and holds up a flat **copy of the item you hold**. After 7–11 s of you moving (or at 5 m, or when you hit it) the **mirror cracks** (a painted grin behind it) and it **charges** (1.7×, 5 s), then **stumbles** (1.8 s, still, takes **double damage**) and mends its mirror. | night 4, Coal & Copper+ |

- Models: v15 kit (32 px textures, baked per material, glowing eyes + halos, head tracking). 39 meshes (Puddlebill), 36 (Understudy). Both have `model.rig`.
- 🧬 EVO forms (in `evoFormsC.js`, via `rig`): **Floodbill** (needle fangs in the bill, a ring of glowing deep-water eyes, a fin through the hat, fin spines down the neck, barnacles, seaweed, the umbrella burst open into spiky ribs, black claws; 57 meshes) and **The Leading Role** (two more cracked mirrors beside its face, a crown of glowing glass shards, a floating puppet control bar with glowing strings, two spindly spare arms from its back, glowing cracks, claws; 46 meshes).
- Sounds (synthesized, `audio.js`): Puddlebill = splish-splash steps, dripping, a nasal warbly honk, the descending honk-laugh with reverb; Understudy = footsteps echoed a beat late, wooden creaks and clacks, a glassy mirror ring, glass cracking + a low chord. Warning sounds, voices, custom sound slots, encounters (hints + sightings), Journal 🎬 Cartoons entries + tips, spawn eggs + EVO eggs, old-film grain near them: all wired like v43.
- No gore: they crumble to dust like the others.

🧪 Tests (headless, `npx vite preview` + playwright; new One Block world and Wild World seed 31 load with no page errors):
- EVO eggs via the real right-click: `egg_evo_knocker` → The Knocker EVO (evo 1, 1,313 HP, ×1.35); `egg_knocker` → normal (131 HP); `egg_evo_puddlebill` / `egg_evo_understudy` → EVO (2,175 / 2,400 HP).
- Puddlebill (14 s): walked 12 m, honked, a Knocker 21 m away learned where you were, wobble 0.96.
- Understudy: you stand still 3 s → it moved 0 m; you strafe +x → it moved +2.7 m x (sideways like you, not at you); held torch copied; phases mirror → charge → stumble; stumbling 5 damage → 10; a hit while mirroring cracks it.
- Both + EVO: die → crumble → removed; EVO parts present (18 / 10 groups). Wild World: both walk the hills.
- Voidbore: the table above. `check-obtainable` OK.

Pictures: `docs/pics/ob52-cartoon-day.png`, `ob52-cartoon-night.png` (normal + EVO), `ob52-cartoon-actions.png` (walk, honk-laugh, copying your item, copying your crouch, charging with the cracked mirror, EVO honk). Preview page: `one-block/dev/v52.html`.

## v53 (2026-12-31): 💎 gems + 🧢 classes harder to get, 6 new classes (kid, Issue #41: "make gems and classes harder to get and also add more classes")

### 💎 Gems
- New `GEM_RATE = 0.5` in `one-block/src/data/balance.js` multiplies **every** gem earned when you leave a run (nights, monsters, guardians, blocks, Blood Moon boss, Cinderdeep trips, Hard ×2, and the emerald cash-in). `gemsFor` in main.js: `floor((sum × difficulty mult + emeralds) × GEM_RATE)`. 1 = old amount. The pause screen shows "×0.5 gem rate".
- Per-source numbers (`GEMS`) are unchanged, so the kid only needs to tune one number. Gems players already have are not touched.

### 🧢 Prices (`CLASSES` in balance.js): cheap ×2 → top ×3, about ×2.6 overall
| Class | Old | New |
|---|---|---|
| 🧢 Survivor | 0 | 0 (free) |
| ⛏️ Miner | 30 | 60 |
| 🔫 Gunslinger | 40 | 85 |
| 👟 Scout | 45 | 100 |
| 🛡️ Tank | 50 | 110 |
| 💉 Medic | 60 | 140 |
| 🔦 Watchman | 70 | 170 |
| 🦉 Night Owl | 80 | 205 |
| 🧨 Demolitions | 90 | 240 |
| 🧲 Scavenger | 90 | 240 |
| 🦇 Bloodhound | 100 | 280 |
| 🔧 Artificer | 110 | 320 |
| 👻 Phantom | 120 | 360 |
| 🧭 Pathfinder (new) | – | 400 |
| 🧪 Alchemist (new) | – | 420 |
| 🕰️ Chronist (new) | – | 450 |
| 🐺 Beastmaster (new) | – | 480 |
| 🛡️ Bulwark (new) | – | 520 |
| ⚡ Stormcaller (new) | – | 600 |

Owned classes stay owned (`one-block-meta` `owned` list is untouched).

### 🆕 6 new classes (T power = `mods.power`; code `createV53Powers` in `classPowers.js`; numbers `CLASS_POWERS` in balance.js; starting kit = `mods.startKit`, given every life)
| Class | Jacket | Passive | T power (cooldown) | Kit |
|---|---|---|---|---|
| 🧭 Pathfinder | `#3f8f6f` green | +15% speed, hunger ×0.7, drop magnet ×1.5 | markers on every ore + loot chest within 24 blocks (±16 up/down, nearest 48) through walls for 20 s (40 s) | 12 Torches, 2 Bread |
| 🧪 Alchemist | `#7a3fb0` purple | hunger ×0.75 | random potion for 25 s: 💨 Swiftness, 💪 Might, 🪨 Iron Skin, 💚 Mending (+8 hp, regen ×3), ⛏️ Haste; never the same one twice in a row; stored as `game.classBuff`, multiplied into `mods()` (45 s) | Fire Tonic, 2 Bread |
| 🕰️ Chronist | `#b08a3f` brass | +10% speed, reload ×0.85 | monsters within 16 m slowed to 30% for 6 s (bosses 3 s); a soft gold bubble grows + fades (no flashing) (30 s) | 8 Torches |
| 🐺 Beastmaster | `#8a5a3a` brown | +15% max hp, +25% melee | Spirit Wolf (original blocky glowing wolf) for 14 s: runs to the nearest monster, monsters within 7 m forget you + slow down, it nips for 22 every 1 s (40 s) | 3 Bread |
| 🛡️ Bulwark | `#2f6fb0` blue | +35% max hp, 25% less damage, 8% slower | see-through energy wall 7 × 3.4 m, 3.2 m in front, for 10 s: monsters are pushed back to their side, bullets pass (35 s) | 4 Barbed Fence |
| ⚡ Stormcaller | `#3a4f9a` storm blue | +15% gun damage | lightning on the monster you aim at (or where you aim, 48 m): a yellow ring warns for 0.7 s, then 170 damage (falloff to half at the edge, bosses half) to monsters within 5 m; the bolt fades out smoothly; never hurts you, animals or villagers (25 s) | 24 9mm |

- HUD pill (bottom middle) shows the power + cooldown / time left; "ready!" toast when it's back. T is the same `KEY.ability` (rebindable in Settings), VR right-stick click presses it. Switching class ends the wolf / potion / markers.
- Class Stall: the card grid already scrolls (19 cards); the VR mirror lays them out 5 per row.
- Test hooks: `game.dev.setClass(id)`, `game.dev.classPowers.v53.state()`, `game.dev.gemsFor()`.

Picture: `docs/pics/ob53-classes.png`.

## v54b: Knocker, Mimic, Rafter Hanger, Timber-Stalker redesign (Issue #41, 2027-01-01)

Kid: "make ... the mimic, rafter hanger, the knocker, and the timber stalker more terrifying a whole new redesign". New builders in `one-block/src/horrorModels54b.js` (`HORROR54B_BUILDERS`, checked first in `buildMonster`), same art kit as `horrorModels.js`; ids, AI, stats and hit boxes unchanged (Knocker is a bit taller: 2.6 m). Each model has `model.rig`; the EVO forms for these 4 (`evoFormsA.js` knocker / mimic / hanger, `evoFormsB.js` timberStalker) now find bones by name. No blood: mouths and cracks glow.
- ✊ Knocker: very tall, thin, hunched figure in black rags, arms hanging past its knees, long 2-joint claw fingers; pale cracked blocky mask-face, big hollow black sockets with pin-prick eyes, a huge grin of sharp teeth (corners rise to the eyes), grime streaks. Knuckle-rap attack, grin opens when hunting. EVO: glowing cracks + extra eyes, spike crown, 2nd row of teeth, iron knocker ring on its chin.
- 🐄 Mimic: identical Mossy Moo while disguised (uses `buildCowBody`, now exported). Reveal: glowing seams split the hide, the back opens into a lid-mouth whose needle teeth grow out, eyes open inside the lid, two long pale arms unfold out of the mouth, the cow head twists upside-down, legs become snapping stilts.
- 🦇 Rafter Hanger: starved bat-thing hanging by hooked talons, rib cage, torn wing skin, upside-down face (big glowing eyes, needle teeth), hair to the floor; head slowly turns and sometimes whips right round.
- 🌲 Timber-Stalker: 5.5 m dead-tree giant, root feet, open rib cage of branches round a pulsing ember heart, hollow-log skull with knot-hole eyes and a glowing splinter jaw, crown of dead branches, long twig claws. `attack` or `throwing` = both arms overhead.
Preview page `one-block/dev/v54b.html` (dev only). Pictures: `docs/pics/ob54-monster-b-before.png`, `ob54-monster-{knocker,mimic,hanger,timber}-{day,night}.png`, `ob54-monster-knocker-face.png`.
## v54a (2027-01-01): 😱 4 monster redesigns (kid, Issue #41: "make the blood expander, the stiltskull, the stilt ram, the lurking gargoyle ... more terrifying a whole new redesign")
- New builders in `one-block/src/horrorModels54a.js` (`HORROR54A_BUILDERS`, checked first in `buildMonster`); same ids, stats, AI inputs, roughly the same heights. Each has `model.rig`; the EVO forms for these 4 (`evoFormsB.js` gargoyle / stiltskull / stiltRam, `evoFormsC.js` bloodExpander) now use the rig.
- 🩸 Blood Expander = the kid's own drawing: bright red blocky humanoid, dark-red + pale vein lines, small black oval eyes with a white shine, a huge mouth filling the chest (jagged white teeth + strands), long wide arms. `s.inflate` swells it and the lid-like head tips back so the mouth gapes; raised veins glow brighter. No blood: still bursts into red dust. EVO: iron cage over the mouth, iron bands, glowing pressure blisters, bone spikes, valve on its head.
- 🕷️ Stiltskull: cracked bleached giant skull (dark sockets, pinpoint red eyes, hanging jaw of long splintered teeth that chatters when near, iron bands, swaying rags) on 6 lashed black-stick spider legs whose knees rise above the skull; twitchy head snaps. Cracks are dark (never red).
- 🐐 Stilt Ram: starved too-tall ram (ribs, spine, hip bones, patchy matted wool), long bare skull face, huge ridged spiral horns, forward-set slit-pupil eyes that burn red when it charges (`s.charge`), jaw hangs open, wrong head tilts.
- 🗿 Lurking Gargoyle: gaunt crouching stone demon, wings folded like a cloak when asleep (`s.alert` false: dark cracks, dim eyes, the head only creeps round slightly); awake = ember-glowing cracks, burning eyes, torn bat wings spread, long needle-toothed jaw opens.
- Dev preview: `one-block/dev/v54a.html?cells=id:evo:pose,...&night=1&face=1&ry=…` (poses rest / walk / inflate / charge / stone / attack). Pictures `docs/pics/ob54-monster-*.png`.
## v54d (2027-01-01): 😱 Breath Behind, Rat Mimicer, Stone-Lurker, Antlerfiend redesign (kid, Issue #41: "the breathe behind is ugly as hell, the rat mimic can get some help", "stone lurker is ugly", "antlerfiend is soo ugly")
- New builders in `one-block/src/horrorModels54d.js` (`HORROR54D_BUILDERS`, checked first in `buildMonster`); same ids, stats, AI inputs (`reveal`, `burst`, `crawl`, `attack`, `alert`, `lookYaw/Pitch`), heights and hit boxes about the same. Each has `model.rig`; the EVO forms (`evoFormsA.js` antlerfiend / breathBehind, `evoFormsB.js` stoneLurker / ratMimic) now find their bones by name. `evoWarp.js`: Breath Behind keeps the long-arm warp but no neck warp (the new model already has a long neck); Antlerfiend paths unchanged (legs = root children 0/1). `horrorModels54b.js` now exports `spike`, `beam`, `tris`, `grime`, `tear`.
- 🫁 Breath Behind (2.4 m): gaunt, too-tall, hunched grey thing; a huge barrel rib cage (bone ribs over a dark wet hollow, a cold pale glow inside) that HEAVES with each breath (faster when close); a long 2-part neck bending forward over you; small skull with empty black sockets and pinprick eyes; the face is mostly a wide, always-agape wet mouth (shiny Phong, grey-mauve, never red): many long flat teeth, a tongue, strings of spit that stretch, fog puffs (grey sprites) on every breath out. Long arms to its knees.
- 🐀 Rat Mimicer: disguise = little brown rat (legs baked into the body, it scurries). Reveal 0 → 1: the rat stretches up, shudders, and a 2.7 m rat-thing unfolds out of it: a long bare rat skull (side sockets with red glowing eyes + 2 more in front, long yellow incisors, chattering jaw, torn ears, whiskers), a bony 5-vertebra spine that GROWS longer and hunches as it unfolds (spikes + ribs poking through mangy fur), 3-bone arms whose elbows/wrists unfold during the reveal (the extra joint bends the wrong way), 3-joint digitigrade legs, long ringed tail.
- 🪨 Stone-Lurker (4.6 m): tilted boulders bound by roots, hanging moss and dangling roots, glowing zig-zag fissures with eyes in the cracks; the head is sunk between boulder shoulders: heavy brow with 6 eyes in a crack, a huge glowing fissure MAW (radial glow texture, rock-shard teeth) that gapes on `burst` / attack; rubble chunks keep falling off (lots during `burst`, arms thrown up).
- 🦌 Antlerfiend (3.2 m): gaunt deer-skull creature: huge branching antlers (6 tines each, rags hanging off), bare skull with a dark nasal cavity, glowing eyes deep in its sockets, a jaw that drops WIDE when it screams (now and then while hunting + on attack, head thrown back, cold glow in the throat); ragged fur mane over a visible rib cage, long thin limbs, split hooves, long claws; `crawl` = on all fours, jerky gallop.
- Dev preview: `one-block/dev/v54d.html?cells=id:evo:pose:reveal,...&night=1&yaw=…&head=<radius>&hy=…` (poses rest / walk / attack / alert / crawl / burst). Pictures: `docs/pics/ob54d-before.png`, `ob54d-monsters-{day,night}.png`, `ob54d-faces(-night).png`, `ob54d-stonelurker-face.png`, `ob54d-rat-reveal.png`, `ob54d-evo.png`.
## v54c (2027-01-01): ✨ class powers remade S tier (kid, Issue #41: "their powers ability is very ugly and it looks like a F tier class", "the new classes are trash")
- **Effects kit** `one-block/src/powerFx.js`: pooled glow particles (one additive `Points` system with a soft round sprite shader + one smoke system, 1600 / 500 max, fewer on low graphics), flat ring shockwaves, fresnel sphere waves, ground decals (scorch + glowing cracks), camera-facing ribbons with a white-hot core (lightning bolts with branches `K.bolt`, claw slashes), edge-glow material (`edgeMaterial`, works instanced), light-beam material, 2 pooled flash PointLights (1 on low; added once and kept "visible" at intensity 0 so no shader recompiles), screen tints (one soft fade per cast, never strobing) + held vignettes. Everything timed goes through `K.track()` and is disposed when it ends; particle positions are relative to the render origin `RO`.
- **The 6 v53 powers** live in `one-block/src/powersV54.js` (`createV53Powers`, same API + `hud()`, `cast()`, `dmgMul()`); numbers `CLASS_POWERS` (balance.js):

| Power | Looks like now | Numbers (old → new) |
|---|---|---|
| 🧭 Pulse Scan | sonar ring + scan-line sphere rolls out; each ore / chest lights up as a glowing outline (through walls) when the wave reaches it, chests get a golden light beam, monsters get red outlines for 8 s; sonar ping + chimes | cd 40→30, 20→30 s, radius 24→36, height 16→24, max 48→120, new monster ping |
| 🧪 Splash Brew | a glass flask with glowing liquid is thrown where you aim, smashes into droplets, glass bits, coloured vapour, splash ring, bubbling puddle; you get the potion (aura ring + spiralling bubbles) | cd 45→32, 25→30 s, splash 90 dmg r 5.5 + 3 s slow; potions stronger (Swift 1.5 speed, Might ×1.6 gun ×2 melee, Iron 0.45, Mending +10 hp + 1 hp / 1.5 s, Haste 2.2 break 0.55 reload) |
| 🕰️ Time Dome | golden clock face (ticks, gear ring, runes, slow hands) spreads over the ground under a blue scan-line dome; slowed monsters wear a spinning clock glyph + slow motes; blue haze on screen while you are inside; slowing-down tick-tock + deep bell | cd 30→26, 6→9 s, radius 16→20, slow 0.3→0.12, a *zone*: monsters walking in are slowed too, attacks delayed, +30 % damage taken |
| 🐺 Spirit Wolf | glowing edge-lit wolf (chest, mane, spine, jaw that bites, 2-joint legs, 3-part tail) rises from a light swirl with a howl, gallops, pounces in an arc, claw-slash streaks, ghost trail + paw prints + its own light, fades into sparks | cd 40→32, 14→22 s, speed 10→13, bite 22→55 every 0.7 s, new pounce 85, reach 7→9 |
| 🛡️ Aegis Wall | hexagon shield builds up cell by cell (shader: hex grid, shimmer, scan line, bright rim), curved ends, 2 spinning crystal pylons; BASH knocks monsters in front back; ripples + zap where monsters touch; shatters into shards at the end | cd 35→28, 10→15 s, 7×3.4→10×4.5 m, bash 60 + knock 4, touch 10 / 0.45 s |
| ⚡ Thunderstrike | charge crackle, storm cloud + spinning sigil, then a branching bolt from the sky, one bright flash, chain bolts, shockwaves, sparks, embers, smoke, scorch with glowing cracks, camera shake, thunder + rumble; 4 s storm field zaps monsters inside | cd 25→18, dmg 170→280, radius 5→7, new chain ×4 (140), field 35 / 0.5 s, stun 1.5 s |

- **v27 powers upgraded too**: 👻 Phantom dash (sphere wave, ring of wisps, lavender trail while phased, whoosh), 🔦 Watchman (visible soft light cone + dust motes, "dazzled" sparkle on monsters), 🦇 Bloodhound (glowing hunter's-mark sprites, wounded ones pulse), 🧨 Demolitions (small orange blast ring + embers on splash hits, throttled).
- **HUD** (`classPowers.js` `showHud`): round class icon with a conic cooldown sweep, big countdown number, key badge, power name, status line ("READY" / "Recharging… 12s" / "Wall up · 9s") and a bar for active time; breathing glow ring when ready. Sits left of the hotbar (so toasts in the middle stay clear), above it on narrow screens.
- Sounds (audio.js, synth): stormCharge, thunder, arcZap, shieldUp/Hit/Bash, shatter, spiritHowl, wolfBite, spiritFade, timeStop/Resume, potionThrow/Smash, brewUp, sonarPing, revealChime, phantomWhoosh, beamOn, blastPop.
- Only `monsters.list` is ever hit (never you, animals, villagers, helpers). VR: right stick click still presses `KEY.ability`.
- Tests: `game.dev.classPowers.cast()` (uses the power now, ignores cooldown), `game.dev.classPowers.v53.state()` (incl. `fx` counts). Pictures `docs/pics/ob54-power-*.png` (day + night).

## Trailer (2027-01-01): 🎬 release trailer for Jan 9th (kid, Issue #41: "make a game trailer … releases jan 9th", "extend it to 45-55sec", "GAME PLAY MODES AND SIGHTING OF SOME OF THE SCARIEST ONES EACH CLASS HAS A LOOK")
- Video: `docs/trailer/one-block-trailer.mp4` (1080p30, H.264 + AAC, about 55 s), poster `docs/trailer/one-block-trailer-poster.png`, stills `docs/trailer/frames/`. Public copy `public/one-block/trailer.mp4` → https://afreakydapizza.github.io/animal-rescue-game/one-block/trailer.mp4
- Order: the One Block → Hub → night platforms → Wild World village + lush cave → Cinderdeep → defences → guns + attachments → guards → Creative → "BUT AT NIGHT..." monster sightings (Window Watcher, Knocker, Breath Behind, Stiltskull, Antlerfiend, Mimic reveal, GIGANTIC, Blood Moon, EVO) → all 19 classes line-up + 5 v54c powers → quiet → reveal → title → "JANUARY 9TH". No blood, no strobe, the scare is a short reveal.
- Made from real game renders: `docs/trailer/tools/` (`shots.py` shot scripts driving the dev server with a virtual clock + free camera in headless Chrome, `harness.py`, `page.js` puppets; `edl.py` edit list; `music.py` original numpy soundtrack synced to the cuts; `compose.py` grade + captions + cards + ffmpeg). Frames go to `OB_SHOTS` (not in git). WSL tip: GPU (`OB_GPU=1`, d3d12) for most shots with a persistent Chrome profile (shader cache); SwiftShader (`OB_GPU=0`) only for the Cinderdeep (GPU hangs there, SwiftShader crashes on the island scenes).
