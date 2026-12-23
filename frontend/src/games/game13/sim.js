// 五子棋「靈石對弈」的規則。輪流落子、五連得一局，先拿兩局的人獲勝。
// 等待的一方也有事做：預判對手的落點、催促對手的時間。
import { createCore, clamp, gain, DT } from '../../shared/arcade/core.js'
import { N, at, fiveAt, shapesAt, winningCells } from './board.js'

export const RULES = {
  wins: 2, turn: 20, lockPlies: 3, undo: 1, draws: 3,
  rushCost: 30, rushKeep: 0.4, rushFloor: 5,
  markReady: 0.6, markSteal: 20,
  quick: 5
}
export const SKILLS = [
  { id: 'seal', name: '封印', cost: 50 },
  { id: 'smash', name: '破石', cost: 100 }
]
const GAIN = { place: 3, quick: 3, three: 10, four: 13, open4: 13, double: 10, block3: 8, block4: 11, timeout: 12, second: 20 }
const REPEAT = [0.2, 0.06] // 按住方向鍵：先等一下，再連續移動
const T = { settle: 0.3, strike: 1.5, clear: 3.3, next: 4.1, end: 2.6 }

const newPlayer = (id) => ({
  id, x: id ? 1 : -1, y: 0, r: 7, c: id ? 8 : 6, gauge: 0, wins: 0, skill: -1, mark: -1, markAge: 0, rushed: false, undo: RULES.undo,
  hold: [0, 0], stats: { threes: 0, fours: 0, blocks: 0, reads: 0, skills: 0, stones: 0 }
})

