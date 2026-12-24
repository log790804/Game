import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, RULES, hit, useItem, itemOdds, layTail } from '../src/games/game04/sim.js'
import { buildTrack, place, inGap, isleAt, COURSES, SHOULDER } from '../src/games/game04/track.js'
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

test('三條賽道夠長、不會自己重疊，彎道開得過去', () => {
  COURSES.forEach((_, c) => {
    const t = buildTrack(c)
    // 改版前三條賽道長 804、953、916 公尺，新賽道至少要三倍
    assert.ok(t.len >= [804, 953, 916][c] * 3, `${t.name} ${t.len}`)
    assert.ok(Math.max(...t.k.map(Math.abs)) < 1 / 9, `${t.name} 彎太急`)
    for (let i = 0; i < t.n; i += 3) {
      for (let j = i + 3; j < t.n; j += 3) {
        if (Math.min(j - i, t.n - j + i) < 60) continue
        // 立體交叉：上下差 6 公尺以上，下層車輛才過得去
        if (Math.abs(t.h[i] - t.h[j]) > 6) continue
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
    if (peel) for (let d = -8; d <= 8; d += 1.6) sim.peels.push({ ...place(sim.track, 92, d), owner: 1, age: 1 })
    a.v = 0
    return run(sim, 3.5, key({ brake: true }), createBot(1, { level: 0 })).some((e) => e.type === 'hit' && e.id === 1 && e.kind === 'beetle') && !!b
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
    while (sim.phase !== 'over' && sim.time < 420) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const k of sim.karts) assert.ok(Math.abs(k.d) < k.w + SHOULDER + 1 && Number.isFinite(k.v), `${course} 出界 ${k.d}`)
    }
    assert.equal(sim.phase, 'over')
    assert.ok(sim.elapsed > 180 && sim.elapsed < 330, `${course} ${sim.elapsed}`)
    assert.equal(sim.karts[sim.winner].lap, RULES.laps)
  })
})

test('衝上斷崖一定飛得到對岸，再慢也不會掉下去', () => {
  COURSES.forEach((_, course) => {
    buildTrack(course).jumps.forEach((jump) => {
      for (const v of [12, 29, 45]) {
        const sim = ready({ course })
        const k = put(sim, 0, jump.s - 6, 3, v)
        const events = run(sim, 3.2)
        const up = events.findIndex((e) => e.type === 'ramp' && e.big && e.id === 0)
        assert.ok(up >= 0, `${course} 沒起飛`)
        const land = events.slice(up).find((e) => e.type === 'land' && e.id === 0)
        assert.equal(events.slice(0, events.indexOf(land)).filter((e) => e.type === 'ramp' && e.id === 0).length, 1, `${course} v${v} 中途掉下去`)
        assert.ok(land && !inGap(sim.track, k.s) && k.total > jump.end, `${course} v${v}`)
      }
    })
  })
})

test('飛行時可以翻滾最多三次，次數越多落地加速越久', () => {
  const jump = buildTrack(0).jumps[0]
  const flips = (n) => {
    const sim = ready()
    put(sim, 0, jump.s - 3, 0, 29)
    let left = n
    const events = run(sim, 3, (s) => { const k = s.karts[0]; const go = k.ramped && k.airT > 0.1 && k.trickCd <= 0 && left > 0; if (go) left -= 1; return key({ driftPress: go }) })
    events.length = events.findIndex((e) => e.type === 'land' && e.id === 0) + 2
    return [events.filter((e) => e.type === 'trick' && e.id === 0).length, events.find((e) => e.type === 'boost' && e.id === 0 && ['trick', 'landing'].includes(e.kind)).seconds]
  }
  const [a, b, c] = [1, 3, 5].map(flips)
  assert.deepEqual([a[0], b[0], c[0]], [1, 3, 3])
  assert.ok(b[1] > a[1] && a[1] > flips(0)[1])
})

test('花粉彈要飛一段時間才命中，護盾擋得住', () => {
  const toss = (shield) => {
    const sim = ready()
    const a = put(sim, 0, 60, 0, 20)
    const b = put(sim, 1, 90, 0, 20)
    a.item = 'pollen'
    b.shield = shield
    useItem(sim, a)
    assert.equal(b.blind, 0)
    return [run(sim, 0.5).some((e) => e.type === 'pollen'), run(sim, 0.5).some((e) => e.type === 'pollen')]
  }
  assert.deepEqual(toss(0), [false, true])
  assert.deepEqual(toss(5), [false, false])
})

test('分隔島不能穿過去，直直撞上也會滑向一側', () => {
  const sim = ready()
  const o = sim.track.isles[0]
  put(sim, 0, o.s - 60, 0.2, 29)
  for (let i = 0; i < 480; i += 1) {
    sim.step([none(), none()])
    const k = sim.karts[0]
    const w = isleAt(sim.track, k.s)
    if (w > 0.1 && !k.air) assert.ok(Math.abs(k.d) > w + 0.7, `${k.d} ${w}`)
  }
  assert.ok(sim.karts[0].total > o.s + 20)
})

