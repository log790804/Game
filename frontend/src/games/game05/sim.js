// 貪食蛇對決的規則。純邏輯、不碰畫面，固定以 1/120 秒前進，因此速度與螢幕更新率無關。
export const DT = 1 / 120
export const W = 20
export const H = 14
export const RULES = {
  seconds: 100, lives: 3, start: 7, min: 3, frenzyAt: 30, respawn: 1.5,
  speed: 6.5, frenzySpeed: 7.8, dashSpeed: 19, dashCells: 5,
  pips: 3, pipSeconds: 2.6, guard: 0.45, biteMax: 5, rageSeconds: 4.5,
  bombSpeed: 13, scrapSeconds: 8, dropSeconds: 2.5, netMin: 7, buffer: 0.2
}
export const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }
const ALL = Object.values(DIRS)
const BOTH_PRESS = 0.14 // 兩鍵相差這麼短也算「同時按」

export const MAPS = [
  // 月光祭壇、青苔遺跡、紫晶傳送陣
  { rocks: [], portals: [] },
  { rocks: [[6, 6], [6, 7], [13, 6], [13, 7], [9, 3], [10, 3], [9, 10], [10, 10]], portals: [] },
  { rocks: [[9, 6], [10, 6], [9, 7], [10, 7]], portals: [[[5, 3], [14, 10]], [[5, 10], [14, 3]]] }
]

const same = (a, b) => a.x === b.x && a.y === b.y
const opposite = (a, b) => a.x === -b.x && a.y === -b.y

function makeSnake(id) {
  const dir = id === 0 ? DIRS.right : DIRS.left
  const hx = id === 0 ? 7 : W - 8
  const y = id === 0 ? 4 : H - 5
  const cells = Array.from({ length: RULES.start }, (_, i) => ({ x: hx - dir.x * i, y }))
  return {
    id, cells, dir, tail: { ...cells[cells.length - 1] }, queue: [], t: 1, brink: 0, grow: 0,
    alive: true, lives: RULES.lives, respawn: 0, stun: 0, inv: 0, ghost: 0, dash: 0, dashWait: 0, guard: 0, sinceBite: 9, sinceGuard: 9,
    pips: RULES.pips, gauge: 0, rage: 0, magnet: 0, shield: false, buf: '', bufFor: 0,
    stats: { nets: 0, kos: 0, fruit: 0, cut: 0, parries: 0, best: RULES.start, supers: 0 }
  }
}

export const lengthOf = (s) => s.cells.length + s.grow

