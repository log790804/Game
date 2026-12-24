import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { createLiveCoach } from '../src/shared/arcade/coach.js'
import { soloBot } from '../src/shared/arcade/easy.js'
import { createRandom, DT } from '../src/shared/arcade/core.js'

const root = new URL('../src/games/', import.meta.url)

test('俄羅斯方塊堆到頂時會提醒，危險解除後收掉', () => {
  const coach = createLiveCoach('game10')
  const sim = { phase: 'fight', sides: [{ danger: true }] }
  assert.ok(coach.update(sim, DT))
  sim.sides[0].danger = false
  assert.ok(coach.update(sim, 0.5))
  assert.equal(coach.update(sim, 1.5), null)
})

test('臨場提示跑完整場不出錯，每句最多兩次，有提示的遊戲都真的會出現', async () => {
  const quiet = []
  for (const id of readdirSync(root).filter((x) => /^game\d+$/.test(x))) {
    const coach = createLiveCoach(id)
    if (!coach.has) continue
    const { createSim } = await import(new URL(`${id}/sim.js`, root))
    const { createBot } = await import(new URL(id === 'game07' ? `${id}/sim.js` : `${id}/bot.js`, root))
    const count = {}
    for (let seed = 1; seed <= 3; seed += 1) {
      const rnd = createRandom(seed)
      const game = { id, createBot: (i, o) => createBot(i, { ...o, seed: seed + i, random: rnd, rnd, rng: rnd }) }
      const sim = createSim({ seed, solo: true, grade: 'easy' })
      const bots = [soloBot(game, 0, 0, rnd), soloBot(game, 1, 0, rnd)]
      let last = null
      coach.reset()
      for (let i = 0; i < 120 * 100 && sim.phase !== 'over'; i += 1) {
        sim.step(bots.map((b) => b(sim)))
        sim.events.length = 0
        const tip = coach.update(sim, DT)
        if (tip && tip !== last) {
          assert.ok(tip.text.length <= 24, `${id} 太長：${tip.text}`)
          count[tip.id] = (count[tip.id] ?? 0) + 1
        }
        last = tip
      }
    }
    if (process.env.SHOW) console.log(id, JSON.stringify(count))
    if (!Object.keys(count).length) quiet.push(id)
    for (const n of Object.values(count)) assert.ok(n <= 2)
  }
  assert.deepEqual(quiet, ['game10']) // 電腦對打很少堆到頂，另外測
})
