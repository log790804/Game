// 投籃對決的規則：兩人各站一邊、各投各的籃框，比誰得分高，還能干擾對手。
// 純 JavaScript，不碰畫面，固定每步 1/120 秒。座標約等於公尺，地面 y = 0。
// 玩家 1 在左邊投左邊的框，玩家 2 在右邊投右邊的框。
import { approach, clamp, createRandom, DT, gain, noInput } from '../../shared/arcade/core.js'

export { DT }

export const RULES = {
  seconds: 60,
  frenzy: 15, // 最後幾秒得分加倍
  overtime: 30, // 黃金進球時間
  fire: 3 // 連進幾球後變成火球，每球多 1 分
}

export const NEAR = 3.7 // 玩家離中線最近與最遠的位置
export const FAR = 8.6
export const THREE = 6.4 // 站在這條線外算三分
export const HOME = 1.9 // 籃框離中線的距離
export const HOOP_Y = 3.3
export const RIM = 0.5
export const BALL_R = 0.25
export const PRANKS = ['wobble', 'small', 'ice']
const LAST = { wobble: 5.5, small: 5.5, ice: 2.2 } // 干擾持續秒數
const PRANK_FLY = 0.5

const G = 18
const VY = 10.5 // 每一球的上拋速度都相同，只有遠近不同，弧線才好預測
const HAND_X = 0.15
const HAND_Y = 2.15
const RUN = 6
const RELOAD = 0.35
const FALL = VY / G + Math.sqrt((2 * (HAND_Y + (VY * VY) / (2 * G) - HOOP_Y)) / G) // 飛到籃框高度的秒數

// 球落到高度 y 需要的秒數
const fallTo = (y) => VY / G + Math.sqrt((2 * (HAND_Y + (VY * VY) / (2 * G) - y)) / G)
// 瞄準線走到籃框的節奏：第 on 秒開始亮綠燈，第 off 秒離開
export const beat = (dist) => { const on = 0.3 + dist * 0.045; return { on, off: on + 0.5 - dist * 0.03 } }
const newStats = () => ({ made: 0, shots: 0, threes: 0, hits: 0, pranks: 0, best: 0 })

