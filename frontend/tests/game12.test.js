import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES, STEP, IDLE, W, CENTER, AMMO } from '../src/games/game12/sim.js'
import { createBot } from '../src/games/game12/bot.js'

const press = (o) => ({ ...IDLE, ...o })
function ready(opts) {
  const sim = createSim({ stage: 0, ...opts })
  while (sim.phase === 'ready') sim.step([IDLE, IDLE])
  sim.events = []
  return sim
}
function run(sim, n, a = IDLE, b = IDLE) {
  const seen = []
  for (let i = 0; i < n; i += 1) {
    sim.step([typeof a === 'function' ? a(sim, i) : a, typeof b === 'function' ? b(sim, i) : b])
    seen.push(...sim.events)
    sim.events = []
  }
  return seen
}
// 在玩家 2 頭上放一顆玩家 1 的砲彈
function dropOn(sim, kind = 'normal', h = 160) {
  const t = sim.tanks[1]
  sim.shells.push({ id: 999, owner: 0, kind, x: t.x, y: t.y - h, vx: 0, vy: 300, r: AMMO[kind].r, scale: 1, rally: 0, age: 1, pierce: 0, land: null })
}

test('長按蓄力放開才發射，蓄越久飛越遠', () => {
  const land = (hold) => {
    const sim = ready()
    sim.tanks[0].angle = 60
    run(sim, hold, press({ fire: true }))
    assert.equal(sim.shells.length, 0)
    run(sim, 1)
    assert.equal(sim.shells.length, 1)
    return sim.shells[0].land.x
  }
  assert.ok(land(70) > land(30) + 150)
})

test('蓄力會在 0 與 100 之間來回', () => {
  const sim = ready()
  let max = 0
  run(sim, 200, (s) => { max = Math.max(max, s.tanks[0].power); return press({ fire: true }) })
  assert.equal(max, 100)
  assert.ok(sim.tanks[0].power < 100)
})

test('雙方不能越過中線禁區', () => {
  const sim = ready()
  run(sim, 900, press({ x: 1 }), press({ x: -1 }))
  assert.ok(sim.tanks[0].x <= CENTER - RULES.gap && sim.tanks[1].x >= CENTER + RULES.gap)
})

test('直接命中扣血、擊退並挖出彈坑', () => {
  const sim = ready()
  const t = sim.tanks[1]
  const before = sim.topAt(t.x)
  dropOn(sim)
  const ev = run(sim, 60)
  assert.equal(t.hp, RULES.hp - AMMO.normal.direct)
  assert.ok(ev.some((e) => e.type === 'hurt' && e.direct))
  assert.ok(sim.topAt(t.x) > before)
})

test('護盾把砲彈彈回對手，來回越多次越痛', () => {
  const sim = ready()
  dropOn(sim)
  const ev = run(sim, 60, IDLE, (s, i) => press({ shieldPress: i === 14 }))
  assert.ok(ev.some((e) => e.type === 'parry' && e.id === 1))
  assert.equal(sim.tanks[1].hp, RULES.hp)
  assert.equal(sim.shells[0].owner, 1)
  assert.ok(sim.shells[0].scale > 1)
  run(sim, 400)
  assert.ok(sim.tanks[0].hp < RULES.hp, '反彈的砲彈會打到原本的發射者')
})

test('護盾按太早會落空', () => {
  const sim = ready()
  dropOn(sim, 'normal', 400)
  run(sim, 140, IDLE, (s, i) => press({ shieldPress: i === 0 }))
  assert.ok(sim.tanks[1].hp < RULES.hp)
})

test('砲彈空中相撞會對消，巨無霸則會輾過去', () => {
  for (const [kind, left] of [['normal', 0], ['mega', 1]]) {
    const sim = ready()
    const mk = (owner, k, x, vx) => ({ id: owner + 50, owner, kind: k, x, y: 200, vx, vy: 0, r: AMMO[k].r, scale: 1, rally: 0, age: 1, pierce: 0, land: null })
    sim.shells.push(mk(0, kind, 700, 500), mk(1, 'normal', 900, -500))
    const ev = run(sim, 30)
    assert.ok(ev.some((e) => e.type === 'clash'))
    assert.equal(sim.shells.length, left)
  }
})

