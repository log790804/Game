import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, noInput, DT, LEVELS, REEFS, RULES, KINDS, PEARL, GORGE } from '../src/games/game15/sim.js'
import { createBot } from '../src/games/game15/bot.js'
import { createRandom } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
// 空海域：沒有其他魚，方便單獨測試兩位玩家
function arena() {
  const sim = createSim({ seed: 3 })
  sim.ready = 0
  sim.step([noInput(), noInput()])
  Object.assign(sim, { fish: [], spawnIn: 1e9, golden: 1e9, sharks: [], events: [] })
  return sim
}
function run(sim, seconds, a = noInput(), b = noInput()) {
  const events = []
  const once = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k.endsWith('Press') ? false : v]))
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = once(a)
    b = once(b)
    events.push(...sim.events.splice(0))
  }
  return events
}
const setLevel = (p, l) => { p.level = l; p.mass = LEVELS[l].mass + 1; p.r = LEVELS[l].r }
function face(sim, la, lb, gap = 1.6) {
  const [a, b] = sim.players
  setLevel(a, la)
  setLevel(b, lb)
  Object.assign(a, { x: -gap / 2, y: 0 })
  Object.assign(b, { x: gap / 2, y: 0 })
  return [a, b]
}
const has = (ev, t) => ev.some((e) => e.type === t)

test('60、120、144、240Hz 螢幕的游動與衝刺距離相同', () => {
  const travel = (hz) => {
    const sim = arena()
    const p = sim.players[0]
    p.x = -9
    let first = true
    const s = createStepper(STEP, () => { sim.step([press({ x: 1, attackPress: first }), noInput()]); first = false })
    for (let i = 0; i < hz; i += 1) s.advance(1 / hz)
    return p.x
  }
  const base = travel(60)
  assert.ok(base > -4)
  for (const hz of [120, 144, 240]) assert.ok(Math.abs(travel(hz) - base) < 0.1, `${hz}Hz`)
})

test('吃得下小魚，吃不下大魚，連吃會加分', () => {
  const sim = arena()
  const [p] = sim.players
  sim.addFish('fry', { x: p.x + 0.3, y: p.y, enter: 0 })
  sim.addFish('fry', { x: p.x + 0.3, y: p.y, enter: 0 })
  const ev = run(sim, 0.05)
  assert.deepEqual(ev.filter((e) => e.type === 'eat').map((e) => e.n), [10, 11])
  sim.addFish('puffer', { x: p.x + 0.3, y: p.y, enter: 0 })
  assert.ok(!has(run(sim, 0.3), 'eat'))
})

test('體重足夠就升階並變大', () => {
  const sim = arena()
  const [p] = sim.players
  p.mass = LEVELS[2].mass - 0.5
  sim.addFish('fry', { x: p.x + 0.3, y: p.y, enter: 0 })
  const ev = run(sim, 0.6)
  assert.ok(ev.some((e) => e.type === 'level' && e.up))
  assert.equal(p.level, 2)
  assert.ok(p.r > 0.52)
})

test('高一階可以叼住對手並吞下，奪走分數', () => {
  const sim = arena()
  const [a, b] = face(sim, 3, 1)
  b.score = 1000
  const ev = run(sim, 3, press({ x: 1 }))
  assert.ok(has(ev, 'grab') && has(ev, 'swallow'))
  // 落後者吞掉領先者：搶走四分之一
  assert.equal(b.score, 750)
  assert.equal(a.score, 400 + 250)
  assert.equal(a.stats.swallows, 1)
})

test('被叼住時連按可以掙脫，叼人的一方會暈眩', () => {
  const sim = arena()
  const [a, b] = face(sim, 3, 1)
  run(sim, 0.4, press({ x: 1 }))
  assert.equal(b.state, 'held')
  const ev = []
  for (let i = 0; i < 10; i += 1) ev.push(...run(sim, 0.08, noInput(), press({ attackPress: true })))
  assert.ok(has(ev, 'escape'))
  assert.equal(b.state, 'free')
  assert.ok(a.dizzy > 0)
  assert.equal(b.stats.escapes, 1)
})

test('小魚從背後衝刺咬尾巴，大魚會掉體重', () => {
  const sim = arena()
  const [a, b] = face(sim, 1, 3, 1.8)
  b.facing = b.ax = 1
  const before = b.mass
  const ev = run(sim, 0.3, press({ x: 1, attackPress: true }), press({ x: 0.3 }))
  assert.ok(ev.some((e) => e.type === 'bite' && e.crit))
  assert.ok(b.mass < before * 0.75)
  assert.ok(sim.orbs.length > 2 || a.mass > 1)
})

