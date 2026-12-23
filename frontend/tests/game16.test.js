import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, DT, HOOP_X, RULES, THREE } from '../src/games/game16/sim.js'
import { createBot } from '../src/games/game16/bot.js'
import { noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const key = (o) => ({ ...noInput(), ...o })

// 跳過倒數，讓指定玩家在指定位置持球
function setup({ holder = 0, x = 0, foe = -8 } = {}) {
  const sim = createSim({ seed: 5 })
  sim.phase = 'play'
  sim.itemIn = 1e9
  const p = sim.players[holder]
  p.x = x
  sim.players[1 - holder].x = foe
  sim.ball.holder = holder
  sim.ball.kind = 'held'
  sim.events.length = 0
  return sim
}
// inputs 可以是固定輸入，或依步數回傳輸入的函式；「按下」只維持一步
function run(sim, seconds, a = {}, b = {}) {
  const events = []
  const at = (v, i) => {
    if (typeof v === 'function') return key(v(i))
    const o = key(v)
    if (i) for (const k in o) if (k.endsWith('Press')) o[k] = false
    return o
  }
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([at(a, i), at(b, i)])
    events.push(...sim.events.splice(0))
  }
  return events
}
const has = (events, type) => events.some((e) => e.type === type)
// 按住集氣，力道到 level 時放開
const shootAt = (sim, id, level) => (i) => ({ power: i === 0 || sim.players[id].charge < level, powerPress: i === 0 })

test('60、120、144、240Hz 螢幕的移動與投籃結果相同', () => {
  const play = (hz) => {
    const sim = setup({ x: -2 })
    let n = 0
    const stepper = createStepper(STEP, () => {
      const i = n
      n += 1
      sim.step([key({ x: i < 60 ? 1 : 0, power: i >= 60 && i < 127, powerPress: i === 60 }), key({})])
    })
    while (n < 360) stepper.advance(1 / hz)
    return [n, sim.players[0].x, sim.players[0].score, sim.players[0].stats.shots]
  }
  const base = play(60)
  for (const hz of [120, 144, 240]) {
    const r = play(hz)
    // 幀邊界可能多跑一兩步，位置仍須一致
    assert.ok(Math.abs(r[0] - base[0]) <= 2)
    assert.deepEqual(r.slice(1), base.slice(1))
  }
  assert.equal(base[3], 1)
})

test('在綠區放開一定空心進籃，三分線外得 3 分', () => {
  for (const x of [-6, -2, 0, HOOP_X - THREE + 0.5, 4.5]) {
    const sim = setup({ x })
    const events = run(sim, 3.2, shootAt(sim, 0, sim.zone(sim.players[0]).c))
    const score = events.find((e) => e.type === 'score')
    assert.ok(score, `x=${x} 沒進`)
    assert.equal(score.how, 'swish')
    assert.equal(score.pts, HOOP_X - x > THREE ? 3 : 2)
  }
})

test('太早放開會投不進，而且可以搶籃板', () => {
  const sim = setup({ x: 0 })
  const events = run(sim, 3, shootAt(sim, 0, 0.3))
  assert.ok(!has(events, 'score'))
  assert.equal(events.find((e) => e.type === 'shoot').early, true)
})

test('距離越遠、被貼身防守時，綠區越窄', () => {
  const w = (o) => { const s = setup(o); return s.zone(s.players[0]).w }
  assert.ok(w({ x: 5 }) > w({ x: -1 }))
  assert.ok(w({ x: 0 }) > w({ x: 0, foe: 1 }))
})

test('抄截能拿到球；對手正在過人時出手會被晃倒', () => {
  const sim = setup({ x: 0, foe: 1.1 })
  assert.ok(has(run(sim, 0.3, {}, { attackPress: true }), 'steal'))
  assert.equal(sim.ball.holder, 1)

  const dodge = setup({ x: 0, foe: 1.1 })
  const events = run(dodge, 0.3, (i) => ({ x: 1, attackPress: i === 4 }), { attackPress: true })
  assert.ok(has(events, 'ankle'))
  assert.equal(dodge.ball.holder, 0)
  assert.equal(dodge.players[1].state, 'stun')
})

