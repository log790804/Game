import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RULES } from '../src/games/game01/sim.js'
import { createBot } from '../src/games/game01/bot.js'
import { SIZES, RUNES } from '../src/games/game01/runes.js'
import { noInput } from '../src/shared/arcade/core.js'
import { createStepper, STEP } from '../src/shared/arcade/loop.js'

const none = () => [noInput(), noInput()]
function run(sim, seconds, make = none) {
  const log = []
  for (let i = 0; i < seconds * 120; i += 1) {
    sim.step(make(i))
    log.push(...sim.events)
    sim.events = []
  }
  return log
}
function begin(opts) {
  const sim = createSim({ seed: 3, ...opts })
  run(sim, 2.6)
  assert.equal(sim.phase, 'fight')
  return sim
}
const press = (id, key) => (i) => { const a = none(); if (i === 0) a[id][key] = true; return a }
function pick(sim, id, card) { sim.players[id].cur = card.cell; return run(sim, 0.12, press(id, 'attackPress')) }
const twin = (sim, c) => sim.cards.find((o) => o !== c && o.rune === c.rune && o.dark === c.dark)
const byKind = (sim, kind) => sim.cards.find((c) => !c.gone && RUNES[c.rune].kind === kind)
const types = (log) => log.map((e) => e.type)

test('每種盤面都是成對的牌', () => {
  for (const size in SIZES) for (let seed = 1; seed < 30; seed += 1) {
    const sim = createSim({ seed, size })
    assert.equal(sim.cards.length, SIZES[size].cols * SIZES[size].rows)
    for (const c of sim.cards) assert.equal(sim.cards.filter((o) => o.rune === c.rune && o.dark === c.dark).length, 2)
  }
})

test('配對成功會飛出攻擊並扣血，翻錯會蓋回並短暫鎖住', () => {
  const sim = begin()
  const a = byKind(sim, 'attack')
  pick(sim, 0, a)
  assert.equal(sim.players[0].first, a)
  const log = [...pick(sim, 0, twin(sim, a)), ...run(sim, 1.4)]
  assert.ok(types(log).includes('match') && types(log).includes('hit'))
  assert.equal(sim.players[1].hp, 91)
  const b = sim.cards.find((c) => !c.gone)
  pick(sim, 0, b)
  assert.ok(types(pick(sim, 0, sim.cards.find((c) => !c.gone && c.rune !== b.rune))).includes('miss'))
  assert.ok(sim.players[0].lock > 0)
  run(sim, 0.8)
  assert.ok(!sim.isUp(b))
  assert.equal(sim.players[0].lock, 0)
})

test('翻到對手亮著的牌的另一半可以搶走', () => {
  const sim = begin()
  const a = byKind(sim, 'attack')
  pick(sim, 0, a)
  const e = pick(sim, 1, twin(sim, a)).find((x) => x.type === 'match')
  assert.equal(e.id, 1)
  assert.equal(e.steal, true)
  assert.equal(sim.players[0].first, null)
  // 直接翻對手的牌不行
  const b = sim.cards.find((c) => !c.gone)
  pick(sim, 0, b)
  assert.ok(types(pick(sim, 1, b)).includes('deny'))
})

function shotAt(sim, before) {
  const a = byKind(sim, 'attack')
  pick(sim, 0, a)
  pick(sim, 0, twin(sim, a))
  let out = []
  for (let i = 0; i < 400; i += 1) {
    const due = sim.incoming(1)
    const inp = none()
    if (due <= before && !out.pressed) { inp[1].powerPress = true; out.pressed = true }
    sim.step(inp)
    out.push(...types(sim.events))
    sim.events = []
  }
  return out
}
test('格擋只受少量傷害，抓準時機會彈回去', () => {
  let sim = begin()
  assert.ok(shotAt(sim, 0.18).includes('block'))
  assert.equal(sim.players[1].hp, 97)
  sim = begin()
  assert.ok(shotAt(sim, 0.05).includes('parry'))
  assert.equal(sim.players[1].hp, 100)
  assert.equal(sim.players[0].hp, 89)
})