test('打中空投的人拿到特殊彈藥', () => {
  const sim = ready()
  sim.crate = { kind: 'triple', x: 800, y: 250, to: 250, t: 1 }
  sim.shells.push({ id: 5, owner: 1, kind: 'normal', x: 800, y: 330, vx: 0, vy: -400, r: 14, scale: 1, rally: 0, age: 1, pierce: 0, land: null })
  run(sim, 20)
  assert.deepEqual(sim.tanks[1].ammo, { kind: 'triple', n: 2 })
  run(sim, 30, IDLE, press({ fire: true }))
  sim.shells = []
  run(sim, 1)
  assert.equal(sim.shells.length, 3)
})

test('能量集滿同時按兩鍵放必殺，沒滿不會放', () => {
  const both = press({ fire: true, firePress: true, shield: true, shieldPress: true })
  const sim = ready()
  assert.ok(!run(sim, 3, both).some((e) => e.type === 'super'))
  sim.tanks[0].gauge = 100
  assert.ok(run(sim, 2, both).some((e) => e.type === 'super'))
  assert.equal(sim.tanks[0].gauge, 0)
  run(sim, 600)
  const lost = RULES.hp - sim.tanks[1].hp
  assert.ok(lost >= 20 && lost < 90, `站著不動扣 ${lost}`)
})

test('冰凍期間不能移動', () => {
  const sim = ready()
  dropOn(sim, 'ice')
  run(sim, 110)
  const t = sim.tanks[1]
  assert.ok(t.frozen > 0 && t.ground)
  const x = t.x
  run(sim, 20, IDLE, press({ x: 1 }))
  assert.ok(Math.abs(t.x - x) < 8)
})

test('落水會扣血並彈回陸地', () => {
  const sim = ready()
  const t = sim.tanks[0]
  for (let i = 0; i < sim.top.length; i += 1) if (Math.abs(i * 4 - t.x) < 60) sim.top[i] = 940
  run(sim, 260)
  assert.ok(t.hp < RULES.hp)
  assert.ok(t.ground && t.y < sim.water)
})

test('兩人都不動時，漲潮保證每回合會結束', () => {
  const sim = createSim({ seed: 3 })
  let n = 0
  while (sim.phase !== 'over' && n < 120 * 700) { sim.step([IDLE, IDLE]); sim.events = []; n += 1 }
  assert.equal(sim.phase, 'over')
  assert.ok(sim.round <= RULES.maxRounds)
})

test('蓄滿放開是會心砲，威力更高並撞碎普通砲彈', () => {
  const sim = ready()
  let hold = true
  const ev = run(sim, 160, (s) => { if (s.tanks[0].power >= RULES.crit) hold = false; return press({ fire: hold }) })
  assert.ok(ev.find((e) => e.type === 'fire').crit)
  assert.equal(sim.tanks[0].stats.crits, 1)
  const two = ready()
  const mk = (owner, x, vx, crit) => ({ id: owner + 50, owner, kind: 'normal', x, y: 200, vx, vy: 0, r: 14, scale: 1, rally: 0, age: 1, pierce: 0, land: null, crit })
  two.shells.push(mk(0, 700, 500, true), mk(1, 900, -500, false))
  assert.ok(run(two, 30).find((e) => e.type === 'clash').crush)
  assert.equal(two.shells.length, 1)
})

test('連點兩下衝刺，按住不放或冷卻中不會', () => {
  const tap = (s, i) => press({ x: i < 6 || (i >= 12 && i < 40) ? 1 : 0 })
  const sim = ready()
  const x = sim.tanks[0].x
  assert.equal(run(sim, 40, tap).filter((e) => e.type === 'dash').length, 1)
  assert.ok(sim.tanks[0].x - x > 130)
  assert.equal(run(sim, 40, tap).filter((e) => e.type === 'dash').length, 0)
  assert.equal(run(ready(), 200, press({ x: 1 })).filter((e) => e.type === 'dash').length, 0)
})

