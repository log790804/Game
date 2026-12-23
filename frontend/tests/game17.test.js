import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, GOAL, noInput, RULES, spot } from '../src/games/game17/sim.js'
import { cellId, cellX, cellY, COLS, createMaze, DIRS, mirrorCell, OPPOSITE, ROWS } from '../src/games/game17/maze.js'
import { createBot } from '../src/games/game17/bot.js'
import { createRandom } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
function ready(seed = 3) {
  const sim = createSim({ seed })
  sim.ready = 0
  sim.step([noInput(), noInput()])
  sim.events.length = 0
  sim.shiftIn = 1e9
  return sim
}
function run(sim, seconds, a = noInput(), b = noInput()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = { ...a, attackPress: false, powerPress: false }
    b = { ...b, attackPress: false, powerPress: false }
    events.push(...sim.events.splice(0))
  }
  return events
}
// 清空內牆，只留外圈，方便單獨測試一條規則
function hollow(sim) {
  sim.maze.edges.forEach((e) => Object.assign(e, { closed: false, crack: false }))
  sim.maze.portals.splice(0, 2, -1, -1)
  sim.maze.shards.length = 0
  return sim
}
function place(p, c, r, dir) {
  Object.assign(p, { x: cellX(c), y: cellY(r), dir })
}

test('300 座迷宮都走得通、中心對稱、沒有死路，起點到鑰匙等距', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const m = createMaze(createRandom(seed))
    assert.ok(m.connected(), `seed ${seed}`)
    m.edges.forEach((e) => { assert.equal(e.closed, m.mirror(e).closed); assert.equal(e.crack, m.mirror(e).crack) })
    for (let id = 0; id < COLS * ROWS; id += 1) {
      assert.ok(Object.keys(DIRS).filter((d) => m.open(id % COLS, Math.floor(id / COLS), d)).length >= 2, `seed ${seed} 格 ${id}`)
    }
    const d = m.distances(cellId(6, 3))
    assert.ok(Math.abs(d[cellId(0, 3)] - d[mirrorCell(cellId(0, 3))]) < 1e-6)
  }
})

test('60、144、240Hz 螢幕走的距離相同', () => {
  const travel = (hz) => {
    const sim = hollow(ready())
    const loop = createStepper(STEP, () => sim.step([press({ x: 1 }), noInput()]))
    for (let i = 0; i < hz; i += 1) loop.advance(1 / hz)
    return sim.runners[0].x
  }
  assert.ok(Math.abs(travel(60) - travel(144)) < 0.09)
  assert.ok(Math.abs(travel(60) - travel(240)) < 0.09)
})

test('轉角寬容：提早按住上，到路口就會轉彎', () => {
  const sim = hollow(ready())
  const p = sim.runners[0]
  place(p, 2, 3, 'right')
  // 只有第 4 欄可以往上
  sim.maze.edge(2, 3, 'up').closed = true
  sim.maze.edge(3, 3, 'up').closed = true
  run(sim, 0.1, press({ x: 1 }))
  run(sim, 0.9, press({ x: 1, y: 1 }))
  assert.ok(p.y > cellY(3) + 0.8, '應該已經往上走')
  assert.ok(Math.abs(p.x - cellX(4)) < 0.35)
})

test('斬擊命中會讓對手掉鑰匙，對手短時間內不能撿回', () => {
  const sim = hollow(ready())
  const [a, b] = sim.runners
  place(a, 4, 3, 'right')
  place(b, 5, 3, 'left')
  a.x += 0.6
  Object.assign(sim.key, { holder: 1, air: 0, fresh: false })
  const ev = run(sim, 0.4, press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'hit' && e.id === 1 && e.steal))
  assert.ok(ev.some((e) => e.type === 'drop'))
  assert.notEqual(sim.key.holder, 1)
  assert.equal(b.state, 'stun')
})

test('隔著牆打不到人，面對面同時出招會互相彈開', () => {
  const sim = hollow(ready())
  const [a, b] = sim.runners
  place(a, 4, 3, 'right')
  place(b, 5, 3, 'left')
  sim.maze.edge(4, 3, 'right').closed = true
  assert.ok(!run(sim, 0.4, press({ attackPress: true })).some((e) => e.type === 'hit'))
  sim.maze.edge(4, 3, 'right').closed = false
  run(sim, 0.5)
  place(a, 4, 3, 'right')
  place(b, 5, 3, 'left')
  a.x += 0.5
  const ev = run(sim, 0.4, press({ attackPress: true }), press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'clash'))
  assert.ok(!ev.some((e) => e.type === 'hit'))
})

test('石牆擋住追兵、可一刀打碎，時間到會消失', () => {
  const sim = hollow(ready())
  const [a, b] = sim.runners
  place(a, 5, 3, 'right')
  place(b, 1, 3, 'right')
  run(sim, 0.02, press({ powerPress: true }))
  const e = sim.maze.edge(5, 3, OPPOSITE.right)
  assert.ok(e.closed && e.owner === 0)
  assert.equal(a.walls, RULES.walls - 1)
  a.y = cellY(5)
  run(sim, 2, noInput(), press({ x: 1 }))
  assert.ok(b.x < e.x, '石牆應該擋住')
  assert.ok(run(sim, 0.3, noInput(), press({ x: 1, attackPress: true })).some((q) => q.type === 'break'))
  assert.ok(!e.closed)
  place(a, 9, 3, 'right')
  run(sim, 0.02, press({ powerPress: true }))
  assert.ok(run(sim, RULES.wallLife + 0.1).some((q) => q.type === 'wallGone'))
})

