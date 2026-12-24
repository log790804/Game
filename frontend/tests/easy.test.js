import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { distract, soloBot, TUNE } from '../src/shared/arcade/easy.js'
import { createRandom } from '../src/shared/arcade/core.js'

const root = new URL('../src/games/', import.meta.url)

test('恍神時放開所有按鍵，比例接近設定值', () => {
  const rnd = createRandom(3)
  const bot = distract(() => ({ x: 1, attack: true, turns: ['up'], bot: true }), 0.4, rnd)
  let idle = 0
  const n = 120 * 300
  for (let i = 0; i < n; i += 1) {
    const o = bot({})
    if (o.attack) continue
    idle += 1
    assert.deepEqual(o, { x: 0, attack: false, turns: [], bot: true })
  }
  assert.ok(Math.abs(idle / n - 0.4) < 0.06, idle / n)
})

test('連輸時電腦等級只會更低，恍神更多', () => {
  const levels = [0, 1, 2, 3, 9].map((losses) => {
    let got = 0
    soloBot({ id: 'game09', createBot: (_, o) => { got = o.level; return () => ({}) } }, 1, losses)
    return got
  })
  for (let i = 1; i < levels.length; i += 1) assert.ok(levels[i] <= levels[i - 1])
  assert.equal(levels[3], levels[4])
})

test('電腦強度一段比一段高，預設就是輕鬆', () => {
  const level = (strength) => {
    let got = 0
    soloBot({ id: 'game09', createBot: (_, o) => { got = o.level; return () => ({}) } }, 1, 0, Math.random, strength)
    return got
  }
  assert.equal(level(undefined), TUNE.game09.level)
  assert.equal(level('easy'), TUNE.game09.level)
  assert.ok(level('normal') > level('easy') && level('hard') > level('normal'))
})

test('每款單人電腦在最放鬆時也能正常運作，不會丟出錯誤或壞掉的輸入', async () => {
  for (const d of readdirSync(root).filter((x) => /^game\d+$/.test(x))) {
    const id = d.slice(4)
    assert.ok(TUNE[d], `${d} 沒有設定單人強度`)
    const { createSim } = await import(new URL(`${d}/sim.js`, root))
    const { createBot } = await import(new URL(id === '07' ? `${d}/sim.js` : `${d}/bot.js`, root))
    const rnd = createRandom(5)
    const game = { id: d, createBot: (i, o) => createBot(i, { ...o, seed: 5 + i, random: rnd, rnd, rng: rnd }) }
    const sim = createSim({ seed: 11, solo: true })
    const bots = [soloBot(game, 0, 3, rnd), soloBot(game, 1, 3, rnd)]
    for (let i = 0; i < 120 * 40 && sim.phase !== 'over'; i += 1) {
      const list = bots.map((b) => b(sim))
      for (const o of list) for (const v of Object.values(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), d)
      sim.step(list)
      sim.events.length = 0
    }
  }
})
