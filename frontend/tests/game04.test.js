import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, RULES, hit, useItem, itemOdds, layTail } from '../src/games/game04/sim.js'
import { buildTrack, place, COURSES, SHOULDER } from '../src/games/game04/track.js'
import { createBot } from '../src/games/game04/bot.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const key = (o) => ({ x: 0, brake: false, drift: false, driftPress: false, itemPress: false, dashPress: false, ...o })
const none = () => key()

function ready(opts = {}) {
  const sim = createSim({ seed: 3, course: 0, cpus: 0, ...opts })
  sim.ready = 0
  sim.step([none(), none()])
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = none(), b = none()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b].map((k) => (typeof k === 'function' ? k(sim) : k)))
    if (a.driftPress) a = { ...a, driftPress: false }
    events.push(...sim.events.splice(0))
  }
  return events
}
// 把車放到賽道上指定位置
function put(sim, id, s, d = 0, v = 0) {
  const k = sim.karts[id]
  const p = place(sim.track, s, d)
  Object.assign(k, p, { i: Math.floor(p.s / sim.track.step) % sim.track.n, v, total: s, trail: [] })
  for (let j = 1; j < 30; j += 1) { const q = place(sim.track, s - j * 0.4, d); k.trail.push([q.x, q.y, q.z]) }
  layTail(k)
  return k
}

test('三條賽道不會自己重疊，彎道開得過去', () => {
  COURSES.forEach((_, c) => {
    const t = buildTrack(c)
    assert.ok(t.len > 700)
    assert.ok(Math.max(...t.k.map(Math.abs)) < 1 / 9, `${t.name} 彎太急`)
    for (let i = 0; i < t.n; i += 3) {
      for (let j = i + 3; j < t.n; j += 3) {
        if (Math.min(j - i, t.n - j + i) < 45) continue
        assert.ok(Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]) > t.w[i] + t.w[j] + SHOULDER * 2, `${t.name} 重疊`)
      }
    }
  })
})

test('60、120、144、240Hz 螢幕跑出相同的位置', () => {
  const travel = (hz) => {
    const sim = ready()
    const stepper = createStepper(STEP, () => sim.step([key({ x: 0.4 }), none()]))
    for (let i = 0; i < hz * 2; i += 1) stepper.advance(1 / hz)
    return sim.karts[0].total
  }
  const base = travel(60)
  for (const hz of [120, 144, 240]) assert.ok(Math.abs(travel(hz) - base) < 0.3, `${hz}Hz`)
})

test('甩尾越久，放開後的加速越長', () => {
  const boostAfter = (seconds) => {
    const sim = ready()
    put(sim, 0, 60, 0, 27)
    run(sim, 0.3, key({ driftPress: true, drift: true, x: 1 }))
    const k = sim.karts[0]
    // 維持在原地附近，只看集氣
    k.charge = seconds
    run(sim, DT * 2, key({ drift: true, x: 1 }))
    const e = run(sim, DT * 2, key({ x: 1 }))
    return e.find((v) => v.type === 'boost')?.seconds ?? 0
  }
  const got = [0.1, 0.8, 1.7, 2.7].map(boostAfter)
  assert.equal(got[0], 0)
  assert.ok(got[1] > 0 && got[2] > got[1] && got[3] > got[2], got.join())
})

test('出發前一瞬間按甩尾有起跑加速，太早按沒有', () => {
  const launch = (at) => {
    const sim = createSim({ seed: 1, course: 0, cpus: 0 })
    const events = []
    while (sim.phase === 'ready') sim.step([key({ driftPress: Math.abs(sim.ready - at) < DT / 1.9 }), none()])
    events.push(...sim.events.splice(0), ...run(sim, 0.05))
    return events.some((e) => e.kind === 'launch' && e.id === 0)
  }
  assert.ok(launch(0.2))
  assert.ok(!launch(1.2))
  assert.ok(!createSim().launch.some((t) => t < 1))
})

