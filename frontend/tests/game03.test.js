import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES } from '../src/games/game03/sim.js'
import { createBot } from '../src/games/game03/bot.js'
import { DT, noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
const DROP = press({ attack: true, attackPress: true })
const POWER = press({ power: true, powerPress: true })
const floor = (x = 0, o = {}) => ({ x, w: 3.2, u: 1, kind: 'normal', art: 0, ...o })

function ready(seed = 3) {
  const sim = createSim({ seed })
  sim.ready = 0
  sim.step([noInput(), noInput()])
  sim.events.length = 0
  return sim
}
function build(sim, id, xs) {
  sim.players[id].floors = xs.map((x) => floor(x))
  sim.players[id].score = xs.length
}
// 第一步送出輸入，之後放開
function run(sim, seconds, a = noInput(), b = noInput()) {
  const ev = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step(i ? [noInput(), noInput()] : [a, b])
    ev.push(...sim.events.splice(0))
  }
  return ev
}
const until = (sim, ok, seconds = 6, inputs = () => [noInput(), noInput()]) => {
  const ev = []
  for (let i = 0; i < seconds / DT; i += 1) {
    sim.step(inputs(i))
    const now = sim.events.splice(0)
    ev.push(...now)
    if (ok(now)) return ev
  }
  assert.fail('等不到預期的事件')
}
const has = (type) => (ev) => ev.some((e) => e.type === type)

test('60、120、144、240Hz 螢幕的吊車與落點相同', () => {
  const play = (hz) => {
    const sim = ready()
    let n = 0
    const land = []
    const stepper = createStepper(STEP, () => {
      sim.step([n === 90 ? DROP : press({ x: n < 40 ? 1 : 0 }), noInput()])
      n += 1
      land.push(...sim.events.splice(0).filter((e) => e.type === 'land' || e.type === 'miss'))
    })
    for (let i = 0; i < hz * 2; i += 1) stepper.advance(1 / hz)
    return land[0].x
  }
  const base = play(120)
  for (const hz of [60, 144, 240]) assert.equal(play(hz), base)
})

test('落點影子與實際落點一致', () => {
  const sim = ready()
  build(sim, 0, [0, 0, 0])
  run(sim, 0.6)
  const guess = sim.predict(sim.players[0]).x
  const hit = until(sim, (e) => has('land')(e) || has('miss')(e), 2, (i) => [i ? noInput() : DROP, noInput()]).find((e) => e.type === 'land' || e.type === 'miss')
  assert.ok(Math.abs(hit.x - guess) < 0.12, `${hit.x} / ${guess}`)
})

test('兩位玩家拿到的樓層順序相同', () => {
  const sim = createSim({ seed: 9 })
  const kinds = [[], []]
  const bots = [createBot(0, { level: 0.8 }), createBot(1, { level: 0.3 })]
  const seen = [0, 0]
  for (let i = 0; i < 120 * 60; i += 1) {
    sim.step(bots.map((b) => b(sim)))
    sim.events.length = 0
    sim.players.forEach((p, k) => { if (p.index !== seen[k]) { seen[k] = p.index; kinds[k].push(p.kind) } })
  }
  const n = Math.min(kinds[0].length, kinds[1].length)
  assert.ok(n > 15)
  assert.deepEqual(kinds[0].slice(0, n), kinds[1].slice(0, n))
})

test('連續三次完美會加蓋一層，並把樓拉直', () => {
  const sim = ready()
  const p = sim.players[0]
  build(sim, 0, [0, 0.8, 0.8])
  p.combo = 2
  p.fall = { x: 0.8, y: sim.topY(p) + 0.01, vx: 0, vy: -5, kind: 'normal', art: 0 }
  const ev = run(sim, 0.05)
  assert.equal(ev.find((e) => e.type === 'land').grade, 'perfect')
  assert.ok(has('bonus')(ev))
  assert.equal(p.score, 5)
  assert.ok(p.floors[1].x < 0.8)
})

test('重心偏出去會倒塌，補在另一邊可以救回來', () => {
  const lean = [0, 0, 1.2, 2.3]
  const sim = ready()
  build(sim, 0, lean)
  const ev = until(sim, has('collapse'), RULES.dangerTime + 1)
  assert.ok(has('danger')(ev))
  assert.ok(sim.players[0].score < 4)

  const safe = ready()
  build(safe, 0, lean)
  run(safe, 0.4)
  assert.ok(safe.players[0].danger > 0)
  safe.players[0].floors.push(floor(1.2), floor(0.7))
  const ev2 = run(safe, 2)
  assert.ok(has('saved')(ev2) && !has('collapse')(ev2))
})

