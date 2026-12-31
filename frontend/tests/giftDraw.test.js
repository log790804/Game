import test from 'node:test'
import assert from 'node:assert/strict'
import { createRandom } from '../src/shared/arcade/core.js'
import { createRun, createSetup, currentMatch, recordResult } from '../src/data/tournament.js'
import { climb, createGift, createLadder, giftDone, giftOf, openNext, pickLine, pickRandom, rankPlayers, undoPick, validGift } from '../src/data/giftDraw.js'

const finished = (red, blue, seed = 1, results = ['red', 'blue', 'draw']) => {
  const rnd = createRandom(seed)
  const run = createRun({ ...createSetup(), red: { size: red, names: [] }, blue: { size: blue, names: [] } }, rnd)
  while (currentMatch(run)) { const m = currentMatch(run); m.drawn = true; recordResult(run, m.id, results[Math.floor(rnd() * results.length)]) }
  run.closed = true
  return run
}

test('排名：包含所有人、分數由高到低，勝 3 平 1', () => {
  const run = finished(4, 7, 5)
  const list = rankPlayers(run, createRandom(2))
  assert.equal(list.length, 11)
  assert.equal(new Set(list.map((p) => p.team + p.i)).size, 11)
  list.forEach((p, k) => {
    assert.equal(p.points, p.wins * 3 + p.draws)
    assert.equal(p.played, p.wins + p.draws + p.losses)
    if (k) assert.ok(list[k - 1].points > p.points || (list[k - 1].points === p.points && list[k - 1].played <= p.played))
  })
})

test('同分且上場次數一樣才標記抽籤', () => {
  assert.ok(rankPlayers(finished(3, 3, 1, ['draw']), createRandom(1)).every((p) => p.tied))
  assert.ok(rankPlayers(finished(1, 1, 1, ['red']), createRandom(1)).every((p) => !p.tied))
})

test('格子圖：任何人數都一人一份禮物，同列橫線不相鄰', () => {
  for (let n = 2; n <= 54; n += 1) for (let seed = 1; seed <= 20; seed += 1) {
    const rows = createLadder(n, createRandom(seed * 100 + n))
    rows.forEach((row) => row.forEach((c, k) => assert.ok(c >= 0 && c + 1 < n && (!k || c - row[k - 1] > 1))))
    assert.equal(new Set(Array.from({ length: n }, (_, c) => climb(rows, c).end)).size, n)
  }
})

test('公平：從每條線出發，拿到每個禮物的機會都接近相同', () => {
  const rnd = createRandom(9)
  const n = 5
  const times = 20000
  const hit = Array.from({ length: n }, () => Array(n).fill(0))
  for (let k = 0; k < times; k += 1) { const rows = createLadder(n, rnd); for (let c = 0; c < n; c += 1) hit[c][climb(rows, c).end] += 1 }
  hit.flat().forEach((v) => assert.ok(Math.abs(v / times - 1 / n) < 0.015, String(v / times)))
})

test('流程：公布完才能選、不能重複選、選完才能開獎、開獎後不能反悔', () => {
  const run = finished(2, 3)
  const gift = createGift(run, createRandom(3))
  assert.equal(pickLine(gift, 0), false)
  gift.shown = 5
  assert.ok(pickLine(gift, 2))
  assert.equal(pickLine(gift, 2), false)
  assert.equal(pickLine(gift, 5), false)
  assert.ok(undoPick(gift))
  assert.ok(pickLine(gift, 2))
  assert.equal(openNext(gift), -1)
  while (pickRandom(gift, Math.random)) { /* 選到滿 */ }
  assert.equal(gift.picks.length, 5)
  assert.deepEqual([0, 1, 2, 3, 4].map(() => openNext(gift)), [4, 3, 2, 1, 0])
  assert.equal(openNext(gift), -1)
  assert.equal(undoPick(gift), false)
  assert.ok(giftDone(gift))
  assert.deepEqual(gift.order.map((_, k) => giftOf(gift, k)).sort(), [1, 2, 3, 4, 5])
})

test('還沒比完不能開；存檔可還原，壞掉的進度會被認出來', () => {
  const run = finished(3, 2)
  assert.equal(createGift({ ...run, matches: run.matches.map((m, i) => (i ? m : { ...m, result: null })) }), null)
  const gift = JSON.parse(JSON.stringify(createGift(run)))
  assert.ok(validGift(gift, run))
  assert.ok(!validGift(null, run))
  assert.ok(!validGift({ ...gift, order: gift.order.slice(1) }, run))
  assert.ok(!validGift({ ...gift, opened: 1 }, run))
  assert.ok(!validGift({ ...gift, shown: 5, picks: [1, 1] }, run))
  assert.ok(!validGift({ ...gift, rows: [[0, 1]] }, run))
})
