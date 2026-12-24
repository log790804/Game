import test from 'node:test'
import assert from 'node:assert/strict'
import { createRandom } from '../src/shared/arcade/core.js'
import {
  addExtra, createRun, createSetup, currentMatch, finishMatch, GAME_ROUTES, loadTournament, MAX_ROUNDS, minRounds, normalizeState,
  openMatch, playerStats, recordResult, roundsOf, saveTournament, scoreOf, statusOf, swapChoices, swapGame, winnerOf
} from '../src/data/tournament.js'

const setupOf = (red, blue, rounds = 0) => ({ ...createSetup(), rounds, red: { size: red, names: [] }, blue: { size: blue, names: [] } })
const play = (run, result) => { const m = currentMatch(run); m.drawn = true; assert.ok(recordResult(run, m.id, result, [1, 0])) }
const counts = (run, team) => run.players[team].map((_, i) => run.matches.filter((m) => m[team] === i).length)

test('任何人數與局數：每人至少上場一次、次數最多差 1、遊戲不重複', () => {
  for (let red = 1; red <= GAME_ROUTES.length; red += 1) {
    for (let blue = 1; blue <= GAME_ROUTES.length; blue += 1) {
      for (const rounds of [0, 1, 5, 13]) {
        const setup = setupOf(red, blue, rounds)
        const run = createRun(setup, createRandom(red * 1000 + blue * 10 + rounds))
        assert.equal(run.matches.length, rounds ? Math.max(rounds, red, blue) : MAX_ROUNDS)
        assert.equal(new Set(run.matches.map((m) => m.route)).size, run.matches.length)
        for (const team of ['red', 'blue']) {
          const c = counts(run, team)
          assert.ok(Math.min(...c) >= 1, `${team} 有人沒上場`)
          assert.ok(Math.max(...c) - Math.min(...c) <= 1)
          if (run.players[team].length > 1) run.matches.forEach((m, i) => assert.ok(!i || m[team] !== run.matches[i - 1][team], '連續上場'))
        }
      }
    }
  }
})

test('沒選局數就是全部遊戲；局數太少會補到人數', () => {
  assert.equal(roundsOf(setupOf(3, 3)), GAME_ROUTES.length)
  assert.equal(minRounds(setupOf(2, 6, 3)), 6)
  assert.equal(roundsOf(setupOf(2, 6, 3)), 6)
  assert.equal(roundsOf(setupOf(2, 6, 9)), 9)
})

test('計分：平手兩隊都不加分，同分可加賽到分出勝負', () => {
  const run = createRun(setupOf(2, 3, 3), createRandom(4))
  play(run, 'red'); play(run, 'draw')
  assert.equal(statusOf(run), 'playing')
  play(run, 'blue')
  assert.deepEqual(scoreOf(run), { red: 1, blue: 1, draw: 1, played: 3, total: 3 })
  assert.equal(statusOf(run), 'tie')
  assert.ok(addExtra(run, createRandom(1)))
  assert.equal(addExtra(run), false)
  assert.ok(!run.matches.slice(0, 3).some((m) => m.route === run.matches[3].route))
  play(run, 'draw')
  assert.equal(statusOf(run), 'tie')
  addExtra(run, createRandom(2)); play(run, 'blue')
  assert.equal(statusOf(run), 'done')
  assert.equal(winnerOf(run), 'blue')
  assert.equal(playerStats(run, 'blue').reduce((n, p) => n + p.wins, 0), 2)
})

test('全部比完後加賽不會連續抽到同一款；也可以接受平手', () => {
  const run = createRun(setupOf(1, 4), createRandom(8))
  // 遊戲數是單數時，第一局平手才會同分；雙數就輪流贏
  const odd = GAME_ROUTES.length % 2 === 1
  for (let i = 0; i < GAME_ROUTES.length; i += 1) play(run, i || !odd ? ['blue', 'red'][i % 2] : 'draw')
  const last = run.matches.at(-1).route
  addExtra(run, createRandom(3))
  assert.notEqual(run.matches.at(-1).route, last)
  play(run, 'draw')
  run.closed = true
  assert.equal(statusOf(run), 'done')
  assert.equal(winnerOf(run), 'draw')
})

test('換遊戲不會讓賽程出現重複的遊戲', () => {
  const rnd = createRandom(5)
  const run = createRun(setupOf(2, 2), rnd)
  for (let i = 0; i < GAME_ROUTES.length - 1; i += 1) {
    const before = currentMatch(run).route
    assert.ok(swapGame(run, rnd))
    assert.notEqual(currentMatch(run).route, before)
    assert.equal(new Set(run.matches.map((m) => m.route)).size, GAME_ROUTES.length)
    play(run, 'red')
  }
  assert.equal(swapChoices(run).length, 0)
  assert.equal(swapGame(run, rnd), false)
})

test('結果只記一次，且只認目前這一場', () => {
  const memory = new Map()
  globalThis.window = { localStorage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) } }
  try {
    assert.equal(loadTournament().mode, 'normal')
    const state = normalizeState({ mode: 'team' })
    state.setup.red.names[0] = '小明'
    state.setup.red.size = 1
    state.run = createRun(state.setup, createRandom(9))
    const m = state.run.matches[0]
    saveTournament(state)
    assert.equal(openMatch(m.id, m.route), null, '還沒抽出不能開打')
    m.drawn = true
    saveTournament(state)
    assert.equal(openMatch(m.id, m.route).names[0], '小明')
    assert.equal(openMatch(m.id, state.run.matches[1].route), null)
    assert.deepEqual(finishMatch(m.id, 1, [2, 5]), { red: 0, blue: 1, draw: 0, played: 1, total: GAME_ROUTES.length, status: 'playing' })
    assert.equal(finishMatch(m.id, 0, [9, 0]), null)
    assert.equal(openMatch(m.id, m.route), null)
    assert.equal(scoreOf(loadTournament().run).blue, 1)
    memory.set('tournament.json', '{"mode":"team","run":{"id":"x","matches":[{"route":"/nope"}]}}')
    assert.equal(loadTournament().run, null)
  } finally {
    delete globalThis.window
  }
})