test('鐵球沒擋會砸掉樓層，準時揮錘會打回去且更快', () => {
  const start = () => {
    const sim = ready()
    build(sim, 0, [0, 0, 0, 0])
    build(sim, 1, [0, 0, 0, 0])
    sim.players[0].gauge = 60
    run(sim, DT, POWER)
    assert.equal(sim.players[0].gauge, 60 - RULES.ballCost)
    return sim
  }
  const hit = start()
  until(hit, has('ballHit'))
  assert.equal(hit.players[1].score, 3)

  const back = start()
  const ev = until(back, has('bat'), 3, () => [noInput(), back.ball.t > back.ball.time - 0.05 ? POWER : noInput()])
  assert.ok(ev.find((e) => e.type === 'bat').perfect)
  assert.equal(back.ball.to, 0)
  assert.ok(back.ball.time < RULES.ballTime)

  // 太早揮會落空，不能靠狂按防守
  const early = start()
  run(early, 0.7)
  until(early, has('ballHit'), 3, (i) => [noInput(), i ? noInput() : POWER])
})

test('備用樓層：每塊只能換一次，放下後才能再換', () => {
  const sim = ready()
  const p = sim.players[0]
  run(sim, 0.4)
  const swap = press({ jump: true, jumpPress: true })
  const first = p.kind + p.art
  const second = p.next.kind + p.next.art
  assert.ok(has('hold')(run(sim, 0.4, swap)))
  assert.equal(p.hold.kind + p.hold.art, first)
  assert.equal(p.kind + p.art, second)
  assert.ok(!has('hold')(run(sim, 0.4, swap)), '同一塊不能再換')
  run(sim, 1.5, DROP)
  assert.ok(has('hold')(run(sim, 0.4, swap)))
  assert.equal(p.kind + p.art, first)
})

test('鋼骨擋下一次鐵球，上面的樓層照樣被砸掉', () => {
  const hit = (power, armor) => {
    const sim = ready()
    build(sim, 1, [0, 0, 0, 0, 0])
    Object.assign(sim.players[1].floors[3], { kind: 'steel', armor })
    sim.ball = { from: 0, to: 1, t: 0.9, time: 1, power, rally: 0 }
    const ev = run(sim, 0.4)
    return [has('block')(ev), sim.players[1].score, sim.players[1].floors[3]?.armor]
  }
  assert.deepEqual(hit(1, true), [false, 4, true])
  assert.deepEqual(hit(3, true), [true, 4, false])
  assert.deepEqual(hit(3, false), [false, 2, undefined])
})

test('搶樓：防守方按得比較多才守得住', () => {
  const tug = (a, b) => {
    const sim = ready()
    build(sim, 0, [0, 0, 0])
    build(sim, 1, [0, 0, 0, 0])
    sim.players[0].gauge = 100
    const left = sim.left
    until(sim, has('tug'), 2, (i) => [i ? noInput() : POWER, noInput()])
    const ev = until(sim, (e) => has('steal')(e) || has('tugHold')(e), 3, (i) => [i % a ? noInput() : DROP, i % b ? noInput() : DROP])
    assert.ok(left - sim.left < 0.1, '拔河時比賽時間暫停')
    return [ev.at(-1).type, ...sim.players.map((p) => p.score)]
  }
  assert.deepEqual(tug(12, 24), ['steal', 5, 2])
  assert.deepEqual(tug(24, 12), ['tugHold', 3, 4])
})

test('黃金樓層只給先疊上去的人', () => {
  const sim = ready()
  build(sim, 0, [0])
  build(sim, 1, [0])
  sim.gold = { id: 1 }
  sim.players.forEach((p, i) => { p.fall = { x: 0.4, y: sim.topY(p) + 0.01 + i, vx: 0, vy: -5, kind: 'normal', art: 0, gold: sim.gold } })
  run(sim, 0.5)
  assert.deepEqual(sim.players.map((p) => p.score), [3, 2])
})

test('時間到同分進延長賽，先完美的人贏', () => {
  const sim = ready()
  build(sim, 0, [0])
  build(sim, 1, [0])
  sim.goldAt = []
  sim.left = DT / 2
  assert.ok(has('sudden')(run(sim, DT * 2)))
  const p = sim.players[1]
  p.fall = { x: 0, y: sim.topY(p) + 0.01, vx: 0, vy: -5, kind: 'normal', art: 0 }
  run(sim, 0.1)
  assert.equal(sim.winner, 1)
})

test('電腦對戰都能打完，且左右勝率相近', () => {
  const wins = [0, 0]
  for (let s = 1; s <= 100; s += 1) {
    const sim = createSim({ seed: s })
    const bots = [createBot(0, { level: 0.55, seed: s }), createBot(1, { level: 0.55, seed: s + 5000 })]
    for (let i = 0; i < 120 * 240 && sim.phase !== 'over'; i += 1) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
    }
    assert.equal(sim.phase, 'over')
    if (sim.winner >= 0) wins[sim.winner] += 1
    for (const p of sim.players) assert.equal(p.score, p.floors.reduce((n, f) => n + f.u, 0))
  }
  assert.ok(Math.min(...wins) > 30, wins.join(':'))
})
