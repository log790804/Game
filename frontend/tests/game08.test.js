import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, FRUITS, GROUND, multOf, PLATFORMS, RIM, RULES, W } from '../src/games/game08/sim.js'
import { createBot } from '../src/games/game08/bot.js'
import { noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
const oneShot = (i) => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, k.endsWith('Press') ? false : v]))

// 跳過倒數、關閉自然掉落物，方便單獨驗證規則
function ready() {
  const sim = createSim({ seed: 5 })
  sim.ready = 0
  sim.spawnIn = sim.powerIn = sim.bombIn = 1e9
  sim.step([noInput(), noInput()])
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = noInput(), b = noInput()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = oneShot(a)
    b = oneShot(b)
    events.push(...sim.events.splice(0))
  }
  return events
}
const drop = (sim, o) => {
  const it = { id: sim.nextId++, kind: 'fruit', type: 'apple', x: 0, y: 200, vx: 0, vy: 0, g: 900, fall: 320, r: 23, hang: 0, bounces: 0, rot: 0, spin: 0, owner: -1, avoid: -1, avoidT: 0, fuse: 0, passes: 0, age: 0, ...o }
  it.px = it.x
  it.py = it.y
  sim.items.push(it)
  return it
}
const fill = (cat, n) => { cat.basket = Array(n).fill('apple') }

test('30、60、144、240Hz 的移動、衝撞與掉落結果一致', () => {
  const go = (hz) => {
    const sim = ready()
    const it = drop(sim, { x: 900, y: 120 })
    sim.cats[1].x = 1200
    let n = 0
    const stepper = createStepper(STEP, () => {
      n += 1
      if (n <= 72) sim.step([press({ x: 1, attackPress: n === 30, jump: n > 50, jumpPress: n === 50 }), noInput()])
    })
    for (let i = 0; i < hz; i += 1) stepper.advance(1 / hz)
    return [sim.cats[0].x, sim.cats[0].y, it.y]
  }
  const base = go(60)
  for (const hz of [30, 120, 144, 240]) assert.deepEqual(go(hz), base, `${hz}Hz`)
})

test('水果要從上方落進籃口才算接到，滿 12 顆就接不下', () => {
  const sim = ready()
  const c = sim.cats[0]
  drop(sim, { x: c.x + 40, y: c.y - RIM - 60 })
  assert.equal(run(sim, 0.5).filter((e) => e.type === 'catch').length, 1)
  drop(sim, { x: c.x + 90, y: c.y - RIM - 60 })
  assert.equal(run(sim, 0.5).filter((e) => e.type === 'catch').length, 0)
  fill(c, RULES.capacity)
  sim.items = []
  drop(sim, { x: c.x, y: c.y - RIM - 60 })
  run(sim, 0.5)
  assert.equal(c.basket.length, RULES.capacity)
})

test('送回自己的攤位才得分，一次送越多倍率越高', () => {
  for (const n of [4, 5, 10]) {
    const sim = ready()
    const c = sim.cats[0]
    fill(c, n)
    run(sim, 0.5)
    assert.equal(c.score, 0)
    c.x = 70
    run(sim, 2)
    assert.equal(c.score, n * FRUITS.apple.value * multOf(n))
    assert.equal(c.basket.length, 0)
  }
  const sim = ready()
  fill(sim.cats[0], 4)
  sim.cats[0].x = W - 70
  sim.cats[1].x = 600
  run(sim, 1)
  assert.equal(sim.cats[0].score, 0, '對手的攤位不能存')
})

test('衝撞會撞掉一半水果，護盾擋得住，短時間內不會連續被撞', () => {
  const setup = () => {
    const sim = ready()
    sim.cats[0].x = 500
    sim.cats[1].x = 620
    fill(sim.cats[1], 8)
    return sim
  }
  let sim = setup()
  const hurt = run(sim, 0.15, press({ attackPress: true })).find((e) => e.type === 'hurt')
  assert.equal(hurt.lost, 4)
  assert.equal(sim.cats[1].basket.length, 4)
  sim.cats[0].x = sim.cats[1].x - 100
  sim.cats[0].dashIn = 0
  assert.equal(run(sim, 0.2, press({ attackPress: true })).filter((e) => e.type === 'hurt').length, 0)
  sim = setup()
  sim.cats[1].shield = true
  assert.ok(run(sim, 0.15, press({ attackPress: true })).some((e) => e.type === 'block'))
  assert.equal(sim.cats[1].basket.length, 8)
})

test('同時衝撞是互撞；踩頭會偷走兩顆', () => {
  let sim = ready()
  sim.cats[0].x = 540
  sim.cats[1].x = 740
  const both = press({ attackPress: true })
  assert.ok(run(sim, 0.2, both, both).some((e) => e.type === 'clash'))
  sim = ready()
  const [a, b] = sim.cats
  b.x = W / 2
  fill(b, 5)
  Object.assign(a, { x: b.x, y: b.y - 260, ground: false })
  run(sim, 0.4)
  assert.equal(a.basket.length, 2)
  assert.equal(b.basket.length, 3)
})

test('丟出的水果打得到人，跳起來躲得掉', () => {
  const shoot = (dodge) => {
    const sim = ready()
    sim.cats[0].x = 400
    sim.cats[1].x = 760
    fill(sim.cats[0], 1)
    fill(sim.cats[1], 6)
    if (dodge) Object.assign(sim.cats[1], { y: GROUND - 260, vy: -300, ground: false })
    return run(sim, 0.6, press({ powerPress: true })).some((e) => e.type === 'hurt')
  }
  assert.equal(shoot(false), true)
  assert.equal(shoot(true), false)
})

