// 單人練習的電腦強度。目標是一般人第一次玩就常常能贏。
// level 是傳給各款電腦的等級；lapse 是恍神比例：電腦有這麼多時間放開所有按鍵發呆，像真人一樣會分心。
// 數值以 scripts/solo-balance.mjs 校正：讓「一般玩家」勝率約八成以上、「第一次玩的人」約一半以上。
// 沒列出的遊戲用 BASE；遊戲設定裡的 soloLapse() 可以依玩家選的難度改恍神比例。
export const TUNE = {
  game01: { level: 0.07, lapse: 0.42 },
  game02: { level: 0, lapse: 0.55 },
  game03: { level: 0, lapse: 0.45 },
  game04: { level: 0, lapse: 0.6 },
  game05: { level: 0, lapse: 0.5 },
  game06: { level: 0, lapse: 0.4 },
  game07: { level: 0, lapse: 0.6 },
  game08: { level: 0, lapse: 0.5 },
  game09: { level: 0.1, lapse: 0.4 },
  game10: { level: 0, lapse: 0.38 },
  game11: { level: 0, lapse: 0.5 },
  game12: { level: 0, lapse: 0.42 },
  game27: { level: 0, lapse: 0.44 },
  game13: { level: -0.45, lapse: 0.4 }, // 五子棋的等級只影響看漏棋的程度，要更低才有感
  game14: { level: 0, lapse: 0.5 },
  game15: { level: 0, lapse: 0.52 },
  game16: { level: 0.1, lapse: 0.4 },
  game17: { level: 0, lapse: 0.56 },
  game18: { level: 0, lapse: 0.6 },
  game19: { level: 0, lapse: 0.65 },
  game20: { level: 0, lapse: 0.5 },
  game26: { level: 0, lapse: 0.38 },
  game21: { level: 0, lapse: 0.42 },
  game22: { level: 0.08, lapse: 0.42 },
  game23: { level: 0, lapse: 0.45 },
  game24: { level: 0, lapse: 0.62 },
  game25: { level: 0, lapse: 0.39 }
}
const BASE = { level: 0.2, lapse: 0.3 }

// 玩家可以自己調強。輕鬆就是上面的數值（預設）；其他兩段往 HARD 靠近 REACH 的比例。
export const STRENGTHS = [['easy', '輕鬆'], ['normal', '普通'], ['hard', '挑戰']]
const HARD = { level: 0.6, lapse: 0.04 }
const REACH = { easy: 0, normal: 0.33, hard: 0.72 }
const KEY = 'arcade.strength'
export function loadStrength() {
  let saved = null
  try { saved = localStorage.getItem(KEY) } catch { /* 讀不到就用預設 */ }
  return STRENGTHS.some(([k]) => k === saved) ? saved : 'easy'
}
export function saveStrength(v) {
  try { localStorage.setItem(KEY, v) } catch { /* 存不下就只在這次有效 */ }
}

const blank = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'bot' ? v : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : Array.isArray(v) ? [] : undefined]))

// 讓電腦每隔一陣子恍神。恍神時完全不思考，也不碰按鍵
export function distract(bot, lapse, rnd = Math.random) {
  if (!lapse) return bot
  let idle = false
  let left = 0.5 + rnd()
  let last = null
  return (sim) => {
    left -= 1 / 120
    if (left <= 0) {
      idle = !idle
      left = (0.4 + rnd() * 1.2) * (idle ? lapse : 1 - lapse)
    }
    if (idle && last) return blank(last)
    last = bot(sim)
    return last
  }
}

// losses 是玩家目前連輸幾場：每輸一場電腦再放鬆一點，最多三次；玩家贏了就回到原本的強度
export function soloBot(game, id, losses = 0, rnd = Math.random, strength = 'easy') {
  const base = TUNE[game.id] ?? BASE
  const k = REACH[strength]
  const level = base.level + (HARD.level - base.level) * k
  const lapse = base.lapse + (HARD.lapse - base.lapse) * k
  const relief = Math.min(3, losses)
  const pause = game.soloLapse?.() ?? lapse
  return distract(game.createBot(id, { level: Math.max(Math.min(level, -0.2), level - relief * 0.07) }), Math.min(0.75, pause + relief * 0.07), rnd)
}
