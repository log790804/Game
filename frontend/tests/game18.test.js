import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, RULES } from '../src/games/game18/sim.js'
import { createBot } from '../src/games/game18/bot.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const N = () => ({ attackPress: false, powerPress: false })
const FIRE = { attackPress: true, powerPress: false }
const DODGE = { attackPress: false, powerPress: true }

// 快轉到指定階段；plain 會拿掉隨機的干擾與回合變化
function until(sim, phase) {
  for (let i = 0; i < 3000 && sim.phase !== phase; i += 1) {
    sim.step([N(), N()])
    sim.cues = []
  }
  assert.equal(sim.phase, phase)
  sim.twist = ''
  sim.events.length = 0
  return sim
}
const stand = (seed = 1) => until(createSim({ seed }), 'stand')
const live = (seed = 1) => until(createSim({ seed }), 'live')
function run(sim, seconds, plan = {}) {
  const out = []
  const n = Math.round(seconds / DT)
  const at = Object.fromEntries(Object.entries(plan).map(([t, v]) => [Math.round(t / DT), v]))
  for (let i = 0; i < n; i += 1) {
    sim.step(at[i] ?? [N(), N()])
    out.push(...sim.events.splice(0))
  }
  return out
}
const has = (ev, type) => ev.find((e) => e.type === type)

test('先開槍且對手沒反應：命中扣一滴血，並記錄拔槍時間', () => {
  const sim = live()
  const ev = run(sim, 0.9, { 0.25: [FIRE, N()] })
  assert.ok(Math.abs(has(ev, 'fire').reaction - 0.25) < 0.02)
  assert.equal(has(ev, 'hit').id, 1)
  assert.equal(sim.duel[1].hp, RULES.hp - 1)
})

test('訊號前開槍是偷跑：自己卡彈，對手拿到黃金子彈', () => {
  const sim = stand()
  const ev = run(sim, 1.2, { 0.2: [FIRE, N()], 0.4: [FIRE, N()], 0.6: [N(), FIRE] })
  assert.equal(has(ev, 'foul').id, 0)
  assert.ok(has(ev, 'click'), '卡彈時扣扳機只會空響')
  assert.equal(has(ev, 'hit').id, 0)
  assert.equal(sim.duel[0].hp, RULES.hp - 2)
})

test('訊號後 0.1 秒內出手也算偷跑，剛好同一瞬間不會賺到', () => {
  const sim = live()
  assert.equal(has(run(sim, 0.1, { 0: [N(), FIRE] }), 'foul').id, 1)
})

test('兩人同時偷跑：重來，不扣血也不多算回合', () => {
  const sim = stand()
  const ev = run(sim, 0.5, { 0.2: [FIRE, FIRE] })
  assert.ok(has(ev, 'bothFoul'))
  assert.equal(sim.round, 1)
  assert.deepEqual(sim.duel.map((p) => p.hp), [RULES.hp, RULES.hp])
})

test('假動作騙到對手偷跑會得到額外氣勢，而且每回合有次數限制', () => {
  const sim = stand()
  sim.goAt = 99
  const ev = run(sim, 0.6, { 0.05: [DODGE, N()], 0.4: [N(), FIRE] })
  assert.equal(has(ev, 'foul').baited, true)
  assert.equal(sim.duel[0].gauge, 35)
  const again = stand()
  again.goAt = 99
  const many = run(again, 4, { 0.1: [DODGE, N()], 1: [DODGE, N()], 2: [DODGE, N()], 3: [DODGE, N()] })
  assert.equal(many.filter((e) => e.type === 'feint').length, RULES.feints)
})

test('最後一刻才閃是完美閃避，反擊是兩滴血的黃金子彈', () => {
  const sim = live()
  const arrive = 0.25 + RULES.firstFlight
  const ev = run(sim, 1.6, { 0.25: [FIRE, N()], [arrive - 0.06]: [N(), DODGE], [arrive + 0.1]: [N(), FIRE] })
  assert.equal(has(ev, 'dodge').perfect, true)
  assert.equal(ev.filter((e) => e.type === 'fire')[1].reaction, 0, '反擊不算拔槍時間')
  assert.equal(has(ev, 'hit').id, 0)
  assert.equal(sim.duel[0].hp, RULES.hp - 2)
})

