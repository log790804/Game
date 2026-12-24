import test from 'node:test'
import assert from 'node:assert/strict'
import { BALL_R, COURT, createSim, DT, landing, moveBall, NET, NET_R, RULES, spikeVelocity } from '../src/games/game21/sim.js'
import { createBot } from '../src/games/game21/bot.js'
import { noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const key = (o) => ({ ...noInput(), ...o })
const has = (events, type) => events.some((e) => e.type === type)
const find = (events, type) => events.find((e) => e.type === type)

// 跳過倒數與發球等待，直接放好球員與球
function setup({ x = -4, foe = 4, ball = {}, ...rest } = {}) {
  const sim = createSim({ seed: 5, ...rest })
  sim.phase = 'fight'
  sim.mode = 'rally'
  sim.players[0].x = x
  sim.players[1].x = foe
  Object.assign(sim.ball, { x: -4, y: 7, vx: 0, vy: 0, kind: 'free', by: -1 }, ball)
  sim.events.length = 0
  return sim
}
const air = (p, y, vy = 0) => Object.assign(p, { y, vy, ground: false })
function run(sim, seconds, a = {}, b = {}, stop = '') {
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
    if (stop && has(events, stop)) break
  }
  return events
}

test('60、120、144、240Hz 螢幕的移動、跳躍與球路相同', () => {
  const play = (hz) => {
    const sim = setup({ x: -6 })
    let n = 0
    const stepper = createStepper(STEP, () => {
      const i = n
      n += 1
      if (i < 200) sim.step([key({ x: i < 60 ? 1 : 0, jump: i === 60, jumpPress: i === 60 }), key({})])
    })
    while (n < 205) stepper.advance(1 / hz)
    return [sim.players[0].x, sim.players[0].y, sim.ball.x, sim.ball.y]
  }
  const base = play(60)
  for (const hz of [120, 144, 240]) assert.deepEqual(play(hz), base)
})

test('球落在自己半場，對手得分並由得分方發球', () => {
  const sim = setup({ x: -7, ball: { x: -2, y: 1.5 } })
  const e = find(run(sim, 1), 'point')
  assert.equal(e.id, 1)
  assert.equal(sim.players[1].score, 1)
  const s = find(run(sim, 3, {}, {}, 'serve'), 'serve')
  assert.equal(s.id, 1)
  assert.ok(sim.ball.x > 0)
})

test('球不會穿過球網或竹牆，撞到會反彈', () => {
  for (const vx of [6, 14, 25]) {
    const b = { x: -3, y: 1.5, vx, vy: 3 }
    let net = false
    for (let i = 0; i < 100 && b.y > BALL_R; i += 1) { net = moveBall(b, DT) === 'net' || net; if (b.y < NET) assert.ok(b.x <= -(BALL_R + NET_R) + 1e-6) }
    assert.ok(net)
    assert.ok(b.vx < 0)
    const w = { x: 5, y: 5, vx, vy: 3 }
    let wall = false
    for (let i = 0; i < 90; i += 1) { wall = moveBall(w, DT) === 'wall' || wall; assert.ok(w.x <= COURT - BALL_R + 1e-6) }
    assert.ok(wall)
  }
})

test('球員不能越過球網，也走不出場外', () => {
  const sim = setup({ ball: { y: 9 } })
  sim.mode = 'dead'
  sim.wait = 99
  run(sim, 3, { x: 1 }, { x: 1 })
  assert.ok(sim.players[0].x < 0)
  assert.ok(sim.players[1].x < COURT)
  run(sim, 3, { x: -1 }, { x: -1 })
  assert.ok(sim.players[0].x > -COURT)
  assert.ok(sim.players[1].x > 0)
})

test('不按任何鍵，身體碰到球就會頂起來', () => {
  const sim = setup({ x: -4, ball: { x: -4, y: 4 } })
  assert.ok(has(run(sim, 1, {}, {}, 'bump'), 'bump'))
  assert.ok(sim.ball.vy > 5)
})

