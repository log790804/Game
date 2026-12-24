import test from 'node:test'
import assert from 'node:assert/strict'
import { answering, createSim, known, RULES, thinking } from '../src/games/game23/sim.js'
import { chances, CLUES, COUNT, createCase, fits, openSet } from '../src/games/game23/case.js'
import { createBot } from '../src/games/game23/bot.js'
import { cardPos, cellPos, hit, slipPos } from '../src/games/game23/layout.js'
import { createRandom, noInput } from '../src/shared/arcade/core.js'

const none = () => [noInput(), noInput()]
function until(sim, ok, input = none, max = 60000) {
  for (let i = 0; i < max && !ok(); i += 1) sim.step(input())
  assert.ok(ok(), `卡在 ${sim.mode}`)
}
const press = (sim, id, k, aim) => { const l = none(); l[id][`${k}Press`] = true; l[id].aim = aim; sim.step(l) }
const toThink = (seed = 3, round = 0, o = {}) => { const sim = createSim({ seed, ...o }); until(sim, () => thinking(sim) && sim.round === round); return sim }
// 搶答並指定答案，演完為止
function answer(sim, id, at) {
  press(sim, id, 'power')
  until(sim, () => answering(sim))
  assert.equal(sim.turn.by, id)
  sim.players[id].at = at
  press(sim, id, 'power')
  until(sim, () => !['accuse', 'expose'].includes(sim.mode))
}
const lieAt = (sim, lie) => ({ zone: 't', i: sim.case.clues.findIndex((c) => c.lie === lie) })
const wrongOne = (sim) => ({ zone: 's', i: (sim.case.culprit + 1) % COUNT })
const card = (sim, id, name) => press(sim, id, 'play', { zone: 'c', i: sim.players[id].hand.indexOf(name) })

test('每一題都推得出唯一的兇手，假話句數和公布的一樣，而且不會太早就剩一個人', () => {
  for (const [level, lies] of [[1, 2], [1, 3], [2, 3], [3, 3]]) {
    let early = 0
    for (let seed = 1; seed <= 300; seed += 1) {
      const c = createCase(createRandom(seed), { level, lies })
      const at = (n) => openSet({ ...c, clues: c.all.slice(0, n) })
      assert.deepEqual(at(CLUES), [c.culprit])
      assert.equal(c.all.filter((k) => k.lie).length, lies)
      assert.ok(c.all.every((k) => fits(c.list, k, c.culprit) !== k.lie))
      assert.ok(at(4).length >= 5)
      for (const n of [2, 4, 6]) assert.ok(at(n).includes(c.culprit))
      if (at(6).length === 1) early += 1
    }
    assert.ok(early < 40, `${early}`)
  }
})

test('談論其他證詞的證詞，真假會連動', () => {
  let seen = 0
  for (let seed = 1; seed <= 40; seed += 1) {
    const c = createCase(createRandom(seed), { level: 3, lies: 3 })
    c.all.forEach((k, i) => {
      if (k.topic.group !== 'meta') return
      seen += 1
      const other = c.all[k.topic.about - 1]
      assert.ok(k.topic.about <= i)
      for (let n = 0; n < COUNT; n += 1) assert.equal(fits(c.list, k, n), !fits(c.list, other, n) === k.says)
    })
  }
  assert.equal(seen, 40)
})

test('破案讓對手扣血；最後一回合扣得比較少', () => {
  for (const [round, n] of [[0, RULES.early], [RULES.rounds - 1, RULES.late]]) {
    const sim = toThink(3, round)
    answer(sim, 0, { zone: 's', i: sim.case.culprit })
    assert.equal(sim.mode, 'solved')
    assert.deepEqual(sim.players.map((p) => p.hp), [RULES.hp, RULES.hp - n])
    until(sim, () => sim.n === 2)
  }
})

test('答錯不扣血，但這回合剩下的時間和下一回合都不能搶答，之後恢復', () => {
  const sim = toThink(3)
  const at = wrongOne(sim)
  answer(sim, 0, at)
  until(sim, () => thinking(sim))
  assert.equal(sim.players[0].hp, RULES.hp)
  assert.deepEqual(sim.case.cleared, [at.i])
  for (const round of [0, 1]) {
    until(sim, () => thinking(sim) && sim.round === round)
    press(sim, 0, 'power')
    assert.ok(thinking(sim), `第 ${round + 1} 回合不該能搶答`)
  }
  until(sim, () => thinking(sim) && sim.round === 2)
  press(sim, 0, 'power')
  assert.equal(sim.mode, 'buzz')
})

test('最後一回合答錯，懲罰會帶到下一案的第一回合', () => {
  const sim = toThink(4, RULES.rounds - 1)
  answer(sim, 1, wrongOne(sim))
  until(sim, () => sim.n === 2 && thinking(sim))
  assert.equal(sim.players[1].lock, 1)
  until(sim, () => sim.round === 1 && thinking(sim))
  assert.equal(sim.players[1].lock, 0)
})

test('搶到卻沒有作答也算答錯；別人作答時不能搶', () => {
  const sim = toThink(5)
  press(sim, 1, 'power')
  until(sim, () => answering(sim))
  press(sim, 0, 'power')
  assert.equal(sim.turn.by, 1)
  until(sim, () => thinking(sim))
  assert.deepEqual(sim.players.map((p) => p.lock), [0, 2])
})

