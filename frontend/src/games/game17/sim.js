// 迷宮競速的規則：搶中央的鑰匙，帶進對面自己顏色的終點。先拿 6 分獲勝。
// 沒有任何畫面相依，可直接用 Node 測試。
import { approach, clamp, chord, createCore, damp, DT, gain, noInput } from '../../shared/arcade/core.js'
import { cellId, cellX, cellY, COLS, colOf, createMaze, DIRS, LANE, mirrorCell, OPPOSITE, PITCH, rowOf, ROWS, WALL } from './maze.js'

export { DT, noInput }

export const RULES = {
  points: 6, seconds: 180, keyDelay: 3,
  speed: 5.2, carry: 0.8, accel: 60,
  size: 0.3, // 角色碰撞箱半邊長
  slash: { start: 0.06, end: 0.2, total: 0.36, quick: 0.23, rest: 0.12, lunge: 9, reach: 1.3 },
  stun: 0.62, slam: 0.28, invul: 0.65, knock: 12,
  walls: 2, wallRefill: 4.5, wallLife: 5,
  superTime: 2.4, superCast: 0.4, superSpeed: 7.4,
  shiftEvery: 6, shiftWarn: 1.6,
  guardAt: 13, guardSpeed: 2.5,
  dropEvery: 9, hasteTime: 2.6, haste: 1.42, hasteCarry: 1.12,
  bolt: { speed: 6.6, back: 1.6, life: 4.5, stun: 0.5 },
  nearGoal: 3.4
}
// 道具：地上撿到後，下一次按石牆鍵會先用掉
export const ITEMS = ['boot', 'wisp', 'swap']
// 第二回合起，每回合輪流換一種規則
export const TWISTS = ['dark', 'gold', 'crack', 'guard']
const MID = (ROWS - 1) / 2
const START = [cellId(0, MID), cellId(COLS - 1, MID)]
export const GOAL = [START[1], START[0]]
export const spot = (id) => ({ x: cellX(id % COLS), y: cellY(Math.floor(id / COLS)) })
export const cellOf = (o) => cellId(colOf(o.x), rowOf(o.y))
const REACH = PITCH / 2

function createRunner(id) {
  const s = spot(START[id])
  return {
    id, x: s.x, y: s.y, px: s.x, py: s.y, vx: 0, vy: 0, dir: id ? 'left' : 'right', newest: null,
    state: 'run', t: 0, moving: false, invul: 0, rest: 0, struck: false, slammed: false,
    gauge: 0, walls: RULES.walls, refill: 0, super: 0, portWait: 0, touch: 0, item: null, haste: 0, quick: false,
    stats: { hits: 0, steals: 0, broken: 0, supers: 0 }
  }
}

