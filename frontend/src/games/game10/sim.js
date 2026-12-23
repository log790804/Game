// 俄羅斯方塊對戰規則：純 JavaScript，不碰畫面。每 1/120 秒走一步。
import { createCore, clamp, DT } from '../../shared/arcade/core.js'

export const COLS = 10
export const ROWS = 24 // 上方 4 列看不到，給方塊出生與被頂高時緩衝
export const HIDDEN = 4
export const RULES = {
  wins: 2, seconds: 100, frenzy: 40, tide: 5, rest: 2.6,
  das: 0.15, arr: 0.032, soft: 0.03, lock: 0.5, resets: 15,
  warn: 1.5, maxRise: 8, next: 5, flight: 1.4, dropGuard: 0.12,
  questFirst: 12, questGap: 14, questTime: 18, questSend: 3, questGauge: 25
}
// 爭奪任務：兩人同時搶，先完成的人送出垃圾行並補充能量
export const QUESTS = {
  lines: { goal: 4, text: '先消 4 行' },
  combo: { goal: 3, text: '先 3 連消' },
  multi: { goal: 1, text: '一次消 2 行' }
}
export const SKILLS = {
  quake: { name: '地裂', time: 0 },
  fog: { name: '濃霧', time: 6 },
  mirror: { name: '顛倒', time: 5 },
  heavy: { name: '重壓', time: 5 },
  junk: { name: '掉包', time: 0 }
}

