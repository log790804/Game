// 電腦玩家：看得到音符，但按下的時間帶有誤差，等級越高越準。
import { createRandom } from '../../shared/arcade/core.js'
import { has, LANES } from './chart.js'

export function createBot(id, { level = 0.6, seed = 7 } = {}) {
  const rnd = createRandom(seed * 31 + id)
  const spread = 0.014 + (1 - level) * 0.075
  const plans = new WeakMap()
  const wobble = () => (rnd() + rnd() + rnd() - 1.5) * 1.33 * spread
  let slot = -1
  let wait = 0
  let picking = 0
  let mash = 0

  return (sim) => {
    const p = sim.players[id]
    const out = {}
    if (sim.phase === 'pick') {
      // 選歌讓給對手（自己選隨機），難度固定標準
      picking += 1
      if (picking % 70 === 0 && sim.pick.step[id] < 2) out[sim.pick.step[id] ? 'l2Press' : 'l3Press'] = true
      return out
    }
    if (sim.phase !== 'fight' || sim.hold > 0) return out
    for (const n of p.notes) {
      if (n.t > sim.song + 0.2) break
      if (n.state === 'hold') { out[`l${n.lane}`] = true; continue }
      if (n.state !== 'wait') continue
      if (n.roll) {
        if (sim.song < n.t || sim.song > n.t + n.len) continue
        mash += (4 + level * 5 + rnd() * 2) / 120
        if (mash >= 1) { mash = 0; out[`l${1 + Math.floor(rnd() * 2)}Press`] = true }
        continue
      }
      if (!plans.has(n)) plans.set(n, rnd() < (1 - level) * (p.jam ? 0.3 : 0.14) ? Infinity : n.t + wobble() * (p.jam ? 1.4 : 1))
      if (sim.song >= plans.get(n)) {
        const lane = n.duel ? 1 : n.lane
        plans.set(n, Infinity)
        out[`l${lane}Press`] = out[`l${lane}`] = true
      }
    }
    // 輪到自己出題時，在八分音符上隨機下題
    const { chart } = sim
    if (sim.mash) {
      mash += (4.5 + level * 4.5 + rnd() * 2) / 120
      if (mash >= 1) { mash = 0; out[`l${Math.floor(rnd() * LANES)}Press`] = true }
      return out
    }
    if (chart.bars[sim.bar] && has(chart.bars[sim.bar].writer, id)) {
      const s = Math.floor(sim.song / (chart.step * 2))
      if (s !== slot) {
        slot = s
        if (rnd() < 0.45 + level * 0.3) out[`l${Math.floor(rnd() * LANES)}Press`] = true
      }
    }
    if (p.gauge >= 100) {
      wait += 1
      if (wait > 60 + (1 - level) * 400) { wait = 0; out.skillPress = true }
    }
    return out
  }
}
