import test from 'node:test'
import assert from 'node:assert/strict'
import { createRandom } from '../src/shared/arcade/core.js'
import { createBot } from '../src/games/game27/bot.js'
import { createSim, DIRS, fuseAt, RULES } from '../src/games/game27/sim.js'
import { misspell, PACKS, usePack } from '../src/games/game27/words.js'

const none = () => ({})
const press = (d) => ({ [d]: true, [`${d}Press`]: true })
function until(sim, ok, max = 120 * 60) {
  for (let k = 0; k < max; k += 1) { if (ok(sim)) return; sim.step([none(), none()]) }
  assert.fail(`等不到指定的階段，停在 ${sim.mode}`)
}
const ready = (seed = 3, o = {}) => { const sim = createSim({ seed, ...o }); until(sim, (s) => s.mode === 'hold'); return sim }
const tap = (sim, id, d) => { const i = [none(), none()]; i[id] = press(d); sim.step(i) }
const slot = (sim, ok = true) => DIRS[sim.card.findIndex((c) => c.ok === ok)]

test('成語表：都是四個字、不重複，錯字版不會剛好是另一個成語', () => {
  for (const [name] of PACKS) {
    const { list } = usePack(name)
    const all = new Set(list.map((w) => w.text))
    assert.equal(all.size, list.length)
    assert.ok(list.length > 2000)
    for (const w of list) {
      assert.match(w.text, /^\p{Script=Han}{4}$/u)
      for (const t of w.typos) {
        assert.ok(t.at >= 1 && t.at <= 3, w.text)
        assert.notEqual(misspell(w, t), w.text)
        assert.ok(!all.has(misspell(w, t)), `${w.text} 的錯字版也是成語`)
      }
    }
  }
})

test('每一題剛好一個正確答案，四個選項不重複，陷阱會越來越多', () => {
  for (const [pack] of PACKS) for (let seed = 1; seed <= 25; seed += 1) {
    const sim = ready(seed, { pack })
    const all = new Set(usePack(pack).list.map((w) => w.text))
    const used = new Set()
    let typos = 0
    for (let n = 0; n < 25; n += 1) {
      until(sim, (s) => s.mode === 'hold')
      const { card, need, from } = sim
      assert.equal(from.text[3], need)
      assert.equal(new Set(card.map((c) => c.text)).size, 4)
      const good = card.filter((c) => c.text[0] === need && all.has(c.text))
      assert.equal(good.length, 1, card.map((c) => c.text).join())
      assert.ok(good[0].ok)
      assert.ok(!used.has(good[0].text), '同一場不重複')
      used.add(good[0].text)
      if (n >= 10) typos += card.filter((c) => c.typo).length
      tap(sim, sim.holder, slot(sim))
    }
    assert.ok(typos > 12, `後段的錯字陷阱太少：${typos}`)
  }
})

test('接對就把炸彈丟給對手，引信一次比一次短', () => {
  const sim = ready()
  const first = sim.holder
  let before = sim.fuseMax
  assert.equal(before, RULES.fuse)
  for (let i = 1; i <= 6; i += 1) {
    tap(sim, sim.holder, slot(sim))
    assert.equal(sim.holder, (first + i) % 2)
    until(sim, (s) => s.mode === 'hold')
    assert.ok(sim.fuseMax < before)
    before = sim.fuseMax
  }
  assert.equal(fuseAt(1, 500), RULES.floor)
})

test('接錯會燒掉引信並停頓，同一個選項不能再選', () => {
  const sim = ready()
  const me = sim.players[sim.holder]
  const wrong = slot(sim, false)
  const fuse = sim.fuse
  tap(sim, me.id, wrong)
  assert.ok(Math.abs(fuse - sim.fuse - RULES.slip) < 0.05)
  assert.equal(me.stats.wrong, 1)
  tap(sim, me.id, slot(sim))
  assert.equal(sim.holder, me.id, '停頓中不能接')
  until(sim, () => me.stun <= 0)
  tap(sim, me.id, wrong)
  assert.equal(me.stats.wrong, 1)
  tap(sim, me.id, slot(sim))
  assert.equal(sim.holder, 1 - me.id)
})

test('搶答：答對燒掉對手的引信，答錯自己下一手變短，每一手只有一次', () => {
  const sim = ready()
  const foe = 1 - sim.holder
  const fuse = sim.fuse
  tap(sim, foe, slot(sim))
  assert.ok(Math.abs(fuse - sim.fuse - RULES.snipe) < 0.05)
  tap(sim, foe, slot(sim))
  assert.equal(sim.players[foe].stats.snipes, 1)

  const other = ready(8)
  const id = 1 - other.holder
  tap(other, id, slot(other, false))
  tap(other, other.holder, slot(other))
  until(other, (s) => s.mode === 'hold')
  assert.equal(other.holder, id)
  assert.ok(Math.abs(other.fuseMax - other.fuse - RULES.snipe) < 0.05)
})

test('潑墨：遮住一個字但開頭一定看得到；被潑時放會潑回去', () => {
  const sim = ready()
  const me = sim.players[sim.holder]
  const foe = sim.players[1 - sim.holder]
  me.gauge = foe.gauge = 100
  tap(sim, foe.id, 'power')
  assert.ok(me.ink > 0)
  assert.equal(foe.gauge, 0)
  for (let k = 0; k < 4; k += 1) assert.ok(sim.blot(k) >= 1 && sim.blot(k) <= 3)
  tap(sim, me.id, 'power')
  assert.equal(me.ink, 0)
  assert.equal(sim.blot(0), -1)
  tap(sim, me.id, slot(sim))
  until(sim, (s) => s.mode === 'hold')
  assert.ok(foe.ink > 0)
})

test('引信燒完，拿著炸彈的人少一顆心，下一回合由他先接；三顆用完就結束', () => {
  const sim = ready()
  const loser = sim.holder
  until(sim, (s) => s.mode === 'boom')
  assert.equal(sim.players[loser].hearts, RULES.hearts - 1)
  assert.ok(sim.card.some((c) => c.ok && c.text === sim.answer))
  until(sim, (s) => s.mode === 'hold')
  assert.equal(sim.holder, loser)
  until(sim, (s) => s.phase === 'over')
  assert.equal(sim.winner, 1 - loser)
  assert.equal(sim.players[loser].hearts, 0)
})

test('電腦對電腦都打得完，兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 1; seed <= 40; seed += 1) {
    const rnd = createRandom(seed)
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.5, rnd }))
    for (let k = 0; sim.phase !== 'over' && k < 120 * 600; k += 1) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 10, String(wins))
})
