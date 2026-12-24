import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPad } from '../src/shared/touch/pad.js'
import { gameLobbyCards } from '../src/data/gameLobby.js'
import { createSim, RINK } from '../src/games/game07/sim.js'
import { DT, noInput } from '../src/shared/arcade/core.js'

const read = (pad, to) => pad.apply([noInput(), noInput()], to)

test('按鍵按住會持續、剛按下只算一次，很快放開也不會漏', () => {
  const pad = createPad()
  pad.press(0, ['attack'])
  let [p] = read(pad)
  assert.ok(p.attack && p.attackPress)
  ;[p] = read(pad)
  assert.ok(p.attack && !p.attackPress)
  pad.release(0, ['attack'])
  assert.ok(!read(pad)[0].attack)
  pad.press(0, ['attack'])
  pad.release(0, ['attack'])
  assert.ok(read(pad)[0].attackPress)
  assert.ok(!read(pad)[0].attack)
})

test('必殺鍵同時按下兩個動作，放開時不會放掉另一根手指按住的鍵', () => {
  const pad = createPad()
  pad.press(0, ['power'])
  read(pad)
  pad.press(0, ['attack', 'power'])
  const [p] = read(pad)
  assert.ok(p.attackPress && p.powerPress)
  pad.release(0, ['attack', 'power'])
  assert.ok(read(pad)[0].power)
})

test('搖桿換算成方向與類比值，中央有死區', () => {
  const pad = createPad()
  pad.stick(0, 0.1, 0)
  assert.equal(read(pad)[0].x, 0)
  pad.stick(0, 3, 0)
  let [p] = read(pad)
  assert.equal(p.x, 1)
  assert.ok(p.right && p.rightPress && !p.left)
  ;[p] = read(pad)
  assert.ok(p.right && !p.rightPress)
  pad.stick(0, 0, -1)
  assert.ok(read(pad)[0].down)
})

test('兩位玩家互不干擾；共用按鍵會交給輪到的人', () => {
  const pad = createPad()
  pad.press(1, ['attack'])
  let list = read(pad)
  assert.ok(!list[0].attack && list[1].attack)
  pad.clear()
  pad.press(0, ['attack'])
  list = read(pad, 1)
  assert.ok(!list[0].attack && list[1].attackPress)
})

test('大廳標示與各遊戲的觸控設定一致', () => {
  for (const c of gameLobbyCards) {
    const src = readFileSync(new URL(`../src/games/game${c.no}/Game${c.no}View.vue`, import.meta.url), 'utf8')
    const has = /^ {2}touch: \{/m.test(src)
    const duo = has && /^ {4}duo: \{/m.test(src)
    assert.equal(c.touch, duo ? 'duo' : has ? 'solo' : '', c.title)
  }
  assert.deepEqual(gameLobbyCards.filter((c) => c.touch === 'duo').map((c) => c.title), ['翻牌對決', '空氣曲棍球', '打地鼠對戰', '五子棋', '拔槍反應對決'])
})

const run = (sim, seconds, a) => {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) { sim.step([a, noInput()]); a = { ...a, attackPress: false, powerPress: false } }
}
function rink() {
  const sim = createSim({ seed: 1 })
  sim.phase = 'fight'
  sim.serve = sim.itemIn = 1e9
  return sim
}

test('空氣曲棍球：球桿跟著手指走，停得住也不會越過中線', () => {
  const sim = rink()
  const [p] = sim.players
  run(sim, 0.6, { ...noInput(), to: { x: -3, y: 2 } })
  assert.ok(Math.hypot(p.x + 3, p.y - 2) < 0.2, `${p.x}, ${p.y}`)
  run(sim, 1, { ...noInput(), to: { x: 6, y: -20 } })
  assert.ok(p.x < 0 && p.y > -RINK.h)
})

test('空氣曲棍球：觸控吸住球後上下滑動可以瞄準，球桿不會跑掉', () => {
  const sim = rink()
  const [p] = sim.players
  p.hold = sim.pucks[0]
  p.holdT = 0
  const x = p.x
  run(sim, 0.1, { ...noInput(), power: true, to: { x: -3, y: 0 } })
  run(sim, 0.5, { ...noInput(), power: true, to: { x: -3, y: 2 } })
  assert.ok(p.aimY > 0.8 && p.aimX > 0, `${p.aimX}, ${p.aimY}`)
  assert.ok(Math.abs(p.x - x) < 0.1)
  run(sim, DT, { ...noInput(), to: { x: -3, y: 2 } })
  assert.ok(sim.pucks[0].vy > 5 && sim.pucks[0].vx > 5)
})
