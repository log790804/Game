import test from 'node:test'
import assert from 'node:assert/strict'
import { createRandom } from '../src/shared/arcade/core.js'
import { createBot } from '../src/games/game26/bot.js'
import { createSim, DIRS, RULES } from '../src/games/game26/sim.js'
import { BUZZ, createBuzzSim, lower } from '../src/games/game26/buzz.js'
import { POP, videoIds } from '../src/games/game26/pop.js'
import { inPack, lineText, PACKS, SONGS } from '../src/games/game26/songs.js'

const none = () => ({})
const press = (d) => ({ [d]: true, [`${d}Press`]: true })
// 跑到指定的階段；每步都檢查，避免跳過
function until(sim, ok, inputs = [none(), none()], max = 120 * 120) {
  for (let k = 0; k < max; k += 1) { if (ok(sim)) return; sim.step(inputs) }
  assert.fail(`等不到指定的階段，停在 ${sim.mode}`)
}
const slotOf = (sim, p, right = true) => {
  const card = sim.card(p)
  return DIRS[[0, 1, 2, 3].find((k) => (sim.slot(p, k) === card.right) === right)]
}
const race = (seed = 3, o = {}) => { const sim = createSim({ seed, ...o }); until(sim, (s) => s.mode === 'race'); sim.events.length = 0; return sim }
const tap = (sim, id, d) => { const i = [none(), none()]; i[id] = press(d); sim.step(i); sim.step([none(), none()]) }

test('曲庫：每個字都有音、都在播放範圍內，歌名不重複', () => {
  assert.equal(new Set(SONGS.map((s) => s.title)).size, SONGS.length)
  for (const s of SONGS) {
    assert.ok(s.by && s.bpm > 40, s.title)
    for (const l of s.lines) {
      const notes = l.units.flatMap((u) => u.notes)
      assert.ok(l.units.every((u) => u.text && u.notes.length), s.title)
      notes.forEach((n, i) => {
        assert.ok(n.midi >= 48 && n.midi <= 90, `${s.title} 音高 ${n.midi}`)
        assert.ok(n.s + n.len <= l.total && (!i || n.s >= notes[i - 1].s + notes[i - 1].len), s.title)
      })
    }
  }
  for (const [k] of PACKS) assert.ok(inPack(k).length >= 9, `${k} 不夠玩一場`)
})

test('每種曲庫都能出題：四個選項不重複、正確答案在裡面、和前一句不同', () => {
  for (const [pack] of PACKS) for (let seed = 1; seed < 40; seed += 1) {
    const sim = race(seed, { pack })
    const { song, cut, target } = sim
    assert.ok(cut > sim.from)
    assert.notEqual(lineText(target), lineText(song.lines[cut - 1]))
    assert.equal(sim.choices.length, target.units.length)
    sim.choices.forEach((c, i) => {
      assert.equal(new Set(c.list.map((t) => t.toLowerCase())).size, 4)
      assert.equal(c.list[c.right], target.units[i].text)
    })
  }
})

test('搶答名稱：四個名稱不重複，播放的句子不會直接說出答案', () => {
  for (const [pack] of PACKS) for (let seed = 1; seed < 40; seed += 1) {
    const sim = createSim({ seed, pack })
    until(sim, (s) => s.mode === 'name')
    assert.equal(new Set(sim.names).size, 4)
    assert.equal(sim.names[sim.choices[0].right], sim.song.title)
    assert.ok(sim.cut > sim.from)
    if (sim.song.own) for (const l of sim.song.lines.slice(sim.from, sim.cut)) assert.ok(!lineText(l).includes(sim.song.title), sim.song.title)
  }
})

test('同一場不會重複出同一首歌', () => {
  const sim = createSim({ seed: 9 })
  const seen = new Set()
  until(sim, (s) => { if (s.song) seen.add(s.song.title); return s.phase === 'over' }, undefined, 120 * 600)
  assert.equal(seen.size, RULES.rounds)
  assert.equal(sim.winner, -1)
})

test('先接完的人造成傷害，對手少接的字越多越痛', () => {
  const sim = race()
  const n = sim.target.units.length
  while (sim.players[0].done < 0) tap(sim, 0, slotOf(sim, sim.players[0]))
  assert.equal(sim.first, 0)
  assert.ok(sim.left <= RULES.grace)
  until(sim, (s) => s.mode === 'told')
  assert.equal(RULES.hp - sim.players[1].hp, Math.min(32, RULES.base + n * RULES.perChar + RULES.clean))
  assert.equal(sim.players[0].hp, RULES.hp)
})

