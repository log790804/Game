// 泡泡龍對戰的規則。單位為公尺、秒，y 向上；兩個場地左右對稱，中間是共用通道。
import { BUFFER, clamp, createCore, createRandom, DT, gain } from '../../shared/arcade/core.js'

export const D = 0.7
export const R = D / 2
export const RULES = {
  cols: 8, colors: 5, rowH: D * 0.866, top: 9.6, danger: 11, hardLimit: 13, startRows: 6,
  wins: 2, muzzleY: 0.95, speed: 17, reload: 0.3, maxAngle: 1.3,
  grace: 2.5, warn: 3, volley: 6, hurryAt: 60, maxAttack: 10,
  wall: 0.8, orbEvery: 17, orbTime: 11, orbGap: 0.72, orbSteps: 3, orbLoad: 8,
  quakeCost: 50, quakeStones: 8, quakeBlock: 4
}
export const STONE = -1
export const RAINBOW = 5
// 每回合的場地規則；第一回合固定是經典，之後隨機且不重複
export const MODES = {
  classic: { name: '經典' },
  party: { name: '搗蛋派對', orbFirst: 4, orbEvery: 5 },
  gems: { name: '寶石雨', items: 2 },
  four: { name: '四色連鎖', colors: 4 },
  rush: { name: '急速', firstRow: 9, rowPace: 0.7, reload: 0.18 }
}
const HIT = D * 0.84
const ITEMS = ['bolt', 'bomb', 'ink', 'ice']

// ---- 場地幾何 ----
export const centerOf = (id) => (id ? 1 : -1) * (RULES.wall + (RULES.cols * D) / 2)
export const isShort = (b, r) => (r + b.parity) % 2 === 1
export const rowLen = (b, r) => RULES.cols - (isShort(b, r) ? 1 : 0)
export const cellX = (b, r, c) => b.left + R + c * D + (isShort(b, r) ? R : 0)
export const cellY = (b, r) => RULES.top - R - r * RULES.rowH + b.slide
export const at = (b, r, c) => b.rows[r]?.[c] ?? null

export function neighbors(b, r, c) {
  const k = isShort(b, r) ? 0 : -1
  return [[r, c - 1], [r, c + 1], [r - 1, c + k], [r - 1, c + k + 1], [r + 1, c + k], [r + 1, c + k + 1]]
    .filter(([y, x]) => y >= 0 && x >= 0 && x < rowLen(b, y))
}
export function eachCell(b, fn) {
  b.rows.forEach((row, r) => row.forEach((cell, c) => { if (cell) fn(cell, r, c) }))
}
export const depth = (b) => { for (let r = b.rows.length - 1; r >= 0; r -= 1) if (b.rows[r].some(Boolean)) return r + 1; return 0 }

// 從 (r, c) 出發，同色相連的一群
export function groupAt(b, r, c, color) {
  const seen = new Set([r * 100 + c])
  const list = [[r, c]]
  for (let i = 0; i < list.length; i += 1) {
    for (const [y, x] of neighbors(b, ...list[i])) {
      if (seen.has(y * 100 + x) || at(b, y, x)?.color !== color) continue
      seen.add(y * 100 + x)
      list.push([y, x])
    }
  }
  return list
}
// 彩虹泡泡會變成旁邊能湊出最多顆的顏色
export function settle(b, r, c, color) {
  if (color !== RAINBOW) return color
  let best = 0
  let most = 0
  for (const [y, x] of neighbors(b, r, c)) {
    const k = at(b, y, x)?.color ?? STONE
    if (k === STONE) continue
    const n = groupAt(b, r, c, k).length
    if (n > most) { most = n; best = k }
  }
  return best
}
// 落在 cell 時會破裂的泡泡 id，供瞄準時預告
export function preview(b, cell, color) {
  const group = groupAt(b, ...cell, settle(b, ...cell, color))
  return new Set(group.length < 3 ? [] : group.flatMap(([r, c]) => at(b, r, c)?.id ?? []))
}
// 拿掉 gone 之後，沒有連到天花板的泡泡
export function floating(b, gone = new Set()) {
  const held = new Set()
  const list = []
  const visit = (r, c) => {
    const k = r * 100 + c
    if (held.has(k) || gone.has(k) || !at(b, r, c)) return
    held.add(k)
    list.push([r, c])
  }
  for (let c = 0; c < rowLen(b, 0); c += 1) visit(0, c)
  for (let i = 0; i < list.length; i += 1) neighbors(b, ...list[i]).forEach(([r, c]) => visit(r, c))
  const out = []
  eachCell(b, (_, r, c) => { const k = r * 100 + c; if (!held.has(k) && !gone.has(k)) out.push([r, c]) })
  return out
}

