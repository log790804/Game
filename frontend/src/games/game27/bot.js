// 電腦對手。看到的選項和玩家一樣，差別在看題要多久、多常被錯字騙，以及會不會搶答和潑墨。
import { DIRS, holding } from './sim.js'

const mix = (a, b, k) => a + (b - a) * k

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const k = Math.max(0, Math.min(1, level))
  const slow = Math.max(0, -level) // 連輸時等級會低於 0，再想久一點
  let key = ''
  let wait = 0
  let jump = 9
  let splash = 0
  let nerve = 0
  let save = false // 這一條能量要留著踢炸彈，還是拿來潑墨
  return (sim) => {
    const out = { x: 0, y: 0, left: false, right: false, up: false, down: false, power: false }
    if (!holding(sim)) { key = ''; return out }
    const me = sim.players[id]
    const mine = sim.holder === id
    const press = (i) => { out[DIRS[i]] = out[`${DIRS[i]}Press`] = true; return out }
    const now = `${sim.total}|${sim.round}|${me.bad.length}|${sim.holder}`
    const traps = sim.card.filter((c) => c.typo).length
    if (now !== key) {
      const again = me.bad.length > 0
      key = now
      wait = mix(3.7, 1.35, k) * (0.6 + rnd() * 0.75) * (1 + traps * 0.13) * (again ? 0.45 : 1) * (1 + slow)
      jump = rnd() < mix(0.12, 0.6, k) ? wait * 1.1 : 99
      splash = 0.3 + rnd() * 1.5
      if (me.gauge < 100) save = rnd() < 0.5
      nerve = rnd() < mix(0.45, 0.95, k) ? mix(0.7, 1.3, k) : 0 // 引信剩幾秒時想到要踢回去
      if (mine && sim.kicked) wait *= 0.55 // 剛才已經看過這題
    }
    const dt = 1 / 120
    splash -= dt
    if (me.gauge >= 100 && (mine ? sim.fuse < nerve : !save && splash <= 0)) { out.power = out.powerPress = true; return out }
    // 被潑墨時看得比較慢
    const pace = sim.players[sim.holder].ink > 0 ? 0.5 : 1
    const right = sim.card.findIndex((c) => c.ok)
    // 沒把握時會被錯字騙
    const guess = (miss) => {
      const bait = sim.card.map((c, i) => i).filter((i) => i !== right && !me.bad.includes(i) && (sim.card[i].typo || !traps))
      return rnd() < miss && bait.length ? bait[(rnd() * bait.length) | 0] : right
    }
    if (mine) {
      if (me.stun > 0) return out
      wait -= dt * pace
      if (wait > 0) return out
      wait = 0.4
      return press(guess(traps ? mix(0.12, 0.03, k) + traps * mix(0.05, 0.015, k) : 0.02))
    }
    if (me.sniped || sim.kicked) return out
    jump -= dt * pace
    return jump > 0 ? out : press(guess(mix(0.3, 0.1, k)))
  }
}
