import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, FAR, NEAR, RULES, THREE } from '../src/games/game16/sim.js'
import { createBot } from '../src/games/game16/bot.js'
import { noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const key = (o) => ({ ...noInput(), ...o })

// 跳過倒數，讓兩人站在指定位置（離中線的距離）
function setup({ a = 5, b = 5, seconds } = {}) {
  const sim = createSim({ seed: 5, seconds })
  sim.phase = 'play'
  sim.players[0].x = -a
  sim.players[1].x = b
  return sim
}
function run(sim, seconds, a = () => ({}), b = () => ({})) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([key(a(i)), key(b(i))])
    events.push(...sim.events.splice(0))
  }
  return events
}
const has = (events, type) => events.some((e) => e.type === type)
// 按住直到 when 成立才放手，只投一球
const throwWhen = (sim, id, when) => {
  let done = false
  return () => {
    const p = sim.players[id]
    if (p.state === 'charge' && when(sim.aim(p))) done = true
    return { attack: !done }
  }
}

test('60、120、144、240Hz 螢幕的移動與投籃結果相同', () => {
  const play = (hz) => {
    const sim = setup()
    let n = 0
    const stepper = createStepper(STEP, () => {
      const i = n
      n += 1
      sim.step([key({ x: i < 40 ? -1 : 0, attack: i >= 60 && i < 134 }), key({})])
    })
    while (n < 360) stepper.advance(1 / hz)
    return [n, sim.players[0].x, sim.players[0].score, sim.players[0].stats.shots]
  }
  const base = play(60)
  for (const hz of [120, 144, 240]) {
    const r = play(hz)
    assert.ok(Math.abs(r[0] - base[0]) <= 2)
    assert.deepEqual(r.slice(1), base.slice(1))
  }
  assert.equal(base[3], 1)
})

test('綠燈時放手一定進，籃框移動時也一樣；站在外側得 3 分', () => {
  for (const played of [0, 25, 50]) {
    for (const a of [NEAR, 5, THREE + 0.2, FAR]) {
      for (const late of [0, 0.12]) {
        const sim = setup({ a })
        sim.played = played
        let green = 0
        const events = run(sim, 3.2, throwWhen(sim, 0, (aim) => { green = aim.good ? green + DT : 0; return green > late }))
        const score = events.find((e) => e.type === 'score')
        assert.ok(score, `距離 ${a}、時間 ${played} 沒進`)
        assert.equal(score.pts, a > THREE ? 3 : 2)
      }
    }
  }
})

test('綠燈前放手投不進，而且連進會中斷', () => {
  const sim = setup()
  sim.players[0].streak = 2
  const events = run(sim, 2.5, (i) => ({ attack: i < 12 }))
  assert.ok(!has(events, 'score'))
  assert.ok(has(events, 'miss'))
  assert.equal(sim.players[0].streak, 0)
})

test('綠燈至少亮 0.25 秒，離得近時更久', () => {
  const lit = (a) => {
    const sim = setup({ a })
    let t = 0
    run(sim, 1.4, () => { const p = sim.players[0]; if (p.state === 'charge' && sim.aim(p).good) t += DT; return { attack: true } })
    return t
  }
  assert.ok(lit(FAR) > 0.25, `${lit(FAR)}`)
  assert.ok(lit(NEAR) > lit(FAR))
})

test('紅線時放手會砸暈對手並打斷瞄準；走開就閃得掉', () => {
  const sim = setup()
  const events = run(sim, 3.5, throwWhen(sim, 0, (aim) => aim.hit), () => ({ attack: sim.players[1].state === 'charge' || sim.players[1].t > 0.2 }))
  assert.equal(events.find((e) => e.type === 'hit')?.by, 0)

  const dodge = setup()
  assert.ok(!has(run(dodge, 3.5, throwWhen(dodge, 0, (aim) => aim.hit), () => ({ x: dodge.balls.length ? 1 : 0 })), 'hit'))
})

test('投進 3 球就能干擾，三種干擾都有效果並會結束', () => {
  const sim = setup()
  const events = run(sim, 7, () => { const p = sim.players[0]; return { attack: !(p.state === 'charge' && sim.aim(p).good) } })
  assert.ok(events.filter((e) => e.type === 'score').length >= 3)
  assert.ok(sim.players[0].gauge >= 100)

  for (const kind of ['wobble', 'small', 'ice']) {
    const s = setup()
    s.players[0].gauge = 100
    s.players[0].prank = kind
    const list = run(s, 1.2, (i) => ({ powerPress: i === 0 }))
    assert.equal(list.find((e) => e.type === 'pranked')?.kind, kind)
    assert.equal(s.players[0].gauge, 0)
    const [mine, foe] = s.hoops
    if (kind === 'small') assert.ok(foe.r < mine.r - 0.1)
    if (kind === 'wobble') assert.ok(foe.wobble)
    if (kind === 'ice') assert.equal(s.players[1].state, 'ice')
    run(s, 6)
    assert.equal(foe.r, mine.r)
    assert.equal(foe.wobble, null)
    assert.equal(s.players[1].state, 'free')
  }
})

