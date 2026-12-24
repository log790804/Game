import test from 'node:test'
import assert from 'node:assert/strict'
import { createBot, createSim, FRENZY_AT, R, RINK, SWEET, TARGET } from '../src/games/game07/sim.js'
import { createRandom, DT, noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const press = (o) => ({ ...noInput(), ...o })
function ready(seed = 1) {
  const sim = createSim({ seed })
  sim.phase = 'fight'
  sim.serve = 0
  sim.itemIn = 1e9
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
const put = (o, v) => Object.assign(o, v, { px: v.x ?? o.x, py: v.y ?? o.y })
// 玩家 1 在左側等球，球從右邊飛來
function incoming(sim, extra = {}) {
  const [p] = sim.players
  put(p, { x: -5, y: 0 })
  p.dirX = 1
  put(sim.pucks[0], { x: -2.6, y: 0 })
  Object.assign(sim.pucks[0], { vx: -18, vy: 0, by: 1, ...extra })
  return p
}

test('60、120、144、240Hz 螢幕的球桿與球速相同', () => {
  const travel = (hz) => {
    const sim = ready()
    put(sim.pucks[0], { x: 0, y: -4 })
    sim.pucks[0].vx = 12
    const stepper = createStepper(STEP, () => sim.step([press({ y: 1 }), noInput()]))
    for (let i = 0; i < hz * 0.3; i += 1) stepper.advance(1 / hz)
    return [sim.players[0].y, sim.pucks[0].x]
  }
  const base = travel(60)
  assert.ok(base[0] > 1 && base[1] > 2)
  for (const hz of [120, 144, 240]) travel(hz).forEach((v, i) => assert.ok(Math.abs(v - base[i]) < 0.2, `${hz}Hz：${v} / ${base[i]}`))
})

test('進球得分，先進滿分獲勝', () => {
  const sim = ready()
  sim.score[0] = TARGET - 1
  put(sim.players[1], { x: 6, y: 4 })
  put(sim.pucks[0], { x: 8, y: 0 })
  sim.pucks[0].vx = 20
  const ev = run(sim, 0.5)
  assert.ok(ev.some((e) => e.type === 'goal' && e.id === 0))
  assert.equal(sim.winner, 0)
})

test('斜飛進球門口的球不會卡在門柱內側', () => {
  const sim = ready()
  put(sim.players[1], { x: 6, y: -4 })
  put(sim.pucks[0], { x: 9.55, y: 1.5 })
  Object.assign(sim.pucks[0], { vx: 12, vy: 14, fire: 2 })
  assert.ok(run(sim, 0.6).some((e) => e.type === 'goal'))
})

test('球桿把球壓在牆上時，球不會穿牆', () => {
  const sim = ready()
  put(sim.players[0], { x: -5, y: 3 })
  put(sim.pucks[0], { x: -5, y: 4.5 })
  for (let i = 0; i < 240; i += 1) {
    sim.step([press({ y: 1, attackPress: i % 70 === 0 }), noInput()])
    assert.ok(sim.pucks.every((q) => Math.abs(q.y) <= RINK.h - R.puck + 1e-6))
  }
})

test('按住吸球、蓄力越久射門越快', () => {
  const shoot = (seconds) => {
    const sim = ready()
    incoming(sim, { vx: -5 })
    const caught = run(sim, 0.35, press({ power: true, powerPress: true })).some((e) => e.type === 'catch')
    assert.ok(caught)
    run(sim, seconds, press({ power: true }))
    assert.ok(run(sim, 0.05).some((e) => e.type === 'shot'))
    return sim.pucks[0].vx
  }
  assert.ok(shoot(0.6) > shoot(0.02) + 3)
})

test('一直按著吸球鍵不會一直有力場，落空後要等', () => {
  const sim = ready()
  put(sim.pucks[0], { x: 5, y: 4 })
  const ev = run(sim, 2, press({ power: true, powerPress: true }))
  assert.equal(ev.filter((e) => e.type === 'field').length, 1)
  incoming(sim)
  assert.ok(!run(sim, 0.3, press({ power: true })).some((e) => e.type === 'catch'))
})

test('光圈變金色時放開是會心射門，對手吸不住', () => {
  const sim = ready()
  const b = sim.players[1]
  incoming(sim, { vx: -5 })
  run(sim, 0.12, press({ power: true, powerPress: true }))
  while (sim.players[0].holdT < SWEET[0] + 0.05) run(sim, DT, press({ power: true }))
  assert.ok(run(sim, DT * 2).some((e) => e.type === 'shot' && e.sweet))
  put(b, { x: 4, y: 0 })
  const ev = run(sim, 0.5, noInput(), press({ power: true, powerPress: true }))
  assert.ok(ev.some((e) => e.type === 'field') && !ev.some((e) => e.type === 'catch'))
})

test('完美回擊往按住的方向打', () => {
  const aim = (y) => {
    const sim = ready()
    incoming(sim)
    sim.players[0].dash = 0.14
    put(sim.pucks[0], { x: sim.players[0].x + 1.3, y: 0 })
    Object.assign(sim.pucks[0], { vx: -18, vy: 0, by: 1 })
    run(sim, 0.04, press({ x: 1, y }))
    return sim.pucks[0]
  }
  const [up, mid, down] = [1, 0, -1].map(aim)
  assert.ok(up.vy > 5 && Math.abs(mid.vy) < 1 && down.vy < -5)
  for (const q of [up, mid, down]) assert.ok(q.vx > 5 && q.by === 0)
})

test('火球每還一次就更快', () => {
  const speed = (heat) => {
    const sim = ready()
    incoming(sim, { fire: 2, heat })
    run(sim, 0.2, press({ attackPress: true }))
    return Math.hypot(sim.pucks[0].vx, sim.pucks[0].vy)
  }
  assert.ok(speed(3) > speed(1) + 2)
})

test('沒按方向時衝撞會朝附近的球', () => {
  const sim = ready()
  const [p] = sim.players
  put(p, { x: -5, y: 0 })
  put(sim.pucks[0], { x: -5, y: 2.5 })
  p.dirX = -1
  run(sim, 0.05, press({ attackPress: true }))
  assert.ok(p.vy > 10 && Math.abs(p.vx) < 2)
})

test('結冰的球桿煞不住', () => {
  const slide = (ice) => {
    const sim = ready()
    put(sim.pucks[0], { x: 5, y: 4 })
    const [p] = sim.players
    put(p, { x: -5, y: 0 })
    Object.assign(p, { vy: 9, ice })
    run(sim, 0.3)
    return p.y
  }
  assert.ok(slide(3) > slide(0) + 1)
})

test('來球瞬間衝撞是完美回擊，能把火球還給對手', () => {
  const sim = ready()
  incoming(sim, { fire: 2 })
  const ev = run(sim, 0.2, press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'perfect' && e.fire))
  assert.ok(sim.pucks[0].vx > 20 && sim.pucks[0].fire > 0 && sim.pucks[0].by === 0)
})

test('沒接好火球會被撞退並暈眩', () => {
  const sim = ready()
  const p = incoming(sim, { fire: 2 })
  assert.ok(run(sim, 0.3).some((e) => e.type === 'smashed'))
  assert.ok(p.stun > 0 && p.x < -5)
})

test('中線衝撞會撞開對手並搶下吸住的球', () => {
  const sim = ready()
  const [a, b] = sim.players
  put(a, { x: -1.4, y: 0 })
  a.dirX = 1
  put(b, { x: 0.8, y: 0 })
  b.hold = sim.pucks[0]
  put(sim.pucks[0], { x: 0.8, y: 1.3 })
  Object.assign(b, { aimX: 0, aimY: 1 })
  const ev = run(sim, 0.1, press({ attackPress: true }), press({ power: true, y: 1 }))
  assert.ok(ev.some((e) => e.type === 'check' && e.id === 0))
  assert.equal(b.hold, null)
  assert.ok(b.stun > 0)
})

test('兩人同時衝撞是拚招', () => {
  const sim = ready()
  const [a, b] = sim.players
  put(sim.pucks[0], { x: 5, y: 4 })
  put(a, { x: -1.5, y: 0 })
  put(b, { x: 1.5, y: 0 })
  a.dirX = 1
  b.dirX = -1
  const ev = run(sim, 0.12, press({ attackPress: true }), press({ attackPress: true }))
  assert.ok(ev.some((e) => e.type === 'clash'))
})

test('狂熱時間後每次發兩顆球', () => {
  const sim = ready()
  sim.clock = FRENZY_AT
  put(sim.players[1], { x: 6, y: 4 })
  put(sim.pucks[0], { x: 8, y: 0 })
  sim.pucks[0].vx = 20
  assert.ok(run(sim, 0.4).some((e) => e.type === 'frenzy'))
  assert.equal(sim.pucks.length, 2)
})

test('電腦對戰都能打完，球不出界', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const sim = createSim({ seed })
    const rnd = createRandom(seed * 77)
    const bots = [0, 1].map((i) => createBot(i, { rnd }))
    let n = 0
    for (; sim.phase !== 'over' && n < 120 * 400; n += 1) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      for (const q of sim.pucks) assert.ok(Math.abs(q.y) <= RINK.h && Math.abs(q.x) < RINK.w + 1.5)
    }
    assert.equal(sim.phase, 'over', `seed ${seed}`)
  }
})

test('連續吸球落空要等更久，停手後恢復正常', () => {
  const sim = ready()
  put(sim.pucks[0], { x: 5, y: 4 })
  const mash = (seconds) => {
    const at = []
    for (let i = 0; i < seconds / DT; i += 1) {
      sim.step([press({ power: true, powerPress: true }), noInput()])
      if (sim.events.splice(0).some((e) => e.type === 'field')) at.push(i * DT)
    }
    return at.slice(1).map((v, i) => v - at[i])
  }
  const gaps = mash(6)
  assert.ok(gaps[1] > gaps[0] + 0.3 && gaps[2] > gaps[1] + 0.3, gaps.join())
  run(sim, 4)
  assert.ok(Math.abs(mash(2)[0] - gaps[0]) < 0.02)
})