test('方向鍵決定殺球角度，後場殺球也過得了網', () => {
  const shoot = (aim) => spikeVelocity({ x: -1, y: 4.2 }, 1, aim)
  assert.ok(shoot('down')[1] < shoot('')[1] && shoot('')[1] < shoot('up')[1])
  assert.ok(shoot('forward')[0] > shoot('down')[0])
  for (const x of [-1, -2.5, -4, -6]) for (const y of [3.2, 4, 4.8]) for (const aim of ['', 'forward', 'downForward', 'up', 'upForward']) for (const big of [false, true]) {
    const b = { x, y }
    ;[b.vx, b.vy] = spikeVelocity(b, 1, aim, big)
    while (b.x < 0.7 && b.y > 0) moveBall(b, DT)
    assert.ok(b.x >= 0.7, `x=${x} y=${y} ${aim} 沒過網`)
  }
})

test('空中按攻擊會殺球，落地算殺球得分', () => {
  const sim = setup({ x: -1.6, foe: 7, ball: { x: -1.2, y: 4 } })
  air(sim.players[0], 1.6, 2)
  const events = run(sim, 2, { attackPress: true }, {}, 'point')
  assert.ok(has(events, 'spike'))
  assert.equal(find(events, 'point').how, 'spike')
  assert.equal(sim.players[0].stats.aces, 1)
})

test('攔網把殺球直接打回去', () => {
  const sim = setup({ foe: 1, ball: { x: -0.4, y: 3.9, vx: 16, vy: -2, kind: 'smash', by: 0 } })
  air(sim.players[1], 1.7, 1)
  const events = run(sim, 0.4, {}, { powerPress: true }, 'block')
  assert.ok(has(events, 'block'))
  assert.ok(sim.ball.vx < 0)
  assert.equal(sim.ball.by, 1)
})

test('空中托球碰到慢球是輕吊，會落在對手網前', () => {
  const sim = setup({ x: -1.4, foe: 7, ball: { x: -1.1, y: 3.6 } })
  air(sim.players[0], 1.2, 2)
  const events = run(sim, 2, { powerPress: true }, {}, 'point')
  assert.ok(has(events, 'tip'))
  const e = find(events, 'point')
  assert.equal(e.id, 0)
  assert.ok(e.x > 0 && e.x < 3.5)
})

test('托球抓準時機是完美接球，太早按就不是', () => {
  const receive = (wait) => {
    const sim = setup({ foe: 5, ball: { x: 5 - 16 * wait, y: 1.6 + 2 * wait + BALL_R, vx: 16, vy: -2, kind: 'smash', by: 0 } })
    return find(run(sim, 0.4, {}, { powerPress: true }, 'set'), 'set')
  }
  assert.equal(receive(0.08).perfect, true)
  assert.equal(receive(0.28).perfect, false)
})

test('朝網托球會高吊過網', () => {
  for (const x of [-6.5, -4, -1.5]) {
    const sim = setup({ x, foe: 7.3, ball: { x, y: 2.8, vy: -2 } })
    const events = run(sim, 3, (i) => ({ x: i < 20 ? 1 : 0, powerPress: i === 0 }), {}, 'point')
    assert.equal(find(events, 'set').over, true)
    assert.equal(find(events, 'point').id, 0)
  }
})

test('撲球能救到走路來不及的球', () => {
  const go = (input) => run(setup({ x: -5, ball: { x: -1.2, y: 2.2, vy: -2 } }), 0.6, input)
  assert.ok(has(go({ x: 1 }), 'point'))
  const events = go({ x: 1, attackPress: true })
  assert.ok(has(events, 'save'))
  assert.ok(!has(events, 'point'))
})

test('同一邊碰球超過上限就失分', () => {
  const sim = setup({ x: -4, ball: { x: -4, y: 3 } })
  sim.side = 0
  sim.touches = RULES.touches
  const events = run(sim, 1, {}, {}, 'point')
  assert.ok(has(events, 'fault'))
  assert.equal(find(events, 'point').id, 1)
})

