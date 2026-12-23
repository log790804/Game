// 翻牌規則：兩人共用一副牌，配對成功就對對手施法。不碰畫面，可直接用 Node 測試。
import { createCore, DT, gain, BUFFER } from '../../shared/arcade/core.js'
import { KINDS, RUNES, SIZES, pickFaces, shuffle } from './runes.js'

export const RULES = {
  hp: 100, seconds: 100, frenzy: 20, turn: 10, decks: 3,
  cellW: 1.15, cellH: 1.3, // 每格大小（公尺）
  miss: 0.65, steal: 4, chain: 0.2, merge: 0.3, flight: 0.85,
  guard: 0.24, parry: 0.1, guardWait: 0.75, blocked: 0.3,
  bounty: 9, bountyWait: 5, bountyMul: 2, bountyMin: 15, // 懸賞牌：停留秒數、間隔、傷害倍率與下限
  clash: 0.24, clashTie: 2.5, // 法術對撞：飛到中間的秒數、差多少以內算平手
  last: 30, lastGauge: 40, lastPower: 1.25, // 體力剩多少時背水一戰、補多少能量、之後的攻擊倍率
  shift: 7, shiftWarn: 1.4 // 收走半副牌之後，每隔幾秒推動一整排、提前幾秒預告
}
const REPEAT_FIRST = 0.21
const REPEAT = 0.085
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }

