import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, ECONOMY, FIELD, frontFoe, GROUPS, incomeOf, KIND, MATCH, matchup, PHASES, TOWER, TROOPS, ULT, versus, whyNot } from '../src/games/game24/sim.js'
import { createBot } from '../src/games/game24/bot.js'
import { BOTTOM, hit, orderOf, slots, WIDE } from '../src/games/game24/layout.js'
import { DT, noInput } from '../src/shared/arcade/core.js'

const SLOT = Object.fromEntries(TROOPS.map((t, i) => [t.id, i]))
const idle = () => noInput()
function fight(o = {}) {
  const sim = createSim({ seed: 3, ...o })
  sim.phase = 'fight'
  return sim
}
function run(sim, seconds, a = idle(), b = idle()) {
  const log = []
  for (let i = 0; i < Math.round(seconds / DT) && sim.phase !== 'over'; i += 1) {
    sim.step([a, b])
    log.push(...sim.events)
    sim.events = []
  }
  return log
}
// 直接把兵放到指定位置
function put(sim, id, kind, x) {
  const p = sim.players[id]
  const { money } = p
  p.money = ECONOMY.max
  p.cds[kind] = 0
  assert.ok(sim.order(id, { deploy: SLOT[kind] }))
  p.money = money
  const u = sim.units.at(-1)
  u.x = u.px = x
  return u
}
// 塔打不到中間，兩隻兵單挑看誰贏
function duel(a, b) {
  const sim = fight()
  sim.sky.id = PHASES.list.find((p) => !p.boost.includes(a) && !p.boost.includes(b)).id
  sim.sky.left = 1e9
  const list = [put(sim, 0, a, 12.8), put(sim, 1, b, 13.4)]
  for (let i = 0; i < 40 / DT; i += 1) {
    sim.update([idle(), idle()])
    sim.players.forEach((p) => { p.reload = 9 })
    if (list.some((u) => u.hp <= 0)) break
  }
  return list.map((u) => Math.max(0, u.hp) / u.max)
}

test('七種兵：石頭、剪刀、布各兩種，珍奶沒有屬性，互剋繞成一圈', () => {
  assert.equal(TROOPS.length, 7)
  for (const g of ['rock', 'scissors', 'paper']) {
    assert.equal(TROOPS.filter((t) => t.group === g).length, 2)
    assert.ok(versus(g, GROUPS[g].beats) > 1)
    assert.ok(versus(GROUPS[g].beats, g) < 1)
    assert.equal(versus(g, g), 1)
    assert.equal(versus('none', g), 1)
    assert.equal(versus(g, 'none'), 1)
  }
})

test('剋制的一方單挑會贏，而且能打到會飛的', () => {
  for (const [a, b] of [['ball', 'squid'], ['tofu', 'ball'], ['squid', 'cloud'], ['cloud', 'ball'], ['dog', 'cloud'], ['egg', 'dog']]) {
    const [mine, foe] = duel(a, b)
    assert.ok(a === 'tofu' ? foe < 0.2 : mine > foe, `${a} 對 ${b}：${mine.toFixed(2)}、${foe.toFixed(2)}`)
  }
})

test('地面近戰碰不到棉花糖', () => {
  const [ball, cloud] = duel('ball', 'cloud')
  assert.equal(cloud, 1)
  assert.ok(ball < 1)
})

test('擊敗士兵可以拿賞金，被塔打倒只給一半，自己爆掉沒有賞金', () => {
  const sim = fight()
  sim.sky.left = 1e9
  const foe = put(sim, 1, 'squid', 13)
  foe.hp = 1
  put(sim, 0, 'ball', 12.6)
  const die = run(sim, 1).find((e) => e.type === 'die')
  assert.equal(die.pay, KIND.squid.bounty)
  assert.equal(sim.players[0].stats.bounty, KIND.squid.bounty)
  const other = fight()
  put(other, 1, 'egg', 6).hp = 1
  assert.equal(run(other, 2).find((e) => e.type === 'die').pay, Math.round(KIND.egg.bounty * ECONOMY.bountyTower))
  const boom = fight()
  put(boom, 0, 'tofu', 12.8)
  put(boom, 1, 'egg', 13.2)
  const log = run(boom, 1)
  assert.ok(log.some((e) => e.type === 'boom'))
  assert.ok(!log.some((e) => e.type === 'die' && e.kind === 'tofu'))
  assert.equal(boom.players[1].stats.bounty, 0)
})