test('加速時咬到對手尾巴會搶走節數，沒加速不會', () => {
  const chase = (boost) => {
    const sim = ready()
    const b = put(sim, 1, 60, 0, 20)
    b.seg = 6
    layTail(b)
    const a = put(sim, 0, 54, 0, 20)
    a.boost = boost
    run(sim, DT * 3)
    return [a.seg, b.seg]
  }
  assert.deepEqual(chase(1), [4, 5])
  assert.deepEqual(chase(0), [3, 6])
})

test('被擊中會打滑並掉尾巴，之後短暫無敵', () => {
  const sim = ready()
  const b = put(sim, 1, 60, 0, 27)
  assert.ok(hit(sim, b, 0, 'beetle'))
  assert.equal(b.seg, 1)
  assert.equal(sim.drops.length, 2)
  assert.ok(b.v < 12 && b.spin > 0)
  assert.ok(!hit(sim, b, 0, 'beetle'))
  assert.equal(sim.karts[0].stats.hits, 1)
})

test('泡泡護盾擋下一次攻擊就消失', () => {
  const sim = ready()
  const b = put(sim, 1, 60)
  b.shield = 5
  assert.ok(!hit(sim, b, 0, 'peel'))
  assert.equal(b.shield, 0)
  assert.equal(b.spin, 0)
})

test('追蹤甲蟲追得上前方對手，香蕉皮可以擋掉它', () => {
  const fire = (peel) => {
    const sim = ready()
    const a = put(sim, 0, 60, 0, 20)
    const b = put(sim, 1, 100, 2, 20)
    a.item = 'beetle'
    useItem(sim, a)
    if (peel) sim.peels.push({ ...place(sim.track, 92, 1.3), owner: 1, age: 1 }, { ...place(sim.track, 92, 0), owner: 1, age: 1 }, { ...place(sim.track, 92, 2.6), owner: 1, age: 1 })
    a.v = 0
    return run(sim, 3.5, key({ brake: true }), createBot(1, { level: 0.2 })).some((e) => e.type === 'hit' && e.id === 1 && e.kind === 'beetle') && !!b
  }
  assert.ok(fire(false))
  assert.ok(!fire(true))
})

test('互換位置會連同圈數進度一起交換', () => {
  const sim = ready()
  const a = put(sim, 0, 60, 0, 5)
  const b = put(sim, 1, 200, 0, 5)
  a.item = 'swap'
  useItem(sim, a)
  run(sim, 0.95)
  assert.ok(a.total > 195 && b.total < 90)
})

test('道具依名次變化：領先拿不到追擊與互換', () => {
  const sim = ready()
  put(sim, 0, 200)
  put(sim, 1, 60)
  assert.ok(!itemOdds(sim, sim.karts[0]).beetle && !itemOdds(sim, sim.karts[0]).swap)
  assert.ok(itemOdds(sim, sim.karts[1]).swap && itemOdds(sim, sim.karts[1]).star)
})

test('不能靠倒車過線多算圈數', () => {
  const sim = ready()
  const k = sim.karts[0]
  for (let i = 0; i < 6; i += 1) { run(sim, 1.6); run(sim, 4, key({ brake: true })) }
  assert.equal(k.lap, 0)
})

test('每條賽道都能跑完，車子不會飛出去或卡住', () => {
  COURSES.forEach((_, course) => {
    const sim = createSim({ seed: 11 + course, course })
    const bots = [createBot(0, { level: 0.8 }), createBot(1, { level: 0.2 })]
    while (sim.phase !== 'over' && sim.time < 260) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const k of sim.karts) assert.ok(Math.abs(k.d) < k.w + SHOULDER + 1 && Number.isFinite(k.v), `${course} 出界 ${k.d}`)
    }
    assert.equal(sim.phase, 'over')
    assert.ok(sim.elapsed > 80 && sim.elapsed < 180, `${course} ${sim.elapsed}`)
    assert.equal(sim.karts[sim.winner].lap, RULES.laps)
  })
})

test('實力相同時兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 0; seed < 16; seed += 1) {
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.7 }))
    while (sim.phase !== 'over' && sim.time < 260) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 4, wins.join(':'))
})
