import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, known, RULES, thinking } from '../src/games/game23/sim.js'
import { closeCase, COUNT, createCase, fits, openSet, TOPICS, truthText } from '../src/games/game23/case.js'
import { belief, createBot } from '../src/games/game23/bot.js'
import { cellPos, hit, slipPos } from '../src/games/game23/layout.js'
import { createRandom, noInput } from '../src/shared/arcade/core.js'

const none = () => [noInput(), noInput()]
function until(sim, ok, input = none, max = 40000) {
  for (let i = 0; i < max && !ok(); i += 1) sim.step(input())
  assert.ok(ok(), `卡在 ${sim.mode}`)
}
const press = (sim, id, k) => { const l = none(); l[id][`${k}Press`] = true; sim.step(l) }
const holdPower = (sim, id) => { sim.step(none()); for (let i = 0; i < 100 && thinking(sim); i += 1) { const l = none(); l[id].power = true; sim.step(l) } }
const toThink = (seed = 3) => { const sim = createSim({ seed }); until(sim, () => sim.mode === 'think'); return sim }

test('不管兩人怎麼說謊，測謊後公開資訊一定只剩兇手一人', () => {
  for (let seed = 1; seed <= 1500; seed += 1) {
    const rnd = createRandom(seed)
    const c = createCase(rnd)
    const level = 1 + (seed % 3)
    const pool = TOPICS.filter((t) => t.level <= level)
    for (const side of c.clues) for (let k = 0; k < 4; k += 1) {
      const topic = pool[Math.floor(rnd() * pool.length)]
      const lie = rnd() < (seed % 5) / 4
      side.push({ topic, lie, says: topic.test(c.list, c.culprit) !== lie, open: false })
    }
    c.counted = true
    closeCase(c, level)
    assert.deepEqual(openSet(c), [c.culprit])
    assert.ok(c.facts.every((f) => fits(c.list, f, c.culprit)))
  }
})

test('真正的兇手永遠符合每位玩家知道的資訊', () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const sim = createSim({ seed })
    let n = 0
    until(sim, () => sim.mode === 'final', () => { n += 1; const l = none(); if (n % 90 === 0) { l[0].powerPress = seed % 2 === 0; l[1].attackPress = true } return l })
    for (const me of [0, 1, -1]) assert.ok(openSet(sim.case, me).includes(sim.case.culprit))
    for (const me of [0, 1]) assert.ok(belief(known(sim, me))[sim.case.culprit] > 0)
  }
})

test('說假話會反過來說，最後按的才算，沒按就是真話', () => {
  const sim = createSim({ seed: 5 })
  until(sim, () => sim.mode === 'pick')
  press(sim, 0, 'attack')
  press(sim, 0, 'power')
  until(sim, () => sim.mode === 'reveal')
  const [[a], [b]] = sim.case.clues
  assert.ok(a.lie && !b.lie)
  assert.ok(!fits(sim.case.list, a, sim.case.culprit) && fits(sim.case.list, b, sim.case.culprit))
  assert.equal(truthText(a), a.says ? a.topic.no : a.topic.yes)
})

test('暗中選擇時，事件與對手可知的資訊都不洩漏真假', () => {
  const see = (k) => { const sim = createSim({ seed: 5 }); until(sim, () => sim.mode === 'pick'); sim.events = []; press(sim, 0, k); return sim.events.filter((e) => e.type !== 'beat') }
  assert.deepEqual(see('attack'), see('power'))
  const sim = toThink()
  assert.ok(known(sim, 1).theirs.every((c) => c.lie === null))
})

test('指認對了對手扣血並破案；指錯自己扣血、那人清白、暫時不能再指認', () => {
  const sim = toThink()
  const { culprit } = sim.case
  sim.players[0].at = { zone: 's', i: (culprit + 1) % COUNT }
  holdPower(sim, 0)
  until(sim, () => thinking(sim))
  assert.equal(sim.players[0].hp, RULES.hp - RULES.wrong)
  assert.deepEqual(sim.case.cleared, [(culprit + 1) % COUNT])
  sim.players[0].at = { zone: 's', i: culprit }
  holdPower(sim, 0)
  assert.notEqual(sim.mode, 'accuse')
  sim.players[1].at = { zone: 's', i: culprit }
  holdPower(sim, 1)
  until(sim, () => sim.mode === 'solved')
  assert.equal(sim.players[0].hp, RULES.hp - RULES.wrong - RULES.early)
  until(sim, () => sim.n === 2)
})

test('拆穿假話對手扣血，拆錯自己扣血，每案一次', () => {
  for (const lie of [true, false]) {
    const sim = createSim({ seed: 9 })
    until(sim, () => sim.mode === 'pick')
    press(sim, 1, lie ? 'power' : 'attack')
    until(sim, () => sim.mode === 'think')
    sim.players[0].at = { zone: 't', k: 0, i: 0 }
    holdPower(sim, 0)
    until(sim, () => thinking(sim))
    assert.deepEqual(sim.players.map((p) => p.hp), lie ? [RULES.hp, RULES.hp - 1] : [RULES.hp - 1, RULES.hp])
    assert.ok(sim.case.clues[1][0].open && sim.players[0].challenged)
    holdPower(sim, 0)
    assert.notEqual(sim.mode, 'expose')
  }
})

test('三種難度的電腦都能把比賽打完，左右兩邊大致公平', () => {
  for (const grade of ['easy', 'normal', 'hard']) {
    const wins = [0, 0]
    for (let g = 1; g <= 60; g += 1) {
      const sim = createSim({ seed: g * 31, solo: true, grade })
      const bots = [0, 1].map((i) => createBot(i, { rnd: createRandom(g * 7 + i * 1000) }))
      until(sim, () => sim.phase === 'over', () => { sim.events = []; return bots.map((b) => b(sim)) }, 120 * 1500)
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

test('點擊位置對得上嫌疑人與證詞', () => {
  for (let i = 0; i < COUNT; i += 1) assert.deepEqual(hit(...cellPos(i), false), { zone: 's', i })
  assert.deepEqual(hit(...slipPos(1, 2), false), { zone: 't', id: 1, i: 2 })
})
