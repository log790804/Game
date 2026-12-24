// 電腦玩家：看得到的資訊與真人相同，靠反應時間與失誤率調整強弱。
import { DIRS, W, H, lengthOf } from './sim.js'

const NAMES = Object.keys(DIRS)

export function createBot(id, { level: base = 0.55, random = Math.random } = {}) {
  let level = base
  let lastHead = ''
  let sawThreat = 0
  let react = 0.2
  let rested = 0
  let missed = false
  const calm = () => 0.5 + (1 - level) * 1.5 // 兩次出招之間的間隔

  // 從某格開始還有多少空間，避免鑽進死路
  function space(sim, start, limit) {
    const seen = new Set([start.x + start.y * W])
    for (const s of sim.snakes) s.cells.forEach((c, i) => { if (i < s.cells.length - 2) seen.add(c.x + c.y * W) })
    const queue = [start]
    let n = 0
    while (queue.length && n < limit) {
      const c = queue.shift()
      n += 1
      for (const d of Object.values(DIRS)) {
        const x = c.x + d.x
        const y = c.y + d.y
        const k = x + y * W
        if (x < 0 || y < 0 || x >= W || y >= H || seen.has(k) || sim.solid(x, y)) continue
        seen.add(k)
        queue.push({ x, y })
      }
    }
    return n
  }

  function lineOfAttack(sim, me, foe, reach) {
    const c = { ...me.cells[0] }
    for (let i = 1; i <= reach; i += 1) {
      c.x += me.dir.x
      c.y += me.dir.y
      if (sim.solid(c.x, c.y) || me.cells.some((o) => o.x === c.x && o.y === c.y)) return false
      const hit = foe.cells.findIndex((o) => o.x === c.x && o.y === c.y)
      if (hit >= 0) return hit > 0 || i > 2
    }
    return false
  }

  return function think(sim) {
    const out = { turns: [], bite: false, guard: false }
    const me = sim.snakes[id]
    const foe = sim.snakes[1 - id]
    if (sim.phase !== 'play' || !me.alive) return out
    rested -= 1 / 120
    // 領先就放鬆一點、落後就認真一點，練習時比較有來有往
    level = Math.max(0.1, Math.min(0.95, base + Math.max(-0.3, Math.min(0.3, (foe.lives - me.lives) * 0.15))))

    // 對手衝過來時，反應夠快才擋
    const threat = (foe.dash > 0 && lineOfAttack(sim, foe, me, 5)) || sim.storms.some((z) => z.target === id && z.t < 0.3)
    sawThreat = threat ? sawThreat + 1 / 120 : 0
    if (!threat) { react = 0.06 + (1 - level) * 0.35 * random(); missed = random() < (1 - level) * 0.6 }
    if (threat && !missed && sawThreat > react && me.pips >= 1 && me.guard <= 0) out.guard = true

    if (me.gauge >= 100 && rested <= 0) {
      rested = 1
      if (random() < 0.6) return { turns: [], bite: true, guard: true }
    }

    const head = me.cells[0]
    const key = `${head.x},${head.y},${me.stun > 0}`
    if (key === lastHead || me.stun > 0) return out
    lastHead = key

    // 往前衝就能圍成一圈，而且圈裡有好東西
    const loop = rested <= 0 && me.dash <= 0 && me.pips >= 1 ? sim.loopAhead(id) : null
    if (loop) {
      const has = (c) => loop.inside.some((q) => q.x === c.x && q.y === c.y)
      const worth = sim.food.filter(has).length + sim.items.filter(has).length * 2 + (foe.alive && has(foe.cells[0]) ? 6 : 0)
      if (worth && random() < 0.2 + level * 0.3 + worth * 0.1) { out.bite = true; rested = calm(); return out }
    }

    if (rested <= 0 && me.dash <= 0 && me.pips >= 1 + (1 - level) && foe.alive && foe.inv <= 0 && lineOfAttack(sim, me, foe, 4) && random() < 0.25 + level * 0.6) {
      out.bite = true
      rested = calm()
      return out
    }

    const targets = [
      ...sim.food.map((f) => ({ x: f.x, y: f.y, v: f.kind === 'gold' ? 4 : 1 })),
      ...(sim.drop ? [{ ...sim.drop, v: 2 + level * 2 }] : []),
      ...sim.items.map((f) => ({ x: f.x, y: f.y, v: 2.2 }))
    ]
    // 有衝刺能量就去找對手的身體
    if (foe.alive && (me.pips >= 2 || me.rage > 0)) {
      const mid = foe.cells[Math.min(foe.cells.length - 1, 3)]
      targets.push({ x: mid.x, y: mid.y, v: me.rage > 0 ? 9 : 1 + level * 1.5 })
    }
    let best = null
    let bestScore = -Infinity
    for (const name of NAMES) {
      const d = DIRS[name]
      if (d.x === -me.dir.x && d.y === -me.dir.y) continue
      const a = sim.ahead(id, d)
      if (a.wall || a.self || (a.hit >= 0 && me.rage <= 0)) continue
      if (sim.warn > 0 && sim.outside(a.next.x, a.next.y, sim.border + 1)) continue
      const need = Math.min(40, lengthOf(me) + 6)
      const room = space(sim, a.next, need)
      let score = room < need ? -40 + room : 0
      for (const t of targets) score = Math.max(score, (room < need ? -40 + room : 0) + (t.v * 10) / (1 + Math.abs(t.x - a.next.x) + Math.abs(t.y - a.next.y)))
      const bomb = sim.bombs.find((b) => b.x === a.next.x && b.y === a.next.y)
      if (bomb) score -= sim.solid(bomb.x + d.x, bomb.y + d.y) || sim.solid(bomb.x + 2 * d.x, bomb.y + 2 * d.y) ? 60 : 0
      if (d === me.dir) score += 0.15
      score += random() * (1 - level) * 4 // 等級低時常繞路，不會每次都走最短的路
      if (score > bestScore) { bestScore = score; best = name }
    }
    if (best && DIRS[best] !== me.dir) out.turns.push(best)
    return out
  }
}