test('衝刺離開爆炸範圍算閃過，並補能量', () => {
  const sim = ready()
  dropOn(sim, 'normal', 150)
  const ev = run(sim, 70, IDLE, (s, i) => press({ x: i < 4 || (i >= 8 && i < 40) ? 1 : 0 }))
  assert.ok(ev.some((e) => e.type === 'evade' && e.id === 1))
  assert.equal(sim.tanks[1].hp, RULES.hp)
  assert.ok(sim.tanks[1].gauge > 0)
})

test('越晚開盾越好：貼身開盾是完美反彈', () => {
  const at = (n) => {
    const sim = ready()
    dropOn(sim)
    return run(sim, 60, IDLE, (s, i) => press({ shieldPress: i === n })).find((e) => e.type === 'parry')
  }
  assert.equal(at(1)?.perfect, false)
  assert.equal(at(14)?.perfect, true)
})

test('場地機關兩邊對稱：加速環、落雪、岩漿', () => {
  for (const [stage, kind] of [[0, 'ring'], [1, 'snow'], [2, 'geyser']]) {
    const sim = ready({ stage })
    sim.fightT = 11
    run(sim, 3)
    const list = stage ? sim.hazards : sim.rings
    assert.ok(list.length >= 2 && list.reduce((n, h) => n + h.x - CENTER, 0) === 0)
    if (stage) {
      const x = list[0].x
      const top = sim.topAt(x)
      assert.ok(run(sim, 300).some((e) => e.type === kind))
      if (kind === 'snow') assert.ok(sim.topAt(x) < top, '落雪會把地堆高')
    } else {
      const g = sim.rings[0]
      sim.shells.push({ id: 5, owner: 0, kind: 'normal', x: g.x - 60, y: g.y, vx: 700, vy: 0, r: 14, scale: 1, rally: 0, age: 1, pierce: 0, land: null })
      assert.ok(run(sim, 20).some((e) => e.type === 'ring'))
      assert.ok(sim.shells[0].crit)
    }
  }
})

test('同樣的操作在 60、120、144Hz 下結果一致', () => {
  const play = (hz) => {
    const sim = ready()
    let acc = 0
    let steps = 0
    for (let f = 0; f < hz * 4; f += 1) {
      acc += 1 / hz
      while (acc >= STEP - 1e-9 && steps < 460) { acc -= STEP; run(sim, 1, press({ fire: steps % 90 < 60, x: 0.5 }), press({ up: true })); steps += 1 }
    }
    return [steps, sim.tanks[0].x, sim.tanks[1].hp, sim.tanks[1].angle]
  }
  assert.deepEqual(play(60), play(120))
  assert.deepEqual(play(144), play(120))
})

test('電腦互打：左右公平、互動機制都會出現', () => {
  let seed = 7
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const wins = [0, 0, 0]
  const count = {}
  const secs = []
  for (let g = 0; g < 24; g += 1) {
    const sim = createSim({ seed: g + 1 })
    const bots = [createBot(0, { rng }), createBot(1, { rng })]
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 600) {
      const fightT = sim.fightT
      sim.step(bots.map((b) => b(sim)))
      for (const e of sim.events) { count[e.type] = (count[e.type] ?? 0) + 1; if (e.type === 'fire' && e.crit) count.crit = (count.crit ?? 0) + 1; if (e.type === 'roundEnd') secs.push(fightT) }
      sim.events = []
      for (const t of sim.tanks) assert.ok(Number.isFinite(t.x + t.y) && t.x > 0 && t.x < W)
      n += 1
    }
    assert.equal(sim.phase, 'over')
    wins[sim.winner < 0 ? 2 : sim.winner] += 1
  }
  const avg = secs.reduce((a, b) => a + b, 0) / secs.length
  console.log({ wins, avg: avg.toFixed(1), count })
  assert.ok(Math.min(wins[0], wins[1]) >= 5, `勝場 ${wins}`)
  for (const k of ['crit', 'dash', 'evade', 'hazard', 'parry', 'clash', 'crate', 'super', 'splash']) assert.ok(count[k] > 0, k)
})