export function createSim({ seed = 1, ready = 2.4, turn = RULES.turn } = {}) {
  const sim = createCore({ seed, ready }, {
    board: new Array(N * N).fill(0), order: new Array(N * N).fill(0), locks: new Map(),
    players: [newPlayer(0), newPlayer(1)],
    round: 1, first: 0, turn: 0, mode: 'turn', t: 0, left: turn, used: 0, ply: 0, draws: 0,
    last: -1, line: null, roundWinner: -1, danger: [[], []], beat: 0, beatT: 0, undoable: null
  })
  const P = sim.players
  P[1].gauge = GAIN.second // 後手的補償

  const other = (p) => P[1 - p.id]
  const open = (i) => !sim.board[i] && !sim.locks.has(i)
  const refresh = () => { sim.danger = [winningCells(sim.board, 1), winningCells(sim.board, 2)] }

  function beginTurn(id) {
    sim.turn = id
    sim.mode = 'turn'
    sim.t = 0
    sim.left = turn
    sim.used = 0
    for (const p of P) { p.skill = -1; p.mark = -1; p.markAge = 0; p.rushed = false }
    sim.emit('turn', { id })
  }

  // 每下一手，封印與坑洞的倒數減一；歸零時先輪到「不是施術者」的一方
  function endTurn() {
    sim.ply += 1
    for (const [i, l] of sim.locks) {
      l.left -= 1
      if (l.left <= 0) { sim.locks.delete(i); sim.emit('unlock', { i, kind: l.kind }) }
    }
    beginTurn(1 - sim.turn)
  }

  function snapshot(p) {
    return { by: p.id, board: [...sim.board], order: [...sim.order], locks: new Map([...sim.locks].map(([k, v]) => [k, { ...v }])), gauge: P.map((q) => q.gauge), stats: P.map((q) => ({ ...q.stats })), last: sim.last, ply: sim.ply, left: sim.left }
  }

  function place(p) {
    const i = at(p.r, p.c)
    const who = p.id + 1
    const foe = other(p)
    if (!open(i)) { sim.emit('deny', { id: p.id, i }); return }
    const snap = snapshot(p)

    // 先看這一手擋掉了對手什麼
    sim.board[i] = 3 - who
    const stop = fiveAt(sim.board, i, 3 - who) ? 'block4' : shapesAt(sim.board, i, 3 - who).some((s) => s.kind === 'open4') ? 'block3' : ''
    sim.board[i] = who
    sim.order[i] = sim.ply + 1
    sim.last = i
    p.stats.stones += 1

    const five = fiveAt(sim.board, i, who)
    const shapes = five ? [] : shapesAt(sim.board, i, who)
    const threes = shapes.filter((s) => s.kind === 'three').length
    const fours = shapes.length - threes
    sim.emit('place', { id: p.id, i, chain: five ? 5 : fours ? 4 : threes ? 3 : 1 })

    const read = foe.mark === i && foe.markAge >= RULES.markReady
    if (read) {
      const take = Math.min(p.gauge, RULES.markSteal)
      p.gauge -= take
      foe.stats.reads += 1
      gain(sim, foe, 10 + take)
      sim.emit('read', { id: foe.id, i })
    }

    if (five) {
      sim.line = five
      sim.roundWinner = p.id
      sim.mode = 'strike'
      sim.t = 0
      p.wins += 1
      p.stats.fours += 1
      sim.undoable = null
      sim.danger = [[], []]
      sim.locks.clear()
      sim.emit('five', { id: p.id, cells: five, last: p.wins >= RULES.wins })
      sim.hitstop(0.22)
      return
    }

    let g = GAIN.place + (sim.used <= RULES.quick ? GAIN.quick : 0)
    for (const s of shapes) g += GAIN[s.kind]
    if (shapes.length > 1) g += GAIN.double
    if (stop) { g += GAIN[stop]; p.stats.blocks += 1 }
    p.stats.threes += threes
    p.stats.fours += fours
    gain(sim, p, g)
    if (shapes.length) {
      const name = shapes.length > 1 ? (fours > 1 ? '四四' : fours ? '四三' : '雙三') : shapes[0].kind === 'open4' ? '活四' : fours ? '衝四' : '活三'
      sim.emit('threat', { id: p.id, i, name, n: fours ? 4 : 3, double: shapes.length > 1, cells: [...new Set(shapes.flatMap((s) => s.cells))], wins: [...new Set(shapes.flatMap((s) => s.wins))] })
      if (fours || shapes.length > 1) sim.hitstop(0.07)
    }
    if (stop) sim.emit('block', { id: p.id, i, strong: stop === 'block4' })
    refresh()
    sim.undoable = snap
    sim.mode = 'settle'
    sim.t = 0
    if (sim.board.every(Boolean)) { sim.mode = 'draw'; sim.roundWinner = -1; sim.draws += 1; sim.emit('drawRound') }
  }

  function cast(p) {
    const s = SKILLS[p.skill]
    const i = at(p.r, p.c)
    const ok = p.gauge >= s.cost && (s.id === 'seal' ? open(i) : sim.board[i] === 2 - p.id)
    if (!ok) { sim.emit('deny', { id: p.id, i }); return }
    p.gauge -= s.cost
    p.skill = -1
    p.stats.skills += 1
    if (s.id === 'smash') { sim.board[i] = 0; sim.order[i] = 0; if (sim.last === i) sim.last = -1 }
    // 封住的點雙方都不能下；解開時輪到對手先選
    sim.locks.set(i, { kind: s.id, by: p.id, left: RULES.lockPlies })
    sim.undoable = null
    refresh()
    sim.emit(s.id, { id: p.id, i })
    sim.hitstop(s.id === 'smash' ? 0.16 : 0.08)
  }

  function undo(p) {
    const s = sim.undoable
    if (!s || s.by !== p.id || p.undo <= 0 || sim.mode !== 'turn' || sim.turn === p.id) return
    p.undo -= 1
    const i = sim.last
    sim.board = s.board
    sim.order = s.order
    sim.locks = s.locks
    sim.last = s.last
    sim.ply = s.ply
    P.forEach((q, k) => { q.gauge = s.gauge[k]; q.stats = s.stats[k] })
    sim.undoable = null
    refresh()
    beginTurn(p.id)
    sim.left = Math.max(8, s.left)
    sim.emit('undo', { id: p.id, i })
  }

  function newRound() {
    const loser = sim.roundWinner < 0 ? 1 - sim.first : 1 - sim.roundWinner
    sim.board.fill(0)
    sim.order.fill(0)
    sim.locks.clear()
    sim.line = null
    sim.last = -1
    sim.ply = 0
    sim.round += 1
    sim.first = loser
    sim.undoable = null
    P.forEach((p) => { p.r = 7; p.c = p.id ? 8 : 6; p.undo = RULES.undo })
    refresh()
    gain(sim, P[1 - loser], GAIN.second)
    sim.emit('round', { n: sim.round, first: loser })
    beginTurn(loser)
  }

  function steer(p, inp) {
    const before = at(p.r, p.c)
    ;[[(inp.rightPress ? 1 : 0) - (inp.leftPress ? 1 : 0), Math.sign(inp.x || 0), 'c'], [(inp.downPress ? 1 : 0) - (inp.upPress ? 1 : 0), -Math.sign(inp.y || 0), 'r']].forEach(([press, held, axis], k) => {
      let d = press
      if (press) p.hold[k] = REPEAT[0]
      else if (held) {
        p.hold[k] -= DT
        if (p.hold[k] <= 0) { d = held; p.hold[k] = REPEAT[1] }
      } else p.hold[k] = REPEAT[0]
      if (d) p[axis] = clamp(p[axis] + d, 0, N - 1)
    })
    if (inp.aim >= 0) { p.r = (inp.aim / N) | 0; p.c = inp.aim % N }
    if (at(p.r, p.c) !== before) sim.emit('move', { id: p.id })
  }

  // 節拍跟著模擬走，暫停時音樂也停
  function pulse() {
    sim.beatT -= DT
    if (sim.beatT > 0) return
    const heat = sim.mode !== 'turn' ? 0 : sim.danger[0].length || sim.danger[1].length ? 2 : sim.left < 6 ? 1 : 0
    sim.beatT += [0.24, 0.2, 0.17][heat]
    sim.emit('beat', { n: sim.beat, heat })
    sim.beat += 1
  }

  sim.update = (inputs) => {
    pulse()
    P.forEach((p, k) => steer(p, inputs[k]))
    if (sim.mode !== 'turn') {
      sim.t += DT
      const past = (t) => sim.t >= t && sim.t - DT < t
      if (sim.mode === 'settle' && sim.t >= T.settle) endTurn()
      else if (sim.mode === 'draw') { if (past(1.6)) sim.emit('clear'); if (sim.t >= 2.4) sim.draws >= RULES.draws ? sim.finish(P[0].wins === P[1].wins ? -1 : P[0].wins > P[1].wins ? 0 : 1) : newRound() }
      else if (sim.mode === 'strike') {
        const w = sim.roundWinner
        const last = P[w].wins >= RULES.wins
        if (past(T.strike)) { sim.emit('strike', { id: w, last }); sim.hitstop(last ? 0.3 : 0.16) }
        if (last) { if (sim.t >= T.end) sim.finish(w) } else {
          if (past(T.clear)) sim.emit('clear')
          if (sim.t >= T.next) newRound()
        }
      }
      return
    }
    const p = P[sim.turn]
    const q = other(p)
    const inp = inputs[p.id]
    const wait = inputs[q.id]
    sim.used += DT
    const sec = Math.ceil(sim.left)
    sim.left = Math.max(0, sim.left - DT)
    if (sim.left <= 5 && Math.ceil(sim.left) !== sec && sim.left > 0) sim.emit('hurry', { n: Math.ceil(sim.left), id: p.id })
    if (q.mark >= 0) q.markAge += DT

    if (inp.powerPress) {
      p.skill = p.skill + 1 >= SKILLS.length ? -1 : p.skill + 1
      sim.emit('select', { id: p.id, skill: p.skill })
    }
    if (inp.pick >= 0 && inp.pick < SKILLS.length) { p.skill = p.skill === inp.pick ? -1 : inp.pick; sim.emit('select', { id: p.id, skill: p.skill }) }
    if (inp.attackPress) p.skill >= 0 ? cast(p) : place(p)
    if (sim.mode !== 'turn') return

    if (wait.undoPress) { undo(q); return }
    if (wait.attackPress) {
      const i = at(q.r, q.c)
      if (q.mark < 0 && open(i)) { q.mark = i; q.markAge = 0; sim.emit('mark', { id: q.id, i }) } else sim.emit('deny', { id: q.id, i })
    }
    if (wait.powerPress || wait.pick === 2) {
      if (!q.rushed && q.gauge >= RULES.rushCost && sim.left > RULES.rushFloor + 1) {
        q.gauge -= RULES.rushCost
        q.rushed = true
        q.stats.skills += 1
        sim.left = Math.max(RULES.rushFloor, sim.left * RULES.rushKeep)
        sim.emit('rush', { id: q.id })
      } else sim.emit('deny', { id: q.id, i: at(q.r, q.c) })
    }
    if (sim.left <= 0) {
      gain(sim, q, GAIN.timeout)
      sim.undoable = null
      sim.emit('timeout', { id: p.id })
      endTurn()
    }
  }
  return sim
}
