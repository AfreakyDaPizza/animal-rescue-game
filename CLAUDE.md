# 瀕危動物救援遊戲（Animal Rescue Game）

家長（廣東話）同小朋友一齊開發嘅 3D 教育遊戲。設計原稿：`docs/design-prompt.md`（小朋友嘅設計，唔好改原稿；改動另開新版本）。

## 同用戶合作
- 回覆語言：2026-10-11 小朋友要求用英文回覆（簡單英文）；家長要求先轉返廣東話。之前：用廣東話回覆；遊戲內文字預設英文（原稿係英文），除非用戶另外要求。
- 呢個係小朋友嘅項目：解釋要淺白、一步一步，每步做完可以即刻玩到／睇到先做下一步。
- 設計決定（玩法、數值、美術）屬於小朋友，拎唔定就問；技術做法（引擎、檔案結構、寫法）由我建議兼解釋原因。
- 主題係「借／救援」唔係偷：文字、名稱、動畫都要配合保育同適齡。

## 狀態
- 2026-10-10：開目錄，只有設計原稿。
- 2026-10-10：揀咗**網頁 Three.js**（Vite + 普通 JavaScript），單人，localStorage 存檔。開發計劃見 `docs/plan.md`，

- 2026-10-10：第 1 步完成（⊥ 地圖、圍牆、WASD 行路）。
- 2026-10-10：第 2 步完成 + 小朋友要求：第一身視角（滑鼠轉頭）、地圖縮細、生態區裝飾、夜晚倒數、My Stats 面板（P 掣）。Speed/IQ/錢已經存落 localStorage。
- 2026-10-10：第 3 步完成：Biome 1 隨機出 1 隻動物（熊貓／兩種象／黑犀牛有 3D 模型），E 借，抱返 Hub = 救援（rescued+1、入圖鑑、放入 `state.borrowed` 等繁殖機）+ 知識卡。30 隻動物資料喺 `src/data/animals.js`（status 係 IUCN 實況，有啲唔係瀕危，照實寫）。
- 2026-10-10：小朋友一次過要晒：做咗第 4–8、10 步 + 快捷欄 + 地圖放大（Hub 80×36、生態區 24×50）。5 個 Boss（會追）、障礙物 + 問答（停住遊戲）、學生桌、升級牌（越升越型）、5 部繁殖機、有圍欄地塊、圖鑑（I 掣）、30 隻動物 3D 模型。決定同數值見 `docs/plan.md`。
- 2026-10-10：小朋友試玩後改：Hub 縮細（60×26）、Blocky（Roblox）美術風格（動物／Boss／樹全部重做，有走路動畫）、牌重畫（`src/signs.js`）、Boss 要求牌、Boss 只追抱住佢動物嘅人、問答頭 0.8 秒唔收掣（防止逃走時亂撳跳過咗題目）、頭頂顯示 $/s、題目加到 92 條（有填充題）、天空漸變 + 柔和影。下一步：第 9 步稀有度、第 11 步教學關，或者小朋友試玩後嘅修改。

