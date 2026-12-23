// 投籃對決的規則：一座球場、一顆球、一對一。純 JavaScript，不碰畫面，固定每步 1/120 秒。
// 座標單位約等於公尺，x 向右、y 向上，地面 y = 0。玩家 1 攻右邊籃框，玩家 2 攻左邊籃框。
import { approach, BUFFER, clamp, createRandom, DT, gain, noInput } from '../../shared/arcade/core.js'

export { DT }

export const RULES = {
  seconds: 90,
  frenzy: 20, // 最後幾秒得分加倍
  overtime: 30, // 黃金進球時間
  shotClock: 12
}

export const COURT = 8.5 // 半場寬
export const HOOP_X = 7.1
export const HOOP_Y = 3.5
export const RIM = 0.5 // 籃框半寬
export const BALL_R = 0.25
export const BOARD = { gap: 0.72, lo: -0.15, hi: 1.35 }
export const THREE = 5.6 // 離籃框多遠算三分
export const DUNK_RANGE = 2.2
export const ITEM_KINDS = ['big', 'wobble', 'wind']

const BALL_G = 13
const RUN = 5.4
const JUMP = 8.6
const GRAVITY = 22
const CHARGE_TIME = 0.75 // 力道條從 0 走到底的秒數
const SWEET = 0.74 // 力道條上的最佳點
export const FIRE_STREAK = 3 // 連進幾球進入火燙手感

const newStats = () => ({ made: 0, shots: 0, threes: 0, dunks: 0, perfect: 0, steals: 0, blocks: 0, ankles: 0, supers: 0, tips: 0, bumps: 0 })

function newPlayer(id) {
  return {
    id, dir: id === 0 ? 1 : -1,
    x: id === 0 ? -2 : 2, y: 0, vx: 0, vy: 0, face: id === 0 ? 1 : -1, ground: true,
    state: 'free', t: 0, // state: free | charge | dash | steal | block | dunk | super | stun
    charge: 0, power: 0, coyote: 0,
    dashCd: 0, invul: 0, immune: 0, noCatch: 0, stunFor: 0,
    buf: { jump: 0, attack: 0, power: 0 }, hold: false, move: 0,
    big: 0, wind: 0, gauge: 0, score: 0, streak: 0, fire: false, shield: false, tip: false, stats: newStats()
  }
}

const newHoop = (dir) => ({ dir, x: dir * HOOP_X, y: HOOP_Y, r: RIM, wobble: 0 })

const IDLE = noInput()