test('選錯會停頓，那個選項不能再選，之後仍可接對', () => {
  const sim = race()
  const [me] = sim.players
  const wrong = slotOf(sim, me, false)
  tap(sim, 0, wrong)
  assert.ok(me.stun > 0)
  assert.equal(me.stats.wrong, 1)
  tap(sim, 0, slotOf(sim, me))
  assert.equal(me.at, 0, '停頓中不能接')
  until(sim, () => me.stun <= 0)
  tap(sim, 0, wrong)
  assert.equal(me.stats.wrong, 1)
  tap(sim, 0, slotOf(sim, me))
  assert.equal(me.at, 1)
})

test('走音讓對手的選項換位置；自己走音時放會彈回去', () => {
  const sim = race()
  const [a, b] = sim.players
  a.gauge = b.gauge = 100
  const before = slotOf(sim, b)
  tap(sim, 0, 'power')
  assert.ok(b.jam > 0)
  assert.equal(a.gauge, 0)
  until(sim, () => b.turn === 1)
  assert.notEqual(slotOf(sim, b), before)
  tap(sim, 1, 'power')
  assert.ok(a.jam > 0 && b.jam === 0)
  assert.ok(sim.events.some((e) => e.type === 'jam' && e.back))
})

test('搶答名稱：答錯扣自己且不能再答，答對打對手', () => {
  const sim = createSim({ seed: 5 })
  until(sim, (s) => s.mode === 'name')
  const [a, b] = sim.players
  const hp = b.hp
  tap(sim, 0, slotOf(sim, a, false))
  assert.equal(a.hp, RULES.hp - RULES.wrongName)
  tap(sim, 0, slotOf(sim, a))
  assert.equal(sim.mode, 'name')
  until(sim, (s) => s.freeze <= 0)
  tap(sim, 1, slotOf(sim, b))
  assert.equal(b.hp, hp)
  until(sim, (s) => s.mode === 'told')
  assert.equal(a.hp, RULES.hp - RULES.wrongName - RULES.name)
})

test('電腦對電腦都打得完，兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 1; seed <= 40; seed += 1) {
    const rnd = createRandom(seed)
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.5, rnd }))
    for (let k = 0; sim.phase !== 'over' && k < 120 * 400; k += 1) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    if (sim.winner >= 0) wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 10, String(wins))
})

// ---- 流行歌搶答 ----
const songs = POP.slice(0, 10)
// 假的播放器：照規則的要求播放，時間跟著模擬走
function tube(sim, step) {
  const { want } = sim
  if (sim.media.seq !== want.seq) sim.media = { seq: want.seq, playing: false, t: want.at, failed: false }
  sim.media.playing = want.play
  if (want.play) sim.media.t += 1 / 120
  step()
}
const untilBuzz = (sim, ok, inputs = [none(), none()], max = 120 * 90) => {
  for (let k = 0; k < max; k += 1) { if (ok(sim)) return; tube(sim, () => sim.step(inputs)) }
  assert.fail(`等不到指定的階段，停在 ${sim.mode}`)
}
const hitKey = (sim, id, d) => { const i = [none(), none()]; i[id] = press(d); tube(sim, () => sim.step(i)) }

test('流行歌歌單：編號格式正確、不重複；能從各種連結找出編號', () => {
  assert.ok(POP.length >= 20)
  assert.equal(new Set(POP.map((s) => s.id)).size, POP.length)
  for (const s of POP) assert.ok(/^[\w-]{11}$/.test(s.id) && s.title && s.by && s.stop > 40 && s.stop < 160, s.title)
  assert.deepEqual(videoIds('https://youtu.be/bu7nU9Mhpyo?t=3 https://www.youtube.com/watch?list=x&v=DYptgVvkVLQ https://example.com/a'), ['bu7nU9Mhpyo', 'DYptgVvkVLQ'])
})