- 2026-10-11：又一大輪（全部決定記喺 `docs/plan.md`「小朋友已經決定咗」）：重量 kg 影響收入、稀有度、夜晚落閘、Biome 6 Mining Mountain、每區 +2 隻（共 50 隻）、地塊位 8→18、Equip Best／Unequip／Sell、開場動畫、聲效、跑步機短片、升級外觀 Heavenly／Luminous／Mountain Magical（Lv14 MAX）。效能：唔郁嘅裝飾用 `bakeStatic`（`src/world.js`）焊埋，裝飾可以行穿。
- 小朋友會喺我做緊嘢時不斷加新要求、改主意（例如地圖大細、水池）；每次照做，記低喺 plan.md。
- 2026-10-11：加跳（空白鍵 + 地心吸力，`src/player.js`）同石台系統（`platforms`／`groundAt`，`src/world.js`）；Biome 6 改做大三角形山，動物喺山頂；障礙物可以沿 z 郁同跟住山嘅高度。
- 2026-10-11：背景音樂 + 聲效加大（`src/sound.js`）、Bloom 發光（`main.js` 用 EffectComposer）、Index 加跑步機／學生桌分頁、頭 20 隻動物重做（`src/animals20.js` + `src/modelKit.js`，優先過 `animalModels.js` 嘅舊款）。
- 2026-10-11 13:19：臨時部署去 NAS（Unraid nas.home）俾小朋友玩：http://nas.home:8097 （192.168.71.18:8097）。busybox 容器 `animal-rescue-temp`（--rm），72 小時後（約 2026-10-14 13:19）自動停機兼刪 `/mnt/user/appdata/animal-rescue-temp/www`。NAS 重開機會提早消失。更新：`npx vite build` 再 rsync `dist/` 去嗰個 www。
- 2026-10-11：自動畫質（G 掣手動）、Boss 追出生態區直到 Hub、跑步機／學生桌 14 級每級一款（`TIERS` 喺 `src/hub.js`），升級加貴。
- 2026-10-11：鏡頭改用自己寫嘅 `MouseLook`（`src/player.js`，過濾 Chrome pointer-lock 嘅假大跳）、跑步機／學生桌 15 級、地塊皮膚（`PLOT_SKINS`）、Boss 光環。
- 2026-10-11：繁殖機 3 級升級（`MACHINE_LEVELS`，`state.machineLevel`；記錄存 `total`）、夜晚 10 倍速（`hub.night`）、Astral 特效重做。
- 2026-10-11：Lv14/15 同繁殖機 Mountain Magic 加強、其他升級 +10%；其餘 30 隻動物重做（`src/animals30.js`，用 `animals20.js` export 嘅 beast/swimmer/bird）；Index 加 Machines 分頁；Frozen/Molten/Sci-Fi/Celebrity 加特效。
- 2026-10-11：教學關（`src/tutorial.js`，`state.tutorialStep/tutorialDone`）、寵物大細跟重量（`kgScale` 喺 `src/data/animals.js`）、地塊唔再縮細大動物。
- 2026-10-11：日夜跟真實時鐘（`dayNight.offset` 測試用）、隨機活動（`src/events.js`，`boost` 俾 hub/animals 讀；console `game.forceEvent('giant'|'rare'|'frenzy'|'training')`）。
- 2026-10-11：繁殖機 Lv4 La Combination（機記錄有 `second`；寵物有 `sizeMul`；`collectPet` 回傳 list）。
- 2026-10-11：Biome 6 山後秘密拉桿（`LEVER` 喺 `src/biomes.js`，`state.leverReadyAt`）。
- 2026-10-11：野生動物用 seed 固定（`spawnAnimal(..., { seed, sizeMul })`、`dayCycle`），巨型 `sizeMul` 一路帶到寵物；Giant Pets 改 ×3；拉桿 1 秒冷卻。
- 2026-10-11：拉桿秘密活動 BIG PET FRENZY（`SECRET_EVENT`）、暫停凍結世界 + 繁殖機補返暫停時間（`pausedSince`）。
- 2026-10-11：第三身（`src/thirdPerson.js`：畫面用 `thirdPerson.view`，移動仍用 `camera`；手上模型用 `removeFromParent()`）、地塊巨型寵物上限 60 米。
- 2026-10-11：滑鼠轆 = 鏡頭 zoom（`zoomCamera`，存 `animal-rescue-zoom`），快捷欄只用 1–0；頭頂寵物真實大細（`realMax`）；跑步／坐低動畫。
- 2026-10-11：Shift Lock（`MouseLook.freeMode`）、每日任務 + Skin Tokens（`src/quests.js`）、皮膚商店（`src/skins.js`，`applyRangerSkin`/`applyPetSkin`）、Hub 擴建（`state.hubLevel`，`HUB.maxZ` 跟住變，買完 reload + sessionStorage 跳開場）。
- 2026-10-13：上咗 GitHub（**Public**，小朋友要求公開）：https://github.com/AfreakyDaPizza/animal-rescue-game ，repo 屬小朋友帳號，家長 `gavinc2025` 係 collaborator（呢部機 SSH key 用家長帳號 push）。
- 2026-10-14：GitHub Pages 自動部署（`.github/workflows/deploy.yml`，push 上 `main` 就更新）：https://afreakydapizza.github.io/animal-rescue-game/ 。`vite.config.js` 用 `base: './'`。
- 2026-10-15：小朋友用 GitHub Issue 提要求（教咗佢：Issues → New issue；`curl` GitHub API 讀，repo 係 public 唔使登入）。Issue #1：圓形大 Hub（`src/hubShape.js`／`src/hubPark.js`）、新開場動畫（`src/intro.js`，Owner 喺 `src/owner.js`）、取消 Expand Hub。其餘項目同小朋友答案記喺 `docs/plan.md`「GitHub Issue #1」。
- 2026-10-15（下晝）：Hub 分區 + Magic Library + Sell Stall（`src/hubBuildings.js`）、電影感開場、Boss 彈飛返 Hub、刪拉桿、山樓梯、Biome 2 沙灘（`TRASH` 執垃圾）+ Captain Oil Spill、生態區 42×62。每做完一部分就 push 上 main（自動部署）。

- 2026-10-15（夜）：Issue #2（BUG 02 + IDEA 01）：修咗吊床 Owner 反轉（`lieOnHammock` 改仰瞓，commit 72c0785，Refs #2）。Issue 留咗 checklist 同兩條問題（Arctic Smeltdown／Smugglers Compound 點 redesign；2.5 分鐘前變 dawn 係咪指黃昏）。未做：25 隻寵物開閘 → Laboratory → 四隻手 Mutated Scientist Poacher Boss（無人機、腐化動物、傳送門 Boss、紅框拍手、Solar Energy Capsule×4）→ 結局動畫＋黑幕字；閘外海灘睇流星＋秘密結局「THE COLLAB」。
- 2026-10-15（夜）：Issue #2 續：小朋友話 Biome 4、5「very ugly」要重做 texture 同設計 → 新檔 `src/biomeArt.js`（canvas 像素紋理、`tiledBox` 按尺寸鋪 UV；`arcticV2`／`smugglersV2`；`biomeFloorTexture` 俾 world.js 地板用）。Arctic：冰川懸崖、融冰海浮冰、雪松、雪屋、研究站、北極光；Smuggler's：瀝青路線、貨倉、貨櫃、鐵絲網＋鐵蒺藜、FRAGILE 木箱、開咗門嘅空籠、警告桶、瞭望塔探射燈。黃昏：`daynight.js` 入夜前 `DUSK_START`=150 秒變橙→深紅紫（commit 8924db0）。biomes.js 舊 `arctic`／`smugglers` 函數已冇用。
- 2026-10-15（深夜）：Issue #2 大功能 Laboratory + Boss（commit 641a68c、218e4f7、5f7299c、2d210f7，Refs #2）。小朋友中途改咗幾次，最後流程：Magic Library 後面**秘密紅色掣**（`RED_BUTTON`）→ 開門動畫 → 綠色箭咀去 Hub 底大門外嘅**未來感 Laboratory**（`src/lab.js`，位置喺 `src/labShape.js`）→ Biome 6 山後面執**鎚仔**（`state.hasHammer`，快捷欄第 1 格）打爛 4 個玻璃艙，**或者**交 3 隻 Legendary（會由 Index 刪走）→ 傳送門開 → 入**圓形 Boss Arena**（z = 320，只可以經傳送門去）打 **Mutated Scientist Poacher**（`src/labBoss.js`，Dr. Scramble 款 mech；無人機、腐化動物 30 秒變灰、傳送門 Boss 1 分鐘、紅框跟住你 3 秒先拍）→ 攰咗帶佢拍 4 個 Solar Energy Capsule → 結局動畫（`src/labScenes.js` + `src/movie.js`）+ $1000 + 黑幕字。打中扣心（5 個），冇晒或者行出口就返實驗室、成場重來。數值喺 `balance.js` 嘅 `LAB_*`。測試：`game.lab.*`（見 plan.md）。未做：閘外海灘流星、秘密結局「THE COLLAB」。

