# 對戰遊戲共用底層

範例：`src/games/game19/`（平台爭霸）。每款遊戲只需要三個部分：規則 `sim.js`、畫面 `view.js`、定義 `GameNNView.vue`。

## 1. 外殼 `arcade/ArcadeGame.vue`

選單、HUD、倒數、暫停、結算、戰績、大廳比分、靜音、全螢幕都由外殼處理。遊戲傳入一個 `game` 物件：

| 欄位 | 說明 |
|---|---|
| `id, title, heading, blurb` | `id` 為 `gameNN`，戰績會自動存到同名檔案 |
| `controls` | `[['left right', '移動'], ['attack', '攻擊']]`，自動換成兩位玩家的按鍵名稱 |
| `tips` | 字串陣列 |
| `createSim({ seed })` | 回傳模擬物件 |
| `createBot(id, { level })` | 回傳 `(sim) => 輸入`；用於單人練習、選單示範與測試 |
| `createView(THREE, canvas, { calm, sim })` | 回傳 `{ event(e, sim), frame(sim, dt, alpha, real), resize(w, h, ratio), dispose(), reset?(sim) }` |
| `hud(sim)` | `{ clock, hurry, plates: [{ value, unit?, heat?, gauge?, ready?, hp?, hpMax?, hpCells?, pips?, pipsMax?, note? }, …] }`；給了 `hpMax` 就會多一條血條，扣血時閃白、停住再緩降 |
| `result(sim)` | `{ scores: [a, b], rows: [{ label, a, b }] }` |
| `onEvent(e, ctx)` | `ctx = { say(文字, 'start'\|'hot'\|'lost'\|'small', 毫秒), cutin(玩家, 招式名), combo(玩家, 次數, 標籤), sfx, audio, slowMo(倍率, 秒), rumble(玩家, 強度, 毫秒), names, sim }`，`names` 是兩邊的顯示名稱（紅藍競賽時是隊員名字），文字裡不要寫死「玩家 1」 |
| 選填 | `goText, overText, theme: { page, chip }, plates: 'sides', gaugeName, ownMusic, onPause` |
| 選填：不用 Three.js | `three: false`，`createView` 的第一個參數會是 `null` |
| 選填：自訂按鍵 | `keys`（同 `createInput` 的 bindings）、`keyNames: [{ 動作: '顯示名稱' }, …]`、`pad`（手把對應）、`createInput`（整個換掉，需回傳 `read / rumble / clear / dispose`） |
| 選填：手機觸控 | `touch`，見第 6 節。沒填的遊戲在手機上會顯示「還不能用手機玩」 |

開發時 `window.__arcade` 提供 `sim, view, loop, start(bot), setBots([a, b]), tick(n)`，方便截圖與測試。

## 2. 規則 `arcade/core.js`

`createCore({ seed, seconds })` 處理倒數、頓幀、亂數與結束。遊戲只寫 `sim.update(inputs)`，每 1/120 秒執行一次，與螢幕更新率無關。

- `sim.emit(type, data)`：畫面與音效都由事件觸發，規則裡不碰畫面。
- `sim.hitstop(秒)`、`sim.finish(勝者 0/1，平手 -1)`、`sim.rnd()`（不要用 `Math.random`，測試才會穩定）。
- 選填：`sim.moving()` 回傳需要插值的物件（會自動存 `px, py`）、`sim.timeUp()`、`sim.idle()`、`sim.after()`。
- 工具：`noInput()`、`gain(sim, p, 量)`（能量條，滿了發 `gaugeFull`）、`chord(p, 輸入)`（同時按攻擊與重擊）。

## 3. 輸入 `arcade/input.js`

`createInput(bindings, { onBlur, pad })`。`bindings` 為每位玩家一個 `{ 動作: [e.code…] }`，**動作名稱可自訂**。`read()` 對每個動作回傳 `動作`（按住）與 `動作Press`（剛按下，不漏快速點按），另有 `x, y`（上為正）。

