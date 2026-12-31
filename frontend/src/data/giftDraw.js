// 競賽結束後的交換禮物：個人排名、選位置、爬格子抽禮物。
// 純函式（可用 Node 測試）；進度存在 run.gift，重新整理後從原處繼續。

import { playerStats, shuffle, statusOf, TEAMS } from './tournament.js'

export const WIN_POINTS = 3
export const DRAW_POINTS = 1

// 個人得分排名：勝 3 分、平手 1 分。同分時上場較少的在前，再一樣就抽籤（tied 標記）
export function rankPlayers(run, rnd = Math.random) {
  const all = TEAMS.flatMap((team) => playerStats(run, team).map((s, i) => {
    const draws = run.matches.filter((m) => m.result === 'draw' && m[team] === i).length
    return { team, i, played: s.played, wins: s.wins, draws, losses: s.played - s.wins - draws, points: s.wins * WIN_POINTS + draws * DRAW_POINTS, tied: false }
  }))
  const compare = (a, b) => b.points - a.points || a.played - b.played
  const list = shuffle(all, rnd).sort(compare)
  list.forEach((p, k) => { p.tied = [list[k - 1], list[k + 1]].some((q) => q && !compare(p, q)) })
  return list
}

// 格子圖：rows 由下往上，每列是橫線左端的直線編號；同一列的橫線不相鄰。
// 先鋪幾列隨機橫線，再用奇偶交換排到隨機目標，所以選哪一條線，拿到每個禮物的機會都相同。
export function createLadder(n, rnd = Math.random) {
  const at = Array.from({ length: n }, (_, c) => c)
  const goal = shuffle(at, rnd)
  const rows = []
  const add = (offset, wants) => {
    const row = []
    for (let c = offset; c + 1 < n; c += 2) {
      if (!wants(c)) continue
      ;[at[c], at[c + 1]] = [at[c + 1], at[c]]
      row.push(c)
    }
    if (row.length) rows.push(row)
  }
  for (let r = 0; r < Math.max(4, 12 - n); r += 1) add(r % 2, () => rnd() < 0.6)
  for (let r = 0; r < n; r += 1) add(r % 2, (c) => goal[at[c]] > goal[at[c + 1]])
  return rows
}

// 從下面第 start 條線往上爬。steps 是經過的橫線，end 是到達的禮物（0 起算）
export function climb(rows, start) {
  let c = start
  const steps = []
  rows.forEach((row, r) => {
    const left = row.includes(c) ? c : row.includes(c - 1) ? c - 1 : -1
    if (left < 0) return
    const to = left === c ? c + 1 : c - 1
    steps.push({ r, left, from: c, to })
    c = to
  })
  return { steps, end: c }
}

// order：名次順序｜shown：已公布幾名（從最後一名開始）｜picks[名次]：選的線｜opened：已開獎幾位（從最後一名開始）
export function createGift(run, rnd = Math.random) {
  if (statusOf(run) !== 'done') return null
  const order = rankPlayers(run, rnd)
  return { order, rows: createLadder(order.length, rnd), shown: 0, picks: [], opened: 0 }
}

export function pickLine(gift, c) {
  const n = gift.order.length
  if (gift.shown < n || gift.picks.length >= n || !Number.isInteger(c) || c < 0 || c >= n || gift.picks.includes(c)) return false
  gift.picks.push(c)
  return true
}

export function pickRandom(gift, rnd = Math.random) {
  const free = gift.order.map((_, c) => c).filter((c) => !gift.picks.includes(c))
  return pickLine(gift, free[Math.floor(rnd() * free.length)])
}

// 開獎後就不能再改位置
export function undoPick(gift) {
  if (gift.opened || !gift.picks.length) return false
  gift.picks.pop()
  return true
}

// 開下一位，回傳名次索引；還沒選完或已經開完回傳 -1
export function openNext(gift) {
  const n = gift.order.length
  if (gift.picks.length < n || gift.opened >= n) return -1
  gift.opened += 1
  return n - gift.opened
}

export const giftOf = (gift, rank) => climb(gift.rows, gift.picks[rank]).end + 1
export const giftDone = (gift) => gift.opened >= gift.order.length

export function validGift(gift, run) {
  const n = run.players.red.length + run.players.blue.length
  const count = (v) => Number.isInteger(v) && v >= 0 && v <= n
  return !!gift && Array.isArray(gift.order) && gift.order.length === n &&
    gift.order.every((p) => p && run.players[p.team]?.[p.i] !== undefined) && new Set(gift.order.map((p) => `${p.team}${p.i}`)).size === n &&
    Array.isArray(gift.rows) && gift.rows.every((row) => Array.isArray(row) && row.every((c, k) => Number.isInteger(c) && c >= 0 && c + 1 < n && (!k || c - row[k - 1] > 1))) &&
    count(gift.shown) && count(gift.opened) &&
    Array.isArray(gift.picks) && gift.picks.length <= n && gift.picks.every((c) => Number.isInteger(c) && c >= 0 && c < n) && new Set(gift.picks).size === gift.picks.length &&
    (!gift.picks.length || gift.shown === n) && (!gift.opened || gift.picks.length === n)
}
