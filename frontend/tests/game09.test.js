import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, RULES } from '../src/games/game09/sim.js'
import { createBot } from '../src/games/game09/bot.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'
import { createRandom } from '../src/shared/arcade/core.js'

const none = () => ({ holes: [], skill: false })
const at = (...holes) => ({ holes, skill: false })
const skill = () => ({ holes: [], skill: true })
const mole = (type, o = {}) => ({ uid: 1, type, life: 5, age: 1, hp: type === 'helmet' ? 2 : 1, state: 'up', t: 0, ...o })

// 直接進入對戰，並關掉隨機出鼠，方便單獨測一條規則
function ready(opts) {
  const sim = createSim({ seed: 5, ...opts })
  sim.ready = 0
  sim.step([none(), none()])
  sim.sides.forEach((s) => { s.spawnIn = 1e9 })
  sim.events = []
  return sim
}
function step(sim, a = none(), b = none()) {
  sim.step([a, b])
  return sim.events.splice(0)
}
function run(sim, seconds) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) events.push(...step(sim))
  return events
}
const bomb = (side, hole) => ({ uid: 9, side, hole, from: -1, fromHole: -1, rally: 0, air: 0, flight: 0, fuse: 2, fuseMax: 2 })

test('60、120、144、240Hz 螢幕跑出相同的比賽', () => {
  const play = (hz) => {
    const sim = createSim({ seed: 77 })
    const rnd = createRandom(4)
    const bots = [0, 1].map((id) => createBot(id, { level: 0.6, random: rnd }))
    let n = 0
    const stepper = createStepper(STEP, () => { if (n < 2400) { sim.step(bots.map((b) => b(sim))); n += 1 } })
    for (let i = 0; n < 2400 && i < hz * 40; i += 1) stepper.advance(1 / hz)
    return [n, sim.time, ...sim.sides.map((s) => s.score)]
  }
  const base = play(120)
  assert.ok(base[2] > 0)
  for (const hz of [60, 144, 240]) assert.deepEqual(play(hz), base)
})

test('兩邊的地鼠種類與節奏完全相同', () => {
  const sim = createSim({ seed: 9 })
  const seen = [[], []]
  for (let i = 0; i < 120 * 15; i += 1) step(sim).forEach((e) => { if (e.type === 'pop') seen[e.id].push(e.kind) })
  assert.ok(seen[0].length > 10)
  assert.deepEqual(seen[0], seen[1])
})

test('一次按下只得分一次，快槌分數較高', () => {
  const sim = ready()
  sim.sides[0].holes[0].mole = mole('normal')
  sim.sides[1].holes[0].mole = mole('normal', { age: 0.1 })
  step(sim, at(0), at(0))
  assert.deepEqual(sim.sides.map((s) => s.score), [10, 15])
  step(sim, at(0), at(0))
  assert.deepEqual(sim.sides.map((s) => s.score), [10, 15])
  assert.equal(sim.sides[0].stats.whiffs, 0, '剛敲完的洞再按一次不算揮空')
})

test('安全帽要兩下，小雞扣分並中斷連擊', () => {
  const sim = ready()
  const s = sim.sides[0]
  s.holes[3].mole = mole('helmet')
  assert.equal(step(sim, at(3))[0].type, 'helmet')
  assert.equal(s.score, 0)
  step(sim, at(3))
  assert.equal(s.score, 25)
  s.combo = 9
  s.holes[4].mole = mole('chick')
  step(sim, at(4))
  assert.equal(s.score, 5)
  assert.equal(s.combo, 0)
})

test('土堆震動時就敲：猜中地鼠加倍，猜到小雞照樣扣分', () => {
  const sim = ready()
  sim.sides[0].holes[0].mole = mole('normal', { age: -0.1 })
  sim.sides[1].score = 50
  sim.sides[1].holes[0].mole = mole('chick', { age: -0.1 })
  assert.equal(step(sim, at(0), at(0)).find((e) => e.type === 'hit').early, true)
  assert.deepEqual(sim.sides.map((s) => s.score), [20, 50 - RULES.chickPenalty])
})

test('連擊派出小偷：沒敲到被偷分，敲到就沒事', () => {
  for (const guard of [false, true]) {
    const sim = ready()
    sim.sides[1].score = 200
    sim.sides[0].combo = RULES.thiefEvery - 1
    sim.sides[0].holes[0].mole = mole('normal')
    const sent = step(sim, at(0)).find((e) => e.type === 'thief')
    assert.equal(sent.to, 1)
    run(sim, RULES.thiefFlight + 0.05)
    assert.equal(sim.sides[1].holes[sent.hole].mole.type, 'thief')
    const before = sim.sides[0].score
    if (guard) step(sim, none(), at(sent.hole))
    const stolen = run(sim, 2).filter((e) => e.type === 'steal')
    assert.equal(stolen.length, guard ? 0 : 1)
    assert.equal(sim.sides[0].score - before, guard ? 0 : RULES.thiefSteal)
    if (!guard) assert.equal(sim.sides[1].score, 200 - RULES.thiefSteal)
  }
})

