// 電腦對手。和玩家看到一樣的四個選項，差別在要想多久、會唱的歌有多少。
import { DIRS } from './sim.js'

const mix = (a, b, k) => a + (b - a) * k

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const k = Math.max(0, Math.min(1, level))
  const slow = Math.max(0, -level) // 連輸時等級會低於 0，再想久一點
  let song = null
  let knows = false
  let plan = null // 聽歌時要做的事，和什麼時候做
  let wait = 0
  return (sim) => {
    const out = { x: 0, y: 0, left: false, right: false, up: false, down: false }
    const me = sim.players[id]
    const press = (d) => { out[d] = out[`${d}Press`] = true }
    if (sim.song !== song) {
      song = sim.song
      knows = rnd() < mix(0.5, 0.95, k)
      wait = mix(4.2, 2, k) * (0.6 + rnd() * 0.8) * (1 + slow)
      // 會唱才比較敢加碼，偶爾也會虛張聲勢
      plan = { up: rnd() < (knows ? mix(0.2, 0.6, k) : 0.05), down: rnd() < mix(0.4, 0.8, k), at: 2 + rnd() * 6 }
    }
    if (sim.mode === 'listen' && sim.modeT > plan.at) {
      if (plan.up) { plan.up = false; press('up') } else if (plan.down && me.charge >= 100) { plan.down = false; press('down') }
      return out
    }
    if (sim.mode !== 'pick' || me.bad >= 0 || sim.locked(id)) return out
    wait -= 1 / 120
    if (wait > 0) return out
    const { right } = sim.card
    press(DIRS[knows ? right : (right + ((rnd() * 4) | 0)) % 4])
    return out
  }
}