- 2026-10-21：Issue #8：帳號系統（`src/account.js` + `src/boot.js` 入口；Firebase 用戶名＋密碼、假 email `@players.animal-rescue.invalid`；Firestore `saves/{uid}`，規則 `firestore.rules`；**`src/firebaseConfig.js` 未填 = 冇登入**，等家長開 Firebase 項目）、Shop Street 💾 Save Stall（`buildSaveStall`）、Hub 地板重做（`src/hubFloor.js`）、載入畫面模組（`src/loading.js`，主題 nature/halloween/ghost）。Candy Corn／墳場升級／Soul Town／送魚竿：等小朋友喺 Issue #8 答。

- 2026-10-21（下晝）：Issue #9 + #8 答案：活動每 15 分鐘、Training No Mercy 60 秒；Halloween Boss 重做 + 野生 Legendary/Mythic/Eternal 機會 ×0.5（`HALLOWEEN_WILD_TOP_RARITY_MULT`）；吸塵機：漩渦光、進度條、被吸嘅鬼定住、光球扣 ❤️（`GHOST_HEARTS`）唔扣 Soul Dust；秘密沙灘重做（碼頭 `BEACH_PIER`、燈塔、海龜）；Halloween 地圖重做（`src/halloweenArt.js`）；釣魚 v2（`state.candyCorn` 🌽、免費 Twig Rod `state.rod`=0、魚竿用 Candy Corn 升級唔再斷、力度條 + 狂撳收線、大獎動畫；`ROD_SHOP` 搬去 z=10，以前埋咗喺石壁入面）；Echo 狗仔 + Zombified Chest 500 🌽（`src/echoShop.js`、`CHEST_PETS`，開到 Candy Corn 暫定 250–750 `ZOMBIE_CHEST_CANDY`）。未做：Discord bot 新功能、墳場升級、Soul Town（等小朋友答）。
- 2026-10-21：Issue #10 ☄️ METEORIC 活動 + 長期隕石裝飾（`src/meteorEvent.js`／`meteorDecor.js`／`meteorBoss.js`／`meteorKit.js`；`state.meteorCrystals`；`boost.meteor`）。

- 2026-10-21（夜）：Issue #10：背包（`src/inventory.js`，` 掣；Animals／Endangered／Gears；拖去快捷欄 `state.hotbar`）、Gears（`src/data/gears.js`：halloweenShard 一定中、meteoricShard、astralReroll）、新變異 meteoric x5／astral x8；隕石裝飾 + METEORIC 活動（`src/meteorEvent.js`／`meteorDecor.js`／`meteorBoss.js`，`state.meteorCrystals`）；Meteoric Shop（`src/meteorShop.js`，數值 `src/data/meteorShop.js`，Library 搬去牆邊）；控制面板重做（分頁、俾貨幣、傳送）；Halloween 數值框；手機掣細咗；釣魚線駁返竿頭 + 瞄準拋竿（`FISHING_CAST_RANGE`）。Discord：GitHub webhook secret 未設（每次跳過），NAS 冇 bot，等小朋友做。
- 2026-10-22：Echo 改做鬼魂狗（`buildEcho` 喺 `src/echoShop.js`，兩個攤位共用）；🐾 Echo's Questline（`src/questline.js` 計數／俾獎，`src/echoQuestStall.js` 攤位喺 Spawn Ruins 西北 + 面板 + 左邊追蹤器 + 完成卡 Enter 攞獎）：10 個每日連續任務 `ECHO_QUESTS`，24/10 開（`ECHO_QUESTS_OPEN_DATE`，測試 `state.echoQuestsEarly`），`state.echoQuests = { day, index, progress, claimed }`；報數 hook `questline.track(...)` 喺 fishing／halloweenEggs／phantomExpress／ghostVacuum／halloweenShards。
- 2026-10-22：每個變異一粒 Shard（`shard_<變異>` 自動由 `MUTATIONS` 整，meteoric/astral 用返 meteoricShard/astralReroll；`mutationShardType`）；Shard 圖示 + 手上 3D 水晶（`src/gearArt.js`：`gearIcon`/`gearPic`/`shardModel`，新 Gear 加 `art:` 揀樣）；控制面板 🎒 Gears 分頁（Shard ×1/×10、寶箱讀 `GEARS`、Boost 用 `adminExtras.boosts` 或 `state.boosts`、清晒）、Unlocks 加 `state.echoQuestsEarly`。
- 2026-10-22：Issue #11：🔫 武器系統 `src/weapons.js`（API 寫喺檔頭：`createWeapons`、`setZone`、`give`、`registerTarget`；數值 `src/data/weapons.js`；模型 `src/weaponModels.js`；`state.weapons`；快捷欄用 `toolFlags.weapons`）+ 🐉 Pumpkin Reaper Dragon（`src/reaperBoss.js`／`reaperModel.js`／`reaperShape.js`：大廳喺 x -1400 z -1100，每個鐘 :30 醒 10 分鐘，大屋前門入；`state.soulCandy`、`state.reaperBeatenAt`；數值 `REAPER_*`；測試 `game.reaper.*`）。`sound.js` 加咗 `addSounds`。
- 2026-10-22：Witch Castle 重做（Issue #12，`src/witchCastle.js`；hellWorld.js 叫 `buildWitchCastle`，玩法位置唔變）。