const BASE = {
  I: ['....', '####', '....', '....'], O: ['##', '##'], T: ['.#.', '###', '...'],
  S: ['.##', '##.', '...'], Z: ['##.', '.##', '...'], J: ['#..', '###', '...'], L: ['..#', '###', '...']
}
export const TYPES = Object.keys(BASE)
// SHAPES[種類][方向] = [[x, y] × 4]
export const SHAPES = Object.fromEntries(TYPES.map((t) => {
  let m = BASE[t].map((r) => [...r].map((c) => c === '#'))
  return [t, [0, 1, 2, 3].map(() => {
    const cells = m.flatMap((r, y) => r.flatMap((on, x) => (on ? [[x, y]] : [])))
    m = m.map((r, y) => r.map((_, x) => m[m.length - 1 - x][y]))
    return cells
  })]
}))
// 標準踢牆表（y 向上為正），索引為 起始方向 → 順時針；逆時針取反向
const KICKS = [[[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]]
const KICKS_I = [[[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]]
function kicks(type, from, dir) {
  if (type === 'O') return [[0, 0]]
  const table = type === 'I' ? KICKS_I : KICKS
  return dir > 0 ? table[from] : table[(from + 3) % 4].map(([x, y]) => [-x, -y])
}

const emptyRow = () => Array(COLS).fill(null)
export function fits(board, type, rot, x, y) {
  return SHAPES[type][rot].every(([cx, cy]) => {
    const px = x + cx
    const py = y + cy
    return px >= 0 && px < COLS && py < ROWS && (py < 0 || !board[py][px])
  })
}
export function landing(s) {
  let y = s.piece.y
  while (fits(s.board, s.piece.type, s.piece.rot, s.piece.x, y + 1)) y += 1
  return y
}
// 堆疊高度（格）
export function heightOf(s) {
  const top = s.board.findIndex((r) => r.some(Boolean))
  return top < 0 ? 0 : ROWS - top
}
export const pendingOf = (s) => s.incoming.reduce((n, g) => n + g.n, 0)
export const gravityAt = (elapsed) => Math.max(0.05, 0.75 * 0.82 ** Math.floor(elapsed / 15))

const COMBO = [0, 0, 1, 1, 2, 2, 3, 3, 4]
export function attackOf({ rows, spin, combo, b2b, perfect, frenzy }) {
  let n = spin ? [0, 2, 4, 6][rows] : [0, 0, 1, 2, 4][rows]
  if (b2b) n += 1
  n += COMBO[Math.min(combo, COMBO.length - 1)]
  if (perfect) n += 6
  if (frenzy) n += 1
  return n
}

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed, seconds: RULES.seconds }, { round: 1, rest: 0, elapsed: 0, tideT: 0, shots: [], frenzy: false, tide: false, quest: null, questIn: 0 })
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(sim.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    return a
  }
  // 兩人拿到的方塊與絕招順序完全相同，勝負只看操作
  let stream = []
  const deck = []
  const pieceAt = (i) => { while (stream.length <= i) stream.push(...shuffle([...TYPES])); return stream[i] }
  const skillAt = (i) => { while (deck.length <= i) deck.push(...shuffle(Object.keys(SKILLS))); return deck[i] }

  sim.sides = [0, 1].map((id) => ({
    id, wins: 0, gauge: 0, skillIndex: 0, skill: skillAt(0),
    stats: { lines: 0, sent: 0, combo: 0, big: 0, counters: 0, skills: 0, quests: 0 }
  }))

  function resetSide(s) {
    Object.assign(s, {
      board: Array.from({ length: ROWS }, emptyRow), queue: [], drawn: 0, hold: null, held: false, piece: null,
      fallT: 0, lockT: 0, resets: 0, low: 0, spun: false, dir: 0, das: 0, clearT: 0, clearRows: [], buffer: {},
      incoming: [], hole: -1, combo: 0, b2b: false, sinceLock: 9, danger: false, dead: false, fog: 0, mirror: 0, heavy: 0
    })
    refill(s)
    spawn(s)
  }
  function refill(s) {
    while (s.queue.length < RULES.next + 1) { s.queue.push(pieceAt(s.drawn)); s.drawn += 1 }
  }
  function startRound() {
    stream = []
    Object.assign(sim, { left: RULES.seconds, elapsed: 0, tideT: 0, shots: [], frenzy: false, tide: false, rest: 0, quest: null, questIn: RULES.questFirst })
    sim.sides.forEach(resetSide)
  }

  function spawn(s, type) {
    const t = type ?? s.queue.shift()
    refill(s)
    let rot = 0
    const x = t === 'O' ? 4 : 3
    const y = HIDDEN - 2
    // 消行期間先按的旋轉，出生時直接生效
    if (s.buffer.turn && fits(s.board, t, (4 + s.buffer.turn) % 4, x, y)) rot = (4 + s.buffer.turn) % 4
    s.buffer.turn = 0
    Object.assign(s, { fallT: 0, lockT: 0, resets: 0, low: y, spun: false })
    s.piece = { type: t, rot, x, y }
    if (!fits(s.board, t, rot, x, y)) { s.dead = true; return }
    if (s.buffer.hold) { s.buffer.hold = false; swapHold(s) }
    const n = s.buffer.move ?? 0
    s.buffer.move = 0
    for (let i = 0; i < Math.abs(n) && s.piece; i += 1) shift(s, Math.sign(n))
  }

  function swapHold(s) {
    if (s.held || !s.piece) return
    const old = s.hold
    s.hold = s.piece.type
    spawn(s, old ?? undefined)
    s.held = true
    sim.emit('hold', { id: s.id })
  }

  // 著地後移動或旋轉會重新計時，但最多 15 次，避免無限拖延
  function touched(s) {
    if (s.lockT > 0 && s.resets < RULES.resets) { s.lockT = 0; s.resets += 1 }
  }
  function shift(s, dx) {
    const p = s.piece
    if (!fits(s.board, p.type, p.rot, p.x + dx, p.y)) return false
    p.x += dx
    s.spun = false
    touched(s)
    sim.emit('move', { id: s.id, dx })
    return true
  }
  function turn(s, dir) {
    const p = s.piece
    const rot = (p.rot + dir + 4) % 4
    for (const [kx, ky] of kicks(p.type, p.rot, dir)) {
      if (!fits(s.board, p.type, rot, p.x + kx, p.y - ky)) continue
      Object.assign(p, { rot, x: p.x + kx, y: p.y - ky })
      s.spun = true
      touched(s)
      sim.emit('turn', { id: s.id, dir, spin: isSpin(s) })
      return
    }
    sim.emit('stuck', { id: s.id })
  }
  // T 旋轉：最後一步是旋轉，而且中心四個斜角至少三個被佔住
  function isSpin(s) {
    const p = s.piece
    if (p?.type !== 'T' || !s.spun) return false
    return [[0, 0], [2, 0], [0, 2], [2, 2]].filter(([cx, cy]) => {
      const x = p.x + cx
      const y = p.y + cy
      return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && s.board[y][x])
    }).length >= 3
  }

  function lock(s, dropped = 0) {
    const p = s.piece
    const spin = isSpin(s)
    const cells = SHAPES[p.type][p.rot].map(([cx, cy]) => [p.x + cx, p.y + cy])
    cells.forEach(([x, y]) => { if (y >= 0) s.board[y][x] = p.type })
    sim.emit('lock', { id: s.id, cells, piece: p.type, dropped })
    s.piece = null
    s.held = false
    s.sinceLock = 0
    const rows = s.board.flatMap((r, y) => (r.every(Boolean) ? [y] : []))
    if (rows.length) return clear(s, rows, spin, cells)
    s.combo = 0
    if (sim.quest?.kind === 'combo') sim.quest.got[s.id] = 0
    if (cells.every(([, y]) => y < HIDDEN)) { s.dead = true; return undefined }
    if (spin) sim.emit('spin', { id: s.id, cells })
    rise(s)
    if (!s.dead) spawn(s)
    return undefined
  }

  function clear(s, rows, spin, cells) {
    const big = rows.length === 4 || spin
    s.combo += 1
    const b2b = big && s.b2b
    s.b2b = big
    const perfect = s.board.every((r, y) => rows.includes(y) || r.every((c) => !c))
    const n = attackOf({ rows: rows.length, spin, combo: s.combo, b2b, perfect, frenzy: sim.frenzy })
    s.clearRows = rows
    s.clearT = big ? 0.32 : 0.2
    s.stats.lines += rows.length
    s.stats.combo = Math.max(s.stats.combo, s.combo)
    if (big) s.stats.big += 1
    sim.emit('clear', { id: s.id, rows, spin, big, b2b, perfect, combo: s.combo, n, cells })
    // 挖掉垃圾行多給能量，被壓制的一方更有機會翻盤
    const dug = rows.filter((y) => s.board[y].includes('G')).length
    charge(s, [0, 12, 20, 28, 40][rows.length] + (spin ? 15 : 0) + Math.min(12, s.combo * 3) + dug * 5)
    if (sim.quest) {
      const q = sim.quest
      q.got[s.id] = q.kind === 'lines' ? q.got[s.id] + rows.length : q.kind === 'combo' ? s.combo : Number(rows.length > 1)
    }
    // 消行會把飛過來的絕招打回去；每來回一次就要多消一行
    const shot = sim.shots.find((o) => o.to === s.id)
    if (shot && rows.length < shot.need) {
      shot.need -= rows.length
      sim.emit('chip', { id: s.id, need: shot.need })
    } else if (shot) {
      shot.hops += 1
      shot.need = Math.min(4, shot.hops + 1)
      Object.assign(shot, { from: s.id, to: 1 - s.id })
      shot.t = shot.dur = Math.max(1, RULES.flight - shot.hops * 0.08)
      sim.emit('bounce', { id: s.id, skill: shot.skill, hops: shot.hops })
    }
    // 消一行雖然不送垃圾，也能擋掉一行
    attack(s, n, n ? 0 : 1)
  }

  function attack(s, n, guard = 0) {
    const before = pendingOf(s)
    let left = n + guard
    while (left > 0 && s.incoming.length) {
      const g = s.incoming[0]
      const cut = Math.min(g.n, left)
      g.n -= cut
      left -= cut
      if (!g.n) s.incoming.shift()
    }
    const blocked = n + guard - left
    if (blocked) sim.emit('cancel', { id: s.id, n: blocked })
    left = Math.min(left, n)
    if (!left) return
    // 全部擋掉還有剩：反擊加成
    const counter = before > 0
    if (counter) { left += 1; s.stats.counters += 1 }
    s.stats.sent += left
    const foe = sim.sides[1 - s.id]
    if (foe.hole < 0 || sim.rnd() < 0.7) foe.hole = Math.floor(sim.rnd() * COLS)
    foe.incoming.push({ n: left, t: RULES.warn, hole: foe.hole })
    sim.emit('send', { id: s.id, n: left, counter })
  }

  // 已到期的垃圾行在沒有消行的落子後頂上來
  function rise(s) {
    let room = RULES.maxRise
    let total = 0
    while (room > 0 && s.incoming.length && s.incoming[0].t <= 0) {
      const g = s.incoming[0]
      const n = Math.min(room, g.n)
      for (let i = 0; i < n; i += 1) {
        if (s.board.shift().some(Boolean)) s.dead = true
        const row = Array(COLS).fill('G')
        row[g.hole] = null
        s.board.push(row)
      }
      g.n -= n
      room -= n
      total += n
      if (!g.n) s.incoming.shift()
    }
    if (total) { charge(s, total * 4); sim.emit('rise', { id: s.id, n: total }) }
  }

  function removeRows(s, rows) {
    s.board = s.board.filter((_, y) => !rows.includes(y))
    while (s.board.length < ROWS) s.board.unshift(emptyRow())
    sim.emit('collapse', { id: s.id, rows })
  }

  function charge(s, n) {
    if (s.gauge >= 100) return
    s.gauge = Math.min(100, s.gauge + n * (s.danger ? 1.5 : 1))
    if (s.gauge >= 100) sim.emit('gaugeFull', { id: s.id, skill: s.skill })
  }

  function useSkill(s) {
    if (s.gauge < 100) { sim.emit('noSkill', { id: s.id }); return }
    const { skill } = s
    s.gauge = 0
    s.skillIndex += 1
    s.skill = skillAt(s.skillIndex)
    s.stats.skills += 1
    const shot = sim.shots.findIndex((o) => o.to === s.id)
    if (shot >= 0) {
      sim.shots.splice(shot, 1)
      sim.emit('clash', { id: s.id })
      return
    }
    sim.emit('skill', { id: s.id, skill })
    if (skill === 'quake') {
      const rows = s.board.flatMap((r, y) => (r.some(Boolean) ? [y] : [])).slice(-4)
      sim.emit('quake', { id: s.id, rows })
      removeRows(s, rows)
    } else sim.shots.push({ skill, from: s.id, to: 1 - s.id, t: RULES.flight, dur: RULES.flight, hops: 0, need: 1 })
  }
  function skillHit(shot) {
    const s = sim.sides[shot.to]
    if (shot.skill === 'junk') for (let i = 0; i < 4; i += 1) s.queue[i] = i % 2 ? 'Z' : 'S'
    else s[shot.skill] = SKILLS[shot.skill].time
    sim.emit('skillHit', { id: s.id, skill: shot.skill })
  }

  function control(s, raw) {
    // 顛倒：左右互換
    const inp = s.mirror > 0 ? { ...raw, left: raw.right, right: raw.left, leftPress: raw.rightPress, rightPress: raw.leftPress } : raw
    // 後按的方向優先；放開後回到仍按著的方向
    let tapped = 0
    if (inp.leftPress) tapped = -1
    if (inp.rightPress) tapped = tapped && !inp.right ? -1 : 1
    if (tapped) { s.dir = tapped; s.das = 0 }
    const held = { '-1': inp.left, 1: inp.right }
    if (!held[s.dir]) { s.dir = inp.left ? -1 : inp.right ? 1 : 0; if (!tapped) s.das = 0 }
    if (s.dir && !tapped) s.das += DT

    if (inp.skillPress) s.buffer.skill = true
    if (s.clearT > 0) {
      if (inp.cwPress) s.buffer.turn = 1
      if (inp.ccwPress) s.buffer.turn = -1
      if (inp.holdPress) s.buffer.hold = true
      if (tapped) s.buffer.move = clamp((s.buffer.move ?? 0) + tapped, -5, 5)
      s.clearT -= DT
      if (s.clearT > 0) return
      removeRows(s, s.clearRows)
      s.clearRows = []
      spawn(s)
      if (s.dead) return
    }
    if (s.buffer.skill) { s.buffer.skill = false; useSkill(s) }
    if (inp.holdPress) { swapHold(s); if (s.dead) return }
    if (inp.cwPress) turn(s, 1)
    if (inp.ccwPress) turn(s, -1)
    if (tapped) shift(s, tapped)
    while (s.dir && s.das >= RULES.das) { s.das -= RULES.arr; if (!shift(s, s.dir)) { s.das = RULES.das; break } }

    // 方塊剛自己落定時誤按的瞬降不算，免得把下一塊也丟下去
    if (inp.dropPress && s.sinceLock > RULES.dropGuard) {
      const y = landing(s)
      const dropped = y - s.piece.y
      if (dropped) s.spun = false
      s.piece.y = y
      sim.emit('drop', { id: s.id, dist: dropped })
      lock(s, dropped)
      s.sinceLock = 9
      return
    }

    const slow = s.heavy > 0 ? 0.03 : gravityAt(sim.elapsed)
    const step = inp.down ? Math.min(RULES.soft, slow) : slow
    s.fallT += DT
    const p = s.piece
    while (s.fallT >= step - 1e-9) {
      if (!fits(s.board, p.type, p.rot, p.x, p.y + 1)) { s.fallT = 0; break }
      s.fallT -= step
      p.y += 1
      s.spun = false
      if (p.y > s.low) { s.low = p.y; s.lockT = 0; s.resets = 0 }
      if (inp.down) sim.emit('soft', { id: s.id })
      if (!fits(s.board, p.type, p.rot, p.x, p.y + 1)) sim.emit('land', { id: s.id })
    }
    if (!fits(s.board, p.type, p.rot, p.x, p.y + 1)) {
      s.lockT += DT
      if (s.lockT >= RULES.lock) lock(s)
    }
  }

  function updateQuest() {
    const q = sim.quest
    if (!q) {
      sim.questIn -= DT
      if (sim.questIn > 0 || sim.tide) return
      const kinds = Object.keys(QUESTS).filter((k) => k !== sim.lastQuest)
      const kind = kinds[Math.floor(sim.rnd() * kinds.length)]
      sim.lastQuest = kind
      sim.quest = { kind, ...QUESTS[kind], t: RULES.questTime, got: [0, 0] }
      if (kind === 'combo') sim.sides.forEach((s) => { sim.quest.got[s.id] = Math.min(s.combo, 1) })
      sim.emit('quest', { kind, text: QUESTS[kind].text })
      return
    }
    q.t -= DT
    const winners = sim.sides.filter((s) => q.got[s.id] >= q.goal)
    if (!winners.length && q.t > 0) return
    sim.quest = null
    sim.questIn = RULES.questGap
    if (!winners.length) sim.emit('questEnd')
    for (const s of winners) {
      s.stats.quests += 1
      sim.emit('questWin', { id: s.id })
      charge(s, RULES.questGauge)
      attack(s, RULES.questSend)
    }
  }

  function endRound() {
    const dead = sim.sides.filter((s) => s.dead)
    if (!dead.length) return
    const draw = dead.length === 2
    const w = draw ? -1 : 1 - dead[0].id
    if (!draw) sim.sides[w].wins += 1
    const last = !draw && sim.sides[w].wins >= RULES.wins
    dead.forEach((s) => sim.emit('ko', { id: s.id, last, draw }))
    // 輸的一方帶著能量進下一局，保留翻盤機會
    if (!last) dead.forEach((s) => { s.gauge = Math.min(100, s.gauge + 40) })
    sim.shots = []
    sim.quest = null
    if (last) sim.finish(w)
    else { sim.rest = RULES.rest; if (!draw) sim.round += 1 }
  }

  sim.update = (inputs) => {
    if (sim.rest > 0) {
      sim.rest -= DT
      if (sim.rest > 0) return
      startRound()
      sim.emit('round', { round: sim.round })
      return
    }
    sim.elapsed += DT
    if (!sim.frenzy && sim.left <= RULES.frenzy) { sim.frenzy = true; sim.emit('frenzy') }
    if (sim.left <= 0) {
      if (!sim.tide) { sim.tide = true; sim.emit('tide') }
      sim.tideT -= DT
      if (sim.tideT <= 0) {
        sim.tideT = RULES.tide
        const hole = Math.floor(sim.rnd() * COLS)
        sim.sides.forEach((s) => s.incoming.push({ n: 1, t: 0, hole }))
      }
    }
    for (const s of sim.sides) {
      s.sinceLock += DT
      for (const k of ['fog', 'mirror', 'heavy']) s[k] = Math.max(0, s[k] - DT)
      s.incoming.forEach((g) => { g.t -= DT })
    }
    // 兩人各自走完再判定，先後順序不影響結果
    sim.sides.forEach((s, i) => { if (!s.dead) control(s, inputs[i]) })
    updateQuest()
    for (const o of [...sim.shots]) {
      o.t -= DT
      if (o.t <= 0) { sim.shots.splice(sim.shots.indexOf(o), 1); skillHit(o) }
    }
    for (const s of sim.sides) {
      const danger = heightOf(s) >= 15
      if (danger !== s.danger) { s.danger = danger; sim.emit('danger', { id: s.id, on: danger }) }
    }
    endRound()
  }

  startRound()
  return sim
}

// 0~1：離堆爆還有多近
export const dangerOf = (s) => clamp((heightOf(s) - 8) / 11, 0, 1)
