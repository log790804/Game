import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, attackOf, fits, heightOf, landing, pendingOf, COLS, ROWS, RULES, SKILLS, TYPES } from '../src/games/game10/sim.js'
import { createBot } from '../src/games/game10/bot.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'
import { DT } from '../src/shared/arcade/core.js'

function ready(opts) {
  const sim = createSim(opts)
  sim.ready = 0
  sim.step([{}, {}])
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = {}, b = {}) {
  const events = []
  const once = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.endsWith('Press')))
  for (let i = 0; i < Math.max(1, Math.round(seconds / DT)); i += 1) {
    sim.step([a, b])
    a = once(a)
    b = once(b)
    events.push(...sim.events.splice(0))
  }
  return events
}
const give = (s, type, x = 3, rot = 0, y = 2) => { s.piece = { type, rot, x, y }; s.sinceLock = 9; s.held = false; s.spun = false }
// 底部 n 列填滿，只留 gap 欄
const fill = (s, n, gap) => { for (let r = ROWS - n; r < ROWS; r += 1) s.board[r] = Array.from({ length: COLS }, (_, c) => (c === gap ? null : 'J')) }
// 直立 I 放進最右欄
const tetris = (sim, id) => { const s = sim.sides[id]; fill(s, 4, 9); s.board[ROWS - 5][0] = 'J'; give(s, 'I', 7, 1); return run(sim, 0, ...(id ? [{}, { dropPress: true }] : [{ dropPress: true }])) }

test('60、120、144、240Hz 螢幕的落下與平移速度相同', () => {
  const travel = (hz) => {
    const sim = ready()
    const s = sim.sides[0]
    give(s, 'T', 0)
    const st = createStepper(STEP, () => sim.step([{ right: true }, {}]))
    for (let i = 0; i < hz * 1; i += 1) st.advance(1 / hz)
    return [s.piece.x, s.piece.y]
  }
  const base = travel(60)
  for (const hz of [120, 144, 240]) assert.deepEqual(travel(hz), base)
})

test('雙方拿到相同的方塊順序，每七個一輪都不重複', () => {
  const sim = ready({ seed: 5 })
  const [a, b] = sim.sides
  assert.deepEqual([a.piece.type, ...a.queue], [b.piece.type, ...b.queue])
  assert.equal(new Set([a.piece.type, ...a.queue]).size, 7)
})

test('點一下移動一格，按住 0.15 秒後連續移動到牆邊', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'O', 4)
  run(sim, 0.12, { left: true, leftPress: true })
  assert.equal(s.piece.x, 3)
  run(sim, 0.3, { left: true })
  assert.equal(s.piece.x, 0)
})

test('兩邊方向都按時以後按的為準，放開後回到先按的', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'O', 4)
  run(sim, 0.01, { left: true, leftPress: true })
  run(sim, 0.3, { left: true, right: true, rightPress: true })
  assert.ok(s.piece.x > 4)
  run(sim, 0.4, { left: true })
  assert.equal(s.piece.x, 0)
})

test('低幀率時快點左右各一下，兩下都不會讓方塊卡住', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'O', 4)
  run(sim, 0, { leftPress: true })
  run(sim, 0.2)
  assert.equal(s.piece.x, 3)
})

test('靠牆旋轉會自動踢開', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'I', -2, 1, 6)
  run(sim, 0, { cwPress: true })
  assert.equal(s.piece.rot, 2)
  assert.ok(fits(s.board, 'I', 2, s.piece.x, s.piece.y))
})

test('著地後 0.5 秒才固定，移動可延長但有上限', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'O', 4)
  s.piece.y = landing(s)
  const p = s.piece
  run(sim, 0.4)
  run(sim, 0.4, { leftPress: true })
  assert.equal(s.piece, p)
  for (let i = 0; i < 40; i += 1) run(sim, 0.2, i % 2 ? { leftPress: true } : { rightPress: true })
  assert.notEqual(s.piece, p)
})

test('方塊剛自行落定時誤按瞬降，不會把下一塊丟下去', () => {
  const sim = ready()
  const s = sim.sides[0]
  s.sinceLock = 0
  const p = s.piece
  run(sim, 0, { dropPress: true })
  assert.equal(s.piece, p)
  run(sim, 0.2)
  run(sim, 0, { dropPress: true })
  assert.notEqual(s.piece, p)
})

test('保留方塊每塊只能換一次', () => {
  const sim = ready()
  const s = sim.sides[0]
  const [first, second] = [s.piece.type, s.queue[0]]
  run(sim, 0, { holdPress: true })
  assert.deepEqual([s.hold, s.piece.type], [first, second])
  run(sim, 0, { holdPress: true })
  assert.deepEqual([s.hold, s.piece.type], [first, second])
})

test('消行時先按旋轉和保留，下一塊出生就生效', () => {
  const sim = ready()
  const s = sim.sides[0]
  tetris(sim, 0)
  s.queue[0] = 'T'
  run(sim, 0.05, { cwPress: true })
  run(sim, 0.4)
  assert.equal(s.piece.type, 'T')
  assert.equal(s.piece.rot, 1)
})

test('四行送 4，連續大招再加 1，T 旋轉雙行送 4', () => {
  assert.equal(attackOf({ rows: 1, combo: 1 }), 0)
  assert.equal(attackOf({ rows: 4, combo: 1 }), 4)
  assert.equal(attackOf({ rows: 4, combo: 1, b2b: true }), 5)
  assert.equal(attackOf({ rows: 2, combo: 1, spin: true }), 4)
  assert.equal(attackOf({ rows: 1, combo: 1, frenzy: true }), 1)
})