export function createSim({ seed = 1, size = '6x4', mode = 'race', mouse = 0 } = {}) {
  const { cols, rows } = SIZES[size] ?? SIZES['6x4']
  const turnBased = mode === 'turn'
  const sim = createCore({ seed, seconds: turnBased ? 0 : RULES.seconds }, {
    mode, size, cols, rows, mouse, cards: [], shots: [], decks: 0, dealing: 0, refill: 0,
    turn: 0, turnLeft: RULES.turn, frenzy: false, sudden: false, demo: false, vsBot: false,
    bounty: null, bountyT: RULES.bountyWait, shift: null, shiftT: RULES.shift
  })
  const halfW = (cols * RULES.cellW) / 2
  const halfH = (rows * RULES.cellH) / 2
  sim.floor = -halfH - 0.55
  sim.cellPos = (c) => ({ x: ((c % cols) - (cols - 1) / 2) * RULES.cellW, y: ((rows - 1) / 2 - Math.floor(c / cols)) * RULES.cellH })
  sim.players = [0, 1].map((id) => ({
    id, x: 0, y: 0, floor: 0, hp: RULES.hp, gauge: 0,
    cur: Math.floor(rows / 2) * cols + (id ? cols - 1 : 0), first: null, lock: 0, freeze: 0, slow: false,
    guard: 0, guardAge: 9, guardWait: 0, ward: false, combo: 0, want: 0, tap: null, tapAge: 9,
    hold: '', holdT: 0, aimT: 0, attackAge: 9, powerAge: 9, rush: 0, rushT: 0, last: false,
    stats: { pairs: 0, steals: 0, misses: 0, parries: 0, supers: 0, dealt: 0, maxCombo: 0, bounties: 0, clashes: 0 }
  }))
  // 直式畫面時兩人改站在牌陣上方。只影響位置，不影響規則
  sim.setLayout = (tall) => {
    if (sim.tall === tall) return
    sim.tall = tall
    for (const p of sim.players) {
      p.x = (p.id ? 1 : -1) * (tall ? Math.max(1.9, halfW - 0.8) : halfW + 2.35)
      p.floor = tall ? halfH + 0.6 : sim.floor
      p.y = p.floor + 1
    }
  }
  sim.setLayout(false)
  const foe = (p) => sim.players[1 - p.id]
  sim.cardAt = (cell) => sim.cards.find((c) => c.cell === cell && !c.gone) ?? null
  sim.isUp = (c) => c.holder >= 0 || c.show > 0
  sim.moving = () => [...sim.shots, ...sim.cards.filter((c) => c.moveT > 0)]
  const same = (a, b) => a !== b && a.rune === b.rune && a.dark === b.dark

  // ---- 發牌：先亮牌讓兩人記，再蓋上 ----
  function deal(show) {
    const faces = pickFaces((cols * rows) / 2, sim.rnd)
    sim.decks += 1
    sim.bounty = sim.shift = null
    sim.bountyT = Math.min(sim.bountyT, RULES.bountyWait)
    sim.shiftT = RULES.shift
    sim.dealing = show + 0.1
    sim.cards = shuffle([...faces, ...faces], sim.rnd).map((f, cell) => {
      const { x, y } = sim.cellPos(cell)
      return { ...f, id: sim.nextId++, cell, x, y, px: x, py: y, holder: -1, show, gone: false, moveT: 0, born: sim.time }
    })
    sim.emit('deal', { n: sim.decks })
  }
  deal(1.9)

  function tickCards() {
    sim.dealing = Math.max(0, sim.dealing - DT)
    for (const c of sim.cards) {
      if (c.show > 0) {
        c.show -= DT
        if (c.show <= 0) { c.show = 0; if (c.holder < 0 && !c.gone) sim.emit('cover', { card: c.id }) }
      }
      if (c.moveT > 0) {
        c.moveT = Math.max(0, c.moveT - DT)
        const k = 1 - c.moveT / 0.55
        const e = k * k * (3 - 2 * k)
        const to = sim.cellPos(c.cell)
        c.x = c.fx + (to.x - c.fx) * e
        c.y = c.fy + (to.y - c.fy) * e + Math.sin(k * Math.PI) * c.arc
        if (!c.moveT) { c.x = c.px = to.x; c.y = c.py = to.y }
      }
    }
  }
  // ---- 懸賞牌：公開指定一種牌，先湊成的人打出加倍的攻擊 ----
  sim.wanted = (c) => !!sim.bounty && c.rune === sim.bounty.rune && c.dark === sim.bounty.dark
  function tickBounty() {
    if (sim.bounty) {
      sim.bounty.t -= DT
      if (sim.bounty.t <= 0) { sim.bounty = null; sim.bountyT = RULES.bountyWait; sim.emit('bountyEnd') }
      return
    }
    sim.bountyT -= DT
    if (sim.bountyT > 0) return
    // 手上正亮著的牌不選，兩人才站在同一條起跑線
    const list = sim.cards.filter((c) => !c.gone && c.holder < 0 && !sim.cards.some((o) => same(o, c) && o.holder >= 0))
    if (!list.length) return
    const { rune, dark } = list[Math.floor(sim.rnd() * list.length)]
    sim.bounty = { rune, dark, t: RULES.bounty }
    sim.emit('bounty', { rune })
  }

  // ---- 推牌：預告後把一整排的牌推一格，最後一張繞回另一頭 ----
  function tickShift() {
    sim.shiftT -= DT
    if (!sim.shift) {
      if (sim.shiftT > 0) return
      const lines = []
      for (let r = 0; r < rows; r += 1) lines.push({ row: true, i: r })
      for (let c = 0; c < cols; c += 1) lines.push({ row: false, i: c })
      const ok = lines.filter((l) => onLine(l).length >= 3)
      sim.shiftT = RULES.shift
      if (!ok.length) return
      sim.shift = { ...ok[Math.floor(sim.rnd() * ok.length)], dir: sim.rnd() < 0.5 ? 1 : -1 }
      sim.shiftT = RULES.shiftWarn
      sim.emit('shiftWarn')
      return
    }
    if (sim.shiftT > 0) return
    const { row, dir } = sim.shift
    const n = row ? cols : rows
    for (const c of onLine(sim.shift)) {
      const at = row ? c.cell % cols : Math.floor(c.cell / cols)
      const to = (at + dir + n) % n
      c.cell += (to - at) * (row ? 1 : cols)
      Object.assign(c, { fx: c.x, fy: c.y, moveT: 0.55, arc: Math.abs(to - at) > 1 ? 0.7 : 0 })
    }
    sim.shift = null
    sim.shiftT = RULES.shift
    sim.emit('shift')
  }
  const onLine = ({ row, i }) => sim.cards.filter((c) => !c.gone && (row ? Math.floor(c.cell / cols) : c.cell % cols) === i)

  sim.idle = () => { tickCards(); sim.players.forEach((p) => { p.lock = 0 }) }

  // ---- 翻牌 ----
  function flip(p, card) {
    const other = foe(p)
    if (card.holder === p.id) return
    if (card.holder === other.id) {
      if (p.first && same(p.first, card)) match(p, p.first, card, true)
      else sim.emit('deny', { id: p.id, x: card.x, y: card.y })
      return
    }
    sim.emit('flip', { id: p.id, card: card.id, x: card.x, y: card.y, second: !!p.first })
    if (p.first && same(p.first, card)) { match(p, p.first, card, false); return }
    // 翻到對手正亮著的那張的另一半：直接搶走
    if (other.first && same(other.first, card)) { match(p, card, other.first, true); return }
    if (!p.first) { p.first = card; card.holder = p.id; return }
    const a = p.first
    p.first = null
    a.holder = card.holder = -1
    a.show = card.show = RULES.miss
    p.lock = RULES.miss
    p.combo = 0
    p.stats.misses += 1
    sim.emit('miss', { id: p.id, a: a.id, b: card.id, x: card.x, y: card.y })
    if (turnBased) sim.switchT = RULES.miss
  }

  function match(p, a, b, steal) {
    const other = foe(p)
    if (other.first === a || other.first === b) { other.first = null; other.combo = 0 }
    if (p.first === a || p.first === b) p.first = null
    for (const c of [a, b]) { c.gone = true; c.holder = -1; c.show = 0 }
    p.combo += 1
    p.lock = 0.1
    p.stats.pairs += 1
    p.stats.maxCombo = Math.max(p.stats.maxCombo, p.combo)
    if (steal) p.stats.steals += 1
    const { kind } = RUNES[a.rune]
    const bounty = sim.wanted(a)
    const x = (a.x + b.x) / 2
    const y = (a.y + b.y) / 2
    sim.emit('match', { id: p.id, a: a.id, b: b.id, x, y, rune: a.rune, kind, combo: p.combo, steal, bounty })
    if (bounty) { sim.bounty = null; sim.bountyT = RULES.bountyWait; p.stats.bounties += 1 }
    gain(sim, p, 8 + p.combo * 2 + (steal ? 5 : 0) + (bounty ? 8 : 0))
    cast(p, kind, x, y, a, steal, bounty)
    sim.turnLeft = RULES.turn
    if (sim.phase === 'fight' && sim.cards.every((c) => c.gone)) sim.refill = 0.9
  }

  function cast(p, kind, x, y, card, steal, bounty) {
    const k = KINDS[kind]
    const power = (1 + Math.min(4, p.combo - 1) * RULES.chain) * (sim.frenzy ? 1.5 : 1) * (p.last ? RULES.lastPower : 1)
    if (kind === 'heal' && !sim.sudden) {
      const was = p.hp
      p.hp = Math.min(RULES.hp, p.hp + k.heal)
      sim.emit('heal', { id: p.id, n: Math.round(p.hp - was) })
    }
    if (kind === 'ward') { p.ward = true; sim.emit('ward', { id: p.id }) }
    const hidden = sim.cards.filter((c) => !c.gone && !sim.isUp(c) && c.moveT <= 0)
    if (kind === 'reveal') {
      const list = shuffle(hidden, sim.rnd).slice(0, 6)
      list.forEach((c) => { c.show = 1.2 })
      sim.emit('reveal', { id: p.id, cards: list.map((c) => c.id) })
    }
    if (kind === 'chaos') {
      const list = shuffle(hidden, sim.rnd).slice(0, 6)
      for (let i = 0; i + 1 < list.length; i += 2) {
        const [a, b] = [list[i], list[i + 1]];
        [a.cell, b.cell] = [b.cell, a.cell]
        for (const c of [a, b]) Object.assign(c, { fx: c.x, fy: c.y, moveT: 0.55, arc: c === a ? 0.45 : -0.45 })
      }
      sim.emit('chaos', { id: p.id, cards: list.map((c) => c.id) })
    }
    let dmg = k.dmg * power + (steal ? RULES.steal : 0)
    if (bounty) dmg = Math.max(RULES.bountyMin, dmg * RULES.bountyMul)
    shoot(p, { x, y, kind, rune: card.rune, big: bounty, dmg, freeze: k.freeze ?? 0, delay: RULES.merge, dur: RULES.flight, back: 0 })
  }

  function shoot(p, o) {
    const t = foe(p)
    sim.shots.push({ ...o, id: sim.nextId++, by: p.id, to: t.id, x0: o.x, y0: o.y, px: o.x, py: o.y, t: -o.delay })
  }
  sim.incoming = (id) => sim.shots.filter((s) => s.to === id && !s.clash).reduce((m, s) => Math.min(m, s.dur - s.t), 9)

  // 兩發方向相反的法術同時在空中：飛到中間對撞，強的那發帶著剩下的威力繼續飛
  function meet(s) {
    const o = sim.shots.find((q) => q.to !== s.to && !q.clash && q.t >= 0 && q.dur - q.t > 0.1)
    if (!o) return
    const mx = (s.x + o.x) / 2
    const my = (s.y + o.y) / 2
    for (const q of [s, o]) Object.assign(q, { clash: q === s ? o : s, x0: q.x, y0: q.y, mx, my, t: 0, dur: RULES.clash })
  }
  function collide(a) {
    const b = a.clash
    sim.shots = sim.shots.filter((s) => s !== a && s !== b)
    const [win, lose] = a.dmg >= b.dmg ? [a, b] : [b, a]
    const left = win.dmg - lose.dmg
    const tie = left <= RULES.clashTie
    sim.players.forEach((p) => { p.stats.clashes += 1; gain(sim, p, 5) })
    sim.hitstop(0.12)
    sim.emit('clash', { x: a.mx, y: a.my, by: tie ? -1 : win.by, kinds: [a.kind, b.kind], k: Math.min(1, (a.dmg + b.dmg) / 40) })
    if (!tie) shoot(sim.players[win.by], { x: a.mx, y: a.my, kind: win.kind, rune: win.rune, big: win.big, dmg: left + 2, freeze: win.freeze, delay: 0.12, dur: 0.6, back: win.back, met: true })
  }

  function hurt(p, dmg, by, extra) {
    const n = Math.min(p.hp, sim.sudden ? p.hp : Math.max(1, Math.round(dmg)))
    p.hp -= n
    sim.players[by].stats.dealt += n
    gain(sim, p, n * 0.45)
    sim.emit('hit', { id: p.id, by, n, k: Math.min(1, dmg / 20), x: p.x, y: p.y, ...extra })
    if (p.hp > 0 && p.hp <= RULES.last && !p.last && !sim.sudden) {
      p.last = true
      sim.emit('last', { id: p.id, x: p.x, y: p.y })
      gain(sim, p, RULES.lastGauge)
    }
    if (p.hp <= 0 && sim.phase === 'fight') {
      sim.emit('ko', { id: p.id, by, x: p.x, y: p.y })
      sim.players.forEach((q) => { q.rush = 0; q.freeze = 0 })
      sim.hitstop(0.22)
      sim.finish(by)
    }
  }

  function land(s) {
    const p = sim.players[s.to]
    if (p.guard > 0) {
      const perfect = p.guardAge < RULES.parry + DT / 2
      p.guard = 0
      p.guardWait = 0
      if (perfect) {
        p.stats.parries += 1
        gain(sim, p, 10)
        sim.hitstop(0.1)
        sim.emit('parry', { id: p.id, x: p.x, y: p.y, n: s.back + 1 })
        shoot(p, { ...s, met: false, x: p.x, y: p.y, dmg: s.dmg * 1.25, delay: 0, dur: Math.max(0.36, 0.6 - s.back * 0.06), back: s.back + 1 })
      } else {
        sim.emit('block', { id: p.id, x: p.x, y: p.y })
        if (!sim.sudden) hurt(p, s.dmg * RULES.blocked, s.by, { kind: s.kind, blocked: true })
      }
      return
    }
    if (p.ward) { p.ward = false; sim.emit('wardHit', { id: p.id, x: p.x, y: p.y }); return }
    if (s.freeze) {
      if (turnBased) p.slow = true
      else p.freeze = s.freeze
      sim.emit('freeze', { id: p.id, x: p.x, y: p.y })
    }
    sim.hitstop(0.04 + Math.min(0.08, s.dmg * 0.0035))
    hurt(p, s.dmg, s.by, { kind: s.kind, rune: s.rune, back: s.back })
  }

  // ---- 必殺技：定住對手並連續轟擊，無法格擋 ----
  function superMove(p) {
    p.gauge = 0
    p.want = 0
    p.rush = 7
    p.rushT = 0.75
    p.stats.supers += 1
    foe(p).freeze = Math.max(foe(p).freeze, 2)
    sim.hitstop(0.45)
    sim.emit('super', { id: p.id, x: p.x, y: p.y })
  }
  function guard(p) {
    if (p.guardWait > 0) return
    p.guard = RULES.guard
    p.guardAge = 0
    p.guardWait = RULES.guardWait
    sim.emit('guard', { id: p.id, x: p.x, y: p.y })
  }

  // ---- 游標：一次一格，跳過已經收走的位置 ----
  function seek(p, [dx, dy]) {
    const cx = p.cur % cols
    const cy = Math.floor(p.cur / cols)
    let best = null
    let cost = 1e9
    for (const c of sim.cards) {
      if (c.gone) continue
      const ox = (c.cell % cols) - cx
      const oy = Math.floor(c.cell / cols) - cy
      const along = ox * dx + oy * dy
      const side = Math.abs(ox * dy) + Math.abs(oy * dx)
      if (along <= 0) continue
      const v = along + side * 2.2
      if (v < cost) { cost = v; best = c.cell }
    }
    if (best !== null) { p.cur = best; sim.emit('move', { id: p.id }) }
  }
  function move(p, inp) {
    for (const k in DIRS) if (inp[`${k}Press`]) { p.hold = k; p.holdT = REPEAT_FIRST; seek(p, DIRS[k]) }
    if (p.hold && inp[p.hold]) {
      p.holdT -= DT
      if (p.holdT <= 0) { p.holdT = REPEAT; seek(p, DIRS[p.hold]) }
    } else p.hold = ''
    // 電腦玩家：用和真人相同的速度一格一格移動
    if (inp.aim != null && inp.aim !== p.cur) {
      p.aimT -= DT
      if (p.aimT <= 0) {
        p.aimT = 0.1
        const dx = Math.sign((inp.aim % cols) - (p.cur % cols))
        const dy = Math.sign(Math.floor(inp.aim / cols) - Math.floor(p.cur / cols))
        p.cur += dx || dy * cols
        sim.emit('move', { id: p.id })
      }
    }
  }

  const mouseOwner = () => (turnBased ? sim.turn : sim.vsBot ? 0 : sim.mouse)
  // 點牌＝翻牌；點自己的角色＝格擋，能量滿且沒有攻擊飛來時＝必殺技
  function pointer(tap) {
    if (tap.hero != null) {
      const p = sim.players[tap.hero]
      if (sim.vsBot ? p.id !== 0 : !turnBased && p.id !== sim.mouse) return
      if (p.gauge >= 100 && sim.incoming(p.id) > 1) superMove(p)
      else guard(p)
      return
    }
    const p = sim.players[mouseOwner()]
    if (sim.vsBot && p.id === 1) return
    p.cur = tap.cell
    if (!tap.hover) { p.tap = tap.cell; p.tapAge = 0 }
  }

  function nextTurn() {
    const p = sim.players[sim.turn]
    if (p.first) { p.first.holder = -1; p.first.show = 0.4; p.first = null }
    p.combo = 0
    sim.turn = 1 - sim.turn
    const q = sim.players[sim.turn]
    q.tap = null
    q.want = 0
    sim.turnLeft = q.slow ? RULES.turn / 2 : RULES.turn
    q.slow = false
    sim.emit('turn', { id: sim.turn })
  }

  sim.timeUp = () => {
    const [a, b] = sim.players
    if (a.hp !== b.hp) { sim.finish(a.hp > b.hp ? 0 : 1); return }
    if (turnBased) { sim.finish(-1); return }
    sim.sudden = true
    a.hp = b.hp = 1
    sim.emit('sudden')
  }

  sim.update = (inputs) => {
    tickCards()
    if (!turnBased && !sim.frenzy && sim.left <= RULES.frenzy) { sim.frenzy = true; sim.emit('frenzy') }
    if (sim.refill > 0) {
      sim.refill -= DT
      if (sim.refill <= 0) {
        if (turnBased && sim.decks >= RULES.decks) { sim.timeUp(); return }
        deal(1.5)
      }
    }
    if (sim.dealing <= 0 && sim.refill <= 0) {
      tickBounty()
      if (!turnBased && (sim.decks > 1 || sim.cards.filter((c) => c.gone).length * 2 >= sim.cards.length)) tickShift()
    }
    // 同一瞬間搶同一張時，先後順序隨機，不偏袒任何一方
    const order = sim.rnd() < 0.5 ? [0, 1] : [1, 0]
    for (const i of order) {
      const p = sim.players[i]
      const inp = inputs[i]
      p.lock = Math.max(0, p.lock - DT)
      p.guard = Math.max(0, p.guard - DT)
      p.guardWait = Math.max(0, p.guardWait - DT)
      p.guardAge += DT
      p.tapAge += DT
      p.attackAge = inp.attackPress ? 0 : p.attackAge + DT
      p.powerAge = inp.powerPress ? 0 : p.powerAge + DT
      if (p.freeze > 0) {
        p.freeze -= DT
        // 狂按可以提早掙脫
        if (inp.attackPress && p.rush === 0 && foe(p).rush === 0) { p.freeze -= 0.14; sim.emit('struggle', { id: i, x: p.x, y: p.y }) }
        if (p.freeze <= 0) { p.freeze = 0; sim.emit('thaw', { id: i, x: p.x, y: p.y }) }
      } else move(p, inp)
      if (p.gauge >= 100 && p.attackAge < 0.12 && p.powerAge < 0.12) { superMove(p); return }
      if (inp.powerPress) guard(p)

      if (inp.attackPress) p.want = BUFFER + 0.1
      p.want = Math.max(0, p.want - DT)
      const mine = !turnBased || (sim.turn === i && !(sim.switchT > 0))
      const free = mine && p.lock <= 0 && p.freeze <= 0 && sim.dealing <= 0
      // 能量滿時稍等一下，確認不是要同時按出必殺技
      const wait = p.gauge >= 100 && p.attackAge < 0.07
      let cell = null
      if (p.tap !== null && p.tapAge < 0.25) cell = p.tap
      else if (p.want > 0 && !wait) cell = p.cur
      if (free && cell !== null) {
        p.tap = null
        p.want = 0
        const card = sim.cardAt(cell)
        if (card && card.moveT <= 0) flip(p, card)
        if (sim.phase !== 'fight') return
      }
      if (p.rush > 0) {
        p.rushT -= DT
        if (p.rushT <= 0) {
          p.rush -= 1
          p.rushT = 0.11
          const last = p.rush === 0
          sim.emit('rush', { id: i, n: 7 - p.rush, last })
          sim.hitstop(last ? 0.12 : 0.03)
          hurt(foe(p), last ? 6 : 2, i, { rush: true, last })
          if (sim.phase !== 'fight') return
        }
      }
    }
    for (const s of [...sim.shots]) {
      if (!sim.shots.includes(s)) continue
      const to = sim.players[s.to]
      const waiting = s.t < 0
      s.t += DT
      if (s.t < 0) continue
      if (waiting && !s.met) meet(s)
      if (s.clash) {
        const k = Math.min(1, s.t / s.dur)
        s.x = s.x0 + (s.mx - s.x0) * k * k
        s.y = s.y0 + (s.my - s.y0) * k * k
        if (k >= 1) collide(s)
        continue
      }
      const k = Math.min(1, s.t / s.dur)
      const e = s.back ? k : k * k * (1.6 - 0.6 * k)
      s.x = s.x0 + (to.x - s.x0) * e
      s.y = s.y0 + (to.y - s.y0) * e + Math.sin(e * Math.PI) * (s.back ? 0.8 : 1.1)
      if (k >= 1) {
        sim.shots.splice(sim.shots.indexOf(s), 1)
        land(s)
        if (sim.phase !== 'fight') return
      }
    }
    if (turnBased) {
      if (sim.switchT > 0) {
        sim.switchT -= DT
        if (sim.switchT <= 0) nextTurn()
      } else if (sim.dealing <= 0 && sim.refill <= 0) {
        sim.turnLeft -= DT
        if (sim.turnLeft <= 0) { sim.emit('late', { id: sim.turn }); nextTurn() }
      }
    }
  }

  // 滑鼠事件在頓幀中也要收下，所以包在核心外面
  const step = sim.step
  sim.step = (inputs) => {
    sim.vsBot = !!inputs[1].bot && !inputs[0].bot
    sim.demo = !!inputs[1].bot && !!inputs[0].bot
    if (sim.phase !== 'over') for (const t of inputs[0].taps ?? []) if (!sim.demo && (sim.phase === 'fight' || t.hover)) pointer(t)
    step(inputs)
  }
  return sim
}
