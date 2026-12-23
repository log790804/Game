import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, lengthOf, MAPS, RULES, W, H } from '../src/games/game05/sim.js'
import { createBot } from '../src/games/game05/bot.js'
import { createStepper } from '../src/shared/arcade/loop.js'

const none = () => ({ turns: [], bite: false, guard: false })
function ready(map = 0) {
  const sim = createSim({ seed: 5, map })
  sim.phase = 'play'
  sim.itemIn = sim.goldIn = sim.foodIn = 1e9
  return sim
}
function run(sim, seconds, a = none(), b = none()) {
  const out = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = none(); b = none()
    out.push(...sim.events.splice(0))
  }
  return out
}
// 把蛇排成指定的格子
function place(s, cells, dir) {
  s.cells = cells.map(([x, y]) => ({ x, y }))
  s.tail = { ...s.cells.at(-1) }
  Object.assign(s, { dir, t: 0, grow: 0 })
}
const RIGHT = { x: 1, y: 0 }
const DOWN = { x: 0, y: 1 }
const wall = (n, y = 0, x = 10) => Array.from({ length: n }, (_, i) => [x, y + n - 1 - i])
const types = (ev) => ev.map((e) => e.type)

// 玩家 1 朝右，玩家 2 的身體直直擋在前面
function sideOn(n = 10, top = 0) {
  const sim = ready()
  place(sim.snakes[0], [[7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4]], RIGHT)
  place(sim.snakes[1], wall(n, top), DOWN)
  sim.snakes[1].stun = 5
  return sim
}

test('60、120、144、240Hz 螢幕上前進的距離相同', () => {
  const travel = (hz) => {
    const sim = ready()
    const st = createStepper(DT, () => sim.step([none(), none()]))
    for (let i = 0; i < hz; i += 1) st.advance(1 / hz)
    return sim.snakes[0].cells[0].x
  }
  const d = [60, 120, 144, 240].map(travel)
  assert.ok(d[0] > 7)
  assert.equal(new Set(d).size, 1, d.join())
})

test('同一瞬間連按兩個方向會依序轉彎，180 度回頭會被忽略', () => {
  const sim = ready()
  const s = sim.snakes[0]
  run(sim, 0.7, { ...none(), turns: ['down', 'left'] })
  assert.deepEqual(s.dir, { x: -1, y: 0 })
  assert.equal(s.cells[0].y, 5)
  run(sim, 0.4, { ...none(), turns: ['right'] })
  assert.deepEqual(s.dir, { x: -1, y: 0 })
  assert.equal(s.stun, 0)
})

test('衝刺會咬斷對手，沒衝刺則是自己撞暈', () => {
  const bite = sideOn()
  const ev = run(bite, 0.4, { ...none(), bite: true })
  assert.ok(types(ev).includes('bite'))
  assert.equal(lengthOf(bite.snakes[1]), 5)
  assert.ok(lengthOf(bite.snakes[0]) >= 7) // 可能順便吃到掉下來的果凍
  const bump = sideOn()
  const ev2 = run(bump, 0.7)
  assert.ok(types(ev2).includes('crash') && types(ev2).includes('block'))
  assert.equal(lengthOf(bump.snakes[0]), 5)
  assert.equal(lengthOf(bump.snakes[1]), 10)
})

test('硬化會把咬過來的人彈暈，自己不受傷', () => {
  const sim = sideOn()
  sim.snakes[1].stun = 0
  sim.snakes[1].t = -9
  sim.snakes[1].guard = RULES.guard
  const ev = run(sim, 0.3, { ...none(), bite: true })
  assert.ok(types(ev).includes('parry'))
  assert.equal(lengthOf(sim.snakes[1]), 10)
  assert.equal(lengthOf(sim.snakes[0]), 4)
  assert.ok(sim.snakes[0].stun > 0)
})

test('頂炸彈會滾出去炸到對手', () => {
  const sim = sideOn()
  sim.bombs.push({ id: 1, x: 8, y: 4, dir: null, t: 0, speed: 0, owner: -1 })
  const ev = run(sim, 0.5)
  assert.ok(types(ev).includes('kick') && types(ev).includes('boom'))
  assert.ok(lengthOf(sim.snakes[1]) < 10)
})

test('短於 3 節會少一條命並重生，三條命用完就結束', () => {
  const sim = sideOn(4, 2)
  run(sim, 0.4, { ...none(), bite: true })
  assert.equal(sim.snakes[1].lives, RULES.lives - 1)
  assert.equal(sim.snakes[1].alive, false)
  const ev = run(sim, RULES.respawn)
  assert.ok(types(ev).includes('respawn'))
  assert.equal(lengthOf(sim.snakes[1]), RULES.start)
  sim.snakes[1].lives = 0
  run(sim, 0.05)
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)
})

test('時間到先比命再比長度，同分進入先領先就贏', () => {
  const sim = ready()
  sim.left = 0.02
  sim.snakes[1].grow = 4
  run(sim, 0.05)
  assert.equal(sim.winner, 1)
  const tie = ready()
  tie.left = 0.02
  run(tie, 0.05)
  assert.ok(tie.sudden)
  tie.snakes[0].grow = 1
  run(tie, 0.02)
  assert.equal(tie.winner, 0)
})

test('能量滿時兩鍵同時按會變身，差 0.1 秒也算', () => {
  const sim = ready()
  sim.snakes[0].gauge = 100
  run(sim, 0.1, { ...none(), bite: true })
  const ev = run(sim, 0.02, { ...none(), guard: true })
  assert.ok(types(ev).includes('rage'))
  assert.ok(sim.snakes[0].rage > 0)
})

test('電腦對打：身體保持連續、不出界，而且一定分得出勝負', () => {
  for (let seed = 1; seed <= 24; seed += 1) {
    const sim = createSim({ seed })
    let r = seed
    const random = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    const bots = [0, 1].map((i) => createBot(i, { level: 0.7, random }))
    while (sim.phase !== 'over' && sim.time < 160) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const s of sim.snakes) {
        s.cells.forEach((c, i) => {
          assert.ok(c.x >= 0 && c.y >= 0 && c.x < W && c.y < H)
          const p = s.cells[i - 1]
          if (!p || Math.abs(p.x - c.x) + Math.abs(p.y - c.y) === 1) return
          assert.ok(MAPS[sim.map].portals.length, `seed ${seed} 身體斷開`)
        })
      }
    }
    assert.equal(sim.phase, 'over', `seed ${seed}`)
  }
})
