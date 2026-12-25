import test from 'node:test'
import assert from 'node:assert/strict'
import { BEASTS, KINDS, ROLE, STAGES, statOf } from '../src/games/game25/beasts.js'
import { createBot } from '../src/games/game25/bot.js'
import { CELLS, createSim, dirOf, FIELD, nextPair, RULES, twinOf } from '../src/games/game25/sim.js'
import { createRandom, noInput } from '../src/shared/arcade/core.js'

const none = () => [noInput(), noInput()]
const run = (sim, sec) => { for (let i = 0; i < sec * 120 && sim.phase !== 'over'; i += 1) sim.step(none()) }
const ready = (seed = 1) => { const sim = createSim({ seed }); while (sim.phase !== 'fight') sim.step(none()); return sim }
const press = (sim, id, k) => { const l = none(); l[id][`${k}Press`] = true; sim.events.length = 0; sim.step(l); return sim.events }
// 清空棋盤，再放上指定的怪獸：[格子, 種類, 階級]
const lay = (p, ...list) => { p.board.fill(null); list.forEach(([i, kind, stage = 1], n) => { p.board[i] = { kind, stage, n: 900 + n, born: 0 } }) }

test('五種怪獸都有四階，攻擊型與防禦型都有，每升一階比兩隻低一階的加起來更強', () => {
  assert.equal(KINDS.length, 5)
  assert.equal(STAGES, 4)
  for (const role of Object.keys(ROLE)) assert.ok(KINDS.some((k) => BEASTS[k].role === role))
  for (const k of KINDS) {
    assert.equal(new Set(BEASTS[k].names).size, STAGES)
    assert.equal(new Set(BEASTS[k].skills).size, STAGES)
    for (let s = 2; s <= STAGES; s += 1) {
      const [a, b] = [statOf(k, s - 1), statOf(k, s)]
      assert.ok(b.hp * b.dmg > a.hp * a.dmg * 4)
    }
  }
})

test('兩人開局的怪獸與之後掉落的順序完全一樣', () => {
  const sim = ready(5)
  const list = (p) => p.board.map((b) => b && `${b.kind}${b.stage}`)
  assert.deepEqual(list(sim.players[0]), list(sim.players[1]))
  run(sim, 6)
  assert.deepEqual(list(sim.players[0]), list(sim.players[1]))
})

test('合成：一樣的兩隻變成高一階，不同種類或不同階級不能合成，四階到頂', () => {
  const sim = ready()
  const p = sim.players[0]
  p.dropT = 99
  lay(p, [7, 'lion'], [14, 'lion'], [0, 'turtle'], [1, 'lion', 2])
  p.at = 7
  assert.ok(press(sim, 0, 'attack').some((e) => e.type === 'merge' && e.stage === 2 && e.from === 14))
  assert.equal(p.board[7].stage, 2)
  assert.equal(p.board[14], null)
  press(sim, 0, 'attack')
  assert.equal(p.board[7].stage, 3)
  assert.equal(p.board.filter(Boolean).length, 2)
  assert.ok(press(sim, 0, 'attack').some((e) => e.type === 'deny' && e.why === 'pair'))
  lay(p, [7, 'bird', 4], [8, 'bird', 4])
  assert.equal(twinOf(p, 7), -1)
  assert.ok(press(sim, 0, 'attack').some((e) => e.type === 'deny' && e.why === 'top'))
})

test('只按合成鍵：選到的沒有伴時，直接合階級最高的那一對；按住會一直合到沒得合', () => {
  const sim = ready()
  const p = sim.players[1]
  p.dropT = 99
  lay(p, [0, 'deer'], [13, 'dragon'], [14, 'dragon'], [3, 'bird', 2], [4, 'bird', 2])
  p.at = 0
  assert.ok(press(sim, 1, 'attack').some((e) => e.type === 'merge' && e.kind === 'bird' && e.stage === 3))
  const hold = none()
  hold[1].attack = true
  for (let i = 0; i < 120; i += 1) sim.step(hold)
  assert.equal(p.board.filter(Boolean).length, 3)
  assert.equal(nextPair(p), null)
})

test('召喚之後游標自動移到剩下最強的一隻，方向鍵會跳過空格', () => {
  const sim = ready()
  const p = sim.players[0]
  p.dropT = 99
  lay(p, [0, 'deer'], [4, 'lion'], [7, 'bird', 2], [14, 'dragon', 3])
  p.at = 14
  press(sim, 0, 'power')
  assert.equal(p.at, 7)
  lay(p, [0, 'deer'], [4, 'lion'], [10, 'turtle'])
  p.at = 0
  press(sim, 0, 'right')
  assert.equal(p.at, 4)
  press(sim, 0, 'right')
  assert.equal(p.at, 0)
  press(sim, 0, 'down')
  assert.equal(p.at, 10)
})