export function createSim(opts = {}) {
  const sim = createCore({ seconds: RULES.seconds, ...opts }, {
    runners: [createRunner(0), createRunner(1)], scores: [0, 0], round: 1, roundTime: 0,
    stage: 'play', stageLeft: 0, sudden: false, maze: null, shiftIn: RULES.shiftEvery, shifting: null,
    key: { x: 0, y: 0, px: 0, py: 0, holder: -1, air: 0, ban: -1, banLeft: 0, dropped: false },
    guard: { on: false, x: 0, y: 0, px: 0, py: 0, daze: 0, speed: 0 },
    drops: [], dropIn: 0, bolts: [], twist: null
  })
  const { runners, key, guard } = sim
  sim.moving = () => [...runners, key, guard, ...sim.bolts]
  const decks = {}
  // 洗好的牌抽完才重洗，每種都輪得到
  function draw(name, list) {
    if (!decks[name]?.length) {
      const a = [...list]
      for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(sim.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
      decks[name] = a
    }
    return decks[name].pop()
  }

  function newRound() {
    sim.maze = createMaze(sim.rnd)
    sim.roundTime = 0
    sim.twist = sim.round > 1 ? draw('twist', TWISTS) : null
    if (sim.twist === 'crack') sim.maze.edges.forEach((e) => { if (e.closed) e.crack = true })
    sim.bolts.length = 0
    placeDrops()
    sim.shiftIn = RULES.shiftEvery
    sim.shifting = null
    Object.assign(key, { x: 0, y: 0, px: 0, py: 0, holder: -1, air: RULES.keyDelay, ban: -1, banLeft: 0, dropped: false, fresh: true })
    Object.assign(guard, { on: false, x: 0, y: 0, px: 0, py: 0, daze: 0, speed: RULES.guardSpeed + (sim.twist === 'guard' ? 0.4 : 0) })
    for (const p of runners) {
      const s = spot(START[p.id])
      Object.assign(p, { ...s, px: s.x, py: s.y, vx: 0, vy: 0, dir: p.id ? 'left' : 'right', state: 'run', t: 0, moving: false, invul: 0, rest: 0, walls: RULES.walls, refill: 0, super: 0, portWait: 0, touch: 0, item: null, haste: 0, quick: false })
    }
  }
  // 兩側對稱各放一個相同的道具，誰都不吃虧
  function placeDrops() {
    const { maze } = sim
    const from = maze.distances(START[0])
    const centre = cellId((COLS - 1) / 2, MID)
    const cells = []
    for (let id = 0; id < COLS * ROWS; id += 1) if (id !== centre && id % COLS < COLS / 2 && !maze.portals.includes(id) && from[id] >= 2 && from[id] <= 7 && mirrorCell(id) !== id) cells.push(id)
    const kind = draw('item', ITEMS)
    sim.drops.length = 0
    sim.dropIn = RULES.dropEvery
    if (!cells.length) return
    const id = cells[Math.floor(sim.rnd() * cells.length)]
    for (const cell of [id, mirrorCell(id)]) sim.drops.push({ kind, cell, ...spot(cell) })
    sim.emit('drops', { kind, list: [...sim.drops] })
  }
  newRound()

  // ---- 移動與碰撞 ----
  const ghost = (p) => p.id === 1 && p.super > 0
  const ram = (p) => p.id === 0 && p.super > 0
  const boundX = cellX(COLS - 1) + LANE / 2 - RULES.size
  const boundY = cellY(ROWS - 1) + LANE / 2 - RULES.size
  function blocked(x, y, s = RULES.size) {
    const c = colOf(x)
    const r = rowOf(y)
    const dx = x - cellX(c)
    const dy = y - cellY(r)
    const ox = Math.abs(dx) + s > LANE / 2 + 1e-6
    const oy = Math.abs(dy) + s > LANE / 2 + 1e-6
    if (ox && oy) return true // 牆角的石柱
    if (ox) return !sim.maze.open(c, r, dx > 0 ? 'right' : 'left')
    if (oy) return !sim.maze.open(c, r, dy > 0 ? 'up' : 'down')
    return false
  }
  // 依軸向移動；回傳是否撞到牆
  function shove(p, dx, dy) {
    let hit = false
    for (const [ax, d] of [['x', dx], ['y', dy]]) {
      if (!d) continue
      const to = p[ax] + d
      const bound = ax === 'x' ? boundX : boundY
      const next = clamp(to, -bound, bound)
      if (next !== to) hit = true
      if (ghost(p) || !blocked(ax === 'x' ? next : p.x, ax === 'y' ? next : p.y)) p[ax] = next
      else hit = true
    }
    return hit
  }
  // 兩點之間沒有牆
  const clear = (ax, ay, bx, by) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.15)
    for (let i = 1; i < n; i += 1) if (blocked(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, 0.02)) return false
    return true
  }
  // 牆升起或必殺結束時，把卡在牆裡的人推回最近的通道
  function unstick(p) {
    if (!blocked(p.x, p.y)) return
    const c = colOf(p.x)
    const r = rowOf(p.y)
    const m = LANE / 2 - RULES.size
    p.x = clamp(p.x, cellX(c) - m, cellX(c) + m)
    p.y = clamp(p.y, cellY(r) - m, cellY(r) + m)
  }

  function breakWall(e, by, dir) {
    if (!e?.closed) return false
    const mine = e.owner
    Object.assign(e, { closed: false, crack: false, owner: -1, left: 0, warn: 0 })
    if (sim.shifting?.list.includes(e)) sim.shifting.list.splice(sim.shifting.list.indexOf(e), 1)
    sim.emit('break', { by, edge: e, x: e.x, y: e.y, dir, conjured: mine })
    if (by >= 0) runners[by].stats.broken += 1
    return true
  }

  // ---- 鑰匙 ----
  function dropKey(p) {
    if (key.holder !== p.id) return
    // 落在格子中央，不會卡進牆裡
    const s = spot(cellOf(p))
    Object.assign(key, { holder: -1, x: s.x, y: s.y, px: p.x, py: p.y, air: 0.22, ban: p.id, banLeft: 0.95, dropped: true })
    sim.emit('drop', { id: p.id, x: s.x, y: s.y })
  }

  function stun(p, { dx = 0, dy = 0, k = 1, by = -1, time = RULES.stun, kind = 'slash' } = {}) {
    Object.assign(p, { state: 'stun', t: 0, stunFor: time, vx: dx * RULES.knock * k, vy: dy * RULES.knock * k, slammed: false, invul: time + RULES.invul, moving: false })
    if (dx || dy) p.dir = dx > 0 ? 'left' : dx < 0 ? 'right' : dy > 0 ? 'down' : 'up'
    const had = key.holder === p.id
    sim.emit('hit', { id: p.id, by, x: p.x, y: p.y, dx, dy, k, kind, steal: had })
    // 在終點門前被攔下
    const g = spot(GOAL[p.id])
    if (had && by >= 0 && Math.hypot(p.x - g.x, p.y - g.y) < RULES.nearGoal) {
      gain(sim, runners[by], 15)
      sim.emit('save', { id: by, x: p.x, y: p.y })
    }
    dropKey(p)
    gain(sim, p, 12)
    if (by >= 0) {
      runners[by].stats.hits += 1
      gain(sim, runners[by], 14)
    }
    sim.hitstop(had ? 0.12 : 0.075)
  }

  // ---- 動作 ----
  function conjure(p) {
    const c = colOf(p.x)
    const r = rowOf(p.y)
    const back = OPPOSITE[p.dir]
    const e = sim.maze.edge(c, r, back)
    if (p.walls < 1 || !e || e.closed || e.warn > 0) { sim.emit('fail', { id: p.id, x: p.x, y: p.y, empty: p.walls < 1 }); return }
    p.walls -= 1
    Object.assign(e, { closed: true, crack: false, owner: p.id, left: RULES.wallLife })
    sim.emit('wall', { id: p.id, edge: e, x: e.x, y: e.y })
    const o = runners[1 - p.id]
    const [bx, by] = DIRS[back]
    // 剛好踩在牆上的對手會被頂飛；自己則推到前方
    if (Math.abs(o.x - e.x) < e.hx + 0.28 && Math.abs(o.y - e.y) < e.hy + 0.28 && !ghost(o)) {
      if (bx) o.x = e.x + bx * (WALL / 2 + RULES.size + 0.01)
      else o.y = e.y + by * (WALL / 2 + RULES.size + 0.01)
      if (o.invul <= 0 && o.super <= 0) stun(o, { dx: bx, dy: by, k: 0.6, by: p.id, kind: 'wall' })
    }
    unstick(p)
    unstick(o)
  }

  function useItem(p) {
    const kind = p.item
    const o = runners[1 - p.id]
    p.item = null
    if (kind === 'boot') p.haste = RULES.hasteTime
    else if (kind === 'wisp') sim.bolts.push({ id: sim.nextId++, by: p.id, x: p.x, y: p.y, px: p.x, py: p.y, to: -1, speed: RULES.bolt.speed, left: RULES.bolt.life })
    else {
      const at = [p.x, p.y]
      Object.assign(p, { x: o.x, y: o.y })
      Object.assign(o, { x: at[0], y: at[1] })
      // 換位後不會馬上被傳送陣帶走
      for (const q of runners) { Object.assign(q, { px: q.x, py: q.y, portWait: Math.max(q.portWait, 0.6) }); if (!ghost(q)) unstick(q) }
      sim.hitstop(0.16)
    }
    sim.emit('use', { id: p.id, kind, x: p.x, y: p.y, x0: o.x, y0: o.y })
  }

  // 追蹤靈火沿著通道追人；一刀可以打回去
  function updateBolts() {
    const { maze, bolts } = sim
    for (const b of bolts) {
      const o = runners[1 - b.by]
      b.left -= DT
      const here = cellOf(b)
      let tx = o.x
      let ty = o.y
      if (!(Math.hypot(o.x - b.x, o.y - b.y) < 3 && clear(b.x, b.y, o.x, o.y))) {
        const c = spot(here)
        if (b.to < 0 || b.to === here || !linked(here, b.to)) {
          // 先到格子中央才轉彎，不會切過牆角
          if (Math.hypot(b.x - c.x, b.y - c.y) > 0.08) b.to = -1
          else {
            const dist = maze.distances(cellOf(o))
            const port = maze.portals.indexOf(here)
            const other = port >= 0 ? maze.portals[1 - port] : -1
            if (other >= 0 && dist[other] < dist[here]) {
              const s = spot(other)
              sim.emit('boltPort', { x0: b.x, y0: b.y, x: s.x, y: s.y })
              Object.assign(b, { x: s.x, y: s.y, px: s.x, py: s.y })
              continue
            }
            let best = Infinity
            for (const d in DIRS) {
              if (!maze.open(here % COLS, Math.floor(here / COLS), d)) continue
              const e = maze.edge(here % COLS, Math.floor(here / COLS), d)
              const to = e.a === here ? e.b : e.a
              if (dist[to] < best) { best = dist[to]; b.to = to }
            }
          }
        }
        const t = b.to >= 0 ? spot(b.to) : c
        tx = t.x
        ty = t.y
      } else b.to = -1
      const d = Math.hypot(tx - b.x, ty - b.y)
      const step = Math.min(d, b.speed * DT)
      if (d > 1e-6) { b.x += ((tx - b.x) / d) * step; b.y += ((ty - b.y) / d) * step }
      if (Math.hypot(o.x - b.x, o.y - b.y) < 0.45) {
        b.left = 0
        if (o.invul <= 0 && o.super <= 0) {
          const w = Math.abs(b.x - b.px) >= Math.abs(b.y - b.py)
          stun(o, { dx: w ? Math.sign(b.x - b.px) : 0, dy: w ? 0 : Math.sign(b.y - b.py), k: 0.55, by: b.by, time: RULES.bolt.stun, kind: 'bolt' })
        }
      } else if (blocked(b.x, b.y, 0.02)) {
        // 剛好有牆升起
        b.left = 0
        for (const dir in DIRS) {
          const e = maze.edge(colOf(b.x), rowOf(b.y), dir)
          if (e?.closed && e.owner >= 0 && Math.abs(b.x - e.x) < e.hx + 0.1 && Math.abs(b.y - e.y) < e.hy + 0.1) breakWall(e, -1, dir)
        }
      }
      if (b.left <= 0) sim.emit('boltEnd', { id: b.by, x: b.x, y: b.y })
    }
    sim.bolts = bolts.filter((b) => b.left > 0)
  }
  function linked(a, b) {
    for (const d in DIRS) {
      const e = sim.maze.edge(a % COLS, Math.floor(a / COLS), d)
      if (e && !e.closed && (e.a === b || e.b === b)) return true
    }
    return false
  }

  function slash(p) {
    Object.assign(p, { state: 'slash', t: 0, struck: false, quick: false, moving: false })
    sim.emit('slash', { id: p.id, x: p.x, y: p.y, dir: p.dir })
  }

  function strike(p) {
    const [dx, dy] = DIRS[p.dir]
    const o = runners[1 - p.id]
    const e = sim.maze.edge(colOf(p.x), rowOf(p.y), p.dir)
    if (e?.closed && (e.crack || e.owner >= 0)) {
      const gap = Math.abs(dx ? e.x - p.x : e.y - p.y)
      if (gap < 1.05) { breakWall(e, p.id, p.dir); sim.hitstop(0.05) }
    }
    const reach = (t) => {
      const ax = (t.x - p.x) * dx + (t.y - p.y) * dy
      const side = Math.abs((t.x - p.x) * dy) + Math.abs((t.y - p.y) * dx)
      return ax > -0.4 && ax < RULES.slash.reach && side < 0.62
    }
    if (guard.on && guard.daze <= 0 && reach(guard)) {
      guard.daze = 2.2
      p.struck = true
      sim.emit('guardHit', { by: p.id, x: guard.x, y: guard.y })
      sim.hitstop(0.08)
      gain(sim, p, 6)
    }
    for (const b of sim.bolts) {
      if (b.by === p.id || !reach(b)) continue
      Object.assign(b, { by: p.id, to: -1, speed: b.speed + RULES.bolt.back, left: RULES.bolt.life })
      p.quick = true
      sim.emit('reflect', { id: p.id, x: b.x, y: b.y })
      sim.hitstop(0.07)
      gain(sim, p, 6)
    }
    if (p.struck || !reach(o) || o.invul > 0 || !clear(p.x, p.y, o.x, o.y)) return
    p.struck = true
    // 面對面同時出招：彈開，誰都不掉鑰匙
    if (o.state === 'slash' && o.t < RULES.slash.end && o.dir === OPPOSITE[p.dir]) {
      for (const [f, s] of [[p, -1], [o, 1]]) Object.assign(f, { state: 'recoil', t: 0, vx: dx * s * 9, vy: dy * s * 9, struck: true, invul: 0.25 })
      sim.emit('clash', { x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 })
      sim.hitstop(0.13)
      return
    }
    if (o.super > 0) { p.state = 'recoil'; p.t = 0; p.vx = -dx * 9; p.vy = -dy * 9; sim.emit('armor', { id: o.id, x: o.x, y: o.y }); return }
    p.quick = true // 打中就提早收招，可以馬上去撿鑰匙
    stun(o, { dx, dy, by: p.id })
  }

  function unleash(p) {
    Object.assign(p, { gauge: 0, super: RULES.superTime + RULES.superCast, state: 'cast', t: 0, vx: 0, vy: 0, moving: false })
    p.stats.supers += 1
    sim.emit('super', { id: p.id, x: p.x, y: p.y })
    sim.hitstop(0.35)
  }

  // 選擇要走的方向：剛按下的方向優先，走不通就沿用另一個，轉角不必按得很準
  function steer(p, inp) {
    const want = []
    if (inp.x) want.push(inp.x > 0 ? 'right' : 'left')
    if (inp.y) want.push(inp.y > 0 ? 'up' : 'down')
    if (!want.length) { p.held = null; return null }
    const before = p.held ?? []
    for (const d of want) if (!before.includes(d)) p.newest = d
    p.held = want
    if (want.length === 2 && want[1] === p.newest) want.reverse()
    const c = colOf(p.x)
    const r = rowOf(p.y)
    for (const d of want) {
      const [dx, dy] = DIRS[d]
      const along = (p.x - cellX(c)) * dx + (p.y - cellY(r)) * dy
      const e = sim.maze.edge(c, r, d)
      if (along < -0.04 || (e && (!e.closed || ghost(p) || ram(p)))) return { d, go: true }
    }
    return { d: want[0], go: false }
  }

  function walk(p, inp) {
    const s = steer(p, inp)
    const carrying = key.holder === p.id
    const top = (p.super > 0 ? RULES.superSpeed : RULES.speed) * (p.haste > 0 ? (carrying ? RULES.hasteCarry : RULES.haste) : carrying ? RULES.carry : 1)
    p.moving = false
    if (!s) { p.vx = approach(p.vx, 0, RULES.accel * DT); p.vy = approach(p.vy, 0, RULES.accel * DT) } else {
      const [dx, dy] = DIRS[s.d]
      p.dir = s.d
      const c = colOf(p.x)
      const r = rowOf(p.y)
      if (!s.go) {
        // 頂著牆：靠到牆邊就停
        const room = LANE / 2 - RULES.size - ((p.x - cellX(c)) * dx + (p.y - cellY(r)) * dy)
        p.vx = p.vy = 0
        if (room > 0) shove(p, dx * Math.min(room, top * 0.5 * DT), dy * Math.min(room, top * 0.5 * DT))
        return
      }
      if (ram(p)) {
        const e = sim.maze.edge(c, r, s.d)
        if (e?.closed && Math.abs(dx ? e.x - p.x : e.y - p.y) < WALL / 2 + RULES.size + 0.12) { breakWall(e, p.id, s.d); sim.hitstop(0.03) }
      }
      const speed = Math.min(top, Math.hypot(p.vx, p.vy) + RULES.accel * DT)
      // 先對齊通道中線，再往前；兩段共用同一步的距離，速度不變
      const off = dx ? cellY(r) - p.y : cellX(c) - p.x
      let step = speed * DT
      const align = Math.sign(off) * Math.min(Math.abs(off), Math.abs(off) > LANE / 2 - RULES.size ? step : step * 0.4)
      if (align) shove(p, dx ? 0 : align, dx ? align : 0)
      if (Math.abs(off) > LANE / 2 - RULES.size) step -= Math.abs(align)
      shove(p, dx * step, dy * step)
      p.vx = dx * speed
      p.vy = dy * speed
      p.moving = true
    }
    if (!s && (p.vx || p.vy)) shove(p, p.vx * DT, p.vy * DT)
  }

  function control(p, inp) {
    p.t += DT
    p.invul = Math.max(0, p.invul - DT)
    p.rest = Math.max(0, p.rest - DT)
    p.portWait = Math.max(0, p.portWait - DT)
    p.touch = Math.max(0, p.touch - DT)
    p.haste = Math.max(0, p.haste - DT)
    if (p.walls < RULES.walls) {
      p.refill += DT
      if (p.refill >= RULES.wallRefill) { p.refill = 0; p.walls += 1 }
    }
    if (p.super > 0 && p.state !== 'cast') {
      p.super -= DT
      if (p.super <= 0) { p.super = 0; unstick(p); p.invul = 0.3; sim.emit('superEnd', { id: p.id, x: p.x, y: p.y }) }
    }
    const both = chord(p, inp)
    if (inp.attackPress) p.wantSlash = 0.14
    if (inp.powerPress) p.wantWall = 0.1
    p.wantSlash = Math.max(0, (p.wantSlash ?? 0) - DT)
    p.wantWall = Math.max(0, (p.wantWall ?? 0) - DT)
    const { slash: S } = RULES
    switch (p.state) {
      case 'run':
        if (both && p.gauge >= 100 && p.super <= 0) { p.wantSlash = p.wantWall = 0; unleash(p); return }
        if (p.super <= 0) {
          // 能量滿時稍等一下，確認不是要同時按出必殺技
          const hold = p.gauge >= 100 ? 0.06 : 0
          if (p.wantSlash > 0 && p.rest <= 0 && p.attackAge >= hold) { p.wantSlash = 0; turn(p, inp); slash(p); return }
          if (p.wantWall > 0 && p.powerAge >= hold) { p.wantWall = 0; if (p.item) useItem(p); else conjure(p) }
        }
        walk(p, inp)
        break
      case 'slash': {
        const [dx, dy] = DIRS[p.dir]
        if (both && p.gauge >= 100) { unleash(p); return }
        const on = p.t > S.start && p.t < S.end
        if (on) {
          if (!p.struck) shove(p, dx * S.lunge * DT, dy * S.lunge * DT)
          centre(p, dx)
          strike(p)
        }
        if (p.state === 'slash' && p.t >= (p.quick ? S.quick : S.total)) { p.state = 'run'; p.t = 0; p.rest = S.rest; p.vx = p.vy = 0 }
        break
      }
      case 'stun': case 'recoil': {
        const fast = Math.hypot(p.vx, p.vy)
        const wall = shove(p, p.vx * DT, p.vy * DT)
        if (wall && fast > 5 && !p.slammed) {
          p.slammed = true
          if (p.state === 'stun') { p.stunFor += RULES.slam; p.invul += RULES.slam }
          sim.emit('slam', { id: p.id, x: p.x, y: p.y, dx: Math.sign(Math.round(p.vx)), dy: Math.sign(Math.round(p.vy)) })
          p.vx *= -0.25
          p.vy *= -0.25
        }
        p.vx = damp(p.vx, 7)
        p.vy = damp(p.vy, 7)
        if (p.t >= (p.state === 'stun' ? p.stunFor : 0.26)) { p.state = 'run'; p.t = 0; p.vx = p.vy = 0 }
        break
      }
      case 'cast':
        if (p.t >= RULES.superCast) { p.state = 'run'; p.t = 0; p.super = RULES.superTime; sim.emit('superGo', { id: p.id, x: p.x, y: p.y }) }
        break
      default:
    }
  }
  function centre(p, dx) {
    const off = dx ? cellY(rowOf(p.y)) - p.y : cellX(colOf(p.x)) - p.x
    const m = Math.sign(off) * Math.min(Math.abs(off), 4 * DT)
    shove(p, dx ? 0 : m, dx ? m : 0)
  }
  // 出招前可瞬間轉向
  function turn(p, inp) {
    const d = steer(p, inp)
    if (d) p.dir = d.d
  }

  // ---- 迷宮變形 ----
  function planShift() {
    const { maze } = sim
    const free = maze.edges.filter((e) => e.owner < 0 && maze.mirror(e).owner < 0 && e.id <= maze.mirror(e).id && e.closed === maze.mirror(e).closed)
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const pool = [...free]
      const list = []
      // 兩組升起、兩組降下，讓路線真的改變
      for (const closed of [true, false, true, false]) {
        const opts = pool.filter((e) => e.closed === closed)
        if (!opts.length) continue
        const e = opts[Math.floor(sim.rnd() * opts.length)]
        pool.splice(pool.indexOf(e), 1)
        list.push(...new Set([e, maze.mirror(e)]))
      }
      const flip = () => list.forEach((e) => { e.closed = !e.closed })
      flip()
      const good = maze.connected()
      flip()
      if (good) return list
    }
    return null
  }
  function updateShift() {
    if (sim.shifting) {
      const s = sim.shifting
      s.left -= DT
      s.list.forEach((e) => { e.warn = Math.max(0.001, s.left) })
      if (s.left <= 0) {
        for (const e of s.list) {
          e.warn = 0
          if (e.owner >= 0) continue
          e.closed = !e.closed
          e.crack = e.closed && sim.twist === 'crack'
        }
        sim.emit('shift', { list: [...s.list] })
        sim.shifting = null
        sim.shiftIn = RULES.shiftEvery
        // 期間若有其他牆被打破或升起，仍確保走得通
        runners.forEach((p) => { if (!ghost(p)) unstick(p) })
      }
      return
    }
    sim.shiftIn -= DT
    if (sim.shiftIn <= 0) {
      const list = planShift()
      sim.shiftIn = RULES.shiftEvery
      if (list) {
        sim.shifting = { left: RULES.shiftWarn, list }
        sim.emit('rumble', { list: [...list] })
      }
    }
  }

  function updateGuard() {
    if (!guard.on) {
      if (sim.roundTime >= (sim.twist === 'guard' ? 3.6 : RULES.guardAt)) { guard.on = true; guard.daze = 1.4; sim.emit('guardWake', { x: guard.x, y: guard.y }) }
      return
    }
    if (guard.daze > 0) { guard.daze -= DT; return }
    guard.speed = Math.min(4.4, guard.speed + 0.05 * DT)
    const far = (p) => Math.hypot(p.x - guard.x, p.y - guard.y)
    const t = key.holder >= 0 ? runners[key.holder] : far(runners[0]) <= far(runners[1]) ? runners[0] : runners[1]
    const d = far(t)
    if (d > 0.05) { guard.x += ((t.x - guard.x) / d) * guard.speed * DT; guard.y += ((t.y - guard.y) / d) * guard.speed * DT }
    for (const p of runners) {
      if (far(p) > 0.6 || p.invul > 0 || p.super > 0) continue
      const w = Math.abs(p.x - guard.x) >= Math.abs(p.y - guard.y)
      guard.daze = 2.4
      stun(p, { dx: w ? Math.sign(p.x - guard.x) || 1 : 0, dy: w ? 0 : Math.sign(p.y - guard.y), k: 0.7, time: 0.9, kind: 'guard' })
      break
    }
  }

  function updateKey() {
    key.banLeft = Math.max(0, key.banLeft - DT)
    key.air = Math.max(0, key.air - DT)
    if (key.fresh && key.air <= 0) { key.fresh = false; sim.emit('keyLand', { x: key.x, y: key.y }) }
    if (key.holder < 0 && key.air <= 0) {
      const near = runners
        .filter((p) => (p.state === 'run' || p.state === 'slash') && !(key.ban === p.id && key.banLeft > 0) && Math.hypot(p.x - key.x, p.y - key.y) < 0.62)
        .sort((a, b) => Math.hypot(a.x - key.x, a.y - key.y) - Math.hypot(b.x - key.x, b.y - key.y))
      // 同時碰到時擲硬幣，不讓玩家 1 永遠佔便宜
      const p = near.length === 2 && Math.abs(Math.hypot(near[0].x - key.x, near[0].y - key.y) - Math.hypot(near[1].x - key.x, near[1].y - key.y)) < 0.02 ? near[sim.rnd() < 0.5 ? 0 : 1] : near[0]
      if (p) {
        key.holder = p.id
        const steal = key.dropped && key.ban !== p.id
        if (steal) p.stats.steals += 1
        sim.emit('take', { id: p.id, x: key.x, y: key.y, steal })
      }
    }
    if (key.holder >= 0) {
      const p = runners[key.holder]
      key.x = p.x
      key.y = p.y
      const g = spot(GOAL[p.id])
      if (Math.hypot(p.x - g.x, p.y - g.y) < 0.5) score(p)
    }
  }

  function score(p) {
    const worth = sim.twist === 'gold' ? 2 : 1
    sim.scores[p.id] = Math.min(RULES.points, sim.scores[p.id] + worth)
    const won = sim.scores[p.id] >= RULES.points || sim.sudden
    sim.emit('goal', { id: p.id, x: p.x, y: p.y, last: won, worth })
    key.holder = -1
    key.scored = true
    p.state = 'win'
    p.moving = false
    const o = runners[1 - p.id]
    gain(sim, o, 30) // 落後補償
    if (won) { sim.finish(p.id); return }
    sim.stage = 'after'
    sim.stageLeft = 1.9
  }

  sim.timeUp = () => {
    if (sim.scores[0] !== sim.scores[1]) { sim.finish(sim.scores[0] > sim.scores[1] ? 0 : 1); return }
    sim.sudden = true
    sim.emit('sudden')
  }

  sim.update = (inputs) => {
    if (sim.stage !== 'play') {
      if (!sim.sudden) sim.left += DT // 回合之間不計時
      sim.stageLeft -= DT
      runners.forEach((p) => { p.t += DT })
      if (sim.stageLeft > 0) return
      if (sim.stage === 'after') {
        sim.round += 1
        key.scored = false
        newRound()
        sim.stage = 'intro'
        sim.stageLeft = 1.5
        sim.emit('round', { n: sim.round, twist: sim.twist })
      } else {
        sim.stage = 'play'
        sim.emit('roundGo', { point: sim.scores.some((s) => s === RULES.points - 1) })
      }
      return
    }
    sim.roundTime += DT
    updateShift()
    for (const e of sim.maze.edges) {
      if (e.owner < 0) continue
      e.left -= DT
      if (e.left <= 0) { e.closed = false; e.owner = -1; sim.emit('wallGone', { x: e.x, y: e.y, edge: e }) }
    }
    // 交替先後順序，避免固定一方佔便宜
    const order = Math.round(sim.time / DT) % 2 ? [1, 0] : [0, 1]
    for (const i of order) control(runners[i], inputs[i])
    for (const p of runners) {
      if (p.state === 'stun') continue
      // 必殺技碰撞
      const o = runners[1 - p.id]
      if (p.super > 0 && p.state === 'run' && p.touch <= 0 && o.super <= 0 && o.invul <= 0 && Math.hypot(p.x - o.x, p.y - o.y) < 0.75) {
        const [dx, dy] = DIRS[p.dir]
        p.touch = 0.9
        stun(o, { dx, dy, k: 1.3, by: p.id, time: 1, kind: 'super' })
      }
      for (const s of sim.maze.shards) {
        if (s.wait > 0 || Math.hypot(p.x - s.x, p.y - s.y) > 0.55) continue
        s.wait = 12
        gain(sim, p, 6)
        sim.emit('shard', { id: p.id, x: s.x, y: s.y })
      }
      for (const d of sim.drops) {
        if (p.item || d.taken || Math.hypot(p.x - d.x, p.y - d.y) > 0.6) continue
        d.taken = true
        p.item = d.kind
        sim.emit('pick', { id: p.id, kind: d.kind, x: d.x, y: d.y })
      }
      const at = sim.maze.portals.indexOf(cellOf(p))
      if (at >= 0 && p.portWait <= 0 && p.state === 'run') {
        const a = spot(sim.maze.portals[at])
        if (Math.hypot(p.x - a.x, p.y - a.y) < 0.28) {
          const b = spot(sim.maze.portals[1 - at])
          Object.assign(p, { x: b.x, y: b.y, px: b.x, py: b.y, portWait: 1.1 })
          sim.emit('port', { id: p.id, x0: a.x, y0: a.y, x: b.x, y: b.y })
        }
      }
    }
    for (const s of sim.maze.shards) s.wait = Math.max(0, s.wait - DT)
    sim.drops = sim.drops.filter((d) => !d.taken)
    sim.dropIn -= DT
    if (sim.dropIn <= 0) placeDrops()
    updateBolts()
    updateGuard()
    updateKey()
  }
  sim.after = () => runners.forEach((p) => { p.t += DT })
  return sim
}