手把已內建 `left right up down jump attack power skill fire shield` 的對應；其他動作用 `pad: { 動作: [按鈕編號] }` 指定。

## 4. 音效 `arcade/audio.js`

`audio.sfx.*` 是內建音效。自組音效用：

- `audio.tone({ f, to, t, type, v, at })`：頻率、結束頻率、秒數、波形、音量、延遲。
- `audio.hiss({ t, v, f, to, q, type, at })`：濾波噪音。

## 5. 美術風格：高解析像素風

使用者已選定這個方向，所有遊戲共用。範例：`games/game19/render/`（`scene.js` 場面與特效、`world.js` 場景分層、`fighter.js` 角色動作）。

**規則**

- 世界畫在低解析畫布上（1 公尺 = 40 像素，畫面高 330～500 像素），由 `pixel/stage.js` 銳利放大。不要自己開 canvas 縮放，也不要混入向量圖、emoji 或平滑漸層。
- 角色與場景用 Blender 建模，算成帶法線圖的像素圖。角色約 90 像素高，全身約 48 色，外框 1 像素深色。
- 背景偏藍紫、低對比；角色、危險物與特效用高飽和亮色。玩家 1 紅、玩家 2 藍，兩人的輪廓也要不同。
- 特效用 `pixel/fx.js` 的 `RAMPS` 色階（白、亮、主色、暗），先亮後暗，不要整片蓋住角色。
- 每次命中至少要有：頓幀、受擊動作、短閃白、火花、數字、光源。大招再加鏡頭推近、壓暗背景與震動。

**`gl/screen.js`** 全站共用一張 WebGL 畫布。遊戲不要自己 `new WebGLRenderer`，一律用 `openRenderer(THREE, canvas)`（像素舞台已經處理好）；`dispose()` 只清自己的東西，不要呼叫 `forceContextLoss()`。離開時外殼會刪掉所有剩下的貼圖、緩衝與著色器，並拿掉掛在畫布上的監聽。開發模式可用 `__arcade.screenStats()` 看目前數量。

**`pixel/stage.js`** `createPixelStage(THREE, canvas, { calm, buffer? })`（`buffer: [寬, 高]` 是低解析畫布上限，預設 `[1024, 600]`，直式要看得更高才需要加大）

- 每格呼叫 `look(x, y, view, rate)` 設定鏡頭（`view` 是畫面高的像素數），最後呼叫 `render(dt, real)`。
- 效果：`shake(k)`、`flash(k, 色)`、`split(k)`、`focus(x, y, 秒, 倍率)`、`light(x, y, 色, 半徑, 強度, 秒)`（最多 8 盞，自動取最亮的）。
- 開打前外殼會自動呼叫 `warm()`，把隱藏的特效全部編譯、上傳一次，第一次出招才不會卡。**會用到的材質都要在 `createView` 時建立**（物件池至少先建一個），不要等事件發生才建立。不用像素舞台的遊戲，在 view 上自己提供 `warm()`。
- 載圖用 `texture(url)`，載完等 `loaded()`。`createView` 回傳 `ready`（Promise），外殼會等圖載完才開始。

**`pixel/sprite.js`** `createSpriteKit(stage)`

- `sheet(url, data)` 載入圖集與 `-n.png` 法線圖；`sprite(sheet, { z })` 產生角色；`image(url, w, h, { z, normal })` 產生單張圖。
- `frame(名稱, 第幾格)`、`at(x, y)`、`flash(色, 量)`、`edge(色, 量)`、`show(布林)`；`u.flip`、`u.rot`、`u.scale`、`u.alpha` 可直接改。

**`pixel/fx.js`** `createPixelFx(stage)`

- `slash` 刀光、`star` 命中、`ring` 衝擊波、`glow` 光暈、`puff` 煙、`pillar` 光柱、`crack` 地裂、`bolt` 閃電、`sparks` 火花、`gather` 聚氣、`dust` 塵土、`text` 像素字、`dot` 單顆粒子。每格呼叫 `update(dt)`。