// ---- 彈道：實際發射、輔助線與電腦都用同一套 ----
function touching(b, x, y, dist) {
  const near = Math.round((RULES.top - R + b.slide - y) / RULES.rowH)
  for (let r = Math.max(0, near - 1); r <= near + 1; r += 1) {
    for (let c = 0; c < (b.rows[r]?.length ?? 0); c += 1) {
      if (b.rows[r][c] && Math.hypot(cellX(b, r, c) - x, cellY(b, r) - y) < dist) return true
    }
  }
  return false
}
// 掉落中的泡泡只在自己的場地內彈跳，不穿出石框（只影響畫面）
export function bounceInside(id, g) {
  const cx = centerOf(id)
  const reach = (RULES.cols * D) / 2 - R
  const off = g.x - cx
  if (Math.abs(off) <= reach) return false
  g.x = cx + Math.sign(off) * reach
  g.vx = -Math.sign(off) * Math.abs(g.vx) * 0.7
  return true
}
// 前進一步。回傳 'stick'、'orb'、'bounce' 或 ''
function advance(b, s, orb) {
  s.x += s.vx * DT
  s.y += s.vy * DT
  const lo = b.left + R
  const hi = b.left + RULES.cols * D - R
  let note = ''
  if (s.x < lo || s.x > hi) {
    const inner = b.id ? s.x < lo : s.x > hi
    if (inner && orb && Math.abs(s.y - orb.y) < RULES.orbGap) return 'orb'
    s.x = s.x < lo ? 2 * lo - s.x : 2 * hi - s.x
    s.vx = -s.vx
    note = 'bounce'
  }
  if (s.y >= RULES.top - R + b.slide) return 'stick'
  if (!s.fire && touching(b, s.x, s.y, HIT)) return 'stick'
  return note
}
// 離落點最近、而且有東西可以黏的空格
export function snapCell(b, x, y) {
  let best = null
  let min = Infinity
  for (let r = 0; r <= b.rows.length; r += 1) {
    for (let c = 0; c < rowLen(b, r); c += 1) {
      if (at(b, r, c)) continue
      const d = Math.hypot(cellX(b, r, c) - x, cellY(b, r) - y)
      if (d < min && (r === 0 || neighbors(b, r, c).some(([p, q]) => at(b, p, q)))) { min = d; best = [r, c] }
    }
  }
  return best
}
const launch = (x, angle, extra) => ({ x, y: RULES.muzzleY, px: x, py: RULES.muzzleY, vx: Math.sin(angle) * RULES.speed, vy: Math.cos(angle) * RULES.speed, ...extra })
// 搗蛋球沿中央通道上下來回；輔助線用同一套公式推算球會移到哪裡
function driftOrb(o) {
  o.y += o.vy * DT
  if (o.y > 7.6) { o.y = 7.6; o.vy = -Math.abs(o.vy) }
  if (o.y < 3.4) { o.y = 3.4; o.vy = Math.abs(o.vy) }
}
export function trace(b, angle, now = null, x = b.cx) {
  const s = launch(x, angle)
  const orb = now && { y: now.y, vy: now.vy }
  const points = [[s.x, s.y]]
  for (let i = 0; i < 400; i += 1) {
    if (orb && i) driftOrb(orb)
    const hit = advance(b, s, orb)
    if (hit) points.push([s.x, s.y])
    if (hit === 'orb') return { points, orb: true, orbY: orb.y, cell: null }
    if (hit === 'stick') return { points, orb: false, cell: snapCell(b, s.x, s.y) }
  }
  return { points, orb: false, cell: null }
}

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed })
  sim.round = 0
  sim.mode = MODES.classic
  sim.between = 0
  sim.orb = null
  sim.boards = [0, 1].map((id) => ({
    id, cx: centerOf(id), left: centerOf(id) - (RULES.cols * D) / 2, wins: 0, gauge: 0, x: centerOf(id), y: RULES.muzzleY,
    stats: { popped: 0, dropped: 0, sent: 0, cancelled: 0, combo: 0, orbs: 0, banks: 0 }
  }))
  const { boards, emit } = sim
  const other = (b) => boards[1 - b.id]

  // 兩人拿到完全相同的泡泡排列，勝負只看操作
  let feed = null
  let feedRows = []
  function rowAt(i) {
    while (feedRows.length <= i) {
      let last = -1
      const row = Array.from({ length: RULES.cols }, () => {
        last = last >= 0 && feed() < 0.3 ? last : Math.floor(feed() * (sim.mode.colors ?? RULES.colors))
        return { color: last, item: '' }
      })
      for (let k = sim.mode.items ?? (feed() < 0.5 ? 1 : 0); k > 0; k -= 1) row[Math.floor(feed() * (RULES.cols - 1))].item = ITEMS[Math.floor(feed() * ITEMS.length)]
      feedRows.push(row)
    }
    return feedRows[i]
  }
  function pushRow(b, slide = true) {
    b.parity = 1 - b.parity
    b.rows.unshift(rowAt(b.fed).slice(0, RULES.cols - b.parity).map((c) => ({ ...c, id: sim.nextId++ })))
    b.fed += 1
    if (slide) b.slide += RULES.rowH
  }
  function pickColor(b) {
    const set = new Set()
    eachCell(b, (c) => { if (c.color >= 0) set.add(c.color) })
    const list = [...set].sort()
    return list.length ? list[Math.floor(sim.rnd() * list.length)] : Math.floor(sim.rnd() * RULES.colors)
  }

  const extras = Object.values(MODES).slice(1)
  for (let i = extras.length - 1; i > 0; i -= 1) {
    const k = Math.floor(sim.rnd() * (i + 1));
    [extras[i], extras[k]] = [extras[k], extras[i]]
  }
  function startRound() {
    sim.round += 1
    sim.mode = sim.round === 1 ? MODES.classic : extras[(sim.round - 2) % extras.length]
    sim.elapsed = 0
    sim.hurry = false
    sim.orb = null
    sim.orbIn = sim.mode.orbFirst ?? 12
    feed = createRandom(seed * 31 + sim.round * 977)
    feedRows = []
    for (const b of boards) {
      Object.assign(b, {
        rows: [], parity: 0, slide: 0, fed: 0, angle: 0, turn: 0, shots: [], pending: [], reload: 0, buffer: 0, rowIn: sim.mode.firstRow ?? 15, rainIn: 0,
        over: 0, combo: 0, ink: 0, ice: 0, warned: false, dead: false
      })
      for (let i = 0; i < RULES.startRows; i += 1) pushRow(b, false)
      b.current = pickColor(b)
      b.next = pickColor(b)
    }
  }
  startRound()

  // ---- 攻擊與抵銷 ----
  sim.attack = (from, amount, x, y, delay = RULES.warn) => {
    let n = Math.min(RULES.maxAttack, Math.floor(amount))
    if (n <= 0) return
    let used = 0
    while (n > 0 && from.pending.length) {
      const p = from.pending[0]
      const k = Math.min(n, p.n)
      p.n -= k
      n -= k
      used += k
      if (!p.n) from.pending.shift()
    }
    if (used) { from.stats.cancelled += used; emit('cancel', { id: from.id, n: used, x, y }) }
    if (n > 0) {
      from.stats.sent += n
      other(from).pending.push({ n, t: delay })
      emit('attack', { id: from.id, n, x, y })
    }
  }
  function rain(b, n) {
    const cells = []
    const used = new Set()
    for (let i = 0; i < n; i += 1) {
      // 先補較淺的欄位，才不會一根石柱就直接判輸
      let best = null
      for (let k = 0; k < RULES.cols; k += 1) {
        if (used.has(k)) continue
        const { cell } = trace(b, 0, null, b.left + R + k * D)
        const score = cell ? cell[0] + sim.rnd() * 2.2 : Infinity
        if (cell && (!best || score < best.score)) best = { cell, k, score }
      }
      if (!best) break
      used.add(best.k)
      const id = put(b, ...best.cell, STONE)
      cells.push({ id, x: cellX(b, ...best.cell), y: cellY(b, best.cell[0]) })
    }
    gain(sim, b, n * 4)
    emit('rain', { id: b.id, n, cells })
  }

  function put(b, r, c, color) {
    while (b.rows.length <= r) b.rows.push(Array(rowLen(b, b.rows.length)).fill(null))
    b.rows[r][c] = { color, item: '', id: sim.nextId }
    sim.nextId += 1
    return b.rows[r][c].id
  }
  function take(b, r, c) {
    const cell = b.rows[r][c]
    b.rows[r][c] = null
    return { x: cellX(b, r, c), y: cellY(b, r), color: cell.color, item: cell.item, id: cell.id }
  }

  // 移除一批泡泡：觸發道具、震碎旁邊的石頭、讓懸空的掉落
  function clear(b, list, x, y, { fire = false } = {}) {
    const gone = new Set()
    const queue = []
    const items = []
    const add = (r, c) => {
      const cell = at(b, r, c)
      if (!cell || gone.has(r * 100 + c)) return
      gone.add(r * 100 + c)
      queue.push([r, c])
      if (cell.item) items.push({ item: cell.item, x: cellX(b, r, c), y: cellY(b, r) })
    }
    list.forEach(([r, c]) => add(r, c))
    if (!fire) list.forEach(([r, c]) => neighbors(b, r, c).forEach(([p, q]) => { if (at(b, p, q)?.color === STONE) add(p, q) }))
    for (let i = 0; i < queue.length; i += 1) {
      const [r, c] = queue[i]
      const { item } = at(b, r, c)
      if (item === 'bolt') for (let k = 0; k < rowLen(b, r); k += 1) add(r, k)
      if (item === 'bomb') neighbors(b, r, c).forEach(([p, q]) => { add(p, q); neighbors(b, p, q).forEach(([u, v]) => add(u, v)) })
    }
    const fall = floating(b, gone).map(([r, c]) => take(b, r, c))
    const popped = queue.map(([r, c]) => take(b, r, c))
    const foe = other(b)
    for (const it of items) {
      if (it.item === 'ink') foe.ink = 6
      if (it.item === 'ice') foe.ice = 1.8
      emit('item', { id: b.id, ...it })
    }
    b.stats.popped += popped.length
    b.stats.dropped += fall.length
    if (popped.length) emit('pop', { id: b.id, x, y, cells: popped, combo: b.combo, fire })
    if (fall.length) emit('drop', { id: b.id, cells: fall })
    return { popped: popped.length, dropped: fall.length }
  }
  // 清空場地：大獎，並補上新的泡泡
  function refill(b) {
    if (depth(b)) return
    b.rows = []
    emit('allClear', { id: b.id, x: b.cx, y: 6 })
    sim.attack(b, 5, b.cx, 6)
    for (let i = 0; i < 6; i += 1) pushRow(b)
  }
  // 場上已經沒有的顏色不會再留在手上
  function recolor(b) {
    const has = new Set()
    eachCell(b, (c) => has.add(c.color))
    for (const k of ['current', 'next']) if (b[k] !== RAINBOW && !has.has(b[k])) b[k] = pickColor(b)
  }

  function stick(b, s) {
    const cell = snapCell(b, s.x, s.y)
    if (!cell) return
    const color = settle(b, ...cell, s.color)
    const id = put(b, ...cell, color)
    const x = cellX(b, ...cell)
    const y = cellY(b, cell[0])
    emit('stick', { id: b.id, cell: id, x, y, dx: s.vx / RULES.speed, dy: s.vy / RULES.speed })
    const group = groupAt(b, ...cell, color)
    if (group.length < 3) { b.combo = 0; return }
    b.combo += 1
    b.stats.combo = Math.max(b.stats.combo, b.combo)
    const { popped, dropped } = clear(b, group, x, y)
    gain(sim, b, popped * 2.5 + dropped * 3)
    // 開局攻擊較輕，越打越重，讓每回合都有起伏又一定會結束
    const heat = Math.min(1.5, 0.55 + sim.elapsed / 90)
    const power = (Math.max(0, popped - 3) + dropped * 0.8 + Math.min(4, b.combo - 1)) * heat + (s.banked ? 1 : 0)
    if (s.banked) { b.stats.banks += 1; emit('bank', { id: b.id, x, y }) }
    if (b.combo % 3 === 0 && b.current !== RAINBOW && b.next !== RAINBOW) { b.next = RAINBOW; emit('rainbow', { id: b.id }) }
    if (power >= 7) sim.hitstop(0.05)
    sim.attack(b, power, x, y)
    refill(b)
    recolor(b)
  }
  // 龍息：貫穿路徑上的所有泡泡，直到天花板
  function burn(b, s) {
    const list = []
    eachCell(b, (_, r, c) => { if (Math.hypot(cellX(b, r, c) - s.x, cellY(b, r) - s.y) < D * 0.95) list.push([r, c]) })
    if (!list.length) return
    const { popped, dropped } = clear(b, list, s.x, s.y, { fire: true })
    s.load += (popped + dropped) * 0.6
  }
  function endFire(b, s) {
    emit('fireEnd', { id: b.id, x: s.x, y: s.y })
    sim.attack(b, s.load, s.x, s.y)
    refill(b)
    recolor(b)
  }

  // ---- 中央搗蛋球 ----
  function hitOrb(b, s) {
    const o = sim.orb
    const dir = b.id ? -1 : 1
    o.lane += dir * (s.fire ? 2 : 1)
    o.vy = -o.vy * 1.08
    b.stats.orbs += 1
    gain(sim, b, 8)
    emit('orbHit', { id: b.id, x: o.x, y: o.y, lane: o.lane, color: s.color, fire: s.fire, from: { x: s.x, y: s.y } })
    if (Math.abs(o.lane) >= RULES.orbSteps) burstOrb()
  }
  function burstOrb() {
    const o = sim.orb
    sim.orb = null
    sim.orbIn = sim.mode.orbEvery ?? RULES.orbEvery
    const side = Math.sign(o.lane)
    emit('orbBurst', { x: o.x, y: o.y, side })
    if (!side) boards.forEach((b) => sim.attack(other(b), 3, o.x, o.y, 1.2))
    else sim.attack(boards[side > 0 ? 0 : 1], RULES.orbLoad - (RULES.orbSteps - Math.min(RULES.orbSteps, Math.abs(o.lane))) * 2, o.x, o.y, 1.2)
  }
  function updateOrb() {
    if (!sim.orb) {
      sim.orbIn -= DT
      if (sim.orbIn > 0) return
      const up = sim.rnd() < 0.5
      const y = up ? 3.6 : 7
      sim.orb = { x: 0, y, px: 0, py: y, vy: up ? 1.5 : -1.5, lane: 0, t: RULES.orbTime }
      emit('orb', { x: 0, y })
      return
    }
    const o = sim.orb
    const before = Math.ceil(o.t)
    o.t -= DT
    driftOrb(o)
    o.x += (o.lane * 0.17 - o.x) * (1 - Math.exp(-12 * DT))
    if (o.t <= 0) burstOrb()
    else if (o.t < 3 && Math.ceil(o.t) !== before) emit('orbTick', { n: Math.ceil(o.t) })
  }

  // ---- 每位玩家 ----
  function shoot(b, fire) {
    const s = launch(b.cx, b.angle, { color: fire ? 0 : b.current, fire, load: 0, id: sim.nextId, born: sim.time })
    sim.nextId += 1
    b.shots.push(s)
    b.reload = sim.mode.reload ?? RULES.reload
    b.buffer = 0
    if (fire) b.gauge = 0
    else { b.current = b.next; b.next = pickColor(b) }
    emit('shoot', { id: b.id, x: s.x, y: s.y, angle: b.angle, fire, color: s.color })
  }
  // 半管能量：震碎自己場上最低的石頭，並擋掉一部分來襲
  function quake(b) {
    const stones = []
    eachCell(b, (c, r, i) => { if (c.color === STONE) stones.push([r, i]) })
    const incoming = b.pending.reduce((n, p) => n + p.n, 0)
    if (!stones.length && !incoming) { emit('dud', { id: b.id }); return }
    b.gauge -= RULES.quakeCost
    emit('quake', { id: b.id, x: b.cx, y: b.y })
    let block = Math.min(RULES.quakeBlock, incoming)
    b.stats.cancelled += block
    if (block) emit('cancel', { id: b.id, n: block, x: b.cx, y: b.y })
    while (block > 0) {
      const p = b.pending[0]
      const k = Math.min(block, p.n)
      p.n -= k
      block -= k
      if (!p.n) b.pending.shift()
    }
    if (stones.length) clear(b, stones.slice(-RULES.quakeStones), b.cx, cellY(b, stones.at(-1)[0]), { fire: true })
    refill(b)
    recolor(b)
  }
  function control(b, inp) {
    const dir = Math.sign(inp.x)
    // 輕點微調、按住加速
    if (!dir || dir !== b.dir) b.turn = 0
    b.dir = dir
    if (dir) {
      b.angle = clamp(b.angle + dir * (0.45 + Math.min(1, b.turn / 0.4) * 2.1) * DT, -RULES.maxAngle, RULES.maxAngle)
      b.turn += DT
    }
    // 觸控：手指指向的角度，或滑動的角度差
    if (inp.aim != null) b.angle = clamp(inp.aim, -RULES.maxAngle, RULES.maxAngle)
    if (inp.turn) b.angle = clamp(b.angle + inp.turn, -RULES.maxAngle, RULES.maxAngle)
    b.reload = Math.max(0, b.reload - DT)
    b.ink = Math.max(0, b.ink - DT)
    b.buffer -= DT
    if (inp.attackPress || inp.jumpPress) b.buffer = BUFFER + 0.1
    if (b.ice > 0) {
      b.ice -= DT
      if (b.ice <= 0) { b.ice = 0; emit('thaw', { id: b.id, x: b.cx, y: b.y }) }
      return
    }
    if (inp.downPress) {
      [b.current, b.next] = [b.next, b.current]
      emit('swap', { id: b.id })
    }
    if (inp.powerPress && b.gauge >= RULES.quakeCost && b.gauge < 100) quake(b)
    if (b.reload > 0) return
    if (inp.powerPress && b.gauge >= 100) shoot(b, true)
    else if (b.buffer > 0 && b.shots.length < 2) shoot(b, false)
  }
  function moveShots(b) {
    for (const s of [...b.shots]) {
      const hit = advance(b, s, sim.orb)
      const drop = () => { b.shots = b.shots.filter((k) => k !== s) }
      if (hit === 'bounce') s.banked = true
      if (hit === 'bounce') emit('bounce', { id: b.id, x: s.x, y: s.y })
      if (s.fire) burn(b, s)
      if (hit === 'orb') { hitOrb(b, s); drop(); if (s.fire) endFire(b, s) }
      if (hit === 'stick') { drop(); s.fire ? endFire(b, s) : stick(b, s) }
    }
  }
  function pressure(b) {
    // 場地下移時，飛行中的泡泡跟著一起移，落點才會和瞄準時相同
    const slide = b.slide * Math.exp(-9 * DT)
    const down = b.slide - (slide < 0.002 ? 0 : slide)
    b.slide -= down
    for (const s of b.shots) { s.y -= down; s.py -= down }
    b.rowIn -= DT
    if (b.rowIn < 1.5 && !b.warned) { b.warned = true; emit('rowSoon', { id: b.id }) }
    if (b.rowIn <= 0) {
      pushRow(b)
      b.warned = false
      b.rowIn = Math.max(4.5, (14 - sim.elapsed * 0.1) * (sim.mode.rowPace ?? 1))
      emit('row', { id: b.id })
    }
    for (const p of b.pending) p.t -= DT
    b.rainIn = Math.max(0, b.rainIn - DT)
    const p = b.pending[0]
    // 有泡泡還在飛就稍等一下，石頭才不會突然擋住已經瞄準的路線
    if (p && p.t <= 0 && !b.rainIn && (!b.shots.length || p.t < -0.7)) {
      const n = Math.min(RULES.volley, p.n)
      p.n -= n
      b.rainIn = 1.4
      if (!p.n) b.pending.shift()
      rain(b, n)
    }
    const deep = depth(b)
    if (deep > RULES.danger) {
      if (!b.over) emit('danger', { id: b.id })
      b.over += DT
    } else {
      if (b.over > 0.6) { gain(sim, b, 15); emit('save', { id: b.id, x: b.cx, y: 5 }) }
      b.over = 0
    }
    b.dead = b.over > RULES.grace || deep > RULES.hardLimit
  }

  function endRound() {
    const lost = boards.filter((b) => b.dead)
    const winner = lost.length === 2 ? -1 : 1 - lost[0].id
    if (winner >= 0) boards[winner].wins += 1
    const final = winner >= 0 && boards[winner].wins >= RULES.wins
    sim.hitstop(0.12)
    // 還在飛的泡泡就地破掉，不會停在半空再憑空消失
    for (const b of boards) {
      for (const s of b.shots) emit('fizzle', { id: b.id, x: s.x, y: s.y, color: s.color, fire: s.fire })
      b.shots = []
    }
    for (const b of lost) {
      const cells = []
      eachCell(b, (_, r, c) => cells.push([r, c]))
      emit('collapse', { id: b.id, cells: cells.map(([r, c]) => take(b, r, c)) })
    }
    boards.forEach((b) => { b.shots = []; b.pending = [] })
    sim.orb = null
    emit('roundEnd', { winner, final })
    if (final) sim.finish(winner)
    else sim.between = 2.8
  }

  sim.moving = () => [...boards.flatMap((b) => b.shots), ...(sim.orb ? [sim.orb] : [])]
  sim.update = (inputs) => {
    if (sim.between > 0) {
      sim.between -= DT
      if (sim.between <= 0) { startRound(); emit('roundStart', { n: sim.round }) }
      return
    }
    sim.elapsed += DT
    if (!sim.hurry && sim.elapsed >= RULES.hurryAt) { sim.hurry = true; emit('hurry') }
    updateOrb()
    // 輪流先算，避免同一瞬間總是同一邊佔便宜
    const order = Math.round(sim.time / DT) % 2 ? [1, 0] : [0, 1]
    for (const i of order) { control(boards[i], inputs[i]); moveShots(boards[i]) }
    for (const i of order) pressure(boards[i])
    if (boards.some((b) => b.dead)) endRound()
  }
  return sim
}
