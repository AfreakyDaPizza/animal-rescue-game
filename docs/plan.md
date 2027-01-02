# 開發計劃（v1，2026-10-10）

根據 `docs/design-prompt.md`。原則：**每一步做完都可以即刻打開瀏覽器玩到／睇到**，先做下一步。

## 技術做法（已決定：網頁 Three.js）

| 項目 | 做法 | 點解 |
|---|---|---|
| 3D 引擎 | Three.js | 喺呢部機就寫得，瀏覽器打開即玩 |
| 開發工具 | Vite（`npm run dev`） | 改完 code 一儲存，瀏覽器自動更新，即刻見到效果 |
| 語言 | 普通 JavaScript（唔用 TypeScript） | 少啲規矩，小朋友都睇得明 |
| 美術 | 先用簡單方塊／圓柱（低多邊形） | 先做好玩法，之後先換靚模型 |
| 單人／多人 | 單人 | 多人要另外起伺服器，太複雜；之後真係想要先再諗 |
| 存檔 | 瀏覽器 localStorage | 唔使伺服器，關咗再開都記得進度 |

檔案結構（預計）：

```
index.html          ← 遊戲網頁
src/main.js         ← 開始遊戲、主迴圈
src/world.js        ← ⊥ 形地圖、圍牆
src/player.js       ← 公仔、移動、鏡頭
src/data/animals.js ← 30 隻動物資料（名、生態區、知識）
src/data/questions.js ← 野生動物問題
...（每一步加新檔案）
```

## 步驟

| # | 做乜 | 做完玩到乜 |
|---|---|---|
| 1 ✅ | ⊥ 形地圖 + 圍牆 + 可以行嘅公仔（WASD／方向鍵，鏡頭跟住） | 喺 Hub 同生態區通道行嚟行去，撞牆唔會跌出去 |
| 2 ✅ | 跑步機 + Speed 數值 + 畫面顯示（HUD）+ 第一身視角、夜晚倒數、My Stats 面板、生態區裝飾 | 企上跑步機 Speed 會升，行得越嚟越快 |
| 3 ✅ | 生態區 1（砍伐森林）+ 借動物 | 行入生態區 1，走近隨機動物按 E 借，帶返 Hub |
| 4 ✅ | 障礙物（垃圾、污染空氣）+ 問答 | 撞到障礙物彈出野生動物問題 |
| 5 ✅ | 5 部繁殖機 + 計時器 | 放動物入機，等倒數完就得到寵物 |
| 6 ✅ | 地塊（Plot）+ 每秒賺錢 + 跑步機升級 | 寵物放上地塊會賺錢，用錢升級跑步機 |
| 7 ✅ | 學生桌 + IQ | 練 IQ，問題變容易 |
| 8 ✅ | 動物圖鑑（Animal Index）+ 收集獎勵 | 睇到收集咗邊啲動物、知識、完成度 |
| 9 | 稀有度（Common → Mythic） | 借到嘅動物有唔同稀有度 |
| 10 ✅ | 生態區 2–5 + Boss + 每 5 分鐘夜晚重置 | 成條 ⊥ 地圖都玩得 |
| 11 ✅ | 教學關 + 快捷欄／背包 + 存檔 | 新玩家由教學開始，關咗再開記得進度 |
| 12 | 美術、聲音、打磨 | 遊戲變靚 |

## 數值（小朋友可以改）

所有遊戲數值（Boss 速度／IQ、寵物每秒賺幾多、繁殖時間、升級價錢、圖鑑獎勵、障礙物數量同速度）集中喺 **`src/data/balance.js`**。

其他：
| 數值 | 而家係 | 喺邊度改 |
|---|---|---|
| Speed → 行路速度 | 100 → 每秒 6 格；Speed 每加倍快 3 格（2,000,000 → 49 格）；Boss 都係用同一條公式 | `src/player.js` 嘅 `walkSpeed` |
| 夜晚有幾耐 | 20 秒（原稿冇講） | `src/daynight.js` 嘅 `NIGHT_LENGTH` |
| 地圖大細 | Hub 係圓形（半徑 38 米，2026-10-15），每個生態區 24 闊 × 50 長（小朋友改過幾次：太大 → BIGGER and LONGER → Hub 細返啲） | `src/world.js` 頂部 |
| 每個生態區每輪幾多隻動物 | 1 隻，入夜先換新（跟原稿） | `src/main.js` |
| 升級外觀 | Lv1 Basic → Lv3 Blue Steel → Lv5 Neon → Lv8 Golden → Lv12 Rainbow Legend | `src/hub.js` 嘅 `TIERS` |

## 小朋友已經決定咗（2026-10-10）

- 撞障礙物：遊戲停住，要答完問題先繼續；答錯 → 抱住嘅動物跑返生態區。
- Boss：**只有你借咗佢生態區嘅動物先追**（其他生態區 Boss 唔理你、行近都唔追）；你走出佢生態區佢都照追，追到 Hub 門口為止（Hub 安全）；捉到你 → 問難題，答啱 Boss 暈 3 秒，答錯冇咗隻動物。
- 美術風格：**Blocky（Roblox 款）**——動物、Boss、樹都係圓角方塊，有走路動畫。
- 每個生態區入口有 Boss 牌：要幾多 Speed／IQ、你夠唔夠、呢度寵物每秒賺幾多。
- 動物頭頂顯示名 + 每秒賺幾多錢；越遠生態區賺越多。
- 題目要有填充題（例如 Factories ____ waste ____ oceans）同「What does extinct mean?」。
- 題目：英文，9–11 歲程度。IQ 夠該生態區 Boss IQ → 刪走 1 個錯答案；夠 3 倍 → 刪 2 個。
- 快捷欄放救返嚟嘅動物同寵物，1–0／滑鼠轆揀。
- 每升級一次設施都要「變型啲」。

- 重量 = 錢：每秒賺 = 生態區底價（$1/$5/$25/$150/$1,000/$6,000）×（1 + √kg × 0.1）× 稀有度倍數。
- 稀有度（原稿機率）：Common 45%、Rare 25%、Epic 13%、Legendary 15%、Mythic 2%；Legendary／Mythic 出現會宣佈 + 彩色光柱 + 右上角方向箭咀。
- 地塊：海洋動物同雀喺地塊上面飛（小朋友話唔要水池）；Kakapo、企鵝唔識飛，喺地上行。
- 繁殖機升級（一次升晒 5 部）：Lv1 Basic → Lv2 Nature Growth（快 20%，$5,500）→ Lv3 Mountain Magic（加強後快 35%，$75,000）；
- 繁殖機 Lv4 **La Combination**（$1,000,000）：再快 30%（疊埋總共快 ~54%）、一次放 2 隻、每隻 20% 機會變 GIANT ×1.5–10（重量同收入跟住大）。
- 加強（Medium）：跑步機／學生桌 Lv14 ×1.5、Lv15 ×2；其他升級（Lv2–13、地塊、Nature Growth）貴 10%。
- 夜晚繁殖機 10 倍速。
- Frozen／Molten／Sci-Fi／Celebrity 加料：極光冰拱門霜霧；火山火球火焰黑煙；掃描光板無人機激光格電流；閃光燈彩紙金星燈牌迪士高波。
- Astral 重做：旋轉銀河、宇宙傳送門、星球軌道、流星、星雲、光柱、星空機身。
- 地塊皮膚：每升一級換一個（Grass Field → Flower Meadow → Sandy Beach → Bamboo Garden → Snowy Yard → Candy Land → Jungle → Lava Rock → Crystal Cave → Golden Palace → Rainbow Paradise）。
- Boss 型啲：發紅光眼、主題色光環、圍住轉嘅發光碎片；追你時光環變紅變大、Boss 大隻啲。
- 地塊位：8 隻起，可以升級 10 次，最多 18 隻；MY PETS 牌可以 Equip／Unequip／⭐ Equip Best／Sell（賣價 = 1 分鐘收入）。
- 夜晚：生態區入口落閘；喺入面嘅人送返 Hub，抱住嘅動物返去生態區。
- Boss Speed 要求 = 原稿 +10%；跑步機 Speed −10%；升級價錢平咗（10 × 1.9^(L−1)）。
- 升級外觀（2026-10-11 小朋友定）：每級一款，共 15 級：Basic → Starters → Iron Steel → Golden Steel → Neon → Frozen → Molten → Diamond → Sci-Fi → Hacker → Celebrity → Heavenly → Luminous → **Mountain Magic (14)** → **Astral (15, MAX)**。每部機有舞台底座 + 頭頂款式名。升級價錢 50 × 2.4^(L−1)（加貴咗）。
- Biome 6 **Mining Mountain**（Boss：Mega Digger，22,000,000 Speed），10 隻瀕危山區動物；每個原有生態區加 2 隻 → 共 50 隻。
- 開場動畫：動物玩 → Boss 用籠捉走 → 黑畫面「Save all the animals... to save the world.」（任何掣跳過）。
- 跑步機屏幕播 37 條又搞笑又真實嘅短片（題目共 165 條），企喺跑步機轆滑鼠碌片。
- 有聲效（M 開關）。
- 日夜跟真實時鐘：每個整 5 分鐘（4:00、4:05…）入夜 20 秒；計時牌顯示幾點入夜。
- 秘密拉桿：Biome 6 座山後面（經山兩邊窄路入去），撳 E 即刻開始一個隨機活動；1 秒冷卻（小朋友要求）；每次拉有 50% 機會出秘密活動 **BIG PET FRENZY**（野生動物 ×10000 大、重量 ×10000，30 秒；畫面上最大 60 米），其餘係普通隨機活動。
- 鏡頭：轆滑鼠拉近拉遠（0 = 第一身，最遠 20 米），快捷欄改用 1–0；第三身見到護林員公仔，拎住寵物會頂喺頭上（向前、真實大細：普通最大 8 米、巨型 25 米），跑步機上會跑步、學生桌會坐低寫字。
- 地塊巨型寵物畫面上限 60 米（普通寵物 7 米）。
- Shift Lock（似 Roblox）：Shift 切換鎖住／放開滑鼠；放開時見到滑鼠、右鍵拖轉鏡頭、遊戲唔暫停。
- Skin Tokens 🎟️：每日 3 個任務（Q 掣，`src/quests.js`）＋每隻新寵物（Common 1 … Mythic 10）。
- 皮膚商店攤位（Hub 右下）：護林員皮膚 7 款（Classic/Ninja/Panda/Astronaut/Knight/Golden/Rainbow）、寵物皮膚 6 款（Natural/Shadow/Golden/Neon/Galaxy/Rainbow，換晒所有寵物）。（以前有擴建 Hub：2026-10-15 取消，Hub 免費變大，買過嘅退返代幣。）
- 隱藏寵物（H 掣／頂部掣）：收埋地塊同手上嘅寵物，照樣賺錢；巨型寵物遮住 Hub 時用。
- 學生桌坐姿改正（之前手向後、沉落櫈）。
- 暫停：動物、動畫、繁殖機倒數全部停；日夜同活動時鐘跟真實時間照行（小朋友 2026-10-11 揀 A：保持跟真實時鐘）。
- F5 唔會換動物：每段 5 分鐘白天嘅動物係固定（seed），救咗嘅記喺 `state.takenSpawns`，refresh 都唔會再出。
- 隨機活動：每個真實整點／半點開始（同一時段大家都係同一個）：Giant Pets（野生動物 ×3 大（本來 ×10，太大），借返嚟入機出嚟都係巨型，每 30 秒換一批，5 分鐘）、Rare Rush（只出 Legendary／Mythic，30 秒）、Pet Frenzy（寵物錢 ×10，5 分鐘）、Training No Mercy（訓練 ×100，20 秒）。
- 背景音樂（即場合成）：Hub 開心、生態區冒險、俾 Boss 追會變緊張、夜晚柔和；聲效大聲咗。
- Index 有三個分頁：Animals／Treadmills／Student Tables，可以睇晒每個升級款式（未解鎖係灰色加鎖）。
- 「型啲」：發光效果（Bloom）、Fredoka 遊戲字款、HUD 有立體感。
- 教學關（10 步，新玩家自動開始，K 跳過）：行路 → 跑步機 → 學生桌 → 入 Biome 1 → 借動物 → 返 Hub → 放入繁殖機 → 攞寵物（教學入面 5 秒完成）→ 放上地塊 → 完成（+$100）。
- 寵物大細：真實比例（地塊入面唔再縮細，只有超過 7 米先縮），同一種動物越重越大隻（最輕 ×0.8、最重 ×1.25）。
- 50 隻動物全部重新設計：頭 20 隻 `src/animals20.js`、其餘 30 隻 `src/animals30.js`（大眼有反光、腳掌、花紋、識郁嘅耳／尾／翼）。
- 可以跳（空白鍵）：跳得過障礙物；Boss 唔識跳，你企高過 1.5 米佢捉你唔到。
- Biome 6 係一座好大嘅方塊三角形山（10 層，每層 1.3 米，要逐層跳上去），動物喺山頂出現、唔會落山；滾石由山頂前面碌落山，礦車喺山兩邊條路上落，塵埃喺山前面打橫飄；Mega Digger 喺山腳前面守。

## GitHub Issue #1（2026-10-15，小朋友喺 GitHub 開嘅）
- 小朋友揀：先做「大 Hub + 開場動畫」，其他之後做。
- ✅ Hub 變大圓形（`src/hubShape.js` 大細、`src/hubPark.js` 裝飾）：中間會噴水嘅噴水池、4 個石像（金熊貓、雲石象、金犀牛、雲石老虎）、雀仔飛圈、吊床（Owner 瞓喺度）+ 枱（杯水、pizza）、「COMING SOON」機器、遊樂場、燈柱、長櫈、花圃、一圈樹、Hub 底有大門口「ANIMAL RESCUE PARK」。繁殖機搬咗去噴水池下面（z = 40）。
- ✅ 皮膚商店冇咗「Expand Hub」：嗰啲裝飾而家 Hub 本身就有；買過嘅退返代幣。
- ✅ 新開場動畫（約 46 秒，可以跳過）：Owner 瞓吊床食 pizza → 覺得怪怪地，杯水震 → Boss 捉走動物（Owner 頭頂「!」）→ Owner 追唔到 → 手機搜尋「top tier ranger」→ Ranger 揸車由大門入嚟、握手 → 黑畫面「YOU are the ranger! Save the endangered animals to save the world. Upgrade your Treadmill and Student Table to improve!」
- 小朋友試玩後（同日）：
  - ✅ Hub 整齊啲：分區（Training Zone、入口廣場、Magic Library、Coming Soon、Breeding Lab、Owner's Garden、Playground），每區有地磚同牌，樹籬圍住噴水池；**燈柱刪走**。
  - ✅ Index 石台改做 **Magic Library**（書架、飛嚟飛去嘅書、水晶球、魔法陣；`src/hubBuildings.js`）。
  - ✅ **Sell Stall**（入口左邊，E 開；可以逐隻賣或者一次過賣晒背囊入面嘅寵物）；**Skin Shop 搬去入口右邊**。
  - ✅ 開場動畫「好似電影」：上下黑邊、鏡頭慢慢郁、對白泡泡、畫面震、轉鏡頭閃黑；Owner／Ranger 公仔有大眼、眉、面珠等細節；吉普車有防滾架、後備胎、警示燈。
  - ✅ Boss 撞到你 → 彈飛返 Hub（唔使答問題），動物走返去生態區。障礙物照舊答問題。
  - ✅ 拉桿同 BIG PET FRENZY 刪走（舊「拉桿」每日任務自動換過）。
  - ✅ Biome 6：山前面有樓梯（每級 < 0.45 米，唔使跳），企喺山上唔再減速（只係喺半空先限速）；瀑布、水池、礦洞、松樹、山頂金光圈、鷹、雪。
  - ✅ Biome 2 重做：左邊海（浪、白泡、漏油大油輪 + 黑煙 + 油污）、右邊沙灘（棕櫚樹、遮陽傘、救生員塔、沙堡、蟹、海鷗）；**執垃圾**（E，+$20，3 分鐘後再出現）。Boss 改做 **Captain Oil Spill**（揸住漏油細油輪嘅船長）。
  - ✅ 生態區大啲：42 闊 × 62 長（本來 36 × 50）。
  - 未做：畫面再靚啲、動物再型啲（要問小朋友邊啲最想改）。

## Issue #3（2026-10-17）+ Issue #2 最後一樣
- ✅ Boss Arena 大啲（半徑 26 → 40，`ARENA.r` 喺 `src/labShape.js`）；腐化動物每輪 4 → 2（`LAB_CORRUPTED_ANIMALS`）。
- ✅ 寵物皮膚每款有特效（粒子 + 會郁嘅物料，`src/skins.js` `EFFECTS`）；新皮膚 Lava 75、Frost 90、Electric 120、Diamond 150。修好 `animateSkins` 從來冇叫過嘅 bug（Rainbow 而家先識轉色）。
- ✅ 地塊寵物有稀有度光圈（Legendary／Mythic 有閃粉）。
- 等小朋友答：邊 3–5 隻寵物最悶、想點型法。
- ✅ 秘密沙灘（`src/secretBeach.js`，前院東邊，打贏 Boss 先開）：星空、流星、篝火、長櫈（E 坐低睇流星）、神秘 Ninja Ranger → 秘密結局 **THE COLLAB**（`state.collabSeen`，冇額外獎勵）。

## Issue #4（2026-10-17）
- ✅ Boss 新造型（跟小朋友張圖）：黑灰色機械人、毒綠光、綠色玻璃頭盔入面有細科學家、心口靶心眼 + 鋸齒口、生化標誌、黃黑間條手腕。
- ✅ 三個 Phase（`src/labBoss.js`，數值喺 `balance.js` `LAB_P1_HITS` 等）：P1 手拍 + 熔岩、用球棒打 12 下；P2 每 9 秒叫 1–2 個 Boss／動物、打 24 下；P3 冇球棒、佢追你，帶佢隻手拍落 Solar Capsule（1 次，小朋友可以改 `LAB_P3_CAPSULES`）。玩家唔會扣血（俾打中只係彈返起點）。
- ✅ Arena 半徑 52。
- ✅ 打贏：實驗室爆炸逃走動畫（`src/labEscape.js`）→ 見到沙灘 → 原本結局。秘密沙灘撳紅掣（開大門）就開；沙灘外面一圈棕櫚樹。
- ✅ Fuse Machine（`src/fuse.js`、`src/fusePets.js`）：`FUSE_OPEN_DATE` 2026-10-22 先開；3 隻寵物合成 1 隻：Rhinoblade／Spideron／Dunkleosteus／Puffaball／Endangered Combination。
- ✅ Biome 6 山頂嘅吊橋去到邊界牆，倒數「NEW BIOME IS COMING... In N days」（`NEW_BIOME_DATE` 2026-10-24）。

## 小朋友直接喺 Claude Code 講（2026-10-17 下晝）
- ✅ 流星雨型啲（大火流星跌落海）；結局改順序：Arena → 實驗室爆炸 → 秘密沙灘（Owner 喺度俾錢）→ 黑畫面 → 喺沙灘玩。
- ✅ 秘密沙灘搬咗去好遠（`BEACH_OFFSET` 300，唔喺實驗室隔籬），打贏 Boss 先去到：實驗室傳送門 ↔ 沙灘綠色傳送門。
- ✅ THE COLLAB：「I'm a ranger from another game!」（小朋友揀咗唔用朋友個名）。
- ✅ Issue #9 秘密沙灘重新設計（「make it more cooler」）：沙紋理 + 濕沙岸邊、shader 海浪一湧一退、白泡同夜光浮游生物、月光倒影、大月亮、銀河 + 北極光、22 粒流星；棕櫚樹會擺（InstancedMesh）、Moonlight Pier 木碼頭行得出去（`BEACH_PIER`）、燈塔轉光、潮池（海星、發光海葵）、海龜 BB 由竇爬落海、蟹仔、螢火蟲、篝火有火星同暖光、木頭凳、火把。靜態裝飾用 `bakeStatic`。
- ✅ Issue #10 METEORIC（2026-10-21）：長期裝飾 = Hub 圍牆頂同生態區山腳／山上發光藍隕石、水晶（`src/meteorDecor.js`，`bakeStatic`）+ 天上間中有藍色流星。新活動 ☄️ METEORIC（5 分鐘，大約每 6–7 個時段一次，`METEOR_CHANCE` 0.18 喺 `src/events.js`）：大藍隕石由東邊天劃過、撞落 Hub（2 個坑）同每個生態區（閃光、衝擊波、震、轟一聲、塵）→ 隕石坑、裂縫、碎石、好多顏色水晶；Boss 有裂痕＋藍水晶（`src/meteorBoss.js`）；執 ☄️ Meteoric Crystals（`state.meteorCrystals`，× `state.crystalMultiplier`），完咗全部消失（`src/meteorEvent.js`）。測試：`game.forceEvent('meteor')`。
- ✅ 外面森林 + 巨型高樹邊界；生態區牆變高山，每區唔同（`src/biomeBorders.js`）。
- ✅ 吊橋 7 米闊、跌唔落；新生態區閘門變神秘大寶庫門。
- ✅ 新升級：Royal Kingdom 地塊（+2 位、×1.5 錢）；跑步機／學生桌 Lv16 Astral King's Kingdom；繁殖機 Lv5 Dragon's Lair（×0.4 時間、一次 2 隻、答問題加速、15% Fire 變異 ×4 錢，`src/fireAura.js`）。價錢係我揀：地塊 ≈ $1.75M、Lv16 ≈ $10.6M、Dragon's Lair $15M。

## Biome 7 Enchanted Kingdom（2026-10-17）
- 小朋友揀：10 月 24 日（`NEW_BIOME_DATE`）先開；第一次行到山頂橋盡頭嘅閘門 → 開門動畫（`playKingdomReveal`，`state.kingdomSeen`）。
- 閘門後面皇家大樓梯落去；皇宮、水晶樹、浮島、天上嘅 Royal Skywhale、水晶蝴蝶、魔法符文、閃粉（`src/enchanted.js`；模型 `src/enchantedModels.js`）。
- 動物：Royal Skywhale（魔法動物，唔係真嘅，知識卡講真藍鯨）；其他動物小朋友遲啲講（會喺 GitHub 開 Issue）。
- Boss：Enchanted Royal Guardian（220M Speed／300M IQ）；障礙物：火同 essence。
- Dragon's Lair 繁殖機重新設計：龍圍住部機、蝙蝠翼、火山石拱門、金幣、玻璃罩入面有龍蛋。
- 測試：dev console `game.openKingdom()` 唔使等日期。

## 未做

- 任務／成就、每日獎勵、寵物升級、保育知識牌、Boss 戰（感化）、匯出存檔、放上網（建議清單，等小朋友揀）。

## 要小朋友決定嘅嘢（到嗰步先問都得）

- **第 6 步前**：每種動物每秒賺幾多錢？跑步機升級要幾多錢？
- **第 10 步前**：Boss 會做乜？（追玩家？守住動物？）
- **第 10 步前**：Speed 由 100 升到 2,000,000 咁大，畫面上行速點樣跟住變？（我會建議一個做法俾你揀）

## GitHub Issue #2：Laboratory + Mutated Scientist Poacher（2026-10-15）

小朋友中途改咗三次（開閘方法、傳送門、圓形 Arena、Boss 樣），以下係最後版本：

1. **開閘**：Hub 入面 Magic Library 後面有個秘密**紅色掣**（🔴 DO NOT PRESS），撳 E → 開門動畫（鐵鏈震、大鎖彈開、閘門打開、鏡頭飛過去睇實驗室）→ 地上綠色箭咀 + 畫面箭咀帶你去 Laboratory（入過一次就收埋）。未開之前閘門有鎖同牌（「Find the secret RED BUTTON」）。（本來係圖鑑 25 隻開，小朋友改咗。）
2. **Laboratory**（Hub 大門外面，南邊）：未來感實驗室——霓虹金屬地板、力場牆、全息屏幕、試管、控制台。入面有 **4 個玻璃艙**困住動物。
3. **鎚仔**：Biome 6 座山**後面**（經山兩邊窄路入去）。執咗就**永遠**喺快捷欄第 1 格（`state.hasHammer`）。拎住鎚仔行近玻璃艙撳 E／撳滑鼠 → 打爛，動物開心跳兩下就跑走。冇鎚仔會提示「You need the Hammer (found behind the mountain in Biome 6)」。
4. **傳送門開法（做到其中一樣就得）**：A. 打爛晒 4 個玻璃艙；或者 B. 喺傳送門交 3 隻 Legendary（寵物或者等繁殖嘅都得；要確認先交；佢哋會由 Index 刪走）。傳送門面板（E）會顯示兩條路。`LAB_PORTAL_BY_PODS`／`LAB_PORTAL_BY_LEGENDARY` 可以分別開關。
5. **Boss Arena**：行入傳送門 → 傳送去一個**圓形**未來感 Arena（圓形力場牆行唔出去）。一入去 Boss 就醒，開始打。南邊有綠色**出口傳送門**隨時返實驗室。
6. **Mutated Scientist Poacher**：似 Roblox「Steal an Egg」嘅 Dr. Scramble——瘋狂科學家坐喺 mech 入面（白袍、大頭、發光護目鏡、白色蓬鬆頭髮、紫手套、綠色藥水缸），**四隻機械手**有爪同霓虹燈；會喺場入面行嚟行去。每一輪招式：
   - a. 炸彈無人機（地上紅圈 = 炸彈落點）
   - b. 腐化咗嘅瀕危動物追你 30 秒，之後變灰燼（散做灰塵，冇血腥）
   - c. 傳送門出 2 個生態區 Boss 追你 1 分鐘，之後返入傳送門
   - d. 手拍：紅框**跟住你 3 秒**（小朋友加），停低之後 0.6 秒隻手拍落嚟
   - 出完晒招佢**攰**：懶散拍（大啲紅框，一樣跟住你 3 秒）→ 帶佢隻手拍落 **Solar Energy Capsule**（Arena 四圍有 4 個，攰嗰陣頭頂有黃色箭咀）。拍中一次扣一格血，樣子越嚟越殘（護目鏡裂、繃帶、冒煙、火花、頭髮燶）。拍中 4 次就贏。
7. **俾打中**（我揀，小朋友冇講）：同其他 Boss 一樣彈飛（彈返 Arena 南邊），扣 1 個心；**5 個心**（`LAB_LIVES`）冇晒 → 返實驗室，成場重來。行出口都係成場重來。傳送門開咗就一直開，可以再挑戰。
8. **結局動畫**：Boss 瞓低 → 佢啲生態區 Boss 由傳送門出嚟 → 被捉嘅瀕危動物（包括你交咗嘅 Legendary 種類）醒咗、避開啲 Boss 走 → 跑過大門 → 跑入你個地塊開心跳 → Owner 多謝你、俾你 **$1000** → 黑畫面：「You saved the endangered animals! You got paid $1000... but something's missing... the pets wanted you to stay here forever, so you decided to stay with them forever.」→ 之後照玩。
9. **存檔**：`labUnlocked`、`hasHammer`、`labPodsSmashed`、`labLegendaryGiven`、`labGivenSpecies`、`labBossDefeated`、`labRewardPaid`（$1000 只俾一次）、`labEndingSeen`。打緊嘅一場唔存（F5 重新打過）。
10. 數值全部喺 `src/data/balance.js` 嘅 `LAB_*`。
11. 我自己揀嘅（小朋友冇講）：Boss 戰「一輪」入面招式會重疊（無人機 1 秒、動物 8 秒、傳送門 16 秒、拍手一路都有），一輪大約 80 秒；Boss 手下嘅速度跟你嘅 Speed 調（唔會快過你太多）；Route B 要一次過交晒 3 隻；救出嚟嘅動物淨係動畫，唔會變寵物。
12. 以後加地方：前院（`YARD`）兩邊可以再開路（例如閘外海灘睇流星），秘密結局「THE COLLAB」未做。

測試（開發模式 console）：`game.lab.unlock()`（好似撳紅色掣）、`game.lab.open()`、`game.lab.hammer()`、`game.lab.smashAll()`、`game.lab.legendary(3)`、`game.lab.arena()`／`game.lab.start()`（直接入 Arena 開打）、`game.lab.god = true`（唔會俾打中）、`game.lab.attack('drones'|'animals'|'portal')`、`game.lab.tired()`、`game.lab.hitCapsule()`、`game.lab.ending()`、`game.lab.fight.timeScale = 3`（快轉）、`game.lab.reset()`（清晒實驗室進度）。
- ⚡ Phase 3 POD BALL（小朋友 2026-11-03）：Phase 2 打完 → 機械人爆開（碎片、火花、閃光）縮埋做有盔甲嘅大鐵波（`src/labPodBall.js` 模型／效果／畫面提示；玩法喺 `labBoss.js` 嘅 `updateBall`）。波會滾去追你，紅線警告（`LAB_POD_WINDUP`）之後衝你，撞中 = 彈飛（同其他招一樣），之後波滾返場中間先再追。畫面大字「⚡ Lead the POD BALL into the SOLAR CAPSULES!」+ 箭咀 + 地上黃色箭咀指去最近嘅 Capsule。波撞落未用嘅 Capsule → 大電（暈 `LAB_POD_STUN` 秒），電夠 `LAB_POD_CHARGE_HITS`（3）次 → 波爆開、科學家跌出嚟 → 照舊播結局。數值 `LAB_POD_*` 喺 balance.js（英文註解俾小朋友改）。測試：`game.lab.stage3()`（入 Arena + 睇變身）、`game.lab.stage3(true)`（即刻變波）、`game.lab.hitCapsule()`（電一下）；`game.lab.tired()` 而家都係跳去 Phase 3。

## 💪 Ranger Gym（小朋友 2026-10-18）
1. 小朋友再改：實驗室爆炸之後**實驗室冇咗**（`labStatus.gone`，`src/labShape.js`；`lab.building` 同佢嘅撞嘢一齊拎走），Gym 喺實驗室原位（大門向前院，z = 100）。`src/gym.js` 用「設計座標」（`GYM_LOCAL`，大門向 +x）起，成座轉 90° 搬過去（`gymToWorld`／`gymToLocal`）；世界座標 `GYM`／`GYM_DOOR`／`GYM_PORTAL` 俾 main.js、world.js 用。Gym 嘅撞嘢同彈床石台未出現就唔放入世界（`setGymPresent`）。爆炸動畫：煙最濃嗰下實驗室冇咗，Gym 由地底升上嚟，之後影 Gym 大門同前院嘅傳送門，玩完企喺 Gym 門口（`GYM_FRONT`）。
2. `GYM_OPEN_DATE = '2026-10-31'`（balance.js）先開門；之前門口有圍欄、「OPENING SOON」同倒數牌，行唔入去。
3. 門外傳送門去秘密沙灘；第一次去先播 Owner 俾錢＋流星嗰段（`state.beachFinaleSeen`；舊存檔跟 `labEndingSeen`）。實驗室傳送門一樣。
4. 入面：⚡ 4X Treadmill（每 2–4 秒 +4 × Hub 跑步機每秒）、🦘 Trampoline（自動彈，每 5 秒 +1 Jump Power，冇升級）、🧠 Brain Bench（每 3 秒 Speed + IQ 各 2 ×）、🧗 Climbing Wall of Wisdom（爬上去，每 2–4 秒 +4 × 學生桌每秒 IQ）。數值 `GYM_*`。我揀嘅：Brain Bench 同 Climbing Wall 兩部機。
5. `state.jumpPower`：每點跳高 `JUMP_POWER_HEIGHT`（0.02 米），最多計 `JUMP_POWER_MAX`（300 點 = 多 6 米）。HUD 有 🦘（有 Jump Power 先顯示），My Stats 有一行。
6. 小朋友老師話跑跑下跳會慢好多 → 取消咗半空限速（`player.js`），半空保持跑步速度。
7. 測試：`game.openGym()`（唔理日子即刻開）、`game.lab.ending()`（再睇爆炸 → Gym）。
8. 2026-10-18 小朋友：Gym 加動畫（`src/gymPoses.js`，`thirdPerson.js` 經 `gymStation` 叫 `poseGym`／第一身 `gymFirstPerson`）：⚡ 衝刺高抬腿、🦘 彈床花式（舉手／抱膝／星形跳／前空翻）、🧠 臥推（瞓喺櫈、槓鈴跟住對手 `benchBarY`）、🧗 攀石（手腳交替，到頂揮拳再滑落 `st.mode`）。新機：🥊 Punching Bag of Power（沙包每拳盪開，`GYM_BAG_*`）、🚣 Rowing Machine of Wisdom（櫈仔前後滑、拉繩、飛輪轉，`GYM_ROW_*`）。做動作時收埋手上寵物（跑步機除外）。

## Hub 重新排位（2026-10-18，小朋友：rearrange everything in the hub，揀咗「You decide」）
由上面望（-z 係生態區）：

```
                 ======= Biome 1 入口 =======
  ┌─🏃 TRAINING ZONE─┐  [入口廣場]  ┌──🛍️ SHOP STREET──┐
  │ Treadmill  Table │   出世點    │ Skin Shop  Sell   │
  └──────────────────┘   (0,14)    └───────────────────┘
  ════════════════ 路 (z=10.5) ═══════════════════════════
                                   升級牌  ┌─────────┐
   ✨ MAGIC     ══╗  ⛲ 噴水池  ╔══ 閘口 ▸ │ 🐾 PLOT │ 🐾 PETS ZONE 牌
   LIBRARY       ╚═══════════╝             └─────────┘
                 熊貓像      大象像           MY PETS 牌
  ═════════════════════ 路 (z=36) ═════════════════════════
   升級牌 [💗 BREEDING LAB：5 部繁殖機]          🧪 FUSE
   🌴 Owner's Garden（吊床）    │路│     🛝 Playground
                         ANIMAL RESCUE PARK 大門
```
- 地塊（`PLOT` 而家喺 `src/hubShape.js`）搬去噴水池右邊，閘口面向噴水池條路；MY PETS 牌喺地塊下面、面向繁殖機條路（拎完寵物行過去就見到）。
- Skin Shop、Sell Stall 搬去右上 Shop Street，面向噴水池；Fuse Machine（`FUSE_MACHINE`）搬去繁殖機右邊。
- Training Zone、Magic Library、繁殖機、Owner's Garden、Playground、大門唔郁（開場動畫同教學照用）。

## 🔐 Secret Ranger Control Panel（小朋友 2026-10-18）
- 刪咗 Biome 6 橋下面嘅紅色掣；秘密沙灘個掣（圓石後面，`CRAZY_BUTTON`）變做唯一一粒秘密掣，撳 E 打開控制台（`src/adminPanel.js`，動作喺 `main.js` 嘅 `setAdminActions`）。
- 分頁：🔮 Future（提早開 Fuse + 王國 = `state.bigButton`；提早開 Gym = `state.gymEarly`）、🐾 Pets（揀任何寵物 + 稀有度 + 巨型 + Fire/Eclipse）、📖 Index（全開）、⚡ Max（跑步機／學生桌／繁殖機／地塊 MAX，之後重新載入；錢 Speed IQ Jump Power 變超多）、🎉 Events（任何活動 + Crazy Pet Frenzy + 喺指定生態區出指定稀有度）、💾 Safety（第一次改嘢之前備份真存檔 `animal-rescue-save-v1-backup`，一撳還原）。
- 公園大閘（去實驗室）以前要撳紅掣先開；而家行到閘前面撳 E「Break the chains」就開（唔係咁就打唔到 Boss、去唔到沙灘）。
- 王國開門動畫：日期到咗（或者提早開咗）而未睇過嘅玩家，一入遊戲（開場、選裝置、教學之後）1.5 秒就自動播一次，播完返返原位；行到閘門前面就照舊即刻播 + 傳送去樓梯。

## Issue #14（小朋友 2026-10-23）：Eclipse 卡牆、升級加價、Prehistoric Age、Meteoric Dragon's Lair
- 🌑 **Eclipse 卡牆**：開場片段（`playEclipseIntro`）直接郁 `camera`（= 玩家位置），播完冇擺返，玩家留咗喺最後一個鏡頭位 (30, 60)：Hub 圍牆外面、`isWalkable` 係 false → 四邊都行唔到。修正：`startEclipseIntro`（`main.js`）開始前記低位置／高度／方向，播完（或者跳過）擺返；原位行唔到就返 Hub (0, 14)。Eclipse 活動返咗嚟但係 `adminOnly`：淨係控制台 🎉 Events 開得，唔入隨機時間表（以前嘅時間表冇變；小朋友 2026-10-18 叫刪咗佢，要唔要返入隨機活動？問小朋友）。
- 💰 **升級加價**（數值全部喺 `src/data/balance.js`）：跑步機／學生桌升去 Lv5 或以下價錢唔變；之後每級比舊價貴 `COST_RAMP` = 1.18 倍（疊住上），最多 `COST_RAMP_MAX` = 5 倍；Lv17 Inferno `INFERNO_COST` $1B → $5B。繁殖機：Nature Growth $5.5K → $10K、Mountain Magic $75K → $250K、La Combination $1M → $4M、Dragon's Lair $15M → $75M。
- 🦖 **Prehistoric Age**：Lv16 跑步機／學生桌（本來 Astral King's Kingdom）換晒外觀，等級同 x6 加成冇變：化石石頭機身（`prehistoricTexture`）、冒煙火山、蕨、巨型菇、蘇鐵、恐龍肋骨 + 頭骨、琥珀（入面有蚊）、石圍欄、恐龍腳印、會郁嘅恐龍蛋、翼龍剪影圍住飛。全部喺 `src/prehistoric.js`。
- ☄️ **Meteoric Dragon's Lair**（繁殖機 Lv6，$5B）：比 Basic 快 70%（timeFactor 0.3）、一次 2 隻、答問題加速、25% 巨型、每隻寵物 15% 機會 ☄️ METEORIC（x5 錢，`meteoricChance`）。外觀：深藍隕石龍（藍色發光眼）、岩石山洞口（洞入面有對大藍眼眨眼）、隕石水晶、藍色煙同火星、頭頂一粒拖住藍火尾嘅細隕石（`buildDragonLair('meteor')` + `addMeteorCave`，`hub.js`）。
- 🔥 繁殖機唔再出 Fire 變異（Dragon's Lair 拎走咗 `fireChance`）；本身有 Fire 嘅寵物照樣保留 x4。Index「💗 Machines」分頁顯示每級巨型 %、答問題、Meteoric %。

## 🗼 Witch Tower 大更新（小朋友 2026-10-25，喺對話度講，冇開 Issue）
- 擴充 API：`witchTower.js`「擴充 API」— 新殭屍 `src/towerZombies2.js`（模型 `towerModels2.js`）、新 Boss `src/towerBosses.js`（模型 `towerBossModels.js`）、每層地圖 `src/towerFloors.js`（貼圖 `towerFloorArt.js`）。
- 新殭屍：🦇 Bat（打散 = 附近殭屍 10 秒快 ×1.5 + 打中扣 2 ❤️）、🚩 Zombie Leader、🧛 Draculo、🎈 Zombie Balloon、💥 Zombie Cannon（數值 `TOWER_ENEMIES`）。
- 2026-10-26 小朋友：「Too many bats」→ 🦇 `weight` 2.2→0.7、加 `maxAlive: 5`（同一時間最多 5 隻蝙蝠，排隊嘅都計）。
- 5 個新 Boss（`TOWER_BOSSES`、輪住次序 `TOWER_BOSS_ORDER`）：🐗 Zombie Rider、🧹 Magical Witch（Dustlers：打中 = 塵滿畫面）、🧛 Vampiro（「blood」改做紅色吸血鬼藥水，殭屍踩到快啲）、🎃 Pumpkin Brothers（掟細佬、打散變 4 個細南瓜）、👻 Banshee Queen（第 5 個係小朋友叫我哋揀）。
- 🛡️ 任何敵人 4% 跌盾（`TOWER_SHIELD_DROP`，最多 `TOWER_SHIELD_MAX`）；😡 嬲咗嘅殭屍打朋友（`TOWER_ANGRY_DAMAGE`）。
- 9 款樓層主題，每次入塔隨機、越高越恐怖（`game.towerFloors.list()`）。
- 新武器（魔法名，同 Soul Blaster 一樣規矩）：flamethrower → 🐉 Dragon Breath、daggers → 🗡️ Spirit Daggers、molotov → 🧪 Fire Potion、rocket launcher → 🎆 Firework Launcher、😡 Angry Spell（15 秒冷卻）。
- Skill Tree 新增：🎒 Double Holster（`slots`，開局 2 支武器）、📦 Crate Finder、🔰 Shield Finder、🔥 Hot Hot Hot、⏳ Spell Master、🔋 Big Pockets。
- 測試：`game.tower.boss('vampiro')`、`game.tower.only('bat', 3)`、`game.tower.angry()`、`game.tower.shieldChance = 1`、`game.towerFloors.theme('lava', 20)`。

- 2026-11-03：Issue #15：收埋（唔係刪）Halloween 同 Meteor：`balance.js` 開關 `HALLOWEEN_ON`（Hub 傳送門 → 變返噴水池，`isHalloweenOpen` 一齊 false）、`METEOR_EVENT_ON`（METEORIC 活動 + `buildMeteorDecor`）、`METEOR_SHOP_ON`。玩家擁有嘅嘢照留。
- 2026-11-03：小朋友（對話）：收埋 Enchanted Kingdom（Biome 7）：`NEW_BIOME_ON = false`（閘門鎖住、牌寫 🔒 CLOSED；Kingdom 寵物照留）。另外做緊：Index 3D 寵物檢視器、變異動畫、⏳ Time Shard + TIME 變異。

## Issue #16 Catch & Tame（2026-11-06/07）
- 共用數值 `src/data/tame.js`（套索／笛 10 級、Special's Stall 6 樣、坐騎加速）；30 隻 Catch & Tame 動物 + 馴服數值 `src/data/tameAnimals.js`；`TAME_MONEY = 3`。
- Hub 重新排位（`src/hubShape.js`）：冇咗 Fuse Machine／遊樂場／噴水池；Safety Zoo 喺中間（閘口向北 (0,16)）；Happy Machines 左邊一行；右邊 🤠 牧場區 `TAME_AREA`：傳送門 `TAME_PORTAL` (32.4,28)、Lasso Sam、Tamer Ayden、Special's Stall（`src/tameStalls.js`，`buySpecial`）。出生點 `HUB_SPAWN` (0,9)。
- 小遊戲 `src/rodeo.js`（+ rodeoMaps/rodeoModels/rodeoShape，x=4000）：Savanna/Desert/Taiga 無限地圖、騎馬、3 ❤️、SPACE 跳 + 套索、馴服條、完場 loading 'rodeo' → 返傳送門前。測試 `game.rodeo.*`。
- `src/riding.js` 騎寵物（快捷欄 1、`state.ridePet`、`moveOpts.rideMul`）+ 🪢 Leash；`src/saddle.js`；🐉 `src/luminousDragon.js`（最好寵物 ×1.2）；🤠 `src/cowboyBossSkin.js`；🧢 Tamer Ranger（`src/rangerOutfits.js`）；TAME 變異樣 `fireAura.js` BUILD.tame。測試 `game.giveTame()`。

## Issue #17 Hub／生態區（2026-11-07）
- 🪵 Hub 圍欄跳得過：Safety Zoo 圓形圍欄同 🤠 牧場木欄唔再係一粒粒 collider，改做矮石台（`addFenceLine`／`addFenceRing` 喺 `src/world.js`，高 `FENCE_TOP` = 1.2 米）。平地行會擋住（動物、NPC 都過唔到），撳 SPACE 跳就過到，仲可以企喺圍欄頂。外面圍牆同大屋照舊實心。
- 🪧「Recommended」牌 = 每個生態區入口嘅 Boss 牌（要幾多 Speed／IQ）：由入口左邊細細塊，搬去大門橫樑上面正中間（`addBossSign`／`updateBossSigns`），大好多、發光框（夠 = 綠「✅ READY!」、唔夠 = 紅「⚠️ TRAIN MORE」+ 仲差幾多），頂上有浮動大字。大門橫樑低咗少少（5.75）。
- 🌍 生態區大咗：42×62 → **52×86**（`BIOME_LENGTH`／`BIOME_HALF_W` 喺 `src/data/biomeList.js`，world／enchanted／labShape／meteorDecor 都用）。裝飾數量跟面積加（`density`、`more`）；地面加泥地、泥路、石、樹叢、蘑菇、木堆、海草、浮木、礦燈支架；Biome 4 多一個融冰池、Biome 5 多兩個貨櫃。Biome 6 條橋接駁王國塊地嘅 0.5 米窿補返（`NEW_BIOME_ON` 開都行得入）。
- 🐾 每個生態區 2 隻野生動物（Biome 7 照舊 3 隻）：第 2 隻 seed `day{N}-b{i}-2`（第 1 隻 seed 唔變，舊 `takenSpawns`／Legendary 公告照用）；活動 `${tag}-b{i}-2`。兩隻會企開（揀離另一隻最遠嘅位）；Biome 6 山頂一左一右。
- ⭕ Safety Zoo 變圓形（小朋友：「make the plot into a circle」）：`PLOT = { cx: 0, cz: 23.5, r: 8.5, … }`（`src/hubShape.js`，`inPlotCircle`、`plotNorthZ`），閘口照舊喺北邊 (0, 15)；外面一圈圓形石路；寵物喺圓入面行；皮膚裝飾沿住個圓。
- 😊 繁殖機升級牌轉返正面（向 +x，對住一行機前面條路同 Safety Zoo）。
- 🔨 鎚仔搬咗去 Safety Zoo 隔籬（`HAMMER_SPOT` (-7.2, 15.2)，石台 + 金色光圈 + 光柱），唔再喺 Biome 6 山後面；提示字都改咗。
## Issue #17（Catch & Tame 部分，2026-11-07）
- 🚀 SPACE 跳落馬：`LASSO_LEVELS` 每級加 `height`（飛幾高，2.2→9 米）同 `fling`（向前加速，4→18 m/s）；夠高（`FLING_SLOWMO_MIN_HEIGHT` 3.5 米）喺最高點慢鏡 `FLING_SLOWMO` 0.4。上升緊淨係瞄（黃圈），開始跌先自動拋套索；飛緊再撳 SPACE = 即刻拋。鏡頭跟高、風線、頭頂轉繩圈。
- 🎵 Tamer Ranger 吹笛：`src/tamerFlute.js`（橫笛、雙手、手指、♪ 音符、柔和曲）。Hub 企定 `FLUTE_IDLE_SECONDS` 4 秒就吹（第一身右下角有支笛）；Catch & Tame 馴服緊都吹（`thirdPerson.flute.byRodeo`）。其他皮膚照舊單手細笛。
- 🐾 馴服咗嘅寵物：而家**馴服嗰下**即刻入背包 + Tame Tokens + 存檔（以前要等成個 run 完先俾：中途開背包睇唔到、閂咗 game 會冇咗）。完場結果講明喺 🎒 → 🐉 Animals。
- 🏔️ 地形（`src/rodeoMaps.js` `TERRAIN`）：跑道慢慢起伏、兩邊山丘／沙丘脊／雪山、彎彎嘅乾河床／乾溪／冰河、樹林同空地（`forestAt`）、每約 5 段一個 landmark（水氹、Kopje 石山、大猴麵包樹／綠洲、大平頂山、沙丘脊／結冰湖、大石、大樹幹）。每段自己起地面（同一條高度公式，冇接縫）；霧色 = 地平線色。`groundY(x, z)` 俾 rodeo.js 擺馬、動物、你。
- 💨 其他：動物跑過踢塵（Taiga 係雪粉）、落地「噗」一圈塵、雙色麻繩、方塊雲。
- 🎬 開場短片（Issue #14 留言 2026-11-07：「riding a horse and then seeing a lot of animals escaping from the lab. like cutscene」）：`src/rodeoIntro.js`。第一次喺傳送門撳 E（`state.rodeoIntroSeen` 未有，舊存檔都會睇一次）→ 鏡頭衝入漩渦、白光 → 大草原專用佈景（x 4000、z +3000）你騎馬飛奔 → 路邊 Research Lab 警報紅燈、道門爆開（火花、煙）→ 34 隻 Catch & Tame 動物衝出嚟喺你兩邊跑過 → 匹馬企起身、你回頭望 → 轉套索追過去 → 黑畫面「🤠 CATCH & TAME」→ 揀地圖面板。約 28 秒，撳任何掣／滑鼠跳過；完咗拆晒佈景、鏡頭返傳送門前面。揀地圖面板有「🎬 Watch intro」重播；測試 `game.rodeo.intro()`。天空：`rodeoIntro.savanna` 時 rodeo.js 每格用 Savanna 個天。
## Issue #14 留言「now make the mountain bigger」（2026-11-07）
- ⛰️ Biome 6 座山大咗：10 層 13 米 → **18 層 23.4 米**；山腳 30×34 → **42×47**（`MTN` 喺 `src/biomes.js`：`LAYERS`、`SHRINK_X` 0.85、前面每級 `SHRINK_FRONT` 1.5、後面每級 `SHRINK_BACK` 0.6 似懸崖；山頂 13×11，兩隻動物一左一右）。中間樓梯闊咗（5 米，每層 3 級，唔使跳）、樓梯口大石門。
- 🌉 條橋：王國仲係 `KINGDOM_Y` 13 米 → 橋由山頂平行 3 米，之後 35 級木樓梯（每級 0.3 米，行返上山都唔使跳）落到閘門前面 5 米平路（`BRIDGE`／`bridgeDeckAt`）；樓梯下面兩條石柱；隱形欄杆每級一段（跌唔落）。座山擺位由閘門倒推（山頂中心 z ≈ -486）。開門動畫第一個鏡頭搬高咗（企喺新樓梯上面）。
- 🪨 型啲：石層三種顏色 + 深色石紋、頂 4 層雪 + 雪邊、半山雪堆、水晶礦脈（發光水晶 + 石縫）、瀑布由第 12 層流落嚟（頂有冰洞）、5 個礦洞口（山腳前面、半山 3 個、兩邊山腳）、兩邊礦車路軌 + 礦燈柱（礦車障礙物 x = 山腳 ±2.5，`hazards.js`）、多咗松樹。全部 static → `bakeStatic`。
- 隕石坑唔會擺喺山腳範圍（`meteorDecor.js` 用 `MOUNTAIN`）。
- 2026-11-07 第二輪（小朋友：「the mountains still too small」+「dont add too many decorations for the last biome」）：座山再大：**34 層 44.2 米**、山腳 44×59（x ±22，差唔多成個生態區咁闊）；前面每級 1.25 米（中間樓梯），兩邊 0.47 米、後面 0.2 米（懸崖）。王國跟住升：**`KINGDOM_Y` 13 → 40**（`world.js`；`KINGDOM_STAIRS.top` 改 getter 跟 `KINGDOM_Y`；開門動畫鏡頭高度跟 `KINGDOM_Y`；`main.js` 閘門判斷 `feetY > KINGDOM_STAIRS.top - 3`）；條橋由 44.2 米落 14 級去 40 米。
- Biome 6 裝飾減晒：冇咗山前面嘅細石、細水晶、石堆、木支架、碎石地、鑽機、松樹、雪堆、水晶石縫、礦燈柱、山頂石堆；隕石裝飾（坑、裂縫、山腳細水晶）都唔放喺 Biome 6。淨係留：石層 + 雪頂、瀑布、5 嚿大水晶、3 個礦洞口（山腳前面、半山、右邊山腳）、兩邊礦車路軌。
- 2026-11-07 第三輪（小朋友：「add back all of the decorations」「the mountain to have more width not taller」「magical kingdom REMOVE the messy TREES THEY MAKE THE pets so hard to see」）：
  - 座山高度返返原本 **10 層 13 米**（`KINGDOM_Y` 返返 13，條橋平行入閘門），但係**闊同長好多**：山腳 45×55（x ±22.5，z -507 → -452.5），山頂 18×14 大平台；前面每級 4.5 米深（中間樓梯每級 1.5 米），兩邊每級 1.5 米，後面直懸崖（喺條橋下面，冇窄級卡人）。礦車路軌 = 山腳 ±2.2 米。
  - Biome 6 裝飾全部返嚟（同第一輪一樣：細石、水晶、石堆、礦燈支架、碎石地、鑽機、松樹、雪堆、水晶石縫、礦燈柱、山頂石堆、隕石裝飾），擺喺新形狀上面（松樹每級多啲，因為級闊咗）。
  - 🏰 Enchanted Kingdom：拎走地上嘅水晶樹、奇怪蘑菇樹（大傘 + 吊住嘅光球）、邊界巨型樹、藤；蝴蝶 110 → 50；淨係兩邊邊位有 40 粒矮發光蘑菇 + 細方塊。留低金色大道、彩虹拱門、地板、皇宮、噴泉、符文、浮島、Skywhale。
- 2026-11-07 第四輪（小朋友：「dont remove ALL of the trees there」）：🏰 王國樹返嚟一部分（大約以前 4 成，64 棵）：水晶樹 + 奇怪蘑菇樹一叢叢（16 叢，每叢 3–5 棵 + 樹腳蘑菇）種喺兩邊；邊界巨型樹每 26 米一棵 + 後面兩個角；藤每 6.4 米一條（淨係兩邊）。中間清晒：野生動物淨係喺 x ±42（`KINGDOM_PET_HALF_X`，`world.js`；`animals.js` 用）出現，嗰個範圍 + 金色大道 + 噴泉 + 閘門入口都冇樹；樹之間最少 3.2 米（唔會圍住人）。撞嘢圈返嚟。

## Issue #18 第 1 點：Enchanted Kingdom 多啲樹 + 🍄 跳菇 Parkour + 👼 Isotope Angel（2026-11-08）
- 小朋友：「put some more trees in the enchanted kingdom and make it so you can jump on the mushrooms to boost you to the islands in the enchanted kingdom and when completed you will get a isotope angel legendary pet」
- 🌳 樹：16 → 21 叢（66 → 89 棵，多咗大約 35%），一樣淨係兩邊；動物範圍、金色大道、噴泉同跳菇路線都唔種。
- 🍄 跳菇 Parkour（`src/kingdomParkour.js`）：路線喺王國**左邊**（閘門入嚟左手面，x -50…-62，z -527 → -626，唔阻動物範圍）。地上第一粒發光大蘑菇（有白點、閃光、黃色箭咀、地上擴散光圈）→ 6 個浮島（比地面高 5／9.5／14／18.5／23／28 米），每個島邊有一粒蘑菇彈去下一個；金色光點沿住彈嘅路線流（提你去邊）。
  - 跳上蘑菇頂就自動彈（`bounceFor`：最高點 = 下一個島 + 4 米，再俾少少「幫手」推力，自己唔郁都會跌正喺島中間）；半空自己郁最快 3.5 米／秒（撳住 W 唔會飛過頭），浮島上面同第一粒蘑菇隔籬限速 8 米／秒（`moveOpts.parkourMul`，`player.js`），Speed 好高都玩得。
  - 浮島 + 蘑菇 = 圓形石台（`platforms` 有 `cx/cz/r` + `bottom`），喺下面行過唔會當牆。跌落嚟冇事，返到地面由第一粒蘑菇再嚟。
  - 頂部 HUD「🏝️ Island 3/6」+ 進度點；落地閃光 + 聲效（`mushBounce`／`islandLand`／`angelWin`，`addSounds`）。
- 👼 Isotope Angel（Legendary，`KINGDOM_PETS` 喺 `src/data/animals.js`，biome 6，魔法寵物）：上到第 6 個島 → 彩紙 + 「👼 You got the ISOTOPE ANGEL!」+ 寵物入背包、入 Index（新品種獎金）。每個存檔一次（`state.isotopeAngelClaimed`），之後再上去只係講你已經有。`state.kingdomIslandBest` = 最高去到第幾個島。模型 `src/isotopeAngel.js`：方塊天使、羽毛翼、光環、心口原子核、3 條電子軌道、閃光；最頂個島有一隻大嘅喺金色台上面 + 光柱。Index ✨ Special Pets「👼 Kingdom Parkour」、控制面板 Pets「👼 Kingdom」。
- 測試：`game.kingdomParkour.teleport(n)`（0 = 第一粒蘑菇前面，1–6 = 第 n 個島）、`game.kingdomParkour.finish()`（當上咗最頂）。

## Issue #18「fix all of the bugs」：捉蟲（2026-11-08）
- 試玩（無頭 Chromium）行晒：新／舊存檔、教學、Biome 1–6 + 王國 Parkour、借動物、繁殖機、Safety Zoo、背包 + Shard + 變異動畫、Time Shard、騎寵物 + Leash + 俾 Boss 撞、Catch & Tame（開場片、成場、馴服）、3 個攤位、Index 3D、控制面板每個分頁 + 傳送、實驗室 Boss、日夜、手機版。冇 JS 錯誤。
- 修咗：
  - ☄️ Meteoric Shop 收埋咗（`METEOR_SHOP_ON = false`）仲留低一條隱形柱（圖書館隔籬撞到）→ 收埋就唔加 collider（`meteorShop.js`）。
  - 🐎 第一身騎寵物：坐騎唔跟鏡頭轉（`bodyYaw` 停咗喺第三身最後個方向）→ 第一身 `bodyYaw` = 鏡頭方向（`thirdPerson.js`）。
  - 🏖️ 秘密沙灘傳送門返 Hub 用咗舊出生點 (0,14)（地塊閘口牌下面）→ `HUB_SPAWN`。
  - 🐉 Luminous God Dragon 有馬鞍：馬鞍唔跟身體上落（起模型時 `saddle` 變咗 null 就永遠唔再搵）→ 加咗嘢就再搵（`luminousDragon.js`）。
  - 🎒 快捷欄：有鎚仔 + Ride（2 格工具）時，第 2 格拖咗嘅 Gear（例如 Leash）會唔見；冇空位會掉咗 → 每個被遮住嘅格都搬去空位、冇位就留低（`riding.js syncHotbar`；打緊仗唔郁）。
  - 🌑 抱住／拖住嘅變異動物（例如 Eclipse）走返生態區會冇咗變異 → 保留（`animals.js loseAnimal`）。
  - 🤠 Catch & Tame：每場拆唔到支笛（越積越多）、重睇開場片漏咗招牌／公仔材質／草 → dispose；馴服咗嘅動物放手後唔再出稀有度牌；上一場半空走咗嘅鏡頭／風線數值會帶落下一場 → 重設；載入失敗會卡喺 x 4000 → 送返傳送門前面。
  - 📱 手機（400 闊）：左上數值盒遮住 🔊／👁️ 掣（以前計 5 粒掣，而家有 6 粒）→ 計 6 粒 + `box-sizing`，好窄就淨係圖案 + 數字（`mobileui.css`）。
  - ⇧ 開住面板撳 Shift 會鎖咗滑鼠（撳唔到面板）→ 面板開住唔理 Shift。
  - 📖 Index 3D：`THREE.Clock`／`PCFSoftShadowMap` 已經冇咗（每次開都出 warning）→ `THREE.Timer`／`PCFShadowMap`。
  - 舊字：控制面板「Unlock ALL」仲話開咗 Fuse Machine、背包空白提示叫人去 Fuse Machine／Halloween、跑步機短片「TIP: Fuse Machine Magic」→ 改／刪。
- 未改（要小朋友決定／影響細）：騎緊嗰隻寵物可以同時放喺 Safety Zoo（Equip Best 會放埋佢，見到兩隻）；每次上坐騎都起一隻新模型（舊嗰隻冇 dispose，同地塊一樣做法）；跑步機短片「TIP: Hidden Secrets」講紅色掣（橋下面個掣 2026-10-18 已經刪咗）。

## Issue #19：Enchanted Kingdom 魔法森林重做地圖（2026-11-09）
- 小朋友：「The enchanted forest needs to be redesigned. the map not animals and boss」「Make it look good」。
- 舊版問題：霓虹格仔地板（似的士高）、紫色平方塊牆。新美術喺 `src/enchantedArt.js`（`enchanted.js` 用）：
  - 🌿 青苔草地紋理（細花會一閃一閃發光）；中間大道改做石仔路（縫發金光）+ 路邊矮石 + 燈柱；噴泉廣場 + 兩條斜路去兩邊噴泉。
  - 💧 發光小溪橫過王國（彩虹拱門後面，`maxZ - 42`），有荷葉、發光花、大道上面有矮石橋欄（行得過）。
  - 🪨 邊界改做長滿青苔嘅分層石崖（頂有水晶或者細樹）；石崖後面一排巨型方塊魔法樹（行唔到，淨係俾你覺得喺森林入面）；王國底下面係石。
  - 🌳 樹叢三款輪住種：水晶樹、奇怪蘑菇樹、新方塊魔法大樹（綠／青／粉紅花／紫，吊住發光果）；草叢 + 發光花；閃粉改做低空飄嘅螢火蟲。
  - 唔郁：動物、Boss、跳菇 Parkour、皇宮、Skywhale、浮島、符文、蝴蝶、動物範圍一樣冇樹。

## Issue #20：更新 GitHub（2026-11-09）
- 小朋友：「The new biome and other places didn't mention in GitHub issues」→ Issue 表格「Where in the game?」淨係去到 Biome 6。
- `idea.yml` 同 `bug.yml`（Bug 表格以前冇呢格）都加咗：Safety Zoo、Biome 7、Secret Beach、Laboratory/Boss Arena、Halloween World、Pumpkin Reaper Dragon、Hell/Witch Castle、Endless Witch Tower、Catch & Tame、Ranger Gym、Shops、Weapons/Skill Tree；Biome 2 改返遊戲入面個名 Polluted Ocean。
- README：保留小朋友嗰句，下面加遊戲連結 + 所有地方一覽 + 點開 Issue。

## Issue #22 + #23：王國再整（2026-11-12）
- #22 小朋友：「add some stuff in the middle and the trees stuffed inside is pretty messy」；#23：「Make it like kingdom with trees and 5 pets at a time」。
- 🏰 邊界：青苔石崖 → 城牆（米白石磚、城垛、紫色皇冠掛旗）+ 塔（藍尖頂、金尖、旗、發光窗）：四個角、兩邊每 45 米、後面 2 座、閘門兩邊門樓。牆外一圈巨型魔法樹（`castleWalls` 喺 `src/enchantedArt.js`）。
- 🌳 樹：唔再亂種一叢叢 → 整齊一行行：閘門入嚟大道兩邊粉紅花樹；兩邊果園三行（綠樹 x±54、水晶樹 x±63、青樹 x±71，每 10 米）；皇宮前一行細奇怪蘑菇樹。動物範圍、噴泉、跳菇路線、小溪都唔種。拎走咗藤、亂放嘅蘑菇同大部分草叢（淨係牆腳留）。
- 👑 中間：紅地氈（金邊）沿大道、廣場外矮樹籬圈 + 4 支皇家旗杆、8 個花圃、大道兩邊金皇冠雕像（每 22 米）。全部矮，唔遮動物。
- 🐾 王國同時 5 隻野生動物：`KINGDOM_WILD_COUNT = 5`（`balance.js`，小朋友可以自己改）；seed `-b6x/y/z/w`（`kingdomExtraSeeds`）；活動換動物同 Discord 預測（`spawnPredict.js`）都跟。

## Issue #21 第 1 部分：🛸 Alien Mothership 升級（2026-11-12）
- 小朋友留言：「Just deal with the upgrades first then the trails」→ 先做升級；Luck Machine／Trails／稀有度機率之後做。
- 對話答案（2026-11-10）：唔要 Luck Trails，但要 Luck Machine（賣 2／4／6／8／10／12／15／18 倍運氣 boost）+ 改稀有度（Common/Rare/Epic 多啲、Legendary 少啲、Mythic 再少、Eternal 最少）。之後小朋友喺 Issue 又話「then the trails」→ 做嗰陣再問。
- 💰 加價（`balance.js`，小朋友可以改）：`MACHINE_COST_UP = 1.9`、`PLOT_COST_UP = 1.75`、`TRAINING_COST_UP = 1.5`（包括 Inferno $5B → $7.5B）。
- 🏃 跑步機／學生桌 Lv18 Alien Mothership：$75B（`ALIEN_TRAINING_COST`，唔再 ×1.5）、每秒 4M–6M（`ALIEN_GAIN`，我揀嘅暫定數）。樣喺 `src/alien.js`：紫色外星機身 + 綠電路紋理、尖角大門 + 綠色核心、兩邊柱 + 浮水晶、頭頂細飛碟照綠光。跑步機多 5 條教育短片（`videos.js` 尾：水熊蟲上太空、一日 16 次日出、5,000 個系外行星、果蠅 1947 第一批上太空、月球每年遠 3.8 cm）。
- 🥚 繁殖機 Lv7 Alien Mothership：$75B（唔 ×1.9）、快 75%、一次 2 隻、25% 巨型、問答、15% Meteoric、**50% 👽 ALIEN 變異（×4，`ALIEN_MONEY`）**。部機上面浮住大母艦（牽引光、閃燈、炮塔）、綠色六角玻璃罩、兩隻細無人機。
- 👽 ALIEN 變異：`MUTATIONS` 加 `alien`；樣 `fireAura.js BUILD.alien`（頭頂細飛碟轉圈 + 綠色牽引光 + 光點）；Alien Shard 自動有（Mythic）。
- 🌐 地塊第 12 級 Futuristic：+2 隻位、錢 ×3（取代 Royal ×1.5）、價錢 = 普通 ×6（`PLOT_FUTURE_*`）；銀色燈柱 + 發光燈條 + 全息光環（`futurePlotPiece`／`buildFutureHalo`）。

## Issue #21 留言（2026-11-13）：「The newest upgrades are very ugly」+「add some new entertainment for the catch and tame event」
- 🛸 Lv18 Alien Mothership 跑步機／學生桌重做（`src/alien.js` `buildAlienTier(group, kind)`）：方塊疊嘅尖角門 → 兩條順滑外星骨（Tube）+ 綠色接縫 + 光環 + 外面彎角；螢幕／黑板加外星尖角框（上下尖、兩邊尖耳、霓虹外框、兩支天線）；跑步機摩打蓋變太空艙（三粒眼、銀邊）+ 兩邊尾翼；學生桌細尾翼 + 櫈背外星盾。紫色機身（金屬邊淡紫，唔再成部綠），光柱淡咗。個名牌喺 Lv18 升高 1.25 米（`station.title`／`titleY`）。
- 🛸 繁殖機 Lv7 母艦重做（`buildMothership`）：銀色分層機殼（Lathe）+ 深紫機腹 + 一圈會轉嘅彩色窗燈 + 四塊尾翼 + 三個引擎艙 + 外圈浮環；光柱幼同淡。
- 🛸 地塊 Futuristic：原本木圍欄收埋（`applyPlotSkin` 將 `wood`／`trim`／`gem` 材質 `visible = false`），換 `buildFutureFence`：銀色六角柱 + 青色玻璃能量牆 + 上下發光環 + 閘口兩座光塔同全息拱門；入面裝飾改做矮全息台。
- 🐂 新娛樂 **Bucking Bull**（`src/buckingBull.js`，位置 `BUCKING_BULL` (31.5, 36.5) 喺 `src/hubShape.js`）：牧場右下角機械牛，撳 E 坐上去，A / D（或者 ◀ ▶ 掣）保持平衡；越耐越難；跌落軟墊就計時。每 15 秒 1 個 🤠 Tame Token（最多 4）、破紀錄 +2；`state.bullBest`、`state.bullRides`。數值 `BULL_*` 喺 `src/data/tame.js`（模擬：反應 0.3–0.4 秒大約坐到 30–45 秒）。測試 `game.bull.start()`／`.fall()`。

## Issue #21 留言（2026-11-14）：Shadow Realm + Luck Machine/Trails + 牧場小遊戲輪替 + 公告
- 小朋友：「Yes」（要 trails）+「make the catch and tame more fun by adding a rotation for mini games 10min rotate」+ 新升級 Shadow Realm（恐怖、跑步時出幽靈俾 1 分鐘隨機 boost、冇拱門改海盜爪、跑步帶同扶手換色、$150B、6–7M）+「include everything … make the paragraph look like a game announcement and the link to the game」。
- 💀 **Lv19 Shadow Realm**（`src/shadowRealm.js`）：`MAX_TRAINING_LEVEL = 19`；`SHADOW_GAIN` [6M, 7M]、`SHADOW_TRAINING_COST` $150B、`SHADOW_PHANTOM_EVERY` 40 秒、`SHADOW_PHANTOM_SECONDS` 60（`balance.js`）。黑色裂地紋理 + 紅裂紋、兩隻巨型骷髏海盜爪（爛紅海盜袖、金鈕、會抓）、海盜鈎、骨刺螢幕框 + 戴三角帽骷髏（紅眼）+ 鐵鏈、骷髏綠火蠟燭、墓碑、黑雷雲 + 紅閃電、綠火鬼燈。跑步帶血紅、扶手骨白；學生桌烏木 + 暗紅黑板（`SHADOW_LOOK`，`station.beltMat/gripMat/woodMat/boardMat`）。👻 幽靈：企喺 Lv19 機練緊 → 由霧升起飛向你 → `addBoostFor(隨機 boost, 60)`（`boosts.js`）。測試：`phantomDebug.now()`。其他升級（繁殖機、地塊）小朋友話唔使。
- 🍀 **Luck Machine + Trails**（`src/luckMachine.js`，數值 `src/data/luck.js`）：擺喺 Magic Library 隔籬圍牆邊（以前 Meteoric Shop 個位 `LUCK_MACHINE`，**冇搬圖書館**）；綠色老虎機（捲軸、拉桿、四葉草、運氣光環）；撳 E 開綠色面板。8 條 Trail：Grey x2 $250K、Green x4 $5M、Blue x6 $100M、Purple x8 $1B、Golden x10 $10B、Red x12 $50B、Galaxy x15 $200B、Rainbow x18 $1T（買咗永久有，一次裝一條；`state.trails`、`state.trail`）。行路身後有彩帶（直 + 橫兩條，0.8 秒尾）。
- 🎲 稀有度（`balance.js`）：Common 50、Rare 28、Epic 16、Legendary 4.5、Mythic 1.3、**Eternal 0.2（野生都有）**；運氣乘 Legendary／Mythic／Eternal（`LUCKY_RARITIES`、`setRarityLuck`、`rarityChances`）。Discord bot 預測冇運氣（有 trail 嘅人會唔同）。
- 🎪 **牧場小遊戲輪替**（`src/ranchGames.js`，數值 `RANCH_*`／`LASSO_TOSS_*`／`HORSESHOE_*` 喺 `data/tame.js`）：場地每 10 分鐘（真實時鐘）換：🐂 Bucking Bull → 🪢 Lasso Toss（木牛仔左右行，佢喺中間時撳 E／Space，10 次，每 3 隻 1 Token）→ 🐴 Horseshoe Toss（力度條停喺綠色 = RINGER 3 分、黃色 1 分，5 次，每 4 分 1 Token）。破紀錄 +2。後面招牌顯示 NOW / Next 倒數。玩緊到鐘等玩完先換。`state.lassoTossBest`、`horseshoeBest`。測試 `game.ranch.next()`。

## Issue #25「christmas UPDATE」第 1 階段：❄️ Biome 8 Winter Tundra（2026-11-29）
- Issue 好大（雪原、Season Pass、聖誕月曆、Santa 巡遊、Holly 火車、動畫…）→ 分階段做；**呢次淨係第 1 階段**：新生態區 + Boss + 8 隻寵物 + 障礙物 + 秘密冰磚 + 冬天載入畫面。Season Pass／Royal Chest／冬天活動／動畫／升級外觀等之後嘅階段。
- 小朋友中途改咗幾次：唔要傳送門 → 雪原**直接喺 Enchanted Kingdom 後面**（王國後牆中間拆咗、**皇宮拆咗**（小朋友睇完 preview：皇宮擋住），同一塊天空島 `KINGDOM_Y`，z -716…-896，`TUNDRA_RECT` 喺 `src/world.js`）；6 隻 → **8 隻**（加 Mammoth、Snowy Wyvern）；第一版動物同地圖「UGLY」→ 全部重做；Glaciernorath 係**兩隻腳嘅冰 T-Rex**、要好大隻。
- 🔢 號碼：地圖上係 `BIOMES[7]`（Boss、障礙物、牌用呢個），但寵物 biome 7–9 已經係 🎃 Halloween → 雪原寵物 `biome: 10`（`TUNDRA_PET_BIOME`；`petBiomeOf()`／`mapBiomeOf()` 喺 `src/data/biomeList.js`）。`BIOME_BASE_MONEY`、`REPRODUCE_SECONDS`、圖鑑獎勵都加咗第 11 格。
- 🗺️ 地圖（`src/tundraArt.js`）：雪地（閃閃雪粒、風紋）、兩邊三級雪坡（行得上去）、深灰藍石崖（厚雪、藍冰瀑、冰柱、崖頂雪松）、後面結冰大瀑布 + 冰潭、結冰湖（行得過）、石拱橋吊滿冰柱、冰燈柱、發光冰水晶、Boss 冰王座 + 一圈發光石柱 + 火盆、遠景雪山、北極光、落雪 + 低霧；喺雪原入面天空、霧、陽光變冷藍（`applyTundraLight`）。冇用 PointLight（慢），全部自己發光 + Bloom。
- 🦣 Boss **Ice Mammoth**（`src/tundraBoss.js`）：小朋友定 **1B Speed、1.5B IQ**（`BOSSES[7]`）；深藍毛、紫色面、藍光眼、一大圈冰羽、長冰牙、雪花光環。守喺冰王座前面；同其他 Boss 一樣**追到 Hub 門口**（雪原 → 王國 → 閘門 → 條橋 → 山 → 通道）。大門上面嘅「recommended」牌雪原嗰塊大 1.7 倍。
- 🐾 8 隻寵物（`src/tundraPets.js`，資料 `TUNDRA_ANIMALS` 喺 `src/data/animals.js`，全部魔法動物，知識卡講真嘅極地動物）。每秒賺幾多：小朋友第一次話「idk」，我哋揀咗 300,000 底價；睇完 preview 話「not fine, make it better」→ **×4：`TUNDRA_BASE_MONEY = 1,200,000`**（王國 60,000、Halloween 最高 250,000）：

  | 寵物 | 稀有度 | 重量 | 每秒（大約） | 王國同稀有度 |
  |---|---|---|---|---|
  | Mammoth（長毛象） | Common | 60–140 kg | $1.06M–$1.31M | Dreadscale $67K–$82K |
  | Flurry Hare | Rare | 3–6 kg | $1.06M–$1.12M | Gem Dragon $109K–$135K |
  | Frostwing Owl（識飛） | Rare | 1.5–3.5 kg | $1.01M–$1.07M | |
  | Tundra Ox | Epic | 250–420 kg | $3.87M–$4.57M | Armadillo $133K–$157K |
  | Snowy Wyvern（識飛） | Epic | 300–650 kg | $4.10M–$5.32M | |
  | Glacier Emperor | Legendary | 150–300 kg | $6.67M–$8.20M | Octophant $972K–$1.26M |
  | Glacierhorn Rhino | Mythic | 2,500–4,000 kg | $54M–$66M | Sunlion $1.4M–$1.6M |
  | Glaciernorath（冰 T-Rex，最大隻） | Eternal | 5,000–9,000 kg | $194M–$252M | Skywhale $18M–$25M |

  （錢 = 底價 × (1 + √kg × 0.1) × 稀有度倍數 × `PET_MONEY_MULT` 0.5；小朋友可以喺 `balance.js` 改 `TUNDRA_BASE_MONEY`。）
- 📏 寵物大細（小朋友：「Snowy Wyvern 好似隻螞蟻」）：全部放大（模型尾 `g.scale.setScalar`）：Mammoth 3.8、Flurry Hare 1.9、Frostwing Owl 2.9、Tundra Ox 3.05、Snowy Wyvern 6.5、Glacier Emperor 3.0、Glacierhorn Rhino 4.4、Glaciernorath 13.8（單位 ≈ 米，連飛嘅高度）。Rhino 跟張圖成隻重做；Glaciernorath 重做成好壯嘅冰 T-Rex（大胸、粗大髀、大口兩排冰牙、眉骨、皇冠冰刺、背甲、粗尾）；Wyvern 條頸順滑啲、Emperor 眼神有王者氣勢。
- 繁殖機時間 `REPRODUCE_SECONDS[10] = 2400`；圖鑑：新品種 +$8M、集齊 +$250M；同時 3 隻野生（`TUNDRA_WILD_COUNT`）。
- 🐲 Glaciernorath：冰碎轉圈、雪花漩渦、腳下結冰光圈 + 冰刺、冷霧；大約每 12 秒抬頭吼一聲（冰碎爆出嚟 + `glacierRoar` 聲，淨係喺你 40 米內先出聲，3 秒內唔會再吼）。
- 🧊 障礙物（`src/hazards.js`）：**由天跌落嚟嘅大冰柱**（地上個影越嚟越大 → 跌 → 碎）、**地下彈出嚟嘅冰刺**（震幾下先彈）、碌緊嘅大雪球、暴風雪。冰柱喺半空／冰刺縮咗嗰陣撞唔到（`h.armed`）。
- 🕵️ 秘密（`src/tundraSecret.js`）：左邊石崖前面有一大嚿冰磚（「Push it!」），企喺佢北邊頂住佢行 → 冰磚滑開 → 秘密冰隧道 → 盡頭一間圓形冰房：封住嘅發光冰門 +「🔮 FUSION — COMING SOON」牌。推開咗記喺 `state.tundraTunnelOpen`。Fusion 已經做咗（見下面「Issue #25：🧬 FUSION」）。
- ❓ 問答：加咗 39 條雪原／極地動物／保育題（`biome: 7`）。Dragon's Lair 問答而家識將寵物號碼（10）轉返地圖號碼；Halloween 寵物以前會搵唔到 Boss（`BOSSES[7]` undefined），而家用最後一個 Boss 嘅 IQ。
- ❄️ 載入畫面同開始畫面：`winter` 主題（小朋友話第一版「very ugly」→ 重做）：星空 + 月光、北極光、三層雪山（雪頂、雪松）、山脊上 Glaciernorath 剪影（眼發藍光）、前面雪地、三層落雪；張卡係磨砂冰（頂鋪雪、底吊冰柱）、冰藍漸變標題、冰條進度條。**睇日期**：11 月 20 號至 12 月 31 號自動用（`isWinterSeason`／`WINTER_START_DAY` 喺 `balance.js`，`index.html` 開頭一段 script 同一樣），1 月 1 號自動變返綠色 nature。
- 💧 瀑布動畫：中間流緊嘅水（貼圖向下捲）、兩邊發光結冰邊、底下水花霧、水潭漣漪、冰塵（冇 PointLight）。
- ⬛ 小朋友報「山同王國中間有幅黑色牆」：係舊嘢（王國閘門牆頂後面嘅「神秘剪影」黑色方塊，2026-10 起就有，開咗王國之後喺王國入面望返出去就見到）→ 而家王國開咗就收埋（`src/biomes.js`）。
- 開關：`TUNDRA_ON`（`balance.js`）= false 就收埋雪原（王國後牆照拆咗、但雪原唔見；寵物照留）。
- 測試：`game.tundra.go()`（直接去雪原）、`game.tundra.spawn('Glaciernorath')`、`game.tundra.secret`；控制面板 Teleport「8. Winter Tundra」。
- 要小朋友答：每隻寵物每秒賺幾多（上面係我哋揀）；Fusion 喺秘密房入面點玩；雪原 Boss 追到王國閘門為止 OK 嗎。

### Issue #25：🧬 FUSION（2026-11-29）
- 小朋友：秘密冰隧道盡頭間房「make it A LOT BIGGER」+ 封住嘅門變 Fusion；**1 隻 ❄️ Glaciernorath + 1 隻 🐋 Royal Skywhale → 🦖 XENOARCH REX**（霸王龍 + 世界鯨），要勁過 🌌 Cosmic Arcadragon。
- 🏔️ **大洞**（`src/fusionChamber.js`；`TUNDRA_CHAMBER` 喺 `src/world.js`：以前 19 × 18 米 → **61 × 52 米橢圓形**，行唔出洞壁 `inTundraChamber`）：高 27 米圓頂（吊滿冰柱 + 發光水晶 + 青苔藤）、8 條由地頂到天花嘅大冰柱（入面發光、底有青苔）、牆邊大水晶叢（冰藍／紫／綠）、青苔地 + 發光菇、天花光柱、飄浮雪粒 + 綠色孢子、入口去祭壇條路有發光水晶帶路。外面成個洞包喺一座雪山入面（`farMountains` 左邊嗰幾座讓位；雪山半徑 60，唔會伸出雪原）。
- 🧬 **FUSION ALTAR**（洞西邊，`FUSION_ALTAR`）：三級石台（每級 0.4 米，行得上）、後面企起一個大光環（冰 + 青苔石框，入面兩層反方向轉嘅冰藍／青苔綠漩渦）、兩個石座：北 ❄️ 冰座（Glaciernorath）、南 🐋 青苔 + 金座（Royal Skywhale），地上兩條發光線駁去中間。企喺祭壇前面撳 **E**。舊「FUSION — COMING SOON」牌已經拆咗。
- 🎛️ **面板**（`src/fusionAltar.js`，`extraPanels.fusion`）：食譜圖（未溶過 = 黑影 ???）、兩欄列出你有嘅 Glaciernorath／Royal Skywhale（自動揀最好嗰隻，撳卡換）、會保留乜 → 🧬 FUSE! → 問兩次（第二次個掣 1.5 秒先撳得）。冇嗰隻寵物就話去邊度救。
- ⚖️ **公平規則**（小朋友未講，我哋揀）：變異 = 保留錢倍數大啲嗰隻嘅變異（唔會疊埋兩隻，太勁）；GIANT／TINY = 保留大啲嗰個；🐎 Ridable 其中一隻有就保留；其中一隻喺 Safety Zoo → Rex 直接放返入 Safety Zoo。
- 💰 **數值**（`src/data/fusion.js`）：Xenoarch Rex **Eternal**、每隻自己抽 **$1.5B–$2B/秒**（`XENOARCH_MONEY`，同 Arcadragon 一樣唔跟重量、溶出嚟嗰陣抽完就唔變）= Cosmic Arcadragon（$500M–$1B）最多嘅 1.5–2 倍。12,000–20,000 kg，`biome: 10`（Index 新品種 +$8M）。遊戲冇「自訂稀有度」（`rarityInfo` 唔識嘅名會當 Common），所以稀有度用 Eternal，面板／Index 寫明 🌟 FUSION pet。
- 🦖 **模型**（`src/xenoarchRex.js`，`S = 2.4`，大約 14.6 米高，大過 Glaciernorath）：霸王龍骨架（行路同 Glaciernorath 一樣）、成身菱形鱗片（上面幾行結霜冰藍，焊埋減 draw call）、三塊鯨魚背鰭（半透明 + 發光鰭骨）、兩隻座頭鯨胸鰭（前邊一粒粒凸起）、尾尾係兩瓣鯨魚尾鰭（上下拍）、喉同肚有藍鯨坑紋、白色嘴唇、額頭隆起 + 噴氣孔（每 7 秒噴雪霧）、**紫色發光眼**（白熱直瞳孔）、背上長滿青苔 + 冰晶 + 細雪松（世界鯨背上嘅細世界）、身邊 **5 個浮島**圍住轉（上面青苔草 + 細樹 + 冰晶 + 發光菇，下面石 + 冰柱）。每 12 秒吼一次（下顎向下：`rotation.x` 用負數）；聲同 Glaciernorath 共用（`roarNow` 喺 `tundraPets.js`）。
- 🎬 **Fusion 動畫**（喺個洞入面，`playMovie`，撳任何掣跳過）：兩隻寵物由你身邊飛去石座 → 石座光柱 + 冰藍／青苔綠能量螺旋飛去光環 → 兩隻升起、轉住縮細、撞埋一齊（越嚟越震）→ 白光大爆 → Xenoarch Rex 喺祭壇彈出嚟 + 衝擊波 → 吼 → 大字「🧬 XENOARCH REX!」+ $/秒。完咗返返原位。
- 📖 Index ✨ Special Pets 加「🧬 Fusion」組；控制面板 Pets 加「🧬 Fusion」組（俾得 Xenoarch Rex）；控制面板 Teleport「🔮 Secret Ice Chamber」而家去大洞入口。
- 測試：`game.fusion.go()`（去祭壇）、`game.fusion.give('fire', 'eclipse')`（俾你兩隻）、`game.fusion.open()`、`game.fusion.fuse()`（唔問直接溶 + 播片）。
- 要小朋友答：$1.5B–$2B OK 嗎？保留「最好嘅變異」呢個規則 OK 嗎？想唔想之後有更多 Fusion 食譜？

### Issue #25 續：新 Stats／Index、Reset Progress、Hide Mutations、每個地方唔同音樂（2026-11-29）
- 小朋友：「Stats UI 同 Index UI very ugly」、「首歌 soo annoying」。
- 📋 **My Stats**（P，`src/statsPanel.js`，樣式 `src/panels.css`）：深藍磨砂玻璃（同 HUD／3D 睇圖一樣）。上面護林員卡（皮膚相、名、救咗幾多、Index 進度條）→ 彩色數值卡（💰 Money、💵 $/sec、⚡ Speed、🧠 IQ、🦘 Jump、🎟️ Tokens，有先顯示 🤠／🌽／💀／☠️／🍬／💎）→ 🏋️ 訓練（Treadmill／Student Table／Happy Machines 等級條）→ 🐾 最賺錢 8 隻寵物（稀有度色邊、變異標籤）→ 💗 5 部機（倒數每秒更新）→ 👹 Bosses（✅ = Speed 同 IQ 都夠）→ ⚙️ Settings → 🧹 Reset Progress。手機（400px 闊）兩欄。
- 📖 **Animal Index**（I，`src/indexPanel.js`）：分頁有圖案 + 進度（7/58）；上面進度圈 + 每個生態區快捷掣（撳就跳去嗰區）；每區彩色頭（獎金、進度條、✅ Complete）；卡嘅框 = 稀有度顏色（特別寵物用自己稀有度；普通動物用「你擁有最好嗰隻」，未有就灰色；Legendary 以上發光，Mythic／Eternal 框會流動）；有幾多隻（×2）、IUCN 狀態色標、重量、知識（3 行）；未搵到 = 黑影 + 🔒。撳搵到咗嘅照樣開 3D 睇圖（`src/indexViewer.js`）。Treadmills／Tables／Machines 分頁：大相、Lv 標籤、未解鎖灰色 + 🔒、而家用緊嗰款「⭐ YOU HAVE THIS」。
- 🎒 **Inventory**（` 掣，`src/inventory.js`）：同 Stats／Index 一樣嘅深藍玻璃樣；分頁有圖案 + 數量；卡框 = 稀有度顏色（Gear 用自己顏色）、左上角金色快捷欄號碼、右上角 🌿 Safety Zoo／🎒 背包／💗 等繁殖機、變異標籤、重量同 $/s；Gear 卡有 ×數量同紫色 Use 掣。拖去快捷欄、撳卡再撳格、Shard 變異、開寶箱全部照舊。
- 🧹 **Reset Progress**（Stats 最底，`src/resetProgress.js`）：問兩次（面板入面，唔用 `window.confirm`；第二次個「YES」等 1.5 秒先撳得、位置唔同，唔會 double-click 誤撳）→ `backupNow('Before Reset Progress')` 加入自動備份（`keep: true`，唔會俾新備份擠走，最多留 2 份；控制面板 🛟 Safety 揀得返）→ `wipeSave({ device })` 換全新存檔（`savedAt` = 而家）→ 有登入就即刻 `uploadSave(true)`，雲端都係新嗰份（冇網都唔怕：本機 savedAt 最新，下次會蓋過雲端）→ 重新載入（播返開場）。順手修：返去自動備份而家會將 `savedAt` 改做而家，唔會俾雲端舊嗰份蓋返。
- ✨ **Hide Mutations**（Settings「Mutation Effects」開關，`setMutationFxHidden` 喺 `src/fireAura.js`，存 `animal-rescue-hide-mutations`）：收埋所有變異特效（光環、粒子、搖搖眼、牛仔帽…），寵物照樣有變異、照樣賺錢；Index 3D 睇圖同變異動畫照顯示（`addFireAura(..., { force: true })`）。
- 🎵 **音樂 v2**（`src/sound.js`）：每個地方一首（`TRACKS`；揀歌喺 `main.js` 嘅 `musicFor`）：Hub 輕鬆（F 大調鋼琴 + 長笛）、Hub 夜晚搖籃曲、❄️ 雪原冰冷鐘琴 + 風聲、🎃 Halloween／👻 Ghost World（保留小朋友 10 月要嘅恐怖歌）、🔥 Hell／Witch Castle／Witch Tower 黑暗（低 drone、合唱、大鼓、敲鐘）、⚔️ Boss 快歌、每個生態區自己一首（森林、海洋 + 秘密沙灘、雀鳥、北極、走私者、礦山、王國）、實驗室、Gym、🤠 牛仔（口哨 + 馬蹄）。轉地方 **crossfade**（2–3 秒；Boss 即刻），邊界行嚟行去唔會不停轉（等 0.7 秒）。
  - 唔再好重複：旋律由 2 小節動機砌成 8 小節樂句（重複、跟和弦移位、尾段收返主音），一首歌有 A／B／C 段（C 冇旋律俾隻耳休息），成首 2–3 分鐘；播完一輪 A 段保留、其他段重新作過 + 加花 + 和聲。殘響 + 壓縮器，全部細聲柔和啲。
  - 🎄 **12 月 1–31 號** Hub（日夜）播聖誕歌：**Jingle Bells**（1857）同 **Deck the Halls**（古老威爾斯民歌），兩首都係公共領域；鐘琴 + 鋼片琴 + 雪橇鈴 + 撥弦低音，第二次播有和聲。冇用任何有版權嘅歌。
  - ⚙️ Settings：🎵 Music 開關、🔉 Music Volume（拉桿，`animal-rescue-music-volume`／`animal-rescue-music-muted`）、🔊 All Sounds（同 N 掣一樣）。
  - 測試：`game.music.force('christmas')`（`force(null)` 變返自動）、`game.music.debug()`。

### Issue #25 第 3 階段：🎄 Winter Event（2026-11-29 做，12 月 1–31 號自動開）
- 🗓️ **開關**：`WINTER_EVENT_ON`（`src/data/winter.js`，載入遊戲嗰陣睇日期：12 月 1–31 號）。提早測試：控制面板 🎉 Events →「🎄 Winter Event」→ ❄️ Force ON（存喺 `localStorage` `animal-rescue-winter-force`，`'1'` 開／`'0'` 閂／冇 = 跟日期，撳完自動重新載入）；同一個位仲有 🎅 Parade now、🚂 Holly Train now、🎄 Calendar、🍭 +5,000、🌸 +100、👑 +5 Royal Chests。Console：`game.winter.parade()`、`.parade30()`、`.train()`、`.ride()`、`.shop()`、`.calendar()`、`.canes(n)`。
- ❄️ **雪地 Hub**（`src/winterHub.js` + 模型 `src/winterModels.js`）：成個 Hub 鋪雪、屋頂／樹頂／圍牆頂有雪（淨係 Hub 入面嘅焊埋 mesh：`bakeStatic` 加咗 `userData.baked`）、落雪、彩燈、花環、拐杖糖燈柱、雪人、禮物堆；隕石已經冇（`METEOR_EVENT_ON = false`）。**🤠 Catch & Tame 區（攤位、傳送門、牧場小遊戲）12 月收埋**（`main.js` 用 stub），變做冬天活動區：🎄 大聖誕樹（`WINTER_TREE` 喺 `src/hubShape.js`）+ 🚂 Holly Train Station（`HOLLY_STATION`，東邊圍牆）。
- 🍭 **Candy Canes**（`state.candyCanes`）、🌸 **Snowy Petals**（`state.snowyPetals`，每季最多 `SNOWY_PETALS_MAX` = 2,000；`state.petalSeason`；攞晒再攞 = 每粒換 5 🍭）：`src/winterCurrency.js`。12 月左下數值盒 Tame Tokens 換做 🍭／🌸；My Stats 有兩張卡。Season Pass／Seasonal Shop 係第 2 階段（未做）。
- 👑 **Royal Chest**（gear `royalChest`，Mythic；快捷欄撳開，`src/chests.js` `CHEST_TYPES.royalChest`，模型 `buildRoyalChest` 喺 `src/winterPets.js`）。機會率（小朋友定）：Jokur 39% Common、Darkhowl 24% Rare、Crusabull 18% Epic、Mystaroo 12% Legendary、Frost Leopardess 6.5% Mythic、The Golden Tyrant 0.5% Eternal（`ROYAL_CHEST_DROPS`）。之前冇呢 6 隻 → 全部新整（跟小朋友張圖：小丑猴、黑騎士狼、十字軍白牛、巫師袋鼠、冰皇冠雪豹、紅鬃金甲獅王）。
- 🐾 **新寵物**（Index ✨ Special Pets 兩組：「🎄 Winter Event」「👑 Royal Chest」）：🦌 **Festive Reindeer**（Mythic，Santa Parade 禮物 5%；因為 Catch & Tame 已經有隻普通「Reindeer」，所以改咗名）、🎅 **Santa**（Legendary，Holly Train Mini Shop 3,000 🍭）。全部 `biome: 10`（賺錢同雪原寵物一樣計）。資料 `WINTER_PETS`／`ROYAL_PETS`（`src/data/winter.js`），模型 `src/winterPets.js`。
- 🎁 **PRESENT 變異** ×5（`PRESENT_MONEY`，`balance.js`）：寵物好似包咗做禮物（兩條絲帶十字、頂大蝴蝶結、細禮物盒圍住轉），`fireAura.js` `BUILD.present`；🎁 Present Shard（`shard_present`，Legendary，`gearArt.js`）。
- 🧑 **新皮膚**（`src/skins.js` `winter: true`，唔用 Skin Token 買）：🎆 **2026 Ranger**（月曆 12/31）、🎁 **Present Ranger**（Parade 禮物 1.5%）、🧝 **Elf Ranger**（Mini Shop 1,500 🍭）；🎅 **Santa Boss Skin**（月曆 12/24，`state.santaBossSkin`，`src/santaBossSkin.js`；喺 Boss 隔籬撳 E 輪住換，同 Cowboy／Meteoric／Demonic 一齊）。🍭 **Candy Cane Trail**（Luck x10，月曆 12/25，`data/luck.js` `event: true`：Luck Machine 唔賣）。
- 🎄 **聖誕月曆**（大聖誕樹撳 E，`src/winterEvent.js`）：31 格，每日（真實日期）開當日嗰格；`CALENDAR_CATCH_UP = false` = 漏咗嘅日子開唔返（小朋友想補開就改 true）。記錄 `state.calendar = { season: 2026, claimed: [...] }`。獎品表（`CALENDAR`）：
  | 日 | 獎 | 日 | 獎 | 日 | 獎 |
  |---|---|---|---|---|---|
  | 1 | 🍭 100 | 12 | 🍭 250 | 23 | 👑 5 Royal Chests |
  | 2 | ⚡ Speed boost 15 分鐘 | 13 | 🌸 40 | **24** | 🎅 **Santa Boss Skin** + 🍭 500 |
  | 3 | 🌸 20 | 14 | 🎁 Present Shard | **25** | 🍭 **Candy Cane Trail** + 🍭 1,000 + 👑 5 |
  | 4 | 👑 1 Royal Chest | 15 | 🍭 300 | 26 | 🌸 100 |
  | 5 | 🍭 150 | 16 | 💰 Money boost 30 分鐘 | 27 | 🍭 600 |
  | 6 | 💰 Money boost 15 分鐘 | 17 | 👑 3 | 28 | 👑 5 |
  | 7 | 🧠 IQ boost 15 分鐘 | 18 | 🌸 50 | 29 | 🎁 Present Shard + 🌸 75 |
  | 8 | 🍭 200 | 19 | 🍭 400 | 30 | 🌟 全部 boost 30 分鐘 |
  | 9 | 🌸 30 | 20 | 🌟 全部 boost 15 分鐘 | **31** | 🎆 **2026 Ranger** + 🍭 1,000 |
  | 10 | 👑 2 | 21 | 🎁 Present Shard | | |
  | 11 | 🏃 Treadmill boost 20 分鐘 | 22 | 🍭 500 | | |
  已經有嘅皮膚／Trail 再攞 = 🍭 500。
- 🎅 **Santa Parade**（每 30 分鐘：本地時間 :00、:30）：Santa 雪橇（4 隻馴鹿，帶頭嗰隻紅鼻發光）由天邊飛入嚟、喺 Hub 上面兜圈 `PARADE_SECONDS` 120 秒、一路拋 `PARADE_PRESENTS` 26 份禮物（同一場每部機位置一樣；落地有金色光柱）。行過禮物 = 開；禮物留 `PRESENT_STAY_SECONDS` 240 秒（最後 20 秒閃）。執咗邊份記喺 `state.winterParade`（重新載入唔會再執）。開始有大字 + Ho ho ho + 雪橇鈴（近先聽到）。禮物內容（`PRESENT_LOOT`，%）：🍭 10–30 粒 49%（Issue #26 由 53% 減，讓位俾 🐭）、⚡ 隨機 boost 5 分鐘 12%、🌸 3–8 粒 12%、🧠 +5% IQ（最少 500）8%、👑 Royal Chest 6%、🦌 Festive Reindeer 5%（小朋友講嘅 5%）、🎁 Present Shard 2.5%、🎁 Present Ranger 1.5%（有咗 = 🍭 150）、🐭 Candy Cane Mouse 4%（Issue #26）。
- 🚂 **Holly Train**（每個鐘 :00 開 `TRAIN_OPEN_MINUTES` 10 分鐘，火車開入站；告示板倒數下一班）：喺月台撳 E 上車 → 閃避小遊戲（`src/hollyTrain.js`，自己一個 scene：雪林 + 3 條路軌）：A／D 或者 ← →（手機：兩邊大 ◀ ▶ 掣）轉路軌；3 粒 ❤️（`TRAIN_HEARTS`）；閃過 `TRAIN_DODGE_GOAL` 12 排（之後間中兩條路軌有嘢）→ 慢慢停喺 Holly Village → 開 🛍️ **Mini Shop**（嗰班車開住期間可以再開／再坐）。每閃一個 +3 🍭（`TRAIN_DODGE_CANES`）。撞晒 3 粒 ❤️ = 返站（車仲喺度可以再試）。
  | Mini Shop（`TRAIN_SHOP`） | 🍭 |
  |---|---|
  | 🧝 Elf Ranger | 1,500 |
  | 🎅 Santa（Legendary 寵物） | 3,000 |
  | 🎁 Random Pet Chest（Zombified／Meteoric／Demonic／Royal 隨機一個） | 300 |
  | 🌑 Eclipse Shard／☄️ Meteoric Shard／🔮 Halloween Shard／😈 Demonic Shard（「long gone」） | 1,200／900／600／1,500 |
  | ⚡ +10% Speed／🧠 +10% IQ（永久，最少 +1,000） | 200 每樣 |
  | 💰 Double Money 10 分鐘／🌟 全部 boost 10 分鐘 | 120／250 |
- 頂部細 pill：🎅 下一場 Parade 倒數／🚂 下一班火車幾點／🎄 Gift ready!
- 未做（之後階段）：Season Pass + Seasonal Shop（第 2 階段）、公告動畫（第 4 階段）。
- 要小朋友答：Reindeer 5% 係每份禮物（一場執 10 份左右 → 好易有）定係少啲？Festive Reindeer 個名 OK 嗎？月曆漏咗嘅日子俾唔俾補開？Mini Shop 價錢 OK 嗎？

### Issue #25 第 2 階段：❄️ Season Pass + Seasonal Shop（2026-11-29）
- 開關：同 Winter Event 一齊（`SEASON_ON` = `WINTER_EVENT_ON`；11 月 29 號起）。數值全部喺 `src/data/seasonPass.js`；進度 `src/seasonXp.js`（`state.seasonPass`）；UI `src/seasonPass.js`。
- 🎛️ 打開：右邊 🐾／⏱️ 嗰行頂多咗一粒會郁嘅 ❄️ **PASS** 掣（紅點 = 有嘢領）、**J** 掣、頂部 📜 掣（季節開緊 = 開 Season Pass；舊 Daily Quests 搬咗入 Challenges）。面板 3 個分頁：🎫 Pass、📋 Challenges、🛒 Seasonal Shop；北極光標題 + 落雪、tier 卡彈出動畫、可以領嘅發金光。
- ⭐ **Season XP**（`SEASON_XP`）：救動物 +20、答啱題 +5、繁殖機出寵物 +10、Parade 禮物 +8、Holly Train 到 Holly Village +40（未到 +15）、月曆 +50、開寶箱 +10、完成 Challenge +100。**每 tier 300 XP**，30 tiers（9,000 XP，大約玩 8–10 日）。
- 🎫 **Pass 獎品**（`PASS_TIERS`，全部免費）：1 🌸25 · 2 🍭150 · 3 ⚡Speed 15 分 · 4 🌸30 · 5 🧟 Zombified Chest ×2 · 6 🍭250 · 7 💰Money 20 分 · 8 🌸40 · 9 🔥 Fire Shard · **10** ☄️ Meteoric Chest ×2 · 11 🌸50 · 12 🧠IQ 30 分 · 13 🔮 Halloween Shard · 14 🍭400 · 15 😈 Demonic Chest ×2 + 🌸50 · 16 🌸60 · 17 ⏳ Time Shard · 18 🌟全部 boost 20 分 · 19 👑 Royal Chest ×5 · **20** 🌑 Eclipse Shard + 🌸75 · 21 🍭600 · 22 🌸80 · 23 🤠 Tame Shard · 24 🌟全部 boost 30 分 · 25 ☄️ Meteoric Shard + 🌸100 · 26 👑 ×10 · 27 🌸100 · 28 😈 Demonic Shard · 29 👽 Alien Shard + 🍭1,000 · **30** 🌌 Astral Reroll + 🌸150。（Pass 一共俾 680 🌸）
- 📋 **Challenges**（每日午夜換）：舊 3 個 Daily Quests（🎟️ Skin Tokens 照俾 + ⭐100）+ 2 個 ❄️ Winter Challenges（🌸10 + ⭐100）：開 N 份 Parade 禮物、坐 Holly Train 到終點、開當日月曆（12 月先有）、開 N 個寶箱、喺雪原救 N 隻、救 N 隻。
- 🛒 **Seasonal Shop**（🌸 Snowy Petals，每季最多 2,000 → 唔夠買晒，要揀）：
  | 貨品 | 🌸 | | 貨品 | 🌸 |
  |---|---|---|---|---|
  | 👑 Royal Chest | 3 | | 🧊 Frozen Shard（🧊 FROZEN ×6） | 150 |
  | ☕ Hot Cocoa Boost（2x 錢 10 分鐘） | 25 | | ❄️ Snowflake Trail（Luck x12） | 200 |
  | ⛄ Snowball Speed Boost（1.5x 10 分鐘）🆕 | 15 | | ⛄ Snowman Ranger | 300 |
  | 🎁 Golden Present 🆕 | 40 | | 🏃 Frozen Treadmill skin（跑步機 + 學生桌冰樣，可開關） | 350 |
  | 🐧 Penguin Chick（Rare，淨係呢度有） | 50 | | 🌌 Aurora Plot skin（冰地 + 北極光，可開關） | 400 |
  | 💎 Old Shard Pack（隨機舊 Shard）🆕 | 80 | | 🦴 Tundra Boss Skin（雪地原始人） | 500 |
  | 🏔️ Tundra Shard（🏔️ TUNDRA 雪毛 ×4） | 100 | | 🌨️ Blizzard Luck Trail（Luck x20） | 600 |
  | 🦊 Arctic Fox Kit（Epic）🆕 | 120 | | 🐙 **Luminous Cthulhu**（Eternal，你最勁寵物 ×1.5） | 1,000 |
  🆕 = 小朋友話「even more」我哋加嘅 4 樣。Golden Present：🍭80–200 25%、👑 ×2 25%、全部 boost 20 分 18%、🎁 Present Shard 17%、🦌 Festive Reindeer 8%、舊 Shard 7%。
- 🧊 新變異：**TUNDRA** ×4（`TUNDRA_MUTATION_MONEY`）、**FROZEN** ×6（`FROZEN_MONEY`）—— 之前冇 frozen 變異，新整；樣喺 `fireAura.js`。🐙 Luminous Cthulhu 同 🐉 Luminous God Dragon 計「最勁寵物」嗰陣唔計對方（唔會無限循環）。
- 🔐 控制面板 🎉 Events →「❄️ Season Pass」：+XP、跳去 Tier 0/10/20/30、+🌸、開 Pass、重設 Pass。Console：`game.season.open('shop')`。

#### Season Pass v2（小朋友 2026-11-30 答）
- 🐢 慢啲：**每 tier 600 XP**（30 tiers = 18,000 XP，大約 2–3 星期）。
- 🐾 Pass 有新寵物（淨係 Pass 有，唔喺 Shop）：**Tier 8** 🦭 Snowball Seal（Epic）、**Tier 15** 🐈 Frost Lynx（Legendary）、**Tier 22** ❄️ Yeti Cub（Mythic）；模型 `src/seasonTrackPets.js`。Index Special Pets「🎫 Season Pass」一組。
- 🏆 **Tier 30 大獎**：🦅 **Frostfall Phoenix**（Eternal，你最勁寵物 ×2，`FROSTFALL_PHOENIX_BEST_MULT`）+ 🧑 **Frostfall Champion** Ranger 皮膚 + 🏆「Frostfall Champion」稱號（My Stats 個名隔籬、Pass 頂）+ 🌸150。Tier 30 張卡特別大、彩虹框。Astral Reroll 搬咗去 Tier 29。三隻「最勁寵物 × N」（God Dragon 1.2、Cthulhu 1.5、Phoenix 2）計嗰陣唔計對方。
- 💪 🐧 Penguin Chick／🦊 Arctic Fox Kit：**買得好多次**、而且「OP」：每隻固定 $/秒（第一次計抽，`OP_PET_MONEY`）：Penguin $40M–$60M、Fox $60M–$90M（同強 Mythic 差唔多，冇 Eternal 咁勁）。
- 🛒 Shop 多 5 樣：🍪 Gingerbread IQ Boost（2x IQ 10 分）20、👑 Royal Chest ×10 25、🌌 Northern Lights Boost Pack（全部 boost 30 分）75、🎁 Present Shard 120、🦌 Festive Reindeer 450。
- 🐙 Luminous Cthulhu 重做（小朋友：「very ugly」）：發光宇宙八爪魚。

### Issue #25 Polish：最勁跑步機／學生桌、變異更突出、寵物靚啲（2026-11-29）
- 小朋友：「please make the BEST TREADMILL AND IQ TABLE UPGRADE look better」「please make the pets look excellent」「some of the MUTATIONS still doesn't pop out」。
- 💀 **Lv19 Shadow Realm 重做**（`src/shadowRealm.js`，玩法／數值／幽靈唔變）：變咗一艘**幽靈海盜船**：
  - 後面一支桅杆（瞭望台、兩條橫杆、斜繩）+ 一塊**破爛黑帆**（發紅光骷髏 + 交叉骨，有爛窿，會隨風郁）+ 頂部海盜旗（會飄）；個名牌喺骷髏上面、「★ Shadow Realm ★」喺帆下面（`hub.js` `applyTier` 調 `tierLabel`）。
  - 兩隻**巨型骷髏海盜爪**重做：由地上裂開嘅黑曜石堆伸出嚟（紅光裂口）、喇叭形爛紅海盜袖 + 金邊 + 白花邊 + 金鈕；前臂兩條骨、扇形掌骨、一節節指骨（骨節）、黑爪 + 紅光爪尖；兩隻手舉高「揸住」個名牌，手指慢慢抓、每 ~6 秒突然抓一下。
  - 螢幕／黑板：**肋骨框**（兩邊 4 條彎肋骨）+ 頂部脊骨 + 大骷髏（三角海盜帽 + 骷髏徽 + 紅羽毛、紅眼閃、**下巴每 7 秒笑一陣**）+ 後面交叉大骨 + 兩邊鐵鏈吊**綠色鬼燈籠**（會搖）。
  - 地上：兩級黑曜石八角台（紅邊、一圈細骷髏）+ **兩圈會轉嘅發光符文圈**（紅 + 紫，冇五角星）+ 貼地紫霧。前面寶箱（爆滿發光金幣 + 紅綠寶石）、插落地嘅爛船錨、四堆骷髏蠟燭（綠火）。
  - 頭頂黑紫雷雲：每 4.3 秒**紅色閃電**劈落桅杆頂或者其中一隻爪（每次形狀唔同），閃嗰陣雲同雲底紫光一齊閃。
  - 粒子：紅色火星升上天 + 綠色靈魂繞圈（一個 Points）。
  - 效能：唔郁嘅零件焊埋（每隻物料一個 mesh，`bake`）；會郁嘅（爪、骷髏、鐵鏈）每個轉軸入面同物料焊埋（`mergeChildren`）；冇 PointLight。
- 🛸 **Lv18 Alien 微調**（`src/alien.js`）：綠光太勁（Bloom 之後成部機白綠色）→ 接縫／水晶／核心光暗咗，見返紫色機身；「★ Alien Mothership ★」以前疊住個名牌 → 而家喺名牌下面。
- 測試：`hub.js` export 咗 `stationDebug`（`buildTreadmill`／`buildStudentTable`／`animateExtras`），可以喺測試頁淨係砌兩部機嚟影相。
- ✨ **變異更突出**（`src/fireAura.js`）：以前淨係身邊有特效，隻寵物本身冇變 → 遠睇或者特效細嘅（Tame、Time、Phantom、Spectral、Astral）好難認。而家**寵物本身都變**：每個變異一隻顏色 → 邊緣發光（rim）+ 少少染色 + 部分變暗（Eclipse／Demonic／Astral）+ 身上閃閃星（Astral／Meteoric／Time／Present）+ 鬼咁閃（Spectral／Phantom）。表 `SKIN`（每個變異 color／rim／tint／dark／stars／flicker，想改顏色改呢度）：
  | 變異 | 顏色 | 特別 |
  |---|---|---|
  | 🔥 Fire | 橙紅 | |
  | 🌑 Eclipse | 黑化 + 淡紫白邊（似日蝕光環） | |
  | 👻 Spectral | 青色 | 閃 |
  | 🟣 Phantom | 靛紫 | 閃；紫煙光咗（以前似泥） |
  | ☄️ Meteoric | 藍 | 星 |
  | 🌌 Astral | 粉紫 | 變暗 + 好多星 |
  | 😈 Demonic | 血紅 | 變暗 |
  | ⏳ Time | 金 | 星 |
  | 🤠 Tame | 琥珀 | 牛仔帽大咗、套索粗咗、沙塵淡咗 |
  | 👽 Alien | 螢光綠 | |
  | 🎁 Present | 聖誕綠（配紅絲帶） | 星 |
  - 疊咗幾種變異：顏色每 2 秒輪住轉。做法：寵物每件零件換一份「加咗 shader」嘅物料副本（cache 共用，唔加 draw call、唔加燈）；原本物料記喺 `mesh.userData.mutOrig`。寵物自己郁物料（皮膚彩虹、發光）會每格抄去副本（`syncSkin`，淨係近嘅寵物）。
  - ⚙️ Hide Mutations 照用：收埋特效時連顏色都變返原本（`showEntry` → `applySkin`）。Index 3D 睇圖／變異動畫（`force`）照顯示。
- 🐾 **寵物靚啲**（「make the pets look excellent」；影晒 50 隻普通動物嘅格仔，頭 20 隻 `animals20v3.js` 已經係第三版，冇大問題）：
  - 👀 **眼**（`modelKit.js` `cuteEyes`，好多舊款寵物 + 雪原／冬天／王國／Fuse／牧場寵物都用）：以前係扁平四方塊（遠睇似貼紙）→ 而家微微凸出嚟嘅橢圓眼、圓眼珠、一大一細兩粒微微發亮嘅反光，位置大細唔變。
  - 🐯 Sumatran Tiger：黑間條以前係貼喺身邊嘅直條，喺轉角凸咗出嚟（似梳）→ 而家係包住成個身嘅圓角黑圈（`wrapBand`，`animals30.js`）。
  - 🦏 Javan Rhino：皮摺以前係幾條獨立柱 + 背上一塊浮起嘅板（似疊積木）→ 包住身嘅深色皮摺圈 + 順滑膊頭隆起。
  - 🦧 兩隻猩猩 + 大猩猩、🐒 Golden Snub-nosed Monkey：面同嘴以前係四方板 → 圓面、圓嘴（猴仔藍面、朝天鼻、粉紅嘴唇都圓咗）。
### Issue #25 第 3 階段 v2：Winter Event 改良（2026-11-29 小朋友睇完要求，branch `winter2`）
上面 🚂 Mini Shop（`TRAIN_SHOP`）、閃 12 排就到站（`TRAIN_DODGE_GOAL`）已經冇咗，換咗做下面嘅無限火車 + 村莊交易。
- 🎄 **大聖誕樹搬位**：由 Catch & Tame 區搬去 Safety Zoo 南面條大路中間嘅 **Christmas Plaza**（`WINTER_TREE` = x 0、z 47.5、r 4.6、h 15.5、`plazaR` 8.6，`src/hubShape.js`）：圓形石板廣場（紅綠菱形馬賽克 + 金邊 + 薄雪）、拐杖糖矮欄（門口向北，對住 Safety Zoo／出世點，兩支大拐杖糖 + 金鈴）、月曆牌喺西北邊、四角拐杖糖燈柱、兩個雪人 + 禮物堆。12 月條路兩邊嘅樹籬讓位（`hubPark.js` 睇 `WINTER_EVENT_ON`），「OWNER'S GARDEN」牌移去 x -11。由出世點望過地塊閘口見到棵樹頂。
- 🚂 **Holly Train Station v2**（`src/hollyStation.js`，`winterHub.js` 叫 `buildHollyStation`）：紅磚邊月台 + 石板 + 黃線 + 紅地氈上車位 + 中間闊石級；成條月台上蓋（綠鑄鐵柱 + 金托架 + 紅瓦人字頂 + 紅白波浪簷 + 雪 + 花環彩燈 + 吊燈籠）；~~紅磚車站大樓 + 🕰️ 鐘樓~~（2026-11-30 小朋友要求拆咗：站名改為吊喺上蓋兩頭嘅「🚂 HOLLY TRAIN STATION」牌 + 西面一個獨立大招牌（綠鑄鐵柱、雪頂、花環彩燈、金星）；Holly Train 公告片最後拉遠改為由西北面望住上蓋 + 火車，標題卡放右邊）；🎟️ 售票亭；📋 DEPARTURES 告示板（`setDepartures`：下一班車時間 + 倒數，車喺度就「ALL ABOARD! Leaves in m:ss」）；長櫈、燈柱、聖誕樹盆、行李。火車（`buildHollyTrain`）加咗煤水車（煤 + 禮物）、第三卡車廂、拐杖糖角柱、紅白簷、紅色排障器、發光金星、會郁嘅金連桿；每卡車分開（`userData.cars`），小遊戲入面逐卡跟彎路。
- 🎅 **Santa 休息位 + Santa's Track**（`SANTA_REST` = x 19.2、z 29.5，車站西面；地氈、禾草、紅蘿蔔、燈柱喺 `winterHub.js` `buildSantaCorner`）：
  - 冇 Parade 嗰陣 Santa 坐喺雪橇（5 隻鹿，帶頭紅鼻）休息：鹿低頭食草、Santa 揮手；牌「🎅 SANTA'S SLEIGH」會變字（下一場 Parade 倒數／Santa 出咗去 Parade、幾時返）。
  - Parade（:00／:30）：由休息位起飛（`sleighAt`：Bezier 起飛 9 秒 → 兜圈 → Bezier 降落 10 秒返原位），兜圈飛低咗（`PARADE_PATH` r 16、y 10.5，唔撞棵樹）、金色閃粉尾巴、Santa 舉手**拋**禮物（`throwPose`），禮物先向上拋再成條弧線跌落地（有閃粉尾巴）。
  - 撳 E：第一次 = Santa 解釋 Parade（`santaTalk` 面板，有倒數同之後幾場時間）；之後 = 🎄 **Santa's Track**（`santaTrack` 面板）：每開一份 Parade 禮物 +1（`state.santaTrack = { season, presents, claimed, met }`，每季重新計），即時倒數下一場 + 之後 4 場時間，可以一次過「Claim all」。頂部 pill 有「🎅 Santa's Track gift!」。
  | 禮物數 | 獎 | 禮物數 | 獎 |
  |---|---|---|---|
  | 5 | 🍭 100 | 55 | 💰 Money boost 30 分鐘 |
  | 10 | 🌸 15 | 60 | 👑 2 Royal Chests |
  | **15** | 🍪 **Gingerbread Pup**（Rare） | 65 | 🌸 50 |
  | 20 | ⚡ Speed boost 15 分鐘 | **70** | 🦊 **Snow Fox**（Legendary） |
  | 25 | 🍭 250 | 75 | 🍭 750 |
  | 30 | 👑 Royal Chest | 80 | 🌟 全部 boost 30 分鐘 |
  | 35 | 🌸 30 | 85 | 👑 3 Royal Chests |
  | **40** | 🐹 **Elf Hamster**（Epic） | 90 | 🎁 2 Present Shards |
  | 45 | 🍭 400 | 95 | 🍭 1,000 |
  | 50 | 🎁 Present Shard | **100** | 🐧 **Nutcracker Penguin**（Mythic）+ 🍭 1,000 |
  （`SANTA_TRACK`，`src/data/winter.js`）
- 🐾 **4 隻新聖誕寵物**（`src/winterPets2.js`，資料加咗入 `WINTER_PETS` → Index ✨「🎄 Winter Event」同控制面板「🎄 Winter + 👑 Royal」自動有）：🍪 Gingerbread Pup（Rare，糖霜襪 + 糖鈕 + 搖尾）、🐹 Elf Hamster（Epic，精靈帽金鈴、捧住禮物、間中跳）、🦊 Snow Fox（Legendary，紅頸巾會飄、大鬆尾、雪花髮夾）、🐧 Nutcracker Penguin（Mythic，紅軍裝、高帽、揮金指揮棒、咔咔咬嘴）。全部 `biome: 10`。
- 🚂 **Holly Train 無限小遊戲**（`src/hollyTrain.js` 重寫）：路軌（中線每 1 米一個樣本）會彎、上落斜、入隧道（一級級雪山石壁、牆燈）、過木橋（下面冰河峽谷）；兩邊雪林、木屋（暖黃窗）、雪人、燈柱、聖誕拱門；佈景每 30 米一段砌／拆（instancing）。3 條路軌：A／D、← →、手機 ◀ ▶；撞到扣 ❤️（`TRAIN_HEARTS` 3，撞完 1.6 秒保護），閃過一排 +3 🍭，飄浮拐杖糖每粒 +2（`TRAIN_PICKUP_CANES`），間中有 ❤️ 補一粒心；速度由 14 慢慢加到 32 米／秒（`TRAIN_SPEED_UP` 每米 +0.006）。村莊：第一條 650 米（`TRAIN_FIRST_VILLAGE`），之後每 800 米再遠 150 米（`TRAIN_VILLAGE_GAP`）；村名 `TRAIN_VILLAGES`（Holly Village、Pinecone Hollow、Frosty Falls…）。停站 → 🏘️ **Village Trading Post**：每次隨機 3 樣（`TRAIN_VILLAGE_ITEMS`，跟 `weight` 抽，已經有嘅皮膚／Trail 唔出），買完可以 🚂 Keep riding（Space）或者 🏠 Go home（H）；🍭 每到一條村同埋完場都即刻入袋。HUD：❤️、📏 距離、🍭、下一條村幾遠。測試：`game.winter.ride()`、`.jump(米)`、`.shop(i)`。
  | 村莊交易（`TRAIN_TRADE_POOL`） | 🍭 | 出現機會（weight） |
  |---|---|---|
  | 🧝 Elf Ranger | 1,500 | 6 |
  | 🎅 Santa（Legendary） | 3,000 | 5 |
  | 🍪 Gingerbread Pup（Rare）／🐹 Elf Hamster（Epic）／🦊 Snow Fox（Legendary）／🦌 Festive Reindeer（Mythic） | 600／1,400／3,500／6,000 | 8／6／3／1.5 |
  | 🎁 Random Pet Chest／👑 Royal Chest | 300／700 | 12／8 |
  | 🎁 Present Shard／🌑 Eclipse／☄️ Meteoric／🔮 Halloween／😈 Demonic Shard | 1,000／1,200／900／600／1,500 | 6／4／4／4／4 |
  | ⚡ +10% Speed／🧠 +10% IQ | 200 | 10 |
  | 💰 Double Money 10 分鐘／🌟 全部 boost 10 分鐘 | 120／250 | 10／8 |
  | 🌸 25 Snowy Petals | 180 | 8 |
  | ❄️ **Frosty Trail**（新，Luck x6，`data/luck.js` `event: true`） | 2,500 | 3 |
- 🎨 **Plot Skins**（Safety Zoo 閘口左邊「🎨 PLOT SKINS」牌，同右邊升級牌對稱；`src/plotSkins.js`、`src/plotSkinKit.js`、`src/plotSkinsWinter.js`、`src/plotSkinsIndex.js`，數值 `src/data/plotSkins.js`／`src/data/plotSkinRewards.js`）：淨係改外觀（圍欄 + 閘門柱 + 入面地板），位數／錢照跟升級等級。撳 E → 鏡頭飛去 Safety Zoo 正面即場預覽，◀ ▶／A D 轉款（鎖住嘅都睇到，有 🔒 + 價錢／點樣攞），Enter = 買／換，E／Close 返去。`state.plotSkinsOwned`、`state.plotSkinEquipped`（null = 升級樣）、`state.plotSkinRewardsSeen`。
  | 皮膚 | 價錢 | 皮膚 | 價錢 |
  |---|---|---|---|
  | ⛄ Snowman | 750 🍭 | 🌲 Taiga | $500K |
  | 🍭 Candy Cane | 1,000 🍭 | 💡 Festive Lights | 150 🌸 |
  | 🎁 Present | 1,250 🍭 | 🧊 Ice Palace | 300 🌸 |
  | 🍪 Gingerbread | 1,500 🍭 | （Aurora 留俾 Seasonal Shop） | |
  - 🎨 **一個地方換皮膚**（2026-11-30 小朋友要求）：🌌 Aurora（Seasonal Shop 買，`state.auroraPlot`）而家係 Plot Skins chooser 入面一款（商店 7 款之後、Index 獎勵之前；未買 = 🔒「❄️ Seasonal Shop: 🌸 400」）；Seasonal Shop 再冇「Turn on/off」掣，買咗顯示「✔ Yours! Equip at 🎨 Plot Skins」，買嗰下自動著（`equipPlotSkin('aurora')`）。做法：`state.plotSkinEquipped = 'aurora'` → `hub.js applyPlotSkin` 用升級樣 + `hub.plot.setAurora(true)`（`seasonCosmetics.js` 鋪冰地 + 北極光）；舊存檔 `auroraPlotOn` 自動轉做著 Aurora。BIGGER SAFETY ZOO 升級牌第二行由「Skin: X」改做「Level N: X」（唔再似換皮膚牌）。Control Panel 照舊。
  - 📖 **Index 獎勵皮膚**（唔使撳攞，跟 `state.indexFound` 即時計，舊存檔一開就有）：完成一個生態區 Index → 🌳 Rainforest Revival（Deforestation）、🐠 Coral Reef（Ocean）、🐦 Bird Sanctuary、🐧 Penguin Floe（Arctic）、📦 Rescue Depot（Smuggler's）、💎 Crystal Mine（Mining）、🍄 Enchanted Grove（Kingdom）、🦣 Mammoth Tundra（Tundra）；全部動物 → 🧭 Nature's Wild Explorer；Special Pets：🎃 Pumpkin Patch（Halloween）、☄️ Meteor Crater、😈 Hellfire（Demonic + Witch Tower 蛋）、🤠 Wild West Ranch（Catch & Tame）、👑 Royal Treasury（Royal Chest + Winter Event 寵物）。Index 面板（2026-11-30 小朋友要求）：每個生態區頭有「🎨 Reward: <skin>」牌仔（地板細色板 + 🔒 got/total／✔ Unlocked），Animals 分頁頂有 🧭 Nature's Wild Explorer，Special Pets 對應嗰幾組（Halloween / Catch & Tame 放喺組標題）都有（`rewardChip`，`src/indexPanel.js`；CSS `.ix-reward`）。
- 🧑 **3 款聖誕護林員皮膚會郁**（`src/rangerOutfits.js`）：🎆 2026 Ranger（「2026」金↔白發光、頭頂煙花、帽波波閃）、🎁 Present Ranger（頭頂蝴蝶結擺 + 彈、絲帶尾飄、3 個細禮物圍住轉）、🧝 Elf Ranger（帽尖金鈴叮噹 + 閃、尖帽跟腳步彈、鞋鈴擺、行路留低閃粉腳印）。企定同行路都郁；最低畫質冇粒子。

### Issue #25：🎬 公告短片 Announcement Cutscenes（2026-11-30，小朋友要求）
- ❌ **拆咗**舊嘅 Enchanted Kingdom 開門公告片（`playKingdomReveal`，「The countdown is over... the gate is OPENING!」）：王國到咗日期（或者 `bigButton`）就即刻開，唔再等片（`state.kingdomSeen` 已冇用，留喺存檔唔郁）。
- 🎬 新檔 `src/cutscenes.js`（+ `src/cutscenes.css`）：同 `movie.js` 一樣嘅黑邊電影感，但鏡頭用 Catmull-Rom spline 順滑飛（`movie.js` 加咗 `path(t)` 同 `className`）、右下 ⏭ Skip 掣（撳任何掣／滑鼠都跳過）、深藍磨砂玻璃大標題卡（同 `panels.css` 一樣）+ 新寵物相（`petPic`）、自己嘅音效 `cineSting`／`cineBoom`／`cineWhoosh`／`cineChime`／`cineAurora`。每段每個玩家睇一次：`state.cutscenesSeen = { tundra, xmasTree, hollyTrain, parade, season }`。
  | 片 | 幾時播 | 內容 | 長度 |
  |---|---|---|---|
  | ❄️ `tundra` | `TUNDRA_ON` + 王國開咗，玩家得閒 | 王國魔法森林 → 飛過拆咗嘅後牆入雪原 → 冰瀑布 → 抬頭見北極光 → 王座上嘅 Ice Mammoth → Glaciernorath 吼（下顎向下張大口、震 + 白閃）→「THE WINTER TUNDRA IS HERE!」+ 8 隻雪原寵物 | 18 秒 |
  | 🎄 `xmasTree` | Winter Event 開緊 | 由北面高空飛過雪地 Hub → 圍住 Christmas Plaza 大聖誕樹兜 → 230 粒大燈泡由下而上一圈圈着 → 頂嘅星發光（光暈 + 光芒）→「The Winter Event is here! Open a gift every day in December」+ 聖誕寵物 | 14 秒 |
  | 🚂 `hollyTrain` | Winter Event 開緊（雪地 Hub 載入咗） | 隧道口低角度：火車（片自己一架，真嘅暫時收埋）噴住煙衝出嚟、鈴聲 + 汽笛 → 騎喺火車頂跟住入站 → 停站「Pssshhh」大團蒸氣 → 升高拉遠「All aboard the Holly Train! Ride, dodge and trade at the villages」 | 13 秒 |
  | 🎅 `parade` | 第一次喺 Hub 見到 Parade（就嚟開始 3 秒內） | 鏡頭喺雪橇位等 Santa → 跟住真嘅雪橇起飛 → 喺地上望上天見佢帶住鹿飛過 → 標題 | 約 12–15 秒 |
  | 🌌 `season` | 第一次開 Season Pass | 2D 北極光卡（蓋住面板）：「SEASON 1 / FROSTFALL」+ 4 隻 Pass 寵物 | 7 秒 |
- 排隊：`tundra` → `xmasTree` → `hollyTrain`，每段之間最少 4 秒（`GAP`），要「得閒」1.5 秒先播（教學做完、冇面板／問答、冇抱動物、唔喺小遊戲／Boss 場／Halloween）。Parade 優先；Parade 20 秒內就嚟開始就唔開其他片。播完返返原本個位置。
- 重播：控制面板 🎉 Events →「🎬 Cutscenes」（✔ = 睇過；「Mark all as not seen」）。測試：`game.cutscenes.play('tundra'|'xmasTree'|'hollyTrain'|'parade'|'season')`、`game.cutscenes.reset()`、`game.movie.timeScale`。
- `winterEvent.js` 加咗 `winter.parade`（`status()`、`sleighAt`、`sleigh`、`startIn(秒)`）俾 Parade 片跟住影。

### Issue #26：聖誕更新執漏（2026-12-01，小朋友開嘅 [Bug] Issue）
- 🚂 **Holly Train 手機掣**：◀ ▶ 被手機搖桿／JUMP／USE（`#touch-ui`，z-index 20）遮住 → 坐火車期間收埋 `#touch-ui`（`body.in-holly-train`），火車 HUD z-index 7 → 25。
- 💬 **Santa 對話泡泡**：撳 E → Santa 頭頂出對話泡泡（3D sprite，`sizeAttenuation: false` 所以喺畫面大細固定），一個個字打出嚟（有細「嘟」聲 `santaBlip`），每句 3 秒自動下一句，E = 快啲／下一句；最後一句「Press E to see my Track!」→ 再撳 E 開 🎄 Santa's Track。第一次見講 Parade + Track 點玩；之後打招呼（隨機）+ 幾多份禮物到下一份獎 + 下一場 Parade 時間。行開 7.5 米或者開面板就收。Parade 緊（Santa 唔喺度）照舊直接開 Track。舊 `santaTalk` 面板仲喺度（`game.winter.talk()`）但 E 唔再用。
- 🎁 **月曆禮物重畫**：每格係一份真禮物（盒 + 有雪嘅蓋 + 蝴蝶結 + 日子吊牌），6 款花紙輪住（`p0`–`p5`：紅白點、綠金斜紋、藍雪點、拐杖糖紋、綠格、湖水綠金點）；⭐ 大日子 **Dec 24 / 25 / 31 固定**係閃金禮物（紅絲帶 + 反光掃過 + 發光）；今日嗰份會跳、蓋郁郁；開咗嘅蓋歪埋一邊、獎品彈出嚟。小朋友講「the golden ones day is random」：其實大日子一直都係 24/25/31，以前淨係多粒細星分唔出 → 而家成份金色；已經喺 Issue 問佢係咪想要隨機日子。
- 🐙 **Luminous Cthulhu v3**（`seasonPets.js`）：小朋友「very very ugly it's a monster」+ #25 參考圖 → 企起身行路嘅翼魔：八爪魚頭、6 條觸手鬍鬚、兇狠斜眼、大胸膊 + 發光爪、肩膊／前臂尖刺、背脊一對蝙蝠翼（發光翼骨，兩面都發光）、全身白藍閃電紋（會閃，間中大閃）、腳下藍光圈 + 電火花。
- 🐭 **3 隻聖誕老鼠**（`src/xmasMice.js`，`WINTER_PETS` 加咗，`WINTER_MODELS` 包埋）：🍭 Candy Cane Mouse（Rare，Parade 禮物 4%）、🍪 Gingerbread Mouse（Epic，Holly Train 村莊交易 1,200 🍭，weight 7）、🔔 Jingle Bell Mouse（Legendary，村莊交易 3,200 🍭，weight 3）。圖案（斜紋、糖霜邊、雪花冷衫）用 canvas 貼圖畫喺圓身上（用方塊貼會凸出嚟）。稀有度／價錢係我哋定，問咗小朋友。
- 📣 **What's New 公告**（`src/whatsNew.js`；`cutscenes.js` 排隊第一個 `news`，`state.cutscenesSeen.news`）：落雪 + 彩燈全畫面，大標題「THE CHRISTMAS UPDATE IS HERE!」，7 張卡一張張彈出（Winter Tundra、Fusion Altar、Christmas Calendar、Santa Parade、Holly Train、Season Pass + Shop、Royal Chest + 新變異），有片嘅卡有 ▶ Watch（閂公告即刻播嗰段片）；右邊 📣 掣（`#side-news-btn`）隨時再開。控制面板 Cutscenes 列表都有。
- 🎄🛷 **聖誕樹 + Santa 雪橇搬位**（小朋友喺 Issue 揀咗地圖 A：「the tree was blocking the way」「Santa was blocking the train」，要擺埋一齊）：`WINTER_TREE` → (11, 50.5)，`plazaR` 8.6 → 7，新加 `gateA`（門口方向，向西北對住 Safety Zoo；圍欄、大拐杖糖、月曆牌、邊石缺口都跟佢）；`SANTA_REST` → (22, 48)（廣場東邊、火車站南面）；火車站獨立大招牌 `hz` 37.2 → 32.5 讓位。南路回復原狀（樹籬 z 44–58、燈柱、Owner's Garden 牌 x -7.5，`hubPark.js` 嘅 `plazaOnRoad`）；雪人／禮物堆改為跟住棵樹擺；沿牆嘅樹避開廣場同 Santa。地圖 `docs/issue26-hub-map.png`。
- 📣 What's New 第 2 版（小朋友：「include everything in one like say more」）：12 張卡，每張 2–4 點：Tundra、Fusion、Calendar、Santa Parade + Track、Holly Train、Christmas Pets、Season 1、Seasonal Shop、Royal Chest、新變異、Plot Skins、新畫面 + 音樂。

### Issue #27（2026-12-01）：短片唔好一入就播、公告去 Discord、👔 Owner 幫手
- 🎬 **短片**：小朋友「when you join theres too many cutscenes」→ 唔再一入遊戲排隊播；每段等第一次發生先播：❄️ `tundra` = 第一次入 Enchanted Kingdom／Winter Tundra（`ctx.where()`）、🎄 `xmasTree` = 第一次行近大聖誕樹（`plazaR` + 9 米）、🚂 `hollyTrain` = 第一次行近火車站（15 米）或者喺 Hub 時第一班車到站（`winter.trainOpen()`）、🎅 `parade`／🌌 `season` 照舊。
- 📣 **What's New 拆咗**（「NOT SHOW IN GAME BRUV」）：`src/whatsNew.js` 刪咗、📣 掣冇咗；公告全文（Discord 格式，< 2000 字）貼咗喺 Issue #27 俾小朋友 copy 去 Discord。
- 👔 **Owner 幫手**（`src/ownerHelper.js`；對話泡泡抽咗做 `src/speechBubble.js`）：打贏 🔬 Laboratory Boss（`state.labBossDefeated`）之後：
  - 有 Happy Machine 好咗 → Owner 由吊床起身、沿 x -12.8 條路行去部機前面（`OWNER_WALK_SPEED` 4.5）、舉手收（`collectPet` + `afterCollect`，入你背包、有 Skin Tokens）→ 行返吊床瞓 `OWNER_REST_SECONDS` 60 秒（`balance.js`，小朋友可以改）。頭頂細牌：💤 倒數／😎 Waiting for pets／🐾 Going to collect!／😴 Nap time!
  - 喺佢隔籬撳 E → 藍邊對話泡泡一句句講（第一次多兩句多謝 + 講佢會幫你），建議：有機好咗、有動物未放入機、而家買得起嘅升級（跑步機／學生桌／Happy Machines／Safety Zoo，平嘅先）或者要儲幾多錢、Safety Zoo 有空位（Equip Best）、下一個 Boss 要幾多 Speed／IQ。`state.ownerMet`。
  - 未打贏：行近吊床提示「Beat the 🔬 Laboratory boss and he will work for you!」。播緊片（intro／movie／結局）佢唔郁。
  - 測試：`game.owner.wake()`、`.talk()`、`.advice()`、`.why()`、`.W`。

### Issue #29（2026-12-01）：「Mobile too laggy」
量度（Hub，向住聖誕樹）：每格 1,524 個 draw call、112 萬三角形、10 盞 PointLight 開住（大部分喺 Halloween／地獄世界，隔幾千米都照計）。
- 💡 **遠處燈唔計**（`perfCull` 喺 `main.js`）：每 0.5 秒睇每盞 PointLight／SpotLight，離鏡頭遠過 `distance + 25` 就唔計（用 `layers.set(31)`，唔郁 `visible`）；低／最低畫質最多計最近 2 盞。Hub 由 10 盞 → 1 盞。
- 🔭 **低畫質縮短可視距離**：畫質 ≤ 低（手機）時鏡頭 `far` = 霧嘅距離 + 30（最少 120）——霧外面本身睇唔到。天空（`world.js`）同 Secret Beach 星空 shader 改用 `.xyww`，永遠喺最遠，唔會俾切。
- 🧩 **低畫質遠處細節**：成組喺 110 米（`DETAIL_DIST`）外嘅嘢唔畫（layers）；🔬 實驗室入面嘅細節（`labLive`，~430 件）離實驗室 45 米外唔畫。
- 📱 手機自動畫質由「最低」開始（冇影、細解像度）；想靚啲自己撳 G。
- 🐛 手機頂部「Parade／Train／Gift」條橫額（`#winter-banner`）同時有 `top`（hud.css）同 `bottom`（winterEvent.js 舊 CSS）→ 拉到 240px 高，三粒標籤變咗遮住角色嘅紅綠紅大膠囊 → `bottom: auto` + `align-items: flex-start`。
- 結果（手機模式，同一個位）：1,524 → 668 draw calls、112 萬 → 58 萬三角形；出世點 1,019 → 539。
- 未做（大工程）：Hub 好多細嘢冇焊埋（`bakeStatic`），全部世界一開始就砌晒（記憶體／載入時間）；要再快就要逐個系統合併／遲啲先砌。

### Issue #30（2026-12-02）：「Mobile is too laggy… can't even claim the Christmas presents without crashing」（小朋友：唔好閂）
- 📱 **唔再開新 WebGL context 影細相**：寵物相（`animalPics.js`）、皮膚相（`skinPics.js`）、商店預覽（castle／echo／echoQuest／meteor）、跑步機／繁殖機縮圖（`hub.js`）以前每批都 `new THREE.WebGLRenderer`（= 新 WebGL context）。手機（尤其 iPhone）context 好少又食記憶體 → 開禮物 → 快捷欄／背包要影新相 → 再開 context → 當機。新 `src/thumbRenderer.js`：`makeThumbRenderer()` 喺手機（`state.device === 'mobile'`）借用遊戲本身嘅 renderer，影落 render target、讀返 pixel（線性 → sRGB 查表）、放落普通 2D canvas（`toDataURL` 照用）；電腦照舊開自己嘅 renderer。`main.js`：`setMainRenderer(renderer, { share })`。手機模式測試：開 Index 影 65 張相，新 WebGL context = 0。
- 🎁 月曆手機版：唔用 `drop-shadow` 濾鏡同反光動畫（`body.mobile .xm-door …`）。
- 🎉 Parade 禮物彩紙：物料都 dispose（以前每開一份漏一個 PointsMaterial）。
- 同 Issue #29 嘅改動一齊：手機最低畫質、遠處燈／細節唔畫。
- 📱 2026-12-02 下晝 小朋友補充「And the tracks and the Christmas tree」（行去火車路軌／聖誕樹都當機）→ 因為 Issue #27 改咗短片「第一次行近先播」，佢一行埋去就播 3D 公告片（砌多架火車／恐龍、鏡頭飛過成個 Hub）。手機版（`state.device === 'mobile'`）唔播 3D 公告片（tundra／xmasTree／hollyTrain／parade），淨係出公告字 + 記低睇過；控制面板重播照播。

### Issue #38：lag v3（2026-12-11 小朋友：「its still laggy」「AND STILL LAGGY」，手機同電腦、成日都卡、多動物時更卡）
**量度**（無畫面 Chromium，淨係睇數量唔睇 fps；「滿級存檔」= 22 隻變異寵物喺 Safety Zoo、跑步機／學生桌最高級、Happy Machine Lv6、地塊 Lv13）：
- CPU：遊戲自己啲 JS 唔夠每格 2%；其餘幾乎全部係 three.js 每個 draw call 嘅工夫（`uniformMatrix4fv`、`bindVertexArray`…）→ **卡嘅主因係 draw call 太多**，唔係邏輯。
- 記憶體：geometry／texture／heap 去完唔同地方會升（世界係行近先砌），但企定冇再升，冇見到漏。setInterval 5 個、rAF 每格 2 個（正常）。
- 最大嘅「食 draw call」（每格，高畫質）：
  | 邊樣 | 之前 | 點解 |
  |---|---|---|
  | 🧬 5 部 Happy Machine 升級裝飾（Lv5–8） | ~1,400（Lv6：每部 234 + 影 216） | 每部 130–150 件細零件，每件畫兩次（畫面 + 影）；有部分會郁（龍翼、尾、隕石）所以之前冇焊 |
  | 🏃 跑步機／📚 學生桌每級裝飾 | ~350 | 同上 |
  | 🐾 Safety Zoo 圍欄皮膚（Lv13 Godfall） | ~290 | 16 個位 × 幾件 |
  | 🧍 自己個護林員公仔（第三身） | 174（90 + 影 84） | 102 件零件 —— **未改**（見下面） |
  | 👹 生態區門口 6 隻 Boss | ~300（喺 Hub 望落生態區） | 另一個 session 改緊 `bosses.js` —— **未改** |
  | ✨ 22 隻寵物嘅變異特效 | ~220 | 已經有 LOD —— 未改 |
  | 🐋 王國 Royal Skywhale／👼 Isotope Angel | 212 + 134（望到王國嗰陣） | 冇用動物焊法 |
- 生 26 隻野生動物（入夜／Giant Pets 每 30 秒）：`spawnAll` 大約 45 毫秒（電腦）→ 一下細卡；未改（見下面）。

**改咗**（全部樣子一樣：同一格用焊咗 vs 原本零件各畫一次比較像素，960×540 入面最多 1–4 粒像素有 ≤ 1–2 色階嘅分別）：
- 🆕 `src/motionMerge.js`：「會郁嘅裝飾」焊法。`queueMotionMerge(root, animate, { scenarios, movers })` —— 第一次見到先試行 `animate()` 三百幾次（分幾格做，每格 ≤ 2 毫秒），搵出邊件會郁；
  會郁嘅做「骨」（同 `animalMerge.js` 一樣，成舊同物料嘅零件焊做一舊 SkinnedMesh，GPU 跟骨郁），唔郁嘅按物料焊埋；原本零件留喺 layer 30（其他代碼照搵到）。
  安全網 `verifyMotionMerges()`（`main.js` 每格畫之前叫）：唔郁嘅零件／骨有任何嘢俾人改過（換樣、收埋、加嘢）→ 嗰格即刻拆返、記低、遲啲再焊（最多 6 次）。第一次用嘅骨 shader 喺背景編譯（`mergeGfx()` 借 animalMerge 個 renderer）。
- `hub.js`：5 部機嘅 Nature／Mountain／La Combination／Dragon's Lair／Meteoric／Alien／Godfall 裝飾、跑步機／學生桌每級裝飾、地塊皮膚（Godfall／Futuristic 會郁嘅照郁）都交俾 motionMerge；`tickMotionMerge(time)` 喺 `updateHub` 尾。
- `enchanted.js` Royal Skywhale、`kingdomParkour.js` Isotope Angel：補 `animalName` + `queueAnimalMerge`（動物焊法）。
- 開發 console：`game.motionMerge()`（幾多舊焊咗）、`game.motionMergeAB(false)` 用返原本零件畫（比較用，下一格安全網會自己拆返再焊）。

**結果**（同一個版本、同一時間、滿級存檔、高畫質，每格 draw call）：
- Happy Machine 前面 2,780 → 1,544（-44%）；Safety Zoo 4,443 → 3,411（-23%）；跑步機 3,452 → 2,669（-23%）；Hub 出世點 3,201 → 2,643（-17%）；Biome 1 2,721 → 1,949。
- 每部 Lv6 機：畫面 234 → 59、影 216 → 30。Lv5 Dragon's Lair 133 → ~40 件、Lv8 Godfall 136 → ~60。
- 王國望住 Isotope Angel／Skywhale：664 → 584。
- 最低畫質（手機預設，冇影）：Happy Machine 前面 1,356 → 740（-45%）；Safety Zoo 1,792 → 1,384；跑步機 765 → 617；王國 901 → 683。生態區入面冇改（± 幾十係野生動物／Boss 行嚟行去）。

**未做（要小朋友揀／大工程）**：
- 🌫️ 霧外面嘅嘢：高／中畫質霧喺 220 米已經全白，但鏡頭照畫到 500 米（王國喺 Biome 4 都照畫，一千幾個 draw call）。唔畫會令遠處山／城堡嘅剪影消失（霧色同天空唔完全一樣）→ 改唔改要小朋友揀。
- 🧍 自己個公仔（174 個 draw call，永遠喺度）：可以用同樣嘅骨焊法，但佢俾好多系統郁（皮膚、拎嘢、姿勢、坐騎），風險大，冇做。
- 👹 6 隻生態區 Boss（~300）：另一個 session 改緊 `bosses.js`，佢哋改完可以用 `queueMotionMerge`／動物焊法。
- 🦋 王國 50 隻水晶蝴蝶（250 個 draw call）：翼係半透明（要排次序），唔可以就咁焊。
- 🐾 `spawnAll` 一次過起 26 隻動物（~45 毫秒）：可以分幾格起，但會改到公告／Admin Abuse 嘅次序，冇做。

### Issue #38：lag v4（跑步機／繁殖機）（2026-12-12，小朋友：「its the treadmills the machines they all have entities loading each ms」「what about the lag fix」）
**量度**（無畫面 Chromium + swiftshader，滿級存檔：跑步機／學生桌 Lv21、繁殖機 Lv8 Godfall 5 部都做緊、地塊 Lv13、22 隻寵物）：
- 跑步機／學生桌每級裝飾、5 部 Godfall 機嘅動畫（JS）其實好平：成個 `updateHub` 每格 ~0.2–0.4 毫秒（熱身咗嘅電腦；遊戲入面量到 ~1 毫秒），入面每級裝飾 ~0.02、5 部機 ~0.05。主要嘅卡仲係 **draw call（GPU）**，即係 lag v3 嗰樣。
- 真係浪費嘅：望唔到（喺你後面／畫面外）嘅機照每格郁、粒子照每格重寫再上載 GPU、跑步機短片喺你後面都照每秒畫 24 次（成張 640×372 圖上載）、升級牌同 Safety Zoo 牌每格砌字 + 計晒全部寵物 $/s。
**改咗**（近睇樣子一樣：同一格「新」vs「舊零件 + 唔跳過」逐粒像素比較，跑步機、學生桌、繁殖機、地塊 0 粒唔同）：
- `animalMerge.js`：`setAnimalViewer` 而家記埋畫面範圍（frustum）；新 `boxOutOfView(盒)`／`sphereOutOfView`：盒喺可視距離外、後面 40 米外、或者（四邊加大 16 米，個影都計埋）完全喺畫面外 → 今格點都睇唔到。
- `hub.js`：跑步機／學生桌（`STATION_REACH`/`TOP`）、繁殖機（`MACHINE_REACH`/`TOP`）、地塊睇唔到 → 每級裝飾、機裝飾、機入面隻動物、地塊寵物手腳、地塊皮膚裝飾唔郁（全部跟時間計，望返嗰格即刻啱）；短片淨係喺附近 **同埋** 望到先畫；離你 60 米以上（`FAR_ANIM`，Hub 外面）嘅機裝飾隔格先郁；升級牌淨係等級／夠唔夠錢變先重畫；Safety Zoo 牌每秒 5 次。
- `motionMerge.js`：跑步機／學生桌機身、繁殖機機身都焊（同物料焊埋，會郁／會收埋嘅唔焊）；唔受光物料（MeshBasic）壓扁／拉長都可以做骨；安全網 `verifyMotionMerges` 睇唔到嘅唔使檢查（入返畫面嗰格先檢查，唔會畫錯）。
- 其他：雪原落雪、王國（鯨魚、螢火蟲）、Fusion 洞粒子、沙灘海浪喺畫面外都唔郁（`tundraArt.js`、`enchanted.js`、`fusionChamber.js`、`biomes.js`）。
- 冇改：Boss（另一個 session 改緊 `bosses.js`／Boss 皮膚，之前半做咗嘅 Boss 焊法拎走咗）。
**結果**（同一格、同一個版本「開／關」比較，`updateHub` 每格）：跑步機前面 0.31 → 0.20 毫秒、繁殖機 0.21 → 0.16、地塊 0.30 → 0.19、Hub 背住 0.22 → 0.16、望出 Hub 外 0.37 → 0.23（-25%～-40%）；入面每級裝飾 0.022 → 0.012、Godfall 機 0.053 → 0.037。畫面外嗰陣粒子／短片唔再上載 GPU。

### Issue #38：lag v5「一件公仔 = 一舊」（2026-12-12，小朋友：「can you well make them an object like games like steal an egg having crazy textures but not laggy?」）
Roblox 遊戲嘅做法：每個角色／Boss 係一舊（或者好少舊）mesh，顏色／花紋喺紋理或者頂點入面，唔係幾百件細零件。我哋照做，**樣子唔變**（同一格焊咗 vs 原本零件逐粒像素比較：Hub、Boss 1、Boss 2、Christmas Square 0 粒唔同；換皮膚之後最多 3 粒邊位）。
- 🎨 **顏色焊法**（`src/motionMerge.js`）：淨係顏色唔同（其他設定一樣）嘅物料焊做同一舊 —— 每件零件嘅顏色寫落頂點（vertex colour），用一隻共用物料（白色 + `vertexColors`）畫。物料之後俾人改咗（顏色、閃下閃下）→ 安全網即刻拆返，記住嗰隻物料「會變」，之後照普通焊法。
- 🧍 **公仔模式**（`queueMotionMerge(root, animate, { rig: true, joints, settle })`）：第一次見到某件零件變咗唔即刻當佢會郁（可能係換皮膚），再焊過；3 秒內再變先當會郁；30 秒冇事 tries 重新計。
  - 護林員公仔（`thirdPerson.js`）：試行郁晒腳、膝、手、手踭、頭、身 → 佢哋做「骨」，成個公仔同設定嘅零件焊做一舊 SkinnedMesh（同動物焊法一樣）。頭頂放寵物嗰格 `headSlot` 唔焊（`userData.mmSkip`）。**174 → 40 個 draw call**（畫面 + 影）。
  - 10 隻生態區 Boss（`bosses.js` `queueRigMerge`）：試行 `animateRig`（企定 + 跑）。皮膚（Santa／Demonic…）着咗會自動拆返再焊。Boss 1 隻 **177 → 62**（剩低嘅係頭頂牌、光環、碎片、星星）。
  - Owner（`hubPark.js`）、🍀 Luck Machine、🎰 Santa RNG（`joints: 'groups'`：每個 Group 當關節）、🛷 Santa 雪橇 + 鹿（`winterEvent.js`，試行「休息」同「飛」）。
- 🌑 **影一舊過畫**（新 `src/shadowProxy.js`）：太陽個影每件會投影嘅 mesh 都要另外畫一次。焊咗嘅動物／Boss／公仔／裝飾，同一副骨（或同一個框）入面嘅焊件再焊多一舊「淨係畫影」嘅（唔理物料，只分正反面），原本焊件就唔投影 → 影嘅 draw call 少一半以上，影嘅形狀一樣（同一堆三角形、同一副骨）。平時 `visible = false`，`renderer.shadowMap.render` 嗰陣先開（`installShadowProxies`，main.js）；物料 `colorWrite`／`depthWrite` 都係 false，萬一俾人開咗都睇唔到。
- ❄️ **唔郁嘅焊件再焊**（`queueStaticBatch`）：Christmas Square／Hall 嘅 bakeStatic（每隻物料一舊，140 幾舊）睇 8 秒冇變就用顏色焊法再焊；之後物料變咗即刻拆返。
- 開發 console：`game.motionMerge()`（多咗 `staticBatches`）、`game.shadowProxies()`、`game.motionMergeAB(false)`（連顏色焊件一齊換返原本）。

**結果**（無畫面 Chromium + swiftshader，低畫質，滿級存檔（22 隻變異寵物、跑步機 Lv21、繁殖機 Lv8、地塊 Lv13），每格 draw call = 畫面 + 影，同一個時間段「舊版 → 新版」）：
  | 位 | 舊版（畫面 / 影 / 合共） | 新版 | 少咗 |
  |---|---|---|---|
  | Hub 出世點（向北） | 812 / 1,004 / 1,816 | 722 / 624 / 1,346 | -26% |
  | Hub 中間（望住繁殖機、地塊） | 1,333 / 1,091 / 2,423 | 998 / 612 / 1,610 | -34% |
  | Biome 1 Boss 前面 | 815 / 231 / 1,046 | 656 / 116 / 771 | -26% |
  | Christmas Square／Hall | 1,118 / 465 / 1,583 | 792 / 255 / 1,046 | -34% |
  - 自己個公仔 174 → 40；Biome 1 Boss 177 → 62；Hub 中間啲動物（畫面 + 影）668 → 365。
- swiftshader 係用 CPU 扮 GPU，每格時間主要係畫像素，唔準；draw call 先係 CPU 嘅主要工夫（lag v3 量過），真電腦／手機會快好多。
- 相：`docs/pics/lag5-*.png`（新版）。

**未做**：
- 🐾 寵物／動物嘅顏色焊法：變異皮膚（`fireAura.js` 換物料副本 + 每格抄顏色）同動物焊法纏埋，風險大；而家影已經一舊過畫，畫面仍然係每隻物料一舊（每隻 ~15）。
- 🏭 Happy Machine Godfall 裝飾（每部 ~65）、王國水晶蝴蝶（半透明）、Hub bakeStatic（12 月會鋪雪 → 換物料）冇用顏色焊法。
- 🚂 Jolly Train（`src/bunker/jollyTrain.js`，停喺 Christmas Square 東邊）：204 件、每件自己一隻物料 = 每格 ~300–400 個 draw call，係 Christmas Square 最大嘅一樣；Bunker 代碼屬另一個 session，冇郁。

### Issue #39：Lag v6 (mobile)（2026-12-13，小朋友：「make MOBILE NOT TO LAGGY LIKE STEAL AN EGG BASICALLY VERY DETAILED TEXTURE AND E-SIGNS BUT NOT LAGGY AT ALL」）
**量度方法**：無畫面 Chromium + swiftshader，扮 iPhone（390×844、`is_mobile`、觸控、devicePixelRatio 3），揀 📱 MOBILE 等遊戲自己揀手機設定；滿級存檔（22 隻變異寵物喺 Safety Zoo、跑步機／學生桌 Lv21、繁殖機 Lv8、地塊 Lv13）。
慢嘅無畫面瀏覽器焊嘢好慢（每格只俾 2 毫秒），所以量之前用 `game.settleMerges()`（開發用）一次過做晒排緊隊嘅焊，量到嘅係「玩咗一陣之後」嘅樣。
- 手機本身已經係：最低畫質、解像度 0.7（細過 1，唔使再減）、冇影、冇 Bloom（直接 `renderer.render`，冇 EffectComposer）。
- 所以手機卡嘅主因仍然係 **draw call**（每格幾百到一千個）同三角形數量。

**改咗**：
- 🎨 **物料表焊法**（`motionMerge.js` `uberMat`／`paintUber`）：以前顏色焊法淨係焊「淨係顏色唔同」嘅物料；但 bakeStatic 嘅物料好多連 roughness／metalness／發光都唔同（Christmas Hall 69 隻物料有 18 種 roughness、18 種發光色）。
  而家 MeshStandardMaterial 嘅 roughness、metalness、emissive × emissiveIntensity 都寫落每個頂點（`aRM`、`aEm`），共用物料嘅 shader 讀頂點個數代替 uniform → 同一件嘢每個頂點個數一樣，畫出嚟一樣，但幾十隻物料變一舊。
- 🧱 **全部 `bakeStatic` 自動再焊**（`world.js`）：焊完排 `queueStaticBatch`（8 秒冇變先焊，物料一改即刻拆返）。地塊（`hub.js`，皮膚會逐件開關）用 `{ batch: false }` 唔焊。winterHub 唔使自己再排。
  - 分堆（`clusterGroups`）：大細差唔多、中心近先焊埋（唔係嘅話遠處本身唔畫嘅嘢會一齊畫，三角形會多咗；試過粗嘅分格 → 出世點三角形 +30%，而家 ±1%）。
  - 每格最多焊一組（費事一下卡）；成組已經唔喺場景（例如 Witch Tower 換層）會唔再記住。
- 🐾 **動物／寵物都用物料表焊法**（`animalMerge.js` `uberKey`／`uberProxy`，共用 `src/uberMat.js`）：以前每隻物料一舊（一隻 ~15 個 draw call），而家唔透明嘅普通 Standard 零件焊做一舊。
  變異皮膚：焊件先用共用物料，焊完叫 `setAnimalReskin`（`fireAura.js` 註冊 = `applySkin`）換返變異物料（皮膚 shader 會先行物料表 shader，兩樣一齊用）。
  安全網：物料啲數（顏色、roughness…）變咗（例如眨眼變色）→ 記住呢隻物料「會變」、拆返再焊（以後佢自己一舊）。
  會郁嘅裝飾（`motionMerge.js` 繁殖機、護林員、Boss…）都用埋（安全網用完整設定比較）。
- 🚂 Holly／Jolly Train 每個轆 5 件 → 2 件（`winterModels.js` `wheelSet` 用 `mergeStatic`，成個轆照轉）。
- 💡 最低畫質（手機）最多計 1 盞 PointLight（低畫質照舊 2 盞）。
- 📱 手機揀中／高畫質（G）：解像度最多 1.25（以前 1.5；手機 devicePixelRatio 成 3）。最低／低畫質照舊 0.7／0.85。
- 樣子：同一格「焊咗 vs 原本零件」逐粒像素比較（中畫質有影、手機最低畫質）：最多差 2/255 色階，同兩格之間本身嘅雜訊一樣；變異顯示／收埋都試過（得 3 粒像素有細分別）。
- 開發 console：`game.settleMerges(n)`、`game.staticsDebug()`、`game.animalMergeAB(false)`（用返原本零件畫，比較用）、`game.setMutationFxHidden`、`game.addFireAura`。
- 試過但冇用：手機遠處細動物唔畫（areaCull）——動物唔係 areaCull 嘅單位，冇分別，拎走咗。

**結果**（手機設定，最低畫質、解像度 0.7、冇影、冇 Bloom、1–2 盞燈；同一時間舊版／新版輪住量，冇 Admin Abuse、冇 Jolly Train；每格 draw call，三角形）：
  | 位 | 舊版 | 新版 | 少咗 |
  |---|---|---|---|
  | Hub 出世點（向北望生態區） | 442（69 萬） | 308（66 萬） | -30% |
  | Hub 出世點（向南望入 Hub） | 944（151 萬） | 626（155 萬） | -34% |
  | Safety Zoo 入面（望住繁殖機） | 1,112（149 萬） | 746（152 萬） | -33% |
  | Christmas Square／Hall | 292（60 萬） | 247（60 萬） | -15% |
  | Christmas Square（Jolly Train 停喺度，:25–:50） | 541 | 397（未計動物焊法） | -27% |
  | Biome 1 | 358（48 萬） | 298（51 萬） | -17% |
  | ❄️ Tundra | 259（46 萬） | 222（47 萬） | -14% |
  - geometry 數量都少咗（Hub 1,375 → 1,112）；texture 一樣。三角形 ±3–7%（野生動物隨機出，Hub 入面多咗少少係因為焊埋咗嘅動物用「全部姿勢」嘅範圍判斷畫唔畫）。
  - swiftshader 用 CPU 扮 GPU，fps 唔準（主要係畫像素）；真手機上 draw call 係 CPU 嘅主要工夫。
- 相：`docs/pics/lag6-hub-before/after.png`、`lag6-safety-zoo-before/after.png`、`lag6-christmas-square-before/after.png`（390×844 手機畫面）。Hub 嗰對「舊版」啱啱撞正 🌌 Rune Sky（:50–:55）所以天係紫色，唔關焊法事。

**未做**：
- 🐾 會郁嘅寵物零件（`pet-body-other`，Safety Zoo 每格 ~55）同變異特效（~70：粒子、光圈）仍然各自一舊。
- ✨ Godfall 繁殖機嘅符文 Sprite（5 部 × 13 = 63）、Hub 半透明光圈／牌（MeshBasic 透明 ~110）：半透明要排次序，冇焊。
- 🧱 12 月 Hub 鋪咗雪嘅 bakeStatic 物料（雪 shader）唔用物料表焊法（要再加一層 shader 組合）。

### Issue #31（2026-12-02）：📢 ADMIN ABUSE（小朋友：每個星期日；「each AA there's a script and fun events」）
- **時間**：星期日（本地時間）第一次入遊戲、冇短片播緊（等 4 秒）就開始，30 分鐘（`AA_LENGTH`）。每個存檔（帳號）自己計：`state.aa = { key, date, start, got, snow }`；reload 照計返過咗幾耐繼續（動物再出、活動接返、對白唔再講）；完咗唔會再嚟；Reset Progress 保留 `state.aa`（唔可以 reset 再玩）。
- **劇本**：`src/adminAbuse.js` 嘅 `AA_SCRIPTS`（日期 → 劇本，冇嗰日就用之前最近嗰份）。第一份 `'2026-12-06'` = 小朋友 Issue #31 寫嘅。step：`say`（Afreaky 講嘢，喺日夜時間下面，有聲）、`boost`（`luck/size/machine/money/treadmill/table/speed`，`aaMult` 喺 `src/aaBoost.js`，同其他活動／Boost 相乘）、`spawn`（`{ name, biome, size, muts, count, needSpeed }`，`extra` 動物唔計上限）、`act`（main.js handlers：parade、train、eclipse、cosmic、blossom、superSanta、present、tameShards、goldPresents、boss）。
- **右下角** `#event-dock`：📢 Admin Abuse 計時 + 隨機活動牌 + 🎄 牌（全部由頂部中間搬落嚟）。
- 🌌 **COSMIC 變異** ×7（`COSMIC_MONEY`；樣 `fireAura.js` BUILD.cosmic：螺旋銀河 + 細星球）；**Cosmic Weather**：天紫 + 星星，新出野生動物 `COSMIC_WEATHER_CHANCE`=25% 係 COSMIC（`aaWeather.cosmic`）。
- 🌸 **Blossom Weather**：花瓣 + Hub 6 棵櫻花樹，撞落去 = 👑 Royal Chest（每棵一次）。🌸 **Super Santa**：Parade 禮物 = 5–100 Snowy Petals（季度上限照計）。🎁 **Giant Present**（Hub）：100 🌸 + Yeti Cub + $100M + 500 🍭。🤠 5 Tame Shards（森林）、🎁 10 Golden Presents（Hub，冇 Reindeer）。全部 `src/aaWorld.js`，執咗記 `state.aa.got`。
- 新寵物（`src/data/adminAbuse.js` + 模型 `src/aaPets.js`）：🎅 **Christmas Bros**（Mythic，$30M–50M/秒（2026-12-03 小朋友話太勁，由 $300M–500M 減），Smuggler's 出）、⛄ **Good Snowman**（Mythic，$10M–15M/秒，打贏雪人）。
- ☃️ **Evil Snowman Boss**（`src/snowBoss.js`，場地 `src/snowArenaShape.js` x 2400）：手拍（紅圈）→ 攰咗打手 `HAND_HITS`=20 → 斷手 + 跌帽 + 溶 → 掟雪球（中咗慢）→ 瞓覺打頭 `HEAD_HITS`=40（每次瞓 5 秒）→ 溶 → 跳落窿返 Hub + Good Snowman。10 分鐘；南邊有出口。進度 `state.aa.snow`。測試 `game.snow.debug.*`。
- 🌑 **Eclipse 修好**：天空 shader 自己個太陽唔再同日蝕分開（以前天上兩個太陽）；低畫質／手機 `camera.far` 短過 300 米都睇到日蝕。Admin Abuse 可以開長過 3 分鐘（`forceEvent(id, duration, start)`）。
- 🧹 **HUD**：彈出字同大字公告搬上頂部、細啲，會自動排喺 Admin Abuse 對白下面（`--aa-bottom`）。
- 🔐 **控制面板**：新密碼（只存 SHA-256），要喺 ❄️ 冰洞（雪原秘密隧道盡頭 Fusion 大洞）撳 Q 先出密碼格；舊解鎖作廢（`adminUnlocked2`）。**2026-12-03**：朋友用 AI 插件（Sider）破解咗（舊密碼寫咗喺 public Issue）→ 換隨機密碼（淨係私下話小朋友知，唔好寫喺 GitHub），再作廢一次（`adminUnlocked3`）。網頁冇辦法禁止瀏覽器插件；遊戲全部喺瀏覽器行，識改 code 嘅人始終改得到，真係要鎖實要伺服器。🎉 Events →「📢 Admin Abuse」：Start now／+1／+5 分鐘／Stop／Reset。
- 測試：`game.aa.start()／skip(秒)／stop()／reset()／status()`、`game.aaWorld`、`game.spawnPet(name, biome)`。
- **未做（等小朋友講）**：「before 3pm 要等到 3pm 先玩 pt 2 Christmas event」、Ranger Gym 真係閂？、12 月 15 號嗰場嘅劇本。

### Issue #33（2026-12-05）：「Sunday update」（好大，分階段做）
- ✅ **Admin Abuse 重新排時間**（`AA_DEC_6` 喺 `src/adminAbuse.js`）：小朋友話「spawns everything one by one… the rest is broken」= 頭 26 秒出晒動物，之後 7 分鐘冇字 → 動物分開出、每個 Boost／活動開始同完都有細字（`stepLabel`、`ended`）、對白顯示耐啲、細字最多 4 行。Boss 改喺第 790 秒（`aa.actAt('boss')`）。
- ✅ **☃️ Evil Snowman**：開場短片（`playIntro`：🍕 Afreaky 薄餅笑臉 + Owner 行入雪林 → 地震 → 雪人撞穿地 → 打飛 Owner）；新招式輪住嚟 `PATTERN`（拍、拍、掃、冰刺、拍、懶拍）：拍有蓄力 + 💥 震波圈（跳過）、🌀 橫掃（跳過）、🧊 冰刺一行；❄️ 雪花粒子（`createSnowFx`）。測試 `game.snow.debug.attack('sweep'|'spikes'|'slam'|'lazy', pos)`。
- ✅ **天氣活動入隨機時間表**（`events.js`）：🌌 COSMIC WEATHER、🌸 BLOSSOM WEATHER（Hub 6 棵櫻花樹 → Royal Chest，記 `state.weatherGot`）、🍀 SPAWN LUCK（`SPAWN_LUCK_EVENT`=3，`eventMult.luck`）、🌑 Eclipse 唔再 adminOnly。
- ⏳ 未做（次序）：Hub 聖誕區擴大（O=）+ 聖誕樹／Santa 搬位 + 🎰 Santa RNG 機（E 抽、I 睇機會／升級，每 5 抽加價，20 隻新聖誕動物 + 15 隻舊動物）+ Machine Bros（Fusion + RNG 機可愛版）；中間小遊戲每 30 分鐘換（雪原 Catch & Tame、Snowball Fight、Santa Driver、Tree Decorator；E 玩、R 換 $100K；第一名 0.1% 小遊戲寵物）；雪原 Icrohe NPC、瀑布秘密房 Yeti → Yeti 打 Mammoth 短片 → Humpyeti（第 9 隻）、雪原裝飾（冰封 King Mammoth、彩色光）；🚂 Jolly Train（取代 Holly Train 小遊戲）→ Snowy Bunker 生存模式（職業、40 種冰怪、物資、Minecraft 背包…）；改善行路動畫。
- ❓ 等答：Jolly Train 要寫實槍（AKM、AWM…）→ 之前家長決定用魔法武器，要家長批；20 隻新動物名；Jolly Train 時間 :25–:50。

### Issue #33：🎰 Santa RNG Machine（2026-12-05）
- `src/santaRng.js`（部機 `SANTA_RNG` (-7, 52) 喺 Hub 南面入口隔籬），數值 `src/data/santaRng.js`，寵物模型 `src/santaPets.js`（20 隻新聖誕動物 + 15 隻舊雪地動物）。
- E = 抽（$50K 起，每 5 次 ×1.08），I（喺部機隔籬）= 機會率 + 🍀 Luck 升級（x1→x3）；手機行近出「📊 Chances」掣。`state.santaRng = { spins, luck }`。測試 `game` 冇 hook，用 `santaRng.debug`。
- 未做：Machine Bros（fuse + RNG）— fuse 機 Issue #16 拆咗，要問小朋友。

### Issue #33：❄️ Christmas Square（Hub「O=」，2026-12-05）
- 12 月（`WINTER_EVENT_ON`）Hub 東面圓牆 z 9–39 拆咗，駁住 `XMAS_SQUARE`（x 30–112、z 4–44，`src/hubShape.js`，`inXmasSquare`）。牆／地板／行路／`whereIs`（= 'Hub'）喺 `src/world.js`；裝飾 `src/xmasSquare.js`（winterHub.js 叫）。
- 搬咗：🎄 聖誕樹 `WINTER_TREE` (70, 24)、🛷 Santa `SANTA_REST` (98, 37)、🎅 Parade 喺廣場上面兜（`PARADE_PATH`），一半禮物跌喺廣場；🎰 Santa RNG (46, 40)。
- 🚂 Holly Train 收咗（`HOLLY_TRAIN_ON = false` 喺 `src/data/winter.js`；12/6 AA 劇本嘅兩段 train 刪咗）。之後 Jolly Train 取代。
- 廣場中間留咗位俾之後嘅小遊戲。

### Issue #33：🎮 Christmas 小遊戲（2026-12-05，第 1 個：❄️ Snowball Fight）
- 舞台 `MINI_STAGE` (50, 12.5) 喺 Christmas Square（`src/xmasGames.js`）：每 30 分鐘（真實時鐘）輪一個，E 玩、R 轉（$100K，`MINI_REROLL_COST`，只係呢一輪），`state.xmasGames`。
- 場地 `MINI_FIELD` (3200, 0) r 36（`src/miniFieldShape.js`，world.js 行路／位置名「🎮 Mini Game」）。
- ❄️ Snowball Fight（`src/snowballFight.js`）：你 + 5 個機械人，90 秒，執發光雪球堆，click／手機 THROW 擲，最多中人贏。
- 獎（暫定，小朋友冇講）：`MINI_REWARDS` 第 1：120 🍭 + 30 🌸、第 2：80 + 20、第 3：50 + 12、其他：25 + 6。
- 未做：Santa Driver、Tree Decorator、Tundra Catch & Tame；第一名 0.1% 小遊戲寵物（未有寵物）。測試 `game.xmasGames.debug.start()/.skip()`。

### Issue #34 留言（2026-12-05 夜）
- 🎰 Santa RNG：大 1.6 倍（`SCALE`）、搬去廣場入口北邊（`SANTA_RNG` (50, 8.5) 喺 hubShape.js）、拐杖糖塔、霓虹環、跑馬燈、全息投影器；🔮 轉緊時部機前面（`HOLO_FWD`）閃過藍色全息寵物，出結果變真色轉圈，平時頭獎全息。
- 🎮 小遊戲搬入 Hub：Hub 東半邊大圓場 `MINI_FIELD` (22.5, 28) r 10.5（`src/miniFieldShape.js`，圍牆兩邊都行唔過），西邊門口 + 大屏幕；冇人玩嗰陣機械人自己打雪仗（`demo()`）。廣場個舞台拆咗。
- 🛷 Santa 大 1.4 倍（`SANTA_REST.s`）、搬去廣場入口南邊 (50, 39.5)；❄️ Season Pass 大牌 `SEASON_BOARD` (40.5, 32) 撳 E 開 Pass。
- ☃️ Evil Snowman：冇出口（打贏或者夠鐘先返 Hub）。
- 🎄 小遊戲 2：Tree Decorator（`src/treeDecorator.js`）：你 + 3 個機械人各一棵樹，120 秒，地上跌裝飾（🔴 1 分、🍬 2 分、⭐ 5 分），最多拎 5 件，返自己棵樹（門口嗰棵）撳 E／Click／HANG 掛。小遊戲而家 2 個，R 轉得。每個遊戲有 `show(on)`（雪仗嘅雪堡 collider 跟住加／減）。
- 🛷 小遊戲 3：Santa Driver（`src/santaDriver.js`）：喺大圓場入面 3 條圓形跑道兜圈，A/D／◀ ▶ 轉線，閃煤炭／Grinch 陷阱／壞雪人，執 🎁（+25 米），3 粒心，越行越快；名次跟米數（`SD_PLACES` 1500／800／350）。玩緊 `lockMove`（main.js 唔郁 WASD），玩家每格擺喺雪橇上面（ctx.place）。冇人玩雪橇自己兜圈閃嘢。
- 🤠 小遊戲 4：Tundra Catch & Tame（`src/tundraTame.js`）：大圓場入面 9 隻雪地動物（Penguin Chick、Arctic Fox Kit、Emperor Penguin、Snowy Owl 2 分、⭐ Mitten Bunny 3 分），行近會走；Click／🪢 LASSO 向前拋（`TT_RANGE` 7 米、`TT_ANGLE` 32°，冇升級），對 3 個機械人，90 秒。4 個小遊戲齊晒（未做：第一名 0.1% 小遊戲寵物，等小朋友講樣）。

### Issue #33：🦍 Yeti + 雪原新嘢（2026-12-05）
- `src/yetiQuest.js`（玩法）、`src/yetiModels.js`（Yeti／Humpyeti／Icrohe 模型）、`src/yetiShape.js`（冰洞 `YETI_CAVE` (3000, 0) r 20，world.js 行路／位置名「🧊 Yeti Cave」）。
- 🧊 Icrohe：雪原入口 (9, maxZ-26)，E 一句句講提示（Fusion 冰磚隧道、瀑布）；放咗 Yeti 之後講 Humpyeti。
- 🌊 大瀑布（x -24）腳有個發光冰窿，行入去 = 落冰洞；冰洞南邊冰梯 E 返上去。
- 🦍 冰封 Yeti + 4 條鐵鏈：E 打 `YETI_HITS`（6）下 → 🎬 23 秒短片（行出傳送門 → 打低 Ice Mammoth → 王座藍色魔法符號 → 拋你返雪原入口）。`state.yetiFreed`；之後 Yeti 企王座隔籬、符號長期轉。
- 🐋 Humpyeti（Legendary，`needsYeti`，`animalsInBiome` 放咗 Yeti 先出），喺 Tundra 組。
- 🦣 右邊崖壁結冰 King Mammoth（×6 + 金冠）、✨ 90 粒七彩 wisps。
- 測試：`game.yeti.fall()/go()/free()/icrohe()/king()/reset()`。

### Issue #33：🚂 Jolly Train + ❄️ Snowy Bunker 生存模式（2026-12-05 夜）
- 家長 2026-12-05 批咗**寫實槍**（AKM、AWM…）：淨係喺 Snowy Bunker 用，目標淨係冰怪（冇人、冇動物、冇血：冰怪碎冰／溶）。Halloween 魔法武器唔郁。
- 小朋友中途加：「make the reloads, aims, the guns more cooler + add melees」、「make custom guns but make it look good not like the halloweens」、「add icey mutants into the family and bosses」。
- 🚂 **Jolly Train**（`src/bunker/jollyTrain.js`）：Christmas Square 東邊車站 `JOLLY_STATION`（`hubShape.js`；樣借 `hollyStation.js`，而家收 opts）、每個鐘 **:25–:50** 停站，E 上車。冬天 banner 有時間。控制面板 Events → ❄️ Snowy Bunker（Force Jolly Train、直接去、+1000 冰球、解鎖全部職業）。
- ❄️ **Snowy Bunker**（`src/bunker/`，API 分工見 `src/bunker/API.md`）：自己一個 scene + 鏡頭（main.js 見 `bunker.active` 就畫佢；轉頭照用 Hub 滑鼠）。
  - 🏠 大堂 `lobby.js`：3 個難度台（🟢 Easy 1 km／🟡 Medium 5 km／🔴 Hard 10 km）、🧊 Frozen Shop、🎭 Class Stall、🚂 返程月台。
  - 🏙️ 結冰城市 `city.js` + `cityArt.js`：一段段起（60 米），入得去嘅大廈／店舖（槍舖、藥房、超市、貨倉）、梯、天台、Boss 箱（打低 Boss 先開到），終點 Safe Zone。
  - 🧊 40 種冰怪 `monsters.js`／`monsterModels.js`／`data/iceMonsters.js`（含 Icy Mutant 家族 5 隻 + 6 個 Mini-boss，其中 Glacial Abomination、Cryo Mutant Overlord 係變種），越遠越勁，跌 ❄️ Ice Balls（`state.iceBalls`）。
  - 🔫 寫實槍 + 🔪 近戰 + 🔧 配件 `gunHand.js`／`gunModels.js`／`data/bunkerGuns.js`：右鍵瞄準（紅點／全息／4x／8x 鏡）、換彈動畫、後座力、彈殼；彈藥有限。
  - 🎒 Minecraft 款背包 `inventoryUI.js`：盔甲 4 格、副手、27 + 9 格、Shift-click 即搬、R 自動排、合成 + 📖 配方書（`items.js` 嘅 `RECIPES`）。
  - 🏃 `fps.js`：跑（Shift）、跳、攀（Space 貼住矮牆）、爬梯、滑鏟（跑緊撳 C）。肚餓（`HUNGER_DRAIN`）唔會自己回血 → 繃帶／Med Kit（撳住左鍵用）。
  - 🎭 10 個職業 `data/bunkerClasses.js`（F = 技能）：Starter（免費）、Speedy 60、Healer 150、Ninja 250（二段跳、毒鏢）、Builder 350（廢料起牆）、Gunsmith 450、Snowy Boulder 600（雪球彈 3 下先溶）、Armoured Golem 750、Necronemesis 1000（靈魂召喚靈狼）、Flamethrower 1400（最勁、換油好慢）。暫定價錢，小朋友可以改。
  - 🧊 Frozen Shop `data/frozenShop.js`：🌠 **Aurora Shard**（新變異 AURORA ×9，`AURORA_MONEY`，樣喺 `fireAura.js` BUILD.aurora）、Frozen Shard、🎁 Christmas Crate、下一局用嘅 Perk（Med／Ammo／Food／Armour Pack、Lucky Charm）。
  - 🏁 終點獎 `RUN_REWARDS`（冰球 + 🍭 + 🌸 + Christmas Crate，Hard 30% Aurora Shard）；暈低 / 放棄 = 冰球留一半。
  - 📻 對講機教學（第一次詳細：背包清咗但 Hub 嘢唔會唔見）。
  - 測試：`game.bunker.start('easy')`、`.dist(900)`、`.god = true`、`.give('awm')`、`.ice(5000)`、`.win()`、`.die()`；`game.jolly.force = true`。
### Issue #33 留言（2026-12-06）
- 📣 AA 劇本加咗介紹新嘢嘅對白（300–388 秒、1525 秒）；尾段 1770 秒 🎬 `krampus` 短片（`src/krampusScene.js`，場景 `KRAMPUS_LAB` x 3300：科學家整雪怪 → 玻璃艙閃電 → 😈 Krampus 升起）。Krampus 樣跟小朋友張圖（`src/krampusModel.js`）。測試 `game.krampus()`。
- 🐾 小遊戲寵物（`src/data/miniGamePets.js` 數值、`src/miniGamePets.js` 模型）：第一名 0.1%（`MINI_PET_CHANCE`）：Tree Decorator → 🎅 Decorator Santa、Santa Driver → 🦌 Reindeero and Santa、Snowball Fight → ❄️ Snowdilo（全部 Mythic，$25M–45M/秒）；Tundra Catch & Tame 累積套中 100 隻 ⭐ Legendary（金色動物）→ 🌲 Taiga Golem（Eternal，$50M–80M/秒，`state.xmasGames.legend`）。測試 `game.xmasGames.debug.forcePet()`、`.legends(100)`。
- 今日（12/6）已經玩咗 AA 嘅存檔：控制面板 Admin Abuse → Reset 再 Start 先見到新對白同短片。

### Issue #33 留言（2026-12-06 03:30）第 1 部分
- 🏠 Snowy Bunker 大堂細咗 + 有天花（`src/bunker/lobby.js`、`shape.js`：48 × 44 米室內、9.5 米天花、鋼樑、燈帶、喉管、防爆門）；🎭 Class Stall 重做（霓虹牌、帳篷、10 個職業海報板、櫃枱、公仔）。
- 🎮 小遊戲場搬走：`MINI_FIELD` 而家喺 (3200, -400) 自己一個地圖（四圍松樹）；Hub 東半邊淨係留 `MINI_PORTAL` 傳送門 + 大屏幕，撳 E 傳送。
- 🔮 Santa RNG 全息搬去部機隔籬（`HOLO_POS`）：投影台、掃描線 shader、光環、光點、名牌。
- 🏚️ Ranger Gym 塌咗（`src/gymRuins.js`，`GYM_BROKEN = true` 開關；`gym.broken` → 唔開、入唔到，舊 code 保留）+ 🥷 Collab Ranger 困喺鐵樑下面：撳 E 8 下抬起（停手會跌返），救咗 `state.collabRangerSaved`，之後坐喺 Safety Zoo 隔籬鎚仔石台（`HAMMER_SPOT`），撳 E 講 6 句。Secret Beach 傳送門照用。測試 `game.collabRanger.go()/press()/save()/sit()/reset()`。

### Issue #33 留言（2026-12-06 06:2x）
- 📢 `AA_VERSION = 2`（`src/adminAbuse.js`）：今日玩咗舊版劇本嘅存檔（`state.aa.ver` 冇／細過）會自動再開一場新版（有介紹對白 + Krampus 短片）。
- 🎮 小遊戲場大咗：`MINI_FIELD.r` 14 → 26；雪仗雪堡／雪球堆跟住散開 + 多 4 個雪堡；Catch & Tame 16 隻動物；Tree Decorator 樹喺 0.55r、地上最多 24 件；入場位離牆遠啲（第三身鏡頭唔會撞牆）。傳送門搬咗去 Hub (11, 50.5)（以前聖誕樹位）。

### Issue #33 留言（2026-12-06 08:15–08:30）
- 🧍「the hell is this guy」= 雪仗機械人（紅衫細路）企喺 (0,0,0)（Hub 北閘）：小遊戲 demo 淨係玩家近先 `update`，機械人未擺位。`xmasGames.js` 開 demo 即刻行一格擺入場。
- 🔤 Frozen Shop 黑字：小朋友張相係舊版（未 reload）；新版（52b79f0）字已經係白色，Class Stall 都睇得清。
- 😈 新 Mini-boss（`data/iceMonsters.js`、模型 `monsterModels.js` `FAM.krampus`／`FAM.mech`）：**KRAMPUS**（tier 3，Easy 都會出；衝、尖叫、掟雪球、叫 Evil Snowman）、**Festive Scientist Machine**（tier 4：Mutated Scientist 坐玻璃艙、聖誕燈、聖誕帽、拐杖糖大炮；三連發、震地、冰雹、冰地、叫雪人）；新普通怪 ⛄ **Evil Snowman**（tier 2，`FAM.snowman`）。共 43 種。
- 🔫 後座力：淨係 `CAMERA_KICK`（`data/bunkerGuns.js`：Deagle、兩支散彈、Kar98k、AWM）先彈鏡頭，其他槍鏡頭唔郁（手上把槍仲有少少動畫）。
- 👀 視野：`BUNKER_FOV` 72 → 85（`bunker.js`）。
- ♻️ 冰怪：普通怪留咗喺後面 `RECYCLE_BEHIND` 55 米（或者 120 米外）就消失；附近 70 米唔夠一半最多隻數，每幾秒喺你前面／兩邊 30–48 米爬新嘅出嚟（`monsters.js` `updateRefill`，`mobs.setArea`）。

## Issue #37（2026-12-08）：Krampus' Dimension + Krampus design change
- 😈 **Krampus 重做**（`src/krampusModel.js`，新 `buildKrampusRig()`／`krampusFx()`；Bunker `FAM.krampus` 共用同一個樣，0.68 倍）：保留小朋友張圖全部元素，加火尖拐杖糖大角、白熱眼 + 火尾、發光裂紋、尖金膊甲、鐵鏈 + 金鈴／拐杖糖鈎、發光煤袋、樺樹枝、拖住詛咒聖誕波、5 粒浮游詛咒波、煙圈 + 火花、爛披風（背後發光雪花）；短片吼叫／Bunker 尖叫時 Rage 8 秒。
- 🔒 **Krampus' Dimension 傳送門**（`src/krampusPortal.js`，Hub (9.8, 38.6) 面向西，Safety Zoo 同 Mini Game 傳送門之間）：鎖住、行埋去彈「🔒 Krampus' Dimension is locked... coming soon!」，唔傳送。測試 `game.krampusPortal`。
- ⛰️ **Lv20 Titan Peaks**（`src/titanPeaks.js`）$400B、10M–15M/秒；🌠 **Lv21 Starfall Heights**（`src/starfall.js`）$1T、15M–25M/秒（`TITAN_*`／`STARFALL_*` 喺 balance.js；共用小工具 `src/tierKit.js`）。
- ⚔️ **繁殖機 Lv8 Godfall**（`src/godfall.js`）$75B：一次放 3 隻（`triple`，機記錄有 `third`）、50% 出 ⚔️ GODFALL（`GODFALL_MONEY` ×12，樣喺 `fireAura.js` `BUILD.godfall`）、唔再出 Meteoric／Alien。機會率同倍數係我揀，問咗小朋友。
- ⚔️ **地塊 Lv13 Godfall**：$75B（`PLOT_GODFALL_COST`）、錢再 ×3（Futuristic ×3 → 總共 ×9）。
- ✨ 3 條新 Trail（`src/data/luck.js`）：Moonbloom 5T（Luck ×22）、Godfall 7.5T（×25）、Titan Peaks 15T（×30）；Luck 數係我揀。

## Issue #38（2026-12-09）第 2、7、11 項（其餘項目由另一個 session 做）
- 🔒 Krampus' Dimension 傳送門：先搬去西南牆，之後小朋友 10:34 話「next to the minigame」→ 東南牆 Mini Game 隔籬（53°）→ 10:51「NOT that close」→ 而家喺南門大路西邊、同 Mini Game 隔住條路約 20 米（`WALL_A` 106°／`WALL_R` 33.8，約 (-9.3, 56.5)；東邊再遠會撞 1 月返嚟嘅 Catch & Tame 圍欄 z = 45），背脊貼牆、面向 Hub 中心；斜擺所以石台切做 0.6 米窄條（`rects`）。
- 🧬 新 Trail 變 DNA 螺旋（`src/fancyTrails.js`，`luck.js` 每條有 `dna: { a, b, rung, fx, radius, twist, spin }`）：兩條轉緊嘅發光珠 + 梯級；Moonbloom 飄花瓣、Godfall 金光環、Titan Peaks 石碎。底下原本條光帶淡咗（×0.28）。
- 📸 新 Krampus 相放咗喺 `docs/pics/`（Issue 留言用 raw 連結）。

## Issue #38 留言（2026-12-09 10:13）：Titan Peaks 泰坦吼 + 多 20 條片 + 拎走跑步機皮膚
- 🦁 練緊 Lv20 Titan Peaks 跑步機／學生桌：每 `TITAN_ROAR_EVERY` 45 秒泰坦吼（抬頭、震、眼爆光、拳捏、震波）→ 隨機 boost `TITAN_ROAR_SECONDS` 60 秒（`updateTitanRoar` 喺 `src/titanPeaks.js`；落機計時停唔歸零；測試 `__titan.now()`）。Lv21 Starfall Heights 冇 boost。
- 📺 跑步機片：Lv20 多 10 條（`TITAN_VIDEOS` 高山動物）、Lv21 再多 10 條（`STARFALL_VIDEOS` 夜空／夜行動物）；`videosFor(level)` 喺 `src/videos.js`，`createVideoScreen(w, h, list)`。
- 🏃 Frozen Treadmill skin（Seasonal Shop）拎走：唔再賣、買咗都唔再生效（`setFrozenTraining` 永遠 off、My Stats 開關收埋）。冇退 🌸。
- 😈 Issue #38 留言（10:34）「make the krampus dont have legs like the krampus from the first photo」：Krampus 冇咗腳，長袍下面變一條向後拖嘅紅白拐杖糖「鬼尾」（7 節，會擺），成隻飄高 0.75 米上下浮（`krampusModel.js` `r.tailSegs`；Bunker `FAM.krampus` 加 `float: true`）。相：`docs/pics/krampus-38-no-legs.png`。

## Issue #38：😈 Krampus' Dimension Part 2 準備（潛水寵物 + Rud 模型，2026-12-09）
- 成個 Dimension 由另一個 session（animal-rescue-game-1e）做（`src/dimension/`）；呢度先整獨立嘅模型同數值，玩法之後接。
- 🌊 12 隻潛水寵物（`src/dimension/dive/divePets.js` 模型 `DIVE_MODELS`、`src/data/divePets.js` 數值 `DIVE_PETS`／`DIVE_PET_MONEY`，`biome: 10`、`dive: true`）：🐟 Fisch、🦐 Candy Cane Shrimp（Common $2–4M）；🪼 Jingle Jellyfish、🦀 Gingerbread Crab、🦭 Elf Seal Pup（Rare $5–9M）；🐡 Ornament Pufferfish、❄️ Snowflake Seahorse（Epic $12–20M）；🐢 Present Turtle、🐙 Wreath Octopus（Legendary $30–50M）；🐋 Frosty Narwhal Calf、🌠 Aurora Manta（Mythic $90–140M）；🐉 Abyssal Icejaw（Eternal $1.2–1.6B，參考小朋友張圖嘅原創方塊冰晶龍鰻）。Index「🌊 Dive」組、控制面板 Pets「🌊 Dive」組。未有地方攞到（等潛水玩法）。
- 🤿 Rud（`src/dimension/dive/rud.js` `buildRud()`）：橙紅潛水衣、額頭潛水鏡、呼吸管、蛙鞋、氣樽、聖誕帽、白鬍鬚、網。

## Issue #38：😈 Krampus' Dimension 第 1 階段（2026-12-09）
- 🔓 Hub 傳送門開：`state.krampusDimEarly`（控制面板 🎉 Events →「😈 Krampus' Dimension」）或者到咗 `KRAMPUS_DIM_OPEN_DATE`（`src/data/krampusDim.js`，**而家 2099-01-01 = 鎖住，等小朋友揀日子**）。開咗：鐵鏈 + 大鎖收埋、漩渦亮啲，行入去 = 入場動畫（飛入漩渦、轉、紫紅閃光、呼呼聲）。
- 🏃 第一次：❄️ **Frozen Lab** 逃走（`src/dimension/lab.js`，約 300 米，4 段：Cryo Hall、Laser Lab、Generator Core、Escape Hall）：冰錘擺、Blast Door 開埋、激光閃、低激光要跳、冰柱跌（地上紅圈）、地上刀扇要跳、坑要跳、傳送帶推你返轉頭、凍氣噴口。4 支 🚩 檢查點；撞到／俾冰怪捉到 = 🥶 FROZEN!，返上一個檢查點（冇 Game Over）。冰怪（Bunker 嘅 Snow Wolf、Frostbite、Ice Skeleton、Yeti Brute）喺後面追（`src/dimension/chasers.js`，數值 `LAB_CHASE`：平時 5.8 米／秒，跑步 8 走得甩）。
- 🚪 出口大閘升起 → 雪地 → 🏮 村口結界（冰怪停低、吼、縮細消失）→ 「Phew! They can't follow you into the village...」→ 🏘️ **Snowy Village**（`src/dimension/village.js`）：雪屋、街燈、結冰噴水池廣場、聖誕樹、結冰海 + 木碼頭。
- Coming soon（之後嘅階段由呢度開始）：🌊 Rud（碼頭，潛水）、💥 Gunner（佢屋側邊，Bunker Hunt）、🚂 Holly Train 月台、🌲 The Wilderness 閘；撳 E 傾偈。🔨 Forger 留咗位（`FORGE_PLOT`）。
- 做完 Lab 之後再入 = 直接去村；喺 Lab 出口外面撳 E 可以再跑（記最快時間 `bestTime`）。⬅ Back to Hub 傳送門 → 出場動畫 → 企返 Hub 傳送門前面。
- 存檔 `state.krampusDim = { labDone, runs, bestTime, phewSeen, visits }`。API：`src/dimension/API.md`。測試：`game.dim.enter()`／`village()`／`lab()`／`tp(z)`／`win()`／`god = true`／`leave()`／`reset()`。
- 要問小朋友：幾時開（日期）？Lab 難唔難（冰怪速度、障礙物數量）？

## Issue #38 第 2 階段：🤿 Krampus' Dimension 潛水（2026-12-09）
- 小朋友：「first part of there you can go swimming in the cold ocean use candy canes to buy better swim suit for more air and a net upgrader so you dive down find custom christmas pets and try and find the secret christmas key to do the fusion shh! … at the surface you'll meet rud who will help you through the dive and tell you the secret key … your first pet which is a fisch … the best pet in the dive is the abyssal icejaw」
- 🤿 **Rud**（碼頭頭，`src/dimension/dive/rud.js`，會呼吸、揮手、望住你）：撳 E → 第一次講解（WASD 游、SPACE 上、SHIFT 落、空氣、氣泡泉、拋網、第一隻 Fisch）→ 🛒 **Rud's Dive Shop**（`dive/diveShop.js`）。潛咗 2 次（`DIVE_HINT_AFTER`）之後佢細細聲講秘密：Santa 架雪橇沉咗喺 The Abyss，搵紅光 🤫。
- 🛒 用 🍭 Candy Canes 順序買（`src/data/dive.js`，**數值係我揀，小朋友可以改**）：
  - 🤿 Swim Suits（air 秒 / 游水速度）：Wetsuit 免費 45s/5.0 → Thermal Suit 150 🍭 70s/5.6 → Ice Diver Suit 500 🍭 100s/6.3 → Abyss Suit 1,200 🍭 140s/7.0 → Aurora Suit 3,000 🍭 200s/8.0
  - 🥅 Nets（捉得幾遠 / 綠色位 + / 針慢 / 🍀 運氣）：Rope Net 免費 4m → Candy Net 200 🍭 5m +3% -10% ×1.15 → Tinsel Net 600 🍭 6m +5% -18% ×1.35 → Frost Net 1,500 🍭 7m +7% -25% ×1.6 → Aurora Net 4,000 🍭 8.5m +10% -32% ×2.0（失手次數 2→4）
  - 參考：一次潛水大約攞到 150–350 🍭（14 份沉咗嘅禮物 15–40 🍭、46 條浮拐杖糖各 3 🍭）。
- 🌊 **水底**（`dive/ocean.js`，喺 Dimension scene 入面 x +1000）：冰面 + 光柱、海底光紋、海草（掛住聖誕波，會搖）、拐杖糖珊瑚、冰晶珊瑚、沉船、沉咗嘅聖誕樹、發光水母、泡泡、海雪；越深越黑（霧 + 水底天 + 頭燈）。4 區：🫧 Icy Shallows（0–22 米）、🍬 Candy Reef（22–45）、❄️ Frozen Trench（45–80）、🌑 The Abyss（80+，最深 ~110 米）。
- 🫧 Air：跟 suit；越深用得越快（`DIVE_AIR_DEPTH_DRAIN`，100 米 = 1.6 倍）；4 個氣泡泉 + 洞口補 air；冇晒 → 「OUT OF AIR! Rud pulled you up!」返碼頭（冇懲罰，捉咗嘅寵物照留）。
- 🐟 野生寵物按深度出（`DIVE_SPAWNS`）；網嘅 🍀 運氣 × Icey Heart 令 Epic 以上多啲。**第一隻一定係 Fisch**（`firstFisch` 之前淨係出 Fisch）。🐉 Abyssal Icejaw 淨係 The Abyss、權重 0.6（好少）。
- 🥅 捉：瞄準 + E／左撳 → 針左右走，喺綠色位撳 E／Space／撳個條（`DIVE_CATCH`：Common 1 下 … Eternal 4 下、綠位越細、針越快）；失手太多次 = 走甩。捉到 → 入背包（要先入 Happy Machine），新物種有 Index 獎金；Legendary 以上大字 + 金光。
- 🗝️ **Secret Christmas Key**：The Abyss 盡頭一圈冰柱入面（得一條紅光裂縫游得入去），沉咗嘅雪橇 + 開咗嘅寶箱，鑰匙喺上面轉；撳 E → 大字 + 金光 + 1,000 🍭（`DIVE_KEY_CANES`），`state.krampusDim.secretKey = true`。
- ❓ **要問小朋友**：個鑰匙開邊個 Fusion？（「to do the fusion」）而家淨係記低（`DIVE_KEY_FUSION` TODO 喺 `src/data/dive.js`），**冇自己作 Fusion 結果**。
- 💗 「Icey Heart」（第 3 階段 Gunner 嘅店，未做）：hook = `state.krampusDim.diveBoost`（寵物運氣 + 🍭 倍數，最多 5）。
- 存檔 `state.krampusDim` 加：`suit, net, dives, caught, firstFisch, secretKey, rudMet, hintSeen, keyTalked, bestDepth, diveBoost, diveCaught`。API：`src/dimension/API.md`「第 2 階段」。
- 控制面板 😈 Krampus' Dimension：🌊 Start a dive、🍭 +1,000 Candy Canes、🗝️ Give the key、🔄 Reset dive progress。測試：`game.dim.dive()`／`surface()`／`rud()`／`shop()`／`dv.tp(100)`／`dv.cave()`／`dv.spawn(name)`／`dv.catchNow()`／`dv.air(5)`。

### Issue #38 第 2 階段 v3：🤿 潛水變返 3D + 大海 + Parkour + 更多 Gear（2026-12-10）
- 小朋友（#38 留言）：「make it 3d the swimming and make it biggr with parkcore to dodge and better geres」。之前：v1 3D 第一身（b463a32）→ v2 2D 側面（616206c）→ **v3 3D 第三身**（鏡頭喺潛水員後面，睇到自己套 Gear；滑鼠望、WASD 向住望嘅方向游、Space 上、Shift 落、Q Dash）。
- 🌊 海大咗好多（~830 米長、最深 ~132 米，舊 3D 版 ~260 米）：6 個地帶 🫧 Icy Shallows → 🍬 Candy Reef → 🌿 Kelp Forest Maze → ⚓ Shipwreck Graveyard → ❄️ Frozen Trench → 🌑 The Abyss；每個地帶天花跟住落（冰底 → 海草冠 → 石頂）。去過嘅地帶記低（`zones`），下次 Shop 可以揀 🪢 Rud 條繩直接落去。
- 💥 障礙物（撞到 = 彈開 + 冇 6 秒 air，Tank armor 減少；唔會即刻輸；Dash 衝緊唔會中）：🌟 金環（+5 🍭 +4 秒 air）、🧊 浮冰、🌊 水流、⛲ 氣泡噴泉、⚡ 電水母、🎄 聖誕波炸彈（啵！）、🚧 有窿糖果閘、🌿 海草迷宮（燈籠帶路，死路有 🎁）、⚓ 搖錨、⚙️ 冰刀輪（閘 + 裂縫前面）、🧊 跌冰柱、🧊 會崩嘅冰隧道（入咗由入口崩到出口，要快！）、🪨 攞鑰匙之後地震逃走（25 秒，出到裂縫 +250 🍭）。
- 🛒 Gear（**數值我揀，小朋友可以改** `src/data/dive.js`），每級潛水員樣都唔同，Shop 右邊 3D 轉盤試着：
  - 🤿 Suits（air / 速度）：Wetsuit 0 → Thermal 150 → Ice Diver 500 → Abyss 1,200 → Aurora 3,000 → **Glacier King 7,500**（新，冰晶皇冠）
  - 🫧 Tanks（新：+air / armor）：Small 0 → Twin 250 → Candy Cane 800 → Frost 2,000 → Aurora Jet 5,000
  - 🦶 Fins（新：速度 / Dash 力 / 冷卻）：Flippers 0 → Long 200 → Candy 700 → Shark 1,800 → Jet 4,500
  - 🥅 Nets：Rope 0 → Candy 200 → Tinsel 600 → Frost 1,500 → Aurora 4,000 → **Starfall 9,000**（新）
  - 🔦 Lights（新：照得遠 + 深海睇得遠）：Head Lamp 0 → Candle Lantern 180 → Glow Stick 600 → Aurora 1,600 → Star Beacon 4,000
- 舊存檔：`suit`／`net` 照用，新 Gear 由 0 開始。新存檔欄：`tank, fins, light, zones, rings, escaped`。
- 測試：`game.dim.dv.zone('wrecks')`、`dv.obstacle('anchor')`、`dv.advance(2)`、`dv.dash()`、`dv.escape()`、`dv.gear({...})`（見 `src/dimension/API.md`）。
- ❓ 要問小朋友：障礙物難唔難？Gear 價錢啱唔啱？個鑰匙開邊個 Fusion（仍然 TODO）？

## Issue #38 第 3a 階段：💥 Krampus' Dimension Bunker Hunt（2026-12-10）
- 小朋友：「then theres the 2nd part bunker finding youll have to find gunner besides the house when interacting with him a cutscene starts he said he built this world for people to live but krampus and dr toxin came here to destroy and dug some hidden bunkers so you'll get the signal dectector and you'll have to ride the holly train (can ride anytime ) avoid the obstacles to the bunker ground ( you'll be in a forest with hills and slopes the maps gigantic and each 30minutes resets all 20 bunkers) and then pull out your signal the signal will tell you how close you are at ??% and at 100% a shovel will appear and you dig to see the bunker, go inside ( 20 different variations) and then you'll see a lot of loot which you can smack it with your shovel to get cores and chips defeat the boss to earn a keycard and follow the arrow to the secret panel get the big loot and smash the panel and you can get out and it explodes. … each boss you defeat youll get one bounty points」
- 參考片（Roblox「Steal an Egg」Bunker 更新）：淨係跟玩法類型，全部樣係原創。
- 🎬 **Gunner 短片**（第一次撳 E，`bunkerHunt/gunnerScene.js`，⏭ Skip 得）：9 個鏡頭 + 黑邊字幕；Gunner 講「我起呢個世界俾人住」→ 投影機彈出 😈 Krampus（紅色全息，用 Bunker 冰怪 Krampus 模型）同 🧪 **Dr Toxin**（綠色全息，原創：瘦高、實驗袍、防毒面具 + 兩個大圓眼鏡、背住兩罐毒、左手變異大爪）→ 全息地圖紅點 = Bunker → 送 📡 Signal Detector + 🪏 Shovel。之後撳 E = 小貼士 + 「🛒 Shop — coming soon」（Part 3b hook `dim.openGunnerShop`）。
- ❓ **要問小朋友**：Dr Toxin 係咪實驗室嗰隻 Mutated Scientist Poacher？（而家當係另一個人，淨係喺短片出現）
- 🚂 **Holly Train**（隨時坐得，村月台撳 E）：三條路軌，A/D（手機 ◀ ▶）轉線、SPACE 跳、S/C 踎（手機 ⬆ ⬇）。障礙物：低樹枝（踎）、倒咗嘅大樹（跳）、雪人／冰磚／石／禮物堆／冰怪（轉線）、雪堆（轉線或跳）。撞到 = 震 + 慢 1.6 秒（唔會輸）。去程 900 米、返程 420 米（24 米／秒）；冇撞過 = 🏆 Perfect +10 ⚡（`TRAIN_RIDE`）。
- 🌲 **Bunker Grounds**：640 × 640 米雪林（山、斜坡、兩條結冰小溪、5 個廢墟（Krampus／Dr T 嘅警告牌、毒桶）、4 間冇人住嘅舊木屋、南邊月台 + 停住嘅火車、四邊高山）。2,200 棵樹（手機一半）。
- 📡 **Detector**：F（手機 📡 掣）拎出／收埋；最近未搵到嘅 Bunker：170 米外 = 0%，3.2 米內 = 100%（`DETECTOR_RANGE`／`DETECTOR_DIG_DIST`）；越近嘟得越快、色由藍變紅、「🔥 warmer / ❄️ colder」；100% = 發光金鏟 + 光柱 → E／左撳掘 5 下（`DIG_HITS`）→ hatch。
- ⏲️ 每 30 分鐘（真鐘，`HUNT_RESET_MINUTES`）20 個 Bunker 全部返嚟、換晒位置；炸咗嘅 = 火山口（等下一輪）。頂部「🔄 Bunkers reset in mm:ss • 💥 x/20 left」。
- 💥 **20 款 Bunker**（`BUNKER_TYPES`）= 10 個主題 × 2（細／大）：🎒 Krampus' Storage、🧪 Dr Toxin's Lab、🛡️ Frozen Armoury、🍬 Candy Factory、🧊 Ice Cave、⚡ Generator Room、🧸 Broken Toy Workshop、⛏️ Coal Mine、🔮 Snow Globe Vault、💾 Server Farm。每款自己佈局（seed）、房數 4–7、Boss、裝飾。
- 📦 戰利品（`LOOT`，數值係我揀）：Crate 2 下 2–4 ⚡ 0–1 💾、Barrel 2 下 1–3 ⚡ 1–2 💾、Frozen Present 1 下 1–3 ⚡ 0–2 💾、Computer 3 下 0–1 ⚡ 3–5 💾、Mini Safe 4 下 4–7 ⚡ 2–4 💾；木箱 12% 有 ☕ Hot Cocoa +30 ❤️。
- 👑 **Boss**（520 血 × `hpMul` 0.8–1.5，用 Snowy Bunker 冰怪模型放大到 ~4.3 米）：🪓 揮（舉高先劈）、💥 震地（紅圈，跳得過）、🧊 掟冰球（地上紅圈）、😡 一半血大叫 + 快啲 + 叫 2 隻小冰怪。每個 Bunker 仲有 2–4 隻小冰怪（60 血）。打中：閃白、彈後、火花、數字（15% CRIT ×2）；冰怪死 = 碎開（冇血）。
- 🎯 每打贏一隻 Boss = +1 Bounty Point（`BOUNTY_PER_BOSS`）+ 10–18 ⚡ + 💳 Keycard → 🧭 金色箭咀帶路：讀卡機 → 寶庫門開 → 💰 大獎 30–50 ⚡ + 20–35 💾 → 💻 秘密面板打 6 下 → ⚠️ 自爆 45 秒 → 🪜 爬梯走 → 外面 💥 大爆炸（火球、衝擊波、個蓋飛上天、煙）→ 火山口。時間到都只係「BOOM! You got blasted out!」（照樣當炸咗，冇懲罰）。
- ❤️ 你 100 血，4 秒冇俾人打就回血；暈低 = 彈返出去（拎咗嘅嘢照留，Bunker 仲喺度，可以再入去）。
- 存檔 `state.krampusDim` 加：`gunnerMet, detector, shovel, cores, chips, bounty, huntEpoch, huntSalt, raided, dug, bunkersRaided, bossesBeaten, rides, perfectRides`。API：`src/dimension/API.md`「第 3a 階段」。
- 控制面板 😈 Krampus' Dimension：📡 Give detector + shovel、⚡💾 +500、🎯 +10 Bounty、🌲 Go to the Bunker Grounds、📍 Teleport to the nearest bunker、🔄 Reset the bunkers now。測試：`game.dim.gunner()`、`game.dim.huntGo()`、`game.dim.train()`、`game.dim.h.*`。
- 🛒 Gunner's Shop 面板（`bunkerHunt/gunnerShopUI.js`，同 Gunner 傾完偈開；貨品同價錢係 Part 3b `src/data/gunnerShop.js`）：🎯／⚡／💾 三個分頁、🎯 100 分送 Experiment 進度條、買皮膚即刻着。Bunker 嘅 ⚡／💾 乘 Multi Core／Multi Chips；Boss 用 `addBountyPoints`。
- 修咗：隨機 🌑 Eclipse 活動開場片喺 Krampus' Dimension／Snowy Bunker 入面會搶鏡頭（`startEclipseIntro` 而家 `dim.busy`／`bunker.active` 就淨係變天）。

## Issue #38 第 4 階段：🌲 Krampus' Dimension THE WILDERNESS（2026-12-10）
- 小朋友：「nex for the third part .... THE WILDERNESS go to thew wilderness and when you go to there a animation appears you go to the woods and you reach to a new zone it looks like the tundra biome but a lot bigger and monsters are there you'll see Mr survivo … each kill gives you either core, chips, candy canes, snowy petals or the new rare one which is the fire summoner ore in the middle put five of these on the statues to summon BOSSES there are 5 teh most common is krampus, Dr toxin ( the evil mutated scientist ) in a yeti machine, evil snowman ( make the evil snowman cooler please), titan peaks and auroa king fight them to get insane stuff and youll get the fire ore in your gears and it does something in the tundra biome in the biome section (ill tell you later)」+「Make This event very cool without bugs」
- 🌲 **入口**：村尾 Wilderness 閘開咗（兩扇木門行近自己打開）→ 行入去 → 黑幕 → 🎬 鏡頭自己行入黑森林（濃霧散開、風聲、狼嚎）→ 大字「🌲 THE WILDERNESS」。第一次 7.5 秒、之後 4.2 秒，E／左撳跳過。
- 🗺️ **地圖**（`wilderness/wildMap.js`）：600 × 600 米（Tundra 生態區大好多），樣跟 ❄️ Winter Tundra：厚雪、深灰藍石崖（雪頂 + 藍冰面 + 冰柱）、發光冰水晶、8 個結冰湖、1,700 棵雪松、冷藍北極光天空 + 落雪。中間 🗿 召喚圈：石地、發光符文圈 + 五角星、5 個 Boss 石像（Boss 模型變石頭）、祭壇火盆、火炬石。南邊 🏕️ 營地（營火、帳篷）+ ⬅ 返村木拱門。
- 🧔 **Mr Survivo**（原創：皮草大褸、灰鬍、帽上護目鏡、紅頸巾、雪鞋、大背囊 + 睡袋 + 冰斧、油燈）：第一次講解 + 送 🏏 **Candy Cane Bat**（冇鏟就再送一把 🪏）。
- ⚔️ **武器**（1 / 2 / 3，左撳／F 揮；手機 ⚔️ SWING + 🔄 GEAR）：🪏 Shovel 26 傷害、🏏 Bat 34（打飛啲）、🔨 Plasma Hammer 58 + 前面 5.5 米震地圈（要喺 Gunner's Shop 買）。15–20% CRIT ×2，打中「停一停」。數值 `WILD_WEAPONS`（我揀）。
- 👾 **冰怪**（Snowy City 嗰批，13 種，`WILD_MONSTERS`）：越近中間越勁。每招有預警：地上紅扇形／紅圈慢慢填滿 + 隻怪閃紅光；撲（跳起）、震地、掟雪球；打中閃白 + 彈後 + 向後仰；打散 = 碎冰飛開彈地。同時最多 14 隻（手機 9）。
- 🎁 **跌嘢**（每隻一樣，`WILD_DROPS`）：⚡ 30、💾 26、🍭 24、🌸 12（今季滿咗 → 🍭 ×12）、🔥 Fire Summoner Ore 8（中間 ×1.6）。
- 🗿 **召喚**（我揀咗兩樣都有）：祭壇放 **5** 粒 = 輪盤隨機（😈 Krampus 36、⛄ Snowman 24、🧪 Dr Toxin 18、⛰️ Titan 13、👑 Aurora 9 → Krampus 最常見）；或者企喺雕像前面 = 指定嗰隻（5 / 6 / 8 / 9 / 11 粒）。⚡ 閃電、地裂、大字、Boss 由地底升起、🌌 極光牆圍住。
- 👑 **5 隻 Boss**（3–4 招 + 一半血 😡 第 2 階段加招）：
  - 😈 Krampus（飄住、放大）：樺樹枝揮、衝、詛咒波連發、叫雪人；第 2 階段 + 煤炭雨。2,600 血。
  - ⛄ The Evil Snowman（**更型版**：冰晶雪球身、冰刺皇冠、紅煤炭嬲眼 + 發光鋸齒口、冰柱鼻、冰拳、冰膊甲、飄住冰碎、會飄嘅頸巾；`snowBoss.js` 冇改）：雪球連發、滾雪球衝、轉圈震波環（跳！）、揮；第 2 階段 + 冰柱雨 + 震地。3,000 血。
  - 🧪 Dr Toxin 揸 Yeti 機甲（白毛裝甲雪人機甲，心口玻璃艙坐住 Dr Toxin、背後毒罐、導彈箱）：震地、綠光掃射（跳過條光！）、毒球、揮、叫孢子蟲；第 2 階段 + 導彈雨 + 衝。3,600 血。
  - ⛰️ Titan Peaks（花崗岩巨人、金皇冠、琥珀眼、膊頭係雪山）：大拳、跳起震地、擲大石、震波環；第 2 階段 + 落石雨 + 叫冰石人。4,200 血。
  - 👑 The Aurora King（飄住冰王、極光水晶皇冠、極光披風、權杖）：揮、極光碎片、極光光束、光柱雨、瞬移；第 2 階段 + 震波環 + 叫極光狼。4,800 血。
- 🏆 **大獎**（`WILD_BOSSES.rewards`）：一大袋 ⚡💾🍭🌸 + 🔥 **Fire Ore**（Gear，`gears.js fireOre`）+ 35% 👑 Royal Chest + 15% 🧪 #102 蛋 + 4–10% 💥 Eternal Bounty Experiment。大獎卡 + 煙花。
- ❤️ 100 血，4 秒冇俾人打就回血（營地 ×3）；暈低 = 返營地（嘢照留）；打緊 Boss 暈低 = Boss 返入雕像、礦石退返。
- ❓ **要問小朋友**：🔥 Fire Ore 喺 ❄️ Tundra 生態區做咩？（TODO：`src/data/gears.js` `fireOre`，而家冇用）
- 存檔 `state.krampusDim` 加：`survivoMet, bat, fireOre, wildVisits, wildKills, oreFound, bossesSummoned, bossWins, wildWeapon`。API：`src/dimension/API.md`「第 4 階段」。
- 控制面板 😈 Krampus' Dimension：🌲 Go to The Wilderness、🔥 +20 ore、🏏 Bat + Shovel、🔨 Plasma Hammer、5 個召喚掣。測試：`game.dim.wildGo()`、`game.dim.wildNow()`、`game.dim.w.*`。
- 修咗：Hub 嘅公告短片（例如 🎅 Santa Parade）喺 Krampus' Dimension／Snowy Bunker 入面會播（`main.js` cutscenes `busy` 加 `dim.busy || bunker.active`）。
- headless 測試：`game.dim.w.adv(秒)` 直接推遊戲時間（唔使等畫面）。

## Issue #38：Gunner 屋秘密 Fusion（2026-12-10）

小朋友：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」（之前：Secret Christmas Key「to do the fusion shh!」）

- 🏚️ Gunner 屋後牆（x+ 面）貼地一道斜斜嘅結霜鐵地窖門（`SECRET_DOOR` 喺 `src/dimension/shape.js`），中間金色匙孔會發光。冇 🗝️ = 鎖住 + 提示「Rud the diver knows a secret」；有 = E → 轉頭望門 → 兩扇門打開 + 霜爆 → 黑幕 → 秘密房。
- 🧬 秘密房（`FUSE_VAULT` x 400 z -1400，好遠，`S.where = 'vault'`；美術 `src/dimension/fuseVault.js`）：圓形冰 + 鐵地庫、地上發光符文圈、冰晶柱、花環 + 彩燈、天花極光、💥 Gunner 嘅木箱同危險桶、3 個石座（上面寵物全息投影：有 = 青光 ✅、未有 = 暗紅 ❌）、中間祭壇（浮住冰晶星 + 金環 + 光柱）。樓梯底撳 E 返村。借 `fountainLight`／`portalLight`（唔加新燈），出返嚟還原。
- 玩法（`src/dimension/secretFusion.js`，同 Tundra Fusion Altar 一樣）：祭壇 E → 面板揀 1 隻 🐉 Abyssal Icejaw + 1 隻 Eternal ❄️ Glaciernorath + 1 隻 🦣 Grand Yule Mammoth（自動揀最好）→ 問兩次 → 3 隻用咗 → 動畫（全息變真身 → 升起 → 螺旋入中間 → 閃光 → 新寵物出場吼；E／click 跳過）→ 入背包（`save()` → `markNewPets` = 要先入 Happy Machine）。保留最勁變異、最大 size、Ridable。Safety Zoo 上面用咗嘅寵物會拎走模型（main.js 傳 `hub` 入 dim）。
- 🐲 ULTIMATE 寵物：暫時叫 **Yule Leviathan Rex**（名淨係喺 `src/data/fusion.js` 嘅 `ULTIMATE_PET`，小朋友揀咗就改呢度）。Eternal、$15B–$20B/秒（`ULTIMATE_MONEY`，`fixedMoney`／`baseMoneyRange`）。模型 `src/yuleLeviathanRex.js`：Icejaw 龍鰻頭 + 開合大口 + 冰晶角/腮扇/背刺 + 鰻魚尾冰刀鰭；Glaciernorath 冰甲身 + 彎月大角；Mammoth 粗腳金環、象牙（金環 + 彩燈）、紅金鞍 + 金波波、背上冰晶聖誕樹、金鈴；金皇冠、頸圈金鈴、兩條極光絲帶、金粒、雪。喺 `FUSION_ALTAR_PETS`（Index／控制面板「🧬 Fusion」組自動有）。
- Rud 搵到鎖匙之後嘅對白而家指去 Gunner 屋地窖門；`DIVE_KEY_FUSION = ULTIMATE_PET`。
- 存檔：`state.krampusDim.vaultVisits`、`ultimateFusions`。
- 控制面板 😈 Krampus' Dimension：🧬 Go to the secret fusion room、🐉❄️🦣 Give the 3 fusion pets。測試：`game.dim.vault()`、`game.dim.door()`、`game.dim.give3(['fire', null, 'eclipse'])`、`game.dim.altar()`、`game.dim.fusePanel()`、`game.dim.sf.fuse()`、`game.dim.skipFuse()`。
- 要小朋友決定：最後個名。

## Issue #38：Gunner 屋秘密 Fusion（2026-12-10）
- 小朋友：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」；之前講過 🗝️ Secret Christmas Key（潛水搵到，`state.krampusDim.secretKey`）係「to do the fusion shh!」。
- 🚪 **入口**：😈 Krampus' Dimension 村 → 💥 Gunner 屋後牆（x+ 面）貼地一道斜斜嘅結霜鐵地窖門（兩扇 + 中間發光金匙孔 + 「⚠️ KEEP OUT - Gunner」牌）。
  - 冇鎖匙：撳 E = 「🔒 Locked! … It needs a very SECRET key 🗝️（Psst… Rud the diver knows a secret!）」
  - 有鎖匙：匙孔閃得快啲；撳 E → 轉頭望住道門 → 兩扇門向兩邊打開 + 霜 + 金粒爆 → 黑幕 → 秘密房（`S.where = 'vault'`）。
- 🧬 **秘密房**（`src/dimension/fuseVault.js`；`FUSE_VAULT` x 400 z −1400，好遠村睇唔到）：圓形冰磚 + 鐵肋地庫、地上發光符文圈（canvas 畫）、冰晶柱、牆頂金花環 + 彩燈、花環、Gunner 嘅木箱／危險桶、天花 🌌 極光（shader）、北牆大牌「💥 GUNNER'S SECRET VAULT」、南面樓梯（樓梯底撳 E 返村，企返地窖門前面）。3 個石座（北／東南／西南）每個上面一隻全息投影（🐉 Icejaw、❄️ Glaciernorath、🦣 Mammoth；有 = 青色光、未有 = 暗紅 + ❌ 牌 + 能量管唔著），中間祭壇（浮住嘅冰晶星 + 兩個金環 + 光柱）。燈：唔加新燈，借 `fountainLight`（極光青）+ `portalLight`（祭壇金），出返去還原。
- ⚗️ **玩法**（`src/dimension/secretFusion.js`，跟 Tundra Fusion Altar 一樣）：祭壇撳 E → 面板（3 欄，自動揀最好嗰隻）→ 🧬 FUSE! → 問兩次（第二次個掣 1.5 秒後先撳得）→ 3 隻用咗 → 🎬 動畫（3 隻由全息變真身企上石座 → 升起 → 螺旋飛入中間 → 閃光 → 新寵物出場吼一聲，E／撳一下跳過）→ 新寵物入 🎒（`save()` → `markNewPets()` = 要先入 ⚙️ Happy Machine）。
  - 公平規則（同 Xenoarch Rex 一樣，我哋揀）：保留 3 隻入面錢倍數最大嘅變異、最大嘅大細、有一隻 Ridable 就 Ridable；用咗嘅寵物喺 Safety Zoo 就拎走地塊模型（main.js 傳 `hub` 入 Dimension）。
  - Glaciernorath 要 Eternal（佢本身一定係 Eternal，同 Xenoarch 一樣淨係睇名，多咗一個 rarity check）。
- 🐲 **ULTIMATE 寵物**：名暫時叫 **Yule Leviathan Rex**（`ULTIMATE_PET` 喺 `src/data/fusion.js`，**小朋友揀咗最後個名就改呢一個常數**）。Eternal、$15B–$20B/秒（`ULTIMATE_MONEY`，經 `fixedMoney`／`baseMoneyRange`，Xenoarch Rex 嘅 3–4 倍）、25–40 噸。模型 `src/yuleLeviathanRex.js`：Glaciernorath 嘅冰甲大身 + 彎月大角、Icejaw 嘅深藍龍鰻頭（會開合嘅口、兩排冰牙、腮扇、冰晶角）+ 一節節鰻魚尾 + 冰刀尾鰭、Mammoth 嘅四隻粗腳 + 金腳環 + 彎彎象牙（金環 + 彩燈）+ 紅金鞍 + 金波波 + 背上冰晶聖誕樹 + 金星 + 尾尾金鈴 + 紅頸圈金鈴、金皇冠；兩條極光絲帶圍住轉、金光粒、雪、地上金光環；行路、鰻尾擺、每 12 秒抬頭吼。
  - 已登記：`FUSION_ALTAR_PETS`（findAnimal、Index「🧬 Fusion」組 + how 字、控制面板「🧬 Fusion」組都自動有）、`animalModels.js`（`ULTIMATE_MODELS`）。
- 🤿 Rud 對白：搵到鎖匙之後話你知 Gunner 屋後面有道地窖門 + 要邊 3 隻；之後間中提你。`DIVE_KEY_FUSION`（`data/dive.js`）= `ULTIMATE_PET`（TODO 完咗）。
- 存檔 `state.krampusDim` 加：`vaultVisits, ultimateFusions`。
- 控制面板 😈 Krampus' Dimension：🧬 Go to the secret fusion room（順手俾鎖匙）、🐉❄️🦣 Give the 3 fusion pets。測試：`game.dim.vault()`、`game.dim.door()`、`game.dim.give3(['fire', null, 'eclipse'])`、`game.dim.altar()`、`game.dim.fusePanel()`、`game.dim.sf.fuse()`（唔問直接溶）、`game.dim.skipFuse()`。
- ❓ **要問小朋友**：ULTIMATE 寵物最後叫咩名？

## Issue #38 Ice Forge：Rune 階段（2026-12-10）
- 小朋友：「ALSO NOW FOR THE ICE FORGE SACRUFICE PETS TO MAKE BATS AND GEARS … ICE FORGER ALSO BRINGS THE RUNE GIANT FORGER WHICH EACH HOUR THE RUNE SKY APPEARS GIVING THE RUNE MUTATION 2X (LIKE A MAGICAL RUNES AND MAKE MUTATIONS BETTER AND DONT MAKE THEM SO BIG LIKE THE ICE BLOCK OR ECLIPS) AND IT DROPS RUNES LIKE WOOD COPPER IRON CLAY AND ICEY SO YOU USE THESE TO FORGE WITH THE RUN GIANT TO GET NEW PLOTS, RANGER AND BOSS SKINS, NEW GEARS AND MUTATIONS LIMITED CHESTS, MINI RUNE GOLEMS … 50 DIFF VARIATIONS …」
- 2026-12-10 先做 Rune 嗰半（WIP，冇 commit）；2026-12-11 另一個 session 執手尾 + 做埋 🔨 Sacrifice Anvil、Golem 改做揀物料 + 樣、一次一隻。
- ❄️ **入 Ice Forge**：開咗門（`ICE_FORGE_OPEN_DATE` 或 `state.iceForgeEarly`）撳 E → `gymRuins.forge.onEnter`（`src/runeForge.js` 設定）→ 傳送去 `src/runeForgeShape.js` 個大廳（x 2400, z -700，同 Yeti Cave 一樣做法，`world.js` whereIs = '🔮 Ice Forge'、isWalkable）。南牆門口撳 E 出返 Ice Forge 門外。
- 🏛️ **大廳**（`src/runeForgeHall.js`）：右邊 🔨 Sacrifice Anvil（兩層圓石台 + 冰鐵砧 + 4 枝冰晶柱 + 浮住轉嘅符文圈，送寵物嗰下光柱 + 綠葉光點），冰藍石牆 + 石柱 + 符文旗、木樑、兩個藍色冰火大爐、細鐵砧、符文桶、冰封武器架、地上發光符文圈、巨人後面一個發光冰火爐拱門。全部 bake（每隻物料一個 mesh，唔鋪雪），2 盞 PointLight。
- 🗿 **Rune Giant Forger**：好大隻、好友善嘅石巨人（發光符文、圓眼、笑口、青苔），喺大鐵砧後面一路打鐵（~2.6 秒一鎚 + 火花 + 鐺聲）；打嘢嗰陣快啲大力打一鎚（大火花）先俾嘢。大鐵砧前面撳 E = 🔨 面板（Forge／🗿 Golems／🔨 Sacrifice Anvil 三個分頁）。
- 🌌 **Rune Sky**（`src/runeSky.js`，數值 `src/data/runeForge.js`）：每個鐘 **:50** 開 **5 分鐘**（真實時鐘；:00/:30 Parade、:25–:50 Jolly Train、:30 Reaper → :50 冇撞），Ice Forge 開咗先有。天空變深藍紫 + 3 條北極光光帶 + Hub 頂大符文圈 + 70 粒浮住會閃嘅符文（一個 instanced billboard）+ 落符文火花。符文每 ~1.6 秒由天跌落 Hub（光尾 → 落地光柱），行過去執：🪵 Wood 40、🟠 Copper 25、⚙️ Iron 18、🧱 Clay 12、🧊 Icy 5（weight）。存 `state.runes`。HUD：數值盒 🔮 Runes 膠囊 + Rune Sky／大廳入面頂部一條符文 bar。
- 🔮 **RUNE 變異 x2**（`RUNE_MONEY`，`MUTATIONS` 最尾；疊變異係加埋，跟 main 嘅 `MUTATIONS_ADD_UP`）：Rune Sky 開始嗰陣喺度嘅野生動物 + 之後出嘅有 `RUNE_WILD_CHANCE` 20%（`animals.js` 讀 `aaWeather.rune`）；Safety Zoo 寵物每分鐘每隻 `RUNE_ZOO_CHANCE` 4%。樣 = `fireAura.js BUILD.rune`（commit 04132a3：腰圍細符文圈 + 皮膚符文線，細細粒），Rune Shard 圖示用 gearArt.js 嗰個。
- 🔨 **打鐵清單**（`FORGE_RECIPES`，小朋友改得價錢）：
  - 🎨 地塊皮膚：🪨 Runestone Ring（20 🪵 + 10 ⚙️）、⚒️ Ice Forge（25 ⚙️ + 15 🟠 + 3 🧊）、🌳 Rune Grove（30 🪵 + 15 🧱）（`src/runeCosmetics.js`，`plotSkins.js` 加入，標籤「🔮 Rune Giant」）
  - 🧑 護林員：🧑‍🏭 Rune Smith（20 🟠 + 15 ⚙️ + 10 🪵）、🛡️ Rune Knight（25 ⚙️ + 15 🧱 + 6 🧊）（打完即刻著）
  - 🦹 🗿 Rune Boss Skin（20 🧱 + 15 ⚙️ + 5 🧊）：Boss 頭頂符文皇冠 + 圍住轉嘅符文石 + 地上符文圈（`cowboyBossSkin.js` 輪住換，`state.runeBossSkin`）
  - ⚙️ 🔮 Rune Shard（8 🪵 + 4 🟠 + 2 ⚙️，可以打好多粒）、🧲 Rune Magnet（喺 🎒 就有效：3 倍遠吸符文）、🏮 Rune Lantern（執符文 50% 雙倍）
  - 🧰 **Rune Chest（LIMITED）**：淨係 Rune Sky 嗰陣先打得，每次 Rune Sky 最多 3 個（`RUNE_CHEST_PER_SKY`）；開出一粒變異 Shard（Rune 34、Fire 20、Tundra 15、Eclipse 11、Frozen 8、Present 6、Meteoric 4、Astral Reroll 2）
- 🗿 **Mini Rune Golems**（`src/runeGolems.js`）：50 隻 = 5 物料（🪵🟠⚙️🧱🧊）× 10 個樣（Pebble 👟、Boulder 💰、Totem 🍀、Knight 🏃、Owl 🧠、Crab 🔮、Mushroom 💗、Crystal 🍀、Lantern 🧠、King 💰）。
  - 🔨 Golem 打鐵台（Golems 分頁）：揀 **1. 主符文**（物料：10 粒，🧊 6 粒）+ **2. 樣**（每個樣要自己一套額外符文 `GOLEM_SHAPES[].extra`，例如 King = 4⚙️ 3🟠 2🧊）→ 同一套符文一定打到同一隻（`golemCost(id)`）。有咗嗰隻就唔再打。🌈 Mystery Golem（4🪵3🟠2⚙️2🧱1🧊）平啲但 50 隻隨機（可以重複）。
  - 加成 % = `GOLEM_POWER`（木 4、銅 6、鐵 9、泥 12、冰 18）× 樣嘅 power（最勁 Icy Crab +36% 符文、Icy King +29% 錢）。
  - **一次一隻**跟住你（`GOLEM_EQUIP_MAX = 1`，Equip 第二隻 = 換；舊存檔 3 隻淨返最新嗰隻）；新 Golem 由巨人鐵砧頂跳出嚟行埋嚟。存 `state.golems = { owned, equipped, forged }`。
  - 加成駁去（`aaBoost.js golemMult`）：💰 錢 → `events.js boost.money`；🍀 運氣 → `eventMult.luck`；💗 Happy Machine → `boost.machine`；👟 行路／🏃 跑步機／🧠 IQ → `boosts.js boostMult('speed'／'treadmill'／'table')`；🔮 符文 → 額外一粒機會。
  - 📖 Index 加咗「🗿 Rune Golems」分頁（`indexPanel.js extraIndexTabs`），可以喺度 Equip／Unequip。
- 🔨 **Sacrifice Anvil**（大廳右邊；面板第 3 分頁；數值 `SACRIFICE_RECIPES`／`SLAP` 喺 `src/data/runeForge.js`）：揀寵物 → 問兩次（第二次個掣 1.5 秒後先撳得）→ 寵物「**返大自然** 🌿」（適齡講法，唔係殺）→ 巨人打出：
  - 🏏 **Frost Slap Bat**（3 隻 Rare+）：揸住喺野生動物隔籬撳 E／click = 摑！隻動物彈去 Hub 方向（`SLAP.push` 米）+ 頭頂轉星星暈 `dizzy` 秒；暈緊再撳 E = 借佢，Boss 多俾 `bossHeadStart` 秒（`main.js borrowAnimal` 讀 `runeForge.slapHeadStart(w)`）。
  - 🏏 **Rune Bonk Bat**（5 隻 Epic+）：彈遠啲、暈耐啲；仲可以摑**追緊你嘅 Boss**（`stunBoss`，暈 6 秒，冷卻 `SLAP_BOSS_COOLDOWN` 20 秒）。
  - 🧤 **Frost Fling Glove**（5 隻 Legendary+）：E = 一嘢飛返 Hub = 救咗（用返 `main.js plasmaSmash` → `createPlasmaFling`）。
  - 🪢 **Leash**（2 隻任何）。
  - 「YOU CANT MAKE MORE THAN ONE DUPE = RETURN」：每樣最多 1 個（`GEARS[x].unique`，`addGear` 自己擋）；有咗嘅卡寫「✔ You have it (max 1)」，萬一都送咗 → 寵物退返、乜都冇拎走。
  - 「LEASH ASWELL CANNOT STACK」：🪢 Leash 全遊戲最多 1 條（Special's Stall 有咗就唔賣；舊存檔多咗嘅自動退返 🤠 Tame Tokens）。
  - 揀寵物清單：最平嗰啲排先、唔包坐緊嗰隻（`state.ridePet`）；Safety Zoo 上面嘅都用得（標 🏠 zoo，用咗會 refresh 地塊）。代碼：`src/runeForge.js`（面板）、`src/sacrificeGear.js`（圖示、手上 3D、摑嘢動畫）；main.js `currentInteraction` → `runeForge.gearInteraction(pos, gear)`。
- 🔐 控制面板 🎉 Events →「🔮 Ice Forge: Runes」：開 Rune Sky、停、+100 每種符文、身邊跌 12 粒、隨機 Golem、50 隻全開、提早開 Ice Forge、入去 Ice Forge、🏏 俾晒 Sacrifice Anvil 3 樣 Gear。測試（DEV）：`game.runes.startSky()`、`.give(100)`、`.golem()`、`.allGolems()`、`.go()`、`.drop(10)`、`.open('golems'|'sacrifice'|'forge')`、`.gearInteraction(game.camera.position, 'frostBat')`、`.sky.rollZoo()`。
- ❓ 要問小朋友：Golem 一次一隻夠唔夠？Sacrifice 要幾多隻寵物啱唔啱？重複嘅 Golem 要唔要換返啲符文？Rune Chest 一次 Rune Sky 3 個夠唔夠？「MAKE MUTATIONS BETTER」係咪指 Rune 變異嘅樣要靚（同 Ice Block／Eclipse 比細啲）？

## Issue #38：Titan Peaks event + Mountain Titan（2026-12-11）
小朋友：「admin abuse continues the map restored new event titan peaks event starts go to the specific biome warned and youll see rocks break through them to get the mountain titan ( make it look good not blocky)」
- 🏔️ **Titan Peaks 活動**（`src/titanEvent.js`，數值 `src/data/titan.js`）：
  - 開始：⚠️ 大橫額（震下震下）+ Afreaky 講「⚠️ TITAN PEAKS in <地圖>! Go there!」+ 頂部指路牌（箭咀跟住你轉、幾多米、剩幾耐）+ 地點一條好高嘅金色光柱 + 地上發光裂縫。
  - 地點：`TITAN_PEAKS_SITE`（world 幫手喺 `src/data/biomeList.js` export `{ x, z, biome }`）；冇就用 Biome 6 Mining Mountain 山前面左邊空地。
  - 行近 `TITAN_RISE_DISTANCE`（55 米）：轟隆隆 + 塵，三層花崗岩金礦石陣由地底衝出嚟：外圈 7 嚿大石 → 6 支雪頂石峰 → 中間大石蛋。每層 `TITAN_LAYER_HITS`（10／14／18 下），撳 E 或者撳滑鼠：裂紋越嚟越光、碎石飛、「咔」聲，夠數就一嚿嚿爆開飛走。石會擋路（打爛先拎走）。
  - 石蛋爆開 → Mountain Titan 一身石殼、眼慢慢亮 → 石殼跌晒、舉手吼 → 縮細變光 → 入你嘅寵物（要先入 Happy Machine，同其他新寵物一樣）。
  - 每個活動每個存檔一次（`state.titanPeaks = { key, done }`）；時間完咗未打完 → 石沉返落地底。
  - Admin Abuse 劇本：`{ act: 'titanPeaks', dur: 600, label: '🏔️ Titan Peaks' }`（handler 喺 `main.js`）；`events.js` 有 `titan`（`adminOnly`，唔入隨機時間表）。
- 🗿 **Mountain Titan**（`src/mountainTitan.js`，Eternal，$6B–$8B/秒 `TITAN_PET_MONEY`，勁過 Xenoarch Rex、唔夠 ULTIMATE Fusion；變異照加）：唔用方塊 —— 雜訊推凹凸嘅圓石（Icosahedron／Lathe／Cone + 平滑法線），平滑花崗岩 + 發光金礦脈、金皇冠 + 琥珀寶石、琥珀眼 + 心、兩邊膊頭雪山（青苔、松樹、鷹巢 + 老鷹）、右手瀑布、背脊石峰、石鬚、金護腕石拳、浮石（有松樹／雪／金礦）、頭頂一隻老鷹打圈。動畫：呼吸、轉頭、擺手、每 9 秒踩地（塵圈 + 發光）、`roarNow()`。Index「🏔️ Titan Peaks」、控制面板寵物「🏔️ Titan Peaks」組。
- 🔐 控制面板 🎉 Events →「🏔️ Titan Peaks」：Start、Go to the rocks、Smash all、Give Mountain Titan、Stop；「Start a random event」都有 🏔️ TITAN PEAKS。
- 測試：`game.titan.start()`、`.rise()`、`.smash()`、`.finish()`（直接俾寵物）、`.status()`、`.stop()`。
- ❓ 要問小朋友：每層打幾多下啱唔啱？$6B–$8B 夠唔夠？要唔要入隨機活動時間表？

## Issue #38：12-13 Admin Abuse 劇本（2026-12-11 寫，12-13 星期日播）
- 小朋友（#38，2026-12-11）：「help me make this sundays admin abuse having a new starfall heights event that gives the starfall mutation and the whole sky is stars and then in the middle of the admin abuse the whole maps shakes and colapses into rubble then you wake up inside the lab you break through and and the mission is rescue Gunner and find the radioactive shards found them then find the secret ranger to help forge the lab keycard and krampus will be waiting there ready to destroy you so you defeat him and at the end hes so damaged he fell to the ground (Afreaky and the krampus will talk ) and afer that you'll see a cutscene you ran to the snowy village return to hub and see it completely different you spawned in the godfall biome and between the starfalls biome ( make it show the two biomes and make them look PEAK) then cutscene ends admin abuse continues the map restored new event titan peaks event starts go to the specific biome warned and youll see rocks break through them to get the mountain titan ( make it look good not blocky)」
- 呢部分（劇本 + 故事）喺 `src/adminAbuse.js`（`AA_DEC_13`）同 `src/aaStory.js`；兩個新生態區、Titan Peaks 係另外兩個 agent 做（`GODFALL_BIOME_SPAWN`／`STARFALL_BIOME_SPAWN` 喺 `data/biomeList.js`、act `titanPeaks`）。
- 📜 **劇本時間表**（秒，個鐘喺劇情入面停住）：0 歡迎 → 12 🍀×3／🦣×2／⚙️×5 → 25 Royal Skywhale、42 巨型 Okapi → **60 ⭐ Starfall Heights（10 分鐘）** → 80 🍀×5 → 110／200／330／450 出 🌟 STARFALL 寵物（Snow Leopard、Spix's Macaw、BloodBloom、巨型 Royal Skywhale）→ 150–360 介紹 Ice Forge／Rune Golems／Krampus' Dimension／Rune Sky → 300 🌸 Blossom → 540–600「地震？」→ 630 📳 `tremor`（細震 5 秒）→ **690 💥 `collapse`**（⏸️ 個鐘停：劇情做幾耐都得）→ 696 Afreaky 多謝你 → 712 🍀×10 💰×5 + ⭐ 再嚟 5 分鐘 → 740 巨型 STARFALL Glaciernorath（要 1B speed）→ 800–808 警告 → **820 ⛰️ `titanPeaks`（10 分鐘）** → 1440 尾段（🍀×6、⚙️×50、🏃📚×5、⭐ 去到完）→ 1470 🎁×10 → 1500 LIMITED Cheetah → 1560 Giant Present → 1620 💰×5 → 1680 STARFALL Kitsune Of Runes → 1740 拜拜。
- ⏸️ **個鐘停**：`state.aa.holdAt`（`aa.hold(true/false)`）：停咗 elapsed 唔郁、加成照開，release 之後 `start` 向後推。右下角 AA 牌多一行「📖 Story mission! ⏸️」。控制面板「Start」而家用**最新**嗰份劇本（`state.aa.date`），平日都試到。
- ⭐ **Starfall Heights**（act `starfall`，亦入咗隨機活動 `EVENTS`，5 分鐘）：`src/aaStarfall.js`：成個天變深藍星空（4400 粒星 shader，一閃一閃、大星十字光、斜斜銀河 + 6 團紫藍雲）、不停有流星（白頭金藍尾）、身邊金色星塵飄落、白雲收埋、陽光變淡藍星光。`aaWorld.js` 管開關（`aaWeather.starfall`）。
- 🌟 **STARFALL 變異 ×7**（`STARFALL_MONEY`，`STARFALL_WILD_CHANCE` 25%；`MUTATIONS` 最尾）：樣 = `fireAura.js BUILD.starfall`（細細個：背脊上面七粒金白四角星環 + 每 2.6–4 秒一粒細流星斜斜跌落隻寵物度散開 + 星塵；皮膚淡藍星光邊 `SKIN.starfall`）。自動有 🌟 Starfall Shard（Mythic，`gearArt.js STYLES.starfall`）。
- 💥 **崩塌**（`src/aaCollapse.js`）：遊戲入面先震 7 秒（CSS 震 canvas，唔郁玩家）→ 🎬 13.5 秒短片：地裂（發光裂紋）、7 個隕石坑、26 塊打斜咗嘅大地塊由地底升起、260 粒碎石、天上跌石、煙柱、啡色塵霧 → 黑畫面「The map COLLAPSED...」。全部係蓋喺 Hub 上面嘅一層，`remove()` 即刻變返原狀。如果你喺 Krampus' Dimension／Snowy Bunker：先叫你返 Hub（`goHomeFirst`）；抱住動物 = 隻動物跑返生態區。
- 🧪 **實驗室任務**（`src/aaLab.js` 樣、`src/aaLabShape.js` 位置／行路，x 5200 好遠嘅東面，`world.js` whereIs = '🧪 Ruined Lab'）：醒返房 → 🧱 裂牆（E／click 揮 🏏 × `WALL_HITS` 6）→ 大堂 → 💥 Gunner 喺冰籠（`ICE_HITS` 8；Gunner 模型 = `dimension/village.js buildGunner`）→ ☢️ 5 粒綠色輻射碎片（Geiger 越近越快「嘀」+ 左邊 6 格表）→ 右牆秘密房開 → 🥷 Collab Ranger（同 `gymRuins.js` 一樣嘅 ninja 樣）→ 🎬 打 Keycard（碎片飛上鐵砧、三鎚）→ 🪪 大閘 → 🎬 Krampus 出場 → 😈 打 Krampus。左邊任務清單（打咗剔），做咗 10 分鐘出「⏭ Skip」掣。
- 😈 **Krampus**（`src/aaKrampus.js`，冇腳飄浮版 `buildKrampusRig`）：⛓️ Chain Slam（紅圈跟你再拍落嚟）、🎄 Cursed Ornament Rain（好多細紅圈）、💨 Charge（紅色長路）、💫 Frost Shockwave（第 2 段，要跳）；每 3 招頭暈 6.5 秒 → 用 🏏 打（平時有詛咒護盾）；`KR_HP` 24 下、每次頭暈最多 8 下；你 5 個 ❤️，冇晒 = 由門口再嚟（唔會 game over）。打贏：佢向後跌落地「too damaged」→ 🎬 Afreaky（🍕 `snowBoss.js buildPizza`）同 Krampus 傾偈（佢話 Mutated Scientist 整佢、會返嚟、提示 The Wilderness 嘅雕像）→ 化做紅煙。
- 🎬 **尾段短片**（24 秒，2026-12-12 改）：你跑過 Snowy Village（`buildVillage` 搬一份去 x 7000）→ 返 Hub 變晒碎石 → 🔧 Afreaky 修好地圖（碎石沉返落地）→ 🧱 你同 Afreaky 企喺 Hub 西牆前面（將來 Godfall／Starfall 閘口），震一下，Afreaky：「Something BIG is coming on SUNDAY, JANUARY 3rd... 👀」。之後返 Hub 出生點，Admin Abuse 繼續。（舊版：影 Godfall + Starfall、擺你喺兩個生態區中間、開咗兩個生態區 —— 小朋友 2026-12-12 話唔喺今個星期日出。）
- 💾 存檔 `state.aa.story = { phase: 'collapse'|'mission'|'reveal'|'done', step, wall, ice, got, keycard, door, missionAt }`；reload 照 step 擺返你（短片中途 reload = 去下一步；打緊 Krampus = 由門口再嚟）。
- 🔐 控制面板 🎉 Events →「📢 Admin Abuse」：Start（最新劇本）、⭐ Go to Starfall Heights、💥 Go to the map collapse、🧪 Go to the lab mission、🎬 Go to the ending cutscene、⛰️ Go to Titan Peaks。測試（DEV）：`game.aaStory.collapse()`、`.mission('shards')`（'wall'／'gunner'／'shards'／'ranger'／'door'／'boss'／'talk'）、`.shards()`、`.win()`、`.reveal()`、`.skip()`、`.state()`、`.kr().debug.dizzy()`／`.god()`；`game.aa.hold(true/false)`。
- ❓ 要問小朋友：Krampus 24 下啱唔啱？任務 10 分鐘先出 Skip 掣 OK 唔 OK？STARFALL ×7 同 Cosmic 一樣，要唔要高啲？
## Issue #38：Godfall + Starfall 生態區（2026-12-11）
- 小朋友（Issue #38，今個星期日 Admin Abuse 故事）：片完「you return to hub and see it completely different you spawned in the godfall biome and between the starfalls biome ( make it show the two biomes and make them look PEAK)」→ 兩個新生態區 **⚔️ Biome 9 Godfall** 同 **🌠 Biome 10 Starfall**，兩個中間係 **🌗 Celestial Crossroads**。主題跟返遊戲入面已有嘅 Godfall（繁殖機 Lv8、地塊 Lv13、⚔️ GODFALL 變異）同 Starfall Heights（跑步機 Lv21）。
- 🗺️ 位置（全部喺 `src/data/biomeList.js`）：Hub **西牆**（頂嗰條路西頭，z ≈ 10.5，`HUB_WEST_GATE`）開咗一道閘 → 東西向大道 `CROSSROADS`（x -128…-38，z 0…24）。北面 `GODFALL_RECT`（x -160…-40，z 0…-176），南面 `STARFALL_RECT`（x -160…-40，z 24…200），兩道閘門喺 x = -100 面對面（`GODFALL_GATE`、`STARFALL_GATE`）。Hub 門外南面森林西邊讓咗位俾 Starfall（`hubPark.js`：Starfall 入面唔種樹、草地由 Starfall 東邊開始）。
- 🔓 解鎖（2026-12-12 改）：**2027-01-03 星期日（本地時間）自動開**（`CELESTIAL_OPEN_DATE` + `isCelestialDateOpen()` 喺 `src/data/biomeList.js`，main.js 每秒睇一次）；`state.newBiomesOpen === true` = 控制面板提早開（測試）。Admin Abuse 故事**唔再**開佢哋。以下係舊寫法：`state.newBiomesOpen`（`celestial.open`，`world.js`）。未開：Hub 西閘兩扇門關住，牌寫「🔒 SEALED · Something is coming…」；開咗：兩扇門向外打開，牌變「🌗 CELESTIAL CROSSROADS」。Admin Abuse 故事（`src/aaStory.js` `playReveal()`，返 Hub 嗰段片一開始）設 `state.newBiomesOpen = true` + save（main.js 每格同步）；控制面板 🔓 Progress「⚔️🌠 Godfall + Starfall」Open／Close；Teleport：🌗 Crossroads、9. Godfall、10. Starfall、兩個 Boss。
- 🎬 俾故事片／Titan agent 用嘅位（`biomeList.js` export）：
  - `BETWEEN_BIOMES_SPAWN = { x: -100, z: 12, y: 0, rotY: π/2 }`：大道正中「日月羅盤」上面，望西（右手 Godfall 閘、左手 Starfall 閘、前面日月紀念碑）。
  - `GODFALL_BIOME_SPAWN = { x: -100, z: -14, rotY: 0 }`（入閘望北）、`STARFALL_BIOME_SPAWN = { x: -100, z: 38, rotY: π }`（入閘望南）。
  - `TITAN_PEAKS_SITE = { x: -100, z: -62, r: 18, biome: 8 }`：Godfall 大道中間一個空嘅雲石圓場（半徑 18 米入面冇裝飾、冇樹；外圈 12 條柱喺 r + 5）。
- ⚔️ **Godfall**（`src/godfallArt.js`）：金色草原 + 金邊雲石大道、兩邊柱廊（有啲斷咗、跌咗落地）、插喺發光大坑嘅巨型聖劍（約 42 米高，劍身金色血槽 + 符文、翼形護手、寶石，劍首有轉緊嘅光環 + 兩層符文圈；`GOD_SWORD`）、5 個天上斷咗嘅神聖光環（慢慢轉）、5 個飄浮小島（金光瀑布）、7 條由天射落嚟嘅光柱、地上發光符文、跌落地嘅巨型神像頭、地底伸出嚟托住金球嘅大手、入閘兩邊跪低嘅天使、4 座廢墟神殿、46 棵金葉樹、四周白金懸崖 + 遠處雲石尖塔、Boss 後面光之王座。入咗去天空變金色（`applyCelestialLight`，夜晚都係光）。
- 🌠 **Starfall**（`src/starfallArt.js`）：永遠夜晚（星空 1,800 粒、星雲、帶環紫色星球、月亮，跟住鏡頭、`.xyww` 永遠喺最遠）、星光青苔地（自己有光點）、六角水晶磚路、11 叢水晶尖塔 + 60 米高 Starfall Spire（4 個光環）、5 個流星大坑（流星由天飛落嚟撞落去：閃光、衝擊波、火花；`STAR_CRATERS`）+ 天上劃過嘅流星、5 個星座光環、44 棵星光樹（發光葉 + 垂落光絲 + 星光果）、110 粒飄浮星碎（1 件 InstancedMesh）、四周深藍水晶懸崖、Boss 後面月牙石拱。大道南牆頂有一幅 70 米高「夜幕」（星 + 極光 shader），企喺大道一邊白天一邊夜晚。
- 🌗 **Crossroads**（`src/celestialWorld.js`）：北半金色雲石磚、南半星光青苔，中間金／白／藍三條光帶；「日月羅盤」地磚；北邊金燈籠、南邊水晶燈；西頭日月紀念碑（半個太陽 + 半個月亮，外圈光環轉）；兩個路牌。
- ⚡ 效能：唔郁嘅嘢每 60 米一格焊埋（`celestialKit.js` `makeChunks` → `bakeStatic`），冇 PointLight（全部自己發光 + Bloom），星碎用 InstancedMesh；areaCull 照樣離遠唔畫。
- 👹 Boss（`src/celestialBosses.js`，數值我哋揀，`BOSSES[8]`、`BOSSES[9]`）：⚔️ **Fallen Archon**（3B Speed、3.5B IQ：白金盔甲騎士、T 字發光面罩、斷咗嘅光環、六塊雲石翼、披風、聖劍 + 太陽盾）；🌠 **Meteor Colossus**（6B Speed、7B IQ：深藍隕石巨人、發光裂紋、胸口星核、水晶膊頭、隕石拳頭、身邊轉嘅細隕石）。大約 12 米高，守喺生態區最尾；追你經閘口、大道，追到 Hub 西閘為止。閘門橫樑上面有「recommended」牌（大 1.45 倍）。
- 🗑️ **（2026-12-13 Issue #39 刪咗，見下面）** 🐾 寵物（`src/celestialPets.js`，資料 `GODFALL_ANIMALS`／`STARFALL_ANIMALS` 喺 `src/data/animals.js`，全部魔法動物，知識卡講真嘅動物）：地圖號碼 8、9 → 寵物號碼 **11、12**（`petBiomeOf`／`mapBiomeOf`）。每秒（大約，已計 Biome pets ×2；Eternal 跟 Tundra 一樣 ×5 `FAR_ETERNAL_MONEY`）：

  | 寵物 | 稀有度 | 重量 | 每秒 |
  |---|---|---|---|
  | ⚔️ Halo Lamb | Common | 8–20 kg | $3.2M–$3.6M |
  | ⚔️ Sunfeather Dove（飛） | Rare | 0.3–0.6 kg | $4.0M |
  | ⚔️ Marble Lion | Epic | 180–260 kg | $14.6M–$16.3M |
  | ⚔️ Gilded Stag | Legendary | 120–220 kg | $26M–$31M |
  | ⚔️ Seraph Griffin（飛） | Mythic | 400–700 kg | $113M–$137M |
  | ⚔️ Aurelion（飛，太陽龍） | Eternal | 6,000–10,000 kg | $4.4B–$5.5B |
  | 🌠 Stardust Bunny | Common | 2–5 kg | $4.6M–$4.9M |
  | 🌠 Comet Fox | Rare | 5–9 kg | $7.3M–$7.8M |
  | 🌠 Nebula Jelly（飄） | Epic | 1–4 kg | $11M–$12M |
  | 🌠 Constellation Wolf | Legendary | 45–80 kg | $33M–$38M |
  | 🌠 Orbit Whale（飛） | Mythic | 3,000–6,000 kg | $389M–$525M |
  | 🌠 Astraeus（飛，星河龍） | Eternal | 8,000–14,000 kg | $8.0B–$10.3B |

  （底價 `GODFALL_BASE_MONEY = 2,500,000`、`STARFALL_BASE_MONEY = 4,000,000`；Tundra 係 1,200,000 → Glaciernorath 大約 $1.9B–$2.5B。）繁殖機 2700／3000 秒；圖鑑新品種 +$15M／+$30M、集齊 +$500M／+$1B；每區同時 3 隻野生（`CELESTIAL_WILD_COUNT`）。
- 🧱 障礙物（`src/hazards.js`）：Godfall = 由天射落嘅聖光（先見個影）、金色符文陷阱（爆光刺）、碌緊嘅金光環；Starfall = 跌落嚟嘅星、彈出嚟嘅水晶刺、碌緊嘅彗星石。數量 14／15。
- ❓ 問答：每區 14 條 + 4 條 Boss 難題（太陽、獅子、鹿、鷹、太陽能；星、流星、夜行動物、光污染、藍鯨）。
- 🎵 音樂：`godfall`（D mixolydian 鐘 + 豎琴 + 弦樂）、`starfall`（A dorian celesta + 玻璃 pad）；大道播 Godfall 嗰首。
- 📖 Index：Biome 9／10 兩組（⚔️ 金、🌠 藍）；控制面板 Pets 加「⚔️ Godfall」「🌠 Starfall」兩組。
- 測試（DEV）：`game.celestial.open()`／`.close()`、`.go('between'|'godfall'|'starfall')`、`.spawn('Aurelion', 1)`；`game.photo = [x, y, z, 望x, 望y, 望z]` 臨時固定鏡頭影相（`null` 變返）。
- ❓ 要問小朋友：Boss 名同數值（Fallen Archon 3B／3.5B、Meteor Colossus 6B／7B）OK 嗎？寵物每秒賺幾多？12 隻寵物要唔要改樣？Godfall／Starfall 夜晚都唔落閘（一個永遠白天、一個永遠夜晚）OK 嗎？

## Issue #38（2026-12-12）：拎 Gear 大啲、手套戴喺手、Click 打嘢、Boss 返方塊
- ✋ 拎喺手嘅 Gear 大咗（`src/heldItem.js`）：Shard／寶箱 第三身 ×1.0（以前 0.5）、第一身 ×0.24（以前 0.12）；🔨 Plasma Hammer、🏏 兩支球棒用 `GRIP`：揸住支柄（柄穿過手掌），第三身 ×1.1、第一身 ×0.26。
- 🧤 Frost Fling Glove 而家係「戴」喺右手（`WORN`）：手套模型（`sacrificeGear.js` `buildGloveModel`）改成右手、厚度包住公仔隻手、方塊毛毛手腕；第三身用 quaternion（手指順住手臂、手背向外）、第一身手指向前 + 收埋原本手掌。
- 🖱️ 打嘢 Gear（`HIT_GEARS` 喺 `src/data/gears.js`：plasmaHammer、frostBat、runeBat、frostGlove）用滑鼠左鍵／手機 USE；提示字 `<kbd>Click</kbd>`（`hitKey()`／`hitVerb()`）；E 仍然得（後備）。Shift Lock 熄咗（見到滑鼠）嗰陣 click 遊戲畫面都算（以前 mousedown 要 pointer lock，所以 click 冇反應）。Click 淨係做 `hit: true` 嘅動作（唔會開咗 Hub 商店）；Hub 冇嘢打就照常用 Hub 啲嘢（唔再寫「use on a pet」）。
- 🧱 小朋友「make the bosses look like bloxy its looks ugly now」：6 個生態區 Boss + Royal Guardian + Ice Mammoth 返返方塊款（`bosses.js` 舊 `blockPerson` 等、`enchantedModels.js` `buildGuardianRig`、`tundraBoss.js` 舊版）；`bossModels.js`（v2 圓潤款，commit 5441c01）刪咗。Fallen Archon／Meteor Colossus 本身已經係方塊款，唔使改。7 款 Boss Skin 逐個試過。

## Issue #38（2026-12-12）：1 月 3 號先開 + 兩隻 Boss 重做
小朋友（#38，03:07Z）：「redesign teh robot 450m speed one and the mammoth the 2 new ones arent included at sunday and its expected to release at Jan 3rd sunday」
- 📅 **Godfall + Starfall 2027-01-03 先開**：`CELESTIAL_OPEN_DATE = '2027-01-03'`（`src/data/biomeList.js`，小朋友可以自己改）。`celestial.open = state.newBiomesOpen === true || isCelestialDateOpen()`。控制面板 🔓「⚔️🌠 Godfall + Starfall」：🔓 Open early（測試）／📅 Follow the date。未開之前 Hub 西閘係普通牆（`westGateFill`），Boss、野生動物、障礙物全部收埋；Index 新寵物照舊顯示「???」。
- 🎬 12-13 Admin Abuse 尾段片唔再開兩個生態區、唔再影佢哋：Snowy Village → 碎石 Hub → ✨ 修好 → 🧱 Hub 西牆預告「January 3rd」→ 返 Hub 出生點。劇本 704 秒句改做「that noise behind the west wall... SUNDAY, JANUARY 3rd」；Titan Peaks 警告句改做「Go to the MINING MOUNTAIN」。
- 🏔️ Titan Peaks：`titanSite()`（`src/titanEvent.js`）Godfall 開咗先用 `TITAN_PEAKS_SITE`，未開就用 Biome 6 Mining Mountain 山前面空地（x -11，z = 山腳 -14）。
- ⛏️ **Mega Digger v2**（`src/megaDiggerModel.js`，`bosses.js` `megaDigger = buildMegaDiggerRig`）：方塊款巨型挖礦機械人：刮花黃色鐵甲 + 黑黃警告斜紋、「MD-06」牌、胸口鐵板 + 鉚釘 + 散熱格、頭燈、駕駛艙 + 紅光面罩眼 + 嬲嬲眉、防撞架、頭頂橙色警告燈（轉 + 閃）、天線、背脊引擎 + 兩支排氣管（方塊黑煙，追人時黑啲多啲）、右手 10 節扭住嘅大鑽頭（平時慢轉、追人好快 + 指住你）、左手有牙嘅挖斗（追人時一下下鏟）、液壓活塞、履帶鞋（行路時履帶齒碌）。
- 🦣 **Ice Mammoth v3**（`src/tundraBoss.js`，yetiQuest 都係用佢）：顏色跟返小朋友張圖（深藍紫毛、紫臉、藍光眼），方塊款：三層毛瓦、毛裙、肚底長毛、膊頭大駝峰、背脊冰甲 + 8 叢發光冰水晶（會閃）、冰頭盔 + 冰角、大耳（會擺）、鬚、7 節長鼻（追人舉高）、10 節彎象牙（象牙色 → 冰，兩個發光冰環）、冰護脛、腳甲、雪花光環 + 呼白氣（追人噴遠啲）。高咗少少（背脊水晶）→ 頭頂牌 `labelY` 6.1。
- 🧱 `src/blockyBossKit.js`：直角 BoxGeometry（共用）、`scratchTex`／`hazardTex`／`textTex`／`furTex` 像素紋理（NearestFilter）、`bakeDirect(pivot)` 將唔郁嘅 mesh 按物料焊埋（少 draw call；Boss Skin 照樣着到）。rig 可以俾 `labelY`／`starsY`（`createBosses` 用）。
- ✅ 8 款 Boss Skin（normal／cowboy／santa／tundra／bounty／rune／demonic／meteoric）兩隻都試過。相：`docs/pics/boss-digger-v2.png`、`docs/pics/boss-mammoth-v3.png`。

### Issue #38：Boss Skins 重做（2026-12-12，小朋友：「the boss skins are too ugly look at the mammoth」）
- 新 `src/bossSkinFit.js`：每隻 Boss 一份身型表（頭殼、帽位、心口、膊頭、手、腳；human／boat／robot／quad），所有 Boss Skin 用佢度身；`hideHat()` 收埋原本頂帽、`hideBackCrystals()`（Mammoth 背脊冰水晶，放鞍時收）；`tintMaterial` 染色保留深淺。
- Cowboy：帽 + 頸巾 + 心口星 + 腰間套索 + 靴（人形先着）；Mammoth 有馬鞍。Santa：帽 + 鬍鬚 + 紅短斗篷 + 皮帶 + 袖口 + 靴 + 左手禮物袋；Mammoth 紅披毯 + 金鈴 + 禮物袋。Tundra：狼皮毛帽 + 毛披肩 + 斜孭獸皮 + 骨頸鏈 + 骨棒（唔再成身換晒）；Mammoth 獸皮鞍 + 獸骨頭盔。Demonic／Meteoric：染色唔再一嚿平色，角／水晶跟頭大細。Bounty v2 搬咗去 `src/bountyBossSkin.js`（Gunner 店預覽仲用舊嘅 rewardModels.js 版）。Rune：皇冠戴喺頭、心口符文石板、手腳符文環。
- 圖：`docs/pics/bossskins-overview.png`、`docs/pics/bossskins-mammoth.png`。

### Issue #38：🔨🏏🧤 打嘢 Gear 喺 Krampus' Dimension 用得（2026-12-12，小朋友：「if you made more gears that fight or hit you can use it in krampus' dimenoions」）
- 🌲 Wilderness 武器欄：1 🪏、2 🏏 Candy Cane Bat、3 🔨 Plasma Hammer、**4 🏏 Frost Slap Bat、5 🏏 Rune Bonk Bat、6 🧤 Frost Fling Glove**（背包 `state.gears` 有先出；手機撳武器欄 / 🔄 GEAR + ⚔️ SWING）。有呢啲 Gear 入去 5 秒會提你用數字掣。打中 Boss 一樣有效。
- 數值（我揀，`WILD_WEAPONS` 喺 `src/data/wilderness.js`，同鎚放埋一齊，小朋友可以改）：🏏 Frost Slap 50 傷害 + 彈後 3.5 + 🧊 結冰 1.2 秒；🏏 Rune Bonk 72 + 彈後 5.5 + 💫 暈 1.8 秒；🧤 Frost Fling 42 + 彈飛 15 米（飛上半空）+ 闊啲（一拳打晒前面成排）+ 結冰 0.9 秒；🔨 鎚仍然最勁（110 + 8 米震地圈）。Boss 唔會結冰／暈，但 `poise` 令佢快啲企唔穩（×1.2–2.2）。
- 💥 Bunker Hunt 入面都用得：工具欄 2 = 🪏、3 = 🔨、4–6 = 🏏🏏🧤（同 Wilderness 一樣數值；🔨 喺 Bunker 震晒身邊一圈）；大力 Gear 打爛箱快啲；揀咗會記住去下個 Bunker。
- 模型：`src/dimension/hitGearModels.js`（用返 Gear 本身 3D，兩邊共用）；結冰 = 冰藍物料、暈 = 左右搖 + 黃星；彈出細字 🧊 FROZEN!／💫 DIZZY!／🧤 FLUNG!。測試 `game.dim.w.hitGears()`。相：`docs/pics/dim-hitgears-wild-38.png`（武器欄 1–6）。

### Issue #38：❄️ Frozen Lab 過唔到（2026-12-12，小朋友：「no one can actually pass through the frozen lab」）
- 原因（自動試玩 bot 量到）：唔係爛咗 trigger／隱形牆，係**難到過唔到**：① 冰怪 5.8 米／秒（快過行路 5），離遠仲會 9.5（快過跑步 8）→ 等冰錘／門／激光嗰幾秒一定俾佢追到，手機輕推搖桿（= 行路）冇得走；② 冰錘打到前面 ±4.6 米，但地上黃黑警告線畫咗喺 +2.6 米 → 企喺線度等都會俾錘打中，返檢查點，再嚟再中；③ Generator Core 刀扇成條走廊咁闊、轉得快（2.3），要跳得好準；坑 3.2–3.4 米淨係跑步跳先過到。完美 bot 都要 14 次先過 Generator Core。
- 改咗：`LAB_CHASE`（`src/data/krampusDim.js`）冰怪 4.3（慢過行路）、追趕 6.8（慢過跑步）、`headStart` 3.5 秒、返檢查點時喺後面 28 米；冰怪喺傳送帶上面都會被推慢（`chasers.js`）。冰錘擺慢啲（1.5）+ 判定細少少 + 警告線搬去 5.3 米（`HAMMER_SAFE`，企喺線後面一定安全）。激光熄耐啲（1.3 秒開／1.3 秒熄）。刀扇轉慢（`FAN_SPIN` 1.1）、短啲（`FAN_R` 6.55 → 5.2，牆邊有少少位）+ 跳過 0.55 米就安全。坑窄啲（2.6 米）+ 坑邊寬容 0.3 米（`PIT_EDGE`；腳要踩入去先算跌，行路跳都過到）。傳送帶 3.4 → 2.4。手機提示改講「推盡搖桿 = 跑」。
- 測試：`game.dim.manual = true; game.dim.step(n)`（固定 dt 行 n 格）、`game.dim.press('Space')`；障礙物有 `kind`（冰柱有 `st`）俾試玩 bot 預測。

### Issue #39：❄️ Admin Abuse Ice Forge 導賞短片（2026-12-13，小朋友：「icky forge is mention3d and shown cutscene in admin abuse」）
- `AA_DEC_13` 148 秒 Afreaky 問「Have you been inside the new ICE FORGE yet?」→ 150 秒 act `forgeTour` → 152 秒講 Rune Giant／Golems。短片 `src/aaForgeTour.js`（約 25 秒，⏭ Skip，播緊 AA 個鐘停）：Hub Ice Forge 大門 + 🍕 Afreaky（未打贏實驗室 = Hub 未有 Forge → 第 1 段改喺大廳門口）→ 大廳 Rune Giant 打鐵砧（大力一下 + 震）→ 火花特寫 → 冰火爐 + Sacrifice Anvil → 5 隻 Mini Rune Golem 行圈／貓頭鷹飛 → 高鏡頭 + 總結字幕（Rune Giant、Anvil、Golems、🌌 Rune Sky :50）。完咗擺返玩家原位（位置、鏡頭方向、feetY）。
- 得閒先播（movie／Dimension／Bunker／小遊戲／Boss／問答／抱住動物／Halloween 都等）；等超過 2 分鐘或者播過（`state.aa.forgeTour`）就唔播。播片時 main.js 唔 update 大廳（isPaused）→ 短片自己叫 `hall.update`；`runeForge.ensureHall()` 新 export。測試 `game.forgeTour()`。相：`docs/pics/aa39-forge-*.png`。

### Issue #39：喺其他地方 Hub 唔再搞你 + Krampus 傳送門清走樹／石像（2026-12-13，小朋友：「when your in another place like the wilderness sounds from the legendary mythic spawn and when cutscenes like eclpise appears the whole minigame lags the cursor … take a look at the krampus portal a tree is sticking out and a statue and inside the portal」）
- 以前：入咗 Krampus' Dimension（Wilderness 等）／Snowy Bunker，Hub 成個世界照郁（野生動物、地塊寵物、機、裝飾、粒子、areaCull／perfCull／焊件檢查成個 Hub scene），仲出 Hub 聲（Legendary 公告 `magic`、活動、Eclipse 警報、入夜、Parade `hoho`…）；喺 Catch & Tame／牧場／聖誕小遊戲／雪人 Boss 入面，Eclipse 開場片同公告片會搶鏡頭、放個滑鼠出嚟。
- `main.js`：`hubAway` = Dimension／Bunker／Holly Train 小遊戲（自己一個 scene）；`hubElsewhere()` = 上面 + Hub 世界入面嘅小遊戲。
  - 🔇 聲：`sound.js setHubHush(on)`；主迴圈行 Hub 更新嗰陣 hush，行 `bunker.update`／`dim.update`／`jolly.update`（同 Holly Train 嘅 `winter.update`）之前解除，迴圈完咗解除（撳掣、計時器嘅聲照出）。Hub 公告字本身喺 Dimension／Bunker 已經收埋（`in-bunker` class）。
  - ⏸️ 等你返嚟：Legendary+ 公告（`pendingSpecials`，返到 Hub 1.5 秒先講，已經冇咗嘅動物唔講）、🌑 Eclipse 開場片（`eclipseIntroWaiting`；Eclipse 完咗先返就唔播）、公告片（`cutscenes` busy）、👔 Owner 幫手收機、⏳ Time Shard 唔跌。活動／加成本身照真實時鐘。
  - ⚡ 唔做：`animalMerge.js setViewerAway(true)` → `boxOutOfView`／`beyondView` 全部當睇唔到（Hub 動物、地塊、機、裝飾唔郁）；`updateWorld`、皮膚／火特效、障礙物、Boss、ambience、Halloween 世界裝飾、Echo、舖頭、Boss 皮膚、開箱、Santa RNG、Krampus 傳送門動畫唔行；Hub 唔畫嗰陣 `verifyMotionMerges`／`areaCull`／`flatSinglePass`／`perfCull` 唔做。賺錢（`updateHub`）、繁殖機（Date.now）、活動、日夜、Admin Abuse 照行。
  - 量度（無畫面 Chromium，Wilderness 入面，CDP profiler）：遊戲 JS 每格 7.8–12.8 ms → 1.6–1.9 ms（three.js 畫 Dimension 嗰部分唔變）。
  - 測試：`game.away.legendary()`（出隻 Legendary + 公告）、`game.away.status()`；dev 模式 `window.__sfx` 記低出過咩聲。
  - 未改（Admin Abuse 檔案屬另一個 session）：`adminAbuse.js` 嘅 `note()`（「3x Animal Luck started! (3:00)」）喺 Dimension 入面仲會彈細 toast；`aa.say` Afreaky 字幕都仲見到少少（喺 Dimension 頂部橫額後面）。
- 😈 Krampus 傳送門：圍牆內邊嗰圈樹有兩棵插穿個門（一棵喺漩渦後面凸出嚟、一棵喺右邊條柱）→ 傳送門 7 米內唔種（`hubPark.js`）；金犀牛像喺門個台上面 → 兩隻石像（同犀牛後面嘅秘密掣）搬去南路樹籬起點 (±5.6, 43)（`RHINO_STATUE`／`TIGER_STATUE` 喺 `statueButton.js`）。傳送門位置冇郁（再西啲會撞 Owner's Garden 張枱同吊床樹）。相：`docs/pics/krampus-portal-before-39.png`、`krampus-portal-after-39.png`、`krampus-portal-statues-39.png`。

### Issue #39：跑步機／學生桌行唔走（2026-12-13，小朋友：「when you go in treadmills student table you cant move you can jump to go off treadmill」）
- **原因**：遊戲邏輯其實行得郁（試過 WASD／手機搖桿、Lv0／Lv21 都郁到），但 `thirdPerson.js` 喺範圍入面一定擺機嘅姿勢：
  學生桌 = 公仔**黐住張櫈**坐低（`avatar.g.position = 張櫈`），跑步機 = 一定面向前跑；你撳 WASD 行緊，公仔都唔郁 → 睇落好似行唔到，要行出成個範圍先甩到。
- **改咗**：企定（冇撳行、喺地上）先擺姿勢（照練 Speed／IQ，練係睇範圍唔睇姿勢）；一撳行就即刻用返普通行路，跟住你行落機；坐低／起身用 `tp.seatK` 0.1–0.2 秒過渡，唔會一下跳。
- 順手修：Shift Lock 熄咗（同手機）公仔「轉去行緊嘅方向」由 2026-11-07 起一直冇用到（`trackMotion` 先更新咗 `lastX`，之後計 `mx` 永遠 0），而家先計再更新。
- 測試（無畫面 Chromium）：企喺跑步機／學生桌 → 練到；撳住 S → 行出範圍、公仔跟住；Lv0 同 Lv21 都 PASS，冇 console error。

### Issue #39：疊咗幾種變異嘅寵物俾特效遮晒（2026-12-13，小朋友截圖：「yo umm why does it look like this」）
- 截圖：秘密沙灘夜晚、第三身頂住一隻有 6 種變異（TIME＋TAME＋PRESENT＋FROZEN＋GODFALL＋RUNE）嘅寵物：大禮物絲帶 + 蝴蝶結、搖搖眼、牛仔帽、金光環、符文圈全部疊埋，隻寵物睇唔到。
- 原因：
  1. 每種變異都畫全套大件嘢（絲帶、圈、光柱、翼…），6 層一齊就遮晒（每層仲大 10%）。
  2. 手上嘅寵物：特效貼咗喺外層（wrapper）+ 用第一身打側（0.8π）嘅樣量大細；第三身頂喺頭會將入面隻動物轉返向前，但特效冇跟住轉 → 絲帶／圈打側咗、對唔正隻寵物（舊相見到條絲帶斜咗穿過隻熊貓）。
  3. 大細用寵物「最長嗰邊」：長尾／長頸／大翼嘅寵物特效會大過個身；寵物自己嘅透明光片都計埋入去。
- 改咗（`src/fireAura.js`）：
  - 🧩 主角 + 配角：疊咗 ≥ 2 種變異 → 最值錢嗰個（`mutationInfo(kind).money`，一樣就揀 `MUTATIONS` 後面嗰個）做主角，全套照畫；其他做配角（`e.mini`）：收埋大件嘢（每個 BUILD 回傳 `big: [...]`：Eclipse 光芒＋腰圈、Spectral 分身、Phantom 圈、Meteoric 晶、Astral 星座線＋星雲、Cosmic 銀河＋光碟、Demonic 翼、Time 時鐘光環、Tame 套索、Present 絲帶、Alien 光柱、Godfall 光柱＋符文圈＋碎晶＋光暈、Rune 符文圈、Wanted 地上繩圈），留細記號（搖搖眼、帽 ×0.75、光環 ×0.75、蝴蝶結 ×0.55、粒子、皮膚顏色）。`restack(model)` 每加一層重新揀（地塊／野生動物係逐個變異 call `addFireAura`）。LOD 唔會再整返配角嘅大件嘢出嚟。
  - 大細：`s` = min(最長邊 / 2, 三邊幾何平均 × 0.6)；量身體時唔計寵物自己嘅發光／透明光片（量唔到先用返全部）。
  - `src/animals.js setHolding`：特效貼喺入面隻動物（`model.userData.inner`），第三身轉向前都跟住；🙃 倒轉寵物照舊貼外層。
- 相（Giant Panda、6 種變異；第三身／第一身／地塊）：`docs/pics/mutation-stack-before-tp-39.png`、`-after-tp-39.png`、`-before-fp-39.png`、`-after-fp-39.png`、`-before-plot-39.png`、`-after-plot-39.png`。淨係 1 種變異：樣冇改，只係長形寵物（長尾／長頸）嘅特效細咗啲，手上嘅而家對正。

### Issue #39：「Hub 唔再搞你」執漏（2026-12-13，跟 commit 691123d）
- 🤠 Hub 入面嘅小遊戲（Catch & Tame、牧場、聖誕小遊戲、雪人 Boss）以前仲會彈：隨機活動開始／完（大字 + `magic` 聲）、入夜／天光公告（+ `night`／`day` 聲）、🎅 Santa Parade 公告 + 鈴聲。而家 `main.js hubNotice(key, fn)`：喺其他地方（`hubElsewhere()`）就留住，同一個 key 淨係留最新（`event`、`daynight`），返到 Hub 1.5 秒後一個一個講（相隔 2.6 秒）。活動本身（巨型動物、Eclipse…）照真實時鐘開。Parade：`winter.update({ quiet })` → 唔講、唔響鈴（返嚟時 Parade 開咗未夠 20 秒先講）。入夜護林員帶返 Hub 嗰下：玩緊小遊戲／喺 Dimension 唔帶走（以前喺 Dimension 入面 camera z < 0 都可能俾人傳送）。
- 📢 Admin Abuse act `boss`（會傳送去雪人場地）同 `krampus`（Hub 鏡頭短片）：`ready()` 加 `aaPullHome()`（同 `collapse` 嘅 `goHomeFirst` 共用）：喺 Krampus' Dimension 就 `dim.leaveNow()`、喺 Bunker 就 `bunker.leave()`（叫一次），返到先開；`boss` 加埋等聖誕小遊戲完、`krampus` 等 Holly Train 完。
- 😈 Krampus 傳送門：`hubPark.js` 圍牆內圈樹淨空半徑 7 → 9.5 米（7.5 米嗰棵仲掂到傳送門個台西邊）。
- 🐾 `updateRescue(…, away)`：`hubAway` 嗰陣生態區野生動物唔行（企定等你返嚟）；手上／抱住嘅照郁，🪢 拖住嘅喺 `riding.js` 唔受影響；Dimension 自己嘅動物唔用 `rescue.wild`。
- 測試（無畫面 Chromium）：Catch & Tame 入面 `forceEvent('giant')` + Parade → 冇聲冇字、`game.away.status().notices = ['event']`；離開 → `magic`、`hoho` + 「EVENT: GIANT PETS!」。Dimension 入面 4 秒野生動物 0/26 郁（返 Hub 15/26 郁）；`game.away.pullHome()` 喺 Dimension = false 兼帶你返 Hub，返到 = true。

### Issue #39：滿級外觀卡（2026-12-13，小朋友：「and its actually the max upgrades look making it laggy」）
**量度**（無畫面 Chromium + swiftshader，1280×720，低畫質，同一個存檔：跑步機／學生桌 Lv21 Starfall、繁殖機 Lv8 Godfall、地塊 Lv13 Godfall vs 最低級；`game.settleMerges()` 焊完先量；每次 draw call 用 `renderBufferDirect` 數，分返去邊個裝飾）：
- 望住一行繁殖機：最低級 317 → 滿級 553 draw call（+236）。多咗嘅主要係 **Godfall 繁殖機：5 部共 186**（焊完仲有 45 件實心 + 50 件半透明 + **86 粒符文 Sprite** + 5 舊 Points）；Starfall 跑步機／學生桌每部 ~26；Godfall 地塊 ~17。
- 望住跑步機嗰邊（向北望）：最低級 1,482 vs 滿級 1,549 —— 呢個方向九成係其他嘢（Hub 牌、樹、動物…），唔關每級裝飾事。
- 場景冇 PointLight 係每級裝飾嘅（全部靠發光物料 + bloom）。

**改咗**（`src/godfall.js`）：
- 🔮 繁殖機 18 粒浮住嘅金色符文（12 粒圍住光環轉 + 6 粒沿光柱升）以前每粒一個 Sprite = 一次 draw call → 而家 6 個符文砌埋一張圖（`runeAtlas`），每部機兩舊 `Points`（`runePoints`），位置／大細／閃喺 GPU 跟時間計（同以前條式一樣），JS 唔使每格郁 18 件。
- 🕯️ 祭壇光柱：冇動物嗰陣透明度 0 都照畫 → 收埋（`column.visible`）。
- **結果**：望住繁殖機 553 → **468** draw call（-15%；Godfall 機 186 → 100）；近望一部機 530 → 440。三角形冇變。
- 相：`docs/pics/lag39-godfall-machines-before.png` / `-after.png`，放大比較 `lag39-godfall-runes-compare.png`（左舊右新；天空顏色唔同係時間唔同）。

**未做**：Starfall 跑步機嘅光暈 Sprite（每部 3–7 粒，唔同貼圖）、Godfall 光柱 + 光芯兩舊可以再合一；Lv18 Alien／Lv19 Shadow Realm／Lv20 Titan Peaks 同繁殖機 Lv6 Meteoric／Lv7 Alien 冇逐個量（本身已經 motionMerge 焊咗，冇 PointLight）。

### Issue #39：🐾 寵物 + 護林員動畫（2026-12-13，小朋友：「make all pets have a custom animation for walking jumps idle animation and stuff include player skins aswell like elephant swings his nose around christmas bros they carry each other to walk etc celestial sunlion turns itself into stars leviathan rex idk and the rest you make it」）
- **共用寵物動畫** `src/petAnim.js`：`buildAnimalModel` 自動包 `attachPetAnim(g)`，所有寵物（連之後新 model）都有。`userData.animate(time, moving, state)`：舊嘅兩個參數照用；`state` = `'idle'`／`'walk'`／`'jump'`（自己彈一下）／`'air'`（主人跳緊：拉長，落地自動壓扁）／`'held'`（抱住：手腳撥下撥下）／`'ride'`（俾人騎：唔做小動作）／`'happy'`；`userData.cheer()` = 開心 1.6 秒（放上地塊自動叫）；測試 `model.userData.playFidget('special')`。
  - 企定：呼吸 + 每 6.5 秒一款小動作（望左望右、彈兩下、扭下扭下、坐低、伸懶腰、轉圈）；行路：跟身形（四腳彈、`hop` 兔仔青蛙、`waddle` 企鵝雪人、`slither` 蛇、`swim` 游、`fly` 飛、`float` 大隻浮住）；跳：蹲 → 拉長 → 壓扁。全部跟時間計（唔使記狀態），只郁 model 最外層（position.y／rotation／scale），**唔會拆焊**（animalMerge 量相對成隻動物）。外層 rotation.order 改咗 `'YXZ'`。
  - model 可以設 `userData.gait`、`userData.fidgets`（小動作 list）、`userData.signature = true`（每 3 格做 1 次 `'special'`，model 自己用 `specialK(info)`／`specialP(info)`）、`userData.specialDur`。
  - animalMerge 試行加咗 160 個 `'probe'` 樣本（輪住做晒小動作／簽名動作／跳／開心），所以簽名動作郁嘅轉軸一開始就知道。
  - 野生動物連影都入唔到畫面就唔郁（`sphereOutOfView`）。
- **簽名動作**：🐘 兩隻大象（行路甩鼻；舉鼻捲起吹喇叭 + 耳仔拍）、🎅 Christmas Bros（行路疊羅漢：一個坐喺另一個頭上，每 10 秒換人，細佬揹大佬會搖）、🌟 Celestial Sunlion（散開做星星 → 頭頂轉圈 → 聚返）、🐲 Yule Leviathan Rex（升高 + S 形游 + 水晶發光吼）、🐼 Giant Panda（瞓側身打滾）、🐋 Royal Skywhale（barrel roll）、🦖 Xenoarch Rex（嗅地 + 噴氣）、🗿 Mountain Titan（捶心口發光）、🐙 Luminous Cthulhu（開翼 + 閃電）、❄️ Glaciernorath（觸手開花 + 霜圈）。相：`docs/pics/anim39-*.png`。
- **護林員**（`src/thirdPerson.js` `applyLocomotion`）：呼吸、企定 3 秒後每 7 秒一款小動作（伸懶腰、換腳企點腳、四圍望、細細跳）、起跳拉長、落地壓扁屈膝（跌得越高壓得越勁）、行路落腳壓扁少少；皮膚性格 `SKIN_STYLE`：雪人／熊貓搖擺、Elf 跳跳紮、盔甲重（落地壓勁啲）、太空人輕飄飄、海盜大搖大擺、忍者輕快。Demonic 拍翼等本身已經有（`demonicRanger.js`、outfit.animate）。
- 效能：79 隻寵物每格 animate 0.49 ms → 0.49 ms（量唔出分別）。
- 未做：其他 Eternal（Aurelion、Astraeus、Luminous God Dragon、Frostfall Phoenix）、潛水寵物冇自己嘅簽名動作（有共用動畫）；animals30（另一個 agent 重做緊）冇改，佢哋用同一個 `animate(t, moving, info)` 就有。

### Issue #39：其餘 30 隻動物重新設計（第 1 階段）（2026-12-13，小朋友：「also make all animals design better they're quite ugly」）
- **做咗**：Biome 4–6（北極、熱帶雨林、高山）全部 30 隻（`src/animals30.js` 重寫）改用頭 20 隻（`animals20v3.js`，Issue #18）嗰種軟軟方塊公仔款：大頭、大眼（眼白 + 眼珠 + 兩粒反光，識眨）、面紅、細笑口，加每隻真實特徵：
  北極熊長頸黑鼻、一角鯨螺旋長牙（一舊 geometry）、白鯨大額頭、環斑海豹背上圈圈、帝企鵝黃色耳仔 + 橙粉紅下嘴、北極狐細耳大毛尾、馴鹿白頸毛 + 鹿角「鏟」、雪鴞黃眼圓面盤毛腳、海象長牙鬚墊、海鸚三色嘴；
  遠東豹梅花斑、蘇門答臘虎間紋 + 面頰毛 + 黑耳背白點、兩種猩猩（蘇門答臘：淺色 + 鬍鬚；婆羅洲：深紅 + 大面頰墊 + 喉囊）、大猩猩銀背 + 高頭頂、爪哇犀（一隻角 + 盔甲皮摺）、蘇門答臘犀（兩隻角 + 毛毛）、中南大羚（長直角 + 白色面紋 + 嗅腺）、穿山甲鱗片、懶猴大眼圈 + 白直紋；
  雪豹梅花圈 + 超長厚尾、眼鏡熊眼鏡紋 + 圍兜、埃塞俄比亞狼（鏽紅 + 白喉 + 長嘴）、侏儒袋貂捲尾、金絲猴藍面朝天鼻、羚牛大鼻 + 彎角、山鼴鼠喇叭鼻（識郁）、麝獠牙 + 大圓耳、南美山貓環紋長尾、火山兔短圓耳。
- **共用工具**：`animals20v3.js` 檔尾 export 咗 `eye`／`blush`／`leg`／`walk`／`bake`／`tailChain`… 俾 animals30 用；animals30 自己有 `quad()`（四腳動物）、`bird3()`、`pinniped()`、`bigCat3()`、`ape3()`、`rhino3()`、`stripeArc()`（貼住圓角身嘅虎紋）、`bodyDot()`（跟住圓角身貼花紋）。
- **動畫**：`animate(t, moving, state)`，`state` 可以冇、可以係字（`'jump'`／`'air'`）或者 petAnim.js 俾嘅 info（睇 `info.jumpK`／`info.state`，`jumpOf()`）；跳 = 腳縮埋、尾翹起、雀拍翼。未加簽名動作（`info.fidget === 'special'`）。轉軸有名（`legFL/legFR/legBL/legBR`、`kneeXX`、`neck`、`head`、`tail0…`、`earL/R`、`eyeL/R`、`wingL/R`、`flipperL/R`、`trunk`、`tusk`、`horn`）。
- **效能**：30 隻加埋 1,848 → **1,109** 件 mesh（最多嗰隻 175 → 54）；`animalMerge` 照焊（焊完每隻 4–6 draw call，同熊貓一樣），變異特效（`addFireAura`）照用。
- **優先次序**：以前 9 隻（Ringed Seal、Beluga、Puffin、Penguin、Pygmy Possum、Arctic Fox、Snowy Owl、Takin、Musk Deer）用 `worstPets.js` 舊款 → `animalModels.js` 而家 `ANIMALS_30` 排喺 `WORST_PETS` 前面（Spideron 照用 worstPets）。Catch & Tame 嘅 Reindeer／Siberian Tiger 借用 Caribou／Sumatran Tiger，所以都一齊變靚。
- 相：`docs/pics/redesign39-before.png` / `redesign39-after.png`。
- **第 2 階段（未做）候選**：🤠 Catch & Tame 30 隻（`rodeoModels.js`，最舊：方塊 + 細眼）、❄️ Tundra 嘅 Mammoth／Tundra Ox（方塊 + 180+ 件）、🎄 Winter 嘅 Darkhowl／Crusabull／Festive Reindeer、⚔️ Celestial 嘅 Marble Lion／Gilded Stag／Halo Lamb、Fuse 嘅 Rhinoblade／Dunkleosteus、Mini-game 嘅 Snowdilo／Taiga Golem；件數好多（效能）：Season 嘅 Luminous Cthulhu 268／Frostfall Phoenix 256、Demonic Lava Cerberus 197／Skeleton Horseman 151、Meteor Cosmic Arcadragon 164。

### Issue #39：動物重新設計第 2 階段（2026-12-13，同一句「make all animals design better they're quite ugly」）
- 共用工具：`animals30.js` 檔尾 export 咗 `quad`／`bird3`／`bigCat3`／`headBox`／`eyes2`／`earPoint`／`bodyStripe`／`legStripes`／`spiralTusk`… 俾其他檔用。
- **🤠 Catch & Tame 26 隻 + 🐎 馬**（`src/rodeoModels.js` 重寫）：新工具 `hoofed()`（有蹄動物：quad + 一節或者幾節斜頸 + 長面 + 尖耳 + 尾，`neckSegs` 做駱駝 S 形頸）、`neckRings`（頸間紋）、`hornCurve`（彎角）。
  斑馬間紋連頸、腳、面；角馬鬍鬚 + 彎角 + 高膊頭；疣豬豬鼻碟 + 彎獠牙 + 肉疣 + 企直尾；駝鳥長頸兩節 + 白翼羽 + 長眼睫毛；長頸鹿斑塊 + 皮角 + 短鬃；河馬大口鼻 + 頭頂眼耳；獅子大鬃毛；獵豹淚痕 + 白尾尖；
  狐獴企定間中**企起身睇水**（以後腳做軸）；兩種駱駝（S 形頸、膝頭繭、垂唇）；耳廓狐超大耳；沙貓打橫闊耳；沙漠龜圓拱殼 + 殼紋（跳 = 縮頭）；毒蜥珠珠花紋 + 吐叉舌；阿拉伯大羚羊黑面紋 + 長直角；旋角羚螺旋角 + X 面紋；
  雪兔黑耳尖 + 雪鞋大腳；赤狐黑襪；灰狼頸毛 + 黃眼；猞猁黑耳毛簇 + 面頰毛；駝鹿掌形鹿角 + 大鼻 + 頸鈴；狼獾淺色帶；棕熊膊頭隆起；美洲野牛大毛膊頭 + 鬍鬚 + 短角。
  - 高度（`userData.height`）同背脊比例差唔多同舊款一樣（rodeo.js 用 `h × info.seat` 擺人），試過 savanna／desert／taiga 套索 → 騎 → 馴服都正常；馬鞍面仲係約 2.2 米（`HORSE_SEAT`）。走鵑長尾設咗 `userData.noSaddle`（騎寵物馬鞍唔會貼喺尾度）。
  - 件數 977 → 1,106（多咗啲係因為大眼；焊完每隻 6 個 draw call，舊款係 5–7）；全部識 `jump`／`air`、焊得、變異特效照用。相：`docs/pics/redesign39b-rodeo-before.png`／`-after.png`。
- **❄️ Tundra Mammoth + Tundra Ox**（`src/tundraPets.js`）：改用 `quad()` 公仔款，以前 100 幾條細毛片（`skirt`）→ 幾嚿大毛團（焊埋）。Mammoth：高圓頭 + 頭頂軟毛、細圓耳、三節長彎象牙、5 節有毛象鼻（粉紅鼻尖）、背上雪、**簽名動作**舉鼻吹喇叭（同大象一樣，`userData.signature`）。Tundra Ox（麝牛）：長毛裙（兩邊各一塊，行路會擺）、淺色「馬鞍」、白襪、頭頂角板向下再向上彎 + 角尖結霜、下巴鬚、照樣呼白氣。`scale`／`height` 冇變。件數 182 → 63、190 → 52。相：`docs/pics/redesign39b-tundra.png`（左舊右新，上前面下側面）。
- **🎄 Festive Reindeer／Darkhowl／Crusabull**（`src/winterPets.js`；`rodeoModels.js` export 咗 `hoofed`／`hornCurve`／`maneRow`／`neckRings` 俾佢用）：服裝同發光位全部保留（紅鼻、掛金鈴鹿角 + 紅絲帶、紅鞍布冬青、頸鈴；騎士盔甲 + 紫色發光邊 + 轉動紅寶石 + 紫煙；十字軍銀頭盔、金胸甲紅十字、紅披風會飄、金護腿紅寶石、金鼻環），只係隻動物變做公仔款（大眼識眨、面紅、真嘅長面／長口鼻）。Darkhowl 企定照樣間中抬頭嗥；Crusabull 長毛 30 條 → 兩邊各一塊會擺嘅毛團。件數 122 → 82、82 → 53、149 → 74。相：`docs/pics/redesign39b-winter.png`（左舊右新）。
- **⚔️ Halo Lamb／Marble Lion／Gilded Stag**（`src/celestialPets.js`）：公仔款 + 保留天界味道（金光環、金蹄、雲石、發光金角、閃粉、`lift` 提亮）。新工具 `swapMats(g, {顏色: 物料})`：quad／hoofed 只收顏色，焊完先將金色、發光位換做金屬／發光物料。Halo Lamb：一嚿嚿羊毛、垂耳、金鈴頸圈；Marble Lion：`bigCat3` 白雲石身 + 一層層金鬃毛 + 金腰帶 + 發金光裂紋 + 金尾毛；Gilded Stag：`hoofed` 白鹿、背上發光白點、金角尖頭鑽石。光環設咗 `noSaddle`。世界大細冇變（Marble Lion 1.62 × 2.1 ≈ 舊嘅 3.4 米）。件數 48 → 39、46 → 47、49 → 46。相：`docs/pics/redesign39b-celestial.png`。
- **Fuse Rhinoblade + 小遊戲 Snowdilo**（`src/fusePets.js`、`src/miniGamePets.js`）：Rhinoblade 改用 `quad` + 公仔犀牛頭（大眼紅色眼珠、面紅、笑口），鋼頭盔、鋼眉、背甲 + 藍光邊 + 尖刺、側甲、兩把藍光刀角照舊；Snowdilo 大眼冰藍眼珠、長尖鼻、殼帶 + 閃冰晶、藍頸巾、環紋尾。件數 73 → 50、38 → 41。相：`docs/pics/redesign39b-fuse-minigame.png`（左舊右新，下面係新嘅側面）。
- **未做**：Dunkleosteus（`fusePets.js`，用 `swimmer`）、Taiga Golem（`miniGamePets.js`，石頭人）；件數多嘅 Luminous Cthulhu／Frostfall Phoenix／Lava Cerberus／Skeleton Horseman／Cosmic Arcadragon 都未郁。
- **2026-12-13 小朋友改主意（12:11Z 留言：「original tundra ox looks better 190 mesh, crusaball the 149mesh, festive reindeer 87 mesh looks better, remove the godfall and starry heights pets」）**：Tundra Ox（190 件）、Crusabull（149 件）、Festive Reindeer（122 件，舊款得一個版本，唔係 87）、Halo Lamb／Marble Lion／Gilded Stag（48／46／49 件）換返**舊款**（由 25f4cd9^／eca0b16^／b232146^ 抄返）；Mammoth 同 Darkhowl 保留公仔款。Starfall 寵物冇改過，唔使還原。「remove」係咪要刪走 Godfall／Starfall 寵物 → 問緊小朋友，未刪。試過 animate 所有狀態、焊（merge）、變異特效、Saddle 都冇 error。相：`docs/pics/revert39-pets.png`（上公仔款、下舊款）。
- **2026-12-13 小朋友答（13:49Z／13:50Z：「delete the godfall and starfall pets」「i need the cute reindeer」）**：① 刪咗 Godfall／Starfall 12 隻寵物（`src/celestialPets.js` 刪咗、`GODFALL_ANIMALS`／`STARFALL_ANIMALS` 冇咗，淨低名單 `REMOVED_CELESTIAL_PETS` 俾搬家用；控制面板 Give 少咗兩組；Index 唔顯示冇寵物嘅生態區）。生態區、Boss（Fallen Archon／Meteor Colossus）、GODFALL／STARFALL 變異、Titan 全部照留。等小朋友揀新寵物之前，野生動物**借用**：⚔️ Godfall → 👑 Enchanted Kingdom 嘅寵物、🌠 Starfall → ❄️ Winter Tundra 嘅寵物（`WILD_POOL_ALIAS`／`wildPetBiomeOf` 喺 `src/data/biomeList.js`；寵物仍然係 Kingdom／Tundra 寵物，錢同圖鑑跟返佢自己；借嗰陣記低 `carrying.fromBiome`，所以 Godfall／Starfall Boss 照追、答錯就跑返嗰個生態區）。舊存檔（`main.js`）：地塊／背包／等緊入機／機入面（機淨低嘅寵物升上去）嘅呢 12 隻全部拎走，退返賣價（60 秒錢 × BIOME_PET_BOOST），彈「🌠 Godfall/Starfall pets were removed: +$X」；快捷欄空格、`indexFound`、`ridePet` 都執返。12-13 Admin Abuse 劇本本身冇用到呢 12 隻（Celestial Sunlion、Gem Dragon 係王國寵物），唔使改。② Festive Reindeer 換返**公仔款**（eca0b16 嗰個）；Tundra Ox、Crusabull 保持舊款。相：`docs/pics/reindeer39.png`。**小朋友下個星期日（2026-12-20）會講 Godfall／Starfall 住咩動物**，到時換走借用嘅寵物（`WILD_POOL_ALIAS`）。

### Issue #39 第 3 階段 A 組：Halloween／Echo／Demonic／Meteor／王國寵物動畫 + 重新設計（2026-12-13，小朋友：「The animals custom animation and the redesign..? Do all of them so I wake up in the morning」）
- **新工具** `src/petMoves.js`：`moves(g, { gait, fidgets, dur, sig, jump })` 包住 model 自己個 animate，`sig(t, k, p)` 每格都叫（k = 簽名動作 0 → 1 → 0，p = 進度；冇做 = 0／-1），`jump(j)` 跳／半空姿勢；`win(p, a, b)`／`ramp(p, a, b)` 時間窗。`halloweenPetModels.js`、`echoPetModels.js` 嘅 `rig()`（demonic／meteor 都用）每格先擺返 root 原位，再收 `sig`／`jump`／`gait`。
- **簽名動作（淨係加動畫，樣冇改，本身已經係大眼公仔款）**：🎃 Halloween 17 隻 —— Whiskers 巫師帽彈起轉三圈、Jesterpop 彈弓拉長轉圈、Candlefang 蠟燭火變大拍翼、Spirit Knight 舉劍敬禮轉身斬、Graveyard Brute 沉落泥再彈出嚟、Ghost Reaper 鬼魂漩渦（轉 + 縮細 + 飄高）、Hooded Gerbil 企起身索索聞、Toadstool 個肚咕咕脹 + 菇帽轉、Patchwork Imp 個頭彈走再接返、Haunted Scorpio 拉尾一刺 + 夾夾、BloodBloom 啊姆咬、Mimic Chest 大開口伸脷再嘭一聲、Crowshade 執翼毛再開翼叫、Hexed Pumpkin 施法（帽飛起轉、火花飛遠）、Werewolf 大嗥、Abomination Kong 捶心口、Voidseer 隻眼睜大 + 光環狂轉；🐕 Echo 4 隻 —— Hollow Bat 打筋斗、Scarecrow 隻烏鴉圍住個頭飛兩圈、Pumpkin Golem 跳起搥地、Soul Phantom 靈魂漩渦；😈 Demonic 7 隻 —— Imp 後空翻、Toro 扒地低頭衝、Demonic Whale 翻身噴火、Skeleton Horseman 馬企起身舉槍、Lava Cerberus 三個頭輪流嗥、Lava Bloom 花瓣狂轉、Pumpkgrim 轉鐮刀；☄️ Meteor 6 隻 —— Meteoric Soul 彗星轉、Meteor Elephant 舉鼻吹喇叭、Walrus 拍鰭、Golem Bros 大佬托細佬上膊頭、Meteor Dragon／Cosmic Arcadragon 噴冰火（`dragonRig` 加咗 `breath`，平時縮到冇）。全部有跳姿勢（腳縮埋／翼張開）。相：`docs/pics/anim39c-halloween-meteor.png`。
- 試過（無頭瀏覽器）：每隻 idle/walk/jump/air/held/ride/happy/probe + `playFidget('special')` 冇 error、焊（merge）得、5 款變異特效、Saddle。
- **👑 王國 5 隻重新設計**（`src/kingdomPets.js` 重寫，用 animals30 嘅 `quad()`／`headBox`／`eyes2`…）：方塊款 → 公仔款（大眼識眨、面紅、笑口），保留小朋友張圖（Issue #5）嘅特徵同顏色：Kitsune 7 條尾扇 + 粉紅符文（簽名：七條尾轉成風車）、Gem Dragon 冰晶翼 + 深藍胸甲藍 V + 水晶角（照樣飛，`flying = false` 落地收翼；簽名：噴冰）、Dreadscale 尖刺頭冠 + 霓虹綠盔甲帶（簽名：頭冠張開咆哮，新加 `jaw`）、Uncoiled Armadillo 拱形盔甲 + 橙刺 + 燈塔（燈塔擺前咗 + `noSaddle`，馬鞍喺後面；簽名：捲埋做波轆一個圈）、Citadel Snail 殼頂城堡 + 眼柄大眼 + 粉紅黏液（簽名：縮入殼再彈出嚟）。件數 84/112/76/173/73 → 72/53/52/58/36。世界大細差唔多（scale 2.1／2.0／1.6／1.75／1.3）。相：`docs/pics/redesign39c-kingdom.png`（上舊、中新、下簽名動作）。
- **🐙 Octophant**（`src/enchantedModels.js`）：改用頭 20 隻大笨象（`elephant3`）嗰種公仔款（大圓頭、藍綠色發光大眼、面紅、大耳粉紅耳窩），保留深海藍身 + 藍綠肚、發光斑點、象鼻分 4 條觸手、下巴同肚底短觸手、額頭金牌 + 轉緊嘅符文、背上珊瑚水晶。件數 310 → 95。簽名：舉高象鼻、4 條觸手好似花咁張開擺擺、大耳拍拍、符文狂轉。**👼 Isotope Angel**（`src/isotopeAngel.js`）：方塊人 → 公仔天使（大圓頭、薄荷綠發光大眼、鬆毛金髮、鐘形長袍、圓羽毛翼），原子核、光環、電子軌道、閃光照留；件數 119 → 49；簽名：「祝福」開翼舉手飄高轉一圈、光環變大。王國 Parkour 頂嗰隻大天使都係用同一個 model。相：`docs/pics/redesign39c-octophant-angel.png`。
- **🐉 Luminous God Dragon**（`src/luminousDragon.js`）：樣冇改（唔係方塊醜款），加簽名動作：成條龍喺天上打一個大圓圈、頭追住條尾轉 1 圈半，新月變大、閃電多啲；`gait: 'float'`（唔彈）。相：`docs/pics/anim39c-god-dragon.png`。Royal Skywhale／Celestial Sunlion 本身已經有簽名動作（Issue #39 第 1 輪），冇郁。
- **😈 Toro／Skeleton Horseman／Lava Cerberus**（`src/demonicPetModels.js`）：方塊身 → 公仔款（Toro、Cerberus 用 `quad()`，Horseman 匹馬用 rodeoModels 嘅 `hoofed()` + 大頭公仔骷髏騎士）。特徵照留：熔岩裂紋、發光蹄、背脊一排火、火尾、Toro 奶白大角 + 金鼻環 + 鼻孔噴煙；Cerberus 三個頭（金色尖刺頸圈、細角、紅尖耳、伸脷）；Horseman 火鬃火尾、紅鞍金邊、紅胸甲、披風、細角頭盔火羽、有火旗嘅長槍。件數 87/151/197 → 64/92/117（draw call 37/53/53 → 23/36/34）。相：`docs/pics/redesign39c-demonic.png`。
- **方向修正**：轉軸 `rotation.x` 正數 = 頭向上望（面向 -z）。Werewolf 本身個「嗥」以前其實係望落地，改返向上；Cerberus、Dreadscale、Kitsune、Gem Dragon、Meteor 龍、Walrus、Elephant、Whiskers、Jesterpop、Candlefang、天使嘅抬頭都改啱咗；Toro 低頭、Crowshade 執翼毛、BloodBloom 向前伸都改啱。
- **☄️ Meteor Elephant／Meteor Dragon／Cosmic Arcadragon**（`src/meteorPetModels.js`）：Meteor Elephant 改用頭 20 隻大笨象嗰種公仔款（深藍隕石皮、發光藍裂紋、背上水晶、水晶象牙、發光鼻尖；中間水晶 `noSaddle`），91 → 52 件；`dragonRig()` 改做公仔龍（大圓頭、發光大眼識眨、面紅、圓身、粗尾，水晶背脊、星星、翼、彗星尾火照留），兩隻龍 118／168 → 72／79 件，皇冠、符文圈、星球照用。相：`docs/pics/redesign39c-meteor.png`。
- **🌟 Celestial Sunlion**（`src/enchantedModels.js`）：方塊獅子（229 件）→ 公仔款（animals30 `bigCat3`：大頭、發光橙色大眼識眨、面紅、鬚），保留小朋友揀嘅樣：三層紫水晶花瓣鬃毛（放大 1.3 倍）+ 金色太陽光芒 + 金光環、額頭金框紫水晶冠、背上紫水晶鞍（金邊、細水晶、金星；細水晶 `noSaddle`）、身兩邊金星、金色大腳掌白爪、尾尖紫水晶毛 + 發光金星。76 件。簽名動作「變星星」照舊（星星位置跟新大細，隻獅子喺 `g` 入面另一個 group 縮放）。相：`docs/pics/redesign39c-sunlion.png`。

### Issue #39：第 3 輪 C 組 —— 潛水／Bounty／Fuse 寵物 + Eternal 動畫 + 護林員皮膚性格（2026-12-13，小朋友：「Do all of them so I wake up in the morning」）
- **🌊 潛水 12 隻**（`src/dimension/dive/divePets.js`）：本身已經係大眼款，所以主要加動畫；`floater()` 而家將 petAnim 嘅 info 傳俾每隻（`anims(t, moving, info)`），全部 `signature`。簽名動作：Fisch 翻跟斗吹泡泡、Candy Cane Shrimp 尾一拍彈開、Jingle Jellyfish 大脈衝 + 鈴鐺狂搖 + 轉圈、Gingerbread Crab 舉鉗咔咔打橫跳舞、Elf Seal Pup 打滾再拍鰭、Ornament Pufferfish 脹到好大轉圈「噗」返、Snowflake Seahorse 雪花冠狂轉彈跳、Present Turtle 縮入禮物殼蝴蝶結轉兩轉、Wreath Octopus 八爪張開做星星轉圈、Frosty Narwhal Calf 陀螺咁打兩轉冰牙發光、Aurora Manta 後空翻、Abyssal Icejaw 捲身抬頭吼。整靚咗：水母個面推出傘面（以前眼一半埋咗）、觸手少啲件（95 → 68）；薑餅蟹大眼 + 高殼；魔鬼魚加咗個圓面、大眼、頭頂小星；八爪魚 165 → 111 件；Icejaw 身 11 → 9 節（樣冇改，係小朋友張圖嘅「型」款）。
- **💥 Bounty 4 隻** 搬咗去新檔 `src/dimension/bunkerHunt/bountyPets.js`（`rewardModels.js` 嘅 `BOUNTY_MODELS` import 佢；舊方塊款刪咗），全部 `quad()` 公仔款 + 記號色 `swapMats` 換發光物料：#102（藍色冰龍長毛象 BB，簽名：拍翼飛起噴冰霧）、The Abomination（簽名：後腳企起身舉鼻再踏地，冰晶爆光）、Hydra Aurora（五條頸 + 五個公仔龍頭，簽名：五個頭輪住仰天吼；眼唔眨 = 少 draw call）、Yeti Duke（企住行，`gait 'waddle'`，簽名：舉高權杖 + 揮手）。件數 121/196/281/142 → 77/62/112/67，世界高度差唔多。
- **🧬 Fuse**（`src/fusePets.js`）：Dunkleosteus、Puffaball、Endangered Combination 重做公仔款（29／29／63 件）；Rhinoblade 樣冇改，加簽名動作（扒地 → 垂頭 → 刀角爆光衝前）。Fuse 個 Spideron 以前冇用到（`WORST_PETS` 排前面），而家直接借 `worstPets.js` 嗰隻。
- **🕷️ Spideron**（`src/worstPets.js`）：公仔款（毛毛大頭、兩隻大紫眼 + 四粒發光細眼、面紅、毛毛大肚），簽名動作 = 孔雀蜘蛛舞（舉前腳揮、個肚翹起擺）。
- **Eternal 淨係動畫**：Xenoarch Rex／Yule Leviathan Rex／Mountain Titan 本身有簽名動作，加咗跳（腳縮、手舉）同開心（Titan 萬歲、Yule 揮手、Rex 張口笑）。Frostfall Phoenix 喺 `seasonPets.js`（另一組）。
- **🧍 護林員皮膚性格**（`src/thirdPerson.js` `SKIN_STYLE`）：每款皮膚（除咗 Tamer = 本身企定吹笛）都有 `emote` 招牌動作：企定 3 秒後第一個小動作就係佢，之後每 3 個一次（`EMOTE_DUR` 2.6 秒，淨係郁手腳頭身，冇新零件）。例如 Classic 揮手、Knight 敬禮、Golden 谷肌、Rainbow 轉圈、Pirate 望遠鏡、Wizard 施法、Dragon 扮爪吼、Ice 震、Lava 踩地、Galaxy 望星、Cosmic 叉腰、Ninja 蹲低交叉手、Cyber 「閃」、Elf 跳舞、Snowman 大搖、Present 搖禮物、2026 歡呼、Bounty 拔槍指、Rune Smith 打鐵、Rune Knight 舉劍、Core Bot 機械人舞、Demonic 奸笑。冇行路款嘅都加咗（Golden／Tamer／Frostfall 大搖大擺、Dragon／Lava 重、Ice 輕快、Wizard 飄）。
- 試過：每隻 animate 所有狀態（idle／walk／jump／air／held／ride／happy／probe）冇 error、焊（merge）、5 款變異特效、Saddle。相：`docs/pics/redesign39c-dive.png`、`redesign39c-bounty.png`、`redesign39c-fuse.png`（上舊、中新、下簽名動作）、`anim39c-rangers.png`（護林員招牌動作）。

### Issue #39：第 3 輪 B 組 —— 冬天／聖誕／Tundra／Season 寵物動畫 + 重新設計（2026-12-13，小朋友：「Do all of them so I wake up in the morning」）
- **新工具** `src/petKit39.js`：`liveEyes(head, dx, y, z, size, opts)`（同 `cuteEyes` 一樣參數，但係起立體識眨眼大眼 `eyeL/eyeR`，`userData.anim = true` 唔俾 santaPets 嘅 bake 焊埋）、`blink(eyes, t, off)`、`sig(info)`／`sp(info)`（簽名動作 0→1→0／進度）、`jumpK(info)`、`bump(k, a, b)`、`puffs(...)`（噴氣／噴冰／雪花：幾粒發光波波，`userData.keep` 唔俾 bake 焊）。
- **重新設計（公仔款，保留服裝、發光位、大細）**：Frost Leopardess、The Golden Tyrant（`bigCat3` + 皇冠／金甲／紅寶石）、Gingerbread Pup、Snow Fox（`quad`）、Arctic Fox Kit（`quad`）、Frost Lynx（`bigCat3`：耳尖黑毛、鬢毛、短尾）、Taiga Golem（圓石身 + 大頭大眼 + 跺腳衝擊波）。Frost Leopardess 130 → 63 件、Golden Tyrant 109 → 64、Frost Lynx 85 → 43、Yeti Cub 125 → 104。
- **換做識眨眼大眼**：Santa、Jokur、Mystaroo、Elf Hamster、Nutcracker Penguin、3 隻聖誕老鼠、Santa's Track 20 隻、Penguin Chick、Snowball Seal、Yeti Cub、Flurry Hare、Decorator Santa、Reindeero、Humpyeti。
- **樣唔變、淨係加動畫**：Festive Reindeer、Darkhowl、Crusabull、Tundra Ox、Mammoth、Frostwing Owl、Snowy Wyvern、Glacier Emperor、Glacierhorn Rhino、Glaciernorath、Luminous Cthulhu（v3，本身有開翼閃電）、Frostfall Phoenix、Snowdilo、Christmas Bros、Good Snowman。
- **簽名動作**（每隻一個，`userData.signature = true`）：Santa「Ho ho ho」揼肚笑、Jokur 側手翻、Mystaroo 施法、Darkhowl 坐低嗥、Crusabull／Tundra Ox／Glacierhorn Rhino 刨地噴氣、Festive Reindeer 紅鼻閃 + 甩鈴 + 踢腳、Leopardess 伏低撲 + 噴霜、Tyrant 企起身吼、Pup 伏低玩 + 追尾、Snow Fox 跳起插落雪、Elf Hamster／Elf Otter 拋禮物、Nutcracker 企鵝／熊 踏步敬禮、老鼠企起身嗅 + 洗面、Penguin Chick／Glacier Emperor 肚皮滑雪、Arctic Fox Kit 追尾轉到暈、Snowball Seal 肚皮轉圈拍手、Frost Lynx 坐低舔掌、Yeti Cub 掟雪球、Frostfall Phoenix 冰之新星、Flurry Hare 拍地轉身跳、Frostwing Owl／Snowglobe Owl 個頭轉一圈、Snowy Wyvern 噴冰、Humpyeti 跳出雪（breach）、Decorator Santa 舉星轉圈、Reindeero 企起身 + Santa 舉手、Snowdilo 縮做雪球碌、Taiga Golem 跺腳、Good Snowman 除帽打招呼；Santa's Track 20 隻各有一個（貓踩奶打喊露、倉鼠打筋斗、刺蝟碌、兔仔 binky、孔雀開屏、獨角鯨 barrel roll、天鵝鞠躬、駝鹿大叫、鳳凰飛高轉圈、Yule 猛獁吹喇叭…）。跳嗰陣腳縮埋／手舉高。
- 試過（無頭瀏覽器）：每隻 idle/walk/jump/air/held/ride/happy/probe + `playFidget('special')` 冇 error、焊（merge）得、變異特效（frozen、fire+starfall）、寵物皮膚。相（上舊下新）：`docs/pics/redesign39c-winter.png`、`-santa.png`、`-season.png`、`-minigame.png`；動作：`-tundra.png`、`-minigame-moves.png`。
- 注意（舊問題，唔係今次整嘅）：所有寵物套 Frost 皮膚會焊唔到（`mergeWhy: 'nothing'`）；變異特效之後再套 Neon 皮膚 `uberOk` 會出 error（測試次序先會，Panda 都一樣）。

### Issue #39（2026-12-14）：9 隻寵物用返舊樣（小朋友：「Some don't need the cute version …」「The old celestial sun lion looks better but the jaw animation is flipped」）
- 用返公仔款之前嘅舊樣，**簽名動作／跳照留**（舊 model 嘅轉軸 + `petMoves.js` `moves()`）：The Golden Tyrant（`winterPets.js`，企起身大吼，加咗一塊向下開嘅下巴）、Taiga Golem（`miniGamePets.js`，跺腳衝擊波）、Puffaball（`fusePets.js`，脹大轉圈）、Spideron（`worstPets.js`，孔雀蜘蛛舞）、Celestial Sunlion（`enchantedModels.js`，變星星）。
- Bounty 4 隻（Hydra Aurora 五個頭輪住吼、Experiment #102 拍翼飛起噴冰霧、Yeti Duke 舉權杖揮手、The Abomination 企起身踏地）：舊 builder 喺新檔 `src/dimension/bunkerHunt/bountyPetsOld.js`，`BOUNTY_MODELS` 指返去；公仔款 `bountyPets.js` 留低冇用。
- Sunlion 下巴：以前 `jaw.rotation.x = 0.25 + roar*0.55` 令下巴向上撞入個頭 → 改 `0.25 - roar*0.75`（向下開）。Golden Tyrant 舊 idle「抬頭」符號都反咗，順手改正。
- 大細同舊款一樣；試過 idle/walk/jump/air/held/ride/happy/probe + 簽名動作冇 error，焊（mergeAnimal）、火變異、馬鞍都得。相：`docs/pics/revert39d.png`（左：公仔款；之後：舊樣、簽名動作 45%／75%、跳；最底 Sunlion 下巴閂／開）。

### Issue #39（2026-12-14）：其餘生態區動物簽名動作（小朋友答「are there still more pets?」：「The rest of the biome pets」）
- 新檔 `src/biomeMoves.js`：`biomeMoves(名, model)`，`animals20v3.js` 嘅 `ANIMALS_20` 同 `animals30.js` 嘅 `ANIMALS_30` 自動包住（`withMoves`）。做法：用名搵轉軸（`body`、`neck`、`head`、`legFL…`、`kneeFL…`、`tail0…`、`earL/R`、`wingL/R` + `wingL_a/_b`（收翼關節）、`flipperL/R`、`torso`、`crest`、`tongue`、`snout`…），每格「擺返原位 → model 自己個 animate → 用 += 加簽名動作」，所以 model 有寫嘅轉軸照郁、冇寫嘅唔會越加越多；郁嘅全部係轉軸 → 焊（merge）照郁。頭 20 隻同 sleek（`animals20.js`）啲轉軸加咗名（樣、動畫冇改）。
- **47 隻**（熊貓、兩隻大象本身已經有）：🦏 黑犀牛刨地低頭衝前挑角、🦝 小熊貓企高高舉手、🦓 霍加狓伸藍色長脷舔、🐟 魔鬼魚後空翻、🦈 錘頭鯊左右掃錘頭再急轉圈、🐋 藍鯨浮上嚟噴水柱（新加小水柱轉軸 `spout`，平時縮到冇）+ 尾拍水、🐬 小頭鼠海豚跳出水、🐢 海龜大力撥鰭升高轉圈、🦈 鯨鯊企直身濾食、🧜 儒艮低頭食海草；
  🦜 雀：Spix's Macaw 點頭跳舞、菲律賓鷹開大翼豎毛冠仰頭叫、鴞鸚鵡脹心口「Boom」、紫藍金剛鸚鵡舉腳揸果仁咬、太陽鸚哥拍翼彈彈下擰頭、加州神鷲開翼曬太陽、長冠八哥豎冠鞠躬（飛緊嘅時候全部做 barrel roll）；
  ❄️ 北極熊企起身張手吼、一角鯨好似鑽咁轉兩圈、白鯨點頭擰頭打側身 + 噴水、環斑海豹反肚拍手、帝企鵝肚皮滑雪、北極狐跳起插頭落雪（捉老鼠）、馴鹿甩鹿角跺腳、雪鴞個頭轉一圈、海象撐起身甩牙叫、海鸚狂拍翼彈；
  🌴 遠東豹企起身磨爪、蘇門答臘虎伏低扭屁股飛撲落地吼、蘇門答臘猩猩坐直甩兩條長手打圈、婆羅洲猩猩手放嘴邊 long call、大猩猩捶心口、爪哇犀瞓低泥漿左右碌、蘇門答臘犀（有毛）好似狗咁甩水、中南大羚低頭擺長角跳一下、穿山甲捲埋做波向前碌、懶猴慢慢舉高雙手（防衛姿勢）；
  🏔️ 雪豹跳起條長尾捲圈、眼鏡熊坐低兩手輪流食嘢、埃塞俄比亞狼坐低仰頭嗥、侏儒袋貂捲埋瞓（冬眠）再伸懶腰、川金絲猴企起身跳舉手、羚牛後腳企起身食高處葉、比利牛斯山鼴插頭落水喇叭鼻狂郁再打乞嗤、麝硬腳彈跳（pronk）、南美山貓坐低撥「蝴蝶」、火山兔 binky 扭身踢腳（`gait: 'hop'`）。大隻嘅（犀牛、鯨、北極熊、大猩猩、羚牛…）`fidgets` 冇轉圈／彈跳。
- 借用呢啲 model 嘅 Catch & Tame 動物（African Elephant、Rhino、Siberian Tiger、Reindeer）都一齊有簽名動作。
- **冇改樣**：睇過全部生態區動物（`docs/pics/anim39e-biome-all.png`），Biome 1–6 已經係公仔款；王國 8 隻、Halloween 17 隻、Tundra 9 隻本身已經有簽名動作（第 3 輪 A／B 組），冇郁；9 隻用返舊樣嘅（Golden Tyrant、Sunlion…）冇郁。
- 相：`docs/pics/anim39e-biome-moves-1.png`（Biome 1–3）、`-2.png`（Biome 4–6），每隻簽名動作做到一半。

### Issue #39：🐾 寵物動作 v2 + ✨ 寵物特效（2026-12-14，小朋友：「And make the movement animation like beta d like better and add vfx to pets」）
- **動作 v2**（`src/petAnim.js`，所有寵物自動有，冇改任何寵物個樣）：
  - 起步／停低唔再「啪」一聲：行路幅度慢慢升（`MOVE_UP` 5.5/秒）、慢慢跌（`MOVE_DOWN` 3.2/秒），俾 model 手腳嘅 `moving` 都係平滑咗嘅數；加速向前傾、急停向後仰。
  - 轉身唔再瞬間：外層「轉身遲少少」（`YAW_FOLLOW`，睇 model 同佢 parent 嘅 rotation.y；Hub 寵物、野生動物揀新目標嗰下都會順住轉），轉彎時個身向內側傾。身傾用彈簧（欠阻尼 → 少少過頭再定返 = follow-through）。尾巴／耳仔冇統一命名嘅轉軸，所以跟住擺做喺外層。
  - 行路點頭跟腳步、落腳「頓」一頓（有重量）；企鵝擰腰；游水 S 形頭先身後。
  - 落地（主人跳完 `'air'` → 落地、`'jump'` 尾段）：壓扁 → 彈高少少 → 定（`landCurve`），喺半空越耐壓得越勁。
  - 企定：好慢嘅重心左右移 + 頭微微擺（兩個唔同步嘅慢 sin，唔會震）；新小動作 `'sniff'`（低頭嗅地）、`'shake'`（甩身）。小動作開始行就淡出（`fw` 權重），唔會一下斷；飛 ↔ 行（`ud.flying` 變）0.35 秒交叉淡入。
  - 時間跳（第一次、好遠返嚟、Index 預覽、時間倒返轉、一格 > 0.25 秒）= 即刻到位，唔會慢慢追。
- **特效** 新檔 `src/petVfx.js`（petAnim 有事件就叫 `petFx(g, 事件, A)`）：
  - 👣 行路落腳細塵（12 月 Hub／雪原／北極 = 雪）、起跳 + 落地一圈塵（跳得勁仲有地上圈）、兔仔跳跳落地塵
  - ✨ 簽名動作：一開始閃光星星爆開 + 擴散光圈，之後跟住隻寵物嘅發光圈（一閃一閃）+ 一路有細星星
  - 💖 開心／`cheer()`（放上地塊、加變異）：心心 + 星星
  - 💧 游水寵物：水圈 + 水點；🪶 飛：身邊風絲；🌟 Legendary／Mythic／Eternal：身邊間中閃一閃（`userData.petRarity`，hub.js／animals.js 設）
  - 做法：全部粒子一個 `THREE.Points` + 地上圈一個 `InstancedMesh` = 最多 **+2 draw call**（冇粒子 = 0）；一張 canvas 圖集（8 款）；預乘 alpha（同一個 draw call 有加光嘅閃光同普通嘅塵）；粒子池 700 粒 / 40 個圈，死咗用最尾嗰粒補位，冇每格新物件。
  - 唔出特效：唔喺主場景（試行模型、Index／縮圖）、自己或者上面收埋咗（H 掣 `petsHidden`）、畫面外、離鏡頭太遠（高 46 / 中 38 / 低 26 米）、喺其他地方（`hubElsewhere()`、Hub 唔畫嗰陣全部清走）、抱住、暫停時唔郁。
  - 畫質：最低（手機預設）= 冇；低 = 一半；中 = 0.8；手機再 ×0.45。⚙️ Settings 新開關「🐾 Pet Effects」（localStorage `animal-rescue-petfx`）。
- 效能（無頭 Chromium，40 隻寵物，同一部機）：animate 每格 0.297 → 0.322 ms（包埋特效事件）；`updatePetVfx` 最壞（700 粒 + 40 圈全滿）0.027 ms；最低畫質 0 粒子。
- 測試：`game.petVfx()`（粒子數、畫質）、`game.petVfxGround('dust'|'snow'|null)`、`model.userData.playFidget('special')`、`model.userData.cheer()`。相：`docs/pics/vfx39-walk.png`、`-happy-jump.png`、`-signature.png`、`-landing.png`。

### Issue #39：✨ Eternal 專屬特效（2026-12-14，小朋友：「in the vfxs the eternals gets custom ones, glaciernorath has blue frost aurora around it when it roars and when idle the blue aura swirls around it」）
- 每隻 **Eternal** 寵物（16 隻）有自己一套特效：**平時**身邊有光環／粒子一路轉（企定、行路、抱住都有）；**簽名動作（吼）**時：爆開 + 地上衝擊波 + 一幅北極光幕包住佢。冇簽名動作嘅 Eternal：開心（`cheer()`）就吼一次（而家 16 隻全部有簽名動作）。
- ❄️ **Glaciernorath**（跟小朋友講）：平時藍色光環 + 藍色閃粒／雪花龍捲風咁轉上去；吼：藍綠 → 藍 → 紫北極光幕 + 冰霜雪花爆開 + 雪花跌落嚟。
- 其他：🐋 Royal Skywhale 金色雲絲 + 金閃；🌌 Cosmic Arcadragon 銀河星星圍住轉 + 紫粉旋渦；🦣 Grand Yule Mammoth 雪花 + 聖誕燈泡（紅綠金藍）轉圈；🎃 Voidseer Pumpkin 紫色虛空煙 + 浮眼；🦁 The Golden Tyrant 金色火星升起；🌲 Taiga Golem 浮石轉圈 + 樹葉跌；🦖 Xenoarch Rex 綠色電流；🐲 Yule Leviathan Rex 冰晶轉圈 + 北極光環；🐉 Abyssal Icejaw 深海泡泡 + 螢光；🐙 Luminous Cthulhu 閃電；🦅 Frostfall Phoenix 冰火羽毛；🐉 Luminous God Dragon 聖光金球 + 星星 + 金色旋渦；🦣 The Abomination 藍冰晶 + 冷霧；🐉 Hydra Aurora 五色北極光；👑 Yeti Duke 雪 + 金皇冠閃星。新 Eternal（唔喺表）自動用預設青色旋渦（`ETERNAL_VFX_DEFAULT`）。
- **數據表** `src/data/eternalVfx.js`（小朋友可以改顏色）：每隻 `aura`（幾層：`style` swirl／orbit／rise／fall／crackle／drift、`shapes`、`colors`、`amount`、`size`、`glow`）、`band`（平時光環：顏色、`alpha`、`twist` 0 = 光幕／>0 = 旋渦）、`roar`（`burst`、`ring`、`aurora`、`during`）。
- 做法（`src/petVfx.js`）：
  - 圖集 4×2 → 4×4，加 8 款：雪花、羽毛、葉、石、眼、泡泡、閃電、光球。
  - 粒子可以「黐」住隻寵物（anchor，最多 48 個）：用極坐標（半徑、角度、角速度）跟佢郁，佢行／飛都唔會甩低；佢唔見咗（收埋、離開場景、畫面外好耐）粒子即刻收。粒子池 700 → 1000。
  - 北極光幕／光環：一個開口圓筒 `InstancedMesh`（最多 16 個，shader 畫光幕摺、直光絲、旋渦光帶），加光 + 遮少少背景（白雪地日頭都見到顏色）。寵物特效總共最多 **3 個 draw call**（粒子 + 地上圈 + 光幕）。
  - `petAnim.js`：每 0.15 秒叫 `petFx(g, AURA, A)`（`eternalFxOf` 記低喺 A，名／稀有度變咗先再搵）；抱住都叫，但抱住唔畫光環（第一身就喺鏡頭前面）。
  - 跟返原本規矩：最低畫質 = 冇；低 = 粒子一半 + 冇平時光環（吼先有光幕）；手機 ×0.45 + 冇平時光環；⚙️「🐾 Pet Effects」閂咗 = 冇；收埋／畫面外／太遠／去咗其他地方 = 冇。
- 效能（無頭 Chromium swiftshader，16 隻 Eternal 全部放地塊，240 格平均）：`updatePetVfx` 0.001 → **0.041 ms/格**（平時）、**0.051 ms/格**（16 隻一齊吼）；寵物 animate 冇明顯分別（0.40–0.50 ms，雜訊）；粒子平時 ~540–730 粒、一齊吼頂到上限 1000。
- 測試：`game.petVfx()`（多咗 `bands`、`anchors`）、`model.userData.playFidget('special')`。相：`docs/pics/vfx39e-glaciernorath-idle.png`、`vfx39e-glaciernorath-roar.png`、`vfx39e-eternals-sheet.png`（其餘 15 隻，平時／吼）、`vfx39e-all-eternals.png`（16 隻一齊）。

### Issue #39：🎬 控制面板 Cutscenes 分頁（2026-12-15，小朋友：「give cutscenes in AP」，AP = ADMIN PANEL）
- 🔐 控制面板新分頁 **🎬 Cutscenes**（喺 🎉 Events 後面）：遊戲所有短片分 6 組（🌟 Story、📣 Announcements、🎉 Events and secrets、📢 Admin Abuse、✨ Pet effects、🚪 Only in other worlds），每段一張卡：emoji + 名 + 一句講咩 + ▶️ Play。搜尋（🔍）搵得到（`cutscene`／`movie`）。舊 Events 入面嗰組 🎬 Cutscenes 搬咗入嚟（✔ Seen、🔄 Mark all as not seen 照舊）。
- 播 = **預覽**（`src/cutsceneGallery.js`）：播之前影低成個 `state`，播完逐格還原（喺原本 object 入面改，唔斷 reference）→ 唔改進度、唔俾獎；擺返原位（位置、高度、鏡頭方向）；先閂面板；照舊撳掣／滑鼠／⏭ 跳過。
- 清單喺 `main.js`（`gallery.add(...)`）：開場片（`intro` 改咗 `let`，重播 = 新 `createIntro`）、第一隻寵物出世、實驗室開閘（未開過閘：播完 `closeParkGate()` 鎖返）、實驗室 Boss 結局／爆炸逃走／秘密沙灘結局／THE COLLAB（要打贏實驗室 Boss）、5 段公告片（`cutscenes.preview(id, done)`）、Eclipse、Catch & Tame、Cosmic Arcadragon（`meteorShop.preview`）、Yeti 大戰 Mammoth（`yetiQuest.replay`，要放咗 Yeti）、Fusion Xenoarch Rex（`fusion.preview`，假寵物）、Evil Snowman（`snowBoss.previewIntro`）、Krampus 出世、Ice Forge 導賞、AA 劇本 5 段（`aaStory.preview('collapse'|'forge'|'krampus'|'talk'|'reveal', done)`，唔改 `state.aa.story`）、變異 Shard／TIME／馬鞍動畫。
- 🚪 灰色（唔預覽，寫咗原因）：Krampus' Dimension 入面嘅（傳送門、Gunner／Dr Toxin、Wilderness、秘密 Fusion 房 —— 自己一個 scene）、Halloween Shard 傳送門（要真寵物 + 會俾變異）、Titan Peaks（係活動唔係短片）。
- 🎅 Santa Parade 預覽：片完即刻 `winter.parade.stop()` 收返嗰場假 Parade（禮物唔會留喺地上）。測試：`game.gallery.play(id)`、`game.gallery.list()`。相：`docs/pics/admin39-cutscenes.png`。

## Issue #41：🐉 Dragon update 第 1 部分（Village Trade）
小朋友（#41，2026-12-19）：「you can trade with different types of villagers like the golem villager that trades new golems like rex of ruins, sky emperor, shadow swight, and more with different types of variation and a new rune called rune of the wild it makes the golems look like buffed and having different types of rune combined, the warden trader which trades new gears to help with the bunkers like better signaler or a better shovel, the pet seller sells pets, and idk」
- ⏰ **時間**（我揀，`src/data/villageTrade.js`）：每個鐘 **:05–:20**（真實時間）。避開 Santa Parade :00/:30、Bunker 重設 :00/:30、Jolly Train :25–:50、Reaper :30–:40、Rune Sky :50–:55。商隊由東邊森林拖住雪橇行入 Snowy Village（9 秒）→ 4 個攤位由地面彈起 → :20 收檔、攤位縮返落地、行返出去。開檔有大字 + 聲；Dimension HUD 左上角倒數（「🛒 Village Trade in mm:ss」／「OPEN mm:ss」）；市集前面大牌每秒更新「Opens in mm:ss」／「Open! mm:ss left」。
- 📍 **市集**：Gunner 屋同月台中間（以前留俾 Forger 嘅空地，`MARKET` 喺 `src/dimension/shape.js`）：石仔地台、由大街行過去嘅路、木欄、4 盞燈、4 個木台（冇開都見到）。
- 💬 撳 E 同商人傾偈（Dimension 嘅泡泡，同 Rud／Gunner 一樣）→ 面板（深藍磨砂玻璃，手機全畫面）。每個鐘貨唔同（seed = 日期 + 鐘點），每樣有限購（每人每個鐘）。
- 🗿 **Golem Villager**（石頭人商人，背囊裝滿發光符文水晶）：每個鐘 3 隻新 Golem（每隻限 1）+ 🌿 Rune of the Wild（每個鐘限 3）+ 「🌿 Make WILD」。
  - 6 個新 Golem 樣 × 3 種符文顏色 = 18 隻（`TRADE_GOLEMS`）：🦖 Rex of Ruins（💰 money）、👑 Sky Emperor（🍀 luck）、👻 Shadow Swight（👟 speed，友善嘅斗篷影子）、🛡️ Frost Warden（🏃 treadmill）、🌋 Ember Colossus（💗 Happy Machine）、🐍 Crystal Serpent（🔮 runes）。加成 = `TRADE_GOLEM_POWER[符文] × 樣嘅 power`（例如 Clay Rex 23%、Icy Rex 34%）。價錢 = 樣嘅 ⚡💾（140–180 ⚡ + 90–130 💾）+ 5–10 粒主符文。
  - 🌿 **Rune of the Wild**：70 ⚡ + 45 💾 + 3 🪵 + 2 🟠 一粒；Rune Sky 執符文有 3% 送一粒（`WILD_SKY_CHANCE`）。用 3 🌿 + 6 粒 Golem 自己嘅主符文 → Golem 變 **WILD**：大 1.22 倍、青苔藤蔓纏身、膊頭／頭頂青苔、葉仔皇冠 + 5 色小花、心口 5 粒唔同顏色發光符文石（🪵🟠⚙️🧱🧊 夾埋）+ 🌿、背脊 5 色符文紋、腳下綠光；加成 × 1.75（`WILD_BOOST_MULT`）。Forge 嗰 50 隻都變得。
- 🛡️ **Warden Trader**（冰甲守衛）：永久升級（要先見過 Gunner）。📡 Warden Signaler（150 ⚡ 60 💾：range 240 m）→ 🧭 Aurora Tracker（420 ⚡ 200 💾 2 🧊：300 m + **箭咀指住最近嘅 Bunker**）→ 👁️ Warden's Eye（900 ⚡ 450 💾 1 🌿：380 m + 箭咀 + 米數）。🪏 Steel Spade（120 ⚡ 80 💾：4 下掘到、打嘢 ×1.25）→ ❄️ Frostbite Shovel（360 ⚡ 220 💾 4 ⚙️：3 下、×1.5）→ ⛏️ Titan Digger（800 ⚡ 500 💾 1 🌿：2 下、×2）。手上 📡／🪏 每級換顏色。
- 🐾 **Pet Seller**：每個鐘 4 隻（每隻限 1），由潛水寵物 + 冬天寵物抽（`PET_POOL`）。Common 60 🍭、Rare 160 🍭、Epic 220 🍭 + 60 ⚡、Legendary 320 ⚡ + 160 💾、Mythic 750 ⚡ + 400 💾 + 3 🧊。入 🎒 背包（要先入 Happy Machine），新品種有 Index 獎金。
- 🎁 **Mystery Trader**（「idk」嗰格，我揀）：🎁 Mystery Sack 150 🍭（限 3：⚡／💾／🍭／符文，4% 🌿）、🔮 Rune Pouch 90 ⚡ + 40 💾（限 2：12 粒符文，20% 送 🌿）、💎 Mutation Shard Box 260 ⚡ + 160 💾（限 1：Frozen／Tundra／Rune／Present／Aurora Shard，4% Astral Reroll）。
- 🗿 你嘅 Golem 喺 Snowy Village 都會跟住你（同 Hub 一齊 sync）。
- 效能：4 個攤位按物料焊埋（~7 mesh + 4 塊牌）；商人每關節一個 mesh（頂點顏色）；Golem ≤ 40 mesh（Wild King 啱啱 40）。
- 控制面板 Q → 🎉 Events → 😈 Krampus' Dimension：🛒 Force the Village Trade open、📍 Go to the market、⚡💾🍭🔮🌿 Trade currencies、⏹️ Close it now。測試 `game.dim.trade.*`（見 `src/dimension/API.md`「Issue #41」）。
- 相：`docs/pics/trade41-*.png`（closed、arrive、open、golems、wild、panel-golem／makewild／madewild／warden／pets／mystery、follow、detector、phone、phone-market、backpack）。
- 冇試到：Bunker 入面用升級鏟打嘢嘅傷害（數字喺 code 度 × `shovelStats().damage`）；真實時鐘 :20 收檔嗰下（用 force／stop 試咗行出去動畫）。

## Issue #41：🐉 Dragon update 第 2 部分（4 個聖誕生態區，原創）（2026-12-19）
小朋友要 4 個聖誕生態區 + 冰龍 Boss 戰，貼咗另一隻商業遊戲嘅更新介紹 → **我哋唔抄**：名、寵物、NPC、變異、Boss 全部自己諗（禁用名單見 Issue #41 嘅對話；冇胡桃夾子、冇薑餅人）。中途小朋友話「i dont want cute」→ 全部寵物 + Boss 改做型格／霸氣款（窄眼發光、盔甲／水晶／黃銅細節），唔再係大眼公仔款。
- **位置**：好遠嘅東北面（x ≈ 1200, z ≈ -1200）。入口 = ❄️ **Frostway Portal**：12 月喺 🎄 Christmas Hall 北牆（壁爐東面 (90, 6.4)），其他月份喺 Hub 中間大路東邊草地 (10, 35.5)（`HUB_FROST_PORTAL` 喺 `src/xmasBiomes.js`）。行入漩渦或者撳 E。
- **❄️ Frostway Crossing**（東西大道，中間一個大雪球，西頭 🏡 返 Hub 傳送門）→ 4 道閘：北邊 🪖 **Biome 11 Clockwork Toyworks**、🍭 **Biome 12 Gumdrop Grove**；南邊 🏡 **Biome 13 Hearthglow Hamlet**、🏰 **Biome 14 Frostspire Citadel**。每區 110 × 150 米，中間留空（動物、障礙物、Boss），兩邊 10 米係裝飾。抱住動物行入返 Hub 傳送門 = 送返 Hub = 救援成功。夜晚都開（唔會俾護林員帶走）。
- **號碼**：地圖 10–13（`BIOMES`、`BOSSES`、障礙物）↔ 寵物 13–16（`animal.biome`、錢、繁殖時間）；資料全部喺 `src/data/xmasBiomes.js`（佈局、24 隻寵物、Boss 簡介、故事）。地圖：`src/xmasWorldArt.js`；寵物樣：`src/xmasPetsToy.js`／`xmasPetsCandy.js`／`xmasPetsHamlet.js`／`xmasPetsCitadel.js`；Boss 樣：`src/xmasBossModels.js`；玩法：`src/xmasBiomes.js`。
- **24 隻寵物**（每區 Common → Eternal，各有自己嘅簽名動作）：
  - 🪖 Tin Beetle、Marching Penguin、Gearback Tortoise、Music Box Swan、Rocking Stallion、**Gearmane Lion**（Eternal）
  - 🍭 Gummy Cub、Marshmallow Lamb、Lollipop Peacock、Cocoa Otter、Rock Candy Stag、**Toffee Phoenix**（Eternal）
  - 🏡 Mitten Kitten、Scarf Hedgehog、Snowshoe Lynx、Quilted Moose、Fireside Fox、**Hearthfire Griffin**（Eternal）
  - 🏰 Frost Ferret、Crystal Bat、Frostbloom Seahorse、Glacial Unicorn、Aurora Sabertooth、**Rimecrown Drake**（Eternal）
- **錢**（我哋揀，小朋友可以改 `XMAS_BIOME_BASE_MONEY`）：底價 $1.6M／$2.0M／$2.6M／$3.4M（雪原 $1.2M）。例：Common $1.8M–$3.8M/秒，Eternal $1.2B–$6B/秒（Rimecrown Drake $4.4B–$5.95B，細過 Mountain Titan）。每區同時 3 隻野生（`XMAS_WILD_COUNT`）。
- **Boss**（Speed／IQ 喺 `balance.js BOSSES`，我哋揀）：🎁 Springjack 1.3B／1.7B、🍬 Gumball Goliath 1.8B／2.2B、🧌 Grumblefrost Troll 2.4B／2.8B、🐉 **Glacius the Frost Dragon** 3.2B／3.8B。追你經閘口出大道，但唔入返 Hub 傳送門附近（安全區）；俾佢哋捉到 = 彈返 Frostway 入口（唔係飛返 Hub）。建議 Speed／IQ 牌掛喺閘門橫樑上面。
- **🐉 冰龍戰**（故事：Krampus 用冰咒困住咗 Santa 嘅老朋友 Glacius）：Citadel 盡頭 😈 Krampus 冰咒水晶柱撳 E 開戰 → ❤️ 5 下命；龍輪住出 ❄️ 冰息（紅色扇形）、🧊 冰柱雨（紅圈）、💥 尾巴震波圈（要跳過）；出完 3 招就攰 7 秒 → 行埋去撳 E／click 打碎一粒咒水晶（3 粒）。贏：$2B + 🌨️ 1 粒 Snowglobe Shard，之後 5 分鐘先再中咒（數值 `DRAGON_*` 喺 balance.js）。輸／行出戰場 = 重嚟。平時做 Biome 14 Boss 追你時間中噴冰息（中咗慢 2.5 秒）。
- **🌨️ SNOWGLOBE 變異 ×9**（原創）：寵物入咗一個玻璃雪球（木底座、金邊、紅絲帶、入面落雪，每 7 秒搖一搖）。攞法：贏冰龍戰（Snowglobe Shard），或者 4 區野生動物 6% 機會（`SNOWGLOBE_WILD_CHANCE`）。
- **障礙物**：發條玩具車、玩具鼓、大波子糖、棒棒糖輪、失控雪橇、冰浪（+ 舊嘅冰柱、冰刺、雪球）。
- **開關**：而家開（Dragon update）；控制面板 Unlocks「🐉 Christmas biomes (Frostway)」可以閂（`state.xmasBiomesClosed`）。Teleport 分頁有 Frostway、Portal、冰龍戰場、4 區。
- **測試**：`game.xmasBiomes.go('toy'|'candy'|'hamlet'|'citadel'|'way'|'portal'|'arena')`、`.open(false)`、`.spawn('Rimecrown Drake', 'citadel')`、`.fight()`、`.tired()`、`.smash()`、`.win()`、`.lose()`、`.resetCurse()`、`.status()`。
- **相**：`docs/pics/dragon41-pets.png`（24 隻 + 4 個 Boss）、`dragon41-zones.jpg`、`dragon41-top.jpg`、`dragon41-frostway.jpg`、`dragon41-hall-portal.jpg`、`dragon41-fight.jpg`、`dragon41-glacius-states.png`、`dragon41-snowglobe.png`、`dragon41-index.jpg`、`dragon41-phone.jpg`。
- **要問小朋友**：寵物／Boss 個樣、名、錢、Boss Speed／IQ 啱唔啱；SNOWGLOBE 攞法夠唔夠好玩；1 月 Christmas Hall 收埋之後個傳送門擺邊。

### Issue #41 第 2 部分續：⛏️ 礦洞 + 👹 怪物 + 🎁 Frostway Crate + 🌟 500k（2026-12-19，小朋友：「if its just 4 normal biomes its not fun at all ... add the 500k stuff aswell」）
小朋友再貼另一隻遊戲嘅介紹 → 照舊**唔抄**佢嘅名／NPC／設計，淨係做我哋自己原創版本嘅好玩玩法。數值全部喺 `src/data/frostwayExtras.js`（小朋友可以改），玩法 `src/frostwayExtras.js`，模型 `src/xmasExtraModels.js`。
- **⛏️ Rimehollow Mine**（Hearthglow Hamlet 西邊石壁個礦洞口）：🦡 **Old Burrowby**（老雪獾礦工，戴礦工帽 + 頭燈、膊頭托住鋤頭）話升降機齒輪結晒冰 → 要去 🪖 Clockwork Toyworks 扭 3 條 **Jammed Crank Key**（`CRANKS`）先開。入面 3 層（`MINE_ROOMS`，好遠嘅北面 z -1700，每層一個大圓洞：牆上嵌滿水晶、木支架、燈）：Floor 1 Frost Tunnels（藍）、Floor 2 Glimmer Caverns（紫）、Floor 3 Ember-Ice Depths（金）。發光冰礦 E／click 打（3／4／5 下）→ ❄️ **Rime Shards**（1–2／2–4／4–7），40 秒再生。🪜 梯（Floor 1 ↔ 2）、🛗 升降機（1 → 2 → 3 → 1）：**每 30 分鐘（真鐘 :00／:30）壞一次**，用 15 ❄️ 修。Floor 1 出口條繩返 Hamlet。
- **🦡 Old Burrowby's Exchange**（Floor 1）：🌨️ Snowglobe Shard 250 ❄️（一定變 SNOWGLOBE）、🧊 Frozen Shard 150、🏔️ Tundra Shard 100、🔔 3,000 Hex 200、💰 $500M 60。
- **👹 Hexed monsters**（每區 4 隻，原創）：🪖 Hexed Bauble（爛咗嘅黑紫聖誕波波小鬼）、🍭 Snarl-light（一團纏住燈泡嘅黑電線爬蟲）、🏡 Snowgrump（嬲嬲嘅髒雪怪，煤炭牙）、🏰 三款都有。喺雪地行嚟行去，12 米內就追你，撞到 = 推你返閘口方向 9 米（唔會跌寵物）。E／click **BONK**（3–6 下）→ 🔔 **Hex Ornaments**（40–60／60–90／90–130／130–200，越後越多），15 秒再出。淨係你身處嗰區嘅怪物先郁（慳電）。
- **🎁 Frostway Crate**（大道到達位置隔籬）：3,000 🔔 開一個（或者 10 個）→ Coalback Toad（Common 45%，$4–6M/秒）、Wreathbound Hawk（Rare 28%，$8–12M）、Garland Serpent（Epic 16%，$20–30M）、Sleighbreaker Boar（Legendary 8%，$60–90M）、Hexbane Wolf（Mythic 2.7%，$200–300M）、Yuleguard Behemoth（Eternal 0.3%，$3–4B）。
- **🌟 500,000 里程碑**：一世人收集 500,000 🔔（使咗都唔會減；Exchange 換嚟嘅唔計）→ 🐉 **Solstice Leviathan**（Eternal，$7–9B/秒，北極光鰭天空巨獸），一次。Crate 面板有進度條。
- **🧭 路線**：唔拆舊閘（怕整爛已經用得嘅嘢），改做大道西頭一塊 🧭 FROSTWAY ROUTE 牌 + 每道閘前面地上發光圈同 ①②③④（START HERE → NEXT → THEN → FINAL 🐉）；閘頂牌照舊顯示建議 Speed。
- 右上角小牌：喺 Frostway／礦洞顯示 ❄️ Rime · 🔔 Hex。Index「✨ Special Pets」有 🎁 Frostway Crate 同 🌟 Frostway Milestone 兩組。控制面板 Teleport 有 ⛏️ Rimehollow Mine。
- 測試：`game.xmasBiomes.extras.mine(0|1|2)`、`.openMine()`、`.breakElevator()`、`.rime(n)`、`.hex(n)`、`.crate(n)`、`.monsters()`、`.goMonster()`、`.bonkNearest()`、`.status()`。
- 未做：Spirit 款進度 track（可選，冇做）；一條龍直路（保留 4 道閘）。
- 相：`docs/pics/dragon41b-models.png`（7 隻寵物、3 款怪物、Burrowby、升降機）、`dragon41b-play.png`、`dragon41b-mine.png`、`dragon41b-phone.png`。

## Issue #41：📢 12-20 Admin Abuse + 🤖 Robot Krampus 故事（2026-12-20，星期日當日寫）
- 小朋友（#41，03:34Z／03:37Z）：「ok make up the admin abuse」+「krampus is now a robot helping the frost dragon and theres a story mode in the AA」。
- 📜 **劇本** `AA_DEC_20`（`src/adminAbuse.js`，`scriptFor('2026-12-20')` 揀佢）。今朝已經開咗 12-13 舊劇本嘅存檔：`AA_VERSION` 3 → 今日玩緊舊版就算未完都即刻轉新一場（`newVersion` 唔再要等 `!run()`）。時間表（秒，故事入面個鐘停住）：0 歡迎 → 12 🍀×3／💰×2／🦣×2 → 25 SNOWGLOBE Gearmane Lion、42 巨型 Glacial Unicorn → 55–63 介紹 Frostway 4 區 → 75 🎅 Parade → 90 ⚙️×5 → 110 SNOWGLOBE Toffee Phoenix → 140 Glacius 被咒 → 150 🌌 Cosmic（4 分鐘）→ 180 🏃📚×3 → 200 巨型 Hearthfire Griffin → 240–252 🛒 Village Trade（:05–:20）→ 300 🎁×10 → 330 SNOWGLOBE Rimecrown Drake → 360–368 ⛏️ Rimehollow Mine／🔔 Hex／Frostway Crate／500k → 400 🍀×5 → 420 巨型 Aurora Sabertooth → 470–520 「雷達響… 有角嘅機械人？！」→ **540 🤖 `robotKrampus`**（故事）→ 546 多謝 → 554 🍀×10 💰×5 + 🌸 Blossom → 600 巨型 SNOWGLOBE Rock Candy Stag → **660 ☃️ Evil Snowman（10 分鐘）** → 1280 🌑 Eclipse 去到完 → 1290 🍀×6 ⚙️×50 🏃📚×5 去到完 → 1300 🌸 Super Santa → 1360 SNOWGLOBE Rocking Stallion → 1420 LIMITED Snowshoe Lynx → 1500 🎁 Giant Present（$2B、🌨️ Snowglobe Shard、2 👑、1 🧰、1,500 🍭）→ 1560 💰×5 → 1620 SNOWGLOBE+FROZEN Fireside Fox → 1680 🤠 Tame Shards → 1740 「Krampus 去咗邊？下個星期日見」。
- 🤖 **故事**（`src/aaStory2.js` 主控、`src/robotKrampus.js` 打、`src/robotKrampusModel.js` 樣、`src/aa20Shape.js` 位置）：
  1. 🎬 Hub 天空（36 秒）：Afreaky 叫大家望天 → **Robot Krampus**（原創：鐵甲身、金屬彎角、紅色發光眼罩、兩隻手鐵鏈鞭、噴射靴、4 粒 ⚡ 核心）由天降落，介紹佢新拍檔 🐉 Glacius（後面兜圈、被咒紅眼），話要凍住 Frostway 再凍 Hub → 叫你去佢嘅天空冰台 → 飛走。
  2. 🌀 Afreaky 喺你前面開 Admin 傳送門（Hub 出生點前面 6 米）→ 行入去／E → 🎬 飛上 **❄️ Frozen Sky Platform**（x 6400 z 2400，圓形 r 26，下面雲海，遠處 Frostspire 尖塔剪影；`world.js` 加咗 3 行 whereIs／isWalkable）。
  3. 🤖 **第 1 段**：⛓️ Chain Whip（紅色長路）、🚀 Rocket Stomp（飛上天，紅圈跟你，砸落嚟）、🎯 Missile Rain（細紅圈）；每 3 招 🔥 過熱 7.5 秒 → 行埋去 🏏（E／click）打發光核心，`CORE_HITS` 5 下爆一粒。爆 2 粒（兩邊膊頭）→
  4. 🎬 Glacius 飛嚟（13 秒）→ **第 2 段**：Krampus 慢少少 + Stomp 多一圈冰波（要跳），🐉 Glacius 圍住冰台飛，輪住 ❄️ Frost Breath（紅色闊路穿過你）同 🧊 Icicle Rain；Krampus 過熱嗰陣 Glacius 唔出新招。再爆 2 粒（胸口、背脊）→
  5. 🎬 結局（34 秒）：機械人散、火花 → Krampus「I'll be BACK」化紅煙走咗 → Glacius 3 粒咒水晶逐粒碎、變光藍、降落 → 多謝你，變返朋友 → Afreaky →「To be continued NEXT SUNDAY 👀」。
  - ❤️ 5 個；冇晒 = 呢一段由頭再嚟（打爆咗嘅核心照計）。短片全部 ⏭ Skip。打咗 8 分鐘出「⏭ Skip to the end」掣。
- 🎁 **獎品**（`AA20_REWARD`，一次，`state.aa.story2.rewarded`）：$2.5B + 🤖 **MECHA Shard** + 🌨️ Snowglobe Shard + 2 👑 Royal Chests。新變異 **🤖 MECHA ×8**（`MECHA_MONEY` 喺 balance.js；樣 `fireAura.js BUILD.mecha`：頭頂轉緊嘅鐵齒輪（紅齒）+ 紅橙火花，皮膚紅色鐵甲邊）。
- 🐉 Glacius 用 Frostway 嘅 `buildGlaciusRig()`（`rig.dragon.setFly/setBreath/roar/setCurse/setFreed`），冇改佢哋個檔；Frostway 入面嗰場冰龍戰照舊。
- 💾 `state.aa.story2 = { phase: 'intro'|'portal'|'fight1'|'glacius'|'fight2'|'ending'|'done', broken, rewarded, fightAt }`；reload：短片中途 = 去下一步（intro → 傳送門、Glacius 片 → 第 2 段、結局 → 再播結局再俾獎）。
- 🔐 控制面板 🎉 Events →「📢 Admin Abuse」：🤖 12-20 story: intro／🌀 portal／🤖 fight Krampus／🐉 Glacius arrives／❄️ fight both／💙 ending（未開始就開 12-20 劇本、跳去 540 秒）。12-13 嗰幾粒掣（Starfall、崩塌、實驗室、Titan）而家用返 12-13 劇本開。🎬 Cutscenes 分頁加咗 3 段（Robot Krampus arrives、Glacius joins Krampus、Glacius is free）。
- 測試（DEV）：`game.aaStory2.go(phase)`、`.overheat()`、`.smash()`、`.win()`（贏而家呢一段）、`.god()`、`.skip()`、`.state()`、`.fight()`。
- 相：`docs/pics/aa20-*.png`（intro-sky／intro-krampus／intro-glacius、portal、travel、fight1、overheat、glacius、fight2、ending-break、ending-friends、after；手機 aa20-phone-*）。手機打緊收埋左邊任務卡（唔遮 Boss 血條）。
- ❓ 要問小朋友：Robot Krampus 個樣、核心 5 下夠唔夠、MECHA ×8 啱唔啱、下個星期日 Krampus 去咗邊（故事伏筆）。

### Issue #41 第 2 部分 v2：🎄 Frostway 大執（2026-12-20，小朋友：「the frostway portal should be in the krampus dimension」「dont make the biomes too big there」「the walls there are not cool at all」「all of the new pets and monsters and gameplay there is bad」「the bosses are just unbelievably ugly」）
- **❄️ 入口搬咗去 😈 Krampus' Dimension**：Snowy Village 村口入嚟左手邊（返 Hub 傳送門隔籬、Rud 碼頭前面），`FROSTWAY_PORTAL` (-16.5, -359.5) 喺 `src/dimension/shape.js`，門面向大街（巨型冰拱門、冰刺柱、冰藍漩渦、轉緊嘅大雪花、光柱、牌「❄️ FROSTWAY PORTAL」）。Hub／Christmas Hall 嗰道門拆咗（`HUB_FROST_PORTAL` 冇咗；Hub 檔案冇改）。
  - **點樣駁**（揀咗穩陣做法）：Frostway 留喺主 scene。行入村嘅門／撳 E → Dimension 出場動畫（`leave('frostway')`）→ `ctx.goHome('frostway')` → `xmasBio.enterWorld()`。大道西頭嘅 🌀 Frostway Gate（舊「返 Hub」門）→ `dim.enter({ spot: 'frostway', portal: FROSTWAY_GATE_PORTAL })` → 入場動畫 → 企喺村嘅 `FROSTWAY_BACK`。**抱住動物行入 Frostway Gate = 即刻救援成功**（main.js `deliverCarry` = 同返到 Hub 一樣 `deliver` + `rescueDone`），然後先返村。
  - 控制面板：Teleport「🌀 Frostway Portal (Krampus' Dimension village)」= `dim.frostPortal()`；🎉 Events → 😈 Krampus' Dimension 加「❄️ Go to the Frostway Portal」；Unlocks 閂 Frostway 時村嘅門會話「closed」（`ctx.frostwayOpen`）。測試：`game.dim.frostPortal()`、`game.dim.frostway()`、`game.dim.lookFrostPortal()`、`game.dim.now()`。
- **細咗**：每區 110 × 150 → **70 × 100**（約 42%），大道 272 → 196 米（`ZONE_HALF`、`ZONE_DEPTH`、`MID` 喺 `src/data/xmasBiomes.js`）。Boss 喺閘口入去 84 米；🐉 戰場中心 77 米、半徑 19；咒水晶柱 52 米。障礙物數量 `HAZARD_COUNT` 聖誕 4 區改做 8／9／10／8（區細咗）。礦洞門、Crank Key、怪物位置跟住縮。
- **🧱 新圍邊**（`src/xmasWorldArt.js` 重寫，每區 4 邊同大道前面都用自己主題）：🪖 鋼板牆 + 發條鐘塔（火爐窗、鐘面、齒輪皇冠）+ 會轉嘅大齒輪；🍭 糖晶崖（一叢叢尖尖發光硬糖水晶 + 焦糖滴 + 糖岩）；🏡 雪石城牆（垛口、燈籠、尖頂哨塔、紅旗花環）；🏰 參差冰刺尖塔 + 發光符文石（會閃）。新閘門：發條大閘（轉緊嘅半個大齒輪 + 活塞）、糖晶拱門（浮喺頂嘅大糖晶）、石門樓（吊起嘅鐵閘 + 火盆）、冰符文大閘（浮冰晶楔石）。牆外背景：大鐘樓、糖晶山 + 巨型波板糖、大聖誕樹、冰城堡。
- **🪹 巢**：每區 6 個（`NEST_SPOTS`），野生動物喺巢出現、喺巢附近行（玩具木箱／糖霜碗 + 糖晶／稻草巢 + 燈籠／冰晶搖籃，地上光圈）。
- **全部重做樣**（4 個 helper agent 平行做，冇改名、冇改錢）：4 個 Boss（`xmasBossModels.js` + `fw2BossKit.js`；Glacius API 冇變：`rig.dragon.*`、`neck`、`tail`，Robot Krampus 故事照用）、24 隻寵物（Toy/Candy：`fw2PetKit.js`、`fw2ToyPets.js`、`fw2CandyPets.js`；Hamlet/Citadel：`fw2BeastKit.js` + 原檔）、6 隻 Crate 寵物 + Solstice Leviathan + 3 款怪物 + Old Burrowby + 升降機（`xmasExtraModels.js` + `fw2ExtrasKit.js`）。每隻 ≤ 80 mesh，Boss ≤ 100。
- **玩法**（`src/frostwayExtras.js`）：
  - 👹 怪物唔再一撞就推走：行近 2.9 米 → **蓄力 0.75 秒**（頭頂 ❗、模型縮低／舉手、腳下紅圈、警告聲）→ 撲 2.6 米 → 撲完仲喺 1.6 米內先中（推返閘口）→ 喘氣 0.7 秒（反擊時間）。蓄力中 BONK 佢 = 打斷（暈 0.8 秒）。🏰 怪物唔入冰龍戰場、你喺戰場入面佢哋唔追。
  - ⛏️ 礦洞光啲（地板／牆發光、大水晶叢、地上水晶紋、閃閃粒子）；打礦：碎晶粒子、越打越光、飄字「+n ❄️」、爆開閃閃聲、再生由細長大 + 聲。
  - 🎁 開箱動畫：收埋面板 → 箱震 + 裂縫射出稀有度顏色光柱 → 爆開（衝擊圈、閃光）→ 寵物升起轉圈做簽名動作 + 「ETERNAL! 🐻‍❄️ Yuleguard Behemoth」（`game.xmasBiomes.extras.reveal(name)`）。
  - 🧭 進度牌：大道西頭「FROSTWAY PROGRESS」每 2 秒更新（每區搵到幾多隻寵物 /6、Crank、礦洞、冰龍救咗幾次、Crate／500k 進度）；每道閘入面一塊細牌（呢區寵物 n/6、Boss Speed、怪物跌幾多 🔔）；閘頂橫額寫「1st／2nd／3rd／FINAL」。
- 相（之前 vs 之後）：`docs/pics/frostway2-before-bosses.png`、`frostway2-early-*.png`（Boss、Toy/Candy 寵物、Crate 寵物 + 怪物）、`frostway2-pets-hamlet-citadel.png`、`frostway2-map.png`、`frostway2-dim-portal.png`、`frostway2-back-village.png`、`frostway2-crate-reveal.png`、`frostway2-dragon-fight.png`、`frostway2-mine.png`、`frostway2-monster-nest.png`、`frostway2-progress-board.png`、`frostway2-phone.png`。舊樣：`dragon41-*.png`。
- 冇試到：真手機（淨係 playwright 手機 viewport）；Bloom 開住嘅寵物樣（預覽冇 bloom）；真實時間由頭行到尾（試玩用傳送）。

### Issue #41：🏰 Hub 新圍牆 + 新裝飾（2026-12-20，小朋友：「make the whole hub walls and decorations absolutely new without lag」）
- **🏰 圍牆**（`src/hubWalls.js`）：「Sanctuary Wall」石 + 木：深色石腳 → 石磚牆身 → 淺色石線 → 白灰交叉木框 → 青灰瓦頂（有屋脊）。牆內面每兩段一條石柱（發青光符文石 + 吊燈籠）、每四段一幅綠色 🐾 旗、隨機爬藤 + 細花、牆腳一圈花槽（避開 Training Zone／Shop Street 地磚、圖書館、Luck Machine、Krampus 傳送門、1 月牧場）。牆外 8 座圓石塔（瞭望層發光窗、青光符文環、尖瓦頂、金頂 + 細旗）+ 生態區入口兩邊兩座大守門塔（長旗 + 燈籠）；Biome 1 大門兩條柱改做同款石柱（橫樑同 Boss 牌照舊）。
  - 位置／高度（7 米）／厚度同舊牆一樣 → 撞牆（`isWalkable` 個圓）、全部閘口（生態區、南大門、西閘 `westGateFill`、實驗室、Krampus 傳送門）、Christmas Hall（喺牆頂再起）、12 月牆頂燈串都唔使改。塔企喺牆外（內面同牆面齊）。大守門塔有 collider。
- **🌳 裝飾**（`src/hubDecor.js`）：新款樹（綠橡樹、粉紅花樹、松樹，石樹圈 + 青苔，有啲吊燈籠）、🏮 燈柱（入口、橫路兩頭、去大門條路）、🪑 木櫈（Safety Zoo 外面）、⛲ Sanctuary Fountain（Hub 東南，Mini Game 傳送門東邊）、🗿 符文石碑（Hub 西南）、🌸 去大門條路兩邊花槽（取代舊樹籬）、石像新底座、吊床兩棵樹（位置唔變）。舊樹籬、圍牆內邊舊樹圈拆咗（`hubPark.js`）。玩法嘅嘢一件都冇郁。
- **🎄 12 月**：雪喺新物料個 shader 入面鋪（向上嘅面變白，發光嘅唔鋪）；燈柱加紅白絲帶 + 細花環（取代 Hub 入面條路嘅拐杖糖燈，`winterHub.js`）；牆上花環掛喺冇旗嘅牆段（`wallWreathSpots`）。
- **⚡ 唔 lag**（`src/hubKit.js`）：全部零件用**同一隻物料**，顏色、粗糙度、金屬、發光、花紋（石磚／木紋／瓦／葉／白灰…一張 512×256 灰色圖，shader 按頂點揀格，遠處淡出）全部寫落頂點；牆 + 裝飾每 60° 焊做一舊（約 7 舊）；冇 PointLight（燈籠、符文、窗用發光 + Bloom）。
- **量度**（無畫面 Chromium + swiftshader，滿級存檔，固定時間 2026-12-18 10:10 等兩個版本見到一樣嘅活動，每格 draw call／三角形）：
  | 位 | 電腦（中畫質，有影）舊 → 新 | 手機（390×844，最低畫質）舊 → 新 |
  |---|---|---|
  | 出世點（向北） | 1,590 → 1,570（228 萬 → 215 萬） | 333 → 332（67 萬 → 64 萬） |
  | 出世點（向南望入 Hub） | 1,950 → 1,917（332 萬 → 322 萬） | 674 → 668（153 萬 → 147 萬） |
  | Owner's Garden（Hub 南面） | 2,442 → 2,392（335 萬 → 320 萬） | 498 → 442（76 萬 → 68 萬） |
  | Safety Zoo 入面 | 1,262 → 1,200（269 萬 → 257 萬） | 604 → 566（135 萬 → 133 萬） |
  - 試過每 20 米焊一舊 → 有一個位 draw call 多咗 13，改做每 60° 一舊（牆 + 裝飾同一舊）先全部少咗。每格時間（swiftshader 用 CPU 扮 GPU，仲有另一個瀏覽器搶 CPU）好唔準，冇用嚟比較。
- 相：`docs/pics/hubnew-spawn-before/after.png`、`hubnew-aerial-*`、`hubnew-gate-*`（守門塔）、`hubnew-south-gate-*`、`hubnew-phone-*`。
- 測試：Hub 每 1 米一格「行唔行得」新舊比較：冇新增可以行出 Hub 嘅位；少咗嘅格全部係新燈柱／樹／櫈／噴水池／石碑／守門塔角落，路冇擋；生態區、南大門（開咗）、西閘（開咗）都行得；12 月開／關都試過，冇 console error。

### Issue #41（2026-12-20 第 2 輪）：🏞️ 牆外風景 + 🍕 Afreaky's Mini Gym（小朋友：「make the outside of the gate look better as you can see the thing is whole open theres nothing to cover it」「add a mini ranger gym built by Afreaky」）
- **🏞️ 牆外**（`src/hubOutskirts.js`）：以前 Hub 牆外（除咗南門前院）一片空。而家一圈起伏山丘（離牆越遠越高、頂係石色、12 月鋪雪）+ 一條條森林帶（橡樹、松樹）+ 最遠一圈雪頂大山（由 Hub 入面望過牆頂都見到）+ 南門外條路兩邊燈柱 + 路牌。前院森林（舊 `hubPark.js` 嘅樹 + 巨型樹）、前院條路同大草地都搬咗入嚟（位置一樣）。
  - 唔擋路：生態區通道 + 邊界山、南門前院 + 實驗室、12 月 Christmas Square、Boss Arena 方向都係平地／唔起山；西邊（Celestial）Godfall／Starfall 開咗就換一舊冇西邊嘅（`update(celestial.open)`）。
  - 唔 lag：全部（地面、山丘、森林、大山、燈柱、巨型樹）焊做**一舊**（同新圍牆同一隻物料）= 成個牆外 1 個 draw call、唔投影。試過樹用 InstancedMesh（每款樹一個 draw call + 西邊另一舊）→ 焊埋更少。最低畫質（手機）換一舊遠處少一半樹嘅（`setOutskirtsQuality`，main.js applyQuality 叫）。
- **🍕 Afreaky's Mini Gym**（`src/miniGym.js`，位置 `src/miniGymShape.js`）：Hub 西南（Happy Machines 同 Luck Machine 中間，圖書館門口條直路一直行落嚟就到入口）一座開放式木亭（石地台、木柱、青瓦頂、半身白灰木牆、燈籠、「🍕 AFREAKY'S MINI GYM」大牌）。門口企住 🍕 Afreaky（`snowBoss.js buildPizza`），撳 E 講三句（`speechBubble.js`）。舊符文石碑同嗰度兩棵樹讓咗位。
  - 4 部機（企上去自動練，同大 Ranger Gym 一樣做法：`gym.js registerGymStations`，公仔動作 `gymPoses.js`，新加 `pullup` 動作 + 世界座標 `st.world`）：🏃 Mini Treadmill（Speed）、🥊 Punching Bag（Speed）、🏋️ Weights Bench（IQ）、💪 Pull-up Bar（Speed + IQ）。
  - 數值（`balance.js MINI_GYM_*`，小朋友可以改）：Treadmill 0.5 × 每 2.5 秒、Bag 0.6 × 每 3 秒、Bench 0.5 × 每 3 秒（IQ）、Pull-up 0.3 × 每 3 秒（Speed + IQ）；「1 ×」= Hub 跑步機／學生桌每秒加嘅數 → 大約係大機嘅 1/5。
  - 唔 lag：木亭 + 機身 + Afreaky 焊入隔籬嗰舊新圍牆（`absorbIntoHubWall`，0 個新 draw call）；會郁嘅（跑步帶間條、沙包、槓鈴）用 motionMerge 公仔模式焊做一舊；加大牌 = 2 個。
- **其他慳位**：`hubPark.js` 唔郁嘅大門柱、鐵花窗、前院木欄、吊床、細枱、Safety Zoo 圓形石路、Happy Machines 牌柱 → `park.kitDonor` → `hubKit.addObject` 焊入新圍牆（少十幾個物料 draw call）。
- **量度**（無畫面 Chromium + swiftshader，固定時間 + 固定隨機數、冇寵物同野生動物（每次出唔同會亂），每格 draw call；舊 = 第 1 輪新圍牆版本 b6f8c2c）：
  | 位 | 電腦（中畫質，有影）舊 → 新 | 手機（390×844，最低畫質）舊 → 新 |
  |---|---|---|
  | 出世點（向北） | 1,376 → 1,371 | 291 → 284 |
  | 出世點（向南望入 Hub） | 1,492 → 1,467 | 395 → 382 |
  | Owner's Garden | 1,967 → 1,950 | 456 → 443 |
  | Safety Zoo 入面 | 827 → 810 | 383 → 381 |
  | Mini Gym 前面 | 1,151 → 1,118 | 188 → 175 |
  - 三角形多咗 3–15%（牆外山丘 + 森林約 6–9 萬個），每格時間 swiftshader 唔準冇比較。
- 測試：Hub 每 1 米「行唔行得」新舊比較：冇新增出 Hub 嘅位；少咗嘅格係木亭柱、機、Afreaky；圖書館條路行到入 Mini Gym；生態區、南大門（開咗）、西閘（開咗）都行得；12 月開／關都試過；4 部機都加到 Speed／IQ（無畫面：Speed 100 → 125、IQ 100 → 116）；Afreaky 撳 E 講嘢；冇 console error。
- 相：`docs/pics/hubnew2-aerial-before/after.png`、`hubnew2-overwall-*`（由 Hub 入面望過牆頂）、`hubnew2-outNE-*`、`hubnew2-gym.png`、`hubnew2-gym-bench.png`、`hubnew2-gym-pullup.png`、`hubnew2-gym-afreaky.png`、`hubnew2-phone-gym.png`、`hubnew2-phone-outside.png`。
### Issue #41 第 2 部分 v3：🐛 傳送 loop + 直通道 + 大隻啲 + 大礦洞（2026-12-20 下晝，小朋友 06:28–06:30Z）
- 🐛 **「once entered frostway village it instantly teleports you back … stuck in the dimension」**（commit cb1a7cd，先 push）：原因係 12-20 Admin Abuse 嘅 `robotKrampus` act（t = 540 秒）每格叫 `ready()` → main.js `aaPullHome()` 一見你喺 Krampus' Dimension 就 `dim.leaveNow()` → 一入 Dimension（Hub 嘅門、或者去 Frostway 嘅路）即刻俾人扯返 Hub。改：`aaPullHome` 唔再扯你出 Dimension／Frostway／礦洞，AA 等你自己返 Hub 先開（個鐘本身停住等），每分鐘最多提一次。另外全部門都要「上膛」：到咗之後要行開過先會再觸發（Hub Krampus 門 4.5 米、村兩道門 4.5 米、Frostway Gate 8 米），Dimension 忙緊 Frostway Gate 唔理，返村時主 scene 個位擺返去廣場到達位置。
- 🛤️ **「make the biomes like the rest only | | shape」**：4 區改做好似主遊戲嘅直通道（52 × 86，同 `BIOME_HALF_W`／`BIOME_LENGTH`），一個接一個向北排（`src/data/xmasBiomes.js` 有圖）：南面細廣場（🌀 返村門、🎁 Crate、🧭 進度牌）→ 🪖 → 🍭 → 🏡 → 🏰（🐉 龍戰場喺最尾）。區同區之間係主題牆 + 閘門，到達時淨係見到第 1 區嘅閘（後面幾區俾牆遮住）；怪物淨係你身處嗰區先出現。Boss 可以經閘口追返出前面幾區／廣場，但唔入返村門安全區（`clampXmas`）。舊大道同大雪球冇咗。
- 🐾👹 **大隻啲**：`XMAS_PET_SIZE` = 1.8（野生 + 孵出嚟，經 `kgScale`）、`XMAS_MONSTER_SIZE` = 1.8（怪物蓄力距離、撲幾遠、BONK 範圍跟住放大）；巢大 1.4 倍。
- ⛏️🏡 **「tiny village for gnomes HELL NO」**：礦洞入口改做 Hamlet 西牆一座 20 米高大石崖 + 11 × 10 米洞口（大木支架、礦車路軌、冰柱、發光冰晶、大燈籠、大木牌）；礦洞 3 層半徑 24 → 40、洞高 11 → 24、牆上水晶／鐘乳石／礦石都大好多；Hamlet 啲屋 × 2.2（兩層高大屋，排喺兩邊矮城牆外面望入條街），大聖誕樹喺東邊屋後面。
- 「inventory there is on」：試玩到達 Frostway 時冇見到背包（🎒）自己打開，淨係平時嘅背包掣；未搞清小朋友講咩，可能要問。
- 相：`docs/pics/frostway3-*.png`。

## Issue #41：🌟 Festive Star Monarch 活動（12-25）
- 小朋友（#41，2026-12-20 08:20Z）：「the new festive star monarch event which unlocks at the 25th and it can be unlocked in AP … drops the new star ore which can be crafted to a festive chest or a new type of golem or 2 new gears and a boss/ranger skin … happens hourly and it turns the whole sky into festive stars the stars drops on animals in the wild and you'll have to use the star remover … if not the mutation stays there as a 0.8x mutation forever … star wisher 33.3333% mythic, the star longneck 33.3333% mythic, and the eternal starfrost immortal」。
- 🕐 **時間表**：每個鐘 **:35–:45**（真實時鐘，`FESTIVE_MINUTE`／`FESTIVE_MINUTES` 喺 `src/data/festiveStar.js`）。揀 :35 因為天空冇撞：Village Trade :05–:20、隨機天氣 :30–:35、Reaper :30、Rune Sky :50–:55（Jolly Train :25–:50 喺地上，唔撞天空）。**2026-12-25 本地日期自動開**（`FESTIVE_OPEN_DATE`）；之前：控制面板 Q → 🎉 Events →「🌟 Festive Star Monarch」🔓 Unlock early（`state.festiveStarEarly`），或者 Unlocks 表（main.js `unlockAll` 都開埋）。
- 🌌 **天空**（`src/festiveStarSky.js`）：午夜藍紫天 + 1,100 粒會閃嘅金白紅綠星（shader Points）+ 兩條紅金／綠金節日光帶 + 不停劃過嘅流星。低畫質 `camera.far` 細（最少 120 米）→ 成個天空同 Monarch 按比例縮埋入去（睇落一樣大）。
- 👑 **Festive Star Monarch**（原創）：北邊天上一個大約 200 米高嘅星辰君王（跟住鏡頭，去邊都見到）：寶藍紫星空長袍（下擺散做星塵）、金胸甲 + 心口大星、深色光滑面罩 + 兩條金白眼光、七尖星芒皇冠（每支尖一粒星）、背後轉緊嘅星環光圈、四塊金色光翼、右手星權杖。開場由地平線升上嚟，**宣佈**＝雙手舉高 + 光環爆光 + 號角聲；每次放星＝權杖向前一揮一閃。
- 💫 **星撞動物**：開始 3.5 秒後 `STAR_HIT_AT_START` 3 隻，之後大約每 `STAR_HIT_EVERY` 14 秒一隻（65% 揀你附近 140 米入面嘅）。一粒星拖長光尾跌落去 → **💫 STARSTRUCK**（`MUTATIONS` 加咗 `starstruck`，`debuff: true`，x`STARSTRUCK_MONEY` 0.8；樣 `fireAura.js BUILD.starstruck`：頭頂五粒暗淡灰金星打圈 + 暗星屑跌落，皮膚暗少少；冇傷害，淨係「眼冒金星」）。動物頭頂名牌即刻寫「💫 STARSTRUCK」同新 $/秒。
  - **debuff 點計**：`mutationMoneyMulti` 先將其他變異加埋（MUTATIONS_ADD_UP），最後先乘 0.8（Fire x4 + Starstruck = x3.2，唔係 x4.8）。冇自動 Shard（`gears.js` 跳過 debuff）。`applyMutation(..., { replace: true })`（Astral Reroll 嗰類）都洗唔走 STARSTRUCK（「forever」）。
- ⭐ **Star Remover**（`starRemover` gear，tool + unique）：活動一開自動入 🎒 + 放落快捷欄空格；完咗（或者閂咗網頁再開已經過咗時間）自動收返。拎住喺 STARSTRUCK 野生動物隔籬 Click／E（手機 USE）→ **拔星小遊戲**：一條橫 bar，白色標記左右走，喺金色區（闊 `REMOVER_ZONE` 20%）撳 Click／E／空白鍵（手機 PULL! 掣）。**入 3 次**（`REMOVER_PULLS`）= 成功：星拔走、動物變返正常、+`REMOVER_ORE` 5 ✨；每次入咗金色區會換位、標記快 30%。**錯 2 次**（`REMOVER_MISSES`）= 星陷咗入去：`w.starLocked`，STARSTRUCK 永遠留低，借返嚟救援做寵物都係 x0.8（`rec.mutation` 照帶）。Esc = 停一停（已經拉／錯嘅次數記住，唔可以洗底）。
- ✨ **Star Ore**（`state.starOre`）：活動期間每 `ORE_DROP_EVERY` 2.2 秒一粒由天跌落你身邊 5–15 米（最多 `ORE_MAX_ON_GROUND` 18 粒；行過去執，1–2 粒）+ 拔星成功 5 粒。完咗一分鐘未執嘅收走。HUD 頂中間金邊牌「🌟 FESTIVE STARS m:ss · ✨ N Star Ore」（Rune Sky 同時開就排落第二行）。
- ⭐ **Star Forge 攤位**（`src/festiveStar.js` `buildStarForge`）：星礦鐵砧 + 金柱拱門 + 大星 + 熔爐；E 開面板。位置：Hub 擴建（另一個 agent）喺任何 `src/data/*.js` export `FESTIVE_STAR_SPOT = { x, z, rotY }` 就自動用（`import.meta.glob` 搵）；冇就用 `STAR_FORGE_FALLBACK`（暫時 Hub 西邊 (-28, 12)，面向 Hub 中間，要搬淨係改嗰一行）。E 判斷放喺 Hub 判斷之前（擴建個位喺圓形外面都得）。
- 🔨 **配方**（`STAR_FORGE_RECIPES`，✨ Star Ore）：🎁 Festive Chest 40（可以重複）／🗿 Star Monarch Golem 120／🪢 Star Lasso 80／🏮 Starlight Lantern 70／🌟 Star Monarch Ranger 90／👑 Festive Star Boss Skin 100（後面 5 樣一次）。
  - 🗿 **Star Monarch Golem**（`FESTIVE_GOLEMS`，id `festive-star`，物料 `star`、樣 `starMonarch` 喺 `golemModels.js`，Golem v2 款，11 個關節）：午夜藍星礦身 + 金礦脈、五尖金星皇冠、星斗篷、心口大星、星權杖、身邊三粒金星轉；🍀 +12% luck。`data/runeForge.js golemInfo` 認得佢，`runeInfo('star')` 有 ✨ 資料（Rune Forge／Village Trade 面板列到都唔會壞）。
  - 🪢 **Star Lasso**（tool）：拎住 Click → 35 米內最近嘅野生動物（唔係已經喺手邊嗰隻）俾一條星光繩拉到你面前 2.4 米（0.7 秒，冷卻 6 秒），之後照 E 借。
  - 🏮 **Starlight Lantern**（tool，被動）：喺 🎒 就 luck ×1.2（`aaBoost.js festiveMult.luck` → `events.js eventMult.luck`）+ 地上 ✨ Star Ore 9 米內飛埋嚟。
  - 🌟 **Star Monarch Ranger**（`skins.js` `starMonarch`；樣 `festiveStarCosmetics.js festiveOutfits`）：午夜藍星空長袍 + 金邊、五尖金星皇冠 + 紅寶石、心口發光大星、金肩甲、星空披風、身邊三粒金星轉、金星屑。
  - 👑 **Festive Star Boss Skin**（`state.festiveStarBossSkin`；`cowboyBossSkin.js` 輪 'festive'；樣 `setBossFestive` 用 `bossSkinFit.js` 度身）：金星皇冠（紅寶石）、心口發光金星、背後星空斗篷、金肩 + 細星、身邊轉嘅金紅綠節日星。
- 🎁 **Festive Chest**（`chests.js CHEST_TYPES.festiveChest`，用返寶箱流程同稀有開箱動畫：飛上天、發光、爆開，Mythic／Eternal 有大字）：🌠 **Star Wisher**（Mythic，33.333%，$220M–$320M/秒）、🦕 **Star Longneck**（Mythic，33.333%，$220M–$320M/秒）、❄️ **Starfrost Immortal**（Eternal，33.334%，$4B–$5B/秒）。錢：Mythic 同 Hexbane Wolf 差唔多；Eternal 喺 Yuleguard Behemoth（$3B–$4B）同 Solstice Leviathan（$7B–$9B）中間。（⚠️ Mountain Titan 已經 nerf 咗做 Legendary $800K，所以「低過 Mountain Titan」唔再適用。）`FESTIVE_PETS` 入咗 `findAnimal`、`fixedMoney`（每隻第一次計抽一個固定 $/秒）、Index「✨ Special Pets」→「🌟 Festive Chest」組。
  - 模型（`src/festiveStarPets.js`，helper agent 做）：Star Wisher = 星空皮狼／猞猁、金星皇冠、浮金星碎鬃、三條彗星尾；簽名「Wish Comet」：企起、尾扇開、頭頂聚星射上天爆開。Star Longneck = 4.5 米高長頸巨獸、深色甲板、頸背發光星座線；簽名「Constellation Call」：頸伸高、星點由下至上逐粒亮、張口吼、星環擴散。Starfrost Immortal = 冰星龍（飛）、星空翼冰邊、胸口六角星核、冰刺皇冠；簽名「Immortal Nova」：翼包住、星核充電、翼彈開爆新星 + 霜衝擊波。
- 🔐 **控制面板** 🎉 Events →「🌟 Festive Star Monarch」：🔓 Unlock early／🌟 Start now／⏹️ Stop／💫 Drop stars on 5 wild animals／⭐ Give the Star Remover／✨ +200 Star Ore／✨ Drop 10 around me／🎁 +5 Festive Chests／🪢🏮 Give Star Lasso + Lantern／📍 Go to the Star Forge。Skins → Boss skins 有 👑 Festive Star Boss Skin。
- 測試（DEV）：`game.festiveStar.start()`／`.stop()`／`.hit(3)`／`.strikeNearest()`／`.openRemover(w)`／`.pullAt(true|false)`／`.ore(200)`／`.drop(8)`／`.remover()`／`.craft(id)`／`.open()`／`.status()`。
- 相：`docs/pics/festivestar-*.png`（sky、monarch、starstruck、remover、remover-fail、forge、forge-owned、ranger-golem、chest、boss-skin、index、pet-*、phone-*）。
- ❓ 要問小朋友：Star Remover 難度（3 入 / 2 錯）啱唔啱、Star Ore 價錢、Star Forge 最後擺邊（等 Hub 擴建）、Monarch 個樣。

### Issue #41（2026-12-20 第 3 輪）：🍕 Mini Gym 修正 + 🎄 12 月 25 號 Hub 擴建（小朋友：「THE MINI GYM IS OUTSIDE THE GATE ... MAKE IT A BIT BIGGER」「at the 25th of december will be the hub expansion update having a second floor ... like O but the white lines are thicker」）
- **🍕 Mini Gym 修正**（先單獨 push，7b98cef）：木亭大咗（9.5 × 9 米、高 4.4 米），由牆角推出嚟（`MINI_GYM` 喺 `src/miniGymShape.js`），前面正對圖書館條直路（正中冇柱擋路），Afreaky 企喺入口東北角；牆上燈籠／旗唔會插落屋頂。4 部機照用得。（小朋友覺得「喺閘外面」應該係因為佢以前縮喺牆角、喺 Happy Machines 大牌後面。）
- **🎄 Hub 擴建**（`src/data/hubExpansion.js` 數值／位置、`src/hubExpansion.js` 起嘢）：
  - **幾時開**：`HUB_EXPANSION_DATE = '2026-12-25'`（本地時間）；控制面板 🎉 Events →「🎄 Hub Expansion」Open early／Force OFF／By date（存喺瀏覽器 `animal-rescue-hub-expansion`，會重新載入）。未開之前 Hub 同以前一樣（Christmas Hall 照舊）。
  - **木板地**：Hub 牆外東半邊一大圈（`RING`：離中心 39.7–74 米）。西邊係 Godfall／Starfall（1 月 3 號開）、北邊係生態區條路、南邊係大門後面前院 → 個「O」喺嗰三度停咗（唔擋路、唔可以避開大門偷入前院）。同 Hub 一樣高（地面），經牆上兩道新石拱門出去（-26°、+40°，`RING_DOORS`；避開 1 月牧場）。欄杆、燈柱（紅白絲帶 + 花環）、花環燈泡、細聖誕樹、禮物堆。地板 + 裝飾焊入新圍牆嗰舊（0 個新 draw call）；牆外風景喺圈入面變平地。
  - **🏠 Christmas Hall 冇咗**：返返普通 Sanctuary 牆（`XMAS_HALL_ON = WINTER_EVENT_ON && !HUB_EXPANSION_ON`）。入面啲嘢搬上木板地：🚂 Jolly Train 車站（東邊，路軌南北，同以前一樣 z 6–42）、🎄 大聖誕樹 + 月曆（東南）、🎰 Santa RNG、🛷 Santa 雪橇 + 🎅 Parade（Parade 喺上面兜）、❄️ Season Pass 大牌；😈 Krampus 傳送門（東北，面向南，重新觸發邏輯冇改）；🎮 小遊戲傳送門。全部只係改位置常數（`hubShape.js`、`krampusPortal.js`、`miniFieldShape.js`），原本嘅代碼照用。
  - **🌟 Festive Star 廣場**：`FESTIVE_STAR_SPOT = { x: 54.5, z: 14, r: 5.5, rotY }`（擴建開咗先 export，未開係 `null` → `festiveStar.js` 用佢自己 Hub 入面嗰個位）；星星地磚 + 一圈星燈 + 牌，中間留俾 ⭐ Star Forge 攤位。
  - **🥚🪽 Fly for Eggs 傳送門**：行埋去出「E 🥚🪽 Go play Fly for Eggs? (saves first)」→ 存檔 → 去 `./fly-for-eggs/`。
  - **📅 倒數大牌**：🎄 Christmas Eve in …／It's Christmas Eve!／Merry Christmas!、📢 Next Admin Abuse in …（星期日）／TODAY、🎆 2027 in …／Happy 2027!（每秒更新）。
  - **🧝 5 隻小精靈**（Jingle、Tinsel、Sprout、Pip、Holly）：3 隻沿住路行嚟行去、2 隻喺工作枱包禮物；撳 E 講一句（`speechBubble.js`）；每隻焊做一舊（motionMerge 公仔模式），唔投影。
  - 其他跟住改：`winterEvent.js` Parade 禮物一半跌喺木板地、`winterHub.js` 牆頂燈串避開門口、控制面板傳送「Christmas Hall」→ 木板地。
- **測試**（無畫面 Chromium，電腦 + 手機 390×844）：開／未開兩個狀態都試：未開 = Hub 每 1 米「行唔行得」同之前一模一樣；開咗 = 兩道門、木板地行得，圈外面行唔出去，前院（大門鎖住）入唔到；Fly for Eggs、Santa RNG、月曆、Season Pass、小精靈嘅 E 提示都出；Star Forge 攤位企喺 Festive Star 廣場；冇 console error。
- **Draw call**（無畫面 swiftshader，固定時間 + 隨機數，冇寵物同野生動物；未開 → 開咗）：
  | 位 | 電腦（中畫質） | 手機（最低畫質） |
  |---|---|---|
  | 出世點（向北） | 1,370 → 1,401 | 295 → 312 |
  | 出世點（向南） | 1,476 → 1,492 | 382 → 298 |
  | Safety Zoo | 855 → 838 | 411 → 389 |
  | Mini Gym | 1,160 → 1,087 | 183 → 179 |
  | 聖誕區（以前 Christmas Hall 入面 → 而家木板地） | 539 → 500 | 243 → 141 |
  | 東南門口（望出木板地聖誕樹） | 835 → 947 | 136 → 214 |
  - Christmas Hall 冇咗慳返好多；由東南門口望出去多咗係因為大聖誕樹、禮物堆、Santa 雪橇而家喺門口外面（以前喺好遠嘅 Hall 入面）。小精靈、倒數牌、Fly for Eggs 加埋大約 8 個。
- 相：`docs/pics/hubx-minigym*.png`、`hubx-before-dec25-aerial.png`（未開）、`hubx-ring-aerial.png`、`hubx-ring-krampus-festive.png`、`hubx-ring-tree-fly.png`、`hubx-ring-door-from-hub.png`、`hubx-ring-door-ne.png`、`hubx-ring-countdown.png`、`hubx-ring-starforge.png`、`hubx-ring-fly-for-eggs.png`、`hubx-ring-elf.png`、`hubx-ring-phone.png`。
- **未做／要問**：個「O」淨係東半邊（西邊 1 月 3 號係 Godfall／Starfall）；木板地同 Hub 一樣高（冇樓梯）—— 如果小朋友想真係高一層，要將聖誕樹、車站、傳送門全部升高，風險大，先問佢。

### Issue #41（2026-12-20 第 4 輪）：🎄 Hub 擴建改做「大 O 木板地」喺牆頂高度（小朋友：「ITS LIKE ON THE BORDER IS LIKE THE HUB O AND THERES ONE MORE BIG 'O' COVERING THE SMALL O ... THE BIG 'O' FLOOR HEIGHT IS MATCHING WITH THE HUB BORDER HEIGHT」）
- 改咗第 3 輪：而家係**成個圈**（唔再淨係東半邊），塊地喺 **7.8 米高**（`DECK_Y`，啱啱高過圍牆瓦頂），由牆頂伸出去離中心 68 米（`RING.r0/r1` 38.4 → 68）。
- **下面照行**：生態區條路（北）、大門前院（南）、西閘外面（Godfall／Starfall）喺塊地下面行過（塊地 = 一個石台，`bottom` 7.45 米，地面行得過）；生態區 1 兩邊嘅山喺塊地下面矮咗（變撐住塊地嘅牆，`biomeBorders.js`），前院同塊地下面唔種樹、山丘變平（`hubOutskirts.js`）。下面有柱撐住（路過嘅位唔起柱）。
- **點上去**：兩道牆門（-26°、+40°）出去地面平台 → 兩條 20 級直樓梯（`RING_STAIRS`）上塊地（塊地喺樓梯上面開窿，窿邊有欄杆，樓梯頂有金色拱架）。
- **唔會跌落去**：喺塊地上面淨係行得塊地 + 樓梯（`isWalkable` 嘅 deck 模式），外邊、內邊（Hub 入面）都有欄杆，行唔出邊。
- **搬咗上塊地**（全部加咗高度：`hubShape.js` 位置 + `y`；`winterHub.js` 用升高咗嘅 group + `setBuildLift`；`santaRng.js`、`xmasGames.js`、`krampusPortal.js`、`festiveStar.js`、`winterEvent.js` 讀 `y`）：🚂 Jolly Train 車站 + 路軌 + 火車、🎄 大聖誕樹 + 月曆、🎰 Santa RNG、🛷 Santa 雪橇 + 🎅 Parade（兜圈高度都加咗）、Parade 禮物（一半跌喺塊地）、❄️ Season 牌、😈 Krampus 傳送門（東北，重新觸發邏輯照舊，入門判斷用隻腳離塊地幾高）、🎮 小遊戲傳送門、⭐ Star Forge（`FESTIVE_STAR_SPOT.y`）、🥚🪽 Fly for Eggs、📅 倒數牌、🧝 小精靈（行喺塊地上面）。
- **傳送／返嚟**：控制台、Krampus' Dimension 返嚟、Jolly Train 返嚟用 `placePlayer(…, y)`；萬一有傳送落咗塊地下面行唔到嘅位，main.js 每格會即刻擺返上塊地。`whereIs` 用隻腳高度分得出喺塊地上（= Hub）定下面（生態區／前院）。
- **Collider**：塊地上面放喺地面條路正上面嘅嘢用 `minY`（淨係喺塊地高度先撞到），唔會擋住下面。
- **測試**（無畫面 Chromium，電腦 + 手機）：未開 = 同以前一樣；開咗：兩條樓梯一級級行得上去去到 7.8 米再行入塊地；塊地上面行唔出外邊、唔會跌入 Hub；生態區 1、前院（大門鎖住 = 入唔到）照舊；`whereIs` 下面 = 生態區、上面 = Hub；Fly for Eggs、Santa RNG、月曆、Season Pass、Star Forge、小精靈 E 提示全部喺塊地上面出；冇 console error。
- **Draw call**（未開 → 開咗，冇寵物同野生動物、固定時間）：電腦中畫質：出世點北 1,374 → 1,379、南 1,476 → 1,496、Safety Zoo 855 → 825、Mini Gym 1,160 → 1,093、聖誕區 537 → 464、東南門口 834 → 933；手機最低畫質：295 → 292、383 → 300、410 → 401、183 → 186、243 → 143、136 → 216。塊地、樓梯、柱、欄杆、裝飾全部焊入新圍牆嗰舊（0 個新 draw call）；東南門口多咗係因為聖誕樹、Santa 等而家喺門口外面。
- 相：`docs/pics/hubx2-aerial.png`、`hubx2-deck-east.png`、`hubx2-stairs.png`、`hubx2-under-biome-gate.png`、`hubx2-starforge.png`、`hubx2-countdown.png`、`hubx2-fly-for-eggs.png`、`hubx2-tree.png`、`hubx2-phone.png`。
- **未試／要留意**：1 月 3 號開 Godfall／Starfall 之後，西閘道門／兩個生態區近 Hub 嗰邊有冇高嘢穿過塊地（未開唔睇到）；真機；Jolly Train :25 上車。

### Issue #41（2026-12-21 第 5 輪）：大 O 改版（小朋友：「for the openings like the gate and stuff there WON'T be the floor … EQUALLY placed … the TRAIN and the CALENDAR TREE will STAY on the FIRST floor … climb up by just jumping to the wall … the trees are blocking everything … the second floor is just UGLY」）
- **缺口**（`RING_GAPS` 喺 `src/data/hubExpansion.js`）：生態區條路（北）、大門前院（南）、西閘（Godfall／Starfall）上面冇地板（開天），塊地喺缺口兩邊收口：欄杆 + 石墩燈籠。冇咗橋 / 隧道。
- **平均分佈**：塊地上嘅嘢擺喺 `RING_SLOTS`（-54°、-18°、18°、46°、128°、162°、234°，避開缺口）：🎰 Santa RNG、⭐ Star Forge（`FESTIVE_STAR_SPOT`）、🛷 Santa 雪橇 + 🎅 Parade、❄️ Season 牌 + 📅 倒數牌、🥚🪽 Fly for Eggs、🎮 小遊戲傳送門、😈 Krampus 傳送門（面向 Hub）。每個位一塊唔同顏色嘅圓形花紋地毯 + 禮物堆；🧝 小精靈沿住圈行、兩張工作枱喺位之間。
- **一樓（地面）**：🎄 大聖誕樹 + 月曆 (17.5, 22)、🚂 Jolly Train 車站 + 路軌（x 26.5–30.7，z 6–42，沿東牆）搬返落 Hub 入面東邊（12 月牧場收埋咗嗰度）。
- **🧗 貼牆跳**（main.js `tryWallClimb`／`updateWallClimb`，數值 `WALL_JUMP`）：喺 Hub 入面貼住圍牆（離牆 2.4 米內）、望住牆撳跳（手機 JUMP 掣一樣）→ 黐住牆滑少少，再一下彈上塊地（0.8 秒，有光圈）；缺口嗰度唔得。落返去：由塊地內邊行出去，跌返落 Hub（外邊、缺口邊有欄杆行唔出）。樓梯、牆門拆咗。
- **樹 / 牆外塔**：大木板地附近（110 米內）唔再種牆外樹、唔起牆外塔（遮住）；改喺塊地外邊一圈花槽種樹（松樹有燈 + 星、綠樹）+ 旗桿（綠／紅旗）。
- **靚啲**：暖色木板一圈圈兩隻色、內外深色木邊 + 金線、外邊欄杆有燈柱 + 花環 + 彩燈、內邊矮石邊 + 燈泡；全部焊入新圍牆嗰幾舊（0 個新 draw call）。
- **測試**（無畫面 Chromium，電腦 + 手機）：未開 = 同以前一樣（只係另一個 agent 嘅 Star Forge 臨時位喺 (-28, 12)）；開咗：貼牆跳由 (36.4, 24) 上到 (40.2, 24) 7.8 米、缺口嗰度跳唔會上；塊地上 Santa RNG、Star Forge、Santa、Season Pass、Fly for Eggs 嘅 E 提示都出；地面月曆 E 提示出；生態區 1 照行、前院照鎖；冇 console error。
- **Draw call**（未開 → 開咗，冇寵物／野生動物）：電腦中畫質：出世點北 1,365 → 1,462、南 1,466 → 1,504、Safety Zoo 854 → 916、Mini Gym 1,154 → 1,124、聖誕區 531 → 377、東南 827 → 817；手機最低：292 → 291、385 → 308、409 → 442、183 → 183、243 → 132、136 → 149。電腦多咗嘅主要係聖誕樹 + 車站而家喺 Hub 入面（出世點望到），塊地本身冇加 draw call。
- 相：`docs/pics/hubx3-*.png`（aerial、deck-east、deck-southwest、gap-biome-path、gap-park-gate、ground-tree-train、krampus、fly-for-eggs、phone）。

## Issue #41：❄️ 4 個冬天升級（2026-12-24）
- 小朋友：「first of all animal rescue the platform has to be good and 2 new treadmill + student table + plot + happy machine upgrades」。名同價錢係小朋友；加成同外觀係我揀（跟返之前每級嘅升法）。
- 🌨️ **跑步機／學生桌 Lv22 Snowstorm**：300Qa（`SNOWSTORM_TRAINING_COST`）、每秒 +3B–5B（`SNOWSTORM_GAIN`；2026-12-24 小朋友話「balance it」，由 25M–40M 調高）。冰藍霜花六角平台 + 雪堆 + 冰晶、會轉嘅雪花法陣、冰柱門框（雪磚底、橫樑垂冰柱、柱頂細雪花）、後面雪龍捲風（一層層風帶 + 斜紋雪風錐 + 入面發光大雪花 + 冰碎片打圈）、頂上暴風雪雲（間中閃藍光、落雪）、四周風帶、打旋雪粒子、兩盞霜燈；每 6 秒一陣大風（風帶加速 + 地上雪浪圈）。
- 🐺 **跑步機／學生桌 Lv23 Winter Claws**：500Qa（`CLAWS_TRAINING_COST`）、每秒 +4.5B–7.5B（`CLAWS_GAIN`；由 40M–65M 調高）。黑冰八角平台（藍紅發光裂紋）+ 地上三組紅爪痕、兩隻巨型冰爪由地底伸出嚟夾住螢幕（每隻 4 支彎爪，會呼吸）、螢幕上面冰狼頭骨（白冰獠牙、彎角、紅眼）、後面一排黑冰尖刺 + 血紅月、兩個爪托紅／藍光球；每 7 秒「抓」一下（空中紅藍爪痕劃過、紅眼爆光、冰爪收實、地上震波）。名牌升高咗（頭骨喺原本位）。
- 👑 **繁殖機 Lv9 Snow Lord**：1Qa、快 83%（`timeFactor` 0.17）、一次 3 隻、28% GIANT、50% ⚔️ GODFALL + **30% 🧊 FROZEN**（`frozenChance`）。外觀：冰台 + 霜花法陣 + 皇家地氈、後面三級樓梯冰王座（藍絨、五支冰尖塔、發光雪花紋章、冰柱）、王座上面浮住會轉嘅冰皇冠、兩支銀旗桿 + 會飄嘅皇家藍旗、前面兩堆水晶柱（頂上浮冰晶）、三個冰座（放咗幾隻就亮幾個）、落雪。
- 🌌 **繁殖機 Lv10 Winter Godlike**：10Qa、快 86%（0.14）、一次 3 隻、30% GIANT、50% GODFALL + **40% 🧊 FROZEN + 25% 🏔️ TUNDRA**（`tundraChance`）。外觀：冰台 + 兩層符文法陣（反方向轉）、四支發光符文冰碑、後面北極光簾（shader，會流動、波浪）、名牌後面浮住冰光環（冰尖 + 光圈 + 符文帶）+ 一對冰翼（會拍）、天降光柱、斜斜轉嘅浮空符文環、三個冰座、光點沿光柱升。
- 機會率／倍數係我揀（FROZEN ×6、TUNDRA ×4 用返原本變異），變異疊落去；收寵物有「❄️❄️ WINTER MUTATION!」公告（`newlyWinter`）。
- 👑 **地塊 Lv14 Snow Lord**：1Qa（`PLOT_SNOWLORD_COST`）、+2 隻位、錢再 ×3（總共 ×27）。冰磚矮牆 + 雪頂 + 水晶柱（掛細皇家旗）、閘口兩座冰塔 + 浮住冰皇冠、中間霜花法陣 + 兩圈冰環 + 落雪、內邊冰晶群 / 三角旗。
- 🌌 **地塊 Lv15 Winter Godlike**：10Qa（`PLOT_WINTERGOD_COST`）、+2 隻位、錢再 ×3（總共 ×81）。半透明冰欄杆 + 光欄、符文碑（頂上細冰光環會轉）、閘口大冰光環 + 光柱、中間一圈北極光簾 + 符文法陣 + 天上平放嘅大冰光環 + 光點升。
- 註：Snow Lord（1Qa）比 Lv13 Godfall（75B）貴好多，冇平過之前；不過比 Lv22 跑步機（300Qa）平，因為係另一條升級線。
- 檔案：`src/winterKit.js`（共用：雪花／彎爪形狀、風帶、北極光 shader、紋理）、`src/winterTiers.js`（Lv22／23）、`src/winterLords.js`（繁殖機 + 地塊）；數值喺 `balance.js`（`MACHINE_LEVELS`、`SNOWSTORM_*`、`CLAWS_*`、`PLOT_SNOWLORD_*`、`PLOT_WINTERGOD_*`）。
- 效能：4 款新外觀**第一次升到先起**（`userData.lazy`／`ensureWinterMachine`／`skins.lazy`），冇升到嘅玩家開遊戲唔使起；之後照用 motionMerge 焊（起完要留返 `userData.__mm`，唔係成部機會當佢係唔郁嘢焊埋）。旗（頂點動畫）同北極光 shader `mmSkip`。舊存檔照用（等級只係加多兩級）。
- Index：Treadmills／Student Tables 23 款、Machines 10 款（FROZEN／TUNDRA 機會率有顯示）。
- 相：`docs/pics/winter-tiers-*.png`（`-index-0..3` = Index 圖鑑縮圖：Snowstorm、Winter Claws、Snow Lord、Winter Godlike）。
- 測試（無畫面 Chromium，低畫質）：升級價錢／加成／位數／倍數啱；Index 23 款跑步機、10 部機；Lv10 機收 300 隻：FROZEN 38–44%、TUNDRA 18–30%（三次平均 22%，隨機）；等 motionMerge 焊完（2 分鐘）全部外觀仲喺度、冇 console error。

## Issue #41：🎆 New Year event（2027-01-01）
小朋友：「a new resolution list event which every hour you'll have to go around riding a dragon and collecting resolution lists there are 5 different kinds and the dragon wisher needs different ones everytime so you'll have to catch on faster and you'll have a track to how many lists collected and then new season and a new 175% your best pet called hydra dragon divine rarity and admin abuse to animal rescue ... and there will be the new 2027 mutation and the fireworks mutation and the dragons mutation」
- **開關**：`src/data/newYear.js`（所有數值都喺度）：`NEW_YEAR_FIRST_DAY` 2027-01-01 → `NEW_YEAR_LAST_DAY` 2027-01-31；`NEW_YEAR_ON` 載入時計一次。控制面板 🎉 Events「🎆 New Year Event」Force ON／OFF／By date（localStorage `animal-rescue-newyear-force`，會 reload）+ 即刻開活動、Frenzy、Sky、+lists、+Wish Stars、俾 Hydra、俾 3 粒新 Shard、傳送去 Wisher、開 Track、重設。
- **📜 Resolution List 活動**（`src/newYearEvent.js`）：每個鐘 **:10–:20**（`RES_START_MINUTE`／`RES_MINUTES`；唔撞 Jolly Train :25、Reaper :30、Festive Star :35、Rune Sky :50）。
  - 🐉 **Dragon Wisher**（原創翠綠金色老龍，`src/newYearModels.js` `buildDragon(WISHER_SCHEME)`）飄喺 Hub 南路（0, 52）上面 8.5 米，面向北；地上金圈 = 撳 E 範圍（5.5 米）。平時 E = 📜 Resolution Track 面板；活動期間有光柱，E = 騎 🐲 紅金色細龍。
  - 🐲 **騎龍飛**：WASD 飛、望邊飛邊（包括上落）、Space 升、C／Ctrl 降、E 落地；手機：搖桿 + JUMP 升。速度 `DRAGON_FLY_SPEED` 16、離 Hub 中心最多 `DRAGON_FLY_MAX_R` 96 米。抱住動物唔騎得；入短片／Dimension／Bunker 自動落地。
  - 天上 30 張卷軸（`RES_LISTS_IN_SKY`，Frenzy ×1.5），5 種：💪 Fitness／📚 Learning／🌱 Nature／🤝 Kindness／🎨 Creativity（`RES_KINDS`，每種有一句好嘅新年願望）。飛過（3.8 米）就執到，2.5 秒後喺第二度再出。
  - Wisher 每次要**唔同嘅組合**（同上一次唔同）：第 1 次 3 張 2 種，之後每次 +1 張（最多 9 張、3 種）；時間 95 秒，每次 −7 秒（最少 35 秒）＝「catch on faster」。飛返 Wisher 10 米內就交：💰 max($5,000, 你每秒收入 × 90 秒)、✨ 3 Wish Stars（每連續 3 次 +1）、⭐ Season XP。超時 = 連勝歸零、換第二個要求。
  - 📜 **Resolution Track**（成個 1 月嘅總數 `state.nyRes.total`）：10/25/50/80/120/170/230/300/400/520/700 張（`RES_TRACK`），獎品：錢、Wish Stars、Boost、🎆/🎇/🐉 Shard、Royal Chest、300 張 = 🧑 2027 Dragon Ranger 皮膚、700 = Astral Reroll。喺 Wisher 度領。
  - HUD：左上 📜 卡（時間、要求 + 進度條、🎒 袋、Track 數），右下活動表有「下一場幾時」；開住面板會收埋。
  - 存檔：`state.nyRes = { total, claimed, delivered, best }`、`state.wishStars`。
- **🎆 New Year Sky**：活動期間 + Admin Abuse act `newYearSky` + 控制面板：遠處柔和煙花（一個 Points，唔閃、冇燈）；`aaWeather.newyear` → 新出嘅野生動物 12% 🎆 2027、8% 🎇 FIREWORKS、4% 🐉 DRAGON（`NY_SKY_CHANCE`），開始嗰陣已經喺度嘅都擲一次。
- **3 個新變異**（`MUTATIONS` 加 `y2027`／`fireworks`／`dragon`，錢 ×7／×8／×10）：特效 `src/fireAura.js` `BUILD.y2027`（頭頂發光「2027」牌 + 彩紙 + 星光圈）、`BUILD.fireworks`（頭頂細煙花，柔和淡出）、`BUILD.dragon`（一條細紅金龍繞住飛 + 頭上細龍角 + 火星），皮膚色 `SKIN`。Shard 自動 `shard_y2027`／`shard_fireworks`／`shard_dragon`（`gears.js`：2027 = Legendary，其他 Mythic），變異動畫照用。
- **🐉 Hydra Dragon**（`src/hydraDragon.js`）：新稀有度 **Divine**（`RARITIES` 喺 Eternal 之後，`chance: 0` 唔會野生出，彩虹金色 `#ffe27a`；全部稀有度表都加咗）。收入 = 你最勁「其他」寵物 × **1.75**（`HYDRA_BEST_MULT`，同 Luminous Cthulhu 一樣計法，最少 $1,000/秒）。五個頭（額頭寶石 = 5 種 Resolution 顏色）、金紅身、金翼、背後轉緊嘅光環；頸一波波擺、間中張口、簽名動作五頭向天吼。拎法：Season 2 tier 30，或者 Season Shop 1,500 ✨。快捷欄 Divine 框係彩虹金色。
- **🎆 Season 2: Dragon New Year**（`src/seasonXp.js` `SEASON_KIND`／`SEASON_CFG`；Winter 數據冇刪，進度分開存 `state.seasonPassNY`）：30 tier、每 tier 600 XP（`NY_PASS_TIERS`、`NY_XP_PER_TIER`）；XP：卷軸 +4、交 Wisher +30、救動物 +20…；每日 2 個 New Year Challenge（每個 10 ✨）；Seasonal Shop 用 ✨ Wish Stars（`NY_SHOP`：Royal Chest、Boost、3 粒 Shard、2027 Dragon Ranger 350、Hydra 1,500）。面板紅金色主題（`body.season-ny`）。
- **🧑 2027 Dragon Ranger**（`skins.js` `ranger2027`、`rangerOutfits.js`）：龍角、金頭帶、「2027」心口、會郁嘅翼、細煙花。
- **📢 Admin Abuse**（`src/adminAbuse.js`）：`AA_JAN_3`（2027-01-03 星期日：慶祝 ⚔️ Godfall + 🌠 Starfall 開幕 → 西閘；New Year Sky ×3、Resolution FRENZY ×2（每張當 2 張）、Godfall／Starfall 出有新變異嘅動物、Titan Peaks、Starfall 天氣、Eclipse、Limited Royal Skywhale、大禮物有 3 粒新 Shard）；`AA_JAN_10` = 之後嘅星期日（冇「今日開幕」字眼），直到有新劇本。控制面板 📢 有「🎆 Start the Jan 3 New Year AA」；「Start now」而家揀今日或者下一份劇本。新 act：`newYearSky`、`resolutionFrenzy`（main.js handlers）。
- 測試：`game.newYear.start()`／`mount()`／`flyTo(i)`／`fill()`／`deliver()`／`collect(n)`／`claim(at)`／`claimAll()`／`sky(Date.now()+60000)`／`frenzy(Date.now()+60000)`／`land()`／`stop()`／`status()`。
- 相：`docs/pics/ar-newyear-wisher.png`、`-ride.png`、`-track.png`、`-hydra.png`、`-mutations.png`、`-pass.png`、`-sky.png`、`-frenzy.png`、`-ranger.png`。
- **要小朋友決定**：Wisher 個位（Hub 南路）、活動時間 :10–:20、Hydra 兩個拎法（tier 30 + 1,500 ✨）、變異倍數 7／8／10、Divine 顏色、Frostfall Phoenix 仲係 ×2（比 Hydra ×1.75 高）要唔要改、Wish Stars 冇上限。

## Issue #41：🐉☄️ 1 月 9 號 Wings + Trail 更新（2027-01-01）

小朋友：「new wings new trail in rescue and fly」。1 月 9 號（本地日期）先開，之前商店寫「Coming January 9th」🔒。兩個遊戲一對（同一套樣）。

- **樣（共用）**：`src/celestialWings.js`（龍翼：上臂 → 前臂 → 4 支指骨；星空膜 ShaderMaterial：流動極光色帶、閃星、葉脈、發光後邊、菲涅耳邊、拍翼波浪；後邊一排會擺嘅星光羽 InstancedMesh；金色骨線 + 關節寶石；背後新月徽、星塵粒子、光暈；`celestial`／`aurora` 兩款顏色；低畫質冇羽、少粒子）、`src/cometTrail.js`（彗星：脈動星光頭 + 面向鏡頭嘅光帶（外層彩色 + 內層光芯，金 → 天藍 → 紫 → 粉紅）+ 會跌嘅星塵）。
- **Animal Rescue**：🐉 Celestial Dragon Wings（💰 20T）+ ☄️ Starlight Comet Trail（🍀 x15 luck，💰 20T，`data/luck.js` `comet: true, update: true`），兩樣都喺 🍀 Luck Machine 買。翼 = 護林員背後裝飾（第三身見到，`src/wingsUpdate.js` 黐喺 `thirdPerson.avatar.torso`，`mmSkip`），地上摺埋、半空打開、起跳拍翼。🪂 滑翔：著住翼半空撳住 Space／JUMP = 最快跌 `WINGS_GLIDE_FALL`（4.5 米/秒，0 = 冇；`moveOpts.glide`，Kingdom Parkour 浮島／騎寵物唔滑翔）。數值 `src/data/wingsUpdate.js`（`WINGS_UPDATE_DATE`、`AR_WINGS`）；存檔 `state.ownedWings`、`state.wings`、`state.wingsUpdateEarly`。
  - 提早開：控制面板 🎉 Events →「🐉☄️ Wings + Trail update」（Open early／Give + wear／Wings on/off／Comet Trail on/off／Go to the Luck Machine）。
  - Dev console：`game.wingsUpdate.open() / lock() / status() / giveAll() / wings(true|false) / trail(true|false) / go() / shop()`。
- **Fly for Eggs**：見 `docs/fly-for-eggs/design.md`「1 月 9 號 Wings + Trail」。
- 圖：`docs/pics/wings-ar-*.png`、`docs/pics/wings-ffe-*.png`。
- 未做：第一身睇唔到自己對翼（要拉遠／第三身）。
- **v2（2027-01-01，小朋友：「THE WINGS DONT FOLD IN FLY GAME AND IT LOOKS LIKE THE REST」「theres NO GOD DAMN WINGS IN ANIMAL RESCUE」）**：
  - 🪽 真摺翼（`src/celestialWings.js` `FOLD`／`foldXY`／`applyFold`）：以前「摺」其實淨係縮細 + 向後擰，睇落似一把扇。而家好似蝙蝠／龍：指骨連膜收埋貼住前臂 → 前臂喺手踭摺返貼住上臂 → 內膜收窄，成隻翼變窄窄一條 V 字企喺背脊（翼尖喺膊頭上面）；起跳約 0.4 秒打開（smoothstep）。每對翼自己一份 geometry（CPU 改頂點，淨係 fold 值變先改）。兩個遊戲一齊用。Celestial 加咗背後轉緊嘅 💫 星環（`ring`）。
  - 📣 Animal Rescue：第一次（`state.wingsNewsSeen`）得閒 4 秒彈「🐉 NEW」卡（`extraPanels.wingsNews`，有真翼相 `wingsPic()`）：🧭 Show me the way = Luck Machine 上面紫色光柱 + 箭咀 + 頂部方向牌（行到 6 米內／開 Luck Machine 就收）；⚡ Take me there = 傳送；Later。🛍️ Skin Shop 加「🐉 Wings NEW」分頁（`hud.js` `setShopExtraTab`）。買／著翼嗰陣喺第一身 → 自動轉第三身（zoom 5）；第一身半空畫面兩邊見到翼尖（`#wu-fp`）。價錢照舊 20T（小朋友有 1Qa，唔係買唔起，係搵唔到）。
  - Console：`game.wingsUpdate.news() / guide() / resetNews()`。圖：`docs/pics/wings2-*.png`。

## Issue #41：🎬 Animal Rescue 預告片（2027-01-01）
小朋友睇完 One Block 預告片：「ABSOLUTE CINEMA OH YEAH」「ANIMAL RESCUE NEXT?」；之後加：結尾要講每個星期日有 Admin Abuse 更新。
- 片：`docs/trailer/animal-rescue-trailer.mp4`（約 52 秒，1080p30，H.264 + AAC），封面 `docs/trailer/animal-rescue-trailer-poster.png`，截圖 `docs/trailer/frames-ar/`。公開版 `public/animal-rescue-trailer.mp4` → https://afreakydapizza.github.io/animal-rescue-game/animal-rescue-trailer.mp4
- 次序：圓形 Hub + 大 O 木板地 → 護林員出發 → RESCUE.（借熊貓、Lumberjack 追、抱返 Hub）→ EXPLORE.（沙灘、北極、礦山、王國、雪原、Godfall）→ BREED.（Safety Zoo 變異寵物、Happy Machines、跑步機／學生桌）→ BATTLE BOSSES.（Ice Mammoth、Mountain Titan、實驗室 Boss、Pumpkin Reaper Dragon、Catch & Tame）→ THE NEW YEAR DRAGON UPDATE（New Year Sky 煙花、Dragon Wisher、騎龍、Hydra Dragon、Celestial Dragon Wings 滑翔）→ Admin Abuse 金禮物 →「ANIMAL RESCUE / NEW YEAR DRAGON UPDATE」→ 結尾「OUT NOW · NEW UPDATES EVERY SUNDAY · WITH ADMIN ABUSE · PLAY FREE IN YOUR BROWSER」+ 網址。
- 做法：真遊戲畫面，`docs/trailer/tools/ar/`（`harness.py` 虛擬時鐘（rAF、performance.now、Date、setTimeout 都跟）+ 自己一部電影鏡頭（玩家鏡頭唔郁），跳開場、自動畫質鎖高；`page.js` 幫手（按掣、傳送、Boss 追住但唔捉到）；`save.py` 預告片存檔（寵物 + 變異、升級）；`shots.py` 每個鏡頭一個 script；`edl.py` 剪接表（用拍子計，128 BPM）；`music.py` 自己用 numpy 合成嘅開心冒險音樂；`compose.py` 調色、字、彩色字卡、結尾卡）。字體 Lilita One + Fredoka（OFL，`docs/trailer/tools/fonts/`）。鏡頭 frame 存 `docs/trailer/shots/ar/`（唔入 git）。
- 注意：Krampus' Dimension 喺無頭 Chrome（GPU 同 SwiftShader 都係）一入就 crash → 冇放入片。HUD 係 DOM，canvas 影唔到 → Admin Abuse 用金禮物鏡頭 + 大字。

## Issue #41（2027-01-02）：聖誕嘢收埋 + Skywhale 修正 + 🐉 Dragon New Year Plaza + 🧙 Wishing Master
小朋友：「I thought ALL OF THE CHRISTMAS STUFF IS GONE INCLUDING KRAMPUS DIMENSION … WHY IS THERE A ROYAL SKYWHALE ON TOP OF THE HUB SIGN AND THE DRAGON EVENT LOOK UGLY IT SHOULD BE WHERE THE CATCH AND TAME WAS」＋「don't show the past updates bosses like the pumpkin reaper dragon」＋ Wisher 改名 Wishing Master、係一個老伯伯。
- **聖誕嘢全部跟 `WINTER_EVENT_ON`（12 月／控制面板 Force ON）**，code 冇刪，下個 12 月自動返嚟，進度冇郁：
  - 大 O 木板地（`HUB_EXPANSION_ON = WINTER_EVENT_ON && …`，連小精靈、倒數牌、Festive Star 廣場）。
  - 😈 Krampus 傳送門 + 牌（main.js 非季節用 stub）→ Krampus' Dimension、Frostway、❄️ Snowy Bunker／Jolly Train 要等 12 月。
  - 🎰 Santa RNG（stub）、🌟 Festive Star／⭐ Star Forge（`isFestiveOpen` 要 `WINTER_EVENT_ON`；已有嘅 Star Lasso 等照用得）。
  - Christmas Square、聖誕樹、雪橇、Parade、車站、月曆、雪地 Hub、冬天牌、短片觸發本身已經跟 `WINTER_EVENT_ON`。
- **🥚 Fly for Eggs 傳送門** 搬落地面：`FLY_PORTAL_GROUND`（`data/hubExpansion.js`，約 (-9.0, 55.3)，南路西邊背靠牆）；`buildFlyPortalFrame`／`createFlyForEggsGround`（`hubExpansion.js`）。
- **🎃 Halloween**：`HALLOWEEN_ON = false`（balance.js）已經收埋 Halloween 傳送門、Pumpkin Reaper Dragon 警告／倒數／公告、Witch Tower、Hell；Evil Snowman／Robot Krampus 淨係喺舊 Admin Abuse 劇本。Hub 冇 Reaper。小朋友可能係喺新 trailer（BATTLE BOSSES）見到。
- **🐋 Royal Skywhale 喺 Hub 牌上面**：`enchanted.js` 王國 `update` 離開視野會提早 return，`whaleG` 從來未擺過位 → 停喺 (0, KINGDOM_Y, 0) = 北閘「Biome 1」牌正上面。而家一起就擺去王國上空。
- **🐉 Dragon New Year Plaza**（`src/dragonPlaza.js`，`NY_PLAZA_ON = NEW_YEAR_ON && !WINTER_EVENT_ON`）：1 月 Catch & Tame 區收埋（`TAME_AREA_ON`，2 月返嚟）。龍門牌坊（「HAPPY NEW YEAR 2027 / DRAGON PLAZA」）、紅地氈、翡翠金圓台（`DRAGON_PLAZA` cx 23 cz 28，r 3.4）、貼牆舞台亭（鼓、鑼、2027）、東北角金龍噴水池 (33.4, 16.8)、兩個煙花架、梅花樹、石燈籠、6 支掛旗、燈籠串（InstancedMesh）；唔郁嘅全部 hubKit 焊做一舊。
- **🏪 4 個攤位位** `DRAGON_PLAZA_STALLS`（`data/newYear.js`，每個 4 × 3 米金邊石板）：🐾 Pet (18.6, 20.2) 面南、🧬 Mutation (27.4, 20.2) 面南、🎒 Gear (18.6, 35.8) 面北、✨ Wishing (27.4, 35.8) 面北。之後另一個 agent 起攤位。
- **🧙 Wishing Master**（`src/wishingMaster.js`）：原創方塊老伯伯（白長鬍鬚、紅金長袍、學士帽、翡翠珠拐杖），摸鬍鬚、揮手（近你時密啲）、個頭望住你；隻翡翠龍仔（`buildWisherDragon` 縮細）喺膊頭隔籬飄。企喺圓台，面向西；`WISHER`／`wisherFront` 喺 `newYearEvent.js`；所有「Dragon Wisher」字改晒。
- **🐲 騎嘅龍**（`src/dragonModels.js` `buildMountDragon`）：紅金西方飛龍（翼會屈、角、背刺、尾鰭、馬鞍），`MOUNT_SCALE` 1.3。
- 圖：`docs/pics/ar-jan-*.png`。

## Issue #41：🌠 Starfall Heights + ⚔️ Godfall 搬去 ❄️ Winter Tundra 後面（2027-01-02）
小朋友：「next update is starfall heights and godfall biome which the tundra biome at the end wall will be the starfall heights biome first then godfall」
→ 一條直路（好似其他生態區咁駁住）：… 👑 Kingdom → ❄️ Winter Tundra → 🌠 Starfall Heights → ⚔️ Godfall。
- **位置**（全部喺 `src/data/biomeList.js`）：中線 `CHAIN_X` = 30（雪原尾牆右邊；左邊係結冰瀑布、中間係冰王座）
  - 🌠 星門：雪原尾牆（z −896，天空島高度 13 = `CHAIN_SKY_Y`）；尾崖切開 12 米（`tundraArt.js` cliffLine gap），雪原石底短咗
  - 星門平台 `STAR_PASS`（z −892…−912，y 13）→ 🌌 星光大樓梯 `STAR_STAIR`（30 級，每級 0.433 米 × 0.6 米，z −912 → −930，落返地面 0）
  - 🌠 `STARFALL_RECT` x −30…90、z −932…−1108（閘口 `STARFALL_GATE` 喺南面 z −932；Boss Meteor Colossus 喺北面 `minZ + 22`）
  - 🏞️ 峽谷 `CHAIN_LINK`（z −1108…−1134，中間「日月羅盤」，一半星光青苔一半金色雲石）
  - ⚔️ `GODFALL_RECT` x −30…90、z −1134…−1310（閘口 `GODFALL_GATE` 南面；Boss Fallen Archon 喺北面）
  - `BETWEEN_BIOMES_SPAWN` = 峽谷中間；`GODFALL_BIOME_SPAWN`／`STARFALL_BIOME_SPAWN` = 入咗閘 14 米；`STARFALL_ARRIVE` = 雪原入面星門前面；`TITAN_PEAKS_SITE` = Godfall 雲石圓場（30, −1196）
- **美術**：`godfallArt.js`／`starfallArt.js` 照舊用舊位置起（`ART_*` 美術座標），`celestialWorld.js` 用 `frameGroup` 成組搬過去：Godfall 平移、Starfall 轉 180°（冇鏡像，字照正）；`addCollider` 經 `artToWorld(GOD_FRAME/STAR_FRAME)` 轉世界座標。
  - Starfall：地板伸到樓梯下面；後面懸崖中間開峽谷；月牙石拱變門口（底座變薄石板，淨係兩條柱撞到）；北面遠山唔起（嗰度係 Godfall）；入口嗰邊一幅 60 米高「夜幕」（`buildStarVeil`，由雪原望過去一邊白天一邊夜）
  - 新嘢（`celestialWorld.js`）：`buildStarGate`（雪原嗰邊兩條冰晶柱 + 星環 + 星空漩渦門 `portalMaterial` + 兩面牌；未開 = 漩渦封住 +「🔒 Opens January 3rd!」，開咗漩渦淡出）、`buildChain`（平台、樓梯、水晶燈欄杆、峽谷地板 + 日月羅盤 + 燈）
  - 光：落樓梯慢慢變夜（`celestialTarget` 用 `inStarStair`），峽谷由夜變金光
- **玩法**：`isWalkable` 要 `celestial.open && tundra.open`；夜晚落閘（以前 Godfall 夜晚都開，而家一樣帶返 Hub）；`whereIs`：星門 + 樓梯 = Starfall，峽谷一半一半；Boss 牌兩個都向南；野生動物兩區都喺 `minZ + 40…150`；Boss 追人：Godfall → 峽谷 → Starfall → 樓梯（高度直接計，Boss 一格跨幾級）→ 之後用雪原 Boss 規則（雪原 → 王國 → 條橋 → 通道，追到 Hub 門口）（`bosses.js` `clampCelestial`）。
- **拆咗**：🌗 Celestial Crossroads 大道、Hub 西閘（閘門、兩扇門、牌）、`CROSSROADS`／`HUB_WEST_LANE`／`inCrossroads`／`CROSSROADS_NAME`。Hub 西面而家一直係普通牆（`westGateFill`）+ 牆外風景（`hubOutskirts` `update(false)`）；`HUB_WEST_GATE` 留低俾 12-13 片尾（`aaStory.js`）。
- **舊存檔**：企喺舊位置（`OLD_CELESTIAL_AREA`，行唔到）1 秒 → 送返 Hub 西邊 + 提示（`main.js`）。
- **控制面板**：Teleport 有 🌠 Star Gate、🌗 Canyon、兩個生態區、兩隻 Boss（夜晚會跳去白天）；Unlocks「Open early」照用 `state.newBiomesOpen`；1 月 3 號 Admin Abuse 講「去雪原尾、行入 🌠 Star Gate」。
- 測試：`game.celestial.go('gate'|'between'|'starfall'|'godfall')`；圖 `docs/pics/ar-starfall-chain-*.png`（1 未開、2 開咗、3 樓梯、3b 由下望上、4 Starfall、5 月牙石拱、6 峽谷、7 Godfall）。

## Issue #41（2027-01-02）：🏪 Dragon Plaza 4 間舖 + ✨ GOLD event + 🎆 Season 2 Pass v2
小朋友：「there are shops in the dragon plaza you can restock like the pets shop, mutation shop, gear shop, and the wishing shop. the wishing shop can wish you stuff that you get next week. in the dragon event theres a small chance to have gold event which gets on the wishing mutation and gold mutation on pets. the mutation shop owns the random mutation pack, 2027 shard, fireworks shard, wishing shard, money shard, alien shard, meteoric shard and more and this time the new seasonal pass needs to be good」
- **4 個攤位**（`src/plazaShops.js` 玩法、`src/plazaShopModels.js` 樣、數值 `src/data/plazaShops.js`）喺 `DRAGON_PLAZA_STALLS`：紅柱 + 兩層翡翠屋頂 + 燈籠 + 前後都有招牌、每間唔同貨品擺設；原創店主（🐾 Nana Plum 同隻小熊貓、🧬 Professor Fizzwick 護目鏡 + 燒瓶、🎒 Tinker Tao 安全帽 + 扳手、🌠 Lumi 星星魔杖），揮手 + 望住你。行近撳 E 開面板（紅金色，手機 OK）。
  - **Restock**：全部人每 15 分鐘（真鐘，`RESTOCK_MINUTES`）換一批（seed = 舖 + 時段），每樣有限量；「🔄 Restock now」用 ✨ 15（`RESTOCK_NOW_STARS`）即刻自己換一批。
  - 🐾 **Pet Shop**：6 隻（稀有度權重 `PET_RARITY_WEIGHT`，14% 特別寵物），有機會帶 2027／Fireworks／Dragon／Money 變異；價錢跟寵物收入同你自己收入（`PET_PRICE_SEC`／`PET_INCOME_SEC`），或者 ✨（`PET_STARS`）。
  - 🧬 **Mutation Shop**：🎲 Random Mutation Pack 一定有（$500K 起／✨30，限 5 個，開嘅時候有轉輪動畫，可能開到 🥇 GOLD／🌠 WISHING Shard），再加 7 粒 Shard（2027、Fireworks、Wishing、Money、Alien、Meteoric、Gold、Dragon、Fire、Eclipse、Frozen、Cosmic、Starfall、Time、Astral 入面抽）。
  - 🎒 **Gear Shop**：6 樣（Royal／Festive／Meteor／Demonic／Rune Chest、Astral Reroll、Ride Shard、Leash、Star Lasso、Starlight Lantern、5 款 Boost）。
  - 🌠 **Wishing Shop**：6 個願望（`WISH_LIST` 15 款：Golden Tyrant 🥇、Royal Skywhale 🌠、Starfrost 🐉、Sunlion 🎆、Star Wisher 🌠、Gold／Wishing Shard ×2、New Year bundle、Astral ×2、✨ 袋、Royal ×12、Festive ×3、2h Boost、6h 收入、🏮 Lantern Keeper Ranger）。**7 日後（真時間）先到**（`WISH_DAYS`），最多同時 6 個（`WISH_MAX`）；到咗彈「🌠 Your wish came true!」卡（撳外面 = 之後喺攤位領）。GOLD event 期間許嘅願 = 金色願望（寵物有機會變 GOLD、Gear +1）。存 `state.wishes`。
  - 每買一樣 ⭐ +15 Season XP（`shopBuy`），許願 +40（`wish`）；新 Challenge「Buy N things in the Dragon Plaza shops」。存 `state.plaza`。
- **✨ GOLD event**（`newYearEvent.js`）：每次 📜 Resolution List 活動有 `GOLD_EVENT_CHANCE` = 10% 變金色（用活動 key 做 hash，全部人一樣）：金色天 + 金色煙花 + 金光粒 + 金邊畫面 + 頂部橫額 + 卷軸變金 + 獎 ×2（`GOLD_MONEY_BONUS`）。期間新出嘅野生動物：🌠 WISHING 10%、🥇 GOLD 6%（`GOLD_WILD_CHANCE`），一開始已經喺度嘅都擲一次；Pet Shop 寵物 20%／12%（`GOLD_SHOP_CHANCE`）。控制面板 🎉 Events「✨ GOLD event now」、測試 `game.newYear.gold(秒)`。
- **新變異**（`MUTATIONS`，自動有 Shard `shard_<id>`）：🌠 WISHING ×11（星星 + 升起嘅天燈，Mythic shard）、🥇 GOLD ×14（金身 + 光環 + 金粉，Mythic shard）、💰 MONEY ×6（金幣圍住轉 + 銀紙雲，Legendary shard，淨係 Shop／Pack）。樣喺 `fireAura.js` `BUILD`／`SKIN`。
- **🎆 Season 2 Pass v2**（`NY_PASS_TIERS`，600 XP 一 tier，舊進度照用）：每格都有嘢 + 9 個 ⭐ 大獎格（`NY_GRAND_TIERS`）：
  1 ✨50 + 10 分鐘收入 · 2 Royal ×2 + Money boost · 3 Speed boost + ✨40 · 4 2027 Shard + 15 分鐘收入 · **5 Celestial Sunlion 🐉** · 6 Money Shard + ✨50 · **7 🏮 Lantern Keeper Ranger** · 8 Fireworks Shard + 30 分鐘收入 · 9 ALL boost + Festive Chest · **10 🏯 Dragon Temple 地塊皮膚** · 11 ✨80 + Royal ×3 · 12 Money Shard ×2 + 45 分鐘收入 · **13 Star Wisher 🎆** · 14 1h 收入 + Money boost · 15 Wishing Shard + ✨100 · **16 🐲 Jade Dragon Ranger** · 17 Astral + ✨100 · 18 Gold Shard + 1.5h 收入 · **19 The Golden Tyrant 🥇** · **20 🔥 Dragon Fire Trail** · 21 ✨150 + 2h 收入 · 22 Wishing + Dragon Shard · 23 Festive ×3 + ALL boost · **24 Royal Skywhale 🎇** · 25 Wishing + Gold Shard + ✨200 · 26 4h 收入 + Royal ×5 · 27 Dragon ×2 + 2027 ×2 + ✨150 · **28 Starfrost Immortal 🐉🥇** · 29 Astral ×2 + ✨300 + ALL boost 60 分鐘 · **30 🥇 GOLD Hydra Dragon + 🏆 Dragon Champion + ✨500**（全畫面慶祝：光芒 + 煙花點，DOM/CSS 冇新 WebGL）。
  - 新獎品種類（`newYearRewards.js`）：`income`（你每秒收入 × 秒數，最少 $10K）、`pet` + `mut`、`plotSkin`、`title`。
  - 🏮 Lantern Keeper／🐲 Jade Dragon Ranger 樣喺 `rangerOutfits.js`（`OUTFITS.lanternKeeper`／`jadeDragon`，`RANGER_SKINS` season）；🏯 Dragon Temple 地塊皮膚 `src/plotSkinsDragon.js`（Plot Skins 牌可以換）；🔥 Dragon Fire Trail `data/luck.js`（luck 12）。
  - 面板：NY 格仔大啲、3D 相（寵物 + 變異牌、護林員、地塊圓相、trail 色帶、金幣）、第 2／3 樣獎細圖示、⭐ 大獎格金邊 + NEW 牌；XP 來源加咗 Shop／Wish。
- 測試：`game.plaza.open/stock/buy/restock/wish/skip(7)/deliver/claimAllWishes/go`、`game.newYear.gold()`、`game.season.celebrate()`。無頭測試要 `#device-chooser` remove（唔係 hidden）先唔會當暫停。
- 圖：`docs/pics/ar-plaza-shops-*.png`、`ar-gold-event*.png`、`ar-season2-*.png`。