test('雙胞胎接連敲中才有獎金', () => {
  for (const [wait, bonus] of [[0.2, 1], [0.6, 0]]) {
    const sim = ready()
    const s = sim.sides[0]
    s.holes[0].mole = mole('twin', { uid: 1, pair: 2 })
    s.holes[5].mole = mole('twin', { uid: 2, pair: 1 })
    step(sim, at(0))
    run(sim, wait)
    assert.equal(step(sim, at(5)).filter((e) => e.type === 'twin').length, bonus)
  }
})

test('揮空會連擊減半並有硬直，亂按贏不了', () => {
  const sim = ready()
  const s = sim.sides[0]
  s.combo = 10
  step(sim, at(7))
  assert.equal(s.combo, 5)
  s.holes[1].mole = mole('normal')
  step(sim, at(1))
  assert.equal(s.score, 0)
  run(sim, RULES.recover)
  step(sim, at(1))
  assert.ok(s.score > 0)
})

test('炸彈敲中飛到對面，爆炸時受害者扣分頭暈、對手得分', () => {
  const sim = ready()
  sim.sides[1].score = 100
  sim.bombs.push(bomb(0, 4))
  assert.ok(step(sim, at(4)).some((e) => e.type === 'bombHit'))
  assert.equal(sim.bombs[0].side, 1)
  const events = run(sim, 2.4)
  assert.equal(events.find((e) => e.type === 'boom')?.id, 1)
  assert.equal(sim.sides[1].score, 100 - RULES.bombDamage)
  assert.equal(sim.sides[0].score, RULES.bombReward)
  assert.ok(sim.sides[1].stun > 0)
})

test('炸彈對打一定會結束', () => {
  const sim = ready()
  sim.bombs.push(bomb(0, 4))
  let hits = 0
  for (let i = 0; i < 120 * 14 && sim.bombs.length; i += 1) {
    const b = sim.bombs[0]
    const input = [none(), none()]
    if (b.air === 0) { input[b.side] = at(b.hole); hits += 1 }
    step(sim, ...input)
    sim.sides.forEach((s) => { s.recover = 0 })
  }
  assert.equal(sim.bombs.length, 0)
  assert.ok(hits <= RULES.maxRally)
})

test('搗蛋可以用滿的能量反彈回去', () => {
  const sim = ready()
  sim.sides.forEach((s) => { s.gauge = 100 })
  assert.equal(step(sim, skill())[0].type, 'prank')
  run(sim, 0.3)
  assert.equal(step(sim, none(), skill())[0].type, 'reflect')
  assert.equal(run(sim, 1).find((e) => e.type === 'prankLand').id, 0)
  assert.equal(sim.sides[0].holes.filter((h) => h.mud > 0).length, 4)
})

test('地鼠王：先敲到的人得分，同一瞬間敲到兩人都算', () => {
  const sim = ready()
  sim.king = { state: 'up', t: 1, hole: 2, hp: 5, left: 8, hits: [0, 0], show: 1 }
  step(sim, at(2), at(2))
  assert.deepEqual(sim.king.hits, [1, 1])
  sim.king.state = 'up'
  sim.king.t = 1
  step(sim, none(), at(2))
  step(sim, at(2), none())
  assert.deepEqual(sim.king.hits, [1, 2])
})

test('同分進入決勝，先敲到黃金地鼠的人贏', () => {
  const sim = ready({ seconds: 1 })
  assert.ok(run(sim, 1.05).some((e) => e.type === 'sudden'))
  while (sim.sudden.state === 'wait') step(sim)
  step(sim, none(), at(sim.sudden.hole))
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 1)
})

test('兩邊勝率平均，每場都會結束', () => {
  const rnd = createRandom(2026)
  const wins = [0, 0]
  const games = 300
  for (let g = 0; g < games; g += 1) {
    const sim = createSim({ seed: g * 7919 + 1 })
    const bots = [0, 1].map((id) => createBot(id, { level: 0.6, random: rnd }))
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 150) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0; n += 1 }
    assert.equal(sim.phase, 'over')
    if (sim.winner >= 0) wins[sim.winner] += 1
  }
  assert.ok(Math.abs(wins[0] - wins[1]) < games * 0.17, `勝場 ${wins}`)
})