- 2026-10-22：Issue #11 + #12：🗼 Endless Witch Tower（`src/witchTower.js`；地圖 `src/towerShape.js` x -3200；殭屍模型 + 腐化外衣 `src/towerModels.js`；獎品／難度 `src/data/towerRewards.js`；數值 `TOWER_*` 喺 balance.js）。塔門 `setWitchTowerEntry` → 揀 Easy/Medium/Hard 面板（`extraPanels.tower`）；`state.towerBest`、`towerBestByMode`、`towerStats`；🎒 袋（離開 = 全部，暈低 = `TOWER_KO_KEEP`）、5 層一次里程碑即刻俾；控制台 Teleport 分頁有入塔 + 跳層；測試 `game.tower.*`。塔入面唔行雷（`halloweenWorld.js`）。

- 2026-10-22（夜）：Issue #11/#12 全部上網：Pumpkin Reaper Dragon（`src/reaperBoss.js`，每個鐘 :30 醒 10 分鐘，鬼屋門口有倒數）、魔法武器（`src/weapons.js` API、`src/weaponModels.js`；家長同意改名：AK-47→Soul Blaster、手槍→Candy Pistol；被污染動物係「淨化」唔係殺）、World 2 Hell（`src/hellWorld.js`／`src/witchCastle.js`、`src/worldExpedition.js`，5 粒 `state.soulCandy` 解鎖）、無限女巫塔（`src/witchTower.js`，Easy/Medium/Hard，獎勵表 `src/data/towerRewards.js`）、惡魔獎勵（`src/demonicRewards.js`）、Index「✨ Special Pets」分頁、自動存檔每秒 + 5 份自動備份（控制面板 Safety）。小朋友 2026-10-22 唔見咗存檔（原因未知，問咗）。

- 2026-10-23：Issue #14（12/15/16）：Eclipse 片段播完冇擺返玩家（卡喺 Hub 牆外）已修，Eclipse 返嚟但 `adminOnly`（淨係控制台開得，唔入隨機時間表）；升級加價（`COST_RAMP*`、`MACHINE_LEVELS`）；Lv16 改 Prehistoric Age（`src/prehistoric.js`）；繁殖機 Lv6 ☄️ Meteoric Dragon's Lair（`meteoricChance`，機唔再出 🔥 Fire）。詳情 `docs/plan.md`「Issue #14」。

- 2026-10-23：Issue #14（城堡部分）：女巫重做（`buildWitch` 喺 `src/hellWorld.js`，攪鍋／揮手／笑三個動作；`mergePivots` 焊唔郁嘅 mesh）、城堡正門 = 返 Halloween World 傳送門（`CASTLE_PORTAL` 喺閘口；由庭園行出去先傳送）、🌳 Skill Tree（`src/skillTree.js`、數值 `src/data/skills.js`、`state.skills`、`window.__skills.mult(id)`：crit = 機會率、shield = 盾數）、🛒 Castle Shop（`src/castleShop.js`、價錢 `src/data/castleShop.js`，用 ☠️ Skele Tokens 買 Boss／護林員皮膚）。
- 2026-10-23（夜）：Issue #13 修好（吸塵機淨係鬼鎮、武器出咗戰鬥區一定收埋：`weapons.update` 要 `zones.size>0`）；Issue #14 除第 11 點（全服公告要伺服器，等家長）全部上網；賣 Zombified Chest 改做 Zonko（喪屍狗，`buildZonko`），Echo 鬼魂狗留喺 questline；Castle Shop 淨係賣 demonic 皮膚 + Demonic/Eclipse Shard + Demonic Chest（`src/data/castleShop.js`）；開場藍色閃震 bug：`dt` 第一格可以係負數 → 而家 `Math.max(0, …)`。控制面板密碼 hash 喺 `src/adminGate.js`，Q 開面板、J 開 Quests。

- 2026-10-25：🗼 Witch Tower 大更新（小朋友喺對話講）：擴充 API（新殭屍／Boss／樓層各自一個檔）、5 隻新殭屍、5 個新 Boss（Banshee Queen 係我哋揀）、9 款越高越恐怖嘅樓層、4% 跌盾、😡 Angry Spell 等 5 支新魔法武器、6 個新 Skill。詳情 `docs/plan.md`「Witch Tower 大更新」。
- 2026-11-03：變異動畫（`src/mutateFx.js`：用 Shard 全畫面短片，自己一個 WebGL 畫布，可跳過）+ ⏳ TIME 變異（`TIME_MONEY`；樣喺 `fireAura.js` 嘅 `BUILD.time`：搖搖眼貼個頭 + 時鐘光環）+ Time Shard 每 1–10 分鐘由天跌（`src/timeShard.js`，`TIME_SHARD_MIN/MAX/STAY`；測試 `game.timeShard()`）。`addFireAura` 而家會先更新上面 group 嘅 matrix。
- 2026-11-06/07：Issue #16 🤠 Catch & Tame（詳情 `docs/plan.md`「Issue #16」）：Hub 重新排位、3 個攤位、騎馬套動物小遊戲、騎寵物／Leash／Luminous God Dragon／Cowboy Boss／Tamer Ranger／TAME 變異。Index 3D 檢視器 `src/indexViewer.js`、Time Shard 追蹤牌。小朋友 2026-11-06 要求每 10 分鐘睇 GitHub。
- 2026-11-07：Issue #17（Hub／生態區）：Hub 圍欄跳得過（`addFenceLine`／`addFenceRing` 矮石台）、Boss「recommended」牌掛喺生態區大門橫樑上面（綠／紅發光）、生態區 52×86（`src/data/biomeList.js` 嘅 `BIOME_LENGTH`／`BIOME_HALF_W`）、每區 2 隻動物（seed `-2`）、Safety Zoo 圓形（`PLOT.cx/cz/r`）、鎚仔搬去 Safety Zoo 隔籬、繁殖機升級牌轉正。詳情 `docs/plan.md`「Issue #17」。

