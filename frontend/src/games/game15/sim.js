// 大魚吃小魚的規則。座標單位公尺，原點在場地中央，y 向上。
// 吃得下的判斷只看「階級」：自己的階級 >= 魚的階級；對手則要高一階，或對手正被困住、暈眩。
import { createCore, DT, clamp, damp, gain, chord, noInput } from '../../shared/arcade/core.js'

export { DT, noInput }

export const RULES = { seconds: 90, frenzy: 20, w: 36, h: 14, floor: -7, top: 7 }
const X = RULES.w / 2

// 階級 1~5：升階所需體重、半徑、游速、咬力
export const LEVELS = [
  null,
  { mass: 0, r: 0.42, speed: 8.6 },
  { mass: 16, r: 0.54, speed: 8.1 },
  { mass: 52, r: 0.7, speed: 7.6 },
  { mass: 135, r: 0.88, speed: 7.1 },
  { mass: 255, r: 1.08, speed: 6.6 }
]
const MAX_MASS = 300
const HUNGER = 1.3

// 魚種：階級、半徑、游速、分數、體重、棲息深度（越深的魚越大，淺水沒有會咬人的魚）
export const KINDS = {
  fry: { rank: 1, r: 0.22, speed: 2.6, score: 10, mass: 1, band: [-1, 6.3] },
  clown: { rank: 2, r: 0.36, speed: 3, score: 15, mass: 2.4, band: [-2.5, 5.5] },
  puffer: { rank: 3, r: 0.52, speed: 2.4, score: 25, mass: 5, band: [-5.5, 2.5] },
  grouper: { rank: 4, r: 0.76, speed: 3.2, score: 45, mass: 9, hunts: true, band: [-6.4, -0.6] },
  cuda: { rank: 5, r: 0.96, speed: 4.2, score: 70, mass: 14, hunts: true, band: [-6.4, -2.6] },
  gold: { rank: 1, r: 0.3, speed: 6.4, score: 200, mass: 4, band: [-5, 3] }
}
const ORDER = ['fry', 'clown', 'puffer', 'grouper', 'cuda']

export const MOVE = {
  accel: 62, drag: 6.2,
  dash: { speed: 18.5, time: 0.2, cost: 1, bite: 0.26, rest: 0.1 },
  stamina: 3, regen: 1.15,
  suck: { range: 3.6, cos: 0.62, pull: 26, full: 0.8 },
  bubble: { speed: 11, life: 1.1, cool: 0.5 },
  assist: { range: 3.4, cos: 0.86 }, // 衝刺方向 30 度內有獵物就自動對準
  dodge: { window: 0.13, daze: 0.45 } // 對手咬下來的瞬間衝開：完美閃避
}
// 珍珠爭奪：含著就持續得分，被咬、被困都會掉
// 連吃到一定數量就進入狂吃：游得快、嘴巴會把小魚吸過來
export const GORGE = { chain: 10, time: 3.5, pull: 2.4 }
export const PEARL = { at: [70, 38], time: 18, tick: 0.5, points: 40, bonus: 400, r: 0.34 }
export const HOLD = { base: 0.5, holder: 0.07, victim: 0.15 }
export const SUPER = { rage: 3.5, storm: { charge: 0.5, range: 6.4, stun: 1.8, pull: 3 } }
// 海葵叢：只有 1、2 階的小魚鑽得進去
export const REEFS = [{ x: -10, y: -6.15, r: 1.35 }, { x: 10, y: -6.15, r: 1.35 }]
export const REEF_MAX = 2
export const SHARK = { speed: 13, half: 1.25, len: 3.6, warn: 2.2 }

export function levelOf(p) {
  let l = 1
  while (l < 5 && p.mass >= LEVELS[l + 1].mass) l += 1
  return l
}
// 狂鯊化期間胃口大兩階
export const powerOf = (p) => (p.rage > 0 ? p.level + 2 : p.level)
export const canEat = (p, f) => powerOf(p) >= f.rank - (f.stun > 0 && p.magnet > 0 ? 2 : f.stun > 0 || f.bubble > 0 ? 1 : 0)
export const helpless = (p) => p.bubble > 0 || p.dizzy > 0
export const canSwallow = (p, q) => powerOf(p) > q.level && q.rage <= 0 ? true : helpless(q) && powerOf(p) >= powerOf(q)