test('跳台與斷崖真的會騰空：車子離地好幾公尺', () => {
  const peak = (s0) => {
    const sim = ready()
    const k = put(sim, 0, s0, 0, 29)
    let top = 0
    for (let i = 0; i < 300; i += 1) { sim.step([none(), none()]); top = Math.max(top, k.y - place(sim.track, k.s).y) }
    return top
  }
  const t = buildTrack(0)
  assert.ok(peak(t.jumps[0].s - 6) > 5.5)
  assert.ok(peak(t.ramps[0].s - 6) > 2.5)
})

test('被打中前一瞬間小跳可以完美閃避並加速，亂跳或太早跳沒有用', () => {
  const jump = (wait, spam) => {
    const sim = ready()
    const k = put(sim, 0, 60, 0, 27)
    if (spam) k.hopT = 0.3
    run(sim, DT, key({ driftPress: true }))
    run(sim, wait)
    const got = hit(sim, k, 1, 'beetle')
    return { got, k, events: sim.events.splice(0) }
  }
  const good = jump(0.05)
  assert.ok(!jump(0.27).got, '提示一出現就跳也要算')
  assert.ok(!good.got && good.k.spin === 0 && good.k.boost > 0 && good.k.gauge >= 20)
  assert.ok(good.events.some((e) => e.type === 'dodge'))
  assert.ok(jump(0.4).got, '跳太早')
  assert.ok(jump(0.05, true).got, '連續亂跳')
})

test('踩到香蕉皮的瞬間小跳也能閃掉', () => {
  const pass = (hop) => {
    const sim = ready()
    put(sim, 0, 60, 0, 27)
    sim.peels.push({ ...place(sim.track, 65, 0), owner: 1, age: 1 })
    return run(sim, 0.5, key({ driftPress: hop })).filter((e) => e.id === 0).map((e) => e.type)
  }
  assert.ok(pass(false).includes('hit'))
  assert.ok(pass(true).includes('dodge') && !pass(true).includes('hit'))
})

test('打滑時抓準時機按甩尾會立刻回正，太早按就要等它轉完', () => {
  const press = (left) => {
    const sim = ready()
    const k = put(sim, 0, 60, 0, 27)
    hit(sim, k, 1, 'peel')
    while (k.spin > left) sim.step([none(), none()])
    run(sim, DT, key({ driftPress: true }))
    const quick = k.spin <= 0
    // 太早按之後再按也無效
    while (k.spin > 0.2) sim.step([none(), none()])
    run(sim, DT, key({ driftPress: true }))
    return [quick, k.spin <= 0]
  }
  assert.deepEqual(press(0.3), [true, true])
  assert.deepEqual(press(0.8), [false, false])
})

test('連續甩尾會接成連甩，加速越來越久；被打中就中斷', () => {
  const sim = ready()
  const k = put(sim, 0, 60, 0, 27)
  const drift = () => {
    Object.assign(k, { drift: 1, charge: 1, tier: 1, v: 27 })
    return run(sim, DT * 2).find((e) => e.type === 'boost').seconds
  }
  const [a, b, c] = [drift(), drift(), drift()]
  assert.ok(c > b && b > a)
  k.inv = 0
  hit(sim, k, 1, 'peel')
  assert.equal(k.chain, 0)
})

test('落後越多追得越快，兩人靠近時雙方能量都會漲', () => {
  const gained = (gap) => {
    const sim = ready()
    put(sim, 0, 300, 3, 29)
    const b = put(sim, 1, 300 - gap, -3, 29)
    b.seg = sim.karts[0].seg
    const from = b.total
    run(sim, 1.5)
    return b.total - from
  }
  assert.ok(gained(150) > gained(60) && gained(60) > gained(5))
  const sim = ready()
  sim.elapsed = 7
  put(sim, 0, 300, 3, 20)
  put(sim, 1, 294, -3, 20)
  assert.ok(run(sim, 1).some((e) => e.type === 'duel' && e.on))
  assert.ok(sim.karts.every((k) => k.gauge > 2))
})

test('單人跑兩圈就分出勝負，雙人維持三圈', () => {
  assert.equal(createSim({ seed: 1 }).laps, RULES.laps)
  const sim = createSim({ seed: 1, solo: true })
  assert.equal(sim.laps, 2)
  const bots = [createBot(0), createBot(1)]
  for (let i = 0; i < 120 * 400 && sim.phase !== 'over'; i += 1) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
  assert.equal(sim.phase, 'over')
  assert.equal(sim.karts[sim.winner].lap, 2)
})
