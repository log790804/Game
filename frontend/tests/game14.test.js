import test from 'node:test'
import assert from 'node:assert/strict'
import { at, bounceInside, cellX, centerOf, createSim, D, depth, eachCell, floating, MODES, neighbors, preview, RAINBOW, RULES, settle, STONE, trace } from '../src/games/game14/sim.js'
import { createBot } from '../src/games/game14/bot.js'
import { DT, noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
const FIRE = { attack: true, attackPress: true }
const BREATH = { power: true, powerPress: true }

function ready(seed = 1) {
  const sim = createSim({ seed })
  sim.ready = 0
  sim.step([noInput(), noInput()])
  sim.orbIn = 1e9
  sim.boards.forEach((b) => { b.rowIn = 1e9 })
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = noInput(), b = noInput()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    for (const k of ['attackPress', 'powerPress', 'downPress']) { a = { ...a, [k]: false }; b = { ...b, [k]: false } }
    events.push(...sim.events.splice(0))
  }
  return events
}
// 用字串擺出場地：數字為顏色、s 為石頭、. 為空
function layout(sim, id, lines, parity = 0) {
  const b = sim.boards[id]
  b.parity = parity
  b.slide = 0
  b.rows = lines.map((l) => [...l].map((ch) => (ch === '.' ? null : { color: ch === 's' ? STONE : Number(ch), item: '', id: sim.nextId++ })))
  return b
}
const count = (b) => { let n = 0; eachCell(b, () => { n += 1 }); return n }

test('兩人每回合拿到相同的泡泡排列', () => {
  const [a, b] = createSim({ seed: 9 }).boards
  const strip = (x) => x.rows.map((r) => r.map((c) => c.color + c.item))
  assert.deepEqual(strip(a), strip(b))
  assert.equal(depth(a), RULES.startRows)
})

test('30 到 240Hz 螢幕的瞄準與發射結果一致', () => {
  const play = (hz) => {
    const sim = ready()
    let n = 0
    const stepper = createStepper(STEP, () => {
      sim.step([press({ x: n < 40 ? 1 : 0, ...(n === 60 ? FIRE : {}) }), noInput()])
      n += 1
    })
    // 多跑一點再停在同一步，避免浮點餘數
    while (n < 240) stepper.advance(1 / hz)
    const b = sim.boards[0]
    return [b.angle, count(b), b.stats.popped]
  }
  const base = play(120)
  for (const hz of [30, 60, 144, 240]) assert.deepEqual(play(hz), base)
})

test('三顆同色才破裂，兩顆不會', () => {
  for (const [line, want] of [['1.00.1.1', true], ['1..0.1.1', false]]) {
    const sim = ready()
    const b = layout(sim, 0, [line])
    b.current = 0
    const events = run(sim, 0.8, press(FIRE))
    assert.equal(events.some((e) => e.type === 'pop'), want)
    assert.equal(b.stats.popped, want ? 3 : 0)
  }
})

test('懸空的泡泡全部掉落，而且掉越多送出越多石頭', () => {
  const sim = ready()
  sim.elapsed = 60
  sim.hurry = true
  const b = layout(sim, 0, ['1..00..1', '..222..', '..2222..', '..333..'], 0)
  b.gauge = 100
  const events = run(sim, 1.2, press(BREATH))
  const attack = events.find((e) => e.type === 'attack')
  assert.ok(events.some((e) => e.type === 'drop'))
  assert.ok(attack.n >= 4, `送出 ${attack.n}`)
  assert.equal(b.gauge < 100, true)
  assert.equal(floating(b).length, 0)
})

test('消泡泡會先抵銷來襲的石頭，剩下的才送給對手', () => {
  const sim = ready()
  const [a, b] = sim.boards
  a.pending.push({ n: 3, t: 3 })
  sim.attack(a, 5, 0, 5)
  assert.equal(a.pending.length, 0)
  assert.equal(b.pending[0].n, 2)
  assert.equal(a.stats.cancelled, 3)
})

