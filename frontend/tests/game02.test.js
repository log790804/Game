import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES, BOSS, KIND, ROLL, HALF, OFFSET } from '../src/games/game02/sim.js'
import { createBot } from '../src/games/game02/bot.js'
import { createRandom, DT } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const none = () => ({ x: 0, y: 0, attack: false, attackPress: false, power: false, powerPress: false, skill: false, skillPress: false })
const press = (o) => ({ ...none(), ...o })
function ready(opts = {}) {
  const sim = createSim({ waves: false, ...opts })
  sim.ready = 0
  sim.step([none(), none()])
  sim.events.length = 0
  return sim
}
function run(sim, seconds, a = none(), b = none()) {
  const events = []
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    sim.step([a, b])
    a = { ...a, powerPress: false, skillPress: false }
    b = { ...b, powerPress: false, skillPress: false }
    events.push(...sim.events.splice(0))
  }
  return events
}
const foe = (sim, id, kind, x, y) => sim.addFoe(sim.fields[id], kind, { x, y, v: 0 })

test('60、120、144、240Hz 螢幕的飛行距離與射擊數相同', () => {
  const play = (hz) => {
    const sim = ready()
    let shots = 0
    const s = createStepper(STEP, () => {
      sim.step([press({ x: 1, attack: true }), none()])
      shots += sim.events.splice(0).filter((e) => e.type === 'shot').length
    })
    for (let i = 0; i < hz * 0.4; i += 1) s.advance(1 / hz)
    return [sim.players[0].x, shots]
  }
  const [x, n] = play(120)
  for (const hz of [60, 144, 240]) {
    const [x2, n2] = play(hz)
    assert.ok(Math.abs(x2 - x) / x < 0.05, `${hz}Hz ${x2} / ${x}`)
    assert.ok(Math.abs(n2 - n) <= 1)
  }
})

test('連鎖第三架起，每兩架送一顆彗星給對手', () => {
  const sim = ready()
  for (let i = 0; i < 5; i += 1) foe(sim, 0, 'grunt', -1.2 + i * 0.6, 5)
  sim.players[0].x = -1.2
  const ev = run(sim, 1.2, press({ attack: true }))
  assert.equal(Math.max(...ev.filter((e) => e.type === 'boom').map((e) => e.n)), 5)
  assert.equal(ev.filter((e) => e.type === 'send' && e.id === 0).length, 2)
  assert.ok(sim.fields[1].foes.some((e) => e.kind === 'comet') || sim.transit.length > 0)
  assert.equal(sim.players[1].stats.sent, 0)
})

test('單獨擊落不會送出攻擊', () => {
  const sim = ready()
  foe(sim, 0, 'grunt', 0, 5)
  const ev = run(sim, 1, press({ attack: true }))
  assert.equal(ev.filter((e) => e.type === 'boom').length, 1)
  assert.equal(ev.filter((e) => e.type === 'send').length, 0)
})

test('捲進爆炸的彗星會彈回去，而且來回次數有上限', () => {
  for (const [gen, back] of [[0, 1], [RULES.maxGen, 0]]) {
    const sim = ready()
    foe(sim, 0, 'grunt', 0, 5)
    sim.addFoe(sim.fields[0], 'comet', { x: 0.7, y: 5, v: 0, gen })
    const ev = run(sim, 0.8, press({ attack: true }))
    assert.equal(ev.filter((e) => e.type === 'send' && e.kind === 'comet').length, back)
  }
})

test('翻滾時無敵並把子彈彈回對手空域，成功後冷卻縮短', () => {
  const sim = ready()
  const p = sim.players[0]
  sim.addBullet(sim.fields[0], p.x, p.y + 0.78, 0, -3)
  const ev = run(sim, 0.3, press({ skillPress: true }))
  assert.equal(p.hp, RULES.hp)
  assert.equal(ev.filter((e) => e.type === 'reflect').length, 1)
  assert.ok(p.rollCool < ROLL.cool / 2)
  run(sim, 0.4)
  assert.equal(sim.fields[1].bullets.length, 1)
})

test('大連鎖只送出一顆巨型隕石，打碎它會送回去', () => {
  const sim = ready()
  for (let i = 0; i < 16; i += 1) foe(sim, 0, 'grunt', -2.1 + (i % 8) * 0.6, 5 + Math.floor(i / 8) * 0.6)
  sim.players[0].x = -2.1
  const ev = run(sim, 1.6, press({ attack: true }))
  assert.equal(ev.filter((e) => e.type === 'send' && e.kind === 'meteor').length, 1)
  const again = ready()
  foe(again, 1, 'grunt', 0, 5)
  again.addFoe(again.fields[1], 'meteor', { x: 0.7, y: 5, v: 0, hp: 3 })
  const back = run(again, 0.8, none(), press({ attack: true }))
  assert.ok(back.some((e) => e.type === 'send' && e.id === 1 && e.kind === 'meteor' && e.gen === 1))
})

test('快被打中才翻滾是完美翻滾，太早翻滾不算', () => {
  for (const [gap, n] of [[0.4, 1], [0.75, 0]]) {
    const sim = ready()
    const p = sim.players[0]
    p.invul = 0
    sim.addBullet(sim.fields[0], p.x, p.y + gap, 0, -3)
    sim.addBullet(sim.fields[0], p.x + 1.5, p.y, 0, 0)
    const ev = run(sim, 0.2, press({ skillPress: true }))
    assert.equal(ev.filter((e) => e.type === 'perfect').length, n)
    assert.equal(p.stats.perfect, n)
    assert.equal(ev.filter((e) => e.type === 'send' && e.kind === 'comet').length, n * 2)
    assert.equal(p.hp, RULES.hp)
  }
})