test('同階正面對衝會彈開，不會有一方占便宜', () => {
  const sim = arena()
  const [a, b] = face(sim, 2, 2, 3)
  const ev = run(sim, 0.4, press({ x: 1, attackPress: true }), press({ x: -1, attackPress: true }))
  assert.ok(has(ev, 'clash'))
  assert.ok(!has(ev, 'bite'))
  assert.ok(Math.abs(a.x + b.x) < 0.01)
})

test('泡泡砲困住同階對手後可以吞掉他', () => {
  const sim = arena()
  const [, b] = face(sim, 2, 2, 3.4)
  run(sim, 0.9, press({ power: true, powerPress: true }), press({ x: 1 }))
  b.x = sim.players[0].x + 3
  const ev = run(sim, 2.2, press({ x: 1 }))
  assert.ok(has(ev, 'trap'))
  assert.ok(has(ev, 'grab'))
})

test('體力用完不能一直衝刺', () => {
  const sim = arena()
  let n = 0
  for (let i = 0; i < 8; i += 1) n += run(sim, 0.32, press({ x: i % 2 ? 1 : -1, attackPress: true })).filter((e) => e.type === 'dash').length
  assert.ok(n >= 3 && n <= 6, `${n}`)
})

test('海葵叢只擋三階以上的魚', () => {
  const [z] = REEFS
  const enter = (l) => {
    const sim = arena()
    const [p] = sim.players
    setLevel(p, l)
    Object.assign(p, { x: z.x + 3, y: z.y })
    run(sim, 0.6, press({ x: -1 }))
    return Math.abs(p.x - z.x)
  }
  let sim = arena()
  Object.assign(sim.players[0], { x: z.x, y: z.y })
  run(sim, 0.2)
  assert.ok(sim.hidden(sim.players[0]))
  sim = arena()
  setLevel(sim.players[0], 4)
  Object.assign(sim.players[0], { x: z.x + 0.4, y: z.y })
  run(sim, 0.1)
  assert.ok(sim.players[0].x - z.x > z.r)
  assert.ok(enter(4) > z.r)
})

test('巨鯊會先警告再衝過，咬到人扣分', () => {
  const sim = arena()
  const [a] = sim.players
  a.score = 500
  sim.sharks = [100]
  const ev = run(sim, 4)
  assert.ok(ev.findIndex((e) => e.type === 'warn') < ev.findIndex((e) => e.type === 'shark'))
  assert.equal(ev.find((e) => e.type === 'devoured')?.id, 0)
  assert.equal(a.score, 200)
})

test('必殺技：玩家 1 胃口大兩階，玩家 2 電暈附近的對手與魚', () => {
  let sim = arena()
  sim.players[0].gauge = 100
  run(sim, 0.6, press({ attackPress: true, powerPress: true }))
  sim.addFish('puffer', { x: sim.players[0].x + 0.4, y: sim.players[0].y, enter: 0 })
  assert.ok(has(run(sim, 0.1), 'eat'))
  sim = arena()
  const [a, b] = face(sim, 2, 2, 3)
  b.gauge = 100
  const ev = run(sim, 1.4, noInput(), press({ attackPress: true, powerPress: true }))
  assert.ok(has(ev, 'storm'))
  assert.ok(a.dizzy > 0)
})

test('電腦對打 12 場：90 秒結束、數值正常、同種子結果相同', () => {
  const play = (seed) => {
    const sim = createSim({ seed })
    const rnd = createRandom(seed)
    const bots = [0, 1].map((i) => createBot(i, { rnd }))
    let steps = 0
    while (sim.phase !== 'over' && steps < 120 * 200) {
      sim.step(bots.map((f) => f(sim)))
      sim.events.length = 0
      steps += 1
      for (const p of sim.players) {
        assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy + p.score + p.mass))
        assert.ok(Math.abs(p.x) <= RULES.w / 2 + 1.2 && p.score >= 0)
      }
      assert.ok(sim.fish.length < 120)
    }
    assert.equal(sim.phase, 'over')
    return sim.players.map((p) => p.score).join()
  }
  for (let s = 1; s <= 12; s += 1) play(s)
  assert.equal(play(5), play(5))
})