test('沒抵銷的石頭會落下，旁邊破裂時石頭一起碎', () => {
  const sim = ready()
  const b = layout(sim, 1, ['00000000'])
  sim.attack(sim.boards[0], 4, 0, 5)
  run(sim, RULES.warn + 0.2)
  let stones = 0
  eachCell(b, (c) => { if (c.color === STONE) stones += 1 })
  assert.equal(stones, 4)
  b.rows[0] = b.rows[0].map((c, i) => (i > 5 ? { ...c, color: 1 } : c))
  b.current = 0
  run(sim, 0.1)
  // 找一個能碰到 0 的角度
  for (let a = -1.2; a < 1.2; a += 0.02) {
    const t = trace(b, a)
    if (t.cell && neighbors(b, ...t.cell).some(([r, c]) => at(b, r, c)?.color === 0)) { b.angle = a; break }
  }
  run(sim, 3, noInput(), press(FIRE))
  let left = 0
  eachCell(b, (c) => { if (c.color === STONE) left += 1 })
  assert.ok(left < stones, `剩 ${left}`)
})

test('輔助線的落點就是實際落點', () => {
  for (let k = 0; k < 24; k += 1) {
    const sim = ready(k + 1)
    const b = sim.boards[k % 2]
    b.angle = -1.15 + k * 0.1
    const { cell } = trace(b, b.angle)
    const want = [cellX(b, ...cell), cell[0]]
    const events = run(sim, 1.5, press(k % 2 ? {} : FIRE), press(k % 2 ? FIRE : {}))
    const e = events.find((x) => x.type === 'stick')
    assert.ok(Math.abs(e.x - want[0]) < D * 0.01, `角度 ${b.angle}`)
  }
})

test('新的一排加入後，原有泡泡不會左右跳動', () => {
  const sim = ready()
  const b = sim.boards[0]
  const before = new Map()
  eachCell(b, (c, r, i) => before.set(c.id, cellX(b, r, i)))
  b.rowIn = 0
  run(sim, 0.05)
  let same = 0
  eachCell(b, (c, r, i) => { if (before.has(c.id)) { assert.ok(Math.abs(before.get(c.id) - cellX(b, r, i)) < 1e-9); same += 1 } })
  assert.equal(same, before.size)
})

test('搗蛋球撞滿三次會在對手那邊爆開', () => {
  const sim = ready()
  sim.orb = { x: 0, y: 5, px: 0, py: 5, vy: 0, lane: 0, t: 99 }
  layout(sim, 0, ['1.......'])
  const events = []
  for (let i = 0; i < 3; i += 1) {
    sim.orb.y = 5
    const b = sim.boards[0]
    b.angle = Math.atan2(RULES.cols * D / 2 - D / 2, 5 - RULES.muzzleY)
    events.push(...run(sim, 0.7, press(FIRE)))
  }
  assert.equal(events.filter((e) => e.type === 'orbHit').length, 3)
  assert.equal(events.find((e) => e.type === 'orbBurst').side, 1)
  assert.equal(events.find((e) => e.type === 'attack').id, 0)
})

test('冰凍期間不能發射，解凍後恢復', () => {
  const sim = ready()
  sim.boards[0].ice = 0.5
  assert.ok(!run(sim, 0.4, press(FIRE)).some((e) => e.type === 'shoot'))
  assert.ok(run(sim, 0.3).some((e) => e.type === 'thaw'))
  assert.ok(run(sim, 0.1, press(FIRE)).some((e) => e.type === 'shoot'))
})

test('越過紅線有搶救時間，逾時才輸掉回合；先贏兩回合結束', () => {
  const sim = ready()
  const tall = Array.from({ length: RULES.danger + 1 }, (_, i) => (i % 2 ? '1212121' : '01010101'))
  layout(sim, 0, tall)
  let events = run(sim, RULES.grace - 0.3)
  assert.ok(events.some((e) => e.type === 'danger') && !events.some((e) => e.type === 'roundEnd'))
  sim.boards[0].rows.length = 5
  run(sim, 0.1)
  assert.equal(sim.boards[0].over, 0)
  for (let i = 0; i < 2; i += 1) {
    sim.boards.forEach((b) => { b.rowIn = 1e9 })
    layout(sim, 0, tall)
    events = run(sim, RULES.grace + 0.4)
    assert.equal(events.find((e) => e.type === 'roundEnd').winner, 1)
    if (i === 0) { run(sim, 3); assert.equal(sim.round, 2) }
  }
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 1)
})