- 2026-11-07：🎬 Catch & Tame 開場短片（`src/rodeoIntro.js`，`state.rodeoIntroSeen`；揀地圖面板「🎬 Watch intro」；`game.rodeo.intro()`）。
- 2026-11-13：Issue #21 留言：Alien 升級（跑步機／學生桌 Lv18、繁殖機 Lv7、Futuristic 地塊）全部重做外觀；🐂 牧場 Bucking Bull（`src/buckingBull.js`，`BULL_*` 喺 `data/tame.js`）。Luck Machine + trails 仲未做（等小朋友答）。
- 2026-11-14：Issue #21 留言：💀 Lv19 Shadow Realm（`src/shadowRealm.js`，幽靈 boost）、🍀 Luck Machine + 8 條 Luck Trail（`src/luckMachine.js`、`src/data/luck.js`；稀有度改咗，Eternal 野生 0.2%）、🎪 牧場小遊戲每 10 分鐘輪替（`src/ranchGames.js`：Bull／Lasso Toss／Horseshoe Toss）。詳情 `docs/plan.md`。
- 2026-11-09：Issue #19 Enchanted Kingdom 地圖重做（`src/enchantedArt.js`：青苔草地、石仔路、發光小溪、青苔石崖、方塊魔法樹、螢火蟲；動物／Boss／Parkour 唔郁）；Issue #20 Issue 表格「Where in the game?」加晒新地方（Bug 表格都有）、README 加地方一覽。
- 2026-11-29：Issue #25（christmas UPDATE）第 1 階段：❄️ Biome 8 Winter Tundra，喺 Enchanted Kingdom 後面（王國後牆拆咗、皇宮拆咗，同一塊天空島 `KINGDOM_Y`；`TUNDRA_RECT` 喺 `src/world.js`）。地圖 `src/tundraArt.js`、Boss Ice Mammoth（1B／1.5B，`src/tundraBoss.js`）、8 隻寵物（`src/tundraPets.js`，寵物 `biome: 10` 因為 7–9 係 Halloween → `petBiomeOf`／`mapBiomeOf` 喺 `src/data/biomeList.js`）、冰柱／冰刺障礙物（`h.armed`）、推冰磚秘密隧道 + Fusion 封住嘅房（`src/tundraSecret.js`，`state.tundraTunnelOpen`）、39 條新題目、冬天載入／開始畫面（睇日期 `isWinterSeason`，1 月 1 號變返）。小朋友睇完 preview：錢 ×4、寵物放大、Rhino／Glaciernorath 重做、Boss 追到 Hub、瀑布動畫、修咗王國閘門後面嘅黑色方塊（舊 bug）。數值同未做嘅嘢見 `docs/plan.md`「Issue #25」。Season Pass、冬天活動等係之後嘅階段。
- 2026-11-29：Issue #25 續：📋 My Stats（`src/statsPanel.js`）、📖 Index（`src/indexPanel.js`）同 🎒 Inventory 重做（深藍磨砂玻璃，`src/panels.css`）；Stats 最底 🧹 Reset Progress（問兩次 → 先入自動備份 → 清存檔 → 有登入就上載新存檔，`src/resetProgress.js`）；⚙️ Settings：Music 開關 + Music Volume、All Sounds、✨ Mutation Effects（收埋變異特效，`setMutationFxHidden` 喺 `fireAura.js`）；🎵 音樂 v2（`src/sound.js` `TRACKS`、`main.js` `musicFor`）：每個地方一首、crossfade、12 月 Hub 播 Jingle Bells／Deck the Halls（公共領域）。測試 `game.music.force('christmas')`。詳情 `docs/plan.md`。
- 2026-11-29：Issue #25 第 3 階段 🎄 Winter Event（12 月 1–31 號自動開，`WINTER_EVENT_ON` 喺 `src/data/winter.js`；控制面板 🎉 Events →「🎄 Winter Event」Force ON 可以提早試）：雪地 Hub（`src/winterHub.js`、模型 `src/winterModels.js`）、🤠 Catch & Tame 區 12 月收埋變聖誕區（大聖誕樹 + 🎄 31 日月曆、🚂 Holly Train Station）、🎅 Santa Parade（每 :00／:30 掉禮物）、🚂 Holly Train 閃避小遊戲 + Mini Shop（每個鐘 :00 開 10 分鐘，`src/hollyTrain.js`）、🍭 Candy Canes／🌸 Snowy Petals（`src/winterCurrency.js`）、👑 Royal Chest + 8 隻新寵物（`src/winterPets.js`）、🎁 PRESENT 變異、2026／Present／Elf Ranger、🎅 Santa Boss Skin（`src/santaBossSkin.js`）、Candy Cane Trail。邏輯 `src/winterEvent.js`；測試 `game.winter.*`。數值同要問小朋友嘅嘢見 `docs/plan.md`「Issue #25 第 3 階段」。
- 2026-11-29：Issue #25 第 2 階段 ❄️ Season Pass + Seasonal Shop（同 Winter Event 一齊開，`SEASON_ON`）：右邊 ❄️ PASS 掣／J（季節開緊 Daily Quests 搬咗入 Challenges）、30 tier 免費 Pass（⭐ Season XP，每 tier 300）、每日 Challenges（舊 Quests + 冬天 Challenge）、🛒 Seasonal Shop 用 🌸 Snowy Petals（每季最多 2,000）。新變異 🏔️ TUNDRA ×4／🧊 FROZEN ×6、🐧 Penguin Chick／🦊 Arctic Fox Kit／🐙 Luminous Cthulhu（最勁寵物 ×1.5，`src/seasonPets.js`）、⛄ Snowman Ranger、🦴 Tundra Boss Skin（`src/tundraBossSkin.js`）、🏃 Frozen Treadmill／🌌 Aurora Plot skin（`src/seasonCosmetics.js`）、❄️ Snowflake／🌨️ Blizzard Trail。數值 `src/data/seasonPass.js`，邏輯 `src/seasonXp.js`／`src/seasonPass.js`；控制面板 Events 有 Season Pass 掣。詳情 `docs/plan.md`「Issue #25 第 2 階段」。
- 2026-11-29：Issue #25 🧬 FUSION：雪原秘密冰隧道盡頭個房變做 61 × 52 米冰 + 青苔大洞（`src/fusionChamber.js`）+ Fusion Altar（`src/fusionAltar.js`）：1 隻 Glaciernorath + 1 隻 Royal Skywhale → 🦖 Xenoarch Rex（`src/xenoarchRex.js`，Eternal，$1.5B–$2B/秒，數值 `src/data/fusion.js`），問兩次、保留較好嘅變異／大細、可跳過嘅 Fusion 動畫。Index／控制面板有「🧬 Fusion」組。測試 `game.fusion.*`。詳情 `docs/plan.md`「Issue #25：🧬 FUSION」。
- 2026-11-29：Issue #25 Winter Event 改良（branch `winter2`）：🎄 大聖誕樹搬去 Safety Zoo 南面 Christmas Plaza；🚂 Holly Train Station 重做（`src/hollyStation.js`：上蓋月台、車站大樓 + 鐘樓、DEPARTURES 倒數牌）+ 新火車；🎅 Santa 喺雪橇休息（`SANTA_REST`），Parade 由佢度起飛／降落、拋禮物，撳 E → 🎄 Santa's Track（`SANTA_TRACK`，每 5 份禮物一份獎）+ 4 隻新寵物（`src/winterPets2.js`）；🚂 火車小遊戲變無限（`src/hollyTrain.js`：彎路、隧道、橋、村莊交易 `TRAIN_TRADE_POOL`）；🎨 Plot Skins（`src/plotSkins.js`：7 款冬天 + 14 款 Index 獎勵）；3 款聖誕護林員皮膚會郁。詳情 `docs/plan.md`「Issue #25 第 3 階段 v2」。
- 2026-11-30：Issue #25 🎬 公告短片：拆咗舊 Kingdom 開門片；新 `src/cutscenes.js`（❄️ Tundra 開幕 → 🎄 聖誕樹亮燈 → 🚂 Holly Train 到站排隊播，🎅 第一次 Parade、🌌 第一次開 Season Pass），每段睇一次（`state.cutscenesSeen`），⏭ Skip，控制面板 Events「🎬 Cutscenes」重播，測試 `game.cutscenes.play(id)`。詳情 `docs/plan.md`「公告短片」。
- 2026-12-01：Issue #26（聖誕更新執漏）：Santa 頭頂對話泡泡（E 一句句，講完 E 開 Track）、月曆禮物重畫（24/25/31 金色）、Luminous Cthulhu v3 翼魔怪獸、3 隻聖誕老鼠（`src/xmasMice.js`）、📣 What's New 公告（`src/whatsNew.js`，`cutscenes.js` 排隊第一個 `news`）、Holly Train 手機掣唔再被遮。聖誕樹 + Santa 雪橇搬去 Hub 東南（小朋友揀 A：`WINTER_TREE` (11, 50.5) + `gateA`、`SANTA_REST` (22, 48)，南路回復原狀）。詳情 `docs/plan.md`「Issue #26」。
- 2026-12-01：Issue #27：短片改為第一次發生／行近先播（唔再一入遊戲排隊）；What's New 拆咗（公告文字貼喺 Issue 俾小朋友 copy 去 Discord）；👔 Owner 幫手（`src/ownerHelper.js`，`src/speechBubble.js`）：打贏實驗室 Boss 後自動收 Happy Machine 寵物（之後瞓 `OWNER_REST_SECONDS` 60 秒）+ 撳 E 聽升級建議。
- 2026-12-01：Issue #29（手機好卡）：`main.js` 嘅 `perfCull`：遠處 PointLight 唔計（layers）、低畫質可視距離跟霧 + 110 米外細節唔畫 + 實驗室入面細節離遠唔畫；天空 shader `.xyww`；手機預設最低畫質；修好手機頂部橫額拉長變大膠囊。詳情 `docs/plan.md`「Issue #29」。
- 2026-12-02：Issue #30（手機開禮物當機）：`src/thumbRenderer.js`：手機影細相（寵物／皮膚／商店／縮圖）借用主 renderer，唔再開新 WebGL context；月曆手機版唔用濾鏡動畫；彩紙物料 dispose。小朋友話唔好閂 Issue。
- 2026-12-02：Issue #31 📢 Admin Abuse（逢星期日 30 分鐘劇本，`src/adminAbuse.js` `AA_SCRIPTS` 按日期；`state.aa`；加成 `src/aaBoost.js`；天氣／地上禮物 `src/aaWorld.js`；☃️ Evil Snowman `src/snowBoss.js` 場地 x 2400；新寵物 Christmas Bros／Good Snowman；🌌 COSMIC 變異）、Eclipse 修好、HUD 活動牌搬右下角、控制面板新密碼要喺冰洞打。詳情 `docs/plan.md`「Issue #31」。
- 2026-12-05：Issue #33（Sunday update，分階段）：Admin Abuse 重新排時間 + 開始／完咗細字；Evil Snowman 開場短片（🍕 Afreaky + Owner）+ 新招式（震波圈、橫掃、冰刺）；Cosmic／Blossom／Spawn Luck／Eclipse 入隨機活動。其餘（RNG 機、小遊戲、Jolly Train、Yeti…）未做，詳情 `docs/plan.md`「Issue #33」。小朋友要寫實槍 → 要家長批。
- 2026-12-05：Issue #33：🎰 Santa RNG Machine（`src/santaRng.js`，E 抽／I 機會率 + 升級）；❄️ Christmas Square（Hub 東面「O=」，`XMAS_SQUARE`／`src/xmasSquare.js`，聖誕樹 + Santa 搬咗入去）；🚂 Holly Train 收咗（`HOLLY_TRAIN_ON`）。