test('能量滿時同時按兩鍵放必殺技，擋不掉', () => {
  const sim = begin()
  sim.players[0].gauge = 100
  const log = run(sim, 3, (i) => { const a = none(); if (i === 0) a[0].attackPress = true; if (i === 4) a[0].powerPress = true; a[1].powerPress = i % 30 === 0; return a })
  assert.ok(types(log).includes('super'))
  assert.ok(!types(log).includes('flip'), '不會誤翻牌')
  assert.equal(sim.players[1].hp, 100 - 6 * 2 - 6)
})

test('輪流模式：點擊翻牌，翻錯或逾時換人', () => {
  const sim = begin({ mode: 'turn' })
  const tap = (cell) => run(sim, 0.1, (i) => { const a = none(); if (i === 0) a[0].taps = [{ cell }]; return a })
  const a = sim.cards[0]
  tap(a.cell)
  assert.equal(sim.players[0].first, a)
  tap(sim.cards.find((c) => c.rune !== a.rune).cell)
  run(sim, 0.8)
  assert.equal(sim.turn, 1)
  tap(a.cell)
  assert.equal(sim.players[1].first, a, '同一支滑鼠自動換成玩家 2')
  run(sim, RULES.turn + 0.2)
  assert.equal(sim.turn, 0)
  assert.equal(sim.players[1].first, null)
})

test('滑鼠在同時搶牌模式屬於設定的玩家，練習時一律是玩家 1', () => {
  for (const [mouse, bot, owner] of [[0, false, 0], [1, false, 1], [1, true, 0]]) {
    const sim = begin({ mouse })
    run(sim, 0.05, (i) => { const a = none(); a[1].bot = bot; if (i === 0) a[0].taps = [{ cell: 5 }]; return a })
    assert.ok(sim.players[owner].first)
    assert.ok(!sim.players[1 - owner].first)
  }
})

test('懸賞牌：先湊成的人打出加倍攻擊，時間到就收走', () => {
  const sim = begin()
  const log = run(sim, RULES.bountyWait + 0.1)
  assert.ok(types(log).includes('bounty'))
  const a = sim.cards.find(sim.wanted)
  sim.players[0].hp = 100
  pick(sim, 0, a)
  const got = pick(sim, 0, twin(sim, a)).find((e) => e.type === 'match')
  assert.equal(got.bounty, true)
  assert.equal(sim.bounty, null)
  assert.ok(sim.shots[0].big && sim.shots[0].dmg >= RULES.bountyMin)
  assert.equal(sim.players[0].stats.bounties, 1)
  const idle = begin()
  assert.ok(types(run(idle, RULES.bountyWait + RULES.bounty + 0.3)).includes('bountyEnd'))
})

test('兩人的法術同時在空中會對撞：強的繼續飛，差不多就抵銷', () => {
  const both = (combo) => {
    const sim = begin()
    sim.players[0].combo = combo
    const [a, b] = sim.cards.filter((c, i, l) => RUNES[c.rune].kind === 'attack' && l.findIndex((o) => o.rune === c.rune) === i)
    const [a2, b2] = [twin(sim, a), twin(sim, b)]
    pick(sim, 0, a); pick(sim, 1, b); pick(sim, 0, a2)
    const log = [...pick(sim, 1, b2), ...run(sim, 2)]
    return { sim, clash: log.find((e) => e.type === 'clash'), hits: log.filter((e) => e.type === 'hit') }
  }
  const even = both(0)
  assert.equal(even.clash.by, -1)
  assert.equal(even.hits.length, 0)
  const strong = both(4)
  assert.equal(strong.clash.by, 0)
  assert.deepEqual(strong.hits.map((h) => h.id), [1])
  assert.ok(strong.sim.players[1].hp > 100 - 9 * 1.8, '只剩下抵銷後的威力')
})