test('完美閃避：對手咬下的瞬間往旁邊衝開，對手撲空發暈，太早衝則沒有效果', () => {
  const setup = (early) => {
    const sim = arena()
    face(sim, 3, 2, 1.9)
    const [a, b] = sim.players
    a.invul = b.invul = 0
    const log = []
    if (early) { log.push(...run(sim, 0.1, noInput(), press({ y: 1, attackPress: true }))) }
    log.push(...run(sim, DT, press({ x: 1, attackPress: true }), early ? noInput() : press({ y: 1, attackPress: true })))
    log.push(...run(sim, 0.1))
    return { a, b, log }
  }
  const good = setup(false)
  const e = good.log.find((o) => o.type === 'dodge')
  assert.equal(e?.id, 1)
  assert.equal(good.b.state, 'free')
  assert.equal(good.b.stats.dodges, 1)
  assert.ok(!good.log.some((o) => o.type === 'grab'))
  assert.ok(!setup(true).log.some((o) => o.type === 'dodge'))
})

test('衝刺會對準前方 30 度內的獵物，背後的不會', () => {
  const go = (x, y) => {
    const sim = arena()
    const p = sim.players[0]
    Object.assign(p, { x: 0, y: 0 })
    Object.assign(sim.players[1], { x: 10, y: 5 })
    sim.addFish('fry', { x, y, vx: 0, enter: 0 })
    run(sim, DT, press({ x: 1, attackPress: true }))
    return p.ay
  }
  assert.ok(go(2.4, 0.9) > 0.2)
  assert.equal(go(-2, 0.5), 0)
})

test('珍珠：含住會得分，被咬會掉，躲進海葵也會掉', () => {
  const sim = arena()
  sim.sharks = []
  const [a, b] = sim.players
  sim.left = PEARL.at[0]
  run(sim, DT * 2)
  assert.ok(sim.pearl)
  Object.assign(sim.pearl, { lock: 0, y: 0, x: 0 })
  Object.assign(a, { x: 0, y: 0 })
  Object.assign(b, { x: 8, y: 3 })
  run(sim, 1.2)
  assert.equal(sim.pearl.by, 0)
  assert.ok(a.score >= 30)
  face(sim, 1, 1, 1.4)
  a.invul = b.invul = 0
  const log = run(sim, 0.2, noInput(), press({ x: -1, attackPress: true }))
  assert.ok(log.some((o) => o.type === 'pearlDrop' && o.id === 0))
  Object.assign(sim.pearl, { by: 0 })
  Object.assign(a, { x: REEFS[0].x, y: REEFS[0].y + 0.3, state: 'free', vx: 0, vy: 0 })
  run(sim, DT * 2)
  assert.equal(sim.pearl.by, -1)
  sim.pearl.left = DT
  run(sim, DT * 2)
  assert.equal(sim.pearl, null)
})

test('四階以上會餓到剛好維持該階，不會自己退化', () => {
  const sim = arena()
  const p = sim.players[0]
  setLevel(p, 4)
  p.mass = 150
  run(sim, 20)
  assert.equal(p.level, 4)
  assert.ok(Math.abs(p.mass - LEVELS[4].mass) < 0.01)
})

test('進化震波彈開比自己大的對手，不會彈開獵物', () => {
  const go = (level) => {
    const sim = arena()
    const [a, b] = sim.players
    setLevel(a, 1)
    a.mass = LEVELS[2].mass - 0.5
    setLevel(b, level)
    Object.assign(a, { x: 0, y: 0 })
    Object.assign(b, { x: 2.4, y: 0, facing: 1, ax: 1, invul: 0 })
    sim.addFish('fry', { x: 0.3, y: 0, vx: 0, enter: 0 })
    const log = run(sim, DT * 2)
    assert.ok(log.some((e) => e.type === 'level' && e.up))
    return b.vx
  }
  assert.ok(go(3) > 5)
  assert.ok(go(1) < 1)
})

test('淺水開場安全：完全不動 10 秒也不會被大魚咬，身邊就有小魚可吃', () => {
  for (let seed = 1; seed <= 15; seed += 1) {
    const sim = createSim({ seed })
    sim.ready = 0
    const near = sim.fish.filter((f) => f.kind === 'fry' && Math.abs(f.x + 9) < 7 && Math.abs(f.y - 4) < 3)
    assert.ok(near.length >= 4)
    assert.ok(!run(sim, 10).some((e) => e.type === 'hurt'))
    assert.ok(sim.fish.every((f) => !KINDS[f.kind].hunts || f.y < 2))
  }
})

test('連吃到一定數量會進入狂吃，之後會結束', () => {
  const sim = arena()
  const p = sim.players[0]
  const log = []
  for (let i = 0; i < GORGE.chain; i += 1) {
    sim.addFish('fry', { x: p.x + 0.2, y: p.y, vx: 0, enter: 0 })
    log.push(...run(sim, DT * 3))
  }
  assert.equal(log.filter((e) => e.type === 'gorge' && e.id === 0).length, 1)
  assert.ok(p.gorge > 3)
  run(sim, GORGE.time + 0.1)
  assert.equal(p.gorge, 0)
})