test('電腦對戰都能分出勝負，場地不留懸空泡泡，且結果可重現', () => {
  const match = (seed) => {
    const sim = createSim({ seed })
    const bots = [createBot(0, { level: 0.55 }), createBot(1, { level: 0.55 })]
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 900) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      if (n % 600 === 0) for (const b of sim.boards) { assert.equal(floating(b).length, 0); assert.ok(Number.isFinite(b.angle)) }
      n += 1
    }
    assert.equal(sim.phase, 'over', `第 ${seed} 場沒有結束`)
    return [sim.winner, n]
  }
  for (let s = 1; s <= 6; s += 1) match(s)
  assert.deepEqual(match(3), match(3))
})

test('彩虹泡泡會變成能湊出最多顆的顏色', () => {
  const sim = ready()
  const b = layout(sim, 0, ['00011...'])
  assert.equal(settle(b, 1, 2, RAINBOW), 0)
  b.current = RAINBOW
  b.angle = 0
  const { cell } = trace(b, 0)
  const want = preview(b, cell, RAINBOW)
  const pop = run(sim, 1.5, press(FIRE)).find((e) => e.type === 'pop')
  assert.ok(want.size >= 2)
  assert.ok([...want].every((id) => pop.cells.some((c) => c.id === id)))
})

test('連續消除三次得到一顆彩虹泡泡', () => {
  const sim = ready()
  const b = layout(sim, 0, ['11100111'])
  b.combo = 2
  b.current = 0
  b.next = 1
  b.angle = 0
  const events = run(sim, 1.5, press(FIRE))
  assert.ok(events.some((e) => e.type === 'rainbow'))
  assert.ok([b.current, b.next].includes(RAINBOW))
})

test('能量過半時震地：碎掉自己的石頭、擋下來襲，不動用龍息', () => {
  const sim = ready()
  const b = layout(sim, 0, ['01234012', 'sssss..'])
  b.gauge = 60
  sim.attack(sim.boards[1], 6, 0, 5)
  const events = run(sim, 0.1, press(BREATH))
  assert.ok(events.some((e) => e.type === 'quake'))
  assert.equal(count(b), 8)
  assert.equal(b.pending.reduce((n, p) => n + p.n, 0), 6 - RULES.quakeBlock)
  assert.equal(b.gauge, 60 - RULES.quakeCost)
})

test('沒有石頭可震時不浪費能量', () => {
  const sim = ready()
  const b = layout(sim, 0, ['01234012'])
  b.gauge = 60
  const events = run(sim, 0.1, press(BREATH))
  assert.ok(events.some((e) => e.type === 'dud'))
  assert.equal(b.gauge, 60)
})

test('反彈消除多送一顆石頭', () => {
  const power = (angle) => {
    const sim = ready()
    const b = layout(sim, 0, ['00000000', '0000000'])
    b.current = 0
    b.angle = angle
    const events = run(sim, 3, press(FIRE))
    return [events.some((e) => e.type === 'bank'), b.stats.sent + b.stats.cancelled]
  }
  const [flat, a] = power(0)
  const [banked, c] = power(1.1)
  assert.equal(flat, false)
  assert.equal(banked, true)
  assert.ok(c > a, `${c} > ${a}`)
})

test('第一回合是經典，之後的場地規則不重複', () => {
  const sim = createSim({ seed: 5 })
  sim.ready = 0
  const names = [sim.mode.name]
  for (let i = 0; i < 40000 && sim.phase !== 'over'; i += 1) {
    if (sim.between <= 0 && sim.boards[sim.round % 2].rows.length < 12) sim.attack(sim.boards[1 - (sim.round % 2)], 10, 0, 5)
    sim.step([noInput(), noInput()])
    if (sim.events.splice(0).some((e) => e.type === 'roundStart' && e.n > 1)) names.push(sim.mode.name)
  }
  assert.equal(names[0], MODES.classic.name)
  assert.ok(names.length > 2, names.join())
  assert.equal(new Set(names).size, names.length)
})

