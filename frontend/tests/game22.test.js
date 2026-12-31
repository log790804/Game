import test from 'node:test'
import assert from 'node:assert/strict'
import { boxOf, createDecoy, createPuzzle, moveDiff, pictureOf, SCENE_KEYS } from '../src/games/game22/puzzle.js'
import { CARDS, createSim, RULES, TWISTS } from '../src/games/game22/sim.js'
import { createBot } from '../src/games/game22/bot.js'
import { createRandom, DT, noInput } from '../src/shared/arcade/core.js'

const run = (sim, seconds, a = {}, b = {}) => { const log = []; for (let t = 0; t < seconds; t += DT) { sim.step([{ ...noInput(), ...a }, { ...noInput(), ...b }]); log.push(...sim.events.splice(0)) } return log }
const tap = (sim, id, extra) => { const list = [noInput(), noInput()]; Object.assign(list[id], extra); sim.step(list); return sim.events.splice(0) }
const hunting = (o) => { const sim = createSim({ seed: 5, ...o }); while (sim.mode !== 'hunt') run(sim, DT); sim.events.length = 0; return sim }
const find = (sim, id) => { const d = sim.puzzle.diffs.find((q) => q.by < 0); const e = tap(sim, id, { aim: { x: d.x, y: d.y }, attackPress: true }); while (sim.freeze > 0) run(sim, DT); return e }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

test('每個場景與難度都出得了題：剛好九處不同、彼此分開、道具不重疊', () => {
  const kinds = {}
  for (const key of SCENE_KEYS) for (let round = 0; round < 5; round += 1) for (let seed = 0; seed < 25; seed += 1) {
    const q = createPuzzle(createRandom(seed * 31 + round), key, round)
    const [a, b] = [pictureOf(q, 0), pictureOf(q, 1)]
    const changed = a.map((o, i) => (same(o.s, b[i].s) ? -1 : i)).filter((i) => i >= 0)
    assert.deepEqual(changed, q.diffs.map((d) => d.i).sort((x, y) => x - y))
    assert.equal(changed.length, RULES.diffs)
    q.diffs.forEach((d, i) => { kinds[d.kind] = (kinds[d.kind] ?? 0) + 1; q.diffs.slice(i + 1).forEach((e) => assert.ok(Math.hypot(d.x - e.x, d.y - e.y) >= 58)) })
    for (const pic of [a, b]) {
      const boxes = pic.filter((o) => o.s).map((o) => boxOf(o.slot, o.s))
      boxes.forEach((m, i) => boxes.slice(i + 1).forEach((n) => assert.ok(!(m[0] < n[0] + n[2] && n[0] < m[0] + m[2] && m[1] < n[1] + n[3] && n[1] < m[1] + m[3]), `${key} ${seed} 道具重疊`)))
    }
  }
  for (const k of ['gone', 'swap', 'color', 'shape', 'flip', 'move']) assert.ok(kinds[k] > 20, `${k} 太少：${kinds[k]}`)
})

test('假的不同只改一件原本相同的東西', () => {
  for (let seed = 0; seed < 60; seed += 1) {
    const rnd = createRandom(seed)
    const q = createPuzzle(rnd, SCENE_KEYS[seed % 6], seed % 5)
    const d = createDecoy(rnd, q)
    if (!d) continue
    assert.ok(q.diffs.every((o) => o.i !== d.i))
    assert.ok(!same(pictureOf(q, 1, d)[d.i].s, pictureOf(q, 1)[d.i].s))
    assert.ok(same(pictureOf(q, 0, d), pictureOf(q, 0)))
  }
})

test('先找到的人搶走，另一人晚一點點同一處不得分也不受罰', () => {
  const sim = hunting()
  const d = sim.puzzle.diffs[0]
  assert.ok(tap(sim, 0, { aim: { x: d.x, y: d.y }, attackPress: true }).some((e) => e.type === 'find' && e.id === 0))
  run(sim, RULES.near + 0.1)
  assert.deepEqual(tap(sim, 1, { aim: { x: d.x, y: d.y }, attackPress: true }).map((e) => e.type), ['again'])
  assert.equal(sim.players[1].stun, 0)
  assert.equal(sim.players[0].cards.length, 1)
})

test('點錯會暫停，暫停時不能移動或圈選，時間到就恢復', () => {
  const sim = hunting()
  const p = sim.players[0]
  tap(sim, 0, { aim: { x: 0, y: 0 }, attackPress: true })
  assert.ok(p.stun > 1)
  run(sim, 0.5, { x: 1 })
  assert.equal(p.x, 0)
  run(sim, 2)
  run(sim, 0.5, { x: 1 })
  assert.ok(p.x > 50)
})

