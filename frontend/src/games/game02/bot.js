// 電腦對手：只看得到畫面上的資訊，用「往九個方向各走一小段，挑最安全又打得到目標的」來決定。
// level 越低，反應越慢、判斷越粗。
import { EDGE_X, FIELD, RULES } from './sim.js'
import { DT } from '../../shared/arcade/core.js'

const DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]
const AHEAD = [0.08, 0.18, 0.3, 0.45]

export function createBot(id, { rnd = Math.random, level = 0.6 } = {}) {
  let think = 0
  let move = DIRS[0]
  let want = 0
  let bossWait = 0

  function target(sim, me, f) {
    const s = sim.supply
    if (s && s.y > me.y + 0.6 && s.y < 8.2) return EDGE_X * (id ? -1 : 1)
    let best = null
    let score = -1e9
    for (const e of f.foes) {
      if (e.y < me.y + 0.8 || e.y > FIELD.h) continue
      let near = 0
      for (const o of f.foes) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 1.1) near += 1
      const v = near * 0.6 - Math.abs(e.x - me.x) * 0.8 - e.hp * 0.05 + (e.kind === 'comet' ? 1 : 0)
      if (v > score) { score = v; best = e }
    }
    return best ? best.x : 0
  }

  return (sim) => {
    const me = sim.players[id]
    const f = sim.fields[id]
    const o = { x: 0, y: 0, attack: true, attackPress: false, powerPress: false, skillPress: false }
    think -= 1
    if (think <= 0) {
      think = Math.round(8 + (1 - level) * 34 + rnd() * 8)
      want = target(sim, me, f) + (rnd() - 0.5) * (1 - level) * 1.2
      // 等級低時會漏看一部分威脅
      const seen = () => rnd() < 0.55 + level * 0.45
      const bullets = f.bullets.filter(seen)
      const foes = f.foes.filter(seen)
      let best = 1e9
      for (const d of DIRS) {
        let cost = 0
        for (const t of AHEAD) {
          const x = Math.max(-EDGE_X, Math.min(EDGE_X, me.x + d[0] * RULES.speed * t))
          const y = Math.max(0.45, me.y + d[1] * RULES.speed * t)
          for (const b of bullets) {
            const g = Math.hypot(b.x + b.vx * t - x, b.y + b.vy * t - y)
            if (g < 0.62) cost += (0.62 - g) * 26
          }
          for (const e of foes) {
            const g = Math.hypot(e.x + ((e.x - e.px) / DT) * t - x, e.y + ((e.y - e.py) / DT) * t - y) - e.r
            if (g < 0.7) cost += (0.7 - g) * 26
          }
          cost += Math.abs(x - want) * 0.5 + Math.abs(y - 1.6) * 0.28
        }
        cost += rnd() * (1 - level) * 2.5
        if (cost < best) { best = cost; move = d }
      }
      // 快撞上時翻滾，等級越高越常成功
      if (me.rollCool <= 0 && me.invul <= 0) {
        const close = f.bullets.some((b) => Math.hypot(b.x - me.x, b.y - me.y) < 0.75) || f.foes.some((e) => Math.hypot(e.x - me.x, e.y - me.y) < e.r + 0.65)
        if (close && rnd() < 0.25 + level * 0.6) o.skillPress = true
      }
      bossWait -= 1
      if (me.gauge >= 100) {
        if (rnd() < 0.2 + level * 0.3) o.powerPress = true
      } else if (me.gauge >= 50 && bossWait <= 0) {
        const line = f.foes.filter((e) => Math.abs(e.x - me.x) < 0.7 && e.y > me.y).length
        if (line >= 4 && rnd() < 0.35) o.powerPress = true
        bossWait = 3
      }
    }
    // 已對準目標就別來回抖動
    o.x = Math.abs(me.x - want) < 0.12 && move[1] === 0 && Math.abs(move[0]) === 1 && Math.sign(want - me.x) !== move[0] ? 0 : move[0]
    o.y = move[1]
    return o
  }
}
