import test from 'node:test'
import assert from 'node:assert/strict'
import { advise, LESSONS } from '../src/games/game21/assist.js'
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
  assert.equal(advice({ x: -4, y: 2.4 }).act, '')
  assert.equal(advice({ x: -1, y: 3.2, vx: -13, vy: -5, kind: 'smash', by: 1 }, { x: -4 }).act, 'set')
  assert.equal(advice({ x: -1, y: 2.2, vy: -3 }, { x: -5 }).act, 'dive')
  assert.equal(advice({ x: -1.4, y: 4.4 }, { x: -1.8, y: 1.6, vy: 2, ground: false }).act, 'spike')
  assert.equal(advice({ x: 0.8, y: 4, vx: -14, vy: -3, kind: 'smash', by: 1 }, { x: -1, y: 1.6, vy: 1, ground: false }).act, 'block')
  assert.equal(advice({ x: 4, y: 7 }).act, '')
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

// 模擬新手：看到提示亮起，隔一段不準的反應時間才按，還會漏按。每顆球只算一次
function novice(react, jitter, miss, seed, key) {
  const sim = createMatch({ seed, level: 'full', solo: true, learned: done() })
  const bot = createBot(1, { level: 0.4, seed })
  let r = seed
  const rnd = () => { r = (r * 16807 + 7) % 2147483647; return r / 2147483647 }
  const n = { tries: 0, hits: 0, won: 0 }
  let due = 9
  let was = ''
  let open = false
  for (let k = 0; k < 120 * 600 && sim.phase !== 'over'; k += 1) {
    const [a] = sim.guide.tips()
    const tag = a.now ? a.act : ''
    if (tag && tag !== was && rnd() > miss) due = Math.max(0.05, react + (rnd() * 2 - 1) * jitter)
    was = tag
    const press = due <= 0
    due = press ? 9 : due - DT
    if (press && !open) { open = true; n.tries += 1 }
    sim.step([{ ...noInput(), [key]: press }, bot(sim)])
    for (const e of sim.events.splice(0)) {
      if (!open) continue
      if (e.id === 0 && ['spike', 'set', 'save', 'block'].includes(e.type)) { open = false; n.hits += 1 }
      // 自己得分時這一球不用再打
      if (e.type === 'point') { open = false; if (e.id === 0) n.tries -= 1 }
    }
  }
  assert.equal(sim.phase, 'over')
  n.won = sim.winner === 0 ? 1 : 0
  return n
}
test('輔助全開：反應慢又按不準，按了也幾乎一定打得到，用哪個鍵都一樣', () => {
  for (const [react, jitter, miss] of [[0.3, 0.1, 0.05], [0.45, 0.25, 0.15], [0.6, 0.4, 0.25]]) {
    const sum = { tries: 0, hits: 0, won: 0 }
    for (let g = 1; g <= 9; g += 1) {
      const n = novice(react, jitter, miss, g * 31, ['smartPress', 'attackPress', 'jumpPress'][g % 3])
      for (const k in sum) sum[k] += n[k]
    }
    assert.ok(sum.hits / sum.tries > 0.93, `${sum.hits}/${sum.tries}`)
    assert.ok(sum.won >= 5, `${sum.won}`)
  }
})

test('球還在對手那邊就先按，球過來時照樣打得到', () => {
  const sim = setup({ x: 3, y: 5, vx: -5.5, vy: 6, by: 1 }, { x: -6 })
  const seen = []
  for (let i = 0; i < 360; i += 1) { sim.step([{ ...noInput(), smartPress: i === 0 }, noInput()]); seen.push(...sim.events.splice(0).filter((e) => e.id === 0).map((e) => e.type)) }
  assert.ok(seen.some((t) => ['spike', 'set', 'save'].includes(t)), `${seen}`)
})

test('教學會停下來等玩家按對的鍵，按過就不再停', () => {
  const learned = { set: true, dive: true, spike: true, block: true }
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
