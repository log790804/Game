// 單人練習的對手：用棋型評分選點，像人一樣移動游標、停頓後落子。
import { N, DIRS, at, inside, shapesAt, winningCells, fiveAt } from './board.js'
import { RULES, SKILLS } from './sim.js'
import { createRandom, noInput } from '../../shared/arcade/core.js'

const WEIGHT = { open4: 5200, four: 420, three: 460 }

function score(b, i, who) {
  b[i] = who
  let v = fiveAt(b, i, who) ? 1e6 : 0
  if (!v) {
    const s = shapesAt(b, i, who)
    for (const k of s) v += WEIGHT[k.kind]
    if (s.length > 1) v += 2600
  }
  b[i] = 0
  // 附近有自己人就加一點分，讓棋子連起來
  const r = (i / N) | 0
  const c = i % N
  for (const [dr, dc] of DIRS) for (const s of [1, -1]) for (let k = 1; k < 4; k += 1) {
    const y = r + dr * k * s
    const x = c + dc * k * s
    if (!inside(y, x) || b[at(y, x)] === 3 - who) break
    if (b[at(y, x)] === who) v += 34 - k * 8
  }
  return v
}

export function chooseCell(sim, id, level, rnd) {
  const b = [...sim.board]
  const me = id + 1
  const near = []
  for (let i = 0; i < N * N; i += 1) {
    if (b[i] || sim.locks.has(i)) continue
    let close = false
    for (let y = -2; y <= 2 && !close; y += 1) for (let x = -2; x <= 2; x += 1) if (inside(((i / N) | 0) + y, (i % N) + x) && b[i + y * N + x]) { close = true; break }
    if (close) near.push(i)
  }
  if (!near.length) return at(7 + ((rnd() * 3) | 0) - 1, 7 + ((rnd() * 3) | 0) - 1)
  let best = near[0]
  let top = -1
  for (const i of near) {
    const mine = score(b, i, me)
    const theirs = score(b, i, 3 - me)
    let v = mine * 1.1 + theirs * 0.9
    // 等級越低越常看漏，但不會漏掉直接成五
    if (v < 1e5) v *= 1 - (1 - level) * 0.75 * rnd()
    v += rnd() * 6
    if (v > top) { top = v; best = i }
  }
  return best
}

// 對手有兩個以上的成五點時，找花費最少、又能減到一個以下的術法
function rescue(sim, id, wins) {
  const g = sim.players[id].gauge
  if (wins.length === 2 && g >= SKILLS[0].cost) return { skill: 0, cell: wins[0] }
  const foe = 2 - id
  for (const skill of [1, 2]) {
    if (g < SKILLS[skill].cost) continue
    for (let i = 0; i < N * N; i += 1) {
      if (sim.board[i] !== foe) continue
      const b = [...sim.board]
      b[i] = 0
      if (skill === 1) {
        const to = i + (id ? -1 : 1)
        if (!inside((i / N) | 0, (i % N) + (id ? -1 : 1)) || b[to] || sim.locks.has(to)) continue
        b[to] = foe
        if (fiveAt(b, to, foe)) continue
      }
      if (winningCells(b, foe).filter((k) => !sim.locks.has(k) && (skill === 1 || k !== i)).length < 2) return { skill, cell: i }
    }
  }
  return null
}

export function createBot(id, { level = 0.55, seed = 7 + id } = {}) {
  const rnd = createRandom(seed)
  let key = ''
  let plan = null
  let toss = null
  let shot = null
  let aim = -1
  return (sim) => {
    const inp = noInput()
    if (sim.phase !== 'fight' || sim.freeze > 0) return inp
    if (sim.mode === 'toss') {
      if (sim.toss !== toss) { toss = sim.toss; aim = toss.at + (rnd() + rnd() - 1) * (1.1 - level) * 0.5 }
      if (aim >= 0 && sim.t >= aim) { aim = -1; inp.attackPress = true }
      return inp
    }
    if (sim.mode === 'volley' && sim.volley.by !== id) {
      const v = sim.volley
      if (v !== shot) { shot = v; aim = rnd() < 0.15 + level * 0.5 ? 0.05 : 0.2 + rnd() * 0.15 }
      if (aim >= 0 && v.at >= 0 && v.at + RULES.fly - sim.t <= aim) { aim = -1; inp.attackPress = true }
      return inp
    }
    if (sim.mode !== 'turn') return inp
    const me = sim.players[id]
    const mine = sim.turn === id
    const k = `${sim.round}.${sim.ply}.${sim.turn}.${me.stats.skills}`
    if (k !== key) {
      key = k
      if (mine) {
        const foeWins = sim.danger[1 - id].filter((i) => !sim.locks.has(i))
        const canWin = sim.danger[id].some((i) => !sim.locks.has(i))
        // 對手有兩個以上的成五點，擋不住時才用術法
        const save = !canWin && foeWins.length > 1 ? rescue(sim, id, foeWins) : null
        plan = { cell: save ? save.cell : chooseCell(sim, id, level, rnd), skill: save ? save.skill : -1, wait: 0.35 + rnd() * (1.5 - level), step: 0 }
      } else {
        const b = [...sim.board]
        const guess = rnd() < 0.5 ? winningCells(b, id + 1)[0] ?? chooseCell(sim, 1 - id, level, rnd) : -1
        plan = { cell: guess, skill: -1, wait: 0.3 + rnd() * 0.8, step: 0, rush: rnd() < 0.12 && me.gauge >= RULES.rushCost + 50 ? 1.5 : 0 }
      }
    }
    if (!plan) return inp
    plan.wait -= 1 / 120
    plan.step -= 1 / 120
    if (plan.rush && sim.used > plan.rush) { plan.rush = 0; inp.powerPress = true; return inp }
    if (plan.cell < 0 || plan.step > 0) return inp
    const dr = ((plan.cell / N) | 0) - me.r
    const dc = (plan.cell % N) - me.c
    if (dr || dc) {
      plan.step = 0.075 + rnd() * 0.05
      if (dc) inp[dc > 0 ? 'rightPress' : 'leftPress'] = true
      if (dr) inp[dr > 0 ? 'downPress' : 'upPress'] = true
      return inp
    }
    if (plan.wait > 0) return inp
    plan.step = 0.25
    if (mine && plan.skill !== me.skill) { inp.powerPress = true; return inp }
    inp.attackPress = true
    if (!mine) plan.cell = -1
    return inp
  }
}
