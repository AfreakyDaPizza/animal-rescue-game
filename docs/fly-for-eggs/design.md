# 🥚🪽 Fly for Eggs（小朋友設計原稿，Issue #41，2026-12-17）

小朋友嘅原文（唔好改；改動記喺下面「決定」）：

> 
> ok wait actually no i dont want a ragdoll game, i want hmm maybe fly for eggs 3d game ? This idea seems fun, so you fly for eggs you fly to cloud biomes and each Wing upgrade to 10 levels ( level 1 wood, level2 stone, level 3 steel, level4 iron, level 5 gold, level 6 diamond, level 7 wildlife (diamond naturely look), level 8 molten, level 9 doom (green, yellow aura with diamond steel wrapped with nature vines around its wings ), level 10 arch-platnium ( blue aurora whole new wing redesign doom steel around the wings the feathers are animated ) so you each fly upgrade makes you jump higher 1x - 2x etc and more jump counts (starts at 8)  and then the map will be a circle and there will be a plot and the shop for wings and a trampoline and a weight( you get fat to drop faster) that can upgrade to prehistoric ( in animal rescue same levels ) so it isnt like each second your jump increases its like a bar and youll neeed to fill it up to get 5 jump power every fulled bar ( each level has a maximum)  so in the middle will be the egg thing so the first biome is forest as you can see the gaurdian which is a tree lion so there will be 8 clouds there until you can reach to the next biome so the higher clouds that egg is the rarer it gets (rarity : common, uncommon, rare, epic, legendary, and mythic ) so the eggs are yours to set the money and the egg look and the pet look (you can use the animal rescue pets dw) so the weight thingy looks like a restaurant and there will be save stall, sell pets stall, and a skin shop stall ( can use ranger skins) and then sfirst biome max rarity is epic, second biome dusty dunes Pyramid pharoph boss max rarity legendary 10 clouds , 3rd biome the hollow boss is mushroom warden max rarity legendary 15 clouds, 4th biome abyissal heights boss leviathan max rarity legendary 18 clouds, 5th biome frosty peaks boss is grand yeti max rarity mythic 21 clouds, 6th biome Molten Hell boss is lava colosiousis max rarity mythic 21 clouds, 6th biome toxic waste land boss toxic dragon max rarity is mythic 30 clouds. The biomes have cool decorations and each biome has a max egg spawn limit 1st biome 5 2nd 7 3rd 8 4th 9 5th 10 6th 11. and each biomes cloud will be further and further with decorations from the sky and when you stay in a biome your jump counts repleneshes by 1 every 20 seconds, next place eggs in your plot and they have to take time to grow thats when you upgrade your plot ( upgrade to level 10 the designs you make like level 1 wood plot etc) it gives you faster hatching time and more pet slots note the best pet in the game in the last biome makes 1 dec/s so think of the prices, next the hud has to be good including the Profile the same design and features as in animal rescue the see hatching time and pets button, the index, the quests, the hide pets, the make you slower button, the AP which is basically the same as the animal rescue one the same password but different admin powers, the mute sound button, the idk button? next you set the bosses recomended drop speed and the next biomes required jump power so when you steal an egg jump down and the boss will chase youy DOWN and then every 15 minutes will be an mutation event hold out your pets in you new inventory and it might get hit with the mutation, there is gold, diamond, windy, giant, blizzard, cosmic, zen, hacked, inferno mutations and a index rewards like plot skins and ranger skins and at the start add a tutorial and a cutscene so you were caught by krampus and placed into a machine and you suddenly teleport in this game and each mutation event makes the whole map change and the border looks like grassy hills when normal but change during events and also further you go up you'll notice the sky will change color and the clouds will change shaps and falling obstacles will come and add animations for all pets + ranger walking flying etc and also make the hud look nice and you can add a random player named gunner and when interacting he'll will say help me ... we are stuck in an alternive universe

> actually no repo — just make the game and send the link（13:53Z）

## 決定（技術）
- 唔開新 repo：放喺 animal-rescue-game 入面 `fly-for-eggs/`（Vite 多頁），網址 https://afreakydapizza.github.io/animal-rescue-game/fly-for-eggs/
- 借用 Animal Rescue 嘅寵物模型（`src/animalModels.js` 等）、護林員皮膚、HUD 樣式。
- 存檔 localStorage 用自己嘅 key（`fly-for-eggs-*`），唔好同 Animal Rescue 撞。
- 分階段做，每階段做完即刻玩到。
- `src/state.js`（Animal Rescue）：Fly for Eggs 頁設 `globalThis.__FFE_PAGE`，佢就唔讀／唔寫 Animal Rescue 存檔（借模型會間接 import 佢）。
- 檔案：`fly-for-eggs/src/`：`main.js`（主 loop）、`hub.js`（圓形 Hub + 攤位）、`forest.js`（Biome 1 雲、蛋）、`boss.js` + `treeLion.js`、`player.js`（跳、重量、鏡頭）、`wings.js`（10 級翼）、`plot.js`（地塊、孵蛋）、`eggs.js`、`ui.js`（HUD + 面板 + AP）、`intro.js`（Krampus 開場）、`tutorial.js`、`sky.js`、`input.js`（鍵盤／手機搖桿）。
- **全部數值喺 `fly-for-eggs/src/data/balance.js`**（小朋友可以喺 GitHub 改）；邊隻蛋孵邊隻寵物喺 `data/pets.js`。
- 測試：dev console `ffe.*`（例如 `ffe.act('apMoney', 1e6)`、`ffe.teleport(x, y, z)`、`ffe.spawnEgg(7, 'Epic')`）。

## 小朋友 2026-12-17 答覆 + 新要求（Issue #41 留言）
- Molten Hell = 第 6 區，**25 朵雲**；Toxic Wasteland = 第 7 區，**30 朵雲**。
- 新稀有度 **Eternal**（Mythic 上面），淨係 Toxic Wasteland 有；最勁寵物 = Toxic Eternal = **2.5 Ud/s**（2.5e36）。Mythic 低過佢（Toxic Mythic = 1 Ud/s）。
- Quests 俾 **🎟️ Skin Tickets**，Skin Shop 用 Tickets 買護林員皮膚。
- 要靚啲嘅地塊 + 招牌 + 圍欄（「wheres the fences?」）。
- 🌗 日夜每 2.5 分鐘（跟真實時鐘 12:00:00 → 12:02:30 → 12:05:00…），每次轉雲上嘅蛋全部換過；HUD 有「Eggs refresh in m:ss」。

## 決定（數值，小朋友可以改；2026-12-17 第 2 階段重新計過）
- 錢：寵物 $/s = 生態區基本錢 × 稀有度倍數 × 大細（0.85–1.25）。生態區基本錢：Forest 5、Dunes 1M、Hollow 300B、Abyssal 70Qa、Frosty 20Sx、Molten 4Oc、Toxic 1Dc；稀有度：Common ×1、Uncommon ×3、Rare ×9、Epic ×30、Legendary ×120、Mythic ×1000、**Eternal ×2500** → Toxic Eternal = **2.5 Ud/s**。
- 孵蛋：Common 15 秒、Uncommon 30、Rare 60、Epic 2 分、Legendary 4 分、Mythic 7 分、Eternal 10 分（× 地塊倍數）。賣寵物 = 30 秒嘅錢。
- 價錢跟新錢數改晒（翼 Lv4 75M、Lv5 8T … Lv10 500Ud；重量、地塊一樣），全部喺 `balance.js`。
- 🏜️ Dusty Dunes：10 朵雲（135 → 293 米）、最多 7 隻蛋、最高 Legendary、要 ⚡250；Pyramid Pharaoh 追 30 米/秒 → 推介重量 Lv5 Neon。
- 🍄 The Hollow：15 朵雲（325 → 677 米，越上越疏）、最多 8 隻蛋、最高 Legendary、要 ⚡520；Mushroom Warden 追 36 米/秒 → 推介重量 Lv7 Molten。
- 閘：喺每區最頂嗰朵雲上面 12 米，自己一朵細雲；未夠 Jump Power = 光頂擋住；開咗嘅閘雲 = 休息站（企上去補滿跳，我哋加嘅，小朋友唔鍾意可以喺 `GATE_REFILL` 閂）。
- 🌊 Abyssal Heights：18 朵雲（710 → 1091 米）、9 隻蛋、最高 Legendary、要 ⚡850；Leviathan 42 米/秒 → 推介 Lv9 Sci-Fi。
- 🏔️ Frosty Peaks：21 朵雲（1124 → 1577 米）、10 隻蛋、最高 Mythic、要 ⚡1250；Grand Yeti 48 米/秒 → 推介 Lv11 Celebrity。
- 🌋 Molten Hell：25 朵雲（1610 → 2160 米）、11 隻蛋、最高 Mythic、要 ⚡1700；Lava Colossus 54 米/秒 → 推介 Lv13 Luminous。
- ☢️ Toxic Wasteland：30 朵雲（2193 → 2901 米）、12 隻蛋、Mythic + **Eternal**（最高嗰幾朵雲 2%）、要 ⚡2300；Toxic Dragon 60 米/秒 → 推介 Lv15 Astral。
- ☄️ 天上跌落嚟嘅障礙物：140 米以上先有（每區自己一款：沙石、發光菇、海膽、冰柱、火流星、毒桶），越高越密（每秒 0.12 個 + 每 1000 米 +0.35），先閃紅色警告光柱 1.1 秒先跌；打中 = 彈開、暈 0.8 秒、少 1 次跳（唔會跌咗隻蛋）。數值 `OBSTACLE_*`。
- 🍔 重量 v2（小朋友 2026-12-18：「the weight restaurant is the same as the trampoline feature you have to grind eating」）：企喺餐廳門口 🧺 野餐墊上自動食嘢（每 0.8 秒一啖，手拎食物舉去口邊），每啖 bar +0.25 × 嗰級食速，滿一條 = +4 kg；買嘅重量等級（Basic → Prehistoric Age）= 最重幾多 kg（68 → 490 kg）。跌速跟而家幾重：20 米/秒 ×（1 + (kg − 40) ÷ 100），490 kg = 110 米/秒。Boss 牌寫要幾多 kg（Forest 66、Dunes 91、Hollow 121、Abyssal 151、Frosty 181、Molten 212、Toxic 241）。HUD 有重量 bar。數值 `WEIGHT_*`、`KG_PER_FALL`、`BITE_*`。舊存檔：買過嘅等級直接當食飽。
- 🥚 地塊 v2（小朋友 2026-12-18）：拎住蛋行入地塊，面前見到半透明預覽（綠 = 放得、紅 = 太近／滿咗），撳 E 就放喺嗰度；喺門口撳 E = 自動揾位。地塊等級 = 最多幾多隻蛋／寵物。寵物成個地塊周圍行，間中行去隻蛋度，撞到就爬上蛋頂、做招牌動作 + 吼一聲，再跳返落嚟（8–14 秒冷卻）。地塊泥地而家行得上去（以前當咗牆）。
- ⬆️ 升級牌（小朋友 2026-12-18：「where is the sign to upgrade the trampoline and the restaurant」）：彈床同餐廳隔籬各一塊大牌（而家幾級、下一級、幾錢，撳 E 升級）；🤸 彈床都有 16 級（同重量一樣名，Basic → Prehistoric Age），每彈一下 bar ×1 → ×6.25（`TRAMPS`、`TRAMP_COSTS`）；彈床框／軟墊／彈床面、餐廳屋頂／邊、牌框跟等級換色（`TIER_COLORS`，Lv5+ 發光）。
- ⚖️ 蛋重量（小朋友：「THERE IS EGG KG BTW」）：每隻蛋隨機 kg = 稀有度基本（Common 2 … Eternal 120）×（1 + 0.6 × 第幾區）× 0.6–1.6；孵出嚟嘅寵物一樣重，越重越大隻（0.8–1.4）同錢多啲（×0.8–1.6）。拎蛋提示、HUD、地塊字牌、Pets／Bag 面板、Index（最重紀錄）都有 kg。舊蛋／寵物自動補返 kg。數值 `EGG_KG`、`EGG_KG_BIOME`、`KG_MONEY_*`。
- 🐛 2026-12-18 修：① 鏡頭轉唔到 —— 以前 `'ontouchstart' in window` 都當手機（有輕觸芒嘅手提電腦／Chromebook = 撳畫面唔會鎖滑鼠、又冇拖嘅方法），而且電腦淨係得「鎖滑鼠」一個方法；而家主要係手指先當手機，滑鼠永遠用得：撳一下鎖滑鼠、或者撳住（左／右掣）拖都轉到，手指拖都得。② AP 開咗 Index —— AP 面板程式錯（Jump Power 掣個 list 寫錯）→ 面板整唔到，留住上一個面板（Index）嘅內容；修好 + 以後面板出錯會顯示錯誤唔會留舊嘢；Quests 面板都有同類錯（已修）。③ 雲上跳當咗半空跳 —— 雲嘅棉花大過「企得到」嘅範圍（0.86 R），企喺雲邊其實係跌緊／半空，跳就用一次 Jumps；而家雲 1.2 R 都企得，加 coyote time 0.12 秒 + 跳 buffer 0.15 秒；撳完 HUD 掣唔再留 focus（Space 唔會再撳到個掣）。④ 📋 Profile = Animal Rescue My Stats 一樣（`profile.js`，CSS 由 AR panels.css 抄嚟 `profile.css`）：護林員相、數值卡、升級、最賺錢寵物、Bosses、⚙️ Settings、🧹 Reset（問兩次）。
- 🎮 HUD v3（小朋友 2026-12-21：「make the HUD better … only the jump power and weight … bar shows up in the middle bottom」）：左上 💰 錢膠囊（錢、$/s、🎟️）；左下貨幣盒淨係 ⚡ Jump Power 同 ⚖️ Weight（數 + 翼／重量級 + 跌速），上面一條 🦘 跳數；儲 bar 平時收埋，喺彈床彈緊／野餐墊食緊先喺正中下面出大 bar（動畫填、滿咗閃、MAX 提示），走開 1.6 秒淡出；高度（米）搬咗入右邊高度計。手機：全部排喺左上一條直行，大 bar 喺 JUMP 掣上面。
- 🌟 變異活動（第 4 階段）：跟真實時鐘每 15 分鐘（:00、:15、:30、:45）開 3 分鐘，輪住：GOLD ×2、WINDY ×1.5、DIAMOND ×3、BLIZZARD ×2.5、ZEN ×3、INFERNO ×3.5、GIANT ×2（大 1.7 倍）、HACKED ×4、COSMIC ×5（幾款疊埋 = 加埋）。🎒 Bag 揸住寵物（✋ Hold），每 5 秒一道光，35% 中。寵物外觀借用 Animal Rescue 變異特效（godfall／starfall／frozen／cosmic／aurora／alien／fire），WINDY 自己整風圈。活動期間天、霧、粒子、草山邊、地面全部變色（Giant = 草山同樹變高）。數值 `MUTATIONS`、`EVENT_*`。
- 📖 Index 獎勵（第 5 階段）：孵到 5／10／20…100 種唔同寵物 → 🎨 地塊皮膚（Flower Meadow、Sandy Oasis、Coral Reef、Frost Field、Lava Bed、Galaxy Garden）同 👕 Animal Rescue 特別護林員皮膚（Tamer、Elf、Snowman、Rune Knight、Cosmic Meteor、Frostfall Champion）。數值 `INDEX_MILESTONES`、`PLOT_SKINS`。
- 📜 每日 Quests：每日 4 個（偷蛋、孵蛋、逃脫 Boss、Rare 蛋、彈床、去頂雲、雲 5、賣寵物），每個 2–4 張 🎟️，做晒加 3 張；皮膚 3、5、7 … 29 張。
- 跳：每跳高度 =（2.4 米 + Jump Power × 0.06）× 翼倍數；地下跳唔使次數，半空跳用 1 次；喺生態區每 20 秒 +1，返 Hub 地下補滿。
- 彈床：每彈一下 bar +0.25 × 翼嘅 train；滿 bar = +5 Jump Power（去到翼嘅上限為止）。
- 翼 Lv1–10：倍數 1 → 2.5、跳 8 → 20 次、Jump Power 上限 60 → 3,500、價錢 0 / 1.5K / 40K / 30M / 800B / 50Qa / 3Sx / 200Sp / 15No / 500Dc。
- 重量 Lv1–16（Basic → Prehistoric Age，名同 Animal Rescue 跑步機一樣）：每級跌快 15%（20 → 65 米/秒）。
- 地塊 Lv1–10（Wood → Arch-Platinum）：3 → 12 個位、孵蛋時間 ×1 → ×0.3。
- Forest：8 朵雲（12 → 103 米）、最多 5 隻蛋、最高 Epic；Tree Lion 追落嚟 25 米/秒 → 推介重量 Lv3 Iron Steel（26 米/秒）。下一區 Dusty Dunes 要 250 Jump Power（閘鎖住）。

## 🐉🪙 小朋友 2027-01-01（Issue #41）：「add 2 new biomes one is dragon peaks and the second is dragon midas new rarity divine there is 3 new levels for trampoline and restuarant and the restaurant upgrade getting bigger each upgrade」
- 🐉 **Dragon Peaks**（第 8 區，`dragonPeaks.js`）：32 朵雲（Toxic 頂 +33 米 → 約 3790 米）、最多 13 隻蛋、要 ⚡2850、錢基本 2.5e38（Dd）；雲頂 = 倒轉尖石山（積雪平台），有石尖、龍巢、龍骨、插地發光龍鱗、畀風吹彎嘅松樹、風旗；遠處一圈雪頂大山 + 浮空石；粉紫黃昏天；風粒子。Boss 🌩️ **Stormcrag Wyvern**（`peakWyvern.js`，兩腳大翼飛龍、閃電裂紋鱗、水晶背脊、吼 = 閃電 + 風圈）追落嚟 80 米/秒 → 推介 341 kg。障礙物：有雪帽嘅尖石 + 龍鱗。
- 🪙 **Dragon Midas**（第 9 區，`dragonMidas.js`）：35 朵金雲（約 3820 → 4700 米）、最多 14 隻蛋、要 ⚡3400、錢基本 6e43（Td）；白雲石台 + 金邊、倒轉金幣山、金柱、開咗蓋嘅寶箱、金葉樹、寶石、金杯、金幣疊；遠處浮空大金幣、金環、寶藏小島；金光天；金色閃粒。Boss 🪙 **Aurelion the Midas Dragon**（`midasDragon.js`，四腳金龍、紅寶石背脊 + 尾、金皇冠、行過跌金幣）96 米/秒 → 推介 421 kg。障礙物：大金幣。
- 兩隻 Boss 共用 `dragonBossRig.js`（canvas 鱗片紋理、兩節翼、頸／尾一節節、每個轉軸焊埋）。
- 🐾 29 隻原創寵物（`dragonPets.js`，方塊風：drake／wyvern／lizard／griffin／serpent／beetle／golem 七款身形 + 每隻自己顏色、角、水晶、皇冠；每個轉軸焊埋，`noMerge`）：Peaks 14 隻（Pebble Drakeling … Celestial Skywyrm）、Midas 15 隻（Coin Beetle … Divine Midas Dragon、Halo Goldwyrm）。名單 `data/pets.js`。Profile 圖用 emoji（唔喺 Animal Rescue 名單）。
- ✨ **Divine** 稀有度（Eternal 上面）：錢 ×10000、孵 15 分鐘、蛋 250 kg 基本；顏色 #fff3b0 白金；Peaks 頂雲 0.5%、Midas 頂雲 2%（`PEAKS_ODDS`／`MIDAS_ODDS`）。最勁 = Midas Divine = 6e47 = 600 Qad/s。蛋有金光環 + 細天使翼 + 金星花紋；寵物有光環、天使翼、閃粒；孵化 = 金光柱 + 光環擴散 + 閃粒（`divineBurst`）+ 金白閃光大字（`#banner.divine`，4.5 秒，其他孵化字唔會蓋住）；Index／Pets 卡金邊發光。數字縮寫加咗 Qad、Qid、Sxd、Spd。
- 🤸🍔 彈床同餐廳多 3 級（Lv17 Dragon Scale、Lv18 Midas Gold、Lv19 Divine）：彈床 5e39／2e44／5e47，bar ×8／×10／×13（`TRAMP_FILL_TOP`）；重量 6e39／3e44／8e47，上限 518／546／574 kg（跌 116／121／127 米/秒）。彈床每級自己外觀：Lv17 發光龍鱗圈 + 兩個石龍頭、Lv18 金柱 + 金幣邊 + 紅寶石、Lv19 浮空光環 + 天使翼 + 光柱。
- 🍔 **餐廳每一級都大啲**（`hub.js` `setLevel`）：屋闊／深 ×1 → ×1.5（`RESTAURANT_SCALE`，前門唔郁，向後大）、每 4 級加一層樓（`RESTAURANT_FLOORS`，最多 5 層，一層比一層細），大漢堡喺最頂；Lv17 屋頂龍石像、Lv18 金圓頂、Lv19 光環 + 光柱；外面枱櫈固定（唔撞升級牌）；🧺 野餐墊（食嘢區）2.4 → 3.6 米（`MAT_RADIUS`），慢慢移去遠離地塊嗰邊，Lv5／10／15 多啲食物，Lv7／14 多裝飾墊；撞牆用 3×3 細方塊跟住斜咗嘅屋。
- AP：⚡ 2850／3400、錢 +1e39／1e45／1e48、574 kg、🐉／🪙 Legendary–Divine 蛋（`apEgg` 可以 `Rarity:biome`）。測試：`ffe.petModel(name, h)`、`ffe.PETS`。
- 舊存檔：冇改 key，新欄位都係計出嚟（等級 17–19 要買先有）。圖：`docs/pics/ffe-dragon-*.png`。

## 🐉🎆 小朋友 2027-01-01（Issue #41）：「admin abuse to ... the fly for eggs and there will be the new 2027 mutation and the fireworks mutation and the dragons mutation for both animal games … the fly game will have the fly event where you follow the dragon dodge obstacles and get cool stuff including new pets and stuff」
- 🐉 **Fly Event**（`flyEvent.js`，數值 `FLY_*` 喺 `balance.js`）：跟真實時鐘**每個鐘 :20 開 10 分鐘**（唔撞 🌟 變異活動 :00／:15／:30／:45 嗰 3 分鐘）。活動開緊：原創新年龍（`nyDragon.js`：紅金鱗一節節 InstancedMesh、玉綠鬃毛、金角、大眼、長鬚，34 節）喺 Hub 上面兜圈。喺 Hub 地下撳 **E**（附近冇其他嘢）或者撳頂嘅 **🐉 FLY 膠囊** → 跟住條龍飛一圈（約 2.6 km、80 秒，半徑 103–147 米圍住雲柱兜 3 個圈，有高有低）：自動向前飛 32 米/秒，W／Space 上、S／Shift 落、A／D 左右（手機：搖桿 + JUMP）；穿過龍留低嘅光圈 = 🧧 Dragon Token（每 8 個一個 🌟 金圈 = 5；連擊 5／10／20 = ×2／×3／×5，穿唔到 = 連擊斷）；障礙物喺兩個圈中間：🎆 煙花（紅色圓圈警告，柔和呼吸唔閃，你到之前喺前面爆）、🏮 燈籠（一兩個浮喺度）、☄️ 跌落嚟嘅石（紅色直光柱）→ 撞到少 1 ❤️（3 個）、連擊斷、彈開、1.6 秒唔會再中；冇晒 ❤️ = 跌返 Hub（🧧 照留）。飛完一圈：+25 🧧、冇撞過再 +25、🎁 Dragon Chest（50% +30 🧧、30% 🏮 Lantern Egg、20% 隨機變異 Charm），出結果卡 → 返 Hub。飛緊唔會有生態區障礙物、閘光頂唔擋、教學停。存 `state.flyStats`。
- 🧧 **Dragon Shop**（K 掣 / 右上 🧧 掣，`nyShop.js` + `ui.js` `dragon` 面板）：🧧 永遠留住。🏮 Lantern Egg 60（Common 32% … Divine 0.3%）、🐉 Dragon Egg 450（Legendary 62／Mythic 28／Eternal 8.5／Divine 1.5%）、✨ Divine Dragon Egg 3000、🎇 Fireworks Charm 120、🎆 2027 Charm 220、🐉 Dragon Charm 400、🧧 Lucky Money（×2 錢 10 分鐘）80、🍀 Egg Luck（雲上 Rare 或以上 ×2，10 分鐘）120（`DRAGON_SHOP`、`NY_EGG_ODDS`）。蛋入 🎒 背包（紅金燈籠花紋，Bag 寫「🏮 Festival」），放地塊照孵。Charm 用喺 ✋ 手上嘅寵物。
- 🏮 **15 隻原創節日寵物**（`nyPets.js`，用 `dragonPets.js` 方塊身形；名單 `data/pets.js` 嘅 `festival`）：Lantern Newt、Firecracker Gecko、Red Envelope Drakeling、Dumpling Wyrmling、Paper Lantern Wyvern、Fortune Beetle、Sparkler Griffin、Lion Dance Drake、Firework Wyvern、Jade Cloud Serpent、Midnight Countdown Drake、Confetti Golem、Aurora Festival Serpent、✨ Celestial New Year Dragon、✨ Dawn of 2027 Drake。錢 = 買蛋嗰陣你開咗最高嗰區嘅錢 × 稀有度 × 重量 × 1.5（`NY_PET_BONUS`），所以幾時買都有用。Index 最底「🏮 Dragon Festival」一組（計入總數）。
- 🎆🎇🐉 **3 隻新變異**（`MUTATIONS` 加 `special: true`、`ny:`；特效 `nyAuras.js`，Fly for Eggs 自己整，Settings 收變異特效都收埋）：🎇 FIREWORKS ×4.5（身邊輪流爆細煙花）、🎆 2027 ×6（頭頂金色「2027」字 + 金閃粒）、🐉 DRAGON ×8（紅金細龍圍住打圈飛）。唔入每 15 分鐘輪替，淨係 Dragon Shop Charm、Dragon Chest、📢 Admin Abuse 天氣（天同地圖變色；Fireworks／2027 天氣天上會放煙花 `fireworks.js`）。
- ⏱️ **Boosts**（`boosts.js`）：`state.nyBoosts`（商店買，有時間）+ Admin Abuse 劇本（唔存）；money（Hub 收錢）、luck／divine（`biomes.js` 出蛋機會）、tokens（🧧）；同種相乘。
- 📢 **Admin Abuse**（`adminAbuse.js`，同 Animal Rescue 一樣做法）：逢**星期日**第一次入遊戲開 30 分鐘劇本，每個存檔自己計（`state.aa = { key, start, date, done }`，reload 繼續，同日唔再開）。頂有「📢 ADMIN ABUSE · mm:ss」膠囊、🍕 Afreaky 講嘢框、右邊開緊嘅加成。**2027-01-03 劇本**：0:11 🍀 Luck ×2（5 分）+ 💰 Money ×2（10 分）→ 0:33 🎇 Fireworks 天氣 3 分 → 3:44 送 🐉 Dragon Egg → 4:10 🐉 Dragon Fly Frenzy（🧧 ×2，8 分）→ 12:20 🎆 2027 天氣 + ✨ Divine ×3（10 分）→ 15:34 送 🎆 2027 Charm → 16:05 🐉 Dragon 天氣 → 19:20 Luck ×3 → 20:00 Fly Frenzy（🧧 ×3，5 分）→ 25:12 送 ✨ Divine Dragon Egg → 26:00 🎆 大結局（煙花 show + 2027 天氣 + Money ×3 + Luck ×3 到完）。之後嘅星期日用返最近一份（`AA_SCRIPTS`）；`AA_EXTRA_DAYS` 可以加其他日子。
- AP：🐉 開／停 Fly Event、🚀 即刻飛、+🧧、俾手上寵物 3 隻新變異、📢 Admin Abuse（開始 / +1 分 / +5 分 / 停 / 重設）。測試：`ffe.fly.force(秒)`、`ffe.fly.start()`、`ffe.fly.skip(米)`、`ffe.fly.end()`、`ffe.aa.start()`／`skip(秒)`／`status()`、`ffe.useCharm(id)`。
- 舊存檔：冇改 key，新欄位（`dragonTokens`、`nyCharms`、`nyBoosts`、`flyStats`、`aa`）自動補 0；舊蛋冇 `pool` = 普通蛋。圖：`docs/pics/ffe-ny-*.png`。

## 分階段
**第 5 階段（2026-12-17 完成）**：📖 Index（每區每個稀有度，見過／未見過）+ 獎勵（地塊皮膚、護林員皮膚，Index 撳 Claim；地塊面板揀皮膚）；動畫：地塊寵物會行嚟行去、識飛嘅浮喺上面；護林員半空再跳轉一圈、跌得快張開雙手（skydive）、落地蹲一下、跌緊翼都拍。
**第 4 階段（2026-12-17 完成）**：🌟 每 15 分鐘變異活動（9 款）+ 🎒 Bag（地塊 ↔ 背包、收蛋、✋ Hold 寵物）+ 成個地圖跟活動變樣 + HUD 倒數 + AP 開任何活動。
**第 3 階段（2026-12-17 完成）**：🌊 Abyssal Heights（天上深海：珊瑚、海草、貝殼珍珠、沉船、發光水母、氣泡；Leviathan 海蛇）、🏔️ Frosty Peaks（雪島、冰崖冰柱、雪松、冰晶、雪屋、雪人、浮冰、冰山；Grand Yeti）、🌋 Molten Hell（玄武岩、熔岩池、細火山、黑曜石、燒焦樹、浮空火山；Lava Colossus）、☢️ Toxic Wasteland（生鏽桶、毒水池、喉管、警告牌、浮空廢鐵；Toxic Dragon，有 Eternal）；每區天空顏色唔同；☄️ 跌落嚟嘅障礙物；夜晚 Hub 暗好多 + 10 支燈柱著燈；Boss 牌連柱一齊轉。
**第 2 階段（2026-12-17 完成）**：🏜️ Dusty Dunes（沙色扁雲、沙丘島、棕櫚樹、仙人掌、細金字塔、斷柱、沙獅石像、綠洲、浮石、浮空金字塔島、沙捲粒子、金黃天空；Pyramid Pharaoh）+ 🍄 The Hollow（紫藍暗雲、青苔島、發光大菇、空心樹樁、水晶、發光藤、浮空菇島、孢子粒子；Mushroom Warden）；閘要 Jump Power；每隻 Boss 自己推介重量牌、追落 Hub、捉到搶返隻蛋；沙漠／森林寵物（Animal Rescue Catch & Tame + 魔法王國寵物）；🌗 日夜 + 換蛋；📜 每日 Quests + 🎟️ Skin Tickets；Eternal 稀有度 + 錢重新計；靚啲嘅地塊（圍欄、拱門招牌、草邊、石仔路）+ Hub 白色木欄；⚡ 每區焊埋、離遠嘅區收埋。
**第 1 階段（2026-12-17 完成）**：開場短片（Krampus 捉你入機器 → 傳送）+ 開始畫面 + 教學；圓形 Hub（草山邊、孵蛋場、地塊、翼店、彈床、🍔 重量餐廳、💾 存檔、💰 賣寵物、👕 皮膚店、Gunner「help me… we are stuck in an alternate universe」）；跳 + 半空跳次數 + Jump Power bar；10 級翼（背脊見到，高級會發光、Lv10 羽毛會郁）；Biome 1 Forest + Tree Lion；孵蛋 → Animal Rescue 寵物賺錢；升級翼／重量／地塊；HUD（Profile、Pets、Index、Quests（淨係睇進度）、Hide pets、Slow me、Sound、AP、Help）；越高天空顏色越唔同；自動存檔；手機搖桿。
**之後（等小朋友講）**：更多 Quest 款、多人？、每區寵物多啲、Boss 打得返？

## 要問小朋友
- Toxic Wasteland 嘅「最多幾多隻蛋」原稿冇講，暫定 12。
- HUD「the idk button?」：暫時做咗 ❔ Help（控制說明），想要其他功能可以改。
- 閘雲補滿跳（休息站）係我哋加嘅：鍾唔鍾意？

## 🐉☄️ 1 月 9 號 Wings + Trail（Issue #41，2027-01-01）

小朋友：「new wings new trail in rescue and fly」。同 Animal Rescue 一對（樣共用 `src/celestialWings.js`、`src/cometTrail.js`）。

- 🪽 **Lv11 Aurora Dragon**（×2.8 跳、23 次、⚡ 4,500、彈床 ×22、$40Td）同 **Lv12 Celestial Dragon**（×3.2、26 次、⚡ 6,000、×30、$300Qd）：`data/balance.js` `WINGS`（`update: true`）；`wings.js` Lv11／12 用 `buildCelestialWings('aurora'|'celestial')`，換翼會 dispose。翼店櫃枱右邊擺住 Lv12。
- ✨ **Starlight Comet Trail**（$5Tr，淨係靚）：`FFE_TRAILS`；喺 🪽 Wing Shop 最底「✨ Trails」買／Wear／除；飛／跳嘅時候由背脊後面拖住（`fly-for-eggs/src/wingsUpdate.js`）。存檔 `state.trails`、`state.trail`。
- 📅 `WINGS_UPDATE_DATE = '2027-01-09'`（本地日期）；之前翼店 Lv11／12 同 Trail 寫「🔒 Coming January 9th」。`state.wingsUpdateEarly` = 提早開。
- 🛠️ AP →「🐉☄️ Wings + Trail update」：Open early／Follow the date／Give + wear Lv12 wings & ☄️ trail／Wear Lv11／Trail off。
- Console：`ffe.wingsUpdate.open() / lock() / status() / giveAll() / wear(11|12) / trail(true|false) / shop()`。
- **v2（2027-01-01，小朋友：「THE WINGS DONT FOLD IN FLY GAME AND IT LOOKS LIKE THE REST」）**：Lv11／12 地上真係摺埋（`src/celestialWings.js` `FOLD`：指骨收埋、手踭摺、變窄窄 V 字貼背脊），跳起約 0.4 秒打開；Lv11 大 1.2 倍、Lv12 大 1.38 倍（`wings.js` `CUSTOM_SCALE`），Lv12 背後有轉緊嘅 💫 星環 → 同 Lv1–10 一眼分得出。圖 `docs/pics/wings2-ffe-*.png`。
- 圖：`docs/pics/wings-ffe-*.png`。
