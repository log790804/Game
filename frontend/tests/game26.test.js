import test from 'node:test'
import assert from 'node:assert/strict'
import { createRandom } from '../src/shared/arcade/core.js'
import { createBot } from '../src/games/game26/bot.js'
import { choices, createSim, DIRS, lower, RULES } from '../src/games/game26/sim.js'
import { POP } from '../src/games/game26/pop.js'

const none = () => [{}, {}]
const press = (id, d) => { const i = none(); i[id] = { [d]: true, [`${d}Press`]: true }; return i }
function until(sim, ok, max = 120 * 90) {
  for (let k = 0; k < max; k += 1) { if (ok(sim)) return; sim.step(none()) }
  assert.fail(`等不到指定的階段，停在 ${sim.mode}`)
}
// 走到可以作答的時候
const ask = (o) => { const sim = createSim({ seed: 2, ...o }); until(sim, (s) => s.mode === 'pick' && s.modeT > RULES.calm); return sim }
const tap = (sim, id, k) => { until(sim, (s) => s.freeze <= 0); sim.step(press(id, DIRS[k])) }
const right = (sim) => sim.card.right
// 聽歌時按上或下
const during = (o, presses) => { const sim = createSim({ seed: 2, ...o }); until(sim, (s) => s.mode === 'listen' && s.freeze <= 0); if (o?.prep) o.prep(sim); for (const [id, d] of presses) sim.step(press(id, d)); return sim }
const play = (sim) => { until(sim, (s) => s.mode === 'pick' && s.modeT > RULES.calm); return sim }
const wrong = (sim) => (sim.card.right + 1) % 4

test('題庫：編號格式正確、不重複；只收下一句的開頭幾個字，不會就是歌名', () => {
  assert.ok(POP.length >= 50)
  assert.equal(new Set(POP.map((s) => s.id)).size, POP.length)
  for (const s of POP) {
    assert.ok(/^[\w-]{11}$/.test(s.id) && s.title && s.by && s.asks.length, s.title)
    assert.equal(new Set(s.asks.map((a) => a.stop)).size, s.asks.length)
    for (const a of s.asks) {
      assert.ok(a.stop > 30 && a.stop < 200, s.title)
      for (const t of [a.answer, ...a.wrong]) assert.ok(t.replace('…', '').length >= 1 && t.replace('…', '').length <= 4, `${s.title} ${t}`)
      assert.ok(!s.title.startsWith(a.answer), `${s.title} 的答案就是歌名`)
      assert.equal(a.wrong.length, 3, s.title)
    }
  }
})

test('每一題都有四個不同的選項，只有一個對，開頭不會互相包含', () => {
  const rnd = createRandom(7)
  for (const s of POP) for (const a of s.asks) for (let i = 0; i < 20; i += 1) {
    const c = choices(a, rnd)
    const list = c.list.map((t) => t.replaceAll('…', ''))
    assert.equal(list.length, 4)
    assert.equal(list[c.right], a.answer.replace('…', ''))
    list.forEach((x, m) => list.forEach((y, n) => assert.ok(m === n || !x.startsWith(y), `${s.title}：${x}、${y}`)))
    assert.equal(c.tail, a.answer.startsWith('…'))
    for (const t of a.wrong) assert.equal(t.startsWith('…'), c.tail)
  }
})

test('準時停下並暫停影片，同時出現選項；公布答案時接著放原唱', () => {
  const sim = createSim({ seed: 3 })
  until(sim, (s) => s.mode === 'listen')
  assert.equal(sim.card, null, '還沒停下來不能先看到選項')
  until(sim, (s) => s.mode === 'pick')
  assert.ok(sim.card)
  assert.equal(sim.want.play, false)
  assert.ok(Math.abs(sim.media.t - sim.ask.stop) < 0.1)
  until(sim, (s) => s.modeT > RULES.calm)
  tap(sim, 0, right(sim))
  assert.equal(sim.mode, 'told')
  assert.ok(sim.want.play && sim.want.at < sim.ask.stop)
  until(sim, (s) => s.n === 2)
})

test('先選對的人攻擊，越快越痛；這題馬上結束', () => {
  const sim = ask()
  tap(sim, 1, right(sim))
  assert.equal(sim.best, 1)
  assert.equal(sim.players[1].hp, RULES.hp)
  const fast = RULES.hp - sim.players[0].hp
  assert.ok(fast > RULES.right && fast <= RULES.right + RULES.quick)
  tap(sim, 0, right(sim))
  assert.equal(sim.players[1].hp, RULES.hp)
  const late = ask()
  until(late, (s) => s.left < 0.5)
  tap(late, 1, right(late))
  assert.ok(RULES.hp - late.players[0].hp < fast)
})

test('選錯扣自己，這題不能再選，對手還可以答；兩人都錯就公布答案', () => {
  const sim = ask()
  tap(sim, 0, wrong(sim))
  assert.equal(sim.players[0].hp, RULES.hp - RULES.wrong)
  tap(sim, 0, right(sim))
  assert.equal(sim.mode, 'pick')
  tap(sim, 1, right(sim))
  assert.equal(sim.best, 1)
  const both = ask()
  tap(both, 0, wrong(both))
  tap(both, 1, wrong(both))
  assert.equal(both.mode, 'told')
  assert.equal(both.best, -1)
})

