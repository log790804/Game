import test from 'node:test'
import assert from 'node:assert/strict'
import { advise, LEAD, LESSONS } from '../src/games/game21/assist.js'
import { createBot } from '../src/games/game21/bot.js'
import { createMatch } from '../src/games/game21/match.js'
import { createSim, DT } from '../src/games/game21/sim.js'
import { noInput } from '../src/shared/arcade/core.js'

const done = () => Object.fromEntries(Object.keys(LESSONS).map((k) => [k, true]))
function setup(ball, me = {}, opts = {}) {
  const sim = createMatch({ seed: 5, level: 'full', solo: true, learned: done(), ...opts })
  sim.phase = 'fight'
  sim.mode = 'rally'
  Object.assign(sim.ball, { vx: 0, vy: 0, kind: 'free', by: -1 }, ball)
  Object.assign(sim.players[0], me)
  return sim
}
const advice = (...a) => advise(setup(...a), 0)

test('依球況提示該做的動作', () => {
  assert.equal(advice({ x: -3, y: 7 }).act, 'jump')
  assert.equal(advice({ x: -4, y: 2.4 }).act, 'set')
  assert.equal(advice({ x: -1, y: 2.2, vy: -3 }, { x: -5 }).act, 'dive')
  assert.equal(advice({ x: -1.4, y: 4.4 }, { x: -1.8, y: 1.6, vy: 2, ground: false }).act, 'spike')
  assert.equal(advice({ x: 0.8, y: 4, vx: -14, vy: -3, kind: 'smash', by: 1 }, { x: -1, y: 1.6, vy: 1, ground: false }).act, 'block')
  assert.equal(advice({ x: 4, y: 7 }).act, '')
  assert.equal(advice({ x: 4, y: 7 }, { gauge: 100 }).act, 'arm')
})

test('雙人對戰只有提示：結果與沒開輔助完全相同', () => {
  const play = (make) => {
    const sim = make({ seed: 9 })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.6, seed: 4 + i }))
    for (let i = 0; i < 120 * 60 && sim.phase !== 'over'; i += 1) sim.step(bots.map((f) => f(sim)))
    return [sim.ball.x, sim.pace, ...sim.players.flatMap((p) => [p.x, p.score, p.gauge])]
  }
  assert.deepEqual(play((o) => createMatch({ ...o, level: 'full', solo: false })), play(createSim))
})

test('輔助全開：沒推搖桿會自己跑到球下面；推了就聽玩家的', () => {
  const at = (x) => {
    const sim = setup({ x: -1.5, y: 9 }, { x: -6 })
    for (let i = 0; i < 90; i += 1) sim.step([{ ...noInput(), x }, noInput()])
    return sim.players[0].x
  }
  assert.ok(at(0) > -3.2)
  assert.ok(at(-1) < -6)
})

// 模擬新手：只有一顆按鈕，看到亮起來才按，反應慢、還會漏按
function novice(react, miss, seed) {
  const sim = createMatch({ seed, level: 'full', solo: true, learned: done() })
  const bot = createBot(1, { level: 0.4, seed })
  let r = seed
  const rnd = () => { r = (r * 16807 + 7) % 2147483647; return r / 2147483647 }
  let due = 9
  let was = ''
  for (let k = 0; k < 120 * 600 && sim.phase !== 'over'; k += 1) {
    const a = advise(sim, 0, LEAD)
    const tag = a.now ? a.act : ''
    if (tag && tag !== was && rnd() > miss) due = react
    was = tag
    const press = due <= 0
    due = press ? 9 : due - DT
    sim.step([{ ...noInput(), smart: press, smartPress: press }, bot(sim)])
    sim.events.length = 0
  }
  return sim
}
test('新手反應慢又會漏按，也打得完而且贏得了', () => {
  let wins = 0
  for (let g = 1; g <= 12; g += 1) {
    const sim = novice(0.3, 0.25, g * 31)
    assert.equal(sim.phase, 'over')
    if (sim.winner === 0) wins += 1
  }
  assert.ok(wins >= 6, `${wins}`)
})

test('教學會停下來等玩家按對的鍵，按過就不再停', () => {
  const learned = { set: true, dive: true, spike: true, block: true, arm: true }
  const sim = setup({ x: -4.4, y: 7 }, {}, { learned, level: 'hint' })
  const step = (o = {}) => sim.step([{ ...noInput(), ...o }, noInput()])
  for (let i = 0; i < 240 && !sim.guide.coach.act; i += 1) step()
  assert.equal(sim.guide.coach.act, 'jump')
  const y = sim.ball.y
  for (let i = 0; i < 60; i += 1) step({ attackPress: true })
  assert.equal(sim.ball.y, y)
  step({ jump: true, jumpPress: true })
  assert.ok(learned.jump && !sim.players[0].ground)
})

test('教學沒有人按也不會永遠停住', () => {
  const sim = setup({ x: -4.4, y: 7 }, {}, { learned: {} })
  for (let i = 0; i < 120 * 90; i += 1) sim.step([noInput(), noInput()])
  assert.ok(sim.time > 5)
})
