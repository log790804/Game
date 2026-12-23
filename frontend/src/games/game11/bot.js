// 電腦對手：用格子尋路走向目標，對準時開火，並會閃避、反彈與搶補給。
// 只讀取模擬狀態並輸出按鍵，規則和真人完全相同。
import { COLS, FIELD_H, FIELD_W, ROWS, TILE } from './maps.js'
import { DT, noInput } from '../../shared/arcade/core.js'
import { SHOTS, TANK_R } from './sim.js'

export function createBot(id, { level = 0.6, seed = 7 } = {}) {
  let s = seed + id * 101
  const rnd = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  let think = 0
  let path = null
  let goal = null
  let shootIn = 0
  let hold = 0
  let judged = new Set()
  let dodge = 0
  let dodgeX = 0
  let dodgeY = 0
  let stuck = 0
  let lx = 0
  let ly = 0

  const cell = (sim, c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? 'S' : sim.grid[r * COLS + c])

  // Dijkstra：磚牆走得過去，但要花時間打掉
  function route(sim, me, gx, gy) {
    const start = Math.floor(me.y / TILE) * COLS + Math.floor(me.x / TILE)
    const end = Math.floor(gy / TILE) * COLS + Math.floor(gx / TILE)
    const cost = new Float64Array(COLS * ROWS).fill(Infinity)
    const from = new Int32Array(COLS * ROWS).fill(-1)
    const done = new Uint8Array(COLS * ROWS)
    const avoid = new Set()
    for (const b of sim.barrels) avoid.add(b.r * COLS + b.c)
    for (const b of sim.bases) avoid.add(b.r * COLS + b.c)
    for (const m of sim.mines) if (m.owner !== id) avoid.add(Math.floor(m.y / TILE) * COLS + Math.floor(m.x / TILE))
    avoid.delete(end)
    cost[start] = 0
    for (;;) {
      let u = -1
      for (let i = 0; i < cost.length; i += 1) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i
      if (u < 0 || u === end) break
      done[u] = 1
      const c = u % COLS
      const r = (u - c) / COLS
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ch = cell(sim, c + dc, r + dr)
        const v = (r + dr) * COLS + c + dc
        if (ch === 'S' || ch === '~' || avoid.has(v)) continue
        const n = cost[u] + (ch === '#' ? 3.5 : 1)
        if (n < cost[v]) { cost[v] = n; from[v] = u }
      }
    }
    if (from[end] < 0) return null
    const out = []
    for (let v = end; v !== start && v >= 0; v = from[v]) out.unshift(v)
    return out
  }

  // 沿著砲口方向看過去，第一個會打到什麼
  function look(sim, me, dir) {
    const dx = Math.cos(dir)
    const dy = Math.sin(dir)
    let bricks = 0
    for (let d = 24; d < SHOTS.shell.range; d += 8) {
      const x = me.x + dx * d
      const y = me.y + dy * d
      if (x < 0 || y < 0 || x > FIELD_W || y > FIELD_H) return { hit: '', bricks, d }
      const foe = sim.tanks[1 - id]
      if (foe.alive && !foe.hidden && Math.hypot(foe.x - x, foe.y - y) < TANK_R + 7) return { hit: 'foe', bricks, d }
      if (Math.hypot(sim.bases[1 - id].x - x, sim.bases[1 - id].y - y) < 26) return { hit: 'base', bricks, d }
      if (Math.hypot(sim.bases[id].x - x, sim.bases[id].y - y) < 26) return { hit: 'own', bricks, d }
      for (const b of sim.barrels) if (Math.hypot(b.x - x, b.y - y) < 22) return { hit: Math.hypot(b.x - me.x, b.y - me.y) > 130 && Math.hypot(b.x - foe.x, b.y - foe.y) < 95 ? 'foe' : 'barrel', bricks, d }
      const ch = cell(sim, Math.floor(x / TILE), Math.floor(y / TILE))
      if (ch === 'S') return { hit: 'steel', bricks, d }
      if (ch === '#') { bricks += 1; d += TILE - 8 }
    }
    return { hit: '', bricks, d: 999 }
  }

  // 內部以 y 向下計算，送出前換成輸入慣例（上為正）
  return (sim) => {
    const out = decide(sim)
    out.y = -out.y
    return out
  }

  function decide(sim) {
    const me = sim.tanks[id]
    const foe = sim.tanks[1 - id]
    const out = noInput()
    if (!me.alive || sim.phase !== 'fight' || sim.freeze > 0) { hold = 0; if (!me.alive && me.dead > 1.4) out.y = me.id === (Math.floor(sim.time) % 2) ? 1 : -1; return out }
    think -= DT
    shootIn -= DT
    dodge -= DT

    if (think <= 0) {
      think = 0.22 + rnd() * 0.15
      judged = new Set([...judged].slice(-30))
      const base = sim.bases[1 - id]
      const crate = sim.crates.filter((c) => Math.hypot(c.x - me.x, c.y - me.y) < 420)[0]
      const nearFoe = Math.hypot(foe.x - me.x, foe.y - me.y)
      if (crate) goal = crate
      else if (foe.alive && (nearFoe < 300 || foe.hearts < me.hearts)) goal = foe
      else goal = base
      path = route(sim, me, goal.x, goal.y)
      stuck = Math.hypot(me.x - lx, me.y - ly) < 6 ? stuck + 1 : 0
      lx = me.x
      ly = me.y
    }

    // 來襲的砲彈：高手會衝刺反彈，否則往旁邊閃
    for (const b of sim.shots) {
      if (b.owner === id || judged.has(b.id)) continue
      const dx = me.x - b.x
      const dy = me.y - b.y
      const d = Math.hypot(dx, dy)
      const v = Math.hypot(b.vx, b.vy)
      const along = (dx * b.vx + dy * b.vy) / v
      const side = (dx * b.vy - dy * b.vx) / v
      if (along <= 0 || Math.abs(side) > 32 || d > v * 0.2) continue
      judged.add(b.id)
      const roll = rnd()
      if (roll < level * 0.45 && me.dashCd <= 0) {
        out.powerPress = true
        out.x = -b.vx / v
        out.y = -b.vy / v
        return out
      }
      if (roll < level) {
        dodge = 0.22
        const sg = side > 0 ? 1 : -1
        dodgeX = (b.vy / v) * sg
        dodgeY = (-b.vx / v) * sg
      }
    }
    for (const m of sim.meteors) {
      if (m.owner !== id && m.wait <= 0 && Math.hypot(m.x - me.x, m.y - me.y) < 75 && rnd() < level * 0.2) {
        const a = Math.atan2(me.y - m.y, me.x - m.x)
        dodge = 0.15
        dodgeX = Math.cos(a)
        dodgeY = Math.sin(a)
      }
    }

    const dist = Math.hypot(foe.x - me.x, foe.y - me.y)
    if (me.gauge >= 100 && foe.alive && foe.safe <= 0 && dist < 520 && rnd() < 0.02) {
      out.attack = out.attackPress = out.powerPress = true
      return out
    }
    if (dodge > 0) {
      out.x = dodgeX
      out.y = dodgeY
    } else if (path?.length) {
      let v = path[0]
      let tx = ((v % COLS) + 0.5) * TILE
      let ty = (Math.floor(v / COLS) + 0.5) * TILE
      if (Math.hypot(tx - me.x, ty - me.y) < 9 && path.length > 1) {
        path.shift()
        v = path[0]
        tx = ((v % COLS) + 0.5) * TILE
        ty = (Math.floor(v / COLS) + 0.5) * TILE
      }
      const dx = tx - me.x
      const dy = ty - me.y
      // 目標是基地或敵人時保持射擊距離，不用貼上去
      const stop = goal !== foe && goal === sim.bases[1 - id] && look(sim, me, me.dir).hit === 'base' && dist > 120
      if (!stop) {
        if (Math.abs(dx) > 6) out.x = Math.sign(dx)
        if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) { out.y = Math.sign(dy); out.x = 0 }
      }
      if (stuck > 3) { out.x = rnd() < 0.5 ? -1 : 1; out.y = rnd() < 0.5 ? -1 : 1 }
    }

    // 敵人剛好在八個方向之一時，先轉過去再開火
    if (foe.alive && !foe.hidden && dist < 480 && dodge <= 0 && hold <= 0) {
      const a = Math.round(Math.atan2(foe.y - me.y, foe.x - me.x) / (Math.PI / 4)) * (Math.PI / 4)
      if (Math.abs(a - me.dir) > 0.1 && look(sim, me, a).hit === 'foe') {
        out.x = Math.round(Math.cos(a))
        out.y = Math.round(Math.sin(a))
      }
      if (dist < 130 && me.dashCd <= 0 && foe.safe <= 0 && rnd() < level * 0.02) {
        out.powerPress = true
        out.x = (foe.x - me.x) / dist
        out.y = (foe.y - me.y) / dist
      }
    }

    if (hold > 0) {
      hold -= DT
      out.attack = hold > 0
      return out
    }
    if (shootIn <= 0) {
      const v = look(sim, me, me.dir)
      const ahead = v.bricks > 0 && v.d < 70
      if (v.hit === 'foe' || v.hit === 'base' || (v.bricks > 0 && v.hit !== 'own' && path && ahead)) {
        out.attack = out.attackPress = true
        shootIn = 0.42 + (1 - level) * 0.6 * rnd()
        if (rnd() < 0.22 * level && v.hit) hold = 0.72 + rnd() * (0.5 - level * 0.25)
      }
    }
    return out
  }
}
