// 雙塔大戰的平衡檢查：比賽長度與左右公平、電腦強度、只派一種兵與貪心升級的勝率。
// 用法：node scripts/game24-balance.mjs [場數]
import { createRandom, noInput } from '../src/shared/arcade/core.js'
import { createBot } from '../src/games/game24/bot.js'
import { createSim, MATCH, TROOPS, whyNot } from '../src/games/game24/sim.js'

const count = Number(process.argv[2] ?? 60)
const none = () => ({ ...noInput(), order: null })
const bot = (level) => (id, seed) => createBot(id, { level, rnd: createRandom(seed * 17 + id) })
// 照固定順序升級再一直派同樣的兵
const script = ({ ids, income = 0, tower = 0, soup = 4 }) => (id) => {
  let k = 0
  return (sim) => {
    const p = sim.players[id]
    const inp = none()
    if (sim.phase !== 'fight') return inp
    const slot = TROOPS.findIndex((t) => t.id === ids[k % ids.length])
    const o = p.ult <= 0 && sim.units.filter((u) => u.side !== id).length >= soup ? { ult: 'soup' } : p.incomeLv < income ? { upgrade: 'income' } : p.towerLv < tower ? { upgrade: 'tower' } : { deploy: slot }
    if (!whyNot(sim, p, o)) { inp.order = o; if (o.deploy !== undefined) k += 1 }
    return inp
  }
}
function play(a, b, seed) {
  const sim = createSim({ seed })
  const bots = [a(0, seed), b(1, seed)]
  while (sim.phase !== 'over') { sim.step(bots.map((f) => f(sim))); sim.events.length = 0 }
  return sim
}
// 左右各打一半，回傳 a 的勝率
function rate(a, b) {
  let win = 0
  for (let s = 1; s <= count; s += 1) { const w = play(s % 2 ? a : b, s % 2 ? b : a, s * 31).winner; win += w < 0 ? 0.5 : w === (s % 2 ? 0 : 1) ? 1 : 0 }
  return `${Math.round((win / count) * 100)}%`
}
for (const [name, lv] of [['強', 1], ['中', 0.5], ['弱', 0.15]]) {
  const list = Array.from({ length: count }, (_, i) => play(bot(lv), bot(lv), i * 7 + 1))
  const time = list.map((s) => s.clock).sort((x, y) => x - y)
  const sum = (f) => (list.reduce((n, s) => n + f(s.players[0]) + f(s.players[1]), 0) / count / 2).toFixed(1)
  console.log(`${name}對${name}：中位 ${Math.round(time[count >> 1])} 秒，最短 ${Math.round(time[0])} 秒，打滿時間 ${Math.round((list.filter((s) => s.clock >= MATCH.limit - 0.1).length / count) * 100)}%，左邊勝 ${list.filter((s) => s.winner === 0).length}/${count}，每人出兵 ${sum((p) => p.stats.sent)}、擊倒 ${sum((p) => p.stats.kills)}、大招 ${sum((p) => p.stats.soups + p.stats.treats)}、升級 ${sum((p) => p.stats.upgrades)}`)
  const kinds = {}
  for (const s of list) for (const p of s.players) for (const k in p.stats.kinds) kinds[k] = (kinds[k] ?? 0) + p.stats.kinds[k]
  console.log('   出兵比例', TROOPS.map((t) => `${t.name} ${((kinds[t.id] ?? 0) / count / 2).toFixed(1)}`).join('、'))
}
console.log('強對弱', rate(bot(1), bot(0)), '弱(0.15)對中', rate(bot(0.15), bot(0.5)))
for (const t of TROOPS) console.log(`只派${t.name} 對中等電腦`, rate(script({ ids: [t.id] }), bot(0.5)))
console.log('先升滿生意 對搶攻', rate(script({ ids: ['ball', 'squid', 'dog'], income: 3 }), script({ ids: ['ball', 'dog'] })))
console.log('先升滿塔 對搶攻', rate(script({ ids: ['ball', 'squid', 'dog'], tower: 2 }), script({ ids: ['ball', 'dog'] })))
console.log('混著派 對強電腦', rate(script({ ids: ['egg', 'squid', 'ball', 'cloud', 'dog'] }), bot(1)))