test('進入驟死時，血量領先的人多一點生命', () => {
  for (const [hp, want] of [[[4, 1], [2, 1]], [[1, 3], [1, 2]], [[3, 3], [1, 1]]]) {
    const sim = ready()
    sim.players.forEach((p, i) => { p.hp = hp[i] })
    sim.left = DT / 2
    run(sim, DT)
    assert.deepEqual(sim.players.map((p) => p.hp), want)
  }
})

test('中彈只扣一點，之後短暫無敵', () => {
  const sim = ready()
  const p = sim.players[0]
  p.invul = 0
  for (let i = 0; i < 5; i += 1) sim.addBullet(sim.fields[0], p.x, p.y + 0.5 + i * 3, 0, -5)
  run(sim, 1)
  assert.equal(p.hp, RULES.hp - 1)
})

test('母艦被擊破會回到原主人那邊，但只來回一次', () => {
  const sim = ready()
  sim.players[0].gauge = BOSS.cost
  run(sim, 4, press({ powerPress: true }))
  const boss = sim.fields[1].foes.find((e) => e.kind === 'boss')
  assert.ok(boss)
  sim.players.forEach((p) => { p.invul = 99 })
  boss.hp = 1
  sim.players[1].x = boss.x
  let ev = run(sim, 1.5, none(), press({ attack: true }))
  assert.ok(ev.some((e) => e.type === 'bossDown' && !e.returned))
  run(sim, 4)
  const again = sim.fields[0].foes.find((e) => e.kind === 'boss')
  assert.ok(again?.returned)
  assert.equal(again.max, KIND.boss.hp * BOSS.back)
  again.hp = 1
  sim.players[0].x = again.x
  ev = run(sim, 2.5, press({ attack: true }))
  assert.ok(ev.some((e) => e.type === 'bossDown' && e.returned))
  assert.equal(sim.transit.length + sim.fields[1].foes.filter((e) => e.kind === 'boss').length, 0)
})

test('兩邊貼著中線都打得到補給機，最後一擊的人拿走', () => {
  for (const id of [0, 1]) {
    const sim = ready()
    sim.supply = { x: 0, y: 6, px: 0, py: 6, r: 0.9, hp: 3, max: 34, t: 0, hurt: 0, share: [0, 0], item: 'power' }
    sim.players[id].x = id ? -HALF : HALF
    const go = press({ attack: true, x: id ? -1 : 1 })
    const ev = run(sim, 0.8, id ? none() : go, id ? go : none())
    assert.equal(ev.find((e) => e.type === 'supply')?.id, id)
    assert.equal(sim.players[id].lv, 2)
    assert.ok(OFFSET > HALF)
  }
})

test('兩邊的敵機編隊左右鏡射、完全相同', () => {
  const sim = ready({ waves: true, seed: 9 })
  run(sim, 6)
  const [a, b] = sim.fields.map((f) => f.foes.filter((e) => !KIND[e.kind].sent))
  assert.ok(a.length > 5)
  assert.equal(a.length, b.length)
  a.forEach((e, i) => { assert.ok(Math.abs(e.x + b[i].x) < 1e-6); assert.equal(e.kind, b[i].kind) })
})

test('同時陣亡算平手，不計勝場並重打一回合', () => {
  const sim = ready()
  sim.players.forEach((p, i) => { p.hp = 1; p.invul = 0; sim.addBullet(sim.fields[i], p.x, p.y + 0.3, 0, -4) })
  const ev = run(sim, 3.2)
  assert.equal(ev.find((e) => e.type === 'roundEnd').winner, -1)
  assert.deepEqual(sim.wins, [0, 0])
  assert.equal(sim.round, 2)
})

test('電腦對打：每場都會分出勝負，不偏袒任何一邊', () => {
  const wins = [0, 0]
  for (let i = 0; i < 24; i += 1) {
    const sim = createSim({ seed: i + 1 })
    const bots = [0, 1].map((id) => createBot(id, { level: 0.4, rnd: createRandom(i * 17 + id * 991 + 3) }))
    for (let n = 0; n < 300 / DT && sim.phase !== 'over'; n += 1) {
      sim.step(bots.map((b) => b(sim)))
      sim.events.length = 0
      if (n % 600 === 0) assert.ok(sim.transit.length < 80 && sim.fields.every((f) => f.foes.length < 150))
    }
    assert.equal(sim.phase, 'over')
    wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 5, wins.join(':'))
})

test('完美翻滾看的是還有多久會中彈，快慢子彈一樣好抓', () => {
  for (const speed of [3, 8]) for (const [wait, n] of [[0.12, 1], [0.24, 0]]) {
    const sim = ready()
    const p = sim.players[0]
    p.invul = 0
    sim.addBullet(sim.fields[0], p.x, p.y + 0.21 + speed * wait, 0, -speed)
    assert.equal(run(sim, DT, press({ skillPress: true })).filter((e) => e.type === 'perfect').length, n, `${speed} ${wait}`)
  }
  // 會從旁邊飛過的子彈不算
  const sim = ready()
  const p = sim.players[0]
  p.invul = 0
  sim.addBullet(sim.fields[0], p.x + 0.55, p.y + 0.5, 0, -3)
  assert.equal(run(sim, DT, press({ skillPress: true })).filter((e) => e.type === 'perfect').length, 0)
})