test('錢要自己分配：出兵、升塔、升生意都會扣錢，不夠就做不到', () => {
  const sim = fight()
  const [p] = sim.players
  assert.equal(whyNot(sim, p, { upgrade: 'income' }), 'money')
  assert.equal(sim.order(0, { upgrade: 'income' }), false)
  p.money = 300
  assert.ok(sim.order(0, { upgrade: 'income' }))
  assert.equal(p.money, 300 - ECONOMY.income[1].cost)
  assert.equal(incomeOf(sim, p), ECONOMY.income[1].income)
  assert.ok(sim.order(0, { deploy: SLOT.ball }))
  assert.equal(whyNot(sim, p, { deploy: SLOT.ball }), 'cd')
  p.money = 0
  run(sim, 2)
  assert.ok(Math.abs(p.money - ECONOMY.income[1].income * 2) < 0.2)
  p.money = 499.9
  run(sim, 1)
  assert.equal(p.money, ECONOMY.max)
})

test('同時最多 12 個兵', () => {
  const sim = fight()
  for (let i = 0; i < FIELD.maxTroops; i += 1) put(sim, 0, 'ball', 4)
  sim.players[0].money = 500
  sim.players[0].cds.ball = 0
  assert.equal(whyNot(sim, sim.players[0], { deploy: SLOT.ball }), 'full')
})

test('升塔：血量補上差額、新兵變強、大招冷卻縮短，施工時不會攻擊', () => {
  const sim = fight()
  const [p] = sim.players
  p.money = 500
  p.hp -= 200
  const ult = p.ult
  sim.order(0, { upgrade: 'tower' })
  assert.equal(p.hpMax, TOWER.levels[1].hp)
  assert.equal(p.hp, TOWER.levels[1].hp - 200)
  assert.equal(p.ult, ult - (ULT.cd[0] - ULT.cd[1]))
  assert.ok(put(sim, 0, 'egg', 4).max > KIND.egg.hp)
  sim.units = []
  put(sim, 1, 'egg', 5)
  assert.ok(!run(sim, TOWER.upgradeTime - 0.2).some((e) => e.type === 'towerShot'))
  assert.ok(run(sim, 1).some((e) => e.type === 'towerShot'))
})

test('升級要按住一下，放開才能再升', () => {
  const sim = fight()
  const [p] = sim.players
  p.money = 500
  run(sim, ECONOMY.holdUpgrade * 0.6, { ...idle(), down: true })
  run(sim, 0.1)
  assert.equal(p.incomeLv, 0)
  run(sim, 1.5, { ...idle(), down: true })
  assert.equal(p.incomeLv, 1)
})

test('潑湯：先有預備時間，再把敵人沖走，不傷自己人和塔', () => {
  const sim = fight()
  sim.sky.left = 1e9
  const foe = put(sim, 1, 'egg', 12)
  const mine = put(sim, 0, 'egg', 6)
  assert.equal(sim.order(0, { ult: 'soup' }), false)
  sim.players[0].ult = 0
  assert.ok(sim.order(0, { ult: 'soup' }))
  assert.equal(whyNot(sim, sim.players[0], { ult: 'treat' }), 'ult', '兩個大招共用冷卻')
  run(sim, ULT.soup.telegraph - 0.05)
  assert.equal(foe.hp, foe.max)
  const x = foe.x
  run(sim, 1.2)
  assert.equal(foe.hp, foe.max - ULT.soup.dmg[0])
  assert.ok(foe.x > x + 0.5)
  assert.equal(mine.hp, mine.max)
  assert.equal(sim.players[1].hp, sim.players[1].hpMax)
})

test('請客：補血、傷害減半，而且不會被湯沖走', () => {
  const sim = fight()
  sim.sky.left = 1e9
  const u = put(sim, 1, 'egg', 12)
  u.hp = u.max * 0.5
  sim.players.forEach((p) => { p.ult = 0 })
  sim.order(0, { ult: 'soup' })
  sim.order(1, { ult: 'treat' })
  run(sim, 1)
  assert.ok(Math.abs(u.hp - u.max * (0.5 + ULT.treat.heal[0])) < 1)
  const { hp } = u
  const log = run(sim, 1.2)
  assert.ok(log.some((e) => e.type === 'block'))
  assert.ok(!log.some((e) => e.type === 'knock'))
  assert.equal(u.hp, hp - ULT.soup.dmg[0] * ULT.treat.dmgTaken)
})