test('能量滿時攻擊加托球會蓄勢，下一次殺球是必殺；沒擋好會被轟飛', () => {
  const sim = setup({ x: -1.6, foe: 4.5, ball: { x: -1.2, y: 9, vy: 4 } })
  const [p, o] = sim.players
  p.gauge = 100
  assert.ok(has(run(sim, 0.05, { attack: true, power: true, attackPress: true, powerPress: true }), 'arm'))
  assert.equal(p.gauge, 0)
  Object.assign(p, { state: 'free', x: -1.6 })
  air(p, 1.6, 2)
  Object.assign(sim.ball, { x: -1.2, y: 4, vx: 0, vy: 0 })
  assert.equal(find(run(sim, 0.4, { attackPress: true }, {}, 'spike'), 'spike').big, true)
  assert.equal(p.armed, false)
  Object.assign(sim.ball, { x: o.x - 1.5, y: 1.4 })
  assert.ok(has(run(sim, 1.2, {}, {}, 'blast'), 'blast'))
  assert.equal(o.state, 'stun')
})

test('能量不足時不能蓄勢', () => {
  const sim = setup()
  sim.players[0].gauge = 99
  assert.ok(!has(run(sim, 0.05, { attack: true, power: true, attackPress: true, powerPress: true }), 'arm'))
})

test('平分後要領先兩分，最多打到上限', () => {
  const from = (a, b) => {
    const sim = setup({ foe: 7.3, x: -7, ball: { x: 2, y: 1 } })
    sim.players[0].score = a
    sim.players[1].score = b
    run(sim, 4)
    return [sim.phase, sim.winner]
  }
  assert.deepEqual(from(RULES.target - 1, 0), ['over', 0])
  assert.equal(from(RULES.target - 1, RULES.target - 1)[0], 'fight')
  assert.deepEqual(from(RULES.cap - 1, RULES.cap - 1), ['over', 0])
})

test('兩個電腦對打：一定會分出勝負，強的贏得多，兩邊公平', () => {
  const series = (n, levels) => {
    const wins = [0, 0]
    for (let g = 0; g < n; g += 1) {
      const sim = createSim({ seed: g * 77 + 3 })
      const bots = levels.map((level, i) => createBot(i, { level, seed: g + 1 + i * 500 }))
      let k = 0
      while (sim.phase !== 'over' && k < 120 * 600) { sim.step(bots.map((f) => f(sim))); sim.events.length = 0; k += 1 }
      assert.equal(sim.phase, 'over')
      wins[sim.winner] += 1
    }
    return wins
  }
  const even = series(40, [0.5, 0.5])
  assert.ok(Math.min(...even) >= 10, `${even}`)
  const a = series(16, [0.9, 0.3])
  const b = series(16, [0.3, 0.9])
  assert.ok(a[0] > a[1] && b[1] > b[0], `${a} ${b}`)
})

test('按著跳躍起跳後直接按攻擊是殺球；放開再按上才是高吊', () => {
  const spike = (jump) => {
    const sim = setup({ x: -1.8, foe: 7, ball: { x: -1.4, y: 6.4 } })
    return find(run(sim, 1, (i) => ({ ...jump(i), attackPress: i === 32 }), {}, 'spike'), 'spike')
  }
  assert.equal(spike((i) => ({ jump: true, y: 1, jumpPress: i === 0 })).soft, false)
  assert.equal(spike((i) => ({ jump: i < 10 || i > 20, jumpPress: i === 0 })).soft, true)
})

test('按住托球會等球來；放開就收手', () => {
  const go = (hold) => {
    const sim = setup({ x: -4, ball: { x: -3.6, y: 6 } })
    return run(sim, 0.7, (i) => ({ power: hold || i < 5, powerPress: i === 0 }), {}, 'set')
  }
  assert.ok(has(go(true), 'set'))
  assert.ok(!has(go(false), 'set'))
})

test('在頭頂前方最高處打到是重砲，球比一般殺球快', () => {
  const hit = (y) => {
    const sim = setup({ x: -1.6, foe: 7, ball: { x: -1.25, y } })
    air(sim.players[0], 1.6, 2)
    return find(run(sim, 0.4, { attackPress: true }, {}, 'spike'), 'spike')
  }
  const good = hit(4.1)
  const low = hit(3)
  assert.equal(good.crisp, true)
  assert.equal(low.crisp, false)
  assert.ok(good.vx > low.vx)
})

test('落點標記與球實際落地的位置一致', () => {
  for (const vx of [-9, 3, 12]) {
    const b = { x: -3, y: 5, vx, vy: 4 }
    const x = landing(b)
    while (b.y > BALL_R) moveBall(b, DT)
    assert.ok(Math.abs(x - b.x) < 0.35, `${x} ${b.x}`)
  }
})
