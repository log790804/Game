// 電腦對手。和玩家看到一樣的四個選項，差別在要想多久、知道答案的機會有多高。
import { DIRS } from './sim.js'

const mix = (a, b, k) => a + (b - a) * k

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const k = Math.max(0, Math.min(1, level))
  const slow = Math.max(0, -level) // 連輸時等級會低於 0，再想久一點
  let asked = null
  let wait = 0
  return (sim) => {
    const out = { x: 0, y: 0, left: false, right: false, up: false, down: false }
    if (sim.mode !== 'pick' || sim.players[id].bad >= 0) return out
    if (sim.card !== asked) { asked = sim.card; wait = mix(6, 2, k) * (0.6 + rnd() * 0.8) * (1 + slow) }
    wait -= 1 / 120
    if (wait > 0) return out
    const { right } = sim.card
    const d = DIRS[rnd() < mix(0.6, 0.95, k) ? right : (right + 1 + ((rnd() * 3) | 0)) % 4]
    out[d] = out[`${d}Press`] = true
    return out
  }
}