- 2026-12-05（夜）：Issue #33 🚂 Jolly Train（:25–:50，Christmas Square 東邊，`src/bunker/jollyTrain.js`）→ ❄️ Snowy Bunker 生存模式（`src/bunker/`，分工 + API 見 `src/bunker/API.md`；自己一個 scene，`bunker.active`）：大堂（3 難度、Frozen Shop、Class Stall）、結冰城市 1/5/10 km、40 種冰怪（含 Icy Mutants）、寫實槍 + 近戰 + 配件（**家長 2026-12-05 批咗寫實槍，淨係 Bunker，目標淨係冰怪**）、Minecraft 款背包 + 合成、10 職業、🌠 AURORA 變異。`state.iceBalls`、`state.bunker`。詳情 `docs/plan.md`「Jolly Train + Snowy Bunker」。
- 2026-12-09：Issue #37：Krampus 重做（`krampusModel.js` 同 Bunker 共用）、Hub 鎖住嘅 Krampus' Dimension 傳送門（`src/krampusPortal.js`）、跑步機／學生桌 Lv20 Titan Peaks + Lv21 Starfall Heights、繁殖機 Lv8 Godfall（3 隻、⚔️ GODFALL 變異）、地塊 Lv13 Godfall、3 條新 Trail。詳情 `docs/plan.md`「Issue #37」。