export function createSim({ seed = 1, map = seed % MAPS.length } = {}) {
  let rnd = (seed >>> 0) || 1
  const random = () => {
    rnd = (rnd + 0x6d2b79f5) >>> 0
    let r = Math.imul(rnd ^ (rnd >>> 15), 1 | rnd)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
  const M = MAPS[map]
  const rocks = new Set(M.rocks.map(([x, y]) => x + y * W))
  const portals = new Map()
  M.portals.forEach(([a, b]) => {
    portals.set(a[0] + a[1] * W, { x: b[0], y: b[1] })
    portals.set(b[0] + b[1] * W, { x: a[0], y: a[1] })
  })

  const sim = {
    map, events: [], phase: 'ready', ready: 3, left: RULES.seconds, time: 0, frenzy: false, sudden: false,
    winner: -1, reason: '', border: 0, warn: 0, snakes: [makeSnake(0), makeSnake(1)],
    food: [], items: [], bombs: [], storms: [], drop: null, foodIn: 0, goldIn: 9, itemIn: 5,
    outside, solid, speedOf, portalAt: (x, y) => portals.get(x + y * W), step
  }
  let uid = 1
  let tick = 0
  const emit = (type, data) => sim.events.push({ type, ...data })

  function outside(x, y, b = sim.border) { return x < b || y < b || x >= W - b || y >= H - b }
  function solid(x, y) { return outside(x, y) || rocks.has(x + y * W) }
  const through = (c) => portals.get(c.x + c.y * W) ?? c

  function freeCell(fair) {
    let best = null
    let bestScore = Infinity
    for (let i = 0, found = 0; i < 80 && found < (fair ? 8 : 1); i += 1) {
      const c = { x: Math.floor(random() * W), y: Math.floor(random() * H) }
      // 不生在即將被荊棘吃掉的外圈
      if (outside(c.x, c.y, sim.border + 1) || solid(c.x, c.y) || portals.has(c.x + c.y * W)) continue
      if ([sim.food, sim.items, sim.bombs].some((l) => l.some((o) => same(o, c)))) continue
      if (sim.snakes.some((s) => s.cells.some((o) => same(o, c)))) continue
      const d = sim.snakes.map((s) => Math.abs(s.cells[0].x - c.x) + Math.abs(s.cells[0].y - c.y))
      if (Math.min(...d) < 3) continue
      found += 1
      // 稀有物品盡量落在兩人距離相近的位置
      const score = fair ? Math.abs(d[0] - d[1]) : 0
      if (score < bestScore) { best = c; bestScore = score }
    }
    return best
  }

  function gain(s, n) {
    if (s.rage > 0) return
    const before = s.gauge
    s.gauge = Math.min(100, s.gauge + n)
    if (before < 100 && s.gauge >= 100) emit('gaugeFull', { id: s.id })
  }

  function end(winner, reason) {
    if (sim.phase === 'over') return
    sim.phase = 'over'
    sim.winner = winner
    sim.reason = reason
    emit('over', { winner, reason })
  }

  // 失去尾巴。掉下來的一部分會變成場上的果凍，誰都能吃
  function lose(s, n, by, how) {
    const at = { ...s.cells[0] }
    const total = lengthOf(s)
    const cut = Math.min(n, total)
    const dead = total - cut < RULES.min
    // 先扣還沒長出來的部分，再從尾巴切
    const fromGrow = Math.min(s.grow, cut)
    s.grow = dead ? 0 : s.grow - fromGrow
    const gone = s.cells.splice(dead ? 1 : s.cells.length - (cut - fromGrow))
    s.tail = { ...s.cells[s.cells.length - 1] }
    gone.forEach((c, i) => {
      if (i % 2 === 0 && !solid(c.x, c.y) && !portals.has(c.x + c.y * W) && !sim.food.some((f) => same(f, c))) {
        sim.food.push({ id: uid++, x: c.x, y: c.y, kind: 'scrap', owner: s.id, ttl: RULES.scrapSeconds })
      }
    })
    gain(s, cut * 1.8)
    if (by >= 0 && by !== s.id) {
      sim.snakes[by].stats.cut += cut
      gain(sim.snakes[by], cut * 1.4)
    }
    emit('lose', { id: s.id, by, n: cut, how, cells: gone, x: at.x, y: at.y, dead })
    if (dead) {
      s.alive = false
      s.lives -= 1
      s.respawn = RULES.respawn
      for (const k of ['dash', 'stun', 'guard', 'rage', 'magnet', 'grow']) s[k] = 0
      s.shield = false
      s.queue.length = 0
      if (by >= 0 && by !== s.id) sim.snakes[by].stats.kos += 1
      emit('ko', { id: s.id, by, how, x: at.x, y: at.y, last: s.lives <= 0 })
    }
    return dead
  }

  function stun(s, seconds) {
    s.stun = seconds
    s.dash = 0
    s.guard = 0
    s.brink = 0
    s.queue.length = 0
  }

  // 受傷前的防護。回傳 true 表示擋下了
  function blocked(s, from) {
    if (s.rage > 0 || s.inv > 0) return true
    if (s.guard > 0) {
      s.stats.parries += 1
      s.pips = Math.min(RULES.pips, s.pips + 1)
      gain(s, 10)
      emit('parry', { id: s.id, from, x: s.cells[0].x, y: s.cells[0].y })
      return true
    }
    if (s.shield) {
      s.shield = false
      s.inv = 0.8
      emit('shieldPop', { id: s.id, x: s.cells[0].x, y: s.cells[0].y })
      return true
    }
    return false
  }

  // 頭尾相接的一圈身體圍住了哪些格子。身體中途穿過傳送門就不算一圈
  function enclosed(ring) {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i]
      const b = ring[(i + 1) % ring.length]
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return []
    }
    const seen = new Set(ring.map((c) => c.x + 1 + (c.y + 1) * (W + 2)))
    const queue = [[0, 0]]
    seen.add(0)
    while (queue.length) {
      const [x, y] = queue.pop()
      for (const d of ALL) {
        const nx = x + d.x
        const ny = y + d.y
        const k = nx + ny * (W + 2)
        if (nx < 0 || ny < 0 || nx > W + 1 || ny > H + 1 || seen.has(k)) continue
        seen.add(k)
        queue.push([nx, ny])
      }
    }
    const inside = []
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (!seen.has(x + 1 + (y + 1) * (W + 2))) inside.push({ x, y })
    return inside
  }

  // 現在按衝刺，直直往前會不會圍成一圈。畫面拿來預告，電腦玩家拿來判斷
  function loopAhead(s) {
    if (!s.alive || s.stun > 0 || s.ghost > 0 || (s.dash <= 0 && s.rage <= 0 && s.pips < 1)) return null
    const path = []
    let c = s.cells[0]
    for (let k = 1; k <= RULES.dashCells; k += 1) {
      const next = { x: c.x + s.dir.x, y: c.y + s.dir.y }
      if (solid(next.x, next.y) || portals.has(next.x + next.y * W) || sim.snakes[1 - s.id].cells.some((o) => same(o, next))) return null
      const i = s.cells.findIndex((o) => same(o, next))
      if (i >= 0) {
        // 等頭衝到那裡，尾巴已經又往前收了
        if (i + k - 1 < RULES.netMin || i >= s.cells.length - Math.max(1, k - s.grow)) return null
        const inside = enclosed([...path.reverse(), ...s.cells.slice(0, i + 1)])
        return inside.length ? { inside, x: next.x, y: next.y } : null
      }
      path.push(next)
      c = next
    }
    return null
  }

  // 收網：衝刺撞上自己的身體圍成一圈，圈裡的東西全部拿走，對手被困在裡面就重傷
  function closeNet(s, o, i) {
    const inside = enclosed(s.cells.slice(0, i + 1))
    if (!inside.length) return false
    const within = (c) => inside.some((q) => same(q, c))
    const caught = o.alive && o.inv <= 0 && o.rage <= 0 && within(o.cells[0])
    const mid = inside.reduce((m, c) => ({ x: m.x + c.x / inside.length, y: m.y + c.y / inside.length }), { x: 0, y: 0 })
    s.ghost = 0.6
    s.stats.nets += 1
    emit('net', { id: s.id, inside, ...mid, caught, n: sim.food.filter(within).length })
    gain(s, 5)
    if (caught) {
      const guarded = o.guard > 0
      if (blocked(o, 'net')) {
        if (guarded) {
          stun(s, 0.9)
          emit('bounce', { id: s.id, x: s.cells[0].x, y: s.cells[0].y })
          if (s.rage <= 0) lose(s, 3, o.id, 'parry')
          return true
        }
      } else {
        stun(o, 0.6)
        if (!lose(o, Math.max(RULES.biteMax, Math.round(lengthOf(o) * 0.5)), s.id, 'net')) o.inv = 0.9
      }
    }
    sim.food = sim.food.filter((f) => { if (!within(f)) return true; eat(s, f, true); return false })
    sim.items = sim.items.filter((f) => (within(f) ? (pickup(s, f), false) : true))
    return true
  }

  function crash(s, how, other) {
    const c = s.cells[0]
    emit('crash', { id: s.id, how, x: c.x + s.dir.x * 0.5, y: c.y + s.dir.y * 0.5 })
    stun(s, 0.6)
    if (s.rage > 0) return
    if (how === 'body') { gain(other, 6); emit('block', { id: other.id, x: c.x, y: c.y }) }
    if (s.shield) { blocked(s, 'crash'); return }
    lose(s, 2, how === 'body' ? other.id : -1, 'crash')
  }

  function attackBody(s, o, i, at) {
    const guarded = o.guard > 0
    if (o.rage > 0 || blocked(o, 'bite')) {
      if (guarded || o.rage > 0) {
        stun(s, 0.9)
        emit('bounce', { id: s.id, x: at.x, y: at.y })
        if (s.rage <= 0) lose(s, 3, o.id, 'parry')
      } else {
        s.dash = 0
        s.ghost = 0.6
      }
      return
    }
    // 越長的蛇一口能被咬掉越多，領先者不會高枕無憂
    const n = Math.min(o.cells.length - i, Math.max(RULES.biteMax, Math.round(lengthOf(o) * 0.5)))
    emit('bite', { id: s.id, target: o.id, x: at.x, y: at.y, n, neck: i <= 2, rage: s.rage > 0, dx: s.dir.x, dy: s.dir.y })
    s.dash = 0
    s.ghost = 0.6
    if (!lose(o, n, s.id, 'bite')) o.inv = 0.9
  }

  function headOn(s, o, at) {
    const pa = s.dash > 0 || s.rage > 0
    const pb = o.dash > 0 || o.rage > 0
    const mid = { x: (s.cells[0].x + at.x) / 2, y: (s.cells[0].y + at.y) / 2 }
    if (pa === pb || o.rage > 0) {
      const ra = s.rage > 0
      const rb = o.rage > 0
      emit(pa || pb ? 'clash' : 'bump', mid)
      const [la, lb] = [lengthOf(s), lengthOf(o)]
      stun(s, 0.5)
      stun(o, 0.5)
      if (pa || pb) {
        gain(s, 6); gain(o, 6)
        if (rb && !ra) lose(s, 4, o.id, 'bite')
        return
      }
      // 沒有衝刺就互撞：比較短的那條受傷
      if (la <= lb && !blocked(s, 'bump')) lose(s, 2, o.id, 'bump')
      if (lb <= la && !blocked(o, 'bump')) lose(o, 2, s.id, 'bump')
      return
    }
    // 衝刺撞上沒有衝刺的頭
    const guarded = o.guard > 0
    if (blocked(o, 'bite')) {
      stun(s, guarded ? 0.9 : 0.4)
      if (guarded) {
        emit('bounce', { id: s.id, ...mid })
        if (s.rage <= 0) lose(s, 3, o.id, 'parry')
      }
      return
    }
    emit('bite', { id: s.id, target: o.id, ...mid, n: 4, neck: false, head: true, rage: s.rage > 0, dx: s.dir.x, dy: s.dir.y })
    s.dash = 0
    s.ghost = 0.6
    stun(o, 0.6)
    lose(o, 4, s.id, 'bite')
  }

  function explode(b) {
    if (b.gone) return
    b.gone = true
    emit('boom', { x: b.x, y: b.y })
    for (const s of sim.snakes) {
      if (!s.alive) continue
      const n = s.cells.filter((c) => Math.abs(c.x - b.x) <= 1 && Math.abs(c.y - b.y) <= 1).length
      if (!n || blocked(s, 'bomb')) continue
      const head = Math.abs(s.cells[0].x - b.x) <= 1 && Math.abs(s.cells[0].y - b.y) <= 1
      if (!lose(s, Math.min(RULES.biteMax, Math.max(3, n)), b.owner, 'bomb')) {
        s.inv = 0.9
        if (head) stun(s, 0.5)
      }
    }
    sim.bombs.forEach((o) => { if (Math.abs(o.x - b.x) <= 1 && Math.abs(o.y - b.y) <= 1) explode(o) })
  }

  function moveBombs() {
    for (const b of sim.bombs) {
      if (b.gone || !b.dir) continue
      b.t += b.speed * DT
      while (b.t >= 1 && !b.gone) {
        b.t -= 1
        const next = through({ x: b.x + b.dir.x, y: b.y + b.dir.y })
        if (solid(next.x, next.y)) { explode(b); break }
        b.x = next.x
        b.y = next.y
        if (sim.snakes.some((s) => s.alive && s.cells.some((c) => same(c, b))) || sim.bombs.some((o) => o !== b && !o.gone && same(o, b))) explode(b)
      }
    }
    sim.bombs = sim.bombs.filter((b) => !b.gone)
  }

  // 前方那一格有什麼
  function ahead(s, dir) {
    const next = through({ x: s.cells[0].x + dir.x, y: s.cells[0].y + dir.y })
    const inward = outside(s.cells[0].x, s.cells[0].y) && toCentre(next) < toCentre(s.cells[0])
    if ((solid(next.x, next.y) && !inward) || rocks.has(next.x + next.y * W)) return { next, wall: true }
    const o = sim.snakes[1 - s.id]
    const pass = s.ghost > 0 || o.ghost > 0 || (o.inv > 0 && !(o.stun > 0)) || !o.alive
    let hit = -1
    if (!pass) {
      const last = o.grow || o.stun > 0 ? o.cells.length : o.cells.length - 1
      for (let i = 0; i < last; i += 1) if (same(o.cells[i], next)) { hit = i; break }
    }
    let self = false
    const own = s.ghost > 0 ? -1 : s.cells.findIndex((c, i) => i >= RULES.netMin && i < s.cells.length - (s.grow ? 0 : 1) && same(c, next))
    if (s.rage <= 0 && s.ghost <= 0) {
      const last = s.grow ? s.cells.length : s.cells.length - 1
      for (let i = 1; i < last; i += 1) if (same(s.cells[i], next)) self = true
    } else if (s.cells[1] && same(s.cells[1], next)) self = true
    return { next, wall: false, hit, self, own }
  }
  const toCentre = (c) => Math.max(Math.abs(c.x - (W - 1) / 2) - W / 2, Math.abs(c.y - (H - 1) / 2) - H / 2)
  const isFree = (a) => !a.wall && !a.self && a.hit < 0

  function recover(s) {
    s.inv = Math.max(s.inv, 0.6)
    s.ghost = Math.max(s.ghost, 0.35)
    const want = s.queue.shift()
    s.queue.length = 0
    const options = [want, s.dir, ...ALL].filter(Boolean)
    const room = (d) => {
      let n = 0
      const c = { ...s.cells[0] }
      for (; n < 6; n += 1) { c.x += d.x; c.y += d.y; if (solid(c.x, c.y) || s.cells.some((o) => same(o, c))) break }
      return n
    }
    if (want && isFree(ahead(s, want))) { s.dir = want; return }
    const good = options.filter((d) => isFree(ahead(s, d))).sort((a, b) => room(b) - room(a))
    if (good.length) s.dir = good[0]
  }

  function advance(s) {
    if (s.queue.length) {
      s.dir = s.queue.shift()
    }
    const o = sim.snakes[1 - s.id]
    const a = ahead(s, s.dir)
    const attacking = s.dash > 0 || s.rage > 0
    if (a.hit === 0) { headOn(s, o, a.next); return false }
    if (a.hit > 0 && attacking) { attackBody(s, o, a.hit, a.next); return s.alive && s.stun <= 0 }
    const netted = a.own > 0 && attacking && closeNet(s, o, a.own)
    if (netted && s.stun > 0) return false
    if (a.wall || (a.self && !netted) || a.hit > 0) {
      // 撞上前留一點點時間，讓最後一刻的轉彎來得及
      s.brink += DT
      if (s.brink > (s.dash > 0 ? 0.06 : 0.1)) crash(s, a.wall ? 'wall' : a.self ? 'self' : 'body', o)
      return false
    }
    s.brink = 0
    const bomb = sim.bombs.find((b) => !b.gone && same(b, a.next))
    if (bomb) {
      bomb.dir = s.dir
      bomb.speed = s.dash > 0 ? RULES.bombSpeed * 1.8 : RULES.bombSpeed
      bomb.owner = s.id
      bomb.t = 1
      emit('kick', { id: s.id, x: bomb.x, y: bomb.y, strong: s.dash > 0 })
      moveBombs()
      if (!s.alive || s.stun > 0) return false
    }
    s.cells.unshift({ x: a.next.x, y: a.next.y })
    if (s.grow > 0) {
      s.grow -= 1
      s.tail = { ...s.cells[s.cells.length - 1] }
    } else s.tail = s.cells.pop()
    if (s.dash > 0) {
      s.dash -= 1
      if (!s.dash) s.dashWait = 0.18
    }
    if (a.next.x !== s.cells[1].x + s.dir.x || a.next.y !== s.cells[1].y + s.dir.y) emit('warp', { id: s.id, from: s.cells[1], x: a.next.x, y: a.next.y })
    const d = s.dir
    const c = s.cells[0]
    // 荊棘已經蓋過來時，自動往場內轉
    if (outside(c.x + d.x, c.y + d.y) && outside(c.x, c.y)) recover(s)
    s.stats.best = Math.max(s.stats.best, lengthOf(s))
    return true
  }

  function eat(s, f, net = false) {
    const v = f.kind === 'gold' ? 3 : 1
    s.grow += v
    s.stats.fruit += 1
    s.pips = Math.min(RULES.pips, s.pips + 0.34)
    gain(s, f.kind === 'gold' ? 8 : f.kind === 'scrap' ? 1 : 3)
    s.stats.best = Math.max(s.stats.best, lengthOf(s))
    emit('eat', { id: s.id, kind: f.kind, owner: f.owner, look: f.look, net, n: v, x: f.x, y: f.y })
  }

  function pickup(s, it) {
    emit('item', { id: s.id, kind: it.kind, x: it.x, y: it.y })
    if (it.kind === 'magnet') s.magnet = 6
    else if (it.kind === 'shield') s.shield = true
    else sim.storms.push({ id: uid++, target: 1 - s.id, by: s.id, t: 1 })
  }

  function touch(s) {
    if (!s.alive) return
    const c = s.cells[0]
    sim.food = sim.food.filter((f) => {
      if (!same(f, c) && !(f.pull === s.id && Math.hypot(f.px - c.x, f.py - c.y) < 0.5)) return true
      eat(s, f)
      return false
    })
    sim.items = sim.items.filter((f) => (same(f, c) ? (pickup(s, f), false) : true))
  }

  function control(s, inp) {
    if (!s.alive) return
    for (const name of inp.turns ?? []) {
      const d = DIRS[name]
      if (!d) continue
      if (s.stun > 0) { s.queue = [d]; continue }
      const last = s.queue[s.queue.length - 1] ?? s.dir
      if (d === last || opposite(d, last)) continue
      if (s.queue.length >= 2) s.queue.pop()
      s.queue.push(d)
    }
    s.sinceBite = inp.bite ? 0 : s.sinceBite + DT
    s.sinceGuard = inp.guard ? 0 : s.sinceGuard + DT
    if (sim.phase !== 'play') return
    if (s.gauge >= 100 && (inp.bite || inp.guard) && s.sinceBite < BOTH_PRESS && s.sinceGuard < BOTH_PRESS) {
      s.gauge = 0
      s.rage = RULES.rageSeconds
      s.stun = 0
      s.guard = 0
      s.stats.supers += 1
      emit('rage', { id: s.id, x: s.cells[0].x, y: s.cells[0].y })
      return
    }
    // 暈眩剛好結束前、上一次衝刺剛收尾時按的鍵先記住，不會落空
    if (inp.bite || inp.guard) { s.buf = inp.bite ? 'bite' : 'guard'; s.bufFor = RULES.buffer }
    if (!s.buf) return
    s.bufFor -= DT
    const act = s.buf
    if (s.bufFor <= 0) s.buf = ''
    if (s.stun > 0 || (act === 'bite' ? s.dash > 0 || s.dashWait > 0 : s.guard > 0)) return
    s.buf = ''
    if (act === 'bite') {
      if (s.pips >= 1) {
        s.pips -= 1
        s.dash = RULES.dashCells
        s.guard = 0
        emit('dash', { id: s.id, x: s.cells[0].x, y: s.cells[0].y })
      } else emit('empty', { id: s.id })
    } else if (s.pips >= 1) {
      s.pips -= 1
      s.guard = RULES.guard
      s.dash = 0
      emit('guard', { id: s.id })
    } else emit('empty', { id: s.id })
  }

  function timers(s) {
    for (const k of ['inv', 'ghost', 'dashWait', 'guard', 'magnet']) s[k] = Math.max(0, s[k] - DT)
    if (s.rage > 0) {
      s.rage = Math.max(0, s.rage - DT)
      if (!s.rage) { s.inv = 0.6; s.ghost = 0.35; emit('rageEnd', { id: s.id }) }
    }
    s.pips = Math.min(RULES.pips, s.pips + DT / RULES.pipSeconds)
  }

  function speedOf(s) {
    if (s.dash > 0) return RULES.dashSpeed
    return (sim.frenzy ? RULES.frenzySpeed : RULES.speed) * (s.rage > 0 ? 1.4 : 1)
  }

  function move(s) {
    if (!s.alive || sim.phase !== 'play') return
    if (s.stun > 0) {
      s.stun -= DT
      if (s.stun > 0) return
      s.stun = 0
      recover(s)
    }
    s.t += speedOf(s) * DT
    if (s.t < 1) return
    const extra = Math.min(0.5, s.t - 1)
    if (advance(s)) { s.t = extra; touch(s) } else s.t = 1
  }

  function world() {
    sim.foodIn -= DT
    const fruits = sim.food.filter((f) => f.kind === 'fruit').length
    if (sim.foodIn <= 0 && fruits < (sim.frenzy ? 5 : 3)) {
      const c = freeCell()
      if (c) sim.food.push({ id: uid++, ...c, kind: 'fruit', look: Math.floor(random() * 3) })
      sim.foodIn = sim.frenzy ? 0.8 : 1.4
    }
    sim.goldIn -= DT
    // 金果落地前先預告位置，兩人才有時間去搶
    if (!sim.drop && sim.goldIn <= RULES.dropSeconds) {
      const c = freeCell(true)
      if (c) { sim.drop = c; emit('drop', c) }
    }
    if (sim.goldIn <= 0) {
      sim.goldIn = 13
      if (sim.drop && !outside(sim.drop.x, sim.drop.y)) { sim.food.push({ id: uid++, ...sim.drop, kind: 'gold' }); emit('gold', sim.drop) }
      sim.drop = null
    }
    sim.itemIn -= DT
    if (sim.itemIn <= 0) {
      sim.itemIn = sim.frenzy ? 4 : 5.5
      const kind = ['bomb', 'magnet', 'bomb', 'storm', 'shield'][Math.floor(random() * 5)]
      const list = kind === 'bomb' ? sim.bombs : sim.items
      const c = list.length < 2 ? freeCell(true) : null
      if (c) {
        list.push(kind === 'bomb' ? { id: uid++, ...c, dir: null, t: 0, speed: 0, owner: -1 } : { id: uid++, ...c, kind, ttl: 10 })
        emit('spawn', { kind, ...c })
      }
    }
    for (const f of sim.food) {
      if (f.ttl) f.ttl -= DT
      const s = sim.snakes.find((q) => q.alive && q.magnet > 0 && Math.hypot(q.cells[0].x - f.x, q.cells[0].y - f.y) < 4.2)
      if (s && f.pull === undefined) { f.pull = s.id; f.px = f.x; f.py = f.y }
      if (f.pull === undefined) continue
      const h = sim.snakes[f.pull]
      if (!h.alive) { f.ttl = 0; f.dead = true; continue }
      const dx = h.cells[0].x - f.px
      const dy = h.cells[0].y - f.py
      const d = Math.hypot(dx, dy) || 1
      const v = Math.min(d, 15 * DT)
      f.px += (dx / d) * v
      f.py += (dy / d) * v
    }
    sim.snakes.forEach(touch)
    sim.food = sim.food.filter((f) => !f.dead && !(f.ttl <= 0) && (f.pull !== undefined || !outside(f.x, f.y)))
    sim.items = sim.items.filter((f) => (f.ttl -= DT) > 0 && !outside(f.x, f.y))
    sim.bombs.forEach((b) => { if (outside(b.x, b.y)) explode(b) })
    moveBombs()
    sim.storms = sim.storms.filter((z) => {
      z.t -= DT
      if (z.t > 0) return true
      const s = sim.snakes[z.target]
      if (!s.alive) return false
      const c = s.cells[Math.min(s.cells.length - 1, 3)]
      emit('zap', { target: s.id, x: c.x, y: c.y })
      if (!blocked(s, 'zap')) { if (!lose(s, 3, z.by, 'zap')) s.inv = 0.6 }
      return false
    })
  }

  function clock() {
    sim.time += DT
    if (sim.warn > 0) {
      sim.warn -= DT
      if (sim.warn <= 0) { sim.warn = 0; sim.border += 1; emit('shrink', { border: sim.border }) }
    }
    if (sim.sudden) return
    const before = sim.left
    sim.left = Math.max(0, sim.left - DT)
    const crossed = (n) => before > n && sim.left <= n
    if (crossed(RULES.frenzyAt)) { sim.frenzy = true; emit('frenzy') }
    if ([30, 20, 10].some(crossed)) sim.warn = 2
    for (let n = 1; n <= 5; n += 1) if (crossed(n)) emit('hurry', { n })
    if (sim.left <= 0) {
      const [a, b] = sim.snakes.map(standing)
      if (a === b) { sim.sudden = true; emit('sudden') } else end(a > b ? 0 : 1, 'time')
    }
  }

  // 先比剩餘條命，再比長度
  const standing = (s) => s.lives * 1000 + (s.alive ? lengthOf(s) : 0)

  function respawn(s) {
    const foe = sim.snakes[1 - s.id].cells[0]
    let best = null
    for (let y = sim.border + 1; y < H - sim.border - 1; y += 1) {
      for (let x = sim.border + 2; x < W - sim.border - 2; x += 1) {
        const dir = x < W / 2 ? DIRS.right : DIRS.left
        const line = [-2, -1, 0, 1, 2, 3].map((k) => ({ x: x + dir.x * k, y }))
        if (line.some((c) => solid(c.x, c.y) || portals.has(c.x + c.y * W) || sim.bombs.some((b) => same(b, c)))) continue
        if (sim.snakes[1 - s.id].cells.some((c) => line.some((l) => same(l, c)))) continue
        const d = Math.abs(foe.x - x) + Math.abs(foe.y - y)
        if (!best || d > best.d) best = { d, dir, cells: [line[2], line[1], line[0]] }
      }
    }
    if (!best) { s.respawn = 0.2; return }
    Object.assign(s, { cells: best.cells, tail: { ...best.cells[2] }, dir: best.dir, grow: RULES.start - 3, alive: true, buf: '', inv: 2, ghost: 1, t: 1, brink: 0, stun: 0, dashWait: 0 })
    s.pips = RULES.pips
    emit('respawn', { id: s.id, x: best.cells[0].x, y: best.cells[0].y })
  }

  function step(inputs) {
    tick += 1
    const [a, b] = sim.snakes
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready)
      sim.ready -= DT
      const now = Math.ceil(sim.ready)
      if (now < before && now > 0) emit('count', { n: now })
      sim.snakes.forEach((s, i) => control(s, inputs[i]))
      if (sim.ready <= 0) { sim.phase = 'play'; emit('go') }
      return
    }
    if (sim.phase === 'over') return
    sim.snakes.forEach((s, i) => { if (s.alive) timers(s); control(s, inputs[i]) })
    // 每步交換先後順序，誰都不會因為先算而佔便宜
    for (const s of tick % 2 ? [a, b] : [b, a]) move(s)
    world()
    if (a.lives <= 0 || b.lives <= 0) {
      end(a.lives > 0 ? 0 : b.lives > 0 ? 1 : -1, 'ko')
      return
    }
    for (const s of sim.snakes) if (!s.alive && (s.respawn -= DT) <= 0) respawn(s)
    clock()
    if (sim.sudden && sim.phase === 'play') {
      const [la, lb] = sim.snakes.map(standing)
      if (la !== lb) end(la > lb ? 0 : 1, 'sudden')
    }
  }

  sim.loopAhead = (id) => loopAhead(sim.snakes[id])
  sim.isFree = (id, dir) => isFree(ahead(sim.snakes[id], dir))
  sim.ahead = (id, dir) => ahead(sim.snakes[id], dir)
  return sim
}