test('流行歌搶答：搶到的人唱，對手判定；唱對打對手、唱錯扣自己', () => {
  const sim = createBuzzSim({ seed: 2, songs })
  untilBuzz(sim, (s) => s.mode === 'buzz')
  assert.equal(sim.want.play, false, '停下來時影片要暫停')
  hitKey(sim, 1, 'power')
  assert.equal(sim.by, 1)
  untilBuzz(sim, (s) => s.modeT > 1)
  hitKey(sim, 0, 'power')
  assert.equal(sim.mode, 'sing', '沒搶到的人不能替對手結束')
  hitKey(sim, 1, 'power')
  assert.equal(sim.mode, 'check')
  assert.ok(sim.want.play)
  untilBuzz(sim, (s) => s.modeT > 1.2)
  hitKey(sim, 1, 'right')
  assert.equal(sim.mode, 'check', '不能自己判自己')
  hitKey(sim, 0, 'right')
  assert.ok(sim.players[0].hp <= BUZZ.hp - BUZZ.right)
  assert.equal(sim.players[1].hp, BUZZ.hp)
  untilBuzz(sim, (s) => s.mode === 'buzz' && s.n === 2)
  const hp = sim.players[0].hp
  hitKey(sim, 0, 'left')
  untilBuzz(sim, (s) => s.mode === 'check' && s.modeT > 1.2)
  hitKey(sim, 1, 'left')
  assert.equal(sim.players[0].hp, hp - BUZZ.wrong)
})

test('流行歌搶答：廣告與緩衝時不會倒數；沒人搶會再放一段，然後換下一首', () => {
  const sim = createBuzzSim({ seed: 4, songs })
  for (let k = 0; k < 120 * 6; k += 1) sim.step([none(), none()])
  assert.equal(sim.mode, 'load')
  untilBuzz(sim, (s) => s.mode === 'buzz')
  untilBuzz(sim, (s) => s.mode === 'buzz' && s.again)
  untilBuzz(sim, (s) => s.n === 2)
  assert.deepEqual(sim.players.map((p) => p.hp), [BUZZ.hp, BUZZ.hp])
})

test('流行歌搶答：影片不能播就跳過，連續失敗會提早結束', () => {
  const sim = createBuzzSim({ seed: 4, songs })
  const types = []
  for (let k = 0; sim.phase !== 'over' && k < 120 * 30; k += 1) { sim.media = { seq: sim.want.seq, playing: false, t: 0, failed: true }; sim.step([none(), none()]); types.push(...sim.events.splice(0).map((e) => e.type)) }
  assert.equal(sim.phase, 'over')
  assert.ok(types.includes('offline'))
})

test('流行歌搶答：單人對電腦打得完，不會卡住', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const rnd = createRandom(seed)
    const sim = createBuzzSim({ seed, solo: true, songs })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.3, rnd }))
    for (let k = 0; sim.phase !== 'over' && k < 120 * 700; k += 1) { tube(sim, () => sim.step(bots.map((b) => b(sim)))); sim.events.length = 0 }
    assert.equal(sim.phase, 'over')
    assert.ok(sim.n >= 3)
  }
})

test('流行歌搶答：固定停點準時停；沒人搶會倒回去再聽一次，停在同一個地方', () => {
  const sim = createBuzzSim({ seed: 3, songs })
  untilBuzz(sim, (s) => s.mode === 'buzz')
  const { stop } = sim.song
  assert.ok(Math.abs(sim.media.t - stop) < 0.1)
  untilBuzz(sim, (s) => s.mode === 'listen' && s.again)
  assert.equal(sim.want.at, stop - BUZZ.back)
  untilBuzz(sim, (s) => s.mode === 'buzz')
  assert.ok(Math.abs(sim.media.t - stop) < 0.1)
})

test('流行歌搶答：播廣告時多等一下，不會跳過；玩家自己加的歌隨機停', () => {
  const sim = createBuzzSim({ seed: 3, songs: songs.slice(0, 4).map(({ id }) => ({ id, title: '', by: '' })) })
  while (sim.mode !== 'load') sim.step([none(), none()])
  const { id } = sim.song
  for (let k = 0; k < 120 * 60; k += 1) { sim.media = { seq: sim.want.seq, playing: false, t: k / 120, failed: false, ad: true }; sim.step([none(), none()]) }
  assert.equal(sim.song.id, id)
  assert.equal(sim.mode, 'load')
  assert.ok(sim.stopAt > 50 && sim.stopAt < 110)
})

test('結算的秒數與選錯次數越少越好，沒有紀錄的一方不會被標亮', () => {
  assert.equal(lower(1.6, 1.5), 1)
  assert.equal(lower(2, 10.4), 0)
  assert.equal(lower(Infinity, 3), 1)
  assert.equal(lower(1, 1), -1)
})
