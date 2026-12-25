// 合成召喚大戰的規則。每人一塊 5×3 的棋盤：怪獸自動掉下來，兩隻一樣的合成進化，再召喚到上面的戰場打對方的塔。
import { clamp, createCore, createRandom, DT } from '../../shared/arcade/core.js'
import { BEASTS, KINDS, STAGES, statOf } from './beasts.js'

export const COLS = 5
export const ROWS = 3
export const CELLS = COLS * ROWS
export const FIELD = { tower: 8.7, gate: 7.7, wall: 0.75 }
export const RULES = {
  seconds: 180, hp: 5600, start: 6, cap: 12,
  drop: 1.3, dropLate: 0.85, late: 60, // 最後 60 秒掉得更快
  auto: [0.4, 0.2], // 按住合成鍵多久開始連續合成、每次間隔
  lock: 0.3, // 召喚後要隔多久才能再召喚
  towerRange: 4.6, towerDmg: 15, towerEvery: 0.8,
  rage: [2 / 3, 1 / 3] // 塔剩這麼多血時爆發：震退敵人，並送一隻二階怪獸
}
const cellAt = (x, y) => y * COLS + x
export const posOf = (i) => [i % COLS, Math.floor(i / COLS)]
export const dirOf = (id) => (id ? -1 : 1)
export const same = (a, b) => !!a && !!b && a.kind === b.kind && a.stage === b.stage

// 和這一格一樣、可以合成的另一隻，選最近的；沒有就回傳 -1
export function twinOf(p, i) {
  const me = p.board[i]
  if (!me || me.stage >= STAGES) return -1
  const [x, y] = posOf(i)
  let best = -1
  let dist = 99
  p.board.forEach((b, k) => {
    if (k === i || !same(me, b)) return
    const [a, c] = posOf(k)
    const d = Math.abs(a - x) + Math.abs(c - y)
    if (d < dist) { dist = d; best = k }
  })
  return best
}

