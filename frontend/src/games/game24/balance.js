// 雙塔大戰全部可調數值。純資料，不含邏輯；改數值後用 scripts/game24-balance.mjs 檢查平衡。
// 單位：距離＝公尺（1 公尺 40 像素）、時間＝秒、速度＝公尺／秒、錢＝元。
// 兩隊數值完全相同；P2 只是左右鏡射。

// 戰場 ------------------------------------------------------------------
export const FIELD = {
  width: 26,          // 整個畫面看得到的寬度
  towerX: [2, 24],    // 塔的中心
  towerHalf: 1,       // 塔半寬，塔的正面在 x=3 與 x=23，攻擊距離量到正面為止
  spawnX: [3.2, 22.8], // 士兵出場位置
  airY: 2.1,          // 棉花糖離地高度（只影響畫面，射程只看水平距離）
  maxTroops: 12,      // 每隊同時在場上限
  kbTime: 0.35        // 被打飛的時間，期間不能移動與攻擊
}

// 互剋：就是剪刀石頭布 ------------------------------------------------------
// 圓滾滾＝石頭、尖尖的＝剪刀、軟綿綿＝布。珍奶沒有屬性，不剋人也不被剋。
export const GROUPS = {
  rock: { name: '石頭', look: '圓滾滾', color: '#f2b632', beats: 'scissors' },
  scissors: { name: '剪刀', look: '尖尖的', color: '#9a5fd0', beats: 'paper' },
  paper: { name: '布', look: '軟綿綿', color: '#4fc08d', beats: 'rock' },
  none: { name: '無', look: '杯子', color: '#c9b79c', beats: null }
}
export const COUNTER = {
  strong: 1.6,        // 剋到對方時的傷害倍率
  weak: 0.7,          // 被對方剋時的傷害倍率
  same: 1             // 同組、珍奶、塔都是 1
}

// 七種士兵 ----------------------------------------------------------------
// cost 價格／cd 同一張卡再次出兵的冷卻／hp／dmg 每次傷害／period 攻擊間隔／windup 出手到命中
// range 水平射程／speed／bounty 對手擊敗牠可拿的錢
// kbs 一生中會被打飛幾次（血量平均分段，跨過就飛一次）／kbDist 飛多遠
// air 自己會飛／hitsAir 打得到空中／towerMul 對塔的傷害倍率
export const TROOPS = [
  { id: 'ball', name: '地瓜球', group: 'rock', role: '便宜近戰',
    cost: 50, cd: 2, hp: 95, dmg: 14, period: 0.7, windup: 0.18, range: 0.7, speed: 2.0,
    bounty: 20, kbs: 1, kbDist: 1.0, air: false, hitsAir: false, towerMul: 1,
    size: 0.8, desc: '便宜跑得快，一群衝上去' },
  { id: 'egg', name: '茶葉蛋', group: 'rock', role: '肉盾',
    cost: 110, cd: 6, hp: 440, dmg: 16, period: 1.2, windup: 0.35, range: 0.8, speed: 1.0,
    bounty: 45, kbs: 1, kbDist: 0.6, air: false, hitsAir: false, towerMul: 1,
    size: 1.4, desc: '血超厚，站前面擋傷害' },
  { id: 'squid', name: '烤魷魚', group: 'scissors', role: '遠程',
    cost: 80, cd: 4, hp: 70, dmg: 22, period: 1.3, windup: 0.3, range: 4.2, speed: 1.4,
    bounty: 30, kbs: 1, kbDist: 1.2, air: false, hitsAir: true, towerMul: 0.7,
    shotSpeed: 14, // 竹籤飛行速度，必中
    size: 1.2, desc: '遠遠射竹籤，也打得到天上' },
  { id: 'dog', name: '香腸狗', group: 'scissors', role: '拆塔',
    cost: 120, cd: 7, hp: 260, dmg: 36, period: 1.6, windup: 0.45, range: 1.0, speed: 1.2,
    bounty: 50, kbs: 2, kbDist: 0.9, air: false, hitsAir: true, towerMul: 2.5,
    size: 1.3, desc: '撞塔特別痛，兩倍半傷害' },
  { id: 'tofu', name: '臭豆腐', group: 'paper', role: '自爆',
    cost: 70, cd: 5, hp: 80, dmg: 80, period: 1, windup: 0.35, range: 0.7, speed: 2.4,
    bounty: 25, kbs: 0, kbDist: 0, air: false, hitsAir: false, towerMul: 1,
    blast: 1.7,       // 爆炸半徑；windup 是脹大的時間，這時被打倒就不會爆
    selfBounty: 0,    // 自己爆掉時對手拿不到錢
    size: 0.9, desc: '衝進人群，臭氣炸一片' },
  { id: 'cloud', name: '棉花糖', group: 'paper', role: '飛行',
    cost: 90, cd: 5, hp: 110, dmg: 13, period: 0.8, windup: 0.2, range: 0.9, speed: 1.6,
    bounty: 35, kbs: 1, kbDist: 1.4, air: true, hitsAir: true, towerMul: 1,
    size: 1.1, desc: '飛在天上，圓的打不到牠' },
  { id: 'tea', name: '珍奶', group: 'none', role: '補血',
    cost: 90, cd: 7, hp: 100, dmg: 8, period: 1.4, windup: 0.3, range: 3.6, speed: 1.4,
    bounty: 35, kbs: 1, kbDist: 1.2, air: false, hitsAir: true, towerMul: 1,
    heal: 24,         // 優先補射程內血量比例最低的隊友；沒人受傷才用 dmg 打敵人
    followGap: 1.5,   // 跟在最前面的隊友後方多遠
    shotSpeed: 12,
    size: 1.2, desc: '躲在後面，吐珍珠補血' }
]

