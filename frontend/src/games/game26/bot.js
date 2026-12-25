// 電腦歌手。和玩家看到一樣的選項，差別在想一個字要多久、多常唱錯，以及會不會用干擾。
import { DIRS, naming, racing } from './sim.js'

const mix = (a, b, k) => a + (b - a) * k

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const k = Math.max(0, Math.min(1, level))
  const slow = Math.max(0, -level) // 連輸時等級會低於 0，再想久一點
  let key = ''
  let wait = 0
  let jam = 0
  // 流行歌搶答：聽到音樂停，想一下就按；單人時電腦唱的結果由規則決定
  function buzzer(sim) {
    const out = { x: 0, y: 0, left: false, right: false, up: false, down: false, power: false }
    const now = `${sim.n}|${sim.mode}|${sim.again}`
    if (now !== key) { key = now; wait = (sim.mode === 'buzz' ? mix(5.5, 1.6, k) * (0.6 + rnd() * 0.9) : 2.5 + rnd()) * (1 + slow) }
    wait -= 1 / 120
    if (wait > 0) return out
    if (sim.mode === 'buzz' || (sim.mode === 'sing' && sim.by === id)) out.power = out.powerPress = true
    else if (sim.mode === 'check' && sim.judge() === id) { const side = rnd() < 0.6 ? 'right' : 'left'; out[side] = out[`${side}Press`] = true }
    wait = 1
    return out
  }
  return (sim) => {
    if (sim.buzz) return buzzer(sim)
    const out = { x: 0, y: 0, left: false, right: false, up: false, down: false, power: false }
    const me = sim.players[id]
    if (!racing(sim) && !naming(sim)) { key = ''; return out }
    const now = `${sim.n}|${me.at}|${me.bad.length}`
    if (now !== key) {
      const start = !key.startsWith(`${sim.n}|`)
      key = now
      wait = naming(sim) ? mix(6.5, 2.6, k) * (0.7 + rnd() * 0.7) : mix(1.25, 0.42, k) * (0.7 + rnd() * 0.6) + (start ? mix(0.9, 0.35, k) : 0)
      wait *= 1 + slow * 2.5
      jam = 0.4 + rnd() * 1.6
    }
    if (me.stun > 0 || me.out || me.done >= 0) return out
    wait -= 1 / 120
    jam -= 1 / 120
    if (me.gauge >= 100 && jam <= 0 && sim.players[1 - id].done < 0) { out.power = out.powerPress = true; return out }
    if (wait > 0) return out
    const card = sim.card(me)
    const good = rnd() < mix(0.8, 0.97, k) - me.jam * 0.04
    const left = [0, 1, 2, 3].filter((i) => !me.bad.includes(i))
    const wrong = left.filter((i) => i !== card.right)
    const want = good || !wrong.length ? card.right : wrong[(rnd() * wrong.length) | 0]
    const slot = [0, 1, 2, 3].find((s) => sim.slot(me, s) === want)
    out[DIRS[slot]] = out[`${DIRS[slot]}Press`] = true
    wait = 0.3
    return out
  }
}
