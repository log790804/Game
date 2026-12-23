import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim } from '../src/games/game04/sim.js'
import { createBot } from '../src/games/game04/bot.js'

test('實力相同時兩邊勝率接近', () => {
  const wins = [0, 0]
  for (let seed = 0; seed < 12; seed += 1) {
    const sim = createSim({ seed })
    const bots = [0, 1].map((i) => createBot(i, { level: 0.7 }))
    while (sim.phase !== 'over' && sim.time < 420) { sim.step(bots.map((b) => b(sim))); sim.events.length = 0 }
    wins[sim.winner] += 1
  }
  assert.ok(Math.min(...wins) >= 3, wins.join(':'))
})