- 2026-12-09：Issue #38 😈 Krampus' Dimension 第 1 階段（`src/dimension/`，API 見 `src/dimension/API.md`；自己一個 scene，同 Bunker 一樣；`dim.showing`／`dim.busy` 喺 main.js）：Hub 傳送門開咗（`isKrampusDimOpen`：`state.krampusDimEarly` 或 `KRAMPUS_DIM_OPEN_DATE`，而家 2099 = 鎖住）→ 入場動畫 → ❄️ Frozen Lab 逃走（障礙物 + 冰怪追、4 個檢查點）→ 🏘️ Snowy Village（Rud／Gunner／火車站／Wilderness = coming soon）→ ⬅ 返 Hub。存檔 `state.krampusDim`。控制面板 🎉 Events。詳情 `docs/plan.md`。

- 2026-12-09：Issue #38 第 2 階段 🤿 Krampus' Dimension 潛水：Rud（`src/dimension/dive/rud.js`）→ Rud's Dive Shop（`dive/diveShop.js`，🍭 買 Suit／Net，數值 `src/data/dive.js`）→ 跳落冰洞 → 水底（`dive/ocean.js` 喺 x +1000、`dive/dive.js`：air、深度 4 區、野生潛水寵物、🥅 捉寵物小遊戲、第一隻一定 Fisch、Icejaw 淨係 Abyss、🗝️ 秘密鑰匙 `state.krampusDim.secretKey`）。鑰匙開邊個 Fusion 等小朋友決定（`DIVE_KEY_FUSION` TODO）；Icey Heart hook = `state.krampusDim.diveBoost`。詳情 `docs/plan.md`「Issue #38 第 2 階段」。
- 2026-12-10：Issue #38 潛水 v3（小朋友：「make it 3d … biggr with parkcore … better geres」）：3D 第三身（`dive/dive.js` + `dive/diver.js` 每級 Gear 換樣）、6 個地帶大海（`dive/ocean.js`：`KEYS`、`ZONE_Z`、`ZONE_START` 🪢 去過嘅地帶可以直接落）、障礙物 `dive/obstacles.js`（金環、水母、炸彈、錨、冰刀輪、冰柱、崩隧道、地震逃走…）、Q = Dash、Gear 5 款（Suits／Tanks／Fins／Nets／Lights，`src/data/dive.js`）+ Shop 3D 轉盤。詳情 `docs/plan.md`「第 2 階段 v3」。
- 2026-12-10：Issue #38 第 3a 階段 💥 Bunker Hunt（`src/dimension/bunkerHunt/`，API 見 `src/dimension/API.md`「第 3a 階段」）：Gunner 短片（全息 Krampus + 原創 🧪 Dr Toxin，送 📡 Detector + 🪏 Shovel）→ 村月台 🚂 Holly Train 避障礙物（`S.where = 'train'`）→ 🌲 Bunker Grounds（640 米雪林 x +3000，每 30 分鐘真鐘 20 個 Bunker 換位）→ 📡 ??% → 掘 → 💥 Bunker 入面（20 款 = 10 主題 × 2，x +6000；戰利品 ⚡ Cores／💾 Chips、Boss + 小冰怪、💳 卡 → 寶庫 → 💻 面板 → 自爆 → 爆炸）。數值 `src/data/bunkerHunt.js`；存檔 `state.krampusDim.cores/chips/bounty…`；`src/bunker/fps.js` 加 `opts.groundAt`。🛒 Gunner's Shop 面板 `bunkerHunt/gunnerShopUI.js`（數據係 Part 3b `src/data/gunnerShop.js`）。詳情 `docs/plan.md`「Issue #38 第 3a 階段」。