test('跳起來能蓋掉剛出手的球', () => {
  const sim = setup({ x: 0, foe: 0.9 })
  const c = sim.zone(sim.players[0]).c
  const events = run(sim, 1.2, shootAt(sim, 0, c), (i) => ({ jump: true, jumpPress: i === 44, attackPress: i === 66 }))
  assert.ok(has(events, 'block'))
  assert.ok(!has(events, 'score'))
})

test('集氣中按攻擊是假動作，球還在手上', () => {
  const sim = setup({ x: 0 })
  const events = run(sim, 0.4, (i) => ({ power: i < 20, powerPress: i === 0, attackPress: i === 20 }))
  assert.equal(events.find((e) => e.type === 'cross').fake, true)
  assert.equal(sim.ball.holder, 0)
})

const dunk = (i) => ({ x: 1, jump: true, jumpPress: i === 0, power: i >= 20, powerPress: i === 20 })
test('籃下跳起可以灌籃', () => {
  const sim = setup({ x: 5 })
  const events = run(sim, 1, dunk)
  assert.equal(events.find((e) => e.type === 'score')?.how, 'dunk')
})

test('空中對決由按得多的人獲勝', () => {
  for (const winner of [0, 1]) {
    const sim = setup({ x: 5, foe: 6 })
    const mash = (id, i) => ({ attackPress: !!sim.clash && i % (id === winner ? 10 : 20) === 0 })
    const events = run(sim, 2.6,
      (i) => (sim.clash ? mash(0, i) : dunk(i)),
      (i) => (sim.clash ? mash(1, i) : { jump: true, jumpPress: i === 16, attackPress: i === 50 }))
    assert.equal(events.find((e) => e.type === 'clashEnd')?.winner, winner)
    assert.equal(has(events, 'score'), winner === 0)
  }
})

test('必殺技需要滿能量；震地可以跳起來躲', () => {
  const both = { attackPress: true, powerPress: true, power: true }
  assert.ok(!has(run(setup({ x: 0 }), 0.3, both), 'super'))

  const slam = setup({ x: -3 })
  slam.players[0].gauge = 100
  assert.equal(run(slam, 1.6, both).find((e) => e.type === 'score')?.pts, 3)

  for (const jumps of [false, true]) {
    const sim = setup({ holder: 1, x: 2, foe: -1 })
    sim.players[0].gauge = 100
    const events = run(sim, 1.2, both, (i) => ({ jump: jumps, jumpPress: jumps && i === 84 }))
    assert.equal(events.find((e) => e.type === 'shock').hit, !jumps)
  }
})

test('12 秒沒出手就換對手持球', () => {
  const sim = setup({ x: -4, foe: 8 })
  const events = run(sim, RULES.shotClock + 0.2)
  assert.ok(has(events, 'violation'))
  assert.equal(sim.ball.holder, 1)
})

test('時間到時還在空中的球仍算分，平手進入黃金進球', () => {
  const sim = setup({ x: 0 })
  sim.left = 0.8
  const events = run(sim, 4, shootAt(sim, 0, sim.zone(sim.players[0]).c))
  assert.equal(events.find((e) => e.type === 'score')?.buzzer, true)
  assert.equal(sim.winner, 0)

  const tie = setup({ x: 0 })
  tie.left = 0.1
  assert.ok(has(run(tie, 0.3), 'sudden'))
  run(tie, RULES.overtime + 4) // 換球權的準備時間不計時
  assert.equal(tie.phase, 'over')
  assert.equal(tie.winner, -1)
})