test('炸彈可以丟給對手、對手接住後再丟回來，引線越來越短', () => {
  const sim = ready()
  const [a, b] = sim.cats
  a.x = 400
  b.x = 800
  a.bomb = { fuse: 2, passes: 0, by: -1 }
  const throwIt = press({ powerPress: true })
  run(sim, 0.8, throwIt)
  assert.ok(b.bomb && !a.bomb)
  const first = b.bomb.fuse
  run(sim, 0.8, noInput(), throwIt)
  assert.ok(a.bomb && !b.bomb)
  assert.ok(a.bomb.fuse < first)
  fill(a, 10)
  assert.ok(run(sim, 2).some((e) => e.type === 'boom'))
  assert.equal(a.basket.length, 3)
})

test('大西瓜可以打破並噴出水果', () => {
  const sim = ready()
  sim.melon = { x: 640, y: GROUND, px: 640, py: GROUND, r: 74, hp: 1, landed: true, age: 0, hitT: 1, hurt: [0, 0] }
  sim.cats[0].x = 480
  assert.ok(run(sim, 0.3, press({ attackPress: true })).some((e) => e.type === 'melonBurst'))
  assert.equal(sim.melon, null)
  assert.ok(sim.items.length + sim.cats[0].basket.length + sim.cats[1].basket.length >= 8)
})

test('抱緊籃子會把衝撞的人彈開，但擋不住踩頭，也接不到水果', () => {
  const down = press({ down: true, downPress: true })
  let sim = ready()
  let [a, b] = sim.cats
  Object.assign(a, { x: 500 })
  Object.assign(b, { x: 620 })
  fill(a, 6)
  fill(b, 8)
  const events = run(sim, 0.12, press({ attackPress: true }), down)
  assert.ok(events.some((e) => e.type === 'guard' && e.id === 1))
  assert.equal(b.basket.length, 8)
  assert.equal(a.basket.length, 4)
  assert.ok(a.stun > 0 && b.dashIn === 0)

  sim = ready();
  [a, b] = sim.cats
  b.x = W / 2
  fill(b, 5)
  Object.assign(a, { x: b.x, y: b.y - RIM - 30, vy: 400, ground: false })
  assert.ok(run(sim, 0.2, noInput(), down).some((e) => e.type === 'stomp'))
  assert.equal(b.basket.length, 3)

  sim = ready()
  drop(sim, { x: sim.cats[0].x, y: GROUND - RIM - 40 })
  assert.equal(run(sim, 0.4, down).filter((e) => e.type === 'catch').length, 0)
  run(sim, 1, down)
  assert.equal(sim.cats[0].guard, 0, '不能一直抱著')
})

test('衝撞落空會煞車；冷卻快結束時先按的衝撞會接上', () => {
  const sim = ready()
  const c = sim.cats[0]
  const events = run(sim, 0.25, press({ x: 1, attackPress: true }))
  assert.ok(events.some((e) => e.type === 'skid'))
  assert.ok(c.skid > 0)
  c.dashIn = 0.08
  assert.ok(run(sim, 0.15, press({ attackPress: true })).some((e) => e.type === 'dash'))
})

test('先送到三顆指定水果的人拿到點單獎金，之後換一張新單', () => {
  const sim = ready()
  const [a, b] = sim.cats
  sim.order = { type: 'grape', got: [0, 0] }
  b.basket = ['grape', 'grape']
  b.x = W - 70
  run(sim, 1)
  assert.deepEqual(sim.order.got, [0, 2])
  a.basket = ['grape', 'apple', 'grape', 'grape']
  a.x = 70
  const events = run(sim, 1)
  assert.ok(events.some((e) => e.type === 'orderDone' && e.id === 0))
  assert.equal(a.score, FRUITS.grape.value * 3 + FRUITS.apple.value + RULES.orderBonus)
  assert.equal(sim.order, null)
  run(sim, 3)
  assert.ok(sim.order)
})

test('平台可以從下方跳上去，按「下」跳下來', () => {
  const sim = ready()
  const c = sim.cats[0]
  c.x = PLATFORMS[0].x
  run(sim, 1, press({ jump: true, jumpPress: true }))
  assert.equal(c.y, PLATFORMS[0].y)
  run(sim, 0.8, press({ down: true, downPress: true }))
  assert.equal(c.y, GROUND)
})

test('同分進入驟死戰，接到黃金果的人獲勝', () => {
  const sim = ready()
  sim.left = DT / 2
  assert.ok(run(sim, 0.1).some((e) => e.type === 'sudden'))
  sim.cats[1].x = W / 2
  run(sim, 6)
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 1)
})

test('電腦對戰 60 場都能打完，兩側勝率接近', () => {
  const wins = [0, 0]
  for (let k = 0; k < 60; k += 1) {
    const sim = createSim({ seed: k + 1 })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.6, random: createSim({ seed: k * 2 + i + 99 }).rnd }))
    for (let i = 0; i < 160 / DT && sim.phase !== 'over'; i += 1) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const c of sim.cats) assert.ok(Number.isFinite(c.x + c.y) && c.basket.length <= RULES.capacity)
    }
    assert.equal(sim.phase, 'over')
    if (sim.winner >= 0) wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 18, `勝場 ${wins}`)
})