- 2026-12-10：Issue #38 第 4 階段 🌲 THE WILDERNESS（`src/dimension/wilderness/`，數值 `src/data/wilderness.js`）：村尾閘 → 黑森林入場動畫 → 600 米冰原、🧔 Mr Survivo 送 🏏 Bat、冰怪（紅色預警、碎冰）、跌 ⚡💾🍭🌸🔥 Fire Summoner Ore → 召喚圈 5 隻 Boss（Krampus／Evil Snowman 新樣／Dr Toxin Yeti 機甲／Titan Peaks／Aurora King）→ 大獎 + 🔥 Fire Ore Gear（用途等小朋友講）。測試 `game.dim.w.*`；詳情 `docs/plan.md`「Issue #38 第 4 階段」。
- 2026-12-10：Issue #38「make it 2d for the fishing」：潛水水底改做 **2D 側面版**（Rud／Dive Shop／碼頭唔變）。`dive/ocean.js` 重寫（`floorY(x)`、`rects`、層：背景 shader + 遠山剪影 + 山坡 + 玩嘅平面 z=0 + 前景）、`dive/diver.js` 潛水員模型、`dive.js` 2D 游水 + 側面鏡頭 `dv.camera(view, dt)`（dimension.js diveFrame 叫）、新地帶大字卡、目標圈、冇 air 箭咀；秘密洞 = Abyss 盡頭大石紅光裂縫（入去黑幕先淡出）。API 見 `src/dimension/API.md`。
- 2026-12-11：Issue #38 ❄️ Ice Forge 入面（`src/runeForge.js` 駁晒；大廳 `src/runeForgeHall.js`／`runeForgeShape.js` x 2400 z -700，Ice Forge 門 E 傳送入去）：🗿 Rune Giant Forger 打鐵面板（價錢 `src/data/runeForge.js`）、🌌 Rune Sky 每個鐘 :50 五分鐘（`src/runeSky.js`：跌 🪵🟠⚙️🧱🧊 符文 `state.runes`、🔮 RUNE 變異 x2）、3 地塊／2 護林員／1 Boss 皮膚 + Rune Shard／🧲／🏮／🧰 限量 Rune Chest（`src/runeCosmetics.js`）、🗿 50 款 Mini Rune Golems（揀主符文 + 樣 = 一定係嗰隻，一次一隻跟住你，`src/runeGolems.js`、`aaBoost.js golemMult`）、🔨 Sacrifice Anvil（寵物「返大自然」問兩次 → 🏏 Frost Slap Bat／🏏 Rune Bonk Bat／🧤 Frost Fling Glove／🪢 Leash，`src/sacrificeGear.js`；每樣最多 1 個 = `GEARS[x].unique`，Leash 全遊戲最多 1 條）。詳情 `docs/plan.md`「Issue #38 Ice Forge：Rune 階段」。
- 2026-12-11：Issue #38「make the golems look better … forge golem and the hammer … like the godfall stuff」：🗿 Golem 模型 v2（`src/golemModels.js`：`makeRig` 關節 + 每種物料焊埋，每隻 ≤ 40 mesh；10 個樣唔同剪影、物料細節、眨眼／行路／拍翼／符文石轉；id／加成冇改）；🗿 Rune Giant v2（`src/runeGiant.js`：金皇冠、背後破碎符文光環、IK 手臂揸住大鎚真係打中鐵砧上面嘅鐵錠）+ 新符文鐵砧／衝擊波／爐火（`runeForgeHall.js`）；大廳高 16 → 19。

## 點樣玩／開發
- **團隊流程（2026-10-15）**：小朋友喺 GitHub 開 Issue（範本喺 `.github/ISSUE_TEMPLATE/`，規則喺 `CONTRIBUTING.md`，英文）；我哋做完 commit 寫 `Fixes #編號` 再 push 上 main（自動部署）。有問題就喺 Issue 留言問小朋友（`gh`，裝咗喺 `~/.local/bin`）。小朋友會自己喺 GitHub 網頁改 `src/data/balance.js` 嘅數值，所以**開工前先 `git pull origin main`**。
- `npm run dev` → 瀏覽器開 http://localhost:5180（固定 5180，因為 5173 俾另一個項目用緊）。
- 地圖尺寸喺 `src/world.js` 頂部；-z 係「上」（生態區方向）。暫定數值一覽見 `docs/plan.md`。
- 開發模式 console 有 `window.game`（camera、dayNight、scene、state、hub、rescue、spawn(biome, rarity) 等）；試玩 script 可以 `#start.hidden = true` 跳過開始畫面（無頭瀏覽器鎖唔到滑鼠）。
- 試玩影相：用 Python playwright（已裝）開無畫面 Chromium，要加 `--use-angle=swiftshader` 先有 WebGL。

## 未決定
- 其他設計問題列咗喺 `docs/plan.md`「要小朋友決定嘅嘢」。
- 2026-11-29：Issue #25 🎮 玩家畫面 HUD v2（小朋友話 ugly）：新檔 `src/hud.css`（喺 index.html 最尾載入，蓋過 style/polish/startstyle/mobileui 嘅 HUD 樣；同 `panels.css` 一樣深藍磨砂玻璃 + Fredoka）。左下數值盒重排（Money 大格 + `#hud-mps` $/s、IQ／Speed 一行、細貨幣膠囊；數字 count-up 動畫、加錢飄 +$），📍 位置牌／Boost 牌跟 `--stats-h`（hud.js ResizeObserver 量），右上掣 = 圖案 + 細字 + 快捷鍵角標，左上 🎮 Controls 卡撳一下收埋（`animal-rescue-help-open`，第一次自動開 12 秒），快捷欄稀有度框（`--rc`），彈出字變膠囊 toast（幾個同時會排落去），大字公告有橫帶；冬天活動 `body.winter-event` 加雪頂。id／class 全部唔變。
