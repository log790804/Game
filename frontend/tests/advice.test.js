import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { adviceFor } from '../src/shared/arcade/advice.js'
import { soloBot } from '../src/shared/arcade/easy.js'
import { createRandom } from '../src/shared/arcade/core.js'

const root = new URL('../src/games/', import.meta.url)
const SKIP = ['game06', 'game15', 'game16', 'game21']

test('打完一場之後，每款都能依數據給出建議，內容沒有壞掉的數字', async () => {
  for (const id of readdirSync(root).filter((x) => /^game\d+$/.test(x))) {
    const { createSim } = await import(new URL(`${id}/sim.js`, root))
    const { createBot } = await import(new URL(id === 'game07' ? `${id}/sim.js` : `${id}/bot.js`, root))
    const said = new Set()
    for (let seed = 1; seed <= 4; seed += 1) {
      const rnd = createRandom(seed)
      const game = { id, createBot: (i, o) => createBot(i, { ...o, seed: seed + i, random: rnd, rnd, rng: rnd }) }
      const sim = createSim({ seed, solo: true })
      const bots = [soloBot(game, 0, 3, rnd), soloBot(game, 1, 0, rnd)]
      for (let i = 0; i < 120 * 150 && sim.phase !== 'over'; i += 1) {
        sim.step(bots.map((b) => b(sim)))
        sim.events.length = 0
      }
      const text = adviceFor(id, sim)
      if (!text) continue
      said.add(text)
      assert.doesNotMatch(text, /NaN|undefined|Infinity/, `${id}：${text}`)
      assert.ok(text.length <= 60, `${id} 太長：${text}`)
      assert.doesNotMatch(adviceFor(id, sim, { touch: true }), /（|按 [A-Z]/, id)
      const next = adviceFor(id, sim, { last: text })
      if (next !== text) said.add(next)
    }
    if (process.env.SHOW) console.log(id, [...said])
    assert.equal(said.size > 0, !SKIP.includes(id), id)
  }
})

test('數據不同，建議也不同；連輸時換一句', () => {
  const sim = (stats) => ({ duel: [{ stats: { fouls: 0, dodges: 0, best: 0.6, ...stats } }] })
  const first = adviceFor('game18', sim({ fouls: 3 }))
  assert.match(first, /偷跑了 3 次/)
  assert.match(adviceFor('game18', sim({ fouls: 3 }), { last: first }), /後空翻/)
  assert.match(adviceFor('game18', sim({ dodges: 2 })), /0\.60 秒/)
  assert.equal(adviceFor('game18', sim({ dodges: 2, best: 0.3 })), null)
})
