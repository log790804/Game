import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES } from '../src/games/game13/sim.js'
import { createBot } from '../src/games/game13/bot.js'
import { at, shapesAt } from '../src/games/game13/board.js'
import { noInput } from '../src/shared/arcade/core.js'

const start = (o) => { const s = createSim({ ready: 0.01, ...o }); run(s, 3); s.events = []; return s }
function run(s, n, a = {}, b = {}) { for (let i = 0; i < n; i += 1) s.step([{ ...noInput(), ...(i ? {} : a) }, { ...noInput(), ...(i ? {} : b) }]) }
// 輪到的人下在 (r, c)，並等到換人
function put(s, r, c) {
  const p = s.players[s.turn]; p.r = r; p.c = c
  const inp = { attackPress: true }
  p.id ? run(s, 1, {}, inp) : run(s, 1, inp)
  run(s, 60)
}
const line = (s, cells) => cells.forEach(([r, c]) => put(s, r, c))
const types = (s) => s.events.map((e) => e.type)

test('五連得一局，先拿兩局獲勝，輸家先手', () => {
  const s = start()
  line(s, [[7, 3], [0, 0], [7, 4], [0, 2], [7, 5], [0, 4], [7, 6], [0, 6], [7, 7]])
  assert.equal(s.players[0].wins, 1)
  assert.equal(s.line.length, 5)
  run(s, 700)
  assert.equal(s.round, 2)
  assert.equal(s.turn, 1)
  assert.ok(s.board.every((v) => v === 0))
  line(s, [[0, 0], [7, 3], [0, 2], [7, 4], [0, 4], [7, 5], [0, 6], [7, 6], [0, 8], [7, 7]])
  run(s, 500)
  assert.equal(s.phase, 'over')
  assert.equal(s.winner, 0)
})

test('棋型：活三、衝四、活四、邊界不算活三', () => {
  const b = new Array(225).fill(0)
  const set = (cells, v = 1) => cells.forEach(([r, c]) => { b[at(r, c)] = v })
  set([[7, 5], [7, 6], [7, 7]])
  assert.deepEqual(shapesAt(b, at(7, 7), 1).map((s) => s.kind), ['three'])
  set([[7, 8]])
  assert.deepEqual(shapesAt(b, at(7, 8), 1).map((s) => s.kind), ['open4'])
  set([[7, 4]], 2)
  assert.deepEqual(shapesAt(b, at(7, 8), 1).map((s) => s.kind), ['four'])
  set([[0, 0], [1, 0], [2, 0]])
  assert.deepEqual(shapesAt(b, at(2, 0), 1), [])
})

test('不能下在有棋子的點，也不會換人', () => {
  const s = start()
  put(s, 7, 7)
  s.events = []
  put(s, 7, 7)
  assert.equal(s.turn, 1)
  assert.ok(types(s).includes('deny'))
})

test('封印：雙方都不能下，解開時輪到對手', () => {
  const s = start()
  s.players[0].gauge = 60
  s.players[0].r = 5; s.players[0].c = 5
  run(s, 1, { powerPress: true })
  run(s, 1, { attackPress: true })
  run(s, 30)
  assert.equal(s.turn, 0, '施術後仍是自己的回合')
  assert.equal(s.players[0].gauge, 10)
  put(s, 5, 5)
  assert.equal(s.turn, 0)
  put(s, 7, 7)
  put(s, 5, 5)
  assert.equal(s.board[at(5, 5)], 0, '對手被擋住')
  put(s, 8, 8)
  put(s, 5, 5)
  assert.equal(s.board[at(5, 5)], 0, '自己也不能下')
  put(s, 9, 9)
  assert.equal(s.turn, 1)
  put(s, 5, 5)
  assert.equal(s.board[at(5, 5)], 2)
})

test('破石：移除對手棋子並留下坑洞', () => {
  const s = start()
  put(s, 7, 7)
  const p = s.players[1]
  p.gauge = 100; p.r = 7; p.c = 7
  run(s, 1, {}, { powerPress: true })
  run(s, 1, {}, { powerPress: true })
  run(s, 1, {}, { attackPress: true })
  run(s, 30)
  assert.equal(s.board[at(7, 7)], 0)
  assert.ok(s.locks.has(at(7, 7)))
  assert.equal(p.gauge, 0)
  assert.equal(s.turn, 1)
})

test('預判命中會偷走靈力；剛標記就落子不算', () => {
  for (const [wait, reads] of [[120, 1], [5, 0]]) {
    const s = start()
    s.players[0].gauge = 50
    s.players[1].r = 7; s.players[1].c = 7
    const before = s.players[1].gauge
    run(s, wait, {}, { attackPress: true })
    put(s, 7, 7)
    assert.equal(s.players[1].stats.reads, reads)
    assert.equal(s.players[1].gauge > before, reads === 1)
  }
})

test('催促縮短對手時間，每回合一次；時間到換人', () => {
  const s = start()
  s.players[1].gauge = 100
  run(s, 1, {}, { powerPress: true })
  assert.ok(Math.abs(s.left - RULES.turn * RULES.rushKeep) < 0.1)
  run(s, 1, {}, { powerPress: true })
  assert.equal(s.players[1].gauge, 70)
  run(s, 120 * 9)
  assert.equal(s.turn, 1)
  assert.ok(types(s).includes('timeout'))
})

test('悔棋還原盤面與靈力，每局一次，對手落子後失效', () => {
  const s = start()
  put(s, 7, 7)
  run(s, 1, { undoPress: true })
  assert.equal(s.board[at(7, 7)], 0)
  assert.equal(s.turn, 0)
  assert.equal(s.players[0].gauge, 0)
  put(s, 7, 7)
  run(s, 1, { undoPress: true })
  assert.equal(s.board[at(7, 7)], 1, '只有一次')
  put(s, 8, 8); put(s, 3, 3)
  run(s, 1, {}, { undoPress: true })
  assert.equal(s.board[at(8, 8)], 2)
})

test('按住方向鍵連續移動，速度由模擬時間決定', () => {
  const s = start()
  s.players[0].c = 0
  const inp = { ...noInput(), x: 1 }
  for (let i = 0; i < 60; i += 1) s.step([{ ...inp, rightPress: i === 0 }, noInput()])
  assert.ok(s.players[0].c >= 5 && s.players[0].c <= 7, `移動了 ${s.players[0].c} 格`)
})

test('電腦會擋四連；兩台電腦能打完整場且結果可重現', () => {
  const s = start()
  s.players[1].gauge = 0
  const bot = createBot(1, { level: 0.55 })
  line(s, [[7, 3], [7, 2], [7, 4], [0, 0], [7, 5], [0, 2], [7, 6]])
  for (let i = 0; i < 120 * 8 && s.turn === 1; i += 1) s.step([noInput(), bot(s)])
  assert.equal(s.board[at(7, 7)], 2)

  const play = () => {
    const g = createSim({ seed: 3 })
    const bots = [createBot(0, { level: 0.7 }), createBot(1, { level: 0.5 })]
    let n = 0
    while (g.phase !== 'over' && n < 120 * 1500) { g.step(bots.map((b) => b(g))); g.events = []; n += 1 }
    return [g.phase, g.winner, n, g.players.map((p) => p.wins).join()]
  }
  const a = play()
  assert.equal(a[0], 'over')
  assert.deepEqual(a, play())
})