test('掉落的泡泡碰到石框會彈回，不會跑到場外', () => {
  for (const id of [0, 1]) {
    const reach = (RULES.cols * D) / 2 - D / 2
    for (const dir of [-1, 1]) {
      const g = { x: centerOf(id) + dir * reach, vx: dir * 3 }
      for (let i = 0; i < 240; i += 1) {
        g.x += g.vx * DT
        bounceInside(id, g)
        assert.ok(Math.abs(g.x - centerOf(id)) <= reach + 1e-9)
      }
    }
  }
})

test('每一發都有下落：黏上、撞到搗蛋球或龍息結束，途中不出場', () => {
  const sim = createSim({ seed: 3 })
  const bots = [0, 1].map((id) => createBot(id, { level: 0.6 }))
  let live = new Map()
  let landed = 0
  for (let i = 0; i < 120 * 60 && sim.phase !== 'over'; i += 1) {
    sim.step(bots.map((bot) => bot(sim)))
    const events = sim.events.splice(0)
    const now = new Map()
    for (const b of sim.boards) {
      for (const s of b.shots) {
        now.set(s.id, b.id)
        assert.ok(Math.abs(s.x - b.cx) <= (RULES.cols * D) / 2 - D / 2 + 1e-9)
      }
    }
    for (const [k, id] of live) {
      if (now.has(k)) continue
      landed += 1
      assert.ok(events.some((e) => (e.id === id && ['stick', 'orbHit', 'fireEnd'].includes(e.type)) || e.type.startsWith('round')))
    }
    live = now
  }
  assert.ok(landed > 50)
})

test('飛行途中場地下移，落點仍和瞄準時相同', () => {
  for (const angle of [-1.1, -0.6, 0, 0.5, 1.15]) {
    const sim = ready()
    const b = layout(sim, 0, ['01234012'])
    b.angle = angle
    b.current = 3
    const { cell } = trace(b, angle)
    const x = cellX(b, ...cell)
    const fed = b.fed
    const early = run(sim, 0.1, press(FIRE))
    b.rowIn = 0
    const stick = [...early, ...run(sim, 1.5)].find((e) => e.type === 'stick')
    assert.equal(b.fed, fed + 1)
    assert.ok(Math.abs(stick.x - x) < 1e-6, `角度 ${angle}`)
  }
})

test('搗蛋球移動時，瞄準線仍能預測會不會撞到', () => {
  for (const vy of [1.5, -1.5]) {
    for (let angle = 0.3; angle < 1.2; angle += 0.05) {
      const sim = ready()
      layout(sim, 0, ['01234012'])
      const b = sim.boards[0]
      sim.orb = { x: 0, y: 5, px: 0, py: 5, vy, lane: 0, t: 99 }
      b.angle = angle
      sim.step([noInput(), noInput()])
      const guess = trace(b, angle, { ...sim.orb, y: sim.orb.y + vy * DT })
      const hit = run(sim, 2, press(FIRE)).some((e) => e.type === 'orbHit')
      assert.equal(hit, guess.orb, `角度 ${angle}`)
    }
  }
})

test('回合結束時，飛行中的泡泡當場破掉', () => {
  const sim = ready()
  run(sim, 0.05, press(FIRE))
  assert.equal(sim.boards[0].shots.length, 1)
  sim.boards[1].over = RULES.grace + 1
  layout(sim, 1, Array(12).fill('0123401').map((l, i) => (i % 2 ? l : `${l}2`)))
  const events = run(sim, 0.05)
  assert.ok(events.some((e) => e.type === 'fizzle'))
  assert.equal(sim.boards[0].shots.length, 0)
})

test('觸控瞄準：直接指定角度或加上滑動量，都不超過最大角度', () => {
  const sim = createSim({ seed: 3 })
  while (sim.phase !== 'fight') sim.step([noInput(), noInput()])
  sim.step([{ ...noInput(), aim: 0.5 }, noInput()])
  assert.equal(sim.boards[0].angle, 0.5)
  sim.step([{ ...noInput(), turn: 0.2 }, noInput()])
  assert.ok(Math.abs(sim.boards[0].angle - 0.7) < 1e-9)
  sim.step([{ ...noInput(), aim: 3 }, noInput()])
  assert.equal(sim.boards[0].angle, RULES.maxAngle)
  assert.equal(sim.boards[1].angle, 0)
})
