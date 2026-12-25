// 校正單人電腦的強度：讓模擬的真人（玩家 1）和實際的單人電腦打很多場，列出真人勝率。
// 用法：node scripts/solo-balance.mjs [場數] [遊戲編號...]，例如 node scripts/solo-balance.mjs 60 05 14
// 加上 STRENGTH=normal 或 hard 可以看玩家調強之後的勝率
// 模擬的真人 = 低等級電腦 + 恍神 + 動作延遲。這只是估計，仍要以實際遊玩的感覺為準。
import { readdirSync } from 'node:fs'
import { createRandom } from '../src/shared/arcade/core.js'
import { distract, soloBot } from '../src/shared/arcade/easy.js'

const HUMANS = { 一般玩家: { level: 0.35, lapse: 0.25, lag: 12 }, 第一次玩: { level: 0.12, lapse: 0.4, lag: 18 } }
// 這些遊戲的電腦靠當下畫面逐步修正動作，加上延遲會變成亂按，不像真人
const NO_LAG = ['01', '05', '06', '07', '09', '10', '12', '13', '14', '16', '21', '22', '23']
NO_LAG.push('27') // 延遲會按到下一題
const root = new URL('../src/games/', import.meta.url)
const [count = 40, ...only] = process.argv.slice(2)
const ids = only.length ? only : readdirSync(root).filter((d) => /^game\d+$/.test(d)).map((d) => d.slice(4))

const zero = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : Array.isArray(v) ? [] : undefined]))
const lagged = (bot, n) => {
  const queue = []
  return (sim) => { queue.push(bot(sim)); return queue.length > n ? queue.shift() : zero(queue[0]) }
}

for (const g of ids) {
  const { createSim } = await import(new URL(`game${g}/sim.js`, root))
  const { createBot } = await import(new URL(g === '07' ? 'game07/sim.js' : `game${g}/bot.js`, root))
  const out = []
  for (const [name, h] of Object.entries(HUMANS)) {
    let wins = 0
    for (let s = 1; s <= count; s += 1) {
      const sim = createSim({ seed: s * 7, solo: g === '15' || g === '23' })
      const rnd = createRandom(s * 13 + 1)
      const game = { id: `game${g}`, createBot: (id, o) => createBot(id, { ...o, seed: s * 3 + id * 7, random: rnd, rnd, rng: rnd }) }
      const lag = NO_LAG.includes(g) ? 0 : h.lag
      const human = lagged(distract(game.createBot(0, { level: h.level }), h.lapse, rnd), lag)
      const bot = soloBot(game, 1, 0, rnd, process.env.STRENGTH ?? 'easy')
      for (let k = 0; sim.phase !== 'over' && k < 120 * 700; k += 1) {
        sim.step([human(sim), bot(sim)])
        sim.events.length = 0
      }
      if (sim.winner === 0) wins += 1
    }
    out.push(`${name} ${Math.round((wins / count) * 100)}%`)
  }
  console.log(`game${g}  ${out.join('　')}`)
}