test('天色隨機輪流、不會連續相同，換之前會先預告；變強的兵傷害比較高', () => {
  for (const p of PHASES.list) assert.equal(p.boost.length, 2)
  for (const t of TROOPS) assert.ok(PHASES.list.some((p) => p.boost.includes(t.id)), t.name)
  const times = new Set()
  for (let seed = 1; seed < 20; seed += 1) {
    const sim = fight({ seed })
    times.add(sim.sky.left.toFixed(2))
    let last = sim.sky.id
    let warned = -1
    let n = 0
    for (let i = 0; i < 200 / DT; i += 1) {
      sim.step([idle(), idle()])
      for (const e of sim.events) {
        if (e.type === 'warn') { warned = sim.time; assert.equal(e.next, sim.sky.next) }
        if (e.type === 'sky') { assert.notEqual(e.id, last); assert.ok(Math.abs(sim.time - warned - PHASES.warn) < 0.05); last = e.id; n += 1 }
      }
      sim.events = []
    }
    assert.ok(n >= 5 && n <= 9)
  }
  assert.ok(times.size > 15)
  const dmg = (sky) => { const sim = fight(); sim.sky.id = sky; sim.sky.left = 1e9; const e = put(sim, 1, 'egg', 13.2); put(sim, 0, 'ball', 12.8); run(sim, 0.4); return e.max - e.hp }
  assert.ok(Math.abs(dmg('day') / dmg('night') - PHASES.boost.dmg) < 1e-6)
})

test('塔倒了就分出勝負；時間到比剩餘血量', () => {
  const sim = fight()
  sim.players[1].hp = 5
  put(sim, 0, 'dog', 21.8)
  const log = run(sim, 4)
  assert.ok(log.some((e) => e.type === 'fall' && e.id === 1))
  assert.equal(sim.winner, 0)
  const late = fight()
  late.players[0].hp -= 200
  late.left = 0.02
  run(late, 1)
  assert.equal(late.winner, 1)
  const even = fight()
  even.left = 0.02
  run(even, 1)
  assert.equal(even.winner, -1)
})

test('兩邊完全對稱：同樣的操作不會有一邊佔便宜', () => {
  const sim = fight()
  const order = ['egg', 'squid', 'ball', 'dog', 'cloud', 'tea', 'tofu']
  for (let i = 0; i < 100 / DT && sim.phase !== 'over'; i += 1) {
    const o = i % 240 === 0 ? { deploy: SLOT[order[(i / 240) % 7]] } : null
    sim.step([{ ...idle(), order: o }, { ...idle(), order: o }])
    sim.events = []
  }
  assert.ok(Math.abs(sim.players[0].hp - sim.players[1].hp) < 1e-6)
  assert.ok(Math.abs(sim.players[0].money - sim.players[1].money) < 1e-6)
})

test('電腦打得完一場、會出兵也會用大招，而且不會多拿錢', () => {
  let ults = 0
  for (let seed = 1; seed <= 6; seed += 1) {
    const rnd = createSim({ seed: seed + 50 }).rnd
    const sim = createSim({ seed })
    const bots = [0, 1].map((id) => createBot(id, { level: 0.6, rnd }))
    run2(sim, bots)
    assert.equal(sim.phase, 'over')
    assert.ok(sim.time < MATCH.limit + 4)
    for (const p of sim.players) {
      assert.ok(Object.keys(p.stats.kinds).length >= 4)
      ults += p.stats.soups + p.stats.treats
    }
  }
  assert.ok(ults >= 12)
})
function run2(sim, bots) {
  for (let i = 0; i < 230 / DT && sim.phase !== 'over'; i += 1) {
    sim.step(bots.map((b) => b(sim)))
    sim.events = []
    for (const p of sim.players) assert.ok(p.money >= 0 && p.money <= ECONOMY.max + 1e-6)
  }
}

test('版面：格子不重疊也不超出畫面，單人每一格都點得到', () => {
  for (const list of [[...slots(0, false), ...slots(1, false)], slots(0, true)]) {
    assert.equal(list.filter((r) => r.kind === 'card').length % 7, 0)
    list.forEach((a, i) => {
      assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= WIDE && a.y - a.h / 2 >= BOTTOM, `${a.kind}`)
      list.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, `${a.kind} ${b.kind}`))
    })
  }
  const orders = slots(0, true).filter((r) => r.kind !== 'money').map((r) => { assert.equal(hit(r.x, r.y), r); return JSON.stringify(orderOf(r)) })
  assert.equal(new Set(orders).size, 11)
  assert.equal(hit(500, 100), null)
})

test('卡片提示：最前面的敵人是最靠近自己塔的那隻，剋與打不到都標得對', () => {
  const at = (side, kind, x) => ({ side, x, t: KIND[kind] })
  const sim = { units: [at(1, 'ball', 18), at(1, 'cloud', 9), at(0, 'egg', 5)] }
  assert.equal(frontFoe(sim, 0).t.id, 'cloud')
  assert.equal(frontFoe(sim, 1).t.id, 'egg')
  assert.equal(frontFoe({ units: [] }, 0), null)
  const mark = (foe) => TROOPS.map((t) => matchup(t, KIND[foe]))
  assert.deepEqual(mark('cloud'), [-1, -1, 1, 1, -1, 0, 0])
  assert.deepEqual(mark('egg'), [0, 0, -1, -1, 1, 1, 0])
  assert.deepEqual(mark('tea'), [0, 0, 0, 0, 0, 0, 0])
})
