import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES, SPEED } from '../src/games/game11/sim.js'
import { createBot } from '../src/games/game11/bot.js'
import { COLS, MAPS, parseMap, ROWS, TILE } from '../src/games/game11/maps.js'
import { DT, noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const input = (o) => ({ ...noInput(), ...o })
// 空曠場地：只留基地，方便量測
function arena() {
  const sim = createSim({ seed: 3, map: 0 })
  sim.grid.fill('.')
  sim.barrels = []
  sim.phase = 'fight'
  sim.dropIn = 1e9
  const [a, b] = sim.tanks
  Object.assign(a, { x: 400, y: 200, dir: 0 })
  Object.assign(b, { x: 700, y: 200 })
  return sim
}
function run(sim, seconds, a = noInput(), b = noInput()) {
  const events = []
  const once = (i) => ({ ...i, attackPress: false, powerPress: false })
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = once(a)
    b = once(b)
    events.push(...sim.events.splice(0))
  }
  return events
}
const has = (ev, type) => ev.some((e) => e.type === type)

test('60、120、144、240Hz 的移動、衝刺與擊退距離相同', () => {
  const go = (hz) => {
    const sim = arena()
    let n = 0
    const st = createStepper(STEP, () => { sim.step([input({ x: 1, powerPress: n === 30, attackPress: n === 5 }), noInput()]); n += 1 })
    for (let i = 0; n < 180; i += 1) st.advance(1 / hz)
    const [a, b] = sim.tanks
    return { n, a: a.x, b: b.x }
  }
  const base = go(120)
  assert.ok(base.a > 500)
  for (const hz of [60, 144, 240]) assert.deepEqual(go(hz), base)
})

test('一般砲彈扣一格血並擊退', () => {
  const sim = arena()
  const ev = run(sim, 1, input({ attackPress: true }))
  assert.equal(sim.tanks[1].hearts, RULES.hearts - 1)
  assert.ok(sim.tanks[1].x > 700)
  assert.ok(has(ev, 'hit'))
})

test('按住蓄力，放開射出兩格傷害的重砲；蓄力時砲口鎖定', () => {
  const sim = arena()
  run(sim, 0.9, input({ attack: true, y: 1 }))
  assert.ok(sim.tanks[0].charge >= 1)
  assert.ok(sim.tanks[0].y < 200)
  assert.equal(sim.tanks[0].dir, -Math.PI / 2)
  Object.assign(sim.tanks[0], { y: 200, dir: 0 })
  run(sim, 1)
  assert.equal(sim.tanks[1].hearts, RULES.hearts - 2)
})

test('衝刺會把砲彈反彈給對手', () => {
  const sim = arena()
  run(sim, 0.35, input({ attackPress: true }))
  const ev = run(sim, 1.2, noInput(), input({ x: -1, powerPress: true }))
  assert.ok(has(ev, 'deflect'))
  assert.equal(sim.tanks[0].hearts, RULES.hearts - 2)
  assert.equal(sim.tanks[1].hearts, RULES.hearts)
})

test('衝撞造成傷害與暈眩，互撞則兩敗俱退', () => {
  let sim = arena()
  sim.tanks[1].x = 470
  run(sim, 0.3, input({ x: 1, powerPress: true }))
  assert.equal(sim.tanks[1].hearts, RULES.hearts - 1)
  assert.ok(sim.tanks[1].stun > 0)
  sim = arena()
  sim.tanks[1].x = 520
  const ev = run(sim, 0.4, input({ x: 1, powerPress: true }), input({ x: -1, powerPress: true }))
  assert.ok(has(ev, 'clash'))
  assert.equal(sim.tanks[0].hearts + sim.tanks[1].hearts, RULES.hearts * 2)
})

test('擊毀會傷到基地並重生；護盾擋一次', () => {
  const sim = arena()
  sim.tanks[1].hearts = 1
  sim.tanks[1].shield = 5
  run(sim, 0.8, input({ attackPress: true }))
  assert.equal(sim.tanks[1].hearts, 1)
  run(sim, 0.8, input({ attackPress: true }))
  assert.equal(sim.tanks[1].alive, false)
  assert.equal(sim.bases[1].hp, RULES.baseHp - RULES.killBaseDamage)
  run(sim, RULES.respawn)
  assert.equal(sim.tanks[1].alive, true)
  assert.ok(sim.tanks[1].safe > 0)
})

test('頓幀期間按下的開火不會被吃掉', () => {
  const sim = arena()
  sim.freeze = 0.1
  const ev = run(sim, 0.3, input({ attackPress: true }))
  assert.ok(has(ev, 'fire'))
})

test('時間到比基地耐久，相同則進入驟死戰', () => {
  let sim = arena()
  sim.bases[0].hp = 80
  sim.left = 0.05
  run(sim, 0.2)
  assert.equal(sim.winner, 1)
  sim = arena()
  sim.left = 0.05
  run(sim, 0.2)
  assert.equal(sim.sudden, true)
  assert.equal(sim.phase, 'fight')
  run(sim, 31)
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, -1)
})

test('單向前進也能滑進一格寬的通道', () => {
  const sim = arena()
  for (let r = 0; r < ROWS; r += 1) if (r !== 4) sim.grid[r * COLS + 12] = 'S'
  sim.tanks[1].y = 500
  sim.tanks[0].y = 4.95 * TILE
  run(sim, 2.2, input({ x: 1 }))
  assert.ok(sim.tanks[0].x > 13 * TILE)
  assert.ok(Math.hypot(sim.tanks[0].vx, sim.tanks[0].vy) <= SPEED + 1)
})