test('加碼：選對傷害加倍；選錯、被搶先、沒人選對都會多扣自己；每首重來', () => {
  const win = play(during({}, [[0, 'up']]))
  const plain = ask()
  tap(win, 0, right(win)); tap(plain, 0, right(plain))
  assert.ok(Math.abs((RULES.hp - win.players[1].hp) - 2 * (RULES.hp - plain.players[1].hp)) <= 1)
  const miss = play(during({}, [[0, 'up']]))
  tap(miss, 0, wrong(miss))
  assert.equal(miss.players[0].hp, RULES.hp - RULES.wrong - RULES.stake)
  tap(miss, 1, right(miss))
  assert.ok(miss.players[0].hp >= RULES.hp - RULES.wrong - RULES.stake - RULES.right - RULES.quick, '選錯時已經扣過，不能再扣一次')
  const late = play(during({}, [[0, 'up']]))
  tap(late, 1, right(late))
  assert.ok(late.players[0].hp <= RULES.hp - RULES.right - RULES.stake)
  const none1 = play(during({}, [[0, 'up']]))
  until(none1, (s) => s.mode === 'told')
  assert.deepEqual(none1.players.map((p) => p.hp), [RULES.hp - RULES.stake, RULES.hp])
  until(none1, (s) => s.n === 2)
  assert.equal(none1.players[0].bet, false)
})

test('干擾：能量滿才能用，對手晚幾秒才能選，自己不受影響；被打到能量就滿', () => {
  const empty = play(during({}, [[0, 'down']]))
  assert.equal(empty.players[0].jam, false)
  tap(empty, 1, right(empty))
  assert.equal(empty.players[0].charge, 100)
  const sim = play(during({ prep: (s) => { s.players[0].charge = 100 } }, [[0, 'down']]))
  assert.equal(sim.players[0].charge, 0)
  assert.ok(sim.locked(1) && !sim.locked(0))
  tap(sim, 1, right(sim))
  assert.equal(sim.mode, 'pick')
  until(sim, (s) => !s.locked(1))
  tap(sim, 1, right(sim))
  assert.equal(sim.best, 1)
})

test('最近放過的歌和題目先不出', () => {
  const [old, ...rest] = POP
  const played = [old, ...rest.slice(0, 20)].flatMap((s) => s.asks.map((a) => `${s.id}@${a.stop}`))
  for (let seed = 1; seed <= 20; seed += 1) {
    const sim = createSim({ seed, played })
    until(sim, (s) => s.song)
    assert.ok(!played.some((k) => k.startsWith(sim.song.id)))
  }
  const all = POP.flatMap((s) => s.asks.map((a) => `${s.id}@${a.stop}`))
  const sim = createSim({ seed: 1, played: [...all.filter((k) => !k.startsWith(old.id)), ...all.filter((k) => k.startsWith(old.id))] })
  until(sim, (s) => s.song)
  assert.notEqual(sim.song.id, old.id)
})

test('音樂還沒停、選項剛出現時按鍵不算；時間到沒人選就不扣血', () => {
  const sim = createSim({ seed: 5 })
  until(sim, (s) => s.mode === 'listen')
  while (sim.mode === 'listen' || sim.modeT < RULES.calm - 0.05) sim.step(press(0, 'left'))
  assert.equal(sim.players[0].bad, -1)
  assert.equal(sim.mode, 'pick')
  until(sim, (s) => s.mode === 'told')
  assert.deepEqual(sim.players.map((p) => p.hp), [RULES.hp, RULES.hp])
})

test('最後一首傷害加倍；一場不會重複出同一首', () => {
  const sim = createSim({ seed: 9 })
  const seen = []
  until(sim, (s) => { if (s.song && seen.at(-1) !== s.song.id) seen.push(s.song.id); return s.n === s.rounds && s.mode === 'pick' && s.modeT > RULES.calm }, 120 * 600)
  assert.equal(new Set(seen).size, RULES.rounds)
  tap(sim, 0, wrong(sim))
  assert.equal(sim.players[0].hp, RULES.hp - RULES.wrong * 2)
  until(sim, (s) => s.phase === 'over')
  assert.equal(sim.winner, 1)
})

test('有真的播放器時：緩衝和廣告不倒數，影片不能播就跳過，連續失敗會提早結束', () => {
  const sim = createSim({ seed: 4, tube: true })
  until(sim, (s) => s.mode === 'load')
  const { id } = sim.song
  for (let k = 0; k < 120 * 60; k += 1) { sim.media = { seq: sim.want.seq, playing: false, t: 0, failed: false, ad: true }; sim.step(none()) }
  assert.equal(sim.song.id, id)
  const types = []
  for (let k = 0; sim.phase !== 'over' && k < 120 * 30; k += 1) { sim.media = { seq: sim.want.seq, playing: false, t: 0, failed: true }; sim.step(none()); types.push(...sim.events.splice(0).map((e) => e.type)) }
  assert.equal(sim.phase, 'over')
  assert.ok(types.includes('offline'))
})

test('電腦對電腦都打得完，兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 1; seed <= 60; seed += 1) {
    const rnd = createRandom(seed)
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.5, rnd }))
    for (let k = 0; sim.phase !== 'over' && k < 120 * 500; k += 1) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    if (sim.winner >= 0) wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 18, String(wins))
})

test('結算的秒數與選錯次數越少越好，沒有紀錄的一方不會被標亮', () => {
  assert.equal(lower(1.6, 1.5), 1)
  assert.equal(lower(2, 10.4), 0)
  assert.equal(lower(Infinity, 3), 1)
  assert.equal(lower(1, 1), -1)
})