test('200 場電腦對戰都能打完，兩邊勝率接近，高等級較強', () => {
  const series = (n, levels) => {
    const wins = [0, 0, 0]
    for (let g = 0; g < n; g += 1) {
      const sim = createSim({ seed: g * 77 + 3 })
      const bots = [0, 1].map((i) => createBot(i, { level: levels[i], seed: g + 1 + i * 500 }))
      let steps = 0
      while (sim.phase !== 'over') {
        sim.step(bots.map((b) => b(sim)))
        sim.events.length = 0
        steps += 1
        assert.ok(steps < 120 * 600, `第 ${g} 場沒有結束`)
        assert.ok(Number.isFinite(sim.ball.x + sim.ball.y))
      }
      wins[sim.winner < 0 ? 2 : sim.winner] += 1
    }
    return wins
  }
  const even = series(200, [0.5, 0.5])
  assert.ok(Math.abs(even[0] - even[1]) < 56, `${even}`)
  const skill = series(40, [0.9, 0.3])
  assert.ok(skill[0] > 30, `${skill}`)
})

test('空中對決贏的人從原地飛向籃框，不會瞬間移動', () => {
  const sim = setup({ x: 5, foe: 6 })
  const d = sim.players[0]
  const track = []
  run(sim, 2.6, (i) => {
    track.push([d.x, d.y])
    return sim.clash ? { attackPress: i % 10 === 0 } : dunk(i)
  }, (i) => ({ jump: true, jumpPress: i === 16, attackPress: i === 50 }))
  assert.equal(d.stats.dunks, 1)
  const far = Math.max(...track.slice(1).map(([x, y], i) => Math.hypot(x - track[i][0], y - track[i][1])))
  assert.ok(far < 0.35, `一步移動了 ${far}`)
})

test('護球剋抄截，衝刺撞人剋護球，過人剋衝刺', () => {
  const guard = setup({ x: 0, foe: 1 })
  const a = run(guard, 0.4, { down: true }, (i) => ({ attackPress: i === 6 }))
  assert.ok(has(a, 'guarded'))
  assert.equal(guard.ball.holder, 0)

  const bump = setup({ x: 0, foe: 2 })
  const b = run(bump, 0.4, { down: true }, (i) => ({ x: -1, power: true, powerPress: i === 6 }))
  assert.equal(b.find((e) => e.type === 'bump')?.broke, true)
  assert.equal(bump.players[0].state, 'stun')

  // 沒護球時只會被推開，球還在手上
  const push = setup({ x: 0, foe: 2 })
  const c = run(push, 0.25, {}, (i) => ({ x: -1, power: true, powerPress: i === 6 }))
  assert.equal(c.find((e) => e.type === 'bump')?.broke, false)
  assert.equal(push.ball.holder, 0)

  const pass = setup({ x: 0, foe: 2 })
  const d = run(pass, 0.4, (i) => ({ x: 1, attackPress: i === 8 }), (i) => ({ x: -1, power: true, powerPress: i === 6 }))
  assert.ok(!has(d, 'bump'))
  assert.ok(pass.players[0].x > pass.players[1].x)
})

test('在籃下空中搶到籃板並按住集氣就補扣，拿 3 分', () => {
  const sim = setup({ x: 6.2 })
  const p = sim.players[0]
  Object.assign(sim.ball, { holder: -1, kind: 'shot', by: 0, x: 6.3, y: 3.1, vx: 0, vy: -0.5, touchedRim: true })
  Object.assign(p, { y: 0.9, vy: 2, ground: false })
  const events = run(sim, 0.8, { jump: true, power: true })
  const score = events.find((e) => e.type === 'score')
  assert.equal(score?.how, 'tip')
  assert.equal(score.pts, 3)
  assert.equal(p.stats.threes, 0)
})

test('連進 3 球進入火燙手感，對手得分就熄火並多拿能量', () => {
  const sim = setup({ x: 5, foe: -8 })
  const p = sim.players[0]
  p.streak = 2
  const normal = sim.zone(p).w
  assert.ok(has(run(sim, 1, dunk), 'fire'))
  assert.ok(p.fire)
  p.x = 5
  assert.ok(sim.zone(p).w > normal)

  const cold = setup({ holder: 1, x: -5, foe: 8 })
  cold.players[0].fire = true
  const events = run(cold, 1, {}, (i) => ({ ...dunk(i), x: -1 }))
  assert.ok(has(events, 'douse'))
  assert.equal(cold.players[0].fire, false)
  assert.equal(cold.players[1].gauge, 27)
})