test('T 旋轉要最後一步是旋轉才算', () => {
  const setup = () => {
    const sim = ready()
    const s = sim.sides[0]
    // 左上有屋簷的 T 形洞
    s.board[ROWS - 1] = Array.from({ length: COLS }, (_, c) => (c === 4 ? null : 'J'))
    s.board[ROWS - 2] = Array.from({ length: COLS }, (_, c) => (c >= 3 && c <= 5 ? null : 'J'))
    s.board[ROWS - 3][3] = 'J'
    return [sim, s]
  }
  const [sim, s] = setup()
  give(s, 'T', 3, 1, ROWS - 3)
  const ev = [...run(sim, 0, { cwPress: true }), ...run(sim, 0, { dropPress: true })]
  const e = ev.find((o) => o.type === 'clear')
  assert.equal(e.rows.length, 2)
  assert.equal(e.spin, true)
  const [sim2, s2] = setup()
  give(s2, 'T', 3, 2, ROWS - 3)
  assert.equal(run(sim2, 0, { dropPress: true }).find((o) => o.type === 'clear').spin, false)
})

test('垃圾行有預告時間，之後沒消行的落子才會頂上來', () => {
  const sim = ready()
  const b = sim.sides[1]
  assert.equal(tetris(sim, 0).find((e) => e.type === 'send').n, 4)
  assert.equal(pendingOf(b), 4)
  give(b, 'O', 0)
  run(sim, 0, {}, { dropPress: true })
  assert.equal(heightOf(b), 2)
  run(sim, RULES.warn)
  give(b, 'O', 4)
  const ev = run(sim, 0, {}, { dropPress: true })
  assert.equal(ev.find((e) => e.type === 'rise').n, 4)
  assert.equal(pendingOf(b), 0)
  assert.equal(b.board[ROWS - 1].filter(Boolean).length, COLS - 1)
})

test('消行先抵銷垃圾，全部擋下還有剩就加成反擊', () => {
  const sim = ready()
  const [a, b] = sim.sides
  a.incoming.push({ n: 6, t: 1, hole: 0 })
  tetris(sim, 0)
  assert.equal(pendingOf(a), 2)
  assert.equal(pendingOf(b), 0)
  const sim2 = ready()
  sim2.sides[0].incoming.push({ n: 1, t: 1, hole: 0 })
  const e = tetris(sim2, 0).find((o) => o.type === 'send')
  assert.equal(e.n, 4)
  assert.equal(e.counter, true)
})

test('絕招飛行中消行會打回去，用自己的絕招可抵銷', () => {
  const cast = () => {
    const sim = ready()
    Object.assign(sim.sides[0], { gauge: 100, skill: 'fog' })
    run(sim, 0, { skillPress: true })
    assert.equal(sim.shots.length, 1)
    return sim
  }
  let sim = cast()
  run(sim, 1.3)
  assert.ok(sim.sides[1].fog > 0)
  sim = cast()
  tetris(sim, 1)
  assert.equal(sim.shots[0].to, 0)
  run(sim, 1.3)
  assert.ok(sim.sides[0].fog > 0)
  assert.equal(sim.sides[1].fog, 0)
  sim = cast()
  sim.sides[1].gauge = 100
  const ev = run(sim, 0, {}, { skillPress: true })
  assert.ok(ev.some((e) => e.type === 'clash'))
  assert.equal(sim.shots.length, 0)
})

test('每種絕招都有效果', () => {
  for (const skill of Object.keys(SKILLS)) {
    const sim = ready()
    const [a, b] = sim.sides
    fill(a, 6, 0)
    Object.assign(a, { gauge: 100, skill })
    run(sim, 1.3, { skillPress: true })
    assert.equal(a.gauge, 0)
    if (skill === 'quake') assert.equal(heightOf(a), 2)
    else if (skill === 'junk') assert.ok(b.queue.slice(0, 4).every((t) => 'SZ'.includes(t)))
    else assert.ok(b[skill] > 0, skill)
  }
})

test('顛倒時左右互換', () => {
  const sim = ready()
  const s = sim.sides[0]
  give(s, 'O', 4)
  s.mirror = 1
  run(sim, 0, { left: true, leftPress: true })
  assert.equal(s.piece.x, 5)
})

test('堆爆輸一局，先贏兩局獲勝；同時堆爆不計分', () => {
  const sim = ready()
  const [a, b] = sim.sides
  a.dead = b.dead = true
  run(sim, 0)
  assert.deepEqual([a.wins, b.wins, sim.round], [0, 0, 1])
  run(sim, RULES.rest + 0.1)
  b.dead = true
  run(sim, 0)
  assert.equal(a.wins, 1)
  assert.equal(sim.phase, 'fight')
  run(sim, RULES.rest + 0.1)
  assert.equal(heightOf(b), 0)
  b.dead = true
  run(sim, 0)
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)
})

test('電腦對戰一定會分出勝負，過程中方塊不重疊', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = ready({ seed })
    const bots = [createBot(0, { level: 0.9 }), createBot(1, { level: 0.55 })]
    let t = 0
    while (sim.phase !== 'over' && t < 900) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      t += DT
      for (const s of sim.sides) {
        assert.equal(s.board.length, ROWS)
        assert.ok(s.gauge >= 0 && s.gauge <= 100 && s.queue.every((q) => TYPES.includes(q)))
        if (s.piece && !s.dead && sim.rest <= 0) assert.ok(fits(s.board, s.piece.type, s.piece.rot, s.piece.x, s.piece.y))
      }
    }
    assert.equal(sim.phase, 'over', `seed ${seed} 沒有結束`)
  }
})
