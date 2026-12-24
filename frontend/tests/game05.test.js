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

test('電腦對手的等級有作用：等級高的勝率明顯較高', () => {
  let wins = 0
  for (let seed = 1; seed <= 40; seed += 1) {
    const sim = createSim({ seed })
    let r = seed
    const random = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    const strong = seed % 2
    const bots = [0, 1].map((i) => createBot(i, { level: i === strong ? 0.9 : 0.3, random }))
    while (sim.phase !== 'over' && sim.time < 160) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    if (sim.winner === strong) wins += 1
  }
  assert.ok(wins >= 25, `${wins}/40`)
})

// 玩家 1 繞了一圈，頭在 (6,6) 朝左，前方就是自己的身體 (5,6)
const LOOP = [[7, 6], [8, 6], [8, 5], [8, 4], [7, 4], [6, 4], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8], [5, 9]]
function looped() {
  const sim = ready()
  place(sim.snakes[0], [[6, 6], ...LOOP], { x: -1, y: 0 })
  return sim
}

test('衝刺撞上自己的身體會收網，圈裡的食物全部吃掉；沒衝刺則是撞暈', () => {
  const sim = looped()
  sim.food.push({ id: 90, x: 6, y: 5, kind: 'fruit', look: 0 }, { id: 91, x: 7, y: 5, kind: 'fruit', look: 0 }, { id: 92, x: 15, y: 1, kind: 'fruit', look: 0 })
  assert.equal(sim.loopAhead(0).inside.length, 2)
  const ev = run(sim, 0.2, { ...none(), bite: true })
  const net = ev.find((e) => e.type === 'net')
  assert.equal(net.n, 2)
  assert.equal(net.caught, false)
  assert.equal(lengthOf(sim.snakes[0]), 15)
  assert.ok(sim.food.some((f) => f.id === 92))
  const slow = looped()
  assert.ok(types(run(slow, 0.5)).includes('crash'))
})

test('把對手圍在圈裡收網會重傷他，硬化可以反制', () => {
  const trap = (guard) => {
    const sim = looped()
    place(sim.snakes[1], [[6, 5], [7, 5], [7, 5], [7, 5], [7, 5], [7, 5], [7, 5], [7, 5], [7, 5], [7, 5]], RIGHT)
    Object.assign(sim.snakes[1], { stun: guard ? 0 : 5, guard, t: -9 })
    run(sim, 0.08, { ...none(), bite: true })
    return sim.snakes.map(lengthOf)
  }
  const [me, foe] = trap(0)
  assert.equal(foe, 5)
  assert.ok(me >= 13)
  assert.deepEqual(trap(RULES.guard), [10, 10])
})

test('暈眩快結束時按的衝刺會記住，醒來立刻發動', () => {
  const sim = ready()
  sim.snakes[0].stun = 0.1
  assert.ok(types(run(sim, 0.2, { ...none(), bite: true })).includes('dash'))
  const early = ready()
  early.snakes[0].stun = 0.5
  assert.ok(!types(run(early, 0.7, { ...none(), bite: true })).includes('dash'))
})

test('金果落地前會先預告位置', () => {
  const sim = ready()
  sim.goldIn = RULES.dropSeconds
  const ev = run(sim, 0.1)
  const drop = ev.find((e) => e.type === 'drop')
  assert.ok(drop && sim.drop)
  const gold = run(sim, RULES.dropSeconds).find((e) => e.type === 'gold')
  assert.deepEqual([gold.x, gold.y], [drop.x, drop.y])
})