test('指出假話讓對手扣一滴，每案一次；指錯就少一回合', () => {
  const sim = toThink(9, 2)
  answer(sim, 0, lieAt(sim, true))
  until(sim, () => thinking(sim))
  assert.equal(sim.players[1].hp, RULES.hp - RULES.lie)
  assert.ok(sim.players[0].exposed)
  answer(sim, 1, lieAt(sim, false))
  until(sim, () => thinking(sim))
  assert.equal(sim.players[1].lock, 2)
  assert.equal(sim.players[0].hp, RULES.hp)
})

test('優先牌：平常有更久可以想；對手剛搶答時可以插隊，答錯才輪回對手', () => {
  const a = toThink(6)
  card(a, 0, 'first')
  until(a, () => answering(a))
  assert.equal(a.left, RULES.first)
  assert.ok(!a.players[0].hand.includes('first'))

  const sim = toThink(6)
  press(sim, 1, 'power')
  card(sim, 0, 'first')
  assert.deepEqual([sim.turn.by, sim.turn.after], [0, 1])
  until(sim, () => answering(sim))
  sim.players[0].at = wrongOne(sim)
  press(sim, 0, 'power')
  until(sim, () => answering(sim))
  assert.equal(sim.turn.by, 1)
  assert.equal(sim.players[0].lock, 2)
  sim.players[1].at = { zone: 's', i: sim.case.culprit }
  press(sim, 1, 'power')
  until(sim, () => sim.mode === 'solved')
})

test('不能搶答的人也不能用優先牌', () => {
  const sim = toThink(6)
  answer(sim, 0, wrongOne(sim))
  until(sim, () => thinking(sim))
  card(sim, 0, 'first')
  assert.ok(thinking(sim) && sim.players[0].hand.includes('first'))
})

test('激將逼對手作答，答不出來就少一回合；對手被罰時不能用', () => {
  const sim = toThink(7)
  card(sim, 0, 'dare')
  until(sim, () => answering(sim))
  assert.equal(sim.turn.by, 1)
  until(sim, () => thinking(sim))
  assert.equal(sim.players[1].lock, 2)
  assert.equal(sim.players[0].stats.dared, 1)
  const other = toThink(7)
  other.players[1].lock = 1
  card(other, 0, 'dare')
  assert.ok(other.players[0].hand.includes('dare'))
})

test('查證公布一句的真假；游標不在證詞上時先選一句，選別處就收回', () => {
  const sim = toThink(8, 1)
  card(sim, 0, 'check')
  assert.ok(sim.players[0].armed && thinking(sim))
  press(sim, 0, 'power')
  assert.ok(!sim.players[0].armed && thinking(sim))
  card(sim, 0, 'check')
  press(sim, 0, 'power', { zone: 't', i: 2 })
  assert.equal(sim.mode, 'check')
  until(sim, () => thinking(sim))
  assert.ok(sim.case.clues[2].open)
  assert.equal(known(sim).clues[2].lie, sim.case.clues[2].lie)
  assert.ok(known(sim).clues.every((c, i) => i === 2 || c.lie === null))
})

test('點一下換牌，按住出牌', () => {
  const sim = toThink(8)
  const hold = (n) => { for (let i = 0; i < n; i += 1) { const l = none(); l[0].skip = true; l[0].skipPress = !i; sim.step(l) } sim.step(none()) }
  hold(4)
  assert.equal(sim.players[0].card, 1)
  assert.equal(sim.players[0].hand.length, 3)
  hold(60)
  assert.equal(sim.mode, 'buzz')
  assert.equal(sim.turn.kind, 'dare')
})

test('兩位玩家的游標都能走到兩側的證詞', () => {
  const sim = toThink(3, 3)
  for (const id of [0, 1]) for (const [d, side] of [['left', 0], ['right', 1]]) {
    for (let i = 0; i < 9; i += 1) press(sim, id, d)
    assert.equal(sim.players[id].at.zone, 't')
    assert.equal(sim.players[id].at.i % 2, side)
  }
})

test('公開資訊算出的機率不會排除兇手', () => {
  for (let seed = 1; seed < 40; seed += 1) for (const round of [0, 2, 3]) {
    const sim = toThink(seed, round)
    assert.ok(chances(known(sim))[sim.case.culprit] > 0)
  }
})

test('三種難度的電腦都能把比賽打完，左右兩邊大致公平', () => {
  for (const grade of ['easy', 'normal', 'hard']) {
    const wins = [0, 0]
    for (let g = 1; g <= 60; g += 1) {
      const sim = createSim({ seed: g * 31, solo: true, grade })
      const bots = [0, 1].map((i) => createBot(i, { rnd: createRandom(g * 7 + i * 1000) }))
      until(sim, () => sim.phase === 'over', () => { sim.events = []; return bots.map((b) => b(sim)) }, 120 * 2000)
      if (sim.winner >= 0) wins[sim.winner] += 1
    }
    assert.ok(Math.min(...wins) >= 15, `${grade} ${wins}`)
  }
})

test('沒有人操作也會結束', () => {
  const sim = createSim({ seed: 2 })
  until(sim, () => sim.phase === 'over', none, 120 * 1500)
  assert.equal(sim.winner, -1)
})

test('點擊位置對得上嫌疑人、證詞與技能牌', () => {
  for (let i = 0; i < COUNT; i += 1) assert.deepEqual(hit(...cellPos(i)), { zone: 's', i })
  for (let i = 0; i < CLUES; i += 1) assert.deepEqual(hit(...slipPos(i)), { zone: 't', i })
  for (const n of [1, 2, 3]) for (let i = 0; i < n; i += 1) assert.deepEqual(hit(...cardPos(0, i, n), n), { zone: 'c', i })
})
