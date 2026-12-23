// 電腦對手：每幾步看幾個角度，估算能消多少，再轉過去發射。
import { noInput } from '../../shared/arcade/core.js'
import { at, depth, eachCell, floating, groupAt, neighbors, RULES, settle, STONE, trace } from './sim.js'

const N = 56
export function createBot(id, { level = 0.55 } = {}) {
  let i = 0
  let best = null
  let wait = 0
  let version = ''

  function value(b, cell, ammo) {
    const [r, c] = cell
    const color = settle(b, r, c, ammo)
    const group = groupAt(b, r, c, color)
    const low = r * 0.35
    if (group.length < 3) {
      const near = neighbors(b, r, c).filter(([p, q]) => at(b, p, q)?.color === color).length
      return near * 1.6 - low - (r >= RULES.danger ? 20 : 0)
    }
    const gone = new Set(group.map(([p, q]) => p * 100 + q))
    let extra = 0
    for (const [p, q] of group) {
      if (at(b, p, q)?.item) extra += 3
      for (const [u, v] of neighbors(b, p, q)) if (at(b, u, v)?.color === STONE && !gone.has(u * 100 + v)) { gone.add(u * 100 + v); extra += 1.2 }
    }
    return 5 + group.length + extra + floating(b, gone).length * (1 + level) + r * 0.25
  }

  return (sim) => {
    const inp = noInput()
    const b = sim.boards[id]
    if (sim.phase !== 'fight' || sim.between > 0) { i = 0; best = null; return inp }
    const v = `${sim.round}/${b.fed}/${b.current}/${b.next}/${b.stats.popped}`
    if (v !== version) { version = v; i = 0; best = null; wait = 0.12 + (1 - level) * (0.5 + sim.rnd() * 1.4) }
    if (i < N) {
      for (let k = 0; k < 3 && i < N; k += 1, i += 1) {
        const angle = -1.2 + (2.4 * i) / (N - 1)
        const t = trace(b, angle, sim.orb)
        const noise = (sim.rnd() - 0.5) * (1 - level) * 13
        if (t.orb) {
          const threat = sim.orb.lane * (id ? 1 : -1)
          const score = (depth(b) > 8 ? 1 : 4) + threat * 2.5 + noise
          if (!best || score > best.score) best = { angle, score, swap: false }
        } else if (t.cell) {
          for (const swap of [false, true]) {
            const score = value(b, t.cell, swap ? b.next : b.current) + noise - (swap ? 0.4 : 0)
            if (!best || score > best.score) best = { angle, score, swap }
          }
        }
      }
      return inp
    }
    wait -= 1 / 120
    if (b.gauge >= RULES.quakeCost && b.gauge < 100 && depth(b) > 8) {
      let stones = 0
      eachCell(b, (c) => { if (c.color === STONE) stones += 1 })
      if (stones > 5) { inp.power = inp.powerPress = true; return inp }
    }
    if (!best) { i = 0; return inp }
    const diff = best.angle - b.angle
    if (Math.abs(diff) > 0.02) {
      // 快到時放開重按，改用微調速度
      if (Math.abs(diff) > 0.12 || b.turn < 0.06) inp.x = Math.sign(diff)
      return inp
    }
    if (wait > 0 || b.reload > 0 || b.ice > 0 || b.shots.length) return inp
    if (b.gauge >= 100 && depth(b) > 6) { inp.power = inp.powerPress = true; return inp }
    if (best.swap) { inp.down = inp.downPress = true; best.swap = false; version = `${sim.round}/${b.fed}/${b.next}/${b.current}/${b.stats.popped}`; return inp }
    inp.attack = inp.attackPress = true
    best = null
    i = 0
    wait = 0.15
    return inp
  }
}