**`pixel/text.js`** `createText(stage)`：畫在世界裡的像素字，`label(z).set(文字, x 像素, y 像素, { size, color, ink, align })`。**`pixel/quad.js`** `createQuad(stage)`：用著色器畫的小方塊，`quad(寬, 高, z, uniforms, 著色器)`。

**`pixel/celebrate.js`** 獲勝慶祝：`createCelebration(canvas, { winner, podium, calm })` 畫煙火與彩帶，`podium: true` 是大廳的完整頒獎台；`playFanfare(audio, final)` 播號角。單局獲勝的橫幅由外殼的 `arcade/WinnerBurst.vue` 自動處理，各遊戲不用自己做。

**HUD**：遊戲定義加 `theme: { pixel: true, page, chip }`，外殼會換成像素主題；`portraits: [圖1, 圖2]` 會在血條旁顯示頭像。

**素材**：原始檔在 `art/pixel/`（Python + `bpy`），輸出放 `frontend/public/assets/GNN/pixel/`。其他遊戲需要角色、道具或場景時，把清單交給「平台爭霸」討論串製作：名稱、大小（公尺）、需要的動作與格數、配色。

## 6. 手機觸控 `touch/`

`touch/device.js` 的 `isTouch` 判斷是不是手機或平板；電腦預覽加網址參數 `?mobile=1`。手機版沒有紅藍競賽與大廳比分，預設只有單人對電腦。

要讓一款遊戲支援手機，在 `game` 加上 `touch`，並在 `data/gameLobby.js` 標上 `touch: 'solo'` 或 `'duo'`（`tests/touch.test.js` 會檢查兩邊一致）：

- `help: [[名稱, 說明], …]`、選填 `blurb`：手機的操作說明。
- `stick: true`：左下角虛擬搖桿，輸出 `x, y` 與 `left right up down`；`stick: 'x'` 只管左右（賽車），`stick: 'keys'` 改成左、右、下三顆方向鍵（方塊）。
- `layout: 'split'`：兩顆大按鍵分在左右兩側，第一顆在右（搶快的遊戲）。`layout: 'lanes'`：四條音軌加一顆技能（節奏）。`map(list)`：遊戲的輸入格式和共用輸入不同時，在這裡轉換。單人電腦的強度見 `arcade/easy.js`。
- `buttons`（最多 5 個，第五顆較小，放最左邊）：`{ keys: ['attack'], text, icon?, lit?, show?, super? }`。`icon: (sim, 玩家) => 圖片網址` 會畫在文字上方。`text` 可以是文字或 `(sim, 玩家) => 文字`；`super: true` 只在能量滿時出現，`keys` 放兩個動作就等於同時按。
- 電腦版開場面板要放遊戲自己的選項，用 `#pc-options` 插槽；手機版用 `#options`。
- `duo`：開放兩人同機，預設左右各一組按鍵；`duo.buttons` 可另外指定，`duo.layout: 'duel'` 改成一大一小兩顆搶快按鍵；`duo.shared: (sim) => 玩家` 代表共用一組、輪到誰就算誰按的。

縮放手勢由 `lockZoom()`（`main.js` 啟動）與外殼在比賽中擋下，因為 iPhone 會忽略 viewport 的禁止縮放。比賽中舞台上的 `touchstart` 已被取消，不會產生 `click`，所以遊戲要收 `pointerdown`。

`createSim` 會多收到 `solo`（是否單人），`createInput` 的選項多了 `solo()`。畫面上寫到按鍵名稱的地方，要用 `isTouch` 換掉。

舊的 `arcade2d/`（已被否決的向量手繪風）與 `arcade3d/` 只為了還沒換完的遊戲暫時保留，不要再用在新畫面。

共用底層由「平台爭霸」討論串維護，其他遊戲請不要直接修改，需要時提出需求。

## 單人模式的按鍵（`arcade/solo.js`）

電腦版單人練習有自己的按鍵，雙人與紅藍競賽維持 `TWO_PLAYER_KEYS`。原則是右手只管方向鍵，其他功能全在左手：

