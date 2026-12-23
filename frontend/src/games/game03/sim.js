// 疊樓對戰的規則：純 JavaScript、不碰畫面，每 1/120 秒執行一次。
// 單位為公尺與秒；每位玩家有自己的座標，x = 0 是地基中央，y 向上。
import { clamp, createCore, createRandom, damp, DT, gain } from '../../shared/arcade/core.js'

export const RULES = {
  seconds: 90, rush: 15, sudden: 20,
  H: 1.6, W: 3.2,
  range: 3.4, rope: 3, drop: 3.8, gravity: 32, carry: 0.45,
  perfect: 0.22, great: 0.6,
  ballCost: 40, ballTime: 1.25, ballMin: 0.55, batActive: 0.17, batRest: 0.42,
  dangerTime: 1.5, collapseMax: 4,
  tugTime: 2, tugLead: 1, stealMax: 2,
  bonusEvery: 3
}
const R = RULES

// 樓層種類：w 寬、u 高幾層。steel 鋼骨會把樓拉直，並擋下一次鐵球
export const KINDS = { normal: { w: 3.2, u: 1 }, wide: { w: 4, u: 1 }, tall: { w: 2.8, u: 2 }, steel: { w: 3.2, u: 1 } }

const player = (id) => ({
  id, floors: [], score: 0, gauge: 0, combo: 0,
  // 吊車：tx 台車位置、a 擺角；hang 是吊著的樓層（底部中心）
  tx: 0, tv: 0, a: 0.4, av: 0, hang: { x: 0, y: 0 }, kind: 'normal', art: 0, wait: 0, grow: 1, index: 0,
  // 備用樓層：每一塊只能換一次
  hold: null, swapped: false, next: null,
  fall: null, dropWish: 0,
  sway: 0, sv: 0, danger: 0, ratio: 0, joint: -1,
  bat: 0, batRest: 0, superWish: 0,
  stats: { perfect: 0, best: 0, top: 0, bats: 0, blocks: 0, stolen: 0, lost: 0 }
})

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed, seconds: R.seconds }, {
    players: [player(0), player(1)], ball: null, tug: null, gold: null, goldAt: [68, 44, 20], sudden: false, suddenLeft: 0, wind: 0, rush: false, leader: -1, leadAt: 0
  })
  // 兩人拿到的樓層順序完全相同，才公平
  const order = createRandom(seed + 77)
  const kinds = []
  const kindAt = (i) => {
    while (kinds.length <= i) {
      const r = order()
      kinds.push(kinds.length < 3 ? 'normal' : r < 0.13 ? 'wide' : r < 0.25 ? 'tall' : r < 0.34 ? 'steel' : 'normal')
    }
    return kinds[i]
  }

  const other = (p) => sim.players[1 - p.id]
  sim.moving = () => [...sim.players.flatMap((p) => (p.fall ? [p.hang, p.fall] : [p.hang]))]

  function load(p) {
    const at = (i) => ({ kind: kindAt(i), art: (i + p.id * 3) % 6 })
    Object.assign(p, at(p.index))
    p.index += 1
    p.next = at(p.index)
    p.grow = 0
  }
  // 把手上的樓層收起來，換成先前備用的那塊
  function swap(p) {
    if (p.swapped || p.grow < 0.6) { sim.emit('deny', { id: p.id }); return }
    const mine = { kind: p.kind, art: p.art }
    if (p.hold) { Object.assign(p, p.hold); p.grow = 0 } else load(p)
    p.hold = mine
    p.swapped = true
    sim.emit('hold', { id: p.id, x: p.hang.x, y: p.hang.y })
  }

  // ---- 高樓 ----
  const units = (p) => p.floors.reduce((s, f) => s + f.u, 0)
  sim.topY = (p) => units(p) * R.H
  // 高樓上半部搖得比較大；y 為該層底部高度
  sim.swayAt = (p, y) => {
    const h = sim.topY(p)
    if (!h) return 0
    return p.sway * Math.min(1, h / (8 * R.H)) * Math.min(1, y / h) ** 2
  }
  sim.topX = (p) => {
    const f = p.floors[p.floors.length - 1]
    return f ? f.x + sim.swayAt(p, sim.topY(p)) : 0
  }
  const topW = (p) => p.floors[p.floors.length - 1]?.w ?? 5

  function refresh(p) {
    p.score = units(p)
    p.stats.top = Math.max(p.stats.top, p.score)
  }
  const straighten = (p, k) => {
    // 往最底層的位置拉回來
    const base = p.floors[0]?.x ?? 0
    p.floors.forEach((f) => { f.x = base + (f.x - base) * k })
  }

  // 由上往下找最不穩的接縫：上方重心超出支撐面就會倒
  function balance(p) {
    let m = 0
    let mx = 0
    let worst = 0
    let joint = -1
    const lean = p.sway * Math.min(1, p.score / 8) * 0.45
    for (let i = p.floors.length - 1; i > 0; i -= 1) {
      const f = p.floors[i]
      m += f.w * f.u
      mx += f.x * f.w * f.u
      const below = p.floors[i - 1]
      const half = Math.min(below.w, f.w) / 2
      const r = (mx / m - below.x) / half + lean
      if (Math.abs(r) > Math.abs(worst)) { worst = r; joint = i }
    }
    p.ratio = worst
    p.joint = joint
  }

  function knock(p, n, dir, why) {
    const count = Math.min(n, p.floors.length)
    if (!count) return
    const from = p.floors.length - count
    let y = p.floors.slice(0, from).reduce((s, f) => s + f.u, 0) * R.H
    const pieces = p.floors.splice(from).map((f) => {
      const o = { ...f, y, x: f.x + p.sway * 0.5 }
      y += f.u * R.H
      return o
    })
    p.stats.lost += pieces.reduce((s, f) => s + f.u, 0)
    p.combo = 0
    p.danger = 0
    refresh(p)
    sim.emit('collapse', { id: p.id, pieces, dir, why, n: pieces.reduce((s, f) => s + f.u, 0) })
  }

  function place(p, f) {
    const mark = Math.floor(p.stats.top / 20)
    p.floors.push(f)
    refresh(p)
    if (Math.floor(p.stats.top / 20) > mark) sim.emit('mark', { id: p.id, n: Math.floor(p.stats.top / 20) * 20 })
  }

  // ---- 落地判定 ----
  function land(p) {
    const b = p.fall
    p.fall = null
    p.wait = sim.rush ? 0.2 : 0.38
    const k = KINDS[b.kind]
    const y = sim.topY(p)
    const first = !p.floors.length
    const sway = sim.swayAt(p, y)
    const off = b.x - (first ? 0 : sim.topX(p))
    const abs = Math.abs(off)
    const behind = other(p).score - p.score >= 5 ? 1.4 : 1
    const boost = behind * (sim.rush ? 1.5 : 1)

    if (abs > topW(p) / 2) {
      p.combo = 0
      p.wait = 0.6
      const graze = abs < (topW(p) + k.w) / 2
      if (graze) p.sv += Math.sign(off) * 1.6
      sim.emit('miss', { id: p.id, x: b.x, y, w: k.w, u: k.u, kind: b.kind, art: b.art, dir: Math.sign(off) || 1, graze, vy: b.vy })
      return
    }

    const grade = abs <= R.perfect ? 'perfect' : abs <= R.great ? 'great' : 'ok'
    const gold = !!sim.gold && b.gold === sim.gold
    const f = { x: b.x - sway, w: k.w, u: k.u + (gold ? 1 : 0), kind: b.kind, art: b.art, gold, armor: b.kind === 'steel' }
    if (grade === 'perfect') {
      if (!first) f.x = p.floors[p.floors.length - 1].x
      p.combo += 1
      p.stats.perfect += 1
      p.stats.best = Math.max(p.stats.best, p.combo)
      p.sv *= 0.3
    } else {
      p.combo = 0
      p.sv += off * (grade === 'great' ? 0.7 : 1.3)
    }
    place(p, f)
    if (grade === 'perfect') straighten(p, 0.8)
    sim.emit('land', { id: p.id, x: b.x, y, off, grade, combo: p.combo, w: f.w, u: f.u, score: p.score, gold })
    gain(sim, p, (grade === 'perfect' ? 7 + Math.min(4, p.combo) * 2 : grade === 'great' ? 5 : 3) * boost)
    if (f.armor) {
      straighten(p, 0.4)
      p.sv *= 0.2
      p.sway *= 0.4
      sim.emit('steel', { id: p.id, x: b.x, y })
    }
    if (gold) {
      sim.gold = null
      sim.emit('gold', { id: p.id, x: b.x, y })
      gain(sim, p, 15)
    }
    if (grade === 'perfect') {
      sim.hitstop(0.045)
      if (p.combo % R.bonusEvery === 0) {
        const t = p.floors[p.floors.length - 1]
        place(p, { x: t.x, w: 3.2, u: 1, kind: 'normal', art: (p.art + 2) % 6, bonus: true })
        sim.emit('bonus', { id: p.id, x: b.x, y: sim.topY(p) - R.H, combo: p.combo })
      }
      // 延長賽：先完美的人贏
      if (sim.sudden) sim.finish(p.id)
    }
  }

  // ---- 吊車 ----
  function crane(p, inp) {
    const high = Math.min(1, p.score / 34)
    const w = 2.5 + high * 0.7 + (sim.rush ? 0.25 : 0)
    const want = clamp(inp.x, -1, 1) * 5
    const before = p.tv
    p.tv += clamp(want - p.tv, -34 * DT, 34 * DT)
    p.tx += p.tv * DT
    if (Math.abs(p.tx) > R.range) { p.tx = clamp(p.tx, -R.range, R.range); p.tv = 0 }
    const push = (p.tv - before) / DT / R.rope
    // 擺動能量會慢慢回到目標值，反方向推可以暫時壓低擺幅
    const amp = 0.4 + high * 0.17
    const energy = 0.5 * p.av * p.av + w * w * (1 - Math.cos(p.a))
    const goal = w * w * (1 - Math.cos(amp))
    const kick = Math.abs(p.av) < 0.05 && Math.abs(p.a) < 0.05 ? 0.4 : 0
    p.av += (-w * w * Math.sin(p.a) - push * 0.35 * Math.cos(p.a) + clamp((goal - energy) * 0.55, -1.6, 0.9) * p.av + sim.wind * 0.12 + kick) * DT
    p.a = clamp(p.a + p.av * DT, -1.05, 1.05)
    p.grow = Math.min(1, p.grow + DT / 0.22)
    const rope = R.rope * (0.55 + 0.45 * p.grow)
    // 吊車高度跟著高樓慢慢升降
    const base = sim.topY(p) + R.drop
    p.lift = (p.lift ?? base) + (base - (p.lift ?? base)) * (1 - Math.exp(-9 * DT))
    p.hang.x = p.tx + Math.sin(p.a) * rope
    p.hang.y = p.lift + R.rope - Math.cos(p.a) * rope
    p.beam = p.lift + R.rope + 1.2
  }

  const dropV = (p) => p.av * Math.cos(p.a) * R.rope * R.carry + p.tv * R.carry
  // 現在放手會落在哪裡（畫面的落點影子與電腦玩家共用）
  sim.predict = (p) => {
    const h = Math.max(0, p.hang.y - sim.topY(p))
    const v0 = 2.5
    const t = (-v0 + Math.sqrt(v0 * v0 + 2 * R.gravity * h)) / R.gravity
    return { x: p.hang.x + dropV(p) * t + 0.5 * sim.wind * t * t, t }
  }
  sim.canDrop = (p) => !p.fall && p.wait <= 0 && p.grow >= 0.6

  function control(p, inp) {
    p.wait -= DT
    crane(p, inp)
    if (inp.jumpPress) swap(p)
    if (inp.attackPress || inp.downPress) p.dropWish = 0.16
    p.dropWish -= DT
    if (p.dropWish > 0 && sim.canDrop(p)) {
      p.dropWish = 0
      p.fall = { x: p.hang.x, y: p.hang.y, px: p.hang.x, py: p.hang.y, vx: dropV(p), vy: -2.5, kind: p.kind, art: p.art, gold: sim.gold }
      sim.emit('drop', { id: p.id, x: p.hang.x, y: p.hang.y })
      load(p)
      p.swapped = false
    }
    if (p.fall) {
      const f = p.fall
      f.vy -= R.gravity * DT
      f.vx += sim.wind * DT
      f.x += f.vx * DT
      f.y += f.vy * DT
      if (f.y <= sim.topY(p)) land(p)
    }
  }

  function sway(p) {
    const w = 2.4
    p.sv += (-w * w * p.sway - 2 * 0.13 * w * p.sv + sim.wind * 0.5) * DT
    p.sway = clamp(p.sway + p.sv * DT, -2.4, 2.4)
    balance(p)
    if (Math.abs(p.ratio) > 1) {
      if (p.danger === 0) sim.emit('danger', { id: p.id })
      p.danger += DT
      if (p.danger >= R.dangerTime) {
        const dir = Math.sign(p.ratio)
        knock(p, Math.min(R.collapseMax, p.floors.length - p.joint), dir, 'tilt')
        straighten(p, 0.5)
        p.sv -= dir * 1.2
        p.wait = Math.max(p.wait, 0.5)
        sim.hitstop(0.08)
      }
    } else if (p.danger > 0) {
      const was = p.danger
      p.danger = Math.max(0, p.danger - DT * 1.6)
      if (p.danger === 0 && was > 0) {
        sim.emit('saved', { id: p.id })
        gain(sim, p, 12)
      }
    }
  }

  // ---- 鐵球對打 ----
  function throwBall(p) {
    p.gauge -= R.ballCost
    sim.ball = { from: p.id, to: 1 - p.id, t: 0, time: R.ballTime, power: 1, rally: 0 }
    sim.emit('throw', { id: p.id, time: R.ballTime })
  }
  function swing(p) {
    if (p.batRest > 0) return
    p.bat = R.batActive
    p.batRest = R.batRest
    sim.emit('swing', { id: p.id })
  }
  function flyBall() {
    const b = sim.ball
    b.t += DT
    if (b.t < b.time) return
    const p = sim.players[b.to]
    if (p.bat > 0) {
      const perfect = p.bat > R.batActive - 0.075
      p.bat = 0
      p.batRest = 0
      p.stats.bats += 1
      const rally = b.rally + 1
      sim.ball = { from: p.id, to: 1 - p.id, t: 0, time: Math.max(R.ballMin, b.time * (perfect ? 0.78 : 0.88)), power: Math.min(3, 1 + Math.floor(rally / 2)), rally }
      sim.hitstop(perfect ? 0.1 : 0.06)
      sim.emit('bat', { id: p.id, rally, perfect, power: sim.ball.power, time: sim.ball.time })
      return
    }
    sim.ball = null
    const dir = p.id === 1 ? 1 : -1
    sim.hitstop(0.11)
    // 鋼骨以上的樓層照樣被砸掉，砸到鋼骨就擋下來，鋼骨的護盾用掉一次
    const top = p.floors.length - 1
    let above = 0
    while (above <= top && !p.floors[top - above].armor) above += 1
    const shield = above <= top && above < b.power ? p.floors[top - above] : null
    if (shield) {
      shield.armor = false
      p.stats.blocks += 1
      sim.emit('block', { id: p.id, power: b.power, y: sim.topY(p) - above * R.H })
    } else sim.emit('ballHit', { id: p.id, power: b.power, rally: b.rally })
    p.sv += dir * (2.4 + b.power * 0.8) * (shield ? 0.35 : 1)
    knock(p, Math.min(b.power, above), dir, 'ball')
    gain(sim, p, shield ? 14 : 8)
  }

  // ---- 偷樓拔河 ----
  const canSteal = (p) => other(p).floors.length >= 2
  function startTug(p) {
    p.gauge = 0
    const foe = other(p)
    const n = Math.min(R.stealMax, foe.floors.length - 1)
    sim.tug = { by: p.id, n, left: R.tugTime, hits: [0, 0] }
    sim.emit('tug', { id: p.id, n })
  }
  function pull(inputs) {
    const t = sim.tug
    // 拔河時比賽時間暫停
    if (!sim.sudden) sim.left += DT
    t.left -= DT
    inputs.forEach((inp, i) => {
      if (inp.attackPress || inp.powerPress) {
        t.hits[i] += 1
        sim.emit('pull', { id: i, n: t.hits[i] })
      }
    })
    if (t.left > 0) return
    sim.tug = null
    const p = sim.players[t.by]
    const foe = other(p)
    if (t.hits[foe.id] - t.hits[p.id] >= R.tugLead) {
      foe.sv = 0
      foe.combo = 0
      straighten(foe, 0.5)
      gain(sim, foe, 20)
      sim.emit('tugHold', { id: foe.id })
    } else {
      const from = foe.floors.length - t.n
      const y = foe.floors.slice(0, from).reduce((s, f) => s + f.u, 0) * R.H
      const taken = foe.floors.splice(from)
      const units0 = taken.reduce((s, f) => s + f.u, 0)
      foe.danger = 0
      foe.combo = 0
      foe.stats.lost += units0
      refresh(foe)
      const x = p.floors[p.floors.length - 1]?.x ?? 0
      const at = sim.topY(p)
      taken.forEach((f) => place(p, { ...f, x }))
      p.stats.stolen += units0
      sim.emit('steal', { id: p.id, n: units0, y: at, fromY: y })
    }
    sim.hitstop(0.12)
  }

  function power(p, inp) {
    p.bat = Math.max(0, p.bat - DT)
    p.batRest -= DT
    p.superWish -= DT
    if (inp.powerPress) {
      if (sim.ball?.to === p.id) swing(p)
      else if (p.gauge >= 100 && canSteal(p)) p.superWish = 0.8
      else if (p.gauge >= R.ballCost && !sim.ball) throwBall(p)
      else sim.emit('deny', { id: p.id })
    }
    // 等手上的樓層落定、鐵球分出結果後才發動
    if (p.superWish > 0 && !p.fall && !sim.ball && !sim.tug && p.gauge >= 100 && canSteal(p)) {
      p.superWish = 0
      startTug(p)
    }
  }

  function events() {
    if (sim.goldAt.length && sim.left < sim.goldAt[0]) {
      sim.goldAt.shift()
      sim.gold = { id: sim.nextId++ }
      sim.emit('goldStart')
    }
    if (!sim.rush && sim.left < R.rush) {
      sim.rush = true
      sim.emit('rush')
    }
    const strong = clamp((R.seconds - sim.left - 25) / 50, 0, 1)
    sim.wind = Math.sin(sim.time * 0.55) * 2.4 * strong
  }

  // 領先換人時提醒，太頻繁就不報
  function lead() {
    const [a, b] = sim.players
    if (a.score === b.score) return
    const id = a.score > b.score ? 0 : 1
    if (id === sim.leader) return
    if (sim.leader >= 0 && sim.players[id].score >= 6 && sim.time - sim.leadAt > 4) {
      sim.leadAt = sim.time
      sim.emit('lead', { id })
    }
    sim.leader = id
  }

  sim.idle = () => sim.players.forEach((p) => crane(p, { x: 0 }))
  sim.after = () => sim.players.forEach((p) => { p.sv = damp(p.sv, 2); crane(p, { x: 0 }) })
  const settle = () => {
    const [a, b] = sim.players
    return a.score === b.score ? -1 : a.score > b.score ? 0 : 1
  }
  sim.timeUp = () => {
    const w = settle()
    if (w >= 0) { sim.finish(w); return }
    sim.sudden = true
    sim.suddenLeft = R.sudden
    sim.players.forEach((p) => { p.fall = null; p.wait = 0.8 })
    sim.ball = null
    sim.emit('sudden')
  }
  sim.update = (inputs) => {
    if (sim.tug) { pull(inputs); return }
    if (sim.sudden) {
      sim.suddenLeft -= DT
      if (sim.suddenLeft <= 0) { sim.finish(settle()); return }
    } else events()
    // 每一步輪流先算，誰都不佔便宜
    const list = Math.round(sim.time / DT) % 2 ? [1, 0] : [0, 1]
    for (const i of list) {
      if (sim.phase === 'over') return
      control(sim.players[i], inputs[i])
      if (!sim.tug) power(sim.players[i], inputs[i])
      sway(sim.players[i])
    }
    if (sim.ball && !sim.tug) flyBall()
    lead()
  }

  sim.players.forEach((p) => { p.a = 0.4; load(p); crane(p, { x: 0 }) })
  return sim
}