// 往一個方向找最近的怪獸，空格直接跳過；那邊沒有了就從另一頭繞回來
export function toward(p, dx, dy) {
  const [x, y] = posOf(p.at)
  let best = -1
  let score = 1e9
  p.board.forEach((b, i) => {
    if (!b || i === p.at) return
    const [a, c] = posOf(i)
    const along = (a - x) * dx + (c - y) * dy
    const side = Math.abs((a - x) * dy) + Math.abs((c - y) * dx)
    if (along === 0) return
    const v = (along > 0 ? along : along + (dx ? COLS : ROWS) + 20) + side * 2.1
    if (v < score) { score = v; best = i }
  })
  return best
}
// 按下合成鍵會合的那一對 { i, k }：先看選到的那隻，牠沒有伴就挑階級最高、離得最近的一對
export function nextPair(p) {
  const k = twinOf(p, p.at)
  if (k >= 0) return { i: p.at, k }
  const list = p.board.map((_, c) => c).filter((c) => twinOf(p, c) >= 0)
  if (!list.length) return null
  const i = nearest(p, list)
  return { i, k: twinOf(p, i) }
}
// 階級最高的優先，一樣高就選離游標近的
function nearest(p, list) {
  const [x, y] = posOf(p.at)
  const far = (c) => { const [a, b] = posOf(c); return Math.abs(a - x) + Math.abs(b - y) - p.board[c].stage * 100 }
  return list.reduce((a, b) => (far(b) < far(a) ? b : a))
}
// 選到的那隻被派走或合掉後，游標自動移到最強的一隻
function settle(p) {
  if (p.board[p.at]) return
  const list = p.board.map((_, c) => c).filter((c) => p.board[c])
  if (list.length) p.at = nearest(p, list)
}

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed, seconds: RULES.seconds })
  const bag = createRandom(seed * 31 + 7)
  // 兩人拿到的怪獸順序完全一樣，輸贏只看怎麼合成
  const order = []
  const kindAt = (n) => {
    while (order.length <= n) {
      const five = [...KINDS]
      while (five.length) order.push(five.splice(Math.floor(bag() * five.length), 1)[0])
    }
    return order[n]
  }

  sim.players = [0, 1].map((id) => ({
    id, hp: RULES.hp, board: Array(CELLS).fill(null), at: cellAt(2, 1), taken: 0, dropT: RULES.drop, lock: 0, hold: 0, auto: 0, shotT: 0, rage: 0, chain: 0, chainT: 0,
    stats: { merges: 0, summons: 0, best: 1, kills: 0, dealt: 0, king: 0, full: 0 }
  }))
  sim.units = []
  sim.shots = []
  sim.tasks = []
  sim.hot = false

  const later = (t, fn) => sim.tasks.push({ t, fn })
  const foes = (id) => sim.units.filter((u) => u.id !== id && u.hp > 0)
  const pals = (id) => sim.units.filter((u) => u.id === id && u.hp > 0)
  const front = (id) => sim.players[id]

  function put(p, kind, stage = 1) {
    const free = p.board.flatMap((b, i) => (b ? [] : [i]))
    if (!free.length) return false
    const i = free[Math.floor(bagOf(p)() * free.length)]
    p.board[i] = { kind, stage, n: sim.nextId++, born: sim.time }
    sim.emit('drop', { id: p.id, i, kind, stage })
    return true
  }
  // 掉落的位置也用各自的亂數，兩邊互不影響
  const spots = [createRandom(seed + 11), createRandom(seed + 11)]
  const bagOf = (p) => spots[p.id]
  for (const p of sim.players) { for (let k = 0; k < RULES.start; k += 1) put(p, kindAt(p.taken++)); settle(p) }
  sim.events.length = 0

  // ---- 傷害 ----
  function hurt(u, dmg, by, { kind, stage = 1, big = false, push = 0 } = {}) {
    if (u.hp <= 0) return
    let d = dmg
    if (u.shield > 0) { const s = Math.min(u.shield, d); u.shield -= s; d -= s; if (u.shield <= 0) sim.emit('crack', { x: u.x, u: u.n }) }
    u.hp -= d
    u.hit = 0.16
    if (push) u.x = clamp(u.x - dirOf(u.id) * push, -FIELD.gate, FIELD.gate)
    sim.emit('hit', { x: u.x, u: u.n, dmg: Math.round(dmg), by, kind, stage, big, tall: u.stage })
    if (u.hp <= 0) {
      sim.players[by].stats.kills += 1
      sim.emit('die', { id: u.id, x: u.x, kind: u.kind, stage: u.stage, u: u.n })
    }
  }
  function hurtTower(id, dmg, { kind, stage = 1, big = false } = {}) {
    const p = front(id)
    if (sim.phase !== 'fight' || p.hp <= 0) return
    const d = dmg * (BEASTS[kind]?.siege ?? 1)
    p.hp = Math.max(0, p.hp - d)
    sim.players[1 - id].stats.dealt += d
    sim.emit('tower', { id, dmg: Math.round(d), kind, stage, big })
    if (p.hp <= 0) { sim.emit('fall', { id }); sim.finish(1 - id); return }
    while (p.rage < RULES.rage.length && p.hp <= RULES.hp * RULES.rage[p.rage]) {
      p.rage += 1
      foes(id).forEach((u) => { if (Math.abs(u.x - towerX(id)) < 6.5) { u.stun = Math.max(u.stun, 0.8); u.x = clamp(u.x - dirOf(u.id) * 3, -FIELD.gate, FIELD.gate); u.cast = null } })
      const gift = put(p, kindAt(p.taken + 1), 2)
      sim.emit('rage', { id, gift })
    }
  }
  const towerX = (id) => -dirOf(id) * FIELD.tower
  // 對 x 附近所有敵人造成傷害，碰到塔就連塔一起打
  function blast(id, x, r, dmg, o = {}) {
    const list = foes(id).filter((u) => Math.abs(u.x - x) <= r + 0.2)
    list.forEach((u) => hurt(u, dmg, id, o))
    if (Math.abs(towerX(1 - id) - x) <= r + FIELD.wall) hurtTower(1 - id, dmg * (o.tower ?? 1), o)
    return list
  }
  const guard = (u, amount) => { u.shield = Math.max(u.shield, amount); u.shieldMax = Math.max(u.shield, u.shieldMax); sim.emit('shield', { x: u.x, u: u.n }) }

  // ---- 招式：每種怪獸四階各一招 ----
  const SKILL = {
    lion: [
      (u, t) => { strike(u, t, 1.8); sim.emit('claw', { id: u.id, x: aim(u, t), n: 1, stage: 1 }) },
      (u, t) => { for (let k = 0; k < 3; k += 1) later(k * 0.13, () => { const x = aim(u, t); blast(u.id, x, 0.7, u.dmg * 0.9, tag(u)); sim.emit('claw', { id: u.id, x, n: k + 1, stage: 2 }) }) },
      (u) => {
        const from = u.x
        const end = clamp(u.x + dirOf(u.id) * 3.4, -FIELD.gate, FIELD.gate)
        const done = new Set()
        u.rush = { from, end, t: 0, max: 0.34, touch: () => {
          foes(u.id).forEach((f) => { if (!done.has(f.n) && Math.abs(f.x - u.x) < 0.9) { done.add(f.n); hurt(f, u.dmg * 2.1, u.id, { ...tag(u), big: true, push: 1 }) } })
          if (!done.has('t') && Math.abs(towerX(1 - u.id) - u.x) < 1.2) { done.add('t'); hurtTower(1 - u.id, u.dmg * 2.1, { ...tag(u), big: true }) }
        } }
        sim.emit('rush', { id: u.id, x: from, to: end, u: u.n })
      },
      (u) => {
        const x0 = u.x
        for (let k = 0; k < 6; k += 1) {
          const x = x0 + dirOf(u.id) * (0.9 + k * 0.95)
          later(0.1 + k * 0.17, () => sim.emit('meteor', { id: u.id, x, big: k === 5 }))
          later(0.45 + k * 0.17, () => { blast(u.id, x, k === 5 ? 1.9 : 1, u.dmg * (k === 5 ? 1.6 : 0.85), { ...tag(u), big: k === 5, push: 0.3 }); sim.emit('impact', { id: u.id, x, big: k === 5 }) })
        }
      }
    ],
    turtle: [
      (u) => guard(u, u.max * 0.25),
      (u) => { sim.emit('quake', { id: u.id, x: u.x, r: 1.8 }); foes(u.id).filter((f) => Math.abs(f.x - u.x) < 1.8).forEach((f) => { hurt(f, u.dmg * 1.6, u.id, tag(u)); f.stun = Math.max(f.stun, 0.7) }); guard(u, u.max * 0.18) },
      (u) => {
        guard(u, u.max * 0.22)
        const x0 = u.x
        for (let k = 0; k < 5; k += 1) later(k * 0.09, () => { const x = x0 + dirOf(u.id) * (0.8 + k * 0.75); sim.emit('spike', { id: u.id, x, k }); blast(u.id, x, 0.45, u.dmg * 1.9, { ...tag(u), big: true, push: 0.35 }).forEach((f) => { f.stun = Math.max(f.stun, 0.6) }) })
      },
      (u) => {
        const x = u.x + dirOf(u.id) * 2.2
        sim.emit('peak', { id: u.id, x })
        later(0.55, () => {
          sim.emit('peakLand', { id: u.id, x })
          blast(u.id, x, 3.4, u.dmg * 3, { ...tag(u), big: true, push: 0.8 }).forEach((f) => { f.stun = Math.max(f.stun, 1.5) })
          pals(u.id).filter((f) => Math.abs(f.x - u.x) < 6).forEach((f) => guard(f, f.max * 0.3))
        })
      }
    ],
    bird: [
      (u, t) => fire(u, t, 1.9, 'orb'),
      (u, t) => chain(u, t, 3, 1.35),
      (u, t) => {
        const x = aim(u, t)
        sim.emit('cloud', { id: u.id, x })
        for (let k = 0; k < 6; k += 1) later(0.35 + k * 0.22, () => { const q = x + (sim.rnd() - 0.5) * 2.4; blast(u.id, q, 0.8, u.dmg * 0.85, tag(u)); sim.emit('thunder', { id: u.id, x: q, stage: 3 }) })
      },
      (u) => {
        sim.emit('cage', { id: u.id, x: u.x })
        for (let k = 0; k < 3; k += 1) later(0.4 + k * 0.32, () => {
          const list = foes(u.id).sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x)).slice(0, 6)
          list.forEach((f) => { hurt(f, u.dmg * 0.95, u.id, { ...tag(u), big: k === 2 }); sim.emit('thunder', { id: u.id, x: f.x, stage: 4 }) })
          if (Math.abs(towerX(1 - u.id) - u.x) < 7) { hurtTower(1 - u.id, u.dmg * 0.7, tag(u)); sim.emit('thunder', { id: u.id, x: towerX(1 - u.id), stage: 4 }) }
        })
      }
    ],
    deer: [
      (u, t) => fire(u, t, 1.5, 'ice', 2),
      (u) => { sim.emit('frost', { id: u.id, x: u.x, r: 2.4 }); foes(u.id).filter((f) => Math.abs(f.x - u.x) < 2.5).forEach((f) => { hurt(f, u.dmg * 1.4, u.id, tag(u)); chill(f, 1) }) },
      (u) => { sim.emit('ward', { id: u.id, x: u.x }); pals(u.id).filter((f) => Math.abs(f.x - u.x) < 4.5).forEach((f) => guard(f, u.max * 0.28)); foes(u.id).filter((f) => Math.abs(f.x - u.x) < 3).forEach((f) => { hurt(f, u.dmg * 1.4, u.id, tag(u)); f.slow = 3 }) },
      (u) => {
        sim.emit('aurora', { id: u.id, x: u.x })
        later(0.5, () => {
          sim.emit('zero', { id: u.id })
          foes(u.id).forEach((f) => { hurt(f, u.dmg * 2.2, u.id, { ...tag(u), big: true }); chill(f, 2) })
          pals(u.id).forEach((f) => guard(f, u.max * 0.22))
        })
      }
    ],
    dragon: [
      (u, t) => fire(u, t, 1.8, 'fire'),
      (u) => { sim.emit('breath', { id: u.id, x: u.x, len: 3 }); for (let k = 0; k < 4; k += 1) later(0.08 + k * 0.12, () => blast(u.id, u.x + dirOf(u.id) * 1.7, 1.4, u.dmg * 0.55, tag(u))) },
      (u, t) => { const x0 = aim(u, t); for (let k = 0; k < 3; k += 1) later(0.15 + k * 0.24, () => { const x = x0 + dirOf(u.id) * (k - 0.5) * 0.9; sim.emit('gem', { id: u.id, x, k }); blast(u.id, x, 1.25, u.dmg * 1.05, { ...tag(u), big: k === 2, push: 0.25 }) }) },
      (u, t) => {
        const x = clamp(aim(u, t) + dirOf(u.id) * 0.8, -FIELD.tower, FIELD.tower)
        sim.emit('hole', { id: u.id, x })
        sim.holes.push({ id: u.id, x, t: 1.5 })
        for (let k = 0; k < 5; k += 1) later(0.3 + k * 0.24, () => blast(u.id, x, 2.6, u.dmg * 0.32, tag(u)))
        later(1.55, () => { sim.emit('nova', { id: u.id, x }); blast(u.id, x, 3, u.dmg * 2.4, { ...tag(u), big: true, push: 1 }) })
      }
    ]
  }
  sim.holes = []
  const tag = (u) => ({ kind: u.kind, stage: u.stage })
  const aim = (u, t) => (t && t.hp > 0 && t.x !== undefined && !t.board ? t.x : t?.board ? towerX(t.id) : u.x + dirOf(u.id) * Math.min(1.5, u.range))
  const chill = (f, t) => { f.ice = Math.max(f.ice, t); sim.emit('freeze', { x: f.x, u: f.n, t }) }
  function strike(u, t, k) {
    if (t.board) hurtTower(t.id, u.dmg * k, tag(u))
    else hurt(t, u.dmg * k, u.id, tag(u))
  }
  function fire(u, t, k, look, slow = 0) {
    sim.shots.push({ id: u.id, kind: u.kind, stage: u.stage, x: u.x + dirOf(u.id) * 0.3, from: u.x, t, k, look, slow, dmg: u.dmg * k, n: sim.nextId++, siege: u.siege })
    sim.emit('fire', { id: u.id, x: u.x, kind: u.kind, stage: u.stage, look })
  }
  function chain(u, t, n, k) {
    let x = u.x
    const list = [t, ...foes(u.id).filter((f) => f !== t && Math.abs(f.x - aim(u, t)) < 3)].slice(0, n)
    list.forEach((f) => { const to = f.board ? towerX(f.id) : f.x; sim.emit('arc', { id: u.id, x, to, u: f.n }); strike(u, f, k); x = to })
  }

  // ---- 棋盤 ----
  function merge(p, to = -1, quiet = false) {
    const pair = to >= 0 ? same(p.board[p.at], p.board[to]) && to !== p.at && p.board[to].stage < STAGES && { i: to, k: p.at } : nextPair(p)
    if (!pair) { if (!quiet) sim.emit('deny', { id: p.id, i: p.at, why: p.board[p.at]?.stage === STAGES ? 'top' : 'pair' }); return }
    const { i, k } = pair
    p.at = i
    const a = p.board[i]
    p.board[k] = null
    p.board[i] = { kind: a.kind, stage: a.stage + 1, n: sim.nextId++, born: sim.time }
    p.stats.merges += 1
    p.stats.best = Math.max(p.stats.best, a.stage + 1)
    p.chain = p.chainT > 0 ? p.chain + 1 : 1
    p.chainT = 1.6
    sim.emit('merge', { id: p.id, i, from: k, kind: a.kind, stage: a.stage + 1, chain: p.chain })
  }
  function summon(p) {
    settle(p)
    const b = p.board[p.at]
    if (!b) { sim.emit('deny', { id: p.id, i: p.at, why: 'empty' }); return }
    if (p.lock > 0) return
    if (pals(p.id).length >= RULES.cap) { sim.emit('deny', { id: p.id, i: p.at, why: 'crowd' }); return }
    p.board[p.at] = null
    p.lock = RULES.lock
    p.stats.summons += 1
    if (b.stage === STAGES) p.stats.king += 1
    const u = spawn(p.id, b.kind, b.stage)
    sim.emit('summon', { id: p.id, i: p.at, kind: b.kind, stage: b.stage, u: u.n })
    settle(p)
  }
  function spawn(id, kind, stage) {
    const b = BEASTS[kind]
    const s = statOf(kind, stage)
    const u = {
      n: sim.nextId++, id, kind, stage, x: -dirOf(id) * FIELD.gate, hp: s.hp, max: s.hp, dmg: s.dmg, range: b.range + (stage - 1) * 0.18 + (sim.nextId % 3) * 0.1, speed: b.speed, every: b.every, siege: b.siege ?? 1,
      lane: sim.nextId % 3, t: 0.2, cool: b.wait * 0.45, act: 'walk', actT: 0, cast: null, stun: 0, ice: 0, slow: 0, shield: 0, shieldMax: 0, hit: 0, born: 0.45, rush: null
    }
    u.px = u.x
    sim.units.push(u)
    return u
  }
  sim.spawn = spawn

  const REPEAT = [0.2, 0.09]
  function move(p, inp) {
    let dx = (inp.rightPress ? 1 : 0) - (inp.leftPress ? 1 : 0)
    let dy = (inp.downPress ? 1 : 0) - (inp.upPress ? 1 : 0)
    if (dx || dy) p.hold = REPEAT[0]
    else if (inp.left || inp.right || inp.up || inp.down) {
      p.hold -= DT
      if (p.hold > 0) return
      p.hold = REPEAT[1]
      dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
      dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0)
    }
    if (!dx && !dy) return
    const to = toward(p, dx, dy)
    if (to < 0) return
    p.at = to
    sim.emit('move', { id: p.id })
  }

  // ---- 戰場 ----
  function think(u) {
    u.hit = Math.max(0, u.hit - DT)
    u.born = Math.max(0, u.born - DT)
    u.slow = Math.max(0, u.slow - DT)
    if (u.ice > 0) { u.ice -= DT; return }
    if (u.rush) {
      u.rush.t += DT
      const k = Math.min(1, u.rush.t / u.rush.max)
      u.x = u.rush.from + (u.rush.end - u.rush.from) * k
      u.rush.touch()
      if (k >= 1) u.rush = null
      return
    }
    if (u.stun > 0) { u.stun -= DT; u.act = 'hurt'; return }
    if (u.act === 'hurt') u.act = 'walk'
    if (u.born > 0) return
    const pace = u.slow > 0 ? 0.55 : 1
    u.t -= DT * pace
    u.cool -= DT * pace
    if (u.cast) {
      u.cast.t -= DT
      u.actT += DT
      if (!u.cast.done && u.cast.t <= u.cast.hit) { u.cast.done = true; u.cast.go() }
      if (!u.cast || u.cast.t <= 0) { u.cast = null; u.act = 'walk'; u.actT = 0 }
      return
    }
    const d = dirOf(u.id)
    let target = null
    let near = 99
    for (const f of sim.units) {
      if (f.id === u.id || f.hp <= 0) continue
      const gap = Math.abs(f.x - u.x)
      if (gap < near) { near = gap; target = f }
    }
    const wall = Math.abs(towerX(1 - u.id) - u.x) - FIELD.wall
    if (wall < near) { near = wall; target = sim.players[1 - u.id] }
    if (near <= u.range) {
      if (u.cool <= 0) {
        u.cool = BEASTS[u.kind].wait
        const t = 0.45 + u.stage * 0.13
        sim.emit('skill', { id: u.id, x: u.x, kind: u.kind, stage: u.stage, u: u.n })
        u.act = 'cast'
        u.actT = 0
        u.cast = { t, hit: 0.28, len: t, done: false, go: () => SKILL[u.kind][u.stage - 1](u, target) }
      } else if (u.t <= 0) {
        u.t = u.every
        u.act = 'hit'
        u.actT = 0
        u.cast = { t: 0.36, hit: 0.2, len: 0.36, done: false, go: () => basic(u, target) }
      } else if (u.act !== 'idle') { u.act = 'idle'; u.actT = 0 }
      return
    }
    u.act = 'walk'
    u.x = clamp(u.x + d * u.speed * pace * DT, -FIELD.gate, FIELD.gate)
  }
  function basic(u, t) {
    if (!t.board && t.hp <= 0) return
    if (u.kind === 'bird') fire(u, t, 1, 'orb')
    else if (u.kind === 'deer') fire(u, t, 1, 'ice', 1.2)
    else if (u.kind === 'dragon') fire(u, t, 1, 'fire')
    else { strike(u, t, 1); sim.emit('bite', { id: u.id, x: aim(u, t), kind: u.kind, stage: u.stage }) }
  }
  function fly(s) {
    const to = s.t.board ? towerX(s.t.id) + dirOf(s.t.id) * FIELD.wall * 0.6 : s.t.x
    const d = dirOf(s.id)
    s.x += d * 11 * DT
    if ((to - s.x) * d > 0.15) return
    s.dead = true
    if (s.t.board) hurtTower(s.t.id, s.dmg, s)
    else if (s.kind === 'dragon') blast(s.id, to, 1, s.dmg, { kind: s.kind, stage: s.stage })
    else if (s.t.hp > 0) { hurt(s.t, s.dmg, s.id, s); if (s.slow) s.t.slow = Math.max(s.t.slow, s.slow) }
    sim.emit('burst', { id: s.id, x: to, kind: s.kind, stage: s.stage, look: s.look })
  }

  sim.moving = () => [...sim.units, ...sim.shots]
  sim.update = (inputs) => {
    if (!sim.hot && sim.left <= RULES.late) { sim.hot = true; sim.emit('hot') }
    sim.players.forEach((p, id) => {
      const inp = inputs[id]
      p.lock = Math.max(0, p.lock - DT)
      p.chainT = Math.max(0, p.chainT - DT)
      if (inp.aim && p.board[inp.aim.i]) p.at = inp.aim.i
      move(p, inp)
      if (inp.drop && p.board[inp.drop.from]) { p.at = inp.drop.from; if (inp.drop.to >= 0 || twinOf(p, p.at) >= 0) merge(p, inp.drop.to) }
      // 按住合成鍵會一直合下去
      if (inp.attackPress) { merge(p); p.auto = RULES.auto[0] } else if (inp.attack) { p.auto -= DT; if (p.auto <= 0) { p.auto = RULES.auto[1]; merge(p, -1, true) } }
      if (inp.powerPress) summon(p)
      const full = p.board.every(Boolean)
      if (full) p.stats.full += DT
      p.dropT = full ? Math.max(p.dropT, 0.2) : p.dropT - DT
      if (p.dropT <= 0) { p.dropT += sim.hot ? RULES.dropLate : RULES.drop; put(p, kindAt(p.taken++)); settle(p) }
      // 塔自己會打靠近的敵人
      p.shotT -= DT
      if (p.shotT <= 0) {
        const t = foes(id).filter((u) => Math.abs(u.x - towerX(id)) < RULES.towerRange).sort((a, b) => Math.abs(a.x - towerX(id)) - Math.abs(b.x - towerX(id)))[0]
        if (t) { p.shotT = RULES.towerEvery; sim.emit('guard', { id, x: t.x, u: t.n }); hurt(t, RULES.towerDmg, id, { kind: 'tower' }) }
      }
    })
    const due = sim.tasks
    sim.tasks = []
    for (const k of due) { k.t -= DT; if (k.t <= 0) k.fn(); else sim.tasks.push(k) }
    for (const h of sim.holes) {
      h.t -= DT
      foes(h.id).forEach((u) => { const g = h.x - u.x; if (Math.abs(g) < 3.4 && Math.abs(g) > 0.1) u.x += Math.sign(g) * 2.2 * DT })
    }
    sim.holes = sim.holes.filter((h) => h.t > 0)
    // 輪流先動，誰也不佔便宜
    const list = Math.round(sim.time / DT) % 2 ? sim.units : [...sim.units].reverse()
    list.forEach((u) => { if (u.hp > 0) think(u) })
    sim.shots.forEach(fly)
    sim.shots = sim.shots.filter((s) => !s.dead)
    sim.units = sim.units.filter((u) => u.hp > 0)
  }
  sim.timeUp = () => {
    const [a, b] = sim.players.map((p) => Math.ceil((p.hp / RULES.hp) * 100))
    sim.finish(a === b ? -1 : a > b ? 0 : 1)
  }
  return sim
}