test('太早閃會露出破綻，還是會中彈', () => {
  const sim = live()
  const ev = run(sim, 0.9, { 0.25: [FIRE, N()], 0.27: [N(), DODGE] })
  assert.ok(!has(ev, 'dodge'))
  assert.equal(has(ev, 'hit').id, 1)
})

test('兩槍幾乎同時會相撞，按得多的人贏；平手則繼續打', () => {
  const plan = { 0.25: [FIRE, N()], 0.28: [N(), FIRE] }
  const mash = {}
  for (let i = 0; i < 14; i += 1) mash[0.9 + i * 0.1] = [FIRE, i % 3 ? N() : FIRE]
  const sim = live()
  const ev = run(sim, 2.6, { ...plan, ...mash })
  assert.ok(has(ev, 'clash'))
  assert.equal(has(ev, 'clashWin').id, 0)
  assert.equal(sim.duel[1].hp, RULES.hp - 1)
  const even = live()
  assert.ok(has(run(even, 2.8, plan), 'clashDraw'))
  assert.equal(even.phase, 'live')
})

test('差距超過相撞範圍時，先開槍的人先命中', () => {
  const sim = live()
  const ev = run(sim, 1, { 0.25: [N(), FIRE], 0.45: [FIRE, N()] })
  assert.ok(!has(ev, 'clash'))
  assert.equal(has(ev, 'hit').id, 0)
})

test('氣勢滿時下一槍是三連發，可以跟著節奏全部閃掉', () => {
  const sim = live()
  sim.duel[0].gauge = 100
  const f = 0.3 + RULES.firstFlight
  const ev = run(sim, 2, { 0.3: [FIRE, N()], [f - 0.05]: [N(), DODGE], [f + 0.31]: [N(), DODGE], [f + 0.81]: [N(), DODGE] })
  assert.equal(ev.filter((e) => e.type === 'dodge').length, 3)
  assert.ok(!has(ev, 'hit'))
  assert.equal(sim.duel[0].gauge, 0)
})

test('對槍越久子彈越快；沒人出手時也會升溫', () => {
  const sim = live()
  const ev = run(sim, RULES.hurry + 0.1)
  assert.ok(has(ev, 'hurry'))
  run(sim, 0.05, { 0: [FIRE, N()] })
  assert.ok(sim.bullets[0].dur < RULES.flight)
})

test('六發打完要換彈', () => {
  const sim = live()
  sim.duel[0].ammo = 1
  const ev = run(sim, 0.05, { 0.02: [FIRE, N()] })
  assert.ok(!has(ev, 'fire')) // 0.1 秒內是偷跑
  const s2 = live()
  run(s2, 0.2)
  s2.duel[0].ammo = 1
  assert.ok(has(run(s2, 0.05, { 0: [FIRE, N()] }), 'reload'))
})

test('干擾不會緊貼真正的訊號', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const sim = createSim({ seed })
    sim.cues.forEach((c, i) => {
      assert.ok(c.at < sim.goAt - 0.7)
      if (i) assert.ok(c.at - sim.cues[i - 1].at >= 0.75)
    })
  }
})

test('60、144、240Hz 的結果完全相同', () => {
  const results = [60, 144, 240].map((hz) => {
    const sim = createSim({ seed: 7 })
    let n = 0
    const log = []
    const stepper = createStepper(STEP, () => {
      n += 1
      sim.step([n % 97 === 0 ? FIRE : N(), n % 61 === 0 ? DODGE : n % 131 === 0 ? FIRE : N()])
      sim.events.splice(0).forEach((e) => log.push(`${n}:${e.type}`))
    })
    while (n < 3600) stepper.advance(1 / hz)
    return log.filter((l) => parseInt(l, 10) <= 3600).join()
  })
  assert.equal(results[0], results[1])
  assert.equal(results[1], results[2])
})