export function createSim({ seed = 1, seconds = RULES.seconds } = {}) {
  const rng = createRandom(seed)

  const newPlayer = (id) => {
    const dir = id === 0 ? 1 : -1
    return {
      id, dir, x: -dir * 5.2, y: 0, vx: 0, face: dir, state: 'free', t: 0, // free | charge | stun | ice
      stunFor: 0, immune: 0, reload: 0, shotT: 9, castT: 9, chargeT: 0, dist: 1, reach: 0,
      score: 0, streak: 0, gauge: 0, prank: PRANKS[Math.floor(rng() * 3)], stats: newStats()
    }
  }

  const sim = {
    time: 0, played: 0, left: seconds, phase: 'ready', // ready | play | over
    ready: 3, freeze: 0, frenzy: false, sudden: false, winner: -1, settle: 0,
    players: [newPlayer(0), newPlayer(1)],
    hoops: [0, 1].map((id) => ({ id, x: 0, y: HOOP_Y, r: RIM, wobble: null, small: null })),
    balls: [], nextId: 1, pranks: [], events: [], step
  }
  sim.emit = (type, data) => { sim.events.push({ type, ...data }) }
  const { emit, players, hoops } = sim
  const other = (p) => players[1 - p.id]
  const active = () => sim.phase === 'play' && (sim.left > 0 || sim.sudden)

  // ───── 籃框 ─────

  // 籃框位置只由時間決定，所以軌跡提示能準確預告「放手後會不會進」
  const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1)
  const envelope = (e, t) => (e ? Math.min(ramp(t, e.from, e.from + 0.5), 1 - ramp(t, e.until - 0.5, e.until)) : 0)
  function hoopAt(id, t) {
    const h = hoops[id]
    const side = id === 0 ? -1 : 1
    let out = HOME + Math.sin((t - 14) * 1.25) * 0.75 * ramp(t, 14, 22)
    let y = HOOP_Y - (1 - Math.cos((t - 40) * 1.9)) * 0.16 * ramp(t, 40, 46)
    const w = envelope(h.wobble, t)
    if (w) {
      out += Math.sin((t - h.wobble.from) * 4.3) * 1.05 * w
      y -= (1 - Math.cos((t - h.wobble.from) * 6.1)) * 0.3 * w
    }
    return { x: side * clamp(out, 0.8, 3.2), y, r: RIM - 0.2 * envelope(h.small, t) }
  }
  function moveHoops() {
    for (const h of hoops) Object.assign(h, hoopAt(h.id, sim.played))
  }

  // ───── 投籃 ─────

  // 按得越久投得越遠：先到自己的籃框（在框上會慢下來，看到綠燈再放手也來得及），
  // 再一路伸到對手身上，到底後折返
  const sweep = (p) => {
    // 籃框移動時，瞄準線大致會跟著
    const live = Math.abs(hoopAt(p.id, sim.played + FALL).x - p.x - p.dir * HAND_X)
    const d = p.dist + (live - p.dist) * 0.7
    const b = beat(p.dist)
    const max = Math.abs(p.x) + FAR + 0.3
    const track = [[0, d * 0.35], [b.on, d - 0.45], [b.off, d + 0.45], [b.off + 0.14, d + 1.3], [b.off + 0.7, max]]
    const end = track[4][0]
    const t = p.chargeT % (end * 2)
    const c = t > end ? end * 2 - t : t
    const i = Math.max(1, track.findIndex(([at]) => c <= at))
    const [t0, r0] = track[i - 1]
    const [t1, r1] = track[i]
    return r0 + ((r1 - r0) * (c - t0)) / (t1 - t0)
  }

  // 現在放手會怎樣：good 會進、hit 會砸到對手
  function aim(p) {
    const vx = (p.dir * p.reach) / FALL
    const x0 = p.x + p.dir * HAND_X
    let h = hoopAt(p.id, sim.played + FALL)
    let t = fallTo(h.y)
    h = hoopAt(p.id, sim.played + t)
    t = fallTo(h.y)
    const good = Math.abs(x0 + vx * t - h.x) < h.r * 0.92
    const o = other(p)
    const hit = !good && Math.abs(x0 + vx * fallTo(1.4) - o.x) < 0.62
    return { x: x0, y: HAND_Y, vx, vy: VY, good, hit, t: good ? t : fallTo(hit ? 1.6 : 0.2), hoop: h }
  }

  function shoot(p) {
    const a = aim(p)
    const base = Math.abs(p.x) > THREE ? 3 : 2
    const ball = { id: sim.nextId, by: p.id, x: a.x, y: a.y, px: a.x, py: a.y, vx: a.vx, vy: a.vy, base, sure: a.good, fire: p.streak >= RULES.fire, live: true, rim: false, floor: 0 }
    sim.nextId += 1
    sim.balls.push(ball)
    p.stats.shots += 1
    p.state = 'free'
    p.t = 0
    p.reload = RELOAD
    p.shotT = 0
    emit('shoot', { id: p.id, x: a.x, y: a.y, good: a.good, hit: a.hit, fire: ball.fire })
  }

  function score(h, ball) {
    const p = players[h.id]
    const gift = ball.by !== p.id // 投進對手的框，分數算對手的
    ball.live = false
    ball.sure = false
    ball.vx *= 0.2
    ball.vy = -4
    if (gift) players[ball.by].streak = 0
    else {
      p.streak += 1
      p.stats.made += 1
      p.stats.best = Math.max(p.stats.best, p.streak)
      if (ball.base === 3) p.stats.threes += 1
    }
    const pts = (gift ? 2 : ball.base + (ball.fire ? 1 : 0)) * (sim.frenzy ? 2 : 1)
    p.score += pts
    if (!gift) charge(p, 34)
    emit('score', { id: p.id, by: ball.by, gift, pts, base: ball.base, fire: ball.fire, swish: !ball.rim, x: h.x, y: h.y, streak: p.streak })
    if (!gift && p.streak === RULES.fire) emit('fire', { id: p.id, x: p.x, y: p.y })
    if (sim.sudden) end()
  }

  // 落後較多的人能量累積比較快
  function charge(p, n) {
    gain(sim, p, other(p).score - p.score >= 6 ? n * 1.5 : n)
  }

  // ───── 干擾 ─────

  function usePrank(p) {
    p.gauge = 0
    p.castT = 0
    p.stats.pranks += 1
    sim.pranks.push({ kind: p.prank, from: p.id, t: 0, x: p.x, y: 2.4 })
    emit('prank', { id: p.id, kind: p.prank, x: p.x, y: 2.4 })
    p.prank = PRANKS[(PRANKS.indexOf(p.prank) + 1 + Math.floor(rng() * 2)) % 3]
  }

  function stepPranks() {
    sim.pranks = sim.pranks.filter((k) => {
      k.t += DT
      if (k.t < PRANK_FLY) return true
      const o = players[1 - k.from]
      const h = hoops[o.id]
      if (k.kind === 'ice') {
        o.state = 'ice'
        o.t = 0
        o.stunFor = LAST.ice
        o.vx = 0
      } else h[k.kind] = { from: sim.played, until: sim.played + LAST[k.kind] }
      emit('pranked', { id: o.id, by: k.from, kind: k.kind, x: k.kind === 'ice' ? o.x : h.x, y: k.kind === 'ice' ? 1.1 : h.y })
      return false
    })
    for (const h of hoops) for (const k of ['wobble', 'small']) if (h[k] && sim.played > h[k].until) h[k] = null
  }

  // ───── 角色 ─────

  function stepPlayer(p, input) {
    p.t += DT
    p.shotT += DT
    p.castT += DT
    p.immune = Math.max(0, p.immune - DT)
    if (p.reload > 0 && p.state !== 'ice') {
      p.reload -= DT
      if (p.reload <= 0) emit('refill', { id: p.id, x: p.x })
    }
    if (p.state === 'ice') {
      // 連按可以提早掙脫
      if (input.attackPress || input.powerPress) {
        p.stunFor -= 0.16
        emit('crack', { id: p.id, x: p.x })
      }
      if (p.t < p.stunFor) return
      p.state = 'free'
      emit('thaw', { id: p.id, x: p.x })
    }
    if (p.state === 'stun') {
      p.vx = approach(p.vx, 0, 14 * DT)
      p.x = p.dir * clamp(p.x * p.dir + p.vx * p.dir * DT, -FAR, -NEAR)
      if (p.t >= p.stunFor) p.state = 'free'
      return
    }
    if (input.powerPress && p.gauge >= 100 && active()) usePrank(p)

    if (p.state === 'free' && input.attack && p.reload <= 0 && active()) {
      p.state = 'charge'
      p.t = 0
      p.chargeT = 0
      p.dist = Math.abs(hoops[p.id].x - p.x - p.dir * HAND_X)
      emit('charge', { id: p.id })
    }
    if (p.state === 'charge') {
      p.face = p.dir
      p.chargeT += DT
      p.reach = sweep(p)
      if (!active()) p.state = 'free'
      else if (!input.attack) shoot(p)
    }

    // 瞄準時站定不動，弧線才不會跟著跑
    const move = p.state === 'charge' ? 0 : Math.abs(input.x) > 0.25 ? Math.sign(input.x) : 0
    p.vx = approach(p.vx, move * RUN, 60 * DT)
    p.x = p.dir * clamp(p.x * p.dir + p.vx * p.dir * DT, -FAR, -NEAR)
    if (move) p.face = move
    else if (Math.abs(p.vx) < 0.5) p.face = p.dir
  }

  // ───── 球 ─────

  function bounceOff(b, px, py) {
    const dx = b.x - px
    const dy = b.y - py
    const d = Math.hypot(dx, dy)
    if (d >= BALL_R || d === 0) return
    const nx = dx / d
    const ny = dy / d
    b.x = px + nx * BALL_R
    b.y = py + ny * BALL_R
    const vn = b.vx * nx + b.vy * ny
    if (vn >= 0) return
    b.vx -= 1.45 * vn * nx
    b.vy -= 1.45 * vn * ny
    b.rim = true
    if (vn < -0.8) emit('rim', { id: px > 0 ? 1 : 0, x: px, y: py, v: -vn })
  }

  function stepBall(b) {
    const py = b.y
    b.vy -= G * DT
    b.x += b.vx * DT
    b.y += b.vy * DT
    if (b.floor > 0) b.floor += DT

    if (b.live) {
      const own = hoops[b.by]
      if (b.sure) {
        // 提示綠燈時放手就一定進，中途籃框被干擾也只會微調跟上
        if (b.vy < 0 && b.y > own.y) {
          const t = (b.vy + Math.sqrt(b.vy ** 2 + 2 * G * (b.y - own.y))) / G
          b.vx = approach(b.vx, (own.x - b.x) / Math.max(t, 3 * DT), 40 * DT)
        }
      } else if (b.vy < 0) {
        for (const h of hoops) {
          bounceOff(b, h.x - h.r, h.y)
          bounceOff(b, h.x + h.r, h.y)
        }
      }
      for (const h of hoops) {
        if (b.live && b.vy < 0 && py > h.y && b.y <= h.y && Math.abs(b.x - h.x) < h.r) score(h, b)
      }
      hitPlayer(b)
    }

    if (Math.abs(b.x) > 10) {
      b.x = Math.sign(b.x) * 10
      b.vx *= -0.5
    }
    if (b.y < BALL_R) {
      b.y = BALL_R
      if (b.vy < -1) emit('bounce', { x: b.x, v: -b.vy })
      b.vy = b.vy < -0.9 ? -b.vy * 0.62 : 0
      b.vx *= 0.8
      if (!b.floor) b.floor = DT
      if (b.live) {
        b.live = false
        const p = players[b.by]
        if (!b.hit) {
          if (p.streak >= RULES.fire) emit('douse', { id: p.id, x: p.x, y: p.y })
          p.streak = 0
        }
        emit('miss', { id: b.by, x: b.x, hit: !!b.hit })
      }
    }
  }

  // 投過頭砸到對手：對手會暈一下，手上的動作也被打斷
  function hitPlayer(b) {
    const o = players[1 - b.by]
    if (!b.live || b.hit || Math.abs(b.x - o.x) > 0.6 || b.y > 2.2) return
    b.hit = true
    b.vx *= -0.35
    b.vy = 6
    if (o.immune > 0) return
    if (o.state !== 'ice') {
      o.state = 'stun'
      o.t = 0
      o.stunFor = 1
      o.vx = -o.dir * 4
      o.immune = 2.2
    }
    const p = players[b.by]
    p.stats.hits += 1
    charge(p, 25)
    sim.freeze = 0.05
    emit('hit', { id: o.id, by: b.by, x: o.x, y: 1.8 })
  }

  // 兩人的球在空中相撞會彈開
  function collide() {
    const list = sim.balls.filter((b) => b.live)
    for (const a of list) {
      for (const b of list) {
        if (a.by !== 0 || b.by !== 1) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy)
        if (d >= BALL_R * 2 || d === 0) continue
        const nx = dx / d
        const ny = dy / d
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (v >= 0) continue
        a.vx += v * nx
        a.vy += v * ny
        b.vx -= v * nx
        b.vy -= v * ny
        a.sure = b.sure = false
        emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
      }
    }
  }

  // ───── 流程 ─────

  function end() {
    const [a, b] = players
    sim.phase = 'over'
    sim.winner = a.score === b.score ? -1 : a.score > b.score ? 0 : 1
    emit('over', { winner: sim.winner })
  }

  function stepClock() {
    if (sim.left > 0) {
      sim.left = Math.max(0, sim.left - DT)
      if (!sim.sudden && !sim.frenzy && sim.left <= RULES.frenzy) {
        sim.frenzy = true
        emit('frenzy')
      }
      if (sim.left <= 0) emit('buzzer', { flying: sim.balls.some((b) => b.live) })
      return
    }
    // 時間到時還在空中的球仍然算分
    sim.settle += DT
    if (sim.settle < 1.8 && sim.balls.some((b) => b.live)) return
    if (sim.sudden || players[0].score !== players[1].score) {
      end()
      return
    }
    sim.sudden = true
    sim.frenzy = false
    sim.settle = 0
    sim.left = RULES.overtime
    emit('sudden')
  }

  function step(inputs) {
    for (const o of [...players, ...hoops, ...sim.balls]) {
      o.px = o.x
      o.py = o.y
    }
    sim.time += DT
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready)
      sim.ready -= DT
      const now = Math.ceil(sim.ready)
      if (sim.ready <= 0) {
        sim.phase = 'play'
        emit('go')
      } else if (now < before) emit('count', { n: now })
      // 倒數時就能先走位
      players.forEach((p, i) => stepPlayer(p, { ...noInput(), x: inputs[i].x }))
      return
    }
    if (sim.freeze > 0) {
      sim.freeze -= DT
      return
    }
    if (sim.phase === 'play') {
      sim.played += DT
      moveHoops()
      stepPranks()
      players.forEach((p, i) => stepPlayer(p, inputs[i]))
    }
    for (const b of sim.balls) stepBall(b)
    if (sim.phase === 'play') collide()
    sim.balls = sim.balls.filter((b) => b.floor < 1.1)
    if (sim.phase === 'play') stepClock()
  }

  moveHoops()
  for (const o of [...players, ...hoops]) {
    o.px = o.x
    o.py = o.y
  }
  sim.aim = aim
  return sim
}