test('拖曳：放到一樣的怪獸上合成在那一格，放到不一樣的上面不會有事；拖到戰場就召喚', () => {
  const sim = ready()
  const p = sim.players[0]
  p.dropT = 99
  lay(p, [0, 'lion'], [9, 'lion'], [5, 'bird'], [6, 'bird'])
  const send = (o) => { const l = none(); Object.assign(l[0], o); sim.step(l) }
  send({ drop: { from: 0, to: 5 } })
  assert.equal(p.board.filter(Boolean).length, 4)
  send({ drop: { from: 0, to: 9 } })
  assert.equal(p.board[9].stage, 2)
  assert.equal(p.board[0], null)
  send({ aim: { i: 6 }, powerPress: true })
  assert.equal(sim.units[0].kind, 'bird')
  assert.equal(p.board[6], null)
})

test('召喚：怪獸離開合成盤，從自己的塔出發走向對面；高階召喚出來就是高階', () => {
  for (const id of [0, 1]) {
    const sim = ready()
    const p = sim.players[id]
    lay(p, [7, 'lion', 3])
    p.at = 7
    press(sim, id, 'power')
    assert.equal(p.board[7], null)
    const [u] = sim.units
    assert.deepEqual([u.id, u.kind, u.stage, u.max], [id, 'lion', 3, statOf('lion', 3).hp])
    const from = u.x
    assert.ok(Math.abs(from) > FIELD.gate - 0.2 && Math.sign(from) === -dirOf(id))
    run(sim, 2)
    assert.ok((u.x - from) * dirOf(id) > 1)
  }
})

test('每種怪獸每一階都會走到對面、放招式並打傷塔', () => {
  for (const kind of KINDS) for (let stage = 1; stage <= STAGES; stage += 1) {
    const sim = ready()
    const u = sim.spawn(0, kind, stage)
    u.hp = u.max = 1e6
    u.x = 3
    let cast = false
    for (let i = 0; i < 120 * 18 && sim.phase === 'fight'; i += 1) { sim.step(none()); cast ||= sim.events.some((e) => e.type === 'skill' && e.stage === stage); sim.events.length = 0 }
    assert.ok(cast, `${kind}${stage} 沒有放招式`)
    assert.ok(sim.players[1].hp < RULES.hp, `${kind}${stage} 沒有打到塔`)
    assert.equal(sim.players[0].hp, RULES.hp)
  }
})

test('棋盤滿了就不再掉怪獸，也不會弄丟已經有的', () => {
  const sim = ready()
  run(sim, 30)
  assert.equal(sim.players[0].board.filter(Boolean).length, CELLS)
  const ids = sim.players[0].board.map((b) => b.n)
  run(sim, 5)
  assert.deepEqual(sim.players[0].board.map((b) => b.n), ids)
})

test('塔每掉三分之一血會怒吼並送一隻二階怪獸；塔倒了就分出勝負', () => {
  const sim = ready()
  lay(sim.players[1], [0, 'lion'])
  sim.players[1].dropT = 999
  const u = sim.spawn(0, 'dragon', 4)
  u.hp = u.max = 1e6
  let rage = 0
  for (let i = 0; i < 120 * 170 && sim.phase === 'fight'; i += 1) { sim.step(none()); rage += sim.events.filter((e) => e.type === 'rage' && e.id === 1).length; sim.events.length = 0 }
  assert.equal(rage, 2)
  assert.equal(sim.players[1].board.filter((b) => b?.stage === 2).length, 2)
  assert.equal(sim.winner, 0)
})

test('電腦對打會分出勝負，看得到四階，而且手快會存的比較常贏', () => {
  let strong = 0
  let kings = 0
  const n = 24
  for (let seed = 1; seed <= n; seed += 1) {
    const rnd = createRandom(seed)
    const sim = createSim({ seed })
    const good = seed % 2
    const bots = [0, 1].map((id) => createBot(id, { level: id === good ? 0.95 : 0.2, rnd }))
    for (let i = 0; i < 120 * 200 && sim.phase !== 'over'; i += 1) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    strong += sim.winner === good
    kings += sim.players.reduce((a, p) => a + p.stats.king, 0)
  }
  assert.ok(strong > n * 0.55, `強的只贏 ${strong}/${n}`)
  assert.ok(kings > n, `四階太少：${kings}`)
})