test('電腦對打：場場分出勝負、兩邊機會相當、長度合理', () => {
  const wins = [0, 0]
  let secs = 0
  let rounds = 0
  const seen = {}
  const games = 200
  for (let g = 0; g < games; g += 1) {
    const sim = createSim({ seed: g + 1 })
    let s = g * 7919 + 1
    const random = () => { s = (s * 48271) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < 20; i += 1) random()
    const bots = [createBot(0, { random }), createBot(1, { random })]
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 600) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.splice(0).forEach((e) => { seen[e.type] = (seen[e.type] ?? 0) + 1 })
      n += 1
    }
    assert.equal(sim.phase, 'over')
    wins[sim.winner] += 1
    secs += n / 120
    rounds += sim.round
  }
  if (process.env.STATS) console.log({ wins, avgSeconds: secs / games, avgRounds: rounds / games, perGame: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, +(v / games).toFixed(2)])) })
  assert.ok(Math.abs(wins[0] - wins[1]) < games * 0.2)
  assert.ok(secs / games > 30 && secs / games < 150)
})

test('閃避途中先按開槍會記住，閃過子彈的瞬間立刻反擊', () => {
  const sim = live()
  const arrive = 0.25 + RULES.firstFlight
  const ev = run(sim, 0.9, { 0.25: [FIRE, N()], [arrive - 0.08]: [N(), DODGE], [arrive - 0.04]: [N(), FIRE] })
  const shots = ev.filter((e) => e.type === 'fire')
  assert.equal(shots.length, 2)
  assert.equal(shots[1].gold, true)
})

test('按得太早的開槍不會留太久', () => {
  const sim = live()
  const ev = run(sim, 1.2, { 0.2: [FIRE, N()], 0.3: [FIRE, DODGE] })
  assert.equal(ev.filter((e) => e.type === 'fire').length, 1)
})

test('中彈後說明原因：太早閃、太晚閃', () => {
  const a = run(live(), 0.9, { 0.25: [FIRE, N()], 0.35: [N(), DODGE] })
  assert.equal(has(a, 'hit').why, 'early')
  assert.ok(has(a, 'hit').early > 0 && has(a, 'hit').early < 0.1)
  const arrive = 0.25 + RULES.firstFlight
  const b = run(live(), 1, { 0.25: [FIRE, N()], [arrive + 0.08]: [N(), DODGE] })
  assert.equal(has(b, 'regret').why, 'late')
})

test('致命子彈逼近時進入生死瞬間，每人每場只有一次，此時才閃仍來得及', () => {
  const sim = live()
  sim.duel[1].hp = 1
  const arrive = 0.25 + RULES.firstFlight
  const ev = run(sim, 0.9, { 0.25: [FIRE, N()], [arrive - 0.05]: [N(), DODGE] })
  assert.equal(has(ev, 'brink').id, 1)
  assert.equal(has(ev, 'dodge').clutch, true)
  assert.ok(!has(run(sim, 1, { 0.3: [FIRE, N()] }), 'brink'))
  assert.equal(sim.duel[1].hp, 0)
})

test('暗號對決：開場先亮暗號，真訊號就是暗號，其他招牌都不是', () => {
  let found = 0
  for (let seed = 1; seed < 200 && found < 10; seed += 1) {
    const sim = createSim({ seed })
    for (let i = 0; i < 9000 && sim.round < 2; i += 1) sim.step([sim.phase === 'live' && sim.t > 0.3 ? FIRE : N(), N()])
    if (sim.twist !== 'code') continue
    found += 1
    assert.ok(sim.code !== '開槍！')
    assert.ok(sim.cues.every((c) => c.text !== sim.code || c.kind !== 'sign'))
    sim.step([N(), N()])
    assert.equal(sim.sign.text, sim.code)
    while (sim.phase !== 'live') sim.step([N(), N()])
    assert.equal(sim.sign.text, sim.code)
    assert.equal(sim.sign.real, true)
  }
  assert.ok(found > 3)
})

test('一發入魂：打空後要換彈，中了扣兩滴血', () => {
  let sim
  for (let seed = 1; sim?.twist !== 'lone'; seed += 1) {
    sim = createSim({ seed })
    for (let i = 0; i < 9000 && sim.round < 2; i += 1) sim.step([sim.phase === 'live' && sim.t > 0.3 ? FIRE : N(), N()])
  }
  assert.equal(sim.duel[0].ammo, 1)
  while (sim.phase !== 'live') sim.step([N(), N()])
  const hp = sim.duel[1].hp
  const ev = run(sim, 0.9, { 0.25: [FIRE, N()] })
  assert.ok(has(ev, 'reload'))
  assert.equal(sim.duel[1].hp, hp - 2)
})