// 天色 --------------------------------------------------------------------
// 每種天色剛好兩個兵變強，兩隊同時生效；場上的和新派的都算。
export const PHASES = {
  boost: { dmg: 1.3, heal: 1.3, speed: 1.2 }, // 變強的內容永遠一樣，只有對象不同
  duration: [22, 34], // 每段隨機長度（均勻分布）
  warn: 6,            // 換天色前幾秒開始倒數
  first: 'day',       // 開場固定白天，之後抽籤
  // 抽籤袋：五種各一張洗牌，抽完再洗；新一袋第一張若和上一張相同就換到後面。
  bag: ['day', 'sunset', 'night', 'rain', 'cold'],
  list: [
    { id: 'day', name: '大白天', boost: ['ball', 'egg'], why: '太陽把圓滾滾曬得燙呼呼' },
    { id: 'sunset', name: '黃昏起風', boost: ['tofu', 'cloud'], why: '晚風吹著軟綿綿跑' },
    { id: 'night', name: '夜市開張', boost: ['squid', 'dog'], why: '烤肉架點火，尖尖的最香' },
    { id: 'rain', name: '下大雨', boost: ['squid', 'tea'], why: '魷魚回到水裡，飲料加滿' },
    { id: 'cold', name: '寒流來了', boost: ['egg', 'tofu'], why: '天冷就想吃熱騰騰的' }
  ]
}

// 經濟 --------------------------------------------------------------------
export const ECONOMY = {
  start: 120,
  max: 500,           // 錢包上限，滿了就浪費，逼人花錢
  // 生意等級：income 每秒收入；cost 升到這一級要付的錢
  income: [
    { lv: 1, income: 10, cost: 0 },
    { lv: 2, income: 13, cost: 150 },
    { lv: 3, income: 16, cost: 240 },
    { lv: 4, income: 20, cost: 360 }
  ],
  bountyTroop: 1,     // 士兵打倒：拿全額獎金（約為價格的四成）
  bountyTower: 0.5,   // 被塔或大招打倒：只拿一半
  cheerGap: 0.2,      // 塔血比例落後對手這麼多，就有加油金
  cheerMul: 1.25,     // 加油金：自動收入倍率
  holdUpgrade: 0.35   // 升級要按住多久，避免誤按
}

