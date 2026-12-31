// 紅藍隊伍競賽：隊伍設定、隨機賽程、計分。
// 規則是純函式（可用 Node 測試）；資料只存在這台電腦，不會上傳。
// 紅隊固定坐玩家 1、藍隊固定坐玩家 2，與遊戲內的紅藍配色一致。

import { gameLobbyCards } from './gameLobby.js'

const STORAGE_KEY = 'tournament.json'

export const GAME_ROUTES = gameLobbyCards.map((c) => c.route)
export const TEAMS = ['red', 'blue']
export const TEAM_NAMES = { red: '紅隊', blue: '藍隊' }
export const MAX_ROUNDS = GAME_ROUTES.length
// 人數上限等於遊戲數，這樣「全部比完」一定夠每個人上場一次
export const MAX_SIZE = MAX_ROUNDS
export const NAME_LENGTH = 8

const clampInt = (v, a, b, fallback) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(a, Math.min(b, Math.round(Number(v)))) : fallback)

export function shuffle(list, rnd) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---- 設定 ----

// rounds 為 0 代表沒有指定局數：全部遊戲比完才結算
export function createSetup() {
  return { rounds: 0, red: { size: 3, names: [] }, blue: { size: 3, names: [] } }
}

function normalizeSetup(raw) {
  const base = createSetup()
  const team = (t, d) => ({
    size: clampInt(t?.size, 1, MAX_SIZE, d.size),
    names: Array.from({ length: MAX_SIZE }, (_, i) => String(t?.names?.[i] ?? '').slice(0, NAME_LENGTH))
  })
  return { rounds: clampInt(raw?.rounds, 0, MAX_ROUNDS, 0), red: team(raw?.red, base.red), blue: team(raw?.blue, base.blue) }
}

// 每人至少上場一次，所以局數不能少於人數較多的那一隊
export const minRounds = (setup) => Math.max(setup.red.size, setup.blue.size)
export const roundsOf = (setup) => (setup.rounds ? Math.max(setup.rounds, minRounds(setup)) : MAX_ROUNDS)
export const defaultName = (team, i) => `${TEAM_NAMES[team]} ${i + 1} 號`
export const playersOf = (setup, team) => Array.from({ length: setup[team].size }, (_, i) => setup[team].names[i]?.trim() || defaultName(team, i))

// ---- 賽程 ----

// 一輪一輪洗牌：全隊都上過場才會有人再上，上場次數最多差 1；換輪時盡量不連續上場
function lineup(size, rounds, rnd) {
  const order = []
  while (order.length < rounds) {
    const cycle = shuffle(Array.from({ length: size }, (_, i) => i), rnd)
    if (size > 1 && cycle[0] === order.at(-1)) cycle.push(cycle.shift())
    order.push(...cycle)
  }
  return order.slice(0, rounds)
}

export function createRun(setup, rnd = Math.random) {
  const rounds = roundsOf(setup)
  const routes = shuffle(GAME_ROUTES, rnd).slice(0, rounds)
  const red = lineup(setup.red.size, rounds, rnd)
  // 試幾種藍隊順序，挑重複對戰最少的
  let blue = null
  let best = Infinity
  for (let i = 0; i < 30 && best > 0; i += 1) {
    const tryBlue = lineup(setup.blue.size, rounds, rnd)
    const repeats = rounds - new Set(tryBlue.map((b, k) => `${red[k]}-${b}`)).size
    if (repeats < best) { best = repeats; blue = tryBlue }
  }
  const id = Math.floor(rnd() * 1e9).toString(36)
  return {
    id,
    closed: false,
    players: { red: playersOf(setup, 'red'), blue: playersOf(setup, 'blue') },
    matches: routes.map((route, i) => ({ id: `${id}-${i + 1}`, route, red: red[i], blue: blue[i], drawn: false, extra: false, result: null, scores: null }))
  }
}

export const currentMatch = (run) => run?.matches.find((m) => !m.result) ?? null

export function scoreOf(run) {
  const n = (r) => run.matches.filter((m) => m.result === r).length
  return { red: n('red'), blue: n('blue'), draw: n('draw'), played: run.matches.filter((m) => m.result).length, total: run.matches.length }
}

// playing：還有場次｜tie：比完但同分，可加賽｜done：分出勝負，或接受平手
export function statusOf(run) {
  if (currentMatch(run)) return 'playing'
  const s = scoreOf(run)
  return s.red === s.blue && !run.closed ? 'tie' : 'done'
}