export function createSim({ seed = 1, seconds = RULES.seconds } = {}) {
  const rng = createRandom(seed)

  const sim = {
    time: 0, left: seconds, phase: 'ready', // ready | play | dead | check | over
    ready: 3, wait: 0, freeze: 0, frenzy: false, sudden: false, winner: -1,
    players: [newPlayer(0), newPlayer(1)],
    hoops: [newHoop(1), newHoop(-1)], // 依進攻方編號
    ball: { x: 0, y: 1.2, vx: 0, vy: 0, spin: 0, holder: -1, kind: 'loose', by: -1, pts: 2, sure: false, touchedRim: false, touchedFloor: false, last: -1, idle: 0 },
    clash: null, item: null, itemIn: 11, shotLeft: RULES.shotClock, next: -1,
    events: [], step
  }
  sim.emit = (type, data) => { sim.events.push({ type, ...data }) }
  const { emit, players, ball, hoops } = sim

  const other = (p) => players[1 - p.id]
  const hoopOf = (p) => hoops[p.id]
  const hasBall = (p) => ball.holder === p.id
  const distToHoop = (p) => Math.abs(hoopOf(p).x - p.x)

  const addGauge = (p, n) => gain(sim, p, n)

  // 上一步的位置，畫面用來在兩步之間插值
  function remember() {
    for (const o of [...players, ball]) {
      o.px = o.x
      o.py = o.y
    }
  }

  function setState(p, state) {
    p.state = state
    p.t = 0
  }

  function stun(p, seconds) {
    setState(p, 'stun')
    p.stunFor = seconds
    p.charge = 0
  }

  function give(p, how) {
    if (ball.holder !== p.id) sim.shotLeft = RULES.shotClock
    ball.holder = p.id
    ball.kind = 'held'
    ball.last = p.id
    ball.sure = false
    ball.idle = 0
    p.immune = Math.max(p.immune, how === 'steal' ? 0.7 : 0.35)
    emit('catch', { id: p.id, how, x: p.x, y: p.y })
  }

  function loosen(vx, vy, from) {
    ball.holder = -1
    ball.kind = 'loose'
    ball.sure = false
    ball.touchedFloor = false
    ball.idle = 0
    ball.vx = vx
    ball.vy = vy
    if (from) from.noCatch = 0.45
  }

  // ───── 投籃 ─────

  // 力道條的甜蜜點：越遠越窄，被貼身防守時更窄
  function zone(p) {
    const o = other(p)
    const near = Math.abs(o.x - p.x) < 1.7 && (o.x - p.x) * p.dir > -0.3 && o.state !== 'stun'
    let w = clamp(0.125 - distToHoop(p) * 0.0068, 0.056, 0.11)
    if (p.fire) w *= 1.3 // 火燙手感：不怕貼身防守
    else if (near) w *= 0.62
    if (p.big > 0) w *= 1.6
    return { c: SWEET, w, near }
  }

  function shoot(p) {
    const hoop = hoopOf(p)
    const dist = distToHoop(p)
    const { c, w } = zone(p)
    const d = p.charge - c
    const perfect = Math.abs(d) <= w
    // 太早放手會太短，太晚會太長；差一點點仍可能靠籃框彈進
    const off = perfect ? 0 : (d - Math.sign(d) * w) * (2 + 0.45 * dist)
    const x0 = p.x + p.dir * 0.15
    const y0 = p.y + 2
    const tx = hoop.x + p.dir * off
    const apex = Math.max(HOOP_Y, y0) + 0.95 + 0.13 * dist
    const vy = Math.sqrt(2 * BALL_G * (apex - y0))
    const flight = vy / BALL_G + Math.sqrt((2 * (apex - HOOP_Y)) / BALL_G)
    ball.x = x0
    ball.y = y0
    ball.holder = -1
    ball.kind = 'shot'
    ball.by = p.id
    ball.last = p.id
    ball.vx = (tx - x0) / flight
    ball.vy = vy
    ball.sure = perfect
    ball.touchedRim = false
    ball.touchedFloor = false
    ball.idle = 0
    ball.pts = dist > THREE ? 3 : 2
    p.face = p.dir
    p.stats.shots += 1
    if (perfect) p.stats.perfect += 1
    p.noCatch = 0.35
    p.charge = 0
    setState(p, 'free')
    p.t = -0.3 // 出手後的收尾姿勢
    emit('shoot', { id: p.id, perfect, early: d < 0, off, x: x0, y: y0, pts: ball.pts })
  }

  function startDunk(p, big, tip = false) {
    setState(p, 'dunk')
    p.from = { x: p.x, y: p.y }
    p.big2 = big
    p.tip = tip
    p.dunkTime = big ? 0.75 : tip ? 0.3 : 0.42
    p.shield = false
    p.face = p.dir
    p.charge = 0
    p.stats.shots += 1
    emit('dunkStart', { id: p.id, big, tip, x: p.x, y: p.y })
  }

  function finishDunk(p) {
    const hoop = hoopOf(p)
    ball.holder = -1
    ball.kind = 'loose'
    ball.last = p.id
    ball.x = hoop.x
    ball.y = hoop.y - 0.1
    ball.vx = 0
    ball.vy = -9
    p.stats.dunks += 1
    p.vy = 1.5
    p.vx = -p.dir * 1.5
    p.ground = false
    p.noCatch = 0.5
    setState(p, 'free')
    const o = other(p)
    const caught = Math.abs(o.x - hoop.x) < 2.4
    if (caught && o.state !== 'stun') {
      stun(o, 0.7)
      o.vx = -p.dir * 6
      o.vy = 4
      o.ground = false
    }
    sim.freeze = p.big2 ? 0.2 : 0.12
    if (p.tip) p.stats.tips += 1
    score(p, p.big2 || p.tip ? 3 : 2, p.big2 ? 'super' : p.tip ? 'tip' : 'dunk')
  }

  function score(p, base, how) {
    const pts = base * (sim.frenzy ? 2 : 1)
    const o = other(p)
    p.score += pts
    p.stats.made += 1
    if (base === 3 && how !== 'super' && how !== 'tip') p.stats.threes += 1
    p.streak += 1
    o.streak = 0
    const doused = o.fire
    o.fire = false
    if (doused) addGauge(p, 18) // 滅掉對手的火燙手感
    addGauge(p, how === 'super' ? 0 : 9)
    addGauge(o, 13) // 被得分的人累積更多，落後也有機會追上
    const hoop = hoopOf(p)
    emit('score', { id: p.id, pts, base, how, x: hoop.x, y: hoop.y, streak: p.streak, buzzer: sim.left <= 0 && !sim.sudden })
    if (doused) emit('douse', { id: p.id, x: o.x, y: o.y })
    if (p.streak >= FIRE_STREAK && !p.fire) {
      p.fire = true
      emit('fire', { id: p.id, x: p.x, y: p.y })
    }
    sim.next = o.id
    sim.phase = 'dead'
    sim.wait = how === 'swish' || how === 'bank' ? 1.05 : 1.3
    sim.clash = null
  }

  // ───── 抄截、蓋火鍋、空中對決 ─────

  function trySteal(p) {
    const o = other(p)
    if (!hasBall(o) || p.t < 0.06 || p.t > 0.19) return
    const dx = o.x - p.x
    // 球在身體另一側時比較難抄到
    if (Math.abs(dx) > (dx * o.face > 0 && !o.shield ? 0.8 : 1.12) || dx * p.face < -0.2 || Math.abs(o.y - p.y) > 1.1) return
    if (o.state === 'dunk' || o.state === 'super') return
    if (o.invul > 0) {
      // 在對手過人的瞬間出手，重心被晃開
      stun(p, 1)
      p.vx = -p.face * 2
      o.stats.ankles += 1
      addGauge(o, 10)
      emit('ankle', { id: p.id, by: o.id, x: p.x, y: p.y })
      return
    }
    if (o.immune > 0) return
    if (o.shield) {
      // 對手背身護球，伸手的人被架開
      stun(p, 0.6)
      p.vx = -p.face * 4
      addGauge(o, 6)
      emit('guarded', { id: o.id, by: p.id, x: (p.x + o.x) / 2, y: 1 })
      return
    }
    stun(o, 0.4)
    o.vx = p.face * 2.5
    p.stats.steals += 1
    addGauge(p, 10)
    setState(p, 'free')
    sim.freeze = 0.05
    emit('steal', { id: p.id, from: o.id, x: (p.x + o.x) / 2, y: 1 })
    give(p, 'steal')
  }

  // 沒球的人衝刺撞上持球者：一般只會推開，護球中則會把球撞掉
  function tryBump(p) {
    const o = other(p)
    if (!hasBall(o) || !o.ground || o.invul > 0 || o.immune > 0) return
    if (o.state !== 'free' && o.state !== 'charge') return
    const dx = o.x - p.x
    if (dx * p.dashDir <= 0 || Math.abs(dx) > 1.05 || p.y > 0.9) return
    const broke = o.shield
    setState(p, 'free')
    p.vx = p.dashDir * 1.5
    o.vx = p.dashDir * 7
    sim.freeze = broke ? 0.09 : 0.03
    if (broke) {
      ball.x = o.x
      ball.y = 1.1
      loosen(p.dashDir * 2.6, 6.5, o)
      stun(o, 0.55)
      o.vx = p.dashDir * 6
      p.stats.bumps += 1
      addGauge(p, 10)
    }
    emit('bump', { id: p.id, from: o.id, broke, x: (p.x + o.x) / 2, y: 1.1 })
  }

  function tryBlock(p) {
    if (p.t < 0.02 || p.t > 0.3) return
    const o = other(p)
    const hx = p.x + p.face * 0.35
    const hy = p.y + 2.05
    if (o.state === 'dunk' && hasBall(o)) {
      if (Math.hypot(o.x - p.x, o.y - p.y) > 1.75) return
      // 剛起跳就被讀到會直接蓋掉，慢一點則在空中較勁
      if (o.big2 || o.t > 0.16) {
        startClash(o, p)
        return
      }
    }
    const held = hasBall(o) && (o.state === 'dunk' || (o.state === 'charge' && !o.ground))
    const flying = ball.kind === 'shot' && ball.by === o.id && ball.vy > 0
    if (!held && !flying) return
    const bx = held ? o.x : ball.x
    const by = held ? o.y + 2 : ball.y
    if (o.state !== 'dunk' && Math.hypot(bx - hx, by - hy) > 0.8) return
    ball.x = bx
    ball.y = by
    loosen(-o.dir * (5 + rng() * 2), 3 + rng() * 2, o)
    if (held) stun(o, 0.35)
    p.stats.blocks += 1
    addGauge(p, 13)
    sim.freeze = 0.09
    emit('block', { id: p.id, from: o.id, x: bx, y: by })
  }

  function startClash(dunker, blocker) {
    sim.clash = { t: 0, dur: 1.4, dunker: dunker.id, blocker: blocker.id, n: [0, 0], big: dunker.big2 }
    dunker.buf.attack = 0
    blocker.buf.attack = 0
    emit('clash', { x: (dunker.x + blocker.x) / 2, y: dunker.y + 1.9 })
  }

  function stepClash(inputs) {
    const c = sim.clash
    c.t += DT
    inputs.forEach((input, i) => {
      if (input.attackPress || input.powerPress) {
        c.n[i] += 1
        emit('mash', { id: i, n: c.n[i] })
      }
    })
    if (c.t < c.dur) return
    const d = players[c.dunker]
    const b = players[c.blocker]
    // 必殺灌籃比較難擋下
    const lead = c.n[d.id] - c.n[b.id] + (c.big ? 3 : 0)
    sim.clash = null
    emit('clashEnd', { winner: lead > 0 ? d.id : lead < 0 ? b.id : -1, x: d.x, y: d.y + 1.9 })
    if (lead > 0) {
      // 壓過對手後從原地繼續飛向籃框，不會瞬間移動
      stun(b, 0.9)
      b.vx = d.dir * 3
      b.vy = 1
      b.ground = false
      d.from = { x: d.x, y: d.y }
      d.t = 0
      d.dunkTime = 0.24
      sim.freeze = 0.08
      return
    }
    ball.x = d.x
    ball.y = d.y + 2.2
    if (lead < 0) {
      loosen(-d.dir * 7, 4, d)
      stun(d, 0.8)
      d.vx = -d.dir * 5
      b.stats.blocks += 1
      addGauge(b, 15)
      sim.freeze = 0.12
      emit('block', { id: b.id, from: d.id, x: ball.x, y: ball.y, big: true })
    } else {
      loosen(-d.dir * 2.5, 9, d)
      stun(d, 0.3)
      stun(b, 0.3)
      b.noCatch = 0.45
    }
    d.vy = 2
    b.vy = 2
    b.x = d.x - d.dir * 1.1
  }

  // ───── 必殺技 ─────

  function startSuper(p) {
    p.gauge = 0
    p.stats.supers += 1
    p.buf.attack = 0
    p.buf.power = 0
    p.charge = 0
    p.vx = 0
    sim.freeze = 0.55 // 登場定格，雙方都看得到
    const withBall = hasBall(p)
    emit('super', { id: p.id, withBall, x: p.x, y: p.y })
    if (withBall) startDunk(p, true)
    else setState(p, 'super')
  }

  function shockwave(p) {
    const o = other(p)
    const hit = o.ground && Math.abs(o.x - p.x) < 7.5 && o.state !== 'dunk'
    emit('shock', { id: p.id, x: p.x, hit })
    if (!hit) return
    if (hasBall(o)) {
      ball.x = o.x
      ball.y = 1.6
      const s = Math.sign(p.x - o.x) || p.dir
      loosen(s * Math.min(4, Math.abs(p.x - o.x)), 7, o)
    }
    stun(o, 1.1)
    o.vy = 5
    o.ground = false
  }

  // ───── 角色 ─────

  function stepPlayer(p, input) {
    const o = other(p)
    const holding = hasBall(p)
    p.t += DT
    for (const k of ['dashCd', 'invul', 'immune', 'noCatch', 'big', 'wind', 'coyote']) p[k] = Math.max(0, p[k] - DT)
    p.hold = input.power
    p.move = Math.abs(input.x) > 0.25 ? Math.sign(input.x) : 0
    p.shield = false
    const windy = p.wind > 0 ? 1.28 : 1

    if (p.state === 'dunk') {
      stepDunk(p)
      return
    }

    if (p.state === 'stun' && p.t >= p.stunFor && p.ground) setState(p, 'free')
    if (p.state === 'super') {
      if (p.t < 0.3) p.y = Math.sin((p.t / 0.3) * Math.PI) * 1.1
      else {
        p.y = 0
        p.ground = true
        p.vy = 0
        shockwave(p)
        setState(p, 'free')
      }
      return
    }

    const busy = p.state === 'stun'
    if (!busy) {
      // 必殺技：兩顆按鍵幾乎同時按下
      if (p.gauge >= 100 && p.buf.attack > 0 && p.buf.power > 0 && p.state !== 'block') {
        startSuper(p)
        return
      }

      if (p.state === 'dash' && p.t > (holding ? 0.24 : 0.2)) {
        setState(p, 'free')
        p.vx *= 0.5
      }
      if (p.state === 'dash' && !holding) tryBump(p)
      if (p.state === 'steal') {
        trySteal(p)
        if (p.state === 'steal' && p.t > 0.5) setState(p, 'free')
      }
      if (p.state === 'block') {
        tryBlock(p)
        if (sim.clash) return
        if (p.state === 'block' && p.ground) setState(p, 'free')
      }
      if (p.state === 'charge' && !holding) setState(p, 'free')

      const canAct = p.state === 'free' || p.state === 'charge'

      if (canAct && p.buf.jump > 0 && p.coyote > 0) {
        p.vy = JUMP * (p.wind > 0 ? 1.12 : 1)
        p.ground = false
        p.coyote = 0
        p.buf.jump = 0
        emit('jump', { id: p.id, x: p.x })
      }

      if (canAct && p.buf.attack > 0) {
        p.buf.attack = 0
        if (holding) {
          // 過人；集氣中按下就是假動作接過人
          if (p.dashCd <= 0) {
            const fake = p.state === 'charge'
            setState(p, 'dash')
            p.charge = 0
            p.dashDir = p.move || p.face
            p.face = p.dashDir
            p.dashCd = 0.95
            p.invul = 0.26
            emit('cross', { id: p.id, fake, x: p.x, y: p.y, dir: p.dashDir })
          }
        } else if (p.ground) {
          p.face = Math.sign(o.x - p.x) || p.face
          setState(p, 'steal')
          p.vx = p.face * 4.6
          emit('reach', { id: p.id, x: p.x })
        } else {
          p.face = Math.sign((ball.holder === o.id ? o.x : ball.x) - p.x) || p.face
          setState(p, 'block')
          emit('swat', { id: p.id, x: p.x, y: p.y })
        }
      } else if (canAct && p.buf.power > 0 && p.state === 'free') {
        if (holding) {
          p.buf.power = 0
          const d = distToHoop(p)
          if (!p.ground && d < DUNK_RANGE && p.y > 0.25) {
            startDunk(p, false)
            return
          }
          setState(p, 'charge')
          p.charge = 0
          emit('charge', { id: p.id })
        } else if (p.dashCd <= 0) {
          p.buf.power = 0
          setState(p, 'dash')
          p.dashDir = p.move || p.face
          p.face = p.dashDir
          p.dashCd = 0.85
          emit('dash', { id: p.id, x: p.x, y: p.y, dir: p.dashDir })
        }
      }

      if (p.state === 'charge') {
        p.charge = Math.min(1, p.charge + DT / CHARGE_TIME)
        p.face = p.dir
        if (!p.hold || p.charge >= 1) shoot(p)
      }
    }

    // 按住下：背身護球，抄不走但走得慢
    p.shield = input.down && holding && p.ground && p.state === 'free'

    // 移動
    const top = p.state === 'charge' ? 1.5 : p.shield ? 2.3 : (RUN + (holding ? -0.2 : 0.3)) * windy
    if (p.state === 'dash') {
      p.vx = p.dashDir * (holding ? 11 : 10.5) * windy
    } else if (p.state === 'steal' || p.state === 'stun') {
      p.vx = approach(p.vx, 0, (p.ground ? 16 : 5) * DT)
    } else {
      p.vx = approach(p.vx, p.move * top, (p.ground ? 58 : 26) * DT)
      if (p.shield) p.face = Math.sign(p.x - o.x) || p.face
      else if (p.move && p.state === 'free') p.face = p.move
    }

    if (!p.ground) {
      // 提早放開跳躍鍵會跳得比較低
      const cut = p.vy > 2.5 && !input.jump && p.state === 'free' ? 1.9 : 1
      p.vy -= GRAVITY * cut * DT
      p.y += p.vy * DT
      if (p.y <= 0) {
        emit('land', { id: p.id, x: p.x, v: -p.vy })
        p.y = 0
        p.vy = 0
        p.ground = true
      }
    }
    if (p.ground) p.coyote = 0.08
    p.x = clamp(p.x + p.vx * DT, -COURT, COURT)
  }

  function stepDunk(p) {
    const hoop = hoopOf(p)
    if (!hasBall(p)) {
      setState(p, 'free')
      return
    }
    const k = Math.min(1, p.t / p.dunkTime)
    const e = k * k * (3 - 2 * k)
    const tx = hoop.x - p.dir * 0.75
    const ty = hoop.y - 1.75
    p.x = p.from.x + (tx - p.from.x) * e
    p.y = p.from.y + (ty - p.from.y) * e + Math.sin(k * Math.PI) * (p.big2 ? 1.6 : 0.55)
    p.ground = false
    p.vx = 0
    p.vy = 0
    if (k >= 1) finishDunk(p)
  }

  // 站著的人會擋路；過人、跳起來可以越過
  function separate() {
    const [a, b] = players
    if (Math.abs(a.y - b.y) > 1.2 || a.invul > 0 || b.invul > 0) return
    if ([a, b].some((p) => p.state === 'dunk')) return
    const dx = b.x - a.x
    const gap = 0.95 - Math.abs(dx)
    if (gap <= 0) return
    const s = Math.sign(dx) || (a.id === 0 ? 1 : -1)
    const push = Math.min(gap / 2, 6 * DT)
    a.x = clamp(a.x - s * push, -COURT, COURT)
    b.x = clamp(b.x + s * push, -COURT, COURT)
  }

  // ───── 球 ─────

  function bounceOff(px, py, e, name) {
    const dx = ball.x - px
    const dy = ball.y - py
    const d = Math.hypot(dx, dy)
    if (d >= BALL_R || d === 0) return
    const nx = dx / d
    const ny = dy / d
    ball.x = px + nx * BALL_R
    ball.y = py + ny * BALL_R
    const vn = ball.vx * nx + ball.vy * ny
    if (vn >= 0) return
    ball.vx -= (1 + e) * vn * nx
    ball.vy -= (1 + e) * vn * ny
    ball.touchedRim = true
    if (vn < -0.8) emit('rim', { part: name, x: px, y: py, v: -vn })
  }

  function stepBall() {
    if (ball.holder >= 0) {
      const p = players[ball.holder]
      ball.x = p.x + p.face * 0.4
      ball.y = p.y + (p.state === 'free' && p.ground ? 0.9 : 1.9)
      ball.vx = p.vx
      ball.vy = 0
      return
    }
    const py = ball.y
    ball.vy -= BALL_G * DT
    ball.x += ball.vx * DT
    ball.y += ball.vy * DT
    ball.spin += ball.vx * DT * 2.2
    ball.idle += DT

    if (ball.sure) {
      // 完美出手一定空心入網，籃框正在晃動也會跟上
      const h = hoops[ball.by]
      if (ball.vy < 0 && ball.y > h.y) {
        const fall = (ball.vy + Math.sqrt(ball.vy ** 2 + 2 * BALL_G * (ball.y - h.y))) / BALL_G
        ball.vx = (h.x - ball.x) / Math.max(fall, 4 * DT)
      }
    } else {
      for (const h of hoops) {
        const bx = h.dir * (HOOP_X + BOARD.gap)
        bounceOff(bx, clamp(ball.y, h.y + BOARD.lo, h.y + BOARD.hi), 0.55, 'board')
        // 由下往上穿過籃網時不碰框
        if (ball.vy < 0) {
          bounceOff(h.x - h.r, h.y, 0.5, 'rim')
          bounceOff(h.x + h.r, h.y, 0.5, 'rim')
        }
      }
    }

    for (const h of hoops) {
      if (sim.phase === 'play' && ball.vy < 0 && py > h.y && ball.y <= h.y && Math.abs(ball.x - h.x) < h.r) {
        const scorer = players[h.dir === 1 ? 0 : 1]
        const own = ball.kind === 'shot' && ball.by === scorer.id
        const swish = own && !ball.touchedRim
        const base = own ? ball.pts : 2
        ball.kind = 'loose'
        ball.sure = false
        ball.vx *= 0.25
        ball.vy = Math.max(ball.vy, -4) * 0.8
        score(scorer, base, swish ? 'swish' : 'bank')
      }
    }

    const wall = COURT + 0.3
    if (Math.abs(ball.x) > wall) {
      ball.x = Math.sign(ball.x) * wall
      ball.vx *= -0.6
    }
    if (ball.y < BALL_R) {
      ball.y = BALL_R
      if (ball.vy < -1) emit('bounce', { x: ball.x, v: -ball.vy })
      ball.vy = ball.vy < -0.9 ? -ball.vy * 0.7 : 0
      ball.vx *= ball.vy === 0 ? 0.992 : 0.86
      ball.touchedFloor = true
      ball.sure = false
      if (ball.kind === 'shot') ball.kind = 'loose'
    }
  }

  function tryCatch() {
    if (ball.holder >= 0) return
    // 飛向籃框的球要等碰框或落到框下才能接
    if (ball.kind === 'shot' && !ball.touchedRim && !(ball.vy < 0 && ball.y < HOOP_Y - 0.4)) return
    if (ball.kind === 'shot' && ball.sure) return
    let best = null
    let bestD = 0.62
    for (const p of rng() < 0.5 ? players : [players[1], players[0]]) {
      if (p.noCatch > 0 || p.state === 'stun' || p.state === 'super') continue
      const reach = p.state === 'dash' ? 0.25 : 0
      const cy = clamp(ball.y, p.y + 0.2, p.y + 2.05)
      const d = Math.hypot(ball.x - p.x, ball.y - cy) - reach
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    if (!best) return
    const rebound = ball.touchedRim && !ball.touchedFloor
    if (rebound) addGauge(best, 4)
    ball.touchedRim = false
    if (best.state !== 'dash') setState(best, 'free')
    give(best, rebound ? 'rebound' : 'pick')
    // 在自己攻的籃框旁空中搶到籃板，按著集氣鍵就直接補扣
    if (rebound && best.hold && !best.ground && best.y > 0.25 && distToHoop(best) < DUNK_RANGE) startDunk(best, false, true)
  }

  // ───── 道具與籃框 ─────

  function stepItems() {
    for (const h of hoops) {
      const owner = players[h.dir === 1 ? 0 : 1]
      h.r = approach(h.r, owner.big > 0 ? 0.85 : RIM, DT * 1.2)
      h.x = h.dir * (HOOP_X - (h.r - RIM))
      h.wobble = Math.max(0, h.wobble - DT)
      const amp = Math.min(1, h.wobble) * 0.55
      h.y = HOOP_Y + Math.sin(sim.time * 3.4) * amp
    }
    if (sim.item) {
      const it = sim.item
      it.t += DT
      for (const p of players) {
        if (p.state === 'stun' || Math.abs(p.x - it.x) > 0.75) continue
        if (p.y + 2.1 < it.y - 0.35 || p.y > it.y + 0.35) continue
        sim.item = null
        sim.itemIn = 9 + rng() * 5
        if (it.kind === 'big') p.big = 8
        if (it.kind === 'wind') p.wind = 8
        if (it.kind === 'wobble') hoops[1 - p.id].wobble = 8
        emit('item', { id: p.id, kind: it.kind, x: it.x, y: it.y })
        return
      }
      if (it.t > 9) {
        sim.item = null
        sim.itemIn = 6
      }
      return
    }
    sim.itemIn -= DT
    if (sim.itemIn <= 0) {
      sim.item = { kind: ITEM_KINDS[Math.floor(rng() * 3)], x: (rng() - 0.5) * 5, y: 2.9, t: 0 }
      emit('itemSpawn', { x: sim.item.x, y: sim.item.y })
    }
  }

  // ───── 流程 ─────

  function resetPlayers(owner) {
    for (const p of players) {
      const mine = p.id === owner
      p.x = mine ? -p.dir * 2.6 : players[owner].dir * 0.9
      p.y = 0
      p.vx = 0
      p.vy = 0
      p.ground = true
      p.face = p.dir
      p.charge = 0
      p.shield = false
      p.dashCd = 0
      p.invul = 0
      p.noCatch = 0
      setState(p, 'free')
      p.buf.jump = p.buf.attack = p.buf.power = 0
    }
    ball.holder = -1
    give(players[owner], 'check')
    ball.touchedRim = false
    sim.phase = 'check'
    sim.wait = 0.6
    sim.shotLeft = RULES.shotClock
  }

  function tipOff() {
    sim.phase = 'play'
    ball.x = 0
    ball.y = 2.2
    loosen(0, 8.5)
    ball.last = -1
    players.forEach((p) => { p.noCatch = 0.5 })
    emit('go')
  }

  function end() {
    const [a, b] = players
    sim.phase = 'over'
    sim.winner = a.score === b.score ? -1 : a.score > b.score ? 0 : 1
    emit('over', { winner: sim.winner })
  }

  // 時間到時，還在空中的球要等它落定（壓哨球）
  function stepClock() {
    if (sim.left > 0) {
      sim.left = Math.max(0, sim.left - DT)
      if (!sim.sudden && !sim.frenzy && sim.left <= RULES.frenzy) {
        sim.frenzy = true
        emit('frenzy')
      }
      if (sim.left > 0) return
      emit('buzzer')
    }
    if (ball.kind === 'shot' || players.some((p) => p.state === 'dunk')) return
    settle()
  }

  function settle() {
    if (sim.sudden || players[0].score !== players[1].score) {
      end()
      return
    }
    sim.sudden = true
    sim.frenzy = false
    sim.left = RULES.overtime
    emit('sudden')
  }

  function stepShotClock() {
    if (ball.holder < 0) return
    const p = players[ball.holder]
    if (p.state === 'dunk') return
    sim.shotLeft -= DT
    if (sim.shotLeft > 0) return
    emit('violation', { id: p.id })
    resetPlayers(1 - p.id)
  }

  function step(inputs) {
    remember()
    sim.time += DT
    if (sim.phase === 'over') {
      stepBall()
      return
    }
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready)
      sim.ready -= DT
      const now = Math.ceil(sim.ready)
      if (sim.ready <= 0) tipOff()
      else if (now < before) emit('count', { n: now })
      return
    }

    if (sim.clash) {
      stepClash(inputs)
      return
    }

    // 定格期間按下的鍵會保留，解除後立刻生效
    inputs.forEach((input, i) => {
      const buf = players[i].buf
      for (const k of ['jump', 'attack', 'power']) {
        if (input[`${k}Press`]) buf[k] = BUFFER
        else if (sim.freeze <= 0) buf[k] = Math.max(0, buf[k] - DT)
      }
    })
    if (sim.freeze > 0) {
      sim.freeze -= DT
      return
    }

    if (sim.phase === 'check') {
      sim.wait -= DT
      stepBall()
      if (sim.wait <= 0) sim.phase = 'play'
      return
    }

    if (sim.phase === 'dead') {
      players.forEach((p) => {
        p.buf.jump = p.buf.attack = p.buf.power = 0
        stepPlayer(p, IDLE)
      })
      stepBall()
      sim.wait -= DT
      if (sim.wait > 0) return
      if (sim.left <= 0 || sim.sudden) {
        settle()
        if (sim.phase === 'over') return
      }
      resetPlayers(sim.next)
      return
    }

    // 輪流先算，避免任何一方因為順序佔便宜
    const order = Math.round(sim.time / DT) % 2 ? [0, 1] : [1, 0]
    for (const i of order) {
      stepPlayer(players[i], inputs[i])
      if (sim.phase !== 'play' || sim.clash) return
    }
    separate()
    stepBall()
    if (sim.phase !== 'play') return
    tryCatch()
    stepItems()
    stepShotClock()
    if (sim.phase === 'play') stepClock()
  }

  remember()
  sim.zone = zone
  sim.hasBall = hasBall
  sim.distToHoop = distToHoop
  return sim
}