test('每張地圖左右對稱，尺寸與重生點正確', () => {
  MAPS.forEach((m, i) => {
    const lv = parseMap(i)
    assert.equal(lv.cells.length, COLS * ROWS, m.name)
    assert.equal(lv.bases.length, 2)
    assert.ok(lv.spawns[0].length >= 2 && lv.spawns[0].length === lv.spawns[1].length)
    lv.cells.forEach((c, k) => assert.equal(c, lv.cells[k - (k % COLS) + COLS - 1 - (k % COLS)]))
  })
})

test('電腦對戰 24 場都能分出勝負，坦克不會卡進牆或出界', () => {
  const wins = [0, 0]
  for (let g = 0; g < 24; g += 1) {
    const sim = createSim({ seed: g * 7 + 1, map: g % MAPS.length })
    const bots = [createBot(0, { seed: g + 3 }), createBot(1, { seed: g * 3 + 5 })]
    let n = 0
    for (; sim.phase !== 'over' && n < 200 / DT; n += 1) {
      sim.step(bots.map((b) => b(sim)))
      sim.events = []
      for (const t of sim.tanks) {
        if (!t.alive) continue
        assert.ok(Number.isFinite(t.x + t.y) && t.x > 0 && t.y > 0 && t.x < COLS * TILE && t.y < ROWS * TILE)
        assert.ok(!'#S~'.includes(sim.grid[Math.floor(t.y / TILE) * COLS + Math.floor(t.x / TILE)]), `卡牆 map ${g % 4}`)
      }
    }
    assert.equal(sim.phase, 'over', `第 ${g} 場沒有結束`)
    if (sim.winner >= 0) wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) > 4, `勝場 ${wins}`)
})

test('必殺技：先後按開火與衝刺，差 0.1 秒以內、順序不拘都能施放', () => {
  for (const [first, second] of [['attackPress', 'powerPress'], ['powerPress', 'attackPress']]) {
    const sim = arena()
    sim.tanks[0].gauge = 100
    run(sim, 0.08, input({ [first]: true }))
    const ev = run(sim, 0.1, input({ [second]: true }))
    assert.ok(has(ev, 'super'), first)
    assert.equal(sim.tanks[0].dash, 0)
  }
  const late = arena()
  late.tanks[0].gauge = 100
  run(late, 0.4, input({ attackPress: true }))
  assert.ok(!has(run(late, 0.2, input({ powerPress: true })), 'super'))
})

test('斜向瞄準：兩個鍵先後放開仍維持斜向，持續按單一方向才轉向', () => {
  const sim = arena()
  run(sim, 0.3, input({ x: 1, y: 1 }))
  assert.equal(sim.tanks[0].dir, -Math.PI / 4)
  run(sim, 0.05, input({ x: 1 }))
  run(sim, 0.1)
  assert.equal(sim.tanks[0].dir, -Math.PI / 4)
  run(sim, 0.12, input({ x: 1 }))
  assert.ok(Math.abs(sim.tanks[0].dir) < 1e-9)
})

test('蓄滿的瞬間放開是完美重砲，多一格傷害；放太久就是一般重砲', () => {
  for (const [hold, hp] of [[0.78, 3], [1.2, 2]]) {
    const sim = arena()
    run(sim, hold, input({ attack: true }))
    run(sim, 1)
    assert.equal(sim.tanks[1].hearts, RULES.hearts - hp)
  }
})

test('基地第一次掉到 30 以下會反擊一次：震退敵人、集滿能量、短暫無敵', () => {
  const sim = arena()
  const base = sim.bases[1]
  base.hp = 32
  Object.assign(sim.tanks[0], { x: base.x - 120, y: base.y, dir: 0 })
  Object.assign(sim.tanks[1], { x: 200, y: 60 })
  const ev = run(sim, 0.6, input({ attackPress: true }))
  assert.ok(has(ev, 'lastStand'))
  assert.equal(sim.tanks[1].gauge, 100)
  assert.ok(sim.tanks[0].x < base.x - 180)
  const hp = base.hp
  Object.assign(sim.tanks[0], { x: base.x - 120, stun: 0, vx: 0, cd: 0 })
  run(sim, 0.4, input({ attackPress: true }))
  assert.equal(base.hp, hp)
  run(sim, 1.5)
  Object.assign(sim.tanks[0], { x: base.x - 120, y: base.y, dir: 0, vx: 0, vy: 0 })
  const again = run(sim, 0.5, input({ attackPress: true }))
  assert.ok(base.hp < hp)
  assert.ok(!has(again, 'lastStand'))
})

test('陣亡時按上下選擇重生點', () => {
  for (const y of [1, -1]) {
    const sim = arena()
    const t = sim.tanks[1]
    t.hearts = 1
    run(sim, 0.8, input({ attackPress: true }))
    assert.ok(!t.alive)
    const ev = run(sim, RULES.respawn, noInput(), input({ y }))
    const at = ev.find((e) => e.type === 'respawn')
    const ys = sim.level.spawns[1].map((s) => s.y)
    assert.equal(at.y, y > 0 ? Math.min(...ys) : Math.max(...ys))
  }
})