test('找到五處拿下一張圖，拿下三張獲勝；輸的人下一張先拿到卡', () => {
  const sim = hunting()
  for (let n = 0; n < RULES.wins; n += 1) {
    while (sim.mode !== 'hunt') run(sim, DT)
    if (n) assert.ok(sim.players[1].cards.length >= 1)
    for (let k = 0; k < RULES.need; k += 1) find(sim, 0)
    assert.equal(sim.players[0].wins, n + 1)
  }
  assert.equal(sim.phase, 'over')
  assert.equal(sim.winner, 0)
})

// 打到第一張分出勝負、輪到玩家 2 選規則
const picking = (seed = 5) => { const sim = hunting({ seed }); for (let k = 0; k < RULES.need; k += 1) find(sim, 0); while (sim.mode !== 'pick') run(sim, DT); return sim }
const choose = (sim, twist) => { sim.pick.offers[0] = twist; run(sim, 0.6); return [...tap(sim, sim.pick.id, { y: 1, attackPress: true }), ...run(sim, RULES.brief + RULES.open + 0.1)] }

test('輸的人從兩條規則裡選，沒選也會自動決定；同一場規則不重複', () => {
  const sim = picking()
  assert.equal(sim.pick.id, 1)
  assert.notEqual(sim.pick.offers[0], sim.pick.offers[1])
  run(sim, 0.6)
  tap(sim, 0, { y: -1, attackPress: true })
  assert.equal(sim.mode, 'pick') // 贏的人不能替他選
  run(sim, DT, {}, { y: -1 })
  assert.equal(sim.pick.at, 1)
  const want = sim.pick.offers[1]
  assert.ok(tap(sim, 1, { attackPress: true }).some((e) => e.type === 'picked' && e.twist === want))
  assert.ok(sim.players[1].cards.length >= 1)
  for (let seed = 0; seed < 12; seed += 1) {
    const s = createSim({ seed })
    const seen = []
    while (s.phase !== 'over') {
      while (s.mode !== 'hunt') { run(s, 0.1); if (s.time > 200) assert.fail('卡住了') }
      if (s.twist) seen.push(s.twist)
      for (let k = 0; s.mode === 'hunt'; k += 1) find(s, s.round % 2)
    }
    assert.equal(seen.length, 4)
    assert.equal(new Set(seen).size, 4)
    assert.ok(s.final)
  }
})

test('特別規則：黃金算兩處、調皮鬼會換地方、干擾大戰一直送卡', () => {
  const gold = picking()
  choose(gold, 'gold')
  assert.equal(gold.puzzle.diffs.filter((d) => d.gold).length, 1)
  const g = gold.puzzle.diffs.find((d) => d.gold)
  tap(gold, 0, { aim: { x: g.x, y: g.y }, attackPress: true })
  assert.equal(gold.players[0].finds, 2)

  const shift = picking()
  choose(shift, 'shift')
  const before = shift.puzzle.diffs.map((d) => d.i)
  assert.ok(run(shift, RULES.run + 0.1).some((e) => e.type === 'shift'))
  assert.equal(shift.puzzle.diffs.filter((d, k) => d.i !== before[k]).length, 1)
  assert.equal(new Set(shift.puzzle.diffs.map((d) => d.i)).size, RULES.diffs)

  const party = picking()
  choose(party, 'party')
  party.players.forEach((p) => { assert.equal(p.cards.length, RULES.hold); p.cards = [] })
  assert.ok(run(party, RULES.gift + 0.1).filter((e) => e.type === 'card').length >= 2)
  assert.deepEqual(Object.keys(TWISTS).length, 5)
})

test('調皮鬼換很多次之後，圖上還是剛好那幾處不同', () => {
  for (const key of SCENE_KEYS) for (let seed = 0; seed < 15; seed += 1) {
    const rnd = createRandom(seed)
    const q = createPuzzle(rnd, key, seed % 5)
    for (let n = 0; n < 12; n += 1) moveDiff(rnd, q, Math.floor(rnd() * RULES.diffs))
    const [a, b] = [pictureOf(q, 0), pictureOf(q, 1)]
    assert.deepEqual(a.map((o, i) => (same(o.s, b[i].s) ? -1 : i)).filter((i) => i >= 0), q.diffs.map((d) => d.i).sort((x, y) => x - y))
  }
})