// 塔 ----------------------------------------------------------------------
// 升級時最大血量增加多少，現有血量就補多少。
// troopMul：升級之後派出的士兵，血量、攻擊、補血都乘上這個倍率（場上舊兵不變）。
// 塔打射程內最靠近的敵人，地面和空中都打。
export const TOWER = {
  period: 0.9, windup: 0.2, range: 5, shotSpeed: 16,
  upgradeTime: 5,     // 施工時間：付錢當下就升級，但這幾秒塔不會自動攻擊，是對手搶攻的機會
  levels: [
    { lv: 1, name: '小攤車', cost: 0, hp: 1250, dmg: 12, troopMul: 1 },
    { lv: 2, name: '兩層小吃店', cost: 280, hp: 1450, dmg: 18, troopMul: 1.05 },
    { lv: 3, name: '夜市總店', cost: 460, hp: 1650, dmg: 23, troopMul: 1.12 }
  ]
}

// 大招：兩招共用同一個冷卻，用了一招另一招也要等 --------------------------------
export const ULT = {
  startCd: 40,        // 開場第一次要等多久
  cd: [50, 45, 40],   // 依塔等級；升級當下把剩餘秒數減掉兩級的差
  soup: {
    name: '潑大鍋湯', telegraph: 1.2, // 大鍋傾斜、地面亮警示，對手有這段時間反應
    waveSpeed: 18,    // 湯浪從自己的塔往對面推，掃到誰就打誰一次
    dmg: [80, 100, 115], knock: [2.5, 3, 3.5], // 無視屬性，空中也打得到，不傷塔
    slow: [0, 0, 0.4], slowTime: 3 // 三級塔的湯會黏腳，降低移動速度
  },
  treat: {
    name: '老闆請客', telegraph: 0.3, // 反應夠快就能擋下潑過來的湯
    heal: [0.3, 0.4, 0.5],  // 全場隊友立刻補回最大血量的比例
    time: [4, 5, 6],
    dmgTaken: 0.5,    // 期間受到的傷害減半
    noKnock: true,    // 期間不會被打飛或推走
    speed: 1.25
  }
}

// 比賽 --------------------------------------------------------------------
export const MATCH = {
  rushAt: 120,        // 2:00 進入「收攤大特價」
  rushIncome: 1.75,   // 自動收入倍率
  rushTowerTaken: 4,  // 兩座塔受到的傷害倍率
  rushSpeed: 1.25,    // 全部士兵移動倍率
  ceaseAt: 150,       // 2:30 兩座塔瓦斯用完，不再自動攻擊（大招仍可用）
  limit: 210          // 3:30 強制結束
  // 時間到依序比：塔剩餘血量比例（四捨五入到整數百分比）、擊敗數，再相同就平手
}

// 電腦 --------------------------------------------------------------------
// level 0 到 1；數值寫成 [level 0, level 1]，中間線性內插。電腦不會多拿錢。
export const BOT = {
  think: [2.4, 0.6],      // 幾秒想一次
  idle: [0.35, 0],        // 這次想完什麼都不做的機率
  counter: [0.2, 0.9],    // 出剋制兵的機率，否則亂選買得起的
  phaseCare: [0, 0.7],    // 會不會優先派當下變強的兵
  incomeLv: [2, 3],       // 最多把生意升到幾級
  towerLv: [1, 3],        // 最多把塔升到幾級
  punish: [0, 0.9],       // 對手場上不到兩個兵，而且已升級兩次以上、或開場 14 秒還沒花 120 元出兵時，改派地瓜球和香腸狗搶攻的機率
  ultMin: [6, 4],         // 場上至少幾個敵人才潑湯
  ultDelay: [6, 0.5],     // 大招好了之後多久才想到要用
  dodge: [0, 0.6]         // 看到對手潑湯時，用請客擋的機率
}

// 單人可以用數字鍵直接出兵；按住左右時游標連續移動
export const REPEAT = { delay: 0.28, every: 0.12 }