export function createSim(opts = {}) {
  const sim = createCore({ seed: opts.seed ?? 1, seconds: RULES.seconds }, {
    players: [], fish: [], orbs: [], bubbles: [], shark: null, pearl: null, pearls: [...PEARL.at], frenzy: false, golden: 9, sharks: [64, 34, 12], spawnIn: 0, solo: !!opts.solo
  })
  const R = (a, b) => a + sim.rnd() * (b - a)

  sim.players = [0, 1].map((id) => ({
    id, x: id ? 9 : -9, y: 4, px: 0, py: 0, vx: 0, vy: 0, ax: id ? -1 : 1, ay: 0, facing: id ? -1 : 1,
    mass: 0, level: 1, r: LEVELS[1].r, score: 0, stamina: MOVE.stamina, gauge: 0,
    state: 'free', t: 0, dash: 0, bite: 0, suck: 0, cool: 0, wait: 0, invul: 0, bubble: 0, dizzy: 0, rage: 0, storm: 0, magnet: 0,
    chain: 0, chainT: 0, gorge: 0, struggle: 0, gulp: 0, mouth: 0, sting: 0, lastDir: 0,
    stats: { eaten: 0, swallows: 0, bites: 0, escapes: 0, dodges: 0, best: 0, chain: 0, supers: 0 }
  }))
  const foe = (p) => sim.players[1 - p.id]
  sim.moving = () => [...sim.players, ...sim.fish, ...sim.orbs, ...sim.bubbles, ...(sim.shark ? [sim.shark] : []), ...(sim.pearl ? [sim.pearl] : [])]

  function award(p, points) {
    const n = Math.round(points * (sim.frenzy ? 2 : 1))
    p.score += n
    return n
  }
  function charge(p, n) { gain(sim, p, p.score < foe(p).score ? n * 1.4 : n) }
  function grow(p, m) {
    p.mass = clamp(p.mass + m, 0, MAX_MASS)
    const l = levelOf(p)
    if (l === p.level) return
    const up = l > p.level
    p.level = l
    sim.emit('level', { id: p.id, level: l, up, x: p.x, y: p.y })
    if (up) {
      p.stats.best = Math.max(p.stats.best, l)
      sim.hitstop(0.05)
      // 進化震波：彈開比自己大的對手與獵食魚，爭取一口氣
      const q = foe(p)
      const push = (o) => { const d = Math.hypot(o.x - p.x, o.y - p.y) || 0.01; return d < 3 ? [(o.x - p.x) / d, (o.y - p.y) / d] : null }
      p.invul = Math.max(p.invul, 0.45)
      const n = q.state === 'free' && powerOf(q) >= l ? push(q) : null
      if (n) knock(q, n[0], n[1], 11)
      for (const f of sim.fish) if (KINDS[f.kind].hunts && push(f)) { f.stun = Math.max(f.stun, 0.8); f.lunge = 0; f.target = -1 }
    }
  }

  // ---- 魚群 ----
  // 從兩位玩家都看不到的地方冒出來，附近隨時有東西吃
  function spot(k) {
    for (let i = 0; i < 12; i += 1) {
      const x = R(-X + 1, X - 1)
      const y = R(k.band[0], k.band[1])
      if (sim.players.every((p) => Math.abs(p.x - x) > 9.5 || Math.abs(p.y - y) > 7)) return [x, y]
    }
    return null
  }
  function addFish(kind, o = {}) {
    const k = KINDS[kind]
    const side = sim.rnd() < 0.5 ? -1 : 1
    const f = {
      n: sim.nextId++, kind, rank: k.rank, r: k.r, x: side * (X + 1.4), y: R(k.band[0], k.band[1]), vx: -side * k.speed, vy: 0, px: 0, py: 0,
      facing: -side, dir: 0, turn: R(1, 3), stun: 0, bubble: 0, alert: 0, lunge: 0, calm: R(1, 3), target: -1, life: kind === 'gold' ? 9 : 0, enter: 1.2, ...o
    }
    f.dir = f.vx > 0 ? 0 : Math.PI
    f.px = f.x
    f.py = f.y
    sim.fish.push(f)
    return f
  }
  function school(inside) {
    const lead = addFish('fry')
    const at = inside ? [R(-X + 2, X - 2), R(0, 6)] : spot(KINDS.fry)
    if (at) { [lead.x, lead.y] = at; lead.enter = 0 }
    const n = 7 + Math.floor(sim.rnd() * 5)
    for (let i = 0; i < n; i += 1) addFish('fry', { x: lead.x + R(-1.1, 1.1), y: clamp(lead.y + R(-0.8, 0.8), RULES.floor + 0.6, RULES.top - 0.3), vx: lead.vx, facing: lead.facing, enter: lead.enter, lead: lead.n })
  }
  // 依兩位玩家的階級調整各種魚的數量，永遠有東西吃，也永遠有威脅
  function wanted() {
    const hi = Math.max(sim.players[0].level, sim.players[1].level)
    const m = sim.frenzy ? 1.3 : 1
    return { fry: 30 * m, clown: 13 * m, puffer: (hi >= 2 ? 10 : 7) * m, grouper: hi >= 3 ? 7 : 5, cuda: hi >= 4 ? 4 : 3 }
  }
  function direct() {
    sim.spawnIn -= DT
    if (sim.spawnIn > 0) return
    sim.spawnIn = 0.16
    const want = wanted()
    const have = {}
    for (const f of sim.fish) have[f.kind] = (have[f.kind] ?? 0) + 1
    if ((have.fry ?? 0) < want.fry - 6) { school(); return }
    let worst = null
    let gap = 0
    for (const k of ORDER.slice(1)) {
      const g = 1 - (have[k] ?? 0) / want[k]
      if (g > gap + 0.001) { gap = g; worst = k }
    }
    if (worst) {
      const at = spot(KINDS[worst])
      addFish(worst, at ? { x: at[0], y: at[1], enter: 0 } : {})
    }
  }
  for (let i = 0; i < 4; i += 1) school(true)
  // 開場兩人身邊各有一群小魚，馬上就有得吃
  for (const s of [-1, 1]) for (let i = 0; i < 6; i += 1) addFish('fry', { x: s * R(4.5, 6.5), y: R(3.2, 5), vx: 0, enter: 0 })
  for (const [k, n] of [['clown', 11], ['puffer', 7], ['grouper', 4], ['cuda', 2]]) for (let i = 0; i < n; i += 1) addFish(k, { x: R(-X + 2, X - 2), enter: 0 })

  function orb(x, y, value, by) {
    const a = R(0, Math.PI * 2)
    const v = R(3, 7)
    sim.orbs.push({ n: sim.nextId++, x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, value, by, life: 7, wait: 0.35 })
  }

  const reefBlock = (o, r) => {
    for (const z of REEFS) {
      const dx = o.x - z.x
      const dy = o.y - z.y
      const d = Math.hypot(dx, dy) || 0.01
      const min = z.r + r * 0.6
      if (d < min) {
        o.x = z.x + (dx / d) * min
        o.y = z.y + (dy / d) * min
        return [dx / d, dy / d]
      }
    }
    return null
  }

  function moveFish(f) {
    const k = KINDS[f.kind]
    f.stun = Math.max(0, f.stun - DT)
    f.alert = Math.max(0, f.alert - DT)
    if (f.bubble > 0) {
      f.bubble -= DT
      f.vx = damp(f.vx, 3)
      f.vy = damp(f.vy, 3) + 1.2 * DT
    } else if (f.stun > 0) {
      f.vx = damp(f.vx, 2.5)
      f.vy = damp(f.vy, 2.5)
    } else {
      let speed = k.speed
      let steer = 3.4
      f.turn -= DT
      if (f.enter > 0) f.enter -= DT
      else if (f.turn <= 0) {
        f.turn = R(1.2, 3.2)
        f.dir = (Math.cos(f.dir) >= 0 ? 0 : Math.PI) + R(-0.5, 0.5)
        if (sim.rnd() < 0.3) f.dir += Math.PI
      }
      let wx = Math.cos(f.dir)
      let wy = Math.sin(f.dir) * 0.7
      if (f.lead) {
        const l = sim.fish.find((o) => o.n === f.lead)
        if (l) { wx = l.vx / speed + (l.x - f.x) * 0.5; wy = l.vy / speed + (l.y - f.y) * 0.5 } else f.lead = 0
      }
      // 待在自己的深度
      if (f.y < k.band[0]) wy += 0.8
      if (f.y > k.band[1]) wy -= 0.8
      // 遠離牆壁
      if (f.enter <= 0) {
        if (f.x < -X + 1.3) wx = Math.abs(wx) + 0.6
        if (f.x > X - 1.3) wx = -Math.abs(wx) - 0.6
        if (f.x < -X + 1.3 || f.x > X - 1.3) f.dir = wx > 0 ? 0 : Math.PI
      }
      if (f.y < RULES.floor + 0.8 + f.r) wy += 1
      if (f.y > RULES.top - 0.5 - f.r) wy -= 1

      // 逃離吃得下自己的玩家
      let scare = 0
      for (const p of sim.players) {
        if (p.state === 'out' || p.state === 'held') continue
        const dx = f.x - p.x
        const dy = f.y - p.y
        const d = Math.hypot(dx, dy) || 0.01
        const see = (f.kind === 'gold' ? 4.2 : 2.3) + p.r
        if (d < see && canEat(p, f)) {
          const w = 1 - d / see
          wx += (dx / d) * w * 5
          wy += (dy / d) * w * 5
          scare = Math.max(scare, w)
        }
      }
      if (scare > 0) { speed *= 1.35 + scare * 0.45; steer = 7; f.lunge = 0; f.target = -1 }

      // 大魚獵食：先停頓警告，再猛撲
      if (k.hunts && !scare) {
        f.calm -= DT
        if (f.lunge > 0) {
          f.lunge -= DT
          speed = 11.5
          steer = 9
          wx = f.lx
          wy = f.ly
          if (f.lunge <= 0) { f.calm = R(1.8, 3.4); f.target = -1 }
        } else if (f.target >= 0) {
          const p = sim.players[f.target]
          const dx = p.x - f.x
          const dy = p.y - f.y
          const d = Math.hypot(dx, dy) || 0.01
          f.aim -= DT
          speed = 0.6
          steer = 8
          wx = dx / d
          wy = dy / d
          if (p.state !== 'free' || d > 6 || canEat(p, f)) { f.target = -1; f.calm = 0.8 } else if (f.aim <= 0) { f.lunge = 0.42; f.lx = wx; f.ly = wy; sim.emit('lunge', { x: f.x, y: f.y, kind: f.kind }) }
        } else if (f.calm <= 0 && f.enter <= 0) {
          for (const p of sim.flip ? sim.players : [sim.players[1], sim.players[0]]) {
            if (p.state !== 'free' || p.invul > 0 || canEat(p, f) || hidden(p)) continue
            if (Math.hypot(p.x - f.x, p.y - f.y) < 4.4) {
              f.target = p.id
              f.aim = 0.5
              f.alert = 0.6
              sim.emit('alert', { x: f.x, y: f.y + f.r, id: p.id })
              break
            }
          }
          if (f.target < 0) f.calm = 0.25
        }
      }
      const l = Math.hypot(wx, wy) || 1
      const m = Math.min(1, l) / l
      const e = 1 - Math.exp(-steer * DT)
      f.vx += (wx * m * speed - f.vx) * e
      f.vy += (wy * m * speed - f.vy) * e
      if (Math.abs(f.vx) > 0.35) f.facing = Math.sign(f.vx)
    }
    f.x += f.vx * DT
    f.y = clamp(f.y + f.vy * DT, RULES.floor + f.r * 0.6, RULES.top - f.r * 0.5)
    if (f.enter <= 0) f.x = clamp(f.x, -X + f.r, X - f.r)
    if (f.rank > REEF_MAX) reefBlock(f, f.r)
    if (f.life > 0) {
      f.life -= DT
      if (f.life <= 0) { f.dead = true; sim.emit('goldGone', { x: f.x, y: f.y }) }
    }
  }
  const hidden = (p) => p.level <= REEF_MAX && REEFS.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r)
  sim.hidden = hidden

  // ---- 玩家互動 ----
  function eat(p, f) {
    const k = KINDS[f.kind]
    f.dead = true
    p.chain = p.chainT > 0 ? p.chain + 1 : 1
    p.chainT = 1.7
    p.stats.eaten += 1
    p.stats.chain = Math.max(p.stats.chain, p.chain)
    p.gulp = 0.2
    if (p.chain >= GORGE.chain) {
      if (!p.gorge) sim.emit('gorge', { id: p.id, x: p.x, y: p.y })
      p.gorge = GORGE.time
    }
    const n = award(p, k.score * (1 + Math.min(10, p.chain - 1) * 0.05))
    charge(p, f.kind === 'gold' ? 14 : 0.3 + k.rank * 0.32)
    if (f.rank >= 3 || f.kind === 'gold') sim.hitstop(0.025 + f.rank * 0.008)
    sim.emit('eat', { id: p.id, kind: f.kind, rank: f.rank, x: f.x, y: f.y, n, chain: p.chain })
    // 明顯落後的一方長得比較快，才有機會追回來
    grow(p, k.mass * (p.score < foe(p).score * 0.85 ? 2 : 1))
  }
  function dropPearl(p) {
    const o = sim.pearl
    if (!o || o.by !== p.id) return
    o.by = -1
    o.last = p.id
    o.lock = 0.35
    o.vx = R(-4, 4) + (p.x > 0 ? -2 : 2)
    o.vy = R(2, 5)
    sim.emit('pearlDrop', { id: p.id, x: o.x, y: o.y })
  }
  function interrupt(p) {
    dropPearl(p)
    p.suck = 0
    p.dash = 0
    p.bite = 0
    p.storm = 0
    if (p.state === 'hold') release(p, true)
  }
  function release(p, free) {
    const q = foe(p)
    p.state = 'free'
    if (q.state !== 'held') return
    q.state = 'free'
    q.invul = 0.7
    q.x = p.x + p.facing * (p.r + q.r + 0.1)
    if (free) { q.vx = p.facing * 13; q.vy = 3; q.facing = p.facing; q.ax = p.facing; q.ay = 0 }
  }
  function drop(q, share, min, by) {
    const m = Math.min(q.mass, Math.max(min * 1.8, q.mass * share))
    const n = clamp(Math.round(m / 3.5), 3, 10)
    for (let i = 0; i < n; i += 1) orb(q.x, q.y, Math.max(0.6, m / n), by)
    grow(q, -m)
  }
  function knock(q, dx, dy, v) {
    q.vx = dx * v
    q.vy = dy * v
  }
  function bite(p, q) {
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1
    const dx = (q.x - p.x) / l
    const dy = (q.y - p.y) / l
    const back = dx * q.ax + dy * q.ay > 0.35 // 由後方咬到尾巴
    const crit = back || helpless(q)
    interrupt(q)
    q.bubble = 0
    drop(q, crit ? 0.3 : 0.17, crit ? 5 : 3, p.id)
    knock(q, dx, dy, crit ? 15 : 11)
    knock(p, -dx, -dy, 5)
    q.invul = 0.9
    p.dash = 0
    p.bite = 0
    p.stats.bites += 1
    const n = award(p, crit ? 200 : 100)
    charge(p, 9)
    charge(q, 5)
    sim.hitstop(crit ? 0.11 : 0.07)
    sim.emit('bite', { id: q.id, by: p.id, crit, n, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, dx, dy })
  }
  function grab(p, q) {
    interrupt(q)
    p.dash = 0
    p.bite = 0
    p.suck = 0
    p.state = 'hold'
    p.struggle = 0
    q.state = 'held'
    q.bubble = 0
    q.dizzy = 0
    q.struggle = 0
    q.lastDir = 0
    sim.hitstop(0.12)
    sim.emit('grab', { id: q.id, by: p.id, x: q.x, y: q.y })
  }
  function out(q, x, y) {
    q.state = 'out'
    q.t = 1.3
    q.x = x
    q.y = y
    q.vx = q.vy = 0
    q.rage = q.dizzy = q.bubble = q.storm = q.magnet = 0
    grow(q, LEVELS[Math.max(1, q.level - 1)].mass - q.mass)
  }
  function swallow(p, q) {
    // 落後的一方吞掉領先者，搶走的分數加倍
    const upset = q.score > p.score
    const steal = Math.min(q.score, clamp(Math.round((q.score * (upset ? 0.25 : 0.12)) / 10) * 10, 100, upset ? 2000 : 600))
    q.score -= steal
    const n = award(p, 400) + steal
    p.score += steal
    p.state = 'free'
    p.gulp = 0.5
    p.stats.swallows += 1
    charge(p, 12)
    charge(q, 25)
    const size = 6 + q.mass * 0.2
    out(q, q.x, q.y)
    sim.hitstop(0.16)
    sim.emit('swallow', { id: q.id, by: p.id, x: p.x + p.ax * p.r, y: p.y + p.ay * p.r, n, steal, upset })
    grow(p, size)
  }
  // 完美閃避：退還體力、對手撲空發暈，換自己反擊
  function dodge(p, by, x, y) {
    p.invul = Math.max(p.invul, 0.45)
    p.stamina = Math.min(MOVE.stamina, p.stamina + 1)
    p.wait = Math.min(p.wait, 0.12)
    p.stats.dodges += 1
    award(p, 100)
    charge(p, 10)
    sim.emit('dodge', { id: p.id, by, x, y })
  }
  const fresh = (p) => p.dash > MOVE.dash.time - MOVE.dodge.window
  function assist(p) {
    let best = 0
    let to = null
    const q = foe(p)
    const see = (o, bias) => {
      const dx = o.x + o.vx * 0.08 - p.x
      const dy = o.y + o.vy * 0.08 - p.y
      const d = Math.hypot(dx, dy) || 0.01
      const c = (dx * p.ax + dy * p.ay) / d
      if (d > MOVE.assist.range + p.r || c < MOVE.assist.cos) return
      const v = c + bias - d * 0.06
      if (v > best) { best = v; to = [dx / d, dy / d] }
    }
    for (const f of sim.fish) if (!f.dead && canEat(p, f)) see(f, f.rank * 0.03 + (f.kind === 'gold' ? 0.2 : 0))
    if (q.state === 'free' && q.invul <= 0) see(q, 0.3)
    if (to) [p.ax, p.ay] = to
  }
  function hurt(p, f) {
    const l = Math.hypot(p.x - f.x, p.y - f.y) || 1
    interrupt(p)
    p.bubble = 0
    drop(p, 0.22, 3, -1)
    knock(p, (p.x - f.x) / l, (p.y - f.y) / l, 12)
    p.invul = 1.5
    f.lunge = 0
    f.target = -1
    f.calm = R(2.5, 4)
    sim.hitstop(0.08)
    sim.emit('hurt', { id: p.id, x: p.x, y: p.y })
  }

  function control(p, inp) {
    for (const k of ['cool', 'wait', 'invul', 'gulp', 'chainT', 'gorge', 'sting', 'magnet', 'bite']) p[k] = Math.max(0, p[k] - DT)
    if (!p.chainT) p.chain = 0
    if (p.rage > 0) { p.rage -= DT; if (p.rage <= 0) { p.rage = 0; sim.emit('rageEnd', { id: p.id, x: p.x, y: p.y }) } }
    // 大塊頭容易餓：四階以上體重會慢慢降到剛好維持該階，被咬一口就會退化
    if (p.level >= 4) p.mass = Math.max(LEVELS[p.level].mass, p.mass - (p.level - 2) * HUNGER * DT)
    const size = LEVELS[p.level].r * (p.rage > 0 ? Math.max(1.15, 1.2) : 1)
    p.r += (size - p.r) * (1 - Math.exp(-9 * DT))

    if (p.state === 'out') {
      p.t -= DT
      if (p.t <= 0) {
        p.state = 'free'
        p.x = clamp(foe(p).x > 0 ? foe(p).x - 14 : foe(p).x + 14, -X + 3, X - 3)
        p.y = 4.5
        p.px = p.x
        p.py = p.y
        p.facing = -Math.sign(p.x)
        p.ax = p.facing
        p.ay = 0
        p.r = LEVELS[p.level].r
        p.stamina = MOVE.stamina
        p.invul = 2
        sim.emit('respawn', { id: p.id, x: p.x, y: p.y })
      }
      return
    }

    const len = Math.hypot(inp.x, inp.y)
    const ix = len > 0 ? inp.x / Math.max(1, len) : 0
    const iy = len > 0 ? inp.y / Math.max(1, len) : 0
    const tap = inp.attackPress || inp.powerPress

    if (p.state === 'held') {
      // 連按或左右搖晃都能掙脫
      const d = Math.sign(inp.x)
      if (tap || (d && d !== p.lastDir)) {
        p.struggle += tap ? HOLD.victim : HOLD.victim * 0.7
        sim.emit('struggle', { id: p.id, x: p.x, y: p.y })
      }
      if (d) p.lastDir = d
      return
    }

    p.dizzy = Math.max(0, p.dizzy - DT)
    if (p.bubble > 0) {
      p.bubble -= DT * (1 + (tap ? 14 : 0))
      p.vx = damp(p.vx, 2.4)
      p.vy = damp(p.vy, 2.4) + 1.6 * DT
      if (p.bubble <= 0) { p.bubble = 0; p.invul = Math.max(p.invul, 0.35); sim.emit('pop', { x: p.x, y: p.y, id: p.id }) }
      return
    }
    if (p.dizzy > 0) {
      p.vx = damp(p.vx, 3)
      p.vy = damp(p.vy, 3)
      return
    }

    p.stamina = Math.min(MOVE.stamina, p.stamina + DT * (p.dash > 0 || p.suck > 0 ? 0 : MOVE.regen))

    if (p.storm > 0) {
      p.storm -= DT
      p.vx = damp(p.vx, 9)
      p.vy = damp(p.vy, 9)
      if (p.storm <= 0) thunder(p)
      return
    }

    if (len > 0.2 && p.dash <= 0) {
      p.ax = ix / Math.hypot(ix, iy)
      p.ay = iy / Math.hypot(ix, iy)
      if (Math.abs(ix) > 0.2) {
        const s = Math.sign(ix)
        if (s !== p.facing) { p.facing = s; sim.emit('turn', { id: p.id }) }
      }
    } else if (len <= 0.2 && p.dash <= 0) { p.ax = p.facing; p.ay = 0 }

    if (p.state === 'free' && chord(p, inp) && p.gauge >= 100) {
      p.gauge = 0
      p.suck = 0
      p.dash = 0
      p.stats.supers += 1
      if (p.id === 0) { p.rage = SUPER.rage; p.invul = Math.max(p.invul, 0.6) } else { p.storm = SUPER.storm.charge; p.invul = SUPER.storm.charge + 0.2 }
      sim.hitstop(0.35)
      sim.emit('super', { id: p.id, x: p.x, y: p.y })
      return
    }

    // 衝刺咬：按下的瞬間就衝，提早 0.12 秒按也會記住
    if (inp.attackPress) p.want = 0.12
    p.want = Math.max(0, (p.want ?? 0) - DT)
    if (p.want > 0 && p.dash <= 0 && p.wait <= 0 && p.state === 'free') {
      p.want = 0
      if (p.stamina >= MOVE.dash.cost) {
        p.stamina -= MOVE.dash.cost
        assist(p)
        p.dash = MOVE.dash.time
        p.bite = MOVE.dash.bite
        p.suck = 0
        p.wait = MOVE.dash.time + MOVE.dash.rest
        const v = MOVE.dash.speed * (p.rage > 0 ? 1.15 : 1)
        p.vx = p.ax * v
        p.vy = p.ay * v
        sim.emit('dash', { id: p.id, x: p.x, y: p.y, ax: p.ax, ay: p.ay })
      } else sim.emit('tired', { id: p.id, x: p.x, y: p.y })
    }

    // 吸水：按住把前方的魚吸過來，放開吐出泡泡砲
    if (p.state === 'free' && p.dash <= 0) {
      if (inp.powerPress && p.cool <= 0) { p.suck = DT; sim.emit('suck', { id: p.id, x: p.x, y: p.y }) }
      if (p.suck > 0) {
        if (inp.power) {
          const before = p.suck
          p.suck += DT
          if (before < MOVE.suck.full && p.suck >= MOVE.suck.full) sim.emit('loaded', { id: p.id, x: p.x, y: p.y })
          if (p.suck > 2.4) spit(p)
        } else spit(p)
      }
    }

    if (p.dash > 0) {
      p.dash -= DT
      if (p.dash <= 0) { p.vx *= 0.5; p.vy *= 0.5 }
    } else {
      const top = LEVELS[p.level].speed * (p.suck > 0 ? 0.5 : p.state === 'hold' ? 0.5 : 1) * (p.rage > 0 ? 1.15 : p.gorge > 0 ? 1.18 : 1) * (sim.pearl?.by === p.id ? 0.92 : 1)
      const sp = Math.hypot(p.vx, p.vy)
      p.vx += ix * MOVE.accel * DT
      p.vy += iy * MOVE.accel * DT
      const now = Math.hypot(p.vx, p.vy)
      // 超過極速時（衝刺尾段、被擊退）平順收斂，不會突然煞車
      const cap = Math.max(top, sp * Math.exp(-7 * DT))
      if (now > cap) { p.vx *= cap / now; p.vy *= cap / now }
      if (!ix) p.vx = damp(p.vx, MOVE.drag)
      if (!iy) p.vy = damp(p.vy, MOVE.drag)
    }
  }
  function spit(p) {
    const k = clamp(p.suck / MOVE.suck.full, 0, 1)
    p.suck = 0
    p.cool = MOVE.bubble.cool
    if (k < 0.25) return
    const r = 0.26 + k * 0.3
    const v = MOVE.bubble.speed * (0.75 + k * 0.4)
    const d = p.r + r * 0.6
    sim.bubbles.push({ n: sim.nextId++, id: p.id, x: p.x + p.ax * d, y: p.y + p.ay * d, px: p.x + p.ax * d, py: p.y + p.ay * d, vx: p.ax * v, vy: p.ay * v, r, k, life: MOVE.bubble.life })
    p.vx -= p.ax * 4 * k
    p.vy -= p.ay * 4 * k
    sim.emit('spit', { id: p.id, x: p.x + p.ax * d, y: p.y + p.ay * d, k, ax: p.ax, ay: p.ay })
  }
  function thunder(p) {
    p.storm = 0
    p.magnet = SUPER.storm.pull
    const hits = []
    for (const f of sim.fish) if (Math.hypot(f.x - p.x, f.y - p.y) < SUPER.storm.range) { f.stun = SUPER.storm.pull + 0.4; f.target = -1; f.lunge = 0; hits.push([f.x, f.y]) }
    const q = foe(p)
    const near = q.state === 'free' && q.invul <= 0 && Math.hypot(q.x - p.x, q.y - p.y) < SUPER.storm.range
    if (near) {
      interrupt(q)
      q.rage = Math.min(q.rage, 1)
      q.bubble = 0
      q.dizzy = SUPER.storm.stun
      drop(q, 0.15, 3, p.id)
      hits.push([q.x, q.y])
    }
    sim.hitstop(0.12)
    sim.emit('storm', { id: p.id, x: p.x, y: p.y, hits, near })
  }

  function moveBody(p) {
    if (p.state === 'out') return
    if (p.state === 'held') {
      const h = foe(p)
      p.x = h.x + h.ax * h.r * 0.95
      p.y = h.y + h.ay * h.r * 0.95
      p.vx = h.vx
      p.vy = h.vy
      return
    }
    p.x += p.vx * DT
    p.y += p.vy * DT
    const r = p.r
    const wall = (axis, v, edge) => {
      const speed = Math.abs(p[v])
      p[axis] = edge
      if (speed > 12) sim.emit('wall', { id: p.id, x: p.x, y: p.y, k: speed / 18 })
      p[v] *= -0.35
    }
    if (p.x < -X + r) wall('x', 'vx', -X + r)
    if (p.x > X - r) wall('x', 'vx', X - r)
    if (p.y < RULES.floor + r * 0.7) wall('y', 'vy', RULES.floor + r * 0.7)
    if (p.y > RULES.top - r * 0.6) wall('y', 'vy', RULES.top - r * 0.6)
    if (powerOf(p) > REEF_MAX) {
      const n = reefBlock(p, r)
      if (n) {
        const into = p.vx * n[0] + p.vy * n[1]
        if (into < 0) { p.vx -= n[0] * into * 1.6; p.vy -= n[1] * into * 1.6 }
        if (p.sting <= 0) { p.sting = 0.6; sim.emit('sting', { id: p.id, x: p.x - n[0] * r, y: p.y - n[1] * r }) }
      }
    }
  }

  function feed(p) {
    if (p.state !== 'free' || helpless(p) || p.storm > 0) return
    const mx = p.x + p.ax * p.r * 0.45
    const my = p.y + p.ay * p.r * 0.45
    const reach = p.r * 0.85 + (p.bite > 0 ? 0.22 : 0)
    let near = false
    for (const f of sim.fish) {
      if (f.dead) continue
      let dx = f.x - mx
      let dy = f.y - my
      let d = Math.hypot(dx, dy) || 0.01
      const ok = canEat(p, f)
      const cone = p.suck > 0.06 && d < MOVE.suck.range + p.r && (dx * p.ax + dy * p.ay) / d > MOVE.suck.cos
      if ((cone && f.rank <= powerOf(p) + 1) || (p.magnet > 0 && f.stun > 0 && ok) || (p.gorge > 0 && ok && d < GORGE.pull + p.r)) {
        const pull = MOVE.suck.pull * (ok ? 1 : 0.3) * (1.3 - Math.min(1, d / 6))
        f.vx -= (dx / d) * pull * DT
        f.vy -= (dy / d) * pull * DT
      }
      if (!ok) {
        // 被大魚咬：對方正在撲擊，或直接撞上嘴巴
        const touch = Math.hypot(f.x + f.facing * f.r * 0.5 - p.x, f.y - p.y) < f.r * 0.6 + p.r * 0.6
        // 猛撲咬到的瞬間衝開
        if (touch && f.lunge > 0 && fresh(p) && ((f.x - p.x) * p.ax + (f.y - p.y) * p.ay) / d < 0.5) {
          f.lunge = 0
          f.target = -1
          f.stun = 1.6
          sim.hitstop(0.06)
          dodge(p, -1, (f.x + p.x) / 2, (f.y + p.y) / 2)
          return
        }
        if (touch && KINDS[f.kind].hunts && f.stun <= 0 && f.bubble <= 0 && p.invul <= 0 && !p.dash) { hurt(p, f); return }
        // 衝刺咬大魚的肉：咬得下一點分數，但會被彈開
        if (p.bite > 0 && d < reach + f.r * 0.5 && f.bitten !== p.id) {
          f.bitten = p.id
          for (let i = 0; i < 2; i += 1) orb(f.x, f.y, 1.4, p.id)
          knock(p, -p.ax, -p.ay, 7)
          p.dash = 0
          p.bite = 0
          p.invul = Math.max(p.invul, 0.35)
          f.vx += p.ax * 4
          f.stun = Math.max(f.stun, 0.35)
          sim.hitstop(0.05)
          sim.emit('nip', { id: p.id, x: (f.x + p.x) / 2, y: (f.y + p.y) / 2 })
          return
        }
        continue
      }
      if (d < reach + f.r + 0.7) near = true
      if (d < reach + f.r * 0.45) eat(p, f)
    }
    for (const o of sim.orbs) {
      if (o.dead || o.wait > 0) continue
      const dx = p.x - o.x
      const dy = p.y - o.y
      const d = Math.hypot(dx, dy) || 0.01
      if (d < p.r + 1.3 || (p.suck > 0.06 && d < MOVE.suck.range + p.r)) { o.vx += (dx / d) * 40 * DT; o.vy += (dy / d) * 40 * DT }
      if (d < p.r + 0.2) {
        o.dead = true
        const n = award(p, 12)
        charge(p, 0.35)
        sim.emit('orb', { id: p.id, x: o.x, y: o.y, n })
        grow(p, o.value)
      }
    }
    p.mouth = near ? 0.14 : Math.max(0, p.mouth - DT)
  }

  function duel(a, b) {
    if (a.state !== 'free' || b.state !== 'free') return
    for (const [p, q] of [[a, b], [b, a]]) {
      // 吸力也會拉動對手
      if (p.suck > 0.06 && !helpless(p)) {
        const dx = q.x - p.x
        const dy = q.y - p.y
        const d = Math.hypot(dx, dy) || 0.01
        if (d < MOVE.suck.range + p.r && (dx * p.ax + dy * p.ay) / d > MOVE.suck.cos) {
          const k = 15 + clamp(powerOf(p) - powerOf(q), -2, 3) * 6
          q.vx -= (dx / d) * k * DT * 2
          q.vy -= (dy / d) * k * DT * 2
        }
      }
    }
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    if (d > a.r + b.r + 0.5) return
    const near = (p, q) => {
      const dx = q.x - p.x - p.ax * p.r * 0.45
      const dy = q.y - p.y - p.ay * p.r * 0.45
      const front = ((q.x - p.x) * p.ax + (q.y - p.y) * p.ay) / (d || 1) > 0.1
      return front && !helpless(p) && p.storm <= 0 && Math.hypot(dx, dy) < p.r * 0.85 + q.r * 0.55 + (p.bite > 0 ? 0.25 : 0)
    }
    const na = near(a, b)
    const nb = near(b, a)
    // 正面對衝：彼此彈開
    if (na && nb && a.bite > 0 && b.bite > 0 && !canSwallow(a, b) && !canSwallow(b, a)) {
      const dx = (b.x - a.x) / (d || 1)
      const dy = (b.y - a.y) / (d || 1)
      knock(a, -dx, -dy, 13)
      knock(b, dx, dy, 13)
      a.dash = b.dash = a.bite = b.bite = 0
      charge(a, 10)
      charge(b, 10)
      sim.hitstop(0.12)
      sim.emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
      return
    }
    // 不讓固定一方先判定：先看誰正在咬
    const order = (b.bite > 0) === (a.bite > 0) ? sim.flip : a.bite > 0
    const turns = order ? [[a, b, na], [b, a, nb]] : [[b, a, nb], [a, b, na]]
    for (const [p, q, n] of turns) {
      if (!n || q.invul > 0) continue
      if ((p.bite > 0 || p.suck > 0) && fresh(q) && ((p.x - q.x) * q.ax + (p.y - q.y) * q.ay) / (d || 1) < 0.5) {
        p.dash = p.bite = p.suck = 0
        p.dizzy = MOVE.dodge.daze
        p.vx *= 0.3
        p.vy *= 0.3
        sim.hitstop(0.09)
        dodge(q, p.id, (p.x + q.x) / 2, (p.y + q.y) / 2)
        return
      }
      if (canSwallow(p, q)) { grab(p, q); return }
      if (p.bite > 0) { bite(p, q); return }
    }
    // 身體互相推擠
    const min = (a.r + b.r) * 0.72
    if (d < min) {
      const dx = (b.x - a.x) / (d || 1) || 1
      const dy = (b.y - a.y) / (d || 1)
      const push = (min - d) * 14
      a.vx -= dx * push * DT * 10; a.vy -= dy * push * DT * 10
      b.vx += dx * push * DT * 10; b.vy += dy * push * DT * 10
    }
  }

  // 吞食拉鋸：時間到就吞下，對手掙脫則反咬一口
  function wrestle(p, inp) {
    if (p.state !== 'hold') return
    const q = foe(p)
    p.struggle += HOLD.base * DT + (inp.attackPress || inp.powerPress ? HOLD.holder : 0)
    if (q.struggle >= 1) {
      release(p, true)
      p.dizzy = 0.9
      q.stats.escapes += 1
      drop(p, 0.12, 3, q.id)
      charge(q, 18)
      sim.hitstop(0.1)
      sim.emit('escape', { id: q.id, by: p.id, x: q.x, y: q.y })
    } else if (p.struggle >= 1) swallow(p, q)
  }

  function runShark() {
    if (sim.sharks.length && sim.left <= sim.sharks[0] && !sim.shark) {
      sim.sharks.shift()
      const lead = sim.players[0].score > sim.players[1].score ? sim.players[0] : sim.players[1].score > sim.players[0].score ? sim.players[1] : sim.players[sim.rnd() < 0.5 ? 0 : 1]
      const dir = sim.rnd() < 0.5 ? 1 : -1
      const y = clamp(lead.y, -4.8, 5.2)
      sim.shark = { x: -dir * (X + 6), y, px: -dir * (X + 6), py: y, dir, warn: SHARK.warn, bitten: 0 }
      sim.emit('warn', { y, dir })
    }
    const s = sim.shark
    if (!s) return
    if (s.warn > 0) {
      s.warn -= DT
      if (s.warn <= 0) sim.emit('shark', { y: s.y, dir: s.dir })
      return
    }
    s.x += s.dir * SHARK.speed * DT
    const head = s.x + s.dir * SHARK.len * 0.75
    for (const f of sim.fish) if (Math.abs(f.y - s.y) < SHARK.half && Math.abs(f.x - head) < 1) { f.dead = true; sim.emit('crunch', { x: f.x, y: f.y }) }
    for (const p of sim.players) {
      if (p.state === 'out' || p.state === 'held' || Math.abs(p.y - s.y) > SHARK.half + p.r * 0.4) continue
      const rel = (p.x - s.x) * s.dir
      if (rel > SHARK.len * 0.3 && rel < SHARK.len + p.r * 0.5 && p.invul <= 0) {
        interrupt(p)
        p.dizzy = p.bubble = 0
        const lost = Math.min(p.score, 300)
        p.score -= lost
        drop(p, 0.3, 5, -1)
        out(p, p.x, p.y)
        sim.hitstop(0.14)
        sim.emit('devoured', { id: p.id, x: p.x, y: p.y, lost })
      } else if (rel < SHARK.len * 0.3 && rel > -SHARK.len && p.bite > 0 && !(s.bitten & (1 << p.id))) {
        // 咬鯊魚尾巴：掉出大量肉塊
        s.bitten |= 1 << p.id
        for (let i = 0; i < 9; i += 1) orb(p.x, p.y, 2, p.id)
        const n = award(p, 300)
        charge(p, 15)
        p.bite = p.dash = 0
        knock(p, 0, Math.sign(p.y - s.y) || 1, 12)
        p.invul = 0.6
        sim.hitstop(0.1)
        sim.emit('sharkBite', { id: p.id, n, x: p.x, y: p.y })
      }
    }
    if (Math.abs(s.x) > X + 7 && s.x * s.dir > 0) sim.shark = null
  }

  function runPearl() {
    if (!sim.pearl && sim.pearls.length && sim.left <= sim.pearls[0]) {
      sim.pearls.shift()
      const x = R(-2, 2)
      sim.pearl = { x, y: RULES.top - 0.3, px: x, py: RULES.top - 0.3, vx: 0, vy: 0, by: -1, last: -1, lock: 0.8, left: PEARL.time, tick: 0 }
      sim.emit('pearl', { x, y: RULES.top - 0.3 })
    }
    const o = sim.pearl
    if (!o) return
    o.left -= DT
    o.lock -= DT
    const h = o.by >= 0 ? sim.players[o.by] : null
    if (h) {
      const e = 1 - Math.exp(-22 * DT)
      o.x += (h.x - o.x) * e
      o.y += (h.y + h.r * 0.9 + 0.3 - o.y) * e
      o.tick += DT
      if (o.tick >= PEARL.tick) { o.tick -= PEARL.tick; sim.emit('pearlTick', { id: h.id, x: o.x, y: o.y, n: award(h, PEARL.points) }) }
      if (hidden(h)) dropPearl(h) // 不能含著珍珠躲進海葵
    } else {
      o.vx = damp(o.vx, 1.6)
      o.vy = damp(o.vy, 1.6) - 2.4 * DT
      o.x = clamp(o.x + o.vx * DT, -X + 0.6, X - 0.6)
      o.y = clamp(o.y + o.vy * DT, RULES.floor + 1.6, RULES.top - 0.3)
      const turns = sim.flip ? sim.players : [sim.players[1], sim.players[0]]
      if (o.lock <= 0) for (const p of turns) {
        if (p.state !== 'free' || helpless(p) || hidden(p) || (p.id === o.last && o.lock > -0.5) || Math.hypot(p.x - o.x, p.y - o.y) > p.r + PEARL.r) continue
        o.by = p.id
        o.tick = 0
        sim.emit('pearlGet', { id: p.id, x: o.x, y: o.y })
        break
      }
    }
    if (o.left <= 0) {
      const w = o.by >= 0 ? sim.players[o.by] : null
      sim.emit('pearlEnd', { id: o.by, x: o.x, y: o.y, n: w ? award(w, PEARL.bonus) : 0 })
      sim.pearl = null
    }
  }

  function world() {
    direct()
    runPearl()
    sim.golden -= DT
    if (sim.golden <= 0) {
      sim.golden = sim.frenzy ? 5 : 13
      const g = addFish('gold')
      sim.emit('gold', { x: clamp(g.x, -X, X), y: g.y })
    }
    runShark()
    for (const f of sim.fish) moveFish(f)
    for (const o of sim.orbs) {
      o.wait -= DT
      o.life -= DT
      o.vx = damp(o.vx, 3.2)
      o.vy = damp(o.vy, 3.2) - 0.8 * DT
      o.x = clamp(o.x + o.vx * DT, -X + 0.2, X - 0.2)
      o.y = clamp(o.y + o.vy * DT, RULES.floor + 0.15, RULES.top - 0.2)
      if (o.life <= 0) o.dead = true
    }
    for (const b of sim.bubbles) {
      b.life -= DT
      b.vx = damp(b.vx, 0.9)
      b.vy = damp(b.vy, 0.9)
      b.x += b.vx * DT
      b.y += b.vy * DT
      const q = sim.players[1 - b.id]
      if (q.state === 'free' && q.invul <= 0 && q.bubble <= 0 && Math.hypot(q.x - b.x, q.y - b.y) < q.r * 0.8 + b.r) {
        b.dead = true
        if (q.bite > 0) sim.emit('pop', { x: b.x, y: b.y, id: q.id, cut: true }) // 衝刺可以刺破泡泡
        else {
          interrupt(q)
          q.bubble = 0.75 + b.k * 0.9
          q.vx = b.vx * 0.5
          q.vy = b.vy * 0.5
          charge(sim.players[b.id], 10)
          sim.emit('trap', { id: q.id, by: b.id, x: q.x, y: q.y })
        }
      }
      if (!b.dead) for (const f of sim.fish) {
        if (f.dead || f.bubble > 0 || Math.hypot(f.x - b.x, f.y - b.y) > f.r * 0.7 + b.r) continue
        f.bubble = 1.6 + b.k * 1.6
        f.target = -1
        f.lunge = 0
        f.vx = b.vx * 0.35
        f.vy = b.vy * 0.35
        sim.emit('trapFish', { x: f.x, y: f.y })
        if (f.rank >= 3) { b.dead = true; break }
      }
      if (b.life <= 0 || Math.abs(b.x) > X || b.y > RULES.top || b.y < RULES.floor) { if (!b.dead) sim.emit('pop', { x: b.x, y: b.y, id: -1 }); b.dead = true }
    }
    sim.fish = sim.fish.filter((f) => !f.dead)
    sim.orbs = sim.orbs.filter((o) => !o.dead)
    sim.bubbles = sim.bubbles.filter((b) => !b.dead)
  }

  sim.idle = () => { for (const f of sim.fish) moveFish(f) }
  sim.update = (inputs) => {
    const [a, b] = sim.players
    if (!sim.frenzy && sim.left <= RULES.frenzy) { sim.frenzy = true; sim.golden = Math.min(sim.golden, 1); sim.emit('frenzy') }
    control(a, inputs[0])
    control(b, inputs[1])
    wrestle(a, inputs[0])
    wrestle(b, inputs[1])
    // 先移動抓人的一方，被叼住的才會跟在嘴邊
    const first = a.state === 'held' ? b : a
    moveBody(first)
    moveBody(first === a ? b : a)
    duel(a, b)
    // 每一步交換先後，兩人同時咬到同一條魚時才公平
    sim.flip = !sim.flip
    feed(sim.flip ? a : b)
    feed(sim.flip ? b : a)
    world()
  }
  sim.after = () => { for (const f of sim.fish) moveFish(f); for (const p of sim.players) { p.vx = damp(p.vx, 2); p.vy = damp(p.vy, 2); if (p.state === 'free') { p.x += p.vx * DT; p.y += p.vy * DT } } }
  sim.timeUp = () => {
    const [a, b] = sim.players
    sim.finish(a.score === b.score ? -1 : a.score > b.score ? 0 : 1)
  }
  sim.addFish = addFish
  sim.moving().forEach((o) => { o.px = o.x; o.py = o.y })
  return sim
}