test('結冰時連按可以提早掙脫', () => {
  const thaw = (press) => {
    const sim = setup()
    Object.assign(sim.players[1], { state: 'ice', t: 0, stunFor: 2.2 })
    let n = 0
    while (sim.players[1].state === 'ice') { sim.step([key({}), key({ attackPress: press && n % 18 === 0 })]); n += 1 }
    return n * DT
  }
  assert.ok(thaw(true) < thaw(false) * 0.7)
})

test('連進 3 球變火球，每球多 1 分；最後倒數得分加倍', () => {
  const sim = setup()
  sim.players[0].streak = 3
  assert.equal(run(sim, 3, throwWhen(sim, 0, (a) => a.good)).find((e) => e.type === 'score').pts, 3)
  const late = setup()
  late.left = RULES.frenzy
  assert.equal(run(late, 3, throwWhen(late, 0, (a) => a.good)).find((e) => e.type === 'score').pts, 4)
})

test('投進對手的籃框，分數算對手的', () => {
  const sim = setup()
  const foe = sim.hoops[1]
  sim.balls.push({ id: 99, by: 0, x: foe.x, y: 4, vx: 0, vy: 0, base: 2, live: true, floor: 0 })
  const score = run(sim, 0.8).find((e) => e.type === 'score')
  assert.equal(score.gift, true)
  assert.equal(sim.players[1].score, 2)
  assert.equal(sim.players[0].score, 0)
})

test('時間到時還在空中的球仍算分，平手進入黃金進球', () => {
  const sim = setup({ seconds: 1.2 })
  run(sim, 4, throwWhen(sim, 0, (a) => a.good))
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)

  const tie = setup({ seconds: 0.2 })
  assert.ok(has(run(tie, 0.5), 'sudden'))
  run(tie, 3, throwWhen(tie, 0, (a) => a.good))
  assert.equal(tie.winner, 0)

  const none = setup({ seconds: 0.2 })
  run(none, RULES.overtime + 2)
  assert.equal(none.phase, 'over')
  assert.equal(none.winner, -1)
})

// 第一次玩的人：看到綠燈才反應，約 0.27 秒後放手，偶爾恍神，不會走位
function novice(id, seed) {
  let s = seed * 7919 + 1
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const bell = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r())
  let rest = 0.8
  let lag = 0
  let green = 0
  let cast = 0
  return (sim) => {
    const me = sim.players[id]
    if (sim.phase !== 'play') return key({})
    if (me.state === 'ice') return key({ attackPress: r() < 0.03 })
    cast = me.gauge >= 100 ? cast + DT : 0
    const power = cast > 3 ? { powerPress: true } : {}
    if (me.state === 'charge') {
      green = green > 0 || sim.aim(me).good ? green + DT : 0
      const attack = green < lag && me.chargeT < 1.6
      if (!attack) { rest = 0.25 + r() * 0.5; green = 0 }
      return key({ attack, ...power })
    }
    rest -= DT
    if (rest > 0 || me.reload > 0) return key(power)
    lag = Math.max(0.03, 0.27 + bell() * 0.09 + (r() < 0.12 ? 0.35 : 0))
    return key({ attack: true, ...power })
  }
}

test('電腦對戰都能打完、兩邊公平；預設難度下新手常常能贏', () => {
  const series = (n, make) => {
    const wins = [0, 0, 0]
    for (let g = 0; g < n; g += 1) {
      const sim = createSim({ seed: g * 77 + 3 })
      const bots = make(g)
      let steps = 0
      while (sim.phase !== 'over') {
        sim.step(bots.map((b) => b(sim)))
        sim.events.length = 0
        steps += 1
        assert.ok(steps < 120 * 120, `第 ${g} 場沒有結束`)
        assert.ok(sim.balls.every((b) => Number.isFinite(b.x + b.y)))
      }
      wins[sim.winner < 0 ? 2 : sim.winner] += 1
    }
    return wins
  }
  const even = series(200, (g) => [0, 1].map((i) => createBot(i, { level: 0.5, seed: g + 1 + i * 500 })))
  assert.ok(Math.abs(even[0] - even[1]) < 56, `${even}`)
  const skill = series(60, (g) => [createBot(0, { level: 0.9, seed: g + 1 }), createBot(1, { level: 0.3, seed: g + 500 })])
  assert.ok(skill[0] > 42, `${skill}`)
  const first = series(150, (g) => [novice(0, g + 1), createBot(1, { level: 0.55, seed: g + 500 })])
  assert.ok(first[0] > 100, `${first}`)
})