test('體力剩 30 以下觸發一次背水一戰並補能量', () => {
  const sim = begin()
  const hitFor = () => { const a = byKind(sim, 'attack'); pick(sim, 0, a); return [...pick(sim, 0, twin(sim, a)), ...run(sim, 1.4)] }
  sim.players[1].hp = 35
  assert.ok(types(hitFor()).includes('last'))
  assert.ok(sim.players[1].gauge >= RULES.lastGauge)
  assert.ok(!types(hitFor()).includes('last'))
})

test('收走半副牌後整排推移：牌不重疊、不出界，仍然成對', () => {
  for (const size of ['4x4', '6x4', '6x6', '8x8']) {
    const sim = begin({ size, seed: 5 })
    while (sim.cards.filter((c) => !c.gone).length > sim.cards.length / 2) { const a = sim.cards.find((c) => !c.gone); a.gone = twin(sim, a).gone = true }
    const log = run(sim, 40)
    assert.ok(types(log).filter((t) => t === 'shift').length >= 2, size)
    const live = sim.cards.filter((c) => !c.gone)
    assert.equal(new Set(live.map((c) => c.cell)).size, live.length)
    for (const c of live) {
      assert.ok(c.cell >= 0 && c.cell < sim.cards.length)
      if (c.moveT <= 0) assert.deepEqual({ x: c.x, y: c.y }, sim.cellPos(c.cell))
    }
  }
})

test('直式版面只改位置，不影響勝負', () => {
  const play = (tall) => {
    const sim = createSim({ seed: 12 })
    sim.setLayout(tall)
    const bots = [createBot(0), createBot(1)]
    while (sim.phase !== 'over') { sim.step(bots.map((b) => b(sim))); sim.events = [] }
    return [sim.time, sim.players.map((p) => [p.hp, p.stats])]
  }
  assert.deepEqual(play(true), play(false))
})

test('所有盤面與玩法都能打完，雙方勝率接近', () => {
  const wins = [0, 0, 0]
  for (const size in SIZES) for (const mode of ['race', 'turn']) for (let seed = 1; seed <= 12; seed += 1) {
    const sim = createSim({ seed: seed * 77, size, mode })
    const bots = [createBot(0), createBot(1)]
    let n = 0
    while (sim.phase !== 'over' && n < 120 * 900) {
      sim.step(bots.map((b) => b(sim)))
      sim.events = []
      n += 1
      for (const p of sim.players) assert.ok(p.hp >= 0 && p.hp <= 100 && Number.isFinite(p.hp))
    }
    assert.equal(sim.phase, 'over', `${size} ${mode} ${seed}`)
    if (mode === 'race') wins[sim.winner < 0 ? 2 : sim.winner] += 1
    if (seed === 1) console.log(size, mode, (n / 120).toFixed(0), '秒', sim.players.map((p) => `${p.hp}hp ${p.stats.pairs}對 搶${p.stats.steals} 必殺${p.stats.supers}`).join(' / '))
  }
  console.log('勝場', wins)
  assert.ok(Math.abs(wins[0] - wins[1]) < 20)
})

test('30、60、144Hz 的結果完全相同', () => {
  const at = (hz) => {
    const sim = createSim({ seed: 9 })
    const bots = [createBot(0), createBot(1)]
    let steps = 0
    const s = createStepper(STEP, () => { if (steps < 3600) { steps += 1; sim.step(bots.map((b) => b(sim))); sim.events = [] } })
    for (let i = 0; i < hz * 31; i += 1) s.advance(1 / hz)
    assert.equal(steps, 3600)
    return JSON.stringify([sim.left, sim.players.map((p) => [p.hp, p.cur, p.gauge])])
  }
  assert.equal(at(30), at(60))
  assert.equal(at(60), at(144))
})
