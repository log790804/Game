// 練習對手：依路程決定要搶鑰匙、送達、攔截或封路。
import { noInput } from '../../shared/arcade/core.js'
import { cellX, cellY, DIRS, colOf, rowOf } from './maze.js'
import { cellOf, GOAL } from './sim.js'

// 現在用手上的道具划不划算
function wants(sim, id, at) {
  const me = sim.runners[id]
  const foe = sim.runners[1 - id]
  const { key, maze } = sim
  if (me.item === 'boot') return key.holder >= 0
  if (me.item === 'wisp') return key.holder === 1 - id || (key.holder < 0 && !key.fresh)
  const him = cellOf(foe)
  if (key.holder === 1 - id) { const d = maze.distances(GOAL[1 - id]); return d[at] > d[him] + 3 }
  if (key.holder === id) { const d = maze.distances(GOAL[id]); return d[at] > d[him] + 3 }
  const d = maze.distances(cellOf(key))
  return !key.fresh && d[at] > d[him] + 2
}

export function createBot(id, { level = 0.6 } = {}) {
  let think = 0
  let dir = null
  let cool = 0
  let plan = null
  return (sim) => {
    const out = noInput()
    if (sim.phase !== 'fight' || sim.stage !== 'play') return out
    const me = sim.runners[id]
    const foe = sim.runners[1 - id]
    const { key, maze } = sim
    const at = cellOf(me)
    think -= 1
    cool -= 1
    if (me.state !== 'run') return out
    const c = colOf(me.x)
    const r = rowOf(me.y)
    const mid = Math.hypot(me.x - cellX(c), me.y - cellY(r)) < 0.2
    // 到格子中央才重新想路線，不會在轉角抖動
    if (!dir || think <= 0 || (mid && plan !== at)) {
      plan = at
      think = 40
      const mine = key.holder === id
      const ghost = me.super > 0
      let goal = cellOf(key)
      // 鑰匙還沒落下，先順路撿道具
      if (key.fresh && key.air > 0.8 && !me.item && sim.drops.length) {
        const my = maze.distances(at)
        const d = [...sim.drops].sort((a, b) => my[a.cell] - my[b.cell])[0]
        if (my[d.cell] < 6) goal = d.cell
      }
      if (mine) goal = GOAL[id]
      else if (key.holder >= 0) {
        // 攔截：找出對手路線上自己能先到的格子
        const toGoal = maze.distances(GOAL[1 - id])
        const his = maze.distances(cellOf(foe))
        const my = maze.distances(at, { wallCost: 2 })
        let best = Infinity
        goal = cellOf(foe)
        for (let i = 0; i < his.length; i += 1) {
          if (his[i] + toGoal[i] > his[GOAL[1 - id]] + 0.5) continue
          if (my[i] <= his[i] && his[i] < best) { best = his[i]; goal = i }
        }
      }
      const dist = maze.distances(goal, { wallCost: 1.6, ghost })
      let best = Infinity
      for (const d in DIRS) {
        const e = maze.edge(c, r, d)
        if (!e) continue
        const to = e.a === at ? e.b : e.a
        const wall = e.closed && !ghost
        if (wall && !e.crack && e.owner < 0) continue
        let cost = dist[to] + (wall ? 1.6 : 0) + sim.rnd() * (1 - level) * 1.2
        if (maze.shards.some((s) => s.cell === to && s.wait <= 0)) cost -= key.holder < 0 || mine ? 0.3 : 0.1
        if (!me.item && sim.drops.some((s) => s.cell === to)) cost -= 1.2
        // 帶著鑰匙時避開正面的對手
        if (mine && to === cellOf(foe)) cost += 3
        if (cost < best) { best = cost; dir = d }
      }
      if (goal === at) dir = Math.abs(foe.x - me.x) > Math.abs(foe.y - me.y) ? (foe.x > me.x ? 'right' : 'left') : foe.y > me.y ? 'up' : 'down'
    }
    const [dx, dy] = DIRS[dir]
    out.x = dx
    out.y = dy
    const gapX = foe.x - me.x
    const gapY = foe.y - me.y
    const ahead = gapX * dx + gapY * dy
    const side = Math.abs(gapX * dy) + Math.abs(gapY * dx)
    const ready = cool <= 0
    if (me.gauge >= 100 && ready && (key.holder >= 0 || sim.roundTime > 4)) {
      out.attackPress = out.powerPress = true
      cool = 60
    } else if (me.super <= 0 && ready) {
      const e = maze.edge(c, r, dir)
      const bolt = sim.bolts.find((b) => b.by !== id && Math.hypot(b.x - me.x, b.y - me.y) < 1.5)
      const wall = e?.closed && (e.crack || e.owner >= 0)
      if (bolt && sim.rnd() < level * 0.09) {
        // 面向靈火把它打回去
        const w = Math.abs(bolt.x - me.x) > Math.abs(bolt.y - me.y)
        out.x = w ? Math.sign(bolt.x - me.x) : 0
        out.y = w ? 0 : Math.sign(bolt.y - me.y)
        out.attackPress = true
        cool = 40
      } else if (me.item && sim.rnd() < 0.03 && wants(sim, id, at)) { out.powerPress = true; cool = 50 } else if (wall && mid) { out.attackPress = true; cool = 40 }
      else if (side < 0.5 && ahead > 0 && ahead < 1.5 && foe.invul <= 0 && sim.rnd() < 0.05 + level * 0.12) { out.attackPress = true; cool = 70 - level * 30 }
      else if (key.holder === id && !me.item && side < 0.7 && ahead < -0.7 && ahead > -3.4 && me.walls > 0 && sim.rnd() < 0.03 + level * 0.05) { out.powerPress = true; cool = 90 }
    }
    return out
  }
}