| 按鍵 | 用途 |
| --- | --- |
| 方向鍵 | 移動、瞄準、選擇 |
| 空白鍵 | 跳躍；沒有跳躍的遊戲是主要動作 |
| A | 主要動作（攻擊、發射、落下） |
| S | 第二動作（防守、閃避、丟） |
| D | 能量技，只要一顆鍵 |
| F | 其他（保留、悔棋、摔投） |

不用 Shift，它會切換中文輸入法。每款在 View 的設定裡加上 `solo`：

- `keys`：`{ 動作: 'space a' }`，動作名稱和雙人的 `keys` 相同。
- `controls`：說明列 `['space a', '翻牌']`，會自動分成左手與右手兩欄。
- `chord`：絕招原本要同時按兩顆鍵時，列出那兩個動作，再把 `super` 綁到 D。能量滿才會作用；`always: true` 則隨時作用。
- `goal`：（手機要不同說法時寫在 `touch.goal`）一句話告訴第一次玩的人要做什麼，和「你是紅色」一起在開場顯示 7 秒。
- `basics`：想自訂開場按鍵列時使用；沒寫就從 `controls` 整理。
- `strip`：開場按鍵列的樣式，用來避開畫面下方的資訊。手機的提示列用 `touch.strip`。

計量條的 `ready` 以「 D」結尾或以「D：」開頭時，能量集滿的瞬間會提示玩家按 D，每場最多三次。能量不夠時按 D 會顯示目前的百分比；不必集滿就能用的遊戲，用 `superAt` 寫出最低能量。

輸給電腦時，結算畫面的「下次試試」由 `advice.js` 依 `sim` 的數據挑一句；沒有成立的條件就沿用 `tips`。改了 `stats` 的欄位要一起改，`tests/advice.test.js` 會檢查。

畫面上寫到按鍵的地方，一律用 `keyFor(i, [玩家1, 玩家2], 單人)` 或 `withKey('必殺', i, …)`，電腦那邊就不會顯示按鍵。不要在模組載入時就把文字算好，因為玩家可以在同一頁切換單人與雙人。

## 單人電腦的強度（`arcade/easy.js`）

單人練習的電腦要讓第一次玩的人也常常能贏。每款在 `TUNE` 設定兩個值：`level` 是傳給 `createBot` 的等級，`lapse` 是電腦恍神（放開所有按鍵）的時間比例。玩家連輸時電腦會再放鬆，最多三次，贏一場就恢復。遊戲有難度選項時，用設定裡的 `soloLapse()` 依難度回傳恍神比例。

開始與暫停畫面有「電腦強度」：輕鬆（預設，就是 `TUNE`）、普通、挑戰，所有遊戲共用並記在瀏覽器。校正時用 `STRENGTH=normal` 或 `hard`。有 `soloLapse()` 的遊戲用自己的難度，不顯示這一列。

新遊戲先加上 `TUNE`，再執行 `node scripts/solo-balance.mjs 60 遊戲編號` 校正，目標是「一般玩家」勝率約八成以上、「第一次玩」約一半以上。選單背景的示範對戰不受影響。

### 臨場提示（`arcade/coach.js`）

單人練習時，在該做某件事的當下用一句話提醒，手機也會顯示，按鍵會換成按鈕名稱。每款在 `TIPS` 寫一個函式，讀 `sim` 後回傳目前最該提醒的 `[代號, 按鍵, 說明, 急不急]`。說明最多 24 個字；同一句在這次開啟遊戲期間最多出現兩次，急的提示可以插隊。`SHOW=1 node --test tests/coach.test.js` 會列出每句出現的次數。

## 雙人開場說明

雙人與紅藍競賽開打的前 7 秒，畫面下方會顯示一句目標，左右各列自己的基本按鍵（取自 `controls`，略過組合鍵）。目標預設把 `solo.goal` 的「電腦」換成「對手」；提到方向、顏色或單人按鍵的遊戲要另寫 `duoGoal`。會擋住畫面時用 `duoStrip` 換位置。