test('幾乎同時圈到同一處會狂按搶答：按得多的人拿走，同分歸先圈到的人', () => {
  for (const hits of [[2, 6], [4, 4]]) {
    const sim = hunting()
    const d = sim.puzzle.diffs[0]
    tap(sim, 0, { aim: { x: d.x, y: d.y }, attackPress: true })
    assert.ok(tap(sim, 1, { aim: { x: d.x, y: d.y }, attackPress: true }).some((e) => e.type === 'duel'))
    for (let i = 0; i < 6; i += 1) { hits.forEach((n, id) => { if (i < n) tap(sim, id, { attackPress: true }) }); run(sim, 0.05) }
    const end = run(sim, RULES.duel).find((e) => e.type === 'duelEnd')
    const w = hits[1] > hits[0] ? 1 : 0
    assert.equal(end.id, w)
    assert.equal(d.by, w)
    assert.deepEqual(sim.players.map((p) => p.finds), w ? [0, 1] : [1, 0])
    assert.equal(sim.mode, 'hunt')
    assert.deepEqual(tap(sim, 1 - w, { aim: { x: d.x, y: d.y }, attackPress: true }).map((e) => e.type), ['again']) // 同一處只能搶一次
  }
})

test('靈光只有自己看得到，光圈裡一定有一處；假的不同出現在出招的人附近', () => {
  const sim = hunting()
  sim.players[0].cards = ['peek']
  tap(sim, 0, { powerPress: true })
  const { peek } = sim.players[0]
  const d = sim.puzzle.diffs[peek.i]
  assert.ok(d.by < 0 && Math.hypot(peek.x - d.x, peek.y - d.y) < peek.r)
  assert.equal(sim.players[1].peek, null)
  run(sim, CARDS.peek.time + 0.1)
  assert.equal(sim.players[0].peek, null)
  const near = [[30, 180], [450, 60]].map(([x, y]) => createDecoy(createRandom(3), sim.puzzle, { x, y }).x)
  assert.ok(near[0] < near[1])
})

test('五種干擾都只影響對手，時間到會恢復；霧可以擦掉', () => {
  for (const card of Object.keys(CARDS).filter((k) => !CARDS[k].self)) {
    const sim = hunting()
    sim.players[0].cards = [card]
    tap(sim, 0, { powerPress: true })
    const log = run(sim, RULES.fly + 0.05)
    assert.ok(log.some((e) => e.type === 'strike' && e.id === 1 && e.card === card))
    assert.ok(sim.players[1].fx[card] > 0 && !sim.players[0].fx[card])
    if (card === 'fog') { const p = sim.players[1]; const n = p.fog.reduce((a, b) => a + b); run(sim, 0.8, {}, { x: -1 }); assert.ok(p.fog.reduce((a, b) => a + b) < n * 0.9) }
    run(sim, CARDS[card].time)
    assert.equal(sim.players[1].fx[card], 0)
    assert.equal(sim.players[1].decoy, null)
  }
})

test('點到假的不同會上當；兩張卡在空中會抵銷', () => {
  const sim = hunting()
  sim.players[0].cards = ['decoy', 'dark']
  tap(sim, 0, { powerPress: true })
  run(sim, RULES.fly + 0.05)
  const d = sim.players[1].decoy
  assert.ok(tap(sim, 1, { aim: { x: d.x, y: d.y }, attackPress: true }).some((e) => e.type === 'miss' && e.fooled))
  sim.players[1].cards = ['fog']
  tap(sim, 0, { powerPress: true })
  assert.ok(tap(sim, 1, { powerPress: true }).some((e) => e.type === 'clash'))
  assert.ok(!run(sim, 1).some((e) => e.type === 'strike'))
})

test('太久沒人找到時，提示光圈會縮到一處還沒被找到的不同', () => {
  const sim = hunting()
  const log = run(sim, RULES.hintAfter + RULES.hintFor + 0.5)
  assert.ok(log.some((e) => e.type === 'hint'))
  const d = sim.puzzle.diffs[sim.hint.i]
  assert.ok(d.by < 0 && Math.hypot(sim.hint.x - d.x, sim.hint.y - d.y) < sim.hint.r)
})

test('兩個電腦對打：一定分得出勝負，長度合理，兩邊機會相當', () => {
  let left = 0
  let time = 0
  const n = 24
  for (let seed = 0; seed < n; seed += 1) {
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.6, seed: seed * 2 + i }))
    while (sim.phase !== 'over' && sim.time < 1500) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    left += sim.winner === 0
    time += sim.time
  }
  assert.ok(left > n * 0.2 && left < n * 0.8, `玩家 1 贏 ${left} / ${n}`)
  assert.ok(time / n > 200 && time / n < 450, `平均 ${Math.round(time / n)} 秒`)
  console.log(`平均 ${Math.round(time / n)} 秒，玩家 1 贏 ${left}/${n}`)
})