export function winnerOf(run) {
  const s = scoreOf(run)
  return s.red > s.blue ? 'red' : s.blue > s.red ? 'blue' : 'draw'
}

export function recordResult(run, id, result, scores = null) {
  const m = currentMatch(run)
  if (!m || m.id !== id || !m.drawn || !['red', 'blue', 'draw'].includes(result)) return false
  m.result = result
  m.scores = scores
  return true
}

// 換一款遊戲：可換成沒排進賽程的，或與後面尚未抽出的場次對調
export function swapChoices(run) {
  const m = currentMatch(run)
  if (!m) return []
  const done = new Set(run.matches.filter((x) => x.result || x === m).map((x) => x.route))
  return GAME_ROUTES.filter((r) => !done.has(r))
}

export function swapGame(run, rnd = Math.random) {
  const choices = swapChoices(run)
  if (!choices.length) return false
  const m = currentMatch(run)
  const route = choices[Math.floor(rnd() * choices.length)]
  const other = run.matches.find((x) => !x.result && x !== m && x.route === route)
  if (other) other.route = m.route
  m.route = route
  return true
}

// 同分加賽：兩隊各抽一位上場最少的人，優先抽還沒玩過的遊戲
export function addExtra(run, rnd = Math.random) {
  if (statusOf(run) !== 'tie') return false
  const pick = (list) => list[Math.floor(rnd() * list.length)]
  const last = run.matches.at(-1)
  const who = (team) => {
    const counts = run.players[team].map((_, i) => run.matches.filter((m) => m[team] === i).length)
    const least = Math.min(...counts)
    const list = counts.flatMap((c, i) => (c === least ? [i] : []))
    return pick(list.length > 1 ? list.filter((i) => i !== last[team]) : list)
  }
  const used = new Set(run.matches.map((m) => m.route))
  const fresh = GAME_ROUTES.filter((r) => !used.has(r))
  run.matches.push({
    id: `${run.id}-${run.matches.length + 1}`,
    route: pick(fresh.length ? fresh : GAME_ROUTES.filter((r) => r !== last.route)),
    red: who('red'), blue: who('blue'), drawn: false, extra: true, result: null, scores: null
  })
  return true
}

// 每位隊員的上場、勝場
export function playerStats(run, team) {
  return run.players[team].map((name, i) => {
    const mine = run.matches.filter((m) => m.result && m[team] === i)
    return { name, played: mine.length, wins: mine.filter((m) => m.result === team).length }
  })
}

// ---- 儲存（只在本機） ----

function validRun(run) {
  const size = (t) => run.players?.[t]?.length
  return !!run && typeof run.id === 'string' && Array.isArray(run.matches) && run.matches.length > 0 && size('red') > 0 && size('blue') > 0 &&
    run.matches.every((m) => m && GAME_ROUTES.includes(m.route) && m.red >= 0 && m.red < size('red') && m.blue >= 0 && m.blue < size('blue'))
}

// mode 預設 normal：沒有特別設定就是一般 P1、P2 對戰
export function normalizeState(raw) {
  return {
    mode: raw?.mode === 'team' ? 'team' : 'normal',
    setup: normalizeSetup(raw?.setup),
    run: raw?.run && validRun(raw.run) ? raw.run : null
  }
}

export function loadTournament() {
  try {
    return normalizeState(JSON.parse(window.localStorage.getItem(STORAGE_KEY)))
  } catch {
    return normalizeState(null)
  }
}

export function saveTournament(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch (error) {
    console.warn('競賽資料儲存失敗', error)
    return false
  }
}

// ---- 給遊戲外殼使用 ----

// 網址帶的場次必須是目前已抽出、還沒比完、且同一款遊戲，否則回傳 null
export function openMatch(id, route) {
  const { run } = loadTournament()
  const m = currentMatch(run)
  if (!m || m.id !== id || m.route !== route || !m.drawn) return null
  return {
    id: m.id,
    label: m.extra ? '加賽' : `第 ${run.matches.indexOf(m) + 1} 局`,
    names: [run.players.red[m.red], run.players.blue[m.blue]]
  }
}

// winner：0 紅、1 藍、-1 平手。回傳更新後的比分；場次已經記錄過則回傳 null
export function finishMatch(id, winner, scores) {
  const state = loadTournament()
  if (!state.run || !recordResult(state.run, id, winner === 0 ? 'red' : winner === 1 ? 'blue' : 'draw', scores)) return null
  if (!saveTournament(state)) return null
  return { ...scoreOf(state.run), status: statusOf(state.run) }
}