test('必殺技：紅方撞破牆，藍方穿牆而過', () => {
  for (const id of [0, 1]) {
    const sim = hollow(ready())
    const p = sim.runners[id]
    place(p, 4, 1, 'right')
    place(sim.runners[1 - id], 0, 6, 'right')
    const wall = sim.maze.edge(5, 1, 'right')
    wall.closed = true
    p.gauge = 100
    const go = press({ x: 1, attackPress: true, powerPress: true })
    run(sim, 1.6, id ? noInput() : go, id ? go : noInput())
    assert.ok(p.x > wall.x, `玩家 ${id + 1} 應該通過`)
    assert.equal(wall.closed, id === 1)
  }
})

test('帶鑰匙進自己的終點得分，換新迷宮；先到目標分數獲勝', () => {
  const sim = ready()
  for (let n = 1; n <= RULES.points; n += 1) {
    const before = sim.maze
    sim.twist = null
    Object.assign(sim.key, { holder: 0, air: 0, fresh: false })
    Object.assign(sim.runners[0], spot(GOAL[0]))
    const ev = run(sim, 0.05)
    assert.ok(ev.some((e) => e.type === 'goal'))
    assert.equal(sim.scores[0], n)
    if (n === RULES.points) break
    run(sim, 4)
    assert.notEqual(sim.maze, before)
  }
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)
})

test('時間到平手進入驟死戰，下一分定勝負', () => {
  const sim = ready()
  sim.left = DT
  assert.ok(run(sim, 0.05).some((e) => e.type === 'sudden'))
  Object.assign(sim.key, { holder: 1, air: 0, fresh: false })
  Object.assign(sim.runners[1], spot(GOAL[1]))
  run(sim, 0.05)
  assert.equal(sim.winner, 1)
})

test('道具兩側對稱、撿到後按石牆鍵先用道具，再按才是石牆', () => {
  const sim = hollow(ready())
  const [a, b] = sim.runners
  assert.equal(sim.drops.length, 2)
  assert.equal(sim.drops[1].cell, mirrorCell(sim.drops[0].cell))
  assert.equal(sim.drops[0].kind, sim.drops[1].kind)
  Object.assign(sim.drops[0], { kind: 'swap', x: cellX(3), y: cellY(1) })
  place(a, 3, 1, 'right')
  place(b, 9, 5, 'left')
  assert.ok(run(sim, 0.05).some((e) => e.type === 'pick' && e.kind === 'swap'))
  assert.equal(a.item, 'swap')
  run(sim, 0.3, press({ powerPress: true }))
  assert.ok(Math.abs(a.x - cellX(9)) < 0.1 && Math.abs(b.x - cellX(3)) < 0.1, '應該互換位置')
  assert.equal(a.walls, RULES.walls)
  run(sim, 0.05, press({ powerPress: true }))
  assert.equal(a.walls, RULES.walls - 1)
})

test('追蹤靈火會繞過牆追到人並打掉鑰匙', () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const sim = ready(seed)
    sim.drops.length = 0
    const [a, b] = sim.runners
    place(a, 3, 5, 'right')
    place(b, 6, 1, 'left')
    Object.assign(sim.key, { holder: 1, air: 0, fresh: false })
    a.item = 'wisp'
    const ev = run(sim, 4.6, press({ powerPress: true }))
    const hit = ev.find((e) => e.type === 'hit')
    if (hit) assert.ok(hit.kind === 'bolt' && hit.id === 1 && hit.steal, `seed ${seed}`)
    else assert.ok(sim.maze.distances(cellId(3, 5))[cellId(6, 1)] > 15, `seed ${seed} 沒追到`)
    assert.equal(sim.bolts.length, 0)
  }
})

test('揮刀可以把靈火打回去', () => {
  const sim = hollow(ready())
  const [a, b] = sim.runners
  place(a, 2, 3, 'right')
  place(b, 8, 3, 'left')
  a.item = 'wisp'
  run(sim, 0.02, press({ powerPress: true }))
  while (b.x - sim.bolts[0].x > 1.4) run(sim, DT)
  const ev = run(sim, 2.5, noInput(), press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'reflect' && e.id === 1))
  assert.ok(ev.some((e) => e.type === 'hit' && e.id === 0 && e.kind === 'bolt'))
  assert.ok(!ev.some((e) => e.type === 'hit' && e.id === 1))
})

test('第二回合起四種變化輪流出現，黃金鑰匙算兩分', () => {
  const sim = ready()
  assert.equal(sim.twist, null)
  const seen = new Set()
  for (let i = 0; i < 4; i += 1) {
    sim.scores = [0, 0]
    Object.assign(sim.key, { holder: 0, air: 0, fresh: false })
    Object.assign(sim.runners[0], spot(GOAL[0]))
    const gold = sim.twist === 'gold'
    run(sim, 0.05)
    assert.equal(sim.scores[0], gold ? 2 : 1)
    run(sim, 4)
    seen.add(sim.twist)
    if (sim.twist === 'crack') assert.ok(sim.maze.edges.every((e) => !e.closed || e.crack))
  }
  assert.equal(seen.size, 4)
})

test('電腦對打 40 場：都能分出勝負、不卡牆、兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 1; seed <= 40; seed += 1) {
    const sim = createSim({ seed })
    const bots = [createBot(0), createBot(1)]
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 400) {
      n += 1
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const p of sim.runners) assert.ok(Math.abs(p.x) < 10.2 && Math.abs(p.y) < 5.4)
      if (n % 60 === 0 && sim.maze.edges.every((e) => e.owner < 0)) assert.ok(sim.maze.connected(), '迷宮變形後仍要走得通')
    }
    assert.equal(sim.phase, 'over', `seed ${seed}`)
    wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 11, wins.join(':'))
})
